#!/usr/bin/env python3
"""Builds data/bn3-chips.mjs, data/bn2-chips.mjs and data/bn1-chips.mjs: the BN1-3 chips the app adds (owner, 13 Dec 2026).

The choice of chips (and every chip left out, with why) is documentation/audit/2026-12-13-bn123-chips.md: newest game first,
only chips no newer game gives the app, no Navi chip for a Navi the app already has one of, nothing that needs a new arm
weapon sprite. Reads only numbers and names.

  BN3 Blue: ChipData 0x8011510, 0x20 a chip: +0 codes (5; 26 = '*', 255 none), +6 element (0 none, 1 elec, 2 fire, 3 aqua,
            4 wood), +7 family, +8 sub, +9 rarity, +0xA MB, +0xC damage, +0xE chip number, +0x10 ABC position, +0x13 class
            (0x80 Mega, 0x82 Giga, 0xC0 Program Advance), +0x14 icon / picture / palette. Names 0x87043EC / 0x8704E14.
  BN2:      ChipData 0x800E450, the same layout (+7 family x 4, no class byte: Navi chips +0xB 0x44). Names 0x8728570 / 0x8728FC4.
  BN1:      ChipData 0x8007D70, 0x1C a chip: +0 codes, +5 element, +6 family x 4, +7 sub, +8 rarity, +0xC damage,
            +0x10 icon / picture / palette; no MB in BN1. Names 0x869D57C.
Usage: python3 tools/extract_bn123_chips.py BN3B.gba BN2.gba BN1.gba   (writes the three files)
"""
import json, struct, sys

ELEMENTS = ['none', 'elec', 'fire', 'aqua', 'wood']
CODES = [chr(65 + i) for i in range(26)] + ['*']

ADD3 = ['ShotGun', 'V-Gun', 'SideGun', 'SnglBomb', 'DublBomb', 'TrplBomb', 'IceBall', 'LavaBall', 'AirSwrd', 'HeroSwrd',
        'GaiaSwrd', 'StepCros', 'GaiaBlad', 'Ratton1', 'Ratton2', 'Ratton3', 'FireRatn', 'Spice1', 'Spice2', 'Spice3', 'Rope1',
        'Rope2', 'Rope3', 'Arrow1', 'Arrow2', 'Arrow3', 'IceWave1', 'IceWave2', 'IceWave3', 'Plasma1', 'Plasma2', 'Plasma3',
        'NoBeam1', 'NoBeam2', 'NoBeam3', 'Totem1', 'Totem2', 'Totem3', 'PoisMask', 'PoisFace', 'Shake1', 'Shake2', 'Shake3',
        'Burner', 'Burning', 'Wave', 'Panic', 'Prism', 'RndmMetr', 'HoleMetr', 'ShotMetr', 'Pawn', 'Knight', 'Rook', 'Needler1',
        'Needler2', 'Needler3', 'Mole1', 'Mole2', 'Mole3', 'Shadow', 'AirShoes', 'Team1', 'Team2', 'LavaStge', 'IceStage',
        'GrassStg', 'SandStge', 'MetlStge', 'GodStone', 'OldWood', 'FoldrBak', 'Balance', 'Fire+30', 'Aqua+30', 'Elec+30',
        'Wood+30', 'Navi+40', 'Aura', 'DarkAura', 'StandOut', 'Salamndr', 'WatrLine', 'Fountain', 'Ligtning', 'Bolt',
        'NavRcycl', 'Hammer', 'GutStrgt', 'GutImpct']
NAVI3 = ['FlashMan', 'FlashMn', 'BeastMan', 'BeastMn', 'BubblMan', 'BubblMn', 'DesrtMan', 'DesrtMn', 'PlantMan', 'PlantMn',
         'FlamMan', 'DrillMan', 'DrillMn', 'Punk', 'KingMan', 'MistMan', 'BowlMan', 'DarkMan', 'JapanMan', 'JapanMn',
         'Serenade', 'AlphArm']
