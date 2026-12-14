// The cyberworld's wall collision, run as the game's own code (checkCollision_8030b6a in BN6; the same routine at its own
// address in BN5 and BN4). The player code (0x809D390 in BN6) saves MegaMan's position, moves him, then calls it with
// the old and new positions; for each cell his path crosses it tests his height against each wall shape there and runs
// the shape's handler (dword_8030C40: 16 kinds of line and corner) which pushes him back onto the line, so he slides
// along walls and corners. After 4 pushes in one frame he goes back to where he was. Walls whose flags byte has 0x80
// stand until event flag base + (flags & 0x7F) is set: the app opens them all (TestEventFlag answers "set").
import { createThumb } from './thumb.mjs';

const u16 = (d, a) => d[a] | (d[a + 1] << 8);
const BUF = 0x02027A00, COORDS = 0x02039F00; // where the map's coordinate data and MegaMan's coordinates go in EWRAM

// fn: the routine's address (registry overworld source `collision`); zfn: the floor-height routine's
// (checkZCoordModifiers_8031612, `floorHeight`), which the player code runs after the walls every frame: of the cell's
// floor shapes whose base is at or below MegaMan, the highest gives his height, and its handler (dword_8031690) slopes
// stairs and ramps across the cell. Returns null when the ROM's code isn't the expected shape.
// collide(D, at, x0, y0, z, x1, y1, gates): D the map's decompressed coordinate data, at section 0's offset in it.
// collide.floor(D, at1, x, y, z): the height at (x, y) for MegaMan at height z, at1 section 1's offset.
// lfn: checkLayerPriority (BN6 0x80318B0; BN5 / BN4 found by matching its code), run for MegaMan and every overworld
// object: of a cell's section-2 shapes whose height range holds the object's height, the first one's handler (lines
// across the cell, dword_8031918) answers 3 (drawn under the map's top layer) or 2 (over it) by the side of its line.
// collide.layer(D, at2, x, y, z) gives that answer.
// BN1 and BN2 open with push {r5, lr} and load the struct at once (ldr r5, =…); BN3–6 save r4–r12 first (the load at +10).
export function makeCollider(rom, fn, zfn, lfn) {
  const lit = a => { const op = u16(rom, a - 0x08000000); return ((a + 4) & ~3) + (op & 0xFF) * 4; }; // ldr rX, [pc, #imm]
  const rd32 = a => { const p = a - 0x08000000; return (rom[p] | rom[p + 1] << 8 | rom[p + 2] << 16 | rom[p + 3] << 24) >>> 0; };
  const structOf = f => { const q = f - 0x08000000; if (!(q > 0 && rom[q + 1] === 0xB5)) return 0;
    for (let a = f + 2; a < f + 12; a += 2) if (u16(rom, a - 0x08000000) >> 8 === 0x4D) return rd32(lit(a)); return 0; }; // ldr r5, =struct
  const st = structOf(fn); // dword_2011D10 in BN6: [0] shapes, [4] count, [8] / [9] grid size
  const bls = []; for (let a = fn; a < fn + 0xD0 && bls.length < 3; a += 2) { const h = u16(rom, a - 0x08000000);
    if (h >> 11 === 0x1E) { const l = u16(rom, a + 2 - 0x08000000); let off = ((h & 0x7FF) << 12) | ((l & 0x7FF) << 1); if (off & 0x400000) off -= 0x800000; bls.push(a + 4 + off); a += 2; } }
  if (bls.length < 3 || st >>> 24 !== 2) return null;
  const cpu = createThumb(rom);
  let open = true; cpu.stubs.set(bls[2], c => { c.flags.Z = open ? 0 : 1; }); // TestEventFlag: every story gate open (or, gates = false, all shut)
  let loaded = null;
  const collide = (D, at, x0, y0, z, x1, y1, gates = true) => {
    open = gates;
    if (loaded !== D) { cpu.ew.set(D.subarray(0, Math.min(D.length, COORDS - BUF)), BUF - 0x02000000); loaded = D; }
    const n = (D[at] | D[at + 1] << 8 | D[at + 2] << 16 | D[at + 3] << 24) >>> 0;
    const [gw, gh] = collide.grid || [0xFE, 0xFE]; cpu.w32(st, BUF + at + 4); cpu.w16(st + 4, n); cpu.w8(st + 8, gw); cpu.w8(st + 9, gh); // BN1–3: the map's own grid
    const F = v => Math.round(v * 65536) | 0;
    cpu.w32(COORDS, F(x1)); cpu.w32(COORDS + 4, F(y1)); cpu.w32(COORDS + 8, F(z));
    cpu.w32(COORDS + 12, F(x0)); cpu.w32(COORDS + 16, F(y0)); cpu.w32(COORDS + 20, F(z));
    const hit = cpu.call(fn, [COORDS]);
    return { x: cpu.r32(COORDS) / 65536, y: cpu.r32(COORDS + 4) / 65536, hit };
  };
  const zst = zfn ? structOf(zfn) : 0; // dword_2011A20 in BN6
  if (zst >>> 24 === 2) collide.floor = (D, at1, x, y, z) => {
    if (loaded !== D) { cpu.ew.set(D.subarray(0, Math.min(D.length, COORDS - BUF)), BUF - 0x02000000); loaded = D; }
    const n = (D[at1] | D[at1 + 1] << 8 | D[at1 + 2] << 16 | D[at1 + 3] << 24) >>> 0;
    const [gw, gh] = collide.grid || [0xFE, 0xFE]; cpu.w32(zst, BUF + at1 + 4); cpu.w16(zst + 4, n); cpu.w8(zst + 6, gw); cpu.w8(zst + 7, gh);
    const F = v => Math.round(v * 65536) | 0;
    cpu.w32(COORDS, F(x)); cpu.w32(COORDS + 4, F(y)); cpu.w32(COORDS + 8, F(z));
    return cpu.call(zfn, [COORDS]);
  };
  const lst = lfn ? structOf(lfn) : 0; // dword_2013940 in BN6
  if (lst >>> 24 === 2) collide.layer = (D, at2, x, y, z) => {
    if (loaded !== D) { cpu.ew.set(D.subarray(0, Math.min(D.length, COORDS - BUF)), BUF - 0x02000000); loaded = D; }
    const n = (D[at2] | D[at2 + 1] << 8 | D[at2 + 2] << 16 | D[at2 + 3] << 24) >>> 0; if (!n) return 2;
    const [gw, gh] = collide.grid || [0xFE, 0xFE]; cpu.w32(lst, BUF + at2 + 4); cpu.w16(lst + 4, n); cpu.w8(lst + 6, gw); cpu.w8(lst + 7, gh);
    const F = v => Math.round(v * 65536) | 0;
    cpu.w32(COORDS, F(x)); cpu.w32(COORDS + 4, F(y)); cpu.w32(COORDS + 8, F(z));
    return cpu.call(lfn, [COORDS]);
  };
  return collide;
}
