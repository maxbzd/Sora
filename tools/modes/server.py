from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import re
class Recorder(BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path!='/':return self.send_error(404)
  self.send_response(200);self.send_header('Content-Type','text/html;charset=utf-8');self.send_header('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'");self.end_headers()
  self.wfile.write(Path('tools/modes/index.html').read_bytes())
 def do_POST(self):
  n=int(self.headers.get('Content-Length','0'))
  if self.headers.get('Origin')!='http://localhost:3743' or not re.fullmatch(r'/take-[0-9]{13}-[A-Za-z0-9-]{1,40}\.webm',self.path) or not 0<n<4000000:return self.send_error(403)
  with (Path('Endel-Modes/raw')/self.path[1:]).open('ab') as f:f.write(self.rfile.read(n))
  self.send_response(204);self.end_headers()
ThreadingHTTPServer(('127.0.0.1',3743),Recorder).serve_forever()
