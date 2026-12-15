// Route export for the shared-Cyberspace parity check (Phase 4E Shared_world.md): every map of the merged net as one mode's
// adapter resolves it — "sandbox": Cyberspace Mode's arrive() (src/ui/cyberworld.mjs) on a Cyberspace world; "story": Story
// Mode's storyArrive() (src/story/net.mjs) on a story world — with the same ROMs and the same homepage ownership (every
// homepage owned, so every homepage link exists in both). For each map: its source, hashes of its drawn geometry, its
// collision (floor heights on an 8-unit grid), its decor objects and its encounter region, and its merchants (id and place).
// For each link: the warp trigger or app link MegaMan steps on, the map it leads to and where he lands. Optional overlay:
// a story package's locks are listed as "locked" (the checker ignores it).
//   node tools/export_routes.mjs <ROM folder> sandbox|story <out.json> [--package <runtime.zip> [--flags A,B,…]]
// --flags: the story flags at the stage being compared (before a gate, during a lockdown, after it clears); a map's lock
// whose condition holds then marks every link leaving that map "locked".
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { identify } from '../src/rom/gba.mjs';
import { decodeMap, mapWarps } from '../src/rom/overworld.mjs';
import { createWorld, arrive, warpDest } from '../src/ui/cyberworld.mjs';
import { storyWorld, storyArrive } from '../src/story/net.mjs';
import { mapKey, replacedBy } from '../src/ui/net.mjs';
import NET from '../data/cyberworld-net.mjs';

const [dir, mode, out] = process.argv.slice(2), opt = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
if (!dir || !['sandbox', 'story'].includes(mode) || !out) { console.error('usage: node tools/export_routes.mjs <ROM folder> sandbox|story <out.json>'); process.exit(2); }
const root = new URL('..', import.meta.url), registry = JSON.parse(readFileSync(new URL('data/registry.json', root)));
const NET_ROMS = { bn6: 'bn6f', bn5: 'bn5tp', bn4: 'bn4rs', bn3: 'bn3b', bn2: 'bn2', bn1: 'bn1' };
const byId = {};
for (const f of readdirSync(dir).filter(f => /\.gba$/i.test(f))) { const rom = new Uint8Array(readFileSync(join(dir, f))), g = identify(rom); if (g && !byId[g.id]) byId[g.id] = rom; }
const nets = {};
for (const [game, id] of Object.entries(NET_ROMS)) {
  const rom = byId[id]; if (!rom) { console.error(`missing ${id}`); process.exit(1); }
  const src = registry.overworld.sources[id], cache = new Map();
  nets[game] = { map: (g, m) => { const k = g * 64 + m; if (!cache.has(k)) { let v = null; try { v = decodeMap(rom, src, g, m); } catch {} cache.set(k, v); } return cache.get(k); }, warps: (g, m) => mapWarps(rom, src, g, m) };
}
const ow = { nets, merchants: registry.overworld.sources.bn6f.merchants || [] };
const H = x => createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex').slice(0, 16);
const allHomes = new Set((NET.homes || []).map(h => h.id));

