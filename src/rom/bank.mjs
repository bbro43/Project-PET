// Builds drawable sprite sequences from an imported ROM using data/registry.json.
// Sequences are decoded lazily per (sprite, palette) so virus variants get their own colours.
import { inspectTexts } from './inspect.mjs';
import { lz77 } from './lz77.mjs';
import { openBlock, sequenceFrames, decodeFrame, sequenceCount } from './sprite.mjs';
import { buildField } from './field.mjs';
import { buildChipArt } from './chips.mjs';
import { decodeCustom, buildCustom } from './custom.mjs';
import { decodeResult } from './result.mjs';
import { buildMenus, describe5, describe4, describeOld, recipes5 } from './menus.mjs';
import { decodeBaseFaces4, decodeSoulFaces, bassFace, nnFace } from './emotion.mjs';
import { npcLine } from './npctext.mjs';
import { decodeMap, encounterTable, mapSong, mapMysteryData, mapObjects, mapWarps, mapPaletteAnims, beltTable, oldBackdrop, OLD_PAL, mapJackIns, jackInDest } from './overworld.mjs';
import { decodePetMenu } from './petmenu.mjs';
import { decodeSubChips } from './subchips.mjs';
import { decodeShop } from './shops.mjs';
import { decodeJackIn } from './jackin.mjs';
import { decodeMailScreen } from './mailscreen.mjs';
import { decodeSubChipScreen } from './subchipscreen.mjs';
import { decodeShopScreen } from './shopscreen.mjs';
import { decodeNaviCust, buildNaviCust } from './navicust.mjs';
import { decodeBattleBg, decodeBgAnim, SCROLLS, readAnim, stepAt } from './battlebg.mjs';
import BN123V from '../../data/bn123-viruses.mjs';
const OLD_ROLES = Object.fromEntries(Object.values(BN123V.families).map(F => [F.sprite, F.roles])); // BN1-3 virus sprites: their code's sequences by name

function toCanvas(f) {
  const canvas = document.createElement('canvas');
  canvas.width = f.width; canvas.height = f.height;
  canvas.getContext('2d').putImageData(new ImageData(f.rgba, f.width, f.height), 0, 0);
  return canvas;
}

