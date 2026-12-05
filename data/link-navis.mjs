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
const CHARGE = { 0x40: [90, 80, 70, 65, 60], 0x41: [40, 35, 30, 25, 20], 0x42: [60, 55, 50, 45, 40], 0x43: [40, 35, 30, 25, 20], 0x44: [110, 100, 90, 85, 80],
  0x45: [140, 130, 120, 115, 110], 0x47: [60, 55, 50, 45, 40], 0x48: [120, 110, 100, 95, 90], 0x49: [100, 90, 80, 75, 70], 0x4A: [130, 120, 110, 105, 100], 0x32: [40, 35, 30, 25, 20] };
// net walking sprite: the Navi's NPC sprite in its version's table (stand 0–7, walk 8–15, run 16–23 like MegaMan's)
const OW = { HeatMan: 0x47, ElecMan: 0x49, SlashMan: 0x4B, EraseMan: 0x50, ChargeMan: 0x4F, SpoutMan: 0x48, TomahawkMan: 0x4A, TenguMan: 0x4C, GroundMan: 0x4D, DustMan: 0x4E, ProtoMan: 0x3B };
// face (app-made, owner 5 Dec 2026): where the emotion window's face area starts in the Navi's mugshot (its eyes centred)
// element: the B attack's / special chip's (AttackVars Unk_02: 1 fire, 2 aqua, 3 elec, 4 wood), filled as each Navi is decoded
const N = (name, jp, version, index, bAttack, bName, base, step, chip, chipName, cBase, cStep, traits = {}, element = null) =>
  ({ name, element, jp, version, index, sprite: index, key: name.toLowerCase(), ow: version === 'both' ? { bn6f: OW[name], bn6g: OW[name] } : { [version]: OW[name] }, bAttack: { id: bAttack, name: bName, base, step, charge: CHARGE[bAttack] }, chip: chip == null ? null : { id: chip, name: chipName, base: cBase, step: cStep }, traits });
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
  { ...N('ProtoMan', 'Blues', 'both', 11, 0x32, 'WideSword', 60, 20, 81, 'StepSwrd', 60, 20, { bLeft: 0x34 }), face: [2, 16] }, // his special part adds the regular StepSwrd chip (its own 160 damage): no ChipData 400–409 entry for him (owner OK, 5 Dec 2026)
], 'rom-verified', 'byte_80210DD (default stats), off_80117D4 (B power attack inits), byte_80212D4 (damage), powerAttackChargeTimes_8020404, naviBattleSpritePtrs, ChipData 400–409; BN6 US Falzar / Gregar identical');
