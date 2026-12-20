"""Run with the private bank on the local server. No account or microphone required."""
import os
import wave
from array import array
from pathlib import Path

from playwright.sync_api import sync_playwright

base='http://localhost:3000/design/?scenarios=1'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',
                         args=['--no-sandbox','--disable-gpu','--mute-audio'])
    p=b.new_page(reduced_motion='reduce')
    errors=[]
    p.on('pageerror',lambda err:errors.append(str(err)))
    p.goto(base)
    print(p.evaluate("""()=>{
      let checked=0
      for(const id of [19,29,30])for(let min=1;min<=120;min++){
        const seconds=60*min, route=scenePlan(id,seconds)
        const spec=sceneBanks[id]
        if(route[0].index!==0||route.at(-1).index!==spec.seconds.length-1||
           route.at(-1).at>seconds-18||route.at(-1).at+spec.seconds.at(-1)<seconds-3)
          throw Error('Bad ending '+id+' '+min)
        for(let j=1;j<route.length;j++){
          const a=route[j-1],z=route[j]
          if(a.index===z.index||z.at-a.at<10||z.at-a.at>spec.seconds[a.index]-8.9)
            throw Error('Invalid transition '+id+' '+min)
        }
        checked++
      }
      return checked
    }"""),'plans checked',flush=True)
    for i in (19,29,30):
        p.goto(base+'&scenario='+str(i))
        p.wait_for_selector('#duration')
        p.click('.primary')
        p.wait_for_function('unit?.route && !loading')
        p.evaluate('async()=>{await unit.pending}')
        assert p.evaluate('unit.sources.length===3&&!unit.sceneFallback')
        p.click('#play')
        p.wait_for_function("!playing && ctx.state==='suspended'")
        p.click('#play')
        p.wait_for_function("playing && ctx.state==='running'")
        assert p.evaluate('timed()&&unit.buffers.size===1')
        print('start, pause and resume',i,flush=True)
    p.goto(base)
    p.route('**/scenario-bank/**', lambda route:route.abort())
    p.evaluate('begin(19,3)')
    p.wait_for_function('unit?.sceneFallback')
    assert p.evaluate('playing&&unit.sources.length===1&&unit.sources[0].loop')
    print('missing bank fallback passed',flush=True)
    p.unroute('**/scenario-bank/**')
    p.wait_for_function('!unit.sceneFallback&&unit.sources.length===3')
    print('recovered from interrupted fetch',flush=True)
    for i in (19,29,30):
        p.goto(base)
        p.evaluate("v=>window.checkClips=v",bool(os.getenv("SONA_CHECK_CLIPS")))
        result=p.evaluate("""async i=>{
          const sr=48000,seconds=180
          ctx=new OfflineAudioContext(2,sr*seconds,sr)
          const item={i,t:groups[i].takes[0],minutes:3}
          const u={bus:ctx.createGain(),serial:revision,startup:new AbortController(),sources:[]}
          u.bus.connect(ctx.destination)
          await sessionSound(u,item)
          // Suspend the audio clock after each overlap while the test fetches
          // the next real file. Network time must not race offline rendering.
          await u.pending
          const checkpoints=u.route.slice(0,-1).map(x=>ctx.suspend(x.at+9))
          const render=ctx.startRendering()
          for(const point of checkpoints){
            await point
            await new Promise(r=>setTimeout(r,50))
            await u.pending
            if(u.sceneFallback)throw Error(u.sceneFallback)
            await ctx.resume()
          }
          const out=await render
          if(window.checkClips){
            const left=out.getChannelData(0),right=out.getChannelData(1)
            const clips=u.route.map(({at})=>{
              const a=Math.round(at*sr)
              const mono=new Int16Array(8*sr/4)
              for(let k=0;k<mono.length;k++){
                let mix=0
                for(let c=0;c<4;c++)mix+=left[a+4*k+c]+right[a+4*k+c]
                mono[k]=Math.round(mix*32767/8)
              }
              return Array.from(mono)
            })
            window.testClips=clips
          }
          let peak=0,quiet=1,worst=0
          for(let ch=0;ch<2;ch++){
            const x=out.getChannelData(ch)
            let sum=0
            for(let n=0;n<x.length;n++){
              peak=Math.max(peak,Math.abs(x[n]))
              sum+=x[n]*x[n]
              if(n%4800===4799){
                if(n>sr)quiet=Math.min(quiet,Math.sqrt(sum/4800))
                sum=0
              }
              if(n>sr&&n<x.length-1)worst=Math.max(worst,Math.abs(x[n-1]+x[n+1]-2*x[n]))
            }
          }
          return {peak,quiet,worst,route:u.route,cache:[...u.buffers.keys()]}
        }""",i)
        if os.getenv('SONA_CHECK_CLIPS'):
            folder=Path('scratch/scenarios')
            folder.mkdir(exist_ok=True,parents=True)
            for j in range(len(result['route'])):
                pcm=array('h',map(int,p.evaluate('n=>window.testClips[n]',j)))
                with wave.open(str(folder/f'{i}-join-{j}.wav'),'wb') as f:
                    f.setparams((1,2,12000,len(pcm),'NONE',''))
                    f.writeframes(pcm.tobytes())
        print(i,result,flush=True)
        assert .01<result['peak']<.82 and result['quiet']>.0001
        assert len(result['cache'])<=3 and result['route'][-1]['index'] in result['cache']
    assert not errors,errors
    b.close()
