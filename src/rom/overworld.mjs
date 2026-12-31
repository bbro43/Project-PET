// BN6 cyberworld maps and MegaMan's overworld sprite, decoded on the player's device (data/registry.json overworld).
// initMapTilesState_803037c: off_80329C4[group − 0x80] → 12-byte MapBGDescriptor per map (tileset, palette, tilemap);
// decompAndCopyMapTiles_8030472: 13 palettes from palette + 4; two LZ77 tilesets at their VRAM offsets; the tilemap header
// (width, height in tiles) then an LZ77 tilemap of two layers. Screen position of a world point (sub_80303FC):
// x_screen = x + y, y_screen = (y − x) / 2 − z, from the map's centre. Walls: decompressCoordEventData_8030aa4 →
// pt_803354C[group][map] → LZ77 coordinate data, section 0: a count, then (cell key, shape offset) pairs; cell key =
// (y >> 3 + 0x7F) × 0xFE + (x >> 3 + 0x7F) (sub_8030DA2), shapes 4 bytes (z, flags, height, wall type 1–0x10,
// checkCollision_8030b6a). Traced (sub_8030E14 and its kin: a line through (r2, r4)–(r3, r5) in the cell's 0–0x20 space,
// sub_80310EC): types 1–4 are one-sided lines on a cell edge whose blocked side is the whole cell (MegaMan is pushed out),
// so the cell is blocked; corners 5–8 are two-sided lines on two edges (only crossing them is stopped), so the cell itself is
// walkable — but no step may cut diagonally between two blocked cells (0.239.2), or MegaMan slips onto a floor tip's corner
// cell and off the floor; 9–0x10 are thin walls, kept as blocked cells. A wall with flags & 0x80 stands only until event flag 0x1640 + n
// (the story's gates) and is open here. That cell model (walk, stepTo, floorAt) is used to place things; MegaMan himself
// moves by the game's own code since 0.257.0 (move: src/rom/collision.mjs runs checkCollision_8030b6a and
// checkZCoordModifiers_8031612 on the map's data), with the cell model's floor check kept as a guard against open gates.
import { lz77 } from './lz77.mjs';
import { readAnim, stepAt } from './battlebg.mjs';
import { makeCollider } from './collision.mjs';
import { landingArt, landingWalls, growTiles } from './landings.mjs';
const colliders = new WeakMap(); // rom → its collision routine, run as the game's code (src/rom/collision.mjs)
const u32 = (b, o) => (b[o] | b[o + 1] << 8 | b[o + 2] << 16 | b[o + 3] << 24) >>> 0;
const u16 = (b, o) => b[o] | b[o + 1] << 8;
const ptr = (b, o) => u32(b, o) & 0x1FFFFFF;
export const BODY = 3; // half-width of MegaMan's feet in world units (app value)
export const STEP = 8; // the most one step may rise or fall (app value; the game's stairs rise 4 a cell)
export const CELL = 8, KEY = (cx, cy) => (cy + 0x7F) * 0xFE + cx + 0x7F;

