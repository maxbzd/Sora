'use strict'
;(()=>{
 const symbols=[
  'M5 17V8Q5 5 8 5H17M31 5H40Q43 5 43 8V17M43 31V40Q43 43 40 43H31M17 43H8Q5 43 5 40V31',
  'M5 24A19 19 0 0 1 37 10M43 24A19 19 0 0 1 11 38M12 24A12 12 0 0 0 32 33M36 24A12 12 0 0 0 16 15M21 24H27',
  'M24 3 42 13V35L24 45 6 35V13ZM24 13 34 19V29L24 35 14 29V19Z',
  'M6 8H42M6 18H32M6 28H42M6 38H24',
  'M24 24C-3-13-3 61 24 24C51-13 51 61 24 24Z',
  'M24 4A8 20 0 1 0 24 44A8 20 0 1 0 24 4 M4 24A20 8 0 1 0 44 24A20 8 0 1 0 4 24',
  'M5 9Q24 2 43 9M5 19C17 10 31 28 43 19M5 29C17 20 31 38 43 29M5 39Q24 32 43 39',
  'M24 4V16M16 27A8 3 0 1 0 32 27A8 3 0 1 0 16 27M10 23A19 9 0 1 0 38 23',
  'M38 10A20 20 0 1 0 44 24M34 15A13 13 0 1 0 37 24M24 18A6 6 0 1 0 30 24',
  'M24 4 44 39H4ZM24 14 39 29 24 44 9 29Z',
  'M7 42Q7 27 15 20M19 42Q18 20 32 9M31 42Q31 29 42 23',
  'M5 19V29M11 13V35M17 18V30M23 4V44M29 10V38M35 18V30M41 14V34',
  'M25 4.5A19.6 19.6 0 1 0 39 38.5A18.55 18.55 0 0 1 25 4.5Z',
  'M16 8 11 20M29 3 21 23M40 10 35 22M4 35a20 7 0 1 0 40 0a20 7 0 1 0 -40 0M14 35a10 3 0 1 0 20 0a10 3 0 1 0 -20 0',
  'M8 24A16 16 0 0 1 40 24M11 15H37M9 20H39M3 25H45M11 31H27M31 31H38M15 36H34M21 41H28',
  'M5 17Q24 0 43 17M24 3V8M8 15V23M24 9V29M40 15V23M8 23Q8 29 13 29Q8 29 8 35Q8 29 3 29Q8 29 8 23ZM24 29Q24 37 31 37Q24 37 24 45Q24 37 17 37Q24 37 24 29ZM40 23Q40 29 45 29Q40 29 40 35Q40 29 35 29Q40 29 40 23Z'
 ]
 function glyph(i){
  if(!symbols[i])return originalEmblem(i)
  const gesture=['focusInk','turnInk','expandInk','breatheInk','rollInk','turnInk','breatheInk','floatInk','turnInk','rollInk','floatInk','breatheInk','moonInk','floatInk','breatheInk','floatInk'][i]
  const paths=i===14||i===15
   ? '<path class="ink" d="'+symbols[i]+'"/>'
   : i===0
   ? '<path class="ink" d="'+symbols[0]+'"/><rect x="18.4" y="18.4" width="11.2" height="11.2" fill="currentColor" stroke="none"/>'
   : i===10
   ? '<path class="ink" d="'+symbols[10]+'"/><path stroke-width="3.5" d="M15 20l2-2M32 9l3-2M42 23l2-1"/>'
   : i===11
   ? '<g class="ink" stroke-dasharray=".1 5.1" stroke-width="2.65"><path d="M4 16Q14 4 24 12T44 8M4 25Q14 13 24 21T44 17M4 34Q14 22 24 30T44 26M4 43Q14 31 24 39T44 35"/></g>'
   : i===12
   ? '<path class="ink" stroke-width="1.62" d="'+symbols[12]+'"/>'
   : symbols[i].split(/(?=M)/).map((d,j)=>'<path class="'+(j%2===0?'ink':'')+'" d="'+d+'"/>').join('')
  return '<svg style="--gesture:'+gesture+'" class="glyph"  viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths+'</svg>'
 }
 // Reuse the symbols in the library and the scene switcher.
 const originalEmblem=emblem
 emblem=glyph
})()
