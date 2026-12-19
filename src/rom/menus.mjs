// BN6 menu screens decoded from the ROM: CHIP FOLDER (0x812386C) and FOLDER EDIT (0x8133EC0).
// Each screen's setup runs two of the game's own transfer lists: a palette list (src, variant, dest, size)
// and a decompAndCopyData list (src | 0x80000000 = LZ77, dest, size), read as pointers straight from the ROM
// at the offsets in data/registry.json "menus". The lists fill a small model of VRAM, palette RAM and
// work RAM; the background layers are then drawn from the game's tilemaps (BG1 tiles at 0x6000000,
// BG0 at 0x6008000; screen mode 0x10 of byte_8001618). Compressed blobs start with a 4-byte size word.
import { lz77 } from './lz77.mjs';
import { sequenceFrames, decodeFrame } from './sprite.mjs';

const hex = s => parseInt(s, 16);
const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | b[o + 1] << 8 | b[o + 2] << 16 | b[o + 3] << 24) >>> 0;
const BG_PAL = 0x3001960, OBJ_PAL = 0x3001550; // palette buffers copied to 0x5000000 / 0x5000200

function machine(rom) {
  const m = { vram: new Uint8Array(0x18000), bgpal: new Uint8Array(0x200), objpal: new Uint8Array(0x200), ram: new Map() };
  m.load = (src, dest, size) => {
    const a = (src & 0x7fffffff) - 0x8000000;
    const data = src & 0x80000000 ? lz77(rom, a).subarray(4) : rom.subarray(a, a + size);
    if (dest >= 0x6000000 && dest < 0x6018000) m.vram.set(data.subarray(0, 0x6018000 - dest), dest - 0x6000000);
    else if (dest >= BG_PAL && dest < BG_PAL + 0x200) m.bgpal.set(data.subarray(0, BG_PAL + 0x200 - dest), dest - BG_PAL);
    else if (dest >= OBJ_PAL && dest < OBJ_PAL + 0x200) m.objpal.set(data.subarray(0, OBJ_PAL + 0x200 - dest), dest - OBJ_PAL);
    else m.ram.set(dest, data);
  };
  return m;
}
function runScreen(rom, src) {
  const m = machine(rom);
  for (let k = 0; k < (src.count ?? 4); k++) { // palette list: theme 0 (sub_811FB84 gives the listed palette itself)
    const o = hex(src.palettes) + 16 * k, size = u32(rom, o + 12);
    m.load(u32(rom, o), u32(rom, o + 8), size < 0x1000 ? size : 0x20);
  }
  for (let o = hex(src.data); ; o += 12) {
    const s = u32(rom, o);
    if (!s) break;
    m.load(s, u32(rom, o + 4), u32(rom, o + 8));
  }
  return m;
}
const color = c => [(c & 31) << 3, ((c >> 5) & 31) << 3, ((c >> 10) & 31) << 3];
// Draw a tilemap (u16 entries: tile | hflip 0x400 | vflip 0x800 | palette << 12) into an RGBA buffer.
function drawMap(m, out, W, H, map, w, h, charbase, ox = 0, oy = 0) {
  for (let i = 0; i < w * h; i++) {
    const e = u16(map, 2 * i), t = e & 0x3ff, hf = (e >> 10) & 1, vf = (e >> 11) & 1, pal = (e >> 12) * 32, base = charbase + 32 * t;
    const tx = (ox + i % w) * 8, ty = (oy + (i / w | 0)) * 8;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const sx = hf ? 7 - x : x, sy = vf ? 7 - y : y, v = (m.vram[base + sy * 4 + (sx >> 1)] >> ((sx & 1) * 4)) & 15;
      if (!v) continue;
      const X = tx + x, Y = ty + y;
      if (X >= W || Y >= H) continue;
      const [r, g, b] = color(u16(m.bgpal, pal + 2 * v)), p = (Y * W + X) * 4;
      out[p] = r; out[p + 1] = g; out[p + 2] = b; out[p + 3] = 255;
    }
  }
}
// `n` consecutive 8×8 BG tiles from VRAM offset `at`, side by side, in BG palette `pal`.
function tiles(m, at, n, pal, clear = 0) { // `clear`: an extra colour index left transparent
  const rgba = new Uint8ClampedArray(8 * n * 8 * 4);
  for (let k = 0; k < n; k++) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const v = (m.vram[at + 32 * k + y * 4 + (x >> 1)] >> ((x & 1) * 4)) & 15;
    if (!v || v === clear) continue;
    const [r, g, b] = color(u16(m.bgpal, pal * 32 + 2 * v)), p = (y * 8 * n + 8 * k + x) * 4;
    rgba[p] = r; rgba[p + 1] = g; rgba[p + 2] = b; rgba[p + 3] = 255;
  }
  return { rgba, width: 8 * n, height: 8 };
}
// `n` consecutive 8×8 OBJ tiles (tile index `t` in sprite VRAM 0x6010000) in OBJ palette `pal`.
function objTiles(m, t, n, pal) {
  const rgba = new Uint8ClampedArray(8 * n * 8 * 4);
  for (let k = 0; k < n; k++) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const v = (m.vram[0x10000 + 32 * (t + k) + y * 4 + (x >> 1)] >> ((x & 1) * 4)) & 15;
    if (!v) continue;
    const [r, g, b] = color(u16(m.objpal, pal * 32 + 2 * v)), p = (y * 8 * n + 8 * k + x) * 4;
    rgba[p] = r; rgba[p + 1] = g; rgba[p + 2] = b; rgba[p + 3] = 255;
  }
  return { rgba, width: 8 * n, height: 8 };
}
// A w×h-tile OBJ (1D mapping: tile t + row·w + col) in OBJ palette `pal`.
function objBlock(m, t, w, h, pal) {
  const W = 8 * w, rgba = new Uint8ClampedArray(W * 8 * h * 4);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const one = objTiles(m, t + r * w + c, 1, pal);
    for (let y = 0; y < 8; y++) rgba.set(one.rgba.subarray(y * 32, y * 32 + 32), ((r * 8 + y) * W + c * 8) * 4);
  }
  return { rgba, width: W, height: 8 * h };
}
// Chip descriptions (TextScriptChipDescriptions0 for ids 0–255, TextScriptChipDesc1 for 256+; pointers at 0x8027D50):
// a table of u16 offsets, then one script per chip: control codes, the text in the game charmap (0xE9 = new line), 0xE7 ends it.
const CHARMAP = { 0x98: '-', 0x9A: '=', 0x9B: ':', 0x9C: '%', 0x9D: '?', 0x9E: '+', 0xA2: '!', 0xA3: '&', 0xA4: ',', 0xA6: '.', 0xAC: '/', 0x25: '*' };
function describe(rom, tables, id) {
  const T = hex(tables[id > 255 ? 1 : 0]), i = id & 0xff;
  let o = T + u16(rom, T + 2 * i);
  const lines = [''];
  for (let guard = 0; guard < 200; guard++) {
    const b = rom[o++];
    if (b === 0xE7) break;
    if (b === 0xE8) { o += 3; continue; }
    if (b === 0xF1) { o += 2; continue; }
    if (b === 0xE9) { lines.push(''); continue; }
    if (b >= 0xE4) continue;
    lines[lines.length - 1] += b === 0 ? ' ' : b <= 10 ? String(b - 1) : b <= 0x24 ? String.fromCharCode(54 + b) : b >= 0x26 && b <= 0x3F ? String.fromCharCode(59 + b) : CHARMAP[b] ?? '';
  }
  return lines;
}
// BN5's P.A. recipes (data/registry.json chipdesc5 `recipes`): an LZ77 archive, a 4-byte size then u16 offsets from there, 5
// entries a PA in library order; a chip a line, its code the last character (name padded with spaces, or not: "CannonA").
export function recipes5(rom, at) {
  const d = lz77(rom, hex(at)), u = o => d[o] | d[o + 1] << 8;
  const read = (k, v) => {
    if (4 + 2 * (5 * k + v) + 1 >= d.length) return [];
    let o = 4 + u(4 + 2 * (5 * k + v)); const lines = [''];
    for (let g = 0; g < 200 && o < d.length; g++) {
      const b = d[o++];
      if (b === 0xE6 || b === 0xE7) break;
      if (b === 0xE9) { lines.push(''); continue; }
      if (b >= 0xE4) continue;
      lines[lines.length - 1] += b === 0 ? ' ' : b <= 10 ? String(b - 1) : b <= 0x24 ? String.fromCharCode(54 + b) : b >= 0x26 && b <= 0x3F ? String.fromCharCode(59 + b) : CHARMAP5[b] ?? '';
    }
    return lines.filter(l => l.trim()).map(l => l.slice(0, -1).trimEnd().padEnd(8, ' ') + l.slice(-1));
  };
  return { recipe: read, count: k => { let n = 0; while (n < 5 && read(k, n).length) n++; return n; } };
}
// BN5's descriptions: the same scripts, a few punctuation codes moved (data/registry.json chipdesc5).
const CHARMAP5 = { 0x93: '-', 0x95: '=', 0x96: ':', 0x99: '+', 0x9D: '!', 0xA0: '&', 0xA1: ',', 0xA6: "'", 0xA9: '/', 0x25: '*' };
export function describe5(rom, tables, id) {
  const T = hex(tables[id > 255 ? 1 : 0]), i = id & 0xff;
  let o = T + u16(rom, T + 2 * i);
  const lines = [''];
  for (let guard = 0; guard < 200; guard++) {
    const b = rom[o++];
    if (b === 0xE7) break;
    if (b === 0xE8) { o += 3; continue; }
    if (b === 0xF1) { o += 2; continue; }
    if (b === 0xE9) { lines.push(''); continue; }
    if (b >= 0xE4) continue;
    lines[lines.length - 1] += b === 0 ? ' ' : b <= 10 ? String(b - 1) : b <= 0x24 ? String.fromCharCode(54 + b) : b >= 0x26 && b <= 0x3F ? String.fromCharCode(59 + b) : CHARMAP5[b] ?? '';
  }
  return lines;
}
// BN4's descriptions (data/registry.json chipdesc4): 0xE5 ends a script, 0xE8 is a new line, 0xE6 / 0xE7 take one byte and 0xF0
// two; letters and digits as BN5's, its own punctuation codes.
const CHARMAP4 = { 0x40: '-', 0x42: '=', 0x43: ':', 0x46: '+', 0x4A: '!', 0x4B: '&', 0x4C: ',', 0x4E: '.', 0x51: "'", 0x54: '/', 0x25: '*' };
export function describe4(rom, tables, id) {
  const T = hex(tables[id > 255 ? 1 : 0]), i = id & 0xff;
  let o = T + u16(rom, T + 2 * i);
  const lines = [''];
  for (let guard = 0; guard < 200; guard++) {
    const b = rom[o++];
    if (b === 0xE5) break;
    if (b === 0xE6 || b === 0xE7) { o += 1; continue; }
    if (b === 0xF0) { o += 2; continue; }
    if (b === 0xE8) { lines.push(''); continue; }
    if (b >= 0xE4) continue;
    lines[lines.length - 1] += b === 0 ? ' ' : b <= 10 ? String(b - 1) : b <= 0x24 ? String.fromCharCode(54 + b) : b >= 0x26 && b <= 0x3F ? String.fromCharCode(59 + b) : CHARMAP4[b] ?? '';
  }
  return lines.filter((l, k) => l || k < lines.length - 1);
}
// BN1-3 descriptions (data/registry.json chipdesc3 / 2 / 1): archives of 16-bit offsets (ids 0-255, 256+); a script ends at
// 0xE7 (BN3 / BN2 also 0xEB); 0xE8 is a new line; 0xEC, 0xF1 + 1 byte (BN3 / BN2) and 0xE5 + 1 byte (BN1 punctuation) are
// text commands; letters at src.letters [A, a], digits 1-10 = 0-9. Punctuation from the wording (visual-candidate).
export function describeOld(rom, src, id) {
  const T = hex(src.descriptions[id > 255 ? 1 : 0]), i = id & 0xff, [A, a] = src.letters, P = src.punct || {};
  let o = T + u16(rom, T + 2 * i);
  const lines = [''];
  for (let guard = 0; guard < 200; guard++) {
    const b = rom[o++];
    if (b === 0xE7 || b === 0xEB) break;
    if (b === 0xE8) { lines.push(''); continue; }
    if (b === 0xF1 || b === 0xF2) { o += 1; continue; }
    if (b === 0xE5) { const c = rom[o++]; lines[lines.length - 1] += P['e5:' + c] ?? ''; continue; }
    if (b >= 0xE4) continue;
    lines[lines.length - 1] += b === 0 ? ' ' : b <= 10 ? String(b - 1) : b >= A && b < A + 26 ? String.fromCharCode(65 + b - A) : b >= a && b < a + 26 ? String.fromCharCode(97 + b - a) : P[b] ?? '';
  }
  return lines.map(l => l.trim()).filter((l, k, L) => l || k < L.length - 1);
}
const layer = (m, W, H, parts) => { const rgba = new Uint8ClampedArray(W * H * 4); for (const p of parts) drawMap(m, rgba, W, H, ...p); return { rgba, width: W, height: H }; };
const sprite = (buf, seq = 0) => sequenceFrames(buf, 0, seq).map(rec => decodeFrame(buf, rec));

