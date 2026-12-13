# Registry entries for BN3 (Blue A3XE / White A6BE) boss Navi battle sprites: sprite category 2 of the category table
# (Blue 0x8024764, White 0x802477C; 9 categories, 4-byte pointers, bit 31 = LZ77), 19 entries. BN3 uses the BN4–6 sprite block
# format (src/rom/sprite.mjs decodes it unchanged). Names are visual identifications (owner check pending).
# Usage: python3 -I tools/re/bn3navis.py BLUE_ROM WHITE_ROM  → JSON for data/registry.json sprites.
import struct,sys,hashlib,json,os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
from lz77 import lz77
NAMES=['flashman','beastman','bubbleman','desertman','plantman','flameman','drillman','alpha','gutsman','protoman','metalman','punk','kingman','mistman','bowlman','darkman','japanman','serenade','bass']
CATS={'bn3b':0x24764,'bn3w':0x2477C}
out={}
for g,path in zip(['bn3b','bn3w'],sys.argv[1:3]):
    F=open(path,'rb').read(); u=lambda o: struct.unpack_from('<I',F,o)[0]
    starts=set()
    for c in range(9):
        t=u(CATS[g]+4*c)-0x8000000
        for i in range(120):
            raw=u(t+4*i); a=(raw&0x7fffffff)-0x8000000
            if not 0<a<len(F) or raw>>24 not in (0x08,0x88): break
            starts.add(a)
    starts=sorted(starts); t2=u(CATS[g]+8)-0x8000000
    for i,k in enumerate(NAMES):
        raw=u(t2+4*i); a=(raw&0x7fffffff)-0x8000000; lz=raw>>31
        if lz: data=lz77(F,a)
        else: n=min([x for x in starts if x>a]+[a+0x20000])-a; data=F[a:a+n]
        e=out.setdefault('bn3'+k,{'label':'%s (BN3 boss Navi battle sprite, category 2 / %d: table %s; visual identification)'%(k,i,'Blue 0x8024830 / White 0x8024848'),'sources':{},'sequences':{'idle':{'seq':0,'confidence':'candidate'}}})
        e['sources'][g]={'offset':'%X'%a,'compression':'lz77' if lz else 'none','bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'confidence':'rom-verified'}
print(json.dumps(out,indent=1))
