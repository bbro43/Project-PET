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
const v = (value, confidence, source) => ({ value, confidence, source });
// The forms a Link Navi may take, by the Navi Customizer part's id — the exceptions to "a Link Navi takes no form part" (owner;
// app-made): Bass the Falzar Beast Out (F54, 20 Dec 2026), HubStyle, and both BassCrosses (26 Dec 2026), which are MegaMan Crosses on
// him. worn: the form's own kit and battle sprites replace his (HubStyle keeps his, recoloured). short / info / title: its name on him.
export const LINK_FORMS = { Bass: {
  'beast:FalzarBeast': { form: 'FalzarBeast', worn: true },
  'style:HubStyle': { form: 'HubStyle', title: 'Bass Hub Style' },
  'soul:GoldBassCross': { form: 'GoldBassCross', worn: true, short: 'GMegaCrs', info: ['Gold', 'MegaMan', 'Cross'], title: 'Gold MegaMan Cross' },
  'soul:SilverBassCross': { form: 'SilverBassCross', worn: true, short: 'SMegaCrs', info: ['Silver', 'MegaMan', 'Cross'], title: 'Silver MegaMan Cross' },
} };
export const linkFormOf = (player, form) => Object.values(LINK_FORMS[player] || {}).find(F => F.form === form) || null;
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
  // ---- BN4.5 Real Operation partner Navis (owner, 12 Dec 2026). Japanese ROM ROBR4J. NaviStats 0x23 = the partner index
  // (0 MegaMan … 22 Bass, names in the text archive 0x778A4C; 0x800C318 picks the battle sprite by it from 0x80196BC).
  // Stat 0x24 is MegaMan's Soul (0x800C6BC: the BN4 Soul table 0x8019C38) — not the partner, which 0.338.0 misread.
  // In BN4.5 the partner fights on its own (Real Operation): its AI (0x80B80CE …) sends a command to 0x80232A4, which
  // runs table 0x8023320[command][partner]. Command 2 is the partner's special — here its full-charge attack:
  //   damage 0x8023528[partner] << stat 0x2B (0x80232E4); command 1 (normal attack) 0x80234FA; gauge 0x8023584.
  //   Roll 0x80235C0 → attack 0x2D (0x80B8F16): animation 7 (bow) for 10, then t3 0xB (RollSoul's arrow) from 8 px
  //     ahead, 0x24 up, Param 6; 6 more frames, animation 0 for 30. Damage 5.
  //   GutsMan 0x8023630 → 0x44 (0x80B99B2): animation 0xA; at 20 (of 40) t3 3 region Param 0x4050601 (GutsSoul's) on the
  //     panel ahead and effect t3 0x1C there; animation 0 for 30. Damage 30.
  //   FireMan 0x802368E → 0x4B (0x80BAE54): animation 0xF for 10 (+1), then 0xA for 60 with t3 9 (FireSoul's flames)
  //     Param 0xF03C05 — 5 flames, 0x3C frames each — from the panel ahead, 0x22 up; fire. Damage 10.
  //   The attack table is BN4's (0x80EAEFC by index): these are BN4's CPU Navi attacks (src/battle/engine.mjs bn45Special):
  //   WindMan 0x8023652 → his wind t4 0x41 mode 0 (no damage); ThunderMan → 0x57 charge beam (elec); MetalMan → 0x66 metal
  //   blade; JunkMan → 0x6F junk press; AquaMan → 0x52 small water bomb (left out: owner, 12 Dec 2026 — he is SpoutMan, already playable); WoodMan → 0x6B wood spikes, 3 rounds.
  //   Roll's 0x2D is BN4 Roll's arrow, GutsMan's 0x44 his slam, FireMan's 0x4B his flamethrower.
  //   Index 13–22 (StarMan, IceMan, PlantMan, Bass …) get MegaMan's entry in every partner table (0x8023320, 0x8023528,
  //   0x800EEF0, 0x800BF10 …): they play with MegaMan's kit. Owner rules (13 Dec 2026): PlantMan takes his BN3 boss's vine,
  //   IceMan his BN1 boss's ice ball (src/battle/engine.mjs bn45Special 'iceball'), StarMan an app-made star fall ('stars').
  // The game shows no name for these attacks: the chip line reads the Navi's name.
  // Charge times: none in the game (the AI fires it); MegaMan's (owner rule: every playable Navi starts equal to him).
  // Damage (owner, 12 Dec 2026: on the Link / Liberation Navis' scale, growing with the Navi Customizer's Attack): base =
  // 2 × the game's value, step = a third of that rounded to 10 (10–20), damage = base + step × level like the BN6 Link
  // Navis (level = Attack + 1, capped at 5; AtkDoubl to 10). Roll 10 + 10, GutsMan 60 + 20, FireMan 20 + 10 a flame.
  // `game` keeps the BN4.5 value. Charge time: MegaMan's for the Navi's Charge level.
  // Battle sprite category 8 by 0x80196BC; net sprite and mugshot id from 0x8021AAC. documentation/audit/2026-12-12-bn45-partner-navis.md.
  ...[['Roll', 1, 0x18, null, 5, { kind: 'shot', at: 11, anim: 's07', lock: 11 + 6 + 30, proj: { key: 'bn4arrow', seq: 'fly', speed: 10, dx: 8, z: 36 } }],
    ['GutsMan', 2, 0x19, null, 30, null, null, 'punch'],
    ['WindMan', 3, 0x2B, null, 0, null, null, 'wind'], ['FireMan', 5, 0x26, null, 10, { kind: 'flamechain', at: 11, count: 5, step: 4, anim: 's0f', anims: [[11, 's0a']], lock: 11 + 61 + 1, fx: { key: 'bn4flame', seq: 'flame', life: 0x3C, dx: -4, z: 0x22 } }, 'fire'],
    ['ThunderMan', 6, 0x2F, null, 10, null, 'elec', 'thunder'], ['MetalMan', 9, 0x2C, null, 10, null, null, 'blade'], ['JunkMan', 10, 0x31, null, 10, null, null, 'press'], ['WoodMan', 12, 0x1E, null, 10, null, 'wood', 'spikes'],
    ['StarMan', 15, 0x34, null, 0, null, null, 'stars'], ['IceMan', 19, 0x1C, null, 0, null, 'aqua', 'iceball'], ['PlantMan', 21, 0x3F, null, 0, null, null, 'vine'], ['Bass', 22, 0x39, null, 0, null, null, 'shooting']].map(([name, index, ow, _n, base, def, element, bn45]) =>
    ({ name, element: element || null, game: 'bn45', version: 'bn45', index, key: 'bn45' + name.toLowerCase(), spriteKey: 'bn45' + name.toLowerCase(), ow: { bn45: ow },
      bAttack: def || bn45 ? { id: index, name: name, game: base, base: 2 * base, step: base ? Math.min(20, Math.max(10, Math.round(2 * base / 3 / 10) * 10)) : 0, charge: null, mega: false, def, bn45 } : { id: 1, name: null, mega: true, charge: null },
      chip: null, traits: name === 'WindMan' ? { bLeftFan: true } : {}, face: [2, 12], body: { FireMan: 'fire', ThunderMan: 'elec', WoodMan: 'wood', IceMan: 'aqua', PlantMan: 'wood' }[name] || null })), // body: BN4.5's element by partner (0x800D504 → 0x80132DC), weak to its counter element // Bass's battle sprite is BN6's boss Bass, cloak and arms (owner, 12 Dec 2026; src/rom/bank.mjs 'link:bn45bass'); net sprite and face BN4.5's
], 'rom-verified', 'byte_80210DD (default stats), off_80117D4 (B power attack inits), byte_80212D4 (damage), powerAttackChargeTimes_8020404, naviBattleSpritePtrs, ChipData 400–409; BN6 US Falzar / Gregar identical');
