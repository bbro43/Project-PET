// Builds data/registry.json overworld.sources.*.landings from the plans below (run by hand: ROM_DIR=… node tools/landings.mjs).
// A plan gives the floor art to copy and the new floor rectangles; the walls round them follow from the floor's outline, in
// the wall shapes the games use (1 floor to the west, 2 east, 3 north, 4 south; corners 5 NW, 6 NE, 7 SW, 8 SE).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { identify } from '../src/rom/gba.mjs';
import { decodeMap, KEY } from '../src/rom/overworld.mjs';
import { PLANS } from './landing-plans.mjs';
const dir = process.env.ROM_DIR, file = new URL('../data/registry.json', import.meta.url), reg = JSON.parse(readFileSync(file)), roms = {};
for (const f of readdirSync(dir).filter(f => /\.gba$/i.test(f))) { const b = new Uint8Array(readFileSync(join(dir, f))), g = identify(b); if (g) roms[g.id] = b; }
const out = {};
for (const [id, maps] of Object.entries(PLANS)) for (const [key, P] of Object.entries(maps)) {
  const [g, m] = key.split('-'), src = { ...reg.overworld.sources[id], landings: null }, M = decodeMap(roms[id], src, parseInt(g, 16), +m), W = M.wallShapes, k = (x, y) => `${x},${y}`;
  const shut = (x, y) => (W.get(KEY(x, y)) || []).some(w => !(w.b & 0x80) && w.z <= 0 && w.z + w.h > 0);
  const F = new Set(), q = [P.seed.map(v => Math.floor(v / 8))]; F.add(k(...q[0])); // the floor MegaMan can reach at height 0 (grate: a floor drawn with holes, bounded by its walls alone)
  while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = [x + a, y + b]; if (Math.max(...c.map(Math.abs)) > 0x7E || F.has(k(...c)) || shut(...c) || (!P.grate && !M.walk.has(KEY(...c)))) continue; F.add(k(...c)); q.push(c); } }
  const add = new Set(); for (const [x0, y0, x1, y1] of P.floor) for (let y = y0 / 8; y < y1 / 8; y++) for (let x = x0 / 8; x < x1 / 8; x++) { if (!Number.isInteger(x) || !Number.isInteger(y)) throw Error('floor off the grid ' + key); add.add(k(x, y)); }
  for (let n = -1, R = new Set(F); n !== R.size;) { n = R.size; for (const c of add) { const [x, y] = c.split(',').map(Number); if (!R.has(c) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => R.has(k(x + a, y + b)))) R.add(c); } if (n === R.size && [...add].some(c => !R.has(c))) console.log(id, key, 'NOT JOINED TO THE FLOOR:', [...add].filter(c => !R.has(c)).length, 'cells'); }
  const all = new Set([...F, ...add]), walls = [], near = new Set();
  for (const c of add) { const [x, y] = c.split(',').map(Number); if (W.has(KEY(x, y))) walls.push([x, y]); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (!all.has(k(x + a, y + b))) near.add(k(x + a, y + b)); }
  for (const c of near) { const [x, y] = c.split(',').map(Number), h = (a, b) => all.has(k(x + a, y + b)), t = [];
    if ((W.get(KEY(x, y)) || []).some(w => w.z > 0 || w.b)) throw Error(`${id} ${key}: another floor's wall at cell ${c}`);
    if (h(-1, 0)) t.push(1); if (h(1, 0)) t.push(2); if (h(0, -1)) t.push(3); if (h(0, 1)) t.push(4);
    if (h(0, 1) && h(1, 0) || !t.length && h(1, 1)) t.push(8); if (h(0, 1) && h(-1, 0) || !t.length && h(-1, 1)) t.push(7); if (h(0, -1) && h(1, 0) || !t.length && h(1, -1)) t.push(6); if (h(0, -1) && h(-1, 0) || !t.length && h(-1, -1)) t.push(5);
    walls.push([x, y, ...t]); }
  walls.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  (out[id] ||= {})[key] = { ...(P.grow ? { grow: P.grow } : {}), copy: P.copy, walls };
  console.log(id, key, 'reach', F.size, 'cells; new', add.size, 'walls', walls.length);
}
// inserted as text so that the rest of the file keeps its formatting
let text = readFileSync(file, 'utf8').replace(/\n *"landings": .*(?=\n)/g, '');
for (const [id, L] of Object.entries(out)) { const at = text.indexOf(`"${id}": {`, text.indexOf('"sources"', text.indexOf('"overworld"'))), i = text.indexOf('{', at) + 1; if (at < 0) throw Error(id); text = text.slice(0, i) + `\n        "landings": ${JSON.stringify(L)},` + text.slice(i); }
JSON.parse(text); writeFileSync(file, text);
