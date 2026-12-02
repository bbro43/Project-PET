// Cyberworld mode (owner, 2 Dec 2026), step 1: BN6 Central Area 1 from the ROM, MegaMan's overworld sprite walking it
// with the D-pad (B held to run, as in the game). Random encounters, mystery data, boss Navis, the other areas and the
// BN4 / BN5 maps come in the next steps.
import { OW_MOVE } from '../rom/overworld.mjs';
import ENC from '../../data/bn6-encounters.mjs';
import { PLAYABLE_FAMILIES } from '../battle/viruses.mjs';
import { inNet, resolveDest, gateways, encounterPool, pickEncounter, areaName } from './net.mjs';

const DIRS = { 'up': 0, 'up,right': 1, 'right': 2, 'down,right': 3, 'down': 4, 'down,left': 5, 'left': 6, 'up,left': 7 };
export function directionOf(held) {
  const v = held.has('up') && !held.has('down') ? 'up' : held.has('down') && !held.has('up') ? 'down' : '';
  const h = held.has('right') && !held.has('left') ? 'right' : held.has('left') && !held.has('right') ? 'left' : '';
  return DIRS[[v, h].filter(Boolean).join(',')] ?? null;
}

export function createWorld(ow, where = { group: 0x90, map: 0, x: 0, y: 0, dir: 4 }) {
  const net = ow.nets?.[where.game || 'bn6'] || ow, map = net.map(where.group, where.map);
  return { map, net, game: where.game || 'bn6', group: where.group, mapNo: where.map, x: where.x, y: where.y, z: where.z ?? map.floorAt?.(where.x, where.y, 0) ?? 0, dir: where.dir, moving: false, run: false, t: 0, anim: where.dir, flip: OW_MOVE.walk[where.dir][1], frame: 0, frameT: 0, frameTicks: 4, count: 0, checked: 0, hp: where.hp ?? null };
}

// One game frame. Moves along the direction's step if the destination is walkable; against a wall, tries each axis alone
// so MegaMan slides along it (app choice; the game's own wall tests are per line).
export function stepWorld(w, held) {
  w.t++;
  if (stepBelt(w)) return; // on a moving walkway: carried, input locked
  const d = directionOf(held);
  w.run = held.has('b'); w.moving = false;
  if (d !== null) {
    w.dir = d;
    const [, , dx, dy] = OW_MOVE[w.run ? 'run' : 'walk'][d];
    const to = (x, y) => mysteryAt(w, x, y) ? null : w.map.stepTo ? w.map.stepTo(w.x, w.y, x, y, w.z || 0) : (w.map.walkable(x, y) ? 0 : null);
    let z;
    if ((z = to(w.x + dx, w.y + dy)) !== null) { w.x += dx; w.y += dy; w.z = z; w.moving = true; }
    else { // against a wall: slide along one axis. When both are open, take the one that climbs or descends (onto stairs),
      // otherwise alternate frame by frame so a screen direction still goes that way along an edge (app choice).
      const zx = dx ? to(w.x + dx, w.y) : null, zy = dy ? to(w.x, w.y + dy) : null, cz = w.z || 0;
      let pick = zx !== null && zy !== null ? (zx !== cz && zy === cz ? 'x' : zy !== cz && zx === cz ? 'y' : (w.t & 1 ? 'x' : 'y')) : zx !== null ? 'x' : zy !== null ? 'y' : null;
      if (pick === 'x') { w.x += dx; w.z = zx; w.moving = true; } else if (pick === 'y') { w.y += dy; w.z = zy; w.moving = true; }
    }
  }
  if (w.moving && w.map.triggerAt) { // a warp trigger entered (not one MegaMan arrived on)
    const tr = w.map.triggerAt(w.x, w.y, w.z || 0) || appLinkAt(w);
    if (tr && tr !== w.trig) w.warp = tr;
    w.trig = tr;
    if (w.warp) return;
  }
  if (w.moving && w.enc) { // sub_80AA4C0
    w.count++;
    if (w.count - w.checked >= 0x40) {
      w.checked = w.count;
      const cls = w.enc.cls(w.group, w.mapNo), pool = w.pool || [mapEncounters(w.group, w.mapNo)].filter(L => L.length); // the map's own game's rates
      if (cls !== 7 && pool.length && (rng() & 0x1F) < w.enc.rate(w.count, cls)) { w.count = w.checked = 0; w.battle = pickEncounter(pool, () => rng() / 0x100000000); }
    }
  }
  const [anim, flip] = w.moving ? OW_MOVE[w.run ? 'run' : 'walk'][w.dir] : [w.dir, OW_MOVE.walk[w.dir][1]];
  if (anim !== w.anim) { w.anim = anim; w.flip = flip; w.frame = 0; w.frameT = 0; }
  else if (++w.frameT >= w.frameTicks) { w.frame++; w.frameT = 0; }
}

