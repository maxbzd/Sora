"""Check the listening view, the collections and the actual audio graph."""
from playwright.sync_api import sync_playwright
import sys

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox', '--mute-audio'])
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    page.set_default_timeout(15000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    assert page.evaluate("getComputedStyle(document.body).backgroundColor === 'rgb(0, 0, 0)'")
    assert not page.locator('#looks,#scenarios,#backdrop,.side').count()
    page.click('#followingMode')
    assert page.evaluate('mainIndex()===1 && !playing')
    page.keyboard.press('ArrowLeft')
    assert page.evaluate('mainIndex()===0 && !playing')
    page.click('#play')
    page.wait_for_function('playing && !loading && unit?.original')
    page.evaluate('window.prevUnit=unit')
    page.click('#mixer')
    assert not page.locator('[data-sky],#compare').count()
    page.evaluate("localStorage.setItem('sona.landscape','original')")
    page.keyboard.press('Escape')
    page.keyboard.press('m')
    assert page.is_visible('#collection')
    assert not page.locator('#purposes,.sounds').count()
    assert page.locator('#modes button').count()==16
    assert page.locator('.sessions button').count()==17
    assert page.locator('.sessions svg.sceneArt').count()==3
    assert page.evaluate('collection.scrollHeight===collection.clientHeight')
    page.focus('.sessions [data-index="16"]')
    page.keyboard.press('ArrowRight')
    assert page.evaluate('document.activeElement.dataset.index==="19"')
    page.keyboard.press('Enter')
    assert page.input_value('#duration')=='10'
    page.keyboard.press('ArrowRight')
    assert page.input_value('#duration')=='11'
    page.keyboard.press('Escape')
    assert page.evaluate('document.activeElement.dataset.index==="19"')

    ids=page.locator('[data-index]').evaluate_all('els=>els.map(el=>+el.dataset.index)')
    assert sorted(ids)==list(range(33))
    assert page.evaluate('playing&&unit===prevUnit')
    page.keyboard.press('Escape')
    page.click('[data-index="12"]')
    page.wait_for_function('mainIndex()===12 && playing&&!loading&&unit.serial===revision')
    assert page.get_attribute('[data-index="12"]','aria-pressed')=='true'
    page.click('#allModes')
    page.click('[data-index="16"]')
    page.keyboard.press('Escape')
    assert page.is_visible('[data-index="16"]')
    page.click('[data-index="16"]')
    assert page.input_value('#duration')=='50'
    page.click('.presets [value="25"]')
    page.click('.primary')
    page.wait_for_function('timed() && playing && !loading && unit?.serial===revision && limit===25')
    page.click('#allModes')
    assert page.evaluate('document.querySelector(".sessions [aria-current=true] small").innerText === document.querySelector("#remain").innerText')
    page.keyboard.press('Escape')
    page.click('#mixer')
    page.get_by_text('Настроить сценарий',exact=True).click()
    assert page.input_value('#duration')=='25'
    page.click('#dismiss')
    page.click('#play')
    assert not page.is_visible('#previousMode')
    page.keyboard.press('ArrowLeft')
    assert page.evaluate('!playing && timed() && limit===25')
    page.click('#allModes')
    page.click('.resumeRow')
    assert page.evaluate('!playing&&!timed()&&!limit')
    page.click('#allModes')
    page.click('#library')
    assert page.is_visible('#content .choices')
    page.keyboard.press('Escape')
    assert page.is_visible('#collection')
    page.keyboard.press('Escape')
    page.reload()
    assert not page.locator('#land,#air').count()
    for x,y in [(320,568),(390,844),(667,375),(768,1024),(900,650),(1280,720),(1920,1080)]:
        page.set_viewport_size({'width':x,'height':y})
        page.click('#allModes')
        assert page.evaluate('collection.scrollWidth<=collection.clientWidth+1'), (x,y)
        page.click('#dismiss')
        assert page.evaluate('document.querySelector("#modes").getBoundingClientRect().bottom<=document.querySelector("#play").getBoundingClientRect().top'), (x,y)
    assert not errors, errors
    browser.close()
    print('Player, 33 choices, live switch, timed session, settings, keyboard and responsive widths passed')
