import glob,re,subprocess as sp,json
from pathlib import Path
root=Path('web/studio')
def measure(f,start=0,d=1500,gain=1):
 p=sp.run(['ffmpeg','-hide_banner','-nostats','-ss',str(start),'-i',str(f),'-t',str(d),'-vn','-af',f'volume={gain},ebur128=peak=sample:framelog=verbose','-f','null','-'],capture_output=True,text=True)
 assert p.returncode==0,p.stderr[-400:]
 return list(map(float,re.findall(r'(?:I:|LRA:|Peak:)\s+(-?[0-9.]+)',p.stderr.split('Summary:')[-1])))
if __name__=='__main__':
 for f in [root/'reference.mp3', 'examples/Sona-Focus-Matched.mp3']+sorted(glob.glob('Focus-hour/raw/*.webm')):
  print(f,measure(f),flush=True)
