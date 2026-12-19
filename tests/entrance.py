"""Verify both channels of all Focus openings, including a missing reference."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--no-sandbox', '--mute-audio', '--disable-gpu'])
    page = browser.new_page(reduced_motion='reduce')
    page.goto('http://localhost:3000/studio/')
    page.evaluate('init()')
    for i in range(7):
        result = page.evaluate('''async opening=>{
          const u={serial:revision,bus:ctx.createGain(),sources:[]}
          await deepStart(u,{opening,seed:12345,version:2})
          const entry=opening?focusOpenings[opening-1]:referenceEntry
          const output=u.sources[0].buffer
          const original=opening?await readDeep(entry):output
          if(!opening)window.firstTake=original
          const sr=ctx.sampleRate
          let error=0,peak=0,head=0,body=0
          for(let c=0;c<2;c++){
            const y=output.getChannelData(c),a=firstTake.getChannelData(c),b=original.getChannelData(c)
            const from=Math.round(entry.offset*sr),ref=Math.round(referenceEntry.offset*sr)
            for(let i=0;i<9*sr;i++){
              const v=y[from+i]*entry.gain
              if(i<2*sr)error=Math.max(error,Math.abs(v-a[ref+i]*referenceEntry.gain))
              if(i>=6*sr)error=Math.max(error,Math.abs(v-b[from+i]*entry.gain))
              peak=Math.max(peak,Math.abs(v))
              if(i<.5*sr)head+=v*v
              if(i>=6*sr)body+=v*v
            }
          }
          u.dead=true
          for(const s of u.sources)s.stop()
          return {error,peak,delta:10*Math.log10(head*6/body)}
        }''', i)
        print(i, result, flush=True)
        assert result['error'] < 1e-6 and 0.05 < result['peak'] < 0.65
        assert result['delta'] < -7
    page.reload()
    page.route('**/entrance.mp3', lambda route: route.abort())
    page.evaluate('localStorage.setItem("sona.starts.v1",JSON.stringify({used:[0,1,2,4,5,6]}))')
    page.click('#play')
    page.wait_for_function('unit?.deep&&!loading')
    assert page.evaluate('unit.opening===3&&!unit.hasEntrance')
    page.wait_for_function('ctx.currentTime>=unit.anchor+.5')
    assert page.evaluate('unit.entrance.gain.value>0&&unit.entrance.gain.value<.45')
    page.wait_for_function('ctx.currentTime>unit.anchor+6.1')
    assert page.evaluate('unit.entrance.gain.value===1')
    print('Missing entrance fades to unity', flush=True)
    browser.close()
