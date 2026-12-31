# BN2 and BN1 Navi chips, and Catcher (US ROMs, 31 Dec 2026)

The 46 chips listed since 0.393.0 without an attack. Code: src/battle/navichips12.mjs (Navi chips), chips123.mjs `catcher`. Every value below is from the chip's own code unless marked.

## Where they are
- BN2 family 24 (0x80C3100): sub → (event type, version) at 0x80C3078; type table 0x8006A80. Shell: dim, name, MegaMan hidden (0x80C8348), 0x1E, the t1 object at MegaMan's panel, MegaMan back (0x80C8386), 0xF.
- BN1 family 16 (0x8058122): sub → type table 0x80063E0. Shell: name, MegaMan out, 0x3C, the t1 object, 0x1E (BombMan, MagicMan 0xA first), back.
- Effects: BN2 t4 0 records 0x80BA1CC, BN1 0x807B4E4 (sprite, animation). A hit's effect lands up to 15 px off (0x800100E).

| Chip | t1 | Attack objects |
|---|---|---|
| AirMan | 0x1F 0x8093714 | t3 0x3C tornado: 0x22 wait; 4 / 3.3 / 2.9 px a frame by row (0x8093924) |
| QuickMan | 0x1E 0x80934D8 | t3 0x3B boomerang, 8 px, 40 px up, there and back |
| CutMan | 0x1D 0x8093298 | hit on the panel ahead, animation 0xB frame 2, 3 frames |
| FreezeMan | 0x43 0x809EBF8 | t3 0x6E version 1, 8 icicles 0x14 apart; target 0x809EEF8 (most HP) |
| SnakeMan | 0x2A 0x80965C8 | t3 0x48 snakes from holes (0x80968C4), then his own strike (0x8096A86, frames 0x8096870) |
| GateMan | 0x4C 0x80A173C | t3 0x82 versions 3–5: 3 / 4 / 5 soldiers, 4 px |
| PlanetMan | 0x47 0x809FDE8 | t3 0x80, four planets, 0x28 wait, 2 px |
| PharaohMan | 0x3C 0x809C78C | t3 0x66 coffin: laser t3 0x61, Ratton t3 0x55 (100), cube t3 0x62 (100); odds 0x80B30C8 |
| StoneMan | 0x1E 0x8061C70 | t3 0x26 version 1, 3 × (3 / 4 / 5); damage counted per panel and dealt at the end (0x8061E9C) |
| IceMan | 0x1D 0x8061A64 | t3 0x2B in three rows, 30 frames a panel |
| SkullMan | 0x2F 0x8067970 | t3 0x30 (0x80 flag: 0x30 wait, no marker) |
| ColorMan | 0x3A 0x8069BC8, dolls 0x3B 0x8069D6C | t3 0x10 records 4 / 5, trail t4 5 records 7 / 8 (0x1E frames) |
| SharkMan | 0x3D 0x806A324 | the fins are the attack, 5 / 7 / 9 px |
| BombMan | 0x4B 0x806DE2C | t3 0x57 bomb, t4 0x4A explosion, spreading on its 8th frame |
| MagicMan | 0x4A 0x806DC38 | t3 0x56 fire, a panel every 0xF; virus battles only: 1 in 4 a 1000 hit (0x807A9A8) |
| Catcher | family 38 0x80882A0 | t3 0x67: ChipsHeld (+0x1A) taken (0x8083060); no damage. The code gives MegaMan nothing for it |

## App choices, not from the code
(Checked in the running games since: 2026-12-31-real-game-check.md.)
- SnakeMan may strike from MegaMan's own panel (MegaMan is away then).
- PharaohMan's cube breaks if someone stands under it. The shared cube states were not followed for that case.
- MagicMan's "virus battle" is read as: no Navi among the enemies.
- BN1 IceMan's hit has kind 0x16; what it adds to a hit was not traced, so it only damages.
- SkullMan with no enemy left drops on a random enemy-side panel; BN1 also uses a random panel there.

## Noted for later (both done in 0.478.0)
- AquaTowr and WoodTowr (0.402.0) step every 15 frames. The towers' rise is 3 frames for fire only, 20 for aqua and 10 for wood, so they should step every 32 and 22.
- The ROM check "every named map of the merged BN1–BN6 net is reachable" fails on `bn4:81-1` (BN4 Comp 81-2) here and on 0.474.0, 0.475.0 and 0.476.0 alike. Not looked into yet.
