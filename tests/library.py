from pathlib import Path
import hashlib, csv, subprocess as sp,json
r=Path('.')
web=r/'web/studio'
def load(name):return json.loads((web/name).read_text().split('=',1)[1])
lib=load('library.js')
files=[web/'audio'/t['file'] for g in lib for t in g['takes']]
long=[web/'long'/t['file'] for t in load('long/bank.js')+sum(load('long/extended.js').values(),[])]
fallback=[web/'compat'/f.with_suffix('.mp3').name for f in long]
rows=list(csv.reader((web/'balance.csv').open(encoding='utf-8-sig'),delimiter=';'))[1:]
assert len(files)==149 and len(long)==len(fallback)==147
assert {a[1] for a in rows}=={f.name for f in files+long}
assert all(f.stat().st_size>1024 for f in files+long+fallback)
for q in csv.reader((r/'Focus-hour/clips.csv').open(encoding='utf-8-sig'),delimiter=';'):
 if q[0]=='Канал':continue
 f=r/'Focus-hour'/q[-2];assert hashlib.sha256(f.read_bytes()).hexdigest()==q[-1]
print('verified',len(files+long),len(fallback),len(list((r/'Focus-hour/clips').glob('*.opus'))))

new=[web/'long'/t['file'] for t in load('long/openings.js')]
assert len(new)==6
for f in new:
 assert f.stat().st_size>1024 and (web/'compat'/f.with_suffix('.mp3').name).stat().st_size>1024

# Every lazily fetched payload must reproduce its source table.
import gzip
def data(name):
 return json.loads(gzip.decompress((web/'long/data'/(name+'.bin')).read_bytes()))
catalog=load('long/data/catalog.js')
for mode,items in catalog.items():
 if mode in ('1','6','12'):
  for item,row in zip(items,data('mode-'+mode),strict=True):
   item['joins']=row
assert catalog==load('long/extended.js')
assert data('focus')==[load('long/'+k+'.js') for k in ('bank','openings','errors','matches')]
assert data('legacy')==[[b[:2] for b in group] for group in load('long/branches.js')]
curves={}
for path in (web/'long/data').glob('curves-*.bin'):
 rows=data(path.stem)
 assert all(int(key.split('-')[0])//8==int(path.stem.split('-')[1]) for key in rows)
 curves.update(rows)
assert curves==load('long/joins.js')
print('Web tables match the original audio plans and gain curves')
