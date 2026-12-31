// Local-only: verifies registry offsets against real ROMs. Skipped unless ROM_DIR
// points at a folder of .gba files. ROMs are never committed.
//   ROM_DIR=/path/to/roms node --test tests/rom.local.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { identify } from '../src/rom/gba.mjs';
import { lz77 } from '../src/rom/lz77.mjs';
import { sequenceCount, sequenceFrames, decodeFrame, openBlock } from '../src/rom/sprite.mjs';

const dir = process.env.ROM_DIR;
const registry = JSON.parse(readFileSync(new URL('../data/registry.json', import.meta.url)));


// The merged net's games, found by ROM header (not file name): BN6 Falzar, BN5 Team ProtoMan, BN4 Red Sun, BN3 Blue, BN2, BN1.
const NET_ROMS = { bn6: 'bn6f', bn5: 'bn5tp', bn4: 'bn4rs', bn3: 'bn3b', bn2: 'bn2', bn1: 'bn1' };
function netsFromDir(decodeMap, mapWarps) {
  const byId = {};
  for (const f of readdirSync(dir).filter(f => /\.gba$/i.test(f))) { const rom = new Uint8Array(readFileSync(join(dir, f))), g = identify(rom); if (g && !byId[g.id]) byId[g.id] = rom; }
  const nets = {};
  for (const [game, id] of Object.entries(NET_ROMS)) {
    const rom = byId[id]; if (!rom) return null; // every game of the merged net is needed
    const src = registry.overworld.sources[id], cache = new Map();
    nets[game] = { map: (g, m) => { const k = g * 64 + m; if (!cache.has(k)) { let v = null; try { v = decodeMap(rom, src, g, m); } catch { v = null; } cache.set(k, v); } return cache.get(k); }, warps: (g, m) => mapWarps(rom, src, g, m) };
  }
  return nets;
}

test('registry sprite blocks match ROM bytes and decode cleanly', { skip: !dir && 'ROM_DIR not set' }, () => {
  const roms = {};
  for (const f of readdirSync(dir).filter(f => /\.gba$/i.test(f))) {
    const rom = new Uint8Array(readFileSync(join(dir, f)));
    const g = identify(rom);
    if (g) roms[g.id] = rom;
  }
  let checked = 0;
  for (const [key, sprite] of Object.entries(registry.sprites)) {
    for (const [game, src] of Object.entries(sprite.sources)) {
      const rom = roms[game];
      if (!rom) continue;
      const off = parseInt(src.offset, 16);
      const bytes = src.compression === 'lz77' ? lz77(rom, off) : rom.subarray(off, off + src.bytes);
      assert.equal(createHash('sha256').update(bytes).digest('hex'), src.sha256, `${key}/${game} hash`);
      const block = src.compression === 'lz77' ? 4 : 0;
      for (let seq = 0; seq < sequenceCount(bytes, block); seq++) {
        for (const rec of sequenceFrames(bytes, block, seq)) assert.ok(decodeFrame(bytes, rec).width > 0);
      }
      checked++;
    }
  }
  assert.ok(checked > 0, 'no registry entries matched the supplied ROMs');
});

test('bn6-viruses.mjs sprite hashes match both BN6 ROMs', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { default: BN6 } = await import('../data/bn6-viruses.mjs');
  let checked = 0;
  for (const f of readdirSync(dir).filter(f => /\.gba$/i.test(f))) {
    const rom = new Uint8Array(readFileSync(join(dir, f)));
    if (!['bn6f', 'bn6g'].includes(identify(rom)?.id)) continue;
    for (const [name, fam] of Object.entries(BN6.families)) {
      if (fam.sprite.compression !== 'lz77') continue;
      const bytes = lz77(rom, parseInt(fam.sprite.offset, 16));
      assert.equal(createHash('sha256').update(bytes).digest('hex'), fam.sprite.sha256, name);
      checked++;
    }
  }
  assert.ok(checked > 0);
});

test('navi-sprites.json blocks match ROM bytes', { skip: !dir && 'ROM_DIR not set' }, () => {
  const doc = JSON.parse(readFileSync(new URL('../data/navi-sprites.json', import.meta.url)));
  const roms = {};
  for (const f of readdirSync(dir).filter(f => /\.gba$/i.test(f))) {
    const rom = new Uint8Array(readFileSync(join(dir, f)));
    const g = identify(rom);
    if (g) roms[g.id] = rom;
  }
  let checked = 0;
  for (const [name, navi] of Object.entries(doc.navis)) {
    for (const game of Object.values(navi.games)) {
      for (const [id, src] of Object.entries(game.sources)) {
        const rom = roms[id];
        if (!rom) continue;
        const off = parseInt(src.offset, 16);
        const bytes = src.compression === 'lz77' ? lz77(rom, off) : rom.subarray(off, off + src.bytes);
        assert.equal(createHash('sha256').update(bytes).digest('hex'), src.sha256, `${name} ${id}`);
        checked++;
      }
    }
  }
  assert.ok(checked >= 100, `only ${checked} checked`);
});

test('BN5 P.A. recipes: the library archive reads with codes, five entries a PA (both versions)', async t => {
  const { recipes5 } = await import('../src/rom/menus.mjs');
  const fs = await import('node:fs'), d = dir;
  if (!d) { t.skip('ROM_DIR not set'); return; }
  for (const [f, at] of [['Protoman', '6EFE48'], ['Colonel', '6F1104']]) {
    const path = `${d}/Megaman Battle Network 5 - Team ${f} (U).gba`;
    if (!fs.existsSync(path)) { t.skip('no BN5 ROM'); return; }
    const R = recipes5(new Uint8Array(fs.readFileSync(path)), at);
    assert.deepEqual(R.recipe(0, 0), ['Cannon  A', 'Cannon  B', 'Cannon  C']);
    assert.equal(R.count(19), 2); assert.deepEqual(R.recipe(19, 1), ['Sword   L', 'WideBldeL', 'LongBldeL']);
    assert.deepEqual(R.recipe(27, 0), ['TimeBom1H', 'TimeBom2H', 'TimeBom3H']);
  }
});

