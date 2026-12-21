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
    16: {1: [(182.08,210.68)],
         2: [(321.1,349.94),(351.94,381.8),(394.84,421.88),(463.84,497.84)],
         3: [(712.0,746.0)]},
    17: {1: [(318.94,341.6),(345.7,380.54),(398.02,416.72),(485.26,510.98),(869.76,895.4)]},
    18: {2: [(45.1,79.1)],
         3: [(195.94,229.94),(332.8,366.8)],
         4: [(88.42,122.42),(842.62,876.62)],
         5: [(242.68,276.68),(429.34,463.34),(507.58,541.58)]},
    19: {1: RELIEF},
    20: {1: [(289.54,323.54),(408.7,436.52),(470.98,499.22),(528.88,562.88),(598.48,632.48),(813.64,847.64)]},
    21: {1: [(168.4,202.4),(542.26,576.26),(628.9,662.9)],
         2: [(170.74,204.74),(225.52,259.52),(290.62,324.62)]},
    22: {1: [(191.2,225.2),(234.82,264.8),(291.34,318.2)],
         2: [(421.3,455.3),(580.54,614.54)]},
    23: {1: [(77.32,111.32),(149.38,183.38),(483.22,516.98),(708.4,742.4),(819.7,852.08)],
         2: [(39.7,73.7),(160.72,194.72)]},
    24: {1: [(131.5,160.34),(169.06,203.06),(514.42,548.42),(655.0,689.0),(805.06,837.56)]},
    25: {1: [(126.76,160.76),(285.46,314.42),(472.18,506.18),(623.2,657.2),(710.68,744.68),(762.76,795.26)],
         2: [(166.96,200.96),(567.34,601.34)]},
    26: {2: [(113.32,144.68),(158.8,191.66),(469.24,503.24),(608.56,642.56),(755.44,782.54)]},
    27: {1: [(462.46,483.56),(526.08,546.08),(829.66,847.94),(871.12,892.64)]},
    28: {1: [(159.34,179.3),(511.6,531.08),(720.64,738.98),(766.24,787.76),(856.54,876.32)],
         2: [(153.1,179.24),(181.24,224.24)]},
    29: {1: [(561.22,596.36),(630.64,665.48)],
         2: [(131.68,179.68),(496.06,533.18),(614.8,660.8)],
         3: [(60.88,108.88),(118.3,166.3),(705.4,753.4),(820.18,855.32)]},
    30: {1: [(549.1,583.94),(796.6,831.5)],
         2: [(47.92,95.92),(732.34,779.96),(852.64,898.64)],
         3: [(507.4,555.4),(626.98,674.98),(738.76,776.84)]},
    31: {1: [(163.9,184.88),(326.86,345.26),(357.58,378.98),(380.98,404.24),
             (542.8,573.02),(643.66,662.48),(664.48,690.14),(846.82,886.1)]},
    32: {1: [(155.86,181.64),(268.12,311.12),(320.26,338.66),(340.66,360.08),
             (454.9,474.92),(593.44,611.78),(742.36,767.84),(803.8,846.8)]}
}


# Retakes share the scenario number, but the cuts belong to one capture only.
RETAKES = {
    17: '1797852752120-17',
    31: '1797851022099-31',
}


def build(folder, output):
    index = int(folder.name.split('-')[-1])
    if folder.resolve().parent != ROOT.resolve() or index not in EDITS:
        raise ValueError('Expected a reviewed scenario in the local collection')
    if index in RETAKES and folder.resolve().name != RETAKES[index]:
        raise ValueError('Edit points belong to another capture')
    target = output/str(index)
    target.mkdir(parents=True,exist_ok=True)
    entries = []
    for part,ranges in EDITS[index].items():
        file = folder/f'{part:02d}.webm'
        minimum = 18000 if index in (17,27,28,31,32) else 26000
        if any(round((b-a)*1000)<minimum for a,b in ranges):
            raise ValueError('Too short for the scheduled crossfade')
        for cut in excerpts(file,ranges,minimum=minimum):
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
