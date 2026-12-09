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
  groups: { bn6: [0x88, 0x8C, 0x8D, 0x90, 0x91, 0x92, 0x93, 0x94, 0x95, 0x96], bn5: [0x86, 0x88, 0x8C, 0x8D, 0x8E, 0x90, 0x91, 0x92, 0x93, 0x94], bn4: [0x88, 0x8C, 0x8D, 0x8E, 0x90, 0x91, 0x92, 0x93, 0x94] },
  maps: { bn6: { 0x88: 7, 0x8C: 16, 0x8D: 16, 0x90: 3, 0x91: 3, 0x92: 2, 0x93: 2, 0x94: 3, 0x95: 4, 0x96: 3 }, bn5: { 0x86: 9, 0x88: 6, 0x8C: 16, 0x8D: 14, 0x8E: 16, 0x90: 2, 0x91: 2, 0x92: 3, 0x93: 3, 0x94: 6 }, bn4: { 0x88: 8, 0x8C: 16, 0x8D: 12, 0x8E: 16, 0x90: 3, 0x91: 4, 0x92: 3, 0x93: 4, 0x94: 8 } },
  replace: {
    // ACDC Area: BN5's layout (ACDC Area 1–3; Area 3 is a Liberation map)
    'bn6:94-2': 'bn5:90-0', 'bn4:90-0': 'bn5:90-0', 'bn4:90-1': 'bn5:90-1', 'bn4:90-2': 'bn5:86-0',
    // Undernet: BN4's six maps
    'bn5:94-0': 'bn4:94-0', 'bn5:94-1': 'bn4:94-1', 'bn5:94-2': 'bn4:94-2', 'bn5:86-5': 'bn4:94-3',
    'bn6:95-0': 'bn4:94-0', 'bn6:95-1': 'bn4:94-1', 'bn6:95-2': 'bn4:94-2',
    // Lan's, Mayl's, Dex's, Yai's homepages: BN5's
    'bn6:88-0': 'bn5:88-0', 'bn4:88-0': 'bn5:88-0', 'bn4:88-1': 'bn5:88-1', 'bn4:88-2': 'bn5:88-2', 'bn4:88-3': 'bn5:88-3',
  },
  pools: {
    'bn5:90-0': ['bn5:90-0', 'bn4:90-0'],
    'bn5:90-1': ['bn5:90-1', 'bn5:86-0', 'bn4:90-1', 'bn4:90-2'],
    'bn5:86-0': ['bn6:94-2'], // the zone for BN6's stronger ACDC battles
    'bn4:94-0': ['bn4:94-0', 'bn5:94-0', 'bn6:95-0'], 'bn4:94-1': ['bn4:94-1', 'bn5:94-1', 'bn6:95-1'], 'bn4:94-2': ['bn4:94-2', 'bn5:94-2', 'bn6:95-2'],
    'bn4:94-3': ['bn4:94-3', 'bn5:86-5'],
    'bn5:88-0': ['bn5:88-0', 'bn4:88-0', 'bn6:88-0'], 'bn5:88-1': ['bn5:88-1', 'bn4:88-1'], 'bn5:88-2': ['bn5:88-2', 'bn4:88-2'], 'bn5:88-3': ['bn5:88-3', 'bn4:88-3'],
  },
  // Homepages for sale (owner, 8 Dec 2026): a small and a large one in every area outside the games' homepages, the
  // Undernet, Underground, Graveyard, Nebula and Black Earth, each on an empty square platform (or, where an area has none,
  // open floor clear of its links, signs, objects, NPCs and mystery data; picked by an app heuristic and fixed here). A
  // small one is one of BN6's unused small computers, a large one one of BN5's (about three times the floor).
  homePrices: { small: 3000, large: 10000 },
  homes: [
    { id: 'h0', area: 'Central', at: 'bn6:90-0', x: -220, y: 252, z: 0, size: 'small', home: 'bn6:8C-0' },
    { id: 'h1', area: 'Central', at: 'bn6:90-1', x: 108, y: 228, z: 0, size: 'large', home: 'bn5:8E-0' },
    { id: 'h2', area: 'Seaside', at: 'bn6:91-0', x: -100, y: 52, z: 0, size: 'small', home: 'bn6:8C-2' },
    { id: 'h3', area: 'Seaside', at: 'bn6:91-1', x: -20, y: 260, z: 0, size: 'large', home: 'bn5:8E-1' },
    { id: 'h4', area: 'Green', at: 'bn6:92-0', x: 52, y: -44, z: 32, size: 'small', home: 'bn6:8C-3' },
    { id: 'h5', area: 'Green', at: 'bn6:92-1', x: 396, y: 52, z: 32, size: 'large', home: 'bn5:8E-2' },
    { id: 'h6', area: 'Sky', at: 'bn6:94-0', x: -364, y: 172, z: 0, size: 'small', home: 'bn6:8C-4' },
    { id: 'h7', area: 'Sky', at: 'bn6:94-1', x: -324, y: -124, z: 0, size: 'large', home: 'bn5:8E-3' },
    { id: 'h8', area: 'ACDC', at: 'bn5:90-0', x: -204, y: 76, z: 0, size: 'small', home: 'bn6:8C-5' },
    { id: 'h9', area: 'ACDC', at: 'bn5:86-0', x: -20, y: -348, z: 0, size: 'large', home: 'bn5:8E-4' },
    { id: 'h10', area: 'Oran', at: 'bn5:91-0', x: 148, y: 324, z: 0, size: 'small', home: 'bn6:8C-6' },
    { id: 'h11', area: 'Oran', at: 'bn5:91-1', x: 20, y: 124, z: 0, size: 'large', home: 'bn5:8E-5' },
    { id: 'h12', area: 'SciLab', at: 'bn5:92-0', x: -356, y: 4, z: 0, size: 'small', home: 'bn6:8C-7' },
    { id: 'h13', area: 'SciLab', at: 'bn5:92-1', x: 4, y: 28, z: 0, size: 'large', home: 'bn5:8E-6' },
    { id: 'h14', area: 'End', at: 'bn5:93-0', x: -268, y: 316, z: 0, size: 'small', home: 'bn6:8C-8' },
    { id: 'h15', area: 'End', at: 'bn5:93-2', x: 340, y: 156, z: 0, size: 'large', home: 'bn5:8E-7' },
    { id: 'h16', area: 'Town', at: 'bn4:91-1', x: 292, y: -36, z: 64, size: 'small', home: 'bn6:8C-9' },
    { id: 'h17', area: 'Town', at: 'bn4:91-2', x: 44, y: -404, z: 0, size: 'large', home: 'bn5:8E-8' },
    { id: 'h18', area: 'Park', at: 'bn4:92-2', x: 36, y: -340, z: 0, size: 'small', home: 'bn6:8C-11' },
    { id: 'h19', area: 'Park', at: 'bn4:92-2', x: -220, y: 244, z: 0, size: 'large', home: 'bn5:8E-9' },
    { id: 'h20', area: 'YumLand', at: 'bn4:93-0', x: -220, y: 292, z: 0, size: 'small', home: 'bn6:8C-12' },
    { id: 'h21', area: 'YumLand', at: 'bn4:93-0', x: 196, y: -60, z: 0, size: 'large', home: 'bn5:8E-10' },
    { id: 'h22', area: 'Netopia', at: 'bn4:93-1', x: -156, y: -292, z: 64, size: 'small', home: 'bn6:8C-13' },
    { id: 'h23', area: 'Netopia', at: 'bn4:93-1', x: -284, y: -164, z: 64, size: 'large', home: 'bn5:8E-11' },
    { id: 'h24', area: 'NetFrica', at: 'bn4:93-2', x: -244, y: -172, z: 0, size: 'small', home: 'bn6:8C-14' },
    { id: 'h25', area: 'NetFrica', at: 'bn4:93-2', x: 276, y: 84, z: 0, size: 'large', home: 'bn5:8E-12' },
    { id: 'h26', area: 'Sharo', at: 'bn4:93-3', x: -92, y: 148, z: 0, size: 'small', home: 'bn6:8D-2' },
    { id: 'h27', area: 'Sharo', at: 'bn4:93-3', x: -12, y: 92, z: 0, size: 'large', home: 'bn5:8E-13' },
  ],
  // BN6 story maps whose tilemaps are placeholders in the US ROMs: no gateway leads to them.
  placeholders: ['bn6:95-3', 'bn6:96-0', 'bn6:96-2'],
  // Spots for the app's gateways picked by eye (owner, 8 Dec 2026: the ring patterns of the BN5 homepages; x, y in map units).
  // Lan's, Mayl's, Dex's and Yai's HP share one layout: the jack-in pad, then three rings round the middle.
  spots: {
    'bn5:88-0': [[-196, -12], [60, -52], [-100, 52], [92, 60]], 'bn5:88-1': [[-196, -12], [60, -52], [-100, 52], [92, 60]],
    'bn5:88-2': [[-196, -12], [60, -52], [-100, 52], [92, 60]], 'bn5:88-3': [[-196, -12], [60, -52], [-100, 52], [92, 60]],
  },
  // Gateways moved off Lan's HP (owner, 8 Dec 2026: too crowded): replaced map → { linked map: map that holds its gateway }.
  // Lan's HP keeps Central Area 1, ACDC HP, Green HP and Sky HP.
  moveGates: {
    'bn5:88-0': { 'bn6:88-3': 'bn5:88-3', 'bn4:88-4': 'bn5:88-3', 'bn4:88-5': 'bn5:88-1', 'bn4:88-6': 'bn5:88-2', 'bn4:88-7': 'bn5:88-4' },
  },
  names: {
    bn6: { 0x90: ['Central Area 1', 'Central Area 2', 'Central Area 3'], 0x91: ['Seaside Area 1', 'Seaside Area 2', 'Seaside Area 3'], 0x92: ['Green Area 1', 'Green Area 2'], 0x93: ['Underground 1', 'Underground 2'], 0x94: ['Sky Area 1', 'Sky Area 2', 'ACDC Area'], 0x95: ['Undernet 1', 'Undernet 0', 'Undernet 2', 'Undernet 3'], 0x96: ['Graveyard 1', 'Graveyard', 'Immortal Area'], 0x88: ["Lan's HP", 'ACDC HP', '', 'Aquarium HP', '', 'Green HP', 'Sky HP'] },
    bn5: { 0x90: ['ACDC Area 1', 'ACDC Area 2'], 0x91: ['Oran Area 1', 'Oran Area 2'], 0x92: ['SciLab 1', 'SciLab 2', 'SciLab 4'], 0x93: ['End Area 1', 'End Area 3', 'End Area 4'], 0x94: ['Undernet 1', 'Undernet 2', 'Undernet 3', 'Nebula Area 2', 'Nebula Area 4', 'Nebula Area 6'], 0x86: ['ACDC Area 3', 'Oran Area 3', 'SciLab 3', 'End Area 2', 'End Area 5', 'Undernet 4', 'Nebula Area 1', 'Nebula Area 3', 'Nebula Area 5'], 0x88: ["Lan's HP", "Mayl's HP", "Dex's HP", "Yai's HP", 'SciLab HP', 'GargCastle HP'] },
    bn4: { 0x90: ['ACDC Area 1', 'ACDC Area 2', 'ACDC Area 3'], 0x91: ['Town Area 1', 'Town Area 2', 'Town Area 3', 'Town Area 4'], 0x92: ['Park Area 1', 'Park Area 2', 'Park Area 3'], 0x93: ['YumLand Area', 'Netopia Area', 'NetFrica Area', 'Sharo Area'], 0x94: ['Undernet 1', 'Undernet 2', 'Undernet 3', 'Undernet 4', 'Undernet 5', 'Undernet 6', 'Black Earth 1', 'Black Earth 2'], 0x88: ["Lan's HP", "Mayl's HP", "Dex's HP", "Yai's HP", 'Hotel HP', 'Castillo HP', 'JomonElec HP', 'SpaceCtr HP'] },
  },
};
