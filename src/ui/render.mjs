// Draws a battle state onto a 240×160 canvas (GBA resolution).
// With a sprite bank (decoded from the player's ROM) original frames are used;
// otherwise neutral placeholder shapes are drawn.
// Panel geometry and sprite anchors are approximations pending an on-screen trace.
import { BLAST } from '../battle/look12.mjs';
import { storyModeDraw } from './storybattle.mjs';
import { HUB_MEGAMAN, HUB_BASS } from './hubcolors.mjs';
import { karmaBand, KARMA_START, MEGAMAN_KARMA_PAL } from '../battle/karma.mjs';
import { nnSwap, nnColorsOf, nnBusterSwap, nnMugSwap } from './nncolors.mjs';
import { frameAt } from '../rom/bank.mjs';
import { val } from '../../data/rules.mjs';
import { chipBehaviour, CHIP_DATA, DELETE, BANNER, emotionOf, dragonAt, cursorCells, beastTarget, chipPower, bn4EmotionCode } from '../battle/engine.mjs';
import { EMOTION, ARM_POSITIONS, BASS_CROSS, LINK_ARM_ROWS } from '../../data/rules.mjs';
// BN6's emotion face by form (sub_801E6A8): byte_801E700[transformation]; a tired Cross (TF 1–10) +5, a Beast (0xB / 0xC) in
// Full Synchro +1. BN5 / BN4 Souls show their own face from those ROMs (bank.soulFaces); BassCross an app-made recolor (bank.bassFace).
const FORM_FACE = [0, 5, 6, 7, 8, 9, 5, 6, 7, 8, 9, 0x14, 0x14, 0xF, 0x10, 0x11, 0x12, 0x13, 0xF, 0x10, 0x11, 0x12, 0x13, 0x16, 0x16];
// BN4's Worried / Evil (0x800F49C; the emotion value, src/battle/engine.mjs) on base MegaMan, when no BN6 emotion (Angry,
// Tired, Full Synchro) is up: BN4's own faces 2 / 4 (bank.baseFaces4).
function bn4Face(s, bank) { if (!bank?.baseFaces4 || s.form || emotionOf(s) !== 'normal') return null; const c = bn4EmotionCode(s); return c === 'evil' ? bank.baseFaces4[4] : c === 'worried' ? bank.baseFaces4[2] : null; }
export function emotionFace(s) {
  const m = EMOTION.faces.value[emotionOf(s)], tf = s.form?.tf;
  if (!tf) return m;
  const f = FORM_FACE[tf] ?? m;
  return tf >= 1 && tf <= 10 && m === 2 ? f + 5 : (tf === 0xB || tf === 0xC) && m === 3 ? f + 1 : f;
}

// Deleted enemies: drawn into a scratch canvas, then pixelated (mosaic) and faded like the game.
let scratch, small;
function dissolveCtx() {
  if (!scratch) { scratch = document.createElement('canvas'); scratch.width = 128; scratch.height = 96; small = document.createElement('canvas'); small.width = 128; small.height = 96; }
  const c = scratch.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 128, 96); c.imageSmoothingEnabled = false; return c;
}
function blitDissolve(g, ax, ay, block, alpha) {
  let src = scratch;
  if (block > 1) {
    const w = Math.ceil(128 / block), h = Math.ceil(96 / block), c = small.getContext('2d');
    c.imageSmoothingEnabled = false; c.clearRect(0, 0, 128, 96); c.drawImage(scratch, 0, 0, w, h); src = small;
    g.save(); g.globalAlpha = alpha; g.imageSmoothingEnabled = false; g.drawImage(small, 0, 0, w, h, Math.round(ax - 64), Math.round(ay - 80), w * block, h * block); g.restore();
    return;
  }
  g.save(); g.globalAlpha = alpha; g.drawImage(src, Math.round(ax - 64), Math.round(ay - 80)); g.restore();
}

export const PANEL_W = 40, PANEL_H = 24, FIELD_Y = 72;
const anchor = (x, y) => [x * PANEL_W + PANEL_W / 2, FIELD_Y + y * PANEL_H + 18];

// Panel surfaces are drawn (no ROM field tiles yet); each BN6 panel type gets its own look.
const SURFACE = { lava: '#d84818', metal: '#a0b0c8', sand: '#d8b060', magnet: '#a890d8', sea: '#3070e0', poison: '#9a48b8', holy: '#f2e2a0', grass: '#5cb24a', ice: '#cdefff', volcano: '#8a6a30' };
// ROM panel graphics (BG tiles + tilemaps + animated palettes): the type number is the game's panel type.
const TYPE_NUMBER = { none: 0, broken: 1, normal: 2, cracked: 3, poison: 4, holy: 5, grass: 6, ice: 7, volcano: 8, 'road-up': 9, 'road-down': 10, 'road-left': 11, 'road-right': 12 };
const BN5_TYPE = { magnet: 5, sea: 10 }; // BN5 panel types BN6 doesn't have
const BN4_TYPE = { metal: 5, sand: 10, lava: 8, darkhole: 11 }; // BN4 panel types BN6 / BN5 don't have (0xB dark hole: LaserMan's DarkLaser)
function panels(g, s, bank) {
  if (bank?.field?.edge) for (let x = 0; x < 6; x++) { // the field's front edge under the bottom row (BN6 sub_800C100; not under a missing panel)
    const c = s.panels?.[2]?.[x]; if (c?.hidden || c?.type === 'none') continue;
    const red = ((c?.side ?? (x < 3 ? 'p' : 'e')) === 'p') !== !!(c?.blinkT & 4), e = bank.field.edge(red ? 0 : 1);
    if (e) g.drawImage(e, x * PANEL_W, FIELD_Y + 3 * PANEL_H);
  }
  for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) {
    if (s.panels?.[y]?.[x]?.hidden) continue; // object_hidePanel (Cybeast Falzar's area)
    const c0 = s.panels?.[y]?.[x], red = ((c0?.side ?? (x < 3 ? 'p' : 'e')) === 'p') !== !!(c0?.blinkT & 4), /* a returned panel blinks (Unk_07 ^ timer bit 2) */ px = x * PANEL_W, py = FIELD_Y + y * PANEL_H, c = s.panels?.[y]?.[x], type = c?.type || 'normal';
    if (bank?.field5 && BN5_TYPE[type] != null) { g.drawImage(bank.field5.panel(BN5_TYPE[type], red ? 0 : 1, y + 1, s.tick), px, py); continue; } // BN5-only panels from a BN5 ROM
    if (bank?.field4 && BN4_TYPE[type] != null) { g.drawImage(bank.field4.panel(BN4_TYPE[type], red ? 0 : 1, y + 1, s.tick), px, py); continue; } // BN4-only panels from a BN4 ROM
    if (bank?.field && BN5_TYPE[type] == null && BN4_TYPE[type] == null) {
      let n = TYPE_NUMBER[type] ?? 2;
      if (type === 'broken' && 600 - c.t <= 60 && ((600 - c.t) >> 2) & 1) n = 2; // blinks back in (0x800C3F2)
      g.drawImage(bank.field.panel(n, red ? 0 : 1, y + 1, s.tick), px, py);
      continue;
    }
    g.fillStyle = red ? '#c8486a' : '#4870c8'; g.fillRect(px, py, PANEL_W, PANEL_H);
    g.fillStyle = red ? '#7a1f3a' : '#1f3a7a'; g.fillRect(px, py + PANEL_H - 4, PANEL_W, 4);
    const ix = px + 3, iy = py + 3, iw = PANEL_W - 6, ih = PANEL_H - 9;
    if (type === 'darkhole') { g.fillStyle = '#201030'; g.fillRect(ix, iy, iw, ih); } // without a BN4 ROM: an app-drawn dark hole
    if (type === 'broken') { // a hole; it blinks back in during its last second (0x800C3F2)
      const left = 600 - c.t, back = left <= 60 && (left >> 2) & 1;
      g.fillStyle = back ? (red ? '#f0a8b8' : '#a8c4f0') : '#0c0c18'; g.fillRect(ix, iy, iw, ih);
      if (!back) { g.fillStyle = '#26263a'; g.fillRect(ix, iy, iw, 3); }
      continue;
    }
    g.fillStyle = SURFACE[type] || (red ? '#f0a8b8' : '#a8c4f0'); g.fillRect(ix, iy, iw, ih);
    if (type === 'cracked') {
      g.strokeStyle = 'rgba(40,20,30,.8)'; g.lineWidth = 1; g.beginPath();
      g.moveTo(ix + 4, iy + 2); g.lineTo(ix + 12, iy + 7); g.lineTo(ix + 9, iy + 10); g.lineTo(ix + 20, iy + 12);
      g.moveTo(ix + 12, iy + 7); g.lineTo(ix + 22, iy + 3); g.lineTo(ix + 30, iy + 8); g.stroke();
    } else if (type === 'grass') {
      g.fillStyle = '#2f7a2a'; for (let k = 0; k < 6; k++) g.fillRect(ix + 3 + k * 5, iy + 3 + (k & 1) * 4, 1, 4);
    } else if (type === 'ice') {
      g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(ix + 4, iy + 2, 10, 2); g.fillRect(ix + 20, iy + 8, 8, 2);
    } else if (type === 'poison') {
      g.fillStyle = '#5e2072'; const t = (s.tick >> 3) & 3; g.fillRect(ix + 6 + t, iy + 3, 4, 3); g.fillRect(ix + 22 - t, iy + 7, 4, 3);
    } else if (type === 'holy') {
      g.fillStyle = '#fffbe0'; g.fillRect(ix + iw / 2 - 1, iy + 2, 2, 8); g.fillRect(ix + iw / 2 - 4, iy + 5, 8, 2);
    } else if (type === 'volcano') {
      g.fillStyle = (s.tick >> 3) & 1 ? '#ffb030' : '#ff8a20'; g.fillRect(ix + 5, iy + 3, 6, 3); g.fillRect(ix + 19, iy + 7, 8, 3);
    }
  }
}

// Navi sprites face right (player side); the game mirrors them for the enemy side.
// How MegaMan looks in a form (sub_800FC9E / sub_801002C / sub_8011268): a Cross is his own sprite with the Cross palette
// (byte_80203EA) and an attachment (t1 0x56, sprite byte_80C4320, drawn behind him where off_80C42D4 has 0 for his animation);
// a Beast is its own sprite (byte_800FCBC); the Falzar Beasts add wings (t1 0x57, sprite 0x0C/0x0A, palette by form, behind).
const CROSS_PAL = [0, 2, 7, 9, 13, 19, 5, 17, 11, 15, 21], CROSS_ATT = [null, 4, 8, 0xA, 0xC, 0x11, 5, 0xE, 9, 0xD, 0x12];
const BEAST_SPRITE = { 11: 11, 12: 12, 13: 1, 14: 2, 15: 3, 16: 4, 17: 5, 18: 6, 19: 7, 20: 8, 21: 9, 22: 10 }, WING_PAL = { 12: 0, 18: 2, 19: 4, 20: 6, 21: 8, 22: 0xA };
// A BN6 Link Navi (owner, 5 Dec 2026): its own battle sprite (naviBattleSpritePtrs), posed by MegaMan's animation numbers;
// no MegaMan arms (the Navi's sprite has its own weapon poses).
const linkRole = (bank, an) => /^s[0-9a-f]{2}$/.test(an) ? an : 's' + (bank?.seqOf?.('megaman', an) ?? 0).toString(16).padStart(2, '0');
// Karma's look (owner, 6 Dec 2026: the DS colours): Evil karma draws a Navi in its game's DS colours — the BN5 Team Navis by
// their Navi chip DS palette (0x800DA8A(n) × 3; KnightMan his own table), ProtoMan and TomahawkMan with their BN5 sprites in
// theirs, BN6's Link Navis with an app tint (no game has dark colours for them). MegaMan follows BN4's own karma palettes
// (0x800C052: Good 4, Slightly Evil 3, Evil 2): his BN6 colours mapped to the nearest BN4 colour, then to that palette's.
const DS_PAL = { gyroman: 3, searchman: 3, napalmman: 9, magnetman: 6, meddy: 6, colonel: 6, shadowman: 3, numberman: 3, knightman: 3, toadman: 3 };
const DS_SPRITE = { protoman: ['link:protomands', 3], tomahawkman: ['link:tomahawkmands', 6] };
const mmSwaps = new WeakMap();
function megamanKarmaSwap(bank, band) {
  if (!bank?.has?.('bn4megaman') || !bank.paletteColors) return null;
  let m = mmSwaps.get(bank); if (!m) mmSwaps.set(bank, m = {});
  if (band in m) return m[band];
  const six = bank.paletteColors('megaman', 0), four = bank.paletteColors('bn4megaman', 0), to = bank.paletteColors('bn4megaman', MEGAMAN_KARMA_PAL[band]);
  const d = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2, out = {};
  six.forEach((c, i) => { if (!i) return; let j = 1; for (let k = 2; k < 16; k++) if (d(c, four[k]) < d(c, four[j])) j = k; out[i] = to[j]; });
  return m[band] = out;
}
// Where a sprite's chest is, against MegaMan's (app-made, owner 12 Dec 2026: the charge aura sits on a playable Navi's chest):
// the middle of its standing frame's drawn pixels across, and 40% down from their top, both from the frame's origin.
const CHEST = new Map();
function chestOf(bank, key) {
  if (CHEST.has(key)) return CHEST.get(key);
  let out = null;
  try {
    const f = bank.get(key, 0)?.idle?.[0] || bank.get(key, 0)?.s00?.[0], im = f?.image;
    if (im && im.width) {
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 >= 0) out = [(x0 + x1) / 2 - f.originX, y0 + 0.4 * (y1 - y0) - f.originY];
    }
  } catch { out = null; }
  CHEST.set(key, out); return out;
}
function chestOffset(bank, key) {
  const a = chestOf(bank, key), b = chestOf(bank, 'megaman');
  return a && b ? [Math.round(a[0] - b[0]), Math.round(a[1] - b[1])] : [0, 0];
}

export function karmaLook(bank, linkKey, karma, cross = null) { // cross: the form his Navi Customizer makes
  if (linkKey === 'bn45bass' && cross === 'HubStyle') return { key: bank?.has?.('link:bn45bass') ? 'link:bn45bass' : linkKey, pal: { base: 0, swap: HUB_BASS } }; // Bass in HubStyle, over karma's look as MegaMan's forms are
  const band = karmaBand(karma ?? KARMA_START);
  if (!linkKey) { if (band === 'neutral') return { key: 'megaman', pal: 0 }; const sw = megamanKarmaSwap(bank, band); return { key: 'megaman', pal: sw ? { base: 0, swap: sw } : 0 }; }
  const key = bank?.has?.('link:' + linkKey) ? 'link:' + linkKey : linkKey;
  if (band !== 'evil') return { key, pal: 0 };
  const D = DS_SPRITE[linkKey]; if (D && bank?.has?.(D[0])) return { key: D[0], pal: D[1] };
  if (linkKey in DS_PAL) return { key, pal: DS_PAL[linkKey] };
  return { key, pal: { base: 0, swap: { tint: 'dark' } } };
}
// A form a Link Navi wears can be drawn: its game's sprites are here (without them he keeps his own, never plain MegaMan's).
export const formDrawn = (form, bank) => !!form && !!bank && (form.bass ? !!bank.has?.('bn5megaman') : lookOf(form, bank).key !== 'megaman');
function formLook(s, bank) {
  const worn = s.link?.wornForm && formDrawn(s.form, bank); // Bass in Falzar Beast Out (F54) or a BassCross wears the form's battle sprites (and its arms), as MegaMan's form does
  if (s.link && !worn && bank?.has('link:' + s.link.key)) return { ...karmaLook(bank, s.link.key, s.karma, s.link.hub ? 'HubStyle' : null), link: true, ...(s.link.key === 'bn45fireman' && bank.has('link:bn45firemanhead') ? { att: 'link:bn45firemanhead' } : {}) }; // FireMan's head flame (owner, 13 Dec 2026): BN4.5's 0x10/0x08, drawn over him on his own animation, as the CPU FireMan's
  if (!s.form && s.playerNavi !== 'normal' && bank) return karmaLook(bank, null, s.karma);
  if (s.playerNavi === 'normal' && bank?.has('normalnavi')) { const c = nnColorsOf(s.form?.color ? s.form.name : null); return { key: 'normalnavi', pal: { base: 0, swap: nnSwap(c.main, c.accent) }, nn: true, buster: nnBusterSwap(c.main, c.accent) }; } // Normal Navi (owner, 3 Dec 2026): its colour program's colours
  return lookOf(s.form?.soul && (s.chaos || s.player?.dark) ? { ...s.form, chaos: !!s.chaos, dark: !!s.player?.dark && s.form.soul.game === 'bn5' } : s.form, bank); }
// BN4 Soul overlays (0x800B7E8: table 0x8018068 by Soul → t1 0x57, a sprite drawn over MegaMan playing his animation):
// FireSoul's head flame (0x10/0x00). NumberSoul's (0x10/0x01) belongs to BN4's NumberSoul, which BN5's replaces here.
const SOUL_OVERLAY = { FireSoul: 'bn4fireflame' };
// A Double Soul / Soul Unison is its own sprite from its game's ROM (category 0, index TF; data/rules.mjs SOULS).
function lookOf(form, bank) {
  if (form?.bass) return bank?.has('bn5megaman') ? { key: 'bn5megaman', pal: form.bass.pal, soul: true, att: bank.has('bn5basscape') ? 'bn5basscape' : undefined, attPal: form.bass.pal } : { key: 'megaman', pal: 0 }; // BassCross: MegaMan's BN5 sprite in palette 25 / 30, helmet and cape over him in the same palette (t1 0x56 record 5)
  // BN5 0x800DD94 (MegaMan's palette): in a Soul 0, in Chaos (AIData +0x12) 2, under DarkInvs's auto flag (+0x48 0x200) 1.
  if (form?.style) { const key = 'bn3style' + form.style.type; return bank?.has(key) ? { key, pal: form.style.typeName === 'Hub' ? { base: 0, swap: HUB_MEGAMAN } : 3 * form.style.code, style: true } : { key: 'megaman', pal: 0 }; } // BN3 style: its animation set, palette element × 3 (0x80B03D8)
  if (form?.soul) { const key = 'soul' + form.name.toLowerCase(); return bank?.has(key) ? { key, pal: form.dark ? 1 : form.chaos ? 2 : 0, soul: true, att: SOUL_OVERLAY[form.name] && bank.has(SOUL_OVERLAY[form.name]) ? SOUL_OVERLAY[form.name] : undefined } : { key: 'megaman', pal: 0 }; }
  const tf = form?.tf ?? 0;
  if (tf >= 1 && tf <= 10) return { key: 'megaman', pal: CROSS_PAL[tf], att: 'crossatt' + CROSS_ATT[tf], layers: bank?.crossLayers?.[CROSS_ATT[tf]] };
  if (BEAST_SPRITE[tf] && bank?.has('beastform' + BEAST_SPRITE[tf])) return { key: 'beastform' + BEAST_SPRITE[tf], pal: 0, wing: WING_PAL[tf] };
  return { key: 'megaman', pal: 0 };
}
const SHADE = { v: undefined, cache: new WeakMap() };
function shaded(img, sh) { // a saturating add / subtract of (c, c, c) in 5-bit colour, as the GBA routine does it to the palette
  const key = (sh.sub != null ? 's' : 'a') + String(sh.sub ?? sh.add); let m = SHADE.cache.get(img); if (!m) SHADE.cache.set(img, m = new Map());
  if (m.has(key)) return m.get(key);
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const cx = c.getContext('2d'); cx.drawImage(img, 0, 0);
  const d = cx.getImageData(0, 0, c.width, c.height), a = d.data, v = sh.sub ?? sh.add, k = (Array.isArray(v) ? v : [v, v, v]).map(n => n * 8); // (r, g, b) 5-bit
  for (let i = 0; i < a.length; i += 4) for (let j = 0; j < 3; j++) a[i + j] = sh.sub != null ? Math.max(0, a[i + j] - k[j]) : Math.min(255, a[i + j] + k[j]);
  cx.putImageData(d, 0, 0); m.set(key, c); return c;
}
function sprite(g, bank, key, anim, t, x, y, fallback, palette = 0, flip = false, vflip = false) {
  const seqs = bank?.get(key, palette);
  const frames = seqs?.[anim] || seqs?.idle;
  if (frames) {
    let f = frameAt(frames, t);
    if (SHADE.v && [].concat(SHADE.v.sub ?? SHADE.v.add).some(n => n)) f = { ...f, image: shaded(f.image, SHADE.v) };
    if (vflip) { // OAM vertical flip: the whole sprite mirrored about its origin (sprite_setFlip bit 1)
      g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(flip ? -1 : 1, -1);
      g.drawImage(f.image, -f.originX, -f.originY);
      g.restore();
    } else if (flip) {
      g.save(); g.translate(Math.round(x), 0); g.scale(-1, 1);
      g.drawImage(f.image, -f.originX, Math.round(y - f.originY));
      g.restore();
    } else g.drawImage(f.image, Math.round(x - f.originX), Math.round(y - f.originY));
  } else fallback(g, x, y);
}

const placeholderNavi = (g, x, y) => {
  g.fillStyle = '#2a6fe0'; g.fillRect(x - 8, y - 34, 16, 30);
  g.fillStyle = '#8fd0ff'; g.fillRect(x - 5, y - 30, 10, 8);
  g.fillStyle = '#123'; g.fillRect(x - 10, y - 4, 20, 4);
};
const placeholderEnemyNavi = (g, x, y) => {
  g.fillStyle = '#c04040'; g.fillRect(x - 8, y - 36, 16, 32);
  g.fillStyle = '#ffd0d0'; g.fillRect(x - 5, y - 32, 10, 8);
};
const placeholderBeast = (g, x, y) => {
  g.fillStyle = '#2a7070'; g.fillRect(x - 40, y - 50, 80, 46);
  g.fillStyle = '#f0a030'; g.fillRect(x - 30, y - 58, 40, 12);
};
const placeholderCoil = (g, x, y) => {
  g.fillStyle = '#9aa'; g.fillRect(x - 4, y - 24, 8, 22); g.fillStyle = '#e44'; g.fillRect(x - 3, y - 27, 6, 4);
};
const placeholderVirus = (g, x, y) => {
  g.fillStyle = '#e0c020'; g.beginPath(); g.arc(x, y - 6, 10, Math.PI, 0); g.fill();
  g.fillStyle = '#333'; g.fillRect(x - 10, y - 6, 20, 6);
};

