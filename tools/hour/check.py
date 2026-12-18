import subprocess as sp,numpy as np
from pathlib import Path
from scipy import signal
import sys
root=Path('Focus-hour/raw')
def sound(f,dur=14):
 data=f.read_bytes() if f.stat().st_size<4000000 else open(f,'rb').read(1024).split(bytes.fromhex('1f43b675'))[0]+open_tail(f)
 return np.frombuffer(sp.run(['ffmpeg','-loglevel','quiet','-i','-','-ac','1','-ar','4000','-f','f32le','-'],input=data,stdout=sp.PIPE).stdout,np.float32)[-dur*4000:]
def open_tail(f):
 with open(f,'rb') as a:
  a.seek(-900000,2);tail=a.read();return tail[tail.find(bytes.fromhex('1f43b675')):]
if __name__=='__main__':
 files=sorted(root.glob('*.webm'))
 ys=[]
 for f in files:
  y=sound(f)
  if len(y)<200:continue
  sim=[round(float(np.max(signal.correlate(y,x,method='fft'))/(np.linalg.norm(x)*np.linalg.norm(y)+1e-10)),2) for x in ys]
  print(f.stem.split('-')[-1],round(f.stat().st_size/1e6,1),'MB',len(y)/4000,'s',round(float(10*np.log10(1e-12+(y*y).mean())),1),'dB', max(sim,default=0),'with',sim.index(max(sim))+1 if sim else '-')
  ys.append(y)