test('cyberworld: the game\'s own walls keep MegaMan on the floor (Central Area 1 and 2, story gates shut, no app guard)', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeMap, mapMysteryData } = await import('../src/rom/overworld.mjs');
  const { createWorld, stepWorld } = await import('../src/ui/cyberworld.mjs');
  const f = readdirSync(dir).find(n => /Falzar/i.test(n) && n.endsWith('.gba')); if (!f) return;
  const rom = new Uint8Array(readFileSync(join(dir, f))), src = registry.overworld.sources.bn6f, D = ['up', 'down', 'left', 'right', 'up,left', 'up,right', 'down,left', 'down,right'];
  for (const mp of [0, 1]) {
    const m0 = decodeMap(rom, src, 0x90, mp), m = { ...m0, move: (a, b, c, d, e) => m0.move.raw(a, b, c, d, e, false) };
    const p = mapMysteryData(rom, src, 0x90, mp)[0].places[0], w = createWorld({ map: () => m }, { x: p[0], y: p[1], z: m0.floorAt(p[0], p[1], p[2]) ?? p[2], dir: 0 });
    let s = 12345, keys = []; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (let i = 0; i < 60000; i++) {
      if (i % 40 === 0) keys = [...D[Math.floor(rnd() * 8)].split(','), ...(rnd() < 0.5 ? ['b'] : [])];
      stepWorld(w, new Set(keys)); if (w.warp) { w.warp = 0; w.trig = 0; }
      assert.ok(m0.onDrawn(w.x, w.y, w.z), `off the floor at ${w.x},${w.y},${w.z} (90-${mp})`);
      if (mp === 0) assert.ok(!(w.x >= 336 && w.x < 360 && w.y >= 8 && w.y < 80), `inside the NetCafe counter at ${w.x},${w.y}`); // its wall block: cells 42–44 × 1–9
    }
  }
});

test('cyberworld: on every map of the three nets MegaMan never leaves the floor (the app\'s move: walls, gates open, guard)', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeMap, mapMysteryData } = await import('../src/rom/overworld.mjs');
  const { createWorld, stepWorld } = await import('../src/ui/cyberworld.mjs');
  const NET = (await import('../data/cyberworld-net.mjs')).default;
  const D = ['up', 'down', 'left', 'right', 'up,left', 'up,right', 'down,left', 'down,right'];
  for (const [game, name, id] of [['bn6', 'Falzar', 'bn6f'], ['bn5', 'Team Protoman', 'bn5tp'], ['bn4', 'Red Sun', 'bn4rs']]) {
    const f = readdirSync(dir).find(n => n.includes(name) && n.endsWith('.gba')); if (!f) continue;
    const rom = new Uint8Array(readFileSync(join(dir, f))), src = registry.overworld.sources[id];
    for (const g of NET.groups[game]) for (let mp = 0; mp < NET.maps[game][g]; mp++) {
      let m; try { m = decodeMap(rom, src, g, mp); } catch { continue; } if (!m?.move || (src.wallFloors || []).includes(`${g.toString(16)}-${mp}`)) continue; // see-through floors: nothing to test against
      const p = mapMysteryData(rom, src, g, mp)[0]?.places?.[0]; if (!p) continue; // start where the game puts mystery data
      const start = [p[0], p[1], m.floorAt(p[0], p[1], p[2]) ?? p[2]], w = createWorld({ map: () => m }, { x: start[0], y: start[1], z: start[2], dir: 0 });
      let s = 12345, keys = []; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
      for (let i = 0; i < 6000; i++) {
        if (i % 40 === 0) keys = [...D[Math.floor(rnd() * 8)].split(','), ...(rnd() < 0.5 ? ['b'] : [])];
        stepWorld(w, new Set(keys));
        if (w.warp) { w.warp = 0; w.trig = 0; [w.x, w.y, w.z] = start; continue; } // a link taken: back to the start
        assert.ok(m.onDrawn(w.x, w.y, w.z), `off the floor at ${w.x},${w.y},${w.z} (${game} ${g.toString(16)}-${mp})`);
      }
    }
  }
});

test('cyberworld: the whole BN6 net is reachable from Central Area 1 through the game\'s links (+ app link pads)', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeMap, mapWarps } = await import('../src/rom/overworld.mjs');
  const { NET_GROUPS } = await import('../src/ui/cyberworld.mjs');
  const f = readdirSync(dir).find(n => /Falzar/i.test(n) && n.endsWith('.gba')); if (!f) return;
  const rom = new Uint8Array(readFileSync(join(dir, f))), src = registry.overworld.sources.bn6f;
  const maps = new Map(), get = (g, m) => { const k = g + '-' + m; if (!maps.has(k)) { let v = null; try { v = decodeMap(rom, src, g, m); } catch { v = null; } maps.set(k, v); } return maps.get(k); };
  const links = (src.appLinks || []).flatMap(L => [[L.a, L.b], [L.b, L.a]]);
  // explore (map, cell, height) states; warps and app links move between maps
  const seen = new Set(), q = [], push = (g, m, x, y, z) => { const M = get(g, m); if (!M) return; const fz = M.floorAt(x, y, z); if (fz === null) return; const k = `${g}-${m}:${Math.floor(x / 8)},${Math.floor(y / 8)},${fz}`; if (!seen.has(k)) { seen.add(k); q.push([g, m, Math.floor(x / 8), Math.floor(y / 8), fz]); } };
  push(0x90, 0, 0, 0, 0);
  const reachedMaps = new Set();
  while (q.length) {
    const [g, m, cx, cy, z] = q.pop(), M = get(g, m); reachedMaps.add(`${g.toString(16)}-${m}`);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nz = M.stepTo(cx * 8 + 4, cy * 8 + 4, (cx + a) * 8 + 4, (cy + b) * 8 + 4, z); if (nz !== null) push(g, m, (cx + a) * 8 + 4, (cy + b) * 8 + 4, nz); }
    const t = M.triggerAt(cx * 8 + 4, cy * 8 + 4, z);
    if (t) { const d = mapWarps(rom, src, g, m)[t - 1]; if (d && NET_GROUPS.includes(d.group)) push(d.group, d.map, d.x, d.y, d.z); }
    for (const [from, to] of links) if (from.group === g && from.map === m && Math.floor(from.x / 8) === cx && Math.floor(from.y / 8) === cy) push(to.group, to.map, to.x, to.y, to.z);
  }
  for (const k of ['90-0', '90-1', '90-2', '91-0', '91-1', '91-2', '92-0', '92-1', '93-0', '93-1', '94-0', '94-1', '94-2', '95-0', '95-1', '95-2', '88-0', '88-1', '88-3', '88-5', '88-6'])
    assert.ok(reachedMaps.has(k), `map ${k} not reachable`);
});

// Everywhere MegaMan's own movement (map.move, the game's wall lines; warps inside the map too) takes him from a point: `at(p)` for each place.
function walkAll(nets, game, g, m, start, at) {
  const M = nets[game].map(g, m), seen = new Set(), q = [start];
  while (q.length) {
    const p = q.pop(); if (at(p)) return;
    const t = M.triggerAt(p.x, p.y, p.z), w = t && nets[game].warps(g, m)[t - 1], next = w && w.group === g && w.map === m ? [{ x: w.x, y: w.y, z: w.z }] : [];
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { let c = p; for (let i = 0; i < 2 && c; i++) c = M.move(c.x, c.y, c.z, c.x + 2 * a, c.y + 2 * b); if (c) next.push(c); }
    for (const c of next) { const k = `${Math.round(c.x / 4)},${Math.round(c.y / 4)},${Math.round(c.z / 16)}`; if (!seen.has(k)) { seen.add(k); q.push(c); } }
  }
}

