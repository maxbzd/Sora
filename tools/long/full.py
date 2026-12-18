from pathlib import Path
import subprocess as sp, numpy as np, csv, time
from scipy.ndimage import gaussian_filter1d,median_filter
from scipy.fft import rfft
from regions import packets
from monitor import sources,modes,origin
base=Path('Focus-long')
C=np.load('scratch/long/state.npz')['C']
def scan(f,fromsec):
 t,end,gaps,a=packets(f)
 ix=np.searchsorted(t,fromsec)
 sr=4000
 proc=sp.Popen(['ffmpeg','-v','quiet','-threads','1','-i',f,'-ac','2','-ar',str(sr),'-f','f32le','-'],stdout=sp.PIPE)
 rows=[];w=np.hanning(8000);offset=0
 while True:
  raw=proc.stdout.read(sr*8*8)
  if len(raw)<sr*8*8:break
  z=np.frombuffer(raw,np.float32).reshape((-1,2))
  lo=round(offset/.06);hi=round((offset+8)/.06)
  offset+=8
  if lo<ix:continue
  v=z.mean(1)
  X=np.lib.stride_tricks.sliding_window_view(v,8000)[::sr]
  P=np.mean(abs(rfft(X*w,axis=1))**2,axis=0)
  band=P[:284].sum()/max(P.sum(),1.e-20)
  env=np.sqrt((v.reshape(-1,80)**2).mean(1))
  mod=np.mean(env*np.exp(-2j*np.pi*(np.arange(400)+.5)/25))
  rms=10*np.log10((z*z).mean()+1.e-16)
  wide=np.linalg.norm(z[:,0]-z[:,1])/max(1.e-8,np.linalg.norm(z[:,0]+z[:,1]))
  spec=np.sqrt(gaussian_filter1d(P[:1600],4).reshape((-1,8)).sum(1));spec/=max(np.linalg.norm(spec),1.e-12)
  rows.append([t[lo],offset-8,rms,band,wide,np.argmax(P[50:1600])/2+25,abs(mod)/max(env.mean(),1.e-10),-np.angle(mod)/2/np.pi, gaps[lo:hi].max(),gaps[lo:hi].sum(),*spec])
 if proc.wait():raise RuntimeError(str(f))
 return np.array(rows),a[ix:,1].sum(),len(t),sum(gaps[ix:]>=.0399),end[-1]
if __name__=='__main__':
 out=[['Канал','Режим','Файл','Смещение, с','Аудио без перекрытия, с','Разрывы от 40 мс','Тихие окна по 8 с','Уровень, дБ RMS','Доля ниже 142 Гц, %','Ширина Side/Mid','Глубина модуляции 2 Гц, %']]
 for i,f in enumerate(sources):
  files=[f]+sorted((base/'raw').glob('%02d-*'%(i+1)));previous=0
  for part,path in enumerate(files,1):
   cut=max(0,previous-origin(path))
   rows,dur,count,g,wall=scan(path,cut)
   previous=origin(path)+wall
   np.save('scratch/long/full%d-%d.npy'%(i+1,part),rows)
   active=rows[rows[:,2]>-65]
   v=np.median(active,axis=0)
   out.append([i+1,modes[i],path.name,round(cut,2),round(dur,2),g,len(rows)-len(active),round(v[2],1),round(v[3]*100,1),round(v[4],3),round(v[6]*100,1)])
   print(*out[-1],flush=True)
   with open(base/'analysis.csv','w',encoding='utf-8-sig') as h:csv.writer(h,delimiter=';').writerows(out)
