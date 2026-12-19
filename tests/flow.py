"""Render Dynamic Focus on Chromium's audio clock, including fractional joins."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--no-sandbox', '--mute-audio', '--disable-gpu'])
    page = browser.new_page(reduced_motion='reduce')
    page.goto('http://localhost:3000/design/?mode=1')
    assert page.evaluate('mainIndex()') == 1
    # Include a transition that used to expose one full-volume sample before
    # the gain automation started, and the repaired dropout in take 1.
    for i in [9, 1, 8, 4, 0]:
        result = page.evaluate('''async ([i,mp3])=>{
          const sr=48000,items=extended[1],first=items[i]
          ctx=new OfflineAudioContext(2,80*sr,sr)
          needsMP3=mp3
          const u={serial:revision,bus:ctx.createGain(),sources:[]}
          u.bus.connect(ctx.destination)
          const j=({9:3,1:10,8:3,4:9,0:9})[i]
          const route=[i,j]
          FlowPlan.prototype.next=()=>items[route.shift()]
          await landscape(u,items)
          // Queue the second decode before rendering faster than real time.
          const cue=u.sources.find(s=>!s.buffer),queue=cue.onended
          cue.onended=null
          await queue()
          const sources=u.sources.filter(s=>s.buffer)
          if(u.pending||sources.length!==2)throw Error('Missing transition')
          u.dead=true
          const y=await ctx.startRendering()
          const boundary=Math.round((.04+first.step)*sr)
          let peak=0,quiet=1,click=0,attack=0
          for(let c=0;c<2;c++){
            const x=y.getChannelData(c)
            let power=0
            for(let k=0;k<x.length;k++){
              peak=Math.max(peak,Math.abs(x[k]))
              if(k<sr*.1)attack=Math.max(attack,Math.abs(x[k]))
              if(Math.abs(k-boundary)<4)
                click=Math.max(click,Math.abs(x[k+1]-2*x[k]+x[k-1]))
              power+=x[k]*x[k]
              if(k%480===479){
                if(k>sr*3)quiet=Math.min(quiet,Math.sqrt(power/480))
                power=0
              }
            }
          }
          return {i,j,mp3,peak,quiet,click,attack}
        }''', [i, i == 4])
        print(result, flush=True)
        assert result['attack'] < .02 and .1 < result['peak'] < .7
        assert result['quiet'] > .001 and result['click'] < .015
        page.reload()
    browser.close()
