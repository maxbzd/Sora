'use strict'
;(()=>{
 const p=d=>'<path d="'+d+'"/>'
 const solid=d=>'<path fill="currentColor" stroke="none" d="'+d+'"/>'
 const dot=(x,y,r)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke="none" fill="currentColor"/>'
 const ring=(x,y,r)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>'
 const star=(x,y,r)=>'<g transform="translate('+x+' '+y+') scale('+r+')">'+solid('M0-1C.08-.25.18-.09.84 0C.18.09.08.25 0 1C-.08.25-.18.09-.84 0C-.18-.09-.08-.25 0-1Z')+'</g>'
 const motion=(name,shape)=>'<g class="'+name+'">'+shape+'</g>'
 const around=(n,d)=>Array.from({length:n},(_,i)=>'<g transform="rotate('+i*360/n+' 24 24)">'+d+'</g>').join('')
 const square=(x,y,r,filled=false)=>(filled?solid:p)('M'+(x-r)+' '+(y-r)+'h'+(2*r)+'v'+(2*r)+'h-'+(2*r)+'Z')
 const grid=around(4,square(10,10,4)+dot(24,10,1.85))
 const groups=[
  {name:'Фокус',id:0,items:[
   ['Сведение',motion('inward',around(4,p('M5 17V8Q5 5 8 5H17')))+square(24,24,5.6,true)],
   ['Матрица',motion('align',grid)+square(24,24,5.2,true)],
   ['Диафрагма',motion('iris',around(6,p('M14.5 7.55A19 19 0 0 1 31 6.34L17.75 20.4')))+dot(24,24,2.65)],
   ['Глубина',p('M24 2 44 13.5 24 25 4 13.5ZM4 23.5 24 35 44 23.5')+motion('layer',p('M4 33.5 24 45 44 33.5'))+solid('M24 9 32 13.5 24 18 16 13.5Z')],
   ['Резонанс',motion('field',p('M12 5C2 15 2 33 12 43M36 5C46 15 46 33 36 43M17 11C10 17 10 31 17 37M31 11C38 17 38 31 31 37'))+dot(24,24,4)]
  ]},
  {name:'Сон',id:12,items:[
   ['Полумесяц',p('M25 4.5A19.5 19.5 0 1 0 43.1 28A17.7 17.7 0 0 1 25 4.5Z')+motion('twinkle',star(33,11.4,7.5)+star(40.5,19.8,3.8))],
   ['Лунный свет',motion('rise',p('M9 22A15 15 0 0 1 39 22'))+p('M3 22H45M13 34H30M21 40H27')+motion('wave',p('M9 28H24M29 28H39'))],
   ['Орбита',p('M7 21.5A17.2 17.2 0 1 1 10 34')+motion('orbit',p('M12 20C4 26 0 32 3 35S19 36 32 27C39 22 43 18 45 14')+dot(35,24.8,3.1))+star(22,17,4.9)],
   ['Дрёма',p('M4 22Q24 43 44 22')+motion('lashes',p('M10 27.4 6 33M18.8 32 17.5 38M29.2 32 30.5 38M38 27.4 42 33'))+motion('dream',star(23,15,9)+star(33,8,3.8))],
   ['Прилив',motion('buoy',solid('M29 4A12 12 0 1 0 37 21A11.6 11.6 0 0 1 29 4Z'))+p('M4 31Q9 27 14 31T24 31T34 31T44 31')+motion('wave',p('M8 38Q12 35 16 38T24 38T32 38T40 38'))]
  ]}
 ]
 function icon(art){
  return '<svg class="sample" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+art+'</svg>'
 }
 const $=q=>document.querySelector(q), sheet=$('#sheet'),copy=$('.copy')
 const dialog=$('dialog'),frame=$('iframe'),mini=$('#mini')
 const selected=[-1,-1]
 let group=0,preview=0,ready=false
 const text=()=>groups.map(({name},g)=>name+' '+(selected[g]<0?'—':'№'+(selected[g]+1))).join('   ·   ')
 function update(){
  document.querySelectorAll('.row').forEach((row,g)=>{
   row.querySelectorAll('.option').forEach((b,i)=>b.setAttribute('aria-pressed',i===selected[g]))
  })
  $('output').textContent=text()
  copy.disabled=selected.includes(-1)
  copy.textContent='Скопировать выбор'
 }
 function apply(){
  if(!ready)return
  groups.forEach(({items,id},g)=>{
   const el=frame.contentDocument.querySelector('#modes [data-index="'+id+'"] svg')
   const i=g===group?preview:selected[g]
   if(el&&i>=0){
    el.innerHTML=items[i][1]
    el.classList.add('sample')
   }
  })
 }
 function tryIcon(i){
  preview=i
  for(const [j,b] of Array.from(mini.children).entries())b.setAttribute('aria-pressed',i===j)
  $('#choose').textContent='Выбрать №'+(i+1)
  apply()
 }
 frame.onload=()=>{
  const doc=frame.contentDocument
  if(!doc?.querySelector('#modes'))return
  const style=doc.createElement('style')
  style.textContent=$('#motion').textContent
  doc.head.append(style)
  ready=true
  apply()
 }
 function open(g){
  group=g;ready=false
  const {items,id,name}=groups[g]
  mini.replaceChildren()
  items.forEach(([label,art],i)=>{
   const b=document.createElement('button')
   b.innerHTML='<span>'+(i+1)+'</span>'+icon(art)
   b.setAttribute('aria-label',name+' '+(i+1)+' · '+label)
   b.onclick=()=>tryIcon(i)
   mini.append(b)
  })
  tryIcon(Math.max(0,selected[g]))
  frame.src='./?mode='+id
  dialog.showModal()
 }
 $('#back').onclick=()=>dialog.close()
 dialog.onclose=()=>{ready=false;frame.src='about:blank'}
 $('#choose').onclick=()=>{selected[group]=preview;update();dialog.close()}
 groups.forEach(({name,items},g)=>{
  const row=document.createElement('section')
  row.className='row'
  row.innerHTML='<div class="heading"><h2>'+name+'</h2><button class="try">Примерить в плеере <span>→</span></button></div><div class="options"></div>'
  row.querySelector('.try').onclick=()=>open(g)
  items.forEach(([label,art],i)=>{
   const b=document.createElement('button')
   b.className='option'
   b.innerHTML='<span class="number">0'+(i+1)+'</span><span class="drawing">'+icon(art)+'</span><span>'+label+'</span>'
   b.onclick=()=>{selected[g]=selected[g]===i?-1:i;update()}
   row.querySelector('.options').append(b)
  })
  sheet.append(row)
 })
 const sizes=document.querySelectorAll('.sizes button')
 sizes.forEach((b,i)=>b.onclick=()=>{
  document.body.classList.toggle('small',i===1)
  sizes.forEach(o=>o.setAttribute('aria-pressed',o===b))
 })
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(text());copy.textContent='Скопировано'}
  catch{const range=document.createRange();range.selectNodeContents($('output'));getSelection().removeAllRanges();getSelection().addRange(range);copy.textContent='Нажми Ctrl + C'}
 }
 update()
})()
