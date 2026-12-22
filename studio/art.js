// Project an evolving family of closed 3D curves. Frequencies drive separate motions.
const canvas=$('canvas'),pen=canvas.getContext('2d',{alpha:false}),space=$('#space')
const {sin,cos,PI,exp}=Math,tau=PI*2
let width,height,cx,cy,r,dpr,px=0,py=0,tx=0,ty=0,last=0,phase=0,frame=-1,f0=0,f1=0,f2=0
const freq=new Uint8Array(1024)
function size(){
 width=innerWidth;height=innerHeight
 const b=space.getBoundingClientRect()
 cx=b.left+b.width*.5;cy=b.top+b.height*.5
 r=Math.min(b.height*.442,width*.354)
 dpr=Math.min(devicePixelRatio,2)
 canvas.width=width*dpr;canvas.height=height*dpr
 pen.setTransform(dpr,0,0,dpr,cx*dpr,cy*dpr)
 frame=-1
}
onresize=size;size();new ResizeObserver(size).observe(space)
space.onpointermove=e=>{tx=(e.clientX-cx)/width;ty=(e.clientY-cy)/height}
space.onpointerleave=()=>{tx=ty=0}
const palette=[
 [[100,77,242],[188,149,255],[155,212,255],[255,212,249]],
 [[28,96,240],[90,177,255],[133,255,248],[225,252,255]],
 [[200,65,24],[255,145,86],[255,187,172],[255,236,175]],
 [[62,61,202],[105,105,236],[154,169,255],[216,221,255]],
 [[20,117,92],[60,211,167],[174,241,157],[240,255,214]]
]
const mixRGB=(a,b,f)=>a.map((v,i)=>Math.round(v+(b[i]-v)*f))
const color=(rgb,a)=>'rgba('+rgb+','+Math.min(1,Math.max(0,a))+')'
const stars=Array.from({length:680},()=>[Math.random()-.5,Math.random()-.5,Math.random(),Math.random()*tau])
const coords=Array.from({length:5},(_,i)=>+(i===0))
function glow(x,y,R,rgb,v){
 const g=pen.createRadialGradient(x,y,0,x,y,R)
 g.addColorStop(0,color(rgb,v));g.addColorStop(.32,color(rgb,v*.49));g.addColorStop(.7,color(rgb,v*.12));g.addColorStop(1,color(rgb,0))
 pen.fillStyle=g;pen.fillRect(x-R,y-R,2*R,2*R)
}
function dot(x,y,R,rgb,v){
 pen.fillStyle=color(rgb,v);pen.beginPath();pen.arc(x,y,R,0,tau);pen.fill()
}
let motif=0,identity=-1
function render(now){
 requestAnimationFrame(render)
 const id=mainIndex()
 if(id===identity&&frame===shape&&(still||now-last<(playing?29:46)))return
 const delta=Math.min(.095,(now-last)/1000);last=now;frame=shape
 identity=id
 const variation=id===0&&unit?.deep&&unit.part==='Движение'?2:[0,0,2,3,4,5,0,3,4,6,0,2,0,5,1,6,4,3,5,2,6,4,1,3,5,6,3,1,2,2,5,1,6][id]
 motif+=(variation-motif)*(still?1:1-exp(-delta*2.3))
 phase+=delta*(playing?.42:.19)*(1+.3*sin(motif*1.8))
 const t=phase,S=pen
 if(analysis&&playing)analysis.getByteFrequencyData(freq);else freq.fill(0)
 const band=(a,b)=>{let max=0;for(let i=a;i<b;i++)max=Math.max(max,freq[i]);return max/255}
 f0+=(band(1,7)-f0)*.22;f1+=(band(8,44)-f1)*.15;f2+=(band(45,310)-f2)*.12
 px+=(tx-px)*.048;py+=(ty-py)*.048
 for(let i=0;i<5;i++)coords[i]+=((shape===i?1:0)-coords[i])*(still?1:1-exp(-delta*2.6))
 const [focus,flow,calm,sleep,leaf]=coords
 const [indigo,lilac,sky,pearl]=palette[0].map((c,i)=>c.map((_,k)=>Math.round(coords.reduce((a,v,j)=>a+v*palette[j][i][k],0))))
 S.globalCompositeOperation='source-over';S.fillStyle='#080810';S.fillRect(-cx-1,-cy-1,width+2,height+2)
 S.globalCompositeOperation='lighter'
 glow(-r*.48,-r*.1,r*2.22,indigo,.14);glow(r*.55,0,r*1.89,lilac,.088)
 for(const [x,y,z,a] of stars){
  const X=x*width*1.08+px*30*z+sin(t*.22+a)*8,Y=y*height*1.3+py*30*z+cos(t*.28+a)*6
  const near=exp(-(X*X+Y*Y)/(r*r*3))
  const v=(.17+.48*near)*(.55+.35*cos(t+a))*z
  S.fillStyle=color(sky,v);S.fillRect(X,Y,.6+z*1.18,.6+z*1.18)
 }
 const R=r*(.91+.025*sin(.68*t)+f0*.066)
 // A distant orbit and glints at the crossing points.
 S.save();S.rotate(-.29+.12*sin(t*.41)+py*.42)
 for(let i=0;i<2;i++){
  const a=R*(1.46+i*.09),b=R*(.43+i*.49)
  S.beginPath();S.ellipse(0,0,a,b,0,0,tau)
  S.lineWidth=.65;S.strokeStyle=color(sky,.19-i*.09);S.stroke()
  for(let k=0;k<3;k++){
   const angle=2.6+i*1.4+k*tau/3+t*(i?-.17:.33)
   const x=a*cos(angle),y=b*sin(angle),w=k===0?2.5:1.4
   glow(x,y,9*w,sky,.24);dot(x,y,w,pearl,.93)
  }
 }
 S.restore()
 const rotX=.42+.23*sin(motif*1.5)+.2*sin(.69*t)+py*.69+flow*.67-.24*calm
 const rotZ=-.38+motif*.26+.2*sin(.42*t)+px*.52+calm*.6
 const sx=sin(rotX),cx0=cos(rotX),sz=sin(rotZ),cz=cos(rotZ)
 const N=width<600?100:146,K=width<600?164:204
 const lines=[]
 for(let j=0;j<=N;j++){
  const u=tau*j/N,alpha=u-.32*t,s=sin(u),c=cos(u)
  // Bend the ring around a travelling wave, then twist each rib in its own frame.
  const h=.24*focus*sin(3*u+t*.68+.4)+.44*flow*sin(2*u+t)+.1*calm*cos(5*alpha)+.24*leaf*sin(6*alpha)
  const B=.704+.066*sin(motif*.75)*sin(4*u+t*.66)+.064*focus*cos(3*u+t*.78)+.16*flow*cos(2*u+t)+.12*calm*sin(5*alpha)+.18*leaf*cos(6*alpha)
  const twist=motif*.66+.53*sin(2*u-t*.65)+u*1.5+t*.16+f1*.21
  const A=.304+.088*focus*cos(3*u+.5*t)+.12*flow+.089*calm+.05*leaf-.16*sleep+f1*.026
  const D=.174+.08*focus+.055*sin(3*u-t*.4)-.095*sleep-.08*leaf
  const a=cos(twist),b=sin(twist)
  lines.push({u,s,c,h,B,A,D,a,b})
 }
 // Surface filaments run all the way around the object. Half twists join paired strands.
 const scale=Math.min(1,r/190)
 for(let i=0;i<K;i++){
  const v=tau*i/K,cv=cos(v),sv=sin(v)
  const hot=.5+.5*sin(3*v-t*.32),clr=mixRGB(lilac,sky,.5+.5*sin(v+t*.44))
  const shine=.5+.5*sin(v*7+t*.4)
  S.beginPath()
  for(let j=0;j<=N;j++){
   const {u,s,c,h,B,A,D,a,b}=lines[j]
   const q=A*cv,p=D*sv
   const rad=B+q*a-p*b+.012*sin(5*u-v*3+t)
   const X=rad*c,Y=rad*s,Z=h+q*b+p*a
   const y=Y*cx0+Z*sx,z=Z*cx0-Y*sx
   const d=R/(1-z*.19)
   const xx=(X*cz-y*sz)*d,yy=(X*sz+y*cz)*d
   if(!j)S.moveTo(xx,yy);else S.lineTo(xx,yy)
   if((i*31+j*17)%43===0){
    const w=.5+shine*1.15
    S.fillStyle=color(pearl,.2+.3*shine+z*.22)
    S.fillRect(xx,yy,w,w)
   }
  }
  S.lineWidth=(.58+.35*shine)*scale
  S.strokeStyle=color(clr,(.09+.18*hot+.09*shine+f2*.08)*(204/K))
  S.stroke()
 }
 for(let i=0;i<280;i++){
  const [x,y,z,a]=stars[i]
  const u=a+t*(.24+.22*z),rho=R*(1.17+.74*x+.085*cos(3*u+t))
  const X=rho*cos(u),Y=rho*sin(u)*.84+R*y*.31
  const xx=X*cz-Y*sz,yy=X*sz+Y*cz
  const w=(.3+z*z*1.16)*scale
  if(z>.958)glow(xx,yy,w*6,lilac,.33)
  dot(xx,yy,w,pearl,(.36+.36*sin(t*1.5+a*2.5)+f2*.3)*z)
 }
 glow(0,0,R*.48,lilac,.17+f0*.078)
 const core=R*(.067+.14*sleep+.012*sin(t*1.6)+f0*.013)
 glow(0,0,core*3.1,lilac,.48)
 const g=S.createRadialGradient(-core*.32,-core*.45,0,0,0,core)
 g.addColorStop(0,'#ffffff');g.addColorStop(.57,color(pearl,.96));g.addColorStop(1,color(lilac,.66))
 S.fillStyle=g;S.beginPath();S.arc(0,0,core,0,tau);S.fill()
}
requestAnimationFrame(render)
