#!/usr/bin/env python3
"""Builds data/bn4-chips.mjs from the BN4 Red Sun US ROM (Blue Moon holds the same chip table and names).

Reads only numbers and names (no graphics). Locations, found in the ROM:
  ChipData 0x80197EC (both versions): records of 0x2C bytes
  chip names: archives 0x87481D8 (ids 0-255) and 0x8748C14 (256+) in Red Sun (Blue Moon 0x8747CCC / 0x8748708),
  0xE5-terminated, the BN5 character codes plus 0x40 '-', 0x46 '+', 0x4E '.'
Record layout (BN4's own; it moves a few BN5 fields): +0 codes (4, 26 = '*', 255 = none), +4 element, +5 rarity,
+6 MB, +7 icon, +8 class, +9 flags, +0xA lockout, +0xB family, +0xC subfamily, +0x18 alphabetical position,
+0x1A damage, +0x1C chip number, +0x20 icon tiles / picture tiles / picture palette.

Owner rule (6 Dec 2026): every BN4 chip added must be new — not a chip the app already has under another name. A BN4
chip is left out when
  * its name is already a BN6 or BN5 chip name (the same chip; numbered tiers of a different power are kept), or
  * it is the same attack as a chip the app has (the same description in both games, checked by tools/compare
    in the audit) at the same power — listed in SAME below with the chip it duplicates, or
  * it isn't a chip (a Soul / Navi ability kept in the same name table, a blank, an unused record), or
  * it belongs to Django (owner, 1 Dec 2026: Django skipped entirely).
A tier whose power no existing chip has (AirHoc1 50 when AirHoc is 40 and AirHocky 60) is kept: it is a different chip.
Usage: python3 tools/extract_bn4_chips.py RS.gba data/bn6-chips.mjs data/bn5-chips.mjs BN5TP.gba > data/bn4-chips.mjs
"""
import json, struct, sys

TABLE, SIZE = 0x197EC, 0x2C
NAMES = (0x7481D8, 0x748C14)
ELEMENTS = ['none', 'fire', 'aqua', 'elec', 'wood']
ICONS = ['fire', 'aqua', 'elec', 'wood', 'recovery', 'plus', 'sword', 'invisible', 'cursor', 'obstacle', 'wind', 'break', 'none']
CLASSES = ['standard', 'mega', 'giga', 'secret', 'pa']
CODES = [chr(65 + i) for i in range(26)] + ['*']
TEXT = {0: ' ', 0x25: '*', 0x40: '-', 0x46: '+', 0x4E: '.'}
for i in range(10): TEXT[0x01 + i] = str(i)
for i in range(26): TEXT[0x0B + i] = chr(65 + i); TEXT[0x26 + i] = chr(97 + i)

# Same attack and power as a chip the app already has (descriptions compared word for word, damage equal):
SAME = {
    'M-Cannon': 'M-Cannon (BN6)', 'GunSol1': 'GunDelS1 (BN6 / BN5)', 'GunSol2': 'GunDelS2', 'GunSol3': 'GunDelS3',
    'GunSolEX': 'GunDelEX (BN6)', 'Ball': 'CannBall (BN5, 140, "Breaks 3rd panel ahead")', 'Thunder1': 'Thunder (BN6, 40)',
    'AirHoc2': 'AirHocky (BN6, 60)', 'CircGun2': 'CircGun (BN5, 100)', 'Boomer1': 'Boomer (BN5, 60)',
    'Boomer3': 'Boomer (BN6, 100)', 'HawkCut1': 'Katana2 (BN5, 80, "Cut twice once wide once long")',
    'HawkCut3': 'Katana3 (BN5, 100)', 'TimeBomb': 'TimeBom1 (BN6, 150)', 'Invis': 'Invisibl', 'Atk+10': 'Atk+10',
    'Navi+20': 'Navi+20', 'Atk+30': 'Atk+30', 'LifeAura': 'LifeAur (BN6 / BN5, "Repel all attacks under 200")',
    'ShotStar': 'Meteors (BN6, 40, "Drop many meteor on enmy area")', 'SrchMnSP': 'SerchMnSP (BN5)',
    'SrchMnDS': 'SerchMnDS (BN5)', 'ProtoMSP': 'ProtoMnSP (BN6 / BN5)', 'ProtoMDS': 'ProtoMnDS (BN5)',
    'NumbMnSP': 'NumbrMnSP (BN5)', 'NumbMnDS': 'NumbrMnDS (BN5)', 'ShadMnSP': 'ShadeMnSP (BN5)',
    'ShadMnDS': 'ShadeMnDS (BN5)', 'TimeBom+': 'TimeBom+', 'H-Burst': 'H-Burst', 'PitHoky1': 'PitHoky (BN5 PA, 100)',
}
# Not chips: Soul / Navi abilities in the name table (chip number 0, never in a folder), the secret blanks.
NOT_CHIPS = {'Marking', 'CannMode', 'SwrdMode', 'FirePlus', 'ThunPlus', 'AquaPowr', 'WoodPowr', 'BlakWeap'}
DJANGO = {'P.Driver'}  # BN4's PileDriver Program Advance (Django's GunDelSol), owner: Django skipped


