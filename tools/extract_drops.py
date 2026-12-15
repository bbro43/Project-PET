#!/usr/bin/env python3
"""Builds documentation/story/drops-raw.json: the enemy reward (drop) tables of BN3–BN6, read from the ROMs. Numbers and names only.

How the games pick a reward (BN6 Falzar, dism-exe/bn6f: sub_80AA8E0 → sub_80AA910, asm29.s; BN5, BN4 and BN3 run the same
code, found by the same instructions):
  * Every enemy that enters the battle adds its enemy ID (NameID) to a list (sub_80077D2). At the end one ID is picked at
    random from the list (sub_80AAA3C), and its table is read (sub_80AAE98: table + size × ID).
  * A table is two halves of rewards: the first used while MegaMan's HP is above 3/8 of his max HP, the second at or
    below it (sub_80AAA98: hp ≤ 3 × (maxHp >> 3)). BN4–BN6 halves hold 10 rewards (40 bytes a table), BN3's 14 (56 bytes).
  * The busting level (0–11, S = 11) and a random number 0–15 pick a tier from the level table (byte_8020B9C: 12 rows of
    16 bytes, each byte 0, 4, 8, 12 or 16 = a byte offset into the half); a random bit adds 0 or 2 (the first or second
    reward of the tier's pair). Rewards are u16: kind = value >> 14 — 0 chip (ID & 0x1FF, code (value >> 9) & 31,
    26 = '*'), 1 Zenny (value & 0x3FFF), 2 HP (value & 0x3FFF), 3 the game's fourth kind (BN6 BugFrags).
  * Modifiers: a Navi stat byte (0x26 in BN6) — bit 1: a random Zenny reward of the half (sub_80AAB04); bit 2: the pair's
    second reward, searching down then up the tiers for a chip (sub_80AA910 mode 2). The app gives no program those bits.
Locations, all found in the ROMs by code shape (not by fixed offsets):
  getter  `ldr r2,=table; mov r1,#size; mul r0,r1; add r0,r0,r2; mov pc,lr` (BN6F 0x80AAE98, BN3 0x8016098)
  levels  the 192-byte level table, the literal of `lsl r0,r0,#4; ldr r1,[sp,#0x10]; add r0,r0,r1; ldr r1,=table`
          (BN6 0x8020B9C, BN5 TP 0x801CFD6, BN4 0x801881D, BN3 0x800D484): the same 192 bytes in every game
  enemies BN6 / BN5 enemy index (3 bytes: version, actor type, AI); BN4, BN3 by the app's own enemy numbers.
Usage: python3 -I tools/extract_drops.py ROM_DIR > documentation/story/drops-raw.json
"""
import json, os, re, struct, sys

CODES = [chr(65 + i) for i in range(26)] + ['*']


def identify(b):
    return {b'BR6E': 'bn6f', b'BR5E': 'bn6g', b'BRBE': 'bn5tp', b'BRKE': 'bn5tc', b'B4WE': 'bn4rs', b'B4BE': 'bn4bm',
            b'A3XE': 'bn3b', b'A6BE': 'bn3w'}.get(b[0xAC:0xB0])


def getter(b):
    for m in re.finditer(rb'(.)\x4a(.)\x21\x48\x43\x80\x18\xf7\x46', b, re.S):
        o = m.start(); size = b[o + 2]
        if size not in (0x28, 0x38): continue
        return struct.unpack_from('<I', b, ((o + 4) & ~3) + b[o] * 4)[0] - 0x8000000, size, o + 0x8000000
    return None


def levels(b):
    # The level table, by the code that reads it (BN6 sub_80AAA98): lsl r0,r0,#4; ldr r1,[sp,#0x10]; add r0,r0,r1; ldr r1,=table
    for m in re.finditer(rb'\x00\x01\x04\x99\x40\x18(.)\x49', b, re.S):
        o = m.start() + 6; at = struct.unpack_from('<I', b, ((o + 4) & ~3) + b[o] * 4)[0] - 0x8000000
        T = b[at:at + 192]
        if set(T) <= {0, 4, 8, 12, 16} and T[176:] == b'\x10' * 16: return at, [list(T[16 * i:16 * i + 16]) for i in range(12)]
    return None, None


# Chip names, each game's own text (the tables the chip extractors read).
def archive(b, base, term, dec):
    n = struct.unpack_from('<H', b, base)[0] // 2; out = []
    for k in range(n):
        o = base + struct.unpack_from('<H', b, base + 2 * k)[0]; s = ''
        while b[o] != term and len(s) < 14: s += dec(b[o]); o += 1
        out.append(s)
    return out


def dec_new(extra):
    T = {0: ' ', 0x25: '*', **extra}
    for i in range(10): T[0x01 + i] = str(i)
    for i in range(26): T[0x0B + i] = chr(65 + i); T[0x26 + i] = chr(97 + i)
    return lambda c: T.get(c, '?')


