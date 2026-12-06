# BN5 Liberation Mission Navis as Your Navi (owner, 5 Dec 2026)

Playable set from BN5: Team ProtoMan (ProtoMan, GyroMan, SearchMan, NapalmMan, MagnetMan, Meddy) and Team Colonel
(Colonel, ShadowMan, NumberMan, TomahawkMan, KnightMan, ToadMan). ProtoMan and TomahawkMan are already the BN6 Link Navis
(owner: BN6's versions). Owner rules for the rest (5 Dec 2026): MegaMan's baseline, grow through the Navi Customizer, no
Soul / Cross / colour parts; **no special chip part**; the charged attack's damage walks BN5's 7 steps by buster level.

## Where the game keeps them (BN5 US; Team ProtoMan addresses, Team Colonel within a few bytes, data identical)

- NaviIndex (NaviStats +0x29): 0 MegaMan, 1 ProtoMan, 2 GyroMan, 3 SearchMan, 4 NapalmMan, 5 MagnetMan, 6 Meddy, 7 Colonel,
  8 ShadowMan, 9 NumberMan, 10 TomahawkMan, 11 KnightMan, 12 ToadMan.
- Battle sprite: category 8 at 0x8032800 by NaviIndex (the same sprites as the BN5 boss Navis; Colonel = registry
  bn5colonel); animation slots line up with BN5 MegaMan's (= BN6 MegaMan's for the poses used).
- Default stats: 0x801D55F (TC 0x801D55B) + 16 × index, read by 0x80111BC — byte 0 HP/2, 1 SuperArmor, 2 FloatShoes, 3
  AirShoes, 4 UnderShirt, 8 BButton, 9 BPwrAtk, 10 B+Left (bytes 11–15 not decoded):

  | # | Navi | traits | B | BPwrAtk | B+Left |
  |---|---|---|---|---|---|
  | 2 | GyroMan | FloatShoes, AirShoes | 0x43 | 0x28 | – |
  | 3 | SearchMan | | | 0x3F | – |
  | 4 | NapalmMan | | 0x44 | none | – |
  | 5 | MagnetMan | SuperArmor, FloatShoes, AirShoes | | 0x26 | – |
  | 6 | Meddy | | | 0x3B | – |
  | 7 | Colonel | | | 0x46 | – |
  | 8 | ShadowMan | FloatShoes | | 0x24 | 0x0D |
  | 9 | NumberMan | | | 0x3D | – |
  | 11 | KnightMan | SuperArmor | | 0x10 | – |
  | 12 | ToadMan | | | 0x2E | – |

- Power-attack inits: 0x800F370 (TP). 0x30–0x3A are the Chaos Unison dark chips (0xBB, 0xBD–0xC6), not these Navis.
- Damage: 0x800EBC4 → 0x801D74F[dmg × 7 + 0x203C870[r5+0x16]] — a 7-step story counter, not buster level.
- Charge times: 0x801CA6C, halfwords [id × 5 + Charge] (found by the BN6 code shape at 0x801069A).
- Player AI attack tables: 0x80EADA8 by NaviIndex; attacks 0–6 are common, 7+ the Navi's own (MegaMan and ProtoMan have
  none). Net sprite / mugshot id: TP 0x40 GyroMan, 0x41 SearchMan, 0x42 NapalmMan, 0x43 MagnetMan, 0x44 Meddy; TC 0x46
  ShadowMan, 0x47 NumberMan, 0x49 KnightMan, 0x4A ToadMan. Mugshots: 0x80026C6 → TP 0x8032EF8 / TC 0x8032EFC.

