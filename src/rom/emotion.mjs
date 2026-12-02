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

// BassCross faces (owner, 2 Dec 2026: app-made, not game art): BN6's own emotion faces (normal 0, angry 1, tired 2, Full
// Synchro 3) with MegaMan's blue helmet in Bass's dark grey; the normal face's panel and the Full Synchro line art turn gold
// (Gold BassCross) or silver (Silver BassCross). Angry and tired keep their red / grey panels so the mood still reads.
const HELMET = { '40,64,192': [64, 60, 72], '24,48,104': [32, 28, 40], '24,88,184': [96, 88, 104], // normal
  '24,80,128': [72, 66, 80], '16,40,80': [32, 28, 40], '32,128,184': [104, 96, 112], '112,192,224': [150, 142, 158], // angry
  '32,96,184': [88, 80, 96], '24,48,88': [32, 28, 40], '40,56,136': [56, 52, 64], // tired
  '48,0,144': [40, 36, 48], '72,0,200': [56, 52, 64], '104,40,208': [72, 66, 80], '128,56,248': [96, 88, 104], '16,8,72': [24, 20, 32] }; // Full Synchro ground
const METAL = {
  gold: { '96,184,248': [248, 216, 88], '40,144,232': [240, 200, 64], // normal panel
    '16,184,224': [232, 184, 40], '48,216,248': [248, 224, 104], '48,168,192': [208, 160, 32], '0,120,176': [168, 120, 16], '0,72,112': [112, 80, 8], '48,112,152': [144, 104, 24] }, // Full Synchro lines
  silver: { '96,184,248': [232, 236, 244], '40,144,232': [208, 212, 224],
    '16,184,224': [200, 204, 216], '48,216,248': [240, 242, 248], '48,168,192': [176, 180, 196], '0,120,176': [136, 140, 156], '0,72,112': [96, 100, 116], '48,112,152': [120, 124, 140] },
};
export function bassFace(img, kind) {
  const rgba = new Uint8ClampedArray(img.rgba), M = METAL[kind];
  for (let p = 0; p < rgba.length; p += 4) {
    if (!rgba[p + 3]) continue;
    const k = `${rgba[p]},${rgba[p + 1]},${rgba[p + 2]}`, c = HELMET[k] || M[k];
    if (c) [rgba[p], rgba[p + 1], rgba[p + 2]] = c;
  }
  return { rgba, width: img.width, height: img.height };
}
