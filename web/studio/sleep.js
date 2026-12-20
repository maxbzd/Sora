'use strict'
// The session and each silent preview have an independent drawing context.
// Positions are in stage radii. All motions use seconds of playback.
function sleepIllustrations(pen,mini,ink){
 const {stroke,line,ring,point,path,clamp,smooth,rise,nib,loop,bell,
  fitScore,gleam,bass,air,noiseAt,mist,shade,silver,stereoBalance}=ink
 function spark(x,y,d,a){
  if(d<=0||a<=0)return
  pen.beginPath()
  pen.moveTo(x,y-d)
  for(let i=0;i<4;i++)pen.quadraticCurveTo(x,y,x+.75*d*cos(PI*i*.5),y+d*sin(PI*i*.5))
  shade('#fff',a)
 }
 // Subtle parallax without regenerating the sky on each frame.
 function dust(t,h,wide=1.83){
  for(let i=0;i<29;i++){
   const u=noiseAt(i+7)
   const v=loop(t/(13+8*u)+noiseAt(i+14))
   const x=wide*(2*u-1)+.039*sin(i+t*.39)
   const y=.9-v*1.95
   const a=h*bell(v)*smooth((Math.abs(x)+.42*Math.abs(y)-.61)/.46)
   if(i%5===2)spark(x,y,.023+.018*bell(v),a*.82)
   else point(x,y,.004+.003*noiseAt(i+4),a*.54)
  }
 }

 // Power Nap. A clipped daylight disc slips under the lid. Its rays are
 // replaced by a small moving constellation while the eye is at rest.
 function nap(t){
  fitScore(1.64)
  const phase=loop(t/18)
  const dream=smooth((phase-.063)/.31)*(1-smooth((phase-.705)/.279))
  const awake=1-dream
  const h=rise(0,1.24),light=rise(.31,1.24)
  const sway=.038*sin(t*.76)
  const base=u=>.411*cos(PI*.5*u)-.086+.032*sin(PI*u+t*.37)*cos(PI*.5*u)
  const upper=u=>base(u)-.899*cos(PI*.5*u)*awake
  const x=.19*sin(.32*t),y=-.107+.072*cos(t*.56)
  const sky=light*smooth((dream-.24)/.76)

  for(let i=0;i<3;i++){
   const side=i%2===0?-1:1
   const drift=loop(t/(15+i*2)+i*.314)
   const X=side*(1.48-drift*.67),Y=-.46-.14*i+.083*sin(t*.54+i)
   const alpha=h*bell(drift)*(.46+.36*dream)
   for(let j=0;j<3;j++){
    const w=.34-j*.083
    const u=X+.14*sin(i+j*1.8)
    line(u-w,Y+.069*j,u+w,Y+.069*j,alpha*(.67-.15*j),.94)
   }
  }
  // The lower arc stays in place even while the upper one is travelling.
  pen.save()
  pen.beginPath()
  for(let k=0;k<=96;k++){
   const u=k/48-1
   pen.lineTo(1.2*u,upper(u))
  }
  for(let k=96;k>=0;k--){
   const u=k/48-1
   pen.lineTo(1.2*u,base(u))
  }
  pen.closePath()
  pen.clip()
  const lit=light*awake
  mist(x,y,.82,.68,.37*lit)
  for(let k=0;k<32;k++){
   const a=k*tau/32+.045*sin(t*.61)
   const len=(k%4===0?.46:k%2===0?.392:.341)+.019*cos(k*.785+t)
   line(x+.27*cos(a),y+.27*sin(a),x+len*cos(a),y+len*sin(a),lit*(k%2?.36:.85),1.03)
  }
  const sun=pen.createRadialGradient(x,y,0,x,y,.222)
  sun.addColorStop(0,'#ffffff55');sun.addColorStop(.8,'#ffffff09');sun.addColorStop(1,'#ffffff55')
  pen.fillStyle=sun;point(x,y,.222,lit);pen.fillStyle='#fff'
  ring(x,y,.222,lit,1.3)
  ring(x,y,.124,.43*lit)
  nib(x,y,.031,lit)
  pen.restore()

  const starY=-.439+sway
  mist(0,starY,.57,.49,.28*sky)
  const nodes=[[-1.08,-.226],[-.78,-.4],[-.556,-.299],[0,starY],[.354,-.66],[.62,-.446],[1.024,-.55]]
  let previous
  for(let k=0;k<nodes.length;k++){
   const u=nodes[k][0]+.045*sin(t*.39+k*.81)
   const v=nodes[k][1]+.043*cos(t*.61+k)
   const a=sky*(.63+.36*cos(.74*t-k))
   if(previous)line(...previous,u,v,a*.41,.89)
   previous=[u,v]
   if(k===3){
    spark(u,v,.115+.032*sin(t*1.27),sky)
    gleam(u,v,.2,sky*(.43+.36*bass()))
   }else if(k===1||k===5)spark(u,v,.053,sky*.89)
   else point(u,v,.011,sky*.87)
  }
  dust(t,sky*.77,1.47)
  const lid=silver(-1.26,0,1.26,0,[[0,.13],[.17,.82],[.5,1],[.83,.82],[1,.13]])
  pen.strokeStyle=lid
  for(let k=1;k<=2;k++){
   path(v=>{
    const u=(2*v-1)*h
    return [1.2*u,upper(u)-k*(.042+.067*awake)*cos(u*PI/2)]
   },h*(.53-.18*k),.98,72)
  }
  path(v=>[1.2*(2*v-1)*h,base((2*v-1)*h)],.72*awake*h,1.17,80)
  path(v=>[1.2*(2*v-1)*h,upper((2*v-1)*h)],h,1.54,80)
  for(let j=-5;j<=5;j++){
   const u=j*.171,X=1.2*u,Y=upper(u)
   const d=(.17+.088*cos(u*PI*.5))*dream
   pen.beginPath();pen.moveTo(X,Y)
   pen.quadraticCurveTo(X+u*d*.38,Y+d*.72,X+u*d*.93,Y+d)
   stroke(sky,.98)
  }
  pen.strokeStyle='#fff'
  for(const s of [-1,1])point(1.2*s*h,-.086,.013,h*.76)
 }

 // Baby Sleep. The cloud carries the bear as one mass. The three pendants
 // have different natural periods and their pivots stay fixed to the cloud.
 function cradle(t){
  fitScore(1.56)
  const h=rise(0,1.34),a=rise(.23,1.21)
  const inhale=bell(loop(t/5.7))
  const sway=.096*sin(.53*t)
  dust(t*.89,h,1.66)
  pen.save()
  pen.translate(sway,.057*cos(t*.83)+.51*(1-h))
  pen.rotate(.036*sin(.53*t+.63))
  for(let j=-1;j<=1;j++){
   const x=j*.614
   const k=rise(.56+.113*(j+1),1.03)
   const span=j===0?.421:.26+.025*j
   const length=span*k
   const swing=.178*sin(t*Math.sqrt(1.08/span)+.8*j)-.16*sway
   const X=x+length*sin(swing),Y=.393+length*cos(swing)
   line(x,.358,X,Y,k*.56,.96)
   const pulse=.5+.5*sin(t*1.05+j*2)
   const d=(j===0?.097:.069)*k
   if(k>0){
    gleam(X,Y,.19*k,k*(.24+.48*pulse))
    spark(X,Y,d*(.9+.16*pulse),k*.94)
   }
  }
  function round(x,y,w,d,alpha,shine=0){
   pen.beginPath()
   pen.ellipse(x,y,w,d,0,0,tau)
   shade('#000',alpha)
   if(shine)shade(silver(x,y-d,x,y+d,[[0,.19],[.52,.013],[1,.11]]),shine*alpha)
   stroke(alpha,1.17)
  }
  // Head and ears move together, the paws stay anchored at the blanket.
  pen.save()
  pen.translate(-.066+.015*sin(.74*t),-.345-.033*inhale+.23*(1-a))
  pen.rotate(-.134+.038*cos(.68*t))
  for(const s of [-1,1]){
   round(s*.352,-.308,.163,.158,a*.93,1)
   ring(s*.352,-.308,.094,.69*a)
  }
  round(0,0,.484,.43,a,.66)
  for(const s of [-1,1]){
   const x=s*.225
   pen.beginPath();pen.moveTo(x-.08,-.036)
   pen.bezierCurveTo(x-.064,.041,x+.06,.041,x+.08,-.036)
   stroke(a,1.4)
  }
  round(0,.128,.156,.113,a*.61,.85)
  pen.beginPath()
  pen.moveTo(-.052,.076)
  pen.bezierCurveTo(-.052,.037,.052,.037,.052,.076)
  pen.bezierCurveTo(.046,.117,-.046,.117,-.052,.076)
  shade('#fff',a*.91)
  line(0,.107,0,.145,a*.88)
  for(const s of [-1,1]){
   pen.beginPath();pen.moveTo(0,.141);pen.quadraticCurveTo(.035*s,.178,.078*s,.146)
   stroke(.84*a)
  }
  pen.restore()
  // One contour for the cloud, with a thin illuminated upper edge.
  pen.beginPath();pen.moveTo(-.878,.399)
  pen.bezierCurveTo(-1.36,.397,-1.275,-.127,-.898,-.071)
  pen.bezierCurveTo(-.803,-.359,-.454,-.272,-.359,-.046)
  pen.bezierCurveTo(-.169,-.119,.03,.1,.211,-.01)
  pen.bezierCurveTo(.29,-.337,.787,-.434,.913,-.089)
  pen.bezierCurveTo(1.277,-.144,1.301,.391,.91,.39)
  pen.bezierCurveTo(.297,.38,-.31,.404,-.878,.399)
  pen.closePath()
  shade('#000',h)
  shade(silver(0,-.22,0,.41,[[0,.169],[.6,.017],[1,.103]]),h)
  pen.strokeStyle=silver(0,-.19,0,.4,[[0,.95],[.59,.56],[1,.81]])
  stroke(h,1.28)
  pen.strokeStyle='#fff'
  for(const s of [-1,1]){
   const x=.322*s-.025
   round(x,-.054,.126,.104,a,.83)
   for(const k of [-1,1])line(x+.033*k,-.001,x+.03*k,.041,a*.66,.92)
  }
  // Short streaks drift across the front, at a different speed from the sky.
  for(let j=0;j<7;j++){
   const v=loop(t/(18+j)+j*.326)
   const x=1.72*(v-.5),y=.157+.154*noiseAt(j+1)
   const d=.07+.095*noiseAt(j+5)
   line(x-d,y,x+d,y,h*bell(v)*.42,.93)
  }
  pen.restore()
 }

 // Binaural Beats. Project slices through two resonators. Each luminous
 // front traverses a sphere on its own clock. Their meeting lights the bridge.
 let pan=0
 function stereo(t,dt=0){
  fitScore(1.93)
  if(!t)pan=0
  if(!mini&&dt)pan+=(stereoBalance(t,23)-pan)*(1-exp(-dt*3))
  const left=t/5.44+.28,right=t/5.84+.35
  const together=.5+.5*cos(tau*(left-right))
  const distance=.947-.205*together+.036*cos(t*.84)
  const h=rise(.19,1.21)
  const beat=bell(loop((left+right)*.5))
  const tether=silver(-1.99,0,1.99,0,[[0,0],[.28,.78],[.5,.42],[.72,.78],[1,0]])
  pen.strokeStyle=tether
  line(-2.03*h,0,2.03*h,0,h*.38,.92)
  pen.strokeStyle='#fff'
  for(const side of [-1,1]){
   const angle=.575+.283*sin(.72*t+side*.67)
   const radius=.732+.053*sin(.88*t+side)+.085*side*pan
   const phase=side<0?left:right
   const amplitude=clamp(.61+side*pan*.91)
   const count=mini?12:18
   const a=rise(side<0?.03:.16,1.22)
   pen.save()
   pen.translate(side*(distance+.94*(1-a)),0)
   pen.rotate(side*.122*sin(.73*t))
   // Axial coordinate -1 is the far pole, +1 the pole facing the centre.
   function slice(u,v){
    const w=Math.sqrt(Math.max(0,1-u*u))
    const q=w*cos(v)
    return [-side*radius*(u*cos(angle)+q*sin(angle)),radius*w*sin(v)]
   }
   const mark=-1+2*loop(phase)
   const start=side*radius
   pen.strokeStyle=silver(start,0,-start,0,[[0,.21],[.21,.77],[.58,.41],[1,.86]])
   ring(0,0,radius,a*.69,.89)
   for(let j=0;j<count;j++){
    const u=2*(j+.5)/count-1
    const strength=exp(-15*(u-mark)**2)*bell(loop(phase))
    const level=rise((count-j)*.51/count,1.22)*a
    const warm=.3+.34*strength+.21*amplitude
    path(v=>slice(u,PI*(.5+v)),level*warm,1,44)
    path(v=>slice(u,PI*(v-.5)),level*warm*.38,.89,44)
   }
   pen.strokeStyle='#fff'
   const power=a*bell(loop(phase))*(.7+.3*amplitude)
   path(v=>slice(mark,v*tau),power,1.51,92)
   const glint=slice(mark,tau*phase+.61)
   nib(...glint,.017,power)
   gleam(...glint,.168,power*.59)
   gleam(0,0,.318,a*(.28+.44*amplitude))
   ring(0,0,.069+.034*amplitude,a*.61)
   nib(0,0,.019+.012*amplitude,a)
   pen.restore()
  }
  const meeting=.21*pan
  for(const s of [-1,1]){
   const at=u=>{
    const f=sin(PI*u)**2
    const amp=.082+.092*(1-together)+.049*beat
    return [(u*2-1)*distance+f*meeting,s*amp*f*sin(u*PI*3-(s<0?left:right)*tau)]
   }
   path(at,h*(.61+.24*together),1.05,68)
  }
  gleam(meeting,0,.241,h*together*(.47+.46*beat))
  nib(meeting,0,.013+.006*together,h)
 }

 // Wake Up. The first light comes quickly. The sun keeps gaining height
 // over the chosen duration even when the short recording loops.
 let dawnDuration=0
 function morning(t){
  if(!mini&&mainIndex()===31)dawnDuration=timed()?record.minutes*60:0
  const progress=dawnDuration?smooth(t/dawnDuration):0
  const h=rise(0,1.31),day=rise(.26,1.36)
  const span=mini?2.74:Math.min(2.86,width*.485/r)
  const first=1-exp(-t/8)
  const R=.487,X=-.125+.216*progress,Y=.106-.396*first-.234*progress+.33*(1-day)
  const dawn=.36+.37*first+.22*progress
  // Scattered light is confined to the sky. The disk passes behind the hills.
  function ridge(x,j){
   const phase=j*1.84
   const speed=.131+.046*j
   return .081+.207*j+.085*cos(2.67*x+phase-t*speed)
    +.043*sin(5.13*x+.8*phase+t*speed)+.018*cos(7.38*x+t*.28+j)
  }
  const vignette=silver(-span,0,span,0,[[0,0],[.19,.53],[.45,.99],[.61,.91],[.84,.48],[1,0]])
  pen.save()
  pen.beginPath();pen.moveTo(-span,-1.61);pen.lineTo(span,-1.61)
  for(let i=100;i>=0;i--){
   const x=span*(i/50-1)
   pen.lineTo(x,ridge(x,0))
  }
  pen.closePath();pen.clip()
  mist(X,Y,1.48,1.01,day*(.23+.18*dawn))
  mist(X,Y,R*1.48,R*1.47,day*(.39+.14*bass()))
  for(let k=-23;k<=23;k++){
   const a=k*PI/36
   const swell=.5+.5*cos(t*.85+k*.32)
   const flare=.35+.65*swell
   const fade=1-smooth((Math.abs(k)-16)/8)
   const d=R+.054+.02*swell
   const reach=(k%3===0?(mini?.29:.381):.172)*flare
   const length=reach*(.84+.16*air())*(1-.34*progress)
   const ray=v=>[X+sin(a)*(d+length*v),Y-cos(a)*(d+length*v)]
   const power=day*fade*(.24+.68*swell)
   line(...ray(0),...ray(1),power,k%3===0?1.14:.87)
   if(k%6===0)point(...ray(1.22),.009,power*.78)
  }
  pen.beginPath();pen.arc(X,Y,R,0,tau)
  const disk=silver(0,Y-R,0,Y+R,[[0,.052],[.49,.19],[.84,.46],[1,.64]])
  shade(disk,day)
  stroke(.96*day,1.46)
  ring(X,Y,R-.027,.37*day,.88)
  // A flock of swifts glides through the frame. Each wing has a shorter
  // downstroke, a longer glide and a phase delay from the leading bird.
  for(let j=0;j<4;j++){
   const age=loop((t+4.8-.91*j)/26)
   const x=(age*2-1)*span*1.32
   const y=-.574-.148*cos(age*PI*2)+.169*sin(5*age+j*1.24)+.052*j
   const wing=.055+.027*cos(j*2)
   const cycle=t*2.87+.83*j
   const f=.5+.64*sin(cycle)*bell(loop(t/4.6+.036*j))
   const edge=smooth((span-Math.abs(x)-wing)/.39)
   const a=day*edge*bell(age)**.76*(1-.092*j)
   pen.save()
   pen.translate(x,y);pen.rotate(.23*sin(t*.55+j))
   for(const s of [-1,1]){
    pen.beginPath();pen.moveTo(0,0)
    pen.quadraticCurveTo(s*wing*.48,-wing*(f+.31),s*wing,-wing*f)
    stroke(a,1.32)
   }
   pen.restore()
  }
  pen.restore()
  for(let j=0;j<4;j++){
   const arrival=rise(j*.134,1.22)
   const arc=(u,k)=>{
    const x=(2*u-1)*span*arrival
    const e=.029*k*(1+.36*cos(2.18*x+j-t*.41))
    return [x,ridge(x,j)+e+.25*(1-arrival)]
   }
   pen.beginPath()
   for(let i=0;i<=110;i++)pen.lineTo(...arc(i/110,0))
   pen.lineTo(span*arrival,1.1);pen.lineTo(-span*arrival,1.1)
   pen.closePath();shade('#000',arrival)
   pen.strokeStyle=vignette
   for(let k=0;k<=5;k++){
    const alpha=k===0?.92:.45*exp(-.38*k)
    path(u=>arc(u,k),arrival*alpha*(1-j*.13),k===0?1.26:.84,112)
   }
   pen.strokeStyle='#fff'
  }
  mist(X,ridge(X,0),.89,.106,h*(.57-.36*first))
 }

 // Awakening the Senses. A corolla unfurls in two successive whorls.
 // Integrate each petal along a curved spine of fixed length. Opening the
 // base straightens the tip and changes the light on its turned edge.
 function senses(t){
  fitScore(1.43)
  const phase=t*tau/14.8
  const h=rise(.05,1.37)
  const tilt=.255+.108*sin(phase*.51)
  const slant=sin(tilt),cosine=cos(tilt)
  const turn=.132*sin(t*.33)+.054*sin(t*.67)
  const glow=bass()
  const project=(x,y,z)=>{
   const k=1/(1-.13*(z*cosine+y*slant))
   return [x*k,(y*cosine-z*slant)*k+.061]
  }
  const light=rise(.41,1.27)
  for(let layer=0;layer<2;layer++){
   const n=layer?7:11
   // Back petals precede the near ones. The order is independent of the
   // small swaying motion, so an overlap never swaps abruptly.
   for(let j=0;j<n;j++){
    const k=j%2?-(j+1)/2:j/2
    const angle=tau*(k+.27*layer)/n-PI/2
    const f=phase-.81*layer
    const a=rise(.34*layer+j*.049,1.11)
    if(!a)continue
    const wave=.5+.5*sin(f-.98*cos(angle-.27*t)+.29*sin(angle*3))
    const openness=smooth(wave)
    const length=(layer?.71:1.056)*a
    const base=.34+.635*openness
    const curl=.405+.95*openness
    const sheen=.57+.37*cos(angle+.57*t)
    const axis=angle+turn+.14*openness+.072*sin(angle*3+.64*t)
    const c=cos(axis),s=sin(axis)
    function petal(u,v=0){
     const bend=base+curl*u
     const r=.058+length*(cos(base)-cos(bend))/curl
     const width=length*(.146+.105*u)*sin(PI*u)**.86
     const side=v*width+.098*length*u*u*(.82-openness*1.82)
     const z=length*(sin(bend)-sin(base))/curl+width*(.57*v*v+.33*v)+.132*layer
     return project(r*c-side*s,r*s+side*c,z)
    }
    const origin=petal(.08),tip=petal(1)
    pen.beginPath()
    for(let m=0;m<=32;m++)pen.lineTo(...petal(m/32,-1))
    for(let m=32;m>=0;m--)pen.lineTo(...petal(m/32,1))
    pen.closePath()
    const silk=silver(...origin,...tip,[[0,.023],[.57,.029],[1,.075+sheen*.121]])
    shade('#000',a*.34);shade(silk,a)
    const ink=silver(...origin,...tip,[[0,.17],[.48,.37],[1,.89]])
    pen.strokeStyle=ink
    path(u=>petal(u,-1),a*(.72+.27*sheen),1.21,38)
    path(u=>petal(u,1),a*(.49+.33*sheen),1,38)
    for(let i=1;i<=3;i++)path(u=>petal(u,i*.18),a*(.34-.081*i),.84,30)
    pen.strokeStyle='#fff'
    // A bead travels along a vein and leaves the tip at its tangent.
    const v=loop(t/(7.1+.26*layer)+noiseAt(k+3)+layer*.62)
    const along=clamp(v/.68),released=(v-.68)/.32
    const [x,y]=petal(along)
    const [qx,qy]=petal(Math.max(0,along-.03))
    const reach=Math.max(0,released)*12
    const alpha=light*bell(v)**.76*(.47+.51*sheen)
    const X=x+reach*(x-qx),Y=y+reach*(y-qy)
    path(u=>petal(along*(1-u*.25)),alpha*(1-smooth(released)),1.14,14)
    nib(X,Y,.014,alpha)
   }
  }
  // Short stamens catch accents near the centre between successive waves.
  const core=project(0,0,.38)
  gleam(...core,.31,h*(.42+.34*glow))
  for(let j=0;j<17;j++){
   const a=tau*j/17+turn,d=.144+.079*sin(.59*t+j*1.98)
   const stem=u=>project(d*u*cos(a),d*u*sin(a),.27+.32*bell(.5*u))
   const v=rise(.51+.032*j,.83)
   path(u=>stem(u*v),v*.57,.84,15)
   point(...stem(v),.011+.006*noiseAt(j+1),v*(.67+.25*air()))
  }
  nib(...core,.025,light)
 }

 return {29:nap,22:cradle,23:stereo,31:morning,20:senses}
}
