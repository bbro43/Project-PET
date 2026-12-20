// Project PET Phase 4J (20 Dec 2026): the subway rooms' pixel art, painted from data/story/train/train.src.mjs. App-made,
// original art (no game graphics). Pure JavaScript over RGBA buffers, so the same pixels come out on the phone, in the
// tests and in tools/build_train.mjs (which writes the reviewed PNGs).
//
// Everything is painted in world space with the human field's projection (src/rom/overworld.mjs): screen x = x + y + ox,
// screen y = (y − x) / 2 − z + oy. A surface is painted by visiting the screen pixels over it and projecting each pixel's
// centre back onto the surface (floor z = c, wall y = c, wall x = c), so every edge is the same clean 2:1 staircase and
// a stripe, a window or a tile line stays where it belongs on its surface. Painter's order (farther first).
//
// Two static layers, as the ROM maps have: layer 0 (the room) and layer 1 (the near benches' backs and the rear frame,
// which can stand in front of a passenger); each layer-1 pixel keeps its surface depth (y − x) so the field can tell who
// is behind it (behindAt). Moving parts — windows, doors, the route strip, the windshield, terminal screen, gauges, levers
// and beacon — are tagged regions repainted from the train state (src/story/train.mjs) each frame.
import SRC from '../../data/story/train/train.src.mjs';

const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const PAL = Object.fromEntries(Object.entries(SRC.palette).map(([k, v]) => [k, hex(v)]));
const TAGS = ['none']; const tagOf = n => { let i = TAGS.indexOf(n); if (i < 0) { i = TAGS.length; TAGS.push(n); } return i; };
export const tagName = i => TAGS[i];

export function raster(w, h) { return { w, h, rgba: new Uint8ClampedArray(w * h * 4), tag: new Int16Array(w * h), depth: new Float32Array(w * h).fill(-1e9), u: new Float32Array(w * h), v: new Float32Array(w * h) }; }
function put(R, X, Y, col, tag = 0, d = 0, u = 0, v = 0) {
  if (X < 0 || Y < 0 || X >= R.w || Y >= R.h || !col) return; const i = Y * R.w + X, c = typeof col === 'string' ? PAL[col] : col; if (!c) return;
  R.rgba[i * 4] = c[0]; R.rgba[i * 4 + 1] = c[1]; R.rgba[i * 4 + 2] = c[2]; R.rgba[i * 4 + 3] = 255; R.tag[i] = tag; R.depth[i] = d; R.u[i] = u; R.v[i] = v;
}
// The screen box of a set of world points
function box(P, pts) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y, z] of pts) { const X = x + y + P.ox, Y = (y - x) / 2 - z + P.oy; a = Math.min(a, X); b = Math.min(b, Y); c = Math.max(c, X); d = Math.max(d, Y); } return [Math.floor(a) - 1, Math.floor(b) - 1, Math.ceil(c) + 1, Math.ceil(d) + 1]; }
const within = (v, a, b) => v >= a && v < b;
// floor-like surface z = z0 over [x0, x1) × [y0, y1); shade(x, y) → colour key or null
export function floorQ(R, P, x0, x1, y0, y1, z0, shade, tag = 'none') {
  const t = tagOf(tag), [A, B, C, D] = box(P, [[x0, y0, z0], [x1, y0, z0], [x0, y1, z0], [x1, y1, z0]]);
  for (let Y = B; Y <= D; Y++) for (let X = A; X <= C; X++) { const sx = X + 0.5 - P.ox, sy = Y + 0.5 - P.oy + z0, x = (sx - 2 * sy) / 2, y = (sx + 2 * sy) / 2;
    if (within(x, x0, x1) && within(y, y0, y1)) put(R, X, Y, shade(x, y), t, y - x, x, y); }
}
// wall facing +y (seen from the near side) at y = y0 over [x0, x1) × [z0, z1); shade(x, z)
export function wallY(R, P, y0, x0, x1, z0, z1, shade, tag = 'none') {
  const t = tagOf(tag), [A, B, C, D] = box(P, [[x0, y0, z0], [x1, y0, z0], [x0, y0, z1], [x1, y0, z1]]);
  for (let Y = B; Y <= D; Y++) for (let X = A; X <= C; X++) { const x = X + 0.5 - P.ox - y0, z = (y0 - x) / 2 + P.oy - (Y + 0.5);
    if (within(x, x0, x1) && within(z, z0, z1)) put(R, X, Y, shade(x, z), t, y0 - x, x, z); }
}
// wall facing −x (seen from the rear) at x = x0 over [y0, y1) × [z0, z1); shade(y, z)
export function wallX(R, P, x0, y0, y1, z0, z1, shade, tag = 'none') {
  const t = tagOf(tag), [A, B, C, D] = box(P, [[x0, y0, z0], [x0, y1, z0], [x0, y0, z1], [x0, y1, z1]]);
  for (let Y = B; Y <= D; Y++) for (let X = A; X <= C; X++) { const y = X + 0.5 - P.ox - x0, z = (y - x0) / 2 + P.oy - (Y + 0.5);
    if (within(y, y0, y1) && within(z, z0, z1)) put(R, X, Y, shade(y, z), t, y - x0, y, z); }
}
// a box: the rear side (x = x0), the near side (y = y1), then the top. f: { side, front, top } colour or (u, v) → colour
const fn = c => typeof c === 'function' ? c : () => c;
export function cube(R, P, x0, x1, y0, y1, z0, z1, f, tag = 'none') {
  if (f.side) wallX(R, P, x0, y0, y1, z0, z1, fn(f.side), tag);
  if (f.front) wallY(R, P, y1, x0, x1, z0, z1, fn(f.front), tag);
  if (f.top) floorQ(R, P, x0, x1, y0, y1, z1, fn(f.top), tag);
}
// a screen-space stamp: rows of characters, map: char → colour key
export function stamp(R, X, Y, rows, map, tag = 'none', d = 1e9) { const t = tagOf(tag); rows.forEach((r, j) => [...r].forEach((ch, i) => { if (map[ch]) put(R, X + i, Y + j, map[ch], t, d); })); }
export const proj = (P, x, y, z = 0) => [x + y + P.ox, (y - x) / 2 - z + P.oy];

