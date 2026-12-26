'use strict'
;(()=>{
 const shelf=$('#collection'), picks=$('#picks')
 const params=new URLSearchParams(location.search)
 const rail=$('#modes'),hint=$('#modeHint')
 const sequence=horizonModes
 const buttons=new Map()
 let active=-1
 function switchTo(i){
  if(timed()||sequences.active)return
  if(i!==mainIndex()||record&&!record.direct){
   room.clearAction()
   selectMode(i,false)
  }
  resetIdle()
 }
 // Never move a still-visible caption to the next icon.
 let hintTimer,touchTimer
 function hideLabel(){
  clearTimeout(hintTimer)
  clearTimeout(touchTimer)
  hint.classList.remove('visible')
 }
 function label(el){
  hideLabel()
  if(el.dataset.index===String(mainIndex()))return
  const reveal=()=>{
   const b=el.getBoundingClientRect(),area=rail.getBoundingClientRect()
   hint.textContent=el.getAttribute('aria-label')
   const pad=hint.offsetWidth/2+4
   hint.style.left=Math.max(pad,Math.min(area.width-pad,b.x+b.width/2-area.x))+'px'
   hint.classList.add('visible')
  }
  if(still||Number(getComputedStyle(hint).opacity)===0)reveal()
  else hintTimer=setTimeout(reveal,105)
 }
 for(const i of sequence){
  const el=button(rail,emblem(i),()=>{if(held){held=false;return}switchTo(i)})
  let hold,held=false
  el.setAttribute('aria-label',titles[i])
  el.onpointerdown=e=>{
   held=false
   if(e.pointerType!=='mouse')hold=setTimeout(()=>{held=true;label(el)},380)
  }
  el.onpointercancel=el.onpointerup=()=>{clearTimeout(hold);if(held)touchTimer=setTimeout(hideLabel,850)}
  el.oncontextmenu=e=>e.preventDefault()
  el.dataset.index=i
  el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')label(el)})
  el.addEventListener('pointerleave',hideLabel)
  el.onfocus=()=>{if(el.matches(':focus-visible'))label(el)}
  el.onblur=hideLabel
  buttons.set(i,el)
 }
 const marker=document.createElement('i')
 marker.setAttribute('aria-hidden','true')
 rail.append(marker)
 let lastCenter
 function position(animate){
  const el=buttons.get(active)
  if(!el)return
  const center=el.offsetLeft+el.offsetWidth/2
  // Keep the selection inside the rail. Long jumps should not light up
  // every intervening mode as the pointer crosses the screen.
  const jump=animate&&Math.abs(center-lastCenter)>el.offsetWidth*2.5
  lastCenter=center
  if(jump&&!still){
   marker.getAnimations().forEach(a=>a.cancel())
   marker.style.transition='none'
   marker.animate([{opacity:0,clipPath:'inset(0 35%)'},{opacity:1,clipPath:'inset(0 0%)'}],{duration:340,easing:'ease-out'})
  }else marker.style.transition=''
  marker.style.transform='translateX('+center+'px)'
  rail.scrollTo({left:center-rail.clientWidth/2,behavior:animate&&!still?'smooth':'instant'})
 }
 function syncRail(i){
  if(i===active)return
  const animate=active!==-1
  active=i
  hideLabel()
  for(const [id,el] of buttons){
   el.setAttribute('aria-pressed',id===i)
   el.tabIndex=(id===i||!buttons.has(i)&&id===0)?0:-1
  }
  marker.hidden=!buttons.has(i)
  position(animate)
  if(!still&&animate){
   const title=$('#modeTitle')
   const running=title.getAnimations()
   const intensity=running.length ? .93 : .69
   running.forEach(a=>a.cancel())
   title.animate([{opacity:intensity,translate:'0 1.5px'},{opacity:1,translate:'0 0'}],{duration:280,easing:'ease-out'})
  }
 }
 function edges(){
  rail.classList.toggle('moreLeft',rail.scrollLeft>2)
  rail.classList.toggle('moreRight',rail.scrollLeft<rail.scrollWidth-rail.clientWidth-2)
 }
 rail.onscroll=()=>{hideLabel();edges()}
 new ResizeObserver(()=>{position(false);edges()}).observe(rail)
 let wheelSum=0,lastWheel=0,blockedUntil=0
 function wheel(e){
  if(e.ctrlKey||dlg.open||shelf.open||timed()||sequences.active||document.body.classList.contains('cinema'))return
  if(Math.abs(e.deltaX)>Math.abs(e.deltaY)&&rail.scrollWidth>rail.clientWidth&&rail.contains(e.target))return
  e.preventDefault()
  const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
  if(e.timeStamp-lastWheel>180||delta*wheelSum<0)wheelSum=0
  lastWheel=e.timeStamp
  if(lastWheel<blockedUntil)return
  wheelSum+=delta*(e.deltaMode===0?1:40)
  if(Math.abs(wheelSum)<42)return
  step(Math.sign(wheelSum))
  blockedUntil=lastWheel+270
  wheelSum=0
 }
 rail.addEventListener('wheel',wheel,{passive:false})
 const back=shelf.querySelector('.return')
 sequences.init(sessions)
 function sessions(){
  $('#sequences').hidden=false
  $('#collectionTitle').textContent='Сценарии'
  back.hidden=true
  back.onclick=null
  picks.replaceChildren()
  room.returnBar(picks)
  const list=document.createElement('div')
  list.className='sessions'
  picks.append(list)
  for(const section of scenarioSections){
   const {name,art,ids,key}=section
   const group=document.createElement('section')
   group.innerHTML='<a class="groupArt '+key+'Link" href="../design/?menu='+key+'" aria-label="Все анимации — '+name+'">'+
    '<div class="cover">'+art+'</div><h3>'+name+svg('chevron')+'</h3></a>'
   const link=group.firstElementChild,cover=link.firstElementChild
   link.onclick=e=>{
    if(e.ctrlKey||e.metaKey)return
    e.preventDefault()
    scoreGallery(section)
    picks.querySelector('button').focus({preventScroll:true})
   }
   let swap,currentCanvas
   function retirePreview(){
    const old=currentCanvas
    currentCanvas=null
    if(!old)return
    old.classList.remove('currentPreview')
    if(still)old.remove()
    else setTimeout(()=>old.remove(),320)
   }
   const restore=()=>{
    clearTimeout(swap)
    retirePreview()
    cover.classList.remove('preview')
   }
   group.onpointerleave=restore
   group.onfocusout=e=>{if(!group.contains(e.relatedTarget))restore()}
   link.onfocus=link.onpointerenter=restore
   for(const i of ids){
    const current=i===mainIndex()&&timed()&&!finished
    const el=button(group,'<span>'+titles[i]+'</span><small>'+(current?format(Math.ceil(room.left())):i===18?sequences.focusSummary():room.duration(i)+' мин')+'</small>'+svg('chevron'),()=>plan(i))
    el.dataset.index=i
    if(current)el.setAttribute('aria-current','true')
    const preview=()=>{
     clearTimeout(swap)
     if(currentCanvas?.dataset.previewIndex===String(i))return
     swap=setTimeout(()=>{
      if(!cover.isConnected||!shelf.open)return
      cover.insertAdjacentHTML('beforeend',scoreCanvas)
      const incoming=cover.lastElementChild
      incoming.dataset.previewIndex=i
      // Paint the incoming canvas before fading the outgoing one.
      previewScore(i,incoming)
      retirePreview()
      currentCanvas=incoming
      incoming.classList.add('currentPreview')
      cover.classList.add('preview')
     },135)
    }
    el.onpointerenter=e=>{if(e.pointerType==='mouse')preview()}
    el.onpointerleave=()=>clearTimeout(swap)
    el.onfocus=()=>{if(el.matches(':focus-visible'))preview()}
   }
   list.append(group)
  }
  reveal()
 }
 function focusRow(){
  const row=picks.querySelector('[aria-current]')||picks.querySelector('.sessions button')
  row?.focus({preventScroll:!timed()})
 }
 // Follow the visible columns on desktop and the single list on narrow screens.
 picks.addEventListener('keydown',e=>{
  if(!e.target.matches('.sessions button')||!e.key.startsWith('Arrow'))return
  e.preventDefault()
  const row=e.target
  const direction=e.key==='ArrowDown'||e.key==='ArrowRight'?1:-1
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){
   const rows=Array.from(picks.querySelectorAll('.sessions button'))
   rows[rows.indexOf(row)+direction]?.focus()
  }else{
   const group=row.parentElement
   const column=direction>0?group.nextElementSibling:group.previousElementSibling
   if(!column)return
   const index=Array.from(group.querySelectorAll('button')).indexOf(row)
   const next=column.querySelectorAll('button')
   next[Math.min(index,next.length-1)].focus()
  }
 })
 const scoreCanvas='<canvas class="sceneArt" width="480" height="200" aria-hidden="true"></canvas>'
 // A direct link for comparing all the scores in one section without starting audio.
 function scoreGallery(section){
  $('#collectionTitle').textContent=section.name
  $('#sequences').hidden=true
  back.hidden=false
  back.onclick=()=>{sessions();picks.querySelector('.'+section.key+'Link')?.focus()}
  picks.innerHTML='<div class="scoreGallery '+section.key+'Gallery"></div>'
  const gallery=picks.firstElementChild
  for(const i of section.ids){
   const item=button(gallery,scoreCanvas+'<span>'+titles[i]+'</span>',()=>plan(i,()=>scoreGallery(section)))
   item.dataset.index=i
   previewScore(i,item.querySelector('canvas'))
  }
  shelf.scrollTop=0
  reveal()
 }
 // The miniature uses the selected score on its own timeline. No audio
 // context is needed to browse and closing the plan stops its frame loop.
 function previewScore(i,canvas){
  const pen=canvas.getContext('2d')
  const draw=scenarioIllustrations(pen,true)[i]
  const start=performance.now()
  let units=0
  function paint(now){
   if(!shelf.open||!canvas.isConnected)return
   // Match the fitted 12:5 image to device pixels so fine lines survive
   // downsampling even when several canvases share a phone screen.
   const fit=Math.min(canvas.clientWidth/12,canvas.clientHeight/5)
   const next=Math.max(1,Math.round(fit*Math.min(2,devicePixelRatio)))
   if(next!==units){
    units=next
    canvas.width=12*units
    canvas.height=5*units
    // The feather and rising bubbles need more space above the horizon.
    const raised=i===28||i===25
    const origin=raised?.59:i===27?.533:.5
    const scale=canvas.height*(raised?.368:.423)
    pen.setTransform(scale,0,0,scale,canvas.width/2,canvas.height*origin)
    pen.fillStyle=pen.strokeStyle='#fff'
    pen.lineCap='round'
   }
   pen.clearRect(-4,-2,8,4)
   pen.save()
   draw(2+(now-start)/1000)
   pen.restore()
   if(!still)requestAnimationFrame(paint)
  }
  paint(start)
 }
 function plan(i,returnTo=sessions){
  if(i===18&&!(timed()&&record.i===18&&!finished)){
   sequences.focusPlan(returnTo)
   previewScore(i,picks.querySelector('canvas.sceneArt'))
   reveal()
   return
  }
  const editing=timed()&&record.i===i&&!finished
  $('#collectionTitle').textContent=editing?'Текущий сеанс':'Сценарии'
  $('#sequences').hidden=true
  back.hidden=false
  const type=stageOf(i)
  const desc={work:'Плавный вход в работу и тихое завершение',sleep:'К концу сеанса звук станет тише',rest:'Мягкое начало и постепенное затихание',rise:'Громкость постепенно нарастает'}
  picks.innerHTML='<div class="plan"><div class="planIntro">'+scoreCanvas+
   '<h3 id="planTitle">'+titles[i]+'</h3><p>'+desc[type]+'</p></div><div class="planControls">'+
   '<div class="durationTop"><label id="durationLabel" for="minuteEntry">Длительность</label>'+
   '<label class="minuteBox"><input id="minuteEntry" type="number" min="1" max="120" inputmode="numeric" aria-labelledby="durationLabel"> мин</label></div>'+
   '<input id="duration" type="range" min="1" max="120" aria-labelledby="planTitle durationLabel">'+
   '<div class="presets"></div><div class="expected" role="status"></div></div></div>'
  previewScore(i,picks.querySelector('canvas.sceneArt'))
  const el=$('.planControls'),input=$('#duration'),presets=$('.presets'),entry=$('#minuteEntry')
  const initial=editing?record.minutes:room.duration(i)
  const play=button(el,'',()=>{
   const n=+input.value
   if(editing&&finished){
    room.saveDuration(i,n);begin(i,n)
   }else if(editing&&n!==initial){
    if(!room.resize(n)){expected.textContent=loading?'Звук ещё загружается':'Выберите время больше уже прошедшего';return}
   }else if(editing){
    if(!playing)start()
   }else{
    room.saveDuration(i,n)
    begin(i,n)
   }
   shelf.close()
  })
  play.className='primary'
  const expected=$('.expected')
  function minutes(n,typing=false){
   n=Math.min(120,Math.max(1,Math.round(n)||1))
   input.value=n
   if(!typing)entry.value=n
   input.style.setProperty('--v',(n-1)*100/119+'%')
   input.setAttribute('aria-valuetext',n+' мин')
   for(const b of presets.children)b.setAttribute('aria-pressed',Number(b.value)===n)
   const changing=editing&&n!==initial
   const remain=n*60-room.elapsed()
   expected.textContent=changing?(remain<7?'Выберите время больше уже прошедшего':'Останется '+format(Math.ceil(remain))):''
   play.disabled=changing&&remain<7
   play.innerHTML=changing?'Применить':editing?(playing?'Вернуться к сеансу':svg('play')+'Продолжить'):svg('play')+'Начать · '+n+' мин'
  }
  const sets={work:[5,15,25,50,90],rest:[5,10,15,20,30],sleep:[10,15,20,25,30],rise:[5,10,15,20,30]}
  for(const n of sets[type]){
   const preset=button(presets,n,()=>minutes(n))
   preset.value=n
   preset.setAttribute('aria-label',n+' мин')
  }
  input.oninput=()=>minutes(+input.value)
  let originalValue
  entry.onfocus=()=>{originalValue=input.value;entry.select()}
  entry.oninput=()=>{if(entry.value)minutes(+entry.value,true)}
  entry.onblur=()=>minutes(entry.value?+entry.value:+originalValue)
  entry.onkeydown=e=>{if(e.key==='Enter'){entry.blur();play.focus()}}
  minutes(initial)
  if(editing)button(el,'Начать заново',()=>{
   shelf.close();room.saveDuration(i,+input.value);begin(i,+input.value)
  })
  back.onclick=()=>{
   returnTo()
   picks.querySelector('[data-index="'+i+'"]')?.focus()
  }
  shelf.scrollTop=0
  input.focus({preventScroll:true})
  reveal()
 }
 function reveal(){
  if(still||!shelf.open)return
  picks.getAnimations().forEach(a=>a.cancel())
  picks.animate([{opacity:0,translate:'0 6px'},{opacity:1,translate:'0 0'}],{duration:260,easing:'ease-out'})
 }
 function browseSounds(){
  if(document.body.classList.contains('cinema'))document.getElementById('restore').click()
  if(dlg.open)room.close()
  resetIdle()
  if(sequences.active){
   if(!shelf.open)shelf.showModal()
   sequences.status()
   return
  }
  sessions()
  shelf.showModal()
  shelf.scrollTop=0
  focusRow()
 }
 $('#dismiss').onclick=()=>shelf.close()
 shelf.onclose=()=>{
  if(!shelf.open&&!dlg.open&&!document.body.classList.contains('cinema'))$('#allModes').focus({preventScroll:true})
  resetIdle()
 }
 shelf.oncancel=e=>{
  if(!back.hidden){e.preventDefault();back.click()}
 }
 $('#allModes').onclick=browseSounds
 shelf.onclick=e=>{
  const b=shelf.getBoundingClientRect()
  if(e.target===shelf&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))shelf.close()
 }
 function step(dir){
  if(timed()||sequences.active||document.body.classList.contains('cinema'))return
  const i=sequence.indexOf(mainIndex())
  const j=i<0?sequence[dir>0?0:sequence.length-1]:sequence[(i+dir+sequence.length)%sequence.length]
  switchTo(j)
  if(rail.contains(document.activeElement))buttons.get(j).focus({preventScroll:true})
 }
 $('#previousMode').onclick=()=>step(-1)
 $('#followingMode').onclick=()=>step(1)
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return
  if(dlg.open)return
  if(e.code==='KeyP'&&!shelf.open&&!e.repeat){e.preventDefault();miniPlayer.open();return}
  if(e.code==='KeyM'){
   e.preventDefault()
   if(!e.repeat)shelf.open?shelf.close():browseSounds()
  }
  if(shelf.open){
   if(e.key==='Escape'&&!back.hidden){
    e.preventDefault()
    if(!e.repeat)back.click()
   }
   if(e.code==='Space')e.stopPropagation()
   return
  }
  if(e.target.matches('input,textarea,select'))return
  if(rail.contains(e.target)&&e.code==='Space'){
   e.preventDefault();e.stopPropagation()
   if(!e.repeat)$('#play').click()
   return
  }
  if(!e.repeat&&['ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();step(e.key==='ArrowLeft'?-1:1)
  }
 },true)
 let origin
 space.onpointerdown=e=>{
  if(e.isPrimary){origin=[e.clientX,e.clientY];space.setPointerCapture(e.pointerId)}
 }
 space.onpointerup=e=>{
  if(!origin||!e.isPrimary)return
  const delta=origin[0]-e.clientX
  if(Math.abs(delta)>Math.max(52,Math.abs(e.clientY-origin[1])*1.3))step(Math.sign(delta))
  origin=null
 }
 space.onpointercancel=()=>origin=null
 window.sonaStage={...room,continuity,sequences,browse:browseSounds,openInitialMenu,configure(i){
  browseSounds()
  plan(i)
 },draw(){
  document.body.classList.toggle("reduce",still)
  syncRail(mainIndex())
  const asleep=mainIndex()===12
  if(document.body.classList.contains("lake")!==asleep)document.body.classList.toggle("lake",asleep)
 }}
 focusTime=3.51
 room.init(params)
 syncRail(mainIndex())
 size()
 function openInitialMenu(){
  const scenario=Number(params.get('scenario'))
  if(scenePreview&&sceneBanks[scenario]&&!playing)return configure(scenario)
  const menu=params.get('menu')
  if(!menu||shelf.open||dlg.open)return
  const gallery=scenarioSections.find(group=>group.key===menu)
  if(menu==='focus-timer'&&!sequences.active){browseSounds();plan(18);return}
  if(menu!=='scenarios'&&menu!=='sequences'&&!gallery)return
  browseSounds()
  if(sequences.active)return
  if(menu==='sequences')$('#sequences').click()
  else if(gallery)scoreGallery(gallery)
 }
})()

