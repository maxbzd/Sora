'use strict'
// Small, independent illustrations. Opening the menu never touches the player canvas.
const scenarioSections=(()=>{
 const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('')
 const line=(d,a=1,w=1)=>'<path d="'+d+'" opacity="'+a+'" stroke-width="'+w+'"/>'
 const point=(x,y,r,a=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" opacity="'+a+'" fill="currentColor" stroke="none"/>'
 const layer=(name,art)=>'<g class="'+name+'">'+art+'</g>'
 const scene=art=>'<svg class="sceneArt" viewBox="0 0 280 116" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+art+'</svg>'

 // Stacked planes with a common vanishing grid.
 const work=scene(
  repeat(13,i=>repeat(7,j=>{
   const x=20+i*20,y=32+j*10
   return point(x,y,.7,Math.max(0,.38-Math.abs(i-6)*.04-Math.abs(j-3)*.045))
  }))+
  line('M12 60 140 110 268 60M12 80 140 30 268 80',.17,.7)+
  repeat(5,i=>{
   const y=83-i*12
   return layer('plane'+i,line('M79 '+y+'l61 -24 61 24 -61 24Z',[.18,.32,.48,.7,1][i],i===4?1.35:1)+
    (i===4?point(79,y,2)+point(201,y,2)+point(140,y-24,1.7)+point(140,y+24,2):''))
  })
 )

 // Phase-shifted strands taper together at the two ends of the wave.
 const rest=scene(repeat(17,i=>{
  const f=(i-8)/8
  const path=repeat(71,j=>{
   const u=j*Math.PI/70
   const y=58-Math.sin(u)*(46*Math.sin(2*u+f*.94)-f*9)
   return (j?'L':'M')+4*j+' '+y.toFixed(2)
  })
  return layer(i%4===0?'strand':'silk',line(path,.33+.52*(1-Math.abs(f)),.96))
 }))

 const night=scene(
  [[24,48],[49,35],[72,68],[80,17],[96,42],[117,9],[162,58],[174,26],[199,45],[212,14],[220,63],[244,38],[232,25],[106,62],[60,62],[160,18]]
   .map(([x,y],i)=>point(x,y,i%3===0?1.15:.75,.48+i%4*.12)).join('')+
  layer('stars',line('M69 29v10m-4-5h8M193 55v6m-3-3h6M160 33v8m-4-4h8',.88,1.1))+
  layer('crescent',line('M147 14A30 30 0 1 0 169 61A28 28 0 0 1 147 14Z',1,1.35))+
  line('M9 78H271M49 83H91M192 88H229M62 95H80',.36,.85)+
  layer('reflection',line('M107 78H175M119 83H161M112 88H142M148 88H155M127 93H158M134 99H144M138 104H145',.8))
 )
 return [
  {key:'work',name:'Фокус и дела',art:work,ids:[16,17,18,28,26,25]},
  {key:'rest',name:'Отдых и забота',art:rest,ids:[19,30,27,24,21,32]},
  {key:'sleep',name:'Сон и пробуждение',art:night,ids:[29,22,23,31,20]}
 ]
})()
