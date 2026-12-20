// Phase 4J: writes the subway rooms' reviewed images from their editable source (data/story/train/train.src.mjs) through
// the same painter the app runs (src/story/trainart.mjs), plus a debug view of the walkable floor, thresholds, spawns,
// marks and inspection spots (data/story/dev/train.mjs), and a JSON of the collision and interaction data.
//   node tools/build_train.mjs [outDir = data/story/train/built]
// Deterministic: the same source gives byte-identical PNGs (tests/story-train.test.mjs checks the hashes it records).
import { writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { deflateSync, crc32 } from 'node:zlib';
import { paintCar, paintCab, raster, region, paintRegion, SHADERS, PAL } from '../src/story/trainart.mjs';
import { roomData, trainView, MODES } from '../src/story/train.mjs';
import DEV from '../data/story/dev/train.mjs';

export function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const chunk = (t, d) => { const L = Buffer.alloc(4); L.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), C = Buffer.alloc(4); C.writeUInt32BE(crc32(td) >>> 0); return Buffer.concat([L, td, C]); };
  const hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
// Compose: navy surround, layer 0, the moving parts in a given state, layer 1.
export function compose(room, view, opts = {}) {
  const P = room.R0, out = new Uint8ClampedArray(P.w * P.h * 4), bg = PAL.navy;
  for (let i = 0; i < P.w * P.h; i++) { out.set(bg, i * 4); out[i * 4 + 3] = 255; }
  const over = (src, w, h, X, Y) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (y * w + x) * 4; if (!src[s + 3]) continue; const d = ((Y + y) * P.w + X + x) * 4; if (X + x < 0 || Y + y < 0 || X + x >= P.w || Y + y >= P.h) continue; out[d] = src[s]; out[d + 1] = src[s + 1]; out[d + 2] = src[s + 2]; out[d + 3] = 255; } };
  over(room.R0.rgba, P.w, P.h, 0, 0);
  if (view) for (const A of room.anims) { const a = A.paint(view); if (a) over(a.rgba, a.w, a.h, a.x, a.y); }
  if (!opts.noLayer1) over(room.R1.rgba, P.w, P.h, 0, 0);
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const OUT = process.argv[2] || 'data/story/train/built'; mkdirSync(OUT, { recursive: true });
  const rooms = { car1: roomData('car', { car: 1 }), car2: roomData('car', { car: 2 }), cab: roomData('cab') };
  const log = {};
  for (const [k, R] of Object.entries(rooms)) {
    const W = R.R0.w, H = R.R0.h;
    writeFileSync(`${OUT}/${k}_layer0.png`, png(W, H, R.R0.rgba)); writeFileSync(`${OUT}/${k}_layer1.png`, png(W, H, R.R1.rgba));
    for (const m of MODES) writeFileSync(`${OUT}/${k}_${m}.png`, png(W, H, compose(R, trainView({ mode: m, phase: 37, t: 40 }))));
    // debug: walkable floor (green), blocked floor (red), exit thresholds (cyan; the side doors' only open at a station), actor placements (yellow), spawns (white), inspection spots (magenta)
    const D = compose(R, trainView({ mode: 'moving', phase: 37, t: 40 })), dot = (X, Y, c, a = 0.6) => { if (X < 0 || Y < 0 || X >= W || Y >= H) return; const i = (Y * W + X) * 4; for (let j = 0; j < 3; j++) D[i + j] = Math.round(D[i + j] * (1 - a) + c[j] * a); };
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) { // every floor pixel, projected back onto z = 0
      const sx = X + 0.5 - R.P.ox, sy = Y + 0.5 - R.P.oy, x = (sx - 2 * sy) / 2, y = (sx + 2 * sy) / 2;
      if (x < -8 || y < -8 || x > R.S.length + 8 || y > R.S.width) continue;
      const tr = R.triggerAt(x, y, 0, { boarding: true });
      if (tr) dot(X, Y, [0, 230, 255], 0.55); else if (R.walkable(x, y)) dot(X, Y, [40, 255, 60], 0.3); else if (x >= 0 && y >= 0 && x < R.S.length && y < R.S.width) dot(X, Y, [255, 40, 40], 0.3);
    }
    const sp = DEV.areas[{ car1: 'dev.train.car1', car2: 'dev.train.car2', cab: 'dev.train.cab' }[k]];
    const mark = (x, y, c, r = 2) => { const X = Math.round(x + y + R.P.ox), Y = Math.round((y - x) / 2 + R.P.oy); for (let a = -r; a <= r; a++) { dot(X + a, Y, c, 1); dot(X, Y + a, c, 1); } };
    for (const s of Object.values(sp.spawns)) mark(s.x, s.y, [255, 255, 255], 3);
    for (const P of sp.spots || []) for (let a = 0; a < 64; a++) { const x = P.x + Math.cos(a / 64 * 2 * Math.PI) * (P.r || 12), y = P.y + Math.sin(a / 64 * 2 * Math.PI) * (P.r || 12); dot(Math.round(x + y + R.P.ox), Math.round((y - x) / 2 + R.P.oy), [255, 60, 255], 1); }
    for (const A of sp.actors || []) mark(A.at.x, A.at.y, [255, 230, 40], 2);
    writeFileSync(`${OUT}/${k}_debug.png`, png(W, H, D));
    const sha = b => createHash('sha1').update(b).digest('hex').slice(0, 16);
    log[k] = { canvas: [W, H], sha1: { layer0: sha(R.R0.rgba), layer1: sha(R.R1.rgba) }, walk: R.walkRects, thresholds: R.thresholds, spots: (sp.spots || []).map(s => ({ id: s.id, x: s.x, y: s.y, r: s.r || 12 })), spawns: sp.spawns, actors: (sp.actors || []).map(a => ({ id: a.id, placement: a.placement, at: a.at, when: a.when || null })) };
  }
  writeFileSync(`${OUT}/rooms.json`, JSON.stringify(log, null, 1) + '\n');
  console.log('wrote', OUT);
}
