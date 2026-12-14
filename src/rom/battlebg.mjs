// BN6 / BN5 / BN4 battle backgrounds (BN5 0x808C2C8, BN4 0x8085446 load them the same way), decoded on device from the imported ROM (dism-exe/bn6f sub_8080DA0):
//   by background number n: BGAnimData off_8080F98[n] (LoadBGAnimData: LZ77 tiles → VRAM, LZ77 tilemap w×h at +0xC,
//   one 16-colour palette at +4), GFX animations off_8081220[n] (LoadGFXAnim / ProcessGFXAnims: palette copies and
//   4-bit tile copies stepped on their own timers), scroll callbacks off_8080E34[n] (BG1 offsets from a counter, >> 4).
import { lz77 } from './lz77.mjs';

const hex = s => parseInt(s, 16);
const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | b[o + 1] << 8 | b[o + 2] << 16 | b[o + 3] << 24) >>> 0;
const off = p => p - 0x8000000;
const color = c => [(c & 31) << 3, ((c >> 5) & 31) << 3, ((c >> 10) & 31) << 3];
const palette = (rom, o) => Array.from({ length: 16 }, (_, i) => color(u16(rom, o + 2 * i)));

// The scroll callbacks by background (BGScrollCB_*): per-frame change of the BG1 counters (offset = counter >> 4).
export const SCROLLS = { diagonal: [-8, -4], up: [0, -4], down: [0, 4], slowRight: [1, 0], fastLeft: [-8, 0], fastRight: [8, 0], fasterLeft: [-0x50, 0], fasterDown: [0, 0x20], none: [0, 0] }; // BN3 also has +8 and −0x50 a frame along x (0x8001EE5, 0x8001F0D); BN2 +0x20 along y (0x8001951)

// One GFX animation as a list of steps: { ptr, ticks } and where it loops back to (null: it stops on its last step).
// Which step an animation shows at a frame (LoadGFXAnim applies step 0; each expiry moves on, looping as scripted).
export function stepAt(A, tick) {
  let i = 0, t = tick;
  for (let guard = 0; guard < 10000; guard++) {
    if (t < A.steps[i].ticks) return i;
    t -= A.steps[i].ticks;
    if (i + 1 < A.steps.length) i++;
    else if (A.loop == null) return i;
    else { const lo = A.loop, cyc = A.steps.slice(lo).reduce((s2, st) => s2 + st.ticks, 0); i = lo; if (cyc) t %= cyc; }
  }
  return i;
}
export function readAnim(rom, s) {
  const o = off(s), cmd = rom[o + 8], p0 = u32(rom, o), p1 = u32(rom, o + 4), count = rom[o + 10];
  const steps = []; let a = o + 12, loop = 0;
  for (let guard = 0; guard < 256; guard++) {
    const v = u32(rom, a);
    if (v === 0) { loop = null; break; }        // END
    if (v === 1) break;                          // LOOP to the start
    if (v === 2) { const d = off(u32(rom, a + 4)); loop = steps.findIndex(st => st.at === d); if (loop < 0) loop = 0; break; } // JUMP
    steps.push({ at: a, ptr: v, ticks: Math.max(1, u32(rom, a + 4)) }); a += 8;
  }
  return { cmd, p0, p1, count, steps, loop };
}

export function decodeBattleBg(rom, src, n) {
  if (n < 0 || n >= (src.count ?? 99)) return null;
  const p = u32(rom, off(hex(src.anim)) + 4 * n);
  if (p < 0x8000000 || p >= 0x8000000 + rom.length) return null;
  const anims = [], list = u32(rom, off(hex(src.gfx)) + 4 * n);
  if (list) for (let k = 0; k < 8; k++) { const s = u32(rom, off(list) + 4 * k); if (!s || s === 0xFFFFFFFF) break; anims.push(s); }
  const sc = src.scrolls[n], [dx, dy] = Array.isArray(sc) ? sc : SCROLLS[sc] || [0, 0];
  return { n, ...decodeBgAnim(rom, p, anims, { bn4: src.layout === 'bn4' }), scroll: tick => [((dx * tick) >> 4), ((dy * tick) >> 4)] };
}

// One BGAnimData (LoadBGAnimData) and its GFX animation scripts: { width, height, key(tick), paint(tick) }. The tilemap's
// tile numbers count from charBase, the BG's character base (battle backgrounds 0x6000000; the cyberworld backdrop 0x6008000).
export function decodeBgAnim(rom, p, animPtrs, { bn4 = false, charBase = 0x6000000 } = {}) {
  const b = off(p); // BN4's BGAnimData: gfx +0, VRAM +8, tilemap +0xC, palette +0x18 (0x8026266)
  const gfx = u32(rom, b), gdst = u32(rom, b + (bn4 ? 8 : 4)), tm = u32(rom, b + (bn4 ? 0xC : 8)), ps = u32(rom, b + (bn4 ? 0x18 : 16));
  const vram = new Uint8Array(0x10000), cb = charBase - 0x6000000;
  const t = lz77(rom, off(gfx) + u32(rom, off(gfx) + 4)); vram.set(t.subarray(0, Math.min(t.length, 0x10000 - (gdst - 0x6000000))), gdst - 0x6000000);
  const w = rom[off(tm)], h = rom[off(tm) + 1], map = lz77(rom, off(tm) + 0xC);
  const base = ps ? palette(rom, off(ps) + 4) : Array.from({ length: 16 }, (_, i) => [i * 16, i * 16, i * 16]);
  const anims = animPtrs.map(s => readAnim(rom, s));

  const key = tick => anims.map(A => A.steps.length ? stepAt(A, tick) : 0).join(',');
  // The whole w×h map (RGBA) with each animation at the given step.
  function paint(tick) {
    const v = vram.slice(); let pal = base;
    anims.forEach(A => {
      if (!A.steps.length) return;
      const st = A.steps[stepAt(A, tick)];
      if (A.cmd === 0) pal = palette(rom, off(st.ptr)); // palette copy into BG palette 0
      else if (A.cmd === 4) for (let j = 0; j < A.count; j++) { // 4-bit tile copy: entry = source tile | flip << 10
        const e = u16(rom, off(st.ptr) + 2 * j), so = off(A.p0) + (e & 0x3ff) * 32, d = A.p1 - 0x6000000 + 32 * j, fl = e >> 10;
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
          const sx = fl & 1 ? 7 - x : x, sy = fl & 2 ? 7 - y : y, bb = rom[so + sy * 4 + (sx >> 1)], val = (bb >> ((sx & 1) * 4)) & 15;
          const di = d + y * 4 + (x >> 1); v[di] = x & 1 ? (v[di] & 0x0f) | (val << 4) : (v[di] & 0xf0) | val;
        }
      }
    });
    const rgba = new Uint8ClampedArray(w * 8 * h * 8 * 4);
    for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
      const e = u16(map, 2 * (ty * w + tx)), tile = e & 0x3ff, hf = (e >> 10) & 1, vf = (e >> 11) & 1;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const sx = hf ? 7 - x : x, sy = vf ? 7 - y : y, bb = v[cb + tile * 32 + sy * 4 + (sx >> 1)], c = pal[(bb >> ((sx & 1) * 4)) & 15];
        const o = ((ty * 8 + y) * w * 8 + tx * 8 + x) * 4; rgba[o] = c[0]; rgba[o + 1] = c[1]; rgba[o + 2] = c[2]; rgba[o + 3] = 255;
      }
    }
    return rgba;
  }
  return { width: w * 8, height: h * 8, key, paint };
}
