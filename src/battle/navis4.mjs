// CPU Navis from BN4 (numbers from data/bn4-navis.mjs, read from the ROMs; AI values in data/rules.mjs NAVI_AI, each
// tagged). BN4 has no public disassembly: each boss Navi is its own t1 object, read with tools/re
// (documentation/audit/2026-11-30-bn4-navi-ai.md). App panels: x 0–5, y 0–2 (ROM x 1–6, y 1–3).
import BN4 from '../../data/bn4-navis.mjs';
import BN4V from '../../data/bn4-viruses.mjs';
import { NAVI_AI } from '../../data/rules.mjs';
import { standable, crackPanel } from './panels.mjs';
import { createVirus } from './viruses.mjs';

export const BN4_NAVIS = ['Roll', 'GutsMan'];
export const BN4_SPRITE = { Roll: 'roll', GutsMan: 'gutsman' };
// 0x800B950(k): [1, 2, 1, 2, 2, 1, 2, 2][k] × [0, 0, 0, 2][version] (0x800B9B1 / 0x800B9AC); Roll k = 1, GutsMan k = 2
export const BN4_PALETTE = { Roll: v => [0, 0, 0, 2][v] * 2, GutsMan: v => [0, 0, 0, 2][v] * 1 };
export const bn4Stats = navi => BN4.navis[navi];

const pv = (param, v) => Array.isArray(param) ? param[Math.min(v, param.length - 1)] : param;
const rnd = (api, n) => Math.floor(api.rng() * n);
const pick = (list, api) => list.length ? list[rnd(api, list.length)] : null;
const PANEL = 40;
function setAnim(e, anim) { e.anim = anim; e.animT = 0; }
function go(e, state, anim) { e.state = state; e.stateT = -1; if (anim) setAnim(e, anim); }
const counter = (e, n) => { e.counterT = n; };
const dazed = e => e.blind > 0 || e.confused > 0;
function obj(api, e, o) { (api.s.spawning || api.s.hazards).push({ kind: 'fn', owner: e.id, t: 0, ...o }); } // during the hazard pass: after it
const free = (api, x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(api.s, x, y) && !api.at(x, y);
function own(api, e, test = () => true) { const out = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'e' && test(x, y) && (free(api, x, y) || api.at(x, y) === e)) out.push([x, y]); return out; }

// A BN4 virus summoned by a Navi: its enemy number → family and version (data/bn4-viruses.mjs). BN4's Mettaur runs as its
// own family (Mettaur4: BN4's AI, sprite and numbers); the selectable Mettaur stays BN6's (owner rule).
function summonVirus(api, id, x, y) {
  for (const [family, f] of Object.entries(BN4V.families)) {
    const v = id - f.enemy; if (v < 0 || v > 5) continue;
    const e = createVirus(family === 'Mettaur' ? 'Mettaur4' : family, v, x, y, 0);
    e.drawX = x; e.drawY = y;
    return api.addEnemy(e);
  }
  return null;
}

