"""Pack the same blind test for file:// playback without a server."""
from pathlib import Path
from base64 import b64encode
import json

base=Path('web/ab')
def encode(p):
    return b64encode(p.read_bytes()).decode()
html=(base/'index.html').read_text()
css=(base/'test.css').read_text().replace('../studio/Manrope.woff2','data:font/woff2;base64,'+encode(base.parent/'studio/Manrope.woff2'))
js=(base/'test.js').read_text()
audio=json.dumps([encode(base/f'{i}.flac') for i in range(6)])
html=html.replace('<link rel="stylesheet" href="test.css">','<style>'+css+'</style>')
# Decode only the requested pair, without fetching multi-megabyte data URLs.
start=js.index('  const res=await fetch(')
end=js.index('  return res.arrayBuffer()',start)+len('  return res.arrayBuffer()')
js=js[:start]+"""  const encoded=tracks[index]
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded).buffer
  const raw=atob(encoded),bytes=new Uint8Array(raw.length)
  for(let j=0;j<raw.length;j++)bytes[j]=raw.charCodeAt(j)
  return bytes.buffer"""+js[end:]
html=html.replace('<script src="test.js?v=continuation1"></script>','<script>const tracks='+audio+';</script><script>'+js+'</script>')
Path('scratch/ab').mkdir(exist_ok=True,parents=True)
Path('scratch/ab/Sona-AB.html').write_text(html)
