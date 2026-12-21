"""Rest & care previews, session timing, canvas transitions and quiet playback."""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000/design/'
ids = [19, 30, 27, 24, 21, 32]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox', '--mute-audio'])
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    page.set_default_timeout(15000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))

    def thumbnails():
        return page.locator('.restGallery canvas').evaluate_all('items=>items.map(el=>el.toDataURL())')

    page.goto(url + '?menu=rest')
    page.wait_for_selector("#collection[open]")
    assert page.inner_text('#collectionTitle') == 'Отдых и забота'
    assert page.locator('.restGallery button').evaluate_all('items=>items.map(el=>+el.dataset.index)') == ids
    frames = thumbnails()
    page.wait_for_timeout(380)
    assert len(set(frames)) == len(ids) and all(a != b for a, b in zip(frames, thumbnails()))
    assert page.evaluate('!unit && !playing')
    page.click('.restGallery [data-index="27"]')
    assert page.inner_text('#planTitle') == 'Забота о себе'
    page.keyboard.press('Escape')
    assert page.evaluate('document.activeElement.dataset.index==="27"')
    page.keyboard.press('Escape')
    assert page.inner_text('#collectionTitle') == 'Сценарии'

    for i in ids:
        current = page.evaluate('unit?.serial')
        page.click(f'.sessions [data-index="{i}"]')
        assert page.is_visible('.planIntro canvas')
        assert page.evaluate('unit?.serial') == current
        page.click('.primary')
        page.wait_for_function(f'identity==={i} && !loading && !armed && playing && clocks[{i}]>.38 && f1>0')
        assert page.evaluate('timed() && unit.serial===revision')
        if i == 21:
            scale = page.evaluate('r')
            page.keyboard.press('h')
            page.wait_for_function('immersion===1 && entrance===2')
            assert scale == page.evaluate('r')
            page.keyboard.press('h')
            page.wait_for_function('immersion===0')
            page.click('#play')
            page.wait_for_function('!playing && energy===0')
            frozen = page.evaluate('[clocks[21],canvas.toDataURL()]')
            page.wait_for_timeout(250)
            assert frozen == page.evaluate('[clocks[21],canvas.toDataURL()]')
            page.click('#play')
            page.wait_for_function(f'clocks[21]>{frozen[0]+.15}')
        if i != ids[-1]:
            page.keyboard.press('m')

    # Compare both sides of a motion boundary, including a late breath.
    # Using an independent canvas keeps the live player's state untouched.
    page.evaluate("""()=>{
      const c=document.createElement('canvas')
      c.width=720; c.height=312
      const p=c.getContext('2d'), art=scenarioIllustrations(p,true)
      p.setTransform(130,0,0,130,360,156)
      p.fillStyle=p.strokeStyle='#fff'
      function frame(i,t){
        p.clearRect(-3,-2,6,4)
        p.save()
        art[i](t)
        p.restore()
        return p.getImageData(0,0,c.width,c.height).data
      }
      for(const [i,t] of [[19,4],[19,590],[30,12],[27,12.8],[24,13],[21,20/9],[32,7]]){
        const a=frame(i,t-.000001), b=frame(i,t+.000001)
        let total=0, change=0
        for(let k=3;k<a.length;k+=4){
          total+=a[k]
          change+=Math.abs(a[k]-b[k])
        }
        if(total<10000 || change>total*.01)throw Error(titles[i]+' discontinuity at '+t)
      }
    }""")
    page.emulate_media(reduced_motion='reduce')
    page.set_viewport_size({'width': 390, 'height': 844})
    page.goto(url + '?menu=rest')
    page.wait_for_selector("#collection[open]")
    assert page.evaluate('collection.scrollWidth===collection.clientWidth')
    frames = thumbnails()
    page.wait_for_timeout(250)
    assert len(set(frames)) == 6 and frames == thumbnails()
    page.click('.restGallery [data-index="30"]')
    page.click('.primary')
    page.wait_for_function('identity===30 && playing && !loading')
    assert page.evaluate('still && clocks[30]===0 && entrance===2')
    assert not errors, errors
    browser.close()
    print('Rest & care scores, gallery, playback, pause, cinema, frame continuity and reduced motion passed')
