"""Audit actual saved packets separately from the recorder's live level estimates."""
from pathlib import Path
import subprocess

from collector import ROOT, TASKS
from status import inspect


def measure(path: Path):
    result = subprocess.run([
        'ffprobe', '-v', 'quiet', '-select_streams', 'a:0',
        '-show_entries', 'packet=pts_time,duration_time', '-of', 'csv=p=0', path
    ], stdout=subprocess.PIPE, text=True)
    duration, gaps, end = 0., 0, None
    for line in result.stdout.splitlines():
        try:
            start, length = map(float, line.split(',')[:2])
        except ValueError:
            continue
        if end is not None and start-end > .0401:
            gaps += 1
        duration += length
        end = start + length
    return duration, gaps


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
