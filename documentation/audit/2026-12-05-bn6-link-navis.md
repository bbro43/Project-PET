# BN6 Link Navis — what the ROMs hold (5 Dec 2026)

The owner's revised plan makes BN6's Link Navis playable. The Link Navi system shipped only in Japan, but the US ROMs keep
its battle code and data; the Japanese ROMs (Rockman EXE 6 Dennoujuu Gregar BR5J / Falzar BR6J, imported by the owner)
hold the same tables byte for byte (stats 0x214F1, damage 0x216E8, charge times 0x20A0C in both JP versions).

## The Navi index

`GameState +CurPETNavi` (GetCurPETNavi, 135 callers in bn6f) picks the Navi; its NaviStats +0x29 (NaviIndex) indexes:

| index | Navi (JP) | battle sprite (naviBattleSpritePtrs) | B power attack | special chip |
|---|---|---|---|---|
| 1 | HeatMan (FlameMan) | battleSpriteFlameMan | 0x40 HeatArm | 400 HeatPres |
| 2 | ElecMan | battleSpriteElecMan | 0x44 | 401 DElecSwd |
| 3 | SlashMan | battleSpriteSlashMan | 0x43 | 402 RSlash |
| 4 | EraseMan (KillerMan) | sprite_828324C | 0x47 | 403 EDeletBm |
| 5 | ChargeMan | sprite_828F18C | 0x48 | 404 VolcChrg |
| 6 | SpoutMan (AquaMan) | battleSpriteSpoutMan | 0x41 | 405 DripShwr |
| 7 | TomahawkMan | sprite_829D818 | 0x45 | 406 ETomahwk |
| 8 | TenguMan | sprite_82A5AF0 | 0x42 | 407 FTornado |
| 9 | GroundMan | sprite_82B0690 | 0x4A | 408 RC Brakr |
| 10 | DustMan | sprite_82BA7BC | 0x49 | 409 DustBrk |
| 11 | ProtoMan (Blues) | battleSpriteProtoMan | 0x32 WideSword | StepSwrd |

- Sprite: sub_800FC9E — transformation 0 loads sprite category 8 (naviBattleSpritePtrs) at the Navi index. The Navi
  sprites' animation slots follow MegaMan's (idle 0, hurt 1–2, warp 3, attack poses 4–0x14), so the player code drives them.
- Default stats: byte_80210DD + 16 × index (init_8013B64): HP / 2, SuperArmor, FloatShoes, AirShoes, UnderShirt, FstBarr,
  Mega / Giga levels, BButton, BPwrAtk, B+Left, … HeatMan / ElecMan float; TenguMan floats, AirShoes and B+Left 0x10;
  TomahawkMan / GroundMan / DustMan SuperArmor; ProtoMan B+Left 0x34 (Shield). HP is not used (owner: MegaMan's baseline).
- B power attack: off_80117D4[BPwrAtk] sets the damage and returns AI attack 9 = the Navi's own function in
  PlayerObjectAIAttackJumptables (HeatMan sub_80F070E …). Damage byte_80212D4[k] = base + step × level, level =
  Attack + 1 (+ form bonus) capped at 5 (sub_8012642): HeatArm 20+20, Thunderbolt 40+20, TripleEdge 10+10, HexSickle
  50+20, CrazyLocomotive 20+10, AquaHose 20+20, TomahawkSwing 100+20, ThrustTengu 40+10, DrillAttacker 10+10, ScrapReborn
  60+20, WideSword 60+20. Charge time powerAttackChargeTimes_8020404 (halfwords, BPwrAtk × 10 + Charge × 2).
- Special chips: ChipData 400–409 (family 10 subfamily 3) run AI attack 10; damage byte_80212D4[k + 1]: HeatPres 50+20,
  DElecSwd 40+20, RSlash 80+20, EDeletBm 30+20, VolcChrg 30+10, DripShwr 20+10, ETomahwk 100+30, FTornado 10+10,
  RC Brakr 30+10, DustBrk 80+30. ProtoMan uses StepSwrd. DustMan's table has two more attacks (11, 12).
- Net sprites: the US NPC tables already hold each Navi's 8-direction stand / walk set (BN6 Gregar 0x47 HeatMan, 0x49
  ElecMan, 0x4B SlashMan, 0x50 EraseMan, 0x4F ChargeMan; Falzar 0x48 SpoutMan, 0x4A TomahawkMan, 0x4C TenguMan, 0x4D
  GroundMan, 0x4E DustMan; 0x3B ProtoMan).

