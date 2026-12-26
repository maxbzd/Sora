'use strict'
// Persist personal choices across visits. A countdown belongs to one tab only.
const continuity=(()=>{
 function read(key){
  try{return JSON.parse(localStorage.getItem('sona.'+key))}catch{return null}
 }
 function write(key,value){
  try{localStorage.setItem('sona.'+key,JSON.stringify(value))}catch{}
 }
 const valid=v=>Number.isFinite(v)&&v>=0&&v<=1
 const mix=read('nature')
 if(mix?.layers?.length===9&&Array.isArray(mix.layers)&&mix.layers.every(valid)&&valid(mix.base)){
  nature.splice(0,9,...mix.layers);field[0]=mix.base
 }
 const noise=read('noise')
 if(Number.isInteger(noise)&&noise>=0&&noise<9)colorIndex=noise
 function saveMix(i){
  if(i===10)write('nature',{base:field[0],layers:nature})
  if(i===11)write('noise',colorIndex)
 }
 let current=-1
 function volume(value){
  if(value)write('volume.'+mainIndex(),value)
 }
 function sync(){
  const i=mainIndex()
  if(current!==i){
   current=i
   const saved=read('volume.'+i)
   if(valid(saved)&&saved>0){
    previous=saved
    if(level){
     level=saved
     if(master&&playing)ramp(master.gain,level,.24)
    }
   }
  }
  if('mediaSession' in navigator){
   try{
    const media=navigator.mediaSession
    const title=sequences.focus&&!sequences.done
     ? titles[18]+' · '+sequences.phaseName()
     : i===solfeggio.id?titles[i]+' · '+record.t.label:titles[i]
    if(media.metadata?.title!==title)media.metadata=new MediaMetadata({
     title,artist:'Sona',artwork:[{src:new URL('../design/sona.svg',document.baseURI).href,type:'image/svg+xml'}]
    })
    media.playbackState=playing?'playing':'paused'
   }catch{}
  }
 }
 if('mediaSession' in navigator){
  for(const [key,play] of [['play',true],['pause',false],['stop',false]]){
   try{navigator.mediaSession.setActionHandler(key,()=>{if(playing!==play)$('#play').click()})}catch{}
  }
 }

 // A claim is made on explicit playback, never just by loading a second tab.
 const ownerKey='sona.playbackOwner',tab=Math.random().toString(36)
 let channel,claimId
 try{channel=new BroadcastChannel(ownerKey)}catch{}
 function claim(){
  claimId=tab+':'+Date.now()
  try{localStorage.setItem(ownerKey,claimId)}catch{}
  channel?.postMessage(claimId)
 }
 function yieldTo(id){
  if(!id||id===claimId)return
  try{if(localStorage.getItem(ownerKey)===claimId)return}catch{}
  room.stopTrial(false)
  if(playing)pause()
 }
 if(channel)channel.onmessage=e=>yieldTo(e.data)
 addEventListener('storage',e=>{if(e.key===ownerKey)yieldTo(e.newValue)})

 // An interrupted hardware device may leave the context suspended after sleep.
 // A browser can leave resume() pending indefinitely when no device is available.
 async function resume(){
  let timer
  try{
   await Promise.race([ctx.resume(),new Promise(resolve=>{timer=setTimeout(resolve,4500)})])
   return ctx.state==='running'
  }catch{return false}
  finally{clearTimeout(timer)}
 }
 let waking=false, wakeTimer
 async function wake(){
  if(!ctx||!playing||waking||ctx.state==='running')return
  const ticket=revision
  waking=true
  try{
   master.gain.cancelScheduledValues(ctx.currentTime)
   master.gain.value=0
   const ok=await resume()
   if(!playing||ticket!==revision)return
   if(!ok)throw Error()
   ramp(master.gain,level,.14)
  }catch{
   if(playing&&ticket===revision){pause();toast('Воспроизведение на паузе. Нажмите ▶')}
  }finally{waking=false}
 }
 function observe(){
  ctx.addEventListener('statechange',()=>{
   clearTimeout(wakeTimer)
   if(playing&&ctx.state!=='running')wakeTimer=setTimeout(wake,300)
  })
 }
 function reconcile(){
  // A frozen tab may miss timer ticks. Reconcile with the audio clock, and
  // never resume a paused session or one another tab has taken over.
  try{
   const owner=localStorage.getItem(ownerKey)
   if(playing&&owner&&owner!==claimId){yieldTo(owner);return}
  }catch{}
  if(limit)tick()
  wake()
 }
 for(const event of ['pageshow','focus','online'])addEventListener(event,reconcile)
 document.addEventListener('resume',reconcile)
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(limit)room.progress()}
  else reconcile()
 })
 return {sync,saveMix,volume,claim,observe,resume}
})()
