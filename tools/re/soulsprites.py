# Registry entries for the BN5 / BN4 soul sprites (category 0, index = TF) from each version's sprite list.
import struct,sys,hashlib,json
sys.path.insert(0,'/home/claude/tools')
from lz import lz77
ROMS={'bn5tp':('Megaman Battle Network 5 - Team Protoman (U).gba',0x8032728),'bn5tc':('Megaman Battle Network 5 - Team Colonel (U).gba',None),
      'bn4rs':('Megaman Battle Network 4 - Red Sun (U).gba',0x802793c),'bn4bm':('Megaman Battle Network 4 - Blue Moon (U).gba',0x8027940)}
def listptr(F):
    pat=bytes.fromhex('a4589b00e0580028'); i=F.find(pat)
    h=struct.unpack_from('<H',F,i-2)[0]; a=((0x8000000+i-2+4)&~3)+(h&0xff)*4
    return struct.unpack_from('<I',F,a-0x8000000)[0]
def starts(F,lst):
    u=lambda o: struct.unpack_from('<I',F,o)[0]; s=set()
    for cat in range(0,0x40,4):
        t=u(lst+cat)
        if not 0x8000000<=t<0xA000000: break
        t-=0x8000000
        for i in range(500):
            raw=u(t+4*i); a=(raw&0x7fffffff)-0x8000000
            if not 0<a<len(F): break
            s.add(a)
    return sorted(s)
out={}
for gid,(fn,_) in ROMS.items():
    F=open('/home/claude/roms/'+fn,'rb').read(); u=lambda o: struct.unpack_from('<I',F,o)[0]
    lst=listptr(F)-0x8000000; st=starts(F,lst); t=u(lst)-0x8000000
    for idx in range(0,13):
        raw=u(t+4*idx); a=(raw&0x7fffffff)-0x8000000
        if raw>>31: d=bytes(lz77(F,a)); e={'offset':'%X'%a,'compression':'lz77','bytes':len(d),'sha256':hashlib.sha256(d).hexdigest()}; blk=d; b0=4
        else:
            n=min(x for x in st if x>a)-a; e={'offset':'%X'%a,'compression':'none','bytes':n,'sha256':hashlib.sha256(F[a:a+n]).hexdigest()}; blk=F; b0=a
        e['confidence']='rom-verified'; e['seqs']=struct.unpack_from('<I',blk,b0+4)[0]//4
        out.setdefault(gid[:3]+'_%d'%idx,{})[gid]=e
print(json.dumps(out))
