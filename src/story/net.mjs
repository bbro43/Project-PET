// Story Mode on the shared Cyberspace (owner, 15 Dec 2026, Phase 4E "One Cyberspace, two sessions"): a story slot walks the
// same merged net as Cyberspace Mode — the same maps, replacements, warps, gateways, homepages, story computers, merchant
// places and pads, built by the same code (src/ui/cyberworld.mjs arrive / warpDest, src/ui/net.mjs, src/ui/homes.mjs). Only
// session state differs, and none of it is shared: Cyberspace's bought homepages, boss Navi models and Mystery Data taken
// belong to its own save; a story slot starts with none of them. A story package adds an overlay on a shared map (zones,
// inspect points, locks): a lock refuses a move, the link itself and its destination never change.
import { createWorld, arrive, warpDest } from '../ui/cyberworld.mjs';
import { mapKey, parseKey, replacedBy, homeExit } from '../ui/net.mjs';

// The shared map a reference names: a map another game's version replaces in the merged net resolves to the replacement,
// exactly as Cyberspace Mode walks it (data/cyberworld-net.mjs replace).
export function sharedMap(game, group, map) {
  const R = replacedBy(game, group, map);
  return R ? { game: R.game, group: R.group, map: R.map, replaced: mapKey(game, group, map) } : { game, group, map };
}
// Where a link into the shared map lands when the package doesn't name a spot: the map's own jack-in / link spot (the place
// Cyberspace's homepage and computer links arrive at; src/ui/net.mjs homeSpots).
export function sharedLanding(ow, M) { return homeExit(ow, M.game, M.group, M.map); }

// A story world on a shared map. `session`: the slot's own Cyberspace state ({ homes: Set, taken: Set }).
export function storyArrive(ow, w, dest, session = {}) {
  w.homes = session.homes || new Set(); w.taken = session.taken || new Set();
  w.beaten = new Set(); // Cyberspace's boss Navi models are its own world state
  arrive(w, ow, dest);
  w.navis = []; w.md = []; // boss Navi models and Mystery Data: Cyberspace Mode's session (Story Mystery Data is reserved)
  return w;
}
export function storyWorld(ow, dest, session = {}) {
  const w = createWorld(ow, dest);
  return storyArrive(ow, w, dest, session);
}
// The destination of the warp or link MegaMan stepped on (the shared registry's own answer), or null.
export const storyWarpDest = (ow, w, idx) => warpDest(w, ow, idx);
export const keyOf = w => mapKey(w.game, w.group, w.mapNo);
export { mapKey, parseKey };
