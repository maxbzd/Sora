"""Extract alternate Focus entrances from the actual WebM takes, without re-encoding Opus."""
from detect import detect
from fix import repair, apply
from measure import measure
from scan import decode, db, sr, path, np, sp, Path, json

# WebM timestamp (container time), excerpt length, selected playback range
# (decoded audio time). Endpoints follow the measured pulse where present.
choices = [
    (1, 78.70, 44, .25, 43.31),
    (2, 94.70, 65, .25, 64.42),
    (4, 138.18, 48, 17.4, 47.48),
    (6, 105.88, 45, .25, 44.31),
    (1, 0, 28, 0, 27.5),
    (3, 28, 28, .6, 24.6),
]
takes = sorted(Path('Focus-hour/raw').glob('*.webm'))
openings = []
for channel, pts, length, start, stop in choices:
    name = ('focus-first-%d.opus' if pts <= 28 else 'focus-in-%d.opus') % channel
    audio = path/'long'/name
    sp.run(['ffmpeg','-y','-v','error','-ss',str(pts),'-i',takes[channel-1],
            '-t',str(length),'-c:a','copy','-avoid_negative_ts','make_zero',audio],check=True)
    x = decode(audio,length+1).copy()
    assert len(x) >= stop*sr
    startFrame,endFrame = round(start*sr),round(stop*sr)
    regions = []
    for t in detect(x):
        if not start <= t < stop: continue
        if regions and t-regions[-1][1] < .14: regions[-1][1] = t+.022
        else: regions.append([t-.022,t+.022])
    patches = [repair(x[:round((b+.088)*sr)] if channel==3 else x,a,b) for a,b in regions]
    y = apply(x,patches)[startFrame:endFrame]
    power = db((y[:len(y)//480*480].reshape(-1,480,2)**2).mean((1,2)))
    assert power[20:].min() > -50 and not detect(y), (power.min(), detect(y))
    loud,_,peak = measure(audio,start,stop-start)
    gain = round(10**((-24.5-loud)/20),6)
    assert gain*abs(y).max() < .7
    print(name, 'LUFS before', loud, 'gain', gain, 'repairs',len(patches),flush=True)
    openings.append(dict(file=name,channel=channel,pts=pts,offset=start,
                         span=round(stop-start,3),gain=gain,patches=patches))
    sp.run(['ffmpeg','-y','-v','error','-i',audio,'-b:a','256k',
            path/'compat'/audio.with_suffix('.mp3').name],check=True)
(path/'long/openings.js').write_text('const focusOpenings='+json.dumps(openings,separators=(',',':'))+'\n')
