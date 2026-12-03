// Boss Navis on the merged net (owner, 2 Dec 2026): each stands on the map where its game's ghost (SP) appears; beating the
// model's base version removes it, then that map's random battles have a 1 in 10 chance of the SP ghost.
// src: 'rom' — the map comes from the game's own random-encounter tables (the Navi formation's map):
//   BN6 off_8020170 (actor type 1, AI 12–16 SP, 18 Colonel; the set's 4 story stages),
//   BN5 Team Protoman's encounter groups (0x1C96C; actor type 1, version 3 = SP),
//   BN4 Red Sun / Blue Moon (0x17FB8; enemy index = the Navi's first + 3 = SP, in each group's post-game slot, map + 16).
// src: 'app' — the game puts no ghost on the net (BN6's version Navis), so the app chose an area of its story chapter.
// Shared Navis use the newest game's version (owner rule): ProtoMan, TomahawkMan, Colonel and Bass are BN6's; BN4's SearchMan,
// NumberMan, ShadeMan, ProtoMan and Bass and BN5's Colonel are left out. A map the merged net replaced (BN4 ACDC Area, BN5 /
// BN6 Undernet) sends its Navi to the map that replaced it (src/ui/net.mjs replacedBy).
// ow: the Navi's own overworld sprite in BN6's NPC table 0x8032194 (matched to its battle sprite by palette; per version);
// without one (BlastMan, ElementMan, Bass, BN5 / BN4 Navis) the model is the battle sprite's idle frame (app choice).
export default [
  // BN6 — from the ROM
  { navi: 'BlastMan', game: 'bn6', group: 0x90, map: 1, src: 'rom' },
  { navi: 'CircusMan', game: 'bn6', group: 0x90, map: 2, src: 'rom', ow: { bn6f: 0x54, bn6g: 0x54 } },
  { navi: 'DiveMan', game: 'bn6', group: 0x91, map: 0, src: 'rom', ow: { bn6f: 0x52, bn6g: 0x52 } },
  { navi: 'JudgeMan', game: 'bn6', group: 0x92, map: 1, src: 'rom', ow: { bn6f: 0x55, bn6g: 0x55 } },
  { navi: 'ElementMan', game: 'bn6', group: 0x94, map: 0, src: 'rom' },
  { navi: 'Colonel', game: 'bn6', group: 0x93, map: 1, src: 'rom', ow: { bn6f: 0x53, bn6g: 0x53 } },
  // BN6 — the version Navis, placed by the app in their story chapter's areas
  { navi: 'HeatMan', game: 'bn6', group: 0x90, map: 0, src: 'app', ow: { bn6g: 0x47 } },
  { navi: 'ElecMan', game: 'bn6', group: 0x90, map: 0, src: 'app', ow: { bn6g: 0x49 } },
  { navi: 'SlashMan', game: 'bn6', group: 0x91, map: 1, src: 'app', ow: { bn6g: 0x4B } },
  { navi: 'EraseMan', game: 'bn6', group: 0x91, map: 1, src: 'app', ow: { bn6g: 0x50 } },
  { navi: 'ChargeMan', game: 'bn6', group: 0x91, map: 2, src: 'app', ow: { bn6g: 0x4F } },
  { navi: 'SpoutMan', game: 'bn6', group: 0x92, map: 0, src: 'app', ow: { bn6f: 0x48 } },
  { navi: 'TenguMan', game: 'bn6', group: 0x94, map: 1, src: 'app', ow: { bn6f: 0x4C } },
  { navi: 'GroundMan', game: 'bn6', group: 0x93, map: 0, src: 'app', ow: { bn6f: 0x4D } },
  { navi: 'DustMan', game: 'bn6', group: 0x93, map: 0, src: 'app', ow: { bn6f: 0x4E } },
  // BN6's versions of Navis BN5 places (BN5's spot)
  { navi: 'TomahawkMan', game: 'bn5', group: 0x92, map: 2, src: 'rom', ow: { bn6f: 0x4A } },
  { navi: 'ProtoMan', game: 'bn5', group: 0x94, map: 2, src: 'rom', ow: { bn6f: 0x3B, bn6g: 0x3B } },
  { navi: 'Bass', game: 'bn5', group: 0x94, map: 5, src: 'rom' },
  // BN5 — from the ROM
  { navi: 'KnightMan', game: 'bn5', group: 0x90, map: 0, src: 'rom' },
  { navi: 'MagnetMan', game: 'bn5', group: 0x90, map: 0, src: 'rom' },
  { navi: 'BlizzardMan', game: 'bn5', group: 0x86, map: 0, src: 'rom' },
  { navi: 'GyroMan', game: 'bn5', group: 0x91, map: 0, src: 'rom' },
  { navi: 'ShadowMan', game: 'bn5', group: 0x91, map: 0, src: 'rom' },
  { navi: 'GridMan', game: 'bn5', group: 0x91, map: 1, src: 'rom' },
  { navi: 'ShadeMan', game: 'bn5', group: 0x86, map: 1, src: 'rom' },
  { navi: 'CloudMan', game: 'bn5', group: 0x86, map: 2, src: 'rom' },
  { navi: 'NapalmMan', game: 'bn5', group: 0x92, map: 2, src: 'rom' },
  { navi: 'NumberMan', game: 'bn5', group: 0x93, map: 1, src: 'rom' },
  { navi: 'SearchMan', game: 'bn5', group: 0x93, map: 1, src: 'rom' },
  { navi: 'Meddy', game: 'bn5', group: 0x93, map: 2, src: 'rom' },
  { navi: 'ToadMan', game: 'bn5', group: 0x93, map: 2, src: 'rom' },
  { navi: 'LarkMan', game: 'bn5', group: 0x94, map: 1, src: 'rom' },
  { navi: 'CosmoMan', game: 'bn5', group: 0x86, map: 5, src: 'rom' },
  // BN4 — from the ROM
  { navi: 'TopMan', game: 'bn4', group: 0x91, map: 0, src: 'rom' },
  { navi: 'FireMan', game: 'bn4', group: 0x91, map: 1, src: 'rom' },
  { navi: 'Roll', game: 'bn4', group: 0x91, map: 2, src: 'rom' },
  { navi: 'AquaMan', game: 'bn4', group: 0x90, map: 0, src: 'rom' },
  { navi: 'GutsMan', game: 'bn4', group: 0x90, map: 1, src: 'rom' },
  { navi: 'SparkMan', game: 'bn4', group: 0x90, map: 2, src: 'rom' },
  { navi: 'WoodMan', game: 'bn4', group: 0x92, map: 0, src: 'rom' },
  { navi: 'BurnerMan', game: 'bn4', group: 0x92, map: 1, src: 'rom' },
  { navi: 'VideoMan', game: 'bn4', group: 0x92, map: 2, src: 'rom' },
  { navi: 'WindMan', game: 'bn4', group: 0x93, map: 0, src: 'rom' },
  { navi: 'ThunderMan', game: 'bn4', group: 0x93, map: 1, src: 'rom' },
  { navi: 'KendoMan', game: 'bn4', group: 0x93, map: 2, src: 'rom' },
  { navi: 'ColdMan', game: 'bn4', group: 0x93, map: 3, src: 'rom' },
  { navi: 'JunkMan', game: 'bn4', group: 0x94, map: 1, src: 'rom' },
  { navi: 'MetalMan', game: 'bn4', group: 0x94, map: 2, src: 'rom' },
  { navi: 'LaserMan', game: 'bn4', group: 0x94, map: 4, src: 'rom' },
];
export const GHOST_CHANCE = 10; // 1 in 10 of a map's random battles, once its Navi is beaten (owner)
