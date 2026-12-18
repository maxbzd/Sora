import numpy as np,subprocess as sp
from pathlib import Path
from scipy import signal
from itertools import groupby
def load(f,hz=48000,c=2):
 return np.frombuffer(sp.check_output(['ffmpeg','-loglevel','quiet','-i',f,'-ar',str(hz),'-ac',str(c),'-f','f32le','-']),dtype='f4').reshape(-1,c)
def waves(y):
 y=signal.resample_poly(y.mean(axis=1),1,12)
 return [signal.sosfilt(signal.butter(3,b,fs=4000,btype='bandpass',output='sos'),y) for b in [(30,170),(180,650),(670,1790)]]
def sim(a,b):
 return np.array([np.max(signal.correlate(x,y,method='fft'))/max(np.linalg.norm(x)*np.linalg.norm(y),1e-10) for x,y in zip(a,b)])
def label(f):return f.stem.split('-',2)[-1][:-3]
if __name__=='__main__':
 for n,files in groupby(sorted(Path('Endel-Modes/raw').glob('*.webm')),key=label):
  print(n);allw=[]
  for f in files:
   y=load(f);w=waves(y[96000:]);print(f.stem[-2:],len(y)//48000,round(10*np.log10(1e-10+(y*y).mean())),*[np.round(sim(w,r),2) for r in allw]);allw.append(w)
