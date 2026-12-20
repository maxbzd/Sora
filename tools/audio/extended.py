"""Build twelve private Focus comparisons from the same two seeded planners."""
import json
from pathlib import Path
import subprocess as sp
from tempfile import TemporaryDirectory

import numpy as np
from scipy.signal import sosfilt

import review

# All nine source IDs of the earlier three-pair review.
OLD = {2,67,1,46,70,68,28,54,39}
# Four pairs per time band. The step grid starts after the opening.
BANDS = [(5,32), (32,104), (104,283)]


def energy(x):
    # Approximate K-weighted level for fast screening only. FFmpeg meters the
    # actual rendered pair in review.render, including overlaps and fades.
    filters = [[1.53512486,-2.69169619,1.19839281,1,-1.69065929,.73248077],
               [1,-2,1,1,-1.99004745,.99007225]]
    y=sosfilt(filters,x,axis=0)
    return np.mean(y*y,axis=1).reshape(-1,4800).mean(axis=1)


def build(cases, folder):
    sr=review.sr
    pool=[c for c in cases if not OLD.intersection((c['from'],c['a'],c['b']))]
    ids={c[k] for c in pool for k in ('a','b')}
    levels={}
    for i in sorted(ids):
        y=review.clip(i)[:22*sr].copy()
        y[-sr:]*=np.cos(np.linspace(0,np.pi/2,sr))[:,None]
        p=energy(y)
        p[:60]*=np.sin(np.linspace(0,np.pi/2,60))**2
        levels[i]=10*np.log10([p.mean(),p[60:].mean()])

    def mismatch(case):
        return np.max(abs(levels[case['a']]-levels[case['b']]))
    pool.sort(key=mismatch)
    chosen=[]
    used=set(OLD)
    seeds=set()
    for index,band in enumerate(list(range(3))*4):
        lo,hi=BANDS[band]
        for c in pool:
            ids={c[k] for k in ('from','a','b')}
            if not lo<=c['step']<hi or used.intersection(ids) or c['seed'] in seeds:
                continue
            if mismatch(c)>.65:
                break
            i=len(chosen)
            if not review.render(c,folder,i):
                continue
            # Look beyond integrated loudness so the common opening cannot
            # hide a level difference between the two continuations.
            stats=[review.measure(folder/f'{2*i+k}.flac',14,16) for k in range(2)]
            if abs(stats[0][0]-stats[1][0])>.31:
                continue
            print('tail',i,stats,flush=True)
            chosen.append(c)
            used.update(ids)
            seeds.add(c['seed'])
            break
        else:
            raise RuntimeError(f'No candidates for band {band}')
        if len(chosen)!=index+1 or len(chosen)!=len(seeds):
            raise RuntimeError(f'Could not match band {band}')
    assert len(chosen)==12 and len(used)==45
    return chosen


if __name__=='__main__':
    cases=json.loads(sp.check_output(['node','tools/audio/review.mjs','--extended']))
    target=Path('web/rounds')
    target.mkdir(exist_ok=True)
    scratch=Path('scratch/extended')
    scratch.mkdir(exist_ok=True,parents=True)
    with TemporaryDirectory(dir=scratch) as temp:
        folder=Path(temp)
        chosen=build(cases,folder)
        for f in folder.glob('*.flac'):
            f.replace(target/f.name)
        (scratch/'selection.json').write_text(json.dumps(chosen,indent=2))
