// F124 / F130 (22 Dec 2026): which frames a scripted walk shows. The games lay out an NPC sprite's walk in two ways, read
// from the sprite itself: BN5 / BN6 (and MegaMan everywhere) hold eight walks at 8–15 by screen direction (0 up … 7 up-left)
// and eight runs at 16–23; BN3 / BN4 people and Navis hold four at 8–11 — up-right, down-right, down-left, up-left — so
// direction d is 8 + (d >> 1). A sprite with neither (Roll, FireMan and the Mettaur: the games slide them) gets an app-made
// step from its own standing frames: the feet lift in turn and the body rises a pixel; a short one (a Mettaur) hops.
const many = f => !!f && f.length > 1;
const kinds = new WeakMap();
export function gaitKind(npc, id) { // 'eight' | 'four' | 'none'
  let M = kinds.get(npc); if (!M) kinds.set(npc, M = new Map()); if (M.has(id)) return M.get(id);
  const has = a => { try { return many(npc(id, a)); } catch { return false; } };
  const k = [8, 9, 10, 11].every(has) ? ([12, 13, 14, 15].every(has) ? 'eight' : 'four') : 'none'; M.set(id, k); return k;
}
const stepped = new WeakMap();
// The frames for actor sprite `id` walking or running toward screen direction `dir`: { frames, rate, made }. rate: how many
// ticks one frame of travel counts for (a run drawn with the walk steps twice as fast); made: the app-made step.
// engine 1.20: walks the general reading can't see. BN1's Roll (sprite 57) holds real walks toward the camera (9, 10) and runs away from it (14, 15);
// her 8 and 11 repeat one standing frame. By screen diagonal: up-right, down-right, down-left, up-left.
const OWN = { 'bn1/57': [14, 9, 10, 15] };
export function gaitFrames(npc, id, kind, dir, palette = null, game = null) {
  if (!npc) return null; const own = OWN[game + '/' + id]; if (own) return { frames: npc(id, own[(dir & 7) >> 1], null, palette), rate: kind === 'run' ? 2 : 1 };
  const d = dir & 7, G = gaitKind(npc, id);
  if (G === 'eight') { const run = kind === 'run' && npc(id, 16 + d, null, palette); return many(run) ? { frames: run, rate: 1 } : { frames: npc(id, 8 + d, null, palette), rate: kind === 'run' ? 2 : 1 }; }
  if (G === 'four') return { frames: npc(id, 8 + (d >> 1), null, palette), rate: kind === 'run' ? 2 : 1 };
  const base = npc(id, d, null, palette); if (!base?.length) return null;
  if (!stepped.has(base)) stepped.set(base, makeStep(base)); return { frames: stepped.get(base), rate: kind === 'run' ? 2 : 1, made: true };
}
function makeStep(base) {
  if (typeof document === 'undefined') return base;
  const n = base.length > 1 ? 4 * base.length : 4, out = [];
  for (let i = 0; i < n; i++) {
    const b = base[i % base.length], c = document.createElement('canvas'); c.width = b.canvas.width; c.height = b.canvas.height + 4;
    const g = c.getContext('2d'), src = b.canvas.getContext('2d').getImageData(0, 0, b.canvas.width, b.canvas.height);
    const img = g.createImageData(c.width, c.height); stepImage(src.data, src.width, src.height, b.originX, i & 3, img.data, 4); g.putImageData(img, 0, 0);
    out.push({ canvas: c, originX: b.originX, originY: b.originY + 4, ticks: 6 });
  }
  return out;
}
// One phase of the step (0 and 2: both feet down; 1: the left foot lifted; 3: the right) drawn into `out`, `pad` rows taller
// at the top. The shadow (the colour the lowest inked rows are mostly made of) never moves.
export function stepImage(px, w, h, cx, phase, out, pad = 4) {
  const A = (x, y) => px[(y * w + x) * 4 + 3], C = (x, y) => px[(y * w + x) * 4] << 16 | px[(y * w + x) * 4 + 1] << 8 | px[(y * w + x) * 4 + 2];
  const put = (x, y, X, Y) => { const i = (y * w + x) * 4, o = ((Y + pad) * w + X) * 4; if (o >= 0 && Y + pad < h + pad) for (let k = 0; k < 4; k++) out[o + k] = px[i + k]; };
  let top = -1, bot = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (A(x, y)) { if (top < 0) top = y; bot = y; break; }
  if (top < 0) return;
  const cnt = new Map(); for (let y = Math.max(top, bot - 1); y <= bot; y++) for (let x = 0; x < w; x++) if (A(x, y)) cnt.set(C(x, y), (cnt.get(C(x, y)) || 0) + 1);
  const shade = [...cnt].sort((a, b) => b[1] - a[1])[0][0], H = bot - top + 1, small = H < 24, legs = Math.max(6, Math.round(H * 0.24)), legTop = bot - legs;
  const isShade = (x, y) => y > bot - 8 && C(x, y) === shade;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (A(x, y) && isShade(x, y)) put(x, y, x, y);
  if (small) { const up = [0, 2, 3, 2][phase]; // the shadow stays whole under a hop
    for (let y = bot - 5; y <= bot; y++) { let a = -1, b = -1; for (let x = 0; x < w; x++) if (A(x, y) && isShade(x, y)) { if (a < 0) a = x; b = x; } if (a >= 0 && up) for (let x = a; x <= b; x++) { const o = ((y + pad) * w + x) * 4; out[o] = shade >> 16; out[o + 1] = shade >> 8 & 255; out[o + 2] = shade & 255; out[o + 3] = 255; } }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (A(x, y) && !isShade(x, y)) put(x, y, x, y - up); return; }
  const rise = phase & 1;
  for (let y = legTop + 1; y <= bot; y++) for (let x = 0; x < w; x++) { if (!A(x, y) || isShade(x, y)) continue; const up = rise && (phase === 1 ? x < cx : x >= cx) ? 3 : 0;
    if (up && y > bot - 5) { const o = ((y + pad) * w + x) * 4; if (!out[o + 3]) { out[o] = shade >> 16; out[o + 1] = shade >> 8 & 255; out[o + 2] = shade & 255; out[o + 3] = 255; } } // the lifted foot uncovers its shadow
    put(x, y, x, y - up); }
  if (rise) for (let x = 0; x < w; x++) if (A(x, legTop) && !isShade(x, legTop)) put(x, legTop, x, legTop); // the raised body keeps joined to the standing leg
  for (let y = 0; y <= legTop; y++) for (let x = 0; x < w; x++) if (A(x, y) && !isShade(x, y)) put(x, y, x, y - rise);
}
