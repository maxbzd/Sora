"""Exercise every directed mode change in Chromium, including interrupted draws."""
import sys

from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--no-sandbox', '--mute-audio', '--disable-gpu'])
    page = browser.new_page(viewport={'width': 960, 'height': 640})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url)
    page.wait_for_selector('#launch', state='detached')
    page.wait_for_function('identity===0 && !playing')
    result = page.evaluate("""()=>{
      // Step the actual renderer while keeping the audio transport paused.
      cancelAnimationFrame(scheduledFrame)
      window.requestAnimationFrame=()=>0
      const modes=horizonModes, seen=new Set()
      let time=last, lines=0
      const check=(ok,why)=>{if(!ok)throw Error(why+' at '+identity)}
      const trace=weave.trace
      weave.trace=(first,n,fn)=>{
        if(weave.taking){
          lines+=n
          trace(first,n,(i,u)=>{
            const [x,y]=fn(i,u)
            check(Number.isFinite(x)&&Number.isFinite(y),'invalid path')
            return [x,y]
          })
        }
      }
      function step(ms=125){
        last=time;cadence=debt=0
        render(time+=ms,true)
        check(weights.every(w=>w>=0&&w<=1),'bad opacity')
      }
      function choose(id){
        document.querySelector('#modes [data-index="'+id+'"]').click()
        check(mainIndex()===id,'button did not select '+id)
        check(!document.querySelector('.launch'),'detached icon over scene')
      }
      let entrances=0
      function go(id){
        const pair=identity+'>'+id
        choose(id)
        lines=0
        step(45)
        // Only related silhouettes should borrow strokes. The old universal
        // bridge forced every other drawing to its final frame immediately.
        const native=lines===0
        check(weave.active&&(native||lines===16),'partial contours '+pair+' '+lines)
        if(native)entrances++
        let before=phases[id]
        for(let i=0;i<6;i++){
          step()
          if(native)check(phases[id]>=before&&phases[id]<2,'skipped entrance '+pair)
          before=phases[id]
        }
        if(native)check(before>.25&&lines===0,'missing native movement '+pair)
        check(weave.active,'ended too soon')
        for(let i=0;i<9;i++)step()
        check(!weave.active&&phases[id]===2&&weights[id]===1&&weights.filter(Boolean).length===1,'did not settle')
        seen.add(pair)
      }
      // Walk out and back for each unordered pair. The last trip advances
      // the origin, so each directed edge is included exactly once.
      for(let i=0;i<modes.length-1;i++){
        for(let j=i+2;j<modes.length;j++){go(modes[j]);go(modes[i])}
        go(modes[i+1])
      }
      for(let i=modes.length-2;i>=0;i--)go(modes[i])
      check(entrances===244,'unexpected number of native transitions '+entrances)
      // Compare integrated light, not individual antialiased pixels. A
      // long wave used to double in brightness as it picked up the tones.
      const probe=document.createElement('canvas')
      probe.width=192;probe.height=96
      const ctx=probe.getContext('2d',{willReadFrequently:true})
      ctx.imageSmoothingQuality='medium'
      function light(){
        ctx.drawImage(canvas,0,0,960,480,0,0,192,96)
        const rgba=ctx.getImageData(0,0,192,96).data
        let sum=0
        for(let k=0;k<rgba.length;k+=4)sum+=rgba[k]
        return sum
      }
      for(const id of [1,33,1,12,0]){
        const pair=identity+'>'+id, samples=[light()]
        choose(id)
        do{
          step(1000/60)
          samples.push(light())
          check(samples.length<110,'stalled '+pair)
        }while(weave.active)
        const a=samples[0],b=samples.at(-1)
        check(Math.min(...samples)>.55*Math.min(a,b),'blackout '+pair)
        check(Math.max(...samples)<1.65*Math.max(a,b),'flash '+pair)
      }
      // Interrupt a morph at the midpoint, when the original pictures have
      // both faded. Its last strokes must survive until the new mode appears.
      choose(1)
      for(let i=0;i<6;i++)step()
      const mid=light(),samples=[]
      choose(6)
      do{step(1000/60);samples.push(light())}while(weave.active)
      check(Math.min(...samples)>.4*Math.min(mid,samples.at(-1)),'blank on interruption')
      choose(8)
      for(let i=0;i<5;i++)step()
      const partial=phases[8]
      choose(10);step(55)
      const retreat=phases[8]
      choose(8);step(40)
      check(partial<2&&phases[8]>=retreat&&phases[8]<2,'restarted interrupted crystal')
      for(const i of [1,6,12,13,12,0,1,0,1,6,33]){
        choose(i)
        step(45);step();step()
        check(weave.active,'interrupted transition')
      }
      still=true;step()
      check(!weave.active&&weights[33]===1,'motion preference ignored')
      selectMode(12,false);step()
      check(!weave.active&&weights[12]===1,'reduced motion')
      return [seen.size,modes.length]
    }""")
    assert result == [272, 17], result
    assert not errors, errors
    print('272 mode transitions, light levels, rapid retargeting and reduced motion passed')
    browser.close()
