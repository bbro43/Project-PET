// BN6's START-button PET menu, decoded from the ROM (bn6f disassembly: sub_811EC68 loads it, CopyBackgroundTiles_PET_811EF70
// draws the frame, CopyBackgroundTiles_onNaviSelect_811F54C draws the buttons, sub_811F11C colours them).
//   tiles   : 0x340 bytes to VRAM 0x600D000 (tile 0x280 on) then 0xB40 bytes to 0x600D340, 4bpp, uncompressed
//   palettes: two 16-colour rows (BG palettes 14 and 15); each version has its own colours
//   tilemap : PET_Gfx_tileIds, 744 entries — a 30 × 20 screen frame, then 8 buttons of 9 × 2
// The buttons share palette 15: button k's fill is colour 5 + k. The game sets the cursor's button to 0x7BFE and the
// others to 0x537F (Comm and Save to 0x5A7A while they're disabled) — Falzar's values; Gregar uses 0x4B8D / 0x52AB.
export const PET_BUTTONS = ['ChipFolder', 'SubChip', 'Library', 'MegaMan', 'E-Mail', 'KeyItem', 'Comm', 'Save'];
export const PET_COLORS = { normal: 0x537f, cursor: 0x7bfe, disabled: 0x5a7a }; // Falzar's; each version's own are read from src.petColors
// Button k sits at tile column 4, row 3 + 2k (CopyBackgroundTiles_onNaviSelect_811F54C).
export const PET_BUTTON_AT = k => ({ x: 4 * 8, y: (3 + 2 * k) * 8 });

const hex = v => parseInt(v, 16);
const rgb = v => [(v & 31) * 255 / 31 | 0, (v >> 5 & 31) * 255 / 31 | 0, (v >> 10 & 31) * 255 / 31 | 0];
const u16 = (rom, o) => rom[o] | rom[o + 1] << 8;

export function decodePetMenu(rom, src) {
  const tiles = new Uint8Array(0x340 + 0xb40);
  tiles.set(rom.subarray(hex(src.petTiles), hex(src.petTiles) + 0x340), 0);
  tiles.set(rom.subarray(hex(src.petTiles2), hex(src.petTiles2) + 0xb40), 0x340);
  const pals = { 14: [], 15: [] };
  for (let i = 0; i < 16; i++) { pals[14].push(u16(rom, hex(src.petPal) + 2 * i)); pals[15].push(u16(rom, hex(src.petPal) + 0x20 + 2 * i)); }
  const colors = src.petColors ? { cursor: u16(rom, hex(src.petColors)), normal: u16(rom, hex(src.petColors) + 4), disabled: u16(rom, hex(src.petColors) + 8) } : PET_COLORS;
  const map = []; for (let i = 0; i < 744; i++) map.push(u16(rom, hex(src.petMap) + 2 * i));
  // Draw tilemap entries into an RGBA image; `pal15` overrides palette 15 (the button colours).
  const paint = (img, w, entries, cols, pal15) => {
    entries.forEach((e, k) => {
      const t = (e & 0x3ff) - 0x280, hf = e >> 10 & 1, vf = e >> 11 & 1, P = (e >> 12) === 15 ? pal15 : pals[14];
      if (t < 0 || t * 32 >= tiles.length) return;
      const tx = (k % cols) * 8, ty = Math.floor(k / cols) * 8;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const c = tiles[t * 32 + y * 4 + (x >> 1)] >> 4 * (x & 1) & 15; if (!c) continue;
        const [r, g, b] = rgb(P[c]), o = ((ty + (vf ? 7 - y : y)) * w + tx + (hf ? 7 - x : x)) * 4;
        img[o] = r; img[o + 1] = g; img[o + 2] = b; img[o + 3] = 255;
      }
    });
  };
  const frame = new Uint8ClampedArray(240 * 160 * 4); paint(frame, 240, map.slice(0, 600), 30, pals[15]);
  const button = (k, state) => {
    const pal = pals[15].slice(); pal[5 + k] = colors[state];
    const img = new Uint8ClampedArray(72 * 16 * 4); paint(img, 72, map.slice(600 + k * 18, 618 + k * 18), 9, pal);
    return { width: 72, height: 16, rgba: img };
  };
  return { frame: { width: 240, height: 160, rgba: frame }, button };
}
