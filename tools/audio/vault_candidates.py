"""Keep only pulse-stable excerpts of the 128 kbit/s channel without packet breaks."""
from scan import *
from detect import detect
from measure import measure
from scipy.ndimage import gaussian_filter1d,median_filter
out=Path('scratch/v41')
C=np.array(json.loads(Path('analysis/focus-centres.json').read_text()))
for part,f in enumerate(sorted(next(Path('Focus-vault/audio').glob('*-01')).glob('*.webm')),1):
 p=np.array([r.split(',')[:2] for r in sp.check_output(['ffprobe','-v','quiet','-show_entries','packet=pts_time,duration_time','-of','csv=p=0',f]).decode().splitlines()],float)
 gaps=np.diff(p[:,0])-p[:-1,1]
 b=np.load(out/f'01-{part:02}.npz')['b']
 x=np.sqrt(gaussian_filter1d(b[:,:1600],4,axis=-1).reshape((len(b),-1,8)).sum(-1))
 x/=np.maximum(1e-9,np.linalg.norm(x,axis=1,keepdims=True))
 dist=np.linalg.norm(gaussian_filter1d(x,1.75,axis=0)[:,None,:]-C[None,:,:],axis=-1)
 l=median_filter(dist.argmin(1),size=5)
 last=-100
 for k in range(1,len(b)-8):
  start=8*k
  state=int(l[k+3])
  if start-last<65 or state in (1,2) or not np.all(np.isin(l[k:k+8],[0,5] if state in (0,5) else [3,4])):continue
  ix=round(start/.06)
  if max(gaps[ix-3:ix+952])>.032:continue
  t=p[ix,0];name=out/f'v{part}-{k}.opus'
  sp.run(['ffmpeg','-nostdin','-v','quiet','-y','-ss',str(t),'-i',f,'-t','56.8','-c:a','copy',name],check=True)
  y=decode(name)
  if len(y)<sr*56.62:continue
  e=np.sqrt(np.mean(y[:sr*56].mean(1).reshape(-1,480)**2,1))
  z=(e*np.exp(-2j*np.pi*(np.arange(len(e))+.5)/50)).reshape((7,-1)).mean(1)
  v=-np.unwrap(np.angle(z))/(2*np.pi);s,d=np.polyfit(np.arange(7)*8+4,v,1)
  if abs(z.mean())/e.mean()<.115 or np.max(abs(v-(np.arange(7)*8+4)*s-d))>.085 or abs(s)>.004 or e.min()<.001:continue
  if detect(y): continue
  col=dist[k:k+7,[0,5,3,4]].mean(0).round(3).tolist()
  data=dict(file=name.name,channel=101,part=part,start=round(float(t),3),state=state,phase=round(float(d%1*.5),6),speed=round(float(1+s*.5),7),color=col,patches=[])
  last=start
  print(name,state,t,flush=True)
  name.with_suffix('.json').write_text(json.dumps(data))
