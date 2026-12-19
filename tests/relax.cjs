const {FlowPlan}=require('../web/studio/deep.js')
const assert=require('node:assert/strict'),fs=require('node:fs')
const items=JSON.parse(fs.readFileSync('web/studio/long/extended.js','utf8').split('=')[1])[6]
assert.equal(items.length,16)
assert.equal(items.reduce((sum,t)=>sum+t.step,0),1208.25)
for(const item of items){
 assert(item.step>45&&item.step<120&&item.channel===7)
 assert.equal(item.joins.length,items.length)
 for(const [start,end,source] of item.patches)
  assert(Math.abs(source-start)>=end-start,'Overlapping repair reads modified samples')
 for(const [error,gains,cost] of item.joins){
  assert(Number.isFinite(cost)&&error<2)
  assert.equal(gains.length,41)
  assert(gains.every(g=>g>.74&&g<1.34))
  assert.equal(gains[0],1)
  assert.equal(gains.at(-1),1)
 }
}
let seed=67,worst=0
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const routes=new Set(),recent=[]
for(let run=0;run<100;run++){
 const plan=new FlowPlan(items,recent,random)
 const round=new Set()
 for(let seconds=0;seconds<14400;){
  const item=plan.next(),i=items.indexOf(item)
  assert(!recent.includes(i)&&!round.has(i))
  if(recent.length){
   const [error,,cost]=items[recent.at(-1)].joins[i]
   assert(error<=.9&&cost<=1.4)
   worst=Math.max(worst,error)
  }
  round.add(i)
  if(round.size===items.length){
   routes.add([...round].join(','))
   round.clear()
  }
  recent.push(i)
  if(recent.length>9)recent.shift()
  seconds+=item.step
 }
}
assert(routes.size>1000)
console.log('100 four-hour simulations,',routes.size,'distinct rotations, max deviation',worst,'dB')
