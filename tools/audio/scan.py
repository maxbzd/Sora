import numpy as np, json,subprocess as sp
from pathlib import Path
from scipy.signal import butter,sosfilt
from scipy.fft import rfft
path=Path('web/studio')
b,j=[json.loads((path/'long'/x).read_text().split('=')[1]) for x in ['bank.js','joins.js']]
seq=json.load(open('tools/audio/plan.json'))[:27]
sr=48000
def decode(f,duration=58,start=0):
 return np.frombuffer(sp.check_output(['ffmpeg','-loglevel','error','-ss',str(start),'-i',f,'-t',str(duration),'-ar',str(sr),'-ac','2','-f','f32le','-']),np.float32).reshape(-1,2)
def db(r):return 10*np.log10(np.maximum(1e-18,r))
def rms(x):return db(np.mean(x*x))
def bands(x):
 v=x[:len(x)//4800*4800].reshape(-1,4800,2)
 p=np.mean(abs(rfft(v*np.hanning(4800).astype('f')[None,:,None],axis=1))**2,axis=(0,2))/4320000
 return np.round(db(np.add.reduceat(p,[0,200,500,800,1200,1600,1800])),1)
def test(x):
 v=x[:len(x)//240*240].reshape(-1,240,2)
 power=db((v*v).mean((1,2)))
 k=np.diff(v.reshape(-1,2),n=2,axis=0)
 a=abs(k).max(1);i=a.argmax()
 return ' '.join([str(round(float(x),2)) for x in [rms(x),abs(x).max(),power.min(),np.argmin(power)*.005,db(a.max()**2),i/sr,np.max(abs(np.diff(power)))]])
if __name__=='__main__':
 for f in ['ref','demo']+[str(i) for i in range(40)]:
  if f=='ref':x=decode(path/'reference.mp3',185.57,6.45)*5.37
  elif f=='demo':x=decode('examples/Sona-Focus-Matched.mp3',185.57)
  else:
   t=b[int(f)];x=decode(path/'long'/t['file'])*t['gain'];x=x[round(sr*t['phase']):round(sr*t['phase'])+56*sr]
  print(f,test(x),bands(x),flush=True)
