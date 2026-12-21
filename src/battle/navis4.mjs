// CPU Navis from BN4 (numbers from data/bn4-navis.mjs, read from the ROMs; AI values in data/rules.mjs NAVI_AI, each
// tagged). BN4 has no public disassembly: each boss Navi is its own t1 object, read with tools/re
// (documentation/audit/2026-11-30-bn4-navi-ai.md). App panels: x 0–5, y 0–2 (ROM x 1–6, y 1–3).
import BN4 from '../../data/bn4-navis.mjs';
import BN4V from '../../data/bn4-viruses.mjs';
import { NAVI_AI } from '../../data/rules.mjs';
import { standable, crackPanel, panelType } from './panels.mjs';
import { createVirus } from './viruses.mjs';

export const BN4_NAVIS = ['Roll', 'GutsMan', 'WindMan', 'FireMan', 'ThunderMan', 'MetalMan', 'JunkMan', 'AquaMan', 'WoodMan', 'TopMan', 'BurnerMan', 'ColdMan', 'SparkMan', 'LaserMan', 'KendoMan', 'VideoMan', 'HeelNavi', 'NormalNavi', 'HeelNaviX', 'Duo'];
export const BN4_SPRITE = { Duo: 'duo', Roll: 'roll', GutsMan: 'gutsman', WindMan: 'windman', FireMan: 'fireman', ThunderMan: 'thunderman', MetalMan: 'metalman', JunkMan: 'junkman', AquaMan: 'aquaman', WoodMan: 'woodman', TopMan: 'topman', BurnerMan: 'burnerman', ColdMan: 'coldman', SparkMan: 'sparkman', LaserMan: 'laserman', KendoMan: 'kendoman', VideoMan: 'videoman', HeelNavi: 'heelnavi', NormalNavi: 'normalnavi', HeelNaviX: 'heelnavi' };
// 0x800B950(k): [1, 2, 1, 2, 2, 1, 2, 2][k] × [0, 0, 0, 2][version] (0x800B9B1 / 0x800B9AC); Roll k = 1, GutsMan k = 2, WindMan k = 3, FireMan k = 5, ThunderMan k = 6, MetalMan k = 6, JunkMan k = 0xA, AquaMan k = 0xB, WoodMan k = 0xC
export const BN4_PALETTE = { Duo: v => v === 3 ? 10 : 0, Roll: v => [0, 0, 0, 2][v] * 2, GutsMan: v => [0, 0, 0, 2][v] * 1, WindMan: v => [0, 0, 0, 2][v] * 2, FireMan: v => [0, 0, 0, 2][v] * 1, ThunderMan: v => [0, 0, 0, 2][v] * 2, MetalMan: v => [0, 0, 0, 2][v] * 2, JunkMan: v => [0, 0, 0, 2][v] * 2, AquaMan: v => [0, 0, 0, 2][v] * 1, WoodMan: v => [0, 0, 0, 2][v] * 2, TopMan: v => (v === 3 ? 3 : 0), BurnerMan: v => (v === 3 ? 2 : 0), ColdMan: v => (v === 3 ? 2 : 0), SparkMan: v => (v === 3 ? 3 : 0), LaserMan: v => (v === 3 ? 10 : 0), KendoMan: v => (v === 3 ? 3 : 0), VideoMan: v => (v === 3 ? 5 : 0), HeelNavi: v => (v === 3 ? 1 : 0), NormalNavi: () => 0, HeelNaviX: v => (v === 3 ? 1 : 0) }; // TopMan: palette 3 for SP only (0x80B68FC)
export const bn4Stats = navi => BN4.navis[navi];

const pv = (param, v) => Array.isArray(param) ? param[Math.min(v, param.length - 1)] : param;
const rnd = (api, n) => Math.floor(api.rng() * n);
const snd = (api, id) => api.sound(id, 'bn4'); // a BN4 sound effect at the frame its code plays it (src/ui/audio.mjs)
const pick = (list, api) => list.length ? list[rnd(api, list.length)] : null;
const PANEL = 40;
function setAnim(e, anim) { e.anim = anim; e.animT = 0; }
function go(e, state, anim) { e.state = state; e.stateT = -1; if (anim) setAnim(e, anim); }
const counter = (e, n) => { e.counterT = n; };
const dazed = e => e.blind > 0 || e.confused > 0;
function obj(api, e, o) { (api.s.spawning || api.s.hazards).push({ kind: 'fn', owner: e.id, t: 0, ...o }); } // during the hazard pass: after it
const fieldObject = (api, x, y) => { const o = api.at(x, y); return !!o && o.kind === 'coil' && o.hp > 0 && (o.owner === 'player' || o.family !== 'NaviObject'); }; // panel flags 0x3800000: a support object (rock cube and the like) stands there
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
      if (t === A.wind) { arrow(); snd(api, 0x132); } // 0x80EFB28
      if (t === A.wind + A.hold) setAnim(e, 'idle');
      if (t >= A.wind + A.hold + A.wait) done(1);
      return;
    }
    case 'strike': {
      const S = P.strike.value, t = e.stateT, w = pv(S.wait, v);
      if (t === w) { setAnim(e, 'strike'); counter(e, S.counter); }
      const k = (t - w - S.wind) / S.gap;
      if (t === w + S.wind) whip();
      if (t >= w + S.wind && t <= w + S.wind + 2 * S.gap && (t - w - S.wind) % 8 === 0) snd(api, 0x131); // 0x80EF99E: every 8 frames of the whip
      if (Number.isInteger(k) && k >= 0 && k < 3) api.hitPlayerCells([[e.x - 1, e.y]], pv(S.damage, v), { hitFlags: S.hitFlags[k] }); // t3 3 region 1, one frame (hit flags 1, 1, 3: the first two flinch without invincibility)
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
  function flash() { snd(api, 0x96); flashFx(); } // sound 0x96 with it (0x80EFC80 / 0x80EFDD8)
  function flashFx() { // 0x80E3AD8 → t4 0x17 (0x80E3A98): 30 frames 24 px up; while timer bit 2 is set a sparkle (effect 0x2E → sprite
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
    const o = summonVirus(api, id, at[0], at[1]); if (o) { m.slots.push(o); snd(api, 0xCE); } // 0x80F0198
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
    if (fx >= 0) api.hitPlayerCells([[fx, fy]], d, { hitFlags: 1 }); // 0x80F0576: t3 3 with r7 = 1 (a flinch, no invincibility)
    if (!(fx >= 0 && standable(s, fx, fy))) return;
    s.effects.push({ kind: 'shake', t: 0, life: S.shake }); snd(api, 0xA2); // t3 0x1C 0x80D0598
    const side = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && standable(s, x, y) && !(x === fx && y === fy)) side.push([x, y]);
    for (let i = side.length - 1; i > 0; i--) { const j = rnd(api, i + 1); [side[i], side[j]] = [side[j], side[i]]; }
    for (const [x, y] of side.slice(0, pv(S.cracks, v))) crackPanel(s, x, y); // 0x80D05FE
    const aim = !dazed(e);
    obj(api, e, { step(h, spawn) {
      if (h.t < S.rocksAfter) return true;
      const area = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && !(x === p.x && y === p.y) && !api.at(x, y)) area.push([x, y]);
      for (let i = area.length - 1; i > 0; i--) { const j = rnd(api, i + 1); [area[i], area[j]] = [area[j], area[i]]; }
      const cells = aim ? [[p.x, p.y], ...area.slice(0, 2)] : area.slice(0, 3); // 0x80D06BE / 0x80D0740
      snd(api, 0xA3); // 0x80D0A16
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
    const U = P.punch.value, d = pv(U.damage, v), [fx, fy] = front(), n = U.fist.panels[Math.min(v, 3)]; snd(api, 0xA4); // 0x80F064E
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
    const G = P.gun.value, d = pv(G.damage, v), y = e.y; snd(api, 0xA7); // 0x80F0714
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

// An attack object MegaMan can shoot (it has HP in the game): an enemy of kind 'coil' stepping itself; hp 0 removes it.
function body(api, e, o) {
  return api.addEnemy({ kind: 'coil', family: 'NaviObject', name: '', owner: e.id, palette: 0, state: 'idle', stateT: 0, animT: 0, flash: 0, discharge: 0, flip: true, z: 0, ...o, maxHp: o.hp });
}

// ======================= WindMan =======================
// t1 0x30, AI list 0x80C32F4: 7 move, 8 whirlwinds, 9 hook winds, 0xA loop winds; his wind (t4 0x41) blows all battle.
const ROW_H = 24;
function windman(e, api) {
  const P = NAVI_AI.WindMan, s = api.s, p = s.player, v = e.variant, m = e.mem, D = P.decision.value, MV = P.move.value;
  m.a ??= 0; m.b ??= 0;
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const back = () => own(api, e, (x, y) => x >= 4 && !(x === e.x && y === e.y)); // 0x80F0F0D
  const warp = (list, after, wait) => {
    const dest = pick(list, api);
    m.moved = !!dest && !(e.immobile > 0); // 0x800AD2A: immobilised → no move
    if (!m.moved) return go(e, after, null);
    e.dest = dest; e.after = after; m.wait = wait; e.airborne = true; go(e, 'vanish', 'vanish');
  };
  wind();
  fans();
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'vanish': if (e.stateT >= MV.vanish) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); } return;
    case 'appear': if (e.stateT < MV.appear) return; e.airborne = false; setAnim(e, 'idle'); return go(e, 'settle', null);
    case 'settle': if (e.stateT < m.wait) return; return go(e, e.after, null);
    case 'moved': return done(1);
    case 'pre8': m.rounds = e.hp <= e.maxHp / 2 && rnd(api, 2) ? 3 : 1; return go(e, 'whirl', null); // 0x80C341C
    case 'pre9': return go(e, 'hook', null);
    case 'preA': return m.moved ? go(e, 'loop', null) : done(1); // 0x80C34F4: only if he moved
    case 'whirl': { // attack 8
      const W = P.whirl.value, per = pv(W.period, v), t = e.stateT, n = 3 * m.rounds;
      if (t === 0) setWind(0);
      if (t % per === 0 && t / per < n) { const k = t / per; if (k % 3 === 0) m.rows = shuffle([0, 1, 2]); whirl(m.rows[k % 3]); }
      if (t >= per * (n - 1) + per + W.after) done(1);
      return;
    }
    case 'hook': { // attack 9
      const H = P.hook.value, t = e.stateT;
      if (t === 0) setWind(rnd(api, 2));
      if (t === H.lead) counter(e, H.counter);
      for (const k of [0, 1]) {
        const at = H.lead + k * H.gap;
        if (t === at + H.animAt) setAnim(e, 'blow');
        if (t === at + H.gap - 1) hook(k);
      }
      if (t === H.lead + 2 * H.gap + H.end - 1) done(1);
      return;
    }
    case 'loop': { // attack 0xA
      const L = P.loop.value, t = e.stateT - L.lead;
      if (e.stateT === 0) setWind(1);
      if (t >= 0) {
        const k = Math.floor(t / (L.anim + L.gap)), r = t % (L.anim + L.gap);
        if (k < L.shots) { if (r === 0) { setAnim(e, 'loop'); counter(e, L.counter); } if (r === L.fireAt) loop(); if (r === L.anim) setAnim(e, 'idle'); }
        if (t >= L.shots * L.anim + (L.shots - 1) * L.gap + L.end) done(1);
      }
      return;
    }
  }
  function decide() { // 0x80C3390
    if (m.a < D.limit) {
      if (rnd(api, 16) < pv(D.attack8, v)) { m.a++; return warp(back(), 'pre8', pv(D.preWait, v)); }
      if (rnd(api, 2)) m.a++;
      return warp(back(), 'moved', pv(D.wait, v) + (dazed(e) ? D.dazedWait : 0));
    }
    m.a = 0;
    if (m.b < D.gun9) { m.b++; return warp(back(), 'pre9', pv(D.preWait, v)); }
    m.b = 0;
    return warp(own(api, e, (x, y) => x >= 4 && y === 1), 'preA', pv(D.preWait, v)); // 0x80F0F5D
  }
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(api, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // ---- his wind: t4 0x41, a gust every 13 frames
  function setWind(mode) { m.wind = { mode, t: 0, row: 3 }; }
  function wind() {
    if (m.tick !== undefined && s.tick - m.tick > 1) m.wind = null; // a flinch (list 3 0x80C3320) ended it: he wasn't stepped
    m.tick = s.tick;
    if (!m.wind) setWind(0); // made again at the next decision (0x80C3358)
    const w = m.wind, W = P.wind.value;
    if (w.t++ % W.every) return;
    w.row = w.row <= 1 ? 3 : w.row - 1; const y = w.row - 1, dir = w.mode ? 1 : -1;
    let x = 5; while (x >= 0 && api.side(x, y) !== 'p') x--; // the front panel of MegaMan's area in that row
    if (x < 0 || fieldObject(api, x, y)) return; // flag 0x800000 on that panel: no gust
    if (w.mode && x - 1 >= 0 && !fieldObject(api, x - 1, y)) x--; // Fan: one panel further back unless an object stands there (0x80E6950)
    const pal = w.mode * 2, mode = w.mode;
    obj(api, e, { fx: x, hit: false, step(h) { // t3 0x49: 10 px a frame along MegaMan's area
      const c = Math.round(h.fx);
      if (c < 0 || c > 5 || api.side(c, y) !== 'p') return false;
      if (!h.hit && p.x === c && p.y === y && p.state !== 'vanish' && !s.navi?.superArmor) { h.hit = true; slide(dir); }
      h.draw = { key: 'bn4gust', seq: 'gust', x: h.fx, y, z: 0, flip: mode === 0, pal };
      h.fx += dir * 10 / PANEL; return true;
    } });
  }
  function slide(dir) { // hit modifier 8 / 4: as far as he can
    while (p.x + dir >= 0 && p.x + dir <= 5 && api.side(p.x + dir, p.y) === 'p' && standable(s, p.x + dir, p.y) && !api.at(p.x + dir, p.y)) p.x += dir;
  }
  function fans() { // t1 0x5C params 2 / 3: shown while he idles; spinning while his wind blows (mode 0)
    if (m.fans) return; m.fans = true;
    for (const key of ['windmanfan', 'windmanfan2']) obj(api, e, { step(h) {
      if (e.hp <= 0 || !s.enemies.includes(e)) return false;
      h.draw = e.anim === 'idle' && !e.hidden ? { key, seq: m.wind && m.wind.mode === 0 ? 'spin' : 'still', x: e.drawX ?? e.x, y: e.drawY ?? e.y, z: e.z || 0, flip: true, pal: e.palette } : null;
      return true;
    } });
  }
  function whirl(y) { // t3 0x63: from beyond the right edge, 10 HP
    snd(api, 0xB2); // 0x80D9CC2
    const W = P.whirl.value, sp = pv(W.speed, v) / PANEL, d = pv(W.damage, v);
    body(api, e, { sprite: 'bn4windball', anim: 'ball', hp: W.hp, noHp: true, x: 5, y, drawX: 6, drawY: y, z: W.z, fx: 6, stepFn(h) {
      h.fx -= sp; const c = Math.round(h.fx);
      if (h.fx < -1.5) return false;
      if (c === p.x && y === p.y && p.state !== 'vanish') { api.hitPlayerCells([[c, y]], d); snd(api, 0xC8); s.effects.push({ kind: 'spark', x: c, y, t: 0 }); return false; }
      h.drawX = h.fx; h.x = Math.max(0, Math.min(5, c)); return true;
    } });
  }
  function hook(k) { // t3 0x65: up (first) / down (second) a row, along to MegaMan's column, then the other way off the field
    snd(api, 0x133); // 0x80DA0D8
    const H = P.hook.value, sp = pv(H.speed, v), d = pv(H.damage, v), x0 = e.x - 1;
    let vy = k ? 1 : -1;
    body(api, e, { sprite: 'bn4windhook', anim: 'start', hp: H.hp, noHp: true, x: Math.max(0, x0), y: e.y, drawX: x0, drawY: e.y, z: H.z[k], fx: x0, fy: e.y, ph: 0, t: 0, stepFn(h) {
      h.t++;
      if (h.ph === 0) { if (h.t >= 5) { h.anim = 'fly'; h.ph = 1; h.ty = h.fy + vy; if (h.ty < 0 || h.ty > 2) { vy = -vy; h.ph = 2; } } }
      else if (h.ph === 1) { h.fy += vy * sp / ROW_H; if ((h.fy - h.ty) * vy >= 0) { h.fy = h.ty; vy = -vy; h.ph = 2; } }
      else if (h.ph === 2) { h.tx ??= Math.round(h.fx) - 1; h.fx -= sp / PANEL; if (h.fx <= h.tx) { if (p.x >= h.tx) { h.fx = h.tx; h.ph = 3; } else if (--h.tx < -1) return false; } } // each panel reached: level with MegaMan?
      else { h.fy += vy * sp / ROW_H; if (h.fy < -0.5 || h.fy > 2.5) { s.effects.push({ kind: 'blast', x: Math.round(h.fx), y: Math.max(0, Math.min(2, Math.round(h.fy))), t: 0 }); return false; } }
      const cx = Math.round(h.fx), cy = Math.round(h.fy);
      if (cx === p.x && cy === p.y && p.state !== 'vanish') { api.hitPlayerCells([[cx, cy]], d); snd(api, 0xC8); s.effects.push({ kind: 'spark', x: cx, y: cy, t: 0 }); return false; }
      h.drawX = h.fx; h.drawY = h.fy; h.x = Math.max(0, Math.min(5, cx)); h.y = Math.max(0, Math.min(2, cy)); return true;
    } });
  }
  function loop() { // t3 0x67: 3 px a frame — down a row, along to MegaMan's area, up to the top row, back off the field
    snd(api, 0x126); // 0x80DA4A8
    const L = P.loop.value, d = pv(L.damage, v), sx = L.speed / PANEL, sy = L.speed / ROW_H;
    obj(api, e, { fx: e.x - 1, fy: e.y, ph: 0, ty: e.y + 1, step(h) {
      if (h.ph === 0) { if (h.ty > 2) h.ph = 1; else { h.fy += sy; if (h.fy >= h.ty) { h.fy = h.ty; h.ph = 1; } } }
      else if (h.ph === 1) { h.tx ??= Math.round(h.fx) - 1; h.fx -= sx; if (h.fx <= h.tx) { if (h.tx < 0) return false; if (api.side(h.tx, Math.round(h.fy)) !== 'e') { h.fx = h.tx; h.ph = 2; } else h.tx--; } } // each panel reached: still his side?
      else if (h.ph === 2) { h.fy -= sy; if (h.fy <= 0) { h.fy = 0; h.ph = 3; } }
      else { h.fx += sx; if (h.fx > 6.25) return false; }
      const cx = Math.round(h.fx), cy = Math.round(h.fy);
      if (cx === p.x && cy === p.y && p.state !== 'vanish') { api.hitPlayerCells([[cx, cy]], d); return false; }
      h.draw = { key: 'bn4windloop', seq: 'loop', x: h.fx, y: h.fy, z: 0, flip: true };
      return true;
    } });
  }
}

// ======================= FireMan =======================
// t1 0xC, AI list 0x80B7E5C: 7 move, 8 fire bombs, 9 flamethrower, 0xA fire towers, 0xB fire ring.
function fireman(e, api) {
  const P = NAVI_AI.FireMan, s = api.s, p = s.player, v = e.variant, m = e.mem, D = P.decision.value, MV = P.move.value;
  m.a ??= 0; m.b ??= 0;
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const ownRandom = () => own(api, e, (x, y) => !(x === e.x && y === e.y)); // 0x800F734
  const warp = (list, after, wait = 0) => {
    const dest = e.immobile > 0 ? null : pick(list, api); // immobilised: 0x80F077D keeps his panel
    if (!dest) return go(e, after, null);
    e.dest = dest; e.after = after; m.wait = wait; e.airborne = true; go(e, 'vanish', 'vanish');
  };
  head();
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'vanish': if (e.stateT >= MV.vanish) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); } return;
    case 'appear': if (e.stateT < MV.appear) return; e.airborne = false; setAnim(e, 'idle'); return go(e, 'settle', null);
    case 'settle': if (e.stateT < m.wait) return; return go(e, e.after, null);
    case 'moved': return done(1);
    case 'bombs': { // attack 8
      const B = P.bombs.value, t = e.stateT, k = Math.floor(t / B.each), r = t % B.each;
      if (k < B.throws) { if (r === 0) { setAnim(e, 'throw'); counter(e, B.counter); } if (r === B.throwAt) bomb(k); }
      if (t === B.throws * B.each) setAnim(e, 'idle');
      if (t >= B.throws * B.each + B.after) done(1);
      return;
    }
    case 'flamethrower': { // attack 9
      const F = P.flamethrower.value, aim = pv(F.aim, v), t = e.stateT;
      if (t === 0) { setAnim(e, 'aim'); counter(e, F.counter); }
      if (t === aim) { setAnim(e, 'blaze'); flames(); }
      if (t >= aim && (t - aim) % 16 === 0 && t < aim + F.blaze) snd(api, 0xA8); // 0x80F1990: every 16 frames of the blaze
      if (t >= aim + F.blaze) done(1);
      return;
    }
    case 'towers': { // attack 0xA
      const T = P.towers.value, aim = pv(T.aim, v), t = e.stateT;
      if (t === 0) setAnim(e, 'tower');
      if (t === T.counterAt) counter(e, T.counter);
      if (t === aim) tower(e.x - 1, e.y, 0);
      if (t === aim + T.after[0]) setAnim(e, 'idle');
      if (t >= aim + T.after[0] + T.after[1]) done(1);
      return;
    }
    case 'ring': { // attack 0xB
      const R = P.ring.value, t = e.stateT - R.lead;
      if (t === 0) { setAnim(e, 'ring'); counter(e, R.counter); }
      if (t === R.fireAt) ring();
      if (t === 0) snd(api, 0xC0); // 0x80F1B04: animation 0x10
      if (t === R.anim) setAnim(e, 'idle');
      if (t >= R.anim + R.after) done(1);
      return;
    }
  }
  function decide() { // 0x80B7EF8
    if (m.a < D.limit) {
      if (rnd(api, 16) < D.bombs) { m.a++; return warp(dazed(e) ? ownRandom() : own(api, e, (x, y) => x === 5), 'bombs'); } // 0x80F1D4C: his back column
      const wait = pv(D.wait, v) + (dazed(e) ? D.dazedWait : 0);
      if (rnd(api, 2)) m.a++;
      return warp(ownRandom(), 'moved', wait);
    }
    if (e.hp > e.maxHp / 2) { m.a = 0; return warp(lineUp(), 'flamethrower'); }
    if (m.b < D.ringAfter) {
      if (v > 0) m.b++;
      if (rnd(api, 16) <= D.again) { m.a -= 3; return warp(lineUp(), 'flamethrower'); }
      m.a = 0; return warp(lineUp(), 'towers');
    }
    m.b = 0;
    if (dazed(e) || e.immobile > 0) return done(1); // 0x80B80D8: no ring
    let dest = null; for (let x = 0; x <= 5 && !dest; x++) if (api.side(x, 1) === 'e' && (free(api, x, 1) || api.at(x, 1) === e)) dest = [x, 1]; // 0x80F1D98: front-most of his middle row
    return warp(dest ? [dest] : [], 'ring');
  }
  function lineUp() { // 0x80F1CB2: a free panel of his side in MegaMan's row, else the middle row, else the other
    if (dazed(e)) return ownRandom();
    const rows = [p.y, ...(p.y === 1 ? (rnd(api, 2) ? [2, 0] : [0, 2]) : [1, 2 - p.y])];
    for (const y of rows) { const l = own(api, e, (x, yy) => yy === y && !(x === e.x && yy === e.y)); if (l.length) return l; }
    return [];
  }
  function head() { // t1 0x57: his head flame, his animation and palette
    if (m.head) return; m.head = true;
    obj(api, e, { step(h) {
      if (e.hp <= 0 || !s.enemies.includes(e)) return false;
      h.draw = e.hidden ? null : { key: 'firemanhead', seq: e.anim, t: e.animT, x: e.drawX ?? e.x, y: e.drawY ?? e.y, z: e.z || 0, flip: true, pal: e.palette };
      return true;
    } });
  }
  function bomb(k) { // t3 0x1F: 60 frames in the air, then a hit and a flame (t3 0xA)
    snd(api, 0x8F); // 0x80F18AC
    const B = P.bombs.value, d = pv(B.damage, v);
    const mine = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p') mine.push([x, y]);
    let to;
    if (k === 0) to = [p.x, p.y];
    else { const [fx, fy] = m.first, near = (x, y) => Math.abs(x - fx) === Math.abs(y - fy) && Math.abs(x - fx) <= 1; to = pick(mine.filter(([x, y]) => !near(x, y)), api) || pick(mine, api); }
    m.first = to;
    const [x0, y0] = [e.x, e.y], [tx, ty] = to, T = B.flight, vz0 = B.gravity * T / 2 - B.z / T;
    obj(api, e, { t: 0, step(h) {
      const k2 = Math.min(1, h.t / T), z = B.z + vz0 * h.t - B.gravity * h.t * h.t / 2;
      h.draw = { key: 'bn4firebomb', seq: 'fly', x: x0 + (tx - x0) * k2, y: y0 + (ty - y0) * k2, z: Math.max(0, z), flip: true, pal: 1 };
      if (h.t < T) return true;
      if (!standable(s, tx, ty)) { s.effects.push({ kind: 'puff', x: tx, y: ty, t: 0 }); return false; }
      api.hitPlayerCells([[tx, ty]], d, { element: 'fire' }); snd(api, 0xA9); // the landing (0x80CE546)
      obj(api, e, { t: 0, step(f) { // t3 0xA: 60 frames, gone on a hit
        f.draw = { key: 'bn4bombflame', seq: 'burn', x: tx, y: ty, z: 0, flip: true };
        if (f.t > 0 && p.x === tx && p.y === ty && !(p.invuln > 0) && p.state !== 'vanish') { api.hitPlayerCells([[tx, ty]], d, { element: 'fire' }); return false; }
        return f.t < B.flame;
      } });
      return false;
    } });
  }
  function flames() { // t3 9 × 5 along the row from the panel ahead
    const F = P.flamethrower.value, d = pv(F.damage, v), y = e.y;
    for (let k = 0; k < F.flames; k++) {
      const x = e.x - 1 - k; if (x < 0) break;
      obj(api, e, { t: -k * F.step, step(h) {
        if (h.t < 0) return true;
        h.draw = { key: 'bn4flame', seq: 'flame', x, y, dx: 4, z: 0x22, flip: true }; // at his gun's height, as the BN4.5 FireMan's flame line (owner, 13 Dec 2026: was on the floor)
        if (h.t >= F.step && p.x === x && p.y === y && !(p.invuln > 0)) api.hitPlayerCells([[x, y]], d, { element: 'fire' });
        return h.t < F.life;
      } });
    }
  }
  function tower(x, y, n) { // t3 0x1A: 80 frames, the next a panel on and a row toward MegaMan
    snd(api, 0x9D); // 0x80D021E
    const T = P.towers.value, d = pv(T.damage, v), next = pv(T.next, v);
    if (x < 0 || !standable(s, x, y)) return;
    const ny = p.y > y ? y + 1 : p.y < y ? y - 1 : y; // row chosen when this one appears (0x80D0170)
    obj(api, e, { t: 0, step(h) {
      h.draw = { key: 'bn4firetower', seq: h.t < 3 ? 'rise' : h.t < T.life ? 'burn' : 'sink', t: h.t < 3 ? h.t : h.t < T.life ? h.t - 3 : h.t - T.life, x, y, z: 0, flip: true };
      if (h.t === next) tower(x - 1, ny, n + 1);
      if (h.t < T.life && p.x === x && p.y === y && !(p.invuln > 0) && p.state !== 'vanish') { api.hitPlayerCells([[x, y]], d, { element: 'fire' }); return false; }
      return h.t < T.life + 3;
    } });
  }
  function ring() { // t3 0x21 on the panel ahead: 8 flames t3 0x19 around the panel two ahead, 10 frames apart
    snd(api, 0x9D); // its flames, t3 0x19 (0x80CFFFA / 0x80D1038)
    const R = P.ring.value, d = pv(R.damage, v), cx = e.x - 1, cy = e.y;
    if (cx < 0 || !standable(s, cx, cy)) return;
    R.cells.forEach(([dx, dy], k) => {
      const x = cx - dx, y = cy + dy;
      obj(api, e, { t: -k * R.every, hit: false, step(h) {
        if (h.t < 0) return true;
        if (h.t === 0 && !(x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(s, x, y))) return false;
        const on = h.t >= R.rise && h.t < R.rise + R.burn;
        h.draw = { key: 'bn4firetower', seq: h.t < R.rise ? 'rise' : on ? 'burn' : 'sink', t: h.t < R.rise ? h.t : on ? h.t - R.rise : h.t - R.rise - R.burn, x, y, z: 0, flip: true };
        if (on && !h.hit && p.x === x && p.y === y && !(p.invuln > 0) && p.state !== 'vanish') { h.hit = true; api.hitPlayerCells([[x, y]], d, { element: 'fire' }); }
        return h.t < R.rise * 2 + R.burn;
      } });
    });
  }
}

