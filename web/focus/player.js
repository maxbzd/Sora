const $=s=>document.querySelector(s)
const icons={
 focus:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
 flow:'<path d="M2 8q2-4 7-1t7 1 6-2M2 13q2-4 7-1t7 1 6-2M2 18q2-4 7-1t7 1 6-2"/>',
 rest:'<path d="M21 14A9 9 0 0 1 10 3a9.2 9.2 0 1 0 11 11Z"/>',
 time:'<circle cx="12" cy="13.5" r="8.5"/><path d="M12 9v5l3 1M10 2h4m4 5 2-2"/>',
 open:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/>',
 exit:'<path d="M9 4v5H4m11-5v5h5m-5 11v-5h5M4 15h5v5"/>',
 shuffle:'<path d="M3 6h2q3 0 5 4m4 6q2 2 4 2h3m-3-3 3 3-3 3M3 18h2c6 0 7-12 13-12h3m-3-3 3 3-3 3"/>',
 play:'<path fill="currentColor" stroke="none" d="M6 4.9Q6 2 8.7 3.6L20 10.5q2.4 1.5 0 3L8.7 20.4Q6 22 6 19.1Z"/>',
 pause:'<g fill="currentColor" stroke="none"><rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/></g>',
 mix:'<path d="M3 7h5m4 0h9M3 17h10m4 0h4"/><circle cx="10" cy="7" r="2.2"/><circle cx="15" cy="17" r="2.2"/>',
 volume:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
 muted:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 10l5 5m0-5-5 5"/>',
 file:'<path d="M9 17V5l11-2v12M9 8l11-2"/><ellipse cx="6" cy="17.5" rx="3" ry="2.5"/><ellipse cx="17" cy="15" rx="3" ry="2.5"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>'
}
function icon(name){
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+icons[name]+'</svg>'
}
for(const el of document.querySelectorAll('[data-i]'))el.innerHTML=icon(el.dataset.i)
function desc(btn,name,label){
 btn.querySelector('i').innerHTML=icon(name)
 btn.title=label;btn.setAttribute('aria-label',label)
}
let notice
function notify(text){
 clearTimeout(notice)
 $('#notice').textContent=text
 $('#notice').style.opacity=1
 notice=setTimeout(()=>$('#notice').style.opacity=0,3200)
}

