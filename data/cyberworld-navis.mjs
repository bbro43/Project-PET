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
// ow: the Navi's own overworld sprite, by ROM id, in that game's NPC table (the overworld sprite list's category 6: BN6 0x8032194,
// BN5 Team Protoman 0x8032B90 / Team Colonel 0x8032B94, BN4 Red Sun 0x8027CE8 / Blue Moon 0x8027CEC), matched to its battle
// sprite by palette and checked by eye. A Navi only one version shows on the net has that version's id only (BN5: Team
// Protoman's own Navis in Team Protoman, Team Colonel's in Team Colonel). The model uses the playing BN6 version's sprite, else
// any imported game's. owAnim: the animation drawn (BN6's BlastMan 0x51, ElementMan 0x56 and Bass 0x5B have an empty animation 0;
// 2 faces the camera). Without a sprite the model is the battle sprite's idle frame (app choice).
// spOnly (owner, 2 Dec 2026): BN5 GridMan and BN4 TopMan and SparkMan have no overworld sprite in any NPC table, so they stand
// nowhere — their SP ghost is in their map's random battles (1 in 10) from the start.
// BN3 net sprites are drawn larger than BN4–6's: BN3 MegaMan stands 40 px, BN6 MegaMan 32 px (first standing frames), so a
// still BN3 model is shrunk to 32 / 40 (owner, 13 Dec 2026: match the BN4–6 size; nearest-neighbour).
const BN3_NET_SCALE = 32 / 40;
export default [
  // BN3 — owner, 14 Dec 2026: on the main net, not in computers. A model stands where its game's net ghost is: BN3's V3,
  // from the encounter lists the picker 0x8005C5E uses when the group's state function returns 0x40 (map + 16;
  // tools/extract_bn3_encounters.py). Navis whose V3 is inside a computer stand where their V2 (the fixed net battle) is:
  // DesertMan's from a Beach script (0x8123ff0), the rest from published guides (src 'guide': map only, the call not
  // traced). KingMan, BowlMan and MistMan are fought in the real world (DNN), so the app puts them in Yoka Square (src 'app').
  // Replaced maps (ACDC, Undernet) send their Navi to the map that replaced it. The spot is the app's free-spot picker.
  // Net sprite ids from the BN3 category-6 list (same in Blue and White); Punk and Alpha have none there. Drawn at BN4–6
  // size (owner, 13 Dec 2026).
  { navi: 'FlashMan', game: 'bn3', group: 0x90, map: 1, src: 'rom', ow: { bn3b: 78, bn3w: 78 }, facing: 'left', scale: BN3_NET_SCALE }, // ACDC 2 — FlashMan V3 in its map + 16 list
  { navi: 'FlameMan', game: 'bn3', group: 0x92, map: 0, src: 'rom', ow: { bn3b: 90, bn3w: 90 }, facing: 'left', scale: BN3_NET_SCALE }, // Yoka 1 — FlamMan V3
  { navi: 'BubbleMan', game: 'bn3', group: 0x93, map: 0, src: 'rom', ow: { bn3b: 82, bn3w: 82 }, facing: 'left', scale: BN3_NET_SCALE }, // Beach 1 — BubbleMn V3
  { navi: 'DrillMan', game: 'bn3', group: 0x93, map: 3, src: 'rom', ow: { bn3b: 91, bn3w: 91 }, facing: 'left', scale: BN3_NET_SCALE }, // Hades (93-3) — DrillMan V3
  { navi: 'DarkMan', game: 'bn3', group: 0x94, map: 5, src: 'rom', ow: { bn3b: 101, bn3w: 101 }, facing: 'left', scale: BN3_NET_SCALE }, // Undernet 6 — DarkMan V3
  { navi: 'BeastMan', game: 'bn3', group: 0x91, map: 0, src: 'guide', ow: { bn3b: 81, bn3w: 81 }, facing: 'left', scale: BN3_NET_SCALE }, // SciLab 1 (V2); V3 is in a computer (8C-0)
  { navi: 'DesertMan', game: 'bn3', group: 0x93, map: 0, src: 'rom', ow: { bn3b: 86, bn3w: 86 }, facing: 'left', scale: BN3_NET_SCALE }, // Beach 1 (V2, battle called from a Beach script 0x8123ff0); V3 is in a computer (8C-15)
  { navi: 'PlantMan', game: 'bn3', group: 0x94, map: 3, src: 'guide', ow: { bn3b: 84, bn3w: 84 }, facing: 'left', scale: BN3_NET_SCALE }, // Undernet 4 (V2); V3 is in the Hospital computer (82-2)
  { navi: 'JapanMan', game: 'bn3', group: 0x95, map: 1, src: 'guide', ow: { bn3b: 102, bn3w: 102 }, facing: 'left', scale: BN3_NET_SCALE }, // Secret Area 2 (V2); V3 is in a computer (8D-0)
  { navi: 'Serenade', game: 'bn3', group: 0x95, map: 2, src: 'guide', ow: { bn3b: 103, bn3w: 103 }, facing: 'left', scale: BN3_NET_SCALE }, // Secret Area 3; no V3 in the game
  { navi: 'KingMan', game: 'bn3', group: 0x92, map: 2, src: 'app', ow: { bn3b: 87, bn3w: 87 }, facing: 'left', scale: BN3_NET_SCALE }, // Yoka Square — fought in the real world
  { navi: 'BowlMan', game: 'bn3', group: 0x92, map: 2, src: 'app', ow: { bn3b: 88, bn3w: 88 }, facing: 'left', scale: BN3_NET_SCALE }, // Yoka Square — fought in the real world
  { navi: 'MistMan', game: 'bn3', group: 0x92, map: 2, src: 'app', ow: { bn3b: 89, bn3w: 89 }, facing: 'left', scale: BN3_NET_SCALE }, // Yoka Square — fought in the real world
  // BN2 — owner, 14 Dec 2026: on the main net. BN2's encounter picker (0x80050AC) uses a second list per map (map + 16)
  // for Navi ghosts: CutMan in Den Area 1 and FreezeMan in Netopia Area 1 are BN2 Navis the app has (src 'rom'; Netopia plays
  // on BN4's Netopia Area). AirMan's V2 / V3 are in Den Area 1 by published guides (src 'guide'). The rest have no net ghost,
  // so the app chose areas (src 'app'): QuickMan, SnakeMan Koto; GateMan Koto Square; PlanetMan, PharaohMan, Gospel the
  // WWW Areas. BN2 has no overworld sprite the app reads for them yet, so each model is its battle sprite's idle frame.
  { navi: 'AirMan', game: 'bn2', group: 0x90, map: 0, src: 'guide' }, // Den Area 1
  { navi: 'CutMan', game: 'bn2', group: 0x90, map: 0, src: 'rom' }, // Den Area 1 (its ghost list)
  { navi: 'FreezeMan', game: 'bn2', group: 0x93, map: 0, src: 'rom' }, // Netopia Area 1 → BN4's Netopia Area
  { navi: 'QuickMan', game: 'bn2', group: 0x91, map: 0, src: 'app' }, // Koto Area 1
  { navi: 'SnakeMan', game: 'bn2', group: 0x91, map: 1, src: 'app' }, // Koto Area 2
  { navi: 'GateMan', game: 'bn2', group: 0x91, map: 2, src: 'app' }, // Koto Square
  { navi: 'PlanetMan', game: 'bn2', group: 0x94, map: 7, src: 'app' }, // WWW Area 1
  { navi: 'PharaohMan', game: 'bn2', group: 0x94, map: 8, src: 'app' }, // WWW Area 2
  { navi: 'Gospel', game: 'bn2', group: 0x94, map: 9, src: 'app' }, // WWW Area 3
  // BN1 — owner, 14 Dec 2026: on the Internet. BN1's encounter lists (0x8005520) hold no Navi on the net, so the spots are
  // from published guides where they name an Internet area for the Navi's later versions (src 'guide': StoneMan Internet 3,
  // ColorMan 9, BombMan 11, MagicMan 14), else app choices along the story's Internet order (src 'app'). Battle idle frames.
  { navi: 'StoneMan', game: 'bn1', group: 0x90, map: 2, src: 'guide' }, // Internet 3
  { navi: 'IceMan', game: 'bn1', group: 0x90, map: 4, src: 'app' }, // Internet 5
  { navi: 'ColorMan', game: 'bn1', group: 0x90, map: 8, src: 'guide' }, // Internet 9
  { navi: 'SharkMan', game: 'bn1', group: 0x90, map: 6, src: 'app' }, // Internet 7
  { navi: 'BombMan', game: 'bn1', group: 0x90, map: 10, src: 'guide' }, // Internet 11
  { navi: 'SkullMan', game: 'bn1', group: 0x90, map: 12, src: 'app' }, // Internet 13
  { navi: 'MagicMan', game: 'bn1', group: 0x90, map: 13, src: 'guide' }, // Internet 14
  { navi: 'LifeVirus', game: 'bn1', group: 0x90, map: 15, src: 'app' }, // Internet 16
  // BN6 — from the ROM
  { navi: 'BlastMan', game: 'bn6', group: 0x90, map: 1, src: 'rom', ow: { bn6f: 0x51, bn6g: 0x51 }, owAnim: 2 },
  { navi: 'CircusMan', game: 'bn6', group: 0x90, map: 2, src: 'rom', ow: { bn6f: 0x54, bn6g: 0x54 } },
  { navi: 'DiveMan', game: 'bn6', group: 0x91, map: 0, src: 'rom', ow: { bn6f: 0x52, bn6g: 0x52 } },
  { navi: 'JudgeMan', game: 'bn6', group: 0x92, map: 1, src: 'rom', ow: { bn6f: 0x55, bn6g: 0x55 } },
  { navi: 'Bass', game: 'bn6', group: 0x96, map: 1, src: 'rom', ow: { bn6f: 0x5B, bn6g: 0x5B }, owAnim: 2 }, // the Graveyard (the game's ghost there is BassBX; SP per owner rule)
  { navi: 'ElementMan', game: 'bn6', group: 0x94, map: 0, src: 'rom', ow: { bn6f: 0x56, bn6g: 0x56 }, owAnim: 2 },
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
  { navi: 'TomahawkMan', game: 'bn5', group: 0x92, map: 2, src: 'rom', ow: { bn6f: 0x4A, bn5tc: 0x48 } },
  { navi: 'ProtoMan', game: 'bn5', group: 0x94, map: 2, src: 'rom', ow: { bn6f: 0x3B, bn6g: 0x3B } },
  // BN5 — from the ROM
  { navi: 'KnightMan', game: 'bn5', group: 0x90, map: 0, src: 'rom', ow: { bn5tc: 0x49 } },
  { navi: 'MagnetMan', game: 'bn5', group: 0x90, map: 0, src: 'rom', ow: { bn5tp: 0x43 } },
  { navi: 'BlizzardMan', game: 'bn5', group: 0x86, map: 0, src: 'rom', ow: { bn5tp: 0x4C, bn5tc: 0x4C } },
  { navi: 'GyroMan', game: 'bn5', group: 0x91, map: 0, src: 'rom', ow: { bn5tp: 0x40 } },
  { navi: 'ShadowMan', game: 'bn5', group: 0x91, map: 0, src: 'rom', ow: { bn5tc: 0x46 } },
  { navi: 'GridMan', game: 'bn5', group: 0x91, map: 1, src: 'rom', spOnly: true },
  { navi: 'ShadeMan', game: 'bn5', group: 0x86, map: 1, src: 'rom', ow: { bn5tp: 0x4B, bn5tc: 0x4B } },
  { navi: 'CloudMan', game: 'bn5', group: 0x86, map: 2, src: 'rom', ow: { bn5tp: 0x4D, bn5tc: 0x4D } },
  { navi: 'NapalmMan', game: 'bn5', group: 0x92, map: 2, src: 'rom', ow: { bn5tp: 0x42 } },
  { navi: 'NumberMan', game: 'bn5', group: 0x93, map: 1, src: 'rom', ow: { bn5tc: 0x47 } },
  { navi: 'SearchMan', game: 'bn5', group: 0x93, map: 1, src: 'rom', ow: { bn5tp: 0x41 } },
  { navi: 'Meddy', game: 'bn5', group: 0x93, map: 2, src: 'rom', ow: { bn5tp: 0x44 } },
  { navi: 'ToadMan', game: 'bn5', group: 0x93, map: 2, src: 'rom', ow: { bn5tc: 0x4A } },
  { navi: 'LarkMan', game: 'bn5', group: 0x94, map: 1, src: 'rom', ow: { bn5tp: 0x50, bn5tc: 0x50 } },
  { navi: 'CosmoMan', game: 'bn5', group: 0x86, map: 5, src: 'rom', ow: { bn5tp: 0x4F, bn5tc: 0x4F } },
  // BN4 — from the ROM
  { navi: 'TopMan', game: 'bn4', group: 0x91, map: 0, src: 'rom', spOnly: true },
  { navi: 'FireMan', game: 'bn4', group: 0x91, map: 1, src: 'rom', ow: { bn4rs: 0x4F, bn4bm: 0x4F } },
  { navi: 'Roll', game: 'bn4', group: 0x91, map: 2, src: 'rom', ow: { bn4rs: 0x41, bn4bm: 0x41 } },
  { navi: 'AquaMan', game: 'bn4', group: 0x90, map: 0, src: 'rom', ow: { bn4rs: 0x51, bn4bm: 0x51 } },
  { navi: 'GutsMan', game: 'bn4', group: 0x90, map: 1, src: 'rom', ow: { bn4rs: 0x42, bn4bm: 0x42 } },
  { navi: 'SparkMan', game: 'bn4', group: 0x90, map: 2, src: 'rom', spOnly: true },
  { navi: 'WoodMan', game: 'bn4', group: 0x92, map: 0, src: 'rom', ow: { bn4rs: 0x47, bn4bm: 0x47 } },
  { navi: 'BurnerMan', game: 'bn4', group: 0x92, map: 1, src: 'rom', ow: { bn4rs: 0x57, bn4bm: 0x57 } },
  { navi: 'VideoMan', game: 'bn4', group: 0x92, map: 2, src: 'rom', ow: { bn4rs: 0x5F, bn4bm: 0x5F } },
  { navi: 'WindMan', game: 'bn4', group: 0x93, map: 0, src: 'rom', ow: { bn4rs: 0x54, bn4bm: 0x54 } },
  { navi: 'ThunderMan', game: 'bn4', group: 0x93, map: 1, src: 'rom', ow: { bn4rs: 0x58, bn4bm: 0x58 } },
  { navi: 'KendoMan', game: 'bn4', group: 0x93, map: 2, src: 'rom', ow: { bn4rs: 0x60, bn4bm: 0x60 } },
  { navi: 'ColdMan', game: 'bn4', group: 0x93, map: 3, src: 'rom', ow: { bn4rs: 0x56, bn4bm: 0x56 } },
  { navi: 'JunkMan', game: 'bn4', group: 0x94, map: 1, src: 'rom', ow: { bn4rs: 0x5A, bn4bm: 0x5A } },
  { navi: 'MetalMan', game: 'bn4', group: 0x94, map: 2, src: 'rom', ow: { bn4rs: 0x55, bn4bm: 0x55 } },
  { navi: 'LaserMan', game: 'bn4', group: 0x94, map: 4, src: 'rom', ow: { bn4rs: 0x5E, bn4bm: 0x5E } },
  // BN4's two "HealNavi" sets (owner, 3 Dec 2026, named HeelNavi): not in BN4's random battles (story fights), so placed by the
  // app — the weaker on Undernet 1–3, the stronger on 4–6 — walking like the net's NPCs (walk); A starts the battle, the SP
  // ghost follows as for the other models. 0x46 and 0x4D are the same sprite block in two palettes.
  // Net sprites: BN4's NPC 0x4D (purple, palette 0) for HeelNavi and 0x46 (dark grey, palette 3 in the game's
  // OverworldNPCSpriteVariations table) for HeelNaviX — which set the game pairs with which isn't traced (app choice).
  ...[0, 1, 2].map(map => ({ navi: 'HeelNavi', game: 'bn4', group: 0x94, map, src: 'app', ow: { bn4rs: 0x4D, bn4bm: 0x4D }, walk: true })),
  ...[3, 4, 5].map(map => ({ navi: 'HeelNaviX', game: 'bn4', group: 0x94, map, src: 'app', ow: { bn4rs: 0x46, bn4bm: 0x46 }, walk: true })),
];
export const GHOST_CHANCE = 10; // 1 in 10 of a map's random battles, once its Navi is beaten (owner)
