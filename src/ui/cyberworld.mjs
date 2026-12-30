// Cyberworld mode (owner, 2 Dec 2026), step 1: BN6 Central Area 1 from the ROM, MegaMan's overworld sprite walking it
// with the D-pad (B held to run, as in the game). Random encounters, mystery data, boss Navis, the other areas and the
// BN4 / BN5 maps come in the next steps.
import { drawFx } from '../story/fx.mjs';
import { drawLift, depthOf } from '../story/elevators.mjs';
import { layoutPages } from '../story/layout.mjs';
import { karmaBand, KARMA_START } from '../battle/karma.mjs';
import { OW_MOVE } from '../rom/overworld.mjs';
import { NN_OW_SPRITE, nnOWAnim, portrait, isVisor } from './nncolors.mjs';
import { nnNpcFrames } from './nnsheet.mjs';
import ENC from '../../data/bn6-encounters.mjs';
import { PLAYABLE_FAMILIES } from '../battle/viruses.mjs';
import { homeLinks, compLinks, homeBlocks, homeAt, homeSign, homeName, HOMES, signLine, signDist, BLOCK_BODY, drawBlock, SIGN_SPRITE, cubeFrames, frameAt } from './homes.mjs';
import { inNet, resolveDest, gateways, homeLinkMarks, encounterPool, pickEncounter, areaName, replacedBy, freeSpot, freeSpots } from './net.mjs';
import NPCS from '../../data/cyberworld-npcs.mjs';
import { SUBCHIPS, SUBMEM, SUB, SUB_RULES } from '../rom/subchips.mjs';
import { SUBCHIP_SCREEN } from '../rom/subchipscreen.mjs';
import NAVIS, { GHOST_CHANCE } from '../../data/cyberworld-navis.mjs';
import { gaitFrames } from './gait.mjs';
import { naviVariants, createNavi } from '../battle/navis.mjs';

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

// One game frame. MegaMan takes the direction's step and the map's walls (the game's own collision code, map.move) push him
// back onto their lines, so he slides along walls and round corners as in the game. Without map.move (no collision
// routine for the ROM): the cell model, trying each axis alone against a wall (app choice).
export function stepWorld(w, held) {
  w.t++;
  stepNpcs(w);
  if (stepBelt(w)) return; // on a moving walkway: carried, input locked
  let d = directionOf(held);
  if (d !== null && w.tilt) d = (d + 1) & 7; // Settings → Net D-pad "Along the grid": each button turns 45° clockwise (owner, 5 Dec 2026)
  w.run = held.has('b'); w.moving = false;
  if (d !== null) {
    w.dir = d;
    const [, , dx, dy] = OW_MOVE[w.run ? 'run' : 'walk'][d];
    // The game's walls (src/rom/collision.mjs): the step is taken, then the walls push MegaMan back onto their lines, so he
    // slides along them. Mystery data and NPCs stop him where they stand (app check).
    const mv = w.map.move?.(w.x, w.y, w.z || 0, w.x + dx, w.y + dy);
    if (w.map.move) {
      if (mv && !blockedStep(w, mv.x, mv.y) && (mv.x !== w.x || mv.y !== w.y)) { w.x = mv.x; w.y = mv.y; w.z = mv.z; w.moving = true; }
    } else {
    const to = (x, y) => blockedStep(w, x, y) ? null : w.map.stepTo ? w.map.stepTo(w.x, w.y, x, y, w.z || 0) : (w.map.walkable(x, y) ? 0 : null);
    let z;
    if ((z = to(w.x + dx, w.y + dy)) !== null) { w.x += dx; w.y += dy; w.z = z; w.moving = true; }
    else { // against a wall: slide along one axis. When both are open, take the one that climbs or descends (onto stairs),
      // otherwise alternate frame by frame so a screen direction still goes that way along an edge (app choice).
      const zx = dx ? to(w.x + dx, w.y) : null, zy = dy ? to(w.x, w.y + dy) : null, cz = w.z || 0;
      let pick = zx !== null && zy !== null ? (zx !== cz && zy === cz ? 'x' : zy !== cz && zx === cz ? 'y' : (w.t & 1 ? 'x' : 'y')) : zx !== null ? 'x' : zy !== null ? 'y' : null;
      if (pick === 'x') { w.x += dx; w.z = zx; w.moving = true; } else if (pick === 'y') { w.y += dy; w.z = zy; w.moving = true; }
    }
    }
  }
  if (w.moving && w.map.triggerAt) { // a warp trigger entered (not one MegaMan arrived on)
    const tr = appLinkAt(w) || w.map.triggerAt(w.x, w.y, w.z || 0); // a gateway on a dead jack pad comes first
    if (tr && tr !== w.trig) w.warp = tr;
    w.trig = tr;
    if (w.warp) return;
  }
  const S = w.sub; if (S) { if (S.sneak > 0) S.sneak--; if (S.loc > 0 && !--S.loc) S.locBattle = null; } // SubChip timers (S2001c04 +0x24 / +0x28)
  if (w.moving && w.enc && !w.home) { // sub_80AA4C0 (none in a bought homepage)
    w.count++;
    if (w.count - w.checked >= 0x40) {
      w.checked = w.count;
      const cls = w.enc.cls(w.group, w.mapNo), pool = w.pool || [mapEncounters(w.group, w.mapNo)].filter(L => L.length); // the map's own game's rates
      if (cls !== 7 && pool.length && (rng() & 0x1F) < w.enc.rate(w.count, cls)) {
        let E = S?.loc > 0 && S.locBattle && rng() & 1 ? S.locBattle : null; // LocEnemy: 1 in 2, the last battle again
        if (!E && w.ghosts?.length && rng() % GHOST_CHANCE === 0) { const n = w.ghosts[rng() % w.ghosts.length]; E = { navi: n, variant: spIndex(n), ghost: true }; } // a beaten Navi's SP ghost (owner)
        if (!E) {
          E = pickEncounter(pool, () => rng() / 0x100000000);
          // SneakRun: a battle whose level is below (max HP + 4) / 5 doesn't happen (the steps start over)
          if (E && S?.sneak > 0 && E.level != null && Math.floor(((w.maxHp || 0) + 4) / 5) > E.level) E = null;
        }
        w.count = w.checked = 0;
        if (E) { w.battle = E; if (S) S.last = E; }
      }
    }
  }
  if (w.moving) { w.animHold = false; w.pose = null; } // a story pose (sleeping, sitting) holds until the player walks
  const [anim, flip] = w.animHold ? [w.anim, w.flip] : w.moving ? OW_MOVE[w.run ? 'run' : 'walk'][w.dir] : [w.dir, OW_MOVE.walk[w.dir][1]];
  if (anim !== w.anim) { w.anim = anim; w.flip = flip; w.frame = 0; w.frameT = 0; }
  else if (++w.frameT >= w.frameTicks) { w.frame++; w.frameT = 0; }
}

