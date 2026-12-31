// The merged BN4 + BN5 + BN6 net (owner's merge list, approved 2 Dec 2026). App-made layout; every map, link and
// encounter in it comes from the games. Map keys are 'game:GG-M' (GG the map group in hex, M the map number).
//   replace: a map of one game that is played as another game's map of the same name (the larger layout wins). Links that
//            led into a replaced map arrive at a marked gateway pad in its replacement, which leads back.
//   pools:   where a merged map's random battles come from (each listed game equally likely, then a formation of that
//            game's map at random). A map not listed uses its own. BN6's ACDC Area is much stronger than BN4's and BN5's,
//            so its battles stay in one zone of the merged ACDC Area (ACDC Area 3).
//   names:   the games' own area names (each game's map-name text).
export default {
  start: { game: 'bn6', group: 0x90, map: 0, x: 0, y: 0, dir: 4 },
  // Story computers (0x80–0x8A; owner, 8 Dec 2026: free areas to explore) are in too; map counts from each group's coordinate
  // table (the distance to the next group's).
  groups: { bn6: [0x80, 0x81, 0x82, 0x83, 0x85, 0x88, 0x8C, 0x8D, 0x90, 0x91, 0x92, 0x93, 0x94, 0x95, 0x96], bn5: [0x80, 0x81, 0x82, 0x83, 0x84, 0x86, 0x88, 0x8A, 0x8C, 0x8D, 0x8E, 0x90, 0x91, 0x92, 0x93, 0x94], bn4: [0x80, 0x81, 0x82, 0x88, 0x8C, 0x8D, 0x8E, 0x90, 0x91, 0x92, 0x93, 0x94],
    // BN3 (owner, 14 Dec 2026: add its areas and computers that BN4–6 lack; its ACDC Area, Undernet and the kids' homepages are
    // played as the merged net's own, so their links arrive at gateways there)
    bn3: [0x80, 0x81, 0x82, 0x83, 0x88, 0x90, 0x91, 0x92, 0x93, 0x94, 0x95],
    bn2: [0x80, 0x81, 0x82, 0x83, 0x84, 0x85, 0x88, 0x90, 0x91, 0x92, 0x93, 0x94],
    bn1: [0x80, 0x81, 0x82, 0x83, 0x84, 0x85, 0x88, 0x89, 0x8A, 0x8B, 0x90] },
  maps: { bn6: { 0x80: 2, 0x81: 3, 0x82: 3, 0x83: 3, 0x85: 5, 0x88: 7, 0x8C: 16, 0x8D: 16, 0x90: 3, 0x91: 3, 0x92: 2, 0x93: 2, 0x94: 3, 0x95: 4, 0x96: 3 }, bn5: { 0x80: 2, 0x81: 4, 0x82: 4, 0x83: 4, 0x84: 5, 0x86: 9, 0x88: 6, 0x8A: 3, 0x8C: 16, 0x8D: 14, 0x8E: 16, 0x90: 2, 0x91: 2, 0x92: 3, 0x93: 3, 0x94: 6 }, bn4: { 0x80: 2, 0x81: 4, 0x82: 5, 0x88: 8, 0x8C: 16, 0x8D: 12, 0x8E: 16, 0x90: 3, 0x91: 4, 0x92: 3, 0x93: 4, 0x94: 8 },
    bn3: { 0x80: 2, 0x81: 4, 0x82: 5, 0x83: 5, 0x88: 4, 0x90: 4, 0x91: 3, 0x92: 3, 0x93: 4, 0x94: 8, 0x95: 3 },
    bn2: { 0x80: 2, 0x81: 4, 0x82: 5, 0x83: 5, 0x84: 5, 0x85: 6, 0x88: 4, 0x90: 6, 0x91: 6, 0x92: 5, 0x93: 5, 0x94: 12 },
    bn1: { 0x80: 5, 0x81: 2, 0x82: 6, 0x83: 5, 0x84: 4, 0x85: 6, 0x88: 4, 0x89: 2, 0x8A: 1, 0x8B: 1, 0x90: 16 } },
  replace: {
    // ACDC Area: BN5's layout (ACDC Area 1–3; Area 3 is a Liberation map)
    'bn6:94-2': 'bn5:90-0', 'bn4:90-0': 'bn5:90-0', 'bn4:90-1': 'bn5:90-1', 'bn4:90-2': 'bn5:86-0',
    // Undernet: BN4's six maps
    'bn5:94-0': 'bn4:94-0', 'bn5:94-1': 'bn4:94-1', 'bn5:94-2': 'bn4:94-2', 'bn5:86-5': 'bn4:94-3',
    'bn6:95-0': 'bn4:94-0', 'bn6:95-1': 'bn4:94-1', 'bn6:95-2': 'bn4:94-2',
    // BN3 (owner, 14 Dec 2026): ACDC Area 1–3, Undernet 1–7 and Lan's / Mayl's / Dex's / Yai's HPs played as the merged net's own;
    // its squares (90-3 ACDC Square, 94-7 Under Square) stay
    'bn3:90-0': 'bn5:90-0', 'bn3:90-1': 'bn5:90-1', 'bn3:90-2': 'bn5:86-0',
    'bn3:94-0': 'bn4:94-0', 'bn3:94-1': 'bn4:94-1', 'bn3:94-2': 'bn4:94-2', 'bn3:94-3': 'bn4:94-3', 'bn3:94-4': 'bn4:94-4', 'bn3:94-5': 'bn4:94-5', 'bn3:94-6': 'bn4:94-5',
    'bn3:88-0': 'bn5:88-0', 'bn3:88-1': 'bn5:88-1', 'bn3:88-2': 'bn5:88-2', 'bn3:88-3': 'bn5:88-3',
    // BN2 (owner, 14 Dec 2026): the kids' homepages, Yumland / Netopia (BN4's YumLand and Netopia Areas) and the Undernet
    // (BN4's) play on the newer maps. Which of BN2's 92 / 93 is Yumland and which Netopia is inferred (group order, links).
    'bn2:88-0': 'bn5:88-0', 'bn2:88-1': 'bn5:88-1', 'bn2:88-2': 'bn5:88-2', 'bn2:88-3': 'bn5:88-3',
    'bn2:92-0': 'bn4:93-0', 'bn2:92-1': 'bn4:93-0', 'bn2:92-2': 'bn4:93-0', 'bn2:93-0': 'bn4:93-1', 'bn2:93-1': 'bn4:93-1', 'bn2:93-2': 'bn4:93-1', 'bn2:93-3': 'bn4:93-1',
    // BN1 (owner, 14 Dec 2026): the kids' homepages play on BN5's.
    'bn1:88-0': 'bn5:88-0', 'bn1:88-1': 'bn5:88-1', 'bn1:88-2': 'bn5:88-2', 'bn1:88-3': 'bn5:88-3',
    'bn2:94-0': 'bn4:94-0', 'bn2:94-1': 'bn4:94-1', 'bn2:94-2': 'bn4:94-2', 'bn2:94-3': 'bn4:94-3', 'bn2:94-4': 'bn4:94-4', 'bn2:94-5': 'bn4:94-5', 'bn2:94-6': 'bn4:94-5',
    // Lan's, Mayl's, Dex's, Yai's homepages: BN5's
    'bn6:88-0': 'bn5:88-0', 'bn4:88-0': 'bn5:88-0', 'bn4:88-1': 'bn5:88-1', 'bn4:88-2': 'bn5:88-2', 'bn4:88-3': 'bn5:88-3',
  },
  pools: {
    'bn5:90-0': ['bn5:90-0', 'bn4:90-0', 'bn3:90-0'],
    'bn5:90-1': ['bn5:90-1', 'bn5:86-0', 'bn4:90-1', 'bn4:90-2', 'bn3:90-1'],
    'bn5:86-0': ['bn6:94-2', 'bn3:90-2'], // the zone for BN6's stronger ACDC battles
    'bn4:94-0': ['bn4:94-0', 'bn5:94-0', 'bn6:95-0', 'bn3:94-0'], 'bn4:94-1': ['bn4:94-1', 'bn5:94-1', 'bn6:95-1', 'bn3:94-1'], 'bn4:94-2': ['bn4:94-2', 'bn5:94-2', 'bn6:95-2', 'bn3:94-2'],
    'bn4:94-3': ['bn4:94-3', 'bn5:86-5', 'bn3:94-3'], 'bn4:94-4': ['bn4:94-4', 'bn3:94-4'], 'bn4:94-5': ['bn4:94-5', 'bn3:94-5', 'bn3:94-6'], // BN3's Undernet 1–7 play on BN4's (owner, 14 Dec 2026)
    'bn5:88-0': ['bn5:88-0', 'bn4:88-0', 'bn6:88-0'], 'bn5:88-1': ['bn5:88-1', 'bn4:88-1'], 'bn5:88-2': ['bn5:88-2', 'bn4:88-2'], 'bn5:88-3': ['bn5:88-3', 'bn4:88-3'],
  },
  // Homepages for sale (owner, 8 Dec 2026): a small and a large one in every area outside the games' homepages, the
  // Undernet, Underground, Graveyard, Nebula and Black Earth. Each stands in the middle of one of the area's giant square
  // dead ends (owner, 9 Dec 2026: an 11×11-cell or larger walkable square, no warp inside, one opening; found by a
  // scan of every area map, fixed here). Areas with fewer such squares keep their open-floor spots. A
  // small one is one of BN6's unused small computers, a large one one of BN5's (about three times the floor).
  homePrices: { small: 3000, large: 10000 },
  homes: [
    { id: 'h0', area: 'Central', at: 'bn6:90-0', x: -108, y: -276, z: 0, size: 'small', home: 'bn6:8C-0' },
    { id: 'h1', area: 'Central', at: 'bn6:90-1', x: 12, y: 116, z: 0, size: 'large', home: 'bn5:8E-0' },
    { id: 'h2', area: 'Seaside', at: 'bn6:91-0', x: 364, y: -124, z: 0, size: 'small', home: 'bn6:8C-2' },
    { id: 'h3', area: 'Seaside', at: 'bn6:91-2', x: 196, y: -532, z: 0, size: 'large', home: 'bn5:8E-1' },
    { id: 'h4', area: 'Green', at: 'bn6:92-0', x: -332, y: -180, z: 32, size: 'small', home: 'bn6:8C-3' },
    { id: 'h5', area: 'Green', at: 'bn6:92-1', x: 396, y: -204, z: 32, size: 'large', home: 'bn5:8E-2' },
    { id: 'h6', area: 'Sky', at: 'bn6:94-1', x: -628, y: 84, z: 0, size: 'small', home: 'bn6:8C-4' },
    { id: 'h7', area: 'Sky', at: 'bn6:94-1', x: -180, y: 276, z: 0, size: 'large', home: 'bn5:8E-3' },
    { id: 'h8', area: 'ACDC', at: 'bn5:90-0', x: -204, y: -180, z: 0, size: 'small', home: 'bn6:8C-5' },
    { id: 'h9', area: 'ACDC', at: 'bn5:90-1', x: 92, y: 84, z: 0, size: 'large', home: 'bn5:8E-4' },
    { id: 'h10', area: 'Oran', at: 'bn5:91-0', x: 164, y: 76, z: 0, landing: true, size: 'small', home: 'bn6:8C-6' },
    { id: 'h11', area: 'Oran', at: 'bn5:91-1', x: 20, y: 124, z: 0, size: 'large', home: 'bn5:8E-5' },
    { id: 'h12', area: 'SciLab', at: 'bn5:92-1', x: 260, y: -228, z: 0, size: 'small', home: 'bn6:8C-7' },
    { id: 'h13', area: 'SciLab', at: 'bn5:92-2', x: 452, y: -4, z: 0, size: 'large', home: 'bn5:8E-6' },
    { id: 'h14', area: 'End', at: 'bn5:93-0', x: -268, y: 316, z: 0, size: 'small', home: 'bn6:8C-8' },
    { id: 'h15', area: 'End', at: 'bn5:93-2', x: 212, y: -132, z: 0, size: 'large', home: 'bn5:8E-7' },
    { id: 'h16', area: 'Town', at: 'bn4:91-1', x: 292, y: -36, z: 64, size: 'small', home: 'bn6:8C-9' },
    { id: 'h17', area: 'Town', at: 'bn4:91-2', x: 44, y: -404, z: 0, size: 'large', home: 'bn5:8E-8' },
    { id: 'h18', area: 'Park', at: 'bn4:92-2', x: 36, y: -340, z: 0, size: 'small', home: 'bn6:8C-11' },
    { id: 'h19', area: 'Park', at: 'bn4:92-2', x: -124, y: 428, z: 0, size: 'large', home: 'bn5:8E-9' },
    { id: 'h20', area: 'YumLand', at: 'bn4:93-0', x: -356, y: 292, z: 0, size: 'small', home: 'bn6:8C-12' },
    { id: 'h21', area: 'YumLand', at: 'bn4:93-0', x: 20, y: -396, z: 0, landing: true, size: 'large', home: 'bn5:8E-10' },
    { id: 'h22', area: 'Netopia', at: 'bn4:93-1', x: -156, y: -292, z: 64, size: 'small', home: 'bn6:8C-13' },
    { id: 'h23', area: 'Netopia', at: 'bn4:93-1', x: -284, y: -164, z: 64, size: 'large', home: 'bn5:8E-11' },
    { id: 'h24', area: 'NetFrica', at: 'bn4:93-2', x: -244, y: -172, z: 0, size: 'small', home: 'bn6:8C-14' },
    { id: 'h25', area: 'NetFrica', at: 'bn4:93-2', x: 276, y: 84, z: 0, size: 'large', home: 'bn5:8E-12' },
    { id: 'h26', area: 'Sharo', at: 'bn4:93-3', x: 92, y: -252, z: -64, size: 'small', home: 'bn6:8D-2' },
    { id: 'h27', area: 'Sharo', at: 'bn4:93-3', x: -12, y: 92, z: 0, size: 'large', home: 'bn5:8E-13' },
  ],
  // Story computers as free areas (owner, 8 Dec 2026): each one the net doesn't already reach through the game's own links
  // gets an open link on a giant square dead end left over by the homepages (owner, 9 Dec 2026), else open floor; its
  // way back stands on its first link spot. BN4's first computer (Town Area 1) and BN5's 0x8A maps (ACDC Area 3, SciLab 3)
  // are reached by the games' own links.
  comps: [
    { id: 'c0', name: 'Robot Control Comp', area: 'Central', at: 'bn6:90-0', x: 84, y: 140, z: 0, enter: 'bn6:80-0' },
    { id: 'c1', name: 'Aquarium Comp', area: 'Seaside', at: 'bn6:91-0', x: 364, y: 4, z: 0, enter: 'bn6:81-0' },
    { id: 'c2', name: 'JudgeTree Comp', area: 'Green', at: 'bn6:92-0', x: 436, y: -180, z: 32, enter: 'bn6:82-0' },
    { id: 'c3', name: 'Mr. Weather Comp', area: 'Sky', at: 'bn6:94-0', x: -380, y: 316, z: 32, landing: true, enter: 'bn6:83-0' },
    { id: 'c4', name: 'Pavilion Comp 1', area: 'Underground', at: 'bn6:93-0', x: 276, y: 124, z: 0, enter: 'bn6:85-0' },
    { id: 'c5', name: 'Pavilion Comp 2', area: 'Central', at: 'bn6:90-0', x: -60, y: 60, z: 0, enter: 'bn6:85-1' },
    { id: 'c6', name: 'Pavilion Comp 3', area: 'Seaside', at: 'bn6:91-0', x: -180, y: 12, z: 0, enter: 'bn6:85-2' },
    { id: 'c7', name: 'Pavilion Comp 4', area: 'Green', at: 'bn6:92-1', x: 396, y: -76, z: 32, enter: 'bn6:85-3' },
    { id: 'c8', name: 'CopyBot Comp', area: 'Sky', at: 'bn6:94-0', x: -380, y: 60, z: 32, landing: true, enter: 'bn6:85-4' },
    { id: 'c9', name: 'BN5 Comp 80', area: 'ACDC', at: 'bn5:90-0', x: -204, y: -52, z: 0, enter: 'bn5:80-0' },
    { id: 'c10', name: 'BN5 Comp 82', area: 'Oran', at: 'bn5:91-0', x: -28, y: 396, z: 64, landing: true, enter: 'bn5:82-0' },
    { id: 'c11', name: 'BN5 Comp 83', area: 'SciLab', at: 'bn5:92-0', x: 364, y: -4, z: 0, enter: 'bn5:83-0' },
    { id: 'c12', name: 'BN5 Comp 84-1', area: 'End', at: 'bn5:93-0', x: -12, y: -260, z: 0, enter: 'bn5:84-0' },
    { id: 'c13', name: 'BN5 Comp 84-2', area: 'Nebula', at: 'bn5:86-6', x: -244, y: 436, z: 0, enter: 'bn5:84-1' },
    { id: 'c14', name: 'BN5 Comp 84-3', area: 'ACDC', at: 'bn5:90-0', x: 116, y: 12, z: 0, enter: 'bn5:84-2' },
    { id: 'c15', name: 'BN5 Comp 84-4', area: 'Oran', at: 'bn5:91-0', x: -332, y: 52, z: 128, landing: true, enter: 'bn5:84-3' },
    { id: 'c16', name: 'BN5 Comp 84-5', area: 'SciLab', at: 'bn5:92-1', x: 324, y: 28, z: 0, enter: 'bn5:84-4' },
    { id: 'c17', name: 'BN4 Comp 81', area: 'Town', at: 'bn4:91-2', x: 20, y: 292, z: 0, enter: 'bn4:81-0' },
    { id: 'c18', name: 'BN4 Comp 82', area: 'Park', at: 'bn4:92-2', x: 4, y: 428, z: 0, enter: 'bn4:82-0' },
    // BN3 (owner, 14 Dec 2026): its computers on its squares, and the Secret Area (reached in the game by a story event in the
    // Under Square) on the Under Square; spots from the squares' open floor (src/ui/net.mjs freeSpots)
    { id: 'c19', name: 'BN3 Comp 80', area: 'ACDC Square', at: 'bn3:90-3', x: -220, y: 108, z: 0, landing: true, enter: 'bn3:80-0' },
    { id: 'c20', name: 'BN3 Comp 81', area: 'SciLab Square', at: 'bn3:91-2', x: -124, y: 220, z: 0, enter: 'bn3:81-0' },
    { id: 'c21', name: 'BN3 Comp 82', area: 'Beach Square', at: 'bn3:93-2', x: -164, y: -36, z: 0, enter: 'bn3:82-0' },
    { id: 'c22', name: 'BN3 Comp 83', area: 'Under Square', at: 'bn3:94-7', x: -220, y: -52, z: 0, enter: 'bn3:83-0' },
    { id: 'c23', name: 'Secret Area 1', area: 'Under Square', at: 'bn3:94-7', x: 196, y: -68, z: 0, enter: 'bn3:95-0' },
    // BN2 (owner, 14 Dec 2026): its story computers (entered from the real world in the game) on Den and Koto Square; spots
    // from the squares' open floor (src/ui/net.mjs freeSpots)
    { id: 'c24', name: 'BN2 Comp 80', area: 'Den Square', at: 'bn2:90-3', x: -108, y: -92, z: 0, landing: true, enter: 'bn2:80-0' },
    { id: 'c25', name: 'BN2 Comp 81', area: 'Den Square', at: 'bn2:90-3', x: -124, y: 76, z: 0, landing: true, enter: 'bn2:81-0' },
    { id: 'c26', name: 'BN2 Comp 84', area: 'Den Square', at: 'bn2:90-3', x: 52, y: 76, z: 0, landing: true, enter: 'bn2:84-0' },
    { id: 'c27', name: 'BN2 Comp 82', area: 'Koto Square', at: 'bn2:91-2', x: -108, y: -92, z: 0, landing: true, enter: 'bn2:82-0' },
    { id: 'c28', name: 'BN2 Comp 83', area: 'Koto Square', at: 'bn2:91-2', x: 52, y: 76, z: 0, landing: true, enter: 'bn2:83-0' },
    { id: 'c29', name: 'BN2 Comp 85', area: 'Koto Square', at: 'bn2:91-2', x: 44, y: -92, z: 0, landing: true, enter: 'bn2:85-0' },
    // BN1 (owner, 14 Dec 2026): no squares, so its story computers stand on Internet 1–6, one each, on open dead ends
    // (src/ui/net.mjs homeSpots)
    { id: 'c30', name: 'BN1 Comp 80', area: 'Internet 1', at: 'bn1:90-0', x: 116, y: -204, z: 0, enter: 'bn1:80-0' },
    { id: 'c31', name: 'BN1 Comp 81', area: 'Internet 2', at: 'bn1:90-1', x: 164, y: -452, z: 0, enter: 'bn1:81-0' },
    { id: 'c32', name: 'BN1 Comp 82', area: 'Internet 3', at: 'bn1:90-2', x: -68, y: -108, z: 64, enter: 'bn1:82-0' },
    { id: 'c33', name: 'BN1 Comp 83', area: 'Internet 4', at: 'bn1:90-3', x: 492, y: -172, z: 0, enter: 'bn1:83-0' },
    { id: 'c34', name: 'BN1 Comp 84', area: 'Internet 5', at: 'bn1:90-4', x: 196, y: 308, z: 0, enter: 'bn1:84-0' },
    { id: 'c35', name: 'BN1 Comp 85', area: 'Internet 6', at: 'bn1:90-5', x: 204, y: -116, z: 0, enter: 'bn1:85-0' },
  ],
  // Story computer maps the games' own links don't reach from their first map here (their links stand where the story
  // keeps them shut): links from that first map, on its next link spots, and back. A computer is one map group of its game
  // (BN1–3 groups 0x80–0x85); a chain names the first map of each part of that group the group's own links don't join to
  // the first map (E6, 15 Dec 2026: BN3 Comp 82 maps 2, 3 and 4 — the group's tables link them in that order,
  // but each map's own door to the next stands where its arrival doesn't reach, so each is linked; BN3 Comp 83 maps 1 and
  // 3; BN2 Comp 82 map 2 and Comp 83 map 3, and BN1 Comp 84 maps 1 and 3, whose own links reach the rest of their part). New entries go last, so
  // earlier links keep their spots.
  compChain: {
    'bn5:80-0': ['bn5:80-1'], 'bn5:8A-0': ['bn5:8A-2', 'bn5:81-0', 'bn5:81-1', 'bn5:81-2', 'bn5:81-3'], 'bn5:82-0': ['bn5:82-1', 'bn5:82-2', 'bn5:82-3'],
    'bn5:83-0': ['bn5:83-1'], 'bn4:80-0': ['bn4:80-1'], 'bn4:81-0': ['bn4:81-1', 'bn4:81-2'], 'bn4:81-2': ['bn4:81-3'],
    'bn3:82-0': ['bn3:82-2', 'bn3:82-3', 'bn3:82-4'], 'bn3:83-0': ['bn3:83-2', 'bn3:83-4', 'bn3:83-1', 'bn3:83-3'],
    'bn1:83-0': ['bn1:83-1', 'bn1:83-2', 'bn1:83-3', 'bn1:83-4'], 'bn1:84-0': ['bn1:84-1', 'bn1:84-3'], 'bn1:85-0': ['bn1:85-1', 'bn1:85-2', 'bn1:85-3', 'bn1:85-4', 'bn1:85-5'],
    'bn2:80-0': ['bn2:80-1'], 'bn2:81-0': ['bn2:81-1', 'bn2:81-2', 'bn2:81-3'], 'bn2:82-0': ['bn2:82-1', 'bn2:82-2'], 'bn2:83-0': ['bn2:83-1', 'bn2:83-2', 'bn2:83-3'], 'bn2:85-0': ['bn2:85-1', 'bn2:85-2', 'bn2:85-3', 'bn2:85-4', 'bn2:85-5'],
  },
  // BN6 story maps whose tilemaps are placeholders in the US ROMs: no gateway leads to them.
  placeholders: ['bn6:95-3', 'bn6:96-0', 'bn6:96-2'],
  // Spots for the app's gateways (x, y in map units). Lan's, Mayl's, Dex's and Yai's HP share one layout. F107 (owner, 21 Dec
  // 2026): the rings round the middle stood in open dark floor and MegaMan landed on the first gateway (the jack-in pad).
  // Now the gateways stand on the green track along the cube walls (checked: reachable on foot from the jack-in pad, the
  // pixels round each spot drawn, clear of the pad, the exit to ACDC Area and the homepage links), and MegaMan lands on the
  // jack-in pad (landing) with no gateway on it.
  spots: {
    'bn5:88-0': [[-232, -40], [32, -112], [-120, -112], [128, 88]], 'bn5:88-1': [[-232, -40], [32, -112], [-120, -112], [128, 88]],
    'bn5:88-2': [[-232, -40], [32, -112], [-120, -112], [128, 88]], 'bn5:88-3': [[-232, -40], [32, -112], [-120, -112], [128, 88]],
  },
  landing: { 'bn5:88-0': [-196, -12], 'bn5:88-1': [-196, -12], 'bn5:88-2': [-196, -12], 'bn5:88-3': [-196, -12],
    // Phase 4M: on floor the game's own walls and heights hold, joined to its own warps ([x, y, height]). The automatic pick had
    // taken "floor" at height 0 under or beside a raised one: there no wall stopped MegaMan and he could drop to another deck.
    'bn4:80-0': [308, -36, 0], 'bn4:80-1': [484, -116, 0], 'bn4:81-0': [52, 124, 0], 'bn4:81-1': [324, 164, 0], 'bn4:81-2': [220, 244, 0], 'bn4:81-3': [196, 100, 0], 'bn5:82-2': [-116, -236, 64], 'bn5:84-1': [308, 236, 64],
    'bn1:83-2': [128, -340, -64], 'bn1:85-2': [508, -124, 32], 'bn1:85-4': [-120, -300, 64], 'bn5:8A-2': [20, -76, 32], 'bn6:81-0': [-244, -28, 16], 'bn6:85-0': [-324, 356, 16], 'bn6:85-4': [-116, -316, 32],
    'bn1:84-1': [188, 296] },
  // F127: open squares kept free of gateways, for scenes: ACDC Area 2's large square.
  // Phase 4M (owner, 22 Dec 2026): gateways with a place of their own, by destination. The first four maps' are dedicated landings.
  places: {
    'bn1:83-0': { 'bn1:83-1': [-28, 260], 'bn1:83-2': [-180, 356], 'bn1:83-3': [-524, 28], 'bn1:83-4': [-524, -116] },
    'bn4:80-0': { 'bn4:80-1': [-284, 92] }, // on the platform Town Area 1's own warp leads to (0.478.0; only the story joins it to the rest, which is reached from the second map)
    'bn4:94-2': { 'bn5:8D-13': [60, 276], 'bn6:8D-1': [372, 100], 'bn6:96-1': [-196, -348], 'bn3:94-7': [476, -348], 'bn2:91-1': [-452, -156] },
    'bn5:8A-0': { 'bn5:8A-2': [60, -100], 'bn5:81-0': [-196, -20], 'bn5:81-1': [-276, 132], 'bn5:81-2': [276, 132], 'bn5:81-3': [204, -156] }, 'bn3:82-0': { 'bn3:82-4': [-68, -124] }, 'bn3:83-0': { 'bn3:83-1': [388, -260] }, 'bn1:85-0': { 'bn1:85-2': [-336, 264], 'bn1:85-3': [-336, 216] },
    // BN4's waterway computer: only its water machinery joins the big squares, so two of the links stood where MegaMan could not walk (0.478.0).
    // Now each stands on the end of a walkway he can reach, and the fourth map is reached from the third.
    'bn4:81-0': { 'bn4:81-1': [340, 188], 'bn4:81-2': [116, 220] }, 'bn4:81-2': { 'bn4:81-3': [220, 180] }, 'bn5:80-0': { 'bn5:80-1': [368, 28] }, 'bn5:82-0': { 'bn5:82-1': [-292, -40] },
  },
  landingMaps: ['bn1:83-0', 'bn3:90-3', 'bn4:80-0', 'bn4:94-2', 'bn4:93-0'], // their added squares are never picked for another gateway
  keepClear: { 'bn5:90-1': [[92, -268]] },
  // F107: the BN5 homepages' own links to the other homepages (Mayl's, Dex's, Yai's, SciLab, GargCastle) are bare trigger
  // squares in the dark floor (the game draws nothing there we decode); the app draws a gateway pad on each so none is invisible.
  markHomeLinks: ['bn5:88-0', 'bn5:88-1', 'bn5:88-2', 'bn5:88-3'],
  // Gateways moved off Lan's HP (owner, 8 Dec 2026: too crowded): replaced map → { linked map: map that holds its gateway }.
  // Lan's HP keeps Central Area 1, ACDC HP, Green HP and Sky HP.
  moveGates: {
    'bn5:88-0': { 'bn6:88-3': 'bn5:88-3', 'bn4:88-4': 'bn5:88-3', 'bn4:88-5': 'bn5:88-1', 'bn4:88-6': 'bn5:88-2', 'bn4:88-7': 'bn5:88-4', 'bn2:90-0': 'bn5:88-2', 'bn1:90-0': 'bn5:88-2' }, // BN2 / BN1 (14 Dec 2026): Lan's HP stays at its four
  },
  names: {
    // BN6's story computers by the disassembly's map names; BN5's and BN4's are unnamed here (Comp <group>-<n>).
    bn6: { 0x80: ['Robot Control Comp 1', 'Robot Control Comp 2'], 0x81: ['Aquarium Comp 1', 'Aquarium Comp 2', 'Aquarium Comp 3'], 0x82: ['JudgeTree Comp 1', 'JudgeTree Comp 2', 'JudgeTree Comp 3'], 0x83: ['Mr. Weather Comp 1', 'Mr. Weather Comp 2', 'Mr. Weather Comp 3'], 0x85: ['Pavilion Comp 1', 'Pavilion Comp 2', 'Pavilion Comp 3', 'Pavilion Comp 4', 'CopyBot Comp'], 0x90: ['Central Area 1', 'Central Area 2', 'Central Area 3'], 0x91: ['Seaside Area 1', 'Seaside Area 2', 'Seaside Area 3'], 0x92: ['Green Area 1', 'Green Area 2'], 0x93: ['Underground 1', 'Underground 2'], 0x94: ['Sky Area 1', 'Sky Area 2', 'ACDC Area'], 0x95: ['Undernet 1', 'Undernet 0', 'Undernet 2', 'Undernet 3'], 0x96: ['Graveyard 1', 'Graveyard', 'Immortal Area'], 0x88: ["Lan's HP", 'ACDC HP', '', 'Aquarium HP', '', 'Green HP', 'Sky HP'] },
    bn5: { 0x80: ['BN5 Comp 80-1', 'BN5 Comp 80-2'], 0x81: ['BN5 Comp 81-1', 'BN5 Comp 81-2', 'BN5 Comp 81-3', 'BN5 Comp 81-4'], 0x82: ['BN5 Comp 82-1', 'BN5 Comp 82-2', 'BN5 Comp 82-3', 'BN5 Comp 82-4'], 0x83: ['BN5 Comp 83-1', 'BN5 Comp 83-2', 'BN5 Comp 83-3', 'BN5 Comp 83-4'], 0x84: ['BN5 Comp 84-1', 'BN5 Comp 84-2', 'BN5 Comp 84-3', 'BN5 Comp 84-4', 'BN5 Comp 84-5'], 0x8A: ['BN5 Comp 8A-1', 'BN5 Comp 8A-2', 'BN5 Comp 8A-3'], 0x90: ['ACDC Area 1', 'ACDC Area 2'], 0x91: ['Oran Area 1', 'Oran Area 2'], 0x92: ['SciLab 1', 'SciLab 2', 'SciLab 4'], 0x93: ['End Area 1', 'End Area 3', 'End Area 4'], 0x94: ['Undernet 1', 'Undernet 2', 'Undernet 3', 'Nebula Area 2', 'Nebula Area 4', 'Nebula Area 6'], 0x86: ['ACDC Area 3', 'Oran Area 3', 'SciLab 3', 'End Area 2', 'End Area 5', 'Undernet 4', 'Nebula Area 1', 'Nebula Area 3', 'Nebula Area 5'], 0x88: ["Lan's HP", "Mayl's HP", "Dex's HP", "Yai's HP", 'SciLab HP', 'GargCastle HP'] },
    // BN3: no map-name text in the game; area names from the warp links and group order (90 ACDC → 91 SciLab → 92 Yoka → 93 Beach,
    // each with its square; 94 Undernet + Under Square; 95 Secret Area). Computers unnamed (Comp <group>-<n>).
    bn3: { 0x80: ['BN3 Comp 80-1', 'BN3 Comp 80-2'], 0x81: ['BN3 Comp 81-1', 'BN3 Comp 81-2', 'BN3 Comp 81-3', 'BN3 Comp 81-4'], 0x82: ['BN3 Comp 82-1', 'BN3 Comp 82-2', 'BN3 Comp 82-3', 'BN3 Comp 82-4', 'BN3 Comp 82-5'],
      0x83: ['BN3 Comp 83-1', 'BN3 Comp 83-2', 'BN3 Comp 83-3', 'BN3 Comp 83-4', 'BN3 Comp 83-5'], 0x90: ['ACDC Area 1', 'ACDC Area 2', 'ACDC Area 3', 'ACDC Square'],
      0x91: ['SciLab Area 1', 'SciLab Area 2', 'SciLab Square'], 0x92: ['Yoka Area 1', 'Yoka Area 2', 'Yoka Square'], 0x93: ['Beach Area 1', 'Beach Area 2', 'Beach Square', 'Hades Area'],
      0x94: ['Undernet 1', 'Undernet 2', 'Undernet 3', 'Undernet 4', 'Undernet 5', 'Undernet 6', 'Undernet 7', 'Under Square'], 0x95: ['Secret Area 1', 'Secret Area 2', 'Secret Area 3'] },
    // BN2: names from group order and links (90 Den 1–3 + Den Square, 91 Koto 1–2 + Koto Square, 94-7–9 WWW Area 1–3 (the
    // post-game maps with BN2's strongest viruses and Bass's ghost), 94-10 Under Square). Small story maps and computers unnamed.
    bn2: { 0x80: ['BN2 Comp 80-1', 'BN2 Comp 80-2'], 0x81: ['BN2 Comp 81-1', 'BN2 Comp 81-2', 'BN2 Comp 81-3', 'BN2 Comp 81-4'], 0x82: ['BN2 Comp 82-1', 'BN2 Comp 82-2', 'BN2 Comp 82-3', 'BN2 Comp 82-4', 'BN2 Comp 82-5'],
      0x83: ['BN2 Comp 83-1', 'BN2 Comp 83-2', 'BN2 Comp 83-3', 'BN2 Comp 83-4', 'BN2 Comp 83-5'], 0x84: ['BN2 Comp 84-1', 'BN2 Comp 84-2', 'BN2 Comp 84-3', 'BN2 Comp 84-4', 'BN2 Comp 84-5'],
      0x85: ['BN2 Comp 85-1', 'BN2 Comp 85-2', 'BN2 Comp 85-3', 'BN2 Comp 85-4', 'BN2 Comp 85-5', 'BN2 Comp 85-6'],
      0x90: ['Den Area 1', 'Den Area 2', 'Den Area 3', 'Den Square', 'BN2 Net 90-5', 'BN2 Net 90-6'], 0x91: ['Koto Area 1', 'Koto Area 2', 'Koto Square', 'BN2 Net 91-4', 'BN2 Net 91-5', 'BN2 Net 91-6'],
      0x92: ['Yumland Area 1', 'Yumland Area 2', 'Yumland Square', 'BN2 Net 92-4', 'BN2 Net 92-5'], 0x93: ['Netopia Area 1', 'Netopia Area 2', 'Netopia Area 3', 'Netopia Square', 'BN2 Net 93-5'],
      0x94: ['Undernet 1', 'Undernet 2', 'Undernet 3', 'Undernet 4', 'Undernet 5', 'Undernet 6', 'Undernet 7', 'WWW Area 1', 'WWW Area 2', 'WWW Area 3', 'Under Square', 'BN2 Net 94-12'] },
    // BN1: Internet 1–16 by map number (the game's own numbering of its one Internet group); its computers and the other
    // homepages unnamed.
    bn1: { 0x80: ['BN1 Comp 80-1', 'BN1 Comp 80-2', 'BN1 Comp 80-3', 'BN1 Comp 80-4', 'BN1 Comp 80-5'], 0x81: ['BN1 Comp 81-1', 'BN1 Comp 81-2'],
      0x82: ['BN1 Comp 82-1', 'BN1 Comp 82-2', 'BN1 Comp 82-3', 'BN1 Comp 82-4', 'BN1 Comp 82-5', 'BN1 Comp 82-6'], 0x83: ['BN1 Comp 83-1', 'BN1 Comp 83-2', 'BN1 Comp 83-3', 'BN1 Comp 83-4', 'BN1 Comp 83-5'],
      0x84: ['BN1 Comp 84-1', 'BN1 Comp 84-2', 'BN1 Comp 84-3', 'BN1 Comp 84-4'], 0x85: ['BN1 Comp 85-1', 'BN1 Comp 85-2', 'BN1 Comp 85-3', 'BN1 Comp 85-4', 'BN1 Comp 85-5', 'BN1 Comp 85-6'],
      0x89: ['BN1 HP 89-1', 'BN1 HP 89-2'], 0x8A: ['BN1 HP 8A'], 0x8B: ['BN1 HP 8B'],
      0x90: Array.from({ length: 16 }, (_, i) => `Internet ${i + 1}`) },
    bn4: { 0x80: ['BN4 Comp 80-1', 'BN4 Comp 80-2'], 0x81: ['BN4 Comp 81-1', 'BN4 Comp 81-2', 'BN4 Comp 81-3', 'BN4 Comp 81-4'], 0x82: ['BN4 Comp 82-1', 'BN4 Comp 82-2', 'BN4 Comp 82-3', 'BN4 Comp 82-4', 'BN4 Comp 82-5'], 0x90: ['ACDC Area 1', 'ACDC Area 2', 'ACDC Area 3'], 0x91: ['Town Area 1', 'Town Area 2', 'Town Area 3', 'Town Area 4'], 0x92: ['Park Area 1', 'Park Area 2', 'Park Area 3'], 0x93: ['YumLand Area', 'Netopia Area', 'NetFrica Area', 'Sharo Area'], 0x94: ['Undernet 1', 'Undernet 2', 'Undernet 3', 'Undernet 4', 'Undernet 5', 'Undernet 6', 'Black Earth 1', 'Black Earth 2'], 0x88: ["Lan's HP", "Mayl's HP", "Dex's HP", "Yai's HP", 'Hotel HP', 'Castillo HP', 'JomonElec HP', 'SpaceCtr HP'] },
  },
};
