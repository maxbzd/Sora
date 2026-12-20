import assert from 'node:assert/strict'
import fs from 'node:fs'
import Plan from '../web/studio/deep.js'
import {Guide,snapshot,distance} from '../web/studio/adaptive.mjs'

const data=JSON.parse(fs.readFileSync('web/studio/texture.json'))
const [bank,errors,openings,matches,groups]=['bank','errors','openings','matches','extended'].map(
 name=>JSON.parse(fs.readFileSync('web/studio/long/'+name+'.js','utf8').split('=')[1]))
const profile=snapshot(0,bank.length,0,new URLSearchParams(),12)
const guide=new Guide(data,0,bank,profile)
assert.equal(guide.phases.length,5)
const runs=Number(process.argv[2]||120)
assert(runs>=20)
const starts=[]
function simulate(version) {
 let near=0,total=0,phaseFit=0,windows=0,level=0,join=0,worst=0,maxCost=0,pairs=0
 for(let run=0;run<runs;run++){
  const opening=run%7
  const lead=(opening?openings[opening-1].span:185.57)-6-(opening===matches.opening?matches.advance:0)
  const seed=(run+1+Number(process.argv[3]||0))*3494347
  const p=new Plan(seed,bank,errors,opening,version,lead,matches,guide)
  const measured=guide.phases[p.patterns.indexOf(p.pattern)]
  const order=[],seen=new Set()
  let previous=p.entry
  for (let k=0;k<288;k++) {
   const item=p.next(),i=bank.indexOf(item)
   assert(i>=0&&!order.slice(-30).includes(i))
   assert.equal([0,5].includes(item.state),p.family===0)
   const e=p.transitionError(previous,i)
   assert(e<=1.5,JSON.stringify({version,run,k,previous,i,e}))
   if(!k){
    if(version===5)starts.push(i)
    else assert.equal(i,starts[run])
   }else{
    const cost=matches.cost[previous][i]/1000
    maxCost=Math.max(maxCost,cost)
    worst=Math.max(worst,e); level+=e; join+=cost
    total++
    if(order.slice(-8).some(j=>distance(guide.rows[i],guide.rows[j])<.16))near++
    seen.add(previous*bank.length+i)
   }
   // Independent clock alignment against the original unrounded boundaries.
   const at=lead+k*50+25
   const reference=measured.find(row=>row[0]>at)
   if(at<3600&&reference){
    const f=guide.rows[i]
    phaseFit+=Math.abs(f[15]-reference[1]/1000)+Math.abs(f[17]-reference[2]/1000)+Math.abs(f[14]/.55-reference[3]/1000)
    windows++
   }
   order.push(i);previous=i
  }
  assert.equal(new Set(order).size,76)
  pairs+=seen.size
 }
 const score={version,runs,total,near,rate:near/total,level:level/total,join:join/total,
  worst,maxCost,fit:phaseFit/windows,pairs:pairs/runs}
 console.log(score)
 return score
}
const old=simulate(5),next=simulate(6)
assert(next.rate<old.rate)
assert(next.fit<old.fit)
assert(next.level<=old.level+.01 && next.join<=old.join+.025)
assert(next.pairs>=old.pairs-3)
let x=125739
const random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296)
for(const [mode,items] of Object.entries(groups)){
 const guide=new Guide(data,+mode,items,{...profile,duration:3600,energy:-.16})
 let history=[],steps=0,worst=0
 for(let n=0;n<runs;n++){
  const sleep=mode==='12'
  const p=new (sleep?Plan.SleepPlan:Plan.FlowPlan)(items,history,random,undefined,guide)
  const order=[]
  for(let t=0;t<14400;){
   const item=p.next(),k=items.indexOf(item)
   assert(k>=0&&!order.slice(-p.window).includes(k))
   if(sleep)assert.equal(item.stage,order.length===0?'intro':order.length<6?'settle':order.length<9?'drift':'night')
   if(order.length){
    const [error,,cost]=items[order.at(-1)].joins[k]
    assert(error<=({6:.9,12:1}[mode]??1.3))
    if(mode==='6')assert(cost<=1.4)
    worst=Math.max(worst,error)
   }
   history=sleep?(order.length?history:[k]):[...history,k].slice(-p.window)
   order.push(k); steps++
   t+=item.step
  }
 }
 console.log({mode,steps,worst})
}
