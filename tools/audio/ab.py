"""Build paired 90s Focus stimuli. Run from the repo root with Git LFS audio."""
from pathlib import Path
import subprocess as sp
import json
import numpy as np
from scan import sr, b, j, path, decode
from matches import clip, openings
from measure import measure
from detect import detect

out = Path('web/ab')
out.mkdir(exist_ok=True)
temp = Path('scratch/ab')
temp.mkdir(parents=True,exist_ok=True)
duration = 90
frames = duration*sr
overlap = 6*sr
matches=json.loads((path/'long/matches.js').read_text().split('=',1)[1])
theta=np.linspace(0,np.pi/2,97)
fade=np.interp(np.arange(overlap)/overlap*96,np.arange(97),np.sin(theta))[:,None]

def mix(opening,seed):
    script="""
    const P=require('./web/studio/deep.js'),fs=require('fs')
    const [b,e,m]=['bank','errors','matches'].map(k=>JSON.parse(fs.readFileSync('web/studio/long/'+k+'.js','utf8').split('=')[1]))
    const [seed,o,lead]=process.argv.slice(1).map(Number)
    const p=new P(seed,b,e,o,5,lead,m)
    console.log(JSON.stringify(Array.from({length:3},()=>b.indexOf(p.next()))))
    """
    previous=len(b)+opening
    y=clip(previous)
    lead=len(y)/sr-6
    sequence=json.loads(sp.check_output(['node','-e',script,str(seed),str(opening),str(lead)]))
    print('plan',opening,lead,sequence,flush=True)
    for k in sequence:
        if len(y)>=frames:break
        h=clip(k)
        curve=matches['row'][k]['curve'] if previous==len(b)+matches['opening'] else j[f'{previous}-{k}']
        gain=np.interp(np.arange(overlap)/overlap*48,np.arange(49),curve)[:,None]
        y[-overlap:]=(y[-overlap:]*fade[::-1]+h[:overlap]*fade)*gain
        y=np.concatenate((y,h[overlap:]))
        previous=k
    return y[:frames].copy()

def control(file,start):
    # Trim after decoding, since the WebM clock can contain gaps before the cut.
    pts=np.fromstring(sp.check_output(['ffprobe','-v','quiet','-show_entries','packet=pts_time',
        '-of','csv=p=0',file]),sep='\n')
    a=round(start/.06)
    segment=pts[a-1:a+duration*100//6+2]
    assert len(segment)>1500 and np.diff(segment).max()<.081
    return np.frombuffer(sp.check_output(['ffmpeg','-v','error','-i',file,'-af',
        f'atrim=start_sample={start*sr}:end_sample={(start+duration)*sr}',
        '-ar',str(sr),'-ac','2','-f','f32le','-']),np.float32).reshape(-1,2).copy()

def save(y,index,opening):
    assert y.shape==(frames,2)
    # Apply the very same attack to both members of the pair.
    attack=sr if openings[opening-1]['file'].startswith('focus-first') else overlap
    y[:attack]*=fade[::overlap//attack]
    y[-2*sr:]*=fade[::-3]
    hits=detect(y)
    print('scan',index,hits,flush=True)
    assert not hits
    raw=temp/f'source{index}.f32'
    y.astype('f').tofile(raw)
    def export(dest,gain,codec):
        sp.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(sr),'-ac','2',
                '-i',raw,'-af',f'volume={gain}dB','-map_metadata','-1',*codec,dest],check=True)
    master=temp/f'master{index}.wav'
    export(master,0,['-c:a','pcm_f32le'])
    gain=-24.5-measure(master)[0]
    ext,opts="flac",["-sample_fmt","s16"]
    dest=out/f'{index}.{ext}'
    export(dest,gain,opts)
    loud,span,peak=measure(dest)
    print(index,ext,loud,span,peak,flush=True)
    assert abs(loud+24.5)<=.16 and peak<-3
    assert len(decode(dest,91))==frames

    raw.unlink()
    master.unlink()

if __name__=='__main__':
    for i,(opening,seed,file,start) in enumerate([
        (5,9632581,'Focus-long/raw/01-2-1797588306575.webm',2852),
        (3,28897743,'Focus-long/raw/02-2-1797588357174.webm',1723),
        (1,38530324,'Focus-long/raw/02-2-1797588357174.webm',2662)
    ]):
        save(control(file,start),2*i,opening)
        save(mix(opening,seed),2*i+1,opening)
