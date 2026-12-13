# BN4.5 partner Navis — abilities and sprites

ROM: Rockman EXE 4.5 Real Operation (Japan), ROBR4J, SHA-1 f89ef4ca8ec1823eb75fa184f2d0f9e66cc78a59. GBA addresses. Nothing
from the ROM is in the repo.

## Correction (0.339.0)

0.338.0 read NaviStats 0x24 as the partner index. It is MegaMan's Soul (BN4 leftover): 0x800C318 is called with
r0 = stat 0x23, r1 = stat 0x24 and picks the sprite from 0x80196BC by stat **0x23**; when 0x23 is 0 (MegaMan) it adds the
Soul (0x24) to MegaMan's sprite id. So table 0x8019C38 (= BN4's Soul table) is the Souls', and the BN4 Soul charge shots
given to the partners in 0.338.0 were wrong. The power-attack dispatchers 0x800D592 / 0x800D5A8 / 0x800D624 have no caller
in this ROM.

## Partner index and data

- Stat 0x23: 0 MegaMan, 1 Roll, 2 GutsMan, 3 WindMan, 4 SearchMan, 5 FireMan, 6 ThunderMan, 7 ProtoMan, 8 NumberMan,
  9 MetalMan, 10 JunkMan, 11 AquaMan, 12 WoodMan, 13–14 XX, 15 StarMan, 16 ShadowMan, 17 KnightMan, 18 NapalmMan,
  19 IceMan, 20 ElecMan, 21 PlantMan, 22 Bass (text archive 0x778A4C).
- 23 NaviStats records of 0x40 bytes ([r10+0x78], init loop 0x800E228), all with the same defaults (0x800E27E).
- Per-partner tables: HP-like 0x800EEF0 (800, 700, 1000, 800, 800, 900, 800, 800, 700, 1000, 900, 700, 1000, then 100),
  body element 0x800D504 (FireMan / NapalmMan fire, AquaMan / IceMan aqua, ThunderMan / ElecMan elec, WoodMan / PlantMan
  wood). Index 13–22 take MegaMan's entry in every partner table read so far (0x8023320, 0x8023528, 0x800BF10, 0x800E668 …),
  so they play with MegaMan's kit.

## Attacks

BN4.5's partner fights by itself (Real Operation). Its AI (0x80B80CE, 0x80B83A4, 0x80B8466, 0x80B85E8) calls 0x80232A4 with
a command: table 0x8023320[command][partner] sets the attack (AI attack index via 0x800D56C; attack jumptable 0x80B4550,
passed by 0x80B4532 to the player routine 0x80144E4). Damage = 0x8023330[command][partner] << stat 0x2B; gauge
0x8023340[command][partner].

- Command 1 (normal attack): attack 8 (buster) for all but ProtoMan (attack 0x25, param 0x13C). Damage 0x80234FA:
  1, 1, 3, 2, 1, 2, 2, 0, 1, 3, 2, 1, 3, then 1.
- Command 2 (special; the app's full charge). Damage 0x8023528: 0, 5, 30, 0, 2, 10, 10, 10, 0, 10, 10, 5, 10, then 0.
  - Roll 0x80235C0 → attack 0x2D (0x80B8F16): animation 7 for 10 frames, then t3 0xB (the arrow, as RollSoul's) from 8 px
    ahead, 0x24 up, Param 6, sound 0x133; 6 frames; animation 0 for 30.
  - GutsMan 0x8023630 → 0x44 (0x80B99B2): animation 0xA, 40 frames; at 20 a t3 3 region, Param 0x4050601 (GutsSoul's), on
    the panel ahead, and effect t3 0x1C there; animation 0 for 30.
  - FireMan 0x802368E → 0x4B (0x80BAE54): animation 0xF for 10 (+1); animation 0xA for 60 with t3 9 (FireSoul's flame),
    Param 0xF03C05 (5 flames, 0x3C frames each; 0xF03C03 in NetBattle), from the panel ahead, 0x22 up; fire.
  - WindMan 0x8023652: toggles object 0x80AFB1A ([r5+0x60]). ThunderMan 0x80236B0 → 0x57 (0x80BB8A8): warps to a target
    panel the AI picks ([r7+0x16/0x17]), strikes (0x80A21D4), warps back. MetalMan → 0x66 (0x80BD0B8), JunkMan → 0x6F
    (0x80BD858), AquaMan → 0x52 (0x80BDBA6), WoodMan → 0x6B (0x80BE4B0, callback 0x80B9C79): not decoded yet.
  - SearchMan → 0x3C, ProtoMan → 0xA variant 2, NumberMan / MegaMan → 0x25 param 0x23C (not used: the app has them from
    BN5 / BN6).

## Sprites

- Battle: category 8 (category table 0x802B374 → list 0x802B3F4), ids from 0x80196BC: Roll 1, GutsMan 2, WindMan 3,
  FireMan 5, ThunderMan 6, MetalMan 9, JunkMan 10, AquaMan 11, WoodMan 12, StarMan 26, IceMan 30, PlantMan 32, Bass 33.
  All uncompressed with the player's animation layout (19–20 animations). Hashes in data/registry.json (bn45 …).
- Net sprite and mugshot: id by partner index from 0x8021AAC (copy 0x806D7D8): 17 18 19 2B 30 26 2F 1B 27 2C 31 28 1E 20 24
  34 32 40 38 1C 41 3F 39; net list 0x802B76C, mugshots 0x802B8FC. Palette 0 (variation table 0x806E830 has none of them).

## App choices

Charge time: MegaMan's (the game has none: the AI fires). Damage (owner, 0.339.1): base 2 × the game's value, step a third of
that rounded to 10 (10–20), base + step × level (BN6 Link rule, level = Attack + 1). Face crop [2, 12]. Chip line name: the Navi's name (the game names none).
