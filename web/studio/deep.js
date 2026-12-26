// A phase is a sequence of 50-second steps, each with a separate 6-second overlap.
// Every step advances on the Web Audio clock. The queue is replenished by audio
// callbacks, so a paused context cannot silently advance the composition.
// Auditioned first transitions, indexed by the opening. The remainder of
// each run is selected from the full bank, including on a direct start.
const focusContinuations=[
 [34,7,9], [48,40,34], [50,27,48], [48,50,42],
 [48,7,40], [72,7,48], [50,27,9]
]
// Additional joins checked on decoded stereo, including all gain curves.
// Keep v4 rows intact so saved seeds retain their original order.
const focusRoutes=focusContinuations.map((row,i)=>row.concat([
 [30,27,68],[24,7,9],[9,6,10],[9,7,44],[44,68,34],[51,68,69],[34,6,48]
][i]))
class FocusPlan {
 constructor(seed,bank,errors=joinErrors,opening=0,version=3,lead=0,matches=null,guide=null) {
  this.seed=seed|0||123
  // Preserve historical seeds and the fixed 25-minute export. The entry
  // rows in the transition matrix always follow the complete current bank.
  this.matches=version>=4?(matches||focusMatches):null
  this.routes=version>=5?focusRoutes:focusContinuations
  this.pairs=version>=5?new Map():null
  this.opening=opening
  this.legacy=version===1
  this.adaptive=version>=3
  this.bank=this.legacy?bank.slice(0,40):version===2?bank.slice(0,64):bank
  // One representative per observed trajectory, in 50-second steps.
  // The last incomplete section of each capture isn't used as a duration.
  this.patterns=[[8,12,12,18,12,12,12],[10,6,18,36,6],[15,12,18,6,6,12,6],
                 [15,6,12,6,24],[17,2,15,6,6,18,6]]
  this.phase=0
  this.lead=lead
  this.guide=version===6?guide:null
  if(this.adaptive){
   const index=Math.floor(this.random()*this.patterns.length)
   this.pattern=this.patterns[index]
   this.trajectory=this.guide?.trajectory(index,lead)
  }
  this.recent=this.legacy?15:this.adaptive?34:24
  this.family=0
  this.state=5
  this.left=0
  this.history=[]
  this.count=0
  this.uses=new Map()
  this.errors=errors
  this.entry=bank.length+opening
 }
 random(){
  let x=this.seed|0
  x^=x<<13;x^=x>>>17;x^=x<<5
  this.seed=x
  return (x>>>0)/4294967296
 }
 compatible(a,b,relaxed=false){
  const i=this.bank.indexOf(a),j=this.bank.indexOf(b)
  return this.matches.cost[i][j]<=(relaxed?1100:990)&&
   this.transitionError(i,j)<=1.5&&Math.abs(a.tail[12]-b.head[12])*8<=(relaxed?3.2:2.75)
 }
 transitionError(from,to){
  if(this.matches&&from===this.bank.length+this.matches.opening)return this.matches.row[to].error
  return this.errors[from+'-'+to]
 }
 next(){
  // Follow a measured sequence, then draw durations for the current family.
  if(!this.left){
   if(this.count)this.family=1-this.family
   const p=this.random()
   if(this.guide){
    const section=this.trajectory[this.phase++]||this.guide.later(this.family,p)
    this.left=section.count
    this.target=section.target
   }else if(this.adaptive){
    const lengths=this.family?[6,6,6,12,12,18,18,36]:[6,6,12,12,18,18,24]
    this.left=this.pattern[this.phase++]??lengths[Math.floor(p*lengths.length)]
    if(!this.count)this.left=Math.max(1,this.left-Math.round(this.lead/50))
   }else this.left=p<.43?6:p<.78?12:18
   this.state=this.family?(this.random()<.6?3:4):(this.random()<.65?5:0)
  }else if(this.random()<(this.adaptive ? .21 : .32)){
   this.state=this.family?7-this.state:5-this.state
  }
  const last=this.history.at(-1)
  let pool=this.bank.filter(t=>!this.history.includes(t)&&(this.family?(t.state===3||t.state===4):(t.state===0||t.state===5)))
  const from=last?this.bank.indexOf(last):this.entry
  const intro=this.matches&&!last&&this.lead>0
  if(intro)pool=this.routes[this.opening].map(i=>this.bank[i])
  const error=t=>this.transitionError(from,this.bank.indexOf(t))
  pool=pool.filter(t=>error(t)<=2.5)
  if(!this.legacy){
   // Prefer material not heard in this pass through the current texture.
   // Relax the longer history only when all remaining joins failed QC.
   for(let window=this.recent-1;!pool.length&&window>=15;window--){
    pool=this.bank.filter(t=>!this.history.slice(-window).includes(t)&&
     (this.family?[3,4]:[0,5]).includes(t.state)&&error(t)<=2.5)
   }
   if(this.matches&&last){
    // Leave an awkward unused clip for a later, more compatible neighbour.
    const nextFamily=this.left===1?1-this.family:this.family
    const recent=this.history.slice(-30)
    const nextRecent=recent.slice(-29)
    const future=this.bank.filter(t=>!nextRecent.includes(t)&&
     (nextFamily?[3,4]:[0,5]).includes(t.state))
    const viable=t=>future.some(n=>t!==n&&this.compatible(t,n,true))
    const close=pool.filter(t=>this.compatible(last,t)&&viable(t))
    if(close.length)pool=close
    else{
     const extra=this.bank.filter(t=>!recent.includes(t)&&
      (this.family?[3,4]:[0,5]).includes(t.state)&&this.compatible(last,t,true))
     const safe=extra.filter(viable)
     if(extra.length)pool=safe.length?safe:extra
    }
   }
   const min=Math.min(...pool.map(t=>this.uses.get(t)||0))
   const unused=pool.filter(t=>(this.uses.get(t)||0)===min)
   const smooth=unused.filter(t=>error(t)<=1.5)
   pool=smooth.length?smooth:unused
  }
  if(!this.adaptive){
   const matching=pool.filter(t=>t.state===this.state)
   if(matching.length)pool=matching
   const diverse=pool.filter(t=>t.channel!==last?.channel)
   if(diverse.length)pool=diverse
  }
  if(intro)pool=[pool[Math.floor(this.random()*pool.length)]]
  const heard=this.guide&&this.history.slice(-8).map(t=>this.bank.indexOf(t))
  const score=t=>{
   if(this.matches&&last){
    const cost=this.matches.cost[from][this.bank.indexOf(t)]/1000
    const distance=t.head.reduce((sum,v,i)=>sum+(v-last.tail[i])**2,0)
    // V5 discourages a repeated pair even after the clips leave the
    // short-term history. Only score already eligible, playable joins.
    if(this.pairs){
     const delta=Math.abs(t.head[12]-last.tail[12])*8
     const used=this.pairs.get(from*this.bank.length+this.bank.indexOf(t))||0
     return this.random()*.22-1.04*cost-1.26*distance-.72*error(t)
      -.22*Math.max(0,delta-.65)-.30*Math.min(used,2)
      -.08*(t.state!==this.state)-.04*(t.channel===last.channel)
      -(this.guide?this.guide.cost(this.bank.indexOf(t),heard,this.lead+this.count*50,this.target)
        +1.53*cost+.65*error(t)+.31*Math.min(used,2):0)
    }
    return this.random()*.26-.83*cost-1.12*distance-.50*error(t)
      -.08*(t.state!==this.state)-.04*(t.channel===last.channel)
   }
   if(this.adaptive){
    const distance=last?t.head.reduce((sum,v,i)=>sum+(v-last.tail[i])**2,0):0
    return this.random()*.35-1.6*distance-.32*error(t)
      -.13*(t.state!==this.state)-.11*(t.channel===last?.channel)
   }
   const d=last?t.color.reduce((s,v,i)=>s+(v-last.color[i])**2,0):0
   return this.random()-.8*d-.36*(this.uses.get(t)||0)-.26*error(t)
  }
  let best=-Infinity,chosen
  for(const t of pool){const v=score(t);if(v>best){best=v;chosen=t}}
  if(!chosen)throw Error('Нет перехода Focus')
  if(this.pairs&&last){
   const pair=from*this.bank.length+this.bank.indexOf(chosen)
   this.pairs.set(pair,1+(this.pairs.get(pair)||0))
  }
  this.state=chosen.state;this.history.push(chosen)
  this.uses.set(chosen,1+(this.uses.get(chosen)||0))
  if(this.history.length>this.recent)this.history.shift()
  this.left--;this.count++
  return chosen
 }
}
if(typeof module!=='undefined')module.exports=FocusPlan

