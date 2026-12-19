const assert=require('node:assert/strict'),fs=require('node:fs')
const Plan=require('../web/studio/deep.js')
const bank=JSON.parse(fs.readFileSync('web/studio/long/bank.js','utf8').split('=')[1])
const errors=JSON.parse(fs.readFileSync('web/studio/long/errors.js','utf8').split('=')[1])
const openings=[{span:185.57},...JSON.parse(fs.readFileSync('web/studio/long/openings.js','utf8').split('=')[1])]
const branches=JSON.parse(fs.readFileSync('web/studio/long/branches.js','utf8').split('=')[1])
assert.equal(branches.length,openings.length)
for(const [i,paths] of branches.entries()){
 assert(paths.length>1)
 for(const [left,right,curve] of paths){
  assert(left>=2 && left<=4 && right>=left+6 && right+12<openings[i].span)
  assert(curve.length===49 && curve[0]===1 && curve.at(-1)===1)
  assert(curve.every(g=>g>.75 && g<1.32))
 }
}
const legacy=new Plan(52120651,bank,errors,0,1)
for(const [id] of JSON.parse(fs.readFileSync('tools/audio/plan.json','utf8')))assert.equal(bank.indexOf(legacy.next()),id)
assert.equal(bank.length,76)
const simulated=[],coverage=[]

for(let n=1;n<=120;n++){
 const plan=new Plan(n*3494347,bank,errors,n%openings.length)
 let prev=[],counts=[],len=0,last=0,seen=new Set()
 for(let i=0;i<288;i++){
  const x=plan.next()
  assert(!prev.includes(x))
  assert(errors[(prev.length?bank.indexOf(prev.at(-1)):plan.entry)+'-'+bank.indexOf(x)]<=2.5)
  assert(x.phase+56*x.speed<56.62)
  assert([0,5].includes(x.state)===(plan.family===0))
  seen.add(x.file)
  if(i===29)coverage.push(seen.size)
  if(plan.family!==last){
   assert([2,6,8,10,12,15,17,18,24,36].includes(len));counts.push(len)
   last=plan.family;len=0
  }
  len++;prev.push(x);prev=prev.slice(-30)
  if(n===1)simulated.push([i,x.file,plan.family,x.state])
 }
 assert.equal(seen.size,bank.length)
}

console.log('120 four-hour plans checked. Distinct clips in first 30 steps:', Math.min(...coverage),Math.max(...coverage))