export function decodeMap(rom, src, group, map, opts = {}) {
  // src.groupBase: the first group of the source's tables. Internet tables start at 0x80 (the default); BN6's human
  // (real-world) tables at 0 — initMapTilesState_803037c and decompressCoordEventData_8030aa4 pick off_80329A8 /
  // pt_8033530 for groups below 0x80, the same descriptor and coordinate formats (registry overworld.sources.*.human).
  const hex = h => parseInt(h, 16), g = group - (src.groupBase ?? 0x80);
  const desc = ptr(rom, hex(src.mapBG) + 4 * g) + 12 * map; // MapBGDescriptor: 12 bytes (tileset, palette, tilemap)
  const ts = ptr(rom, desc), pal = ptr(rom, desc + 4), tm = ptr(rom, desc + 8);
  // BN1–3 (src.layout 'old'; documentation/audit/2026-12-14-bn123-net-engine.md): a 16-byte tilemap header, three layers
  // (0 the backdrop pattern, 1 the floor, 2 what stands on it, from character block 1 = tile + 512), three tilesets, and a
  // coordinate grid the map's own size (w × h) instead of 0xFE × 0xFE.
  const old = src.layout === 'old';
  const LAND = src.landings?.[`${group.toString(16)}-${map}`]; // Phase 4M: the app's added gateway landings (src/rom/landings.mjs)
  const w0 = rom[tm], h0 = rom[tm + 1], T0 = lz77(rom, tm + (old ? 16 : 12)), [padX, padY] = LAND?.grow || [0, 0];
  const w = w0 + 2 * padX, h = h0 + 2 * padY, T = padX || padY ? growTiles(T0, w0, h0, padX, padY, old ? 3 : 2) : T0; // empty tiles all round: every point keeps its coordinates
  const GW = old ? w : 0xFE, GH = old ? h : 0xFE, HW = GW >> 1, HH = GH >> 1;
  // Section keys are converted to the BN4–6 key (0xFE grid) as they are read, so every lookup and the UI use one cell key.
  const rawKey = (cx, cy) => old ? (cy + HH) * GW + cx + HW : KEY(cx, cy), GW0 = old ? w0 : 0xFE, GH0 = old ? h0 : 0xFE;
  const rekey = k => old ? KEY(k % GW - HW, Math.floor(k / GW) - HH) : k, inGrid = (cx, cy) => cx >= -0x7F && cx < 0x7F && cy >= -0x7F && cy < 0x7F;
  const vram = new Uint8Array(0x10000);
  for (let i = 0; i < (old ? 3 : 2); i++) { const off = u32(rom, ts + 12 * i + 4), at = u32(rom, ts + 12 * i + 8), t = lz77(rom, ts + off); vram.set(t.subarray(0, Math.min(t.length, 0x10000 - at)), at); }
  for (const P of opts.tilePatches || []) vram.set(P.data.subarray(0, Math.min(P.data.length, 0x10000 - P.dest)), P.dest);
  // F44 / F46 (shared): tiles the game writes into VRAM after the map loads. Some maps' tilesets hold numbered placeholder
  // tiles (1, 2, 3 …) where a map script's GFX animation copies the real art at runtime (BN1 LoadGFXAnim 0x8001D20: the
  // classroom board, record 0x8024030; the schoolyard fountain, 0x8029FEC; BN3 Lan's living-room TV, 0x804AD4C). Each record
  // (registry human.tileAnims) is copied at its first frame before the map is drawn; records with more frames animate.
  const TA = (opts.tileAnims || []).map(a => tileAnim(rom, a, src.layout === 'old')).filter(Boolean);
  for (const A of TA) { const f = A.frame(0); vram.set(f.subarray(0, Math.min(f.length, 0x10000 - A.dest)), A.dest); }
  const colors = Array.from({ length: 13 * 16 }, (_, i) => { const v = u16(rom, pal + 4 + 2 * i); return [(v & 31) << 3, (v >> 5 & 31) << 3, (v >> 10 & 31) << 3]; });
  const bpp8 = src.layout === 'bn4' || !!src.bpp8 || !!src.bpp8Maps?.includes(`${group.toString(16)}-${map}`); // BN4's maps, BN6's human maps and BN5's 0x8A maps (real-world places standing in the Net) use 256-colour tiles (64 bytes a tile, one 208-colour palette)
  const W = w * 8, H = h * 8, rgba = new Uint8ClampedArray(W * H * 4), pix = new Uint8Array(W * H).fill(255); // pix: palette row × 16 + colour
  const layers = [new Uint8ClampedArray(W * H * 4), new Uint8ClampedArray(W * H * 4)]; // each layer alone, for drawing objects between them
  // BN1–3 real-world maps (src.oldGround): tilemap layer 0 is the ground (roads, grass, floors), not a backdrop pattern, so
  // it is drawn first, under the floor layer (checked on BN1–3 ACDC Town: without it the town has no ground).
  for (const layer of old && src.oldGround ? [-1, 0, 1] : [0, 1]) { // layer 1 (BG2) over layer 0: it holds what stands on the floor — counters, pad centres, bridges, water currents
    const base = (old ? layer + 1 : layer) * w * h * 2, tb = old && layer === 1 ? 512 : 0;
    for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
      const e = u16(T, base + 2 * (ty * w + tx)), o = ((e & 0x3FF) + tb) * (bpp8 ? 64 : 32), hf = e >> 10 & 1, vf = e >> 11 & 1, pl = bpp8 ? 0 : (e >> 12) * 16;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const c = bpp8 ? vram[o + y * 8 + x] : (vram[o + y * 4 + (x >> 1)] >> (4 * (x & 1))) & 15; if (!c) continue;
        const p = ((ty * 8 + (vf ? 7 - y : y)) * W + tx * 8 + (hf ? 7 - x : x)) * 4, col = colors[pl + c] || [0, 0, 0];
        rgba[p] = col[0]; rgba[p + 1] = col[1]; rgba[p + 2] = col[2]; rgba[p + 3] = 255; pix[p >> 2] = bpp8 ? Math.min(c, 254) : pl + c;
        const L = layers[Math.max(0, layer)]; L[p] = col[0]; L[p + 1] = col[1]; L[p + 2] = col[2]; L[p + 3] = 255;
      }
    }
  }
  if (LAND) landingArt(LAND, { W, H, rgba, pix, layers });
  const tileAnims = [];
  for (const A of TA.filter(A => A.steps > 1)) { // the cells this record's tiles appear in, redrawn per frame (both layers stacked as the map draws them)
    const cells = [[], []];
    for (const layer of old && src.oldGround ? [-1, 0, 1] : [0, 1]) { const base = (old ? layer + 1 : layer) * w * h * 2, tb = old && layer === 1 ? 512 : 0;
      for (let i = 0; i < w * h; i++) { const a = ((u16(T, base + 2 * i) & 0x3FF) + tb) * (bpp8 ? 64 : 32); if (a >= A.dest && a < A.dest + A.bytes) cells[Math.max(0, layer)].push(i); } }
    cells.forEach((list, grp) => { if (!list.length) return;
      let x0 = w, y0 = h, x1 = -1, y1 = -1; for (const i of list) { const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      const bw = (x1 - x0 + 1) * 8, bh = (y1 - y0 + 1) * 8, set = new Set(list);
      const paint = k => { const V = vram.slice(), f = A.frame(k); V.set(f.subarray(0, Math.min(f.length, 0x10000 - A.dest)), A.dest); const out = new Uint8ClampedArray(bw * bh * 4);
        for (const layer of old && src.oldGround ? [-1, 0, 1] : [0, 1]) { if (Math.max(0, layer) !== grp) continue; const base = (old ? layer + 1 : layer) * w * h * 2, tb = old && layer === 1 ? 512 : 0;
          for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) { if (!set.has(ty * w + tx)) continue;
            const e = u16(T, base + 2 * (ty * w + tx)), o = ((e & 0x3FF) + tb) * (bpp8 ? 64 : 32), hf = e >> 10 & 1, vf = e >> 11 & 1, pl = bpp8 ? 0 : (e >> 12) * 16;
            for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const c = bpp8 ? V[o + y * 8 + x] : (V[o + y * 4 + (x >> 1)] >> (4 * (x & 1))) & 15; if (!c) continue;
              const col = colors[pl + c] || [0, 0, 0], q = (((ty - y0) * 8 + (vf ? 7 - y : y)) * bw + (tx - x0) * 8 + (hf ? 7 - x : x)) * 4; out[q] = col[0]; out[q + 1] = col[1]; out[q + 2] = col[2]; out[q + 3] = 255; } } }
        return { width: bw, height: bh, rgba: out }; };
      tileAnims.push({ group: grp, x: x0 * 8, y: y0 * 8, step: t => A.step(t), paint, steps: A.steps }); }); }
  // Coordinate data (decompressCoordEventData_8030aa4): four sections, each a count then (cell key, shape offset) pairs sorted
  // by key, a shape being 4 bytes (z as s8, a byte, height, type). Section 0 walls, 1 floor heights, 3 triggers (warps).
  const cd = ptr(rom, ptr(rom, hex(src.coords) + 4 * g) + 4 * map), D0 = lz77(rom, cd + 0x10), AT = [0, 1, 2, 3].map(s => u32(rom, cd + 4 * s));
  const LW = LAND && landingWalls(LAND, D0, AT, rawKey, k => old ? rawKey(k % GW0 - (GW0 >> 1), Math.floor(k / GW0) - (GH0 >> 1)) : k), D = LW ? LW.D : D0; if (LW) AT.splice(0, 4, ...LW.at);
  const section = s => { const at = AT[s], n = u32(D, at), out = new Map();
    for (let i = 0; i < n; i++) { const key = rekey(u16(D, at + 4 + 4 * i)), sh = at + 4 + u16(D, at + 6 + 4 * i), z = D[sh] > 127 ? D[sh] - 256 : D[sh];
      if (!out.has(key)) out.set(key, []); out.get(key).push({ z, b: D[sh + 1], h: D[sh + 2], type: D[sh + 3] }); }
    return out; };
  // Walls only stand at their own heights: a wall at z with height h blocks a floor at f when z <= f < z + h (shapes from
  // checkCollision_8030b6a). A wall whose flags byte has 0x80 stands only until event flag 0x1640 + (flags & 0x7F) is set
  // (the story's gates): the app opens them all.
  const walls = section(0), floors = section(1), triggers = section(3), behind = section(2);
  // Layer priority (section 2; checkLayerPriority_80318b0, called by applyLayerEffectToOWObject_8035694 for MegaMan and every
  // overworld object): where a cell has a shape whose height range holds the object's height, the object gets OAM priority
  // 3 — drawn under layer 1 (the counters, bridges and decks) — instead of 2. The game tests which side of the shape's line
  // the object stands on; the app takes the whole cell (approximation).
  let behindAt = (x, y, z = 0) => (behind.get(KEY(Math.floor(x / CELL), Math.floor(y / CELL))) || []).some(e => e.z <= z && z <= e.z + e.h);
  const blockedAt = (k, f) => (walls.get(k) || []).some(w => !(w.b & 0x80) && !(w.type >= 5 && w.type <= 8) && w.z <= f && f < w.z + Math.max(1, w.h));
  // Floor heights (checkZCoordModifiers_8031612, applied to MegaMan every frame by the player code at 0x809D3E0): of a
  // cell's layers, those whose base z is at most MegaMan's current height count, and the one with the highest base gives
  // his height, base + height (flat 0x11; stairs 0x13 / 0x14 and the ramps slope across the cell, the app uses base +
  // height for the whole cell). No layer counts: height 0. So a deck at 64 is reached by stairs or by arriving on it, and
  // from the ground MegaMan walks under it at 0.
  const zAt = (k, pz) => { let best = null; for (const e of floors.get(k) || []) if (e.z <= pz && (!best || e.z > best.z)) best = e; return best ? best.z + best.h : 0; };
  const screen = (x, y, z = 0) => [x + y + W / 2, (y - x) / 2 - z + H / 2];
  // Where the map draws something at height f over a cell (the app's guard against walking on empty space; the game has
  // only walls). A few maps draw their floor in see-through tiles (Lan's homepage: the backdrop shows through); there the
  // walls alone bound it (src.wallFloors).
  const wallsOnly = (src.wallFloors || []).includes(`${group.toString(16)}-${map}`);
  // Bridges whose tiles are partly see-through on a map whose walls don't close all round it (src.spans: x, y, width, depth):
  // floor there too, inside the walls (BN2 Den Square's four bridges).
  const spans = src.spans?.[`${group.toString(16)}-${map}`] || [];
  const drawnCache = new Map();
  const drawn = (cx, cy, f) => { const key = `${cx},${cy},${f}`; if (drawnCache.has(key)) return drawnCache.get(key);
    let ok = wallsOnly || spans.some(([x, y, w, d]) => cx * CELL >= x && cx * CELL < x + w && cy * CELL >= y && cy * CELL < y + d) || (triggers.get(KEY(cx, cy)) || []).some(t => t.b >= 0x48 && t.b <= 0x4F); // belt rows span gaps
    if (!ok) { const [X, Y] = screen(cx * CELL + 4, cy * CELL + 4, f), xi = X | 0, yi = Y | 0; ok = xi >= 0 && yi >= 0 && xi < W && yi < H && rgba[(yi * W + xi) * 4 + 3] > 0; }
    drawnCache.set(key, ok); return ok; };
  const cellOf = v => Math.floor(v / CELL);
  // MegaMan coming into a cell at height z: walls stop him at the height he has (checkCollision runs before his height is
  // updated); otherwise his new height is the cell's (zAt), if the map draws a floor there. Returns the new height or null.
  const floorIn = (cx, cy, z) => {
    if (!inGrid(cx, cy)) return null;
    const k = KEY(cx, cy); if (blockedAt(k, z)) return null;
    const f = zAt(k, z); return drawn(cx, cy, f) && !blockedAt(k, f) ? f : null;
  };
  // Cells with some walkable height (any layer, or the ground), for code that only asks "is there floor here".
  const walk = new Map();
  for (let cy = -0x7F; cy < 0x7F; cy++) for (let cx = -0x7F; cx < 0x7F; cx++) {
    const k = KEY(cx, cy), ok = [];
    for (const f of new Set([0, ...(floors.get(k) || []).map(e => e.z + e.h)])) if (!blockedAt(k, f) && drawn(cx, cy, f)) ok.push(f);
    if (ok.length) walk.set(k, ok);
  }
  const walkable = (x, y, z) => z === undefined ? walk.has(KEY(cellOf(x), cellOf(y))) : floorIn(cellOf(x), cellOf(y), z) !== null;
  // A step between two points from height z: the end cell must have a floor near z, and a step into a diagonal cell must not
  // squeeze between two blocked cells. That squeeze is how MegaMan stepped onto a corner wall's cell at a floor's tip and
  // from there off the floor; in the game the corner's two lines run its cell's full edges, so the shared point is shut too.
  const stepPoint = (x0, y0, x1, y1, z) => {
    const a = cellOf(x0), b = cellOf(x1), c = cellOf(y0), d = cellOf(y1), f = floorIn(b, d, z);
    if (f === null) return null;
    return a === b || c === d || (floorIn(b, c, z) !== null && floorIn(a, d, z) !== null) ? f : null;
  };
  // MegaMan has some width: the step must hold for points BODY units around his feet too, so he stops a little inside a
  // rim instead of on its line (app value; the game's own player radius is not traced). Returns his new height, or null.
  const stepTo = (x0, y0, x1, y1, z = 0) => {
    const f = stepPoint(x0, y0, x1, y1, z); if (f === null) return null;
    return [[-BODY, -BODY], [BODY, -BODY], [-BODY, BODY], [BODY, BODY]].every(([p, q]) => stepPoint(x0 + p, y0 + q, x1 + p, y1 + q, f) !== null) ? f : null;
  };
  const canStep = (x0, y0, x1, y1, z = 0) => stepTo(x0, y0, x1, y1, z) !== null;
  // A trigger under (x, y, z): its number (1–15 are warps into the area's warp table; others are story events), or 0. The
  // game tests a shape inside the cell (checkCoordinateTrigger_8031a7a); the app takes the whole cell.
  const triggerAt = (x, y, z = 0) => { for (const t of triggers.get(KEY(cellOf(x), cellOf(y))) || []) if (t.b >= 1 && t.b <= 15 && z >= t.z - 8 && z <= t.z + t.h + 8) return t.b; return 0; };
  // A sign under (x, y, z): its interaction value 0xF0–0xFF less 0xF0, or -1 (HandleCoordinateInteractionCutscene).
  const signAt = (x, y, z = 0) => { for (const t of triggers.get(KEY(cellOf(x), cellOf(y))) || []) if (t.b >= 0xF0 && z >= t.z - 8 && z <= t.z + t.h + 8) return t.b - 0xF0; return -1; };
  // A moving-walkway (belt) trigger under (x, y, z): 0x48–0x4F, or 0.
  const beltAt = (x, y, z = 0) => { for (const t of triggers.get(KEY(cellOf(x), cellOf(y))) || []) if (t.b >= 0x48 && t.b <= 0x4F && z >= t.z - 8 && z <= t.z + t.h + 8) return t.b; return 0; };
  const floorAt = (x, y, z = 0) => floorIn(cellOf(x), cellOf(y), z);
  // Any coordinate trigger value in [lo, hi] under (x, y, z), or -1: the human maps' jack-in points are 0x40 + n
  // (the jack-in check 0x8034CF6 reads the trigger under the point ahead of the player).
  const eventAt = (x, y, z = 0, lo = 0, hi = 0xFF) => { for (const t of triggers.get(KEY(cellOf(x), cellOf(y))) || []) if (t.b >= lo && t.b <= hi && z >= t.z - 8 && z <= t.z + t.h + 8) return t.b; return -1; };
  // MegaMan's move by the game's own rule (0x809D390): the walls push the new position back (the game's collision code, run
  // on its own data), then his height is the cell's floor (checkZCoordModifiers_8031612). As a guard against a gap in the
  // walls the map must draw something under the point he ends on (app check). Returns { x, y, z } or null (no move).
  let collide = colliders.get(rom); if (collide === undefined) { collide = src.collision ? makeCollider(rom, parseInt(src.collision, 16), src.floorHeight && parseInt(src.floorHeight, 16), src.layerPriority && parseInt(src.layerPriority, 16)) : null; colliders.set(rom, collide); }
  const [at0, at1, at2] = AT;
  // Layer priority by the game's own code where it runs (the line test), else the whole-cell approximation above.
  // The routine's answers differ by game: BN4–6 give 2 (over layer 1) or 3 (under it); BN1–3 give 1 or 2. So "behind" is
  // an answer above the one it gives where no shape applies, read from a cell of this map that has none (F5 / F8, 15 Dec
  // 2026: BN3's houses and furniture never covered Lan because only 3 counted).
  if (collide?.layer) {
    const raw = behindAt; let base = null;
    const baseOf = () => { if (base !== null) return base; collide.grid = [GW, GH];
      for (let cy = 0; cy < 0x7F && base === null; cy++) for (const cx of [0, 1, -1, 2, -2]) if (!behind.has(KEY(cx, cy))) { base = collide.layer(D, at2, cx * CELL + 4, cy * CELL + 4, 0); break; }
      return base ??= 2; };
    behindAt = (x, y, z = 0) => { if (!raw(x, y, z)) return false; const b = baseOf(); collide.grid = [GW, GH]; return collide.layer(D, at2, x, y, z) > b; };
  }
  // Something drawn within 4 screen pixels of the point (the walls let MegaMan stand a little past a floor tip, and edges
  // and rails leave thin undrawn seams; app tolerance).
  const onDrawn = (x, y, f) => { const [X, Y] = screen(x, y, f), xi = X | 0, yi = Y | 0;
    for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const u = xi + a, v = yi + b; if (u >= 0 && v >= 0 && u < W && v < H && rgba[(v * W + u) * 4 + 3] > 0) return true; }
    return false; };
  // Story gates are open (see above); a few open onto nothing the map draws, which the guard stops.
  const moveRaw = collide && ((x0, y0, z, x1, y1, gates = true) => { // the game's rule alone
    collide.grid = [GW, GH]; const p = collide(D, at0, x0, y0, z, x1, y1, gates), cx = cellOf(p.x), cy = cellOf(p.y);
    if (!inGrid(cx, cy)) return null;
    return { x: p.x, y: p.y, z: collide.floor ? collide.floor(D, at1, p.x, p.y, z) : zAt(KEY(cx, cy), z), hit: p.hit };
  });
  const move = moveRaw && ((x0, y0, z, x1, y1) => { const p = moveRaw(x0, y0, z, x1, y1); return p && (wallsOnly || onDrawn(p.x, p.y, p.z)) ? p : null; });
  if (move) move.raw = moveRaw;
  // BN1–3: the backdrop pattern block (layer 0's drawn tiles from the top-left)
  const backdrop0 = old && !src.oldGround ? oldBackdrop(T0, w0, h0, vram, colors) : null; // real-world maps have no backdrop (layer 0 is their ground)
  const backdropColor = old && src.oldGround ? colors[0] : null; // F49: what the GBA shows where no layer draws (BG palette 0, colour 0): BN1's dark-blue rooms, BN3's blue sky round ACDC Town
  return { tileAnims, backdropColor, backdrop0, backdropSrc: old ? { T: T0, w: w0, h: h0, vram, colors } : null, width: W, height: H, rgba, pix, layer0: { width: W, height: H, rgba: layers[0] }, layer1: { width: W, height: H, rgba: layers[1] }, behindAt, move, onDrawn, walk, screen, walkable, canStep, stepTo, floorAt, triggerAt, signAt, beltAt, eventAt, triggers, wallShapes: walls };
}

