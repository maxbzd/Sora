'use strict'
;(()=>{
 const body=document.body, surface=$('#surface'), scenery=$('#set')
 const themes=['Пульт','Горизонт','Азбука','Зенит','Кадр']
 const notes=['Клавиши, индикаторы уровня и ручка громкости','Шесть горных пейзажей. Смена фона ↑ и ↓','Все 16 режимов в одном наборе символов','Пять знаков на дуге вокруг анимации','Лента с живым просмотром соседних сцен']
 const primary=[0,1,6,12,10]
 const glyph=emblem
 const arrow=dir=>'<svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path transform="translate('+(dir<0?32:0)+' 0) scale('+dir+' 1)" d="M2 12H30M20 3L30 12 20 21"/></svg>'
 const key=(i,slot)=>'<button class="key" style="--slot:'+slot+'" data-mode="'+i+'" aria-label="'+titles[i]+'" title="'+titles[i]+'">'+glyph(i)+'<span>'+titles[i]+'</span></button>'
 const nameplate='<button class="nameplate" data-browse><span></span>'+svg('chevron')+'</button>'
 const side=dir=>'<button class="side" data-dir="'+dir+'">'+arrow(dir)+'<span></span></button>'
 let layout=4, lastId=-1, drag=null
 function neighbor(dir){return (mainIndex()%16+16+dir)%16}
 function chooseMode(i){
  if(mainIndex()!==i||record&&!record.direct){
   if(!still){
    const el=surface.querySelector('[data-mode="'+i+'"] .glyph')
    if(el&&(layout===3||layout===4)){
     const rect=el.getBoundingClientRect()
     const token=document.createElement('div')
     token.innerHTML=glyph(i);token.className='transfer'
     token.style.cssText='left:'+rect.left+'px;top:'+rect.top+'px;width:'+rect.width+'px;height:'+rect.height+'px'
     surface.append(token)
     const dx=cx-rect.left-rect.width/2,dy=cy-rect.top-rect.height/2
     const animation=token.animate([{opacity:.92},{transform:'translate('+dx+'px,'+dy+'px) scale(3)',opacity:0}],{duration:580,easing:'cubic-bezier(.22,.7,.22,1)'})
     animation.onfinish=()=>token.remove()
    }
    if(layout===5||layout===2){
     const dir=neighbor(1)===i?1:-1
     canvas.animate([{translate:(dir*5)+'% 0',opacity:.3},{translate:'0 0',opacity:1}],{duration:440,easing:'ease-out'})
    }
   }
   selectMode(i,false)
  }
  resetIdle()
 }
 function refresh(){
  const id=mainIndex()
  body.classList.toggle('running',playing&&!loading)
  body.classList.toggle('busy',!!loading&&playing)
  body.style.setProperty('--turn',(level*280-140)+'deg')
  const dial=$('#dial')
  if(dial)dial.setAttribute('aria-valuenow',Math.round(level*100))
  if(lastId===id)return
  lastId=id
  const text=titles[id]
  $$('.nameplate span').forEach(el=>el.textContent=text)
  $$('.key').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.mode===id))
  $$('.number').forEach(el=>el.textContent=pad(id+1))
  $$('.side').forEach(el=>{
   const k=neighbor(+el.dataset.dir)
   el.querySelector('span').textContent=titles[k]
   el.setAttribute('aria-label','Перейти к режиму «'+titles[k]+'»')
  })
  const counter=$('.readout')
  if(counter)counter.innerHTML='<i></i>'+pad(id<16?id+1:id-15)+' / '+(id<16?'16':'17')
  body.dataset.scene=id
  if(!still&&surface.animate)surface.animate([{opacity:.68},{opacity:1}],{duration:320})
 }
 // All layouts retain a single audio graph and a single timeline.
 const landscapes=[
  ['original','Гравюра','horizon.webp'],
  ['haze','Дымка'],
  ['lake','Озеро'],
  ['peaks','Перевал','peaks.png'],
  ['mist','Туман','mist.png'],
  ['fjord','Фьорд','fjord.png']
 ]
 const mountainIcon='<svg viewBox="0 0 32 22" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M1 19 11 5 21 19ZM15 10 21 2 31 19H21M7 11l4-1 3 2 1-1"/></svg>'
 let savedSky
 try{savedSky=localStorage.getItem('sona.landscape')}catch{}
 const skyParam=new URLSearchParams(location.search).get('sky')
 let sky=Math.max(0,landscapes.findIndex(([key])=>key===(skyParam||savedSky)))
 function background(delta=0){
  sky=(sky+delta+landscapes.length)%landscapes.length
  const [key,label]=landscapes[sky]
  const control=$('#backdrop')
  control.setAttribute('aria-label','Сменить фон. Сейчас — '+label)
  control.querySelector('span').textContent=label
  $$('#backdrop i').forEach((el,i)=>el.classList.toggle('on',sky===i))
  const box=$('.mountains')
  box.dataset.sky=key
  const current=box.children[sky]
  if(current.classList.contains('relief')&&!current.childElementCount)drawRelief(current,key==='lake')
  for(const el of box.children){
   el.classList.toggle('previous',el.classList.contains('on')&&el!==current)
   el.classList.toggle('on',el===current)
  }
  veil=current.querySelector('.veil')
  drift()
  if(delta){
   const url=new URL(location.href)
   url.searchParams.set('sky',key)
   history.replaceState(null,'',url)
   try{localStorage.setItem('sona.landscape',key)}catch{}
   resetIdle()
  }
 }
 let veil, elapsed=0, tick=0, volumeGlow=0
 function drift(now){
  if(!veil)return
  if(now){
   const dt=Math.min(.1,(now-tick)*.001)
   tick=now
   elapsed+=dt*energy
   volumeGlow+=(f0*.6+f1*.4-volumeGlow)*(1-Math.exp(-dt*1.7))
  }
  veil.style.opacity=still?'.8':String(.65+.11*Math.cos(elapsed*.51)+volumeGlow*.42)
  veil.style.transform=still?'none':'translateX('+(6*Math.sin(elapsed*.17)+px*4)+'%)'
 }
 function horizon(){
  scenery.innerHTML='<div class="mountains">'+landscapes.map(([,label,file],i)=>!file?'<div class="relief"></div>':
   '<img src="../design/'+file+'" fetchpriority="'+(i===sky?'high':'low')+'" alt="">').join('')+'</div>'
  surface.innerHTML=side(-1)+side(1)+nameplate+
   '<button id="backdrop" title="Сменить фон (↑ и ↓)" aria-keyshortcuts="ArrowUp ArrowDown">'+mountainIcon+
   '<span aria-live="polite"></span><b aria-hidden="true">'+landscapes.map(()=>'<i></i>').join('')+'</b></button>'
  background()
 }
 function switchView(n){
  if(n<1||n>5||!Number.isInteger(n))return
  if(dlg.open)dlg.close()
  drag=null;startX=null
  layout=n;body.dataset.layout=n
  history.replaceState(null,'',location.pathname+location.search+'#'+n)
  $('#looks span').textContent=themes[n-1]
  document.title='Sona · '+themes[n-1]
  veil=null
  scenery.innerHTML=''
  const keys=primary.map(key).join('')
  if(n===1){
   scenery.innerHTML='<div class="glass"></div>'
   surface.innerHTML='<div class="readout"><i></i><span class="number"></span> / 16</div>'+nameplate+
    '<div class="meter" aria-hidden="true"><i></i><i></i></div><div class="bank">'+keys+'</div>'+
    '<div id="dial" tabindex="0" role="slider" aria-label="Громкость" aria-valuemin="0" aria-valuemax="100"><i></i></div>'
  }else if(n===2){
   horizon()
  }else if(n===3){
   surface.innerHTML='<div class="alphabet"><div class="alphabetHead">'+nameplate+'<span class="number"></span></div><div class="matrix">'+titles.slice(0,16).map((_,i)=>key(i)).join('')+'</div></div>'
  }else if(n===4){
   surface.innerHTML='<div class="system"><div class="orbitLine"></div>'+keys+'</div>'+nameplate
  }else{
   scenery.innerHTML='<div class="film"></div>'
   surface.innerHTML='<div class="frames">'+side(-1)+side(1)+'</div><div class="slate"><span class="number"></span>'+nameplate+'</div>'
  }
  lastId=-1
  resetIdle();refresh();size()
  if(!still)surface.animate([{opacity:0},{opacity:1}],{duration:400})
 }
 surface.onclick=e=>{
  const el=e.target.closest('button')
  if(!el)return
  if(el.id==='backdrop')return background(1)
  if(el.hasAttribute('data-browse'))return browse(timed())
  chooseMode(el.dataset.dir?neighbor(+el.dataset.dir):+el.dataset.mode)
 }
 function comparison(){
  openPanel('Дизайн Sona')
  dlg.classList.add('compare')
  themes.forEach((name,i)=>{
   const tile=button(content,'<img alt="" src="../design/'+(i+1)+'.webp"><span><b>'+pad(i+1)+'</b>'+name+'<small>'+notes[i]+'</small></span>',()=>switchView(i+1),i+1===layout)
   tile.setAttribute('aria-pressed',i+1===layout)
  })
  content.insertAdjacentHTML('beforeend','<div class="hint">Клавиши 1–5 меняют дизайн. Стрелки ← и → переключают режимы. При смене дизайна музыка продолжает звучать.<a href="../studio/">Открыть прежнюю версию ↗</a></div>')
 }
 $('#looks').onclick=comparison
 dlg.addEventListener('close',()=>dlg.classList.remove('compare'))
 document.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||e.repeat)return
  if(dlg.open&&!dlg.classList.contains('compare'))return
  if(e.target.matches('input,textarea,select'))return
  if(/^[1-5]$/.test(e.key)){e.preventDefault();switchView(+e.key);return}
  if(dlg.open)return
  if(layout===2&&(e.key==='ArrowDown'||e.key==='ArrowUp')){
   e.preventDefault();background(e.key==='ArrowDown'?1:-1);return
  }
  const dir=({'ArrowLeft':-1,'ArrowRight':1})[e.key]
  if(e.target.id==='dial'){
   const step=dir||({'ArrowDown':-1,'ArrowUp':1})[e.key]
   if(step){e.stopImmediatePropagation();e.preventDefault();volume(level+step*.02)}
   return
  }
  if(!dir)return
  e.preventDefault();e.stopImmediatePropagation()
  if(layout===1||layout===4){
   const k=primary.indexOf(mainIndex())
   chooseMode(primary[k<0?(dir>0?0:4):(k+dir+5)%5])
  }
  else chooseMode(neighbor(dir))
 },true)
 function volume(v){setVolume(Math.max(0,Math.min(1,v)))}
 surface.addEventListener('pointerdown',e=>{
  if(!e.target.closest('#dial'))return
  drag={y:e.clientY,x:e.clientX,v:level}
  surface.setPointerCapture(e.pointerId)
 })
 surface.addEventListener('pointermove',e=>{
  if(drag)volume(drag.v+(drag.y-e.clientY+e.clientX-drag.x)/180)
 })
 surface.addEventListener('lostpointercapture',()=>drag=null)
 surface.addEventListener('wheel',e=>{
  if(!e.target.closest('#dial'))return
  e.preventDefault();volume(level-.03*Math.sign(e.deltaY))
 },{passive:false})
 let startX
 space.addEventListener('pointerdown',e=>{
  if(layout!==5&&layout!==2)return
  startX=e.clientX;space.setPointerCapture(e.pointerId)
 })
 space.addEventListener('pointerup',e=>{
  if(startX==null)return
  if(Math.abs(startX-e.clientX)>52)chooseMode(neighbor(Math.sign(startX-e.clientX)))
  startX=null
 })
 space.addEventListener('pointercancel',()=>startX=null)
 new MutationObserver(refresh).observe($('#modeTitle'),{childList:true})
 // The two neighbors use the same drawing functions at a lower intensity.
 function beforeAfter(){
  const narrow=width<740
  const distance=width*(narrow?.53:.468)
  const oldR=r
  for(const dir of [-1,1]){
   const i=neighbor(dir)
   pen.save()
   pen.translate(dir*distance,0)
   pen.beginPath()
   const half=width*(narrow?.155:.145)
   pen.rect(-half,-oldR*1.08,2*half,oldR*2.16);pen.clip()
   r=Math.min(oldR*.85,width*.17)
   pen.scale(r,r)
   pen.strokeStyle=pen.fillStyle='#fff'
   opacity=.55
   pictures[i](clocks[mainIndex()]*.59)
   pen.restore()
  }
  opacity=1;r=oldR
 }
 const stars=Array.from({length:270},(_,i)=>{
  const rand=x=>Math.abs(Math.sin(x*137.27)*3743.9)%1
  return [rand(i+5),rand(i+567),rand(i+81)]
 })
 function atmosphere(){
  pen.save()
  pen.fillStyle='#fff'
  for(const [x,y,d] of stars){
   pen.globalAlpha=.08+d*d*(.42+.13*sin(23*x+clocks[mainIndex()]))
   const radius=.44+d**8*.81
   pen.beginPath();pen.arc(x*width-cx,y*height-cy,radius,0,tau);pen.fill()
  }
  pen.restore()
 }
 window.sonaStage={draw(now){
  if(layout===1){
   const bars=$$('.meter i')
   for(let i=0;i<bars.length;i++)bars[i].style.setProperty('--lit',Math.round((i?f1:f0)*100)+'%')
  }
  if(layout===2){
   scenery.style.setProperty('--pan',still?'0%':(-1.5*px)+'%')
   drift(now)
  }
  if(layout===4)atmosphere()
  if(layout===5)beforeAfter()
 }}
 // The Focus still is a composed frame from the actual sequence.
 focusTime=3.51
 const initial=Number(location.hash.slice(1))
 const params=new URLSearchParams(location.search)
 const preview=params.has('compare')
 const preset=Number(params.get('mode'))
 if(Number.isInteger(preset)&&preset>0&&preset<16)selectMode(preset,false)
 switchView([1,2,3,4,5].includes(initial)?initial:2)
 if(preview){
  history.replaceState(null,'',location.pathname+location.hash)
  comparison()
 }
 window.addEventListener('hashchange',()=>switchView(Number(location.hash.slice(1))))
})()
