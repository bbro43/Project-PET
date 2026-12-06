// BN4 virus chips. At battle start (0x80F576C) every enemy rolls one of the 16 entries of its version's chip table
// (0x80F8A80, data/bn4-viruses.mjs `chips`); the last enemy whose roll is a chip keeps it ([0x2A]), the others get none.
// Its family's check (VolGear 0x80B63AA, Billy 0x80B973A, Dharma 0x80B9D84, Boomer 0x80BAAB8, Gaia 0x80BB35C, Walla 0x80BE9EE)
// then uses it once the battle clock (0x8007BE4) has passed the family's time for that chip, through the chip's own action
// object (t4) on the enemy side: time stop, dim, chip name, the effect, undim (the BN6 special-chip sequence).
// Shared families (Mettaur, Lark, …) follow the newer game, so their BN4 chips are not used here.
// BN5 works the same way (0x810F9E0 at battle start: table by enemy, data/bn5-viruses.mjs `chips`; [0x2A] the chip, [0x1A] its
// uses; each family's check 0x800D018 then the battle clock 0x8008EC6), with its own families and rules (AI.BN5VirusChips).
import BN4 from '../../data/bn4-viruses.mjs';
import BN5 from '../../data/bn5-viruses.mjs';
import { AI, STATUS_FRAMES, GRAB } from '../../data/rules.mjs';
import { standable } from './panels.mjs';

const C = () => AI.BN4VirusChips.value, C5 = () => AI.BN5VirusChips.value;
const FAMILY = BN4.families;
const cfg = e => e.game === 'bn5' ? C5() : C(); // a virus's own game's rules
const table = e => e.game === 'bn5' ? BN5.families[e.family]?.variants[e.variant]?.chips : (e.game === 'bn4' || e.family === 'Billy') ? FAMILY[e.family]?.variants[e.variant]?.chips : null;

// Battle start: one chip at most per battle (0x80F576C walks the four enemy slots; a later hit replaces an earlier one).
export function assignVirusChips(s, api) {
  if (s.v4Chips === (s.wave ?? 0)) return; s.v4Chips = s.wave ?? 0; // once a battle (each Survival wave is a battle); later summons get none
  const list = s.enemies.filter(e => e.kind !== 'coil' && e.kind !== 'navi');
  let keep = null;
  for (const e of list.slice(0, 4)) {
    const t = table(e);
    if (!t || !cfg(e).families[e.family]) continue;
    const c = t[Math.floor(api.rng() * 16)];
    if (c && c !== 'AntiNavi') keep = [e, c]; // owner, 1 Dec 2026: AntiNavi left out — its roll counts as none
  }
  for (const e of list) e.chip4 = null;
  if (keep) keep[0].chip4 = keep[1];
}

// The family's check: true when the chip goes off this frame (the family skips its decision).
export function useVirusChip(e, api) {
  const s = api.s;
  assignVirusChips(s, api);
  const name = e.chip4; if (!name || s.efreeze) return false;
  if (s.enemies.some(o => o.signal && o.red && o.hp > 0)) return false; // BN4 SignlRed: no enemy chips while it is red (0x80019B4)
  const rule = cfg(e).families[e.family]?.[name]; if (!rule) return false;
  if (rule.recov) return recover(e, api, name, rule);
  if (s.tick < rule.after) return false;
  if (rule.middleRow && e.y !== 1) return false; // Boomer 0x80BAACC: only from its middle row
  e.chip4 = null;
  run(e, api, name);
  return true;
}

// Recov80 / Recov150 (Walla 0x80BEA54): at 3/4 HP or less for 60 frames in a row, heal; the name shows without a time stop.
function recover(e, api, name, rule) {
  const s = api.s;
  if (rule.half) { if (e.hp > e.maxHp >> 1) return false; } // BN5 (Bugtank 0x8105F7E, Draggin 0x810AF00): at half HP or less, at once
  else { if (e.hp > (e.maxHp >> 1) + (e.maxHp >> 2)) { e.recovT = 0; return false; }
  e.recovT = (e.recovT || 0) + 1; if (e.recovT < 60) return false; }
  e.chip4 = null; e.hp = Math.min(e.maxHp, e.hp + rule.recov);
  s.effects.push({ kind: 'heal', x: e.x, y: e.y, t: 0 }); s.enemyName = { name, at: s.tick };
  s.events.push({ type: 'enemyChip', name, target: e.id });
  return true;
}

