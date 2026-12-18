from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import re,json,threading,time,shutil,os
base=Path(__file__).resolve().parent
out=base/'audio'
out.mkdir(exist_ok=True)
guard=threading.Lock()
class Sink(BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path!='/':return self.send_error(404)
  self.send_response(200);self.send_header('Content-Type','text/html;charset=utf-8');self.send_header('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'");self.end_headers()
  self.wfile.write((base/'index.html').read_bytes())
 def do_POST(self):
  n=int(self.headers.get('Content-Length','0'))
  match=re.fullmatch(r'/([0-9]{13}-[0-9]{2})/([0-9]{2})/([0-9]{1,5})',self.path)
  if self.headers.get('Origin')!='http://localhost:3753' or not match or not 0<n<=2000000:return self.send_error(403)
  session,part,seq=match.groups()
  body=self.rfile.read(n)
  if len(body)!=n:return self.send_error(400)
  with guard:
   if shutil.disk_usage(out).free<210*1024**2:return self.send_error(507)
   root=out/session;root.mkdir(exist_ok=True)
   f=root/(part+'.webm')
   offset=int(self.headers['X-offset'])
   size=f.stat().st_size if f.exists() else 0
   if size==offset:
    with f.open('ab') as stream:stream.write(body)
    with (root/'chunks.tsv').open('a') as log:print(round(time.time(),3),part,seq,offset,n,self.headers.get('X-ms'),file=log,sep='\t')
   elif size!=offset+n:return self.send_error(409)
  self.send_response(204);self.end_headers()
ThreadingHTTPServer(('127.0.0.1',3753),Sink).serve_forever()