test('cyberworld: links inside BN4 Comp 81 and on BN2\'s Den and Koto Squares stand where MegaMan can walk to them (his own movement)', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeMap, mapWarps } = await import('../src/rom/overworld.mjs'), { mapKey } = await import('../src/ui/net.mjs'), { compLinks } = await import('../src/ui/homes.mjs');
  const nets = netsFromDir(decodeMap, mapWarps); if (!nets) return; const ow = { nets };
  for (const [game, g, m, x, y] of [['bn4', 0x81, 0, 52, 124], ['bn4', 0x81, 1, 324, 164], ['bn4', 0x81, 2, 220, 244], ['bn4', 0x81, 3, 196, 100], ['bn2', 0x90, 3, -326, 94], ['bn2', 0x91, 2, -270, 94]]) {
    const left = new Map(compLinks(ow, game, g, m).map(l => [l.label, l])); assert.ok(left.size, mapKey(game, g, m));
    walkAll(nets, game, g, m, { x, y, z: 0 }, p => { for (const [k, l] of left) if (Math.hypot(l.x - p.x, l.y - p.y) < 9) left.delete(k); return !left.size; });
    assert.deepEqual([...left.keys()], [], mapKey(game, g, m));
  }
});

test('cyberworld: every named map of the merged BN1–BN6 net is reachable from Central Area 1, and every arrival lands on floor', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeMap, mapWarps } = await import('../src/rom/overworld.mjs');
  const { resolveDest, gateways, mapKey, replacedBy } = await import('../src/ui/net.mjs');
  const { compLinks } = await import('../src/ui/homes.mjs'); const LINKS = {};
  const NET = (await import('../data/cyberworld-net.mjs')).default;
  const nets = netsFromDir(decodeMap, mapWarps); if (!nets) return; // BN1–3 maps are in the merged net too (0.432.0+)
  const ow = { nets }, seen = new Set(), q = [], reached = new Set(), bad = [];
  const push = (game, g, m, x, y, z) => { const M = nets[game].map(g, m); if (!M) return; const fz = M.floorAt(x, y, z); if (fz === null) { bad.push(`${game}:${g.toString(16)}-${m} ${x},${y},${z}`); return; } const k = `${game}:${g}-${m}:${Math.floor(x / 8)},${Math.floor(y / 8)},${fz}`; if (!seen.has(k)) { seen.add(k); q.push([game, g, m, Math.floor(x / 8), Math.floor(y / 8), fz]); } };
  push('bn6', 0x90, 0, 0, 0, 0);
  const entry = new Map(), run = () => { while (q.length) {
    const [game, g, m, cx, cy, z] = q.pop(), M = nets[game].map(g, m); reached.add(mapKey(game, g, m)); if (!entry.has(mapKey(game, g, m))) entry.set(mapKey(game, g, m), [game, g, m, { x: cx * 8 + 4, y: cy * 8 + 4, z }]);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nz = M.stepTo(cx * 8 + 4, cy * 8 + 4, (cx + a) * 8 + 4, (cy + b) * 8 + 4, z); if (nz !== null) push(game, g, m, (cx + a) * 8 + 4, (cy + b) * 8 + 4, nz); }
    const t = M.triggerAt(cx * 8 + 4, cy * 8 + 4, z);
    if (t) { const d = nets[game].warps(g, m)[t - 1]; if (d) { const r = resolveDest(ow, { game, group: g, map: m }, d); if (r) push(r.game, r.group, r.map, r.x, r.y, r.z); } }
    for (const L of (LINKS[`${game}${g}-${m}`] ||= [...gateways(ow, game, g, m), ...compLinks(ow, game, g, m)])) if (Math.floor(L.x / 8) === cx && Math.floor(L.y / 8) === cy) { const r = resolveDest(ow, { game: L.to.game, group: g, map: m }, L.to); if (r) push(r.game, r.group, r.map, r.x, r.y, r.z); } // gateways and story computers' links
  } }; run();
  // The cell grid cannot follow diagonal walls (BN1 Internet 11's jog): from a map that leads to one not reached yet, MegaMan's own movement decides.
  for (let more = true; more;) { more = false;
    for (const [k, [game, g, m, at]] of [...entry]) {
      const out = nets[game].warps(g, m).map((w, i) => [i + 1, w && resolveDest(ow, { game, group: g, map: m }, w)]).filter(([, r]) => r && !reached.has(mapKey(r.game, r.group, r.map)) && nets[r.game].map(r.group, r.map));
      if (!out.length) continue; const M = nets[game].map(g, m);
      walkAll(nets, game, g, m, at, p => { const n = M.triggerAt(p.x, p.y, p.z), hit = n && out.find(([i]) => i === n); if (hit) { const r = hit[1]; push(r.game, r.group, r.map, r.x, r.y, r.z); more = true; } return !!hit; });
      if (more) { run(); break; }
    }
  }
  assert.deepEqual([...new Set(bad)], [], 'arrivals off the floor');
  const placeholders = [...NET.placeholders]; // story maps whose tilemaps are placeholders (BN4 Comp 80-2 needs no exemption since 0.478.0)
  for (const [game, gs] of Object.entries(NET.maps)) for (const [g, n] of Object.entries(gs)) for (let m = 0; m < n; m++) {
    const k = mapKey(game, +g, m);
    if (NET.names[game]?.[g]?.[m] && !replacedBy(game, +g, m) && !placeholders.includes(k)) assert.ok(reached.has(k), `${k} not reachable`);
  }
});

test('cyberworld: BN5 and BN4 maps take their songs from their own map music tables', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { mapSong } = await import('../src/rom/overworld.mjs');
  const cases = { bn5tp: [/Protoman/i, [[0x90, 0, 0x13], [0x88, 0, 0x13], [0x94, 0, 0x14], [0x94, 3, 0x14], [0x86, 6, 0x14]]], bn4rs: [/Red Sun/i, [[0x91, 0, 0x12], [0x88, 4, 0x12], [0x94, 0, 0x13], [0x94, 6, 0x13]]] };
  for (const [id, [re, want]] of Object.entries(cases)) {
    const f = readdirSync(dir).find(n => re.test(n) && n.endsWith('.gba')); if (!f) continue;
    const rom = new Uint8Array(readFileSync(join(dir, f))), src = registry.overworld.sources[id];
    for (const [g, m, s] of want) assert.equal(mapSong(rom, src, g, m), s, `${id} ${g.toString(16)}-${m}`);
  }
});

test('SubChips: names, descriptions and messages decode from both BN6 versions', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeSubChips, SUBCHIPS } = await import('../src/rom/subchips.mjs');
  for (const [re, id] of [[/Falzar/i, 'bn6f'], [/Gregar/i, 'bn6g']]) {
    const f = readdirSync(dir).find(n => re.test(n) && n.endsWith('.gba')); if (!f) continue;
    const T = decodeSubChips(new Uint8Array(readFileSync(join(dir, f))), registry.overworld.sources[id]);
    assert.deepEqual(SUBCHIPS.map(T.name), ['MiniEnrg', 'FullEnrg', 'SneakRun', 'Untrap', 'LocEnemy', 'Unlocker'], id);
    assert.deepEqual(T.describe(0x80), ['Recovers 50HP!']);
    assert.deepEqual(T.menu(7, 0x81), [['You want to', 'use "FullEnrg"?']]);
    assert.deepEqual(T.mystery(17, 0x82), [['MegaMan got a', 'SubChip:', '"SneakRun"!!!']]);
    assert.equal(T.mystery(54, 0x83).length, 3); // accessed, Untrap activated, virus deleted
  }
});

