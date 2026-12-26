// Titles and suggested session lengths belong to Sona. Source order follows library.js.
const titles=[
 'Фокус','Поток','Глубокий фокус','Учёба','8D Одиссея','Орбита',
 'Покой','Восстановление','Спячка','Игра форм','Природа','Цветные шумы',
 'Сон','Дождь за окном','Вечерний покой','Колыбельная',
 'Глубокая работа','Быстрый фокус','Таймер фокуса','Снятие тревоги','Пробуждение чувств','АСМР',
 'Детский сон','Бинауральные ритмы','Массаж для мозга','Домашние дела','Творчество',
 'Забота о себе','Чтение','Дневной сон','Медитация','Пробуждение','Шум в ушах'
]
const lengths=[50,15,25,10,15,20,30,20,15,30,30,15,25,20,10,10,15]
const families=[0,1,0,0,1,1,2,4,3,2,4,1,3,1,3,3,0,1,0,4,2,4,3,1,0,1,2,4,0,3,4,2,3]
const hues=['#c2b1ff','#88ddff','#a6aaff','#ffbf93','#96ebef','#afbbff','#ffbf92','#88edcd','#aec9ff','#ffadd5','#9ce4c3','#c4acff','#a1afff','#96d8ff','#eaa2ba','#c7b0ff','#afa6fe','#8cd6fc','#c3affb','#88d4d5','#ffaca4','#99e5d8','#abbeff','#87caff','#dbacff','#9edefe','#ffc482','#96ecc1','#c2b0fe','#96aaff','#b2ecce','#ffbc91','#c0b8ff']
const stageOf=i=>[16,17,18,25,26,28].includes(i)?'work':i===31?'rise':[22,29].includes(i)?'sleep':'rest'
const mainIndex=()=>record?record.i:groups.indexOf(originals[mode])
const timed=()=>!!record?.session
const sessionLength=()=>lengths[record.i-16]
let pendingMinutes=0,finished=false,armed=false,cutoff,stopCue
function emblem(i){
 const n=3+i%6,k=1+Math.floor(i/6),color=hues[i]
 let lines=''
 for(let j=0;j<n;j++){
  const angle=j*180/n
  lines+='<ellipse cx="28" cy="'+(28-(i%2)*4)+'" rx="'+(4+k*1.65)+'" ry="'+(20-(i%2)*3)+'" transform="rotate('+angle+' 28 28)" />'
 }
 return '<svg class="orb" viewBox="0 0 56 56" style="color:'+color+'" aria-hidden="true"><g stroke="currentColor" stroke-width="1" opacity=".86" fill="none">'+lines+'</g><circle cx="28" cy="28" r="'+(1.8+i%3*.65)+'" fill="currentColor"/></svg>'
}
function browse(scenarios){
 if(window.sonaStage?.browse)return window.sonaStage.browse(scenarios)
 openPanel(scenarios?'Сценарии':'Режимы')
 dlg.classList.add('wide')
 const tabs=document.createElement('div');tabs.className='tabs switch';content.append(tabs)
 button(tabs,'Режимы · 16',()=>browse(false),!scenarios)
 button(tabs,'Сценарии · 17',()=>browse(true),scenarios)
 const sections=scenarios?[
 ['Работа и учёба',[16,17,18,26,28,25]],['Отдых и самочувствие',[19,27,30,20,21,23,24,32]],['Сон и пробуждение',[22,29,31]]
 ]:[['Работа и учёба',[0,1,2,3]],['Отдых',[6,7,8,9]],['Пространство и природа',[4,5,10,11]],['Сон',[12,13,14,15]]]
 for(const [label,indices] of sections){
  const heading=document.createElement('h3');heading.textContent=label
  const grid=document.createElement('div');grid.className='grid'
  content.append(heading,grid)
  for(const i of indices){
   const g=groups[i]
   const sub=g.name+(scenarios?' · '+lengths[i-16]+' мин':'')
   const el=button(grid,emblem(i)+'<span>'+titles[i]+'<small>'+sub+'</small></span>',()=>scenarios?configure(i):selectMode(i),i===mainIndex())
   el.dataset.index=i;el.style.setProperty('--tint',hues[i])
  }
 }
}
function selectMode(i,autoplay=true){
 const g=groups[i],m=originals.indexOf(g)
 leaveSession()
 if(m>=0){
  mode=m;record=null
 }else{
  auto=i!==11
  record={i,g,t:g.takes[i===11?colorIndex:g.sound?g.selected:Math.floor(Math.random()*g.takes.length)],direct:true}
 }
 dlg.close();change();if(autoplay&&!playing)start()
}
function configure(i,minutes=lengths[i-16]){
 if(window.sonaStage?.configure)return window.sonaStage.configure(i,minutes)
 const editing=timed()&&record.i===i&&!finished
 openPanel(titles[i])
 const info=document.createElement('div')
 info.className='intro';info.innerHTML=emblem(i)+'<span>'+groups[i].name+'</span>'
 content.append(info)
 textLine('Вступление прозвучит один раз, затем основной фрагмент будет плавно повторяться.')
 const options=document.createElement('div');options.className='durations';content.append(options)
 const input=document.createElement('input');input.type='range';input.min=1;input.max=120
 const label=document.createElement('label');label.className='duration'
 const output=document.createElement('span');label.append(output,input)
 const select=n=>{
  pendingMinutes=n;input.value=n;output.textContent=n+' мин'
  input.style.setProperty('--v',(n-1)*100/119+'%')
  for(const b of options.children)b.classList.toggle('active',Number(b.value)===n)
 }
 for(const n of [5,10,15,20,25,30,45,50,60,90])button(options,n,()=>select(n)).value=n
 input.oninput=()=>select(+input.value);select(minutes);content.append(label)
 button(content,svg('play')+(editing?'Начать заново':'Начать')+'<span></span>',()=>begin(i,pendingMinutes)).className='primary'
 if(editing)button(content,playing?'Вернуться к сеансу':'Продолжить сеанс',()=>{dlg.close();if(!playing)start()})
 button(content,'← Все сценарии',()=>browse(true))
}
function begin(i,min,offset=0,sceneSeed){
 window.sonaStage?.beforeSession?.(i)
 const g=groups[i]
 record={g,i,t:g.takes[0],session:true,minutes:min,offset,sceneSeed};finished=false
 dlg.close();resetClock(min,true);change();if(!playing)start()
}
function leaveSession(){
 if(timed()){window.sonaStage?.remember?.();finished=false;resetClock(0)}
}
function stage(left){
 const p=1-left/(limit*60),type=stageOf(record.i)
 return (type==='work'?['Настройка','Концентрация','Завершение']:
  type==='rise'?['Пробуждение','Подъём','Завершение']:
  type==='sleep'?['Замедление','Отдых','Затихание']:['Настройка','Отдых','Затихание'])[p<.12?0:p<.9?1:2]
}
function updateProgress(){
 if(window.sonaStage?.progress)return window.sonaStage.progress()
 const progress=$('#progress')
 progress.hidden=!timed()
 if(!timed())return
 const left=finished?0:armed?limit*60:Math.max(0,deadline-(ctx?.currentTime||0))
 $('#remain').textContent=finished?'Сеанс завершён':(playing?stage(left):'Пауза')+' · '+format(Math.ceil(left))
 progress.style.setProperty('--pct',(finished?100:100*(1-left/(limit*60)))+'%')
}
function clearCue(restore=true){
 if(stopCue){stopCue.onended=null;stopCue.stop();stopCue.disconnect();stopCue=null}
 if(cutoff&&restore){cutoff.gain.cancelScheduledValues(ctx.currentTime);cutoff.gain.setTargetAtTime(1,ctx.currentTime,.04)}
}
function resetClock(min,defer=false,elapsed=0){
 clearCue();limit=min;armed=!!min&&(defer||!ctx||!playing)
 deadline=(ctx?.currentTime||0)+min*60-elapsed
 if(min&&!armed){
  const now=ctx.currentTime
  const fade=mainIndex()===12?Math.min(30,min*30):6
  if(!window.sonaStage?.sequences?.hasNext()){
   cutoff.gain.setValueAtTime(1,Math.max(now,deadline-fade))
   cutoff.gain.linearRampToValueAtTime(0,deadline)
  }
  const cue=ctx.createConstantSource()
  cue.offset.value=0;cue.connect(cutoff);stopCue=cue
  cue.onended=()=>{if(stopCue===cue)finishClock()}
  cue.start(now);cue.stop(deadline)
 }
 tick()
}
function finishClock(){
 if(!limit)return
 if(window.sonaStage?.sequences?.active){window.sonaStage.sequences.advance();return}
 if(playing)pause()
 finished=timed();clearCue(false);armed=false;limit=0
 timerControl.querySelector('#time').textContent=finished?'Заново':'Таймер'
 show();if(!finished)toast('Время вышло')
}
function tick(){
 updateElapsed()
 if(!timed())window.sonaStage?.progress?.()
 if(!limit){timerControl.querySelector('#time').textContent=finished?'Заново':'Таймер';return}
 const left=armed?limit*60:deadline-(ctx?.currentTime||0)
 timerControl.querySelector('#time').textContent=timed()?'Сценарий':format(Math.max(0,Math.ceil(left)))
 if(timed())updateProgress()
 if(left<=0)finishClock()
}
function timerPanel(){
 if(timed()){
  if(finished)return configure(record.i,record.minutes||sessionLength())
  openPanel('Сценарий')
  textLine(titles[record.i]+' · '+limit+' мин')
  button(content,'Изменить длительность',()=>configure(record.i,limit))
  button(content,'Завершить сеанс',()=>{dlg.close();finishClock()})
  return
 }
 openPanel('Таймер')
 for(const n of [0,5,15,25,45,60,90,120,180,240])button(content,(n?n+' мин':'Без таймера')+(limit===n?' <span>✓</span>':''),()=>{resetClock(n);dlg.close()},limit===n)
}
// One-shot opening and a native loop with its overlap already mixed in.
// BufferSource looping and gain automation both follow the audio clock in background tabs.
// Measured inward cuts in seconds. Keep the old loop when a candidate
// worsens either the amplitude envelope or the level at the joint.
const sceneCuts=[[0.0,0.15],[0.1,0.25],[0.2,0.6],[0.85,0.05],[0.3,0.35],[0.45,0.1],[0.0,0.0],[0.4,0.0],[0.0,0.0],[0.0,0.0],[0.15,0.35],[0.15,0.3],[0.3,0.05],[0.0,0.0],[0.1,0.0],[0.15,0.05],[0.3,0.1]]
function sustain(raw,i,adjust=false,continuation=false){
 const sr=raw.sampleRate, from=[.8,13,1,6,11,11.5,12,11,13,8,11,12,12,12,12,12,11][i-16]
 const [shift,trim]=adjust?sceneCuts[i-16]:[0,0]
 const start=continuation?0:Math.round(sr*(from+shift)),end=raw.length-Math.round((.4+trim)*sr)
 const k=Math.round(sr*(continuation?1.5:i===16?3.6:i===17?4:2.1))
 const data=ctx.createBuffer(2,end,sr)
 let peak=0
 for(let ch=0;ch<2;ch++){
  const a=raw.getChannelData(ch)
  for(let n=start;n<end;n++){peak=Math.max(peak,Math.abs(a[n]))}
 }
 const gain=Math.min(1,.68/peak)
 // Measure reinforcement and cancellation in 100 ms stereo windows.
 // Apply one smoothed curve to both channels, with unity at either edge.
 const block=Math.round(sr*.1),count=Math.ceil(k/block)
 const power=new Float64Array(count),target=new Float64Array(count)
 for(let ch=0;ch<2;ch++){
  const a=raw.getChannelData(ch),v=data.getChannelData(ch)
  for(let j=0;j<end-k;j++){
   const p=Math.max(0,Math.min(1,(j-start+sr*2)/(sr*2)))
   v[j]=a[j]*((1-p)*.73+p*gain)
  }
  for(let j=0;j<k;j++){
   const phi=j*Math.PI*.5/(k-1),index=Math.floor(j/block)
   const left=a[end-k+j]*Math.cos(phi),right=a[start+j]*Math.sin(phi)
   target[index]+=left*left+right*right
   power[index]+=(left+right)**2
   v[end-k+j]=gain*(left+right)
  }
 }
 const curve=target.map((value,n)=>Math.max(.84,Math.min(1.19,
  Math.sqrt((value+1e-10)/(power[n]+1e-10)))))
 const smooth=curve.map((g,n)=>(2*g+(curve[n-1]??1)+(curve[n+1]??1))/4)
 for(let ch=0;ch<2;ch++){
  const v=data.getChannelData(ch)
  for(let j=0;j<k;j++){
   const x=j*count/(k-1)-.5,n=Math.floor(x)
   const correction=(smooth[n]??1)*(1-x+n)+(smooth[n+1]??1)*(x-n)
   const taper=Math.min(1,2*j/block,2*(k-1-j)/block)
   v[end-k+j]*=1+taper*(correction-1)
  }
 }
 return {data,loopStart:(start+k)/sr}
}
// Private editions are requested only in an explicitly enabled listening session.
// The public player and standalone export keep their existing native loops.
const scenePreview=new URLSearchParams(location.search).get('scenarios')==='1'
const sceneBanks={
 16:{seconds:[28.6,28.84,29.86,27.04,34,34],gain:.505,first:60},
 17:{seconds:[22.66,34.84,18.7,25.72,25.64],gain:.91,first:42,fade:5,middle:[1,2,3,0],
     pulse:[.165,.39,.215,.335,.125]},
 18:{seconds:[34,34,34,34,34,34,34,34],gain:.8,first:14},
 19:{seconds:[37,30.52,53.74,44.98,33.64],gain:.897,first:16,middle:[2,3,1]},
 20:{seconds:[34,27.82,28.24,34,34,34],gain:.58,first:6},
 21:{seconds:[34,34,34,34,34,34],gain:.92,first:6},
 22:{seconds:[34,29.98,26.86,34,34],gain:.84,first:6},
 23:{seconds:[34,34,33.76,34,32.38,34,34],gain:.55,first:6},
 24:{seconds:[28.84,34,34,34,32.5],gain:.64,first:4,middle:[1,3],outro:[2,4]},
 25:{seconds:[34,28.96,34,34,34,32.5,34,34],gain:.64,first:4},
 26:{seconds:[31.36,32.86,34,34,27.1],gain:.56,first:5},
 27:{seconds:[21.1,20,18.28,21.52],gain:.72,first:6,fade:5,middle:[1,2,0]},
 28:{seconds:[19.96,19.48,18.34,21.52,19.78,26.14,43],gain:.69,first:6,fade:5},
 29:{seconds:[35.14,34.84,48,37.12,46,48,48,48,35.14],gain:.62,first:12,outro:[7,8]},
 30:{seconds:[34.84,34.9,48,47.62,46,48,48,38.08],gain:.5,first:10},
 31:{seconds:[20.98,18.4,21.4,23.26,30.22,18.82,25.66,39.28],gain:.53,first:5,fade:5},
 32:{seconds:[25.78,43,18.4,19.42,20.02,18.34,25.48,43],gain:.46,first:6,fade:5}
}
if(scenePreview)window.addEventListener('load',()=>{
 const id=Number(new URLSearchParams(location.search).get('scenario'))
 if(!window.sonaStage?.openInitialMenu&&sceneBanks[id]&&!playing)configure(id)
},{once:true})