// One game's net (BN6, BN5 or BN4; the same map engine): its maps, links, backdrops, palette animations, encounter rates
// and, where the registry has them, songs, mystery data and belts.
function makeNet(rom, src) {
  const maps = new Map(), hex = h => parseInt(h, 16), rd = o => (rom[o] | rom[o + 1] << 8 | rom[o + 2] << 16 | rom[o + 3] << 24) >>> 0, bn4 = src.layout === 'bn4', palBase = src.palBuffer ? parseInt(src.palBuffer, 16) : OLD_PAL;
  const bgRecord = (group, n) => { const a = src.areas?.[group.toString(16)]; if (!a?.bgAnim) return null; const p = rd(hex(a.bgAnim) + 4 * n); return p >>> 24 === 8 ? p : null; };
  const net = {
    game: src.game || 'bn6',
    encounters: src.rates ? encounterTable(rom, src) : null,
    song: (group, n) => { // BN3: one song byte a map per net group (0x80006CE reads the table 0x80007A8 by group − 0x80; 0xFF keeps the song playing)
      if (!src.musicByGroup) return src.music ? mapSong(rom, src, group, n) : null;
      const base = src.musicGroupBase ?? 0x80; // the real world's list starts at group 0 (registry human.musicGroupBase)
      const p = rd(hex(src.musicByGroup) + 4 * (group - base)); if (group < base || p >>> 24 !== 8) return null;
      const v = rom[(p & 0x1FFFFFF) + n]; return v === 0xFF ? null : v; },
    warps: (group, n) => mapWarps(rom, src, group, n),
    belts: beltTable(rom, src),
    appLinks: (group, n) => (src.appLinks || []).flatMap(L => [[L.a, L.b], [L.b, L.a]]).filter(([f]) => f.group === group && f.map === n).map(([f, t]) => ({ ...f, to: { ...t, dir: 4, type: 'app' } })), // app-made link pads
    mystery: (group, n) => src.mystery ? mapMysteryData(rom, src, group, n) : [],
    objects: (group, n) => mapObjects(rom, src, group, n), // the map's own decor objects (BN6)
    npcSprite: src.npcSprites ? npcSprites(rom, src) : src.storySprites ? npcSprites(rom, { ...src, npcSprites: src.storySprites }) : null, // storySprites: BN1's flat sprite table and BN2's map-character list, for Story Mode's characters (engine 1.20)
    // this game's NPC sprites (data/cyberworld-npcs.mjs)
    npcText: src.npcText ? npcTexts(rom, src) : null,
    signText: src.signs && src.signText ? signTexts(rom, src) : null, // signs: A at a coordinate trigger 0xF0–0xFF
    inspectText: src.inspect ? inspectTexts(rom, src) : null, // F56: the real world's descriptions (src/rom/inspect.mjs)
    objectSprite: src.spriteCategories || src.spriteTable ? objectSprites(rom, src) : null,
    backdrop: (() => { // the area's animated backdrop behind the map (src/rom/battlebg.mjs decodeBgAnim)
      const cache = new Map();
      if (src.layout === 'old') return (group, n) => { // BN1–3: the pattern block in the map's layer 0, tiled and scrolled
        const k = group * 64 + n; if (cache.has(k)) return cache.get(k);
        const M = net.map(group, n), d = M?.backdrop0; if (!d) { cache.set(k, null); return null; }
        // The area's GFX animations for this map (the same list the BN4–6 path reads): tile copies into character block 0
        // and palette copies into the backdrop's palette rows.
        const a = src.areas?.[group.toString(16)], list = a?.gfx ? rd(hex(a.gfx) + 4 * n) : 0, B = M.backdropSrc, rows = new Set(), A = [];
        for (let ty = 0; ty < Math.min(B.h, 32); ty++) for (let tx = 0; tx < Math.min(B.w, 32); tx++) { const e = B.T[2 * (ty * B.w + tx)] | B.T[2 * (ty * B.w + tx) + 1] << 8; if (e & 0x3FF) rows.add(e >> 12); }
        const direct = a?.gfxList?.map(h => parseInt(h, 16)); // BN1: the area's records straight from its map code's literal pool (F74: the thermostat, 0x81)
        for (let i = 0; (direct ? i < direct.length : list >>> 24 === 8) && i < 16; i++) {
          const s = direct ? direct[i] : rd((list & 0x1FFFFFF) + 4 * i); if (!s || s === 0xFFFFFFFF || s >>> 24 !== 8) break;
          const R = readAnim(rom, s); if (!R.steps.length) continue;
          if ((R.cmd === 4 && R.p1 >= 0x6000000 && R.p1 < 0x6004000) || (R.cmd === 0 && rows.has((R.p0 - palBase) / 32))) A.push(R);
        }
        const frames = new Map(), key = t => A.map(R => stepAt(R, t)).join(',');
        const paint = t => toCanvas(oldBackdrop(B.T, B.w, B.h, B.vram, B.colors, A.map(R => ({ A: R, k: stepAt(R, t), rom }))));
        const still = A.length ? null : toCanvas(d);
        // Its scroll: the area's 16-byte-a-map table, +4 the callback (BN3 0x8001EA1 diagonal …; areas without a table stand still).
        const fn = a?.scrollTable ? rd(hex(a.scrollTable) + 16 * n + 4).toString(16).toUpperCase() : null, [dx, dy] = SCROLLS[src.scrollFns?.[fn] || 'none'] || [0, 0];
        const v = { width: d.width, height: d.height, canvas: t => { if (still) return still; const q = key(t); if (!frames.has(q)) frames.set(q, paint(t)); return frames.get(q); }, scroll: t => [(dx * t) >> 4, (dy * t) >> 4] }; cache.set(k, v); return v;
      };
      return (group, n) => {
        const a = src.areas?.[group.toString(16)]; if (!a) return null;
        const k = group * 64 + n; if (cache.has(k)) return cache.get(k);
        const p = bgRecord(group, n); if (!p) { cache.set(k, null); return null; }
        const list = a.gfx ? rd(hex(a.gfx) + 4 * n) & 0x1FFFFFF : 0, b = p & 0x1FFFFFF;
        const gdst = rd(b + (bn4 ? 8 : 4)), size = rd(rd(b) & 0x1FFFFFF) * 4, anims = [];
        for (let i = 0; list && i < 8; i++) { // the area's GFX animations that copy tiles into the backdrop's tiles
          const s = rd(list + 4 * i); if (!s || s === 0xFFFFFFFF || s >>> 24 !== 8) break;
          const o = s & 0x1FFFFFF, dest = rd(o + 4);
          if (rom[o + 8] === 4 && dest >= gdst && dest < gdst + size) anims.push(s);
        }
        const fn = a.scrollTable ? rd(hex(a.scrollTable) + 16 * n + 4).toString(16).toUpperCase() : null, scroll = src.scrollFns?.[fn] || 'none';
        let d; try { d = decodeBgAnim(rom, p, anims, { bn4, charBase: gdst & ~0x3FFF }); } catch { cache.set(k, null); return null; }
        const frames = new Map(), [dx, dy] = SCROLLS[scroll] || [0, 0];
        const v = { width: d.width, height: d.height, canvas: t => { const key = d.key(t); if (!frames.has(key)) frames.set(key, toCanvas({ width: d.width, height: d.height, rgba: d.paint(t) })); return frames.get(key); }, scroll: t => [(dx * t) >> 4, (dy * t) >> 4] };
        cache.set(k, v); return v;
      };
    })(),
    backdropKey: (group, n) => src.layout === 'old' ? `old:${group}:${n}` : (src.areas?.[group.toString(16)] && bgRecord(group, n)) || null, // which backdrop a map shows (its record), without decoding it
    map: (group, n) => { const k = group * 64 + n; if (!maps.has(k)) { let m = null; try { m = decodeMap(rom, src, group, n, { tileAnims: src.tileAnims?.[`${group}-${n}`] }); } catch { m = null; } if (m) { // the map's palette animations as overlay canvases, one per step (warp pads, floor lights)
        const p = src.layout === 'old' ? 0 : bgRecord(group, n), base = src.layout === 'old' ? palBase : p ? rd((p & 0x1FFFFFF) + (bn4 ? 0x1C : 0x14)) : 0x3001960; // the map palette rows start where the backdrop's palette goes
        m.palAnims = mapPaletteAnims(rom, src, group, n, m, base).map(A => { const fr = new Map(); return { ...A, canvas: t => { const k2 = A.step(t); if (!fr.has(k2)) fr.set(k2, toCanvas(A.paint(k2))); return fr.get(k2); } }; }); }
      if (m?.tileAnims?.length) m.tileAnims = m.tileAnims.map(A => { const fr = new Map(); return { ...A, canvas: t => { const k2 = A.step(t); if (!fr.has(k2)) fr.set(k2, toCanvas(A.paint(k2))); return fr.get(k2); } }; }); // animated runtime tiles (the TV)
      maps.set(k, m && { ...m, canvas: toCanvas(m), canvas0: m.layer0 && toCanvas(m.layer0), canvas1: m.layer1 && toCanvas(m.layer1) }); } return maps.get(k); }, // null: no such map
  };
  return net;
}

// Layered sprites (the Cybeasts) are drawn as several sequences stacked on one origin:
// frame i of each layer is merged into a single canvas.
function compose(parts) {
  const x0 = Math.min(...parts.map(f => -f.originX)), y0 = Math.min(...parts.map(f => -f.originY));
  const x1 = Math.max(...parts.map(f => f.width - f.originX)), y1 = Math.max(...parts.map(f => f.height - f.originY));
  const canvas = document.createElement('canvas');
  canvas.width = x1 - x0; canvas.height = y1 - y0;
  const g = canvas.getContext('2d');
  for (const f of parts) g.drawImage(toCanvas(f), -f.originX - x0, -f.originY - y0);
  return { canvas, originX: -x0, originY: -y0 };
}

// Sprite source priority across every imported ROM (user decision, 0.32.0):
// Gregar, Falzar, Team Colonel, Team ProtoMan, Red Sun, Blue Moon.
export const SOURCE_ORDER = ['bn6g', 'bn6f', 'bn5tc', 'bn5tp', 'bn4rs', 'bn4bm', 'bn3b', 'bn3w', 'bn2', 'bn1'];

