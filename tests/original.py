from pathlib import Path
from playwright.sync_api import sync_playwright
import hashlib,sys
url=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/studio/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio'])
 p=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
 requests=[];errors=[]
 p.on('request',lambda req:requests.append(req.url))
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(url);p.wait_for_selector('#play')
 p.click('#mixer');p.get_by_text('Исходная запись Endel').click();p.click('#close')
 assert p.locator('#subtitle').inner_text()=='Endel Focus · Исходная запись'
 if url.startswith('http://localhost:3000'):
  with p.expect_response('**/reference.mp3') as resp:p.click('#play')
  assert hashlib.sha256(resp.value.body()).digest()==hashlib.sha256(Path('web/studio/reference.mp3').read_bytes()).digest()
 else:p.click('#play')
 p.wait_for_function('unit?.original && !loading && playing && ctx.state==="running"')
 p.wait_for_timeout(1500)
 assert p.evaluate('unit.sources.length===1 && unit.sources[0].playbackRate.value===1 && unit.sources[0].loopStart===6.45 && unit.sources[0].buffer.numberOfChannels===2')
 assert not any(('sound.js' in q or '.opus' in q or 'intro.mp3' in q or 'focus.js' in q) for q in requests)
 assert p.evaluate('''async()=>{
 const orig=unit.sources[0].buffer
 const bytes=window.focusAudio?fromBase64(window.focusAudio):await soundBytes('reference.mp3')
 const decoded=await ctx.decodeAudioData(bytes)
 for(let ch=0;ch<2;ch++){
  const a=orig.getChannelData(ch),b=decoded.getChannelData(ch)
  for(let i=0;i<a.length-1200;i++)if(a[i]!==b[i])return false
 }
 return true
 }''')
 p.screenshot(path='player.jpg')
 p.click('#mixer')
 assert 'Синтез' not in p.locator('#content').inner_text()
 assert p.locator('#content input').count()==0
 assert not errors,errors
 print('Original stereo samples match. One native-rate source. No synthetic layer.',flush=True)
 browser.close()
