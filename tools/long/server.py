from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import re,time,shutil,threading
ROOT=Path('Focus-long/raw')
locks=[threading.Lock() for _ in range(15)]
class Recorder(BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path!='/':return self.send_error(404)
  self.send_response(200);self.send_header('Content-Type','text/html;charset=utf-8');self.send_header('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'");self.end_headers()
  self.wfile.write(Path('tools/long/index.html').read_bytes())
 def do_POST(self):
  n=int(self.headers.get('Content-Length','0'))
  m=re.fullmatch(r'/(\d{2})-([234])-([0-9]{13})\.webm\?offset=(\d+)',self.path)
  if self.headers.get('Origin')!='http://localhost:3748' or not m or not 0<n<2000000 or not 1<=int(m[1])<=14:return self.send_error(403)
  p=ROOT/self.path[1:].split('?')[0];pos=int(m[4])
  with locks[int(m[1])]:
   if shutil.disk_usage(ROOT).free<250000000:return self.send_error(507)
   data=self.rfile.read(n)
   if len(data)!=n:return self.send_error(400)
   current=p.stat().st_size if p.exists() else 0
   if pos==current:
    with p.open('ab') as f:f.write(data)
   elif pos+n!=current:return self.send_error(409)
  self.send_response(204);self.end_headers()
ThreadingHTTPServer(('127.0.0.1',3748),Recorder).serve_forever()
