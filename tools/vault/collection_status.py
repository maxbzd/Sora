"""Audit actual saved packets separately from the recorder's live level estimates."""
from pathlib import Path
import subprocess

from collector import ROOT, TASKS, target
from status import inspect
from gaps import packets, timeline


def measure(path: Path):
    try:
        duration, jumps = timeline(packets(path))
    except (OSError, ValueError, subprocess.CalledProcessError):
        return 0., 0
    return duration/1000, sum(jump > 40 for _, _, jump in jumps)


def audit(root=ROOT):
    count = 0
    for task in TASKS:
        prefix = f"{task['name']:20}  {task['minutes']:2} min"
        sessions = sorted(root.glob(f"*-{task['id']:02d}"))
        longest = 0
        for session in sessions:
            parts = sorted(session.glob('*.webm'))
            if not parts:
                continue
            minutes = target(session,task['minutes'])
            prefix = f"{task['name']:20} {minutes:3} min"
            stats = [measure(part) for part in parts]
            duration = sum(d for d, _ in stats)
            longest = max(longest, duration)
            gaps = sum(g for _, g in stats)
            empty = sum(not d for d, _ in stats)
            print(f'{prefix} | {session.name} | {duration:.1f}s packets | '
                  f'{gaps} gaps >40ms | {empty} unreadable | tail {inspect(parts[-1])}')
        if longest:
            count += 1
        else:
            print(prefix, '| no recorded packets')
    print(f'{count}/{len(TASKS)} with audio packets in this collection')


if __name__ == '__main__':
    audit()
