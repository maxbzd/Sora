import json,numpy as np,csv
from pathlib import Path
d=Path('analysis')
root=Path('web/studio')
L={q.split()[0]:json.loads(q.split(' ',1)[1]) for q in (d/'profile.log').read_text().splitlines()}
out=[]
def trim(i,f,loud,peak,stage=None):
 target={4:-27,5:-27,6:-25,7:-25,8:-26,10:-25,11:-25,12:-26,13:-26,14:-26,15:-26,22:-26,29:-26}.get(i,-24.5)
 if i==12 and stage:
  # Leave the night section quieter than the melody and settling sections.
  target={'intro':-26.5,'settle':-27,'drift':-28,'night':-30.5}[stage]
 db=min(target-loud+np.clip(.12*(loud-target),-.65,.65),-3.2-peak,5.5)
 g=round(float(10**(db/20)),6)
 out.append([i,f,loud,peak,round(float(db),2),round(float(loud+db),2)])
 return g
def store(name,prefix,data):
 (root/name).write_text(prefix+json.dumps(data,separators=(',',':'),ensure_ascii=False)+'\n')
lib=json.loads((root/'library.js').read_text().split('=',1)[1].strip().rstrip(';'))
data={q.split()[1]:list(map(float,q.split()[2:])) for q in (d/'all.log').read_text().splitlines()}
for i,group in enumerate(lib):
 for t in group['takes']:
  l,_,peak=data[t['file']]
  t['gain']=trim(i,t['file'],l,peak)
store('library.js','const groups=',lib)
for name,var in [('bank','deepBank'),('extended','extended')]:
 p=root/'long'/(name+'.js')
 obj=json.loads(p.read_text().split('=')[1])
 for i,items in ({0:obj} if name=='bank' else obj).items():
  for t in items:
   l,_,peak=L[t['file']]
   t['gain']=trim(int(i),t['file'],l,peak,t.get('stage'))
 store('long/'+name+'.js','const '+var+'=',obj)
 if name=='bank':
  focus_bank=obj
  p=root/'long/sources.csv'
  lines=list(csv.reader(p.open(encoding='utf-8-sig'),delimiter=';'))
  for row,t in zip(lines[1:],obj):row[-1]=t['gain']
  with p.open('w',encoding='utf-8-sig') as h:csv.writer(h,delimiter=';',lineterminator='\n').writerows(lines)
with (root/'balance.csv').open('w',encoding='utf-8-sig') as h:
 w=csv.writer(h,delimiter=';',lineterminator='\n');w.writerow(['Режим','Файл','До, LUFS','Пик, дБFS','Поправка, дБ','После, LUFS (расчёт)']);w.writerows(out)
print(len(out))
for q in [out[:149],out[149:149+len(focus_bank)],out[149+len(focus_bank):]]:print(np.percentile([i[-1] for i in q],[0,50,100]),max(x[3]+x[4] for x in q))