// Keep the quietest takes together at the end of the session. Reserve
// the fade plus three seconds for the native loop seam and trim.
// Short takes need a shorter fade so the incoming and outgoing fades stay apart.
function scenePlan(id,seconds,random=Math.random){
 const {first,fade=8,pulse,seconds:durations,outro=[durations.length-1],middle=
  Array.from({length:outro[0]-1},(_,i)=>i+1)}=sceneBanks[id]
 // The percussion in Attention Boost repeats on a 150 ms grid. Align
 // its measured accents without resampling or moving the audio inside a take.
 const advance=index=>{
  const maximum=durations[index]-fade-3
  if(!pulse)return maximum
  const delta=pulse[index]-pulse[(index+1)%(pulse.length-1)]
  return Math.floor((maximum-delta)/.6)*.6+delta
 }
 const route=[]
 let at=Math.min(first,seconds-36)
 function add(index){
  route.push({index,at})
  at+=advance(index)
 }
 add(0)
 // Short sessions can fit only the final take of a two-part ending.
 const ending=outro.slice()
 while(ending.length>1&&seconds-fade-10-advance(ending[0])<first+10)ending.shift()
 const release=seconds-durations.at(-1)+3-
  ending.slice(0,-1).reduce((total,index)=>total+advance(index),0)
 let pass=0
 while(at<release){
  const shift=(pulse||pass++===0)?0:Math.floor(random()*middle.length)
  const cycle=middle.slice(shift).concat(middle.slice(0,shift))
  if(cycle[0]===route.at(-1).index)cycle.push(cycle.shift())
  for(const index of cycle){
   if(at>=release)break
   add(index)
  }
 }
 for(const index of ending)add(index)
 // Work backwards to keep adjacent fades apart and avoid starting
 // another sound during the final volume ramp.
 let latest=seconds-fade-10
 const origin=route[0].at+(pulse?.[0]??0)
 for(let i=route.length-1;i>=0;i--){
  const part=route[i]
  part.at=Math.min(part.at,latest)
  // A shortened ending can also move the preceding fade. Keep both on grid.
  if(pulse){
   const grid=origin-pulse[part.index]
   part.at=grid+Math.floor((part.at-grid+1e-8)/.15)*.15
  }
  latest=part.at-10
 }
 return route
}

