// Exercise exactly the worker DSP on stereo samples decoded from every
// shipped Focus file, with the same repair patches as the Web Audio path.
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm')
const {execFileSync}=require('node:child_process')
const render=require('../web/studio/layers.js')
const env={}
vm.runInNewContext(fs.readFileSync('web/studio/deep.js','utf8')+';this.mend=mendFocus',env)
const bank=JSON.parse(fs.readFileSync('web/studio/long/bank.js','utf8').split('=')[1])
const rate=48000
let drift=0,peak=0,worst=0,dry=0,mono=0
for (const [index,item] of bank.entries()) {
 const pcm=execFileSync('ffmpeg',['-v','error','-threads','1','-i','web/studio/long/'+item.file,'-ac','2','-ar','48000','-f','f32le','-'],{maxBuffer:32000000})
 const audio=new Float32Array(pcm.buffer,pcm.byteOffset,pcm.byteLength/4)
 const raw=[0,1].map(k=>Float32Array.from({length:audio.length/2},(_,i)=>audio[2*i+k]))
 env.mend({numberOfChannels:2,sampleRate:rate,getChannelData:k=>raw[k],length:raw[0].length},index,0,item.patches)
 const channels=raw.map(c=>c.slice(Math.ceil(rate*(item.phase+6.1*item.speed)),Math.floor(rate*(item.phase+49.9*item.speed))))
 const input={channels,rate,seed:273819,step:index+2,gain:item.gain}
 const out=render(input)
 if(index===0){
  assert.deepEqual(render(input,0),channels)
  assert.deepEqual(render(input),out)
  assert.equal(render({...input,gain:1000}),null)
 }
 if(!out){dry++;continue}
 let a=0,b=0,m=0,n=0
 for(let j=0;j<channels[0].length;j+=4800){
  let x=0,y=0
  for(let i=j;i<Math.min(j+4800,channels[0].length);i++){
   x+=channels[0][i]**2+channels[1][i]**2
   y+=out[0][i]**2+out[1][i]**2
   m+=(channels[0][i]+channels[1][i])**2
   n+=(out[0][i]+out[1][i])**2
   peak=Math.max(peak,Math.abs(out[0][i])*item.gain,Math.abs(out[1][i])*item.gain)
  }
  a+=x;b+=y
  worst=Math.max(worst,Math.abs(10*Math.log10(y/x)))
 }
 drift=Math.max(drift,Math.abs(10*Math.log10(b/a)))
 mono=Math.max(mono,Math.abs(10*Math.log10(n/m)))
 if(index%10===9) console.log(index+1,'checked')
}
console.log({dry,drift,mono,peak,worst})
assert(drift<=.22&&mono<=.3&&peak<.96&&worst<=.6&&dry<bank.length/3)
