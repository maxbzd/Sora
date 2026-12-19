const fs=require('node:fs'),Plan=require('../web/studio/deep.js')
const [bank,errors]=['bank','errors'].map(n=>JSON.parse(fs.readFileSync('web/studio/long/'+n+'.js','utf8').split('=')[1]))
for(const version of [2,3]){
 const scores=[],unique=[],runs=[],steps=[],dist=[],levels=[]
 for(let i=1;i<=240;i++){
  const p=new Plan(i*3494347,bank,errors,i%5,version)
  let prev=p.entry,firstRepeat=0,last={},track=[]
  for(let j=0;j<288;j++){
   const t=p.next(),n=bank.indexOf(t)
   if(j>0){
    const tail=bank[prev].tail
    dist.push(Math.sqrt(t.head.slice(0,11).reduce((sum,v,k)=>sum+(v-tail[k])**2,0)))
    levels.push(Math.abs(t.head[12]-tail[12])*8)
   }
   scores.push(errors[prev+'-'+n])
   if(last[n]!=null){steps.push(j-last[n]);if(!firstRepeat)firstRepeat=j}
   last[n]=j;track.push(n);prev=n
  }
  unique.push(new Set(track.slice(0,36)).size)
  runs.push(firstRepeat)
 }
 const aggregate=a=>{a.sort((x,y)=>x-y);return [a[0],a[Math.floor(a.length*.5)],a[Math.floor(a.length*.95)],a.at(-1),a.reduce((n,k)=>n+k,0)/a.length].map(x=>+x.toFixed(4))}
 console.log(version,JSON.stringify(Object.fromEntries(Object.entries({scores,unique,runs,steps,dist,levels}).map(([key,a])=>[key,aggregate(a)]))))
}
