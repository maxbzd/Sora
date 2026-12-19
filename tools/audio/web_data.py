"""Build small web payloads after regenerating the canonical long/*.js tables."""
import gzip
import json
from pathlib import Path

root = Path(__file__).resolve().parents[2] / 'web/studio/long'
out = root / 'data'


def read(name):
    return json.loads((root / (name+'.js')).read_text().split('=', 1)[1])


def encode(value):
    return json.dumps(value, separators=(',', ':'), ensure_ascii=False)


def build():
    out.mkdir(exist_ok=True)
    files = {}

    def write(name, value):
        payload = gzip.compress(encode(value).encode(), compresslevel=6, mtime=0)
        (out / (name+'.bin')).write_bytes(payload)
        files[name] = len(payload)

    extended = read('extended')
    for mode, items in extended.items():
        if 'joins' in items[0]:
            write('mode-'+mode, [item.pop('joins') for item in items])
    (out/'catalog.js').write_text('const extended='+encode(extended)+'\n')
    write('focus', [read(k) for k in ('bank','openings','errors','matches')])
    # Only the old saved-session planner needs the two time offsets.
    write('legacy', [[branch[:2] for branch in group] for group in read('branches')])
    rows = {}
    for key, curve in read('joins').items():
        row = int(key.split('-')[0])
        rows.setdefault(row//8, {})[key] = curve
    for group, curves in rows.items():
        write('curves-'+str(group), curves)
    print(files)


if __name__ == '__main__':
    build()
