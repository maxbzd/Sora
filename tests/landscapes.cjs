const {FlowPlan}=require('../web/studio/deep.js')
const assert=require('node:assert/strict'), fs=require('node:fs')
const groups=JSON.parse(fs.readFileSync('web/studio/long/extended.js','utf8').split('=')[1])
let seed=71
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
for(const mode of [2,3,4,5,7]){
 const items=groups[mode],routes=new Set(),recent=[]
 const window=mode===2?8:2
 assert.equal(items.length,mode===2?12:4)
 for(const t of items){
  assert(t.offset>=.15&&t.step>68&&t.offset+t.step+8<80.8)
  assert.equal(t.joins.length,items.length)
  for(const [a,b,from] of t.patches){
   assert(Math.abs(from-a)>=b-a)
   assert(!t.patches.some(([x,y])=>from<y&&from+b-a>x))
  }
  for(const [error,curve,cost] of t.joins){
   assert(error<=1.3&&Number.isFinite(cost))
   assert.equal(curve.length,65)
   assert.equal(curve[0],1)
   assert.equal(curve.at(-1),1)
   assert(curve.every(g=>g>=.66&&g<=1.42))
  }
 }
 for(let run=0;run<100;run++){
  const plan=new FlowPlan(items,recent,random)
  const round=new Set()
  for(let time=0;time<14400;){
   const item=plan.next(),i=items.indexOf(item)
   assert(!recent.includes(i)&&!round.has(i))
   round.add(i)
   if(round.size===items.length){
    routes.add([...round].join(','))
    round.clear()
   }
   recent.push(i)
   if(recent.length>window)recent.shift()
   time+=item.step
  }
 }
 console.log(mode, routes.size, 'rotations',items.reduce((s,t)=>s+t.step,0),'seconds')
 assert(routes.size>=(mode===2?1000:20))
}
