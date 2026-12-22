// Phase 4M: dedicated gateway landings, gateways with a place of their own, whole place names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { landingArt, growTiles, landingWalls } from '../src/rom/landings.mjs';
import { decodeMap } from '../src/rom/overworld.mjs';
import { identify } from '../src/rom/gba.mjs';
import { placed, inTheWay } from '../src/ui/net.mjs';
import { areaLines } from '../src/ui/cyberworld.mjs';
import NET from '../data/cyberworld-net.mjs';
const reg = JSON.parse(readFileSync(new URL('../data/registry.json', import.meta.url))), S = reg.overworld.sources;
// where the added floors are, by map: every landing's middle
const LANDINGS = { 'bn1:83-0': Object.values(NET.places['bn1:83-0']), 'bn3:90-3': [[-220, 108]], 'bn4:80-0': Object.values(NET.places['bn4:80-0']), 'bn4:93-0': [[20, -396]],
  'bn4:94-2': Object.entries(NET.places['bn4:94-2']).filter(([k]) => k !== 'bn5:8D-13').map(([, v]) => v) };

test('landingArt copies the floor to its new place and leaves the source alone', () => {
  const W = 64, H = 64, n = W * H, layers = [new Uint8ClampedArray(n * 4), new Uint8ClampedArray(n * 4)], rgba = new Uint8ClampedArray(n * 4), pix = new Uint8Array(n);
  const put = (X, Y, v) => { const p = (Y * W + X) * 4; for (const B of [layers[0], rgba]) { B[p] = v; B[p + 3] = 255; } pix[Y * W + X] = v; };
  put(32, 32, 200); // world (0, 0) on the screen's middle
  landingArt({ copy: [[-4, -4, 4, 4, 16, 0]] }, { W, H, rgba, pix, layers });
  const at = (X, Y) => rgba[(Y * W + X) * 4]; assert.equal(at(32, 32), 200); assert.equal(at(48, 24), 200, '+16 along x: 16 right, 8 up'); assert.equal([...pix].filter(Boolean).length, 2);
});
test('growTiles adds empty rows and columns round every layer', () => {
  const T = new Uint8Array(2 * 2 * 2 * 2); T.set([7, 0, 9, 0, 7, 0, 7, 0, 3, 0, 3, 0, 3, 0, 4, 0]); const G = growTiles(T, 2, 2, 1, 1, 2);
  assert.equal(G.length, 4 * 4 * 2 * 2); assert.deepEqual([...G.filter((_, i) => !(i & 1))].slice(0, 16), [7, 7, 7, 7, 7, 7, 9, 7, 7, 7, 7, 7, 7, 7, 7, 7]);
  assert.equal(G[2 * (16 + 2 * 4 + 2)], 4);
});
test('landingWalls keeps the map\'s other cells and replaces the changed ones', () => {
  const D = new Uint8Array(4 * 4 + 12 + 4); D.set([2, 0, 0, 0, 5, 0, 8, 0, 9, 0, 8, 0, 0, 0, 8, 2]); // two cells (5, 9), one shape; the other sections empty
  const at = [0, 16, 20, 24], out = landingWalls({ walls: [[9, 0], [12, 0, 1, 7]] }, D, at, x => x, k => k), u16 = o => out.D[o] | out.D[o + 1] << 8;
  assert.equal(out.D[0], 3, 'cell 9 opened, cell 12 with two shapes'); assert.deepEqual([0, 1, 2].map(i => u16(4 + 4 * i)), [5, 12, 12]);
});
test('every landing in the plan is in the registry, for both versions of BN3 and BN4', () => {
  for (const [id, maps] of Object.entries({ bn1: ['83-0'], bn3b: ['90-3'], bn3w: ['90-3'], bn4rs: ['80-0', '93-0', '94-2'], bn4bm: ['80-0', '93-0', '94-2'] })) assert.deepEqual(Object.keys(S[id].landings).sort(), maps, id);
  assert.deepEqual(S.bn3b.landings, S.bn3w.landings); assert.deepEqual(S.bn4rs.landings, S.bn4bm.landings);
  assert.equal(Object.values(LANDINGS).flat().length, 11);
});
test('a place serves the pad and the arrival alike; no two on one map are close', () => {
  assert.deepEqual(placed(null, 'bn1:83-0', 'bn1:83-1'), { x: -28, y: 260, z: 0 }); assert.equal(placed(null, 'bn1:83-0', 'bn1:90-3'), null);
  for (const [k, P] of Object.entries(NET.places)) { const L = Object.values(P); for (const a of L) for (const b of L) if (a !== b) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) >= 44, k); }
});
test('a long area name takes two lines, a short one stays on one', () => {
  const bank = { menus: { status: { text: (f, s) => ({ width: 8 * s.length }) } } };
  assert.deepEqual(areaLines(bank, 'Robot Control Comp 1'), ['Robot Control', 'Comp 1']); assert.deepEqual(areaLines(bank, 'Undernet 3'), ['Undernet 3']); assert.deepEqual(areaLines(null, 'Robot Control Comp 1'), ['Robot Control Comp 1']);
});
const dir = process.env.ROM_DIR; const roms = {};
if (dir) for (const f of readdirSync(dir).filter(f => /\.gba$/i.test(f))) { const b = new Uint8Array(readFileSync(join(dir, f))), g = identify(b); if (g) roms[g.id] ||= b; }
for (const id of ['bn1', 'bn3b', 'bn3w', 'bn4rs', 'bn4bm']) test(`${id}: each landing is walkable, joined to the map, closed all round, and only on drawn floor`, { skip: !roms[id] }, () => {
  for (const [k, C] of Object.entries(LANDINGS)) { const [game, r] = k.split(':'); if (!id.startsWith(game)) continue; const [g, m] = r.split('-'); if (!S[id].landings[r]) continue;
    const M = decodeMap(roms[id], S[id], parseInt(g, 16), +m), old = decodeMap(roms[id], { ...S[id], landings: null }, parseInt(g, 16), +m), start = [...old.walk.keys()].length;
    assert.ok(start);
    for (const [x, y] of C) {
      assert.ok(!inTheWay(M, x, y, 0), `${k} ${x},${y} has room to walk by`);
      if (k === 'bn4:80-0') continue; // a grating: the drawn-floor test sees its holes; walked in the app instead
      const seen = new Set([`${x},${y}`]), q = [[x, y, 0]]; let joined = false;
      while (q.length) { const [a, b, z] = q.pop(); if (old.floorAt(a, b, z) !== null && Math.hypot(a - x, b - y) > 120) joined = true; if (Math.hypot(a - x, b - y) > 200) continue;
        for (const [i, j] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) { const n = M.stepTo(a, b, a + i, b + j, z); if (n === null || seen.has(`${a + i},${b + j}`)) continue; seen.add(`${a + i},${b + j}`); q.push([a + i, b + j, n]); } }
      assert.ok(joined, `${k} ${x},${y} is joined`);
      for (const s of seen) { const [a, b] = s.split(',').map(Number); if (Math.max(Math.abs(a - x), Math.abs(b - y)) > 60) continue; const [X, Y] = M.screen(a, b, 0); assert.ok(M.rgba[(Math.round(Y) * M.width + Math.round(X)) * 4 + 3], `${k}: void under ${s}`); }
    } }
});
test('bn1: BN1 Comp 83-3\'s pad stands on the deck the walls hold: walking off it never drops MegaMan to another deck', { skip: !roms.bn1 }, () => {
  const M = decodeMap(roms.bn1, S.bn1, 0x83, 2), [x, y, z] = NET.landing['bn1:83-2'], seen = new Set(), q = [[x, y, z]]; assert.equal(M.floorAt(x, y, z), z);
  while (q.length) { const [a, b, c] = q.pop(); if (Math.hypot(a - x, b - y) > 110) continue; for (const [i, j] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) { const p = M.move(a, b, c, a + i, b + j); assert.ok(p, 'held by walls, not by where the art ends'); assert.ok(Math.abs(p.z - c) <= 8); const k = `${Math.round(p.x)},${Math.round(p.y)}`; if (!seen.has(k)) { seen.add(k); q.push([p.x, p.y, p.z]); } } }
  assert.ok(seen.size > 500);
});
for (const id of ['bn5tp', 'bn5tc']) test(`${id}: the three 0x8A maps are drawn with their real colours`, { skip: !roms[id] }, () => {
  for (let m = 0; m < 3; m++) { const p = decodeMap(roms[id], S[id], 0x8A, m).rgba; let n = 0, k = 0; for (let i = 0; i < p.length; i += 16) if (p[i + 3]) { n++; if (p[i] > 200 && p[i + 1] < 40 && p[i + 2] > 200) k++; } assert.ok(k / n < 0.01, `8A-${m}`); }
});
