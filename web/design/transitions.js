// A score lends eight contours to the next one. Sample in stage space so
// local transforms (including the lake's absolute coordinates) cancel out.
function createWeave({smooth,nib,ellipse}){
 const count=48, knots=[4,14,24,34,44]
 const mesh=()=>Array.from({length:8},()=>new Float32Array(2*(count+1)))
 const start=mesh(),end=mesh(),pose=mesh()
 const mix=(a,b,u)=>a+(b-a)*u
 const dust=id=>id===12||id===13
 let root,buffer,source,target,elapsed,duration,base,progress=1
 let paired=false,folding=false,intensity=0,particles=0,initialLight,initialDust,leaving=false
 function begin(from,to){
  if(still){progress=1;return}
  if(!horizonModes.includes(from)||!horizonModes.includes(to)){
   if(progress<1&&!leaving){
    leaving=true;elapsed=0;duration=.27;progress=0;initialLight=intensity
   }
   return
  }
  // Retarget the visible geometry, even if almost none of the destination
  // has appeared yet. There is only ever one live set of strokes.
  const resume=progress<1
  if(resume)pose.forEach((path,i)=>start[i].set(path))
  source=resume?null:from
  paired=!resume&&from+to===1
  folding=!resume&&((from===1&&to===6)||(from===6&&to===1))
  target=to
  base=weights.slice()
  initialLight=resume?intensity:0
  initialDust=resume?particles:+dust(from)
  duration=resume?1.03:(dust(to)||dust(from)?1.64:1.38)
  progress=elapsed=0
  leaving=false
 }
 function advance(dt){
  if(still)progress=1
  if(progress===1)return false
  progress=Math.min(1,(elapsed+=dt)/duration)
  if(leaving)return false
  const out=1-smooth(progress/.52),into=smooth((progress-.34)/.61)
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
 function draw(){
  buffer=null
  if(progress===1)return
  const p=progress
  if(leaving)intensity=initialLight*(1-smooth(p))
  else{
   intensity=mix(initialLight,1,smooth(p/.33))*(1-smooth((p-.6)/.4))
   particles=mix(initialDust,+dust(target),smooth((p-(dust(target)?.09:.59))/.29))
  }
  const shower=dust(source)&&dust(target)
  const white=Math.max(.011,1.48/r)
  opacity=1
  for(let i=0;i<8;i++){
   const a=start[i],b=end[i],line=pose[i]
   const side=i<4?-1:1
   const lag=folding?0:paired?Math.floor(i/2)*.038:(i%4)*.036
   const phase=smooth((p-.075-lag)/.709)
   const glow=intensity*(.79+.15*cos((paired?i>>1:i)*3.5))
   if(!leaving)for(let j=0;j<=count;j++){
    const k=2*j,u=j/count
    // Neighbouring half-rows of the lattice share a tangent at the join.
    const v=folding?(i%4+u)*.25:paired?(i%2+u)*.5:u
    const sweep=.096*(side<0?v:1-v)
    let q=smooth((p-.064-lag-sweep)/.63)
    // Let the line break into lights before they diverge. Never connect
    // unrelated stars with straight chords, even on a slow frame.
    if(dust(target))q=smooth((p-.38-lag-sweep)/.42)
    else if(initialDust===1)q=smooth((p-.012-lag-sweep)/.37)
    const arc=sin(PI*q)
    if(folding){
     // Hold the four folds on each strand together until the petal
     // stems separate. Both sides of a seam follow the same clock.
     const qFlower=target===6?q:1-q
     const tuck=1-(1-smooth((qFlower-.78)/.22))*cos(PI*u)**8
     const bow=side*arc*(.12+.21*sin(PI*u)**2)
     for(let axis=k;axis<=k+1;axis++){
      const flower=target===6?b[axis]:a[axis]
      const thread=target===6?a[axis]:b[axis]
      line[axis]=mix(thread,flower*tuck,qFlower)
     }
     line[k+1]+=bow
     continue
    }
    const lift=arc*(.083+.12*sin(PI*v))*side
    line[k]=mix(a[k],b[k],q)+lift*.44*cos(paired?i>>1:i)
    line[k+1]=mix(a[k+1],b[k+1],q)+lift
   }
   if(particles<1){
    // Keep the outermost lines quieter than the inner pair.
    const fade=paired?1-.28*(i<2||i>5):1
    pen.beginPath()
    for(let j=0;j<=count;j++)pen.lineTo(line[2*j],line[2*j+1])
    const alpha=glow*(1-particles)*fade
    stroke(alpha*.88,1.16)
    const t=phase*count,j=Math.min(count-1,Math.floor(t))
    const x=mix(line[j*2],line[j*2+2],t-j),y=mix(line[j*2+1],line[j*2+3],t-j)
    const shine=alpha*sin(PI*phase)
    if(shine>.01){
     pen.beginPath()
     for(let m=Math.max(0,j-5);m<=j;m++)pen.lineTo(line[2*m],line[2*m+1])
     pen.lineTo(x,y)
     stroke(shine*.54,1.47)
     nib(x,y,white*1.39,shine)
    }
   }
   if(!particles)continue
   for(const j of knots){
    const k=2*j
    const seed=.5+.5*sin(i*35+j*19)
    let x=line[k],y=line[k+1]
    const alpha=particles*glow*(.48+.52*seed)
    if(shower&&!leaving){
     // Every star keeps its own column until contact. Reverse gravity
     // for the return journey, tracing each ring back to its first drop.
     const down=target===13
     const v=(down?p:1-p)-.21*seed
     const t=Math.max(0,Math.min(1,(v-.09)/.51))
     const h=(v-.6)/.24
     const X=down?a[k]:b[k],Y=down?a[k+1]:b[k+1]
     const depth=.13+.65*(.5+.5*cos(i*17+j))
     x=line[k]=X+.16*t*t
     y=line[k+1]=mix(Y,depth,t*t)
     if(h>0){
      const d=.016+.22*(1-(1-smooth(h))**2)
      ellipse(x,y,d,d*.21,alpha*(1-smooth(h)))
      continue
     }
     stageInk.line(x,y,x-.014*t,y-.107*t,alpha*t,1.12)
    }
    nib(x,y,white*(.64+.49*seed),alpha)
   }
  }
 }
 return {begin,advance,capture,trace,draw,get active(){return progress<1},
  get paired(){return paired},get folding(){return folding},get taking(){return !!buffer},origin(){root=pen.getTransform()}}
}
