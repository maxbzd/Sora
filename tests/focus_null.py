"""Hold the two takes fixed and null-test the v5 and v6 Web Audio paths.

Run after tools/audio/extended.py, with web/ served on localhost:3000.
For each unique join replay both versions without optional layer processing.
"""
import json
from pathlib import Path

from playwright.sync_api import sync_playwright


def run():
    cases=json.loads(Path('scratch/extended/selection.json').read_text())
    assert len(cases)==12
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path='/usr/bin/chromium',
                             args=['--no-sandbox','--mute-audio','--disable-gpu'])
        page=b.new_page(reduced_motion='reduce')
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        for n,case in enumerate(cases):
            page.goto('http://localhost:3000/design/?engine=6')
            result=page.evaluate("""async ({from,a,b})=>{
              const sr=48000
              await loadFocus()
              const mod=await import('/studio/adaptive.mjs?v=1')
              const guide=await mod.prepare(0,deepBank,0)
              if(guide.profile.layers) throw Error('Expected dry comparison')
              const render=async (version,to)=>{
                const route=[from,to]
                FocusPlan.prototype.next=function(){
                  this.count++
                  return deepBank[route.shift()]
                }
                ctx=new OfflineAudioContext(2,73*sr,sr)
                const u={serial:revision,bus:ctx.createGain(),sources:[],replay:true,
                         guide:version===6?guide:null}
                u.bus.connect(ctx.destination)
                await deepStart(u,{seed:117,version,skip:true})
                const cue=u.sources.find(s=>!s.buffer),queue=cue.onended
                cue.onended=null
                await queue()
                if(u.pending||u.sources.filter(s=>s.buffer).length!==2||route.length)
                  throw Error('Missing transition')
                u.dead=true
                return await ctx.startRendering()
              }
              const result=[]
              for(const to of [a,b]){
                const old=await render(5,to),next=await render(6,to)
                let difference=0,peak=0,min=1
                for(let c=0;c<2;c++){
                  const x=old.getChannelData(c),y=next.getChannelData(c)
                  let energy=0
                  for(let k=42*sr;k<72*sr;k++){
                    difference=Math.max(difference,Math.abs(x[k]-y[k]))
                    peak=Math.max(peak,Math.abs(y[k]))
                    energy+=y[k]**2
                    if(k%4800===4799){
                      min=Math.min(min,Math.sqrt(energy/4800))
                      energy=0
                    }
                  }
                }
                result.push({from,to,difference,peak,min})
              }
              return result
            }""",case)
            print(n+1,result,flush=True)
            for row in result:
                assert row['difference']==0 and .01<row['peak']<.82 and row['min']>.0001
        assert not errors,errors
        b.close()


if __name__=='__main__':
    run()
