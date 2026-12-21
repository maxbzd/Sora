"""Test the opt-in player, including the real worker, without altering user storage."""
from playwright.sync_api import sync_playwright

base='http://localhost:3000/studio/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio','--disable-gpu'])
    p=browser.new_page(reduced_motion='reduce')
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('console',lambda msg:print(msg.text,flush=True) if msg.type=='error' else None)
    p.goto(base+'?engine=6&intensity=gentle&layers=1')
    assert not p.evaluate("performance.getEntriesByType('resource').some(x=>/texture|adaptive|layers/.test(x.name))")
    p.evaluate("withIntro=false;resetClock(25,true)")
    p.click('#play')
    p.wait_for_function('unit?.version===6&&unit.current&&unit.shaded!==undefined')
    assert p.evaluate("unit.guide.profile.duration===1500&&unit.guide.profile.energy===-.7")
    print('worker',p.evaluate('[unit.shaded,unit.sources.length,unit.current.file]'),flush=True)
    assert p.evaluate("JSON.parse(localStorage.getItem('sona.v6.0')).recent.length===1")
    # Verify that processing never reaches either overlap or alters the source copy.
    check=p.evaluate('''async()=>{
      const t=deepBank[1], b=await readDeep(t),copy=b.getChannelData(0).slice()
      const result=await unit.shade(b,t,5031,2,new AbortController().signal)
      const c=b.getChannelData(0)
      const k=Math.floor((t.phase+6*t.speed)*b.sampleRate)
      const j=Math.ceil((t.phase+50*t.speed)*b.sampleRate)
      return [result,c.some((v,i)=>v!==copy[i]),c.every((v,i)=>i>=k&&i<j||v===copy[i])]
    }''')
    print('edits, differences, overlaps',check,flush=True)
    assert check==[True,True,True]
    p.click('#mixer')
    p.get_by_text('Сохранить этот сеанс').click()
    p.click('#close')
    signature=p.evaluate('[unit.seed,unit.current.file,JSON.stringify(unit.guide.profile)]')
    p.wait_for_function('ctx.currentTime-unit.sectionStart>=10')
    p.evaluate("document.querySelector('#next').click()")
    p.wait_for_function('unit?.current&&!loading&&unit.serial===revision')
    assert p.evaluate("JSON.parse(localStorage.getItem('sona.v6.0')).avoid.length===1")
    p.goto(base)
    assert p.evaluate("!savedFocus && !localStorage.getItem('sona.starts.v2') && !localStorage.getItem('sona.focus.pairs.v1')")
    p.goto(base+'?engine=6&intensity=active')
    p.click('#mixer')
    p.get_by_text('Повторить сохранённый сеанс').click()
    p.wait_for_function('unit?.current&&!loading')
    assert signature==p.evaluate('[unit.seed,unit.current.file,JSON.stringify(unit.guide.profile)]')
    print('replay matched',flush=True)
    p.goto(base+'?engine=6')
    for i in (1,2,3,4,5,6,7,8,9,12,13,14,15):
        p.evaluate('i=>selectMode(i,true)',i)
        p.wait_for_function('i=>!loading&&unit?.guide?.mode===i&&!!unit.current&&playing',arg=i)
        print(i,p.evaluate('unit.current.file'),flush=True)
    p.goto(base+'?engine=6')
    p.route('**/texture.json*',lambda r:r.abort())
    p.click('#play')
    p.wait_for_function('unit?.version===5&&!loading')
    assert not errors,errors
    print('Missing metadata fell back to v5')
    browser.close()
