// Story Mode's Human World field (Checkpoint B, 15 Dec 2026). Lan walks the human maps with the same movement, collision
// and drawing as the net (src/ui/cyberworld.mjs createWorld / stepWorld / drawWorld; the game runs one player-object
// code for both, ow_player.s): the map's own walls (checkCollision_8030b6a), floor heights, triggers and layer priority.
// Human maps get none of the net's extras: no random battles, mystery data, merchants, warp pads, gateways or HP box.
// Areas are logical (data/story/*): an area binds an ID to a source map (game, group, map) with its spawns, exits, inspect
// points, devices and actor placements, so other games' towns can be added as sources beside BN6's.
import { createWorld, stepWorld, drawWorld } from '../ui/cyberworld.mjs';
import { actorSet, ACTORS } from '../../data/story/actors.mjs';

// The point the player faces, per direction (world units; 0 up … 7 up-left), as the net's sign check uses it.
export const AHEAD = [[0.7071, -0.7071], [1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1]];
export const REACH = { npc: 24, point: 8, floor: 8 }; // app values: how close an NPC must be to talk, how far ahead A checks, height tolerance
const FACING = Math.cos(Math.PI * 67.5 / 180); // an NPC must be within 67.5° of the way Lan faces

export const humanNet = (ow, game) => ow?.humans?.[game] || null;

// The world object for an area at a spawn. visible(actorPlacement) decides which authored actors stand here now (story
// state); lines are resolved later by the event runner. Returns null when the area's source map isn't available (no ROM).
export function enterArea(ow, areas, areaId, at, { visible = () => true, actor = { id: 'actor.lan', set: 'school' } } = {}) {
  const A = areas[areaId]; if (!A) return null;
  const H = humanNet(ow, A.source.game), map = H?.map(A.source.group, A.source.map); if (!map) return null;
  const w = createWorld({ nets: { [A.source.game]: H } }, { game: A.source.game, group: A.source.group, map: A.source.map, x: at.x, y: at.y, z: at.z ?? 0, dir: at.dir ?? 4 });
  Object.assign(w, { kind: 'human', areaId, area: A.name, bgColor: map.backdropColor ? `rgb(${map.backdropColor.join(',')})` : '#000', baseBg: map.backdropColor ? `rgb(${map.backdropColor.join(',')})` : '#000', links: [], enc: null, md: [], merchants: [], navis: [], objs: [], pads: [], beltTable: null });
  w.objs = (H.objects?.(A.source.group, A.source.map) || []).map(o => ({ ...o, z: o.floor ? map.floorAt?.(o.x, o.y, o.z) ?? o.z : o.z, decal: o.floor && o.z <= -64 })); // the room's own objects (TV, PC …), as on the net
  w.z = map.floorAt?.(at.x, at.y, at.z ?? 0) ?? at.z ?? 0;
  w.trig = map.triggerAt?.(w.x, w.y, w.z) || 0; // arriving on a trigger does not set it off
  setActor(w, ow, actor);
  w.npcs = (A.actors || []).filter(visible).map(P => actorAt(P, map)).filter(Boolean);
  w.spots = A.spots || [];
  return w;
}

// A placed actor or prop as the field draws it. anim: its starting animation (a number, or stand / walk / run with the
// placement's dir); solid: a radius (world units) Lan can't walk into (a parked car); prompt: the A label shown when it's in
// reach (engine 1.3).
export function actorAt(P, map) {
  const S = actorSet(P.id, P.set); if (!S) return null; const d = P.at.dir ?? 4;
  const anim = typeof P.anim === 'number' ? P.anim : S.obj ? 0 : P.anim === 'walk' ? 8 + (d & 7) : P.anim === 'run' ? 16 + (d & 7) : d;
  return { id: P.id, pid: P.placement, game: S.game, sprite: S.npc, obj: S.obj || null, hop: P.lift || 0, covers: !!P.covers, still: !!P.still, look: P.look || null, hold: !!P.hold, mirror: !!P.mirror, image: S.image || null, swap: S.swap || null, anim, dir: d, x: P.at.x, y: P.at.y, z: map.floorAt?.(P.at.x, P.at.y, P.at.z ?? 0) ?? P.at.z ?? 0, gait: S.obj || S.image ? null : P.anim === 'walk' || P.anim === 'run' ? { kind: P.anim, dir: d & 7, t: 0, auto: true } : null, move: null, talk: P.talk, priority: P.priority ?? 2, solid: P.solid || 0, prompt: P.prompt || null, layer: P.layer || null, alpha: P.alpha ?? null, placement: P };
}
// The story changed: actors whose condition now fails leave, those whose condition now holds arrive at their spot; those
// staying keep where a script moved them.
export function refreshActors(w, areas, visible, A = areas?.[w.areaId]) { // A: a net's story props instead of an area's cast
  if (!A || !w.map) return;
  const want = (A.actors || []).filter(visible), keep = new Set(want);
  w.npcs = (w.npcs || []).filter(n => !n.placement || keep.has(n.placement)); // a net's own NPCs (no placement) stay
  const have = new Set(w.npcs.map(n => n.placement));
  for (const P of want) if (!have.has(P)) { const n = actorAt(P, w.map); if (n) w.npcs.push(n); }
}
// A solid prop's footprint: Lan stays outside it (checked after each step; he goes back to where he was).
export function insideSolid(w) { for (const n of w.npcs || []) if (n.solid && !n.hidden && Math.hypot(w.x - n.x, w.y - n.y) < n.solid) return true; return false; }

