"""Measure what plays between the fades. No raw recordings are included in the web table."""
import csv
import json

import numpy as np
from scipy.fft import rfft
from scipy.signal import resample_poly
from scan import sr, path, b, decode
from fix import apply
from matches import clip

rate = 8000
def describe(y):
    # Two-second Hann windows at 1 Hz, with the same mask in both channels.
    frames = np.lib.stride_tricks.sliding_window_view(y, 2*rate, axis=0)[::rate]
    spectrum = np.mean(abs(rfft(frames*np.hanning(2*rate).astype('f')))**2, axis=1)
    power = np.add.reduceat(spectrum, np.array([0,40,56,80,106,142,210,300,450,605,900,1350,2000,3000])*2, axis=1)
    power /= np.maximum(1e-12,power.sum(1,keepdims=True))
    color = np.sqrt(power).mean(0)
    width = np.sqrt(np.mean((y[:,0]-y[:,1])**2)/max(1e-10,np.mean((y[:,0]+y[:,1])**2)))
    env = np.sqrt(np.mean(y[:len(y)//160*160].mean(1).reshape(-1,160)**2, axis=1))
    env = env[:len(env)//200*200].reshape(-1,200)
    pulse = np.median(abs(np.mean(env*np.exp(-2j*np.pi*np.arange(200)/25),axis=1))/np.maximum(1e-6,env.mean(1)))
    movement = np.median(np.linalg.norm(np.diff(np.sqrt(power),axis=0),axis=1))
    return np.r_[color, min(1,width)*.55, pulse, movement, np.median(power[:,:5].sum(1))]


def bank_features():
    sets=json.loads((path/'long/data/catalog.js').read_text().split('=',1)[1])
    groups=json.loads((path/'library.js').read_text().split('=',1)[1].strip().rstrip(';'))
    for i in (8,9,13,14,15):
        sets[str(i)] = groups[i]['takes']
    result={}
    for mode,items in [('0',b),*sets.items()]:
        features=[]
        for i,t in enumerate(items):
            if mode=='0':
                y=clip(i)[6*sr:50*sr]
            elif 'step' not in t:
                y=decode(path/'audio'/t['file'])[2*sr:-2*sr]
            else:
                x=decode(path/'long'/t['file'],115).copy()
                apply(x,t.get('patches',[]))
                offset=t['offset']
                blend={7:10,8:14,9:5.304}.get(t['channel'],8)
                y=x[round(sr*(offset+blend)):round(sr*(offset+t['step']))]
            features.append(describe(resample_poly(y,1,6,axis=0)))
        a=np.array(features)
        # Relative intensity within each bank, independent of loudness.
        def scaled(v):
            return ((v-np.median(v))/max(.005,np.percentile(v,85)-np.percentile(v,15))).clip(-1,1)
        bright=scaled(np.linalg.norm(a[:,9:14],axis=1))
        intensity=(.6*scaled(a[:,15])+.25*scaled(a[:,16])+.15*bright if mode=='0'
                   else .55*scaled(a[:,16])+.45*bright)
        result[mode]={t['file']:[*np.round(features[i],4).tolist(),round(float(intensity[i]),4)]
                      for i,t in enumerate(items)}
        print(mode,len(items),np.round(np.percentile(a[:,15],[10,50,90])*100,1),flush=True)
    return result


def phase_data():
    # Five distinct observed first-hour trajectories, each given equal weight.
    with open('analysis/focus-41.csv') as f:
        rows=list(csv.DictReader(f))
    phases=[]
    for channel in ('1','2','4','5','6'):
        complete=[r for r in rows if r['channel']==channel][:-1]
        phases.append([[round(float(r['end_min'])*60),round(float(r['pulse_2hz_pct'])*10),
                        round(float(r['bass_below_142_pct'])*10),round(float(r['side_mid'])*1000)]
                       for r in complete])
    return phases


if __name__=='__main__':
    result=dict(phases=phase_data(),banks=bank_features())
    (path/'texture.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
