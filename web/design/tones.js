'use strict'
// Keep the original scenario IDs and recording manifest stable. These voices
// are synthesized locally, so their persistent keys are not network paths.
const solfeggio=(()=>{
 const frequencies=[174,285,396,417,528,639,741,852,963]
 const takes=frequencies.map((hz,i)=>({hz,n:i+1,file:'tone:'+hz,label:hz+' Гц'}))
 function sound(u,take){
  const hz=take.hz
  const start=ctx.currentTime
  // A centered sine, with slowly breathing octave and fifth resonances.
  // All partials are pitch-locked. No scheduling loop or background timers.
  const partials=[[1,.064,0],[.5,.046,-.26],[.75,.027,.38],[1.5,.013,-.56],[2,.008,.55],[.25,.031,0]]
  for(const [ratio,level,pan] of partials){
   if(hz*ratio<65)continue
   const voice=ctx.createOscillator(),amp=ctx.createGain(),place=ctx.createStereoPanner()
   const gain=level*Math.min(1,Math.sqrt(528/hz))
   voice.frequency.value=hz*ratio
   amp.gain.value=gain
   place.pan.value=pan
   voice.connect(amp).connect(place).connect(u.bus)
   if(ratio!==1){
    const breath=ctx.createOscillator(),depth=ctx.createGain()
    breath.frequency.value=.033+.042*ratio
    depth.gain.value=.46*gain
    breath.connect(depth).connect(amp.gain)
    breath.start(start)
    u.sources.push(breath)
   }
   voice.start(start)
   u.sources.push(voice)
  }
  u.current=take
 }
 const group={name:'Solfeggio Tones',scenario:false,takes,sound,selected:4}
 try{
  const index=frequencies.indexOf(Number(localStorage.getItem('sona.pitch')))
  if(index>=0)group.selected=index
 }catch{}
 function remember(t){
  const index=takes.indexOf(t)
  if(index<0||group.selected===index)return
  group.selected=index
  try{localStorage.setItem('sona.pitch',String(t.hz))}catch{}
 }
 const id=groups.push(group)-1
 titles[id]='Тоны Сольфеджио'
 families[id]=2
 hues[id]='#eee'
 return {id,takes,remember}
})()
const horizonModes=[0,1,2,3,6,7,8,9,10,11,solfeggio.id,4,5,12,13,14,15]
