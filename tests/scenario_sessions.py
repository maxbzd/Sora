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
    ids=p.evaluate("Object.keys(sceneBanks).map(Number)")
    assert set(ids)==set(range(16,33))
    print(p.evaluate("""()=>{
      let checked=0
      for(const id of Object.keys(sceneBanks))for(let min=1;min<=120;min++)for(const pick of [0,.37,.999]){
        const seconds=60*min, route=scenePlan(id,seconds,()=>pick)
        const spec=sceneBanks[id]
        if(route[0].at<4||route[0].index!==0||route.at(-1).index!==spec.seconds.length-1||
           route.at(-1).at>seconds-(spec.fade??8)-10||route.at(-1).at+spec.seconds.at(-1)<seconds+2.5)
          throw Error('Bad ending '+id+' '+min)
        if(Number(id)===17&&route.slice(0,-1).some((part,j)=>part.index!==j%4))
          throw Error('Attention Boost order changed '+min)
        if(spec.outro&&min>=2){
          const expected=spec.outro.join()
          if(route.slice(-spec.outro.length).map(r=>r.index).join()!==expected||
             route.slice(0,-spec.outro.length).some(r=>spec.outro.includes(r.index)))
            throw Error('Misplaced release '+id+' '+min)
        }
        for(let j=1;j<route.length;j++){
          const a=route[j-1],z=route[j]
          if(spec.pulse){
            const ticks=(z.at+spec.pulse[z.index]-a.at-spec.pulse[a.index])/.15
            if(Math.abs(ticks-Math.round(ticks))>1e-6)throw Error('Off beat '+id+' '+min)
          }
          if(a.index===z.index||z.at-a.at<10||z.at-a.at>spec.seconds[a.index]-(spec.fade??8)-2.99)
            throw Error('Invalid transition '+id+' '+min)
        }
        checked++
      }
      return checked
    }"""),'plans checked',flush=True)
    for i in ids:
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
    for i in ids:
        p.goto(base)
        p.evaluate("v=>window.checkClips=v",bool(os.getenv("SONA_CHECK_CLIPS")))
        result=p.evaluate("""async i=>{
          const sr=48000,seconds=180,fade=sceneBanks[i].fade??8
          ctx=new OfflineAudioContext(2,sr*seconds,sr)
          const item={i,t:groups[i].takes[0],minutes:3}
          const u={bus:ctx.createGain(),serial:revision,startup:new AbortController(),sources:[]}
          u.bus.connect(ctx.destination)
          await sessionSound(u,item)
          // Suspend the audio clock after each overlap while the test fetches
          // the next real file. Network time must not race offline rendering.
          await u.pending
          const checkpoints=u.route.slice(0,-1).map(x=>ctx.suspend(x.at+fade+1))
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
              const mono=new Int16Array(fade*sr/4)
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
            // At 84.74000000000001 s the source and gain curve used to
            // round to different frames. Check both ends of every overlap.
            for(const {at} of u.route)for(const time of [at,at+fade]){
              const n=Math.round(time*sr)
              let edge=0,nearby=0
              for(let j=n-96;j<=n+96;j++){
                const d=Math.abs(x[j-1]+x[j+1]-2*x[j])
                if(Math.abs(j-n)<=2)edge=Math.max(edge,d)
                else nearby=Math.max(nearby,d)
              }
              if(edge>Math.max(.003,nearby*5))throw Error('Click '+i+' at '+time)
            }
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
