"""Serve web/ on loopback with HTTP compression for text, leaving audio and .bin intact."""
import argparse
import gzip
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path

WEB = Path(__file__).resolve().parents[1] / 'web'


class PlayerHandler(SimpleHTTPRequestHandler):
    def send_head(self):
        path = Path(self.translate_path(self.path))
        if path.is_dir() and self.path.split('?')[0].endswith('/'):
            path /= 'index.html'
        if path.suffix in {'.js','.mjs','.html','.css','.svg','.json'} and path.is_file():
            self._vary = True
            for part in self.headers.get('Accept-Encoding', '').lower().split(','):
                name, _, params = part.strip().partition(';')
                if name != 'gzip':
                    continue
                if params:
                    try:
                        if not float(params.strip().removeprefix('q=')) > 0:
                            break
                    except ValueError:
                        break
                payload = gzip.compress(path.read_bytes(), compresslevel=5, mtime=0)
                self.send_response(200)
                self.send_header('Content-Type', self.guess_type(str(path)))
                self.send_header('Content-Encoding', 'gzip')
                self.send_header('Content-Length', str(len(payload)))
                self.end_headers()
                return BytesIO(payload)
        return super().send_head()

    def end_headers(self):
        if getattr(self, '_vary', False):
            self.send_header('Vary', 'Accept-Encoding')
        super().end_headers()

    def log_request(self, code='-', size='-'):
        if not getattr(self.server, 'quiet', False):
            super().log_request(code, size)


def server(port, quiet=False):
    httpd = ThreadingHTTPServer(('127.0.0.1', port), partial(PlayerHandler, directory=str(WEB)))
    httpd.quiet = quiet
    return httpd


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=3000)
    with server(parser.parse_args().port) as httpd:
        print(f'http://127.0.0.1:{httpd.server_port}/', flush=True)
        httpd.serve_forever()
