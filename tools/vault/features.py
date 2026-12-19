"""Eight-second spectral, width, pulse and dropout features in decoded audio time."""
from pathlib import Path
import sys, subprocess as sp, csv, hashlib
import numpy as np
sys.path.insert(0,'tools/long')
from analyze import analyze
vault=Path('Focus-vault')
cache=Path('scratch/v41')
cache.mkdir(parents=True,exist_ok=True)
rows=[]
for d in sorted((vault/'audio').iterdir()):
    i=int(d.name[-2:])
    for f in sorted(d.glob('*.webm')):
        dest=cache/f'{i:02}-{f.stem}.npz'
        if not dest.exists():
            a,b,e=analyze(f)
            np.savez(dest,a=a,b=b,e=e)
        t=np.array([line.split(',')[:2] for line in sp.check_output(['ffprobe','-v','quiet','-select_streams','a','-show_entries','packet=pts_time,duration_time','-of','csv=p=0',f]).decode().splitlines()],float)
        dur=t[:,1].sum()
        gaps=np.diff(t[:,0])-t[:-1,1]
        entries=[line.split() for line in (d/'chunks.tsv').read_text().splitlines() if line.split()[1]==f.stem]
        stamp,_,_,off,n,elapsed=entries[-1]
        assert int(off)+int(n)==f.stat().st_size
        rows.append([f.relative_to(vault),stamp,int(elapsed)/1000,round(dur,3),f.stat().st_size,hashlib.sha256(f.read_bytes()).hexdigest(),int((gaps>.04).sum()),round(gaps[gaps>.04].sum(),3)])
        print(f.name,i,dur,rows[-1][-2:],flush=True)
with (vault/'files.csv').open('w') as fo:
    w=csv.writer(fo,lineterminator='\n')
    w.writerow(['file','last_write_unix','elapsed_s','opus_s','bytes','sha256','gaps_over_40ms','gap_seconds'])
    w.writerows(rows)
