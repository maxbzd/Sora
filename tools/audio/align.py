from scan import np,sr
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