// Which imported ROM supplies each sprite: the first one in `order` that is imported and mapped.
// a map object's sprite: category table src.spriteCategories (10 pointers to sprite lists), (category, id, anim, palette) → frames
function objectSprites(rom, src) {
  const u32 = o => (rom[o] | rom[o + 1] << 8 | rom[o + 2] << 16 | rom[o + 3] << 24) >>> 0, blocks = new Map(), frames = new Map();
  const fn = (cat, id, anim = 0, palette = 0, swap = null) => { // swap: an app recolour of its palette, { index: [r, g, b] } (Normal Navi's portrait, F141)
    const k = `${cat}:${id}:${anim}:${palette}${swap ? ':' + JSON.stringify(swap) : ''}`; if (frames.has(k)) return frames.get(k);
    let out = null;
    try {
      let B = blocks.get(cat * 256 + id);
      if (!B) { const v = src.spriteTable ? u32(parseInt(src.spriteTable, 16) + 4 * id) : u32((u32(parseInt(src.spriteCategories, 16) + 4 * cat) & 0x1FFFFFF) + 4 * id); /* BN1: one flat table (0x8012690, bit 31 = LZ77) */ B = openBlock(rom, { offset: (v & 0x1FFFFFF).toString(16), compression: v >>> 31 ? 'lz77' : 'none' }, lz77); blocks.set(cat * 256 + id, B); }
      out = sequenceFrames(B.data, B.block, anim).map(r => { const f = decodeFrame(B.data, r, swap ? { palette, swap } : { palette }); return { canvas: toCanvas(f), originX: f.originX, originY: f.originY, ticks: f.ticks }; });
    } catch { out = null; }
    frames.set(k, out); return out;
  };
  fn.palette = (cat, id) => { fn(cat, id); const B = blocks.get(cat * 256 + id); if (!B) return null; const r = sequenceFrames(B.data, B.block, 0)[0]; return Array.from({ length: 16 }, (_, i) => { const c = B.data[r.palettes + 4 + 2 * i] | B.data[r.palettes + 5 + 2 * i] << 8; return [c & 31, c >> 5 & 31, c >> 10 & 31]; }); };
  return fn;
}

// An NPC's line (src/rom/npctext.mjs): the map's text archive for a text set — src.npcText: per Internet group, per map, per
// set (BN6 / BN5 5 sets, BN4 3), LZ77; BN6 / BN5 archives start with a 4-byte header, BN4's don't.
export function npcTexts(rom, src) {
  const u32 = o => (rom[o] | rom[o + 1] << 8 | rom[o + 2] << 16 | rom[o + 3] << 24) >>> 0, game = src.game || 'bn6', cache = new Map();
  const arc = (g, m, set) => {
    const k = `${g}-${m}-${set}`; if (cache.has(k)) return cache.get(k); let A = null;
    try {
      const t = u32(parseInt(src.npcText, 16) + 4 * (g - 0x80)), per = u32((t & 0x1FFFFFF) + 4 * m), a = u32((per & 0x1FFFFFF) + 4 * set);
      if (t >>> 24 === 8 && per >>> 24 === 8 && a >>> 24 === 8) {
        const d = lz77(rom, a & 0x1FFFFFF), base = game === 'bn4' ? 0 : 4, u16 = o => d[o] | d[o + 1] << 8;
        A = { d, at: i => base + u16(base + 2 * i), end: i => base + u16(base + 2 * i + 2), count: (u16(base) - (base ? 0 : 0)) / 2 };
      }
    } catch { A = null; }
    cache.set(k, A); return A;
  };
  return (g, m, set, idx, opts) => { const A = arc(g, m, set); if (!A || idx >= A.count) return null; try { return npcLine(A.d, A.at, A.end, idx, game, { chapter: 0x80, area: g, map: m }, opts); } catch { return null; } };
}

// A sign (HandleCoordinateInteractionCutscene, BN6 0x8034F22): A pressed with a coordinate trigger 0xF0 + n ahead looks up a
// text index in src.signs (per Internet group, per map, 16 bytes; 0xFF = none) and runs it from the map's interaction archive
// (src.signText: per group, per map, one LZ77 archive — DecompressionBuf2033400, chatbox_selectCompTextByMap_8040794). The
// game skips a sign whose flag EVENT_16C0 + n a story script set; the app reads every sign.
export function signTexts(rom, src) {
  const u32 = o => (rom[o] | rom[o + 1] << 8 | rom[o + 2] << 16 | rom[o + 3] << 24) >>> 0, game = src.game || 'bn6', cache = new Map();
  const ptr = (tab, g, m) => { const t = u32(parseInt(tab, 16) + 4 * (g - 0x80)); if (t >>> 24 !== 8) return 0; const p = u32((t & 0x1FFFFFF) + 4 * m); return p >>> 24 === 8 ? p & 0x1FFFFFF : 0; };
  const arc = (g, m) => {
    const k = g * 64 + m; if (cache.has(k)) return cache.get(k); let A = null;
    try { const a = ptr(src.signText, g, m); if (a) { const d = lz77(rom, a), base = game === 'bn4' ? 0 : 4, u16 = o => d[o] | d[o + 1] << 8; A = { d, at: i => base + u16(base + 2 * i), end: i => base + u16(base + 2 * i + 2) }; } } catch { A = null; }
    cache.set(k, A); return A;
  };
  return (g, m, n) => {
    try {
      const t = ptr(src.signs, g, m); if (!t || n > 15) return null; const idx = rom[t + n]; if (idx === 0xFF) return null;
      const A = arc(g, m); if (!A) return null; const L = npcLine(A.d, A.at, A.end, idx, game, { chapter: 0x80, area: g, map: m });
      return L?.pages?.some(p => p.some(x => x.trim())) ? L : null;
    } catch { return null; }
  };
}

