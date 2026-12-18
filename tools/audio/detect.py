from scan import *
from scipy.ndimage import maximum_filter1d, uniform_filter1d
def detect(x):
 n=len(x)//48
 t=x[:n*48].reshape(n*48,2)
 d2=abs(np.diff(t,n=2,axis=0)).max(1)
 p=db((np.pad(d2,(1,1))**2).reshape(n,48).max(1))
 q=p-uniform_filter1d(p,65)
 ii=np.where((maximum_filter1d(p,9)==p)&(p>-48)&(q>14))[0]
 out=[]
 for k in ii:
  kk=k*48+abs(d2[k*48:(k+1)*48]).argmax()
  if kk<960 or kk>len(t)-960:continue
  z=d2[kk-480:kk+480]
  diff=abs(np.diff(t[kk-240:kk+240],axis=0))
  nbig=(diff>diff.max()*.25).sum()
  ratio=z.max()/np.sqrt((np.r_[z[:405],z[555:]]**2).mean())
  if ratio>26 and nbig<=22 or ratio>60:
   out.append(round(float(kk/sr),6))
 return out
if __name__=='__main__':
 events={}
 for i,t in enumerate(b+[None]):
  if i==40:x=decode(path/'reference.mp3',185.57,6.45)*7.4
  else:x=decode(path/'long'/t['file'])*t['gain']
  events[i]=detect(x)
  print(i,events[i],flush=True)
 Path('tools/audio/events.json').write_text(json.dumps(events))
