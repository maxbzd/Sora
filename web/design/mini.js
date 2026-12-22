'use strict'
// Mirror the current drawing and the original controls. No second audio graph.
const miniPlayer=(()=>{
 let win,draw,refs
 function update(){
  if(!win||win.closed||!refs)return
  const {name,time,button}=refs
  const title=$('#modeTitle').textContent
  if(name.textContent!==title)name.textContent=title
  const status=sequences.done?(sequences.focus?'Все циклы завершены':'Последовательность завершена'):finished?'Сеанс завершён':limit?format(Math.ceil(room.left())):playing?'Играет':'На паузе'
  if(time.textContent!==status)time.textContent=status
  const label=$('#play').getAttribute('aria-label')
  if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label)
  if(refs.playing!==playing){
   refs.playing=playing
   button.innerHTML=room.icon(playing?'pause':'play')
  }
 }
 function mirror(){
  if(!win||win.closed||!refs)return
  const c=refs.c,d=win.devicePixelRatio
  const w=Math.round(c.clientWidth*d),h=Math.round(c.clientHeight*d)
  if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  if(document.hidden)render(performance.now(),true)
  if(w&&h&&r){
   const mid=cy+(height*.5-cy)*immersion*immersion*(3-2*immersion)
   const k=Math.min(w/(r*3.7),h/(r*2.5))
   draw.fillStyle='#000'
   draw.fillRect(0,0,w,h)
   draw.drawImage(canvas,w/2-cx*k,h/2-mid*k,width*k,height*k)
  }
  win.requestAnimationFrame(mirror)
 }
 async function open(){
  if(win&&!win.closed){win.focus();return}
  if('documentPictureInPicture' in window){
   try{win=await window.documentPictureInPicture.requestWindow({width:344,height:274})}catch{}
  }
  if(!win||win.closed){
   win=window.open('','sonaMini','popup,width=344,height=274')
   if(!win){toast('Разрешите всплывающие окна для мини-плеера');return}
  }
  const doc=win.document
  doc.title='Sona'
  doc.documentElement.lang='ru'
  const style=doc.createElement('style')
  style.textContent='*{box-sizing:border-box}body{margin:0;color:white;background:black;display:flex;flex-direction:column;align-items:center;height:100dvh;font:14px system-ui}canvas{width:100%;min-height:0;flex:1}section{display:flex;align-items:center;width:100%;gap:10px;padding:8px 16px 14px}div{flex:1;min-width:0}strong{font-weight:500}small{display:block;color:#bbb;margin-top:3px;font-variant-numeric:tabular-nums}button{display:grid;place-items:center;cursor:pointer;background:none;border:0;color:#ccc;width:36px;height:36px;border-radius:50%}button:last-child{background:#fff;color:#000}svg{width:18px;height:18px}button:hover{opacity:.75}button:active svg{scale:.9}button:focus-visible{outline:1px solid white;outline-offset:3px}@media(prefers-reduced-motion:no-preference){button{transition:opacity .2s}button svg{transition:scale .15s}}'
  doc.head.append(style)
  doc.body.innerHTML='<canvas></canvas><section><div><strong></strong><small></small></div><button aria-label="К плееру">'+room.icon('expandWindow')+'</button><button></button></section>'
  const get=s=>doc.querySelector(s)
  refs={c:get('canvas'),name:get('strong'),time:get('small'),button:get('button:last-child')}
  get('button').onclick=()=>{window.focus();win.close()}
  refs.button.onclick=()=>$('#play').click()
  doc.onkeydown=e=>{if(e.code==='Space'){e.preventDefault();if(!e.repeat)refs.button.click()}}
  draw=refs.c.getContext('2d')
  const current=win
  const timer=win.setInterval(update,500)
  win.addEventListener('pagehide',()=>{
   current.clearInterval(timer)
   if(win===current){refs=null;win=null}
  },{once:true})
  update();mirror()
 }
 window.addEventListener('pagehide',()=>win?.close())
 return {open,update}
})()
