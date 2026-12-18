// Pass interleaved stereo 48 kHz f32le on stdin, receive the same format on stdout.
const fs=require('node:fs')
const {Session,prepare,RATE}=require('../web/focus/engine.js')
const [name='session',secs='1500',seed='732']=process.argv.slice(2)
const raw=fs.readFileSync(0)
const samples=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4)
const frames=Number(secs)*RATE
const ch=[new Float32Array(samples.length/2),new Float32Array(samples.length/2)]
for(let i=0;i<samples.length;i++)ch[i&1][i>>1]=samples[i]
const s=new Session(prepare(ch),Number(seed),name);s.message({time:+secs})
const l=new Float32Array(4096),r=l.slice(),out=new Float32Array(8192)
let peak=0,delta=0,prev=0
for(let f=0;f<frames;f+=4096){
  s.render(l,r)
  const n=Math.min(4096,frames-f)
  for(let i=0;i<n;i++){
    peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
    delta=Math.max(delta,Math.abs(l[i]-prev));prev=l[i]
    out[2*i]=l[i];out[2*i+1]=r[i]
  }
  const bytes=Buffer.from(out.buffer,0,n*8)
  let sent=0
  while(sent<bytes.length)sent+=fs.writeSync(1,bytes,sent,bytes.length-sent)
}
console.error({peak,delta,changes:s.changes})
if(!(peak>0&&peak<.96&&s.done))throw Error('Invalid render')