// The player's sprite set (Lan school-age / young …). Frames: the actor's game's overworld NPC sprite, the same
// animation numbers as the net (0–7 stand, 8–15 walk, 16–23 run).
export function setActor(w, ow, actor) {
  const S = actorSet(actor.id, actor.set); w.actor = { ...actor, standIn: S?.standIn || null, jackIn: S?.jackIn ?? null, jackInMove: S?.jackInMove ?? null }; // jackIn: the set's own jack-in pose (BN6 Lan 0x19)
  const H = S && humanNet(ow, S.game), cache = new Map();
  w.actorFrames = !H?.npcSprite ? null : anim => { if (!cache.has(anim)) cache.set(anim, (H.npcSprite(S.npc, anim) || []).map(q => ({ ...q, ticks: q.ticks || 4 }))); const f = cache.get(anim); return f.length ? f : null; };
}

// What A would act on, by the rules: same floor, within reach, in front of Lan, nothing in the way, then authored
// priority, then distance, then stable ID — one target. NPCs; the point ahead's jack-in point (0x40 + n) and inspect
// point (0xF0 + n) from the map's own triggers.
export function pickInteraction(w, test = () => true, only = null) { // test(condition): a spot's `when`; only 'device': R's jack-in target (engine 1.9)
  const [fx, fy] = AHEAD[w.dir & 7], out = [];
  if (only !== 'device') for (const n of w.npcs || []) {
    const dx = n.x - w.x, dy = n.y - w.y, d = Math.hypot(dx, dy);
    if (n.hidden || n.rider) continue; /* rider: a companion who came up in an elevator (engine 1.19): never between Lan and the doors; rode: one who lives on this floor can still be talked to, after the button */ const reach = n.solid ? n.solid + 14 : REACH.npc; // a solid prop (a car) is reached from its edge
    if (d > reach || Math.abs((n.z || 0) - (w.z || 0)) > REACH.floor) continue;
    if (d > 0.5 && (dx * fx + dy * fy) / d < FACING) continue;
    if (!n.solid && !clearLine(w, n.x, n.y)) continue;
    out.push({ kind: 'actor', id: n.id, target: n, priority: n.rode ? 0 : n.priority ?? 2, d });
  }
  // An area's spots (engine 1.3): places to inspect with no ROM trigger (a park bench, a slide) — a circle Lan faces into.
  for (const P of w.spots || []) { if (only === 'device' && !P.device) continue; if (P.when && !test(P.when)) continue; const dx = P.x - w.x, dy = P.y - w.y, d = Math.hypot(dx, dy); if (d > (P.r || 12) + 10) continue; if (d > 6 && (dx * fx + dy * fy) / d < FACING) continue; /* standing on the spot's centre: any facing */ out.push({ kind: 'spot', id: 'spot:' + P.id, target: P, priority: P.priority ?? 1, d }); }
  // F73: the map's own device / inspect triggers are probed straight ahead and at the two neighbouring diagonals (and a
  // little nearer), so a computer is reached from its front and its corners, not from one exact pixel; each probe must
  // be on Lan's side of any wall (clearLine), so nothing is reached through one.
  const z = w.z || 0, probes = [];
  for (const [k, r] of [[0, 1], [0, 0.6], [-1, 1], [1, 1]]) { const [qx, qy] = AHEAD[(w.dir + k + 8) & 7]; probes.push([w.x + qx * REACH.point * r, w.y + qy * REACH.point * r, k !== 0]); }
  const seen = new Set();
  let ahead = false;
  for (const [ax, ay, side] of probes) {
    const dev = w.map.eventAt?.(ax, ay, z, 0x40, 0x57) ?? -1; if (side && ahead && !only) continue; // F131: something to read straight ahead (the figures on the shelf) isn't passed over for a computer off to one side
    if (dev >= 0 && !seen.has('d' + dev) && clearLine(w, ax, ay)) { seen.add('d' + dev); out.push({ kind: 'device', id: 'trigger:' + dev.toString(16), value: dev, priority: 1, d: REACH.point }); }
    const sg = only === 'device' ? -1 : w.map.signAt?.(ax, ay, z) ?? -1;
    if (sg >= 0 && !seen.has('s' + sg) && clearLine(w, ax, ay)) { seen.add('s' + sg); if (!side) ahead = true; out.push({ kind: 'inspect', id: 'trigger:' + (0xF0 + sg).toString(16), value: 0xF0 + sg, priority: 0, d: REACH.point }); }
  }
  out.sort((a, b) => b.priority - a.priority || a.d - b.d || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return out[0] || null;
}
function clearLine(w, x, y) { // every 4 units between Lan and the target stands on floor (no wall gap between them)
  const M = w.map.move?.raw, L = Math.hypot(x - w.x, y - w.y);
  if (L <= 16) return true; // beside them: across a counter or a desk edge (Mom at the kitchen counter, F7) — app value
  if (M) { // the game's own walls (whole-cell floors stop at counters the game lets Lan stand beside): a wall between stops a step
    const n = Math.ceil(Math.max(0, L - 10) / 2); let px = w.x, py = w.y, pz = w.z || 0;
    for (let i = 1; i <= n; i++) { const t = Math.min(1, (2 * i) / L), qx = w.x + (x - w.x) * t, qy = w.y + (y - w.y) * t, q = M(px, py, pz, qx, qy);
      if (!q || Math.hypot(q.x - qx, q.y - qy) > 1) return false; px = q.x; py = q.y; pz = q.z; }
    return true;
  }
  const n = Math.ceil(L / 4);
  for (let i = 1; i < n; i++) { const t = i / n, px = w.x + (x - w.x) * t, py = w.y + (y - w.y) * t; if (w.map.floorAt?.(px, py, w.z || 0) == null) return false; }
  return true;
}

// One field frame for the player: A (pressed) first — talk / inspect / device — else the move. Returns an action for
// the runner: { type: 'interact', target } or { type: 'exit', trigger, back } (a door's trigger entered; `back` is where
// Lan stood, for a blocked exit), or null.
export function stepHuman(w, held, pressed, test) {
  if (pressed.has('a')) { const t = pickInteraction(w, test); if (t) return { type: 'interact', target: t }; }
  const back = { x: w.x, y: w.y, z: w.z };
  stepWorld(w, held);
  if (insideSolid(w)) { w.x = back.x; w.y = back.y; w.z = back.z; w.moving = false; }
  if (w.warp) { const trigger = w.warp; w.warp = 0; return { type: 'exit', trigger, back }; }
  return null;
}

// F139 (engine 1.13): what a closed way says: text, a list of { when, say } (the first that holds, so an emergency can come
// first), or false for nothing at all — an entrance the story hasn't opened yet (no line, no turn, only the map's own collision).
export function closedText(B, test = () => true) {
  if (B === false) return false;
  if (Array.isArray(B) && B.length && !Array.isArray(B[0])) { const q = B.find(x => x.when == null || test(x.when)); return q ? closedText(q.say ?? undefined, test) : [['The way is closed.']]; }
  return B || [['The way is closed.']];
}

// A blocked exit: Lan goes back to where he stood, facing away from the door; the trigger stays set until he leaves it.
export function refuseExit(w, back) { w.x = back.x; w.y = back.y; w.z = back.z; w.dir = (w.dir + 4) & 7; w.anim = w.dir; w.moving = false; }

// Where an exit leads: the area's authored exit, else nothing (blocked). The spot is the authored spawn, else the ROM
// warp's own spot (the game puts it beside the reverse door), checked against the destination's floor.
export function resolveExit(ow, areas, w, trigger, test = () => true) { // test(condition): an exit's `when` (closed while false)
  const A = areas[w.areaId], E = A?.exits?.[trigger];
  if (!E || !E.to || (E.when && !test(E.when))) return { blocked: closedText(E?.blocked ?? A?.blocked, test) };
  const B = areas[E.to]; if (!B) return { blocked: [['The way is closed.']], missing: E.to };
  if (E.spawn && B.spawns?.[E.spawn]) return { area: E.to, at: B.spawns[E.spawn] };
  const H = humanNet(ow, A.source.game), d = H?.warps?.(A.source.group, A.source.map)?.[trigger - 1];
  const M = humanNet(ow, B.source.game)?.map(B.source.group, B.source.map);
  if (d && d.group === B.source.group && d.map === B.source.map && M?.floorAt?.(d.x, d.y, d.z) != null) return { area: E.to, at: { x: d.x, y: d.y, z: d.z, dir: d.dir & 7 } };
  const safe = B.spawns?.default || Object.values(B.spawns || {})[0];
  return safe ? { area: E.to, at: safe } : { blocked: [['The way is closed.']], missing: `${E.to} spawn` };
}

// Drawing: the net's renderer with the human map (no HP box, black outside the map).
export function drawHuman(g, w, ow, bank) { drawWorld(g, w, { ...ow, nets: ow.humans }, bank, 0); }

export { ACTORS };
