const {FlowPlan}=require('../web/studio/deep.js')
const assert=require('node:assert/strict'),fs=require('node:fs')
const items=JSON.parse(fs.readFileSync('web/studio/long/extended.js','utf8').split('=')[1])[1]
assert.equal(items.length,17)
for(const t of items){
 assert(t.step>66&&t.step<69&&t.offset+t.step+5.304<81)
 assert.equal(t.joins.length,items.length)
 for(const [error,gains] of t.joins){
  assert(error<2&&gains.every(x=>x>.66&&x<1.24))
  assert.equal(gains.length,49)
  assert.equal(gains[0],1)
  assert.equal(gains.at(-1),1)
 }
}
let seed=28,worst=0
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const recent=[],routes=new Set()
for(let run=0;run<100;run++){
 const plan=new FlowPlan(items,recent,random)
 let round=new Set()
 for(let seconds=0;seconds<14400;){
  const item=plan.next(),i=items.indexOf(item)
  assert(!recent.includes(i)&&!round.has(i))
  if(recent.length){
   const error=items[recent.at(-1)].joins[i][0]
   assert(error<=1.3)
   worst=Math.max(worst,error)
  }
  round.add(i)
  if(round.size===items.length){
   routes.add([...round].join(','))
   round.clear()
  }
  recent.push(i)
  if(recent.length>12)recent.shift()
  seconds+=item.step
 }
}
assert(routes.size>1000)
console.log('100 simulated four-hour runs',routes.size,'distinct full rotations, max deviation',worst,'dB')
