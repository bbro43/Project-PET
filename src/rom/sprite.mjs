// Battle Network sprite block decoder (BN4–6 format).
// Verified 2026-11-27 against all 78 frames of BN6 Falzar MegaMan (0x1D8000):
// pixels, anchors, durations and flags match the prior export exactly.
//
// Block layout (offsets relative to block start + 4 = base):
//   header byte 3      : sequence count
//   base + 4*i         : u32 offset of sequence i
//   frame record (20B) : u32 tiles, u32 palettes, u32 subanim, u32 oam, u16 ticks, u16 flags
//   flags              : 0x80 = last frame of sequence, 0x40 = sequence loops
//   tiles              : u32 byte size, then 4bpp tiles in 1D order
//   palettes           : u32 size (32), then consecutive 16-colour BGR555 palettes
//   subanim            : u32 table → entries [oamList, ticks, flags]
//   oam                : u32 table → 5-byte entries [tile, x, y, size|hflip 0x40|vflip 0x80, shape], 0xFF×5 ends
const SIZES = [
  [[8, 8], [16, 16], [32, 32], [64, 64]],
  [[16, 8], [32, 8], [32, 16], [64, 32]],
  [[8, 16], [8, 32], [16, 32], [32, 64]],
];

const u32 = (b, o) => (b[o] | b[o + 1] << 8 | b[o + 2] << 16 | b[o + 3] << 24) >>> 0;
const u16 = (b, o) => b[o] | b[o + 1] << 8;
const s8 = v => v > 127 ? v - 256 : v;

export function sequenceCount(data, block) { return data[block + 3]; }

export function frameRecord(data, block, seq, index) {
  const base = block + 4;
  const f = base + u32(data, base + 4 * seq) + index * 20;
  return {
    tiles: base + u32(data, f), palettes: base + u32(data, f + 4),
    subanim: base + u32(data, f + 8), oam: base + u32(data, f + 12),
    ticks: u16(data, f + 16), flags: u16(data, f + 18),
  };
}

export function sequenceFrames(data, block, seq) {
  const frames = [];
  for (let i = 0; i < 64; i++) {
    const rec = frameRecord(data, block, seq, i);
    frames.push(rec);
    if (rec.flags & 0x80) break;
  }
  return frames;
}

function oamEntries(data, oamTable, list) {
  let p = oamTable + u32(data, oamTable + 4 * list);
  const out = [];
  for (let n = 0; n < 128; n++, p += 5) {
    if (data[p] === 0xFF && data[p + 1] === 0xFF && data[p + 2] === 0xFF && data[p + 3] === 0xFF && data[p + 4] === 0xFF) break;
    out.push({ tile: data[p], x: s8(data[p + 1]), y: s8(data[p + 2]), size: data[p + 3], shape: data[p + 4] });
  }
  return out;
}

export function subanimFirstList(data, rec) {
  return data[rec.subanim + u32(data, rec.subanim)];
}

