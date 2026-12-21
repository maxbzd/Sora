"""Validate repeat detection with a shifted, scaled copy and unrelated audio."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools/vault'))
import numpy as np
from compare_takes import compare, regions, strongest

rng = np.random.default_rng(52)
x = rng.normal(size=80000*10)
y = np.r_[np.zeros(8*2140),x*.37]
a = x, list(regions([(0,100000)]))
b = y, list(regions([(0,50000),(50250,52140)]))
matches = list(compare(a,b))
assert len(matches)==10 and all(s>.999 and c<.1 for _,s,_,c in matches)
assert {d for _,_,d,_ in matches}=={2.14,2.39}
assert strongest(np.zeros(12000),b,0) is None
assert list(regions([(0,1699),(1750,1700),(3430,1700)]))==[(1799,3299,51),(3499,4999,31)]
assert strongest(y[394000:406000],b,49000)[0]<.1
assert all(s<.1 for _,s,_,_ in compare(a,(rng.normal(size=len(y)),b[1])))
print('Timing shifts, unrelated audio, quiet probes and packet boundaries passed')
