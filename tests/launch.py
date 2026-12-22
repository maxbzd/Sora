"""Run tools/pack-player.py and serve web/ before testing the one-request player."""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000/design/start.html'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox', '--mute-audio'])
    page = browser.new_page(viewport={'width': 1366, 'height': 768})
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))

    def document_only(route):
        requests.append(route.request.resource_type)
        if route.request.resource_type == 'document':
            route.continue_()
        else:
            route.abort()

    page.route('**/*', document_only)
    page.add_init_script("""
        window.sawLogo = false
        function frame(){
            const hit = document.elementFromPoint(innerWidth/2, innerHeight/2)
            if (hit?.closest('#launch.visible') && !document.querySelector('dialog[open]'))
                window.sawLogo = true
            else if (!document.querySelector('dialog[open]')) requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
    """)
    page.goto(url + '?menu=sequences')
    page.wait_for_selector('.makeSequence')
    assert page.evaluate('window.sawLogo')
    assert page.locator('#modes button').count() == 17
    assert requests == ['document'], requests
    print('Intro appeared before the menu with all subrequests blocked')

    page.evaluate("localStorage.setItem('sona.resume',JSON.stringify({i:25,n:30,at:123}))")
    page.goto(url + '?menu=scenarios')
    page.wait_for_selector('.savedSession')
    assert 'Домашние дела' in page.inner_text('.resumeRow')
    for w,h in [(1366,768),(320,568)]:
        page.set_viewport_size({'width':w, 'height':h})
        finish = page.get_by_role('button', name='Завершить сеанс «Домашние дела»')
        finish.hover()
        assert finish.get_attribute('title') is None
        assert finish.evaluate('el => getComputedStyle(el).backgroundColor') == 'rgba(0, 0, 0, 0)'
        finish.click()
        assert not page.locator('.resumeRow').count()
        assert page.evaluate("!JSON.parse(localStorage.getItem('sona.resume')) && !playing")
        page.click('.savedSession.removed button')
        assert '27:57' in page.inner_text('.resumeRow')
    page.click('.savedSession .endSaved')
    page.reload()
    page.wait_for_selector('#collection[open]')
    assert not page.locator('.savedSession').count()
    assert not errors, errors
    print('Dismiss, undo and persistence of the saved session passed')
    page.unroute('**/*', document_only)
    page.click('#dismiss')
    page.click('#next')
    page.click('#play')
    page.wait_for_function('playing && !loading && unit?.deep')
    assert page.evaluate("typeof joins !== 'undefined'")
    assert not errors, errors
    print('Long Focus audio and transition data loaded on demand')
    browser.close()
