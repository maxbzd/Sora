"""Look for repeated waveforms near the same playback time in two first parts."""
import argparse
import csv
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy.signal import butter, correlate, sosfilt

from gaps import packets, timeline

RATE = 8000
SAMPLES_PER_MS = RATE//1000
WINDOW = 1500
GUARD = 100
RADIUS = 12000


def regions(rows):
    """Yield clean intervals as decoded start, stop and PTS delta in ms."""
    duration, jumps = timeline(rows)
    start, delta = 0, rows[0][0]
    for _, stop, jump in [*jumps, (None, duration, 0)]:
        if stop-start >= WINDOW+2*GUARD:
            yield start+GUARD, stop-GUARD, delta
        delta += jump
        start = stop


def load(path):
    rows = list(packets(path, strict=True))
    if not rows:
        raise ValueError('No audio packets')
    raw = subprocess.check_output(['ffmpeg','-nostdin','-v','error','-xerror','-threads','1',
        '-i',path,'-map','0:a:0','-ac','1','-ar',str(RATE),'-f','f32le','-'])
    samples = np.frombuffer(raw,'<f4')
    # Reduce accidental matches from long, sustained bass notes.
    high = sosfilt(butter(3,300,fs=RATE,btype='highpass',output='sos'), samples)
    return high, list(regions(rows))


def strongest(probe, target, center):
    data, ranges = target
    n = len(probe)
    best = None
    energy = np.sum(probe**2)
    if energy < n*1e-9:
        return None
    for a,b,delta in ranges:
        left = max(a, center-RADIUS-delta)
        right = min(b, center+RADIUS+WINDOW-delta)
        if right-left < WINDOW:
            continue
        y = data[left*SAMPLES_PER_MS:right*SAMPLES_PER_MS]
        if len(y) < n:
            continue
        power = np.r_[0.,np.cumsum(y*y)]
        power = power[n:]-power[:-n]
        score = correlate(y,probe,mode='valid')/np.sqrt(energy*np.maximum(power,n*1e-9))
        score[power<n*1e-9] = -1
        k = int(np.argmax(score))
        if score[k] >= 0 and (best is None or score[k]>best[0]):
            best = float(score[k]), left+delta+k/SAMPLES_PER_MS
    return best


def compare(source, target):
    x, ranges = source
    # One probe per ten seconds, from the longest intact interval in that bin.
    choices = {}
    for a,b,delta in ranges:
        for t in range(a,b-WINDOW+1,WINDOW):
            pts = t+delta
            slot = pts//10000
            if slot not in choices or b-a>choices[slot][0]:
                choices[slot] = b-a,t,pts
    for _,t,pts in sorted(choices.values(), key=lambda item:item[2]):
        # Compare against an equally wide window well away from the expected match.
        shifted = pts+45000 if pts<60000 else pts-45000
        probe = x[t*SAMPLES_PER_MS:(t+WINDOW)*SAMPLES_PER_MS]
        close = strongest(probe,target,pts)
        control = strongest(probe,target,shifted)
        if close and control:
            yield (pts/1000,round(close[0],4),round((close[1]-pts)/1000,4),round(control[0],4))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('first',type=Path)
    parser.add_argument('second',type=Path)
    args = parser.parse_args()
    if args.first.samefile(args.second):
        parser.error('Provide two separate captures')
    writer = csv.writer(sys.stdout)
    writer.writerow(['first_pts_s','correlation','offset_s','control_correlation'])
    writer.writerows(compare(load(args.first),load(args.second)))
