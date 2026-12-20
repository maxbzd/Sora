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
  record={i,g,t:g.takes[i===11?colorIndex:Math.floor(Math.random()*g.takes.length)],direct:true}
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
function begin(i,min){
 const g=groups[i]
 record={g,i,t:g.takes[0],session:true,minutes:min};finished=false
 dlg.close();resetClock(min,true);change();if(!playing)start()
}
function leaveSession(){
 if(timed()){finished=false;resetClock(0)}
}
function stage(left){
 const p=1-left/(limit*60),type=stageOf(record.i)
 return (type==='work'?['Настройка','Концентрация','Завершение']:
  type==='rise'?['Пробуждение','Подъём','Завершение']:
  type==='sleep'?['Замедление','Отдых','Затихание']:['Настройка','Отдых','Затихание'])[p<.12?0:p<.9?1:2]
}
function updateProgress(){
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
function resetClock(min,defer=false){
 clearCue();limit=min;armed=!!min&&(defer||!ctx||!playing)
 deadline=(ctx?.currentTime||0)+min*60
 if(min&&!armed){
  const now=ctx.currentTime
  const fade=mainIndex()===12?Math.min(30,min*30):6
  cutoff.gain.setValueAtTime(1,deadline-fade)
  cutoff.gain.linearRampToValueAtTime(0,deadline)
  const cue=ctx.createConstantSource()
  cue.offset.value=0;cue.connect(cutoff);stopCue=cue
  cue.onended=()=>{if(stopCue===cue)finishClock()}
  cue.start(now);cue.stop(deadline)
 }
 tick()
}
function finishClock(){
 if(!limit)return
 if(playing)pause()
 finished=timed();clearCue(false);armed=false;limit=0
 timerControl.querySelector('#time').textContent=finished?'Заново':'Таймер'
 show();if(!finished)toast('Время вышло')
}
function tick(){
 updateElapsed()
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
function sustain(raw,i,adjust=false){
 const sr=raw.sampleRate, from=[.8,13,1,6,11,11.5,12,11,13,8,11,12,12,12,12,12,11][i-16]
 const [shift,trim]=adjust?sceneCuts[i-16]:[0,0]
 const start=Math.round(sr*(from+shift)),end=raw.length-Math.round((.4+trim)*sr)
 const k=Math.round(sr*(i===16?3.6:i===17?4:2.1))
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
async function sessionSound(u,item){
 const raw=await sample(item.t,false)
 if(u.serial!==revision)return
 const {data,loopStart}=sustain(raw,item.i,experiment)
 const src=ctx.createBufferSource()
 src.buffer=data;src.loop=true;src.loopStart=loopStart;src.loopEnd=data.duration
 src.connect(u.bus);u.sources.push(src);src.start()
}
function sessionEnvelope(u){
 const t=ctx.currentTime,end=t+limit*60,g=u.bus.gain,kind=stageOf(record.i)
 const [a,b,c]=({work:[.78,1,.82],sleep:[.74,.6,.38],rise:[.24,.58,1],rest:[.75,.85,.55]})[kind]
 g.cancelScheduledValues(t);g.setValueAtTime(0,t)
 g.linearRampToValueAtTime(a,t+.62)
 g.linearRampToValueAtTime(b,t+(end-t)*(kind==='rise'?.55:.12))
 g.linearRampToValueAtTime(kind==='rise'?1:b,t+(end-t)*.85)
 g.linearRampToValueAtTime(c,end-6)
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