// A message box (app-drawn) with the current page of a message from the ROM, and the Yes / No of a question.
// A message in the game's ordinary chatbox (BN6's, src/rom/shopscreen.mjs) with a mugshot on its left when there is one;
// the app-drawn box when the chatbox isn't decoded.
export function drawChat(g, bank, ow, M, face) {
  const CB = ow?.shopScreen?.chatbox; if (!CB) { drawMsg(g, bank, M); return; }
  g.drawImage(CB, 0, 96); const f = face?.[0], tx = f ? 52 : 16;
  if (f) g.drawImage(f.canvas, 26 - f.originX, 130 - f.originY);
  const lines = M.pages[M.i] || [], ask = M.ask && M.i === M.pages.length - 1;
  const T = bank?.menus?.status?.text; // F21: native glyphs and spacing, as laid out before showing (src/story/layout.mjs); nothing squeezed
  lines.slice(0, ask ? 2 : 3).forEach((l, i) => { if (T) g.drawImage(T('chat', l), tx, 108 + 16 * i); else worldText(g, bank, l, tx, 108 + 16 * i, '#000', 'chat'); });
  if (!ask && !M.choice) nextArrow(g, 222, 146);
  if (ask) { const ay = 108 + 16 * Math.min(lines.length, 2), [l0, l1] = M.ask.labels || ['Yes', 'No'], x0 = tx + 12, x1 = tx + 68;
    [[l0, x0], [l1, x1]].forEach(([l, x]) => { if (T) g.drawImage(T('chat', l), x, ay); else worldText(g, bank, l, x, ay, '#000', 'chat'); });
    selCursor(g, bank, (M.sel ? x1 : x0) - 14, ay - 2); } // F33: BN6's own option cursor beside the chosen answer (chatbox_ED_select_8040944)
}
// F33: the games' selection cursor (bank.menus.status.selCursor, decoded from the ROM: byte_86A48C0 / palette dword_86A5500), its three
// frames 6 game frames each as in chatbox_ED_select_8040944; the tip of the arrow sits about 8 px right of x. Without the ROM, a plain arrow.
export function selCursor(g, bank, x, y) {
  const F = bank?.menus?.status?.selCursor;
  if (F?.length) { g.drawImage(F[Math.floor((globalThis.performance?.now?.() ?? 0) / 100) % F.length], Math.round(x), Math.round(y)); return; }
  g.fillStyle = '#38d048'; g.beginPath(); g.moveTo(x + 3, y + 2); g.lineTo(x + 9, y + 8); g.lineTo(x + 3, y + 14); g.closePath(); g.fill();
}
// A list (app-drawn, in the game's fonts): five rows at a time, the cursor's row highlighted.
export function drawChoice(g, bank, C) {
  const rows = 5, top = Math.max(0, Math.min(C.sel - 2, C.items.length - rows)), x = 24, y = 20, w = 192, h = 20 + 14 * Math.min(rows, C.items.length) + 4;
  g.fillStyle = 'rgba(8,16,48,0.92)'; g.fillRect(x, y, w, h); g.strokeStyle = '#7fd8ff'; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  g.fillStyle = '#1c3c88'; g.fillRect(x + 1, y + 1, w - 2, 15); fitText(g, bank, C.title, x + 6, y + 3, w - 12);
  C.items.slice(top, top + rows).forEach((it, i) => { const r = top + i, ry = y + 20 + 14 * i; if (r === C.sel) selCursor(g, bank, x + 1, ry - 3); fitText(g, bank, it.label, x + 17, ry, w - 35); }); // F33: the ROM cursor, not a tint
  if (top > 0) worldText(g, bank, '▲', x + w - 14, y + 18); if (top + rows < C.items.length) worldText(g, bank, '▼', x + w - 14, y + h - 14);
}
// The page-ready arrow (F21): the games' flashing green down-arrow at the box's lower right. App-drawn — no ROM copy of the
// indicator has been located yet (the chatbox tiles in src/rom/shopscreen.mjs don't include it).
export function nextArrow(g, x, y) {
  if ((Math.floor((globalThis.performance?.now?.() ?? 0) / 330) & 1)) return; // flashing: on 0.33 s, off 0.33 s
  g.fillStyle = '#106018'; g.beginPath(); g.moveTo(x - 5, y - 1); g.lineTo(x + 6, y - 1); g.lineTo(x + 0.5, y + 7); g.closePath(); g.fill();
  g.fillStyle = '#38d048'; g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + 5, y); g.lineTo(x + 0.5, y + 5); g.closePath(); g.fill();
  g.fillStyle = '#a8f8a0'; g.fillRect(x - 2, y + 1, 3, 1);
}
export function drawMsg(g, bank, M) {
  const lines = typeof M === 'string' ? M.split('\n') : M.pages[M.i] || [], ask = M.ask && M.i === M.pages.length - 1;
  const h = 8 + 12 * Math.max(1, lines.length + (ask ? 1 : 0)), y = 156 - h;
  g.fillStyle = 'rgba(8,16,40,0.9)'; g.fillRect(16, y, 208, h); g.strokeStyle = '#7fd8ff'; g.strokeRect(16.5, y + 0.5, 207, h - 1);
  lines.forEach((l, i) => worldText(g, bank, l, 24, y + 4 + 12 * i));
  if (!ask) nextArrow(g, 216, y + h - 9);
  if (ask) {
    const ay = y + 4 + 12 * lines.length; worldText(g, bank, 'Yes', 40, ay); worldText(g, bank, 'No', 96, ay);
    const cx = M.sel ? 88 : 32; g.fillStyle = '#f8d030'; g.beginPath(); g.moveTo(cx, ay + 1); g.lineTo(cx + 5, ay + 5); g.lineTo(cx, ay + 9); g.closePath(); g.fill();
  }
}
// Text in the game's own chatbox font when a BN6 ROM's menus are decoded (bank.menus.status.text), so it sits the same on
// every phone; the browser's font otherwise.
export function worldText(g, bank, str, x, y, color = '#fff', font = 'bold') {
  const T = bank?.menus?.status?.text;
  if (T) { const c = T(font, str); g.drawImage(c, x, y); return c.width; }
  g.fillStyle = color; g.font = '8px monospace'; g.textBaseline = 'top'; g.fillText(str, x, y); return g.measureText(str).width;
}
// Text that must stay inside a box `maxW` wide: the font asked for, else the thin font, else cut short (app rule; the
// game's own text is laid out to fit, app-made lines and long area names aren't).
export function fitText(g, bank, str, x, y, maxW, color = '#fff', font = 'bold') {
  str = String(str).replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim(); // the game's fonts have no brackets
  const T = bank?.menus?.status?.text;
  if (!T) { g.font = '8px monospace'; let t = str; while (t.length > 1 && g.measureText(t).width > maxW) t = t.slice(0, -1); return worldText(g, bank, t, x, y, color, font); }
  let c = T(font, str); if (c.width <= maxW) { g.drawImage(c, x, y); return c.width; }
  if (font !== 'thin' && font !== 'chat') { const t = T('thin', str); if (t.width <= maxW) { g.drawImage(t, x, y + Math.max(0, c.height - t.height)); return t.width; } font = 'thin'; }
  { // a little too wide (a 28-character story line beside a portrait): tighter spacing, never a scaled bitmap — first the
    // gaps between words, then one pixel less between letters; every glyph stays its native size at a whole-pixel
    // position (F6: the old 78% squeeze was drawn scaled and came out blurred)
    const words = str.split(' '), W = words.map(q => T(font, q)), sp = Math.max(1, T(font, 'a a').width - 2 * T(font, 'a').width), gaps = words.length - 1;
    const tight = W.reduce((n, c) => n + c.width, 0);
    for (let gap = sp - 1; gap >= 2 && gaps; gap--) if (tight + gap * gaps <= maxW) { let cx = Math.round(x); for (const c of W) { g.drawImage(c, cx, Math.round(y)); cx += c.width + gap; } return cx - x - gap; }
    const chars = [...str].map(ch => ch === ' ' ? null : T(font, ch)), n = chars.length, adv = c => (c ? c.width : 2);
    const w1 = chars.reduce((k, c) => k + adv(c) - 1, 0);
    if (w1 <= maxW) { const wide = gaps ? Math.min(3, Math.floor((maxW - w1) / gaps)) : 0; let cx = Math.round(x); for (const c of chars) { if (c) g.drawImage(c, cx, Math.round(y)); cx += adv(c) - 1 + (c ? 0 : wide); } // what is left over goes between the words
      return cx - x; }
  }
  if (font !== 'chat' && T('chat', str).width - str.length <= maxW) return fitText(g, bank, str, x, y + 4, maxW, color, 'chat'); // the narrow proportional font whole, before anything is cut (its letters start 4 rows higher)
  let t = str; do { t = t.slice(0, -1).trimEnd(); c = T(font, t + '.'); } while (t.length > 1 && c.width > maxW);
  g.drawImage(c, x, y); return c.width;
}
// engine 1.18: the frame of a named pose now (null without that game's ROM: the character stands); and how much of someone leaving still shows.
function poseFrame(ow, P, clock) {
  let F = null; try { F = (ow.nets?.[P.game] || (P.game === 'bn6' ? ow : null))?.npcSprite?.(P.npc, P.seq); } catch { F = null; } if (!F?.length) return null;
  const len = F.reduce((a, q) => a + (q.ticks || 1), 0); let t = Math.max(0, clock - P.t0), k = 0; t = P.once ? Math.min(t, len - 1) : t % len; while (k < F.length - 1 && t >= (F[k].ticks || 1)) t -= F[k++].ticks || 1; return F[k];
}
// engine 1.20: a danger lane on the floor: a faint outline, a flashing warning with its edges, then BN6's flames over red
function drawLane(g, w, ow, L, ox, oy) {
  const P = [[L.x0, L.y0], [L.x1, L.y0], [L.x1, L.y1], [L.x0, L.y1]].map(([x, y]) => { const [a, b] = w.map.screen(x, y, L.z); return [a - ox, b - oy]; }), path = () => { g.beginPath(); P.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); };
  g.save(); path(); const on = (L.t >> 3) & 1; g.fillStyle = L.state === 'hot' ? 'rgba(255,60,20,.55)' : L.state === 'warn' ? (on ? 'rgba(255,190,40,.6)' : 'rgba(255,190,40,.25)') : 'rgba(255,190,40,.08)'; g.fill(); g.lineWidth = L.state === 'rest' ? 1 : 2; g.strokeStyle = L.state === 'hot' ? '#ffe080' : L.state === 'warn' ? '#ffd040' : 'rgba(255,210,90,.45)'; g.stroke(); g.restore();
  if (L.state !== 'hot') return; const F = (ow.nets?.bn6 || ow).objectSprite?.(5, 0x88, 0); if (!F?.length) return;
  const len = F.reduce((a, q) => a + (q.ticks || 1), 0), nx = Math.max(1, Math.round((L.x1 - L.x0) / 26)), ny = Math.max(1, Math.round((L.y1 - L.y0) / 26));
  for (let j = 0; j < ny; j++) for (let i = nx - 1; i >= 0; i--) { let t = (L.t + i * 5 + j * 9) % len, k = 0; while (t >= (F[k].ticks || 1)) t -= F[k++].ticks || 1; const [x, y] = w.map.screen(L.x0 + (i + .5) * (L.x1 - L.x0) / nx, L.y0 + (j + .5) * (L.y1 - L.y0) / ny, L.z); g.drawImage(F[k].canvas, Math.round(x - ox) - F[k].originX, Math.round(y - oy) - F[k].originY); }
}
function vanishAlpha(o) { const V = o.vanish; if (!V) return 1; const k = V.t / V.n, on = V.back ? k : 1 - k;
  return V.style === 'fade' ? on : V.style === 'warp' ? (on > 0.7 ? 1 : 0) : V.style === 'delete' ? (V.back ? 1 : k < 0.75 ? (V.t & 2 ? 1 : 0.35) : (V.t & 1 ? 0.6 : 0)) : V.style === 'digitize' ? (on > 0.45 ? (V.t & 2 ? 1 : 0.5) : 0) : V.t & 2 ? 1 : 0; }
