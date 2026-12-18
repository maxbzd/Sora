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
let mode=0,phase=0,seed=732,playing=false,minutes=0,started=0,ref=false
let ctx,node,master,live,fileGain,analyser,player,pausedTimer,previous=74
const play=$('#play'),vol=$('#vol'),mix=[1,1,1,1],wave=new Float32Array(1024)
function send(data){node?.port.postMessage(data)}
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
async function boot(){
 if(ctx)return ctx.resume()
 ctx=new AudioContext({latencyHint:'playback'})
 await ctx.resume()
 const url=window.sonaCode?URL.createObjectURL(new Blob([window.sonaCode],{type:'text/javascript'})):'sound.js'
 try{await ctx.audioWorklet.addModule(url)}finally{if(window.sonaCode)URL.revokeObjectURL(url)}
 master=ctx.createGain();master.gain.value=0
 analyser=ctx.createAnalyser();analyser.fftSize=1024
 master.connect(analyser).connect(ctx.destination)
 live=ctx.createGain();live.connect(master)
 fileGain=ctx.createGain();fileGain.gain.value=0;fileGain.connect(master)
}
function setup(){
 node=new AudioWorkletNode(ctx,'sona',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions:{mode,seed}})
 node.connect(live)
 node.port.onmessage=()=>{
   node.disconnect();node=null;playing=false
   pauseReference()
   master.gain.value=0;ctx.suspend()
   seed=Math.floor(Math.random()*2147483646)+1
   reflect();notify('Сеанс завершён')
 }
 node.onprocessorerror=()=>{notify('Ошибка синтеза. Перезагрузи плеер.')}
 started=ctx.currentTime
 send({mix,time:minutes*60})
}
function reflect(){
 desc(play,playing?'pause':'play',playing?'Пауза':'Играть')
 clock()
}
async function toggle(){
 if(play.disabled)return
 clearTimeout(pausedTimer)
 if(playing) {
   playing=false;fade(master,0,.022)
   pausedTimer=setTimeout(()=>{ctx.suspend();player?.pause()},150)
   reflect()
   return
 }
 play.disabled=true
 try{
   await boot()
   if(!node)setup()
   playing=true
   if(ref)await compare(true)
   fade(master,level(),.045)
 }catch(e){
   console.error(e);playing=false
   notify('Звук недоступен. Открой плеер в актуальном браузере по HTTPS.')
   if(ctx){ctx.close();ctx=null;node=null;master=null}
 }finally{play.disabled=false;reflect()}
}
play.onclick=toggle
function format(n){
 n=Math.floor(Math.max(0,n))
 return [Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':')
}
let rest=Infinity
function clock(){
 const seconds=node?ctx.currentTime-started:0
 rest=minutes?Math.max(0,minutes*60-seconds):Infinity
 $('#elapsed').textContent=format(seconds)
 $('#limit').textContent=minutes?format(minutes*60):'∞'
 $('#limit').className=minutes?'':'infinity'
 $('#timer span').textContent=minutes?format(rest):'Таймер'
 if(ref&&fileGain&&rest<6&&playing)fade(fileGain,gainRef*rest/6,.09)
}
setInterval(clock,240);clock()
for(const m of [15,25,45,60,90,0]){
 const b=document.createElement('button')
 b.textContent=m?m+' мин':'Без таймера'
 b.setAttribute('aria-pressed',m===0)
 b.onclick=()=>{
   minutes=m;started=ctx?.currentTime||0;send({time:60*m})
   for(const el of $('#times').children)el.setAttribute('aria-pressed',el===b)
   hide();clock()
   if(ref&&fileGain)fade(fileGain,gainRef)
 }
 $('#times').append(b)
}
for(const el of document.querySelectorAll('nav button')){
 el.onclick=()=>{
   mode=+el.dataset.scene
   document.body.dataset.mode=mode
   for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-pressed',b===el)
   send({mode})
   if(ref)compare(false)
 }
}
$('#shuffle').onclick=()=>{
 if(ref)compare(false)
 seed=Math.floor(Math.random()*2147483646)+1
 phase+=1.71
 send({shuffle:seed})
 notify(playing?'Новый рисунок со следующего такта':'Новая вариация')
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
for(const [i,name] of ['Ритм','Клавиши','Гармония','Пространство'].entries()){
 const label=document.createElement('label')
 label.innerHTML=name+'<output>100%</output><input aria-label="'+name+'" type="range" min="0" max="150" value="100">'
 $('#layers').append(label)
 const input=label.querySelector('input')
 input.oninput=()=>{
   mix[i]=+input.value/100
   input.style.setProperty('--level',100*mix[i]/1.5+'%')
   label.querySelector('output').value=input.value+'%'
   send({mix})
 }
 input.oninput()
}
$('#reset').onclick=()=>{
 for(const slider of document.querySelectorAll('#layers input')){slider.value=100;slider.oninput()}
}
const switcher=$('#switch')
let source,gainRef=.6,compareTimer,choice=0,decoded,offset=0,origin
function pauseReference(){
 if(decoded && source){
   offset=(ctx.currentTime-origin)%decoded.duration
   source.stop()
   source.disconnect()
   source=null
 }else player?.pause()
}
// Estimate the reference level locally. Skip silent lead-in and reserve peak headroom.
async function referenceGain(file,media) {
  if(file.size>24*1024*1024)return .6
  try{
    const offline=new OfflineAudioContext(2,1,44100)
    const buf=await offline.decodeAudioData(await file.arrayBuffer())
    let power=0,peak=0,lead=buf.length
    for(let ch=0;ch<buf.numberOfChannels;ch++){
      const data=buf.getChannelData(ch)
      for(let i=0;i<data.length;i++){
        const v=data[i]
        power+=v*v
        peak=Math.max(peak,Math.abs(v))
        if(i<lead && Math.abs(v)>.001)lead=i
      }
    }
    if(media===player){
      decoded=buf
      offset=lead<buf.length && lead>buf.sampleRate?lead/buf.sampleRate-.05:0
    }
    const rms=Math.sqrt(power/(buf.length*buf.numberOfChannels))
    return Math.min(10,.76/peak,.073/rms)
  }catch{return .6}
}

async function compare(selected){
 if(!player)return
 clearTimeout(compareTimer)
 const token=++choice
 if(selected && playing){
   if(decoded){
     if(!source){
       source=ctx.createBufferSource()
       source.buffer=decoded
       source.loop=true
       source.loopStart=0
       source.connect(fileGain)
       origin=ctx.currentTime-offset
       source.start(0,offset)
     }
   }else{
   if(!source){source=ctx.createMediaElementSource(player);source.connect(fileGain)}
   try{await player.play()}catch{notify('Браузер не смог прочитать файл');selected=false}
   }
 }
 if(token!==choice)return
 ref=selected
 if(ctx){
   fade(live,ref?0:1)
   fade(fileGain,ref?gainRef:0)
 }
 if(!ref)compareTimer=setTimeout(()=>{if(!ref)pauseReference()},220)
 switcher.children[0].setAttribute('aria-pressed',!ref)
 switcher.children[1].setAttribute('aria-pressed',ref)
 $('#mixer').style.color=ref?'var(--accent)':''
 $('#hint').textContent=ref?'Сейчас выбран файл. Нажми Sona для возврата.':'Переключай источник во время сеанса.'
}
$('#choose').onclick=()=>$('#file').click()
$('#file').onchange=async e=>{
 const f=e.target.files[0]
 if(!f)return
 if(player){await compare(false);clearTimeout(compareTimer);pauseReference();decoded=null;URL.revokeObjectURL(player.src);source?.disconnect();source=null}
 player=new Audio();player.loop=true
 player.onerror=()=>{compare(false);switcher.hidden=true;$('#hint').textContent='Файл не открылся. Попробуй MP3 или WAV.'}
 player.src=URL.createObjectURL(f)
 $('#choose span').textContent=f.name;switcher.hidden=true
 $('#hint').textContent='Подбираю громкость для сравнения…'
 const media=player
 const gain=await referenceGain(f,media)
 if(media!==player || media.error)return
 gainRef=gain
 switcher.hidden=false
 await compare(false)
}
switcher.children[0].onclick=()=>compare(false)
switcher.children[1].onclick=()=>compare(true)
instrument($('canvas'),()=>{
 let level=0
 if(playing && analyser){
   analyser.getFloatTimeDomainData(wave)
   for(let i=0;i<wave.length;i++)level+=wave[i]*wave[i]
   level=Math.min(1,Math.sqrt(level/wave.length)*7)
 }
 return {mode,playing,phase,level}
})
