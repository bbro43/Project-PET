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
// The rear gangway (J03): a low cut-away end wall, so the room stays visible, with a doorway that reads as one — teal jambs
// with a steel edge and cap, a teal trim along the cut-away, the yellow sill inside and a recessed, ribbed gangway plate
// outside. Layer 1 (in front of whoever stands just inside). A full-height frame was tried in the first build: its posts
// sliced Lan and the aisle from this camera, so the jambs stay low.
function rearFrame(R1, P, Wd, gy) {
  wallX(R1, P, 0, 0, 6, 0, W, (y, z) => wallBands(z) === 'wall' ? 'wallShade' : wallBands(z), 'frame');
  const cut = (y, z) => z >= 9 ? 'trim' : z >= 7 ? 'teal' : z < 1 ? 'skirt' : 'wallDark';
  wallX(R1, P, 0, 6, gy[0] - 3, 0, 10, cut, 'frame'); wallX(R1, P, 0, gy[1] + 3, Wd, 0, 10, cut, 'frame');
  for (const [y0, y1] of [[gy[0] - 3, gy[0]], [gy[1], gy[1] + 3]]) {
    wallX(R1, P, 0, y0, y1, 0, 16, (y, z) => z >= 14 ? 'silverLight' : (y - y0 < 0.9 || y1 - y < 0.9) ? 'steel' : z < 1 ? 'gangDark' : 'gang', 'frame');
    floorQ(R1, P, -1, 0, y0, y1, 16, () => 'silver', 'frame');
  }
}
function frameRect(u, v, u0, u1, v0, v1, b = 1) { return u < u0 + b || u >= u1 - b || v < v0 + b || v >= v1 - b; }
const edgeDist = (u, v, u0, u1, v0, v1) => Math.min(u - u0, u1 - u, v - v0, v1 - v);