const TEXT_CHARS = { ' ': 0, '*': 0x25, '-': 0x98, '=': 0x9A, ':': 0x9B, '%': 0x9C, '?': 0x9D, '+': 0x9E, '!': 0xA2, '&': 0xA3, ',': 0xA4, '.': 0xA6, '/': 0xAC, "'": 0xA9, '"': 0xAA };
// STATUS (HandleMegaManStatusMenu8126B4C → sub_8126B6C): palette list off_8127160 (2 entries) and decompAndCopyData list
// byte_8127188; screen mode 0x1A (byte_8001618): BG1 frame, BG2 the two pages (64 columns: MegaMan page at 0, Folder page
// at 32; sub_8127060), BG0 the chatbox (tiles 0x600DC80, palette 15). OBJ: HP digits at 0x6011400 (palette 9) and the
// page arrows (tiles 0x24E–0x250, palette 12).
function decodeStatus(rom, src) {
  const m = runScreen(rom, { ...src, count: 2 });
  const chat = hex(src.chatbox.gfx), chatMap = rom.subarray(hex(src.chatbox.map), hex(src.chatbox.map) + 0x1E0);
  m.vram.set(rom.subarray(chat, chat + 0x280), 0xDC80);                     // chatbox_runScript_803FD9C: byte_86BFBA0 → 0x600DC80
  m.bgpal.set(rom.subarray(hex(src.chatbox.palette), hex(src.chatbox.palette) + 0x20), 15 * 32); // byte_86BFE20 → BG palette 15
  const page = layer(m, 512, 96, [
    [m.ram.get(0x201D520), 12, 8, 0, 1, 4],    // MegaMan box (unk_201D520, 12×8 at (1, 4))
    [m.ram.get(0x201CF20), 14, 10, 0, 15, 2],  // BUSTER (unk_201CF20, 14×10 at (15, 2))
    [m.ram.get(0x201D120), 14, 10, 0, 34, 2],  // FOLDER (unk_201D120, at (0x22, 2))
    [m.ram.get(0x201D320), 13, 10, 0, 48, 2],  // PROGRAM (unk_201D320, at (0x30, 2))
  ]);
  const glyph = t => { const a = objTiles(m, 0xA0 + t, 1, 9), b = objTiles(m, 0xA1 + t, 1, 9), rgba = new Uint8ClampedArray(8 * 16 * 4); rgba.set(a.rgba, 0); rgba.set(b.rgba, 8 * 8 * 4); return { rgba, width: 8, height: 16 }; };
  // Text (sub_8127578 / sub_8127580 → renderTextGfx 0x8045F8C): 8×16 glyphs per character code, 8 px apart, in BG palette 7
  // (the text maps byte_8126930 … use palette 7). BUSTER lines use dword_86B7AE0 (bold), FOLDER / PROGRM dword_86A5D60 (thin).
  // The chatbox prints with byte_86ACD60 (sub_3006F8C): 0x60 bytes a glyph, 12 rows of 16 px, advance byte_8043CA4[code].
  const F = src.fonts, code = ch => ch >= '0' && ch <= '9' ? 1 + (ch.charCodeAt(0) - 48) : ch >= 'A' && ch <= 'Z' ? 0x0B + ch.charCodeAt(0) - 65 : ch >= 'a' && ch <= 'z' ? 0x26 + ch.charCodeAt(0) - 97 : TEXT_CHARS[ch] ?? 0;
  const mono = (base, str) => {
    const w = Math.max(1, 8 * str.length), rgba = new Uint8ClampedArray(w * 16 * 4);
    [...str].forEach((ch, i) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
      const o = base + 64 * code(ch) + (y >> 3) * 32 + (y & 7) * 4 + (x >> 1), v = (rom[o] >> ((x & 1) * 4)) & 15;
      if (!v) continue;
      const [r, g, b] = color(u16(m.bgpal, 7 * 32 + 2 * v)), p = (y * w + 8 * i + x) * 4; rgba[p] = r; rgba[p + 1] = g; rgba[p + 2] = b; rgba[p + 3] = 255;
    } });
    return { rgba, width: w, height: 16 };
  };
  const chatText = (str, ink) => { // ink: the chatbox's text colour (palette 15 entry 2; the glyphs are 1 = ink)
    const widths = [...str].map(ch => rom[hex(F.chatWidth) + code(ch)]), w = Math.max(1, widths.reduce((a, b) => a + b, 0)), rgba = new Uint8ClampedArray(w * 12 * 4);
    const [r, g, b] = color(u16(m.bgpal, 15 * 32 + 2 * ink));
    let X = 0;
    [...str].forEach((ch, i) => { const base = hex(F.chat) + 0x60 * code(ch); for (let y = 0; y < 12; y++) for (let x = 0; x < widths[i]; x++) {
      const v = (rom[base + 8 * y + (x >> 1)] >> ((x & 1) * 4)) & 15;
      if (!v) continue;
      const p = (y * w + X + x) * 4; rgba[p] = r; rgba[p + 1] = g; rgba[p + 2] = b; rgba[p + 3] = 255;
    } X += widths[i]; });
    return { rgba, width: w, height: 12 };
  };
  return {
    bold: str => mono(hex(F.bold), str), thin: str => mono(hex(F.thin), str), chat: str => chatText(str, 2),
    frame: layer(m, 240, 160, [[m.ram.get(0x201BA20), 30, 20, 0]]),
    pages: page,
    chatbox: layer(m, 240, 64, [[chatMap, 30, 8, 0x8000]]),
    hpDigits: [...Array.from({ length: 10 }, (_, d) => glyph(2 + 2 * d)), glyph(22)], // 0–9 then '/' (top tile, bottom tile)
    hpBox: { left: glyph(0), fill: glyph(24) },
    pageArrow: [0x250, 0x24F, 0x24E].map(t => objBlock(m, t, 1, 1, 12)),
    cursor: src.chatbox.cursor ? chatCursor(rom, src.chatbox) : null,
  };
}
// F33: the games' selection cursor — the green arrow the chatbox draws beside a Yes / No or other option (chatbox_ED_select_8040944:
// byte_86A48C0, three 16×16 frames of 0x80 bytes shown 6 frames each, OBJ palette 14 = dword_86A5500, copy_8002668). The title
// screen's NEW GAME / CONTINUE cursor is the same graphic (startScreen_initGfx_802FCC0 loads byte_86A48C0 with dword_86A5500).
function chatCursor(rom, C) {
  const gfx = hex(C.cursor), pal = hex(C.cursorPalette);
  return [0, 1, 2].map(f => { const rgba = new Uint8ClampedArray(16 * 16 * 4);
    for (let t = 0; t < 4; t++) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const v = (rom[gfx + f * 0x80 + t * 32 + y * 4 + (x >> 1)] >> ((x & 1) * 4)) & 15; if (!v) continue;
      const [r, g, b] = color(u16(rom, pal + 2 * v)), p = (((t >> 1) * 8 + y) * 16 + (t & 1) * 8 + x) * 4; rgba[p] = r; rgba[p + 1] = g; rgba[p + 2] = b; rgba[p + 3] = 255;
    }
    return { rgba, width: 16, height: 16 }; });
}

