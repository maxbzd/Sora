// A bank of continuous filaments around a breathing, folded ring.
function instrument(canvas,read) {
  const g=canvas.getContext('2d')
  const tau=Math.PI*2,cos=Math.cos,sin=Math.sin
  const pref=matchMedia('(prefers-reduced-motion: reduce)')
  let last=0,clock=0,colour=0,pulse=0,tilt=0
  const dust=Array.from({length:1350},()=>[Math.random()*tau,Math.random(),Math.random(),Math.random()])
  const tint=[[255,113,45],[134,98,255],[61,217,194]]
  const meter=document.getElementById('meter')
  for(const h of [8,16,24,12,21,14,7]){
    const bar=document.createElement('b')
    bar.style.height=h+'px'
    meter.append(bar)
  }
  function frame(t) {
    requestAnimationFrame(frame)
    if(document.hidden)return
    const {mode,playing,level,phase}=read()
    if(t-last< (pref.matches?240:playing?32:64))return
    const dt=Math.min((t-last)*.001,.25);last=t
    clock+=dt*(playing?.33:.084)
    if(pref.matches)clock=0
    pulse+=(level-pulse)*.23
    tilt+=(phase-tilt)*.035
    colour+=(mode-colour)*Math.min(dt*3,1)
    for(let j=0;j<meter.children.length;j++)
      meter.children[j].style.transform='scaleY('+(playing&&!pref.matches?.37+level*1.14+.28*sin(t*.007+j*1.75):1)+')'
    const size=Math.round(canvas.clientHeight*Math.min(2,devicePixelRatio))
    if(!size)return
    if(canvas.width!==size)canvas.width=canvas.height=size
    const a=Math.floor(colour),b=Math.ceil(colour)
    const col=tint[a].map((v,i)=>v+(tint[b][i]-v)*(colour-a))
    const rgb=(v,alpha)=>'rgba('+col.map(x=>Math.round(x+(255-x)*v)).join(',')+','+alpha+')'
    g.setTransform(size,0,0,size,size/2,size/2)
    g.clearRect(-.5,-.5,1,1)
    g.globalCompositeOperation='lighter'
    const haze=g.createRadialGradient(0,0,.065,0,0,.49)
    haze.addColorStop(0,rgb(0,.008));haze.addColorStop(.52,rgb(0,.105));haze.addColorStop(1,rgb(0,0))
    g.fillStyle=haze;g.fillRect(-.5,-.5,1,1)
    const time=clock+tilt,fold=sin(time*.85),turn=time*.28-.7
    const count=192,N=280
    const scale=1+(pref.matches?0:pulse*.018)+.011*sin(time*1.4)
    g.scale(scale,scale)
    for(let j=0;j<count;j++){
      const u=j/count*tau,cu=cos(u),su=sin(u),twist=u+time*.36
      const width=.083+.012*sin(2*u+time*.7)
      const light=.5+.5*cos(3*u+time*.31)
      g.lineWidth=(.55+light*.44)/800
      g.strokeStyle=rgb(.015+light**4*.38,.095+light*.18)
      g.beginPath()
      for(let i=0;i<=N;i++){
        const theta=i*tau/N,w=theta+turn
        const h=2*w+.55*sin(3*w+time)-.22*fold
        const rad=.287+.031*cos(3*w+time*.48)+.019*sin(2*w-time*.43)+
          width*cos(twist+h)+.026*sin(3*w-2*u+time*.39)+.01*su*sin(6*w+u+fold)
        const x=rad*cos(theta)+.021*su+.028*cos(w+u+time*.4)
        const y=rad*sin(theta)*.95+.025*cu+.032*sin(2*w-u-time*.56)
        if(i===0)g.moveTo(x,y)
        else g.lineTo(x,y)
      }
      g.closePath();g.stroke()
    }
    for(const [angle,v,q,z] of dust){
      let th=angle+time*.056*q
      let r=.282+(v-.5)*.37+.021*sin(angle*3+time)
      const radius=(.18+.95*z*z)/770
      g.fillStyle=rgb(q*.7,q*q*.59*(1-Math.abs(v-.5)*1.8))
      g.beginPath();g.arc(cos(th)*r,sin(th)*r,radius,0,tau);g.fill()
    }
  }
  requestAnimationFrame(frame)
}
