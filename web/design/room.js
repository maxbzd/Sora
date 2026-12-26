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
  requestPaint()
  body.classList.toggle('reduce',still)
  resetIdle()
 }
 const marks={
  back:'m14 5-7 7 7 7',forward:'m9 5 7 7-7 7',check:'m4 12 5 5L20 6',
  mini:'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm7 6h7v5h-7Z',
  plus:'M5 12h14M12 5v14',stop:'M6 6h12v12H6Z',
  expandWindow:'M14 4H4v10M4 4l10 10M11 20h9v-9',
  contract:'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6'
 }
 const icon=id=>marks[id]?'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="'+marks[id]+'"/></svg>':svg(id)
 const txt=(el,value)=>{if(el.textContent!==value)el.textContent=value}
 const play=$('#play'),timeline=$('#progress'),remain=$('#remain'),stages=$('.stages')
 const left=()=>!limit?0:armed?limit*60-(record?.offset||0):Math.max(0,deadline-(ctx?.currentTime||0))
 // Keep the same position when rebuilding a deadline with a new duration.
 const elapsed=()=>limit?Math.max(0,Math.round((limit*60-left())*1000)/1000):0
 const phasesByType={
  work:['Настройка','Концентрация','Завершение'],
  sleep:['Замедление','Отдых','Затихание'],
  rise:['Пробуждение','Подъём','Завершение'],
  rest:['Настройка','Отдых','Завершение']
 }
 function progress(){
  checkpoint()
  const active=timed()||sequences.active,time=left(),id=mainIndex()
  body.classList.toggle('inSession',active)
  body.classList.toggle('complete',active&&(finished||sequences.done))
  $('#afterSession').hidden=!(active&&(finished||sequences.done))
  timeline.hidden=!active&&!limit
  $('#quickTimer').hidden=active||!!limit
  if(sequences.active){sequences.progress(time);return}
  const clock=format(Math.ceil(time-1e-7))
  const timerLeft=$('#timerLeft')
  if(timerLeft)txt(timerLeft,limit?clock:'Выкл')
  if(timeline.hidden)return
  const label=finished?'Сеанс завершён':active?(playing?'':'Пауза · ')+clock:(playing?'Таймер':'Таймер на паузе')+' · '+clock
  txt(remain,label)
  if(!active){
   timeline.setAttribute('aria-label',label+' · Изменить таймер')
   return
  }
  const type=stageOf(id)
  const p=finished?1:limit?Math.max(0,Math.min(1,1-time/(limit*60))):0
  const phase=phasesByType[type][p<.12?0:p<.9?1:2]
  txt(stages,phase)
  timeline.style.setProperty('--position',100*p+'%')
  timeline.setAttribute('aria-label',(finished?'':phase+' · ')+label+' · Управление сеансом')
  const row=$('.sessions [aria-current] small')
  if(row)txt(row,finished?'Готово':clock)
  const live=$('#sessionLeft')
  if(live)txt(live,label)
  if(finished&&body.classList.contains('cinema'))$('#restore').click()
 }
 // A scenario owns the audio clock. Keep the remaining mode timer off that clock.
 let pausedTimer=0
 // The stored countdown is a duration, not a wall-clock deadline. Closing the
 // page never uses up the remaining time or causes autoplay on reload.
 let ready=false,storedClock=''
 function checkpoint(){
  if(!ready)return
  const seconds=timed()?pausedTimer:Math.ceil(left()-1e-7)
  const queue=sequences.snapshot()
  const next=JSON.stringify({seconds,queue,held:sequences.active?pausedTimer:0})
  if(next===storedClock)return
  storedClock=next
  try{sessionStorage.setItem('sona.clock',next)}catch{}
 }
 function restoreClock(){
  let state
  try{state=JSON.parse(sessionStorage.getItem('sona.clock'))}catch{}
  if(!state)return
  const validSeconds=n=>Number.isInteger(n)&&n>0&&n<=240*60
  if(validSeconds(state.held))pausedTimer=state.held
  if(validSeconds(state.seconds)&&state.queue&&sequences.restore(state.queue,state.seconds))return
  const remaining=pausedTimer||state.seconds
  if(validSeconds(remaining))resetClock(remaining/60,true)
  pausedTimer=0
 }
 let resumePoint=read('resume',null)
 function beforeSession(i){
  if(timed()&&record.i!==i)remember()
  else if(!timed()){
   pausedTimer=Math.ceil(left()-1e-7)
   saveChoice()
  }
  clearAction()
  if(resumePoint?.i===i){resumePoint=null;write('resume',null)}
 }
 function remember(){
  if(!timed()||finished||!limit)return
  if(left()<7){resumePoint=null;write('resume',null);return}
  resumePoint={i:record.i,n:record.minutes,at:elapsed(),seed:record.sceneSeed}
  write('resume',resumePoint)
 }
 function resume(){
  if(!resumePoint)return
  const {i,n,at,seed}=resumePoint
  resumePoint=null
  write('resume',null)
  clearAction()
  $('#collection').close()
  close()
  begin(i,n,at,seed)
 }
 function addFinishButton(parent){
  const row=parent.classList.contains('savedSession')?parent:null
  const finish=button(parent,icon('close'),()=>{
   const point=resumePoint
   if(!point)return
   resumePoint=null
   write('resume',null)
   if($('#toast').dataset.place==='session')clearAction()
   const restorePoint=()=>{resumePoint=point;write('resume',point)}
   if(!row){
    action('Сеанс завершён','Вернуть',restorePoint)
    return
   }
   // Keep feedback inside the native dialog. The player outside it is inert.
   const picks=row.parentElement
   const keyboard=finish.matches(':focus-visible')
   row.replaceChildren()
   row.classList.add('removed')
   const label=document.createElement('span')
   label.setAttribute('role','status')
   label.textContent='Сеанс завершён'
   row.append(label)
   const undo=button(row,'Вернуть',()=>{
    clearTimeout(timer)
    restorePoint()
    row.remove()
    returnBar(picks)
    picks.querySelector('.resumeRow').focus({preventScroll:true})
   })
   if(keyboard)undo.focus({preventScroll:true})
   function expire(){
    if(!row.isConnected||!$('#collection').open)return
    if(undo.matches(':focus-visible,:hover'))timer=setTimeout(expire,1000)
    else row.remove()
   }
   let timer=setTimeout(expire,6000)
  })
  finish.className='endSaved'
  finish.setAttribute('aria-label','Завершить сеанс «'+titles[resumePoint.i]+'»')
 }
 function returnBar(picks){
  if(timed()&&!finished){
   const leave=button(picks,icon('back')+'К режимам <span>Сеанс сохранится</span>',leaveToModes)
   leave.className='resumeRow'
  }else if(resumePoint){
   const {i,n,at}=resumePoint
   const row=document.createElement('div')
   row.className='savedSession'
   picks.prepend(row)
   button(row,icon('play')+'<span class="resumeName">Продолжить · '+titles[i]+'</span><span>'+format(Math.ceil(n*60-at))+'</span>',resume).className='resumeRow'
   addFinishButton(row)
  }
 }
 function resize(n){
  const at=elapsed()
  if(!timed()||finished||n*60-at<7||loading)return false
  record.minutes=n
  if(!playing||armed)record.offset=at
  saveDuration(record.i,n)
  if(unit?.route&&unit.index===record.i){
   // The long scenario bank schedules its ending in advance.
   record.offset=at
   resetClock(n,true,at)
   change()
  }else{
   resetClock(n,armed,at)
   if(unit)sessionEnvelope(unit,at,true)
  }
  if(record.i===18)focusDuration=n*60
  show()
  return true
 }
 let lastMode=read('lastMode',null),firstFile=null
 function snapshot(){
  const i=mainIndex()
  return {i,file:record?.t?.file,direct:record?.direct,auto,focusProfile,
   focus:i===0&&unit?.deep&&unit.serial===revision?
    {seed:unit.seed,opening:unit.opening,version:unit.version,route:unit.route,skip:unit.skipIntro,profile:unit.guide?.profile}:resumeSession,
   first:firstFile||(unit?.serial===revision&&unit.index===i?unit.current?.file:null),
   nature:[...nature],field:field[0]}
 }
 function saveChoice(){
  if(timed()||sequences.active||!horizonModes.includes(mainIndex()))return
  continuity.saveMix(mainIndex())
  lastMode=snapshot()
  write('lastMode',lastMode)
 }
 const valid=v=>v&&Number.isInteger(v.i)&&horizonModes.includes(v.i)&&(
  v.file?v.direct&&groups[v.i].takes.some(t=>t.file===v.file):originals.includes(groups[v.i]))
 function restore(s,replay=true){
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
  }
  if(i===10&&s.nature?.length===9){
   nature.splice(0,9,...s.nature);field[0]=s.field
  }
  if(i===11&&t)colorIndex=g.takes.indexOf(t)
  auto=s.auto??false
  firstFile=replay&&s.first||null
  change(replay&&i===0&&focusProfile==='deep'&&Number.isInteger(s.focus?.seed)?s.focus:undefined)
 }
 function firstTake(){const file=firstFile;firstFile=null;return file}
 function leaveToModes(){
  $('#collection').close()
  close()
  if(playing)pause()
  if(valid(lastMode))restore(lastMode)
  else selectMode(0,false)
  if(pausedTimer>0)resetClock(pausedTimer/60,true)
  pausedTimer=0
  if(resumePoint){
   action('Сеанс на паузе','Продолжить',resume)
   addFinishButton($('#toast'))
  }
 }
 let waiting
 function sync(){
  requestPaint()
  const i=mainIndex()
  if(i!==lastMode?.i&&lastMode&&!timed())firstFile=null
  if(!timed()&&horizonModes.includes(i))saveChoice()
  if(i===11&&record?.direct)colorIndex=record.g.takes.indexOf(record.t)
  const options=$('#modeOptions')
  const title=sequences.focus?(sequences.done?titles[18]:sequences.phaseName()):
   i===solfeggio.id?titles[i]+' · '+record.t.label:titles[i]
  txt($('#modeTitle'),title)
  if(i===solfeggio.id)solfeggio.remember(record.t)
  options.hidden=sequences.active||i!==10&&i!==11&&i!==solfeggio.id
  if(!options.hidden){
   const detail=i===solfeggio.id?'Частота · '+record.t.label:i===10?'Слои природы':'Выбрать шум · '+noiseName(record.t,colorIndex)
   options.setAttribute('aria-label',detail)
  }
  if(sequences.active)$('#next').hidden=true
  txt($('#again'),sequences.active?'Повторить':'Другой сценарий')
  play.classList.toggle('playing',playing)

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
  const label=isLoading?'Подготовка звука · Отменить':sequences.done?(sequences.focus?'Повторить циклы':'Повторить последовательность'):finished?'Повторить · '+record.minutes+' мин':playing?'Пауза':'Играть'
  play.setAttribute('aria-label',label)
  if(playing||finished||+$('#problem').dataset.mode!==i)$('#problem').hidden=true
  if(!timed()&&record&&record.g.takes.length===1)$('#next').hidden=true
  progress()
  if(finished&&dlg.open&&view===sessionControls)repaint()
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
  clearTimeout(notice)
  $('#toast').hidden=true
 }
 function action(message,label,fn,place='session'){
  const t=$('#toast')
  clearTimeout(notice)
  t.dataset.place=place
  t.textContent=message
  button(t,label,()=>{clearAction();fn()})
  t.hidden=false
  function expire(){
   if(t.matches(':hover,:focus-within'))notice=setTimeout(expire,1000)
   else clearAction()
  }
  notice=setTimeout(expire,7000)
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
  dlg.classList.toggle('timerMode',render===timer)
  dlg.dataset.panel=render===natureControls?'nature':render===noiseControls?'noise':render===tones?'tones':
   render===layerList?'layers':render===sessionControls?'session':render===timer?'timer':'volume'
  content.getAnimations().forEach(a=>a.cancel())
  if(!still&&dlg.open&&view!==render)content.animate(
   [{opacity:0,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:220,easing:'ease-out'})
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
 function natureControls(){
  heading('Природа')
  const updateReset=()=>{
   const reset=$('.divider button')
   if(reset)reset.hidden=!nature.some(Boolean)&&field[0]===1
  }
  const adjust=()=>{updateReset();if(unit?.scene===4)beds(unit).catch(()=>toast('Не удалось загрузить слой'));saveChoice()}
  range('Основа',field,0,()=>{if(unit?.scene===4)ramp(unit.low.gain,field[0]*(unit.factor??1));updateReset();saveChoice()},100)
  const count=nature.filter(Boolean).length
  section(count?'Слои · '+count:'Слои',()=>{nature.fill(0);field[0]=1;adjust();repaint()})
  updateReset()
  elements.forEach((e,i)=>{
   if(!nature[i])return
   const control=range(e.label,nature,i,adjust)
   control.onchange=()=>{if(!nature[i])repaint()}
  })
  row(count===elements.length?'Изменить слои':'Добавить слой',()=>push(layerList),icon(count===elements.length?'forward':'plus'))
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
 // Small monochrome signatures distinguish the nine choices even without colour.
 function signature(index){
  const bars=Array.from({length:21},(_,j)=>{
   const x=j/20,peak=1-Math.abs(2*x-1)
   const contour=[peak,.95-.55*x,.8,.6+.35*Math.cos(2*Math.PI*x),.23+.77*x,
    .12+.88*x*x,1-.87*x,.9*peak**2+.1,1-.78*Math.sqrt(x)][index]
   const h=(2+13*contour*(.65+.35*Math.sin(j*7.8+index))).toFixed(1)
   return 'M'+(2+j*4)+' '+(18-h)+'v'+2*h
  })
  return '<svg class="signature" aria-hidden="true" viewBox="0 0 84 36"><path d="'+bars.join('')+'" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>'
 }
 function tones(){
  heading('Частота тона')
  const box=document.createElement('div')
  box.className='toneGrid'
  content.append(box)
  for(const t of solfeggio.takes){
   const b=button(box,t.hz+' <small>Гц</small>',()=>{
    if(record.t===t)return
    clearAction()
    record={...record,t}
    change()
    for(const el of box.children)el.setAttribute('aria-pressed',el===b)
   })
   b.setAttribute('aria-pressed',record.t===t)
  }
 }
 function noiseControls(){
  heading('Цветные шумы')
  const box=document.createElement('div')
  box.className='chips'
  content.append(box)
  record.g.takes.slice(0,9).forEach((t,i)=>{
   const active=record.t===t
   const b=button(box,signature(i)+noiseName(t,i)+(active?icon('check'):''),()=>{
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
 function timer(){
  heading('Таймер выключения')
  const initial=limit?Math.max(1,Math.ceil(left()/60)):read('timerMinutes',30)
  content.innerHTML=`
   <div class="digits">
    <button aria-label="Уменьшить на минуту">−</button>
    <label class="timeInput"><input type="number" aria-label="Минуты" min="1" max="240" required inputmode="numeric">мин</label>
    <button aria-label="Добавить минуту">+</button>
   </div>
   <div class="scale" tabindex="0" role="slider" aria-label="Длительность таймера в минутах" aria-valuemin="1" aria-valuemax="240">
    <div class="ticks" aria-hidden="true"></div>
   </div>
   <div class="times"></div>
   <button class="primary"></button>`
  const input=$('.timeInput input'),scale=$('.scale'),ticks=$('.ticks'),presets=$('.times')
  const minus=$('.digits button'),plus=$('.digits button:last-child'),apply=$('#content .primary')
  const clamp=n=>Math.min(240,Math.max(1,n))
  let value,gesture,prior
  // A fixed needle and a moving tape. The same spacing drives click and drag.
  const step=()=>scale.clientWidth/(scale.clientWidth<400?32:50)
  for(let m=1;m<=240;m++){
   const tick=document.createElement('i')
   tick.style.setProperty('--minute',m)
   if(m%5===0)tick.className='major'
   if(m%10===0)tick.dataset.minute=m
   ticks.append(tick)
  }
  function set(n,typing=false){
   value=clamp(Math.round(n))
   if(!typing)input.value=value
   input.style.width=Math.max(input.value.length,1)+'ch'
   apply.disabled=!input.validity.valid
   minus.disabled=value===1
   plus.disabled=value===240
   ticks.style.setProperty('--selected',value)
   scale.setAttribute('aria-valuenow',value)
   scale.setAttribute('aria-valuetext',value+' мин')
   for(const b of presets.children)b.setAttribute('aria-pressed',+b.value===value)
  }
  for(const n of [15,25,30,45,60,90]){
   const b=button(presets,n,()=>set(n))
   b.value=n
   b.setAttribute('aria-label',n+' мин')
  }
  minus.onclick=()=>set(value-1)
  plus.onclick=()=>set(value+1)
  input.onfocus=()=>{prior=value;input.select()}
  input.oninput=()=>set(+input.value,true)
  input.onblur=()=>set(input.validity.valid?value:prior)
  scale.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary)return
   scale.setPointerCapture(e.pointerId)
   // Grab the visible ruler even if a preset is still easing into place.
   const spacing=step()
   const start=-new DOMMatrixReadOnly(getComputedStyle(ticks).transform).m41/spacing
   gesture={x:e.clientX,start,spacing,id:e.pointerId,drag:false}
  }
  function drag(x){
   const pos=clamp(gesture.start-(x-gesture.x)/gesture.spacing)
   if(Math.round(pos)!==value)set(pos)
   ticks.style.setProperty('--selected',pos)
  }
  scale.onpointermove=e=>{
   if(gesture?.id!==e.pointerId)return
   if(!gesture.drag&&Math.abs(e.clientX-gesture.x)>3){
    gesture.drag=true
    scale.classList.add('dragging')
   }
   if(gesture.drag)drag(e.clientX)
  }
  function settle(){
   if(!gesture)return
   gesture=null
   scale.classList.remove('dragging')
   ticks.style.setProperty('--selected',value)
  }
  scale.onpointerup=e=>{
   if(gesture?.id!==e.pointerId)return
   if(gesture.drag)drag(e.clientX)
   else set(value+(e.clientX-scale.getBoundingClientRect().left-scale.clientWidth/2)/step())
   settle()
  }
  scale.onpointercancel=scale.onlostpointercapture=settle
  let wheel=0
  scale.addEventListener('wheel',e=>{
   if(e.ctrlKey)return
   e.preventDefault()
   wheel+=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:-e.deltaY)*(e.deltaMode?16:1)
   const change=Math.trunc(wheel/36)
   wheel-=change*36
   if(change)set(value+change)
  },{passive:false})
  scale.onkeydown=e=>{
   if(e.key==='Enter'){e.preventDefault();apply.click();return}
   const moves={ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1,PageUp:10,PageDown:-10,Home:1-value,End:240-value}
   if(e.key in moves){e.preventDefault();set(value+moves[e.key])}
  }
  input.onkeydown=e=>{
   if(e.key==='Enter'){e.preventDefault();apply.click()}
  }
  apply.textContent=limit?'Обновить таймер':'Установить таймер'
  apply.onclick=()=>{
   if(!input.reportValidity())return
   write('timerMinutes',value)
   resetClock(value,!playing||!!loading)
   close()
  }
  set(initial)
  if(limit)row('Выключить таймер',()=>{resetClock(0);close()},'<small id="timerLeft">'+format(Math.ceil(left()))+'</small>').className='clearTimer'
 }
 function sessionControls(){
  heading(titles[record.i])
  const line=document.createElement('div')
  line.className='sessionLeft'
  line.innerHTML='<span id="sessionLeft">'+remain.textContent+'</span>'
  content.append(line)
  if(!finished){
   if(record.minutes<120)row('Добавить '+Math.min(5,120-record.minutes)+' мин',()=>{if(resize(Math.min(120,record.minutes+5)))close()},icon('plus'))
   row('Изменить длительность',()=>configure(record.i))
   row('К режимам',leaveToModes,'<small>Сеанс сохранится</small>'+icon('forward'))
   row('Завершить сеанс',()=>{
    remember()
    const point=resumePoint
    resumePoint=null;write('resume',null)
    close();finishClock()
    if(point)action('','Отменить завершение',()=>{resumePoint=point;resume()},'finish')
   },icon('stop')).classList.add('finishSession')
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
  control.setAttribute('aria-label',control.dataset.listen)
  control.setAttribute('aria-pressed','false')
  if(restorePlayer&&resume&&!playing&&!finished)start()
 }
 function preview(t,control){
  if(trial?.control===control){stopTrial();return}
  const resume=trial?.resume??playing
  stopTrial(false)
  if(playing)pause()
  continuity.claim()
  const inline=document.getElementById('track-'+t.file)
  const audio=new Audio(inline?'data:audio/mpeg;base64,'+inline.textContent:new URL('../studio/audio/'+t.file,document.baseURI).href)
  audio.volume=level
  trial={resume,audio,control}
  control.innerHTML=icon('pause')
  control.setAttribute('aria-label','Остановить пробу · '+t.label)
  control.setAttribute('aria-pressed','true')
  audio.onended=()=>{if(trial?.audio===audio)stopTrial()}
  audio.play().catch(()=>{
   if(trial?.audio!==audio)return
   stopTrial()
   control.innerHTML='!'
   control.setAttribute('aria-label','Не удалось загрузить. Повторить')
  })
 }
 function trackRow(t,label,fn,suffix){
  const group=document.createElement('div')
  group.className='trackRow'
  const listen=button(group,icon('play'),()=>preview(t,listen))
  listen.className='audition'
  listen.setAttribute('aria-pressed','false')
  listen.dataset.listen='Прослушать · '+label
  listen.setAttribute('aria-label',listen.dataset.listen)
  button(group,'<span>'+label+'</span>'+suffix,fn).className='trackTitle'
  content.append(group)
  return group
 }
 function init(params){
  apply()
  media.addEventListener('change',apply)
  $('#miniWindow').innerHTML=icon('mini')
  $('#miniWindow').onclick=()=>miniPlayer.open()
  $('#modeOptions').onclick=()=>open(mainIndex()===solfeggio.id?tones:mainIndex()===10?natureControls:noiseControls)
  $('#close').onclick=close
  back.onclick=pop
  dlg.oncancel=e=>{e.preventDefault();pop()}
  dlg.addEventListener('close',()=>{if(!dlg.open)stopTrial()})
  $('#again').onclick=()=>sequences.active?sequences.repeat():browse(true)
  $('#backModes').onclick=()=>sequences.active?sequences.leave():leaveToModes()
  const toggle=play.onclick
  play.onclick=()=>sequences.done?sequences.repeat():toggle()
  $('#quickTimer').onclick=()=>open(timer)
  timeline.onclick=()=>sequences.active?browse(true):open(timed()?sessionControls:timer)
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
  $('#next').onclick=()=>{
   if(timed()||sequences.active)return
   const old=snapshot(),id=mainIndex()
   firstFile=null
   if(id===0){
    focusProfile='deep'
    if(playing&&!loading&&unit?.guide&&!unit.replay&&ctx.currentTime-unit.sectionStart>=10)unit.guide.remember(unit.current,"avoid")
   }else if(id===10){
    nature.fill(0)
    const pool=elements.map((_,k)=>k)
    for(let j=0;j<3;j++){
     const k=pool.splice(Math.floor(Math.random()*pool.length),1)[0]
     nature[k]=.27+Math.random()*.44
    }
   }else if(!extended[id]){
    const takes=record.g.takes
    const index=(takes.indexOf(record.t)+1)%(id===11?9:takes.length)
    record={...record,t:takes[index]}
    if(id===11)colorIndex=index
   }
   // change() replaces the selection without resuming a paused audio context.
   change()
   if(!still)$('#next svg').animate([{rotate:'-45deg',opacity:.3},{rotate:'0deg',opacity:1}],{duration:350,easing:'ease-out'})
   action(id===10?'Новый микс':id===11?noiseName(record.t,colorIndex):id===solfeggio.id?record.t.label:'Новый вариант','Вернуть',()=>restore(old),'mix')
  }
  const id=Number(params.get('mode'))
  if(params.has('mode')&&Number.isInteger(id)&&horizonModes.includes(id))selectMode(id,false)
  else if(valid(lastMode))restore(lastMode,false)
  else show()
  restoreClock()
  ready=true
  checkpoint()
  window.addEventListener('pagehide',()=>{checkpoint();remember();saveChoice()})
 }
 return {init,sync,progress,stopTrial,leaveToModes,beforeSession,remember,returnBar,resize,duration,saveDuration,elapsed,left,icon,clearAction,
  launchGlyph,close,firstTake,failed}
})()
