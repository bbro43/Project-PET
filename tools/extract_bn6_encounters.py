#!/usr/bin/env python3
"""Extract BN6's random virus encounters from a US ROM (Falzar BR6E or Gregar BR5E) into data/bn6-encounters.mjs.

Run with -I:  python3 -I tools/extract_bn6_encounters.py ROM.gba > data/bn6-encounters.mjs

The random-encounter picker sub_80AA5F4 reads off_8020170 (or off_8020178 / 0180 / 0188 after events 0x67F / 0x680 / 0x681):
two pointers (real world, Internet), each a table by map group, then by map number, each a list of 16-byte BattleSettings
ending with 0xFF (byte 7 the condition, sub_80AA6A4). BattleSettings +0xC points at the setup list: 4-byte entries until
(byte 0 & 0xF0) == 0xF0, dispatched by byte 0 >> 4 (SpawnBattleObjectUsingBattleEntityConfig_8007368): 0 MegaMan, 1 an enemy
(spawnEnemy_80073E2: panel x = byte 1 & 7, y = byte 1 >> 4, enemy index = byte 2 + (byte 3 & 0xF) << 8), others objects
(off_80073A0): 2 mystery data (left out: no rewards in Survival), 3 a rock (spawnRock_8007450 → t3 0x6E, sprite 0x10/0x08),
8 a RockCube (spawnRockCube_80074FA → t3 0x59, kind byte 2), 0xA a MetalCube (spawnMetalCube_800748A → t3 0x98, the cube
sheet's animation 3) — kept as `objects`: [kind, column, row].

Kept: each distinct encounter whose enemies are all viruses (actor type 0) of a family the app has, with its area and a
story stage (owner, 2 Dec 2026: earlier areas in earlier waves). Internet map groups (constants GameAreas: 0x80 + index) are
put in story order by the app; the versions each area spawns (listed in the release notes) agree with that order. The
condition-1 entries (sub_80AA6EC: EVENT_1D8 set and a Rare / SP version) are the post-game rare encounters and get their
own last stage. The small computers and homepages (0x88, 0x8C, 0x8D) have no stage (null); Survival places them by strength. Positions are the game's (1-based
columns 1–6, rows 1–3).
"""
import struct, sys, json, importlib.util, os

spec = importlib.util.spec_from_file_location('v6', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'extract_bn6_viruses.py'))
V6 = importlib.util.module_from_spec(spec); spec.loader.exec_module(V6)

ENCOUNTERS = 0x20170  # off_8020170 (same in both versions; literal pool of sub_80AA5F4)
# (stage label, [(Internet group index, area name, maps)]), story order
STAGES = [
    ('Central Area', [(16, 'Central Area', 3), (0, 'Robot Control Comp', 2)]),
    ('Seaside Area', [(17, 'Seaside Area', 3), (1, 'Aquarium Comp', 3)]),
    ('Green Area', [(18, 'Green Area', 2), (2, 'JudgeTree Comp', 3)]),
    ('Sky Area', [(20, 'Sky Area', 2), (3, 'Mr.Weather Comp', 3), (20, 'ACDC Area', 3)]),
    ('Undernet', [(21, 'Undernet', 4), (19, 'Underground', 2)]),
    ('Expo', [(5, 'Pavilion Comp', 5)]),
    ('Graveyard', [(22, 'Graveyard', 3)]),
]
# the small computers and homepages (GameAreas 0x88 / 0x8C / 0x8D): no story stage of their own here; Survival places each
# in the stage whose encounters are closest in strength
SIDE = [(8, ['LAN HP', 'ACDC HP', None, 'Aquarium HP', None, 'Green HP', 'Sky HP']),
        (12, ['Robodog Comp', 'Lab Comp 1', 'Class 6-1 Comp', 'Class 6-2 Comp', 'Class 1-1 Comp', 'Class 1-2 Comp', 'Bathroom Comp',
              'Elevator Comp', 'Fish Stick Comp', 'Security Cam Comp', 'Book Comp', 'Fan Comp', 'Air Con Comp', 'Heater Comp',
              'Shower Comp', 'Heliport Comp']),
        (13, ['Lab Comp 2', 'Vending Comp', 'Punish Chair Comp', 'Water Comp', 'Symbol Comp', 'Monitor Comp', 'Popcorn Comp',
              'Teacher Comp', 'Pipe Comp', 'Observation Comp', 'Oxygen Comp', 'Principal Comp', 'Mascot Comp', 'Toy Shop Comp',
              'Dog House Comp', 'Guide Panel Comp'])]


