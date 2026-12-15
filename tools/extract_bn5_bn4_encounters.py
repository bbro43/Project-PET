#!/usr/bin/env python3
"""Extract BN5's and BN4's random virus encounters into data/bn5-bn4-encounters.mjs (for Survival).

Run with -I:  python3 -I tools/extract_bn5_bn4_encounters.py BN5TP.gba BN5TC.gba BN4RS.gba BN4BM.gba > data/bn5-bn4-encounters.mjs

BN5 (picker 0x810F6B8 TP / 0x810F7A0 TC, the shape of BN6's sub_80AA5F4): table 0x801C96C → (real world, Internet), by map
group (− 0x80) then map number, each a list of 16-byte entries ending 0xFF (byte 7 the condition, 0x810F730; the setup at
+0xC). Setup entries are BN6's: 4 bytes, byte 0 >> 4 = 1 an enemy, panel x = byte 1 & 7, y = byte 1 >> 4, enemy index =
byte 2 + (byte 3 & 0xF) << 8; the enemy table (version, actor type, AI) as tools/extract_bn5_viruses.py reads it.
BN4 (picker 0x80F5448 RS / 0x80F5454 BM): table 0x8017FB8 → (real world, Internet), by group then map (the map number
offset per group by 0x80F54B8), 12-byte entries ending 0xFF (byte 0 the weight, byte 6 the encounter mask, +8 the setup).
Setup entries: 4 bytes (index, x, y, type), 0xFF ends; type 0 MegaMan, 1 an enemy, others objects. Enemy indices → family / version from
data/bn4-viruses.mjs (each family's six versions follow its first index).

Objects (owner, 14 Dec 2026): BN5 setup type 3 (0x80068A0) and BN4 type 3 (0x8006880) a rock, t3 0x6E with 100 HP; BN4
type 5 (0x80068C0) a MetalGear, t3 0x76 variant 0; BN4 type 6 (0x80068DE) a wind, t4 0x41 (mode = byte 0, side = byte 1).
Type 2 (mystery data, by chance) is left out as in BN6.

Kept: condition-0 (BN5) encounters made only of viruses the app has. Families BN6 also has (Mettaur, Trumpy, WindBox,
Catack, Champy) become BN6's, version 1 / EX → 1, 2 / 2EX → 2, 3 / 3EX → 3; BN4's Lark and BomBoy become BN5's (same
versions). The areas' names aren't decoded, so each is labelled by game, map group and map; Survival places each map in
the story stage whose BN6 encounters are closest in strength (src/battle/engine.mjs).
"""
import json, re, struct, subprocess, sys

ROOT = __file__.rsplit('/tools/', 1)[0]
def load(mod, expr):
    js = f"import('{ROOT}/data/{mod}').then(m=>console.log(JSON.stringify({expr})))"
    return json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)

BN6_SHARED = {'Mettaur', 'Trumpy', 'WindBox', 'Catack', 'Champy'}
BN5_SHARED = {'Lark', 'BomBoy'}
BN5 = load('bn5-viruses.mjs', "Object.fromEntries(Object.entries(m.default.families).map(([k,v])=>[v.ai,k]))")
BN4 = load('bn4-viruses.mjs', "Object.entries(m.default.families).map(([k,v])=>[k,v.enemy])")
APP4 = {'Billy', 'Melody', 'VolGear', 'Gaia', 'Spikey', 'Shrimpy', 'Boomer', 'MagTect', 'Dharma', 'Kilby', 'Weather', 'Spidy', 'CirKill', 'Moloko', 'Walla', 'Elmperor'}