export function drawWorld(g, w, ow, bank, maxHp) {
  const [sx, sy] = w.map.screen(w.x, w.y, w.z || 0), [kx, ky] = w.cam || [sx, sy]; // w.cam: a story camera's centre (screen pixels of the map), else the player
  const cx = Math.round(Math.max(120, Math.min(w.map.width - 120, kx)) + (w.shake?.[0] || 0)), cy = Math.round(Math.max(80, Math.min(w.map.height - 80, ky)) + (w.shake?.[1] || 0)); // w.shake: a cutscene's (engine 1.18)
  const HW = w.homeWall, bb = HW?.kind === 'battle' && (bank || w.bank)?.battleBg?.(HW.key);
  const bd = bb ? { canvas: t => bb.image(t), scroll: t => bb.scroll(t), width: bb.width, height: bb.height } : HW?.kind === 'net' ? ow.nets?.[HW.game]?.backdrop?.(HW.group, HW.map) : (w.net || ow).backdrop?.(w.group, w.mapNo); // a homepage's wallpaper (its sign)
  if (bd) { // the area's backdrop (BG3): fixed to the screen, scrolled by its callback, tiled
    const img = bd.canvas(w.t), [hx, vy] = bd.scroll(w.t), ox = ((hx % bd.width) + bd.width) % bd.width, oy = ((vy % bd.height) + bd.height) % bd.height;
    for (let y = -oy; y < 160; y += bd.height) for (let x = -ox; x < 240; x += bd.width) g.drawImage(img, x, y);
  } else { g.fillStyle = w.bgColor || '#04122a'; g.fillRect(0, 0, 240, 160); } // w.bgColor: Story Mode's human maps stand on black
  // The map's two layers with the objects between them (OAM priority by the map's layer data, src/rom/overworld.mjs behindAt):
  // layer 0, the objects under layer 1, layer 1, the palette animations, then the rest.
  const layered = w.map.canvas0 && w.map.canvas1 && w.map.behindAt;
  const palAnims = () => { for (const A of w.map.palAnims || []) { const c = A.canvas(w.t), ox = A.x - (cx - 120), oy = A.y - (cy - 80); if (ox < 240 && oy < 160 && ox + c.width > 0 && oy + c.height > 0) g.drawImage(c, ox, oy); } }; // glowing pads and lights
  const tileAnims = grp => { for (const A of w.map.tileAnims || []) { if (layered && A.group !== grp) continue; const ox = A.x - (cx - 120), oy = A.y - (cy - 80); const c = A.canvas(w.t); if (ox < 240 && oy < 160 && ox + c.width > 0 && oy + c.height > 0) g.drawImage(c, ox, oy); } }; // F44: frames the game copies into the map's tiles (Lan's TV)
  // engine 1.10 (F94): story props behind the whole map (the smoke column beyond the school gate), seen only where the map is open
  for (const n of w.npcs || []) if (n.layer === 'under' && !n.hidden) { const [nx, ny] = w.map.screen(n.x, n.y, (n.z || 0) + (n.hop || 0)); if (n.alpha != null) { g.save(); g.globalAlpha = n.alpha; } drawNpc(n, nx, ny); if (n.alpha != null) g.restore(); }
  g.drawImage(layered ? w.map.canvas0 : w.map.canvas, cx - 120, cy - 80, 240, 160, 0, 0, 240, 160); tileAnims(0);
  for (const L of w.lanes || []) drawLane(g, w, ow, L, cx - 120, cy - 80); // engine 1.20
  if (!layered) palAnims();
  const nnOW = w.playerNavi === 'normal' && ow.nets?.bn4?.npcSprite; // Normal Navi on the net: BN4's green NPC Navi in its colour program's colours (app)
  const evil = karmaBand(w.karma ?? KARMA_START) === 'evil', dark = evil ? { tint: 'dark' } : null; // Evil karma on the net: the game's dark sprite where it has one (BN5 ProtoMan 0x5A), else the app tint
  const linkOW = w.link && (evil && w.link.netDark && naviModel(ow, { ow: w.link.netDark, anim: w.anim }) || w.link.net && naviModel(ow, { ow: w.link.net, anim: w.anim, swap: dark }) || naviModel(ow, { ow: w.link.ow, anim: w.anim, swap: dark }))?.map(q => ({ ...q, ticks: q.ticks || 4 })); // a playable Navi: its own net sprite (owner, 5 Dec 2026); `net` when another game's sprite has more directions
  const poseF = w.pose && poseFrame(ow, w.pose, w.clock ?? w.t); // engine 1.18: a pose from this character's sprite in another game
  const frames = poseF ? [poseF] : w.actorFrames?.(w.anim) || linkOW || (w.playerNavi === 'normal' && w.nnSheet?.(w.anim)) || (nnOW && ow.nets.bn4.npcSprite(NN_OW_SPRITE, nnOWAnim(w.anim), w.nnSwap)?.map(q => ({ ...q, ticks: q.ticks || 4 }))) || ow.megaman(w.anim, dark), f = frames[w.frame % frames.length]; if (!f) return; // the owner's sheet first for the views BN4 lacks (src/ui/nnsheet.mjs)
  w.frameTicks = f.ticks || 4;
  const px = Math.round(sx - cx + 120), py = Math.round(sy - cy + 80);
  const things = (w.md || []).filter(m => !m.taken).map(m => { const [mx, my] = w.map.screen(m.x, m.y, m.z); return { y: my, at: m, draw: () => {
    const fr = ow.mysterySprite?.(m.type); if (!fr?.length) return;
    let t = w.t % fr.reduce((a, q) => a + (q.ticks || 1), 0), k = 0; while (t >= (fr[k].ticks || 1)) t -= fr[k++].ticks || 1;
    g.drawImage(fr[k].canvas, Math.round(mx - cx + 120) - fr[k].originX, Math.round(my - cy + 80) - fr[k].originY);
  } }; });
  for (const m of w.navis || []) { const [mx, my] = w.map.screen(m.x, m.y, m.z || 0); things.push({ y: my, at: m, draw: () => { // a boss Navi's model
    const X = Math.round(mx - cx + 120), Y = Math.round(my - cy + 80), fr = naviModel(ow, m);
    if (fr?.length) { const f = fr[(w.t >> 3) % fr.length]; // a one-facing sprite (BN3's boss net sprites face down-left): mirrored to face down-right (owner, 13 Dec 2026)
      const k = m.scale || 1, sx = m.facing === 'left' && m.owAnim === 3 ? -1 : 1; // m.scale: a still model shrunk to the BN4–6 net size (owner, 13 Dec 2026)
      if (k !== 1 || sx !== 1) { g.save(); g.imageSmoothingEnabled = false; g.translate(X, Y); g.scale(sx * k, k); g.drawImage(f.canvas, -f.originX, -f.originY); g.restore(); return; }
      g.drawImage(f.canvas, X - f.originX, Y - f.originY); return; }
    const N = createNavi(m.navi, 0, 0, 0, 0), seqs = (bank || w.bank)?.get?.(N.sprite, N.palette), F = seqs?.idle || seqs?.[Object.keys(seqs || {})[0]]; // no overworld sprite: the battle sprite's idle frame (app choice)
    const f = F?.[0]; if (!f) return; g.save(); g.translate(X, 0); g.scale(m.owAnim === 3 ? 1 : -1, 1); g.drawImage(f.image, -f.originX, Y - f.originY); g.restore();
  } }); }
  for (const n of w.npcs || []) { if (n.hidden || n.layer === 'under') continue; const [nx, ny] = w.map.screen(n.x, n.y, (n.z || 0) + (n.hop || 0)); things.push({ y: n.layer === 'over' ? 1e9 : ny, at: n, draw: () => { const va = vanishAlpha(n); if (va <= 0) return; for (const [i, q] of (n.trail || []).entries()) if (i % 3 === 0) { const [tx, ty] = w.map.screen(...q); g.save(); g.globalAlpha = 0.15 + 0.05 * i; drawNpc(n, tx, ty); g.restore(); } const a = (n.alpha ?? 1) * va; if (a < 1) { g.save(); g.globalAlpha = a; } drawNpc(n, nx, ny); if (a < 1) g.restore(); } }); }
  for (const f of w.fx || []) { const [fx, fy] = w.map.screen(f.x, f.y, f.z), [, gy] = w.map.screen(f.x, f.y, 0); things.push({ y: Math.max(gy, fy) + 2, at: f, draw: () => drawFx(g, ow, f, fx - cx + 120, fy - cy + 80) }); } // engine 1.18
  const dyed = (f, n) => { if (!f || !n.swap) return f; if (n.dyed?.f !== f) n.dyed = { f, by: (id, a, _, p) => f(id, a, n.swap, p) }; return n.dyed.by; }; // engine 1.20: a character's own colours (its `colors`), for that character alone
  function drawNpc(n, nx, ny) { { // a net NPC: its game's NPC sprite, facing its game's way
    if (n.image) { const im = w.picture?.(n.image); if (im) g.drawImage(im, Math.round(nx - cx + 120 - im.width / 2), Math.round(ny - cy + 80 - im.height)); return; } // a package still (a story prop), standing on its spot
    const PF = n.pose && poseFrame(ow, n.pose, w.clock ?? w.t); if (PF) { g.drawImage(PF.canvas, Math.round(nx - cx + 120) - PF.originX, Math.round(ny - cy + 80) - PF.originY); return; }
    const NN = (n.placement || n.nnTurn) && !n.obj ? nnNpcFrames(ow, n.game || 'bn6', n.sprite, n.gait ? n.gait.dir : n.anim, n.gait ? n.gait.kind : n.anim >= 8 ? 'walk' : 'stand', n.palette) : null; // F142: a story Normal Navi's straight views, from the same sheet as Alpha-I and Cyberspace
    const W = NN && n.gait ? { frames: NN, rate: 1 } : n.gait && !n.obj ? gaitFrames(dyed((ow.nets?.[n.game] || ow).npcSprite, n), n.sprite, n.gait.kind, n.gait.dir, n.palette, n.game) : null; // F124: a scripted walk, its steps counted with the ground covered
    if (W?.frames?.length) { let t = ((n.gait.auto ? w.clock ?? w.t : n.gait.t) * W.rate) % W.frames.reduce((a, q) => a + (q.ticks || 1), 0), k = 0; while (t >= (W.frames[k].ticks || 1)) t -= W.frames[k++].ticks || 1;
      g.drawImage(W.frames[k].canvas, Math.round(nx - cx + 120) - W.frames[k].originX, Math.round(ny - cy + 80) - W.frames[k].originY); return; }
    const NB = ow.nets?.[n.game] || ow; let fr = NN && !n.gait ? NN : n.obj ? NB.objectSprite?.(n.obj.cat, n.obj.id, n.anim || 0) : NB.npcSprite?.(n.sprite, n.anim, n.swap || null, n.palette);
    if (n.hold && !fr?.length) fr = NB.objectSprite?.(n.obj.cat, n.obj.id, 0); // a one-sequence object asked to play (F114: BN1's PET)
    if (!fr?.length && !n.obj && n.anim >= 8) fr = NB.npcSprite?.(n.sprite, n.anim & 7, n.swap || null, n.palette); /* a sprite with standing views only (BN4's Mettaur) keeps its facing while it moves */ if (!fr?.length) return; // a game object prop (engine 1.4): its own sequence, no facings
    let t = n.hold && !n.anim ? 0 : (w.clock ?? w.t) % fr.reduce((a, q) => a + (q.ticks || 1), 0), k = 0; while (t >= (fr[k].ticks || 1)) t -= fr[k++].ticks || 1; // Story: the clock that runs through cutscenes (F55)
    if (n.mirror) { g.save(); g.translate(Math.round(nx - cx + 120), Math.round(ny - cy + 80)); g.scale(-1, 1); g.drawImage(fr[k].canvas, -fr[k].originX, -fr[k].originY); g.restore(); return; } // engine 1.17: an object prop turned the other way
    g.drawImage(fr[k].canvas, Math.round(nx - cx + 120) - fr[k].originX, Math.round(ny - cy + 80) - fr[k].originY);
  } }
  // A floor object listed far below the floor (z -64 in its spawn entry: the jack-in pads, BN6 7/6, BN5 7/10, BN4 7/106; the game
  // puts it on the floor and keeps that z as its depth) lies flat under everyone: drawn before all characters.
  const covers = (w.npcs || []).filter(n => n.covers && !n.hidden); // a story prop standing in for the map's own decor there (engine 1.4: the bed's blanket)
  for (const o of w.objs || []) { if (covers.some(n => Math.abs(n.x - o.x) <= 6 && Math.abs(n.y - o.y) <= 6)) continue; const [ox, oy] = w.map.screen(o.x, o.y, o.z || 0); things.push({ y: o.decal ? -1e9 : oy, at: o, draw: () => { // a map object (the game's decor)
    const fr = w.net?.objectSprite?.(o.category, o.sprite, o.anim, o.palette); if (!fr?.length) return;
    let t = w.t % fr.reduce((a, q) => a + (q.ticks || 1), 0), k = 0; while (t >= (fr[k].ticks || 1)) t -= fr[k++].ticks || 1;
    g.drawImage(fr[k].canvas, Math.round(ox - cx + 120) - fr[k].originX, Math.round(oy - cy + 80) - fr[k].originY);
  } }); }
  if (w.homeSign) { const S = w.homeSign, [sx2, sy2] = w.map.screen(S.x, S.y, S.z || 0); things.push({ y: w.y > signLine(S).y ? -1e9 : 1e9, at: S, draw: () => { // behind MegaMan when he's in front of the board, over him when he's behind it // the homepage's sign (BN5 billboard sprite)
    const fr = ow.nets?.[SIGN_SPRITE.game]?.objectSprite?.(SIGN_SPRITE.category, SIGN_SPRITE.sprite, SIGN_SPRITE.anim, 0); const X = Math.round(sx2 - cx + 120), Y = Math.round(sy2 - cy + 80);
    if (fr?.length) { const f = fr[(w.t >> 3) % fr.length]; g.drawImage(f.canvas, X - f.originX, Y - f.originY); } else { g.fillStyle = '#f8d030'; g.fillRect(X - 8, Y - 20, 16, 12); }
  } }); }
  for (const b of w.blocks || []) { const [bx, by] = w.map.screen(b.x, b.y, b.z || 0); things.push({ y: by, at: b, draw: () => { const X = Math.round(bx - cx + 120), Y = Math.round(by - cy + 80), fr = cubeFrames(ow, 0); if (fr) { const f = frameAt(fr, w.t); g.drawImage(f.canvas, X - f.originX, Y - f.originY); } else drawBlock(g, X, Y, w.t); } }); } // a homepage for sale: the security cube
  if (w.unlock) { const U = w.unlock, [ux, uy] = w.map.screen(U.x, U.y, U.z || 0), fr = cubeFrames(ow, 1), f = fr && frameAt(fr, w.t - U.t0, false); if (!f) w.unlock = null; else things.push({ y: uy, at: U, draw: () => g.drawImage(f.canvas, Math.round(ux - cx + 120) - f.originX, Math.round(uy - cy + 80) - f.originY) }); } // a bought homepage's cube opening
  for (const m of w.merchants || []) { const [mx, my] = w.map.screen(m.x, m.y, m.z || 0); things.push({ y: my, at: m, draw: () => { // a net merchant: their own NPC sprite, the script's animation
    const fr = ow.npc?.(m.sprite, m.anim || 0); if (!fr?.length) return;
    let t = w.t % fr.reduce((a, q) => a + (q.ticks || 1), 0), k = 0; while (t >= (fr[k].ticks || 1)) t -= fr[k++].ticks || 1;
    g.drawImage(fr[k].canvas, Math.round(mx - cx + 120) - fr[k].originX, Math.round(my - cy + 80) - fr[k].originY);
  } }); }
  if (!w.hidePlayer) things.push({ y: sy, at: w, draw: () => { const va = vanishAlpha(w); if (va <= 0) return; g.save(); try { for (const [i, q] of (w.trail || []).entries()) if (i % 3 === 0) { const [tx, ty] = w.map.screen(...q); g.globalAlpha = 0.15 + 0.05 * i; g.drawImage(f.canvas, Math.round(tx - cx + 120) - f.originX, Math.round(ty - cy + 80) - f.originY); } g.globalAlpha = va;
    if (!!w.flip !== !!f.mirror) { g.save(); g.translate(px, py); g.scale(-1, 1); g.drawImage(f.canvas, -f.originX, -f.originY); g.restore(); }
    else g.drawImage(f.canvas, px - f.originX, py - f.originY); } finally { g.restore(); }
  } });
  if (!w.noPads) drawWarpPads(g, w, cx, cy); // Story Mode draws no app markers on its Nets (F34 / F74); Cyberspace keeps them
  things.sort((a, b) => a.y - b.y); // farther (higher on screen) first
  const E = w.lift, aboard = E ? things.filter(o => (o.at === w || (w.npcs || []).includes(o.at)) && depthOf(E.spot, o.at) > 0 && (o.at === w || E.party.includes(o.at))) : [], lift = () => { if (E) drawLift(g, w.map.canvas, E.door, E.k, cx - 120, cy - 80, () => aboard.forEach(o => o.draw())); }; // engine 1.19: an elevator's doors, over the room and under everyone in it; whoever is inside shows only through them
  if (E) things.splice(0, things.length, ...things.filter(o => !aboard.includes(o)));
  if (layered) {
    const under = o => o.at && !(E && (o.at === w || E.party.includes(o.at)) && depthOf(E.spot, o.at) > -40) && w.map.behindAt(o.at.x, o.at.y, o.at.z || 0); // unrounded: a point just outside a shape's cell stays outside (F5)
    things.filter(under).forEach(o => o.draw());
    g.drawImage(w.map.canvas1, cx - 120, cy - 80, 240, 160, 0, 0, 240, 160); tileAnims(1); palAnims(); lift();
    drawAppLinks(g, w, cx, cy, ow); // pads and squares on the floor's top layer, under everyone standing on it
    things.filter(o => !under(o)).forEach(o => o.draw());
  } else { lift(); drawAppLinks(g, w, cx, cy, ow); things.forEach(o => o.draw()); }
  if (w.choice) drawChoice(g, w.bank, w.choice);
  if (w.msg) drawChat(g, w.bank, ow, w.msg, portrait(ow, w.msg.face));
  if (bank?.custom?.hpBox && maxHp) { // the battle HP box at the top left (app choice; the game's overworld shows HP in the PET)
    g.drawImage(bank.custom.hpBox(), 0, 0);
    const hp = String(Math.max(0, w.hp ?? maxHp));
    for (let k = 0; k < hp.length; k++) g.drawImage((bank.custom.hpDigit || bank.custom.digit)(+hp[k], 0), 41 - 8 * (hp.length - k), 0);
  }
  if (w.shop) drawShop(g, w.bank, w, ow.subchips, ow); // the shop covers the whole screen, the HP box too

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
// The app wires ChipFolder, SubChip, Library, MegaMan (Status / NaviCust) and Save. E-Mail, KeyItem and Comm have nothing
// behind them in the app yet, so they show in the game's disabled colour and can't be picked (app choice).
export const PET_ACTIONS = ['folder', 'subchip', 'library', 'megaman', null, null, null, 'save'];
export const PET_SUB = ['Status', 'NaviCust'];
export function createPetMenu(cursor = 0) { return { cursor, sub: null, chips: null, msg: null, msgT: 0, fill: null }; }
// Returns the action picked ('folder', 'library', 'status', 'navicust', 'save', 'close') or null. ctx { w, T, maxHp } lets
// the SubChip list use a SubChip (src/rom/subchips.mjs text, useSubChip above).
export function petInput(m, k, ctx = {}, actions = PET_ACTIONS) { // actions: which of the 8 buttons work (Story Mode passes its own)
  if (m.fill) { if (k === 'b' || k === 'a') m.fill.skip = true; return null; }
  if (m.msg) {
    if (typeof m.msg === 'string') { if (k === 'a' || k === 'b' || k === 'start') m.msg = null; return null; }
    msgInput(m, k); if (m.closeAfter && !m.msg) { m.closeAfter = false; return 'close'; } return null;
  }
  if (m.chips) {
    if (k === 'up') m.chips.cursor = (m.chips.cursor + SUBCHIPS.length - 1) % SUBCHIPS.length;
    else if (k === 'down') m.chips.cursor = (m.chips.cursor + 1) % SUBCHIPS.length;
    else if (k === 'b' || k === 'start') m.chips = null;
    else if (k === 'a' && ctx.T) {
      const r = useSubChip(ctx.w, SUBCHIPS[m.chips.cursor], ctx.T, ctx.maxHp); if (!r) return null;
      const done = out => { if (out.heal) { m.fill = { left: out.heal, then: out.then }; return; } say(m, out.pages); if (out.close) m.closeAfter = true; };
      if (r.ask) say(m, r.ask, null, { yes: () => done(r.yes()) }); else done(r);
    }
    return null;
  }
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
    const act = actions[m.cursor];
    if (act === 'megaman') { m.sub = 0; return null; }
    if (act === 'subchip') { m.chips = { cursor: 0 }; return null; }
    return act;
  }
  return null;
}
// One frame of a MiniEnrg / FullEnrg: HP up 1 a frame, all at once on A / B (submenu_subchip_81241A0); then its message.
export function petFill(m, w, maxHp) {
  const F = m.fill; if (!F) return false;
  const step = F.skip ? F.left : 1, hp = w.hp ?? maxHp, add = Math.min(step, maxHp - hp);
  w.hp = hp + add; F.left -= step;
  if (F.left <= 0 || w.hp >= maxHp) { m.fill = null; say(m, F.then || []); }
  return true;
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
// The bar is x 118–221, y 3–14 of the frame: the narrow proportional font is exactly its height (12 rows), so the name sits
// inside it, and the longest names ("School Entrance") fit whole (owner, 22 Dec 2026: it hung below the bar and was cut).
export function placeName(g, bank, name) { return fitText(g, bank, name, 121, 3, 98, '#fff', 'chat'); }
// The HP box's area name: one line, or two for the few names that fit in no font ("Robot Control Comp 1"), never cut.
export function areaLines(bank, name) {
  const T = bank?.menus?.status?.text, w = name.split(' '); if (!T || w.length < 2 || T('thin', name).width - name.length <= 94) return [name];
  const i = w.length > 2 ? w.length - 2 : 1; return [w.slice(0, i).join(' '), w.slice(i).join(' ')];
}
export function drawPetMenu(g, m, ow, w, maxHp, bank, actions = PET_ACTIONS, drawBehind = null) {
  const pet = ow.pet;
  if (drawBehind) drawBehind(); else drawWorld(g, w, ow, null, null); petDim(g, m.dim ?? 0); // the cyberworld shows through, dimmed
  if (m.closing) return;
  g.drawImage(pet.frame, 0, 0);
  if (w.place) placeName(g, bank, w.place); // F128 (Story): the current map in the frame's empty title bar
  for (let k = 0; k < 8; k++) g.drawImage(pet.button(k, k === m.cursor ? 'cursor' : actions[k] ? 'normal' : 'disabled'), 32, (3 + 2 * k) * 8);
  const box = (x, y, wd, h) => { g.fillStyle = 'rgba(8,16,40,0.85)'; g.fillRect(x, y, wd, h); g.strokeStyle = '#f8d030'; g.strokeRect(x + 0.5, y + 0.5, wd - 1, h - 1); };
  if (!m.chips) { // HP panel (app-drawn; the game's is a sprite with the map name); boxes sized to the font so the text stays inside (owner, 13 Dec 2026)
    const lh = bank?.menus?.status?.text?.('bold', 'Hg')?.height ?? 12, area = areaLines(bank, w.area || `AREA ${w.group.toString(16).toUpperCase()}-${w.mapNo}`), h1 = (1 + area.length) * lh + 6, y2 = 30 + h1 + 2;
    box(124, 30, 104, h1);
    fitText(g, bank, w.empty ? 'HP ---' : `HP ${Math.max(0, w.hp ?? maxHp)}/${maxHp}`, 129, 33, 94); // empty: a story PET with no Navi in it (engine 1.18)
    area.forEach((l, i) => fitText(g, bank, l, 128, 33 + (1 + i) * lh, 97));
    box(124, y2, 104, lh + 6); fitText(g, bank, `${w.zenny || 0}z`, 129, y2 + 3, 94); // Zenny (app-drawn)
    if (w.objective) { // Story Mode: the current objective (owner, 16 Dec 2026: off the field, a box of its own), wrapped by real widths
      // F92 (21 Dec 2026): the box and every line stay inside the 240 × 160 screen — lines that fit are counted from the real
      // font heights; a longer objective shows its campaign panel label (a complete short action) instead of being cut.
      const T = bank?.menus?.status?.text, measure = s => T ? T('thin', s).width : s.length * 5, y3 = y2 + lh + 6, th = T ? T('thin', 'Hg').height + 1 : 10;
      const room = Math.max(1, Math.floor((160 - 2 - y3 - 6 - lh - 2) / th));
      const fit = t => layoutPages([[t]], { measure, maxW: 94, lines: 8 }).flat();
      let L = fit(w.objective); if (L.length > room && w.objectivePanel) L = fit(w.objectivePanel); L = L.slice(0, room);
      box(124, y3, 104, 6 + lh + th * L.length + 2); worldText(g, bank, 'Objective', 129, y3 + 3, '#ffe070');
      L.forEach((l, i) => worldText(g, bank, l, 129, y3 + 3 + lh + th * i, '#fff', 'thin')); } }
  if (m.sub !== null) {
    const y0 = 3 * 8 + 3 * 16; box(108, y0, 86, 32);
    PET_SUB.forEach((s2, i) => worldText(g, bank, s2, 120, y0 + 4 + 12 * i));
    const cy = y0 + 9 + 12 * m.sub; g.fillStyle = '#f8d030'; g.beginPath(); g.moveTo(112, cy - 4); g.lineTo(117, cy); g.lineTo(112, cy + 4); g.closePath(); g.fill(); // the cursor (app-drawn)
  }
  if (m.chips && ow.subchips && ow.subchipScreen) { // the game's SubChip screen (src/rom/subchipscreen.mjs); names, counts, HP and description in the game's fonts
    const T = ow.subchips, S = w.sub || {}, L = SUBCHIP_SCREEN;
    g.drawImage(ow.subchipScreen, 0, 0);
    worldText(g, bank, `${Math.max(0, w.hp ?? maxHp)}/${maxHp}`, L.hp.x, L.hp.y);
    SUBCHIPS.forEach((id, i) => { const { x, y } = L.slot(i), n = S.have?.[id] | 0; worldText(g, bank, T.name(id), x + 4, y + 2); worldText(g, bank, String(n), x + 80, y + 2); }); // how many carried (the limit: SubMem)
    const { x: ax, y: ay } = L.slot(m.chips.cursor), cy = ay + 8; g.fillStyle = '#f8f8f8'; g.strokeStyle = '#183048'; g.beginPath(); g.moveTo(ax - 6, cy - 4); g.lineTo(ax - 1, cy); g.lineTo(ax - 6, cy + 4); g.closePath(); g.fill(); g.stroke(); // the cursor (app-drawn)
    if (!m.msg && !m.fill) (T.menu(m.chips.cursor)[0] || []).forEach((l, i) => fitText(g, bank, l, L.desc.x, L.desc.y + (L.desc.dy || 12) * i, 104, '#fff', 'thin')); // the screen's own short descriptions (CompText86CF994 0–5)
  } else if (m.chips && ow.subchips) { // the SubChip list (app-drawn panel; names, counts and descriptions from the ROM)
    const T = ow.subchips, S = w.sub || {}, y0 = 8; box(108, y0, 124, 20 + 12 * SUBCHIPS.length);
    worldText(g, bank, `HP ${Math.max(0, w.hp ?? maxHp)}/${maxHp}`, 120, y0 + 4);
    SUBCHIPS.forEach((id, i) => { const n = S.have?.[id] | 0; worldText(g, bank, T.name(id), 120, y0 + 16 + 12 * i); worldText(g, bank, `${n}/${S.max ?? 4}`, 202, y0 + 16 + 12 * i); });
    const cy = y0 + 21 + 12 * m.chips.cursor; g.fillStyle = '#f8d030'; g.beginPath(); g.moveTo(112, cy - 4); g.lineTo(117, cy); g.lineTo(112, cy + 4); g.closePath(); g.fill();
    if (!m.msg && !m.fill) drawMsg(g, bank, { pages: [T.describe(SUBCHIPS[m.chips.cursor])], i: 0 });
  }
  if (m.msg) drawChat(g, bank, ow, typeof m.msg === 'string' ? { pages: [m.msg.split('\n')], i: 0 } : m.msg, null); // the SubChip messages (and Save's) in the game's chatbox, as the game shows them over the SubChip screen
}

// Saving to the phone (owner): where MegaMan stands, his HP, the mystery data taken and the SubChips carried.
const SAVE_KEY = 'pet.cyberworld';
export function saveWorld(w, store = globalThis.localStorage) {
  store?.setItem(SAVE_KEY, JSON.stringify({ game: w.game || 'bn6', group: w.group, map: w.mapNo, x: w.x, y: w.y, dir: w.dir, hp: w.hp, z: w.z || 0, taken: [...(w.taken || [])], sub: w.sub ? { have: w.sub.have, max: w.sub.max } : undefined, zenny: w.zenny || 0, beaten: [...(w.beaten || [])], homes: [...(w.homes || [])], login: w.login || null, walls: w.walls || {}, names: w.names || {}, at: Date.now() }));
}
export function loadWorld(store = globalThis.localStorage) {
  try { const s = JSON.parse(store?.getItem(SAVE_KEY) || 'null'); return s && Number.isFinite(s.x) && Number.isFinite(s.y) ? s : null; } catch { return null; }
}

// ---------- mystery data and SubChips (src/rom/subchips.mjs) ----------
// Where mystery data stands and what it holds come from the game (src/rom/overworld.mjs mapMysteryData). Green data picks a
// spot and its contents by weight on every jack-in (sub_809FA68); blue and purple keep their first ones and stay taken (in the
// save). Owner (2 Dec 2026): no chips — any content that isn't a SubChip, SubMem or Zenny becomes a SubChip (app-made,
// SWAP weights below; blue / purple always swap to the same one), and HP Memory / RegUP / expansions don't change the other
// modes, so they swap too. Trapped contents (kinds 6, 7) stay traps: a virus battle unless Untrap is armed. Purple data is
// locked: it needs Unlocker.
export const SWAP = [[0x80, 40], [0x81, 10], [0x82, 15], [0x83, 15], [0x84, 10], [0x85, 10]]; // app-made weights
export const MD_REACH = 16, MD_BODY = 8, ZENNY_MAX = 999999; // Zenny cap: the game's 6 digits (app value) // app values: how close MegaMan must be to take one; how close he can walk to one
const pickWeighted = (list, w, rnd) => { const tot = list.reduce((t, x) => t + w(x), 0); let r = rnd() * tot; for (const x of list) { r -= w(x); if (r < 0) return x; } return list[list.length - 1]; };
const seeded = seed => () => { seed = (seed * 1103515245 + 12345) >>> 0; return (seed >>> 8) / 0x1000000; };
export function mdReward(m, rnd = Math.random) {
  const c = m.contents?.length ? (m.type === 'green' ? pickWeighted(m.contents, x => x.weight || 1, rnd) : m.contents[0]) : null;
  if (c?.kind === 2 && SUBCHIPS.includes(c.value)) return { item: c.value, trapped: false };
  if (c?.kind === 11) return { submem: true, trapped: false };
  if (c?.kind === 3 || c?.kind === 7) return { zenny: c.value, trapped: c.kind === 7 }; // Zenny (owner, 2 Dec 2026: kept, for the net shops); 7 trapped
  const r = m.type === 'green' ? rnd : seeded(m.flag || 1);
  return { item: pickWeighted(SWAP, x => x[1], r)[0], trapped: c?.kind === 6 || c?.kind === 7 };
}
// Taken blue / purple data is kept by flag: BN6's as the number (older saves), BN5's / BN4's as 'bn5:<flag>' (flags repeat across games).
export const mdKey = (game, flag) => !game || game === 'bn6' ? flag : `${game}:${flag}`;
export function placeMystery(list, taken = new Set(), rnd = Math.random, game = 'bn6') {
  return list.map(m => {
    const at = m.type === 'green' && m.weights ? pickWeighted(m.places.map((p, i) => i), i => m.weights[i] || 1, rnd) : Math.floor(rnd() * m.places.length);
    const [x, y, z] = m.places[at] || [0, 0, 0];
    const key = mdKey(game, m.flag);
    return { type: m.type, flag: m.flag, key, x, y, z, reward: mdReward(m, rnd), taken: m.type !== 'green' && taken.has(key) };
  });
}
export function mysteryAt(w, x, y) { return (w.md || []).some(m => !m.taken && Math.hypot(m.x - x, m.y - y) < MD_BODY) || (w.merchants || []).some(m => Math.hypot(m.x - x, m.y - y) < MD_BODY) || (w.navis || []).some(m => Math.hypot(m.x - x, m.y - y) < MD_BODY) || (w.npcs || []).some(m => !m.hidden && !m.layer && !(m.hop > 16) && Math.hypot(m.x - x, m.y - y) < MD_BODY); }
// A step is stopped by mystery data, a merchant, a boss Navi or an NPC when it enters one's body from outside. MegaMan
// already inside one (an arrival on top of it, or pushed in by a wall) moves freely, so he is never trapped (app rule).
export function blockedStep(w, x, y) {
  const hit = m => Math.hypot(m.x - x, m.y - y) < MD_BODY && Math.hypot(m.x - w.x, m.y - w.y) >= MD_BODY;
  return (w.md || []).some(m => !m.taken && hit(m)) || (w.merchants || []).some(hit) || (w.navis || []).some(hit) || (w.npcs || []).some(n => !n.hidden && !n.layer && !(n.hop > 16) && hit(n))
    || (w.blocks || []).some(b => Math.hypot(b.x - x, b.y - y) < BLOCK_BODY && Math.hypot(b.x - w.x, b.y - w.y) >= BLOCK_BODY) // a homepage's block
    || (!!w.homeSign && signBlocks(w.homeSign, w.x, w.y, x, y)); // the homepage's sign board (owner, 9 Dec 2026: solid)
}
// The board is a wall along its foot line (homes.mjs signLine): no step may cross it, or come closer than 6 units to it;
// a step away from it is always allowed, so MegaMan can't be caught inside (app-made footprint).
function signBlocks(S, x0, y0, x, y) {
  const L = signLine(S), d0 = signDist(S, x0, y0), d1 = signDist(S, x, y);
  const crosses = Math.max(x0, x) >= L.ax - 2 && Math.min(x0, x) <= L.bx + 2 && Math.sign(y0 - L.y) !== Math.sign(y - L.y);
  return crosses || (d1 < 6 && d1 < d0);
}

// ---------- net merchants (src/rom/shops.mjs; where they stand: data/registry.json overworld.sources.<id>.merchants) ----------
// A merchant stands where the game's NPC script puts them in a map the merged net keeps; where that map was replaced by
// another game's (Undernet 1), on a free spot of the replacing map (app choice). A talks to the nearest one in reach.
export function merchantsFor(ow, game, group, map, M) {
  const out = [];
  for (const m of ow.merchants || []) {
    if (m.game === game && m.group === group && m.map === map && !replacedBy(m.game, m.group, m.map)) out.push({ ...m });
    else { const P = replacedBy(m.game, m.group, m.map); if (P && P.game === game && P.group === group && P.map === map && M) { const at = freeSpot(M, (gateways(ow, game, group, map) || []).length); if (at) out.push({ ...m, ...at, moved: true }); } }
  }
  return out;
}
// ---------- boss Navis (data/cyberworld-navis.mjs; owner, 2 Dec 2026) ----------
// A Navi's model stands on the map where its game's ghost appears (a free spot there: the ROM gives the map, not a place);
// A talks to it and starts a battle with its base version. Beating it removes the model (kept in the save), and from then on
// each of that map's random battles has a 1 in GHOST_CHANCE chance of being its SP ghost (several beaten: one at random).
const homeOf = e => { const P = replacedBy(e.game, e.group, e.map); return P || { game: e.game, group: e.group, map: e.map }; };
const atHome = (e, game, group, map) => { const h = homeOf(e); return h.game === game && h.group === group && h.map === map; };
export const spIndex = navi => { const V = naviVariants(navi), sp = V.findIndex(v => /SP/.test(v.name)); // BN3 has no SP: its net ghost is V3 (the map + 16 lists, 0x8005C5E)
  return Math.max(0, sp >= 0 ? sp : V.findIndex(v => / V3$/.test(v.name))); };
export function navisFor(ow, game, group, map, M, beaten = new Set(), after = 0) {
  const out = []; let k = 0;
  for (const e of NAVIS) {
    if (!atHome(e, game, group, map)) continue;
    if (e.spOnly) continue; // no model: only its SP ghost (owner)
    const i = k++; if (beaten.has(e.navi) || !M) continue;
    const at = e.at && M.floorAt?.(e.at.x, e.at.y, 0) != null ? { x: e.at.x, y: e.at.y, z: M.floorAt(e.at.x, e.at.y, 0) } : freeSpot(M, after + i); /* e.at: a fixed spot (the BN3 preview line-up) */ if (at) out.push({ navi: e.navi, x: at.x, y: at.y, z: at.z, ow: e.ow, facing: e.facing, scale: e.scale, owAnim: e.walk ? e.owAnim || 0 : faceOpen(M, at), move: e.walk ? patrol(M, at) : null });
  }
  return out;
}
// A walking model (owner, 3 Dec 2026: the HeelNavis roam like the net's NPCs): back and forth along the first odd direction
// whose 3 steps stay on the floor both ways, in the BN4 NPCs' own walk (speed 6, a minute's wait at each end; walk
// animation 8 + (direction − 1) / 2, standing animation = direction, as their routines set them). App-made route.
function patrol(M, at) {
  for (const d of [1, 3, 5, 7]) {
    const [sx, sy] = NPC_SUB[d], ok = k => [1, 2, 3].every(i => M.floorAt?.(at.x + k * sx * 8 * i, at.y + k * sy * 8 * i, at.z) === at.z);
    if (ok(1)) { const b = (d + 4) & 7; return [d, 6, 3, 1, 8 + (d - 1) / 2, 2, 0, 1, d, 3, 60, 1, 8 + (b - 1) / 2, 2, 4, 1, b, 3, 60, 4]; }
  }
  return null;
}
export const ghostsFor = (game, group, map, beaten = new Set()) => NAVIS.filter(e => (e.spOnly || beaten.has(e.navi)) && atHome(e, game, group, map)).map(e => e.navi); // an SP-only Navi's ghost is there from the start
// a boss Navi's overworld model: this BN6 version's sprite, else the first imported ROM that has one (BN5 / BN4 Navis)
// A standing boss Navi faces down-left or down-right (owner, 12 Dec 2026), whichever way has more floor in front of it, so
// it doesn't face a wall or the edge. Standing animation = direction in all three games' overworld sprites: 3 is
// down-right (map +y), 5 down-left (map -x).
function faceOpen(M, at) {
  const open = (dx, dy) => { let n = 0; for (let r = 8; r <= 64; r += 8) n += M.floorAt?.(at.x + dx * r, at.y + dy * r, at.z || 0) != null ? 1 : 0; return n; };
  return open(0, 1) >= open(-1, 0) ? 3 : 5;
}
export function naviModel(ow, m) {
  if (!m.ow) return null;
  const a = m.anim ?? m.owAnim ?? 0; // a walking model: its routine's animation
  for (const b of a === (m.owAnim ?? 0) ? [a, a === 3 ? 2 : 4, 0, 2] : [a]) { // a sprite without that animation: its nearest, then its own
    if (m.ow[ow.version] != null) { const fr = ow.npc?.(m.ow[ow.version], b, m.swap || null); if (fr?.length) return fr; }
    for (const [k, id] of Object.entries(m.ow)) { const fr = ow.npcs?.[k]?.(id, b, m.swap || null); if (fr?.length) return fr; } }
  return null;
}

// ---------- the net's NPCs (data/cyberworld-npcs.mjs; owner, 2 Dec 2026) ----------
// Each stands where its game puts it, facing its game's way; one whose map the merge replaced stands on a free spot of the
// replacing map. A main area (the games' numbered net areas, not homepages or computers) with fewer than NPC_THIN of its
// own gets NPCs with general chatter from anywhere on the net, on free spots (app choice), the same ones each visit.
// Sprite and line come from the NPC's own game's ROM.
export const NPC_THIN = 6;
const MAIN = { bn6: [0x90, 0x91, 0x92, 0x93, 0x94, 0x95, 0x96], bn5: [0x86, 0x90, 0x91, 0x92, 0x93, 0x94], bn4: [0x90, 0x91, 0x92, 0x93, 0x94] };
const npcRow = r => ({ game: r[0], group: r[1], map: r[2], sprite: r[3], anim: r[4], text: r[5], set: r[6], archive: r[7], x: r[8], y: r[9], z: r[10], spread: !!r[11], move: r[12] || null, palette: r[13] ?? null });
const NPC_ROWS = NPCS.map(npcRow);
export function npcsFor(game, group, map, M, after = 0) {
  const own = [], moved = [];
  for (const e of NPC_ROWS) {
    if (e.game === game && e.group === group && e.map === map && !replacedBy(game, group, map)) own.push({ ...e });
    else { const P = replacedBy(e.game, e.group, e.map); if (P && P.game === game && P.group === group && P.map === map) moved.push({ ...e }); }
  }
  let extra = [];
  if (MAIN[game]?.includes(group) && own.length + moved.length < NPC_THIN) {
    const pool = NPC_ROWS.filter(e => e.spread && !(e.game === game && e.group === group && e.map === map));
    let h = (game.charCodeAt(2) * 131 + group * 17 + map * 7) >>> 0;
    for (let i = 0; i < NPC_THIN - own.length - moved.length && pool.length; i++) { h = (h * 1103515245 + 12345) >>> 0; extra.push({ ...pool.splice(h % pool.length, 1)[0] }); }
  }
  const need = moved.length + extra.length, spots = need && M?.walk ? freeSpots(M, after + need).slice(after) : [];
  [...moved, ...extra].forEach((e, i) => { const s = spots[i] || spots[spots.length - 1]; if (s) Object.assign(e, { x: s.x, y: s.y, z: s.z, move: null }); else e.gone = true; }); // placed by the app: standing (its walk was laid out for its own map)
  for (const e of own) e.z = M?.floorAt?.(e.x, e.y, e.z) ?? e.z;
  return [...own, ...moved, ...extra].filter(e => !e.gone);
}
// ---------- NPCs walking (the game's: NPCCommand_init_movement / change_movement_direction, npc_nonCutsceneMovement*) ----------
// An NPC with a walk (data/cyberworld-npcs.mjs: start direction, speed, distance, then its routine) runs the routine: set an
// animation, turn by n eighths from the start direction and walk `distance` steps of 8 units, wait n frames; then again.
// A step takes ((0x80000 / speed) + 0xFFF) >> 12 frames at speed / 16 units a frame and ends exactly 8 units on (the game
// snaps it); only the odd directions move (1 +x, 3 +y, 5 −x, 7 −y). Where MegaMan stands in its way it waits (the game's
// sub_809F638 collision test; the app tests its body, MD_BODY). Its height follows the floor.
const NPC_SUB = [[0, 0], [1, 0], [0, 0], [0, 1], [0, 0], [-1, 0], [0, 0], [0, -1]];
export function stepNpcs(w) {
  for (const n of [...(w.npcs || []), ...(w.navis || [])]) {
    const M = n.move; if (!M) continue;
    const r = n.run || (n.run = { pc: 3, wait: 0, steps: 0, timer: 0, dir: M[0], ox: n.x, oy: n.y });
    if (r.steps > 0) { // walking one step
      const [sx, sy] = NPC_SUB[r.dir & 7], v = M[1] / 16, nx = n.x + sx * v, ny = n.y + sy * v;
      if (Math.hypot(nx - w.x, ny - w.y) < MD_BODY && Math.hypot(n.x - w.x, n.y - w.y) >= MD_BODY) continue; // MegaMan in the way: wait
      n.x = nx; n.y = ny;
      if (--r.timer <= 0) { r.ox += sx * 8; r.oy += sy * 8; n.x = r.ox; n.y = r.oy; if (--r.steps > 0) r.timer = ((0x80000 / M[1] | 0) + 0xFFF) >> 12; }
      n.z = w.map?.floorAt?.(n.x, n.y, n.z) ?? n.z;
      continue;
    }
    if (r.wait > 0) { r.wait--; continue; }
    for (let guard = 0; guard < 16; guard++) { // run the routine to its next wait
      const op = M[r.pc], a = M[r.pc + 1];
      if (op === 1) { n.anim = a; r.pc += 2; }
      else if (op === 2) { r.dir = (M[0] + a) & 7; r.steps = M[2]; r.timer = ((0x80000 / M[1] | 0) + 0xFFF) >> 12; r.ox = n.x; r.oy = n.y; r.pc += 2; break; }
      else if (op === 3) { r.wait = a; r.pc += 2; break; }
      else if (op === 4) r.pc = 3; // loop
      else { n.move = null; break; } // back to its main script: it stands from here (app)
    }
  }
}
export function npcAt(w) {
  let best = null, bd = MD_REACH + 4;
  for (const m of w.npcs || []) { const d = Math.hypot(m.x - w.x, m.y - w.y); if (d <= bd) { best = m; bd = d; } }
  return best || acrossCounter(w, w.npcs);
}
// Talking: the NPC's line from its own game's text (src/rom/npctext.mjs), in the game's chatbox with its mugshot if it has one.
export function talkTo(w, ow, n) {
  const net = ow.nets?.[n.game] || ow, L = net.npcText?.(n.group, n.map, n.set, n.text);
  if (!L?.pages?.length) return false;
  const own = isVisor(n.game, n.sprite) ? { npc: n.sprite, palette: n.palette } : {}; // a Normal Navi's portrait takes the colours it stands there in (F141)
  const face = L.mugshot != null ? { game: n.game, id: L.mugshot, ...own } : null;
  w.msg = { pages: L.pages, i: 0, face };
  if (L.choice?.labels.length === 2) { // a two-way choice (the NetCafe's coffee: Drink / Don't drink): the game's branch, Zenny and HP
    const pick = k => { const R = net.npcText(n.group, n.map, n.set, n.text, { pick: k, zenny: w.zenny | 0 }); if (!R) return;
      if (R.zenny) w.zenny = (w.zenny | 0) - R.zenny;
      if (R.heal) { w.hp = Math.min(w.maxHp ?? Infinity, (w.hp ?? 0) + R.heal); w.sound = 0x8A; } // the game's heal sound (app pick)
      if (R.pages.length) w.msg = { pages: R.pages, i: 0, face: R.mugshot != null ? { game: n.game, id: R.mugshot, ...own } : face }; };
    w.msg.sel = 0; w.msg.ask = { labels: L.choice.labels, yes: () => pick(0), no: () => pick(1) };
  }
  return true;
}

// Signs: A checks the point 8 units ahead in MegaMan's facing (the game's interaction area, off_809DC0C) for a coordinate
// trigger 0xF0 + n and shows that map's sign text n (src/rom/bank.mjs signTexts).
const AHEAD = [[0.7071, -0.7071], [1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1]];
export function readSign(w, ow) {
  const [a, b] = AHEAD[w.dir & 7], n = w.map?.signAt?.(w.x + 8 * a, w.y + 8 * b, w.z || 0) ?? -1; if (n < 0) return false;
  const net = ow.nets?.[w.game || 'bn6'] || ow, L = net.signText?.(w.group, w.mapNo, n);
  if (!L?.pages?.length) return false;
  w.msg = { pages: L.pages, i: 0, face: null };
  return true;
}

export function placeNavis(w, ow) { // after arriving, and after a model's battle is won
  const after = (gateways(ow, w.game, w.group, w.mapNo) || []).length + (w.merchants || []).filter(m => m.moved).length;
  const mine = n => n === w.playerNavi; // Your Navi is never on the net as a boss model or ghost (owner, 5 Dec 2026)
  w.navis = ow.nets ? navisFor(ow, w.game, w.group, w.mapNo, w.map, w.beaten, after).filter(m => !mine(m.navi)) : [];
  w.npcs = ow.nets ? npcsFor(w.game, w.group, w.mapNo, w.map, after + (w.navis || []).length) : [];
  w.ghosts = ghostsFor(w.game, w.group, w.mapNo, w.beaten).filter(n => !mine(n));
}
export function naviAt(w) {
  let best = null, bd = MD_REACH + 4;
  for (const m of w.navis || []) { const d = Math.hypot(m.x - w.x, m.y - w.y); if (d <= bd) { best = m; bd = d; } }
  return best;
}
export function merchantAt(w) {
  let best = null, bd = MD_REACH + 4;
  for (const m of w.merchants || []) { const d = Math.hypot(m.x - w.x, m.y - w.y); if (d <= bd) { best = m; bd = d; } }
  return best || acrossCounter(w, w.merchants);
}
// Talking across a counter (owner, 11 Dec 2026): when nobody is in reach, someone up to COUNTER_REACH units straight ahead
// (within ~37° of the way MegaMan faces) answers if a wall or counter stands between — walking the line with the game's
// own wall code stops short. App rule: the games do it with each map's own counter scripts, not modelled here.
const COUNTER_REACH = 48;
// Facing the counter itself (owner, 11 Dec 2026: "talk to the counter"): when the step just ahead is blocked, anyone behind
// that counter answers — up to COUNTER_FACE units away, anywhere in front of MegaMan, the nearest first.
const COUNTER_FACE = 72;
export function acrossCounter(w, list) {
  const [a, b] = AHEAD[w.dir & 7]; let best = null, bd = Infinity;
  const facingWall = !!w.map?.move && (() => { const mv = w.map.move(w.x, w.y, w.z || 0, w.x + 10 * a, w.y + 10 * b); return !mv || Math.hypot(mv.x - w.x - 10 * a, mv.y - w.y - 10 * b) > 4; })();
  for (const m of list || []) {
    const dx = m.x - w.x, dy = m.y - w.y, d = Math.hypot(dx, dy), cos = d ? (dx * a + dy * b) / d : 0;
    if (d >= bd || d < 1 || Math.abs((m.z || 0) - (w.z || 0)) > 16) continue;
    const ok = (d <= COUNTER_REACH && cos >= 0.8) || (facingWall && d <= COUNTER_FACE && cos >= 0.2);
    if (ok && wallBetween(w, m)) { best = m; bd = d; }
  }
  return best;
}
function wallBetween(w, m) {
  if (!w.map?.move) return false;
  const d = Math.hypot(m.x - w.x, m.y - w.y), ux = (m.x - w.x) / d, uy = (m.y - w.y) / d;
  let x = w.x, y = w.y, z = w.z || 0;
  for (let t = 2; t < d - 8; t += 2) { // up to the person's own body
    const mv = w.map.move(x, y, z, w.x + ux * t, w.y + uy * t);
    if (!mv || Math.hypot(mv.x - (w.x + ux * t), mv.y - (w.y + uy * t)) > 1.5) return true;
    x = mv.x; y = mv.y; z = mv.z;
  }
  return false;
}
// The shop (app-drawn panel; the stock, prices and every message from the ROM): Up / Down pick, A buy ("…? Are you sure?"),
// R the description, B leave ("Leaving already?"). Only SubChips are sold (owner).
export function openShop(w, ow, m) {
  const S = ow.shop?.(m.shop); if (!S) return false;
  const items = S.items.filter(i => i.kind === 1 && SUBCHIPS.includes(i.id));
  w.shop = { S, items, cursor: 0, msg: null, line: S.say(0)[0] || [], desc: id => ow.subchips?.describe(id), col: 0, t: 0, closing: 0 };
  return true;
}
export function shopInput(w, k) {
  const sh = w.shop; if (!sh) return;
  if (sh.col < SHOP_COL || sh.closing) return; // sliding in or out
  if (sh.msg) { msgInput(sh, k); return; }
  const S = sh.S, it = sh.items[sh.cursor], C = (w.sub ||= createSubChips());
  if (k === 'up' && sh.items.length) sh.cursor = (sh.cursor + sh.items.length - 1) % sh.items.length;
  else if (k === 'down' && sh.items.length) sh.cursor = (sh.cursor + 1) % sh.items.length;
  else if (k === 'r' && it) sh.line = sh.desc?.(it.id) || sh.line;
  else if (k === 'b') say(sh, S.say(2), null, { yes: () => say(sh, S.say(3), () => { sh.closing = 1; }), no: () => { sh.line = S.say(1)[0] || sh.line; } });
  else if (k === 'a' && it) say(sh, S.say(4, it.id), null, { yes: () => {
    if ((w.zenny || 0) < it.price) return say(sh, S.say(8));
    if (C.have[it.id] >= C.max) return say(sh, S.say(9));
    w.zenny -= it.price; C.have[it.id]++; say(sh, S.say(6, it.id), () => { sh.line = S.say(1)[0] || sh.line; });
  } });
}
// The shop's opening and closing (ShopControl states 1 / 3): the screen fades in from black over 12 frames (SetScreenFade 8,
// 0xC) while the list window slides in from the left 2 tiles a frame (column [r5+8] − 21, sub_8047800) and the ZENNY box
// from the right (column 42 − [r5+8], sub_80478D4) until [r5+8] = 21; leaving slides them back out, waits 16 frames and
// fades to black (0xC, 0xC). The backdrop's BG offsets go down by 1 a frame on both axes (sub_8047134).
export const SHOP_COL = 21, SHOP_FADE = 12;
export function stepShop(w) {
  const sh = w.shop; if (!sh) return;
  sh.t++;
  if (!sh.closing) { sh.col = Math.min(SHOP_COL, sh.col + 2); return; }
  if (sh.col > 0) { sh.col = Math.max(0, sh.col - 2); return; }
  if (++sh.closing > 16 + SHOP_FADE) w.shop = null;
}
export function drawShop(g, bank, w, T, ow = {}) {
  const sh = w.shop; if (!sh) return;
  const G = ow.shopScreen;
  if (G) { // the game's shop screen: its backdrop, the item list window and the ZENNY box
    const t = sh.t ?? w.t, ox = t % 256, oy = t % 256, col = sh.col ?? SHOP_COL, lx = (col - SHOP_COL) * 8, zx = (42 - col) * 8;
    for (let y = oy - 256; y < 160; y += 256) for (let x = ox - 256; x < 240; x += 256) g.drawImage(G.backdrop, x, y);
    g.drawImage(G.list, lx, 0); g.drawImage(G.zenny, zx, 0);
    { const z = `${w.zenny || 0}z`, inner = G.zenny.width - 17, tw = bank?.menus?.status?.text?.('bold', z)?.width ?? z.length * 7; fitText(g, bank, z, zx + 7 + Math.max(0, inner - tw), 18, inner); } // right-aligned inside the ZENNY box
    const C = w.sub || {};
    sh.items.forEach((it, i) => { const y = 12 + 16 * i; worldText(g, bank, T?.name(it.id) || '', lx + 16, y); worldText(g, bank, `${it.price}z`, lx + 92, y); worldText(g, bank, String(C.have?.[it.id] | 0), lx + 148, y); });
    if (sh.items.length && col === SHOP_COL) { const cy = 18 + 16 * sh.cursor; g.fillStyle = '#f8f8f8'; g.strokeStyle = '#183048'; g.beginPath(); g.moveTo(5, cy - 4); g.lineTo(10, cy); g.lineTo(5, cy + 4); g.closePath(); g.fill(); g.stroke(); }
    drawChat(g, bank, ow, sh.msg || { pages: [sh.line], i: 0 }, sh.S.mugshot != null ? ow.objectSprite?.(8, sh.S.mugshot, 0) : null);
    const fade = sh.closing ? Math.max(0, sh.closing - 16) / SHOP_FADE : 1 - Math.min(1, (sh.t ?? SHOP_FADE) / SHOP_FADE);
    if (fade > 0) { g.fillStyle = `rgba(0,0,0,${Math.min(1, fade)})`; g.fillRect(0, 0, 240, 160); }
    return;
  }
  const C = w.sub || {}, box = (x, y, wd, h) => { g.fillStyle = 'rgba(8,16,40,0.9)'; g.fillRect(x, y, wd, h); g.strokeStyle = '#7fd8ff'; g.strokeRect(x + 0.5, y + 0.5, wd - 1, h - 1); };
  box(8, 6, 224, 20 + 12 * Math.max(1, sh.items.length));
  worldText(g, bank, `${w.zenny || 0}z`, 160, 10);
  sh.items.forEach((it, i) => { const y = 22 + 12 * i; worldText(g, bank, T?.name(it.id) || '', 24, y); worldText(g, bank, `${it.price}z`, 120, y); worldText(g, bank, `${C.have?.[it.id] | 0}/${C.max ?? 4}`, 190, y); });
  if (sh.items.length) { const cy = 27 + 12 * sh.cursor; g.fillStyle = '#f8d030'; g.beginPath(); g.moveTo(14, cy - 4); g.lineTo(19, cy); g.lineTo(14, cy + 4); g.closePath(); g.fill(); }
  drawMsg(g, bank, sh.msg || { pages: [sh.line], i: 0 });
}

// SubChips carried (saved with the game): counts by item, the carry limit (SubMem), and what's running.
export function createSubChips(saved) {
  return { have: Object.fromEntries(SUBCHIPS.map(id => [id, Math.max(0, saved?.have?.[id] | 0)])), max: saved?.max ?? SUB_RULES.start, sneak: 0, loc: 0, locBattle: null, untrap: false, unlock: false, last: null };
}
const page = (pages, i = 0) => pages[i] || [];
// A message: pages of lines from the ROM, read one at a time with A / B; `ask` puts the game's Yes / No on its last page;
// `then` runs once it is read.
export function say(w, pages, then = null, ask = null) { w.msg = { pages: pages.filter(p => p.length), i: 0, then, ask, sel: 0 }; if (!w.msg.pages.length) { w.msg = null; then?.(); } }
// A / B / left / right while a message is up. Returns true when it was read through.
export function msgInput(w, k) {
  const M = w.msg; if (!M) return false;
  if (M.ask && M.i === M.pages.length - 1) {
    if (k === 'left' || k === 'right') { M.sel ^= 1; return false; }
    if (k === 'b') { w.msg = null; M.ask.no?.(); return true; }
    if (k === 'a') { w.msg = null; (M.sel ? M.ask.no : M.ask.yes)?.(); return true; }
    return false;
  }
  if (k === 'b' && M.bClose) { w.msg = null; M.cancel?.(); return true; } // F90 / F91: B closes a partner hint or a mail before its end
  if (k !== 'a' && k !== 'b') return false;
  if (++M.i < M.pages.length) return false;
  w.msg = null; M.then?.(); return true;
}
// A pressed: the nearest untaken mystery data within reach is opened. Returns true if there was one.
export function takeMystery(w, T) {
  let best = null, bd = MD_REACH;
  for (const m of w.md || []) { if (m.taken) continue; const d = Math.hypot(m.x - w.x, m.y - w.y); if (d <= bd) { best = m; bd = d; } }
  if (!best || !T) return !!best;
  const S = (w.sub ||= createSubChips()), R = best.reward || { item: SUB.mini };
  const take = () => { best.taken = true; if (best.type !== 'green') (w.taken ||= new Set()).add(best.key ?? best.flag); };
  const give = (before = []) => {
    if (R.zenny) { take(); w.zenny = Math.min(ZENNY_MAX, (w.zenny || 0) + R.zenny); return say(w, [...before, ...T.mystery(27, 0, R.zenny)]); }
    if (R.submem) { take(); S.max++; return say(w, [...before, ...T.mystery(107, SUBMEM)]); }
    if (S.have[R.item] >= S.max) return say(w, [...before, ...T.mystery(16, R.item)]); // "Too many": it stays
    take(); S.have[R.item]++; say(w, [...before, ...T.mystery(17, R.item)]);
  };
  if (best.type === 'purple') {
    if (S.unlock) { S.unlock = false; return give(T.mystery(8, SUB.unlock)); }
    const locked = T.mystery(5, SUB.unlock);
    if (!S.have[SUB.unlock]) return say(w, [page(locked)]);
    return say(w, locked, null, { yes: () => { S.have[SUB.unlock]--; give(T.mystery(8, SUB.unlock)); } });
  }
  if (R.trapped) {
    const acc = T.mystery(54, SUB.untrap);
    if (S.untrap) { S.untrap = false; return give(acc); }
    take(); // the game sets its flag before the battle
    return say(w, [page(acc), ...T.mystery(57)], () => { const L = w.pool?.length ? w.pool : [mapEncounters(w.group, w.mapNo)].filter(x => x.length); const E = pickEncounter(L); if (E) { S.last = E; w.battle = E; } });
  }
  give();
  return true;
}
// Using a SubChip from the PET's SubChip menu (sub_81245D4 and its six handlers). Returns what the menu should do:
// { pages } a message, { ask, yes } confirm first, { heal } fill HP, { close } leave the menu.
export function useSubChip(w, id, T, maxHp) {
  const S = (w.sub ||= createSubChips());
  if (!S.have[id]) return null;
  const hp = w.hp ?? maxHp, inUse = { pages: T.menu(11, id) }, ask = yes => ({ ask: T.menu(7, id), yes });
  if (id === SUB.mini || id === SUB.full) {
    if (hp >= maxHp) return { pages: T.menu(6) };
    return ask(() => { S.have[id]--; return { heal: id === SUB.mini ? SUB_RULES.miniHeal : maxHp, then: T.menu(id === SUB.mini ? 8 : 9, id) }; });
  }
  if (id === SUB.sneak) return S.sneak > 0 ? inUse : ask(() => { S.have[id]--; S.sneak = SUB_RULES.timer; return { pages: T.menu(10, id) }; });
  if (id === SUB.untrap) return S.untrap ? inUse : ask(() => { S.have[id]--; S.untrap = true; return { pages: T.menu(10, id) }; });
  if (id === SUB.loc) {
    if (S.loc > 0) return inUse;
    if (!S.last) return { pages: T.menu(13) };
    return ask(() => { S.have[id]--; S.loc = SUB_RULES.timer; S.locBattle = S.last; return { pages: T.menu(10, id) }; });
  }
  if (id === SUB.unlock) { // the game asks for locked data nearby (sub_809F9BE); the app takes any locked data on this map
    if (S.unlock) return inUse;
    if (!(w.md || []).some(m => m.type === 'purple' && !m.taken)) return { pages: T.menu(12) };
    return ask(() => { S.have[id]--; S.unlock = true; return { pages: T.menu(10, id), close: true }; });
  }
  return null;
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
  // BN6 Central Area 1's walkway to its Lan's HP pad carries trigger 6, a walk-off link (type 0) back into the same map at
  // its far end. The game closes it: a warp n is skipped while EVENT_16F0 + n is set (0x8005900), and the map's on-enter
  // script (0x8071F18) always sets EVENT_16F6. Read as: a walk-off link into its own map stays closed (the only one in the
  // merged net; owner report 8 Dec 2026).
  if (typeof idx !== 'string' && d.type === 0 && d.group === w.group && d.map === w.mapNo) return null;
  if (!ow.nets) return NET_GROUPS.includes(d.group) && ow.map(d.group, d.map) ? d : null;
  const from = { game: d.game && typeof idx === 'string' ? d.game : w.game || 'bn6', group: w.group, map: w.mapNo };
  return resolveDest(ow, d.game ? { ...from, game: d.game } : from, { group: d.group, map: d.map, x: d.x, y: d.y, z: d.z, dir: d.dir });
}
// MegaMan arrives at a warp's destination: the new map, his place, height and facing; its mystery data placed.
export function arrive(w, ow, d) {
  const game = d.game || w.game || 'bn6', net = ow.nets?.[game] || ow, map = net.map(d.group, d.map);
  Object.assign(w, { map, net, game, group: d.group, mapNo: d.map, x: d.x, y: d.y, dir: d.dir & 7, anim: d.dir & 7, frame: 0, frameT: 0, moving: false, warp: 0, belt: null });
  w.z = map.floorAt?.(d.x, d.y, d.z ?? 0) ?? d.z ?? 0;
  w.links = [...(net.appLinks?.(d.group, d.map) || []), ...(ow.nets ? gateways(ow, game, d.group, d.map) : []), ...(ow.nets ? homeLinks(ow, w, game, d.group, d.map) : []), ...(ow.nets ? compLinks(ow, game, d.group, d.map) : [])];
  w.blocks = homeBlocks(w, game, d.group, d.map, ow.nets ? ow : null); const H = homeAt(game, d.group, d.map); w.home = H?.id || null; // homepages for sale here; a bought homepage (no battles)
  w.homeSign = H && ow.nets ? homeSign(ow, game, d.group, d.map) : null;
  w.pads = warpPads(map, net.warps(d.group, d.map), game);
  w.padMarks = ow.nets ? homeLinkMarks(map, net.warps(d.group, d.map), game, d.group, d.map) : [];
  w.trig = appLinkAt(w) || map.triggerAt?.(w.x, w.y, w.z); // arriving on a warp does not set it off
  // a spot the app's floor test doesn't find (4 BN4 green spots) is left out; a green one picks among the rest (app choice)
  const mdList = (net.mystery?.(d.group, d.map) || []).map(m => { const keep = m.places.map(p => !map.floorAt || map.floorAt(...p) !== null); return keep.every(Boolean) ? m : { ...m, places: m.places.filter((_, i) => keep[i]), weights: m.weights?.filter((_, i) => keep[i]) }; }).filter(m => m.places.length);
  w.md = placeMystery(mdList, w.taken || new Set(), Math.random, game);
  w.merchants = ow.nets ? merchantsFor(ow, game, d.group, d.map, map) : [];
  w.objs = (net.objects?.(d.group, d.map) || []).map(o => ({ ...o, z: o.floor ? map.floorAt?.(o.x, o.y, o.z) ?? o.z : o.z, decal: o.floor && o.z <= -64 })); // the map's own decor objects (BN6)
  placeNavis(w, ow);
  w.enc = net.encounters || w.enc; w.pool = ow.nets ? encounterPool(game, d.group, d.map) : null; w.beltTable = net.belts || null;
  w.area = ow.nets ? (w.home && HOMES.find(h => h.id === w.home) ? homeName(w, HOMES.find(h => h.id === w.home)) : areaName(game, d.group, d.map)) : null; // a homepage shows its own name (or its nickname)
  w.count = w.checked = 0;
}

// App-made link pads (data/registry.json appLinks): where the game joins two parts of a map with something the app does not
// draw yet. Standing on the pad's cell is a warp named 'app:<n>'; the pad is drawn as a marked ring (app-drawn).
export function appLinkAt(w) {
  // the whole drawn diamond counts (±8 map units around its centre, plus a little), so walking across it at any angle takes it
  const i = (w.links || []).findIndex(L => Math.abs(w.x - L.x) <= 10 && Math.abs(w.y - L.y) <= 10 && Math.abs((w.z || 0) - L.z) <= 8);
  return i < 0 ? 0 : 'app:' + i;
}
// The gateways' pad (owner, 8 Dec 2026): BN6 Central Area 1's homepage link pad (the one by Lan's HP warp), cut out of that
// map — its two layers and its palette animations (the house icon cycles its colours) — inside an oval round the pad and
// a box round the icon; drawn on the floor under everyone.
export const GATE_PAD = { game: 'bn6', group: 0x90, map: 0, x: -364, y: -52, z: 0 };
const PAD_CACHE = new Map();
export function gatePad(ow, t) {
  const P = GATE_PAD, M = ow?.nets?.[P.game]?.map(P.group, P.map); if (!M?.canvas0 || typeof document === 'undefined') return null;
  const [sx, sy] = M.screen(P.x, P.y, P.z), X = Math.round(sx) - 40, Y = Math.round(sy) - 28;
  const anims = (M.palAnims || []).filter(A => { const c = A.canvas(0); return A.x < X + 80 && A.x + c.width > X && A.y < Y + 56 && A.y + c.height > Y; });
  const key = anims.map(A => A.step(t)).join(','); if (PAD_CACHE.has(key)) return PAD_CACHE.get(key);
  const c = document.createElement('canvas'); c.width = 80; c.height = 56; const q = c.getContext('2d');
  q.save(); q.beginPath(); q.ellipse(40, 37, 28, 14, 0, 0, Math.PI * 2); q.rect(27, 12, 26, 26); q.clip();
  // F110 (21 Dec 2026): the pad and its icon are all on the top layer; the bottom layer is Central Area 1's own cyan floor,
  // which showed as a blue box behind the icon and a stray rim on every other map. Only the top layer and its animations.
  if (M.canvas1) q.drawImage(M.canvas1, X, Y, 80, 56, 0, 0, 80, 56); else q.drawImage(M.canvas0, X, Y, 80, 56, 0, 0, 80, 56);
  for (const A of anims) q.drawImage(A.canvas(t), A.x - X, A.y - Y);
  q.restore();
  const out = { canvas: c, originX: 40, originY: 37 }; PAD_CACHE.set(key, out); return out;
}
export function drawAppLinks(g, w, cx, cy, ow) {
  for (const P of w.padMarks || []) { const GP = gatePad(ow, w.t); if (!GP) break; const [x, y] = w.map.screen(P.x, P.y, P.z), px = Math.round(x - cx + 120), py = Math.round(y - cy + 80); if (px > -40 && px < 280 && py > -30 && py < 190) g.drawImage(GP.canvas, px - GP.originX, py - GP.originY); }
  for (const L of w.links || []) {
    const [x, y] = w.map.screen(L.x, L.y, L.z), px = Math.round(x - cx + 120), py = Math.round(y - cy + 80), a = 0.65 + 0.3 * Math.sin(w.t / 6);
    if (px < -40 || px > 280 || py < -30 || py > 190) continue;
    const D = L.design && ow?.nets?.[L.design.game]?.objectSprite?.(7, L.design.sprite, L.design.anim, 0); // a portal square (src/ui/homes.mjs)
    if (D?.length) { const f = frameAt(D, w.t); g.drawImage(f.canvas, px - f.originX, py - f.originY);
      /* no name over the link: the games don't show one (owner, 9 Dec 2026) */
      continue; }
    const GP = gatePad(ow, w.t); // a gateway: the BN6 homepage link pad, its destination's name above it
    if (GP) { g.drawImage(GP.canvas, px - GP.originX, py - GP.originY);
      /* no name over the link: the games don't show one (owner, 9 Dec 2026) */
      continue; }
    // without BN6's Central Area 1: a cyan double diamond (app-drawn), its destination's name above it
    g.fillStyle = `rgba(64,224,255,${0.15 + 0.1 * Math.sin(w.t / 6)})`; g.strokeStyle = `rgba(64,224,255,${a})`; g.lineWidth = 2;
    g.beginPath(); g.moveTo(px - 16, py); g.lineTo(px, py - 8); g.lineTo(px + 16, py); g.lineTo(px, py + 8); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = `rgba(255,255,255,${a * 0.7})`; g.lineWidth = 1; g.beginPath(); g.moveTo(px - 9, py); g.lineTo(px, py - 4.5); g.lineTo(px + 9, py); g.lineTo(px, py + 4.5); g.closePath(); g.stroke();
    /* no name over the link: the games don't show one (owner, 9 Dec 2026) */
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
