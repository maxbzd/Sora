from pathlib import Path
import numpy as np, subprocess as sp, csv,sys
from scipy.signal import find_peaks
from scipy.fft import rfft
out=Path('Focus-long')
Path('scratch/long').mkdir(parents=True,exist_ok=True)
sources=sorted(Path('Focus-hour/raw').glob('*.webm'))[:6]
def analyze(f,cut=None):
 sr=8000
 p=sp.Popen(['ffmpeg','-nostdin','-threads','1','-v','quiet','-i',str(f)]+(['-t',str(cut)] if cut else [])+['-ac','2','-ar',str(sr),'-f','f32le','-'],stdout=sp.PIPE)
 rows=[];spectrum=[];env=[];window=np.hanning(2*sr)
 while True:
  raw=p.stdout.read(8*sr*8)
  if len(raw)<8*sr*8:break
  z=np.frombuffer(raw,np.float32).reshape((-1,2))
  m=z.mean(1)
  # stereo band energy using overlapping Hann windows, 0.5 Hz bins
  X=np.lib.stride_tricks.sliding_window_view(z,sr*2,axis=0)[::sr]
  P=np.mean(abs(rfft(X*window))**2,axis=(0,1))
  edges=np.array([0,45,90,142,300,605,1200,2400,4000])*2
  bands=np.array([P[i:j].sum() for i,j in zip(edges,edges[1:])])/max(P.sum(),1.e-16)
  width=np.sqrt(np.mean((z[:,0]-z[:,1])**2)/(np.mean((z[:,0]+z[:,1])**2)+1.e-12))
  energy=np.mean(z*z)
  peak=np.argmax(P[52:1200])/2+26
  rows.append([len(rows)*8,10*np.log10(energy+1.e-12),width,peak,*bands])
  spectrum.append(P[:2400].astype('f'))
  env.append(np.mean(m.reshape((-1,160))**2,axis=1)**.5)
 if p.wait():raise RuntimeError(f)
 return np.array(rows),np.array(spectrum),np.array(env)
def display(a,b,e):
 for k in range(0,len(a)-5,15):
  x=a[k:k+15]; ps=b[k:k+15].mean(0);p=find_peaks(ps,distance=12)[0];p=p[np.argsort(ps[p])[::-1][:5]]
  u=e[k:k+15].ravel();u-=u.mean();s=abs(rfft(u*np.hanning(len(u))));s[:int(len(u)/100)]=0
  print(int(x[0,0]),round(x[:,1].mean().item(),1),round(x[:,2].mean().item(),2),np.round(x[:,4:].mean(0)*100,1),p/2,round(np.argmax(s)*50/len(u),2),flush=True)
if __name__=='__main__':
 for i,f in enumerate(sources+[Path('web/studio/reference.mp3')],1):
  print('SOURCE',i,flush=True)
  a,b,e=analyze(f,1800)
  np.savez('scratch/long/f'+str(i)+'.npz',a=a,b=b,e=e)
  display(a,b,e)