function fromBase64(text){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text).buffer
 const raw=atob(text),data=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)data[i]=raw.charCodeAt(i)
 return data.buffer
}
// Offsets in frames at 48 kHz. Each repair borrows a beat-aligned stereo
// region from the same take, with correlation-compensated fades on both sides.
// The intro's offsets are relative to the playback start at 6.45 s.
const focusRepairs={
 1:[[609397,616789,633309,2640,0.72,1.291194,0.867695,0.870264],[1728661,1736053,960130,2640,0.779215,1.097488,0.284866,0.375715]],
 3:[[359833,367225,167834,2640,0.924941,0.72,0.365182,0.360434],[725392,732784,149874,2640,0.85922,1.235097,0.336759,0.716479],[2021377,2028769,1996948,2640,1.34,1.34,0.776693,0.668456]],
 4:[[775920,791760,1544113,2640,1.34,1.011334,0.493513,0.181119]],
 5:[[1851446,1858838,1659568,2640,0.867616,0.72,0.492931,0.491633]],
 7:[[1681577,1688969,2065601,2640,1.044885,1.162831,0.380389,0.462343]],
 8:[[403440,414480,595953,2640,1.020691,1.082924,0.318367,0.250326]],
 9:[[939509,946901,963645,2640,1.087919,1.144464,0.558618,0.450983]],
 10:[[1167919,1175311,1359584,2640,1.062662,0.879189,0.379307,0.3178],[1395056,1402448,627580,2640,1.00569,0.866604,0.759436,0.573192]],
 17:[[1381034,1388426,1476574,2640,1.039085,0.904926,0.494724,0.31072]],
 20:[[654000,669840,269965,2640,1.006315,0.92762,0.680033,0.202282]],
 21:[[614298,623294,806766,2640,0.74008,0.781919,0.674653,0.314525]],
 22:[[1253943,1261335,677803,2640,0.985528,0.72,0.432104,0.908656]],
 23:[[413520,429360,221557,2640,1.03499,1.081954,0.818879,0.408935],[686161,693553,662233,2640,1.025204,0.999308,0.542422,0.537346]],
 26:[[1274005,1281397,505616,2640,1.027176,1.230242,0.294237,0.267418]],
 27:[[1282144,1289536,514379,2640,0.987464,0.923084,0.333215,0.328807]],
 28:[[1323731,1331123,2091734,2640,0.94743,0.948989,0.972454,0.921727]],
 29:[[1477582,1484974,1861697,2640,1.004708,1.298809,0.277601,0.275106]],
 31:[[2140004,2147396,1948277,2640,1.000802,0.998995,0.155478,0.154359]],
 32:[[1095520,1102912,1191031,2640,0.994209,0.72,0.843061,-0.0195]],
 35:[[2379954,2387346,2571833,2640,0.72,1.036913,0.257065,0.260265]],
 36:[[937118,944510,1705074,2640,0.882352,0.95149,0.461615,0.788448]],
 37:[[124505,131897,315956,2640,1.34,1.274934,0.548501,0.547303]],
 38:[[2434683,2442075,2530649,2640,0.986877,1.123013,0.116828,0.860639]],
 39:[[1118113,1125505,1309944,2640,0.830132,0.974668,0.243545,0.249179]],
 40:[[1102320,1110960,1870810,2640,1.00634,0.72,0.298378,0.204803]]
}
function mendFocus(buf,index,offset=0,regions=focusRepairs[index]){
 if(buf.sampleRate!==48000)return buf
 if(!regions)return buf
 for(const [start,end,from,fade,g0,g1,c0,c1] of regions){
  const n=end-start
  if(offset+Math.max(end,from+n)>buf.length)continue
  const channels=Array.from({length:buf.numberOfChannels},(_,k)=>buf.getChannelData(k))
  for(let i=0;i<n;i++){
   const edge=Math.min(i,n-1-i,fade-1)/(fade-1)
   const w=.5-.5*Math.cos(Math.PI*edge)
   const corr=Math.max(-.25,Math.min(1,i<n/2?c0:c1))
   const norm=Math.sqrt(1-2*(1-corr)*w*(1-w))
   const gain=g0+(g1-g0)*i/(n-1)
   for(const y of channels){
    const dest=offset+start+i
    y[dest]=((1-w)*y[dest]+w*gain*y[offset+from+i])/norm
   }
  }
 }
 return buf
}
async function soundBytes(url,signal){
 const res=await fetch((globalThis.sonaStudioRoot||'')+url,{signal})
 if(!res.ok)throw Error('Не удалось получить '+url)
 return res.arrayBuffer()
}
// A successful decode can still be a truncated HTTP response. Require the
// complete scheduled interval, including the outgoing overlap, on both channels.
function landscapeOverlap(item){
 return ({7:10,8:14,9:5.304})[item.channel]??8
}
function completeTake(item,buffer){
 const end=item.phase!=null?item.phase+56*item.speed:
  (item.offset??.15)+(item.span??((item.step??72)+landscapeOverlap(item)))
 if(buffer.numberOfChannels!==2||!(buffer.duration>=end))
  throw Error('Неполная стереозапись')
 return buffer
}
let needsMP3=false
async function backupAudio(item,signal,error){
 if(signal?.aborted||error?.name==='AbortError')throw error||signal.reason
 const bytes=await soundBytes('compat/'+item.file.replace('.opus','.mp3'),signal)
 const buffer=completeTake(item,await ctx.decodeAudioData(bytes))
 // A missing file must not downgrade every subsequent take.
 if(error?.name==='EncodingError'||error?.name==='NotSupportedError')needsMP3=true
 return buffer
}
async function readDeep(item,signal){
 const local=document.getElementById('long-'+item.file)
 const decode=async()=>{
  if(local)return completeTake(item,await ctx.decodeAudioData(fromBase64(local.textContent)))
  if(needsMP3)return backupAudio(item,signal)
  try{
   return completeTake(item,await ctx.decodeAudioData(await soundBytes('long/'+item.file,signal)))
  }catch(e){return backupAudio(item,signal,e)}
 }
 return mendFocus(await decode(),deepBank.indexOf(item),0,item.patches)
}
// Decode a prefix from the same request, only on a slow first play. Leave
// enough music for the rest to arrive with 50% headroom plus decode time.
async function readLead(item,signal){
 const reference=item===referenceEntry
 const offset=item.offset??.15
 const whole=async()=>{
  if(!reference)return readDeep(item,signal)
  const bytes=window.focusAudio?fromBase64(window.focusAudio):await soundBytes('intro.mp3',signal)
  return mendFocus(completeTake(item,await ctx.decodeAudioData(bytes)),40,Math.round(offset*ctx.sampleRate))
 }
 if(!signal||window.focusAudio||needsMP3||ctx.sampleRate!==48000||!window.ReadableStream)
  return {buffer:await whole()}
 const url=reference?'intro.mp3':'long/'+item.file
 const repair=buffer=>reference?mendFocus(buffer,40,Math.round(offset*48000)):
  mendFocus(buffer,deepBank.indexOf(item),0,item.patches)
 const complete=buffer=>repair(completeTake(item,buffer))
 try{
  const response=await fetch((globalThis.sonaStudioRoot||'')+url,{signal})
  if(!response.ok)throw Error('Не удалось получить '+url)
  const length=response.headers.has('Content-Encoding')?0:Number(response.headers.get('Content-Length'))
  // A proxy may omit Content-Length. Use a conservative upper bound for
  // timing only, and decode exactly the bytes that actually arrive.
  const size=length||(reference?5000000:3300000)
  if(!response.body?.getReader||!(size>262144&&size<8000000))
   return {buffer:complete(await ctx.decodeAudioData(await response.arrayBuffer()))}
  const reader=response.body.getReader()
  const chunks=[]
  const start=performance.now()
  let n=0
  async function read(){
   const {done,value}=await reader.read()
   if(done){
    if(length&&n!==length)throw Error('Неполная запись')
    return false
   }
   chunks.push(value)
   n+=value.length
   return true
  }
  async function decode(){
   const bytes=await new Blob(chunks).arrayBuffer()
   return ctx.decodeAudioData(bytes)
  }
  // The long reference intro has a repair near 23 s that needs samples
  // from 39 s. Start before that region, then extend the same HTTP stream
  // once the repair is safe, while the remainder continues downloading.
  const bridgeBytes=1250000
  async function finish(take){
   while(await read()){
    if(!take||n<bridgeBytes)continue
    const part=repair(await decode())
    if(part.numberOfChannels===2&&part.duration>47)
     take.extend?.(part,part.duration-offset-.35)
    take=null
   }
   return complete(await decode())
  }
  // A fast local/cache hit needs only one decode. On slower links estimate
  // seconds of audio using the upper bitrate of the source files.
  const rate=reference?26000:34000
  const base=reference?offset:0
  const patches=reference?focusRepairs[40]:item.patches||[]
  while(await read()){
   const elapsed=(performance.now()-start)/1000
   if(n>size*.78||elapsed<.15||n<196608)continue
   const bridge=reference&&size>bridgeBytes*2&&n<bridgeBytes&&elapsed*bridgeBytes/n<10
   const reserve=2+1.5*elapsed*((bridge?bridgeBytes:size)-n)/n
   let needed=offset+reserve
   for(const [a,b,from] of patches){
    if(base+a/48000<offset+reserve)
     needed=Math.max(needed,base+Math.max(b,from+b-a)/48000)
   }
   if(n/rate<needed+1)continue
   // The next clip also has to arrive before the first overlap. For
   // short Focus intros keep buffering if the estimated link is too slow.
   const step=item.span?item.span-6:item.step??72
   const nextBytes=item.span?1900000:2700000
   if(3+1.2*elapsed*(size-n+nextBytes)/n>step)continue
   let buffer
   try{buffer=repair(await decode())}
   catch{break} // Some decoders require a complete container.
   // Never start on a repair whose donor samples are still missing.
   let end=buffer.duration-.25
   for(const [a,b,from] of patches){
    if(base+Math.max(b,from+b-a)/48000>buffer.duration-.25)end=Math.min(end,base+a/48000)
   }
   if(buffer.numberOfChannels!==2||end-offset<reserve)break
   const take={buffer,lead:Math.min(end-offset,step-1)}
   const full=finish(bridge?take:null).catch(async e=>{
    if(signal.aborted)throw e
    // A dropped connection may be retried, but never splice a different codec.
    return complete(await ctx.decodeAudioData(await soundBytes(url,signal)))
   })
   full.catch(()=>{}) // The parallel metadata request may still be pending.
   take.full=full
   return take
  }
  return {buffer:await finish()}
 }catch(e){
  if(reference)throw e
  return {buffer:repair(await backupAudio(item,signal,e))}
 }
}

