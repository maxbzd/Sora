"""Exercise the five Sona layouts against the real Studio audio graph."""
from playwright.sync_api import sync_playwright
import sys

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000/design/studies.html'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox', '--mute-audio'])
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    page.set_default_timeout(45000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url + '?compare')
    page.wait_for_function('''() => document.querySelectorAll('.compare img').length===5 &&
      [...document.querySelectorAll('.compare img')].every(img=>img.naturalWidth)''')
    page.locator('dialog img').first.click()
    page.focus('#dial')
    page.keyboard.press('ArrowDown')
    assert page.evaluate('level===.98')
    page.click('#play')
    page.wait_for_function('playing && !loading && unit?.original')
    page.evaluate('window.savedUnit=unit')
    for i in range(1, 6):
        page.keyboard.press(str(i))
        assert page.get_attribute('body', 'data-layout') == str(i)
        if i == 2:
            assert page.get_attribute('.mountains', 'data-sky') == 'original'
            for action, sky in [('ArrowDown','haze'), ('click','lake'), ('ArrowDown','peaks'),
                                ('ArrowDown','mist'), ('click','fjord'), ('ArrowDown','original'),
                                ('ArrowUp','fjord'), ('ArrowDown','original')]:
                if action == 'click':
                    page.click('#backdrop')
                else:
                    page.keyboard.press(action)
                assert page.get_attribute('.mountains', 'data-sky') == sky
                assert page.evaluate('savedUnit===unit && playing')
                assert page.evaluate('localStorage.getItem("sona.landscape")') == sky
        assert page.evaluate('savedUnit===unit && level===.98 && playing')
    page.click('#play')
    page.wait_for_function('!playing')
    picks = [('.bank [data-mode="1"]',1),('.side[data-dir="1"]',2),
             ('.matrix [data-mode="7"]',7),('.system [data-mode="12"]',12),
             ('.side[data-dir="-1"]',11)]
    for i, (key, target) in enumerate(picks, 1):
        page.keyboard.press(str(i))
        page.click(key)
        assert page.evaluate('mainIndex()') == target and not page.evaluate('playing')
    page.click('#scenarios')
    page.click('[data-index="16"]')
    page.click('.primary')
    page.wait_for_function('timed() && playing && !loading && unit?.serial===revision')
    page.evaluate('window.savedUnit=unit')
    for i in range(1, 6):
        page.keyboard.press(str(i))
        assert page.evaluate('timed() && unit===savedUnit && playing && limit===50')
    assert not errors, errors
    browser.close()
    print('Five layouts passed')
