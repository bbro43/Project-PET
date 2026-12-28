// Panel types (BN6). The field is 6×3; x 0–2 is MegaMan's area, 3–5 the enemy area.
// Behaviour and timings: data/rules.mjs PANELS (each with confidence).
import { PANELS } from '../../data/rules.mjs';

const P = PANELS;
export const PANEL_TYPES = ['normal', 'cracked', 'broken', 'poison', 'holy', 'grass', 'ice', 'volcano', 'magnet', 'sea', 'metal', 'sand', 'lava', 'darkhole']; // magnet, sea: BN5; metal, sand, lava, darkhole (type 0xB, flags 0x10010 like a normal panel): BN4
export const FIELDS = ['normal', 'cracked', 'grass', 'ice', 'holy', 'poison', 'volcano', 'sea', 'magnet', 'metal', 'sand', 'lava', 'mixed'];

// Field presets for the battle menu (not canonical stage layouts).
export function createPanels(field = 'normal', rng = Math.random) {
  const grid = Array.from({ length: 3 }, () => Array.from({ length: 6 }, (_, x) => ({ type: 'normal', t: 0, occ: false, side: x < 3 ? 'p' : 'e' })));
  const set = (x, y, type) => { grid[y][x].type = type; };
  if (['cracked', 'grass', 'ice', 'holy'].includes(field)) for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) set(x, y, field);
  if (field === 'metal') for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) set(x, y, field); // BN4
  if (field === 'sand') for (let y = 0; y < 3; y++) for (const x of [1, 4, 5]) set(x, y, field); // BN4
  if (field === 'sea') for (let y = 0; y < 3; y++) for (const x of [0, 2, 3, 5]) set(x, y, field); // BN5
  if (field === 'magnet') for (const [x, y] of [[0, 0], [2, 0], [3, 0], [5, 0], [0, 2], [2, 2], [3, 2], [5, 2]]) set(x, y, field); // BN5 t4 0x19's eight (byte table 0x80E2430)
  if (field === 'lava') for (let y = 0; y < 3; y++) { set(1, y, field); set(4, y, field); } // BN4
  if (field === 'poison' || field === 'volcano') for (let y = 0; y < 3; y++) { set(1, y, field); set(4, y, field); } // each side's middle column
  if (field === 'mixed') {
    const kinds = ['cracked', 'poison', 'holy', 'grass', 'ice', 'volcano', 'sea', 'magnet', 'metal', 'sand', 'lava'];
    for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) if (!(x === 1 && y === 1) && rng() < 0.5) set(x, y, kinds[Math.floor(rng() * kinds.length)]);
  }
  return grid;
}

export const panelAt = (s, x, y) => s.panels?.[y]?.[x];
export const panelType = (s, x, y) => panelAt(s, x, y)?.type ?? 'normal';
export const standable = (s, x, y) => panelType(s, x, y) !== 'broken';
// Whose area a panel is in ('p' MegaMan, 'e' enemy). Stolen panels change side (AreaGrab).
export const sideAt = (s, x, y) => panelAt(s, x, y)?.side ?? (x < 3 ? 'p' : 'e');

export function setPanel(s, x, y, type, { revert = 0 } = {}) {
  const c = panelAt(s, x, y);
  if (!c) return;
  c.type = type; c.t = 0; c.revert = revert || 0; // revert: frames until it goes back to normal (0 = it stays)
}

const occupied = (s, x, y) => (s.player.x === x && s.player.y === y && s.player.hp > 0) || s.enemies.some(e => e.hp > 0 && !e.airborne && (e.cells ? e.cells.some(c => c[0] === x && c[1] === y) : e.racing ? e.racing[0] === x && e.racing[1] === y : e.x === x && e.y === y)); // racing: BN1 SharkMan's fin on its way counts on the panel it left (navis1.mjs)

// object_crackPanel: a panel cracks; a cracked one with nobody on it breaks.
export function crackPanel(s, x, y) {
  const c = panelAt(s, x, y);
  if (!c || c.type === 'broken' || c.type === 'metal') return false; // BN4 metal: type flag 0x20000 (0x8009AEC)
  if (c.type !== 'cracked') { c.type = 'cracked'; c.t = 0; c.occ = occupied(s, x, y); return true; }
  if (occupied(s, x, y)) return false;
  c.type = 'broken'; c.t = 0; s.effects.push({ kind: 'panelbreak', x, y, t: 0 });
  return true;
}

// object_breakPanel: broken if empty, otherwise cracked.
export function breakPanel(s, x, y) {
  const c = panelAt(s, x, y);
  if (!c || c.type === 'broken' || c.type === 'metal') return false;
  if (occupied(s, x, y)) { c.type = 'cracked'; c.t = 0; c.occ = true; return true; }
  c.type = 'broken'; c.t = 0; s.effects.push({ kind: 'panelbreak', x, y, t: 0 });
  return true;
}

// Damage taken by someone standing on (x, y), after panel rules. Also applies the
// panel changes an elemental hit causes. Returns { damage, freeze }.
export function panelHit(s, x, y, damage, element) {
  const c = panelAt(s, x, y);
  let freeze = 0;
  if (!c) return { damage, freeze };
  if (c.type === 'grass' && element === 'fire') { damage *= 2; setPanel(s, x, y, 'normal'); }
  else if (c.type === 'ice' && element === 'aqua') { freeze = P.iceFreeze.value; setPanel(s, x, y, 'normal'); }
  else if (c.type === 'volcano' && element === 'aqua') setPanel(s, x, y, 'normal');
  if (c.type === 'holy') damage = (damage + 1) >> 1;
  return { damage, freeze };
}