// BN1–3 backdrop: layer 0 holds the area's background pattern as a small block at the map's top-left (tiled and scrolled
// behind the map in the game). The block's size is where its drawn tiles end.
// The game shows it on a 256×256 BG (32×32 tiles, wrapping), so the block is at most 32 tiles each way.
// anims: the area's GFX animations at one step each — 4-bit tile copies into character block 0 (cmd 4) and palette
// rows (cmd 0, row from the BN3 palette buffer 0x2009810 + 32 × row), the same commands as the BN4–6 backdrops.
// A runtime tile copy (registry human.tileAnims): BN1–3's VRAM copy record { dest (0x0600xxxx), size in words, cmd 0, …,
// (frame, delay)… } or their indexed tile copy { tile sheet, dest, cmd 4, count, …, (index list, delay)… } — each frame
// a list of tile numbers into the sheet; BN4–6's cmd 4 frames are the tiles themselves.
export function tileAnim(rom, addr, old = true) {
  const A = readAnim(rom, typeof addr === 'number' ? addr : parseInt(addr, 16)); if (!A.steps.length) return null;
  const u16 = o => rom[o] | rom[o + 1] << 8;
  if (A.cmd === 0 && (A.p0 >>> 24) === 6) { const bytes = A.p1 * 4;
    return { dest: A.p0 & 0xFFFF, bytes, steps: A.steps.length, step: t => stepAt(A, t), frame: k => rom.subarray(A.steps[k].ptr & 0x1FFFFFF, (A.steps[k].ptr & 0x1FFFFFF) + bytes) }; }
  if (A.cmd === 4 && (A.p1 >>> 24) === 6) { const n = A.count, bytes = n * 32, sheet = A.p0 & 0x1FFFFFF;
    return { dest: A.p1 & 0xFFFF, bytes, steps: A.steps.length, step: t => stepAt(A, t), frame: k => { const sp = A.steps[k].ptr & 0x1FFFFFF;
      if (!old) return rom.subarray(sp, sp + bytes);
      const out = new Uint8Array(bytes); for (let t = 0; t < n; t++) out.set(rom.subarray(sheet + u16(sp + 2 * t) * 32, sheet + u16(sp + 2 * t) * 32 + 32), t * 32); return out; } }; }
  return null;
}

