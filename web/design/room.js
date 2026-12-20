'use strict'
// The desktop shell uses the same Web Audio clock and records as Studio.
// Keep the choice of sound separate from a running timer and the drawer history.
const room=(()=>{
 const body=document.body
 const read=(key,fallback)=>{
  try{return JSON.parse(localStorage.getItem('sona.'+key))??fallback}catch{return fallback}
 }
 const write=(key,v)=>{
  try{localStorage.setItem('sona.'+key,JSON.stringify(v));return true}catch{return false}
 }
 const minutes=read('durations',{})
 const duration=i=>minutes[i]||lengths[i-16]
 function saveDuration(i,n){minutes[i]=n;write('durations',minutes)}
 const media=matchMedia('(prefers-reduced-motion: reduce)')
 function apply(){
  still=media.matches
  body.classList.toggle('reduce',still)
  resetIdle()
 }
 const marks={
  back:'m14 5-7 7 7 7',forward:'m9 5 7 7-7 7',check:'m4 12 5 5L20 6',
  mini:'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm7 6h7v5h-7Z',
  plus:'M5 12h14M12 5v14',stop:'M6 6h12v12H6Z',
  contract:'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6'
 }
 const icon=id=>marks[id]?'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="'+marks[id]+'"/></svg>':svg(id)
 const txt=(el,value)=>{if(el.textContent!==value)el.textContent=value}
 const play=$('#play'),timeline=$('#progress'),remain=$('#remain'),stages=$('.stages')
 const left=()=>!limit?0:armed?limit*60-(record?.offset||0):Math.max(0,deadline-(ctx?.currentTime||0))
 const elapsed=()=>limit?Math.max(0,limit*60-left()):0
 const phasesByType={
  work:['Настройка','Концентрация','Завершение'],
  sleep:['Замедление','Отдых','Затихание'],
  rise:['Пробуждение','Подъём','Завершение'],
  rest:['Настройка','Отдых','Завершение']
 }
 function progress(){
  const active=timed(),time=left(),id=mainIndex()
  body.classList.toggle('inSession',active)
  body.classList.toggle('complete',active&&finished)
  $('#afterSession').hidden=!(active&&finished)
  timeline.hidden=!active&&!limit
  const quick=$('#quickTimer')
  if(quick.classList.contains('running')!==!!limit){
   quick.classList.toggle('running',!!limit)
   quick.title=limit?'Изменить таймер':'Таймер'
  }
  const clock=format(Math.ceil(time))
  const timerLeft=$('#timerLeft')
  if(timerLeft)txt(timerLeft,limit?clock:'Выкл')
  if(timeline.hidden)return
  const label=finished?'Сеанс завершён':active?(playing?'':'Пауза · ')+clock:'Таймер · '+clock
  txt(remain,label)
  timeline.setAttribute('aria-label',label+(active?' · Управление сеансом':' · Изменить таймер'))
  if(!active)return
  const type=stageOf(id)
  if(stages.dataset.type!==type){
   stages.dataset.type=type
   stages.innerHTML=phasesByType[type].map(n=>'<span>'+n+'</span>').join('')
  }
  const p=finished?1:limit?1-time/(limit*60):0
  const n=p<.12?0:p<.9?1:2
  // Map the short intro and outro onto equally legible stage labels.
  const pos=p<.12?p/.12:p<.9?1+(p-.12)/.78:2+(p-.9)/.1
  timeline.style.setProperty('--position',100*pos/3+'%')
  for(let j=0;j<3;j++)stages.children[j].classList.toggle('active',j===n)
  const row=$('.sessions [aria-current] small')
  if(row)txt(row,finished?'Готово':clock)
  const live=$('#sessionLeft')
  if(live)txt(live,label)
  if(finished&&body.classList.contains('cinema'))$('#restore').click()
 }
 let resumePoint=read('resume',null)
 function beforeSession(i){
  if(timed()&&record.i!==i)remember()
  else if(!timed())saveChoice()
  clearAction()
  if(resumePoint?.i===i){resumePoint=null;write('resume',null)}
 }
 function remember(){
  if(!timed()||finished||!limit)return
  if(left()<7){resumePoint=null;write('resume',null);return}
  resumePoint={i:record.i,n:record.minutes,at:elapsed()}
  write('resume',resumePoint)
 }
 function resume(){
  if(!resumePoint)return
  const {i,n,at}=resumePoint
  resumePoint=null
  write('resume',null)
  clearAction()
  $('#collection').close()
  close()
  begin(i,n,at)
 }
 function returnBar(picks){
  if(timed()&&!finished){
   const leave=button(picks,icon('back')+'К режимам <span>Сеанс сохранится</span>',leaveToModes)
   leave.className='resumeRow'
  }else if(resumePoint){
   const {i,n,at}=resumePoint
   button(picks,icon('play')+'Продолжить · '+titles[i]+'<span>'+format(Math.ceil(n*60-at))+'</span>',resume).className='resumeRow'
  }
 }
 function resize(n){
  const at=elapsed()
  if(!timed()||finished||n*60-at<7||loading)return false
  record.minutes=n
  if(!playing||armed)record.offset=at
  saveDuration(record.i,n)
  resetClock(n,armed,at)
  if(unit)sessionEnvelope(unit,at,true)
  if(record.i===18)focusDuration=n*60
  show()
  return true
 }
 let lastMode=read('lastMode',null),firstFile=null
 function snapshot(){
  const i=mainIndex()
  return {i,file:record?.t?.file,direct:record?.direct,auto,seed,focusProfile,
   first:firstFile||(unit?.serial===revision&&unit.index===i?unit.current?.file:null),
   skip:unit?.deep&&unit.serial===revision?unit.skipIntro:!withIntro,
   nature:[...nature],field:field[0]}
 }
 function saveChoice(){
  if(timed()||mainIndex()>=16)return
  lastMode=snapshot()
  write('lastMode',lastMode)
 }
 const valid=v=>v&&Number.isInteger(v.i)&&v.i>=0&&v.i<16&&(
  v.file?v.direct&&groups[v.i].takes.some(t=>t.file===v.file):originals.includes(groups[v.i]))
 function restore(s){
  if(!valid(s))return
  const {i,file}=s
  const g=groups[i],m=originals.indexOf(g)
  const t=g.takes.find(t=>t.file===file)
  clearAction()
  leaveSession()
  if(t)record={i,g,t,direct:!!s.direct}
  else if(m>=0){mode=m;record=null}
  else return
  if(i===0){
   focusProfile=s.focusProfile==='deep'?'deep':'recording'
   if(s.seed)seed=s.seed
  }
  if(i===10&&s.nature?.length===9){
   nature.splice(0,9,...s.nature);field[0]=s.field
  }
  if(i===11&&t)colorIndex=g.takes.indexOf(t)
  auto=s.auto??false
  firstFile=s.first||null
  const skip=i===0&&focusProfile==='deep'?s.skip:undefined
  change(skip)
 }
 function firstTake(){const file=firstFile;firstFile=null;return file}
 function leaveToModes(){
  $('#collection').close()
  close()
  if(playing)pause()
  if(valid(lastMode))restore(lastMode)
  else selectMode(0,false)
  if(resumePoint)action('Сеанс на паузе','Продолжить',resume)
 }
 let waiting
 function sync(){
  const i=mainIndex()
  if(!timed()&&i<16)saveChoice()
  if(i===11&&record?.direct)colorIndex=record.g.takes.indexOf(record.t)
  $('#quickTimer').hidden=timed()

  const isLoading=!!loading&&playing
  if(!isLoading){
   clearTimeout(waiting);waiting=null
   play.classList.remove('pending')
   play.removeAttribute('aria-busy')
  }else if(!waiting){
   waiting=setTimeout(()=>{
    play.classList.add('pending')
    play.setAttribute('aria-busy','true')
   },300)
  }
  const label=isLoading?'Подготовка звука · Отменить':finished?'Повторить · '+record.minutes+' мин':playing?'Пауза':'Играть'
  play.title=label
  play.setAttribute('aria-label',label)
  if(playing||finished||+$('#problem').dataset.mode!==i)$('#problem').hidden=true
  if(!timed()&&record&&record.g.takes.length===1)$('#next').hidden=true
  progress()
  if(finished&&dlg.open&&(view===sessionControls||view===mixer))repaint()
  miniPlayer.update()
 }
 function failed(){
  clearAction()
  $('#problem').dataset.mode=mainIndex()
  $('#problem').hidden=false
  if(body.classList.contains('cinema'))$('#restore').click()
  miniPlayer.update()
 }
 function clearAction(){
  firstFile=null
  clearTimeout(notice)
  $('#toast').hidden=true
 }
 function action(message,label,fn){
  const t=$('#toast')
  clearTimeout(notice)
  t.textContent=message
  button(t,label,()=>{clearAction();fn()})
  t.hidden=false
  notice=setTimeout(clearAction,7000)
 }
 function launchGlyph(el){
  if(still||!el||el.offsetWidth===0)return
  const box=el.getBoundingClientRect()
  if(box.right<0||box.left>innerWidth)return
  const glyph=el.querySelector('svg').cloneNode(true)
  glyph.setAttribute('class','launch')
  body.append(glyph)
  const x=box.left+box.width/2-18,y=box.top+box.height/2-18
  const end='translate('+(cx-18)+'px,'+(cy-18)+'px)'
  const a=glyph.animate([
   {transform:'translate('+x+'px,'+y+'px)',opacity:0},
   {offset:.18,opacity:.64},
   {offset:.73,transform:end+' scale(1.5)',opacity:.46},
   {transform:end+' scale(2.6)',opacity:0}
  ],{duration:680,easing:'cubic-bezier(.29,.02,.2,1)'})
  a.onfinish=()=>glyph.remove()
 }
 let view=null,history=[],trial=null
 const back=$('#panelBack')
 function close(){
  stopTrial()
  if(dlg.open)dlg.close()
 }
 function paint(render,focus,scroll=0){
  stopTrial()
  view=render
  content.replaceChildren()
  back.hidden=!history.length
  render()
  if(!dlg.open)dlg.showModal()
  const target=focus?.isConnected?focus:focus!==undefined&&content.querySelectorAll('button,input')[focus]
  ;(target||$('#close')).focus({preventScroll:true})
  dlg.scrollTop=scroll
 }
 function open(render){
  history=[]
  paint(render)
 }
 function focusIndex(){return [...content.querySelectorAll('button,input')].indexOf(document.activeElement)}
 function push(render){
  history.push({render:view,focus:focusIndex(),scroll:dlg.scrollTop})
  paint(render)
 }
 function repaint(){paint(view,focusIndex(),dlg.scrollTop)}
 function pop(){
  if(history.length){
   const entry=history.pop()
   paint(entry.render,entry.focus,entry.scroll)
  }else close()
 }
 function heading(name){txt($('#panel'),name)}
 function section(label,reset){
  const line=document.createElement('h3')
  line.textContent=label
  line.className='divider'
  if(reset)button(line,'Сбросить',reset)
  content.append(line)
 }
 function row(label,fn,suffix=icon('forward'),prefix=''){
  const el=button(content,(prefix?icon(prefix):'')+'<span>'+label+'</span>'+suffix,fn)
  el.className='roomRow'
  return el
 }
 function toggle(label,value,fn){
  const el=row(label,()=>{fn(!value);repaint()},'<i class="toggle"></i>')
  el.setAttribute('role','switch');el.setAttribute('aria-checked',value)
  return el
 }
 function choices(options,selected,fn,label){
  const line=document.createElement('div')
  line.className='choices'
  line.setAttribute('role','group');line.setAttribute('aria-label',label)
  content.append(line)
  for(const [key,title] of options){
   const b=button(line,title,()=>{if(key!==selected){fn(key);repaint()}})
   b.setAttribute('aria-pressed',key===selected)
  }
 }
 function range(label,arr,k,fn,zero=0,unitName='%'){
  slider(label,arr,k,()=>{
   fn();update()
  })
  const wrap=content.lastElementChild,input=wrap.querySelector('input')
  wrap.className='soundRange'
  const output=document.createElement('output')
  output.setAttribute('aria-hidden','true')
  wrap.append(output)
  function update(){
   output.textContent=input.value+unitName
   input.setAttribute('aria-valuetext',output.textContent)
  }
  input.ondblclick=()=>{input.value=zero;input.oninput()}
  update()
  return input
 }
 function mixer(){
  const i=mainIndex()
  heading(titles[i])
  volumeControl()
  if(timed()){
   row('Настроить сценарий',()=>configure(i))
   if(!finished)row('Управление сеансом',()=>push(sessionControls))
  }else if(i===0)focusControls()
  else if(i===10)natureControls()
  else{
   if(i===11)noiseControls()
   if(record&&!extended[i]&&record.g.takes.length>1){
    choices([[false,i===11?'Один шум':'Один вариант'],[true,'Автосмена']],auto,v=>{auto=v;change()},'Смена звучания')
   }
  }
  if(!matchMedia('(max-width:560px)').matches)
   row('Мини-плеер',()=>{close();miniPlayer.open()},'<kbd>P</kbd>','mini')
 }
 function focusControls(){
  choices([['recording','Классика'],['deep','Длинный сеанс']],focusProfile,v=>{focusProfile=v;change()},'Источник звука')
  if(focusProfile==='deep')toggle('Вступление при запуске',withIntro,v=>{
   withIntro=v
   try{localStorage.setItem('sona.intro',v?'on':'off')}catch{}
   saveChoice()
  })
 }
 function natureControls(){
  const adjust=()=>{if(unit?.scene===4)beds(unit).catch(()=>toast('Не удалось загрузить слой'));saveChoice()}
  range('Основа',field,0,()=>{if(unit?.scene===4)ramp(unit.low.gain,field[0]*(unit.factor??1));saveChoice()},100)
  section('Слои',()=>{nature.fill(0);field[0]=1;adjust();repaint()})
  elements.forEach((e,i)=>{
   if(!nature[i])return
   const control=range(e.label,nature,i,adjust)
   control.onchange=()=>{if(!nature[i])repaint()}
  })
  row('Добавить слой',()=>push(layerList),icon('plus'))
 }
 function layerList(){
  heading('Слои природы')
  elements.forEach((t,i)=>{
   const group=trackRow(t,t.label,()=>{nature[i]=nature[i]?0:.45
    if(unit?.scene===4)beds(unit).catch(()=>toast('Не удалось загрузить слой'))
    saveChoice();repaint()
   },nature[i]?icon('check'):icon('plus'))
   group.querySelector('.trackTitle').setAttribute('aria-pressed',!!nature[i])
  })
 }
 function noiseControls(){
  const box=document.createElement('div')
  box.className='chips'
  content.append(box)
  record.g.takes.slice(0,9).forEach((t,i)=>{
   const active=record.t===t
   const b=button(box,(active?icon('check'):'')+noiseName(t,i),()=>{
    colorIndex=i;record={...record,t};auto=false;change();repaint()
   },active)
   b.setAttribute('aria-pressed',active)
  })
 }
 function noiseName(t,i){return i===0?'Центр':i===6?'Тёмный':t.label}
 function volumeControl(){
  const gain=[level]
  range('Громкость',gain,0,()=>setVolume(gain[0]),100)
 }
 function timeInput(value,max,fn){
  const label=document.createElement('label')
  label.className='timeInput'
  label.innerHTML='Минуты<input type="number" min="1" max="'+max+'" inputmode="numeric" value="'+value+'">'
  const input=label.querySelector('input')
  content.append(label)
  const grid=document.createElement('div')
  grid.className='choices'
  content.append(grid)
  for(const n of [15,30,45,60]){
   button(grid,n+' мин',()=>{input.value=n;input.oninput()})
  }
  input.oninput=()=>[...grid.children].forEach((b,j)=>b.setAttribute('aria-pressed',+input.value===[15,30,45,60][j]))
  input.oninput()
  const submit=()=>{if(input.value&&input.reportValidity())fn(+input.value)}
  input.required=true
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();submit()}}
  input.onfocus=()=>input.select()
  return submit
 }
 function timer(){
  heading('Таймер')
  textLine('Остановит звук в любом режиме. При смене режима отсчёт продолжится.')
  const submit=timeInput(limit||30,240,n=>{resetClock(n,!playing||!!loading);close();progress()})
  row(limit?'Применить':'Установить таймер',submit,'').classList.add('primary')
  if(limit)row('Выключить таймер',()=>{resetClock(0);close();progress()},'<small id="timerLeft">'+format(Math.ceil(left()))+'</small>')
 }
 function sessionControls(){
  heading('Сеанс')
  const line=document.createElement('div')
  line.className='sessionLeft'
  line.innerHTML=titles[record.i]+'<span id="sessionLeft">'+remain.textContent+'</span>'
  content.append(line)
  if(!finished){
   if(record.minutes<120)row('Добавить '+Math.min(5,120-record.minutes)+' мин',()=>{if(resize(Math.min(120,record.minutes+5)))close()},icon('plus'))
   row('Изменить длительность',()=>configure(record.i))
   row('К режимам',leaveToModes,'<small>Сеанс сохранится</small>'+icon('forward'))
   section('Завершение')
   row('Завершить сеанс',()=>{
    remember()
    const point=resumePoint
    resumePoint=null;write('resume',null)
    close();finishClock()
    if(point)action('Сеанс завершён','Отменить',()=>{resumePoint=point;resume()})
   },icon('stop'))
  }else{
   row('Повторить · '+record.minutes+' мин',()=>{close();play.click()},icon('play'))
   row('Вернуться к режимам',leaveToModes)
  }
 }
 function stopTrial(restorePlayer=true){
  if(!trial)return
  const {audio,resume,control}=trial
  trial=null
  audio.pause()
  audio.removeAttribute('src')
  control.innerHTML=icon('play')
  control.setAttribute('aria-pressed','false')
  if(restorePlayer&&resume&&!playing&&!finished)start()
 }
 function preview(t,control){
  if(trial?.control===control){stopTrial();return}
  const resume=trial?.resume??playing
  stopTrial(false)
  if(playing)pause()
  const audio=new Audio(new URL('audio/'+t.file,soundRoot).href)
  audio.volume=level
  trial={resume,audio,control}
  control.innerHTML=icon('pause')
  control.setAttribute('aria-pressed','true')
  audio.onended=()=>{if(trial?.audio===audio)stopTrial()}
  audio.play().catch(()=>{
   if(trial?.audio!==audio)return
   stopTrial()
   control.innerHTML='!'
   control.title='Не удалось загрузить. Повторить'
  })
 }
 function trackRow(t,label,fn,suffix){
  const group=document.createElement('div')
  group.className='trackRow'
  const listen=button(group,icon('play'),()=>preview(t,listen))
  listen.className='audition'
  listen.setAttribute('aria-pressed','false')
  listen.title='Прослушать · '+label
  button(group,'<span>'+label+'</span>'+suffix,fn).className='trackTitle'
  content.append(group)
  return group
 }
 function init(params){
  apply()
  media.addEventListener('change',apply)
  $('#mixer').onclick=()=>open(mixer)
  $('#close').onclick=close
  back.onclick=pop
  dlg.oncancel=e=>{e.preventDefault();pop()}
  dlg.addEventListener('close',()=>{if(!dlg.open)stopTrial()})
  $('#again').onclick=()=>browse(true)
  $('#backModes').onclick=leaveToModes
  $('#quickTimer').onclick=()=>open(timer)
  timeline.onclick=()=>open(timed()?sessionControls:timer)
  $('#problem button').onclick=()=>play.click()
  const volume=$('#vol')
  const updatePct=()=>{
   const pct=$('#volumePct')
   pct.style.right=(volume.offsetWidth-10)*(1-level)+'px'
   pct.classList.add('changing')
   clearTimeout(updatePct.timer)
   updatePct.timer=setTimeout(()=>pct.classList.remove('changing'),1100)
  }
  volume.addEventListener('input',updatePct)
  volume.addEventListener('pointerenter',updatePct)
  const mute=$('#mute')
  let handle,long
  mute.onpointerdown=e=>{
   long=false
   if(e.pointerType==='touch')handle=setTimeout(()=>{long=true;open(()=>{heading('Громкость');volumeControl()})},430)
  }
  mute.onpointerup=mute.onpointercancel=()=>clearTimeout(handle)
  mute.onclick=()=>{if(!long)setVolume(level?0:previous);long=false}
  document.addEventListener('fullscreenchange',()=>{
   $('#full').innerHTML=icon(document.fullscreenElement?'contract':'full')
  })
  const vary=$('#next').onclick
  $('#next').onclick=()=>{
   if(timed())return
   const old=snapshot(),id=mainIndex()
   firstFile=null
   vary()
   if(!still)canvas.animate([{filter:'brightness(1)'},{filter:'brightness(1.65)',offset:.32},{filter:'brightness(1)'}],{duration:830})
   action(id===10?'Новый микс':id===0&&old.focusProfile==='recording'?'Фокус · длинный сеанс':'Новый вариант','Вернуть',()=>restore(old))
  }
  const id=Number(params.get('mode'))
  if(params.has('mode')&&Number.isInteger(id)&&id>=0&&id<16)selectMode(id,false)
  else if(valid(lastMode))restore(lastMode)
  else show()
  window.addEventListener('pagehide',()=>{remember();saveChoice()})
 }
 return {init,sync,progress,beforeSession,remember,returnBar,resize,duration,saveDuration,elapsed,left,icon,clearAction,
  launchGlyph,close,firstTake,failed}
})()
