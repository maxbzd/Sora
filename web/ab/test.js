'use strict'
const $=id=>document.getElementById(id)
const cards=[...document.querySelectorAll('.card')]
const seek=$('seek'),volume=$('volume'),dialog=document.querySelector('dialog')
const review=document.currentScript?.dataset.review==='6'
const total=Number(document.currentScript?.dataset.rounds)||3
const extended=total===12
const duration=30, compareFrom=extended?14:17
const key=extended?'sona.review.extended.1':review?'sona.review.v6.1':'sona.blind.focus.continuation.1', letters=['A','B','Не различаю']
function shuffled(values){
 const bits=crypto.getRandomValues(new Uint32Array(values.length))
 for(let i=values.length-1;i>0;i--){
  const j=Math.floor(bits[i]/4294967296*(i+1))
  ;[values[i],values[j]]=[values[j],values[i]]
 }
 return values
}
function fresh(){
 if(extended)return {
  order:shuffled(Array.from({length:total},(_,i)=>i%2)),
  pairs:shuffled(Array.from({length:total},(_,i)=>i)),
  answers:[],revealed:false
 }
 const bits=crypto.getRandomValues(new Uint8Array(3))
 const order=Array.from(bits,b=>b&1)
 if(review&&order.every(x=>x===order[0]))order[bits[2]%3]^=1
 return {order,answers:[],revealed:false}
}
function restore(){
 try{
  const saved=JSON.parse(localStorage.getItem(key))
  if(!Array.isArray(saved?.order)||!Array.isArray(saved.answers)||
     saved.order.length!==total||!saved.order.every(x=>[0,1].includes(x))||
     saved.answers.length>total||!saved.answers.every(x=>[0,1,2].includes(x)))return fresh()
  if(extended&&(!Array.isArray(saved.pairs)||saved.pairs.length!==total||
     new Set(saved.pairs).size!==total||saved.pairs.some(i=>!Number.isInteger(i)||i<0||i>=total)||
     saved.order.filter(Boolean).length!==total/2))return fresh()
  saved.revealed=saved.revealed===true&&saved.answers.length===total
  return saved
 }catch{}
 return fresh()
}
let run=restore(),round,selected,heard,position,anchor,sources,ctx,master,request
let token=0,waiting=false,lastVolume=75,audibleSince=0
let comparing=false
function save(){
 try{localStorage.setItem(key,JSON.stringify(run))}catch{
  if(extended)$('saving').textContent='Сохранение недоступно. Не закрывай вкладку до конца теста.'
 }
}
const label=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
function paint(input){input.style.setProperty('--pct',input.value/input.max*100+'%')}
function updateTime(t){
 seek.value=t
 $('elapsed').textContent=label(t)
 seek.setAttribute('aria-valuetext',label(t))
 paint(seek)
}
function refresh(){
 if(extended){
  $('both').textContent=comparing?'Остановить сравнение':'Слушать A и B подряд'
  $('both').setAttribute('aria-pressed',comparing)
 }
 cards.forEach((card,i)=>{
  const active=i===selected&&!!sources
  card.setAttribute('aria-pressed',active)
  card.setAttribute('aria-label',(active?'Пауза ':'Слушать ')+letters[i])
  card.querySelector('use').setAttribute('href',active?'#pause':'#play')
  card.querySelector('.status').textContent=waiting&&selected===i?'Загрузка…':active?'Играет':heard[i]?'Слушал':''
 })
}
function level(){
 paint(volume)
 const value=Number(volume.value)
 if(value)lastVolume=value
 if(extended&&ctx)audibleSince=ctx.currentTime
 if(master)master.gain.setTargetAtTime(value/100,ctx.currentTime,.012)
 $('soundBtn').setAttribute('aria-label',value?'Выключить звук':'Включить звук')
 $('soundBtn').querySelector('use').setAttribute('href',value?'#sound':'#mute')
}
volume.oninput=level
$('soundBtn').onclick=()=>{volume.value=+volume.value?0:lastVolume;level()}
level()
function ramp(gain,value){
 const now=ctx.currentTime
 if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(now)
 else{
  const old=gain.value
  gain.cancelScheduledValues(now)
  gain.setValueAtTime(old,now)
 }
 gain.linearRampToValueAtTime(value,now+.035)
}
function clock(){return sources?Math.max(position,Math.min(duration,ctx.currentTime-anchor)):position}
function stop(){
 comparing=false
 ++token
 waiting=false
 position=clock()
 if(sources)for(const {node,gain} of sources){
  node.onended=null
  ramp(gain.gain,0)
  node.stop(ctx.currentTime+.04)
 }
 sources=null
 refresh()
}
function download(){
 const controller=new AbortController()
 const files=[0,1].map(async i=>{
  const index=2*(extended?run.pairs[round]:round)+(i^run.order[round])
  const res=await fetch(index+'.flac?v=continuation1',{signal:controller.signal})
  if(!res.ok)throw Error('audio')
  return res.arrayBuffer()
 })
 const pair=Promise.all(files)
 pair.catch(()=>{})
 return {controller,pair}
}
function start(buffers){
 const at=ctx.currentTime+.045
 audibleSince=at
 anchor=at-position
 sources=buffers.map((buffer,i)=>{
  const node=ctx.createBufferSource(),gain=ctx.createGain()
  node.buffer=buffer
  node.connect(gain).connect(master)
  gain.gain.setValueAtTime(0,at)
  gain.gain.linearRampToValueAtTime(+(i===selected),at+.025)
  node.start(at,position)
  return {node,gain}
 })
 sources[0].node.onended=()=>{comparing=false;sources=null;position=duration;updateTime(duration);refresh()}
 waiting=false
 refresh()
}
async function toggle(i,auto=false){
 if(!auto)comparing=false
 $('notice').textContent=''
 if((sources||waiting)&&i===selected){stop();return}
 selected=i
 if(sources){
  audibleSince=ctx.currentTime
  sources.forEach(({gain},n)=>ramp(gain.gain,+(n===i)))
  refresh()
  return
 }
 if(waiting){refresh();return}
 if(position>=duration-.001)position=0
 waiting=true
 const ticket=++token
 refresh()
 try{
  if(!ctx){
   // Keep the common lead-in bit-identical at the source rate. Some
   // devices only support their native context sample rate.
   if(extended)try{ctx=new AudioContext({latencyHint:'interactive',sampleRate:48000})}catch{}
   ctx??=new AudioContext({latencyHint:'interactive'})
   master=ctx.createGain()
   master.gain.value=volume.value/100
   master.connect(ctx.destination)
  }
  await ctx.resume()
  if(ticket!==token)return
  if(!request)request=download()
  const current=request
  current.decoded??=current.pair.then(data=>Promise.all(data.map(bytes=>ctx.decodeAudioData(bytes))))
  const buffers=await current.decoded
  if(buffers.some(b=>b.numberOfChannels!==2||Math.abs(b.duration-duration)>1/b.sampleRate))
   throw Error('Incomplete audio pair')
  if(ticket===token)start(buffers)
 }catch(e){
  if(ticket!==token)return
  request?.controller.abort()
  request=null
  stop()
  $('notice').textContent='Не удалось загрузить пару. Нажми на вариант ещё раз.'
 }
}
cards.forEach((card,i)=>card.onclick=()=>toggle(i))
function playTransition(i,auto=false){
 stop()
 position=5
 updateTime(position)
 comparing=auto
 toggle(i,auto)
}
if(extended){
 $('both').onclick=()=>comparing?stop():playTransition(0,true)
 $('jump').onclick=()=>playTransition(selected)
 $('undo').onclick=()=>{
  if(!run.answers.length||run.revealed)return
  stop()
  request?.controller.abort()
  run.answers.pop()
  save();screen()
 }
 $('export').onclick=()=>{
  if(!run.revealed||run.answers.length!==total)return
  const answers=run.answers.map((v,k)=>[k+1,run.pairs[k]+1,letters[v],letters[run.order[k]],
      v===2?'tie':v===run.order[k]?'v5':'v6'])
  const csv=[['round','pair_id','answer','v5_side','preference'],...answers].map(r=>r.join(';')).join('\r\n')
  const link=document.createElement('a')
  link.download='Sona-Focus-12.csv'
  link.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 }
}
let resumeSeek=false
seek.oninput=()=>{
 if(sources||waiting){resumeSeek=true;stop()}
 position=+seek.value
 updateTime(position)
}
seek.onchange=()=>{if(resumeSeek)toggle(selected);resumeSeek=false}
$('restart').onclick=()=>{
 const play=!!sources||waiting
 stop();position=0;updateTime(0)
 if(play)toggle(selected)
}
document.addEventListener('keydown',e=>{
 if(dialog.open||round>=total||e.altKey||e.metaKey||e.ctrlKey||e.repeat)return
 if(e.code==='KeyA'||e.code==='KeyB')toggle(+(e.code==='KeyB'))
 if(e.code==='Space'&&(!e.target.closest('button,input')||e.target.closest('.card'))){
  e.preventDefault();toggle(selected)
 }
})
function screen(){
 round=run.answers.length
 $('stage').hidden=round===total
 $('finish').hidden=round!==total
 if(round===total){
  const score=run.answers.filter((v,i)=>v===run.order[i]).length
  $('summary').textContent=run.revealed?'Угадано '+score+' из 3':'Ответы сохранены'
  $('description').textContent=run.revealed?'Здесь ты сравнивал продолжения трёх фрагментов. По результату нельзя судить о влиянии на концентрацию.':'Посмотри свои ответы. Правильные варианты пока скрыты.'
  if(review){
   const tied=run.answers.filter(x=>x===2).length
   $('summary').textContent=run.revealed?'Твой выбор':'Ответы сохранены'
   $('description').textContent=run.revealed?
    'Версия 5 — '+score+' · Версия 6 — '+(total-score-tied)+' · Без разницы — '+tied:
    'Здесь нет правильных ответов. Можно открыть версии или оставить выбор скрытым.'
  }
  if(extended)$('export').hidden=!run.revealed
  $('reveal').hidden=run.revealed
  $('results').replaceChildren(...run.answers.map((choice,i)=>{
   const row=document.createElement('div')
   row.className='result'
   const a=letters[run.order[i]]
   for(const text of ['Пара '+(i+1),letters[choice],run.revealed?(review?'v6 — '+letters[1-run.order[i]]:'Endel — '+a):'Скрыто']){
    const item=document.createElement('span')
    item.textContent=text
    row.append(item)
   }
   return row
  }))
  return
 }
 $('notice').textContent=''
 $('round').textContent='Пара '+(round+1)+' из '+total
 if(extended)$('undo').hidden=round===0
 Array.from($('progress').children).forEach((b,i)=>b.classList.toggle('on',i<=round))
 heard=[false,false];position=0;selected=0;resumeSeek=false
 updateTime(0);refresh()
 request=download()
}
for(const answer of document.querySelectorAll('[data-guess]'))answer.onclick=()=>{
 if(!heard.every(Boolean)){
  $('notice').textContent='Сначала послушай оба продолжения со звуком после '+label(compareFrom)+'.'
  return
 }
 stop()
 request?.controller.abort();request=null
 run.answers.push(Number(answer.dataset.guess));save();screen()
}
$('again').onclick=()=>{run=fresh();save();screen()}
$('reveal').onclick=()=>{run.revealed=true;save();screen()}
save();screen()

