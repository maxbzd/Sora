"""Render two 30-minute body sequences plus a contiguous Endel control.
Use an identical codec, duration, fades and a constant level correction per file.
"""
from fix import apply,decode,sr,np,path,json,Path,sp,b,j
from measure import measure
from align import align
out=path.parent/'listen'
out.mkdir(exist_ok=True)
tmp=Path('scratch/v41')
tmp.mkdir(parents=True,exist_ok=True)
patch=json.loads(Path('tools/audio/patch.json').read_text())
L=6*sr
s=np.sin(np.linspace(0,np.pi/2,L))[:,None]
c=s[::-1]
def mix(seed):
    code="""const P=require('./web/studio/deep.js'),fs=require('fs')
    const [bank,errors]=['bank','errors'].map(n=>JSON.parse(fs.readFileSync('web/studio/long/'+n+'.js','utf8').split('=')[1]))
    const plan=new P(+process.argv[1],bank,errors)
    console.log(JSON.stringify(Array.from({length:36},()=>bank.indexOf(plan.next()))))"""
    seq=json.loads(sp.check_output(['node','-e',code,str(seed)]))
    prev=None
    for idx in seq:
        t=b[idx]
        raw=decode(path/'long'/t['file'],57).copy()
        apply(raw,t.get('patches',patch.get(str(idx),[]) if idx<40 else []))
        y=align(raw,t)*t['gain']
        if prev is not None:
            curve=j[f'{prev}-{idx}']
            y[:L]=(y[:L]*s+tail*c)*np.interp(np.linspace(0,48,L),np.arange(49),curve)[:,None]
        assert abs(y).max()<.8
        yield y[:-L].astype('f').tobytes()
        tail=y[-L:].copy()
        prev=idx
def chunks(seed):
    if seed:
        yield from mix(seed)
    else:
        f=sorted(Path('Focus-hour/raw').glob('*.webm'))[0]
        p=sp.Popen(['ffmpeg','-v','quiet','-ss','367.11','-i',f,'-ac','2','-ar',str(sr),'-f','f32le','-'],stdout=sp.PIPE)
        try:
            for i in range(36):yield p.stdout.read(50*sr*8)
        finally:
            p.stdout.close()
            p.wait()
for i,seed in enumerate([0,248621,1703194]):
    fn=out/f'{i}.mp3'
    if fn.exists() and fn.stat().st_size>43000000:continue
    # A disposable first pass finds the constant gain. No compression or
    # per-section normalization is applied to the delivered audio.
    audio=['-f','f32le','-ar',str(sr),'-ac','2','-i','-']
    fade='afade=in:d=6,afade=out:st=1794:d=6'
    for attempt in [0,1]:
        dest=fn if attempt else tmp/'level.mp3'
        gain=-24.5-loud if attempt else 0
        p=sp.Popen(['ffmpeg','-v','error','-y',*audio,'-af',f'{fade},volume={gain}dB','-b:a','192k',dest],stdin=sp.PIPE)
        for data in chunks(seed):
            assert len(data)==50*sr*8
            p.stdin.write(data)
        p.stdin.close()
        assert p.wait()==0
        loud,lra,peak=measure(dest,0,1800)
        print(seed,attempt,loud,lra,peak,flush=True)
    assert abs(loud+24.5)<.3 and peak<-2