export function oldBackdrop(T, w, h, vram, colors, anims = []) {
  let bw = 0, bh = 0;
  for (let ty = 0; ty < Math.min(h, 32); ty++) for (let tx = 0; tx < Math.min(w, 32); tx++) if (u16(T, 2 * (ty * w + tx)) & 0x3FF) { bw = Math.max(bw, tx + 1); bh = Math.max(bh, ty + 1); }
  if (!bw || !bh) return null;
  if (anims.length) {
    vram = vram.slice(); colors = colors.slice();
    for (const { A, k, rom } of anims) {
      const st = A.steps[k];
      if (A.cmd === 0) { const row = (A.p0 - OLD_PAL) / 32; for (let c = 0; c < 16; c++) { const v = u16(rom, (st.ptr & 0x1FFFFFF) + 2 * c); colors[row * 16 + c] = [(v & 31) << 3, (v >> 5 & 31) << 3, (v >> 10 & 31) << 3]; } }
      else if (A.cmd === 4) for (let j = 0; j < A.count; j++) {
        const e = u16(rom, (st.ptr & 0x1FFFFFF) + 2 * j), so = (A.p0 & 0x1FFFFFF) + (e & 0x3FF) * 32, d = A.p1 - 0x6000000 + 32 * j, fl = e >> 10;
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
          const sx = fl & 1 ? 7 - x : x, sy = fl & 2 ? 7 - y : y, val = (rom[so + sy * 4 + (sx >> 1)] >> ((sx & 1) * 4)) & 15, di = d + y * 4 + (x >> 1);
          vram[di] = x & 1 ? (vram[di] & 0x0F) | (val << 4) : (vram[di] & 0xF0) | val;
        }
      }
    }
  }
  const W = bw * 8, H = bh * 8, rgba = new Uint8ClampedArray(W * H * 4);
  for (let ty = 0; ty < bh; ty++) for (let tx = 0; tx < bw; tx++) {
    const e = u16(T, 2 * (ty * w + tx)), o = (e & 0x3FF) * 32, hf = e >> 10 & 1, vf = e >> 11 & 1, pl = (e >> 12) * 16;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const c = (vram[o + y * 4 + (x >> 1)] >> (4 * (x & 1))) & 15, col = colors[pl + c] || [0, 0, 0];
      const q = ((ty * 8 + (vf ? 7 - y : y)) * W + tx * 8 + (hf ? 7 - x : x)) * 4; rgba[q] = col[0]; rgba[q + 1] = col[1]; rgba[q + 2] = col[2]; rgba[q + 3] = 255;
    }
  }
  return { width: W, height: H, rgba };
}
// Overworld movement (byte_809CF5C walk / byte_809CFBC run): direction d → animation, flip, step per frame (world units).
// d: 0 up, 1 up-right, 2 right, 3 down-right, 4 down, 5 down-left, 6 left, 7 up-left (screen directions). The sheet draws
// the left-facing sequences itself (5–7, 13–15, 21–23 face left: checked from the pictures, the face sits left of the body),
// so nothing is mirrored; the flip byte the table sets for 5 and 6 is not a mirror of these pictures (not traced further).
export const OW_MOVE = {
  walk: [[8, 0, 1, -1], [9, 0, 1, 0], [10, 0, 0.5, 0.5], [11, 0, 0, 1], [12, 0, -1, 1], [13, 0, -1, 0], [14, 0, -0.5, -0.5], [15, 0, 0, -1]],
  run: [[16, 0, 2, -2], [17, 0, 2, 0], [18, 0, 1, 1], [19, 0, 0, 2], [20, 0, -2, 2], [21, 0, -2, 0], [22, 0, -1, -1], [23, 0, 0, -2]],
};

