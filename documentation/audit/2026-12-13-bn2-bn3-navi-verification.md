# BN2 and BN3 boss Navis checked against the game code (13 Dec 2026)

What was checked, for all 9 BN2 and 15 BN3 bosses:

- counter windows: every write to the object's counter field ([r5+0x30]), including writes made by an attack object on its owner ([r1+0x30] via [r5+0x4C])
- the heights (z, [r5+0x3C]) of the bosses and their attack objects
- the facing (flip) of the bosses and their attack objects
- the boss steps that leave the field

How:

- A walker follows each boss object's code: its functions, jump tables and state lists. It records counter writes, z writes, flip calls (BN2 0x800252A, BN3 0x8002D9E) and sounds.
- The same walk ran on every attack object (t3) the app draws. A t3 init with no z write has z 0.
- Flip is read with the object's side, which is 1 for the enemy. `side ^ 1` and `1 − side` give 0 (the sprite as stored, facing left in the app). A plain `side` gives 1 (mirrored).

## Counter windows

- **BN2 has no counter hits.** In the whole BN2 code [r5+0x30] is written only by the shared framework (0x8083078–0x8083100: status timers 180 / 300; 0x80832F8 the countdown), never by a boss. Removed: QuickMan's slash, CutMan's head cut and Gospel's CutMan copy.
- BN3: 26 counter writes found across the 15 bosses and their parts. The app now matches all of them:
  - DrillMan: the missing window was added. 10 frames, at the 8th frame he stands on the first tower panel (0x80C3928).
  - Punk, Screw Crusher: it starts with frame 6 for 9 frames, then sound 0x133, collision and window 10, then the roll (0x80C8F78). Before, it went straight to the ball with sound 0xBD and no window.
  - Punk, smash: the window opens at the end of frame 4's 25 frames (0x80C9612), not when he appears.
  - Alpha: the spear (t3 0xA4, 0x80EC170) waits 10 frames after it is made, then opens window 10 on Alpha and reaches out. The spear and core frames 13 / 15 are 10 frames later than before.
  - Already right: FlashMan 2, PlantMan 3, BeastMan 2, BubbleMan 2, FlameMan 1, KingMan 1, MistMan 1 (+ the genie's 20), BowlMan 2, DarkMan 1, JapanMan 2, Serenade 1, Alpha head 2 + rocket 1. DesertMan has none.

## Heights and facing

### BN2

| Object | Game | Was |
|---|---|---|
| CutMan rolling cutter t3 0x20 | z 20, flip = side (mirrored) | z 16, not mirrored |
| QuickMan / Gospel boomerang t3 0x1A | z 40 | z 20 |
| Wind gust t3 0x2A (FreezeMan, Gospel, PlanetMan, PharaohMan) | z 0, flip = side (mirrored) whichever way it blows | z 8; mirrored only for Gospel / PlanetMan |
| GateMan gate shot t3 0xE version 1 | z 0 (table 0x80A7018 byte 3) | z 16 |
| PlanetMan planets t3 0x74 | z 16 | z 0 |
| PlanetMan satellite t3 0x79 | mirrored while moving right (0x80B5C08) | never |
| PlanetMan ring t3 0x16 | z 0 | z 12 |
| PharaohMan laser t3 0x61 | z 0 | z 16 |
| PharaohMan bomb t3 0x55 | z 0, 20 HP (shootable, 0x80B0108), 2.5 / 3.2 / 4 px a frame (0x80AFE50) | z 16, not shootable, 4 px |
| Gospel fire t3 0x96, pieces after the first | z −10 (0x80B9754) | z 0 |

Checked and already right: CutMan shot t3 0x21 (z 20), icicle t3 0x6E (80), FreezeMan / PlanetMan step waves t3 0x25 (0), snakes t3 0x42, pot t3 0x40, soldiers t3 0x82, Gospel bug t3 0x93 (16), drill t3 0x95 (40), big wave t3 0x94, shockwave t3 8, satellite (8), meteor t3 0x7C (16), flame t3 0x73, coffin t3 0x5F, cube t3 0x62 (100), AirMan tornado t3 0xD, fan shot t3 0xE version 0 (32), whirlwind t3 0xF.

### BN3

| Object | Game | Was |
|---|---|---|
| BubbleMan harpoon t3 0x28 | z 7 | 12 |
| DrillMan thrown drill t3 0x60 | z 0 | 8 |
| Alpha rocket t3 0xA6 | z 0 | 8 |
| BowlMan flying pins | z 0 | 10 |
| DarkMan ice t3 0x40, thunder t3 0x7E | z 0 | 8 |
| DarkMan bats t3 0x9A | z 0, flip = side (mirrored) | z 16, not mirrored |
| DarkMan meteors t3 0x9C | mirrored (flip = side at start) | not mirrored |
| JapanMan arrow t3 0xA1 | z 0 | 22 |

The rest matched. Neither game's boss bodies ever flip.

## Leaving the field (BN2 0x80837BC: collision off, z 160)

- **SnakeMan, pot:** after frame 3 he is gone (z 160, no collision, so shots pass through). Before, he stayed on the field blocking hits. He comes back at z 0 when MegaMan has been out of his row for 10 frames.
- **SnakeMan, lunge:** after the warp he stays up and out of reach for the 23 frames, then drops straight into the stretch. Before, he showed his rise at the target.
- **Gospel, drill:** right after the drill he leaves the field for 80 frames, then comes back down at home (frame 8, fading in). Before, he stayed and could be hit.
- **DrillMan, towers (BN3 0x80C3834):** the order now follows the game:
  1. 90 frames, then the towers.
  2. When the first tower ends he stands on its panel for 14 frames (hittable, counter window 10 at frame 8).
  3. He rises at 10 px a frame (out of reach past 60, gone past 160).
  4. 30 frames, a shake, 90 frames, 60 frames, then home. Before, he came back at home 60 frames after the towers.

## Not re-derived here

- **Movement and decision patterns.** These were decoded from the state lists when each boss was first added; this pass reread only the steps above.
- **Still candidate:** the BN2 items marked candidate in 2026-12-13-bn2-navi-ai.md (FreezeMan's field freeze, Gospel's fire rows, SnakeMan's lunge length, GateMan's summons, PlanetMan's orbit) and PharaohMan's curse effect (event 0x20, not traced).
