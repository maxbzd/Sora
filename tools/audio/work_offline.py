"""Package a private trial for local playback without a network or server."""
from pathlib import Path
from zipfile import ZipFile

web = Path('web')
with ZipFile('scratch/Sona-Focus-4.zip','w') as out:
    for name in ['index.html','trial.js','trial.css']+[f'{i}.mp3' for i in range(4)]:
        f = web/'trial'/name
        if f.suffix=='.mp3':
            assert f.stat().st_size==43201196
        out.write(f, 'Sona-Focus/trial/'+name)
    for name in ['Manrope.woff2','Manrope-OFL.txt']:
        out.write(web/'studio'/name,'Sona-Focus/studio/'+name)