// LIBRARY (HandleLibraryMenu8124B3C, set up by sub_8124B5C → sub_8125280): frame eTextScript201BA20 (30×20) and the wide panel
// eTextScript201BF20 (0x5B×0x11 at tile column 11, row 2; one page every 18 tiles). The list is drawn in BG tiles: an 8×16 font
// at tile 0x200 + 2 × character code (top, bottom; sub_81263D0, palette 0xA; 0xB for chips seen in a link battle), the rarity
// stars at tile 0x340 + 3 × ChipData +5 (sub_8126494, palette 8, the row's bottom half).
function decodeLibrary(rom, lsrc, fonts) {
  const m = runScreen(rom, lsrc);
  const bold = (str, obj = null, font = 'bold') => { // renderTextGfx with dword_86B7AE0 (page labels, P.A. recipes) or dword_86A5D60 (thin); BG palette 0xA, or OBJ palette `obj`
    const base = hex(fonts[font]), w = Math.max(1, 8 * str.length), rgba = new Uint8ClampedArray(w * 16 * 4);
    [...str].forEach((ch, i) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
      const o = base + 64 * code(ch) + (y >> 3) * 32 + (y & 7) * 4 + (x >> 1), v = (rom[o] >> ((x & 1) * 4)) & 15;
      if (!v) continue;
      const [r, g, b] = obj == null ? color(u16(m.bgpal, 0xA * 32 + 2 * v)) : color(u16(m.objpal, obj * 32 + 2 * v)), p = (y * w + 8 * i + x) * 4; rgba[p] = r; rgba[p + 1] = g; rgba[p + 2] = b; rgba[p + 3] = 255;
    } });
    return { rgba, width: w, height: 16 };
  };
  // P.A. recipes (unk_2028000, loaded by the data list): 5 entries a PA (ChipData 0x140 + k → entries 5k … 5k + 4), one line a
  // chip ("Name" padded to 8, then the code), 0xE9 between lines, 0xE6 ends an entry (sub_8119EEC renders entry 5k + variant).
  const arc = m.ram.get(0x2028000), RCH = { 0x98: '-', 0x9E: '+', 0x9D: '?', 0xA6: '.', 0x25: '*' };
  const recipe = (k, v = 0) => {
    if (!arc) return [];
    let o = u16(arc, 2 * (5 * k + v)); const lines = [''];
    for (let g = 0; g < 200 && o < arc.length; g++) {
      const b = arc[o++];
      if (b === 0xE6 || b === 0xE7) break;
      if (b === 0xE9) { lines.push(''); continue; }
      if (b >= 0xE4) continue;
      lines[lines.length - 1] += b === 0 ? ' ' : b <= 10 ? String(b - 1) : b <= 0x24 ? String.fromCharCode(54 + b) : b >= 0x26 && b <= 0x3F ? String.fromCharCode(59 + b) : b === 0x43 ? 'SP' : RCH[b] ?? '';
    }
    return lines.filter(l => l.trim());
  };
  const glyph = (c, pal) => { const a = tiles(m, 32 * (0x200 + 2 * c), 1, pal), b = tiles(m, 32 * (0x201 + 2 * c), 1, pal), rgba = new Uint8ClampedArray(8 * 16 * 4); rgba.set(a.rgba, 0); rgba.set(b.rgba, 8 * 8 * 4); return { rgba, width: 8, height: 16 }; };
  const code = ch => ch >= '0' && ch <= '9' ? 1 + (ch.charCodeAt(0) - 48) : ch >= 'A' && ch <= 'Z' ? 0x0B + ch.charCodeAt(0) - 65 : ch >= 'a' && ch <= 'z' ? 0x26 + ch.charCodeAt(0) - 97 : TEXT_CHARS[ch] ?? 0;
  return {
    frame: layer(m, 240, 160, [[m.ram.get(0x201BA20), 30, 20, 0]]),
    panel: layer(m, 0x5B * 8, 0x11 * 8, [[m.ram.get(0x201BF20), 0x5B, 0x11, 0]]),
    glyph, code, bold, recipe,
    cards: [0x2024C00, 0x2026C00].map(a => [0, 1, 2, 3].map(q => { try { return sprite(m.ram.get(a), q)[0] ?? null; } catch { return null; } })),
    // the P.A. card frame with its "Combo k/N" digits: sprite_setUnk0x2c hides OAM entries by bit, bit b = the b-th entry from
    // the end. Bits 1–6 are the denominator digits 5…0 (sub_811A29C: 0x7E set, 0x40 >> N cleared; N = byte_8124B1C[PA]), bits
    // 6–12 the numerator's 6…0 (sub_811A2EC: 0x1FC0 set, 0x1000 >> k cleared; k = the recipe shown + 1)
    paFrame: (n, k) => { const buf = m.ram.get(0x2024C00), rec = sequenceFrames(buf, 0, 0)[0]; return decodeFrame(buf, rec, { hide: (0x7E & ~(0x40 >> n)) | (0x1FC0 & ~(0x1000 >> k)) }); },
    recipes: k => rom[hex(lsrc.recipeCounts) + k],
    stars: Array.from({ length: 5 }, (_, r) => tiles(m, 32 * (0x340 + 3 * r), 3, 8)),
  };
}

