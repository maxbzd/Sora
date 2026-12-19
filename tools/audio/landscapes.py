"""Prepare five long modes from existing Endel takes. Run from repository root."""
import json
import subprocess as sp
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.signal import butter, correlate, sosfilt

from detect import detect
from fix import apply, repair
from measure import measure
from relax import colour
from scan import db, decode, path, sr

EXTRA = [880, 1050, 1190, 2100, 2380, 2530, 2910, 3420]
MODES = ('2', '3', '7', '4', '5')
N = sr*8


def expand(items):
    for i, start in enumerate(EXTRA, 4):
        name = f'm10-{i}'
        f = path/'long'/(name+'.opus')
        backup = path/'compat'/(name+'.mp3')
        if not f.exists():
            raw = next(Path('Focus-hour/raw').glob('*-10.webm'))
            sp.run(['ffmpeg', '-v', 'error', '-ss', str(start), '-i', raw, '-t', '81',
                    '-c:a', 'copy', '-avoid_negative_ts', 'make_zero', f], check=True)
        if not backup.exists():
            sp.run(['ffmpeg', '-v', 'error', '-i', f, '-b:a', '256k', backup], check=True)
        if len(items) == i:
            items.append(dict(file=f.name, channel=10, start=start))


def pulse(x):
    # Compare transients in three bands at 2 ms resolution. Shift only the
    # boundaries, keeping original stereo phase, tempo and pitch throughout.
    result = []
    for low, high in [(35, 130), (130, 500), (500, 5000)]:
        y = sosfilt(butter(2, (low, high), btype='bandpass', fs=sr, output='sos'), x, axis=0)
        env = (y.reshape(-1, 96, 2)**2).mean((1, 2))**.25
        attacks = np.diff(gaussian_filter1d(env, 4))
        result.append(np.maximum(0, attacks))
    return np.array(result)


def align(x, reference):
    env = pulse(x)
    width = reference.shape[1]
    scores = []
    for signal, ref in zip(env, reference):
        energy = np.r_[0, np.cumsum(signal**2)]
        energy = energy[width:]-energy[:-width]
        scores.append(correlate(signal, ref, mode='valid') /
                      np.sqrt(energy*np.sum(ref**2)+1e-20))
    return int(np.argmax(np.mean(scores, axis=0)))*96


def prepare(item, reference, levels):
    f = path/'long'/item['file']
    x = decode(f, 82).copy()
    channel = item['channel']
    period = {10: 2, 11: 3}.get(channel)
    first, last = int(.15*sr), int(72.15*sr)
    if period:
        first += align(x[first:first+N+period*sr], reference)
        last -= period*sr
        last += align(x[last:last+N+period*sr], reference)
    assert last+N <= len(x)
    loud, lra, peak = measure(f, first/sr, (last+N-first)/sr)
    levels[f.name] = json.dumps([loud, lra, peak])
    target = {10: -24.5, 11: -24.5, 12: -25, 13: -27, 14: -27}[channel]
    trim = min(target-loud+np.clip(.12*(loud-target), -.65, .65), -3.2-peak, 5.5)
    gain = round(float(10**(trim/20)), 6)
    zones = []
    events = detect(x*gain)
    if f.name == "m10-7.opus":  # Paired click 28 ms before the main transient.
        events = sorted(events + [49.890458])
    for t in events:
        if not first/sr-.1 < t < (last+N)/sr+.1:
            continue
        if zones and t < zones[-1][1]+.12:
            zones[-1][1] = t+.015
        else:
            zones.append([t-.015, t+.015])
    if f.name == 'm14-2.opus':
        # The short impulse precedes a dropout at 67.82 s.
        for zone in zones:
            if 67.7 < zone[0] < 67.8:
                zone[1] = 67.895
    # Reject donors that contain another defect, even outside the playback window.
    exclude = [((t-.07)*sr, (t+.07)*sr) for t in events]
    patches = [repair(x, a, b, period=period or .25, fade=.032, search=.018, exclude=exclude)
               for a, b in zones]
    y = apply(x, patches)[first:last+N]*gain
    quiet = db((y[:len(y)//480*480].reshape(-1, 480, 2)**2).mean((1, 2))).min()
    ticks = detect(y)
    print(f.name, first/sr, last/sr, len(patches), round(float(quiet), 2), ticks, flush=True)
    assert not ticks and quiet > -56 and abs(y).max() < .68, f
    item.update(offset=first/sr, step=(last-first)/sr, gain=gain, patches=patches)
    return np.stack([y[:N], y[-N:]])


def power(x):
    return (x*x).reshape(32, -1).mean(1)


def transitions(items, edges):
    fade = np.sin(np.linspace(0, np.pi/2, N))[:, None]
    profiles = [(colour(head), colour(tail)) for head, tail in edges]
    ticks = np.arange(65)
    positions = np.linspace(0, 64, N)
    for i, item in enumerate(items):
        left = edges[i][1]*fade[::-1]
        item['joins'] = []
        for j, (head, _) in enumerate(edges):
            right = head*fade
            y = left+right
            target = power(left)+power(right)
            delta = db(power(y)/target)
            correction = gaussian_filter1d(-delta, .8).clip(-3, 2.5)
            curve = np.interp(ticks, ticks[1::2], correction)
            curve[0] = curve[-1] = 0
            gains = np.round(10**(curve/20), 5)
            output = y*np.interp(positions, ticks, gains)[:, None]
            # Refine quarter-second energy errors without following individual
            # samples or changing either endpoint of the shared stereo envelope.
            for _ in range(3):
                residual = db(power(output)/target)
                if abs(residual).max() < .65:
                    break
                curve -= .8*np.interp(ticks, ticks[1::2], residual)
                curve = curve.clip(-3.5, 3)
                curve[0] = curve[-1] = 0
                gains = np.round(10**(curve/20), 5)
                output = y*np.interp(positions, ticks, gains)[:, None]
            error = float(abs(db(power(output)/target)).max())
            distance = np.linalg.norm(profiles[i][1]-profiles[j][0])
            level = abs(db((left**2).mean()/(right**2).mean()))
            cost = float(error*.65+distance*.85+level*.12)
            assert abs(output).max() < .68
            item['joins'].append([round(error, 3), gains.tolist(), round(cost, 3)])
    print('worst', max(j[0] for t in items for j in t['joins']), flush=True)


def build():
    manifest = path/'long/extended.js'
    groups = json.loads(manifest.read_text().split('=', 1)[1])
    log = Path('analysis/profile.log')
    levels = dict(line.split(' ', 1) for line in log.read_text().splitlines())
    expand(groups['2'])
    for mode in MODES:
        items = groups[mode]
        reference = pulse(decode(path/'long'/items[0]['file'], 8, .15)) if mode in ('2','3') else None
        edges = [prepare(t, reference, levels) for t in items]
        transitions(items, edges)
    manifest.write_text('const extended='+json.dumps(groups, separators=(',', ':'))+'\n')
    log.write_text(''.join(f'{name} {level}\n' for name, level in levels.items()))


if __name__ == '__main__':
    build()
