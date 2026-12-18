from pathlib import Path
import csv,json,zipfile,base64
root=Path(__file__).resolve().parents[1]/'web/studio'
read=lambda name:(root/name).read_text()
library=json.loads(read('library.js').split('=',1)[1].strip().rstrip(';'))
files=[t['file'] for g in library for t in g['takes']]
assert len(files)==len(set(files))==149 and sorted(files)==sorted(x.name for x in (root/'audio').glob('*.mp3'))
print('total',sum(t['seconds'] for g in library for t in g['takes']))
code=read('studio.js').replace("ctx.audioWorklet.addModule('sound.js')","ctx.audioWorklet.addModule(URL.createObjectURL(new Blob(["+json.dumps(read('sound.js'))+"],{type:'text/javascript'})))")
code=code.replace("""  const r=await fetch('audio/'+t.file)
  if(!r.ok)throw Error('Нет записи')
  const b=await ctx.decodeAudioData(await r.arrayBuffer())""","""  const raw=atob(document.getElementById('track-'+t.file).textContent)
  const data=new Uint8Array(raw.length)
  for(let i=0;i<data.length;i++)data[i]=raw.charCodeAt(i)
  const b=await ctx.decodeAudioData(data.buffer)""")
code="window.focusCode="+json.dumps(read('focus.js'))+";window.focusAudio='"+base64.b64encode((root/'reference.mp3').read_bytes()).decode()+"';\n"+code
html=read('index.html').replace('studio.js?v=35','studio.js').replace('<link rel="stylesheet" href="studio.css">','<style>'+read('studio.css')+'</style>')
for name,v in [('library.js',read('library.js')),('long/bank.js',read('long/bank.js')),('long/errors.js',read('long/errors.js')),('long/joins.js',read('long/joins.js')),('long/extended.js',read('long/extended.js')),('deep.js',read('deep.js')),('scenes.js',read('scenes.js')),('studio.js',code),('art.js',read('art.js'))]:
 html=html.replace('<script src="'+name+'"></script>','<script>\n'+v+'\n</script>')
with open('Sona-Studio.html','wb') as out:
 first,last=html.split('<script>',1);out.write(first.encode())
 for f in sorted((root/'long').glob('*.opus')):out.write(('<script type="audio/ogg" id="long-'+f.name+'">').encode()+base64.b64encode(f.read_bytes())+b'</script>\n')
 for f in files:out.write(('<script type="audio/mpeg" id="track-'+f+'">').encode()+base64.b64encode((root/'audio'/f).read_bytes())+b'</script>\n')
 out.write(('<script>'+last).encode())
with zipfile.ZipFile('Sona-Studio.zip','w',zipfile.ZIP_DEFLATED,compresslevel=3) as z:
 for file in root.rglob('*'):
  if file.is_file():z.write(file,'Sona/'+str(file.relative_to(root)))
with zipfile.ZipFile('Sona-Studio.zip') as z:assert z.testzip() is None
