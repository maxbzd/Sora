const fs=require('fs'),Plan=require('../web/studio/deep.js')
const [b,e]=['bank','errors'].map(x=>JSON.parse(fs.readFileSync('web/studio/long/'+x+'.js','utf8').split('=')[1]))
for (const v of [1,2]){
const scores=[],unique=[],runs=[],steps=[]
for(let i=1;i<=240;i++){
 const p=new Plan(i*3494347,b,e,i%5,v)
 let prev=p.entry,firstRepeat=0,last={},track=[]
 for(let j=0;j<288;j++){
  const t=p.next(),n=b.indexOf(t)
  scores.push(e[prev+'-'+n])
  if(last[n]!=null){steps.push(j-last[n]);if(!firstRepeat)firstRepeat=j}
  last[n]=j;track.push(n);prev=n
 }
 unique.push(new Set(track.slice(0,30)).size)
 runs.push(firstRepeat)
}
const aggregate=a=>{a.sort((x,y)=>x-y);return [a[0],a[Math.floor(a.length*.5)],a[Math.floor(a.length*.95)],a.at(-1),a.reduce((n,k)=>n+k,0)/a.length]}
console.log({version:v,joinError:aggregate(scores),distinctIn25Min:aggregate(unique),firstRepeat:aggregate(runs),spacing:aggregate(steps)})
if(v===2){
 const assert=require('node:assert/strict')
 assert.equal(Math.min(...unique),30)
 assert(Math.max(...scores)<=2.5)
}
}
