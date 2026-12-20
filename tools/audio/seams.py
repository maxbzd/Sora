"""Find safer loop boundaries in the 17 existing stereo scenario takes.

Evaluate the same 100 ms gain curve used in scenes.js. Candidate boundaries
only move forward within the existing sustain or back from the trimmed tail.
"""
import csv
import json

import numpy as np
from scan import decode, path, sr

starts = [.8,13,1,6,11,11.5,12,11,13,8,11,12,12,12,12,12,11]


def assess(left, right, rate):
    k = len(left)
    block = round(rate*.1)
    count = k//block
    phi = (np.arange(k)*np.pi*.5/(k-1))[:,None]
    a, b = left*np.cos(phi), right*np.sin(phi)
    power = lambda x: np.sum(x.reshape(count,-1)**2,axis=1)
    target = power(a)+power(b)
    if np.min(target)<1.e-11:
        raise ValueError('Empty crossover')
    z = a+b
    curve = np.sqrt((target+1e-10)/(power(z)+1e-10)).clip(.84,1.19)
    smooth = np.convolve(np.pad(curve,1,constant_values=1),[.25,.5,.25],'valid')
    j = np.arange(k)
    # Linear interpolation from/to unity outside the first/last half block.
    correction = np.interp(j/block-.5,np.arange(-1,count+1),np.r_[1,smooth,1])
    taper = np.minimum(1,2*np.minimum(j,k-1-j)/block)
    y = z*(1+taper*(correction-1))[:,None]
    err = 10*np.log10(power(y)/target)
    level = abs(10*np.log10(np.mean(left**2)/np.mean(right**2)))
    # Compare local rhythmic envelopes without subtracting a fitted lag.
    def shape(v):
        power = (v**2).reshape(-1,rate//50,2).mean((1,2))
        amp = np.sqrt(power)
        return amp/np.maximum(amp.mean(),1e-7)
    rhythm = np.mean((shape(left)-shape(right))**2)**.5
    return np.max(abs(err)),np.mean(abs(err)),level,np.max(abs(y)),rhythm


def select(i,take):
    y=decode(path/'audio'/take['file'],150)*take['gain']
    start = round(sr*starts[i-16])
    end = len(y)-round(.4*sr)
    k = round(sr*{16:3.6,17:4}.get(i,2.1))
    def evaluate(a,b,d):
        return assess(y[end-b-k:end-b:d],y[start+a:start+a+k:d],sr//d)
    def cost(metrics):
        peak,avg,balance,_,rhythm = metrics
        return peak+avg+.10*balance+.6*rhythm
    initial = evaluate(0,0,1)
    best = initial
    choice = (0,0)
    # Keep the beginning and at least 94% of the original loop length.
    candidates=[]
    mx = min(1.0, .06*(end-start-k)/sr)
    for a in range(0,round(mx*sr),2400):
        for b in range(0,round(mx*sr)-a,2400):
            candidates.append((cost(evaluate(a,b,6)),a,b))
    for _,a,b in sorted(candidates)[:10]:
        metrics=evaluate(a,b,1)
        if (cost(metrics)<cost(best) and metrics[0]<initial[0] and metrics[1]<=initial[1]
                and metrics[2]<=initial[2] and metrics[3]<.82 and metrics[4]<=initial[4]):
            best,choice=metrics,(a,b)
    return [i,*(round(x/sr,3) for x in choice),*np.round([*initial,*best],4)]


if __name__=='__main__':
    lib=json.loads((path/'library.js').read_text().split('=',1)[1].strip().rstrip(';'))
    rows=[select(i,g['takes'][0]) for i,g in enumerate(lib[16:],16)]
    with open('analysis/scenario-seams.csv','w') as f:
        w=csv.writer(f,lineterminator='\n')
        w.writerow(['mode','start_shift_s','tail_trim_s',*[f'{key}_{version}' for version in (5,6)
                    for key in ('max_error_db','mean_error_db','delta_db','peak','rhythm')]])
        w.writerows(rows)
    print(json.dumps([[a,b] for i,a,b,*_ in rows],separators=(',',':')))
