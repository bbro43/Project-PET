# BN3 first look (13 Dec 2026)

Owner plan (13 Dec 2026): import BN1–3; decode BN3; bring in only the **boss Navis**, then update the charge shots of the
playable Navis that still use MegaMan's (StarMan, IceMan, PlantMan).

## ROMs (import added in 0.348.0)

| Game | Code | SHA-1 |
|---|---|---|
| Battle Network | AREE | a4fbae389654a6611d0597b1e9109cbbd32a132f |
| Battle Network 2 | AE2E | 601b5012f77001d2c5c11b31304afafc45a70d0b |
| Battle Network 3 Blue | A3XE | 3d21905b6e860d39a00ba643779776de4c73c411 |
| Battle Network 3 White | A6BE | ff45038ae6d01cde4eae25a02dcb8bed29e07a6f |

## Sprites

- BN3 uses the **same sprite block format** as BN4–6: `src/rom/sprite.mjs` decodes BN3 blocks unchanged (BN1 too, from a
  first scan: its pointer lists at 0x8012698… hold valid blocks).
- Category table: Blue 0x8024764, White 0x802477C — 9 categories of 4-byte pointers (bit 31 = LZ77). Category 2 (Blue list
  0x8024830, White 0x8024848) is the **19 boss Navi battle sprites**, all LZ77 and byte-identical between versions:
  FlashMan, BeastMan, BubbleMan, DesertMan, PlantMan, FlameMan, DrillMan, Alpha, GutsMan, ProtoMan, MetalMan, Punk, KingMan,
  MistMan, BowlMan, DarkMan, JapanMan, Serenade, Bass (visual identifications). Registry keys `bn3<name>`
  (tools/re/bn3navis.py). Category 6 holds the overworld people / Navis.
- Text: BN3's charset is BN4's with lower case one lower (a = 37); the chip name table is at Blue 0x7043EC (u16 offsets).

## Corrections

- **StarMan is not in BN1–3.** He debuts in Mega Man Network Transmission (GameCube) and appears again in BN4.5 — neither
  is a ROM the app reads beyond BN4.5's partner data, which gives him MegaMan's kit. His charge shot can't come from a boss;
  it would be app-made (owner to decide).
- IceMan is a BN1 boss; PlantMan is in BN3 (category 2 / 4 above).

## Overlap with Navis already in the app

GutsMan, MetalMan (BN4), ProtoMan, Bass (BN6) are already boss Navis from newer games. By the newest-game-first rule the 15
BN3-only bosses are the new ones: FlashMan, BeastMan, BubbleMan, DesertMan, PlantMan, FlameMan, DrillMan, Alpha, Punk,
KingMan, MistMan, BowlMan, DarkMan, JapanMan, Serenade.

## Next

1. BN3 code navigation: the object tables (t1 / t3 / t4 as in BN4), the enemy data table (HP, element) and each boss's AI
   entry — function matching against BN4 where the code is shared.
2. Bosses one by one (stats, AI, attacks, sounds), as BN4 / BN5 were done.
3. PlantMan's charge from his BN3 attacks; IceMan's from BN1 (BN1 sprites decode with the same reader).
