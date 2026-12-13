# Registry entries for BN4.5 (Rockman EXE 4.5, ROBR4J) partner Navi battle sprites: sprite category 8 (table 0x802B3F4,
# reached through the category table 0x802B374 at byte offset 8), ids from the Navi-index table 0x80196BC ([category, id]).
# Usage: python3 -I tools/re/bn45navis.py ROM  → JSON for data/registry.json sprites.
import struct,sys,hashlib,json
F=open(sys.argv[1],'rb').read(); u=lambda o: struct.unpack_from('<I',F,o)[0]
CATS=0x2B374
def starts():
    s=set()
    for cat in range(0,0x28,4):
        t=u(CATS+cat)-0x8000000
        for i in range(200):
            raw=u(t+4*i); a=(raw&0x7fffffff)-0x8000000
            if not 0<a<len(F): break
            s.add(a)
    return sorted(s)
st=starts(); t8=u(CATS+8)-0x8000000
NAVIS={'roll':1,'gutsman':2,'windman':3,'fireman':5,'thunderman':6,'metalman':9,'junkman':10,'woodman':12,'starman':26,'iceman':30,'plantman':32,'bass':33}
out={}
for k,i in NAVIS.items():
    raw=u(t8+4*i); a=(raw&0x7fffffff)-0x8000000; assert not raw>>31
    n=min(x for x in st if x>a)-a
    out['bn45'+k]={'offset':'%X'%a,'compression':'none','bytes':n,'sha256':hashlib.sha256(F[a:a+n]).hexdigest(),'confidence':'rom-verified','seqs':u(a+4)//4}
print(json.dumps(out,indent=1))
# Chip arms (sprite category 0xC, list from the category table at byte offset 0xC): one animation per partner (23),
# BN4's arm attachments (14 animations, one per Soul) with the partner index as the animation — stat 0x23 in BN4.5.
t12=u(CATS+0xC)-0x8000000
for k,i in {'bn45armsword':0,'bn45armcannon':1,'bn45armbomb':2,'bn45armflash':6,'bn45armvulcan':0x18}.items():
    raw=u(t12+4*i); a=(raw&0x7fffffff)-0x8000000; assert not raw>>31
    n=min(x for x in st if x>a)-a
    out[k]={'offset':'%X'%a,'compression':'none','bytes':n,'sha256':hashlib.sha256(F[a:a+n]).hexdigest(),'confidence':'rom-verified','seqs':u(a+4)//4}
print(json.dumps({k:v for k,v in out.items() if k.startswith('bn45arm')},indent=1))
