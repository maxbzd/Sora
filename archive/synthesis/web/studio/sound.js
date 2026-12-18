// Sona. The same DSP runs in AudioWorklet and in the offline renderer.
// All pitches are MIDI note numbers. No recordings or sample downloads.
const table = new Float32Array(8193)
for (let i=0;i<=8192;i++) table[i]=Math.sin(i*Math.PI/4096)
function sin(p) {
  const i=p|0
  return table[i]+(p-i)*(table[i+1]-table[i])
}
const hz = n => 440*Math.pow(2,(n-69)/12)
const clamp = x => Math.max(0,Math.min(1,x))
// Sustained voices keep common tones when the bass changes.
const harmony = [
 [38,50,57,61,64,66,69], // Dmaj9
 [35,47,54,57,62,64,66], // Bm11
 [31,47,54,57,59,62,66], // Gmaj9
 [33,45,52,59,62,64,69], // Asus
 [40,52,55,59,62,66,69], // Em9
 [30,45,52,57,61,64,69], // F#m7
 [31,50,55,59,62,64,69], // G6/9
 [38,50,54,59,61,64,66]
]
const journeys = [
 [0,0,1,1,2,2,3,3],[0,7,6,6,1,1,3,3],[1,1,2,2,0,0,3,5],
 [6,6,5,5,4,4,3,3],[7,7,6,2,1,1,0,0],[1,1,3,3,6,6,0,7]
]
// Five-note cells, with holes for the answering voice
const cells = [
 [[0,2],[3,4],[6,5],[10,3],[14,2]],
 [[0,4],[4,3],[7,1],[10,2],[13,4]],
 [[0,1],[2,2],[5,4],[9,3],[12,2]],
 [[0,3],[3,2],[6,1],[8,3],[14,4]],
 [[0,1],[3,3],[7,2],[10,4],[12,3]],
 [[0,4],[2,3],[6,2],[9,1],[13,3]]
]
const scenes=[
 {bpm:120,beat:1,touch:1,pad:.94,echo:.54,space:1.03},
 {bpm:116,beat:.92,touch:1,pad:.58,echo:.24,space:.40},
 {bpm:78,beat:0,touch:.50,pad:1.57,echo:.22,space:.75},
 {bpm:54,beat:0,touch:.20,pad:1.32,echo:.30,space:1.09}
]
class Memory {
  constructor(rate,time) { this.buf=new Float32Array(Math.ceil(rate*time));this.pos=0;this.lp=0 }
  read(offset) {
    const a=this.buf
    let p=this.pos-offset
    if(p<0) p+=a.length
    const i=p|0
    return a[i]+(p-i)*(a[i+1===a.length?0:i+1]-a[i])
  }
  put(x) {
    this.buf[this.pos]=x
    if(++this.pos===this.buf.length)this.pos=0
  }
}
// Eight diffusing delays. Householder feedback is energy preserving
// before frequency-dependent losses. Slow delay modulation softens tails.
class Room {
  constructor(sr) {
    this.sr=sr
    this.paths=[37.1,43.7,53.3,61.9,71.3,79.7,89.9,101.3].map((ms,i)=>{
      const a=new Memory(sr,.11)
      a.base=ms*sr*.001;a.phase=i*831;a.speed=(.11+i*.023)*8192/sr
      return a
    })
    this.damp=1-Math.exp(-2*Math.PI*2400/sr)
    this.l=0;this.r=0
  }
  tick(l,r) {
    const a=this.paths
    let sum=0
    for(let i=0;i<8;i++) {
      const d=a[i]
      d.phase+=d.speed
      if(d.phase>=8192)d.phase-=8192
      d.lp+=this.damp*(d.read(d.base+this.sr*.00048*sin(d.phase))-d.lp)
      sum+=d.lp
    }
    const mid=sum*.25
    for(let i=0;i<8;i++) {
      const d=a[i]
      d.put((i&1?r:l)*(i&2?-.29:.29)+.876*(d.lp-mid))
    }
    this.l=(a[0].lp+a[2].lp-a[4].lp-a[6].lp)*.5
    this.r=(a[1].lp+a[3].lp-a[5].lp-a[7].lp)*.5
  }
}
class Sona {
  constructor(sr,seed=732,mode=0) {
    this.sr=sr;this.seed=seed;this.mode=mode;this.bar=-1;this.step=0;this.until=0
    this.params={...scenes[mode]};this.mixer=[1,1,1,1,1];this.target=[1,1,1,1,1]
    this.noise=432189;this.hits=[];this.voices=[];this.room=new Room(sr);this.taps=[new Memory(sr,.388),new Memory(sr,.518)]
    this.buses=Array.from({length:10},()=>new Float32Array(256))
    this.chord=harmony[0];this.cell=seed===732?0:Math.floor(this.rand()*6);this.route=seed===732?0:Math.floor(this.rand()*6);this.next=false
    this.lo=[0,0];this.dc=[0,0];this.mix=[0,0]
    this.shift=[0,-2,3,-4,2,-5][this.rand()*6|0]
    this.phase=this.rand()*Math.PI
    this.activity=1;this.texture=1
    this.elapsed=0;this.remaining=Infinity;this.done=false
  }
  message(m) {
    if(m.mode!==undefined && m.mode!==this.mode) { this.mode=m.mode;this.next=true }
    if(m.mix) this.target=m.mix
    if(m.shuffle){this.next=true;this.seed=m.shuffle}
    if(m.time!==undefined){this.remaining=m.time>0?m.time*this.sr:Infinity;this.done=false}
  }
  rand(){
    let x=this.seed|0
    x^=x<<13;x^=x>>>17;x^=x<<5;this.seed=x
    return (x>>>0)/4294967296
  }
  // A partial uses a difference of exponentials and optional pitch fall.
  partial(f,g,attack,decay,pan,bus,drop=0,glide=.022,delay=0,phase=0) {
    if(g<.000025 || f>this.sr*.42)return
    const sr=this.sr
    this.voices.push({p:phase,inc:f*8192/sr,slide:drop*8192/sr,
      fall:Math.exp(-1/(sr*glide)),amp:g,dec:Math.exp(-1/(sr*decay)),
      att:1,rise:Math.exp(-1/(sr*attack)),wait:Math.floor(delay*sr),
      l:Math.sqrt(.5-.5*pan),r:Math.sqrt(.5+.5*pan),bus:bus*2})
  }
  key(note,g,pan,d=0,long=false) {
    const f=hz(note),a=.009+this.rand()*.014,t=(long?1.55:.59)*Math.pow(260/f,.38)
    this.partial(f,g,a,t,pan,1,f*.003,.05,d)
    this.partial(f*.9983,g*.27,a*3,t*1.34,-pan,1,0,.01,d+.008)
    this.partial(f*2.002,g*.215,a*.65,t*.52,pan,1,0,.1,d)
    this.partial(f*3.006,g*.079,a*.54,t*.29,pan,1,0,.1,d)
    this.partial(f*5.016,g*.028,.003,.073,pan,1,0,.1,d)
    this.partial(f*6.94,g*.017,.002,.028,pan,1,0,.1,d)
  }
  felt(n,g,pan,d=0) {
    const f=hz(n)
    this.partial(f,g,.026,.85,pan,1,0,.1,d)
    this.partial(2*f,g*.47,.055,.63,-pan,1,0,.1,d)
    this.partial(3.001*f,g*.32,.11,.37,pan,1,0,.1,d)
    this.partial(f*4.002,g*.16,.024,.34,pan,1,0,.1,d)
    this.partial(f*6.001,g*.06,.012,.2,-pan,1,0,.1,d)
  }
  cloud(n,g,i,slow) {
    const f=hz(n),t=slow?3.9:2.3,a=(this.bar===0?.23:.75)+this.rand()*.5
    for(let j=-1;j<=1;j++) {
      this.partial(f*(1+j*.0032),g*(j?.56:.78),a,t,j*.68,2,0,.1,0,this.rand()*8192)
    }
    this.partial(f*2.005,g*.41,a*1.4,t*.8,i%2?.42:-.42,2,0,.1,0,this.rand()*8192)
    this.partial(f*3.011,g*.118,a*1.4,t*.71,0,2)
  }
  rhythm(s,g) {
    // Sub, skin, hollow wooden overtones, then a barely audible brushed attack
    if(s%4===0) {
      const v=g*[1,.73,.91,.72][s>>2]
      this.partial(49,.122*v,.005,.112,0,0,47,.029)
      this.partial(98,.034*v,.002,.061,.06,0,41,.014)
      this.partial(196,.009*v,.002,.023,0,0,76,.008)
    }
    const swell=.5-.5*Math.cos((this.bar+s/16)*Math.PI/8)
    const active=.1+.87*swell
    const pattern=[.29,0,.88,.38,0,.46,1,.2,.48,0,.92,.39,0,.62,.91,.21]
    const v=g*pattern[s]*active*(.73+.39*this.rand())
    const d=(s%2?.012:0)+this.rand()*.006
    if(v>.008) {
      const f=hz([50,57,62,54,59,64,69,57][(s+this.offset)%8])*(s%4===2?.5:1)
      const pan=Math.sin(s*1.35)*.39
      this.partial(f,v*.087,.003,.071,pan,0,f*.58,.018,d)
      this.partial(2.62*f,v*.041,.0016,.033,pan,0,.21*f,.01,d)
      this.partial(4.18*f,v*.033,.0017,.026,pan,0,41,.01,d)
      this.partial(5.32*f,v*.012,.001,.016,pan,0,85,.008,d)
    }
    if(s%2===0) {
      const w=g*(s%4===2?1:.39)
      for(let k=0;k<7;k++)this.partial(3200+this.rand()*5000,.00122*w,.001,.013+this.rand()*.023,this.rand()-.5,0,170,.004,d+this.rand()*.006)
    }
    if(s%8===4) {
      this.partial(188,.017*g,.003,.06,0,0,85,.015)
      for(let k=0;k<9;k++)this.partial(760+this.rand()*1500,.0022*g,.002,.024,this.rand()-.5,0,318,.013,.009*this.rand())
    }
  }
  // Transient with two brief, differently tuned resonances. No continuous noise.
  brush(amp,pan,delay,bright,decay) {
    const sr=this.sr
    this.hits.push({amp,pan,wait:Math.floor(delay*sr),env:1,att:1,
      damp:Math.exp(-1/(decay*sr)),rise:Math.exp(-1/(.0017*sr)),
      hi:1-Math.exp(-bright*6.28/sr),lo:1-Math.exp(-bright*2.2/sr),a:0,b:0,c:0})
  }
  strikes(count) {
    const L=this.buses[0],R=this.buses[1]
    for(let j=this.hits.length-1;j>=0;j--){
      const h=this.hits[j]
      let i=h.wait
      if(i>=count){h.wait-=count;continue}
      h.wait=0
      for(;i<count;i++){
        let x=this.noise|0
        x^=x<<13;x^=x>>>17;x^=x<<5
        this.noise=x
        h.a+=h.hi*(x/2147483648-h.a)
        h.b+=h.hi*(h.a-h.b)
        h.c+=h.lo*(h.b-h.c)
        const v=h.amp*(h.b-h.c)*h.env*(1-h.att)
        L[i]+=v*(1-h.pan);R[i]+=v*(1+h.pan)
        h.env*=h.damp;h.att*=h.rise
      }
      if(h.env<.0001)this.hits.splice(j,1)
    }
  }
  strings(note,g,delay=0,short=false) {
    const f=hz(note)
    for(let k=1;k<=6;k++){
      const v=g*[0,1,.49,.37,.22,.13,.056][k]
      for(const pan of [-.94,.94]){
        const drift=pan*(.002+this.rand()*.006)
        this.partial(f*k*(1+drift),v,(short?.12:.46)+this.rand()*(short?.18:.61),(short?.56:1.97)+this.rand()*(short?.36:.86),pan,2,-f*k*drift*1.3,1.2,delay,this.rand()*8192)
      }
    }
  }
  focus(s,b,c) {
    const {beat,touch,pad}=this.params
    const section=(b+s/16)/16
    // Crossfade from half-time brushed percussion into a darker, closer pulse.
    const deep=clamp(.5-.93*Math.cos(section*1.43+this.phase))
    const drift=.5-.5*Math.cos(section*3.17+this.phase)
    const shimmer=clamp(.57+.65*Math.sin(section*2.74+this.phase+.17))
    const p=1-deep
    const breathe=.75+.25*Math.sin(section*5.3)
    if(s===0){
      const bass=hz(c[0])
      const v=.098*pad
      this.partial(bass,v,.11,1.27,0,4)
      this.partial(bass*2,v*.44,.12,1.42,.04,4)
      this.partial(bass*3,v*.13,.3,.65,-.21,4)
      if(b%2===0) {
        this.cloud(c[1],pad*.029,0,true)
        this.cloud(c[2],pad*.022,1,true)
        this.cloud(c[3],pad*.018,2,true)
        this.strings(c[4],pad*.011*breathe)
        this.strings(c[2]+12,pad*(.003+.014*shimmer),.28)
        if(b%4===0)this.strings(c[5],pad*.015*shimmer,1.25)
      }
    }
    if(s%4===0){
      const v=beat*(s%8===0?(s===0?1:.80):deep*.79)
      this.partial(48,.167*v,.004,.125,0,0,66,.021)
      this.partial(96,.051*v,.003,.068,0,0,81,.011)
      this.partial(142,.022*v,.005,.041,-.04,0,107,.014)
      this.brush(.095*v,0,0,720,.012)
    }
    if(s%8===4){
      const v=beat*(.44+.12*this.rand())*(.12+.88*p)
      this.brush(.31*v,-.09,.007,1420,.017)
      this.brush(.146*v,.32,.017,980,.021)
      this.brush(.076*v,.1,.012,2280,.011)
      this.partial(347,.078*v,.0017,.037,.05,0,80,.014,.009)
      this.partial(683,.049*v,.0024,.026,-.19,0,76,.018,.012)
      this.partial(1120,.032*v,.002,.019,.14,0,310,.012,.006)
    }
    // Ghost strokes cluster and disperse on a slower cycle.
    if(s%2===0 || this.rand()<drift*.87){
      const pan=Math.sin(b*.65+s*.4)*.59
      const v=(.05+.8*drift)*beat*this.texture*(.4+this.rand()*.6)
      const lag=this.rand()*.009+(s%2?.012:0)
      const f=[320,560,470,360,730,290,420,250][(s+this.offset)%8]
      this.brush(.079*v,pan,lag,1570,.014)
      this.partial(f,.039*v,.001,.026,pan,0,121,.009,lag)
      this.partial(f*2.28,.012*v,.001,.018,pan,0,170,.014,lag)
      if(this.rand()<.19)this.brush(.096*v,-pan,.067,1150,.023)
    }
    if(s===6||s===14||s===2||s===10){
      this.brush(beat*(.002+deep*.009),s<8?-.35:.35,.009,5100,.027)
      const f=hz(c[1])*(s===6?1.5:1)
      this.partial(f,.046*beat*deep,.006,.091,-.15,0,42,.015)
    }
    // Often the reply is just one note. Longer silent spaces occur between phrases.
    const phrase=(this.cell+Math.floor(b/4))%cells.length
    const pick=cells[phrase][b%4]
    const amount=touch*this.activity*(.54+.46*shimmer)*(1-deep*.28)
    if(s===pick[0] && (b%4!==3 || this.rand()<.35)){
      const n=c[pick[1]]
      this.key(n,.053*amount,-.45,.014,true)
      if(b%4===0)this.felt(c[1],.054*amount,.38,.03)
      if(b%4===1)this.key(c[4],.035*amount,.41,.39)
    }
    if((s===10&&b%4===0)||(s===2&&b%8===5)){
      const n=c[3]+12
      this.key(n,.033*amount,.53,0,true)
      this.key(c[2]+12,.029*amount,-.26,.258)
      if(b%8===4)this.key(c[4]+12,.019*amount,.25,.51)
    }
    if(b%4===2&&s===8){
      this.strings(c[5]+12,.013*shimmer*pad,0,true)
      this.strings(c[4]+12,.012*shimmer*pad,.35,true)
    }
    if(b%8===5&&s===0)this.strings(c[3]+12,.010*pad,.14,true)
    if(b%8===1 && s===0 || b%8===5 && s===8) {
      this.pluck(c[1],.078*amount,-.15,0)
      if(b%8===5)this.pluck(c[2],.064*amount,.58,.75)
    }
    if(b%4===3 && shimmer>.3 && s===0) {
      const notes=[[2,4,3,1,2,4],[3,4,2,1],[2,1,3,4,3],[2,3,4,2,3,1]][(this.cell+(b>>2))%4]
      for(let i=0;i<notes.length;i++)
        this.pluck(c[notes[i]]+12,.023*amount*(1-i*.09),.65-.22*i,i*.144)
    }
  }
  pluck(n,g,pan,d){
    const f=hz(n)
    for(let i=1;i<=9;i++){
      const level=[0,1,.38,.28,.084,.12,.075,.037,.027,.01][i]
      this.partial(f*i*(1+.000032*i*i),level*g,.005,.85/(1+.22*i*i),pan,1,.011*f*i,.018,d)
    }
    this.partial(f*1.003,.41*g,.044,.76,-pan,1,0,.1,d+.011)
  }
  score() {
    const s=this.step%16,slow=this.mode>=2
    const {beat,touch,pad}=this.params
    if(s===0){
      this.bar++
      if(this.bar%4===0)this.activity=.36+this.rand()*.72
      if(this.bar%8===0)this.texture=.62+this.rand()*.47
      if(this.next || (this.bar%16===0 && this.bar>0)){
        this.route=(this.route+1+Math.floor(this.rand()*5))%6
        this.cell=(this.cell+1+Math.floor(this.rand()*5))%6
        this.next=false
      }
      if(this.bar%4===0)this.offset=2*Math.floor(4*this.rand())
      this.chord=harmony[journeys[this.route][(this.bar>>(this.mode===3?2:1))%8]].map(n=>n+this.shift)
      const c=this.chord
      if(this.mode!==0){
        if(this.mode===3){
          if(this.bar%2===0){
            const f=hz(c[0]),v=.115*this.texture
            this.partial(f,v,.75,4.2,0,4)
            this.partial(f*2,v*.4,1.2,3.14,.22,4)
            for(let k=1;k<=4;k++)this.cloud(c[k],pad*.027,k,true)
            this.strings(c[4],.012*this.texture,.8)
          }
          if(this.rand()<.54)this.key(c[2+(this.rand()*3|0)],.034*this.activity,.32,.7,true)
        }else{
        if(slow && this.bar%2===0){this.strings(c[4],.021);this.strings(c[2]+12,.011,.84)}
        if(!slow||this.bar%2===0){
          for(let i=1;i<=4;i++)this.cloud(c[i],(i===1?.036:.023)*pad,i,slow)
        }
        const bass=hz(c[0]),v=slow?.095:.11
        this.partial(bass,v,slow?.37:.063,slow?2.76:1.17,0,4)
        this.partial(bass*2,v*.44,.092,slow?2.13:.81,.03,4)
        this.partial(bass*3,v*.112,.12,.67,-.08,4)
        if(!slow && this.bar%2===0){
          for(let k=1;k<=3;k++)this.felt(c[k],touch*[0,.053,.041,.031][k],(k-2)*.27,k*.014)
        }
      }
    }
    }
    if(this.mode===3){this.step++;return}
    const b=this.bar,c=this.chord
    if(this.mode===0){this.focus(s,b,c);this.step++;return}
    if(beat>.002)this.rhythm(s,beat*this.texture)
    if(!slow) {
      const id=(this.cell+(b%4===3?2:b%2)+(b%16>=8?1:0))%6
      for(const [step,i] of cells[id]) {
        if(step!==s || (s>0&&this.rand()<.32-.23*this.activity))continue
        const n=c[i]-(i>=4 && b%4===2?12:0)
        this.key(n,touch*(s===0?.087:.076)*(.82+this.rand()*.27),(i-3)*.132,this.rand()*.008)
      }
      if(s===8 && b%2===1) this.felt(c[2],.045*touch,-.31,.02)
      if(s===11&&b%4===0 || s===6&&b%8===5)this.key(c[5],.040*touch,.42,.014,true)
      // A high answer rises out of the tail, then leaves a full bar free.
      if(s===0 && b%4===0){
        const n=hz(c[3]+12)
        this.partial(n,.033*touch,.076,.92,-.22,1,-n*.007,.12)
        this.partial(n*1.5,.019*touch,.103,.71,.18,1)
        this.partial(n*2,.014*touch,.066,.48,-.32,1)
      }
      if(b%4===1 && s===10)this.key(c[2]+12,.042*touch,.31,.017,true)
      if(b%8===6 && s===11)this.key(c[0]+12,.052,.05)
    }else if((s===4||s===12) && this.rand()<.82*this.activity) {
      const n=c[2+Math.floor(this.rand()*4)]
      this.key(n,.052*touch,this.rand()-.5,.08,true)
      if(b%4===1)this.key(c[4],.032*touch,-.28,.52,true)
    }
    this.step++
  }
  block(outL,outR,start,count) {
    const sr=this.sr,dt=count/sr
    for(const k in this.params)this.params[k]+=(scenes[this.mode][k]-this.params[k])*(1-Math.exp(-dt/1.28))
    for(let i=0;i<5;i++)this.mixer[i]+=(this.target[i]-this.mixer[i])*(1-Math.exp(-dt/.075))
    const buses=this.buses
    for(let i=0;i<10;i++)buses[i].fill(0,0,count)
    this.strikes(count)
    for(let j=this.voices.length-1;j>=0;j--){
      const v=this.voices[j]
      let k=v.wait
      if(k>=count){v.wait-=count;continue}
      v.wait=0
      const l=buses[v.bus],r=buses[v.bus+1]
      let {p,amp,att,slide}=v
      for(;k<count;k++){
        const x=sin(p)*amp*(1-att)
        l[k]+=x*v.l;r[k]+=x*v.r
        p+=v.inc+slide
        if(p>=8192)p-=8192
        amp*=v.dec;att*=v.rise;slide*=v.fall
      }
      v.p=p;v.amp=amp;v.att=att;v.slide=slide
      if(amp<.000003){this.voices[j]=this.voices[this.voices.length-1];this.voices.pop()}
    }
    const a=this.mixer,room=this.room,taps=this.taps,lp=1-Math.exp(-15708/sr),hp=1-Math.exp(-113/sr)
    const wet=a[3]*this.params.space
    for(let i=0;i<count;i++) {
      for(let side=0;side<2;side++){
        const d=taps[side]
        d.lp+=lp*(d.buf[d.pos]-d.lp)
      }
      for(let side=0;side<2;side++){
        const drums=buses[side][i]*a[0],keys=buses[2+side][i]*a[1],bed=buses[4+side][i]*a[2]+buses[8+side][i]*a[4]
        const tap=taps[1-side].lp
        taps[side].put(keys+drums*.17+tap*.36)
        const echo=tap*this.params.echo*a[3]
        this.mix[side]=keys+bed+drums+echo
        buses[6+side][i]=keys+bed*.83+drums*.22+echo
      }
      room.tick(buses[6][i],buses[7][i])
      const fade=clamp(this.remaining/(sr*6))*clamp(this.elapsed/(sr*.24))
      for(let side=0;side<2;side++){
        const x=this.mix[side]+wet*(side===0?room.l:room.r)
        this.dc[side]+=hp*(x-this.dc[side])
        const v=(x-this.dc[side])*1.64
        const sample=v/Math.sqrt(1+v*v)
        if(side===0)outL[start+i]=sample*fade
        else outR[start+i]=sample*fade
      }
      this.elapsed++;this.remaining--
    }
    if(this.remaining<=0)this.done=true
  }
  render(l,r) {
    let i=0
    while(i<l.length) {
      if(this.until<=0){this.score();this.until+=this.sr*15/this.params.bpm}
      const n=Math.min(l.length-i,128,Math.ceil(this.until))
      this.block(l,r,i,n)
      this.until-=n;i+=n
    }
  }
}
if(typeof module!=='undefined')module.exports=Sona
if(typeof AudioWorkletProcessor!=='undefined'){
  registerProcessor('sona',class extends AudioWorkletProcessor {
    constructor(options){
      super()
      const {mode,seed}=options.processorOptions
      this.engine=new Sona(sampleRate,seed,mode)
      this.port.onmessage=e=>e.data.stop?this.stop=true:this.engine.message(e.data)
    }
    process(_,out) {
      if(this.stop)return false
      this.engine.render(out[0][0],out[0][1])
      if(this.engine.done){this.port.postMessage('done');return false}
      return true
    }
  })
}
