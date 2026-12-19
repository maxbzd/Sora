"""Build Dynamic Focus from channel 9. Run from repo root, then run balance.py."""
import json
import subprocess as sp
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.signal import butter, correlate, sosfilt

from detect import detect
from fix import repair, apply
from measure import measure
from scan import decode, sr, db

ROOT = Path('web/studio')
STARTS = [835.95, 1268.4, 1549.19, 3247.86, 112.12, 506.96, 618.93,
          988.06, 1075.68, 1164.56, 1704.95, 2476.48, 2785.03,
          2868.03, 2971.43, 3379.64, 3462.49]
PERIOD = 2.652
BAR = round(PERIOD * sr)
N = 2 * BAR


def profile(x, skip=0):
    low = sosfilt(butter(2, 110, fs=sr, output='sos'), x, axis=0)
    # 2 ms RMS, averaged over five repetitions of the bass pattern.
    rms = np.sqrt((low[:len(x)//96*96].reshape(-1, 96, 2)**2).mean((1, 2)))
    smooth = gaussian_filter1d(np.sqrt(rms[skip:]), 6)
    return smooth[:5*BAR//96].reshape(5, -1).mean(0)


def analyze(i, reference, pattern):
    f = ROOT / 'long' / f'm9-{i}.opus'
    if not f.exists():
        raw = next(Path('Focus-hour/raw').glob('*-9.webm'))
        sp.run(['ffmpeg', '-v', 'error', '-ss', str(STARTS[i]), '-i', raw,
                '-t', '81', '-c:a', 'copy', f], check=True)
    backup = ROOT / 'compat' / f'm9-{i}.mp3'
    if not backup.exists():
        sp.run(['ffmpeg', '-v', 'error', '-i', f, '-b:a', '256k', backup], check=True)
    x = decode(f, 83).copy()
    p = profile(x)
    corr = np.fft.irfft(np.fft.rfft(p-p.mean()) * np.fft.rfft(pattern-pattern.mean()).conj())
    first = ((int(corr.argmax()) - 60) % len(p) + 60) * 96
    end = first + 26 * BAR
    if i in (8, 12):  # Skip a damaged first bar.
        first += BAR

    def align(at):
        # Refine both boundaries independently. Never retune or stretch the take.
        region = x[at-4800:at+N+4800].mean(1)
        return at + int(correlate(region, reference, mode='valid', method='fft').argmax()) - 4800

    first, end = align(first), align(end)
    zones = []
    for t in detect(x):
        if not first <= t*sr < end+N:
            continue
        if zones and t-zones[-1][1] < .15:
            zones[-1][1] = t+.022
        else:
            zones.append([t-.022, t+.022])
    if i == 1:
        zones[0] = [37.79, 38.02]  # Include the dropout between three impulses.
    patches = [repair(x, a, b, period=PERIOD) for a, b in zones]
    y = apply(x, patches)[first:end+N]
    assert len(y) == end+N-first and not detect(y), f
    assert db((y[:len(y)//480*480].reshape(-1, 480, 2)**2).mean((1, 2))).min() > -55, f
    loud, lra, pk = measure(f, first/sr, len(y)/sr)
    return dict(first=first, end=end, patches=patches, loud=loud, lra=lra, pk=pk), np.stack([y[:N], y[-N:]])


def power(x):
    return (x*x).reshape(24, -1).mean(1)


def join(left, right):
    # Equal-power fades boost phase-aligned bass. Compensate for correlation
    # without flattening the recorded dynamics. Unity at both ends.
    target = power(left) + power(right)
    summed = left + right
    delta = db(power(summed)/target)
    correction = gaussian_filter1d(-delta, .9).clip(-3.5, 1.8)
    curve = np.interp(np.arange(49), np.arange(1, 49, 2), correction)
    curve[0] = curve[-1] = 0
    gains = np.round(10**(curve/20), 5)
    result = summed * np.interp(np.linspace(0, 48, N), np.arange(49), gains)[:, None]
    error = abs(db(power(result)/target)).max()
    assert abs(result).max() < .7 and error < 2
    return round(float(error), 3), gains.tolist()


def export(rows, edges):
    manifest = ROOT / 'long/extended.js'
    groups = json.loads(manifest.read_text().split('=', 1)[1])
    log = Path('analysis/profile.log')
    levels = dict(line.split(' ', 1) for line in log.read_text().splitlines())
    fade = np.sin(np.linspace(0, np.pi/2, N))[:, None]
    items = []
    for i, row in enumerate(rows):
        name = f'm9-{i}.opus'
        levels[name] = json.dumps([row['loud'], row['lra'], row['pk']])
        gain = round(10**(-.88*(24.5+row['loud'])/20), 6)
        edges[i] = edges[i]*gain
        items.append(dict(file=name, gain=gain, start=STARTS[i], channel=9,
                          offset=row['first']/sr, step=(row['end']-row['first'])/sr,
                          patches=row['patches']))
    for i, item in enumerate(items):
        left = edges[i][1]*fade[::-1]
        item['joins'] = [join(left, edge[0]*fade) for edge in edges]
    groups['1'] = items
    manifest.write_text('const extended='+json.dumps(groups, separators=(',', ':'))+'\n')
    log.write_text(''.join(f'{name} {level}\n' for name, level in levels.items()))
    print('Worst join deviation (dB)', max(j[0] for t in items for j in t['joins']))


if __name__ == '__main__':
    ref = decode(ROOT / 'long/m9-0.opus', 83)
    pattern = profile(ref, 75)
    reference = ref[7200:7200+N].mean(1)
    rows, edges = zip(*(analyze(i, reference, pattern) for i in range(len(STARTS))))
    export(rows, list(edges))
