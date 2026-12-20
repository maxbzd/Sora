"""Build the private four-day Focus comparison. Run from repository root."""
from pathlib import Path
import json
import subprocess as sp
import tempfile

import numpy as np
from detect import detect
from fix import apply, repair
from matches import clip
from measure import measure
from scan import sr, j

out = Path('web/trial')
sources = sorted(Path('Focus-long/raw').glob('*.webm'))
step = 50*sr
overlap = 6*sr


def control(source):
    # Keep consecutive decoded samples, ignoring recorder timestamp jitter.
    # Repair impulsive dropouts only with audio from the same take.
    start = 1320*sr
    with sp.Popen(['ffmpeg','-loglevel','error','-i',source,'-af',
                   f'atrim=start_sample={start}:end_sample={start+36*step}',
                   '-ac','2','-ar',str(sr),'-f','f32le','-'],stdout=sp.PIPE) as p:
        # Keep a second of context at each edge for defects straddling
        # the analysis blocks. Run repairs on the original sample timeline.
        audio = np.empty((36*step,2),np.float32)
        assert p.stdout.readinto(audio)==audio.nbytes
        events = []
        for k in range(36):
            lo = max(0,k*step-sr)
            x = audio[lo:(k+1)*step+sr]
            events.extend(lo/sr+t for t in detect(x*6)
                          if k*50<=lo/sr+t<(k+1)*50)
            rms = np.sqrt(np.mean((6*x.reshape(-1,480,2))**2,axis=(1,2)))
            events.extend(lo/sr+.005+.01*int(t) for t in np.flatnonzero(rms<.00056))
        regions = []
        for t in sorted(events):
            if regions and t<regions[-1][1]+.14:
                regions[-1][1]=t+.022
            else:
                regions.append([t-.022,t+.022])
        blocked = [(int((a-.055)*sr),int((b+.055)*sr)) for a,b in regions]
        print(source,len(regions),'repairs',round(sum(b-a for a,b in regions),3),'seconds',flush=True)
        for a,b in regions:
            assert .08<a<b<1799.92,(a,b)
            apply(audio,[repair(audio,a,b,exclude=blocked)])
        for k in range(36):
            yield audio[k*step:(k+1)*step]
        assert p.wait()==0


def engine(seed):
    script = """
    const P=require('./web/studio/deep.js'),fs=require('fs')
    const [b,e,m]=['bank','errors','matches'].map(k=>JSON.parse(fs.readFileSync('web/studio/long/'+k+'.js','utf8').split('=')[1]))
    const p=new P(+process.argv[1],b,e,0,5,179.57,m)
    console.log(JSON.stringify(Array.from({length:44},()=>b.indexOf(p.next())).slice(8)))
    """
    route = json.loads(sp.check_output(['node','-e',script,str(seed)]))
    assert len(set(route)) == 36
    t = np.arange(overlap)/overlap
    fade = np.sin(np.linspace(0,np.pi/2,97))
    up, down = [np.interp(t*96,np.arange(97),f)[:,None] for f in (fade,fade[::-1])]
    for k,i in enumerate(route):
        x = clip(i)
        if k:
            curve = np.interp(t*48,np.arange(49),j[f'{route[k-1]}-{i}'])[:,None]
            x[:overlap] = (x[:overlap]*up + tail*down)*curve
        yield x[:step]
        tail = x[step:].copy()


def build(i,parts,tmp):
    wav = tmp/'master.wav'
    fade='afade=in:d=6,afade=out:st=1794:d=6'
    with sp.Popen(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','2','-i','-',
                   '-af',fade,'-c:a','pcm_s16le',wav],stdin=sp.PIPE) as p:
        for block in parts:
            assert block.shape==(step,2) and np.max(np.abs(block))<.97
            p.stdin.write(block.astype('<f4',copy=False).tobytes())
        p.stdin.close()
        assert p.wait()==0
    loud,_,peak = measure(wav,0,1800)
    gain = -24.5-loud+.3  # measured average loss with this MP3 encoder
    assert peak+gain < -2
    file = tmp/'render.mp3'
    for _ in range(3):
        sp.run(['ffmpeg','-v','error','-y','-i',wav,'-map_metadata','-1','-af',
                f'volume={gain}dB','-b:a','192k',file],check=True)
        level,lra,peak = measure(file,0,1800)
        print(i,level,lra,peak,file.stat().st_size,flush=True)
        if abs(level+24.5)<.05:
            break
        gain += -24.5-level
    assert abs(level+24.5)<=.15 and peak<-2 and file.stat().st_size==43201196
    file.replace(out/f'{i}.mp3')


if __name__=='__main__':
    import sys
    Path('scratch').mkdir(exist_ok=True)
    selected = set(map(int,sys.argv[1:])) or set(range(4))
    with tempfile.TemporaryDirectory(dir='scratch') as tmp:
        for i,parts in enumerate([control(sources[0]),engine(6988694),
                                  engine(41932164),control(sources[1])]):
            if i in selected:
                build(i,parts,Path(tmp))
