# BN4.5 (Rockman EXE 4.5 Real Operation, Japan) — first look

ROM: game code BR4J, SHA-1 f89ef4ca8ec1823eb75fa184f2d0f9e66cc78a59 (owner's copy). Read on device only; nothing
committed. No public disassembly: offsets below were found by matching BN4's code and data shapes.

- Sprite categories: table 0x802B374 (BN4: 0x802793C, same code; sprite_load literal at 0x80021E4).
  - 1 (0x2B3A0, 21): viruses. 2 (0x2B3F4, 34): Navi battle sprites — 19-sequence player-style sprites; index = the
    partner Navi number (name list below) for 1–12 and 16 by eye; 13 / 14 are the two unnamed slots; 15 (StarMan) and
    17–33 still to be matched (some look like other palettes / variants).
  - 3 (0x2B47C, 79) and 4 (0x2B5B8, 86): attack effects (StarMan stars, IceMan's snowman, PlantMan's flowers, …).
  - 5 (0x2B710, 23): hit / burst effects. 6 (0x2B76C, 68): overworld characters (NPC sprites; same format as BN4's
    0x8027CE8). 7 (0x2B87C, 32): battle objects. 8 (0x2B8FC, 68): mugshots.
- Overworld sprites with all 8 directions (category 6): 0x17 MegaMan, 0x18 Roll, 0x19 GutsMan, 0x1B ProtoMan,
  0x1C AquaMan, 0x1E WoodMan, 0x26 FireMan, 0x27 NumberMan, 0x28 IceMan, 0x2B WindMan, 0x2C MetalMan, 0x2F StarMan,
  0x30 SearchMan, 0x31 JunkMan, 0x32 ShadowMan, 0x34 ElecMan, 0x38 NapalmMan, 0x39 Bass, 0x3F PlantMan, 0x40 KnightMan,
  0x41 ThunderMan (identified by eye; WindMan / ThunderMan / MetalMan / AquaMan to be confirmed from the game's own
  Navi → sprite table).
- Partner Navi names: text archive 0x778A4C (from the English patch's source, which labels Japanese offsets): 0 MegaMan,
  1 Roll, 2 GutsMan, 3 WindMan, 4 SearchMan, 5 FireMan, 6 ThunderMan, 7 ProtoMan, 8 NumberMan, 9 MetalMan, 10 JunkMan,
  11 AquaMan, 12 WoodMan, 13–14 unnamed, 15 StarMan, 16 ShadowMan, 17 KnightMan, 18 NapalmMan, 19 IceMan, 20 ElecMan,
  21 PlantMan, 22 Bass.
- A 23-entry byte table at 0x8000D18 maps the Navi number to 0–21 (13–15 share 13); use not yet known.

Next: the Navi → battle / overworld sprite tables and each partner Navi's buster, charge attack and specials from
BN4.5's code (traced with tools/re against BN4).

> Correction (0.338.0): the by-eye net sprite ids for ThunderMan, AquaMan, StarMan, IceMan and ElecMan were wrong; the game's table 0x8021AAC gives them (2026-12-12-bn45-partner-navis.md).
