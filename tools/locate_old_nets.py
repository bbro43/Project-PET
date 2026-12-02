#!/usr/bin/env python3
"""Locate each Internet area's tables in BN5 / BN4 (no public disassembly; run with -I).

usage: python3 -I tools/locate_old_nets.py <ROM> <initMapTilesState address>
BN5 TP 0x8030ED0 / BN4 RS 0x8026144 (found by the shape of BN6's initMapTilesState_803037c).

The area loaders (<Area>_EnterMapGroup in BN6's naming) are the callers of initMapTilesState. Their pointers sit in a
jump table indexed by map group (BN6's EnterMap_InternetMapGroupJumptable), followed by the LoadGFXAnims table. From each
loader: the first literal is the warp table; the first call to a nearby function is the area's LoadBGAnim, whose first two literals are the
BG scroll-callback table and the BGAnimData table; the LoadGFXAnims function's literal is the GFX animation table.
Prints the registry fragment (overworld.sources.<id>.areas). Only addresses are printed; values are read from the ROM."""
import json, struct, sys
sys.path.insert(0, __file__.rsplit('/', 1)[0] + '/re')
from thumb import dis

def main(path, init):
    rom = open(path, 'rb').read(); init = int(init, 16)
    u32 = lambda o: struct.unpack_from('<I', rom, o)[0]
    def walk(f, maxn=40):  # (literals, call targets) of a function
        lits, calls, o = [], [], f - 0x8000000
        for _ in range(maxn):
            t, n, lit, tgt = dis(rom, o)
            if lit is not None: lits.append(lit)
            if tgt is not None and 'bl' in t.split()[0]: calls.append(tgt)
            if t.startswith('pop') and 'pc' in t: break
            o += n
        return lits, calls
    # callers of initMapTilesState
    callers = []
    for o in range(0, 0x200000, 2):
        h1, h2 = struct.unpack_from('<HH', rom, o)
        if h1 >> 11 == 0x1E and h2 >> 11 == 0x1F:
            off = ((h1 & 0x7FF) << 12) | ((h2 & 0x7FF) << 1)
            if off & 0x400000: off -= 0x800000
            if 0x8000000 + o + 4 + off == init: callers.append(0x8000000 + o)
    # each caller's function start: back up to the nearest push {.., lr}
    starts = {}
    for c in callers:
        o = c - 0x8000000
        for back in range(2, 0x80, 2):
            h = struct.unpack_from('<H', rom, o - back)[0]
            if h & 0xFF00 == 0xB500: starts[c] = 0x8000000 + o - back; break
    funcs = set(starts.values())
    # the Internet loader table: a run of words that are loader functions or one repeated nullsub (unused groups)
    best = None
    for o in range(0, len(rom) - 4, 4):
        if (u32(o) & ~1) not in funcs: continue
        if o >= 4 and ((u32(o - 4) & ~1) in funcs): continue  # only run starts
        run, null = 0, None
        while True:
            v = u32(o + 4 * run)
            if (v & ~1) in funcs: run += 1; continue
            if v >> 24 == 8 and (null is None or v == null) and (u32(o + 4 * run + 4) & ~1) in funcs | {null & ~1 if null else -1, v & ~1}:
                null = v; run += 1; continue
            break
        if run >= 10 and (not best or run > best[1]): best = (o, run, null)
    t0, n, null = best
    print('# Internet loader table', hex(0x8000000 + t0), n, 'groups', file=sys.stderr)
    gfxT = t0 + 4 * n  # the LoadGFXAnims table follows
    out = {}
    for i in range(n):
        f = u32(t0 + 4 * i)
        if f == null: continue
        g = 0x80 + i
        lits, calls = walk(f & ~1)
        rec = {'warps': format(lits[0] & 0x1FFFFFF, 'X')}
        local = [c for c in calls if abs(c - (f & ~1)) < 0x4000]  # the area's own LoadBGAnim: its first nearby call
        if local:
            bl, _ = walk(local[0])
            ptrs = [l for l in bl if l >> 24 == 8]
            if len(ptrs) >= 2: rec['scrollTable'], rec['bgAnim'] = format(ptrs[0] & 0x1FFFFFF, 'X'), format(ptrs[1] & 0x1FFFFFF, 'X')
        gf = u32(gfxT + 4 * i)
        if gf != null and gf >> 24 == 8:
            gl, _ = walk(gf & ~1, 12)
            gp = [l for l in gl if l >> 24 == 8]
            if gp: rec['gfx'] = format(gp[0] & 0x1FFFFFF, 'X')
        out[format(g, 'x')] = rec
    print(json.dumps(out, indent=1))

if __name__ == '__main__':
    main(*sys.argv[1:3])
