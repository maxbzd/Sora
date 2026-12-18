from analyze import *
from scipy.signal import resample_poly
data=np.load('scratch/long/state.npz')
def packets(f):
 raw=sp.check_output(['ffprobe','-v','quiet','-show_entries','packet=pts_time,duration_time,size','-of','csv=p=0',f])
 a=np.fromstring(raw.decode().replace('\n',','),sep=',').reshape((-1,3))
 t=a[:,0];end=t+a[:,1];gaps=np.r_[0,t[1:]-end[:-1]]
 return t,end,gaps,a
if __name__=='__main__':
 for i,f in enumerate(sources):
  t,end,g,a=packets(f);s=data['L'][i]
  e=np.load('scratch/long/f%d.npz'%(i+1))['e']
  states=np.array([0 if j in (1,2) else 1 if j in (0,5) else 2 for j in s])
  regions=np.r_[0,np.where(np.diff(states)!=0)[0]+1,len(s)]
  print(i+1)
  for k,j in zip(regions[:-1],regions[1:]):
   if j-k<8:continue
   r=e[k:j,:].ravel()
   w=r.reshape(-1,400)
   z=np.mean(w*np.exp(-2j*np.pi*np.arange(400)/25),axis=1)/w.mean(axis=1).clip(1.e-7)
   severity=g[round(k*8/.06):round(j*8/.06)]
   print(int(states[k]),8*k,8*j,round(float(severity.sum()),2),len(severity[severity>.0399]),np.round(abs(z).mean(),3), ' '.join(str(int(round(x*10))) for x in np.angle(z[::3])/(np.pi*2)))
