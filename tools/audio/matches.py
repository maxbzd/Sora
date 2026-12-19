"""Measure beat shape and tonal balance at both ends of the actual Focus clips."""
import json
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.signal import resample_poly

from align import align
from fix import apply
from scan import b, decode, path, sr

base = path/'long'
openings = json.loads((base/'openings.js').read_text().split('=')[1])
patches = json.loads(Path('tools/audio/patch.json').read_text())
# The drum accents in this take lead the next downbeat by ~115 ms.
adjusted = next(i+1 for i,t in enumerate(openings) if t['file']=='focus-first-1.opus')
advance = .115
length = 6*sr


def clip(i):
    if i == len(b):
        return decode(path/'intro.mp3',193)[round(sr*6.45):round(sr*192.02)]*5.37
    if i < len(b):
        t = b[i]
        raw = decode(base/t['file']).copy()
        apply(raw, t.get('patches', patches.get(str(i), [])))
        return align(raw, t)*t['gain']
    opening = i-len(b)
    t = openings[opening-1]
    raw = apply(decode(base/t['file'],67).copy(), t['patches'])
    end = t['offset'] + t['span'] - (advance if opening == adjusted else 0)
    return raw[round(t['offset']*sr):round(end*sr)]*t['gain']


def features(y):
    # Six seconds at 12 kHz. Compare spectrum, width, level, treble and mids.
    frames = y.reshape(12,6000,2)*np.hanning(6000)[None,:,None]
    p = np.sum(abs(np.fft.rfft(frames,axis=1))**2, axis=(0,2))
    width = np.sqrt(np.mean((y[:,0]-y[:,1])**2)/np.mean((y[:,0]+y[:,1])**2))
    bands = np.sqrt(np.add.reduceat(p,[0,20,25,30,38,48,71,105,155,302,600,1200,2000])/p.sum())
    env = []
    # Fold twelve beats into 20 ms bins for both the music and the attacks.
    for z in [y, np.diff(y,axis=0,prepend=y[:1])]:
        level = np.sqrt(np.mean(z.reshape(12,25,240,2)**2,axis=(2,3)))
        env.extend(np.r_[level.mean(0)/level.mean()*.14, level.std()/level.mean()*.4])
    return np.r_[bands, min(width,1)*.7, 1.05*np.log10(np.mean(y*y)),
                 .45*np.log10(p[750:].sum()/p.sum()), .38*np.log10(p[100:].sum()/p.sum()), env]


def correction(tail, head):
    # Recalculate the changed row only, leaving legacy sessions intact.
    theta = np.linspace(0,np.pi/2,length)[:,None]
    u, v = tail*np.cos(theta), head*np.sin(theta)
    def power(z):
        return (z*z).reshape(24,-1).mean(1)
    target = power(u)+power(v)
    delta = gaussian_filter1d(10*np.log10(target/power(u+v)),.88).clip(-2.4,2.4)
    curve = np.round(10**(np.interp(np.arange(49),np.arange(1,49,2),delta)/20),4)
    curve[0] = curve[-1] = 1
    mixed = (u+v)*np.interp(np.linspace(0,48,length),np.arange(49),curve)[:,None]
    err = abs(10*np.log10(power(mixed)/target)).max()
    assert abs(mixed).max() < .82
    return dict(error=round(float(err),3), curve=curve.tolist())


def build():
    shifted = clip(len(b)+adjusted)[-length:]
    heads, tails, row = [], [], []
    for i in range(len(b)+1+len(openings)):
        y = clip(i)
        tails.append(features(resample_poly(y[-length:],1,4,axis=0)))
        if i < len(b):
            heads.append(features(resample_poly(y[:length],1,4,axis=0)))
            row.append(correction(shifted,y[:length]))
    distances = np.linalg.norm(np.array(tails)[:,None,:]-heads,axis=2)
    data = dict(cost=np.rint(1000*distances).astype(int).tolist(),
                opening=adjusted, advance=advance, row=row)
    (base/'matches.js').write_text('const focusMatches='+json.dumps(data,separators=(',',':'))+'\n')


if __name__ == '__main__':
    build()
