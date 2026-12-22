// F121: BN6's connection scene (ho_jackIn 0x80341B6), decoded from the ROM: decompJackInAnimationGfx 0x8034314 loads the
// tunnel's tiles (LZ77, to VRAM 0x6000020) and its 32 × 20 tilemap (LZ77, a 4-byte size first); sub_80343B0 turns through
// seven palettes, 2 frames each, for the 0x50 frames between its fades. (The scene's fifteen small sprites, comp_86C33B4,
// are not drawn.)
import { lz77 } from './lz77.mjs';
const hex = h => parseInt(h, 16), u16 = (b, o) => b[o] | b[o + 1] << 8;
export const JACK_IN = { hold: 0x50, step: 2, song: 0x0F /* SONG_TRANSMISSION */, throwSound: 0xB7, plugSound: 0x77 };
export function decodeJackIn(rom, src) {
  const S = src?.jackInScene; if (!S) return null;
  const T = lz77(rom, hex(S.tiles)).subarray(4), M = lz77(rom, hex(S.map)).subarray(4), out = [];
  for (let p = 0; p < 7; p++) {
    const pal = Array.from({ length: 16 }, (_, i) => { const c = u16(rom, hex(S.pal) + 32 * p + 2 * i); return [(c & 31) * 255 / 31 | 0, (c >> 5 & 31) * 255 / 31 | 0, (c >> 10 & 31) * 255 / 31 | 0, 255]; });
    const img = new Uint8ClampedArray(240 * 160 * 4);
    for (let k = 0; k < 640; k++) { if (k % 32 >= 30) continue; const e = u16(M, 2 * k), n = (e & 1023) - 1, hf = e >> 10 & 1, vf = e >> 11 & 1;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const c = n < 0 ? 0 : T[n * 32 + y * 4 + (x >> 1)] >> 4 * (x & 1) & 15; img.set(pal[c], (((k / 32 | 0) * 8 + (vf ? 7 - y : y)) * 240 + (k % 32) * 8 + (hf ? 7 - x : x)) * 4); } }
    out.push({ width: 240, height: 160, rgba: img });
  }
  return out;
}
