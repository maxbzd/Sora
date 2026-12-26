'use strict'
// Steps reference the existing modes. Only the active step owns an audio deadline.
const sequences=(()=>{
 const presets=[
  {name:'Рабочий день',steps:[[2,50],[6,10],[0,25],[7,5]]},
  {name:'Учёба',steps:[[3,25],[10,5],[3,25]]},
  {name:'Перезагрузка',steps:[[13,10],[7,10],[6,5]]},
  {name:'Перед сном',steps:[[14,15],[12,45]]}
 ]
 const modes=horizonModes
 const valid=plan=>typeof plan?.name==='string'&&plan.name.length<=40&&Array.isArray(plan.steps)&&
  plan.steps.length>=2&&plan.steps.length<=16&&plan.steps.every(step=>Array.isArray(step)&&
   modes.includes(step[0])&&Number.isInteger(step[1])&&step[1]>=1&&step[1]<=240)
 // Focus runs alternate a real scenario recording with the Relax soundscape.
 // Validate this separately so user playlists cannot inject arbitrary scenarios.
 const validRun=plan=>!plan?.focus?valid(plan):plan.focus===true&&plan.name===titles[18]&&
  Array.isArray(plan.steps)&&plan.steps.length<=15&&plan.steps.length%2===1&&
  plan.steps.every((s,j)=>Array.isArray(s)&&s[0]===(j%2?6:18)&&Number.isInteger(s[1])&&
   s[1]>=1&&s[1]<=(j%2?60:120)&&s[1]===plan.steps[j%2][1])
 const total=plan=>plan.steps.reduce((sum,step)=>sum+step[1],0)
 const duration=n=>n<60?n+' мин':Math.floor(n/60)+' ч'+(n%60?' '+n%60+' мин':'')
 let saved=[]
 try{
  const list=JSON.parse(localStorage.getItem('sona.sequences'))
  if(Array.isArray(list))saved=list.filter(valid)
 }catch{}
 const shelf=$('#collection'),picks=$('#picks'),back=shelf.querySelector('.return')
 const link=$('#sequences'),heading=$('#collectionTitle')
 let run=null,index=0,done=false,home
 const cycle=()=>Math.floor(index/2)+1
 const cycleCount=()=>Math.ceil(run.steps.length/2)
 const phaseName=()=>index%2?'Перерыв':'Фокус'
 const cycleLabel=()=>'Цикл '+cycle()+' из '+cycleCount()
 const hasNext=()=>!!run&&!done&&index+1<run.steps.length
 // One stage ahead, on the audio clock. A paused tab cannot use up the
 // preparation window. The active graph owns both cue and pending request.
 function planAhead(u){
  if(!run?.focus||!hasNext())return
  const next=run.steps[index+1],id=next[0]
  const cue=ctx.createConstantSource()
  cue.offset.value=0
  cue.connect(u.bus)
  cue.start()
  cue.stop(Math.max(ctx.currentTime+.05,deadline-30))
  u.sources.push(cue)
  cue.onended=async()=>{
   cue.disconnect()
   u.sources=u.sources.filter(s=>s!==cue)
   if(u.dead||u.serial!==revision||run?.steps[index+1]!==next)return
   try{
    const data=id===18?await prepareSession({i:id,t:groups[id].takes[0]}):
     await prepareLandscape(extended[id],u.startup.signal,null,true)
    if(!u.dead&&u.serial===revision)u.upcoming={step:next,data}
   }catch{
    // A failed speculative load must never interrupt playback. The regular
    // startup path retries on demand when the user actually reaches the step.
   }
  }
 }
 function takePrepared(u){
  if(!u?.upcoming||u.upcoming.step!==run?.steps[index])return
  const data=u.upcoming.data
  u.upcoming=null
  return data
 }
 // Align the live track with the interval strip shown in the setup dialog.
 function markIntervals(){
  const track=$('#progress .track')
  track.querySelectorAll('.breakSpan').forEach(el=>el.remove())
  if(!run?.focus)return
  const minutes=total(run)
  let at=0
  run.steps.forEach(([id,n],j)=>{
   if(id===6){
    const span=text(track,'span','')
    span.className='breakSpan'
    span.style.left=100*at/minutes+'%'
    span.style.width=100*n/minutes+'%'
    span.classList.toggle('currentBreak',index===j)
   }
   at+=n
  })
 }
 function playStep(seconds,autoplay=true){
  markIntervals()
  const [id,n]=run.steps[index]
  if(id===18){
   const g=groups[id],offset=seconds?n*60-seconds:0
   record={g,i:id,t:g.takes[0],interval:true,minutes:n,offset}
   finished=false
   resetClock(n,true,offset)
   change()
  }else{
   resetClock((seconds||n*60)/60,true)
   selectMode(id,false)
  }
  if(autoplay&&!playing)start()
  if(shelf.open)status()
 }
 function launch(plan){
  if(!validRun(plan))return
  shelf.close()
  if(timed())room.leaveToModes()
  room.beforeSession(-1)
  run=structuredClone(plan);index=0;done=false
  playStep()
 }
 function advance(){
  if(!run||done)return
  if(hasNext()){
   index++
   playStep(null,playing)
  }else{
   if(playing)pause()
   done=true
   resetClock(0)
   show()
   if(shelf.open)status()
   if(document.body.classList.contains('cinema'))$('#restore').click()
  }
 }
 function leave(){
  if(!run)return
  if(playing)pause()
  run=null;done=false
  markIntervals()
  shelf.close()
  resetClock(0)
  room.leaveToModes()
 }
 function repeat(){
  shelf.close()
  index=0;done=false;playStep()
 }
 function snapshot(){
  return run&&!done?{plan:run,index}:null
 }
 function restore(data,seconds){
  if(!validRun(data?.plan)||!Number.isInteger(data.index)||!data.plan.steps[data.index]||
     seconds<=0||seconds>data.plan.steps[data.index][1]*60)return false
  run=data.plan;index=data.index
  playStep(seconds,false)
  return true
 }
 function progress(left){
  const time=format(Math.ceil(left-1e-7))
  const next=hasNext()?titles[run.steps[index+1][0]]:''
  const phase=run.focus
   ? cycleLabel()+(hasNext()?' · Далее — '+(index%2?'фокус':'перерыв'):' · Последний интервал')
   : 'Этап '+(index+1)+' из '+run.steps.length+(next?' · Далее — '+next:'')
  const remaining=left+run.steps.slice(index+1).reduce((s,step)=>s+60*step[1],0)
  const clock=done?(run.focus?'Все циклы завершены':'Последовательность завершена'):(playing?'':'Пауза · ')+time
  const bar=$('#progress')
  if($('#remain').textContent!==clock)$('#remain').textContent=clock
  if($('.stages').textContent!==phase)$('.stages').textContent=phase
  bar.setAttribute('aria-label',run.name+' · '+clock+(done?'':' · '+phase))
  bar.style.setProperty('--position',Math.max(0,100*(1-remaining/(60*total(run))))+'%')
  const live=$('#stepTime')
  if(live)live.textContent=time
 }
 function page(title,previous){
  heading.textContent=title
  link.hidden=true
  back.hidden=!previous
  back.onclick=previous
  picks.replaceChildren()
  const root=document.createElement('div')
  root.className='sequencePage'
  picks.append(root)
  shelf.scrollTop=0
  if(!still)root.animate([{opacity:0,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:220})
  return root
 }
 function text(parent,tag,label){
  const el=document.createElement(tag)
  el.textContent=label
  parent.append(el)
  return el
 }
 function control(parent,label,icon,action){
  const b=button(parent,icon,action)
  b.setAttribute('aria-label',label)
  return b
 }
 function list(){
  const root=page('Последовательности',()=>{home();link.focus()})
  text(root,'p','Режимы сменяют друг друга автоматически.')
  const grid=text(root,'div','')
  grid.className='sequenceGrid'
  for(const plan of [...presets,...saved]){
   const b=button(grid,'',()=>edit(structuredClone(plan),plan))
   const path=text(b,'span','')
   path.className='sequencePath'
   path.innerHTML=plan.steps.slice(0,4).map(([i])=>emblem(i)).join('<i></i>')
   if(plan.steps.length>4)text(path,'small','+'+(plan.steps.length-4))
   text(b,'strong',plan.name)
   text(b,'small',duration(total(plan)))
  }
  const create=button(root,room.icon('plus')+'Своя последовательность',()=>edit({name:'',steps:[[0,25],[6,5]]}))
  create.className='makeSequence'
  grid.querySelector('button').focus({preventScroll:true})
 }
 function store(list){
  try{
   localStorage.setItem('sona.sequences',JSON.stringify(list))
   saved=list
   return true
  }catch{
   $('.sequencePage p').textContent='Браузер не разрешил сохранение. Проверьте доступ к данным сайта.'
   return false
  }
 }
 function choose(plan,origin,j){
  const root=page('Выберите режим',()=>edit(plan,origin,j))
  const grid=text(root,'div','')
  grid.className='sequencePicker'
  for(const i of modes){
   const current=plan.steps[j][0]===i
   const b=button(grid,emblem(i)+titles[i]+(current?room.icon('check'):''),()=>{
    plan.steps[j][0]=i;edit(plan,origin,j)
   })
   b.setAttribute('aria-pressed',current)
  }
  grid.querySelector('[aria-pressed=true]').focus({preventScroll:true})
 }
 function edit(plan,origin,focus=0){
  const root=page('Этапы',list)
  root.classList.add('sequenceEditor')
  const own=saved.includes(origin)
  const name=text(root,'input','')
  name.type='text';name.maxLength=40;name.value=plan.name
  name.placeholder='Название последовательности'
  name.setAttribute('aria-label','Название последовательности')
  name.oninput=()=>plan.name=name.value
  const info=text(root,'p','')
  info.setAttribute('role','status')
  const rows=text(root,'div','')
  rows.className='sequenceRows'
  const add=button(root,room.icon('plus')+'Добавить этап',()=>{
   plan.steps.push([plan.steps.at(-1)[0]===6?0:6,10])
   draw(plan.steps.length-1)
  })
  add.className='addStep'
  const footer=text(root,'div','')
  footer.className='sequenceActions'
  if(own){
   const remove=control(footer,'Удалить последовательность','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7"/></svg>',()=>{
    if(remove.dataset.confirm){
     if(store(saved.filter(v=>v!==origin)))list()
     return
    }
    remove.dataset.confirm='yes';remove.textContent='Удалить?'
    remove.onblur=()=>{delete remove.dataset.confirm;remove.innerHTML=trash}
   })
   const trash=remove.innerHTML
  }
  const save=button(footer,own?'Сохранить':'Сохранить копию',()=>{
   const item={name:plan.name.trim()||'Моя последовательность',steps:plan.steps}
   if(!own&&origin&&item.name===origin.name)item.name+=' · Моя'
   if(valid(item)&&store(own?saved.map(v=>v===origin?item:v):[...saved,item])){
    list()
    const i=saved.indexOf(item)+presets.length
    $('.sequenceGrid').children[i].focus()
   }
  })
  if(!origin)save.textContent='Сохранить'
  const start=button(footer,'',()=>launch({...plan,name:plan.name.trim()||'Моя последовательность'}))
  start.className='primary'
  function update(){
   const ok=valid(plan)
   info.textContent=ok?'Всего '+duration(total(plan))+' · '+plan.steps.length+' '+(plan.steps.length<5?'этапа':'этапов'):'Укажите от 1 до 240 минут на каждый этап'
   start.disabled=save.disabled=!ok
   start.innerHTML=svg('play')+'Начать'+(ok?' · '+duration(total(plan)):'')
  }
  function draw(target){
   rows.replaceChildren()
   plan.steps.forEach((step,j)=>{
    const row=text(rows,'div','')
    const pick=button(row,emblem(step[0])+'<span>'+titles[step[0]]+'</span>'+svg('chevron'),()=>choose(plan,origin,j))
    pick.className='pickStep'
    const field=text(row,'label','')
    const input=text(field,'input','')
    input.type='number';input.min='1';input.max='240';input.required=true;input.inputMode='numeric'
    input.setAttribute('aria-label','Минуты, этап '+(j+1))
    input.value=step[1]||''
    input.onfocus=()=>input.select()
    input.oninput=()=>{step[1]=input.valueAsNumber;update()}
    field.append('мин')
    for(const delta of [-1,1]){
     const k=j+delta
     const arrow=control(row,delta<0?'Переместить выше':'Переместить ниже',svg('chevron'),()=>{
      plan.steps.splice(k,0,...plan.steps.splice(j,1));draw(k)
     })
     arrow.className=delta<0?'stepUp':'stepDown'
     arrow.disabled=!plan.steps[k]
    }
    control(row,'Убрать этап',svg('close'),()=>{
     plan.steps.splice(j,1);draw(Math.min(j,plan.steps.length-1))
    }).disabled=plan.steps.length===2
   })
   add.hidden=plan.steps.length>=16
   update()
   if(target!=null)rows.children[target].firstElementChild.focus()
  }
  draw(focus)
 }
 function focusSettings(){
  const limits=[120,60,8],defaults=[room.duration(18),5,4]
  let saved
  try{saved=JSON.parse(localStorage.getItem('sona.focusIntervals'))}catch{}
  const initial=defaults.map((n,k)=>{
   const v=saved?.[k]
   return Number.isInteger(v)&&v>=1&&v<=limits[k]?v:n
  })
  return {limits,initial}
 }
 function focusSummary(){
  const {initial:[work,,count]}=focusSettings()
  return count+' × '+work+' мин'
 }
 function focusPlan(returnTo){
  heading.textContent='Сценарии'
  link.hidden=true
  back.hidden=false
  back.onclick=()=>{returnTo();picks.querySelector('[data-index="18"]')?.focus()}
  picks.innerHTML=`<div class="plan focusPlan">
   <div class="planIntro"><canvas class="sceneArt" width="480" height="200" aria-hidden="true"></canvas>
    <h3>Таймер фокуса</h3><p>Между рабочими интервалами звучит «Покой»</p></div>
   <div class="planControls">
    <div class="cycleFields"></div>
    <div class="cycleStrip" aria-hidden="true"></div>
    <div class="cycleSummary" role="status"></div>
   </div></div>`
  const fields=$('.cycleFields'),strip=$('.cycleStrip'),summary=$('.cycleSummary')
  const {limits,initial}=focusSettings()
  const controls=['Работа','Перерыв','Циклы'].map((label,k)=>{
   const row=text(fields,'div','')
   const input=document.createElement('input')
   const title=text(row,'label',label)
   input.id=title.htmlFor=['workTime','breakTime','cycleCount'][k]
   input.type='number';input.min=1;input.max=limits[k];input.required=true
   input.inputMode='numeric'
   input.value=initial[k]
   const minus=control(row,label+' · уменьшить','−',()=>{input.stepDown();refresh()})
   const box=text(row,'span','')
   box.append(input)
   if(k<2){box.append(' мин');input.setAttribute('aria-label',label+', мин')}
   const plus=control(row,label+' · увеличить','+',()=>{input.stepUp();refresh()})
   input.oninput=refresh
   input.onfocus=()=>input.select()
   return {input,minus,plus,row}
  })
  const launchButton=button($('.planControls'),svg('play')+'Начать',()=>{
   const [work,rest,count]=values()
   if(launchButton.disabled)return
   try{localStorage.setItem('sona.focusIntervals',JSON.stringify(values()))}catch{}
   room.saveDuration(18,work)
   const steps=Array.from({length:2*count-1},(_,j)=>j%2?[6,rest]:[18,work])
   launch({name:titles[18],steps,focus:true})
  })
  launchButton.className='primary'
  function values(){
   const values=controls.map(c=>c.input.valueAsNumber)
   if(values[2]===1&&!(values[1]>=1&&values[1]<=60&&Number.isInteger(values[1])))values[1]=initial[1]
   return values
  }
  function refresh(){
   const [work,rest,count]=values()
   let error=''
   controls.forEach(({input,minus,plus,row},k)=>{
    const off=k===1&&count===1
    row.classList.toggle('disabled',off)
    input.disabled=off
    minus.disabled=off||input.valueAsNumber<=1
    plus.disabled=off||input.valueAsNumber>=limits[k]
    if(!input.validity.valid)error='Введите целое число от 1 до '+limits[k]
   })
   launchButton.disabled=!!error
   strip.replaceChildren()
   if(error){summary.textContent=error;return}
   for(let j=0;j<count;j++){
    if(j)text(strip,'i','').style.flexGrow=rest
    text(strip,'b','').style.flexGrow=work
   }
   const sum=count*work+(count>1?(count-1)*rest:0)
   summary.textContent=count===1?'Один интервал · '+duration(work):'Всего '+duration(sum)+' · В фокусе '+duration(work*count)
   $('.focusPlan p').textContent=count===1?'После интервала звук плавно затихнет':'Между рабочими интервалами звучит «Покой»'
  }
  refresh()
  shelf.scrollTop=0
  launchButton.focus({preventScroll:true})
 }
 function status(){
  const root=page(run.focus?'Таймер фокуса':'Последовательность')
  text(root,'h3',run.focus?(done?'Все циклы завершены':phaseName()+' · '+cycleLabel()):run.name)
  text(root,'p',run.focus?'Всего '+duration(total(run)):done?'Все этапы завершены':'Этап '+(index+1)+' из '+run.steps.length+' · '+duration(total(run)))
  const rows=text(root,'div','')
  rows.className='sequenceHistory'
  run.steps.forEach(([i,n],j)=>{
   const row=text(rows,'div','')
   row.innerHTML=run.focus?emblem(i===18?0:6)+(j%2?'Перерыв':'Фокус · '+(1+j/2)):emblem(i)+titles[i]
   const stamp=text(row,'small',duration(n))
   if(done||j<index)stamp.innerHTML=room.icon('check')
   else if(j===index){row.className='now';stamp.id='stepTime';stamp.textContent=format(Math.ceil(room.left()))}
  })
  const actions=text(root,'div','')
  actions.className='sequenceActions'
  button(actions,done?'К режимам':'Завершить',leave)
  if(done)button(actions,'Повторить',repeat).className='primary'
  else if(hasNext())button(actions,run.focus?(index%2?'К работе':'К перерыву'):'Следующий этап',()=>{shelf.close();advance()}).className='primary'
  else button(actions,'К плееру',()=>shelf.close()).className='primary'
  $('#dismiss').focus({preventScroll:true})
  root.querySelector('.now')?.scrollIntoView({block:'nearest'})
 }
 link.onclick=list
 return {planAhead,takePrepared,focusPlan,focusSummary,get focus(){return !!run?.focus},phaseName,get active(){return !!run},get done(){return done},hasNext,advance,progress,status,leave,repeat,snapshot,restore,
  init(fn){home=fn}}
})()
