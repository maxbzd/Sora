"""Summarise the sound at each end of a transition without changing samples."""
import json,subprocess as sp,numpy as np
from pathlib import Path
d=Path('web/studio/long')
def read(n):return json.loads((d/(n+'.js')).read_text().split('=')[1])
B=read('bank')
def signature(y):
    # Overlapping half-second windows. Include the bass register, spectral
    # balance, stereo width, and level at the actual hand-off.
    w=np.lib.stride_tricks.sliding_window_view(y,4000,axis=0)[::2000]
    p=np.mean(abs(np.fft.rfft(w*np.hanning(4000)))**2,axis=(0,1))
    bands=np.add.reduceat(p,[0,23,30,38,48,71,105,155,302,600,1200])
    width=np.sqrt(np.mean((y[:,0]-y[:,1])**2)/np.mean((y[:,0]+y[:,1])**2))
    return np.round(np.r_[np.sqrt(bands/bands.sum()),min(width,1),np.log10(np.mean(y*y))*1.25],4).tolist()
for t in B:
    y=np.frombuffer(sp.check_output(['ffmpeg','-v','quiet','-i',d/t['file'],'-ar','8000','-ac','2','-f','f32le','-']),np.float32).reshape(-1,2)*t['gain']
    for name,sec in [('head',0),('tail',50)]:
        idx=round((t['phase']+sec*t['speed'])*8000)
        t[name]=signature(y[idx:idx+48000])
(d/'bank.js').write_text('const deepBank='+json.dumps(B,separators=(',',':'))+'\n')
