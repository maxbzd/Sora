"""Compare both native stereo loop versions using actual Chromium MP3 decoding."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--mute-audio','--disable-gpu'])
    p=b.new_page()
    p.goto('http://localhost:3000/studio/')
    p.evaluate('ctx=new OfflineAudioContext(2,48000,48000)')
    improved=0
    for index in range(16,33):
        before,after=p.evaluate('''async i=>{
          const raw=await sample(groups[i].takes[0],false)
          const sr=raw.sampleRate, k=Math.round(sr*(i===16?3.6:i===17?4:2.1))
          const unit={serial:revision,sources:[],bus:ctx.createGain()}
          await sessionSound(unit,{i,t:groups[i].takes[0]})
          const active=unit.sources[0]
          return [false,true].map(adjust=>{
            const {data,loopStart}=sustain(raw,i,adjust)
            if(adjust&&(!active.loop||active.loopStart!==loopStart||active.buffer.length!==data.length))
              throw Error('Player is using different boundaries')
            const start=Math.round(loopStart*sr)-k
            const end=data.length
            if(start+k>=end-k)throw Error('short')
            const err=[]
            let peak=0
            for(let c=0;c<2;c++){
              const y=data.getChannelData(c),x=raw.getChannelData(c)
              const change=Math.abs(y[end-1]-y[start+k])
              if(Math.abs(change-Math.abs(x[start+k-1]-x[start+k]))>1e-6)throw Error('jump')
            }
            for(let block=0;block<k;block+=4800){
              let expected=0,actual=0
              for(let c=0;c<2;c++){
                const y=data.getChannelData(c),x=raw.getChannelData(c)
                for(let j=block;j<block+4800;j++){
                  const phi=j*Math.PI*.5/(k-1)
                  expected+=(x[end-k+j]*Math.cos(phi))**2+(x[start+j]*Math.sin(phi))**2
                  actual+=y[end-k+j]**2
                  peak=Math.max(peak,Math.abs(y[end-k+j]))
                }
              }
              err.push(Math.abs(10*Math.log10(actual/expected)))
            }
            return {worst:Math.max(...err),mean:err.reduce((x,y)=>x+y)/err.length,peak,length:data.duration-loopStart}
          })
        }''',index)
        assert after['worst']<=before['worst']+.001 and after['mean']<=before['mean']+.001,(index,before,after)
        assert after['length']>=before['length']*.939 and after['peak']<.82
        improved+=after['worst']<before['worst']-.001
        print(index,round(before['worst'],3),round(after['worst'],3),flush=True)
    print(improved,'of 17 improved')
    assert improved==13
    b.close()
