// BN6's SubChip screen (the PET's SubChip submenu, DispatchSubChipMenu8123F5C), its background decoded from the ROM
// (subchip_initGfx_81243B0): tiles (LZ77) to VRAM 0x6000020 and 0x6003C00, the 30 × 20 tilemap (LZ77, 4-byte size first),
// BG palette rows 0, 11 and 6 (off_8124450, through sub_811FB84 — theme 0 keeps each pointer) and a compressed set from
// row 7. Gregar has its own palettes and addresses (data/registry.json overworld.sources.<id>.subchipScreen).
// The list, counts, HP and description are drawn over it by the app in the game's fonts, where the game puts them:
// the list at tile (2, 6) (sub_81245BC), names in the bold font (sub_81247EC), the description in the thin font (sub_812453C).
import { lz77 } from './lz77.mjs';

const hex = h => parseInt(h, 16);
const u16 = (b, o) => b[o] | b[o + 1] << 8;
export function decodeSubChipScreen(rom, src) {
  const S = src?.subchipScreen; if (!S) return null;
  const vram = new Uint8Array(0x8000), pal = new Uint16Array(256);
  const tiles = (at, dst) => { const d = lz77(rom, hex(at)); vram.set(d.subarray(0, Math.min(d.length, vram.length - dst)), dst); };
  tiles(S.tiles, 0x20); tiles(S.tiles2, 0x3C00);
  for (const [at, row] of S.pals) for (let i = 0; i < 16; i++) pal[row * 16 + i] = u16(rom, hex(at) + 2 * i);
  if (S.palComp) { const d = lz77(rom, hex(S.palComp[0])); for (let i = 0; 2 * i + 1 < d.length && S.palComp[1] * 16 + i < 256; i++) pal[S.palComp[1] * 16 + i] = u16(d, 2 * i); }
  const map = lz77(rom, hex(S.map)), rgba = new Uint8ClampedArray(240 * 160 * 4);
  for (let k = 0; k < 600; k++) {
    const e = u16(map, 4 + 2 * k), t = e & 0x3ff, hf = e >> 10 & 1, vf = e >> 11 & 1, P = e >> 12;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const c = vram[t * 32 + y * 4 + (x >> 1)] >> 4 * (x & 1) & 15, col = c ? pal[P * 16 + c] : pal[0];
      const o = (((k / 30 | 0) * 8 + (vf ? 7 - y : y)) * 240 + (k % 30) * 8 + (hf ? 7 - x : x)) * 4;
      rgba[o] = (col & 31) * 255 / 31; rgba[o + 1] = (col >> 5 & 31) * 255 / 31; rgba[o + 2] = (col >> 10 & 31) * 255 / 31; rgba[o + 3] = 255;
    }
  }
  return { width: 240, height: 160, rgba };
}
// Where the app draws over it (px): the six slots from tile (2, 6), 2 tiles apart; the HP line; the description box.
export const SUBCHIP_SCREEN = { slot: k => ({ x: 16, y: 48 + 16 * k }), hp: { x: 24, y: 16 }, desc: { x: 120, y: 99, dy: 16 } };
