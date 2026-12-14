// CPU boss Navis from BN3 (Blue / White). Stats and names: data/bn3-navis.mjs (ROM tables). AI decoded from the BN3 Blue
// code (no public disassembly; documentation/audit/2026-12-13-bn3-first-look.md and 2026-12-13-bn3-navi-ai.md). Each Navi's
// per-version numbers are its own ROM table, copied here by hand with the address.
//
// The BN3 Navi framework (0x80AD808): the object's state byte [r5+9] indexes a list — entries 0–8 are shared (flinch,
// paralysis …), 9 is the Navi's decision (re-entered as state 0x24), the rest its moves and attacks. A move (state 0x28) is
// a 3-frame fade out, the jump, a 3-frame fade in and a wait the decision passes in [r6+6].
import BN3 from '../../data/bn3-navis.mjs';
import { standable } from './panels.mjs';

export const BN3_NAVIS = ['FlashMan', 'PlantMan', 'BeastMan', 'BubbleMan', 'DesertMan', 'FlameMan', 'DrillMan', 'Alpha', 'Punk', 'KingMan', 'MistMan', 'BowlMan', 'DarkMan', 'JapanMan', 'Serenade']; // brought in one by one (owner, 13 Dec 2026: the 15 BN3-only bosses)
export const BN3_SPRITE = { FlashMan: 'bn3flashman', PlantMan: 'bn3plantman', BeastMan: 'bn3beastman', BubbleMan: 'bn3bubbleman', DesertMan: 'bn3desertman', FlameMan: 'bn3flameman', DrillMan: 'bn3drillman', Alpha: 'bn3alpha', Punk: 'bn3punk', KingMan: 'bn3kingman', MistMan: 'bn3mistman', BowlMan: 'bn3bowlman', DarkMan: 'bn3darkman', JapanMan: 'bn3japanman', Serenade: 'bn3serenade' };
export const bn3Stats = navi => BN3.navis[navi];

const snd = (api, id) => api.sound(id, 'bn3'); // a BN3 sound effect (registry audio3) at the frame its code plays it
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
        if (h.t === 0) snd(api, 0xC6);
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
        if (h.t === 1) snd(api, 0xD2);
        if (h.t === 23) { h.anim = 'lamp'; h.animT = 0; }
        if (h.t === 23 + T.lampWait) { h.anim = 'lampCharge'; h.animT = 0; }
        if (h.t === 23 + T.lampWait + 60) { h.anim = 'lampFlash'; h.animT = 0; snd(api, 0xC5); s.effects.push({ kind: 'flash', t: 0 }); api.hitPlayerCells([[p.x, p.y]], 0, { status: 0x12 }); }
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

// ======================= PlantMan =======================
// t1 0x2C (0x80C19C0), sprite 2/4. State list 0x80C1A88: 9 decision (0x80C1B14; V1 0x80C1B4C, V2+ 0x80C1C50), 0xA move,
// 0xB seed shot (0x80C1CE0), 0xC thorn vine (0x80C1DA2), 0xD flowers (0x80C1E52). Per frame 0x80C211C sets his flowers off
// in turn. Per-version table 0x80AEA00 (9 bytes): 0 his own damage (30), 1 roam wait (50), 2 seed damage, 3 seed speed
// (<< 12, px a frame in 16.16), 4 vine damage, 5 vine HP, 6 / 7 the two flowers' HP, 8 half the flowers' turn.
const PLANT = [
  { roam: 50, seed: 50, speed: 8, vine: 40, vineHp: 40, flowerHp: [80, 80], turn: 130 },
  { roam: 50, seed: 80, speed: 8, vine: 40, vineHp: 60, flowerHp: [100, 100], turn: 110 },
  { roam: 50, seed: 120, speed: 12, vine: 40, vineHp: 80, flowerHp: [120, 120], turn: 90 },
  { roam: 50, seed: 200, speed: 14, vine: 40, vineHp: 100, flowerHp: [140, 140], turn: 60 },
];
function plantman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = PLANT[v], m = e.mem;
  m.cnt ??= 0; m.flowers = (m.flowers || []).filter(o => o && o.hp > 0 && s.enemies.includes(o)); for (const o of m.vines || []) if (o.hp <= 0 && !o.done && o.chain) o.chain.alive = false; // destroyed (not withered): the chain stops
  m.vines = (m.vines || []).filter(o => o.hp > 0 && s.enemies.includes(o));
  if (m.flowers.length) { // 0x80C211C: every 2 × turn frames the next flower in turn blooms (one at a time)
    if (--m.flowerT <= 0) { const f = m.flowers[m.nextFlower % m.flowers.length]; m.nextFlower = (m.nextFlower + 1) % 2; if (f && !f.blooming) f.bloom = true; m.flowerT = T.turn * 2; }
  } else m.flowerT = T.turn * 2;
  if (stepMove(e)) return;
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'idle0': e.think = 1; return go(e, 'idle', 'idle');
    case 'lineup': return move(e, myRow(), 1, 'seed');
    case 'seed': { // 0x80C1CE0: 10; the seeds (t3 0x54) and animation 4 for 30; counter window 10 for 3; 12
      const t = e.stateT;
      if (t === 10) { setAnim(e, 'shoot'); seeds(); }
      if (t === 40) counter(e, 10);
      if (t >= 55) { setAnim(e, 'idle'); if (--m.shots > 0) return go(e, 'lineup', null); e.think = 1; go(e, 'idle', null); }
      return;
    }
    case 'vine': { // 0x80C1DA2: animation 3 (counter window 16 at 13) for 43, the target flashing in the last 16; animation 5 and the vine; 150
      const t = e.stateT;
      if (t === 0) { setAnim(e, 'cast'); m.target = vineTarget(); }
      if (t === 13) counter(e, 16);
      if (t >= 27 && t < 43) e.highlight = m.target && ((t >> 2) & 1) ? [[m.target]] : null;
      if (t === 43) { e.highlight = null; setAnim(e, 'point'); if (m.target) vine(m.target[0], m.target[1], { hp: T.vineHp, alive: true }); }
      if (t >= 43 + 150) { setAnim(e, 'idle'); e.think = 1; go(e, 'idle', null); }
      return;
    }
    case 'flowers': { // 0x80C1E52: animation 3 (counter window 16 at 13) for 43; animation 5 and the flowers (0x80C1F1C); 50
      const t = e.stateT;
      if (t === 0) setAnim(e, 'cast');
      if (t === 13) counter(e, 16);
      if (t === 43) { setAnim(e, 'point'); flowers(); }
      if (t >= 43 + 50) { setAnim(e, 'idle'); e.think = 1; go(e, 'idle', null); }
      return;
    }
  }
  function anyOwn() { return pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api) || [e.x, e.y]; }
  function myRow() { const a = own(api, e, (x, y) => y === p.y); return pick(a, api) || anyOwn(); }
  function decide() {
    const half = e.hp < e.maxHp / 2, vineOut = m.vines.length > 0; // 0x80C1EFA: a panel of his flagged 0x1000000 — read as his vine standing
    if (v === 0) { // 0x80C1B4C
      if (m.cnt < 4) { if (rnd(api, 2)) { m.cnt++; return move(e, anyOwn(), T.roam, 'idle0'); } m.shots = 1; return go(e, 'lineup', null); }
      m.cnt = 0;
      if (!vineOut && !m.flowered && half) { m.flowered = true; return go(e, 'flowers', null); }
      if (!vineOut) return go(e, 'vine', null);
      m.shots = 2; return go(e, 'lineup', null);
    }
    if (m.cnt < 4) { m.cnt++; if (rnd(api, 8) < 3) return move(e, anyOwn(), T.roam, 'idle0'); m.shots = 1; return go(e, 'lineup', null); } // table 0x80C1CD8: 0 0 0 1 1 1 1 1
    m.cnt = 0;
    if (vineOut) { m.shots = 6; return go(e, 'lineup', null); }
    if (!half) return go(e, 'vine', null);
    if (m.flowers.length) { m.shots = 6; return go(e, 'lineup', null); }
    return go(e, 'flowers', null);
  }
  function seeds() { // t3 0x54: sprite 0xA; 30 frames, sound 0x7D, then along his row at the speed, a hit on each panel it reaches
    let fx = e.x - 0.5; const y = e.y;
    obj(api, e, { t: 0, hit: false, step(h) {
      if (h.t < 30) { h.draw = { key: 'bn3plantman', seq: 'seeds', t: h.t, x: fx, y, z: 0 }; if (h.t === 29) snd(api, 0x7D); return true; }
      fx -= T.speed / 40; const c = Math.round(fx);
      h.draw = { key: 'bn3plantman', seq: 'seeds', t: h.t, x: fx, y, z: 0 };
      if (c < 0) return false;
      if (p.x === c && p.y === y && !h.hit) { h.hit = true; api.hitPlayerCells([[c, y]], T.seed, { element: 'wood' }); return false; }
      return true;
    } });
  }
  function vineTarget() { // 0x80C1EE6: MegaMan's area in his row (its front panel)
    for (let x = 5; x >= 0; x--) if (api.side(x, e.y) === 'p' && standable(s, x, e.y)) return [x, e.y];
    return null;
  }
  function vine(x, y, chain) { // t3 0x55 (sprite 4/0x2E): grows 33 (its hit on at 22), stands 50, withers 21; after 40 it reaches one panel on toward MegaMan (0x80E0B10); destroying one stops the chain
    if (!free(api, x, y) && !(p.x === x && p.y === y)) return;
    const V = body(api, e, { sprite: 'bn3vine', anim: 'grow', hp: chain.hp, x, y, drawX: x, drawY: y, t: 0, stepFn(h) {
      h.t++; if (h.t === 1) snd(api, 0xFF); // t3 0x55 phase 0: sound 0xFF
      if (h.t >= 22 && h.t < 33 + 50) api.hitPlayerCells([[x, y]], T.vine, { element: 'wood' });
      if (h.t === 33) { h.anim = 'idle'; h.animT = 0; }
      if (h.t === 40 && chain.alive) { let nx = x, ny = y; if (p.y !== y) ny += Math.sign(p.y - y); else if (p.x !== x) nx += Math.sign(p.x - x); if ((nx !== x || ny !== y) && api.side(nx, ny) === 'p') vine(nx, ny, chain); }
      if (h.t === 33 + 50) { h.anim = 'wither'; h.animT = 0; }
      if (h.t >= 33 + 50 + 21) { h.done = true; return false; } return true;
    } });
    if (V) { V.chain = chain; m.vines.push(V); }
  }
  function flowers() { // 0x80C1F1C → t3 0x56 (sprite 7) on MegaMan's area: the first on the ring round its middle (else the middle), the second off its neighbours
    const ring = [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]];
    const ok = (x, y) => api.side(x, y) === 'p' && free(api, x, y) && !(p.x === x && p.y === y);
    const place = (x, y, i) => {
      const F = body(api, e, { sprite: 'bn3plantman', anim: 'flower', hp: T.flowerHp[i], x, y, drawX: x, drawY: y, t: 0, uses: 0, stepFn(h) {
        // appear 23 (sound 0x89), then wait to bloom: animation 8 for 25, four petals (t3 0x57, sound 0x10D) out a panel each way
        // for 50; after 5 blooms it wilts
        h.t++; if (h.t === 1) snd(api, 0x89);
        if (h.bloom && !h.blooming) { h.blooming = true; h.bloom = false; h.bt = 0; h.anim = 'flowerAttack'; h.animT = 0; }
        if (h.blooming) {
          h.bt++;
          if (h.bt === 25) { petals(x, y); snd(api, 0x10D); }
          if (h.bt >= 75) { h.blooming = false; h.anim = 'flower'; h.animT = 0; if (++h.uses >= 5) return false; }
        }
        return true;
      } });
      if (F) m.flowers[i] = F;
    };
    if (!m.flowers[0] || m.flowers[0].hp <= 0) { const c = ring.filter(([x, y]) => ok(x, y)); const at = pick(c, api) || (ok(1, 1) ? [1, 1] : null); if (at) place(at[0], at[1], 0); }
    const f0 = m.flowers[0];
    if (!m.flowers[1] || m.flowers[1].hp <= 0) { const c = []; for (let x = 0; x <= 2; x++) for (let y = 0; y < 3; y++) if (ok(x, y) && !(f0 && Math.abs(x - f0.x) <= 1 && Math.abs(y - f0.y) <= 1)) c.push([x, y]); const at = pick(c, api); if (at) place(at[0], at[1], 1); }
    m.flowerT = T.turn * 2; m.nextFlower = 0;
  }
  function petals(x0, y0) { // t3 0x57: 4 petals (sprite 9) — down 0.48, up 0.48, left 0.8, right 0.8 px a frame for 50 — a hit on each panel reached
    for (const [dx, dy] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) obj(api, e, { t: 0, hit: false, step(h) {
      const k = Math.min(1, h.t / 50), x = x0 + dx * k, y = y0 + dy * k, cx = Math.round(x), cy = Math.round(y);
      h.draw = { key: 'bn3plantman', seq: 'petals', t: h.t, x, y, z: 0 };
      if (!h.hit && cx >= 0 && cx <= 5 && cy >= 0 && cy <= 2 && p.x === cx && p.y === cy) { h.hit = true; api.hitPlayerCells([[cx, cy]], 30, { element: 'wood' }); } // damage: his own (table byte 0, 30) — candidate
      return h.t < 50;
    } });
  }
}