test('mystery data: BN6, BN5 and BN4 lists read, contents attached, placements on the floor', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeMap, mapMysteryData } = await import('../src/rom/overworld.mjs');
  for (const [re, id, g, m, min] of [[/Falzar/i, 'bn6f', 0x90, 0, 3], [/Protoman/i, 'bn5tp', 0x90, 0, 2], [/Red Sun/i, 'bn4rs', 0x91, 0, 2]]) {
    const f = readdirSync(dir).find(n => re.test(n) && n.endsWith('.gba')); if (!f) continue;
    const rom = new Uint8Array(readFileSync(join(dir, f))), src = registry.overworld.sources[id], M = decodeMap(rom, src, g, m);
    const L = mapMysteryData(rom, src, g, m);
    assert.ok(L.length >= min, `${id}: ${L.length} mystery data`);
    for (const e of L) { assert.ok(e.contents.length > 0, `${id} ${e.flag} contents`); for (const p of e.places) assert.notEqual(M.floorAt(...p), null, `${id} ${e.flag} at ${p}`); }
  }
});

test('SubChip screen background and net shops decode from both BN6 versions', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeSubChipScreen } = await import('../src/rom/subchipscreen.mjs');
  const { decodeShop } = await import('../src/rom/shops.mjs');
  for (const [re, id] of [[/Falzar/i, 'bn6f'], [/Gregar/i, 'bn6g']]) {
    const f = readdirSync(dir).find(n => re.test(n) && n.endsWith('.gba')); if (!f) continue;
    const rom = new Uint8Array(readFileSync(join(dir, f))), src = registry.overworld.sources[id];
    const s = decodeSubChipScreen(rom, src), seen = new Set(); for (let i = 0; i < s.rgba.length; i += 4) seen.add(s.rgba[i] << 16 | s.rgba[i + 1] << 8 | s.rgba[i + 2]);
    assert.ok(seen.size > 12, `${id}: ${seen.size} colours`);
    const want = { 2: [[0x81, 1000], [0x84, 7000], [0x82, 500]], 8: [[0x81, 1000], [0x85, 4000], [0x83, 800]], 10: [[0x81, 1000], [0x84, 7000], [0x83, 800]] };
    for (const [k, list] of Object.entries(want)) assert.deepEqual(decodeShop(rom, src, +k).items.map(i => [i.id, i.price]), list, `${id} shop ${k}`);
    assert.deepEqual(decodeShop(rom, src, 2).say(8), [['Not enough', 'Zennys.']]);
  }
});

test('boss Navi overworld models: every listed NPC sprite decodes in its game', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const navis = (await import('../data/cyberworld-navis.mjs')).default;
  const files = { bn6f: /Falzar/i, bn6g: /Gregar/i, bn5tp: /Protoman/i, bn5tc: /Team Colonel/i, bn4rs: /Red Sun/i, bn4bm: /Blue Moon/i };
  const roms = {}; for (const [id, re] of Object.entries(files)) { const f = readdirSync(dir).find(n => re.test(n) && n.endsWith('.gba')); if (f) roms[id] = new Uint8Array(readFileSync(join(dir, f))); }
  let n = 0;
  for (const e of navis) for (const [id, k] of Object.entries(e.ow || {})) {
    const rom = roms[id]; if (!rom) continue;
    const t = parseInt(registry.overworld.sources[id].npcSprites, 16) + 4 * k, v = (rom[t] | rom[t + 1] << 8 | rom[t + 2] << 16 | rom[t + 3] << 24) >>> 0;
    const B = openBlock(rom, { offset: (v & 0x1FFFFFF).toString(16), compression: v >>> 31 ? 'lz77' : 'none' }, lz77);
    const f = decodeFrame(B.data, sequenceFrames(B.data, B.block, e.owAnim || 0)[0]); let px = 0; for (let i = 3; i < f.rgba.length; i += 4) if (f.rgba[i]) px++;
    assert.ok(px > 150, `${e.navi} ${id} 0x${k.toString(16)}: ${px} pixels`); n++;
  }
  assert.ok(n > 0);
});

test('map objects: every always-shown object of the BN6, BN5 and BN4 nets decodes, in every version', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { mapObjects } = await import('../src/rom/overworld.mjs');
  const NET = (await import('../data/cyberworld-net.mjs')).default;
  for (const [re, id, game, min] of [[/Falzar/i, 'bn6f', 'bn6', 60], [/Gregar/i, 'bn6g', 'bn6', 60], [/Protoman/i, 'bn5tp', 'bn5', 40], [/Team Colonel/i, 'bn5tc', 'bn5', 40], [/Red Sun/i, 'bn4rs', 'bn4', 25], [/Blue Moon/i, 'bn4bm', 'bn4', 25]]) {
    const f = readdirSync(dir).find(n => re.test(n) && n.endsWith('.gba')); if (!f) continue;
    const rom = new Uint8Array(readFileSync(join(dir, f))), src = registry.overworld.sources[id], u32 = o => (rom[o] | rom[o + 1] << 8 | rom[o + 2] << 16 | rom[o + 3] << 24) >>> 0;
    let total = 0;
    for (const g of NET.groups[game]) for (let m = 0; m < NET.maps[game][g]; m++) for (const o of mapObjects(rom, src, g, m)) {
      const v = u32((u32(parseInt(src.spriteCategories, 16) + 4 * o.category) & 0x1FFFFFF) + 4 * o.sprite);
      const B = openBlock(rom, { offset: (v & 0x1FFFFFF).toString(16), compression: v >>> 31 ? 'lz77' : 'none' }, lz77);
      assert.ok(sequenceFrames(B.data, B.block, o.anim).length > 0, `${id} ${g.toString(16)}-${m} ${o.sprite}`); total++;
    }
    if (game === 'bn6') assert.ok(mapObjects(rom, src, 0x92, 1).length >= 20, `${id}: Green Area 2`);
    assert.ok(total > min, `${id}: ${total} objects`);
  }
});