// ======================= ThunderMan =======================
// t1 0x32, AI list 0x80C38A4: 7 move, 8 thunderbolts, 9 charge beam; his cloud (t1 0x33 → t3 0x6A) circles all battle.
function thunderman(e, api) {
  const P = NAVI_AI.ThunderMan, s = api.s, p = s.player, v = e.variant, m = e.mem, D = P.decision.value, MV = P.move.value;
  m.a ??= 0; m.b ??= 0;
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const rowWait = y => (y === 1 ? D.wait.middle : D.wait.edge) + (dazed(e) ? D.wait.dazed : 0); // 0x80C3966
  const warp = (dest, after, wait) => { e.dest = dest; e.after = after; m.wait = wait; e.airborne = true; go(e, 'vanish', 'vanish'); };
  cloud();
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'vanish': if (e.stateT >= MV.vanish) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); } return;
    case 'appear': if (e.stateT < MV.appear) return; e.airborne = false; setAnim(e, 'idle'); return go(e, 'settle', null);
    case 'settle': if (e.stateT < m.wait) return; return go(e, e.after, null);
    case 'moved': return done(1);
    case 'bolts': { // attack 8 after its move
      const B = P.bolts.value, t = e.stateT - B.lead;
      if (t === 0) { setAnim(e, 'call'); counter(e, B.counter); }
      if (t >= 0 && t % B.every === 0 && t / B.every < B.count) bolt();
      if (t === B.every * (B.count - 1) + B.after) setAnim(e, 'idle');
      if (t >= B.every * (B.count - 1) + B.after + B.end) done(1);
      return;
    }
    case 'charge': { // attack 9 after its move
      const C = P.charge.value, t = e.stateT, len = C.cycles * C.cycle + 1;
      if (t === 0) setAnim(e, 'charge');
      if (t > 0 && t < len) { const k = (t - 1) % C.cycle; if (k < 4) flashAhead(); if (k === C.cycle - 1 && Math.floor((t - 1) / C.cycle) === C.cycles - 2) counter(e, C.counter); }
      if (t === len) beam();
      if (t === len + C.end) setAnim(e, 'idle');
      if (t === len + C.end + C.idle) { const [hx, hy] = m.home; return warp(free(api, hx, hy) || (hx === e.x && hy === e.y) ? [hx, hy] : [e.x, e.y], 'moved', rowWait(hy)); }
      return;
    }
  }
  function decide() { // 0x80C38F0
    if (m.a >= D.chargesBeforeBolts && !(e.immobile > 0)) { m.a = 0; return warp(nextPanel(), 'bolts', 0); }
    if (m.b >= D.movesBeforeCharge) {
      const fr = frontInRow(p.y);
      if (!dazed(e) && !(e.immobile > 0) && fr) { m.a++; m.b = 0; m.home = [e.x, e.y]; return warp(fr, 'charge', 0); }
    } else m.b++;
    if (e.immobile > 0) return done(rowWait(e.y));
    const to = nextPanel(); return warp(to, 'moved', rowWait(to[1]));
  }
  function nextPanel() { // 0x80C398C: his back column; a row by table, then the other, else stay
    const x = 5, a = D.rows[e.y][rnd(api, 8)], b = 3 - e.y - a;
    for (const y of [a, b]) if (api.side(x, y) === 'e' && free(api, x, y)) return [x, y];
    return [e.x, e.y];
  }
  function frontInRow(y) { for (let x = 0; x <= 5; x++) if (api.side(x, y) === 'e' && (free(api, x, y) || api.at(x, y) === e)) return [x, y]; return null; } // 0x80C3A44
  function flashAhead() { const cells = []; for (let k = 1; k <= 5; k++) if (e.x - k >= 0) cells.push([e.x - k, e.y]); obj(api, e, { lit: cells, step(h) { h.n = (h.n || 0) + 1; return h.n < 2; } }); } // 0x80DB4CC
  function bolt() { // t3 0x71: 33 frames of flashing, then a bolt for 20 until it hits
    snd(api, 0xAD); // 0x80DB4AA
    const B = P.bolts.value, d = pv(B.damage, v);
    const [x, y] = dazed(e) ? [rnd(api, 6), rnd(api, 3)] : [p.x, p.y];
    const flip = !!rnd(api, 2);
    obj(api, e, { t: 0, step(h) {
      if (h.t < B.warn) { h.lit = ((h.t % 8) >= 1 && (h.t % 8) <= 4) ? [[x, y]] : null; h.draw = null; return true; }
      h.lit = null; h.draw = { key: 'bn4bolt', seq: 'bolt', t: h.t - B.warn, x, y, z: 0, flip };
      if (p.x === x && p.y === y && !(p.invuln > 0) && p.state !== 'vanish') { api.hitPlayerCells([[x, y]], d, { element: 'elec' }); return false; }
      return h.t < B.warn + B.life;
    } });
  }
  function beam() { // t3 0x70: hits on every panel ahead in his row for 12 frames
    snd(api, 0x143); // 0x80DB676
    const C = P.charge.value, d = pv(C.damage, v), y = e.y, x0 = e.x;
    obj(api, e, { t: 0, hit: false, step(h) {
      h.draw = { key: 'bn4thunderbeam', seq: 'beam', x: x0, y, z: 0, dx: -92, flip: true };
      if (!h.hit && p.y === y && p.x < x0 && !(p.invuln > 0) && p.state !== 'vanish') { h.hit = true; api.hitPlayerCells([[p.x, y]], d, { element: 'elec' }); }
      return h.t < C.beam;
    } });
  }
  function cloud() { // t1 0x33 / t3 0x6A: round the panels of game columns 1–5
    if (m.cloud) return;
    const C = P.cloud.value, path = C.path, n = path.length, sp = pv(C.speed, v), d = pv(C.damage, v);
    const blocked = k => { const [x, y] = path[k]; return fieldObject(api, x, y); }; // panel flags 0x3800000 (0x80C3D1E): a support object there
    const c = m.cloud = { node: C.start, dir: 1, fx: path[C.start][0], fy: path[C.start][1], cell: path[C.start].join(), shot: false, flash: 0, still: 0 };
    obj(api, e, { step(h) {
      if (e.hp <= 0 || !s.enemies.includes(e)) return false;
      const nk = (c.node + c.dir + n) % n;
      if (blocked(nk)) { const bk = (c.node - c.dir + n) % n; if (!blocked(bk)) c.dir = -c.dir; }
      const tk = (c.node + c.dir + n) % n, [tx, ty] = path[tk];
      if (!blocked(tk)) {
        const dx = tx - c.fx, dy = ty - c.fy, sx = sp / PANEL, sy = sp / ROW_H;
        c.fx += Math.sign(dx) * Math.min(Math.abs(dx), sx); c.fy += Math.sign(dy) * Math.min(Math.abs(dy), sy);
        if (c.fx === tx && c.fy === ty) c.node = tk;
      }
      const cx = Math.round(c.fx), cy = Math.round(c.fy), cell = cx + ',' + cy;
      if (cell === c.cell) { if (++c.still >= 60) { h.draw = null; return false; } } else c.still = 0; // 60 frames on one panel: it's gone (0x80DAB24)
      if (cell !== c.cell) { c.cell = cell; if (p.x === cx && p.y === cy && p.state !== 'vanish') api.hitPlayerCells([[cx, cy]], d); } // its hit on entering a panel
      if (c.flash > 0) c.flash--;
      if (!c.shot && !c.flash && (p.x === cx || p.y === cy)) shoot(cx, cy);
      h.draw = { key: 'bn4thundercloud', seq: c.flash ? 'flash' : 'float', x: c.fx, y: c.fy, z: 0, flip: true };
      return true;
    } });
    function shoot(x, y) { // t3 0x6F: waits, then flies at MegaMan along the row or column
      c.shot = true; c.flash = C.flash;
      const vert = p.x === x, dir = vert ? (p.y >= y ? 1 : -1) : (p.x >= x ? 1 : -1), wait = pv(C.shotWait, v), ss = pv(C.shotSpeed, v);
      obj(api, e, { t: 0, fx: x, fy: y, step(h) {
        if (h.t >= wait) { if (vert) h.fy += dir * ss / ROW_H; else h.fx += dir * ss / PANEL; }
        const hx = Math.round(h.fx), hy = Math.round(h.fy);
        if (hx < 0 || hx > 5 || hy < 0 || hy > 2) { c.shot = false; return false; }
        if (hx === p.x && hy === p.y && p.state !== 'vanish' && !(p.invuln > 0)) { api.hitPlayerCells([[hx, hy]], d, { element: 'elec' }); c.shot = false; return false; }
        h.draw = { key: 'bn4cloudshot', seq: 'ball', x: h.fx, y: h.fy, z: 4, flip: true };
        return true;
      } });
    }
  }
}

// ======================= MetalMan =======================
// t1 0x3F, AI list 0x80C7924: 7 move, 8 metal blade, 9 rocket fists, 0xA punch, 0xB gear reset; two MetalGears from the start.
function metalman(e, api) {
  const P = NAVI_AI.MetalMan, s = api.s, p = s.player, v = e.variant, m = e.mem, D = P.decision.value, MV = P.move.value;
  m.a ??= 0; m.b ??= 0; m.layout ??= 0; m.side ??= 0;
  e.superArmor = true; // flags 0x20030
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const ownBut = test => own(api, e, (x, y) => !(x === e.x && y === e.y) && test(x, y));
  const warp = (dest, after, wait = 0) => { if (!dest || e.immobile > 0) return go(e, after, null); e.dest = dest; e.after = after; m.wait = wait; e.airborne = true; go(e, 'vanish', 'vanish'); };
  if (!m.gears) { m.gears = []; gear(2, 1); gear(3, 1); }
  quake();
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'vanish': if (e.stateT >= MV.vanish) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); } return;
    case 'appear': if (e.stateT < MV.appear) return; e.airborne = false; setAnim(e, 'idle'); return go(e, 'settle', null);
    case 'settle': if (e.stateT < m.wait) return; return go(e, e.after, null);
    case 'moved': return done(1);
    case 'blade': { // attack 8 after its move
      const B = P.blade.value, t = e.stateT;
      if (t === 0) setAnim(e, 'wind');
      if (t === B.wind) { setAnim(e, 'blade'); counter(e, B.counter); }
      if (t === B.wind + B.throwAt) { blade(); snd(api, 0x8D); } // 0x80F3C94
      if (t >= B.wind + B.anim) done(1);
      return;
    }
    case 'fists': { // attack 9 after its move
      const F = P.fists.value, t = e.stateT - F.wind;
      if (t >= 0 && t % F.every === 0 && t / F.every < F.throws) { setAnim(e, 'throw'); fist(); }
      if (t === F.every * (F.throws - 1) + 4) setAnim(e, 'idle');
      if (t >= F.every * (F.throws - 1) + pv(F.end, v)) done(1);
      return;
    }
    case 'punch': { // attack 0xA after its step in front of MegaMan
      const U = P.punch.value, t = e.stateT, aim = U.cycles * U.cycle + 1;
      if (t === 0) setAnim(e, 'punchAim');
      if (t > 0 && t < aim && (t - 1) % U.cycle < 4 && e.x - 1 >= 0) obj(api, e, { lit: [[e.x - 1, e.y]], step(h) { h.n = (h.n || 0) + 1; return h.n < 2; } });
      if (t === aim) { setAnim(e, 'punch'); counter(e, U.counter); }
      if (t === aim + U.hitAt) punch();
      if (t === aim + U.anim) { const [hx, hy] = m.home; m.afterPunch = true; return warp(free(api, hx, hy) ? [hx, hy] : null, 'moved'); }
      return;
    }
    case 'reset': // attack 0xB
      if (e.stateT === 0) snd(api, 0xB7); // 0x80F3D7C: animation 0xF
      if (e.stateT === 0) { // t4 0x65 (0x80E9200): time stop, fade 16, the name window 49 ("GearChng"), gears off, gears on, fade back 18
        const R = P.reset.value, len = R.fade + R.name + 2 + R.fadeOut;
        s.effects.push({ kind: 'dim', t: 0, life: len });
        s.efreeze = { t: 0, len, name: 'GearChng', nameAt: R.fade, tick: t => { if (t === R.fade + R.name) { for (const g of m.gears) g.hp = 0; m.gears = []; } if (t === R.fade + R.name + 1) relayout(); } };
      }
      if (e.stateT >= P.reset.value.after) done(1);
      return;
  }
  function decide() { // 0x80C79E0
    if (m.afterPunch) { m.afterPunch = false; m.a = 0; return go(e, 'reset', null); }
    if (m.a >= D.limit) {
      m.a = 0;
      if (e.hp <= e.maxHp / 2 && v > 0) { // 0x80C7B5A
        const fx = p.x + 1, fy = p.y;
        let dest = !dazed(e) && fx <= 5 && free(api, fx, fy) ? [fx, fy] : null;
        if (dazed(e)) { const all = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (free(api, x, y) && !(x === fx && y === fy)) all.push([x, y]); dest = pick(all, api); }
        if (dest && !(e.immobile > 0)) { m.home = [e.x, e.y]; return warp(dest, 'punch'); }
      }
      return go(e, 'reset', null);
    }
    if (m.b >= D.every) {
      m.b = 0; m.a++;
      if (rnd(api, 2) === 0) return warp(pick(ownBut((x, y) => m.layout ? y === 1 : y !== 1), api), 'blade'); // 0x80C7AF0
      return warp(pick(ownBut(() => true), api), 'fists');
    }
    m.b++;
    return warp(pick(ownBut(() => true), api), 'moved', pv(D.wait, v));
  }
  function relayout() { // t4 0x65: gears re-placed by layout +0x64 (toggled)
    for (const g of m.gears) g.hp = 0;
    m.gears = []; m.layout ^= 1;
    const scan = (y, fromRight, side) => { for (let k = 0; k <= 5; k++) { const x = fromRight ? 5 - k : k; if (api.side(x, y) === side && free(api, x, y)) return x; } return null; };
    if (m.layout) { m.side ^= 1; const a = scan(0, !m.side, 'p'), b = scan(2, !!m.side, 'p'); if (a !== null) gear(a, 0); if (b !== null) gear(b, 2); }
    else { const a = scan(1, true, 'p'), b = scan(1, false, 'e'); if (a !== null) gear(a, 1); if (b !== null) gear(b, 1); }
  }
  function gear(x, y) { // t3 0x76 mode 2: rolls 0.5 px a frame inside its own area; contact hit; 50 HP
    const G = P.gears.value, d = pv(G.damage, v), area = api.side(x, y);
    let vx = -G.speed / PANEL;
    const g = body(api, e, { sprite: 'bn4metalgear', anim: 'roll', hp: G.hp, noHp: true, x, y, drawX: x, drawY: y, fx: x, t: 0, stepFn(h) {
      const nx = h.fx + vx, c = Math.round(nx + Math.sign(vx) * 0.5);
      if (c !== h.x && (c < 0 || c > 5 || api.side(c, y) !== area || !standable(s, c, y) || fieldObject(api, c, y) || (api.at(c, y) && api.at(c, y) !== h))) { vx = -vx; h.flip = vx < 0; }
      else h.fx = nx;
      h.drawX = h.fx; h.x = Math.round(h.fx);
      if (h.x === p.x && y === p.y && p.state !== 'vanish' && !(p.invuln > 0)) api.hitPlayerCells([[h.x, y]], d);
      return true;
    } });
    m.gears.push(g);
  }
  function blade() { // t3 0x8F along the path for his row
    const B = P.blade.value, d = pv(B.damage, v), sp = pv(B.speed, v), path = B.paths[e.y];
    let k = 0, fx = e.x, fy = e.y, hit = false;
    obj(api, e, { step(h) {
      const [tx, ty, through] = path[k];
      const dx = tx - fx, dy = ty - fy;
      if (through) { if (dx) fx += Math.sign(dx) * sp / PANEL; else fy += Math.sign(dy) * sp / ROW_H; }
      else { fx += Math.sign(dx) * Math.min(Math.abs(dx), sp / PANEL); fy += Math.sign(dy) * Math.min(Math.abs(dy), sp / ROW_H); if (fx === tx && fy === ty) k++; }
      const cx = Math.round(fx), cy = Math.round(fy);
      if (cx < 0 || cx > 5 || cy < 0 || cy > 2) return false;
      if (fieldObject(api, cx, cy)) return false;
      if (!hit && cx === p.x && cy === p.y && p.state !== 'vanish' && !(p.invuln > 0)) { hit = true; api.hitPlayerCells([[cx, cy]], d); }
      h.draw = { key: 'bn4metalblade', seq: 'spin', x: fx, y: fy, z: B.z, flip: true };
      return true;
    } });
  }
  function fist() { // t3 0x90 up, then t3 0x56 down on MegaMan or next to him
    snd(api, 0xAB); // 0x80F3B8C
    const F = P.fists.value, d = pv(F.damage, v), x0 = e.x, y0 = e.y, dx = 4 + rnd(api, 16);
    let z = 48;
    obj(api, e, { t: 0, step(h) {
      if (z < F.top) { z += F.rise; h.draw = { key: 'bn4rocketfist', seq: 'up', x: x0, y: y0, z, dx: -dx, flip: true }; h.up = h.t; return true; }
      h.draw = null;
      if (h.t - h.up < F.wait) return true;
      let to = [p.x, p.y];
      if (rnd(api, 16) < F.near) { const n = [[0, -1], [0, 1], [1, 0], [-1, 0]].map(([a, b]) => [p.x + a, p.y + b]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && free(api, x, y)); to = pick(n, api) || to; }
      const [tx, ty] = to, [life, per, on] = F.flash;
      obj(api, e, { t: 0, step(f) { // t3 0x56: marked 30, then 16 frames down from 256 px behind and up
        f.lit = f.t < life && (f.t % per) < on ? [[tx, ty]] : null;
        if (f.t < F.warn) return true;
        const k = f.t - F.warn, left = (F.fall - k) * 16;
        f.draw = k < F.fall ? { key: 'bn4rocketfist', seq: 'down', x: tx + left / PANEL, y: ty, z: left, flip: true } : null;
        if (k === F.fall) { if (standable(s, tx, ty)) { s.effects.push({ kind: 'blast', x: tx, y: ty, t: 0 }); api.hitPlayerCells([[tx, ty]], d); } }
        return k < F.fall || f.t < life;
      } });
      return false;
    } });
  }
  function punch() { // t3 3 on the panel ahead; on a standing panel a crack, a shake and 20 frames of the quake
    const U = P.punch.value, d = pv(U.damage, v), fx = e.x - 1, fy = e.y;
    if (fx < 0) return;
    api.hitPlayerCells([[fx, fy]], d); snd(api, 0xA2); // 0x80F3E30
    if (!standable(s, fx, fy)) return;
    if (!api.at(fx, fy)) crackPanel(s, fx, fy);
    s.effects.push({ kind: 'shake', t: 0, life: U.shake }, { kind: 'blast', x: fx, y: fy, t: 0 });
    m.quake = U.quake;
  }
  function quake() { // 0x80C7C98: status 0x40 (held 2 frames) on MegaMan's area each frame
    if (!(m.quake > 0)) return;
    m.quake--;
    if (api.side(p.x, p.y) === 'p') p.immobile = Math.max(p.immobile || 0, 2); // region 0x81 for his side: entry 1 of 0x8012618 (panels without flag 0x20) — MegaMan's whole area
  }
}

