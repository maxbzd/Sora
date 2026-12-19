from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,json
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio','--disable-gpu'])
 p=b.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
 p.set_default_timeout(45000); errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/studio/')
 p.wait_for_selector('#volumePct')
 print(p.url,p.title(),flush=True)
 p.click('#mixer');p.get_by_text('Фокус на 25 минут',exact=False).click()
 p.wait_for_function('unit?.deep&&unit.part==="Вход"&&!loading&&playing&&limit===25&&unit.seed===52120651')
 p.wait_for_timeout(1600)
 print(p.evaluate('[master.gain.value,unit.bus.gain.value,unit.sources.map(s=>s.buffer?.duration),document.body.scrollWidth]'),flush=True)
 p.screenshot(path='player.jpg')
 q=p.evaluate('''async()=>{
 // Compare both paths in the same audio quantum to avoid readout skew.
 const check=ctx.createAnalyser();check.fftSize=4096
 const invert=ctx.createGain();invert.gain.value=-1
 analysis.connect(invert).connect(check)
 cutoff.connect(check)
 const v=new Float32Array(4096),w=new Float32Array(4096);analysis.fftSize=4096
 let err=0,peak=0
 await new Promise(r=>setTimeout(r,250))
 for(let i=0;i<30;i++){
 await new Promise(r=>setTimeout(r,40))
 analysis.getFloatTimeDomainData(v);check.getFloatTimeDomainData(w)
 for(let j=0;j<w.length;j++){err=Math.max(err,Math.abs(w[j]));peak=Math.max(peak,Math.abs(v[j]))}
 }
 cutoff.disconnect(check);analysis.disconnect(invert);invert.disconnect();return [err,peak]
}''')
 print('master difference / peak',q,flush=True)
 assert q[1]>.001 and q[0]<.00001, q
 p.locator('#vol').press('Home');p.wait_for_function('level===0')
 p.locator('#vol').press('End');p.wait_for_function('level===1')
 p.click('#mixer');p.locator('label input').first.press('Home');p.wait_for_function('bands[0]===0')
 p.get_by_text('Восстановить баланс Focus').click();p.wait_for_function('bands.every(x=>x===1)')
 p.click('#close')
 p.click('#mixer');p.get_by_text('Вступление при запуске').click();p.click('#close')
 p.click('#next');p.wait_for_function('unit?.part==="Глубина"&&!loading')
 print('reset, 25 min, gain and skip OK',flush=True)
 if 'localhost:3000' in p.url:
  p.evaluate('needsMP3=true')
  p.click('#next');p.wait_for_function('!loading&&unit?.sources.filter(s=>s.buffer).length===2')
  print('fallback MP3 passed',flush=True)
 assert not errors,errors
 b.close()
