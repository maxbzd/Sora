"""Render each Focus intro and compare both channels to one unmodified take."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--no-sandbox', '--mute-audio', '--disable-gpu'])
    page = browser.new_page(reduced_motion='reduce')
    page.goto('http://localhost:3000/design/')
    for version,i in [(v,i) for v in (5,6) for i in range(7)]+[(4,5),(3,5)]:
        result = page.evaluate('''async ([version,opening])=>{
          const sr=48000
          ctx=new OfflineAudioContext(2,10*sr,sr)
          const u={serial:revision,bus:ctx.createGain(),sources:[]}
          u.bus.connect(ctx.destination)
          // A legacy save with an early jump must also play a single take.
          if(version===6){
            await loadFocus()
            const mod=await import('/studio/adaptive.mjs?v=1')
            u.guide=await mod.prepare(0,deepBank,0)
          }
          await deepStart(u,{opening,seed:12345,version,route:version===3?0:-1})
          const entry=opening?focusOpenings[opening-1]:referenceEntry
          const raw=await ctx.decodeAudioData(await soundBytes(opening?'long/'+entry.file:'reference.mp3'))
          const output=await ctx.startRendering()
          const attack=opening===0?0:opening<=4?6:1
          let error=0,peak=0,head=0,body=0
          for(let c=0;c<2;c++){
            const y=output.getChannelData(c),x=raw.getChannelData(c)
            const offset=Math.round(entry.offset*sr),anchor=Math.round(u.anchor*sr)
            for(let i=0;i<9*sr;i++){
              const v=y[anchor+i]
              const pos=attack?Math.min(96,i*96/(attack*sr)):96
              const k=Math.floor(pos)
              const gain=fadeIn[k]+(fadeIn[Math.min(k+1,96)]-fadeIn[k])*(pos-k)
              error=Math.max(error,Math.abs(v-x[offset+i]*entry.gain*gain))
              peak=Math.max(peak,Math.abs(v))
              if(i<.5*sr)head+=v*v
              if(i>=6*sr)body+=v*v
            }
          }
          return {error,peak,delta:10*Math.log10(head*6/body),lead:u.bodyAt-u.anchor}
        }''', [version,i])
        print(i, result, flush=True)
        assert result['error'] < 1e-5 and 0.05 < result['peak'] < 0.65
        assert result['delta'] < -7 and result['lead'] >= 18
        if i==5:
            assert abs(result['lead']-(21.385 if version>=4 else 21.5))<1e-6
    page.reload()
    page.route('**/intro.mp3', lambda route: route.abort())
    page.click('#play')
    page.wait_for_function('unit?.deep&&!loading')
    assert page.evaluate('unit.opening===0&&unit.skipIntro')
    page.wait_for_function('ctx.currentTime>=unit.anchor+.5')
    assert page.evaluate('unit.entrance.gain.value>0&&unit.entrance.gain.value<.45')
    page.wait_for_function('ctx.currentTime>unit.anchor+6.1')
    assert page.evaluate('unit.entrance.gain.value===1')
    print('Missing intro fades to unity', flush=True)
    browser.close()
