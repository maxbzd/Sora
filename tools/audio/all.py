from measure import *
library=json.loads((root/'library.js').read_text().split('=',1)[1].strip().rstrip(';'))
for i,g in enumerate(library):
 for t in g['takes']:
  print(i,t['file'],*measure(root/'audio'/t['file']),flush=True)
