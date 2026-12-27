// Normal Navi's colours (owner, 3 Dec 2026; app-made). Its BN4 battle sprite has one 16-colour palette: 1 the outline,
// 2–6 the green body (light to dark, 3 the base), 7–10 the gold trim (8 the base), 11–15 whites and greys. A colour program
// (data/rules.mjs NN_COLORS) or the owner's own choice gives a main and an accent colour; each becomes a shade ramp with the
// lightness steps of the original ramp, and the rest of the palette stays.
import { NN_COLORS } from '../../data/rules.mjs';

// The sprite's palette 0 (BN4 sprite 8/0x11, read from the ROM at decode time; kept here only as the reference ramps).
const BODY = [[0x70, 0xF8, 0x90], [0x48, 0xD8, 0x70], [0x38, 0xA8, 0x58], [0x28, 0x70, 0x40], [0x18, 0x50, 0x30]]; // indices 2–6, base 0x38A858
const TRIM = [[0xF0, 0xD8, 0x38], [0xD8, 0xB8, 0x20], [0xB0, 0x80, 0x10], [0x90, 0x50, 0x08]]; // indices 7–10, base 0xD8B820
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const toHsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l]; const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h / 6, s, l]; };
const fromHsl = ([h, s, l]) => { if (!s) return [l, l, l].map(v => Math.round(v * 255)); const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(v => Math.round(Math.max(0, Math.min(1, v)) * 255)); };
const clamp = v => Math.max(0.02, Math.min(0.98, v));
// A ramp for `color` with the original ramp's lightness steps around its base.
function ramp(ref, base, color) {
  const [, , l0] = toHsl(ref[base]), [h, s, l] = toHsl(color);
  return ref.map(c => { const [, s1, l1] = toHsl(c); return fromHsl([h, s * Math.min(1, s1 / Math.max(0.01, toHsl(ref[base])[1])), clamp(l + (l1 - l0))]); });
}
// GBA colours are 5 bits a channel: round to what the game could show.
const gba = c => c.map(v => Math.round(Math.round(v * 31 / 255) * 255 / 31));
// The colours to replace: index → [r, g, b] (palette slots 2–10).
export function nnSwap(main, accent) {
  const out = {};
  ramp(BODY, 2, hex(main)).forEach((c, i) => { out[2 + i] = gba(c); });
  ramp(TRIM, 1, hex(accent)).forEach((c, i) => { out[7 + i] = gba(c); });
  return out;
}
// Normal Navi's BN4 mugshot (NPC 0x49's) in a colour program's colours (app): its greens 12, 6, 7, 9, 10 take the body ramp
// (battle slots 2–6), its golds 3, 4, 5 and brown 8 the trim ramp (7–10). Wood in its own colours keeps the mugshot as it is.
export function nnMugSwap(main, accent) {
  const W = NN_COLORS.value.WoodColor; if (main.toLowerCase() === W.main.toLowerCase() && accent.toLowerCase() === W.accent.toLowerCase()) return null;
  const S = nnSwap(main, accent); return { 12: S[2], 6: S[3], 7: S[4], 9: S[5], 10: S[6], 3: S[7], 4: S[8], 5: S[9], 8: S[10] };
}
const STORE = 'pet.nncolors.v1';
export function loadNNColors() { try { const s = JSON.parse(localStorage.getItem(STORE)); if (s && typeof s === 'object') return s; } catch {} return {}; }
export function saveNNColors(c) { try { localStorage.setItem(STORE, JSON.stringify(c)); } catch {} }
// The main and accent colours of a colour program (null: Normal Navi's own, the Wood colours), the owner's choice first.
export function nnColorsOf(name, saved = loadNNColors()) { const d = NN_COLORS.value[name || 'WoodColor'] || NN_COLORS.value.WoodColor; const o = saved[name || 'WoodColor'] || {}; return { main: o.main || d.main, accent: o.accent || d.accent }; }

