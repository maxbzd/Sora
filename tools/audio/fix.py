from scan import *
from scipy.signal import correlate
from scipy.ndimage import uniform_filter1d
events=json.load(open('tools/audio/events.json'))
def repairs(i,x):
 ts=events[str(i)].copy()
 if i==8:ts.append(8.519)
 if i==18:ts=[] # beat-aligned pair
 if i==34:ts=[]
 out=[]
 for t in sorted(ts):
  if out and t<out[-1][1]+.14:out[-1][1]=t+.022
  else:out.append([t-.022,t+.022])
 if i==4:out=[[16.22,16.44]]
 if i==20:out=[[13.68,13.9]]
 if i==23:out[0]=[8.67,8.89]
 if i==8:out=[[8.46,8.58]]
 if i==40:out=[[23.02,23.09]]
 return [(*repair(x,a,c),) for a,c in out]
def repair(x,a,c,period=None,fade=.055,search=.012,exclude=()):
 f=round(sr*fade)
 start=round(sr*a)-f;end=round(sr*c)+f
 n=end-start
 width=round(sr*search)
 candidates=[]
 edge=np.r_[np.arange(f),np.arange(n-f,n)]
 to=x[start:end]
 offsets=[4,-4,8,-8,2,-2,1,-1,16,-16,12,-12,-.5,.5]
 if period:offsets=[k*period for k in (1,-1,2,-2,4,-4,8,-8,3,-3,6,-6)]
 for offset in offsets:
  u=start+round(sr*offset)
  if u-width<0 or u+width+n>=len(x) or abs(u-start)<n+width:continue
  if any(u-width<right and u+width+n>left for left,right in exclude):continue
  other=x[u-width:u+width+n]
  scores=[];gains=[]
  for base in (0,n-f):
   z=other[base:base+f+2*width]
   w=to[base:base+f]
   match=sum(correlate(z[:,i],w[:,i],mode='valid',method='fft') for i in (0,1))
   powers=np.r_[0.,(z*z).sum(1).cumsum(dtype=float)]
   power=powers[f:]-powers[:-f]
   norm=(w*w).sum()
   scores.append(match/np.sqrt(power*norm+1e-20))
   gains.append(np.sqrt(norm/(power+1e-20)))
  score=(scores[0]+scores[1])*.5-.25*abs(scores[0]-scores[1])-.22*(abs(np.log(gains[0]))+abs(np.log(gains[1])))-.12*(not period and abs(offset)%2!=0)
  k=np.argmax(score);source=u-width+k
  v=x[source:source+n];p=db((v[:len(v)//480*480].reshape(-1,480,2)**2).mean((1,2)))
  if p.min()<-58:continue
  candidates.append((float(score[k]),int(source),*[round(float(np.clip(g[k],.72,1.34)),6) for g in gains],*[round(float(s[k]),6) for s in scores]))
 score,source,g0,g1,c0,c1=max(candidates)
 return start,end,source,f,g0,g1,c0,c1
def apply(x,patch):
 for l,r,h,f,g0,g1,c0,c1 in patch:
  n=r-l
  t=np.arange(n)
  mix=np.minimum(1,np.minimum(t,n-1-t)/(f-1))
  w=.5-.5*np.cos(mix*np.pi)
  c=np.where(t<n//2,c0,c1).clip(-.25,1)
  norm=np.sqrt(1-2*(1-c)*w*(1-w))
  y=x[h:h+n]*np.linspace(g0,g1,n)[:,None]
  x[l:r]=((1-w[:,None])*x[l:r]+w[:,None]*y)/norm[:,None]
 return x
if __name__=='__main__':
 patches={}
 for i in range(41):
  if i==40:x=decode(path/'reference.mp3',185.57,6.45).copy()
  elif i!=8 and not events[str(i)]:continue
  else:x=decode(path/'long'/b[i]['file']).copy()
  patches[i]=repairs(i,x)
  print(i,[(round(l/sr,2),round((h-l)/sr,4),round(c0,2),round(c1,2)) for l,r,h,f,g0,g1,c0,c1 in patches[i]],flush=True)
 Path('tools/audio/patch.json').write_text(json.dumps(patches))
