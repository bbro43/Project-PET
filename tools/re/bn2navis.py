# Registry entries for BN2 (US, AE2E) boss Navi battle sprites: sprite category 2 of the category table 0x801E9D8
# (9 categories, 4-byte pointers, bit 31 = LZ77; loader 0x8002134: r1 = category × 4, r2 = index). BN2 uses the BN3–6
# sprite block format. Names from the boss objects (t1 table 0x8002CBC) matched to the enemy table.
# Usage: python3 -I tools/re/bn2navis.py BN2_ROM  → JSON for data/registry.json sprites.
import struct,sys,hashlib,json,os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
from lz77 import lz77
NAMES=['airman','quickman','cutman','shadowman','knightman','magnetman','freezeman','gospel','snakeman','heatman','toadman','thunderman','gutsman','protoman','gateman','planetman','napalmman','pharaohman','bass']
KEEP={'airman','quickman','cutman','freezeman','gospel','snakeman','gateman','planetman','pharaohman'}
F=open(sys.argv[1],'rb').read(); u=lambda o: struct.unpack_from('<I',F,o)[0]
CAT=0x1E9D8; starts=set()
for c in range(9):
    t=u(CAT+4*c)-0x8000000
    for i in range(200):
        raw=u(t+4*i); a=(raw&0x7fffffff)-0x8000000
        if not 0<a<len(F) or raw>>24 not in (0x08,0x88): break
        starts.add(a)
t2=u(CAT+8)-0x8000000; out={}
for i,k in enumerate(NAMES):
    if k not in KEEP: continue
    raw=u(t2+4*i); a=(raw&0x7fffffff)-0x8000000; lz=raw>>31
    data=lz77(F,a) if lz else F[a:min(x for x in starts if x>a)]
    out['bn2'+k]={'label':'%s (BN2 boss Navi battle sprite, category 2 / %d: list 0x801EAA4)'%(k,i),'sources':{'bn2':{'offset':'%X'%a,'compression':'lz77' if lz else 'none','bytes':len(data),'sha256':hashlib.sha256(bytes(data)).hexdigest(),'confidence':'rom-verified'}},'sequences':{'idle':{'seq':0,'confidence':'candidate'}}}
print(json.dumps(out,indent=1))