function run(e, api, name) {
  const s = api.s, p = s.player, T = cfg(e).timing, D = cfg(e).chips[name];
  let hold = D.hold, order = null;
  if (name === 'Geddon1') { // t4 0x1D: every solid panel but its own, shuffled, one every 8 frames
    order = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (standable(s, x, y) && !(x === e.x && y === e.y)) order.push([x, y]);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(api.rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    hold = 8 * order.length + 8;
  }
  if (name === 'MetaGel') { // BN5 t4 0x21 from the enemy side: rows shuffled, one every 0xC frames, MegaMan's front panel of each
    const rows = [0, 1, 2]; for (let i = 2; i > 0; i--) { const j = Math.floor(api.rng() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
    order = rows.map((y, k) => { let x = 5; while (x >= 0 && api.side(x, y) !== 'p') x--; return x >= 0 ? { x, y, at: D.every * (k + 1) } : null; }).filter(Boolean);
    hold = D.every * 3 + D.fall + 0x14;
  }
  const at = T.fade + T.name, len = at + hold + T.fadeOut;
  s.effects.push({ kind: 'dim', t: 0, life: len });
  s.events.push({ type: 'enemyChip', name, target: e.id });
  s.efreeze = { t: 0, len, name, nameAt: T.fade, tick: t => {
    const k = t - at;
    if (name === 'Geddon1') { if (k > 0 && k % 8 === 0 && order[k / 8 - 1]) { const [x, y] = order[k / 8 - 1]; api.crackPanel(x, y); } return; }
    if (name === 'MetaGel') { for (const q of order) if (k === q.at + D.fall) { // t3 0x45: lands, hits MegaMan there, else takes the panel
      s.effects.push({ kind: 'grabland', x: q.x, y: q.y, t: 0 });
      if (p.x === q.x && p.y === q.y) { api.hitPlayerCells([[q.x, q.y]], D.damage, {}); continue; }
      const c = s.panels[q.y][q.x]; if (c.side === 'p' && !s.enemies.some(o => o.hp > 0 && o.x === q.x && o.y === q.y)) { c.side = 'e'; c.stolenT = GRAB.returnTicks.value; }
    } return; }
    if (k !== (D.at || 0)) return;
    switch (name) {
      case 'Invis': { // t4 0x5D: flashing invisibility (sub_8010474) for 60 × its column (0x80B3C1A multiplies by its panel X, 4–6)
        const n = 60 * (e.x + 1); e.invuln = Math.max(e.invuln || 0, n);
        (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { if (e.hp <= 0 || h.t >= n) { e.hidden = false; return false; } e.hidden = !!(h.t & 2); return true; } });
        break; }
      case 'Blinder': // t4 0x23: white 10 frames, then the flash: status 0x30 on MegaMan's side
        s.effects.push({ kind: 'flash', t: 0 }); if (api.side(p.x, p.y) === 'p') p.blind = Math.max(p.blind || 0, STATUS_FRAMES[0x30]); break;
      case 'SloGauge': s.gaugeMod = { rate: 0x10, t: D.ticks }; break; // t4 0x1C: 0x1E0 frames at 0x10 a frame
      case 'Mine': mine(e, api, D); break;
      case 'TimeBomb': timeBomb(e, api, D); break;
      case 'PanlGrab': case 'AreaGrab': grab(e, api, D, name === 'AreaGrab'); break;
      case 'RockCube': { // BN5 family 0x15 sub 6 → t4 0x37 → t3 0x59: a rock cube (HP 200) on the panel ahead of it, if free
        const x = e.x - 1, y = e.y;
        if (x >= 0 && standable(s, x, y) && !s.enemies.some(o => o.hp > 0 && o.x === x && o.y === y) && !(p.x === x && p.y === y))
          api.addEnemy({ kind: 'coil', family: 'Cube', name: 'RockCube', owner: e.id, sprite: 'cubefx', anim: 'rock', palette: 0, flip: false, state: 'idle', stateT: 0, animT: 0, x, y, drawX: x, drawY: y, hp: D.hp, maxHp: D.hp, noHp: true, life: 6000 });
        break; }
      case 'AntiFire': case 'AntiWatr': case 'AntiElec': case 'AntiWood': s.virusTrap = { kind: 'element', element: D.element, damage: D.damage, name, owner: e.id }; break; // t4 0x2A: one trap a side
    }
  } };
}

function mine(e, api, D) { // t4 0x29 → sub_80CDF60: a hidden mine on a free solid panel of MegaMan's area
  const s = api.s, p = s.player, list = [];
  for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && standable(s, x, y) && !s.enemies.some(o => o.hp > 0 && o.x === x && o.y === y) && !(p.x === x && p.y === y)) list.push([x, y]);
  if (!list.length) return; const [x, y] = list[Math.floor(api.rng() * list.length)];
  (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { // goes off when MegaMan steps on it or the panel breaks
    if ((p.x === x && p.y === y) || !standable(s, x, y)) { api.hitPlayerCells([[x, y]], D.damage, {}); s.effects.push({ kind: 'blast', x, y, t: 0 }); return false; }
    return true; } });
}

