"""Exercise each catalog selection through the web player, including audio and motion."""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio'])
    page = b.new_page(viewport={'width':1152,'height':768})
    page.set_default_timeout(15000)
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url+'?mode=0')
    page.wait_for_selector('#launch',state='detached')
    assert page.evaluate('pictures.length===34 && new Set(pictures).size===34')
    for i in [*range(16),33,*range(16,33)]:
        if 16<=i<=32:
            page.click('#allModes')
        prefix = '#modes' if i<16 or i==33 else '.sessions'
        page.click(f'{prefix} button[data-index="{i}"]')
        if 16<=i<=32:
            page.click('#collection .primary')
        elif not page.evaluate('playing'):
            page.click('#play')
        page.wait_for_function('''id=>playing && !loading && unit?.serial===revision &&
            mainIndex()===id && unit.index===id && (timed()||sequences.focus)===(id>=16 && id<=32)''',arg=i)
        page.wait_for_function('''id=>{
            const samples=new Float32Array(analysis.fftSize)
            analysis.getFloatTimeDomainData(samples)
            return weights[id]>.9 && samples.some(x=>Math.abs(x)>.0001)
        }''',arg=i)
        before=page.evaluate('id=>clocks[id]',i)
        page.wait_for_function('([id,t])=>clocks[id]>t+.1',arg=[i,before])
        assert not errors, (i,errors)
        print(i,page.evaluate('id=>titles[id]',i),flush=True)
        if i==18:
            page.click('#progress')
            page.get_by_role('button',name='Завершить',exact=True).click()
    b.close()