// ======================= Roll =======================
// t1 0x1D, AI list 0x80BC184: 7 warp strike, 8 arrow, 9 move, 0xA summon, 0xB line up.
function roll(e, api) {
  const P = NAVI_AI.Roll, s = api.s, p = s.player, v = e.variant, m = e.mem;
  m.a ??= 0; m.b ??= 0; m.seq ??= 0; m.slots = (m.slots || []).filter(o => o.hp > 0 && s.enemies.includes(o));
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const warp = (dest, after) => { e.dest = dest; e.after = after; e.airborne = true; go(e, 'vanish', 'vanish'); };
  const otherRow = () => { const a = own(api, e, (x, y) => y !== e.y); return pick(a.length ? a : own(api, e, (x, y) => y === e.y && x !== e.x), api) || [e.x, e.y]; }; // 0x80F0012
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'vanish': if (e.stateT >= 3) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); } return;
    case 'appear': if (e.stateT < 3) return; e.airborne = false; setAnim(e, 'idle'); return go(e, e.after, null);
    case 'moved': { // attack 9 after the move
      const M = P.move.value;
      if (e.stateT === 0 && !dazed(e) && p.y === e.y) { setAnim(e, 'cast'); e.airborne = true; flash(); m.dodging = true; return; }
      if (m.dodging) { if (e.stateT >= M.dodge) { m.dodging = false; e.airborne = false; [e.x, e.y] = otherRow(); e.drawX = e.x; e.drawY = e.y; setAnim(e, 'appear'); return done(3 + M.dodgeWait); } return; }
      if (e.stateT >= M.wait) done(1); return;
    }
    case 'lined': m.lined = true; return after0xB();
    case 'arrow': {
      const A = P.arrow.value, t = e.stateT;
      if (t === 0) { setAnim(e, 'shoot'); counter(e, A.counter); }
      if (t === A.wind) arrow();
      if (t === A.wind + A.hold) setAnim(e, 'idle');
      if (t >= A.wind + A.hold + A.wait) done(1);
      return;
    }
    case 'strike': {
      const S = P.strike.value, t = e.stateT, w = pv(S.wait, v);
      if (t === w) { setAnim(e, 'strike'); counter(e, S.counter); }
      const k = (t - w - S.wind) / S.gap;
      if (t === w + S.wind) whip();
      if (Number.isInteger(k) && k >= 0 && k < 3) api.hitPlayerCells([[e.x - 1, e.y]], pv(S.damage, v)); // t3 3 region 1, one frame (hit flags 1, 1, 3)
      if (t === w + S.wind + 2 * S.gap + 1) { m.whip = false; setAnim(e, 'idle'); warp(m.home, 'back'); }
      return;
    }
    case 'back': return done(3);
    case 'summon': {
      const Z = P.summon.value, t = e.stateT;
      if (t === 0) { setAnim(e, 'cast'); counter(e, 10); flash(); }
      if (t === Z.cast) { e.hidden = true; e.airborne = true; }
      if (t === Z.cast + Z.hide) summon();
      if (t === Z.cast + Z.hide + Z.away) { e.hidden = false; e.airborne = false; setAnim(e, 'appear'); flash(); }
      if (t >= Z.cast + Z.hide + Z.away + 3 + Z.wait) done(1);
      return;
    }
  }
  function decide() {
    if (m.a < 2) { m.a++; return warp(otherRow(), 'moved'); }
    if (m.b < 4) { m.a++; m.lined = false; const row = own(api, e, (x, y) => y === p.y && !(x === e.x && y === e.y)); const at = pick(row, api); if (at) return warp(at, 'lined'); return after0xB(); }
    m.a = m.b = 0;
    if (m.slots.length >= P.summon.value.slots) return done(1);
    const back = own(api, e, x => x === 5); return warp(pick(back, api) || [e.x, e.y], 'summon');
  }
  function after0xB() { // 0x80BC252
    m.a = 0; m.b++;
    const shot = m.lined && ![11, 13, 15].includes(rnd(api, 16)); // table 0x80BC288: 1 at 11, 13, 15
    if (shot) return go(e, 'arrow', null);
    let dest = [p.x + 1, p.y]; // 0x80EFF98: the panel in front of MegaMan, free
    if (dazed(e)) { // Blind / Confused: any free panel of the field but that one (0x800A000 with it reserved)
      const any = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (free(api, x, y) && !(x === dest[0] && y === dest[1])) any.push([x, y]);
      dest = pick(any, api); if (!dest) return done(1);
    } else if (!free(api, ...dest)) return done(1);
    m.home = [e.x, e.y]; return warp(dest, 'strike');
  }
  function arrow() { // t3 0xB record 6–9
    const A = P.arrow.value, sp = pv(A.speed, v) / PANEL, d = pv(A.damage, v);
    obj(api, e, { fx: e.x - 8 / PANEL, y: e.y, n: 0, cell: e.x, step(h) {
      h.fx -= sp; const cx = Math.round(h.fx);
      if (cx !== h.cell) { h.cell = cx; if (++h.n > A.range) return false; }
      if (cx === p.x && h.y === p.y) { api.hitPlayerCells([[cx, h.y]], d); return false; }
      h.draw = { key: 'bn4arrow', seq: 'fly', x: h.fx, y: h.y, z: 36, flip: true }; // 0x80EFB04: 8 px ahead, 36 up
      return h.fx > -0.6;
    } });
  }
  function flash() { // 0x80E3AD8 → t4 0x17 (0x80E3A98): 30 frames 24 px up; while timer bit 2 is set a sparkle (effect 0x2E → sprite
    // 0x10/0x17, 16 frames) at x and height ± 15 (0x8014620 with 0x1F); its flip is RNG & 3 (only the horizontal bit is drawn)
    const x0 = e.x, y0 = e.y;
    obj(api, e, { step(h, spawn) { const c = 30 - h.t - 1; if (c <= 0) return false;
      if (c & 4) { const dx = (rnd(api, 32) - 15) / PANEL, dz = rnd(api, 32) - 15, fl = rnd(api, 4);
        spawn({ step(g) { g.draw = { key: 'bn4sparkle', seq: 'sparkle', x: x0 + dx, y: y0, z: 24 + dz, flip: !!(fl & 1), vflip: !!(fl & 2) }; return g.t < 16; } }); }
      return true; } });
  }
  function whip() { // t3 2 record 7 (0x80CD6E0 / 0x80CD524): sprite 0x0C/0x0F on her, with her flip, until she leaves
    m.whip = true; obj(api, e, { step(h) { if (!m.whip) return false; h.draw = { key: 'bn4rollwhip', seq: 'whip', x: e.drawX ?? e.x, y: e.drawY ?? e.y, z: 0, flip: true }; return true; } });
  }
  function summon() { // 0x80F00F4
    const list = P.summon.value.lists[Math.min(v, 3)], id = list[m.seq % list.length]; m.seq++;
    const at = pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api); if (!at) return;
    const o = summonVirus(api, id, at[0], at[1]); if (o) m.slots.push(o);
  }
}

