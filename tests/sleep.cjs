const {SleepPlan}=require('../web/studio/deep.js')
const assert=require('node:assert/strict'),fs=require('node:fs')
const items=JSON.parse(fs.readFileSync('web/studio/long/extended.js','utf8').split('=')[1])[12]
assert.equal(items.length,18)
const phases=['intro','settle','drift','night']
const levels=fs.readFileSync('web/studio/balance.csv','utf8').trim().split('\n')
 .map(line=>line.split(';')).filter(row=>row[1].startsWith('m8-'))
const ranges=phases.map(stage=>items.filter(t=>t.stage===stage).map(t=>+levels.find(row=>row[1]===t.file)[5]))
assert.deepEqual(ranges.map(g=>g.length),[2,5,3,8])
for(let i=1;i<ranges.length;i++)assert(Math.max(...ranges[i])<Math.min(...ranges[i-1]))
for(const t of items){
 assert(t.step>=42&&t.step<100)
 for(const [l,r,h] of t.patches)assert(Math.abs(l-h)>=r-l)
 assert.equal(t.joins.length,items.length)
 for(const pair of t.joins){
  if(!pair)continue
  const [error,gains,cost]=pair
  assert(Number.isFinite(cost)&&Number.isFinite(error))
  assert(gains.every(g=>g>.74&&g<1.34))
  assert.equal(gains.length,57)
  assert.equal(gains[0],1)
  assert.equal(gains.at(-1),1)
 }
}
let seed=681,priorStart,worst=0,nightWorst=0,steps=0
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const routes=new Set()
for(let run=0;run<100;run++){
 const plan=new SleepPlan(items,priorStart===undefined?[]:[priorStart],random)
 const history=[],round=new Set()
 for(let seconds=0;seconds<8*3600;){
  const t=plan.next(),i=items.indexOf(t),n=history.length
  assert(!history.slice(-6).includes(i))
  assert.equal(t.stage,n===0?'intro':n<=5?'settle':n<=8?'drift':'night')
  if(!n){
   if(!run)assert.equal(t.start,0)
   assert.notEqual(priorStart,i)
   priorStart=i
  }else{
   const [error]=items[history.at(-1)].joins[i]
   assert(error<=1)
   worst=Math.max(worst,error)
   if(n>9)nightWorst=Math.max(nightWorst,error)
  }
  if(n===9)assert(seconds>610&&seconds<618)
  if(n<17)assert(!history.includes(i))
  if(n>=9){
   assert(!round.has(i))
   round.add(i)
   if(round.size===8){routes.add([...round].join(','));round.clear()}
  }
  history.push(i)
  seconds+=t.step
  steps++
 }
}
assert(routes.size>500)
console.log('100 eight-hour simulations', {steps,rotations:routes.size,worst,nightWorst})