// Both sources share a gain envelope, sample clock and source offset. Cross
// over with complementary linear gains (the two signals are identical).
function startTake(u,take,input,at,offset,duration){
 const {buffer,full,lead}=take
 const play=(buf,when,skip,length,initial=1)=>{
  const source=ctx.createBufferSource(),level=ctx.createGain()
  source.buffer=buf
  level.gain.value=initial
  source.connect(level).connect(input)
  source.start(when,skip,length)
  u.sources.push(source)
  source.onended=()=>{
   source.disconnect();level.disconnect()
   u.sources=u.sources.filter(s=>s!==source)
  }
  return {source,gain:level.gain}
 }
 let head=play(buffer,at,offset,full?lead:duration)
 if(!full)return
 let end=at+lead,available=0
 // Watch the audio clock, not wall time. Pause suspends this deadline too.
 const deadline=ctx.createConstantSource()
 deadline.offset.value=0
 deadline.connect(input)
 deadline.start(at)
 function guard(){
  head.gain.setValueAtTime(1,end-.4)
  head.gain.linearRampToValueAtTime(0,end)
  deadline.stop(end)
 }
 guard()
 deadline.onended=()=>{deadline.disconnect();loadingFailed(u)}
 const clear=()=>{
  deadline.onended=null
  deadline.disconnect()
  deadline.stop()
 }
 function handoff(buf,span){
  if(u.dead||revision!==u.serial)return
  // Keep the two offsets an exact integer number of sample frames apart.
  if(buf.numberOfChannels!==2||buf.duration<offset+span)throw Error('Неполная стереозапись')
  const elapsed=Math.ceil(Math.max(available,ctx.currentTime-at+.1,.1)*ctx.sampleRate)/ctx.sampleRate
  available=elapsed+.05
  const when=at+elapsed
  if(when>=end-.45||elapsed>=duration-.1)throw Error('Истекло время загрузки записи')
  // Start muted even if the source renders a sample before the gain event.
  const tail=play(buf,when,offset+elapsed,span-elapsed,0)
  tail.gain.setValueAtTime(0,when)
  tail.gain.linearRampToValueAtTime(1,when+.04)
  head.gain.cancelScheduledValues(when)
  head.gain.setValueAtTime(1,when)
  head.gain.linearRampToValueAtTime(0,when+.04)
  head.source.stop(when+.05)
  head=tail
  take.buffer=buf
 }
 take.extend=(buf,span)=>{
  if(span<=lead||span>=duration||u.dead||revision!==u.serial)return
  handoff(buf,span)
  end=at+span
  guard()
 }
 return full.then(buf=>{
  clear()
  handoff(buf,duration)
 },error=>{clear();throw error}).finally(()=>{delete take.extend})
}