ADD2 = ['CrossGun', 'BubCross', 'HeatCros', 'Kunai1', 'Kunai2', 'Kunai3', 'TreeBom1', 'TreeBom2', 'TreeBom3', 'MagBomb1',
        'MagBomb2', 'MagBomb3', 'FreezBom', 'FireBlde', 'AquaBlde', 'ElecBlde', 'DoubNdl', 'TripNdl', 'QuadNdl', 'Trident',
        'Twister', 'Blower', 'Satelit1', 'Satelit2', 'Satelit3', 'Meteor9', 'Meteor12', 'Meteor15', 'Meteor18', 'LilCloud',
        'MedCloud', 'BigCloud', 'FrntSnsr', 'DblSnsr', 'AquaBall', 'ElecBall', 'HeatBall', 'LavaDrag', 'Whirlpl', 'Blckhole',
        'LineOut', 'Catcher', 'Mindbndr', 'StoneBod', 'MagLine', 'LavaLine', 'IceLine', 'GrassLne', 'Sparker', 'BgRedWav',
        'Wrecker', 'ElecAura', 'Atk+20']
NAVI2 = ['AirMan', 'QuickMan', 'QuickMn', 'CutMan', 'FreezeMn', 'FrzMan', 'SnakeMan', 'SnakeMn', 'GateMan', 'PlanetMn',
         'PlnetMn', 'PharoMan', 'PharoMn']
ADD1 = ['Heater', 'FireTowr', 'AquaTowr', 'WoodTowr', 'TriArrow', 'TriSpear', 'TriLance', 'Typhoon', 'Huricane', 'Cyclone',
        'Howitzer', 'Snakegg1', 'Snakegg2', 'Snakegg3', 'BodyBurn', 'Lockon1', 'Lockon2', 'Lockon3', 'X-Panel1', 'X-Panel3',
        'Steal', 'Escape', 'Interupt', 'IronBody', 'BstrGard', 'BstrBomb', 'BstrSwrd', 'BstrPnch', 'Drain1', 'Drain2', 'Drain3',
        'Gaia1', 'Gaia2', 'Gaia3', 'Dynamyt1', 'Dynamyt2', 'Dynamyt3', 'Z-Canon1', 'Z-Canon2', 'Z-Canon3', 'Z-Spread',
        'Z-Raton1', 'Z-Raton2', 'Z-Raton3', 'Z-Arrow', 'Z-Spear', 'Z-Lance', 'O-Canon1', 'O-Canon2', 'O-Canon3', 'O-Spread',
        'O-Raton1', 'O-Raton2', 'O-Raton3', 'O-Arrow', 'O-Spear', 'O-Lance', 'B-Bomb', 'B-Sword', 'B-Wave', 'B-Quake', 'S-Bomb',
        'S-Sword', 'S-Wave', 'S-Quake', 'PwrCanon']
NAVI1 = ['MagicMan', 'MagicMn', 'StoneMan', 'StoneMn', 'IceMan', 'SkullMan', 'SkullMn', 'ColorMan', 'ColorMn', 'BombMan',
         'SharkMan', 'SharkMn']
PA1 = {n for n in ADD1 if n[:2] in ('Z-', 'O-', 'B-', 'S-')} | {'PwrCanon'}


def text(b, o, letters, punct):
    s = ''
    while b[o] != 0xE7 and len(s) < 12:
        c = b[o]; o += 1
        if letters[0] <= c < letters[0] + 26: s += chr(65 + c - letters[0])
        elif letters[1] <= c < letters[1] + 26: s += chr(97 + c - letters[1])
        elif 1 <= c <= 10: s += str(c - 1)
        else: s += punct.get(c, '?')
    return s


def archive(b, base, n0, letters, punct):
    n = struct.unpack_from('<H', b, base)[0] // 2
    return {n0 + k: text(b, base + struct.unpack_from('<H', b, base + 2 * k)[0], letters, punct) for k in range(n)}


def chips(game, b, table, size, names, pick, navis, rec):
    out = []
    for i, name in sorted(names.items()):
        tier = lambda n: name == n or name[len(n):] in ('V2', 'V3', 'V4', 'V5', '2', '3')  # Navi chip tiers: BN3 V2-V5, BN2 V2-V3, BN1 2-3
        if not (name in pick or any(name.startswith(n) and tier(n) for n in navis)):
            continue
        r = b[table + size * i: table + size * (i + 1)]
        c = rec(i, name, r)
        if c: out.append(c)
    return out