// Random encounters (sub_80AA4C0): a counter grows by 1 each frame MegaMan moves (OWPlayerObject +0x13 = 1; 2 on some floors);
// every 0x40 a check runs: threshold = rates[min(counter >> 6, 16) × 8 + class], class from the map's byte (7 = none);
// an encounter if (rng & 0x1F) < threshold, and the counter restarts.
export function encounterTable(rom, src) {
  const hex = h => parseInt(h, 16), r = hex(src.rates), c = hex(src.rateClass);
  return { rate: (count, cls) => rom[r + Math.min(count >> 6, 16) * 8 + cls], cls: (group, map) => rom[c + (group - 0x80) * 16 + map] };
}

// The map's song (playCertainMapMusicBasedOnEventByte_8036e44): off_80360E4[0] → (group byte, pointer to one song byte per
// map) pairs, 0xFF-ended. A group not listed there sets its song from its own area table (each area's byte_80xxxxx, 0x13
// SONG_NETWORK for the normal Internet areas); the app uses 0x13 for those until each area's table is read.
export const SONG_NETWORK = 0x13;
export function mapSong(rom, src, group, map) {
  // off_80360E4 holds one such list per stretch of the story; the app plays the song a map has in most of them (Central
  // Area: SONG_NETWORK; its story-only 0x21 SONG_CYBERBEASTS is left out).
  const hex = h => parseInt(h, 16), count = new Map();
  for (let c = 0; c < 128; c++) {
    const p = u32(rom, hex(src.music) + 4 * c); if (p === 0) continue; if (p >>> 24 !== 8) break;
    for (let q = p & 0x1FFFFFF, guard = 0; guard < 64 && u32(rom, q) !== 0xFFFFFFFF; guard++, q += 8)
      if ((u32(rom, q) & 0xFF) === group) { const s = rom[ptr(rom, q + 4) + map]; if (s && s !== 0xFF) count.set(s, (count.get(s) || 0) + 1); break; }
  }
  let best = SONG_NETWORK, n = 0; for (const [s, k] of count) if (k > n) { best = s; n = k; }
  return best;
}

