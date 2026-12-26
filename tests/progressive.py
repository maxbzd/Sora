"""Test the sample-accurate handoff and disruptions during a partial download."""
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio','--disable-gpu'])
 p=b.new_page(reduced_motion='reduce')
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto('http://localhost:3000/design/?mode=12')
 for i in range(6):
  result=p.evaluate('''async i=>{
   ctx=new OfflineAudioContext(2,48000*8,48000)
   await loadFocus()
   const t=[referenceEntry,extended[12][4],extended[12][5],extended[1][1],extended[1][3],focusOpenings[2]][i]
   const offset=t.offset
   const data=await soundBytes(i?'long/'+t.file:'intro.mp3')
   const raw=await ctx.decodeAudioData(data.slice(0))
   const head=await ctx.decodeAudioData(data.slice(0,i===5?990000:600000))
   for(const b of [raw,head])mendFocus(b,-1,0,t.patches)
   const u={serial:revision,sources:[]}
   const at=.06
   const ref=ctx.createBufferSource()
   ref.buffer=raw
   const inv=ctx.createGain()
   inv.gain.value=-1
   ref.connect(inv).connect(ctx.destination)
   ref.start(at,offset)
   let resolve
   const full=new Promise(r=>resolve=r)
   const take={buffer:head,full,lead:i?7.5:3}
   const done=startTake(u,take,ctx.destination,at,offset,12)
   const bridge=i?null:await ctx.decodeAudioData(data.slice(0,1250000))
   const early=i?null:ctx.suspend(1.5)
   const stop=ctx.suspend(4.25)
   const render=ctx.startRendering()
   if(early){
     await early
     take.extend(bridge,7.5)
     await ctx.resume()
   }
   await stop
   resolve(raw)
   await done
   await ctx.resume()
   const y=await render
   let peak=0,pos=0,diff=0
   for(let c=0;c<2;c++){
    const x=y.getChannelData(c)
    for(let j=0;j<x.length;j++){
     if(Math.abs(x[j])>peak){peak=Math.abs(x[j]);pos=j/48000}
     diff+=x[j]**2
    }
   }
   return [i,offset,peak,pos,diff]
  }''',i)
  print('Residual against uninterrupted stereo',result,flush=True)
  assert result[2]<1e-6, result
 # Simulate the first network chunk, hold the rest until after Play.
 for mode,action in [(12,'resume'),(0,'switch'),(12,'retry'),(0,'failure'),(12,'stall')]:
  p.goto(f'http://localhost:3000/design/?mode={mode}')
  p.evaluate("""async ([mode,action])=>{
   localStorage.clear()
   for(const key in recentStarts)delete recentStarts[key]
   const original=fetch
   const url=mode?'long/'+extended[12][4].file:'intro.mp3'
   const bytes=new Uint8Array(await soundBytes(url))
   window.requests=0
   window.cancelled=false
   window.fetch=async (file,opts)=>{
    if(!file.endsWith('/'+url))return original(file,opts)
    if(++requests>1){
     if(action==='failure')throw Error('Offline')
     return original(file,opts)
    }
    return new Response(new ReadableStream({start(controller){
     opts.signal.addEventListener('abort',()=>{
      cancelled=true
      if(!window.released)controller.error(opts.signal.reason)
     })
     setTimeout(()=>controller.enqueue(bytes.slice(0,mode?350000:710000)),220)
     window.release=()=>{
      window.released=true
      if(['retry','failure'].includes(action))controller.error(Error('Interrupted'))
      else{
       controller.enqueue(bytes.slice(mode?350000:710000))
       controller.close()
      }
     }
    }}),{headers:{'Content-Length':String(bytes.length)}})
   }
  }""",[mode,action])
  p.click('#play')
  p.wait_for_function('unit && playing && !loading && unit.sources.some(s=>s.buffer && s.buffer.duration<45)')
  p.evaluate('window.headUnit=unit')
  if action=='resume':
   p.click('#play')
   p.wait_for_function('ctx.state==="suspended"')
   p.evaluate('release()')
   p.wait_for_function('unit.sources.some(s=>s.buffer?.duration>50)')
   p.click('#play')
   p.wait_for_function('ctx.state==="running" && unit===headUnit && unit.sources.filter(s=>s.buffer).length===2 && !unit.pending')
   assert p.evaluate('requests===1 && !cancelled')
  elif action=='switch':
   p.click('#modes [data-index="6"]')
   p.wait_for_function('unit!==headUnit && headUnit.dead && cancelled && playing && !loading')
  elif action=='retry':
   p.evaluate('release()')
   p.wait_for_function('requests===2 && unit===headUnit && unit.sources.some(s=>s.buffer?.duration>50)')
  else:
   if action=='failure':p.evaluate('release()')
   p.wait_for_function('!unit && !playing && !loading && cancelled && headUnit.dead')
   assert p.evaluate('requests')==(2 if action=='failure' else 1)
  print(mode,action,'passed',flush=True)
 assert not errors,errors
 b.close()
