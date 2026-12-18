from candidates import *
import json,hashlib
target=Path('web/studio/long')
# Chosen on signal continuity and spectral coverage over the six sessions.
pool=[(2,1256),(5,688),(2,1400),(4,728),(2,1480),(3,1536),(1,1304),(1,1416),(1,1528),(6,320),(4,1368),(2,904),(3,1264),(3,1120),(6,1144),(4,1048),(3,1056),(1,1600),(5,1168),(4,1192),(5,1272),(6,1264),(5,1352),(4,1296)]
c={(s,t):j for j,s,t,*_ in ranges()}
entries=[];rows=[]
for i,(s,t) in enumerate(pool):
 a=np.load('scratch/long/p%d.npy'%(s-1));pts=float(a[round(t/.06),0])
 filename='%02d.opus'%i
 path=target/filename
 sp.run(['ffmpeg','-nostdin','-y','-v','quiet','-ss',str(pts),'-i',sources[s-1],'-t','56.8','-vn','-c:a','copy',path],check=True)
 y=np.frombuffer(sp.check_output(['ffmpeg','-v','quiet','-i',path,'-ar','8000','-ac','2','-f','f32le','-']),np.float32).reshape((-1,2))
 assert len(y)>56*8000 and np.max(abs(y))<.99
 z=y.mean(1)
 e=np.sqrt((z[:56*8000].reshape(-1,80)**2).mean(1))
 # Compute pulse phase and deviation from an exact half-second grid.
 d=np.exp(-2j*np.pi*(np.arange(len(e))+.5)/50)
 phase=-np.angle((d*e).reshape((7,-1)).mean(1))/(2*np.pi)
 w=np.unwrap(phase*2*np.pi)/(2*np.pi)
 k,b=np.polyfit(np.arange(7)*8+4,w,1)
 gain=min(.083/np.sqrt(np.mean(y*y)),.72/np.max(abs(y)))
 p=float(b%1*.5);speed=float(1+.5*k)
 assert abs(speed-1)<.01
 center=data['X'][s-1,t//8:t//8+7].mean(0)
 sig=[]
 for r in [0,5,3,4]:
  sig.append(round(float(np.linalg.norm(center-data['C'][r])),3))
 entries.append(dict(file=filename,channel=s,start=round(pts,3),state=int(c[s,t]),gain=round(float(gain),4),phase=round(p,5),speed=round(speed,6),color=sig))
 rows.append([filename,s,round(pts,3),c[s,t],round(p,4),round(speed,5),round(float(gain),3),round(float(np.ptp(w)),2)])
 print(*rows[-1],flush=True)
assert set(i['state'] for i in entries)=={0,5,3,4}
(target/'bank.js').write_text('const deepBank='+json.dumps(entries,separators=(',',':'))+'\n')
with (target/'sources.csv').open('w',encoding='utf-8-sig') as f:
 wr=csv.writer(f,delimiter=';');wr.writerow(['Файл','Канал','Начало в исходном WebM, с','Группа спектра','Фаза пульса, с','Множитель скорости','Уровень','Разброс фазы в долях периода']);wr.writerows(rows)