// ======================= BeastMan =======================
// t1 0xB (0x80B92A0), sprite 2/1. State list 0x80B9350: 9 decision (0x80B93FC; V1–V2 0x80B9434, V3+ 0x80B94E8), 0xA move (the
// shared warp 0x80B954C: effect 2 out, 3 frames, jump, effect 3 in, 3 frames, the wait), 0xB rush (0x80B963E), 0xC pounce
// (0x80B9920), 0xD claws and head (0x80B9B14). Table 0x80AE7C0 (11 bytes): 0 body damage, 1–3 roam waits, 4 claw speed, 5
// rush wind-up, 6 head lunges, 7 slash damage, 8 claw damage, 9 claw gap, 10 the wait after.
const BEAST = [
  { body: 20, roam: [35, 23, 20], clawSpeed: 20, windup: 40, lunges: 1, slash: 20, claw: 20, after: 85 },
  { body: 40, roam: [30, 20, 15], clawSpeed: 15, windup: 33, lunges: 3, slash: 40, claw: 40, after: 70 },
  { body: 60, roam: [25, 15, 10], clawSpeed: 10, windup: 27, lunges: 4, slash: 60, claw: 60, after: 60 },
  { body: 120, roam: [20, 15, 10], clawSpeed: 10, windup: 20, lunges: 6, slash: 120, claw: 120, after: 50 },
];
function beastman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = BEAST[v], m = e.mem;
  m.cnt ??= 0;
  if (stepMove(e)) return;
  const home = () => { e.hidden = false; e.airborne = false; e.z = 0; [e.x, e.y] = m.home || [e.x, e.y]; e.drawX = e.x; e.drawY = e.y; e.faceBack = false; };
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'idle0': e.think = 1; return go(e, 'idle', 'idle');
    case 'rush': { // 0x80B963E: warp to his back column (0x80B9DF4: a row he can run a diagonal from, or straight); crouch (animation 3) for the
      // wind-up; then he runs at 6.86 px a frame, 4.12 down / up on a diagonal (table 0x80B97D0), his body hitting (counter window 20),
      // turning back at the field's edge, until he leaves it; then home
      const t = e.stateT;
      if (t === 0) { m.home = [e.x, e.y]; const rows = [0, 1, 2].filter(y => free(api, 5, y) || (e.x === 5 && e.y === y)); const y = pick(rows, api) ?? e.y; m.dy = y === 0 ? 1 : y === 2 ? -1 : 0; e.x = 5; e.y = y; e.drawX = 5; e.drawY = y; setAnim(e, 'crouch'); m.fx = 5; m.fy = y; m.hit = false; }
      if (t === T.windup) { setAnim(e, m.dy ? 'dashDiag' : 'dash'); counter(e, 20); snd(api, 0x9D); }
      if (t > T.windup) {
        m.fx -= 6.86 / 40; m.fy += m.dy * 4.12 / 24; if (m.fy < 0 || m.fy > 2) { m.dy = -m.dy; m.fy = Math.max(0, Math.min(2, m.fy)); }
        e.drawX = m.fx; e.drawY = m.fy; e.x = Math.max(0, Math.round(m.fx)); e.y = Math.round(m.fy); e.airborne = true;
        const cx = Math.round(m.fx), cy = Math.round(m.fy);
        if (!m.hit && p.x === cx && p.y === cy) { m.hit = true; api.hitPlayerCells([[cx, cy]], T.body); }
        if (m.fx < -0.6) { home(); setAnim(e, 'idle'); e.think = 1; go(e, 'idle', null); }
      }
      return;
    }
    case 'pounce': { // 0x80B9920: out 20 frames; he drops beside MegaMan (0x80B9EFC: the panel behind him, V2+ also in front) from 20 up (animation 3),
      // lands (7, counter window 20) for 10, then slashes (6, sound 0x9E) for 41 — at its 4th frame a hit on MegaMan's side of him (t3 7); home
      const t = e.stateT;
      if (t === 0) { m.home = [e.x, e.y]; e.hidden = true; }
      if (t === 20) {
        const c = [[p.x + 1, 1], ...(v > 0 ? [[p.x - 1, -1]] : [])].filter(([x]) => x >= 0 && x <= 5 && (free(api, x, p.y)));
        const at = pick(c, api); if (!at) { home(); e.think = 1; return go(e, 'idle', 'idle'); }
        m.side = at[1]; e.x = at[0]; e.y = p.y; e.drawX = e.x; e.drawY = e.y; e.hidden = false; e.faceBack = m.side < 0; e.z = 20; setAnim(e, 'crouch');
      }
      if (t > 20 && t < 24) e.z = Math.max(0, 20 - (t - 20) * 7);
      if (t === 24) { e.z = 0; setAnim(e, 'land'); counter(e, 20); }
      if (t === 34) { setAnim(e, 'slash'); snd(api, 0x9E); }
      if (t === 38) { const x = e.x - m.side; s.effects.push({ kind: 'bfx', key: 'bn3beastman', seq: 'streak', x, y: e.y, z: 0, t: 0, life: 12 }); api.hitPlayerCells([[x, e.y]], T.slash); }
      if (t === 75) { home(); setAnim(e, 'idle'); }
      if (t >= 75 + 22) { e.think = 1; go(e, 'idle', null); }
      return;
    }
    case 'claws': { // 0x80B9B14: out for 50; claws (t3 0x1D, sprite 9, sound 0xBD) fly diagonally through MegaMan's panel from a top / bottom
      // panel (0x80BA074, directions 0x80BA0DC); then his head (animation 8, sound 0x94) lunges down MegaMan's row from the far edge at
      // 9 px a frame, the lunges count times; home and the wait
      const t = e.stateT;
      if (t === 0) { m.home = [e.x, e.y]; e.hidden = true; m.left = T.lunges; m.phase = 'claw'; m.pt = 0; }
      if (t < 50) return;
      m.pt++;
      if (m.phase === 'claw' && m.pt === 1) claw();
      if (m.phase === 'claw' && m.pt >= 20) { m.phase = 'head'; m.pt = 0; m.hy = p.y; m.fx = 6.5; m.hit = false; e.hidden = false; e.y = m.hy; setAnim(e, 'head'); snd(api, 0x94); }
      if (m.phase === 'head') {
        m.fx -= 9 / 40; e.drawX = m.fx; e.drawY = m.hy; e.x = Math.max(0, Math.min(5, Math.round(m.fx))); e.airborne = true;
        const cx = Math.round(m.fx); if (!m.hit && p.x === cx && p.y === m.hy) { m.hit = true; api.hitPlayerCells([[cx, m.hy]], T.body); }
        if (m.fx < -1) { if (--m.left > 0) { m.phase = 'claw'; m.pt = 0; e.hidden = true; } else { home(); setAnim(e, 'idle'); m.phase = 'wait'; m.pt = 0; } }
      }
      if (m.phase === 'wait' && m.pt >= T.after) { e.think = 1; go(e, 'idle', null); }
      return;
    }
  }
  function decide() {
    if (m.cnt < 6) {
      const r = rnd(api, 8);
      if (v < 2 ? r !== 0 : r >= 3) { m.cnt++; return move(e, pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api) || [e.x, e.y], T.roam[rnd(api, 3)], 'idle0'); }
      return go(e, 'pounce', null);
    }
    m.cnt = 0;
    if (e.hp >= e.maxHp / 2) return go(e, 'rush', null);
    return go(e, rnd(api, 2) ? 'claws' : 'rush', null); // table 0x80B9498: 0xD ×4, 0xB ×4
  }
  function claw() {
    const dirs = [[-1, 1], [-1, -1], [1, 1], [1, -1]].map(([dx, dy]) => { const sy = dy > 0 ? 0 : 2, k = Math.abs(p.y - sy); return { dx, dy, sx: p.x - dx * k, sy }; }).filter(d => d.sx >= 0 && d.sx <= 5);
    const d = pick(dirs, api); if (!d) return;
    snd(api, 0xBD);
    obj(api, e, { t: 0, hit: false, step(h) {
      const k = h.t / T.clawSpeed, x = d.sx + d.dx * k, y = d.sy + d.dy * k, cx = Math.round(x), cy = Math.round(y);
      h.draw = { key: 'bn3beastman', seq: 'claw', t: h.t, x, y, z: 0, flip: d.dx > 0 };
      if (!h.hit && p.x === cx && p.y === cy) { h.hit = true; api.hitPlayerCells([[cx, cy]], T.claw); }
      return y >= -0.5 && y <= 2.5 && x >= -0.5 && x <= 5.5;
    } });
  }
}

