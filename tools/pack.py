from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
web=root/'web'
html=(web/'classic.html').read_text().replace('<link rel="stylesheet" href="style.css">','<style>'+(web/'style.css').read_text()+'</style>')
for name in ('visual','player'):
    js=(web/(name+'.js')).read_text()
    if name=='player':
        js='window.sonaCode='+json.dumps((web/'sound.js').read_text())+';\n'+js
    html=html.replace(f'<script src="{name}.js"></script>','<script>'+js+'</script>')
(root.parent/'Sona.html').write_text(html)
