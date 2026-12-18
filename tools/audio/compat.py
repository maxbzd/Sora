from pathlib import Path
import subprocess as sp
root=Path('web/studio')
for f in sorted((root/'long').glob('*.opus')):
 out=root/'compat'/(f.stem+'.mp3')
 sp.run(['ffmpeg','-y','-v','error','-i',f,'-ac','2','-ar','48000','-c:a','libmp3lame','-b:a','256k',out],check=True)
 print(f.name,flush=True)
