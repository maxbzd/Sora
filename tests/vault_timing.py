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
assert recent == dict(audio_ms=240,longest_guarded_ms=0,gaps=1,missing_ms=90,overlap_ms=10,worst_ms=90)
assert summarize([(0,60),(66000,60),(66060,60)])['gaps']==0
assert summarize([(0,20000),(20010,18000),(38000,23000)])['longest_guarded_ms']==21000
assert summarize([(0,7000),(7001,13000)])['longest_guarded_ms']==18000
assert summarize([(0,60000),(61000,10000)],window=10000)['longest_guarded_ms']==8000
print('Recent-window signed gaps and longest guarded interval passed')

from coverage_report import check_log, timing
log = ['100 01 0 0 15 4000 0', '104 02 0 0 4 8000 4000', '105 01 1 15 3 8100 4000']
sizes = {'01':18,'02':4}
assert check_log(log,sizes)
assert not check_log(log[:-1],sizes)
assert not check_log(log + [log[-1]],sizes)
assert not check_log([*log[:-1],log[-1].replace('1 15','2 15')],sizes)
assert not check_log([*log[:-1],log[-1].replace('15 3','14 3')],sizes)
assert not check_log(log,{'01':18})
assert not check_log([], {})
stats = timing([(0,20000),(20010,18000),(38000,23000)],18000)
assert stats == dict(audio=61000,missing=10,overlap=10,longest=21000,candidates=2,usable=39000)
assert timing([(0,19999)],18000)['candidates']==0
print('Chunk order, file sizes, signed jumps and guarded durations passed')
