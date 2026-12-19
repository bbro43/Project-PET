// Human World location registry (owner rule, 15 Dec 2026: a place seen in several games uses its largest, most complete
// compatible version; logical IDs stay independent of the games). Reads data/story/locations.src.json (which maps are the
// same place in each game) and the per-game ROM catalogues (documentation/story/<game>-human-maps.json, from
// tools/story_catalogue.mjs), and writes data/story/locations.json: for every place the chosen version, the other
// versions with their sizes, and every door wired to the chosen versions of the places it leads to, with the arrival spot
// taken from the destination game's own door. Numbers only.
//   node tools/build_locations.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname;
const GAMES = ['bn6', 'bn5', 'bn4', 'bn3', 'bn2', 'bn1'], NEWER = g => -GAMES.indexOf(g); // newest first
const SRC = JSON.parse(readFileSync(root + 'data/story/locations.src.json')), L = SRC.locations;
const cat = Object.fromEntries(GAMES.map(g => [g, Object.fromEntries(JSON.parse(readFileSync(root + `documentation/story/${g}-human-maps.json`)).maps.map(m => [`${m.group}/${m.map}`, m]))]));
const key = ref => { const m = /^rom:(bn\d)\/human\/(\d+)\/(\d+)$/.exec(ref || ''); return m && [m[1], `${m[2]}/${m[3]}`]; };
const where = {}; // game → map → location id (every listed version)
for (const [id, P] of Object.entries(L)) for (const [g, gm] of Object.entries(P.versions)) (where[g] ||= {})[gm] = id;
// A version counts when its own map has a door to another map (BN6's ACDC Town and classroom don't: the game moves Lan
// there by script).
const compatible = (g, gm) => { const m = cat[g][gm]; return !!m && m.exits.some(e => e.to && key(e.to.ref) && key(e.to.ref)[1] !== gm); };
const pickBest = list => { // [{ g, size }] → the largest; within 2% the newer game
  const max = Math.max(...list.map(x => x.size)); return list.filter(x => x.size >= max * 0.98).sort((a, b) => NEWER(b.g) - NEWER(a.g))[0]; };
