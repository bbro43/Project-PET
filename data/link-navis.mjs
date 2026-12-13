// BN6 Link Navis (owner, 5 Dec 2026: the playable Navis besides MegaMan and Normal Navi). Read from the US ROMs, which keep
// the Japanese Link Navi system's battle code and data (both versions identical here); cross-checked against the Japanese
// ROMs. documentation/audit/2026-12-05-bn6-link-navis.md.
//   index      — NaviStats +0x29 (NaviIndex): naviBattleSpritePtrs[index] (sub_800FC9E, sprite category 8) and
//                PlayerObjectAIAttackJumptables[index] (attacks 9+ are the Navi's own).
//   bAttack    — NaviStats +5 BPwrAtk (default stats byte_80210DD + 16 × index, byte 9): the B power attack
//                (off_80117D4 init → AI attack 9), damage byte_80212D4[dmg] = base + step × level (sub_8012642, level
//                capped at 5), charge time powerAttackChargeTimes_8020404[bAttack × 5 + Charge] (halfwords).
//   chip       — the Navi's special chip (ChipData 400–409, family 10 subfamily 3 → AI attack 10), damage byte_80212D4[dmg + 1].
//   traits     — default stats bytes 1–4 / 10 (SuperArmor, FloatShoes, AirShoes, UnderShirt, B+Left). HP (byte 0 × 2) is not
//                used: every playable Navi starts at MegaMan's baseline and grows through the Navi Customizer (owner).
import { FORMS } from './rules.mjs';
const BN4_SOUL = new Proxy({}, { get: (_, k) => { const F = FORMS.value[k]; return F && { b: F.b, base: F.shot.base, step: F.shot.step, element: F.shot.element || F.element, times: F.shot.times }; } }); // a BN4 Soul's charge shot (data/rules.mjs)
const v = (value, confidence, source) => ({ value, confidence, source });
const CHARGE = { 0x40: [90, 80, 70, 65, 60], 0x41: [40, 35, 30, 25, 20], 0x42: [60, 55, 50, 45, 40], 0x43: [40, 35, 30, 25, 20], 0x44: [110, 100, 90, 85, 80],
  0x45: [140, 130, 120, 115, 110], 0x47: [60, 55, 50, 45, 40], 0x48: [120, 110, 100, 95, 90], 0x49: [100, 90, 80, 75, 70], 0x4A: [130, 120, 110, 105, 100], 0x32: [40, 35, 30, 25, 20] };
// net walking sprite: the Navi's NPC sprite in its version's table (stand 0–7, walk 8–15, run 16–23 like MegaMan's)
const OW = { HeatMan: 0x47, ElecMan: 0x49, SlashMan: 0x4B, EraseMan: 0x50, ChargeMan: 0x4F, SpoutMan: 0x48, TomahawkMan: 0x4A, TenguMan: 0x4C, GroundMan: 0x4D, DustMan: 0x4E, ProtoMan: 0x3B };
// face (app-made, owner 5 Dec 2026): where the emotion window's face area starts in the Navi's mugshot (its eyes centred)
// element: the B attack's / special chip's (AttackVars Unk_02: 1 fire, 2 aqua, 3 elec, 4 wood), filled as each Navi is decoded
const N = (name, jp, version, index, bAttack, bName, base, step, chip, chipName, cBase, cStep, traits = {}, element = null) =>
  ({ name, element, jp, version, index, sprite: index, key: name.toLowerCase(), ow: version === 'both' ? { bn6f: OW[name], bn6g: OW[name] } : { [version]: OW[name] }, bAttack: { id: bAttack, name: bName, base, step, charge: CHARGE[bAttack] }, chip: chip == null ? null : { id: chip, name: chipName, base: cBase, step: cStep }, traits });
const OW5 = { Colonel: 0x45, GyroMan: 0x40, SearchMan: 0x41, NapalmMan: 0x42, MagnetMan: 0x43, Meddy: 0x44, ShadowMan: 0x46, NumberMan: 0x47, KnightMan: 0x49, ToadMan: 0x4A };
const B5 = (name, version, index, bAttack, bName, steps, charge, traits = {}, element = null, spriteKey = name.toLowerCase(), soul = null, soulDef = null) => // soul: the same attack code as that Soul's charge (soulDef: its own timings)
  ({ name, element, game: 'bn5', version, index, key: name.toLowerCase(), spriteKey, ow: { [version]: OW5[name] }, bAttack: { id: bAttack, name: bName, steps, charge: charge || [], soul, soulDef }, chip: null, traits });
