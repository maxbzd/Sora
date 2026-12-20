"""Exercise real playback, seek near the end and simulate subsequent dates."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

url=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/trial/'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-gpu','--mute-audio'])
    p=b.new_page(viewport={'width':375,'height':740})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(15000)
    p.goto(url)
    p.evaluate('document.fonts.ready')
    order=p.evaluate('state.order')
    assert set(order)==set(range(4))
    assert (order[0] in [0,3])==(order[3] in [0,3])!=(order[1] in [0,3])
    p.click('#help')
    p.click('dialog button')
    p.screenshot(path='scratch/trial-start.png')
    if url.startswith('http'):
        p.route('**/*.mp3',lambda route:route.abort(),times=1)
        p.click('#toggle')
        p.wait_for_function("!busy && !loaded && document.getElementById('toggle').textContent.includes('снова')")
    for n in range(4):
        date='2026-12-'+str(10+n)
        p.clock.set_fixed_time(date+'T12:00:00Z')
        p.reload()
        assert p.evaluate('day()')==n and p.evaluate('state.order')==order
        assert 'Endel' not in p.locator('body').inner_text()
        p.click('#toggle')
        p.wait_for_function('audio.currentTime>0 && !audio.paused')
        if not n:
            p.evaluate('audio.currentTime=80')
            p.wait_for_function('audio.currentTime>80')
            p.click('#toggle')
            p.wait_for_function('audio.paused && state.position>=80')
            p.reload()
            p.click('#toggle')
            p.wait_for_function('audio.currentTime>=80 && !audio.paused')
        p.evaluate('audio.currentTime=1799.7')
        p.wait_for_selector('#rate')
        p.locator('#scale input').nth(n+2).check()
        p.fill('[name=breaks]',str(n))
        p.select_option('[name=repeats]',label='Нет')
        p.fill('[name=note]','проверка')
        if not n:
            p.reload()
            assert p.locator('#scale input:checked').input_value()=='3'
            assert p.locator('[name=note]').input_value()=='проверка'
            p.screenshot(path='scratch/trial-rate.png',full_page=True)
        p.click('#rate button')
        p.reload()
        p.wait_for_selector('#rest' if n<3 else '#closed')
        assert not p.is_visible('#toggle')
        assert 'Endel' not in p.locator('body').inner_text()
        print('Complete and still blind',n+1,flush=True)
    p.click('#reveal')
    p.reload()
    assert p.locator('tbody tr').count()==4
    assert p.locator('#averages strong').all_inner_texts()==['4,5 / 7']*2
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    with p.expect_download() as d:
        p.click('#download')
    report=Path(d.value.path()).read_text()
    assert report.count('Endel')==report.count('Sona')==2 and report.count('проверка')==4
    assert not errors,errors
    p.screenshot(path='scratch/trial-results.png',full_page=True)
    print('Restored results and exported report',flush=True)
    b.close()
