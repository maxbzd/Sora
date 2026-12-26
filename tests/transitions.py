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
      function go(id){
        const pair=identity+'>'+id
        selectMode(id,false)
        lines=0
        step(45)
        check(weave.active&&lines===16,'missing contours '+pair+' '+lines)
        for(let i=0;i<6;i++)step()
        check(weave.active,'ended too soon')
        for(let i=0;i<9;i++)step()
        check(!weave.active&&weights[id]===1&&weights.filter(Boolean).length===1,'did not settle')
        seen.add(pair)
      }
      // Walk out and back for each unordered pair. The last trip advances
      // the origin, so each directed edge is included exactly once.
      for(let i=0;i<modes.length-1;i++){
        for(let j=i+2;j<modes.length;j++){go(modes[j]);go(modes[i])}
        go(modes[i+1])
      }
      for(let i=modes.length-2;i>=0;i--)go(modes[i])
      for(const i of [1,6,12,13,12,0,1,0,1,6,33]){
        selectMode(i,false)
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
    print('272 mode transitions, rapid retargeting and reduced motion passed')
    browser.close()
