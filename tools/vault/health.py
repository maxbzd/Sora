"""Read only a bounded tail of the most recent WebM, without modifying a capture."""
import argparse
import json
import subprocess

from collector import ROOT, BY_ID, state, target
from gaps import spans, timeline
from status import cluster


def summarize(rows, window=60000):
    if not rows:
        return None
    # Count signed discontinuities. Positive and negative errors never cancel.
    edge = rows[-1][0]+rows[-1][1]-window
    recent = [(t,d) for t,d in rows if t>=edge]
    duration,jumps = timeline(recent)
    longest = max((b-a for a,b in spans(duration,jumps,minimum=1)), default=0)
    return dict(audio_ms=duration, longest_guarded_ms=longest, gaps=sum(j>40 for _,_,j in jumps),
                missing_ms=sum(max(0,j) for _,_,j in jumps),
                overlap_ms=sum(max(0,-j) for _,_,j in jumps),
                worst_ms=max((abs(j) for _,_,j in jumps),default=0))


def tail(file):
    with file.open('rb') as source:
        header=source.read(4096).split(cluster)[0]
        source.seek(max(0,file.stat().st_size-1_400_000))
        data=source.read()
    if cluster not in data:
        return None
    sample=header+data[data.index(cluster):]
    probe=subprocess.run(['ffprobe','-v','quiet','-select_streams','a:0',
        '-show_entries','packet=pts_time,duration_time','-of','csv=p=0','-'],
        input=sample,capture_output=True,timeout=10,check=True)
    rows=[tuple(round(float(v)*1000) for v in line.split(b',')[:2])
          for line in probe.stdout.splitlines() if line.strip()]
    return summarize(rows)


def report(root=ROOT):
    status=state(root)
    live=[]
    remaining=0
    for key,entry in status['latest'].items():
        if entry['age']>=20:
            continue
        folder=root/entry['session']
        minutes=target(folder,entry['minutes'])
        remaining+=max(0,minutes*60+5-entry['audible'])
        files=sorted(folder.glob('*.webm'))
        if not files:
            continue
        try:
            current=tail(files[-1])
        except (OSError,ValueError,subprocess.SubprocessError):
            current=None
        live.append(dict(name=BY_ID[key]['name'],part=files[-1].name,
                         age=entry['age'],recent=current))
    # Do not add load until the current pair is finished, even in a quiet minute.
    warning=any(not r['recent'] or r['recent']['audio_ms']<50000 or
                r['recent']['longest_guarded_ms']<18000 or
                r['recent']['worst_ms']>40 or r['recent']['missing_ms']>100 or
                r['recent']['overlap_ms']>100 for r in live)
    budget=status['free']-status['reserve']-remaining*18400
    return dict(live=live,available_after_live_bytes=budget,
                defer_next=warning or len(live)>=2 or budget<0)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--minutes',type=int,default=0,help='budget a new stream, including 15 percent margin')
    args=parser.parse_args()
    if args.minutes<0:
        parser.error('Negative duration')
    data=report()
    data['defer_next'] |= data['available_after_live_bytes']<args.minutes*960000*1.15
    print(json.dumps(data,indent=2))
