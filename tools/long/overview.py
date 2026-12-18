from full import *
import glob
for i in range(1,7):
 z=np.vstack([np.load(f) for f in sorted(glob.glob('scratch/long/full%d-*.npy'%i))])
 x=gaussian_filter1d(z[:,10:],1.7,axis=0)
 states=median_filter(np.linalg.norm(x[:,None,:]-C[None,:,:],axis=-1).argmin(1),size=5)
 groups=np.array(list('BAACCВ'.replace('В','B')))[states]
 groups=median_filter(np.array(['ABC'.index(g) for g in groups]),size=7)
 r=np.r_[0,np.where(np.diff(groups)!=0)[0]+1,len(z)]
 print(i,len(z),[(int(k*8),int((j-k)*8),'ABC'[groups[k]]) for k,j in zip(r,r[1:]) if j-k>4])
 for p,f in enumerate(sorted(glob.glob('scratch/long/full%d-*.npy'%i))):
  d=np.load(f);a=[]
  for k in range(0,len(d)-7):
   b=d[k:k+8];u=np.mean(b[:,6]*np.exp(-2j*np.pi*b[:,7]))
   if max(b[:,8])>.032 or b[:,9].sum()>.14 or abs(u)<.10 or b[0,1]<1780 and p==0:continue
   a.append((round(float(b[0,1])),round(abs(u).item(),2),round(float(b[:,9].sum()),3),int(np.bincount(states[k+(len(z)-len(d) if p else 0):k+7+(len(z)-len(d) if p else 0)]).argmax())))
  print('candidate',p,len(a),a[::max(1,len(a)//8)][:8])
