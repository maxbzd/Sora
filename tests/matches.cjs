const assert=require('node:assert/strict'),fs=require('node:fs')
const Plan=require('../web/studio/deep.js')
const [bank,errors,openings,matches]=['bank','errors','openings','matches'].map(n=>
 JSON.parse(fs.readFileSync('web/studio/long/'+n+'.js','utf8').split('=')[1]))
const spans=[185.57,...openings.map(t=>t.span)]
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length
const summary=a=>{
 const s=[...a].sort((x,y)=>x-y)
 return [mean(s),s[Math.floor(.95*s.length)],s.at(-1)].map(x=>+x.toFixed(3))
}
assert.equal(matches.row.length,bank.length)
for(const {curve} of matches.row){
 assert.equal(curve.length,49)
 assert(curve[0]===1&&curve.at(-1)===1&&curve.every(g=>g>.75&&g<1.32))
}
for(const version of [3,4,5]){
 const pairs=[],starts=[],body=[],changes=[],power=[],edge=[],loud=[],spacing=[],runs=[]
 const options=spans.map(()=>new Set())
 for(let n=1;n<=280;n++){
  const opening=n%spans.length
  const lead=spans[opening]-6-(version>=4&&opening===matches.opening?matches.advance:0)
  const p=new Plan(n*3494347,bank,errors,opening,version,lead,matches)
  const usedPairs=new Set()
  let prev=p.entry,seen=new Map(),family=0,repeated=false
  for(let step=0;step<288;step++){
   const item=p.next(),k=bank.indexOf(item)
   const err=p.transitionError(prev,k)
   assert(err<=2.5)
   if(!step){
    options[opening].add(k)
    if(version>=4)assert(err<=1.5)
    if(opening!==matches.opening)starts.push(matches.cost[prev][k]/1000)
   }else{
    const cost=matches.cost[prev][k]/1000
    usedPairs.add(prev+"-"+k)
    body.push(cost)
    if(family!==p.family)changes.push(cost)
    power.push(err)
    edge.push(Math.sqrt(item.head.slice(0,11).reduce((s,v,i)=>s+(v-bank[prev].tail[i])**2,0)))
    loud.push(Math.abs(item.head[12]-bank[prev].tail[12])*8)
   }
   if(seen.has(k)){
    spacing.push(step-seen.get(k))
    if(!repeated)runs.push(step)
    repeated=true
   }
   prev=k;family=p.family;seen.set(k,step)
  }
  pairs.push(usedPairs.size)
  assert.equal(seen.size,bank.length)
 }
 if(version>=4){
  assert(options.every(s=>s.size===(version===5?6:3)))
  assert(Math.min(...spacing)>=31)
  assert(summary(starts)[1]<.85)
  assert(Math.max(...power)<=1.5)
  assert(Math.max(...loud)<=3.2)
  assert(Math.max(...body)<=1.1)
 }
 if(version===5){
  assert(mean(pairs)>260)
  assert(mean(loud)<.71)
 }
 console.log(version,'first choices',options.map(s=>s.size))
 for(const [k,v] of Object.entries({starts,body,changes,power,edge,loud,spacing,runs,pairs}))console.log(k,summary(v))
}
