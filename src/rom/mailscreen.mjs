// F117: BN6's E-Mail screen (the PET menu's E-Mail, HandleEmailMenu 0x81279F8), decoded from the ROM. sub_8127CB8 loads it:
// background tiles (LZ77) to VRAM 0x6000020 and the 30 × 20 tilemap (4-byte size first), BG palette rows 0, 6 (compressed),
// 7, 8 and 9 (sub_811FB84, theme 0); sprite tiles: five envelope icons from 0x6014200 (tile 0x210 + 4 × kind, palette 10), the
// NEW mark's two frames from 0x6014600 (0x230 / 0x232, palette 11), the cursor's three from 0x6014800 (0x240 / 0x244 / 0x248,
// palette 12) and the scroll handle at 0x6014980 (0x24C). MegaMan's line in the chatbox: script 0 with new mail, 1 to pick one,
// 2 with none (CompText86D0460). Gregar's copies were matched byte for byte (its palettes hold its own colours, at the same
// distance as the SubChip screen's).
import { lz77 } from './lz77.mjs';
import { archive, readPages } from './subchips.mjs';

const hex = h => parseInt(h, 16), u16 = (b, o) => b[o] | b[o + 1] << 8;
const rgb = c => [(c & 31) * 255 / 31 | 0, (c >> 5 & 31) * 255 / 31 | 0, (c >> 10 & 31) * 255 / 31 | 0];
// Rows (sub_81281E0, sub_81280DC, sub_8128280, sub_8127F54): four on screen, 16 px apart from y 24 — icon x 24, first text x 40
// (11 tiles), second text x 136 (8 tiles), the NEW mark x 23, the cursor x 14; the scroll handle x 225 from y 20.
export const MAIL_SCREEN = { rows: 4, row: k => 24 + 16 * k, icon: 24, first: 40, firstW: 88, second: 136, secondW: 64, isNew: 23, cursor: 14, bar: { x: 225, y: 20, h: 53 } };

export function decodeMailScreen(rom, src) {
  const S = src?.mailScreen; if (!S) return null;
  const pal = new Uint16Array(256), vram = new Uint8Array(0x8000), put = (row, b, o = 0) => { for (let i = 0; i < 16; i++) pal[row * 16 + i] = u16(b, o + 2 * i); };
  const t = lz77(rom, hex(S.tiles)); vram.set(t.subarray(4, Math.min(t.length, 4 + vram.length - 0x20)), 0x20);
  put(0, rom, hex(S.pal0)); put(6, lz77(rom, hex(S.pal6)), 4); put(7, rom, hex(S.pal7)); put(8, rom, hex(S.pal8)); put(9, rom, hex(S.pal9));
  const map = lz77(rom, hex(S.map)), back = new Uint8ClampedArray(240 * 160 * 4);
  for (let k = 0; k < 600; k++) {
    const e = u16(map, 4 + 2 * k), n = e & 0x3ff, hf = e >> 10 & 1, vf = e >> 11 & 1, P = e >> 12;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const c = vram[n * 32 + y * 4 + (x >> 1)] >> 4 * (x & 1) & 15, o = (((k / 30 | 0) * 8 + (vf ? 7 - y : y)) * 240 + (k % 30) * 8 + (hf ? 7 - x : x)) * 4;
      back.set([...rgb(c ? pal[P * 16 + c] : pal[0]), 255], o);
    }
  }
  const sprites = (at, palAt, wide, high, count, raw = false) => { // `count` sprites of wide × high tiles, one after another (1D mapping)
    const d = lz77(rom, hex(at)), p = raw ? rom.subarray(hex(palAt), hex(palAt) + 32) : lz77(rom, hex(palAt)).subarray(4), out = [];
    for (let k = 0; k < count; k++) { const img = new Uint8ClampedArray(wide * high * 256);
      for (let q = 0; q < wide * high; q++) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const c = d[4 + (k * wide * high + q) * 32 + y * 4 + (x >> 1)] >> 4 * (x & 1) & 15; if (!c) continue;
        img.set([...rgb(u16(p, 2 * c)), 255], ((q / wide | 0) * 8 + y) * wide * 32 + ((q % wide) * 8 + x) * 4); }
      out.push({ width: wide * 8, height: high * 8, rgba: img }); }
    return out; };
  const A = archive(rom, S.prompt, true), prompt = i => readPages(A.d, A.at(i), A.end(i))[0] || null;
  return { back: { width: 240, height: 160, rgba: back }, icons: sprites(S.icons, S.iconPal, 2, 2, 5), isNew: sprites(S.isNew, S.newPal, 2, 1, 2), cursor: sprites(S.cursor, S.cursorPal, 2, 2, 3, true), bar: sprites(S.bar, S.cursorPal, 1, 2, 1, true)[0],
    text: { unread: rgbs(pal, 7), read: rgbs(pal, 8), second: rgbs(pal, 9) } /* colour 1 ink, 2 shadow; sub_812818C: row 7 while unread (flag 0x1D20 + n), 8 once read */, prompts: { isNew: prompt(0), pick: prompt(1), none: prompt(2) } };
}
const rgbs = (pal, row) => Array.from({ length: 16 }, (_, i) => rgb(pal[row * 16 + i]));