// Text in the game's own chatbox font when a BN6 ROM's menus are decoded (bank.menus.status.text), so it sits the same on
// every phone; the browser's font otherwise.
export function worldText(g, bank, str, x, y, color = '#fff') {
  const T = bank?.menus?.status?.text;
  if (T) { const c = T('bold', str); g.drawImage(c, x, y); return c.width; }
  g.fillStyle = color; g.font = '8px monospace'; g.textBaseline = 'top'; g.fillText(str, x, y); return g.measureText(str).width;
}
export function drawWorld(g, w, ow, bank, maxHp) {
  const [sx, sy] = w.map.screen(w.x, w.y, w.z || 0);
  const cx = Math.round(Math.max(120, Math.min(w.map.width - 120, sx))), cy = Math.round(Math.max(80, Math.min(w.map.height - 80, sy)));
  const bd = (w.net || ow).backdrop?.(w.group, w.mapNo);
  if (bd) { // the area's backdrop (BG3): fixed to the screen, scrolled by its callback, tiled
    const img = bd.canvas(w.t), [hx, vy] = bd.scroll(w.t), ox = ((hx % bd.width) + bd.width) % bd.width, oy = ((vy % bd.height) + bd.height) % bd.height;
    for (let y = -oy; y < 160; y += bd.height) for (let x = -ox; x < 240; x += bd.width) g.drawImage(img, x, y);
  } else { g.fillStyle = '#04122a'; g.fillRect(0, 0, 240, 160); }
  g.drawImage(w.map.canvas, cx - 120, cy - 80, 240, 160, 0, 0, 240, 160);
  for (const A of w.map.palAnims || []) { const c = A.canvas(w.t), ox = A.x - (cx - 120), oy = A.y - (cy - 80); if (ox < 240 && oy < 160 && ox + c.width > 0 && oy + c.height > 0) g.drawImage(c, ox, oy); } // glowing pads and lights
  const frames = ow.megaman(w.anim), f = frames[w.frame % frames.length]; if (!f) return;
  w.frameTicks = f.ticks || 4;
  const px = Math.round(sx - cx + 120), py = Math.round(sy - cy + 80);
  const things = (w.md || []).filter(m => !m.taken).map(m => { const [mx, my] = w.map.screen(m.x, m.y, m.z); return { y: my, draw: () => {
    const fr = ow.mysterySprite?.(m.type); if (!fr?.length) return;
    let t = w.t % fr.reduce((a, q) => a + (q.ticks || 1), 0), k = 0; while (t >= (fr[k].ticks || 1)) t -= fr[k++].ticks || 1;
    g.drawImage(fr[k].canvas, Math.round(mx - cx + 120) - fr[k].originX, Math.round(my - cy + 80) - fr[k].originY);
  } }; });
  things.push({ y: sy, draw: () => {
    if (w.flip) { g.save(); g.translate(px, py); g.scale(-1, 1); g.drawImage(f.canvas, -f.originX, -f.originY); g.restore(); }
    else g.drawImage(f.canvas, px - f.originX, py - f.originY);
  } });
  drawWarpPads(g, w, cx, cy); drawAppLinks(g, w, cx, cy);
  things.sort((a, b) => a.y - b.y).forEach(o => o.draw()); // farther (higher on screen) first
  if (w.msg) { // the message after taking mystery data (app-drawn box)
    g.fillStyle = 'rgba(8,16,40,0.9)'; g.fillRect(16, 118, 208, 30); g.strokeStyle = '#7fd8ff'; g.strokeRect(16.5, 118.5, 207, 29);
    w.msg.split('\n').forEach((l, i) => worldText(g, w.bank, l, 22, 121 + 12 * i));
  }
  if (bank?.custom?.hpBox && maxHp) { // the battle HP box at the top left (app choice; the game's overworld shows HP in the PET)
    g.drawImage(bank.custom.hpBox(), 0, 0);
    const hp = String(Math.max(0, w.hp ?? maxHp));
    for (let k = 0; k < hp.length; k++) g.drawImage((bank.custom.hpDigit || bank.custom.digit)(+hp[k], 0), 41 - 8 * (hp.length - k), 0);
  }
}