export const LINK_NAVIS = v([
  { ...N('HeatMan', 'FlameMan', 'bn6g', 1, 0x40, 'HeatArm', 20, 20, 400, 'HeatPres', 50, 20, { floatShoes: 1 }, 'fire'), face: [2, 10] },
  { ...N('ElecMan', 'ElecMan', 'bn6g', 2, 0x44, 'Thunderbolt', 40, 20, 401, 'DElecSwd', 40, 20, { floatShoes: 1 }, 'elec'), face: [2, 19] },
  { ...N('SlashMan', 'SlashMan', 'bn6g', 3, 0x43, 'TripleEdge', 10, 10, 402, 'RSlash', 80, 20), face: [2, 16] },
  { ...N('EraseMan', 'KillerMan', 'bn6g', 4, 0x47, 'HexSickle', 50, 20, 403, 'EDeletBm', 30, 20), face: [2, 10] },
  { ...N('ChargeMan', 'ChargeMan', 'bn6g', 5, 0x48, 'CrazyLocomotive', 20, 10, 404, 'VolcChrg', 30, 10, {}, 'fire'), face: [2, 8] },
  { ...N('SpoutMan', 'AquaMan', 'bn6f', 6, 0x41, 'AquaHose', 20, 20, 405, 'DripShwr', 20, 10, {}, 'aqua'), face: [2, 14] },
  { ...N('TomahawkMan', 'TomahawkMan', 'bn6f', 7, 0x45, 'TomahawkSwing', 100, 20, 406, 'ETomahwk', 100, 30, { superArmor: 1 }, 'wood'), face: [2, 12] },
  { ...N('TenguMan', 'TenguMan', 'bn6f', 8, 0x42, 'ThrustTengu', 40, 10, 407, 'FTornado', 10, 10, { floatShoes: 1, airShoes: 1, bLeft: 0x10 }), face: [2, 12] },
  { ...N('GroundMan', 'GroundMan', 'bn6f', 9, 0x4A, 'DrillAttacker', 10, 10, 408, 'RC Brakr', 30, 10, { superArmor: 1 }), face: [2, 12] },
  { ...N('DustMan', 'DustMan', 'bn6f', 10, 0x49, 'ScrapReborn', 60, 20, 409, 'DustBrk', 80, 30, { superArmor: 1 }), face: [2, 16] },
  { ...N('ProtoMan', 'Blues', 'both', 11, 0x32, 'WideSword', 60, 20, 81, 'StepSwrd', 60, 20, { bLeft: 0x34 }), face: [2, 16], net: { bn5tp: 0x34 }, netDark: { bn5tp: 0x5A } }, // net: BN6's ProtoMan (0x3B) has only the four diagonals (owner, 6 Dec 2026), BN5 Team ProtoMan's 0x34 all eight; 0x5A is BN5's dark ProtoMan // his special part adds the regular StepSwrd chip (its own 160 damage): no ChipData 400–409 entry for him (owner OK, 5 Dec 2026)
  // ---- BN5 Liberation Mission Navis (owner, 5 Dec 2026). BN5 US (TP / TC identical here): default stats 0x801D55F (TP) /
  // 0x801D55B (TC) + 16 × index; power-attack inits 0x800F370 (TP); damage 0x801D74F[dmg × 7 + step] — BN5 scales it by a
  // 7-step story counter (0x203C870), the app walks the 7 steps by buster level 1–5 (owner: step round((level − 1) × 1.5));
  // charge times 0x801CA6C (halfwords, id × 5 + Charge). No special chip part (owner). documentation/audit/2026-12-05-bn5-liberation-navis.md.
  { ...B5('GyroMan', 'bn5tp', 2, 0x28, 'Tornado', [20, 20, 20, 30, 30, 30, 30], [80, 75, 70, 65, 60], { floatShoes: 1, airShoes: 1, bButton: 0x43 }), face: [2, 14] },
  { ...B5('SearchMan', 'bn5tp', 3, 0x3F, 'ScopeGun', [10, 10, 10, 10, 10, 10, 15], [110, 105, 100, 95, 90], {}, null, 'searchman', 'SearchSoul'), face: [2, 14] }, // 0x800FB1A → family 0x3B: SearchSoul's charge shot
  { ...B5('MagnetMan', 'bn5tp', 5, 0x26, 'MagMissile', [40, 40, 40, 50, 50, 60, 60], [70, 65, 60, 55, 50], { superArmor: 1, floatShoes: 1, airShoes: 1 }, 'elec'), face: [2, 20] },
  { ...B5('Meddy', 'bn5tp', 6, 0x3B, 'Capsule', [80, 80, 80, 80, 80, 80, 100], [60, 55, 50, 45, 40], {}, null, 'meddy', 'MeddySoul', { at: 8, lock: 8 + 0xC + 0xF, anim: 's06' }), face: [2, 14] }, // attack 7 0x80F1424: t3 0xC (MeddySoul's capsule) 3 ahead
  { ...B5('Colonel', 'bn5tc', 7, 0x46, 'ScreenDivide', [50, 50, 60, 60, 70, 70, 70], [120, 115, 110, 105, 100], {}, null, 'bn5colonel', 'ColonelSoul', { slashFx: true, at: 10, lock: 1 + 0x15 + 5, anim: 's05' }), face: [2, 12] }, // attack 7 0x80F89AE: ColonelSoul's target (0x80BA54C), region 0x1F
  { ...B5('NapalmMan', 'bn5tp', 4, null, null, [5, 5, 5, 5, 5, 7, 7], null, { bButton: 0x44 }, 'fire'), face: [2, 20] }, // no power attack (0xFF); B 0x44 → attack 7 0x80F0F6C: a held machine gun
  { ...B5('ShadowMan', 'bn5tc', 8, 0x24, 'Shuriken', [60, 60, 60, 80, 80, 100, 100], [70, 65, 60, 55, 50], { floatShoes: 1, bLeftSoul: 'ShadowSoul' }), face: [2, 14] }, // attack 9 0x80F95F0; B+Left 0x0D → family 0x3D (ShadowSoul's)
  { ...B5('NumberMan', 'bn5tc', 9, 0x3D, 'Dice', [10, 10, 10, 10, 10, 20, 20], [130, 125, 120, 115, 110], {}, null, 'numberman', 'NumberSoul', { at: 6, lock: 0x16 + 0x1E, anim: 's06', faces: [1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 6] }), face: [2, 16] }, // attack 7 0x80F15D8: faces 0x80F1664
  { ...B5('KnightMan', 'bn5tc', 11, 0x10, 'RoyalWreck', [80, 80, 80, 100, 100, 120, 120], [80, 75, 70, 65, 60], { superArmor: 1 }, null, 'knightman', 'KnightSoul', { at: 2, anim: 's12', anims: [], lock: 2 + 0x3A }), face: [2, 18] }, // attack 9 0x80FBFF4: KnightSoul's ball (0x80C768A)
  { ...B5('ToadMan', 'bn5tc', 12, 0x2E, 'FrogJump', [100, 100, 100, 100, 100, 100, 100], [60, 60, 60, 60, 60], {}, 'aqua'), face: [2, 16] }, // attack 8 0x80F19D8
  // ---- BN4.5 Real Operation partner Navis (owner, 12 Dec 2026). Japanese ROM ROBR4J. NaviStats 0x24 = the Navi index (text
  // archive 0x778A4C: MegaMan, Roll, GutsMan, WindMan, SearchMan, FireMan, ThunderMan, ProtoMan, NumberMan, MetalMan, JunkMan,
  // AquaMan, WoodMan, -, -, StarMan, ShadowMan, KnightMan, NapalmMan, IceMan, ElecMan, PlantMan, Bass). 0x800C6BC loads
  // table 0x8019C38 (4 bytes by Navi index) into AIData +0xC…+0xF — byte for byte BN4's Soul table 0x80184F0, so byte 3,
  // the charge-shot power attack, is that BN4 Soul's (Roll 0x22 = RollSoul's …). The attack jumptable 0x80B4550 entry 0x1B
  // is RollSoul's handler (0x80B595C, animation 0xA, the same code as BN4 0x80EC594); the other Souls' handlers are taken as
  // the same code (not compared one by one). Charge times: 0x8019800, BN4's 0x80180B8 table byte for byte. StarMan's byte 3
  // is 0x01, MegaMan's own charge shot. Battle sprite: category 8, ids from 0x80196BC; net sprite and mugshot: id from
  // 0x8021AAC. Bytes 0–2 (B+Left, A power attack: WindMan 0x6B, FireMan 0x66, MetalMan 0x0B / 0x0D, AquaMan 0x15) are
  // not simulated yet; IceMan, PlantMan and Bass (index 19, 21, 22) read past the 16-entry table, not traced yet.
  // documentation/audit/2026-12-12-bn45-partner-navis.md.
  ...[['Roll', 1, 'RollSoul', 0x18], ['GutsMan', 2, 'GutsSoul', 0x19], ['WindMan', 3, 'WindSoul', 0x2B],
    ['FireMan', 5, 'FireSoul', 0x26], ['ThunderMan', 6, 'ThunderSoul', 0x2F], ['MetalMan', 9, 'MetalSoul', 0x2C],
    ['JunkMan', 10, 'JunkSoul', 0x31], ['AquaMan', 11, 'AquaSoul', 0x28], ['WoodMan', 12, 'WoodSoul', 0x1E],
    ['StarMan', 15, null, 0x34]].map(([name, index, soul, ow]) => {
    const F = soul && BN4_SOUL[soul]; // the charge is named by its BN4 Soul (the game shows no name for it)
    return { name, element: F?.element || null, game: 'bn45', version: 'bn45', index, key: 'bn45' + name.toLowerCase(), spriteKey: 'bn45' + name.toLowerCase(), ow: { bn45: ow },
      bAttack: F ? { id: F.b, name: soul, base: F.base, step: F.step, charge: F.times, soul } : { id: 1, name: null, mega: true, charge: null }, chip: null, traits: {}, face: [2, 12] };
  }),
], 'rom-verified', 'byte_80210DD (default stats), off_80117D4 (B power attack inits), byte_80212D4 (damage), powerAttackChargeTimes_8020404, naviBattleSpritePtrs, ChipData 400–409; BN6 US Falzar / Gregar identical');