def main():
    b3, b2, b1 = (open(p, 'rb').read() for p in sys.argv[1:4])
    p3 = {0x43: '+', 0x3F: '-', 0x58: 'V2', 0x59: 'V3', 0x5A: 'V4', 0x5B: 'V5'}
    n3 = {**archive(b3, 0x7043EC, 0, (0x0B, 0x25), p3), **archive(b3, 0x704E14, 256, (0x0B, 0x25), p3)}
    p2 = {0x46: '+', 0x3F: 'V2', 0x40: 'V3', 0x3E: '-'}
    n2 = {**archive(b2, 0x728570, 0, (0x25, 0x0B), p2), **archive(b2, 0x728FC4, 256, (0x25, 0x0B), p2)}
    n1 = archive(b1, 0x69D57C, 0, (0x5F, 0x79), {0x5E: '-'})

    def r3(i, name, r):
        cls = r[0x13]
        return {'id': 3000 + i, 'bn3': i, 'name': name, 'codes': [CODES[c] for c in r[0:5] if c < 27], 'element': ELEMENTS[r[6]],
                'family': r[7], 'subfamily': r[8], 'rarity': r[9], 'mb': r[0xA], 'damage': struct.unpack_from('<H', r, 0xC)[0],
                'number': struct.unpack_from('<H', r, 0xE)[0], 'abc': struct.unpack_from('<H', r, 0x10)[0],
                'class': 'pa' if cls & 0xC0 == 0xC0 else 'giga' if cls == 0x82 else 'mega' if cls & 0x80 else 'standard',
                'pa': cls & 0xC0 == 0xC0}

    def r2(i, name, r):
        navi = r[0xB] == 0x44 or r[9] >= 4
        return {'id': 4000 + i, 'bn2': i, 'name': name, 'codes': [CODES[c] for c in r[0:5] if c < 27], 'element': ELEMENTS[r[6]],
                'family': r[7] // 4, 'subfamily': r[8], 'rarity': r[9], 'mb': r[0xA], 'damage': struct.unpack_from('<H', r, 0xC)[0],
                'number': struct.unpack_from('<H', r, 0xE)[0], 'abc': struct.unpack_from('<H', r, 0x10)[0],
                'class': 'mega' if navi else 'standard', 'pa': False}

    def r1(i, name, r):
        pa = name in PA1
        navi = any(name.startswith(n) for n in NAVI1)
        # BN1 has no MB: the app gives a BN1 chip its rarity's BN2 average (app-made: 10 / 18 / 28 / 40 / 60 MB by rarity 0-4)
        mb = [10, 18, 28, 40, 60][min(4, r[8])]
        return {'id': 5000 + i, 'bn1': i, 'name': name, 'codes': [CODES[c] for c in r[0:5] if c < 27], 'element': ELEMENTS[r[5]] if r[5] < 5 else 'none',
                'family': r[6] // 4, 'subfamily': r[7], 'rarity': r[8], 'mb': 0 if pa else mb, 'mbAppMade': not pa,
                'damage': struct.unpack_from('<H', r, 0xC)[0], 'number': i, 'abc': r[0xA],
                'class': 'pa' if pa else 'mega' if navi else 'standard', 'pa': pa}

    for game, b, table, size, names, pick, navis, rec, src in (
        ('bn3', b3, 0x11510, 0x20, n3, ADD3, NAVI3, r3, 'BN3 Blue US: ChipData 0x8011510, names 0x87043EC / 0x8704E14'),
        ('bn2', b2, 0xE450, 0x20, n2, ADD2, NAVI2, r2, 'BN2 US: ChipData 0x800E450, names 0x8728570 / 0x8728FC4'),
        ('bn1', b1, 0x7D70, 0x1C, n1, ADD1, NAVI1, r1, 'BN1 US: ChipData 0x8007D70, names 0x869D57C'),
    ):
        lst = chips(game, b, table, size, names, pick, navis, rec)
        missing = [n for n in pick if n not in {c['name'] for c in lst}]
        with open(f'data/{game}-chips.mjs', 'w') as f:
            f.write(f'// Generated by tools/extract_bn123_chips.py from the {game.upper()} ROM (numbers and names only).\n')
            f.write(f'// The chips no newer game gives the app (documentation/audit/2026-12-13-bn123-chips.md).\n')
            f.write('export default ' + json.dumps({'source': src, 'chips': lst}, separators=(',', ':')) + ';\n')
        print(game, len(lst), 'missing:', missing, file=sys.stderr)


main()