const rng = () => (Math.random() * 0x100000000) >>> 0;
// A map's own virus encounters (data/bn6-encounters.mjs maps): the condition-0 ones made of families the app has. The game
// picks among a map's list by its own rules (sub_80AA5F4: weights and conditions); the app picks evenly (approximation).
const byMap = new Map();
export function mapEncounters(group, map) {
  const k = `${group.toString(16).toUpperCase()}-${map}`;
  if (!byMap.has(k)) byMap.set(k, (ENC.maps[k] || []).map(i => ENC.encounters[i]).filter(E => E.stage !== 7 && E.enemies.every(([f]) => PLAYABLE_FAMILIES.includes(f))));
  return byMap.get(k);
}

// ---------- the START PET menu (BN6's own frame and buttons, src/rom/petmenu.mjs) ----------
// The app wires ChipFolder, Library, MegaMan (Status / NaviCust) and Save. SubChip, E-Mail, KeyItem and Comm have nothing
// behind them in the app yet, so they show in the game's disabled colour and can't be picked (app choice).
export const PET_ACTIONS = ['folder', null, 'library', 'megaman', null, null, null, 'save'];
export const PET_SUB = ['Status', 'NaviCust'];
export function createPetMenu(cursor = 0) { return { cursor, sub: null, msg: null, msgT: 0 }; }
// Returns the action picked ('folder', 'library', 'status', 'navicust', 'save', 'close') or null.
export function petInput(m, k) {
  if (m.msg) { if (k === 'a' || k === 'b' || k === 'start') m.msg = null; return null; }
  if (m.sub !== null) {
    if (k === 'up' || k === 'down') m.sub = (m.sub + 1) % PET_SUB.length;
    else if (k === 'b') m.sub = null;
    else if (k === 'a') { const s = m.sub; m.sub = null; return s ? 'navicust' : 'status'; }
    return null;
  }
  if (k === 'up') m.cursor = (m.cursor + 7) % 8;
  else if (k === 'down') m.cursor = (m.cursor + 1) % 8;
  else if (k === 'b' || k === 'start') return 'close';
  else if (k === 'a') {
    const act = PET_ACTIONS[m.cursor];
    if (act === 'megaman') { m.sub = 0; return null; }
    return act;
  }
  return null;
}
export function petTap(m, x, y) { // a tap on a button moves the cursor there; a second tap picks it
  for (let k = 0; k < 8; k++) { const by = (3 + 2 * k) * 8; if (x >= 32 && x < 104 && y >= by && y < by + 16) { if (m.cursor === k) return 'a'; m.cursor = k; return null; } }
  return null;
}
// Opening the menu dims the cyberworld behind it the way the game does (LoadGFXAnim byte_811EA68 / byte_811EAB8, palette
// transform 4 = sub_3005F56): every colour channel of the overworld's palettes minus 2, 4, … 16 (of 31), one step a
// frame; closing runs it back (byte_811EB04). The PET frame and buttons are not dimmed.
export const PET_DIM = { max: 16, step: 2 };
export function petDim(g, sub) {
  if (sub <= 0) return;
  const img = g.getImageData(0, 0, 240, 160), d = img.data;
  for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = Math.max(0, Math.round(d[i + c] * 31 / 255) - sub) * 255 / 31;
  g.putImageData(img, 0, 0);
}
// One frame of the open / close fade; returns true once a closing menu has faded out.
export function petFade(m) {
  if (m.closing) { m.dim = Math.max(0, (m.dim ?? PET_DIM.max) - PET_DIM.step); return m.dim === 0; }
  m.dim = Math.min(PET_DIM.max, (m.dim ?? 0) + PET_DIM.step); return false;
}
export function drawPetMenu(g, m, ow, w, maxHp, bank) {
  const pet = ow.pet;
  drawWorld(g, w, ow, null, null); petDim(g, m.dim ?? 0); // the cyberworld shows through, dimmed
  if (m.closing) return;
  g.drawImage(pet.frame, 0, 0);
  for (let k = 0; k < 8; k++) g.drawImage(pet.button(k, k === m.cursor ? 'cursor' : PET_ACTIONS[k] ? 'normal' : 'disabled'), 32, (3 + 2 * k) * 8);
  const box = (x, y, wd, h) => { g.fillStyle = 'rgba(8,16,40,0.85)'; g.fillRect(x, y, wd, h); g.strokeStyle = '#f8d030'; g.strokeRect(x + 0.5, y + 0.5, wd - 1, h - 1); };
  box(124, 32, 104, 30); // HP panel (app-drawn; the game's is a sprite with the map name)
  worldText(g, bank, `HP ${Math.max(0, w.hp ?? maxHp)}/${maxHp}`, 130, 35);
  worldText(g, bank, w.area || `AREA ${w.group.toString(16).toUpperCase()}-${w.mapNo}`, 130, 47);
  if (m.sub !== null) {
    const y0 = 3 * 8 + 3 * 16; box(108, y0, 86, 32);
    PET_SUB.forEach((s2, i) => worldText(g, bank, s2, 120, y0 + 4 + 12 * i));
    const cy = y0 + 9 + 12 * m.sub; g.fillStyle = '#f8d030'; g.beginPath(); g.moveTo(112, cy - 4); g.lineTo(117, cy); g.lineTo(112, cy + 4); g.closePath(); g.fill(); // the cursor (app-drawn)
  }
  if (m.msg) { box(16, 118, 208, 22); worldText(g, bank, m.msg, 22, 122); }
}

