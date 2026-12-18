from pathlib import Path
import csv,time,os,sys
from datetime import datetime,timezone
import numpy as np, subprocess as sp
from compare import load
base=Path('Focus-long')
sources=sorted(Path('Focus-hour/raw').glob('*.webm'))
modes=['Focus']*6+'Relax|Sleep|Dynamic Focus|Deeper Focus|Study|Recovery|8D Odyssey|Spatial Orbit'.split('|')
def stamp(t):return datetime.fromtimestamp(t,timezone.utc).strftime('%H:%M:%S')
def db(x):return 10*np.log10(np.mean(x*x)+1e-14) if len(x) else -140
def stats(f):
 m=f.stat().st_mtime
 n=f.stat().st_size
 x=load(f)
 # Estimate duration from Opus packets. A growing WebM has no final duration or index.
 out=sp.check_output(['ffprobe','-v','quiet','-show_entries','packet=pts_time,duration_time,size','-of','csv=p=0',f])
 a=np.fromstring(out.decode().replace('\n',','),sep=',').reshape(-1,3)
 t=a[:,0];ends=t+a[:,1]
 gaps=t[1:]-ends[:-1]
 return (round(float(ends[-1]),2),round(float(a[:,1].sum()),2),int(np.sum(gaps>=.0399)),round(float(db(x)),1),n,m)
def origin(f):
 stem=f.stem.split('-');return int(stem[1] if stem[0]=='take' else stem[2])/1000
def write(name,rows):
 p=base/name;tmp=p.with_suffix('.tmp')
 with tmp.open('w',encoding='utf-8-sig') as h:csv.writer(h,delimiter=';').writerows(rows)
 tmp.replace(p)
cache={}
def refresh():
 rows=[['Канал','Режим','Часть','Начало UTC','Данные до UTC','Состояние','По часам файла, с','Пакеты, с','Разрывы от 40 мс','Последние 15 с, дБ','МБ','Стык с предыдущей частью, с (+ пропуск, − перекрытие)','Путь от корня проекта']]
 totals=[['Канал','Режим','Начало UTC','План до UTC','Файлы','Охват по времени, мин','Продолжение','Обновлено UTC']]
 for i,f in enumerate(sources,1):
  prev=origin(f);cover=0;files=[f]+sorted((base/'raw').glob(f'{i:02d}-*.webm'))
  for j,path in enumerate(files):
   if path.stat().st_size<500:continue
   t=origin(path)
   part=1 if not j else int(path.stem.split('-')[1])
   if path not in cache or cache[path][-2]!=path.stat().st_size:
    try:cache[path]=stats(path)
    except Exception as e:print(e,flush=True);continue
   wall,duration,errors,level,n,mtime=cache[path]
   ended=t+wall;boundary=t-prev
   goal=origin(f)+(3660 if part==1 else 3600*part)
   state='завершена' if ended>=goal-4 and time.time()-mtime>7 else 'идёт' if time.time()-mtime<35 else 'проверить'
   if level<-65:state+=' · тишина в конце'
   rows.append([i,modes[i-1],part,stamp(t),stamp(ended),state,wall,duration,errors,level,round(n/1e6,2),round(boundary,2) if j else '',str(path)])
   cover+=max(0,ended-max(prev,t));prev=max(prev,ended)
  totals.append([i,modes[i-1],stamp(origin(f)),stamp(origin(f)+14400),len(files),round(cover/60,2),state if len(files)>1 else 'нет',stamp(time.time())])
 write('files.csv',rows);write('status.csv',totals)
 print(stamp(time.time()),len(rows)-1,'files',sum(1 for r in totals[1:] if r[4]>1),'continued',round(sum(r[5] for r in totals[1:]),1),'minutes',flush=True)
if __name__=='__main__':
 while True:
  refresh()
  if len(sys.argv)==1 or time.time()>origin(sources[-1])+14510:break
  time.sleep(135)
