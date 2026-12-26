// Monochrome scores in normalized space. Each scene has its own clock.
const canvas=$('canvas'),pen=canvas.getContext('2d',{alpha:false}),space=$('#space')
const {sin,cos,PI,exp}=Math,tau=PI*2
let width,height,cx,cy,r,dpr,px=0,py=0,tx=0,ty=0,last=0,frame=-1,f0=0,f1=0,f2=0
const freq=new Uint8Array(1024)
// A fixed, dithered light field keeps faint contours visible without flicker.
const halo=document.createElement('canvas')
halo.width=halo.height=960
const light=halo.getContext('2d')
const pixels=light.createImageData(960,960)
for(let y=0;y<960;y++)for(let x=0;x<960;x++){
 const distance=Math.hypot(x-480,y-480)/480
 const intensity=Math.max(0,1-distance*distance)**3
 const value=8+intensity*(18+12*(Math.random()-.5))
 const offset=4*(y*960+x)
 pixels.data.fill(value,offset,offset+3)
 pixels.data[offset+3]=255
}
light.putImageData(pixels,0,0)
// Keep the drawing scale independent from the full-window gesture surface.
const bounds=$('#stageBounds')||space
let lastNoise=null
let immersion=0,frostLimit=0,expansion=0
// Extra room around each drawing when the transport disappears. The meadow,
// rain, frost and game already expand in their own drawing coordinates.
const growth=[.12,.15,.16,0,.29,.29,0,.1,0,0,0,.12,0,0,.1,.15]
function sceneScale(i){
 if(!expansion)return 1
 const gain=growth[i]??(i===32?0:.22)
 // Panoramas have a separate horizontal fit. Preserve their outer edges
 // on narrow screens and leave room for the full height of compact scores.
 const room=width/Math.max(1,r)
 const span=i===2?3.85:i===4?1.12:i===5?1.08:i===7?1.55:i===15?1.75:2.6
 const cap=i===1||i===11?gain:Math.max(0,.466*room/span-1)
 return 1+Math.min(gain,cap)*expansion
}
function size(){
 width=innerWidth;height=innerHeight
 const b=bounds.getBoundingClientRect()
 frostLimit=$('#current')?.getBoundingClientRect().top||b.bottom
 cx=b.left+b.width*.5;cy=b.top+b.height*.5
 r=Math.min(b.height*.442,b.width*.321)
 dpr=Math.min(devicePixelRatio,2)
 const w=Math.round(width*dpr),h=Math.round(height*dpr)
 if(canvas.width!==w)canvas.width=w
 if(canvas.height!==h)canvas.height=h
 pen.setTransform(dpr,0,0,dpr,cx*dpr,cy*dpr)
 frame=-1
}
// A canvas resize clears it immediately. Resize and paint in the same frame.
let resizePending=false
let scheduledFrame=null
function requestPaint(){
 if(scheduledFrame===null)scheduledFrame=requestAnimationFrame(render)
}
function invalidateSize(){resizePending=true;requestPaint()}
addEventListener('resize',invalidateSize)
size();new ResizeObserver(invalidateSize).observe(bounds)
space.onpointermove=e=>{tx=(e.clientX-cx)/width;ty=(e.clientY-cy)/height}
space.onpointerleave=()=>{tx=ty=0}
const weights=titles.map((_,i)=>+(i===0)), clocks=titles.map(()=>0)
const phases=titles.map(()=>2)
let entrance=2, entering=2, sparkPeak=0, shimmer=0, highFloor=0
let identity=-1, energy=0, wasStill=false
function band(a,b){
 let peak=0
 for(let i=a;i<b;i++)peak=Math.max(peak,freq[i])
 return peak/255
}
// Use the display clock, including 90/120/144 Hz. Spread occasional late
// frames across subsequent paints without changing a scene's time scale.
let cadence=0, debt=0
function frameTime(now){
 const elapsed=Math.max(0,(now-last)/1000)
 last=now
 if(!cadence||elapsed>.15){
  debt=0
  cadence=elapsed>.15||!elapsed?1/60:elapsed
  return cadence
 }
 cadence+=(elapsed-cadence)*.15
 const dt=Math.min(elapsed+debt,Math.max(cadence*1.35,elapsed*.58),cadence+debt*.25)
 debt+=elapsed-dt
 return dt
}
const courseDuration=20
const contacts=[1,1.64,2,3,5.5,7,7.9,8.8,9.7,10.6,11.5,15,18.8]
let cueTarget=null
// Once per approach look ahead in the active recording for a nearby attack.
// Adapt travel time gently, never reposition the ball or change audio speed.
function courseClock(t,dt){
 const next=contacts.find(at=>at>t%courseDuration)
 if(!next||!unit?.shapeClip){cueTarget=null;return t+dt}
 const hit=Math.floor(t/courseDuration)*courseDuration+next
 const left=hit-t
 const clip=unit?.shapeClip
 if(left>.62)return t+dt
 if(cueTarget?.hit!==hit||cueTarget.clip!==clip){
  const pcm=clip.buffer.getChannelData(0),rate=clip.buffer.sampleRate
  const expected=ctx.currentTime+left
  const limit=Math.min(.11,left*.16)
  let best=.00005,offset=0
  for(let j=-10;j<=10;j++){
   const delta=j*limit/10
   const k=Math.round((expected+delta-clip.origin)*rate)
   const window=Math.floor(.026*rate)
   if(k<window||k+window>=pcm.length)continue
   let power=0
   for(let i=0;i<window;i+=4)power+=pcm[k+i]**2-pcm[k-i]**2
   const score=power/window*(1-.005*j*j)
   if(score>best){best=score;offset=delta}
  }
  // Spread the adjustment over the approach. Velocity at both ends is 1.
  cueTarget={clip,hit,start:t,seconds:left+offset,offset,elapsed:0}
 }
 cueTarget.elapsed+=dt
 const u=Math.min(1,cueTarget.elapsed/cueTarget.seconds)
 return cueTarget.start+cueTarget.elapsed-cueTarget.offset*u*u*(3-2*u)
}
// Follow the session envelope. For tracks with a steady beat, fit a whole
// number of beats into each loop without resetting the drawing.
const workBeats={16:.5,17:.6,26:.995}
let sceneRecord=null,focusDuration=0
function sessionClock(i,t,dt){
 if(!timed()&&!record?.interval)return t+dt
 if(armed||loading)return t
 const duration=record.minutes*60
 const elapsed=Math.max(0,Math.min(duration,ctx.currentTime+duration-deadline))
 const beat=workBeats[i],src=unit.sources?.[0]
 let target=elapsed
 if(!unit.route?.length&&beat&&src?.loop&&src.loopEnd>src.loopStart){
  const span=src.loopEnd-src.loopStart
  const cycles=Math.max(0,(elapsed-src.loopStart)/span)
  // Blend the phase difference over the last two seconds of the crossfade.
  const left=(1-(cycles%1))*span
  const part=Math.max(0,1-left/2)
  const correction=Math.round(span/beat)*beat-span
  target+=(Math.floor(cycles)+part*part*(3-2*part))*correction
 }
 // Ignore audio block quantisation. Catch up immediately after a background tab.
 const delta=target-t-dt
 if(Math.abs(delta)>.45)return target
 return t+dt+Math.max(-.14*dt,Math.min(.14*dt,delta*(1-exp(-5*dt))))
}
function render(now,mirror=false){
 if(!mirror)scheduledFrame=null
 if(resizePending){resizePending=false;size()}
 const id=mainIndex(), active=playing&&!loading&&unit?.serial===revision
 const cinema=+(document.body.classList.contains("cinema")||document.body.classList.contains("listening")&&!document.body.classList.contains("keepTime"))
 const target=window.sonaStage ? (cinema ? 1 : document.fullscreenElement ? .28 : 0) : 0
 if(sessionArt[id]&&record!==sceneRecord){
  clocks[id]=record?.offset||0
  if(id===18)focusDuration=timed()||record?.interval?record.minutes*60:0
  if(id===identity){entrance=0;frame=-1}
 }
 sceneRecord=record
 if((id===11||id===solfeggio.id)&&record?.t!==lastNoise){lastNoise=record?.t;frame=-1}
 if(!weave.active&&expansion===target&&immersion===cinema&&frame===shape&&identity===id&&still===wasStill&&
    (still||(!active&&energy===0&&weights[id]===1&&entrance>=2))){
  last=now;debt=0;cadence=0
  return
 }
 if(!mirror)requestPaint()
 const dt=frameTime(now)
 // Mode changes share their outlines. Scenarios keep their timed entrances.
 if(id!==identity){
  weave.begin(identity,id)
  if(id===12&&window.moonLake&&weights[id]<.001)clocks[id]=0
  if(identity===-1){weights.fill(0);weights[id]=1}
  entrance=identity===-1?2:weights[id]>.12?phases[id]:0
  if(identity===-1&&(id===10||id===11||id===13||id===14||id===15))entrance=0
 }
 const weaving=weave.advance(dt)
 entrance=still||weaving?2:Math.min(2,entrance+dt)
 frame=shape;identity=id;wasStill=still
 const ease=(a,b,k)=>still||Math.abs(a-b)<.001?b:b+(a-b)*exp(-dt*k)
 immersion=still?cinema:Math.min(1,Math.max(0,immersion+(cinema?1:-1)*dt/.84))
 expansion=ease(expansion,target,4.8)
 energy=ease(energy,active?1:0,active?3.6:5)
 // Keep the previous silhouette visible while the first strokes of a new phase arrive.
 const blend=window.sonaStage?.sequences?.focus?2.75:5
 if(!weaving)for(let i=0;i<weights.length;i++)weights[i]=ease(weights[i],+(id===i),blend)
 if(analysis&&active&&!still)analysis.getByteFrequencyData(freq)
 else freq.fill(0)
 f0=ease(f0,band(1,7),5);f1=ease(f1,band(8,44),4);f2=ease(f2,band(45,310),6)
 px=ease(px,tx*energy,3);py=ease(py,ty*energy,3)
 highFloor=ease(highFloor,f2,1.6)
 sparkPeak=Math.max(sparkPeak*exp(-6*dt),Math.min(1,(f2-highFloor)*7))
 shimmer=ease(shimmer,sparkPeak,8)
 advanceFocus(dt,active)
 pen.fillStyle=window.sonaStage?'#000':'#080808'
 pen.fillRect(-cx-1,-cy-1,width+2,height+2)
 if(r<=0)return
 pen.save()
 pen.translate(0,(height*.5-cy)*immersion*immersion*(3-2*immersion))
 const radius=r*(1.94+.06*f0)
 // The visual outro follows the six-second audio fade, including after a resize.
 const remaining=timed()&&limit&&!armed?Math.max(0,deadline-ctx.currentTime):Infinity
 const tail=finished?0:Math.min(1,remaining/6)
 const lastLight=tail*tail*(3-2*tail)
 if(!window.sonaStage)pen.drawImage(halo,-radius,-radius,2*radius,2*radius)
 pen.translate(px*r*.08,py*r*.08)
 pen.scale(r,r)
 pen.strokeStyle=pen.fillStyle='#fff'
 pen.lineCap='round'
 if(weave.active)weave.origin()
 pictures.forEach((draw,i)=>{
  if(weights[i]<.001)return
  weave.capture(i)
  if(i===id)phases[i]=entrance
  entering=phases[i]
  opacity=weights[i]*(i===id?.28+.72*Math.min(1,entering*3):1)
  if(window.sonaStage&&sessionArt[i]&&i===id)opacity*=.18+.82*lastLight
  pen.save()
  const locked=i===solfeggio.id||sessionArt[i]||i===1||i===2||i===3||i===6||i===7||i===8||i===9||i===10||i===11||i===13||i===14||i===15
  const zoom=sceneScale(i)*(locked?1:.83+.15*energy+(i===0?0:.025*f0))
  pen.scale(zoom,zoom)
  // Let ordinary scenes come to rest over the output ramp without altering
  // the elapsed-time clock of a timed recording.
  const coast=window.sonaStage&&!timed()&&unit&&!finished?Math.max(0,(energy-.43)/.57):0
  const step=still||i!==id?0:active?dt:dt*coast
  if(sessionArt[i]){
   if(i===id&&i===18&&(finished||window.sonaStage?.sequences?.done))clocks[i]=record.minutes*60
   else if(step)clocks[i]=sessionClock(i,clocks[i],step)
  }
  else if(step&&i===9)clocks[i]=courseClock(clocks[i],step)
  else if(step&&i===8)clocks[i]+=step*(1+.045*f1)
  else if(step)clocks[i]+=step*(locked||(i===12&&window.moonLake)?1:1+.09*f1+.16*accent)
  if(locked)draw(clocks[i],step)
  else draw(clocks[i])
  pen.restore()
 })
 weave.draw()
 pen.restore()
 window.sonaStage?.draw(now)
}
let opacity=1
// The duration picker and the player can draw simultaneously. Keep each
// context, pen weight and entrance independent, even during a crossfade.
function drawingTools(pen,mini=false){
 const alphaScale=()=>mini?1:opacity
 function stroke(alpha,w=1){
  pen.globalAlpha=Math.min(1,Math.max(0,alpha*alphaScale()))
  const weight=mini?Math.max(.013,1.75*Math.min(2,devicePixelRatio)/pen.canvas.height)
                   :(1+.18*accent)*Math.max(1,r/220)/r
  pen.lineWidth=w*weight
  pen.stroke()
 }
 function line(x,y,X,Y,a=.35,w=1){
  pen.beginPath();pen.moveTo(x,y);pen.lineTo(X,Y);stroke(a,w)
 }
 function ring(x,y,R,a=.5,w=1,start=0,end=tau){
  pen.beginPath();pen.arc(x,y,R,start,end);stroke(a,w)
 }
 function point(x,y,R,a=1){
  pen.beginPath();pen.arc(x,y,R,0,tau)
  pen.globalAlpha=a*alphaScale();pen.fill()
 }
 const loop=x=>x-Math.floor(x)
 const bell=x=>sin(PI*x)**2
 const tilt=(a,draw)=>{pen.save();pen.rotate(a);draw();pen.restore()}
 function path(at,a=.8,w=1,n=96){
  pen.beginPath()
  for(let j=0;j<=n;j++)pen.lineTo(...at(j/n))
  stroke(a,w)
 }
 function ellipse(x,y,w,h,a=.7,angle=0){
  pen.beginPath();pen.ellipse(x,y,w,h,angle,0,tau);stroke(a)
 }
 const clamp=u=>Math.max(0,Math.min(1,u))
 const smooth=u=>{u=clamp(u);return u*u*(3-2*u)}
 const rise=(delay=0,d=.76)=>mini?1:smooth((entering-delay)/d)
 const polar=(a,d)=>[d*cos(a),d*sin(a)]
 // The moving nib has a small luminous core and a soft penumbra.
 function nib(x,y,size=.03,a=1){
  const d=size*(mini?1.32:1+.26*shimmer+.2*accent)
  if(a<=0)return
  const haloRadius=Math.min(.125,d*3.8)
  const glow=pen.createRadialGradient(x,y,0,x,y,haloRadius)
  glow.addColorStop(0,'#ffffff73')
  glow.addColorStop(.5,'#ffffff14')
  glow.addColorStop(1,'#ffffff00')
  pen.fillStyle=glow;point(x,y,haloRadius,a)
  pen.fillStyle='#fff';point(x,y,d,a)
 }
 return {alphaScale,stroke,line,ring,point,loop,bell,tilt,path,ellipse,clamp,smooth,rise,polar,nib}
}
const stageInk=drawingTools(pen)
const weave=createWeave(stageInk)
const {stroke,line,ring,point}=stageInk
function cross(x,y,d,a){
 line(x-d,y,x+d,y,a);line(x,y-d,x,y+d,a)
}
let focusTime=0, accentPeak=0, accent=0, baseline=0
function advanceFocus(dt,active){
 if(still||!active){accentPeak*=exp(-dt*7);accent*=exp(-dt*6);return}
 const level=.6*band(2,16)+.4*band(17,100)
 baseline+=(level-baseline)*(1-exp(-dt*3))
 accentPeak=Math.max(accentPeak*exp(-dt*7),Math.min(1,(level-baseline)*5))
 accent+=(accentPeak-accent)*(1-exp(-dt*10))
 if(mainIndex()===0)focusTime+=dt*(1+accent*.34)
}
// Independent layers share a lattice. Leading and trailing edges have
// separate arrival times so that the incoming marks stretch in flight.
function instrument(){
 const cycle=Math.floor(focusTime/15)
 const t=focusTime%15
 const c=Math.min(.65,width/(5.2*r))
 weave.trace(0,8,(i,u)=>[(u+i%2-1)*width*.395/r,(Math.floor(i/2)-1.5)*c])
 const clamp=x=>Math.min(1,Math.max(0,x))
 const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
 const mix=(a,b,u)=>a+(b-a)*u
 const gate=(s,len)=>ease(s/.14)*ease((len-s)/.24)
 const pulse=energy*accent
 const box=(x,y,w,h,a,angle=0)=>{
  if(a<=0)return
  pen.save()
  const enter=ease((entering-.09*(x+1))/.72)
  pen.translate(x*c,(y+(x>0?3:-3)*(1-enter))*c);pen.rotate(angle)
  pen.beginPath();pen.rect(-w*c/2,-h*c/2,w*c,h*c)
  stroke(a*enter,1.23+.65*pulse)
  pen.restore()
 }
 // Extend the same half-cell lattice to the viewport, fading its edges
 // independently from the foreground marks and their local clipping area.
 if(window.sonaStage){
  const m=pen.getTransform()
  const left=-m.e/m.a,top=-m.f/m.d,W=canvas.width/m.a,H=canvas.height/m.d
  // Both directions share the same envelope so no line crosses the controls.
  const reveal=ease(immersion)
  const bottom=.79+.14*reveal
  const across=u=>ease((Math.min(u,1-u)-.055)/.17)
  const down=u=>(.54+.46*ease(u/.2))*ease((bottom-u)/.31)
  function fade(x,y,profile){
   const g=pen.createLinearGradient(left,top,left+x,top+y)
   for(let i=0;i<=48;i++){
    const u=i/48
    g.addColorStop(u,'rgba(255,255,255,'+profile(u)+')')
   }
   return g
  }
  pen.save()
  const strength=(.22+.035*reveal)*opacity*ease(entering/.65)
  pen.lineWidth=1.1*dpr/m.a
  for(const vertical of [true,false]){
   const start=vertical?left:top,span=vertical?W:H
   pen.strokeStyle=vertical?fade(0,H,down):fade(W,0,across)
   for(let k=Math.ceil(start/c-.5);(k+.5)*c<start+span;k++){
    const v=(k+.5)*c,u=(v-start)/span
    pen.globalAlpha=strength*(vertical?across(u):down(u))
    pen.beginPath()
    if(vertical){pen.moveTo(v,top);pen.lineTo(v,top+H)}
    else{pen.moveTo(left,v);pen.lineTo(left+W,v)}
    pen.stroke()
   }
  }
  // A small soft mask keeps the title legible without interrupting
  // the lattice across the whole width of the scene.
  if(immersion<1){
   pen.setTransform(dpr,0,0,dpr,width/2,height*(width<=740&&height>width?.60:.63))
   pen.scale(Math.min(width*.36,Math.max(115,width*.10)),Math.max(42,height*.072))
   const mask=pen.createRadialGradient(0,0,.25,0,0,1)
   mask.addColorStop(0,'#000');mask.addColorStop(1,'#0000')
   pen.fillStyle=mask;pen.globalAlpha=(1-immersion)*opacity
   pen.fillRect(-1,-1,2,2)
  }
  pen.restore()
 }
 pen.beginPath();pen.rect(-2.32*c,-1.56*c,4.64*c,3.12*c);pen.clip()
 if(!window.sonaStage)for(let i=-1.5;i<=1.5;i++){
  const a=ease((entering-.085*(i+1.5))/.54)
  line(i*c,-1.56*c,i*c,(-1.56+3.12*a)*c,.2*a)
  line(-2.32*c,i*c,(-2.32+4.64*a)*c,i*c,.2*a)
 }

 function arrival(s,axis,lane,dir){
  if(s<0||s>1.35)return
  const edge=axis?1.7:2.46
  const head=mix(edge,.926,1-(1-clamp(s/.46))**3)
  const tail=mix(edge,1.074,ease((s-.105)/.42))
  const pos=dir*(head+tail)/2
  const length=tail-head, thin=.047+.1*ease((s-.42)/.22)
  const angle=PI/4*ease((s-.64)/.4)
  box(axis?lane:pos,axis?pos:lane,axis?thin:length,axis?length:thin,.92*gate(s,1.35),angle)
 }
 function flight(s,dir){
  for(let i=-1;i<=1;i++){
   arrival(s-.076*(1+i),true,i,dir)
   arrival(s-.31-.065*(1-i),true,i,-dir)
  }
  arrival(s-.14,false,0,-1)
  arrival(s-.26,false,0,1)
 }
 function field(s,len,mode){
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const u=s-.085*(i+j+2),a=gate(u,len)
   if(!a)continue
   const x=i*c,y=j*c
   if(mode===0){
    const d=c*(.018+.07*ease(u/.33)+pulse*.032)
    pen.save();pen.translate(x,y);pen.rotate(PI/4*ease((u-len+.68)/.43))
    cross(0,0,d,.79*a);pen.restore()
   }else if(mode===1){
    if((i+j)%2===0)continue
    const d=.15*c*a
    for(let k=-1;k<=1;k++){
     const Y=y+k*c*.115*ease(u/.45)
     line(x-d,Y,x+d,Y,.81*a,1.25)
    }
   }else point(x,y,c*(.014+.014*pulse),a*.84)
  }
 }
 function fall(s,x,dir){
  if(s<0||s>2.15)return
  const front=mix(-2,1.49,clamp(s/.58)**2)
  const back=mix(-2,.51,ease((s-.32)/.68))
  const impact=clamp((s-.58)/.38)
  const y=dir*((front+back)/2-ease((s-1.16)/.36)-.085*sin(impact*PI))
  if(impact>0&&impact<1){
   const d=.51+.56*impact
   for(const side of [-1,1])line((x+side*d)*c,dir*1.49*c,(x+side*(d+.29))*c,dir*1.49*c,ease(impact*7)*(1-impact)*.88,1.3)
  }
  const shrink=ease((s-1.54)/.53)
  box(x*(1-shrink),y,(1-.85*shrink),Math.max(.02,front-back)*(1-.85*shrink),.94*gate(s,2.15),shrink*PI/4)
 }
 function pair(s,dir){
  for(const side of [-1,1]){
   const u=s-(side+1)*.07
   if(u<0||u>2.28)continue
   const open=ease(u/.4), close=ease((u-.52)/.48)
   const travel=ease((u-1.1)/.93)
   const d=mix(.5,1.1,close)*(1-travel)
   const size=.15+1.82*open*(1-close)
   box(side*d,side*dir*d,size,size,.9*gate(u,2.28),travel*PI*.75)
  }
 }
 function chain(s){
  for(let i=-2;i<=2;i++){
   const u=s-.084*(i+2)
   if(u<0||u>2.65)continue
   const x=i*.38,y=.42*sin(i*1.4+u*5)*ease(u/.5)*(1-ease((u-1.32)/.51))
   const a=gate(u,2.65),d=.065+.09*ease(u/.46)
   if(i%2)point(x*c,y*c,c*.035,a)
   else box(x,y,d,d,a,ease((u-.46)/.94)*PI/2)
  }
 }
 // A travelling crest hands the motion to five separate notes.
 function ribbon(s,dir){
  if(s<0||s>2.84)return
  const front=mix(-2.65,2.65,ease(s/1.73))
  const tail=mix(-2.65,2.65,ease((s-.54)/1.73))
  const amplitude=.31+.12*pulse+.08*f1
  const wave=x=>amplitude*sin(x*3.6-s*4)*cos(x*.62)
  pen.save()
  pen.scale(dir,1)
  for(let j=0;j<2;j++){
   pen.beginPath()
   for(let i=0;i<=64;i++){
    const u=i/64,x=mix(tail,front,u)
    pen.lineTo(x*c,(wave(x)+j*.12*sin(PI*u))*c)
   }
   stroke(j?.46:.92,1.35)
  }
  point(front*c,wave(front)*c,(.038+.024*pulse)*c)
  for(let i=-2;i<=2;i++){
   const x=i*.77
   const a=ease((front-x)/.46)*ease((2.64+i*.09-s)/.39)
   if(!a)continue
   const lift=1-ease((tail-x+.36)/.77)
   const y=wave(x)*lift*c,d=c*a*(.058+.043*pulse)
   if(i%2)ring(x*c,y,d,.92*a,1.4)
   else line(x*c,y-d,x*c,y+d,a,1.6)
  }
  pen.restore()
 }
 // Carry the previous ending over the seam, including the initial still.
 // Keep the outgoing layer in its original coordinate system at the seam.
 for(const offset of [0,1]){
  const s=t+15*offset, phrase=cycle-offset
  if(s>16.7)continue
  const dir=phrase%2?-1:1
  pen.save()
  pen.scale(dir,1)
  field(s-14.17,2.03,1);fall(s-14.53,0,1)
  if(offset===0){
   const variation=Math.abs(phrase%3)
   flight(s-1.22,1);field(s-2.48,1.98,0)
   pair(s-3.01,-1)
   if(variation===1)chain(s-4.63)
   else ribbon(s-4.48,variation===2?-1:1)
   if(variation===2){
    field(s-6.54,1.42,2);fall(s-6.99,0,-1)
   }else{
    fall(s-6.61,-1,1);fall(s-6.97,1,-1)
   }
   field(s-7.77,1.49,1);flight(s-8.91,-1)
   pair(s-10.06,1);field(s-10.96,1.87,0)
   if(variation===1)ribbon(s-11.92,-1)
   else chain(s-12.02)
  }
  pen.restore()
 }
}
function scenarioIllustrations(pen,mini=false){
 const ink=drawingTools(pen,mini)
 const {alphaScale,stroke,line,ring,point,loop,bell,tilt,path,ellipse,clamp,smooth,rise,polar,nib}=ink
 // Leave the same quiet margin around a score on narrow stages.
 function fitScore(halfWidth){
  if(mini)return
  const scale=Math.min(1,width*.455/(r*halfWidth))
  pen.scale(scale,scale)
 }
 function gleam(x,y,d,a){
  if(a<=0)return
  const g=pen.createRadialGradient(x,y,0,x,y,d)
  g.addColorStop(0,'#ffffff8c');g.addColorStop(.28,'#ffffff33');g.addColorStop(1,'#ffffff00')
  pen.fillStyle=g;point(x,y,d,a);pen.fillStyle='#fff'
 }

 // Deep Work — the stack from the session menu, in exploded projection.
 // A pulse refracts at each sheet. Alternate stacks shift on different axes.
 function deepWork(t){
  fitScore(1.48)
  const beat=(t-.03)/workBeats[16]
  const pass=loop(beat/8)*8
  const level=4-Math.abs(pass-4)
  const edge=Math.min(level,4-level)
  const focus=level+(level<2?-1:1)*edge*(1-clamp(edge/.73))**2
  const planeY=j=>(j-2)*.27+.028*sin(t*1.17-j*.72)
  const axis=rise(.1,1.15)
  const rim=.434
  // Points fading out along the two diagonals give a stationary scale.
  for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++){
   const x=(i-j)*.246,y=(i+j)*.104
   const dist=Math.abs(x)+Math.abs(y)*1.34
   const a=smooth((dist-1.05)/.6)*smooth((2.95-dist)/1.55)
   if(a>.01)point(x,y,.0054,a*axis*(.27+.23*cos(2.7*dist-t*1.6)))
  }
  for(const side of [-1,1]){
   for(const sign of [-1,1]){
    const at=u=>[side*(.82+1.61*u),sign*(.82+1.61*u)*rim]
    path(at,.105*axis,.85,1)
    const u=loop(t/4+(side*sign+1)*.25)
    path(v=>at(1-u+.22*v),axis*bell(u)*.42,1,1)
   }
  }
  line(0,-1.08*axis,0,1.08*axis,.16*axis)
  for(let j=4;j>=0;j--){
   const h=rise(.12*(4-j),.85)
   const dir=j%2?1:-1
   const drift=sin(.68*t+j*.6)**4
   const slide=.34*drift*dir*sin(.52*t+j*.89)
   const x=dir*(1-h)*1.65+slide
   const y=planeY(j)+rim*(x*dir)
   const hit=exp(-3.9*(focus-j)**2)
   const lit=.18+.08*(4-j)+hit*.45
   const span=1.02-.025*cos(t*.84-j*.62)
   const diamond=(u,d=1)=>{
    // Unit L1 circle, so the four corners fall exactly on path vertices.
    const v=loop(u)*4
    return [x+span*d*(Math.abs(v-2)-1),y+span*d*rim*(Math.abs((v+3)%4-2)-1)]
   }
   pen.beginPath()
   for(let k=0;k<4;k++)pen.lineTo(...diamond(k/4))
   pen.closePath()
   const glass=pen.createLinearGradient(x,y-rim,x,y+rim)
   glass.addColorStop(0,'#ffffff00');glass.addColorStop(.78,'#ffffff0c');glass.addColorStop(1,'#ffffff42')
   pen.fillStyle=glass;pen.globalAlpha=alphaScale()*h*(.22+.62*hit);pen.fill();pen.fillStyle='#fff'
   path(u=>diamond(.5+u*.5),h*lit*.69,1,2)
   path(u=>diamond(u*.5),h*lit,1.18,2)
   path(u=>{const [X,Y]=diamond(u*.5);return [X,Y+.022]},h*(.12+.25*hit),.8,2)
   for(const s of [-1,1]){
    const X=x+s*span
    point(X,y,.009,h*(.56+.42*hit))
    const end=.5+.25*s
    const offset=loop(beat/8-j*.048)
    const a=h*(.45+.48*hit)
    const at=u=>diamond(end+s*(u-.5))
    for(let k=0;k<6;k++)path(v=>at(offset-.016*(k+v)),a*(1-k/6),1.35,4)
    point(...at(offset),.012,a)
   }
   // After contact an expanding wave travels to the edge of the glass.
   for(const mark of j===0||j===4?[j]:[j,8-j]){
    const p=loop((beat-mark)/8)*8/1.76
    if(p>=1)continue
    path(u=>diamond(u,smooth(p)),.68*h*bell(p),1.1,4)
   }
   if(hit>.01)gleam(0,planeY(j),.56,h*hit*(.22+.17*(mini?.6:f0)))
  }
  const Y=planeY(focus)
  const a=rise(.42,.68)
  const pulse=cos(beat*PI)**6
  line(0,Y-.24,0,Y+.24,.35*a,1.15)
  gleam(0,Y,.23,a*(.48+.46*pulse))
  nib(0,Y,.021+.008*pulse,a)
 }

 // Quick Focus — the light runs a slalom. Gates and the trail share the
 // same continuous course so the core crosses each aperture on the beat.
 const slalom=[0,-1,-1,0,1,2,1,1,0,-1,-2,-1,0,0,1,0,
  -1,-2,-1,0,0,1,0,-1,-1,0,1,2,1,0,-1,0]
 function sprint(t){
  fitScore(2.03)
  const beat=(t-.07)/workBeats[17]
  const h=rise(.04,.96)
  const x=.37*sin(.78*t-.25)+.1*sin(1.72*t)
  const lane=n=>slalom[(n%slalom.length+slalom.length)%slalom.length]*.307
  const y=u=>{
   const n=Math.floor(u),v=smooth((u-n-.095)/.81)
   return lane(n)*(1-v)+lane(n+1)*v
  }
  const route=u=>[x+.786*(u-beat),y(u)]
  const fade=X=>smooth((2.73-Math.abs(X))/1.54)
  // Moving dashes and a stationary, barely visible staff.
  for(let j=-2;j<=2;j++){
   const Y=j*.307,a=rise(.075*Math.abs(j),.86)
   for(const s of [-1,1]){
    line(0,Y,s*1.94*a,Y,.077*a,.9)
    for(let k=0;k<6;k++)point(s*(k+.5)*.38,Y,.005,a*(.28-.04*k))
   }
   for(let k=0;k<4;k++){
    const v=loop((k+1)/4-t*(.19+.041*cos(j*5))+j*.12)
    const X=5.6*v-2.8
    line(X,Y,X+.09+.21*bell(v),Y,.36*bell(v)*a,1.05)
   }
  }
  for(let j=Math.floor(beat)-5;j<=Math.floor(beat)+5;j++){
   const [X,Y]=route(j),d=beat-j,a=fade(X)*h
   if(a<=0)continue
   const contact=exp(-23*d*d),open=exp(-5*d*d)
   const range=.14+.102*open
   for(const s of [-1,1]){
    const edge=Y+range*s
    const end=s*(.93+.067*cos(j*1.8))
    line(X,edge,X,end,a*(.19+.16*open),.9)
    line(X,edge,X,edge+s*.12,a*(.48+.49*contact),1.45)
    line(X-.042,edge,X+.042,edge,a*(.64+.32*contact),1.25)
    if(d>0&&d<1){
     const v=smooth(d)
     const pos=edge+(end-edge)*v
     point(X,pos,.013,a*bell(d)*.82)
    }
   }
   const B=d*.92
   if(B>0&&B<1)ring(X,Y,.055+.32*smooth(B),a*.34*bell(B),1)
   if(d<0)ring(X,Y,.022,a*.53*smooth(-d*3))
  }
  const head=rise(.2,.85)
  const ahead=pen.createLinearGradient(x,0,x+2.28,0)
  ahead.addColorStop(0,'#fff');ahead.addColorStop(.62,'#ffffffb0');ahead.addColorStop(1,'#ffffff00')
  pen.strokeStyle=ahead
  path(u=>route(beat+2.94*u),.22*h,1,96)
  const trail=pen.createLinearGradient(x-2.1,0,x,0)
  trail.addColorStop(0,'#ffffff00');trail.addColorStop(.4,'#ffffff44');trail.addColorStop(1,'#fff')
  pen.strokeStyle=trail
  // Occasionally two paths separate and meet again at a gate.
  const branch=u=>.18*bell(loop(u))*bell(clamp(loop((u+2)/8)*8/3))
  for(const s of [-1,1]){
   const ribbon=u=>{
    const [X,Y]=route(u)
    return [X,Y+s*branch(u)]
   }
   path(u=>ribbon(beat-u*2.69*head),head*.89,1.34,110)
   const [X,Y]=ribbon(beat)
   const impact=cos(beat*PI)**8
   gleam(X,Y,.22,head*(.22+.28*impact))
   nib(X,Y,.028+.007*impact,head)
  }
  pen.strokeStyle='#fff'
 }

 // Focus Timer — the bezel records the full session, the inner rail marks
 // seconds. Both chambers exchange places every quarter minute. The final
 // transfer finishes with the sand at rest instead of starting another turn.
 const bowl=v=>.023+.266*smooth(v*1.17)
 // Area along the curved wall, inverted once to set the moving fill line.
 const glassArea=[0]
 for(let k=1;k<=80;k++)glassArea.push(glassArea[k-1]+bowl(.92*(k-.5)/80))
 function sandLevel(volume){
  const area=volume*glassArea[80]
  let k=1
  while(k<80&&glassArea[k]<area)k++
  return .92*(k-1+(area-glassArea[k-1])/(glassArea[k]-glassArea[k-1]))/80
 }
 function dial(t){
  const length=mini?0:focusDuration
  const seconds=length?Math.min(length,t):t
  const progress=length?seconds/length:0
  const h=rise(0,.86),top=-PI/2
  const hand=top+seconds*tau/60
  const sweep=top+tau*progress
  const face=rise(.12,1.16)
  for(let j=0;j<60;j++){
   const a=top+tau*j/60
   const bold=j%5===0,cardinal=j%15===0
   const k=rise(.011*j,.69)
   const near=exp(-490*(1-cos(hand-a)))
   const d=.918+.23*(1-k)
   line(...polar(a,d-(cardinal?.109:bold?.076:.039)),...polar(a,d),
    k*(.28+.43*bold+.26*near),bold?1.36:.95)
   if(cardinal)point(...polar(a,.76),.01,h*.75)
  }
  ring(0,0,1,.21*face,1,top,top+tau*face)
  if(progress>0)ring(0,0,1,face*.94,1.95,top,sweep)
  if(length)nib(...polar(sweep,1),.015,face)
  ring(0,0,.718,.145*h)
  for(let i=0;i<20;i++){
   ring(0,0,.718,h*(1-i/20)**2,1.42,hand-.047*(i+1),hand-.047*i)
  }
  nib(...polar(hand,.718),.022,h)
  const last=length&&seconds>=length-15
  const time=last?seconds-(length-15):seconds%15
  const turn=last?0:smooth((time-13.44)/1.56)
  const flow=smooth((time-.12)/13)
  const light=rise(.38,1.03)
  tilt(PI*(turn+1-h),()=>{
   // Smoothly curved glass with slim lips. The pile advances by area.
   const level=sandLevel(1-flow)
   for(const s of [-1,1]){
    const a=h*.84
    line(-.32*h,s*.463,.32*h,s*.463,.95*h,1.54)
    line(-.242*h,s*.492,.242*h,s*.492,.42*h,.91)
    for(const side of [-1,1]){
     path(u=>[side*bowl(u),s*.455*u],a,1.19,32)
     path(u=>[side*(bowl(.46+.34*u)-.027),s*.455*(.46+.34*u)],.29*h,.9,18)
    }
    const fill=s===1?flow:1-flow
    if(fill<=0)continue
    const shade=light*clamp(fill*17)
    const edge=s>0?.92:0
    const d=level
    const bend=.085*bell(flow)**.45
    // Follow the wall on both sides; the sand never leaves the glass.
    const lip=u=>[u*(bowl(d)-.017),s*.455*(d-s*bend*(1-u*u))]
    const wall=u=>{
     const v=d+(edge-d)*Math.abs(u)
     return [Math.sign(u)*(bowl(v)-.017),s*v*.455]
    }
    pen.beginPath()
    for(let k=32;k>0;k--)pen.lineTo(...wall(-k/32))
    for(let k=-12;k<=12;k++)pen.lineTo(...lip(k/12))
    for(let k=1;k<=32;k++)pen.lineTo(...wall(k/32))
    pen.closePath()
    // Orient shading and grains relative to the glass. After a half
    // turn the last frame of this pile is the first of the next one.
    const sand=pen.createLinearGradient(0,0,0,.455*.92*s)
    sand.addColorStop(0,'#fff');sand.addColorStop(1,'#ffffff21')
    pen.fillStyle=sand;pen.globalAlpha=alphaScale()*shade*.33;pen.fill();pen.fillStyle='#fff'
    path(u=>lip(u*2-1),shade*.85*clamp(flow*19)*clamp((1-flow)*19),1,24)
    for(let j=1;j<=74;j++){
     const v=loop(j*.618)*.91
     const u=loop(j*.21743+.13*sin(j*2.12))*2-1
     const vis=smooth(s*(v-d)/.043)*smooth((.92-v)/.043)*smooth(v/.043)*smooth((bowl(v)-.02)*6)
     if(vis)point(s*u*(bowl(v)-.022),s*v*.455,.004+.002*loop(j*.35),shade*vis*(.26+.46*sin(j)**2))
    }
   }
   const pouring=smooth(time/.55)*smooth((13.42-time)/.64)*light
   for(let j=0;j<7;j++){
    const v=loop(time*1.41+j/7)
    const y=(level-.085*bell(flow)**.45)*.455*v*v
    point(.007*sin(49*j)*v,y,.006+.002*cos(j),pouring*bell(v)**.32)
   }
   gleam(0,0,.108,pouring*(.42+.42*cos(t*PI)**6))
   point(0,0,.009,pouring)
  })
 }

 // Reading — a feather follows one line of the book at a time. At the
 // carriage return the words lift into the air, starting at the outer edge.
 function reading(t){
  fitScore(1.73)
  const period=6.8,row=Math.floor(t/period),p=loop(t/period)
  const lift=smooth((p-.733)/.267)
  const progress=smooth(p/.733)
  const back=bell(lift)
  const x=-1.22+2.44*(progress-lift)
  const h=rise(.09,.96)
  function paper(X,k){
   const v=Math.abs(X)/1.48
   const wave=.04*sin(2.2*v+.91*t+Math.sign(X)*.64-.41*k)
   const curl=(.281+.038*cos(k*.75)+wave)*sin(v*PI*.87)**.89
   return .53+.051*k-curl-.05*v
  }
  for(const s of [-1,1]){
   for(let k=4;k>=0;k--){
    const a=rise(.088*(4-k)+(s+1)*.046,1.07)
    const page=u=>{
     const X=s*(1.48-.021*(4-k))*u*a
     return [X,paper(X,k)]
    }
    path(page,a*[.95,.49,.3,.17,.61][k],k===0?1.28:.93,55)
    if(k===0){
     const phase=loop(t/period+.5*(s+1)/2)
     path(u=>page(phase*u),.44*a*bell(phase),1.68,26)
    }
   }
  }
  path(u=>[.18*(2*u-1),.694+.106*bell(u)],.62*h,1.08,30)

  // Round off the spine so that the tip never bounces at the centre.
  const textLine=X=>paper(Math.sign(X)*(Math.hypot(X,.095)-.095),0)-.118
  for(let current=row-1;current<=row;current++){
   const age=t/period-current
   let a=-1.28
   for(let k=0;k<16;k++){
    const seed=sin(k*134+current*72)
    const b=Math.min(1.28,a+.101+.129*(.5+.5*seed))
    const u=(a+1.28)/2.56
    const arrive=smooth((age-u*.148)/.146)
    const depart=smooth((age-.75-.148*(1-u))/.223)
    const alpha=arrive*(1-depart)*h
    const bright=smooth((age/.733-u*.89)*8)
    const offset=.26*seed*depart+.09*(arrive-1)
    const word=v=>{
     const X=a+(b-a)*v
     return [X+offset,textLine(X)+.075*(1-arrive)-depart*(.48+.32*seed+.16*v)]
    }
    path(word,alpha*(.25+.63*bright),1.28,12)
    if(depart>0&&depart<1)point(...word(.2),.009,alpha*bell(depart))
    if(b===1.28)break
    a=b+.057
   }
  }
  const glow=rise(.35,.83)
  const y=textLine(x)-.045-.31*back
  const angle=.597-.21*x+.115*sin(t*1.68)-.48*back
  // Both vanes grow along a curved rachis. Fine notches move with the
  // barbs, so the feather flexes at the tip instead of rotating as a sprite.
  pen.save()
  pen.translate(x,y);pen.rotate(angle)
  const feather=(v,side=0,fraction=1)=>{
   const bow=.195+.068*sin(t*1.52+.71*v)
   const d=clamp((v-.19)/.81)
   const shape=sin(d*PI)**.72*(1.29-.75*d)
   const cut=(a,w)=>smooth((d-a)/w)*smooth((a+w+.016-d)/.016)
   const notch=side<0?.51*cut(.34,.065)+.22*cut(.57,.046):.42*cut(.18,.065)+.34*cut(.41,.068)
   const w=side<0?.146:.192
   return [(bow*v*v+side*fraction*w*shape*(1-notch))*glow,-1.33*v*glow]
  }
  for(const s of [-1,1]){
   pen.beginPath()
   for(let j=0;j<=110;j++)pen.lineTo(...feather(.19+.81*j/110,s))
   for(let j=36;j>=0;j--)pen.lineTo(...feather(.19+.81*j/36))
   pen.closePath()
   const silk=pen.createLinearGradient(-.13,0,.31,0)
   silk.addColorStop(0,'#ffffff07');silk.addColorStop(.52,'#ffffff26');silk.addColorStop(1,'#ffffff02')
   pen.fillStyle=silk;pen.globalAlpha=glow*alphaScale();pen.fill();pen.fillStyle='#fff'
   path(u=>feather(.19+.81*u,s),glow*(s===1?.76:.93),1.16,116)
   for(let j=0;j<9;j++){
    const v=.26+j*.069+.012*s
    const k=.126*sin((v-.18)*PI)
    path(u=>feather(v+k*u*u,s,u*.93),glow*(.31+.1*cos(2*j+t)),.86,12)
   }
  }
  path(u=>feather(u),glow*.72,1.18,42)
  pen.restore()
  gleam(x,y,.142,glow*(.43+.24*(mini?.6:f2)))
  nib(x,y,.017,glow)
 }

 // Chores — bubbles rise from a moving meniscus, with parallax between
 // flights. Each flight owns the release ripple and its own burst of spray.
 function tasks(t){
  fitScore(1.85)
  const h=rise(.04,1.15)
  const water=(x,time)=>.699+.035*sin(3.7*x-1.17*time)+.027*cos(2.51*x+.91*time)
  const surface=pen.createLinearGradient(-2.27,0,2.27,0)
  surface.addColorStop(0,'#ffffff00');surface.addColorStop(.5,'#fff');surface.addColorStop(1,'#ffffff00')
  pen.strokeStyle=surface
  for(let k=0;k<3;k++){
   path(u=>{
    const x=(2*u-1)*(2.27-.19*k)*h
    return [x,water(x,t-k*.78)+.091*k]
   },h*(.79-.28*k),1.03,104)
  }
  pen.strokeStyle='#fff'
  function glint(x,y,d,a){
   pen.beginPath()
   pen.moveTo(x,y-d)
   for(let j=0;j<4;j++){
    const X=x+.72*d*cos(PI*.5*j),Y=y+d*sin(PI*.5*j)
    pen.quadraticCurveTo(x,y,X,Y)
   }
   pen.fillStyle='#fff';pen.globalAlpha=a*alphaScale();pen.fill()
  }
  function bubble(x,y,d,a,phase,age){
   const yaw=.24*sin(phase+1.76*t)
   const stretch=.028*sin(t*3+phase)+.16*(1-smooth(age/.17))
   pen.save();pen.translate(x,y);pen.rotate(yaw);pen.scale(1-stretch,1+stretch)
   const shell=pen.createRadialGradient(-.062*d,-.02*d,d*.22,0,0,d)
   shell.addColorStop(0,'#ffffff00');shell.addColorStop(.61,'#ffffff08')
   shell.addColorStop(.86,'#ffffff14');shell.addColorStop(1,'#ffffff38')
   pen.fillStyle=shell;point(0,0,d,a*.75);pen.fillStyle='#fff'
   const edge=pen.createLinearGradient(-.55*d,-d,.55*d,d)
   edge.addColorStop(0,'#fff');edge.addColorStop(.32,'#ffffff6e')
   edge.addColorStop(.64,'#ffffff31');edge.addColorStop(1,'#ffffffda')
   pen.strokeStyle=edge
   ring(0,0,d,a,1.08)
   pen.strokeStyle='#fff'
   const start=3.46+.13*sin(t+phase)
   ring(0,0,d*.841,a*(mini?.92:.74+.24*shimmer),1.26,start,start+.66)
   ring(0,0,d*.84,a*.75,1.1,start+.79,start+.885)
   ring(0,0,d*.924,a*.59,.88,.51,1.57)
   if(d>.16){
    const shine=bell(loop(t/4.75+phase*.537))**4*(mini?1:.83+.17*shimmer)*smooth((d-.16)/.046)
    glint(.84*d*cos(start+.54),.84*d*sin(start+.54),.055*shine,a*.84*shine)
   }
   pen.restore()
  }
  // Size, launch site, time aloft, phase, height. The larger bubbles
  // alternate across the centre while the smaller ones rise at the edges.
  const flights=[
   [.061,-1.61,5.7,.16,1.18],[.082,1.48,6.9,.44,1.23],[.048,.32,4.8,.28,1.48],
   [.095,-.96,5.2,.87,1.55],[.119,.96,7.1,.05,1.34],[.14,-.41,7.45,.74,1.46],
   [.204,1.03,8.6,.61,1.54],[.229,-.98,9.71,.18,1.39],
   [.352,-.042,9.38,.51,1.57],[.26,.47,9.38,.01,1.49]
  ]
  flights.forEach(([R,base,period,offset,distance],i)=>{
   const age=loop(t/period+offset)
   const k=clamp(age/.827)
   const phase=2.8*i+t*.72
   const x=base+.14*sin(phase+3.3*k)+.084*sin(phase*.61+k)
   const y=water(x,t)-distance*(.68*k+.32*k*k)
   const pop=smooth((age-.788)/.045)
   const a=rise(.068*i,.79)
   const d=R*smooth(age/.153)*(1+.022*sin(2*t+i)+.105*pop)
   if(age<.833&&d>.001)bubble(x,y,d,a*(1-pop)*smooth(age/.052),i,age)
   if(age<.29){
    const v=age/.29
    ellipse(x,water(x,t),(.11+R)*smooth(v),.044*sin(v*PI),a*.55*bell(v))
   }
   const spray=clamp((age-.80)/.165)
   if(spray>0&&spray<1){
    for(let j=0;j<8;j++){
     const angle=j*tau/8+i
     const reach=R*(1+(.91+.32*sin(i+j))*(1-(1-spray)**3))
     const X=x+reach*cos(angle),Y=y+reach*sin(angle)+.36*spray*spray
     const light=bell(spray**.57)*a
     if(j%3===0)glint(X,Y,.046*light,light)
     else point(X,Y,.009+.004*cos(j),light)
    }
   }
  })
 }

 // Creativity — one continuous drawing in ink. Closed harmonics share
 // their first point and tangent. A new stroke starts at the end of the
 // last, and the old line fades from the tail rather than disappearing.
 const designs=[[2,5,.32],[3,7,.41],[2,3,.39],[3,8,.27],[2,7,.49],[3,5,.37]]
 function create(t){
  const time=t/(8*workBeats[26])
  const piece=Math.floor(time)
  const h=rise(0,1.66)
  for(let j=piece-1;j<=piece;j++){
   const [winding,petals,amp]=designs[(j+designs.length)%designs.length]
   const age=time-j
   const head=clamp(age),tail=smooth(age-1)
   const a=1-smooth((age-1)/.88)
   if(a<=0)continue
   const at=(u,strand=0)=>{
    const z=u*tau
    const b=z*petals
    const fall=1-cos(b)
    const drift=sin(.637*t+j)*.124
    const radius=1-amp*fall+strand*.064*(cos(b+z)-cos(z))+.042*sin(b)*sin(z+t)*bell(u)
    const angle=z*winding-PI*.5+drift*fall+.064*strand*sin(b)+.194*sin(b)*sin(t*.49+j)
    return [radius*cos(angle),radius*sin(angle)]
   }
   const begin=head-(head-tail)*h
   for(let k=-4;k<=4;k++){
    const s=k/4
    const brightness=k===0?.84:.29-.145*Math.abs(s)
    path(u=>at(begin+(head-begin)*u,s),h*a*brightness,k===0?1.24:.87,320)
   }
   const end=u=>at(head-u*Math.min(.047,head-begin))
   for(let k=0;k<6;k++)path(v=>end((k+v)/6),a*h*(1-k/6),1.76,14)
   if(j===piece){
    const beat=cos(t*PI/workBeats[26])**8
    gleam(...at(head),.212,h*(.27+.33*beat))
    nib(...at(head),.019+.005*beat,h)
   }
  }
 }

 // Rest & care. Soft light can follow the recording without changing the
 // tempo of a breath or the weight of anything resting on the water.
 const bass=()=>mini?.48:f0
 const air=()=>mini?.35:shimmer
 const noiseAt=n=>loop(sin(35.65*n+2.47)*618.273)
 function mist(x,y,rx,ry,a){
  if(a<=0||rx<=0||ry<=0)return
  pen.save()
  pen.translate(x,y);pen.scale(rx,ry)
  gleam(0,0,1,a)
  pen.restore()
 }
 function shade(g,a){
  pen.globalAlpha=alphaScale()*clamp(a)
  pen.fillStyle=g;pen.fill();pen.fillStyle='#fff'
 }
 function silver(x,y,X,Y,stops){
  const g=pen.createLinearGradient(x,y,X,Y)
  for(const [f,a] of stops)g.addColorStop(f,'rgba(255,255,255,'+clamp(a)+')')
  return g
 }

 // Anxiety Relief. Four seconds gathering light, six letting it go.
 // The central pocket opens first. The two folds carry the motion out
 // beyond the crossing points, with a small delay through the fabric.
 function exhale(t){
  fitScore(2.46)
  const breath=seconds=>{
   const u=loop(seconds/10)*10
   return smooth(u<4?u/4:(10-u)/6)
  }
  const b=breath(t),intro=rise(.04,1.24)
  const spread=.14+.24*b
  const axis=.056*sin(.57*t)
  const turn=.3*sin(.32*t)+.14*cos(.93*t)
  const reach=2.68
  const ink=silver(-reach,0,reach,0,[[0,0],[.12,.44],[.34,.96],[.5,.75],[.66,.96],[.88,.44],[1,0]])
  mist(0,axis,1.39,.36+.47*b,intro*(.12+.105*b))
  for(const side of [-1,1]){
   for(let k=8;k>=0;k--){
    const f=k/8,h=rise(.046*k+(side+1)*.042,1.35)
    if(!h)continue
    const loft=breath(t-.85*f)
    const radius=.235+.46*loft
    const tilt=turn+.16*sin(.61*t+side*1.45+f)
    const fold=u=>{
     const q=2*u-1,z=q*q
     const x=reach*q
     const weight=1-z
     const lift=radius*(1-.23*f)+f*.072*sin(.64*t)
     const twist=(1.49+.32*loft)*PI*q+tilt-.8*f*q
     const wing=.24*sin(2*PI*q+side*.57*t+f)*z
     const y=axis+weight*(.125*sin(PI*q)*cos(.48*t)+side*(lift*cos(twist)+wing))
     const slip=.53*f*weight*sin(1.37*PI*q+tilt)
     return [x+slip,y*(.39+.61*h)+side*.68*(1-h)]
    }
    pen.strokeStyle=ink
    const weight=k===0?1.35:k===8?1.02:.84
    path(u=>fold(.5+(u-.5)*h),h*(k===0?.98:k===8?.59:.21+.16*f),weight,128)
    pen.strokeStyle='#fff'
    // Two highlights move along the actual selvedges, never across the aperture.
    if(k===0||k===8){
     const d=breath(t-f*1.62)
     const q=.07+.36*d
     const v=side===(k===0?1:-1)?q:1-q
     const a=h*(.36+.52*bell(d))*(k===0?1:.63)
     path(u=>fold(v+.056*(u-.5)),a*.75,1.32,18)
     nib(...fold(v),k===0?.015:.011,a)
    }
   }
  }
  const h=rise(.39,1.14)
  gleam(0,axis,spread,h*(.43+.38*bass()))
  const d=.044+.042*b
  ring(0,axis,d+.037,h*(.31+.37*b),.87)
  const pearl=pen.createRadialGradient(0,axis,0,0,axis,d)
  pearl.addColorStop(0,'#ffffff10');pearl.addColorStop(1,'#ffffff72')
  pen.fillStyle=pearl;point(0,axis,d,h);pen.fillStyle='#fff'
  ring(0,axis,d,h,.96)
  nib(0,axis,.013+.005*b,h)
 }

 // Meditation. Three river stones hang independently inside an unfinished
 // brush stroke. The lowest one touches the surface and releases a ripple.
 function meditation(t){
  fitScore(1.43)
  const time=t/12
  const h=rise(0,1.52)
  const lift=u=>bell(loop(time-u))**1.35
  const base=.533-.136*lift(0)
  const middle=base-.328-.135*lift(.076)
  const top=middle-.257-.135*lift(.16)
  // A tapered, slightly irregular brush mark. Its open ends move in and out.
  const start=.49*PI+.28*sin(t*.28)
  const sweep=(1.76+.075*sin(t*.42))*PI*h
  const brush=(u,k=0)=>{
   const angle=start+u*sweep
   const wave=.012*sin(angle*3+t*.23)+.009*cos(angle*2-.31*t)
   const radius=.941+wave+k*(.009+.034*bell(u+.09))
   return [radius*cos(angle),-.094+radius*sin(angle)]
  }
  pen.strokeStyle=silver(0,-1,0,.64,[[0,.92],[.23,.56],[.56,.25],[.83,.08],[1,0]])
  for(let j=-3;j<=3;j++)path(u=>brush(u,j/3),h*(j===0?.94:.18-.028*Math.abs(j)),j===0?1.23:.86,132)
  pen.strokeStyle='#fff'
  for(const side of [-1,1]){
   const u=loop(time*.5+(side+1)*.25)
   const a=h*bell(u)
   path(v=>brush(u+.032*(v-.5)),a*.78,1.36,20)
   nib(...brush(u),.012,a)
  }
  const surface=.692
  mist(0,surface,1.34,.074,.27*h)
  for(let i=0;i<4;i++){
   const v=loop(time+i/4)
   const a=h*bell(v)**.67
   const radius=.26+1.46*v
   const y=surface+.029*v
   ellipse(0,y,radius,.158*radius,a*(.24+.23*cos(i*PI)**2),0)
   ringArc(radius,y,a)
  }
  function ringArc(radius,y,a){
   path(u=>[radius*cos(PI*(u*.43+.3)),y+.158*radius*sin(PI*(u*.43+.3))],a*.46,.98,42)
  }
  function stone(j,x,y,w,d,angle){
   const a=rise(.23*j,.99)
   const lean=(j===1?-.14:.12)
   pen.save()
   pen.translate(x+(j%2?1:-1)*.86*(1-a),y-.34*(1-a))
   pen.rotate(angle+(1-a)*.28)
   const outline=(u,inset=0)=>{
    const c=cos(u),s=sin(u)
    const Y=s*(1+.17*c*c)*(1+.038*sin(3*u+j))
    const X=c*(1+.085*s)+lean*Y
    return [w*(1-inset)*X,d*((1-inset)*Y+inset*.52+.11*c*sin(j+1))]
   }
   mist(-.18*w,-d,w*1.18,.156,a*(.25+.18*lift(.076*j)))
   pen.beginPath()
   for(let k=0;k<=92;k++)pen.lineTo(...outline(tau*k/92))
   pen.closePath()
   shade('#000',a)
   const light=silver(-w*.28,-d,w*.09,d,[[0,.34],[.19,.13],[.66,.017],[1,.055]])
   shade(light,a)
   pen.strokeStyle=silver(-w*.56,-d,w*.59,d,[[0,1],[.35,.78],[.8,.33],[1,.64]])
   stroke(a,1.23)
   pen.strokeStyle='#fff'
   const phase=sin(t*.57-j)
   for(let k=1;k<5;k++){
    const from=PI*(.97+.056*k+.05*phase)
    const len=PI*(.78-.107*k+.056*phase)
    path(u=>outline(from+len*u,k*.118),(.34-.063*k)*a,.82,48)
   }
   path(u=>outline(PI*(1.27+.18*u+.092*phase)),a*(.6+.29*air()),1.48,27)
   pen.restore()
  }
  stone(0,0,base,.623,.159,.017*sin(.47*t))
  stone(1,-.037+.068*sin(.36*t),middle,.442,.147,-.054+.047*sin(.44*t))
  stone(2,.018+.051*sin(.37*t+.71),top,.272,.105,.094*cos(t*.46))
  const v=top-.252-.023*sin(t*.86)
  const a=rise(.8,.98)
  gleam(0,v,.146,a*(.38+.31*bass()))
  nib(0,v,.021,a)
 }

 // Self Care. Both hands follow the release. The four wing panels hinge
 // at the thorax, with the hindwings trailing the forewings.
 function care(t){
  const release=bell(loop(t/12.8))**1.12
  const h=rise(.53,1.19)
  const flap=2.1*t+.69*sin(t*1.45)+.19*sin(.77*t)
  const x=.165*release*sin(.73*t),y=-.081-.393*release-.032*sin(flap)
  const sway=.16*sin(t*.57)*release
  const flicker=.43+.31*air()
  function curve(points,a,w=1){
   pen.beginPath()
   pen.moveTo(points[0],points[1])
   for(let i=2;i<points.length;i+=6)
    pen.bezierCurveTo(points[i],points[i+1],points[i+2],points[i+3],points[i+4],points[i+5])
   stroke(a,w)
  }
  for(let i=0;i<14;i++){
   const v=loop(t/(7+noiseAt(i)*5)+noiseAt(i+11))
   const side=i%2?1:-1
   const X=side*(.32+.77*noiseAt(i*3.1))+.078*sin(t*.84+i)
   const Y=.44-1.65*v
   point(X,Y,.005+.005*noiseAt(i+2),h*bell(v)*(.4+.31*release))
  }
  for(const side of [-1,1]){
   const a=rise(.058*(side+1),1.19)
   pen.save()
   pen.scale(side,1)
   pen.translate(.054*release+.7*(1-a),.073*release+.34*(1-a))
   pen.rotate(.094*release-.06*(1-a))
   pen.strokeStyle=silver(0,-.4,0,.99,[[0,.67],[.26,1],[.74,.72],[1,0]])
   curve([.255,.975,.238,.797,.355,.753,.566,.625,
    .843,.466,.942,.34,.979,.087,
    1.001,-.076,1.019,-.242,1.019,-.343,
    .911,-.362,.826,-.181,.776,.071,
    .749,.178,.633,.228,.53,.295],a,1.39)
   curve([.77,.096,.672,.056,.61,.099,.49,.178,
    .354,.267,.238,.245,.128,.353,
    .036,.444,.029,.61,.09,.94],a*.95,1.25)
   curve([.925,-.281,.906,-.441,.79,-.258,.767,-.1,
    .754,-.029,.721,.024,.686,.078],a*.49)
   curve([.833,-.281,.797,-.371,.732,-.281,.699,-.146,
    .672,-.039,.637,-.026,.59,.115],a*.29)
   curve([.315,.608,.46,.47,.697,.437,.815,.293],a*.36,.93)
   pen.restore()
  }
  if(h<=0)return
  mist(x,y,.67,.49,h*(.23+.12*bass()))
  pen.save()
  pen.translate(x,y+.34*(1-h));pen.rotate(sway)
  for(const side of [-1,1]){
   pen.save()
   pen.scale(side,1)
   curve([.009,-.086,.023,-.153,.11,-.203,.105,-.261],h*.74,.93)
   point(.105,-.261,.009,h*.9)
   for(let j=1;j>=0;j--){
    const fold=.5+.5*cos(flap-.41*j+side*.074)
    const angle=.15+(.82+.18*release)*fold+.082*side*sin(t*.57)
    pen.save()
    const span=cos(angle)*h
    pen.transform(span,-.19*sin(angle)*h,0,h,0,0)
    pen.beginPath()
    pen.moveTo(.009,-.05)
    if(j){
     pen.bezierCurveTo(.196,-.083,.463,-.095,.377,.153)
     pen.bezierCurveTo(.319,.325,.241,.226,.163,.36)
     pen.bezierCurveTo(.152,.197,.033,.263,.009,.071)
    }else{
     pen.bezierCurveTo(.142,-.25,.306,-.418,.614,-.429)
     pen.bezierCurveTo(.57,-.285,.617,-.132,.468,-.025)
     pen.bezierCurveTo(.331,.065,.165,-.06,.009,.061)
    }
    pen.closePath()
    const ink=silver(0,.03,.49,j?.25:-.34,[[0,.035],[.53,.11],[1,.36]])
    shade(ink,h)
    stroke((j?.74:.94)*h,1.32)
    if(j){
     curve([.021,.046,.163,.021,.31,.066,.346,.2],h*.54)
     curve([.026,.053,.158,.09,.195,.219,.164,.31],h*.43)
     point(.258,.141,.022,h*.81)
    }else{
     curve([.035,.012,.215,-.192,.355,-.297,.594,-.411],h*.7)
     curve([.035,.025,.23,-.104,.381,-.159,.521,-.338],h*.46)
     curve([.217,-.085,.23,-.011,.38,-.019,.5,-.109],h*.51)
     for(let k=0;k<4;k++)point(.438+.069*sin(.4+k*.59),-.097-.047*k,.009+k*.001,h*.83)
     curve([.269,-.281,.387,-.347,.475,-.372,.566,-.38],h*.53,.89)
    }
    pen.restore()
   }
   pen.restore()
  }
  line(0,-.066,0,.111,h*.89,1.55)
  nib(0,-.067,.014,h)
  gleam(0,0,.205,flicker*h)
  pen.restore()
 }

 // Brain Massage. A field of bead rows in perspective. Two moving pressure
 // points lift the surface, leaving a shallow, expanding trough behind them.
 const rows=mini?15:22,cols=mini?34:52
 const horizon=new Float32Array(321)
 const nearRow=new Float32Array(2*(cols+1))
 function massage(t){
  fitScore(2.15)
  const phase=t*tau/13
  const yaw=.19*sin(phase*.5)
  const ca=cos(yaw),sa=sin(yaw)
  const height=.46+.037*cos(.52*t)
  const light=.69+.25*bass()
  const a=.95*sin(phase)+.24*sin(phase*2)
  const b=.46*cos(1.5*phase)
  const nearX=.74*cos(.68*phase)
  const nearZ=.42*sin(phase*2+.31)
  const wave=.58+.16*cos(phase*2)
  const h=rise(0,1.29)
  function bead(x,z){
   const d1=(x-a)**2+1.26*(z-b)**2
   const d2=(x+nearX)**2+1.35*(z+nearZ)**2
   const lift=wave*exp(-3.11*d1)+(.98-wave)*exp(-3.64*d2)
   const ring=(v,p)=>cos(10*Math.sqrt(v+.004)-p)*exp(-.94*v)
   const y=lift+.089*(ring(d1,phase*4)+ring(d2,phase*3))+.057*cos(3*x+phase)*sin(3*z+phase)
   const Z=z*ca+x*sa
   const X=x*ca-z*sa
   const k=1/(1-Z*.125)
   return [X*k,(Z*height-y+.16)*k,clamp(.56+Z*.24+y*.24),clamp(y*1.58)]
  }
  for(const [x,z] of [[a,b],[-nearX,-nearZ]]){
   const [X,Y,,v]=bead(x,z)
   mist(X,Y,.62,.29,h*v*.33)
  }
  // Project the front row first. A soft depth mask hides the beads on
  // the back of a ridge while keeping the silhouette continuous in motion.
  horizon.fill(2)
  const tint=silver(-2,0,2,0,[[0,0],[.45,1],[.55,1],[1,0]])
  pen.strokeStyle=tint
  for(let j=rows;j>=0;j--){
   const v=j/rows
   const z=(v-.5)*2.54
   const appear=rise(.58*v,.94)
   if(!appear)continue
   let lastX,lastY
   for(let i=0;i<=cols;i++){
    const u=i/cols
    const x=(u-.5)*4.22
    const [X,Y,depth,lift]=bead(x,z)
    const fade=bell(u)**.51*bell(v)**.42
    const d=(mini?.013:.0064)+.0052*depth+.0058*lift
    const y=Y+.39*(1-appear)
    const px=160+X*55,index=Math.floor(px)
    const visible=horizon[index]*(index+1-px)+horizon[index+1]*(px-index)
    const mask=smooth((visible-y+.025)/.068)
    const value=appear*fade*(.39+.58*depth+.17*lift)*mask
    nearRow[i*2]=px;nearRow[i*2+1]=y
    if(i){
     line(lastX,lastY,X,y,appear*mask*(.045+.099*bell(v)),.82)
    }
    if(value>.008){
     point(X,y,d,clamp(value*(light+.21*lift)))
     if(lift>.78)gleam(X,y,.069,.47*value*smooth((lift-.78)/.22))
    }
    lastX=X;lastY=y
   }
   for(let i=2;i<nearRow.length;i+=2){
    const left=nearRow[i-2],right=nearRow[i]
    for(let k=Math.ceil(left);k<right;k++){
     const y=nearRow[i-1]+(nearRow[i+1]-nearRow[i-1])*(k-left)/(right-left)
     horizon[k]=Math.min(horizon[k],y)
    }
   }
  }
  pen.strokeStyle='#fff'
 }

 // ASMR. A glass bead combs a curtain of fibres. Sample the already mixed
 // overlap in the recording, without adding a second audio path. Balance
 // biases the slow sweep; the strand tips lag the stroke on reversal.
 let balance=0
 function stereoBalance(t,id){
  if(!timed()||record.i!==id||armed||loading)return 0
  const source=unit?.sources?.[0]
  const clip=source?.buffer
  if(!clip||clip.numberOfChannels<2)return 0
  const start=source.loopStart,end=source.loopEnd
  const playingAt=t>=end&&end>start?start+(t-end)%(end-start):t
  const left=clip.getChannelData(0),right=clip.getChannelData(1)
  const last=Math.min(clip.length,Math.floor(playingAt*clip.sampleRate))
  let L=0,R=0
  for(let n=Math.max(0,last-Math.floor(clip.sampleRate*.065));n<last;n+=11){
   L+=left[n]*left[n];R+=right[n]*right[n]
  }
  return (R-L)/(R+L+.004)
 }
 function whisper(t,dt=0){
  fitScore(2.03)
  if(t===0)balance=0
  if(!mini&&dt)balance+=(stereoBalance(t,21)-balance)*(1-exp(-dt*2.4))
  const sweep=u=>1.34*sin(u*.605-.64+.26*sin(.79*u))+.12*sin(1.33*u)+balance*.24
  const x=sweep(t)
  const floor=(u,time)=>.38+.134*cos(2.34*u+.77*time)+.14*cos(u*1.55-time*.51)
  const y=floor(x,t)-.052
  const h=rise(.21,1.06)
  const count=mini?42:72
  const velocity=sweep(t+.12)-sweep(t-.12)
  mist(x,y,.57,.42,h*(.46+.29*air()))
  for(let j=0;j<=count;j++){
   const u=j/count
   const seed=noiseAt(j+8),offset=2*u-1
   const a=rise(.47*Math.abs(offset),1.21)
   const root=offset*2.13
   const free=root+.145*sin(2*root+.78*t)+.072*sin(t*1.36+root*4)
   const lag=.32+.11*seed
   const last=free-sweep(t-lag)
   const dx=free-x
   const push=exp(-6.8*dx*dx)
   const wake=exp(-5.4*last*last)
   const drag=velocity*(1.37*wake+.22*push)
   const height=floor(free,t)+.048*(seed-.5)-.152*offset*offset
   const tx=free+drag+.51*dx*push
   // The last part of a bent fibre grazes the convex surface, then
   // eases back to its own height after the glass has moved on.
   const gap=tx-x
   const contact=smooth((.384-Math.abs(gap))/.302)
   const rim=y-.143+.078*(1-exp(-41*gap*gap))
   const loose=height-.121*push-.044*wake+.038*sin(t*2.36+root*6)*wake
   const ty=loose+(rim-loose)*contact
   const top=-1.08+.23*offset*offset+.046*seed
   const strand=v=>{
    const bend=v*v
    const curve=.13*sin(.7*t+.84*root)*v*(1-v)
    const X=root+(free-root)*bend+(tx-free)*bend*bend+curve
    return [X,top+(ty-top)*v]
   }
   const bright=a*bell(u)**.42
   const gradient=silver(0,top,0,ty,[[0,0],[.36,.21],[.81,.58],[1,1]])
   pen.strokeStyle=gradient
   path(v=>strand(v*a),bright*(.43+.19*seed+.34*wake),1,22)
   pen.strokeStyle='#fff'
   const end=strand(a)
   point(...end,(mini?.014:.007)+.005*seed+.004*push,bright*(.58+.32*seed))
   // Highlights travel back towards the roots after the bead passes.
   const v=loop(t*.24+seed*4+u)
   const opacity=bright*(.25+.71*wake)*bell(v)
   path(q=>strand(a*(1-.78*v-.046*q)),opacity,1.42,4)
   if(contact>0)gleam(...end,.058,bright*contact**3*.66)
  }
  const R=.128*h
  if(R===0)return
  const glass=pen.createRadialGradient(x-R*.36,y-R*.49,0,x,y,R)
  glass.addColorStop(0,'#ffffff7a');glass.addColorStop(.49,'#ffffff16')
  glass.addColorStop(.79,'#ffffff23');glass.addColorStop(1,'#ffffffa6')
  pen.fillStyle=glass;point(x,y,R,h);pen.fillStyle='#fff'
  ring(x,y,R,h,.99)
  ring(x,y,R*.76,h*.98,1.45,3.61-.82*velocity,4.27-.82*velocity)
  nib(x-R*.36,y-R*.52,.015,h)
  const drop=loop(t*.45)
  mist(x,y+.242,.254,.045,h*.54)
  for(let k=0;k<3;k++){
   const v=loop(drop+k/3)
   ellipse(sweep(t-.67*v),y+.25+.318*v,.089+.325*v,.016+.046*v,h*.37*bell(v))
  }
 }

 // Tinnitus Relief. A drifting corona surrounds a quiet disc. Incoming
 // short waves progressively lose their overtones at the two limbs.
 function hush(t){
  const span=mini?2.72:Math.min(2.72,width*.486/r)
  const h=rise(.03,1.55),R=.714
  const theta=-PI*.5+.78*sin(.227*t)+.14*sin(.561*t)
  const light=.5+.5*cos(.41*t)
  const X=.078*cos(theta),Y=.078*sin(theta)
  const eclipse=pen.createRadialGradient(X,Y,.6,0,0,1.32)
  eclipse.addColorStop(0,'#ffffffce');eclipse.addColorStop(.18,'#ffffff3e')
  eclipse.addColorStop(.45,'#ffffff0c');eclipse.addColorStop(1,'#ffffff00')
  pen.fillStyle=eclipse;point(0,0,1.32,h*(.58+.25*light));pen.fillStyle='#fff'
  const [sx,sy]=polar(theta,R)
  gleam(sx,sy,.49,h*(.26+.18*bass()))
  // A shadow travels across the edge but never interrupts the surface.
  pen.fillStyle='#000';point(0,0,R,h);pen.fillStyle='#fff'
  pen.strokeStyle=silver(-sx,-sy,sx,sy,[[0,.52],[.19,.12],[.58,.29],[.94,.82],[1,1]])
  ring(0,0,R,h,1.21)
  pen.strokeStyle='#fff'
  for(let j=0;j<3;j++){
   const angle=theta+.28*sin(t*.47+j*.24)
   const span=.79-.19*j
   ring(0,0,R+.014*j,h*(.67-.23*j),1.04,angle-span,angle+span)
  }
  const stars=mini?40:94
  for(let j=0;j<stars;j++){
   const a=j*2.4+.04*sin(t*.33+j)
   const v=loop(t/(17+noiseAt(j)*8)+noiseAt(j+.45))
   const radius=.756+.44*v
   const intensity=h*bell(v)*(.33+.27*cos(a-theta))
   point(...polar(a,radius),.003+.004*noiseAt(j+1),intensity)
  }
  const enter=rise(.23,1.49)
  for(const side of [-1,1]){
   const edge=silver(R*side,0,span*side,0,[[0,.49],[.26,.84],[.61,.7],[1,0]])
   pen.strokeStyle=edge
   for(let j=-2;j<=2;j++){
    const shift=t*.59+side*.91+j*.46
    const at=u=>{
     const x=span-(span-R)*u
     const d=(1-u)*2.006
     const ripple=.59*sin(11*d+shift)+.25*cos(23*d+t*.82+side+j*.95)+.16*sin(37*d+shift)
     const amplitude=.28+.121*sin(4*d+t*.57+side)+.061*cos(2*d-t*.74)
     return [x*side,smooth(d/.77)*(amplitude*ripple+.048*j)*smooth(u/.29)]
    }
    path(u=>at(u*enter),enter*(j===0?1:.53-.14*Math.abs(j)),j===0?1.23:.91,168)
   }
   pen.strokeStyle='#fff'
   const d=loop(t/7+.25*side)
   const a=enter*.51*bell(d)
   const X=side*(R+(span-R)*.76*(1-d))
   line(X,0,X+side*.076*(span-R),0,a,.97)
   point(X,0,.009,a)
   gleam(side*R,0,.11,enter*.66)
   nib(side*R,0,.013,enter)
  }
  const beam=silver(-R,0,R,0,[[0,.9],[.34,.22],[.5,.093],[.66,.22],[1,.9]])
  pen.strokeStyle=beam
  line(-R,0,R,0,enter,.98)
  pen.strokeStyle='#fff'
 }

 return {
  16:deepWork,17:sprint,18:dial,28:reading,26:create,25:tasks,
  19:exhale,30:meditation,27:care,24:massage,21:whisper,32:hush,
  ...sleepIllustrations(pen,mini,{...ink,fitScore,gleam,bass,air,noiseAt,mist,shade,silver,stereoBalance})
 }
}

