"""Read-only per-session check of upload continuity and candidate audio duration."""
import argparse
from collections import defaultdict
from pathlib import Path
import re

from collector import BY_ID, ROOT
from gaps import packets, spans, timeline


def check_log(rows, sizes):
    """Check byte offsets and per-part sequence numbers, including file tails."""
    lengths = defaultdict(int)
    sequences = defaultdict(int)
    for row in rows:
        fields = row.split()
        if len(fields)!=7 or not all(v.isdecimal() for v in fields[1:5]):
            return False
        _, part, seq, offset, size, _, _ = fields
        if (int(seq) != sequences[part] or int(offset) != lengths[part]
                or int(size) <= 0):
            return False
        lengths[part] += int(size)
        sequences[part] += 1
    return bool(lengths) and dict(lengths) == sizes


def timing(rows, minimum):
    duration, jumps = timeline(rows)
    if not duration:
        raise ValueError('No audio packets')
    lengths = [b-a for a,b in spans(duration, jumps, minimum=1)]
    return dict(audio=duration, missing=sum(max(0,x) for _,_,x in jumps),
                overlap=sum(max(0,-x) for _,_,x in jumps),
                longest=max(lengths, default=0),
                candidates=sum(x>=minimum for x in lengths),
                usable=sum(x for x in lengths if x>=minimum))


def report(folder, minimum):
    log = folder/'chunks.tsv'
    rows = log.read_text().splitlines()
    files = sorted(folder.glob('*.webm'))
    sizes = {f.stem:f.stat().st_size for f in files}
    intact = check_log(rows, sizes)
    parts = [timing(packets(f,strict=True),minimum) for f in files]
    if log.read_text().splitlines()!=rows or sizes!={f.stem:f.stat().st_size for f in folder.glob('*.webm')}:
        raise ValueError('Session changed while reading')
    if not parts:
        raise ValueError('No local parts')
    result = {k:sum(p[k] for p in parts) for k in parts[0]}
    result['longest'] = max(p['longest'] for p in parts)
    return intact, result


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folders',nargs='+',type=Path)
    parser.add_argument('--minimum',type=int,default=18,help='minimum guarded span in seconds')
    args = parser.parse_args()
    if args.minimum<1:
        parser.error('Minimum must be positive')
    failed = False
    for folder in args.folders:
        if folder.resolve().parent!=ROOT.resolve() or not re.fullmatch(r'\d{13}-\d{2}',folder.name):
            parser.error('Expected a local collection session')
        intact, values = report(folder,args.minimum*1000)
        failed |= not intact
        name = BY_ID[int(folder.name.split('-')[1])]['name']
        print(f"{name} {folder.name} | chunks {'OK' if intact else 'MISMATCH'} | "
              f"audio {values['audio']/1000:.2f}s | forward {values['missing']/1000:.3f}s | "
              f"back {values['overlap']/1000:.3f}s | longest {values['longest']/1000:.2f}s | "
              f"{values['candidates']} spans >= {args.minimum}s ({values['usable']/1000:.2f}s)")
    raise SystemExit(int(failed))
