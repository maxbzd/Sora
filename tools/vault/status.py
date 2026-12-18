"""Check real audio, recent packet gaps and last disk write of each tab."""
from pathlib import Path
import subprocess
import time
import shutil
from array import array
from math import log10

root = Path(__file__).resolve().parent / 'audio'
cluster = bytes.fromhex('1f43b675')

def inspect(path):
    # With MediaRecorder there may be no final index. Read the header and
    # complete clusters from the end, leaving the recorder free to append.
    with path.open('rb') as f:
        header = f.read(1024).split(cluster)[0]
        f.seek(max(0, path.stat().st_size - 270000))
        tail = f.read()
    if cluster not in tail:
        return 'waiting for packets'
    data = header + tail[tail.index(cluster):]
    def run(*args):
        return subprocess.run(args, input=data, stdout=subprocess.PIPE).stdout
    samples = array('f', run('ffmpeg','-threads','1','-v','quiet','-i','-','-ac','1','-ar','4000','-f','f32le','-'))[-40000:]
    if not samples:
        return 'waiting for audio'
    level = 10 * log10(sum(v*v for v in samples)/len(samples) + 1e-12)
    pts = run('ffprobe','-v','quiet','-show_entries','packet=pts_time','-of','csv=p=0','-')
    times = [float(line) for line in pts.splitlines() if line.strip()]
    # Chrome audio/opus packets in these captures have a duration of 60 ms.
    gaps = sum(t-s > .10 for s,t in zip(times,times[1:]) if t > times[-1]-10)
    return f'{level:5.1f} dBFS | {gaps} packet gaps over 40 ms'

if __name__ == '__main__':
    for log in sorted(root.glob('*/chunks.tsv')):
        lines = log.read_text().splitlines()
        if not lines:
            continue
        stamp,part,seq,offset,size,ms = lines[-1].split()
        path = log.parent / (part+'.webm')
        print(f'{log.parent.name} | part {part} | {int(ms)/1000:6.0f}s elapsed | last write {time.time()-float(stamp):.0f}s ago | {inspect(path)}')
    print(f'{shutil.disk_usage(root.parent).free/1024**2:.0f} MiB free')
