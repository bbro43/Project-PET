// Normal Navi's net sprite sheet (owner, 3 Dec 2026). No BN4–6 game has a straight front or side view of Normal Navi on the
// net: its NPC sprite (BN4 0x49, BN5 0x37, BN6 0x3E) has the four diagonals, a back view walking (23) and standing (30) and
// a squat front stand (25). The missing views come from a sheet the player keeps on the phone (like the Navi Marks; never
// in the repo or on the site):
//   a PNG of 7 × 3 cells of 48 × 56 with the feet at (24, 50) — the layout of the reference sheets (owner, 3 Dec 2026) —
//   or the first layout, 32 × 48 with the feet at (16, 44) (told apart by the picture's width);
//   row 0: facing the camera — column 0 standing, columns 1–6 the walk;
//   row 1: facing right — column 0 standing, columns 1–6 the walk (facing left is its mirror);
//   row 2 (optional): facing left, used in place of the mirror where it has frames;
//   or 8 rows, one per direction (owner, 4 Dec 2026): up, up-right, right, down-right, down, down-left, left, up-left —
//   then the sheet stands in for every direction it has frames for (the game's own diagonals and back views included).
// An empty cell keeps the game's own frame for that direction. Pixels in Normal Navi's own palette colours take its colour
// program's colours, like the ROM frames.
// makeDraft builds a first draft on the device from the BN4 ROM frames (app-made, rough): the front from a front-diagonal
// frame mirrored about its middle (the walk's halves half a step apart, so the legs alternate), the side from the
// right-facing diagonal narrowed to 78 %, and row 3 (facing left) that row flipped.
import { NN_OW_SPRITE, isVisor } from './nncolors.mjs';

export const LAYOUTS = [{ cw: 48, ch: 56, ax: 24, ay: 50 }, { cw: 32, ch: 48, ax: 16, ay: 44 }];
export const SHEET = { ...LAYOUTS[0], cols: 7, rows: 3, walkTicks: 6, runTicks: 4 }; // new drafts use the first layout
const layoutOf = img => LAYOUTS.find(L => img.width >= L.cw * SHEET.cols && img.height >= L.ch * 2) || null;
const STORE = 'pet.nnsheet.v1';
export function loadNNSheet() { try { return localStorage.getItem(STORE) || null; } catch { return null; } }
export function saveNNSheet(url) { try { if (url) localStorage.setItem(STORE, url); else localStorage.removeItem(STORE); return true; } catch { return false; } }

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const imageOf = url => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('Not a picture')); i.src = url; });

// The sheet as cells: rgba of each 32 × 48 cell, null where the cell is empty.
export async function readSheet(url) {
  const img = await imageOf(url), L = layoutOf(img), { cols } = SHEET;
  if (!L) throw new Error(`The sheet must be 7 × 3 cells of 48 × 56 (${48 * cols} × ${56 * rows} pixels) or of 32 × 48 (${32 * cols} × ${48 * rows})`);
  const { cw, ch } = L, rows = Math.min(8, Math.floor(img.height / ch)) >= 8 ? 8 : SHEET.rows;
  const c = canvas(cw * cols, ch * rows), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const out = [];
  for (let r = 0; r < rows; r++) { const row = []; for (let k = 0; k < cols; k++) {
    const d = r * ch < img.height ? g.getImageData(k * cw, r * ch, cw, ch) : null; row.push(d && d.data.some((v, i) => i % 4 === 3 && v) ? d : null);
  } out.push(row); }
  out.layout = L;
  return out;
}

