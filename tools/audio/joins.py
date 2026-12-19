import numpy as np,json,subprocess as sp
from pathlib import Path
base=Path('web/studio/long')
B=json.loads((base/'bank.js').read_text().split('=')[1]);rate=4000
def load(f):
 return np.frombuffer(sp.check_output(['ffmpeg','-v','quiet','-i',str(f),'-ac','2','-ar',str(rate),'-f','f32le','-']),np.float32).reshape((-1,2))
def read(v):
 y=load(base/v['file'])
 assert v['phase']+v['speed']*56<len(y)/rate
 ix=(v['phase']*rate+np.arange(rate*56)*v['speed'])
 x=np.stack([np.interp(ix,np.arange(len(y)),a) for a in y.T],1)*v['gain']
 return x[:rate*6],x[-rate*6:]
clips=[read(v) for v in B]
intro=load(base.parent/'reference.mp3')
clips.append((None,intro[round(186.02*rate):round(192.02*rate)]*5.37))
for entry in json.loads((base/'openings.js').read_text().split('=')[1]):
 end=entry['offset']+entry['span']
 if any(r[1]>(end-6)*48000 for r in entry['patches']):
  from fix import apply,decode
  from scipy.signal import resample_poly
  buf=resample_poly(apply(decode(base/entry['file']).copy(),entry['patches']),1,12,axis=0)
 else:buf=load(base/entry['file'])
 tail=buf[round(end*rate)-6*rate:round(end*rate)]
 clips.append((None,tail*entry['gain']))
theta=np.linspace(0,np.pi/2,6*rate)[:,None]
a=np.cos(theta);b=np.sin(theta)
from scipy.ndimage import gaussian_filter1d
gains={};items=[];keys=np.linspace(0,6,49);knots=np.linspace(0,6,6*rate)
for i,(_,x) in enumerate(clips):
 for j,(y,_) in enumerate(clips[:len(B)]):
  if i==j:continue
  aa=a*x;bb=b*y;z=aa+bb
  power=lambda r:(r*r).reshape((24,-1)).mean(1)
  goal=power(aa)+power(bb)
  db=10*np.log10(power(z)/goal)
  gd=gaussian_filter1d(-db,.88).clip(-2.4,2.4)
  curve=np.round(10**(np.interp(keys,np.linspace(.125,5.875,24),gd)/20),4)
  curve[0]=curve[-1]=1
  corr=z*np.interp(knots,keys,curve)[:,None]
  d=10*np.log10(power(corr)/goal)
  gains[str(i)+'-'+str(j)]=curve.tolist()
  items.append([abs(db).max(),abs(d).max(),abs(corr).max()])
s=np.array(items)
errors={k:round(float(v[1]),3) for k,v in zip(gains,items)}; (base/'errors.js').write_text('const joinErrors='+json.dumps(errors,separators=(',',':'))+'\n')
print(len(items),np.percentile(s,[50,95,100],axis=0))
(base/'joins.js').write_text('const joins='+json.dumps(gains,separators=(',',':'))+'\n')