// clearFrom: palette entries from this index are left transparent (fillers the game supplies from elsewhere).
// App tints (swap.tint) applied to every colour of every palette of the sprite.
// 'dark' (owner, 6 Dec 2026): Evil karma for a Navi the games give no dark colours (BN6's Link Navis): coloured parts turn
// purple, keeping their lightness a little lower; a part already purple goes to a deeper violet. Greys stay grey, a bit darker.
const TINTS = {
  dark([r, g, b]) {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 510, d = (mx - mn) / 255;
    if (d < 0.12) return [r * 0.85 | 0, g * 0.8 | 0, b * 0.9 | 0];
    let h = mx === r ? ((g - b) / 255 / d) % 6 : mx === g ? (b - r) / 255 / d + 2 : (r - g) / 255 / d + 4; h = (h * 60 + 360) % 360;
    const H = h >= 250 && h <= 330 ? 262 : 285, L = l * 0.82, S = Math.min(1, d / (1 - Math.abs(2 * l - 1) || 1));
    const C = (1 - Math.abs(2 * L - 1)) * S, X = C * (1 - Math.abs((H / 60) % 2 - 1)), m = L - C / 2;
    const [a, bb, cc] = H < 300 ? [X, 0, C] : [C, 0, X];
    return [Math.round((a + m) * 255), Math.round((bb + m) * 255), Math.round((cc + m) * 255)];
  },
};
export function decodeFrame(data, rec, { palette = 0, oamList = subanimFirstList(data, rec), clearFrom = 16, hide = 0, hidden = 0, swap = null } = {}) { // swap: { index: [r, g, b] } replaces colours of the base palette (app recolours) // hide: sprite_setUnk0x2c bits; bit b hides the b-th OAM entry counted from the end (1 = the last) // hidden: an NPC's HiddenOAMPieces word (bn6f NPCCommand_set_sprite: a variation byte << 24); bit 31 − i hides OAM entry i — one NPC sprite carries several overlapping heads and the game shows one
  const tileBytes = u32(data, rec.tiles);
  const tiles = rec.tiles + 4;
  // Each OAM piece adds its own palette offset (high nibble of its 5th byte) to the sprite's palette: the block holds
  // consecutive 16-colour palettes and, e.g., Reflect's pieces use the next one, Shield's the 9th.
  const pals = new Map();
  const colorsFor = k => {
    if (!pals.has(k)) {
      const colors = [], sw = k === palette ? swap : swap?.more?.[k]; // swap.more: { k: { index: [r, g, b] } } recolours the palettes that OAM pieces reach by offset (Bass's cloak: 2)
      for (let i = 0; i < 16; i++) {
        const c = u16(data, rec.palettes + 4 + 2 * (16 * k + i));
        const rgb = [(c & 31) * 255 / 31 | 0, (c >> 5 & 31) * 255 / 31 | 0, (c >> 10 & 31) * 255 / 31 | 0];
        colors.push(sw?.[i] ? sw[i] : swap?.tint && TINTS[swap.tint] ? TINTS[swap.tint](rgb) : rgb);
      }
      pals.set(k, colors);
    }
    return pals.get(k);
  };
  const ents = oamEntries(data, rec.oam, oamList);
  if (!ents.length) return { width: 1, height: 1, originX: 0, originY: 0, rgba: new Uint8ClampedArray(4), ticks: rec.ticks, flags: rec.flags };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const e of ents) {
    const [w, h] = SIZES[e.shape & 3][e.size & 3];
    x0 = Math.min(x0, e.x); y0 = Math.min(y0, e.y); x1 = Math.max(x1, e.x + w); y1 = Math.max(y1, e.y + h);
  }
  const width = x1 - x0, height = y1 - y0;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (const [i, e] of ents.entries()) {
    if (hide & (1 << (ents.length - i))) continue;
    if (hidden && (hidden >>> (31 - i)) & 1) continue;
    const [w, h] = SIZES[e.shape & 3][e.size & 3];
    const hf = e.size & 0x40, vf = e.size & 0x80, colors = colorsFor(palette + (e.shape >> 4)), clear = e.shape >> 4 ? 16 : clearFrom;
    let n = 0;
    for (let ty = 0; ty < h / 8; ty++) for (let tx = 0; tx < w / 8; tx++, n++) {
      const t = tiles + (e.tile + n) * 32;
      if ((e.tile + n) * 32 >= tileBytes) continue;
      for (let py = 0; py < 8; py++) for (let px = 0; px < 8; px++) {
        const byte = data[t + py * 4 + (px >> 1)];
        const v = px & 1 ? byte >> 4 : byte & 15;
        if (!v || v >= clear) continue;
        let X = tx * 8 + px, Y = ty * 8 + py;
        if (hf) X = w - 1 - X;
        if (vf) Y = h - 1 - Y;
        const o = ((e.y - y0 + Y) * width + (e.x - x0 + X)) * 4;
        rgba[o] = colors[v][0]; rgba[o + 1] = colors[v][1]; rgba[o + 2] = colors[v][2]; rgba[o + 3] = 255;
      }
    }
  }
  return { width, height, originX: -x0, originY: -y0, rgba, ticks: rec.ticks, flags: rec.flags };
}

// Resolves a registry entry to the byte array and block offset to decode from.
export function openBlock(rom, entry, lz77) {
  const offset = parseInt(entry.offset, 16);
  if (entry.compression === 'lz77') return { data: lz77(rom, offset), block: 4 };
  return { data: rom, block: offset };
}