// ======================= BubbleMan =======================
// t1 0x12 (0x80BB530), sprite 2/2. State list 0x80BB608: 9 decision 0x80BB644, 0xA move (shared warp), 0xB bubble shot
// 0x80BB890, 0xC glide 0x80BB9C4, 0xD shots 0x80BBAB8; his ticker (t4 0xD, 0x80BBB80) sends out bubbles. Table 0x80AE880
// (15 bytes): 0 body, 1–6 the three bubble kinds' damage / HP, 7 bubble-shot damage, 8 its bubble's HP, 9 shot damage (× 2),
// 10 move wait, 11 bubble speed (<< 12), 14 the gap between bubbles.
const BUBBLE = [
  { kinds: [[30, 1], [30, 1], [30, 40]], shot: 30, delay: 10, harpoon: 50, wait: 100, speed: 0.5, gap: 120 },
  { kinds: [[80, 1], [80, 1], [80, 40]], shot: 80, delay: 20, harpoon: 100, wait: 80, speed: 0.75, gap: 90 },
  { kinds: [[120, 1], [120, 1], [120, 80]], shot: 120, delay: 30, harpoon: 150, wait: 60, speed: 1, gap: 60 },
  { kinds: [[200, 1], [200, 1], [200, 120]], shot: 200, delay: 40, harpoon: 300, wait: 40, speed: 1, gap: 30 },
];
function bubbleman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = BUBBLE[v], m = e.mem;
  m.left ??= 2 + rnd(api, 2); m.bubbles = (m.bubbles || []).filter(o => o.hp > 0 && s.enemies.includes(o)); m.gapT ??= T.gap; m.toggle ??= 0;
  ticker();
  if (stepMove(e)) return;
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'idle0': e.think = 1; return go(e, 'idle', 'idle');
    case 'bshot': { // 0x80BB890: animation 3 (counter window 20 at 10) for 20; animation 4 and a bubble (t3 0x26) on a panel of MegaMan's area (sound 0x77), 10; animation 0 for 60
      const t = e.stateT;
      if (t === 0) setAnim(e, 'aim');
      if (t === 10) counter(e, 20);
      if (t === 20) { setAnim(e, 'shoot'); snd(api, 0x77); bubbleShot(); }
      if (t === 30) setAnim(e, 'idle');
      if (t >= 90) { e.think = 1; go(e, 'idle', null); }
      return;
    }
    case 'shield': { // below ¼ HP in his back column (0x80BB724): a barrier on him (0x80AF438), then glides to MegaMan's row and fires
      const t = e.stateT;
      if (t === 0) { e.guard = true; setAnim(e, 'swim'); } // the barrier: hits are blocked (app: as a guard)
      if (e.y !== p.y) { const dir = Math.sign(p.y - e.y); if (free(api, e.x, e.y + dir)) { m.gy = (m.gy ?? e.y) + dir * 1.5 / 24; e.drawY = m.gy; if (Math.abs(m.gy - (e.y + dir)) < 0.07) { e.y += dir; e.drawY = e.y; m.gy = e.y; } } return; } // 0x80BB9C4: 1.5 px a frame
      m.gy = e.y;
      if (!m.fire) { m.fire = { t: 0, n: 0 }; setAnim(e, 'swimShot'); counter(e, 10); }
      const F = m.fire; F.t++;
      if (F.t === 2) harpoon(); // 0x80BBAB8: 3 shots (t3 0x28, 4 px a frame), 20 apart
      if (F.t >= 20) { F.t = 0; if (++F.n >= 3) { m.fire = null; setAnim(e, 'swim'); e.think = 60; go(e, 'idle', null); } }
      return;
    }
  }
  function decide() {
    if (e.hp < e.maxHp / 4 && e.x === 5) return go(e, 'shield', null);
    e.guard = false;
    if (--m.left < 0) { m.left = 2 + rnd(api, 2); return go(e, 'bshot', null); } // 0x80BBD7C: 2 + rnd 2 moves between shots (table 0x80BBD98)
    const rows = [0, 1, 2].filter(y => y !== p.y && y !== e.y && free(api, 5, y)); // 0x80BB810: his back column, a row MegaMan isn't in
    const y = pick(rows, api) ?? (free(api, 5, p.y) ? p.y : e.y);
    return move(e, [5, y], T.wait, 'idle0');
  }
  function bubbleShot() { // t3 0x26 (0x80DA8EC; sprite 2/2 animation 0x14): lobbed from BubbleMan onto a panel of MegaMan's area (0x80BB94C)
    // at 2 px a frame with gravity 0x2000 (0x8001008); landed (animation 0x15) it is a bubble with HP byte 8 (10 / 20 / 30 / 40) that rolls
    // 2.5 px a frame toward MegaMan's side, and once it reaches his column turns up or down toward his row (0x80DAB22); it hits him
    // on contact (damage byte 7) and pops at the field's edge.
    const area = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && standable(s, x, y)) area.push([x, y]);
    const [tx, ty] = pick(area, api) || [p.x, p.y], x0 = e.x, y0 = e.y;
    const n = Math.max(8, Math.round(Math.hypot((tx - x0) * 40, (ty - y0) * 24) / 2)), vz0 = 0x2000 / 65536 * (n - 1) / 2;
    obj(api, e, { t: 0, step(h) { const k = h.t, f = Math.min(1, k / n);
      h.draw = { key: 'bn3bubbleman', seq: 'shotFly', t: k, x: x0 + (tx - x0) * f, y: y0 + (ty - y0) * f, z: Math.max(0, 16 + vz0 * k - 0x2000 / 65536 * k * k / 2) };
      if (k < n) return true;
      let fx = tx, fy = ty, vert = 0;
      body(api, e, { sprite: 'bn3bubbleman', anim: 'shotRoll', hp: T.delay, noHp: true, x: tx, y: ty, drawX: tx, drawY: ty, stepFn(b) {
        if (!vert && p.x >= Math.round(fx)) vert = Math.sign(p.y - fy) || 1;
        if (vert) fy += vert * 2.5 / 24; else fx -= 2.5 / 40;
        b.drawX = fx; b.drawY = fy; b.x = Math.round(fx); b.y = Math.round(fy);
        if (b.x < 0 || b.x > 5 || fy < -0.5 || fy > 2.5) return false;
        if (b.x === p.x && b.y === p.y) { api.hitPlayerCells([[p.x, p.y]], T.shot, { element: 'aqua' }); snd(api, 0x70); return false; }
        return true; } });
      return false; } });
  }
  function harpoon() { // t3 0x28: along his row at 4 px a frame, a hit on the panel it reaches
    let fx = e.x - 0.5; const y = e.y;
    obj(api, e, { t: 0, step(h) { fx -= 4 / 40; const c = Math.round(fx); h.draw = { key: 'bn3bubbleman', seq: 'harpoon', t: h.t, x: fx, y, z: 7 }; if (c < 0) return false; if (p.x === c && p.y === y) { api.hitPlayerCells([[c, y]], T.harpoon, { element: 'aqua' }); return false; } return true; } });
  }
  function ticker() { // 0x80BBB80: every gap frames, fewer than 3 out and the panel free, a bubble (t3 0x25) at the second column, middle row; kind
    // from table 0x80BBC14 (version, ≤ ⅜ HP, a toggle, rnd 16); it rises 26 px, then drifts panel by panel toward MegaMan (rows first on his
    // side, columns first once in MegaMan's area, 0x80DA700) at the speed, hits on
    // contact; kind 2 flashes 60 when next to him, then bursts on the cross round it
    if (m.bubbles.length >= 3 || --m.gapT > 0) return; m.gapT = T.gap;
    if (!free(api, 4, 1)) return;
    const low = e.hp <= e.maxHp * 3 / 8 ? 1 : 0; m.toggle ^= 1;
    const row = KIND[(v * 4 + low * 2 + m.toggle)]; const kind = row[rnd(api, 16)];
    const [dmg, hp] = T.kinds[kind];
    const B = body(api, e, { sprite: 'bn3bubbleman', anim: 'bubble' + kind, hp, x: 4, y: 1, drawX: 4, drawY: 1, fx: 4, fy: 1, t: 0, stepFn(h) {
      h.t++; if (h.t === 1) snd(api, 0xAB);
      if (h.flashT != null) { if (++h.flashT >= 60) { snd(api, 0xA9); api.hitPlayerCells([[h.x, h.y], [h.x - 1, h.y], [h.x + 1, h.y], [h.x, h.y - 1], [h.x, h.y + 1]], dmg, { element: 'aqua' }); return false; } return true; }
      if (h.t < 13) { h.z = 2 * h.t; return true; } // animation 0xA, z += 2 a frame for 0xD frames (0x80DA4BA)
      if (kind === 2 && Math.abs(p.x - h.x) + Math.abs(p.y - h.y) <= 1) { h.flashT = 0; return true; }
      // 0x80DA700: in MegaMan's area (panel flag 0x20) columns first, else rows first; the other way if that panel is blocked (0x1F000000)
      const colFirst = api.side(h.x, h.y) === 'p', blocked = (x, y) => s.enemies.some(o => o !== h && o.hp > 0 && o.x === x && o.y === y && o.owner !== 'player' && o.family !== 'NaviObject');
      const byCol = h.x !== p.x ? [h.x + Math.sign(p.x - h.x), h.y] : null, byRow = h.y !== p.y ? [h.x, h.y + Math.sign(p.y - h.y)] : null;
      const order = colFirst ? [byCol, byRow] : [byRow, byCol], nxt = order.find(c => c && !blocked(c[0], c[1])) || [h.x, h.y];
      const [tx, ty] = nxt;
      const k = T.speed / (tx !== h.x ? 40 : 24); h.fx += Math.sign(tx - h.x) * k; h.fy += Math.sign(ty - h.y) * k;
      h.drawX = h.fx; h.drawY = h.fy;
      if (Math.abs(h.fx - tx) < k && Math.abs(h.fy - ty) < k) { h.x = tx; h.y = ty; h.fx = tx; h.fy = ty; }
      if (p.x === Math.round(h.fx) && p.y === Math.round(h.fy)) { api.hitPlayerCells([[p.x, p.y]], dmg, { element: 'aqua' }); return false; }
      return h.x >= 0 && h.x <= 5;
    } });
    if (B) m.bubbles.push(B);
  }
}
// ======================= DesertMan =======================
// t1 0x26 (0x80C0600), sprite 2/3. His own frame (0x80AD17C, 0x80C0AC4): he only moves when hit — state 0xA (0x80C076A) sinks
// (animation 1) 37, waits 20 and rises (3) 17 at the next of four spots (shuffled, table 0x80C0A08); a heavy hit (collision +0x20)
// crumbles him (0xB, 0x80C083E: palette 3 for 180, flickers 60) — not modelled. His hands (t3 0x47, two, at the front column's top /
// bottom rows), sand blocks (t3 0x48) and sand (t3 0x4A, every byte-5 frames on up to 2 panels of MegaMan's area) do the fighting.
// Table 0x80AE9C0 (8 bytes): 0 body, 1 block HP, 2 hand HP, 3 punch damage, 4 punch speed (<< 12), 5 sand gap, 6 sand damage.
const DESERT = [
  { block: 50, handHp: 40, punch: 40, speed: 4, gap: 250, sand: 40 },
  { block: 80, handHp: 60, punch: 80, speed: 6, gap: 200, sand: 80 },
  { block: 120, handHp: 80, punch: 120, speed: 8, gap: 160, sand: 120 },
  { block: 200, handHp: 100, punch: 200, speed: 10, gap: 120, sand: 200 },
];
const DESERT_SPOTS = [[5, 1], [5, 0], [4, 2], [5, 2]]; // 0x80C0A08 (BN3 (6, 2), (6, 1), (5, 3), (6, 3))
function desertman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = DESERT[v], m = e.mem;
  if (!m.init) { m.init = true; m.order = [0, 1, 2, 3].sort(() => api.rng() - 0.5); m.k = 0; m.sandT = T.gap; m.hp = e.hp; m.hands = [null, null]; m.handT = [0, 0]; for (const y of [0, 2]) block(5, y); }
  for (const i of [0, 1]) { const H = m.hands[i]; if (!H || H.hp <= 0 || !s.enemies.includes(H)) { m.hands[i] = null; if (--m.handT[i] <= 0) { hand(i); m.handT[i] = 300; } } } // a lost hand grows back after 300 (0x96 × 2)
  if (--m.sandT <= 0) { m.sandT = T.gap; sand(); }
  const hit = e.hp < m.hp; m.hp = e.hp;
  switch (e.state) {
    case 'idle': if (hit) return go(e, 'sink', 'sink'); return;
    case 'sink': // 0x80C076A: sink 37, 20 out of sight, rise at the next spot 17
      if (e.stateT === 37) e.hidden = true;
      if (e.stateT === 57) { let at = null; for (let n = 0; n < 4 && !at; n++) { m.k = (m.k + 1) % 4; const c = DESERT_SPOTS[m.order[m.k]]; if (free(api, c[0], c[1]) || (c[0] === e.x && c[1] === e.y)) at = c; } if (at) { [e.x, e.y] = at; e.drawX = e.x; e.drawY = e.y; } e.hidden = false; setAnim(e, 'rise'); }
      if (e.stateT === 74) { setAnim(e, 'idle'); go(e, 'idle', null); }
      return;
  }
  function block(x, y) { if (free(api, x, y)) body(api, e, { sprite: 'bn3desertman', anim: 'block', hp: T.block, x, y, drawX: x, drawY: y, stepFn() { return true; } }); }
  function hand(i) { // t3 0x47: slides up / down its column (0.5 px a frame) to MegaMan's row; winds up (6 + side) 21, sound 0xBD, then flies down the row at
    // the punch speed, hitting; back where it started; 14, then 30 before it moves again
    const y0 = i ? 2 : 0; if (!free(api, 3, y0)) return;
    const H = body(api, e, { sprite: 'bn3desertman', anim: 'hand' + i, hp: T.handHp, x: 3, y: y0, drawX: 3, drawY: y0, ph: 'slide', t: 0, fy: y0, stepFn(h) {
      h.t++;
      if (h.ph === 'slide') { if (h.y === p.y) { h.ph = 'wind'; h.t = 0; h.anim = 'handWind' + i; h.animT = 0; return true; } const d = Math.sign(p.y - h.y); if (!free(api, h.x, h.y + d)) return true; h.fy += d * 0.5 / 24 * 4; h.drawY = h.fy; if (Math.abs(h.fy - (h.y + d)) < 0.09) { h.y += d; h.fy = h.y; h.drawY = h.y; } return true; }
      if (h.ph === 'wind') { if (h.t === 21) { snd(api, 0xBD); h.ph = 'fly'; h.t = 0; h.fx = h.x; h.hit = false; } return true; }
      if (h.ph === 'fly') { h.fx -= T.speed / 40; h.drawX = h.fx; const c = Math.round(h.fx); if (!h.hit && p.x === c && p.y === h.y) { h.hit = true; api.hitPlayerCells([[c, h.y]], T.punch); } if (h.fx < -0.6) { h.ph = 'back'; h.t = 0; h.drawX = h.x; h.anim = 'hand' + i; h.animT = 0; } return true; }
      if (h.ph === 'back') { if (h.t >= 14 + 30) { h.ph = 'slide'; h.t = 0; } return true; }
      return true;
    } });
    m.hands[i] = H;
  }
  function sand() { // 0x80C0A58 → t3 0x4A on up to 2 shuffled panels of MegaMan's area
    const area = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && free(api, x, y)) area.push([x, y]);
    for (let i = area.length - 1; i > 0; i--) { const j = rnd(api, i + 1); [area[i], area[j]] = [area[j], area[i]]; }
    for (const [x, y] of area.slice(0, 2)) obj(api, e, { t: 0, step(h) { h.draw = { key: 'bn3desertman', seq: 'pit', t: h.t, x, y, z: 0 }; h.lit = h.t < 20 && (h.t >> 2) & 1 ? [[x, y]] : null; if (h.t >= 20 && h.t < 60) api.hitPlayerCells([[x, y]], T.sand); return h.t < 60; } }); // its timing: app-read (t3 0x4A not traced)
  }
}