// ======================= JunkMan =======================
// t1 0x47, AI list 0x80C9248: 7 move, 8 junk throws, 9 junk press; junk drops all battle (0x80C94AE).
function junkman(e, api) {
  const P = NAVI_AI.JunkMan, s = api.s, p = s.player, v = e.variant, m = e.mem, D = P.decision.value, MV = P.move.value, J = P.junk.value;
  m.a ??= 0; m.dir ??= rnd(api, 2) ? 1 : -1; m.timer ??= 1; m.junks ??= []; m.hist ??= [0, 0, 0];
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const warp = (dest, after, wait = 0) => { if (!dest || e.immobile > 0 || (dest[0] === e.x && dest[1] === e.y)) return after === 'moved' ? done(wait) : go(e, after, null); e.dest = dest; e.after = after; m.wait = wait; e.airborne = true; go(e, 'vanish', 'vanish'); };
  junkTick();
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'vanish': if (e.stateT >= MV.vanish) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); } return;
    case 'appear': if (e.stateT < MV.appear) return; e.airborne = false; setAnim(e, 'idle'); return go(e, 'settle', null);
    case 'settle': if (e.stateT < m.wait) return; return go(e, e.after, null);
    case 'moved': return done(1);
    case 'throws': { // attack 8 after its move
      const T = P.throws.value, n = T.base + v, t = e.stateT - T.idle;
      if (e.stateT === 0) m.timer = J.pause;
      if (t >= 0 && t % T.every === 0 && t / T.every < n) { setAnim(e, 'throw'); counter(e, T.counter); throwJunk(); }
      if (t === T.every * (n - 1) + T.every) setAnim(e, 'idle');
      if (t >= T.every * n + T.after) done(1);
      return;
    }
    case 'press': { // attack 9 after its move into MegaMan's row
      const R = P.press.value, t = e.stateT;
      if (t === 0) { setAnim(e, 'charge'); m.timer = J.pause; snd(api, 0x14A); } // 0x80F42C8
      if (t === R.charge) setAnim(e, 'lift');
      if (t === R.charge + R.lift) { setAnim(e, 'press'); counter(e, R.counter); press(); }
      if (t === R.charge + R.lift + R.shakeAt) { s.effects.push({ kind: 'shake', t: 0, life: R.shake }); snd(api, 0xA2); } // 0x80F4314
      if (t >= R.charge + R.lift + R.anim) { m.pressing = false; done(1); }
      return;
    }
  }
  function decide() { // 0x80C92C8
    if (m.a >= D.limit) {
      m.a = 0;
      if (e.hp <= e.maxHp / 2 && rnd(api, 2) === 0) { // 0x80C9438: MegaMan's row in his back column
        const dest = dazed(e) ? pick(own(api, e, (x) => x === e.x), api) : (api.side(5, p.y) === 'e' && (free(api, 5, p.y) || api.at(5, p.y) === e) ? [5, p.y] : null);
        if (dest) return warp(dest, 'press');
        return warp(nextRow(), 'moved', moveWait());
      }
      return warp(nextRow(), 'throws');
    }
    if (!dazed(e) || rnd(api, 2)) m.a++;
    return warp(nextRow(), 'moved', moveWait());
  }
  function moveWait() { return pv(D.wait, v) + (dazed(e) ? D.dazedWait : 0); } // 0x80C9408
  function nextRow() { // 0x80C934C: a row up or down in his back column, turning at the edges
    if (e.x !== 5) return pick(own(api, e, (x) => x === 5), api) || [e.x, e.y];
    for (let k = 0; k < 2; k++) { if ((e.y === 0 || e.y === 2) && k === 0) m.dir = e.y === 0 ? 1 : -1; const y = e.y + m.dir; if (y >= 0 && y <= 2 && free(api, 5, y)) return [5, y]; m.dir = -m.dir; }
    return [e.x, e.y];
  }
  function junkTick() { // 0x80C94AE: a junk every 30 frames into a row without one
    m.junks = m.junks.filter(j => j.hp > 0 && s.enemies.includes(j));
    if (--m.timer > 0) return;
    m.timer = J.every;
    const used = new Set(m.junks.map(j => j.y)), freeRows = [0, 1, 2].filter(y => !used.has(y));
    let y = null;
    const old = m.hist[2];
    if (old && !used.has(old - 1) && J.reuse[rnd(api, 16)]) y = old - 1;
    else if (freeRows.length) y = freeRows.length === 1 ? freeRows[0] : pick(freeRows, api);
    if (y === null) return;
    m.hist = [y + 1, m.hist[0], m.hist[1]];
    junk(4, y);
  }
  function junk(x, y) { // t3 0x96: 21 frames, then at MegaMan; shot → broken, 10 HP, slow (1 HP in the game: the first hit breaks it, so it starts with a sentinel here)
    snd(api, 0xA0); // 0x80DFEC6
    const d = [40, 80, 120, 200][Math.min(v, 3)], sp = J.speeds[rnd(api, 3)] / PANEL;
    m.junks.push(body(api, e, { sprite: 'bn4junk', anim: 'appear', hp: 10000, noHp: true, x, y, drawX: x, drawY: y, fx: x, t: 0, flip: !!rnd(api, 2), broken: false, stepFn(h) {
      h.t++;
      if (h.hp < 10000 && !h.broken) { h.broken = true; h.hp = h.maxHp = J.brokenHp; h.anim = 'broken'; } // 0x80DFDF2: the first hit breaks it
      if (h.t === 12 && !h.broken) { h.anim = 'fly'; snd(api, 0xBF); } // 0x80DFEFA
      if (h.t > J.appear) h.fx -= h.broken ? J.brokenSpeed / PANEL : sp;
      const c = Math.round(h.fx);
      if (h.fx < -0.5) return false;
      if (c === p.x && y === p.y && p.state !== 'vanish' && !(p.invuln > 0)) { api.hitPlayerCells([[c, y]], d); snd(api, 0xC8); return false; }
      h.drawX = h.fx; h.x = Math.max(0, c); h.y = y; return true;
    } }));
  }
  function throwJunk() { // t3 0x97: 48 px ahead, drifts to MegaMan's row, then flies
    snd(api, 0xC0); // 0x80F41BA
    const T = P.throws.value, d = [40, 80, 120, 200][Math.min(v, 3)];
    let fx = e.x - T.ahead / PANEL, fy = e.y, ph = 0, ty = null;
    obj(api, e, { t: 0, step(h) {
      if (ph === 0) { if (h.t >= 7) { ph = p.y === Math.round(fy) ? 2 : 1; } }
      else if (ph === 1) { const dir = p.y > fy ? 1 : -1; fy += dir * T.vy / ROW_H; const ry = Math.round(fy); if (Math.abs(fy - ry) < T.vy / ROW_H && (ry === p.y || ry === 0 || ry === 2)) { fy = ry; ph = 2; } }
      else fx -= T.vx / PANEL;
      const cx = Math.round(fx), cy = Math.round(fy);
      if (fx < -0.5) return false;
      if (cx === p.x && cy === p.y && p.state !== 'vanish' && !(p.invuln > 0)) { api.hitPlayerCells([[cx, cy]], d); return false; }
      h.draw = { key: 'bn4junkthrow', seq: ph === 0 ? 'appear' : 'fly', x: fx, y: fy, z: T.z, flip: true };
      return true;
    } });
  }
  function press() { // t3 0x98 sweeping the row; t3 0x9B keeps each passed panel hitting until the attack ends
    const R = P.press.value, d = pv(R.damage, v), y = e.y;
    let fx = e.x - R.ahead / PANEL, last = null; m.pressing = true;
    obj(api, e, { t: 0, step(h) {
      fx -= R.speed / PANEL; const c = Math.round(fx);
      if (c !== last && c >= 0) {
        h.lit = [[c, y]];
        if (p.x === c && p.y === y && !(p.invuln > 0) && p.state !== 'vanish') api.hitPlayerCells([[c, y]], d);
        if (last !== null) { const lx = last; obj(api, e, { step() { if (!m.pressing || e.hp <= 0) return false; if (p.x === lx && p.y === y && !(p.invuln > 0) && p.state !== 'vanish') api.hitPlayerCells([[lx, y]], d); return true; } }); }
        last = c;
      }
      h.draw = { key: 'bn4junkpress', seq: 'press', x: e.x, y, z: 0, dx: -80, flip: true };
      return h.t < 26 && m.pressing !== false;
    } });
  }
}

// ======================= AquaMan =======================
// t1 0xD, AI list 0x80B82A8: 7 move, 8 small water bomb, 9 big water bomb, 0xA faucets.
function aquaman(e, api) {
  const P = NAVI_AI.AquaMan, s = api.s, p = s.player, v = e.variant, m = e.mem, D = P.decision.value, MV = P.move.value;
  m.a ??= 0; m.b ??= 0; m.faucets ??= []; m.prev ??= [e.x, e.y];
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const warp = (dest, after, wait = 0) => { if (!dest || e.immobile > 0 || (dest[0] === e.x && dest[1] === e.y)) return after === 'moved' ? done(wait) : go(e, after, null); m.prev = [e.x, e.y]; e.dest = dest; e.after = after; m.wait = wait; e.airborne = true; go(e, 'vanish', 'vanish'); };
  const randomOwn = () => pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api);
  const splash = (cells) => { for (const [x, y] of cells) if (x >= 0 && x <= 5 && y >= 0 && y <= 2) obj(api, e, { t: 0, step(h) { h.draw = { key: 'bn4splash', seq: 'splash', x, y, z: 0, flip: true }; return h.t < 26; } }); }; // effect 0x25 (sprite 0x0C/0x1A) on each panel of the hit (sub_801BD3C)
  head();
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'vanish': if (e.stateT >= MV.vanish) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); } return;
    case 'appear': if (e.stateT < MV.appear) return; e.airborne = false; setAnim(e, 'idle'); return go(e, 'settle', null);
    case 'settle': if (e.stateT < m.wait) return; return go(e, e.after, null);
    case 'moved': return done(1);
    case 'small': { // attack 8
      const S = P.small.value, t = e.stateT;
      if (t === 0) { setAnim(e, 'aim'); counter(e, S.counter); }
      if (t === S.aim) { setAnim(e, 'throw'); smallBomb(); const hx = e.x, hy = e.y; obj(api, e, { t: 0, step(h) { h.draw = { key: 'bn4waterbomb', seq: 'throw', x: hx, y: hy, z: 0, flip: true }; return h.t < 12; } }); } // effect 0x23
      if (t === S.aim + S.throwAnim) setAnim(e, 'idle');
      if (t >= S.aim + S.throwAnim + S.idle) done(1);
      return;
    }
    case 'big': { // attack 9
      const B = P.big.value, t = e.stateT;
      if (t === 0) { setAnim(e, 'big'); counter(e, B.counter); }
      if (t === B.throwAt) { bigBomb(); snd(api, 0x90); } // 0x80F462C
      if (t === B.anim) setAnim(e, 'idle');
      if (t >= B.anim + B.idle) done(1);
      return;
    }
    case 'faucet': { // attack 0xA
      const F = P.faucets.value, t = e.stateT;
      if (t === 0) setAnim(e, 'faucet');
      if (t === F.at) placeFaucets();
      if (t === F.anim) setAnim(e, 'idle');
      if (t >= F.anim + F.idle) done(1);
      return;
    }
  }
  function decide() { // 0x80B82FC
    m.faucets = m.faucets.filter(f => f.hp > 0 && s.enemies.includes(f));
    if (m.b >= 5) { m.b = 0; return go(e, 'big', null); }
    if (m.a >= D.limit) {
      m.a = 0;
      if (m.faucets.length) return done(1);
      return warp(dazed(e) ? randomOwn() : pick(own(api, e, (x) => x === 5), api), 'faucet'); // 0x80F1D4C
    }
    if (rnd(api, 2) === 0) { // RNG bit 1 clear
      m.b++;
      let dest = null; if (dazed(e)) dest = randomOwn(); else for (let x = p.x + 2; x <= 5 && !dest; x++) if (api.side(x, p.y) === 'e' && (free(api, x, p.y) || api.at(x, p.y) === e)) dest = [x, p.y]; // 0x80F484C
      return warp(dest, 'small');
    }
    const wait = pv(D.wait, v) + (dazed(e) ? D.dazedWait : 0);
    if (rnd(api, 2)) m.a++;
    let dest;
    if (dazed(e)) dest = randomOwn();
    else { // 0x80F478A: a neighbour that isn't where he came from; else back; else stay
      const n = [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([dx, dy]) => [e.x + dx, e.y + dy]).filter(([x, y]) => !(x === m.prev[0] && y === m.prev[1]) && x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'e' && free(api, x, y));
      dest = pick(n, api) || (free(api, m.prev[0], m.prev[1]) && api.side(m.prev[0], m.prev[1]) === 'e' ? m.prev : null);
    }
    return warp(dest, 'moved', wait);
  }
  function head() { // t1 0x5C Param 1: shown while he idles
    if (m.head) return; m.head = true;
    obj(api, e, { step(h) { if (e.hp <= 0 || !s.enemies.includes(e)) return false; h.draw = e.anim === 'idle' && !e.hidden ? { key: 'aquamanhead', seq: 'spout', x: e.drawX ?? e.x, y: e.drawY ?? e.y, z: e.z || 0, flip: true, pal: e.palette } : null; return true; } });
  }
  function smallBomb() { // t3 0x23: 21 frames to 2 panels ahead; region 2 on landing
    const S = P.small.value, d = pv(S.damage, v), x0 = e.x - S.ahead / PANEL, y = e.y, tx = e.x - 2;
    let z = S.z, vz = 0;
    obj(api, e, { t: 0, step(h) {
      const k = h.t / S.flight; vz -= 0x0F5C / 65536; z = Math.max(0, z + vz);
      h.draw = { key: 'bn4waterbomb', seq: 'fly', x: x0 + (tx - x0) * k, y, z, flip: true };
      if (h.t < S.flight) return true;
      if (tx >= 0 && standable(s, tx, y)) { const cells = S.region.map(([dx, dy]) => [tx - dx, y + dy]).filter(([x]) => x >= 0); api.hitPlayerCells(cells, d, { element: 'aqua' }); splash(cells); snd(api, 0x9E); } // 0x80D1330
      return false;
    } });
  }
  function bigBomb() { // t3 0x24: 60 frames at MegaMan; hit + crack; 10 frames later the splash
    const B = P.big.value, d = pv(B.damage, v), lvl = pv(B.level, v), [tx, ty] = [p.x, p.y], x0 = e.x, y0 = e.y, T = B.flight, g = 0.1875, vz0 = g * T / 2 - B.z / T;
    obj(api, e, { t: 0, step(h) {
      if (h.t < T) { const k = h.t / T; h.draw = { key: 'bn4firebomb', seq: 'fly', x: x0 + (tx - x0) * k, y: y0 + (ty - y0) * k, z: Math.max(0, B.z + vz0 * h.t - g * h.t * h.t / 2), flip: true }; return true; }
      h.draw = null;
      if (h.t === T) { if (!standable(s, tx, ty)) return false; api.hitPlayerCells([[tx, ty]], d, { element: 'aqua' }); crackPanel(s, tx, ty); splash([[tx, ty]]); snd(api, 0x9F); } /* 0x80D13DC */
      if (h.t === T + B.second) { const cells = B.splash[lvl].map(([dx, dy]) => [tx - dx, ty + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2); if (cells.length) { api.hitPlayerCells(cells, d, { element: 'aqua' }); splash(cells); } snd(api, 0x9F); return false; /* 0x80D163A */ }
      return true;
    } });
  }
  function placeFaucets() { // 0x80F48C8
    const F = P.faucets.value;
    if (m.faucets.some(f => f.hp > 0 && s.enemies.includes(f))) return;
    if (rnd(api, 16) < F.single[Math.min(v, 3)]) { let x = null; for (let k = 5; k >= 0 && x === null; k--) if (api.side(k, 1) === 'p') x = k; if (x !== null && free(api, x, 1)) faucet(x, 1, F.one); return; }
    for (const [y, prm] of [[0, F.two[0]], [2, F.two[1]]]) { let x = null; for (let k = 0; k <= 5 && x === null; k++) if (api.side(k, y) === 'e') x = k; if (x !== null && free(api, x, y)) faucet(x, y, prm); }
  }
  function faucet(x, y, [wait, start, end]) { // t3 0x27: 3 sprays of 2 panels
    snd(api, 0xA0); // 0x80D1A86
    const F = P.faucets.value, d = pv(F.damage, v), cycle = wait + F.charge + F.spray + F.stop;
    m.faucets.push(body(api, e, { sprite: 'bn4faucet', anim: 'appear', hp: F.hp, noHp: true, x, y, drawX: x, drawY: y, t: 0, stepFn(h) {
      const t = h.t++ - start;
      if (t < 0) return true;
      const k = Math.floor(t / cycle), r = t % cycle;
      if (k >= F.loops) { if (t - F.loops * cycle >= end) { s.effects.push({ kind: 'puff', x, y, t: 0 }); return false; } h.anim = 'wait'; return true; }
      h.anim = r < wait ? 'wait' : r < wait + F.charge ? 'charge' : r < wait + F.charge + F.spray ? (r < wait + F.charge + F.second ? 'spray1' : 'spray2') : 'stop';
      const sp = r - wait - F.charge;
      if (sp >= 0 && sp < F.spray) {
        const cells = [[x - 1, y]]; if (sp >= F.second) cells.push([x - 2, y]);
        const live = cells.filter(([cx]) => cx >= 0);
        if (live.some(([cx, cy]) => p.x === cx && p.y === cy) && !(p.invuln > 0)) api.hitPlayerCells(live, d, { element: 'aqua' });
      }
      return true;
    } }));
  }
}

