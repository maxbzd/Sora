"""Blind continuation test using matched, mid-session Focus excerpts."""
import json
from pathlib import Path
import subprocess as sp
import tempfile

import numpy as np
from scipy.signal import correlate

from align import align
from detect import detect
from matches import clip
from measure import measure
from scan import b, decode, j, path, sr

OUT = Path('web/ab')
DURATION = 30
OVERLAP = 6*sr
# Planner seed, zero-based step of the incoming clip, seconds before transition.
CASES = [(6988694, 34, 8), (41932164, 79, 6), (38437817, 86, 11)]


def transition(seed, step):
    script = """
    const P=require('./web/studio/deep.js'),fs=require('fs')
    const [b,e,m]=['bank','errors','matches'].map(k=>JSON.parse(fs.readFileSync('web/studio/long/'+k+'.js','utf8').split('=')[1]))
    const [seed,step]=process.argv.slice(1).map(Number)
    const p=new P(seed,b,e,0,5,179.57,m)
    const route=Array.from({length:step+1},()=>b.indexOf(p.next()))
    console.log(JSON.stringify(route.slice(-2)))
    """
    return json.loads(sp.check_output(['node','-e',script,str(seed),str(step)]))


def continuous(index, lead):
    """Locate the outgoing take in its full recording, before the player cut."""
    t = b[index]
    assert t['part'] == (3 if t['channel']==101 else 2)
    source = {1:'Focus-long/raw/01-2-1797588306575.webm',
              2:'Focus-long/raw/02-2-1797588357174.webm',
              101:'Focus-vault/audio/1797625026997-01/03.webm'}[t['channel']]
    start = t['start'] + 25
    x = decode(source, 83, start)
    raw = decode(path/'long'/t['file'])
    ref = raw[46*sr:48*sr,0]
    k = int(correlate(x[:25*sr,0], ref, mode='valid', method='fft').argmax())
    assert np.corrcoef(x[k:k+len(ref),0],ref)[0,1] > .99999
    # Use the same (constant) phase/speed correction for both versions.
    origin = k/sr + t['phase'] + 35*t['speed'] - 46
    left = start + origin + (15-lead)*t['speed']
    right = left + DURATION*t['speed']
    pts = np.fromstring(sp.check_output(['ffprobe','-v','quiet','-select_streams','a:0',
        '-show_entries','packet=pts_time','-of','csv=p=0',source]),sep='\n')
    selected = pts[(pts>=left-.5)&(pts<=right+.5)]
    assert len(selected)>500 and np.max(abs(np.diff(selected)-.06))<.0011
    y = align(x, dict(t,phase=origin))*t['gain']
    audio = y[(15-lead)*sr:(15-lead+DURATION)*sr].copy()
    # Confirm that the shared passage is the actual outgoing player take.
    outgoing = clip(index)[(50-lead)*sr:-sr]
    assert np.corrcoef(outgoing.ravel(),audio[:len(outgoing)].ravel())[0,1]>.99
    return audio


def pair(seed, step, lead):
    a, c = transition(seed, step)
    assert b[a]['state']==b[c]['state']
    original = continuous(a,lead)
    cut = lead*sr
    following = clip(c)[:len(original)-cut]
    mix = original.copy()
    theta = np.linspace(0,np.pi/2,97)
    t = np.arange(OVERLAP)/OVERLAP
    fade_in = np.interp(t*96,np.arange(97),np.sin(theta))[:,None]
    fade_out = np.interp(t*96,np.arange(97),np.cos(theta))[:,None]
    gain = np.interp(t*48,np.arange(49),j[f'{a}-{c}'])[:,None]
    mix[cut:cut+OVERLAP] = (original[cut:cut+OVERLAP]*fade_out+following[:OVERLAP]*fade_in)*gain
    mix[cut+OVERLAP:] = following[OVERLAP:]
    ramp = np.sin(np.linspace(0,np.pi/2,sr))[:,None]
    for y in (original,mix):
        y[:sr] *= ramp
        y[-sr:] *= ramp[::-1]
        assert y.shape==(DURATION*sr,2) and not detect(y)
    return original,mix


def build(folder):
    for i, case in enumerate(CASES):
        tracks = pair(*case)
        masters = [folder/f'{2*i+k}.wav' for k in range(2)]
        for y, f in zip(tracks, masters):
            sp.run(['ffmpeg','-v','error','-f','f32le','-ar',str(sr),'-ac','2','-i','-',
                    '-c:a','pcm_f32le',f],input=y.astype('<f4').tobytes(),check=True)
        # A single gain per pair preserves a sample-identical opening.
        gain = -24.5 - np.mean([measure(f)[0] for f in masters])
        for f in masters:
            dest = f.with_suffix('.flac')
            sp.run(['ffmpeg','-v','error','-i',f,'-af',f'volume={gain}dB',
                    '-map_metadata','-1','-sample_fmt','s16',dest],check=True)
            loud, span, peak = measure(dest)
            print(dest.name,loud,span,peak,flush=True)
            assert abs(loud+24.5)<=.21 and peak < -3
        x,y = [decode(f.with_suffix('.flac')) for f in masters]
        assert x.shape==y.shape==(DURATION*sr,2)
        assert np.array_equal(x[:case[2]*sr],y[:case[2]*sr])
        assert np.mean((x[-10*sr:]-y[-10*sr:])**2)>.00001


if __name__=='__main__':
    OUT.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory(dir=OUT.parent) as tmp:
        build(Path(tmp))
        for f in Path(tmp).glob('*.flac'):
            f.replace(OUT/f.name)
