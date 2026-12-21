"""Check pixels of stationary controls while other buttons animate."""
from playwright.sync_api import sync_playwright
import sys

url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox','--mute-audio'])
    for width, height, ratio in [(1366,768,1),(1536,864,1.25),(1920,1080,1),(390,844,2)]:
        page = browser.new_page(viewport=dict(width=width,height=height), device_scale_factor=ratio)
        page.goto(url)
        page.wait_for_selector('#launch',state='detached')
        page.evaluate('document.fonts.ready')
        page.wait_for_timeout(300)
        def center(selector):
            r = page.locator(selector).bounding_box()
            return r['x']+r['width']/2, r['y']+r['height']/2

        x,y = center('#followingMode')
        def arrow():
            return page.screenshot(clip=dict(x=round(x)-11,y=round(y)-11,width=22,height=22))

        original = arrow()
        for control in ['#play','#previousMode','#play']:
            page.mouse.move(*center(control))
            page.wait_for_timeout(55)
            assert arrow()==original, (width,control,'neighbor changed on entry')
            page.mouse.move(10, height/2)
            page.wait_for_timeout(55)
            assert arrow()==original, (width,control,'neighbor changed on exit')
        print('Stable transport',width, height,ratio)
        page.close()

    p = browser.new_page(viewport={'width':1440,'height':900})
    p.goto(url)
    p.wait_for_selector('#launch',state='detached')
    p.hover('#modes [data-index="1"]')
    p.wait_for_timeout(350)
    p.hover('#modes [data-index="3"]')
    p.wait_for_function("document.querySelector('#modeHint.visible')?.textContent==='Учёба'")
    p.hover('#play')
    p.wait_for_timeout(300)
    assert p.locator('#modeHint.visible').count()==0
    p.click('#allModes')
    p.hover('.sessions button[data-index="16"]')
    p.wait_for_selector('.cover .currentPreview')
    p.wait_for_timeout(350)
    p.evaluate("""() => {
      const cover=document.querySelector('.cover.preview')
      window.overlap=false
      new MutationObserver(()=>{
        const both=cover.querySelectorAll('canvas')
        if(both.length===2 && both[0].isConnected && both[1].classList.contains('currentPreview')) window.overlap=true
      }).observe(cover,{childList:true})
    }""")
    p.hover('.sessions button[data-index="17"]')
    p.wait_for_function('window.overlap')
    p.wait_for_function("document.querySelectorAll('.cover canvas').length===1")
    p.click('#dismiss')
    p.click('#quickTimer')
    p.wait_for_timeout(580)
    scale = p.locator('.scale').bounding_box()
    x,y = round(scale['x']+scale['width']/2),round(scale['y']+38)
    def ruler():
        return p.locator('.ticks').evaluate('el=>el.getBoundingClientRect().left')
    start = ruler()
    p.mouse.move(x,y)
    p.mouse.down()
    p.mouse.move(x-17,y)
    assert abs(ruler()-start+17)<.15
    p.mouse.up()
    p.wait_for_timeout(450)
    assert p.locator('.scale.dragging').count()==0
    print('Labels, overlapping scenario previews and ruler drag passed')
    browser.close()