// A map's warps (each area's warp table, set by <Area>_EnterMapGroup; read by the trigger code at 0x8005900): 16 bytes each
// — destination group, map, warp type, facing direction, then x, y, z as 16.16 numbers. Trigger n uses entry n − 1. Types
// seen: 0 a walk-off link to the next map, 8 a warp pad to a homepage / computer and back, 0xC a teleporter inside the map,
// 0x10 jack-out (group 0), 0x18 Underground's special entrance.
export function mapWarps(rom, src, group, map) {
  const a = src.areas?.[group.toString(16)]; if (!a?.warps) return [];
  if (map < 0 || map > 31) return [];
  const t = u32(rom, parseInt(a.warps, 16) + 4 * map); if (t >>> 24 !== 8) return [];
  const s32 = o => { const v = u32(rom, o); return (v >= 0x80000000 ? v - 0x100000000 : v) / 65536; };
  // Always 15 slots (triggers 1–15 index them), but short tables run into other data: a slot whose group isn't a map group
  // the game loads (0x80+ Internet, below that the real world) or whose spot is off any map is null.
  return Array.from({ length: 15 }, (_, i) => {
    const o = (t & 0x1FFFFFF) + 16 * i, e = { group: rom[o], map: rom[o + 1], type: rom[o + 2], dir: rom[o + 3], x: Math.round(s32(o + 4)), y: Math.round(s32(o + 8)), z: Math.round(s32(o + 12)) };
    return e.group > 0x9F || e.map > 31 || Math.abs(e.x) > 1024 || Math.abs(e.y) > 1024 || e.z < -64 || e.z > 256 ? null : e;
  });
}

// A human map's jack-in points (BN6, registry human.areas[group].jackIn): GameState +0x64 points at the map's 8-byte list,
// read by the jack-in check at 0x8034CF6 — trigger 0x40 + n ahead of Lan, byte n = destination record (0xFF none), unless
// event flag 0x16D0 + n is set (the story; the app leaves that to its own events). Returns the 8 bytes.
export function mapJackIns(rom, src, group, map) {
  const a = src.areas?.[group.toString(16)]; if (!a?.jackIn || map < 0 || map > 31) return [];
  const t = u32(rom, parseInt(a.jackIn, 16) + 4 * map); if (t >>> 24 !== 8) return [];
  return Array.from(rom.subarray(t & 0x1FFFFFF, (t & 0x1FFFFFF) + 8));
}
// A jack-in destination record (byte_80984C8, read by sub_80988CC in CutsceneScriptJackIn_8098824): 20 bytes — Net group,
// map, two bytes not traced, then x, y, z as 16.16 numbers. Returns { group, map, x, y, z } or null.
export function jackInDest(rom, src, i) {
  if (!src.jackInDest || i < 0 || i > 0x40) return null;
  const o = parseInt(src.jackInDest, 16) + 20 * i, s32 = q => { const v = u32(rom, q); return (v >= 0x80000000 ? v - 0x100000000 : v) / 65536; };
  const d = { group: rom[o], map: rom[o + 1], x: Math.round(s32(o + 4)), y: Math.round(s32(o + 8)), z: Math.round(s32(o + 12)) };
  return d.group >= 0x80 && d.group < 0xA0 ? d : null;
}

