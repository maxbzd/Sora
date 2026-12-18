from pathlib import Path
import numpy as np,subprocess as sp
from scipy.signal import correlate
def load(f):
 h=bytes.fromhex('1f43b675')
 with open(f,'rb') as p:
  hdr=p.read(1024).split(h)[0]
  p.seek(max(0,f.stat().st_size-700000));tail=p.read();data=hdr+tail[tail.find(h):]
 return np.frombuffer(sp.run(['ffmpeg','-v','quiet','-i','-','-ac','1','-ar','4000','-f','f32le','-'],input=data,stdout=sp.PIPE).stdout,np.float32)[-60000:]
def stats():
 a=[load(f) for f in sorted(Path('Focus-hour/raw').glob('*.webm'))]
 for f in sorted(Path('Focus-long/raw').glob('*.webm')):
  b=load(f)
  if len(b)<1000:continue
  x=[np.max(abs(correlate(b,y,method='fft')))/(np.linalg.norm(y)*np.linalg.norm(b)+1.e-14) for y in a]
  print(f.name,round(10*np.log10(np.mean(b*b)+1.e-12),2),np.argmax(x)+1,round(float(max(x)),3))
if __name__=='__main__':stats()
