"""Verify full decoded private masters, including the boundaries between blocks."""
from pathlib import Path
import sys,subprocess as sp
import numpy as np
sys.path.insert(0,'tools/audio')
from detect import detect
from measure import measure
from scan import sr

def check(f):
    loud,lra,peak=measure(f,0,1800)
    assert abs(loud+24.5)<=.15 and peak<-3
    assert f.stat().st_size==43201196
    events=[]
    tail=np.empty((0,2),dtype=np.float32)
    minimum=1
    with sp.Popen(['ffmpeg','-v','error','-i',f,'-f','f32le','-'],stdout=sp.PIPE) as p:
        for i in range(36):
            x=np.frombuffer(p.stdout.read(50*sr*8),np.float32).reshape(-1,2)
            assert x.shape==(50*sr,2)
            rms=np.sqrt(np.mean(x.reshape(-1,2400,2)**2,axis=(1,2)))
            minimum=min(minimum,np.min(rms[120 if not i else 0:-120 if i==35 else None]))
            events.extend(i*50-len(tail)/sr+t for t in detect(np.concatenate([tail,x])))
            tail=x[-4800:]
        assert not p.stdout.read() and p.wait()==0
    print(f,loud,lra,peak,'quietest 50ms inside',round(float(20*np.log10(minimum)),1),'dBFS','transient flags',len(events),events[:12],flush=True)
    assert minimum>.0001 and not events

if __name__=='__main__':
    for i in sys.argv[1:] or range(4):
        check(Path(f'web/trial/{i}.mp3'))
