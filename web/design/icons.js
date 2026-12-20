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
 const mirror=art=>art+'<g transform="translate(48 0) scale(-1 1)">'+art+'</g>'
 const pendulums=[19,30,38,35,23].map((y,i)=>{
  const x=6+9*i
  return '<g class="pendulum" style="transform-origin:'+x+'px 8px;animation-delay:-'+(.29*i)+'s">'+
   p('M'+x+' 8V'+(y-2.6))+(i===2?dot:ring)(x,y,2.65)+'</g>'
 }).join('')
 const snow=around(6,p('M24 3V17M18.8 8.5 24 13 29.2 8.5'))
 const rest=[
  {name:'Покой',id:6,items:[
   ['Дыхание',motion('bloom',around(8,p('M24 19C21 16 17.5 3.5 24 3.5S27 16 24 19Z')))],
   ['Лотос',motion('lotus',mirror(p('M16.2 20Q11 14 4 15Q4 36 24 40'))+p('M24 6Q8 23 24 40Q40 23 24 6Z'))],
   ['Баланс',p('M5 38C5 32 16 31 24 31S43 32 43 38S5 44 5 38ZM11 24C11 19 18 17.5 24 17.5S37 19 37 24S11 29 11 24Z')+motion('poise',ring(24,9,4.5))],
   ['Тишина',motion('settle',p('M4 17Q24 39 44 17M8 30 12 24M17 35 19 27.3M31 35 29 27.3M40 30 36 24'))+star(24,10,5.2)],
   ['Штиль',motion('float',ring(24,15,8.2))+p('M3 26Q24 36 45 26M10 36Q24 43 38 36')]
  ]},
  {name:'Восстановление',id:7,items:[
   ['Маятники',pendulums],
   ['Росток',p('M5 25A19 19 0 0 0 43 25M24 37V23')+motion('sprout',p('M24 25Q8 26 7 12Q22 11 24 25ZM24 20Q23 5 40 4Q39 19 24 20Z'))],
   ['Обновление',motion('renew',p('M39 12A19 19 0 1 0 43 25M39 4V12H30'))+star(24,24,9.8)],
   ['Ритм',p('M24 42C18 36 4 26 4 17C4 6 17 3 24 13C31 3 44 6 44 17C44 26 30 36 24 42Z')+motion('beat',p('M13 24H18L21 17L25 30L29 21L31 24H35'))],
   ['Забота',mirror(p('M21 43V38L8 28Q5 26 5 22V10Q11 10 11 20L18 26M11 20Q14 17 18 21L23 26'))+motion('float',star(24,11,8.8))]
  ]},
  {name:'Спячка',id:8,items:[
   ['Кристалл',motion('frost',snow+p('M24 17 30.06 20.5V27.5L24 31 17.94 27.5V20.5Z'))],
   ['Медведь',p('M7 24C7 5 41 5 41 24Q44 41 24 41Q4 41 7 24Z')+mirror(p('M8 19A6.7 6.7 0 1 1 17 11M12 24Q15 28 18 24'))+motion('snout',solid('M20 31Q24 29 28 31Q24 38 20 31Z'))],
   ['Мороз',p('M24 4A20 20 0 1 0 43 29A18 18 0 0 1 24 4Z')+motion('flurry',p('M35 6.4V21.6M28.42 10.2 41.58 17.8M28.42 17.8 41.58 10.2'))],
   ['Сугроб',p('M3 34Q10 27 20 32T45 30M9 41Q15 37 23 40T39 39')+motion('snowfall','<g stroke-width="2.8" transform="translate(24 15) scale(.6) translate(-24 -24)">'+around(6,p('M24 3V24M17 8 24 14 31 8'))+'</g>')],
   ['Ночлег',p('M3 26 20 10 37 26M8 22V39H32V22M16 39V29H24V39')+motion('cabin',star(37,10,7.8))]
  ]}
 ]
 // A single delayed group per column keeps the moving dots evenly spaced.
 const stagger=(name,i,art)=>'<g class="'+name+'" style="animation-delay:-'+(i*.26)+'s">'+art+'</g>'
 const series=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('')
 const ribbon=series(9,i=>{
  const x=4+i*5,y=24-6*Math.sin(i*Math.PI/4)
  return stagger('ripple',i,series(4,j=>dot(x,y+(j-1.5)*6.8,1.52)))
 })
 const grain=series(7,i=>{
  const half=[1,2,3,3,3,2,1][i]
  return stagger('grain',i,series(2*half+1,j=>dot(24+6.1*(i-3),24+6.1*(j-half),.93+i*.21)))
 })
 const levels=[6,13,8,19,12,5,9].map((h,i)=>{
  const x=6+i*6
  return stagger('meter',i,p('M'+x+' '+(24-h)+'V'+(24+h)))
 }).join('')
 const nature=[
  {name:'Игра форм',id:9,items:[
   ['Траектория',ring(14,26,10)+p('M3 36H45L34.5 16 24 36')+motion('marble',dot(14,10.6,3.35))],
   ['Конструктор',square(13,33,8)+ring(34,33,8)+motion('lift',p('M24 4 34 20H14Z'))],
   ['Лиса',p('M5 6 17 16H31L43 6 41 26 24 43 7 26ZM7 26 17 16 24 39 31 16 41 26')+motion('blink',mirror(dot(14.5,25,1.85)))+solid('M19.5 38H28.5L24 43Z')],
   ['Кубик',p('M24 3 42 13V34L24 45 6 34V13ZM6 13 24 24 42 13M24 24V45')+motion('pip',dot(24,13,2.6))+dot(12,23.5,1.8)+dot(18,33.5,1.8)+dot(30,35,1.8)+dot(36,23,1.8)+dot(33,29,1.8)],
   ['Качели',p('M24 26 33 42H15Z')+motion('seesaw',p('M3 31 45 21')+'<g transform="rotate(-13.39 24 26)">'+ring(11,19,6)+motion('block',square(37,13,5.7))+'</g>')]
  ]},
  {name:'Природа',id:10,items:[
   ['Луг',motion('meadow',p('M9 42Q9 25 4.5 17M19 42Q19 19 25 6M29 42Q31 26 40 17')+dot(4.5,17,2.4)+dot(25,6,2.4)+dot(40,17,2.4))],
   ['Лист',motion('stem',p('M11 37C-2 13 21 8 41 5C41 28 33 44 11 37ZM5 43 32 15M15 32V21M21 26H31'))],
   ['Бор',p('M17 5 6 22H12L3 35H31L22 22H28ZM17 35V43M28.2 27.35 36 15 45 34H30.31M36 34V40')+motion('sunlit',ring(35,7,3.6))],
   ['Долина',motion('sunlit',ring(34,13,6))+p('M3 32 15 15 26 30M4 41Q22 29 45 27M23 41Q35 35 44 35')],
   ['Бабочка',motion('wings',mirror(p('M24 24C19 13 4 2 4 12Q4 23 13 25C0 34 13 49 24 28M13 25 24 26')))+p('M24 19V33M20 9Q24 13 24 19Q24 13 28 9')]
  ]},
  {name:'Цветные шумы',id:11,items:[
   ['Рябь',ribbon],
   ['Спектр',levels],
   ['Зерно',grain],
   ['Призма',p('M3 24H45M22 5 40 40H4Z')+motion('prism',p('M44 13 20 24 44 35'))],
   ['Частоты',p('M3 24H45')+motion('sine',p('M3 24C11 24 10 5 17 5S23 43 31 43 37 24 45 24'))+motion('overtone',p('M3 24Q13 44 24 24T45 24'))]
  ]}
 ]
 // Draw the track and guide its light with the same coordinates.
 const travel=(track,r)=>p(track)+'<path class="traveller" pathLength="100" stroke-width="'+2*r+'" stroke-dasharray=".01 99.99" d="'+track+'"/>'
 const loop='M4 24C4 8 14 10 24 24S44 40 44 24 34 8 24 24 4 40 4 24Z'
 const plane='M45 24A21 7.6 0 1 1 3 24A21 7.6 0 1 1 45 24Z'
 const atom=series(3,i=>'<g transform="rotate('+(i*120-10)+' 24 24)">'+travel(plane,2.35)+'</g>')
 const spatial=[
  {name:'8D Одиссея',id:4,items:[
   ['Петля',travel(loop,3.05)],
   ['Наушники',p('M5 30V24A19 19 0 0 1 43 24V30')+mirror(p('M5 27Q5 24 12 24V40Q5 40 5 35Z'))+motion('stereo',p('M19 24V32M24 18V38M29 22V34'))],
   ['Восьмёрка',p('M24 24C9 18 10 4 24 4S39 18 24 24 9 44 24 44 39 30 24 24Z')+motion('exchange',dot(24,14,2.4)+dot(24,34,2.4))],
   ['Панорама',mirror(p('M9 8Q-2 24 9 40M15 14Q8 24 15 34'))+motion('pan',dot(24,24,3.7))],
   ['Эхо',motion('echo',p('M6 17Q1 24 6 31M13 11Q2 24 13 37M21 6C9 15 9 33 21 42'))+'<ellipse cx="32" cy="24" rx="10" ry="20"/>'+motion('pulseDot',dot(32,24,3.55))]
  ]},
  {name:'Орбита',id:5,items:[
   ['Атом',atom+dot(24,24,2.9)],
   ['Сатурн',ring(24,24,14.6)+motion('tilt','<g transform="rotate(-30 24 24)">'+p('M9.9 20.2C-2.4 22.1 0 29.6 24 29.6S50.4 22.1 38.1 20.2')+'</g>')],
   ['Спутники',dot(24,24,3)+ring(24,24,11)+ring(24,24,20)+motion('innerMoon',dot(13,24,2.7))+motion('outerMoon',dot(40,12,3.25))],
   ['Комета',ring(24,24,9)+motion('comet',p('M4 23A20 20 0 0 1 34 6.68M44 25A20 20 0 0 1 14 41.32')+star(41.3,14,6.2)+dot(6.7,34,2.8))],
   ['Система',motion('system',around(3,ring(24,8,4.35)+p('M31 9.6A16 16 0 0 1 40 25')))+ring(24,24,4.6)]
  ]},
  {name:'Дождь за окном',id:13,items:[
   ['Круги',motion('surface',p('M17 28A20 7 0 1 0 31 28'))+'<ellipse cx="24" cy="34.5" rx="10" ry="2.6"/>'+motion('fall',p('M28 4 24 23'))+motion('drizzle',p('M12 9 10 18M40 12 38 21'))],
   ['Ливень',p('M11 28A8 8 0 0 1 11 12A12 12 0 0 1 34 15A7 7 0 1 1 37 28')+stagger('drizzle',0,p('M17 27 13 37'))+stagger('drizzle',4,p('M25 29 20 41'))+stagger('drizzle',8,p('M32 27 28 37'))],
   ['За стеклом',p('M3 41H45M7 41V6H41V41M24 6V41')+motion('drizzle',p('M17 12 13 22M35 18 31 28'))+motion('impact',p('M18 26 16 31M32 10 30 15'))],
   ['Капля',p('M24 3C20 11 9 20 9 29A15 15 0 0 0 39 29C39 20 28 11 24 3Z')+motion('glint',p('M15 29Q16 37 23 38'))],
   ['Зонт',p('M24 10V7M4 28C4 4 44 4 44 28Q39 22 34 28Q29 22 24 28Q19 22 14 28Q9 22 4 28ZM24 28V39A5 5 0 0 0 34 39')+motion('shower',p('M9 4 7 9M44 4 42 9'))]
  ]}
 ]
 const pendant=(x,y,length,ornament,delay)=>'<g class="pendant" style="transform-origin:'+x+'px '+y+'px;animation-delay:-'+delay+'s">'+p('M'+x+' '+y+'v'+length)+ornament+'</g>'
 const mobile=p('M24 3V8M4 16Q24 0 44 16')+
  pendant(7,14,10,star(7,29,6.6),0)+pendant(41,14,10,star(41,29,6.6),1.6)+
  pendant(24,8,15,p('M24 23A10.6 10.6 0 1 0 33 41A11.4 11.4 0 0 1 24 23Z'),.8)
 const evening=[
  {name:'Вечерний покой',id:14,items:[
   ['Закат',motion('dusk',p('M8 24A16 16 0 0 1 40 24M11.5 14H36.5M8.8 19H39.2'))+p('M3 24H45M10 30H25M30 30H38M20 41H28')+motion('gleam',p('M14 35.5H32'))],
   ['Чай',p('M6 20H36C36 32 31 39 21 39S6 32 6 20ZM36 22C48 19 46 33 34 32M7 43H36')+stagger('steam',0,p('M16 15C11 11 20 9 16 5'))+stagger('steam',5,p('M25 15C20 11 29 9 25 5'))],
   ['Сумерки',p('M3 32 15 16 29 34M24 27 31 21 45 35M5 39H43')+motion('duskStar',star(32,10,8.2))],
   ['Свеча',p('M15 42V22H33V42M9 42H39M24 22V18')+motion('flame',p('M25 3C25 9 18 9 19 14C20 21 36 19 25 3Z'))],
   ['Кот',p('M5 30C4 20 13 11 22.6 13.3M20 22 24 9 31 16 39 13 42 24Q42 34 30 34Q20 34 20 22ZM25 24Q27 27 29 24M34 24Q36 27 38 24')+motion('tail',p('M15 24C4 21 0 39 14 39H29Q36 39 38 35'))]
  ]},
  {name:'Колыбельная',id:15,items:[
   ['Мобиль',mobile],
   ['Люлька',motion('rocker',p('M4 21H44Q41 35 24 35T4 21ZM17 34 14 40M31 34 34 40M6 37Q24 48 42 37M5 21Q5 7 18 5L24 21'))+motion('lullStar',star(35,11,7.6))],
   ['Мелодия',motion('melody',p('M17 34V12L40 6V29M17 19 40 13')+'<ellipse cx="11" cy="34" rx="6" ry="5"/><ellipse cx="34" cy="29" rx="6" ry="5"/>')+star(26,40,5.8)],
   ['Зайка',p('M15 21C2-1 18-3 21 19H27C30-3 46-1 33 21C48 31 39 43 24 43S0 31 15 21Z')+mirror(p('M13 29Q16 33 19 29'))+motion('nose',solid('M20.5 34Q24 32 27.5 34Q24 40 20.5 34Z'))],
   ['Облако',p('M13 41A10 10 0 0 1 12 21A12 12 0 0 1 35 23A9 9 0 1 1 36 41Z')+mirror(p('M13 29Q16 33 19 29'))+motion('cloudStar',star(39,10,7.4))]
  ]}
 ]
 const set=new URLSearchParams(location.search).get('set')
 const collections=new Map([['study',current],['first',original],['rest',rest],['nature',nature],['space',spatial],['evening',evening]])
 const collection=collections.has(set)?set:'study'
 const groups=collections.get(collection)
 function icon(art){
  return '<svg class="sample" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+art+'</svg>'
 }
 const $=q=>document.querySelector(q), sheet=$('#sheet'),copy=$('.copy')
 const dialog=$('dialog'),frame=$('iframe'),mini=$('#mini')
 const key='sona.icons.'+collection+'.v1'
 const selected=groups.map(()=>-1)
 try{
  const saved=JSON.parse(localStorage.getItem(key))
  selected.forEach((_,i)=>{if(Number.isInteger(saved?.[i])&&saved[i]>=0&&saved[i]<5)selected[i]=saved[i]})
 }catch{}
 const strip=$('#strip')
 strip.hidden=groups===original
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
   strip.innerHTML=[0,...groups.map(g=>g.id),12].map((id,position)=>{
    const g=position-1
    const item=groups[g]?.items[row===g?option:selected[g]]
    const name=id===0?'Фокус':id===12?'Сон':groups[g].name
    const title=item?name+' · '+item[0]:name
    return '<span class="'+(row>=0&&g===row?'checking':'')+'" title="'+title+'" aria-label="'+title+'" role="img">'+(item?icon(item[1]):emblem(id))+'</span>'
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