def dec3(c):
    if 0x0B <= c < 0x25: return chr(65 + c - 0x0B)
    if 0x25 <= c < 0x3F: return chr(97 + c - 0x25)
    if 1 <= c <= 10: return str(c - 1)
    return {0x43: '+', 0x3F: '-', 0x58: 'V2', 0x59: 'V3', 0x5A: 'V4', 0x5B: 'V5', 0: ' '}.get(c, '?')


BN6T = {0x40: 'RV', 0x41: 'BX', 0x42: 'EX', 0x43: 'SP', 0x44: 'FZ', 0x98: '-', 0x99: '×', 0x9E: '+'}
BN5T = {0x93: '-', 0x99: '+', 0x9E: 'SP', 0x9F: 'DS'}
BN4T = {0x40: '-', 0x46: '+', 0x4E: '.'}


def chip_names(game, b):
    if game.startswith('bn6'):
        out = []
        for k in range(2): out += archive(b, struct.unpack_from('<I', b, 0x27D2C + 4 * k)[0] - 0x8000000, 0xE6, dec_new(BN6T))
        return out
    if game.startswith('bn5'):
        bases = {'bn5tp': (0x734DC8, 0x7357FC), 'bn5tc': (0x736084, 0x736AB8)}[game]
        return sum((archive(b, x, 0xE6, dec_new(BN5T)) for x in bases), [])
    if game.startswith('bn4'):
        bases = {'bn4rs': (0x7481D8, 0x748C14), 'bn4bm': (0x747CCC, 0x748708)}[game]
        return sum((archive(b, x, 0xE5, dec_new(BN4T)) for x in bases), [])
    if game == 'bn3b': bases = (0x7043EC, 0x704E14)
    else: bases = bn3w_names(b)
    a = archive(b, bases[0], 0xE7, dec3); a += [''] * (256 - len(a)); return a + archive(b, bases[1], 0xE7, dec3)


def bn3w_names(b):
    blue = open(os.path.join(DIR, ROMS['bn3b']), 'rb').read()
    return tuple(b.find(blue[x:x + 96]) for x in (0x7043EC, 0x704E14))


def enemy_index(b, game):
    """{(actor, ai, version): enemy ID} from the BN6 / BN5 enemy index (3 bytes an enemy)."""
    head = bytes([0, 0, 0, 0, 0, 1, 1, 0, 1, 2, 0, 1, 3, 0, 1, 4, 0, 1, 5, 0, 1, 0, 0, 2])
    if game.startswith('bn5'):
        m = re.search(rb'\x03\x21\x41\x43\x01\x48\x40\x18\xf7\x46', b)
        at = struct.unpack_from('<I', b, ((m.start() + 4 + 4) & ~3) + 4 * b[m.start() + 4])[0] - 0x8000000
    else: at = b.find(head)
    out = {}
    for i in range(1, 0x1C0):
        v, a, ai = b[at + 3 * i:at + 3 * i + 3]
        out.setdefault((a, ai, v), i)
    return out, at


def main():
    global DIR, ROMS
    DIR = sys.argv[1]; ROMS = {}
    for f in sorted(os.listdir(DIR)):
        if f.lower().endswith('.gba'):
            g = identify(open(os.path.join(DIR, f), 'rb').read(0xB0))
            if g and g not in ROMS: ROMS[g] = f
    out = {'source': 'BN3–BN6 US ROMs, tools/extract_drops.py (see its notes)', 'kinds': ['chip', 'zenny', 'hp', 'other'], 'games': {}}
    for game in ['bn6f', 'bn6g', 'bn5tp', 'bn5tc', 'bn4rs', 'bn4bm', 'bn3b', 'bn3w']:
        if game not in ROMS: continue
        b = open(os.path.join(DIR, ROMS[game]), 'rb').read()
        g = getter(b); lv_at, lv = levels(b)
        table, size, gaddr = g
        names = chip_names(game, b)
        n = 0x1C0 if size == 0x28 else 0x100
        rows = {}
        for i in range(n):
            o = table + size * i
            if o + size > len(b): break
            rows[i] = list(struct.unpack_from(f'<{size // 2}H', b, o))
        G = {'getter': hex(gaddr), 'table': hex(table + 0x8000000), 'tableSize': size, 'half': size // 4, 'levels': hex(lv_at + 0x8000000), 'levelRows': lv,
             'chipNames': names, 'rows': rows}
        if game[:3] in ('bn6', 'bn5'):
            E, at = enemy_index(b, game); G['enemyIndex'] = hex(at + 0x8000000)
            G['enemies'] = {f'{a}:{ai}:{v}': i for (a, ai, v), i in E.items()}
        out['games'][game] = G
    json.dump(out, sys.stdout, separators=(',', ':'))


if __name__ == '__main__':
    main()
