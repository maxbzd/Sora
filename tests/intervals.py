"""Horizon tone synthesis, user choices and the full work/break state machine."""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox','--mute-audio'])
    p = browser.new_page(viewport={'width': 1440, 'height': 900})
    p.set_default_timeout(18000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    p.goto(url+'?mode=33')
    p.wait_for_selector('#launch', state='detached')
    assert p.evaluate('record.t.hz===528 && !playing')
    assert p.evaluate('modesEl => modesEl.scrollWidth <= modesEl.clientWidth+1', p.query_selector('#modes'))
    p.click('#play')
    p.click('#modeOptions')
    for i, hz in enumerate([174,285,396,417,528,639,741,852,963]):
        p.locator('.toneGrid button').nth(i).click()
        p.wait_for_function('hz=>unit?.current?.hz===hz && !loading',arg=hz)
        # Measure the actual PCM, independently of oscillator metadata.
        p.wait_for_function('''hz=>{
          const a=new Float32Array(analysis.fftSize)
          analysis.getFloatTimeDomainData(a)
          let x=0,y=0
          for(let i=0;i<a.length;i++){
            const phi=2*Math.PI*i*hz/ctx.sampleRate
            x+=a[i]*Math.sin(phi)
            y+=a[i]*Math.cos(phi)
          }
          return Math.hypot(x,y)*2/a.length>.021
        }''',arg=hz)
    p.click('#close')
    p.click('#play')
    p.click('#next')
    assert p.evaluate('record.t.hz===174 && !playing')
    p.click('#toast button')
    p.reload()
    p.wait_for_selector('#launch',state='detached')
    assert p.evaluate('record.t.hz===963 && !playing')
    print('All nine frequencies, variation, undo and reload passed')
    p.set_viewport_size({'width': 390, 'height': 844})
    p.goto(url+'?menu=focus-timer')
    p.wait_for_selector('.focusPlan')
    assert p.evaluate('collection.scrollWidth <= collection.clientWidth+1')
    assert p.locator('.cycleStrip b').count()==4 and p.locator('.cycleStrip i').count()==3
    for field, value in [('workTime','121'),('breakTime','0'),('cycleCount','9')]:
        p.fill('#'+field,value)
        assert p.is_disabled('.focusPlan .primary')
        p.fill('#'+field,'2')
    p.fill('#cycleCount','1')
    assert p.is_disabled('#breakTime') and p.locator('.cycleStrip i').count()==0
    p.fill('#cycleCount','2')
    p.fill('#breakTime','1')
    p.click('.focusPlan .primary')

    def phase(index, mode):
        p.wait_for_function('''([j,id])=>sequences.focus && sequences.snapshot()?.index===j &&
            playing && !loading && !armed && unit?.serial===revision && unit.index===id && identity===id''',arg=[index,mode])
        assert p.inner_text('#modeTitle')==('Перерыв' if index%2 else 'Фокус')

    phase(0,18)
    assert p.evaluate('limit===2 && focusDuration===120')
    p.evaluate('deadline=ctx.currentTime+.25')
    phase(1,6)
    assert p.locator('.currentBreak').count()==1 and p.evaluate('limit===1')
    p.click('#play')
    p.wait_for_timeout(320)
    left=p.evaluate('room.left()')
    p.reload()
    p.wait_for_selector('#launch',state='detached')
    assert p.evaluate('!playing && armed && sequences.snapshot().index===1')
    assert abs(p.evaluate('room.left()')-left)<1.1
    p.click('#progress')
    p.get_by_role('button',name='К работе',exact=True).click()
    assert p.evaluate('!playing && armed && mainIndex()===18')
    p.click('#play')
    phase(2,18)
    p.evaluate('deadline=ctx.currentTime+.25')
    p.wait_for_function('sequences.done && !playing')
    assert 'завершены' in p.inner_text('#remain')
    p.click('#again')
    phase(0,18)
    p.click('#progress')
    p.get_by_role('button',name='Завершить',exact=True).click()
    assert p.evaluate('!sequences.active && !playing && !limit && record.t.hz===963')
    assert p.locator('.breakSpan').count()==0
    assert not errors, errors
    print('Interval bounds, alternating phases, reload, skip, repeat and return passed')
    browser.close()
