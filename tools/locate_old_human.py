#!/usr/bin/env python3
"""Locate BN1-5's real-world (human) map tables for Story Mode (run with -I).

usage: python3 -I tools/locate_old_human.py <ROM> <bn1|bn2|bn3b|bn3w|bn4rs|bn4bm|bn5tp|bn5tc>

BN4 / BN5: the real-world descriptor and coordinate tables sit just before the Internet ones (6 groups, 0x18 bytes: checked
by decoding ACDC Town, 1056x576, the same size as BN6's), BN5's maps are 256-colour like BN4's and BN6's, and songs come from
the same per-chapter lists as the net (registry music).

BN1-3 load real-world maps with the same routine as their nets (initMapTilesState; documentation/audit/
2026-12-14-bn123-net-engine.md gives its address and the real-world descriptor / coordinate tables). The area loaders that
call it sit in two jump tables: the real world's (groups 0, 1, ...) and the Internet's (0x80, ...). This finds the
real-world one (the run of loaders that isn't the Internet table already in the registry) and reads each loader's first
literal, its warp table. The map-music routine (BN3 0x80006CE) reads one song list per group from two adjacent literals:
the real world's, then the Internet's (registry musicByGroup), so the real world's is the literal just before it.
Prints the registry fragment overworld.sources.<id>.human. Only addresses are printed; values are read from the ROM."""
import json, struct, sys
sys.path.insert(0, __file__.rsplit('/', 1)[0] + '/re')
from thumb import dis

# initMapTilesState and the real-world descriptor / coordinate tables (audit 2026-12-14; BN3 White = Blue + 0x18)
GAMES = {'bn1': (0x8010EAC, '12BF4', '13308'), 'bn2': (0x801CF0C, '1F1D0', '2063C'),
         'bn3b': (0x8022C10, '2505C', '261D4'), 'bn3w': (0x8022C28, '25074', '261EC'),
         'bn4rs': (0x8026144, None, None), 'bn4bm': (0x8026148, None, None), 'bn5tp': (0x8030ED0, None, None), 'bn5tc': (0x8030ED4, None, None)}

def main(path, gid):
    rom = open(path, 'rb').read(); init, bg, co = GAMES[gid]
    reg = json.load(open(__file__.rsplit('/', 2)[0] + '/data/registry.json'))['overworld']['sources'][gid]
    old = reg.get('layout') == 'old'
    if bg is None: bg, co = format(int(reg['mapBG'], 16) - 0x18, 'X'), format(int(reg['coords'], 16) - 0x18, 'X')
    u32 = lambda o: struct.unpack_from('<I', rom, o)[0]
    def first_literal(f):
        o = f - 0x8000000
        for _ in range(60):
            t, n, lit, tgt = dis(rom, o)
            if lit is not None: return lit
            if t.startswith('pop') and 'pc' in t: return None
            o += n
    callers = []
    for o in range(0, min(len(rom), 0x400000), 2):
        h1, h2 = struct.unpack_from('<HH', rom, o)
        if h1 >> 11 == 0x1E and h2 >> 11 == 0x1F:
            off = ((h1 & 0x7FF) << 12) | ((h2 & 0x7FF) << 1)
            if off & 0x400000: off -= 0x800000
            if 0x8000000 + o + 4 + off == init: callers.append(o)
    funcs = set()
    for c in callers:
        for back in range(2, 0x100, 2):
            if struct.unpack_from('<H', rom, c - back)[0] & 0xFF00 == 0xB500: funcs.add(0x8000000 + c - back); break
    net_warps = {int(a['warps'], 16) for a in reg['areas'].values() if 'warps' in a}
    tables = []
    o = 0
    while o < len(rom) - 4:
        if (u32(o) & ~1) in funcs:
            run, null = 0, None
            while True:
                v = u32(o + 4 * run)
                if (v & ~1) in funcs: run += 1; continue
                if v >> 24 == 8 and (null is None or v == null) and run > 0: null = v; run += 1; continue
                break
            if run >= 3: tables.append((o, run, null))
            o += 4 * max(run, 1)
        else: o += 4
    real = None
    for t, n, null in tables:
        lits = [first_literal(u32(t + 4 * i) & ~1) if u32(t + 4 * i) != null else None for i in range(n)]
        if not any(l is not None and (l & 0x1FFFFFF) in net_warps for l in lits): real = (t, n, lits)
    t, n, lits = real
    print(f'# real-world loader table {hex(0x8000000 + t)}: {n} groups', file=sys.stderr)
    out = {'mapBG': bg, 'coords': co, 'groupBase': 0, 'areas': {}}
    if old: out['oldGround'] = True
    if gid.startswith('bn5'): out['bpp8'] = True
    for i, l in enumerate(lits):
        if l is not None and l >> 24 == 8: out['areas'][format(i, 'x')] = {'warps': format(l & 0x1FFFFFF, 'X')}
    net_music = 0x8000000 + int(reg['musicByGroup'], 16) if 'musicByGroup' in reg else None
    for o in range(4, 0x2000 if net_music else 0, 4):
        if u32(o) == net_music and u32(o - 4) >> 24 == 8: out['musicByGroup'] = format(u32(o - 4) & 0x1FFFFFF, 'X'); out['musicGroupBase'] = 0; break
    print(json.dumps(out))

if __name__ == '__main__':
    main(*sys.argv[1:3])