const chosen = {}, why = {};
const clusters = {}; for (const [id, P] of Object.entries(L)) if (P.cluster) (clusters[P.cluster] ||= []).push(id);
for (const [c, ids] of Object.entries(clusters)) {
  const games = [...new Set(ids.flatMap(id => Object.keys(L[id].versions)))];
  const totals = games.map(g => ({ g, size: ids.reduce((a, id) => a + (L[id].versions[g] && compatible(g, L[id].versions[g]) ? cat[g][L[id].versions[g]].walkable : 0), 0) }));
  const best = pickBest(totals);
  for (const id of ids) if (L[id].versions[best.g] && compatible(best.g, L[id].versions[best.g])) { chosen[id] = { game: best.g, gm: L[id].versions[best.g] }; why[id] = `cluster ${c}: ${totals.map(t => `${t.g} ${t.size}`).join(', ')}`; }
    else why[id] = `not in ${best.g.toUpperCase()}, which ${c} uses whole`;
}
for (const [id, P] of Object.entries(L)) {
  if (P.cluster) continue;
  const list = Object.entries(P.versions).filter(([g, gm]) => compatible(g, gm)).map(([g, gm]) => ({ g, gm, size: cat[g][gm].walkable }));
  if (!list.length) { why[id] = 'no version with its own doors'; continue; }
  const best = pickBest(list); chosen[id] = { game: best.g, gm: best.gm }; why[id] = list.map(x => `${x.g} ${x.size}`).join(', ');
}
const between = Object.entries(L).filter(([id, P]) => P.between && chosen[id]).map(([id, P]) => ({ id, a: P.between[0], b: P.between[1] }));
const redirect = (from, to) => { for (const B of between) if ((from === B.a && to === B.b) || (from === B.b && to === B.a)) return B.id; return to; };
// Where Lan arrives in place X (its chosen game) coming from place F: the destination game's own door from F's version
// into X; if that game has no F, from the place F stands in for (a "between" place's other side); else any door into X.
function arrival(F, X) {
  const { game: g, gm } = chosen[X], ref = `rom:${g}/human/${gm.replace('/', '/')}`;
  const doorsInto = fromIds => { for (const [sgm, m] of Object.entries(cat[g])) if (fromIds.includes(where[g]?.[sgm])) for (const e of m.exits) if (e.to?.ref === ref) return { x: e.to.x, y: e.to.y, z: e.to.z, dir: e.to.dir }; return null; };
  let at = doorsInto([F]); if (at) return { at, how: 'own door' };
  const B = between.find(b => b.id === F); if (B) { at = doorsInto([B.a === X ? B.b : B.a]); if (at) return { at, how: `door from ${B.a === X ? B.b : B.a} (${F} is between)` }; }
  for (const b of between) if (b.id === X) { at = doorsInto([F]); if (at) return { at, how: 'own door' }; }
  for (const [sgm, m] of Object.entries(cat[g])) for (const e of m.exits) if (e.to?.ref === ref && sgm !== gm) return { at: { x: e.to.x, y: e.to.y, z: e.to.z, dir: e.to.dir }, how: `approximate: the ${g} door from ${sgm}` };
  return null;
}
const out = {};
for (const [id, P] of Object.entries(L)) {
  const C = chosen[id];
  const rec = { name: P.name, versions: Object.fromEntries(Object.entries(P.versions).map(([g, gm]) => [g, { map: `rom:${g}/human/${gm}`, walkable: cat[g][gm]?.walkable ?? null, doors: compatible(g, gm) }])), choice: why[id] };
  if (P.cluster) rec.cluster = P.cluster; if (P.between) rec.between = P.between;
  if (!C) { rec.excluded = true; out[id] = rec; continue; }
  const m = cat[C.game][C.gm];
  Object.assign(rec, { map: `rom:${C.game}/human/${C.gm}`, size: m.size, walkable: m.walkable, song: m.song, exits: {}, spawns: {}, inspect: m.inspect.map(i => ({ trigger: i.hex, at: i.at })), devices: m.devices.map(d => ({ trigger: d.hex, at: d.at })) });
  out[id] = rec;
}
for (const [id, rec] of Object.entries(out)) {
  if (rec.excluded) continue;
  const C = chosen[id], m = cat[C.game][C.gm];
  for (const e of m.exits) {
    const t = key(e.to?.ref); if (!t) { rec.exits[e.trigger] = { closed: 'no warp' }; continue; }
    if (t[1] === C.gm && t[0] === C.game) continue; // a door back into the same map (moved by script in the game)
    if (!compatible(t[0], t[1])) { rec.exits[e.trigger] = { closed: `leads to ${e.to.ref}, which the game reaches by script (no door of its own)`, at: e.at }; continue; }
    let X = where[t[0]]?.[t[1]];
    if (!X) { rec.exits[e.trigger] = { closed: `leads to ${e.to.ref}, not in the registry yet`, at: e.at }; continue; }
    X = redirect(id, X);
    if (!chosen[X]) { rec.exits[e.trigger] = { closed: `${X} isn't used (${why[X]})`, at: e.at }; continue; }
    const A = arrival(id, X); if (!A) { rec.exits[e.trigger] = { closed: `no arrival spot in ${X}`, at: e.at }; continue; }
    rec.exits[e.trigger] = { to: X, spawn: `from:${id}`, at: e.at };
    out[X].spawns[`from:${id}`] ||= { ...A.at, how: A.how };
    // F47: each door keeps its own counterpart — the game's warp for this very door, when the destination is that same map
    if (chosen[X].game === t[0] && chosen[X].gm === t[1] && e.to?.x != null) { const sp = `from:${id}#${e.trigger}`; rec.exits[e.trigger].spawn = sp; const V = [[0.7071, -0.7071], [1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1]][(e.to.dir ?? 4) & 7]; // F47: one step into the room, off the door's own trigger, facing in
      out[X].spawns[sp] = { x: Math.round(e.to.x + V[0] * 12), y: Math.round(e.to.y + V[1] * 12), z: e.to.z, dir: e.to.dir, how: 'this door (the game\'s own warp), one step in' }; }
  }
}
const doc = { generatedBy: 'tools/build_locations.mjs', source: 'data/story/locations.src.json + documentation/story/<game>-human-maps.json', rule: SRC.note, locations: out };
writeFileSync(root + 'documentation/story/locations.json', JSON.stringify(doc, null, 1) + '\n');
// the app's copy (an ES module, so it loads like the rest of the engine and is cached for offline play)
const slim = Object.fromEntries(Object.entries(out).filter(([, r]) => !r.excluded).map(([id, r]) => [id, { name: r.name, map: r.map, exits: Object.fromEntries(Object.entries(r.exits).map(([t, e]) => [t, e.to ? { to: e.to, spawn: e.spawn } : { closed: true }])), spawns: Object.fromEntries(Object.entries(r.spawns).map(([k, v]) => [k, { x: v.x, y: v.y, z: v.z, dir: v.dir }])) }]));
writeFileSync(root + 'data/story/locations.mjs', `// Generated by tools/build_locations.mjs from data/story/locations.src.json and the ROM catalogues — do not edit.\n// Human World places: logical ID → chosen map (largest compatible version), doors wired to other places, arrival spots.\nexport const LOCATIONS = ${JSON.stringify(slim)};\n`);
const used = Object.values(out).filter(r => !r.excluded);
console.log(`${Object.keys(out).length} places, ${used.length} used; by game: ${GAMES.map(g => `${g} ${used.filter(r => r.map.startsWith(`rom:${g}/`)).length}`).join(', ')}`);
for (const [id, r] of Object.entries(out)) console.log(id.padEnd(28), r.excluded ? `— ${r.choice}` : `${r.map.padEnd(20)} doors ${Object.values(r.exits).filter(x => x.to).length}/${Object.keys(r.exits).length}  (${r.choice})`);