Data: data/link-navis.mjs.

## Battle mechanics found so far

- B button: BButton (stats byte 8) is 0 for every Link Navi, as for MegaMan, so tapping B fires the normal buster; holding
  B charges the Navi's B power attack instead of the charged buster.
- HeatArm (sub_80F070E): animation 0x15 for 8 frames, then 0x10 and fire columns (sub_80F08BA → sub_80C8DE0, the floor
  flame HeatMan's own attack uses) on the solid panel ahead and the three panels two ahead (rows −1 … +1); 0x1E frames,
  then idle. HeatPres (sub_80F0778): a leap 3 panels ahead (math_getThrowSpeeds, 0x14 frames), landing on a hole
  (panel flag 0x10 clear) takes another path; not read further yet.
- Chip boosts: sub_800EF34 calls sub_800F09E for a Link Navi: a chip of the Navi's kind (ChipData +6, flags +9 bit 2 set,
  bit 1 clear) gets bonus entry 0xC … 0x12 (the forms' bonus table, sub_800F49E): HeatMan kind 0, ElecMan 2, SlashMan 5,
  … DustMan 9. To finish when each Navi is built.
- Sprite poses: the Navi battle sprites' animation slots line up with MegaMan's (0 idle, 1–2 hurt, 3 warp, attack poses up
  to 0x15), so the player's chip code can drive them by number.

## DElecSwd stop test, third check (traced 0.274.0)
sub_80F0BD2's last call, GetRandomRelativePanelFiltered(panel ahead, filter 0x4000000 for the player side, list 4 =
byte_80198F4: (0,0), (0,-1), (0,+1)), only uses the match count in r2, so nothing is random: the dash stops when an enemy
holds the panel ahead or either panel diagonally ahead. Correction (0.275.0): object_spawnCollisionRegion's r4 low byte is
the collision Region, an index into PanelOffsetListsPointerTable (_object_removeCollisionData / sub_300777C); 0x7050304 →
region 4 = the same three panels, so the slash hits the whole column ahead (a WideSword shape).

## SlashMan (index 3, attacks sub_80F0C48 / sub_80F0CB0)
- TripleEdge: animation 0xC, 0xF frames, then 0x1E. sub_80F0E3A spawns kunai t3 0x62 with Param1 0 on the panel ahead and
  the panels above and below him (each only if valid). Param1 0: region strikes (0x405FF01) on its panel at 0 and 10
  frames, spin 0x14 (byte_80D0914), armed 0xA (byte_80D0950, no homing — sub_80D0A80 needs Param1 1), fly 6 px a frame
  (byte_80D0A54), gone on a hit or off the field. Sounds 0xB7, 0xB3.
- RSlash: animation 0x12 for 0x14; collision cleared, animation 0x13, hitbox t3 0x69 riding with him (region 0x1FF03,
  cleared after a hit, re-armed on each new panel), sound 0x164, 0xA frames; a loop at 0x40000 per frame steered by
  byte_80F0F50 at panel centres: down to the bottom row, forward until a column holds an enemy (sub_80F0F78) or the back
  column, up to the top row, back to his own column, down to his own row. A panel lacking 0x10010 or carrying 0x800000
  ends it. 0x800000 traced (0.275.0): panel flags' upper half is the OR of the SelfCollisionTypeFlags of objects on the panel (sub_3007978); in byte_8019C7C the type set by object_setupCollisionData's r1 that carries it for objects is 0xE (0x810082), used by RockCube (t3 0x59, spawnRockCube_80074FA) and t3 0x3E, 0x6E, 0x7D, 0x98, 0xA3 — so an obstacle on the panel ends the loop. Navis and viruses (type 1: 0x8410080 / 0x4210080) and attack regions (types 4–12) don't carry it. Animation 7, home, 0x14 frames.

## EraseMan (index 4, attacks sub_80F0FB4 / sub_80F1056) — 0.275.0
- HexSickle: animation 0x13 for 0x14; animation 0x14, sound 0xC7, 0xA frames — at the 5th, region 0x705FF04 (region 4,
  the column) two panels ahead, hit modifiers 3, no status, with effect 0x64 (table 0x80E0398: sprite 0xC/0x14 animation 0,
  palette 6, z 0x18); then 0x1E, animation 0. 50 + 20 × level, no element.
