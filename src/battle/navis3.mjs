// CPU boss Navis from BN3 (Blue / White). Stats and names: data/bn3-navis.mjs (ROM tables). AI decoded from the BN3 Blue
// code (no public disassembly; documentation/audit/2026-12-13-bn3-first-look.md and 2026-12-13-bn3-navi-ai.md). Each Navi's
// per-version numbers are its own ROM table, copied here by hand with the address.
//
// The BN3 Navi framework (0x80AD808): the object's state byte [r5+9] indexes a list — entries 0–8 are shared (flinch,
// paralysis …), 9 is the Navi's decision (re-entered as state 0x24), the rest its moves and attacks. A move (state 0x28) is
// a 3-frame fade out, the jump, a 3-frame fade in and a wait the decision passes in [r6+6].
import BN3 from '../../data/bn3-navis.mjs';
import { standable } from './panels.mjs';

export const BN3_NAVIS = ['FlashMan']; // brought in one by one (owner, 13 Dec 2026: the 15 BN3-only bosses)
export const BN3_SPRITE = { FlashMan: 'bn3flashman' };
export const bn3Stats = navi => BN3.navis[navi];

const rnd = (api, n) => Math.floor(api.rng() * n);
const pick = (list, api) => list.length ? list[rnd(api, list.length)] : null;
function setAnim(e, anim) { e.anim = anim; e.animT = 0; }
function go(e, state, anim) { e.state = state; e.stateT = -1; if (anim) setAnim(e, anim); }
const counter = (e, n) => { e.counterT = n; };
const free = (api, x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(api.s, x, y) && !api.at(x, y);
function own(api, e, test = () => true) { const out = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'e' && test(x, y) && (free(api, x, y) || api.at(x, y) === e)) out.push([x, y]); return out; }
function obj(api, e, o) { (api.s.spawning || api.s.hazards).push({ kind: 'fn', owner: e.id, t: 0, ...o }); }
function body(api, e, o) { return api.addEnemy({ kind: 'coil', family: 'NaviObject', name: '', owner: e.id, palette: 0, state: 'idle', stateT: 0, animT: 0, flash: 0, discharge: 0, flip: false, z: 0, ...o, maxHp: o.hp }); } // BN3 sprites face left, the enemy's way (owner, 13 Dec 2026): not mirrored

// The shared move (state 0x28, e.g. FlashMan 0x80B62CC): fade out 3, jump, fade in 3, then `wait`; then `after`.
function move(e, dest, wait, after) { e.dest = dest; e.moveWait = wait; e.after = after; go(e, 'fadeOut', null); }
function stepMove(e) {
  if (e.state === 'fadeOut') { e.hidden = true; if (e.stateT >= 2) { if (e.dest) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; } go(e, 'fadeIn', null); } return true; }
  if (e.state === 'fadeIn') { if (e.stateT >= 2) { e.hidden = false; go(e, 'settle', null); } return true; }
  if (e.state === 'settle') { if (e.stateT >= e.moveWait) go(e, e.after, null); return true; }
  return false;
}

