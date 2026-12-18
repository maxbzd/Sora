from full import *
import json
from scipy.signal import correlate
target=Path('web/studio/long')
def extract(f,t,name,seconds):
 out=target/name
 sp.run(['ffmpeg','-nostdin','-loglevel','quiet','-y','-ss',str(t),'-i',f,'-t',str(seconds),'-vn','-c:a','copy',out],check=True)
 y=np.frombuffer(sp.check_output(['ffmpeg','-v','quiet','-i',out,'-ac','2','-ar','8000','-f','f32le','-']),np.float32).reshape((-1,2))
 assert len(y)>=(seconds-.35)*8000
 return y
def choice(i,part):
 rows=np.load('scratch/long/full%d-%d.npy'%(i,part))
 x=gaussian_filter1d(rows[:,10:],1.7,axis=0)
 labels=median_filter(np.linalg.norm(x[:,None,:]-C[None,:,:],axis=-1).argmin(1),size=3)
 group=[]
 for k in range(2,len(rows)-8):
  b=rows[k:k+8];state=np.bincount(labels[k:k+7]).argmax()
  if part==1 and b[0,1]<1820:continue
  if max(b[:,8])>.032 or b[:,9].sum()>.16 or state in (1,2):continue
  u=abs(np.mean(b[:,6]*np.exp(-2j*np.pi*b[:,7])))
  if u<.135:continue
  color=[round(float(np.linalg.norm(x[k:k+7].mean(0)-C[r])),3) for r in [0,5,3,4]]
  group.append((b[:,9].sum()-.16*u,i,part,b[0,0],state,color))
 return group
pool=sum((choice(i,1) for i in range(1,7)),[])+choice(1,2)+choice(2,2)
selected=[]
for ch,part in [(1,2),(2,2),(3,1),(4,1),(5,1),(6,1),(1,2),(2,2),(1,1),(2,1),(1,2),(2,2),(1,2),(2,2),(3,1),(4,1)]:
 def score(row):
  _,i,p,t,s,_=row
  return row[0]+.065*sum(q[4]==s for q in selected)+.12*(i!=ch or p!=part)
 q=min(pool,key=score)
 pool=[r for r in pool if r[1:3]!=q[1:3] or abs(r[3]-q[3])>70]
 selected.append(q)
B=json.loads((target/'bank.js').read_text().split('=')[1])[:24]
for _,i,p,t,s,col in selected:
 f=sources[i-1] if p==1 else next((base/'raw').glob(f'{i:02d}*'))
 name='%02d.opus'%len(B)
 y=extract(f,t,name,56.8);env=np.sqrt(np.mean(y[:56*8000].mean(1).reshape(-1,80)**2,axis=1))
 z=(env*np.exp(-2j*np.pi*(np.arange(len(env))+.5)/50)).reshape((7,-1)).mean(1)
 v=-np.unwrap(np.angle(z))/(2*np.pi);k,b=np.polyfit(np.arange(7)*8+4,v,1)
 gain=min(.083/np.sqrt((y*y).mean()),.72/np.max(abs(y)))
 B.append(dict(file=name,channel=i,part=p,start=round(t,3),state=int(s),gain=round(float(gain),5),phase=round(float(b%1*.5),6),speed=round(float(1+.5*k),7),color=col))
 print(name,i,p,t,s,round(1+.5*k,6),flush=True)
(target/'bank.js').write_text('const deepBank='+json.dumps(B,separators=(',',':'))+'\n')
with (target/'sources.csv').open('w',encoding='utf-8-sig') as h:
 wr=csv.writer(h,delimiter=';');wr.writerow(['Файл','Канал','Часть','Начало в исходнике, с','Группа спектра','Фаза пульса, с','Множитель скорости','Уровень'])
 for t in B:wr.writerow([t['file'],t['channel'],t.get('part',1),t['start'],t['state'],t['phase'],t['speed'],t['gain']])