const play=$('#play'),vol=$('#vol'),wave=new Float32Array(1024)
const mix=[1,1,1]
const captions={
 session:'Два фрагмента записи сменяют друг друга. Бас, середина и верхние частоты меняются в разное время.',
 pulse:'Ровный ритм из второй половины записи. Частотные слои меняются независимо.',
 recording:'Исходный порядок звуков. В начале убрана тишина, перед повтором добавлен плавный переход.'
}
let ctx,node,master,analyser,pausedTimer,previous=74
let profile='session',mode=0,phase=0,seed=732,minutes=25
let loaded=false,active=false,playing=false,started=0
const send=data=>node?.port.postMessage(data)
function fade(bus,value,tau=.035){
 const t=ctx.currentTime
 bus.gain.cancelScheduledValues(t)
 bus.gain.setTargetAtTime(value,t,tau)
}
const level=()=>Math.pow(vol.value/100,1.25)
function volume(){
 vol.style.setProperty('--level',vol.value+'%')
 if(+vol.value)previous=+vol.value
 desc($('#mute'),+vol.value?'volume':'muted',+vol.value?'Выключить звук':'Включить звук')
 if(master && playing)fade(master,level())
}
vol.oninput=volume
$('#mute').onclick=()=>{vol.value=+vol.value?0:previous;volume()}
volume()
function buildBank(url,channels){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(url)
    worker.onmessage=e=>{worker.terminate();resolve(e.data)}
    worker.onerror=e=>{worker.terminate();reject(e)}
    worker.postMessage(channels,channels.map(ch=>ch.buffer))
  })
}
async function boot(){
  if(loaded)return ctx.resume()
  ctx=new AudioContext({latencyHint:'playback',sampleRate:48000})
  await ctx.resume()
  if(ctx.sampleRate!==48000)throw Error('Нужна частота 48 кГц')
  const code=window.focusCode
  const url=code?URL.createObjectURL(new Blob([code],{type:'text/javascript'})):'engine.js'
  try{
    const bytes=window.focusAudio?
      Uint8Array.from(atob(window.focusAudio),c=>c.charCodeAt(0)).buffer:
      await fetch('reference.mp3').then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()})
    const [audio]=await Promise.all([ctx.decodeAudioData(bytes),ctx.audioWorklet.addModule(url)])
    const channels=[0,1].map(ch=>audio.getChannelData(ch).slice())
    const bank=await buildBank(url,channels)
    node=new AudioWorkletNode(ctx,'focus',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2]})
    node.port.postMessage({bank},bank.flat().map(ch=>ch.buffer))
  }finally{if(code)URL.revokeObjectURL(url)}
  master=ctx.createGain();master.gain.value=0
  analyser=ctx.createAnalyser();analyser.fftSize=1024
  node.connect(master).connect(analyser).connect(ctx.destination)
  node.port.onmessage=()=>{
    playing=active=false
    ctx.suspend()
    seed=nextSeed()
    reflect()
    notify('Сеанс завершён')
  }
  node.onprocessorerror=()=>{
    ctx.close();ctx=node=master=null;playing=active=loaded=false
    reflect();notify('Звук остановился. Нажми ▶, чтобы начать снова.')
  }
  loaded=true
}
function nextSeed(){return 1+Math.floor(Math.random()*2147483646)}
function format(n){
  n=Math.floor(Math.max(0,n))
  return [Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':')
}
function clock(){
  const seconds=active?ctx.currentTime-started:0
  $('#elapsed').textContent=format(seconds)
  $('#limit').textContent=minutes?format(minutes*60):'∞'
  $('#limit').className=minutes?'':'infinity'
  $('#timer span').textContent=minutes?format(minutes*60-seconds):'Таймер'
}
function reflect(){
  desc(play,playing?'pause':'play',playing?'Пауза':'Играть')
  $('#about').textContent=captions[profile]
  desc($('#shuffle'),profile==='recording'?'replay':'shuffle',profile==='recording'?'Сначала':'Новая вариация')
  clock()
}
icons.replay='<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6"/>'
setInterval(clock,240);reflect()
async function toggle(){
  if(play.disabled)return
  clearTimeout(pausedTimer)
  if(playing){
    playing=false;fade(master,0,.02)
    pausedTimer=setTimeout(()=>ctx?.suspend(),140)
    reflect()
    return
  }
  play.disabled=true
  if(!loaded){
    play.classList.add('wait')
    play.setAttribute('aria-label','Подготовка звука')
  }
  try{
    await boot()
    if(!active){
      started=ctx.currentTime
      send({start:true,profile,seed,time:minutes*60,mix})
      active=true
    }
    playing=true
    fade(master,level(),.05)
  }catch(e){
    console.error(e)
    ctx?.close()
    ctx=node=master=null;playing=active=loaded=false
    notify('Не удалось подготовить звук. Открой плеер в Chrome по ссылке.')
  }finally{
    play.classList.remove('wait')
    play.disabled=false
    reflect()
  }
}
play.onclick=toggle
for(const m of [15,25,45,60,90,0]){
  const b=document.createElement('button')
  b.textContent=m?m+' мин':'Без таймера'
  b.setAttribute('aria-pressed',m===minutes)
  b.onclick=()=>{
    minutes=m;started=ctx?.currentTime||0
    send({time:60*m})
    for(const el of $('#times').children)el.setAttribute('aria-pressed',el===b)
    hide();clock()
  }
  $('#times').append(b)
}
for(const el of document.querySelectorAll('nav button')){
  el.onclick=()=>{
    if(profile===el.dataset.scene)return
    profile=el.dataset.scene
    mode=['session','pulse','recording'].indexOf(profile)
    document.body.dataset.mode=mode
    for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-pressed',b===el)
    if(active)send({profile})
    reflect()
    notify(playing?'Переход в ритме записи':({
      session:'Обе части записи',pulse:'Ровный ритм второй части',recording:'Исходная последовательность'
    })[profile])
  }
}
$('#shuffle').onclick=()=>{
  phase+=1.71
  if(profile==='recording'){
    if(active)send({profile})
    notify('Запись с начала')
  }else{
    seed=nextSeed()
    if(active)send({shuffle:seed})
    notify(playing?'Вариация сменится в такт':'Новая вариация')
  }
}
const panels=[[$('#timer'),$('#timeBox')],[$('#mixer'),$('#settings')]]
function hide(){
 for(const [btn,panel] of panels){
   panel.hidden=true;btn.setAttribute('aria-expanded',false)
 }
}
for(const [btn,panel] of panels){
 btn.onclick=()=>{
   const open=panel.hidden
   hide()
   if(open){panel.hidden=false;btn.setAttribute('aria-expanded',true);panel.querySelector('h2 button').focus({preventScroll:true})}
 }
 panel.querySelector('h2 button').onclick=()=>{hide();btn.focus()}
}
document.addEventListener('click',e=>{
 if(!panels.some(([b,p])=>b.contains(e.target)||p.contains(e.target)))hide()
},true)
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')hide()
 if(e.code==='Space' && !e.repeat && !e.target.closest('button,input')){e.preventDefault();toggle()}
})
const fs=$('#fullscreen')
if(!document.fullscreenEnabled)fs.hidden=true
fs.onclick=async()=>{
 try{
  if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
 }catch{notify('Полный экран недоступен в этом окне')}
}
document.onfullscreenchange=()=>desc(fs,document.fullscreenElement?'exit':'open',document.fullscreenElement?'Свернуть':'На весь экран')
for(const [i,name] of ['Низкие','Средние','Высокие'].entries()){
 const label=document.createElement('label')
 label.innerHTML=name+'<output>100%</output><input aria-label="'+name+'" type="range" min="0" max="120" value="100">'
 $('#layers').append(label)
 const input=label.querySelector('input')
 input.oninput=()=>{
   mix[i]=+input.value/100
   input.style.setProperty('--level',100*mix[i]/1.2+'%')
   label.querySelector('output').value=input.value+'%'
   send({mix})
 }
 input.oninput()
}
$('#reset').onclick=()=>{
 for(const slider of document.querySelectorAll('#layers input')){slider.value=100;slider.oninput()}
}
instrument($('canvas'),()=>{
 let level=0
 if(playing && analyser){
   analyser.getFloatTimeDomainData(wave)
   for(let i=0;i<wave.length;i++)level+=wave[i]*wave[i]
   level=Math.min(1,Math.sqrt(level/wave.length)*7)
 }
 return {mode,playing,phase,level}
})
