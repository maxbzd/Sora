// Optional stereo rebalancing, not recovered instrument stems. Operates
// on a private copy of the middle of a take, away from both crossfades.
function lowpass(input, rate, hz) {
  const a = 1-Math.exp(-2*Math.PI*hz/rate)
  const y = new Float32Array(input.length)
  let state = input[0]
  for (let i=0; i<input.length; i++) y[i] = state += a*(input[i]-state)
  for (let i=y.length-1; i>=0; i--) y[i] = state += a*(y[i]-state)
  return y
}
function renderLayers({channels,rate,seed,step,gain}, depth=1) {
  const [left,right] = channels
  const n = left.length
  if (n !== right.length || n < 12*rate || !(gain>0)) return null
  const bass = channels.map(x => lowpass(x,rate,142))
  const body = channels.map(x => lowpass(x,rate,1900))
  const fast = 1-Math.exp(-1/(rate*.012))
  const slow = 1-Math.exp(-1/(rate*.28))
  let f=0, s=0, x=seed^Math.imul(step,0x9e3779b9)
  const phase = Array.from({length:4}, () => {
    x^=x<<13; x^=x>>>17; x^=x<<5
    return (x>>>0)*Math.PI/2147483648
  })
  // One smooth motion per component. The four differences are in linear
  // gain, with a common taper and no change to sample positions or pitch.
  function gains(i) {
    const u = i/(n-1)
    const ramp = Math.min(1, u*6, (1-u)*6)
    const fade = depth*ramp*ramp*(3-2*ramp)
    return [.034,.042,.065,.044].map((d,k) =>
      d*fade*Math.sin(phase[k]+u*(4+k*1.35)))
  }
  let base=0, mixed=0, peak=0, worst=0
  const block = Math.round(rate*.1)
  const out = channels.map(() => new Float32Array(n))
  for (let start=0; start<n; start+=block) {
    const end=Math.min(n,start+block)
    const a=gains(start), b=gains(Math.min(n-1,end))
    let p=0, q=0
    for (let i=start; i<end; i++) {
      const t=(i-start)/Math.max(1,Math.min(end,n-1)-start)
      const lo=a[0]+t*(b[0]-a[0])
      const sustain=a[1]+t*(b[1]-a[1])
      const attack=a[2]+t*(b[2]-a[2])
      const air=a[3]+t*(b[3]-a[3])
      const energy=left[i]**2+right[i]**2
      f+=fast*(energy-f); s+=slow*(energy-s)
      // Both channels use the same soft transient mask.
      const transient=Math.max(0,(f-s)/(f+s+1e-10))
      const mid=sustain+(attack-sustain)*transient
      p+=energy
      for (let c=0; c<2; c++) {
        const v=channels[c][i], low=bass[c][i], band=body[c][i]
        const y=v+lo*low+mid*(band-low)+air*(v-band)
        out[c][i]=y
        q+=y*y
        peak=Math.max(peak,Math.abs(y))
      }
    }
    base+=p; mixed+=q
    worst=Math.max(worst,Math.abs(10*Math.log10((q+1e-12)/(p+1e-12))))
  }
  const drift=Math.abs(10*Math.log10(mixed/base))
  return peak*gain<.96 && drift<=.22 && worst<=.6 ? out : null
}
if (typeof module !== 'undefined') module.exports=renderLayers
else self.onmessage = e => {
  const result=renderLayers(e.data)
  self.postMessage(result,result ? result.map(x=>x.buffer) : [])
}