function loadingFailed(u){
 if(u.dead||revision!==u.serial)return
 retire(u,ctx.currentTime+.08)
 unit=null
 pause()
 toast('Соединение прервалось. Нажми ▶ для повтора')
}

// A complementary three-band split made with delayed, zero-phase offline low-pass
// filters would require a full clip cache. Instead sum dry plus filtered differences.
// At unity the dry stereo signal passes through without phase or level changes.
function deepMix(u){
 const input=ctx.createGain(),lo=ctx.createBiquadFilter(),hi=ctx.createBiquadFilter()
 lo.type='lowpass';lo.frequency.value=142;lo.Q.value=-3
 hi.type='highpass';hi.frequency.value=605;hi.Q.value=-3
 const paths=[input.connect(lo),input,input.connect(hi)].map(n=>n.connect(ctx.createGain()))
 paths.forEach((g,i)=>{g.gain.value=[0,1,0][i];g.connect(u.bus)})
 u.deepInput=ctx.createGain()
 u.entrance=ctx.createGain()
 u.deepInput.connect(u.entrance).connect(input)
 u.setMix=()=>{
  const [l,m,h]=bands
  ;[l-m,m,h-m].forEach((v,i)=>ramp(paths[i].gain,v,.06))
 }
 u.setMix()
}
// Rotate through actual takes across reloads. Keep the phrase selection separate
// from the main PRNG so that older saved seeds still replay the same plan.
// Count ordered transitions, not just individual takes. Persist only when
// the incoming audio actually starts, never on download or while paused.
class HeardPairs {
 constructor(size,key,previous=[]){
  this.size=size
  this.limit=size>32?432:size*4
  this.key=key
  this.last=null
  if(key){
   try{previous=JSON.parse(localStorage.getItem(key))}catch{}
  }
  this.ids=Array.isArray(previous)?previous.slice(-this.limit).filter(id=>
   Number.isInteger(id)&&id>=0&&id<size*size):[]
  this.counts=new Map()
  for(const id of this.ids)this.counts.set(id,(this.counts.get(id)||0)+1)
 }
 count(a,b){return a==null?0:this.counts.get(a*this.size+b)||0}
 hear(i){
  if(this.last===i)return
  if(this.last!==null){
   const id=this.last*this.size+i
   this.ids.push(id)
   this.counts.set(id,(this.counts.get(id)||0)+1)
   if(this.ids.length>this.limit){
    const old=this.ids.shift()
    this.counts.set(old,this.counts.get(old)-1)
   }
   if(this.key)try{localStorage.setItem(this.key,JSON.stringify(this.ids))}catch{}
  }
  this.last=i
 }
 copy(){return new HeardPairs(this.size,null,this.ids)}
}
let recentStarts={}
function focusKey(key,version){
 return version===6?key+'.v6':key
}
function freshFocus(skip,guide=null){
 const version=guide?6:5
 recentStarts={}
 try{recentStarts=JSON.parse(localStorage.getItem(focusKey('sona.starts.v2',version)))||{}}catch{}
 const random=n=>Math.floor(Math.random()*n)
 const pick=pool=>pool[random(pool.length)]
 const options=Array.from({length:focusOpenings.length+1},(_,i)=>i)
 const used=Array.isArray(recentStarts.used)?recentStarts.used:[]
 let available=options.filter(i=>!used.includes(i))
 if(!available.length)available=options.filter(i=>i!==used.at(-1))
 // Start with the untouched reference on the first visit, then rotate.
 const opening=skip||!used.length?0:pick(available)
 const lead=skip?0:focusEntry(opening,5).span-6
 // Rotate the approved continuations independently for each opening.
 const history=Array.isArray(recentStarts['after'+opening])?recentStarts['after'+opening]:[]
 const heard=new HeardPairs(deepBank.length,focusKey('sona.focus.pairs.v1',version))
 const lastHour=new Set(heard.ids.slice(-70))
 let best,score=Infinity,trials=0
 for(let n=0;n<64;n++){
  const seed=1+random(2147483646)
  const candidate=new FocusPlan(seed,deepBank,joinErrors,opening,version,lead,null,guide)
  const first=candidate.next().file
  let cost=32*(first===unit?.current?.file)+16*(first===recentStarts.first)
   +(skip?0:history.reduce((sum,file,i)=>sum+(first===file?6-i:0),0))
  // Choose between complete seeded plans. A saved seed therefore
  // sounds the same with any history. Intro rotation takes priority.
  if(cost>=score)continue
  if(heard.ids.length&&trials<8){
   let last=deepBank.indexOf(candidate.history[0]),repeats=0
   for(let k=1;k<72;k++){
    const index=deepBank.indexOf(candidate.next())
    const recent=lastHour.has(last*deepBank.length+index)
    repeats+=(2*recent+Math.min(2,heard.count(last,index)))*(k<36?2:1)
    last=index
   }
   cost+=repeats/512
   trials++
  }else if(heard.ids.length&&cost>=Math.floor(score))continue
  if(cost<score){score=cost;best={seed,opening,skip,first,version,...(guide?{profile:guide.profile}:{})}}
  if(!cost||trials>=8&&score<1)break
 }
 return best
}
function rememberFocus(session){
 const {opening,skip,first}=session
 const used=Array.isArray(recentStarts.used)?recentStarts.used:[]
 recentStarts.first=first
 if(!skip){
  const prior=recentStarts['after'+opening]
  recentStarts['after'+opening]=[first,...(Array.isArray(prior)?prior:[])].slice(0,5)
 }
 if(!skip)recentStarts.used=used.length>focusOpenings.length?[opening]:[...used,opening]
 try{localStorage.setItem(focusKey('sona.starts.v2',session.version),JSON.stringify(recentStarts))}catch{}
}
const referenceEntry={offset:6.45,span:185.57,gain:5.37}
function focusEntry(opening,version){
 const entry=focusOpenings[opening-1]||referenceEntry
 if(version>=4&&opening===focusMatches.opening)return {...entry,span:entry.span-focusMatches.advance}
 return entry
}
// Keep audio planning data out of the critical page load. The offline HTML
// supplies the same tables inline. Static hosts only need to serve bytes.
let deepBank=[],focusOpenings,joinErrors,focusMatches,focusBranches
const joins={}
const loadedTables=new Set()
// Older WebViews can still read the canonical JSON literals without eval.
async function plainTable(name,signal){
 const read=async key=>{
  const response=await fetch((globalThis.sonaStudioRoot||'')+'long/'+key+'.js?v='+(key==='bank'?74:69),{signal})
  if(!response.ok)throw Error('Не удалось загрузить '+key)
  const text=await response.text()
  return JSON.parse(text.slice(text.indexOf('=')+1))
 }
 if(name==='focus')return Promise.all(['bank','openings','errors','matches'].map(read))
 if(name==='legacy')return read('branches')
 if(name==='curves')return read('joins')
 return (await read('extended'))[name.slice(5)].map(item=>item.joins)
}
async function loadTable(name,signal,install){
 if(loadedTables.has(name))return
 const data=typeof DecompressionStream==='undefined'
  ?await plainTable(name,signal):await compressedTable(name,signal)
 if(signal?.aborted)throw signal.reason
 install(data)
 loadedTables.add(name)
}
async function compressedTable(name,signal){
 const url='long/data/'+name+'.bin?v='+(name==='focus'?74:69)
 const response=await fetch((globalThis.sonaStudioRoot||'')+url,{signal})
 if(!response.ok)throw Error('Не удалось загрузить '+name)
 const stream=response.body.pipeThrough(new DecompressionStream('gzip'))
 return new Response(stream).json()
}
async function loadFocus(signal,legacy=false){
 await loadTable('focus',signal,data=>{
  ;[deepBank,focusOpenings,joinErrors,focusMatches]=data
 })
 if(legacy)await loadTable('legacy',signal,data=>{focusBranches=data})
}
function loadCurves(row,signal){
 if(window.focusAudio)return
 const name=typeof DecompressionStream==='undefined'?'curves':'curves-'+Math.floor(row/8)
 return loadTable(name,signal,data=>Object.assign(joins,data))
}
async function loadMode(items,signal){
 if(items[0].joins)return
 const mode=Object.keys(extended).find(key=>extended[key]===items)
 await loadTable('mode-'+mode,signal,rows=>{
  items.forEach((item,i)=>{item.joins=rows[i]})
 })
}
async function deepStart(u,session,signal){
 await loadFocus(signal,session.route>=0)
 const {seed,opening=0,route=-1,skip=false,version=1}=session
 const entry=focusEntry(opening,version)
 // Older saves used a shorter intro. Keep their phase lengths in the
 // planner only. Never splice the audible intro, including on replay.
 const branch=route>=0?focusBranches[opening][route]:null
 const lead=skip?0:entry.span-6-(branch?branch[1]-branch[0]:0)
 const plan=new FocusPlan(seed,deepBank,joinErrors,opening,version,lead,null,u.guide)
 u.version=version
 u.deep=true;u.seed=seed;u.skipIntro=skip;u.opening=opening;u.route=route
 deepMix(u)
 const active=()=>!u.dead&&revision===u.serial
 const played=new HeardPairs(deepBank.length,focusKey('sona.focus.pairs.v1',version))
 const first=plan.next()
 const start=skip?null:await readLead(entry,signal).catch(()=>{
  if(active())toast('Вступление недоступно. Начинаем с основной части')
  u.skipIntro=true
  return null
 })
 if(!active())return
 const body=async()=>{
  const [audio]=await Promise.all([readDeep(first,signal),
   !start||plan.matches?.opening===opening?null:loadCurves(plan.entry,signal)])
  return audio
 }
 const deferBody=start&&(start.full||entry.span>60)
 const b=deferBody?null:await body()
 if(!active())return
 const anchor=ctx.currentTime+.08
 u.anchor=anchor
 // One take from its own start. Fade mid-phrase cuts in with gain alone.
 // Recorded onsets need only a short attack, and the reference needs none.
 if(!start||opening){
  const attack=start&&entry.file.startsWith('focus-first-')?1:6
  u.entrance.gain.setValueCurveAtTime(fadeIn,anchor,attack)
 }
 const firstAt=start?anchor+entry.span-6:anchor
 u.bodyAt=firstAt
 let ready
 if(start){
  const amp=ctx.createGain(),fade=ctx.createGain()
  amp.gain.value=entry.gain
  amp.connect(fade).connect(u.deepInput)
  fade.gain.setValueCurveAtTime(fadeOut,firstAt,6)
  ready=startTake(u,start,amp,anchor,entry.offset,entry.span)
 }
 function schedule(item,buf,when,overlap,prior){
  if(!active())return
  const s=ctx.createBufferSource(),amp=ctx.createGain(),fade=ctx.createGain()
  const at=Math.max(ctx.currentTime+.02,when)
  s.buffer=buf
  s.playbackRate.value=item.speed
  amp.gain.value=item.gain
  s.connect(amp).connect(fade).connect(u.deepInput)
  if(overlap){
   const to=deepBank.indexOf(item)
   const curve=!prior&&plan.matches?.opening===opening?plan.matches.row[to].curve:
    joins[(prior?deepBank.indexOf(prior):plan.entry)+'-'+to]
   if(curve)u.deepInput.gain.setValueCurveAtTime(Float32Array.from(curve),at,6)
   fade.gain.value=0
   fade.gain.setValueCurveAtTime(fadeIn,at,6)
  }
  fade.gain.setValueCurveAtTime(fadeOut,at+50,6)
  s.start(at,item.phase,56*item.speed)
  u.sources.push(s)
  s.onended=()=>{s.disconnect();amp.disconnect();fade.disconnect();u.sources=u.sources.filter(x=>x!==s)}
  // Decode just one new clip at the start of this step. During the introduction
  // the second step can wait until the last six seconds of the intro.
  const cue=ctx.createConstantSource()
  cue.offset.value=0;cue.connect(u.deepInput);cue.start(at);cue.stop(at+.05)
  u.sources.push(cue)
  cue.onended=async()=>{
   cue.disconnect();u.sources=u.sources.filter(x=>x!==cue)
   if(!active())return
   u.current=item
   u.sectionStart=at
   played.hear(deepBank.indexOf(item))
   if(!u.replay)u.guide?.remember(item)
   u.part=item.state===0||item.state===5?'Глубина':'Движение'
   show()
   // A failed download must not advance the plan past an unplayed clip.
   // Leave headroom to schedule the cached take even on a stalled connection.
   const following=u.pending||plan.next()
   u.pending=following
   const request=new AbortController()
   u.request=request
   const timeout=setTimeout(()=>request.abort(),35000)
   try{
    const [audio]=await Promise.all([
     readDeep(following,request.signal),
     loadCurves(deepBank.indexOf(item),request.signal)
    ])
    if(!active())return
    if(u.guide?.profile.layers&&ctx.currentTime<at+45){
     u.shaded=await u.shade(audio,following,seed,plan.count,request.signal)
     if(!active())return
    }
    schedule(following,audio,at+50,true,item)
    u.pending=null
   }catch{
    if(active()){
     toast('Повторяем фрагмент, пока загружается следующий')
     schedule(item,buf,at+50,true,item)
    }
   }finally{clearTimeout(timeout);u.request=null}
  }
 }
 u.part=start?'Вход':'Глубина'
 if(!deferBody)schedule(first,b,firstAt,!!start)
 else Promise.resolve(ready).then(async()=>{
  if(!active())return
  // A stalled body must not leave the player silently running.
  const limit=ctx.createConstantSource()
  limit.offset.value=0;limit.connect(u.deepInput)
  limit.start();limit.stop(firstAt+6)
  limit.onended=()=>{limit.disconnect();loadingFailed(u)}
  try{
   const audio=await body()
   schedule(first,audio,firstAt,true)
  }finally{
   limit.onended=null;limit.disconnect();limit.stop()
  }
 }).catch(()=>loadingFailed(u))
}

