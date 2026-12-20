from playwright.sync_api import sync_playwright
import sys
url=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/studio/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio','--disable-gpu'])
 p=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda msg:print(msg.text,flush=True) if msg.type=='error' else None)
 p.add_init_script("localStorage.setItem('sona.earlyMix','on')")
 p.goto(url)
 ev=p.evaluate
 wait=p.wait_for_function
 played=[]
 first_by_opening={}
 for i in range(21):
  if i==14:p.reload()
  ev('window.previousTake=unit')
  p.click('#play' if i in (0,14) else '#next')
  wait('unit?.deep && playing && !loading && unit.serial===revision')
  data=ev('[unit.opening,unit.route,unit.seed,unit.bodyAt-unit.anchor,unit.sources.filter(s=>s.buffer).length]')
  print(i,data,flush=True)
  if i==0:assert data[0]==0
  assert data[3]>=18-1e-9 and data[-1]==2 and data[1]==-1
  if i not in (0,14):
   wait('ctx.currentTime>=unit.anchor')
   assert ev('previousTake.dead&&previousTake.bus.gain.value===0')
  if i>0:assert played[-1][0]!=data[0]
  first=ev("JSON.parse(localStorage.getItem(focusKey('sona.starts.v2',unit.version))).first")
  assert first and first_by_opening.get(data[0])!=first
  first_by_opening[data[0]]=first
  played.append(data)
  if i%7==6:assert len(set(j[0] for j in played[-7:]))==7
 p.click('#play');wait('ctx.state==="suspended"')
 p.click('#play');wait('ctx.state==="running"')
 assert ev('unit.seed')==played[-1][2]
 p.click('#mixer');p.get_by_text('Сохранить этот сеанс').click();p.click('#close')
 p.click('#next');wait('unit.seed!=='+str(played[-1][2])+'&&!loading')
 p.click('#mixer');p.get_by_text('Повторить сохранённый сеанс').click()
 wait('!loading&&unit.seed==='+str(played[-1][2]))
 assert ev('[unit.opening,unit.route,unit.seed]')==played[-1][:3]
 assert not errors,errors
 print('Three rotations, reload, pause and replay passed',flush=True)
 browser.close()
