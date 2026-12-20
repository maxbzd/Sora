"""Compare uncontaminated 8 s windows by session time. Run from the repository root."""
import csv
from pathlib import Path
import sys
import numpy as np
from analyze import analyze
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'vault'))
from gaps import timeline, packets

def windows(file, offset):
    a, _, e = analyze(file)
    _, jumps = timeline(packets(file))
    decoded = a[:,0]
    clean = a[:,1] > -60
    times = offset + decoded.copy()
    for _, tick, delta in jumps:
        tick /= 1000
        times[decoded >= tick] += delta/1000
        # Reject both sides of discontinuities, including smaller timestamp changes.
        if abs(delta) > 10:
            clean &= (decoded+9 < tick) | (decoded-1 > tick)
    pulse = abs((e*np.exp(-2j*np.pi*np.arange(e.shape[1])/25)).mean(1))/np.maximum(1e-7,e.mean(1))
    return np.column_stack([times, a[:,1], a[:,2], a[:,4:7].sum(1)*100, pulse*100])[clean]

def main():
    runs = []
    with open('Focus-vault/files.csv') as index:
        for part in csv.DictReader(index):
            file = Path('Focus-vault')/part['file']
            # Approximate part starts. Exclude the tail past 60 minutes here.
            start = (int(file.stem)-1)*1800
            if start >= 3600:
                continue
            x = windows(file, start)
            runs.append((file.parent.name, x[x[:,0]+8<=start+1800]))
    with open('Focus-long/files.csv', encoding='utf-8-sig') as f:
        for row in list(csv.reader(f,delimiter=';'))[1:]:
            if row[1] != 'Focus' or int(row[0]) > 6:
                continue
            if row[2] != '2':
                continue
            x = windows(Path(row[-1]), 3660 + float(row[-2]))
            # Match the channels across parts, never count their overlap twice.
            runs.append((int(row[0]), x[x[:,0]>=3660]))
    with open('analysis/focus-timeline.csv','w') as out:
        writer=csv.writer(out,lineterminator='\n')
        writer.writerow(['start_min','end_min','channels','windows_8s','rms_dbfs','side_mid','bass_pct','pulse_2hz_pct'])
        for start, end in [(0,3),(3,15),(15,30),(30,60),(61,75),(75,90)]:
            rows=[]
            for _,run in runs:
                x=run[(run[:,0]>=start*60)&(run[:,0]+8<=end*60)]
                if len(x):
                    rows.append(x[:,1:])
            writer.writerow([start,end,len(rows),sum(map(len,rows)),
                             *np.round(np.median([np.median(x,axis=0) for x in rows],axis=0),3)])
if __name__=='__main__':
    main()
