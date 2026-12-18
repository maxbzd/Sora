from scan import *
import sys
for arg in sys.argv[1:]:
 proc=sp.Popen(['ffmpeg','-v','error','-i',arg,'-ar','48000','-ac','2','-f','f32le','-'],stdout=sp.PIPE)
 rows=[]
 while True:
  data=proc.stdout.read(48000*20*8)
  if not len(data):break
  x=np.frombuffer(data,np.float32)
  x=x[:len(x)//96*96].reshape(-1,48,2)
  d2=np.diff(x,2,axis=1)
  rows.append(np.stack([db((x*x).mean((1,2))),db((d2**2).mean((1,2))),db((d2**2).max((1,2)))],1))
 a=np.vstack(rows)
 np.save('tools/audio/'+Path(arg).stem+'.npy',a)
 for val in [-60,-75,-90]:
  i=np.where(a[:,0]<val)[0]
  print(arg,val,[(float(j[0]/1000),len(j)) for j in np.split(i,np.where(np.diff(i)!=1)[0]+1) if len(j)>=2][:45],flush=True)
 from scipy.ndimage import maximum_filter1d,uniform_filter1d
 for i in [1,2]:
  p=a[:,i];q=p-uniform_filter1d(p,71)
  ii=np.where((maximum_filter1d(q,151)==q)&(p>(-45 if i==1 else -32)))[0]
  print([(round(float(k/1000),3),int(p[k]),int(q[k])) for k in ii[np.argsort(-q[ii])][:32]],flush=True)
