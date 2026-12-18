from full import *
import json
target=Path('web/studio/long')
extended={}
for i,group in enumerate([6,12,1,2,3,7,4,5],7):
 a=np.load('scratch/long/full%d-1.npy'%i)
 sets=extended[group]=[]
 chosen=[]
 for j in range(4):
  pool=[]
  for k in range(4,len(a)-11):
   if any(abs(a[k,0]-s["start"])<85 for s in sets):continue
   b=a[k:k+11]
   if max(b[:,8])>.032 or b[:,9].sum()>.22 or b[:,2].min()<-54:continue
   color=b[:,10:].mean(0)
   score=abs(k-len(a)*(j+.5)/4)*.012+b[:,9].sum()*4+b[:,2].std()*.13+abs(b[:,2].mean()-np.median(a[:,2]))*.06-min([.7]+[np.linalg.norm(c-color) for c in chosen])
   pool.append((score,k,color))
  _,k,color=min(pool);chosen.append(color)
  t=a[k,0];file=f'm{i}-{j}.opus';out=target/file
  sp.run(['ffmpeg','-nostdin','-v','quiet','-y','-ss',str(t),'-i',sources[i-1],'-t','80.9','-vn','-c:a','copy',out],check=True)
  y=np.frombuffer(sp.check_output(['ffmpeg','-v','quiet','-i',out,'-ac','2','-ar','24000','-f','f32le','-']),np.float32).reshape((-1,2))
  assert len(y)>80.25*24000,(i,j,len(y))
  gain=min((.054 if i in (7,8,12) else .072)/np.sqrt((y*y).mean()),.68/np.max(abs(y)))
  sets.append(dict(file=file,gain=round(float(gain),5),start=round(float(t),3),channel=i))
  print(i,j,t,round(float(gain),2),flush=True)
(target/'extended.js').write_text('const extended='+json.dumps(extended,separators=(',',':'))+'\n')