- EDeletBm: animation 0x11 for 9; animation 0x12, sub_80F1148 → t3 0xC3 (Param1 1 straight, Param2 0x3C, Param3 1) on
  panels 1–5 ahead in his row, stopping at the first invalid panel, sound 0xBA; each beam: collision type 0x16, status 0x10
  (paralysis), cleared after a hit, gone if he leaves attack 10; 0x3C, then 0x1E. 30 + 20 × level.
- DElecSwd also: r7 0x1001 → status 0x10 (paralysis) on the slash, effect 0x16 = sprite 0xC/0x14 animation 0, palette 0.

## ChargeMan (index 5, attacks sub_80F1198 / sub_80F1334) — 0.276.0
- CrazyLocomotive: invulnerable 0xFFFF and body damage 0 (object_updateCollisionData 1, 2, 0), animation 0xF, sound 0xE4,
  6 px a frame (0x60000) for |7 − x| × 0x28 / 6 frames (sub_80F146E). At each panel centre (sub_800E708) while fewer than 2,
  a car t3 0xAC (sub_80DB014; Param2 = car number → 1 + n px up; Param4 0xFF so it outlives him; speed in ExtraVars) starts
  from his starting panel. Each new panel: region 0x6050A01 (sub_80F149C). A field panel that isn't solid stops him
  (animation 4 for 3, cars stopped by sub_80DB03E); then animation 3 home for 3, animation 0 for 0x1E. Fire.
  In the app he is untouchable without the invincibility flicker (unconfirmed whether the game flickers here).
- VolcChrg: animation 6 for 0x1E; at the 19th frame sub_80F13B4 lists enemy panels holding an enemy (0x4000020, scan y 3→1,
  x 6→1), then the other enemy panels (set 0x20, clear 0x4000000) shuffled by ShuffleByteList_PrimaryRNG, then (7, 1–3);
  the first 5 get a rock t3 0x86 (sprite 0x10/0x55): from 10 px ahead, z 0x30, thrown in 0x2D frames with gravity
  0xFFFFC000, its target flashing; landing on a field panel: SOUND_HIT_BOMB_1 (0x70), effect 0 and region 0xA050101 for 5
  frames. Sound 0x146; then 0x1E.

## SpoutMan (index 6, attacks sub_80F153C / sub_80F15CE) — 0.277.0
- AquaHose: animation 0x13 for 8; animation 0x14, water bomb t3 0x22 (sub_80C86B0, Param1 2) — 0x18 px ahead, z 0x10, 4 px a
  frame for 14 frames; on a solid landing panel sound 0x11D and splash t3 0x23 there (cracking) and on the next panel if solid
  — effect 0x2A on him (sprite 0x10/0x23 animation 0), sound 0x12D; 0x1E, animation 0. 20 + 20 × level, aqua.
- DripShwr: animation 0x11, 0x12 after 5, 0x23 in all; object_canMove and the panel 3 ahead with 0x10 set and 0xF880080
  clear → reserve it, collision cleared, 2 frames, stand there; sprinkler t3 0x29 (sub_80C92CC; r4 4 | 2 << 8 | 0xA << 16):
  Timer 0xA × 4 × 2 + 0xA = 90, turns every 0xA frames, animation byte_80C92C4 (player: 0 1 2 3), offsets byte_80C93B0 via
  byte_80C93C4 (player: sets 0 3 2 1 = horizontal, ↗↙, vertical, ↖↘), each turn region 0x4050201 on both panels for 0xA
  frames, highlighted; sound 0x128 every 0x10. Then animation 4 for 6, animation 3 home for 8. Else 2 frames, animation 3
  for 8, no attack. 20 + 10 × level.

## TomahawkMan (index 7, attacks sub_80F17C4 / sub_80F18AC) — 0.278.0
- TomahawkSwing: tomahawkmanBPwrAtk_init_8012258 sets Unk_0c / Unk_0d = 0x1E. Animation 0xF for 0x1E; animation 0x10, sound
  0x10A, 0x1E frames — at the 10th region 0x700FF11 (list 0x11 = byte_8019975: the two columns ahead, three rows) at the panel
  ahead, damage + AttackBoost, and effect 0x33 (sprite 0xC/0x15 animation 1, z 0x10); animation 7 for 0x1E. Wood.
