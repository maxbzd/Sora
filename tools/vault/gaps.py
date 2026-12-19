"""Locate interruptions in Chrome Opus captures for QC before editing."""
from pathlib import Path
import csv
import subprocess
import sys

from collector import ROOT, BY_ID


def gaps(path: Path):
    packets = subprocess.run([
        'ffprobe', '-v', 'quiet', '-select_streams', 'a:0',
        '-show_entries', 'packet=pts_time,duration_time', '-of', 'csv=p=0', path
    ], stdout=subprocess.PIPE, text=True, check=True)
    end = None
    payload = 0.
    for row in csv.reader(packets.stdout.splitlines()):
        try:
            pts, length = map(float, row[:2])
        except ValueError:
            continue
        if end is not None and pts-end > .0401:
            yield round(end, 3), round(payload, 3), round((pts-end)*1000)
        end = pts+length
        payload += length


if __name__ == '__main__':
    output = csv.writer(sys.stdout)
    output.writerow(['source', 'session', 'part', 'pts_seconds', 'decoded_seconds', 'gap_ms'])
    for file in sorted(ROOT.glob('*-*/*.webm')):
        task = BY_ID[int(file.parent.name.split('-')[-1])]
        for gap in gaps(file):
            output.writerow([task['name'], file.parent.name, file.name, *gap])