// Plan a rotation using the measured joins. Relax has fewer compatible
// neighbours, so leave a wider choice at the start of each new rotation.
class FlowPlan {
 constructor(items,history=[],random=Math.random,heard=new HeardPairs(items.length),guide=null){
  this.guide=guide
  this.elapsed=0
  this.heard=heard.copy()
  this.items=items
  this.relax=items[0].channel===7
  this.window=this.relax?9:items[0].channel===9?12:items.length===12?8:2
  this.history=history.filter(i=>Number.isInteger(i)&&items[i]).slice(-this.window)
  this.random=random
  this.queue=[]
 }
 next(preferred){
  const {items,history}=this
  // Only explicit undo can replay a take from recent history. Rebuild
  // the rest of its path using the same measured transition constraints.
  const replay=preferred&&this.elapsed===0?items.findIndex(t=>t.file===preferred):-1
  if(replay>=0)history.length=0
  if(!this.queue.length){
   const route=[]
   const extend=()=>{
    if(route.length===items.length)return true
    const recent=history.concat(route).slice(-this.window)
    const from=items[recent.at(-1)]
    const options=[]
    for(let i=0;i<items.length;i++){
     if(replay>=0&&!route.length&&i!==replay)continue
     if(route.includes(i)||recent.includes(i))continue
     // Relax also measures the level and note distribution at both ends.
     const [error,,cost=error]=from?.joins[i]||[0]
     if(this.relax?error>.9||cost>1.4:error>1.3)continue
     const seen=this.relax||items[0].channel===9?this.heard.count(recent.at(-1),i):0
     const extra=this.guide?.cost(i,recent,this.elapsed+route.length*items[0].step)??0
     options.push({i,score:cost+this.random()*.8+.32*Math.min(seen,2)+extra})
    }
    for(const {i} of options.sort((a,b)=>a.score-b.score)){
     route.push(i)
     if(extend())return true
     route.pop()
    }
    return false
   }
   if(!extend())throw Error('Нет совместимого перехода')
   this.queue=route
  }
  const index=this.queue.shift()
  this.elapsed+=items[index].step
  this.heard.hear(index)
  history.push(index)
  if(history.length>this.window)history.shift()
  return items[index]
 }
}
// Sleep progresses in one direction. Only the quiet final section rotates.
// Keep the actual Endel onset on the first visit, then vary the opening.
class SleepPlan {
 constructor(items,history=[],random=Math.random,heard=new HeardPairs(items.length),guide=null){
  this.guide=guide
  this.elapsed=0
  this.heard=heard.copy()
  this.items=items
  this.random=random
  this.window=6
  this.indices=items.map((_,i)=>i)
  this.stage='intro'
  this.remaining=[]
  this.recent=[]
  this.first=history.slice().reverse().find(i=>items[i]?.stage==='intro')
  this.previous=null
 }
 next(preferred){
  const {items,stage,previous}=this
  if(!this.remaining.length){
   this.remaining=this.indices.filter(i=>items[i].stage===stage)
   if(stage==='intro'){
    this.remaining=[this.remaining.find(i=>items[i].file===preferred)??this.remaining.find(i=>i!==this.first)]
   }
  }
  const candidates=this.remaining.filter(i=>!this.recent.includes(i))
  const choices=candidates.map(i=>{
   const [error,,cost]=previous===null?[0,0,0]:items[previous].joins[i]
   // Start the night on a gentle transition. Prefer complementary colours
   // while allowing a different order on each pass.
   const seen=this.heard.count(previous,i)
   const extra=this.guide?.cost(i,this.recent,this.elapsed)??0
   return {i,score:cost+this.random()*.55+(error>.85?2:0)+.22*Math.min(seen,3)+extra}
  })
  const index=choices.sort((a,b)=>a.score-b.score)[0].i
  this.elapsed+=items[index].step
  this.heard.hear(index)
  this.previous=index
  this.recent=[...this.recent,index].slice(-this.window)
  this.remaining.splice(this.remaining.indexOf(index),1)
  if(stage==='intro')this.remaining=[]
  if(!this.remaining.length){
   this.stage={intro:'settle',settle:'drift',drift:'night',night:'night'}[stage]
  }
  return items[index]
 }
}
if(typeof module!=='undefined')Object.assign(module.exports,{FlowPlan,SleepPlan})