## GyroMan (index 2) — 0.284.0
- Charge 0x28 (0x800F9D6): damage index 2 [20, 20, 20, 30, 30, 30, 30], charge [80, 75, 70, 65, 60]; attack 8 (0x80F0B6E):
  animation 0x11 for 4, then the tornado t3 0x1E (0x80C828C — the same object as GyroSoul's, BN5 t3 table 0x8003B80) on
  the panel ahead, sound 0x103; 0x1E, animation 0. The tornado: three steps 8 frames apart (0x80C82A2, offsets 0x80C82FC),
  region 0x4705FF01.
- B 0x43 (0x800FB92): on a solid panel the plain buster; over a hole (AirShoes) attack 0xA (0x80F0CAC): animation 0x15,
  sound 0xB9, a bomb t3 0x1C (0x80C7F94) on every panel holding an enemy (filter 0x4000000), damage Attack + 1; 0xA frames.
- Attacks 7 and 9 are his Navi chip's (0x80BAE8A), not reached from the buttons.
- FloatShoes + AirShoes pre-installed.

## The power attack's return value (0.285.0)
Each init in 0x800F370 returns the attack to run: a small number is the Navi's own attack in his table (GyroMan 8,
MagnetMan 7, Meddy 7, Colonel 7, NumberMan 7, ToadMan 8, ShadowMan 9, KnightMan 9, NapalmMan's B 7); a larger one is a
chip / Soul attack family (SearchMan 0x3B — SearchSoul's charge; ShadowMan's B+Left 0x3D).

## SearchMan (index 3) — 0.285.0
- 0x3F (0x800FB1A): damage index 4 [10 ×6, 15], charge [110, 105, 100, 95, 90], family 0x3B = SearchSoul's charged shot
  (scope on the nearest enemy, 5 shots). His own attacks 7 / 8 belong to his Navi chip.

## MagnetMan (index 5) — 0.285.0
- 0x26 (0x800F9BA): damage index 8 [40, 40, 40, 50, 50, 60, 60], elec, charge [70, 65, 60, 55, 50] → attack 7 (0x80F1158):
  animation 0xC for 5 (counter window 0xA); t3 0x63 magnet missile (0x80D26D4, Param1 4) 20 px ahead, z 0x10, 4 px a frame,
  turning toward its target's row at 0x26666 once level with or past it (0x80D2708); 0x1E. The target is AttackVars +0x2C,
  which the init clears; the app aims at the nearest enemy ahead (unconfirmed). The missile's own HP is not modelled (enemies
  don't shoot it here). SuperArmor, FloatShoes, AirShoes pre-installed.

## Meddy (index 6) — 0.285.0
- 0x3B (0x800FAA2): damage index 0xA [80 ×6, 100], charge [60, 55, 50, 45, 40] → attack 7 (0x80F1424): animation 6 for 8;
  t3 0xC (0x80C62D8 — MeddySoul's capsule) 3 panels ahead, sound 0xB2; 0xC, then animation 0 for 0xF.

## Colonel (index 7, Team Colonel) — 0.285.0
- 0x46 (0x800FC0C): damage index 0xD [50, 50, 60, 60, 70, 70, 70], charge [120, 115, 110, 105, 100]; target 0x80BA54C (the
  first enemy panel ahead in his row, else 3 ahead — as ColonelSoul) → attack 7 (0x80F89AE): animation 0x18 (Unk_18 = 0
  frames), animation 5 with t1 0x5 (his saber), 0x15 frames — at the 9th region 0x705FF1F (0x80F8AF4) on the target and
  effect 0x48; sound 0xC7; then 5 frames, animation 0. The app reuses ColonelSoul's attack with these timings; effect 0x48's
  slash is not drawn yet. Net sprite / mugshot 0x45 in Team Colonel.

## NapalmMan (index 4, Team ProtoMan) — 0.286.0
- No power attack (BPwrAtk 0xFF). B 0x44 (0x800FBC0) → attack 7 (0x80F0F6C): while B is held, a shot every 9 frames —
  animation 0xE, sound 0xB9 and a bullet (t3 0x12, 0x80F1062, random height) on the 2nd frame. Damage index 6
  [5, 5, 5, 5, 5, 7, 7], fire. The app hits the first enemy in his row at once (the bullet's flight isn't drawn).

## ShadowMan (index 8, Team Colonel) — 0.286.0
- 0x24 (0x800F98E): damage index 0xE [60, 60, 60, 80, 80, 100, 100], charge [70, 65, 60, 55, 50] → attack 9 (0x80F95F0):
  no collision, up to z 0xA0 (sound 0x107), animation 3 at z 0x30 for 3; animation 0xC, sound 0xB7, one shuriken
  (sub_80DD91A, t3 0xC2) onto the first enemy ahead, own row first (sub_8016218, row order byte_8016298); 0xF + 0x14; back down.
- B+Left 0x0D → family 0x3D: ShadowSoul's AntiDmg, with his own damage. FloatShoes pre-installed.

## NumberMan (index 9, Team Colonel) — 0.286.0
- 0x3D: damage index 0x10 [10 ×5, 20, 20], charge [130, 125, 120, 115, 110] → attack 7 (0x80F15D8): animation 6 for 0x16,
  dice (0x80C525E — NumberSoul's) 3 ahead on the 6th frame, sound 0xB2; animation 0 for 0x1E. His faces table is his own
  (0x80F1664: 1 1 2 2 2 3 3 3 3 4 4 4 4 5 5 6).

## KnightMan (index 11, Team Colonel) — 0.286.0
- 0x10: damage index 0x14 [80, 80, 80, 100, 100, 120, 120], charge [80, 75, 70, 65, 60] → attack 9 (0x80FBFF4), state 8:
  animation 0x12, 0x3A frames, sound 0x101, ball via 0x80C768A at his panel (KnightSoul's ball). SuperArmor pre-installed.

## ToadMan (index 12, Team Colonel) — 0.286.0
- 0x2E (0x800FA1C): damage index 0x16 [100 ×7], charge 60 at every level, aqua → attack 8 (0x80F19D8): animation 4 for 4;
  gone (effect 0x5D, sound 0xE2) for 0x1E; reappears on the panel before the first enemy ahead (0x80F1C20) with animation
  0x12 for 2 (sound 0xE1); animation 0x13 — on its 8th frame region 0x4050201 on the panel ahead — 0xC; 5; animation 4 for
  4; home, animation 3 for 4; animation 0 for 0x14. The app's panel choice is simplified (columns from his own, rows top first,
  the panel must be solid and free); the per-row checks in 0x800B350 aren't fully traced.

## Follow-up — 0.287.0
- MagnetMan: the init clears AttackVars +0x2C (0x800F9CE); 0x80F11BC passes it as the missile's target (+0x50); 0x80D2716
  reads the target's panel through that null pointer (BIOS open bus at 0x12 / 0x13, a value far past the field), so the
  missile is never level with its target and flies straight down his row.
- NapalmMan: spawn_t3_0x12 (0x80C6D26) with Param1 0x13 (table 0x80C6B20 row [2, 0, 88, …]); the bullet (0x80C6C5C) moves
  one panel a frame from the panel ahead, unseen, until it hits.
- KnightMan: 0x80FC0BE and KnightSoul (0x80EEB48) call the same ball spawner (0x80C768A, t3 0x17) with the same fixed
  settings (+0xE 0, +0x60 0).
- ToadMan: 0x80F1C20 — columns outward from the one ahead, rows top first (0x800B350 tests): a panel with flag 0x4000000
  (enemy being; mask by side from 0x80F1C98) whose panel behind has 0x10 and none of 0xF800000. Effect 0x5D (sprite
  0x14/0x1E) where he vanishes and where he lands.
- Colonel: 0x80F8AA4 spawns effect 0x48 + Unk_03 at the target panel; table 0x80DFC94 entry 0x48 = sprite 0x10/0x1F
  animation 0 (bn5colonelslash 'slash').

## Arms for the playable Navis — 0.288.0 (BN5 and BN6)
- Buster arm (BN5 0x80EBAC0, BN6 0x80EB572, AIData +0 / +1): a BN5 Team Navi holds t1 0x5 entry 0x2B (sprite 0x0C/0x04,
  animation NaviIndex − 1); a BN6 player Navi gets no arm (0x80EB594 → 0x80EB5D6: the spawn is skipped).
- Chip arms: the chip code spawns the same arm for anyone (BN5 Vulcan 0x80EC5F0: entry 0xB, no Navi check), placed by
  sub_8018856: a Navi (stat 0x29 ≠ 0) uses the third row table — BN6 0x80191C8 (0x44-byte rows, byte_800FCD5), BN5
  0x8015C1C / TC 0x8015C14 (0x3C-byte rows, byte_800DA65). Position indices match between the games (Cannon 7, Vulcan 0xE,
  buster flash 0x10). data/rules.mjs LINK_ARM_ROWS.
- Chip sweep (0.288.1, all 21 Navis × Sword, MiniBomb, AirShot, CrakShot, Tornado, WideSht1, Cannon, Vulcan): every pose a
  chip uses exists in each Navi's sprite. Two per-Navi weapons were missing and are now in: the sword blade is the Navi's own
  (sprite 0x0C/0x00 animation = NaviIndex — BN6 sub_80EBAE8, BN5 0x80EC038; families 0x13, 0x29, 0x2B, 0x2D, 0x34, 0x43,
  0x54 in BN5), and the Cannon arm takes animation 1 for HeatMan / GroundMan / DustMan (BN6 byte_80EBD80) and NapalmMan /
  MagnetMan / KnightMan (BN5 byte_80EC300, 0x80EC2E8). In the t1 0x5 init the spawn's byte 1 is the animation and the
  table's byte 2 the palette (BN6 0x80B8CFA).

## Leftovers closed — 0.289.0
- Default stats byte 15 (stat 0x39, AIData A power attack): NapalmMan 0x29, MagnetMan 0x2A, TomahawkMan 0x2B, ToadMan 0x2C.
  sub_801090A's stat 0x29 branch makes their element's chips chargeable (NapalmMan fire, ToadMan aqua, MagnetMan elec,
  TomahawkMan wood; not flag 1 / 0x20, below 0x190) — no level gate in BN5. Hold 0x801CA6C[A × 5]: 120 / 60 / 60 / 60 frames at
  every Charge level; a charged chip doubles (0x80103D0). NapalmSoul's napalm bomb (0x8010442) checks only the Soul, so
  NapalmMan's charged fire chip just doubles. TomahawkMan is played as BN6's (owner), whose charge is NetBattle-only.
- Bytes 11 / 12 / 13 (stats 0x46 / 0x4A / 0x48): power attack 0x0F's damage (0x46), the Reflect guard 0x0B's counter damage
  (0x48 — BN5 ProtoMan's own B+Left; we play BN6's ProtoMan), 0x4A not read in battle. ShadowMan's B+Left 0x0D takes damage
  index 0xE (0x800F704), not stat 0x48. None changes play for the Navis here.