def main(path):
    b = open(path, 'rb').read()
    code = b[0xAC:0xB0].decode()
    if code not in ('BR6E', 'BR5E'): sys.exit('Not a BN6 US ROM: ' + code)
    u32 = lambda o: struct.unpack_from('<I', b, o)[0]
    isptr = lambda a: a >> 24 == 8 and (a & 0xFFFFFF) < len(b)
    head = bytes([0, 0, 0, 0, 0, 1, 1, 0, 1, 2, 0, 1, 3, 0, 1, 4, 0, 1, 5, 0, 1, 0, 0, 2])
    at = b.find(head)
    index = lambda i: tuple(b[at + 3 * i:at + 3 * i + 3])  # (variant, actor type, AI index)
    seen, out, bymap = set(), [], {}  # bymap: every map's own list (settings addresses), for the cyberworld
    objs = {}
    def read(o):
        q, enemies, ob = u32(o + 12) & 0xFFFFFF, [], []
        while b[q] & 0xF0 != 0xF0:
            k = {3: 'rock', 8: 'rockcube', 0xA: 'metalcube'}.get(b[q] >> 4)
            if k: ob.append([k, b[q + 1] & 7, b[q + 1] >> 4])
            if b[q] >> 4 == 1:
                i = b[q + 2] | (b[q + 3] & 0xF) << 8
                var, actor, ai = index(i)
                if actor != 0 or not 1 <= ai <= len(V6.FAMILIES) or var > 5: return None
                enemies.append([V6.FAMILIES[ai - 1], var, b[q + 1] & 7, b[q + 1] >> 4])
            q += 4
        if ob: objs[o] = ob
        return enemies or None
    post = []
    for stage, (label, areas) in enumerate(STAGES):
        for group, area, nmaps in areas:
            maps = range(2, 3) if area == 'ACDC Area' else range(0, 2) if area == 'Sky Area' else range(nmaps)
            for setno in range(4):
                table = u32(u32(ENCOUNTERS + 8 * setno + 4) & 0xFFFFFF) if False else u32((u32(ENCOUNTERS + 8 * setno + 4) & 0xFFFFFF) + 4 * group) & 0xFFFFFF
                for m in maps:
                    o = u32(table + 4 * m) & 0xFFFFFF
                    while b[o] != 0xFF:
                        bymap.setdefault(f'{0x80 + group:X}-{m}', []).append(o)
                        if o not in seen:
                            seen.add(o); e = read(o)
                            if e and b[o + 7] == 0: out.append((stage, label, area, o, e, group, m))
                            elif e and b[o + 7] == 1: post.append((len(STAGES), 'Post-game', area, o, e, group, m))
                        o += 16
    side = []
    for group, names in SIDE:
        table = u32((u32(ENCOUNTERS + 4) & 0xFFFFFF) + 4 * group) & 0xFFFFFF
        for m, area in enumerate(names):
            if not area: continue
            o = u32(table + 4 * m) & 0xFFFFFF
            while b[o] != 0xFF:
                bymap.setdefault(f'{0x80 + group:X}-{m}', []).append(o)
                if o not in seen:
                    seen.add(o); e = read(o)
                    if e and b[o + 7] == 0: side.append((None, None, area, o, e, group, m))
                    elif e and b[o + 7] == 1: post.append((len(STAGES), 'Post-game', area, o, e, group, m))
                o += 16
    out += post + side
    sys.stdout.write('// Generated by tools/extract_bn6_encounters.py — do not edit by hand.\n'
                     '// BN6 random virus encounters (sub_80AA5F4, off_8020170 … 0188) by story stage and area: [family, version, column 1–6, row 1–3]; objects [rock / rockcube / metalcube, column, row]; level = byte 1 of the settings (SneakRun compares it, sub_80AA4C0).\n'
                     'export default ')
    index = {o: i for i, (_, _, _, o, *_r) in enumerate(out)}
    maps = {k: sorted({index[o] for o in v if o in index}) for k, v in bymap.items()}
    json.dump({'source': code, 'maps': {k: v for k, v in maps.items() if v}, 'confidence': 'rom-verified', 'stages': [l for l, _ in STAGES] + ['Post-game'], 'encounters': [{'at': f'{o + 0x8000000:X}', 'stage': st, 'area': area, 'map': [0x80 + g, m], 'level': b[o + 1], 'enemies': e, **({'objects': objs[o]} if o in objs else {})} for st, l, area, o, e, g, m in out]},
              sys.stdout, ensure_ascii=False, separators=(',', ':'))
    print(';')


if __name__ == '__main__':
    main(sys.argv[1])