async function sceneBuffer(u,id,index){
 if(u.buffers.has(index))return u.buffers.get(index)
 const response=await fetch((globalThis.sonaStudioRoot||'')+'scenario-bank/'+id+'/'+index+'.flac',{
  signal:AbortSignal.any([u.startup.signal,AbortSignal.timeout(12000)])
 })
 if(!response.ok)throw Error('Missing local scenario excerpt')
 const data=await ctx.decodeAudioData(await response.arrayBuffer())
 const spec=sceneBanks[id]
 if(data.numberOfChannels!==2||Math.abs(data.duration-spec.seconds[index])>.002)
  throw Error('Incomplete scenario excerpt')
 // Match the gain of the entire recording once. Keep stereo and local dynamics.
 for(let ch=0;ch<2;ch++){
  const x=data.getChannelData(ch)
  for(let i=0;i<x.length;i++)x[i]*=spec.gain
 }
 const buffer=sustain(data,id,true,true)
 u.buffers.set(index,buffer)
 if(u.buffers.size>3)u.buffers.delete(u.buffers.keys().next().value)
 return buffer
}

function sceneVoice(u,buffer){
 const src=ctx.createBufferSource(),level=ctx.createGain()
 src.buffer=buffer.data;src.loop=true;src.loopStart=buffer.loopStart;src.loopEnd=buffer.data.duration
 src.connect(level).connect(u.bus)
 u.sources.push(src)
 src.onended=()=>{
  src.disconnect();level.disconnect()
  u.sources=u.sources.filter(s=>s!==src)
 }
 return {src,level}
}

