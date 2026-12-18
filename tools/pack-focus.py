import base64,json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
web=root/'web'/'focus'
html=(web/'index.html').read_text()
for name in ('../style.css','focus.css'):
    html=html.replace(f'<link rel="stylesheet" href="{name}">','<style>'+(web/name).read_text()+'</style>')
for name in ('../visual.js','player.js'):
    js=(web/name).read_text()
    if name=='player.js':
        js='window.focusCode='+json.dumps((web/'engine.js').read_text())+';\nwindow.focusAudio="'+base64.b64encode((web/'reference.mp3').read_bytes()).decode()+'";\n'+js
    html=html.replace(f'<script src="{name}"></script>','<script>'+js+'</script>')
html=html.replace('<a href="../" id="classic">Открыть синтезатор Sona ↗</a>','')
(root.parent/'Sona-Focus.html').write_text(html)
