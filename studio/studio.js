'use strict'
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s))
const paths={
 focus:'M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3 M15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 1 0 7 0',
 flow:'M2 8Q6 4 12 8T22 8M2 13Q6 9 12 13T22 13M2 18Q6 14 12 18T22 18',
 calm:'M3 16h18M7 20h10M6 13a6 6 0 1 1 12 0M12 2v2m8 1-2 2M4 5l2 2',
 sleep:'M21 14A9 9 0 0 1 10 3a9.1 9.1 0 1 0 11 11ZM18 3v5m-2.5-2.5h5',
 leaf:'M5 18C1 8 10 6 20 3c1 11-3 19-13 16M3 22 15 10',
 library:'M3 4v16M7 4v16m4-16v16m4-15 5 14',
 full:'M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
 chevron:'M6 9l6 6 6-6',close:'M5 5l14 14M5 19 19 5',
 mix:'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2q2 0 4-3m5-6q2-3 4-3h3m-3-3 3 3-3 3',
 eq:'M3 7h3m5 0h10m-18 10h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 volume:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q6 7 0 14',
 muted:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m-6 0 6-6',
 signal:'M2 11v2m4-6v10m4-14v18m4-13v8m4-11v14m4-9v4',
 play:'M6 4.7Q6 2.4 8 3.5L20 11Q21.6 12 20 13L8 20.5Q6 21.6 6 19.3Z',
 pause:'M6 4h4v16H6zM14 4h4v16h-4z'
}
const svg=id=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(['pause','play'].includes(id)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[id]+'"/></svg>'
$$('[data-i]').forEach(el=>el.insertAdjacentHTML('afterbegin',svg(el.dataset.i)))
const modes=['Фокус','Поток','Покой','Сон','Природа'], icons=['focus','flow','calm','sleep','leaf']
const nav=$('#quick'),dlg=$('dialog'),content=$('#content')
let mode=0,record=null,shape=0,revision=0,ctx,analysis,master,unit,playing=false,deadline=0,limit=0
const profiles=['Focus','Dynamic Focus','Relax','Sleep','Nature Elements']
const originals=profiles.map(name=>groups.find(g=>g.name===name))
const positions=[0,0,0,3,4],bands=[1,1,1],field=[1]
let originalBuffer,focusProfile='deep',loading=0,preparing,resumeSession
const experiment=new URLSearchParams(location.search).get('engine')==='6'
const saveKey=experiment?'sona.savedFocus.v6':'sona.savedFocus'
const introKey=experiment?'sona.intro.v6':'sona.intro'
let savedFocus,withIntro=true
try{withIntro=localStorage.getItem(introKey)!=='off'}catch{}
try{savedFocus=JSON.parse(localStorage.getItem(saveKey))}catch{}
let auto=true,level=1,previous=1,notice,still=matchMedia('(prefers-reduced-motion: reduce)').matches
try{
 const stored=localStorage.getItem('sona.volume.v2')
 if(stored!==null&&Number.isFinite(+stored)&&+stored>=0&&+stored<=1){
  level=+stored
  if(level)previous=level
 }
}catch{}
const nature=Array(9).fill(0),tone=[.5]
const elements=groups.find(g=>g.name==='Nature Elements').takes.slice(-9)
const button=(parent,html,fn,active=false)=>{
 const el=document.createElement('button');el.innerHTML=html;el.onclick=fn
 if(active)el.className='active'
 parent.append(el);return el
}
const pad=n=>String(n).padStart(2,'0')
const format=n=>(n>=3600?Math.floor(n/3600)+':'+pad(Math.floor(n/60)%60):Math.floor(n/60))+':'+pad(Math.floor(n%60))
const toast=t=>{clearTimeout(notice);delete $('#toast').dataset.place;$('#toast').hidden=false;$('#toast').textContent=t;notice=setTimeout(()=>$('#toast').hidden=true,2100)}
function updateElapsed(){
 const el=$('#elapsed')
 if(el&&unit?.anchor!=null)el.textContent=format(Math.max(0,ctx.currentTime-unit.anchor)%(unit.period||Infinity))
}
// Listening mode fades the controls only on fine-pointer displays.
let idleTimer
function resetIdle(){
 document.body.classList.remove('listening')
 clearTimeout(idleTimer)
 if(!nav&&playing&&!dlg.open&&window.sonaStage?.hideIdle?.()!==false)idleTimer=setTimeout(()=>{
  if(playing&&!loading&&!document.querySelector('dialog[open]')&&!nav?.classList.contains('expanded')&&!document.querySelector(':focus-visible'))document.body.classList.add('listening')
 },5200)
}
for(const event of ['pointermove','pointerdown','keydown','focusin'])document.addEventListener(event,resetIdle,{passive:true})
dlg.addEventListener('close',resetIdle)
// Studio uses native hints. The Sona player provides accessible names only.
function labelAction(el,text){
 el.setAttribute(el.hasAttribute('aria-label')?'aria-label':'title',text)
}
function updateIcon(el,id){
 if(el.dataset.icon===id)return
 el.dataset.icon=id
 el.innerHTML=svg(id)
}
function show(){
 window.sonaStage?.continuity?.sync()
 shape=families[mainIndex()]
 document.documentElement.style.setProperty('--accent',hues[mainIndex()])
 if(!window.sonaStage)($('#modeTitle')||$('h1')).textContent=record&&!record.direct&&!timed()?record.g.name:titles[mainIndex()]

 if(!playing||!document.body.classList.contains('listening'))resetIdle()
 const caption=record?.g.sound?record.g.name+' · '+record.t.label:timed()?'Endel · '+record.g.name+' · '+record.minutes+' мин':record?.direct?(record.i===11?'Endel · Colored Noises · '+record.t.label:'Записи Endel · '+record.g.name):record?'Endel · Запись '+pad(record.t.n)+' · '+format(record.t.seconds)
  :mode===0?'Endel Focus · '+(focusProfile==='recording'?'Исходная запись':unit?.deep?unit.part:'Длинный сеанс')
  :'Записи Endel · '+profiles[mode]
 $('#subtitle').innerHTML=svg('signal')+(playing&&loading===revision&&loading?'Подготовка звука…':caption)
 if((unit?.deep||unit?.original)&&!record&&mode===0&&!loading){
  const elapsed=document.createElement('span');elapsed.id='elapsed'
  $('#subtitle').append(elapsed);updateElapsed()
 }
 $$('#quick button').forEach((b,i)=>b.setAttribute('aria-pressed',!record&&i===mode))
 $('#library')?.classList.toggle('active',!!record&&!record.direct&&!timed())
 if($('#scenarios'))$('#allModes').setAttribute('aria-pressed',!timed()&&(!record||!!record.direct))
 $('#scenarios')?.setAttribute('aria-pressed',timed())
 updateProgress()
 $('#play').setAttribute('aria-busy',String(!!(playing&&loading===revision&&loading)))
 updateIcon($('#play'),playing?'pause':'play')
 if(!window.sonaStage)labelAction($('#play'),playing?'Пауза':'Играть')
 updateIcon($('#next'),timed()?'library':'mix')
 if($('#next').closest('.volume'))$('#next').hidden=timed()
 else $('#next').title=!record&&mode===0&&focusProfile==='recording'?'Перейти к длинному сеансу Endel':timed()?'Выбрать сценарий':record?'Следующая запись':'Новый вариант'
 updateIcon($('#mute'),level?'volume':'muted')
 labelAction($('#mute'),level?'Выключить звук':'Включить звук')
 $('#volumePct').textContent=Math.round(level*100)+'%'
 $('#vol').value=Math.round(level*100);$('#vol').style.setProperty('--v',$('#vol').value+'%')
 window.sonaStage?.sync?.()
}
$('#allModes').onclick=()=>browse(false)
if($('#scenarios'))$('#scenarios').onclick=()=>browse(true)
if(nav)modes.forEach((n,i)=>button(nav,svg(icons[i])+n,()=>{if(!record&&i===mode)return;leaveSession();record=null;mode=i;change()}).setAttribute('aria-label',n))
function setVolume(v){
 window.sonaStage?.continuity?.volume(v)
 if(level)previous=level
 level=v;try{localStorage.setItem('sona.volume.v2',String(v))}catch{}
 if(master&&playing)ramp(master.gain,v,.045);show()
}
$('#mute').onclick=()=>setVolume(level?0:previous)
$('#vol').oninput=e=>setVolume(+e.target.value/100)
$('#full').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{toast('Полный экран недоступен')}
}
document.onfullscreenchange=()=>labelAction($('#full'),document.fullscreenElement?'Свернуть':'На весь экран')
function ramp(p,v,t=.23){p.cancelScheduledValues(ctx.currentTime);p.setTargetAtTime(v,ctx.currentTime,t)}
const cache=new Map()
// Reviewed impulses in the original MP3 decodes. Only touch ±3 ms and
// require a sharp, isolated spike at the expected sample in this decode.
const scenarioClicks={
 "Deep-Work-01.mp3": [35.729292],
 "Focus-Timer-01.mp3": [6.0905,10.211,12.07125],
 "Anxiety-Relief-01.mp3": [4.810771,6.911021,8.999,10.779417,11.071021,16.270958,17.231167,23.930917],
 "Arousal-01.mp3": [4.689104,12.620938],
 "Baby-Sleep-01.mp3": [8.308833],
 "Binaural-Beats-01.mp3": [0.108438,8.549146,20.580958,20.649104],
 "Brain-Massage-01.mp3": [9.671375,9.706083],
 "Chores-01.mp3": [0.139833],
 "Create-01.mp3": [0.189917,0.381917,13.949729,15.970042],
 "Self-Care-01.mp3": [0.109917,0.190146,0.350646,9.062104,11.938187],
 "Read-01.mp3": [0.22825,8.231667],
 "Wake-Up-01.mp3": [8.241604]
}
function repairScenario(b,spots){
 const sr=b.sampleRate,r=Math.round(.003*sr),k=Math.round(.001*sr)
 const channels=Array.from({length:b.numberOfChannels},(_,c)=>b.getChannelData(c))
 const kernel=Float64Array.from({length:2*k+1},(_,i)=>Math.exp(-.5*((i-k)/(.00028*sr))**2))
 const sum=kernel.reduce((a,v)=>a+v,0)
 for(const t of spots){
  const n=Math.round(t*sr)
  if(n-r-k<0||n+r+k>=b.length)continue
  let peak=0
  for(const x of channels){
   for(let i=n-k;i<=n+k;i++)peak=Math.max(peak,Math.abs(2*x[i]-x[i-1]-x[i+1]))
  }
  if(peak<.002*(48000/sr)**2)continue
  let nearby=0
  const radius=Math.round(.02*sr)
  if(n<radius+1||n+radius+1>=b.length)continue
  for(const x of channels){
   for(let i=n-radius;i<=n+radius;i++){
    if(Math.abs(i-n)>r)nearby=Math.max(nearby,Math.abs(2*x[i]-x[i-1]-x[i+1]))
   }
  }
  if(peak<12*nearby)continue
  for(const x of channels){
   const original=x.slice(n-r-k,n+r+k+1)
   for(let i=0;i<=2*r;i++){
    let smooth=0
    for(let j=0;j<kernel.length;j++)smooth+=original[i+j]*kernel[j]
    const w=.5+.5*Math.cos(Math.PI*Math.max(0,Math.abs(i-r)-k)/(r-k))
    x[n-r+i]+=w*(smooth/sum-original[i+k])
   }
  }
 }
}
async function sample(t,loop=true){
 const key=t.file+(loop?'loop':'raw')
 if(cache.has(key)){
  const hit=cache.get(key)
  cache.delete(key);cache.set(key,hit)
  return hit
 }
 const result=(async()=>{
  const r=await fetch((globalThis.sonaStudioRoot||'')+'audio/'+t.file)
  if(!r.ok)throw Error('Нет записи')
  const b=await ctx.decodeAudioData(await r.arrayBuffer())
  // One measured stereo gain for the whole take, applied once per decoded buffer.
  const trim=t.gain??1
  if(trim!==1)for(let ch=0;ch<b.numberOfChannels;ch++){
   const pcm=b.getChannelData(ch)
   for(let i=0;i<pcm.length;i++)pcm[i]*=trim
  }
  if(Object.hasOwn(scenarioClicks,t.file))repairScenario(b,scenarioClicks[t.file])
  if(!loop)return b
  // Equal-power overlap, baked into both channels. Native loops survive throttled tabs.
  const sr=b.sampleRate,k=Math.floor(Math.min(2.8,b.duration*.19)*sr)
  const start=Math.floor(Math.min(2,b.duration*.14)*sr),end=b.length-Math.round(.36*sr)
  const len=end-start-k,buf=ctx.createBuffer(b.numberOfChannels,len,sr)
  for(let ch=0;ch<b.numberOfChannels;ch++){
   const src=b.getChannelData(ch),dst=buf.getChannelData(ch)
   dst.set(src.subarray(start+k,end))
   for(let j=0;j<k;j++){
    const phi=j*Math.PI*.5/k
    dst[len-k+j]=dst[len-k+j]*Math.cos(phi)+src[start+j]*Math.sin(phi)
   }
  }
  return buf
 })()
 if(cache.size>=10)cache.delete(cache.keys().next().value)
 cache.set(key,result)
 try{
  const decoded=await result
  // Bound retained PCM independently of clip length. Playing sources retain
  // their own buffers and can finish normally after cache eviction.
  result.bytes=decoded.length*decoded.numberOfChannels*4
  let size=0
  for(const [name,clip] of Array.from(cache).reverse()){
   if(!clip.bytes)continue
   if(size+clip.bytes>64*1024*1024)cache.delete(name)
   else size+=clip.bytes
  }
  return decoded
 }catch(e){if(cache.get(key)===result)cache.delete(key);throw e}
}
// Queue the incoming excerpt on the audio clock, before the current one ends.
// Avoid reusing the same session or matched fragments when possible.
function following(u,current){
 const list=current.g.takes
 if(!u.pool.length)u.pool=list.filter(x=>x!==current.t)
 const refs=t=>t.similar.split(', ').map(x=>x.trim())
 const matches=(t,x)=>refs(t).some(y=>y===String(x.n)||y===x.file.slice(0,-4))
 const fresh=u.pool.filter(t=>!matches(current.t,t)&&!matches(t,current.t))
 const choices=fresh.length?fresh:u.pool
 const t=u.guide?choices.map(t=>({t,cost:Math.random()*.5+
    u.guide.cost(list.indexOf(t),u.recent,ctx.currentTime-u.anchor)}))
    .sort((a,b)=>a.cost-b.cost)[0].t:choices[Math.floor(Math.random()*choices.length)]
 u.pool.splice(u.pool.indexOf(t),1)
 return {...current,t}
}
const fadeIn=Float32Array.from({length:97},(_,n)=>Math.sin(n*Math.PI/192))
const fadeOut=fadeIn.slice().reverse()
async function queueClip(u,item,when,overlap,decoded){
 const b=decoded||await sample(item.t,false)
 if(u.scene===3){
  // Always use an independent copy so the library stays unprocessed.
  if(!u.sleep)u.sleep=new Map()
  if(!u.sleep.has(item.t)){
   const copy=ctx.createBuffer(b.numberOfChannels,b.length,b.sampleRate)
   for(let c=0;c<b.numberOfChannels;c++)copy.copyToChannel(b.getChannelData(c),c)
   u.sleep.set(item.t,sleepBody(copy))
  }
 }
 if(u.dead||u.serial!==revision)return
 const opt=u.scene?sceneOptions(u.scene,item.t):{skip:0,fade:2.25}
 const t=Math.max(ctx.currentTime,when),span=b.duration-opt.skip
 const fade=Math.min(opt.fade,span*(u.scene?.43:.18))
 const end=t+(opt.span?opt.span+fade:span)
 const src=ctx.createBufferSource(),env=ctx.createGain()
 src.buffer=u.sleep?.get(item.t)||b;src.connect(env).connect(u.low)
 if(overlap){
  env.gain.value=0
  env.gain.setValueCurveAtTime(fadeIn,t,overlap)
 }
 env.gain.setValueCurveAtTime(fadeOut,end-fade,fade)
 src.start(t,opt.skip,end-t);u.sources.push(src)
 // Expose the active decoded clip to the shape animation without changing playback.
 const markClip=()=>{
  if(u.guide){
   u.current=item.t;u.sectionStart=t;u.anchor??=t
   u.recent=[...(u.recent||[]),item.g.takes.indexOf(item.t)].slice(-3)
   u.guide.remember(item.t)
  }
  if(item.g===groups[9])u.shapeClip={buffer:b,origin:t-opt.skip}
 }
 if(!overlap)markClip()
 // Prepare one item ahead. On a suspended context callbacks wait with the audio.
 const ahead=async()=>{
  const next=u.pending||(u.scene===4?item:following(u,item))
  u.pending=next
  // Keep the decoded take available if the next download fails or stalls.
  // Use the audio clock so a user pause cannot consume the retry window.
  const guard=ctx.createConstantSource()
  guard.offset.value=0;guard.connect(u.low)
  const incoming=sample(next.t,false)
  const key=next.t.file+'raw',cached=cache.get(key)
  const timeout=new Promise((_,reject)=>{guard.onended=()=>{
   if(cache.get(key)===cached)cache.delete(key)
   reject(Error('Загрузка задержалась'))
  }})
  guard.start();guard.stop(Math.max(ctx.currentTime+.1,end-fade-.75))
  try{
   const audio=await Promise.race([incoming,timeout])
   if(u.dead||u.serial!==revision)return
   u.pending=null
   await queueClip(u,next,end-fade,fade,audio)
  }catch{
   if(u.dead||u.serial!==revision)return
   toast('Повторяем фрагмент, пока загружается следующий')
   await queueClip(u,item,end-fade,fade,b)
  }finally{
   guard.onended=null;guard.disconnect();guard.stop()
  }
 }
 if(overlap){
  const cue=ctx.createConstantSource()
  cue.offset.value=0;cue.connect(env);cue.start(t);cue.stop(t+.02)
  cue.onended=()=>{
   cue.disconnect()
   if(u!==unit||u.dead||u.serial!==revision)return
   if(u.scene)positions[u.scene]=item.g.takes.indexOf(item.t)
   else record=item
   markClip()
   show();ahead()
  }
 }else ahead()
 src.onended=()=>{src.disconnect();env.disconnect();u.sources=u.sources.filter(x=>x!==src)}
}
// The optional reference path plays one stereo capture at its native rate and original
// channel balance. The only edits are skipping initial silence and a short
// fade at the end of the loop. No frequency split or other layer is attached.
async function playOriginal(u){
 if(!originalBuffer)originalBuffer=(async()=>{
  const bytes=window.focusAudio?fromBase64(window.focusAudio):await soundBytes('reference.mp3')
  const buffer=await ctx.decodeAudioData(bytes)
  const fade=Math.round(.025*buffer.sampleRate)
  for(let ch=0;ch<buffer.numberOfChannels;ch++){
   const pcm=buffer.getChannelData(ch)
   for(let i=0;i<fade;i++)pcm[pcm.length-1-i]*=i/fade
  }
  return buffer
 })().catch(e=>{originalBuffer=null;throw e})
 const buf=await originalBuffer
 if(u.dead||u.serial!==revision)return
 const source=ctx.createBufferSource(),trim=ctx.createGain()
 source.buffer=buf;source.loop=true;source.loopStart=6.45;source.loopEnd=buf.duration
 trim.gain.value=5.37
 source.connect(trim).connect(u.bus)
 u.anchor=ctx.currentTime+.04;u.original=true;u.period=buf.duration-source.loopStart
 u.sources.push(source);source.start(u.anchor,source.loopStart)
}
// Sleep takes share a long opening swell. Compensate only its broad envelope.
function sleepBody(buffer){
 const sr=buffer.sampleRate
 for(let ch=0;ch<buffer.numberOfChannels;ch++){
  const a=buffer.getChannelData(ch)
  for(let i=0;i<a.length;i++){
   const t=i/sr
   a[i]*=10**(Math.min(15,13.5-1.29*t+.022*t*t)/20)
  }
 }
 return buffer
}
const offsets=[0,-.0078,-.0335,-1.2072,.0872,-.0072]
function sceneOptions(m,t){
 if(m===1)return {skip:1.68+offsets[t.n-1],span:13.26,fade:2.652}
 if(m===2)return {skip:[.26,1.66,.4,2.1,4,1.9][t.n-1],fade:3.6}
 if(m===3)return {skip:3.8,fade:4.4}
 return {skip:6,fade:6}
}
function init(){
 if(ctx)return
 ctx=new AudioContext({sampleRate:48000,latencyHint:'playback'})
 // A unity path up to 0.82. Only exceptional mix peaks reach the soft knee.
 // No automatic make-up gain or envelope modulation of normal playback.
 const protect=ctx.createWaveShaper()
 protect.curve=Float32Array.from({length:65537},(_,i)=>{
  const v=(i-32768)/32768
  return Math.abs(v)<=.82?v:Math.sign(v)*(.82+.18*Math.tanh((Math.abs(v)-.82)/.18))
 })
 analysis=ctx.createAnalyser();analysis.fftSize=2048;analysis.smoothingTimeConstant=.68
 master=ctx.createGain();master.gain.value=0
 window.sonaStage?.continuity?.observe()
 cutoff=ctx.createGain();analysis.connect(master).connect(protect).connect(cutoff).connect(ctx.destination)
}
function retire(u,before=0,blend=0){
 if(!u||u.dead)return
 u.upcoming=null
 u.dead=true;u.request?.abort();u.startup?.abort()
 const now=ctx.currentTime
 const end=before?Math.max(now,before-.01):now+1.7
 if(before){
  // Silence the outgoing take before the new Focus onset, even on restart.
  const gain=u.bus.gain
  gain.cancelScheduledValues(now)
  gain.setValueAtTime(gain.value,now)
  gain.linearRampToValueAtTime(0,end)
 }else if(blend){
  const gain=u.bus.gain
  gain.cancelScheduledValues(now)
  gain.setValueAtTime(gain.value,now)
  gain.linearRampToValueAtTime(0,now+blend)
 }else ramp(u.bus.gain,0,.21)

 const clock=ctx.createConstantSource()
 clock.connect(u.bus);clock.offset.value=0;clock.start();clock.stop(end)
 clock.onended=()=>{
  u.sources.forEach(s=>{s.stop();s.disconnect()})
  u.bus.disconnect();clock.disconnect()
 }
}
async function bed(u,t,i,v){
 let layer=u.layers[i]
 if(layer){ramp(layer.gain,v,.39);return}
 if(!v||u.loading.has(i))return
 u.loading.add(i)
 try{
  const b=await sample(t)
  if(u.dead)return
  const s=ctx.createBufferSource();s.buffer=b;s.loop=true
  layer=ctx.createGain();layer.gain.value=0;u.layers[i]=layer
  s.connect(layer).connect(u.bus);s.start(0,Math.random()*b.duration)
  u.sources.push(s);ramp(layer.gain,u.values[i]*u.factor,.55)
 }finally{u.loading.delete(i)}
}
async function beds(u){
 const a=u.values
 u.factor=1/Math.sqrt(1+a.reduce((s,v)=>s+v*v,0))
 ramp(u.low.gain,field[0]*u.factor,.39)
 await Promise.all(a.map((v,i)=>bed(u,elements[i],i,v*u.factor)))
}
function filter(u){
 ramp(u.low.gain,(.5-tone[0])*16)
 ramp(u.high.gain,(tone[0]-.5)*16)
}
// A missing optional asset may fall back for a fresh start, never for
// a saved run. Its session-specific parameters must be replayed exactly.
async function prepareGuide(u,index,items,session){
 if(session?session.version!==6:!experiment)return
 const {signal}=u.startup
 let timer
 try{
  const load=async()=>{
   const {prepare,shade}=await import((globalThis.sonaStudioRoot||'./')+'adaptive.mjs?v=1')
   return {guide:await prepare(index,items,limit,signal,session?.profile),shade}
  }
  const optional=new Promise((_,reject)=>{timer=setTimeout(reject,2500)})
  Object.assign(u,await Promise.race([load(),optional]))
  u.replay=!!session
 }catch(e){
  if(signal.aborted)throw signal.reason
  if(session)throw Error('Не удалось загрузить параметры сеанса')
  toast('Нет данных для адаптации. Играет обычная версия')
 }finally{clearTimeout(timer)}
}
async function build(session){
 preparing?.abort()
 const request=new AbortController()
 preparing=request
 resumeSession=session
 const serial=++revision,selection=record,m=mode
 const scene=selection?null:m
 const queue=window.sonaStage?.sequences
 const staged=queue?.takePrepared(unit)
 const longSet=extended[scene!==null?groups.indexOf(originals[m]):selection?.direct?selection.i:-1]
 loading=serial;show()
 const u={serial,index:mainIndex(),scene,startup:request,pool:[],bus:ctx.createGain(),sources:[],layers:[],loading:new Set(),values:nature}
 u.bus.gain.value=0
 try{
  if(selection?.g.sound){
   selection.g.sound(u,selection.t)
  }else if(selection?.session||selection?.interval){
   await sessionSound(u,selection,staged)
  }else if(scene===0&&focusProfile==='deep'){
   await loadFocus(request.signal)
   if(serial!==revision)return
   await prepareGuide(u,0,deepBank,session)
   if(serial!==revision)return
   const next=session||freshFocus(!withIntro,u.guide)
   await deepStart(u,next,request.signal)
   if(!session&&serial===revision)rememberFocus(next)
  }else if(scene===0){
   await playOriginal(u)
  }else if(longSet){
   await prepareGuide(u,mainIndex(),longSet)
   if(serial!==revision)return
   await landscape(u,longSet,request.signal,u.guide?null:staged)
  }else if(scene!==null){
   const g=originals[m],t=g.takes[positions[m]]
   u.low=ctx.createGain()
   u.low.gain.value=m===4?field[0]:1
   u.low.connect(u.bus)
   await queueClip(u,{g,t},0,0)
   if(m===4)await beds(u)
  }else if(selection){

   if(selection.direct&&auto&&[8,9,13,14,15].includes(selection.i)){
    await prepareGuide(u,selection.i,selection.g.takes)
    if(serial!==revision)return
   }
   u.low=ctx.createBiquadFilter();u.low.type='lowshelf';u.low.frequency.value=250
   u.high=ctx.createBiquadFilter();u.high.type='highshelf';u.high.frequency.value=2200
   filter(u);u.low.connect(u.high).connect(u.bus)
   if(auto&&selection.g.takes.length>1)await queueClip(u,selection,0,0)
   else{
    const b=await sample(selection.t)
    const s=ctx.createBufferSource();s.buffer=b;s.loop=true
    s.connect(u.low);u.sources.push(s);s.start()
   }
  }
  if(serial!==revision){retire(u);return}
  const switching=!!unit
  // Let the outgoing scene cover the rising attack of the incoming one.
  // A cold start and reference recordings retain their original envelopes.
  const blend=longSet ? 1.24 : (selection?.session||selection?.interval) ? .62 : 0
  retire(unit,u.deep||u.original?u.anchor:0,blend)
  unit=u;u.bus.connect(analysis);ramp(u.bus.gain,1,switching?.26:.055)
  if(selection?.session||selection?.interval)sessionEnvelope(u)
  if(armed&&playing)resetClock(limit,false,selection?.offset||0)
  queue?.planAhead(u)
  resumeSession=undefined
  loading=0;show()
 }catch(e){retire(u);if(serial===revision){console.error(e);pause();if(window.sonaStage?.failed)return window.sonaStage.failed();toast('Не удалось загрузить звук. Нажми ▶ для повтора или открой плеер в Chrome.')}}
 finally{if(preparing===request)preparing=null}
}
function change(session){
 resumeSession=session
 show()
 if(playing)return build(session)
 loading=0;revision++
 if(ctx)retire(unit,ctx.currentTime+.06)
 unit=null
}
async function start(session,restart=false){
 const controls=window.sonaStage?.continuity
 init();controls?.claim();playing=true;show()
 if(controls){
  const ready=await controls.resume()
  if(!ready&&playing){
   pause()
   window.sonaStage.failed()
   return
  }
 }else await ctx.resume()
 if(!playing)return
 if(!limit)clearCue()
 ramp(master.gain,level,.09)
 if(!unit||restart)await build(restart?session:resumeSession)
 else if(armed)resetClock(limit,false,record?.offset||0)
}
function pause(){
 // During a switch, unit still belongs to the outgoing mode. Resuming
 // that graph would play the wrong take and its queue is already obsolete.
 if(loading||!unit){
  revision++;loading=0
  preparing?.abort()
  retire(unit,ctx.currentTime+.07)
  unit=null
 }
 playing=false;show();ramp(master.gain,0,.03)
 setTimeout(()=>{if(!playing)ctx.suspend()},180)
}
$('#play').onclick=()=>finished?begin(record.i,record.minutes):playing?pause():start()
document.onkeydown=e=>{if(e.code==='Space'&&!dlg.open&&!e.repeat&&e.target.tagName!=='INPUT'&&!(e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))){e.preventDefault();$('#play').click()}}
$('#next').onclick=()=>{
 if(timed())return browse(true)
 if(playing&&!loading&&unit?.guide&&!unit.replay&&ctx.currentTime-unit.sectionStart>=10)
  unit.guide.remember(unit.current,'avoid')
 if(!record&&mode===0){
  focusProfile='deep'
  start(undefined,true)
  toast('Новая вариация Endel Focus')
  return
 }
 if((record?.direct||!record)&&extended[mainIndex()]){
  start(undefined,true)
  return
 }
 if(record){
  const {g,t,i}=record
  if(g.takes.length===1)return choose((i+1)%groups.length,0)
  const j=(g.takes.indexOf(t)+1)%g.takes.length
  if(record.direct){record={...record,t:g.takes[j]};change();if(!playing)start();return}
  return choose(i,j)
 }
 if(mode===4){
  nature.fill(0)
  for(const k of nature.map((_,i)=>i).sort(()=>Math.random()-.5).slice(0,3))nature[k]=.27+Math.random()*.44
 }
 if(playing)build();else start()
 toast('Новый вариант')
}
function openPanel(title){
 dlg.classList.remove('wide')
 $('h2').textContent=title;content.replaceChildren()
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
$('#close').onclick=()=>dlg.close()
dlg.onclick=e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}}
function textLine(t){const p=document.createElement('p');p.textContent=t;content.append(p)}
function slider(name,arr,i,fn){
 const label=document.createElement('label')
 label.innerHTML=name+'<input type="range" min="0" max="100">'
 const el=label.lastChild;el.value=Math.round(arr[i]*100);el.style.setProperty('--v',el.value+'%')
 el.oninput=()=>{arr[i]=el.value/100;el.style.setProperty('--v',el.value+'%');fn()}
 content.append(label)
}
function longDescription(items){
 if(items===extended[12])return items.length+' фрагментов. После вступления музыка постепенно переходит в тихий фон.'
 if(items===extended[6])return items.length+' фрагментов с плавными переходами по 10 секунд.'
 if(items===extended[1])return items.length+' фрагментов с переходами в ритме музыки.'
 return (items.length===4?'4 фрагмента':items.length+' фрагментов')+' с плавными переходами по 8 секунд.'
}
function mixer(){
 openPanel(window.sonaStage?.addSettings?'Настройки':'Микшер')
 window.sonaStage?.addSettings?.(content)
 if(timed()){
  textLine('Вступление проигрывается один раз. Основной фрагмент повторяется с плавным переходом.')
  button(content,'Настроить сценарий',()=>configure(record.i,record.minutes))
  if(!finished)button(content,'Завершить сеанс',()=>{dlg.close();finishClock()})
 }else if(record){
  if(record.i===11)noisePanel()
  const longMode=record.direct&&extended[record.i]
  if(!longMode&&record.g.takes.length>1)button(content,'Смена записей <span>'+(auto?'Авто':'Повтор одной')+'</span>',()=>{auto=!auto;change();mixer()})
  textLine((longMode?longDescription(longMode)+' ':record.g.takes.length>1&&auto?'Записи режима плавно сменяют друг друга. ':'Фрагмент играет по кругу с плавным переходом. ')+'Сдвигай ползунок вправо, чтобы сделать звук светлее.')
  slider('Тембр',tone,0,()=>{if(unit?.high)filter(unit)})
  button(content,'Другие записи',()=>catalog(record.g.scenario))
 }else if(mode===0){
  textLine(focusProfile==='recording'?'Запись Endel Focus проигрывается по кругу в исходном порядке. Громкость настроена по записям Endel.':'Стрелки запускают новую последовательность фрагментов Endel Focus. Пауза сохраняет место.')
  for(const [key,label] of [['deep','Длинный сеанс'],['recording','Исходная запись Endel']]){
   button(content,label+(focusProfile===key?' <span>✓</span>':''),()=>{
    if(focusProfile===key)return
    focusProfile=key
    change();mixer()
   },focusProfile===key)
  }
  button(content,'Фокус на 25 минут <span>▶</span>',()=>{
   focusProfile='deep';bands.fill(1)
   dlg.close();resetClock(25,true);start({seed:52120651},true)
  })
  if(focusProfile==='deep'){
   content.append(document.createElement('hr'))
   ;['Низкие','Средние','Высокие'].forEach((label,i)=>slider(label,bands,i,()=>unit?.setMix?.()))
   button(content,'Восстановить баланс Focus',()=>{bands.fill(1);unit?.setMix?.();mixer()})
   button(content,'Вступление при запуске <span>'+(withIntro?'Вкл':'Выкл')+'</span>',()=>{
    withIntro=!withIntro
    try{localStorage.setItem(introKey,withIntro?'on':'off')}catch{}
    mixer()
   })
   if(withIntro)textLine('Вступление звучит целиком. Стрелки выбирают другой дубль.')
   if(unit?.deep&&!loading)button(content,savedFocus?'Заменить сохранённый сеанс':'Сохранить этот сеанс',()=>{
    if(unit.guide&&!unit.replay)unit.guide.remember(unit.current,'prefer')
    savedFocus={...(unit.guide?{profile:unit.guide.profile}:{}),version:unit.version,seed:unit.seed,opening:unit.opening,route:unit.route,skip:unit.skipIntro,bands:[...bands]}
    try{localStorage.setItem(saveKey,JSON.stringify(savedFocus))}
    catch{toast('Сохранено до закрытия страницы')}
    mixer()
    const saved=document.createElement('p');saved.textContent='Сеанс сохранён. Новый заменит его.'
    content.append(saved)
   })
   if(savedFocus&&Number.isInteger(savedFocus.seed)&&savedFocus.bands?.length===3)button(content,'Повторить сохранённый сеанс',()=>{
    focusProfile='deep';bands.splice(0,3,...savedFocus.bands)
    dlg.close();start(savedFocus,true)
   })
  }
  button(content,'Другие записи Focus',()=>takes(groups.indexOf(originals[0])))
 }else if(mode<4){
  textLine(profiles[mode]+' · '+longDescription(extended[mainIndex()]))
  slider('Тембр',tone,0,()=>{if(unit?.high)filter(unit)})
  button(content,'Выбрать запись',()=>takes(groups.indexOf(originals[mode])))
 }else{
  textLine('Основная запись Endel Nature Elements и девять дополнительных записей Endel.')
  slider('Основа',field,0,()=>{if(unit?.scene===4)ramp(unit.low.gain,field[0]*(unit.factor??1))})
  nature.forEach((v,i)=>slider(elements[i].label,nature,i,()=>{
   if(unit?.scene===4)beds(unit).catch(()=>toast('Не удалось загрузить фон'))
  }))
 }
 content.append(document.createElement('hr'))
 if(!timed()&&!nav){content.append(timerControl);tick()}
 button(content,'Анимация <span>'+(still?'Выкл':'Вкл')+'</span>',()=>{still=!still;mixer()})
}
if($('#mixer'))$('#mixer').onclick=mixer
function choose(i,j){
 leaveSession()
 const g=groups[i];record={g,i,t:g.takes[j]};dlg.close();change();if(!playing)start()
}
function takes(i){
 const g=groups[i];openPanel(g.name)
 button(content,'← Все записи',()=>catalog(g.scenario))
 g.takes.forEach((t,j)=>button(content,'<span>'+pad(t.n)+'　'+t.label+(t.similar?'<small>Похожие фрагменты · '+t.similar+'</small>':'')+'</span><small>'+format(t.seconds)+'</small>',()=>choose(i,j),record?.t===t))
}
function catalog(scenario=false){
 openPanel('Фонотека')
 const tabs=document.createElement('div');tabs.className='tabs';content.append(tabs)
 button(tabs,'Режимы · 16',()=>catalog(false),!scenario)
 button(tabs,'Сценарии · 17',()=>catalog(true),scenario)
 textLine(scenario?'Фрагменты сценариев. Нажми на название для прослушивания.':'Выбери режим и запись. Чтобы вернуться к сеансу, выбери режим на главном экране.')
 groups.forEach((g,i)=>{if(g.scenario===scenario)button(content,g.name+'<small>'+(scenario?format(g.takes[0].seconds):g.takes.length+'　›')+'</small>',()=>scenario?choose(i,0):takes(i),record?.i===i)})
}
if($('#library'))$('#library').onclick=()=>catalog(record?.g.scenario)
const timerControl=$('#timer')||document.createElement('button')
timerControl.id='timer'
if(!nav)timerControl.innerHTML='<span id="time">Таймер</span>'+svg('chevron')
timerControl.onclick=timerPanel
setInterval(()=>{if(limit||playing&&!window.sonaStage)tick()},250)
show()
