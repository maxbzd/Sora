"""Check repaired scenario intros against real MP3 decodes at both common rates."""
from playwright.sync_api import sync_playwright


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
        args=['--no-sandbox','--mute-audio','--disable-gpu'])
    page = browser.new_page(reduced_motion='reduce')
    for rate in (44100,48000):
        page.goto('http://localhost:3000/design/')
        files=page.evaluate("Object.keys(scenarioClicks)")
        assert len(files)==12
        for file in files:
            result=page.evaluate("""async ([sr,file])=>{
              ctx=new OfflineAudioContext(2,sr,sr)
              const t=groups.flatMap(g=>g.takes).find(a=>a.file===file),k=Math.round(.003*sr)
              const raw=await ctx.decodeAudioData(await (await fetch('../studio/audio/'+t.file)).arrayBuffer())
              const clean=await sample(t,false)
              const spots=scenarioClicks[file].map(t=>Math.round(t*sr))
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
            }""",[rate,file])
            print(rate,file,len(result['tests']),max(b/a for a,b in result['tests']),flush=True)
            assert result['outside']==0 and result['tests']
            if file=='Anxiety-Relief-01.mp3':
                assert len(result['tests'])==8
            assert all(a>.002 and b<a*.1 for a,b in result['tests']),result
    browser.close()