def bn5(path):
    b = open(path, 'rb').read(); assert b[0xAC:0xB0] in (b'BRBE', b'BRKE'), path
    u32 = lambda o: struct.unpack_from('<I', b, o)[0]
    m = re.search(rb'\x03\x21\x41\x43\x01\x48\x40\x18\xf7\x46', b)
    enemies = u32(((m.start() + 8) & ~3) + 4 * b[m.start() + 4]) & 0xFFFFFF
    groups = u32(0x1C96C + 4) & 0xFFFFFF; out = []
    for g in range(64):
        t = u32(groups + 4 * g)
        if t >> 24 != 8: break
        t &= 0xFFFFFF; seen = []
        users = {}
        for mnum in range(16): users.setdefault(u32(t + 4 * mnum) & 0xFFFFFF, []).append([0x80 + g, mnum])
        for mnum in range(16):  # each group's table is 16 entries
            l = u32(t + 4 * mnum) & 0xFFFFFF
            if l in seen: continue
            seen.append(l); o = l
            while b[o] != 0xFF and u32(o + 12) >> 24 == 8:
                if b[o + 7] == 0:
                    q, e, ok, ob = u32(o + 12) & 0xFFFFFF, [], True, []
                    while b[q] & 0xF0 != 0xF0:
                        if b[q] >> 4 == 3: ob.append(['rock', b[q + 1] & 7, b[q + 1] >> 4, 100])  # 0x80068A0 → t3 0x6E, HP 0x64
                        if b[q] >> 4 == 1:
                            i = b[q + 2] | (b[q + 3] & 0xF) << 8
                            v, a, ai = b[enemies + 3 * i:enemies + 3 * i + 3]
                            f = BN5.get(str(ai)) if a == 0 and v < 6 else None
                            if not f: ok = False; break
                            e.append([f, v // 2] if f in BN6_SHARED else [f, v]); e[-1] += [b[q + 1] & 7, b[q + 1] >> 4]
                        q += 4
                    if ok and e: out.append({'area': f'BN5 Net {g + 1}-{len(seen)}', 'maps': users[l], 'level': b[o + 1], 'enemies': e, **({'objects': ob} if ob else {})})
                o += 16
    return out


def bn4(path):
    b = open(path, 'rb').read(); assert b[0xAC:0xB0] in (b'B4WE', b'B4BE'), path
    u32 = lambda o: struct.unpack_from('<I', b, o)[0]
    idx = {}
    for f, first in BN4:
        for v in range(6): idx[first + v] = (f, v)
    groups = u32(0x17FB8 + 4) & 0xFFFFFF; out = []
    for g in range(64):
        t = u32(groups + 4 * g)
        if t >> 24 != 8: break
        t &= 0xFFFFFF; seen = []
        users = {}
        for mnum in range(64):
            v = u32(t + 4 * mnum)
            if v >> 24 != 8: break
            users.setdefault(v & 0xFFFFFF, []).append([0x80 + g, mnum])
        for mnum in range(64):
            l = u32(t + 4 * mnum)
            if l >> 24 != 8: break
            l &= 0xFFFFFF
            if l in seen: continue
            seen.append(l); o = l
            while b[o] != 0xFF and u32(o + 8) >> 24 == 8:
                q, e, ok, ob = u32(o + 8) & 0xFFFFFF, [], True, []
                while b[q] != 0xFF:
                    ty = b[q + 3]  # setup dispatch 0x800675E, table 0x8006778
                    if ty == 3: ob.append(['rock', b[q + 1], b[q + 2], 100])  # 0x8006880 → t3 0x6E, HP 0x64
                    elif ty == 5: ob.append(['metalgear', b[q + 1], b[q + 2]])  # 0x80068C0 → t3 0x76 variant 0, damage 0x14
                    elif ty == 6: ob.append(['wind', b[q], b[q + 1]])  # 0x80068DE → t4 0x41: mode byte 0, side byte 1
                    if b[q + 3] == 1:  # (enemy index, x, y, type): type 1 an enemy
                        f, v = idx.get(b[q], (None, 0))
                        if f in BN6_SHARED: e.append([f, v // 2, b[q + 1], b[q + 2]])
                        elif f in BN5_SHARED or f in APP4: e.append([f, v, b[q + 1], b[q + 2]])
                        else: ok = False; break
                    q += 4
                if ok and e: out.append({'area': f'BN4 Net {g + 1}-{len(seen)}', 'maps': users[l], 'level': b[o + 2], 'enemies': e, **({'objects': ob} if ob else {})})
                o += 12
    return out


def dedupe(*lists):
    keep, seen = [], {}
    for L in lists:
        for E in L:
            k = json.dumps([E['area'], E['enemies']])
            if k not in seen: seen[k] = E; keep.append(E)
            else: seen[k]['maps'] = sorted({tuple(m) for m in seen[k]['maps'] + E['maps']}) and [list(m) for m in sorted({tuple(m) for m in seen[k]['maps'] + E['maps']})]
    return keep


def main(tp, tc, rs, bm):
    enc = dedupe(bn5(tp), bn5(tc)) + dedupe(bn4(rs), bn4(bm))
    sys.stdout.write('// Generated by tools/extract_bn5_bn4_encounters.py — do not edit by hand.\n'
                     '// BN5 / BN4 random virus encounters by map: [app family, version, column 1–6, row 1–3]; maps: the [group, map] that use it; level: what SneakRun compares (BN5 byte 1, BN4 byte 2 without its story bonus).\n'
                     'export default ')
    json.dump({'confidence': 'rom-verified (encounters); areas unnamed', 'encounters': enc}, sys.stdout, ensure_ascii=False, separators=(',', ':'))
    print(';')


if __name__ == '__main__':
    main(*sys.argv[1:5])
