"""Compare the two Evening Energy Rise starts in 6-second windows."""
from pathlib import Path
from scan import np, decode, sr, rms
from scipy.signal import correlate,resample_poly
import csv
root=Path('analysis/evening')
def read(f):
    x=decode(root/f,300)
    return x[np.argmax(abs(x[:,0])>.001):]
a,b=map(read,['focus-a.flac','focus-b.flac'])
def mono(x):
    return resample_poly(x.mean(1),1,12)
def compare(x,y):
    w,v=mono(x),mono(y)
    c=correlate(w,v,'valid',method='fft')
    p=np.r_[0.,np.cumsum(w*w,dtype=float)]
    return float(np.max(c/np.sqrt((p[len(v):]-p[:-len(v)])*(v*v).sum()+1.e-12)))
def stats(y):
    e=np.sqrt(np.mean(y.mean(1).reshape(-1,480)**2,1))
    z=(e*np.exp(-2j*np.pi*(np.arange(len(e))+.5)/50)).mean()
    silent=(np.max(abs(y.reshape(-1,480,2)),axis=(1,2))<.0001).sum()
    return [round(float(rms(y)),2),round(float(abs(z)/e.mean()),3),int(silent*10)]
with (root/'compare.csv').open('w') as f:
    w=csv.writer(f,lineterminator='\n')
    w.writerow(['start_s','rms_a_db','pulse_a','quiet_a_ms','rms_b_db','pulse_b','quiet_b_ms','max_correlation'])
    for i in range(0,min(len(a)-sr,len(b))//sr-5,6):
        v=b[i*sr:(i+6)*sr]
        w.writerow([i,*stats(a[i*sr:(i+6)*sr]),*stats(v),round(compare(a[max(0,(i-1)*sr):(i+7)*sr],v),3)])
