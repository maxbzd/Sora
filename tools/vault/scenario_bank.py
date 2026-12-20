"""Build private, lossless scenario excerpts. Use only the reviewed archive sessions."""
import argparse
import json
import subprocess

import numpy as np
import sys
from pathlib import Path

from scenario_preview import ROOT, SR, decode, excerpts, RELIEF
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'audio'))
from detect import detect

# Decoded seconds, not PTS. Exclude suspect transients even in continuous ranges.
EDITS = {
    19: {1: RELIEF},
    29: {1: [(561.22,596.36),(630.64,665.48)],
         2: [(131.68,179.68),(496.06,533.18),(614.8,660.8)],
         3: [(60.88,108.88),(118.3,166.3),(705.4,753.4),(820.18,855.32)]},
    30: {1: [(549.1,583.94),(796.6,831.5)],
         2: [(47.92,95.92),(732.34,779.96),(852.64,898.64)],
         3: [(507.4,555.4),(626.98,674.98),(738.76,776.84)]}
}


def build(folder, output):
    index = int(folder.name.split('-')[-1])
    if folder.resolve().parent != ROOT.resolve() or index not in EDITS:
        raise ValueError('Expected a reviewed scenario in the local collection')
    target = output/str(index)
    target.mkdir(parents=True,exist_ok=True)
    entries = []
    for part,ranges in EDITS[index].items():
        file = folder/f'{part:02d}.webm'
        for cut in excerpts(file,ranges):
            if detect(cut):
                raise ValueError('Review transient in '+str(file))
            dest = target/f'{len(entries)}.flac'
            subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-f','f32le',
                '-ar',str(SR),'-ac','2','-i','-','-sample_fmt','s16','-compression_level','4',dest],
                input=cut.tobytes(),check=True)
            check = decode(dest,None)
            if check.shape!=cut.shape or np.max(abs(check-cut))>1/32768:
                raise ValueError('Export mismatch')
            entries.append(len(cut)/SR)
            print(index,dest.name,entries[-1],dest.stat().st_size,flush=True)
    (target/'lengths.json').write_text(json.dumps(entries))


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folders',type=Path,nargs='+')
    parser.add_argument('--output',type=Path,default=Path('scratch/scenarios/bank'))
    args = parser.parse_args()
    for folder in args.folders:
        build(folder,args.output)
