# Name BN5 / BN4 functions by matching BN6 functions (bn6f disassembly labels) on code shape: bl targets and
# pc-relative literal offsets are masked, everything else must match. Writes <game>.syms (name addr bn6addr).
# Usage: python3 sigmatch.py ROM out.syms
import re, glob, struct, sys, collections
REF = '/home/claude/untrusted/ref/bn6f'
B6 = open(sys.argv[3], 'rb').read() if len(sys.argv) > 4 else open('/home/claude/roms/Megaman Battle Network 6 - Cybeast Falzar (U).gba', 'rb').read()
syms = {}
for l in open('/home/claude/tools/bn6f.syms'):
    n, a, f = l.split(); syms[n] = int(a, 16)
# function starts: names after thumb_func_start / thumb_local_start
starts = []
for f in glob.glob(REF + '/asm/*.s'):
    prev = None
    for raw in open(f, errors='ignore'):
        st = raw.split('//')[0].strip()
        if st.startswith('thumb_func_start') or st.startswith('thumb_local_start'):
            prev = 'start'; continue
        if prev == 'start':
            m = re.match(r'^(\w+):', st)
            if m:
                n = m.group(1); a = syms.get(n)
                am = re.search(r'_(8[0-9A-Fa-f]{6})$', n)
                if am: a = int(am.group(1), 16)
                if a: starts.append((a, n))
            prev = None
starts = sorted(set(starts))
if len(sys.argv) > 4:  # reference = another game: its syms file (name addr ...) gives the named functions
    starts = sorted({(int(l.split()[1], 16), l.split()[0]) for l in open(sys.argv[4])})
def norm(rom, off, n):
    out = []; i = 0
    while len(out) < n and off + 2 <= len(rom):
        h = struct.unpack_from('<H', rom, off)[0]
        if h >> 11 == 0x1E: out.append(0xF000); off += 4; continue   # bl (both halves)
        if h >> 11 == 9: out.append(h & 0xFF00); off += 2; continue    # ldr rX, [pc, #imm]
        out.append(h); off += 2
    return tuple(out)
rom = open(sys.argv[1], 'rb').read()
W = 10
index = collections.defaultdict(list)
off = 0x200
end = min(len(rom), 0x1C0000)
# index every even offset of the code area by its first W normalized halfwords
while off < end:
    index[norm(rom, off, W)].append(off); off += 2
named = {}; amb = 0
ends = [a for a, _ in starts[1:]] + [0x9000000]
for (a, n), nxt in zip(starts, ends):
    o = a - 0x8000000
    if o >= 0x1C0000: continue
    size = min((nxt - a) // 2, 48)
    if size < 6: continue
    sig = norm(B6, o, min(W, size))
    if len(sig) < W: continue
    cands = index.get(sig, [])
    full = norm(B6, o, size)
    cands = [c for c in cands if norm(rom, c, size) == full]
    if len(cands) == 1: named[n] = (cands[0] + 0x8000000, a)
    elif cands: amb += 1
with open(sys.argv[2], 'w') as out:
    for n, (x, a) in sorted(named.items(), key=lambda z: z[1][0]): out.write('%s %x %x\n' % (n, x, a))
print('functions', len(starts), 'named', len(named), 'ambiguous', amb)

# Pass 2: propagate through calls. Walk each matched pair in step; where both do `bl`, the targets correspond; where both
# load a literal that is a code pointer (|1), those correspond too. Repeat until nothing new.
byaddr6 = {a: n for a, n in starts}
rev5 = {x: n for n, (x, a) in named.items()}
def walk(r6, o6, r5, o5, limit=400):
    pairs = []
    for _ in range(limit):
        if o6 + 4 > len(r6) or o5 + 4 > len(r5): break
        h6 = struct.unpack_from('<H', r6, o6)[0]; h5 = struct.unpack_from('<H', r5, o5)[0]
        bl6 = h6 >> 11 == 0x1E; bl5 = h5 >> 11 == 0x1E
        if bl6 != bl5: break
        if bl6:
            g6 = struct.unpack_from('<H', r6, o6 + 2)[0]; g5 = struct.unpack_from('<H', r5, o5 + 2)[0]
            def tgt(o, h, g):
                v = ((h & 0x7FF) << 12) | ((g & 0x7FF) << 1)
                if v & 0x400000: v -= 0x800000
                return 0x8000000 + o + 4 + v
            pairs.append((tgt(o6, h6, g6), tgt(o5, h5, g5))); o6 += 4; o5 += 4; continue
        l6 = h6 >> 11 == 9; l5 = h5 >> 11 == 9
        if l6 != l5: break
        if l6:
            if (h6 & 0xFF00) != (h5 & 0xFF00): break
            a6 = ((0x8000000 + o6 + 4) & ~3) + (h6 & 0xFF) * 4; a5 = ((0x8000000 + o5 + 4) & ~3) + (h5 & 0xFF) * 4
            v6 = struct.unpack_from('<I', r6, a6 - 0x8000000)[0]; v5 = struct.unpack_from('<I', r5, a5 - 0x8000000)[0]
            if v6 & 1 and 0x8000000 <= v6 < 0x8800000 and v5 & 1 and 0x8000000 <= v5 < 0x8800000: pairs.append((v6 - 1, v5 - 1))
            o6 += 2; o5 += 2; continue
        if (h6 ^ h5) & 0xF800: break  # same instruction format; immediates may differ
        if h6 == 0x4770 or (h6 >> 8 == 0xBD): break  # bx lr / pop {..pc}
        o6 += 2; o5 += 2
    return pairs
changed = True; rounds = 0
while changed and rounds < 20:
    changed = False; rounds += 1
    for n, (x5, a6) in list(named.items()):
        for t6, t5 in walk(B6, a6 - 0x8000000, rom, x5 - 0x8000000):
            n6 = byaddr6.get(t6)
            if n6 and n6 not in named and t5 not in rev5:
                named[n6] = (t5, t6); rev5[t5] = n6; changed = True
with open(sys.argv[2], 'w') as out:
    for n, (x, a) in sorted(named.items(), key=lambda z: z[1][0]): out.write('%s %x %x\n' % (n, x, a))
print('after propagation', len(named), 'rounds', rounds)
