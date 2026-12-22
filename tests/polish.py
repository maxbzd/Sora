"""UI regressions for paused changes, timers, scenario returns and hidden controls."""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox', '--mute-audio'])
    p = browser.new_page(viewport={'width': 1440, 'height': 900})
    p.set_default_timeout(16000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.goto(url)
    click = p.click

    def ready():
        p.wait_for_function('playing && !loading && !armed && unit?.serial===revision')

    def open_title():
        box = p.locator('#modeTitle').bounding_box()
        p.mouse.click(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
        p.wait_for_selector('dialog[data-panel][open]')

    for i in [*range(16), 33]:
        click(f'#modes [data-index="{i}"]')
        assert p.evaluate('mainIndex()') == i
        click('#next')
        assert p.evaluate('!playing && !ctx')
        click('#toast button')
        assert p.evaluate('i => !playing && !ctx && mainIndex()===i', i)
    print('Paused selection and undo in all 17 modes passed')

    click('#modes [data-index="10"]')
    open_title()
    assert p.is_visible('[data-panel=nature]')
    click('#close')
    click('#modes [data-index="11"]')
    for width, height in [(667, 375), (1024, 576), (320, 568)]:
        p.set_viewport_size({'width': width, 'height': height})
        p.wait_for_function('''document.querySelector("#modeOptions").getBoundingClientRect().bottom <=
            document.querySelector("#quickTimer").getBoundingClientRect().top''')
    open_title()
    assert p.locator('.chips button').count() == 9
    assert p.evaluate('Array.from(document.querySelectorAll(".chips button")).every(b=>b.scrollWidth<=b.clientWidth)')
    click('#close')
    p.set_viewport_size({'width': 1366, 'height': 768})
    click('#quickTimer')
    p.fill('.timeInput input', '125')
    click('#content .primary')
    assert '2:05:00' in p.inner_text('#remain')
    click('#progress')
    p.fill('.timeInput input', '')
    p.keyboard.press('Tab')
    assert p.input_value('.timeInput input') == '125'
    click('#close')
    click('#allModes')
    click('.sessions [data-index="16"]')
    click('#collection .primary')
    ready()
    p.wait_for_function('room.elapsed() > 1')
    assert p.evaluate('''Math.abs(parseFloat(document.querySelector("#progress").style
        .getPropertyValue("--position"))*limit*.6 - room.elapsed()) < 1''')
    click('#progress')
    click('#content button:has-text("К режимам")')
    assert p.evaluate('mainIndex()===11 && !playing && armed && room.left()===7500')
    assert '2:05:00' in p.inner_text('#remain')
    click('#play')
    ready()
    p.wait_for_function('room.left()<7499')
    print('Title hit areas, small screen, hour display and timer restoration passed')

    click('#cinema')
    p.wait_for_function('!document.body.classList.contains("hint")')
    p.mouse.move(400, 300)
    p.wait_for_function('getComputedStyle(document.querySelector("#restore")).opacity>.8')
    click('#restore')
    assert p.is_visible('#play') and p.evaluate('playing')
    assert not errors, errors
    print('Pointer reveal and uninterrupted playback passed')
    browser.close()
