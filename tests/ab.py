"""Exercise the blind test against the local preview, using a new browser profile."""
from playwright.sync_api import sync_playwright
import sys
from pathlib import Path
from subprocess import check_output
from contextlib import ExitStack
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import json
url=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/ab/'
review='/review/' in url
out=Path('scratch/review' if review else 'scratch/ab')
out.mkdir(exist_ok=True,parents=True)
for index in range(6):
    file=Path('web/review' if review else 'web/ab')/f'{index}.flac'
    info=json.loads(check_output(['ffprobe','-v','quiet','-show_streams','-of','json',file]))['streams'][0]
    assert (info['channels'],int(info['sample_rate']),float(info['duration']))==(2,48000,30.0)
with ExitStack() as resources, sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio','--disable-gpu'])
    p=browser.new_page(viewport={'width':1320,'height':860})
    p.set_default_timeout(30000)
    p.add_init_script('''localStorage.setItem('sona.blind.focus.v5.1',JSON.stringify({
        order:[1,1,1],answers:[0,0,0],revealed:true}))''')
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    if url=='embedded':
        # Serve the actual embedded HTML over loopback. Sending its entire
        # body through the browser automation protocol can time out.
        handler=partial(SimpleHTTPRequestHandler,directory=str(out))
        server=resources.enter_context(ThreadingHTTPServer(('127.0.0.1',0),handler))
        Thread(target=server.serve_forever,daemon=True).start()
        resources.callback(server.shutdown)
        p.goto(f'http://127.0.0.1:{server.server_port}/Sona-AB.html')
        p.context.set_offline(True)
    else:
        p.goto(url)
    p.evaluate('document.fonts.ready')
    p.screenshot(path=out/'desktop.png')
    p.set_viewport_size({'width':390,'height':844})
    p.wait_for_function("document.querySelector('canvas').width < 250")
    p.screenshot(path=out/'mobile.png')
    assert p.evaluate('document.body.scrollWidth<=innerWidth')
    p.click('.help')
    p.keyboard.press('Escape')
    p.click('[data-guess="0"]')
    assert 'Сначала' in p.inner_text('#notice')
    for i in range(3):
        p.click('[data-id="0"]')
        p.wait_for_function('sources && clock()>.65')
        assert p.evaluate('!heard[0] && !heard[1] && round===run.answers.length')
        assert p.evaluate('''()=>{
          const [a,b]=sources.map(s=>s.node.buffer)
          for(let c=0;c<2;c++){
            const x=a.getChannelData(c),y=b.getChannelData(c)
            for(let j=0;j<5*a.sampleRate;j++)if(x[j]!==y[j])return false
            if(!x.subarray(20*a.sampleRate).some((v,j)=>v!==y[j+20*a.sampleRate]))return false
          }
          return true
        }''')
        p.evaluate('''()=>{
          seek.value=18
          seek.dispatchEvent(new Event('input'))
          seek.dispatchEvent(new Event('change'))
        }''')
        p.wait_for_function('heard[0] && clock()>18.5')
        t=p.evaluate('clock()')
        p.click('[data-id="1"]')
        p.wait_for_function('heard[1] && clock()>19')
        assert p.evaluate('clock()')>t
        p.click('[data-id="1"]')
        assert p.evaluate('!sources && position>.7')
        p.locator('#seek').focus()
        p.keyboard.press('End')
        assert p.evaluate('position===30')
        p.click('#restart')
        assert p.evaluate('position===0')
        p.click('#soundBtn')
        assert p.evaluate('volume.value==0')
        p.click('#soundBtn')
        p.click('[data-guess="%s"]'%i)
        if i==0:
            order=p.evaluate('run.order')
            if url=='embedded':p.context.set_offline(False)
            p.reload()
            if url=='embedded':p.context.set_offline(True)
            assert p.evaluate('run.order')==order
            assert p.evaluate('round===1')
    assert p.inner_text('#results').count('Скрыто')==3
    p.click('#reveal')
    if review:
        assert p.inner_text('#results').count('v6')==3 and len(set(order))==2
        assert 'Без разницы — 1' in p.inner_text('#description')
    else:
        assert p.inner_text('#results').count('Endel')==3
        assert p.inner_text('#summary')==f'Угадано {sum(i==x for i,x in enumerate(order))} из 3'
    p.click('#again')
    assert p.evaluate('round===0 && !run.revealed && run.answers.length===0')
    assert not errors,errors
    print('Three pairs, switch, pause, restart, mute, reload, reveal and reset passed')
    browser.close()
