from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio','--disable-gpu'])
 p=b.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
 p.set_default_timeout(55000)
 errors=[];p.on('pageerror',lambda error:errors.append(str(error)))
 p.on('console',lambda msg:print('Error',msg.text[:200],flush=True) if msg.type=='error' else None)
 p.goto('http://localhost:3000/studio/' if len(sys.argv)==1 else sys.argv[1],timeout=80000)
 ev=p.evaluate;wait=p.wait_for_function
 print('loaded',ev('[groups.length,deepBank.length,Object.keys(extended),document.querySelectorAll("[type^=audio]").length]'),flush=True)
 p.click('#next');wait('playing&&unit?.deep&&!loading&&unit.sources.filter(s=>s.buffer).length===2')
 seed=ev('unit.seed')
 p.click('#mixer')
 p.get_by_text('Вступление при запуске',exact=False).click()
 p.get_by_text('Сохранить этот сеанс',exact=True).click()
 p.click('#close')
 p.click('#next');wait('unit?.deep&&!loading&&unit.seed!=='+str(seed))
 p.click('#mixer');p.get_by_text('Повторить сохранённый сеанс',exact=True).click()
 wait('unit?.seed==='+str(seed)+'&&!loading')
 assert ev('unit.skipIntro&&document.body.scrollWidth<=390')
 p.screenshot(path='playing.jpg')
 print('replay passed',flush=True)
 for i in [1,2,3,4,5,6,7,12,8,9,10,11,13,14,15,0]:
  p.click('#allModes');p.click('[data-index="%s"]'%i)
  wait('mainIndex()==='+str(i)+'&&playing&&!loading&&unit?.serial===revision')
  if ev('!!extended[mainIndex()]'):wait('unit.sources.filter(x=>x.buffer).length===2&&unit.current')
  print('mode',i,ev('[unit?.current?.file,unit?.part,unit.sources.length]'),flush=True)
 for i in range(16,33):
  p.click('#scenarios');p.click('[data-index="%s"]'%i);p.click('.primary')
  wait('mainIndex()==='+str(i)+'&&playing&&!loading&&unit?.serial===revision&&timed()')
  print('scene',i,ev('[unit.sources.length,limit]'),flush=True)
 if p.locator('#choose').is_visible():p.click('#choose')
 p.click('#quick button');wait('unit?.deep&&!loading&&!timed()')
 assert ev('unit.skipIntro&&limit===0&&unit.part==="Глубина"')
 assert not errors, errors
 print('all passed',flush=True)
 b.close()
