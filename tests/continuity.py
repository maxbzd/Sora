"""Check animation cadence, visible mix button and adaptive framing in cinema."""
import sys
from playwright.sync_api import sync_playwright
url=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio'])
    p=b.new_page(viewport=dict(width=1280,height=720))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(url+'?mode=12')
    p.click('#play')
    p.wait_for_function('playing && !loading && unit && clocks[12]>1')
    before=p.evaluate('[unit.serial,clocks[12]]')
    p.get_by_role('button',name='Новый вариант звука').click()
    p.wait_for_function(f'unit.serial>{before[0]} && !loading')
    assert p.evaluate('playing && mainIndex()===12 && entrance===2 && clocks[12]>'+str(before[1]))
    p.goto(url)
    p.wait_for_function('identity===12 && !playing')
    p.goto(url+'?mode=0')
    p.wait_for_function('identity===0')
    scale=p.evaluate('r')
    p.keyboard.press('h')
    p.wait_for_function('immersion===1')
    assert p.evaluate('r')==scale
    assert p.evaluate('sceneScale(5)>1.25 && sceneScale(16)>1.15 && sceneScale(13)===1')
    p.keyboard.press('h')
    p.wait_for_function('immersion===0 && expansion===0')
    assert p.evaluate('sceneScale(5)===1 && sceneScale(16)===1')
    assert not errors,errors
    p.add_init_script("window.requestAnimationFrame=()=>0")
    p.goto(url+'?mode=12')
    results=p.evaluate("""()=>{
      unit={serial:1};playing=true;loading=0
      let now=100
      render(now)
      return [60,90,120,144].map(hz=>{
        const start=clocks[12]
        let frames=0
        for(let i=0;i<hz;i++){
          const before=clocks[12]
          now+=1000/hz;render(now)
          if(clocks[12]>before)frames++
        }
        return [hz,frames,clocks[12]-start]
      })
    }""")
    for hz,frames,seconds in results:
        assert hz==frames and abs(seconds-1)<.003,results
    assert not errors,errors
    b.close()
    print('Mix, stable scale, and simulated refresh rates passed',results)
