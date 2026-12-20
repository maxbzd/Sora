"""Check continuous ball travel, inversion, alternate passes and live audio."""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/design/'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio'])
    p=b.new_page(viewport={'width':1440,'height':900})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(url+'?mode=9')
    p.wait_for_function('identity===9 && entrance===2')
    p.evaluate("""()=>{
      // The actual drawing helpers are now scoped to each canvas. Inspect
      // filled circles on the stage without replacing the global point helper.
      const arc=pen.arc.bind(pen),fill=pen.fill.bind(pen)
      let circle
      pen.arc=(...params)=>{circle=params;arc(...params)}
      let dots=[],holes=0,triples=0,last=[]
      pen.fill=(...args)=>{
        const [x,y,radius]=circle
        if(!(x===-.83 && y===.01) && pen.fillStyle==='#ffffff'){
          const v=pen.getTransform().transformPoint({x,y})
          dots.push({x:v.x,y:v.y,radius})
        }
        if(pen.fillStyle==='#000000' && radius===.076)holes++
        fill(...args)
      }
      opacity=1;entering=2
      for(let i=0;i<=80*30;i++){
        dots=[]
        pen.save();pen.scale(r,r);pictures[9](i/30);pen.restore()
        if(dots.length===3){
          triples++
          if(i%600===507){
            const area=dots.reduce((sum,p)=>sum+p.radius**2,0)
            if(Math.abs(area-.076**2)>1e-7)throw Error('split area')
          }
        }
        if(!dots.length)throw Error('missing ball at '+i)
        for(const v of dots){
          if(!(v.x>0 && v.x<width && v.y>0 && v.y<height*.6))throw Error('bounds '+i)
          if(last.length && !last.some(q=>Math.hypot(v.x-q.x,v.y-q.y)<r*.17))
            throw Error('jump at '+i)
        }
        last=dots
        if(i%60===0)pen.clearRect(-cx,-cy,width,height)
      }
      pen.arc=arc;pen.fill=fill
      if(!holes||!triples)throw Error('missing inversion or split')
    }""")
    p.click('#play')
    p.wait_for_function('playing && unit?.shapeClip && clocks[9]>2')
    p.keyboard.press('h')
    p.wait_for_function('immersion===1 && clocks[9]>5.5')
    p.keyboard.press('h')
    p.wait_for_function('immersion===0')
    p.click('#play')
    p.wait_for_function('energy===0')
    paused=p.evaluate('clocks[9]')
    p.wait_for_timeout(200)
    assert paused==p.evaluate('clocks[9]')
    assert not errors,errors
    print('Shape paths, live clip, cinema and pause passed')
    b.close()
