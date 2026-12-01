# BN5 Chaos Unison — audit (Team ProtoMan US)

Evidence: the BN5 Team ProtoMan (US) ROM, read function by function (addresses below are that ROM's). Where a Dark Chip
runs code the app already follows from bn6f, the BN5 and BN6 functions were compared instruction by instruction
(bl targets and pool addresses masked); only the differences listed were found.

## How the game enters it, and the app's part

- AIData +0x12 is the Chaos flag. 0x800DCA0 clears it when a Soul loads; 0x8012170 sets it 10 frames into the unison and
  zeroes +0x6C (the Chaos use count). The Soul ability table 0x801CA1C byte 5 (→ +0x11) is the Chaos attack id.
- In the game the player makes a Chaos Unison by giving a Dark Chip to a Soul Unison. The app has no Soul Unison
  turns, so (owner decision, 30 Nov 2026) a **ChaosUnison Plus Part** does it, like the Gregar / Falzar Beast parts: it must
  be on the grid with one of BN5's twelve Soul parts. Alone, two of it, or with a Cross, a Beast, a BassCross or a BN4
  Soul it gives the "cannot be executed" error.

## Charging and the release

| Item | ROM | Value |
|---|---|---|
| Charge time | 0x801065C → 0x801CA6C [id × 10 + min(uses, 4) × 2] | 40 / 60 / 90 / 120 / 150 (DrkRecov 0x36, DarkMetr 0x37: 70 / 90 / 110 / 130 / 150); Charge level not used |
| Level | 0x80106BC | min(uses, 2); navi stat 0x2C = 6 (MeddySoul) → 2 |
| Window | 0x80105F8, table 0x8010650 | while +0x1D = 2 and +0x1E = 2: +0x1C = (+0x1C + 1) mod T; +0x1F = 2 if under the 2nd byte, else 0. [42, 21, 12, 42], [36, 12, 9, 36], [27, 9, 9, 27] |
| Aura | t4 0x8, 0x80E0DD4 / 0x80E0EA4 | sprite 0x14/0x1C (0x14/0x08 outside Chaos); animation = charge state, at full charge +0x1F + 2 |
| Release | 0x8010858 | full: +0x1F = 2 → AIData +0x44 flag 0x8000, else 0x10000 |
| Success | 0x80F034E | uses + 1 (≤ 4); 0x800F338 → init table 0x800F370 [+0x11] → 0x800FE78(chip id) |
| Failure | 0x80F0382 → family 0x39, 0x80EF188 | AIData +0x48 0x20000 (hit reactions skipped, 0x8017C44); animation 1 for 0x17 frames; at 9 left t1 0xA; then sound 0x8E, invincible 120 (0x8017432) |
| Failure's copy | t1 0xA, 0x80BA71C | his Soul sprite, palette by navi stat 0x29 (0 → 1), 10 px a frame forward for 4 frames, still 10, animation 4 for 4 |
| Chaos ends | 0x800F2A6 / 0x800F2D6 | attack kind 6 (the failure) clears +0x12; the Soul stays |

0x800FE78 loads the chip from ChipData 0x801E214 (0x2C bytes): Unk_06 = 0, Unk_04 = 0, the chip's family / subfamily /
params / damage, and records no use. No form bonus and none of 0x800FF48's doubles apply.

## The Dark Chips by Soul

| Soul | Id | Chip | Damage | Code |
|---|---|---|---|---|
| ProtoSoul | 6 | DrkSword 0xBC | 400 | family 0x13 sub 6, area 0x80EBF8C [6] = 0x11 — as BN6 |
| GyroSoul | 0x39 | DarkTorn 0xC5 | 50 | family 0x22 sub 3 → 0x80CAE7E: offsets 0x80CAED8 [min(flinches, 3)] from 2 ahead; t3 0x31 kind 3 (palette 3, every 4 for 0x20, no panel element) |
| SearchSoul | 0x30 | DarkCirc 0xBB | 300 | t4 0x5E → t3 0x89 / 0x8A = BN6 CircGun (sprite 0x10/0x22), params [2, 7, 1]: 7 marks, palette 1 |
| NapalmSoul | 0x37 | DarkMetr 0xC3 | 100 fire | t4 0x46 (0x80E5888), real time: 10 + 2 × min(flinches, 3) meteors, at once then every 10, each on a random living enemy (0x80E596A); t3 0x56 Param1 4: collision 0x2B, shake, panel breaks |
| MagnetSoul | 0x35 | DarkThnd 0xC1 | 200 elec | family 0x20 = BN6 Thunder, params 1, 0xC, 0x10 (0x19: hit sound) |
| MeddySoul | 0x36 | DrkRecov 0xC2 | heal 1000 | family 0x17 sub 8, 0x80EC4B8 [8] |
| ColonelSoul | 0x3A | DrkSonic 0xC6 | 0 | t4 0x4A → t3 0x78 kind 4: box 100 HP, 0x960; ready 0x1E, plays 120 (sound 0x14A), each play a 0-damage status 0x11 hit (paralysis 120) on every enemy (0x80D5502), rests 120 |
| ShadowSoul | 0x31 | DarkInvs 0xBD | 0 | t4 0x18 (0x80E22EC): 600 frames of the folder AI (0x802C110, 0x802B4AC) |
| NumberSoul | 0x32 | DarkPlus 0xBE | +50 | family 0x1A sub 3 (0x800E198): +50 to the next attack chip in hand when Unk_0D is set, else the pop |
| TomahawkSoul | 0x33 | DrkLance 0xBF | 400 wood | family 0x1A sub 4 → t3 0x4F = BN6 Lance (Param1 1: collision 0x25) |
| KnightSoul | 0x38 | DarkDril 0xC4 | 100 | family 0x4F sub 1: Unk_0D = 60, hold 70; drill t3 0x71 every 12 for 24 |
| ToadSoul | 0x34 | DarkWide 0xC0 | 300 aqua | family 0x25 sub 2 → t3 0x3B = BN6 WideShot: 7 px a frame (0x80CC880 [9]), pierces, palette 1 |

"Flinches" is battle byte 3 of MegaMan's side (0x203E540), +1 in each of his three hit-reaction states (0x80141B4,
0x8014272, 0x8014376).

## Labelled approximations

- DarkInvs: the 600 frames and the auto flag are read; the folder AI (0x802B4AC, folder 0x2034C20) is not followed step by
  step — here he uses a random attack chip of his folder each time (inferred).
- DarkPlus: AttackVars Unk_0D is whatever the attack before left; taken as set (the boost) (inferred).
- The failure copy's palette assumes navi stat 0x29 = 0 in a Soul (palette 1).

## Look (0.178.1)

0x800DD94 picks MegaMan's palette: with navi stat 0x29 = 0 and a Soul (stat 0x2C ≠ 0) it is 0, or 2 when AIData +0x12
(Chaos) is set; with AIData +0x48 flag 0x200 (DarkInvs's auto mode) it is 1. The sprite itself stays category 0, index TF
(0x800DA3A). The HUD's emotion-window palette also moves by 0x160 in Chaos (0x801970C); the app has no emotion window in
Souls, so that part is not drawn.

## Owner rule (0.179.0)

The app leaves out the release window (0x80105F8) and the failure (family 0x39): a full Chaos charge always takes the
0x80F034E path. Chaos lasts the whole battle, as the Beast forms do. The game's values above stay as the record.
