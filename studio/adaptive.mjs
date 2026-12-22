// Loaded only by the experimental player and replays of its saved sessions.
// Descriptors are computed offline, never from a microphone or listener data.
let table
const key = mode => 'sona.v6.' + mode
function read(mode) {
  try { return JSON.parse(localStorage.getItem(key(mode))) || {} } catch { return {} }
}
function write(mode, data) {
  try { localStorage.setItem(key(mode), JSON.stringify(data)) } catch {}
}
function ids(list, size) {
  return Array.isArray(list) ? list.filter(i => Number.isInteger(i) && i >= 0 && i < size).slice(-36) : []
}
const clamp = value => Math.max(-1, Math.min(1, Number(value) || 0))
export function snapshot(mode, size, minutes, params, hour = new Date().getHours()) {
  const state = read(mode)
  const time = hour >= 22 || hour < 7 ? -.16 : 0
  const setting = {gentle: -.7, active: .7, neutral: 0}[params.get('intensity')]
  return {
    recent: ids(state.recent, size),
    avoid: ids(state.avoid, size).slice(-6),
    prefer: ids(state.prefer, size).slice(-6),
    energy: clamp(setting ?? time),
    duration: Math.max(0, Math.min(240, minutes || 0))*60,
    layers: mode === 0 && params.get('layers') === '1'
  }
}

// sqrt spectra, side/mid ratio, pulse and spectral movement. A small
// distance means two different clips could sound very much alike.
export function distance(a, b) {
  let sum = 0
  for (let k=0; k<17; k++) sum += (a[k]-b[k])**2
  return Math.sqrt(sum)
}
export class Guide {
  constructor(data, mode, items, profile) {
    this.mode = mode
    this.items = items
    if (!profile || !Number.isFinite(profile.duration) || !Number.isFinite(profile.energy) ||
        !['recent','avoid','prefer'].every(k => Array.isArray(profile[k]) &&
          ids(profile[k],items.length).length === profile[k].length))
      throw Error('Invalid session settings')
    if (mode === 0 && (data.phases?.length !== 5 || !data.phases.every(rows => rows.length &&
        rows.every((r,i) => r.length === 4 && r.every(Number.isFinite) && r[0] > (rows[i-1]?.[0]||0)))))
      throw Error('Invalid phase table')
    this.profile = profile
    this.phases = data.phases
    this.rows = items.map(t => data.banks[mode][t.file])
    if (this.rows.some(row => row?.length !== 19 || !row.every(Number.isFinite)))
      throw Error('Missing sound descriptors')
    const {rows} = this
    this.near = rows.map(a => rows.map(b => Math.max(0, 1-distance(a,b)/.24)))
    this.memory = rows.map((_, i) => {
      const similarity = list => Math.max(0, ...list.map((j,k) =>
        this.near[i][j]*(1-.75*(list.length-k-1)/list.length)))
      return .23*similarity(profile.avoid) - .09*similarity(profile.prefer)
        + .17*similarity(profile.recent)
    })
  }
  // Start with a measured sequence. Later sections are sampled as whole
  // duration + colour tuples of the appropriate family, never shuffled beats.
  trajectory(index, lead) {
    const rows = this.phases[index]
    let tick = 0
    return rows.map(([end, ...target]) => {
      const next = Math.max(tick+1, Math.round((end-lead)/50))
      const count = next-tick
      tick = next
      return {count, target}
    })
  }
  later(family, random) {
    const pool = this.phases.flatMap(rows => rows.flatMap(([end,...target], i) =>
      i%2 === family ? [{count: Math.max(1, Math.round((end-(rows[i-1]?.[0] || 0))/50)), target}] : []))
    return pool[Math.floor(random*pool.length)]
  }
  cost(i, history, elapsed, target) {
    const row = this.rows[i]
    let similar = 0
    for (let k=1; k<=Math.min(8,history.length); k++) {
      similar = Math.max(similar, this.near[i][history[history.length-k]] * (k===1 ? .45 : 1))
    }
    const {energy, duration} = this.profile
    const settle = duration ? .15*Math.max(0, Math.min(1, 1-(duration-elapsed)/180)) : 0
    const weight = Math.max(0, 1-elapsed/1800)
    let cost = .36*similar + this.memory[i]*weight - .23*row[18]*(energy-settle)
    if (target) {
      const [pulse, bass, width] = target
      cost += 1.12*Math.abs(row[15]-pulse/1000) + .52*Math.abs(row[17]-bass/1000)
        + .46*Math.abs(row[14]/.55-width/1000)
    }
    return cost
  }
  remember(item, kind='recent') {
    const i = this.items.indexOf(item)
    if (i < 0) return
    const state = read(this.mode)
    const next = {}
    for (const k of ['recent','avoid','prefer']) {
      const list = ids(state[k], this.items.length)
      if (k === kind) list.push(i)
      next[k] = list.slice(k === 'recent' ? -36 : -6)
    }
    write(this.mode, next)
  }
}

export async function prepare(mode, items, minutes, signal, saved) {
  if (!table) {
    const res = await fetch(new URL('texture.json?v=1', import.meta.url), {signal})
    if (!res.ok) throw Error('Texture table unavailable')
    table = await res.json()
  }
  const profile = saved ?? snapshot(mode,items.length,minutes,new URLSearchParams(location.search))
  return new Guide(table,mode,items,profile)
}

// Off-thread, fail dry. Never edit the decoded buffer unless the entire
// result passes QC and the scheduler still owns this step.
export async function shade(buffer, item, seed, step, signal) {
  if (signal.aborted || buffer.numberOfChannels !== 2 || typeof Worker === 'undefined') return false
  const rate = buffer.sampleRate
  const start = Math.ceil(rate*(item.phase + 6.1*item.speed))
  const end = Math.floor(rate*(item.phase + 49.9*item.speed))
  if (end > buffer.length || start < 0 || end <= start) return false
  let worker, timer, abort
  try {
    worker = new Worker(new URL('layers.js?v=1', import.meta.url))
    const channels = [0,1].map(k => buffer.getChannelData(k).slice(start,end))
    const result = await new Promise(resolve => {
      abort = () => resolve(null)
      timer = setTimeout(abort, 3000)
      signal.addEventListener('abort',abort,{once:true})
      worker.onerror = worker.onmessageerror = abort
      worker.onmessage = e => resolve(e.data)
      worker.postMessage({channels, rate, seed, step, gain:item.gain},channels.map(c => c.buffer))
    })
    if (signal.aborted || !result || result.length !== 2 ||
        !result.every(c => c instanceof Float32Array && c.length === end-start)) return false
    result.forEach((c,k) => buffer.copyToChannel(c,k,start))
    return true
  } catch { return false }
  finally {
    clearTimeout(timer)
    if (abort) signal.removeEventListener('abort',abort)
    worker?.terminate()
  }
}