export function decodeMenus(rom, src) {
  const cf = runScreen(rom, src.chipFolder), fe = runScreen(rom, src.folderEdit);
  return {
    library: src.library ? decodeLibrary(rom, src.library, src.status.fonts) : null,
    status: src.status ? decodeStatus(rom, src.status) : null,
    // CHIP FOLDER: frame (eTextScript201BA20, 30×20) + folder panel (201BF20, 20×13 at column 9, row 6), BG1
    chipFolder: layer(cf, 240, 160, [[cf.ram.get(0x201BA20), 30, 20, 0], [cf.ram.get(0x201BF20), 20, 13, 0, 9, 6]]),
    // FOLDER EDIT: frame (unk_201CA20, 30×20) and the wide panel (unk_2020A20, 60×17 from row 2; the Pack page is 240 px to the right)
    folderEdit: layer(fe, 240, 160, [[fe.ram.get(0x201CA20), 30, 20, 0]]),
    folderPanel: layer(fe, 480, 136, [[fe.ram.get(0x2020A20), 60, 17, 0]]),
    sortMenu: layer(fe, 64, 136, [[fe.ram.get(0x203486C), 8, 17, 0x8000]]), // BG0, column 2 (folder page) or 21 (Pack)
    card: sprite(fe.ram.get(0x2024A20))[0],   // the chip card (OBJ, own palette)
    // small row numbers: BG tiles 16–25 (0–9) and 26–27 ("MB") from 0x6006800, palette 9 (yellow digits, white MB)
    // Regular memory number (sub_812053C, tile 0x160 palette 8): digits 0x161–0x16A, "MB" 0x16C–0x16D
    regDigits: Array.from({ length: 10 }, (_, d) => objTiles(fe, 0x161 + d, 1, 8)),
    regMB: objTiles(fe, 0x16C, 2, 8),
    // cursor (byte_81331F4: tiles 0x240 / 0x244 / 0x248, palette 12, 16×16, 6 frames each) and the page arrow
    // (byte_81331EC: tiles 0x250 / 0x24F / 0x24E, 8×8; flipped on the Pack side), both drawn by sub_811FAF4
    countBox: sprite(fe.ram.get(0x2034B6C), 0)[2], // the 30/30 box (object type 0xD, sub_8117BE8): last frame of its opening, at (212,12)
    scrollThumb: objBlock(fe, 0x24C, 1, 2, 12),    // list scroll thumb (sub_8134558: tile 0xC24C, 8×16)
    cursor: [0x240, 0x244, 0x248].map(t => objBlock(fe, t, 2, 2, 12)),
    pageArrow: [0x250, 0x24F, 0x24E].map(t => objBlock(fe, t, 1, 1, 12)),
    regFrame: sprite(fe.ram.get(0x203526C), 0)[0],
    tagFrame: sprite(fe.ram.get(0x203526C), 1)[0], // REG frame (seq 0; seq 1 is TAG), drawn round the Regular chip's row
    smallDigits: Array.from({ length: 10 }, (_, d) => tiles(fe, 0x6800 + 32 * (16 + d), 1, 9, 13)),
    mbLabel: tiles(fe, 0x6800 + 32 * 26, 2, 9, 13),
    describe: src.descriptions ? id => describe(rom, src.descriptions, id) : null,
  };
}

