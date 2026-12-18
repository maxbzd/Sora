from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio','--disable-gpu'])
 p=b.new_page(reduced_motion='reduce')
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto('http://localhost:3000/studio/')
 p.evaluate('''()=>{
 withIntro=false
 window.originalFetch=window.fetch
 let n=0
 window.fetch=(url,opts)=>{
  if(url.endsWith('.opus')&&++n===2)return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(opts.signal.reason)))
  return originalFetch(url,opts)
 }
 }''')
 p.click('#play')
 p.wait_for_function('unit?.pending&&unit.request')
 p.wait_for_function('unit?.pending&&!unit.request&&unit.sources.filter(s=>s.buffer).length===2',timeout=46000)
 print('timeout recovered',p.evaluate('[unit.current.file,unit.pending.file,ctx.currentTime]'),flush=True)
 p.wait_for_function('!unit.pending&&!unit.request&&ctx.currentTime>51&&unit.sources.filter(s=>s.buffer).length===3',timeout=24000)
 print('retried pending clip',p.evaluate('ctx.currentTime'),flush=True)
 assert not errors,errors
 b.close()
