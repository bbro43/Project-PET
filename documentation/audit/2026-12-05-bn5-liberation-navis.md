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
