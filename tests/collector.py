"""Exercise the recorder locally with a generated stereo signal, never an account."""
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.request import Request, urlopen
from urllib.error import HTTPError

from playwright.sync_api import sync_playwright, expect

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools/vault'))
import collector
from status import inspect
from collection_status import measure

library = json.loads((collector.BASE.parents[1]/'web/studio/library.js').read_text().split('=', 1)[1])
assert len(collector.TASKS) == len(collector.BY_ID) == len(library)+1 == 34
assert all(t['name'] == library[t['id']]['name'] for t in collector.TASKS if t['id']<len(library))
assert collector.BY_ID[33]['name']=='Solfeggio Tones'

with TemporaryDirectory() as folder, collector.serve(Path(folder), 0) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://localhost:{server.server_port}'
    def post(offset, data, origin=base):
        req = Request(base+'/1234567890123-16/01/0', data=data, headers={
            'Origin':origin, 'X-Offset':str(offset), 'X-Ms':'5000', 'X-Audible':'4000'})
        try:
            with urlopen(req) as r:
                return r.status
        except HTTPError as e:
            return e.code

    data=bytes.fromhex('1a45dfa3')+b'test'
    assert post(0,data,'https://example.com')==403
    assert post(0,b'invalid')==400
    assert post(0,data)==post(0,data)==204
    assert post(0,data[:-1]+b'x')==post(99,data)==409
    old=collector.RESERVE
    collector.RESERVE=10**18
    assert post(len(data),data)==507
    collector.RESERVE=old
    assert (Path(folder)/'1234567890123-16/01.webm').read_bytes()==data

    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path='/usr/bin/chromium',
                                   args=['--no-sandbox','--disable-gpu','--mute-audio'])
        page=browser.new_page()
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        # Shorten each rollover only inside this synthetic, local test.
        def short_parts(route):
            response=route.fetch()
            route.fulfill(response=response,body=response.text().replace('index*900000','index*4000'))
        page.route(base+'/',short_parts)
        page.goto(base)
        expect(page.locator('#task option')).to_have_count(34)
        page.evaluate("""()=>{
          navigator.mediaDevices.getDisplayMedia=async ()=>{
            const ctx=new AudioContext(),dest=ctx.createMediaStreamDestination()
            const osc=ctx.createOscillator(),gain=ctx.createGain()
            gain.gain.value=.1
            osc.connect(gain).connect(dest)
            osc.start()
            return {
              getAudioTracks:()=>dest.stream.getAudioTracks(),
              getVideoTracks:()=>[{getSettings:()=>({displaySurface:'browser'}),stop(){}}]
            }
          }
        }""")
        page.select_option('#task','17')
        expect(page.locator('#minutes')).to_have_value('15')
        page.fill('#minutes','20')
        page.click('#add')
        expect(page.locator('article b')).to_contain_text('20 мин')
        expect(page.locator('article button')).to_be_enabled()
        expect(page.locator('article span')).to_contain_text('Запись',timeout=18000)
        expect(page.locator('#queue li').nth(1)).to_contain_text('звука',timeout=18000)
        assert collector.state(Path(folder))['latest'][17]['audible']>0
        assert collector.state(Path(folder))['latest'][17]['minutes']==20
        page.wait_for_function("document.querySelector('article span').textContent.includes('КБ')")
        log=next(Path(folder).glob('*-17/chunks.tsv'))
        import time
        deadline=time.monotonic()+12
        while not (log.parent/'02.webm').exists() and time.monotonic()<deadline:
            page.wait_for_timeout(200)
        assert (log.parent/'02.webm').exists()
        page.click('#stop')
        expect(page.locator('article button')).to_be_disabled()
        expect(page.locator('article span')).to_contain_text('Остановлено')
        log=next(Path(folder).glob('*-17/chunks.tsv'))
        recording=log.parent/'01.webm'
        info=json.loads(subprocess.check_output(['ffprobe','-v','quiet','-show_streams','-of','json',recording]))
        assert len(info['streams'])==1
        audio=info['streams'][0]
        assert audio['codec_name']=='opus' and audio['channels']==2
        print('Generated test only',audio['sample_rate'],inspect(recording))
        assert 'dBFS' in inspect(recording)
        for part in ['01.webm','02.webm']:
            seconds,gaps=measure(log.parent/part)
            print(part,seconds,gaps)
            assert 3 < seconds < 6 and gaps==0
        assert not errors,errors
        browser.close()
    server.shutdown()
