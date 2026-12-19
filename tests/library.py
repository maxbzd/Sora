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
assert len(files)==149 and len(long)==len(fallback)==121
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
