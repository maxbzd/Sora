from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio','--disable-gpu'])
 p=b.new_page(viewport={'width':393,'height':852},reduced_motion='reduce')
 p.set_default_timeout(32000)
 p.on('pageerror',lambda error:errors.append(str(error)))
 p.on('console',lambda msg:print('Error',msg.text[:200],flush=True) if msg.type=='error' else None)
 p.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/studio/')
 play=p.locator('#play'); wait=p.wait_for_function; ev=p.evaluate
 play.click();wait('unit?.original && unit.sources.length===1 && playing && !loading')
 print('start',ev('[unit.part,ctx.currentTime,ctx.state,document.body.scrollWidth,unit.sources.map(s=>s.buffer?.duration)]'),flush=True)
 p.click('#mixer');p.locator('#timer').click();p.get_by_text('240 мин',exact=True).click();wait('limit===240')
 play.click();wait("ctx.state==='suspended'")
 p.locator('#next').click();wait('playing&&unit?.deep&&!loading&&unit.part==="Глубина"&&unit.sources.filter(s=>s.buffer).length===2')
 print('skip',ev('[unit.part,ctx.currentTime,ctx.state,unit.sources.map(s=>s.buffer?.duration),limit,deadline]'),flush=True)
 p.locator('#mixer').click()
 p.locator('label input').first.press('Home');wait("bands[0]===0");p.locator('label input').first.press('End')
 p.locator('#content button').filter(has_text='Исходная запись Endel').click();wait("unit?.original && !loading")
 p.locator('#content button').filter(has_text='Длинный сеанс').click();wait('unit?.deep&&unit.part==="Вход"&&!loading')
 p.locator('#close').click()
 for i in [2,3,4,1,0]:
  if p.locator('#choose').is_visible():p.click('#choose')
  p.locator('#quick button').nth(i).click()
  wait('unit?.scene==='+str(i)+'&&loading===0')
  print(i,ev('[ctx.state, unit.sources.length,document.querySelector("#subtitle").innerText]'),flush=True)
 p.locator('#next').click();wait('unit?.deep &&!loading&&unit.part==="Глубина"&&unit.sources.filter(s=>s.buffer).length===2')
 if len(sys.argv)==1:
  ev('''()=>{window.readings=[];let data=new Float32Array(2048);window.testInterval=setInterval(()=>{analysis.getFloatTimeDomainData(data);readings.push([ctx.currentTime,Math.sqrt(data.reduce((a,x)=>a+x*x,0)/data.length)])},100)}''')
  p.wait_for_timeout(108000)
  print('live',ev('''()=>{clearInterval(testInterval);return [readings.length,Math.min(...readings.map(x=>x[1])),Math.max(...readings.map(x=>x[1])),unit.sources.length,ctx.currentTime,unit.part]}'''),flush=True)
  assert ev('readings.length>800&&readings.every(x=>x[1]>.0001)')
 assert not errors,errors
 print('passed',flush=True)
 b.close()
