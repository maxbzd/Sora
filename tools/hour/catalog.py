from pathlib import Path
import subprocess as sp, time, math, csv, datetime as dt, sys, hashlib
import numpy as np
from scipy.signal import correlate
from check import sound
base=Path('Focus-hour')
clips=base/'clips'
clips.mkdir(exist_ok=True)
names=['Focus']*6+'Relax|Sleep|Dynamic Focus|Deeper Focus|Study|Recovery|8D Odyssey|Spatial Orbit'.split('|')
sources=sorted((base/'raw').glob('take-*.webm'))
assert [int(f.stem.split('-')[-1]) for f in sources]==list(range(1,len(names)+1))
def utc(ts):return time.strftime('%H:%M:%S',time.gmtime(ts))
def write(name,rows):
 path=base/name
 tmp=path.with_suffix('.tmp')
 with tmp.open('w',encoding='utf-8-sig') as h:csv.writer(h,delimiter=';').writerows(rows)
 tmp.replace(path)
def rms(y):return float(10*np.log10(np.mean(y*y)+1e-14)) if len(y) else -140.
def packets(f):
 raw=sp.check_output(['ffprobe','-v','quiet','-show_entries','packet=pts_time,duration_time,size','-of','csv=p=0',f])
 a=np.fromstring(raw.decode().replace('\n',','),sep=',').reshape((-1,3))
 t=a[:,0];end=t+a[:,1];gaps=np.r_[0,t[1:]-end[:-1]]
 return t,end,gaps,a
def export(f,channel,name,start,index):
 slug=name.replace(' ','-')
 out=clips/f'{channel:02}-{slug}-{index+1}.opus'
 tmp=out.with_suffix('.partial.opus')
 sp.run(['ffmpeg','-nostdin','-v','quiet','-y','-ss',str(start),'-i',f,'-t','60','-vn','-c:a','copy','-metadata','title='+name+' / '+str(channel)+' / '+str(index+1),tmp],check=True)
 s=np.frombuffer(sp.check_output(['ffmpeg','-v','quiet','-i',tmp,'-ac','1','-ar','4000','-f','f32le','-']),np.float32)
 if len(s)<59.8*4000 or min(map(rms,np.array_split(s,30)))<-70:
  tmp.unlink();return None
 tmp.replace(out)
 return [channel,name,index+1,round(start,2),round(len(s)/4000,2),round(rms(s),1),str(out.relative_to(base)),hashlib.sha256(out.read_bytes()).hexdigest()]
def update():
 rows=[['Канал','Режим','Начало UTC','План остановки UTC','Последние данные UTC','Статус','По таймкодам, с','Аудио, с','Разрывы от 40 мс','Последний разрыв, с','Уровень в конце, дБ','Файл']]
 selected=[['Канал','Режим','Номер','Старт в источнике, с','Длина, с','Уровень, дБ','Файл','SHA256']]
 existing={}
 if (base/'clips.csv').exists():
  for row in list(csv.reader((base/'clips.csv').open(encoding='utf-8-sig'),delimiter=';'))[1:]:
   if (base/row[6]).exists():existing[int(row[0]),int(row[2])-1]=row
 ys=[];matches=[['Канал A','Канал Б','Корреляция последних 14 с с поиском сдвига','Проверить на дубль']]
 for i,(f,name) in enumerate(zip(sources,names),1):
  start=int(f.stem.split('-')[1])/1000
  m=f.stat().st_mtime
  t,end,gaps,a=packets(f)
  last=end[-1]
  y=sound(f)
  for k,x in enumerate(ys,1):
   v=float(np.max(abs(correlate(y,x,method='fft')))/(np.linalg.norm(y)*np.linalg.norm(x)+1e-10))
   matches.append([k,i,round(v,3),'да' if v>.85 else ''])
  ys.append(y)
  state='идёт' if time.time()-m<25 else 'проверить'
  if last>=3655:state='завершена'
  if rms(y)<-70:state+=' · тишина'
  big=t[gaps>=.0399]
  rows.append([i,name,utc(start),utc(start+3660),utc(m),state,round(last,2),round(a[:,1].sum(),2),len(big),round(big[-1],2) if len(big) else '',round(rms(y),1),str(f.relative_to(base))])
  bad=t[(gaps>=.0399)|(a[:,2]<100)]
  for idx in range(4):
   if (i,idx) in existing:
    selected.append(existing[i,idx]);continue
   left=idx*900+(45 if i==3 and idx==0 else 4)
   limit=min(last-3,900*(idx+1))
   while left+60<=limit:
    j=np.searchsorted(bad,left)
    if j<len(bad) and bad[j]<left+61:
     left=bad[j]+2;continue
    lo,hi=np.searchsorted(t,[left,left+60])
    if hi-lo<998:left+=10;continue
    row=export(f,i,name,left,idx)
    if row:selected.append(row);break
    left+=20
 write('sessions.csv',rows);write('clips.csv',selected);write('similarity.csv',matches)
 print(utc(time.time()),len(selected)-1,'clips',sum(r[7] for r in rows[1:])//60,'minutes',flush=True)
 return all(r[5].startswith('завершена') for r in rows[1:])
if __name__=='__main__':
 while True:
  try:
   if update():break
  except Exception:
   import traceback;traceback.print_exc()
  if '--watch' not in sys.argv or time.time()>int(sources[-1].stem.split('-')[1])/1000+3760:break
  time.sleep(100)
