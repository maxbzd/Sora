from measure import *
import numpy as np
bank=json.loads((root/'long/bank.js').read_text().split('=')[1])
ext=json.loads((root/'long/extended.js').read_text().split('=')[1])
print('intro',measure(root/'reference.mp3',6.45,185.57),flush=True)
for f in sorted(glob.glob('Focus-hour/raw/*.webm'))[:6]:print(f,measure(f,0,180),flush=True)
for t in bank+sum(ext.values(),[]):
 print(t['file'],measure(root/'long'/t['file'],t.get('phase',.15),56 if 'phase'in t else 80),flush=True)
