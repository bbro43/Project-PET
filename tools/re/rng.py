# Linear disassembly of an address range with literal pools shown as words: python3 rng.py GAME START END
import sys, struct
sys.path.insert(0, '/home/claude/tools')
from thumb import dis
ROMS = {'bn5tp': 'Megaman Battle Network 5 - Team Protoman (U).gba', 'bn5tc': 'Megaman Battle Network 5 - Team Colonel (U).gba',
        'bn4rs': 'Megaman Battle Network 4 - Red Sun (U).gba', 'bn4bm': 'Megaman Battle Network 4 - Blue Moon (U).gba',
        'bn6f': 'Megaman Battle Network 6 - Cybeast Falzar (U).gba'}
g = sys.argv[1]; rom = open('/home/claude/roms/' + ROMS[g], 'rb').read()
names = {}
for f in ('/home/claude/tools/%s.syms' % g, '/home/claude/tools/notes_%s.syms' % g):
    try:
        for l in open(f):
            p = l.split()
            if len(p) >= 2:
                if f.endswith('notes_%s.syms' % g): names[int(p[0], 16)] = p[1]
                else: names[int(p[1], 16)] = p[0]
    except FileNotFoundError: pass
a, end = int(sys.argv[2], 16), int(sys.argv[3], 16)
pool = set(); off = a - 0x8000000
while off + 0x8000000 < end:
    pc = off + 0x8000000
    if pc in pool:
        v = struct.unpack_from('<I', rom, off)[0]
        print('%08x: .word %08x %s' % (pc, v, names.get(v & ~1, ''))); off += 4; continue
    t, n, lit, tgt = dis(rom, off)
    if tgt is not None and tgt in names: t = t.split(' 0x')[0] + ' ' + names[tgt]
    if lit is not None:
        pool.add(int(t.split('@0x')[1].split()[0], 16)); t = t.split('  @')[0]
        nm = names.get(lit & ~1)
        if nm: t += ' (%s)' % nm
    h = struct.unpack_from('<H', rom, off)[0]
    if h >> 8 == 0xB5: print()
    print('%08x: %s' % (pc, t)); off += n