- ETomahwk: animation 0x11 for 0x10 with t4 0x32 (sub_80E40C2: sprite 0x10/0x2A animation 6, following him; Unk_30's action
  1 → animation 7, 2 → gone); animation 0x12 for 0x1E — at the 10th camera shake (2, 0x1E), sound 0x10C and sub_80F197A:
  t3 0x6A on panels 1–6 ahead until invalid, Param1 (r − 1) × 5 frames delay, then effect 0x34 (sprite 0x10/0x2C animation
  0), object_breakPanel_dup3 (empty solid panel → type 1 broken; occupied → type 3 cracked; sound 0x97), region 1 for 0xA
  frames; animation 7 for 0x1E.
- Traits (bytes 1–4 / 10 of byte_80210DD: SuperArmor etc.) are recorded in data/link-navis.mjs but not applied, per the
  owner's "baseline equal to MegaMan" rule.

## Link Navi abilities as pre-installed programs (owner, 5 Dec 2026) — 0.279.0
The default-stat traits are now applied as Navi Customizer programs that come pre-installed: FloatShoes → FlotShoe,
AirShoes → AirShoes, SuperArmor → SuprArmr, UnderShirt → UnderSht, B+Left 0x34 → Shield (TenguMan's B+Left 0x10 is decoded
with TenguMan). On choosing the Navi (or loading), each missing one is placed on page 1, else page 2 — command line first,
never on the frame. They can be moved between the two boards but not removed; if one is off both boards, RUN reports an
error. Their effects then follow the board's normal rules (a program off the command line doesn't run).

## TenguMan (index 8, attacks sub_80F19D4 / sub_80F1A46) — 0.280.0
- ThrustTengu (init sub_8012210: no element): animation 0x16, sound 0xFB, sub_80F1ADE: region 0x400FF01 on panels 1–3 ahead
  in his row with r7 byte_80F1B18 = 3, 3, 0x1000 (the third: hit modifier 0, status 0x10 paralysis); 0x1E, then animation 7
  for 0x14.
- FTornado: animation 0x10, sound 0xB8, effect 0x41 on him (sprite 0xC/0x28 animation 1, palette 1, z 0x20);
  sub_80F1B24: t3 0x60 (sprite 0x10/0x42) on every panel ahead of him whose flags meet 0x5800000 (an enemy, an obstacle);
  each lives 0x1E frames with region 0x1200FF01 every 0xC frames from the first (3 hits). sub_80F1B78: region 0x102FF80 at
  (0, 0), damage 0, region byte 0x80 (no panel list) — no visible effect; not modelled. 0x1E, then animation 7 for 0x14.
- Own abilities: FloatShoes and AirShoes as pre-installed programs; B+Left 0x10 (default stats) is TenguCross's gust
  (power attack 0x10, sub_80CD4AC) and has no program, so it is innate.

## GroundMan (index 9, attacks sub_80F1BA8 / sub_80F1C1C) — 0.281.0
- DrillAttacker (init sub_80122DA: no element): animation 0xF, sound 0x14C, sub_80F1E08: t3 0xC6 (sub_80DDFB6; sprite 8/9 =
  his own battle sprite, animations 0x15/0x17 then 0x16/0x18 by Param1) on the panels ahead at rows −1, 0, +1 with r4
  byte_80F1E48 = 0x0C01, 0, 0x1801 (Param1 1/0/1, wait 0xC/0/0x18). Collision type 6 from the start; after the wait 8 px a
  frame for 0x28 × 2 / 8 = 10 frames; on a hit (0x5800000) or at the end: region off, 0x1E more frames with region 0x6050A01
  at 10 and 20; gone when he leaves attack 9 or off the field. 0x46, then animation 7 for 0x14. 10 + 10 × level.
- RC Brakr: animation 0x11 for 0xC; animation 0x12, invulnerable 0xFFFF, overlay t4 0x61 (sprite 0x10/0x4F), sound 0x1C0, 4 px
  a frame for |6 − x| × 0x28 / 4 frames (sub_80F1E50); new panel → region 0x6050A01 (r7 0x63); panel without 0x10 or with
  0x7800000 → stop (state 0xC). At the end sound 0xE5 and 9 × (sub_80F1E98: t3 0x80 rock, Param1 0xA, on a random panel
  holding an enemy (0x4000020); shake 1, 0x14; 0x14 frames). Animation 4 for 4 (overlay off), animation 3 home for 9,
  animation 0 for 0x14. 30 + 10 × level.
