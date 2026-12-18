from fix import *
routes=json.loads((path/'long/branches.js').read_text().split('=')[1])[0]
x=apply(decode(path/'intro.mp3',193)[round(sr*6.45):round(sr*192.02)]*5.37,json.loads(Path('tools/audio/patch.json').read_text())['40'])
L=6*sr
w=np.sin(np.linspace(0,np.pi/2,97))
s=np.interp(np.linspace(0,96,L), np.arange(97),w)[:,None]
results=[]
for jump in [8,80]:
 left,right,curve=next(r for r in routes if r[0]==2 and r[1]-r[0]==jump)
 v=x[round(sr*right):round(sr*right)+sr*14].copy()
 v[:L]=(x[2*sr:8*sr]*s[::-1]+v[:L]*s)*np.interp(np.linspace(0,48,L),np.arange(49),curve)[:,None]
 z=np.concatenate([x[:2*sr],v])
 z*=((1-np.exp(-np.arange(len(z))/(sr*.055)))*(1-np.exp(-np.arange(len(z))/(sr*.09))))[:,None]
 z[-sr:]*=np.linspace(1,0,sr)[:,None]
 print(jump,rms(z),abs(z).max())
 results.append(z)
assert np.array_equal(results[0][:2*sr],results[1][:2*sr])
sp.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','2','-i','-','-c:a','pcm_s24le','examples/Focus-Starts-AB.wav'],input=np.concatenate([results[0],np.zeros((sr,2)),results[1]]).astype('float32').tobytes(),check=True)
