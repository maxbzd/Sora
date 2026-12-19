"""The explicit full canvas must survive pointer activity and preserve playback."""
import sys
from playwright.sync_api import sync_playwright
url=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio'])
    p=b.new_page(viewport={'width':1440,'height':900})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(8000)
    p.goto(url+'?mode=12')
    p.click('#play')
    p.wait_for_function('clocks[12]>1')
    p.click('#cinema')
    p.wait_for_function('document.fullscreenElement && !document.body.classList.contains("hint")')
    for x,y in [(270,256),(360,210),(415,314)]:
        p.mouse.click(x,y)
    assert not p.is_visible('#current') and not p.is_visible('#play')
    assert p.evaluate('playing && mainIndex()===12 && space.offsetHeight===innerHeight')
    p.mouse.move(1375,45)
    p.click('#restore')
    p.wait_for_function('!document.fullscreenElement && playing')
    p.keyboard.press('h')
    p.wait_for_function('document.fullscreenElement')
    p.keyboard.press('Escape')
    p.wait_for_selector('#play')
    p.wait_for_function('!document.fullscreenElement')
    p.evaluate('Object.defineProperty(document,"fullscreenEnabled",{value:false})')
    p.click('#cinema')
    p.wait_for_selector('#current',state='hidden')
    p.keyboard.press('h')
    assert p.is_visible('#play')
    p.keyboard.press("h")
    p.keyboard.press("m")
    p.wait_for_selector("#collection")
    p.keyboard.press("Escape")
    assert p.is_visible("#play")
    assert not errors,errors
    print('Fullscreen, pointer, restore, Escape, shortcut and embedded fallback passed')
    b.close()
