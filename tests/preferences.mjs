import assert from 'node:assert/strict'
import fs from 'node:fs'
import Plan from '../web/studio/deep.js'
import {Guide,snapshot} from '../web/studio/adaptive.mjs'

const data=JSON.parse(fs.readFileSync('web/studio/texture.json'))
const [bank,errors,matches]=['bank','errors','matches'].map(
 name=>JSON.parse(fs.readFileSync('web/studio/long/'+name+'.js','utf8').split('=')[1]))
const settings=new Map()
globalThis.localStorage={getItem:k=>settings.get(k),setItem:(k,v)=>settings.set(k,v)}
const config=(opt='',hour=12)=>snapshot(0,bank.length,25,new URLSearchParams(opt),hour)
const guide=(opt,h)=>new Guide(data,0,bank,config(opt,h))
const base=guide()
assert.equal(config('',23).energy,-.16)
assert.equal(config('intensity=neutral',23).energy,0)
assert.equal(config().duration,1500)
const active=guide('intensity=active'),gentle=guide('intensity=gentle')
let delta=0
for(let run=1;run<=100;run++){
 const order=(g)=>{
  const p=new Plan(3494347*run,bank,errors,0,6,179.57,matches,g)
  return Array.from({length:25},()=>bank.indexOf(p.next()))
 }
 const a=order(active),b=order(gentle)
 assert.equal(a[0],b[0])
 a.forEach((j,i)=>{delta+=base.rows[j][18]-base.rows[b[i]][18]})
}
console.log('Active vs gentle, normalized movement difference',delta/2500)
assert(delta>0)
base.remember(bank[5],'avoid')
base.remember(bank[20],'prefer')
const changed=guide()
assert(changed.cost(5,[],1)>base.cost(5,[],1))
assert(changed.cost(20,[],1)<base.cost(20,[],1))
for(let n=0;n<120;n++)base.remember(bank[n%bank.length])
assert.equal(config().recent.length,36)
assert.deepEqual(guide().profile.avoid,[5])
assert.deepEqual(base.profile.recent,[])
assert.equal(snapshot(1,17,0,new URLSearchParams()).recent.length,0)
settings.set('sona.v6.0','{"recent":[null,3,4.2,-1,2000]}')
assert.deepEqual(config().recent,[3])
settings.set('sona.v6.0','not json')
assert.deepEqual(config().recent,[])
assert.throws(()=>new Guide({...data,phases:null},0,bank,config()))
globalThis.localStorage={getItem(){throw Error()},setItem(){throw Error()}}
assert.deepEqual(config().recent,[])
base.remember(bank[0])