// Per-frame panel update. hurt(target, damage) applies non-flinching damage (poison);
// erupt(x, y) is called when a volcano panel starts an eruption.
export function stepPanels(s, { hurtPlayer, hurtEnemy }) {
  if (!s.panels) return;
  const p = s.player;
  s.volcanoClock = (s.volcanoClock ?? P.volcanoCycle.value) - 1;
  if (s.volcanoClock <= 0) s.volcanoClock = P.volcanoCycle.value;
  const float = s.navi?.floatShoes; // FlotShoe: MegaMan floats, so stepping off a cracked panel doesn't break it
  for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) {
    const c = s.panels[y][x], occ = float && p.x === x && p.y === y ? s.enemies.some(e => e.hp > 0 && !e.airborne && e.x === x && e.y === y) : occupied(s, x, y);
    c.t++;
    if (c.revert && c.t >= c.revert) { c.type = 'normal'; c.t = 0; c.revert = 0; } // a timed change (Patch Card parts) wears off
    if (c.type === 'cracked') { if (c.occ && !occ) { c.type = 'broken'; c.t = 0; s.effects.push({ kind: 'panelbreak', x, y, t: 0 }); } }
    else if (c.type === 'broken') { if (c.t >= P.brokenRepair.value) { c.type = 'normal'; c.t = 0; } }
    else if (c.type.startsWith('road')) { if (c.t >= P.roadRevert.value) { c.type = 'normal'; c.t = 0; } } // roads go back after 1800 frames
    else if (c.type === 'volcano') {
      const due = x <= 2 ? P.volcanoCycle.value : P.volcanoCycle.value / 2;
      if (s.volcanoClock === due) s.hazards.push({ kind: 'volcano', x, y, start: s.tick, hit: s.tick + P.volcanoEruption.value.warn, until: s.tick + P.volcanoEruption.value.warn + P.volcanoEruption.value.burn, damage: P.volcanoEruption.value.damage, done: [] });
    }
    c.occ = occ;
  }
  // poison: 1 HP every 7 frames while standing on it
  const poisoned = o => { o.poisonT = (o.poisonT ?? P.poisonTicks.value - 1) - 1; if (o.poisonT < 0) { o.poisonT = P.poisonTicks.value - 1; return true; } return false; };
  if (p.hp > 0 && p.state !== 'vanish' && !float && panelType(s, p.x, p.y) === 'poison') { if (poisoned(p)) hurtPlayer(1); } else p.poisonT = undefined;
  // sea (BN5): a fire-element body standing in it takes 50 and the water's gone (0x8016EB4)
  const fireBody = s.form?.element === 'fire';
  if (p.hp > 0 && fireBody && !float && p.state !== 'vanish' && panelType(s, p.x, p.y) === 'sea' && !(p.invuln > 0)) { hurtPlayer(P.seaFire.value * 2); setPanel(s, p.x, p.y, 'normal'); s.effects.push({ kind: 'puff', x: p.x, y: p.y, t: 0 }); }
  for (const e of s.enemies) {
    if (e.hp <= 0 || e.airborne || e.kind === 'coil' || e.racing) continue;
    const t = panelType(s, e.x, e.y);
    if (t === 'sea' && e.element === 'fire') { hurtEnemy(e, P.seaFire.value * 2); setPanel(s, e.x, e.y, 'normal'); s.effects.push({ kind: 'puff', x: e.x, y: e.y, t: 0 }); continue; }
    const key = e.x * 8 + e.y; if (e.lastPanel !== key) { // arriving on a panel (object flag 1<<19)
      if (e.lastPanel != null && t === 'sea' && e.element !== 'aqua') e.immobile = Math.max(e.immobile || 0, P.seaHold.value);
      if (e.lastPanel != null && t === 'magnet') { const dx = Math.sign(e.x - (e.lastPanel >> 3)), dy = Math.sign(e.y - (e.lastPanel & 7)); magnetPush(s, e, dx, dy, (x, y) => x >= 0 && x <= 5 && y >= 0 && y < 3 && sideAt(s, x, y) === sideAt(s, e.x, e.y) && standable(s, x, y) && !occupied(s, x, y)); }
      e.lastPanel = e.x * 8 + e.y;
    }
    if (t === 'poison') { if (poisoned(e)) hurtEnemy(e, 1); } else e.poisonT = undefined;
    if (t === 'grass' && e.element === 'wood' && e.hp < e.maxHp) {
      const g = P.grassHeal.value;
      if (s.tick % (e.hp <= g.lowHp ? g.lowHpTicks : g.ticks) === 0) e.hp = Math.min(e.maxHp, e.hp + 1);
    }
  }
}

// Magnet panel (BN5 type 5, 0x8017216): pushed one more panel, trying the move's own direction first (byte table 0x800C920).
// dx is in screen terms for MegaMan's side; for the enemy side "forward" is −x (object_getEnemyDirection).
const DIR_V = { 1: [1, 0], 2: [-1, 0], 3: [0, -1], 4: [0, 1] };
export function magnetDirs(dx, dy, facing = 1) {
  const d = dy < 0 ? 3 : dy > 0 ? 4 : dx * facing < 0 ? 2 : 1;
  return P.magnetOrder.value[d].map(k => [DIR_V[k][0] * facing, DIR_V[k][1]]);
}
export function magnetPush(s, o, dx, dy, ok) {
  const facing = sideAt(s, o.x, o.y) === 'p' ? 1 : -1;
  for (const [mx, my] of magnetDirs(dx, dy, facing)) if (ok(o.x + mx, o.y + my)) { o.x += mx; o.y += my; o.drawX = o.x; o.drawY = o.y; o.lastPanel = o.x * 8 + o.y; return [mx, my]; }
  return null;
}
