"""Check the solar handover, continuous horizon, playback and pause."""
from playwright.sync_api import sync_playwright
import sys

url=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio'])
    p=browser.new_page(viewport={'width':1440,'height':900})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(url+'?mode=14')
    p.wait_for_function('identity===14 && entrance===2')
    p.evaluate("""()=>{
      const arc=pen.arc.bind(pen)
      let limbs=[]
      pen.arc=(x,y,radius,start,end)=>{
        if(radius>.5&&radius<.8){
          const h=y+radius
          if(Math.abs(y+radius*Math.sin(start))>.0001||
             Math.abs(y+radius*Math.sin(end))>.0001)throw Error('Detached limb')
          limbs.push(h)
        }
        arc(x,y,radius,start,end)
      }
      let previous
      for(let k=0;k<=420;k++){
        limbs=[]
        pen.save();pen.scale(r,r);pictures[14](k/10);pen.restore()
        if(limbs.length!==2||Math.min(...limbs)<=0)throw Error('Missing arc')
        if(previous&&limbs.some((h,i)=>Math.abs(h-previous[i])>.025))throw Error('Jump')
        if(k%210===0 && limbs[(k/210)%2]<.9)throw Error('Wrong orientation')
        if(k%210===105 && Math.abs(limbs[0]-limbs[1])>.001)throw Error('Unbalanced handover')
        previous=limbs
        if(k%15===0)pen.clearRect(-cx,-cy,width,height)
      }
      pen.arc=arc;frame=-1
    }""")
    p.click('#play')
    p.wait_for_function('playing && clocks[14]>.8 && f1>0')
    p.keyboard.press('h')
    p.wait_for_function('immersion===1')
    p.keyboard.press('h')
    p.wait_for_function('immersion===0')
    p.click('#play')
    p.wait_for_function('!playing && energy===0')
    frozen=p.evaluate('canvas.toDataURL()')
    p.wait_for_timeout(250)
    assert frozen==p.evaluate('canvas.toDataURL()')
    p.keyboard.press('ArrowRight')
    p.wait_for_function('identity===15')
    assert not errors,errors
    browser.close()
    print('Solar handover, playback, cinema, pause and switch passed')
