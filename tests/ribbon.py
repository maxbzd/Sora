"""Direct scene changes, wraparound, fast reversals, labels and touch-sized scrolling."""
from playwright.sync_api import sync_playwright
import sys
url=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio'])
    p=b.new_page(viewport=dict(width=1440,height=900))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(15000)
    p.goto(url)
    p.wait_for_selector('#modes [aria-pressed=true]')
    p.hover('#modes [data-index="12"]')
    assert p.inner_text('#modeHint')=='Сон'
    assert p.evaluate('mainIndex()===0 && !playing')
    p.mouse.wheel(0,110)
    p.wait_for_function('mainIndex()===1')
    for key in ['Left','Left','Right','Left','Right','Right','Left']:
        p.keyboard.press('Arrow'+key)
    p.wait_for_function("mainIndex()===0 && weights[0]===1")
    assert p.locator('#modes [aria-pressed=true]').count()==1
    p.set_viewport_size(dict(width=390,height=844))
    p.keyboard.press('ArrowLeft')
    p.wait_for_function("mainIndex()===15 && document.querySelector('#modes [aria-pressed=true]').getBoundingClientRect().right<=innerWidth")
    p.click('#modes [data-index="12"]')
    assert p.evaluate('mainIndex()===12 && !playing')
    p.click('#play')
    p.wait_for_function('mainIndex()===12 && playing && !loading')
    p.click('#modes [data-index="13"]')
    p.wait_for_function('mainIndex()===13 && playing && !loading && unit.serial===revision')
    assert not p.is_visible('#collection')
    assert not errors,errors
    print('Ribbon, wheel, fast switching, wraparound and mobile audio passed')
    b.close()
