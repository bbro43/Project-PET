// A "monkey player" for the cyberworld: plays the merged BN4–6 net with random input (long holds, taps, jitter into
// corners, running), takes every link and gateway it walks into, and reports what breaks: leaving the drawn floor,
// arriving off the floor or somewhere MegaMan can't walk away from, being trapped, belts that never end, ping-pong links
// and crashes. Node only, no canvas; reads the ROMs from a folder.
//   node tools/monkey.mjs ROM_DIR [frames=200000] [seed=1]
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { decodeMap, mapWarps, mapMysteryData, mapObjects, beltTable } from '../src/rom/overworld.mjs';
import { createWorld, stepWorld, warpDest, arrive } from '../src/ui/cyberworld.mjs';
import { mapKey, inNet, replacedBy } from '../src/ui/net.mjs';

const dir = process.argv[2], FRAMES = +(process.argv[3] || 200000); let seed = +(process.argv[4] || 1);
const registry = JSON.parse(readFileSync(new URL('../data/registry.json', import.meta.url)));
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, ri = n => Math.floor(rnd() * n);
const want = { bn6: [/Falzar/i, 'bn6f'], bn5: [/Protoman/i, 'bn5tp'], bn4: [/Red Sun/i, 'bn4rs'], bn3: [/bn3b|Network 3 - Blue/i, 'bn3b', true], bn2: [/bn2\.gba|Network 2 /i, 'bn2', true], bn1: [/bn1\.gba|Network \(U|Network U/i, 'bn1', true] }, nets = {};
for (const [game, [re, id, optional]] of Object.entries(want)) {
  const f = readdirSync(dir).find(n => re.test(n) && n.endsWith('.gba')); if (!f || !registry.overworld.sources[id]) { if (optional) continue; throw new Error('no ROM for ' + game); }
  const rom = new Uint8Array(readFileSync(join(dir, f))), src = registry.overworld.sources[id], cache = new Map();
  nets[game] = {
    game, warps: (g, m) => mapWarps(rom, src, g, m), belts: beltTable(rom, src), mystery: (g, m) => src.mystery ? mapMysteryData(rom, src, g, m) : [],
    objects: (g, m) => mapObjects(rom, src, g, m), appLinks: () => [], wallFloors: src.wallFloors || [],
    map: (g, m) => { const k = g * 64 + m; if (!cache.has(k)) { let v = null; try { v = decodeMap(rom, src, g, m); } catch { v = null; } cache.set(k, v); if (cache.size > 8) cache.delete(cache.keys().next().value); } return cache.get(k); }, // a few maps kept (memory)
  };
}
const ow = { nets, merchants: [] };
const DIRS = ['up', 'down', 'left', 'right', 'up,left', 'up,right', 'down,left', 'down,right'].map(s => s.split(','));
const w = createWorld(ow, { game: 'bn6', group: 0x90, map: 0, x: 0, y: 0, dir: 4 }); arrive(w, ow, { game: 'bn6', group: 0x90, map: 0, x: 0, y: 0, z: 0, dir: 4 });
const issues = new Map(), seen = new Set(); let warps = 0;
const where = () => `${mapKey(w.game, w.group, w.mapNo)} ${w.x.toFixed(2)},${w.y.toFixed(2)},${w.z}`;
const report = (kind, detail = where()) => { const k = kind + ' ' + detail.split(' ')[0] + ' ' + detail.split(' ')[1]?.split(',').slice(0, 2).map(v => Math.round(v / 16)).join(','); if (!issues.has(k)) issues.set(k, { kind, detail, n: 0 }); issues.get(k).n++; };
const seeThrough = () => nets[w.game].wallFloors.includes(`${w.group.toString(16)}-${w.mapNo}`);
const canLeave = () => { for (const d of DIRS) { const c = { ...w, belt: null, warp: 0 }; for (let i = 0; i < 12; i++) stepWorld(c, new Set(d)); if (Math.hypot(c.x - w.x, c.y - w.y) > 3) return true; } return false; };
const starts = {}; let keys = [], left = 0, mode = 0, still = 0, lastWarpAt = -1e9, pingpong = 0;
for (let t = 0; t < FRAMES; t++) {
  if (left-- <= 0) { // a new input segment
    mode = ri(10); left = mode < 6 ? 10 + ri(200) : mode < 8 ? 20 + ri(60) : 30 + ri(90);
    const a = DIRS[ri(8)], b = DIRS[ri(8)]; keys = [a, b, rnd() < 0.4];
  }
  const [a, b, run] = keys, held = new Set(mode < 6 ? a : mode < 8 ? (t & 1 ? a : b) : (t % 4 < 2 ? a : []));
  if (run) held.add('b');
  const before = [w.x, w.y, w.mapNo, w.group, w.game].join();
  try { stepWorld(w, held); } catch (e) { report('crash', where() + ' ' + e.message); break; }
  if (w.belt && w.belt.t > 590) report('belt runs forever');
  if (w.warp) {
    const d = warpDest(w, ow, w.warp); w.warp = 0;
    if (d) {
      if (t - lastWarpAt < 30) { if (++pingpong > 3) { report('links bounce back and forth'); pingpong = 0; } } else pingpong = 0;
      lastWarpAt = t; warps++;
      try { arrive(w, ow, d); } catch (e) { report('crash on arrival', where() + ' ' + e.message); break; }
      seen.add(mapKey(w.game, w.group, w.mapNo));
      if (!w.map) { report('arrived on a missing map'); break; }
      if (!seeThrough() && !w.map.onDrawn(w.x, w.y, w.z)) report('arrives off the floor');
      if (!canLeave()) report('arrives where MegaMan cannot walk away');
    }
  }
  if (!w.belt && !seeThrough() && w.map.onDrawn && !w.map.onDrawn(w.x, w.y, w.z)) report('off the floor');
  const now = [w.x, w.y, w.mapNo, w.group, w.game].join();
  still = now === before && held.size ? still + 1 : 0;
  if (still === 400) { if (!canLeave()) { report('trapped'); if (process.env.V) { const near = [...(w.md || []).filter(m => !m.taken), ...(w.npcs || []), ...(w.navis || []), ...(w.merchants || [])].filter(m => Math.hypot(m.x - w.x, m.y - w.y) < 30).map(m => `${m.x},${m.y}`); console.log('TRAPPED', where(), 'near', near.join(' '), 'belt', !!w.belt, 'held', [...held].join('+'), DIRS.map(d => { const c = { ...w, belt: null, warp: 0 }; for (let i = 0; i < 12; i++) stepWorld(c, new Set(d)); return d.join('+') + ':' + Math.hypot(c.x - w.x, c.y - w.y).toFixed(1); }).join(' ')); } arrive(w, ow, { game: 'bn6', group: 0x90, map: 0, x: 0, y: 0, z: 0, dir: 4 }); } still = 0; }
  if (t % 8000 === 7999) { // now and then start again somewhere random on the net, to cover more of it
    const games = Object.keys(nets), game = games[ri(games.length)], cands = starts[game] ||= (() => { const c = []; for (let g = 0x80; g <= 0x96; g++) for (let m = 0; m < 16; m++) { const md = nets[game].mystery(g, m); if (!inNet(game, g, m) || replacedBy(game, g, m)) continue; const M = nets[game].map(g, m); if (!M) continue; if (md[0]?.places?.[0]) c.push([g, m, md[0].places[0]]); else if (!md.length && M.walk?.size) { const ks = [...M.walk.keys()], k = ks[ks.length >> 1]; c.push([g, m, [(k % 0xFE - 0x7F) * 8 + 4, (Math.floor(k / 0xFE) - 0x7F) * 8 + 4, M.walk.get(k)[0]]]); } } return c; })(); // BN3 has no mystery data read yet: a walkable cell
    if (cands.length) { const [g, m, p] = cands[ri(cands.length)]; arrive(w, ow, { game, group: g, map: m, x: p[0], y: p[1], z: p[2], dir: 4 }); seen.add(mapKey(game, g, m)); }
  }
}
console.log(`${FRAMES} frames, ${warps} links taken, ${seen.size} maps visited`); if (process.env.V) console.log([...seen].sort().join(" "));
for (const { kind, detail, n } of [...issues.values()].sort((a, b) => a.kind.localeCompare(b.kind))) console.log(`${kind.padEnd(42)} ${detail}  ×${n}`);
