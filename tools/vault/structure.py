"""After features.py, project new sessions on the six original Focus centroids."""
from pathlib import Path
import csv,json
import numpy as np
from scipy.ndimage import gaussian_filter1d,median_filter
out=Path('analysis')
C=np.array(json.loads((out/'focus-centres.json').read_text()))
cache=Path('scratch/v41')
def classify(i):
    parts=sorted(cache.glob(f'{i:02}-*.npz'))
    assert len(parts)==3
    a,b,e=[np.concatenate([np.load(f)[k] for f in parts]) for k in ('a','b','e')]
    spec=np.sqrt(gaussian_filter1d(b[:,:1600],4,axis=-1).reshape((len(a),-1,8)).sum(-1))
    spec/=np.maximum(1.e-9,np.linalg.norm(spec,axis=-1,keepdims=True))
    x=gaussian_filter1d(spec,1.75,axis=0)
    dist=np.linalg.norm(x[:,None,:]-C[None,:,:],axis=-1)
    label=median_filter(dist.argmin(1),size=5)
    pulse=abs((e*np.exp(-2j*np.pi*(np.arange(400)+.5)/25)).mean(1))/np.maximum(1e-6,e.mean(1))
    state=median_filter(np.isin(label,[3,4]).astype(int),size=11)
    edges=np.r_[0,np.where(np.diff(state)!=0)[0]+1,len(state)]
    return a,pulse,state,edges,label
states=[]
bounds=[]
with (out/'focus-41.csv').open('w') as f:
    w=csv.writer(f,lineterminator='\n')
    w.writerow(['channel','start_min','end_min','family','rms_dbfs','bass_below_142_pct','side_mid','pulse_2hz_pct','dominant_hz'])
    for i in range(1,11):
        a,p,s,edges,l=classify(i)
        states.append(s)
        for k,j in zip(edges[:-1],edges[1:]):
            M=np.median
            w.writerow([i,round(k*8/60,2),round(j*8/60,2),int(s[k]),round(M(a[k:j,1]),2),
                round(M(a[k:j,4:7].sum(1))*100,1),round(M(a[k:j,2]),3),
                round(M(p[k:j])*100,1),round(M(a[k:j,3]),1)])
        print(i,np.round(edges*8/60,1),np.round(np.diff(edges)*8/60,1))
        bounds.append(edges)
# First hour, identical window positions, no time warping.
s=np.stack([r[:450] for r in states])
matches=(s[:,None,:]==s[None,:,:]).mean(-1)
print('similarity',np.round(matches,2))
np.savetxt(out/'focus-41-pairs.csv',matches,fmt='%.4f',delimiter=',',header=','.join(map(str,range(1,11))),comments='')