// ---------- passenger car ----------
export function paintCar({ car = 1 } = {}) {
  const S = SRC.rooms.car, P = { ox: S.canvas.ox, oy: S.canvas.oy }, L = S.length, Wd = S.width;
  const R0 = raster(S.canvas.w, S.canvas.h), R1 = raster(S.canvas.w, S.canvas.h);
  const th = S.thresholds, gy = S.gangway.y;
  slabAndFloor(R0, P, L, Wd, [
    { x: th.rear.x, y: th.rear.y, slab: true, shade: (x, y) => x > -1 ? 'sill' : (((Math.floor(y) % 3) + 3) % 3 === 0 ? 'gangRib' : 'gangFloor') }, // the recessed gangway plate
    { x: th.front.x, y: th.front.y, shade: tile },
  ]);
  // floor shadows under the bench fronts (J01)
  for (const [a, b] of S.farBenches) floorQ(R0, P, a, b, 16, 18, 0, () => 'floorShadow');
  for (const [a, b] of S.nearBenches) floorQ(R0, P, a, b, 54, 56, 0, () => 'floorShadow');
  // sills: the boarding doors' tactile safety strip across the opening (J04), the gangways
  floorQ(R0, P, S.doors.x[0] - 2, S.doors.x[1] + 2, 0, 6, 0, (x, y) => y < 1 || y >= 5.2 ? 'sillDark' : ((Math.floor(x) + Math.floor(y)) % 3 === 0 ? 'sillDark' : 'sill'));
  floorQ(R0, P, 0, 4, gy[0], gy[1], 0, () => 'sill'); floorQ(R0, P, L - 4, L, gy[0], gy[1], 0, () => 'sill');
  // far wall: bands, window rims and insets (J02), the boarding doors' steel border (J04), the route strip
  const [wz0, wz1] = S.windowZ, D = S.doors;
  wallY(R0, P, 0, 0, L, 0, W, (x, z) => {
    for (const [a, b] of S.windows) if (within(x, a, b) && within(z, wz0, wz1)) { const e = edgeDist(x, z, a, b, wz0, wz1); return e < 0.8 ? 'frameDark' : e < 1.8 ? 'silverLight' : e < 2.6 ? 'frame' : e < 3.4 ? 'glassInset' : null; }
    if (within(x, D.x[0] - 2.5, D.x[1] + 2.5) && z < D.z[1] + 2.5) {
      if (within(x, D.x[0], D.x[1]) && z < D.z[1]) return null;
      const e = Math.min(x - (D.x[0] - 2.5), D.x[1] + 2.5 - x, D.z[1] + 2.5 - z); return e < 0.8 ? 'frameDark' : e < 1.6 ? 'silverLight' : 'steel';
    }
    if (within(x, S.routeStrip.x[0], S.routeStrip.x[1]) && within(z, S.routeStrip.z[0], S.routeStrip.z[1])) return null;
    return wallBands(z);
  });
  S.windows.forEach(([a, b], i) => wallY(R0, P, 0, a + 3.4, b - 3.4, wz0 + 3.4, wz1 - 3.4, () => 'glass', 'win' + i));
  wallY(R0, P, 0, D.x[0], D.x[1], D.z[0], D.z[1], () => 'door', 'doors');
  wallY(R0, P, 0, S.routeStrip.x[0], S.routeStrip.x[1], S.routeStrip.z[0], S.routeStrip.z[1], () => 'plate', 'route');
  // front end wall: bands, the teal gangway door, the car-number plate, an intercom panel (J03)
  const pl = S.plate, ic = S.intercom;
  wallX(R0, P, L, 0, Wd, 0, W, (y, z) => {
    if (within(y, gy[0] - 1.5, gy[1] + 1.5) && z < S.gangway.z[1] + 1.5) {
      if (!within(y, gy[0], gy[1]) || z >= S.gangway.z[1]) return y < gy[0] - 0.7 || z >= S.gangway.z[1] + 0.7 ? 'silverLight' : 'steel';
      if (within(y, gy[0] + 5, gy[1] - 5) && within(z, 26, 38)) { const e = edgeDist(y, z, gy[0] + 5, gy[1] - 5, 26, 38); return e < 1 ? 'seal' : (y - z / 2 > gy[0] - 9 && y - z / 2 < gy[0] - 6 ? 'glassLight' : 'glass'); }
      if (within(z, 18, 20)) return 'trim';
      return y < gy[0] + 1.5 ? 'gangLight' : y >= gy[1] - 1.5 ? 'gangDark' : 'gang';
    }
    if (within(y, pl.y[0], pl.y[1]) && within(z, pl.z[0], pl.z[1])) { const e = edgeDist(y, z, pl.y[0], pl.y[1], pl.z[0], pl.z[1]); return e < 0.9 ? 'silverLight' : e < 1.8 ? 'steel' : 'plate'; }
    if (within(y, ic.y[0], ic.y[1]) && within(z, ic.z[0], ic.z[1])) { const e = edgeDist(y, z, ic.y[0], ic.y[1], ic.z[0], ic.z[1]), yy = y - ic.y[0], zz = z - ic.z[0];
      if (e < 0.9) return 'steel'; if (within(zz, 2, 4) && within(yy, 3, 5)) return 'lever'; if (zz >= 6 && Math.floor(yy) % 2 === 1 && Math.floor(zz) % 2 === 0) return 'frameDark'; return 'intercom'; }
    return wallBands(z) === 'wall' ? 'wallShade' : wallBands(z);
  });
  const dg = SRC.stamps.digits[String(car)] || SRC.stamps.digits['1'], [dX, dY] = proj(P, L, (pl.y[0] + pl.y[1]) / 2, (pl.z[0] + pl.z[1]) / 2); // the car number on its plate
  stamp(R0, Math.round(dX) - 3, Math.round(dY) - 5, dg.flatMap(r => { const d = [...r].map(c => c + c).join(''); return [d, d]; }), { x: 'plateText' });
  // far benches, then the overhead rails, attachment points, straps and grips (J02)
  for (const [a, b] of S.farBenches) farBench(R0, P, a, b);
  for (const [a, b] of S.rails) {
    wallY(R0, P, S.railY, a, b, S.railZ - 1, S.railZ + 1, (x, z) => z < S.railZ ? 'silverDark' : 'silverLight');
    for (const x of [a, b - 1.5]) cube(R0, P, x, x + 1.5, 0, S.railY, S.railZ - 1, S.railZ + 1, { side: 'silverDark', top: 'silver' });
    for (let x = a + 6; x < b - 4; x += S.strapStep) { const [X, Y] = proj(P, x, S.railY, S.railZ - 1);
      stamp(R0, X - 1, Y - 2, ['ddd', 'dld'], { d: 'silverDark', l: 'silverLight' }); // the clamp on the rail
      for (let k = 0; k < 4; k++) { put(R0, X, Y + k, k % 2 ? 'strapShade' : 'strap'); put(R0, X + 1, Y + k, 'silverDark'); } // the strap
      stamp(R0, X - 3, Y + 4, SRC.stamps.grip, { d: 'silverDark', x: 'strap' }); }
  }
  // layer 1: the near benches (their backs face the camera) and the rear gangway
  rearFrame(R1, P, Wd, gy);
  for (const [a, b] of S.nearBenches) nearBench(R1, P, a, b, Wd);
  return { R0, R1, P, S };
}
// J01: each bench reads as cushion + back: a light top lip on the back, a dark join where back meets cushion, a light
// front edge on the cushion, segment seams, and a narrow floor shadow (painted with the floor).
function farBench(R, P, a, b) {
  const seam = x => (((x - a) % 12) + 12) % 12 < 1;
  cube(R, P, a, b, 0, 4, 10, 28, { side: 'seatDark', front: (x, z) => z >= 26.5 ? 'seatLip' : z >= 25.5 ? 'seatLight' : z < 12 ? 'seatJoin' : seam(x) ? 'seatDark' : 'seat', top: 'seatLip' }, 'bench'); // backrest
  cube(R, P, a + 1, b - 1, 6, 14, 0, 6, { side: 'seatBaseDark', front: 'seatBase', top: 'seatBase' }, 'bench'); // base
  cube(R, P, a, b, 4, 16, 6, 12, { side: 'seatDark', front: (x, z) => z < 7 ? 'seatJoin' : z >= 11 ? 'seatLip' : seam(x) ? 'seatDark' : 'seat', top: (x, y) => y > 14.8 ? 'seatLip' : y < 5.6 ? 'seatJoin' : seam(x) ? 'seatDark' : 'seat' }, 'bench'); // cushion
  for (const x of [a, b - 2]) { cube(R, P, x, x + 2, 4, 16, 12, 18, { side: 'silverDark', front: 'silver', top: 'silverLight' }, 'bench'); cube(R, P, x, x + 2, 14, 16, 0, 12, { side: 'silverDark', front: 'silver' }, 'bench'); }
}
function nearBench(R, P, a, b, Wd) {
  const seam = x => (((x - a) % 12) + 12) % 12 < 1;
  cube(R, P, a + 1, b - 1, 58, 64, 0, 6, { side: 'seatBaseDark', front: 'seatBase', top: 'seatBase' }, 'bench');
  cube(R, P, a, b, 56, Wd - 6, 6, 12, { side: 'seatDark', top: (x, y) => y < 57.2 ? 'seatLip' : y > Wd - 7.2 ? 'seatJoin' : seam(x) ? 'seatDark' : 'seat' }, 'bench');
  const div = x => { const k = (((x - a) % 24) + 24) % 24; return k < 1 && x > a + 2 && x < b - 2; };
  cube(R, P, a, b, Wd - 6, Wd, 0, 22, { side: (y, z) => z >= 16 ? 'seatDark' : 'seatBaseDark',
    front: (x, z) => z >= 21 ? 'seatLip' : z >= 16 ? (z < 17 ? 'seatJoin' : 'seat') : z >= 15 ? 'silverLight' : div(x) ? 'silverDark' : (z < 1 ? 'seatBaseDark' : 'seatBase'), top: 'seatLip' }, 'bench');
  for (const x of [a - 0.5, b - 1.5]) cube(R, P, x, x + 2, Wd - 6.5, Wd + 0.5, 0, 23, { side: 'silverDark', front: (xx, z) => xx - x < 1 ? 'silverLight' : 'silver', top: 'silverLight' }, 'bench');
}