// (anim) → frames for MegaMan's animation number (standing 0–7, walking 8–15, running 16–23; 0 up, 2 right, 4 down, 6 left),
// or null where the sheet has nothing for that direction. palette: Normal Navi's 16 colours; swap: { index: [r, g, b] }.
export function sheetFrames(cells, palette, swap) {
  const key = c => c.map(v => v >> 3).join(','), map = new Map(); // GBA colours, 5 bits a channel: a drawn sheet may hold them as multiples of 8 or stretched to 255 (27 Dec 2026: an exact match left such a sheet green in every colour program)
  if (swap && palette) for (const [i, c] of Object.entries(swap)) if (palette[i]) map.set(key(palette[i]), c);
  const { cw, ch, ax, ay } = cells.layout || SHEET, made = new Map();
  const frame = (r, k, mirror, ticks) => {
    const d = cells[r]?.[k]; if (!d) return null;
    const id = r * 16 + k; let c = made.get(id);
    if (!c) { c = canvas(cw, ch); const g = c.getContext('2d'), o = g.createImageData(cw, ch); o.data.set(d.data);
      if (map.size) for (let p = 0; p < o.data.length; p += 4) { if (!o.data[p + 3]) continue; const t = map.get(`${o.data[p] >> 3},${o.data[p + 1] >> 3},${o.data[p + 2] >> 3}`); if (t) [o.data[p], o.data[p + 1], o.data[p + 2]] = t; }
      g.putImageData(o, 0, 0); made.set(id, c); }
    return { canvas: c, originX: ax, originY: ay, ticks, mirror };
  };
  return anim => {
    const d = anim & 7, moving = anim >= 8, ticks = anim >= 16 ? SHEET.runTicks : SHEET.walkTicks;
    const rows = cells.length >= 8 ? [[d, false]] : d === 4 ? [[0, false]] : d === 2 ? [[1, false]] : d === 6 ? [[2, false], [1, true]] : null; if (!rows) return null;
    for (const [r, mirror] of rows) {
      const fr = (moving ? [1, 2, 3, 4, 5, 6] : [0]).map(k => frame(r, k, mirror, moving ? ticks : 4)).filter(Boolean);
      if (fr.length) return fr;
    }
    return null;
  };
}

// A first draft from the BN4 frames (rgba cells built by the caller from the ROM: stand = the right-facing front diagonal,
// walk = its six walk frames, each already placed in a SHEET cell (48 × 56, feet at (24, 50)).
export function makeDraft(stand, walk) {
  const { cw, ch, ax, cols, rows } = SHEET, out = canvas(cw * cols, ch * rows), g = out.getContext('2d');
  const px = (d, x, y) => (y * cw + x) * 4;
  const build = fn => { const o = new ImageData(cw, ch); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const [d, sx] = fn(x); if (sx < 0 || sx >= cw) continue; const a = px(d, sx, y), b = px(o, x, y); for (let c = 0; c < 4; c++) o.data[b + c] = d.data[a + c]; } return o; };
  const sym = d => build(x => [d, x < ax ? x : 2 * ax - 1 - x]);
  const halves = (a, b) => build(x => x < ax ? [a, x] : [b, 2 * ax - 1 - x]);
  const squeeze = (d, k = 0.78) => { let x0 = cw, x1 = -1; for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (d.data[px(d, x, y) + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    if (x1 < 0) return d; const w = x1 - x0 + 1, nw = Math.max(1, Math.round(w * k)), left = ax - (nw >> 1);
    return build(x => [d, x >= left && x < left + nw ? x0 + Math.floor((x - left) * w / nw) : -1]); };
  g.putImageData(sym(stand), 0, 0);
  walk.forEach((d, i) => g.putImageData(halves(d, walk[(i + 3) % 6]), (i + 1) * cw, 0));
  g.putImageData(squeeze(stand), 0, ch);
  walk.forEach((d, i) => g.putImageData(squeeze(d), (i + 1) * cw, ch));
  // row 3: the right-facing row flipped about each cell's middle, so all 21 cells start filled (owner, 3 Dec 2026)
  for (let k = 0; k < cols; k++) { const d = g.getImageData(k * cw, ch, cw, ch); g.putImageData(build(x => [d, 2 * ax - 1 - x]), k * cw, 2 * ch); }
  return out.toDataURL('image/png');
}

// The sheet as every screen sees it (F142, 27 Dec 2026): app.mjs sets it when it loads; Cyberspace and Story Mode draw from the
// same frames. A Normal Navi NPC takes only the four straight views (its game's sprite has just the diagonals), in its own palette.
let CELLS = null, npcCache = new Map();
export function setNNCells(cells) { CELLS = cells; npcCache = new Map(); }
export const nnPlayerSheet = (ow, swap) => { const npc = ow?.nets?.bn4?.npcSprite; return CELLS && npc ? sheetFrames(CELLS, npc.palette(NN_OW_SPRITE), swap) : null; };
export function nnNpcFrames(ow, game, id, dir, kind = 'stand', palette = null) { // kind: stand | walk | run; dir 0 up, 2 right, 4 down, 6 left
  if (!CELLS || (dir & 1) || !isVisor(game, id)) return null;
  const ref = ow?.nets?.bn4?.npcSprite?.palette(NN_OW_SPRITE), own = ow?.nets?.[game]?.npcSprite?.palette(id, palette); if (!ref || !own) return null;
  const k = `${game}:${id}:${palette}`; if (!npcCache.has(k)) npcCache.set(k, sheetFrames(CELLS, ref, Object.fromEntries(own.map((c, i) => [i, c]).slice(1))));
  return npcCache.get(k)((dir & 7) + (kind === 'run' ? 16 : kind === 'walk' ? 8 : 0));
}