// The adapter under test: a world on a map, built the way that mode builds it.
const enter = d => {
  if (mode === 'sandbox') { const w = createWorld(ow, d); w.homes = new Set(allHomes); w.taken = new Set(); w.beaten = new Set(); arrive(w, ow, d); return w; }
  return storyWorld(ow, d, { homes: new Set(allHomes), taken: new Set() });
};
const maps = [], links = [], seen = new Set();
const named = []; for (const [game, gs] of Object.entries(NET.maps)) for (const [g, n] of Object.entries(gs)) for (let m = 0; m < n; m++) if (!replacedBy(game, +g, m) && !(NET.placeholders || []).includes(mapKey(game, +g, m)) && nets[game].map(+g, m)) named.push({ game, group: +g, map: m });
for (const P of named) {
  const key = mapKey(P.game, P.group, P.map); if (seen.has(key)) continue; seen.add(key);
  const w = enter({ ...P, x: 0, y: 0, z: 0, dir: 4 }), M = w.map;
  const floor = []; for (let y = -900; y <= 900; y += 8) for (let x = -900; x <= 900; x += 8) { const f = M.floorAt(x, y, 0); if (f !== null) floor.push(x, y, f); }
  maps.push({ id: key, source: `${P.game}/${P.group.toString(16)}/${P.map}`, geometry: H(Buffer.from(M.rgba.buffer, M.rgba.byteOffset, M.rgba.byteLength).toString('base64')), collision: H(floor), baseObjects: H((w.objs || []).map(o => [o.x, o.y, o.z])), baseEncounterRegions: H(w.pool || null),
    merchants: (w.merchants || []).map(m => ({ id: `shop${m.shop}`, x: m.x, y: m.y, z: m.z || 0 })) });
  // warps: every live trigger value on the map
  const trig = new Map(); for (const [k, L] of M.triggers || []) for (const t of L) if (t.b >= 1 && t.b <= 15) { const c = trig.get(t.b) || []; c.push(k); trig.set(t.b, c); }
  for (const [t, cells] of [...trig].sort((a, b) => a[0] - b[0])) {
    const d = warpDest(w, ow, t); if (!d) continue;
    links.push({ id: `${key}#warp${t}`, kind: 'warp', from: key, to: mapKey(d.game || P.game, d.group, d.map), trigger: H(cells.sort((a, b) => a - b)), arrival: { x: d.x, y: d.y, z: d.z ?? 0, dir: d.dir ?? 0 } });
  }
  (w.links || []).forEach((L, i) => { const d = warpDest(w, ow, 'app:' + i); if (!d) return; links.push({ id: `${key}#link${L.x},${L.y}`, kind: L.to?.type || 'link', from: key, to: mapKey(d.game || P.game, d.group, d.map), trigger: H([L.x, L.y, L.z]), arrival: { x: d.x, y: d.y, z: d.z ?? 0, dir: d.dir ?? 0 } }); });
}
// destinations outside the named list (homepages, computers' inner maps): add their nodes so no link dangles
for (const L of links) if (!seen.has(L.to)) { seen.add(L.to); const [game, gm] = L.to.split(':'), [gh, m] = gm.split('-'), d = { game, group: parseInt(gh, 16), map: +m }; const w = enter({ ...d, x: 0, y: 0, z: 0, dir: 4 }), M = w.map;
  const floor = []; for (let y = -900; y <= 900; y += 8) for (let x = -900; x <= 900; x += 8) { const f = M.floorAt(x, y, 0); if (f !== null) floor.push(x, y, f); }
  maps.push({ id: L.to, source: `${game}/${gh}/${m}`, geometry: H(Buffer.from(M.rgba.buffer, M.rgba.byteOffset, M.rgba.byteLength).toString('base64')), collision: H(floor), baseObjects: H((w.objs || []).map(o => [o.x, o.y, o.z])), baseEncounterRegions: H(w.pool || null), merchants: (w.merchants || []).map(m => ({ id: `shop${m.shop}`, x: m.x, y: m.y, z: m.z || 0 })) }); }
// The story overlay (optional): which maps a package locks at the given flags.
const lockedMaps = new Set();
if (mode === 'story' && opt('--package')) {
  const { readPackageZip } = await import('../src/story/package.mjs'), { holds } = await import('../src/story/script.mjs'), { sharedMap } = await import('../src/story/net.mjs');
  const P = await readPackageZip(new Uint8Array(readFileSync(opt('--package')))), S = { flags: { story: (opt('--flags') || '').split(',').filter(Boolean), mission: [] }, objective: null, encounters: {}, claims: [], inventory: { chips: {}, items: {}, keyItems: [] } };
  const txt = v => typeof v === 'string' ? v : new TextDecoder().decode(v);
  const nets = [...P.files].filter(([n]) => n.endsWith('.json')).map(([, v]) => { try { return JSON.parse(txt(v)); } catch { return null; } }).filter(f => f?.kind === 'net').flatMap(f => Object.values(f.items));
  for (const N of nets) { const m = /^rom:(bn\d)\/net\/(\d+)\/(\d+)$/.exec(N.map || ''); if (!m) continue; const M = sharedMap(m[1], +m[2], +m[3]); if ((N.locks || []).some(L => holds(L.when, S))) lockedMaps.add(mapKey(M.game, M.group, M.map)); }
  for (const L of links) if (lockedMaps.has(L.from)) L.locked = true;
}
const registryVersion = H([readFileSync(new URL('data/cyberworld-net.mjs', root), 'utf8'), JSON.stringify(registry.overworld)]);
writeFileSync(out, JSON.stringify({ registry: registryVersion, mode, maps: maps.sort((a, b) => a.id.localeCompare(b.id)), links: links.sort((a, b) => a.id.localeCompare(b.id)) }, null, 1));
console.log(mode, 'locked maps', [...lockedMaps].join(' ') || 'none', '|', 'maps', maps.length, 'links', links.length, 'merchants', maps.reduce((a, m) => a + m.merchants.length, 0), 'registry', registryVersion);
