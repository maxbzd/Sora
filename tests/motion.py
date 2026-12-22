"""Sample every drawing over a full entrance and several phrases, plus live audio."""
from playwright.sync_api import sync_playwright
import sys

url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio'])
    p=b.new_page(viewport={'width':1280,'height':720})
    errors=[]
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.goto(url)
    p.click('#play')
    p.wait_for_function('playing && !loading && unit && energy>.8 && f1>0')
    p.keyboard.press('ArrowRight')
    p.wait_for_function('identity===1 && !loading && clocks[1]>.6 && f1>0')
    p.click('#play')
    p.wait_for_function('energy===0 && entrance===2')
    assert p.evaluate("""async()=>{
      const before=clocks[1]
      await new Promise(resolve=>setTimeout(resolve,160))
      return clocks[1]===before
    }""")
    counts=p.evaluate("""()=>{
      const counts=pictures.map(()=>new Set())
      const calls=['arc','ellipse','lineTo','moveTo','rect','fillRect','rotate','translate','scale']
      let index=0, signature=0
      for(const name of calls){
        const fn=pen[name].bind(pen)
        pen[name]=(...args)=>{
          if(!args.every((arg,i)=>Number.isFinite(arg)||(name==='arc'&&i===5&&typeof arg==='boolean'))) throw Error(titles[index]+' invalid geometry')
          for(const arg of args)signature=(signature*31+Math.round(arg*1000))|0
          return fn(...args)
        }
      }
      opacity=1
      for(let k=0;k<90;k++){
        const t=k<20?k/10:2+(k-20)*.31
        entering=Math.min(t,2)
        focusTime=t
        pictures.forEach((fn,i)=>{
          index=i;signature=0
          pen.save();fn(t);pen.restore()
          if(k>=20)counts[i].add(signature)
        })
      }
      return counts.map(set=>set.size)
    }""")
    assert len(counts)==34 and min(counts)>8,counts
    assert not errors,errors
    b.close()
    print('34 animated drawings, entrance, playback and pause passed')
