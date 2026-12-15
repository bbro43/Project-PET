// Story Mode's Net destinations: logical IDs → a game's own map and spawn. Independent of the Cyberspace net's map
// replacements (data/cyberworld-net.mjs replace): Story uses the map named here (owner, 15 Dec 2026: BN6's own Lan's HP
// from Lan's PC; Cyberspace keeps BN5's). A spawn of 'rom' takes the game's own jack-in record for that map.
export default {
  'net.bn6.lan_hp': { name: "Lan's HP", game: 'bn6', group: 0x88, map: 0, spawn: 'rom', jackInRecord: 1, dir: 3 },
};
