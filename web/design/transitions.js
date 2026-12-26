// A score lends eight contours to the next one. Sample in stage space so
// local transforms (including the lake's absolute coordinates) cancel out.
function createWeave({smooth,nib,ellipse,path,line}){
 const count=48, knots=[4,14,24,34,44]
 const mesh=()=>Array.from({length:8},()=>new Float32Array(2*(count+1)))
 const start=mesh(),end=mesh(),pose=mesh()
 const mix=(a,b,u)=>a+(b-a)*u
 const dust=id=>id===12||id===13
 let root,buffer,source,target,elapsed,duration,base,progress=1
 let paired=false,folding=false,light=0,initialLight=0,leaving=false
 let direct,shower,arcLight=0,initialArc=0,span,initialSpan,phase,initialPhase
 const rows=id=>[0,1,3,11,14,33].includes(id)
 // Pick the shortest correspondence only once, at the instant of a click.
 // Re-solving during playback would make moving curves swap neighbours.
 let pending,order,reverse
 function match(){
  const costs=[],flips=[]
  for(const a of start){
   for(const b of end){
    let forward=0,backward=0
    for(let j=0;j<=count*2;j+=12){
     const k=count*2-j
     forward+=(a[j]-b[j])**2+(a[j+1]-b[j+1])**2
     backward+=(a[j]-b[k])**2+(a[j+1]-b[k+1])**2
    }
    costs.push(Math.min(forward,backward))
    flips.push(backward<forward)
   }
  }
  // Each mask is a set of already-claimed destination contours.
  const best=new Float64Array(256).fill(Infinity),last=new Uint8Array(256)
  best[0]=0
  for(let mask=0;mask<255;mask++){
   let row=0
   for(let n=mask;n;n&=n-1)row+=8
   for(let j=0;j<8;j++){
    const next=mask|1<<j
    if(next===mask)continue
    const score=best[mask]+costs[row+j]
    if(score<best[next]){best[next]=score;last[next]=j}
   }
  }
  for(let i=7,mask=255;i>=0;i--){
   const j=last[mask]
   order[i]=j;reverse[i]=flips[i*8+j]
   mask^=1<<j
  }
 }
 function begin(from,to){
  if(still){progress=1;return}
  if(!horizonModes.includes(from)||!horizonModes.includes(to)){
   if(progress<1&&!leaving){
    leaving=true;elapsed=0;duration=.27;progress=0;initialLight=light;initialArc=arcLight
   }
   return
  }
  // Retarget the visible geometry, even if almost none of the destination
  // has appeared yet. There is only ever one live set of strokes.
  const resume=progress<1
  if(resume)pose.forEach((path,i)=>start[i].set(path))
  pending=true
  order=[0,1,2,3,4,5,6,7]
  reverse=[]
  source=resume?null:from
  paired=!resume&&from+to===1
  folding=!resume&&((from===1&&to===6)||(from===6&&to===1))
  target=to
  base=weights.slice()
  // A page and a tunnel share a vanishing point. A pair of parallel
  // scores can also join directly. Other shapes need a common resting line.
  direct=!resume&&(folding||(rows(from)&&rows(to))||
   (from===2&&to===3)||(from===3&&to===2))
  shower=!resume&&dust(from)&&dust(to)
  initialLight=resume?light:0
  initialArc=resume?arcLight:0
  initialSpan=resume&&arcLight?span:0
  initialPhase=resume&&arcLight?phase:0
  duration=resume?1.14:(dust(to)||dust(from)?1.72:1.48)
  progress=elapsed=0
  leaving=false
 }
 function advance(dt){
  if(still)progress=1
  if(progress===1)return false
  progress=Math.min(1,(elapsed+=dt)/duration)
  if(leaving)return false
  const overlap=direct?.58:shower?.68:.76
  const out=1-smooth(progress/overlap)
  const into=smooth((progress-1+overlap)/overlap)
  for(let i=0;i<weights.length;i++)weights[i]=base[i]*out
  // Keep the destination clock running while its first lines unfold.
  weights[target]=Math.max(.001,weights[target]+into)
  return true
 }
 function capture(id){
  buffer=null
  if(progress===1||leaving)return
  if(id===source)buffer=start
  if(id===target)buffer=end
 }
 function trace(first,n,curve){
  if(!buffer)return
  const m=pen.getTransform()
  const dx=m.e-root.e,dy=m.f-root.f
  for(let i=first;i<first+n;i++){
   const lane=buffer[i]
   for(let j=0;j<=count;j++){
    const [x,y]=curve(i,j/count)
    lane[j*2]=(dx+m.a*x+m.c*y)/root.a
    lane[j*2+1]=(dy+m.b*x+m.d*y)/root.d
   }
  }
 }

 // One horizontal sweep joins aligned strokes. The seam on each half of
 // the lattice and each quarter of a thread uses the same position clock.
 function join(p){
  light=.61*smooth(p/.34)*smooth((1-p)/.36)
  for(let i=0;i<8;i++){
   const a=start[i],b=end[order[i]],curve=pose[i],side=i<4?-1:1
   for(let j=0;j<=count;j++){
    const k=j*2,u=j/count,m=reverse[i]?2*count-k:k
    const v=folding?(i%4+u)/4:paired?(i%2+u)/2:u
    const q=smooth((p-.058-.105*(folding?Math.abs(2*v-1):v))/.779)
    if(folding){
     // Relax the winding in the silk before opening the two sides
     // of the flower. The petal rows follow a single outward breath.
     const t=target===6?q:1-q,thread=target===6?a:b,flower=target===6?b:a
     const open=smooth((t-.35)/.65),bow=sin(PI*t)**2
     curve[k]=thread[k]*(1-smooth(t/.89))+flower[k]*open
     curve[k+1]=thread[k+1]*(1-smooth(t/.59))+flower[k+1]*open+
      side*bow*(.15+.17*sin(PI*v)**2+.07*sin(PI*u)**2)
    }else{
     curve[k]=mix(a[k],b[m],q)
     curve[k+1]=mix(a[k+1],b[m+1],q)+side*.104*sin(PI*q)*sin(PI*v)**2
    }
   }
  }
 }
 // Dissimilar drawings keep their horizontal registration. Only the
 // height bends towards the same shallow curve, like a reflection on water.
 function bridge(p){
  const reveal=p>.5,mesh=reveal?end:start
  const id=reveal?target:source
  const t=reveal?1-p:p
  const bend=smooth((t-.035)/.47)
  const ease=smooth(p/.47)
  const reach=id=>[4,5,6,8,9].includes(id)?1.14:id===3||id===15?1.68:2.57
  const wide=Math.min(width*.38/r,mix(reach(source),reach(target),smooth(p)))
  span=mix(initialSpan||wide,wide,ease)
  const tilt=target===12||target===6?-.49:target===13||target===14?.5:0
  phase=mix(initialPhase,tilt+.78*(p-.5),ease)
  arcLight=mix(initialArc,.78,smooth((p-.09)/.4))*smooth((1-p)/.43)
  // Stars appear in their final columns. Never connect unrelated points.
  const dustSide=dust(id)||id===null
  light=(reveal?0:initialLight)*(1-bend)
  if(!dustSide)light+=.34*sin(PI*bend)**2
  for(let i=0;i<8;i++){
   const curve=pose[i],a=mesh[i]
   for(let k=0;k<curve.length;k+=2){
    curve[k]=a[k]
    curve[k+1]=mix(a[k+1],wave(a[k]/span),bend)
   }
  }
 }
 function wave(u){
  return .19*sin(2.9*u+phase)*cos(1.57*Math.min(1,Math.abs(u)))**2
 }
 function crest(){
  if(!arcLight)return
  // Fade the extremities and let one glint run through the whole drawing.
  const tint=pen.createLinearGradient(-span,0,span,0)
  for(const [u,a] of [[0,0],[.18,.56],[.5,1],[.82,.56],[1,0]])
   tint.addColorStop(u,'rgba(255,255,255,'+a+')')
  pen.strokeStyle=tint
  path(u=>[span*(2*u-1),wave(2*u-1)],arcLight,1.25)
  pen.strokeStyle='#fff'
  const x=phase*.64
  nib(x*span,wave(x),Math.max(.011,1.6/r),arcLight)
 }
 function outlines(){
  if(light<.001)return
  for(const curve of pose){
   let length=0
   pen.beginPath()
   for(let k=0;k<curve.length;k+=2){
    pen.lineTo(curve[k],curve[k+1])
    if(k&&k%12===0)length+=Math.hypot(curve[k]-curve[k-12],curve[k+1]-curve[k-11])
   }
   stroke(light*Math.min(1,2.24/Math.max(1,length)),1.11)
  }
 }
 function rain(p){
  const down=target===13,sky=down?start:end
  const intensity=smooth(p/.29)*smooth((1-p)/.34)
  const white=Math.max(.009,1.34/r)
  for(let i=0;i<8;i++)for(const j of knots){
   const k=2*j,seed=.5+.5*sin(i*35+j*19)
   const alpha=intensity*(.42+.42*seed)
   const v=(down?p:1-p)-.21*seed
   const t=Math.max(0,Math.min(1,(v-.09)/.51))
   const h=(v-.6)/.24
   const X=sky[i][k],Y=sky[i][k+1]
   const depth=.13+.65*(.5+.5*cos(i*17+j))
   const x=X+.09*t*t,y=mix(Y,depth,t*t)
   if(h>0){
    const d=.016+.22*(1-(1-smooth(h))**2)
    ellipse(x,y,d,d*.21,alpha*(1-smooth(h)))
   }else{
    line(x,y,x-.008*t,y-.096*t,alpha*t,1.12)
    nib(x,y,white*(.72+.51*seed),alpha)
   }
  }
 }
 function draw(){
  buffer=null
  if(progress===1)return
  if(pending&&!leaving){
   pending=false
   if(direct&&!paired&&!folding)match()
  }
  opacity=1
  if(leaving){
   light=initialLight*(1-smooth(progress))
   arcLight=initialArc*(1-smooth(progress))
  }else if(shower){
   light=arcLight=0
   rain(progress)
  }else if(direct){
   arcLight=0
   join(progress)
  }else bridge(progress)
  outlines()
  crest()
 }
 return {begin,advance,capture,trace,draw,get active(){return progress<1},
  get paired(){return paired},get folding(){return folding},get taking(){return !!buffer},
  origin(){root=pen.getTransform()}}
}
