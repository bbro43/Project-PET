#!/usr/bin/env python3
"""Locate BN6's real-world (human) map tables in both US ROMs (run with -I).

usage: python3 -I tools/locate_bn6_human.py <bn6f disassembly dir> <Falzar .gba> <Gregar .gba>

The human maps use the same engine as the Internet maps, with their own tables for groups below 0x80:
initMapTilesState_803037c reads the MapBGDescriptor table off_80329A8 and decompressCoordEventData_8030aa4 the
coordinate table pt_8033530 (both branch on the group at 0x80; both versions use the same addresses, read from the
literal pools at 0x80303D8 and 0x8030B00). Each town's <Area>_EnterMapGroup gives its warp table (the first table it
loads) and its jack-in table (the per-map 8-byte list stored to GameState +0x64, read by the jack-in check at 0x8034CF6:
trigger 0x40 + n, byte 0xFF = none). The jack-in destinations are byte_80984C8 (20 bytes each, read by sub_80988CC).
As in tools/locate_bn6_net.py, only addresses come from the disassembly's labels; Gregar's are found in the ROM.
"""
import json, re, struct, sys
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from locate_bn6_net import translate, word

TOWNS = {0: 'ACDCTown', 1: 'CentralTown', 2: 'CyberAcademy', 3: 'SeasideTown', 4: 'GreenTown', 5: 'SkyTown', 6: 'ExpoSite'}

def enter_tables(text, area):
    m = re.search(area + r'_EnterMapGroup:.*?pop \{r4-r7,pc\}', text, re.S)
    body = m.group(0) if m else ''
    labs = [(x.start(), x.group(1)) for x in re.finditer(r'=\s*off_([0-9A-F]{7})', body)]
    warps = labs[0][1] if labs else None
    u = body.find('oGameState_Unk_64'); jack = None
    if u > 0:
        before = [l for p, l in labs if p < u]
        jack = before[-1] if before else None
    return warps, jack

def main(dis, ff, gf):
    f, g = open(ff, 'rb').read(), open(gf, 'rb').read()
    out = {}
    for ver, rom in (('bn6f', f), ('bn6g', g)):
        out[ver] = {'mapBG': format(word(rom, 0x303D8) & 0x1FFFFFF, 'X'), 'coords': format(word(rom, 0x30B00) & 0x1FFFFFF, 'X'), 'bpp8': True, 'groupBase': 0, 'areas': {}}
    jd = 0x984C8
    jg = translate(f, g, jd, 40)
    out['bn6f']['jackInDest'] = format(jd, 'X'); out['bn6g']['jackInDest'] = format(jg, 'X') if jg is not None else None
    for grp, area in TOWNS.items():
        text = open(f'{dis}/maps/{area}/loader.s').read()
        w, j = enter_tables(text, area)
        fa = {'warps': w[1:] if w else None, 'jackIn': j[1:] if j else None}
        fa = {k: format(int(v, 16), 'X') for k, v in fa.items() if v}
        out['bn6f']['areas'][format(grp, 'x')] = fa
        wa = translate(f, g, int(fa['warps'], 16)) if 'warps' in fa else None
        hint = wa - int(fa['warps'], 16) if wa is not None else None
        ga = {}
        for k, v in fa.items():
            a = int(v, 16); t = translate(f, g, a, hint=hint)
            if t is None and hint is not None and (word(g, a + hint) >> 24) == 8 and (word(f, a) >> 24) == 8: t = a + hint
            if t is not None: ga[k] = format(t, 'X')
            else: print(f'# {area}: Gregar {k} not found', file=sys.stderr)
        out['bn6g']['areas'][format(grp, 'x')] = ga
    print(json.dumps(out, indent=1))

if __name__ == '__main__':
    main(*sys.argv[1:4])
