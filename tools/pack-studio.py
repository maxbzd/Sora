from pathlib import Path
import json,zipfile,base64,re
root=Path(__file__).resolve().parents[1]/'web/studio'
read=lambda name:(root/name).read_text()
library=json.loads(read('library.js').split('=',1)[1].strip().rstrip(';'))
files=[t['file'] for g in library for t in g['takes']]
assert len(files)==len(set(files))==149 and sorted(files)==sorted(x.name for x in (root/'audio').glob('*.mp3'))
print('total',sum(t['seconds'] for g in library for t in g['takes']))
code=read('studio.js')
code=code.replace("""  const r=await fetch('audio/'+t.file)
  if(!r.ok)throw Error('Нет записи')
  const b=await ctx.decodeAudioData(await r.arrayBuffer())""","""  const raw=atob(document.getElementById('track-'+t.file).textContent)
  const data=new Uint8Array(raw.length)
  for(let i=0;i<data.length;i++)data[i]=raw.charCodeAt(i)
  const b=await ctx.decodeAudioData(data.buffer)""")
code="window.focusAudio='"+base64.b64encode((root/'reference.mp3').read_bytes()).decode()+"';\n"+code
# Use the same HTML and script order as the public player. Resolve URLs
# against its ../studio/ base before removing that base for local playback.
html=read('../design/index.html').replace('<base href="../studio/">','')
icon='data:image/svg+xml;base64,'+base64.b64encode((root/'../design/sona.svg').read_bytes()).decode()
html=html.replace('../design/sona.svg',icon)
def inline_css(match):
 css=read(match.group(1))
 font='data:font/woff2;base64,'+base64.b64encode((root/'Manrope.woff2').read_bytes()).decode()
 return '<style>'+css.replace('../studio/Manrope.woff2',font)+'</style>'
def inline_script(match):
 name=match.group(1)
 if name=='long/data/catalog.js':
  name='long/extended.js'
 if name=='deep.js':
  tables=['bank','openings','errors','matches','branches']
  def value(key):
   return read('long/'+key+'.js').split('=',1)[1].strip().rstrip(';')
  data=','.join(value(key) for key in tables)
  init=f"""
;[deepBank,focusOpenings,joinErrors,focusMatches,focusBranches]=[{data}]
Object.assign(joins,{value('joins')})
loadedTables.add("focus")
loadedTables.add("legacy")
"""
  return '<script>\n'+read(name)+init+'</script>'
 return '<script>\n'+(code if name=='studio.js' else read(name))+'\n</script>'
html=re.sub(r'<link rel="stylesheet" href="([^"?]+)(?:\?[^"]*)?">',inline_css,html)
html=re.sub(r'<script src="([^"?]+)(?:\?[^"]*)?"></script>',inline_script,html)
assert '<script src=' not in html and 'rel="stylesheet"' not in html and '<base ' not in html
assert "fetch('audio/'+t.file)" not in html
with open('Sona-Studio.html','wb') as out:
 first,last=html.split('<script>',1);out.write(first.encode())
 for f in sorted((root/'long').glob('*.opus')):out.write(('<script type="audio/ogg" id="long-'+f.name+'">').encode()+base64.b64encode(f.read_bytes())+b'</script>\n')
 for f in files:out.write(('<script type="audio/mpeg" id="track-'+f+'">').encode()+base64.b64encode((root/'audio'/f).read_bytes())+b'</script>\n')
 out.write(('<script>'+last).encode())
with zipfile.ZipFile('Sona-Studio.zip','w',zipfile.ZIP_DEFLATED,compresslevel=3) as z:
 web=root.parent
 for file in [web/'index.html',web/'classic.html',*root.rglob('*'),*(web/'design').rglob('*')]:
  if file.is_file() and 'scenario-bank' not in file.parts:z.write(file,'Sona/'+str(file.relative_to(web)))
with zipfile.ZipFile('Sona-Studio.zip') as z:assert z.testzip() is None
