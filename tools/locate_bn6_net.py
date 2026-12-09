#!/usr/bin/env python3
"""Locate each BN6 Internet area's tables in both US ROMs (run with -I).

usage: python3 -I tools/locate_bn6_net.py <bn6f disassembly dir> <Falzar .gba> <Gregar .gba>

Reads the area loaders of the public dism-exe/bn6f disassembly (maps/<Area>/loader.s) only to learn which tables each
area uses: the warp table (<Area>_EnterMapGroup), the BG scroll-callback table and the BGAnimData table
(<Area>_LoadBGAnim) and the GFX animation table (<Area>_LoadGFXAnims). Their Falzar addresses come from the labels; the
same tables in Gregar are found by searching for the Falzar bytes with every ROM pointer masked out (the pointers differ
between the versions, the rest does not). Prints the registry fragment (data/registry.json overworld.sources[*].areas).
Nothing from the disassembly's data files is copied: only addresses are printed, and the values are read from the ROMs.
"""
import json, re, struct, sys

AREAS = {0x80: 'RobotControlComp', 0x81: 'AquariumComp', 0x82: 'JudgeTreeComp', 0x83: 'MrWeatherComp', 0x85: 'PavilionComp', 0x88: 'HomePages', 0x8C: 'Comps1', 0x8D: 'Comps2', 0x90: 'CentralArea', 0x91: 'SeasideArea', 0x92: 'GreenArea',
         0x93: 'Underground', 0x94: 'SkyACDCArea', 0x95: 'Undernet', 0x96: 'GraveyardImmortalArea'}
SCROLL_NAMES = {'BGScrollCB_BG3Diagonal3to2Scroll': 'diagonal', 'BGScrollCB_BG3SlowRightScroll': 'slowRight3'}

def labels(text, func):
    m = re.search(func + r':.*?thumb_func_end', text, re.S)
    return re.findall(r'=\s*((?:off_|JumpTable|dword_|byte_)([0-9A-F]{7}))', m.group(0)) if m else []

def masked(rom, at, n):
    out = b''
    for o in range(at, at + n, 4):
        w = rom[o:o + 4]
        v = struct.unpack('<I', w)[0]
        out += b'....' if 0x08000000 <= v < 0x0A000000 else re.escape(w)
    return re.compile(out, re.S)

def word(rom, o): return struct.unpack_from('<I', rom, o)[0]
def isptr(v): return 0x08000000 <= v < 0x0A000000

def translate(f, g, at, n=16, depth=0, hint=None):
    """Gregar offset of the Falzar data at `at`: a masked byte search when the data has non-pointer bytes; for a table of
    pointers, translate what its first entries point at and find the Gregar table holding those pointers."""
    words = [word(f, at + 4 * i) for i in range(n // 4)]
    if not all(isptr(v) or v == 0xFFFFFFFF or v == 0 for v in words):
        hits = [m.start() for m in masked(f, at, n).finditer(g) if m.start() % 4 == at % 4]
        if len(hits) == 1: return hits[0]
        if len(hits) > 1 and n < 64: return translate(f, g, at, n * 2, depth, hint)
        if len(hits) > 1 and hint is not None: # still ambiguous: the copy nearest where this region moved to (the area's own shift)
            best = min(hits, key=lambda h: abs(h - (at + hint)))
            return best if abs(best - (at + hint)) < 0x400 else None
        return None
    if depth > 3: return None
    targets = []
    for v in words[:3]:
        if not isptr(v): break
        t = translate(f, g, v & 0x1FFFFFF, 16, depth + 1, hint)
        if t is None: break
        targets.append(struct.pack('<I', 0x08000000 + t))
    if not targets: return None
    pat = re.compile(b''.join(re.escape(t) for t in targets))
    hits = [m.start() for m in pat.finditer(g) if m.start() % 4 == 0]
    return hits[0] if len(hits) == 1 else None

def main(dis, ff, gf):
    f, g = open(ff, 'rb').read(), open(gf, 'rb').read()
    out = {'bn6f': {}, 'bn6g': {}}
    for grp, area in AREAS.items():
        text = open(f'{dis}/maps/{area}/loader.s').read()
        warps = labels(text, f'{area}_EnterMapGroup')
        bg = labels(text, f'{area}_LoadBGAnim')
        gfx = labels(text, f'{area}_LoadGFXAnims')
        nmaps = None
        rec = {'warps': warps[0][1] if warps else None, 'scrollTable': bg[0][1] if len(bg) > 1 else None,
               'bgAnim': bg[1][1] if len(bg) > 1 else None, 'gfx': gfx[0][1] if gfx else None}
        scroll = []
        fa = {k: v[1:] if v else None for k, v in rec.items()}  # '8071584' -> '071584'
        fa = {k: (format(int(v, 16), 'X') if v else None) for k, v in fa.items()}
        out['bn6f'][format(grp, 'x')] = {**{k: v for k, v in fa.items() if v}, 'scroll': scroll}
        ga = {}
        wa = translate(f, g, int(fa['warps'], 16)); hint = wa - int(fa['warps'], 16) if wa is not None else None
        for k, v in fa.items():
            if not v: continue
            a = int(v, 16)
            t = translate(f, g, a, hint=hint)
            if t is None and hint is not None and isptr(word(g, a + hint)) and isptr(word(f, a)):
                t = a + hint # a table of pointers that are all alike: the area's own shift (checked: it holds a pointer there too)
            ga[k] = format(t, 'X') if t is not None else None
        out['bn6g'][format(grp, 'x')] = {**{k: v for k, v in ga.items() if v}, 'scroll': scroll}
        missing = [k for k in fa if fa[k] and not ga.get(k)]
        if missing: print(f'# {area}: Gregar not found for {missing}', file=sys.stderr)
    print(json.dumps(out, indent=1))

if __name__ == '__main__':
    main(*sys.argv[1:4])
