from regions import *
D=[np.load('scratch/long/f%d.npz'%i) for i in range(1,7)]
def ranges():
 for i,f in enumerate(sources):
  cache=Path('scratch/long/p%d.npy'%i)
  if not cache.exists():np.save(cache,packets(f)[3])
  a=np.load(cache)
  g=np.r_[0,np.diff(a[:,0])-.06]
  l=data['L'][i];m=D[i]['a']
  for k in range(3,len(l)-8):
   start=k*8;lo=round((start-2)/.06);hi=round((start+58)/.06)
   dt=g[lo:hi];sig=a[lo:hi]
   if dt.max()>.032 or dt.sum()>.165 or sig[:,2].min()<200: continue
   j=np.bincount(l[k:k+7]).argmax()
   e=D[i]['e'][k:k+7].ravel()
   z=np.mean(e.reshape(7,-1)*np.exp(-2j*np.pi*np.arange(400)/25),axis=1)/e.mean()
   if abs(z.mean())<.1 and j not in (1,2):continue
   if np.mean(l[k:k+7]==j)<.71:continue
   yield (int(j),i+1,start,round(dt.sum(),3),round(float(abs(z.mean())),2),round(float(m[k:k+7,1].mean()),2))
if __name__=='__main__':
 a=list(ranges());b=[]
 for k in range(6):
  line=[]
  for row in sorted([r for r in a if r[0]==k],key=lambda r:r[3]-.25*r[4]):
   if any(r[1]==row[1] and abs(r[2]-row[2])<64 for r in b):continue
   b.append(row)
   line.append('%s/%s %.2f %.2f'%(row[1],row[2],row[3],row[4]))
  print(k,' '.join(line[:14]))
