"""Render an offline stereo rehearsal from reviewed, continuous source ranges.

Run from the repository root. Output stays outside the served and tracked tree.
The source positions are in decoded seconds, never container presentation time.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np

from check_ranges import SR, screen
from collector import ROOT, BY_ID
from gaps import packets, spans, timeline

# Exact intervals selected after listening. A different capture needs a new edit.
RELIEF = [(224.92,261.92), (299.44,329.96), (371.86,425.6),
          (437.62,482.6), (543.94,577.58)]


def decode(file, seconds):
    raw = subprocess.check_output(['ffmpeg','-nostdin','-v','error','-xerror','-threads','1',
        '-i',file,'-map','0:a:0',*(['-t',str(seconds)] if seconds is not None else []),
        '-ar',str(SR),'-ac','2','-f','f32le','-'])
    return np.frombuffer(raw,'<f4').reshape(-1,2)


def excerpts(file, ranges, *, minimum=30000):
    receipt = json.loads(file.with_suffix('.drive.json').read_text())
    with file.open('rb') as source:
        digest = hashlib.file_digest(source,'sha256').hexdigest()
    if receipt['size'] != file.stat().st_size or receipt['sha256_checksum'] != digest:
        raise ValueError('Unverified capture')
    safe = list(spans(*timeline(packets(file,strict=True)),minimum=minimum))
    last = 0
    for start,end in ranges:
        if not last <= start < end or not any(a <= round(start*1000) and round(end*1000) <= b
                                              for a,b in safe):
            raise ValueError(f'Unsafe source boundary {start} to {end}')
        last = end
    # Decode past the last cut because the container clock includes jumps.
    pcm = decode(file, None)
    cuts = []
    for start,end in ranges:
        a,b = round(start*SR),round(end*SR)
        chunk = pcm[a:b]
        if len(chunk) != b-a or screen(chunk)['review']:
            raise ValueError(f'Review audio at {start}')
        cuts.append(chunk)
    return cuts


def blend(x,y):
    """Smooth a stereo crossfade with bounded compensation for phase cancellation."""
    phi = np.linspace(0,np.pi/2,len(x))[:,None]
    left,right = x*np.cos(phi),y*np.sin(phi)
    z = left+right
    # Use one correction for both channels, easing back to unity at the edges.
    def energy(v):
        return np.mean(v.reshape(-1,SR//10,2)**2,axis=(1,2))
    ref = energy(left)+energy(right)
    curve = np.sqrt(ref/np.maximum(energy(z),1e-12)).clip(.84,1.19)
    smooth = np.convolve(np.pad(curve,1,constant_values=1),[.25,.5,.25],'valid')
    gain = np.interp(np.linspace(0,len(curve),len(z)),
                     np.r_[0,np.arange(len(curve))+.5,len(curve)],np.r_[1,smooth,1])
    mixed = z*gain[:,None]
    error = abs(10*np.log10(energy(mixed)/np.maximum(ref,1e-12))).max()
    if not np.isfinite(error) or error > 2:
        raise ValueError(f'Unstable overlap {error:.2f} dB')
    return mixed,error


def render(clips, seconds, overlap=8):
    n = round(overlap*SR)
    length = round(seconds*SR)
    if min(map(len,clips)) < 2*n or sum(map(len,clips))-(len(clips)-1)*n < length:
        raise ValueError('Insufficient material')
    out = np.empty((length,2),dtype=np.float32)
    cursor = len(clips[0])
    out[:cursor] = clips[0]
    for clip in clips[1:]:
        if cursor > length-n:
            raise ValueError('Last section too short')
        out[cursor-n:cursor],error = blend(out[cursor-n:cursor],clip[:n])
        print(f'{cursor/SR-overlap:.2f}–{cursor/SR:.2f} s, max power error {error:.2f} dB')
        take = min(length-cursor,len(clip)-n)
        out[cursor:cursor+take] = clip[n:n+take]
        cursor += take
    if cursor != length or screen(out[SR:-SR])['review'] or abs(out).max()>.85:
        raise ValueError('Review mix')
    out[:SR] *= np.sin(np.linspace(0,np.pi/2,SR))[:,None]
    out[-6*SR:] *= np.cos(np.linspace(0,np.pi/2,6*SR))[:,None]
    return out


def repair_intro(pcm):
    # Use the same positions and localized smoothing as the browser.
    js = Path('web/studio/studio.js').read_text()
    edits, _ = json.JSONDecoder().raw_decode(js.split('const scenarioClicks=',1)[1])
    times = edits['Anxiety-Relief-01.mp3']
    r,k = round(.003*SR),round(.001*SR)
    kernel = np.exp(-.5*(np.arange(-k,k+1)/(.00028*SR))**2)
    kernel /= kernel.sum()
    fade = .5+.5*np.cos(np.pi*np.maximum(0,np.abs(np.arange(-r,r+1))-k)/(r-k))
    result = pcm.copy()
    for time in times:
        n = round(time*SR)
        if np.abs(np.diff(pcm[n-k:n+k+1],n=2,axis=0)).max()<.002:
            continue
        for ch in (0,1):
            src = pcm[n-r-k:n+r+k+1,ch]
            dest = result[n-r:n+r+1,ch]
            dest += fade*(np.convolve(src,kernel,'valid')-dest)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('capture',type=Path,help='Reviewed Anxiety Relief part 01.webm')
    args = parser.parse_args()
    file = args.capture.resolve()
    if file.parent.parent != ROOT.resolve() or not file.parent.name.endswith('-19') or file.name!='01.webm':
        parser.error('Expected first part of Anxiety Relief in the local collection')
    studio = Path('web/studio')
    group = json.loads((studio/'library.js').read_text().split('=',1)[1].strip().rstrip(';'))[19]
    assert group['name'] == BY_ID[19]['name'] == 'Anxiety Relief'
    take = group['takes'][0]
    intro = repair_intro(decode(studio/'audio'/take['file'],24))
    cuts = excerpts(file,RELIEF)
    # Preserve the dynamics of the capture. Match its opening to the existing intro once.
    ratio = np.sqrt(
        np.mean(intro[-8*SR:]**2)/np.mean(cuts[0][:8*SR]**2))
    print('Relative gain',round(float(ratio),3))
    audio = render([intro*take['gain']]+[x*(take['gain']*ratio) for x in cuts],180)
    out = Path('scratch/scenarios/Anxiety-Relief-3min.flac')
    out.parent.mkdir(exist_ok=True,parents=True)
    subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','2','-i','-',
        '-c:a','flac','-compression_level','3',out],input=audio.astype('<f4').tobytes(),check=True)
    copy = decode(out,181)
    assert copy.shape==audio.shape and np.max(abs(audio-copy))<2e-7
    print(out, 'peak',round(float(abs(copy).max()),3))


if __name__ == '__main__':
    main()
