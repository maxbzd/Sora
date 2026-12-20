"""Screen archived stereo intervals without exporting or altering the source audio."""
import csv
import re
import subprocess
import sys

import numpy as np

from collector import ROOT

SR = 48000
BLOCK = SR // 100


def screen(samples):
    """Return conservative review flags, not a perceptual quality judgement."""
    if samples.ndim != 2 or samples.shape[1] != 2 or len(samples) < BLOCK:
        raise ValueError('Expected stereo samples')
    if not np.isfinite(samples).all():
        raise ValueError('Invalid audio')
    peak = float(np.abs(samples).max())
    rms = np.sqrt(np.mean(samples**2, axis=0, dtype=np.float64))
    frames = samples[:len(samples)//BLOCK*BLOCK].reshape(-1, BLOCK, 2)
    quiet = np.mean(frames**2, axis=(1,2)) < 10**(-70/10)
    # Count isolated, sharp changes relative to their own 10 ms neighbourhood.
    diff = np.diff(samples, n=2, axis=0)
    diff = diff[:len(diff)//BLOCK*BLOCK].reshape(-1,BLOCK,2)
    spikes = np.abs(diff).max(axis=1)
    energy = np.sqrt(np.mean(diff**2, axis=1))
    flags = []
    if peak >= .999:
        flags.append('peak')
    if rms.min() < 10**(-60/20):
        flags.append('low_channel')
    if quiet.any():
        flags.append('quiet')
    if np.any((spikes > .005) & (spikes > 15*energy)):
        flags.append('transient')
    return dict(peak=round(peak,6), left_db=round(20*np.log10(max(rms[0],1e-12)),2),
                right_db=round(20*np.log10(max(rms[1],1e-12)),2),
                quiet_ms=int(quiet.sum())*10, review=','.join(flags))


def check(rows):
    # Decode sequentially once per part. Seeking by PTS would shift each cut
    # by the cumulative packet gaps that preceded it.
    from itertools import groupby
    for (session, part), group in groupby(rows, lambda r:(r['session'],r['part'])):
        if not re.fullmatch(r'\d{13}-\d{2}', session) or not re.fullmatch(r'\d{2}\.webm', part):
            raise ValueError('Invalid collection path')
        file = ROOT/session/part
        stream = subprocess.check_output(['ffprobe','-v','error','-select_streams','a:0',
            '-show_entries','stream=codec_name,sample_rate,channels','-of','csv=p=0',file])
        if stream.strip() != b'opus,48000,2':
            raise ValueError(f'Unexpected source format {file}')
        cmd = ['ffmpeg','-nostdin','-v','error','-xerror','-threads','1','-i',file,
               '-map','0:a:0','-f','f32le','-']
        with subprocess.Popen(cmd, stdout=subprocess.PIPE) as process:
            cursor = 0
            for row in group:
                start = round(float(row['decoded_start_s'])*SR)
                end = round(float(row['decoded_end_s'])*SR)
                if start < cursor or end <= start:
                    raise ValueError('Invalid interval order')
                while cursor < start:
                    skip = min(SR, start-cursor)
                    if len(process.stdout.read(skip*8)) != skip*8:
                        raise ValueError('Unexpected end of stream')
                    cursor += skip
                raw = process.stdout.read((end-start)*8)
                if len(raw) != (end-start)*8:
                    raise ValueError('Truncated interval')
                yield {**row, **screen(np.frombuffer(raw, '<f4').reshape(-1,2))}
                cursor = end
            while process.stdout.read(1024*1024):
                pass
            if process.wait():
                raise ValueError(f'Decode failed {file}')


if __name__ == '__main__':
    source = csv.DictReader(sys.stdin)
    output = csv.DictWriter(sys.stdout, [*source.fieldnames,'peak','left_db','right_db','quiet_ms','review'])
    output.writeheader()
    output.writerows(check(source))