function text(g, s, x, y, color = '#fff', align = 'left') {
  g.font = '8px monospace'; g.textAlign = align;
  g.fillStyle = '#000'; g.fillText(s, x + 1, y + 1);
  g.fillStyle = color; g.fillText(s, x, y);
}

// What MegaMan holds during an attack: t1 0x5 attachments (table 0x80B8BD4) drawn at his position,
// shifted by the arm-position table 0x80188C0 (entry → x forward, z up). Values read from the ROM.
// `pos`: the arm position index (byte 4 of the t1 0x5 entry, byte_80B8BD4), placed by the body's row (ARM_POSITIONS).
const ARMS = {
  buster: [{ key: 'busterarm', seq: 'arm' }, { key: 'busterflash', seq: 'flash', pos: 0x10, from: 1 }],
  cannon: [{ key: 'cannonarm', seq: 'arm', pos: 7 }],
  vulcan: [{ key: 'vulcanarm', seq: 'arm', pos: 0xE }],
  airshot: [{ key: 'airshotarm', seq: 'arm', pos: 0xA }],
  throw: [{ key: 'throwball', seq: 'hand', until: 9 }],
  slash: [{ key: 'swordarm', seq: 'arm' }],
  drill: [{ key: 'drillarm', seq: 'arm', pos: 0x13 }],
  windrack: [{ key: 'windrackarm', seq: 'arm' }], // t1 0x5 entry 0x2A
  batcan: [{ key: 'batcanarm', seq: 'arm' }], // t1 0x5 entry 0xF
  magcoil: [{ key: 'magcoilarm', seq: 'arm', pos: 0xE }], // t1 0x5 entry 0x2C
};
// Cross charge shots that hold something (by the charge shot and MegaMan's animation): HeatCross's burner (t1 0x5 entry 0x16,
// Param2 1, sub_80ECD44), GroundCross's drill (entry 0x20, sub_80EF0E2).
const FORM_ARMS = { '#HeatCross': { s0a: [{ key: 'burnerarm', seq: 'arm', pos: 0x14 }] }, '#GroundCross': { s0a: [{ key: 'drillarm', seq: 'arm', pos: 0x13 }] },
  '#SpoutCross': { s0b: [{ key: 'spoutarmfx', seq: 'arm', pos: 0x19 }] },
  MrkCan1: { cannon: [{ key: 'bn5markarm', seq: 'arm', pos: 0x12, pal: 0 }] }, MrkCan2: { cannon: [{ key: 'bn5markarm', seq: 'arm', pos: 0x12, pal: 3 }] }, // BN5 t1 0x5 entries 0x2C–0x2E
  MrkCan3: { cannon: [{ key: 'bn5markarm', seq: 'arm', pos: 0x12, pal: 6 }] },
  ElemRage: { s0a: [{ key: 'bn5elemragearm', seq: 'arm', pos: 0x16 }] }, // BN5 t1 0x5 entry 0x34
  ElcReel1: { s0a: [{ key: 'bn5elcreelarm', seq: 'arm', pos: 0x17 }] }, ElcReel2: { s0a: [{ key: 'bn5elcreelarm', seq: 'arm', pos: 0x17 }] }, ElcReel3: { s0a: [{ key: 'bn5elcreelarm', seq: 'arm', pos: 0x17 }] }, // entry 0x35
  BugCharg: { s0a: [{ key: 'bn5bugchargfx', seq: 'arm', pos: 0x18 }] }, // entry 0x1C
  CusVolt1: { s0a: [{ key: 'bn5cusvoltarm', seq: 'arm', pos: 0x19 }] }, CusVolt2: { s0a: [{ key: 'bn5cusvoltarm', seq: 'arm', pos: 0x19 }] }, CusVolt3: { s0a: [{ key: 'bn5cusvoltarm', seq: 'arm', pos: 0x19 }] } }; // BN5 t1 0x5 entry 0x34 // SpoutCross's water gun: t1 0x5 entry 0x2F (byte_80ECC54[2])
const CANNON_PAL = { Cannon: 0, HiCannon: 1, 'M-Cannon': 2, GigaCan1: 0, GigaCan2: 1, GigaCan3: 2, TankCan1: 0, TankCan2: 1, TankCan3: 2 }; // byte_80EBD2C
// The buster arm in a form (sub_80EB572): animation = the form's TF, palette + 5…9 for Heat / Elec / Slash / Erase / Charge Beast.
// The Falzar-side Beasts fire feathers (family 0x1E), so no buster flash for them.
const ARM_PAL = { 13: 5, 14: 6, 15: 7, 16: 8, 17: 9 }, FEATHERS = new Set([12, 18, 19, 20, 21, 22]);
const SPRITE_INDEX = { 11: 11, 12: 12, 13: 1, 14: 2, 15: 3, 16: 4, 17: 5, 18: 6, 19: 7, 20: 8, 21: 9, 22: 10 }; // byte_800FCBC
function armParts(p, tf = 0) {
  const list = (p.state === 'buster' || p.state === 'chip') && (FORM_ARMS[p.chip?.name]?.[p.anim] || ARMS[p.anim]);
  const row = ARM_POSITIONS.value.rows[ARM_POSITIONS.value.rowBySprite[SPRITE_INDEX[tf] || 0] || 0];
  const at = a => a.pos === undefined ? a : { ...a, dx: row[a.pos][0], dz: row[a.pos][1] };
  if (!list) return [];
  return list.filter(a => p.animT >= (a.from || 0) && p.animT < (a.until ?? 1e9) && !(a.key === 'busterflash' && FEATHERS.has(tf))).map(at)
    .map(a => a.key === 'busterarm' ? { ...a, seq: 'f' + tf, dx: 0, dz: 0, t: p.animT, pal: ARM_PAL[tf] || 0 }
      : ({ ...a, dx: a.dx || 0, dz: a.dz || 0, t: p.animT - (a.from || 0), pal: a.key === 'cannonarm' ? CANNON_PAL[p.chip?.name] || 0 : a.pal || 0 }));
}

// A playable Navi's arms (owner report, 5 Dec 2026: Colonel had no buster, Vulcan showed no gun). The chip code spawns the
// same t1 0x5 arms whoever holds the chip, placed by the Navi's own arm-position row (LINK_ARM_ROWS). The buster arm differs:
// BN5's Team Navis hold entry 0x2B (sprite 0x0C/0x04, animation NaviIndex − 1, 0x80EBB3A); BN6's player Navis get none — the
// buster spawn stops for a Navi (0x80EB594 → 0x80EB5D6), the arm being part of their own sprite.
// Cannon arm animation 1 instead of 0 for these Navis (BN6 byte_80EBD80, BN5 byte_80EC300, by NaviIndex).
const LINK_CANNON_ALT = { bn6: [1, 9, 10], bn5: [4, 5, 11] };
// BN4.5 partner Navis' chip arms (owner, 13 Dec 2026): BN4.5 keeps BN4's arm attachments (sprite 0x0C/…) with one animation
// per partner (23 against BN4's 14 Souls) — the attachment's animation is stat 0x23, the partner index — so each partner's
// arm sits on his own hand from the sprite's own offsets, drawn at his origin. Sword 0x0C/0x00, Cannon 0x0C/0x01 (BN4's
// HiCannon / M-Cannon palettes), Vulcan 0x0C/0x18, the bomb in hand 0x0C/0x02 (shared). Timings as MegaMan's arms for the
// same chip; chips with no BN4.5 arm show none, and the buster is part of the Navi's own pose. Bass (boss sprite) has his
// own arms in his poses.
const BN45_ARM = { swordarm: 'bn45armsword', cannonarm: 'bn45armcannon', vulcanarm: 'bn45armvulcan', throwball: 'bn45armbomb' };
// A BN3 style's chip arms: the chip family's t3 0 attachment (0x80D5DAC: sprite 0x0C/n, animation byte 5, palette byte 4 low
// nibble) at MegaMan's origin — MegaBuster 0x0C/0x17 (0x80B1198), Cannon 0x0C/0x01 in the chip's palette (0x80B1318), Sword
// 0x0C/0x00 (0x80B185C), AirShot 0x0C/0x05 (0x80B267E). BN3 has no Vulcan or bomb-in-hand attachment (see below).
const BN3_ARM = { busterarm: 'bn3armbuster', cannonarm: 'bn3armcannon', swordarm: 'bn3armsword', airshotarm: 'bn3armairshot' };
// Chips BN3 has no attachment for (Vulcan, the bomb in hand, BN4–6 weapons) take standard MegaMan's own BN4–6 arms (owner,
// 13 Dec 2026), placed by his arm-position row: the BN3 body's hands sit where BN6 MegaMan's do (Cannon at pos 7 and BN3's Cannon,
// AirShot at pos 0xA and BN3's AirShot cover the same pixels), so no shift is needed. The buster is the BN3 body's own.
function styleArms(p) {
  const list = (p.state === 'buster' || p.state === 'chip') && (FORM_ARMS[p.chip?.name]?.[p.anim] || ARMS[p.anim]);
  if (!list) return [];
  const own = list.filter(a => BN3_ARM[a.key] && p.animT >= (a.from || 0) && p.animT < (a.until ?? 1e9)).map(a => ({
    key: BN3_ARM[a.key], seq: 'arm', dx: 0, dz: 0, t: p.animT - (a.from || 0), pal: a.key === 'cannonarm' ? CANNON_PAL[p.chip?.name] || 0 : 0 }));
  const std = armParts(p, 0).filter(a => !BN3_ARM[a.key] && a.key !== 'busterflash');
  return [...own, ...std];
}
function bn45Arms(p, L) {
  if (L.name === 'Bass') return [];
  if (p.state === 'buster' && p.anim === 's12' && p.animT >= 1) return [{ key: 'bn45armflash', seq: 'n' + L.index, dx: 0, dz: 0, t: p.animT - 1, pal: 0 }]; // BN4.5 Charge Shot: t3 2 at frame 1 (0x80B605E), the partner's own flash animation
  const list = (p.state === 'chip') && (FORM_ARMS[p.chip?.name]?.[p.anim] || ARMS[p.anim]);
  if (!list) return [];
  return list.filter(a => BN45_ARM[a.key] && p.animT >= (a.from || 0) && p.animT < (a.until ?? 1e9)).map(a => ({
    key: BN45_ARM[a.key], seq: a.key === 'throwball' ? 'idle' : 'n' + L.index, dx: 0, dz: 0, t: p.animT - (a.from || 0),
    pal: a.key === 'cannonarm' ? CANNON_PAL[p.chip?.name] || 0 : 0 }));
}
function linkArms(p, L) {
  if (L.game === 'bn45') return bn45Arms(p, L);
  const R = L.game === 'bn5' ? LINK_ARM_ROWS.value.bn5[L.index] : LINK_ARM_ROWS.value.bn6[L.index];
  const list = (p.state === 'buster' || p.state === 'chip') && (FORM_ARMS[p.chip?.name]?.[p.anim] || ARMS[p.anim]);
  if (!list || !R) return [];
  return list.filter(a => p.animT >= (a.from || 0) && p.animT < (a.until ?? 1e9) && (a.key !== 'busterarm' || L.game === 'bn5')).map(a => {
    if (a.key === 'busterarm') return { key: 'bn5naviarm', seq: 'f' + (L.index - 1), dx: 0, dz: 0, t: p.animT, pal: 0 };
    const [dx, dz] = a.pos === undefined ? [0, 0] : R[a.pos] || [0, 0], b5 = L.game === 'bn5';
    const o = { ...a, dx, dz, t: p.animT - (a.from || 0), pal: a.key === 'cannonarm' ? CANNON_PAL[p.chip?.name] || 0 : a.pal || 0 };
    if (a.key === 'swordarm') return { ...o, key: b5 ? 'bn5swordarm' : 'swordarm', seq: 'n' + L.index }; // its own blade: animation = NaviIndex (BN6 sub_80EBAE8, BN5 0x80EC038)
    if (a.key === 'cannonarm') return { ...o, key: b5 ? 'bn5cannonarm' : 'cannonarm', seq: (b5 ? LINK_CANNON_ALT.bn5 : LINK_CANNON_ALT.bn6).includes(L.index) ? 'alt' : 'arm' };
    return o;
  });
}
// A BN5 Soul's arms (0x80EBABE / 0x80EC038): the buster arm's animation is the Soul (BN5 sprite 0x0C/0x03), Proto / Colonel /
// Shadow hold their own blades (0x0C/0x00 animations 0xD / 0xE / 0xF); other chips keep MegaMan's arms.
const SOUL_BLADE = { ProtoSoul: 'proto', ColonelSoul: 'colonel', ShadowSoul: 'shadow' };
// A BN4 Soul's attachments (t3 0x2, record table 0x80CD524 [sprite category, index, palette, z]; placed at MegaMan's own
// x / y / z, 0x80CD666): the buster's flash (record 0x10, family 8). Their animation is stat 0x23 (× 1–3), the Navi-form
// index, which is 0 in a Soul (a Soul's body is sprite 0/Soul only while stat 0x23 is 0, 0x800B90A) and each charge shot's arm; other chips keep MegaMan's (BN6) arms.
const BN4_SHOT_ARM = { '#FireSoul': { key: 'bn4firearm', seq: 'fire' }, '#AquaSoul': { key: 'bn4aquaarm', seq: 'aqua' }, '#WoodSoul': { key: 'bn4woodarm', seq: 'wood' },
  '#WindSoul': { key: 'bn4windarm', seq: 'wind' }, '#GutsSoul': { key: 'bn4gutsarm', seq: 'fist' }, '#ThunderSoul': { key: 'bn4thunderarm', seq: 'arm' } };
