const assert=require('node:assert/strict'),fs=require('node:fs')
const Plan=require('../web/studio/deep.js')
const bank=JSON.parse(fs.readFileSync('web/studio/long/bank.js','utf8').split('=')[1])
const errors=JSON.parse(fs.readFileSync('web/studio/long/errors.js','utf8').split('=')[1])
const simulated=[]
for(let n=1;n<=120;n++){
 const plan=new Plan(n*3494347,bank,errors)
 let prev=[],counts=[],len=0,last=0,seen=new Set()
 for(let i=0;i<288;i++){
  const x=plan.next()
  assert(!prev.includes(x))
  assert(errors[(prev.length?bank.indexOf(prev.at(-1)):bank.length)+'-'+bank.indexOf(x)]<=2.5)
  assert(x.phase+56*x.speed<56.62)
  assert([0,5].includes(x.state)===(plan.family===0))
  seen.add(x.file)
  if(plan.family!==last){
   assert([6,12,18].includes(len));counts.push(len)
   last=plan.family;len=0
  }
  len++;prev.push(x);prev=prev.slice(-15)
  if(n===1)simulated.push([i,x.file,plan.family,x.state])
 }
 assert.equal(seen.size,bank.length)
}

console.log('120 four-hour plans checked')
