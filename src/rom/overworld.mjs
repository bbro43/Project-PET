// BN6 cyberworld maps and MegaMan's overworld sprite, decoded on the player's device (data/registry.json overworld).
// initMapTilesState_803037c: off_80329C4[group − 0x80] → 16-byte MapBGDescriptor per map (tileset, palette, tilemap);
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
// (the story's gates) and is open here. MegaMan walks the cells the map draws a floor on.
import { lz77 } from './lz77.mjs';
const u32 = (b, o) => (b[o] | b[o + 1] << 8 | b[o + 2] << 16 | b[o + 3] << 24) >>> 0;
const u16 = (b, o) => b[o] | b[o + 1] << 8;
const ptr = (b, o) => u32(b, o) & 0x1FFFFFF;
export const BODY = 3; // half-width of MegaMan's feet in world units (app value)
export const CELL = 8, KEY = (cx, cy) => (cy + 0x7F) * 0xFE + cx + 0x7F;

export function decodeMap(rom, src, group, map) {
  const hex = h => parseInt(h, 16), g = group - 0x80;
  const desc = ptr(rom, hex(src.mapBG) + 4 * g) + 16 * map;
  const ts = ptr(rom, desc), pal = ptr(rom, desc + 4), tm = ptr(rom, desc + 8);
  const w = rom[tm], h = rom[tm + 1], T = lz77(rom, tm + 12);
  const vram = new Uint8Array(0x10000);
  for (let i = 0; i < 2; i++) { const off = u32(rom, ts + 12 * i + 4), at = u32(rom, ts + 12 * i + 8), t = lz77(rom, ts + off); vram.set(t.subarray(0, Math.min(t.length, 0x10000 - at)), at); }
  const colors = Array.from({ length: 13 * 16 }, (_, i) => { const v = u16(rom, pal + 4 + 2 * i); return [(v & 31) << 3, (v >> 5 & 31) << 3, (v >> 10 & 31) << 3]; });
  const W = w * 8, H = h * 8, rgba = new Uint8ClampedArray(W * H * 4);
  for (const layer of [1, 0]) { // layer 1 under layer 0
    const base = layer * w * h * 2;
    for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
      const e = u16(T, base + 2 * (ty * w + tx)), o = (e & 0x3FF) * 32, hf = e >> 10 & 1, vf = e >> 11 & 1, pl = (e >> 12) * 16;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const c = (vram[o + y * 4 + (x >> 1)] >> (4 * (x & 1))) & 15; if (!c) continue;
        const p = ((ty * 8 + (vf ? 7 - y : y)) * W + tx * 8 + (hf ? 7 - x : x)) * 4, col = colors[pl + c] || [0, 0, 0];
        rgba[p] = col[0]; rgba[p + 1] = col[1]; rgba[p + 2] = col[2]; rgba[p + 3] = 255;
      }
    }
  }
  // walls (coordinate data section 0)
  const cd = ptr(rom, ptr(rom, hex(src.coords) + 4 * g) + 4 * map), D = lz77(rom, cd + 0x10), s0 = u32(rom, cd);
  const n = u32(D, s0), wall = new Set();
  for (let i = 0; i < n; i++) { // a wall whose flags byte has 0x80 stands only until event flag 0x1640 + (flags & 0x7F) is set
    const key = u16(D, s0 + 4 + 4 * i), shape = s0 + 4 + u16(D, s0 + 4 + 4 * i + 2); // (the story's gates): the app opens them all
    if (!(D[shape + 1] & 0x80) && !(D[shape + 3] >= 5 && D[shape + 3] <= 8)) wall.add(key); // corners 5–8 only stop entering across their edges
  }
  const screen = (x, y, z = 0) => [x + y + W / 2, (y - x) / 2 - z + H / 2];
  const walk = new Uint8Array(0xFE * 0xFE);
  for (let cy = -0x7F; cy < 0x7F; cy++) for (let cx = -0x7F; cx < 0x7F; cx++) {
    const k = KEY(cx, cy); if (wall.has(k)) continue;
    const [X, Y] = screen(cx * CELL + 4, cy * CELL + 4), xi = X | 0, yi = Y | 0;
    if (xi < 0 || yi < 0 || xi >= W || yi >= H) continue;
    if (rgba[(yi * W + xi) * 4 + 3]) walk[k] = 1;
  }
  const cellOk = (cx, cy) => walk[KEY(cx, cy)] === 1, cellOf = v => Math.floor(v / CELL), walkable = (x, y) => cellOk(cellOf(x), cellOf(y));
  // A step between two points: the end cell must be walkable, and a step into a diagonal cell must not squeeze between two
  // blocked cells. That squeeze is how MegaMan stepped onto a corner wall's cell at a floor's tip and from there off the
  // floor; in the game the corner's two lines run its cell's full edges, so the shared point is shut too.
  const stepPoint = (x0, y0, x1, y1) => {
    const a = cellOf(x0), b = cellOf(x1), c = cellOf(y0), d = cellOf(y1);
    if (!cellOk(b, d)) return false;
    return a === b || c === d || (cellOk(b, c) && cellOk(a, d));
  };
  // MegaMan has some width: the step must hold for points BODY units around his feet too, so he stops a little inside a
  // rim instead of on its line (app value; the game's own player radius is not traced).
  const canStep = (x0, y0, x1, y1) => stepPoint(x0, y0, x1, y1) && [[-BODY, -BODY], [BODY, -BODY], [-BODY, BODY], [BODY, BODY]].every(([p, q]) => stepPoint(x0 + p, y0 + q, x1 + p, y1 + q));
  return { width: W, height: H, rgba, walk, screen, walkable, canStep };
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
  const hex = h => parseInt(h, 16);
  let q = ptr(rom, hex(src.music));
  for (let guard = 0; guard < 64 && rom[q] !== 0xFF; guard++, q += 8) if (rom[q] === group) return rom[ptr(rom, q + 4) + map];
  return SONG_NETWORK;
}

// Mystery data (InternetMysteryDataMapGroupEntries, sub_809F9DC / sub_809FB4C): (group, pointer to maps) pairs; each map a
// list of 12-byte entries (type, ?, event flag, placements, contents), type 1 blue, 3 purple, 5 green; placements 8 bytes each
// (?, ?, x, y, z as s16). Blue and purple have one placement and stay taken; a green one stands at one of its placements,
// picked at random (sub_809FA68), and comes back. Types 2 / 4 / 6 are not used in the Internet maps the app reads.
export const MD_TYPES = { 1: 'blue', 3: 'purple', 5: 'green' };
export function mapMysteryData(rom, src, group, map) {
  const hex = h => parseInt(h, 16), s16 = (o) => { const v = u16(rom, o); return v >= 0x8000 ? v - 0x10000 : v; };
  for (let t = hex(src.mystery), guard = 0; guard < 64; guard++, t += 8) {
    const g = u32(rom, t); if (g === 1) break; if (g !== group) continue;
    const maps = ptr(rom, t + 4), mp = u32(rom, maps + 4 * map); if (!mp || mp >>> 24 !== 8) return [];
    const out = [];
    for (let e = mp & 0x1FFFFFF; rom[e]; e += 12) {
      const places = []; for (let p = ptr(rom, e + 4); rom[p]; p += 8) places.push([s16(p + 2), s16(p + 4), s16(p + 6)]);
      if (MD_TYPES[rom[e]]) out.push({ type: MD_TYPES[rom[e]], flag: u16(rom, e + 2), places });
    }
    return out;
  }
  return [];
}
