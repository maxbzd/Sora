"""Simulate a slow response, a network failure and two types of mini-player."""
from playwright.sync_api import Error, sync_playwright
import sys

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox','--mute-audio'])
    p = b.new_page(viewport={'width': 1440, 'height': 900})
    p.set_default_timeout(13000)
    errors = []
    p.on('pageerror', lambda err: errors.append(str(err)))
    p.goto(url + '?mode=0')
    p.evaluate("focusProfile='recording'")
    p.wait_for_selector('#launch',state='detached')
    p.hover('#play')
    p.wait_for_timeout(400)
    assert p.locator('[title]').count()==0
    assert p.get_attribute('#play','aria-label')=='Играть'
    assert p.locator('#play').evaluate('e=>getComputedStyle(e).backgroundColor')=='rgb(244, 244, 244)'
    pending = []
    p.route('**/reference.mp3', lambda route: pending.append(route))
    p.click('#play')
    p.wait_for_selector('#play.pending')
    p.wait_for_function('''()=>{
        const el=document.querySelector('#play')
        const ring=el.querySelector('svg')
        return getComputedStyle(ring).opacity==='1' &&
          ring.getBoundingClientRect().width>el.clientWidth*.7 &&
          getComputedStyle(el,'::after').clipPath!=='none'
    }''')
    p.click('#play')
    assert p.evaluate('!playing && !loading && !unit')
    pending.pop().abort()
    p.wait_for_timeout(250)
    assert not p.is_visible('#problem')
    p.click('#play')
    p.wait_for_selector('#play.pending')
    pending.pop().abort()
    p.wait_for_selector('#problem')
    p.click('#mute')
    assert p.is_visible('#problem') and p.evaluate('level===0')
    p.click('#mute')
    p.unroute('**/reference.mp3')
    p.click('#problem button')
    p.wait_for_function('playing && !loading && unit?.original')
    assert not p.is_visible('#problem')
    assert p.get_attribute('#play','aria-label')=='Пауза'
    assert p.locator('[title]').count()==0
    p.wait_for_function('document.body.classList.contains("listening")')
    assert p.locator('.transport').evaluate("e=>getComputedStyle(e).pointerEvents==='none'")
    p.mouse.move(10,10)
    p.wait_for_function('!document.body.classList.contains("listening")')
    p.click('#play')
    print('Loading, cancellation, persistent error, retry and idle reveal passed')

    for fallback in (False, True):
        if fallback:
            p.evaluate('delete window.documentPictureInPicture')
        with p.context.expect_page() as mini:
            p.keyboard.press('p')
        window = mini.value
        window.on('pageerror', lambda err: errors.append(str(err)))
        window.set_viewport_size(dict(width=344,height=274))
        assert window.inner_text('strong')=='Фокус'
        assert window.locator('[title]').count()==0
        assert window.get_attribute('button:last-child','aria-label')=='Играть'
        window.click('button:last-child')
        p.wait_for_function('playing && unit && !loading')
        window.wait_for_function("document.querySelector('small').innerText==='Играет'")
        window.wait_for_function("""()=>{
           const c=document.querySelector('canvas')
           return c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===0&&v>40)
        }""")
        window.click('button:last-child')
        p.wait_for_function('!playing')
        with window.expect_event('close'):
            try:
                window.click('button:first-of-type')
            except Error:
                # A popup can close before the click is acknowledged.
                if not window.is_closed():
                    raise
        p.wait_for_function('!playing')
    assert not errors, errors
    print('Mini-player rendering and remote controls with native API and popup fallback passed')
    b.close()
