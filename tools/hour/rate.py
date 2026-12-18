import time,glob,os
from pathlib import Path
def metrics():
 return {p:float(p.read_text().split()[13])+float(p.read_text().split()[14]) for p in Path('/proc').glob('[0-9]*/stat') if 'chromium' in p.read_text() }
def sizes():
 return {f:os.stat(f).st_size for f in sorted(glob.glob('Focus-hour/raw/*'))}
def cpu():return int(open('/sys/fs/cgroup/cpu.stat').read().split()[1])
t=time.monotonic();a=metrics();f=sizes();c=cpu();time.sleep(6);b=metrics();g=sizes();d=cpu();sec=time.monotonic()-t
print('Load',round((d-c)/sec/2e4,1),'%',sorted([round((b[i]-a[i])/sec,1) for i in a if i in b],reverse=True)[:12], 'kB/s',[round((g[i]-f[i])/sec/1000,2) for i in f])
