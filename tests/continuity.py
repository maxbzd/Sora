from playwright.sync_api import sync_playwright
import sys
experimental='--v6' in sys.argv
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio','--disable-gpu'])
 p=b.new_page(reduced_motion='reduce')
 p.on('pageerror',lambda e:print('ERROR',e,flush=True))
 p.goto('http://localhost:3000/studio/'+('?engine=6&layers=1' if experimental else ''))
 p.evaluate('localStorage.setItem(focusKey("sona.starts.v2",experiment?6:5),JSON.stringify({used:[0,1,2,4,5,6]}))')
 p.click('#play');p.wait_for_function('unit?.deep&&!loading')
 if experimental:assert p.evaluate('unit.version===6&&unit.guide.profile.layers')
 print(p.evaluate('[unit.opening,unit.route,unit.bodyAt-unit.anchor]'),flush=True)
 p.evaluate('''()=>{
 window.rms=[];window.parts=[];let v=new Float32Array(2048)
 window.t=setInterval(()=>{analysis.getFloatTimeDomainData(v);if(ctx.currentTime>unit.anchor+.25)rms.push(Math.sqrt(v.reduce((s,x)=>s+x*x,0)/v.length)); if(parts.at(-1)!==unit.current?.file)parts.push(unit.current?.file)},40)
 }''')
 p.wait_for_function('ctx.currentTime>unit.bodyAt+60',timeout=104000)
 print(p.evaluate('''()=>{clearInterval(t);return [rms.length,Math.min(...rms),Math.max(...rms),parts,unit.sources.length,ctx.currentTime]}'''),flush=True)
 assert p.evaluate('parts.length===2&&rms.length>1100&&Math.min(...rms)>.0001')
 b.close()
