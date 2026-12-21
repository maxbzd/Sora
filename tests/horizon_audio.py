"""Check audio identity, undo and returning to the private long-scenario bank."""
from playwright.sync_api import sync_playwright
import sys

base=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio'])
    p=b.new_page(reduced_motion='reduce')
    p.set_default_timeout(16000)
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))

    def ready():
        p.wait_for_function('playing && !loading && !armed && unit?.serial===revision')

    p.goto(base)
    p.click('#play')
    ready()
    for mode in (0,1,6,12):
        if mode:
            p.click(f'#modes [data-index="{mode}"]')
            ready()
        key='[unit.seed,unit.opening,unit.version]' if not mode else 'unit.current.file'
        before=p.evaluate(key)
        p.click('#next')
        ready()
        assert before!=p.evaluate(key),mode
        p.click('#toast button')
        ready()
        assert before==p.evaluate(key),mode
        if not mode:
            p.reload()
            p.click('#play')
            ready()
            assert before[1]!=p.evaluate('unit.opening')
        print('New take and undo',mode,flush=True)

    p.goto(base+'?scenarios=1')
    p.wait_for_selector('#launch',state='detached')
    p.evaluate('begin(19,30,635,191)')
    ready()
    p.evaluate('async()=>{await unit.pending}')
    assert p.evaluate('''()=>{
      const part=unit.route.findLast(r=>r.at<=635)
      return unit.sources[0].buffer===unit.buffers.get(part.index).data &&
        Math.abs(room.elapsed()-(ctx.currentTime-unit.origin))<.1
    }''')
    plan=p.evaluate('unit.route')
    p.evaluate('room.leaveToModes()')
    p.reload()
    p.click('#allModes')
    p.click('.resumeRow')
    ready()
    assert p.evaluate('unit.route')==plan
    assert p.evaluate('room.elapsed()>=635 && room.resize(35)')
    ready()
    assert p.evaluate('room.elapsed()>=635 && unit.until-unit.origin===2100 && unit.route.at(-1).at>1800')
    assert not errors,errors
    print('Restored long session, same take and updated ending')
    b.close()
