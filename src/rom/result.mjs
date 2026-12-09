// BN6's battle RESULT screen decoded from the ROM (sub_802C34E, asm03_0.s): the 24×18-tile window
// (tiles from VRAM tile 1, palettes 9–11), the delete-time / busting-level digits (tile 0xA0 + 2·digit,
// 8×16, palette 9; S = digit 0xB in palette 10) and the GET DATA pictures (42 tiles, 7×6, palette 12:
// Zenny, HP+ and HP MAX, sub_802BF6C). Offsets in data/registry.json "resultscreen".
const hex = s => parseInt(s, 16);
const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const color = c => [(c & 31) << 3, ((c >> 5) & 31) << 3, ((c >> 10) & 31) << 3];
const readPalette = (rom, o) => Array.from({ length: 16 }, (_, i) => color(u16(rom, o + 2 * i)));

function blit(src, rgba, w, tileOff, px, py, pal, hf = 0, vf = 0) {
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const sx = hf ? 7 - x : x, sy = vf ? 7 - y : y;
    const v = (src[tileOff + sy * 4 + (sx >> 1)] >> ((sx & 1) * 4)) & 15;
    if (!v) continue;
    const p = ((py + y) * w + px + x) * 4, c = pal[v];
    rgba[p] = c[0]; rgba[p + 1] = c[1]; rgba[p + 2] = c[2]; rgba[p + 3] = 255;
  }
}

export function decodeResult(rom, src) {
  const L = src.layout;
  const pals = [0, 1, 2].map(k => readPalette(rom, hex(src.palette) + 32 * k)); // BG palettes 9, 10, 11
  // Character block as the game loads it: window tiles from tile 1, the digit tiles from tile 0xA0.
  const vram = new Uint8Array(0x400 * 32);
  vram.set(rom.subarray(hex(src.tiles), hex(src.tiles) + src.tilesLen), 32);
  vram.set(rom.subarray(hex(src.digits), hex(src.digits) + src.digitsLen), 0xA0 * 32);
  const W = 24, H = 18, win = new Uint8ClampedArray(W * 8 * H * 8 * 4), map = hex(src.tilemap);
  for (let i = 0; i < W * H; i++) {
    const e = u16(rom, map + 2 * i), t = e & 0x3ff, pl = e >> 12;
    if (t >= 0x1D4 || pl < 9 || pl > 11) continue; // 0x1D4+ are the GET DATA text and picture, drawn later
    blit(vram, win, W * 8, t * 32, (i % W) * 8, (i / W | 0) * 8, pals[pl - 9], (e >> 10) & 1, (e >> 11) & 1);
  }
  const digit = (d, pal = 0) => { // 8×16
    const rgba = new Uint8ClampedArray(8 * 16 * 4), t = 0xA0 + 2 * d;
    blit(vram, rgba, 8, t * 32, 0, 0, pals[pal]); blit(vram, rgba, 8, (t + 1) * 32, 0, 8, pals[pal]);
    return { rgba, width: 8, height: 16 };
  };
  const picture = ([tiles, pal]) => { // 56×48, tiles 0x1E8+i in rows of 7 (sub_802C044)
    const P = readPalette(rom, hex(pal)), rgba = new Uint8ClampedArray(56 * 48 * 4);
    for (let i = 0; i < 42; i++) blit(rom, rgba, 56, hex(tiles) + 32 * i, (i % 7) * 8, (i / 7 | 0) * 8, P);
    return { rgba, width: 56, height: 48 };
  };
  return {
    window: { rgba: win, width: W * 8, height: H * 8 },
    digits: Array.from({ length: 10 }, (_, d) => digit(d)), S: digit(0xB, 1),
    pictures: Object.fromEntries(Object.entries(src.pictures).map(([k, v]) => [k, picture(v)])),
    layout: L,
  };
}