// ======================= WoodMan =======================
// t1 0x46, AI list 0x80C8F54: 7 stand, 8 jump (+ logs), 9 big jump + wood spikes, 0xA leaf shots.
function woodman(e, api) {
  const P = NAVI_AI.WoodMan, s = api.s, p = s.player, v = e.variant, m = e.mem, D = P.decision.value;
  m.a ??= 0; m.b ??= 0; m.step ??= 0; m.logs ??= [];
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const randomOwn = () => pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api);
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'jump': { // attack 8 / 9: crouch, arc, land
      const J = m.big ? P.bigJump.value : P.jump.value, t = e.stateT;
      if (t === 0) setAnim(e, 'crouch');
      if (t === J.crouch) { m.from = [e.x, e.y]; e.airborne = true; if (m.big) setAnim(e, 'air'); }
      if (t > J.crouch && t <= J.crouch + J.air) {
        const k = (t - J.crouch) / J.air, [fx, fy] = m.from, [tx, ty] = m.to;
        e.drawX = fx + (tx - fx) * k; e.drawY = fy + (ty - fy) * k;
        e.z = m.big ? Math.max(0, 27 * (t - J.crouch) - (t - J.crouch) ** 2 / 2) : Math.max(0, 8.5 * (t - J.crouch) - 0.25 * (t - J.crouch) ** 2);
      }
      if (t === J.crouch + J.air) {
        [e.x, e.y] = m.to; e.drawX = e.x; e.drawY = e.y; e.z = 0; e.airborne = false;
        s.effects.push({ kind: 'shake', t: 0, life: 15 }); snd(api, 0xA2); // 0x80F4D44 / 0x80F4EE2
        if (m.big) { setAnim(e, 'stomp'); return go(e, 'spikes', null); }
        setAnim(e, 'land');
        m.logs = m.logs.filter(l => l.hp > 0 && s.enemies.includes(l)); if (!m.logs.length && !m.spawning) logSpawner();
      }
      if (!m.big && t === J.crouch + J.air + P.jump.value.land) { setAnim(e, 'idle'); return go(e, 'settle', null); }
      return;
    }
    case 'settle': if (e.stateT < m.wait) return; if (m.after) { const a = m.after; m.after = null; return go(e, a, null); } return done(1);
    case 'spikes': { // attack 9 after landing
      const B = P.bigJump.value, t = e.stateT;
      if (t === 6) setAnim(e, 'slam');
      const per = B.prep + B.between, r = t - 6;
      if (r >= 0) {
        const k = Math.floor(r / per), q = r % per;
        if (k < m.rounds) { if (k === 0 && q === 0) counter(e, B.counter); if (q === B.prep) spikes(); }
        if (r >= per * (m.rounds - 1) + B.prep + B.after) { setAnim(e, 'idle'); done(1); }
      }
      return;
    }
    case 'leaves': { // attack 0xA
      const L = P.leaves.value, t = e.stateT;
      if (t === 0) { setAnim(e, 'shoot'); counter(e, L.counter); }
      if (t >= L.prep && (t - L.prep) % L.every === 0 && (t - L.prep) / L.every < L.shots) leaf();
      if (t === L.prep + L.every * (L.shots - 1) + 12) setAnim(e, 'idle');
      if (t >= L.prep + L.every * (L.shots - 1) + 30) done(1);
      return;
    }
    case 'stand': if (e.stateT >= 60) done(1); return; // attack 7
  }
  function jumpTo(dest, wait, after) { // attack 8
    if (e.immobile > 0) return go(e, 'stand', null);
    if (!dest) return done(1);
    m.big = false; m.to = dest; m.wait = wait; m.after = after; go(e, 'jump', null);
  }
  function decide() { // 0x80C8FA0
    if (m.step === 4) {
      m.step = 0;
      if (rnd(api, 16) < D.shoot) { // 0x80C90DC: into MegaMan's row
        const dest = dazed(e) ? randomOwn() : pick(own(api, e, (x, y) => y === p.y && !(x === e.x && y === e.y)), api) || [e.x, e.y];
        return jumpTo(dest, 20, 'leaves');
      }
    }
    if (m.a < D.limit) {
      m.a += dazed(e) ? rnd(api, 2) : 1; m.step = 4;
      return jumpTo(randomOwn(), pv(D.wait, v) + (dazed(e) ? D.dazedWait : 0));
    }
    m.a = 0; m.rounds = D.rounds[m.b]; m.b = (m.b + 1) % 3;
    if (e.immobile > 0) return go(e, 'stand', null);
    const dest = randomOwn(); if (!dest) return done(1);
    m.big = true; m.to = dest; go(e, 'jump', null);
  }
  function logSpawner() { // t3 0x94: a log on game row 2 or 3, maybe a second on the other
    const L = P.logs.value, first = 1 + rnd(api, 2), gap = L.gap[rnd(api, 3)], again = rnd(api, 16) < L.second;
    m.spawning = true; log(first);
    obj(api, e, { t: 0, step(h) { if (h.t < gap) return true; if (again) log(3 - first); m.spawning = false; return false; } });
  }
  function log(y) { // t3 0x95: rows y−1 and y; falls to 20 up, then rolls at MegaMan
    const L = P.logs.value, d = pv(L.damage, v), sp = pv(L.speed, v) / PANEL;
    let z = L.from, pause = 0, still = 0, lastCell = null;
    m.logs.push(body(api, e, { sprite: 'bn4log', anim: 'roll', hp: L.hp, noHp: true, x: 5, y, drawX: 6, drawY: y, fx: 6, z, t: 0, stepFn(h) {
      if (h.hp < h.lastHp) pause = L.pause; h.lastHp = h.hp;
      if (z > L.settle) { z -= 2; h.z = z; if (z <= L.settle) snd(api, 0x14B); return true; } // 0x80DFC56
      if (pause > 0) pause--;
      else { const nx = h.fx - sp, c = Math.round(nx - 0.5); if (c >= 0 && c <= 5 && (fieldObject(api, c, y) || fieldObject(api, c, y - 1))) still++; else { h.fx = nx; still = 0; } }
      if (still >= L.stuck) return false;
      const cx = Math.round(h.fx);
      if (h.fx < -0.5) { s.effects.push({ kind: 'puff', x: 0, y, t: 0 }); snd(api, 0x70); return false; } // 0x80DFBFE
      if (cx !== lastCell) { lastCell = cx; if (p.x === cx && (p.y === y || p.y === y - 1) && p.state !== 'vanish') api.hitPlayerCells([[cx, y], [cx, y - 1]], d); }
      h.drawX = h.fx; h.x = Math.max(0, Math.min(5, cx)); return true;
    } }));
    m.logs[m.logs.length - 1].lastHp = L.hp;
  }
  function spikes() { // t3 7 × 3 or 4 on MegaMan's area, his panel always among them
    const B = P.bigJump.value, d = pv(B.damage, v), n = B.spikes[rnd(api, 2)];
    const area = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && !(x === p.x && y === p.y)) area.push([x, y]);
    for (let i = area.length - 1; i > 0; i--) { const j = rnd(api, i + 1); [area[i], area[j]] = [area[j], area[i]]; }
    for (const [x, y] of [[p.x, p.y], ...area].slice(0, n)) obj(api, e, { t: 0, hit: false, step(h) {
      if (h.t < B.warn) { h.lit = (h.t >> 3) & 1 ? [[x, y]] : null; return true; }
      if (h.t === B.warn && (!standable(s, x, y) || api.at(x, y))) return false;
      h.lit = null; const k = h.t - B.warn; if (k === 0) snd(api, 0x13E); // 0x80CDFFC
      h.draw = { key: 'bn4woodspike', seq: k < B.up + B.stay ? 'up' : 'down', t: k < B.up + B.stay ? k : k - B.up - B.stay, x, y, z: 0, flip: true };
      if (!h.hit && k < B.up + B.stay && p.x === x && p.y === y && p.state !== 'vanish' && !(p.invuln > 0)) { h.hit = true; api.hitPlayerCells([[x, y]], d, { element: 'wood' }); }
      return k < B.up + B.stay + B.down;
    } });
  }
  function leaf() { // t3 0xB records 16–18
    snd(api, 0x8F); // 0x80F50BC
    const L = P.leaves.value, d = pv(L.damage, v), sp = pv(L.speed, v) / PANEL, y = e.y;
    let fx = e.x - L.ahead / PANEL;
    obj(api, e, { step(h) {
      fx -= sp; const c = Math.round(fx);
      if (fx < -0.5) return false;
      if (c === p.x && y === p.y && p.state !== 'vanish' && !(p.invuln > 0)) { api.hitPlayerCells([[c, y]], d, { element: 'wood' }); return false; }
      h.draw = { key: 'bn4leaf', seq: 'fly', x: fx, y, z: L.z, flip: true };
      return true;
    } });
  }
}

// ======================= TopMan =======================
// t1 9, AI list 0x80B694C: teleport moves, 9 spin dash, 0xA tops, 0xB spin jump.
function topman(e, api) {
  const P = NAVI_AI.TopMan, s = api.s, p = s.player, v = e.variant, m = e.mem, D = P.decision.value;
  m.a ??= 0; m.b ??= 0; m.tops ??= [];
  const contact = () => BN4.navis.TopMan.variants[Math.min(v, 3)].damage;
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const fx = (seq, x, y, z) => obj(api, e, { t: 0, step(h) { h.draw = { key: 'bn4warp', seq, x, y, z }; return h.t < 8; } });
  const tele = (dest, after, wait = 0) => { // 0x80B6D68: effect 0x14 at the target, 3, effect 0x13, move, 3
    if (!dest) return after === 'moved' ? done(wait) : go(e, after, null);
    m.dest = dest; m.after = after; m.wait = wait; fx('e14', dest[0], dest[1], 16); go(e, 'tele', null);
  };
  m.tops = m.tops.filter(t => t.hp > 0 && s.enemies.includes(t));
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'tele':
      if (e.stateT === 3) { fx('e13', e.x, e.y, 16); [e.x, e.y] = m.dest; e.drawX = e.x; e.drawY = e.y; e.z = 0; e.hidden = false; }
      if (e.stateT >= 6) return go(e, 'settle', null);
      return;
    case 'settle': if (e.stateT < m.wait) return; return go(e, m.after, null);
    case 'moved': return done(1);
    case 'windup': { // shared by 9 and 0xB: animation 4 six times, then animation 5
      const D9 = m.jump ? P.jump.value : P.dash.value, t = e.stateT, w = 11;
      if (t === 0) { setAnim(e, 'windup'); counter(e, D9.counter); }
      if (t > 0 && t < D9.windups * w && t % w === 0) setAnim(e, 'windup');
      if (t === D9.windups * w) { setAnim(e, 'launch'); snd(api, 0xAC); } // 0x80B6F28 / 0x80B7240: animation 5
      if (t === D9.windups * w + 19) { setAnim(e, 'spin'); return go(e, m.jump ? 'leap' : 'dash', null); }
      return;
    }
    case 'dash': { // 9: straight there and back, or a zigzag out past his edge
      const A = P.dash.value, t = e.stateT;
      if (t === 0) { snd(api, 0xB5); /* 0x80B6F74 */ m.home = [e.x, e.y]; m.fx = e.x; m.fy = e.y; m.rx = e.x; m.ry = e.y; m.lastCell = null; m.zig = rnd(api, 16) < pv(A.straight, v) ? null : zigVel(pv(A.frames, v), rnd(api, 2) ? 1 : -1); m.c7 = m.zig ? m.zig.n : 0; m.vx = m.zig ? m.zig.vx : -pv(A.speed, v) / PANEL; m.vy = m.zig ? m.zig.vy : 0; m.back = false; }
      if (m.stopT !== undefined) { if (++m.stopT >= A.stop) { m.stopT = undefined; done(1); } return; }
      stepSpin(m, m.zig);
      e.drawX = m.fx; e.drawY = m.fy; e.x = Math.max(0, Math.min(5, m.rx)); e.y = m.ry;
      touch(m, contact());
      if (!m.zig && m.vx > 0 && m.fx >= m.home[0]) { m.fx = m.home[0]; e.drawX = e.x = m.home[0]; setAnim(e, 'stop'); m.stopT = 0; return; }
      if (m.fx > 6.5) { e.hidden = true; const [hx, hy] = m.home; return tele(free(api, hx, hy) || (hx === e.x && hy === e.y) ? [hx, hy] : (pick(own(api, e), api) || [hx, hy]), 'moved', A.back); }
      return;
    }
    case 'leap': { // 0xB
      const J = P.jump.value, t = e.stateT;
      if (t === 0) { m.vz = J.rise; m.home = [e.x, e.y]; e.airborne = true; snd(api, 0xB6); } // 0x80B7292
      if (m.vz > 0 && !m.up) { e.z = (e.z || 0) + m.vz; m.vz -= J.riseDecel; return; }
      if (!m.up) { m.up = t; e.hidden = true; }
      const k = t - m.up;
      if (k === J.aimAt) { const [tx, ty] = dazed(e) ? (pick(own(api, e).concat(), api) || [p.x, p.y]) : [p.x, p.y]; m.target = [tx, ty]; }
      if (k > J.aimAt && k < J.hang && m.target) obj(api, e, { lit: [m.target], step(h) { h.n = (h.n || 0) + 1; return h.n < 2 && ((k >> 2) & 1); } });
      if (k === J.hang) { [e.x, e.y] = m.target; e.drawX = e.x; e.drawY = e.y; e.hidden = false; m.vz = 0; }
      if (k >= J.hang && e.z > 0) { m.vz += J.fall; e.z = Math.max(0, e.z - m.vz); if (e.z === 0) { e.airborne = false; m.landT = 0; if (standable(s, e.x, e.y)) { snd(api, 0xA2); s.effects.push({ kind: 'shake', t: 0, life: J.shake }, { kind: 'blast', x: e.x, y: e.y, t: 0 }); } } return; }
      if (m.landT !== undefined) {
        if (m.landT === 0 || (p.x === e.x && p.y === e.y && !(p.invuln > 0))) if (p.x === e.x && p.y === e.y && p.state !== 'vanish' && standable(s, e.x, e.y)) api.hitPlayerCells([[e.x, e.y]], pv(J.damage, v));
        if (++m.landT >= J.stay) { m.landT = undefined; m.up = 0; setAnim(e, 'idle'); const [hx, hy] = m.home; return tele(free(api, hx, hy) ? [hx, hy] : pick(own(api, e), api), 'moved', J.back); }
      }
      return;
    }
    case 'summon': { // 0xA after its teleport
      const T = P.tops.value, t = e.stateT;
      if (t === T.wait) { placeTops(); setAnim(e, 'summon'); counter(e, T.counter); snd(api, 0xA0); } // tops (t3) 0x80D03C0
      if (t === T.wait + T.anim) setAnim(e, 'idle');
      if (t >= T.wait + T.anim + T.after + T.stand) done(1);
      return;
    }
  }
  function decide() { // 0x80B69BC
    if (m.b < D.limit) {
      if (rnd(api, 16) < D.dash) { m.b++; m.jump = false; return tele(rowPanel(), 'windup'); }
      if (e.immobile > 0) { m.b++; return done(pick(D.waits, api)[Math.min(v, 3)]); }
      if (!dazed(e) || rnd(api, 4)) m.b++;
      const others = own(api, e, (x, y) => y !== e.y), same = own(api, e, (x, y) => y === e.y && x !== e.x);
      return tele(dazed(e) ? pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api) : pick(others.length ? others : same, api), 'moved', pick(D.waits, api)[Math.min(v, 3)]);
    }
    if (m.a === 0 && m.tops.length <= 1) { m.a = 1; return tele(pick(own(api, e, (x) => x === 5), api) || [e.x, e.y], 'summon'); }
    m.a = 0; m.b = 0;
    m.jump = e.hp > e.maxHp / 2;
    return tele(rowPanel(), 'windup');
  }
  function rowPanel() { // 0x80B6AD0
    if (dazed(e)) return pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api);
    const rows = p.y === 1 ? (rnd(api, 2) ? [1, 0, 2] : [1, 2, 0]) : [p.y, 1];
    for (const y of rows) { const l = own(api, e, (x, yy) => yy === y && !(x === e.x && yy === e.y)); if (l.length) return pick(l, api); }
    return [e.x, e.y];
  }
  function zigVel(n, dir) { return { vx: -(40 / n + 0.75) / PANEL, vy: dir * (24 / n + 0.5) / ROW_H, n }; } // 0x80B6BA4: +5 = +7 = n, +6 = n / 2
  function stepSpin(o, zig) { // 0x80B6C90 then 0x80B6C2C
    o.fx += o.vx;
    if (zig) {
      const oldY = o.fy; o.fy += o.vy;
      if (oldY !== o.ry && ((oldY - o.ry) * (o.fy - o.ry) <= 0)) { o.fx = o.rx; o.fy = o.ry; o.c7 = zig.n; } // crossing his panel's row centre: snap to that panel (setCoordinatesFromPanels), +7 = n
      else if (--o.c7 === Math.floor(zig.n / 2)) { o.rx = Math.round(o.fx); o.ry = Math.round(o.fy); } // the panel he counts as on moves n / 2 frames later
      if ((o.vy > 0 && o.fy >= 2) || (o.vy < 0 && o.fy <= 0)) o.vy = -o.vy; // y 52 / 4: the outer rows' centres
    } else { o.rx = Math.round(o.fx); o.ry = Math.round(o.fy); }
    if (o.vx < 0 && o.fx <= 0) { o.vx = -o.vx; o.fx = o.rx; o.fy = o.ry; } // x −100: the far column; snapped to his panel
  }
  function touch(o, d) { const cx = Math.max(0, Math.min(5, o.rx)), cy = o.ry, cell = cx + ',' + cy; if (cell !== o.lastCell) { o.lastCell = cell; if (p.x === cx && p.y === cy && p.state !== 'vanish') api.hitPlayerCells([[cx, cy]], d); } }
  function placeTops() { // 0x80B70FE: shuffled free panels of his front two columns, one a row
    const T = P.tops.value, n = pv(T.count, v), spots = []; for (const x of [3, 4]) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'e' && free(api, x, y)) spots.push([x, y]);
    for (let i = spots.length - 1; i > 0; i--) { const j = rnd(api, i + 1); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    const rows = new Set();
    for (const [x, y] of spots) { if (rows.size >= n) break; if (rows.has(y)) continue; rows.add(y); top(x, y); }
  }
  function top(x, y) { // t3 0x1B: 60 frames, then a zigzag out past his edge
    const T = P.tops.value, n = pv(P.dash.value.frames, v) + pv(T.extra, v), z = zigVel(n, rnd(api, 2) ? 1 : -1);
    const o = { fx: x, fy: y, vx: z.vx, vy: z.vy, rx: x, ry: y, c7: z.n, lastCell: null };
    m.tops.push(body(api, e, { sprite: 'topman', anim: 'top', hp: T.hp, noHp: true, x, y, drawX: x, drawY: y, t: 0, palette: e.palette, stepFn(h) {
      if (h.t++ < T.still) return true;
      stepSpin(o, z); touch(o, contact());
      if (o.fx > 6.5) return false;
      h.drawX = o.fx; h.drawY = o.fy; h.x = Math.max(0, Math.min(5, o.rx)); h.y = o.ry; return true;
    } }));
  }
}

// ======================= BurnerMan =======================
// t1 0x22, AI list 0x80BDABC: teleport moves, 9 flamethrower, 0xA flame dash; two burners (t3 0x39) work the top and bottom rows.
function burnerman(e, api) {
  const P = NAVI_AI.BurnerMan, s = api.s, p = s.player, v = e.variant, m = e.mem, D = P.decision.value, vi = Math.min(v, 3);
  m.a ??= 0; m.b ??= 0;
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const fx = (seq, x, y, z) => obj(api, e, { t: 0, step(h) { h.draw = { key: 'bn4warp', seq, x, y, z }; return h.t < 8; } });
  const tele = (dest, after, wait = 0) => { // animation 3, effect 0x14 at the target, effect 0x13 where he was
    if (!dest) return after === 'moved' ? done(wait) : go(e, after, null);
    m.dest = dest; m.after = after; m.wait = wait; fx('e14', dest[0], dest[1], 16); go(e, 'tele', 'warp');
  };
  burners();
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'tele':
      if (e.stateT === 3) { fx('e13', e.x, e.y, 16); [e.x, e.y] = m.dest; e.drawX = e.x; e.drawY = e.y; e.hidden = false; }
      if (e.stateT >= 6) { setAnim(e, 'idle'); return go(e, 'settle', null); }
      return;
    case 'settle': if (e.stateT < m.wait) return; return go(e, m.after, null);
    case 'moved': return done(1);
    case 'flame': { // attack 9
      const F = P.flame.value, t = e.stateT;
      if (t === 0) setAnim(e, 'flameWind');
      if (t === F.wind) { counter(e, F.counter); setAnim(e, 'flame'); thrower(); snd(api, 0x14C); } // 0x80BDF72
      if (t === F.wind + F.life) setAnim(e, 'idle');
      if (t >= F.wind + F.life + F.after) { m.fire = null; done(1); }
      return;
    }
    case 'dash': { // attack 0xA
      const A = P.dash.value, t = e.stateT;
      if (t === 0) { setAnim(e, 'dashWind'); m.home = [e.x, e.y]; m.wrapped = !A.wrap[vi]; }
      if (t < A.wind) return;
      if (t === A.wind) { setAnim(e, 'dash'); counter(e, A.counter); m.fx = e.x; m.cell = null; snd(api, 0x14D); } // 0x80BE02C
      m.fx -= A.speed / PANEL; e.drawX = m.fx; e.x = Math.max(0, Math.min(5, Math.round(m.fx)));
      const c = Math.round(m.fx), cell = c + ',' + e.y;
      if (cell !== m.cell) { m.cell = cell; if (c >= 0 && c <= 5 && p.x === c && p.y === e.y && p.state !== 'vanish') api.hitPlayerCells([[c, e.y]], pv(A.damage, v), { element: 'fire' }); }
      if (m.fx < -1) {
        if (!m.wrapped) { m.wrapped = true; m.fx += 6; e.y = p.y; e.drawY = e.y; m.cell = null; return; } // 240 px back, into MegaMan's row
        e.hidden = true; const [hx, hy] = m.home; setAnim(e, 'idle');
        return tele(free(api, hx, hy) ? [hx, hy] : (pick(own(api, e), api) || [hx, hy]), 'moved', A.after);
      }
      return;
    }
  }
  function decide() { // 0x80BDB58
    if (m.a >= P.decision.value.attack9Every) { m.a = 0; return tele(rowPanel(true), 'dash'); }
    if (m.b < D.limit) {
      if (e.immobile > 0) { m.b++; return done(D.waits[vi]); }
      if (!dazed(e) || rnd(api, 4) < D.dazedKeep) m.b++;
      return tele(pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api), 'moved', D.waits[vi]);
    }
    m.b = 0; m.a++;
    return tele(rowPanel(false), 'flame');
  }
  function rowPanel(back) { // 0x80BDCCC (front) / 0x80BDD2C (back): a free panel of his side in MegaMan's row
    const l = own(api, e, (x, y) => y === p.y).sort((a, b) => back ? b[0] - a[0] : a[0] - b[0]);
    if (dazed(e)) return pick(own(api, e), api);
    return l[0] || null;
  }
  function thrower() { // t3 0x37 + three t3 0x7C, one a panel
    const F = P.flame.value, d = pv(F.damage, v), x0 = e.x - 1, y = e.y, used = [false, false, false];
    m.fire = { live: true };
    const me = m.fire;
    obj(api, e, { t: 0, step(h) {
      if (h.t >= F.life || m.fire !== me || e.hp <= 0) return false; // ends with him (0x80D3F6A)
      const cells = [0, 1, 2].map(i => [x0 - i, y]).filter(([x]) => x >= 0);
      h.lit = cells;
      cells.forEach(([x], i) => { if (!used[i] && p.x === x && p.y === y && p.state !== 'vanish' && !(p.invuln > 0)) { used[i] = true; api.hitPlayerCells([[x, y]], d, { element: 'fire' }); } });
      h.draw = { key: 'burnerman', seq: 'fire', t: h.t, x: x0 + F.back / PANEL, y, z: 0, flip: true, pal: e.palette };
      return true;
    } });
  }
  // ---- the burners
  function burners() {
    const B = P.burners.value;
    m.burners ??= [null, null]; m.gone ??= [0, 0];
    if (m.mutex !== undefined && m.mutex !== null && !(m.burners[m.mutex] && m.burners[m.mutex].hp > 0 && s.enemies.includes(m.burners[m.mutex]))) m.mutex = null;
    for (const k of [0, 1]) {
      const b = m.burners[k];
      if (b && b.hp > 0 && s.enemies.includes(b)) continue;
      if (b) { m.burners[k] = null; m.gone[k] = 0; s.effects.push({ kind: 'blast', x: b.x, y: b.y, t: 0 }); }
      if (m.started && ++m.gone[k] < B.respawn) continue;
      m.burners[k] = burner(k, m.started);
    }
    m.started = true;
  }
  function burner(k, again) {
    const B = P.burners.value, row = B.rows[k], down = k === 0 ? 1 : -1, d = pv(B.damage, v), base = k ? 'b1' : 'b0';
    const cells = x => [[x, row + down], [x, row + 2 * down]]; // 0x80D468A + regions 0x19 / 0x18
    const o = again ? { st: 'blink', t: 0, fx: 4, fy: row } : { st: 'fly', t: 0, fx: B.flyIn.from / PANEL + 2.5, fy: B.rows[1 - k] };
    const anim = a => { if (h.anim !== a) { h.anim = a; h.animT = 0; } };
    const passable = x => x >= 0 && x <= 5 && !fieldObject(api, x, row) && !(api.at(x, row) && api.at(x, row) !== h && api.at(x, row).kind !== 'player');
    const h = body(api, e, { sprite: 'burnerman', anim: base, hp: B.hp, noHp: true, x: Math.round(o.fx) > 5 ? 5 : Math.round(o.fx), y: row, drawX: o.fx, drawY: o.fy, palette: e.palette, hidden: false, stepFn(g) {
      o.t++;
      const stop = dazed(e); // bit 4: his object flags 0xA000 = Blind | Confused (0x80BDD8C)
      switch (o.st) {
        case 'fly': { // 0x80D42D4
          o.fx -= B.flyIn.vx / PANEL; o.fy += (row > o.fy ? 1 : -1) * B.flyIn.vy / ROW_H;
          if ((row - o.fy) * (row > B.rows[1 - k] ? 1 : -1) <= 0) o.fy = row;
          if (o.fx <= 4) { o.fx = 4; o.fy = row; o.st = 'wait'; o.t = 0; o.wait = B.firstWait[k]; }
          break;
        }
        case 'blink': { const c = B.blink - o.t; g.hidden = !(c & (c >= 30 ? 2 : 1)); if (c <= 0) { g.hidden = false; o.st = 'wait'; o.t = 0; o.wait = 10; } break; } // 0x80D4522
        case 'wait':
          if (o.t < o.wait) break;
          if (stop || (m.mutex !== null && m.mutex !== undefined)) { o.t = o.wait - 1; break; }
          m.mutex = k; o.dir = p.x < Math.round(o.fx) ? -1 : 1; o.sp = B.rushStart; o.st = 'rush'; o.t = 0; break;
        case 'rush': { // 0x80D436C
          const old = o.fx; o.fx += o.dir * o.sp / PANEL;
          const c = o.dir < 0 ? Math.ceil(old) - 1 : Math.floor(old) + 1;
          if (o.dir < 0 ? o.fx <= c : o.fx >= c) {
            if (stop) { o.fx = c; m.mutex = null; o.st = 'wait'; o.t = 0; o.wait = B.blocked; break; }
            const at = o.dir < 0 ? c <= p.x : c >= p.x, hit = cells(c).some(([x, y]) => p.x === x && p.y === y);
            if (at || hit || !passable(c + o.dir)) { o.fx = c; o.st = 'wind'; o.t = 0; anim(base + 'wind'); break; }
          }
          o.sp += B.rushAccel; break;
        }
        case 'wind': if (o.t >= B.wind[vi]) { o.st = 'fire'; o.t = 0; o.used = [false, false]; anim(base + 'fire'); } break;
        case 'fire': { // 0x80D44B0
          const x = Math.round(o.fx), c = cells(x).filter(([, y]) => y >= 0 && y <= 2);
          g.lit = c;
          c.forEach(([cx, cy], i) => { if (!o.used[i] && p.x === cx && p.y === cy && p.state !== 'vanish' && !(p.invuln > 0)) { o.used[i] = true; api.hitPlayerCells([[cx, cy]], d, { element: 'fire' }); } });
          if (o.t >= B.fire[vi]) { g.lit = null; anim(base); o.st = 'cool'; o.t = 0; }
          break;
        }
        case 'cool': if (o.t >= 1) { if (m.mutex === k) m.mutex = null; o.st = 'back'; o.t = 0; o.sp = B.backStart; o.dir = Math.round(o.fx) < 5 ? 1 : -1; } break;
        case 'back': { // 0x80D4580
          if (Math.round(o.fx) === 5 && o.fx === 5) { o.st = 'wait'; o.t = 0; o.wait = B.rest; break; }
          const old = o.fx; o.fx += o.dir * o.sp / PANEL;
          const c = o.dir < 0 ? Math.ceil(old) - 1 : Math.floor(old) + 1;
          if (o.dir < 0 ? o.fx <= c : o.fx >= c) {
            if (c === 5) { o.fx = 5; o.st = 'wait'; o.t = 0; o.wait = B.rest; break; }
            if (!passable(c + o.dir)) { o.fx = c; o.t = 0; break; } // waits there till it clears (0x80D4604)
          }
          if (o.sp < B.backMax) o.sp = Math.min(B.backMax, o.sp + B.backAccel);
          break;
        }
      }
      if (o.st !== 'fire') g.lit = null;
      { const cx = Math.max(0, Math.min(5, Math.round(o.fx))), key = cx + ',' + Math.round(o.fy) + '|' + p.x + ',' + p.y; // its body hit (collision 0x3B like a top's 0xC, damage +0x2C)
        if (key !== o.touch) { o.touch = key; if (!g.hidden && o.st !== 'fly' && p.x === cx && p.y === Math.round(o.fy) && p.state !== 'vanish' && !(p.invuln > 0)) api.hitPlayerCells([[cx, p.y]], d, { element: 'fire' }); } }
      g.drawX = o.fx; g.drawY = o.fy; g.x = Math.max(0, Math.min(5, Math.round(o.fx))); g.y = Math.round(o.fy);
      return true;
    } });
    return h;
  }
}