// ---------- shared surfaces ----------
const W = SRC.wallHeight, SLAB = SRC.slab;
function wallBands(z) { return z < 2 ? 'skirt' : z < 17 ? 'wall' : z < 18 ? 'trim' : z < 22 ? 'teal' : z < 23 ? 'trim' : z >= W - 2 ? 'wallShade' : 'wall'; }
const tile = (x, y) => (((x % 16) + 16) % 16 < 1 || ((y % 16) + 16) % 16 < 1) ? 'floorLine' : 'floor';
function slabAndFloor(R, P, L, Wd, extra = []) {
  wallY(R, P, Wd, 0, L, -SLAB, 0, (x, z) => z > -1 ? 'slabDark' : 'slab'); // near edge of the floor slab
  wallX(R, P, 0, 0, Wd, -SLAB, 0, () => 'slabDark');
  floorQ(R, P, 0, L, 0, Wd, 0, tile, 'floor');
  for (const e of extra) { // threshold patches (the rear one sticks out of the slab)
    if (e.slab) { wallX(R, P, e.x[0], e.y[0], e.y[1], -SLAB, 0, () => 'slabDark'); wallY(R, P, e.y[1], e.x[0], e.x[1], -SLAB, 0, () => 'slab'); }
    floorQ(R, P, e.x[0], e.x[1], e.y[0], e.y[1], 0, e.shade || tile, 'floor');
  }
}
// a low cut-away end wall with a door frame, on layer 1 (in front of whoever stands just inside)
function rearFrame(R1, P, Wd, gy) {
  wallX(R1, P, 0, 0, 6, 0, W, (y, z) => wallBands(z) === 'wall' ? 'wallShade' : wallBands(z), 'frame');
  wallX(R1, P, 0, 6, gy[0] - 2, 0, 10, (y, z) => z >= 8 ? 'wallShade' : 'wallDark', 'frame');
  wallX(R1, P, 0, gy[1] + 2, Wd, 0, 10, (y, z) => z >= 8 ? 'wallShade' : 'wallDark', 'frame');
  for (const y of [gy[0] - 2, gy[1]]) wallX(R1, P, 0, y, y + 2, 0, 13, (yy, z) => z >= 11 ? 'silverLight' : yy - y < 1 ? 'silverLight' : 'silverDark', 'frame'); // short gangway posts: the cut-away end never hides the room
}
function frameRect(u, v, u0, u1, v0, v1, b = 1) { return u < u0 + b || u >= u1 - b || v < v0 + b || v >= v1 - b; }

