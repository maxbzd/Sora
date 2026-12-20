"""Check the repaired stereo intro against real MP3 decodes at both common rates."""
from playwright.sync_api import sync_playwright


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
        args=['--no-sandbox','--mute-audio','--disable-gpu'])
    page = browser.new_page(reduced_motion='reduce')
    for rate in (44100,48000):
        page.goto('http://localhost:3000/design/')
        result = page.evaluate("""async sr=>{
          ctx=new OfflineAudioContext(2,sr,sr)
          const t=groups[19].takes[0],k=Math.round(.003*sr)
          const raw=await ctx.decodeAudioData(await (await fetch('audio/'+t.file)).arrayBuffer())
          const clean=await sample(t,false)
          const spots=reliefClicks.map(t=>Math.round(t*sr))
          const tests=spots.map(()=>[0,0])
          let outside=0
          for(let c=0;c<2;c++){
            const x=raw.getChannelData(c),y=clean.getChannelData(c)
            for(let i=0;i<x.length;i++)x[i]*=t.gain
            let j=0
            for(let i=1;i<x.length-1;i++){
              if(i>spots[j]+k)j++
              if(j>=spots.length||i<spots[j]-k){
                if(x[i]!==y[i])outside++
                continue
              }
              tests[j][0]=Math.max(tests[j][0],Math.abs(x[i-1]-2*x[i]+x[i+1]))
              tests[j][1]=Math.max(tests[j][1],Math.abs(y[i-1]-2*y[i]+y[i+1]))
            }
          }
          return {outside,tests}
        }""",rate)
        print(rate,result,flush=True)
        assert result['outside']==0 and len(result['tests'])==8
        assert all(a>.002 and b<a*.1 for a,b in result['tests'])
    browser.close()
