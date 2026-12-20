// Pick real branch points of a seeded pair of runs. Never compare an
// intro to the middle of a take, or use arbitrary hand-picked successors.
import fs from 'node:fs'
import Plan from '../../web/studio/deep.js'
import {Guide,snapshot} from '../../web/studio/adaptive.mjs'
const [bank,errors,matches]=['bank','errors','matches'].map(
 key=>JSON.parse(fs.readFileSync('web/studio/long/'+key+'.js','utf8').split('=')[1]))
const guide=new Guide(JSON.parse(fs.readFileSync('web/studio/texture.json')),0,bank,
 snapshot(0,bank.length,0,new URLSearchParams(),12))
const seen=new Set(),cases=[]
for(let n=1;n<=160&&cases.length<60;n++){
 const seed=178903*n
 const plans=[5,6].map(v=>new Plan(seed,bank,errors,0,v,179.57,matches,guide))
 let last
 for(let k=0;k<150;k++){
  const [a,b]=plans.map(p=>bank.indexOf(p.next()))
  if(k>=5&&a!==b&&last!==null&&!seen.has(last)){
   cases.push({seed,step:k,from:last,a,b})
   seen.add(last)
  }
  last=a===b?a:null
 }
}
console.log(JSON.stringify(cases))