- Own ability: SuperArmor → SuprArmr pre-installed.

## DustMan (index 10, attacks sub_80F1F18 / sub_80F1FA0; 11 sub_80F20F8 and 12 sub_80F2274 not reached) — 0.282.0
- ScrapReborn (init sub_80122C2: no element): animation 0x17, sound 0xFF, t3 0xB0 (sub_80DB800, Param1 0) — DustCross's
  crusher (app hazard 'formcrush'); 0x23 frames, animation 0 for 0x1E. 60 + 20 × level.
- DustBrk: animation 0x12, t4 0x72 (sprite 0x10/0x59, animation Param1 0) on him, sound 0xAD; 0x1E frames, each running
  sub_80F20A0: region 0x1E05FF01 (damage 0, r7 0x10 = hit modifier 0x10: pulled one panel toward the attacker,
  sub_800F598) on each enemy panel (set 0x20) of his row. The app pulls every 4 frames (the pull's own move time is not
  traced). Then animation 0x14 with t4 0x71 (sprite 8/0xA — his own — animation 0x15), 0x28 frames: at the 10th region
  0x6050A01 (r7 3) on the panel ahead, sound 0x17B; 0x1E, animation 0. 80 + 30 × level. Since pulled enemies stop at the
  front of their area, the crush only lands when he stands next to it.
- Attacks 11 / 12 (a junk vacuum, sound 0xAD, animation 0x1C …) are not selected by his default stats (B+Left 0xFF); left out.
- Own ability: SuperArmor → SuprArmr pre-installed.

## ProtoMan (index 11; no attacks 9 / 10 of his own) — 0.283.0
- His table off_80EA710 stops at attack 8. Power attack 0x32 (sub_801206E) runs loc_80126EA with chip 0x48 (WideSwrd): the
  chip's own family, timing and region, damage byte_80212D4[0x14] = 60 + 20 × level. The app runs the WideSwrd chip
  behaviour with that damage.
- No ChipData 400–409 entry: his special part adds the regular StepSwrd chip (81) at its own damage (unverified choice; see
  documentation/owner-checks.md). B+Left 0x34 → Shield pre-installed. Net sprite 0x3B in both versions.
- Default stats byte 13 (0x32) and byte 15 (0x2D for him; 0x29 ChargeMan, 0x20 SpoutMan, 0x1F TomahawkMan) are not decoded.

## Leftovers closed — 0.289.0
- Chip bonus (sub_800F09E, from sub_800EF34 for a Navi): HeatMan fire, ElecMan elec, SlashMan sword, EraseMan cursor (no flag-1
  test), TenguMan wind, GroundMan / DustMan break attack chips get table 0x8021300[row × 15 + level]. The level is the word at
  0x203CFA0[alliance], written only by the NetBattle setup copy (0x800B2D8, called from the comm battle start 0x80079E0 after
  the 0x12345678 handshake; JP 0x800B96C from the received setup +0xC0). Against the CPU nothing writes it, so the bonus is 0
  (row 0 of every level column below 4/7 is 0 too). Data kept (LINK_CHIP_BONUS) for a VS mode; s.linkLevel drives it.
- Default stats byte 15 (stat 0x39 → AIData A power attack: ChargeMan 0x29, SpoutMan 0x20, TomahawkMan 0x1F, ProtoMan 0x2D):
  the chip-button charge for a Navi (sub_8013236 → loc_801330C) also needs that level ≥ byte_8021369 (ChargeMan fire 3,
  SpoutMan aqua 11, TomahawkMan wood 11, ProtoMan sword 11), so it never happens against the CPU.
- Byte 13 (stat 0x48, ProtoMan 50): the counter damage of power attack 0x30 (the Reflect guard, family 0x2B variant 4);
  ProtoMan's B+Left is 0x34 (Shield, variant 3, no counter), so it is unused.
- DustMan's attacks 11 / 12 are started only by power attacks 0x4B / 0x4C (off_80117D4: sub_80122F2 / sub_801230C); no Navi's
  default stats, form or program holds those values, so nothing reaches them.