test('net NPCs: every placed NPC has a line and a sprite in its own game', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { npcTexts } = await import('../src/rom/bank.mjs');
  const NPCS = (await import('../data/cyberworld-npcs.mjs')).default;
  for (const [re, id, game] of [[/Falzar/i, 'bn6f', 'bn6'], [/Gregar/i, 'bn6g', 'bn6'], [/Protoman/i, 'bn5tp', 'bn5'], [/Team Colonel/i, 'bn5tc', 'bn5'], [/Red Sun/i, 'bn4rs', 'bn4'], [/Blue Moon/i, 'bn4bm', 'bn4']]) {
    const f = readdirSync(dir).find(n => re.test(n) && n.endsWith('.gba')); if (!f) continue;
    const rom = new Uint8Array(readFileSync(join(dir, f))), src = registry.overworld.sources[id], T = npcTexts(rom, src), u32 = o => (rom[o] | rom[o + 1] << 8 | rom[o + 2] << 16 | rom[o + 3] << 24) >>> 0;
    let n = 0, empty = [];
    for (const r of NPCS.filter(r => r[0] === game)) {
      const L = T(r[1], r[2], r[6], r[5]); if (!L?.pages?.length) empty.push(`${r[1].toString(16)}-${r[2]} ${r[5]}`);
      const GM = { bn6: [0x3C, 0x46], bn5: [0x35, 0x3F], bn4: [0x48, 0x4E] }[game]; // generic NPC faces only: no Lan, MegaMan or other story characters
      if (L?.mugshot != null) assert.ok(L.mugshot >= GM[0] && L.mugshot <= GM[1], `${id} ${r[1].toString(16)}-${r[2]} text ${r[5]}: mugshot ${L.mugshot}`);
      assert.ok([0, 1, 2, 3, 4, 5, 6, 7].includes(r[4]), `${id} ${r[1].toString(16)}-${r[2]}: animation ${r[4]} (a story pose)`);
      const v = u32(parseInt(src.npcSprites, 16) + 4 * r[3]); const B = openBlock(rom, { offset: (v & 0x1FFFFFF).toString(16), compression: v >>> 31 ? 'lz77' : 'none' }, lz77);
      assert.ok(sequenceFrames(B.data, B.block, r[4]).length > 0, `${id} sprite ${r[3]} anim ${r[4]}`); n++;
    }
    assert.ok(empty.length <= n * 0.02, `${id}: ${empty.length} of ${n} without a line: ${empty.slice(0, 8)}`);
  }
});

test('cyberworld: the map layer data puts ground objects under the Central Area 2 bridge and the NetCafe counter', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeMap } = await import('../src/rom/overworld.mjs');
  const f = readdirSync(dir).find(n => /Battle Network 6 - Cybeast Falzar/.test(n)), rom = new Uint8Array(readFileSync(join(dir, f))), src = registry.overworld.sources.bn6f;
  const ca2 = decodeMap(rom, src, 0x90, 1), ca1 = decodeMap(rom, src, 0x90, 0);
  assert.ok(ca2.behindAt(-92, -100, 0) && ca2.floorAt(-92, -100, 0) === 0); // the walkway under the bridge, walkable at the ground
  assert.ok(!ca2.behindAt(-92, -44, 64)); // on the bridge: in front
  assert.ok(ca1.behindAt(360, 20, 0)); // behind the NetCafe counter
  assert.equal(ca2.layer0.rgba.length, ca2.rgba.length);
});

test('cyberworld: every link and gateway of the merged net lands inside its map (not the void round a see-through homepage)', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeMap, mapWarps } = await import('../src/rom/overworld.mjs');
  const { resolveDest, gateways, mapKey } = await import('../src/ui/net.mjs');
  const NET = (await import('../data/cyberworld-net.mjs')).default;
  const want = { bn6: [/Falzar/i, 'bn6f'], bn5: [/Protoman/i, 'bn5tp'], bn4: [/Red Sun/i, 'bn4rs'] }, nets = {};
  for (const [game, [re, id]] of Object.entries(want)) {
    const f = readdirSync(dir).find(n => re.test(n) && n.endsWith('.gba')); if (!f) return;
    const rom = new Uint8Array(readFileSync(join(dir, f))), src = registry.overworld.sources[id], cache = new Map();
    nets[game] = { map: (g, m) => { const k = g * 64 + m; if (!cache.has(k)) { let v = null; try { v = decodeMap(rom, src, g, m); } catch { v = null; } cache.set(k, v); if (cache.size > 12) cache.delete(cache.keys().next().value); } return cache.get(k); }, warps: (g, m) => mapWarps(rom, src, g, m) };
  }
  const ow = { nets }, bad = [];
  const check = (from, r) => { if (!r) return; const M = nets[r.game].map(r.group, r.map); if (!M) return; const [X, Y] = M.screen(r.x, r.y, r.z || 0); if (X < 0 || Y < 0 || X >= M.width || Y >= M.height) bad.push(`${from} → ${mapKey(r.game, r.group, r.map)} ${r.x},${r.y}`); };
  for (const game of Object.keys(nets)) for (const g of NET.groups[game]) for (let m = 0; m < NET.maps[game][g]; m++) {
    if (!nets[game].map(g, m)) continue;
    nets[game].warps(g, m).forEach(d => d && check(mapKey(game, g, m), resolveDest(ow, { game, group: g, map: m }, d)));
    for (const L of gateways(ow, game, g, m)) { check(mapKey(game, g, m) + ' pad', L.to.game === game ? null : { game, group: g, map: m, x: L.x, y: L.y, z: L.z }); check(mapKey(game, g, m) + ' gate', resolveDest(ow, { game: L.to.game, group: g, map: m }, L.to)); }
  }
  assert.deepEqual([...new Set(bad)], []);
});

test('cyberworld: a monkey player (random holds, taps, corner jitter, running, every link it finds) breaks nothing', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { execFileSync } = await import('node:child_process');
  const out = execFileSync(process.execPath, ['--max-old-space-size=1500', new URL('../tools/monkey.mjs', import.meta.url).pathname, dir, '150000', '7'], { encoding: 'utf8' });
  const lines = out.trim().split('\n');
  assert.match(lines[0], /frames, \d+ links taken/);
  assert.deepEqual(lines.slice(1), [], 'issues found');
});