const sessionArt=scenarioIllustrations(pen)

// The order below matches the catalogue in scenes.js. Distances are in stage radii.
const pictures=(()=>{
 const {loop,bell,tilt,path,ellipse,clamp,smooth,rise,polar,nib}=stageInk
 // A band of standing waves with a shared pair of fixed endpoints. Changing
 // pitch moves the nodes continuously, without restarting the drawing clock.
 let tuning
 function resonance(t,dt=0){
  const target=record?.t?.hz
  if(tuning==null||still||!energy)tuning=target||tuning||528
  if(target)tuning+=(target-tuning)*(1-exp(-4*dt))
  const pitch=(tuning-174)/789
  const span=Math.min(2.4,width/r*.424)
  const open=rise(0,1.24)
  const depth=.62+.11*f1+.07*sin(t*.69)
  const drift=.68*sin(t*.32)+pitch*PI
  const n=2+pitch*3
  const bend=(x,layer)=>{
   const core=cos(x*PI*.5)
   const beat=sin(t*.78+layer*1.8)
   return depth*core*(.81*cos(x*PI*n+layer*1.35+drift)*(.65+.35*beat)+
    .27*sin(PI*x*2-t*.48+layer*2)+layer*.29)
  }
  weave.trace(0,8,(i,u)=>[(2*u-1)*span,bend(2*u-1,(i-4)*.2)])
  for(let k=-10;k<=10;k++){
   const layer=k/10,lead=k===0||Math.abs(k)===10
   const h=rise(Math.abs(k)*.034,.94)
   const at=x=>[x*span*open,bend(x,layer)*h]
   const a=lead?(k===0 ? .9 : .45):.11+.085*cos(layer*4+t*.57)
   path(u=>at(2*u-1),a*h,lead?1.14:.82,156)
   if(k===0||Math.abs(k)===6){
    const p=loop(t*(.078+.037*pitch)+k/18)
    const direction=k===0?1:-1
    const x=direction*(2*p-1)
    for(let j=0;j<10;j++){
     path(u=>at(clamp((x-direction*.018*(j+u)+1)*.5)*2-1),h*bell(p)*.76*(1-j/10),1.45,5)
    }
    nib(...at(x),.018,h*bell(p))
   }
  }
  for(const side of [-1,1]){
   const x=span*side*open
   ring(x,0,.034,.75*open)
   point(x,0,.009,open)
   for(let j=0;j<3;j++){
    const p=loop(t*.22+j/3),a=side<0?PI:0
    ring(x,0,.075+.31*p,.34*bell(p)*open,1,a-.68,a+.68)
   }
  }
 }
 function trace(fn,from,to,a=1,w=1.35){
  path(u=>fn(from+(to-from)*u),a,w,64)
  nib(...fn(to),.023,a)
 }
 function stars(t,count=11){
  for(let i=1;i<=count;i++){
   const x=1.17*sin(23*i),y=.91*cos(47*i)
   if(x*x+y*y>.5)point(x,y,.005+.005*sin(i)**2,(.5+.38*cos(i+t))*rise(i*.04))
  }
 }
 // Two travelling waves meet on a moving node. A pair of light pulses
 // crosses the node twice per musical phrase, independent of frame rate.
 const phrase=2.652
 // Bass attacks in seconds after the 150 ms trim in landscape().
 const crossings={'m9-0.opus':1.57,'m9-1.opus':1.51,'m9-2.opus':1.91,'m9-3.opus':2.01}
 let phaseShift=0
 function advanceFlow(dt,t){
  const offset=crossings[unit?.current?.file]
  if(Number.isFinite(offset)&&Number.isFinite(unit.sectionStart)){
   const target=(ctx.currentTime-unit.sectionStart-offset)/phrase
   const delta=target-(t/phrase+phaseShift)
   // Correct for each recording's lead-in without snapping on track changes.
   const correction=(delta-Math.round(delta*2)/2)*(1-exp(-dt*3.2))
   // Keep the lights moving forward even during a crossfade.
   phaseShift+=Math.max(-dt*.14,Math.min(dt*.14,correction))
  }
 }
 function flow(t,dt){
  if(dt)advanceFlow(dt,t)
  const phase=t/phrase+phaseShift
  const beat=phase*tau
  const loopShape=smooth((cos(beat/4+2.36)-.52)/.43)
  const half=width*.395/r
  const A=Math.min(.67,half*.356)
  const knot=.14*sin(beat*.5)+.048*sin(beat*1.5)
  const thrust=.5-.5*cos(beat*2)
  const tension=.74+.22*thrust+.16*f0+.23*accent
  const breath=.34+.66*sqWave(beat*.5+.64)
  const lead=rise(0,1.18)
  const soft=Math.max(1,r/220)/r
  const tint=pen.createLinearGradient(-half,0,half,0)
  const edge=.12+.84*loopShape
  for(const [u,a] of [[0,edge],[.09,.62],[.28,1],[.72,1],[.91,.62],[1,edge]])
   tint.addColorStop(u,'rgba(255,255,255,'+a+')')
  function sqWave(angle){return sin(angle)**2}
  function thread(u,side,lag=0){
   const b=beat-lag
   const free=1-loopShape
   const x=u+(sin(PI*.5*u)*.85-u)*loopShape+knot*(1-u*u)*free
   const axis=.37*sin(4.7*u-b*.75)+.17*cos(8.6*u+b*.48)
   const bend=sin(u*(5.4+.83*sin(b*.5))+.78*sin(u*3.4)*cos(b))
   const wave=sin(12*u-2*b)*sin(PI*u)
   const spread=(bend*breath+.19*wave)*free+loopShape*sin(PI*u)
   // Send a small ridge outwards along each strand after contact.
   const dist=Math.abs(u)
   const ridge=sin(16*dist-2*b)*(.07+.23*accent)*sin(PI*dist)*free
   const y=free*axis+side*(tension*spread+ridge)
   return [half*x,A*y]
  }
  weave.trace(0,8,(i,u)=>{
   const side=i<4?-1:1
   if(weave.paired)return thread(i%2+u-1,side,i<2||i>5?.21:0)
   return thread((i%4+u)*.5-1,side)
  })
  function drawCurve(fn,start,end,color,strength,weight,count){
   if(end<=start||strength<=.001)return
   pen.strokeStyle=color
   pen.beginPath()
   for(let i=0;i<=count;i++){
    const [x,y]=fn(start+(end-start)*i/count)
    pen.lineTo(x,y)
   }
   stroke(strength,weight)
  }
  for(const side of [-1,1]){
   const entry=side===1?lead:rise(.12,1.18)
   const lo=side===1?-1:1-2*entry,hi=side===1?2*entry-1:1
   const at=u=>thread(u,side)
   const fade=rise(side===1?0:.12,.22)
   // A faint delayed edge gives the fast sections the depth of a ribbon.
   for(let j=1;j<=2;j++){
    drawCurve(u=>thread(u,side,j*.21),lo,hi,tint,fade*(.21-.068*j)*(1-loopShape),.92,150)
   }
   drawCurve(at,lo,hi,tint,fade*(side===1?.84:.59),1.28,220)
   if(entry<1)nib(...at(side===1?hi:lo),soft*3.25,fade*(1-smooth((entry-.8)/.2)))
  }
  // A short, tapering wake follows each pearl on the actual curved path.
  const flight=phase*2
  const n=Math.floor(flight+.5)
  const q=2*(flight-n)
  const contact=exp(-q*q*46)
  const visible=smooth((1-Math.abs(q))/.23)*rise(.78,.42)
  for(const side of [-1,1]){
   const lane=side*(n%2?-1:1)
   const at=u=>thread(u*side,lane)
   const [x,y]=at(q)
   const len=.29+.09*shimmer
   const tail=Math.max(-1,q-len)
   const [X,Y]=at(tail)
   const shine=pen.createLinearGradient(X,Y,x,y)
   shine.addColorStop(0,'#fff0');shine.addColorStop(1,'#fff')
   drawCurve(at,tail,q,shine,visible*.14,7,36)
   drawCurve(at,tail,q,shine,visible,2.3,36)
   nib(x,y,(3.1+1.1*contact)*soft,visible)
   for(const d of [.085,.14]){
    if(q-d>-1)point(...at(q-d),soft*(d<.1?1.42:.83),visible*.85)
   }
  }
  if(contact>.002){
   const [x,y]=thread(0,1)
   pen.strokeStyle='#fff'
   ring(x,y,(6+15*(1-contact))*soft,contact*.52*visible,1)
  }
 }
 // The four recordings share a 120 bpm pulse. Offsets include the source trim.
 const downbeats={'m10-0.opus':.36,'m10-1.opus':.30,'m10-2.opus':.25,'m10-3.opus':.37}
 let sync=0
 function tunnel(t,dt){
  if(dt){
   const offset=downbeats[unit?.current?.file]
   if(Number.isFinite(offset)&&Number.isFinite(unit.sectionStart)){
    const error=ctx.currentTime-unit.sectionStart-offset-t-sync
    const adjust=(error-Math.round(error*2)/2)*(1-exp(-dt*4))
    sync+=Math.max(-dt*.16,Math.min(dt*.16,adjust))
   }
  }
  const time=t+sync
  const px=Math.max(1,r/220)/r
  const W=Math.min(width*.48/(r*sceneScale(2)),3.85)
  const H=1.22
  // The cross-section changes from a gallery to a faceted vault to an
  // arcade. Delay the change along the viewing axis, keeping both spans.
  const profiles=[[.24,.56],[.54,.29],[.095,.84]]
  function section(d){
   const phase=(time-4.8*d)/8
   const i=Math.floor(phase)
   const [a,b]=profiles[(i+3)%3], [c,e]=profiles[(i+4)%3]
   const mix=smooth((loop(phase)-.55)/.45)
   const u=1-a-(c-a)*mix,v=b+(e-b)*mix
   return [[1,v],[u,1],[-u,1],[-1,v],[-1,-v],[-u,-1],[u,-1],[1,-v]]
  }
  const white=(a)=>'rgba(255,255,255,'+clamp(a)+')'
  const ink=(x,y,X,Y,stops)=>{
   const g=pen.createLinearGradient(x,y,X,Y)
   for(const [at,a] of stops)g.addColorStop(at,white(a))
   return g
  }
  weave.trace(0,8,(i,u)=>{
   const d=.08+.81*u,[x,y]=section(d)[i]
   return [x*d*W,y*d*H]
  })
  const travel=time*.64+.43
  const light=loop(time)
  const pulse=bell(light)**.65*(.77+.23*f0)
  // Sample the same surface for the longitudinal seams and their highlights.
  const steps=48
  const ribs=Array.from({length:steps+1},(_,i)=>section(i/steps))
  for(let j=0;j<8;j++){
   const entry=rise(.08*(j%4),1.02)
   if(entry<.001)continue
   const side=j===0||j===3||j===4||j===7
   function seam(start,end,stops,strength,w,glow=false){
    const sample=d=>{
     const [x,y]=section(d)[j]
     return [x*d*W,y*d*H]
    }
    const from=sample(start),to=sample(end)
    pen.strokeStyle=ink(...from,...to,stops)
    pen.beginPath()
    pen.moveTo(...from)
    for(let k=Math.floor(start*steps)+1;k<end*steps;k++){
     const [x,y]=ribs[k][j]
     pen.lineTo(x*W*k/steps,y*H*k/steps)
    }
    pen.lineTo(...to)
    if(glow)stroke(strength*.12,5)
    stroke(strength,w)
   }
   seam(.045+.955*(1-entry),1,[[0,0],[.1,.36],[.43,1],[.77,.5],[1,0]],entry*(side?.31:.23),1)
   const pos=loop(light+(side?0:.5))
   const front=.06+.94*pos*pos
   const power=bell(pos)**.65*entry*(.81+.31*f0+.16*accent)
   seam(front*(.42+.15*pos),front,[[0,0],[.8,.72],[.98,1],[1,.5]],power,1.65,true)
  }
  for(let i=0;i<7;i++){
   const depth=loop((i+travel)/7)
   const d=exp(3.23*(depth-1))
   const fade=smooth(depth/.29)*smooth((1-depth)/.21)
   if(fade<.001)continue
   const corners=section(d)
   const key=exp(-(((depth-.66)/.13)**2))
   const flash=exp(-(((d-.06-.94*light*light)/.115)**2))*pulse
   for(let j=0;j<8;j++){
    const [u,v]=corners[j], [U,V]=corners[(j+1)%8]
    const join=rise(.055*((3*j)%8)+depth*.43,.93)
    if(!join)continue
    const slide=(1-join)**2
    const dx=(u+U)*slide*W*.52,dy=(v+V)*slide*H*.64
    const x=u*W*d+dx,y=v*H*d+dy,X=U*W*d+dx,Y=V*H*d+dy
    const side=j===3||j===7
    const lintel=j===1||j===5
    const alpha=fade*join*(.205+.64*key+.31*flash+.08*accent)
    if(side){
     // Grazing light on the inner face of each doorway.
     const rim=x*(1-.24*join)
     pen.fillStyle=ink(x,0,rim,0,[[0,1],[.26,.46],[1,0]])
     pen.globalAlpha=opacity*alpha*.195
     pen.beginPath();pen.moveTo(x,y);pen.lineTo(X,Y)
     pen.lineTo(rim,Y*.76);pen.lineTo(rim,y*.76);pen.closePath();pen.fill()
    }
    pen.strokeStyle=lintel?ink(x,y,X,Y,[[0,.94],[.27,.26],[.5,.15],[.73,.26],[1,.94]]):'#fff'
    line(x,y,X,Y,alpha*(side?1.27:1),side?1.55:1.14)
   }
  }
  nib(0,0,px*(2.1+.55*accent),rise(0,.36))
 }
 // Study recordings have a three-second phrase. Anchor the crest of the
 // turning sheet to a bass accent, easing any correction after a mix change.
 const studyPeaks={'m11-0.opus':1.81,'m11-1.opus':2.88,'m11-2.opus':.06,'m11-3.opus':2.14}
 let bookShift=0
 function study(t,dt){
  const peak=studyPeaks[unit?.current?.file]
  if(dt&&Number.isFinite(peak)&&Number.isFinite(unit.sectionStart)){
   const delta=ctx.currentTime-unit.sectionStart-peak+2.05-t-bookShift
   const change=(delta-3*Math.round(delta/3))*(1-exp(-dt*2))
   bookShift+=Math.max(-.28*dt,Math.min(.28*dt,change))
  }
  const time=t+bookShift
  const cycle=time%3
  const fan=Math.floor(time/3)%4===3
  const beat=time*tau/3
  const yaw=.115*sin(beat*.25-.46)
  const pitch=.428+.032*cos(beat*.5)
  const size=Math.min(1.07+.13*immersion,width*.455/(r*1.97))
  pen.scale(size,size)
  const steps=48
  // Integrate a strip of fixed length for each row of paper. The near
  // corner leads the turn, then the curl travels diagonally up the sheet.
  function sheet(turn,stack=0){
   const rows=new Map()
   const arch=sin(PI*turn)
   const side=turn<.5?1:-1
   const wake=sin(beat+side*.6)
   function strip(v){
    const row=[[0,0]]
    const tilt=PI*turn+arch*(v-.5)*.84
    let x=0,z=0
    for(let k=1;k<=steps;k++){
     const u=(k-.5)/steps
     const wave=sin(PI*1.7*u-beat+v*1.24)
     const bend=.19+.53*cos(PI*u)+.095*wave+.044*sin(beat*2+v+u*4)
     const angle=tilt+bend*cos(PI*turn)+arch*(.47-1.42*u)
     x+=1.64*cos(angle)/steps
     z+=1.30*sin(angle)/steps
     const X=x*cos(yaw)-(v-.5)*2.3*sin(yaw)
     const depth=(v-.5)*2.3*cos(yaw)+x*sin(yaw)
     const Z=z-stack*(.032+(.05+.022*wake)*u)
     const scale=1/(1-.085*(depth*.87+Z*pitch))
     row.push([X*scale,(depth*pitch-Z*.835)*scale+.24])
    }
    const depth=(v-.5)*2.3*cos(yaw),Z=-stack*.032
    const scale=1/(1-.085*(depth*.87+Z*pitch))
    row[0]=[-(v-.5)*2.3*sin(yaw)*scale,(depth*pitch-Z*.835)*scale+.24]
    rows.set(v,row)
    return row
   }
   return (u,v)=>{
    const row=rows.get(v)||strip(v)
    const at=u*steps,i=Math.min(steps-1,Math.floor(at)),f=at-i
    const [x,y]=row[i],[X,Y]=row[i+1]
    return [x+(X-x)*f,y+(Y-y)*f]
   }
  }
  const left=sheet(1),right=sheet(0)
  weave.trace(0,8,(i,u)=>(i%2?right:left)(.13+.73*(i%2?u:1-u),.15+.232*Math.floor(i/2)))
  function contour(page){
   pen.beginPath()
   for(let j=0;j<=steps;j++)pen.lineTo(...page(j/steps,0))
   for(let j=1;j<14;j++)pen.lineTo(...page(1,j/14))
   for(let j=steps;j>=0;j--)pen.lineTo(...page(j/steps,1))
   pen.closePath()
  }
  function row(page,y,start,end,alpha,w){
   if(alpha<.001||end<=start)return
   path(u=>page(start+(end-start)*u,y),alpha,w,36)
  }
  const opening=rise(.06,1.28)
  for(const side of [0,1]){
   const page=side?left:right
   pen.strokeStyle='#fff'
   for(let layer=2;layer>0;layer--){
    const base=sheet(side,layer)
    pen.beginPath()
    pen.moveTo(...base(1,0))
    for(let k=steps;k>=0;k--)pen.lineTo(...base(k/steps,1))
    stroke((.36-.1*layer)*opening,1)
   }
   const edge=rise(.17*side,1.08)
   for(const y of [0,1])row(page,y,0,edge,.83*edge,1.35)
   path(v=>page(1,v),.67*rise(.76,.5),1.2,14)
   for(let j=0;j<7;j++){
    const progress=rise(.12+j*.093+.11*side,.79)
    const end=j===6?.66:.86
    const y=.15+j*.116
    // A crest of light lifts successive lines away from the open spread.
    const phase=loop(time/3+.17-j*.045-(side?0:.34))
    const bright=bell(clamp(phase/.37))
    const ink=u=>{
     const [x,Y]=page(u,y)
     const crest=sin(PI*u)*bright
     return [x,Y-crest*(.10+.04*shimmer)]
    }
    const scan=smooth(phase/.37)
    const head=side?end-(end-.13)*scan:.13+(end-.13)*scan
    const length=(end-.13)*progress
    path(u=>ink(.13+u*length),progress*(.29+.39*bright),1.05,40)
    if(bright>.001){
     const glow=bright*progress
     const start=Math.max(.13,head-.13),stop=Math.min(end,head+.13)
     const tip=u=>ink(start+(stop-start)*u)
     path(tip,.14*glow,5,18)
     path(tip,glow,1.55,18)
     if(j===1||j===5)nib(...ink(head),.013,glow)
    }
   }
  }
  line(...right(0,0),...right(0,1),.48*opening)
  // Stagger three leaves every fourth turn. Fade in at the resting page
  // and out on landing so neither the mesh nor the ink pops at the seam.
  const leaves=fan?3:1
  for(let j=0;j<leaves;j++){
   const turn=smooth((cycle-(fan?.68+j*.34:1.04))/(fan?1.64:1.94))
   const alpha=opening*smooth(Math.min(turn,1-turn)/.13)
   if(alpha<.001)continue
   const page=sheet(turn)
   contour(page)
   const [a,b]=page(0,.5),[x,y]=page(1,.5)
   const silk=pen.createLinearGradient(a,b,x,y)
   silk.addColorStop(0,'#020202')
   silk.addColorStop(.42,'#121212')
   silk.addColorStop(.76,'#050505')
   silk.addColorStop(1,'#242424')
   pen.fillStyle=silk
   pen.globalAlpha=opacity*alpha*.92
   pen.fill()
   pen.strokeStyle='#fff'
   stroke(alpha*.94,1.4)
   for(let k=0;k<7;k++){
    const shine=exp(-(((turn*11-k-2)/1.8)**2))
    row(page,.15+k*.116,.13,k===6?.66:.86,alpha*(.32+.54*shine),1.12)
   }
   row(page,0,0,1,alpha*.11,6)
   pen.fillStyle='#fff'
  }
 }
 function odyssey(t){
  for(let j=0;j<3;j++){
   const h=rise(.15*j,1.05),phase=t*.86+j*.27
   const at=u=>[1.08*sin(tau*u),(.53+.1*f0)*sin(2*tau*u+.55*sin(phase)+.12*j)]
   if(!j)weave.trace(0,8,(i,u)=>at((i+u)/8))
   path(v=>at(v*h),h*(.66-.21*j),1,160)
   const end=.16*t+j/3
   trace(at,end-.16*h,end,h,1.85)
  }
 }
 function orbit(t){
  // Project a tilted orbit with perspective and depth-sorted satellites.
  const dots=[]
  for(let i=0;i<3;i++)tilt((i-1)*1.02+.17*sin(t*.55),()=>{
   const h=rise(i*.16,1),a=i*2.1+t*(.95+i*.27)
   const at=v=>{
    const z=.85*sin(v),k=1/(1-.23*z)
    return [.96*k*cos(v),k*sin(v)*(.27+.13*cos(t*.43+i)),z]
   }
   const n=i===1?2:3
   const first=[0,3,5][i]
   weave.trace(first,n,(j,u)=>at(a-(j-first+u)*tau/n))
   path(u=>at(a-u*tau*h),.38*h)
   const [x,y,z]=at(a)
   path(u=>at(a-.84*h*u),.96*h,1.65)
   dots.push([x,y,z,pen.getTransform(),h])
  })
  dots.sort((a,b)=>a[2]-b[2])
  for(const [x,y,z,m,h] of dots){
   pen.save();pen.setTransform(m);nib(x,y,.042+.023*z,h);pen.restore()
  }
  ring(0,0,.108+.04*f0,.9,1.4);point(0,0,.023)
 }
 // Four seconds opening, six seconds closing. Music affects light only.
 function calm(t){
  const seconds=t%10
  const breath=smooth(seconds<4?seconds/4:(10-seconds)/6)
  const phase=tau*t/10
  const shift=cos(phase/2)
  const scale=Math.min(1+.21*immersion,width*.445/(1.14*r))
  pen.scale(scale,scale)
  for(let i=0;i<8;i++){
   const group=i%2?1:-1
   const join=rise((i%4)*.13,1.48)
   const depth=group*shift
   const length=(.735+.399*breath)*(1-.095*(1-depth))
   const breadth=.235+.105*breath+.07*group*sin(phase/2)
   const twist=.42*sin(phase/2)+.15*group*sin(phase)
   const light=.74+.16*depth+.085*f0+.075*shimmer
   pen.save()
   pen.rotate(i*PI/4-PI/2+group*.105*sin(phase))
   // Map each strand into the petal on the same side of the flower.
   weave.trace([2,3,7,6,5,4,0,1][i],1,(_,u)=>{
    const v=weave.folding?smooth(u):u
    return petal(i>3?1-v:v)
   })
   if(join<.001){pen.restore();continue}
   pen.translate((1-join)*1.82,0)
   // Each contour runs from the inner fold to the outer rim and back.
   // The two families exchange prominence with every breath.
   const ink=pen.createLinearGradient(0,0,length,0)
   ink.addColorStop(0,'#ffffff2b')
   ink.addColorStop(.31,'#ffffff92')
   ink.addColorStop(.82,'#ffffffff')
   ink.addColorStop(1,'#ffffffcd')
   pen.strokeStyle=ink
   function petal(u,layer=0){
    const a=tau*u
    const v=.5-.5*cos(a)
    const w=sin(a)
    const x=.074+(length-.074)*v
    const y=breadth*w*(.58+.72*v+.32*depth*(v-.5))
    const fold=twist*(1-v)+layer*(.065+.055*sin(phase))
    const c=cos(fold),s=sin(fold)
    return [(x*c-y*s)*(1-.052*layer),x*s+y*c]
   }
   for(let j=2;j>=0;j--){
    const alpha=j===0?1:j===1?.31:.12
    path(u=>petal(.5+(u-.5)*join,j),join*light*alpha,j?1:1.43,100)
   }
   if(i%2===0){
    const u=loop(t/8+(i%4)/4+.29)
    const strength=rise(1.12,.75)*smooth(bell(u)*2.8)
    pen.strokeStyle='#fff'
    path(v=>petal(u-.048+.058*v),strength*.78,1.65,16)
    nib(...petal(u),.0135,strength)
   }
   pen.restore()
  }
 }
 // Recovery: a single slow wave keeps adjacent pendulums close in phase.
 function recovery(t){
  const span=Math.min(2.52,width*.36/r)
  const zoom=1+.085*immersion
  const scale=Math.min(1,span/1.55)
  const phase=tau*t/10
  const pitch=.59,vertical=Math.sqrt(1-pitch*pitch)
  const lateral=.39*span/2.52
  const forward=Math.sqrt(1-lateral*lateral)
  pen.scale(zoom,zoom)
  for(let i=0;i<7;i++){
   const join=rise(i*.075,1.5)
   if(!join)continue
   const x=span*(i-3)/3
   const length=1.98-.105*i
   const pivot=.22-length*vertical
   const drop=-.23*(1-join)
   const angle=.29*sin(phase-(i-3)*.67)
   const z=length*sin(angle)
   const y=length*(cos(angle)-1)
   const perspective=1/(1-.045*(vertical*forward*z-pitch*y))
   const X=(x+lateral*z)*perspective
   const Y=(.22+drop+(vertical*y+pitch*forward*z)*perspective)*scale
   weave.trace(i>3?i+1:i,i===3?2:1,(j,u)=>{
    const v=i===3?(j-3+u)*.5:u
    return [x+(X-x)*v,Y*v+(pivot+drop)*scale*(1-v)]
   })
   const depth=.5+.8*z
   const radius=(.061+.012*z)*(.5+.5*scale)
   const thread=pen.createLinearGradient(x,(pivot+drop)*scale,X,Y)
   thread.addColorStop(0,'#ffffff00')
   thread.addColorStop(.4,'#ffffff50')
   thread.addColorStop(1,'#ffffffff')
   pen.strokeStyle=thread
   line(x,(pivot+drop)*scale,X,Y,join*(.39+.14*depth),1)
   pen.fillStyle='#000'
   point(X,Y,radius,join)
   pen.fillStyle=pen.strokeStyle='#fff'
   point(X,Y,radius,join*(.07+.36*depth))
   ring(X,Y,radius,join*(.52+.24*depth),1.15)
  }
 }
 // Build one branch in a hexagonal lattice. The same seed always gives
 // the same engraving, including when the player is paused or resized.
 const frostCache=new Map()
 function frostBranch(index){
  if(frostCache.has(index))return frostCache.get(index)
  let seed=Math.imul(index+13,0x9e3779b1)
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const branch=[]
  function edge(x,y,X,Y,start,alpha,width,tip=false){
   const length=Math.hypot(X-x,Y-y)
   branch.push({x,y,X,Y,start,length,alpha,width,tip})
  }
  const h=Math.sqrt(3)/2
  const size=1.025+.07*rand()
  const core=.145+.055*rand()
  // Alternate fine needles, broad facets and long forked rays.
  const form=(index%3+3)%3
  const tiers=[5,3,4][form]+Math.floor(rand()*2)
  edge(.035,0,size,0,.035,.8,1.4,true)
  for(const side of [-1,1]){
   // Hollow star at the centre and a cut facet at the end of each ray.
   edge(.035,0,core*.75,side*core*.433,.035,.6,1)
   edge(core,0,core*.75,side*core*.433,core,.76,1.1)
   edge(core*.75,side*core*.433,core*1.52,0,core*1.22,.43,1)
   edge(size-.18,0,size-.09,side*.041,size-.18,.55,1)
   edge(size-.09,side*.041,size,0,size-.081,.55,1)
  }
  for(let j=0;j<tiers;j++){
   const u=j/(tiers-1)
   const root=.275+.55*u+.033*(rand()-.5)
   const spread=[.17+.16*sin(u*PI),.28+.18*sin(u*PI),.12+.37*u][form]
   const arm=Math.min(.89*root,1.1-root,spread*(.86+.27*rand()))
   const cuts=arm>.25?2:1
   const style=form===1?0:.36+.64*rand()
   const echo=rand()>.6
   const vein=.23+.16*rand()
   for(const side of [-1,1]){
    const end=root+.5*arm
    edge(root,0,end,side*h*arm,root,.63,1.12,true)
    if(echo)edge(root-.037,0,end-.074,side*h*(arm-.074),root+.04,.28,.9)
    if(form===2&&j>=tiers-2){
     // Split the outer pair into a delicate three-pronged tip.
     const fork=arm*.6
     const x=root+.5*fork,y=side*h*fork
     edge(x,y,x+.39*arm,y,root+fork,.6,1,true)
     edge(x,y,x-.2*arm,y+side*h*.4*arm,root+fork,.54,1,true)
    }else if(style<.32){
     edge(end,side*h*arm,root+arm,0,root+arm,.52,1)
     edge(root+.24*arm,0,end,side*h*arm*.58,root+.24*arm,.36,.95)
    }else{
     for(let k=0;k<cuts;k++){
      const offset=arm*(.38+.32*k)
      const x=root+.5*offset,y=side*h*offset
      const len=arm*vein*(1-.34*k)
      edge(x,y,x+len,y,root+offset,.51,.98)
      if(style>.58)edge(x,y,x-.42*len,y+side*.84*h*len,root+offset,.4,.92)
     }
    }
   }
  }
  if(frostCache.size>=2)frostCache.delete(frostCache.keys().next().value)
  frostCache.set(index,branch)
  return branch
 }
 // Independent frost fronts float in from the sides. Keep their tips
 // outside the main crystal even as the viewport changes aspect ratio.
 function edgeFrost(t,scale,pixel,reveal){
  const half=width/(2*r)
  const room=Math.max(0,half-scale*1.1)
  const extent=Math.min(2.35,room*.88)
  if(extent<.16)return
  for(const side of [-1,1]){
   for(let j=0;j<2;j++){
    const phase=loop(t/(j?31:23)+.33*side+j*.26+.15)
    const alpha=opacity*reveal*(.12+.13*bell(phase))*(j?.65:1)*smooth(extent/.85)
    const growth=.77-.22*cos(tau*phase)
    const len=extent*(j?.67:1)
    const y=side*(j?.91:-.7)+.08*sin(phase*tau)
    pen.save()
    pen.translate(side*(half+.055),y)
    pen.scale(-side,side)
    pen.rotate(j?-.47:.44)
    function stem(x,y,angle,length,level,progress){
     if(progress<=0)return
     const d=length*clamp(progress)
     pen.beginPath();pen.moveTo(x,y);pen.lineTo(x+d*cos(angle),y+d*sin(angle))
     pen.globalAlpha=alpha*clamp(progress*5)*(1-level*.24)
     pen.lineWidth=pixel*(1.34-level*.21)
     pen.stroke()
     if(level===2)return
     const count=level?3:5
     for(let k=0;k<count;k++){
      const v=.18+.69*k/(count-1)
      const off=length*v
      for(const sign of [-1,1]){
       const ratio=(level?.34:.39)*(1-.55*v)*(.88+.12*sin(k*11+sign+side*7+j))
       stem(x+off*cos(angle),y+off*sin(angle),angle+sign*PI/3,
            length*ratio,level+1,(progress-v)/ratio)
      }
     }
    }
    stem(0,0,0,len,0,growth)
    pen.restore()
   }
  }
 }
 function hibernate(t){
  const period=28
  const time=t+12
  const index=Math.floor(time/period)
  const hidden=smooth(immersion)
  const center=Math.min(cy,frostLimit*.5)
  const radius=Math.min(1.35*r,(center-12)/1.1)
  const scale=Math.min((radius*(1-hidden)+height*.376*hidden)/r,width*.415/r)
  const pixel=Math.max(1,r/220)/r
  const reveal=rise(0,1.95)
  pen.translate(0,(center-cy)*(1-hidden)/r)
  edgeFrost(t,scale,pixel,reveal)
  // A few distant grains fall past the crystal without wrapping in view.
  for(let i=0;i<39;i++){
   const u=loop(i*.7236+t*(.031+.009*sin(i*9)))
   const x=(loop(i*.38197+.16)-.5)*width*.98/r+.14*sin(t*.23+i)
   const y=(u-.5)*(2.94+1.42*immersion)
   const fade=bell(u)*smooth((Math.hypot(x,y)-.48)/.6)
   point(x,y,pixel*(.66+.62*sin(i*11)**2),fade*reveal*.59)
   if(i%5===0){
    const d=pixel*(3.5+2*sin(i)**2)
    pen.globalAlpha=opacity*fade*reveal*.48
    pen.lineWidth=pixel
    pen.beginPath()
    for(let k=0;k<3;k++){
     const angle=t*.095+i+k*PI/3
     pen.moveTo(x-d*cos(angle),y-d*sin(angle))
     pen.lineTo(x+d*cos(angle),y+d*sin(angle))
    }
    pen.stroke()
   }
  }
  pen.scale(scale,scale)
  weave.trace(0,8,(i,u)=>{
   const j=i-(i>0?1:0)-(i>4?1:0)
   const v=j%3===0?(i%4+u)*.5:u
   return polar(-PI/2+(index%2)*PI/6+j*PI/3,.04+.86*v)
  })
  for(let n=index-1;n<=index;n++){
   const age=time-period*n
   if(age>=period+14)continue
   const branch=frostBranch(n)
   pen.save()
   pen.rotate(-PI/2+(n%2)*PI/6)
   for(let i=0;i<6;i++){
    // Opposing rays grow together, with a slight delay between pairs.
    const local=age-(i%3)*.48
    const reach=(.84*smooth(local/12)+.51*smooth((local-8)/12))*reveal
    const shine=(local-18)*.185
    const sweep=smooth((local-17)/1.6)*(1-smooth((local-24)/1.7))
    if(sweep>0){
     const x=Math.min(reach,branch[0].X)*smooth((local-17)/8)
     point(x,0,pixel*3.6,sweep*.105)
     point(x,0,pixel*1.45,sweep*.84)
    }
    for(const e of branch){
     if(reach<=e.start)continue
     const u=clamp((reach-e.start)/e.length)
     const x=e.x+(e.X-e.x)*u,y=e.y+(e.Y-e.y)*u
     // Replace the old lattice from the core out as its successor grows.
     const distance=e.start+.5*e.length
     const fade=1-smooth((local-period-6.8*distance)/5.4)
     const glint=exp(-(((shine-e.start-e.length)/.19)**2))
     const intensity=fade*smooth(u*5)
     pen.globalAlpha=opacity*intensity*(e.alpha+.16*glint)
     pen.lineWidth=e.width*pixel/Math.sqrt(scale)
     pen.beginPath();pen.moveTo(e.x,e.y);pen.lineTo(x,y);pen.stroke()
     if(e.tip){
      const glow=intensity*(.8*(1-smooth(u))+.7*glint)
      if(glow>.005)point(x,y,pixel*1.85,glow)
     }
    }
    pen.rotate(PI/3)
   }
   pen.restore()
  }
  point(0,0,pixel*1.8,.75*rise(0,.45))
 }
 // A single continuous track. Reflect the next pass so its first frame
 // coincides with the last, including the velocity of the returning ball.
 function shapes(clock){
  const pass=Math.floor(clock/courseDuration),t=clock%courseDuration
  const sign=pass%2?-1:1
  const scale=Math.min(width*.45/(r*2.89),1+.18*immersion)
  const ball=.076
  const alternate=pass%4>=2
  const S=(a,b)=>smooth((t-a)/(b-a))
  const mix=(a,b,u)=>a+(b-a)*u
  const blend=(a,b,u)=>[mix(a[0],b[0],u),mix(a[1],b[1],u)]
  const white='#fff'
  pen.scale(sign*scale,scale)
  const alpha=rise(0,.68)
  function rail(fn,lo,hi,power,w=1.35){
   if(hi<=lo||power<.002)return
   pen.strokeStyle=white
   path(u=>fn(mix(lo,hi,u)),alpha*power,w,64)
  }
  function impact(x,y,age){
   if(age<0||age>.58)return
   const u=age/.58
   pen.strokeStyle=white
   ring(x,y,ball+.192*(1-(1-u)**2),alpha*.49*(1-u)**2,1.1)
  }
  function marble(x,y,R=ball){
   pen.fillStyle=white
   point(x,y,R,alpha)
  }
  // Cubic Hermite segments keep the ball tangent at joins.
  function travel(a,b,va,vb,u){
   const p=blend(a,b,smooth(u))
   return p.map((v,i)=>v+u*(1-u)*((1-u)*va[i]-u*vb[i]))
  }
  const cx=-1.12,cy=-.08,R=.73
  const ramp=u=>[cx-1.85*(1-u),cy+R-.98*(1-u)**2]
  function railAt(u){
   const [a,b]=ramp(u)
   const slope=1.96*(1-u)/1.85
   const normal=ball/Math.hypot(1,slope)
   return [a-normal*slope,b+normal]
  }
  // The ball trades speed for height at the crown. Match tangents on
  // both sides of the loop, including the run-up on the curved ramp.
  const loopPhase=u=>u+.135*sin(tau*u)/tau
  const speed=tau*R*1.135/2.5
  const loopAt=u=>[cx+R*sin(tau*u),cy+R*cos(tau*u)]
  const start=.19
  const [sx,sy]=ramp(start)
  const hub=1.09,base=.175,inside=.576
  const wall=(n,i)=>{
   const a=PI/2+i*tau/n
   return [hub+inside*cos(a),base+inside*sin(a)]
  }
  const order=alternate?[3,3,6,6,4,4]:[3,3,4,4,6,6]
  const faces=alternate?[2,0,2,3,1,3]:[2,0,1,2,4,5]
  const hits=order.map((n,i)=>wall(n,faces[i]))
  // Split the perimeter into 12 segments, a common multiple of 3, 4 and 6.
  // Index zero is always the bottom face, so hinges keep their identity.
  function vertex(n,j){
   const k=j*n/12,i=Math.floor(k)
   const corner=m=>{
    const a=PI/2+(m-.5)*tau/n,d=(inside+ball)/cos(PI/n)
    return [hub+d*cos(a),base+d*sin(a)]
   }
   return blend(corner(i),corner(i+1),k-i)
  }
  const portal=[-.83,.01]
  const disk=.48*S(10.9,12.38)*(1-S(14.1,15.52))
  const end=[-2.42,.01]
  const lane=(u,j)=>[mix(end[0],2.04,u),.01+j*(alternate?.72:.76)*bell(u)*(alternate?cos(tau*u):1)]
  weave.trace(0,8,(i,u)=>blend(loopAt((i+u)/8),lane((i%4+u)/4,i<4?-1:1),
   S(6,9)*(1-S(17,20))))
  // Preserve momentum through the split and reunion.
  const split=u=>.74*u+.26*smooth(u)
  const launch=(2.04-end[0])*.74/3.8
  function position(now){
   if(now<1)return [sx,mix(-1.09,sy,now*now)]
   if(now<3){
    const p=(now-1)/2
    const [x,y]=ramp(start+(1-start)*p**(2*speed/(1.85*(1-start))))
    const flight=now<1.64?(now-1)/.64:(now-1.64)/.36
    return [x,y-(now<1.64?.29:.083)*4*flight*Math.max(0,1-flight)]
   }
   if(now<5.5){
    const u=(now-3)/2.5
    return loopAt(loopPhase(u))
   }
   if(now<7)return travel(loopAt(0),hits[0],[speed*1.5,0],[1.48,-.46],(now-5.5)/1.5)
   if(now<11.5){
    const k=(now-7)/.9,i=Math.min(4,Math.floor(k)),u=k-i
    const p=blend(hits[i],hits[i+1],u)
    p[1]-=.106*u*(1-u)
    return p
   }
   // Carry the inverted trail across the lens and round the return bend.
   if(now<13.18)return travel(hits[5],portal,[-2.62,alternate?-.42:-1.22],[-2.15,-.32],(now-11.5)/1.68)
   if(now<14.35)return travel(portal,[end[0],-.39],[-1.5,-.223],[-1.13,0],(now-13.18)/1.17)
   if(now<15){
    const a=PI*(now-14.35)/.65
    return [end[0]-.2*sin(a),-.19-.2*cos(a)]
   }
   if(now<18.8)return lane(split((now-15)/3.8),0)
   return travel(lane(1,0),[-sx,-1.09],[launch*1.2,0],[0,0],(now-18.8)/1.2)
  }
  const [x,y]=position(t)
  // A faint construction drawing previews the next mechanism. Fade it in
  // from the opposite side during the return, before the pass is reflected.
  function blueprint(level){
   if(level<=0)return
   pen.save()
   pen.strokeStyle=white
   pen.setLineDash([.042,.059])
   ring(cx,cy,R+ball,level*.27,1)
   for(let j=0;j<3;j++)line(...vertex(3,4*j),...vertex(3,4*j+4),level*.31,1)
   pen.setLineDash([])
   line(cx,cy+R+ball,hub,base+inside+ball,level*.26)
   for(const [a,b] of [[cx,cy],[hub,base]]){
    cross(a,b,.043,level*.48)
    ring(a,b,.18,level*.14)
   }
   for(let j=0;j<3;j++)ring(...vertex(3,4*j),.031,level*.65,1.2)
   pen.restore()
  }
  if(t>17.5){
   pen.save()
   pen.scale(-1,1)
   blueprint(alpha*S(17.5,20))
   pen.restore()
  }
  blueprint(alpha*(1-S(1.75,4.9)))
  // The pencil-thin wake follows the actual path through each rebound.
  if(t>.02&&t<15){
   const tail=Math.max(0,t-.26)
   const from=position(tail)
   pen.strokeStyle=pen.createLinearGradient(...from,x,y)
   pen.strokeStyle.addColorStop(0,'#ffffff00')
   pen.strokeStyle.addColorStop(1,'#ffffffbd')
   path(u=>position(mix(tail,t,u)),alpha*.57,1.1,22)
  }
  // Two rails arrive separately and curl into the first orbit.
  // Start building the next ramp while the three tracks converge.
  if(t>18.4){
   const incoming=u=>{const [a,b]=railAt(u);return [-a,b]}
   rail(incoming,.44*(1-S(19.06,20)),.44,1)
   rail(incoming,.44,.44+.21*S(19.02,20),.81)
  }
  if(t<4.45){
   rail(railAt,S(2.1,4.45),.44,1-S(3,4))
   rail(railAt,Math.max(.44,S(2.1,4.45)),.65+.35*S(.28,2.91),.81)
   for(const at of [1,1.64,2])impact(...position(at),t-at)
  }
  if(t>1.65&&t<7.32){
   for(let j=0;j<3;j++){
    const opening=S(5.25+j*.14,6.9+j*.19)
    const lo=j/3+.025*opening,hi=Math.min((j+1)/3-.025*opening,S(1.65,4.84))
    const radius=R+ball+opening*(.19+.095*j)
    const curve=u=>[cx+radius*sin(tau*u),cy+radius*cos(tau*u)]
    const gate=j===0?1-S(5.3,5.67):1
    rail(curve,lo,hi,.85*(1-opening)*gate)
   }
   const u=clamp((t-3)/2.5)
   const p=loopPhase(u)
   // Catch a moving highlight on the inside rim directly beneath the ball.
   const rim=v=>[cx+(R+ball)*sin(tau*v),cy+(R+ball)*cos(tau*v)]
   rail(rim,p-.052,p+.052,.16*bell(u),5)
   rail(rim,p-.032,p+.032,.95*bell(u),2.1)
  }
  if(t>4.8&&t<13.4){
   const A=S(7.94,8.65),B=S(9.74,10.45)
   const shape=j=>blend(blend(vertex(3,j),vertex(order[2],j),A),vertex(order[4],j),B)
   for(let j=0;j<12;j++){
    const entrance=j>=4&&j<8
    const arrive=entrance?S(6.38,6.97):S(4.8+.09*j,5.92+.09*j)
    const depart=j<9?S(11.5,11.97):S(11.76,12.86)
    const a=shape(j),b=shape(j+1)
    const extend=arrive*(1-depart)
    const mid=blend(a,b,.5)
    const offset=(1-extend)*.74
    const dx=offset*(mid[0]-hub),dy=offset*(mid[1]-base)
    pen.strokeStyle=white
    line(a[0]+dx,a[1]+dy,mix(a[0],b[0],extend)+dx,mix(a[1],b[1],extend)+dy,alpha*extend*.78,1.45)
   }
   hits.forEach(([a,b],i)=>{
    const age=t-7-i*.9
    if(age<-.14||age>.4)return
    const nx=(a-hub)/inside,ny=(b-base)/inside
    const q=clamp(age/.4)
    const power=smooth((age+.14)/.14)*(1-smooth(q))
    const reach=.036+.27*Math.sqrt(q)
    const centre=[a+nx*ball,b+ny*ball]
    const edge=u=>[centre[0]-ny*u,centre[1]+nx*u]
    rail(edge,-reach,reach,.19*power,5)
    rail(edge,-reach,reach,power,2.08)
    impact(...centre,age)
   })
  }
  if(t>11.6&&t<16.9){
   const guide=u=>position(12+3*u)
   rail(guide,S(13.5,16.9),S(11.6,14.75),.27,1.05)
  }
  if(disk>0){
   const near=1-smooth((Math.abs(Math.hypot(x-portal[0],y-portal[1])-disk))/.21)
   const angle=Math.atan2(y-portal[1],x-portal[0])
   pen.strokeStyle=white
   ring(...portal,disk+.11,near*.56,1.3,angle-.61,angle+.61)
   pen.fillStyle=white
   point(...portal,disk,alpha)
   pen.strokeStyle=white
   ring(...portal,disk*1.19,.36*alpha*disk/.48,1)
  }
  if(t>13.65&&t<19.5){
   const p=split(clamp((t-15)/3.8))
   // Shrink as the centres separate, keeping their combined area close
   // to that of the original sphere. The mirrored pass reverses the effect.
   const separation=Math.abs(lane(p,1)[1]-lane(p,0)[1])
   const part=smooth(separation/(1.25*ball))
   const bright=S(13.65,15.6)*(1-S(18,19.5))
   for(const j of [-1,0,1]){
    const curve=u=>lane(u,j)
    rail(curve,Math.max(0,p-.43),Math.min(1,p+.29),bright*(j?.65:.36),1.05)
    if(t>=15&&t<18.8)marble(...curve(p),ball*mix(1,1/Math.sqrt(3),part))
   }
   impact(...end,t-15)
   impact(...lane(1,0),t-18.8)
  }
  if(t>=18.8){
   const run=S(18.8,19.92)
   rail(u=>position(18.8+1.2*u),run*.95,(t-18.8)/1.2,.47*(1-run))
  }
  if(t<15||t>=18.8){
   marble(x,y)
   // Apply the inverse colour only to the exact area inside the lens.
   if(disk>0){
    pen.save()
    pen.beginPath();pen.arc(...portal,disk,0,tau);pen.clip()
    if(t>11.5&&t<15){
     pen.strokeStyle='#000'
     path(u=>position(t-.24*(1-u)),alpha*.5,1.15,16)
    }
    pen.fillStyle='#000';point(x,y,ball,alpha)
    pen.restore()
   }
  }
 }
 // The meadow is anchored at the roots. Integrating the tangent along each
 // stem keeps its length constant even when two gusts meet.
 const meadow=Array.from({length:2},()=>[])
 const pointer={x:0,y:0,inside:false}
 const breeze={glints:[],last:-2}
 addEventListener('pointermove',e=>{
  pointer.x=e.clientX;pointer.y=e.clientY
  pointer.inside=e.isPrimary&&e.pointerType!=='touch'
 })
 addEventListener('pointerout',e=>{if(!e.relatedTarget)pointer.inside=false})
 addEventListener('blur',()=>{pointer.inside=false})
 function nature(t,dt=0){
  const open=smooth(immersion),span=width*(.405+.075*smooth((800-width)/440))/r
  const base=1.08+.42*open,scale=Math.min(1,width/580+.22)
  const brush=pen.getTransform().inverse().transformPoint({x:pointer.x*dpr,y:pointer.y*dpr})
  const touch=pointer.inside&&dt&&!document.querySelector('dialog[open]')
  const rand=i=>loop(sin(i*71.731+1.44)*43758.5453)
  const pulse=x=>exp(-x*x)
  // Keep audio peaks in scene time, so a glint travels even after the note ends.
  const peak=Math.max(shimmer,accent)
  if(dt&&peak>.19&&t-breeze.last>1.55){
   breeze.last=t
   breeze.glints.push({start:t,dir:cos(t*.36)>0?1:-1,power:Math.min(1,peak*2.4)})
  }
  while(breeze.glints.length&&t-breeze.glints[0].start>3)breeze.glints.shift()
  const ink=pen.createLinearGradient(0,-.6,0,base)
  ink.addColorStop(0,'#fff');ink.addColorStop(.44,'#eee')
  ink.addColorStop(.68,'#ffffff87');ink.addColorStop(1,'#ffffff00')
  pen.strokeStyle=ink
  function grain(x,y,a,size,alpha){
   pen.save();pen.translate(x,y);pen.rotate(a)
   pen.globalAlpha=opacity*clamp(alpha)
   pen.fillStyle='#fff'
   pen.beginPath();pen.ellipse(0,0,size*.43,size,0,0,tau);pen.fill()
   pen.restore()
  }
  for(let layer=0;layer<2;layer++){
   const row=meadow[layer],count=Math.round(Math.min(119,span*r/(layer?6.5:5)))
   const time=t-.4*(1-layer)
   for(let j=0;j<count;j++){
    const key=j+layer*211
    const blade=row[j]??={bend:0,velocity:0,seed:null}
    const u=2*(j+.2+.6*rand(key))/count-1
    const edge=smooth((1-Math.abs(u))/.31)
    const grow=rise(.36*Math.abs(u)+.27*rand(key+8),.94+.39*rand(key+5))
    const x=span*u,y=base+.09*rand(key+2)
    const crest=.21*cos(u*7+.6)+.11*sin(u*13-1)+.055*cos(u*24)
    const length=grow*(1.12+crest+.4*rand(key+41)-.32*u*u+.42*open+(layer?0:.15))
    const phase=rand(key+12)*tau
    const east=pulse((u+.99*cos(.46*time+.8))/.42)
    const west=pulse((u-.93*sin(.36*time-1.2))/.36)
    const wind=.29+.23*sin(.83*time-3*u)+.71*east-.88*west+.085*sin(1.56*time-8*u)
    const lean=.16*sin(phase)+.09*sin(time*1.4+phase)
    const flex=scale*(.35+.65*edge)*(wind*(.85+.23*rand(key+19))+lean)
    if(dt){
     const dx=(x+.32*length*flex-brush.x)/.32
     const force=touch?1.45*dx*pulse(dx*.84)*pulse((y-.72*length-brush.y)/.58):0
     // Exact damped spring response, independent of the screen refresh rate.
     const d=blade.bend-force,v=blade.velocity+11*d,decay=exp(-11*dt)
     blade.bend=force+(d+v*dt)*decay
     blade.velocity=(blade.velocity-11*v*dt)*decay
    }
    let shine=0
    for(const g of breeze.glints)shine+=g.power*pulse((u*g.dir+1.24-(t-g.start)*.98)/.17)
    const glint=Math.min(1,shine+.38*east+.16*Math.abs(blade.bend))
    const power=edge*grow*(layer?.39+.42*rand(key+11)+.32*glint:.12+.15*rand(key+27))
    let X=x,Y=y,a=0
    pen.beginPath();pen.moveTo(x,y)
    for(let k=0;k<16;k++){
     const s=(k+.5)/16
     a=1.47*Math.tanh((flex+blade.bend)*s**1.35+.12*sin(phase+3*s)*s+.075*sin(2*time-5*u-4*s)*s)
     X+=length/16*sin(a);Y-=length/16*cos(a)
     pen.lineTo(X,Y)
    }
    if(weave.taking&&layer){
     const i=Math.floor(j*8/count)
     if(j===Math.round((i+.5)*count/8))
      weave.trace(i,1,(_,v)=>[x+(X-x)*v*v,y+(Y-y)*v])
    }
    pen.lineWidth=(layer?.82+.34*rand(key+10):.77)/r
    const margin=smooth((1.1-Math.abs(X)/span)/.26)
    pen.globalAlpha=opacity*clamp(power)*margin;pen.stroke()
    if(!layer||rand(key+29)>.47)continue
    const size=(.016+.017*rand(key+9))*Math.max(.78,165/r)*grow
    const age=(t+18*rand(key+6))%18
    if(dt&&age<dt&&grow===1&&Math.abs(u)<.72){
     blade.seed={x:X/span,y:Y,a,dir:wind<0?-1:1}
    }
    let attached=1
    if(age>=6)blade.seed=null
    if(blade.seed){
     const seed=blade.seed,h=age/6
     const drift=seed.dir*(.84*h+.11*sin(9*h))+.21*(sin(7*h+phase)-sin(phase))
     const sx=seed.x*span+drift*scale,sy=seed.y-1.56*h+.06*sin(11*h)
     grain(sx,sy,seed.a+4*h+.6*sin(7*h),size,edge*grow*(1-smooth((h-.35)/.65)))
     attached=smooth((age-1.4)/2.8)
    }
    const visible=attached*edge*grow*margin
    if(glint>.02)nib(X,Y,size*.72,visible*glint*.88)
    grain(X,Y,a,size,visible*(.73+.48*glint))
   }
  }
 }
 // Shared material coordinates keep the weave continuous across sound changes.
 // Speed, fold frequency, height, ripple density, ripple height, dust, tint.
 const silks=[
  [.69,5.6,.34,13,.044,.28,220,217,245], // centre
  [.53,4.9,.37,10,.035,.16,255,174,212], // pink
  [.80,6.2,.25,28,.078,.48,255,255,255], // white
  [.46,6.9,.27,15,.039,.24,203,209,223], // grey
  [.94,7.7,.24,21,.073,.23,125,182,255], // blue
  [.72,5.9,.29,19,.055,.97,205,160,255], // violet
  [.33,4.4,.33,8,.031,.11,162,160,202], // dark
  [.63,6.4,.32,12,.066,.31,144,241,197], // green
  [.36,3.6,.46,7,.025,.08,226,167,122] // brown
 ]
 const rippleWeights=silks.map(()=>0)
 const silk={time:0,previous:0,values:null,waves:[],x:Infinity,y:Infinity,last:-1}
 const threads=Array.from({length:129*33},(_,i)=>{
  const random=n=>loop(sin(i*37.73+n*176.8)*41273.57)
  const u=i%129/64-1,z=Math.floor(i/129)/16-1
  const angle=random(1)*tau
  return {u,z,side:Math.floor(i/129)%2?1:-1,
   edge:smooth((1-Math.abs(u))/.28),seed:random(2),phase:random(3)*tau,
   x:cos(angle)*1.44,y:sin(angle)*1.95,tint:random(4)<.017}
 })
 function noise(t,dt=0){
  const target=silks[record?.i===11?record.t.n-1:0]||silks[0]
  // Blend ripple fields themselves. Sweeping the frequency would send
  // a fast phase jump across the edges of the sheet.
  const blend=!silk.values||!dt?1:1-exp(-dt*3)
  const ripples=[]
  for(let i=0;i<silks.length;i++){
   const weight=rippleWeights[i]+=blend*(+(silks[i]===target)-rippleWeights[i])
   if(weight>.001)ripples.push({density:silks[i][3],amount:silks[i][4]*weight})
  }
  if(!silk.values)silk.values=target.slice()
  const values=silk.values
  for(let i=0;i<values.length;i++)values[i]+=(target[i]-values[i])*blend
  const [speed,freq,amp,,,dust,red,green,blue]=values
  const tint='rgb('+[red,green,blue].map(Math.round).join(',')+')'
  // Integrate speed instead of multiplying the running clock on a switch.
  silk.time+=(t-silk.previous)*speed
  silk.previous=t
  const phase=silk.time
  const span=width*(.367+.034*smooth((800-width)/440))/r
  const split=smooth((sin(phase*.72-.9)-.13)/.87)
  const pixel=Math.max(.78,Math.min(1.28,r/182))/r
  const open=smooth(immersion)
  const waves=silk.waves
  while(waves.length&&t-waves[0].time>1.85)waves.shift()
  if(dt&&pointer.inside&&!dlg.open&&t-silk.last>.13){
   const p=pen.getTransform().inverse().transformPoint({x:pointer.x*dpr,y:pointer.y*dpr})
   if(Math.abs(p.x)<span&&Math.abs(p.y)<.92&&Math.hypot(p.x-silk.x,p.y-silk.y)>.095){
    waves.push({x:p.x,y:p.y,time:t})
    if(waves.length>5)waves.shift()
    silk.x=p.x;silk.y=p.y;silk.last=t
   }
  }
  const lift=.96+.15*open+.065*f0
  weave.trace(0,8,(i,v)=>{
   const u=1.74*(v-.5),z=(i-3.5)*.22,b=3.3*u-1.41*phase-2.64*z
   return [span*u,lift*(.31*z+amp*sin(freq*u+phase+z*1.78+.56*sin(b))+.195*cos(b))]
  })
  const floor=(frostLimit-cy)/r-.12+.75*open
  for(const dot of threads){
   const {u,z,side,edge,seed,phase:q}=dot
   if(!edge)continue
   const grow=rise(.46*seed+.28*Math.abs(u),1.18)
   if(!grow)continue
   const a=freq*u+phase+z*1.78
   const b=3.3*u-1.41*phase-2.64*z
   const fold=sin(a+.56*sin(b))
   const offset=3.8*z-phase*3.25
   let rippleY=0
   for(const wave of ripples)rippleY+=wave.amount*sin(wave.density*u+offset)
   rippleY*=cos(3*z+phase)
   const part=split*side*sin(4.1*u-phase*.83+z*.73)
   const depth=z+.19*cos(a)+.16*part
   const perspective=1/(1-.116*depth)
   let x=span*(u+.052*sin(b)+.038*part)*perspective
   let y=(.31*z+amp*fold+.195*cos(b)+.26*part+rippleY)*perspective*lift
   // A small fraction of grains float away, then settle onto the same thread.
   const air=smooth((sin(.77*phase+q)-.69)/.31)*smooth((dust*.34-seed)/.075)
   x+=air*.26*cos(q+phase*.71)
   y-=air*(.24+.43*sin(q*7)**2)
   for(const wave of waves){
    const age=t-wave.time,dx=x-wave.x,dy=y-wave.y
    const d=Math.sqrt(dx*dx+dy*dy)
    const travel=d-1.12*age
    y+=.107*cos(10*travel)*exp(-7*travel*travel-1.35*age)*smooth(age/.12)*smooth((1.85-age)/.6)
   }
   // Ease the lowest folds into the space just above the controls.
   if(y>floor-.25)y=floor-.25+.25*Math.tanh((y-floor+.25)*4)
   const flight=1-grow
   x+=dot.x*span*flight
   y+=dot.y*flight+.19*sin(PI*flight)*cos(q)
   const light=.49+.21*depth+.21*fold*fold+.11*sin(b+phase)+.18*shimmer
   const alpha=clamp(light+.13*cos(q+phase*1.4)+air*.17)*edge*grow*smooth((width/(2*r)-Math.abs(x))/.26)
   if(alpha<.013)continue
   // Subpixel squares preserve area without thousands of tiny arc paths.
   const radius=pixel*(.69+.49*seed+.21*depth+.23*air)
   if(dot.tint){
    pen.fillStyle=tint
    point(x,y,radius+.35*pixel,alpha)
    pen.fillStyle='#fff'
   }else{
    const half=radius*.886
    pen.globalAlpha=alpha*opacity
    pen.fillRect(x-half,y-half,2*half,2*half)
   }
  }
 }
 function night(t){
  if(window.moonLake)return window.moonLake(t)
  stars(t*.42)
  const h=rise(0,1.16),angle=-PI/4,shift=.3+.06*cos(t*.36),cut=Math.acos(shift/1.06)
  const x=-.25,y=.04+.04*sin(t*.51)
  ring(x,y,.53,.96*h,1.5,angle+cut,angle+cut+h*(tau-2*cut))
  ring(x+shift*cos(angle),y+shift*sin(angle),.53,.88*h,1.2,angle+PI-cut,angle+PI-cut+h*2*cut)
  const nodes=[[.14,-.48],[.42,-.76],[.77,-.61],[.62,-.24],[.93,.06],[.71,.44]]
  const walk=loop(t*.096+.62)*9
  nodes.forEach(([X,Y],i)=>{
   const v=rise(.32+.19*i,.55),a=.54+.44*cos(t*.91-i)
   nib(X+(1-v)*.84,Y-(1-v)*.55,.013+.012*a,v)
   if(!i)return
   const [A,B]=nodes[i-1],k=smooth(walk-i+1),fade=smooth((9-walk)/2)
   line(A,B,A+(X-A)*v,B+(Y-B)*v,v*(.16+.59*k*fade))
   if(k>0&&k<1)nib(A+(X-A)*k,B+(Y-B)*k,.021,v)
  })
 }
 const wake=[]
 let lastBrush=null
 function rain(t,dt=0){
  const open=smooth(immersion),mobile=smooth((820-width)/470)
  const span=width*(.34+.035*open)/r
  const far=-.13-.13*open
  const near=Math.min(.8,(frostLimit-cy)/r-.21)+.39*open
  const top=-1.23-.39*open
  const wind=.14+.052*sin(t*.76)+.18*smooth((sin(.59*t)-.36)/.64)*sin(t*1.35)
  const rand=n=>loop(sin(57.73*n+13.8)*41651.34)
  weave.trace(0,8,(i,u)=>{
   const n=i*5+Math.floor(u*5)
   return [span*(1.84*rand(n+1)-.92),far+(near-far)*rand(n+59)]
  })
  const light=.94+.18*shimmer+.08*f2
  // Depth changes both the footprint of a drop and the viewing angle of its rings.
  function splash(x,y,z,age,alpha,brush=false){
   const scale=(.51+.61*z)*(1-.29*mobile)*(brush?.72:1)
   const tilt=.105+.145*z
   const life=brush?1.48:2.32
   if(age<0||age>=life)return
   const flash=clamp(alpha)*(1-smooth(age/.36))
   if(flash>0){
    const length=scale*(.067+.21*sin(PI*age/.36))
    // A reflection separates into short glints as the wavefront passes.
    for(let j=0;j<8;j++){
     const u=j/8,dx=.019*scale*sin(17*u+age*24)*smooth(age/.24)
     const gap=.12-.067*smooth(age/.26)
     line(x+dx,y+length*u,x+dx,y+length*(u+gap),flash*(1-u)**1.25,1.8)
    }
    nib(x,y,.015*scale,flash)
   }
   const count=brush||z<.48?2:3
   for(let j=0;j<count;j++){
    const a=(age-j*.24)/life
    if(a<=0)continue
    const radius=scale*(.018+.64*a/(.72+a))
    const power=alpha*smooth(a/.07)*(1-smooth((age/life-.18)/.82))*(1-.24*j)
    // Alternating bright and dim rims let the black surface show through.
    const ink=pen.createLinearGradient(x-radius,y,x+radius,y)
    const peak=.48+.25*sin(x*4+j*.72-age*1.8)
    ink.addColorStop(0,'#ffffff36')
    ink.addColorStop(peak,'#fff')
    ink.addColorStop(1,'#ffffff28')
    pen.strokeStyle=ink
    pen.beginPath();pen.ellipse(x,y,radius,radius*tilt,0,0,tau)
    stroke(power,1.21+.34*z)
    pen.strokeStyle='#fff'
   }
  }
  // Index by impact time so the falling stroke meets its own reflection
  // at any frame rate, including after a pause or a change of window size.
  const interval=.216,now=(t+.115)/interval
  for(let i=Math.floor(now)-11;i<=Math.floor(now)+7;i++){
   const age=(now-i-.36*rand(i))*interval
   const z=loop(.24512233*i+.34*rand(i+19)+.56)
   const x=span*(2*loop(i*.61803399+.158*rand(i+7)+.46)-1)
   const y=far+(near-far)*z
   const alpha=rise(.44*rand(i+12),.89)*(.52+.48*z)*light
   if(age>=0){
    splash(x,y,z,age,alpha)
    continue
   }
   const duration=1.22-.47*z+.18*rand(i+2)
   const u=1+age/duration
   if(u<=0)continue
   const slope=wind+.037*sin(i*4)
   const h=(y-top)*(1-u*(.74+.26*u))
   const length=(.055+.14*z)*smooth(u/.31)
   const X=x+h*slope,Y=y-h
   const ink=pen.createLinearGradient(X,Y-length,X,Y)
   ink.addColorStop(0,'#ffffff00');ink.addColorStop(1,'#fff')
   pen.strokeStyle=ink
   line(X+length*slope,Y-length,X,Y,alpha*smooth(u/.21),1.26+.55*z)
   pen.strokeStyle='#fff'
   point(X,Y,(.004+.004*z),clamp(alpha*smooth(u/.25)))
  }
  // A finer curtain dissolves before the water, leaving the impacts readable.
  for(let i=0;i<43;i++){
   const u=loop(t*(.47+.55*rand(i+14))+rand(i+1))
   const h=(near-top)*(1-u)
   const x=span*1.12*(2*rand(i+67)-1)+wind*h
   const len=.047+.111*rand(i+22)
   line(x+wind*len,near-h-len,x,near-h,rise(.34*rand(i),.8)*bell(u)*(.16+.32*rand(i+5)),.93)
  }
  while(wake.length&&t-wake[0].time>=1.48)wake.shift()
  if(dt&&pointer.inside&&!dlg.open&&(!lastBrush||pointer.x!==lastBrush.x||pointer.y!==lastBrush.y)){
   const p=pen.getTransform().inverse().transformPoint({x:pointer.x*dpr,y:pointer.y*dpr})
   const x=p.x/span,z=(p.y-far)/(near-far),prev=wake.at(-1)
   if(Math.abs(x)<1.09&&z>=0&&z<=1&&
      (!prev||t-prev.time>.15&&Math.hypot((x-prev.x)*span,(z-prev.z)*(near-far))>.18)){
    wake.push({x,z,time:t})
    lastBrush={x:pointer.x,y:pointer.y}
   }
  }
  for(const w of wake)splash(w.x*span,far+w.z*(near-far),w.z,t-w.time,.77,true)
 }
 // Both halves share the same waterline. Its signed phase exchanges their
 // roles continuously, so there is no frame where the scene has to reset.
 function horizon(t){
  const open=smooth(immersion),span=Math.min(3.4,width*.405/r)
  const scale=Math.max(.6,Math.min(1,(frostLimit-cy)/r*.96))*(1+.065*open)
  const phase=cos(PI*t/21),turn=exp(-23*phase*phase)
  const R=.548,reach=span/scale
  const rand=n=>loop(sin(n*43.61+1.3)*15813.11)
  const intro=rise(0,1.26)
  const swell=.5+.5*cos(t*.74)
  pen.save()
  // Keep the waterline anchored as the pointer moves across the player.
  pen.translate(-px*.08,-py*.08)
  pen.scale(scale,scale)
  weave.trace(0,8,(i,u)=>[(u*2-1)*reach*(.42+.53*rand(i+6)),(i-3.5)*.082])
  // Integrate a soft edge over each physical pixel. A moving hairline
  // shares its light between adjacent rows instead of snapping to one.
  const transform=pen.getTransform()
  const pixels=transform.d,origin=transform.f
  const unit=Math.max(1,r/220)*pixels/r
  const feather=Math.max(1.18,dpr*.75)
  function coverage(x){
   const v=clamp(.5+.5*x/feather)
   return v*v*(3-2*v)
  }
  function stripe(left,right,y,side,power,weight){
   if(power<=0||right<=left)return
   const mid=origin+side*y*pixels
   const half=weight*unit*.5
   const start=Math.floor(mid-half-feather),end=Math.ceil(mid+half+feather)
   const alpha=clamp(power*opacity)
   for(let k=start;k<end;k++){
    const d=k+.5-mid
    const value=coverage(d+half)-coverage(d-half)
    if(value<=0)continue
    pen.globalAlpha=alpha*value
    pen.fillRect(left,(k-origin)*side/pixels,right-left,side/pixels)
   }
  }

  function glow(x,y,w,h,strength){
   pen.save()
   pen.translate(x,y);pen.scale(w,h)
   const ink=pen.createRadialGradient(0,0,0,0,0,1)
   ink.addColorStop(0,'#fff');ink.addColorStop(.32,'#ffffff63');ink.addColorStop(1,'#ffffff00')
   pen.fillStyle=ink;point(0,0,1,clamp(strength)*intro)
   pen.restore()
  }
  glow(0,0,reach*.86,.18,.052+.062*turn)
  glow(0,0,1.02,.037,.15+.25*turn+.04*f1)
  // Long, nearly invisible crests make the reflection read as open water.
  for(const side of [-1,1]){
   const sun=-side*phase
   const height=.082+.86*smooth((sun+.065)/1.11)
   const sky=smooth((sun+.22)/.38),water=1-sky
   const center=height-R
   pen.save()
   pen.scale(1,side)
   glow(0,Math.max(0,center),.8,.76,.085*sky)
   for(let j=0;j<13;j++){
    const s=j%2?1:-1
    const x=s*(.26+.7*rand(j))*reach+.045*sin(t*.21+j)
    const y=.26+.92*rand(j+43)+.028*cos(t*.32+2*j)
    const power=sky*rise(.46*rand(j+3),1.14)*(.37+.25*cos(.64*t+j*6.7))
    if(j%5===0)nib(x,y,.008,power)
    else point(x,y,.006,power)
   }
   for(let j=0;j<23;j++){
    const u=rand(j+31),s=j%2?1:-1
    const x=s*(.15+.72*rand(j+17))*reach+.074*sin(.63*t+j)
    const y=.025+.66*u*u+.009*sin(t+j)
    const w=(.025+.17*rand(j+9))*(.68+.32*sin(.73*t+j*11))
    stripe(x-w,x+w,y,side,water*intro*(1-u*.78)*(.14+.1*sin(t*.85+j)),.93)
   }
   // The same row travels from the water to its chord. Compress the
   // intervening space before the arc opens on the opposite side.
   const rows=24
   for(let j=0;j<rows;j++){
    const u=(j+.56)/rows,y=height*u
    const arrive=rise(.018*j+.23*rand(j),1.16)
    if(!arrive)continue
    const slide=(j%2?1:-1)*(reach+.64)*(1-arrive)
    const chord=Math.sqrt(Math.max(0,R*R-(y-center)**2))
    const solid=smooth((sun+.51-.06*u)/.5)
    const ripple=sin(17*u-t*1.74+.45*sin(4*u+t*.57))
    const sweep=exp(-19.2*sin(PI*((u+.3)/1.6-.121*t-.23))**2)
    const drift=.088*ripple+.044*sin(9*u+t*.81)+.07*sin(j*21+t*.84)
    const half=(.56-.43*u)*(.64+.27*rand(j+12)+.17*cos(j*11+t*1.25)+.17*sweep)
    const w=half*(1-solid)+chord*solid
    const x=slide+drift*(1-solid)
    const Y=y+(1-solid)*((.958-height)*u+.006*ripple+.006*sin(j+1.3*t))
    const reflected=(1-.79*u)*(.54+.26*sin(j*7+.91*t)+.34*sweep+.12*shimmer)
    // Thin alternate rows gradually near the horizon to avoid aliasing.
    const spacing=height*pixels/rows/dpr
    const keep=j%2?smooth((spacing-1.25)/2.35):j%4?smooth((spacing-.52)/1.08):1
    const strength=arrive*(reflected*(1-solid)+solid*keep*(.54+.43*smooth(u)))
    const weight=(1.24+1.67*solid*(.28+.72*u)*smooth(height/.62))*(.65+.35*smooth(r/190))
    if(strength<=0)continue
    const cut=(1-solid)*w*(.12+.08*sin(t*1.53+j))
    const join=x+w*.46*sin(t*.67+j*4.8)
    if(cut===0)stripe(x-w,x+w,Y,side,strength,weight)
    else{
     stripe(x-w,join-cut,Y,side,strength,weight)
     stripe(join+cut,x+w,Y,side,strength,weight)
    }
    if(solid<1){
     const glint=x+.32*w*ripple
     stripe(glint-.08*w,glint+.08*w,Y,side,arrive*sweep*(1-solid)*.64,1.76)
    }
   }
   // A fine outer limb stays visible as the last few stripes submerge.
   const arc=Math.acos(-center/(R+.006))
   pen.beginPath()
   pen.arc(0,center,R+.006,PI/2-arc,PI/2+arc)
   pen.lineWidth=1.12*unit/pixels
   pen.globalAlpha=opacity*sky*rise(.84,1.07)*.74
   pen.stroke()
   pen.restore()
  }
  const silver=pen.createLinearGradient(-reach,0,reach,0)
  for(const [stop,color] of [[0,'00'],[.23,'63'],[.5,'ff'],[.77,'63'],[1,'00']])
   silver.addColorStop(stop,'#ffffff'+color)
  pen.fillStyle=silver
  stripe(-reach*intro,reach*intro,0,1,intro,1.21)
  pen.fillStyle='#fff'
  const beam=.18+.16*swell+.35*turn
  glow(0,0,beam,.015,.42+.28*turn)
  stripe(-beam,beam,0,1,intro*(.52+.42*turn),1.52)
  pen.restore()
 }
 // Four curved spokes turn around one bearing. The strings hang in world
 // space so the pendulums can lag behind the turning frame.
 const chimes=[
  ['star',1,.70,.112],['glass',.55,.53,.09],
  ['star',1,.42,.085],['pearl',.55,.85,.032],
  ['star',1,.755,.095],['glass',.55,.32,.068],
  ['star',1,.59,.12],['pearl',.55,.91,.041],
  ['moon',0,1.44,.21]
 ].map(([kind,reach,length,size])=>({kind,reach,length,size,bend:0,speed:0}))
 const musicBox={last:-2,next:0}
 function lullaby(t,dt=0){
  const turn=-.49+.115*t+.071*sin(.39*t)
  const bearing=-.77-.78*(1-rise(0,.84))
  const scale=Math.min(1,width/(3.28*r),Math.max(.66,(frostLimit-cy)/r/1.02))*(1+.06*smooth(immersion))
  pen.save()
  pen.scale(scale,scale)
  const brush=pen.getTransform().inverse().transformPoint({x:pointer.x*dpr,y:pointer.y*dpr})
  const active=dt&&pointer.inside&&!dlg.open
  const light=Math.max(shimmer,accent)
  if(dt&&entering>1.25&&light>.105&&t-musicBox.last>1.38){
   musicBox.last=t
   chimes[musicBox.next].flash=t
   musicBox.next=(musicBox.next+5)%chimes.length
  }
  function project(x,y,z){
   const k=1/(1-.145*z)
   return {x:x*k,y:(y+.12*z)*k,z,k}
  }
  function anchor(i,u){
   const angle=turn+Math.floor(i/2)*PI/2
   const distance=u*(i%4<2?1.33:1.13)
   const z=distance*sin(angle)
   return project(distance*cos(angle),bearing+.335*u*u+.033*u*sin(t*.69+angle),z)
  }
  function ink(a,w){
   pen.globalAlpha=clamp(a*opacity)
   pen.lineWidth=w*Math.max(1,r/220)/r
   pen.stroke()
  }
  function thread(a,b,strength,w){
   pen.beginPath();pen.moveTo(a.x,a.y);pen.lineTo(b.x,b.y);ink(strength,w)
  }
  const stem=pen.createLinearGradient(0,-1.54,0,bearing)
  stem.addColorStop(0,'#ffffff00');stem.addColorStop(1,'#ffffffce')
  pen.strokeStyle=stem
  thread({x:0,y:-1.54},{x:0,y:bearing},rise(0,.7),1)
  pen.strokeStyle='#fff'
  const arms=rise(.12,.89)
  for(let j=0;j<8;j+=2){
   pen.beginPath()
   for(let k=0;k<=32;k++){
    const p=anchor(j,k/32*arms)
    if(!k)pen.moveTo(p.x,p.y);else pen.lineTo(p.x,p.y)
   }
   ink(arms*(.59+.28*sin(turn+j*PI/4)),1.14)
  }
  ring(0,bearing,.029,arms*.84,1.13)
  nib(0,bearing,.009,arms)
  const ends=chimes.map((c,i)=>{
   const {kind,reach,length,size}=c
   const a=anchor(i,reach*arms),drop=rise(.4+.49*reach+.025*(i%4),.98)
   const freq=2.17/Math.sqrt(length)
   if(dt){
    const dx=a.x-brush.x,dy=a.y+.68*length-brush.y
    const force=active?1.5*dx*exp(-5*(dx*dx+dy*dy)):0
    // A damped pendulum keeps its momentum after the pointer leaves.
    const n=Math.ceil(dt*90)
    for(let j=0;j<n;j++){
     c.speed+=(freq*freq*(force-c.bend)-2.18*c.speed)*dt/n
     c.bend+=c.speed*dt/n
    }
   }
   const angle=.075*sin(freq*t+i*2.24)+.045*sin(.81*t+i)+c.bend
   const lean=.087*cos(.86*freq*t+i)
   const d=length*drop
   const p=project(a.x/a.k+d*sin(angle)*cos(lean),a.y/a.k-.12*a.z+d*cos(angle)*cos(lean),a.z+d*sin(lean))
   if(i<8)weave.trace(i,1,(_,v)=>[a.x+(p.x-a.x)*v,a.y+(p.y-a.y)*v])
   const radius=size*p.k*drop
   const weight=clamp(.65+.31*p.z+(i===8?.26:0))
   const age=t-(c.flash??-10),progress=age/1.09
   const hit=exp(-(((age-1.09)/.32)**2))
   const end=1-radius/Math.max(.0001,Math.hypot(p.x-a.x,p.y-a.y))
   const at=u=>({x:a.x+(p.x-a.x)*u*end,y:a.y+(p.y-a.y)*u*end})
   const tilt=Math.atan2(p.x-a.x,p.y-a.y)
   // Dim edge-on strings as they pass behind the central moon.
   const depth=kind==='moon'?1:.23+.77*smooth((Math.abs(a.x)-.018)/.26)
   thread(a,at(1),weight*drop*.77*depth,.97)
   point(a.x,a.y,.011,weight*drop*depth)
   if(progress>=0&&progress<1){
    const tip=at(progress)
    nib(tip.x,tip.y,.014,depth*drop*bell(progress)**.45)
   }
   return {...p,kind,radius,alpha:drop*depth*clamp(weight+.33*hit),angle:tilt,hit}
  })
  // Keep the nearer ornament readable as the two tiers overlap.
  for(const p of ends)for(const q of ends){
   if(p===q||p.kind==='moon')continue
   const distance=Math.hypot(p.x-q.x,p.y-q.y)
   const shade=smooth((p.radius+q.radius+.11-distance)/.14)
   p.alpha*=1-.88*shade*(q.kind==='moon'?1:smooth(.5+(q.z-p.z)*3))
  }
  // Join only when all four outer pendants are separated in projection.
  const quarter=Math.floor(turn/(PI/2))
  const alignment=smooth((sin(4*turn)-.54)/.46)*rise(1.24,.7)
  const star=k=>ends[2*((k-quarter%4+4)%4)]
  for(const p of ends)if(p.kind==='star')p.alpha+=.65*alignment*(1-p.alpha)
  for(let j=0;j<3;j++){
   const a=star([2,1,3][j]),b=star([1,3,0][j])
   const h=smooth((alignment-.12*j)/.74)
   if(!h)continue
   const length=Math.hypot(a.x-b.x,a.y-b.y)
   if(length<=a.radius+b.radius)continue
   const at=u=>({x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u})
   const start=a.radius/length
   thread(at(start),at(start+(1-start-b.radius/length)*h),.62*h,1.02)
  }
  for(const p of ends.sort((a,b)=>a.z-b.z)){
   const {kind,radius:d,alpha,angle,hit}=p
   if(d<.001)continue
   pen.save();pen.translate(p.x,p.y);pen.rotate(-angle)
   if(kind==='moon'){
    const a=1.28
    // Pivot about the upper horn, exactly where the string ends.
    pen.translate(0,-d)
    pen.rotate(-.48+.064*sin(t*.72))
    pen.translate(-d*cos(a),d*sin(a))
    pen.beginPath()
    pen.arc(0,0,d,a,tau-a)
    pen.arc(2*d*cos(a),0,d,PI+a,PI-a,true)
    ink(alpha,1.42)
   }else if(kind==='star'){
    pen.beginPath();pen.moveTo(0,-d)
    for(let j=0;j<2;j++){
     pen.bezierCurveTo(.055*d,-.21*d,.12*d,-.085*d,.77*d,0)
     pen.bezierCurveTo(.12*d,.085*d,.055*d,.21*d,0,d)
     pen.rotate(PI)
    }
    pen.closePath()
    ink(alpha,1.04)
    nib(0,0,.14*d,alpha*(.52+.48*alignment))
   }else{
    const glass=kind==='glass'
    const shine=pen.createRadialGradient(0,0,0,0,0,d)
    shine.addColorStop(0,glass?'#ffffff00':'#fffffffe')
    shine.addColorStop(.67,glass?'#ffffff10':'#ffffffce')
    shine.addColorStop(1,glass?'#ffffff62':'#ffffff5c')
    pen.fillStyle=shine;point(0,0,d,alpha);pen.fillStyle='#fff'
    ring(0,0,d,alpha*.9,1.04)
    if(glass)ring(0,0,d*.74,alpha*.81,1.12,3.55,4.54)
   }
   pen.restore()
   if(hit>.001)nib(p.x-d*sin(angle),p.y-d*cos(angle),.014,hit*alpha)
  }
  pen.restore()
 }
 return [instrument,flow,tunnel,study,odyssey,orbit,calm,recovery,hibernate,shapes,nature,noise,night,rain,horizon,lullaby,
  ...lengths.map((_,i)=>sessionArt[i+16]),resonance]
})()
// No idle animation loop. Only UI state, media and layout changes wake it.
new MutationObserver(requestPaint).observe(document.body,{attributes:true,attributeFilter:['class']})
document.addEventListener('fullscreenchange',invalidateSize)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)invalidateSize()})
requestPaint()