function bn4Arms(p, soul) {
  if (p.state === 'buster') return p.animT >= 1 ? [{ key: 'bn4flash', seq: 'f0', dx: 0, dz: 0, t: p.animT - 1 }] : []; // stat 0x23 is 0 in a Soul
  const A = p.state === 'chip' && BN4_SHOT_ARM[p.chip?.name];
  if (A) return [{ ...A, dx: 0, dz: 0, t: p.animT }];
  return armParts(p, 0).filter(a => a.key !== 'busterarm' && a.key !== 'busterflash');
}
// Normal Navi's arms (owner, 3 Dec 2026). BN4 draws its Cannon (sprite 0x0C/0x01) at its own origin over animation 8
// (0x80B5880); MegaMan's BN6 arms at their own arm positions land on the same spot of that pose (the BN6 Cannon at
// position 7 covers the BN4 one pixel for pixel), so every other chip keeps MegaMan's weapon there. BN4's own pieces where
// it has them: the Cannon family (Cannon / HiCannon / M-Cannon animations by the BN6 palette), the sword (0x0C/0x00), the
// bomb in hand (0x0C/0x02); the BN4 Souls' charge-shot arms for the colour programs' shots; the buster is MegaMan's arm
// recoloured (src/ui/nncolors.mjs nnBusterSwap).
// F123 (owner, 22 Dec 2026): Normal Navi stands with his buster out — chip selection, waiting and charging. App-made: the BN4
// standing frame has a bare fist, so the recoloured buster arm he fires with is laid over it (dx, dy: the arm's own firing
// place → the fist). Hits, sword and throw poses keep their hands.
const NN_READY = { dx: -6, dy: 2 };
const nnReady = (an, t) => an === 'idle' || an === 'charge-hold' || (an === 'appear' && t >= 2) || (an === 'land');
const NN_ARM = new Map();
function nnArmColors(bank, pal) { // the arm in this version's own colours: palette slots 3–6 read off his standing frame
  if (NN_ARM.has(pal)) return NN_ARM.get(pal); const c = nnColorsOf('WoodColor', {}), sw = { ...nnBusterSwap(c.main, c.accent) }, ref = nnSwap(c.main, c.accent);
  const px = P => { const f = bank?.get('normalnavi', P)?.idle?.[0]?.image; return f?.getContext ? f.getContext('2d').getImageData(0, 0, f.width, f.height).data : null; }, A = px(0), B = px(pal);
  if (A && B && A.length === B.length) for (let i = 0; i < 4; i++) { const w = ref[3 + i]; for (let o = 0; o < A.length; o += 4) if (A[o + 3] && Math.abs(A[o] - w[0]) + Math.abs(A[o + 1] - w[1]) + Math.abs(A[o + 2] - w[2]) < 30) { sw[2 + i] = [B[o], B[o + 1], B[o + 2]]; break; } }
  NN_ARM.set(pal, sw); return sw;
}
const NN_CANNON = ['cannon', 'hicannon', 'mcannon'];
function nnArms(p, swap) {
  const A = p.state === 'chip' && BN4_SHOT_ARM[p.chip?.name];
  if (A) return [{ ...A, dx: 0, dz: 0, t: p.animT }];
  return armParts(p, 0).map(a => a.key === 'cannonarm' ? { key: 'bn4cannon', seq: NN_CANNON[a.pal] || 'cannon', dx: 0, dz: 0, t: a.t }
    : a.key === 'swordarm' ? { key: 'bn4sword', seq: 'swing', dx: 0, dz: 0, t: a.t }
    : a.key === 'throwball' ? { key: 'bn4bomb', seq: 'hold', dx: 0, dz: 0, t: a.t }
    : a.key === 'busterarm' ? { ...a, pal: { base: 0, swap } } : a);
}
function soulArms(p, soul) {
  const B = BASS_CROSS.value[soul.name];
  if (B && p.state === 'chip' && p.chip?.name === '#' + soul.name && B.shot.def.kind === 'bassshoot') { // ShootingBuster: the arm, and a flash at every shot
    const D = B.shot.def, k = p.animT - D.first, at = armParts({ ...p, state: 'buster', anim: 'buster', animT: 1 }, 0).find(a => a.key === 'busterflash');
    return [{ key: 'bn5busterarm', seq: 'f13', dx: 0, dz: 0, t: p.animT, pal: B.armPal },
      ...(at && k >= 0 && k < D.shots * D.gap ? [{ ...at, t: k % D.gap }] : [])];
  }
  return armParts(p, 0).map(a => a.key === 'busterarm' ? { ...a, key: 'bn5busterarm', seq: B ? 'f13' : 'f' + soul.tf, pal: B ? B.armPal : 0 } // BassCross: animation 0xD, gold palette 0 / silver 0xE (0x80EBAEE)
    : a.key === 'swordarm' ? { ...a, key: 'bn5swordarm', seq: SOUL_BLADE[soul.name] || 'arm' } : a);
}
// The battle background (BN6 BG1, src/rom/battlebg.mjs): s.bgIndex (Settings), animated and scrolled by the frame count;
// the screen shows map pixel (x + hofs, y + vofs), wrapping at the map's size.
function battleBackground(g, s, bank) {
  const B = s.bgIndex != null && bank?.battleBg?.(s.bgIndex); if (!B) return;
  const img = B.image(s.tick), [hx, vy] = B.scroll(s.tick), W = B.width, H = B.height;
  const ox = ((hx % W) + W) % W, oy = ((vy % H) + H) % H;
  for (let y = -oy; y < 160; y += H) for (let x = -ox; x < 240; x += W) g.drawImage(img, x, y);
}
export function render(g, s, bank) {
  g.imageSmoothingEnabled = false;
  const shake = s.effects.find(f => f.kind === 'shake' && f.t < (f.life || 20));
  g.setTransform(1, 0, 0, 1, 0, shake ? ((shake.t >> 1) & 1 ? 2 : -2) : 0);
  const bg = g.createLinearGradient(0, 0, 0, FIELD_Y);
  bg.addColorStop(0, '#062048'); bg.addColorStop(1, '#0f4a7a');
  g.fillStyle = bg; g.fillRect(0, 0, 240, 160);
  battleBackground(g, s, bank);
  panels(g, s, bank);
  const dim = s.effects.find(f => f.kind === 'dim' && f.t < f.life); if (dim) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, 0, 240, 160); } // BN4 JunkSoul: the screen dims (object_dimScreen; level not traced)

  // Virus overlays: Piranha's sonar mark, KillerEye's scan line and beam.
  for (const e of s.enemies) if (e.hp > 0) {
    if (e.flame) for (const [x, y] of e.flame) { const [ax, ay] = anchor(x, y); sprite(g, bank?.get('burnerfx')?.flame ? bank : null, 'burnerfx', 'flame', s.tick, ax, ay - 5 /* owner, 13 Dec 2026: centred on its panel so the row reads */, (g, ax, ay) => { const k = (s.tick >> 2) & 1; g.fillStyle = k ? '#ff7a20' : '#ffc040'; g.beginPath(); g.moveTo(ax - 14, ay); g.lineTo(ax, ay - 30 - 4 * k); g.lineTo(ax + 14, ay); g.fill(); }, 0, true); } // t3 0x4
    if (e.mark) { const [ax, ay] = anchor(e.mark.fx, e.y); const M = e.mark; sprite(g, bank, 'piranha', M.locked ? 'mark' : M.lock != null ? 'sonarlock' : 'sonar', M.locked ? s.tick : M.lock != null ? M.lock : s.tick, ax, ay, (g, x, y) => { g.strokeStyle = '#fff'; g.strokeRect(x - 6, y - 12, 12, 8); }, 0, true); }
    if (e.scan) for (const [x, y] of e.scan) { g.fillStyle = 'rgba(255,80,80,.25)'; g.fillRect(x * PANEL_W + 3, FIELD_Y + y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9); }
    if (e.beam && e.beam.length) {
      const [x0, y0] = anchor(e.x - 0.5, e.y), [x1, y1] = anchor(e.beam[e.beam.length - 1][0] - 0.5, e.beam[e.beam.length - 1][1]);
      g.strokeStyle = (s.tick >> 1) & 1 ? '#ff5050' : '#ffd0d0'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0, y0 - 18); g.lineTo(x1, y1 - 18); g.stroke();
    }
  }

  // ElecMan panel storm: chosen panels flash (the game uses object_highlightPanel, a panel colour flash).
  for (const e of s.enemies) if (e.hp > 0 && e.highlight) {
    const on = (s.tick >> 2) & 1;
    e.highlight.forEach((group, gi) => {
      for (const [x, y] of group) {
        g.fillStyle = gi === 0 ? (on ? 'rgba(255,240,80,.85)' : 'rgba(255,255,255,.55)') : 'rgba(255,230,90,.45)';
        g.fillRect(x * PANEL_W + 3, FIELD_Y + y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9);
      }
    });
  }

  // HeatMan fire: floor pillars and the wall nozzle
  const pil = bank?.get('firepillar'), noz = bank?.get('nozzle');
  for (const h of s.hazards) if (h.kind === 'heatflame' && h.live) { const [ax, ay] = anchor(h.x, h.y); sprite(g, bank, 'heatflame', 'burn', s.tick, ax, ay, (g, x, y) => { g.fillStyle = '#ff8020'; g.beginPath(); g.ellipse(x, y - 10, 8, 14, 0, 0, 7); g.fill(); }, 0, h.dir < 0); } // HeatMan's column flames (t3 0x25, sprite 0x10/0x1A); Z 0xF0 while hidden
  for (const h of s.hazards) {
    if (h.kind === 'pillar') {
      const t = s.tick - h.start, [ax, ay] = anchor(h.x, h.y);
      const phase = t < h.rise ? 'rise' : t < h.rise + h.burn ? 'burn' : 'fall';
      const pt = phase === 'rise' ? t : phase === 'burn' ? t - h.rise : t - h.rise - h.burn;
      if (pil) { const f = frameAt(pil[phase], pt); g.drawImage(f.image, Math.round(ax - f.originX), Math.round(ay - f.originY)); }
      else { g.fillStyle = phase === 'burn' ? '#ff8020' : '#ffc040'; g.beginPath(); g.ellipse(ax, ay - 10, 8, phase === 'burn' ? 14 : 6, 0, 0, 7); g.fill(); }
    }
    if (h.kind === 'nozzle') {
      const [ax, ay] = anchor(0, h.y), t = s.tick - h.start;
      if (noz) { // t3 0x27 on ROM panel (1, row), Z 0, turned like HeatMan (sub_80C8E2C)
        const f = frameAt(noz.burn, t);
        g.save(); g.translate(Math.round(ax), 0); g.scale(-1, 1);
        g.drawImage(f.image, -f.originX, Math.round(ay - f.originY)); g.restore();
      } else { g.fillStyle = '#ff9030'; g.fillRect(0, ay - 20, PANEL_W * h.cells.length, 12); }
    }
  }

  // EraseMan: eye marker and beam
  const mark = bank?.get('erasemark'), fire = bank?.get('erasebeam');
  for (const h of s.hazards) {
    if (h.kind === 'mark') {
      const [ax, ay] = anchor(h.fx ?? h.x, h.fy ?? h.y), t = s.tick - h.start;
      if (mark) { const f = frameAt(mark.seek, t); g.drawImage(f.image, Math.round(ax - f.originX), Math.round(ay - 10 - f.originY)); }
      else { g.strokeStyle = '#ff40c0'; g.lineWidth = 2; g.strokeRect(ax - 10, ay - 18, 20, 14); }
    }
    if (h.kind === 'burst') {
      const [ax, ay] = anchor(h.x, h.y), t = s.tick - h.start;
      if (fire) { const f = frameAt(fire[h.look] || fire.straight, t); g.save(); g.translate(Math.round(ax), 0); g.scale(-1, 1); g.drawImage(f.image, -f.originX, Math.round(ay - 12 - f.originY)); g.restore(); }
      else { g.fillStyle = t & 2 ? '#ffe060' : '#ff8020'; g.beginPath(); g.arc(ax, ay - 12, 12, 0, 7); g.fill(); }
    }
  }

  // ChargeMan's train cars (drawn facing left like ChargeMan)
  const car = bank?.get('traincar');
  for (const h of s.hazards) if (h.kind === 'sunbeam' && s.tick >= h.start) { // GunDelSol sun (sprite 0x0C/0x3C)
    const [ax, ay] = anchor(h.x, h.y);
    sprite(g, bank, 'gundelfx', 'sun', s.tick - h.start, ax, ay, (g, x, y) => { g.fillStyle = 'rgba(255,230,90,.6)'; g.fillRect(x - 18, y - 120, 36, 120); }, h.pal, false);
  }
  for (const h of s.hazards) if (h.kind === 'dollthunder' && s.tick >= h.start) { // DollThunder (sprite 0x10/0x12)
    const [ax, ay] = anchor(h.x, h.y);
    sprite(g, bank, 'dollfx', 'zap', s.tick - h.start, ax + 96, ay + 4, (g, x, y) => { g.strokeStyle = '#fff070'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 90, y - 24); for (let i = 1; i < 12; i++) g.lineTo(x - 90 + i * 16, y - 24 + (i % 2 ? -6 : 6)); g.stroke(); }, 0, false); // 184 px wide, centred: MegaMan's arm to the row's end
  }
  for (const h of s.hazards) if (h.kind === 'hockey') { // AirHockey puck (sprite 0x10/0x06), sliding between panels
    const [ax, ay] = anchor(h.x, h.y);
    sprite(g, bank, 'puckfx', 'puck', h.t, ax, ay, (g, x, y) => { g.fillStyle = '#303848'; g.beginPath(); g.ellipse(x, y - 4, 12, 6, 0, 0, 7); g.fill(); }, 0, false);
  }
  for (const h of s.hazards) if (h.kind === 'bees') { // RiskyHoney swarm (sprite 0x10/0x31)
    const [ax, ay] = anchor(h.fx, h.fy);
    sprite(g, bank, 'beesfx', 'swarm', h.t, ax, ay, (g, x, y) => { g.fillStyle = '#f0c020'; for (let i = 0; i < 5; i++) g.fillRect(x - 10 + (i * 7) % 20, y - 6 + (i * 5) % 12, 4, 3); }, h.pal, false);
  }
  if (s.form && s.form.tf >= 0xB && s.form.tf <= 0x18) { const e = beastTarget(s); if (e) { // the Beast lock-on cursor (t4 0xF)
    const [ax, ay] = anchor(e.x, e.y), r = 14 + (s.tick >> 2 & 1) * 2; g.strokeStyle = '#ff4060'; g.lineWidth = 2;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(ax + sx * r, ay - 16 + sy * (r - 6)); g.lineTo(ax + sx * r, ay - 16 + sy * r); g.lineTo(ax + sx * (r - 6), ay - 16 + sy * r); g.stroke(); }
    g.lineWidth = 1; } }
  for (const h of s.hazards) { // Beast A attacks (no sprites yet: shapes in the attack's colour)
    const col = { fire: '#ff7020', elec: '#ffe040', aqua: '#40a0ff', wood: '#60c040', wind: '#c0f0ff', cursor: '#c060ff', break: '#b08040', sword: '#ffffff' }[h.element || h.secondary] || '#fff';
    if (h.kind === 'bzone' && s.tick >= h.from) for (const [x, y] of h.panels) { if (x < 0 || x > 5 || y < 0 || y > 2) continue; const [ax, ay] = anchor(x, y); g.globalAlpha = 0.55 + 0.25 * Math.sin(s.tick / 3); g.fillStyle = col; g.beginPath(); g.ellipse(ax, ay - 14, 13, 18, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
    if ((h.kind === 'bproj' || h.kind === 'blog') && s.tick >= h.at) { const [ax, ay] = anchor(h.fx, h.fy ?? h.y); g.fillStyle = col; if (h.kind === 'blog') g.fillRect(ax - 12, ay - 22, 24, 18); else { g.beginPath(); g.arc(ax, ay - 16, 10, 0, 7); g.fill(); } }
  }
  for (const h of s.hazards) if (h.kind === 'log' && s.tick >= h.start) { // RollingLog (sprite 0x10/0x34), between its two rows
    const k = Math.min(1, (s.tick - h.start) / Math.max(1, h.land - h.start)), [ax, ay] = anchor(h.fx, h.rows[1]);
    sprite(g, bank, 'logfx', 'roll', s.tick - h.start, ax, ay - 40 * (1 - k) * (1 - k) * 2, (g, x, y) => { g.fillStyle = '#8a5a2a'; g.fillRect(x - 10, y - 40, 20, 40); }, 0, false);
  }
  for (const h of s.hazards) if (h.kind === 'airspin') { // AirSpin top (sprite 0x0C/0x41)
    const [ax, ay] = anchor(h.fx, h.y);
    sprite(g, bank, 'airspinfx', h.phase === 'glide' ? 'glide' : 'spin', h.t, ax, ay, (g, x, y) => { g.fillStyle = '#a0d0f0'; g.beginPath(); g.ellipse(x, y - 10, 14, 8, 0, 0, 7); g.fill(); }, 0, false);
  }
  for (const h of s.hazards) if (h.kind === 'yoyo' && h.x !== undefined) { // YoYo (sprite 0x0C/0x0B)
    const [ax, ay] = anchor(h.x, h.y);
    sprite(g, bank, 'yoyofx', 'spin', h.t, ax, ay - 16, (g, x, y) => { g.fillStyle = '#c0c8d8'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); }, 0, false);
  }
  for (const h of s.hazards) if (h.kind === 'thunder') { // Thunder ball (sprite 0x10/0x16)
    const [ax, ay] = anchor(h.fx, h.fy);
    sprite(g, bank, 'thunderfx', 'ball', h.t, ax, ay - 12, (g, x, y) => { g.fillStyle = '#ffe060'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }, 0, false);
  }
  for (const f of s.effects) if (f.kind === 'panelflash' && f.t < f.life && f.t % f.period < f.on) { // BN3 t4 6 (0x80EE380): a panel lit (0x800B76C) `on` frames of every `period`
    g.fillStyle = 'rgba(255,240,80,.85)'; g.fillRect(f.x * PANEL_W + 3, FIELD_Y + f.y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9);
  }
  for (const h of s.hazards) if (h.kind === 'raidbomb' && !((h.hit - s.tick) & 4)) { // AirRaid's bomb: its panel flashes (object_highlightPanel)
    g.fillStyle = 'rgba(255,240,80,.85)'; g.fillRect(h.x * PANEL_W + 3, FIELD_Y + h.y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9);
  }
  for (const f of s.effects) if (f.kind === 'raidblast') { const [ax, ay] = anchor(f.x, f.y); sprite(g, bank, 'bombblast', 'burst', f.t, ax, ay, (g, x, y) => { g.fillStyle = `rgba(255,160,60,${1 - f.t / 24})`; g.beginPath(); g.arc(x, y - 10, 14, 0, 7); g.fill(); }, 0, false); }
  for (const e of s.enemies) if (e.sensor && e.dot && e.hp > 0) { const [ax, ay] = anchor(e.dot.x, e.dot.y); sprite(g, bank, 'sensordot', 'dot', s.tick, ax, ay, (g, x, y) => { g.fillStyle = '#ff4040'; g.fillRect(x - 2, y - 4, 4, 4); }, 0, false); } // Sensor's dot (sprite 0x10/0x50)
  for (const h of s.hazards) if (h.kind === 'sensorlaser') for (const [x, y] of h.cells) { // Sensor's laser (sprite 0x10/0x51)
    const [ax, ay] = anchor(x, y);
    sprite(g, bank, 'sensorlaser', 's' + [1, 0, 2][h.aim], s.tick - h.start, ax, ay - [0x10, 0x16, 0x14][h.aim], /* dword_80D9408 / byte_80D9410 */ (g, x, y) => { g.fillStyle = 'rgba(255,80,80,.8)'; g.fillRect(x - 20, y - 2, 40, 4); }, 0, false);
  }
  for (const h of s.hazards) if (h.kind === 'snowball') { const [ax, ay] = anchor(h.fx / 40, h.y); sprite(g, bank, 'snowballfx', h.size ? 's1' : 's0', s.tick, ax, ay - 8, (g, x, y) => { g.fillStyle = '#e8f4ff'; g.beginPath(); g.arc(x, y - 8, 8 + 3 * Math.min(h.size, 2), 0, 7); g.fill(); }, 0, false); } // BlzrdBal (sprite 0x10/0x47)
  for (const h of s.hazards) if (h.kind === 'sandworm') { const k = s.tick - h.start + 1; for (const hx of k < 20 ? [h.bx] : []) { const [bx, by] = anchor(hx, h.y); sprite(g, bank, 'snakearm', 'hole', s.tick, bx, by, () => {}, h.pal, true); } if (k > 0x10) { const [bx, by] = anchor(h.bx - 1, h.y); sprite(g, bank, 'snakearm', 'hole', s.tick, bx, by, () => {}, h.pal, true); continue; } const [ax, ay] = anchor(h.fx, h.y); sprite(g, bank, 'snakearm', 'leap' + Math.min(4, 1 + (k >> 2)), k, ax, ay - Math.sin(Math.PI * k / 0x10) * 0x16, (g, x, y) => { g.fillStyle = '#c0a060'; g.fillRect(x - 8, y - 16, 16, 16); }, h.pal, true); } // SandWrm: SnakeArm sprite, holes 20 frames
  for (const h of s.hazards) if (h.kind === 'golmfist') { const k = s.tick - h.start, [ax, ay] = anchor(h.x, h.y); const [dx, dz] = k < 2 ? [0x5F + 10 - 32.5 * k, 0x28 + 0x1E - 12.5 * k] : k < 4 ? [10 - 5 * (k - 2), 0x1E - 15 * (k - 2)] : [0, 0]; if (k < 4) { g.fillStyle = 'rgba(255,240,80,.5)'; g.fillRect(h.x * PANEL_W + 3, FIELD_Y + h.y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9); } sprite(g, bank, 'golmhitfx', k < 2 ? 'fly' : 'punch', k, ax - dx, ay - dz, (g, x, y) => { g.fillStyle = '#909090'; g.fillRect(x - 12, y - 24, 24, 24); }, h.pal, false); } // GolmHit (sprite 0x10/0x30)
  for (const h of s.hazards) if (h.kind === 'golemhand') { const k = h.land - s.tick; if (k < 0 && (s.tick - h.land) & 4) continue; const d = Math.max(0, k) * 16; const [ax, ay] = anchor(h.x, h.y); sprite(g, bank, 'justconefx', 'fall', s.tick - h.start, ax - d, ay - d, (g, x, y) => { g.fillStyle = '#a08060'; g.fillRect(x - 12, y - 24, 24, 24); }, 0, false); } // GolmHit: 0x100 px up and behind, 16 px a frame
  for (const h of s.hazards) if (h.kind === 'cfsoldier') { const k = s.tick - h.start; if (k < 1) continue; const [ax, ay] = anchor(h.x, h.y), f = 1 + 0x14; sprite(g, bank, 'colarmyfx', k < f ? 'stand' : k < f + 21 ? 'fire' : k < f + 31 ? 'air' : 'leave', k < f ? k : k - f, ax, ay, (g, x, y) => { g.fillStyle = '#6060c0'; g.fillRect(x - 6, y - 24, 12, 24); }, 0, false); } // ColForce soldier (t3 0xCF)
  for (const h of s.hazards) if (h.kind === 'soldier') { const k = s.tick - h.start; if (k < 0x12) continue; const [ax, ay] = anchor(h.x, h.y); sprite(g, bank, 'colarmyfx', k < 0x30 ? 'stand' : k < 0x30 + 20 ? 'fire' : 'leave', k < 0x30 ? k - 0x12 : k - 0x30, ax, ay, (g, x, y) => { g.fillStyle = '#6060c0'; g.fillRect(x - 6, y - 24, 12, 24); }, 0, h.dir < 0); } // ColArmy soldier (sprite 0x10/0x1D)
  for (const h of s.hazards) if (h.kind === 'flmhook' && h.X !== undefined) { const [ax, ay] = anchor((h.X + 100) / 40, (h.Y - 4) / 24); sprite(g, bank, 'flmhookfx', 'swing' + h.n, 0x1E - h.life, ax, ay, (g, x, y) => { g.fillStyle = '#ff8030'; g.beginPath(); g.arc(x, y - 8, 8, 0, 7); g.fill(); }, h.pal || 0, false); } // FlmHook / BigHook (palette Param2) (sprite 0x0C/0x45), ROM field pixels to panels
  for (const h of s.hazards) if (h.kind === 'moonblade' && s.tick >= h.start) { const p = s.player, [ax, ay] = anchor(p.drawX ?? p.x, p.drawY ?? p.y); sprite(g, bank, 'moonbladefx', 'spin', s.tick - h.start, ax, ay, () => {}, 0, false); } // MoonBld (sprite 0x10/0x3C) on MegaMan
  for (const h of s.hazards) if (h.kind === 'magcoil' && s.tick >= h.start) { const [ax, ay] = anchor(h.x, h.y); sprite(g, bank, 'magcoilfx', 'pull', s.tick - h.start, ax - 40 + 64, ay - 16, (g, x, y) => { g.strokeStyle = '#ffe040'; g.lineWidth = 2; g.strokeRect(x - 6, y - 10, 12, 20); }, 0, false); } // MagCoil coil (sprite 0x10/0x43): −0x28 px, then arm position 0x1F (64, 16)
  if (s.copyDmg) { const e = s.enemies.find(e => e.id === s.copyDmg.target); if (e) { const [ax, ay] = anchor(e.drawX ?? e.x, e.drawY ?? e.y); sprite(g, bank, 'hitfx', 'copymark', s.tick, ax, ay - 16, (g, x, y) => { g.strokeStyle = '#80ffff'; g.strokeRect(x - 10, y - 10, 20, 20); }, 0, false); } } // CopyDmg mark (sprite 0x14/0x05 animation 0xB)
  for (const h of s.hazards) if (h.kind === 'darkmeteor') { // t3 0x56 Param1 4 (sprite 0x0C/0x31): 0x1E frames high up, then 0x10 frames down from behind
    const k = s.tick - h.start, f = k - 0x1E; if (f < 0) continue; const [ax, ay] = anchor(h.x, h.y);
    const z = 256 - 16 * f; sprite(g, bank, bank?.has('bn5meteorfx') ? 'bn5meteorfx' : 'meteorfx', 'fall', f, ax - z, ay - z, (g, x, y) => { g.fillStyle = '#a040ff'; g.beginPath(); g.arc(x, y - 8, 7, 0, 7); g.fill(); }, 0, false);
  }
  for (const h of s.hazards) if (h.kind === 'lance') { const k = s.tick - h.start; if (k >= 8 && k + 1 < h.until - h.start && (h.until - s.tick) & 4) continue; const [ax, ay] = anchor(h.x, h.y); sprite(g, bank, 'lancefx', 'thrust', k, ax + 0x40 - 8 * Math.min(k + 1, 8), ay, (g, x, y) => { g.fillStyle = '#60c040'; g.fillRect(x - 20, y - 14, 30, 4); }, 0, true); } // Lance (sprite 0x0C/0x44): 0x40 px back, 8 px a frame, flickers at the end
  // BN5 objects placed in the game's pixels (0x800C660): x px → panel (px + 0x8C) / 0x28 − 1, y px → (py + 0x14) / 0x18 − 1
  const gp = (px, py) => anchor((px + 0x8C) / 0x28 - 1, (py + 0x14) / 0x18 - 1);
  for (const h of s.hazards) if (h.kind === 'markcursor' && !h.lock && h.timer >= 0) { const [ax, ay] = gp(h.fx, h.fy); sprite(g, bank, 'bn5markcanfx', 'sweep', s.tick, ax, ay - 16, (g, x, y) => { g.strokeStyle = '#ff4040'; g.strokeRect(x - 8, y - 8, 16, 16); }); } // MrkCan's cursor (0x10/0x24), 0x10 px up
  for (const h of s.hazards) if (h.kind === 'pulsar' && s.tick >= h.start) { const [ax, ay] = gp(h.px, (h.y + 1) * 0x18 - 0x14); sprite(g, bank, 'bn5pulsarfx', 'fly', s.tick - h.start, ax, ay, (g, x, y) => { g.fillStyle = '#c0e0ff'; g.beginPath(); g.arc(x, y - 16, 6, 0, 7); g.fill(); }); } // Pulsar (0x10/0x3A)
  for (const h of s.hazards) if (h.kind === 'shakey' && s.tick >= h.start) { const [ax, ay] = gp(h.fx / 0x10000, (h.row + 1) * 0x18 - 0x14 + (h.off || 0)); sprite(g, bank, 'bn5shakeyfx', 'walk', s.tick - h.start, ax, ay, (g, x, y) => { g.fillStyle = '#f0e040'; g.fillRect(x - 6, y - 14, 12, 14); }, h.pal); } // SpShake's Shakey (0x04/0x07)
  for (const h of s.hazards) if (h.kind === 'voltz') { // BN5 Voltz (0x04/0x17): falls from 0xA0 px at 4 a frame, the panel lit; blinks at the end
    const k = s.tick - h.start, z = Math.max(0, 0xA0 - 4 * k), [ax, ay] = anchor(h.x, h.y);
    if (k < 0x28 + 0xA && (k & 4)) { g.fillStyle = 'rgba(255,240,80,.5)'; g.fillRect(h.x * PANEL_W + 3, FIELD_Y + h.y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9); }
    if (!(k >= 0x28 + 0xA + 0x1E && (k & 2))) sprite(g, bank, 'bn5voltzfx', k >= 0x28 + 0xA ? 'shock' : 'fall', k, ax, ay - z, (g, x, y) => { g.fillStyle = '#e0e040'; g.fillRect(x - 8, y - 20, 16, 20); }, h.pal);
  }
  for (const h of s.hazards) if (h.kind === 'vbolt') { const [ax, ay] = anchor(h.x, h.y); sprite(g, bank, 'bn5voltzbolt', 'bolt', s.tick - h.start, ax, ay, (g, x, y) => { g.strokeStyle = '#ffff60'; g.beginPath(); g.moveTo(x - 6, y - 30); g.lineTo(x + 4, y - 16); g.lineTo(x - 4, y - 12); g.lineTo(x + 6, y); g.stroke(); }); } // Voltz's shock (0x10/0x11)
  for (const h of s.hazards) if (h.kind === 'skull' && s.tick >= h.start && h.x >= 0 && h.x <= 5) { const [ax, ay] = anchor(h.x, h.y); sprite(g, bank, 'bn5skullyfx', 'fly', s.tick - h.start, ax, ay, (g, x, y) => { g.fillStyle = '#e8e8e8'; g.beginPath(); g.arc(x, y - 16, 7, 0, 7); g.fill(); }, h.pal); } // Skully (0x10/0x50)
  for (const h of s.hazards) if (h.kind === 'quake') { // BN5 Quake (t3 0x51): the panel lit (0x80E9FA4), the quake 48 px up for 0x19 frames, then down 8 px a frame
    const k = s.tick - h.start, z = Math.max(0, 48 - 8 * Math.max(0, k - 0x19)), [ax, ay] = anchor(h.x, h.y);
    if (k & 4) { g.fillStyle = 'rgba(255,240,80,.5)'; g.fillRect(h.x * PANEL_W + 3, FIELD_Y + h.y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9); }
    sprite(g, bank, 'bn5quakefx', 'drop', k, ax, ay - z, (g, x, y) => { g.fillStyle = '#c08040'; g.fillRect(x - 10, y - 20, 20, 16); }, h.pal || 0);
  }
  for (const h of s.hazards) if (h.kind === 'geyser') { // BN5 Geyser (t3 0x42, sprite 0x0C/0x25): rises (anim 0), spouts 0xF frames (1), falls (2)
    const k = s.tick - h.start, [ax, ay] = anchor(h.x, h.y), [a, t] = k < 11 ? ['rise', k] : k < 26 ? ['spout', k - 11] : ['fall', k - 26];
    sprite(g, bank, 'bn5geyserfx', a, t, ax, ay, (g, x, y) => { g.fillStyle = 'rgba(80,160,255,.8)'; g.fillRect(x - 6, y - 40, 12, 40); });
  }
  for (const h of s.hazards) if (h.kind === 'firefist') { if (s.tick < h.hit) { if ((h.hit - s.tick) & 4) { g.fillStyle = 'rgba(255,240,80,.6)'; g.fillRect(h.x * PANEL_W + 3, FIELD_Y + h.y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9); } continue; } const [ax, ay] = anchor(h.x, h.y); sprite(g, bank, 'firehitfx', 'hit', s.tick - h.hit, ax, ay, (g, x, y) => { g.fillStyle = '#ff7030'; g.fillRect(x - 8, y - 20, 16, 16); }, 0, false); } // FireHit: panel flashes (timer bit 2), then the fist (sprite 0x14/0x1A)
  for (const h of s.hazards) if (h.kind === 'boomer') { const [ax, ay] = anchor(h.fx, h.fy); sprite(g, bank, 'boomerfx', 'fly', s.tick, ax, ay - 10, (g, x, y) => { g.fillStyle = '#80d040'; g.beginPath(); g.arc(x, y - 6, 7, 0, 7); g.fill(); }, 0, false); } // Boomer (sprite 0x10/0x07)
  for (const h of s.hazards) if (h.kind === 'numball') { // NumbrBl's ball (sprite 0x10/0x46)
    const [ax, ay] = anchor(h.fx / 40, h.y);
    sprite(g, bank, 'numballfx', h.t <= 0xE ? 'appear' : 'roll', h.t, ax, ay - 8, (g, x, y) => { g.fillStyle = '#f0f0f0'; g.beginPath(); g.arc(x, y - 6, 7, 0, 7); g.fill(); }, 0, false);
  }
  for (const h of s.hazards) if (h.kind === 'windgust' && !h.hidden) { // Wind / Fan gust (sprite 0x0C/0x2E, palette 0 / 2)
    const [ax, ay] = anchor(h.fx, h.y);
    sprite(g, bank, 'windgustfx', 'gust', s.tick, ax, ay - 12, (g, x, y) => { g.strokeStyle = 'rgba(220,240,255,.8)'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x - 10, y - 6 * i); g.lineTo(x + 10, y - 6 * i); g.stroke(); } }, h.dir > 0 ? 0 : 2, h.dir < 0);
  }
  for (const h of s.hazards) if (h.kind === 'widewave' && s.tick >= h.start) { // WideShot wave (sprite 0x10/0x37): forming, then travelling; AntiSwrd's wave (0x0C/0x14)
    const [ax, ay] = anchor(h.fx, h.y), t = s.tick - h.start;
    if (h.sprite) { sprite(g, bank, h.sprite, 'wave', t, ax, ay - 16, (g, x, y) => { g.strokeStyle = '#e0f0ff'; g.lineWidth = 3; g.beginPath(); g.arc(x - 10, y, 30, -1, 1); g.stroke(); }, 0, false); continue; }
    sprite(g, bank, 'widefx', t < 9 ? 'form' : 'wave', t < 9 ? t : t - 9, ax, ay - 16, (g, x, y) => { g.fillStyle = 'rgba(120,190,255,.8)'; g.beginPath(); g.ellipse(x, y, 8, 40, 0, 0, 7); g.fill(); }, 0, false);
  }
  for (const h of s.hazards) if (h.kind === 'formwave' && s.tick >= h.at) { // SlashCross's sword wave (t3 0x96 record 0x10: sprite 0x10/0x3B)
    const [ax, ay] = anchor(h.fx + (s.tick - h.at) * h.speed, h.y);
    sprite(g, bank, 'slashwavefx', 'wave', s.tick - h.at, ax, ay - 16, () => {}, 0, false); // 16 up, as the other t3 0x96 waves are drawn
  }
  for (const h of s.hazards) if (h.kind === 'formcrush') { // DustCross's crusher (t3 0xB0: sprite 0x08/0x0A, sliding 0x19, smashing 0x1A)
    const [ax, ay] = anchor(h.fx, h.y), smash = h.stop !== null;
    sprite(g, bank, 'dustcrushfx', smash ? 'smash' : 'slide', smash ? s.tick - h.stop : s.tick, ax, ay, () => {}, 0, false);
  }
  for (const h of s.hazards) if (h.kind === 'pulse') { // ElecPulse (sprite 0x10/0x40)
    const [ax, ay] = anchor(h.x, h.y);
    sprite(g, bank, 'pulsefx', 'pulse', s.tick - h.start, ax, ay - 16, (g, x, y) => { g.strokeStyle = '#e080ff'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 8, 14, 0, 0, 7); g.stroke(); }, h.pal, true);
  }
  for (const h of s.hazards) if (h.kind === 'shell' && (s.tick >= h.start || h.showWait)) { // IronShl: the Armadillo ball (t3 0x34); AuraHed: Heady's head (t3 0x92)
    const [ax, ay] = anchor(h.fx, h.y);
    sprite(g, bank, h.sprite || 'armadillo', h.seq || 'shell', Math.max(0, s.tick - h.start), ax, ay - (h.lift || 0), (g, x, y) => { g.fillStyle = '#b89030'; g.beginPath(); g.arc(x, y - 12, 12, 0, 7); g.fill(); }, h.pal, h.flip ?? true);
  }
  for (const h of s.hazards) if (h.kind === 'flame') { // burner flame (t3 0x4, sprite 0x0C/0x0E)
    const [ax, ay] = anchor(h.x, h.y);
    sprite(g, bank, 'burnerfx', 'flame', s.tick - h.born, ax, ay - 12, (g, x, y) => { g.fillStyle = 'rgba(255,140,40,.8)'; g.beginPath(); g.ellipse(x, y, 14, 9, 0, 0, 7); g.fill(); }, h.pal || 0); // BN5 ElemRage: palette by element (0x80EFDE4)
  }
  for (const h of s.hazards) if (h.kind === 'car') {
    const [ax, ay] = anchor(h.fx, h.y);
    if (car) { const f = frameAt(car[h.type] || car.coal, s.tick); g.save(); g.translate(Math.round(ax), 0); g.scale(-1, 1); g.drawImage(f.image, -f.originX, Math.round(ay - f.originY)); g.restore(); }
    else { g.fillStyle = '#556'; g.fillRect(ax - 16, ay - 20, 32, 16); g.fillStyle = '#a22'; g.fillRect(ax - 12, ay - 4, 24, 4); }
  }

  // SpoutMan: water bomb, hose stream, sprinkler, splashes
  const bub = bank?.get('bubblebomb'), hose = bank?.get('hosestream'), spr = bank?.get('sprinkler');
  for (const h of s.hazards) {
    if (h.kind === 'lob') {
      const k = Math.min(1, (s.tick - h.start) / (h.land - h.start));
      const [x0, y0] = anchor(h.x0, h.y0 ?? h.y), [x1, y1] = anchor(h.tx, h.y);
      const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - 20 - Math.sin(Math.PI * k) * 40;
      if (h.lit && ((h.land - s.tick) & 8)) { const [hx, hy] = anchor(h.tx, h.y); g.fillStyle = 'rgba(255,240,120,.45)'; g.fillRect(hx - PANEL_W / 2, hy - 18, PANEL_W, PANEL_H); }
      if (h.sprite && bank?.get(h.sprite)?.[h.seq]) sprite(g, bank, h.sprite, h.seq, s.tick, x, y + 20, null, h.pal || 0, true);
      else if (bub) { const f = frameAt(bub.fly, s.tick); g.drawImage(f.image, Math.round(x - f.originX), Math.round(y - f.originY)); }
      else { g.fillStyle = '#9cf'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
    }
    if (h.kind === 'stream') {
      const t = s.tick - h.start;
      // t3 0x17 at SpoutMan (animation 0), t4 0x2E on each panel between (animation 1) and at the tip (animation 2); all at
      // panel height (Z 1–2 px), the sprites carry the height themselves
      const pieces = [[h.x0, 'nozzle']]; for (let x = h.x0 - 1; x > h.tip; x--) pieces.push([x, 'stream']); pieces.push([h.tip, 'tip']);
      for (const [cx, part] of pieces) {
        const [ax, ay] = anchor(cx, h.y);
        if (hose?.[part]) sprite(g, bank, 'hosestream', part, t, ax, ay - 2, () => {}, 0, true); // the pieces take SpoutMan's direction flip (enemy side: mirrored)
        else if (part !== 'nozzle') { g.fillStyle = 'rgba(120,200,255,.85)'; g.fillRect(ax - PANEL_W / 2, ay - 22, PANEL_W, 10); }
      }
    }
  }
  for (const f of s.effects) {
    if (f.kind === 'splash' && f.t < 12) {
      const [ax, ay] = anchor(f.x, f.y);
      if (bub) { const fr = frameAt(bub.splash, f.t); g.drawImage(fr.image, Math.round(ax - fr.originX), Math.round(ay - 8 - fr.originY)); }
      else { g.strokeStyle = '#bdf'; g.lineWidth = 2; g.beginPath(); g.arc(ax, ay - 8, 4 + f.t, 0, 7); g.stroke(); }
    }
    if (f.kind === 'sprinkle' && f.t < 10) {
      const [ax, ay] = anchor(f.x, f.y);
      const key = ['horizontal', 'rising', 'vertical', 'falling'][f.dir];
      if (spr) { const fr = frameAt(spr[key], f.t); g.drawImage(fr.image, Math.round(ax - fr.originX), Math.round(ay - 16 - fr.originY)); }
      else { g.strokeStyle = '#8df'; g.lineWidth = 3; const d = [[1, 0], [1, -1], [0, 1], [1, 1]][f.dir]; g.beginPath(); g.moveTo(ax - d[0] * PANEL_W, ay - 16 - d[1] * 24); g.lineTo(ax + d[0] * PANEL_W, ay - 16 + d[1] * 24); g.stroke(); }
    }
  }

  // TomahawkMan: thrown axe and slash wave
  const axe = bank?.get('tomahawk'), awave = bank?.get('axewave');
  for (const h of s.hazards) {
    if (h.kind === 'axe') {
      if (h.fx === undefined) continue;
      const [x, y0] = anchor(h.fx, h.fy), y = y0 - 20;
      if (axe) { const f = frameAt(axe.spin, s.tick); g.drawImage(f.image, Math.round(x - f.originX), Math.round(y - f.originY)); }
      else { g.fillStyle = '#ccd'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
    }
    if (h.kind === 'axewave' && s.tick >= h.start) {
      const [ax, ay] = anchor(h.x, h.y), t = s.tick - h.start;
      if (awave) { const f = frameAt(awave.wave, t); g.save(); g.translate(Math.round(ax), 0); g.scale(-1, 1); g.drawImage(f.image, -f.originX, Math.round(ay - 14 - f.originY)); g.restore(); }
      else { g.strokeStyle = '#9df'; g.lineWidth = 3; g.beginPath(); g.arc(ax + 6, ay - 14, 12, 2, 4.3); g.stroke(); }
    }
  }

  for (const h of s.hazards) if (h.kind === 'chiptwister' && s.tick >= h.start) { // Tornado / Static chips (sprite 0x0C/0x17)
    const [ax, ay] = anchor(h.x, h.y);
    if (h.art) { sprite(g, bank, h.art.key, 's0', s.tick - h.start, ax, ay, () => {}, h.art.pal, true); continue; } // BN2 Twister / Blower
    sprite(g, bank, 'twisterfx', 'spin', s.tick - h.start, ax, ay, (g, x, y) => { g.strokeStyle = '#cfe'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(x, y - 6 - i * 8, 4 + i * 3, 3, 0, 0, 7); g.stroke(); } }, h.pal, false);
  }
  // TenguMan tornadoes
  const torn = bank?.get('tornado');
  for (const h of s.hazards) if ((h.kind === 'tornado' || h.kind === 'twister') && h.x !== undefined) {
    if (h.kind === 'tornado' && h.lit && s.tick - h.start < h.lit) { if (!((s.tick - h.start) & 8)) { g.fillStyle = 'rgba(255,240,80,.8)'; g.fillRect(h.x * PANEL_W + 3, FIELD_Y + h.y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9); } continue; } // lit while it falls (sub_80CCE64)
    const [ax, ay] = h.kind === 'twister' ? anchor(h.fx, h.fy) : anchor(h.drawX ?? h.x, h.drawY ?? h.y);
    if (h.kind === 'twister' && (h.fy < -0.5 || h.fy > 2.5)) continue;
    if (torn) { const f = frameAt(torn.spin, s.tick - h.start); g.drawImage(f.image, Math.round(ax - f.originX), Math.round(ay - f.originY)); }
    else { g.strokeStyle = '#aff'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(ax, ay - 6 - i * 8, 4 + i * 3, 3, 0, 0, 7); g.stroke(); } }
  }

  // GroundMan: drill clones and falling rocks
  const rock = bank?.get('rock');
  for (const h of s.hazards) {
    if (h.kind === 'missile') {
      const [ax, ay] = anchor(h.fx, h.y);
      sprite(g, bank, 'groundman', h.flying ? 'clonefly' : 'clone', s.tick - h.start, ax, ay, '#f90', 0, true);
    }
    if (h.kind === 'xrock') { // GroundCross rock (t3 0x1D, sprite 0x10/0x05): falls from Z 0x68, 0x2000 a frame faster each frame
      const k = s.tick - h.start, z = Math.max(0, 0x68 - 0.125 * k * (k + 1) / 2), [ax, ay] = anchor(h.x, h.y);
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(ax, ay - 2, 10, 3, 0, 0, 7); g.fill();
      if (rock) { const f = frameAt(rock.fall, k); g.drawImage(f.image, Math.round(ax - f.originX), Math.round(ay - 8 - z - f.originY)); }
      else { g.fillStyle = '#987'; g.beginPath(); g.arc(ax, ay - 8 - z, 8, 0, 7); g.fill(); }
    }
    if (h.kind === 'rock') {
      const fall = h.lit ?? h.start, [ax, ay] = anchor(h.x, h.y);
      if (s.tick < fall) { if (!((s.tick - h.start) & 4)) { g.fillStyle = 'rgba(255,240,80,.8)'; g.fillRect(h.x * PANEL_W + 3, FIELD_Y + h.y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9); } continue; } // t3 0x80: lit Param1 frames
      const k = Math.min(1, (s.tick - fall) / (h.land - fall));
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(ax, ay - 2, 6 + 6 * k, 3, 0, 0, 7); g.fill();
      const y = ay - 8 - (1 - k) * (h.lit !== undefined ? 160 : 120);
      if (rock) { const f = frameAt(rock.fall, s.tick - h.start); g.drawImage(f.image, Math.round(ax - f.originX), Math.round(y - f.originY)); }
      else { g.fillStyle = '#987'; g.beginPath(); g.arc(ax, y, 8, 0, 7); g.fill(); }
    }
  }
  for (const f of s.effects) if (f.kind === 'rockbreak' && f.t < 10) {
    const [ax, ay] = anchor(f.x, f.y);
    if (rock) { const fr = frameAt(rock.break, f.t); g.drawImage(fr.image, Math.round(ax - fr.originX), Math.round(ay - 8 - fr.originY)); }
    else { g.fillStyle = '#a98'; for (let i = 0; i < 4; i++) g.fillRect(ax - 10 + i * 6, ay - 10 - f.t, 4, 4); }
  }

  // DustMan: junk cube, scrap shots, suction lines
  const scrap = bank?.get('scrapshot');
  for (const h of s.hazards) {
    if (h.kind === 'junk') {
      const k = Math.min(1, (s.tick - h.start) / (h.land - h.start));
      const [x0, y0] = anchor(h.x0, h.y0), [x1, y1] = anchor(h.x, h.y);
      const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - Math.sin(Math.PI * k) * 50;
      sprite(g, bank, 'dustman', 'junk', 0, x, y, '#a85', 0, true); // frame 0 is the cube; the next frame is blank
    }
    if (h.kind === 'scrap') {
      const [ax, ay] = anchor(h.fx, h.y);
      if (scrap) { const f = frameAt(scrap.fly, s.tick - h.start); g.save(); g.translate(Math.round(ax), 0); g.scale(-1, 1); g.drawImage(f.image, -f.originX, Math.round(ay - 16 - f.originY)); g.restore(); }
      else { g.fillStyle = '#c66'; g.fillRect(ax - 6, ay - 18, 12, 5); }
    }
  }
  for (const f of s.effects) if (f.kind === 'suction' && f.t < 2) {
    const [ax, ay] = anchor(f.x, f.y);
    g.strokeStyle = 'rgba(220,220,200,.5)'; g.lineWidth = 1;
    for (let i = 0; i < 3; i++) { const off = ((s.tick * 3 + i * 25) % 70); g.beginPath(); g.moveTo(ax - 90 + off, ay - 24 + i * 8); g.lineTo(ax - 70 + off, ay - 24 + i * 8); g.stroke(); }
  }

  // BlastMan: blasts and fireballs (sequences of his own sprite)
  for (const h of s.hazards) {
    if (h.kind === 'blast') { const [ax, ay] = anchor(h.x, h.y); sprite(g, bank, 'blastman', 'bigring', s.tick - h.start, ax, ay, '#f60', 0, true); }
    if (h.kind === 'fireball' && h.x !== undefined) {
      const t = Math.min(1, ((s.tick - h.start) % h.step) / h.step);
      const [ax, ay] = anchor(h.x + h.dx * t, h.cy + h.dy * t);
      sprite(g, bank, h.sprite || 'blastman', h.seq, s.tick - h.start, ax, ay, '#f60', 0, h.dx < 0);
    }
  }

  // DiveMan: torpedoes (sequence of his own sprite)
  for (const h of s.hazards) if (h.kind === 'torpedo') {
    const k = Math.min(1, (s.tick - h.start) / (h.land - h.start));
    const [x0, y0] = anchor(h.x0, h.y0), [x1, y1] = anchor(h.x, h.y);
    sprite(g, bank, 'diveman', 'torpedo', s.tick - h.start, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - 12, '#9cf', 0, true);
  }

  // CircusMan: giant hands, hoop and lions (sequences of his own sprite)
  for (const h of s.hazards) {
    if (h.kind === 'clap' && s.tick <= h.hit + 6) {
      const [ax, ay] = anchor(h.cells[1][0], h.cells[1][1]), k = Math.min(1, (s.tick - h.start) / (h.hit - h.start));
      // the two hand sequences sit above and below the column; they close in on its middle
      sprite(g, bank, 'circusman', 'handl', 0, ax, ay + 30 * (1 - k), '#fff', 0, true);
      sprite(g, bank, 'circusman', 'handr', 0, ax, ay - 30 * (1 - k), '#fff', 0, true);
    }
    if (h.kind === 'hoop') { const [ax, ay] = anchor(h.x, h.y); sprite(g, bank, 'circusman', 'hoop', s.tick - h.start, ax, ay, '#f84', 0, true); }
    if (h.kind === 'bee' && h.look === 'fist') { const [ax, ay] = anchor(h.fx, h.fy); sprite(g, bank, 'snakearm', 'fist', s.tick, ax, ay, (g, x, y) => { g.fillStyle = '#e0b040'; g.beginPath(); g.arc(x, y - 12, 7, 0, 7); g.fill(); }, 0, true); }
    else if (h.kind === 'bee') { const [ax, ay] = anchor(h.fx, h.fy); if (bank?.get('beefx')?.fly) { sprite(g, bank, 'beefx', 'fly', s.tick, ax, ay, null, 0, true); continue; } g.fillStyle = '#ffd030'; g.beginPath(); g.ellipse(ax, ay - 22, 5, 4, 0, 0, 7); g.fill(); g.fillStyle = '#222'; g.fillRect(ax - 1, ay - 26, 2, 8); }
    if (h.kind === 'bolt') { const [ax, ay] = anchor(h.fx, h.fy ?? h.y), own = bank?.get(h.sprite)?.[h.seq]; sprite(g, own ? bank : null, h.sprite, h.seq, s.tick, ax, ay, h.seq === 'bubble' ? (g, x, y) => { g.strokeStyle = '#bff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y - 14, 7, 0, 7); g.stroke(); } : (g, x, y) => { g.fillStyle = '#cde'; g.fillRect(x - 8, y - 12, 16, 6); }, 0, true); }
    if (h.kind === 'portal' && s.tick >= h.start) {
      const [ax, ay] = anchor(h.fx ?? h.x, h.y), seq = h.dashing ? 'dash' : s.tick - h.start >= 11 ? 'lunge' : 'open';
      sprite(g, bank, 'eraseportal', seq, h.dashing ? s.tick - h.dash : s.tick - h.start - (seq === 'lunge' ? 11 : 0), ax, ay, (g, x, y) => { g.fillStyle = '#7a3cc0'; g.beginPath(); g.ellipse(x, y - 14, 10, 14, 0, 0, 7); g.fill(); }, 0, true);
    }
    if (h.kind === 'mine') {
      const [ax, ay] = anchor(h.x, h.y), flying = s.tick >= h.launch;
      sprite(g, bank, 'diveman', flying ? 'torpedo' : 'mine', s.tick - (flying ? h.launch : h.start), ax, ay, (g, x, y) => { g.fillStyle = '#4060a0'; g.beginPath(); g.arc(x, y - 8, 7, 0, 7); g.fill(); }, 0, true);
    }
    if (h.kind === 'shock' && h.x !== undefined && h.style === 'wind') {
      const [ax, ay] = anchor(h.x, h.y);
      g.strokeStyle = '#d0f0ff'; g.lineWidth = 2;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(ax, ay - 6 - i * 7, 6 + i * 3, 3, 0, 0, 7); g.stroke(); }
    } else if (h.kind === 'shock' && h.x !== undefined) {
      const [ax, ay] = anchor(h.x, h.y);
      g.fillStyle = '#c8a060'; g.beginPath(); g.moveTo(ax - 14, ay); g.lineTo(ax - 6, ay - 14); g.lineTo(ax, ay - 6); g.lineTo(ax + 6, ay - 16); g.lineTo(ax + 14, ay); g.fill();
    }
    if (h.kind === 'lion' && h.x !== undefined) {
      const f = ((s.tick - h.start) % h.step) / h.step, [ax, ay] = anchor(h.x - f, h.y);
      sprite(g, bank, 'circusman', 'lion', s.tick - h.start, ax, ay, '#da4', 0, true);
    }
  }

  // JudgeMan: whip lash and the book press
  for (const f of s.effects) {
    if (f.kind === 'lash' && f.t < 12) { const [ax, ay] = anchor(f.x - 2, f.y); sprite(g, bank, 'judgeman', 'lash', f.t, ax, ay - 14, '#ff0', 0, true); }
  }
  for (const h of s.hazards) if (h.kind === 'pressbook') { // t3 0x6D: JudgeMan's sprite, animation 0xA waiting, 0xB walking
    const [ax, ay] = anchor(h.fx, h.fy), walking = s.tick >= h.go;
    sprite(g, bank, 'judgeman', walking ? 'pressshut' : 'press', walking ? s.tick - h.go : s.tick - h.start, ax, ay, '#88f', 0, true);
  }

  // ElementMan strikes: lit panel, then an element-coloured burst (tower sprite for the basic one)
  for (const h of s.hazards) if (h.kind === 'estrike') {
    const [ax, ay] = anchor(h.x, h.y);
    if (s.tick < h.hit) {
      g.fillStyle = 'rgba(255,240,120,.45)'; g.fillRect(ax - PANEL_W / 2 + 2, ay - 14, PANEL_W - 4, 16);
      if (h.look === 'meteor' && bank?.has('elmeteor')) { const k = (h.hit - s.tick) / Math.max(1, h.hit - (h.start ?? h.hit - 17)); sprite(g, bank, 'elmeteor', 'fall', 0, ax + 30 * k, ay - 4 - 90 * k, () => {}, 1, false); }
      continue;
    }
    const t = s.tick - h.hit;
    if (h.elem === 'none') { sprite(g, bank, 'elementman', 'tower', t, ax, ay, '#a7d', 0, false); continue; }
    if (h.look === 'tower') { sprite(g, bank, 'elementman', 'tower', t, ax, ay, () => {}, 2, true); if (bank?.has('elementman')) continue; }
    if (h.look === 'meteor' && bank?.has('elmeteor')) { sprite(g, bank, 'elmeteor', 'fall', t, ax, ay - 4, () => {}, 1, false); continue; }
    if (h.look === 'hat') { sprite(g, bank, 'bighat', 'hat', t, ax, ay - 4, () => { g.fillStyle = '#7040a0'; g.fillRect(ax - 8, ay - 14, 16, 8); }, 0, true); continue; }
    if (h.look === 'sparkle' && bank?.has('elsparkle')) { sprite(g, bank, 'elsparkle', 'burst', t, ax, ay - 8, () => {}, 0, false); continue; }
    const col = { fire: '#ff7030', aqua: '#80d8ff', elec: '#fff060', wood: '#70e060', dark: '#b060ff', beast: '#ff9a30', feather: '#ff5060' }[h.elem];
    g.fillStyle = col; g.globalAlpha = 1 - t / 12;
    if (h.elem === 'elec') g.fillRect(ax - PANEL_W / 2, ay - 18, PANEL_W, 6);
    else { g.beginPath(); g.moveTo(ax - 10, ay); g.lineTo(ax, ay - 26 - t); g.lineTo(ax + 10, ay); g.fill(); }
    g.globalAlpha = 1;
  }

  // Colonel's missiles
  for (const h of s.hazards) if (h.kind === 'cmissile') {
    const [ax, ay] = anchor(h.x, h.y), k = Math.min(1, (s.tick - h.start) / (h.land - h.start));
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(ax, ay - 2, 4 + 6 * k, 3, 0, 0, 7); g.fill();
    sprite(g, bank, 'colonel', 'missile', 0, ax, ay - (1 - k) * 110, '#f84', 0, false);
  }

  // Hazards under actors.
  const wave = bank?.get('shockwave');
  for (const h of s.hazards) {
    if (h.kind === 'wave' && h.big) { const [ax, ay] = anchor(h.x, h.y); sprite(g, bank, 'diveman', 'wave', s.tick - h.start, ax, ay, '#46c', 0, true); continue; }
    if (h.kind === 'wave') {
      const [ax, ay] = anchor(h.x, h.y);
      if (wave) {
        const speed = h.anim || (h.step >= 20 ? 'slow' : h.step >= 10 ? 'medium' : 'fast'); // type3 0x16 animation 0 / 1 / 2 (22 / 16-11 / 6 frames per panel)
        sprite(g, bank, h.key || 'shockwave', speed, s.tick - h.start, ax, ay, () => {}, 0, !h.fromPlayer); // travels toward MegaMan (BN4 Mettaurs: their own wave)
        continue;
      }
      g.fillStyle = '#d8f4ff';
      g.beginPath(); g.moveTo(ax - 12, ay); g.lineTo(ax - 2, ay - 16); g.lineTo(ax + 4, ay); g.fill();
      g.beginPath(); g.moveTo(ax + 2, ay); g.lineTo(ax + 9, ay - 10); g.lineTo(ax + 12, ay); g.fill();
    }
  }
  const draw = [];
  for (const h of s.hazards) if (h.kind === 'junkshot') { // t3 0xB: a Falzar Beast feather (record 3) or thrown junk (record 6)
    const [ax, ay] = anchor(h.fx, h.y);
    if (h.feather) draw.push({ y: h.y + 0.05, fn: () => sprite(g, bank, 'beastfeather', 'fly', s.tick, ax, ay - 16, (g, x, y) => { g.fillStyle = '#ff5060'; g.fillRect(x - 8, y - 2, 16, 4); }, h.pal || 0) });
    else draw.push({ y: h.y + 0.05, fn: () => { g.fillStyle = '#8a6a4a'; g.fillRect(ax - 7, ay - 26, 14, 12); g.strokeStyle = '#3a2a1a'; g.strokeRect(ax - 6.5, ay - 25.5, 13, 11); } });
  }
  const p = s.player;
  // Cybeast attack objects (hazard 'bx') and their effects ('bfx'): ROM sprites at a panel, a px offset and a height
  for (const h of s.hazards) if (h.kind === 'hwheel' && s.tick >= h.start) { // Silver BassCross HellzRolling wheel (t3 0xC0, BN5 sprite 0x10/0x4F): drops from 80 px back and 160 up, then rolls
    const t = s.tick - h.start, k = Math.min(1, t / (h.land - h.start)), m = h.mode === 'roll' && h.end == null ? h.t / h.every : 0;
    const [ax, ay] = anchor(k < 1 ? h.x - (1 - k) * 2 : h.x + m, k < 1 ? h.y : h.y + ((h.ny ?? h.y) - h.y) * m);
    if (k >= 1 && h.end == null && !(t & 4) && h.x <= 5) { g.fillStyle = 'rgba(255,240,80,.6)'; g.fillRect(h.x * PANEL_W + 3, FIELD_Y + h.y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9); } // object_highlightPanel
    draw.push({ y: h.y + 0.05, fn: () => sprite(g, bank, 'bn5hellzwheel', h.end != null ? 'end' : 'roll', h.end != null ? s.tick - h.end + 5 : t, ax, ay - (1 - k) * 160, (g, x, y) => { g.fillStyle = '#a0208a'; g.beginPath(); g.arc(x, y - 10, 10, 0, 7); g.fill(); }) });
  }
  for (const h of s.hazards) if (h.kind === 'bwheel') { // Hell's Rolling wheel (Bass sequence 45)
    const k = Math.min(1, (s.tick - h.start) / 20), [ax, ay] = anchor(h.x + (1 - k) * 2, h.y);
    if (s.tick >= h.land && !((s.tick - h.start) & 4)) { g.fillStyle = 'rgba(255,240,80,.6)'; g.fillRect(h.x * PANEL_W + 3, FIELD_Y + h.y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9); }
    draw.push({ y: h.y + 0.05, fn: () => sprite(g, bank, 'bass', 'wheel', s.tick - h.start, ax, ay - (1 - k) * 160, (g, x, y) => { g.fillStyle = '#304'; g.beginPath(); g.arc(x, y - 10, 10, 0, 7); g.fill(); }, 0, true) });
  }
  for (const h of s.hazards) if (h.kind === 'fn') { // BN5 / BN4 Navi attack objects: flashing panels (object_highlightPanel) and their ROM sprite
    if (h.lit && !(h.t & 4)) for (const [x, y] of h.lit) { g.fillStyle = 'rgba(255,240,80,.6)'; g.fillRect(x * PANEL_W + 3, FIELD_Y + y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9); }
    const d = h.draw; if (!d) continue;
    const [ax, ay] = anchor(d.x, d.y);
    draw.push({ y: d.y + 0.06, fn: () => { SHADE.v = d.shade; if (d.alpha != null) { g.save(); g.globalAlpha = d.alpha; } sprite(g, bank, d.key, d.seq, d.t ?? h.t, ax + (d.dx || 0), ay - (d.z || 0), () => {}, d.pal || 0, !!d.flip, !!d.vflip); if (d.alpha != null) g.restore(); SHADE.v = undefined; } }); // d.alpha: see-through (a BN3 aura) // d.shade: a colour shader (afterimages)
  }
  for (const h of s.hazards) if (h.kind === 'bx' && h.lit && !((s.tick - h.start) & 4)) for (const [x, y] of h.lit) { g.fillStyle = 'rgba(255,240,80,.8)'; g.fillRect(x * PANEL_W + 3, FIELD_Y + y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9); } // object_highlightPanel
  for (const h of s.hazards) if (h.kind === 'bx' && h.draw && s.tick >= h.start) {
    const t = s.tick - h.start, fx = h.x + (h.vx || 0) * t, fy = h.y + (h.vy || 0) * t, z = (h.z || 0) + (h.vz || 0) * t, d = h.draw;
    const [ax, ay] = anchor(fx, fy), seq = h.fading && d.end ? d.end : d.seq;
    draw.push({ y: fy + (d.z ? -0.4 : 0.05), fn: () => sprite(g, bank, d.key, seq, h.fading && d.end ? s.tick - h.until + (h.fade || 0) : t, ax + (d.dx || 0), ay - z - (d.z || 0), () => {}, d.pal || 0, !!d.flip) });
  }
  for (const f of s.effects) if (f.kind === 'bfx' && f.t < f.life && f.t >= 0) {
    if (f.once) { const fr = bank?.get(f.key, f.pal || 0)?.[f.seq]; if (fr && !fr[fr.length - 1].loop && f.t >= fr.reduce((n, q) => n + q.ticks, 0)) continue; } // an effect object that ends with its animation
    const o = f.follow !== undefined ? s.enemies.find(e => e.id === f.follow) : null;
    if (f.follow !== undefined && (!o || o.hp <= 0 || o.hidden)) continue;
    const [ax, ay] = anchor(o ? o.drawX ?? o.x : f.x, o ? o.drawY ?? o.y : f.y);
    draw.push({ y: (o ? o.drawY ?? o.y : f.y) + 0.06, fn: () => { if (f.blend) { g.save(); g.globalCompositeOperation = f.blend; } sprite(g, bank, f.key, f.seq, f.t, ax + (f.dx || 0) + (f.vx || 0) * f.t + (f.orbit ? f.orbit.r * Math.cos(f.orbit.a0 + f.orbit.da * f.t) : 0), ay - (o ? o.z || 0 : (f.z || 0) + (f.vz || 0) * f.t) + (f.orbit ? 0.5 * f.orbit.r * Math.sin(f.orbit.a0 + f.orbit.da * f.t) : 0), () => {}, f.pal || 0, !!f.flip || !!o); if (f.blend) g.restore(); } });
  }
  const playerDrawAt = draw.length;
  const moleHide = p.moleT > 0 && p.state === 'idle'; // BN3 Mole: hidden underground while standing (0x8002DD0); the mound is app-drawn
  if (moleHide) { const [mx, my] = anchor(p.x, p.y); g.fillStyle = '#7a5530'; g.beginPath(); g.ellipse(mx, my - 3, 12, 5, 0, 0, 7); g.fill(); }
  if (p.hp > 0 && !p.away && !((p.invuln > 0 || p.invis > 0) && p.state !== 'flinch' && (s.tick >> 1) & 1)) { // invisible (colour bug) flashes like invincibility
    const [ax, ay0] = anchor(p.drawX ?? p.x, p.drawY ?? p.y), ay = ay0 - Math.round(p.drawZ || 0); // drawZ: a leap (HeatPres)
    draw.push({ y: p.y, fn: () => {
      if (p.barrier > 0 && p.barrierArt && bank?.get(p.barrierArt.key)) { g.save(); g.beginPath(); g.rect(0, 0, 240, ay + 1); g.clip(); sprite(g, bank, p.barrierArt.key, 's0', s.tick, ax, ay - 1, () => {}, p.barrierArt.pal, false); g.restore(); } // BN2 ElecAura's glow, behind him; below it the sprite holds "200", which the game overwrites with the aura's own number
      // Vulcan: raise (animation 0xA), then animation 0xD again for every shot (0x80EBF6E)
      const gap = p.anim === 'vulcan' && p.chip ? chipBehaviour(p.chip.name)?.gap : 0;
      const [an, at] = gap && p.animT >= 2 ? ['vulcanfire', (p.animT - 2) % gap] : [p.anim, p.animT];
      const look = formLook(s, bank), seqN = bank?.seqOf?.(look.key, an), front = !look.att || !look.layers || look.layers[seqN] !== 0;
      const fl = !!p.facingBack, fd = fl ? -1 : 1; // ShadowSoul's charged sword: slashing back from behind the target
      const parts = look.style ? styleArms(p) : look.link ? linkArms(p, s.link) : look.nn ? nnArms(p, look.buster) : !look.soul ? armParts(p, s.form?.tf ?? 0) : s.form.soul.game === 'bn5' ? soulArms(p, s.form.soul) : bn4Arms(p, s.form.soul);
      if (look.wing !== undefined) sprite(g, bank, 'falzarwing', an, at, ax, ay, () => {}, look.wing, fl);
      if (look.att && !front) sprite(g, bank, look.att, an, at, ax, ay, () => {}, look.attPal || 0, fl);
      const bodyAn = look.link ? linkRole(bank, an) : look.nn && parts.length && !bank?.get(look.key, look.pal)?.[an] ? 'buster' : an; // Normal Navi: a weapon without its own pose takes the gun pose (app)
      sprite(g, bank, look.key, bodyAn, at, ax, ay, placeholderNavi, look.pal, fl);
      if (look.link && s.link?.cape && s.link.cape.on.includes(bodyAn) && bank?.has?.(s.link.cape.key)) sprite(g, bank, s.link.cape.key, s.link.cape.role, at, ax, ay, () => {}, look.pal, fl); // a cloak drawn over the body (BN4.5 Bass)
      if (look.att && front) sprite(g, bank, look.att, an, at, ax, ay, () => {}, look.attPal || 0, fl);
      const A4 = p.state === 'chip' && p.chip?.bn4arm; // a BN4 chip's own arm (t1 0x5 via table 0x80CD524): at the body, its animation by plan
      if (A4?.solo) { const own = A4.flash ? parts.filter(a => a.key !== 'busterflash') : []; parts.length = 0; parts.push(...own); } // a BN1 / BN2 chip's own arm takes the place of the buster or blade
      if (A4) { const k = A4.plan.filter(([t0]) => p.stateT >= t0).pop(); if (k?.[1]) parts.push({ key: A4.key, seq: k[1], t: p.stateT - k[0], dx: 0, dz: 0, pal: A4.pal || 0 }); }
      for (const a of parts) sprite(g, bank, a.key, a.seq, a.t, ax + a.dx * fd, ay - a.dz, () => {}, a.pal || 0, fl);
      if (look.nn && !parts.length && nnReady(bodyAn, at)) sprite(g, bank, 'busterarm', 'arm', 0, ax + NN_READY.dx * fd, ay + NN_READY.dy, () => {}, { base: 0, swap: look.buster }, fl);
      const mood = emotionOf(s); // Angry: red tint (colour shader 0xF, sub_80143E4); Full Synchro: flashing (sub_8016CA4); app-drawn tints
      if (mood === 'angry' || (mood === 'synchro' && (s.tick >> 2) & 1)) {
        g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = mood === 'angry' ? 0.35 : 0.45;
        const c = document.createElement('canvas'); c.width = c.height = 96; const cg = c.getContext('2d');
        sprite(cg, bank, formLook(s, bank).key, look.link ? linkRole(bank, an) : an, at, 48, 80, () => {}, formLook(s, bank).pal); cg.globalCompositeOperation = 'source-in'; cg.fillStyle = mood === 'angry' ? '#ff3020' : '#80c8ff'; cg.fillRect(0, 0, 96, 96);
        g.drawImage(c, ax - 48, ay - 80); g.restore();
      }
      // Navi Customizer abilities: the game's barrier (t4 0x7) and guard (t3 0x2B) sprites; app-drawn without a ROM
      const [box, boy] = look.link ? chestOffset(bank, look.key) : [0, 0]; // owner, 13 Dec 2026: barriers and guards centred on the Navi in use, not MegaMan's height
      const artOn = p.barrier > 0 && p.barrierArt && bank?.get(p.barrierArt.key);
      if (artOn) text(g, String(p.barrierMin || p.barrier), ax + box, ay + 8, '#fff', 'center'); // BN2 ElecAura: its number (its glow is drawn behind him)
      else if (p.barrier > 0 && bank?.get('barrierfx')) { g.save(); g.globalAlpha = 0.5; sprite(g, bank, 'barrierfx', 'barrier', s.tick, ax + box, ay - 2 + boy, () => {}); g.restore(); } // on MegaMan's X / Y / Z, Y16 − 2 (sub_80E0B8C); see-through (blend level not traced)
      else if (p.barrier > 0) { g.strokeStyle = 'rgba(140,220,255,.8)'; g.lineWidth = 1; g.beginPath(); g.ellipse(ax + box, ay - 16 + boy, 15, 20, 0, 0, 7); g.stroke(); }
      if (p.state === 'guard' && p.metGuard && bank?.get('bn1:0:6f')) sprite(g, bank, 'bn1:0:6f', p.stateT < 8 ? 's0' : p.guardHitT > 0 ? 's2' : 's1', p.stateT < 8 ? p.stateT : p.stateT - 8, ax, ay, () => {}, 0, false); // BstrGard's helmet (BN1 t3 7, sprite 0x6F)
      else if (p.state === 'guard' && bank?.get('guardfx')) sprite(g, bank, 'guardfx', p.guardReflect ? (p.guardHitT > 0 ? 'reflectHit' : 'reflect') : (p.guardHitT > 0 ? 'shieldHit' : 'shield'), p.stateT, ax + 16 + box, ay - 16 + boy, () => {});
      else if (p.state === 'guard') { g.fillStyle = p.guardReflect ? 'rgba(255,240,120,.55)' : 'rgba(160,200,255,.55)'; g.fillRect(ax + 10 + box, ay - 34 + boy, 6, 30); g.strokeStyle = '#fff'; g.strokeRect(ax + 10.5 + box, ay - 33.5 + boy, 5, 29); }
      if (p.state === 'antidmg' && (s.tick >> 1) & 1) { g.strokeStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(ax + box, ay - 16 + boy, 13, 18, 0, 0, 7); g.stroke(); }
      if (p.charge >= val('chargeDelay')) { // the charge aura (t4 0x8): charging from 10 held ticks, charged at full; palette 2, arm offset (2, 0)
        const full = p.charge >= (s.chargeTime ?? val('chargeTime'));
        const [cox, coy] = look.link ? chestOffset(bank, look.key) : [0, 0]; // owner, 12 Dec 2026: centred on a playable Navi's chest, where his arm is
        if (s.chaos && bank?.has('chaosfx')) sprite(g, bank, 'chaosfx', full ? 'window' : 'charging', p.holdT - (full ? s.chargeTime : val('chargeDelay')), ax + 2 + cox, ay + coy, () => {}, 0); // BN5 Chaos: sprite 0x14/0x1C; at full charge animation 4 (the game's release window, always open here by owner rule)
        else sprite(g, bank, 'chargefx', full ? 'charged' : 'charging', p.holdT - (full ? (s.chargeTime ?? val('chargeTime')) : val('chargeDelay')), ax + 2 + cox, ay + coy, () => {}, 2);
      }
      if (p.bubble > 0) sprite(g, bank, 'bubblefx', 'bubble', s.tick, ax + box, ay - 16 + boy, () => { g.strokeStyle = 'rgba(200,230,255,.8)'; g.beginPath(); g.arc(ax + box, ay - 16 + boy, 16, 0, 7); g.stroke(); }); // bubble (colour bug)
      if (p.frozen && p.paralyzed > 0) { g.fillStyle = 'rgba(180,230,255,.55)'; g.fillRect(ax - 12, ay - 34, 24, 34); } // frozen on ice
      else if (p.paralyzed > 0 && (s.tick >> 1) & 1) { // paralysis: flicker bright
        g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6;
        sprite(g, bank, formLook(s, bank).key, look.link ? linkRole(bank, p.anim) : p.anim, p.animT, ax, ay, () => {}, formLook(s, bank).pal); g.restore();
      }
    } });
  }
  if (moleHide) draw.splice(playerDrawAt);
  if (p.ironT > 0) for (const d of draw.slice(playerDrawAt)) { const f0 = d.fn; d.fn = () => { g.save(); g.filter = 'grayscale(1) brightness(1.25)'; f0(); g.restore(); }; } // BN1 IronBody: palette 3 (app-drawn iron grey)
  if (p.stoneT > 0) for (const d of draw.slice(playerDrawAt)) { const f0 = d.fn; d.fn = () => { g.save(); g.filter = 'grayscale(1) brightness(1.7)'; f0(); g.restore(); }; } // BN2 StoneBod: the game swaps in palette 0x36 (app-drawn grey)
  if (p.shadowT > 0) for (const d of draw.slice(playerDrawAt)) { const f0 = d.fn; d.fn = () => { g.save(); g.globalAlpha = 0.5; f0(); g.restore(); }; } // BN3 Shadow: drawn see-through (app-drawn)
  for (const e of s.enemies) {
    if (e.hp <= 0 && e.deadT !== undefined && e.kind !== 'coil' && e.deadT < DELETE.hold + DELETE.fade && !e.hidden) { // deletion (0x801746E / 0x80174BE)
      const [ax, ay] = anchor(e.drawX ?? e.x, e.drawY ?? e.y), seqs = bank?.get(e.sprite, e.palette);
      const role = seqs?.flinch ? 'flinch' : e.anim, flip = (e.kind !== 'coil' || !!e.flip) && !e.faceBack && !e.facesLeft;
      const t = e.deadT - DELETE.hold, fn = c => sprite(c, bank, e.sprite, role, e.deadT, 64, 80, () => {}, e.palette, flip);
      draw.push({ y: e.drawY ?? e.y, fn: () => t < 0 ? (fn(dissolveCtx()), blitDissolve(g, ax, ay, 1, 1)) : (fn(dissolveCtx()), blitDissolve(g, ax, ay, (t >> 1) + 1, Math.max(0, 16 - (t >> 1)) / 16)) });
      continue;
    }
    if ((e.hp <= 0 && !e.spared) || e.hidden || (p.blind > 0 && e.kind !== 'coil')) continue; // blind: the enemy actors are hidden (blindVisualHandledHere_8016934 from the virus / Navi AI hooks); their shots and field objects stay
    const [ax, ay0] = anchor(e.drawX ?? e.x, e.drawY ?? e.y);
    const ay = ay0 - (e.z || 0);
    const fallback = e.big ? placeholderBeast : e.kind === 'navi' ? placeholderEnemyNavi : e.kind === 'coil' ? placeholderCoil : placeholderVirus;
    if (e.hover && bank?.get(e.sprite)?.shadow) sprite(g, bank, e.sprite, 'shadow', 0, ax + 30, ay0, () => {}, e.palette, true); // under his talons
    else if (e.z > 0) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(ax, ay0 - 2, e.hover ? 30 : 10, e.hover ? 8 : 4, 0, 0, 7); g.fill(); }
    const flip = (e.kind !== 'coil' || !!e.flip) && !e.faceBack && !e.facesLeft; // BN3 sprites already face left (owner, 13 Dec 2026)
    if (e.holes) for (const [hx, hy] of e.holes) { // SnakeArm: its hole stays behind while it is out
      const [bx, by] = anchor(hx, hy);
      draw.push({ y: hy - 0.01, fn: () => sprite(g, bank, 'snakearm', 'hole', s.tick, bx, by, () => {}, e.palette, true) });
    }
    if (e.fist) { // Cragger's rock fist, punched down onto MegaMan's panel (object type1 0x02)
      const k = Math.min(1, (s.tick - e.fist.start) / Math.max(1, e.fist.land - e.fist.start)), [fx, fy] = anchor(e.fist.x, e.fist.y);
      draw.push({ y: e.fist.y + 0.01, fn: () => sprite(g, bank, 'craggerarm', 'catch', 0, fx + 20 * (1 - k), fy - 40 * (1 - k), (g, x, y) => { g.fillStyle = '#999'; g.beginPath(); g.arc(x, y - 12, 10, 0, 7); g.fill(); }, e.palette, true) });
    }
    draw.push({ y: e.drawY ?? e.y, fn: () => {
      SHADE.v = e.shade; // BN4 colour shader (sprite_setColorShader 0x8002F22 → IWRAM 0x3005AC8): mode 0 adds, mode 1 subtracts (c, c, c), saturating per channel
      if (!(e.flashInv > 0 && (s.tick >> 1) & 1)) sprite(g, bank, e.sprite, e.anim, e.animT, ax, ay, fallback, e.palette, flip);
      if (e.sprite === 'normalnavi' && !(e.flashInv > 0 && (s.tick >> 1) & 1)) { // F123: the CPU NormalNavi's arm
        if (e.anim === 'cannon') sprite(g, bank, 'bn4cannon', NN_CANNON[[0, 1, 2, 0][e.variant] ?? 0], e.animT, ax, ay, () => {}, 0, flip); // the Cannon the game attaches to his gun pose (0x80B5880: record [0, 1, 2, 0][version]); without it the pose ends in a bare rod
        else if (nnReady(e.anim, e.animT)) sprite(g, bank, 'busterarm', 'arm', 0, ax + (flip ? -1 : 1) * NN_READY.dx, ay + NN_READY.dy, () => {}, { base: 0, swap: nnArmColors(bank, e.palette) }, flip);
      }
      SHADE.v = undefined; // ROM sprites face right; Navis and viruses face MegaMan; flashing after a flinching hit: every other 2 frames
      if (e.bubble > 0) sprite(g, bank, 'bubblefx', 'bubble', s.tick, ax, ay - 16, () => { g.strokeStyle = 'rgba(200,230,255,.8)'; g.beginPath(); g.arc(ax, ay - 16, 16, 0, 7); g.stroke(); }); // bubbled (BubbleStar)
      if (e.frozen && e.paralyzed > 0) { g.fillStyle = 'rgba(180,230,255,.55)'; g.fillRect(ax - 14, ay - 38, 28, 38); } // BN2 freeze (app-drawn ice)
      else if (e.paralyzed > 0 && (s.tick >> 1) & 1) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6; sprite(g, bank, e.sprite, e.anim, e.animT, ax, ay, () => {}, e.palette, flip); g.restore(); } // paralysed: flicker bright (app-drawn)
      if (e.family === 'Cragger' && !e.fist) sprite(g, bank, 'craggerarm', e.anim, e.animT, ax, ay, () => {}, e.palette, flip);
      if (e.kind === 'coil' && e.discharge > 0 && !bank?.has('eleccoil')) { g.strokeStyle = '#80f0ff'; g.lineWidth = 2; g.beginPath(); g.moveTo(ax, FIELD_Y); g.lineTo(ax, FIELD_Y + 3 * PANEL_H); g.stroke(); }
      if (e.guard) { g.fillStyle = 'rgba(200,230,255,.7)'; g.fillRect(ax - 18, ay - 34, 3, 28); }
      // no box on a hit (owner, 12 Dec 2026): the games have none — only the hit spark and, after a flinching hit, the blinking (flashInv)
      if (e.showPower) text(g, String(e.power), ax, ay - 17, '#fff', 'center'); // BN2's element balls show the power they carry
      if (!e.noHp) text(g, String(e.showHp ?? e.hp), ax, ay + 6, '#fff', 'center');
    } });
  }
  storyModeDraw(g, s, bank, draw, { anchor, sprite, PANEL_W, PANEL_H, FIELD_Y }); // a story objective's own pieces (engine 1.15)
  draw.sort((a, b) => a.y - b.y).forEach(d => d.fn());
  // Queued chips above MegaMan (0x801C082): the next chip's icon, once per queued chip, each copy 2 px up and back.
  if (s.queue.length && s.phase === 'battle' && !s.timestop && !s.banner && p.hp > 0) {
    const [ax, ay] = anchor(p.drawX ?? p.x, p.drawY ?? p.y);
    const icon = bank?.chips?.icon(CHIP_DATA[s.queue[0].name]?.id);
    for (let k = s.queue.length - 1; k >= 0; k--) {
      const x = Math.round(ax) - 1 - 2 * k, y = Math.round(ay) - 57 - 2 * k;
      if (icon) g.drawImage(icon, x, y);
      else { g.fillStyle = '#c8c8c8'; g.fillRect(x, y, 16, 16); g.fillStyle = '#585868'; g.fillRect(x + 1, y + 1, 14, 14); }
    }
  }

  // ElecMan charge sparkle at his hand
  const aura = bank?.get('elecaura');
  for (const f of s.effects) if (f.kind === 'aura' && f.t < (f.life ?? 30)) {
    const e = s.enemies.find(o => o.id === f.owner);
    if (!e || e.hp <= 0) continue;
    const [ax, ay] = anchor(e.drawX ?? e.x, e.drawY ?? e.y);
    if (aura) { const fr = frameAt(aura.spark, f.t); g.drawImage(fr.image, Math.round(ax - 14 - fr.originX), Math.round(ay - 26 - fr.originY)); }
    else { g.fillStyle = (f.t >> 1) & 1 ? '#fff' : '#ffe040'; g.beginPath(); g.arc(ax - 14, ay - 26, 3, 0, 7); g.fill(); }
  }
  // ElecMan row lightning (object type3 0x1E), from his hand toward MegaMan
  for (const h of s.hazards) if (h.kind === 'rowbolt') {
    const [ax, ay] = anchor(h.x, h.y);
    const img = bank?.get('elecbolt') && frameAt(bank.get('elecbolt').horizontal, s.tick - h.start).image;
    if (img) { g.save(); g.translate(Math.round(ax - 12), 0); g.scale(-1, 1); g.drawImage(img, 0, Math.round(ay - 22 - img.height / 2)); g.restore(); }
    else { g.strokeStyle = '#ffd040'; g.lineWidth = 3; g.beginPath(); g.moveTo(ax - 12, ay - 22); for (let x = ax - 24; x > -10; x -= 10) g.lineTo(x, ay - 22 + (((x / 10) | 0) & 1 ? -5 : 5)); g.stroke(); }
  }
  // SlashMan claw swipes and kunai (sprites drawn for a right-facing user; mirrored for the enemy side)
  const claw = bank?.get('clawfx'), kun = bank?.get('kunai');
  const mirrored = (img, x, y, ox, oy) => { g.save(); g.translate(Math.round(x), 0); g.scale(-1, 1); g.drawImage(img, -ox, Math.round(y - oy)); g.restore(); };
  for (const f of s.effects) if (f.kind === 'claw' && f.t < 14) {
    const [ax, ay] = anchor(f.x, f.y);
    if (claw) { const fr = frameAt(claw[f.shape], f.t); mirrored(fr.image, ax, ay - 14, fr.originX, fr.originY); }
    else { g.strokeStyle = '#80ffe0'; g.lineWidth = 2; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(ax + 8 + i * 5, ay - 36); g.lineTo(ax - 4 + i * 5, ay); g.stroke(); } }
  }
  for (const h of s.hazards) if (h.kind === 'kunai') {
    const t = s.tick - h.start, [ax, ay] = anchor(h.fx ?? h.x, h.y);
    if (kun) { const fr = frameAt(kun[t > h.spin ? 'fly' : 'spin'], t); mirrored(fr.image, ax, ay - 14, fr.originX, fr.originY); }
    else { g.fillStyle = '#ccd'; g.beginPath(); g.moveTo(ax - 8, ay - 14); g.lineTo(ax + 6, ay - 18); g.lineTo(ax + 6, ay - 10); g.fill(); }
  }
  for (const f of s.effects) if (f.kind === 'spark' && f.t < 8) {
    const [ax, ay] = anchor(f.x, f.y);
    g.fillStyle = f.t & 2 ? '#ffffff' : '#fff070'; g.beginPath(); g.arc(ax, ay - 16, 10 - f.t, 0, 7); g.fill();
  }
  const bolt = bank?.get('elecbolt');
  for (const f of s.effects) {
    if ((f.kind === 'bolt-v' || f.kind === 'bolt-h') && f.t < 12) {
      const [ax, ay] = anchor(f.x, f.y);
      if (bolt) {
        const img = frameAt(bolt[f.kind === 'bolt-v' ? 'vertical' : 'horizontal'], f.t).image;
        if (f.kind === 'bolt-v') g.drawImage(img, Math.round(ax - img.width / 2), Math.round(ay - img.height));
        else { // drawn for a right-facing caster; mirror so the hand end sits at ElecMan
          g.save(); g.translate(Math.round(ax + 20), 0); g.scale(-1, 1);
          g.drawImage(img, 0, Math.round(ay - 16 - img.height / 2)); g.restore();
        }
      } else {
        g.strokeStyle = '#ffe860'; g.lineWidth = 3; g.beginPath();
        if (f.kind === 'bolt-v') { g.moveTo(ax, 0); g.lineTo(ax - 5, ay - 30); g.lineTo(ax + 4, ay - 18); g.lineTo(ax, ay); }
        else { g.moveTo(ax + 20, ay - 14); for (let x = ax; x > -20; x -= 12) g.lineTo(x, ay - 14 + ((x / 12) & 1 ? -5 : 5)); }
        g.stroke();
      }
    }
    if (f.kind === 'slash' && f.t < 14) {
      const fx = bank?.get('swordfx', f.pal || 0); // the element swords' slash takes palette sub − 11 (BN6 0x80EB9A0)
      if (fx) { // game slash sprite, mirrored for an enemy swinging left
        const seq = { wide: ['wide'], long: ['long'], both: ['wide', 'long'], sword: ['sword'] }[f.area];
        const [ax, ay] = anchor(f.flip ? f.x + 1 : f.x - 1, f.y);
        for (const k of seq) {
          const fr = frameAt(fx[k], f.t);
          if (f.flip) { g.drawImage(fr.image, Math.round(ax - 20 - fr.originX), Math.round(ay - 12 - fr.originY)); continue; } // swinging right (DarkMech from behind)
          g.save(); g.translate(Math.round(ax + 20), 0); g.scale(-1, 1);
          g.drawImage(fr.image, -fr.originX, Math.round(ay - 12 - fr.originY)); g.restore();
        }
      } else if (f.t < 10) {
        const cells = { wide: [[-1, -1], [-1, 0], [-1, 1]], long: [[-1, 0], [-2, 0]], both: [[-1, -1], [-1, 0], [-1, 1], [-2, 0]], sword: [[-1, 0]] }[f.area];
        g.strokeStyle = 'rgba(255,140,230,.9)'; g.lineWidth = 3;
        for (const [dx, dy] of cells) {
          const [ax, ay] = anchor(f.x + dx, f.y + dy);
          if (f.y + dy < 0 || f.y + dy > 2) continue;
          g.beginPath(); g.arc(ax + 10, ay - 12, 14, Math.PI * 0.6, Math.PI * 1.4); g.stroke();
        }
      }
    }
    if (f.kind === 'counter' && f.t < 20) { // counter hit: a pink ring (app-drawn; the game's ring object is not decoded)
      const [cx, cy] = anchor(f.x, f.y); g.strokeStyle = `rgba(255,120,200,${1 - f.t / 20})`; g.lineWidth = 2;
      g.beginPath(); g.arc(cx, cy - 16, 6 + f.t, 0, 7); g.stroke();
    }
    if (f.kind === 'star' && bank?.get('shurikenfx')) { // AntiDmg's shuriken (t3 0xC2): falls onto the enemy, then lands
      const [sx, sy] = anchor(f.x, f.y);
      if (f.t < 12) sprite(g, bank, 'shurikenfx', 'fall', f.t, sx, sy - 16 - (12 - f.t) * 6, () => {});
      else if (f.t < 24) sprite(g, bank, 'shurikenfx', 'land', f.t - 12, sx, sy, () => {});
      continue;
    }
    if (f.kind === 'star' && f.t < 16) { // AntiDmg's star (app-drawn)
      const [sx, sy] = anchor(f.x, f.y), r = 8 - f.t / 4; g.fillStyle = '#e8e8f0'; g.beginPath();
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + f.t / 3, rr = k & 1 ? r / 3 : r; g.lineTo(sx + Math.cos(a) * rr, sy - 18 - (16 - f.t) * 2 + Math.sin(a) * rr); }
      g.fill();
    }
    if (f.kind === 'guard' && f.t < 10) {
      const [ax, ay] = anchor(f.x, f.y);
      g.fillStyle = 'rgba(200,230,255,.8)'; g.fillRect(ax - 16, ay - 34, 4, 28);
    }
  }
  const target = bank?.get('target');
  for (const e of s.enemies) if (e.hp > 0 && e.target) {
    const [ax, ay] = anchor(e.target.x, e.target.y);
    if (target) {
      const f = frameAt(target[e.target.locked ? 'lock' : 'search'], e.target.locked ? e.stateT : e.target.t);
      g.drawImage(f.image, Math.round(ax - f.originX), Math.round(ay - 12 - f.originY));
    } else {
      g.strokeStyle = e.target.locked ? '#ff5050' : '#80ff40'; g.lineWidth = 1;
      g.beginPath(); g.arc(ax, ay - 12, 8, 0, 7); g.moveTo(ax - 10, ay - 12); g.lineTo(ax + 10, ay - 12); g.moveTo(ax, ay - 22); g.lineTo(ax, ay - 2); g.stroke();
    }
  }
  for (const h of s.hazards) if (h.kind === 'dragon' && h.pos) { // Dragon chips (sprite 4/0x10): four body pieces trail the head
    for (let k = 4; k >= 0; k--) {
      const q = k ? dragonAt(h.t - 3 * k, h.col) : h.pos; if (!q) continue;
      const [ax, ay] = anchor(q.x, q.y);
      sprite(g, bank, 'dragonchip', k ? 'body' : q.dir, h.t, ax, ay - 12, (g, x, y) => { g.fillStyle = k ? '#c04020' : '#e06030'; g.beginPath(); g.arc(x, y, k ? 7 : 10, 0, 7); g.fill(); }, h.pal, true); // flipped to face the enemy side (object_getFlip)
    }
  }
  for (const h of s.hazards) if (h.kind === 'soulcapsule' && h.start != null && s.tick >= h.start) { // MeddySoul's capsule (t3 0xC, BN5 sprite 0x10/0x13): thrown 3 panels, then sits
    const t = s.tick - h.start, fl = h.land - h.start, [sx, sy] = anchor(h.x0, h.y), [tx, ty] = anchor(Math.min(5.5, h.x), h.y);
    const k = Math.min(1, t / fl), x = sx + (tx - sx) * k, z = t < fl ? 16 + 24 * 4 * k * (1 - k) : 0; // arc height app-drawn (the capsule's Z curve not traced)
    g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(Math.round(x), Math.round(ty) - 2, 6, 2, 0, 0, 7); g.fill();
    sprite(g, bank, 'bn5capsule', t < fl ? 'spin' : 'sit', t, x, ty - z, (g, x, y) => { g.fillStyle = '#f04060'; g.fillRect(x - 3, y - 8, 6, 8); }, 0, true);
  }
  for (const h of s.hazards) if (h.kind === 'souldice' && h.start != null && s.tick >= h.start) { // NumberSoul's die (t3 5, BN5 sprite 0x0C/0x0A)
    const t = s.tick - h.start, fl = h.land - h.start, [sx, sy] = anchor(h.x0, h.y), [tx, ty] = anchor(Math.min(5.5, h.x), h.y);
    let x = tx, z = 0, seq = 'fly', ft = t, white = false;
    if (t < fl) { const k = t / fl; x = sx + (tx - sx) * k; z = Math.max(0, 24 + 4 * t - 0.09375 * t * t); } // sub_8001288: from 24 px up, 4 px a frame, −0x3000 a frame²
    else if (t < fl + h.bounce) { const b = t - fl; z = Math.max(0, 3 * b - 0.09375 * b * b); } // the bounce (0x80C5154)
    else { const r = h.boom - s.tick; seq = h.n === 9 ? 'n9' : 'n' + h.n; ft = 0; white = r < 0x32 && (r >> 1) & 1; } // the number for 0x3C frames, flashing white below 0x32 (0x80C5190)
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(Math.round(x), Math.round(ty) - 2, 7, 2, 0, 0, 7); g.fill();
    if (white) { g.save(); g.filter = 'brightness(3)'; }
    sprite(g, bank, 'bn5die', seq, ft, x, ty - z, (g, x, y) => { g.fillStyle = '#f0f0f0'; g.fillRect(x - 7, y - 16, 14, 14); }, 0, true);
    if (white) g.restore();
  }
  for (const h of s.hazards) if (h.kind === 'napalmbomb' && s.tick >= h.start) { // NapalmSoul's bomb (t3 0x3A, sprite 0x10/0x1B in BN5, not mapped): app-drawn
    const k = Math.min(1, (s.tick - h.start) / (h.land - h.start)), [sx, sy] = anchor(h.x, h.y), [tx, ty] = anchor(Math.min(5.5, h.tx), h.ty);
    const x = sx + (tx - sx) * k, y = sy + (ty - sy) * k - 48 * Math.sin(Math.PI * k) - 16;
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(Math.round(sx + (tx - sx) * k), Math.round(sy + (ty - sy) * k) - 2, 6, 2, 0, 0, 7); g.fill();
    g.fillStyle = '#e05020'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.fillStyle = '#ffd040'; g.beginPath(); g.arc(x - 1, y - 2, 2, 0, 7); g.fill();
  }
  for (const h of s.hazards) if (h.kind === 'bomb') {
    const k = Math.min(1, (s.tick - h.start) / (h.land - h.start));
    const [sx, sy] = anchor(h.x, h.y), [tx, ty] = anchor(h.tx, h.y);
    const x = sx + (tx - sx) * k, y = sy + (ty - sy) * k - 40 * Math.sin(Math.PI * k) - 16;
    if (s.tick < h.start) continue; // still in MegaMan's hand
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(Math.round(sx + (tx - sx) * k), Math.round(sy + (ty - sy) * k) - 2, 6, 2, 0, 0, 7); g.fill(); // shadow (app-drawn)
    if (h.sprite) sprite(g, bank, h.sprite, 'air', s.tick - h.start, x, y + 12, (g, x, y) => { g.fillStyle = '#303030'; g.beginPath(); g.arc(x, y - 6, 6, 0, 7); g.fill(); }, 0, false); // a placed bomb in the air (its own sprite)
    else if (h.def?.ball && bank?.get(h.def.ball)) sprite(g, bank, h.def.ball, 's0', s.tick - h.start, x, y, () => {}, 0, true); // the chip's own ball (BN2 Wrecker)
    else sprite(g, bank, 'throwball', 'fly', s.tick - h.start, x, y, (g, x, y) => { g.fillStyle = '#3aa0e0'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }, h.special === 'cannball' ? h.pal : 0); // t3 0x8, sprite 0x0C/0x02 animation 1 (BN5 CannBall palette 4)
  }
  // Volcano eruption (object type3 0x07, sprite 0x10/0x24): bubbles, then a flame column
  for (const h of s.hazards) if (h.kind === 'volcano') {
    const [lx, ly] = anchor(h.x, h.y), burning = s.tick >= h.hit;
    sprite(g, bank, 'lavaflame', burning ? (s.tick - h.hit < 2 ? 'rise' : 'flame') : 'bubble', s.tick - (burning ? h.hit : h.start), lx, ly - 4, (g, x, y) => {
      g.fillStyle = burning ? ((s.tick >> 1) & 1 ? '#ffd040' : '#ff7a20') : '#ffb060';
      if (burning) g.fillRect(x - 8, y - 40, 16, 40); else { g.beginPath(); g.ellipse(x, y - 4, 8, 3, 0, 0, 7); g.fill(); }
    });
  }
  // CrakShot: the lifted panel slides down the row
  for (const h of s.hazards) if (h.kind === 'crackshot') {
    const [cx, cy] = anchor(h.fx, h.y);
    if (bank?.field) g.drawImage(bank.field.panel(2, 0, h.y + 1, s.tick), Math.round(cx - 16), Math.round(cy - 26), 32, 19);
    else { g.fillStyle = '#e08a70'; g.fillRect(cx - 16, cy - 26, 32, 18); }
  }
  // DarkMech elec ball (sprite 0x10/0x16); FighterPlane bombs flash their panel, then burst (sprite 0x10/0x26)
  for (const h of s.hazards) {
    if (h.kind === 'elecball') {
      const [bx, by] = anchor(h.fx, h.fy);
      sprite(g, bank, 'elecball', 'fly', s.tick, bx, by - 14, (g, x, y) => { g.fillStyle = (s.tick >> 1) & 1 ? '#fff' : '#ffe040'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); });
    }
    if (h.kind === 'planebomb' && !((s.tick >> 2) & 1)) {
      g.fillStyle = 'rgba(255,240,80,.85)'; g.fillRect(h.x * PANEL_W + 3, FIELD_Y + h.y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9);
    }
  }
  for (const f of s.effects) {
    if (f.kind === 'bombblast' || f.kind === 'elechit') {
      if (f.t > 16) continue;
      const [bx, by] = anchor(f.x, f.y);
      if (f.kind === 'bombblast') sprite(g, bank, 'bombblast', 'burst', f.t, bx, by, (g, x, y) => { g.strokeStyle = '#ffe070'; g.lineWidth = 2; g.beginPath(); g.arc(x, y - 10, 4 + f.t, 0, 7); g.stroke(); });
      else sprite(g, bank, 'elecball', 'hit', f.t, bx, by - 14, () => {});
      continue;
    }
    if (f.kind === 'gust') { // WindBox / VacuumFan gust along a row
      if (f.t > 10) continue;
      const [x0, y0] = anchor(f.dir < 0 ? 5 : 0, f.y), [x1] = anchor(f.dir < 0 ? 0 : 5, f.y), k = f.t / 10;
      g.strokeStyle = 'rgba(220,240,255,.7)'; g.lineWidth = 2;
      for (let i = 0; i < 3; i++) { const x = x0 + (x1 - x0) * k + i * 10 * f.dir; g.beginPath(); g.moveTo(x, y0 - 8 - i * 6); g.lineTo(x + 14 * f.dir, y0 - 8 - i * 6); g.stroke(); }
      continue;
    }
    if (f.kind === 'hit' && f.fx) { // t4 0x4 hit effects, sprite category 0x14 (0x80E0804)
      const [hx, hy] = anchor(f.x, f.y), key = { buster: 'hitfx', charge: 'chargehitfx', explosion: 'explosionfx' }[f.fx];
      sprite(g, bank, key, { hitfx: 'buster', chargehitfx: 'hit', explosionfx: 'burst' }[key], f.t, hx + f.jx, hy - 14 + f.jy, () => {});
      continue;
    }
    if (f.kind === 'heal' && bank?.has?.('healfx')) { const [hx, hy] = anchor(f.x, f.y); sprite(g, bank, 'healfx', 'heal', f.t, hx, hy, () => {}); continue; }
    if (f.kind === 'note' || f.kind === 'heal') {
      if (f.t > 16) continue;
      const [ax, ay] = anchor(f.x, f.y);
      g.fillStyle = f.kind === 'heal' ? '#80ff90' : '#ffe070'; g.font = '10px monospace'; g.fillText(f.kind === 'heal' ? '+' : '\u266a', ax - 12 - f.t, ay - 30 - f.t);
      continue;
    }
    const [ax, ay] = anchor(f.x, f.y);
    if (f.kind === 'shot' && bank?.has?.('vulcanhitfx')) { // Vulcan: the bullet is invisible (t3 0x12); a hit shows effect 0x20
      if (f.hit) sprite(g, bank, 'vulcanhitfx', 'hit', f.t, ax, ay - f.z, () => {});
      continue;
    }
    if (f.kind === 'capsule') { // 4 px ahead, 48 px up, rising 2 px a frame (0x8010488 / 0x80E1D54)
      if (f.t < (f.life ?? 16)) sprite(g, bank, 'capsulefx', 'puff', f.t, ax + 4, ay - 48 - 2 * f.t, (g, x, y) => { g.fillStyle = 'rgba(240,240,240,.8)'; g.beginPath(); g.arc(x, y, 3 + f.t / 2, 0, 7); g.fill(); });
      continue;
    }
    if (f.kind === 'deleteburst' && bank?.has?.('deletefx')) { if (f.t < (f.life ?? 22)) sprite(g, bank, 'deletefx', 'burst', f.t, ax, ay - 14, () => {}); continue; }
    if (f.kind === 'deleteburst') continue;
    if (f.kind === 'delete' && bank?.has?.('deletefx')) continue; // the ROM burst replaces the ring
    if (f.kind === 'panelflash' || f.kind === 'bfx') continue; // drawn elsewhere; no ring
    if (bank?.get?.('smallblastfx')?.burst) { // The game's own art (BN6 effect table 0x80E0398): effect 0 (sprite 0x14/0x00), the explosion a bomb puts on
      // every panel it covers (0x801BD3C), and effect 1 (sprite 0x14/0x02 animation 0), the puff where there is no floor. The rings are for play without a ROM.
      const own = f.kind === 'blast' && BLAST[f.game], [key, seq] = own && bank.get(own[0])?.[own[1]] ? own : f.kind === 'blast' ? ['smallblastfx', 'burst'] : f.kind === 'puff' ? ['capsulefx', 'gone'] : [], fr = key && bank.get(key)?.[seq];
      if (fr && f.t < fr.reduce((n, q) => n + q.ticks, 0)) sprite(g, bank, key, seq, f.t, ax, ay, () => {}, 0, !!own);
      continue;
    }
    if (f.kind === 'shot' && f.t > 6) continue;
    const r = f.kind === 'blast' ? 4 + f.t : f.kind === 'delete' ? f.t : f.kind === 'shot' ? 3 + f.t : 6 - f.t / 4;
    if (r <= 0) continue;
    g.strokeStyle = f.kind === 'delete' ? '#fff' : '#ffe070'; g.lineWidth = 2;
    g.beginPath(); g.arc(ax, ay - 14, r, 0, 7); g.stroke();
  }

  // HUD
  if (s.noHud) return; // engine 1.17: a posed picture without the battle display
  if (bank?.custom) { // HP box (byte_801EDFC) and HP in the game's white 8×16 digits (dword_86E411C)
    if (bank.custom.hpBox) g.drawImage(bank.custom.hpBox(), 0, 0);
    else { g.fillStyle = '#e8f0f8'; g.fillRect(2, 1, 42, 18); g.fillStyle = '#304068'; g.fillRect(3, 2, 40, 16); }
    if (s.emotion) { // emotion window (sub_801CDEC): 48×16 at (0, 18), the form's own face (emotionFace)
      const soul = s.form?.soul && bank.soulFaces?.[s.form.name], tf = s.form?.tf || 0;
      // Each BN6 version's ROM holds its own side's Cross / Beast / Beast Cross faces (the table entries are shared by
      // position), so Gregar's forms take Gregar's art and Falzar's take Falzar's, when both ROMs are imported.
      const by = bank.emotionBy?.[(tf >= 1 && tf <= 5) || tf === 0xB || (tf >= 0xD && tf <= 0x11) ? 'bn6g' : tf ? 'bn6f' : ''] || bank.custom.emotion;
      const nc = s.playerNavi === 'normal' && bank.nnFace ? nnColorsOf(s.form?.color ? s.form.name : null) : null; // Normal Navi: its app-made face in its colours
      const img = s.link && !(s.link.wornForm && s.form?.bass && bank.bassFace && formDrawn(s.form, bank)) ? bank.linkFace?.(s.link.ow, emotionFace(s), s.link.face) : nc ? bank.nnFace(emotionFace(s), nnMugSwap(nc.main, nc.accent)) : s.form?.bass && bank.bassFace ? bank.bassFace(s.form.name.startsWith('Gold') ? 'gold' : 'silver', emotionFace(s)) // app-made BassCross faces
        : soul ? (s.chaos && soul.dark ? soul.dark : soul.normal) : bn4Face(s, bank) || by?.(emotionFace(s));
      if (img) g.drawImage(img, 0, 18);
    }
    const hp = String(Math.max(0, p.hp));
    for (let k = 0; k < hp.length; k++) g.drawImage((bank.custom.hpDigit || bank.custom.digit)(+hp[k], 0), 41 - 8 * (hp.length - k), 0);
  } else {
    g.fillStyle = '#183058'; g.fillRect(2, 2, 34, 13);
    g.strokeStyle = '#a8c8f0'; g.lineWidth = 1; g.strokeRect(2.5, 2.5, 33, 12);
    text(g, String(p.hp), 33, 12, p.hp <= p.maxHp / 4 ? '#ff8080' : '#fff', 'right');
  }
  const full = s.gauge >= val('customGaugeTicks');
  if (s.phase !== 'custom' && bank?.custom?.gauge) { // the game's gauge (word_801ED6C at column 6), value 0–0x4000
    const v = Math.min(0x4000, Math.round(s.gauge * 0x4000 / val('customGaugeTicks')));
    const state = v >= 0x4000 ? 3 : v >= 0x2A00 ? 2 : v >= 0x1500 ? 1 : 0; // 0x801C5F4
    g.drawImage(bank.custom.gauge(v, state), 48, 0);
  } else if (s.phase !== 'custom') { // the game hides the gauge while the custom window is open
    g.fillStyle = '#183058'; g.fillRect(56, 4, 128, 8);
    g.fillStyle = full ? ((s.tick >> 3) & 1 ? '#ffe070' : '#ff9040') : '#60b0ff';
    g.fillRect(57, 5, 126 * s.gauge / val('customGaugeTicks'), 6);
    text(g, full ? 'CUSTOM  L/R' : 'CUSTOM', 120, 22, '#cfe4ff', 'center');
  }
  if (p.charge > 0 && !bank?.get('chargefx')) { // no ROM: a plain charge bar
    g.fillStyle = p.charge >= (s.chargeTime ?? val('chargeTime')) ? (s.chaos ? '#c060ff' : (s.tick >> 2) & 1 ? '#ff60c0' : '#60ffff') : '#3aa0ff';
    const [ax, ay] = anchor(p.x, p.y);
    g.fillRect(ax - 12, ay + 3, 24 * p.charge / (s.chargeTime ?? val('chargeTime')), 2);
  }
  if (s.queue.length) { // the next chip's name on tile rows 18–19 at the left (0x801C6EE), with its power
    const c = s.queue[0], dmg = (CHIP_DATA[c.name] ? chipPower(s, CHIP_DATA[c.name]) || 0 : 0) + (c.bonus || 0); // power codes shown resolved
    if (!romText(g, bank, c.name + (dmg && chipBehaviour(c.name)?.kind !== 'busterup' ? ' ' + dmg : ''), 0, 144))
      text(g, `${c.name} ${c.code}` + (s.queue.length > 1 ? `  +${s.queue.length - 1}` : ''), 3, 156, '#fff');
  }
  if (s.mode === 'survival' && !romText(g, bank, `WAVE ${s.wave}`, 240, 0, 'right')) text(g, `WAVE ${s.wave}`, 237, 12, '#ffe070', 'right');
  if (s.mode === 'survival' && s.best && !romText(g, bank, `BEST ${s.best}`, 240, 14, 'right')) text(g, `BEST ${s.best}`, 237, 21, '#9cf', 'right');
  if (s.mode === 'survival' && s.area && !romText(g, bank, s.area, 240, 28, 'right')) text(g, s.area, 237, 30, '#fff', 'right'); // the encounter's area
  if (s.mode === 'survival' && s.bossPlan) { // which boss of the pass is next, and the pass (owner, 15 Dec 2026)
    const b = `${s.bossTier ? `PASS ${s.bossTier + 1} ` : ''}BOSS ${Math.min(s.bossAt + 1, s.bossPlan.length)}/${s.bossPlan.length}`;
    if (!romText(g, bank, b, 240, 42, 'right')) text(g, b, 237, 39, '#ffb070', 'right');
  }
  // Enemy names, top right, in the game's battle text font
  if (s.mode !== 'survival') s.enemies.filter(e => e.hp > 0 && e.kind !== 'coil').forEach((e, i) => { if (!romText(g, bank, e.name, 240, i * 14, 'right')) text(g, e.name, 237, 12 + i * 9, '#fff', 'right'); });
  { const f = s.efreeze, k = f?.name ? f.t - (f.nameAt || 0) : -1; // an enemy's named time stop: BN4 window 0x2037CE0 (0x8014934): zooms in 9, holds 30, zooms out 9; OAM y 0x20, x centred (0x801650C / 0x80151FC)
    if (k >= 0 && k < 48 && !romText(g, bank, f.name, 120, 26, 'center')) text(g, f.name, 120, 38, '#fff', 'center'); }
  { const n = s.enemyName, k = n ? s.tick - n.at : -1; // a name with no time stop (a BN4 virus's Recov, a trap springing)
    if (k >= 0 && k < (n.len ?? 48) && !s.efreeze && !romText(g, bank, n.name, 120, 26, 'center')) text(g, n.name, 120, 38, '#fff', 'center'); } // n.len: BN2's name record 0x200EF90 holds 90 frames (0x800E134)
  // Time freeze (AreaGrab / PanlGrab): the field dims, the chip name shows, the beams drop (sprite 0x0C/0x13).
  const ts = s.timestop;
  if (ts) {
    const dim = 16, a = Math.min(1, ts.t / dim) * 0.5;
    g.fillStyle = `rgba(0,0,24,${a})`; g.fillRect(0, 0, 240, 160);
    const sp = ts.special;
    if (sp?.cells.length && ts.t >= ts.start && ts.t < ts.start + sp.def.hold && ((ts.t - ts.start) >> 2) & 1) // panel chips: the panels blink (object_setPanelTypeBlink, every 4 frames)
      for (const [x, y] of sp.cells) { const [ax, ay] = anchor(x, y); g.fillStyle = sp.def.type === 'holy' ? 'rgba(255,240,160,.55)' : 'rgba(255,255,255,.45)'; g.fillRect(ax - 20, ay - 14, 40, 24); }
    if (sp?.def.cursor === 'circgun' && ts.t >= ts.start) { // CircGun: cursor and markers (sprite 0x10/0x45)
      for (const q of [sp.cursor, ...sp.cursor.shots]) { const [ax, ay] = anchor(q.x, q.y); sprite(g, bank, sp.def.sprite || 'circgunfx', 'cursor', ts.t, ax, ay - 8, (g, x, y) => { g.strokeStyle = '#ff5050'; g.lineWidth = 2; g.strokeRect(x - 12, y - 10, 24, 18); }, sp.def.pal || 0, false); } // DarkCirc: BN5 sprite 0x10/0x22, palette 1
    }
    else     if (sp?.cursor && ts.t >= ts.start && sp.cursor.fireAt === undefined && !((ts.t - ts.start) & 4)) // BurnSqr / Magnum cursor: highlighted panels (highlightPanelIfSomeCondition_8109660, Timer2 & 4)
      for (const [x, y] of cursorCells(sp.cursor, sp.def.cursor)) if (x >= 0 && x <= 5 && y >= 0 && y <= 2) { g.fillStyle = 'rgba(255,240,80,.85)'; g.fillRect(x * PANEL_W + 3, FIELD_Y + y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9); }
    if (sp?.def.kind === 'metrknuk') for (const f of sp.fists || []) { const k = ts.t - f.born, [ax, ay] = anchor(f.x, f.y); let dx = 0, dz = 0; if (k < 7) { let z = 0x78, vz = 14; for (let i = 0; i < k; i++) { vz += 0xD200 / 0x10000; z -= vz; } dz = Math.max(0, z); dx = 0x86 - 17.5 * k; } sprite(g, bank, 'justconefx', 'fall', k, ax - Math.max(0, dx), ay - 16 - dz, (g, x, y) => { g.fillStyle = '#a08060'; g.fillRect(x - 10, y - 20, 20, 20); }, 0, false); } // MetrKnuk fists (t3 0xB4, sprite 0x0C/0x62)
    if (sp?.def.kind === 'navichip' && (ts.t >> 3) & 1) for (const [x, y] of sp.flash || []) { g.fillStyle = 'rgba(255,255,160,.6)'; g.fillRect(x * PANEL_W + 3, FIELD_Y + y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9); } // object_highlightPanel, every other 8 frames
    const naviFx = list => { for (const f of list) if (!f.hidden) { if (f.once) { const fr = bank?.get(f.key, f.pal || 0)?.[f.seq]; if (fr && !fr[fr.length - 1].loop && f.t >= fr.reduce((n, q) => n + q.ticks, 0)) continue; } SHADE.v = f.shade; const [ax, ay] = anchor(f.fx ?? f.x, f.fy ?? f.y); const [r, b] = f.phases || [0, 1e9], seq = f.phases ? (f.t < r ? 'rise' : f.t < r + b ? 'burn' : 'fall') : f.seq, ft = f.phases ? (f.t < r ? f.t : f.t < r + b ? f.t - r : f.t - r - b) : f.t; const PL = f.player ? formLook(s, bank) : null; /* a copy of the player's Navi in its own look (DarkNeo's MegaMan) */ sprite(g, bank, PL ? PL.key : f.key, PL?.link ? linkRole(bank, seq) : seq, ft, ax, ay - (f.z || 0), (g, x, y) => { g.fillStyle = '#ff8020'; g.fillRect(x - 6, y - 20, 12, 20); }, PL ? PL.pal : f.pal ?? (f.key === sp.actor?.sprite ? sp.actor.pal || 0 : 0), !!f.flip); SHADE.v = undefined; } }; // effects a Navi chip spawns (run inside the freeze)
    if (sp?.def.kind === 'navichip') naviFx(sp.byRow ? sp.fx.filter(f => (f.fy ?? f.y) <= sp.actor.y).sort((a, b) => (a.fy ?? a.y) - (b.fy ?? b.y)) : sp.fx || []); // byRow (BN2 / BN1): the lower row in front, as the games sort them
    if (sp?.def.kind === 'navichip' && sp.actor?.visible && !(sp.actor.flicker > 0 && sp.actor.flicker & 1)) { const A = sp.actor, [ax, ay] = anchor(A.drawFx ?? A.fx ?? A.x, A.fy ?? A.y); g.save(); if (A.alpha != null) g.globalAlpha = Math.max(0, Math.min(1, A.alpha)); sprite(g, bank, A.sprite, A.anim, A.t, ax, ay - A.z, (g, x, y) => { g.fillStyle = '#f0a0c0'; g.fillRect(x - 8, y - 30, 16, 30); }, A.pal || 0, !!A.flip); if (A.arm) sprite(g, bank, A.arm, A.armSeq || 'arm', A.t, ax, ay - A.z, () => {}, A.armPal || 0, !!A.flip); g.restore(); } // Navi chip actor (and what it holds: t1 0x5)
    if (sp?.def.kind === 'navichip' && sp.byRow) naviFx(sp.fx.filter(f => (f.fy ?? f.y) > sp.actor.y).sort((a, b) => (a.fy ?? a.y) - (b.fy ?? b.y)));
    if (sp?.def.kind === 'curse' && ts.t >= ts.start && ts.t < ts.start + 0x3C) for (const e of s.enemies) if (e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil') { const [ax, ay] = anchor(e.x, e.y); g.strokeStyle = (ts.t >> 2) & 1 ? '#ff60c0' : '#a020a0'; g.lineWidth = 2; g.beginPath(); g.arc(ax, ay - 20, 10, 0, 7); g.moveTo(ax - 7, ay - 27); g.lineTo(ax + 7, ay - 13); g.stroke(); } // VDoll's marks: the game's graphic (0x86E55FC) is not decoded yet, so an app-drawn mark
    if (sp?.def.kind === 'meteors' && sp.order.length) for (let k = 0; k < 30; k++) { // meteors (sprite 0x0C/0x31): 0x1E up high, then 0x10 frames down from behind
      const f = ts.t - ts.start - 2 - 10 * k - 30; if (f < 0 || f >= 16) continue;
      const [x, y] = sp.order[k % sp.order.length], [ax, ay] = anchor(x, y), z = 256 - 16 * f;
      sprite(g, bank, 'meteorfx', 'fall', f, ax - z, ay - z, (g, x, y) => { g.fillStyle = '#ff9040'; g.beginPath(); g.arc(x, y - 8, 8, 0, 7); g.fill(); }, 0, false);
    }
    if (sp?.def.kind === 'metagel' && ts.t >= ts.start) for (const q of sp.order) { // MetaGel's drops (0x0C/0x26): from 0x100 px at 8 a frame
      const k = ts.t - ts.start - q.at; if (k < 0 || k > sp.def.fall + 10) continue; const [ax, ay] = anchor(q.x, q.y);
      sprite(g, bank, 'bn5gelfx', k < sp.def.fall ? 'drop' : 'land', k < sp.def.fall ? k : k - sp.def.fall, ax, ay - Math.max(0, 0x100 - 8 * k), (g, x, y) => { g.fillStyle = '#60c0ff'; g.beginPath(); g.ellipse(x, y - 6, 10, 7, 0, 0, 7); g.fill(); });
    }
    if (sp?.def.kind === 'nrthwind' && ts.t >= ts.start && ts.t < ts.start + sp.def.hold) { // NrthWind's lines (0x80E4928), every 8 frames
      g.strokeStyle = 'rgba(230,245,255,.7)'; g.lineWidth = 2;
      for (let i = 0; i < 6; i++) { const k = (ts.t - ts.start + i * 8) % 48, y = FIELD_Y + 10 + ((i * 37) % (3 * PANEL_H - 20)); const x = 240 - k * 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40, y); g.stroke(); }
      g.lineWidth = 1;
    }
    if (sp?.def.kind === 'rainyday' && sp.order.length && ts.t >= ts.start) { // RainyDay's cloud (0x0C/0x36), 0x3C px up: forms 0x1B, rains, leaves 0x19
      const k = ts.t - ts.start, n = sp.order.length, rainEnd = 0x1B + 0xA * n + 0x14, [ax, ay] = anchor(sp.order[0][0], sp.order[0][1]);
      const [seq, f] = k < 0x1B ? ['form', k] : k < rainEnd ? ['rain', k - 0x1B] : ['leave', k - rainEnd];
      if (k < rainEnd + 0x19) sprite(g, bank, 'bn5cloudfx', seq, f, ax, ay - 0x3C, (g, x, y) => { g.fillStyle = '#d0d8e8'; g.beginPath(); g.ellipse(x, y - 8, 16, 8, 0, 0, 7); g.fill(); });
    }
    if (sp?.def.kind === 'lifesync' && sp.order.length && ts.t >= ts.start + 0x14) { // LifeSync: links from the target to the others
      const [x0, y0] = anchor(sp.order[0].x, sp.order[0].y); g.strokeStyle = 'rgba(120,255,160,.8)'; g.lineWidth = 2;
      for (const e of sp.order.slice(1)) { const [x1, y1] = anchor(e.x, e.y); g.beginPath(); g.moveTo(x0, y0 - 16); g.lineTo(x1, y1 - 16); g.stroke(); }
    }
    if (sp?.def.kind === 'sumnblk' && sp.order.length && ts.t >= ts.start) { // SumnBlk's creature (sprite 4/0x1D)
      const k = ts.t - ts.start, e1 = 0x18, e2 = e1 + 35, e3 = e2 + 0x1E, w = e3 + 2, a1 = w + 41, a2 = a1 + 0xA, a3 = a2 + 26 + 0x10;
      const there = sp.order[1] && k >= w && k < a3, [px, py] = there ? sp.order[1] : sp.order[0], [ax, ay] = anchor(px, py);
      const seq = k < e1 ? 's0' : k < e2 ? 's5' : k < e3 ? 's4' : !sp.order[1] ? 's4' : k < a1 ? 's1' : k < a2 ? 's1' : k < a3 ? 's2' : 's0';
      sprite(g, bank, 'sumnblkfx', seq, k, ax, ay, (g, x, y) => { g.fillStyle = '#302040'; g.fillRect(x - 8, y - 24, 16, 24); }, CHIP_DATA[ts.name] ? CHIP_DATA[ts.name].params[0] * 3 : 0, true);
    }
    if (sp?.def.kind === 'omegarkt' && sp.rocketPx != null) { const [ax, ay] = anchor((sp.rocketPx + 0x8C) / 0x28 - 1, 1); sprite(g, bank, 'bn5omegarktfx', 'fly', ts.t, ax, ay, (g, x, y) => { g.fillStyle = '#c0c0c0'; g.fillRect(x - 16, y - 20, 32, 10); }); } // BN5 OmegaRkt (0x0C/0x51)
    if (sp?.def.kind === 'phoenix' && ts.t >= ts.start) { // BN5 Phoenix (0x0C/0x57) and its fireballs (0x0C/0x31)
      const k = ts.t - ts.start, f0 = sp.f0 - 0x2E, end = sp.heal - 0x3C;
      if (k >= 0x1E && k < end + 0x10) { const [ax, ay] = anchor(0, 2); sprite(g, bank, 'bn5phoenixfx', 'bird', k, ax, ay, (g, x, y) => { g.fillStyle = '#ff6020'; g.beginPath(); g.ellipse(x, y - 30, 24, 14, 0, 0, 7); g.fill(); }); }
      for (const q of sp.order) if (k >= q.at && k < q.at + 9) { const f = (k - q.at) / 8, [ax, ay] = anchor(f * q.x, 2 + (q.y - 2) * f); sprite(g, bank, 'bn5phoenixfire', 'fire', k, ax, ay - 40 * (1 - f), (g, x, y) => { g.fillStyle = '#ffa020'; g.beginPath(); g.arc(x, y - 8, 7, 0, 7); g.fill(); }); }
    }
    if (sp?.def.kind === 'bugcharg') for (const h of sp.shots || []) if (!h.gone) { const [ax, ay] = anchor((h.px + 0x8C) / 0x28 - 1, h.y); sprite(g, bank, 'bn5bugchargfx', 'shot', h.t, ax, ay - 20, (g, x, y) => { g.fillStyle = '#c040ff'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }); } // BN5 BugCharg (0x0C/0x43)
    if (sp?.def.kind === 'holydrem') for (const h of sp.shots || []) if (!h.gone) { const [ax, ay] = anchor((h.px + 0x8C) / 0x28 - 1, h.y); sprite(g, bank, 'bn5holydremfx', 'shot', h.t, ax, ay - 20, (g, x, y) => { g.fillStyle = '#fff8c0'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }); } // BN5 HolyDrem (0x0C/0x3E)
    if (sp?.def.kind === 'blakwing' && ts.t >= ts.start) { // BN5 BlakWing (sprite 0x0C/0x42): caves above the enemy columns, wings
      const k = ts.t - ts.start, last = sp.order.length ? sp.order[sp.order.length - 1].at : 0;
      for (const x of sp.caves || []) { const [ax, ay] = anchor(x, -1); sprite(g, bank, 'bn5blakwingfx', k < 10 ? 'open' : k > last + 4 ? 'close' : 'cave', k < 10 ? k : k > last + 4 ? k - last - 4 : k, ax, ay, (g, x, y) => { g.fillStyle = '#201020'; g.beginPath(); g.ellipse(x, y - 4, 16, 6, 0, 0, 7); g.fill(); }); }
      for (const w of sp.wings || []) if (!w.gone) { const [ax, ay] = anchor(w.x, w.fy); sprite(g, bank, 'bn5blakwingfx', 'wing', w.t, ax, ay, (g, x, y) => { g.fillStyle = '#402060'; g.fillRect(x - 10, y - 14, 20, 6); }); }
    }
    if (sp?.def.kind === 'colorpoint') for (const q of sp.order) if (!q.done && ts.t >= ts.start) { // ColorPt's points (sprite 0x0C/0x13, palette params[0] × 4)
      const [ax, ay] = anchor(q.fx / 40, q.fy / 24);
      sprite(g, bank, 'grabbeam', 'land', q.t, ax, ay - q.z, (g, x, y) => { g.fillStyle = '#ffe060'; g.beginPath(); g.arc(x, y - 6, 6, 0, 7); g.fill(); }, (CHIP_DATA[ts.name]?.params?.[0] || 0) * 4, false);
    }
    if (sp?.def.kind === 'snake') for (const n of sp.snakes || []) { // Snake (sprite 0x0C/0x2C): rises from its hole, bites, flies
      const [ax, ay] = anchor(n.x / 40, n.y / 24);
      sprite(g, bank, 'snakefx', n.anim || 'rise', n.t, ax, ay - n.z, (g, x, y) => { g.fillStyle = '#60c040'; g.fillRect(x - 3, y - 14, 6, 14); }, 0, false);
    }
    if (sp?.def.kind === 'mine' && sp.order.length && ts.t >= ts.start && ts.t < ts.start + sp.def.hold) { // Mine hopping every 2 frames (sprite 0x0C/0x22)
      const [x, y] = sp.order[Math.min(59, (ts.t - ts.start) >> 1) % sp.order.length], [ax, ay] = anchor(x, y);
      sprite(g, bank, 'minefx', 'idle', ts.t, ax, ay - 4, (g, x, y) => { g.fillStyle = '#c03030'; g.fillRect(x - 6, y - 6, 12, 6); }, 0, false);
    }
    if (ts.t >= dim) { g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, 18, 96, 14); g.font = '10px monospace'; text(g, ts.name, 6, 29, '#fff'); g.font = '8px monospace'; }
    for (const b of ts.beams) {
      const [bx, by] = anchor(b.x, b.y), z = Math.round(b.z * 256);
      if (z > 0) sprite(g, bank, 'grabbeam', 'fall', ts.t, bx, by - z, (g, x, y) => { g.fillStyle = '#fff8a0'; g.fillRect(x - 3, y - 40, 6, 40); });
    }
  }
  for (const f of s.effects) if (f.kind === 'whiteout' && f.t < f.life) { g.fillStyle = 'rgba(255,255,255,0.94)'; g.fillRect(0, 0, 240, 160); } // BN4 t4 0xA mode 1: BG and OBJ blended to white, level 15 of 16, for Param2 frames
  for (const f of s.effects) if (f.kind === 'flash' && f.t < 12) { g.fillStyle = `rgba(255,255,255,${0.8 * (1 - f.t / 12)})`; g.fillRect(0, 0, 240, 160); } // FlshBom's flash (app-drawn)
  for (const f of s.effects) if (f.kind === 'hotflame' && f.t < 24) { const [bx, by] = anchor(f.x, f.y); sprite(g, bank, 'bn5hotbodyfx', 'burn', f.t, bx, by, (g, x, y) => { g.fillStyle = `rgba(255,120,30,${1 - f.t / 24})`; g.beginPath(); g.ellipse(x, y - 14, 12, 16, 0, 0, 7); g.fill(); }); } // BN5 HotBody (0x10/0x40)
  for (const h of s.hazards) if (h.kind === 'cacdanc') for (const d of h.drops) if (!d.done) { const [ax, ay] = anchor(d.x, d.y), f = d.t / 37; sprite(g, bank, 'bn5cactbalfx', 'ball', d.t, ax, ay - 160 * (1 - f * f), (g, x, y) => { g.fillStyle = '#40a040'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); }, h.pal); } // BN5 CacDanc drops (0x10/0x30)
  for (const h of s.hazards) if (h.kind === 'wavepit' && s.tick >= h.start) { const [bx, by] = anchor(h.x, h.y); sprite(g, bank, 'bn5wavepitfx', 'wave', s.tick - h.start, bx, by, (g, x, y) => { g.fillStyle = ['#4080ff', '#ff6020', '#806040'][h.pal]; g.fillRect(x - 14, y - 22, 28, 20); }, h.pal); } // BN5 WavePit / RedWave / MudWave (0x0C/0x3A)
  for (const h of s.hazards) if (h.kind === 'cactbal' && s.tick >= h.start) { const [bx, by] = anchor(h.fx ?? h.x, h.y); sprite(g, bank, 'bn5cactbalfx', 'ball', s.tick - h.start, bx, by - (h.z || 0), (g, x, y) => { g.fillStyle = '#40a040'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); }, h.pal); } // BN5 CactBal (0x10/0x30)
  for (const h of s.hazards) if (h.kind === 'woodnose' && s.tick >= h.start) { const [bx, by] = anchor((h.px + 0x8C) / 0x28 - 1, h.y); sprite(g, bank, 'bn5woodnosfx', 'nose', 0, bx, by, (g, x, y) => { g.fillStyle = '#a06030'; g.fillRect(x - 10, y - 18, 20, 6); }); } // BN5 WoodNos (0x0C/0x54)
  for (const h of s.hazards) if (h.kind === 'branch' && s.tick >= h.start) { const k = s.tick - h.start; if (k < 0xE || (k >> 2) % 2 === 0) { const [bx, by] = anchor(5, h.y); sprite(g, bank, 'bn5branchfx', 'branch', k, bx + 40, by, (g, x, y) => { g.fillStyle = '#806020'; g.fillRect(x - 70, y - 16, 70, 8); }, 0, true); } } // BN5 WoodNos branch (0x10/0x21), from the far edge, flipped
  for (const h of s.hazards) if (h.kind === 'sidebub' && s.tick >= h.start) { const k = s.tick - h.start, [bx, by] = anchor(h.fx, h.fy); sprite(g, bank, 'bn5sidebubfx', k < 10 ? 'start' : 'idle', k < 10 ? k : k - 10, bx, by, (g, x, y) => { g.strokeStyle = '#80d0ff'; g.beginPath(); g.arc(x, y - 12, 8, 0, 7); g.stroke(); }); } // BN5 SideBub (0x10/0x41)
  for (const h of s.hazards) if (h.kind === 'elcreel' && s.tick >= h.start) { const [bx, by] = anchor(h.fx, h.y); sprite(g, bank, 'bn5elcreelfx', 'reel', s.tick - h.start, bx, by, (g, x, y) => { g.fillStyle = '#ffe040'; g.fillRect(x - 6, y - 16, 12, 6); }); } // BN5 ElcReel (0x10/0x3E)
  for (const f of s.effects) if (f.kind === 'elcwire' && f.t < 0x14) { const [bx, by] = anchor(f.x, f.y); sprite(g, bank, 'bn5elcreelfx', f.anim, f.t, bx, by, (g, x, y) => { g.strokeStyle = '#ffe040'; g.beginPath(); g.moveTo(x - 10, y - 12); g.lineTo(x + 10, y - 12); g.stroke(); }); } // ElcReel wires (t4 0 types 0x64 / 0x65)
  for (const h of s.hazards) if (h.kind === 'cusvolt' && s.tick >= h.start && h.x <= 5) { const [bx, by] = anchor(h.x, h.y); sprite(g, bank, 'bn5cusvoltfx', 'idle', s.tick - h.start, bx, by, (g, x, y) => { g.fillStyle = 'rgba(255,240,80,.6)'; g.fillRect(x - 14, y - 30, 28, 28); }); } // BN5 CusVolt (0x0C/0x40)
  for (const h of s.hazards) if (h.kind === 'crsshot') { const [bx, by] = anchor(h.fx, h.y), b = h.burstT != null; sprite(g, bank, 'bn5crsshldfx', b ? 'burst' : 'fly', b ? s.tick - h.burstT : s.tick - h.start, bx, by, (g, x, y) => { g.fillStyle = '#c0c0ff'; g.fillRect(x - 8, y - 18, 16, 10); }, h.pal); } // BN5 CrsShld (0x04/0x05)
  for (const h of s.hazards) if (h.kind === 'aqwhirl' && s.tick >= h.start) { const [bx, by] = anchor(h.fx, h.fy); sprite(g, bank, 'bn5aqwhirlfx', 'spin', s.tick - h.start, bx, by, (g, x, y) => { g.strokeStyle = '#60b0ff'; g.beginPath(); g.ellipse(x, y - 14, 10, 14, 0, 0, 7); g.stroke(); }, h.pal); } // BN5 AqWhirl (0x10/0x08)
  for (const f of s.effects) if (f.kind === 'crakout') { const [bx, by] = anchor(f.x, f.y); sprite(g, bank, 'bn5crakoutfx', 'puff', f.t, bx, by, (g, x, y) => { g.fillStyle = `rgba(200,160,120,${1 - f.t / 18})`; g.fillRect(x - 12, y - 12, 24, 12); }); } // BN5 t3 0x18 (0x14/0x0E)
  for (const f of s.effects) if (f.kind === 'grabland') { const [bx, by] = anchor(f.x, f.y); sprite(g, bank, 'grabbeam', 'land', f.t, bx, by, (g, x, y) => { g.fillStyle = `rgba(255,250,180,${1 - f.t / 24})`; g.fillRect(x - 16, y - 12, 32, 16); }); }
  // Banners in the game's battle message font: BATTLE START! before the first turn; after the last deletion,
  // ENEMY DELETED! and then YOU WIN!
  const lastDeath = Math.max(0, ...s.enemies.filter(e => e.deadT !== undefined).map(e => DELETE.hold + DELETE.fade - e.deadT));
  if (s.banner?.kind === 'start') { drawBanner(g, bank, 'BATTLE START!', s.banner.t, BANNER.start); return; }
  if (s.phase === 'win' && bank?.custom?.glyph) {
    if (lastDeath > 0) return;
    const t = s.phaseT - (DELETE.hold + DELETE.fade);
    if (t >= 0 && t < BANNER.deleted) drawBanner(g, bank, 'ENEMY DELETED!', t, BANNER.deleted);
    else if (t >= BANNER.deleted) drawBanner(g, bank, 'YOU WIN!', t - BANNER.deleted, Infinity);
    return;
  }
  const banner = { win: 'ENEMY DELETED!', lose: `${s.link?.name || (s.playerNavi === 'normal' ? 'NormalNavi' : 'MegaMan')} deleted...`, wave: `WAVE ${s.wave} CLEAR` }[s.phase];
  if (banner && bank?.custom?.text) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 54, 240, 20); romText(g, bank, banner, 120, 56, 'center'); return; }
  if (banner) {
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 50, 240, 22);
    g.font = '12px monospace'; text(g, banner, 120, 65, '#fff', 'center');
  }
}