test('NPC sprite variations: each game\'s OverworldNPCSpriteVariations table (shared Normal Navi sprites)', { skip: !dir && 'ROM_DIR not set' }, () => {
  const roms = {};
  for (const f of readdirSync(dir).filter(f => /\.gba$/i.test(f))) { const rom = new Uint8Array(readFileSync(join(dir, f))); const g = identify(rom); if (g) roms[g.id] = rom; }
  const want = { bn4rs: { 0x49: [0x18, 0], 0x4A: [0x18, 1], 0x4B: [0x28, 2], 0x4C: [0x30, 3], 0x64: [0x18, 4] }, bn4bm: { 0x49: [0x18, 0], 0x4C: [0x30, 3] },
    bn5tp: { 0x37: [0x18, 0], 0x3B: [0x30, 6] }, bn5tc: { 0x37: [0x18, 0] }, bn6f: { 0x3E: [0x18, 0], 0x42: [0x30, 6], 0x57: [0x18, 10] }, bn6g: { 0x3E: [0x18, 0] } };
  let n = 0;
  for (const [id, exp] of Object.entries(want)) {
    const rom = roms[id], src = registry.overworld.sources[id]; if (!rom) continue;
    const got = {}; const a = parseInt(src.npcVariations, 16);
    for (let p = a; rom[p] !== 0xFF; p += 3) got[rom[p]] ??= [rom[p + 1], rom[p + 2]];
    let found = false; const w = 0x08000000 + a; for (let q = 0; q < 0x1000000 && !found; q += 4) found = (rom[q] | rom[q + 1] << 8 | rom[q + 2] << 16 | rom[q + 3] << 24) >>> 0 === w;
    assert.ok(found, `${id} table referenced`);
    for (const [s, v] of Object.entries(exp)) assert.deepEqual(got[s], v, `${id} sprite ${(+s).toString(16)}`);
    n++;
  }
  assert.ok(n > 0);
});
test('cyberworld signs: the coordinate-interaction text tables read from each game', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { signTexts } = await import('../src/rom/bank.mjs');
  const read = (re, id, g, m, n) => { const f = readdirSync(dir).find(x => re.test(x) && x.endsWith('.gba')); if (!f) return null; return signTexts(new Uint8Array(readFileSync(join(dir, f))), registry.overworld.sources[id])(g, m, n)?.pages; };
  const yai = read(/Protoman/i, 'bn5tp', 0x88, 3, 1); if (yai) assert.deepEqual(yai, [['A Chat BBS...']]);
  const cafe = read(/Falzar/i, 'bn6f', 0x90, 0, 3); if (cafe) assert.match(cafe[0].join(' '), /NetCafe/);
});
test('cyberworld homepages: each square is floor, and a bought homepage links in and back', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeMap, mapWarps } = await import('../src/rom/overworld.mjs');
  const { HOMES } = await import('../src/ui/homes.mjs'), { fixedSpot } = await import('../src/ui/net.mjs');
  const { warpDest, arrive } = await import('../src/ui/cyberworld.mjs');
  const want = { bn6: [/Falzar/i, 'bn6f'], bn5: [/Protoman/i, 'bn5tp'], bn4: [/Red Sun/i, 'bn4rs'] }, nets = {};
  for (const [game, [re, id]] of Object.entries(want)) {
    const f = readdirSync(dir).find(n => re.test(n) && n.endsWith('.gba')); if (!f) return;
    const rom = new Uint8Array(readFileSync(join(dir, f))), src = registry.overworld.sources[id], cache = new Map();
    nets[game] = { map: (g, m) => { const k = g * 64 + m; if (!cache.has(k)) { let v = null; try { v = decodeMap(rom, src, g, m); } catch { v = null; } cache.set(k, v); } return cache.get(k); }, warps: (g, m) => mapWarps(rom, src, g, m) };
  }
  const ow = { nets };
  for (const h0 of HOMES) {
    const h = { ...h0, ...fixedSpot(ow, h0) }; // where the app draws it: the centre of its square (F122, 0.459.0)
    const [game, rest] = h.at.split(':'), [g, m] = rest.split('-'), G = parseInt(g, 16), M = nets[game].map(G, +m);
    assert.notEqual(M.floorAt(h.x, h.y, h.z), null, `${h.id} square on floor`);
    const w = { homes: new Set([h.id]), zenny: 0 };
    arrive(w, ow, { game, group: G, map: +m, x: h.x + 40, y: h.y, z: h.z, dir: 0 });
    const i = w.links.findIndex(L => L.x === h.x && L.y === h.y); assert.ok(i >= 0, `${h.id} link`);
    const d = warpDest(w, ow, 'app:' + i); assert.ok(d, `${h.id} into`); arrive(w, ow, d);
    assert.equal(w.home, h.id); assert.notEqual(w.map.floorAt(w.x, w.y, w.z), null, `${h.id} arrives on floor`);
    const back = w.links.findIndex(L => L.to.x === h.x && L.to.y === h.y); assert.ok(back >= 0, `${h.id} way back`);
    const d2 = warpDest(w, ow, 'app:' + back); arrive(w, ow, d2); assert.equal(w.group, G); assert.equal(w.mapNo, +m);
  }
});
test('cyberworld story computers: each entrance links in and back', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeMap, mapWarps } = await import('../src/rom/overworld.mjs');
  const { COMPS } = await import('../src/ui/homes.mjs'), { fixedSpot } = await import('../src/ui/net.mjs');
  const { warpDest, arrive } = await import('../src/ui/cyberworld.mjs');
  const nets = netsFromDir(decodeMap, mapWarps); if (!nets) return; // story computers of BN1–3 too (0.432.0+)
  const ow = { nets };
  for (const c0 of COMPS) {
    const c = { ...c0, ...fixedSpot(ow, c0) }; // where the app draws it (F122)
    const [game, rest] = c.at.split(':'), [g, m] = rest.split('-'), G = parseInt(g, 16);
    assert.notEqual(nets[game].map(G, +m).floorAt(c.x, c.y, c.z), null, `${c.id} square on floor`);
    const w = {}; arrive(w, ow, { game, group: G, map: +m, x: c.x + 40, y: c.y, z: c.z, dir: 0 });
    const i = w.links.findIndex(L => L.x === c.x && L.y === c.y); assert.ok(i >= 0, `${c.id} link`);
    arrive(w, ow, warpDest(w, ow, 'app:' + i)); assert.notEqual(w.map.floorAt(w.x, w.y, w.z), null, `${c.id} arrives on floor`);
    const back = w.links.findIndex(L => L.to.x === c.x && L.to.y === c.y); assert.ok(back >= 0, `${c.id} way back`);
  }
});

test('BN6 result screen decodes the same in Falzar and Gregar', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeResult } = await import('../src/rom/result.mjs');
  const files = { bn6f: /Falzar/i, bn6g: /Gregar/i }, out = {};
  for (const [id, re] of Object.entries(files)) {
    const f = readdirSync(dir).find(n => re.test(n) && n.endsWith('.gba'));
    const d = decodeResult(new Uint8Array(readFileSync(join(dir, f))), registry.resultscreen.sources[id]);
    assert.equal(d.window.width, 192); assert.equal(d.window.height, 144);
    for (const k of ['zenny', 'hp', 'hpMax']) assert.ok(d.pictures[k].rgba.some(v => v), k);
    out[id] = createHash('sha1').update(d.window.rgba).update(d.pictures.zenny.rgba).update(d.digits[7].rgba).digest('hex');
  }
  assert.equal(out.bn6f, out.bn6g);
});

test('every imported ROM is identified and matches its known SHA-1 (BN1–6, BN4.5)', { skip: !dir && 'ROM_DIR not set' }, () => {
  const seen = new Set();
  for (const f of readdirSync(dir).filter(f => /\.gba$/i.test(f))) {
    const rom = new Uint8Array(readFileSync(join(dir, f))), g = identify(rom);
    assert.ok(g, `${f} identified`); seen.add(g.id);
    assert.equal(createHash('sha1').update(rom).digest('hex'), g.sha1, `${g.id} hash`);
  }
  for (const id of ['bn1', 'bn2', 'bn3b', 'bn3w']) if (readdirSync(dir).length >= 11) assert.ok(seen.has(id), id);
});

