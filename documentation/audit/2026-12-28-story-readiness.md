# Story readiness audit, 28 Dec 2026 (app 0.473.0, story engine 1.18)

Read from the player's own US ROMs with the app's decoders; no ROM data here, only IDs.

## Life Virus (BN1 t1 0x39; `app:navi/LifeVirus`; src/battle/navis1.mjs), unchanged
- 1000 HP, no element, stands on column 5, row 2 (his sprite covers more; he occupies one panel) and never moves.
- Cycle: 420 frames charging behind the aura; then one attack (171 frames, no aura); then again.
- Attacks, 200 damage each. Beam: MegaMan in his row, along the row. Blast: another row, columns 2 and 3. Meteor (below 500 HP: 1 in 4, or always from the back column in
  another row): all of column 3. The back column in another row is hit by none of them.
- Aura: any hit under 100 is absorbed; 100 or more breaks it and is absorbed too. It comes back only with the next charge.
- Vulnerable: after the aura is broken until the next charge, and during an attack.
- The app flinches him as any Navi: a flinching hit during an attack ends it, and he charges behind a new aura at once, so usually one chip lands per opening.
  Whether BN1 does this is not verified. `foe.steady` turns it off for one story encounter.
- AreaGrab takes column 4; his own column's free panels can go too, his panel can't. After one AreaGrab every sword reaches him (Sword and WideSwrd 80, LongSwrd 100). Without it only LongSwrd (from column 3) and StepSwrd reach.
- Order of layers with a story shield: aura, shield, HP.
- Art: battle sprite, aura, charge glow, beam, blast, meteor (BN1). No map sprite; the Net shows his battle sprite standing.

## Map poses (`anim`, src/story/poses.mjs)
| Character | Net / map sprites | Poses |
|---|---|---|
| MegaMan | bn6/55, bn5/48, bn4/64 | ready 41–44, brace 46–49, buster 51–54, hurt 57, prone 58, thrown 60, fallen 61, kneel 65, leap 67, crouch 70 (all bn6/55) |
| ProtoMan | bn6/59, bn5/52, bn4/68 | ready bn5 41–44, guard bn5 46, slash bn5 51–54, signal 55, hurt 56, fallen 57; kneel bn6 44–45; prone bn4 27 |
| GutsMan | bn6/57, bn5/50, bn4/66 | ready / punch bn6 41, bn5 45, 46 |
| Roll | bn6/56, bn5/49, bn4/65 | ready bn6 41, bn5 45, 46 |
| Glyde | bn6/58, bn5/51, bn4/67 | ready bn6 41, bn5 46; prone bn4 12 |
| NumberMan | bn3/71, bn4/80 | none: standing only |
| Lan | bn6/0, bn5/0, bn4/0 | prone 34, thrown 40, sit 41–42, shock 43, fallen 44 (bn6); rise bn4 34; run 16–23 is his skating |

Walks: MegaMan and Lan have eight; ProtoMan eight in bn5/52, diagonals only in bn6/59. Roll, GutsMan, Glyde and NumberMan have no walk here: the app steps their standing frames. (Roll walks in BN1 and BN2: 2026-12-28-map-animations.md.)
Glyde: mugshots bn6 58, bn5 51.

## Effects (`fx`): bn6 objects 5/0, 5/1, 5/2, 5/4, 5/5, 5/7, 5/8, 5/20, 5/21, 5/31, 4/50, 4/59, 4/60, 7/0, 7/4
No sequence of Lan being digitized was found in the seven ROMs; `vanish: digitize` uses the Navis' own beam and ring on him.