// Saving to the phone (owner): where MegaMan stands and his HP.
const SAVE_KEY = 'pet.cyberworld';
export function saveWorld(w, store = globalThis.localStorage) {
  store?.setItem(SAVE_KEY, JSON.stringify({ game: w.game || 'bn6', group: w.group, map: w.mapNo, x: w.x, y: w.y, dir: w.dir, hp: w.hp, z: w.z || 0, taken: [...(w.taken || [])], at: Date.now() }));
}
export function loadWorld(store = globalThis.localStorage) {
  try { const s = JSON.parse(store?.getItem(SAVE_KEY) || 'null'); return s && Number.isFinite(s.x) && Number.isFinite(s.y) ? s : null; } catch { return null; }
}

// ---------- mystery data (owner: it restores HP) ----------
// Where they stand comes from the game (src/rom/overworld.mjs mapMysteryData). What they give is the app's: green a quarter
// of max HP, blue half, purple all of it, rounded up to 10 (owner: "green small, blue more"; amounts app-made). Blue and
// purple stay taken (saved with the game); green ones come back on the next jack-in, at one of their spots picked at random.
export const MD_HEAL = { green: 0.25, blue: 0.5, purple: 1 };
export const MD_REACH = 16, MD_BODY = 8; // app values: how close MegaMan must be to take one; how close he can walk to one
export function placeMystery(list, taken = new Set(), rnd = Math.random) {
  return list.map(m => { const [x, y, z] = m.places[Math.floor(rnd() * m.places.length)] || [0, 0, 0]; return { type: m.type, flag: m.flag, x, y, z, taken: m.type !== 'green' && taken.has(m.flag) }; });
}
export function mysteryAt(w, x, y) { return (w.md || []).some(m => !m.taken && Math.hypot(m.x - x, m.y - y) < MD_BODY); }
// A pressed: the nearest untaken mystery data within reach is taken; returns the HP it gave (null if none in reach).
export function takeMystery(w, maxHp) {
  let best = null, bd = MD_REACH;
  for (const m of w.md || []) { if (m.taken) continue; const d = Math.hypot(m.x - w.x, m.y - w.y); if (d <= bd) { best = m; bd = d; } }
  if (!best) return null;
  best.taken = true; if (best.type !== 'green') (w.taken ||= new Set()).add(best.flag);
  const before = w.hp ?? maxHp, gain = Math.min(maxHp - before, Math.ceil(maxHp * MD_HEAL[best.type] / 10) * 10);
  w.hp = before + gain;
  w.msg = `MegaMan accessed the ${best.type === 'green' ? 'green' : best.type === 'blue' ? 'blue' : 'purple'}\nmystery data. ${gain > 0 ? `Recovered ${gain} HP!` : 'HP is already full.'}`;
  return gain;
}