test('Story Mode human maps: BN6 Lan\'s room, house and Central Town decode with doors, inspect points and the PC jack-in', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeMap, mapWarps, mapJackIns, jackInDest } = await import('../src/rom/overworld.mjs');
  for (const [re, id] of [[/Falzar/i, 'bn6f'], [/Gregar/i, 'bn6g']]) {
    const f = readdirSync(dir).find(n => re.test(n) && n.endsWith('.gba')); if (!f) continue;
    const rom = new Uint8Array(readFileSync(join(dir, f))), S = registry.overworld.sources[id];
    const hs = { ...S.human, collision: S.collision, floorHeight: S.floorHeight, layerPriority: S.layerPriority };
    const room = decodeMap(rom, hs, 1, 2), house = decodeMap(rom, hs, 1, 1), town = decodeMap(rom, hs, 1, 0);
    assert.deepEqual([room.width, room.height, house.width, house.height, town.width, town.height], [304, 256, 512, 416, 1056, 576], id);
    assert.equal(room.triggerAt(-68, 92, 0), 1, 'room door'); assert.equal(house.triggerAt(12, -124, 0), 3, 'house stairs to the room');
    const rw = mapWarps(rom, hs, 1, 2)[0], hw = mapWarps(rom, hs, 1, 1);
    assert.deepEqual([rw.group, rw.map, rw.x, rw.y], [1, 1, 16, -120], 'room door → house'); assert.deepEqual([hw[2].group, hw[2].map], [1, 2], 'house → room');
    assert.deepEqual([hw[0].group, hw[0].map], [1, 0], 'house front door → Central Town');
    assert.ok(house.floorAt(rw.x, rw.y, 0) !== null && room.floorAt(hw[2].x, hw[2].y, 0) !== null, 'door arrivals on floor');
    assert.equal(room.eventAt(-52, -4, 0, 0x40, 0x57), 0x40, 'the PC jack-in point'); assert.equal(room.signAt(36, 36, 0), 1, 'an inspect point');
    const J = mapJackIns(rom, hs, 1, 2); assert.equal(J[0], 1, 'PC → record 1');
    const D = jackInDest(rom, hs, J[0]); assert.deepEqual(D, { group: 0x88, map: 0, x: -178, y: -14, z: 0 }, "record 1 = BN6 Lan's HP");
    const hp = decodeMap(rom, S, 0x88, 0); assert.notEqual(hp.floorAt(D.x, D.y, D.z), null, "Lan's HP spawn on floor");
  }
});

test('Story Mode human field: Lan walks out of his room through the door, talks to Mom, the PC is the device ahead', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeMap, mapWarps } = await import('../src/rom/overworld.mjs');
  const { enterArea, stepHuman, resolveExit, pickInteraction } = await import('../src/story/human.mjs');
  const AREAS = (await import('../data/story/dev/areas.mjs')).default.areas;
  const f = readdirSync(dir).find(n => /Falzar/i.test(n) && n.endsWith('.gba')); if (!f) return;
  const rom = new Uint8Array(readFileSync(join(dir, f))), S = registry.overworld.sources.bn6f, hs = { ...S.human, collision: S.collision, floorHeight: S.floorHeight, layerPriority: S.layerPriority }, c = new Map();
  const ow = { humans: { bn6: { map: (g, m) => { const k = g * 64 + m; if (!c.has(k)) c.set(k, decodeMap(rom, hs, g, m)); return c.get(k); }, warps: (g, m) => mapWarps(rom, hs, g, m) } } };
  let w = enterArea(ow, AREAS, 'dev.lan_room', AREAS['dev.lan_room'].spawns.start), act = null;
  const held = new Set(['down']); for (let i = 0; i < 400 && !act; i++) { act = stepHuman(w, held, new Set()); if (!w.moving) { held.clear(); held.add('left'); } assert.notEqual(w.map.floorAt(w.x, w.y, w.z), null, 'always on the floor'); }
  assert.equal(act?.type, 'exit'); assert.equal(act.trigger, 1);
  const r = resolveExit(ow, AREAS, w, act.trigger); assert.equal(r.area, 'dev.lan_house');
  w = enterArea(ow, AREAS, r.area, r.at); assert.equal(w.trig, 0, 'arrives beside the stairs, not on them');
  Object.assign(w, { x: 30, y: -84, dir: 2 }); assert.equal(pickInteraction(w)?.id, 'actor.mom');
  w = enterArea(ow, AREAS, 'dev.lan_room', AREAS['dev.lan_room'].spawns.pc_front); assert.deepEqual([pickInteraction(w)?.kind, pickInteraction(w)?.value], ['device', 0x40]);
  assert.equal(resolveExit(ow, { ...AREAS }, enterArea(ow, AREAS, 'dev.lan_house', { x: 110, y: 28, z: 0, dir: 2 }), 2).blocked?.length, 1, 'the bathroom is blocked');
});

test('Story Mode BN1–3 towns: ACDC Town, Lan\'s house and room, the schools and Yai\'s mansion decode with their own doors (largest-version rule)', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeMap, mapWarps } = await import('../src/rom/overworld.mjs');
  const byId = {}; for (const f of readdirSync(dir).filter(f => /\.gba$/i.test(f))) { const rom = new Uint8Array(readFileSync(join(dir, f))), g = identify(rom); if (g && !byId[g.id]) byId[g.id] = rom; }
  const H = id => { const S = registry.overworld.sources[id]; return { rom: byId[id], hs: { ...S, ...S.human, mapObjects: null } }; };
  const walkable = M => { let n = 0; for (let y = -700; y <= 700; y += 8) for (let x = -900; x <= 900; x += 8) { const z = M.floorAt(x, y, 0); if (z !== null && M.walkable(x, y, z)) n++; } return n; };
  const door = (id, from, t, to) => { const { rom, hs } = H(id), W = mapWarps(rom, hs, ...from)[t - 1]; assert.ok(W, `${id} ${from} trigger ${t}`); assert.deepEqual([W.group, W.map], to, `${id} ${from} t${t}`);
    const M = decodeMap(rom, hs, ...to); assert.notEqual(M.floorAt(W.x, W.y, W.z), null, `${id} ${to} arrival (${W.x}, ${W.y}) on the floor`); return W; };
  for (const id of ['bn1', 'bn2', 'bn3b', 'bn3w']) { if (!byId[id]) continue; const { rom, hs } = H(id), town = decodeMap(rom, hs, id === 'bn1' ? 1 : 0, 0); assert.deepEqual([town.width, town.height], [1632, 896], `${id} ACDC Town size`); }
  if (byId.bn3b) {
    const { rom, hs } = H('bn3b');
    door('bn3b', [0, 0], 2, [0, 2]); door('bn3b', [0, 2], 2, [0, 0]); door('bn3b', [0, 2], 1, [0, 3]); door('bn3b', [0, 3], 1, [0, 2]); // town ↔ Lan's house ↔ room
    door('bn3b', [0, 0], 1, [1, 3]); door('bn3b', [1, 3], 1, [0, 0]); door('bn3b', [1, 3], 3, [1, 2]); door('bn3b', [1, 2], 4, [1, 0]); // town ↔ school entrance → hallway → classroom
    const room = decodeMap(rom, hs, 0, 3); assert.equal(room.eventAt(-8, 24, room.floorAt(-8, 24, 0), 0x40, 0x57), 0x40, "Lan's PC: trigger 0x40");
    assert.equal(walkable(decodeMap(rom, hs, 0, 0)), 7707); assert.equal(walkable(room), 578);
  }
  if (byId.bn1) { door('bn1', [1, 0], 1, [1, 1]); door('bn1', [1, 1], 1, [1, 0]); door('bn1', [0, 11], 2, [0, 9]); door('bn1', [0, 9], 5, [0, 3]); } // BN1: town ↔ schoolyard; school floors
  if (byId.bn2) { door('bn2', [0, 0], 5, [0, 10]); door('bn2', [0, 10], 2, [0, 7]); } // BN2: town → Yai's grounds → mansion
});

