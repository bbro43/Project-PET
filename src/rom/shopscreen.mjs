// BN6's shop screen (ShopControl 0x8046D04), its graphics decoded from the ROM (copyData_804747C's list off_8047494):
// BG palette row 0 (byte_87F0340) and rows 1–6 (byte_87F05A4), tiles comp_87F006C → VRAM 0x6000020 and comp_87F0360 →
// 0x6000800, and the tilemaps (LZ77, a 4-byte size first): the backdrop comp_87F0218 (32 × 32, scrolling), the item
// list window comp_87F04D4 (21 × 12, at tile column [r5+8] − 21: 0 once slid in — sub_8047800) and the ZENNY box
// comp_87F0534 (9 × 5, at column [r5+8] = 21). The app draws the stock, prices and Zenny over them in the game's fonts.
import { lz77 } from './lz77.mjs';

const hex = h => parseInt(h, 16);
const u16 = (b, o) => b[o] | b[o + 1] << 8;
export function decodeShopScreen(rom, src) {
  const S = src?.shopScreen; if (!S) return null;
  const vram = new Uint8Array(0x8000), pal = new Uint16Array(256);
  const t = (at, dst) => { const d = lz77(rom, hex(at)); vram.set(d.subarray(0, Math.min(d.length, vram.length - dst)), dst); };
  t(S.tiles, 0x20); t(S.tiles2, 0x800);
  for (let i = 0; i < 16; i++) pal[i] = u16(rom, hex(S.pal0) + 2 * i);
  for (let i = 0; i < 96; i++) pal[16 + i] = u16(rom, hex(S.pals) + 2 * i);
  const layer = (at, w, h, clear) => {
    const m = lz77(rom, hex(at)), rgba = new Uint8ClampedArray(w * 8 * h * 8 * 4);
    for (let k = 0; k < w * h; k++) {
      const e = u16(m, 4 + 2 * k), tt = e & 0x3ff, hf = e >> 10 & 1, vf = e >> 11 & 1, P = e >> 12;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const c = vram[tt * 32 + y * 4 + (x >> 1)] >> 4 * (x & 1) & 15; if (!c && clear) continue;
        const col = c ? pal[P * 16 + c] : pal[0], o = (((k / w | 0) * 8 + (vf ? 7 - y : y)) * w * 8 + (k % w) * 8 + (hf ? 7 - x : x)) * 4;
        rgba[o] = (col & 31) * 255 / 31; rgba[o + 1] = (col >> 5 & 31) * 255 / 31; rgba[o + 2] = (col >> 10 & 31) * 255 / 31; rgba[o + 3] = 255;
      }
    }
    return { width: w * 8, height: h * 8, rgba };
  };
  return { backdrop: layer(S.backdrop, 32, 32, false), list: layer(S.list, 21, 12, true), zenny: layer(S.zenny, 9, 5, true) };
}
