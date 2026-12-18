// The sample clock of the uploaded stereo recording is fixed at 48 kHz.
// Positions are always in that clock, never derived from a UI interval.
const RATE=48000, LEAD=6.45, END=370
const bounded=x=>Math.min(1,Math.max(0,x))
const ease=x=>x*x*(3-2*x)

// Symmetric filtering. Keep two low-pass signals at quarter rate and the
// untouched recording. Subtraction reconstructs complementary bands.
function smooth(a,sr,freq){
  const k=Math.tan(Math.PI*freq/sr)
  const n=1/(1+Math.SQRT2*k+k*k)
  const b=k*k*n, p=2*(k*k-1)*n, q=(1-Math.SQRT2*k+k*k)*n
  for(const dir of [1,-1]){
    let x1=0,x2=0,y1=0,y2=0
    for(let i=dir>0?0:a.length-1;i>=0&&i<a.length;i+=dir){
      const x=a[i],y=b*(x+2*x1+x2)-p*y1-q*y2
      a[i]=y;x2=x1;x1=x;y2=y1;y1=y
    }
  }
  return a
}
function prepare(full){
  if(full.length!==2 || full.some(a=>a.length<RATE*END))throw Error('Нужна полная запись Focus')
  const body=full.map(a=>{
    const sub=new Float32Array(Math.floor(a.length/4))
    for(let j=1;j<sub.length-1;j++){
      const i=j*4
      sub[j]=(a[i-3]+a[i+3]+3*(a[i-2]+a[i+2])+6*(a[i-1]+a[i+1])+8*a[i])/28
    }
    return smooth(sub,RATE/4,605)
  })
  return [body.map(a=>smooth(a.slice(),RATE/4,142)),body,full]
}
function at(a,i){
  const k=i>>>2
  return a[k]+(a[k+1]-a[k])*((i&3)*.25)
}
function sample(bank,band,ch,i){
  if(band===0)return at(bank[0][ch],i)
  if(band===1)return at(bank[1][ch],i)-at(bank[0][ch],i)
  return bank[2][ch][i]-at(bank[1][ch],i)
}
function voice(from){
  return {pos:Math.round(from*RATE),next:0,duration:0,left:0,correlation:0}
}
class Session {
  constructor(bank,seed=732,profile='session'){
    this.bank=bank
    this.seed=seed||732
    this.voices=[0,1,2].map(()=>voice(profile==='pulse'?224:LEAD))
    this.profile=profile
    this.zone=profile==='pulse'?1:0
    this.mix=[1,1,1];this.goal=[1,1,1]
    this.age=0;this.remaining=Infinity;this.done=false
    this.until=Math.round(RATE*(profile==='pulse'?2:8-LEAD))
    this.ticks=profile==='pulse'?-7:-9
    this.plan=0
    this.switchAt=Infinity
    this.pending=null
    this.changes=0
    this.shuffle=false
  }
  rand(){
    let x=this.seed|0
    x^=x<<13;x^=x>>>17;x^=x<<5;this.seed=x
    return (x>>>0)/4294967296
  }
  pick(a){return a[Math.floor(this.rand()*a.length)]}
  message(m){
    if(m.mix)this.goal=m.mix
    if(m.time!==undefined)this.remaining=m.time>0?Math.round(RATE*m.time):Infinity
    if(m.profile)this.pending=m.profile
    if(m.shuffle){this.seed=m.shuffle;this.shuffle=true}
  }
  // Estimate correlation over the overlap. Fully coherent beats use a
  // constant-sum crossfade. Unrelated textures approach constant power.
  join(k,from,duration){
    const v=this.voices[k]
    const dest=Math.round(from*RATE)
    if(dest===v.pos)return
    const len=Math.round(duration*RATE)
    if(dest<0||Math.max(dest,v.pos)+len>=this.bank[2][0].length)throw Error('Transition outside recording')
    let a=0,b=0,c=0
    for(let j=0;j<len;j+=241){
      const ch=j%2,x=sample(this.bank,k,ch,v.pos+j),y=sample(this.bank,k,ch,dest+j)
      a+=x*x;b+=y*y;c+=x*y
    }
    v.correlation=bounded(c/Math.sqrt(a*b+1e-28))
    v.next=dest;v.duration=v.left=len
    this.changes++
  }
  all(from,duration){
    for(let k=0;k<3;k++)this.join(k,from,duration)
  }
  // Switching between the two textures follows the original recorded
  // transition whenever possible. Jump distances preserve beat phase.
  arrange(){
    const pos=this.voices.map(v=>v.pos/RATE)
    const t=this.ticks
    // Never interrupt an overlap. Reserve headroom for late user commands.
    const busy=this.voices.some(v=>v.left>0)
    if(busy && (this.pending || this.shuffle))return
    if(this.pending){
      this.profile=this.pending;this.pending=null
      this.zone=this.profile==='pulse'?1:0
      this.all(this.zone?224:this.profile==='recording'?6:10,1.8)
      this.plan=0;this.switchAt=Infinity;this.ticks=0;this.shuffle=false
      if(this.profile==='recording')this.until=4*RATE
      return
    }
    if(this.profile==='recording'){
      if(this.shuffle || pos[0]>=368){
        this.all(6,1.86)
        this.until=4*RATE
      }
      this.shuffle=false
      return
    }
    if(this.shuffle){
      this.all(this.zone?this.pick([224,248,272,304]):this.pick([18,54,90,126]),1.8)
      this.shuffle=false;this.plan=0;this.switchAt=Infinity;this.ticks=0
      return
    }
    if(t<0)return
    if(!this.plan) {
      this.plan=t+(this.zone?this.pick([96,116,128]):this.pick([52,64,70]))
    }
    if(busy && t>=this.plan && this.profile==='session')return
    if(!this.zone && t>=this.plan){
      // Let the unbroken source carry the change of pulse at about 3:18.
      this.all(162,5)
      this.switchAt=t+28;this.zone=1;this.plan=0
      return
    }
    if(this.zone && this.profile==='session' && t>=this.plan){
      this.all(42,9)
      this.switchAt=t+9;this.zone=0;this.plan=0
      return
    }
    if(t<this.switchAt && Number.isFinite(this.switchAt))return
    if(this.zone && t>=this.plan)this.plan=0
    for(let k=0;k<3;k++){
      const v=this.voices[k]
      if(v.left)continue
      const lo=this.zone?220:14, hi=this.zone?350:184
      const mandatory=pos[k]>=hi
      const period=this.zone?[16,8,8][k]:[36,36,16][k]
      if(!mandatory && ((this.profile==='session' && this.plan-t<3) || t%[23,17,11][k]!==[14,8,0][k] || this.rand()<.18))continue
      const choices=[]
      for(let n=-10;n<=10;n++){
        const x=pos[k]+period*n
        if(n && x>=lo && x<=hi-28 && Math.abs(period*n)>=24)choices.push(x)
      }
      if(choices.length)this.join(k,this.pick(choices),[3.5,4.5,3][k])
    }
  }
  render(left,right){
    let p=0
    while(p<left.length){
      if(this.until===0){
        this.until=RATE*2;this.arrange();this.ticks++
      }
      let n=Math.min(128,this.until,left.length-p)
      for(let k=0;k<3;k++)if(this.voices[k].left)n=Math.min(n,this.voices[k].left)
      left.fill(0,p,p+n);right.fill(0,p,p+n)
      for(let k=0;k<3;k++){
        const v=this.voices[k],fade=v.left>0
        const gain=this.mix[k],step=(this.goal[k]-gain)*(1-Math.exp(-n/(RATE*.07)))/n
        for(let i=0;i<n;i++){
          let a=1,b=0
          if(fade){
            const u=ease(1-(v.left-i)/v.duration)
            const norm=1/Math.sqrt(1-2*(1-v.correlation)*u*(1-u))
            a=(1-u)*norm;b=u*norm
          }
          const g=gain+i*step
          left[p+i]+=g*(a*sample(this.bank,k,0,v.pos+i)+(fade?b*sample(this.bank,k,0,v.next+i):0))
          right[p+i]+=g*(a*sample(this.bank,k,1,v.pos+i)+(fade?b*sample(this.bank,k,1,v.next+i):0))
        }
        this.mix[k]+=step*n
        v.pos+=n
        if(fade){v.next+=n;v.left-=n;if(!v.left)v.pos=v.next}
      }
      for(let i=p;i<p+n;i++){
        const f=5.37*bounded(this.age/(RATE*.22))*bounded(this.remaining/(6*RATE))
        left[i]=Math.max(-.96,Math.min(.96,left[i]*f))
        right[i]=Math.max(-.96,Math.min(.96,right[i]*f))
        this.age++;this.remaining--
      }
      this.until-=n;p+=n
    }
    if(this.remaining<=0)this.done=true
  }
}
if(typeof module!=='undefined')module.exports={Session,prepare,RATE}
if(typeof AudioWorkletProcessor!=='undefined'){
  registerProcessor('focus',class extends AudioWorkletProcessor {
    constructor(){
      super()
      this.port.onmessage=({data})=>{
        if(data.stop)this.session=null
        if(data.bank)this.bank=data.bank
        if(data.start){this.delay=Math.round((data.delay||0)*RATE);this.session=new Session(this.bank,data.seed,data.profile)}
        if(this.session)this.session.message(data.start?{time:data.time,mix:data.mix}:data)
      }
    }
    process(_,outputs){
      if(this.session){
        if(this.delay>0){this.delay-=outputs[0][0].length;return true}
        this.session.render(outputs[0][0],outputs[0][1])
        if(this.session.done){this.session=null;this.port.postMessage('done')}
      }
      return true
    }
  })
}else if(typeof self!=='undefined' && typeof document==='undefined'){
  self.onmessage=({data})=>{
    const bank=prepare(data)
    self.postMessage(bank,bank.flat().map(a=>a.buffer))
  }
}
