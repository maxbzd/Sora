'use strict'
;(()=>{
 // Each column moves as a unit, with a phase offset from the previous one.
 const ripple=Array.from({length:9},(_,i)=>{
  const x=4+i*5,y=24-6*Math.sin(i*Math.PI/4)
  const dots=Array.from({length:4},(_,j)=>
   '<circle cx="'+x+'" cy="'+(y+(j-1.5)*6.8)+'" r="1.52"/>'
  ).join('')
  return '<g class="ink" fill="currentColor" stroke="none" style="animation-delay:-'+(i*.26)+'s">'+dots+'</g>'
 }).join('')
 const tea='<path d="M6 20H36C36 32 31 39 21 39S6 32 6 20ZM36 22C48 19 46 33 34 32M7 43H36"/>'+
  '<path class="ink" d="M16 15C11 11 20 9 16 5"/><path class="ink" style="animation-delay:-1.3s" d="M25 15C20 11 29 9 25 5"/>'
 const star=x=>'<path transform="translate('+x+' 29) scale(6.6)" fill="currentColor" stroke="none" d="M0-1C.08-.25.18-.09.84 0C.18.09.08.25 0 1C-.08.25-.18.09-.84 0C-.18-.09-.08-.25 0-1Z"/>'
 const pendant=(x,y,length,ornament,delay)=>
  '<g class="ink" style="--inkTiming:4.8s ease-in-out;transform-origin:'+x+'px '+y+'px;animation-delay:-'+delay+'s">'+
  '<path d="M'+x+' '+y+'v'+length+'"/>'+ornament+'</g>'
 const mobile='<path d="M24 3V8M4 16Q24 0 44 16"/>'+
  pendant(7,14,10,star(7),0)+pendant(41,14,10,star(41),1.6)+
  pendant(24,8,15,'<path d="M24 23A10.6 10.6 0 1 0 33 41A11.4 11.4 0 0 1 24 23Z"/>',.8)
 const symbols=[
  'M5 17V8Q5 5 8 5H17M31 5H40Q43 5 43 8V17M43 31V40Q43 43 40 43H31M17 43H8Q5 43 5 40V31',
  'M4 24C22 24 13 6 32 6M4 33C31 33 17 15 44 15M16 42C35 42 26 24 44 24',
  'M3 12 10 7H38L45 12V36L38 41H10L3 36ZM3 12 15 19M45 12 33 19M3 36 15 29M45 36 33 29M15 19 18 17H30L33 19V29L30 31H18L15 29Z',
  'M4 10Q14 6 24 13Q34 6 44 10V36Q34 32 24 39Q14 32 4 36ZM24 13V39',
  'M4 24C4 8 14 10 24 24S44 40 44 24 34 8 24 24 4 40 4 24Z',
  'M9.9 20.2C-2.4 22.1 0 29.6 24 29.6S50.4 22.1 38.1 20.2',
  'M16.2 20Q11 14 4 15Q4 36 24 40M31.8 20Q37 14 44 15Q44 36 24 40M24 6Q8 23 24 40Q40 23 24 6Z',
  'M21 43V38L8 28Q5 26 5 22V10Q11 10 11 20L18 26M11 20Q14 17 18 21L23 26',
  'M7 24C7 5 41 5 41 24Q44 41 24 41Q4 41 7 24ZM8 19A6.7 6.7 0 1 1 17 11M12 24Q15 28 18 24M40 19A6.7 6.7 0 1 0 31 11M36 24Q33 28 30 24',
  'M24 4 34 20H14Z',
  'M11 37C-2 13 21 8 41 5C41 28 33 44 11 37ZM5 43 32 15M15 32V21M21 26H31',
  ripple,
  'M25 4.5A19.6 19.6 0 1 0 39 38.5A18.55 18.55 0 0 1 25 4.5Z',
  'M11 28A8 8 0 0 1 11 12A12 12 0 0 1 34 15A7 7 0 1 1 37 28',
  tea,
  mobile
 ]
 function glyph(i){
  if(typeof solfeggio!=='undefined'&&i===solfeggio.id)return '<svg class="glyph" aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8" style="--gesture:resonateInk">'+
   '<path d="M15 5V21a9 9 0 1 0 18 0V5M24 30V41"/><circle cx="24" cy="42" r="2" fill="currentColor"/>'+
   '<path class="ink" d="M9 9Q5 15 9 21M39 9Q43 15 39 21M4 6Q-1 15 4 24M44 6Q49 15 44 24"/></svg>'
  if(!symbols[i])return originalEmblem(i)
  const gesture=['focusInk','currentInk','pinInk','readInk','loopInk','tiltInk','lotusInk','careInk','snoutInk','liftInk','stemInk','rippleInk','moonInk','rainInk','steamInk','swingInk'][i]
  const paths=i===0
   ? '<path class="ink" d="'+symbols[0]+'"/><rect x="18.4" y="18.4" width="11.2" height="11.2" fill="currentColor" stroke="none"/>'
   : i===1||i===2
   ? '<path d="'+symbols[i]+'"/><circle class="ink" cx="24" cy="24" r="'+(i===1?2.85:2.45)+'" fill="currentColor" stroke="none"/>'
   : i===3
   ? '<path d="'+symbols[i]+'"/><path class="ink" d="M9 17Q14 16 19 19M9 24Q14 23 19 26M29 19Q34 16 39 17M29 26Q34 23 39 24"/>'
   : i===4
   ? '<path d="'+symbols[i]+'"/><path class="ink" style="--inkTiming:5s linear" pathLength="100" stroke-width="6.1" stroke-dasharray=".01 99.99" d="'+symbols[i]+'"/>'
   : i===5
   ? '<circle cx="24" cy="24" r="14.6"/><g class="ink"><path transform="rotate(-30 24 24)" d="'+symbols[i]+'"/></g>'
   : i===7
   ? '<path d="'+symbols[i]+'"/><path transform="translate(48 0) scale(-1 1)" d="'+symbols[i]+'"/><g class="ink"><path transform="translate(24 11) scale(8.8)" fill="currentColor" stroke="none" d="M0-1C.08-.25.18-.09.84 0C.18.09.08.25 0 1C-.08.25-.18.09-.84 0C-.18-.09-.08-.25 0-1Z"/></g>'
   : i===8
   ? '<path d="'+symbols[i]+'"/><path class="ink" fill="currentColor" stroke="none" d="M20 31Q24 29 28 31Q24 38 20 31Z"/>'
   : i===9
   ? '<path d="M5 25h16v16h-16Z"/><circle cx="34" cy="33" r="8"/><path class="ink" d="'+symbols[i]+'"/>'
   : i===10
   ? '<path class="ink" style="transform-origin:5px 43px" d="'+symbols[i]+'"/>'
   : i===11||i===14||i===15
   ? symbols[i]
   : i===13
   ? '<path d="'+symbols[i]+'"/>'+['M17 27 13 37','M25 29 20 41','M32 27 28 37'].map((d,j)=>
      '<path class="ink" style="animation-delay:-'+(j*1.04)+'s" d="'+d+'"/>').join('')
   : i===12
   ? '<path class="ink" stroke-width="1.62" d="'+symbols[12]+'"/>'
   : '<path class="ink" d="'+symbols[i]+'"/>'
  return '<svg style="--gesture:'+gesture+'" class="glyph"  viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths+'</svg>'
 }
 // Reuse the symbols in the library and the scene switcher.
 const originalEmblem=emblem
 emblem=glyph
})()