// ======================= ColdMan =======================
// t1 0x4A, AI list 0x80C9B90: 8 move, 9 jump, 0xA penguins, 0xB IceCube (time stop), 0xC cube kick.
function coldman(e, api) {
  const P = NAVI_AI.ColdMan, s = api.s, p = s.player, v = e.variant, m = e.mem, D = P.decision.value, vi = Math.min(v, 3);
  m.a ??= 0; m.b ??= D.startB; m.sub ??= 0; m.n ??= 0; m.pat ??= 0; m.cubes ??= [];
  m.cubes = m.cubes.filter(c => c.hp > 0 && s.enemies.includes(c));
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const tele = (dest, after, wait) => { m.dest = dest; m.after = after; m.wait = wait; e.airborne = true; go(e, 'vanish', 'warp'); }; // 0x80C9F28: animation 3, 3 frames, the move, animation 4, 3 frames
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'vanish': if (e.stateT >= 3) { [e.x, e.y] = m.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); } return;
    case 'appear': if (e.stateT < 3) return; e.airborne = false; setAnim(e, 'idle'); if (m.after === 'moved') return done(m.wait); return go(e, m.after, null);
    case 'jump': { // 9 (0x80C9FE0)
      const J = P.jump.value, t = e.stateT;
      if (t === 0) { m.home = [e.x, e.y]; m.target = target(); setAnim(e, 'jump'); counter(e, J.counter); }
      if (t === J.lift) { m.from = [e.x, e.y]; m.vz = J.rise; e.z = 0; e.airborne = true; }
      if (t > J.lift && t <= J.lift + J.air) {
        const k = (t - J.lift) / J.air; e.drawX = m.from[0] + (m.target[0] - m.from[0]) * k; e.drawY = m.from[1] + (m.target[1] - m.from[1]) * k;
        e.z += m.vz; m.vz -= J.gravity;
        if (t === J.lift + J.air) { snd(api, 0xA2); /* 0x80CA138 */ [e.x, e.y] = m.target; e.drawX = e.x; e.drawY = e.y; e.z = 0; e.airborne = false;
          if (!standable(s, e.x, e.y)) { m.fell = true; m.landT = 0; e.hidden = true; obj(api, e, { t: 0, step(h) { h.draw = { key: 'bn4warp', seq: 'e13', x: e.x, y: e.y, z: 16 }; return h.t < 8; } }); return; }
          crackPanel(s, e.x, e.y); s.effects.push({ kind: 'shake', t: 0, life: J.shake }); setAnim(e, 'land'); m.landT = 0; }
        return;
      }
      if (m.fell) { if (++m.landT >= 3) { m.fell = false; m.landT = undefined; e.hidden = false; return homeAgain(J.after); } return; }
      if (m.landT !== undefined) {
        const k = m.landT++;
        if (k < J.stay && p.x === e.x && p.y === e.y && p.state !== 'vanish' && !(p.invuln > 0)) api.hitPlayerCells([[e.x, e.y]], contact());
        if (k === J.stay) setAnim(e, 'rise');
        if (k === J.stay + J.rise2) { m.landT = undefined; homeAgain(J.after); }
      }
      return;
    }
    case 'penguins': { // 0xA (0x80CA21A)
      const G = P.penguins.value, t = e.stateT;
      if (t === 0) setAnim(e, 'breathStart');
      if (t === G.start) setAnim(e, 'breath');
      if (t === G.start + G.spawnAt) { counter(e, G.counter); snd(api, 0xB1); for (const y of [0, 1, 2]) if (!fieldObject(api, e.x - 1, y)) penguin(e.x - 1, y); } // 0x80CA2A4
      if (t === G.start + G.blow) setAnim(e, 'breathEnd');
      if (t === G.start + G.blow + G.end) { setAnim(e, 'idle'); done(G.after); }
      return;
    }
    case 'kick': { // 0xC (0x80CA360) after the teleport behind the cube
      const K = P.kick.value, t = e.stateT;
      if (t === 0) setAnim(e, 'kickWind');
      if (t === K.wind) { setAnim(e, 'kick'); counter(e, K.counter); snd(api, 0x150); /* 0x80CA438 */ const c = api.at(e.x - 1, e.y); if (c && m.cubes.includes(c)) c.push = -1; }
      if (t === K.wind + K.anim) setAnim(e, 'kickEnd');
      if (t === K.wind + K.anim + K.end) { const [hx, hy] = m.home; tele(free(api, hx, hy) ? [hx, hy] : [e.x, e.y], 'moved', K.after); }
      return;
    }
  }
  function contact() { return BN4.navis.ColdMan.variants[vi].damage; }
  function homeAgain(wait) { const [hx, hy] = m.home; setAnim(e, 'idle'); tele(free(api, hx, hy) || (hx === e.x && hy === e.y) ? [hx, hy] : [e.x, e.y], 'moved', wait); }
  function target() { // 0x80C9DAC: MegaMan's panel; Blind / Confused a random standable panel but his own
    if (!dazed(e)) return [p.x, p.y];
    const l = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (standable(s, x, y) && !fieldObject(api, x, y) && !(x === e.x && y === e.y)) l.push([x, y]);
    return pick(l, api) || [e.x, e.y];
  }
  function move(wait) { // 0x80C9D20: A + 1 (Blind / Confused: A = 0); immobilised: stays
    const a = dazed(e) ? 0 : m.a + 1;
    const dest = e.immobile > 0 ? null : pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api);
    m.a = a;
    return tele(dest || [e.x, e.y], 'moved', wait);
  }
  function moveWait() { return m.sub === 8 && m.n === 0 ? D.lastWait : D.waits[vi]; } // 0x80C9F8A
  function decide() { // 0x80C9C34 (+0x79 sub-step, +0x80 A, +0x81 B, +0x82 count)
    if (m.sub === 0) {
      if (m.a >= 3 && m.b >= 1) {
        if (e.immobile > 0) return done(1);
        if (e.x === 5) { m.a = 0; m.b = 0; return go(e, 'icecube', null); }
        return move(moveWait());
      }
      const k = kickSpot();
      if (k) { m.home = [e.x, e.y]; return tele(k, 'kick', 0); }
      if (m.a >= 3) { m.sub = 4; return toBack(); }
      return move(moveWait());
    }
    if (m.sub === 8) {
      if (m.n > 0) { m.n--; return move(moveWait()); }
      if (e.immobile > 0) return move(moveWait());
      m.a = 0; m.sub = 0; return go(e, 'jump', null);
    }
  }
  function toBack() { // 0x80C9D5A then 0x80C9CAC: to game (6, 2); there → 0xA
    const there = !dazed(e) && !(e.immobile > 0) && (free(api, 5, 1) || (e.x === 5 && e.y === 1));
    m.a = 0; m.b++; m.n = 3; m.sub = 8;
    if (!there) return done(1);
    return tele([5, 1], 'penguins', 0);
  }
  function kickSpot() { // 0x80C9E70: one of his cubes in MegaMan's row, ahead of him, with the panel behind it free and none in front
    for (const c of m.cubes) {
      if (c.y !== p.y || c.x <= p.x || c.push) continue;
      const bx = c.x + 1; if (bx > 5 || !standable(s, bx, c.y) || api.at(bx, c.y)) continue;
      if (fieldObject(api, c.x - 1, c.y)) continue;
      return [bx, c.y];
    }
    return null;
  }
  function penguin(x, y) { // t3 0x9D (0x80E0B18 → 0x80E085C)
    const G = P.penguins.value, sp = pv(G.speed, v) / PANEL, n = pv(G.step, v), d = pv(G.damage, v);
    const o = { fx: x, fy: y, mode: 'appear', k: 0, life: G.life, touch: null };
    body(api, e, { sprite: 'coldman', anim: 'penguin', hp: pv(G.hp, v), noHp: true, x, y, drawX: x, drawY: y, palette: 0, stepFn(h) {
      if (--o.life <= 0) return false;
      if (o.mode === 'appear') { if (h.animT >= G.appear) { o.mode = 'h0'; h.anim = 'slide'; h.animT = 0; } }
      else if (o.mode === 'h0') { // panel ahead: a support object → go up or down (0x80E09E0)
        const ax = Math.round(o.fx) - 1;
        if (fieldObject(api, ax, Math.round(o.fy))) {
          const opts = [-1, 1].map(dy => [Math.round(o.fx), Math.round(o.fy) + dy]).filter(([cx, cy]) => cy >= 0 && cy <= 2 && standable(s, cx, cy) && !fieldObject(api, cx, cy));
          const to = pick(opts, api); if (to) { o.mode = 'v'; o.dy = to[1] - Math.round(o.fy); o.k = n; }
        } else { o.mode = 'h'; o.k = n; }
      }
      if (o.mode === 'h') { const nx = o.fx - sp, cx = Math.round(nx), cy = Math.round(o.fy); if (!(cx !== Math.round(o.fx) && fieldObject(api, cx, cy))) o.fx = nx; if (--o.k <= 0) { o.fx = Math.round(o.fx); o.mode = 'h0'; } }
      else if (o.mode === 'v') { o.fy += o.dy * pv(G.vy, v) / ROW_H; if (--o.k <= 0) { o.fy = Math.round(o.fy); o.mode = 'h0'; } }
      if (o.fx < -0.5) return false;
      h.drawX = o.fx; h.drawY = o.fy; h.x = Math.max(0, Math.min(5, Math.round(o.fx))); h.y = Math.round(o.fy);
      const key = h.x + ',' + h.y + '|' + p.x + ',' + p.y;
      if (o.mode !== 'appear' && key !== o.touch) { o.touch = key; if (p.x === h.x && p.y === h.y && p.state !== 'vanish' && !(p.invuln > 0)) { api.hitPlayerCells([[h.x, h.y]], d, { element: 'aqua' }); return false; } } // breaks on touching him (0xA800000)
      return true;
    } });
  }
  function cube(x, y) { // t3 0x59 kind 3 (0x80D8B9E → 0x80D89D8): an ice cube, 100 HP, aqua
    const C = P.icecube.value, d = pv(C.damage, v);
    const c = body(api, e, { sprite: 'bn4cube', anim: 'appear', family: 'Cube', hp: C.hp, noHp: true, x, y, drawX: x, drawY: y, life: C.life, stepFn(h) {
      if (h.anim === 'appear' && h.animT >= 10) { h.anim = 'ice'; h.animT = 0; }
      if (--h.life <= 0) return false;
      if (h.push && !h.slide) { h.slide = { left: C.slide.panels, fx: h.x, hit: false, k: 0 }; }
      if (h.slide && h.slide.left > 0) { // 0x80114D2: 10 px a frame, up to 6 panels; stops before a hole, a support object or the edge
        const S = h.slide, nx = h.x + h.push;
        if (S.k === 0 && !(nx >= 0 && nx <= 5 && standable(s, nx, h.y) && !fieldObject(api, nx, h.y))) { S.left = 0; S.rest = C.slide.rest; }
        else {
          S.fx += h.push * C.slide.speed / PANEL; S.k++;
          if (S.k >= PANEL / C.slide.speed) { S.k = 0; h.x = nx; S.fx = nx; S.left--; if (!S.left) S.rest = C.slide.rest; }
          h.drawX = S.fx;
          const cx = Math.round(S.fx);
          if (!S.hit && p.x === cx && p.y === h.y && p.state !== 'vanish' && !(p.invuln > 0)) { S.hit = true; api.hitPlayerCells([[cx, h.y]], d, { element: 'aqua' }); }
        }
      } else if (h.slide && --h.slide.rest <= 0) { h.slide = null; h.push = 0; h.drawX = h.x; }
      return true;
    } });
    m.cubes.push(c);
  }
  function icecube() { // 0xB (0x80CA2FE → t4 0x71 0x80E9EAC): time stop, fade, name "IceCube", his old cubes go, up to three new ones
    const C = P.icecube.value, list = C.patterns[m.pat].filter(([x, y]) => standable(s, x, y) && !api.at(x, y) && !(p.x === x && p.y === y));
    if (!list.length) return done(1);
    m.pat = (m.pat + 1) & 3;
    const len = C.fade + C.name + C.hold + C.fadeOut;
    s.effects.push({ kind: 'dim', t: 0, life: len });
    s.efreeze = { t: 0, len, name: 'IceCube', nameAt: C.fade, tick: t => {
      if (t === C.fade + C.name) { for (const c of m.cubes) c.hp = 0; m.cubes = []; for (const [x, y] of list) cube(x, y); }
    } };
    done(1);
  }
  if (e.state === 'icecube') return icecube();
}

// ======================= SparkMan =======================
// t1 0xB, AI list 0x80B77C4: 7 vanish (decision), 8 appear, 9 spark ball, 0xA spark column, 0xB copy with a sword.
function sparkman(e, api) {
  const P = NAVI_AI.SparkMan, s = api.s, p = s.player, v = e.variant, m = e.mem, D = P.decision.value, vi = Math.min(v, 3);
  m.b ??= 0;
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const blind = () => e.blind > 0; // 0x80B79D8 tests his flags with 0x80B7A18 — the table's address, not 0xA000: Blind (0x2000) is in it, Confused (0x8000) isn't
  const fxAt = (seq, x, y, z) => obj(api, e, { t: 0, step(h) { h.draw = { key: 'bn4warp', seq, x, y, z }; return h.t < 8; } });
  if (e.state === 'idle' && e.think === undefined) e.think = 0;
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return go(e, 'vanish', null);
    case 'vanish': { // 7 (0x80B7A28): effect 0x13 22 up, gone 40 frames, the next action chosen now
      const t = e.stateT;
      if (t === 0) { decide(); fxAt('e13', e.x, e.y, 22); e.hidden = true; e.airborne = true; }
      if (t >= D.gone) { if (m.next === 'vanish') return go(e, 'vanish', null); fxAt('e13', m.dest[0], m.dest[1], 16); [e.x, e.y] = m.dest; e.drawX = e.x; e.drawY = e.y; e.hidden = false; e.airborne = false; return go(e, m.next, m.next === 'column' || m.next === 'copy' ? 'castAppear' : 'appear'); }
      return;
    }
    case 'moved': { // 8: animation 9, then 60 / 35 / 27 / 20
      const t = e.stateT;
      if (t === 0) m.wait = D.waits[vi];
      if (e.anim === 'appear' && e.animT >= 7) setAnim(e, 'idle');
      if (t >= 3 + m.wait) go(e, 'vanish', null);
      return;
    }
    case 'ball': { // 9: as 8, with the ball 8 frames after the move settles
      const B = P.ball.value, t = e.stateT;
      if (t === 0) m.wait = D.waits[vi];
      if (e.anim === 'appear' && e.animT >= 7) setAnim(e, 'idle');
      if (t === 3 + B.at - 1) { ball(); snd(api, 0x8C); counter(e, B.counter); for (const [dx, dz] of B.zaps) zap(dx, dz); } // t3 0x20 0x80D0E06
      if (t >= 3 + m.wait) go(e, 'vanish', null);
      return;
    }
    case 'column': { // 0xA (0x80B7BCC)
      const C = P.column.value, t = e.stateT;
      if (t === 3 + C.wait - 13) counter(e, C.counter);
      if (t === 3 + C.wait) setAnim(e, 'cast');
      if (t === 3 + C.wait + C.cast) { setAnim(e, 'castHold'); column(e.x - 1, e.y, 1, 0); snd(api, 0xB9); } // 0x80B7C02
      if (t === 3 + C.wait + C.hold) setAnim(e, 'idle');
      if (t >= 3 + C.wait + C.hold + C.after) go(e, 'vanish', null);
      return;
    }
    case 'copy': { // 0xB (0x80B7CC0): no counter window (its check wants 13 with the timer at 10)
      const K = P.copy.value, t = e.stateT;
      if (t === 3 + K.wait) setAnim(e, 'swing');
      if (t === 3 + K.wait + K.swing) setAnim(e, 'swingHold');
      if (t === 3 + K.wait + K.swing + K.at) { s.effects.push({ kind: 'whiteout', t: 0, life: K.flash }); copy(); snd(api, 0xBA); } // 0x80B7D72
      if (t === 3 + K.wait + K.swing + K.hold) setAnim(e, 'idle');
      if (t >= 3 + K.wait + K.swing + K.hold + K.after) go(e, 'vanish', null);
      return;
    }
  }
  function moveTo() { // 0x80B552A: a random free panel of his side off his row, else in it
    if (e.immobile > 0) return [e.x, e.y];
    const off = own(api, e, (x, y) => y !== e.y), on = own(api, e, (x, y) => y === e.y && x !== e.x);
    return pick(off.length ? off : on, api) || [e.x, e.y];
  }
  function decide() { // 0x80B7994 (+0x81 B)
    if (m.b < D.limit) {
      if (rnd(api, 16) < D.ball[vi]) { m.b++; m.dest = moveTo(); m.next = 'ball'; return; }
      if (e.immobile > 0) { m.b++; m.dest = [e.x, e.y]; m.next = 'moved'; return; }
      if (blind()) { if (!rnd(api, 4)) m.b++; }
      else m.b++;
      m.dest = moveTo(); m.next = 'moved'; return;
    }
    m.b = 0;
    if (e.hp > e.maxHp / 2 || p.x < 1) { m.dest = back(); m.next = 'column'; return; }
    m.dest = moveTo(); m.next = 'copy';
  }
  function back() { // 0x80B7904: a random free panel of game column 6, else 5, else 4 (his own panel counts)
    if (e.immobile > 0) return [e.x, e.y];
    for (const x of [5, 4, 3]) { const l = own(api, e, (cx) => cx === x); if (l.length) return pick(l, api); }
    return [e.x, e.y];
  }
  function zap(dx, dz) { const x0 = e.x, y0 = e.y; obj(api, e, { t: 0, step(h) { h.draw = { key: 'bn4zap', seq: 'zap', t: h.t, x: x0 - dx / PANEL, y: y0, z: dz }; return h.t < 16; } }); } // effect 1 (0x80B7B96)
  function ball() { // t3 0x20 (0x80D0F1A → 0x80D0D64)
    const B = P.ball.value, d = pv(B.damage, v), y = e.y;
    const o = { fx: e.x - B.ahead / PANEL, sp: B.speed, next: e.x - 1, stop: -1, mode: 'fly' };
    const near = () => (p.x - Math.round(o.fx)) ** 2 + (p.y - y) ** 2 <= 2;
    body(api, e, { sprite: 'bn4sparkball', anim: 'appear', hp: B.hp, noHp: true, x: Math.max(0, Math.round(o.fx)), y, drawX: o.fx, drawY: y, stepFn(h) {
      if (h.anim === 'appear' && h.animT >= 8) { h.anim = 'fly'; h.animT = 0; }
      if (o.mode === 'fly') {
        o.fx -= o.sp / PANEL; o.sp = Math.min(B.max, o.sp + B.accel);
        if (o.fx <= o.next) { o.fx = o.next; if (near()) { o.mode = 'stop'; o.stop = B.wait; h.anim = 'stop'; h.animT = 0; } else o.next--; }
        if (o.fx < -0.5) return false;
      } else if (--o.stop <= 0) { // the X of five hits (0x80D0F10), each 12 frames, with effect 0x24
        const cx = Math.round(o.fx);
        for (const [dx, dy] of B.burst) { const x = cx + dx, yy = y + dy; if (x < 0 || x > 5 || yy < 0 || yy > 2) continue;
          let k = 0; obj(api, e, { t: 0, step(g) { g.draw = { key: 'sparkman', seq: 'spark', t: g.t, x, y: yy, z: 0, pal: 0 }; if (k++ < B.hitFor && p.x === x && p.y === yy && p.state !== 'vanish' && !(p.invuln > 0)) api.hitPlayerCells([[x, yy]], d, { element: 'elec' }); return g.t < 13; } }); }
        return false;
      }
      h.drawX = o.fx; h.x = Math.max(0, Math.min(5, Math.round(o.fx)));
      if (p.x === h.x && p.y === y && p.state !== 'vanish' && !(p.invuln > 0)) { api.hitPlayerCells([[h.x, y]], d, { element: 'elec' }); return false; } // contact hit; it breaks on his body (0xA800000)
      return true;
    } });
  }
  function column(x, y, up, flag) { // t3 0x22 (0x80D1252 → 0x80D10D0): a link of sparks that climbs to the top row, steps on, comes down to the bottom, steps on...
    snd(api, 0xB8); // each link 0x80D119C
    const C = P.column.value, d = pv(C.damage, v);
    if (x < 0 || x > 5 || y < 0 || y > 2) return;
    let nx = x, ny = y, nup = up; // 0x80D1286
    if (up) { if (y === 0) { nx = x - 1; nup = 0; } else ny = y - 1; } else { if (y === 2) { nx = x - 1; nup = 1; } else ny = y + 1; }
    const delay = C.delay[vi] * (nx !== x ? 2 : 1);
    obj(api, e, { t: 0, hit: false, step(h) {
      if (h.t < C.life - 7 && !h.hit && p.x === x && p.y === y && p.state !== 'vanish' && !(p.invuln > 0)) { h.hit = true; api.hitPlayerCells([[x, y]], d, { element: 'elec' }); }
      if (h.t === delay) column(nx, ny, nup);
      h.draw = { key: 'sparkman', seq: 'spark', t: h.t, x, y, z: 0, pal: 0 };
      return h.t < C.life;
    } });
  }
  function copy() { // t3 0x25 probe on MegaMan's panel; touching his body it makes t3 0x26 on the panel behind him (0x80D1920)
    const K = P.copy.value, d = pv(K.damage, v), cx = p.x - 1, cy = p.y;
    if (cx < 0 || !standable(s, cx, cy) || p.state === 'vanish') return;
    let kind = vi;
    obj(api, e, { t: 0, step(h) { // 0x80D173C: his body, palette 1, facing him; 60 frames, then the sword (animation 5, t3 2 record 3)
      const k = h.t - K.stand;
      h.draw = { key: 'bn4megaman', seq: k < 0 ? 'idle' : 'sword', t: Math.max(0, k), x: cx, y: cy, z: 0, flip: false, pal: 1 };
      if (k === 0) obj(api, e, { t: 0, step(g) { g.draw = { key: 'bn4sword', seq: 'swing', t: g.t, x: cx, y: cy, z: 0.1, flip: false }; return g.t < K.swingLen; } });
      if (k === K.hitAt) {
        const cells = kind < 2 ? (kind === 1 ? [[cx + 1, cy - 1], [cx + 1, cy], [cx + 1, cy + 1]] : [[cx + 1, cy]]) : [[cx + 2, cy], [cx + 1, cy]]; // regions 1 / 4 / 2 from 0x80D1908
        api.hitPlayerCells(cells.filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2), d);
        const seq = ['sword', 'wide', 'long', 'long'][kind]; obj(api, e, { t: 0, step(g) { g.draw = { key: 'bn4slash', seq, t: g.t, x: cx + 1, y: cy, z: 0, flip: false }; return g.t < 15; } });
      }
      if (k === K.swingLen) { if (kind === 3) { kind = 1; h.t = K.stand - 1; return true; } return false; } // SP: a second swing, WideSword
      return true;
    } });
  }
}

