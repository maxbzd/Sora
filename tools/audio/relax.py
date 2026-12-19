"""Prepare the stereo Relax bank from the hour-long recording on channel 7."""
import json
import subprocess as sp
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d

from detect import detect
from fix import apply, repair
from measure import measure
from scan import db, decode, sr

ROOT = Path('web/studio')
# Source timestamp, packet copy duration, usable boundaries in the decoded take.
CUTS = [
    (868.14, 81, .25, 79.5), (1308.6, 81, .25, 79.5),
    (1741.97, 81, 6, 78), (3287.57, 81, 2, 80),
    (185, 98, 2, 61), (546, 83, 4, 82),
    (955, 106, .25, 104.5), (1066, 105, .25, 103.5),
    (1179, 104, .25, 102.5), (1569, 112, 20, 110),
    (2520, 79, .25, 77.5), (2823, 83, 7, 82),
    (2916, 94, .25, 92.5), (3017, 80, .25, 78.5),
    (3418, 128, 4, 127), (3572, 79, .25, 77.5)
]
OVERLAP = 10
N = OVERLAP * sr


def prepare(i, levels):
    start, duration, a, b = CUTS[i]
    f = ROOT / 'long' / f'm7-{i}.opus'
    if not f.exists():
        raw = next(Path('Focus-hour/raw').glob('*-7.webm'))
        sp.run(['ffmpeg', '-v', 'error', '-ss', str(start), '-i', raw,
                '-t', str(duration), '-c:a', 'copy', '-avoid_negative_ts', 'make_zero', f], check=True)
    backup = ROOT / 'compat' / f'm7-{i}.mp3'
    if not backup.exists():
        sp.run(['ffmpeg', '-v', 'error', '-i', f, '-b:a', '256k', backup], check=True)
    x = decode(f, duration+1).copy()
    # The quiet, sustained passages expose paired clicks 8 ms apart.
    # The general detector only flags isolated peaks. These additional
    # positions were checked on the decoded PCM and in Chromium.
    paired = {1: [56.422], 4: [25.031], 6: [53.831], 8: [23.174, 27.234, 59.122, 63.862],
              10: [28.921, 41.901], 11: [8.15, 19.791], 12: [22.586]}
    zones = []
    for t in sorted(detect(x) + paired.get(i, [])):
        if not a-.1 < t < b+.1:
            continue
        if zones and t-zones[-1][1] < .14:
            zones[-1][1] = t+.022
        else:
            zones.append([t-.022, t+.022])
    # The sustained C2 bass is close to 65.4 Hz. Search near multiples of
    # eight oscillations, matching both sides of each defect in stereo.
    patches = []
    for s, e in zones:
        # Keep isolated ticks local. Only broad dropouts need a long splice.
        if e-s < .05:
            s, e, fade = s+.014, e-.014, .018
        else:
            fade = .045
        patches.append(repair(x, s, e, period=.1223, fade=fade, search=.054))
    y = apply(x, patches)[round(a*sr):round(b*sr)]
    assert len(y) == round((b-a)*sr) and not detect(y), f
    assert db((y.reshape(-1, 480, 2)**2).mean((1, 2))).min() > -45, f
    loud, lra, peak = measure(f, a, b-a)
    levels[f.name] = json.dumps([loud, lra, peak])
    gain = round(10**(-.88*(25+loud)/20), 6)
    item = dict(file=f.name, gain=gain, start=start, channel=7, offset=a,
                step=b-a-OVERLAP, patches=patches)
    return item, np.stack([y[:N], y[-N:]])*gain


def colour(edge):
    # Semitone energy profile across five octaves, including the quiet upper
    # voices. Use both stereo channels to retain out-of-phase sounds.
    frames = edge.reshape(-1, sr, 2)
    power = (abs(np.fft.rfft(frames*np.hanning(sr)[None, :, None], axis=1))**2).mean((0, 2))
    bins = np.rint(12*np.log2(np.arange(32, 1024)/32)).astype(int)
    spectrum = np.bincount(bins, weights=power[32:1024])
    profile = np.sqrt(gaussian_filter1d(spectrum, .6))
    return profile/np.linalg.norm(profile)


def power(x):
    return (x*x).reshape(len(x)*2//sr, -1).mean(1)


def join(outgoing, incoming, distance, level):
    # Half-second stereo energy, smoothed to avoid tracking individual notes.
    # Compensate for reinforcement or cancellation only during the overlap.
    target = power(outgoing) + power(incoming)
    y = outgoing + incoming
    delta = db(power(y)/target)
    correction = gaussian_filter1d(-delta, .85).clip(-2.5, 2.5)
    ticks = np.arange(len(delta)*2+1)
    curve = np.interp(ticks, ticks[1::2], correction)
    curve[0] = curve[-1] = 0
    gains = np.round(10**(curve/20), 5)
    result = y * np.interp(np.linspace(0, len(curve)-1, len(y)), ticks, gains)[:, None]
    error = abs(db(power(result)/target)).max()
    assert abs(result).max() < .65
    cost = .48*error + .85*distance + .16*level
    return [round(float(error), 3), gains.tolist(), round(float(cost), 3)]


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
            distance = np.linalg.norm(profiles[i][1]-profiles[j][0])
            level = abs(db((tail*tail).mean())-db((head*head).mean()))
            item['joins'].append(join(tail*fade[::-1], head*fade, distance, level))
    groups['6'] = items
    manifest.write_text('const extended='+json.dumps(groups, separators=(',', ':'))+'\n')
    log.write_text(''.join(f'{name} {level}\n' for name, level in levels.items()))
    print('Seconds', sum(t['step'] for t in items), 'repairs', sum(len(t['patches']) for t in items))


if __name__ == '__main__':
    build()
