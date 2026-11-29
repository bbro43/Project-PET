# Disassemble a BN4/BN5/BN6 function with names: python3 d.py GAME ADDR|NAME [max]   (GAME: bn5tp bn5tc bn4rs bn4bm bn6f)
import sys, struct
sys.path.insert(0, '/home/claude/tools')
from thumb import dis
ROMS = {'bn5tp': 'Megaman Battle Network 5 - Team Protoman (U).gba', 'bn5tc': 'Megaman Battle Network 5 - Team Colonel (U).gba',
        'bn4rs': 'Megaman Battle Network 4 - Red Sun (U).gba', 'bn4bm': 'Megaman Battle Network 4 - Blue Moon (U).gba',
        'bn6f': 'Megaman Battle Network 6 - Cybeast Falzar (U).gba'}
g = sys.argv[1]; rom = open('/home/claude/roms/' + ROMS[g], 'rb').read()
names = {}; addrs = {}
try:
    for l in open('/home/claude/tools/%s.syms' % g):
        p = l.split(); names[int(p[1], 16)] = p[0]; addrs[p[0]] = int(p[1], 16)
except FileNotFoundError: pass
import re
m = re.search(r'_(8[0-9A-Fa-f]{6})$', sys.argv[2])
a = addrs.get(sys.argv[2]) or (int(m.group(1), 16) if m else int(sys.argv[2], 0))
mx = int(sys.argv[3]) if len(sys.argv) > 3 else 120
off = a - 0x8000000; pool = set(); out = []; far = 0
for _ in range(mx):
    t, n, lit, tgt = dis(rom, off)
    pc = off + 0x8000000
    if pc in pool: break
    lab = names.get(pc)
    h = struct.unpack_from('<H', rom, off)[0]
    if tgt is not None and n == 2 and tgt > pc: far = max(far, tgt)
    if tgt is not None and tgt in names: t = t.split(' 0x')[0] + ' ' + names[tgt]
    if lit is not None:
        pool.add(int(t.split('@0x')[1].split()[0], 16))
        nm = names.get(lit & ~1)
        if nm: t += ' (' + nm + ')'
    out.append(('%s:\n' % lab if lab and pc != a else '') + '  %08x: %s' % (pc, t))
    off += n
    if (h >> 8 == 0xBD or h == 0x4770 or h == 0x46F7) and off + 0x8000000 > far: break
print('%s %s' % (names.get(a, ''), hex(a)))
print('\n'.join(out))
