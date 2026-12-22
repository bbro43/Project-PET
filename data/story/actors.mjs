// Story Mode actors: asset bindings only (no campaign content). Sprites are BN6 overworld NPC sprites (npcSpritePtrs,
// registry overworld.sources.*.npcSprites) and faces BN6 mugshots (mugshotSpritePtrs, sprite category 8), decoded on the
// player's device. Animation layout (checked on the decoded sheets, 15 Dec 2026): 0–7 stand, 8–15 walk, 16–23 run, by
// direction 0 up … 7 up-left — the same layout as MegaMan's net sprite, so src/rom/overworld.mjs OW_MOVE applies. Lan has
// runs and his jack-in pose (0x19, set by CutsceneScriptJackIn_8098824); the others stand and walk.
// Lan is the only human the player moves. His sprite set is chosen per age; a set marked standIn draws another set and
// says so (owner, 15 Dec 2026: school-age Lan stands in for young Lan; BN6 has no young Lan).
export const ACTORS = {
  'actor.lan': { name: 'Lan', role: 'player', sets: { school: { game: 'bn6', npc: 0, run: true, jackIn: 0x1D, jackInMove: 0x19 /* CutsceneScriptJackIn 0x8098824: the whole throw, 19 frames */ }, young: { standIn: 'school', note: 'no young Lan sprite in BN6' } }, face: { game: 'bn6', id: 0 } },
  'actor.mayl': { name: 'Mayl', sets: { school: { game: 'bn6', npc: 1 } }, face: { game: 'bn6', id: 1 } },
  'actor.dex': { name: 'Dex', sets: { school: { game: 'bn6', npc: 2 } }, face: { game: 'bn6', id: 2 } },
  'actor.yai': { name: 'Yai', sets: { school: { game: 'bn6', npc: 3 } }, face: { game: 'bn6', id: 3 } },
  'actor.chaud': { name: 'Chaud', sets: { school: { game: 'bn6', npc: 4 } }, face: { game: 'bn6', id: 4 } },
  'actor.dad': { name: 'Dad', sets: { adult: { game: 'bn6', npc: 5 } }, face: { game: 'bn6', id: 5 } },
  'actor.mom': { name: 'Mom', sets: { adult: { game: 'bn6', npc: 6 } }, face: { game: 'bn6', id: 6 } },
};
// A campaign package's own characters (src/story/package.mjs compilePackage().actors), looked up before the built-ins.
let EXTRA = {};
export function setPackageActors(map) { EXTRA = map || {}; }
export const actorById = id => EXTRA[id] || ACTORS[id] || null;
// The sprite set an actor draws with: the asked-for set, its stand-in, or the first set; { set, standIn } names both.
export function actorSet(id, want) {
  const A = actorById(id); if (!A) return null;
  const k = want && A.sets[want] ? want : Object.keys(A.sets)[0], S = A.sets[k];
  if (S.standIn) return { ...A.sets[S.standIn], set: S.standIn, standIn: k };
  return { ...S, set: k, standIn: null };
}
