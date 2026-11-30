// CPU Navis from BN5 (numbers from data/bn5-navis.mjs, read from the ROMs; AI values in data/rules.mjs NAVI_AI, each
// tagged). BN5 has no public disassembly: the routines were read with tools/re (documentation/audit/2026-11-30-bn5-navi-ai.md).
// App panels: x 0–5, y 0–2 (ROM x 1–6, y 1–3).
import BN5 from '../../data/bn5-navis.mjs';
import { NAVI_AI } from '../../data/rules.mjs';
import { standable } from './panels.mjs';

export const BN5_NAVIS = ['GyroMan'];
export const BN5_SPRITE = { GyroMan: 'gyroman' };
export const bn5Stats = navi => BN5.navis[navi];

const pv = (param, v) => Array.isArray(param) ? param[Math.min(v, param.length - 1)] : param;
const rnd = (api, n) => Math.floor(api.rng() * n);
const pick = (list, api) => list.length ? list[rnd(api, list.length)] : null;
const PANEL = 40; // px a column

function setAnim(e, anim) { e.anim = anim; e.animT = 0; }
function go(e, state, anim) { e.state = state; e.stateT = -1; if (anim) setAnim(e, anim); } // stateT -1: the next frame is the state's frame 0
const counter = (e, n) => { e.counterT = n; }; // object_setCounterTime

// A short-lived object of a Navi's attack: steps itself each frame (engine hazard kind 'fn'), drawn from `draw`.
function obj(api, e, o) { api.s.hazards.push({ kind: 'fn', owner: e.id, t: 0, ...o }); }

function freePanels(e, api, cols = [3, 4, 5]) {
  const out = [];
  for (const x of cols) for (let y = 0; y < 3; y++) { const o = api.at(x, y); if (!o || o === e) out.push([x, y]); }
  return out;
}