function timeBomb(e, api, D) { // t4 0x27 → 0x80E4DE4: 0x80E4CC8 finds the first column from the back (table 0x80E4DE0: from 6, step −1) holding a
  // standable MegaMan panel (0x10, not 0x20); its free panels (not 0x0F8800A0) make the list, or all its MegaMan panels if none is
  // free; one at random; on a free solid panel (0x8009EAC 0x10010 / 0x0F800000) t3 0x4B (HP 50), else effect 2 and nothing
  const s = api.s, p = s.player;
  const mine = (x, y) => api.side(x, y) === 'p' && standable(s, x, y);
  const free = (x, y) => mine(x, y) && !s.enemies.some(o => o.hp > 0 && o.x === x && o.y === y) && !(p.x === x && p.y === y);
  let col = -1; for (let x = 5; x >= 0; x--) if ([0, 1, 2].some(y => mine(x, y))) { col = x; break; }
  if (col < 0) return;
  let ys = [2, 1, 0].filter(y => free(col, y)); if (!ys.length) ys = [2, 1, 0].filter(y => mine(col, y));
  const y = ys[Math.floor(api.rng() * ys.length)];
  if (!free(col, y)) { s.effects.push({ kind: 'puff', x: col, y, t: 0 }); return; }
  api.addEnemy({ kind: 'coil', family: 'TimeBomb4', name: '', owner: e.id, sprite: 'timebombfx', anim: 'idle', palette: 0, state: 'idle', stateT: 0, animT: 0, flip: true, z: 0,
    x: col, y, drawX: col, drawY: y, hp: D.hp, maxHp: D.hp, stepFn(c) { c.shot = true; // 0x80D6BF8: 60 + 60 + 60 + 30 frames, then the area of its panel's side (sound 0xBC, shake 30)
      if (c.stateT >= D.life) { const side = api.side(c.x, c.y), cells = []; for (let x = 0; x <= 5; x++) for (let yy = 0; yy < 3; yy++) if (api.side(x, yy) === side) cells.push([x, yy]);
        if (side === 'p') api.hitPlayerCells(cells, D.damage, {}); s.effects.push({ kind: 'blast', x: c.x, y: c.y, t: 0 }); s.effects.push({ kind: 'shake', t: 0, life: 30 }); c.hp = 0; return false; }
      return true; } });
}

function grab(e, api, D, column) { // t4 0x03: PanlGrab the edge panel of its row on MegaMan's side, AreaGrab his column nearest it
  const s = api.s, p = s.player;
  let cells = [];
  if (column) { let col = -1; for (let x = 5; x >= 0; x--) if ([0, 1, 2].some(y => api.side(x, y) === 'p')) { col = x; break; } if (col >= 0) cells = [0, 1, 2].map(y => [col, y]); }
  else { let x = 5; while (x >= 0 && api.side(x, e.y) !== 'p') x--; if (x >= 0) cells = [[x, e.y]]; }
  for (const [x, y] of cells) {
    s.effects.push({ kind: 'grabland', x, y, t: 0 });
    if (p.x === x && p.y === y) { api.hitPlayerCells([[x, y]], D.damage, {}); continue; }
    const c = s.panels[y][x]; if (c.side === 'p' && !s.enemies.some(o => o.hp > 0 && o.x === x && o.y === y)) { c.side = 'e'; c.stolenT = GRAB.returnTicks.value; }
  }
}
