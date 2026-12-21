"""Exercise the nine noise presets, the ripple, immersive mode and pause."""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio'])
    p=b.new_page(viewport={'width':1440,'height':900})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
    p.goto(url+'?mode=11')
    p.wait_for_function('identity===11 && entrance===2')
    p.click('#play')
    p.wait_for_function('playing && f1>0 && clocks[11]>.5')
    p.click('#modeOptions')
    assert p.locator('.chips button').count()==9
    for i in range(9):
        p.locator('.chips button').nth(i).click()
        p.wait_for_function(f'record.t.n==={i+1} && !loading && playing')
    p.click('#close')
    p.mouse.move(680,320)
    p.mouse.move(980,340,steps=12)
    p.keyboard.press('h')
    p.wait_for_function('immersion===1')
    p.keyboard.press('h')
    p.wait_for_function('immersion===0')
    p.click('#play')
    p.wait_for_function('!playing && energy===0')
    frozen=p.evaluate('canvas.toDataURL()')
    p.mouse.move(525,320)
    p.wait_for_timeout(180)
    assert p.evaluate('canvas.toDataURL()')==frozen
    p.click('#modeOptions')
    p.locator('.chips button').nth(5).click()
    p.click('#close')
    assert p.evaluate('canvas.toDataURL()')!=frozen
    p.set_viewport_size({'width':390,'height':844})
    p.wait_for_function('width===390')
    assert not errors,errors
    b.close()
    print('Nine noise presets, playback, cinema, pause and resize passed')
