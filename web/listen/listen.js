'use strict'
const $=s=>document.querySelector(s),audio=$('audio'),key='sona.listen.41'
const names=['A','B','C'],scores=['Концентрация','Комфорт звука','Плавность переходов']
function create(){
 const ids=[0,1,2]
 for(let i=2;i>0;i--){
  const k=Math.floor(Math.random()*(i+1))
  ;[ids[i],ids[k]]=[ids[k],ids[i]]
 }
 return {ids,selected:0,data:ids.map(()=>({rating:[0,0,0],notes:'',time:0}))}
}
let state
try{state=JSON.parse(localStorage.getItem(key))}catch{}
state=state||create()
const current=()=>state.data[state.selected]
function save(){
 try{localStorage.setItem(key,JSON.stringify(state))}
 catch{$('small').textContent='Сохранение недоступно. Оценки останутся до перезагрузки страницы.'}
}
function option(el,label,fn){
 const b=document.createElement('button')
 b.textContent=label;b.onclick=fn;el.append(b)
 return b
}
function mark(){
 document.querySelectorAll('#tabs button').forEach((b,i)=>b.setAttribute('aria-pressed',i===state.selected))
 document.querySelectorAll('.scale').forEach((row,k)=>{
  Array.from(row.children).forEach((b,j)=>b.setAttribute('aria-pressed',current().rating[k]===j+1))
 })
 const complete=state.data.filter(d=>d.rating.every(Boolean)).length
 $('#status').textContent='Оценено '+complete+' из 3  ·  1 — плохо, 5 — отлично'
 if(state.open)$('#result').textContent=state.ids.map((id,i)=>names[i]+'  ·  '+(id?'Sona':'Endel')+'     '+state.data[i].rating.map(x=>x||'–').join(' / ')).join('\n')
 save()
}
function switchTo(i){
 audio.pause()
 state.selected=i
 $('textarea').value=current().notes
 audio.src=state.ids[i]+'.mp3'
 audio.onloadedmetadata=()=>{if(current().time>0&&current().time<1799)audio.currentTime=current().time}
 mark()
}
audio.ontimeupdate=()=>{if(audio.readyState>=2&&!audio.seeking){current().time=audio.currentTime;save()}}
audio.onerror=()=>{$('#status').textContent='Не удалось загрузить звук. Выбери дорожку ещё раз.'}
names.forEach((label,i)=>option($('#tabs'),label,()=>switchTo(i)))
scores.forEach((title,k)=>{
 const row=document.createElement('div')
 row.className='row';row.textContent=title
 const scale=document.createElement('div')
 scale.className='scale';row.append(scale);$('#ratings').append(row)
 for(let n=1;n<=5;n++)option(scale,n,()=>{current().rating[k]=n;mark()}).setAttribute('aria-label',title+' '+n)
})
$('textarea').oninput=e=>{current().notes=e.target.value;save()}
$('#open').onclick=()=>{
 if(!state.data.every(d=>d.rating.every(Boolean))&&!confirm('Есть пропущенные оценки. Всё равно раскрыть порядок?'))return
 state.open=true;mark()
}
$('#reset').onclick=()=>{
 if(!confirm('Очистить оценки и заметки этого раунда и перемешать дорожки?'))return
 state=create();$('#result').textContent='';switchTo(0)
}
switchTo(state.selected)