function followScene(u,id,current,step,retry=true){
 const part=u.route[step]
 if(!part||u.dead)return
 const live=()=>!u.dead&&u.serial===revision&&!u.startup.signal.aborted
 u.pending=sceneBuffer(u,id,part.index).then(buffer=>{
  if(!live())return
  const start=Math.max(u.origin+part.at,ctx.currentTime+.08)
  if(start+10>u.until)return
  // A late response leaves the old native loop audible. Skip elapsed entries
  // instead of scheduling a burst of overlapping catch-up fades.
  u.sceneFallback=null
  const next=sceneVoice(u,buffer)
  // A source can start one sample before its gain curve when the scheduled
  // time falls between frames. Never leak the first sample at unity gain.
  next.level.gain.value=0
  const a=new Float32Array(257),b=new Float32Array(257)
  for(let i=0;i<=256;i++){
   a[i]=Math.cos(i*Math.PI/512)
   b[i]=Math.sin(i*Math.PI/512)
  }
  const fade=sceneBanks[id].fade??8
  current.level.gain.setValueCurveAtTime(a,start,fade)
  next.level.gain.setValueCurveAtTime(b,start,fade)
  next.src.start(start)
  current.src.stop(start+fade)
  const cue=ctx.createConstantSource()
  cue.offset.value=0;cue.connect(u.bus);u.sources.push(cue)
  cue.onended=()=>{
   cue.disconnect();u.sources=u.sources.filter(s=>s!==cue)
   if(!live())return
   let i=step+1
   while(i<u.route.length&&u.origin+u.route[i].at<start+10)i++
   followScene(u,id,next,i)
  }
  cue.start();cue.stop(start+fade)
 }).catch(error=>{
  if(!live())return
  u.sceneFallback=error.message
  if(retry&&ctx.currentTime+12<u.until){
   u.sceneRetry=setTimeout(()=>{
    if(live())followScene(u,id,current,step,false)
   },2500)
  }
 })
}