// ======================= LaserMan =======================
// t1 0x29, AI list 0x80BFB94: 8 move, 9 laser, 0xA DarkLaser, 0xB row laser, 0xC sky laser (falling rocks).
function laserman(e, api) {
  const P = NAVI_AI.LaserMan, s = api.s, p = s.player, v = e.variant, m = e.mem, D = P.decision.value, vi = Math.min(v, 3);
  m.a ??= 0; m.b ??= 0; m.healT ??= 0; m.quake ??= 0;
  const dazed2 = () => e.blind > 0 || e.confused > 0; // flag2 0xA000
  const anyOwn = () => pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api); // 0x80B56A4
  e.superArmor = true; // flag 0x20000 (0x80BFB5A): 0x80135EE skips the flinch request (flag2 4) for hits with flag bit 1
  if (e.pushed) { e.pushed = false; m.skyFx = null; m.next = null; e.shade = undefined; e.airborne = false; go(e, 'idle', 'idle'); e.think = D.afterPush; } // list entry 5 0x80BFBC8: his effect ends; 50 after the push
  if (!m.passive) { m.passive = true; obj(api, e, { step() { passive(); return e.hp > 0; } }); } // 0x80BFC30 / 0x80BFC70 run every frame outside time stops, flinching or not
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'move': { // 8 (0x80BFFCC): fade out 5 (0x80C00D0 shades), the move, fade in 5, then 10 before 9 or 20 / 18 / 16 / 14
      const t = e.stateT;
      const SH = D.shades; // 0x80C00D0 [31, 24, 18, 12, 0, 0]: out table[timer 5..1], in table[5 − timer]; mode 1 (bit 15) subtracts it from every colour
      if (t === 0) e.airborne = true;
      if (t < 5) { e.shade = { sub: SH[5 - t] }; return; }
      if (t === 5) { [e.x, e.y] = m.dest; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'idle'); }
      if (t < 10) { e.shade = { sub: SH[t - 5] }; return; }
      if (t === 10) { e.shade = undefined; e.airborne = false; m.wait = m.next === 'beam' ? D.beforeBeam : D.waits[vi]; }
      if (t >= 10 + m.wait) { if (m.next) { const n = m.next; m.next = null; return go(e, n, null); } return decide(); }
      return;
    }
    case 'beam': { // 9 (0x80C00EC)
      const B = P.beam.value, t = e.stateT, tx = e.x - 2, ty = e.y;
      if (t === 0) setAnim(e, 'aim');
      if (t < B.warn) { if (!((B.warn - t) & 4)) warn(region9(tx, ty)); return; }
      if (t === B.warn) { setAnim(e, 'fire'); counter(e, B.counter); beam(tx, ty, 0); snd(api, 0x101); } // 0x80C0170
      if (t >= B.warn + B.hold + B.after) moveOn();
      return;
    }
    case 'dark': { // 0xA (0x80C01B0 → t4 0x1A 0x80E3C94): time stop, fade, "DarkLase", a laser that leaves a dark hole, fade back
      const K = P.darkLaser.value;
      if (e.stateT === 0) {
        setAnim(e, 'aim'); const len = K.fade + K.name + K.hold + K.fadeOut;
        s.effects.push({ kind: 'dim', t: 0, life: len });
        s.efreeze = { t: 0, len, name: 'DarkLase', nameAt: K.fade, tick: t => {
          if (t === K.fade + K.name) { beam(e.x - 2, e.y, 1); setAnim(e, 'fire'); }
          if (t === K.fade + K.name + K.hold) setAnim(e, 'aim');
          stepOwn(t > K.fade + K.name); e.animT++;
        } };
      }
      if (e.stateT >= 1 + K.after) moveOn();
      return;
    }
    case 'row': { // 0xB (0x80C0224 → t4 0x1B 0x80E3E04): wind-up, then in a time stop a laser down the whole row
      const R = P.rowLaser.value, t = e.stateT;
      if (t === 0) setAnim(e, 'rowWind');
      if (t === R.wind - R.aimAt) setAnim(e, 'rowAim');
      if (t === R.wind) {
        const len = R.fade + R.hold + R.fadeOut;
        s.effects.push({ kind: 'dim', t: 0, life: len });
        s.efreeze = { t: 0, len, tick: k => {
          if (k === R.fade) { rowLaser(e.x - 1, e.y); setAnim(e, 'rowHold'); }
          stepOwn(k > R.fade); e.animT++;
        } };
      }
      if (t === R.wind + 1) setAnim(e, 'rowEnd');
      if (t >= R.wind + 1 + R.after) moveOn();
      return;
    }
    case 'sky': { // 0xC (0x80C02C4)
      const Q = P.sky.value, t = e.stateT;
      if (t === Q.wait) setAnim(e, 'skyWind');
      if (t === Q.wait + Q.charge) { counter(e, Q.counter); m.skyFx = skyFx('sky0', Q.fx[0]); snd(api, 0x104); } // 0x80C0360
      const k = t - Q.wait - Q.charge;
      if (k === Q.fire) { setAnim(e, 'skyHold'); s.effects.push({ kind: 'shake', t: 0, life: Q.shake }); m.skyFx = skyFx('sky1', Q.fx[1]); }
      if (k === Q.release) { m.skyFx = skyFx('sky2', Q.fx[2]); m.quake = Q.quake[vi]; m.rockT = pick(Q.rockGaps, api); }
      if (k === Q.total) setAnim(e, 'skyEnd');
      if (k >= Q.total + Q.after) moveOn();
      return;
    }
  }
  function moveOn() { m.next = null; m.dest = anyOwn() || [e.x, e.y]; go(e, 'move', null); } // 0x80BFDD4 after an attack
  function decide() { // 0x80BFD5C (+0x80 A, +0x81 B)
    if (m.a < 5) {
      if (m.b < 1) { if (!dazed2() || rnd(api, 2)) m.b++; return plainMove(); } // 0x80BFDB2
      if (e.hp <= e.maxHp * 3 / 4 && rnd(api, 16) < D.row) { // 0x80BFEB8
        let dest = null;
        if (dazed2()) dest = anyOwn(); else if (e.immobile > 0) dest = [e.x, e.y];
        else { const l = own(api, e, (x, y) => y === p.y).sort((a, b) => b[0] - a[0]); dest = l[0] || null; } // 0x80BDD2C
        if (!dest) return plainMove();
        m.b = 0; m.a++; return moveThen(dest, 'row');
      }
      let dest = null; // 0x80BFDEE: MegaMan's row, the first free panel of his side from 2 in front of MegaMan, else 1
      if (dazed2()) dest = anyOwn();
      else { for (let x = p.x + 2; x <= 5 && !dest; x++) if (api.side(x, p.y) === 'e' && free(api, x, p.y)) dest = [x, p.y];
        if (!dest && p.x + 1 <= 5 && api.side(p.x + 1, p.y) === 'e' && free(api, p.x + 1, p.y)) dest = [p.x + 1, p.y]; }
      m.b = 0; m.a++; return moveThen(dest || [e.x, e.y], 'beam');
    }
    if (e.hp <= e.maxHp / 2 && !darkHoles()) { // 0x80BFE68: to game (6, 2)
      if (dazed2()) return plainMove();
      const here = e.x === 5 && e.y === 1;
      if (e.immobile > 0) { if (!here) return plainMove(); m.a = 0; return moveThen([5, 1], 'dark'); }
      if (!(free(api, 5, 1) || here)) return plainMove();
      m.a = 0; return moveThen([5, 1], 'dark');
    }
    if (m.quake > 0) return plainMove(); // 0x80BFEFC
    m.a = 0;
    return moveThen(e.immobile > 0 && !dazed2() ? [e.x, e.y] : (anyOwn() || [e.x, e.y]), 'sky');
  }
  function plainMove() { m.next = null; m.dest = anyOwn() || [e.x, e.y]; go(e, 'move', null); }
  function moveThen(dest, next) { m.dest = dest; m.next = next; go(e, 'move', null); }
  function darkHoles() { let n = 0; for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) if (s.panels?.[y]?.[x]?.type === 'darkhole') n++; return n; } // 0x8009F40(0xB, side 0 / 1)
  function passive() {
    if (darkHoles()) { if (++m.healT >= P.decision.value.heal[vi]) { m.healT = 0; e.hp = Math.min(e.maxHp, e.hp + 1); } } // 0x80BFC30: +1 HP every 10 / 8 / 6 / 4 frames
    if (m.quake > 0) { // 0x80BFC70
      m.quake--; s.effects.push({ kind: 'shake', t: 0, life: 1 });
      if (--m.rockT <= 0) { const Q = P.sky.value; m.rockT = pick(Q.rockGaps, api); rock(); }
    }
  }
  function rock() { // t3 0x1D on MegaMan's panel (RNG & 15 < 6 / 8 / 10 / 10) or one beside it of his area
    const Q = P.sky.value, G = NAVI_AI.GutsMan.slam.value.rock, d = pv(Q.rockDamage, v);
    let at = [p.x, p.y];
    if (rnd(api, 16) >= Q.onHim[vi]) { const l = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy]) => [p.x + dx, p.y + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(s, x, y) && api.side(x, y) === 'p'); if (l.length) at = pick(l, api); }
    const [x, y] = at;
    obj(api, e, { z: G.from, vz: 0, step(r) { r.vz += G.gravity; r.z -= r.vz; r.draw = { key: 'bn4rock', seq: 'rock', x, y, z: Math.max(0, r.z) };
      if (r.z < G.hitBelow && p.x === x && p.y === y && p.state !== 'vanish' && !(p.invuln > 0)) { api.hitPlayerCells([[x, y]], d); return false; }
      return r.z > 0; } });
  }
  function stepOwn(go) { if (!go) return; for (const h of [...s.hazards]) if (h.kind === 'fn' && h.owner === e.id && h.inFreeze) { const keep = h.step(h, o => s.hazards.push({ kind: 'fn', t: 0, owner: e.id, inFreeze: true, ...o })); h.t++; if (!keep) s.hazards.splice(s.hazards.indexOf(h), 1); } } // his t3 lasers don't check the time stop
  function region9(x, y) { return [[x, y], [x, y - 1], [x, y + 1], [x + 1, y], [x - 1, y]].filter(([cx, cy]) => cx >= 0 && cx <= 5 && cy >= 0 && cy <= 2); }
  function warn(cells) { obj(api, e, { lit: cells, step(h) { h.n = (h.n || 0) + 1; return h.n < 2; } }); }
  function hitOnce(h, cells, d) { if (h.hit) return; if (cells.some(([x, y]) => p.x === x && p.y === y) && p.state !== 'vanish' && !(p.invuln > 0)) { h.hit = true; api.hitPlayerCells([[p.x, p.y]], d); } }
  function beam(tx, ty, kind) { // t3 0x3F (0x80D5596 → 0x80D53C0): drawn from him, its panel 2 ahead; kind 0: 9, kind 1: DarkLaser
    const B = P.beam.value, d = pv(kind ? P.darkLaser.value.damage : B.damage, v), a = kind ? ['dark0', 'dark1', 'dark2'] : ['beam0', 'beam1', 'beam2'], x0 = e.x, y0 = e.y;
    s.hazards.push({ kind: 'fn', owner: e.id, t: 0, inFreeze: !!kind, ph: 0, step(h) {
      if (h.ph === 0 && h.t >= B.start) { h.ph = 1;
        if (tx >= 0 && standable(s, tx, ty)) { if (!kind) { const c = s.panels?.[ty]?.[tx]; if (c) { c.type = 'cracked'; c.t = 0; } impact(tx, ty, d); } else h.hole = true; } } // 0x8009DC4(3) / at the end 0x8009DC4(0xB)
      if (h.ph === 1) { hitOnce(h, tx >= 0 ? [[tx, ty]] : [], d); if (h.t >= B.life) { h.ph = 2; h.endT = h.t; if (h.hole) { const c = s.panels?.[ty]?.[tx]; if (c) { c.type = 'darkhole'; c.t = 0; } } } }
      const seq = a[h.ph], k = h.ph === 2 ? h.t - h.endT : h.ph === 1 ? h.t - B.start : h.t;
      h.draw = { key: 'laserman', seq, t: k, x: x0, y: y0, z: 0, flip: true, pal: 0 };
      return !(h.ph === 2 && k >= B.end);
    } });
  }
  function impact(x, y, d) { // t3 0x40 (0x80D571C → 0x80D55D8): animation 0xE, then the plus shape (region 9) until 45 frames
    snd(api, 0x105); // 0x80D557A
    const B = P.beam.value;
    obj(api, e, { ph: 0, step(h) {
      if (h.ph === 0 && h.t >= B.start) h.ph = 1;
      if (h.ph === 1) { hitOnce(h, region9(x, y), d); if (h.t >= B.life) { h.ph = 2; h.endT = h.t; } }
      const k = h.ph === 2 ? h.t - h.endT : h.ph === 1 ? h.t - B.start : h.t;
      h.draw = { key: 'laserman', seq: ['impact0', 'impact1', 'impact2'][h.ph], t: k, x, y, z: 0, flip: true, pal: 0 }; // its own panel (0x3F's x + 2 panels)
      return !(h.ph === 2 && k >= B.end);
    } });
  }
  function rowLaser(x, y) { // t3 0x41 (0x80D58A6 → 0x80D5750): animation 0x11, then region 8 (his row ahead) and 10 more no-damage hits 6 apart, animation 0x13
    const R = P.rowLaser.value, d = pv(R.damage, v);
    s.hazards.push({ kind: 'fn', owner: e.id, t: 0, inFreeze: true, ph: 0, step(h) {
      if (h.ph === 0 && h.t >= R.start) { h.ph = 1; h.t1 = h.t; }
      if (h.ph === 1) { const cells = []; for (let cx = x; cx >= 0; cx--) cells.push([cx, y]); hitOnce(h, cells, d); const k = h.t - h.t1;
        if (k > 0 && k % R.every === 0 && k / R.every <= R.extra && cells.some(([cx, cy]) => p.x === cx && p.y === cy) && p.state !== 'vanish' && !(p.invuln > 0)) api.hitPlayerCells([[p.x, p.y]], 0); // 0x80D58CC: no damage, but its hit flags 3 still land (0x8012C40 ORs them in whatever the damage)
        if (k >= R.every * (R.extra + 1)) { h.ph = 2; h.endT = h.t; } }
      const k = h.ph === 2 ? h.t - h.endT : h.ph === 1 ? h.t - h.t1 : h.t;
      h.draw = { key: 'laserman', seq: ['row0', 'row1', 'row2'][h.ph], t: k, x: x - R.ahead / PANEL, y, z: 0, flip: true, pal: 0 }; // its panel + 64 px ahead (0x80D5774)
      return !(h.ph === 2 && k >= R.end);
    } });
  }
  function skyFx(seq, life) { const me = {}; obj(api, e, { step(h) { if (h.t >= life || (seq !== 'sky2' && m.skyFx !== me)) return false; h.draw = { key: 'laserman', seq, t: h.t, x: e.x, y: e.y, z: 24, flip: true, pal: 0 }; return true; } }); return me; }
}