// ---------- links and warps (the game's own, src/rom/overworld.mjs mapWarps) ----------
// Which maps are played and where links lead: src/ui/net.mjs (the merged BN4 + BN5 + BN6 net). Warps to anywhere else
// (jack-out, the real world, story-only maps) do nothing.
export const NET_GROUPS = [0x88, 0x8C, 0x8D, 0x90, 0x91, 0x92, 0x93, 0x94, 0x95, 0x96]; // BN6's (tests)
export const WARP_FADE = 12; // frames to black and back (app value)
export function warpDest(w, ow, idx) {
  const net = w.net || ow;
  const d = typeof idx === 'string' ? (w.links || [])[+idx.slice(4)]?.to : net.warps(w.group, w.mapNo)[idx - 1];
  if (!d) return null;
  if (!ow.nets) return NET_GROUPS.includes(d.group) && ow.map(d.group, d.map) ? d : null;
  const from = { game: d.game && typeof idx === 'string' ? d.game : w.game || 'bn6', group: w.group, map: w.mapNo };
  return resolveDest(ow, d.game ? { ...from, game: d.game } : from, { group: d.group, map: d.map, x: d.x, y: d.y, z: d.z, dir: d.dir });
}
// MegaMan arrives at a warp's destination: the new map, his place, height and facing; its mystery data placed.
export function arrive(w, ow, d) {
  const game = d.game || w.game || 'bn6', net = ow.nets?.[game] || ow, map = net.map(d.group, d.map);
  Object.assign(w, { map, net, game, group: d.group, mapNo: d.map, x: d.x, y: d.y, dir: d.dir & 7, anim: d.dir & 7, frame: 0, frameT: 0, moving: false, warp: 0, belt: null });
  w.z = map.floorAt?.(d.x, d.y, d.z ?? 0) ?? d.z ?? 0;
  w.links = [...(net.appLinks?.(d.group, d.map) || []), ...(ow.nets ? gateways(ow, game, d.group, d.map) : [])];
  w.pads = warpPads(map, net.warps(d.group, d.map), game);
  w.trig = map.triggerAt?.(w.x, w.y, w.z) || appLinkAt(w); // arriving on a warp does not set it off
  w.md = placeMystery(net.mystery?.(d.group, d.map) || [], w.taken || new Set());
  w.enc = net.encounters || w.enc; w.pool = ow.nets ? encounterPool(game, d.group, d.map) : null; w.beltTable = net.belts || null;
  w.area = ow.nets ? areaName(game, d.group, d.map) : null;
  w.count = w.checked = 0;
}

// App-made link pads (data/registry.json appLinks): where the game joins two parts of a map with something the app does not
// draw yet. Standing on the pad's cell is a warp named 'app:<n>'; the pad is drawn as a marked ring (app-drawn).
export function appLinkAt(w) {
  // the whole drawn diamond counts (±8 map units around its centre, plus a little), so walking across it at any angle takes it
  const i = (w.links || []).findIndex(L => Math.abs(w.x - L.x) <= 10 && Math.abs(w.y - L.y) <= 10 && Math.abs((w.z || 0) - L.z) <= 8);
  return i < 0 ? 0 : 'app:' + i;
}
export function drawAppLinks(g, w, cx, cy) {
  for (const L of w.links || []) {
    const [x, y] = w.map.screen(L.x, L.y, L.z), px = Math.round(x - cx + 120), py = Math.round(y - cy + 80), a = 0.65 + 0.3 * Math.sin(w.t / 6);
    if (px < -40 || px > 280 || py < -30 || py > 190) continue;
    // a gateway to another game's net: a cyan double diamond (app-drawn), its destination's name above it
    g.fillStyle = `rgba(64,224,255,${0.15 + 0.1 * Math.sin(w.t / 6)})`; g.strokeStyle = `rgba(64,224,255,${a})`; g.lineWidth = 2;
    g.beginPath(); g.moveTo(px - 16, py); g.lineTo(px, py - 8); g.lineTo(px + 16, py); g.lineTo(px, py + 8); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = `rgba(255,255,255,${a * 0.7})`; g.lineWidth = 1; g.beginPath(); g.moveTo(px - 9, py); g.lineTo(px, py - 4.5); g.lineTo(px + 9, py); g.lineTo(px, py + 4.5); g.closePath(); g.stroke();
    if (L.label && w.bank) { const T = w.bank.menus?.status?.text; if (T) { const c = T('bold', L.label); g.globalAlpha = 0.9; g.drawImage(c, px - (c.width >> 1), py - 26); g.globalAlpha = 1; } }
  }
}

