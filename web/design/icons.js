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
 const original=[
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
 // Artwork uses the same 48-unit grid as the main player.
 const current=[
  {name:'Поток',id:1,items:[
   ['Нити',p('M3 19C10 19 11 9 17 9S25 39 31 39S38 29 45 29M3 29C11 37 17 30 24 24S37 11 45 19')+motion('crossing',dot(24,24,3.2))],
   ['Течение',p('M4 24C22 24 13 6 32 6M4 33C31 33 17 15 44 15M16 42C35 42 26 24 44 24')+motion('drift',dot(24,24,2.85))],
   ['Вихрь',motion('whirl',around(3,p('M24 3C39 3 48 21 38 31C32 37 22 36 19 28')))+dot(24,24,2.35)],
   ['Русло',p('M4 6C18 6 14 17 24 17S30 6 44 6M4 42C18 42 14 31 24 31S30 42 44 42M3 24H45')+motion('through',dot(20,24,3))],
   ['Волна',p('M3 31C13 31 9 8 17 8S23 40 31 40S36 17 45 17')+motion('crest',p('M3 39Q13 39 15 29M33 19Q36 9 45 9'))]
  ]},
  {name:'Глубокий фокус',id:2,items:[
   ['Тоннель',p('M3 12 10 7H38L45 12V36L38 41H10L3 36ZM3 12 15 19M45 12 33 19M3 36 15 29M45 36 33 29M15 19 18 17H30L33 19V29L30 31H18L15 29Z')+motion('pin',dot(24,24,2.45))],
   ['Вглубь',around(4,p('M4 15V7Q4 4 7 4H15'))+motion('depth',square(24,24,12))+square(24,24,4.45,true)],
   ['Линза',ring(24,24,20)+motion('depth',around(2,p('M13 30A12.5 12.5 0 0 1 30 13')))+dot(24,24,4.05)],
   ['Слои',p('M4 14 24 4 44 14 24 24ZM4 24 24 34 44 24')+motion('layer',p('M4 34 24 44 44 34'))+solid('M18 14 24 11 30 14 24 17Z')],
   ['Портал',p('M5 42V23A19 19 0 0 1 43 23V42M12 42V23A12 12 0 0 1 36 23V42M19 42V23A5 5 0 0 1 29 23V42')+motion('pin',dot(24,33,2.15))]
  ]},
  {name:'Учёба',id:3,items:[
   ['Разворот',p('M4 10Q14 6 24 13Q34 6 44 10V36Q34 32 24 39Q14 32 4 36ZM24 13V39')+motion('read',p('M9 17Q14 16 19 19M9 24Q14 23 19 26M29 19Q34 16 39 17M29 26Q34 23 39 24'))],
   ['Страница',p('M24 41Q15 34 4 36V11Q15 9 24 16V41Q33 34 44 36V15Q41 14 37 14')+motion('leaf',p('M24 16Q27 8 37 4V29Q28 33 24 41'))],
   ['Закладка',p('M8 38V11Q8 5 14 5H40V33H13A5 5 0 0 0 13 43H40M37 33V43M15 5V33')+motion('tab',p('M23 5V22L28 18L33 22V5'))],
   ['Конспект',p('M24 42H7V6H35V12M13 14H25M13 21H21M13 28H17')+motion('write',p('M22 38 24 31 39 16 44 21 29 36ZM35 20 40 25'))],
   ['Академия',p('M2 17 24 6 46 17 24 28ZM11 22V34Q24 45 37 34V22')+motion('tassel',p('M44 18V33')+dot(44,34,2.12))]
  ]}
 ]
 const groups=new URLSearchParams(location.search).get('set')==='first'?original:current
 function icon(art){
  return '<svg class="sample" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+art+'</svg>'
 }
 const $=q=>document.querySelector(q), sheet=$('#sheet'),copy=$('.copy')
 const dialog=$('dialog'),frame=$('iframe'),mini=$('#mini')
 const key=groups===current?'sona.icons.study.v1':'sona.icons.first.v1'
 const selected=groups.map(()=>-1)
 try{
  const saved=JSON.parse(localStorage.getItem(key))
  selected.forEach((_,i)=>{if(Number.isInteger(saved?.[i])&&saved[i]>=0&&saved[i]<5)selected[i]=saved[i]})
 }catch{}
 const strip=$('#strip')
 strip.hidden=groups!==current
 let group=0,preview=0,ready=false
 const defaults=new Map()
 const text=()=>groups.map(({name},g)=>name+' '+(selected[g]<0?'—':'№'+(selected[g]+1))).join('   ·   ')
 function update(){
  document.querySelectorAll('.row').forEach((row,g)=>{
   row.querySelectorAll('.option').forEach((b,i)=>b.setAttribute('aria-pressed',i===selected[g]))
  })
  try{localStorage.setItem(key,JSON.stringify(selected))}catch{}
  showStrip()
  $('output').textContent=text()
  copy.disabled=selected.includes(-1)
  copy.textContent='Скопировать выбор'
 }
 function showStrip(row=-1,option=-1){
  if(!strip.hidden){
   strip.innerHTML=[0,1,2,3,12].map((id)=>{
    const item=groups[id-1]?.items[row===id-1?option:selected[id-1]]
    const name=id===0?'Фокус':id===12?'Сон':groups[id-1].name
    const title=item?name+' · '+item[0]:name
    return '<span class="'+(row>=0&&id===row+1?'checking':'')+'" title="'+title+'" aria-label="'+title+'" role="img">'+(item?icon(item[1]):emblem(id))+'</span>'
   }).join('')
  }
 }
 function apply(){
  if(!ready)return
  groups.forEach(({items,id},g)=>{
   const el=frame.contentDocument.querySelector('#modes [data-index="'+id+'"] svg')
   const i=g===group?preview:selected[g]
   if(!el)return
   if(!defaults.has(id))defaults.set(id,el.innerHTML)
   el.innerHTML=i<0?defaults.get(id):items[i][1]
   el.classList.toggle('sample',i>=0)
  })
 }
 function tryIcon(i){
  preview=i
  for(const [j,b] of Array.from(mini.children).entries())b.setAttribute('aria-pressed',i===j)
  $('#choose').textContent='Выбрать №'+(i+1)
  $('#choose').setAttribute('aria-label',groups[group].name+' · Выбрать №'+(i+1))
  apply()
 }
 frame.onload=()=>{
  const doc=frame.contentDocument
  if(!doc?.querySelector('#modes'))return
  const style=doc.createElement('style')
  style.textContent=$('#motion').textContent
  doc.head.append(style)
  defaults.clear()
  ready=true
  apply()
  const modes=doc.querySelector('#modes')
  // Follow mode changes inside the player without interrupting playback.
  const observer=new MutationObserver(()=>{
   const id=Number(modes.querySelector('[aria-pressed=true]')?.dataset.index)
   const g=groups.findIndex(item=>item.id===id)
   if(g!==-1 && g!==group)populate(g)
  })
  observer.observe(modes,{subtree:true,attributes:true,attributeFilter:['aria-pressed']})
 }
 function populate(g){
  group=g
  const {items,name}=groups[g]
  mini.replaceChildren()
  items.forEach(([label,art],i)=>{
   const b=document.createElement('button')
   b.innerHTML='<span>'+(i+1)+'</span>'+icon(art)
   b.setAttribute('aria-label',name+' '+(i+1)+' · '+label)
   b.onclick=()=>tryIcon(i)
   mini.append(b)
  })
  tryIcon(Math.max(0,selected[g]))
 }
 function open(g){
  ready=false
  populate(g)
  frame.src='./?mode='+groups[g].id
  dialog.showModal()
 }
 $('#back').onclick=()=>dialog.close()
 dialog.onclose=()=>{ready=false;frame.src='about:blank'}
 $('#choose').onclick=()=>{selected[group]=preview;update();dialog.close()}
 groups.forEach(({name,items},g)=>{
  const row=document.createElement('section')
  row.className='row'
  row.innerHTML='<div class="heading"><h2>'+name+'</h2><button class="try">Примерить в плеере <span>→</span></button></div><div class="options"></div>'
  row.setAttribute('aria-label',name)
  row.querySelector('.try').setAttribute('aria-label','Примерить в плеере · '+name)
  row.querySelector('.try').onclick=()=>open(g)
  items.forEach(([label,art],i)=>{
   const b=document.createElement('button')
   b.className='option'
   b.setAttribute('aria-label',name+' '+(i+1)+' · '+label)
   b.innerHTML='<span class="drawing">'+icon(art)+'</span><span class="caption"><span class="number">0'+(i+1)+'</span>'+label+'</span>'
   b.onpointerenter=e=>{if(e.pointerType==='mouse')showStrip(g,i)}
   b.onpointerleave=()=>showStrip()
   b.onfocus=()=>{if(b.matches(':focus-visible'))showStrip(g,i)}
   b.onblur=()=>showStrip()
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