// Mystery data (InternetMysteryDataMapGroupEntries, sub_809F9DC / sub_809FB4C): (group, pointer to maps) pairs; each map a
// list of 12-byte entries (type, ?, event flag, placements, contents), type 1 blue, 3 purple, 5 green; placements 8 bytes each
// (?, weight, x, y, z as s16). Blue and purple have one placement and stay taken; a green one stands at one of its placements,
// picked at random (sub_809FA68), and comes back. Types 2 / 4 / 6 are not used in the Internet maps the app reads.
export const MD_TYPES = { 1: 'blue', 3: 'purple', 5: 'green' };
// A map's own map objects (BN6, BN5, BN4 — the same code; BN5 / BN4 tables found from BN6's shapes): mapObject_spawnMapObjectsForMap calls InternetSpawnMapObjectJumptable (src.spawnObjects,
// one function a group); each function loads its per-map list with `ldr r1, =table`. A list is 20-byte entries
// (type, index, x, y, z, object id; 16.16 coordinates) up to 0xFF. Type 5 index 0 (ho_80A4984) is a plain sprite object
// from OverworldMapObjects (src.mapObjects, 16 bytes: sprite category << 2, sprite id, animation, 0xFF = stands on the floor,
// …, palette at 8, event flag at 0xA). An object with a flag shows only once that story flag is set (event_80A4A08), so
// the app keeps only those without one; type 5's other kinds (index 3, 0x25, …) are story gates and switches, left out.
// BN1–3 (layout 'old'): each area's per-map spawn table is given directly (areas[g].objects; the area loader passes it to
// the spawner 0x8003284), the decor table has BN4's 12-byte entries (BN3 0x80F1A8C, read by subtype 0's set-up 0x80F1E30:
// flag at +10, −1 none, a set flag hides it), and subtype 2 is the warp pad (0x80F20E4: sprite category 7, 9, animation 0).
export function mapObjects(rom, src, group, map) {
  const old = src.layout === 'old';
  if ((!src.spawnObjects && !old) || !src.mapObjects || (group < 0x80 && !old)) return []; // BN1–3's real world (groups 0…) has its own spawn lists too (human areas[g].objects)
  let table = 0;
  const direct = src.objectLists?.[`${group}-${map}`]; // BN1: no per-map table; each map's list is passed by its map script (registry human.objectLists)
  if (direct) { const D = typeof direct === 'string' ? { list: direct } : direct; const all = bn1Objects(rom, src, parseInt(D.list, 16) & 0x1FFFFFF); return D.sprites ? all.filter(o => D.sprites.includes(o.sprite)) : all; } // sprites: the map's own decor sheets (its load list, 0x80242CC / 0x802A578); event actors such as a parked car are left to the story
  if (old) { const t = src.areas?.[group.toString(16)]?.objects; table = t ? parseInt(t, 16) & 0x1FFFFFF : 0; }
  else {
    const fn = u32(rom, parseInt(src.spawnObjects, 16) + 4 * (group - 0x80)); if (fn >>> 24 !== 8) return [];
    const a = fn & 0x1FFFFFE;
    for (let k = 0; k < 0x40 && !table; k += 2) { const w = u16(rom, a + k); if (w >> 11 === 0b01001 && (w >> 8 & 7) === 1) table = ptr(rom, ((a + k + 4) & ~3) + (w & 0xFF) * 4); }
  }
  if (!table) return [];
  const p = u32(rom, table + 4 * map); if (p >>> 24 !== 8) return [];
  const out = [], s32 = o => u32(rom, o) | 0, OMO = parseInt(src.mapObjects, 16), bn4 = src.layout === 'bn4' || old, size = bn4 ? 12 : 16;
  for (let o = p & 0x1FFFFFF, n = 0; rom[o] !== 0xFF && n < 100; o += 20, n++) {
    if (old && rom[o] === 5 && rom[o + 1] === 2) { out.push({ x: s32(o + 4) >> 16, y: s32(o + 8) >> 16, z: s32(o + 12) >> 16, category: 7, sprite: 9, anim: 0, floor: false, palette: 0 }); continue; }
    if (rom[o] !== 5 || rom[o + 1] !== 0) continue;
    const e = OMO + size * (old ? rom[o + 16] : u32(rom, o + 16)), flag = u16(rom, e + 10); // BN3 reads the index as a byte (ldrb [r5, #4])
    if (bn4 ? flag !== 0xFFFF && !old : flag) continue; // BN4 (12-byte entries) hides an object once its flag is set, so it keeps those with none (-1); BN1–3's real world starts with those flags clear, so its flagged objects (Lan's TV, flag 0x36) stand too (F1)
    out.push({ x: s32(o + 4) >> 16, y: s32(o + 8) >> 16, z: s32(o + 12) >> 16, category: rom[e] >> 2, sprite: rom[e + 1], anim: rom[e + 2], floor: rom[e + 3] === 0xFF, palette: rom[e + 8] });
  }
  return out;
}