// ======================= GutsMan =======================
// t1 0xA, AI list 0x80B7458: 7 move, 8 slam, 9 punch, 0xA machine gun.
function gutsman(e, api) {
  const P = NAVI_AI.GutsMan, s = api.s, p = s.player, v = e.variant, m = e.mem, MV = P.move.value;
  m.a ??= 0;
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const warp = (dest, after) => { e.dest = dest; e.after = after; e.airborne = true; go(e, 'vanish', 'vanish'); };
  const front = () => [e.x - 1, e.y];
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'vanish': if (e.stateT >= MV.vanish) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); } return;
    case 'appear': if (e.stateT < MV.appear) return; e.airborne = false; setAnim(e, 'idle'); m.wait = pv(MV.wait, v); return go(e, 'settle', null);
    case 'settle': if (e.stateT < m.wait) return; return go(e, e.after, null);
    case 'moved': // 0x80B75BC: after a move, 2 in 16 the slam
      if (rnd(api, 16) < 2) return go(e, 'slam', null);
      return done(1);
    case 'slam': {
      const S = P.slam.value, t = e.stateT;
      if (t === 0) { setAnim(e, 'slam'); counter(e, S.counter); }
      if (t === S.hitAt) slam();
      if (t === S.anim) setAnim(e, 'idle');
      if (t >= S.anim + S.idle) { if (m.thenGun) { m.thenGun = false; return gunMove(); } done(1); }
      return;
    }
    case 'punch': {
      const U = P.punch.value, t = e.stateT - U.wait;
      if (t === 0) setAnim(e, 'punch');
      if (t === U.hitAt) { counter(e, U.counter); punch(); }
      if (t >= U.anim + U.after) { setAnim(e, 'idle'); done(1); }
      return;
    }
    case 'gun': {
      const G = P.gun.value, t = e.stateT;
      if (t === 0) setAnim(e, 'gun');
      if (t === G.wind) counter(e, G.counter);
      const k = t - G.wind;
      if (k >= 0 && k < G.shots * G.every) { if (k % G.every === 0) setAnim(e, 'gun'); if (k % G.every === G.fireAt) shot(); }
      if (k === G.shots * G.every) setAnim(e, 'idle');
      if (k >= G.shots * G.every + G.after) done(1);
      return;
    }
  }
  function decide() { // 0x80B74D0
    if (m.a < [5, 4, 3, 2][Math.min(v, 3)]) {
      if (!dazed(e) || rnd(api, 16) < 6) m.a++;
      const own = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'e' && free(api, x, y)) own.push([x, y]);
      return warp(pick(own, api) || [e.x, e.y], 'moved'); // 0x800F734: a random free panel of his side
    }
    const fx = p.x + 1;
    if (fx <= 5 && api.side(fx, p.y) === 'e') {
      if (rnd(api, 16) < [16, 12, 8, 8][Math.min(v, 3)]) { // punch: the first free panel of MegaMan's row from his side (0x80F0782)
        m.a = 0; let dest = null;
        if (dazed(e)) { const own = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'e' && free(api, x, y)) own.push([x, y]); dest = pick(own, api); }
        else for (let x = 0; x <= 5 && !dest; x++) if (api.side(x, p.y) === 'e' && (free(api, x, p.y) || api.at(x, p.y) === e)) dest = [x, p.y];
        if (!dest) return done(1);
        return warp(dest, 'punch');
      }
      return gunMove();
    }
    if (e.hp <= e.maxHp / 2) { m.thenGun = true; return go(e, 'slam', null); } // 0x80B7578
    return gunMove();
  }
  function gunMove() { // 0x80F080C: MegaMan's row, 3 panels in front of him or farther
    m.a = 0; let dest = null;
    if (dazed(e)) { const own = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'e' && free(api, x, y)) own.push([x, y]); dest = pick(own, api); }
    else for (let x = p.x + 3; x <= 5 && !dest; x++) if (api.side(x, p.y) === 'e' && (free(api, x, p.y) || api.at(x, p.y) === e)) dest = [x, p.y];
    if (!dest) return done(1);
    return warp(dest, 'gun');
  }
  function slam() { // t3 3 on the panel ahead + t3 0x1C
    const S = P.slam.value, d = pv(S.damage, v), [fx, fy] = front();
    if (fx >= 0) api.hitPlayerCells([[fx, fy]], d);
    if (!(fx >= 0 && standable(s, fx, fy))) return;
    s.effects.push({ kind: 'shake', t: 0, life: S.shake });
    const side = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && standable(s, x, y) && !(x === fx && y === fy)) side.push([x, y]);
    for (let i = side.length - 1; i > 0; i--) { const j = rnd(api, i + 1); [side[i], side[j]] = [side[j], side[i]]; }
    for (const [x, y] of side.slice(0, pv(S.cracks, v))) crackPanel(s, x, y); // 0x80D05FE
    const aim = !dazed(e);
    obj(api, e, { step(h, spawn) {
      if (h.t < S.rocksAfter) return true;
      const area = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && !(x === p.x && y === p.y) && !api.at(x, y)) area.push([x, y]);
      for (let i = area.length - 1; i > 0; i--) { const j = rnd(api, i + 1); [area[i], area[j]] = [area[j], area[i]]; }
      const cells = aim ? [[p.x, p.y], ...area.slice(0, 2)] : area.slice(0, 3); // 0x80D06BE / 0x80D0740
      for (const [x, y] of cells) spawn({ z: S.rock.from, vz: 0, step(r) { // t3 0x1D
        r.vz += S.rock.gravity; r.z -= r.vz;
        r.draw = { key: 'bn4rock', seq: 'rock', x, y, z: Math.max(0, r.z) };
        if (r.z < S.rock.hitBelow && p.x === x && p.y === y) { api.hitPlayerCells([[x, y]], d); return false; }
        return r.z > 0;
      } });
      return false;
    } });
  }
  function punch() {
    const U = P.punch.value, d = pv(U.damage, v), [fx, fy] = front(), n = U.fist.panels[Math.min(v, 3)];
    if (!n) { if (fx >= 0) api.hitPlayerCells([[fx, fy]], d); return; } // V1: t3 3 on the panel ahead
    obj(api, e, { fx, cell: fx, left: n, step(h) { // t3 0x1E: 4 px a frame, a hit on each panel it enters
      if (h.t === 0 && fx >= 0) api.hitPlayerCells([[fx, fy]], d);
      h.fx -= U.fist.speed / PANEL; const c = Math.round(h.fx);
      if (c !== h.cell) { h.cell = c; if (--h.left <= 0) return false; if (c >= 0) api.hitPlayerCells([[c, fy]], d); }
      h.draw = { key: 'bn4gutsfist', seq: 'fist', x: h.fx, y: fy, z: 0, flip: true, pal: U.fist.palette[Math.min(v, 3)] };
      return c >= 0 && standable(s, c, fy);
    } });
  }
  function shot() { // t3 0xB record 5: 20 px a frame, 3 panels, 28 up
    const G = P.gun.value, d = pv(G.damage, v), y = e.y;
    obj(api, e, { fx: e.x - 1, cell: e.x - 1, n: 0, step(h) {
      if (h.t === 0 && h.cell === p.x && y === p.y) { api.hitPlayerCells([[h.cell, y]], d); return false; }
      h.fx -= G.shot.speed / PANEL; const c = Math.round(h.fx);
      if (c !== h.cell) { h.cell = c; if (++h.n >= G.shot.panels) return false; }
      if (c === p.x && y === p.y) { api.hitPlayerCells([[c, y]], d); return false; }
      h.draw = { key: 'bn4gutsshot', seq: 'shot', x: h.fx, y, z: G.shot.z, flip: true };
      return c >= 0;
    } });
  }
}

export const BN4_BEHAVIOUR = { Roll: roll, GutsMan: gutsman };
