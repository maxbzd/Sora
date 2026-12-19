"""Render long transitions, check the scenario loops and retry a failed short take."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--no-sandbox', '--mute-audio', '--disable-gpu'])
    page = browser.new_page(reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    base = 'http://localhost:3000/design/?mode='
    page.goto(base+'2')
    page.evaluate('ctx=new OfflineAudioContext(2,48000,48000)')
    for i in range(16,33):
        result = page.evaluate("""async i=>{
          const raw=await sample(groups[i].takes[0],false)
          const {data,loopStart}=sustain(raw,i)
          const from=Math.round(loopStart*48000)
          const k=Math.round(48000*(i===16?3.6:i===17?4:2.1))
          let error=0,peak=0,residual=0
          for(let c=0;c<2;c++){
            const x=raw.getChannelData(c),y=data.getChannelData(c)
            const g=y[from]/x[from]
            residual=Math.max(residual,Math.abs(y.at(-1)-g*x[from-1]))
            for(let j=0;j<y.length;j++)peak=Math.max(peak,Math.abs(y[j]))
          }
          for(let j=0;j<k;j+=4800){
            let expected=0,actual=0
            for(let c=0;c<2;c++){
              const x=raw.getChannelData(c),y=data.getChannelData(c)
              const g=y[from]/x[from]
              for(let n=j;n<j+4800;n++){
                const phi=n*Math.PI*.5/(k-1)
                expected+=(g*x[y.length-k+n]*Math.cos(phi))**2+(g*x[from-k+n]*Math.sin(phi))**2
                actual+=y[y.length-k+n]**2
              }
            }
            error=Math.max(error,Math.abs(10*Math.log10(actual/expected)))
          }
          return [raw.length-data.length,peak,residual,error]
        }""", i)
        print('loop',i,result,flush=True)
        trim, peak, residual, error = result
        assert trim==19200 and peak<.8 and residual<1e-6 and error<1.2
    for mode in (2,3,4,5,7):
        page.goto(base+str(mode))
        result=page.evaluate("""async ()=>{
          const items=extended[mainIndex()]
          await loadMode(items)
          // Exercise the largest measured error between distinct takes.
          let error=-1,route
          items.forEach((t,i)=>t.joins.forEach(([e],j)=>{
            if(i!==j&&e>error){error=e;route=[i,j]}
          }))
          const first=items[route[0]]
          const pair=route.slice()
          FlowPlan.prototype.next=()=>items[route.shift()]
          const sr=48000,edge=first.step+.04
          ctx=new OfflineAudioContext(2,Math.round((edge+10)*sr),sr)
          const u={serial:revision,bus:ctx.createGain(),sources:[]}
          u.bus.connect(ctx.destination)
          await landscape(u,items)
          const cue=u.sources.find(s=>!s.buffer),queue=cue.onended
          cue.onended=null
          await queue()
          if(u.pending||u.sources.filter(s=>s.buffer).length!==2)throw Error('Missing transition')
          u.dead=true
          const output=await ctx.startRendering()
          let quiet=1,peak=0,attack=0
          for(let c=0;c<2;c++){
            const x=output.getChannelData(c)
            let power=0
            for(let j=0;j<x.length;j++){
              peak=Math.max(peak,Math.abs(x[j]))
              if(j<4800)attack=Math.max(attack,Math.abs(x[j]))
              power+=x[j]**2
              if(j%4800===4799){
                if(j>sr*5)quiet=Math.min(quiet,Math.sqrt(power/4800))
                power=0
              }
            }
          }
          return [pair,error,peak,quiet,attack]
        }""")
        print('mode', mode, result, flush=True)
        pair,error,peak,quiet,attack=result
        assert error<=1.3 and .04<peak<.7 and quiet>.0005 and attack<.025
    for stall in (False,True):
        page.goto(base+'9')
        page.evaluate("""stall=>{
           const get=fetch
           let n=0
           window.fetch=(url,opts)=>{
             if(url.startsWith('audio/')&&++n===2){
               window.missing=url
               if(stall)return new Promise(()=>{})
               return Promise.resolve(new Response('',{status:503}))
             }
             if(url===window.missing)window.retried=true
             return get(url,opts)
           }
        }""",stall)
        page.click('#play')
        page.wait_for_function('unit?.pending&&unit.sources.length===2')
        assert page.evaluate('unit.sources[0].buffer===unit.sources[1].buffer')
        page.wait_for_function('window.retried&&!unit.pending&&unit.sources.length>=2')
        assert page.evaluate('playing && unit.sources.at(-1).buffer!==unit.sources[0].buffer')
    assert not errors, errors
    print('Short recording repeated and recovered',flush=True)
    browser.close()
