// Each constellation is a set of stars and paths through those stars.
// Coordinates are in hundredths of a drawing, with a separate clock for each visit.
window.moonLake=(()=>{
 const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
 const sq=x=>x*x
 let seed=47
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const atlas=[
  {points:[[6,62],[27,43],[49,53],[57,29],[82,23],[94,42],[62,75]],
   paths:[[0,1,2,3,4,5],[2,6]]},
  {points:[[9,35],[27,57],[49,26],[69,60],[93,41]],
   paths:[[0,1,2,3,4]]},
  {points:[[5,39],[24,46],[39,59],[63,54],[81,66],[94,39],[67,30]],
   paths:[[0,1,2,3,4,5,6,3]]}
 ]
 const stars=Array.from({length:85},()=>[rand()-.5,rand(),rand(),rand()*6])
 // These stars stay above the water throughout the first ascent.
 const highStars=stars.filter(([,y])=>y>.06&&y<.84)
 const seeds=Array.from({length:7},()=>[rand(),rand(),rand(),rand()*6])
 const ripples=Array.from({length:162},(_,i)=>({
  depth:(i+rand())/162,phase:rand()*6,speed:.39+rand()*.56,
  offset:rand()-.5,shine:rand(),side:rand()<.5?-1:1
 }))
 function alpha(a){pen.globalAlpha=opacity*Math.min(1,Math.max(0,a))}
 function star(x,y,r,shine,a){
  alpha(a)
  pen.beginPath();pen.arc(x,y,r,0,tau);pen.fill()
  if(shine<1)return
  alpha(a*ease((shine-1)/2))
  pen.save();pen.translate(x,y);pen.scale(shine*.76,shine)
  pen.beginPath();pen.moveTo(0,-1)
  for(let i=0;i<4;i++){
   pen.quadraticCurveTo(.055,-.055,1,0);pen.rotate(PI/2)
  }
  pen.fill();pen.restore()
 }
 function constellation(t,w,h,sky,side,figure,u,auto){
  const size=Math.min(w*.32,h*.284)
  const center=side*Math.min(w*.253,h*.358)
  const Y=sky*.573+size*.028*sin(t*.52)
  const group=auto*ease((u-1)/2.4)*ease((15-u)/2.6)
  if(!group)return
  const nodes=figure.points.map(([x,y],i)=>{
   const [a,b,c,p]=seeds[i]
   const k=ease((u-1.1-c*1.4)/2.95)*ease((15-u-b*1.1)/2.8)
   const X=center+(x-50)*size*.01
   const target=Y+(y-50)*size*.01
   const arc=sin(k*PI)
   return [X+(1-k)*(side*w*(a*.19-.09)+size*.1*sin(p+t*.3))+arc*size*.12*cos(p),
    target+(1-k)*((.24+.57*b)*sky-target)+arc*size*.09*sin(p),k]
  })
  pen.lineWidth=Math.max(.82,Math.min(1.45,h/880))
  for(const path of figure.paths){
   for(let j=1;j<path.length;j++){
    const [x,y,k]=nodes[path[j-1]],[X,Y,K]=nodes[path[j]]
    const f=(j-1)/(path.length-1)
    const draw=ease((u-4.65-2.45*f)/.66)
    const erase=ease((u-9.1-1.55*f)/.83)
    if(draw<=erase)continue
    alpha(auto*.53*k*K*ease((draw-erase)*4))
    pen.beginPath();pen.moveTo(x+(X-x)*erase,y+(Y-y)*erase)
    pen.lineTo(x+(X-x)*draw,y+(Y-y)*draw);pen.stroke()
   }
  }
  nodes.forEach(([x,y,k],i)=>{
   const p=seeds[i][3],pulse=sin(t*1.6+p)
   const s=(.78+.98*k+.55*seeds[i][0])*Math.max(.92,size/255)
   star(x,y,s,i===2?k*s*(2.6+.9*pulse):0,group*(.49+.38*k+.12*pulse))
  })
 }
 // Connect up to seven taps. A swipe still belongs to the transport.
 const trail=[]
 const waterline=()=>{
  const rest=height<=560?.338:width<=560?.365:.395
  return rest+(.545-rest)*ease(immersion)
 }
 let down
 document.addEventListener('pointerdown',e=>{
  down=null
  if(e.isPrimary&&e.button===0&&mainIndex()===12&&e.clientY<height*waterline()&&
     !e.target.closest('button,dialog,input')&&!document.querySelector('dialog[open]'))
   down=[e.pointerId,e.clientX,e.clientY]
 })
 document.addEventListener('pointerup',e=>{
  if(!down||e.pointerId!==down[0]||mainIndex()!==12)return
  const [,x,y]=down
  down=null
  if(Math.hypot(x-e.clientX,y-e.clientY)>10)return
  const time=clocks[12]
  if(trail.length===7||time-trail.at(-1)?.time>5)trail.length=0
  trail.push({x:x/width-.5,y:y/height,time})
  frame=-1
 })
 function drawTrail(t,w,h){
  if(!trail.length)return
  const age=t-trail.at(-1).time
  if(age<0||age>6){trail.length=0;return}
  const a=still?1:ease((6-age)/2)
  pen.lineWidth=1
  trail.forEach(({x,y,time},i)=>{
   const prev=trail[i-1]
   const f=still||!playing?1:ease((t-time)/.42)
   if(prev){
    alpha(a*.62);pen.beginPath();pen.moveTo(prev.x*w,prev.y*h)
    pen.lineTo((prev.x+(x-prev.x)*f)*w,(prev.y+(y-prev.y)*f)*h);pen.stroke()
   }
   star(x*w,y*h,2,4+6*(1-f),a)
  })
 }
 function crescent(x,y,R,t){
  // Intersect two offset circles. The inner arc changes phase very slowly.
  const offset=R*(.32+.044*sin(t*.19)),inner=R*.876
  const chord=(R*R-inner*inner+offset*offset)/(2*offset)
  const outerAngle=Math.acos(chord/R),innerAngle=Math.acos((chord-offset)/inner)
  pen.save();pen.translate(x,y);pen.rotate(-.695)
  pen.lineWidth=Math.max(1.06,R*.016)
  // Use a fixed number of segments so a changing phase never changes
  // the tessellation of the two fine arcs between consecutive frames.
  pen.beginPath()
  // The two arcs start at the same tip and meet at the other one.
  const draw=ease(entering/1.47)
  for(let i=0;i<=128;i++){
   const a=outerAngle+(tau-2*outerAngle)*draw*i/128
   pen.lineTo(R*cos(a),R*sin(a))
  }
  pen.moveTo(offset+inner*cos(innerAngle),inner*sin(innerAngle))
  for(let i=1;i<=128;i++){
   const a=innerAngle+(tau-2*innerAngle)*draw*i/128
   pen.lineTo(offset+inner*cos(a),inner*sin(a))
  }
  alpha(.9);pen.stroke()
  pen.restore()
 }
 return function lake(t){
  const elapsed=t
  if(identity!==12||t===0&&trail.length&&trail.at(-1).time>0)trail.length=0
  if(still)t=6.4
  const w=width,h=height,R=Math.min(h*.097,w*.128)*(1+.17*expansion),sky=h*waterline()
  const u=(t%14)*18/14,cycle=Math.floor(t/14),side=cycle%2?-1:1
  const tide=t%42
  const sink=ease((tide-37)/2.5)*ease((42-tide)/2.5)
  const rise=ease(t/3.9)
  const x=-side*Math.max(0,R*1.26-w*.082)*ease(u/5)*ease((17-u)/5)
  const y=sky-R*1.08-(Math.min(h*(.15+.023*expansion),R*1.94)-R*1.08)*rise+R*.037*sin(t*.37)+R*3.08*sink
  pen.setTransform(dpr,0,0,dpr,w*dpr/2,0)
  pen.strokeStyle=pen.fillStyle='#fff'
  function dash(x,y,len,thick,a){
   if(a<.004)return
   // A faint shoulder keeps subpixel strokes from shimmering across pixel rows.
   if(thick<2&&a>.035){
    alpha(a*.12);pen.fillRect(x-len*.5-.35,y-.65,len+.7,thick+1.3)
   }
   alpha(a*.88);pen.fillRect(x-len*.5,y,len,thick)
  }
  pen.save()
  pen.beginPath();pen.rect(-w/2,0,w,sky);pen.clip()
  weave.trace(0,8,(i,u)=>{
   const [a,b,s]=highStars[5*i+Math.min(4,Math.floor(5*u))]
   return [a*w*.88,((b+t*(.032+.046*s))%1)*sky]
  })
  for(const [a,b,s,p] of stars){
   const v=(b+t*(.032+.046*s))%1
   const X=a*w*.88,Y=v*sky
   const clear=ease((Math.hypot(X-x,Y-y)/R-.91)*4)
   const glint=.5+.5*sin(t*(.42+s*.29)+p)
   const strength=clear*ease(v*6)*ease((1-v)*5)*(.32+.61*s)*(.52+.48*glint)
   dash(X,Y,.85+s*.32,1+glint*(2+5*s),strength)
  }
  const auto=trail.length?(still||!playing?0:1-ease((elapsed-trail[0].time)/.56)*ease((6-elapsed+trail.at(-1).time)/1.65)):1
  if(auto>0)constellation(t,w,h,sky,side,atlas[cycle%atlas.length],u,auto)
  drawTrail(elapsed,w,h)
  crescent(x,y,R,t)
  pen.restore()
  const horizon=pen.createLinearGradient(-w*.39,0,w*.39,0)
  for(const [a,c] of [[0,'#0000'],[.5,'#ffffff66'],[1,'#0000']])horizon.addColorStop(a,c)
  pen.fillStyle=horizon;dash(0,sky,w*.78,.8,.86)
  pen.fillStyle='#fff'
  const age=t+1
  const swell=(t+16)%21-7
  const depth=h*(h<=560?.125+.232*ease(immersion):.18+.177*ease(immersion))
  pen.save();pen.translate(x-R*.22,0)
  for(const row of ripples){
   const {phase:p,offset:o,speed,shine,side}=row
   const a=t*speed+p,z=row.depth**1.58
   const wave=exp(-sq((swell-1.1-z*3.4)/.8))
   const wavelet=sin(a*1.6+z*15)
   const Y=sky+depth*z+z*(2+f0*3)*wavelet
   const light=(.46*exp(-7*z)+ease((age-.29-z*1.68-shine*.45)/1.39)*(1-.46*exp(-7*z)))*ease((1-z)*3.6)
   const span=R*(.52+1.35*z+sink*1.1)
   const X=span*(o*2+.28*sin(a)+.14*sin(21*z+t*.61)+wave*side*1.18)
   const spec=exp(-sq(X/(span*.61)))
   const glint=.5+.5*sin(a*1.8+2.2*sin(a*.56))
   const strength=(light+sink*.22)*(.1+.9*spec)*(.26+1.09*glint**2+shimmer*shine**3*.54)
   const len=R*(1+sink*1.7)*(.055+.49*z)*(.28+1.5*glint)
   const thick=(.87+z*1.27)*Math.max(.9,h/940)
   const split=.5+.46*sin(1.27*a)
   if(strength>.38){
    const halo=(strength-.38)*.14
    dash(X-len*.5,Y-thick*1.6,len*split+thick*3,thick*4.2,halo)
    dash(X-len*.5,Y-thick*4,len*split+thick*7,thick*9,halo*.36)
   }
   dash(X-len*.5,Y,len*split,thick,strength)
   dash(X+len*(.07+.38*split+wave*.6),Y,len*(1-split),thick,strength*.83)
   if(shine>.42){
    const u=.52+.48*ease((age-.36-shine-z)/2.2)
    const far=side*((1-u)*w*.51+u*(R+Math.abs(o)*w*.77)+R*.4*sin(a*.69))
    dash(far,Y,len*1.42,thick*.75,(.27+.73*ease(age))*ease((1-z)*4)*glint**2*(.18+.23*(1-u)))
   }
  }
  pen.restore()
 }
})()
