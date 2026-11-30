// CPU Navis from BN4 (numbers from data/bn4-navis.mjs, read from the ROMs; AI values in data/rules.mjs NAVI_AI, each
// tagged). BN4 has no public disassembly: each boss Navi is its own t1 object, read with tools/re
// (documentation/audit/2026-11-30-bn4-navi-ai.md). App panels: x 0–5, y 0–2 (ROM x 1–6, y 1–3).
import BN4 from '../../data/bn4-navis.mjs';
import BN4V from '../../data/bn4-viruses.mjs';
import { NAVI_AI } from '../../data/rules.mjs';
import { standable } from './panels.mjs';
import { createVirus } from './viruses.mjs';

export const BN4_NAVIS = ['Roll'];
export const BN4_SPRITE = { Roll: 'roll' };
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

// A BN4 virus summoned by a Navi: its enemy number → family and version (data/bn4-viruses.mjs). Mettaur is kept as BN6's
// family (owner rule: newest game first), so BN4's Mettaurs run BN6's Mettaur AI with BN4's HP, damage and name.
function summonVirus(api, id, x, y) {
  for (const [family, f] of Object.entries(BN4V.families)) {
    const v = id - f.enemy; if (v < 0 || v > 5) continue;
    const st = f.variants[v];
    const e = family === 'Mettaur' ? Object.assign(createVirus('Mettaur', v >= 2 ? 1 : 0, x, y, 0), { name: st.name, hp: st.hp, maxHp: st.hp, damage: st.damage })
      : createVirus(family, v, x, y, 0);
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
      if (Number.isInteger(k) && k >= 0 && k < 3) api.hitPlayerCells([[e.x - (S.regions[k] === 3 ? 2 : 1), e.y]], pv(S.damage, v)); // t3 3, one frame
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
      if (c & 4) { const dx = (rnd(api, 32) - 15) / PANEL, dz = rnd(api, 32) - 15, fl = rnd(api, 4) & 1;
        spawn({ step(g) { g.draw = { key: 'bn4sparkle', seq: 'sparkle', x: x0 + dx, y: y0, z: 24 + dz, flip: !!fl }; return g.t < 16; } }); }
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

export const BN4_BEHAVIOUR = { Roll: roll };
