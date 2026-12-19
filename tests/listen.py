"""Smoke-test the blind review with the three real, level-matched files."""
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio'])
    p=b.new_page(viewport={'width':390,'height':844})
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.goto('http://localhost:3000/listen/')
    seen=set()
    for name in 'ABC':
        p.get_by_role('button',name=name,exact=True).click()
        p.wait_for_function("audio.readyState>=1 && Math.abs(audio.duration-1800)<.2")
        seen.add(p.evaluate('audio.src'))
        p.evaluate('audio.play()')
        p.wait_for_function('audio.currentTime>.3')
        p.evaluate('audio.pause()')
        for label in ('Концентрация','Комфорт звука','Плавность переходов'):
            p.get_by_role('button',name=label+' 4').click()
        p.locator('textarea').fill('отзыв '+name)
    assert len(seen)==3
    p.reload()
    assert p.locator('textarea').input_value()=='отзыв C'
    assert not p.locator('#result').inner_text()
    p.click('#open')
    result=p.locator('#result').inner_text()
    assert result.count('Endel')==1 and result.count('Sona')==2
    assert result.count('4 / 4 / 4')==3
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    p.on('dialog',lambda dialog:dialog.accept())
    p.click('#reset')
    assert not p.locator('#result').inner_text() and not p.locator('textarea').input_value()
    assert not errors,errors
    print('Playback, duration, shuffle, ratings, persistence, reveal, reset OK')
    b.close()