def names(b):
    out = []
    for base in NAMES:
        n = struct.unpack_from('<H', b, base)[0] // 2
        for k in range(n):
            o = struct.unpack_from('<H', b, base + 2 * k)[0]; s = ''
            for c in b[base + o:base + o + 20]:
                if c == 0xE5: break
                s += TEXT.get(c, '\0')
            out.append(s if '\0' not in s else '')
    return out


def record(b, i):
    r = b[TABLE + i * SIZE:TABLE + (i + 1) * SIZE]
    return {
        'codes': [CODES[c] for c in r[0:4] if c < 27], 'element': ELEMENTS[r[4]] if r[4] < 5 else r[4], 'rarity': r[5],
        'mb': r[6], 'icon': ICONS[r[7]] if r[7] < len(ICONS) else r[7], 'class': CLASSES[r[8]] if r[8] < 5 else r[8],
        'flags': r[9], 'lockout': r[0xA], 'family': r[0xB], 'subfamily': r[0xC], 'params': list(r[0xD:0x18]),
        'abc': struct.unpack_from('<H', r, 0x18)[0], 'damage': struct.unpack_from('<H', r, 0x1A)[0],
        'number': struct.unpack_from('<H', r, 0x1C)[0],
    }


def main():
    rs = open(sys.argv[1], 'rb').read()
    assert rs[0xAC:0xB0] == b'B4WE', 'expects BN4 Red Sun (US)'
    have = set()
    for p in sys.argv[2:4]:
        t = open(p).read(); have |= {c['name'] for c in json.loads(t[t.index('{'):t.rindex('}') + 1])['chips'] if c.get('name')}
    if len(sys.argv) > 4:  # every BN5 chip name, also those the app didn't add because BN6 has them
        tp = open(sys.argv[4], 'rb').read()
        src = open(__file__.replace('extract_bn4_chips.py', 'extract_bn5_chips.py')).read()
        ns = {'struct': struct}; exec(src.split('def record')[0].split('import json, struct, sys')[1], ns)
        have |= {n for n in ns['names'](tp, ns['NAMES']['tp']) if n}
    nm = names(rs); out = []; left = []
    for i in range(1, len(nm)):
        name = nm[i]; r = record(rs, i)
        if not name or r['class'] == 'secret': continue
        why = 'same name' if name in have else SAME.get(name) and 'same as ' + SAME[name] or (name in NOT_CHIPS and 'not a chip') or (name in DJANGO and 'Django') or None
        if why: left.append((i, name, why)); continue
        out.append({'id': 2000 + i, 'bn4': i, 'name': name, **r, 'pa': r['class'] == 'pa'})
    for i, n, w in left: print(f'// left out {i} {n}: {w}', file=sys.stderr)
    print('// Generated by tools/extract_bn4_chips.py from the BN4 Red Sun US ROM (numbers and names only).')
    print('// id = 2000 + the BN4 chip id; `pa`: a Program Advance. Only chips the app doesn\'t have yet (see the tool\'s notes).')
    print('export default ' + json.dumps({'source': 'BN4 US ROMs: ChipData 0x80197EC, names 0x87481D8 / 0x8748C14 (Red Sun)', 'chips': out}, separators=(',', ':')) + ';')


main()