// ---------- control cab ----------
export function paintCab() {
  const S = SRC.rooms.cab, P = { ox: S.canvas.ox, oy: S.canvas.oy }, L = S.length, Wd = S.width;
  const R0 = raster(S.canvas.w, S.canvas.h), R1 = raster(S.canvas.w, S.canvas.h);
  const th = S.thresholds, gy = [26, 46];
  slabAndFloor(R0, P, L, Wd, [{ x: th.rear.x, y: th.rear.y, slab: true, shade: (x, y) => x > -1 ? 'sill' : (((Math.floor(y) % 3) + 3) % 3 === 0 ? 'gangRib' : 'gangFloor') }]);
  floorQ(R0, P, 0, 4, gy[0], gy[1], 0, () => 'sill');
  floorQ(R0, P, S.console.x[0] - 2, S.console.x[0], S.console.y[0], S.console.y[1], 0, () => 'floorShadow');
  wallY(R0, P, 0, 0, L, 0, W, (x, z) => wallBands(z));
  // front wall with the windshield (J05: 64 × 34 units, chamfered top corners, a steel rim)
  const ws = S.windshield, inShield = (y, z, m = 0) => within(y, ws.y[0] + m, ws.y[1] - m) && within(z, ws.z[0] + m, ws.z[1] - m) && (ws.z[1] - m - z) + Math.min(y - ws.y[0] - m, ws.y[1] - m - y) > 8;
  wallX(R0, P, L, 0, Wd, 0, W, (y, z) => inShield(y, z, 2.6) ? null : inShield(y, z, 1.6) ? 'glassInset' : inShield(y, z, 0.8) ? 'silverLight' : inShield(y, z) ? 'frameDark' : (wallBands(z) === 'wall' ? 'wallShade' : wallBands(z)));
  wallX(R0, P, L, ws.y[0], ws.y[1], ws.z[0], ws.z[1], (y, z) => inShield(y, z, 2.6) ? 'tunnel' : null, 'shield');
  // J07: the jack-in terminal — a shallow display and jack socket on the left wall
  const T = S.terminal, sc = T.screen, so = T.socket;
  cube(R0, P, T.x[0], T.x[1], T.y[0], T.y[1], T.z[0], T.z[1], { side: 'consoleDark', front: (x, z) => { const e = edgeDist(x, z, T.x[0], T.x[1], T.z[0], T.z[1]); return e < 0.9 ? 'silverLight' : e < 1.8 ? 'steel' : within(x, sc.x[0] - 0.8, sc.x[1] + 0.8) && within(z, sc.z[0] - 0.8, sc.z[1] + 0.8) ? 'gaugeDark' : 'panel'; }, top: 'silverLight' }, 'terminal');
  wallY(R0, P, T.y[1], sc.x[0], sc.x[1], sc.z[0], sc.z[1], () => 'screenDark', 'tscreen');
  cube(R0, P, so.x[0], so.x[1], 0, 2, so.z[0], so.z[1], { side: 'consoleDark', front: (x, z) => { const cx = (so.x[0] + so.x[1]) / 2, cz = (so.z[0] + so.z[1]) / 2, r = Math.hypot(x - cx, (z - cz) * 1.1); return r < 1.3 ? 'seal' : r < 2.4 ? 'screen' : edgeDist(x, z, so.x[0], so.x[1], so.z[0], so.z[1]) < 0.9 ? 'silverLight' : 'steel'; }, top: 'silverLight' }, 'terminal');
  // J06: the console — a lower cabinet broken into panels, a light top lip, every control on its front edge (nothing covers the glass)
  const K = S.console, seamY = y => { const k = ((y - K.y[0]) % 16 + 16) % 16; return k < 0.9; };
  cube(R0, P, K.x[0], K.x[1], K.y[0], K.y[1], 0, K.z,
    { side: (y, z) => z >= K.z - 1 ? 'consoleTrim' : z >= K.z - 2 ? 'panelHi' : z < 1.5 ? 'consoleDark' : seamY(y) ? 'panelEdge' : (within(z, 4, 9) && Math.floor(y) % 3 === 0 && !within(y, 33, 45)) ? 'panelEdge' : within(z, 3, 14) && edgeDist(y, z, Math.floor((y - K.y[0]) / 16) * 16 + K.y[0] + 2, Math.floor((y - K.y[0]) / 16) * 16 + K.y[0] + 14, 3, 14) < 0.8 ? 'panelHi' : 'panel',
      front: (x, z) => z >= K.z - 1 ? 'consoleTrim' : z < 1.5 ? 'consoleDark' : 'panelEdge', top: (x, y) => x < K.x[0] + 1.4 ? 'consoleTrim' : x < K.x[0] + 2.2 ? 'panelHi' : seamY(y) ? 'panelEdge' : 'consoleLight' }, 'console');
  // each operator's buttons (three lit keys) on the top, behind his lever
  for (const B of S.buttons) { const cols = ['signalGreen', 'beaconOn', 'lever']; for (let k = 0; k < 3; k++) { const y0 = B.y[0] + k * 2.8; cube(R0, P, 89, 92, y0, y0 + 2, K.z, K.z + 1, { side: 'consoleDark', top: cols[k] }, 'console'); } }
  // upright gauges beside each lever and the clearance display between them (screens facing the operators)
  for (const [i, G] of S.gauges.entries()) { cube(R0, P, 84.6, 87, G.y[0], G.y[1], K.z, K.z + 9, { side: 'panelEdge', front: 'consoleDark', top: 'consoleTrim' }, 'console'); wallX(R0, P, 84.6, G.y[0] + 0.8, G.y[1] - 0.8, K.z + 0.8, K.z + 8.2, () => 'gaugeBack', 'gauge' + i); }
  const Dp = S.display; wallX(R0, P, 83.9, Dp.y[0], Dp.y[1], Dp.z[0], Dp.z[1], (y, z) => edgeDist(y, z, Dp.y[0], Dp.y[1], Dp.z[0], Dp.z[1]) < 0.9 ? 'silverLight' : 'steel', 'console');
  wallX(R0, P, 83.8, Dp.y[0] + 1.6, Dp.y[1] - 1.6, Dp.z[0] + 1.6, Dp.z[1] - 1.6, () => 'diagram', 'diagram');
  cube(R0, P, 84.8, 87, S.beacon.y - 2, S.beacon.y + 2, K.z, K.z + 4, { side: 'silverDark', front: 'silver', top: 'silverLight' }, 'console'); // the beacon's mount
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
  window(T, wz) { // a side window: the tunnel sliding past, a lit platform, or the other train rushing by (head, lit windows, tail)
    return p => {
      const u = p.u + T.phase, v = p.v, top = wz[1], hi = (p.u - p.v * 0.5) % 24, mid = (wz[0] + top) / 2;
      if (T.platform != null && within(p.u + T.platform, 0, 260)) { // a station: wall, name band, floor edge
        if (v < wz[0] + 4) return 'platformEdge'; if (v < wz[0] + 7) return 'platform';
        if (within(v, top - 10, top - 6)) return (((Math.floor(u / 8) % 5) + 5) % 5 === 0) ? 'teal' : 'wall';
        return within(hi, 0, 2) ? 'glassLight' : 'platformWall';
      }
      if (T.carPass != null) { // the other train: its head enters at the front and its tail clears at the rear
        const head = 240 - T.carPass * 500, k = p.u - head;
        if (k >= -2 && k < 200) { if (v < wz[0] + 3 || v > top - 3) return 'otherTrain';
          if (k < 2) return within(v, mid - 4, mid - 1) ? 'headlight' : 'otherTrain';
          if (k > 196) return within(v, mid - 4, mid - 1) ? 'tail' : 'otherTrain';
          return within(v, mid - 1, mid + 5) && ((Math.floor(k) % 12) + 12) % 12 < 8 ? 'otherWin' : 'otherTrain'; }
      }
      if (within(v, mid, mid + 1.5) && ((u % 34) + 34) % 34 < 9) return 'tunnelLight'; // the tunnel's lamps, streaking past
      if (within(v, wz[0] + 5, wz[0] + 6)) return 'tunnelMid';
      if (within(hi, 0, 1.2)) return 'glassLight';
      return v > top - 5 ? 'tunnel' : 'glass';
    };
  },
  doors(T, S) { // J04: two steel-edged panels with sealed windows and a dark centre seam; fully open at a station (into their pockets)
    const [x0, x1] = S.doors.x, mid = (x0 + x1) / 2, half = (x1 - x0) / 2, open = T.doors * half;
    return p => { const x = p.u, z = p.v;
      const inL = x < mid - open, inR = x >= mid + open;
      if (!inL && !inR) return z < 6 ? 'platformEdge' : z > 40 ? 'platformWall' : 'platform';
      const px = inL ? x - (x0 - open) : x - (mid + open), w = half;
      if (inL ? px > w - 0.9 : px < 0.9) return 'seal'; // the seam (rubber edges meeting)
      if (inL ? px > w - 1.8 : px < 1.8) return 'doorDark';
      if (within(z, 24, 38) && within(px, 3, w - 3)) { const e = edgeDist(px, z, 3, w - 3, 24, 38); return e < 0.9 ? 'seal' : e < 1.6 ? 'doorDark' : (within((px - z * 0.4 + 40) % 9, 0, 1.6) ? 'glassLight' : 'glass'); }
      if (z < 1.5) return 'doorDark'; if (within(z, 10, 11)) return 'doorDark';
      return (inL ? px < 1.2 : px > w - 1.2) ? 'doorLight' : 'door'; };
  },
  route(T, S) { // the line map over the doors: five stops; the next one blinks; an alarm flashes the passed stop red
    const R = S.routeStrip, n = R.stops, span = (R.x[1] - R.x[0] - 6) / (n - 1);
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
  // J05 / J09: the windshield in perspective from a vanishing point — two rails and ties on the track bed, ring joints and
  // lamps on the walls, all spaced in world units so they grow larger and farther apart toward the cab and slide at the
  // car windows' speed (T.phase). The bank rotates and shifts the whole view (rails, horizon, lamps) inside the glass;
  // the oncoming train's headlights grow at the vanishing point, its front sweeps past low on the left, then the track is clear.
  shield(T, G) {
    const c = Math.cos(T.tilt || 0), s = Math.sin(T.tilt || 0), fr = v => ((v % 1) + 1) % 1, ph = T.phase || 0;
    const cx = (G.cx ?? G.x + G.w / 2) + (T.shiftX || 0), cy = (G.cy ?? G.y + G.h * 0.6) + (T.shiftY || 0);
    const ap = T.approach || 0, on = T.oncoming;
    return p => {
      const sx = p.X + 0.5 - cx, sy = p.Y + 0.5 - cy;
      // the oncoming train's front (screen space, on the track we have left): it grows from the vanishing point and
      // sweeps out past the lower left of the glass — a cab face, a lit windshield band, a stripe and two big headlights
      if (on != null) { const k = on < 0.75 ? on / 0.75 * 0.55 : 0.55 + (on - 0.75) / 0.25 * 0.45, sz = 3 + k * k * 26, fx = -k * k * 22, fy = k * 5;
        const face = (qx, qy) => { const ex = Math.abs(qx - fx) / sz, ey = (qy - fy) / sz; return ex < 1 && Math.abs(ey) < 0.8 ? [ex, ey] : null; };
        const F0 = face(sx, sy);
        if (F0) { const [ex, ey] = F0;
          if (ex > 0.93 || ey < -0.72) return 'consoleDark';
          if (ey > 0.25 && ey < 0.58 && ex > 0.45 && ex < 0.85) return 'headlight';
          if (ey > 0.08 && ey < 0.16) return 'lever';
          if (ey < -0.2 && ey > -0.6 && ex < 0.8) return ex < 0.06 ? 'consoleDark' : 'otherWin';
          return 'otherTrain'; }
        const t = (sx * fx + sy * fy) / (fx * fx + fy * fy || 1); // its side, running back toward the vanishing point
        if (t > 0.08 && t < 1) { const B = face(sx / t, sy / t); if (B) { const [, ey] = B; return ey < -0.2 && ey > -0.6 ? (fr(1 / t * 0.6 + ph * 0.05) < 0.55 ? 'otherWin' : 'otherTrain') : ey > 0.55 ? 'consoleDark' : 'otherTrain'; } } }
      let dx = sx * c + sy * s, dy = -sx * s + sy * c;
      if (ap > 0 && on == null) { const sep = 1 + ap * 4, r = 0.45 + ap * 1.2, q = Math.hypot(Math.abs(dx) - sep, dy - 0.5); if (q < r) return 'headlight'; if (q < r + 0.8) return 'tunnelLight'; }
      if (Math.abs(dx - 11) < 1.6 && Math.abs(dy + 4) < 1.6) return T.lamp === 'green' ? 'signalGreen' : T.alarm ? (T.blink ? 'screenAlert' : 'leverDark') : 'leverDark'; // the signal
      if (Math.abs(dx - 11) < 0.6 && dy > -2.4 && dy < 7) return 'frameDark';
      const ax = Math.abs(dx);
      if (Math.max(ax * 0.5, Math.abs(dy)) < 1.6) return 'navy'; // far darkness
      if (dy > 0 && ax < dy * 1.6) { // the track bed: two rails and the ties between, in perspective
        const d = 90 / dy; if (Math.abs(ax - dy * 0.5) < 0.55 + dy * 0.03) return 'railLight';
        if (ax < dy * 0.66) return fr((d + ph) / 10) < 0.22 ? 'tie' : 'railBed';
        return 'tunnel';
      }
      const wall = dy > 0 ? false : ax * 0.6 > -dy; // side walls vs ceiling
      const d = wall ? 54 / ax : 60 / -dy;
      if (fr((d + ph) / 16) < 0.07) return 'ring'; // segment joints
      if (wall && d > 7 && Math.abs(-dy - ax * 0.35) < Math.min(1.1, 0.4 + 7 / d) && fr((d + ph) / 26) < 0.22) return 'tunnelLight'; // wall lamps: larger and farther apart nearer the cab
      if (!wall && d > 7 && ax < Math.min(1.2, 0.4 + 5 / d) && fr((d + ph) / 26 + 0.5) < 0.2) return 'tunnelLight'; // ceiling lamps down the middle
      return d > 22 ? 'tunnel' : wall ? 'tunnelMid' : 'ceiling';
    };
  },
  tscreen(T, S) { // the terminal's screen: a calm pattern; red bars in the alarm; once the pilot is back, a steady ring
    const sc = S.terminal.screen;
    return p => { const x = p.u - sc.x[0], z = p.v - sc.z[0], w = sc.x[1] - sc.x[0], h = sc.z[1] - sc.z[0];
      if (frameRect(x, z, 0, w, 0, h)) return 'screen';
      if (T.alarm && !T.pilotFree) return within(z, h / 2 - 2, h / 2 + 2) && T.blink ? 'screenAlert' : (Math.floor(z) % 3 === 0 ? 'screenAlert' : 'screenDark');
      const d = Math.hypot(x - w / 2, (z - h / 2) * 1.3); return Math.abs(d - (2 + ((T.t >> 3) % 4))) < 0.8 ? 'screen' : (d < 1.6 ? 'screen' : 'screenDark'); };
  },
  gauge(T, S, i) { // each operator's gauge: an arc and a needle for the speed (Akira amber, Lan cyan), red past the limit
    const G = S.gauges[i], K = S.console, col = G.who === 'akira' ? 'beaconOn' : 'gauge';
    return p => { const y = p.u - G.y[0] - 0.8, z = p.v - K.z - 0.8, w = G.y[1] - G.y[0] - 1.6, cxg = w / 2, d = Math.hypot(y - cxg, z - 1);
      const ang = Math.atan2(z - 1, y - cxg), need = Math.PI * (1 - Math.min(1, T.speed / 6));
      if (d < 4.2 && d > 3.1 && ang > 0) return ang < Math.PI * 0.25 ? 'screenAlert' : col;
      if (d < 3.1 && Math.abs(ang - need) < 0.3 && ang > -0.1) return T.speed > 4.5 ? 'screenAlert' : 'strap';
      if (z < 0.6 && Math.abs(y - cxg) < 0.7) return 'strap';
      return 'gaugeBack'; };
  },
  diagram(T, S) { // J09: the in-world clearance display — the tunnel's cross-section, our train (cyan) and the other train (red):
    // same track while it approaches; ours climbs the wall as we bank; theirs passes underneath; ours settles back down
    const D = S.display, w = D.y[1] - D.y[0] - 3.2, h = D.z[1] - D.z[0] - 3.2, cxd = w / 2, czd = h / 2 - 0.2;
    return p => { const y = p.u - D.y[0] - 1.6, z = p.v - D.z[0] - 1.6, r = Math.hypot(y - cxd, (z - czd) * 1.15);
      if (Math.abs(r - 4.2) < 0.6) return 'gauge';
      const bank = Math.min(1, (T.tilt || 0) / 0.3), ang = -Math.PI / 2 + bank * 1.3, ox = cxd + Math.cos(ang) * 2.6, oz = czd + Math.sin(ang) * 2.6 / 1.15;
      const theirs = T.oncoming != null || (T.approach > 0 && T.pass < 0.5) || (T.pilotFree && T.pass === 0);
      if (theirs && (T.oncoming != null || T.blink) && Math.abs(y - cxd) < 1.3 && Math.abs(z - (czd - 2.6 / 1.15)) < 1) return 'screenAlert';
      if (Math.abs(y - ox) < 1.2 && Math.abs(z - oz) < 1) return 'gauge';
      if (T.lamp === 'green' && Math.abs(y - (w - 1)) < 0.7 && Math.abs(z - (h - 1)) < 0.7) return 'signalGreen';
      return 'diagram'; };
  },
};
// The lever sprite (screen space): a dark base plate, a steel stem and a big red handle that swings toward the operator as
// it is pulled (0–1).
export function leverSprite(pull) {
  const w = 14, h = 20, out = new Uint8ClampedArray(w * h * 4), set = (x, y, k) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const c = PAL[k], i = (y * w + x) * 4; out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = 255; };
  const bx = 8, by = 17, hx = Math.round(bx - 5 * pull), hy = Math.round(5 + 3 * pull);
  for (let x = bx - 3; x <= bx + 3; x++) { set(x, by - 1, 'silverLight'); set(x, by, 'leverBase'); set(x, by + 1, 'consoleDark'); }
  const n = Math.max(Math.abs(hx - bx), Math.abs(hy - by)); for (let k = 0; k <= n; k++) { const x = Math.round(bx + (hx - bx) * k / n), y = Math.round(by - 1 + (hy - by + 1) * k / n); set(x, y, 'silverLight'); set(x + 1, y, 'silverDark'); }
  const ball = ['.ddd.', 'drhrd', 'drrrd', 'dRrRd', '.dRd.'];
  ball.forEach((r, j) => [...r].forEach((ch, i) => { const k = { d: 'leverDark', r: 'lever', h: 'beaconHot', R: 'leverDark' }[ch]; if (k) set(hx - 2 + i, hy - 3 + j, k); }));
  return { w, h, rgba: out, ox: bx, oy: by };
}
// The one amber warning beacon, on a short mast above the clearance display: dim, flashing (with rays) or signal green.
export function beaconSprite(lamp, on) {
  const w = 14, h = 14, out = new Uint8ClampedArray(w * h * 4), set = (x, y, k) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const c = PAL[k], i = (y * w + x) * 4; out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = 255; };
  const body = lamp === 'green' ? 'signalGreen' : on ? 'beaconOn' : 'beaconOff', hot = lamp === 'green' || on ? 'beaconHot' : 'beaconOff';
  ['...dddd...', '..dhhood..', '.dhoooood.', '.doooooood', '.doooooood', 'ssssssssss', '....mm....', '....mm....'].forEach((r, j) => [...r].forEach((ch, i) => { const k = { d: 'frameDark', h: hot, o: body, s: 'silverLight', m: 'silverDark' }[ch]; if (k) set(i + 2, j + 4, k); }));
  if (on || lamp === 'green') for (const [x, y] of [[0, 5], [13, 5], [1, 1], [12, 1], [6, 0], [7, 0], [0, 8], [13, 8]]) set(x, y, hot);
  return { w, h, rgba: out, ox: 7, oy: 13 };
}
export { SRC };
