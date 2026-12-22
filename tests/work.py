"""Live session controls and frame continuity for the six Focus & tasks scores."""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox', '--mute-audio'])
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url + '?menu=scenarios')
    page.wait_for_selector("#collection[open]")
    page.set_default_timeout(16000)
    ids = page.locator('.sessions section:first-child button').evaluate_all('rows=>rows.map(el=>+el.dataset.index)')
    assert ids == [16, 17, 18, 28, 26, 25]

    def thumbnail():
        return page.locator('.planIntro canvas').evaluate('el=>el.toDataURL()')

    for i in ids:
        original = page.evaluate('unit?.serial')
        page.click(f'.sessions [data-index="{i}"]')
        preview = thumbnail()
        page.wait_for_timeout(180)
        assert preview != thumbnail() and page.evaluate('unit?.serial') == original
        if i==18:
            page.fill('#workTime','5')
            page.fill('#cycleCount','1')
        else:
            page.click('.presets [value="5"]')
        page.click('.primary')
        page.wait_for_function(f'identity==={i} && playing && !loading && !armed && clocks[{i}]>.4 && f1>0')
        assert page.evaluate('(timed()||sequences.focus) && record.minutes===5 && unit.serial===revision')
        if i == 18:
            assert page.evaluate('focusDuration===300')
            page.keyboard.press('h')
            page.wait_for_function('immersion===1 && entrance===2')
            page.keyboard.press('h')
            page.wait_for_function('immersion===0')
            page.click('#play')
            page.wait_for_function('!playing && energy===0')
            frozen = page.evaluate('[clocks[18],canvas.toDataURL()]')
            page.wait_for_timeout(200)
            assert frozen == page.evaluate('[clocks[18],canvas.toDataURL()]')
            page.click('#play')
            page.wait_for_function(f'clocks[18]>{frozen[0]+.2}')
            page.evaluate('finishClock()')
            page.wait_for_function('sequences.done && clocks[18]===300')
            page.click('#play')
            page.wait_for_function('playing && !loading && !armed && !sequences.done && clocks[18]<2')
            page.click('#progress')
            page.get_by_role('button',name='Завершить',exact=True).click()
        page.keyboard.press('m')
    page.keyboard.press('Escape')
    page.click('#play')
    page.wait_for_function('energy===0 && entrance===2')

    # Pixel deltas across the first and last poses catch flashing edges
    # even when individual frames have valid geometry.
    page.evaluate("""()=>{
      const draw=(i,t)=>{
        pen.save()
        pen.globalAlpha=1
        pen.fillStyle='#000'
        pen.fillRect(-cx,-cy,width,height)
        pen.scale(r,r)
        pen.lineCap='round'
        pen.strokeStyle=pen.fillStyle='#fff'
        pictures[i](t)
        pen.restore()
        return pen.getImageData(0,0,width,Math.round(height*.64)).data
      }
      opacity=1; entering=2
      const seams=[[16,4.03],[17,19.27],[18,15],[18,60],[25,9.38*.49],[26,7.96],[28,6.8]]
      for(const [i,t] of seams){
        const a=draw(i,t-.000001),b=draw(i,t+.000001)
        let lit=0,changed=0
        for(let k=0;k<a.length;k+=4){
          lit+=a[k]
          changed+=Math.abs(a[k]-b[k])
        }
        if(lit<10000||changed>lit*.01)throw Error(titles[i]+' visible seam '+changed+'/'+lit)
      }
    }""")
    page.goto(url + '?menu=work')
    page.wait_for_selector("#collection[open]")
    assert page.locator('.workGallery canvas').count() == 6
    assert page.evaluate('!playing && !unit')
    page.click('.workGallery [data-index="25"]')
    assert page.inner_text('#planTitle') == 'Домашние дела'
    page.keyboard.press('Escape')
    assert page.evaluate('document.activeElement.dataset.index==="25"')
    page.keyboard.press('Escape')
    assert page.locator('.sessions button').count() == 17
    page.emulate_media(reduced_motion='reduce')
    page.set_viewport_size({'width': 390, 'height': 844})
    page.goto(url + '?menu=scenarios')
    page.wait_for_selector("#collection[open]")
    page.click('.sessions [data-index="28"]')
    still = thumbnail()
    page.wait_for_timeout(220)
    assert still == thumbnail()
    page.click('.primary')
    page.wait_for_function('identity===28 && playing && !loading')
    assert page.evaluate('still && clocks[28]===0 && entrance===2')
    assert not errors, errors
    browser.close()
    print('All six work scores, silent previews, timer, pause, cinema, seams and reduced motion passed')