// Planning a break must not advance history or create any playing nodes.
async function prepareLandscape(items,signal,guide,preload=false){
 const previous=unit?.current
 const relax=items===extended[6]
 const sleep=items===extended[12]
 const flow=items===extended[1]
 const historyKey=guide?'sona.v6.history.'+guide.mode:sleep?'sona.sleep.v1':relax?'sona.relax.v1':flow?'sona.flow.v1':
  'sona.channel.'+items[0].channel+'.v1'
 let history=[]
 try{
  const saved=JSON.parse(localStorage.getItem(historyKey))
  if(Array.isArray(saved))history=saved.filter(i=>Number.isInteger(i)&&items[i])
 }catch{}
 const current=items.indexOf(previous)
 if(current>=0&&current!==history.at(-1))history.push(current)
 // Sleep only consults the transition matrix from the second clip on.
 if(!sleep)await loadMode(items,signal)
 if(signal?.aborted)throw signal.reason
 const played=new HeardPairs(items.length,(sleep||flow||relax)?historyKey+'.pairs':null)
 const Planner=sleep?SleepPlan:FlowPlan
 const plan=new Planner(items,history,Math.random,played,guide)
 const first=plan.next(preload?null:window.sonaStage?.firstTake?.())
 const [take]=await Promise.all([
  preload?readDeep(first,signal).then(buffer=>({buffer})):readLead(first,signal),
  sleep?loadMode(items,signal):null])
 return {sleep,history,historyKey,played,plan,first,take}
}
async function landscape(u,items,signal,prepared){
 const active=()=>!u.dead&&u.serial===revision
 const entry=prepared||await prepareLandscape(items,signal,u.guide)
 const {sleep,historyKey,played,plan,first,take}=entry
 let history=entry.history
 if(!active())return
 u.current=first
 u.low=ctx.createBiquadFilter();u.low.type='lowshelf';u.low.frequency.value=250
 u.high=ctx.createBiquadFilter();u.high.type='highshelf';u.high.frequency.value=2200
 filter(u);u.low.connect(u.high).connect(u.bus)
 const input=ctx.createGain()
 input.connect(u.low)
 const overlap=landscapeOverlap(first)
 function schedule(item,take,when,prior){
  if(!active())return
  const at=Math.max(ctx.currentTime+.02,when)
  const volume=ctx.createGain(),fade=ctx.createGain()
  const step=item.step??72
  volume.gain.value=item.gain
  volume.connect(fade).connect(input)
  if(prior){
   const curve=prior.joins[items.indexOf(item)][1]
   input.gain.setValueCurveAtTime(Float32Array.from(curve),at,overlap)
  }
  // A fractional start can produce one sample before the gain curve begins.
  fade.gain.value=0
  const attack=!prior&&unit?1.2:sleep&&item.start===0?1:overlap/2
  fade.gain.setValueCurveAtTime(fadeIn,at,prior?overlap:attack)
  fade.gain.setValueCurveAtTime(fadeOut,at+step,overlap)
  const ready=startTake(u,take,volume,at,item.offset??.15,step+overlap)
  ready?.catch(()=>loadingFailed(u))
  const cue=ctx.createConstantSource()
  cue.offset.value=0;cue.connect(u.low);cue.start(at);cue.stop(at+.05)
  u.sources.push(cue)
  cue.onended=async()=>{
   cue.disconnect();u.sources=u.sources.filter(s=>s!==cue)
   if(!active())return
   u.current=item
   u.sectionStart=at
   played.hear(items.indexOf(item))
   u.guide?.remember(item)
   // Sleep always starts softly, independent of the last night excerpt.
   if(item!==prior&&(!sleep||item.stage==='intro')){
    history=sleep?[items.indexOf(item)]:[...history,items.indexOf(item)].slice(-plan.window)
    try{localStorage.setItem(historyKey,JSON.stringify(history))}catch{}
   }
   if(ready){
    try{await ready}catch{return}
    if(!active())return
   }
   const following=u.pending||plan.next()
   u.pending=following
   const request=new AbortController()
   u.request=request
   const timeout=setTimeout(()=>request.abort(),Math.min(40000,(step-8)*1000))
   try{
    const audio=await readDeep(following,request.signal)
    schedule(following,{buffer:audio},at+step,item)
    u.pending=null
   }catch{
    if(active()){
     toast('Повторяем текущий фрагмент')
     schedule(item,{buffer:take.buffer},at+step,item)
    }
   }finally{clearTimeout(timeout);u.request=null}
  }
 }
 schedule(first,take,ctx.currentTime+.04)
}