// ---------- moving walkways (belts; the game's player code at 0x809D8F4) ----------
// A belt is a start row (trigger 0x48–0x4B) and an end row (0x4C–0x4F) with nothing between. Stepping onto the start row
// carries MegaMan the belt's way (table entry ((v − 0x48) & 3) + 4: facing, 4 units a frame), input locked and walls and
// floor ignored (sub_809D964), until he has reached the end row and is off it again (sub_809D9A0); the belt's sound every
// 6 frames. Stepping onto an end row alone only carries him across it. Returns true while carried.
export function stepBelt(w) {
  const B = w.beltTable, at = w.map.beltAt; if (!B || !at) return false;
  const v = at(w.x, w.y, w.z || 0);
  if (!w.belt) { if (!v) return false; w.belt = { t: 0, dir: ((v - 0x48) & 3) + 4, end: v >= 0x4C }; }
  const b = w.belt;
  if (v >= 0x4C) b.end = true;
  else if (b.end && !v) { w.belt = null; return false; } // past the end row: walking again
  const [face, vx, vy] = B[b.dir];
  b.t++; if (b.t % 6 === 1) w.sound = 0x98;
  w.x += vx; w.y += vy; w.dir = face & 7;
  const f = w.map.floorAt?.(w.x, w.y, w.z || 0); if (f !== null && f !== undefined) w.z = f;
  w.moving = false; const anim = face & 7; if (anim !== w.anim) { w.anim = anim; w.frame = 0; w.frameT = 0; } // standing pose while carried
  if (b.t > 600) w.belt = null; // safety: never carried forever (app)
  return true;
}

// ---------- warp pad markers (owner: gateways must be identifiable) ----------
// The game draws its warp pads as plain light squares. The app outlines each warp pad (warp types 8, to a homepage or
// computer, and 0xC, a teleporter inside the map) with a pulsing gold diamond around its trigger cells (app-drawn).
export function warpPads(map, warps, game = 'bn6') {
  const by = new Map();
  for (const [k, L] of map.triggers || []) for (const t of L) {
    if (t.b < 1 || t.b > 15) continue; const d = warps[t.b - 1]; if (!d || (d.type !== 8 && d.type !== 0xC) || !inNet(game, d.group, d.map)) continue;
    const cx = k % 0xFE - 0x7F, cy = Math.floor(k / 0xFE) - 0x7F, id = t.b + ':' + t.z;
    const b = by.get(id) || { x0: cx, x1: cx, y0: cy, y1: cy, z: t.z }; b.x0 = Math.min(b.x0, cx); b.x1 = Math.max(b.x1, cx); b.y0 = Math.min(b.y0, cy); b.y1 = Math.max(b.y1, cy); by.set(id, b);
  }
  return [...by.values()];
}
export function drawWarpPads(g, w, cx, cy) {
  const a = 0.7 + 0.3 * Math.sin(w.t / 7); // never fades out
  for (const P of w.pads || []) {
    const pts = [[P.x0, P.y0], [P.x1 + 1, P.y0], [P.x1 + 1, P.y1 + 1], [P.x0, P.y1 + 1]].map(([x, y]) => { const [X, Y] = w.map.screen(x * 8, y * 8, P.z); return [X - cx + 120, Y - cy + 80]; });
    if (pts.every(([x, y]) => x < -20 || x > 260 || y < -20 || y > 180)) continue;
    g.fillStyle = `rgba(255,214,64,${0.12 + 0.1 * Math.sin(w.t / 7)})`; g.strokeStyle = `rgba(255,214,64,${a})`; g.lineWidth = 2; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = `rgba(255,255,255,${a * 0.6})`; g.lineWidth = 1; g.beginPath(); pts.forEach(([x, y], i) => { const [mx, my] = [(pts[0][0] + pts[2][0]) / 2, (pts[0][1] + pts[2][1]) / 2]; const X = mx + (x - mx) * 0.6, Y = my + (y - my) * 0.6; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); g.stroke();
  }
}
