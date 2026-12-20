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
 const preferences={motion:'system',idle:true,clock:false,...read('appearance',{})}
 const minutes=read('durations',{})
 const duration=i=>minutes[i]||lengths[i-16]
 function saveDuration(i,n){minutes[i]=n;write('durations',minutes)}
 const media=matchMedia('(prefers-reduced-motion: reduce)')
 function apply(){
  still=preferences.motion==='off'||(preferences.motion==='system'&&media.matches)
  body.classList.toggle('reduce',still)
  body.classList.toggle('keepTime',preferences.clock)
  resetIdle()
  write('appearance',preferences)
 }
 const marks={
  back:'m14 5-7 7 7 7',forward:'m9 5 7 7-7 7',check:'m4 12 5 5L20 6',
  favorite:'M12 20C8 17 3 13.5 3 8.7a4.7 4.7 0 0 1 9-1.9 4.7 4.7 0 0 1 9 1.9C21 13.5 16 17 12 20Z',
  mini:'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm7 6h7v5h-7Z',
  time:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',
  equal:'M4 7h5m5 0h6M4 17h9m4 0h3M13 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm4 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 4v-5m0-3v.1',
  shift:'M2 11q4 0 7-4 1-1.4 2.7-2M2 16c8 0 7-8 15-8M6 20c6 0 7-8 15-8M17 2v4m-2-2h4',
  plus:'M5 12h14M12 5v14',minus:'M5 12h14',stop:'M6 6h12v12H6Z',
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
   bands:[...bands],tone:tone[0],nature:[...nature],field:field[0],colorIndex}
 }
 function saveChoice(){
  if(timed()||mainIndex()>=16)return
  lastMode=snapshot()
  write('lastMode',lastMode)
 }
 const valid=v=>v&&Number.isInteger(v.i)&&groups[v.i]&&(
  v.file?groups[v.i].takes.some(t=>t.file===v.file):originals.includes(groups[v.i]))
 function restore(s,listen=false){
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
   if(s.bands?.length===3)bands.splice(0,3,...s.bands)
  }
  if(i===10&&s.nature?.length===9){
   nature.splice(0,9,...s.nature);field[0]=s.field
  }
  if(i===11&&t)colorIndex=g.takes.indexOf(t)
  tone[0]=s.tone??.5
  auto=s.auto??false
  firstFile=s.first||null
  const skip=i===0&&focusProfile==='deep'?s.skip:undefined
  change(skip)
  if(listen&&!playing)start(skip)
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
 const favs=read('favorites',[])
 const signature=s=>{
  if(s.file&&!s.direct)return JSON.stringify([s.i,s.file,s.auto,s.tone])
  if(s.i===0)return JSON.stringify(s.focusProfile==='deep'?[0,s.seed,s.bands,s.skip]:[0])
  if(s.i===10)return JSON.stringify([10,s.field,s.nature])
  return JSON.stringify([s.i,extended[s.i]?s.first:s.file,s.auto,s.tone])
 }
 function findFav(s){return favs.findIndex(x=>signature(x)===signature(s))}
 function toggleFav(s){
  const j=findFav(s)
  if(j<0)favs.unshift({...s,at:Date.now()})
  else favs.splice(j,1)
  if(!write('favorites',favs))toast('Избранное доступно до закрытия страницы')
 }
 const choice=(i,t)=>({i,file:t.file,direct:false,auto:false,tone:.5})
 function saveDate(stamp){return new Date(stamp).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}
 let waiting
 function sync(){
  const i=mainIndex()
  if(!timed()&&i<16)saveChoice()
  if(i===11&&record?.direct)colorIndex=record.g.takes.indexOf(record.t)
  const fragment=$('#fragment')
  fragment.hidden=!(record&&!record.direct&&!timed())||!!limit
  if(!fragment.hidden)fragment.innerHTML='Фрагмент · '+format(record.t.seconds)+(i>=16?'　Открыть сценарий':'　Записи режима')+icon('forward')
  if(!timed())$('#next').innerHTML=icon('shift')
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

 // A drawer keeps a return path even when the user changes tabs, previews
 // a recording or edits a slider. Only the active view owns audio previews.
 let view=null,history=[],fromCollection=null,trial=null
 const back=$('#panelBack')
 function close(){
  stopTrial()
  if(dlg.open)dlg.close()
 }
 function paint(render,focus,scroll=0){
  stopTrial()
  view=render
  content.replaceChildren()
  back.hidden=!history.length&&!fromCollection
  render()
  if(!dlg.open)dlg.showModal()
  const target=focus?.isConnected?focus:focus!==undefined&&content.querySelectorAll('button,input')[focus]
  ;(target||$('#close')).focus({preventScroll:true})
  dlg.scrollTop=scroll
 }
 function open(render,origin=null){
  history=[];fromCollection=origin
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
  }else{
   const origin=fromCollection
   close()
   origin?.()
  }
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
   const heart=$('.soundName .heart')
   if(heart){
    const liked=findFav(snapshot())>=0
    heart.setAttribute('aria-pressed',liked)
    heart.title=liked?'Убрать из избранного':'В избранное'
   }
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
 function storeMotion(value){preferences.motion=value;apply()}
 function mixer(){
  const i=mainIndex()
  heading('Настройки')
  const title=document.createElement('div')
  title.className='soundName'
  const description=record&&!record.direct&&!timed()?'Фрагмент · '+format(record.t.seconds):
   ['','Ровный пульс','Плотный низкий звук','Лёгкий ритм','Движение звука в наушниках','Объёмное звучание','Мягкие волны','Плавные переливы','Глубокий фон','Переменный ритм','','','Тихий протяжный фон','Шум дождя','Мягкое затихание','Нежная мелодия'][i]
  title.innerHTML=(i<16?emblem(i):icon('time'))+'<strong>'+titles[i]+(description?'<small>'+description+'</small>':'')+'</strong>'
  content.append(title)
  if(!timed()){
   const s=snapshot()
   const heart=button(title,icon('favorite'),()=>{toggleFav(snapshot());repaint()})
   heart.className='heart'
   heart.setAttribute('aria-pressed',findFav(s)>=0)
   heart.title=findFav(s)>=0?'Убрать из избранного':'В избранное'
   if(matchMedia('(max-width:560px)').matches)volumeControl()
   if(!record&&mode===0)focusControls()
   else if(!record&&mode===4)natureControls()
   else{
    if(i===11)noiseControls()
    if(record&&!(record.direct&&extended[i])&&record.g.takes.length>1){
     choices([[false,i===11?'Один шум':'Одна запись'],[true,'Автосмена']],auto,v=>{auto=v;change()},'Смена записей')
    }
    range('Тембр',tone,0,()=>{if(unit?.high)filter(unit);saveChoice()},50)
    content.lastElementChild.classList.add('temperature')
    const ends=document.createElement('div')
    ends.className='ends';ends.innerHTML='<span>Теплее</span><span>Светлее</span>'
    content.append(ends)
   }
   if(i<16)row('Записи режима',()=>push(()=>tracks(i)),icon('forward'),'library')
   else row('Открыть сценарий',()=>configure(i))
  }else{
   if(matchMedia('(max-width:560px)').matches)volumeControl()
   row('Настроить сценарий',()=>configure(i))
   if(!finished)row('Управление сеансом',()=>push(sessionControls))
  }
  section('Воспроизведение')
  if(!timed()){
   row('Таймер',()=>push(timer),'<small id="timerLeft">'+(limit?format(Math.ceil(left())):'Выкл')+'</small>'+icon('forward'),'time').id='timer'
  }
  row('Избранное',()=>push(()=>catalog(2)),'<small>'+favs.length+'</small>'+icon('forward'),'favorite')
  row('Фонотека',()=>push(()=>catalog(timed()?1:0)),icon('forward'),'library')
  if(!matchMedia('(max-width:560px)').matches)
   row('Мини-плеер',()=>{close();miniPlayer.open()},'<kbd>P</kbd>','mini')
  section('Интерфейс')
  const caption=document.createElement('div')
  caption.textContent='Анимация';caption.className='captionSmall';content.append(caption)
  choices([['system','Как в системе'],['on','Вкл'],['off','Выкл']],preferences.motion,storeMotion,'Анимация')
  toggle('Скрывать управление',preferences.idle,v=>{preferences.idle=v;apply()})
  if(preferences.idle)toggle('Оставлять время на экране',preferences.clock,v=>{preferences.clock=v;apply()})
 }
 let savedUndo
 function focusControls(){
  choices([['recording','Запись'],['deep','Длинный сеанс']],focusProfile,v=>{focusProfile=v;change()},'Источник звука')
  if(focusProfile==='recording'){
   row('Остановить через 25 мин',()=>{
    close()
    resetClock(25,!playing||!!loading)
    if(!playing)start()
   },icon('time'))
  }else{
   section('Баланс',()=>{bands.fill(1);unit?.setMix?.();saveChoice();repaint()})
   ;['Низкие','Средние','Высокие'].forEach((name,i)=>range(name,bands,i,()=>{unit?.setMix?.();saveChoice()},100))
   toggle('Вступление при следующем запуске',withIntro,v=>{
    withIntro=v
    try{localStorage.setItem('sona.intro',v?'on':'off')}catch{}
    saveChoice()
   })
   if(savedFocus?.bands?.length===3){
    row('Мой фокус',()=>{
     seed=savedFocus.seed;bands.splice(0,3,...savedFocus.bands)
     close();start(savedFocus.skip,true)
    },'<small>'+(savedFocus.at?saveDate(savedFocus.at):'')+'</small>'+icon('play'))
   }
   if(unit?.deep&&!loading)row(savedFocus?'Заменить сохранённый сеанс':'Сохранить как «Мой фокус»',()=>{
    savedUndo={previous:savedFocus}
    savedFocus={seed:unit.seed,skip:unit.skipIntro,bands:[...bands],at:Date.now()}
    write('savedFocus',savedFocus)
    repaint()
   },icon('plus'))
   if(savedUndo)row('Сохранено',()=>{
    savedFocus=savedUndo.previous||null;savedUndo=null
    write('savedFocus',savedFocus);repaint()
   },'<small>Отменить</small>')
  }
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
 function trackName(i,t,n){
  if(i>=16)return titles[i]
  if(i===11)return noiseName(t,n)
  if(i===10&&n>=7)return t.label
  const name=t.label.replace(/^(Rise|Peak|Rest|Flow|Fall|Deep|Wind Down) · /,'')
  return /^(Смена варианта|Перезагрузка|Повторный вход|Повторный пуск)$/.test(name)?'Вариант '+pad(n+1):name
 }
 function track(i,n){
  const t=groups[i].takes[n],s=choice(i,t)
  const el=trackRow(t,trackName(i,t,n),()=>{
   stopTrial(false)
   close()
   restore(s,true)
  },'<small>'+format(t.seconds)+'</small>')
  if(record?.t===t)el.classList.add('currentTrack')
  const like=button(el,icon('favorite'),()=>{
   toggleFav(s)
   liked()
  })
  function liked(){
   like.setAttribute('aria-pressed',findFav(s)>=0)
   like.title=findFav(s)>=0?'Убрать из избранного':'В избранное'
  }
  like.className='heart'
  liked()
  const more=button(el,icon('info'),()=>push(()=>{
   heading('О записи')
   section(titles[i])
   textLine(groups[i].name+' · Endel')
   textLine(pad(t.n)+' · '+t.label+' · '+format(t.seconds))
   if(t.similar)textLine('Похожие фрагменты · '+t.similar)
   if(i>=16)row('Открыть сценарий',()=>configure(i))
  }))
  more.title='Сведения о записи'
 }
 function tracks(i){
  heading(titles[i])
  textLine('Кнопка воспроизведения включает пробу. Нажмите на название, чтобы выбрать запись.')
  groups[i].takes.forEach((t,n)=>track(i,n))
 }
 function catalog(tab){
  heading('Фонотека')
  choices([[0,'Режимы'],[1,'Фрагменты'],[2,'Избранное']],tab,v=>{view=()=>catalog(v)},'Раздел фонотеки')
  if(tab===1){
   textLine('Фрагменты сценариев. Прослушайте запись или откройте полный сценарий в сведениях.')
   for(const s of scenarioSections){
    section(s.name);s.ids.forEach(i=>track(i,0))
   }
  }else if(tab===2){
   if(!favs.length)textLine('Нажмите на сердце рядом с названием в настройках или фонотеке. Здесь появятся ваши звуки и миксы.')
   favs.filter(valid).forEach(s=>{
    const group=document.createElement('div')
    group.className='trackRow favoriteRow'
    const t=groups[s.i].takes.find(t=>t.file===s.file)
    const label=!s.direct&&t?trackName(s.i,t,t.n-1):s.i===10?'Микс':s.i===0&&s.focusProfile==='deep'?'Длинный сеанс':'Звучание'
    const apply=button(group,icon('play')+'<span>'+titles[s.i]+'<small>'+label+' · '+saveDate(s.at)+'</small></span>',()=>{
     close();restore(s,true)
    })
    apply.className='trackTitle'
    const like=button(group,icon('favorite'),()=>{toggleFav(s);repaint()})
    like.className='heart';like.title='Убрать из избранного'
    like.setAttribute('aria-pressed','true')
    content.append(group)
   })
  }else{
   for(const i of [0,1,2,3,6,7,8,9,10,11,4,5,12,13,14,15]){
    const el=row(titles[i],()=>push(()=>tracks(i)),'<small>'+groups[i].takes.length+'</small>'+icon('forward'))
    el.insertAdjacentHTML('afterbegin',emblem(i))
   }
  }
 }
 function library(origin){open(()=>catalog(1),origin)}
 function init(params){
  apply()
  media.addEventListener('change',apply)
  $('#mixer').onclick=()=>{savedUndo=null;open(mixer)}
  $('#close').onclick=close
  back.onclick=pop
  dlg.oncancel=e=>{e.preventDefault();pop()}
  dlg.addEventListener('close',()=>{if(!dlg.open)stopTrial()})
  $('#again').onclick=()=>browse(true)
  $('#backModes').onclick=leaveToModes
  $('#fragment').onclick=()=>record.i>=16?configure(record.i):open(()=>tracks(mainIndex()))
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
   if(record&&!record.direct){
    const {g,t,i}=record
    restore(choice(i,g.takes[(g.takes.indexOf(t)+1)%g.takes.length]),true)
   }else vary()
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
  launchGlyph,library,close,firstTake,failed,hideIdle:()=>preferences.idle}
})()
