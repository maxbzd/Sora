"""Prepare Sleep from channel 8. Use source order for the broad musical arc."""
import json
import subprocess as sp
from pathlib import Path

import numpy as np

from detect import detect
from fix import apply, repair
from measure import measure
from relax import colour, join
from scan import db, decode, sr

ROOT = Path('web/studio')
# Source timestamp, copied duration, decoded start and stop, musical section.
CUTS = [
    (852.53, 81, .25, 79.5, 'settle'), (1293.1, 81, .25, 79.5, 'drift'),
    (1574.01, 81, .25, 79.5, 'drift'), (3273.74, 81, .25, 78, 'night'),
    (0, 58, 0, 56, 'intro'), (169, 97, 1.25, 61.5, 'intro'),
    (531, 80, 3, 79, 'settle'), (939, 101, .25, 99.5, 'settle'),
    (1044, 108, .25, 88, 'settle'), (1156, 112, .25, 110.5, 'settle'),
    (1723, 90, 9, 81, 'drift'), (2506, 76, 3.3, 75, 'night'),
    (2807, 83, 5, 82, 'night'), (2897, 98, .25, 96.5, 'night'),
    (3002, 80, .25, 77, 'night'), (3401, 71, 5, 68, 'night'),
    (3479, 72, .25, 68, 'night'), (3558, 79, .25, 77.5, 'night')
]
OVERLAP = 14
N = OVERLAP*sr


def prepare(i, levels):
    start, duration, a, b, stage = CUTS[i]
    f = ROOT / 'long' / f'm8-{i}.opus'
    if not f.exists():
        raw = next(Path('Focus-hour/raw').glob('*-8.webm'))
        sp.run(['ffmpeg', '-v', 'error', '-ss', str(start), '-i', raw, '-t', str(duration),
                '-c:a', 'copy', '-avoid_negative_ts', 'make_zero', f], check=True)
    backup = ROOT / 'compat' / f'm8-{i}.mp3'
    if not backup.exists():
        sp.run(['ffmpeg', '-v', 'error', '-i', f, '-b:a', '256k', backup], check=True)
    x = decode(f, duration+1).copy()
    # Additional low-amplitude ticks and paired transients from the stereo scan.
    extra = {2: [38.4992], 4: [11.741, 30.1287, 30.1487], 8: [70.9012],
             11: [33.9208], 12: [20.0506], 13: [7.1515, 21.9116]}
    zones = []
    for t in sorted(detect(x) + extra.get(i, [])):
        if not a-.1 < t < b+.1:
            continue
        if zones and t-zones[-1][1] < .12:
            zones[-1][1] = t+.015
        else:
            zones.append([t-.015, t+.015])
    patches = [repair(x, s, e, period=.1528, fade=.025, search=.061) for s, e in zones]
    y = apply(x, patches)[round(a*sr):round(b*sr)]
    assert len(y) == round((b-a)*sr) and not detect(y), f
    assert db((y[5*sr:].reshape(-1, 480, 2)**2).mean((1, 2))).min() > -45, f
    assert abs(np.diff(y, n=2, axis=0)).max() < .01, f
    loud, lra, peak = measure(f, a, b-a)
    levels[f.name] = json.dumps([loud, lra, peak])
    target = {'intro': -26.5, 'settle': -27, 'drift': -28, 'night': -30.5}[stage]
    delta = target-loud+np.clip(.12*(loud-target), -.65, .65)
    gain = round(float(10**(delta/20)), 6)
    item = dict(file=f.name, gain=gain, start=start, channel=8, offset=a, stage=stage,
                step=round(b-a-OVERLAP, 3), patches=patches)
    return item, np.stack([y[:N], y[-N:]])*gain


def build():
    log = Path('analysis/profile.log')
    levels = dict(line.split(' ', 1) for line in log.read_text().splitlines())
    manifest = ROOT / 'long/extended.js'
    groups = json.loads(manifest.read_text().split('=', 1)[1])
    items, edges = zip(*(prepare(i, levels) for i in range(len(CUTS))))
    profiles = [(colour(head), colour(tail)) for head, tail in edges]
    fade = np.sin(np.linspace(0, np.pi/2, N))[:, None]
    for i, item in enumerate(items):
        tail = edges[i][1]
        item['joins'] = []
        for j, (head, _) in enumerate(edges):
            if i != j and items[j]['start'] == 0:
                item['joins'].append(None)  # The natural fade-in is only played at launch.
                continue
            distance = np.linalg.norm(profiles[i][1]-profiles[j][0])
            level = abs(db((tail*tail).mean())-db((head*head).mean()))
            item['joins'].append(join(tail*fade[::-1], head*fade, distance, level))
    groups['12'] = items
    manifest.write_text('const extended='+json.dumps(groups, separators=(',', ':'))+'\n')
    log.write_text(''.join(f'{name} {level}\n' for name, level in levels.items()))
    for stage in ('intro','settle','drift','night'):
        print(stage, sum(t['step'] for t in items if t['stage']==stage))
    print('Repairs',sum(len(t['patches']) for t in items))


if __name__ == '__main__':
    build()
