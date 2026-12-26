"""Exercise the actual Web Audio prefetch cue, buffer reuse and idle rendering."""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox','--mute-audio'])
    p = b.new_page(reduced_motion='reduce', viewport={'width':1366,'height':768})
    errors = []
    p.on('pageerror', lambda err: errors.append(str(err)))
    p.goto(url+'?menu=focus-timer')
    p.fill('#workTime','1')
    p.fill('#breakTime','1')
    p.fill('#cycleCount','2')
    p.click('.focusPlan .primary')
    p.wait_for_function('unit?.index===18 && !loading && !armed')
    for mode, phase in [(6,'Перерыв'),(18,'Фокус')]:
        # Move only the silent preparation cue forward. Do not force a
        # network response or supply a synthetic audio buffer.
        p.evaluate('''()=>{
          const cue=unit.sources.findLast(s=>s instanceof ConstantSourceNode)
          cue.stop(ctx.currentTime+.08)
        }''')
        p.wait_for_function('unit.upcoming')
        print("Prepared",mode,flush=True)
        p.evaluate('''()=>{
          const next=unit.upcoming.data
          window.expected=next.take?.buffer||next.data
          window.outgoing=unit
          deadline=ctx.currentTime+.28
        }''')
        p.wait_for_function('id=>unit?.index===id&&!loading&&!armed',arg=mode)
        assert p.evaluate('outgoing.dead && !outgoing.upcoming && unit.sources.some(s=>s.buffer===expected)')
        assert p.evaluate('navigator.mediaSession.metadata.title').endswith(phase)
        assert p.inner_text('#modeTitle')==phase
    assert not p.evaluate('unit.sources.some(s=>s instanceof ConstantSourceNode)')
    p.evaluate('deadline=ctx.currentTime+.2')
    p.wait_for_function('sequences.done && !playing && scheduledFrame===null')
    p.click('#again')
    p.wait_for_function('unit?.index===18&&!loading&&playing')
    p.evaluate('ctx.suspend()')
    p.wait_for_function('ctx.state==="running" && master.gain.value>0')
    p.click('#play')
    p.wait_for_function('ctx.state==="suspended"')
    p.evaluate('document.dispatchEvent(new Event("resume"))')
    p.wait_for_timeout(400)
    assert p.evaluate('!playing && ctx.state==="suspended" && scheduledFrame===null')
    p.set_viewport_size({'width':390,'height':844})
    p.wait_for_function('width===390 && scheduledFrame===null')
    assert not errors, errors
    print('Both preloaded buffers played, idle rendering stopped and manual pause survived resume')
    b.close()