// ---------- passenger car ----------
export function paintCar({ car = 1 } = {}) {
  const S = SRC.rooms.car, P = { ox: S.canvas.ox, oy: S.canvas.oy }, L = S.length, Wd = S.width;
  const R0 = raster(S.canvas.w, S.canvas.h), R1 = raster(S.canvas.w, S.canvas.h);
  const th = S.thresholds, gy = S.gangway.y;
  slabAndFloor(R0, P, L, Wd, [
    { x: th.rear.x, y: th.rear.y, slab: true, shade: (x, y) => x > -3 ? 'sill' : tile(x, y) },
    { x: th.front.x, y: th.front.y, shade: tile },
  ]);
  // sills: boarding door, rear and front gangways
  floorQ(R0, P, S.doors.x[0], S.doors.x[1], 0, 4, 0, (x, y) => y < 1 ? 'sillDark' : 'sill');
  floorQ(R0, P, 0, 4, gy[0], gy[1], 0, () => 'sill'); floorQ(R0, P, L - 4, L, gy[0], gy[1], 0, () => 'sill');
  // far wall: bands, windows, boarding doors, route strip
  const [wz0, wz1] = S.windowZ;
  wallY(R0, P, 0, 0, L, 0, W, (x, z) => {
    for (const [a, b] of S.windows) if (within(x, a, b) && within(z, wz0, wz1)) return frameRect(x, z, a, b, wz0, wz1, 1.5) ? 'frame' : null;
    if (within(x, S.doors.x[0] - 1, S.doors.x[1] + 1) && z < S.doors.z[1] + 1) return within(x, S.doors.x[0], S.doors.x[1]) && z < S.doors.z[1] ? null : 'frameDark';
    if (within(x, S.routeStrip.x[0], S.routeStrip.x[1]) && within(z, S.routeStrip.z[0], S.routeStrip.z[1])) return null;
    return wallBands(z);
  });
  S.windows.forEach(([a, b], i) => wallY(R0, P, 0, a + 1.5, b - 1.5, wz0 + 1.5, wz1 - 1.5, () => 'glass', 'win' + i));
  wallY(R0, P, 0, S.doors.x[0], S.doors.x[1], S.doors.z[0], S.doors.z[1], () => 'door', 'doors');
  wallY(R0, P, 0, S.routeStrip.x[0], S.routeStrip.x[1], S.routeStrip.z[0], S.routeStrip.z[1], () => 'plate', 'route');
  // front end wall: bands, the teal gangway door, the car-number plate
  const pl = S.plate;
  wallX(R0, P, L, 0, Wd, 0, W, (y, z) => {
    if (within(y, gy[0] - 1, gy[1] + 1) && z < S.gangway.z[1] + 1) {
      if (!within(y, gy[0], gy[1]) || z >= S.gangway.z[1]) return 'frameDark';
      if (within(y, gy[0] + 5, gy[1] - 5) && within(z, 26, 38)) return frameRect(y, z, gy[0] + 5, gy[1] - 5, 26, 38) ? 'gangDark' : (y - z / 2 > gy[0] - 9 && y - z / 2 < gy[0] - 6 ? 'glassLight' : 'glass');
      return y < gy[0] + 1.5 ? 'gangLight' : y >= gy[1] - 1.5 ? 'gangDark' : 'gang';
    }
    if (within(y, pl.y[0], pl.y[1]) && within(z, pl.z[0], pl.z[1])) return frameRect(y, z, pl.y[0], pl.y[1], pl.z[0], pl.z[1]) ? 'silverDark' : 'plate';
    return wallBands(z) === 'wall' ? 'wallShade' : wallBands(z);
  });
  const dg = SRC.stamps.digits[String(car)] || SRC.stamps.digits['1'], [dX, dY] = proj(P, L, (pl.y[0] + pl.y[1]) / 2, (pl.z[0] + pl.z[1]) / 2); // the car number on its plate
  stamp(R0, Math.round(dX) - 3, Math.round(dY) - 5, dg.flatMap(r => { const d = [...r].map(c => c + c).join(''); return [d, d]; }), { x: 'plateText' });
  // far benches, then the overhead rails and straps
  for (const [a, b] of S.farBenches) farBench(R0, P, a, b);
  for (const [a, b] of S.rails) {
    wallY(R0, P, S.railY, a, b, S.railZ - 1, S.railZ + 1, (x, z) => z < S.railZ ? 'silverDark' : 'silver');
    for (const x of [a, b - 1.5]) cube(R0, P, x, x + 1.5, 0, S.railY, S.railZ - 1, S.railZ + 1, { side: 'silverDark', top: 'silver' });
    for (let x = a + 6; x < b - 4; x += S.strapStep) { const [X, Y] = proj(P, x, S.railY, S.railZ - 1); put(R0, X, Y, 'silverDark'); put(R0, X, Y + 1, 'strapShade'); stamp(R0, X - 2, Y + 2, SRC.stamps.strap, { x: 'strap' }); }
  }
  // layer 1: the near benches (their backs face the camera) and the rear frame
  rearFrame(R1, P, Wd, gy);
  for (const [a, b] of S.nearBenches) nearBench(R1, P, a, b, Wd);
  return { R0, R1, P, S };
}
function farBench(R, P, a, b) {
  const seg = (x, edge = false) => (((x - a) % 12) + 12) % 12 < 1 ? 'seatDark' : edge ? 'seatLight' : 'seat';
  cube(R, P, a, b, 0, 4, 10, 28, { side: 'seatDark', front: (x, z) => z >= 26 ? 'seatLight' : seg(x), top: 'seatLight' }, 'bench'); // backrest
  cube(R, P, a + 1, b - 1, 6, 14, 0, 6, { side: 'seatBaseDark', front: 'seatBase', top: 'seatBase' }, 'bench'); // base
  cube(R, P, a, b, 4, 16, 6, 12, { side: 'seatDark', front: (x, z) => z < 7 ? 'seatDark' : seg(x), top: (x, y) => y > 14.5 ? 'seatLight' : seg(x) }, 'bench'); // seat
  for (const x of [a, b - 2]) { cube(R, P, x, x + 2, 4, 16, 12, 18, { side: 'silverDark', front: 'silver', top: 'silverLight' }, 'bench'); cube(R, P, x, x + 2, 14, 16, 0, 12, { side: 'silverDark', front: 'silver' }, 'bench'); }
}
function nearBench(R, P, a, b, Wd) {
  cube(R, P, a + 1, b - 1, 58, 64, 0, 6, { side: 'seatBaseDark', front: 'seatBase', top: 'seatBase' }, 'bench');
  cube(R, P, a, b, 56, Wd - 6, 6, 12, { side: 'seatDark', top: (x, y) => y < 57 ? 'seatLight' : (((x - a) % 12) + 12) % 12 < 1 ? 'seatDark' : 'seat' }, 'bench');
  const div = x => { const k = (((x - a) % 24) + 24) % 24; return k < 1 && x > a + 2 && x < b - 2; };
  cube(R, P, a, b, Wd - 6, Wd, 0, 22, { side: (y, z) => z >= 16 ? 'seatDark' : 'seatBaseDark', front: (x, z) => z >= 16 ? (z >= 21 ? 'seatLight' : 'seat') : div(x) ? 'silverDark' : (z < 1 ? 'seatBaseDark' : 'seatBase'), top: 'seatLight' }, 'bench');
  for (const x of [a - 0.5, b - 1.5]) cube(R, P, x, x + 2, Wd - 6.5, Wd + 0.5, 0, 23, { side: 'silverDark', front: (xx, z) => xx - x < 1 ? 'silverLight' : 'silver', top: 'silverLight' }, 'bench');
}

