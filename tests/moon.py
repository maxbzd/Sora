"""Check Sleep's first ascent, pause, view changes and static alternative."""
from playwright.sync_api import sync_playwright
import sys

url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio'])
    page=browser.new_page(viewport={'width':1920,'height':1080})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url+'?mode=12')
    page.wait_for_function('identity===12 && document.body.classList.contains("lake")')
    page.hover('#play')
    page.wait_for_timeout(420)
    assert page.locator('#play').evaluate('el=>getComputedStyle(el).backgroundColor')=='rgb(238, 238, 238)'
    page.click('#play')
    page.wait_for_function('clocks[12]>4 && f0>0 && f2>0')
    page.click('#play')
    page.wait_for_function('energy===0')
    moment=page.evaluate('clocks[12]')
    page.wait_for_timeout(300)
    assert page.evaluate('clocks[12]')==moment
    page.click('#play')
    page.wait_for_function('clocks[12]>'+str(moment+.25))
    page.keyboard.press('ArrowRight')
    page.wait_for_function('identity===13 && !document.body.classList.contains("lake")')
    page.keyboard.press('ArrowLeft')
    # A reversal before the outgoing drawing fades keeps the same moon.
    page.wait_for_function('identity===12 && clocks[12]>'+str(moment))
    page.keyboard.press('ArrowRight')
    page.wait_for_function('identity===13 && weights[12]===0')
    page.keyboard.press('ArrowLeft')
    page.wait_for_function('identity===12 && clocks[12]>0 && clocks[12]<2')
    page.emulate_media(reduced_motion='reduce')
    page.reload()
    page.wait_for_function('still && identity===12')
    for w,h in [(1440,900),(1280,720),(667,375),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.wait_for_function('width==='+str(w)+' && frame===shape')
        assert page.evaluate('current.getBoundingClientRect().bottom<document.querySelector("#play").getBoundingClientRect().top')
    assert not errors,errors
    browser.close()
    print('Moonrise, live sound, pause, resume, re-entry and reduced motion passed')
