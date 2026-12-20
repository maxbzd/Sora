// Seven hour-long sessions per listener. Optionally pass a previous deep.js
// as argv[2] to compare the same seeded population against a baseline.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const data=name=>JSON.parse(fs.readFileSync('web/studio/long/'+name+'.js','utf8').split('=')[1])
const [bank,errors,openings,matches,groups]=['bank','errors','openings','matches','extended'].map(data)
const script=fs.readFileSync(process.argv[2]||'web/studio/deep.js','utf8')
const settings=new Map()
const ctx={unit:null,localStorage:{getItem:k=>settings.get(k),setItem:(k,v)=>settings.set(k,v)},
 bank,errors,openings,matches,Math:Object.create(Math)}
vm.runInNewContext(script+`
deepBank=bank;joinErrors=errors;focusOpenings=openings;focusMatches=matches
this.planners={FocusPlan,FlowPlan,SleepPlan,freshFocus,rememberFocus,
 memory:(n,k)=>typeof HeardPairs==='undefined'?null:new HeardPairs(n,k)}
`,ctx)
const {FocusPlan,FlowPlan,SleepPlan,freshFocus,rememberFocus,memory}=ctx.planners
for(const mode of [0,1,6,12]){
 const items=mode?groups[mode]:bank
 let total=0,repeats=0,worst=0,sum=0,all=0
 for(let user=1;user<=20;user++){
  let seed=538021*user
  ctx.Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  settings.clear()
  let history=[],yesterday=new Set()
  const starts=new Set()
  for(let day=0;day<7;day++){
   const heard=memory(items.length,mode?'test':'sona.focus.pairs.v1')
   let plan,time=0
   if(!mode){
    const run=freshFocus(false)
    rememberFocus(run)
    starts.add(run.opening)
    time=(run.opening?openings[run.opening-1].span:185.57)-6-(run.opening===matches.opening?matches.advance:0)
    plan=new FocusPlan(run.seed,bank,errors,run.opening,5,time,matches)
   }else plan=new (mode===12?SleepPlan:FlowPlan)(items,history,ctx.Math.random,heard)
   const today=new Set(),order=[]
   while(time<3600){
    const item=plan.next(),i=items.indexOf(item),prev=order.at(-1)
    assert(i>=0)
    assert(!order.slice(-(mode?plan.window:30)).includes(i))
    if(mode===12)assert.equal(item.stage,order.length===0?'intro':order.length<6?'settle':order.length<9?'drift':'night')
    if(mode)history=mode===12?(order.length?history:[i]):[...history,i].slice(-plan.window)
    if(prev!==undefined){
     const pair=prev+'-'+i,error=mode?items[prev].joins[i][0]:errors[pair]
     assert(error<=({0:1.5,1:1.3,6:.9,12:1})[mode])
     if(mode===6)assert(items[prev].joins[i][2]<=1.4)
     sum+=error;all++
     worst=Math.max(worst,error)
     if(day){total++;if(yesterday.has(pair))repeats++}
     today.add(pair)
    }
    heard?.hear(i)
    order.push(i)
    time+=mode?item.step:50
   }
   if(heard)assert(heard.ids.length<=heard.limit)
   yesterday=today
  }
  if(!mode)assert.equal(starts.size,7)
 }
 const percent=+(100*repeats/total).toFixed(1)
 const name={0:'Focus',1:'Dynamic Focus',6:'Relax',12:'Sleep'}[mode]
 console.log(name,{total,repeats,percent,worst,mean:+(sum/all).toFixed(3)})
 if(!process.argv[2])assert(percent<({0:21,1:14,6:20,12:39})[mode],name)
}
