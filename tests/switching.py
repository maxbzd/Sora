"""Interrupt Focus loads, including a saved session and a missing Opus file."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox','--mute-audio'])
    page = browser.new_page(reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(15000)
    page.goto('http://localhost:3000/?mode=9')
    page.click('#play')
    page.wait_for_function('unit?.shapeClip&&!loading')
    page.evaluate("""()=>{
      const orig=window.fetch
      window.cancelled=0
      window.calls=[]
      window.stall=true
      window.fetch=(url,opts)=>{
        calls.push(url)
        if(url.endsWith('/intro.mp3')&&stall){
          stall=false
          return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>{
            cancelled++
            reject(opts.signal.reason)
          }))
        }
        if(url.endsWith('.opus')&&!window.missing&&!stall&&cancelled){
          window.missing=url
          return Promise.resolve(new Response('',{status:404}))
        }
        return orig(url,opts)
      }
    }""")
    page.click('#modes [data-index="0"]')
    page.wait_for_function('loading&&!stall')
    page.wait_for_selector('#play.pending')
    assert page.get_attribute('#play','aria-busy')=='true'
    page.click('#play')
    page.wait_for_function('cancelled===1 && ctx.state==="suspended"')
    assert page.evaluate('!unit&&!playing&&!loading')
    page.click('#play')
    page.wait_for_function('playing&&!loading&&unit?.deep&&unit.serial===revision')
    page.wait_for_function('window.missing && calls.some(x=>x.includes("compat/"))')
    assert page.evaluate("""mainIndex()===0 && !unit.shapeClip && !needsMP3 &&
        calls.includes(missing.replace('long/','compat/').replace('.opus','.mp3'))""")
    assert page.get_attribute('#play','aria-busy')!='true'
    # Saved-session controls belong to Classic. Exercise the same audio API in Horizon.
    page.evaluate('stall=true;resetClock(25,true);void start({seed:52120651},true)')
    page.wait_for_function('loading&&!stall')
    page.click('#play')
    page.wait_for_function('cancelled===2 && ctx.state==="suspended"')
    page.click('#play')
    page.wait_for_function('unit?.deep&&!loading&&unit.seed===52120651&&limit===25&&!armed')
    page.evaluate('window.keep=unit')
    page.click('#play')
    page.wait_for_function('ctx.state==="suspended"')
    page.click('#play')
    page.wait_for_function('ctx.state==="running"')
    assert page.evaluate('keep===unit&&unit.serial===revision')
    assert not errors, errors
    print('Interrupted switches, fallback recording, fixed session and normal resume passed')
    browser.close()
