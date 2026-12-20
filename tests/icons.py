"""Verify the icon comparison and all player previews."""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio'])
    p = b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
    p.set_default_timeout(8000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    for suffix, ids in [
        ('', (1,2,3)), ('?set=rest', (6,7,8)), ('?set=nature', (9,10,11)),
        ('?set=space', (4,5,13)), ('?set=evening', (14,15)),
    ]:
        p.set_viewport_size({'width':1440,'height':900})
        p.goto(url+'icons.html'+suffix)
        options=p.locator('.option')
        assert options.count()==len(ids)*5
        artwork=options.locator('svg').evaluate_all('(els)=>els.map(el=>el.innerHTML)')
        assert len(set(artwork))==len(ids)*5
        assert p.locator('.copy').is_disabled()
        p.locator('.sizes button').last.click()
        p.wait_for_timeout(320)
        assert abs(options.first.locator('svg').bounding_box()['width']-31.68)<.1
        for group, mode_id in enumerate(ids):
            p.locator('.try').nth(group).click()
            rail=p.frame_locator('iframe').locator('#modes')
            active=rail.locator('button[aria-pressed=true] svg.sample')
            active.wait_for()
            assert rail.locator('button[aria-pressed=true]').get_attribute('data-index')==str(mode_id)
            for i in range(5):
                p.locator('#mini button').nth(i).click()
                assert active.inner_html()==artwork[group*5+i]
            for index,ref in [(0,0),(12,len(ids)+1)]:
                assert rail.locator(f'[data-index="{index}"] svg').inner_html()==p.locator('#strip svg').nth(ref).inner_html()
            p.click('#choose')
            assert p.locator('#strip svg').nth(group+1).inner_html()==artwork[group*5+4]
            assert options.nth(group*5+4).get_attribute('aria-pressed')=='true'
        assert p.locator('.copy').is_enabled()
        p.reload()
        assert p.locator('.option[aria-pressed=true]').count()==len(ids)
        for w in [1440,1024,921,768,390,320]:
            p.set_viewport_size({'width':w,'height':810})
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
    p.goto(url+'icons.html?set=first')
    assert options.count()==10 and p.locator('#strip').is_hidden()
    assert not errors,errors
    b.close()
    print('All 70 designs, player previews, approved references, selections and layouts passed')
