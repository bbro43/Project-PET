// Cyberworld mode (owner, 2 Dec 2026), step 1: BN6 Central Area 1 from the ROM, MegaMan's overworld sprite walking it
// with the D-pad (B held to run, as in the game). Random encounters, mystery data, boss Navis, the other areas and the
// BN4 / BN5 maps come in the next steps.
import { OW_MOVE } from '../rom/overworld.mjs';
import ENC from '../../data/bn6-encounters.mjs';
import { PLAYABLE_FAMILIES } from '../battle/viruses.mjs';

const DIRS = { 'up': 0, 'up,right': 1, 'right': 2, 'down,right': 3, 'down': 4, 'down,left': 5, 'left': 6, 'up,left': 7 };
export function directionOf(held) {
  const v = held.has('up') && !held.has('down') ? 'up' : held.has('down') && !held.has('up') ? 'down' : '';
  const h = held.has('right') && !held.has('left') ? 'right' : held.has('left') && !held.has('right') ? 'left' : '';
  return DIRS[[v, h].filter(Boolean).join(',')] ?? null;
}

export function createWorld(ow, where = { group: 0x90, map: 0, x: 0, y: 0, dir: 4 }) {
  const map = ow.map(where.group, where.map);
  return { map, group: where.group, mapNo: where.map, x: where.x, y: where.y, dir: where.dir, moving: false, run: false, t: 0, anim: where.dir, flip: OW_MOVE.walk[where.dir][1], frame: 0, frameT: 0, frameTicks: 4, count: 0, checked: 0, hp: where.hp ?? null };
}

// One game frame. Moves along the direction's step if the destination is walkable; against a wall, tries each axis alone
// so MegaMan slides along it (app choice; the game's own wall tests are per line).
export function stepWorld(w, held) {
  const d = directionOf(held); w.t++;
  w.run = held.has('b'); w.moving = false;
  if (d !== null) {
    w.dir = d;
    const [, , dx, dy] = OW_MOVE[w.run ? 'run' : 'walk'][d];
    const ok = (x, y) => w.map.walkable(x, y);
    if (ok(w.x + dx, w.y + dy)) { w.x += dx; w.y += dy; w.moving = true; }
    else if (dx && ok(w.x + dx, w.y)) { w.x += dx; w.moving = true; }
    else if (dy && ok(w.x, w.y + dy)) { w.y += dy; w.moving = true; }
  }
  if (w.moving && w.enc) { // sub_80AA4C0
    w.count++;
    if (w.count - w.checked >= 0x40) {
      w.checked = w.count;
      const cls = w.enc.cls(w.group, w.mapNo), list = mapEncounters(w.group, w.mapNo);
      if (cls !== 7 && list.length && (rng() & 0x1F) < w.enc.rate(w.count, cls)) { w.count = w.checked = 0; w.battle = list[Math.floor(rng() / 0x100000000 * list.length)]; }
    }
  }
  const [anim, flip] = w.moving ? OW_MOVE[w.run ? 'run' : 'walk'][w.dir] : [w.dir, OW_MOVE.walk[w.dir][1]];
  if (anim !== w.anim) { w.anim = anim; w.flip = flip; w.frame = 0; w.frameT = 0; }
  else if (++w.frameT >= w.frameTicks) { w.frame++; w.frameT = 0; }
}

export function drawWorld(g, w, ow, bank, maxHp) {
  const [sx, sy] = w.map.screen(w.x, w.y);
  const cx = Math.round(Math.max(120, Math.min(w.map.width - 120, sx))), cy = Math.round(Math.max(80, Math.min(w.map.height - 80, sy)));
  g.fillStyle = '#04122a'; g.fillRect(0, 0, 240, 160);
  g.drawImage(w.map.canvas, cx - 120, cy - 80, 240, 160, 0, 0, 240, 160);
  const frames = ow.megaman(w.anim), f = frames[w.frame % frames.length]; if (!f) return;
  w.frameTicks = f.ticks || 4;
  const px = Math.round(sx - cx + 120), py = Math.round(sy - cy + 80);
  if (w.flip) { g.save(); g.translate(px, py); g.scale(-1, 1); g.drawImage(f.canvas, -f.originX, -f.originY); g.restore(); }
  else g.drawImage(f.canvas, px - f.originX, py - f.originY);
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