// ======================= KendoMan =======================
// t1 0x2D, AI list 0x80C1BE4: 9 watch and dash-slash, 0xA step, 0xB wide slash, 0xC charge, 0xD "Training" strikes.
function kendoman(e, api) {
  const P = NAVI_AI.KendoMan, s = api.s, p = s.player, v = e.variant, m = e.mem, D = P.decision.value, vi = Math.min(v, 3);
  m.a ??= 0; m.b ??= 0;
  const contact = () => BN4.navis.KendoMan.variants[vi].damage;
  const flags = () => e.blind > 0 || e.confused > 0; // 0xA000
  const fxAt = (seq, x, y, z) => obj(api, e, { t: 0, step(h) { h.draw = { key: 'bn4warp', seq, x, y, z }; return h.t < 8; } });
  const afterimage = n => { const x = e.drawX ?? e.x, y = e.drawY ?? e.y, anim = e.anim, t = e.animT, pal = e.palette; obj(api, e, { step(h) { h.draw = { key: 'kendoman', seq: anim, t, x, y, z: 0, flip: !e.faceBack, pal, shade: { sub: [10, 10, 0] } }; return h.t < n; } }); }; // t4 0x28 (0x80C20D0): shader 0x814A
  const usingChip = () => !!p.chipFlag; // MegaMan's AI flag 0x40 (engine: p.chipFlag)
  const hold = (dest, after) => { m.home = [e.x, e.y]; m.dest = dest; m.after = after; fxAt('e14', dest[0], dest[1], 16); e.airborne = true; go(e, 'tele', null); }; // 8: effect 0x14 at the target, 3, effect 0x13, the move, 3
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'tele':
      if (e.stateT === 3) { fxAt('e13', e.x, e.y, 16); [e.x, e.y] = m.dest; e.drawX = e.x; e.drawY = e.y; e.hidden = false; setAnim(e, 'idle'); }
      if (e.stateT >= 6) { e.airborne = false; if (m.after) { const a = m.after; m.after = null; return go(e, a, null); } return decide(); }
      return;
    case 'step': { // 0xA (0x80C1FF8): 10 frames to the next panel, 4 px a frame across, 2.4 down; an afterimage every 4
      const t = e.stateT;
      if (t === 0) { m.from = [e.x, e.y]; e.airborne = true; }
      const k = Math.min(1, (t + 1) / 10); e.drawX = m.from[0] + (m.dest[0] - m.from[0]) * k; e.drawY = m.from[1] + (m.dest[1] - m.from[1]) * k;
      if (t % 4 === 3) afterimage(8);
      if (t === 9) { [e.x, e.y] = m.dest; e.drawX = e.x; e.drawY = e.y; e.airborne = false; go(e, 'idle', null); e.think = D.afterStep; }
      return;
    }
    case 'watch': { // 9 (0x80C2100)
      const W = P.dashSlash.value, t = e.stateT;
      if (t === 0 && rnd(api, 2) === 0) { go(e, 'idle', null); e.think = D.skip; return; }
      if (!flags() && !(e.immobile > 0) && p.y === e.y && usingChip()) { s.events.push({ type: 'sound', id: 0xBE }); return go(e, 'dash', 'ready'); }
      if (t >= W.watch) return decide();
      return;
    }
    case 'dash': { // 0x80C21A0: to the panel in front of MegaMan in 6 frames, then the slash
      const W = P.dashSlash.value, t = e.stateT;
      if (t === 0) { m.home = [e.x, e.y]; m.from = [e.x, e.y]; m.dest = [p.x + 1, p.y]; e.airborne = true; }
      if (t < W.dash) { const k = (t + 1) / W.dash; e.drawX = m.from[0] + (m.dest[0] - m.from[0]) * k; e.drawY = m.from[1] + (m.dest[1] - m.from[1]) * k; if (t % 2 === 1) afterimage(6);
        const cx = Math.round(e.drawX), cy = Math.round(e.drawY); if (!(cx >= 0 && cx <= 5 && standable(s, cx, cy) && !fieldObject(api, cx, cy))) return goHome(); return; } // 0x80C1DC8
      if (t === W.dash) { snd(api, 0xBE); /* 0x80C217E */ [e.x, e.y] = m.dest; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'slash'); counter(e, W.counter); api.hitPlayerCells([[e.x - 1, e.y]].filter(([x]) => x >= 0), pv(W.damage, v), { hitFlags: 1 }); } // r7 = 1: a flinch, no invincibility
      if (t >= W.dash + W.slash) { setAnim(e, 'idle'); return goHome(); }
      return;
    }
    case 'home': // 0x80C22AE → 8 from 4
      if (e.stateT === 0) fxAt('e14', m.home[0], m.home[1], 16);
      if (e.stateT === 3) { fxAt('e13', e.x, e.y, 16); [e.x, e.y] = m.home; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'idle'); }
      if (e.stateT >= 6) { e.airborne = false; return decide(); }
      return;
    case 'wide': { // 0xB (0x80C22DE): 4 px back, 8 frames, then a WideSword hit on the column ahead
      const B = P.wideSlash.value, t = e.stateT;
      if (t === 0) e.drawX = e.x + 4 / PANEL;
      if (t === B.wind) { snd(api, 0x8E); /* 0x80C236C */ e.drawX = e.x; setAnim(e, 'wide'); const fx = e.x - 1; api.hitPlayerCells([[fx, e.y - 1], [fx, e.y], [fx, e.y + 1]].filter(([x, y]) => x >= 0 && y >= 0 && y <= 2), pv(B.damage, v), { hitFlags: 1 });
        obj(api, e, { step(h) { h.draw = { key: 'bn4slash', seq: 'wide', t: h.t, x: fx, y: e.y, z: 0, flip: true }; return h.t < 15; } }); }
      if (t >= B.wind + B.anim) { setAnim(e, 'idle'); go(e, 'idle', null); e.think = B.after; }
      return;
    }
    case 'charge': { // 0xC (0x80C23AA): animation 5, then 8 px a frame along his row with contact hits, until a panel he can't cross; then home
      const C = P.charge.value, t = e.stateT;
      if (t === 0) { if (e.immobile > 0) { go(e, 'idle', null); e.think = 20; return; } if (flags()) { m.sub = 4; return decide(); } setAnim(e, 'chargeWind'); }
      if (t === C.wind) { snd(api, 0x88); /* 0x80C2462 */ setAnim(e, 'charge'); counter(e, C.counter); m.home = [e.x, e.y]; m.fx = e.x; m.cell = null; e.airborne = true; m.aura = true; const me = m; obj(api, e, { step(h) { if (!me.aura) return false; h.draw = { key: 'kendoman', seq: 'aura', t: h.t, x: e.drawX ?? e.x, y: e.y, z: 0, flip: true, pal: e.palette }; return true; } }); }
      if (t > C.wind) {
        if ((t - C.wind) % 8 === 0) afterimage(12);
        m.fx -= C.speed / PANEL; e.drawX = m.fx;
        const cx = Math.round(m.fx);
        if (!(cx >= 0 && standable(s, cx, e.y) && !fieldObject(api, cx, e.y))) { m.aura = false; return goHome(); }
        const key = cx + '|' + p.x + ',' + p.y; if (key !== m.cell) { m.cell = key; if (p.x === cx && p.y === e.y && p.state !== 'vanish' && !(p.invuln > 0)) api.hitPlayerCells([[cx, e.y]], contact()); }
      }
      return;
    }
    case 'training': { // 0xD (0x80C24B4)
      const T = P.training.value, t = e.stateT;
      if (t === T.wait) { // 0x80C250E: no flinch (0x20000), t4 0x61 "Training"
        e.superArmor = true;
        const len = T.fade + T.name + T.copies + T.fadeOut;
        s.effects.push({ kind: 'dim', t: 0, life: len });
        const cx = e.x, cy = e.y;
        let j = -T.fade - T.name; // t4 0x62 runs through the time stop and past it (0x80E8F00 doesn't check it)
        const copies = [-1, 1].map(dy => { const h = { kind: 'fn', owner: e.id, t: 0, step: () => { if (dy < 0 && !s.efreeze) move(); return !h.done; } }; s.hazards.push(h); return [h, dy]; });
        const move = () => { j++; for (const [h, dy] of copies) { if (j < 0) continue; if (j >= T.copies + T.linger) { if (!h.done) fxAt('e13', h.draw?.x ?? cx, h.draw?.y ?? cy, 16); h.done = true; h.draw = null; continue; } const f = Math.min(1, j / T.copies); h.draw = { key: 'kendoman', seq: 'idle', t: j, x: cx - f, y: cy + dy * f, z: 0, flip: true, pal: e.palette, shade: { sub: [10, 10, 10] } }; } };
        s.efreeze = { t: 0, len, name: 'Training', nameAt: T.fade, tick: () => { move();
        } };
      }
      if (t === T.wait + 1) { fxAt('e13', e.x, e.y, 16); e.hidden = true; e.airborne = true; m.n = T.strikes[vi]; m.k = 0; m.strike = null; }
      if (t > T.wait + 1) { // a strike every 25 frames (the 0x80C25BC counter at +0x64 never moves past 0, so its other branch never runs)
        if (m.n > 0 && m.k % T.every === 0) { m.n--; startStrike(); }
        m.k++; stepStrike();
        if (m.n === 0 && !m.strike) { if (!m.endT) m.endT = 0; if (++m.endT >= T.end) { m.endT = 0; e.superArmor = false; e.hidden = false; e.airborne = false; return goHomeTo([4, 1]); } }
      }
      return;
    }
  }
  function decide() { // 0x80C1C8C (+0x80 A, +0x81 B)
    if (m.sub === 4) { m.sub = 0; return step(); }
    if (m.b >= D.trainingAfter && free5_2()) { m.b = 0; return hold([4, 1], 'training'); }
    if (m.a >= 2) {
      if (p.x === e.x - 1 && Math.abs(p.y - e.y) <= 1) { m.b++; m.a = 0; return go(e, 'wide', null); } // 0x80B5770: region 4 on the panel ahead
      if (p.y === e.y) { m.b++; m.a = 0; return go(e, 'charge', null); }
    }
    m.a++; m.sub = 4; return go(e, 'watch', null);
  }
  function free5_2() { return (free(api, 4, 1) || (e.x === 4 && e.y === 1)) && api.side(4, 1) === 'e'; } // 0x80C1DEA(5, 2): 0x30, not 0xF880080
  function step() { // 0x80C1D28: one panel; immobilised → 60
    if (e.immobile > 0) { go(e, 'idle', null); e.think = 60; return; }
    const ok = ([dx, dy]) => { const x = e.x - dx, y = e.y + dy; return x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'e' && free(api, x, y) ? [x, y] : null; }; // x × his direction (−1)
    const tryList = l => pick(l.map(ok).filter(Boolean), api);
    let dest = flags() ? tryList(D.dazedSteps) : (tryList(D.steps) || tryList([[1, 0]]) || tryList([[-1, 0]]));
    if (!dest) { go(e, 'idle', null); e.think = 60; return; }
    m.dest = dest; go(e, 'step', null);
  }
  function goHome() { e.airborne = true; go(e, 'home', null); }
  function goHomeTo(h) { m.home = h; goHome(); }
  function strikeSpot() { // 0x80C1DF6: next to MegaMan — behind him (facing him), else behind-diagonal, else in front (flipped)
    if (flags()) { const r = pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api); return r ? { x: r[0], y: r[1], face: 0 } : null; }
    const ok = ([dx, dy]) => { const x = p.x - dx, y = p.y + dy; return x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(s, x, y) && !api.at(x, y) && !(x === p.x && y === p.y) ? [x, y] : null; };
    for (const [list, face] of [[[[1, 0]], 0], [[[1, -1], [1, 1]], 0], [[[-1, -1], [-1, 0], [-1, 1]], 1]]) { const c = pick(list.map(ok).filter(Boolean), api); if (c) return { x: c[0], y: c[1], face }; }
    return null;
  }
  function startStrike() { // 0x80C268C state 1
    const T = P.training.value, sp = strikeSpot(); if (!sp) { m.strike = null; return; }
    m.strike = { ...sp, t: 0 }; [e.x, e.y] = [sp.x, sp.y]; e.drawX = e.x; e.drawY = e.y; e.hidden = false; e.airborne = false; e.faceBack = sp.face === 0; setAnim(e, 'ready');
  }
  function stepStrike() {
    const T = P.training.value, st = m.strike; if (!st) return;
    const tx = st.x + (st.face === 0 ? 1 : -1), ty = st.y;
    if (st.t < T.warn) { if (!(st.t & 4) && tx >= 0 && tx <= 5) obj(api, e, { lit: [[tx, ty]], step(h) { h.n = (h.n || 0) + 1; return h.n < 2; } }); } // 0x8009DA0 while timer bit 2 is clear
    if (st.t === T.warn) { snd(api, 0x127); /* 0x80C2710 / 0x80DEAEE */ setAnim(e, 'slash'); if (tx >= 0 && tx <= 5) api.hitPlayerCells([[tx, ty]], pv(T.damage, v), { hitFlags: 1 }); } // r7 = 1
    if (st.t === T.warn + T.after) { fxAt('e13', e.x, e.y, 16); e.hidden = true; e.airborne = true; e.faceBack = false; m.strike = null; return; }
    st.t++;
  }
}

// ======================= VideoMan =======================
// t1 0x2F, AI list 0x80C2B54: 8 move, 9 target block, 0xA FastFwd / 0xB Rewind, 0xC replay; two screens on the middle columns.
function videoman(e, api) {
  const P = NAVI_AI.VideoMan, s = api.s, p = s.player, v = e.variant, m = e.mem, D = P.decision.value, vi = Math.min(v, 3);
  m.a ??= 0; m.b ??= 0; m.c ??= 0; m.d ??= 0; m.ff ??= 0; m.rw ??= 0; m.slots ??= [null, null]; m.wait ??= [0, 0];
  const sh = n => n >> m.ff; // FastFwd: +0x60 = 1 halves his timers (lsr)
  const flags = () => e.blind > 0 || e.confused > 0;
  const basePal = () => (v === 3 ? 5 : 0);
  e.floats = true; // body collision 0x10 and flag 0x20 from the start (0x80C2B0E)
  screens(); passive();
  if (e.flinched) { e.flinched = false; m.ff = 0; m.rw = 0; e.palette = basePal(); m.moved = undefined; m.proj = false; } // list entry 3 0x80C2B88: both end, palette back
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'move': case 'block': case 'ffrw': case 'replay': { // 0x80C2E64 / 0x80C2E9E: animation 3 for 3, an afterimage (16 frames), the move, animation 4 for 3
      const t = e.stateT;
      if (m.moved === undefined) {
        if (t === 0) { if (e.immobile > 0 && !(m.dest[0] === e.x && m.dest[1] === e.y)) { go(e, 'idle', 'idle'); e.think = 20; return; } setAnim(e, 'warp'); e.airborne = true; }
        if (t === 3) { afterimage(16); [e.x, e.y] = m.dest; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'appear'); }
        if (t === 6) { e.airborne = false; setAnim(e, 'idle'); m.moved = t; }
        return;
      }
      return act(t - m.moved);
    }
  }
  function act(k) {
    if (e.state === 'move') { if (k >= sh(D.waits[vi])) { m.moved = undefined; decide(); } return; } // 0x80C2ED0: 0x80C2F04 >> +0x60
    if (e.state === 'block') { // 9 (0x80C2F4C …)
      const B = P.block.value, w = sh(B.wait), c = sh(B.cast);
      if (k === w) { setAnim(e, 'cast'); counter(e, B.counter); }
      if (k === w + 9) setAnim(e, 'castHold');
      if (k === w + c) { targetBlock(); m.endAt = k + (B.hold - 10 * m.ff); }
      if (m.endAt !== undefined && k === m.endAt - B.endAnim) setAnim(e, 'castEnd');
      if (m.endAt !== undefined && k === m.endAt - B.endAnim + 4) setAnim(e, 'idle');
      if (m.endAt !== undefined && k >= m.endAt) { m.endAt = undefined; m.moved = undefined; decide(); }
      return;
    }
    if (e.state === 'ffrw') { // 0xA / 0xB (0x80C3084): 30, then t4 0x57 (0x80E83E0)
      const F = P.ffrw.value;
      if (k === F.wait) {
        const rw = m.which === 1, len = F.fade + F.name + F.blink + F.fadeOut;
        s.effects.push({ kind: 'dim', t: 0, life: len });
        s.efreeze = { t: 0, len, name: rw ? 'Rewind' : 'FastFwd', nameAt: F.fade, tick: t => { // 0x80E8358: 50 frames his palette 3 + kind, shown on odd frames
          const j = t - F.fade - F.name; if (j < 0) return;
          if (j === 0) e.palette = 3 + (rw ? 1 : 0);
          e.hidden = j < F.blink && !(j & 1);
          if (j === F.blink) e.hidden = false;
        } };
      }
      if (k === F.wait + 1) { e.hidden = false; if (m.which === 1) { m.rw = 1; m.healT = 1; } else m.ff = 1; m.moved = undefined; decide(); } // 0x80C30D0: +0x60 or +0x64 = 1, +0x70 = 1
      return;
    }
    if (e.state === 'replay') { // 0xC (0x80C318C …)
      const R = P.replay.value;
      if (k === sh(D.waits[vi])) setAnim(e, 'project');
      if (k === sh(D.waits[vi]) + 3) { setAnim(e, 'projectHold'); m.proj = true; m.rp = replay(); s.events.push({ type: 'sound', id: 0xE1 }); const me = m; obj(api, e, { step(h) { if (!me.proj) return false; h.draw = { key: 'videoman', seq: 'projector', t: h.t, x: e.x, y: e.y, z: 0, flip: true, pal: e.palette }; return true; } }); }
      if (m.rp && m.rp.done && m.proj) { m.proj = false; setAnim(e, 'projectEnd'); m.after = k; }
      if (m.after !== undefined && k >= m.after + sh(R.after)) { m.after = undefined; m.rp = null; m.moved = undefined; decide(); }
      return;
    }
  }
  function moveTo(dest, state) { m.dest = dest || [e.x, e.y]; m.moved = undefined; go(e, state, null); }
  function plainDest() { // 0x80C2C52: 0x80B552A, Blind / Confused his own row (0x80C2CF0)
    if (flags()) return pick(own(api, e, (x, y) => y === e.y && x !== e.x), api);
    const off = own(api, e, (x, y) => y !== e.y), on = own(api, e, (x, y) => y === e.y && x !== e.x);
    return pick(off.length ? off : on, api);
  }
  function decide() { // 0x80C2BDC (+0x80 A, +0x81 B, +0x82 C, +0x83 D)
    if (m.b >= 4) {
      m.b = 0;
      if (!m.ff && !m.rw) { m.which = m.d; m.d ^= 1; return moveTo(plainDest(), 'ffrw'); }
      return go(e, 'idle', null), void (e.think = 1);
    }
    if (m.a >= D.moves) {
      if (m.c >= 2) { m.c = 0; m.a = 0; m.b++; // 0x80C2C82: his side of MegaMan's row, from 2 in front of him
        let dest = null;
        if (flags()) dest = pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api);
        else for (let x = p.x + 2; x <= 5 && !dest; x++) if (api.side(x, p.y) === 'e' && (free(api, x, p.y) || (x === e.x && p.y === e.y))) dest = [x, p.y];
        if (!dest) { go(e, 'idle', null); e.think = 20; return; }
        return moveTo(dest, 'replay');
      }
      const dest = plainDest();
      if (flags()) return moveTo(dest, 'move');
      m.c++; m.a = 0; m.b++; return moveTo(dest, 'block');
    }
    m.a++; return moveTo(plainDest(), 'move');
  }
  function afterimage(n) { const x = e.x, y = e.y, pal = e.palette; obj(api, e, { step(h) { h.draw = { key: 'videoman', seq: 'warp', t: 0, x, y, z: 0, flip: true, pal, shade: { sub: [10, 10, 0] } }; return h.t < n; } }); } // 0x80C2CC2: t4 0x28, shader 0x814A
  function passive() { // 0x80C2DF4: Rewind heals 1 HP every 12 / 10 / 8 / 6 frames
    if (s.efreeze || !m.rw) return;
    if (--m.healT <= 0) { e.hp = Math.min(e.maxHp, e.hp + 1); m.healT = D.heal[vi]; }
  }
  function targetBlock() { // 0x80C3024 → t3 0x5D (0x80D924C): a 2 × 2 block holding MegaMan, its top-left corner picked at random
    snd(api, 0xA0); snd(api, 0x14F); // t3 0x5D 0x80D915E / 0x80D916A
    const B = P.block.value, d = pv(B.damage, v), s2 = m.ff;
    let gx = p.x + 1 - rnd(api, 2), gy = p.y + 1 - rnd(api, 2); gx = Math.max(1, Math.min(5, gx)); gy = Math.max(1, Math.min(2, gy)); // game columns 1–5, rows 1–2
    const x0 = gx - 1, y0 = gy - 1, cells = [[x0, y0], [x0 + 1, y0], [x0 + 1, y0 + 1], [x0, y0 + 1]];
    const warn = B.warn - 10 * s2, gap = 15 >> s2;
    obj(api, e, { step(h) {
      const t = h.t, k = t - warn;
      if (k < 0 || (k % gap === 0 && k / gap >= 1 && k / gap <= 3)) h.lit = cells.filter(([x, y]) => x <= 5 && y <= 2); else h.lit = null;
      if (k > 0 && k % gap === 0 && k / gap <= 3) for (const [x, y] of cells) if (p.x === x && p.y === y && p.state !== 'vanish' && !(p.invuln > 0)) api.hitPlayerCells([[x, y]], d, { hitFlags: 1 });
      const seq = k < 0 ? 'block0' : k <= 3 * gap ? 'block1' : 'block2';
      h.draw = { key: 'videoman', seq, t: k < 0 ? t : k <= 3 * gap ? k : k - 3 * gap, x: x0 + 0.5, y: y0 + 1, z: 24, flip: true, pal: 0 };
      return k < 3 * gap + 7;
    } });
  }
  function replay() { // t3 0x88 (0x80DE5F0 → 0x80DE2D0): MegaMan's sprite (0/0) with colour shader 0x28A5 (add 5, 5, 10), shown 2 frames in 3
    snd(api, 0xE1); // 0x80C31E2
    const R = P.replay.value, x = e.x - 1, y = e.y, s2 = m.ff, st = { done: false };
    if (x < 0 || (p.x === x && p.y === y) || s.enemies.some(o => o.hp > 0 && o.kind === 'navi' && o.x === x && o.y === y) || fieldObject(api, x, y)) /* 0xF800000: characters and support objects (not his screens) */ { obj(api, e, { step(h) { if (h.t >= sh(R.after)) { st.done = true; return false; } return true; } }); return st; }
    let mode = null, k0 = 0;
    obj(api, e, { step(h) {
      const t = h.t, show = (t % 3) !== 2;
      if (t === (20 >> s2)) { const dist = x - p.x; mode = dist === 2 ? 'fan' : dist > 2 ? 'throw' : 'sword'; k0 = t; }
      const k = mode ? t - k0 : -1;
      let seq = 'idle', kk = t;
      if (mode === 'sword') { seq = 'sword'; kk = k; if (k === 9) { const c = [[x - 1, y - 1], [x - 1, y], [x - 1, y + 1]].filter(([cx, cy]) => cx >= 0 && cy >= 0 && cy <= 2); api.hitPlayerCells(c, pv(R.sword, v)); obj(api, e, { step(g) { g.draw = { key: 'bn4slash', seq: 'wide', t: g.t, x: x - 1, y, z: 0, flip: true }; return g.t < 15; } }); } if (k >= 22) { mode = 'end'; k0 = t; } }
      else if (mode === 'fan') { seq = 'fan'; kk = k; if (k === 10) tornado(x - 2, y, s2); if (k >= 43) { mode = 'end'; k0 = t; } }
      else if (mode === 'throw') { seq = 'throw'; kk = k; if (k === 9) bomb(x, y); if (k >= 21 + 5) { mode = 'end'; k0 = t; } }
      else if (mode === 'end') { if (k >= sh(R.after)) { st.done = true; return false; } }
      if (mode && mode !== 'end' && k === 0) { const att = { sword: ['bn4sword', 'swing', 22], fan: ['bn4fan', 'fan', 43], throw: ['bn4bomb', 'hold', 9] }[mode]; obj(api, e, { step(g) { g.draw = { key: att[0], seq: att[1], t: g.t, x, y, z: 0.1, flip: true }; return g.t < att[2]; } }); } // t3 2 records 3 / 0xF / 4
      h.draw = show ? { key: 'bn4megaman', seq, t: kk, x, y, z: 0, flip: true, pal: 0, shade: { add: [5, 5, 10] } } : null;
      return true;
    } });
    return st;
  }
  function tornado(x, y, s2) { // t3 0x31 (0x80D3130, Param 0xC0001): 12 frames, a hit every 4 (hit flags 1); on sand doubled, palette 2
    const R = P.replay.value; if (x < 0 || !standable(s, x, y)) return;
    const sand = panelType(s, x, y) === 'sand', d = pv(R.tornado, v) * (sand ? 2 : 1);
    obj(api, e, { step(h) { if (h.t % 4 === 0 && h.t < 12 && p.x === x && p.y === y && p.state !== 'vanish' && !(p.invuln > 0)) api.hitPlayerCells([[x, y]], d, { hitFlags: 1 }); h.draw = { key: 'bn4twister', seq: 'spin', t: h.t, x, y, z: 0, pal: sand ? 2 : 1 }; return h.t < 12; } });
  }
  function bomb(x, y) { // t3 8 kind 2 (0x80CE2B8): 4 px ahead, 48 up; 2.9 px a frame across, up 0x20666 less 0x2800 a frame; 40 frames; lands 3 panels on
    const R = P.replay.value, d = pv(R.bomb, v);
    let fx = x - 4 / PANEL, z = 48, vz = 2.025;
    obj(api, e, { step(h) { fx -= 2.9 / PANEL; vz -= 0.15625; z += vz;
      h.draw = { key: 'bn4bomb', seq: 'bomb', t: h.t, x: fx, y, z: Math.max(0, z), flip: true };
      if (h.t >= 39) { const cx = Math.round(fx); if (cx >= 0 && standable(s, cx, y)) { s.effects.push({ kind: 'blast', x: cx, y, t: 0 }); if (p.x === cx && p.y === y && p.state !== 'vanish') api.hitPlayerCells([[cx, y]], d); } return false; }
      return true; } });
  }
  function screens() { // t3 0x5B on game (3, 2) and (4, 2): column 3 pushes MegaMan back a panel (hit flags 0x20, region 4)
    if (s.efreeze) return;
    const S = P.screens.value;
    for (const k of [0, 1]) {
      const o = m.slots[k];
      if (o && o.hp > 0 && s.enemies.includes(o)) continue;
      if (o) { m.slots[k] = null; m.wait[k] = S.respawn[vi]; }
      if (m.started && --m.wait[k] > 0) continue;
      m.slots[k] = screen(k, !m.started);
    }
    m.started = true;
  }
  function screen(k, first) {
    const S = P.screens.value, x = 2 + k, y = 1;
    if ([0, 1, 2].some(r => (p.x === x && p.y === r) || s.enemies.some(o => o.hp > 0 && o.kind === 'navi' && o.x === x && o.y === r))) return null; // 0x80D8EDC: a character in its column → gone at once (and the respawn timer runs again)
    let t = 0, near = 0;
    return body(api, e, { sprite: 'videoman', anim: first ? (k ? 'screen4' : 'screen3') : 'screenIn', hp: 1, noHp: true, x, y, drawX: x, drawY: y, palette: 0, cells: [[x, 0], [x, 1], [x, 2]], passable: true, stepFn(h) { // its collision region 4 is the whole column; it doesn't block (no panel flags), it pushes
      t++;
      if (h.anim === 'screenIn' && h.animT >= 7) { h.anim = k ? 'screen4' : 'screen3'; h.animT = 0; }
      const live = h.anim !== 'screenIn';
      const there = [0, 1, 2].some(r => (p.x === x && p.y === r) || s.enemies.some(o => o.hp > 0 && o.kind === 'navi' && o.x === x && o.y === r));
      if (live && there) { if (++near >= S.stay) return false; } // 0x80D8E80: a character in its column for 30 frames breaks it
      if (live && p.x === x && api.side(x, p.y) === 'p' && !p.slide && (p.state === 'idle' || p.state === 'appear')) { const bx = x - 1; if (bx >= 0 && standable(s, bx, p.y) && !api.at(bx, p.y)) p.slide = [-1, 0]; } // hit flags 0x20 → 0x800ACDC entry 3: one panel back
      return true;
    } });
  }
}


