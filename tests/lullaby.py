"""Check the hanging ornaments, constellation, music and reduced motion."""
from playwright.sync_api import sync_playwright
import sys

url=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio'])
    p=browser.new_page(viewport={'width':1440,'height':900})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(url+'?mode=15')
    p.wait_for_function('identity===15 && entrance===2')
    def glyph(i):
        return p.locator(f'#modes button[data-index="{i}"] path').first.get_attribute('d')
    assert glyph(14)!=glyph(15)
    p.evaluate("""()=>{
      const line=pen.lineTo.bind(pen),curve=pen.bezierCurveTo.bind(pen)
      let links=0,curves=0
      pen.lineTo=(x,y)=>{links++;line(x,y)}
      pen.bezierCurveTo=(...args)=>{curves++;curve(...args)}
      function measure(t){
        links=curves=0
        pen.save();pen.scale(r,r);pictures[15](t,1/60);pen.restore()
        if(curves!==16)throw Error('Missing star')
        return links
      }
      // The arcs and strings stay in place while the three links appear.
      const base=measure(0)
      if(measure(7)!==base+3 || measure(12)!==base)throw Error('Constellation timing')
      pen.lineTo=line;pen.bezierCurveTo=curve
      frame=-1
    }""")
    p.click('#play')
    p.wait_for_function('playing && clocks[15]>.5 && f1>0')
    p.mouse.move(650,325)
    p.keyboard.press('h')
    p.wait_for_function('immersion===1')
    p.mouse.move(810,420,steps=10)
    p.keyboard.press('h')
    p.wait_for_function('immersion===0')
    p.click('#play')
    p.wait_for_function('!playing && energy===0')
    frozen=p.evaluate('canvas.toDataURL()')
    p.wait_for_timeout(200)
    assert frozen==p.evaluate('canvas.toDataURL()')
    p.emulate_media(reduced_motion='reduce')
    p.reload()
    p.wait_for_function('still && identity===15')
    assert p.evaluate('clocks[15]===0 && entrance===2')
    assert not errors,errors
    browser.close()
    print('Lullaby glyph, stars, constellation, audio, cinema, pause and reduced motion passed')