// ======================= FlashMan =======================
// t1 2 (0x80B5F40), sprite 2/0. State list 0x80B5FF0: 9 decision (0x80B6030), 0xA move, 0xB shot (0x80B6440), 0xC spark
// (0x80B6578), 0xD lamps (0x80B66CA), 0xE the battle event 0xA (0x80B6814; read as his AreaGrab — candidate).
// Per-version table 0x80AE720 (12 bytes): 1 lamp wait, 2 shot damage, 3 spark damage, 4 lamp HP, 5 / 6 roam waits,
// 7 / 8 / 9 waits after shot / spark / lamps, 10 event uses, 11 shot speed (frames a panel).
const FLASH = [
  { lampWait: 120, shot: 10, spark: 15, lampHp: 5, roam: [16, 60], afterShot: 100, afterSpark: 60, afterLamps: 60, grabs: 0, speed: 15 },
  { lampWait: 90, shot: 30, spark: 45, lampHp: 20, roam: [8, 50], afterShot: 80, afterSpark: 60, afterLamps: 60, grabs: 1, speed: 12 },
  { lampWait: 60, shot: 60, spark: 90, lampHp: 40, roam: [8, 40], afterShot: 60, afterSpark: 60, afterLamps: 60, grabs: 3, speed: 9 },
  { lampWait: 30, shot: 100, spark: 150, lampHp: 100, roam: [8, 20], afterShot: 30, afterSpark: 60, afterLamps: 60, grabs: 3, speed: 6 },
];
function flashman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = FLASH[v], m = e.mem;
  m.cnt ??= 0; m.grabs ??= T.grabs; m.lamps = (m.lamps || []).filter(o => o.hp > 0 && s.enemies.includes(o));
  if (stepMove(e)) return;
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'roam2': return move(e, anyOwn(), T.roam[1], 'idle0');
    case 'idle0': e.think = 1; return go(e, 'idle', 'idle');
    case 'shot': { // 0x80B6440: animation 3 (counter window 20 at 15) for 29; animation 4 and the shot; the wait; animation 5 for 12
      const t = e.stateT;
      if (t === 0) setAnim(e, 'aim');
      if (t === 15) counter(e, 20);
      if (t === 29) { setAnim(e, 'shoot'); shot(); }
      if (t === 29 + T.afterShot) setAnim(e, 'shotEnd');
      if (t >= 29 + T.afterShot + 12) { setAnim(e, 'idle'); e.think = 1; go(e, 'idle', null); }
      return;
    }
    case 'spark': { // 0x80B6578: animation 8 (counter window 20 at 26) for 36; animation 9 for 8; animation 0xA and the spark; the wait; 0xB for 10
      const t = e.stateT;
      if (t === 0) setAnim(e, 'sparkAim');
      if (t === 26) counter(e, 20);
      if (t === 36) setAnim(e, 'sparkRaise');
      if (t === 44) { setAnim(e, 'spark'); spark(); }
      if (t === 44 + T.afterSpark) setAnim(e, 'sparkEnd');
      if (t >= 44 + T.afterSpark + 10) { setAnim(e, 'idle'); e.think = 1; go(e, 'idle', null); }
      return;
    }
    case 'lamps': { // 0x80B66CA: animation 6 for 23; the lamps; his palette cycles (the flash) for the wait; animation 7 for 12
      const t = e.stateT;
      if (t === 0) setAnim(e, 'raise');
      if (t === 23) lamps();
      if (t > 23 && t < 23 + T.afterLamps) e.palette = Math.floor((t - 23) / 2) % 3; // 0x80B674C: palettes 0 → 1 → 2, 2 frames each
      if (t === 23 + T.afterLamps) { e.palette = 0; setAnim(e, 'lampEnd'); }
      if (t >= 23 + T.afterLamps + 12) { setAnim(e, 'idle'); e.think = 1; go(e, 'idle', null); }
      return;
    }
  }
  function anyOwn() { return pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api) || [e.x, e.y]; } // 0x80B63F6
  function myRow() { const a = own(api, e, (x, y) => y === p.y); return pick(a, api) || anyOwn(); } // 0x80B64CA: his area in MegaMan's row
  function front() { // 0x80B661A: the front-most panel of his area in MegaMan's row, else the nearest rows'
    const a = own(api, e, (x, y) => y === p.y).sort((q, r) => q[0] - r[0]); if (a.length) return a[0];
    const all = own(api, e); if (!all.length) return [e.x, e.y];
    const d = Math.min(...all.map(([, y]) => Math.abs(y - p.y))); return pick(all.filter(([, y]) => Math.abs(y - p.y) === d), api);
  }
  function decide() { // V1 0x80B6078, V2+ 0x80B622C ([r6+7] counts the roams; 0x8001478(2, 0) — a flag of MegaMan's — not modelled)
    const half = e.hp < e.maxHp / 2, r = rnd(api, 0x80000000);
    if (m.cnt < (v === 0 ? 3 : 4 - v)) { m.cnt++; return move(e, anyOwn(), T.roam[0], 'roam2'); }
    m.cnt = 0;
    const shotOrLamps = () => v === 0 ? 'shot' : (((r >> 1) & 1) ? 'shot' : (m.lamps.length < 2 ? 'lamps' : 'shot'));
    let next;
    if (v === 0) next = !half ? ((r & 7) < 5 ? 'shot' : 'spark') : (((r >> 1) & 1) ? 'lamps' : ((rnd(api, 8) < 5) ? 'shot' : 'spark'));
    else next = !half ? shotOrLamps() : ((r & 7) < 5 ? shotOrLamps() : 'spark');
    if (next === 'shot') return move(e, myRow(), 1, 'shot');
    if (next === 'spark') { if (m.grabs > 0 && grabWanted()) return grab(); return move(e, front(), 1, 'spark'); }
    return go(e, 'lamps', null);
  }
  function shot() { // 0x80B6508 → t3 0xF: a spark chain, one panel on every `speed` frames; V1 type 1 (follows MegaMan's row), V2+ half type 2 (zigzag)
    const type = v === 0 ? 1 : (rnd(api, 2) ? 2 : 1);
    let dy = type === 2 ? (e.y === 0 ? 1 : e.y === 2 ? -1 : (rnd(api, 2) ? 1 : -1)) : 0;
    let x = e.x - 1, y = e.y;
    const link = () => {
      if (x < 0 || y < 0 || y > 2 || !standable(s, x, y)) return;
      const cx = x, cy = y;
      obj(api, e, { t: 0, step(h) { // t3 0xF: sprite 0x10 for 7 (sound 0xC6), then its hit (region 1) for 20; the next link after `speed`
        h.draw = { key: 'bn3flashman', seq: h.t < 7 ? 'bullet' : 'bulletHit', t: h.t, x: cx, y: cy, z: 0 };
        if (h.t >= 7) api.hitPlayerCells([[cx, cy]], T.shot, { element: 'elec' }); // its region is live for the 20 frames (owner, 13 Dec 2026: stepping in got no hit)
        if (h.t === T.speed) { x -= 1; if (type === 1) y += Math.sign(p.y - y); else if (type === 2) { y += dy; if (y < 0 || y > 2) { dy = -dy; y += 2 * dy; } } link(); }
        return h.t < 7 + 20;
      } });
    };
    link();
  }
  function spark() { // 0x80B66B0 → t3 0x10 on the panel ahead: 6 frames (sprite 0xE), then 0xF; its hit from frame 5 for 40 — the column ahead and the panel beyond it (0x80D78EC)
    const x0 = e.x - 1, y0 = e.y;
    obj(api, e, { t: 0, step(h) {
      h.draw = { key: 'bn3flashman', seq: h.t < 6 ? 'sparkFx' : 'sparkFx2', t: h.t, x: x0, y: y0, z: 0 };
      const cells = [[x0, y0 - 1], [x0, y0], [x0, y0 + 1], [x0 - 1, y0]].filter(([x, y]) => x >= 0 && y >= 0 && y <= 2);
      h.lit = h.t < 5 ? cells : null;
      if (h.t >= 5) api.hitPlayerCells(cells, T.spark, { element: 'elec' }); // live from frame 5 to its end
      return h.t < 45 && e.hp > 0;
    } });
  }
  function lamps() { // 0x80B6784 → t3 0x11: up to 2 − (lamps out) on shuffled free panels of MegaMan's area; each has HP (table byte 4)
    const area = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && free(api, x, y) && !(x === p.x && y === p.y)) area.push([x, y]);
    for (let i = area.length - 1; i > 0; i--) { const j = rnd(api, i + 1); [area[i], area[j]] = [area[j], area[i]]; }
    for (const [x, y] of area.slice(0, Math.max(0, 2 - m.lamps.length))) {
      const L = body(api, e, { sprite: 'bn3flashman', anim: 'lampAppear', hp: T.lampHp, x, y, drawX: x, drawY: y, t: 0, stepFn(h) {
        // t3 0x11: appear (sprite 0x12) for 23 (sound 0xD2); 0x13 for the lamp wait; 0x15 for 60; then the flash — sprite 0x14,
        // sound 0xC5 and t3 7 with status 0x12 (paralysis) over MegaMan's area; 30 more, gone.
        h.t++;
        if (h.t === 23) { h.anim = 'lamp'; h.animT = 0; }
        if (h.t === 23 + T.lampWait) { h.anim = 'lampCharge'; h.animT = 0; }
        if (h.t === 23 + T.lampWait + 60) { h.anim = 'lampFlash'; h.animT = 0; s.effects.push({ kind: 'flash', t: 0 }); api.hitPlayerCells([[p.x, p.y]], 0, { status: 0x12 }); }
        return h.t < 23 + T.lampWait + 60 + 30;
      } });
      if (L) m.lamps.push(L);
    }
  }
  function grabWanted() { // 0x80B6832: MegaMan in his back column, and a panel of the border column still his
    return p.x === 0 && [0, 1, 2].some(y => api.side(2, y) === 'p');
  }
  function grab() { // 0x80B6814: battle event 0xA (0x8008E54), one use gone — read as AreaGrab of MegaMan's front column (candidate)
    m.grabs--;
    let col = -1; for (let x = 5; x >= 0; x--) if ([0, 1, 2].some(y => api.side(x, y) === 'p')) { col = x; break; }
    if (col >= 0) for (const y of [0, 1, 2]) { if (p.x === col && p.y === y) continue; const c = s.panels[y][col]; if (c.side === 'p') { c.side = 'e'; c.stolenT = 600; s.effects.push({ kind: 'grabland', x: col, y, t: 0 }); } }
    e.think = 1; go(e, 'idle', null);
  }
}

export const BN3_BEHAVIOUR = { FlashMan: flashman };