// ---------- control cab ----------
export function paintCab() {
  const S = SRC.rooms.cab, P = { ox: S.canvas.ox, oy: S.canvas.oy }, L = S.length, Wd = S.width;
  const R0 = raster(S.canvas.w, S.canvas.h), R1 = raster(S.canvas.w, S.canvas.h);
  const th = S.thresholds, gy = [26, 46];
  slabAndFloor(R0, P, L, Wd, [{ x: th.rear.x, y: th.rear.y, slab: true, shade: (x, y) => x > -3 ? 'sill' : tile(x, y) }]);
  floorQ(R0, P, 0, 4, gy[0], gy[1], 0, () => 'sill');
  wallY(R0, P, 0, 0, L, 0, W, (x, z) => wallBands(z));
  // front wall with the windshield (chamfered top corners)
  const ws = S.windshield, inShield = (y, z, m = 0) => within(y, ws.y[0] + m, ws.y[1] - m) && within(z, ws.z[0] + m, ws.z[1] - m) && (ws.z[1] - m - z) + Math.min(y - ws.y[0] - m, ws.y[1] - m - y) > 8;
  wallX(R0, P, L, 0, Wd, 0, W, (y, z) => inShield(y, z, 2) ? null : inShield(y, z) ? 'frameDark' : (wallBands(z) === 'wall' ? 'wallShade' : wallBands(z)));
  wallX(R0, P, L, ws.y[0] + 2, ws.y[1] - 2, ws.z[0] + 2, ws.z[1] - 2, (y, z) => inShield(y, z, 2) ? 'tunnel' : null, 'shield');
  // the jack-in terminal (a standing cabinet against the left wall)
  const T = S.terminal, sc = T.screen;
  cube(R0, P, T.x[0], T.x[1], T.y[0], T.y[1], 0, T.z, { side: 'consoleDark', front: (x, z) => {
    if (within(x, sc.x[0] - 1, sc.x[1] + 1) && within(z, sc.z[0] - 1, sc.z[1] + 1)) return 'gaugeDark';
    if (within(z, 12, 18) && within(x, sc.x[0], sc.x[1])) return ((Math.floor(x) - sc.x[0]) % 3 === 2 || Math.floor(z) === 15) ? 'console' : 'consoleTrim';
    return z >= T.z - 2 ? 'consoleLight' : x < T.x[0] + 1 || x >= T.x[1] - 1 ? 'consoleLight' : 'console'; }, top: 'consoleLight' }, 'terminal');
  wallY(R0, P, T.y[1], sc.x[0], sc.x[1], sc.z[0], sc.z[1], () => 'screenDark', 'tscreen');
  cube(R0, P, T.x[0] + 2, T.x[1] - 2, T.y[1], T.y[1] + 3, 18, 20, { side: 'consoleDark', front: 'consoleLight', top: 'consoleTrim' }, 'terminal'); // keyboard shelf
  // the console under the windshield
  const K = S.console;
  cube(R0, P, K.x[0], K.x[1], K.y[0], K.y[1], 0, K.z, { side: (y, z) => z >= K.z - 2 ? 'consoleTrim' : z < 2 ? 'consoleDark' : (Math.floor(y) % 8 < 1 && z < 12 ? 'consoleDark' : 'console'), front: 'consoleDark', top: (x, y) => x < K.x[0] + 2 ? 'consoleTrim' : 'consoleLight' }, 'console');
  for (const G of S.gauges) cube(R0, P, 96, 100, G.y[0], G.y[1], K.z, K.z + 10, { side: (y, z) => frameRect(y, z, G.y[0], G.y[1], K.z, K.z + 10, 1) ? 'consoleTrim' : 'gaugeBack', front: 'consoleDark', top: 'consoleTrim' }, 'console');
  S.gauges.forEach((G, i) => wallX(R0, P, 96, G.y[0] + 1, G.y[1] - 1, K.z + 1, K.z + 9, () => 'gaugeBack', 'gauge' + i));
  cube(R0, P, 92, 99, 33, 39, K.z, K.z + 6, { side: 'silverDark', front: 'silver', top: 'silverLight' }, 'console'); // the beacon's housing
  for (const [y0, y1] of [[8, 14], [58, 64]]) cube(R0, P, 90, 94, y0, y1, K.z, K.z + 2, { side: 'consoleTrim', top: (x, y) => Math.floor(y) % 2 ? 'beaconOff' : 'consoleTrim' }, 'console'); // button rows
  rearFrame(R1, P, Wd, gy);
  return { R0, R1, P, S };
}

