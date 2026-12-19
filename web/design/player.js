'use strict'
;(()=>{
 const shelf=$('#collection'), picks=$('#picks')
 const land=$('#land'), relief=$('.relief'), params=new URLSearchParams(location.search)
 const rail=$('#modes'),hint=$('#modeHint')
 const sequence=[0,1,2,3,6,7,8,9,10,11,4,5,12,13,14,15]
 const buttons=new Map()
 let active=-1
 function switchTo(i,autoplay){
  if(i!==mainIndex()||record&&!record.direct)selectMode(i,autoplay)
  else if(autoplay&&!playing)start()
  resetIdle()
 }
 function label(el){
  hint.textContent=el.getAttribute('aria-label')
  const b=el.getBoundingClientRect(),area=rail.getBoundingClientRect()
  const pad=hint.offsetWidth/2+4
  hint.style.left=Math.max(pad,Math.min(area.width-pad,b.x+b.width/2-area.x))+'px'
  hint.classList.toggle('visible',el.dataset.index!==String(mainIndex()))
 }
 const hideLabel=()=>hint.classList.remove('visible')
 for(const i of sequence){
  const el=button(rail,emblem(i),()=>switchTo(i,true))
  el.setAttribute('aria-label',titles[i])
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
 function position(animate){
  const el=buttons.get(active)
  if(!el)return
  const center=el.offsetLeft+el.offsetWidth/2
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
   el.tabIndex=(id===i||i>=16&&id===0)?0:-1
  }
  marker.hidden=!buttons.has(i)
  position(animate)
  if(!still&&animate)$('#modeTitle').animate([{opacity:0,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:340})
 }
 rail.onscroll=hideLabel
 new ResizeObserver(()=>position(false)).observe(rail)
 let wheelSum=0,lastWheel=0,blockedUntil=0
 function wheel(e){
  if(e.ctrlKey||dlg.open||shelf.open)return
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
 for(const el of [rail,space])el.addEventListener('wheel',wheel,{passive:false})
 function sessions(){
  picks.innerHTML='<div class="sessions"></div>'
  const id=mainIndex()
  for(let i=16;i<titles.length;i++){
   const duration=i===id&&timed()&&!finished?record.minutes:lengths[i-16]
   const el=button($('.sessions'),'<span>'+titles[i]+'</span><small>'+duration+' мин</small>',()=>plan(i))
   el.dataset.index=i
   if(i===id&&timed())el.setAttribute('aria-current','true')
  }
  reveal()
 }
 function plan(i){
  const editing=timed()&&record.i===i&&!finished
  picks.innerHTML='<div class="plan"><button class="return">'+svg('chevron')+'К сценариям</button>'+
   '<h3>'+titles[i]+'</h3><label for="duration">Длительность <output for="duration"></output></label>'+
   '<input id="duration" type="range" min="1" max="120"><div class="presets"></div></div>'
  const el=$('.plan'), input=$('#duration'), presets=$('.presets')
  function minutes(n){
   input.value=n
   input.style.setProperty('--v',(n-1)*100/119+'%')
   el.querySelector('output').textContent=n+' мин'
   for(const b of presets.children)b.setAttribute('aria-pressed',Number(b.value)===n)
  }
  for(const n of [5,10,15,20,25,30,45,50,60,90])button(presets,n,()=>minutes(n)).value=n
  input.oninput=()=>minutes(+input.value)
  minutes(editing?record.minutes:lengths[i-16])
  button(el,svg('play')+(editing?'Начать заново':'Начать'),()=>{
   shelf.close()
   begin(i,+input.value)
  }).className='primary'
  if(editing)button(el,playing?'Вернуться к сеансу':'Продолжить сеанс',()=>{shelf.close();if(!playing)start()})
  $('.return').onclick=()=>{
   sessions()
   picks.querySelector('[data-index="'+i+'"]').focus()
  }
  shelf.scrollTop=0
  input.focus({preventScroll:true})
  reveal()
 }
 function reveal(){
  if(!still&&shelf.open)picks.animate([{opacity:.2,translate:'0 6px'},{opacity:1,translate:'0 0'}],{duration:270,easing:'ease-out'})
 }
 function browseSounds(){
  if(document.body.classList.contains('cinema'))document.getElementById('restore').click()
  if(dlg.open)dlg.close()
  resetIdle()
  sessions()
  shelf.showModal()
  shelf.scrollTop=0
  $('#dismiss').focus({preventScroll:true})
 }
 $('#dismiss').onclick=()=>shelf.close()
 shelf.onclose=resetIdle
 shelf.oncancel=e=>{
  if($('.plan')){e.preventDefault();$('.return').click()}
 }
 $('#allModes').onclick=browseSounds
 shelf.onclick=e=>{
  const b=shelf.getBoundingClientRect()
  if(e.target===shelf&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))shelf.close()
 }
 $('#library').onclick=()=>{
  shelf.close()
  catalog(!!record?.g.scenario)
  button(content,'← К сценариям',browseSounds)
 }
 function step(dir){
  const i=sequence.indexOf(mainIndex())
  const j=i<0?sequence[dir>0?0:sequence.length-1]:sequence[(i+dir+sequence.length)%sequence.length]
  switchTo(j,false)
  if(rail.contains(document.activeElement))buttons.get(j).focus({preventScroll:true})
 }
 $('#previousMode').onclick=()=>step(-1)
 $('#followingMode').onclick=()=>step(1)
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return
  if(dlg.open)return
  if(e.code==='KeyM'){
   e.preventDefault()
   if(!e.repeat)shelf.open?shelf.close():browseSounds()
  }
  if(shelf.open){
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
 let sky,veil,elapsed=0,tickTime=0,volumeGlow=0
 function setSky(key){
  sky=key==='original'?'original':'haze'
  if(sky==='haze'&&!veil){
   drawRelief(relief,false)
   veil=relief.querySelector('.veil')
  }
  land.dataset.sky=sky
  frame=-1
 }
 let savedSky
 try{savedSky=localStorage.getItem('sona.landscape')}catch{}
 setSky(params.get('sky')||savedSky)
 function addSettings(panel){
  const options=document.createElement('div')
  options.className='scenery'
  options.setAttribute('role','group')
  options.setAttribute('aria-label','Пейзаж')
  panel.append(options)
  for(const [key,label] of [['haze','Дымка'],['original','Гравюра']]){
   const el=button(options,label,()=>{
    setSky(key)
    for(const b of options.children)b.setAttribute('aria-pressed',el===b)
    try{localStorage.setItem('sona.landscape',key)}catch{}
    const url=new URL(location.href)
    url.searchParams.set('sky',key)
    history.replaceState(null,'',url)
   })
   el.dataset.sky=key
   el.setAttribute('aria-pressed',sky===key)
  }
  if(matchMedia('(max-width:560px)').matches){
   const gain=[level]
   slider('Громкость',gain,0,()=>setVolume(gain[0]))
  }
  panel.append(document.createElement('hr'))
 }
 window.sonaStage={direction(from,to){
  const a=sequence.indexOf(from),b=sequence.indexOf(to)
  if(a<0||b<0)return 0
  const delta=b-a
  return Math.sign(Math.abs(delta)===sequence.length-1?-delta:delta)
 },browse:browseSounds,addSettings,configure(i){
  browseSounds()
  plan(i)
 },draw(now){
  document.body.classList.toggle("reduce",still)
  syncRail(mainIndex())
  const asleep=mainIndex()===12
  if(document.body.classList.contains("lake")!==asleep)document.body.classList.toggle("lake",asleep)
  if(asleep)return
  land.style.setProperty('--pan',still?'0%':(-1.5*px)+'%')
  if(!veil||sky!=='haze')return
  const dt=Math.min(.1,(now-tickTime)*.001)
  tickTime=now
  elapsed+=dt*energy
  volumeGlow+=(f0*.6+f1*.4-volumeGlow)*(1-Math.exp(-dt*1.7))
  veil.style.opacity=still?'.8':String(.65+.11*Math.cos(elapsed*.51)+volumeGlow*.42)
  veil.style.transform=still?'none':'translateX('+(6*Math.sin(elapsed*.17)+px*4)+'%)'
 }}
 focusTime=3.51
 const preset=Number(params.get('mode'))
 if(Number.isInteger(preset)&&preset>0&&preset<16)selectMode(preset,false)
 size()
})()

// Keep this independent of the automatic listening fade and the regular
// full-screen button. Leave a pre-existing full-screen session intact.
;(()=>{
 const enter=$('#cinema'),back=$('#restore'),body=document.body
 const controls=document.querySelectorAll('header,footer,#current,#ribbon,#progress')
 let ownsScreen=false,timer
 function reveal(){
  body.classList.add('hint')
  clearTimeout(timer)
  timer=setTimeout(()=>body.classList.remove('hint'),1800)
 }
 function close(){
  if(back.hidden)return
  clearTimeout(timer)
  body.classList.remove('cinema','hint')
  back.hidden=true
  for(const el of controls)el.inert=false
  if(ownsScreen&&document.fullscreenElement)document.exitFullscreen().catch(()=>{})
  ownsScreen=false
  resetIdle()
  enter.focus({preventScroll:true})
 }
 async function open(){
  if(!back.hidden||document.querySelector('dialog[open]'))return
  body.classList.add('cinema')
  back.hidden=false
  for(const el of controls)el.inert=true
  reveal()
  if(!document.fullscreenElement&&document.fullscreenEnabled){
   try{
    await document.documentElement.requestFullscreen()
    if(back.hidden)await document.exitFullscreen()
    else ownsScreen=true
   }catch{ /* Embedded browsers can still display the full canvas. */ }
  }
 }
 enter.onclick=open
 back.onclick=close
 document.addEventListener('fullscreenchange',()=>{
  if(!document.fullscreenElement)close()
 })
 document.addEventListener('pointermove',e=>{
  if(!back.hidden&&e.clientY<100&&e.clientX>innerWidth-170)reveal()
 })
 document.addEventListener('pointerdown',e=>{
  if(!back.hidden&&e.pointerType==='touch'&&e.clientY>innerHeight*.47)reveal()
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
