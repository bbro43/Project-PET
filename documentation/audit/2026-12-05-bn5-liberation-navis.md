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
