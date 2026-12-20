"""Audit container timing and find uninterrupted ranges in decoded audio."""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import subprocess
import sys

from collector import ROOT, BY_ID


def packets(path: Path, *, strict=False):
    result = subprocess.run([
        'ffprobe', '-v', 'error', '-select_streams', 'a:0',
        '-show_entries', 'packet=pts_time,duration_time', '-of', 'csv=p=0', path
    ], capture_output=True, text=True, check=True)
    # A live WebM may end mid-cluster while Chrome appends the next chunk.
    if strict and result.stderr:
        raise ValueError(result.stderr.strip())
    for row in csv.reader(result.stdout.splitlines()):
        if not row:
            continue
        pts, duration = (round(float(field)*1000) for field in row[:2])
        if duration <= 0:
            raise ValueError('Missing packet duration')
        yield pts, duration


def timeline(rows):
    """Return decoded ms and (expected timestamp, decoded offset, signed jump) in ms."""
    end, payload, jumps = None, 0, []
    for pts, duration in rows:
        if end is not None and abs(pts-end) > 1:  # allow WebM clock rounding
            jumps.append((end, payload, pts-end))
        end = pts+duration
        payload += duration
    return payload, jumps


def gaps(path: Path, threshold=40):
    for end, payload, jump in timeline(packets(path))[1]:
        if jump > threshold:
            yield end/1000, payload/1000, jump


def spans(duration, jumps, minimum=30000, guard=1000):
    """Half-open decoded offsets. Never cross a jump or a part boundary."""
    start = guard
    for _, offset, _ in jumps:
        if offset-guard-start >= minimum:
            yield start, offset-guard
        start = offset+guard
    if duration-guard-start >= minimum:
        yield start, duration-guard


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--ranges', action='store_true', help='candidate ranges, at least 30s')
    group.add_argument('--all', action='store_true', help='include short and backward jumps')
    args = parser.parse_args()
    output = csv.writer(sys.stdout)
    fields = ['decoded_start_s','decoded_end_s','duration_s'] if args.ranges else [
        'pts_seconds','decoded_seconds','gap_ms']
    output.writerow(['source','session','part', *fields])
    failed = False
    for file in sorted(ROOT.glob('*-*/*.webm')):
        task = BY_ID[int(file.parent.name.split('-')[-1])]
        prefix = [task['name'], file.parent.name, file.name]
        try:
            size = file.stat().st_size
            if args.ranges:
                receipt = file.with_suffix('.drive.json')
                if not receipt.exists():
                    continue
                saved = json.loads(receipt.read_text())
                with file.open('rb') as source:
                    digest = hashlib.file_digest(source, 'sha256').hexdigest()
                if saved.get('size') != size or saved.get('sha256_checksum') != digest:
                    raise ValueError('Archive checksum mismatch')
            duration, jumps = timeline(packets(file, strict=args.ranges))
            if not duration:
                raise ValueError('No audio packets')
            if args.ranges:
                if file.stat().st_size != size:
                    raise ValueError('Part changed during analysis')
                for start, end in spans(duration, jumps):
                    output.writerow([*prefix, start/1000, end/1000, (end-start)/1000])
            else:
                for end, payload, jump in jumps:
                    if args.all or jump > 40:
                        output.writerow([*prefix, end/1000, payload/1000, jump])
        except (OSError, ValueError, subprocess.CalledProcessError) as error:
            print(file, error, file=sys.stderr)
            failed = True
    sys.exit(int(failed))
