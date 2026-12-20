'use strict'
const $=id=>document.getElementById(id)
const audio=document.querySelector('audio'), form=document.querySelector('#rate form')
const key='sona.worktrial.1', seconds=1800
const today=()=>new Date().toLocaleDateString('sv-SE')
const pick=()=>crypto.getRandomValues(new Uint8Array(1))[0]&1
function assignment(){
 const a=pick()? [0,3]:[3,0], b=pick()? [1,2]:[2,1]
 return pick()?[a[0],b[0],b[1],a[1]]:[b[0],a[0],a[1],b[1]]
}
let state,loaded=false,busy=false,screen,url
const day=()=>state.days.length
const warn=()=>{$('warning').textContent='Не удалось сохранить данные. Разреши хранение данных сайта в этом браузере.'}
function save(){
 try{localStorage.setItem(key,JSON.stringify(state));$('warning').textContent='';return true}
 catch{warn();return false}
}
function render(){
 const n=day()
 screen=n===4?(state.revealed?'results':'closed'):state.finished?'rate':
  state.days.at(-1)?.date===today()?'rest':'play'
 for(const name of ['play','rate','rest','closed','results'])$(name).hidden=name!==screen
 const count=Math.min(4,screen==='rest'?n:n+1)
 $('label').textContent='Focus  •  День '+count+' из 4'
 $('steps').innerHTML=Array.from({length:4},(_,i)=>'<i class="'+(i<count?'filled':'')+'"></i>').join('')
 if(screen==='results')results()
 if(screen==='play'){
  if(n)document.querySelector('h1').textContent='День '+(n+1)
  $('toggle').textContent=state.position?'Продолжить':'Начать сеанс'
  $('status').textContent=state.position?'Позиция сохранена':'Один сеанс в день · Ответы остаются в браузере'
  progress(state.position)
 }
}
function progress(t){
 const left=Math.max(0,Math.ceil(seconds-t))
 $('time').textContent=[Math.floor(left/60),left%60].map(i=>String(i).padStart(2,'0')).join(':')
 $('elapsed').setAttribute('stroke-dashoffset',Math.max(0,1-t/seconds))
}
function remember(){
 if(!loaded||state.finished||audio.ended||!audio.currentTime)return
 state.position=Math.min(seconds-1,audio.currentTime)
 save()
}
function dispose(){
 loaded=false
 audio.removeAttribute('src')
 audio.load()
 if(url)URL.revokeObjectURL(url)
 url=null
}
async function load(){
 const path=state.order[day()]+'.mp3'
 // Buffer just today's file. Resume also works on servers without byte ranges.
 if(location.protocol!=='file:'){
  const response=await fetch(path)
  if(!response.ok)throw Error('Unavailable')
  const blob=await response.blob()
  if(blob.size!==43201196)throw Error('Incomplete')
  url=URL.createObjectURL(blob)
 }
 await new Promise((resolve,reject)=>{
  audio.onloadedmetadata=resolve
  audio.onerror=reject
  audio.src=url||path
 })
 if(!(Math.abs(audio.duration-seconds)<.1))throw Error('Wrong length')
 if(state.position)audio.currentTime=state.position
 audio.onerror=failed
 loaded=true
}
function failed(){
 audio.onerror=null
 dispose()
 $('status').textContent='Музыка не загрузилась. Проверь соединение или файлы в папке теста. Прогресс сохранён.'
 $('toggle').textContent='Попробовать снова'
}
$('toggle').onclick=async()=>{
 if(busy||screen!=='play')return
 if(!audio.paused){audio.pause();return}
 if(!save())return
 busy=true
 $('toggle').disabled=true
 try{
  if(!loaded){
   $('status').textContent='Загружаем музыку на полчаса…'
   await load()
  }
  await audio.play()
 }catch(e){
  if(e.name==='NotAllowedError')$('status').textContent='Музыка готова. Нажми ещё раз для запуска.'
  else failed()
 }finally{
  busy=false
  $('toggle').disabled=false
 }
}
audio.onplaying=()=>{
 $('toggle').textContent='Пауза'
 $('status').textContent='Можно свернуть вкладку. Вернись, когда стихнет музыка.'
}
audio.ontimeupdate=()=>{
 if(!loaded)return
 progress(audio.currentTime)
 if(audio.currentTime-state.position>=3)remember()
}
audio.onpause=()=>{
 if(!loaded||audio.ended)return
 remember()
 $('toggle').textContent='Продолжить'
 $('status').textContent='На паузе'
}
audio.onended=()=>{
 if(!loaded||audio.duration<seconds-.1)return
 state.finished=true
 state.date=today()
 save()
 dispose()
 render()
 document.title='Оцени сеанс · Sona'
}
form.oninput=()=>{
 state.draft=Object.fromEntries(new FormData(form))
 save()
}
form.onsubmit=e=>{
 e.preventDefault()
 if(!state.finished)return
 const data=Object.fromEntries(new FormData(form))
 state.days.push({date:state.date,focus:+data.focus,breaks:+data.breaks,repeats:data.repeats,note:data.note})
 state.finished=false
 state.position=0
 state.draft={}
 if(!save()){state.days.pop();state.finished=true;state.draft=data;return}
 form.reset()
 document.title='Четыре дня фокуса · Sona'
 render()
}
$('reveal').onclick=()=>{state.revealed=true;save();render()}
const records=()=>state.days.map((d,i)=>({...d,source:[0,3].includes(state.order[i])?'Endel':'Sona'}))
function results(){
 const rows=records()
 $('averages').replaceChildren()
 for(const name of ['Endel','Sona']){
  const list=rows.filter(d=>d.source===name)
  const avg=k=>(list.reduce((s,d)=>s+d[k],0)/list.length).toLocaleString('ru-RU')
  const box=document.createElement('div')
  box.innerHTML=name+'<strong>'+avg('focus')+' / 7</strong>Отвлечений<br>в среднем '+avg('breaks')
  $('averages').append(box)
 }
 const table=document.querySelector('tbody')
 table.replaceChildren()
 for(const d of rows){
  const row=table.insertRow()
  for(const value of [d.date.slice(5).split('-').reverse().join('.'),d.source,d.focus,d.breaks])
   row.insertCell().textContent=value
 }
}
$('download').onclick=()=>{
 const report=records().map((d,i)=>['День '+(i+1)+' · '+d.date+' · '+d.source,
  'Внимание '+d.focus+' из 7','Отвлечений '+d.breaks,'Повторы — '+d.repeats,d.note].filter(Boolean).join('\n')).join('\n\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([report],{type:'text/plain;charset=utf-8'}))
 a.download='Sona-Focus.txt';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('help').onclick=()=>document.querySelector('dialog').showModal()
for(let i=1;i<=7;i++)$('scale').insertAdjacentHTML('beforeend',
 '<label><input required type="radio" name="focus" value="'+i+'"><span>'+i+'</span></label>')
for(let i=0;i<16;i++)$('rings').insertAdjacentHTML('beforeend',
 '<ellipse rx="'+(87+i*3.4)+'" ry="'+(61+i*5.1)+'" transform="rotate('+(i*9-66)+')" opacity="'+(.45+i*.03)+'"/>')
try{
 state=JSON.parse(localStorage.getItem(key))||{order:assignment(),days:[],position:0,draft:{}}
 if(!save())throw Error('Storage blocked')
 for(const [name,value] of Object.entries(state.draft))form.elements.namedItem(name).value=value
 render()
 if(state.finished)document.title='Оцени сеанс · Sona'
}catch{
 warn()
 $('toggle').disabled=true
}
addEventListener('pagehide',remember)
addEventListener('storage',e=>{
 if(e.key===key&&e.newValue!==JSON.stringify(state)){
  loaded=false
  audio.pause()
  location.reload()
 }
})
setInterval(()=>{if(screen==='rest'&&state.days.at(-1).date!==today())render()},30000)