async function prepareSession(item){
 return sustain(await sample(item.t,false),item.i,true)
}
async function sessionSound(u,item,prepared){
 const {data,loopStart}=prepared||await prepareSession(item)
 if(u.serial!==revision)return
 const t=item.offset||0
 const position=(time,{data,loopStart})=>time<data.duration?time:
  loopStart+(time-loopStart)%(data.duration-loopStart)
 if(scenePreview&&sceneBanks[item.i]&&item.minutes){
  u.startup.signal.addEventListener('abort',()=>clearTimeout(u.sceneRetry),{once:true})
  // Rebuild the same timeline after leaving the scenario or editing its duration.
  item.sceneSeed??=Math.floor(Math.random()*4294967296)
  let seed=item.sceneSeed
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  u.route=scenePlan(item.i,item.minutes*60,random);u.buffers=new Map()
  const step=u.route.findLastIndex(part=>part.at<=t)
  let buffer={data,loopStart},at=0
  if(step>=0){
   const part=u.route[step]
   try{
    buffer=await sceneBuffer(u,item.i,part.index)
    at=part.at
   }catch(e){u.sceneFallback=e.message}
   if(u.serial!==revision||u.startup.signal.aborted)return
  }
  const voice=sceneVoice(u,buffer)
  u.origin=ctx.currentTime-t;u.until=u.origin+item.minutes*60
  voice.src.start(ctx.currentTime,position(t-at,buffer))
  followScene(u,item.i,voice,step+1)
  return
 }
 const src=ctx.createBufferSource()
 src.buffer=data;src.loop=true;src.loopStart=loopStart;src.loopEnd=data.duration
 src.connect(u.bus);u.sources.push(src)
 src.start(0,position(t,{data,loopStart}))
}
function sessionEnvelope(u,elapsed=record.offset||0,editing=false){
 const t=ctx.currentTime,g=u.bus.gain,kind=stageOf(record.i)
 const [a,b,c]=({work:[.78,1,.82],sleep:[.74,.6,.38],rise:[.24,.58,1],rest:[.75,.85,.55]})[kind]
 // Keep the envelope on the original timeline when changing duration or returning.
 const span=limit*60,points=[[0,0],[.62,a],[span*(kind==='rise'?.55:.12),b],[span*.85,kind==='rise'?1:b],[span-6,c]]
 const current=g.value
 g.cancelScheduledValues(t)
 g.setValueAtTime(editing?current:0,t)
 for(let j=1;j<points.length;j++){
  const [at,value]=points[j]
  if(at<=elapsed)continue
  const [last,prior]=points[j-1]
  if(last<=elapsed&&elapsed>0){
   const gain=prior+(value-prior)*(elapsed-last)/(at-last)
   g.linearRampToValueAtTime(gain,t+Math.min(.32,(at-elapsed)/2))
  }
  g.linearRampToValueAtTime(value,t+at-elapsed)
 }
}
let colorIndex=1
function noisePanel(){
 const choices=document.createElement('div');choices.className='chips';content.append(choices)
 const colors=['#aba4ce','#fc9fc7','#fff','#a4a9b5','#70a3ff','#c6a0ff','#444456','#7bd5ad','#b57e56']
 record.g.takes.slice(0,9).forEach((t,i)=>{
  const b=button(choices,'<i style="background:'+colors[i]+'"></i>'+(i===0?'Центр':i===6?'Тёмный':t.label),()=>{
   colorIndex=i;record={...record,t};auto=false;change();mixer()
  },t===record.t)
  b.title=t.label
 })
}
