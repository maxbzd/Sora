"""Check stereo crossfades between non-overlapping phrases of each Focus take."""
from fix import apply, decode, path, sr, np, json, Path
from scipy.ndimage import gaussian_filter1d

base = path/'long'
entries = json.loads((base/'openings.js').read_text().split('=')[1])
original = dict(file='../intro.mp3',offset=6.45,span=185.57,gain=5.37,
                patches=json.loads(Path('tools/audio/patch.json').read_text())['40'])
n = sr*6
theta = np.linspace(0,np.pi/2,n,dtype=np.float32)[:,None]
a,b = np.cos(theta),np.sin(theta)
def power(z):
    return (z*z).reshape(24,-1).mean(axis=1)
def check(i,x,left,right):
    # Just like the main player, crossfade two stereo sources for six seconds.
    u,v = x[left:left+n]*a,x[right:right+n]*b
    target = power(u)+power(v)
    z = u+v
    db = 10*np.log10(power(z)/target)
    correction = gaussian_filter1d(-db,.88).clip(-2.4,2.4)
    curve = np.interp(np.arange(49),np.arange(1,49,2),correction)
    curve = np.round(10**(curve/20),4)
    curve[0]=curve[-1]=1
    y = z*np.interp(np.linspace(0,48,n),np.arange(49),curve)[:,None]
    err = abs(10*np.log10(power(y)/target)).max()
    if err>1.5 or abs(y).max()>.65: return
    # Reject level jumps across the splice and a weakened pulse in rhythmic takes.
    if abs(10*np.log10(np.mean(x[left:left+n]**2)/np.mean(x[right:right+n]**2)))>2.5:return
    if i in [0,1,4]:
        env=np.sqrt((y.reshape(-1,480,2)**2).mean((1,2)))
        if abs(np.mean(env*np.exp(-2j*np.pi*np.arange(len(env))/50)))/env.mean()<.055:return
    return [left/sr,right/sr,curve.tolist()]
branches=[]
for i,entry in enumerate([original]+entries):
    x = decode(base/entry['file'],200).copy()
    offset = round(sr*entry['offset'])
    if i: apply(x,entry['patches'])
    x = x[offset:offset+round(sr*entry['span'])]*entry['gain']
    if not i: apply(x,entry['patches'])
    routes=[]
    for t in [2,2.5,3,3.5,4]:
        for jump in range(8, min(81,int(entry['span']-t-13)+1),2):
            route = check(i,x,round(t*sr),round((t+jump)*sr))
            if route: routes.append(route)
    print(entry['file'],len(routes),flush=True)
    assert len(routes)>=2
    branches.append(routes)
(base/'branches.js').write_text('const focusBranches='+json.dumps(branches,separators=(',',':'))+'\n')
