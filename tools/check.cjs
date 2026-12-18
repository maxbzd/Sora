const Sona = require('../web/sound.js')
const assert = require('node:assert/strict')
function test(sr,mode){
  const synth = new Sona(sr,732,mode)
  const l=new Float32Array(128), r=l.slice()
  const duration=24
  synth.message({time:duration})
  let power=0, peak=0, delta=0, previous=0
  for(let i=0;i<duration*sr;i+=128){
    if(i===Math.floor(sr*9/128)*128) synth.message({mode:(mode+1)%3,shuffle:99})
    if(i===Math.floor(sr*14/128)*128) synth.message({mix:[.2,1.3,.75,1.25]})
    synth.render(l,r)
    for(let j=0;j<128;j++){
      power+=l[j]*l[j]+r[j]*r[j]
      peak=Math.max(peak,Math.abs(l[j]),Math.abs(r[j]))
      delta=Math.max(delta,Math.abs(l[j]-previous))
      previous=l[j]
    }
  }
  assert(synth.done && Math.abs(previous)<.0001)
  const rms=Math.sqrt(power/(duration*sr*2))
  assert(rms>.01 && rms<.3 && peak<.96 && delta<.3)
  console.log({sr,mode,rms,peak,delta})
}
for(let mode=0;mode<3;mode++)test(mode===1?44100:48000,mode)
