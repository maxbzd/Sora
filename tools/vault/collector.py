"""Local, append-only recorder for explicitly shared audio tabs."""
import json
import re
import shutil
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE = Path(__file__).resolve().parent
ROOT = BASE/'audio'/'collection'
TASKS = json.loads((BASE/'queue.json').read_text())
BY_ID = {t['id']: t for t in TASKS}
RESERVE = 96*1024**2
LOCK = threading.Lock()
PORT = 3754


def target(folder,default):
    path = folder/'minutes.txt'
    return int(path.read_text()) if path.exists() else default


def state(root):
    latest = {}
    for log in sorted(root.glob('*-*/chunks.tsv')):
        lines = log.read_text().splitlines()
        if not lines:
            continue
        stamp, part, seq, offset, size, ms, audible = lines[-1].split()
        task = int(log.parent.name.split('-')[1])
        latest[task] = dict(session=log.parent.name, minutes=target(log.parent, BY_ID[task]['minutes']), seconds=int(ms)//1000,
                            audible=int(audible)//1000, age=int(time.time()-float(stamp)))
    return dict(tasks=TASKS, latest=latest, free=shutil.disk_usage(root).free,
                reserve=RESERVE)


class Collector(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def valid_host(self):
        return self.headers.get('Host') == f'localhost:{self.server.server_port}'

    def do_GET(self):
        if not self.valid_host():
            return self.send_error(403)
        if self.path == '/':
            body, mime = (BASE/'collection.html').read_bytes(), 'text/html'
        elif self.path == '/status':
            with LOCK:
                body, mime = json.dumps(state(self.server.root)).encode(), 'application/json'
        else:
            return self.send_error(404)
        self.send_response(200)
        self.send_header('Content-Type', mime+'; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'")
        self.send_header('Permissions-Policy', 'camera=(), microphone=()')
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        origin = f'http://localhost:{self.server.server_port}'
        if not self.valid_host() or self.headers.get('Origin') != origin:
            return self.send_error(403)
        match = re.fullmatch(r'/([0-9]{13}-([0-9]{2}))/([0-9]{2})/([0-9]{1,5})', self.path)
        if not match or int(match[2]) not in BY_ID:
            return self.send_error(400)
        session, task, part, seq = match.groups()
        try:
            minutes = int(self.headers.get('X-Minutes',BY_ID[int(task)]['minutes']))
            length, offset, ms, audible = (int(self.headers[h]) for h in
                                          ('Content-Length', 'X-Offset', 'X-Ms', 'X-Audible'))
        except (TypeError, ValueError):
            return self.send_error(400)
        if not (1 <= minutes <= 180 and 0 < length <= 2000000 and 0 <= offset and 0 <= audible <= ms):
            return self.send_error(400)
        body = self.rfile.read(length)
        if len(body) != length:
            return self.send_error(400)
        root = self.server.root
        with LOCK:
            folder = root/session
            folder.mkdir(exist_ok=True)
            if target(folder,minutes)!=minutes:
                return self.send_error(409)
            dest = folder/(part+'.webm')
            size = dest.stat().st_size if dest.exists() else 0
            if size == offset:
                if shutil.disk_usage(root).free < RESERVE+length:
                    return self.send_error(507)
                if not size and not body.startswith(bytes.fromhex('1a45dfa3')):
                    return self.send_error(400)
                if not (folder/'minutes.txt').exists():
                    (folder/'minutes.txt').write_text(str(minutes))
                with dest.open('ab') as f:
                    f.write(body)
                with (folder/'chunks.tsv').open('a') as log:
                    print(round(time.time(), 3), part, seq, offset, length, ms, audible,
                          sep='\t', file=log)
            elif size == offset+length:
                with dest.open('rb') as f:
                    f.seek(offset)
                    if f.read(length) != body:
                        return self.send_error(409)
            else:
                return self.send_error(409)
        self.send_response(204)
        self.end_headers()


def serve(root=ROOT, port=PORT):
    root.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(('127.0.0.1', port), Collector)
    server.root = root
    return server


if __name__ == '__main__':
    with serve() as server:
        print(f'http://localhost:{PORT}/', flush=True)
        server.serve_forever()
