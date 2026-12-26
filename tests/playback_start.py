"""Measure click to first non-silent signal, then cross the streaming handoff."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--no-sandbox', '--mute-audio', '--disable-gpu'])
    for mode in (0, 12):
        page = browser.new_page(reduced_motion='reduce')
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        network = page.context.new_cdp_session(page)
        network.send('Network.enable')
        network.send('Network.emulateNetworkConditions', dict(
            offline=False, latency=100, downloadThroughput=250000, uploadThroughput=125000))
        page.goto(f'http://localhost:3000/design/?mode={mode}')
        page.evaluate("""()=>{
          const samples=new Float32Array(2048)
          document.querySelector('#play').addEventListener('click',()=>{
            const start=performance.now()
            window.silence=0
            window.monitor=setInterval(()=>{
              if(!analysis||!unit)return
              analysis.getFloatTimeDomainData(samples)
              if(samples.some(y=>Math.abs(y)>.0001)){
                if(!window.heard)window.heard=Math.round(performance.now()-start)
              }else if(window.heard && samples.every(y=>Math.abs(y)<1e-7)){
                // Sleep fades in below the onset threshold. Check for a
                // digital dropout across the entire 2048-sample window.
                window.silence++
              }
            },25)
          },{once:true,capture:true})
        }""")
        page.click('#play')
        page.wait_for_function('window.heard')
        ms = page.evaluate('heard')
        print(mode, 'first signal (ms)', ms, flush=True)
        assert ms < (4800 if mode==0 else 5500), ms
        page.wait_for_function("""unit && !loading && unit.sources.filter(s=>s.buffer).length===2
           && unit.sources.some(s=>s.buffer?.duration>(mainIndex()===0?190:57))
           && (mainIndex()===0?unit.sources.some(s=>s.buffer?.duration<60):!unit.pending)""",
           timeout=45000)
        page.wait_for_timeout(300)
        assert page.evaluate('clearInterval(monitor); playing && !silence && !unit.dead')
        assert not errors, errors
        print('No silence through handoff and next clip ready', flush=True)
        page.close()
    browser.close()
