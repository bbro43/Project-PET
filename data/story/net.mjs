// Story Mode's Net destinations (the development scenario): logical IDs → a map of the shared Cyberspace. Since Phase 4E
// (owner, 15 Dec 2026: one Cyberspace for both modes) a map another game's version replaces is played as the replacement,
// exactly as in Cyberspace Mode (src/story/net.mjs sharedMap): BN6's Lan's HP named here is BN5's in play. A spawn of
// 'rom' / 'pad' lands on the shared map's own jack-in spot.
export default {
  'net.bn6.lan_hp': { name: "Lan's HP", game: 'bn6', group: 0x88, map: 0, spawn: 'rom', jackInRecord: 1, dir: 3 },
};
