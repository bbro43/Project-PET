# BN5 / BN4 content not yet in Project PET (inventory, 30 Nov 2026)

Owner request (30 Nov 2026): before playable Navis, add every BN5 and BN4 boss Navi, the chips unique to BN5 then BN4,
and every unique virus. Owner rule already in force: newest game first, only items not already covered by a newer game.

Sources (read from the US ROMs, names only; nothing extracted is committed):

| What | BN5 (Team ProtoMan; TC same unless noted) | BN4 (Red Sun) |
|---|---|---|
| ChipData (0x2C a chip) | 0x801E214 (getter 0x801DF10) | 0x80197EC (field layout differs from BN5 / BN6) |
| Chip names | archives 0x8734DC8 + 0x87357FC (terminator 0xE6) | archives 0x87481D8 + 0x8748C14 (terminator 0xE5) |
| Enemy names | archive 0x873ADF8 (235) | archive 0x874A780 (253) |
| Navi names | archive 0x873B6BC (145) | in the enemy archive (Roll … KendoMan) |

## Boss Navis (not in BN6)

BN5 (16, plus 3 dark variants): GyroMan, SearchMan, NapalmMan, MagnetMan, Meddy, ShadowMan, NumberMan, KnightMan, ToadMan,
ShadeMan, BlizzardMan, CloudMan, CosmoMan, LarkMan, GridMan, Nebula Grey; Dark ProtoMan, Dark Colonel, Dark MegaMan.
Already in from BN6: ProtoMan, TomahawkMan, Colonel, Bass (BN5's own versions not added under the newest-first rule).

BN4 (not in BN5 / BN6, 16): Roll, GutsMan, WindMan, FireMan, ThunderMan, MetalMan, JunkMan, AquaMan, WoodMan, TopMan,
BurnMan, ColdMan, SparkMan, LaserMan, KendoMan, VideoMan; Duo to be located. SearchMan, NumberMan, ShadeMan, ProtoMan and
Bass come from BN5 / BN6.

## Virus families (not in BN6)

BN5 (25): Powie, Bugtank, Handi, Dominerd, MetFire, Shakey, NinJoy, Lark, BomBoy, Zomon, CanGard, Drixol, Batty, Skarab,
Draggin, Whirly, Marina, Flashy, Eleogre, Cactikil, WuNote, Appley, BigBrute, TinHawk, Bladia.
Shared with BN6 (kept as BN6): Mettaur, Trumpy, WindBox, Catack, Champy.

BN4 (not in BN5 / BN6, 16): VolGear, Billy, Gaia, Spikey, Shrimpy, Boomer, MagTect, Melody, Dharma, Kilby, Weather, Spidy,
CirKill, Moloko, Walla, Elmperor.

## Chips

By name, 201 BN5 chips aren't in BN6 and 226 BN4 chips aren't in BN5 / BN6.

Recount, 1 Dec 2026 (BN4 chip name archives 0x87481D8 / 0x8748C14 against data/bn6-chips.mjs + data/bn5-chips.mjs): of the 225 BN4
names, 16 are the Double Souls and 19 Navi attack or Soul ability names (DarkLase, GearChng, CannMode, FirePlus, …) kept in the same text
table, 3 are blanks, 52 are the BN4 Navis' own Navi chips (GutsMan … VideoMan, three tiers), and about 30 are BN5 / BN6 chips under other
names (GunSol = GunDelS, Invis = Invisibl, AirHoc = AirHocky, Atk+10 / Navi+20 read with an unmapped '+', numbered CircGun / Boomer /
Meteors / NumbrBl / Thunder, TimeBomb, …). That leaves about 100 entries in about 57 families (1–3 numbered versions), Dark Chips and
Program Advances included. The original count: That count includes renames of chips BN6 has
(e.g. AirHoc / AirHocky, Guard1 / Guard), the Navi chips that come with each new Navi (GyroMan, GyroMan SP / DS, …), and
BN4 entries whose names don't line up with its table yet. Each will be checked by its attack family, not its name, before
it's added.

## Order

1. BN5 boss Navis (ROM AI via the BN5 attack jump table 0x80EB42C), then BN4 boss Navis.
2. BN5 chips (each new Navi's chips go in with that Navi), then BN4 chips.
3. BN5 virus families, then BN4.