// BN1's spawn list (the loop at 0x80029B8): 20-byte entries ending 0xFF; type 3 is a map object (handler 0x800395C) whose
// word +16 indexes the object table (0x807B5F8, 12 bytes: sprite index into the flat sprite table 0x8012690, ?, animation,
// …, palette at +8). The classroom's desks are list 0x8029B18 (9 desks, sprite 0xD0), the one BN1's own scene table at
// 0x8021E54 gives group 0 map 0.
function bn1Objects(rom, src, at) {
  const s32 = o => u32(rom, o) | 0, OMO = parseInt(src.mapObjects, 16), out = [];
  for (let o = at, n = 0; rom[o] !== 0xFF && n < 64; o += 20, n++) {
    if (rom[o] !== 3) continue; const e = OMO + 12 * u32(rom, o + 16);
    out.push({ x: s32(o + 4) >> 16, y: s32(o + 8) >> 16, z: s32(o + 12) >> 16, category: 0, sprite: rom[e], anim: rom[e + 2], floor: false, palette: rom[e + 8] & 15 });
  }
  return out;
}

export function mapMysteryData(rom, src, group, map) {
  const hex = h => parseInt(h, 16), s16 = (o) => { const v = u16(rom, o); return v >= 0x8000 ? v - 0x10000 : v; };
  // BN5 / BN4 (src.mysteryIndexed): one map-list pointer per Internet group, indexed by group − 0x80 (21 groups, 0 = none),
  // with the same entries. Their SubChip items start at src.subchipBase (BN5 0x70, BN4 0xB0; BN6 0x80): a SubChip content is
  // given as BN6's in the same place (the six are the same and in the same order in all three games — order unverified).
  const norm = c => c.kind === 2 && src.subchipBase && c.value >= hex(src.subchipBase) && c.value < hex(src.subchipBase) + 6 ? { ...c, value: 0x80 + c.value - hex(src.subchipBase) } : c;
  for (let t = hex(src.mystery), guard = 0; guard < 64; guard++, t += 8) {
    if (src.mysteryIndexed) { if (group < 0x80 || group > 0x94) return []; t = hex(src.mystery) + 4 * (group - 0x80) - 4; }
    const g = src.mysteryIndexed ? group : u32(rom, t); if (g === 1) break; if (g !== group) continue;
    const maps = src.mysteryIndexed ? (u32(rom, t + 4) ? ptr(rom, t + 4) : 0) : ptr(rom, t + 4); if (!maps) return [];
    const mp = u32(rom, maps + 4 * map); if (!mp || mp >>> 24 !== 8) return [];
    const out = [];
    for (let e = mp & 0x1FFFFFF; rom[e]; e += 12) {
      const places = [], weights = []; for (let p = ptr(rom, e + 4); rom[p]; p += 8) { places.push([s16(p + 2), s16(p + 4), s16(p + 6)]); weights.push(rom[p + 1]); }
      // contents: 8-byte entries (kind, weight, ?, chip code, value), 0-ended; green picks one by weight (sub_809FA68)
      const contents = []; for (let c = ptr(rom, e + 8), g2 = 0; rom[c] && g2 < 32; c += 8, g2++) contents.push(norm({ kind: rom[c], weight: rom[c + 1], value: u16(rom, c + 4) }));
      if (MD_TYPES[rom[e]]) out.push({ type: MD_TYPES[rom[e]], flag: u16(rom, e + 2), places, weights, contents });
    }
    return out;
  }
  return [];
}

// The map's palette animations (the area's GFX animation list, <Area>_LoadGFXAnims: palette copies, gfx_anim_pal_copy, into the
// map's palette rows at 0x3001960 + 0x20 × row; decompAndCopyMapTiles loads the 13 rows there). They make warp pads, floor
// lights and the like glow. Returns, per animated row, the box of the map's pixels in that row and its colours at each step.
export const OLD_PAL = 0x2009810; // BN3's BG palette buffer: the GFX animations' palette copies go to 0x2009810 + 32 × row
export function mapPaletteAnims(rom, src, group, map, M, base = 0x3001960) {
  const a = src.areas?.[group.toString(16)]; if (!a?.gfx) return [];
  const list = u32(rom, parseInt(a.gfx, 16) + 4 * map); if (list >>> 24 !== 8) return [];
  const out = [];
  for (let i = 0; i < 16; i++) {
    const s = u32(rom, (list & 0x1FFFFFF) + 4 * i); if (!s || s === 0xFFFFFFFF || s >>> 24 !== 8) break;
    const A = readAnim(rom, s); if (A.cmd !== 0 || !A.steps.length) continue;
    const row = (A.p0 - base) / 32; if (!Number.isInteger(row) || row < 0 || row > 12) continue;
    let x0 = M.width, y0 = M.height, x1 = -1, y1 = -1;
    for (let p = 0; p < M.pix.length; p++) if ((M.pix[p] >> 4) === row) { const x = p % M.width, y = (p / M.width) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) continue;
    const colorsAt = k => Array.from({ length: 16 }, (_, c) => { const v = u16(rom, (A.steps[k].ptr & 0x1FFFFFF) + 2 * c); return [(v & 31) << 3, (v >> 5 & 31) << 3, (v >> 10 & 31) << 3]; });
    const paint = k => { const C = colorsAt(k), w = x1 - x0 + 1, h = y1 - y0 + 1, rgba = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = M.pix[(y0 + y) * M.width + x0 + x]; if (v === 255 || (v >> 4) !== row) continue; const c = C[v & 15], o = (y * w + x) * 4; rgba[o] = c[0]; rgba[o + 1] = c[1]; rgba[o + 2] = c[2]; rgba[o + 3] = 255; }
      return { width: w, height: h, rgba }; };
    out.push({ row, x: x0, y: y0, step: t => stepAt(A, t), paint, steps: A.steps.length });
  }
  return out;
}

// The belt table (sub_809D92C): for belt value v, entry ((v − 0x48) & 3) + 4 → [facing, vx, vy] in world units a frame.
export function beltTable(rom, src) {
  if (!src.belts) return null;
  const at = parseInt(src.belts, 16), s32 = o => { const v = u32(rom, o); return (v >= 0x80000000 ? v - 0x100000000 : v) / 65536; };
  return Array.from({ length: 8 }, (_, i) => [rom[at + 12 * i], s32(at + 12 * i + 4), s32(at + 12 * i + 8)]);
}
