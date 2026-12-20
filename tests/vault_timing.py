"""Exercise discontinuities independently of machine load and wall time."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools/vault'))
from gaps import timeline, spans

rows = [(0,60), (61,60), (130,20), (200,60), (250,60)]
duration, jumps = timeline(rows)
assert duration == 260
assert jumps == [(121,120,9), (150,140,50), (260,200,-10)]
assert list(spans(duration,jumps,minimum=40,guard=10)) == [(10,110),(150,190),(210,250)]
assert list(spans(31999, [])) == []
assert list(spans(32000, [])) == [(1000,31000)]
assert list(spans(100000, [(61000,61000,10)])) == [(1000,60000),(62000,99000)]
print('Timing offsets, guard bands, short jumps and overlaps passed')

import numpy as np
from check_ranges import screen
wave = np.sin(np.arange(48000)*2*np.pi*300/48000).astype('f')*.12
audio = np.column_stack((wave,wave))
assert not screen(audio)['review']
audio[2000,1] += .3
assert 'transient' in screen(audio)['review']
audio[9600:10080] = 0
assert screen(audio)['quiet_ms'] == 10
audio[:,0] = 0
audio[15000,1] = 1
assert {'low_channel','peak','quiet'} <= set(screen(audio)['review'].split(','))
print('Stereo level, peak, transient and silence flags passed')

from health import summarize
assert summarize([]) is None
recent = summarize([(0,60),(150,60),(200,60),(260,60)])
assert recent == dict(audio_ms=240,gaps=1,missing_ms=90,overlap_ms=10,worst_ms=90)
assert summarize([(0,60),(66000,60),(66060,60)])['gaps']==0
print('Recent-window signed gap accounting passed')
