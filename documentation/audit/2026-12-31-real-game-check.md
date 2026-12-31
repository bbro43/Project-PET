# 31 Dec 2026: the BN1 / BN2 chips against the running games, chip stress test, net links

The BN1 and BN2 ROMs were run in an emulator (mGBA, local only; nothing of it is in the repo). A battle was started with chosen enemies and a folder of one chip, and every
frame's objects, poses, panels and HP were logged, then compared with the app's engine on the same layout.

## Navi chips (15 Navis)
- 360 random layouts (24 a Navi: 1–3 enemies, any panels, MegaMan anywhere on BN2). Who is hit and for how much: 356 agree outright. The other 4 are dice: 2 StoneMan layouts came up with more
  seeds; the 2 FreezeMan ones were checked icicle by icicle (all 192 follow the app's rule).
- Timing: hits, poses, leaving and end now land on the game's frames for the BN2 Navis (before: 1–19 frames off; FreezeMan waited 20 too long, QuickMan's boomerang turned 2 late).
  BN1's poses agree too; SharkMan, ColorMan, BombMan, MagicMan and StoneMan end within 15 frames.
- Found: SnakeMan treats MegaMan's own panel as taken. Fixed.

## The calls made in 0.477.0
| Call | Result in the running game |
|---|---|
| Catcher: the enemy's chip goes, MegaMan gets nothing | Right. His record doesn't change, and the battle result is the ordinary one |
| IceMan only damages (hit kind 0x16) | Right. A Mettaur acts again on the same beat as after StoneMan; the kind draws the ice burst |
| PharaohMan's cube breaks on someone under it | Right: 100 damage, then it is gone |
| MagicMan's instant delete: 1 in 4, not on Navis | The odds are right (14 of 48). The game checks the kind of battle (0x807A9A8: kind 0, ordinary battles), not the enemies; story bosses are kind 5. Since 0.479.0 the app does the same: viruses and SP ghosts met on the net can be deleted, a boss Navi never |
| SnakeMan may strike from MegaMan's own panel | Wrong, fixed (above) |

Since 0.479.0 BN1's time-stop damage lands together as the freeze ends, as in the game (Navi chips, PwrCanon, Drain).

## BN1 towers (FireTowr, AquaTowr, WoodTowr)
A step takes 16 / 33 / 24 frames (the app had 15 for all). It rises for 3 / 20 / 11, hits the frame after, stands 13 with its panel lit, and stops on the first enemy (the app's went on).
Fire keeps burning behind it for 0x78 frames; water and wood sink. A turn toward MegaMan's row is taken a step late.

## Stress test
- Engine (tools/stress_chips.mjs): 973 chips × 12 scenes = 11,676 battles, and 4,005 more with each of the 89 Navi choices: no crash, no stuck time stop, nobody left away.
- Drawing: every chip through the real renderer with the ROM art, 124,578 frames, logging every animation asked for: no error, none missing (BlkBomb, BugBomb, LilBolr and VDoll use their standing
  picture in the air, and DarkBomb's hand is empty after the throw, on purpose).
- Found: the orange placeholder ring, meant for play without a ROM, was drawn over most chips' own art, and BigBomb and many blasts had nothing but the ring. BN6's effect table
  (0x80E0398) and bomb code (0x80C5CE2 → 0x801BD3C) give the real ones: effect 0 (sprite 0x14/0x00) on every panel covered, effect 1 (sprite 0x14/0x02 animation 0) where there is no floor.

## Net links
The ROM check stopped at its first failure (`bn4:81-1`), which hid more. The check's cell grid also differs from MegaMan's own movement, so each case was tried with his movement:
- BN4 Comp 81 (waterway): the links to 81-2 and 81-4 stood on platforms only the story's machinery reaches. Now on walkway ends; 81-4 is entered from 81-3.
- BN2 Den Square's link to Comp 80 and Koto Square's to Comp 85 stood inside the walled dome in the middle. All six links there are now on the circuit panels.
- BN2 Comp 80-2 had no way in, and Comp 85-4, 85-5 and 85-6 had no link.
- BN4 Comp 80: Town Area 1's own warp leads to a platform only the story joins to the rest; the link to Comp 80-2 now stands there, and that map's own warp leads to the rest.
- BN2 Net 90-6, 91-5 and 91-6: see-through floors counted as holes; MegaMan could hardly move.
- 258 maps are reached with MegaMan's own movement. The test now runs to the end and passes, without its old exemption for BN4 Comp 80-2; a second one walks the changed maps with MegaMan's movement.
