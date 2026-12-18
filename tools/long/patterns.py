from analyze import *
from scipy.cluster.vq import kmeans2
from scipy.ndimage import gaussian_filter1d,median_filter
ds=[np.load('scratch/long/f%d.npz'%i) for i in range(1,7)]
a=np.stack([d['a'] for d in ds])
b=np.stack([d['b'] for d in ds])
X=np.sqrt(gaussian_filter1d(b[:,:,:1600],4,axis=-1).reshape((6,a.shape[1],-1,8)).sum(-1))
X/=np.maximum(1.e-9,np.linalg.norm(X,axis=-1,keepdims=True))
X=gaussian_filter1d(X,1.75,axis=1)
C,L=kmeans2(X.reshape((6*a.shape[1],-1)),6,iter=60,seed=361,minit='++')
L=median_filter(L.reshape(6,a.shape[1]),size=(1,3))
np.savez('scratch/long/state.npz',X=X,C=C,L=L)
T=np.zeros((6,6),int)
for i in range(6):
 print(i, np.sum(L==i),np.round(a[L==i,2].mean(),2),np.round(a[L==i,4:].mean(0)*100,1),np.round(C[i].argsort()[-6:][::-1]*4+2))
for i in range(6):
 s=L[i];r=np.r_[0,np.where(np.diff(s)!=0)[0]+1,len(s)]
 print(i+1,[(int(s[k]),int(k*8),int((j-k)*8)) for k,j in zip(r[:-1],r[1:]) if j-k>1])
 for x,y in zip(s[:-1],s[1:]):
  if x!=y:T[x,y]+=1
print(T)
for m,n in [(0,15),(15,30),(30,75),(75,150),(150,a.shape[1])]:
 z=a[:,m:n,:].reshape(-1,12)
 z=z[z[:,1]>-60]
 print((m*8,n*8),np.round(np.median(z[:,1:3],axis=0),3),round(np.median(z[:,4:7].sum(1))*100,1))
