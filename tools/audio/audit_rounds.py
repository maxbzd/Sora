"""Measure the 12 private Focus pairs. Optional argument is the listener's CSV.

The saved pair ID (not the shuffled on-screen number) identifies the audio.
Run from the repository root after extended.py. Keep personal reports private.
"""
import csv
from pathlib import Path
import sys

import numpy as np
from scipy.signal import welch
from detect import detect
from measure import measure
from scan import decode,sr


def describe(x):
    freq,power=welch(x,fs=sr,nperseg=sr,axis=0)
    power=power.sum(axis=1)
    bass=100*power[freq<142].sum()/power.sum()
    high=10*np.log10(power[freq>=2000].sum()/power.sum())
    width=np.linalg.norm(x[:,0]-x[:,1])/np.linalg.norm(x[:,0]+x[:,1])
    env=np.sqrt(np.mean(x.reshape(-1,sr//50,2)**2,axis=(1,2)))
    pulse=100*abs(np.mean(env*np.exp(-2j*np.pi*np.arange(len(env))/25)))/env.mean()
    return dict(bass_pct=bass,high_db=high,width=width,pulse_2hz_pct=pulse)


def answer_map(file):
    answers={}
    a_count=0
    with Path(file).open(encoding='utf-8-sig') as f:
        for row in csv.DictReader(f,delimiter=';'):
            pid=int(row['pair_id'])
            answer,side=row['answer'],row['v5_side']
            if answer not in ('A','B','Не различаю') or side not in ('A','B'):
                raise ValueError('Unexpected answer')
            a_count+=int(side=='A')
            expected='tie' if answer=='Не различаю' else 'v5' if answer==side else 'v6'
            if expected!=row['preference'] or pid in answers:
                raise ValueError('Inconsistent answer or duplicate pair')
            answers[pid]=(int(row['round']),expected)
    if sorted(answers)!=list(range(1,13)) or sorted(v[0] for v in answers.values())!=list(range(1,13)):
        raise ValueError('Expected 12 unique pairs and rounds')
    if a_count!=6:
        raise ValueError("Unbalanced side assignments")
    return answers


def inspect(pid):
    data=[]
    opening=None
    for side in (0,1):
        file=Path('web/rounds')/f'{(pid-1)*2+side}.flac'
        x=decode(file)
        assert x.shape==(30*sr,2) and np.isfinite(x).all()
        if side==0:
            opening=x[:8*sr].copy()
        else:
            assert np.array_equal(opening,x[:8*sr])
        loud,_,peak=measure(file)
        tail=measure(file,14,16)[0]
        # Compare equal 6 s intervals before and after, excluding fades.
        pre=describe(x[2*sr:8*sr])
        post=describe(x[14*sr:20*sr])
        continuation=describe(x[14*sr:29*sr])
        p=(x.reshape(-1,sr//100,2)**2).mean((1,2))
        gain=10*np.log10(np.maximum(p[100:-100],1.e-14))
        row=dict(pair_id=pid,version='v'+str(side+5),lufs=loud,post_lufs=tail,
                 peak_dbfs=peak,quietest_10ms_dbfs=gain.min(),impulses=len(detect(x)))
        for k in pre:
            row['before_'+k]=pre[k]
            row['after_'+k]=post[k]
            row['tail_'+k]=continuation[k]
        data.append({k:round(float(v),3) if isinstance(v,np.floating) else v for k,v in row.items()})
    return data


def main():
    answers=answer_map(sys.argv[1]) if len(sys.argv)>1 else {}
    data=[]
    for pid in sorted(range(1,13),key=lambda p:answers.get(p,(p,''))[0]):
        a,b=inspect(pid)
        if answers:
            for row in a,b:
                row['round'],row['preference']=answers[pid]
        data.extend([a,b])
        print(pid,*[round(b[k]-a[k],2) for k in ('lufs','post_lufs','after_bass_pct',
              'after_high_db','after_width','after_pulse_2hz_pct')],flush=True)
    out=Path('scratch/extended')
    out.mkdir(exist_ok=True,parents=True)
    with (out/('private.csv' if answers else 'metrics.csv')).open('w') as f:
        w=csv.DictWriter(f,fieldnames=list(data[0]))
        w.writeheader()
        w.writerows(data)
    print('Impulses',sum(x['impulses'] for x in data),'Peak',max(x['peak_dbfs'] for x in data),
          'Quietest 10 ms',min(x['quietest_10ms_dbfs'] for x in data))


if __name__=='__main__':
    main()