// Keep this independent of the automatic listening fade and the regular
// full-screen button. Leave a pre-existing full-screen session intact.
;(()=>{
 const enter=$('#cinema'),back=$('#restore'),body=document.body
 const controls=document.querySelectorAll('header,footer,#current,#ribbon,#quickTimer,#progress,#afterSession,#problem')
 let timer,lastMove=0
 function reveal(){
  body.classList.add('hint')
  clearTimeout(timer)
  timer=setTimeout(()=>{body.classList.remove('hint');$('#exitHint').hidden=true},1900)
 }
 function close(){
  if(back.hidden)return
  clearTimeout(timer)
  body.classList.remove('cinema','hint')
  back.hidden=true
  for(const el of controls)el.inert=false
  $('#exitHint').hidden=true
  resetIdle()
  enter.focus({preventScroll:true})
 }
 function open(){
  if(!back.hidden||document.querySelector('dialog[open]'))return
  body.classList.add('cinema')
  back.hidden=false
  for(const el of controls)el.inert=true
  reveal()
  $('#exitHint').hidden=false
 }
 enter.onclick=open
 back.onclick=close
 document.addEventListener('pointermove',e=>{
  if(back.hidden)return
  const now=performance.now()
  if(now-lastMove>800||e.clientY<100&&e.clientX>innerWidth-170)reveal()
  lastMove=now
 })
 document.addEventListener('pointerdown',e=>{
  if(!back.hidden&&e.pointerType==='touch')reveal()
 })
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||document.querySelector('dialog[open]'))return
  if(e.code==='KeyH'||(!back.hidden&&e.key==='Escape')){
   e.preventDefault()
   if(back.hidden)open()
   else close()
  }
 },true)
})()
