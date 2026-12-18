"""Decode the added Focus takes and check the actual stereo samples after repair."""
import sys
sys.path.insert(0,'tools/audio')
from fix import apply, decode, path, sr, b, db, np
from detect import detect
from measure import measure
for t in b[40:]:
    new=path/'long'/t['file']
    raw=decode(new).copy()
    fixed=apply(raw,t['patches'])*t['gain']
    assert raw.shape[1]==2
    assert not detect(fixed), t['file']
    assert abs(fixed).max()<.7, t['file']
    power=db((fixed[:len(fixed)//480*480].reshape(-1,480,2)**2).mean((1,2)))
    assert power.min()>-55,(t['file'],power.min())
    for audio in [new,path/'compat'/new.with_suffix('.mp3').name]:
        loud,_,peak=measure(audio,t['phase'],56,t['gain'])
        print(audio.name,loud,peak,flush=True)
        assert abs(loud+24.5)<.95 and peak<-3, audio