// ======================= FlameMan =======================
// t1 0x38 (0x80C5460), sprite 2/5. State list 0x80C5558: 9 decision 0x80C558C (V1–V2 0x80C55C0, V3+ 0x80C5674), 0xA move
// (shared warp), 0xB flame 0x80C5816. Two candles (t3 0x66) at his back column's top / bottom rows; each frame 0x80C5904 reads
// their lit colour bits. Table 0x80AEB60 (10 bytes): 0 body, 1 rolling-fire damage, 2 flame damage, 3 / 4 roam waits, 5 candle
// HP, 6 candle relight (× 2), 7 the heal tick, 8 rolling-fire speed (<< 12), 9 the flame's length.
const FLAME = [
  { fire: 60, flame: 60, roam: [30, 45], candleHp: 8, relight: 360, tick: 10, speed: 1, len: 120 },
  { fire: 80, flame: 80, roam: [25, 40], candleHp: 12, relight: 320, tick: 9, speed: 1.5, len: 100 },
  { fire: 150, flame: 150, roam: [20, 35], candleHp: 16, relight: 280, tick: 8, speed: 2, len: 80 },
  { fire: 200, flame: 200, roam: [15, 30], candleHp: 20, relight: 240, tick: 6, speed: 2, len: 60 },
];
function flameman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = FLAME[v], m = e.mem;
  if (!m.init) { m.init = true; m.cnt = 0; m.candles = [candle(0), candle(2)]; m.tickT = 0; m.relT = [0, 0]; }
  m.candles.forEach((c, i) => { if (c && c.hp > 0 && s.enemies.includes(c)) return; m.candles[i] = null; if (++m.relT[i] >= T.relight) { m.relT[i] = 0; m.candles[i] = candle(i ? 2 : 0); } }); // broken: relit after the relight time
  // 0x80C5904: a lit candle's colour — 0: his flag 0x1D (read as guarding him, candidate); 1: he regains 1 HP every tick frames (0x80ADB04, candidate);
  // 2: rolling fire (t3 0x67) from that candle down its row
  const cols = m.candles.filter(c => c && c.hp > 0 && c.lit).map(c => c.col);
  e.guard = cols.includes(0);
  if (cols.includes(1) && e.hp > 0 && ++m.tickT >= T.tick) { m.tickT = 0; e.hp = Math.min(e.maxHp, e.hp + 1); }
  if (stepMove(e)) return;
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'idle0': e.think = 1; return go(e, 'idle', 'idle');
    case 'flame': { // 0x80C5816: 20 (pattern 1: 50); animation 4 (counter window 16) for 15; animation 6 and the flame (t3 0x68) for the length, 5 for its last 20
      const t = e.stateT, w = m.pattern ? 50 : 20;
      if (t === w) { setAnim(e, 'aim'); counter(e, 16); }
      if (t === w + 15) { setAnim(e, 'blast'); flame(); }
      if (t === w + 15 + T.len - 20) setAnim(e, 'blastEnd');
      if (t >= w + 15 + T.len) { setAnim(e, 'idle'); e.think = 1; go(e, 'idle', null); }
      return;
    }
  }
  function decide() {
    const half = e.hp < e.maxHp / 2;
    if (++m.cnt >= (half ? 5 : 8)) { // every 8 moves (5 below ½) the flame; its pattern 0 above ½ on V1–V2, else half 0 / half 1 (V3+ table 0x80C5718)
      m.cnt = 0; m.pattern = !half && v < 2 ? 0 : rnd(api, 2);
      const at = lineup(); if (at) return move(e, at, 1, 'flame');
    }
    return move(e, pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api) || [e.x, e.y], T.roam[rnd(api, 2)], 'idle0');
  }
  function lineup() { // 0x80C59C0: two panels in front of MegaMan in his row, else nearer, else farther back
    const y = p.y; for (let x = p.x + 2; x >= 0; x--) if (api.side(x, y) === 'e' && (free(api, x, y) || (x === e.x && y === e.y))) return [x, y];
    for (let x = p.x + 3; x <= 5; x++) if (api.side(x, y) === 'e' && free(api, x, y)) return [x, y];
    return null;
  }
  function flame() { // t3 0x68 (sprite 4/0x22) from the panel ahead; patterns 0x80C58E8 read as (count, life, gap): 0 — 6 flames, 40 each, 12 apart; 1 — 2, 36, 20
    const [n, life, gap] = m.pattern ? [2, 36, 20] : [6, 40, 12], y = e.y;
    for (let k = 0; k < n; k++) { const x = e.x - 1 - k; if (x < 0) break;
      obj(api, e, { t: -k * gap, step(h) { if (h.t < 0) return true; if (h.t === 0) snd(api, 0x80); h.draw = { key: 'bn3flame', seq: 'idle', t: h.t, x, y, z: 0 }; if (h.t >= 2) api.hitPlayerCells([[x, y]], T.flame, { element: 'fire' }); return h.t < life; } }); }
  }
  function candle(y) { // t3 0x66 (sprites 0xE–0x11): lights (0xF → 0x10, sound 0x114) in a random colour of 3; broken, it goes out (0xE) and relights after the relight time
    if (!free(api, 5, y)) return null;
    const C = body(api, e, { sprite: 'bn3flameman', anim: 'candleLight', hp: T.candleHp, x: 5, y, drawX: 5, drawY: y, t: 0, lit: false, col: 0, stepFn(h) {
      h.t++;
      if (h.t === 5) snd(api, 0x114);
      if (h.t === 30) { h.lit = true; h.col = rnd(api, 3); h.palette = h.col; h.anim = 'candleLit'; h.animT = 0; h.fireT = 0; }
      if (h.lit && h.col === 2 && ++h.fireT % 90 === 1) rollFire(y);
      return true;
    } });
    return C;
  }
  function rollFire(y) { // t3 0x67 (sprite 0x12): along the candle's row toward MegaMan at the speed, hitting
    let fx = 4.5;
    obj(api, e, { t: 0, step(h) { fx -= T.speed / 40; const c = Math.round(fx); h.draw = { key: 'bn3flameman', seq: 'fire', t: h.t, x: fx, y, z: 0 }; if (c < 0) return false; if (p.x === c && p.y === y) { api.hitPlayerCells([[c, y]], T.fire, { element: 'fire' }); return false; } return true; } });
  }
}

// ======================= DrillMan =======================
// t1 0x32 (0x80C3420), sprite 2/6. His own frame (0x80AD270); he lives underground ([r5+0x44] 0 = out of sight, not hittable).
// State list 0x80C34EC: 9 decision 0x80C35B2 (sub-steps: dig down, emerge, choose), 0xA dig 0x80C364A (animation 3, sound 0xF3, 10,
// then down at 8 px a frame past 160), 0xB drill dash 0x80C36DC, 0xC drill towers 0x80C3834, 0xD drill rain 0x80C3A30.
// Table 0x80AEAB0 (14 bytes): 0 body, then three (damage, 2, wait, speed) sets for the dash / towers / thrown drills, 12, 13.
const DRILL = [
  { dash: [80, 4], tower: 80, throw: [80, 4], gap: 60 },
  { dash: [120, 5], tower: 120, throw: [120, 6], gap: 100 },
  { dash: [160, 6], tower: 160, throw: [160, 6], gap: 140 },
  { dash: [200, 7], tower: 200, throw: [200, 8], gap: 180 },
];
function drillman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = DRILL[v], m = e.mem;
  m.cnt ??= 0; m.home ??= [e.x, e.y];
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return go(e, 'dig', null);
    case 'dig': { // 0x80C364A: animation 3, sound 0xF3, 10; then down out of sight
      if (e.stateT === 0) { setAnim(e, 'dig'); snd(api, 0xF3); s.effects.push({ kind: 'bfx', key: 'bn3drillman', seq: 'hole', x: e.x, y: e.y, z: 0, t: 0, life: 20 }); }
      if (e.stateT >= 10) e.z = (e.z || 0) + 8;
      if (e.z > 40) { e.hidden = true; e.airborne = true; e.z = 0; return go(e, 'under', null); }
      return;
    }
    case 'under': { // 0x80C3608: up to 8 times 7/8 the dash (when MegaMan stands on a panel it can reach, 0x80EFA6C) / 1/8 thrown drills; then towers
      if (e.stateT < 30) return;
      if (m.cnt < 8) { m.cnt++; return go(e, rnd(api, 8) !== 2 ? 'dash' : 'throw', null); }
      m.cnt = 0; return go(e, 'towers', null);
    }
    case 'dash': { // 0x80C36DC: he comes up at the front of his area in MegaMan's row (animation 5, counter window 20) 17 frames, then rushes down
      // the row at the dash speed with his drill (t3 via 0x80E1CE4), hitting; off the field, back underground
      const t = e.stateT;
      if (t === 0) { let x = -1; for (let c = 0; c <= 5; c++) if (api.side(c, p.y) === 'e' && free(api, c, p.y)) { x = c; break; } if (x < 0) { e.think = 30; return go(e, 'under', null); } e.x = x; e.y = p.y; e.drawX = x; e.drawY = p.y; e.hidden = false; e.airborne = false; setAnim(e, 'dash'); counter(e, 20); m.fx = x; m.hit = false; }
      if (t > 17) { m.fx -= T.dash[1] / 40; e.drawX = m.fx; e.airborne = true; const c = Math.round(m.fx); if (!m.hit && p.x === c && p.y === e.y) { m.hit = true; api.hitPlayerCells([[c, e.y]], T.dash[0]); } if (m.fx < -1) { e.hidden = true; [e.x, e.y] = m.home; e.drawX = e.x; e.drawY = e.y; e.think = 30; go(e, 'under', null); } }
      return;
    }
    case 'throw': { // 0x80C3A30: drills (t3 via 0x80E22C6) shoot down up to 3 rows from his side's back edge at the throw speed; he comes up at home after
      const t = e.stateT;
      if (t === 0) { const rows = [0, 1, 2].sort(() => api.rng() - 0.5).slice(0, 1 + rnd(api, 3)); for (const y of rows) drill(y); }
      if (t === 60) { [e.x, e.y] = m.home; e.drawX = e.x; e.drawY = e.y; e.hidden = false; e.airborne = false; setAnim(e, 'idle'); }
      if (t >= 60 + T.gap) { e.think = 1; go(e, 'idle', null); }
      return;
    }
    case 'towers': { // 0x80C3834: 90; drills burst up (t3 0x5E via 0x80E1F40) under panels of MegaMan's area (0x80C3B4E — his panel and others);
      // when the first one is done (0x80C3928) he stands on that panel (frame 4, collision on, counter window 10 at its 8th frame) for 14,
      // then rises at byte 7 px a frame (0x80C3986: collision off past 60, out of sight past 160); 30; a shake (0x8022B68) and 90; 60; home
      const t = e.stateT;
      if (t === 90) { m.towers = [[p.x, p.y]]; const a = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && !(x === p.x && y === p.y)) a.push([x, y]); for (let i = 0; i < 2 && a.length; i++) m.towers.push(a.splice(rnd(api, a.length), 1)[0]); }
      if (t >= 90 && t < 120) { e.highlight = (t >> 2) & 1 ? [m.towers] : null; return; }
      if (t === 120) { e.highlight = null; for (const [x, y] of m.towers) tower(x, y); }
      if (t === 160) { [e.x, e.y] = m.towers[0]; e.drawX = e.x; e.drawY = e.y; e.z = 0; e.hidden = false; e.airborne = false; setAnim(e, 'charge'); }
      if (t === 168) counter(e, 10);
      if (t >= 174 && t < 190) { e.z = (t - 173) * 10; if (e.z > 60) e.airborne = true; if (e.z > 160) e.hidden = true; }
      if (t === 190) { e.hidden = true; e.airborne = true; e.z = 0; }
      if (t === 220) s.effects.push({ kind: 'shake', t: 0, life: 10 });
      if (t === 370) { [e.x, e.y] = m.home; e.drawX = e.x; e.drawY = e.y; e.hidden = false; e.airborne = false; setAnim(e, 'idle'); e.think = 1; go(e, 'idle', null); }
      return;
      return;
    }
  }
  function drill(y) { let fx = 6; obj(api, e, { t: 0, step(h) { fx -= T.throw[1] / 40; const c = Math.round(fx); h.draw = { key: 'bn3drillman', seq: 'drillFly', t: h.t, x: fx, y, z: 0 }; if (c < 0) return false; if (p.x === c && p.y === y) { api.hitPlayerCells([[c, y]], T.throw[0]); return false; } return true; } }); }
  function tower(x, y) { obj(api, e, { t: 0, step(h) { h.draw = { key: 'bn3drillman', seq: 'drillUp', t: h.t, x, y, z: Math.max(0, 20 - h.t * 4) }; if (h.t >= 3 && h.t < 30) api.hitPlayerCells([[x, y]], T.tower); return h.t < 40; } }); }
}

