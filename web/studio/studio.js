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
let mode=0,record=null,shape=0,revision=0,ctx,analysis,master,unit,ready,playing=false,deadline=0,limit=0
const profiles=['Focus','Dynamic Focus','Relax','Sleep','Nature Elements']
const originals=profiles.map(name=>groups.find(g=>g.name===name))
const synthModes=[false,false,false,false],positions=[0,0,0,3,4],bands=[1,1,1],field=[1]
let focusReady,focusProfile='deep',seed=1+Math.floor(Math.random()*2147483646),loading=0
let savedFocus,withIntro=true
try{withIntro=localStorage.getItem('sona.intro')!=='off'}catch{}
try{savedFocus=JSON.parse(localStorage.getItem('sona.savedFocus'))}catch{}
const reference=()=>!record&&!synthModes[mode]
let auto=true,level=1,previous=1,notice,still=matchMedia('(prefers-reduced-motion: reduce)').matches
try{
 const stored=localStorage.getItem('sona.volume.v2')
 if(stored!==null&&Number.isFinite(+stored)&&+stored>=0&&+stored<=1){
  level=+stored
  if(level)previous=level
 }
}catch{}
const mix=[.83,.88,.93,.82,.83],nature=Array(9).fill(0),extras=[0,0,0,0],tone=[.5]
const elements=groups.find(g=>g.name==='Nature Elements').takes.slice(-9)
const button=(parent,html,fn,active=false)=>{
 const el=document.createElement('button');el.innerHTML=html;el.onclick=fn
 if(active)el.className='active'
 parent.append(el);return el
}
const pad=n=>String(n).padStart(2,'0')
const format=n=>Math.floor(n/60)+':'+pad(Math.floor(n%60))
const toast=t=>{clearTimeout(notice);$('#toast').hidden=false;$('#toast').textContent=t;notice=setTimeout(()=>$('#toast').hidden=true,2100)}
function updateElapsed(){
 const el=$('#elapsed')
 if(el&&unit?.deep)el.textContent=format(Math.max(0,ctx.currentTime-unit.anchor))
}
function show(){
 shape=families[mainIndex()]
 document.documentElement.style.setProperty('--accent',hues[mainIndex()])
 $('h1').textContent=record&&!record.direct&&!timed()?record.g.name:titles[mainIndex()]
 const caption=timed()?record.g.name+' · '+record.minutes+' мин':record?.direct?(record.i===11?'Colored Noises · '+record.t.label:'Записи Endel · '+record.g.name):record?'Endel · Запись '+pad(record.t.n)+' · '+format(record.t.seconds)
  :!reference()?'Синтез Sona':mode===0?'Endel Focus · '+({deep:(unit?.deep?unit.part:'Длинный сеанс'),session:'Сеанс',pulse:'Пульс',recording:'Оригинал'})[focusProfile]
  :'Записи Endel · '+profiles[mode]
 $('#subtitle').innerHTML=svg('signal')+(playing&&loading===revision&&loading?'Подготовка звука…':caption)
 if(unit?.deep&&reference()&&mode===0&&focusProfile==='deep'&&!loading){
  const elapsed=document.createElement('span');elapsed.id='elapsed'
  $('#subtitle').append(elapsed);updateElapsed()
 }
 $$('#quick button').forEach((b,i)=>b.setAttribute('aria-pressed',!record&&i===mode))
 $('#library').classList.toggle('active',!!record&&!record.direct&&!timed())
 $('#allModes').setAttribute('aria-pressed',!timed()&&(!record||!!record.direct))
 $('#scenarios').setAttribute('aria-pressed',timed())
 updateProgress()
 $('#play').innerHTML=svg(playing?'pause':'play');$('#play').title=playing?'Пауза':'Играть'
 $('#next').innerHTML=svg(timed()?'library':'mix')
 $('#next').title=timed()?'Выбрать сценарий':record?'Следующая запись':'Новый вариант'
 $('#mute').innerHTML=svg(level?'volume':'muted');$('#mute').title=level?'Выключить звук':'Включить звук'
 $('#volumePct').textContent=Math.round(level*100)+'%'
 $('#vol').value=Math.round(level*100);$('#vol').style.setProperty('--v',$('#vol').value+'%')
}
$('#allModes').onclick=()=>browse(false)
$('#scenarios').onclick=()=>browse(true)
modes.forEach((n,i)=>button(nav,svg(icons[i])+n,()=>{if(!record&&i===mode)return;leaveSession();record=null;mode=i;change()}))
function setVolume(v){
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
document.onfullscreenchange=()=>$('#full').title=document.fullscreenElement?'Свернуть':'На весь экран'
function ramp(p,v,t=.23){p.cancelScheduledValues(ctx.currentTime);p.setTargetAtTime(v,ctx.currentTime,t)}
const cache=new Map()
async function sample(t,loop=true){
 const key=t.file+(loop?'loop':'raw')
 if(cache.has(key))return cache.get(key)
 const result=(async()=>{
  const r=await fetch('audio/'+t.file)
  if(!r.ok)throw Error('Нет записи')
  const b=await ctx.decodeAudioData(await r.arrayBuffer())
  // One measured stereo gain for the whole take, applied once per decoded buffer.
  const trim=t.gain??1
  if(trim!==1)for(let ch=0;ch<b.numberOfChannels;ch++){
   const pcm=b.getChannelData(ch)
   for(let i=0;i<pcm.length;i++)pcm[i]*=trim
  }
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
 try{return await result}catch(e){cache.delete(key);throw e}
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
 const t=choices[Math.floor(Math.random()*choices.length)]
 u.pool.splice(u.pool.indexOf(t),1)
 return {...current,t}
}
const fadeIn=Float32Array.from({length:97},(_,n)=>Math.sin(n*Math.PI/192))
const fadeOut=fadeIn.slice().reverse()
async function queueClip(u,item,when,overlap){
 const b=await sample(item.t,false)
 if(u.scene===3){
  // Always use an independent copy so the library stays unprocessed.
  if(!u.sleep)u.sleep=new Map()
  if(!u.sleep.has(item.t)){
   const copy=ctx.createBuffer(b.numberOfChannels,b.length,b.sampleRate)
   for(let c=0;c<b.numberOfChannels;c++)copy.copyToChannel(b.getChannelData(c),c)
   u.sleep.set(item.t,sleepBody(copy))
  }
 }
 if(u.dead)return
 const opt=u.scene?sceneOptions(u.scene,item.t):{skip:0,fade:2.25}
 const t=Math.max(ctx.currentTime,when),span=b.duration-opt.skip
 const fade=Math.min(opt.fade,span*(u.scene?.43:.18))
 const end=t+(opt.span?opt.span+fade:span)
 const src=ctx.createBufferSource(),env=ctx.createGain()
 src.buffer=u.sleep?.get(item.t)||b;src.connect(env).connect(u.low)
 if(overlap)env.gain.setValueCurveAtTime(fadeIn,t,overlap)
 env.gain.setValueCurveAtTime(fadeOut,end-fade,fade)
 src.start(t,opt.skip,end-t);u.sources.push(src)
 // Prepare one item ahead. On a suspended context callbacks wait with the audio.
 const next=u.scene===4?item:following(u,item)
 const ahead=()=>queueClip(u,next,end-fade,fade).catch(()=>{if(!u.dead)toast('Не удалось загрузить следующую запись')})
 if(overlap){
  const cue=ctx.createConstantSource()
  cue.offset.value=0;cue.connect(env);cue.start(t);cue.stop(t+.02)
  cue.onended=()=>{
   cue.disconnect()
   if(u!==unit||u.dead||u.serial!==revision)return
   if(u.scene)positions[u.scene]=item.g.takes.indexOf(item.t)
   else record=item
   show();ahead()
  }
 }else ahead()
 src.onended=()=>{src.disconnect();env.disconnect();u.sources=u.sources.filter(x=>x!==src)}
}
// Keep the decoded bank on the worklet thread. Reuse it after changing modes.
async function originalFocus(){
 if(!focusReady)focusReady=(async()=>{
  const url=window.focusCode?URL.createObjectURL(new Blob([window.focusCode],{type:'text/javascript'})):'focus.js'
  try{
   const bytes=window.focusAudio?fromBase64(window.focusAudio):
    await fetch('reference.mp3').then(r=>{if(!r.ok)throw Error('Focus MP3');return r.arrayBuffer()})
   const [audio]=await Promise.all([ctx.decodeAudioData(bytes),ctx.audioWorklet.addModule(url)])
   const channels=[0,1].map(ch=>audio.getChannelData(ch).slice())
   const bank=await new Promise((resolve,reject)=>{
    const worker=new Worker(url)
    worker.onmessage=e=>{worker.terminate();resolve(e.data)}
    worker.onerror=e=>{worker.terminate();reject(e)}
    worker.postMessage(channels,channels.map(a=>a.buffer))
   })
   const node=new AudioWorkletNode(ctx,'focus',{numberOfInputs:0,outputChannelCount:[2]})
   node.port.postMessage({bank},bank.flat().map(a=>a.buffer))
   return node
  }finally{if(window.focusCode)URL.revokeObjectURL(url)}
 })().catch(e=>{focusReady=null;throw e})
 return focusReady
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
 cutoff=ctx.createGain();analysis.connect(master).connect(protect).connect(cutoff).connect(ctx.destination)
}
function retire(u){
 if(!u)return
 u.dead=true;ramp(u.bus.gain,0,.21)

 const clock=ctx.createConstantSource()
 clock.connect(u.bus);clock.offset.value=0;clock.start();clock.stop(ctx.currentTime+1.7)
 clock.onended=()=>{
  if(u.focus){
   u.focus.disconnect(u.focusDest||u.bus)
   if(unit?.focus!==u.focus)u.focus.port.postMessage({stop:true})
  }
  u.sources.forEach(s=>{if(s.port)s.port.postMessage({stop:true});else s.stop();s.disconnect()});u.bus.disconnect();clock.disconnect()}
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
 u.factor=(u.natural?1:.6)/Math.sqrt(1+a.reduce((s,v)=>s+v*v,0))
 if(u.natural)ramp(u.low.gain,field[0]*u.factor,.39)
 await Promise.all(a.map((v,i)=>bed(u,elements[u.natural?i:[0,3,4,8][i]],i,v*u.factor)))
}
function filter(u){
 ramp(u.low.gain,(.5-tone[0])*16)
 ramp(u.high.gain,(tone[0]-.5)*16)
}
async function build(skipIntro=!withIntro){
 const serial=++revision,selection=record,m=mode
 const scene=!selection&&!synthModes[m]?m:null
 const longSet=extended[scene!==null?groups.indexOf(originals[m]):selection?.direct?selection.i:-1]
 loading=serial;show()
 const u={serial,scene,pool:[],bus:ctx.createGain(),sources:[],layers:[],loading:new Set(),natural:m===4,values:m===4?nature:extras}
 u.bus.gain.value=0
 try{
  if(selection?.session){
   await sessionSound(u,selection)
  }else if(scene===0&&focusProfile==='deep'){
   await deepStart(u,skipIntro)
  }else if(scene===0){
   const focus=await originalFocus()
   if(serial!==revision)return
   if(unit?.focus===focus){unit.bus.gain.cancelScheduledValues(ctx.currentTime);unit.bus.gain.value=0}
   u.focus=focus;focus.connect(u.bus)
   focus.port.postMessage({start:true,profile:focusProfile,seed,mix:bands})
  }else if(longSet){
   await landscape(u,longSet)
  }else if(scene!==null){
   const g=originals[m],t=g.takes[positions[m]]
   u.low=ctx.createGain()
   u.low.gain.value=m===4?field[0]:1
   u.low.connect(u.bus)
   await queueClip(u,{g,t},0,0)
   if(m===4)await beds(u)
  }else if(selection){

   u.low=ctx.createBiquadFilter();u.low.type='lowshelf';u.low.frequency.value=250
   u.high=ctx.createBiquadFilter();u.high.type='highshelf';u.high.frequency.value=2200
   filter(u);u.low.connect(u.high).connect(u.bus)
   if(auto&&selection.g.takes.length>1)await queueClip(u,selection,0,0)
   else{
    const b=await sample(selection.t)
    const s=ctx.createBufferSource();s.buffer=b;s.loop=true
    s.connect(u.low);u.sources.push(s);s.start()
   }
  }else{
   if(m!==4){
    if(!ready)ready=ctx.audioWorklet.addModule('sound.js').catch(e=>{ready=null;throw e})
    await ready
    const s=new AudioWorkletNode(ctx,'sona',{numberOfInputs:0,outputChannelCount:[2],processorOptions:{mode:m,seed:1+Math.floor(Math.random()*2147483646)}})
    s.connect(u.bus);u.synth=s;u.sources.push(s);s.port.postMessage({mix})
   }
   await beds(u)
  }
  if(serial!==revision){retire(u);return}
  const switching=!!unit
  retire(unit);unit=u;u.bus.connect(analysis);ramp(u.bus.gain,1,switching?.26:.055)
  if(selection?.session)sessionEnvelope(u)
  if(armed&&playing)resetClock(limit)
  loading=0;show()
 }catch(e){retire(u);if(serial===revision){loading=0;console.error(e);pause();retire(unit);unit=null;toast('Не удалось загрузить звук. Нажми ▶ для повтора или открой плеер в Chrome.')}}
}
function change(){
 show()
 if(playing)return build()
 loading=0;revision++
 if(ctx)retire(unit)
 unit=null
}
async function start(skipIntro=undefined,restart=false){
 init();playing=true;show()
 await ctx.resume()
 if(!playing)return
 if(!limit)clearCue()
 ramp(master.gain,level,.09)
 if(!unit||skipIntro||restart)await build(skipIntro)
 else if(armed)resetClock(limit)
}
function pause(){
 if(loading||!unit){revision++;loading=0}
 playing=false;show();ramp(master.gain,0,.03)
 setTimeout(()=>{if(!playing)ctx.suspend()},180)
}
$('#play').onclick=()=>finished?begin(record.i,record.minutes):playing?pause():start()
document.onkeydown=e=>{if(e.code==='Space'&&!dlg.open&&!e.repeat&&e.target.tagName!=='INPUT'&&!(e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))){e.preventDefault();$('#play').click()}}
$('#next').onclick=()=>{
 if(timed())return browse(true)
 if(reference()&&mode===0){
  seed=1+Math.floor(Math.random()*2147483646)
  if(focusProfile==='deep'){
   start(true)
   toast('Новая вариация без вступления')
   return
  }
  if(!playing)start()
  if(unit?.focus)unit.focus.port.postMessage({shuffle:seed})
  else if(playing)originalFocus().then(node=>{if(reference()&&mode===0)node.port.postMessage({shuffle:seed})}).catch(()=>{})
  toast(focusProfile==='recording'?'Запись с начала':'Вариация на следующем такте')
  return
 }
 if((record?.direct||reference())&&extended[mainIndex()]){
  start(false,true)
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
function mixer(){
 openPanel('Микшер')
 if(!record&&mode<4){
  const tabs=document.createElement('div');tabs.className='tabs';content.append(tabs)
  for(const useSynth of [false,true])button(tabs,useSynth?'Синтез Sona':'Запись Endel',()=>{
   if(useSynth!==synthModes[mode]){synthModes[mode]=useSynth;change();mixer()}
  },synthModes[mode]===useSynth)
 }
 if(timed()){
  textLine(record.i===18||record.i===26?'Вступление и сеанс Focus.':'Вступление проигрывается один раз. Основной фрагмент повторяется с плавным переходом.')
  button(content,'Настроить сценарий',()=>configure(record.i,record.minutes))
  if(!finished)button(content,'Завершить сеанс',()=>{dlg.close();finishClock()})
 }else if(record){
  if(record.i===11)noisePanel()
  const longMode=record.direct&&extended[record.i]
  if(!longMode&&record.g.takes.length>1)button(content,'Смена записей <span>'+(auto?'Авто':'Повтор одной')+'</span>',()=>{auto=!auto;change();mixer()})
  textLine((longMode?'Четыре отрывка по 80 секунд сменяют друг друга в разном порядке. ':record.g.takes.length>1&&auto?'Записи режима плавно сменяют друг друга. ':'Фрагмент играет по кругу с плавным переходом. ')+'Сдвигай ползунок вправо, чтобы сделать звук светлее.')
  slider('Тембр',tone,0,()=>{if(unit?.high)filter(unit)})
  button(content,'Другие записи',()=>catalog(record.g.scenario))
 }else if(reference()&&mode===0){
  textLine(focusProfile==='deep'?'Громкость настроена по записям Endel Focus. Для исходного баланса оставь все три полосы на максимуме. Стрелки запускают новый вариант без вступления.':'Твой MP3 Focus. В сеансе три частотных слоя меняются независимо.')
  for(const [key,label] of [['deep','Длинный сеанс'],['session','Сеанс'],['pulse','Пульс'],['recording','Исходный порядок']]){
   button(content,label+(focusProfile===key?' <span>✓</span>':''),()=>{
    if(focusProfile===key)return
    const reload=key==='deep'||focusProfile==='deep'||!unit?.focus
    focusProfile=key
    if(reload)change()
    else if(unit?.focus)unit.focus.port.postMessage({profile:key})
    show();mixer()
   },focusProfile===key)
  }
  content.append(document.createElement('hr'))
  ;['Низкие','Средние','Высокие'].forEach((label,i)=>slider(label,bands,i,()=>unit?.deep?unit.setMix():unit?.focus?.port.postMessage({mix:bands})))
  if(focusProfile==='deep'){
   button(content,'Фокус на 25 минут <span>▶</span>',()=>{
    seed=52120651;bands.fill(1)
    dlg.close();resetClock(25,true);start(false,true)
   })
   button(content,'Вступление при запуске <span>'+(withIntro?'Вкл':'Выкл')+'</span>',()=>{
    withIntro=!withIntro
    try{localStorage.setItem('sona.intro',withIntro?'on':'off')}catch{}
    mixer()
   })
   if(unit?.deep&&!loading)button(content,savedFocus?'Заменить сохранённый сеанс':'Сохранить этот сеанс',()=>{
    savedFocus={seed:unit.seed,skip:unit.skipIntro,bands:[...bands]}
    try{localStorage.setItem('sona.savedFocus',JSON.stringify(savedFocus))}
    catch{toast('Сохранено до закрытия страницы')}
    mixer()
    const saved=document.createElement('p');saved.textContent='Сеанс сохранён. Новый заменит его.'
    content.append(saved)
   })
   if(savedFocus&&Number.isInteger(savedFocus.seed)&&savedFocus.bands?.length===3)button(content,'Повторить сохранённый сеанс',()=>{
    seed=savedFocus.seed;bands.splice(0,3,...savedFocus.bands)
    dlg.close();start(savedFocus.skip,true)
   })
  }
  button(content,'Восстановить баланс Focus',()=>{
   bands.fill(1)
   if(unit?.deep)unit.setMix()
   else unit?.focus?.port.postMessage({mix:bands})
   mixer()
  })
  button(content,'Другие записи Focus',()=>takes(groups.indexOf(originals[0])))
 }else if(reference()&&mode<4){
  textLine(profiles[mode]+' · Четыре отрывка по 80 секунд с плавными переходами.')
  slider('Тембр',tone,0,()=>{if(unit?.high)filter(unit)})
  button(content,'Выбрать запись',()=>takes(groups.indexOf(originals[mode])))
 }else{
  if(mode<4){
   const fields=['Ритм','Клавиши','Аккорды','Эхо','Бас']
   for(const i of [0,4,1,2,3])if(i||mode<2)slider(fields[i],mix,i,()=>unit?.synth?.port.postMessage({mix}))
   content.append(document.createElement('hr'));textLine('Фон из записей Nature Elements')
  }else{
   textLine('Основная запись Nature Elements и девять дополнительных звуков.')
   slider('Основа',field,0,()=>{if(unit?.scene===4)ramp(unit.low.gain,field[0]*(unit.factor??1))})
  }
  const a=mode===4?nature:extras
  a.forEach((v,i)=>slider(elements[mode===4?i:[0,3,4,8][i]].label,a,i,()=>{if(unit?.values===a&&(!unit.low||unit.scene===4))beds(unit).catch(()=>toast('Не удалось загрузить фон'))}))
 }
 content.append(document.createElement('hr'))
 button(content,'Анимация <span>'+(still?'Выкл':'Вкл')+'</span>',()=>{still=!still;mixer()})
}
$('#mixer').onclick=mixer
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
 openPanel('Записи Endel')
 const tabs=document.createElement('div');tabs.className='tabs';content.append(tabs)
 button(tabs,'Режимы · 16',()=>catalog(false),!scenario)
 button(tabs,'Сценарии · 17',()=>catalog(true),scenario)
 textLine(scenario?'Фрагменты сценариев. Нажми на название для прослушивания.':'Выбери режим и запись. Чтобы вернуться к сеансу, выбери режим на главном экране.')
 groups.forEach((g,i)=>{if(g.scenario===scenario)button(content,g.name+'<small>'+(scenario?format(g.takes[0].seconds):g.takes.length+'　›')+'</small>',()=>scenario?choose(i,0):takes(i),record?.i===i)})
}
$('#library').onclick=()=>catalog(record?.g.scenario)
$('#timer').onclick=timerPanel
setInterval(tick,250)
show()
