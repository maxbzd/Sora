from fix import *
seq=json.load(open('tools/audio/plan.json'))
import ctypes as C
soxr=C.CDLL('libsoxr.so.0').soxr_oneshot
soxr.restype=C.c_char_p
soxr.argtypes=[C.c_double,C.c_double,C.c_uint,C.c_void_p,C.c_size_t,C.POINTER(C.c_size_t),C.c_void_p,C.c_size_t,C.POINTER(C.c_size_t),C.c_void_p,C.c_void_p,C.c_void_p]
def align(x,t):
 a=x[round(sr*t['phase']):]
 y=np.empty((56*sr,2),np.float32)
 done=C.c_size_t()
 err=soxr(sr*t['speed'],sr,2,a.ctypes.data,len(a),None,y.ctypes.data,len(y),C.byref(done),None,None,None)
 assert not err and done.value==len(y),(err,done.value)
 return y
patch=json.loads(Path('tools/audio/patch.json').read_text())
proc=sp.Popen(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','2','-i','-','-c:a','flac','-sample_fmt','s32','-compression_level','5','-metadata','title=Sona • Фокус — 25 минут','-metadata','comment=Личное сравнение на записях Endel','examples/Sona-Focus-Matched.flac','-c:a','libmp3lame','-b:a','320k','-metadata','title=Sona • Фокус — 25 минут','-metadata','comment=Личное сравнение на записях Endel','examples/Sona-Focus-Matched.mp3'],stdin=sp.PIPE)
total=1500*sr;written=0
def dump(x):
 global written
 x=x[:total-written]
 if not len(x):return
 y=x*np.clip(np.minimum(written+np.arange(len(x)),total-written-np.arange(len(x)))/sr/6,0,1)[:,None] if written+len(x)>total-6*sr else x
 if not written:y[:sr]*=np.linspace(0,1,sr)[:,None]
 print(round(written/sr,2),abs(y).max(),flush=True)
 proc.stdin.write(y.astype('float32').tobytes())
 written+=len(x)
a=apply(decode(path/'reference.mp3',193)[round(sr*6.45):round(sr*192.02)]*5.37,patch['40'])
L=sr*6
s=np.sin(np.linspace(0,np.pi/2,L))[:,None];c=s[::-1]
dump(a[:-L]);tail=a[-L:];prev=len(b)
for idx,family in seq:
 t=b[idx];raw=decode(path/'long'/t['file'],57).copy()
 apply(raw,patch.get(str(idx),[]))
 y=align(raw,t)*t['gain']
 curve=j[f'{prev}-{idx}']
 y[:L]=(y[:L]*s+tail*c)*np.interp(np.linspace(0,len(curve)-1,L),np.arange(len(curve)),curve)[:,None]
 dump(y[:-L]);tail=y[-L:].copy();prev=idx
 if written==total:break
proc.stdin.close();assert proc.wait()==0 and written==total
