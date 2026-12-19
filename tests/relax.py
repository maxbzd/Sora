"""Check stereo decoding and the actual Relax and Sleep hand-off in Chromium."""
from playwright.sync_api import sync_playwright
import sys

sleep = "--sleep" in sys.argv
mode = 12 if sleep else 6

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--no-sandbox', '--mute-audio', '--disable-gpu'])
    page = browser.new_page(reduced_motion='reduce')
    page.goto(f'http://localhost:3000/design/?mode={mode}')
    assert page.evaluate('mainIndex()') == mode
    page.evaluate('ctx=new OfflineAudioContext(2,48000,48000)')
    # Both decoders must apply repairs at the same sample positions. A negative
    # initial Opus timestamp can otherwise shift Chromium by 10–50 ms.
    for i in range(18 if sleep else 16):
        result = page.evaluate("""async i=>{
          const item=extended[mainIndex()][i]
          needsMP3=false
          const a=await readDeep(item)
          needsMP3=true
          const b=await readDeep(item)
          const begin=Math.round(item.offset*48000)
          const end=Math.round((item.offset+item.step+(mainIndex()===12?14:10))*48000)
          if(a.numberOfChannels!==2||b.numberOfChannels!==2||a.length!==b.length||end>a.length)
            throw Error('Mismatched stereo decode '+i)
          let click=0,energy=0,diff=0
          for(let c=0;c<2;c++){
            const x=a.getChannelData(c),y=b.getChannelData(c)
            for(let k=Math.max(1,begin);k<end;k++){
              energy+=x[k]*x[k]
              diff+=(x[k]-y[k])**2
              click=Math.max(click,Math.abs(x[k+1]-2*x[k]+x[k-1]),Math.abs(y[k+1]-2*y[k]+y[k-1]))
            }
          }
          return {click,relative:Math.sqrt(diff/energy)}
        }""", i)
        print(i, result, flush=True)
        assert result['click'] < .014 and result['relative'] < .08
    page.reload()
    pairs = [(4,6),(5,7),(8,1),(10,16),(13,14),(3,16)] if sleep else [(0,13),(4,13),(6,1),(14,15)]
    for i,j in pairs:
        result = page.evaluate("""async ([i,j])=>{
          const items=extended[mainIndex()],route=[i,j],sr=48000
          const edge=items[i].step+.04
          ctx=new OfflineAudioContext(2,Math.ceil((edge+16)*sr),sr)
          const Plan=mainIndex()===12?SleepPlan:FlowPlan
          Plan.prototype.next=()=>items[route.shift()]
          const u={serial:revision,bus:ctx.createGain(),sources:[]}
          u.bus.connect(ctx.destination)
          await landscape(u,items)
          const cue=u.sources.find(s=>!s.buffer),queue=cue.onended
          cue.onended=null
          await queue()
          if(u.pending||u.sources.filter(s=>s.buffer).length!==2)throw Error('Decode failed')
          u.dead=true
          const y=await ctx.startRendering()
          let peak=0,head=0,min=1
          for(let c=0;c<2;c++){
            const x=y.getChannelData(c)
            let power=0
            for(let k=0;k<x.length;k++){
              peak=Math.max(peak,Math.abs(x[k]))
              if(k<sr*.1)head=Math.max(head,Math.abs(x[k]))
              power+=x[k]*x[k]
              if(k%480===479){
                if(k>sr*10)min=Math.min(min,Math.sqrt(power/480))
                power=0
              }
            }
          }
          return {peak,head,min}
        }""", [i,j])
        print(i,j,result,flush=True)
        assert result['head'] < .02 and .04 < result['peak'] < .65 and result['min'] > .001
        page.reload()
    browser.close()