// ======================= Alpha =======================
// t1 0x62 (0x80D3DE0), sprite 2/7 (head 0–6, core 7–15), two versions (Alpha, Alpha Ω). Table 0x80AEE80 (6 bytes): body, claw, head shot,
// head beam, spear, rocket; each damage is the byte × 2. He fills the back: core and head at panel (4, 1) (BN3 (5, 2)), claws at (3, 0) and
// (5, 1), and a shield (t3 0xA0, 40 HP) over the core: while it holds (0x80D46F6) the core can't be hurt; core frame 7 / 8 (20 or less) / 10 (0x80D4710).
// The big body behind is a background (t4 0x2A) and isn't drawn here.
// Decision 0x80D40B0: 150 at the start; then 3 claw sweeps, then one pick: above half HP a cycle (Alpha 0x80D4154: beam, shots; Ω 0x80D41E0:
// beam, shots, beam, gold sweep, shots), at half or below a random list (Alpha: spear or rocket, then beam; Ω 0x80D41E5 / 0x80D41E9).
const ALPHA = [{ arm: 50, shot: 20, beam: 80, spear: 60, rocket: 100 }, { arm: 100, shot: 50, beam: 200, spear: 200, rocket: 300 }];
const ALPHA_UP = [['beam', 'shots'], ['beam', 'shots', 'beam', 'gold', 'shots']];
const ALPHA_LOW = [[['spear', 'beam'], ['rocket', 'beam']], [['shots', 'gold', 'beam', 'spear'], ['gold', 'beam', 'spear', 'rocket']]];
function alpha(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 1), T = ALPHA[v], m = e.mem;
  if (!m.init) { m.init = true; e.x = e.drawX = 4; e.y = e.drawY = 1; m.shield = 40; m.lastHp = e.hp; m.wait = 150; m.n = 0; m.up = 0; m.low = 0; m.arms = [{ x: 3, y: 0, at: [3, 0] }, { x: 5, y: 1, at: [5, 1] }]; m.head = 'head';
    obj(api, e, { t: 0, step(h) { if (e.hp <= 0) return false; h.draw = { key: 'bn3alpha', seq: m.head, t: h.t, x: e.x, y: e.y, z: 0 }; return true; } });
    m.arms.forEach((a, i) => obj(api, e, { t: 0, step(h) { if (e.hp <= 0) return false; h.draw = { key: 'bn3alphaarm', seq: a.seq || 'idle', t: h.t, x: a.x, y: a.y, z: a.z || 0 }; return true; } }));
  }
  // the shield takes the hits while it stands (app: hits on the core come off the shield's 40 HP, the core keeps its HP)
  if (e.hp < m.lastHp && m.shield > 0) { m.shield = Math.max(0, m.shield - (m.lastHp - e.hp)); e.hp = m.lastHp; }
  m.lastHp = e.hp;
  if (!/core(Charge|Spear|Rocket|After)/.test(e.anim)) setAnim(e, m.shield > 20 ? 'core' : m.shield > 0 ? 'coreCracked' : 'coreOpen');
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (m.wait > 0) { m.wait--; return; }
      if (++m.n <= 3) return go(e, 'claws', null);
      m.n = 0;
      if (e.hp * 2 >= e.maxHp) { const L = ALPHA_UP[v]; return go(e, L[m.up++ % L.length], null); }
      const L = ALPHA_LOW[v][rnd(api, 2)]; return go(e, L[m.low++ % L.length], null);
    }
    case 'claws': case 'gold': { // 0x80D43D8: the first claw (c = 1, or 2 = gold for 0x34), 30; the second, 60; both back (0x80EB648)
      const t = e.stateT, gold = e.state === 'gold';
      if (t === 0) sweep(m.arms[0], gold);
      if (t === 30) sweep(m.arms[1], gold);
      if (t >= 90) { e.think = 1; go(e, 'idle', null); }
      return;
    }
    case 'shots': { // 0x80D446C → head 0x80EAEAC: frame 3 and sound 0x11D, 36; frame 4 for 180, a shot every 15 (0x80EB03C: at MegaMan's panel
      // or one near it, sound 0xE0, t3 via 0x80EC8FA), core counter window 10; frame 5, 2
      const t = e.stateT;
      if (t === 0) { m.head = 'headOut'; snd(api, 0x11D); }
      if (t === 36) { m.head = 'headFire'; counter(e, 10); }
      if (t > 36 && t <= 216 && (t - 36) % 15 === 0) { const x = Math.max(0, Math.min(2, p.x + (rnd(api, 4) === 0 ? rnd(api, 3) - 1 : 0))), y = Math.max(0, Math.min(2, p.y + (rnd(api, 4) === 0 ? rnd(api, 3) - 1 : 0))); snd(api, 0xE0); laser(x, y); }
      if (t === 216) m.head = 'headIn';
      if (t === 218) m.head = 'head';
      if (t >= 230) { e.think = 1; go(e, 'idle', null); }
      return;
    }
    case 'beam': { // 0x80D449E → head 0x80EAF90: frame 6 and sound 0x138, 50; then t3 via 0x80ECAAC from the head (damage byte 3 × 2), core
      // counter window 20, 35; back at 230
      const t = e.stateT;
      if (t === 0) { m.head = 'headSlam'; snd(api, 0x138); }
      if (t === 50) { counter(e, 20); m.beamRow = p.y; }
      if (t >= 50 && t < 85) { for (let x = 0; x <= 2; x++) s.effects.push({ kind: 'bfx', key: 'bn3alphalaser', seq: 'beam', x, y: m.beamRow, z: 0, t: 0, life: 1 }); if (t >= 52) api.hitPlayerCells([[0, m.beamRow], [1, m.beamRow], [2, m.beamRow]], T.beam); }
      if (t === 85) m.head = 'head';
      if (t >= 230) { e.think = 1; go(e, 'idle', null); }
      return;
    }
    case 'spear': { // 0x80D4214: claws back 20; core frame 12, sound 0x93, 45 (at 10 left: t3 0xA4 from the panel ahead, damage byte 4 × 2);
      // frame 13 while it lasts; frame 15, 13; the shield is back to 40 (0x80EBB50)
      const t = e.stateT;
      if (t === 20) { setAnim(e, 'coreCharge'); snd(api, 0x93); }
      if (t === 65) { setAnim(e, 'coreSpear'); counter(e, 10); }
      if (t >= 65 && t < 95) { const reach = Math.min(4, 1 + ((t - 65) >> 2)); const cells = []; for (let k = 1; k <= reach; k++) cells.push([e.x - k, e.y]); api.hitPlayerCells(cells.filter(([x]) => x >= 0), T.spear); }
      if (t === 95) setAnim(e, 'coreAfter');
      if (t >= 108) { m.shield = 40; setAnim(e, 'core'); e.think = 1; go(e, 'idle', null); }
      return;
    }
    case 'rocket': { // 0x80D4304: claws back 20; core frame 14, sound 0x93, 20; counter window 10 and t3 0xA6 (sprite 4/0x5D) from the panel ahead:
      // 10 frames, then 4 px a frame along the row (sound 0x94); on a hit or the field's end it bursts (shake, sound 0xED); 120; shield back to 40
      const t = e.stateT;
      if (t === 20) { setAnim(e, 'coreRocket'); snd(api, 0x93); }
      if (t === 40) { counter(e, 10); rocket(e.x - 1, e.y); }
      if (t === 60) setAnim(e, 'core');
      if (t >= 160) { m.shield = 40; e.think = 1; go(e, 'idle', null); }
      return;
    }
  }
  function sweep(a, gold) { // the claw (t3 0x9E 0x80EB390): up out of sight, then it swings down a column, top row to bottom (angle 0x94 → 0x6C, 2 a frame),
    // hitting each panel it passes (0x80EB5B0); column: Alpha's random one of MegaMan's area (0x80013E0), gold: MegaMan's front column (BN3 x 3)
    const col = gold ? 2 : rnd(api, 3); let t = 0; snd(api, 0x92); a.seq = gold ? 'gold' : 'idle';
    obj(api, e, { t: 0, step() { t++;
      if (t < 16) { a.z = t * 6; return true; }
      if (t < 26) { a.x = col; a.y = -1; a.z = 40; return true; }
      if (t < 46) { const f = (t - 26) / 20; a.seq = gold ? 'gold' : 'swing'; a.y = -0.5 + f * 3; a.z = 20 - f * 20; const y = Math.round(a.y); if (y >= 0 && y <= 2) api.hitPlayerCells([[col, y]], T.arm); return true; }
      if (t < 56) { a.z = (t - 46) * 4; return true; }
      a.x = a.at[0]; a.y = a.at[1]; a.z = 0; a.seq = 'idle'; return false; } });
  }
  function laser(x, y) { obj(api, e, { t: 0, step(h) { h.draw = { key: 'bn3alphalaser', seq: h.t < 4 ? 'thin' : 'flash', t: h.t, x, y, z: 0 }; if (h.t === 4) api.hitPlayerCells([[x, y]], T.shot); return h.t < 10; } }); }
  function rocket(x0, y) { let fx = x0; obj(api, e, { t: 0, step(h) {
    h.draw = { key: 'bn3alpharocket', seq: 'fly', t: h.t, x: fx, y, z: 0 };
    if (h.t === 10) snd(api, 0x94);
    if (h.t > 10) fx -= 0.1;
    const c = Math.round(fx);
    if ((p.x === c && p.y === y) || fx < -0.5) { if (c >= 0) api.hitPlayerCells([[c, y]], T.rocket); snd(api, 0xED); s.effects.push({ kind: 'shake', t: 0, life: 30 }); s.effects.push({ kind: 'blast', x: Math.max(0, c), y, t: 0 }); return false; }
    return true; } });
  }
}

// ======================= Punk =======================
// t1 0x43 (0x80C89B0), sprite 2/11. Table 0x80AEC30 (9 bytes): 0 screw damage 30 / 60 / 100 / 200, 1 punch damage, 3 the turn speed,
// 6 smash damage 20 / 40 / 80 / 150, 7 wait 64 / 64 / 80 / 80. State list 0x80C8A74: 0xA move 0x80C8DD8, 0xB punch 0x80C8EC8,
// 0xC Screw Crusher 0x80C8F54 (mode +5), 0xD smash 0x80C9544. Decision 0x80C8C66 (counter +0x77):
// 20 rounds → smash; MegaMan in his row → move (0x80C9776) and wait; else after a while (+6 ≥ 50) half the time the Screw Crusher
// (mode 1 below half HP, else 0); after a move, from the top or bottom row 8 in 16 the Screw Crusher mode 2; then if MegaMan is in his row
// with nothing between, the punch; else a wait (0x80C8DD0) and the round counts.
const PUNK = [{ screw: 30, punch: 30, smash: 20, wait: 64, w: [42, 36, 28, 20] }, { screw: 60, punch: 60, smash: 40, wait: 64, w: [42, 36, 28, 20] },
  { screw: 100, punch: 100, smash: 80, wait: 80, w: [36, 20, 16, 10] }, { screw: 200, punch: 200, smash: 150, wait: 80, w: [36, 20, 16, 10] }];
function punk(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = PUNK[v], m = e.mem;
  m.rounds ??= 0; m.timer = (m.timer || 0) + 1;
  if (stepMove(e)) return;
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (--e.think > 0) return;
      if (m.rounds >= 20) { m.rounds = 0; return go(e, 'smash', null); }
      if (m.timer >= 150 && rnd(api, 2)) { m.timer = 0; m.mode = e.hp * 2 < e.maxHp ? 1 : 0; return go(e, 'screwStart', 'move'); }
      const dests = own(api, e, (x, y) => !(x === e.x && y === e.y));
      if (!dests.length) { m.mode = 1; return go(e, 'screwStart', 'move'); }
      return move(e, dests[rnd(api, dests.length)], T.wait, 'after');
    }
    case 'after': {
      if (e.y !== 1 && rnd(api, 16) >= 8) { m.mode = 2; return go(e, 'screwStart', 'move'); }
      if (p.y === e.y) return go(e, 'punch', null);
      m.rounds++; e.think = T.w[rnd(api, 4)]; return go(e, 'idle', null);
    }
    case 'punch': { // 0x80C8EE4: counter window 10, frame 3, sound 0xBD, 24; then t3 0x74 (sprite 4/0x40): his arm shoots down the row
      const t = e.stateT;
      if (t === 0) { setAnim(e, 'ready'); counter(e, 10); snd(api, 0xBD); }
      if (t === 24) { const y = e.y; let fx = e.x - 1;
        obj(api, e, { t: 0, step(h) { fx -= 0.25; const c = Math.round(fx); h.draw = { key: 'bn3punk', seq: 'ready', t: 0, x: fx, y, z: 0 }; if (c < 0) return false; if (p.x === c && p.y === y) { api.hitPlayerCells([[c, y]], T.punch); s.effects.push({ kind: 'blast', x: c, y, t: 0 }); return false; } return true; } }); }
      if (t >= 60) { setAnim(e, 'idle'); m.rounds++; e.think = T.w[rnd(api, 4)]; go(e, 'idle', null); }
      return;
    }
    case 'screwStart': { // 0x80C8F78: frame 6 for 9, then sound 0x133, collision on and counter window 10; then the roll
      if (e.stateT === 9) { snd(api, 0x133); counter(e, 10); go(e, 'screw', null); }
      return;
    }
    case 'screw': { // 0x80C8FBC: frame 7 (the ball), his body hits as it rolls. Mode 0 (0x80C9000): diagonally at 0x80C9048 speeds (about a
      // panel and a row every 9 frames), bouncing off the top and bottom rows, off the field's edge and home. Mode 1 (0x80C9188): left at 2 px
      // a frame on a sine across the rows. Mode 2 (0x80C930C): along his row to MegaMan's column, then up or down it. Then frame 8, 30.
      const t = e.stateT;
      if (t === 0) { setAnim(e, 'screw'); m.home = [e.x, e.y]; m.fx = e.x; m.fy = e.y; m.vy = e.y === 0 ? 1 : e.y === 2 ? -1 : (rnd(api, 2) ? 1 : -1); m.phase = 0; m.turned = false; }
      if (m.mode === 0) { m.fx -= 0.11; m.fy += m.vy * 0.11; if (m.fy <= 0) { m.fy = 0; m.vy = 1; } if (m.fy >= 2) { m.fy = 2; m.vy = -1; } }
      else if (m.mode === 1) { m.fx -= 0.05; m.phase += 0.08; m.fy = 1 + Math.sin(m.phase) * 1.2; m.fy = Math.max(0, Math.min(2, m.fy)); }
      else { if (!m.turned) { m.fx -= 0.1; if (Math.round(m.fx) <= p.x) { m.fx = Math.round(m.fx); m.turned = true; m.vy = e.y === 0 ? 1 : -1; } } else { m.fy += m.vy * 0.1; if (m.fy < -0.5 || m.fy > 2.5) m.fx = -2; } }
      e.drawX = m.fx; e.drawY = m.fy; e.airborne = true;
      const c = Math.round(m.fx), r = Math.round(m.fy);
      if (c >= 0 && c <= 5 && r >= 0 && r <= 2) api.hitPlayerCells([[c, r]], T.screw);
      if (m.fx < -1) { [e.x, e.y] = m.home; e.drawX = e.x; e.drawY = e.y; e.airborne = false; setAnim(e, 'land'); return go(e, 'screwEnd', null); }
      return;
    }
    case 'screwEnd': if (e.stateT >= 30) { setAnim(e, 'idle'); e.think = 1; go(e, 'idle', null); } return;
    case 'smash': { // 0x80C9570: he leaves the field (collision off); up to 3 times he appears in front of MegaMan (0x80C9930), frame 4 for 25
      // (counter window 10), frame 5 with sound 0x7F: the panel ahead is hit (0x80D693C, damage byte 6) at once and again 16 frames on; 23; home
      const t = e.stateT;
      if (t === 0) { m.home = [e.x, e.y]; e.hidden = true; e.airborne = true; m.k = 0; m.t0 = 20; }
      if (t === m.t0) { if (m.k >= 3) { e.hidden = false; e.airborne = false; [e.x, e.y] = m.home; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'idle'); e.think = 30; return go(e, 'idle', null); }
        const x = p.x + 1, y = p.y; if (x <= 5 && !api.at(x, y)) { e.x = e.drawX = x; e.y = e.drawY = y; e.hidden = false; e.airborne = false; setAnim(e, 'armsUp'); } m.k++; }
      if (!e.hidden && t === m.t0 + 25) { counter(e, 10); setAnim(e, 'smash'); snd(api, 0x7F); m.cell = [e.x - 1, e.y]; }
      if (!e.hidden && (t === m.t0 + 25 || t === m.t0 + 25 + 16)) api.hitPlayerCells([m.cell], T.smash);
      if (t === m.t0 + 25 + 23) { e.hidden = true; e.airborne = true; m.t0 = t + 10; }
      return;
    }
  }
}

