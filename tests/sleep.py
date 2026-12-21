"""Sleep & Wake Up — silent gallery, live playback, dawn and quiet mode."""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000/design/'
ids = [29, 22, 23, 31, 20]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox', '--mute-audio'])
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    page.set_default_timeout(16000)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))

    def thumbnails():
        return page.locator('.sleepGallery canvas').evaluate_all('els=>els.map(el=>el.toDataURL())')

    page.goto(url + '?menu=sleep')
    page.wait_for_selector("#collection[open]")
    assert page.inner_text('#collectionTitle') == 'Сон и пробуждение'
    assert page.locator('.sleepGallery button').evaluate_all('els=>els.map(el=>+el.dataset.index)') == ids
    frames = thumbnails()
    page.wait_for_timeout(300)
    assert len(set(frames)) == 5 and all(a != b for a, b in zip(frames, thumbnails()))
    assert page.evaluate('!unit && !playing')
    page.click('.sleepGallery [data-index="29"]')
    assert page.inner_text('#planTitle') == 'Дневной сон'
    page.keyboard.press('Escape')
    assert page.evaluate('document.activeElement.dataset.index==="29"')

    for i in ids:
        current = page.evaluate('unit?.serial')
        group = ".sleepGallery" if i == ids[0] else ".sessions"
        page.click(f'{group} [data-index="{i}"]')
        assert page.is_visible('.planIntro canvas') and page.evaluate('unit?.serial') == current
        if i in (22, 29):
            assert page.locator('.presets button').all_inner_texts() == ['10','15','20','25','30']
            page.fill('#minuteEntry','5')
        else:
            page.click('.presets [value="5"]')
        page.click('.primary')
        page.wait_for_function(f'identity==={i} && !loading && !armed && playing && clocks[{i}]>.38 && f1>0')
        assert page.evaluate('timed() && record.minutes===5 && unit.serial===revision')
        if i == 23:
            page.keyboard.press('h')
            page.wait_for_function('immersion===1 && entrance===2')
            page.keyboard.press('h')
            page.wait_for_function('immersion===0')
            page.click('#play')
            page.wait_for_function('!playing && energy===0')
            frozen = page.evaluate('[clocks[23],canvas.toDataURL()]')
            page.wait_for_timeout(240)
            assert frozen == page.evaluate('[clocks[23],canvas.toDataURL()]')
            page.click('#play')
            page.wait_for_function(f'clocks[23]>{frozen[0]+.15}')
        if i == 31:
            page.wait_for_function('entrance===2')
            # Beyond the audio loop and initial sunrise, the disk continues
            # to climb over the selected five minutes. Sample an isolated pen.
            page.evaluate("""()=>{
              const pen=document.createElement('canvas').getContext('2d')
              const draw=scenarioIllustrations(pen)[31]
              const arc=pen.arc.bind(pen)
              let y
              pen.arc=(x,cy,r,...rest)=>{
                if(r>.4&&r<.6)y=cy
                arc(x,cy,r,...rest)
              }
              function sun(t){y=undefined;draw(t);return y}
              const start=sun(45),mid=sun(150),end=sun(300)
              if(!(start>mid+.05 && mid>end+.05))throw Error('sunrise stopped or restarted')
            }""")
        if i != ids[-1]:
            page.keyboard.press('m')

    page.emulate_media(reduced_motion='reduce')
    page.set_viewport_size({'width': 320, 'height': 640})
    page.goto(url + '?menu=sleep')
    page.wait_for_selector("#collection[open]")
    assert page.evaluate('collection.scrollWidth===collection.clientWidth')
    frames = thumbnails()
    page.wait_for_timeout(300)
    assert len(set(frames)) == 5 and frames == thumbnails()
    page.click('.sleepGallery [data-index="20"]')
    page.click('.primary')
    page.wait_for_function('identity===20 && playing && !loading')
    assert page.evaluate('still && clocks[20]===0 && entrance===2')
    assert not errors, errors
    browser.close()
    print('Sleep & Wake Up gallery, playback, pause, dawn and reduced motion passed')
