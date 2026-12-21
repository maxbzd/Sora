"""Check stable impacts, pointer ripples and live Rain playback."""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio'])
    p=browser.new_page(viewport={'width':1440,'height':900})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(url+'?mode=13')
    p.wait_for_function('identity===13 && entrance===2')
    p.evaluate("""()=>{
      const ellipse=pen.ellipse.bind(pen)
      let hits=[]
      pen.ellipse=(x,y,rx,ry)=>{
        if(!(rx>ry&&ry>0))throw Error('Bad perspective')
        hits.push([x,y,rx])
      }
      function rings(t){
        hits=[]
        pen.save();pen.scale(r,r)
        pictures[13](t,1/60)
        pen.restore()
        return hits
      }
      const first=rings(0)
      if(first.length<12)throw Error('Missing rings')
      const second=rings(.01)
      if(!first.some(([x,y,r])=>second.some(([X,Y,R])=>x===X&&y===Y&&R>r)))
        throw Error('Moving centre or no expansion')
      dispatchEvent(new PointerEvent('pointermove',{clientX:cx,clientY:cy,isPrimary:true,pointerType:'mouse'}))
      rings(.02)
      const atPointer=t=>rings(t).some(([x,y])=>Math.hypot(x,y)<.01)
      if(!atPointer(.3)||atPointer(1.6)||atPointer(1.8))throw Error('Pointer trail did not settle')
      pen.ellipse=ellipse
    }""")
    p.click('#play')
    p.wait_for_function('playing && clocks[13]>1 && f1>0')
    p.keyboard.press('h')
    p.wait_for_function('immersion===1')
    p.mouse.move(940,520,steps=10)
    p.keyboard.press('h')
    p.wait_for_function('immersion===0')
    p.click('#play')
    p.wait_for_function('!playing && energy===0')
    frozen=p.evaluate('canvas.toDataURL()')
    p.wait_for_timeout(200)
    assert frozen==p.evaluate('canvas.toDataURL()')
    p.keyboard.press('ArrowRight')
    p.wait_for_function('identity===14')
    assert not errors,errors
    browser.close()
    print('Rain rings, cursor, playback, cinema, pause and switch passed')