// ======================= KingMan =======================
// t1 0x3E (0x80C71E0), sprite 2/12. Table 0x80AEBD0 (11 bytes): 0 body (× 2: 50 / 100 / 150 / 300), 1 pawn slash 30 / 60 / 100 / 200,
// 2 pawn HP 5 (passed as r3 to 0x80E4088, kept at +0x24), 3 knight damage (× 2), 4 knight byte 100, 5 knight wait 50 / 40 / 30 / 30, 9 checkmate HP (× 2), 10 his wait
// 255 / 200 / 160 / 120. His pieces (sprite 4/0x3D): pawns t3 0x6D at BN (4, 3) / (4, 1), knight t3 0x6E at (5, 2) — app (3, 2), (3, 0), (4, 1).
// State list 0x80C72F4: 9 decision 0x80C7370, 0xA warp (shared 0x80B954C), 0xB checkmate jump 0x80C7518.
// Decision: checkmate (0x80C794C: MegaMan in his back column, HP at most byte 9 × 2, every piece standing) → 0xB; else when MegaMan comes
// into his row he warps off it (0x80BB810) after 20; then waits byte 10.
const KING = [{ body: 50, slash: 30, pawnHp: 5, kick: 50, knightHp: 100, kwait: 50, mate: 50, wait: 255 }, { body: 100, slash: 60, pawnHp: 5, kick: 100, knightHp: 100, kwait: 40, mate: 100, wait: 200 },
  { body: 150, slash: 100, pawnHp: 5, kick: 150, knightHp: 100, kwait: 30, mate: 150, wait: 160 }, { body: 300, slash: 200, pawnHp: 5, kick: 300, knightHp: 100, kwait: 30, mate: 300, wait: 120 }];
function kingman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = KING[v], m = e.mem;
  if (!m.init) { m.init = true; e.x = e.drawX = 5; e.y = e.drawY = 1; m.pieces = []; pawn(3, 2); pawn(3, 0); knight(4, 1); e.think = T.wait; }
  if (stepMove(e)) return;
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (p.x === 0 && p.hp <= T.mate && m.pieces.every(o => o.hp > 0 && o.state === 'idle')) return go(e, 'mate', null);
      if (p.y === e.y && !m.dodge) { m.dodge = 20; }
      if (m.dodge && --m.dodge === 0) { const d = own(api, e, (x, y) => y !== p.y && x >= 4); if (d.length) return move(e, d[rnd(api, d.length)], T.wait, 'idle'); }
      return;
    }
    case 'mate': { // 0xB (0x80C7540): battle message 0x30, then frame 3 and an arc (7 up, −0x6000 a frame) onto MegaMan's panel; landing: counter
      // window 10, shake (0, 10), sound 0x7E, his body hits; 50; back home (effect 6 / 7)
      const t = e.stateT;
      if (t === 0) { m.home = [e.x, e.y]; m.tgt = [p.x, p.y]; setAnim(e, 'jump'); e.airborne = true; }
      if (t < 37) { const f = t / 37; e.drawX = m.home[0] + (m.tgt[0] - m.home[0]) * f; e.drawY = m.home[1] + (m.tgt[1] - m.home[1]) * f; e.z = 7 * t - 0.1875 * t * t; }
      if (t === 37) { e.z = 0; e.airborne = false; counter(e, 10); s.effects.push({ kind: 'shake', t: 0, life: 10 }); snd(api, 0x7E); api.hitPlayerCells([m.tgt], T.body); }
      if (t === 37 + 50) { [e.x, e.y] = m.home; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'idle'); e.think = T.wait; go(e, 'idle', null); }
      return;
    }
  }
  function pawn(x, y) { // t3 0x6D: stands 30, then (0x80E419C) slashes when MegaMan is in its row (frame 1 for 30, frame 2: the panel ahead,
    // sound 0x75, damage byte 1), else steps a row toward him if it can (1 px a frame); knocked down (frame 3, sound 0x70) it lies 360 then stands
    const P = body(api, e, { sprite: 'bn3kingpiece', anim: 'pawn', hp: T.pawnHp, noHp: true, x, y, drawX: x, drawY: y, t: 0, stepFn(h) { h.t++;
      if (h.t === 30) { if (p.y === h.y) { h.anim = 'pawnRaise'; h.animT = 0; h.act = 'slash'; } else { const ny = h.y + Math.sign(p.y - h.y); if (!api.at(h.x, ny)) { h.y = ny; h.drawY = ny; } h.t = 0; } }
      if (h.act === 'slash' && h.t === 60) { h.anim = 'pawnSlash'; h.animT = 0; snd(api, 0x75); api.hitPlayerCells([[h.x - 1, h.y]], T.slash); }
      if (h.act === 'slash' && h.t === 90) { h.anim = 'pawn'; h.act = null; h.t = 0; }
      return true; } });
    track(P, () => pawn(x, y));
  }
  function knight(x, y) { // t3 0x6E: waits byte 5, then an arc onto MegaMan's panel (0x8001082); landing: shake, sound 0x134, the hit
    // (0x80D6B6A, damage byte 3 × 2); knocked down: frame 7, 360, back (app: it jumps home 40 after landing)
    const K = body(api, e, { sprite: 'bn3kingpiece', anim: 'knight', hp: T.knightHp, noHp: true, x, y, drawX: x, drawY: y, t: 0, stepFn(h) { h.t++;
      if (h.t === T.kwait + 60) { h.from = [h.x, h.y]; h.to = [p.x, p.y]; h.airborne = true; }
      if (h.from && h.t > T.kwait + 60 && h.t <= T.kwait + 97) { const k = h.t - T.kwait - 60, f = k / 37; h.drawX = h.from[0] + (h.to[0] - h.from[0]) * f; h.drawY = h.from[1] + (h.to[1] - h.from[1]) * f; h.z = 7 * k - 0.1875 * k * k;
        if (k === 37) { h.z = 0; h.x = h.to[0]; h.y = h.to[1]; h.airborne = false; s.effects.push({ kind: 'shake', t: 0, life: 10 }); snd(api, 0x134); api.hitPlayerCells([h.to], T.kick); } }
      if (h.from && h.t === T.kwait + 137) { h.x = x; h.y = y; h.drawX = x; h.drawY = y; h.from = null; h.t = 0; }
      return true; } });
    track(K, () => knight(x, y));
  }
  function track(o, again) { m.pieces.push(o); const w = { t: 0 }; obj(api, e, { t: 0, step(h) { if (e.hp <= 0) return false; if (o.hp > 0) return true;
    if (!w.down) { w.down = true; snd(api, 0x70); m.pieces = m.pieces.filter(q => q !== o); }
    h.draw = { key: 'bn3kingpiece', seq: o.anim === 'knight' ? 'knightDown' : 'pawnDown', t: 0, x: o.x, y: o.y, z: 0 };
    if (++w.t >= 360) { again(); return false; } return true; } }); }
}

// ======================= MistMan =======================
// t1 0x47 (0x80CAC10), sprite 2/13. Table 0x80AEC90 (13 bytes): 1 genie punch 40 / 80 / 120 / 200, 5 mist 40 / 80 / 120 / 200,
// 7 wait 30 / 25 / 20 / 20, 12 move wait (+ 14) 1 / 8 / 6 / 5. State list 0x80CACC8: 9 decision 0x80CAD5E, 0xA move 0x80CAFBC
// (frames 3 → 4), 0xB blow 0x80CB090 (frame 5 for 13, frame 6 with effect 0x41, counter window 10, the mist told to act 0x80E63B4),
// 0xC / 0xD lamp rub 0x80CB112 / 0x80CB156 (effect 0x42, 50, battle messages 0x3A / 0x3B).
// Decision: moves (0x80CB1B4: a free panel of his, off his row first) 7 / 6 / 6 / 5 times, sending out his mist after a move (t3 0x78 from
// the panel ahead, 0x80E6370) if it is gone and blowing it on while it is out; then the rub (below ¼ HP the second one).
// The mist (sprite 4/0x49): drifts a panel left or right along its row (0x80E6514, 0xB333 a frame); every 10 frames, with MegaMan right
// beside it in its row and no cool-down, the genie (t3 0x7A, sprite 4/0x44) rises from it (sound 0xB6, 21; counter window 20 on MistMan)
// and punches the panel toward him (frame 4, sound 0x7F, the hit 4 frames in; 0x80D693C); cool-down 60 (0x80E65C0).
const MIST = [{ punch: 40, mist: 40, wait: 30, mw: 15, moves: 7 }, { punch: 80, mist: 80, wait: 25, mw: 22, moves: 6 }, { punch: 120, mist: 120, wait: 20, mw: 20, moves: 6 }, { punch: 200, mist: 200, wait: 20, mw: 19, moves: 5 }];
function mistman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = MIST[v], m = e.mem;
  m.n ??= 0;
  if (stepMove(e)) return;
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (--e.think > 0) return;
      if (m.n < T.moves) { m.n++; const d = own(api, e, (x, y) => !(x === e.x && y === e.y) && (y !== e.y || rnd(api, 3) === 0)); if (d.length) return move(e, d[rnd(api, d.length)], T.mw, 'sendMist'); return go(e, 'sendMist', null); }
      m.n = 0; return go(e, 'rub', null);
    }
    case 'sendMist': if (!m.wisp || m.wisp.gone) wisp(e.x - 1, e.y); return go(e, m.wisp && !m.wisp.fresh ? 'blow' : 'idle', null);
    case 'blow': {
      const t = e.stateT;
      if (t === 0) setAnim(e, 'rub');
      if (t === 13) { setAnim(e, 'blow'); counter(e, 10); if (m.wisp && !m.wisp.gone) m.wisp.push = Math.sign(p.x - m.wisp.x) || -1; }
      if (t >= 23) { setAnim(e, 'idle'); e.think = T.wait; go(e, 'idle', null); }
      return;
    }
    case 'rub': {
      const t = e.stateT;
      if (t === 0) { setAnim(e, 'rub'); if (m.wisp) m.wisp.gone = true; }
      if (t >= 50) { setAnim(e, 'idle'); e.think = T.wait; go(e, 'idle', null); }
      return;
    }
  }
  function wisp(x, y) {
    const w = m.wisp = { x, y, gone: false, fresh: true, cool: 0, t: 0, fx: x }; snd(api, 0xB6);
    obj(api, e, { t: 0, step(h) { if (e.hp <= 0 || w.gone) { w.gone = true; return false; } w.t++; if (w.t > 30) w.fresh = false;
      if (w.punch) { const k = ++w.punch;
        h.draw = { key: 'bn3genie', seq: k < 21 ? 'rise' : 'punch', t: k, x: w.x, y: w.y, z: 0, flip: w.dir > 0 };
        if (k === 13) counter(e, 20);
        if (k === 21) snd(api, 0x7F);
        if (k === 25) api.hitPlayerCells([[w.x + w.dir, w.y]], T.punch);
        if (k >= 42) { w.punch = 0; w.cool = 60; }
        return true; }
      if (w.cool > 0) w.cool--;
      if (w.push || w.t % 90 === 0) { let d = w.push || (rnd(api, 2) ? 1 : -1); w.push = 0; if (w.x + d < 0 || w.x + d > 5) d = -d; w.tx = w.x + d; }
      if (w.tx != null) { w.fx += Math.sign(w.tx - w.fx) * 0.07; if (Math.abs(w.fx - w.tx) < 0.07) { w.fx = w.x = w.tx; w.tx = null; } }
      if (w.t % 10 === 0 && !w.cool && w.tx == null && p.y === w.y && Math.abs(p.x - w.x) === 1) { w.dir = p.x - w.x; w.punch = 1; snd(api, 0xB6); }
      if (w.t % 60 === 0) api.hitPlayerCells([[w.x, w.y]], T.mist);
      h.draw = { key: 'bn3mistwisp', seq: 'mist', t: w.t, x: w.fx, y: w.y, z: 0 };
      return true; } });
  }
}

