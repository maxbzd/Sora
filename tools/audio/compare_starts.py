"""Two independent 16-second Focus openings with a one-second gap."""
from scan import decode, json, np, path, rms, sp, sr

openings=json.loads((path/'long/openings.js').read_text().split('=')[1])
first=next(t for t in openings if t['file']=='focus-first-1.opus')
assert first['offset']==0 and not first['patches']
a=decode(path/'intro.mp3',23)[round(6.45*sr):round(6.45*sr)+16*sr]*5.37
b=decode(path/'long'/first['file'],17)[:16*sr]*first['gain']
assert a.shape==b.shape==(16*sr,2)
curve=np.sin(np.linspace(0,np.pi/2,97))
b[:sr]*=np.interp(np.arange(sr)*96/sr,np.arange(97),curve)[:,None]
for clip in [a,b]:
    # Match the player's startup gain ramps, then fade the end of the preview.
    t=.08+np.arange(len(clip))/sr
    clip*=((1-np.exp(-t/.055))*(1-np.exp(-t/.09)))[:,None]
    clip[-sr:]*=np.linspace(1,0,sr)[:,None]
    print(rms(clip),abs(clip).max())
audio=np.concatenate([a,np.zeros((sr,2),np.float32),b])
sp.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','2','-i','-',
        '-c:a','pcm_s24le','examples/Focus-Starts-AB.wav'],input=audio.tobytes(),check=True)
