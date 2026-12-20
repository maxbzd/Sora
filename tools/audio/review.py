"""Local listening test. Build only from the shipped Focus bank. No raw captures."""
from pathlib import Path
import json
import subprocess as sp
from tempfile import TemporaryDirectory

import numpy as np
from ab import DURATION, OVERLAP, clip, decode, detect, j, measure, sr


def join(a, b):
    origin = clip(a)[42*sr:].copy()
    incoming = clip(b)[:22*sr]
    t = np.arange(OVERLAP)/OVERLAP
    grid = np.linspace(0, 1, 97)
    up = np.interp(t, grid, np.sin(grid*np.pi/2))[:,None]
    down = np.interp(t, grid, np.cos(grid*np.pi/2))[:,None]
    gain = np.interp(t, grid[::2], j[f'{a}-{b}'])[:,None]
    origin[-OVERLAP:] = (origin[-OVERLAP:]*down+incoming[:OVERLAP]*up)*gain
    y = np.concatenate([origin, incoming[OVERLAP:]])
    fade = np.sin(np.linspace(0,np.pi/2,sr))[:,None]
    y[:sr] *= fade
    y[-sr:] *= fade[::-1]
    assert y.shape == (DURATION*sr,2)
    return y


def render(case, tmp, i):
    tracks = [join(case['from'],case[k]) for k in ('a','b')]
    if any(detect(t) for t in tracks):
        return False
    paths = [tmp/f'{2*i+k}.flac' for k in range(2)]
    def encode(gain):
        stats = []
        for y, f in zip(tracks, paths):
            sp.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(sr),'-ac','2','-i','-',
                    '-af',f'volume={gain}dB','-map_metadata','-1','-sample_fmt','s16',f],
                   input=y.astype('<f4').tobytes(),check=True)
            stats.append(measure(f))
        return stats
    stats = encode(0)
    if abs(stats[0][0]-stats[1][0])>.2:
        return False
    # A common scalar for both tracks, preserving an identical lead-in.
    final = encode(-24.5-np.mean([s[0] for s in stats]))
    if any(abs(loud+24.5)>.16 or peak>=-3 for loud,_,peak in final):
        return False
    a,b = map(decode,paths)
    assert np.array_equal(a[:8*sr], b[:8*sr])
    assert np.mean((a[-10*sr:]-b[-10*sr:])**2)>.00001
    print(i, case, final, flush=True)
    return True


if __name__=='__main__':
    cases=json.loads(sp.check_output(['node','tools/audio/review.mjs']))
    out=Path('web/review')
    out.mkdir(exist_ok=True)
    Path('scratch').mkdir(exist_ok=True)
    with TemporaryDirectory(dir='scratch') as folder:
        tmp=Path(folder)
        used=set()
        for i,(lo,hi) in enumerate([(5,20),(20,65),(65,150)]):
            for c in cases:
                ids={c['from'], c['a'], c['b']}
                if lo<=c['step']<hi and not used.intersection(ids) and render(c,tmp,i):
                    used.update(ids)
                    break
            else:
                raise RuntimeError(f'No matched comparison for interval {lo} to {hi}')
        for f in tmp.glob('*.flac'):
            f.replace(out/f.name)
