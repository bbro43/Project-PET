// BN5 / BN4 emotion-window Soul faces, decoded on the player's device from the imported ROMs (data/registry.json
// emotionsouls). In Soul Unison the face function (BN5 0x801AF70, BN4 0x8016A20) returns 4 + the Soul's slot in its version
// (faces 5–10); the window code (BN5 0x8019614 TP, TC 8 bytes earlier; BN4 0x8014B78) copies that face's 8 tiles from
// `faces` + 0x100 × (face − 5) and a 4-tile side piece (the Soul turns left: `side` + 0x80 × (N − turns)), palette
// `palettes` + 32 × face (BN5: + 0x160 for the dark set while Chaos is on, 0x80125F6). Same 48 × 16 window as BN6's.
const u16 = (rom, o) => rom[o] | rom[o + 1] << 8;
const color = v => [(v & 31) << 3, (v >> 5 & 31) << 3, (v >> 10 & 31) << 3];
function window(rom, src, slot, dark) {
  const hex = h => parseInt(h, 16), rgba = new Uint8ClampedArray(48 * 16 * 4), face = 5 + slot;
  const pal = Array.from({ length: 16 }, (_, i) => color(u16(rom, hex(src.palettes) + 32 * face + (dark ? 0x160 : 0) + 2 * i)));
  const put = (tile, px, py) => { for (let i = 0; i < 32; i++) for (let k = 0; k < 2; k++) {
    const c = (rom[tile + i] >> (4 * k)) & 15; if (!c) continue;
    const p = ((py + (i >> 2)) * 48 + px + (i & 3) * 2 + k) * 4; [rgba[p], rgba[p + 1], rgba[p + 2]] = pal[c]; rgba[p + 3] = 255; } };
  const faces = hex(src.faces) + 0x100 * slot, side = hex(src.side) + 0x80 * src.sidePiece;
  for (let i = 0; i < 8; i++) put(faces + 32 * i, (i % 4) * 8, (i >> 2) * 8);
  for (let i = 0; i < 4; i++) put(side + 32 * i, 32 + (i % 2) * 8, (i >> 1) * 8);
  return { rgba, width: 48, height: 16 };
}
// name → { normal, dark } images for every Soul whose version's ROM is imported
export function decodeSoulFaces(roms, sources) {
  const out = {};
  for (const [id, src] of Object.entries(sources)) {
    if (!roms[id]) continue;
    src.souls.forEach((name, slot) => { out[name] ||= { normal: window(roms[id], src, slot, false), dark: src.dark ? window(roms[id], src, slot, true) : null }; });
  }
  return out;
}