// ======================= BowlMan =======================
// t1 0x51 (0x80CD3F0), sprite 2/14. Table 0x80AED80 (8 bytes): 1 move wait 20 / 17 / 14 / 10, 2 pin damage 40 / 80 / 120 / 200,
// 3 pin shots 15 / 19 / 22 / 25, 4 standing pin byte, 5 ball damage 40 / 80 / 120 / 200. State list 0x80CD4A0: 0xA move (0x80CAFBC),
// 0xB pin shots 0x80CD85C, 0xC set pins 0x80CD9B4, 0xD bowl 0x80CDA24.
// Decision (0x80CD540; V3 / Ω 0x80CD78A): two moves (wait byte 1), then a move (0x80CDB48) and the pin shots; after 3 rounds (V3 / Ω: 2)
// the bowling: set pins, line up behind them (0x80CDDC6), bowl, move, wait.
// Pin shots: frame 3 for 12, 20, frame 5 (counter window 10): byte 3 pins (t3 0x87, frame 8), one every 14 frames (sound 0xE0 at 14 and
// 7 left) on his row, the row above, the row below in turn (0x80CD988). Set pins: up to 3 standing pins (t3 0x8A, frame 11, HP 40) on his
// side (0x80CDC34), 90. Bowl: frame 6, the ball (t3 0x8B, frame 13) from the panel ahead, frame 7 (counter window 10), it rolls 7 px a
// frame; each pin it knocks over arcs one pin onto MegaMan's panel or one beside him in his row (0x80E893E).
const BOWL = [{ mw: 20, pin: 40, shots: 15, ball: 40, rounds: 3, ps: 5 }, { mw: 17, pin: 80, shots: 19, ball: 80, rounds: 3, ps: 6 }, { mw: 14, pin: 120, shots: 22, ball: 120, rounds: 2, ps: 7 }, { mw: 10, pin: 200, shots: 25, ball: 200, rounds: 2, ps: 8 }]; // ps: pin speed, table byte 7 (80 / 96 / 112 / 128) << 12 as the pin's +0x40 (0x80E816C) — px a frame
function bowlman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = BOWL[v], m = e.mem;
  m.mv ??= 0; m.rounds ??= 0; m.pins ??= [];
  if (stepMove(e)) return;
  const spot = () => { const d = own(api, e, (x, y) => !(x === e.x && y === e.y)); return d.length ? d[rnd(api, d.length)] : null; };
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (--e.think > 0) return;
      if (m.rounds >= T.rounds) { m.rounds = 0; return go(e, 'setPins', null); }
      if (m.mv < 2) { m.mv++; const d = spot(); return d ? move(e, d, T.mw, 'idle') : (e.think = T.mw, undefined); }
      m.mv = 0; m.rounds++; const d = spot(); return d ? move(e, d, 10, 'shots') : go(e, 'shots', null);
    }
    case 'shots': {
      const t = e.stateT;
      if (t === 0) setAnim(e, 'ready');
      if (t === 32) { setAnim(e, 'fire'); counter(e, 10); m.k = 0; }
      if (t >= 32 && (t - 32) % 14 === 0 && m.k < T.shots) { const y = e.y + [0, -1, 1][m.k % 3]; m.k++; snd(api, 0xE0); if (y >= 0 && y <= 2) pinShot(e.x, y); /* launched from his own panel ([r5+0x12], 0x80CD956) */ }
      if (t >= 32 + T.shots * 14 + 10) { setAnim(e, 'idle'); e.think = 5; go(e, 'idle', null); }
      return;
    }
    case 'setPins': {
      const t = e.stateT;
      if (t === 0) { m.pins = m.pins.filter(o => o.hp > 0); const free = []; for (let x = 3; x <= 4; x++) for (let y = 0; y < 3; y++) if (!api.at(x, y) && !(x === e.x && y === e.y)) free.push([x, y]); while (m.pins.length < 3 && free.length) { const [x, y] = free.splice(rnd(api, free.length), 1)[0]; m.pins.push(body(api, e, { sprite: 'bn3bowlman', anim: 'pin', hp: 40, noHp: true, x, y, drawX: x, drawY: y, stepFn: () => true })); } }
      if (t >= 20 + 90) { const lane = m.pins.find(o => o.hp > 0); const y = lane ? lane.y : e.y; const d = !api.at(5, y) || api.at(5, y) === e ? [5, y] : null; return d ? move(e, d, 10, 'bowl') : go(e, 'bowl', null); }
      return;
    }
    case 'bowl': {
      const t = e.stateT;
      if (t === 0) setAnim(e, 'roll');
      if (t === 2) { setAnim(e, 'release'); counter(e, 10); snd(api, 0x8B); ball(e.x - 1, e.y); }
      if (t >= 2 + 54) { setAnim(e, 'idle'); e.think = T.mw; go(e, 'idle', null); }
      return;
    }
  }
  // Pin shot t3 0x87 (0x80E8024): a shootable object, HP 6 + 0x2C × its byte 5 — 6 on V1, 50 on V2+ (byte 5 = [r5+7], 0 on V1, 0x80CD93C);
  // destroyed (0x80E80D6) it bursts (effect 0, sound 0x76), and a V1 pin (byte 5 = 0) also arcs a pin onto MegaMan (0x80E8180 → t3 0x89).
  function pinShot(x0, y) { body(api, e, { sprite: 'bn3bowlman', anim: 'pinFly', hp: v ? 50 : 6, noHp: true, x: x0, y, drawX: x0, drawY: y, fx: x0,
    onDeath(st) { if (e.hp <= 0) return; st.effects.push({ kind: 'blast', x: this.x, y: this.y, t: 0 }); snd(api, 0x76); if (!v) knocked(this.x, this.y); },
    stepFn(h) { h.fx -= T.ps / 40; const c = Math.round(h.fx); h.drawX = h.fx; h.x = Math.max(0, Math.min(5, c));
      if (c < 0) { h.onDeath = null; return false; }
      if (c === p.x && y === p.y) { api.hitPlayerCells([[c, y]], T.pin); h.onDeath = null; return false; } return true; } }); }
  // A pin the ball knocks over (0x80E877E, hit flag 0x1000000 → 0x80E893E) sends one pin (t3 0x89, 0x80E84AC; sound 0x37) in an arc
  // (4 px a frame, 0x8001082) onto a panel picked by 0x80DCBFC from offsets 0x80DCC68 round MegaMan — his own panel 5 times in 8,
  // the one behind him once, the one ahead twice — among his area's panels; it hits that panel as it lands.
  function knocked(x0, y0) { const opts = [0, 0, 0, 0, 0, -1, 1, 1].map(dx => [p.x + dx, p.y]).filter(([x]) => x >= 0 && x <= 2);
    if (!opts.length) return; const [tx, ty] = opts[rnd(api, opts.length)]; snd(api, 0x37);
    const n = Math.max(8, Math.round(Math.abs(x0 - tx) * 40 / 4)); obj(api, e, { t: 0, step(h) { const f = Math.min(1, h.t / n);
      h.draw = { key: 'bn3bowlman', seq: 'pinFly', t: h.t, x: x0 + (tx - x0) * f, y: y0 + (ty - y0) * f, z: 48 * 4 * f * (1 - f), flip: true };
      if (h.t >= n) { api.hitPlayerCells([[tx, ty]], T.pin); return false; } return true; } }); }
  function ball(x0, y) { let fx = x0; obj(api, e, { t: 0, step(h) { fx -= 7 / 40; const c = Math.round(fx); h.draw = { key: 'bn3bowlman', seq: 'ballRoll', t: h.t, x: fx, y, z: 0 }; if (c < 0) return false;
    for (const pn of m.pins) if (pn.hp > 0 && pn.x === c && pn.y === y) { pn.hp = 0; knocked(c, y); }
    if (c === p.x && y === p.y) { api.hitPlayerCells([[c, y]], T.ball); return false; } return true; } }); }
}

// ======================= DarkMan =======================
// t1 0x58 (0x80D05E4), sprite 2/15. Table 0x80AEDF0 (12 bytes): 0 body (× 2), 1 fire / 2 thunder / 3 ice damage (× 2: 100 / 150 / 200 /
// 300), 4 bat damage 50 / 75 / 100 / 150, 5 meteor damage (× 2), 6 wait 60, 7 warp wait 50, 8 / 9 bats every 40 / 35 / 30 / 30 frames,
// 18 / 22 / 26 / 30 of them, 10 / 11 meteors every 80 / 70 / 65 / 60, 6 / 7 / 8 / 9 of them. State list 0x80D0694: 9 decision 0x80D0934,
// 0xA warp 0x80D0992 (twice, every byte 7), 0xB spell 0x80D0B2E, 0xC summon 0x80D0C24.
// Decision: wait byte 6, then warps; every third warp, with no summon out, he summons — bats (t3 0x99: sound 0x93, from the far side along
// rows) and meteors (t3 0x9B: on panels of MegaMan's area) in turn; else the spell, fire → ice → thunder in turn (0x80D0B70; waits 90 / 60 / 60,
// counter window 10): fire t3 0x7B (sprite 4/0x22) and ice t3 0x40 (sprite 4/0x25, sound 0x10D) down his row, thunder t3 0x7E (sound 0x8D).
const DARK = [{ hit: 100, bat: 50, met: 100, wait: 60, warp: 50, batT: 40, bats: 18, metT: 80, mets: 6 }, { hit: 150, bat: 75, met: 150, wait: 60, warp: 50, batT: 35, bats: 22, metT: 70, mets: 7 },
  { hit: 200, bat: 100, met: 200, wait: 60, warp: 50, batT: 30, bats: 26, metT: 65, mets: 8 }, { hit: 300, bat: 150, met: 300, wait: 60, warp: 50, batT: 30, bats: 30, metT: 60, mets: 9 }];
function darkman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = DARK[v], m = e.mem;
  m.warps ??= 3; m.spell ??= 0; m.alt ??= 0; m.left ??= 0;
  if (stepMove(e)) return;
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (--e.think > 0) return;
      if (m.left > 0) { m.left--; const d = own(api, e, (x, y) => !(x === e.x && y === e.y) && y !== e.y); if (d.length) return move(e, d[rnd(api, d.length)], T.warp, 'afterWarp'); }
      m.left = 2; return go(e, 'afterWarp', null);
    }
    case 'afterWarp': {
      if (m.left > 0) { e.think = 1; return go(e, 'idle', null); }
      if (--m.warps <= 0 && !m.summon) { m.warps = 3; return go(e, 'summon', null); }
      return go(e, 'spell', null);
    }
    case 'spell': {
      const t = e.stateT, k = m.spell;
      if (t === 0) { setAnim(e, 'cast'); counter(e, 10); if (k === 0) fire(); else if (k === 1) ice(); else thunder(); }
      if (t >= [90, 60, 60][k]) { m.spell = (k + 1) % 3; setAnim(e, 'idle'); e.think = T.wait; go(e, 'idle', null); }
      return;
    }
    case 'summon': {
      if (e.stateT === 0) { setAnim(e, 'cast'); m.alt ^= 1; if (m.alt) bats(); else meteors(); }
      if (e.stateT >= 30) { setAnim(e, 'idle'); e.think = T.wait; go(e, 'idle', null); }
      return;
    }
  }
  function fire() { const y = e.y; let fx = e.x - 1; snd(api, 0xC6); obj(api, e, { t: 0, step(h) { fx -= 0.08; const c = Math.round(fx); h.draw = { key: 'bn3flame', seq: 'idle', t: h.t, x: fx, y, z: 0 }; if (c < 0) return false; if (c === p.x && y === p.y) { api.hitPlayerCells([[c, y]], T.hit, { element: 'fire' }); return false; } return true; } }); }
  function ice() { const y = e.y; let fx = e.x - 1; snd(api, 0x10D); obj(api, e, { t: 0, step(h) { fx -= 0.1; const c = Math.round(fx); h.draw = { key: 'bn3snow', seq: h.t < 10 ? 'small' : 'big', t: h.t, x: fx, y, z: 0 }; if (c < 0) return false; if (c === p.x && y === p.y) { api.hitPlayerCells([[c, y]], T.hit, { element: 'aqua' }); return false; } return true; } }); }
  function thunder() { let fx = e.x - 1, fy = e.y; snd(api, 0x8D); obj(api, e, { t: 0, step(h) { fx -= 0.05; if (Math.abs(fx - Math.round(fx)) < 0.03) fy += Math.sign(p.y - fy) * 0.05; else if (Math.abs(fy - Math.round(fy)) > 0.01) fy += Math.sign(Math.round(fy + 0.5 * Math.sign(p.y - fy)) - fy) * 0.05;
    const c = Math.round(fx), r = Math.round(fy); h.draw = { key: 'bn3darkman', seq: 'orb', t: h.t, x: fx, y: fy, z: 0 }; if (c < 0) return false; if (c === p.x && r === p.y) { api.hitPlayerCells([[c, r]], T.hit, { element: 'elec' }); return false; } return h.t < 400; } }); }
  function bats() { m.summon = true; let n = 0; obj(api, e, { t: 0, step(h) { if (e.hp <= 0) { m.summon = false; return false; } if (h.t % T.batT === 1) { n++; snd(api, 0x93); const y = rnd(api, 3); let fx = 6;
      obj(api, e, { t: 0, step(b) { fx -= 0.06; const c = Math.round(fx); b.draw = { key: 'bn3darkman', seq: 'bat', t: b.t, x: fx, y, z: 0, flip: true }; if (c < 0) return false; if (c === p.x && y === p.y) { api.hitPlayerCells([[c, y]], T.bat); return false; } return true; } }); }
    if (n >= T.bats) { m.summon = false; return false; } return true; } }); }
  function meteors() { m.summon = true; let n = 0; obj(api, e, { t: 0, step(h) { if (e.hp <= 0) { m.summon = false; return false; } if (h.t % T.metT === 1) { n++; const x = rnd(api, 3), y = rnd(api, 3); let k = 0;
      obj(api, e, { t: 0, step(b) { k++; b.lit = k < 20 ? [[x, y]] : null; b.draw = { key: 'bn3darkman', seq: 'orb2', t: k, x, y, z: Math.max(0, 80 - k * 4), flip: true }; if (k === 20) { api.hitPlayerCells([[x, y]], T.met); s.effects.push({ kind: 'blast', x, y, t: 0 }); return false; } return true; } }); }
    if (n >= T.mets) { m.summon = false; return false; } return true; } }); }
}

