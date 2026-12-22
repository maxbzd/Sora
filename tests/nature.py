"""Check wind response, recovery, live playback and the immersive meadow."""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio'])
    p=browser.new_page(viewport={'width':1440,'height':900})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    # Preview hosts can disallow <base>. The UI and audio must still resolve.
    def restrict_base(route):
        response=route.fetch()
        route.fulfill(response=response,headers={**response.headers,'Content-Security-Policy':"base-uri 'none'"})
    p.route(url+'?mode=10',restrict_base)
    p.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
    p.goto(url+'?mode=10')
    assert p.locator('#current').text_content()=='Природа'
    assert p.locator('#modes button').count()==17
    p.wait_for_function('identity===10 && entrance===2')
    p.evaluate("""()=>{
      // Isolate the brush from the underlying wind by sampling one pose.
      pen.save()
      pen.scale(r,r)
      const move=pen.moveTo.bind(pen),line=pen.lineTo.bind(pen)
      let tips=[]
      pen.moveTo=(x,y)=>tips.push(x)
      pen.lineTo=(x,y)=>{tips[tips.length-1]=x}
      const pose=()=>{
        tips=[]
        pictures[10](0,1/60)
        return tips
      }
      const original=pose()
      const delta=()=>Math.max(...pose().map((x,j)=>Math.abs(x-original[j])))
      dispatchEvent(new PointerEvent('pointermove',{clientX:cx,clientY:cy,isPrimary:true,pointerType:'mouse'}))
      for(let i=0;i<30;i++)pose()
      if(original.length<60||!(delta()>.1))throw Error('No local wind response')
      dispatchEvent(new PointerEvent('pointerout'))
      for(let i=0;i<80;i++)pose()
      if(!(delta()<.001))throw Error('Stems failed to settle')
      pen.moveTo=move;pen.lineTo=line
      pen.restore()
    }""")
    p.click('#play')
    p.wait_for_function('playing && f1>0 && clocks[10]>1')
    p.keyboard.press('h')
    p.wait_for_function('immersion===1 && clocks[10]>3')
    p.mouse.move(750,440)
    p.keyboard.press('h')
    p.wait_for_function('immersion===0')
    p.click('#play')
    p.wait_for_function('energy===0')
    paused=p.evaluate('clocks[10]')
    p.wait_for_timeout(250)
    assert p.evaluate('clocks[10]')==paused
    p.keyboard.press('ArrowRight')
    p.wait_for_function('identity===11')
    assert not errors,errors
    browser.close()
    print('Meadow brush, spring recovery, playback, immersion, pause and switch passed')