export function buildMenus(rom, src) {
  const d = decodeMenus(rom, src);
  const canvas = f => { const c = document.createElement('canvas'); c.width = f.width; c.height = f.height; c.getContext('2d').putImageData(new ImageData(f.rgba, f.width, f.height), 0, 0); return c; };
  return {
    chipFolder: canvas(d.chipFolder), folderEdit: canvas(d.folderEdit), folderPanel: canvas(d.folderPanel), sortMenu: canvas(d.sortMenu),
    card: { image: canvas(d.card), originX: d.card.originX, originY: d.card.originY },
    countBox: { image: canvas(d.countBox), originX: d.countBox.originX, originY: d.countBox.originY }, scrollThumb: canvas(d.scrollThumb),
    cursor: d.cursor.map(canvas), pageArrow: d.pageArrow.map(canvas),
    regDigits: d.regDigits.map(canvas), regMB: canvas(d.regMB),
    tagFrame: { image: canvas(d.tagFrame), originX: d.tagFrame.originX, originY: d.tagFrame.originY },
    regFrame: { image: canvas(d.regFrame), originX: d.regFrame.originX, originY: d.regFrame.originY },
    smallDigits: d.smallDigits.map(canvas), mbLabel: canvas(d.mbLabel),
    status: d.status ? { text: (cache => (kind, str) => cache.get(kind + str) ?? (cache.set(kind + str, canvas(d.status[kind](str))), cache.get(kind + str)))(new Map()), frame: canvas(d.status.frame), pages: canvas(d.status.pages), chatbox: canvas(d.status.chatbox), hpDigits: d.status.hpDigits.map(canvas), hpBox: { left: canvas(d.status.hpBox.left), fill: canvas(d.status.hpBox.fill) }, selCursor: d.status.cursor ? d.status.cursor.map(canvas) : null, pageArrow: d.status.pageArrow.map(canvas) } : null,
    describe: d.describe ? (cache => id => cache.get(id) ?? (cache.set(id, d.describe(id)), cache.get(id)))(new Map()) : null,
    library: d.library ? (L => { const font = [new Map(), new Map()]; // the 8×16 list font, palettes 0xA (white) and 0xB (cyan)
      const ch = (c, k) => font[k].get(c) ?? (font[k].set(c, canvas(L.glyph(c, 0xA + k))), font[k].get(c));
      const bolds = new Map(), sp = f => f && f.width > 0 && f.height > 0 && { image: canvas(f), originX: f.originX, originY: f.originY };
      return { frame: canvas(L.frame), panel: canvas(L.panel), stars: L.stars.map(canvas), recipe: L.recipe,
        cards: L.cards.map(a => a.map(sp)),
        recipes: L.recipes, paFrame: (fr => (n, k) => fr.get(n * 8 + k) ?? (fr.set(n * 8 + k, sp(L.paFrame(n, k))), fr.get(n * 8 + k)))(new Map()),
        bold(g, str, x, y, obj = null, font = 'bold') { const k = `${font}|${obj}|${str}`; if (!bolds.has(k)) bolds.set(k, canvas(L.bold(str, obj, font))); g.drawImage(bolds.get(k), x, y); },
        text(g, str, x, y, k = 0) { [...str].forEach((c, i) => g.drawImage(ch(L.code(c), k), x + 8 * i, y)); } };
    })(d.library) : null,
  };
}