test('Human World places: every chosen map decodes, every door\'s trigger is on its map, every arrival spot is on the floor (mixed games)', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeMap } = await import('../src/rom/overworld.mjs'), { LOCATIONS } = await import('../data/story/locations.mjs');
  const byId = {}; for (const f of readdirSync(dir).filter(f => /\.gba$/i.test(f))) { const rom = new Uint8Array(readFileSync(join(dir, f))), g = identify(rom); if (g && !byId[g.id]) byId[g.id] = rom; }
  const SRC = { bn1: 'bn1', bn2: 'bn2', bn3: 'bn3b', bn4: 'bn4rs', bn5: 'bn5tp', bn6: 'bn6f' }, cache = new Map();
  const map = ref => { if (cache.has(ref)) return cache.get(ref); const [, g, gr, m] = /^rom:(bn\d)\/human\/(\d+)\/(\d+)$/.exec(ref), id = SRC[g], S = registry.overworld.sources[id]; if (!byId[id]) return null;
    const hs = g === 'bn6' ? { ...S.human, collision: S.collision, floorHeight: S.floorHeight, layerPriority: S.layerPriority } : { ...S, ...S.human, mapObjects: null };
    const M = decodeMap(byId[id], hs, +gr, +m); cache.set(ref, M); return M; };
  const REG = JSON.parse(readFileSync(new URL('../documentation/story/locations.json', import.meta.url))).locations;
  let doors = 0, spots = 0;
  for (const [id, P] of Object.entries(LOCATIONS)) {
    const M = map(P.map); if (!M) continue;
    for (const [s, at] of Object.entries(P.spawns)) { assert.notEqual(M.floorAt(at.x, at.y, at.z), null, `${id} ${s} (${at.x}, ${at.y}) on ${P.map}`); spots++; }
    for (const [t, X] of Object.entries(P.exits)) { const at = REG[id].exits[t].at; if (!at) continue; assert.equal(M.triggerAt(at.x, at.y, M.floorAt(at.x, at.y, at.z) ?? at.z), +t, `${id} trigger ${t} at (${at.x}, ${at.y})`); if (X.to) doors++; }
  }
  assert.ok(doors >= 60 && spots >= 50, `${doors} doors, ${spots} arrival spots checked`);
});

test('shared Cyberspace: Story Mode and Cyberspace Mode resolve every map, link, landing and merchant the same', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { execFileSync } = await import('node:child_process'); const { mkdtempSync } = await import('node:fs'); const { tmpdir } = await import('node:os');
  const t = mkdtempSync(join(tmpdir(), 'routes-')), run = m => { execFileSync(process.execPath, [new URL('../tools/export_routes.mjs', import.meta.url).pathname, dir, m, join(t, m + '.json')]); return JSON.parse(readFileSync(join(t, m + '.json'))); };
  const S = run('sandbox'), T = run('story');
  assert.ok(S.maps.length > 300 && S.links.length > 800, `${S.maps.length} maps, ${S.links.length} links`);
  assert.equal(S.registry, T.registry);
  const strip = X => JSON.stringify({ maps: X.maps, links: X.links.map(({ locked, ...L }) => L) });
  assert.equal(strip(T), strip(S), 'the two modes\' exports differ');
  assert.ok(S.links.some(L => L.from === 'bn5:88-0' && L.to === 'bn6:90-0'), "Lan's HP (BN5's) links to Central Area 1 in both");
});

test('Phase 4F: BN3 layer priority (1 over / 2 under), Lan behind the couch and houses, beside the couch arm in front; Lan\'s house objects with a clear flag stand; Mom across the counter', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeMap, mapObjects } = await import('../src/rom/overworld.mjs');
  const { pickInteraction } = await import('../src/story/human.mjs');
  const f = readdirSync(dir).find(f => { const r = new Uint8Array(readFileSync(join(dir, f))); return /\.gba$/i.test(f) && identify(r)?.id === 'bn3b'; }); assert.ok(f, 'BN3 Blue in ROM_DIR');
  const rom = new Uint8Array(readFileSync(join(dir, f))), S = registry.overworld.sources.bn3b, hs = { ...S, ...S.human };
  const house = decodeMap(rom, { ...hs, mapObjects: null }, 0, 2), town = decodeMap(rom, { ...hs, mapObjects: null }, 0, 0);
  assert.equal(house.behindAt(6, 56, 0), true, 'behind the couch back');
  assert.equal(house.behindAt(-24.25, 73, 0), false, 'just outside the couch arm (its cell is not the arm\'s)');
  assert.equal(house.behindAt(20, 110, 0), false, 'in front of the couch');
  assert.equal(town.behindAt(-48, -20, 0), true, 'behind the house across from Lan\'s');
  // the game's own walls stop Lan at the couch arm and at the playground dome
  let p = { x: -60, y: 73, z: 0 }; for (let i = 0; i < 60; i++) { const q = house.move(p.x, p.y, p.z, p.x + 1, p.y); if (!q) break; p = q; } assert.ok(p.x < -23, 'stopped at the arm: ' + p.x);
  p = { x: 70, y: 160, z: 0 }; for (let i = 0; i < 80; i++) { const q = town.move(p.x, p.y, p.z, p.x + 1, p.y - 1); if (!q) break; p = q; } assert.ok(p.x < 95, 'stopped at the dome: ' + p.x);
  const objs = mapObjects(rom, hs, 0, 2); assert.deepEqual(objs.map(o => [o.x, o.y]), [[72, 22], [-28, 10]]); // the second (flag 0x36) is the bar stool
  const w = { map: house, x: -10, y: 8, z: 0, dir: 6, npcs: [{ id: 'mom', x: -20, y: 0, z: 0 }] };
  assert.equal(pickInteraction(w)?.kind, 'actor', 'Mom answers across the kitchen counter');
});