// Text in the game's battle font (8×16 cells, 8 px apart). Returns false without a ROM.
function romText(g, bank, str, x, y, align = 'left') {
  const T = bank?.custom?.text;
  if (!T) return false;
  const c = T(str), w = c.width, x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  g.drawImage(c, Math.round(x0), Math.round(y));
  return true;
}

// Banner: the blue bar (glyphs 28 / 26 / 29) opens from the middle, then the letters (8×16, 8 px apart) appear.
// Open / close lengths are estimated; the game's banner code was not traced.
const GLYPH = ch => ch === '!' ? 27 : ch >= 'A' && ch <= 'Z' ? ch.charCodeAt(0) - 65 : -1;
function drawBanner(g, bank, msg, t, dur) {
  const cy = 64;
  if (!bank?.custom?.glyph) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, cy - 8, 240, 22); g.font = '12px monospace'; text(g, msg, 120, cy + 7, '#fff', 'center'); return; }
  const G = bank.custom.glyph, w = msg.length * 8, cells = Math.ceil(w / 8) + 2;
  const open = Math.min(1, (t + 1) / 8), close = dur === Infinity ? 1 : Math.min(1, (dur - t) / 8);
  const k = Math.min(open, close), n = Math.max(0, Math.round(cells * k)), x0 = 120 - n * 4;
  for (let i = 0; i < n; i++) g.drawImage(G(i === 0 ? 28 : i === n - 1 ? 29 : 26), x0 + i * 8, cy - 8);
  if (k < 1) return;
  let x = 120 - w / 2;
  for (const ch of msg) { const gi = GLYPH(ch); if (gi >= 0) g.drawImage(G(gi), x, cy - 8); x += 8; }
}

