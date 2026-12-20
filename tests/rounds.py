"""Exercise twelve real decoded pairs and the result sheet without using listener storage."""
from pathlib import Path
import csv
from playwright.sync_api import sync_playwright

out=Path('scratch/extended')
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio','--disable-gpu'])
    p=b.new_page(reduced_motion='reduce',viewport={'width':1280,'height':830})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto('http://localhost:3000/rounds/')
    p.evaluate('document.fonts.ready')
    p.screenshot(path=out/'desktop.png')
    p.set_viewport_size({'width':375,'height':812})
    p.screenshot(path=out/'mobile.png')
    assert p.evaluate('document.body.scrollWidth<=innerWidth')
    p.evaluate("""localStorage.setItem('sona.review.v6.1','untouched')""")
    p.click('[data-guess="0"]')
    assert 'Сначала' in p.inner_text('#notice')
    order, pairs = p.evaluate('[run.order,run.pairs]')
    assert len(order)==12 and sum(order)==6 and sorted(pairs)==list(range(12))
    p.click('#both')
    p.wait_for_function('sources&&comparing&&selected===0&&clock()>5')
    p.wait_for_function('sources&&comparing&&selected===1&&clock()>5&&heard[0]',timeout=24000)
    p.wait_for_function('!sources&&!comparing&&heard[1]',timeout=24000)
    p.click('[data-guess="2"]')
    p.click('#undo')
    assert p.evaluate('round===0&&run.answers.length===0')
    print('Automatic A/B and undo passed',flush=True)
    for i in range(12):
        assert p.inner_text('#round')==f'Пара {i+1} из 12'
        if i==4:
            p.reload()
            assert p.evaluate('[run.order,run.pairs,round]')==[order,pairs,4]
        p.click('#jump')
        p.wait_for_function('sources&&clock()>=5')
        assert p.evaluate("""()=>{
          const [a,b]=sources.map(s=>s.node.buffer)
          if([a,b].some(x=>x.numberOfChannels!==2||Math.abs(x.length-30*x.sampleRate)>1))return false
          for(let k=0;k<2;k++){
            const x=a.getChannelData(k),y=b.getChannelData(k)
            for(let n=0;n<Math.floor((a.sampleRate===48000?8:7.99)*a.sampleRate);n++)if(x[n]!==y[n])return false
            if(!x.subarray(18*a.sampleRate).some((v,j)=>v!==y[j+18*a.sampleRate]))return false
          }
          return true
        }""")
        p.evaluate("""()=>{seek.value=17;seek.dispatchEvent(new Event('input'));seek.dispatchEvent(new Event('change'))}""")
        p.wait_for_function('heard[0]')
        p.click('[data-id="1"]')
        p.wait_for_function('heard[1]')
        answer=order[i] if i<5 else 1-order[i] if i<9 else 2
        p.click(f'[data-guess="{answer}"]')
        print(i+1,'decoded and answered',flush=True)
    assert p.inner_text('#results').count('Скрыто')==12
    p.reload()
    assert p.locator('#export').is_hidden()
    p.click('#reveal')
    assert p.inner_text('#description')=='Версия 5 — 5 · Версия 6 — 4 · Без разницы — 3'
    assert p.inner_text('#results').count('v6')==12
    p.screenshot(path=out/'finish.png',full_page=True)
    with p.expect_download() as save:
        p.click('#export')
    with save.value.path().open(encoding='utf-8-sig') as f:
        rows=list(csv.DictReader(f,delimiter=';'))
        assert [r['preference'] for r in rows]==['v5']*5+['v6']*4+['tie']*3
        assert [int(r['pair_id'])-1 for r in rows]==pairs
    p.click('#again')
    assert p.evaluate('round===0&&!run.revealed')
    assert p.evaluate("localStorage.getItem('sona.review.v6.1')")== 'untouched'
    assert not errors, errors
    print('Results, reload, export and isolation passed')
    b.close()
