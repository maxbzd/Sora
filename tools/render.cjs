const Sona=require('../web/sound.js')
const sr=48000,duration=Number(process.argv[3]||90)
const synth=new Sona(sr,Number(process.argv[4]||732),Number(process.argv[2]||0))
const left=new Float32Array(4096),right=left.slice(),samples=new Float32Array(8192)
synth.message({time:duration})
for(let i=0;i<duration*sr;i+=4096){
  synth.render(left,right)
  for(let j=0;j<4096;j++){samples[j*2]=left[j];samples[j*2+1]=right[j]}
  require('fs').writeSync(1,Buffer.from(samples.buffer,0,Math.min(4096,duration*sr-i)*8))
}