// On the net: BN4's green NPC Navi (NPC sprite 0x49, the same block as 0x4A–0x4C) — greens 2–5 and golds 6–9 in its palette.
export const NN_OW_SPRITE = 0x49;
const OW_BODY = [[0x68, 0xE0, 0x70], [0x50, 0xB8, 0x58], [0x38, 0x88, 0x40], [0x20, 0x60, 0x30]], OW_TRIM = [[0xF8, 0xE0, 0x38], [0xD8, 0xB8, 0x20], [0xB8, 0x88, 0x10], [0x98, 0x58, 0x08]];
export function nnSwapOW(main, accent) {
  const out = {};
  ramp(OW_BODY, 1, hex(main)).forEach((c, i) => { out[2 + i] = gba(c); });
  ramp(OW_TRIM, 1, hex(accent)).forEach((c, i) => { out[6 + i] = gba(c); });
  return out;
}
// MegaMan's overworld animation (standing 0–7, walking 8–15, running 16–23 by direction; 0 up, 2 right, 4 down, 6 left) →
// the NPC sprite's: standing 0–7 and walking 8–11 face the four diagonals (an even direction takes the next odd one,
// 8 + (d − 1) / 2); straight up it has its own back view (animation 23 walking, 30 standing) and straight down a front
// view standing (25). It has no front walk and no side views (checked from the sprite's 31 animations), so those use the
// nearest diagonal.
export const nnOWAnim = a => { const d = a & 7, moving = a >= 8;
  if (d === 0) return moving ? 23 : 30;
  if (d === 4 && !moving) return 25;
  return moving ? 8 + (((d | 1) - 1) >> 1) : d; };
// MegaMan's buster arm (BN6 sprite 0x0C/0x03) on Normal Navi (owner, 3 Dec 2026; app recolour): its light blues 2–5 take
// the body ramp's 3–6, its dark blues 6–9 Normal Navi's own suit greys (its palette 12–15).
const SUIT = [[0x68, 0x70, 0x80], [0x48, 0x50, 0x70], [0x30, 0x38, 0x48], [0x28, 0x28, 0x38]];
export function nnBusterSwap(main, accent) {
  const S = nnSwap(main, accent), out = {};
  for (let i = 0; i < 4; i++) { out[2 + i] = S[3 + i]; out[6 + i] = SUIT[i]; }
  return out;
}

// ---------- one mapping for every Normal Navi (F141 / F142, 27 Dec 2026) ----------
// The visor-helmet Normal Navis among the games' NPC sprites: one body, one mugshot, a palette each (BN4 green and pink; BN5 and
// BN6 green, pink and brown). The games draw all their portraits in the green one's colours; here a portrait takes the colours of
// the sprite that speaks. A guest (Alpha-I) or any later colour program names its colour instead: { game, id, color }.
export const NN_VISOR = { bn4: [73, 74], bn5: [55, 56, 57], bn6: [62, 63, 64] };
export const isVisor = (game, id) => !!NN_VISOR[game || 'bn6']?.includes(id);
export const NN_PROGRAM = { null: 'NullColor', heat: 'HeatColor', aqua: 'AquaColor', elec: 'ElecColor', wood: 'WoodColor' }; // a package's colour names
const toHex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 10);
// face: { game, id, color? } or, from the net, { game, id, npc?, palette? } (the speaking NPC's own sprite and palette). null: as it is.
export function nnFaceSwap(ow, face) {
  if (!face || !isVisor(face.game, face.id)) return null;
  let c = null;
  if (face.color != null) c = nnColorsOf(NN_PROGRAM[face.color] || face.color);
  else { const P = (ow?.nets?.[face.game] || ow)?.npcSprite?.palette?.(isVisor(face.game, face.npc) ? face.npc : face.id, face.palette); if (!P?.[3] || !P[7] || near(P[3], OW_BODY[1])) return null; c = { main: toHex(P[3]), accent: toHex(P[7]) }; }
  const S = nnMugSwap(c.main, c.accent); if (S && face.game !== 'bn4' && face.game !== 'bn5') delete S[12]; // BN6's portrait has white in slot 12
  return S;
}
// A speaker's portrait frames (sprite category 8), every frame through the same colours; each colour is kept apart, so two
// speakers taking turns never share one.
export function portrait(ow, face) {
  if (!face || typeof face !== 'object' || Array.isArray(face)) return null;
  return (ow?.nets?.[face.game] || ow)?.objectSprite?.(8, face.id, 0, 0, nnFaceSwap(ow, face)) || null;
}
