const {Session,prepare,RATE}=require('../web/focus/engine.js')
const assert=require('node:assert/strict')
// Advance the transport between cue points without rendering over 300 hours.
for(let seed=1;seed<=200;seed++){
  const s=new Session(null,seed,['recording','session','pulse'][seed%3])
  s.join=function(k,from,duration){
    const v=this.voices[k]
    assert(!v.left && from>=6 && Math.max(from,v.pos/RATE)+duration<370)
    v.left=duration*RATE;v.next=from*RATE
  }
  for(let tick=0;tick<3000;tick++){
    const n=s.until
    for(const v of s.voices){
      v.pos+=n
      if(!v.left)assert(v.pos<370*RATE)
      if(v.left){
        v.left=Math.max(0,v.left-n);v.next+=n
        if(!v.left)v.pos=v.next
      }
    }
    if(seed%4===0 && tick%113===0)s.message({profile:['recording','session','pulse'][tick%3]})
    if(seed%5===0 && tick%79===0)s.message({shuffle:seed+tick})
    s.until=RATE*2;s.arrange();s.ticks++
  }
}
// Test reconstruction and timer with different left and right signals.
const ch=new Float32Array(RATE*370)
for(let i=0;i<12*RATE;i++)ch[i]=.02*Math.sin(i*.123)+.01*Math.sin(i*.0131)
const bank=prepare([ch,new Float32Array(ch.length)])
const session=new Session(bank,732,'recording')
session.message({time:9})
const l=new Float32Array(128),r=l.slice()
let err=0
for(let t=0;t<9*RATE;t+=128){
  session.render(l,r)
  if(t>RATE&&t<2*RATE){
    for(let j=0;j<128;j++)err=Math.max(err,Math.abs(l[j]-ch[t+6.45*RATE+j]*7.4),Math.abs(r[j]))
  }
}
assert(err<1e-6 && session.done)
console.log('200 schedules passed. Maximum reconstruction error:',err)
