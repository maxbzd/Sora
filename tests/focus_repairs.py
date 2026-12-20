"""Check patched transients in both real browser decoders."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',
                               args=['--no-sandbox','--mute-audio','--disable-gpu'])
    page=browser.new_page()
    page.goto('http://localhost:3000/design/')
    results=page.evaluate("""async()=>{
      ctx=new OfflineAudioContext(2,48000,48000)
      await loadFocus()
      const samples=[]
      for(const id of [3,34,40,55]){
       const item=deepBank[id]
       const [start,end]=item.patches.at(-1)
       for(const mp3 of [false,true]){
        needsMP3=mp3
        const b=await readDeep(item)
        let diff=0
        for(let c=0;c<2;c++){
         const y=b.getChannelData(c)
         for(let i=start;i<end;i++)diff=Math.max(diff,Math.abs(y[i-1]-2*y[i]+y[i+1]))
        }
        samples.push([id,mp3,diff])
       }
      }
      return samples
    }""")
    assert len(results)==8 and all(err<.004 for _,_,err in results),results
    print('Maximum second difference across both channels',max(r[-1] for r in results))
    browser.close()
