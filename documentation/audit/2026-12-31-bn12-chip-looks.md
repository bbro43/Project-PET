# BN1 / BN2 chips: looks, frames and rules against the running games (31 Dec 2026, app 0.479.0)

Method: the supplied BN1 and BN2 ROMs run in an emulator (mGBA). For each of the 134 BN1 / BN2 chips the games' own sprite records (sprite, animation, position, palette) and the enemies' HP were read every frame, and the pictures were put side by side with the app's. Numbers only are kept here; no art is in the repo. Frames count from the button press.

## Rules corrected

| Chip | The game | The app before |
|---|---|---|
| All swords | BN4, BN5 and BN6 code: a timer from 0x15, the hit area opens at 0xC (BN6 0x80EB8BC, 0x80EB940), 9 frames in. BN2 measured: hit on frame 9 after the press; BN1's slash also comes on frame 9. BN3 taken as those (not measured) | Hit and slash on the first frame |
| BN6 FireSwrd, AquaSwrd, ElecSwrd, BambSwrd | The slash takes palette sub − 11 (0x80EB9A0) | Plain slash |
| MagicMan | Deletes in battle kind 0 (0x807A9A8): viruses and SP ghosts of the net, not bosses (kind 5) | No Navi at all |
| BN1 Navi chips, PwrCanon, Drain | Damage lands together as the freeze ends | At each hit |
| PwrCanon | Bursts 3 × 3 round the first enemy in the row, 200 each | That enemy only |
| Dynamyt1–3 | A blast down each line, a panel every 8 frames | A whirl on the first panel |
| AquaBall, ElecBall, HeatBall | Wait in front of him to frame 65; popping, they hit every enemy on the field | Moved at once, hit one enemy |
| LavaDrag | Only rises from a hole on the panel ahead; on floor the gate breaks | Always |
| MagLine, LavaLine, IceLine, GrassLne | All six panels, people on them or not | Skipped taken panels |
| Twister, Blower, CrossGun, BubCross, HeatCros, Heater, Mindbndr | Hits start at 14, 14, 8, 7, 7, 5, 7 | 4 to 12 frames early |

## Looks corrected

The chips' own arms (bows, fans, fire arm, pick, hammers, element blades, PwrCanon's cannon), muzzle flashes, bursts, hit sparks, bombs, clouds with rain, sensor and dynamite signs, meteor crashes, ElecAura's glow with its 100, StoneBod's and the Buster chips' green shimmer, and the puff of a chip that can't be used (no throw pose). Objects keep moving during the time stop.

## Not the same

- MegaMan is BN6's, so his poses differ a little from BN1's and BN2's.
- The app dims the field in a time stop as BN6 does.
- IronBody and StoneBod are grey filters, not the games' palettes.
- Not tested: sound, a real phone.