// an overworld NPC sprite table (src.npcSprites; bit 31 of an entry = LZ77): (id, anim) → frames of one animation.
// Some sprites are shared by several NPC numbers: the game's OverworldNPCSpriteVariations table (src.npcVariations;
// 3 bytes each: sprite, hidden OAM pieces, palette; 0xFF ends; read by NPCCommand_set_sprite) gives each number the
// pieces it hides (one of several overlapping heads) and its palette. A script's own palette (set_npc_palette_index)
// replaces the table's.
function npcSprites(rom, src) {
  const blocks = new Map(), frames = new Map(), u32 = o => (rom[o] | rom[o + 1] << 8 | rom[o + 2] << 16 | rom[o + 3] << 24) >>> 0;
  const vars = new Map();
  for (let p = src.npcVariations ? parseInt(src.npcVariations, 16) : -1; p >= 0 && rom[p] !== 0xFF && vars.size < 128; p += 3) if (!vars.has(rom[p])) vars.set(rom[p], { hidden: (rom[p + 1] << 24) >>> 0, palette: rom[p + 2] });
  const fn = (id, anim = 0, swap = null, palette = null) => { // swap: an app recolour of its palette (Normal Navi's colours, src/ui/nncolors.mjs)
    const V = vars.get(id), pal = palette ?? V?.palette ?? 0, hidden = V?.hidden || 0;
    const k = id * 256 + anim + ':' + pal + (swap ? ':' + JSON.stringify(swap) : ''); if (frames.has(k)) return frames.get(k);
    if (!src.npcSprites) return null;
    let out = null;
    try {
      let B = blocks.get(id);
      if (!B) { const v = u32(parseInt(src.npcSprites, 16) + 4 * id); B = openBlock(rom, { offset: (v & 0x1FFFFFF).toString(16), compression: v >>> 31 ? 'lz77' : 'none' }, lz77); blocks.set(id, B); }
      out = sequenceFrames(B.data, B.block, anim).map(r => { const f = decodeFrame(B.data, r, { swap, palette: pal, hidden }); return { canvas: toCanvas(f), originX: f.originX, originY: f.originY, ticks: f.ticks }; }).filter(f => f.canvas);
    } catch { out = null; }
    frames.set(k, out); return out;
  };
  fn.variation = id => vars.get(id) || null;
  const block = id => { let B = blocks.get(id); if (!B) { const v = u32(parseInt(src.npcSprites, 16) + 4 * id); B = openBlock(rom, { offset: (v & 0x1FFFFFF).toString(16), compression: v >>> 31 ? 'lz77' : 'none' }, lz77); blocks.set(id, B); } return B; };
  fn.raw = (id, anim) => { const V = vars.get(id), B = block(id); return sequenceFrames(B.data, B.block, anim).map(r => decodeFrame(B.data, r, { palette: V?.palette ?? 0, hidden: V?.hidden || 0 })); }; // decoded frames (rgba), for the app's Normal Navi sheet draft
  fn.palette = (id, pal = null) => { const V = vars.get(id), B = block(id), r = sequenceFrames(B.data, B.block, 0)[0], k = pal ?? V?.palette ?? 0; return Array.from({ length: 16 }, (_, i) => { const c = B.data[r.palettes + 4 + 2 * (16 * k + i)] | B.data[r.palettes + 5 + 2 * (16 * k + i)] << 8; return [(c & 31) * 255 / 31 | 0, (c >> 5 & 31) * 255 / 31 | 0, (c >> 10 & 31) * 255 / 31 | 0]; }); };
  return fn;
}

export function pickSources(registry, imported, order = SOURCE_ORDER) {
  const ids = [...order.filter(id => imported.includes(id)), ...imported.filter(id => !order.includes(id))];
  const pick = {};
  for (const part of ['field', 'field5', 'field4', 'chipart', 'chipart5', 'chipdesc5', 'chipart4', 'chipdesc4', 'chipart3', 'chipdesc3', 'chipart2', 'chipdesc2', 'chipart1', 'chipdesc1', 'customscreen', 'resultscreen', 'menus', 'navicust', 'audio', 'audio5', 'audio4', 'audio3', 'audio2', 'audio1', 'battlebg', 'battlebg5', 'battlebg4']) { // battle field panels, chip icons and pictures
    const id = ids.find(id => registry[part]?.sources[id]);
    if (id) Object.defineProperty(pick, '$' + part, { value: id, enumerable: false });
  }
  for (const [key, sprite] of Object.entries(registry.sprites)) {
    const id = ids.find(id => sprite.sources[id]);
    if (id) pick[key] = id;
  }
  return pick;
}

