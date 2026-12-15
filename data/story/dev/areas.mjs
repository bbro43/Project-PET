// DEVELOPMENT ONLY (Checkpoint B/C engine test, owner-approved maps, 15 Dec 2026): BN6 Lan's room, Lan's house and Central
// Town. Not campaign data — the campaign starts in ACDC Town and lives in its own files.
// An area binds a logical ID to a source map (game, group, map). Exits are keyed by the ROM trigger number (1–15) and go
// to the ROM warp's spot unless the exit names a spawn; an exit not listed here is blocked with `blocked` text. Spawns:
// x, y, z (world units), dir 0 up … 7 up-left. Objects: inspect points keyed by ROM trigger value (0xF0 + n). Devices:
// jack-in points keyed by 0x40 + n. Actors: authored placements (the game's own placements are story-driven).
export default {
  areas: {
    'dev.lan_room': {
      name: "Lan's Room", source: { game: 'bn6', group: 0x01, map: 2 }, music: null,
      spawns: { start: { x: 4, y: 28, z: 0, dir: 4 }, pc_front: { x: -44, y: 4, z: 0, dir: 7 } },
      exits: { 1: { to: 'dev.lan_house' } },
      objects: { 0xF1: { id: 'dev.room.bed', text: [['Lan\'s bed.', 'Still unmade.']] }, 0xF8: { id: 'dev.room.desk', text: [['A desk full of', 'BattleChip cases.']] } },
      inspectDefault: [['Nothing special here.']],
      devices: { 0x40: 'dev.device.lan_pc' },
      actors: [],
    },
    'dev.lan_house': {
      name: "Lan's House", source: { game: 'bn6', group: 0x01, map: 1 }, music: null,
      spawns: {},
      exits: { 3: { to: 'dev.lan_room' }, 1: { to: 'dev.central_town' }, 2: { blocked: [['The bathroom.', 'Not right now.']] } },
      objects: {}, inspectDefault: [['Nothing special here.']], devices: {},
      actors: [{ id: 'actor.mom', at: { x: 44, y: -84, z: 0, dir: 3 }, talk: 'dev.talk.mom' }],
    },
    'dev.central_town': {
      name: 'Central Town', source: { game: 'bn6', group: 0x01, map: 0 }, music: null,
      spawns: {},
      exits: { 1: { to: 'dev.lan_house' } },
      blocked: [['Better not wander off', 'during the test.']],
      objects: {}, inspectDefault: [['Nothing special here.']], devices: {},
      actors: [],
    },
  },
  devices: {
    // Lan's PC: the game's jack-in point 0x40 in Lan's room (list 0x804E9CC map 2 → record 1 = BN6 Lan's HP 0x88/0). The
    // story's Net destination is a logical ID resolved by data/story/net.mjs, never by the Cyberspace map swaps.
    'dev.device.lan_pc': { name: "Lan's PC", area: 'dev.lan_room', access: ['jackIn'], net: 'net.bn6.lan_hp', returnSpawn: 'pc_front' },
  },
};
