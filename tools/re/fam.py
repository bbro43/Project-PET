# Dump an attack family (or any function) with its phase jump tables followed:
#   python3 fam.py GAME family 0x13        (BN5 / BN4 / BN6 AIAttackJumptable)
#   python3 fam.py GAME fn 0x80EBCDE       (a function and the tables it jumps through)
# Prints each function compactly (one line, ' | ' separated), with bl targets named from <game>.syms.
import sys, struct, re
sys.path.insert(0, '/home/claude/tools')
from thumb import dis
ROMS = {'bn5tp': 'Megaman Battle Network 5 - Team Protoman (U).gba', 'bn5tc': 'Megaman Battle Network 5 - Team Colonel (U).gba',
        'bn4rs': 'Megaman Battle Network 4 - Red Sun (U).gba', 'bn4bm': 'Megaman Battle Network 4 - Blue Moon (U).gba',
        'bn6f': 'Megaman Battle Network 6 - Cybeast Falzar (U).gba'}
JT = {'bn5tp': 0x80EB42C, 'bn6f': 0x80EAC60}
OBJ = {'bn5tp': {'t1': 0x8003958, 't3': 0x8003B80, 't4': 0x8003F60}, 'bn5tc': {'t1': 0x8003958, 't3': 0x8003B80, 't4': 0x8003F60},
       'bn4rs': {'t1': 0x8003A24, 't3': 0x8003C40, 't4': 0x8003F78}, 'bn4bm': {'t1': 0x8003A24, 't3': 0x8003C40, 't4': 0x8003F78},
       'bn6f': {'t1': 0x8003C9C, 't3': 0x8003EC4, 't4': 0x80042C8}}
g = sys.argv[1]; rom = open('/home/claude/roms/' + ROMS[g], 'rb').read()
names = {}
try:
    for l in open('/home/claude/tools/%s.syms' % g):
        p = l.split(); names[int(p[1], 16)] = p[0]
except FileNotFoundError: pass
for l in open('/home/claude/tools/notes_%s.syms' % g) if __import__('os').path.exists('/home/claude/tools/notes_%s.syms' % g) else []:
    p = l.split(None, 2)
    if len(p) >= 2: names[int(p[0], 16)] = p[1]
u32 = lambda a: struct.unpack_from('<I', rom, a - 0x8000000)[0]

def body(a, mx=300):
    off = a - 0x8000000; out = []; far = 0; tables = []; pool = set(); lastlit = None
    for _ in range(mx):
        pc = off + 0x8000000
        if pc in pool: break
        t, n, lit, tgt = dis(rom, off)
        h = struct.unpack_from('<H', rom, off)[0]
        if tgt is not None and n == 2 and tgt > pc: far = max(far, tgt)
        if tgt is not None and tgt in names: t = t.split(' 0x')[0] + ' ' + names[tgt]
        if lit is not None:
            pool.add(int(t.split('@0x')[1].split()[0], 16)); t = t.split('  @')[0]
            nm = names.get(lit & ~1)
            if nm: t += ' (%s)' % nm
            lastlit = lit
        if h >> 7 == 0x8E and lastlit and 0x8000000 <= lastlit < 0x8800000 and not lastlit & 1:  # bx after a table load
            tables.append(lastlit)
        lab = '' if pc == a else ('%x: ' % pc if pc in [x for x in []] else '')
        out.append(t)
        off += n
        if (h >> 8 == 0xBD or h == 0x4770 or h == 0x46F7) and off + 0x8000000 > far: break
    return out, tables

def show(a, depth=0, seen=None):
    seen = seen if seen is not None else set()
    if a in seen or depth > 3: return
    seen.add(a)
    out, tables = body(a)
    print('== %s%x%s' % ('  ' * depth, a, ' ' + names[a] if a in names else ''))
    print('   ' + ' | '.join(out))
    for tb in tables:
        p = u32(tb) if 0x8000000 <= u32(tb) < 0x8800000 and not u32(tb) & 1 else tb  # off_X -> off_Y -> functions
        fns = []
        for i in range(16):
            v = u32(p + 4 * i)
            if not (v & 1 and 0x8000000 <= v < 0x8800000): break
            fns.append(v - 1)
        print('   table %x: %s' % (p, ' '.join('%x' % f for f in fns)))
        for f in fns: show(f, depth + 1, seen)

if sys.argv[2] in ('t1', 't3', 't4'):
    n = int(sys.argv[3], 0); a = u32(OBJ[g][sys.argv[2]] + 4 * n) - 1
    print('%s %#x -> %x' % (sys.argv[2], n, a)); show(a)
elif sys.argv[2] == 'family':
    fam = int(sys.argv[3], 0); a = u32(JT[g] + 4 * (fam - 0x10)) - 1
    print('family %#x -> %x' % (fam, a)); show(a)
else:
    show(int(sys.argv[3], 0))