// ======================= JapanMan =======================
// t1 0x60 (0x80D3084), sprite 2/16. Table 0x80AEE40 (14 bytes): 0 body / 1 arrow / 2 thrust (× 2: 150 / 200 / 250 / 300), 3 spin / 4 soldiers
// (× 2: 100 / 150 / 200 / 200), 5 soldiers 3 / 4 / 5 / 5, 7 move wait 30 / 25 / 20 / 15, 9 arrow speed. State list 0x80D313C:
// 9 decision 0x80D33D4, 0xA move 0x80D343E, 0xB arrow 0x80D35C2, 0xC soldiers 0x80D36B0, 0xD thrust 0x80D370C, 0xE spin 0x80D3860.
// Decision: 5 moves (each followed 3 in 8 by the arrow); then once at half HP or less the soldiers (battle message 0x4B, t3 0xA2); else he
// jumps two panels in front of MegaMan (0x80D39C4) and spins: frame 4, frame 6 for 48, the panel two ahead hit every 16 (sound 0x132);
// V3 / Ω half the time follow with the thrust (0x80D3994: the front of his side in MegaMan's row; frame 5, counter window 20, sound 0x131,
// panels 1, 2, 3 ahead hit every 4 frames). Arrow (0x80D35F4): with MegaMan in his row, frame 3, sound 0xB7, 60, t3 0xA1 down the row.
const JAPAN = [{ arrow: 150, thrust: 150, spin: 100, sold: 100, n: 3, mw: 30 }, { arrow: 200, thrust: 200, spin: 150, sold: 150, n: 4, mw: 25 },
  { arrow: 250, thrust: 250, spin: 200, sold: 200, n: 5, mw: 20 }, { arrow: 300, thrust: 300, spin: 200, sold: 200, n: 5, mw: 15 }];
function japanman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = JAPAN[v], m = e.mem;
  m.moves ??= 5;
  if (stepMove(e)) return;
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (--e.think > 0) return;
      if (m.moves > 0) { m.moves--; const d = own(api, e, (x, y) => !(x === e.x && y === e.y)); return d.length ? move(e, d[rnd(api, d.length)], T.mw, 'afterMove') : go(e, 'afterMove', null); }
      m.moves = 5;
      if (e.hp * 2 <= e.maxHp && !m.called) { m.called = true; return go(e, 'soldiers', null); }
      const x = p.x + 2, y = p.y; if (x >= 3 && x <= 5 && (!api.at(x, y) || api.at(x, y) === e)) return move(e, [x, y], 4, 'spin');
      e.think = T.mw; return;
    }
    case 'afterMove': if (p.y === e.y && rnd(api, 8) < 3) return go(e, 'arrow', null); e.think = 1; return go(e, 'idle', null);
    case 'arrow': {
      const t = e.stateT;
      if (t === 0) { setAnim(e, 'aim'); snd(api, 0xB7); }
      if (t === 60) { const y = e.y; let fx = e.x - 1; obj(api, e, { t: 0, step(h) { fx -= 0.15; const c = Math.round(fx); h.draw = { key: 'bn3japanman', seq: 'arrow', t: h.t, x: fx, y, z: 0 }; if (c < 0) return false; if (c === p.x && y === p.y) { api.hitPlayerCells([[c, y]], T.arrow); return false; } return true; } }); }
      if (t >= 80) { setAnim(e, 'idle'); e.think = T.mw; go(e, 'idle', null); }
      return;
    }
    case 'spin': {
      const t = e.stateT;
      if (t === 0) setAnim(e, 'thrustReady');
      if (t === 10) { setAnim(e, 'spin'); counter(e, 20); }
      if (t > 10 && t <= 58 && (t - 10) % 16 === 0) { snd(api, 0x132); api.hitPlayerCells([[e.x - 2, e.y]], T.spin); s.effects.push({ kind: 'bfx', key: 'bn3japanman', seq: 'slash', x: e.x - 2, y: e.y, z: 0, t: 0, life: 12 }); }
      if (t >= 58 + 15) { setAnim(e, 'idle'); if (v >= 2 && rnd(api, 2)) { const x = 3, y = p.y; if (!api.at(x, y) || api.at(x, y) === e) return move(e, [x, y], 4, 'thrust'); } e.think = T.mw; go(e, 'idle', null); }
      return;
    }
    case 'thrust': {
      const t = e.stateT;
      if (t === 0) setAnim(e, 'thrustReady');
      if (t === 20) { setAnim(e, 'thrust'); counter(e, 20); snd(api, 0x131); }
      for (let k = 1; k <= 3; k++) if (t === 20 + 4 * k) api.hitPlayerCells([[e.x - k, e.y]], T.thrust);
      if (t >= 20 + 12 + 30) { setAnim(e, 'idle'); e.think = T.mw; go(e, 'idle', null); }
      return;
    }
    case 'soldiers': { // 0xC (0x80D36CC): battle message 0x4B, t3 0xA2 (frames 14 / 15) — app: byte 5 spearmen charge down rows from his side
      const t = e.stateT;
      if (t === 0) { setAnim(e, 'aim'); for (let k = 0; k < T.n; k++) { const y = k % 3, delay = 20 + k * 25; let fx = 5.5;
        obj(api, e, { t: 0, step(h) { if (h.t < delay) return true; fx -= 0.08; const c = Math.round(fx); h.draw = { key: 'bn3japanman', seq: 'soldierRun', t: h.t, x: fx, y, z: 0 }; if (c < 0) return false; if (c === p.x && y === p.y) { api.hitPlayerCells([[c, y]], T.sold); return false; } return true; } }); } }
      if (t >= 40) { setAnim(e, 'idle'); e.think = T.mw; go(e, 'idle', null); }
      return;
    }
  }
}

// ======================= Serenade =======================
// t1 0x65 (0x80D4EB0), sprite 2/17. Table 0x80AEE90 (7 bytes): 0 body (× 2: 200 / 250 / 300 / 300), 1 wait 90 / 80 / 70 / 60,
// 2 holy shock / 3 wave (× 2: 100 / 250 / 300 / 150), 4 / 6 light (× 2). State list 0x80D4FAC: 0xA move 0x80D522E, 0xB holy shock
// 0x80D5318, 0xC light 0x80D5458. Her frame (0x80D4F44): she is guarded (0x80AD4B4: a hit shows effect 0x35, sound 0x112) except while her
// guard flag +0xC is clear (the light attack); a hit she takes (0x80D56BC, flag 0x80000000) answers with the holy shock.
// Decision 0x80D501C: after 16 rounds the light (0x80D51D8: to 0x80D56F4's panel, guard off; 0xC: 30, frame 3 with counter window 20, 10,
// t3 via 0x80ED75A, until it ends; guard back); a hit → holy shock (she appears beside MegaMan, 0x80D5608; frame 5, t3 via 0x80DBFC8 at the
// panel ahead); else she moves (wait byte 1), every second move leaving a wave (t3 via 0x80ED5B8, frame 10) down her row.
const SERENADE = [{ wait: 90, shock: 100, wave: 100, light: 100 }, { wait: 80, shock: 250, wave: 250, light: 300 }, { wait: 70, shock: 300, wave: 300, light: 400 }, { wait: 60, shock: 150, wave: 150, light: 150 }];
function serenade(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = SERENADE[v], m = e.mem;
  m.rounds ??= 0; m.mv ??= 0;
  if (e.state !== 'light' && e.state !== 'lightEnd') e.guard = true;
  if (e.guardHit && e.state !== 'shock') { e.guardHit = false; snd(api, 0x112); s.effects.push({ kind: 'bfx', key: 'bn3serenade', seq: 'spark', x: e.x, y: e.y, z: 20, t: 0, life: 10 }); m.home = [e.x, e.y]; return go(e, 'shock', null); }
  if (stepMove(e)) return;
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (--e.think > 0) return;
      if (++m.rounds >= 16) { m.rounds = 0; return go(e, 'light', null); }
      const d = own(api, e, (x, y) => !(x === e.x && y === e.y)); if (!d.length) { e.think = T.wait; return; }
      return move(e, d[rnd(api, d.length)], T.wait, 'afterMove');
    }
    case 'afterMove': if (++m.mv >= 2) { m.mv = 0; wave(); } e.think = 1; return go(e, 'idle', null);
    case 'shock': { // 0xB: beside MegaMan (his front, her side), frame 5, the holy shock on the panel ahead
      const t = e.stateT;
      if (t === 0) { const x = Math.max(3, p.x + 1), y = p.y; if (!api.at(x, y) || api.at(x, y) === e) { e.x = e.drawX = x; e.y = e.drawY = y; } setAnim(e, 'whirl'); }
      if (t === 8) { snd(api, 0xD0); const c = [e.x - 1, e.y]; let k = 0; obj(api, e, { t: 0, step(h) { k++; h.draw = { key: 'bn3serenade', seq: 'shock', t: k, x: c[0], y: c[1], z: 0 }; if (k >= 2 && k < 20) api.hitPlayerCells([c], T.shock); return k < 24; } }); }
      if (t >= 40) { if (m.home && (!api.at(...m.home) || api.at(...m.home) === e)) { [e.x, e.y] = m.home; e.drawX = e.x; e.drawY = e.y; } setAnim(e, 'idle'); e.guardHit = false; e.think = T.wait; go(e, 'idle', null); }
      return;
    }
    case 'light': { // 0xC: guard off; frame 3, counter window 20, then the light — app: a cross of light over MegaMan's row and column
      const t = e.stateT;
      if (t === 0) { e.guard = false; setAnim(e, 'ready'); }
      if (t === 30) counter(e, 20);
      if (t === 40) { setAnim(e, 'cast'); snd(api, 0xD1); const cx = p.x, cy = p.y; const cells = [[0, cy], [1, cy], [2, cy], [cx, 0], [cx, 1], [cx, 2]];
        e.highlight = null; let k = 0; obj(api, e, { t: 0, step(h) { k++; h.lit = k < 20 ? cells : null; if (k >= 20) for (const [x, y] of cells) s.effects.push({ kind: 'bfx', key: 'bn3serenade', seq: 'spark', x, y, z: 0, t: k - 20, life: 1 }); if (k >= 20 && k < 40) api.hitPlayerCells(cells, T.light); return k < 40; } }); }
      if (t >= 40 + 60) { setAnim(e, 'idle'); go(e, 'lightEnd', null); }
      return;
    }
    case 'lightEnd': if (e.stateT >= 30) { e.guard = true; e.think = T.wait; go(e, 'idle', null); } return;
  }
  function wave() { const y = e.y; let fx = e.x - 1; obj(api, e, { t: 0, step(h) { fx -= 0.1; const c = Math.round(fx); h.draw = { key: 'bn3serenade', seq: 'wave', t: h.t, x: fx, y, z: 0, flip: true }; if (c < 0) return false; if (c === p.x && y === p.y) { api.hitPlayerCells([[c, y]], T.wave); return false; } return true; } }); }
}

const KIND = [[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1],[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,1,1,1,1,1,1,2,2],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,2],[0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2],[0,0,0,0,0,0,0,0,1,1,1,1,1,2,2,2],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0,1,1,1,1,2,2],[0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,2],[0,0,0,0,0,1,1,1,1,1,1,1,2,2,2,2],
  [0,0,0,0,0,0,0,0,1,1,1,1,1,1,1,1],[0,0,0,0,0,0,0,0,1,1,1,1,1,2,2,2],[0,0,0,0,0,0,0,0,1,1,1,1,1,1,1,1],[1,1,1,1,1,1,1,1,2,2,2,2,2,2,2,2]]; // 0x80BBC14

export const BN3_BEHAVIOUR = { FlashMan: flashman, PlantMan: plantman, BeastMan: beastman, BubbleMan: bubbleman, DesertMan: desertman, FlameMan: flameman, DrillMan: drillman, Alpha: alpha, Punk: punk, KingMan: kingman, MistMan: mistman, BowlMan: bowlman, DarkMan: darkman, JapanMan: japanman, Serenade: serenade };