// Both illustrations use the same geometry, unrelated to the source audio.
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
function draw(canvas,index,phase){
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 const dpr=Math.min(2,devicePixelRatio)
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
 }
 const c=canvas.getContext('2d')
 c.setTransform(dpr,0,0,dpr,0,0)
 c.clearRect(0,0,w,h)
 const small=w<310, scale=Math.min(w*.395,h*.45)
 c.save()
 c.translate(w*(small?.50:.54),h*(small?.47:.48))
 c.scale(index?-scale:scale,scale)
 c.rotate(-.42)
 c.lineWidth=.94/scale
 for(let r=0;r<76;r++){
  const t=r/75,a=t*Math.PI*2
  c.strokeStyle=index?'rgba(54,63,183,.76)':'rgba(190,69,15,.78)'
  c.beginPath()
  const bend=Math.cos(a+phase)*.23
  c.ellipse(.018+.32*Math.cos(a),.18*Math.sin(a+phase),.77+.09*Math.sin(a+phase),.45+bend,-.27+.78*Math.sin(a),0,2*Math.PI)
  c.stroke()
 }
 c.restore()
}
const canvases=cards.map(c=>c.querySelector('canvas'))
const redraw=()=>canvases.forEach((c,i)=>draw(c,i,0))
new ResizeObserver(redraw).observe(cards[0])
let last=0
function tick(now){
 if(sources&&now-last>48){
  const t=clock()
  updateTime(t)
  if(!heard[selected]&&t>compareFrom+.5&&ctx.currentTime>audibleSince+.5&&+volume.value&&ctx.state==='running'){
   heard[selected]=true
   if(heard.every(Boolean))$('notice').textContent=''
  }
  if(comparing&&t>=22){
   if(selected===0)playTransition(1,true)
   else stop()
  }
  if(!reduced.matches)canvases.forEach((c,i)=>draw(c,i,i===selected?t*.42:0))
  last=now
 }
 requestAnimationFrame(tick)
}
tick(0)