// MegaMan in a form (a FORMS entry; null = none), idle, at (x, y): wings and attachments as in battle. False without sprites.
// Normal Navi's look for a colour program (menus, STATUS): its sprite in that program's colours.
export const nnPalette = name => { const c = nnColorsOf(name); return { base: 0, swap: nnSwap(c.main, c.accent) }; };
export function drawForm(g, bank, form, x, y, t = 0) {
  const look = lookOf(form, bank);
  if (!bank?.get(look.key)?.idle) return false;
  const front = !look.att || !look.layers || look.layers[0] !== 0;
  if (look.wing !== undefined) sprite(g, bank, 'falzarwing', 'idle', t, x, y, () => {}, look.wing);
  if (look.att && !front) sprite(g, bank, look.att, 'idle', t, x, y, () => {}, look.attPal || 0);
  sprite(g, bank, look.key, 'idle', t, x, y, () => {}, look.pal);
  if (look.att && front) sprite(g, bank, look.att, 'idle', t, x, y, () => {}, look.attPal || 0);
  return true;
}
// Draws a static preview of one sprite into a small canvas for the menu (MegaMan in his current form, `tf`).
export function preview(g, bank, key, form = null, palette = 0, cape = null) { // cape: a layer drawn over the standing pose (BN4.5 Bass's cloak)
  g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  g.imageSmoothingEnabled = false;
  const cx = g.canvas.width / 2, by = g.canvas.height - 10;
  if (key === 'megaman' && (form || !palette) && drawForm(g, bank, form, cx, by)) return;
  const f = bank?.get(key, palette)?.idle?.[0];
  if (f) g.drawImage(f.image, Math.round(cx - f.originX), Math.round(by - f.originY));
  else placeholderNavi(g, cx, by);
  const c = cape && bank?.get(cape.key, palette)?.[cape.role]?.[0];
  if (f && c) g.drawImage(c.image, Math.round(cx - c.originX), Math.round(by - c.originY));
}
