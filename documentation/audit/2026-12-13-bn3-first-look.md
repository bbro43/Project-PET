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

## Owner decisions (13 Dec 2026)

- Only the 15 BN3-only bosses come in (GutsMan, MetalMan, ProtoMan, Bass stay as their newer versions).
- StarMan gets an app-made star attack for his charge (he has no boss in BN1–6).

## Code navigation (Blue)

- Object spawners object_spawnType1 / 3 / 4 at 0x800304C / 0x8003084 / 0x80030D8 (matched to BN6), dispatch tables: type 1
  0x800369C (104), type 3 0x80038C4 (179), type 4 0x8003C18 (39) — the BN4 layout (t1 0x8003A24 / t3 0x8003C40 / t4 0x8003F78).
- sprite_load 0x80026C4 (r0 ?, r1 = category × 4, r2 = index; LZ77 entries decompressed on load). Code shape matching: 204
  functions named from BN6, 161 from BN4 (tools/re/sigmatch.py) — BN3's code differs more than BN4 / BN5's.
- Boss Navi objects, found by their category-2 sprite loads (two type-1 objects each — the battle Navi and its Navi chip —
  plus their type-3 / type-4 attack objects):

| Navi | sprite | type-1 objects | attack objects (type 3 / 4) |
|---|---|---|---|
| FlashMan | 0 | 2, 3 | t3 0xF, 0x10, 0x11 |
| BeastMan | 1 | 0xB, 0x10 | t3 0x1D |
| BubbleMan | 2 | 0x12, 0x14 | t3 0x25, 0x26, 0x28; t4 0xD |
| DesertMan | 3 | 0x26, 0x28 | t3 0x47, 0x48, 0x4B |
| PlantMan | 4 | 0x2C, 0x2E | t3 0x54, 0x56, 0x57; t4 0x14, 0x15 |
| FlameMan | 5 | 0x38, 0x3B | t3 0x66, 0x67; t4 0x1C–0x1E |
| DrillMan | 6 | 0x32, 0x37 | t3 0x5D, 0x5E, 0x60, 0x63–0x65; t4 0x19 |
| Alpha | 7 | 0x62, 0x63 | t3 0x9D |
| Punk | 11 | 0x43, 0x45 | — |
| KingMan | 12 | 0x3E, 0x41 | — |
| MistMan | 13 | 0x47, 0x4E | — |
| BowlMan | 14 | 0x51, 0x52 | t3 0x87, 0x89–0x8B |
| DarkMan | 15 | 0x58, 0x5B | t3 0x9A |
| JapanMan | 16 | 0x60, 0x61 | t3 0xA3 |
| Serenade | 17 | 0x65, 0x67 | t3 0xB0, 0xB1 |

(GutsMan t1 7, 0xA, 0x42; ProtoMan 0x53, 0x55, 0x5A, 0x5C; MetalMan 0x19, 0x1C; Bass 0x59, 0x5D–0x5F — not brought in.)

## Next

1. BN3 code navigation: the object tables (t1 / t3 / t4 as in BN4), the enemy data table (HP, element) and each boss's AI
   entry — function matching against BN4 where the code is shared.
2. Bosses one by one (stats, AI, attacks, sounds), as BN4 / BN5 were done.
3. PlantMan's charge from his BN3 attacks; IceMan's from BN1 (BN1 sprites decode with the same reader).