// ======================= HeelNavi / HeelNaviX =======================
// BN4's two "HealNavi" sets (names by the owner): HeelNavi t1 0x35 (AI list 0x80C4048: 8 move, 9 sword, 0xA throw) and
// HeelNaviX t1 0x1C (AI list 0x80BB6E0: also 0xB summon, and it keeps to its back column). Both use MegaMan's chip
// attachments: the sword blade (t3 2 record 3) and a bomb in hand (record 4 / 0x2A).
function heelnavi(e, api) {
  const X = e.family === 'HeelNaviX', N = e.family === 'NormalNavi', P = NAVI_AI[e.family], s = api.s, p = s.player, v = e.variant, m = e.mem, vi = Math.min(v, 3);
  const A = n => N ? ({ sword: 'slash', land: 'appear' }[n] || n) : n; // BN4 NormalNavi's sprite 8/0x11 numbers its poses differently
  // F104 (21 Dec 2026): no facesLeft for NormalNavi — set here, it switched the enemy-side mirror off once the AI ran, and the
  // CPU NormalNavi turned to face right (away from MegaMan). Its sprite faces right like every Navi's; the enemy side mirrors it.
  m.a ??= 0; m.b ??= 0; m.k ??= 0; m.slots = (m.slots || []).filter(o => o.hp > 0 && s.enemies.includes(o));
  const dazed4 = () => e.blind > 0 || e.confused > 0; // 0xA000
  const fxAt = (seq, x, y, z) => obj(api, e, { t: 0, step(h) { h.draw = { key: 'bn4warp', seq, x, y, z }; return h.t < 8; } });
  const wait = (n, anim = 'idle') => { setAnim(e, anim); go(e, 'idle', null); e.think = n; };
  const tele = (dest, after) => { // effect 0x14 at the target 22 up, 3; effect 0x13 16 up where it was, the move, animation 5, 3
    if (e.immobile > 0) return wait(20); // 0x800AD2A
    m.dest = dest; m.after = after; fxAt('e14', dest[0], dest[1], 22); e.airborne = true; go(e, 'tele', null);
  };
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; if (e.anim === 'land') setAnim(e, 'idle'); return decide();
    case 'tele':
      if (e.stateT === 3) { fxAt('e13', e.x, e.y, 16); [e.x, e.y] = m.dest; e.drawX = e.x; e.drawY = e.y; setAnim(e, A('land')); }
      if (e.stateT >= 6) { e.airborne = false; return go(e, m.after, null); }
      return;
    case 'moved': { const M = P.move.value; let n = pv(M.after, v) + (dazed4() ? M.dazed : 0); if (X || N) n += M.jitter[rnd(api, 4)]; return wait(n, A('land')); }
    case 'sword': {
      const S = P.sword.value, t = e.stateT - S.ready, cd = S.len - t; // the game's countdown from 41
      if (t < 0) { if (t === -S.ready + 0) setAnim(e, A('land')); return; }
      if (t === 0) setAnim(e, A('sword'));
      if (cd === S.counterAt) counter(e, S.counter);
      if (cd === S.bladeAt) { m.blade = true; const me = m; obj(api, e, { step(g) { if (!me.blade) return false; g.draw = { key: 'bn4sword', seq: 'swing', t: g.t, x: e.drawX ?? e.x, y: e.drawY ?? e.y, z: 0.1, flip: true }; return true; } }); }
      if (cd === S.hitAt) {
        const fx = e.x - 1, cells = S.region.map(([dx, dy]) => [fx - dx, e.y + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2);
        api.hitPlayerCells(cells, pv(S.damage, v), { hitFlags: 3 }); snd(api, 0x8E);
        if (fx >= 0) obj(api, e, { step(h) { h.draw = { key: 'bn4slash', seq: X ? 'long3' : 'long', t: h.t, x: fx, y: e.y, z: 0, flip: true }; return h.t < 15; } });
      }
      if (cd < 0 && cd === -S.after) { m.blade = false; return wait(S.wait, A('land')); }
      return;
    }
    case 'throw': {
      const T = P.throw.value, t = e.stateT;
      if (t === 0) { setAnim(e, 'throw'); counter(e, T.counter); snd(api, 0x90); m.held = true; const me = m, seq = X ? 'hold4' : 'hold'; obj(api, e, { step(g) { if (!me.held) return false; g.draw = { key: 'bn4bomb', seq, t: g.t, x: e.drawX ?? e.x, y: e.drawY ?? e.y, z: 0.1, flip: true }; return true; } }); }
      if (t === T.release) { m.held = false; bomb(); }
      if (t === T.len + T.after) return wait(T.wait);
      return;
    }
    case 'gun': { // NormalNavi 9 (0x80B5880): animation 8 with its Cannon (attachment record [0, 1, 2, 0][version]), sound 0x8C,
      // 15 frames, then the shot down its row (0x80CE80E: damage [20, 60, 100, 10]); then [50, 30, 20, 10] frames and 20 more
      const G = P.gun.value, t = e.stateT;
      if (t === 0) { setAnim(e, 'cannon'); snd(api, 0x8C); }
      if (t === G.aim && p.y === e.y && p.state !== 'vanish') { api.hitPlayerCells([[p.x, p.y]], pv(G.damage, v), { hitFlags: 3 }); s.effects.push({ kind: 'blast', x: p.x, y: p.y, t: 0 }); }
      if (t === G.aim + pv(G.after, v)) return wait(G.wait);
      return;
    }
    case 'summon': {
      const Z = P.summon.value, t = e.stateT;
      if (t === 0) { setAnim(e, 'summon'); counter(e, Z.counter); }
      if (t === Z.pose) summon();
      if (t >= Z.pose + Z.after) return wait(1);
      return;
    }
  }
  function decide() {
    if (X) { // 0x80BB784
      if (m.a < P.decision.value.movesTo) {
        m.a++;
        if (e.x === 5 && m.slots.length >= 2 && p.y !== e.y) { const W = P.wait.value; return wait(pv(W.time, v), m.slots.length ? 'taunt' : 'idle'); }
        return tele(moveDest(() => pick(own(api, e, (x, y) => x === 5 && !(x === e.x && y === e.y)), api)), 'moved'); // 0x80BB8A0: its back column
      }
      m.a = 0;
      if (m.b < 2) { m.b++; if (m.b === 1) { const t = swordSpot(); return t ? tele(t, 'sword') : undefined; } return tele(throwSpot(), 'throw'); }
      m.b = 0; return go(e, 'summon', null);
    }
    if (N) { // 0x80B5100: moves until its count reaches [4, 3, 2, 4][version]; then in MegaMan's row → the gun (9), else a sword
      // where it can stand in front of him on RNG & 15 ≥ 8 (0xA), else a throw on RNG & 15 ≥ 4 (0xB); the count then drops by
      // [2, 2, 1, 2]. (Its chip states, 0x80B53DA, and the Blind / Confused branches are not decoded.)
      const D = P.decision.value;
      if (m.a < pv(D.movesTo, v)) { m.a++; return tele(moveDest(() => pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api)), 'moved'); }
      m.a -= pv(D.drop, v);
      if (p.y === e.y) return go(e, 'gun', null);
      const r = rnd(api, 16), t = swordSpot();
      if (t && r >= 8) return tele(t, 'sword');
      if (r >= 4) return tele(throwSpot(), 'throw');
      return tele(moveDest(() => pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api)), 'moved');
    }
    const D = P.decision.value; // 0x80C40B8
    if (m.a < D.movesTo) { m.a += D.steps[rnd(api, 4)]; return tele(moveDest(() => { const o = own(api, e, (x, y) => y !== e.y); return pick(o.length ? o : own(api, e, (x, y) => y === e.y && x !== e.x), api); }), 'moved'); } // 0x80B552A
    m.a = 0;
    if (m.b < 2) { m.b++; return tele(throwSpot(), 'throw'); }
    m.b = 0; const t = swordSpot(); return t ? tele(t, 'sword') : undefined;
  }
  function moveDest(normal) {
    if (e.immobile > 0) return [e.x, e.y]; // flag 0x4000: in place
    const d = dazed4() ? pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api) : normal(); // 0x80B56A4
    return d || [e.x, e.y];
  }
  function swordSpot() { // 0x80BB8FC: the free panel in front of MegaMan (the closest in his row whose panel ahead holds him); Blind / Confused: any own panel
    if (dazed4()) return pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api);
    const x = p.x + 1, y = p.y; return x <= 5 && standable(s, x, y) && (!api.at(x, y) || api.at(x, y) === e) && !fieldObject(api, x, y) ? [x, y] : null;
  }
  function throwSpot() { return e.immobile > 0 ? [e.x, e.y] : pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api) || [e.x, e.y]; } // 0x80B56A4
  function bomb() { // 0x80D3A3C (BN6 sub_80CAB28): t3 0x35, the MiniBomb arc from 4 px ahead and 48 up, 40 frames, to MegaMan's panel
    const T = P.throw.value, d = pv(T.damage, v);
    let tx = p.x, ty = p.y; if (dazed4()) { const any = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p') any.push([x, y]); [tx, ty] = pick(any, api) || [tx, ty]; } // 0x80B9232
    const x0 = e.x - 4 / PANEL, y0 = e.y, F = T.flight, hits = T.kind === 2 ? 3 : 1;
    obj(api, e, { step(h) {
      if (h.t < F) { const k = h.t / F; h.draw = { key: 'bn4bomb', seq: 'bomb', t: h.t, x: x0 + (tx - x0) * k, y: y0 + (ty - y0) * k, z: 48 * (1 - k) + 64 * k * (1 - k), flip: true }; return true; }
      h.draw = null; const n = h.t - F;
      if (n % 7 === 0 && n / 7 < hits) { if (standable(s, tx, ty)) { s.effects.push({ kind: 'blast', x: tx, y: ty, t: 0 }); if (p.x === tx && p.y === ty && p.state !== 'vanish') api.hitPlayerCells([[tx, ty]], d); } }
      return n < 7 * (hits - 1);
    } });
  }
  function summon() { // 0x80BBFDA
    const Z = P.summon.value; if (m.slots.length >= Z.most[vi]) return;
    const list = Z.lists[vi];
    for (let i = 0; i < 3; i++) { const id = list[m.k]; m.k = (m.k + 1) % 3; if (m.slots.some(o => o.enemyId === id)) continue;
      const at = pick(own(api, e, (x, y) => !(x === e.x && y === e.y)), api); if (!at) return;
      const o = summonVirus(api, id, at[0], at[1]); if (o) { o.enemyId = id; m.slots.push(o); snd(api, 0xCE); } return; }
  }
}


// ======================= Duo =======================
// t1 0x2A (0x80C03F4), sprite 8/0x18 (SP palette 0xA), AI list 0x80C04F8: 7 wait, 8 move a row (0x80C0658), 9 combo, 0xA laser,
// 0xB hand slam, 0xC fist rain, 0xD palm sweeps, 0xE big strike. He stands two columns wide (BN5 columns 5–6 reserved); his hand (t3 0x61,
// animation 3) rests on him and leaves for 0xB–0xD.
// Decision 0x80C05A0: moves until 2 steps (1 or 2 a move), then a combo (or, in the middle row with 6 in 16, the laser) and with 6 in 16
// the hand slam after it; after 3 rounds: palm sweeps (twice), then the fist rain, or at half HP or less the big strike (10 in 16).
// Combos (0x80C06B8, shuffled): three of the words at 0x80C06FC by version (half HP: the second set), each a list of up to 3 parts:
// 0 missile down MegaMan's row, 1 / 2 missiles down the other rows, 3 the spike ball (40 HP); a part every 20 frames.
const DUO_W = [[3, 0, 4], [3, 4], [0, 1, 2], [0, 3], [3, 0, 1], [3, 0, 3], [0, 3, 1], [3, 3, 0]];
const DUO_SETS = [[[0, 1, 2], [0, 2, 4], [0, 2, 6], [4, 5, 6]], [[1, 2, 3], [2, 3, 4], [4, 6, 7], [5, 6, 7]]];
const DUO = { missile: [50, 100, 150, 200], hit: [100, 200, 300, 400], ball: [1.5, 2, 3, 4] };
function duo(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 3), m = e.mem, H = DUO.hit[v];
  if (!m.init) { m.init = true; e.x = e.drawX = 4; m.wait = 30; m.c8 = 0; m.c9 = 0; m.ca = 0; m.half = false; m.hand = { x: e.x, y: e.y, z: 0, seq: 'palm', on: true };
    obj(api, e, { t: 0, step(h) { if (e.hp <= 0) return false; const a = m.hand; if (a.on) { a.x = e.drawX ?? e.x; a.y = e.drawY ?? e.y; a.z = 0; } h.draw = a.hide ? null : { key: 'duo', seq: a.seq, t: h.t, x: a.x, y: a.y, z: a.z, flip: true, pal: e.palette }; return true; } });
    shuffle();
  }
  function shuffle() { const set = DUO_SETS[m.half ? 1 : 0][v].map(i => DUO_W[i]); for (let i = set.length - 1; i > 0; i--) { const j = rnd(api, i + 1); [set[i], set[j]] = [set[j], set[i]]; } m.combos = set; m.ci = 0; }
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (m.wait > 0) { m.wait--; return; }
      if (!m.half && e.hp * 2 <= e.maxHp) { m.half = true; shuffle(); }
      if (m.c9 < 3) {
        if (m.c8 < 2) { m.c8 += 1 + rnd(api, 2); return go(e, 'move', null); }
        m.c9++; m.c8 = 0; m.slam = rnd(api, 16) >= 10;
        return go(e, e.y === 1 && rnd(api, 16) >= 10 ? 'laser' : 'combo', null);
      }
      m.c9 = 0;
      if (m.ca < 2) { m.ca++; return go(e, 'sweep', null); }
      m.ca = 0; return go(e, e.hp * 2 <= e.maxHp && rnd(api, 16) < 10 ? 'strike' : 'rain', null);
    }
    case 'move': { // 8: a row up or down (0x800F83C, table 0x80C069C)
      const t = e.stateT;
      if (t === 0) { const ys = [e.y - 1, e.y + 1].filter(y => y >= 0 && y <= 2); m.to = ys[rnd(api, ys.length)]; }
      if (t === 8) { e.y = e.drawY = m.to; }
      if (t >= 24) { m.wait = 10; go(e, 'idle', null); }
      return;
    }
    case 'combo': { // 9 (0x80C1106 → 0x80C0856): the next shuffled combo, a part every 20 frames, then 10
      const t = e.stateT, w = m.combos[m.ci % 3];
      if (t % 20 === 0 && t / 20 < w.length) part(w[t / 20]);
      if (t >= w.length * 20 + 10) { m.ci++; if (m.ci % 3 === 0) shuffle(); return m.slam ? go(e, 'slam', null) : (m.wait = 10, go(e, 'idle', null)); }
      return;
    }
    case 'laser': { // 0xA (0x80C0AE4): he fades (effect 0x14C, sound 0xA0) for 50, then the laser (t3 0x5E, animations 7–9) runs from the panel
      // ahead down his row, damage 0x80C0B9C 100 / 200 / 300 / 400; 150; back (effect 0x14D at 17 left)
      const t = e.stateT;
      if (t === 0) { snd(api, 0xA0); e.hidden = true; e.airborne = true; m.hand.hide = true; }
      if (t >= 50 && t < 200) { const seq = t < 58 ? 'laserStart' : t > 190 ? 'laserThin' : 'laser'; for (let x = e.x - 1; x >= 0; x--) s.effects.push({ kind: 'bfx', key: 'duo', seq, x, y: e.y, z: 20, t: t - 50, life: 1, flip: true, pal: e.palette }); if (t >= 52 && t < 190) api.hitPlayerCells([0, 1, 2, 3].filter(x => x < e.x).map(x => [x, e.y]), H); }
      if (t === 200) { e.hidden = false; e.airborne = false; m.hand.hide = false; }
      if (t >= 230) { m.wait = 10; go(e, 'idle', null); }
      return;
    }
    case 'slam': case 'slam2': { // 0xB (0x80C0DAC): the hand leaves (0x80D9A70); a 2×2 block holding MegaMan (0x80C3024: his panel minus 0 / 1 each way)
      // flashes 30 of 46; the slam (t3 0x62, damage 0x80C0EDC); 67; at half HP or less a second slam; the hand returns
      const t = e.stateT;
      if (t === 0) { m.hand.on = false; const bx = Math.max(0, Math.min(1, p.x - rnd(api, 2))), by = Math.max(0, Math.min(1, p.y - rnd(api, 2))); m.blk = [[bx, by], [bx + 1, by], [bx, by + 1], [bx + 1, by + 1]]; m.hand.x = bx + 0.5; m.hand.y = by + 0.5; m.hand.z = 80; m.hand.seq = 'palm'; }
      e.highlight = t >= 16 && t < 46 && (t & 4) ? [m.blk] : null;
      if (t > 30 && t < 46) m.hand.z = 80 - (t - 30) * 5;
      if (t === 46) { m.hand.z = 0; s.effects.push({ kind: 'shake', t: 0, life: 20 }); snd(api, 0x9C); }
      if (t >= 46 && t < 52) api.hitPlayerCells(m.blk, H);
      if (t === 46 + 67) { if (e.state === 'slam' && e.hp * 2 <= e.maxHp) return go(e, 'slam2', null); m.hand.on = true; }
      if (t >= 46 + 67 + 36) { m.wait = 10; go(e, 'idle', null); }
      return;
    }
    case 'sweep': { // 0xD (0x80C0F34): the hand leaves; BN columns 1–2 flash (0x80C0770) 30 of 46, the palm strikes them (0x80D9E9A, damage
      // 0x80C07D8); columns 2–3 flash 30 of 54 and are struck; 54; the hand returns
      const t = e.stateT;
      if (t === 0) m.hand.on = false;
      const A = [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]], B = A.map(([x, y]) => [x + 1, y]);
      e.highlight = t >= 16 && t < 46 && (t & 4) ? [A] : t >= 70 && t < 100 && (t & 4) ? [B] : null;
      if (t === 40) { m.hand.x = 0.5; m.hand.y = 1; m.hand.z = 30; }
      if (t === 46) { s.effects.push({ kind: 'shake', t: 0, life: 15 }); m.hand.z = 0; }
      if (t >= 46 && t < 52) api.hitPlayerCells(A, H);
      if (t === 94) { m.hand.x = 1.5; m.hand.z = 30; }
      if (t === 100) { s.effects.push({ kind: 'shake', t: 0, life: 15 }); m.hand.z = 0; }
      if (t >= 100 && t < 106) api.hitPlayerCells(B, H);
      if (t === 154) m.hand.on = true;
      if (t >= 154 + 36) { m.wait = 10; go(e, 'idle', null); }
      return;
    }
    case 'rain': { // 0xC (0x80C0FF6): the hand leaves, 46; MegaMan's 9 panels (0x80C1068) shuffled; each flashes 10, then a fist drops on it
      // (sub_80DBE82, damage 0x80C10EC); 24, 136; the hand returns
      const t = e.stateT;
      if (t === 0) { m.hand.hide = true; m.order = []; for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) m.order.push([x, y]); for (let i = 8; i > 0; i--) { const j = rnd(api, i + 1); [m.order[i], m.order[j]] = [m.order[j], m.order[i]]; } }
      if (t >= 46 && t < 46 + 90) { const k = Math.floor((t - 46) / 10), f = (t - 46) % 10, c = m.order[k]; e.highlight = (f & 4) ? null : [[c]]; if (f === 9) fist(c[0], c[1]); }
      if (t === 46 + 90) e.highlight = null;
      if (t === 46 + 90 + 24 + 136) m.hand.hide = false;
      if (t >= 46 + 90 + 24 + 136 + 36) { m.wait = 10; go(e, 'idle', null); }
      return;
    }
    case 'strike': { // 0xE (0x80C0C1C): animation 1, sound 0x155; effects build up (0x80C0D30) about 40 frames, then a hit two panels ahead
      // in his row (t3 3 via 0x80CD7E2, damage 0x80C0D24) with a shake (2, 32) — app: along his row through MegaMan's area
      const t = e.stateT;
      if (t === 0) { setAnim(e, 'charge'); snd(api, 0x155); }
      if (t === 40) { setAnim(e, 'idle'); s.effects.push({ kind: 'shake', t: 0, life: 32 }); for (let x = 0; x <= 2; x++) s.effects.push({ kind: 'bfx', key: 'duo', seq: 'shock', x, y: e.y, z: 0, t: 0, life: 20, flip: true }); }
      if (t >= 40 && t < 46) api.hitPlayerCells([[0, e.y], [1, e.y], [2, e.y]], H);
      if (t >= 40 + 54) { m.wait = 10; go(e, 'idle', null); }
      return;
    }
  }
  function part(k) {
    if (k <= 2) { // t3 0x68 (animation 4): a missile down a row — 0 MegaMan's, 1 / 2 the other two (0x800A17A, shuffled)
      if (k === 0) { m.rows = [0, 1, 2].filter(y => y !== p.y); if (rnd(api, 2)) m.rows.reverse(); }
      const y = k === 0 ? p.y : m.rows[k - 1]; let fx = e.x - 1; snd(api, 0xC5);
      obj(api, e, { t: 0, step(h) { fx -= 0.15; const c = Math.round(fx); h.draw = { key: 'duo', seq: 'missile', t: h.t, x: fx, y, z: 24, flip: true }; if (c < 0) return false; if (c === p.x && y === p.y) { api.hitPlayerCells([[c, y]], DUO.missile[v]); s.effects.push({ kind: 'blast', x: c, y, t: 0 }); return false; } return true; } });
      return;
    }
    // 3: t3 0x69 the spike ball (40 HP, sound 0x152): rolls from the panel ahead along the row at 0x80DA934 (1.5 / 2 / 3 / 4 px a frame); row by
    // Duo's (middle: either, bottom: up, top: down — candidate)
    const y = e.y === 1 ? rnd(api, 2) * 2 : e.y === 2 ? 1 : 1; snd(api, 0x152);
    body(api, e, { sprite: 'bn4duoball', anim: 'roll', hp: 40, noHp: true, palette: 4, x: e.x - 1, y, drawX: e.x - 1, drawY: y, fx: e.x - 1, stepFn(h) {
      h.fx -= DUO.ball[v] / 40; const c = Math.round(h.fx); if (h.fx < -1) return false;
      if (c === p.x && y === p.y) { api.hitPlayerCells([[c, y]], DUO.missile[v]); return false; }
      h.drawX = h.fx; h.x = Math.max(0, Math.min(5, c)); return true; } });
  }
  function fist(x, y) { let k = 0; obj(api, e, { t: 0, step(h) { k++; h.draw = { key: 'duo', seq: k < 8 ? 'fistDrop' : 'shock', t: k, x, y, z: Math.max(0, 64 - k * 8), flip: true, pal: e.palette }; if (k === 8) { s.effects.push({ kind: 'shake', t: 0, life: 8 }); } if (k >= 8 && k < 12) api.hitPlayerCells([[x, y]], H); return k < 20; } }); }
}

export const BN4_BEHAVIOUR = { Duo: duo, Roll: roll, GutsMan: gutsman, WindMan: windman, FireMan: fireman, ThunderMan: thunderman, MetalMan: metalman, JunkMan: junkman, AquaMan: aquaman, WoodMan: woodman, TopMan: topman, BurnerMan: burnerman, ColdMan: coldman, SparkMan: sparkman, LaserMan: laserman, KendoMan: kendoman, VideoMan: videoman, HeelNavi: heelnavi, NormalNavi: heelnavi, HeelNaviX: heelnavi };