// `roms` maps game ids to imported ROM bytes; every sprite comes from its highest-priority ROM.
export function buildBank(roms, registry, order = SOURCE_ORDER) {
  const blocks = {}, cache = new Map(), from = pickSources(registry, Object.keys(roms), order);
  // BN1-3 sprites by number (owner, 13 Dec 2026: the BN1-3 chips' own effects): key 'bn3:<category>:<id>' (hex), read from that
  // game's sprite table (data/registry.json spriteTables; BN3 / BN2 by category, BN1 one flat list); sequences s0, s1, ...
  const oldBlocks = new Map();
  function oldBlock(key) {
    const m = /^(bn[123]):([0-9a-f]+):([0-9a-f]+)(?:#h([0-9a-f]+))?$/.exec(key); if (!m) return null; // #h<mask>: a BN1–3 OAM hide mask (bit b hides piece 15 − b; BN3 0x8002DD0, e.g. the aura's value labels)
    if (oldBlocks.has(key)) return oldBlocks.get(key);
    let out = null;
    const ids = (registry.spriteTables?.[m[1]] || {}), id = Object.keys(ids).find(g => roms[g]);
    if (id) try {
      const rom = roms[id], T = ids[id], cat = parseInt(m[2], 16), n = parseInt(m[3], 16), u32 = o => (rom[o] | rom[o + 1] << 8 | rom[o + 2] << 16 | rom[o + 3] << 24) >>> 0;
      const list = T.flat ? parseInt(T.table, 16) : (u32(parseInt(T.table, 16) + cat) & 0x1FFFFFF);
      const raw = u32(list + 4 * n), off = (raw & 0x1FFFFFF).toString(16);
      const B = openBlock(rom, { offset: off, compression: raw >>> 31 ? 'lz77' : 'none' }, lz77), roles = {};
      for (let i = 0, c = sequenceCount(B.data, B.block); i < c; i++) roles['s' + i] = { seq: i };
      for (const [r, q] of Object.entries(OLD_ROLES[key] || {})) roles[r] = { seq: q };
      let hidden = 0; if (m[4]) { const h = parseInt(m[4], 16); for (let b = 0; b < 16; b++) if (h >> b & 1 && 15 - b >= 0) hidden |= 1 << (31 - (15 - b)); }
      out = { ...B, roles, layers: null, hidden: hidden >>> 0 };
    } catch { out = null; }
    oldBlocks.set(key, out); return out;
  }
  for (const [key, id] of Object.entries(from)) {
    const sprite = registry.sprites[key];
    blocks[key] = { ...openBlock(roms[id], sprite.sources[id], lz77), roles: sprite.sequences, layers: sprite.layers, clearFrom: sprite.clearFrom };
  }
  // A BN6 Link Navi played as Your Navi (owner, 5 Dec 2026): its battle sprite's animation slots line up with MegaMan's, so
  // 'link:<key>' gives every sequence by number (s00, s01, …) for the player's poses.
  // BN5 Liberation Navis likewise (BN5 sprite category 8 by NaviIndex, 0x8032800; slots line up with BN5 MegaMan's): link key → registry key
  for (const [key, rk] of [...['heatman', 'elecman', 'slashman', 'eraseman', 'chargeman', 'spoutman', 'tomahawkman', 'tenguman', 'groundman', 'dustman', 'protoman'].map(k => [k, k]),
    ['protomands', 'bn5protoman'], ['tomahawkmands', 'bn5tomahawkman'], // Evil karma: their BN5 sprites, for the BN5 DS colours (owner, 6 Dec 2026)
    ['gyroman', 'gyroman'], ['searchman', 'searchman'], ['napalmman', 'napalmman'], ['magnetman', 'magnetman'], ['meddy', 'meddy'], ['colonel', 'bn5colonel'], ['shadowman', 'shadowman'], ['numberman', 'numberman'], ['knightman', 'knightman'], ['toadman', 'toadman'],
    ...['roll', 'gutsman', 'windman', 'fireman', 'firemanhead', 'thunderman', 'metalman', 'junkman', 'woodman', 'starman', 'iceman', 'plantman', 'bass'].map(k => ['bn45' + k, 'bn45' + k])]) { // BN4.5 partner Navis (sprite category 8 by Navi index, 0x80196BC; the game plays them as the player)
    const b = blocks[rk]; if (!b || registry.sprites[rk]?.layers) continue;
    const n = sequenceCount(b.data, b.block), roles = {};
    for (let i = 0; i < n; i++) roles['s' + i.toString(16).padStart(2, '0')] = { seq: i };
    roles.idle = { seq: 0 }; // a pose the sprite lacks falls back to standing
    blocks['link:' + key] = { ...b, roles, layers: null };
  }
  // BN4.5 Bass played as Your Navi (owner, 12 Dec 2026): the BN6 boss Bass sprite, body + cloak (sequence n + 20), whose
  // cloak wraps him and is thrown back in his attack poses to show his arms; his player poses mapped to its sequences
  // (app-made: idle 0, flinch 1, appear 3, vanish 4, slash 14, throw / call 8, cannon / aim 10, charge 13, punch 6, rapid
  // fire 11, buster 9 — Shooting Buster's point). His net sprite and face stay BN4.5's.
  for (const k of ['bn45armsword', 'bn45armcannon', 'bn45armbomb', 'bn45armvulcan', 'bn45armflash']) if (blocks[k]) { // BN4.5 chip arms: animation n = partner n
    const b = blocks[k], n = sequenceCount(b.data, b.block), roles = { idle: { seq: 0 } };
    for (let i = 0; i < n; i++) roles['n' + i] = { seq: i };
    blocks[k] = { ...b, roles };
  }
  if (blocks.bass) {
    const R = { 0: 0, 1: 1, 2: 1, 3: 3, 4: 4, 5: 14, 6: 8, 7: 8, 8: 10, 9: 10, 10: 13, 11: 13, 12: 6, 13: 11, 14: 9 }, roles = {};
    for (let i = 0; i < 0x18; i++) roles['s' + i.toString(16).padStart(2, '0')] = { seq: R[i] ?? 0 };
    roles.idle = { seq: 0 };
    blocks['link:bn45bass'] = { ...blocks.bass, roles, layers: [0, 20] }; // the sprite faces right like the player's (the CPU boss is drawn flipped)
  }
  return {
    field: from.$field ? buildField(roms[from.$field], registry.field.sources[from.$field]) : null,
    field5: from.$field5 ? buildField(roms[from.$field5], registry.field5.sources[from.$field5]) : null, // BN5-only panels (magnet, sea)
    field4: from.$field4 ? buildField(roms[from.$field4], registry.field4.sources[from.$field4]) : null, // BN4-only panels (metal, sand)
    chips: (() => { // BN6 chips by their id, the BN5 chips the app adds by 1000 + their BN5 id (src/battle/chiplist.mjs)
      const a6 = from.$chipart ? buildChipArt(roms[from.$chipart], registry.chipart.sources[from.$chipart]) : null;
      const a5 = from.$chipart5 ? buildChipArt(roms[from.$chipart5], registry.chipart5.sources[from.$chipart5]) : null;
      const a4 = from.$chipart4 ? buildChipArt(roms[from.$chipart4], registry.chipart4.sources[from.$chipart4]) : null; // BN4 chips: 2000 + their BN4 id
      const old = Object.fromEntries([3, 2, 1].map(n => [n, from['$chipart' + n] ? buildChipArt(roms[from['$chipart' + n]], registry['chipart' + n].sources[from['$chipart' + n]]) : null])); // BN3 / BN2 / BN1: 3000 / 4000 / 5000 + id
      if (!a6 && !a5 && !a4 && !old[3] && !old[2] && !old[1]) return null;
      const pick = kind => id => id >= 5000 ? old[1]?.[kind](id - 5000) ?? null : id >= 4000 ? old[2]?.[kind](id - 4000) ?? null : id >= 3000 ? old[3]?.[kind](id - 3000) ?? null : id >= 2000 ? a4?.[kind](id - 2000) ?? null : id >= 1000 ? a5?.[kind](id - 1000) ?? null : a6?.[kind](id) ?? null;
      // BN6's Dark Chips (286–290) are unfinished records in the US ROMs: their icons and pictures are placeholders showing the
      // chip number (owner report, 14 Dec 2026). They take BN5's art for the same chip (BN5 ids 188 / 193 / 194 / 189 / 190 by name).
      const DARK6 = { 286: 1188, 287: 1193, 288: 1194, 289: 1189, 290: 1190 }, art = kind => { const f = pick(kind); return id => (a5 && DARK6[id] && f(DARK6[id])) || f(id); };
      return { icon: art('icon'), picture: art('picture') };
    })(),
    result: from.$resultscreen ? (() => { const d = decodeResult(roms[from.$resultscreen], registry.resultscreen.sources[from.$resultscreen]); return { window: toCanvas(d.window), digits: d.digits.map(toCanvas), S: toCanvas(d.S), pictures: Object.fromEntries(Object.entries(d.pictures).map(([k, v]) => [k, toCanvas(v)])), layout: registry.resultscreen.layout }; })() : null,
    custom: from.$customscreen ? buildCustom(roms[from.$customscreen], registry.customscreen.sources[from.$customscreen]) : null,
    emotionBy: Object.fromEntries(['bn6g', 'bn6f'].filter(id => roms[id] && registry.customscreen?.sources[id]).map(id => [id, buildCustom(roms[id], registry.customscreen.sources[id]).emotion])), // each version's own Cross / Beast faces
    bassFace: from.$customscreen ? (() => { // BassCross emotion faces (app-made recolor of BN6's, src/rom/emotion.mjs)
      const d = decodeCustom(roms[from.$customscreen], registry.customscreen.sources[from.$customscreen]), cache = new Map();
      return (kind, face) => cache.get(kind + face) ?? (cache.set(kind + face, d.hud?.emotion ? toCanvas(bassFace(d.hud.emotion(face), kind)) : null), cache.get(kind + face));
    })() : null,
    nnFace: from.$customscreen && registry.sprites.mugshotnormalnavi ? (() => { // Normal Navi's emotion faces (app-made from its BN4 mugshot and BN6's windows, src/rom/emotion.mjs)
      const id = ['bn4rs', 'bn4bm'].find(k => roms[k] && registry.sprites.mugshotnormalnavi.sources[k]); if (!id) return null;
      const d = decodeCustom(roms[from.$customscreen], registry.customscreen.sources[from.$customscreen]); if (!d.hud?.emotion) return null;
      const B = openBlock(roms[id], registry.sprites.mugshotnormalnavi.sources[id], lz77), rec = sequenceFrames(B.data, B.block, 0)[0], cache = new Map();
      return (mood, swap = null) => { const k = mood + ':' + JSON.stringify(swap); if (!cache.has(k)) cache.set(k, toCanvas(nnFace(d.hud.emotion(mood), decodeFrame(B.data, rec, { swap }), mood))); return cache.get(k); };
    })() : null,
    // A BN6 Link Navi's emotion faces (owner, 5 Dec 2026; app-made like Normal Navi's — the game's face table has none): its
    // mugshot (registry linkmugshots: entry = its net sprite id, read from its own version's ROM) in BN6's emotion windows.
    linkMug: registry.linkmugshots ? (() => { // a Link Navi's mugshot frame (the STATUS chatbox)
      const cache = new Map();
      return ow => {
        const k = JSON.stringify(ow); if (cache.has(k)) return cache.get(k);
        let fr = null;
        for (const [v, id] of Object.entries(ow)) {
          const src = registry.linkmugshots.sources[v]; if (!roms[v] || !src) continue;
          const R = roms[v], t = parseInt(src.table, 16), ptr = (R[t + 4 * id] | R[t + 4 * id + 1] << 8 | R[t + 4 * id + 2] << 16 | R[t + 4 * id + 3] << 24) >>> 0;
          try { const B = openBlock(R, { offset: (ptr & 0x1FFFFFF).toString(16), compression: ptr & 0x80000000 ? 'lz77' : 'none' }, lz77), f = decodeFrame(B.data, sequenceFrames(B.data, B.block, 0)[0], {});
            fr = { ...f, image: toCanvas(f) }; break; } catch { fr = null; }
        }
        cache.set(k, fr); return fr;
      };
    })() : null,
    linkFace: from.$customscreen && registry.linkmugshots ? (() => {
      const d = decodeCustom(roms[from.$customscreen], registry.customscreen.sources[from.$customscreen]); if (!d.hud?.emotion) return null;
      const cache = new Map();
      return (ow, mood, crop = null) => { // ow: { bn6g: 0x47 } etc.; crop: the face's place in the mugshot
        const k = JSON.stringify(ow) + mood + crop; if (cache.has(k)) return cache.get(k);
        let img = null;
        for (const [v, id] of Object.entries(ow)) {
          const src = registry.linkmugshots.sources[v]; if (!roms[v] || !src) continue;
          const R = roms[v], t = parseInt(src.table, 16), ptr = (R[t + 4 * id] | R[t + 4 * id + 1] << 8 | R[t + 4 * id + 2] << 16 | R[t + 4 * id + 3] << 24) >>> 0;
          try { const B = openBlock(R, { offset: (ptr & 0x1FFFFFF).toString(16), compression: ptr & 0x80000000 ? 'lz77' : 'none' }, lz77);
            img = toCanvas(nnFace(d.hud.emotion(mood), decodeFrame(B.data, sequenceFrames(B.data, B.block, 0)[0], {}), mood, crop)); break; } catch { img = null; }
        }
        cache.set(k, img); return img;
      };
    })() : null,
    overworld: (() => { // the cyberworld (src/rom/overworld.mjs): every imported game's net; BN6 also gives MegaMan, the PET menu and mystery data art
      const id = ['bn6g', 'bn6f'].find(i => roms[i] && registry.overworld?.sources[i]); if (!id) return null;
      const rom = roms[id], src = registry.overworld.sources[id], seqs = new Map();
      const mm = openBlock(rom, { offset: src.megaman, compression: 'none' }, lz77);
      const pet = src.petMap ? decodePetMenu(rom, src) : null, btns = new Map();
      const nets = { bn6: makeNet(rom, src) };
      // Human (real-world) maps, Story Mode only (src/story/human.mjs): the same map engine with the human tables
      // (registry overworld.sources.*.human). Keyed by game so other games' towns can be added beside BN6's.
      const humans = {};
      if (src.human) { const hs = { ...src.human, game: 'bn6', collision: src.collision, floorHeight: src.floorHeight, layerPriority: src.layerPriority, npcSprites: src.npcSprites, spriteCategories: src.spriteCategories, music: src.music };
        humans.bn6 = { ...makeNet(rom, hs), kind: 'human', jackIns: (g, m) => mapJackIns(rom, hs, g, m), jackInDest: i => jackInDest(rom, hs, i) }; }
      for (const [game, ids] of [['bn5', ['bn5tp', 'bn5tc']], ['bn4', ['bn4rs', 'bn4bm']], ['bn3', ['bn3b', 'bn3w']], ['bn2', ['bn2']], ['bn1', ['bn1']]]) {
        const k = ids.find(i => roms[i] && registry.overworld.sources[i]); if (!k) continue;
        const S = registry.overworld.sources[k]; nets[game] = makeNet(roms[k], S);
        // BN1–3 towns (owner, 15 Dec 2026: an area seen in several games uses its largest version — ACDC Town is BN1–3's):
        // the same map engine with the real-world tables (registry overworld.sources.<id>.human, tools/locate_old_human.py)
        if (S.human) { const hs = { ...S, ...S.human, game, mapObjects: S.layout === 'old' ? S.mapObjects : null, spawnObjects: null }; // BN1–3 rooms: the same decor table as their nets (TVs, PCs, …)
          humans[game] = { ...makeNet(roms[k], hs), kind: 'human', version: k, jackIns: () => [], jackInDest: () => null }; }
      }
      return {
        ...nets.bn6, nets, version: id, // which BN6 version's art (its own overworld NPC sprites)
        humans, // Story Mode's human maps by game: BN6, and BN1–3 (their towns; ACDC Town is BN1–3's, the largest)
        subchips: decodeSubChips(rom, src), // SubChip names, descriptions and messages (src/rom/subchips.mjs)
        shop: k => decodeShop(rom, src, k, decodeSubChips(rom, src)?.name), // a shop's stock and messages (src/rom/shops.mjs)
        subchipScreen: (() => { const d = decodeSubChipScreen(rom, src); return d ? toCanvas(d) : null; })(), // the SubChip screen's background (src/rom/subchipscreen.mjs)
        jackInScene: (() => { let F; return () => F ??= decodeJackIn(rom, src)?.map(q => toCanvas(q)) || null; })(), // F121: the connection tunnel's seven frames, decoded at the first jack-in
        mailScreen: (() => { const d = decodeMailScreen(rom, src), c = q => toCanvas(q); return d ? { ...d, back: c(d.back), icons: d.icons.map(c), isNew: d.isNew.map(c), cursor: d.cursor.map(c), bar: c(d.bar) } : null; })(), // F117: the E-Mail screen (src/rom/mailscreen.mjs)
        shopScreen: (() => { const d = decodeShopScreen(rom, src); return d ? { backdrop: toCanvas(d.backdrop), list: toCanvas(d.list), zenny: toCanvas(d.zenny), chatbox: d.chatbox && toCanvas(d.chatbox) } : null; })(), // the shop screen's backdrop and windows (src/rom/shopscreen.mjs)
        merchants: src.merchants || [],
        npc: npcSprites(rom, src), // this BN6 version's overworld NPC sprites
        npcs: Object.fromEntries(Object.keys(registry.overworld.sources).filter(k => roms[k] && registry.overworld.sources[k].npcSprites).map(k => [k, npcSprites(roms[k], registry.overworld.sources[k])])), // every imported game's NPC sprites, by ROM id (BN5 / BN4 Navi models)
        mysterySprite: (() => { // objSpritePtrs[2], palette 0 blue / 1 green / 2 purple (byte_809F0E4)
          if (!src.mysterySprite) return null;
          const md = openBlock(rom, { offset: src.mysterySprite, compression: 'none' }, lz77), pal = { blue: 0, green: 1, purple: 2 }, c = new Map();
          return type => c.get(type) ?? (c.set(type, sequenceFrames(md.data, md.block, 0).map(r => { const f = decodeFrame(md.data, r, { palette: pal[type] }); return { canvas: toCanvas(f), originX: f.originX, originY: f.originY, ticks: f.ticks }; })), c.get(type));
        })(),
        pet: pet && { frame: toCanvas(pet.frame), button: (k, st) => btns.get(k + st) ?? (btns.set(k + st, toCanvas(pet.button(k, st))), btns.get(k + st)) }, // the START PET menu (src/rom/petmenu.mjs)
        megaman: (seq, swap = null) => { const k = seq + (swap ? ':' + JSON.stringify(swap) : ''); if (!seqs.has(k)) seqs.set(k, sequenceFrames(mm.data, mm.block, seq).map(r => { const f = decodeFrame(mm.data, r, { clearFrom: 16, swap }); return { canvas: toCanvas(f), originX: f.originX, originY: f.originY, ticks: f.ticks }; })); return seqs.get(k); },
      };
    })(),
    baseFaces4: (() => { const R = registry.emotionbase4; const id = R && Object.keys(R.sources).find(k => roms[k]); return id ? decodeBaseFaces4(roms[id], R.sources[id]).map(toCanvas) : null; })(), // BN4 MegaMan faces (Worried / Evil)
    soulFaces: registry.emotionsouls ? Object.fromEntries(Object.entries(decodeSoulFaces(roms, registry.emotionsouls.sources)).map(([n, f]) => [n, { normal: toCanvas(f.normal), dark: f.dark && toCanvas(f.dark) }])) : {}, // BN5 / BN4 Soul emotion faces (src/rom/emotion.mjs)
    menus: (() => {
      const m = from.$menus ? buildMenus(roms[from.$menus], registry.menus.sources[from.$menus]) : null;
      if (!m) return null;
      const d6 = m.describe, src5 = from.$chipdesc5, cache = new Map();
      const d5 = src5 ? id => cache.get(id) ?? (cache.set(id, describe5(roms[src5], registry.chipdesc5.sources[src5].descriptions, id)), cache.get(id)) : null;
      const r5 = src5 && registry.chipdesc5.sources[src5].recipes ? recipes5(roms[src5], registry.chipdesc5.sources[src5].recipes) : null;
      const src4 = from.$chipdesc4, d4 = src4 ? id => cache.get(-id) ?? (cache.set(-id, describe4(roms[src4], registry.chipdesc4.sources[src4].descriptions, id)), cache.get(-id)) : null;
      const dOld = n => { const s = from['$chipdesc' + n]; return s ? id => cache.get('o' + n + id) ?? (cache.set('o' + n + id, describeOld(roms[s], registry['chipdesc' + n].sources[s], id)), cache.get('o' + n + id)) : null; }, d3 = dOld(3), d2 = dOld(2), d1 = dOld(1);
      return { ...m, recipes5: r5, describe: id => id >= 5000 ? d1?.(id - 5000) ?? null : id >= 4000 ? d2?.(id - 4000) ?? null : id >= 3000 ? d3?.(id - 3000) ?? null : id >= 2000 ? d4?.(id - 2000) ?? null : id >= 1000 ? d5?.(id - 1000) ?? null : (d5 && { 286: 188, 287: 193, 288: 194, 289: 189, 290: 190 }[id] != null ? d5({ 286: 188, 287: 193, 288: 194, 289: 189, 290: 190 }[id]) : null) ?? d6?.(id) ?? null }; // BN6 Dark Chips: BN5's text (their BN6 records are placeholders)
    })(),
    navicust: from.$navicust ? buildNaviCust(decodeNaviCust(roms[from.$navicust], registry.navicust.sources[from.$navicust])) : null,
    audio: from.$audio ? { rom: roms[from.$audio], table: parseInt(registry.audio.sources[from.$audio].table, 16), source: from.$audio } : null, // m4a music / sound effects (src/ui/audio.mjs)
    audioBy: Object.fromEntries([['bn6', 'audio'], ['bn5', 'audio5'], ['bn4', 'audio4'], ['bn3', 'audio3'], ['bn2', 'audio2'], ['bn1', 'audio1']].filter(([, k]) => from['$' + k]).map(([g, k]) => [g, { rom: roms[from['$' + k]], table: parseInt(registry[k].sources[from['$' + k]].table, 16), source: from['$' + k] }])), // each game's own sound effects
    battleBg: (() => { // battle backgrounds by key 'bn6:7', 'bn5:3', 'bn4:12' (a bare number is BN6)
      const g = {};
      for (const [game, part] of [['bn6', 'battlebg'], ['bn5', 'battlebg5'], ['bn4', 'battlebg4']]) {
        const id = from['$' + part]; if (!id) continue; const R = registry[part];
        g[game] = battleBgs(roms[id], { ...R.sources[id], scrolls: R.scrolls, count: R.count, layout: R.layout });
        if (R.sources[id].altAnim) { const alt = battleBgs(roms[id], { ...R.sources[id], anim: R.sources[id].altAnim, scrolls: R.scrolls, count: R.count, layout: R.layout }); g[game + 'd'] = n => R.alt.includes(n) ? alt(n) : null; }
      }
      if (!Object.keys(g).length) return null;
      const f = key => { const [game, n] = String(key).includes(':') ? String(key).split(':') : ['bn6', key]; return g[game]?.(+n) ?? null; };
      f.games = Object.keys(g); return f;
    })(),
    has: key => key in blocks || !!oldBlock(key),
    sourceOf: key => from[key] || null,
    sources: [...new Set([...Object.values(from), from.$field, from.$chipart, from.$chipart5, from.$chipdesc5, from.$chipart4, from.$chipdesc4, from.$chipart3, from.$chipdesc3, from.$chipart2, from.$chipdesc2, from.$chipart1, from.$chipdesc1, from.$customscreen, from.$menus, from.$navicust].filter(Boolean))],
    crossLayers: registry.tables?.crossLayers?.value || null, // off_80C42D4 (Cross attachments in front of / behind MegaMan)
    seqOf: (key, role) => (blocks[key] || oldBlock(key))?.roles[role]?.seq ?? null, // a role's sequence number
    paletteColors(key, palette = 0) { // the 16 colours of one of a sprite's palettes (its first frame's palette block), as [r, g, b]
      const b = blocks[key]; if (!b) return null;
      const rec = sequenceFrames(b.data, b.block, 0)[0], u16 = o => b.data[o] | b.data[o + 1] << 8;
      return Array.from({ length: 16 }, (_, i) => { const c = u16(rec.palettes + 4 + 2 * (16 * palette + i)); return [(c & 31) * 255 / 31 | 0, (c >> 5 & 31) * 255 / 31 | 0, (c >> 10 & 31) * 255 / 31 | 0]; });
    },
    get(key, palette = 0) { // palette: a number, or { base, swap } (an app recolour of that palette: src/ui/nncolors.mjs)
      const id = key + ':' + (palette && typeof palette === 'object' ? JSON.stringify(palette) : palette), swap = palette && typeof palette === 'object' ? palette.swap : null;
      if (swap) palette = palette.base || 0;
      if (cache.has(id)) return cache.get(id);
      const b = blocks[key] || oldBlock(key);
      if (!b) return null;
      const sequences = {};
      for (const [role, { seq, layers: own }] of Object.entries(b.roles)) {
        const stack = own || b.layers;
        if (stack && stack.length > 1) {
          const layers = stack.map(off => sequenceFrames(b.data, b.block, typeof off === 'object' ? off.seq : seq + off)); // {seq} = a fixed sequence (shadow)
          sequences[role] = layers[0].map((rec, i) => {
            const parts = layers.map(l => decodeFrame(b.data, l[Math.min(i, l.length - 1)], { palette, swap }));
            const c = compose(parts);
            return { image: c.canvas, originX: c.originX, originY: c.originY, ticks: rec.ticks, loop: !!(rec.flags & 0x40) };
          });
          continue;
        }
        sequences[role] = sequenceFrames(b.data, b.block, seq + (stack && typeof stack[0] === 'number' ? stack[0] : 0)).map(rec => {
          const f = decodeFrame(b.data, rec, { palette, clearFrom: b.clearFrom, swap, hidden: b.hidden || 0 });
          return { image: toCanvas(f), originX: f.originX, originY: f.originY, ticks: f.ticks, loop: !!(f.flags & 0x40) };
        });
      }
      if (b.mirror) for (const list of Object.values(sequences)) for (const f of list) { // a sprite drawn for the enemy side, turned to face right
        const c = document.createElement('canvas'); c.width = f.image.width; c.height = f.image.height; const g = c.getContext('2d');
        g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(f.image, 0, 0); f.image = c; f.originX = c.width - f.originX;
      }
      cache.set(id, sequences);
      return sequences;
    },
  };
}

// Frame to show `t` ticks into a sequence (holds the last frame unless looping).
export function frameAt(frames, t) {
  const total = frames.reduce((n, f) => n + f.ticks, 0);
  const loop = frames[frames.length - 1].loop;
  if (loop && total) t %= total;
  for (const f of frames) { if (t < f.ticks) return f; t -= f.ticks; }
  return frames[frames.length - 1];
}

// Battle backgrounds: decoded once each; one canvas per animation frame (by the animations' step key).
function battleBgs(rom, src) {
  const cache = new Map();
  return n => {
    if (!cache.has(n)) {
      const B = decodeBattleBg(rom, src, n);
      if (!B) { cache.set(n, null); return null; }
      const frames = new Map();
      cache.set(n, { ...B, image(tick) {
        const k = B.key(tick);
        if (!frames.has(k)) { const c = document.createElement('canvas'); c.width = B.width; c.height = B.height; c.getContext('2d').putImageData(new ImageData(B.paint(tick), B.width, B.height), 0, 0); frames.set(k, c); }
        return frames.get(k);
      } });
    }
    return cache.get(n);
  };
}