// ======================= GyroMan =======================
// AI table 0x80F3F5C: 7 move, 8 propeller, 9 wind, 0xA bomb run, 0xB gunship.
function gyroman(e, api) {
  const P = NAVI_AI.GyroMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const [VAN, APP] = P.warpTicks.value, dmg = k => pv(P.damage.value[k], v);
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const warp = (dest, after) => { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); };
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'vanish':
      if (e.stateT >= VAN) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); }
      return;
    case 'appear':
      if (e.stateT < APP) return;
      if (e.after === 'move') return go(e, 'movewait', 'idle');
      return go(e, e.after, null);
    case 'movewait': if (e.stateT >= e.moveWait) go(e, 'watch', null); return; // the move's own end wait (0x80F4314)
    case 'watch': // state 8: a short look along his row
      if (p.y === e.y && p.state !== 'vanish') { m.watch = 0; return go(e, 'gunup', 'transform'); }
      if (--m.watch <= 0) { go(e, 'idle', 'idle'); e.think = 1; }
      return;
    // ---- 8: propeller thrown along his row
    case 'propeller':
      if (e.stateT === 0) { setAnim(e, 'throw'); counter(e, 10); }
      if (e.stateT === P.propeller.value.throwAnim) {
        const sp = pv(P.propeller.value.speed, v), y = e.y, x0 = e.x - 0.4, dmgP = dmg('propeller');
        obj(api, e, { fx: x0, y, hit: false, step(h) { h.fx -= sp / PANEL; const x = Math.round(h.fx); if (!h.hit && x === p.x && y === p.y) { h.hit = true; api.hitPlayerCells([[p.x, p.y]], dmgP); } h.draw = { key: 'bn5propeller', seq: 'spin', x: h.fx, y, z: P.propeller.value.z, flip: true }; return h.fx > -1; } });
        m.throws = (m.throws || 0) + 1;
      }
      if (e.stateT === P.propeller.value.throwAnim + 10) {
        if (v >= P.propeller.value.twiceFrom && m.throws < 2) { go(e, 'propwait', 'idle'); return; }
        m.throws = 0; done(pv(P.propeller.value.wait, v));
      }
      return;
    case 'propwait':
      if (e.stateT >= P.propeller.value.between) warp(propellerPanel(), 'propeller');
      return;
    // ---- 9: wind from the panel in front, three bursts over the three panels ahead
    case 'wind': {
      const W = P.wind.value;
      if (e.stateT === 0) { setAnim(e, 'aim'); counter(e, 0x14); }
      if (e.stateT === W.charge) obj(api, e, { x: e.x - 1, y: e.y, step(h) {
        const k = h.t / W.gap;
        if (Number.isInteger(k) && k < 3) api.hitPlayerCells(W.pulses[k].map((on, i) => on ? [h.x - i, h.y] : null).filter(Boolean), dmg('wind'));
        h.draw = { key: 'bn5tornado', seq: 'spin', x: h.x, y: h.y, z: -15, dx: -38, flip: true };
        return h.t < W.gap * 3; } });
      if (e.stateT === W.charge + W.after) setAnim(e, 'idle');
      if (e.stateT >= W.charge + W.after + W.end) done(1);
      return;
    }
    // ---- 0xA: gunship bomb run along the middle row
    case 'bombup':
      if (e.stateT === 0) { setAnim(e, 'transform'); e.airborne = true; } // collision region off
      if (e.stateT >= P.bombRun.value.transform) { e.fx = e.x; m.lastCol = e.x; go(e, 'bombfly', 'heli'); }
      return;
    case 'bombfly': {
      e.fx -= pv(P.bombRun.value.speed, v) / PANEL; e.drawX = e.fx; e.airborne = true;
      const col = Math.round(e.fx);
      if (col !== m.lastCol && col >= 0) { m.lastCol = col; if (api.side(col, e.y) === 'p') dropBombs(col); }
      if (e.fx < -1) { [e.x, e.y] = [e.homeX, e.homeY]; e.drawX = e.x; e.drawY = e.y; e.airborne = false; go(e, 'bombend', 'idle'); }
      return;
    }
    case 'bombend': if (e.stateT >= P.bombRun.value.end) done(1); return;
    // ---- 0xB: gunship over his panel, three shots at MegaMan's panel
    case 'gunup': {
      const G = P.gun.value;
      if (e.stateT === 0) { e.target = [p.x, p.y]; e.airborne = true; }
      const t = e.stateT - G.transform;
      if (t === 0) setAnim(e, 'helifire');
      if (t >= 0 && t < G.shots * G.gap && t % G.gap === 0) {
        const [tx, ty] = e.target, d = dmg('gun');
        obj(api, e, { lit: [[tx, ty]], step(h) { if (h.t === 0) api.hitPlayerCells([[tx, ty]], d); h.draw = { key: 'bn5gunspark', seq: 'spark', x: tx, y: ty, z: 8 }; return h.t < 10; } });
      }
      if (t === G.shots * G.gap) setAnim(e, 'heli');
      if (t === G.shots * G.gap + G.hover) setAnim(e, 'untransform');
      if (t >= G.shots * G.gap + G.hover + G.back) { e.airborne = false; done(1); }
      return;
    }
  }

  function decide() {
    if (m.state4) { // state 4
      m.state4 = false;
      if ((m.c5 || 0) < 3) {
        m.c5 = (m.c5 || 0) + 1;
        if (rnd(api, 16) < 10) { m.throws = 0; return warp(propellerPanel(), 'propeller'); }
        return warp(windPanel(), 'wind');
      }
      m.c5 = 0; e.homeX = e.x; e.homeY = e.y;
      const [hx, hy] = P.bombRun.value.from, o = api.at(hx, hy);
      if (!o || o === e) { e.homeX = hx; e.homeY = hy; }
      return warp([e.homeX, e.homeY], 'bombup');
    }
    if ((m.c4 || 0) >= 5) { m.c4 = 0; m.state4 = true; return decide(); }
    m.c4 = (m.c4 || 0) + 1 + rnd(api, 2);
    const W = P.moveWait.value;
    e.moveWait = (rnd(api, 2) ? W.short : W.long)[Math.min(v, 3)];
    m.watch = pv(P.watch.value, v);
    const dest = pick(freePanels(e, api), api) || [e.x, e.y];
    warp(dest, 'move');
  }
  function propellerPanel() { return pick(freePanels(e, api, [4, 5]), api) || [e.x, e.y]; } // 0x80F4B3A: his back two columns
  function windPanel() { // 0x80F4BC0: the nearest free panel in MegaMan's row, else any
    const row = freePanels(e, api).filter(([, y]) => y === p.y).sort((a, b) => a[0] - b[0]);
    return row[0] || pick(freePanels(e, api), api) || [e.x, e.y];
  }
  function dropBombs(col) { // 0x80F4C18
    const [one, two] = P.bombRun.value.odds, r = rnd(api, 32), rows = [];
    const pair = [[1, 2], [0, 2], [0, 1]]; // table 0x80F4CE4 (ROM rows 2,3 / 1,3 / 1,2)
    if (r <= one) rows.push(col === p.x ? p.y : rnd(api, 3));
    else if (r <= two) { if (col === p.x) rows.push(p.y, pair[p.y][rnd(api, 2)]); else rows.push(...pair[rnd(api, 3)]); }
    else rows.push(0, 1, 2);
    const B = P.bombRun.value, d = dmg('bomb');
    for (const y of rows) obj(api, e, { x: col, y, lit: [[col, y]], step(h) {
      const z = Math.max(0, B.z - 4 * h.t);
      if (h.t === B.fall) { if (standable(s, col, y)) { api.hitPlayerCells([[col, y]], d); s.effects.push({ kind: 'blast', x: col, y, t: 0 }); } }
      h.draw = h.t < B.fall ? { key: 'bn5bomb', seq: 'fall', x: col, y, z, flip: true } : null;
      if (h.t >= B.fall) h.lit = null;
      return h.t < B.fall + B.blast; } });
  }
}

export const BN5_BEHAVIOUR = { GyroMan: gyroman };