// ---------- moving parts ----------
// A tagged region of a painted room: its screen box and, per pixel, the surface coordinates (u, v) it was painted with.
export function region(R, name) {
  const t = TAGS.indexOf(name); if (t < 0) return null; const px = [];
  let a = 1e9, b = 1e9, c = -1, d = -1;
  for (let i = 0; i < R.tag.length; i++) if (R.tag[i] === t) { const X = i % R.w, Y = (i / R.w) | 0; px.push(i); a = Math.min(a, X); b = Math.min(b, Y); c = Math.max(c, X); d = Math.max(d, Y); }
  if (!px.length) return null;
  const w = c - a + 1, h = d - b + 1, pts = px.map(i => ({ k: ((((i / R.w) | 0) - b) * w + (i % R.w) - a), X: i % R.w, Y: (i / R.w) | 0, u: R.u[i], v: R.v[i] }));
  return { name, x: a, y: b, w, h, pts };
}
const mix = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k].map(Math.round);
// Paint a region's pixels with shade(pt) → colour key / [r,g,b] / null (transparent) into an RGBA buffer the region's size.
export function paintRegion(G, shade, out = new Uint8ClampedArray(G.w * G.h * 4)) {
  out.fill(0);
  for (const p of G.pts) { const c0 = shade(p); if (!c0) continue; const c = typeof c0 === 'string' ? PAL[c0] : c0; out[p.k * 4] = c[0]; out[p.k * 4 + 1] = c[1]; out[p.k * 4 + 2] = c[2]; out[p.k * 4 + 3] = 255; }
  return out;
}
// Shaders for the moving parts, from the train state T (src/story/train.mjs trainView):
//   T.phase (world units the scenery has slid), T.platform (null, or how far a station platform is along the window),
//   T.doors 0–1, T.alarm, T.blink, T.speed, T.lamp ('off' | 'amber' | 'green'), T.levers { lan, akira } 0–1,
//   T.pass (0–1 progress of the clearance: incoming light, bank, passing train, level), T.tilt (radians)
export const SHADERS = {
  window(T, wz) { // a side window: the tunnel sliding past (lamps on the wall, a conduit), or a lit platform
    return p => {
      const u = p.u + T.phase, v = p.v, top = wz[1], hi = (p.u - p.v * 0.5) % 24;
      if (T.platform != null && within(p.u + T.platform, 0, 260)) { // a station: wall, name band, floor edge
        if (v < wz[0] + 4) return 'platformEdge'; if (v < wz[0] + 7) return 'platform';
        if (within(v, top - 10, top - 6)) return (((Math.floor(u / 8) % 5) + 5) % 5 === 0) ? 'teal' : 'wall';
        return within(hi, 0, 2) ? 'glassLight' : 'platformWall';
      }
      if (T.pass > 0.4 && T.pass < 0.66) { const q = (u * 3 + T.phase * 9) % 20; return v > wz[0] + 6 && v < top - 6 ? (q < 8 ? 'tunnelLight' : 'consoleLight') : 'console'; } // the other train rushing by
      const mid = (wz[0] + top) / 2;
      if (within(v, mid, mid + 1.5) && ((u % 34) + 34) % 34 < 9) return 'tunnelLight'; // the tunnel's lamps, streaking past
      if (within(v, wz[0] + 5, wz[0] + 6)) return 'tunnelMid';
      if (within(hi, 0, 1.5)) return 'glassLight';
      return v > top - 5 ? 'tunnel' : 'glass';
    };
  },
  doors(T, S) { // two silver panels that slide apart; a platform behind them
    const [x0, x1] = S.doors.x, mid = (x0 + x1) / 2, half = (x1 - x0) / 2, open = T.doors * (half - 1);
    return p => { const x = p.u, z = p.v;
      const inL = x < mid - open, inR = x >= mid + open;
      if (!inL && !inR) return z < 6 ? 'platformEdge' : z > 40 ? 'platformWall' : 'platform';
      const px = inL ? x - (x0 - open) : x - (mid + open), w = half, edge = inL ? px > w - 1 : px < 1;
      if (edge) return 'doorDark';
      if (within(z, 24, 38) && within(px, 3, w - 3)) return frameRect(px, z, 3, w - 3, 24, 38) ? 'doorDark' : (within((px - z * 0.4 + 40) % 9, 0, 2) ? 'glassLight' : 'glass');
      return z < 1.5 ? 'doorDark' : px < 1.5 ? 'doorLight' : 'door'; };
  },
  route(T, S) { // the line map over the doors: five stops; the next one blinks; an alarm flashes the passed stop red
    const R = S.routeStrip, n = R.stops, span = (R.x[1] - R.x[0] - 6) / (n - 1), cols = ['signalGreen', 'leverDark', 'sill', 'consoleLight', 'gaugeDark'].map(k => PAL[k]);
    const custom = [[64, 200, 80], [240, 120, 40], [240, 200, 48], [200, 80, 220], [64, 96, 240]];
    return p => { const x = p.u - R.x[0], z = p.v - R.z[0];
      if (frameRect(x, z, 0, R.x[1] - R.x[0], 0, R.z[1] - R.z[0])) return 'silverDark';
      const k = Math.round((x - 3) / span), cx = 3 + k * span;
      if (k >= 0 && k < n && Math.abs(x - cx) < 1.8 && within(z, 2, 5)) {
        if (k === R.current && T.alarm) return T.blink ? 'screenAlert' : 'plate';
        if (k === R.current + (T.alarm ? 1 : 0) && !T.stopped) return T.blink ? 'strap' : custom[k];
        return custom[k];
      }
      return within(z, 3, 4) ? 'silverDark' : 'plate'; };
  },
  shield(T, G) { // the windshield: the tunnel ahead (rings, ceiling lamps, rails, sleepers), the other train's light, the bank, the signal
    const cx = G.cx ?? G.x + G.w / 2, cy = G.cy ?? G.y + G.h * 0.52, c = Math.cos(T.tilt || 0), s = Math.sin(T.tilt || 0), fr = v => ((v % 1) + 1) % 1;
    return p => {
      let dx = p.X + 0.5 - cx, dy = p.Y + 0.5 - cy; const rx = dx * c - dy * s, ry = dx * s + dy * c; dx = rx; dy = ry;
      const r = Math.max(Math.abs(dx) * 0.62, Math.abs(dy) * 1.1, 1.2), depth = 40 / r;
      const glow = T.pass > 0 && T.pass < 0.45 ? 1 + (T.pass / 0.45) * 10 : 0;
      if (glow && Math.hypot(dx + 2, dy - 1) < glow) return Math.hypot(dx + 2, dy - 1) < glow * 0.5 ? 'strap' : 'tunnelLight';
      if (T.pass >= 0.42 && T.pass < 0.66 && dx < -1 && dy > -13 && dy < 10) { const q = fr((dx * 0.09) + T.phase * 0.35); return dy < -7 || dy > 5 ? 'consoleDark' : q < 0.5 ? 'tunnelLight' : 'consoleLight'; } // the other train, rushing past on the left
      if (Math.abs(dx - 9) < 0.6 && dy > -3.4 && dy < 6) return 'frameDark'; // the signal's post
      if (Math.abs(dx - 9) < 1.6 && Math.abs(dy + 5) < 1.6) return T.lamp === 'green' ? 'signalGreen' : T.alarm ? (T.blink ? 'screenAlert' : 'tunnelMid') : 'leverDark'; // the signal
      if (r < 3.2) return 'navy';
      const ring = fr(depth * 0.7 + T.phase * 0.045) < 0.09;
      if (dy > 0 && Math.abs(dx) < dy * 0.75) { // the track bed
        if (Math.abs(Math.abs(dx) - dy * 0.42) < 0.75) return 'railLight';
        return fr(depth * 1.4 + T.phase * 0.09) < 0.3 ? 'rail' : 'tunnelMid';
      }
      if (dy < 0 && Math.abs(-dy - Math.abs(dx) * 0.55) < 1.1 && fr(depth * 0.5 + T.phase * 0.03) < 0.3) return 'tunnelLight'; // ceiling lamps on both upper corners
      return ring ? 'tunnelMid' : depth > 5 ? 'tunnel' : (depth > 2.6 ? 'tunnelMid' : 'glass');
    };
  },
  tscreen(T, S) { // the terminal's screen: a calm pattern; red and NO RESPONSE bars in the alarm; a link ring once linked
    const sc = S.terminal.screen;
    return p => { const x = p.u - sc.x[0], z = p.v - sc.z[0], w = sc.x[1] - sc.x[0], h = sc.z[1] - sc.z[0];
      if (frameRect(x, z, 0, w, 0, h)) return 'screen';
      if (T.alarm && !T.pilotFree) return within(z, h / 2 - 2, h / 2 + 2) && T.blink ? 'screenAlert' : (Math.floor(z) % 3 === 0 ? 'screenAlert' : 'screenDark');
      const d = Math.hypot(x - w / 2, (z - h / 2) * 1.3); return Math.abs(d - (2 + ((T.t >> 3) % 4))) < 0.8 ? 'screen' : (d < 1.6 ? 'screen' : 'screenDark'); };
  },
  gauge(T, S, i) { // a gauge screen: an arc and a needle for the speed (red past the limit)
    const G = S.gauges[i], K = S.console;
    return p => { const y = p.u - G.y[0] - 1, z = p.v - K.z - 1, w = G.y[1] - G.y[0] - 2, cxg = w / 2, d = Math.hypot(y - cxg, z - 1.5);
      const ang = Math.atan2(z - 1.5, y - cxg), need = Math.PI * (1 - Math.min(1, T.speed / 6));
      if (d < 8.5 && d > 7 && ang > 0) return ang < Math.PI * 0.25 ? 'screenAlert' : 'gauge';
      if (d < 7 && Math.abs(ang - need) < 0.18 && ang > -0.1) return T.speed > 4.5 ? 'screenAlert' : 'gauge';
      return 'gaugeBack'; };
  },
};
// The lever and beacon sprites (screen space): a lever's handle swings toward the operator as it's pulled (0–1).
export function leverSprite(pull) {
  const w = 12, h = 22, out = new Uint8ClampedArray(w * h * 4), set = (x, y, k) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const c = PAL[k], i = (y * w + x) * 4; out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = 255; };
  const bx = 7, by = 19, hx = Math.round(bx - 4 * pull), hy = Math.round(5 + 4 * pull);
  for (let x = bx - 2; x <= bx + 2; x++) { set(x, by, 'leverBase'); set(x, by + 1, 'consoleDark'); }
  const n = Math.max(Math.abs(hx - bx), Math.abs(hy - by)); for (let k = 0; k <= n; k++) { const x = Math.round(bx + (hx - bx) * k / n), y = Math.round(by + (hy - by) * k / n); set(x, y, 'silver'); set(x + 1, y, 'silverDark'); }
  for (const [dx, dy, kk] of [[-1, -2, 'lever'], [0, -2, 'lever'], [1, -2, 'lever'], [-2, -1, 'lever'], [-1, -1, 'beaconHot'], [0, -1, 'lever'], [1, -1, 'lever'], [2, -1, 'leverDark'], [-2, 0, 'lever'], [-1, 0, 'lever'], [0, 0, 'lever'], [1, 0, 'leverDark'], [2, 0, 'leverDark'], [-1, 1, 'leverDark'], [0, 1, 'leverDark'], [1, 1, 'leverDark']]) set(hx + dx, hy + dy, kk);
  return { w, h, rgba: out, ox: bx, oy: by };
}
export function beaconSprite(lamp, on) {
  const w = 10, h = 9, out = new Uint8ClampedArray(w * h * 4), set = (x, y, k) => { const c = PAL[k], i = (y * w + x) * 4; out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = 255; };
  const body = lamp === 'green' ? 'signalGreen' : on ? 'beaconOn' : 'beaconOff', hot = lamp === 'green' ? 'beaconHot' : on ? 'beaconHot' : 'beaconOff';
  ['..hhhh..', '.hoooo h', 'oooooooo', 'oooooooo', 'bbbbbbbb'].forEach((r, j) => [...r].forEach((ch, i) => { if (ch === 'h') set(i + 1, j + 3, hot); else if (ch === 'o') set(i + 1, j + 3, body); else if (ch === 'b') set(i + 1, j + 3, 'silverDark'); }));
  if (on || lamp === 'green') for (const [x, y] of [[0, 2], [9, 2], [2, 0], [7, 0], [4, 0]]) set(x, y, hot); // the flash rays
  return { w, h, rgba: out, ox: 5, oy: 8 };
}
export { SRC };
