"""Start the local collector once per workspace and display pending jobs."""
import json
from urllib.request import urlopen
from urllib.error import URLError

from collector import PORT, TASKS, ROOT, serve, target


def report(data):
    if data['tasks'] != TASKS:
        if not all(any(old['name']==t['name'] and old['id']==t['id'] for t in TASKS)
                   for old in data['tasks']):
            raise RuntimeError('Incompatible recorder already using this port.')
        print('Live recorder uses a previous queue. Finish active recordings before restarting it.')
    latest = data['latest']
    free = max(0, data['free'] - data['reserve'])
    print(f'http://localhost:{PORT}/ | {free/1024**2:.0f} MiB above reserve, '
          f'~{free//960000} total minutes at 128 kbit/s before overhead')
    pending = []
    for t in TASKS:
        entry = latest.get(str(t['id'])) or latest.get(t['id'])
        minutes=target(ROOT/entry['session'],t['minutes']) if entry else t['minutes']
        if entry and entry['age'] < 20:
            print(f"Recent data: {t['name']} | {entry['audible']}s signal / {minutes} min | {entry['age']}s ago")
        elif entry and entry['seconds'] >= minutes*60 and entry['audible'] == minutes*60-1:
            # The level meter is sampled every half-second, then floored.
            print(f"Check final second: {t['name']} | {entry['audible']}s signal | {entry['seconds']}s elapsed")
        elif not entry or entry['audible'] < minutes*60:
            pending.append(t['name'])
    print('Pending by live meter:', len(pending), '|', ', '.join(pending[:6]), flush=True)


if __name__ == '__main__':
    try:
        with urlopen(f'http://localhost:{PORT}/status', timeout=3) as response:
            report(json.load(response))
    except URLError as error:
        if not isinstance(error.reason, ConnectionRefusedError):
            raise
        from collector import state
        with serve() as server:
            report(state(ROOT))
            server.serve_forever()
