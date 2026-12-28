// CPU Navis from BN5 (numbers from data/bn5-navis.mjs, read from the ROMs; AI values in data/rules.mjs NAVI_AI, each
// tagged). BN5 has no public disassembly: the routines were read with tools/re (documentation/audit/2026-11-30-bn5-navi-ai.md).
// App panels: x 0–5, y 0–2 (ROM x 1–6, y 1–3).
import BN5 from '../../data/bn5-navis.mjs';
import { NAVI_AI, GRAB } from '../../data/rules.mjs';
const GRAB_RETURN = GRAB.returnTicks.value;
import { standable, crackPanel } from './panels.mjs';

export const BN5_NAVIS = ['GyroMan', 'SearchMan', 'NapalmMan', 'MagnetMan', 'Meddy', 'ShadowMan', 'NumberMan', 'KnightMan', 'ToadMan', 'ShadeMan', 'BlizzardMan', 'CloudMan', 'CosmoMan', 'LarkMan', 'GridMan', 'NebulaGrey'];
export const BN5_SPRITE = { NebulaGrey: 'nebulagrey', GridMan: 'gridman', LarkMan: 'larkman', CosmoMan: 'cosmoman', CloudMan: 'cloudman', BlizzardMan: 'blizzardman', ShadeMan: 'shademan', ToadMan: 'toadman', KnightMan: 'knightman', NumberMan: 'numberman', GyroMan: 'gyroman', SearchMan: 'searchman', NapalmMan: 'napalmman', MagnetMan: 'magnetman', Meddy: 'meddy', ShadowMan: 'shadowman' };
export const bn5Stats = navi => BN5.navis[navi];

const pv = (param, v) => Array.isArray(param) ? param[Math.min(v, param.length - 1)] : param;
const rnd = (api, n) => Math.floor(api.rng() * n);
const snd = (api, id) => api.sound(id, 'bn5'); // a BN5 sound effect at the frame its code plays it (src/ui/audio.mjs)
const pick = (list, api) => list.length ? list[rnd(api, list.length)] : null;
const PANEL = 40; // px a column

function setAnim(e, anim) { e.anim = anim; e.animT = 0; }
function go(e, state, anim) { e.state = state; e.stateT = -1; if (anim) setAnim(e, anim); } // stateT -1: the next frame is the state's frame 0
const counter = (e, n) => { e.counterT = n; }; // object_setCounterTime
const dazed = e => e.blind > 0 || e.confused > 0; // object flags 0xA000 (Blind | Confused): the BN5 Navis wait longer

// A short-lived object of a Navi's attack: steps itself each frame (engine hazard kind 'fn'), drawn from `draw`.
function obj(api, e, o) { (api.s.spawning || api.s.hazards).push({ kind: 'fn', owner: e.id, t: 0, ...o }); } // during the hazard pass: after it

// An attack object MegaMan can shoot (it has HP in the game): an enemy of kind 'coil' stepping itself; hp 0 removes it.
function body(api, e, o) {
  return api.addEnemy({ kind: 'coil', family: 'NaviObject', name: '', owner: e.id, palette: 0, state: 'idle', stateT: 0, animT: 0, flash: 0, discharge: 0, flip: true, z: 0, ...o, maxHp: o.hp });
}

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
        const sp = pv(P.propeller.value.speed, v), y = e.y, x0 = e.x - 0.4, dmgP = dmg('propeller'); snd(api, 0x102); // 0x80F4474
        obj(api, e, { fx: x0, y, hit: false, step(h) { h.fx -= sp / PANEL; const x = Math.round(h.fx); if (!h.hit && x === p.x && y === p.y) { h.hit = true; api.hitPlayerCells([[p.x, p.y]], dmgP); } h.draw = { key: 'bn5propeller', seq: 'spin', x: h.fx, y, z: P.propeller.value.z, flip: true }; return h.fx > -1; } });
        m.throws = (m.throws || 0) + 1;
      }
      if (e.stateT === P.propeller.value.throwAnim + 10) {
        if (v >= P.propeller.value.twiceFrom && m.throws < 2) { go(e, 'propwait', 'idle'); return; }
        m.throws = 0; done(pv(P.propeller.value.wait, v) + (dazed(e) ? 20 : 0));
      }
      return;
    case 'propwait':
      if (e.stateT >= P.propeller.value.between) warp(propellerPanel(), 'propeller');
      return;
    // ---- 9: wind from the panel in front, three bursts over the three panels ahead
    case 'wind': {
      const W = P.wind.value;
      if (e.stateT === 0) { setAnim(e, 'aim'); counter(e, 0x14); }
      if (e.stateT === W.charge) snd(api, 0x103); // 0x80F464E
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
      if (e.stateT === 0) { setAnim(e, 'transform'); e.airborne = true; snd(api, 0x14C); } // collision region off; sound 0x14C (0x80F47CE)
      if (e.stateT >= P.bombRun.value.transform) { e.fx = e.x; m.lastCol = e.x; go(e, 'bombfly', 'heli'); snd(api, 0x104); } // 0x80F4800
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
        const [tx, ty] = e.target, d = dmg('gun'); snd(api, 0xB9); // 0x80F4A24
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
    e.moveWait = (rnd(api, 2) ? W.short : W.long)[Math.min(v, 3)] + (dazed(e) ? 30 : 0);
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
    const B = P.bombRun.value, d = dmg('bomb'); snd(api, 0x105); // 0x80F4C1E
    for (const y of rows) obj(api, e, { x: col, y, lit: [[col, y]], step(h) {
      const z = Math.max(0, B.z - 4 * h.t);
      if (h.t === B.fall) { if (standable(s, col, y)) { api.hitPlayerCells([[col, y]], d); s.effects.push({ kind: 'blast', x: col, y, t: 0 }); snd(api, 0x70); } } // 0x80C7E3C
      h.draw = h.t < B.fall ? { key: 'bn5bomb', seq: 'fall', x: col, y, z, flip: true } : null;
      if (h.t >= B.fall) h.lit = null;
      return h.t < B.fall + B.blast; } });
  }
}


// ======================= SearchMan =======================
// AI table 0x80F4DD8: 7 move, 8 camouflage on / off, 9 rolling bombs, 0xA scope rifle, 0xB satellite.
function searchman(e, api) {
  const P = NAVI_AI.SearchMan, s = api.s, p = s.player, v = e.variant, m = e.mem, C = P.camo.value;
  const dmg = k => pv(P.damage.value[k], v);
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  if (m.timer > 0) m.timer--;
  if (m.hp0 !== undefined && e.hp < m.hp0 && m.camo) { m.camo = false; e.hidden = false; m.timer = C.afterHit; } // flinch routine 0x80F502C
  m.hp0 = e.hp;
  const warp = (dest, after) => { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); };
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'vanish': if (e.stateT >= 3) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); } return;
    case 'appear':
      if (e.stateT < 3) return;
      if (e.after === 'move') return done(m.moveWait);
      if (m.camo && !m.shown) { m.shown = true; e.hidden = false; snd(api, 0x94); return go(e, 'reveal', 'camoout'); } // animation 0x14, sound 0x94
      return go(e, e.after, null);
    case 'reveal': if (e.stateT >= C.rise) go(e, e.after, null); return;
    case 'camoout': if (e.stateT >= C.rise) done(1); return;
    case 'camoin':
      if (e.stateT >= C.sink) { e.hidden = true; done(1); }
      return;
    // ---- 9: three rolling bombs
    case 'bombs': {
      const B = P.bombs.value;
      if (e.stateT === B.ready) { setAnim(e, 'throw'); rollBomb(); snd(api, 0xB4); } // 0x80F547A
      if (e.stateT >= B.ready + B.throwAnim) {
        if (--m.rounds > 0) return warp(bombPanel(), 'bombs');
        return go(e, 'endwait', 'idle');
      }
      return;
    }
    case 'endwait': if (e.stateT >= P.bombs.value.end) afterAttack(); return;
    // ---- 0xA: scope on MegaMan's panel, three shots
    case 'scope': {
      const S = P.scope.value;
      if (e.stateT === 0) { setAnim(e, 'aim'); e.counterT = 0x10; snd(api, 0xBD); } // 0x80F565A
      if (e.stateT === S.ready) { m.target = [p.x, p.y]; const [tx, ty] = m.target; obj(api, e, { step(h) { h.draw = { key: 'bn5scope', seq: h.t < S.lock - 6 ? 'track' : 'lock', x: tx, y: ty, z: 12 }; return h.t < S.lock + S.shots * S.gap; } }); }
      const t = e.stateT - S.ready - S.lock;
      if (t === 0) setAnim(e, 'fire');
      if (t >= 0 && t < S.shots * S.gap && t % S.gap === 0) { snd(api, 0xB9); /* 0x80F56BE */ const [tx, ty] = m.target, d = dmg('scope'); obj(api, e, { lit: [[tx, ty]], step(h) { if (h.t === 0) api.hitPlayerCells([[tx, ty]], d); h.draw = { key: 'bn5scopehit', seq: 'hit', x: tx, y: ty, z: 10 }; return h.t < 8; } }); }
      if (t >= S.shots * S.gap + S.end) { setAnim(e, 'idle'); afterAttack(); }
      return;
    }
    // ---- 0xB: search square over MegaMan's area, then the satellite beam
    case 'search': {
      const T = P.satellite.value, k = Math.floor((e.stateT - T.ready) / T.step);
      if (e.stateT < T.ready) return;
      if (k >= T.path.length) { m.square = null; m.squareObj = false; return afterAttack(); }
      const [sx, sy] = T.path[k]; m.square = [sx, sy];
      if (!m.squareObj) { m.squareObj = true; obj(api, e, { step(h) { if (!m.square) return false; h.draw = { key: 'bn5search', seq: m.found ? 'lock' : 'scan', x: m.square[0], y: m.square[1], z: 10 }; return true; } }); }
      if (p.x === sx && p.y === sy) { m.found = true; m.target = [sx, sy]; return go(e, 'satellite', 'point'); }
      return;
    }
    case 'satellite': {
      const T = P.satellite.value, [tx, ty] = m.target, [a, b, c] = T.phases;
      if (e.stateT === T.found) {
        m.square = null; m.squareObj = false; m.found = false; const d = dmg('satellite'); snd(api, 0x10E); // 0x80F584E
        obj(api, e, { step(h) { const seq = h.t < a ? 'idle' : h.t < a + b ? 'charge' : h.t < a + b + c ? 'aim' : 'fire'; h.draw = { key: 'bn5satellite', seq, x: tx + T.behind, y: ty, dx: T.dx, flip: true };
          const f = h.t - a - b - c; if (f >= 0 && f < T.beam) { api.hitPlayerCells([[tx, ty]], d); h.beam = true; } return f < T.beam; } });
        obj(api, e, { step(h) { const f = h.t - a - b - c; h.draw = f >= 0 ? { key: 'bn5satbeam', seq: 'beam', x: tx, y: ty, flip: true } : null; return f < T.beam; } });
      }
      if (e.stateT >= T.found + T.end) { setAnim(e, 'idle'); afterAttack(); }
      return;
    }
  }

  function decide() {
    if (!(m.timer > 0)) { // state 0: the timer ran out — camouflage on, or off (attack 8 with +0xC 0 / 1)
      m.timer = C.period;
      if (!m.camo) { m.camo = true; snd(api, 0x110); return go(e, 'camoin', 'camoin'); } // 0x80F52D8: animation 0x13, sound 0x110
      m.camo = false; e.hidden = false; snd(api, 0x94); return go(e, 'camoout', 'camoout'); // 0x80F5306: animation 0x14, sound 0x94
    }
    m.shown = false;
    if ((m.c4 || 0) >= 4) { m.c4 = 0; m.found = false; return warp(pick(freePanels(e, api, [4, 5]), api) || [e.x, e.y], 'search'); }
    if ((m.c5 || 0) >= 2) { m.c4 = (m.c4 || 0) + 1; m.c5 = 0; return warp(pick(freePanels(e, api), api) || [e.x, e.y], 'scope'); }
    if ((m.c6 || 0) >= 6) { m.c5 = (m.c5 || 0) + 1 + rnd(api, 2); m.c6 = 0; m.rounds = P.bombs.value.rounds; return warp(bombPanel(), 'bombs'); }
    m.c6 = (m.c6 || 0) + 1;
    m.moveWait = pv(P.moveWait.value, v) + (dazed(e) ? 30 : 0);
    warp(pick(freePanels(e, api), api) || [e.x, e.y], 'move');
  }
  function afterAttack() { // state 0xC: camouflage again while the timer runs
    if (m.timer > 0 && m.camo) { m.shown = false; return go(e, 'camoin', 'camoin'); }
    m.camo = false; e.hidden = false; done(1);
  }
  function bombPanel() { // 0x80F5A28
    const free = freePanels(e, api), rows = rnd(api, 16) < 6 ? [p.y] : [p.y - 1, p.y + 1];
    return pick(free.filter(([, y]) => rows.includes(y)), api) || pick(free, api) || [e.x, e.y];
  }
  function rollBomb() { // t3 0xAA: 20 HP (0x80DB698), so it can be shot
    const B = P.bombs.value, sp = pv(B.speed, v) / PANEL, y = e.y, d = dmg('bomb');
    body(api, e, { sprite: 'bn5rollbomb', anim: 'sit', hp: P.bombs.value.hp, x: e.x, y, drawX: e.x, drawY: y, fx: e.x, phase: 'sit', t: 0, stepFn(h) {
      h.t++;
      if (h.phase === 'sit') { if (h.t >= B.hop) { h.phase = 'roll'; h.fx -= 1; h.anim = 'roll'; } }
      else if (h.phase === 'roll') {
        h.fx -= sp; const x = Math.round(h.fx);
        if (B.near.some(([dx, dy]) => x + dx === p.x && y + dy === p.y)) { h.phase = 'flash'; h.at = h.t; h.fx = x; }
        else if (h.fx < -0.6) return false;
      } else {
        h.hidden = !!((h.t - h.at) & 4);
        if (h.t - h.at >= B.flash) {
          const x = Math.round(h.fx), cells = B.blast.map(([dx, dy]) => [x + dx, y + dy]).filter(([cx, cy]) => cx >= 0 && cx <= 5 && cy >= 0 && cy <= 2 && standable(s, cx, cy));
          api.hitPlayerCells(cells, d); for (const [cx, cy] of cells) s.effects.push({ kind: 'blast', x: cx, y: cy, t: 0 }); snd(api, 0x70); // 0x80DB844
          return false;
        }
      }
      h.drawX = h.fx; h.x = Math.max(0, Math.min(5, Math.round(h.fx)));
      return true; } });
  }
}

// ======================= NapalmMan =======================
// AI table 0x80F5C84: 7 move, 8 napalm bombs, 9 crosshair and shell.
function napalmman(e, api) {
  const P = NAVI_AI.NapalmMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const dmg = k => pv(P.damage.value[k], v);
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const warp = (dest, after) => { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); };
  const arc = (tx, ty, flight, peak, d, seq, crack, blastAround, burn = 0, boom = 0x70) => {
    const x0 = e.x - 0.4, y0 = e.y;
    obj(api, e, { lit: [[tx, ty]], step(h) {
      const k = Math.min(1, h.t / flight);
      h.draw = { key: 'bn5napalmbomb', seq, x: x0 + (tx - x0) * k, y: y0 + (ty - y0) * k, z: 48 * (1 - k) + 4 * peak * k * (1 - k), flip: true };
      if (h.t < flight) return true;
      if (h.t === flight) {
        snd(api, boom); if (standable(s, tx, ty)) { api.hitPlayerCells([[tx, ty]], d); if (crack) api.crackPanel(tx, ty); }
        for (const [dx, dy] of [[0, 0], ...(blastAround || [])]) { const x = tx + dx, y = ty + dy; if (x >= 0 && x <= 5 && y >= 0 && y <= 2) s.effects.push({ kind: 'blast', x, y, t: 0 }); }
      }
      h.draw = null; h.lit = null;
      if (!burn) return false;
      if (h.t === flight + burn) { snd(api, 0x70); if (standable(s, tx, ty)) api.hitPlayerCells([[tx, ty]], d); s.effects.push({ kind: 'blast', x: tx, y: ty, t: 0 }); return false; } // the napalm flares up on its panel (0x80CC1A8)
      h.lit = [[tx, ty]]; return true; } }); // the burning panel flashes (app-drawn; the game's fire effect 0x4B is not decoded)
  };
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'vanish': if (e.stateT >= 3) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); } return;
    case 'appear': if (e.stateT < 3) return; if (e.after === 'move') return done(m.moveWait); return go(e, e.after, null);
    // ---- 8: two napalm bombs
    case 'bombs': {
      const B = P.bombs.value;
      if (e.stateT === 0) { setAnim(e, 'raise'); e.counterT = 0x10; }
      if (e.stateT === B.raise) { setAnim(e, 'lob'); snd(api, 0xAE); /* 0x80F60B0 */ m.target = [p.x, p.y]; arc(p.x, p.y, B.flight, B.peak, dmg('bomb'), 'red', v >= B.crackFrom, null, pv(B.burn, v)); }
      if (e.stateT === B.raise + 25 + 2) {
        const [tx, ty] = m.target, opts = B.second.map(([dx, dy]) => [tx + dx, ty + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'p');
        const [bx, by] = pick(opts, api) || m.target; arc(bx, by, B.flight, B.peak, dmg('bomb'), 'red', v >= B.crackFrom, null, pv(B.burn, v));
      }
      if (e.stateT === B.raise + 25 + 10) setAnim(e, 'idle');
      if (e.stateT >= B.raise + 25 + 10 + B.end) done(1);
      return;
    }
    // ---- 9: crosshair snakes over MegaMan's area; a lock brings the shell
    case 'shell': {
      const S = P.shell.value, step = pv(S.step, v);
      if (e.stateT === S.ready) { snd(api, 0x10E); /* 0x80CC28A */ m.cross = { x: 0, y: 0, start: [0, 0], dir: 1, phase: 0, passes: 0, lock: -1, t: 0 }; const c = m.cross;
        obj(api, e, { step(h) { if (m.cross !== c) return false; h.draw = (c.t < S.blink && (c.t & 4)) ? null : { key: 'bn5napalmcross', seq: c.lock >= 0 ? 'lock' : 'seek', x: c.x, y: c.y, z: 8 }; return true; } }); }
      const c = m.cross; if (!c) return;
      c.t++;
      if (c.lock < 0) {
        if (c.x === p.x && c.y === p.y && c.t > S.blink) { c.lock = 0; snd(api, 0xBD); return; } // 0x80CC37C
        if (c.t > S.blink && (c.t - S.blink) % step === 0) { moveCross(c); snd(api, 0x10E); } // 0x80CC340
        if (c.passes >= 2) { m.cross = null; return done(pv([70], v)); }
        return;
      }
      c.lock++;
      if (c.lock === S.lockWait) { m.target = [c.x, c.y]; return go(e, 'fire', 'level'); }
      return;
    }
    case 'fire': {
      const S = P.shell.value;
      if (e.stateT === 0) e.counterT = 0x10;
      if (e.stateT === S.aim) { setAnim(e, 'blast'); m.cross = null; const [tx, ty] = m.target; snd(api, 0xAE); arc(tx, ty, S.flight, S.peak, dmg('shell'), 'yellow', false, S.around, 0, 0x10F); } // 0x80F62FC; the shell lands with 0x10F (0x80CC64E)
      if (e.stateT === 32) setAnim(e, 'idle');
      if (e.stateT >= 32 + S.end) done(1);
      return;
    }
  }
  function moveCross(c) { // 0x80CC3D0 states 0 / 4 / 8 / 0xC: down to the bottom row, one column across, up to the top, across
    const [sx, sy] = c.start;
    if (c.phase === 0) { c.y++; if (c.y >= 2) c.phase = 1; }
    else if (c.phase === 1) { side(c); c.phase = 2; }
    else if (c.phase === 2) { c.y--; if (c.y <= 0) c.phase = 3; }
    else { side(c); c.phase = 0; }
    if (c.x === sx && c.y === sy) c.passes++;
  }
  function side(c) { c.x += c.dir; if (c.x <= 0 || c.x >= 5 || c.x === c.start[0]) c.dir = -c.dir; } // 0x80CC42A: turns at ROM columns 1 and 6 and at its start column
  function decide() {
    if ((m.c4 || 0) < 5) { m.c4 = (m.c4 || 0) + 1; m.moveWait = P.moveWait.value[rnd(api, 8)]; return warp(pick(freePanels(e, api), api) || [e.x, e.y], 'move'); }
    m.c4 = 0;
    if ((m.c5 || 0) >= 5) { m.c5 = 0; return go(e, 'shell', 'idle'); }
    m.c5 = (m.c5 || 0) + 1;
    const back = [5, 4, 3].map(x => freePanels(e, api, [x])).find(l => l.length); // 0x80F5EF0: back column first
    return warp(pick(back || [], api) || [e.x, e.y], 'bombs');
  }
}

// ======================= MagnetMan =======================
// AI table 0x80F6404: 7 move, 8 magnet trap, 9 orb, 0xA magnet missiles, 0xB tackle with his double.
function magnetman(e, api) {
  const P = NAVI_AI.MagnetMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const dmg = k => pv(P.damage.value[k], v);
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const warp = (dest, after) => { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); };
  if (m.panelT > 0) m.panelT--;
  if (m.trap) m.trapT = 720; else if (m.trapT > 0) m.trapT--; // post routine 0x80F65B8: 720 frames after a trap before the next
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'vanish': if (e.stateT >= 4) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); } return;
    case 'appear': if (e.stateT < 4) return; if (e.after === 'move') return done(m.moveWait); return go(e, e.after, null);
    case 'trap': {
      const T = P.trap.value;
      if (e.stateT === 0) { setAnim(e, 'hold'); e.counterT = 10; }
      if (e.stateT === T.ready) setAnim(e, 'idle');
      if (e.stateT === T.ready + T.wait) {
        const tx = p.x, ty = p.y, trap = { caught: 0 }; m.trap = trap; snd(api, 0xFD); /* t3 0x80D202E */
        obj(api, e, { step(h) {
          const t = h.t;
          if (t >= T.appear && t < T.appear + T.life && !trap.caught && p.x === tx && p.y === ty) { trap.caught = t; p.immobile = T.hold; snd(api, 0xBA); } // 0x80D207E
          const end = trap.caught ? trap.caught + T.hold : T.appear + T.life;
          h.draw = { key: 'bn5magtrap', seq: t < T.appear ? 'grow' : t < end ? 'on' : 'off', x: tx, y: ty };
          trap.held = trap.caught && t < end;
          if (t >= end + T.fade) { if (m.trap === trap) m.trap = null; return false; }
          return true; } });
        return done(1);
      }
      return;
    }
    case 'orb': {
      const O = P.orb.value;
      if (e.stateT === 0) { setAnim(e, 'throw'); e.counterT = 10; }
      if (e.stateT === O.ready) {
        const sp = pv(O.speed, v) / PANEL, d = dmg('orb'), orb = { alive: true }; m.orb = orb;
        obj(api, e, { fx: e.x - 0.5, fy: e.y, step(h) {
          if (!orb.alive || e.hp <= 0) return false;
          h.fx -= sp; if (p.x < h.fx && Math.abs(p.y - h.fy) > 0.01) h.fy += Math.sign(p.y - h.fy) * Math.min(sp * PANEL / 24, Math.abs(p.y - h.fy)); // same px speed both ways (0x80D242C / 0x80D2440), only while MegaMan is ahead
          const x = Math.round(h.fx), y = Math.round(h.fy);
          if (x === p.x && y === p.y) { api.hitPlayerCells([[x, y]], d); snd(api, 0xFE); orb.alive = false; s.effects.push({ kind: 'spark', x, y, t: 0 }); return false; } // 0x80D230A
          h.draw = { key: 'bn5magorb', seq: 'spark', x: h.fx, y: h.fy, z: 12, flip: true };
          if (h.fx < -0.6) { orb.alive = false; return false; } return true; } });
      }
      if (e.stateT > O.ready && !m.orb?.alive) { setAnim(e, 'idle'); return go(e, 'cool', null); }
      return;
    }
    case 'missiles': {
      const M = P.missile.value;
      if (e.stateT === 0) { setAnim(e, 'throw'); e.counterT = 10; }
      const launch = dy => { const y = e.y + dy; if (y < 0 || y > 2) return; const d = dmg('missile'); snd(api, 0xFF); /* 0x80D262E */
        body(api, e, { sprite: 'bn5magmissile', anim: 'side', hp: pv(M.hp, v), x: e.x, y, drawX: e.x - 0.5, drawY: y, z: 12, fx: e.x - 0.5, fy: y, turned: 0, stepFn(h) { // t3 0x63: HP 0x80D24E4
          if (!h.turned) { h.fx -= M.speed / PANEL; if (Math.round(h.fx) <= p.x && p.y !== Math.round(h.fy)) { h.turned = Math.sign(p.y - h.fy); h.fx = Math.round(h.fx); h.anim = h.turned < 0 ? 'up' : 'down'; } }
          else h.fy += h.turned * M.turn / 24;
          const x = Math.round(h.fx), yy = Math.round(h.fy);
          if (x === p.x && yy === p.y) { api.hitPlayerCells([[x, yy]], d); snd(api, 0x85); s.effects.push({ kind: 'blast', x, y: yy, t: 0 }); return false; } // 0x80C52E2
          h.drawX = h.fx; h.drawY = h.fy; h.x = Math.max(0, Math.min(5, x)); h.y = Math.max(0, Math.min(2, yy));
          return h.fx > -0.6 && h.fy > -0.6 && h.fy < 2.6; } }); };
      if (e.stateT === M.ready + M.delay[0]) launch(0);
      if (v >= 1 && e.stateT === M.ready + M.delay[1]) launch(e.y === 0 ? 1 : -1);
      if (e.stateT === M.ready + M.delay[1] + 1) setAnim(e, 'idle');
      if (e.stateT >= M.ready + M.delay[1] + M.end) go(e, 'cool', null);
      return;
    }
    case 'tackle': { // 0x80F6C6A
      const T = P.tackle.value, y = e.y;
      if (e.stateT === 0) {
        m.tx = p.x; const dist = Math.max(1, Math.min(4, e.x - m.tx - 1)); m.tsp = T.speed[dist - 1] / PANEL; m.twait = T.ready + T.extra[dist - 1];
        m.dbl = { fx: 0 }; setAnim(e, 'dash'); snd(api, 0x94); /* the double, 0x80D28B4 */
        obj(api, e, { step(h) { const D = m.dbl; if (!D) return false; h.draw = { key: 'magnetman', seq: 'dash', x: D.fx, y }; return true; } });
      }
      if (e.stateT < m.twait) return;
      const D = m.dbl, mid = m.tx;
      e.fx = Math.max(mid + 0.6, (e.fx ?? e.x) - m.tsp); e.drawX = e.fx;
      D.fx = Math.min(mid - 0.6, D.fx + m.tsp);
      for (const x of [Math.round(e.fx), Math.round(D.fx)]) api.hitPlayerCells([[x, y]], dmg('tackle'));
      if (e.fx <= mid + 0.6 && D.fx >= mid - 0.6) {
        if (!m.met) { m.met = e.stateT; snd(api, 0x100); s.effects.push({ kind: 'shake', t: 0, life: T.after }); api.hitPlayerCells([[mid, y]], dmg('tackle')); } // 0x80F6EFE
        if (e.stateT >= m.met + T.after) {
          m.met = 0; m.dbl = null; e.fx = null; e.drawX = e.x;
          if (!m.again && p.y !== y && rnd(api, 2)) { m.again = true; const o = api.at(5, p.y), d2 = api.at(0, p.y); if ((!o || o === e) && !d2 && p.x !== 0) return warp([5, p.y], 'tackle'); } // once more in his new row (0x80F6F2A)
          m.again = false; setAnim(e, 'idle'); go(e, 'cool', null);
        }
      }
      return;
    }
    case 'cool': if (e.stateT >= 80) done(1); return; // state 4: 0x50 frames after an attack
  }
  function decide() {
    const P2 = P.panels.value;
    if (!(m.panelT > 0) && P2.cells.filter(([x, y]) => api.panelType(x, y) === 'magnet').length < P2.max && P2.cells.every(([x, y]) => standable(s, x, y))) {
      for (const [x, y] of P2.cells) api.setPanel(x, y, 'magnet');
      m.panelT = P2.every;
    }
    if (m.trap?.held) return go(e, rnd(api, 2) ? 'orb' : 'missiles', null);
    if (!m.trap && !(m.trapT > 0) && api.panelType(p.x, p.y) !== 'magnet') return go(e, 'trap', null);
    if ((m.c5 || 0) < 8) {
      if ((m.c4 || 0) < 4) { m.c4 = (m.c4 || 0) + 1; m.c5 = (m.c5 || 0) + 1; m.moveWait = pv(P.moveWait.value, v) + (dazed(e) ? 20 : 0); return warp(pick(freePanels(e, api), api) || [e.x, e.y], 'move'); }
      m.c4 = 0; return warp(pick(freePanels(e, api), api) || [e.x, e.y], 'missiles');
    }
    if (e.hp < e.maxHp / 2 && rnd(api, 16) >= 2) {
      m.c5 -= 4; const o = api.at(5, p.y), d = api.at(0, p.y);
      if ((!o || o === e) && !d && p.x !== 0) return warp([5, p.y], 'tackle');
      return done(1);
    }
    m.c5 = 0; return go(e, 'orb', null);
  }
}

// ======================= Meddy =======================
// AI table 0x80F7300: 7 move, 8 capsules, 9 CapsuleBots, 0xA drain orb.
function meddy(e, api) {
  const P = NAVI_AI.Meddy, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const dmg = k => pv(P.damage.value[k], v);
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const warp = (dest, after) => { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); };
  const inField = ([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2;
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'vanish': if (e.stateT >= 4) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); } return;
    case 'appear': if (e.stateT < 4) return; if (e.after === 'move') return done(m.moveWait); return go(e, e.after, null);
    case 'capsules': {
      const C = P.capsules.value;
      if (e.stateT === 0) { setAnim(e, 'kick'); e.counterT = 15; }
      if (e.stateT === C.kick) {
        snd(api, 0xB2); /* 0x80F7660 */ const type = rnd(api, pv(C.types, v)), row = [[p.x - 1, p.y], [p.x + 1, p.y]].filter(inField), col = [[p.x, p.y - 1], [p.x, p.y + 1]].filter(inField);
        const a = pick(row, api), b = pick(col, api);
        if (a) capsule(a, type, [[0, 0], [-1, 0], [1, 0]]);
        if (b) capsule(b, type, [[0, 0], [0, -1], [0, 1]]);
      }
      if (e.stateT === C.kick + C.after) setAnim(e, 'idle');
      if (e.stateT >= C.kick + C.after + C.end) done(1);
      return;
    }
    case 'bots': {
      const B = P.bots.value;
      if (e.stateT === 0) { setAnim(e, 'raise'); e.counterT = 10; snd(api, 0x112); } // 0x80F77D4
      if (e.stateT === 12) setAnim(e, 'hold');
      if (e.stateT === 32) { setAnim(e, 'throw'); m.bots = []; for (const at of [m.botPanel, [e.x - 1, e.y]]) if (at && inField(at) && !api.at(...at)) m.bots.push(bot(at)); }
      if (e.stateT === 42) setAnim(e, 'idle');
      if (e.stateT >= 42 + B.end) done(1);
      return;
    }
    case 'drain': {
      const D = P.drain.value;
      if (e.stateT === 0) setAnim(e, 'cast');
      if (e.stateT === D.cast) {
        const sp = pv(D.speed, v) / PANEL, y = e.y, frames = pv(D.frames, v); snd(api, 0xC6); /* 0x80C644E */
        obj(api, e, { fx: e.x - 0.5, step(h) {
          if (h.drain === undefined) {
            h.fx -= sp; h.draw = { key: 'bn5meddyorb', seq: 'orb', x: h.fx, y, z: 14, flip: true };
            if (Math.round(h.fx) === p.x && y === p.y && p.state !== 'vanish') { h.drain = 0; h.draw = null; snd(api, 0xBA); } // 0x80C64C2
            return h.fx > -0.6;
          }
          h.drain++; // t4 0xB on MegaMan
          if (h.drain > D.delay && h.drain <= D.delay + frames) { p.hp = Math.max(1, p.hp - D.per); e.hp = Math.min(e.maxHp, e.hp + D.per); }
          h.draw = { key: 'bn5meddyorb', seq: 'sparkle', x: p.x, y: p.y, z: 20 };
          return h.drain <= D.delay + frames && e.hp > 0; } });
      }
      if (e.stateT === D.cast + 6) setAnim(e, 'idle');
      if (e.stateT >= D.cast + 6 + D.end) done(1);
      return;
    }
  }
  function capsule([tx, ty], type, burst) { // t3 0xC
    const C = P.capsules.value, x0 = e.x - 0.5, y0 = e.y, status = C.status[type], d = status ? dmg('capsule') >> 1 : dmg('capsule'); // status capsules hit for half (0x80C5F84)
    body(api, e, { sprite: 'bn5capsule5', anim: 'spin', palette: type, hp: C.hp, x: tx, y: ty, drawX: x0, drawY: y0, z: 32, t: 0, airborne: true, stepFn(h) {
      h.t++;
      if (h.t <= C.flight) { const k = h.t / C.flight; h.drawX = x0 + (tx - x0) * k; h.drawY = y0 + (ty - y0) * k; h.z = 32 * (1 - k) + 60 * k * (1 - k); if (h.t === C.flight) { h.airborne = false; h.z = 0; h.anim = 'stand'; } return true; }
      h.hidden = !!((h.t - C.flight) & 4);
      if (h.t < C.flight + C.blink) return true;
      const cells = burst.map(([dx, dy]) => [tx + dx, ty + dy]).filter(inField);
      api.hitPlayerCells(cells, d, status ? { status } : {}); for (const [cx, cy] of cells) s.effects.push({ kind: 'blast', x: cx, y: cy, t: 0 }); snd(api, 0x70); // 0x80C615A
      return false; } });
  }
  function bot([bx, by]) { // t3 0x9
    const B = P.bots.value, d = dmg('bot'), sp = B.speed / PANEL;
    return body(api, e, { sprite: 'bn5capbot', anim: 'appear', palette: 0, hp: pv(B.hp, v), x: bx, y: by, drawX: bx, drawY: by, t: 0, flip: true, stepFn(h) {
      h.t++;
      if (h.t < B.appear) return true;
      if (h.t === B.appear) { h.anim = 'walk'; snd(api, 0xBB); } // 0x80C5A26
      if (!h.to) { const dx = Math.sign(p.x - h.x), dy = dx ? 0 : Math.sign(p.y - h.y); h.to = [h.x + dx, h.y + dy]; h.k = 0; }
      const [nx, ny] = h.to; h.k += sp * (h.to[0] !== h.x ? 1 : PANEL / 24);
      h.drawX = h.x + (nx - h.x) * Math.min(1, h.k); h.drawY = h.y + (ny - h.y) * Math.min(1, h.k);
      if (h.k >= 1) { h.x = nx; h.y = ny; h.to = null; }
      if (h.x === p.x && h.y === p.y) { api.hitPlayerCells([[h.x, h.y]], d); snd(api, 0x70); s.effects.push({ kind: 'blast', x: h.x, y: h.y, t: 0 }); return false; } // 0x80C58C6
      return true; } });
  }
  function decide() {
    if (!m.state4) {
      if ((m.c4 || 0) >= 5) { m.c4 = 0; m.state4 = true; return decide(); }
      m.c4 = (m.c4 || 0) + 1 + rnd(api, 2); m.moveWait = pv(P.moveWait.value, v) + (dazed(e) ? 10 : 0);
      return warp(pick(freePanels(e, api), api) || [e.x, e.y], 'move');
    }
    m.state4 = false;
    if (m.bots?.some(b => b.hp > 0)) return decide(); // her bots are still out: keep moving
    if ((m.c5 || 0) < 4) { m.c5 = (m.c5 || 0) + 1; return go(e, 'capsules', null); }
    m.c5 = 0;
    if (e.hp < e.maxHp / 2 && rnd(api, 16) >= 10) return warp(pick(freePanels(e, api), api) || [e.x, e.y], 'drain');
    const free = freePanels(e, api); m.botPanel = null;
    const spot = pick(free, api) || [e.x, e.y];
    return warp(spot, 'bots');
  }
}

// ======================= ShadowMan =======================
// AI table 0x80F9140: 7 move (modes: plain / leave doubles), 8 shuriken, 9 leap, 0xA slash.
function shadowman(e, api) {
  const P = NAVI_AI.ShadowMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const dmg = k => pv(P.damage.value[k], v);
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const warp = (dest, after) => { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); };
  m.doubles = (m.doubles || []).filter(d => d.hp > 0);
  const shuriken = (x, y) => { const per = pv(P.shuriken.value.panel, v), d = dmg('shuriken'); if (x < 0) return;
    obj(api, e, { fx: x, y, step(h) { h.fx -= 1 / per; const cx = Math.round(h.fx); if (cx === p.x && y === p.y) { api.hitPlayerCells([[cx, y]], d); snd(api, 0x106); return false; } /* 0x80C53F2 */
      h.draw = { key: 'bn5shuriken', seq: 'spin', x: h.fx, y, z: 14, flip: true }; return h.fx > -0.6; } }); };
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'vanish': if (e.stateT >= 3) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); } return;
    case 'appear':
      if (e.stateT < 3) return;
      if (e.after === 'move') { for (const d of m.doubles) { const at = pick(freePanels(e, api), api); if (at) { [d.x, d.y] = at; d.drawX = d.x; d.drawY = d.y; d.anim = 'appear'; d.t = 0; } } if (m.leaveDoubles) { m.leaveDoubles = false; spawnDoubles(); } return done(m.moveWait); } // his doubles move with him (flag 8, 0x80F9BD8)
      return go(e, e.after, null);
    case 'shuriken': {
      const S = P.shuriken.value;
      if (e.stateT === 0) { setAnim(e, 'throw'); e.counterT = 0x10; for (const d of m.doubles) d.anim = 'throw', d.animT = 0; }
      if (e.stateT === S.throwAt) { shuriken(e.x - 1, e.y); for (const d of m.doubles) shuriken(d.x - 1, d.y); }
      if (e.stateT === S.anim) { setAnim(e, 'idle'); for (const d of m.doubles) d.anim = 'idle'; }
      if (e.stateT > S.anim && e.stateT <= S.anim + pv(S.wait, v) && p.y === e.y) m.seen = true; // 0x80F9C3A
      if (e.stateT >= S.anim + pv(S.wait, v)) { if (m.seen) { m.seen = false; return go(e, 'leap', null); } done(1); }
      return;
    }
    case 'leap': {
      const L = P.leap.value;
      if (e.stateT === 0) { e.airborne = true; m.home = [e.x, e.y]; snd(api, 0x107); } // 0x80F9666
      if (e.stateT <= L.rise) e.z = L.height * e.stateT / L.rise;
      if (e.stateT === L.throwT) { setAnim(e, 'throw'); snd(api, 0xB7); /* 0x80F96D2 */ const [tx, ty] = [p.x, p.y], d = dmg('leap');
        obj(api, e, { lit: [[tx, ty]], step(h) { if (h.t < L.fall) return true; if (h.t === L.fall) { api.hitPlayerCells([[tx, ty]], d); snd(api, 0x97); } h.lit = null; h.draw = { key: 'bn5fireburst', seq: 'burst', x: tx, y: ty }; return h.t < L.fall + 17; } }); }
      if (e.stateT === L.throwT + 15) setAnim(e, 'idle');
      if (e.stateT > L.throwT + L.after) { e.z = Math.max(0, e.z - L.height / L.rise); if (e.z === 0) { e.airborne = false; done(1); } }
      return;
    }
    case 'slash': {
      const S = P.slash.value, mark = pv(S.mark, v);
      if (e.stateT === 0) e.highlight = [[[e.x - 1, e.y]]];
      if (e.stateT === mark) { e.highlight = null; setAnim(e, 'slash'); snd(api, 0xB0); } // 0x80F9894
      if (e.stateT === mark + S.hitAt) api.hitPlayerCells([[e.x - 1, e.y]], dmg('slash'), { sword: true });
      if (e.stateT === mark + S.swing) setAnim(e, 'idle');
      if (e.stateT >= mark + S.swing + S.back) warp(m.home || [e.x, e.y], 'move');
      return;
    }
  }
  function spawnDoubles() { // move mode 1: doubles on free panels
    const max = pv(P.doubles.value.max, v);
    while (m.doubles.length < max) { const at = pick(freePanels(e, api), api); if (!at) break;
      m.doubles.push(body(api, e, { sprite: 'shadowman', anim: 'appear', hp: P.doubles.value.hp, x: at[0], y: at[1], drawX: at[0], drawY: at[1], t: 0, stepFn(h) { h.t++; h.showHp = e.hp; if (h.t === 3) h.anim = 'idle'; return true; } })); } // doubles show his HP (decoys) }
  }
  function decide() {
    if (m.after4) { m.after4 = false; }
    const W = pv(P.moveWait.value, v) + (dazed(e) ? 30 : 0);
    if ((m.c5 || 0) < 2) {
      if ((m.c4 || 0) < 2) { m.c4 = (m.c4 || 0) + 1; m.moveWait = W; return warp(pick(freePanels(e, api), api) || [e.x, e.y], 'move'); }
      m.c4 = 0; m.c5 = (m.c5 || 0) + 1; m.moveWait = W; m.leaveDoubles = true;
      if (e.hp <= e.maxHp / 2 && rnd(api, 2)) { m.home = [e.x, e.y]; const front = [p.x + 1, p.y], o = api.at(...front); if (p.x + 1 <= 5 && (!o || o === e)) return warp(front, 'slash'); }
      return warp(pick(freePanels(e, api), api) || [e.x, e.y], 'move');
    }
    m.c5 = 0; return go(e, 'shuriken', null);
  }
}

// ======================= NumberMan =======================
// AI table 0x80F9D84: 7 move, 8 NumberBalls, 9 disc (weight / TimeBomb / AreaGrab), 0xA dice bombs.
function numberman(e, api) {
  const P = NAVI_AI.NumberMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const dmg = k => pv(P.damage.value[k], v);
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const warp = (dest, after) => { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); };
  const inField = (x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2;
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'vanish': if (e.stateT >= 3) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); } return;
    case 'appear': if (e.stateT < 3) return; if (e.after === 'move') return done(m.moveWait); return go(e, e.after, null);
    case 'balls': {
      const B = P.balls.value;
      if (e.stateT === 0) { setAnim(e, 'raise'); }
      if (e.stateT === B.raiseAt) { e.counterT = 0x14; m.round = (m.round || 0) + 1;
        if (m.round === 1) { m.rows = [0, 1, 2]; for (let i = 2; i > 0; i--) { const j = rnd(api, i + 1); [m.rows[i], m.rows[j]] = [m.rows[j], m.rows[i]]; } }
        else { const [a, b] = [[1, 2], [0, 1], [0, 2]][rnd(api, 16) < 2 ? 0 : rnd(api, 2) ? 2 : 1]; [m.rows[a], m.rows[b]] = [m.rows[b], m.rows[a]]; }
        m.rows.forEach((y, i) => ball(e.x - 1, y, B.gap * i, B.appear + B.gap * (3 - i))); // spawned 5 frames apart, each held 5 × (3 − i) after appearing: they roll together
      }
      if (e.stateT === B.period) setAnim(e, 'idle');
      if (e.stateT >= B.period + B.after) {
        if (s.foe?.volleys ? m.round < s.foe.volleys : Math.floor((m.round + 2) / 3) < pv(B.roundsTable, v)) return warp(pick(freePanels(e, api, [4, 5]), api) || [e.x, e.y], 'balls');
        m.round = 0; done(1);
      }
      return;
    }
    case 'disc': {
      const D = P.disc.value;
      if (e.stateT === 0) { setAnim(e, 'throw'); }
      if (e.stateT === 16) setAnim(e, 'idle');
      if (e.stateT === D.delay) disc(p.x, p.y);
      if (e.stateT >= D.delay + 30) done(30);
      return;
    }
    case 'dice': {
      const D = P.dice.value;
      if (e.stateT === 0) { setAnim(e, 'kick'); e.counterT = 0x14; }
      if (e.stateT === D.throwAt) { dice(e.x - 3, e.y, D.faces[rnd(api, 16)]); snd(api, 0xB2); } // 0x80FA634
      if (e.stateT === D.anim) setAnim(e, 'idle');
      if (e.stateT >= D.anim) { if (--m.dice > 0) return warp(pick(freePanels(e, api), api) || [e.x, e.y], 'dice'); done(D.end); }
      return;
    }
  }
  function ball(x, y, delay, hold) { // t3 0x93
    const B = P.balls.value, [base, range] = B.hp[Math.min(v, 3)], hp = base + rnd(api, range), d = dmg('ball');
    if (!inField(x, y) || api.at(x, y)) return;
    body(api, e, { sprite: 'bn5numberball', anim: 'appear', hp, x, y, drawX: x, drawY: y, fx: x, t: 0, noFlip: true, stepFn(h) {
      h.t++; h.hidden = h.t <= delay; if (h.t <= delay) return true;
      const t = h.t - delay;
      if (t === 1) snd(api, 0x112); if (t === B.appear) h.anim = 'ball'; // 0x80D8D6C
      if (t < hold) return true;
      h.fx -= B.speed / PANEL; h.drawX = h.fx; h.x = Math.max(0, Math.min(5, Math.round(h.fx)));
      if (h.x === p.x && y === p.y && Math.abs(h.fx - p.x) < 0.5) { api.hitPlayerCells([[p.x, p.y]], d); snd(api, 0x70); s.effects.push({ kind: 'blast', x: p.x, y, t: 0 }); return false; } // 0x80D8D3E
      return h.fx > -0.6; } });
  }
  function dice(tx, ty, face) { // t3 0x5
    const D = P.dice.value, x0 = e.x - 0.5, y0 = e.y, d = dmg('dice') * face;
    if (tx < 0) return;
    body(api, e, { sprite: 'bn5dice', anim: 'roll', hp: D.hp, x: tx, y: ty, drawX: x0, drawY: y0, z: 24, t: 0, airborne: true, noHp: true, stepFn(h) {
      h.t++;
      if (h.t <= D.flight) { const k = h.t / D.flight; h.drawX = x0 + (tx - x0) * k; h.drawY = y0 + (ty - y0) * k; h.z = 24 * (1 - k) + 70 * k * (1 - k); if (h.t === D.flight) { h.airborne = false; h.z = 0; h.anim = 'f' + face; snd(api, 0x115); } return true; } /* 0x80C516E */
      const t = h.t - D.flight; h.hidden = t > D.show - 10 && !!(t & 2);
      if (t < D.show) return true;
      if (standable(s, tx, ty)) api.hitPlayerCells([[tx, ty]], d); s.effects.push({ kind: 'blast', x: tx, y: ty, t: 0 }); snd(api, 0x10F); // 0x80C524A
      return false; } });
  }
  function disc(tx, ty) { // t4 0x8E → t3 0x8B
    const D = P.disc.value; m.discOut = true;
    obj(api, e, { step(h) {
      if (h.t === 0) { snd(api, 0x113); h.landed = p.x === tx && p.y === ty; if (!h.landed) { m.discOut = false; return false; } snd(api, 0xD4); /* 0x80D790A / 0x80D7938 */ const r = rnd(api, 16); h.outcome = r < D.odds[0] ? 0 : r < D.odds[1] ? 1 : 2; }
      h.draw = !(h.t & 4) ? { key: 'bn5numberdisc', seq: 'disc', x: tx, y: ty } : null;
      if (h.t < D.blink) return true;
      m.discOut = false;
      if (h.outcome === 0) weight(tx, ty);
      else if (h.outcome === 1) timeBomb(tx, ty);
      else areaGrab();
      return false; } });
  }
  function weight(tx, ty) { // t3 0x8C on a panel by MegaMan (0x80D7C14)
    const W = P.disc.value.weight, opts = [[0, 0], [0, -1], [-1, -1], [-1, 0]].map(([dx, dy]) => [tx + dx, ty + dy]).filter(([x, y]) => inField(x, y) && y < 2 && x < 2 + 1);
    const [wx, wy] = pick(opts, api) || [tx, ty], sp = pv(W.speed, v), d = dmg('disc');
    snd(api, 0x105); // 0x80D7DDA
    obj(api, e, { z: W.from, step(h) {
      if (h.z > 0) { h.z = Math.max(0, h.z - sp); h.lit = [[wx, wy]]; h.draw = { key: 'bn5weight', seq: 'drop', x: wx + 0.5, y: wy + 0.5, z: h.z }; if (h.z === 0) { h.lit = null; snd(api, 0x114); s.effects.push({ kind: 'shake', t: 0, life: 20 }); api.hitPlayerCells(W.area.map(([dx, dy]) => [wx + dx, wy + dy]).filter(([x, y]) => inField(x, y)), d); h.landT = h.t; } return true; }
      h.draw = { key: 'bn5weight', seq: 'drop', x: wx + 0.5, y: wy + 0.5, z: 0 };
      return h.t < h.landT + W.linger; } });
  }
  function timeBomb(tx, ty) { // chip TimeBom1 (0x4B) by t4 0x27: first free panel ahead (toward MegaMan's back) in the row
    const T = P.disc.value.timeBomb, d = dmg('timeBomb');
    let x = tx - 1; while (x >= 0 && (api.at(x, ty) || (p.x === x && p.y === ty) || api.side(x, ty) !== 'p')) x--;
    if (x < 0) return;
    body(api, e, { sprite: 'timebombfx', anim: 'idle', hp: T.hp, x, y: ty, drawX: x, drawY: ty, t: 0, stepFn(h) {
      h.t++; h.showHp = 3 - Math.min(2, Math.floor(h.t / T.count));
      if (h.t < 3 * T.count + T.after) return true;
      const cells = []; for (let cx = 0; cx <= 5; cx++) for (let cy = 0; cy <= 2; cy++) if (api.side(cx, cy) === 'p') cells.push([cx, cy]);
      api.hitPlayerCells(cells, d); for (const [cx, cy] of cells) s.effects.push({ kind: 'blast', x: cx, y: cy, t: 0 });
      return false; } });
  }
  function areaGrab() { // chip AreaGrab (0x75): MegaMan's column nearest NumberMan becomes his
    let col = -1; for (let x = 5; x >= 0; x--) if ([0, 1, 2].some(y => api.side(x, y) === 'p')) { col = x; break; }
    if (col < 0) return;
    for (const y of [0, 1, 2]) {
      if (p.x === col && p.y === y) { api.hitPlayerCells([[col, y]], P.damage.value.grab); continue; }
      const c = s.panels[y][col]; if (c.side === 'p') { c.side = 'e'; c.stolenT = GRAB_RETURN; s.effects.push({ kind: 'grabland', x: col, y, t: 0 }); }
    }
  }
  function decide() {
    if ((m.c4 || 0) < 4) { m.c4 = (m.c4 || 0) + 1; m.moveWait = pv(P.moveWait.value, v) + (dazed(e) ? 20 : 0); return warp(pick(freePanels(e, api), api) || [e.x, e.y], 'move'); }
    m.c4 = 0;
    const r = rnd(api, 16);
    if (r <= [4, 4, 6, 6][Math.min(v, 3)] && !m.discOut) return go(e, 'disc', null);
    if (rnd(api, 16) < 10) { m.round = 0; return warp(pick(freePanels(e, api, [4, 5]), api) || [e.x, e.y], 'balls'); }
    m.dice = pv(P.dice.value.times, v); return warp(pick(freePanels(e, api), api) || [e.x, e.y], 'dice');
  }
}

// ======================= KnightMan =======================
// AI table 0x80FB67C: 7 step, 8 rocks, 9 flail, 0xA swing. Guarded (OBJECT_FLAGS_GUARD) except while attacking.
function knightman(e, api) {
  const P = NAVI_AI.KnightMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const dmg = k => pv(P.damage.value[k], v), G = P.guard.value;
  if (m.basePal === undefined) m.basePal = e.palette || 0; // 0x800D258: his own palette
  const armour = on => { e.guard = on; e.palette = on ? 2 : m.basePal; };
  m.grabT = (m.grabT || 0) + 1;
  if (e.state !== 'start' && m.started === undefined) { m.started = true; armour(true); go(e, 'start', 'idle'); }
  const blink = () => { // 20 frames of the palette blinking every 4, then the guard drops
    if (e.stateT < G.flash) { e.palette = (G.flash - e.stateT) & 4 ? 2 : m.basePal; return true; }
    if (e.stateT === G.flash) armour(false);
    return false;
  };
  const end = () => { armour(true); go(e, 'decide', 'idle'); };
  switch (e.state) {
    case 'start': if (e.stateT >= G.start) go(e, 'decide', 'idle'); return;
    case 'decide': return decide();
    case 'step': e.hidden = e.stateT < 3; if (e.stateT === 3) { e.x--; e.drawX = e.x; snd(api, 0xC0); } /* 0x80FBD22 */ if (e.stateT >= 3 + 3 + pv(P.grab.value.stepWait, v)) { e.hidden = false; go(e, 'decide', 'idle'); } return; // attack 7 (setAttack4): vanish, move, wait 0x80FB6C6
    case 'rocks': {
      const R = P.rocks.value, t = e.stateT - G.flash - R.wait;
      if (blink() || t < 0) return;
      if (t === 0) { setAnim(e, 'rocks'); counter(e, 0x10); ball(); snd(api, 0xAE); } // 0x80FBE56
      if (t >= R.end) { setAnim(e, 'idle'); end(); }
      return;
    }
    case 'flail': {
      const F = P.flail.value, t = e.stateT - G.flash - pv(F.pre, v), after = pv(F.after, v);
      if (blink() || t < 0) return;
      if (t === 0) { setAnim(e, 'throw'); counter(e, 0x10); flail(); snd(api, 0xAE); } // 0x80FBF7C
      if (t === after) setAnim(e, 'recover');
      if (t >= after + F.recover) { setAnim(e, 'idle'); end(); }
      return;
    }
    case 'swing': {
      const W = P.swing.value, t = e.stateT - G.flash - pv(W.pre, v);
      if (blink()) return;
      if (t < 0) { if (t === -pv(W.pre, v)) e.highlight = [ring()]; return; }
      if (t === 0) { e.highlight = null; setAnim(e, 'swing'); counter(e, 0x10); swing(); snd(api, 0x101); } // 0x80FC0B2
      if (t >= W.anim) { setAnim(e, 'idle'); end(); }
      return;
    }
  }
  function ring() { return [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]].map(([dx, dy]) => [e.x + dx, e.y + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2); }
  function ball() { // t3 0x14: up and away, a shake, then three rounds of rocks
    const R = P.rocks.value, d = dmg('rocks'), aim = !dazed(e) && rnd(api, 8) <= pv(R.aim, v);
    m.rocksOut = (m.rocksOut || 0) + 1;
    obj(api, e, { fx: e.x - 26 / PANEL, z: 74, step(h) {
      if (h.t < R.rise) { h.fx -= 6 / PANEL; h.z += 6; h.draw = { key: 'bn5flailball', seq: 'ball', x: h.fx, y: e.y, z: h.z }; return true; }
      h.draw = null;
      if (h.t === R.rise) s.effects.push({ kind: 'shake', t: 0, life: R.shake });
      const k = h.t - R.rise - R.first;
      if (k >= 0 && k % R.gap === 0 && k / R.gap < R.rounds) drop(aim, d);
      if (k >= R.rounds * R.gap) { m.rocksOut--; return false; }
      return true; } });
  }
  function drop(aim, d) { // 0x80C7090: up to 3 panels of MegaMan's area, his own first when aimed
    const R = P.rocks.value, area = [];
    for (let x = 0; x <= 5; x++) for (let y = 0; y <= 2; y++) if (api.side(x, y) === 'p' && standable(s, x, y) && !(aim && x === p.x && y === p.y)) area.push([x, y]);
    for (let i = area.length - 1; i > 0; i--) { const j = rnd(api, i + 1); [area[i], area[j]] = [area[j], area[i]]; }
    const cells = (aim ? [[p.x, p.y], ...area] : area).slice(0, R.per);
    for (const [x, y] of cells) obj(api, e, { z: R.from, vz: 0, lit: [[x, y]], hit: false, step(h) {
      h.vz += R.gravity; h.z -= h.vz;
      h.draw = { key: 'bn5rock', seq: 'rock', x, y, z: Math.max(0, h.z) };
      if (!h.hit && h.z < R.hitBelow && p.x === x && p.y === y) { h.hit = true; api.hitPlayerCells([[x, y]], d); }
      if (h.z <= 0) { s.effects.push({ kind: 'blast', x, y, t: 0 }); return false; }
      return true; } });
  }
  function flail() { // t3 0x15: down his row, hitting each panel it enters
    const F = P.flail.value, sp = pv(F.speed, v), d = dmg('flail'), y = e.y;
    obj(api, e, { fx: e.x - F.from / PANEL, cell: null, step(h) {
      h.fx -= sp / PANEL; const x = Math.round(h.fx);
      if (x !== h.cell) { h.cell = x; h.done = false; }
      if (!h.done && x === p.x && y === p.y) { h.done = true; api.hitPlayerCells([[x, y]], d); }
      h.lit = x >= 0 ? [[x, y]] : null;
      h.draw = { key: 'bn5flailball', seq: 'ball', x: h.fx, y, z: F.z };
      return h.fx > -1.5; } });
  }
  function swing() { // t3 0x17: once round him at 30 px, 8 / 256 of a turn a frame
    const W = P.swing.value, d = dmg('swing'), cx = e.x, cy = e.y;
    obj(api, e, { cell: null, step(h) {
      const a = h.t * 2 * Math.PI / W.turn, ox = Math.cos(a) * W.radius, oy = Math.sin(a) * W.radius;
      const x = cx + Math.round(ox / PANEL + Math.sign(ox) * 0.0001), y = cy + Math.round(oy / 24);
      if (`${x},${y}` !== h.cell) { h.cell = `${x},${y}`; if (p.x === x && p.y === y && !(x === cx && y === cy)) api.hitPlayerCells([[x, y]], d); }
      h.lit = x >= 0 && x <= 5 && y >= 0 && y <= 2 ? [[x, y]] : null;
      h.draw = { key: 'bn5flailball', seq: 'ball', x: cx + ox / PANEL, y: cy + oy / 24, z: 16 };
      return h.t < W.turn; } });
  }
  function panlGrab() { // chip 0x74: the panel in front of him becomes his
    const x = e.x - 1, c = s.panels[e.y]?.[x];
    if (!c || c.side !== 'p') return;
    if (p.x === x && p.y === e.y) api.hitPlayerCells([[x, e.y]], P.grab.value.damage);
    else { c.side = 'e'; c.stolenT = GRAB_RETURN; s.effects.push({ kind: 'grabland', x, y: e.y, t: 0 }); }
  }
  function decide() {
    if ((m.a || 0) >= 2) { m.a = 0; if (!m.rocksOut) { m.b = (m.b || 0) + 1; return go(e, 'rocks', null); } }
    if ((m.b || 0) >= 4) {
      m.b = 0; m.a = (m.a || 0) + 1;
      let cols = 0; for (let x = e.x - 1; x >= 0 && api.side(x, e.y) !== 'e'; x--) cols++;
      if (cols >= P.grab.value.cols && m.grabT >= P.grab.value.every) { m.grabT = 0; panlGrab(); }
      if (api.side(e.x - 1, e.y) === 'e' && !api.at(e.x - 1, e.y) && standable(s, e.x - 1, e.y)) return go(e, 'step', 'idle');
      return;
    }
    const next = st => { m.a = (m.a || 0) + 1; m.b = (m.b || 0) + 1; go(e, st, null); };
    if (p.x === e.x - 1) return next('swing');
    if (p.y === e.y) return next('flail');
    if (!m.rocksOut) return next('rocks');
  }
}

// ======================= ToadMan =======================
// AI table 0x80FC2B0: 7 hop between lily pads, 8 wave, 9 ambush from a sea panel, 0xA tadpole, 0xB the opening jump.
function toadman(e, api) {
  const P = NAVI_AI.ToadMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const dmg = k => pv(P.damage.value[k], v), PADS = P.pads.value.cells, H = P.pads.value.hop;
  const done = () => go(e, 'decide', 'idle');
  const seaBeside = () => [p.x + 1, p.x - 1].filter(x => api.panelType(x, p.y) === 'sea' && (!api.at(x, p.y) || api.at(x, p.y) === e));
  if (!m.init) { // 0x80FC5E4: the two lily pads
    m.init = true; m.pad = null; m.t = 0; m.a = m.b = m.c = 0; e.hidden = true;
    for (const [x, y] of PADS) obj(api, e, { panelObject: [x, y], step(h) { h.draw = { key: 'bn5lilypad', seq: 'pad', x, y, z: 0 }; return e.hp > 0; } }); // a field object on its panel: area steals pass it by (engine panelHeld)
    go(e, 'intro', null);
  }
  m.tadOut = !!(m.tad && m.tad.hp > 0 && s.enemies.includes(m.tad)); // +0x70
  if (!m.tadOut) m.t++;
  switch (e.state) {
    case 'intro': { // attack 0xB: up from the middle, down onto a pad
      if (e.stateT === 0) { e.hidden = false; e.x = 4; e.y = 1; e.drawX = 4; e.drawY = 1; e.z = 0; setAnim(e, 'jump'); }
      if (e.stateT < 15) { e.z += 12; return; }
      if (e.stateT === 15) { m.pad = rnd(api, 2); [e.x, e.y] = PADS[m.pad]; e.drawX = e.x; e.drawY = e.y; }
      if (e.stateT < 28) { e.z = Math.max(0, e.z - 12); return; }
      if (e.stateT === 28) { e.z = 0; setAnim(e, 'land'); snd(api, 0xEB); } // 0x80FC8B2
      if (e.stateT >= 35) done();
      return;
    }
    case 'decide': return decide();
    case 'hop': {
      const pre = pv(H.pre, v);
      if (e.stateT === pre) setAnim(e, 'vanish');
      if (e.stateT === pre + H.vanish) { m.pad = 1 - m.pad; [e.x, e.y] = PADS[m.pad]; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'appear'); }
      if (e.stateT === pre + H.vanish + H.appear) setAnim(e, 'idle');
      if (e.stateT >= pre + H.vanish + H.appear + pv(H.after, v)) done();
      return;
    }
    case 'wave': {
      const W = P.wave.value;
      if (e.stateT === 0) setAnim(e, 'sing');
      if (e.stateT === W.sing) { setAnim(e, 'sing2'); counter(e, 10); wave(e.x - 1, e.y, !dazed(e)); snd(api, 0x117); } // 0x80FCAB4
      if (e.stateT >= W.sing + W.end) { setAnim(e, 'idle'); done(); }
      return;
    }
    case 'tadpole': {
      const T = P.tadpole.value;
      if (e.stateT === 0) { setAnim(e, 'throw'); counter(e, 10); }
      if (e.stateT === T.at) { tadpole(); snd(api, 0xB2); } // 0x80FCD4A
      if (e.stateT === T.anim) setAnim(e, 'idle');
      if (e.stateT >= T.anim + T.end) done();
      return;
    }
    case 'ambushwait': if (e.stateT >= P.ambush.value.wait) go(e, 'ambush', null); return;
    case 'ambush': {
      const A = P.ambush.value, t = e.stateT, t1 = A.vanish, t2 = t1 + A.appear + A.pause, t3 = t2 + A.rise, t4 = t3 + A.stomp, t5 = t4 + A.after;
      if (t === 0) { setAnim(e, 'vanish'); }
      if (t === t1) {
        const opts = seaBeside(); if (!opts.length) { setAnim(e, 'appear'); return done(); }
        [e.x, e.y] = [pick(opts, api), p.y]; e.drawX = e.x; e.drawY = e.y; m.pad = null; setAnim(e, 'appear'); snd(api, 0xE2); snd(api, 0xE1); s.effects.push({ kind: 'puff', x: e.x, y: e.y, t: 0 }); /* 0x80FCB66 / 0x80FCB7E */
      }
      if (t === t1 + A.appear) setAnim(e, 'idle');
      if (t === t2) { setAnim(e, 'leap'); e.highlight = [[[e.x - 1, e.y]]]; }
      if (t > t2 && t <= t3) e.z = (e.z || 0) + 4;
      if (t === t3) { e.highlight = null; e.z = 0; setAnim(e, 'stomp'); counter(e, 10); }
      if (t === t3 + A.hitAt) { api.hitPlayerCells([[e.x - 1, e.y]], dmg('ambush')); s.effects.push({ kind: 'blast', x: e.x - 1, y: e.y, t: 0 }); }
      if (t === t4) setAnim(e, 'idle');
      if (t === t5) setAnim(e, 'vanish');
      if (t === t5 + A.back) { m.pad = rnd(api, 2); [e.x, e.y] = PADS[m.pad]; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'appear'); }
      if (t >= t5 + A.back + 4 + A.end) { setAnim(e, 'idle'); done(); }
      return;
    }
  }
  function wave(x, y, homing) { // t3 0x81: 20 frames on its panel; after 12 the next a column on, a row nearer MegaMan
    const W = P.wave.value, d = dmg('wave');
    if (x < 0 || x > 5 || y < 0 || y > 2) return;
    obj(api, e, { lit: [[x, y]], hit: false, step(h) {
      h.draw = { key: 'bn5toadwave', seq: 'wave', x, y, z: 0 };
      if (!h.hit && p.x === x && p.y === y) { h.hit = true; api.hitPlayerCells([[x, y]], d, { status: W.status }); return false; }
      if (h.t === W.next) wave(x - 1, homing ? y + Math.sign(p.y - y) : y, homing);
      return h.t < W.life; } });
  }
  function tadpole() { // t3 0x7C (HP 3 / 6 / 9 / 12): arcs onto MegaMan's front column, hits, turns the panel to sea, hops a column on
    const T = P.tadpole.value, d = dmg('tadpole');
    let fx = -1; for (let x = 5; x >= 0 && fx < 0; x--) if ([0, 1, 2].some(y => api.side(x, y) === 'p')) fx = x;
    if (fx < 0) return;
    const ty = pick([0, 1, 2].filter(y => api.side(fx, y) === 'p'), api); // 0x80FCEAE / 0x80FD01C: a random row of the nearest column
    const hp = pv(T.hp, v);
    m.tad = body(api, e, { sprite: 'bn5tadpole', anim: 'fly', hp, x: fx, y: ty, drawX: e.x - 0.5, drawY: e.y, z: 0, airborne: true, noFlip: true,
      from: [e.x - 0.5, e.y], to: [fx, ty], k: 0, stepFn(h) {
      const [x0, y0] = h.from, [x1, y1] = h.to, f = h.k / T.flight;
      if (h.k < T.flight) { h.airborne = true; h.anim = 'fly'; h.drawX = x0 + (x1 - x0) * f; h.drawY = y0 + (y1 - y0) * f; h.z = 120 * f * (1 - f); if (x1 >= 0 && x1 <= 5) h.highlight = [[[x1, y1]]]; }
      if (h.k === T.flight) { // landing: the collision region on, the panel turns sea
        if (x1 < 0 || x1 > 5) return false;
        h.highlight = null; h.airborne = false; h.anim = 'land'; h.z = 0; h.x = x1; h.y = y1; h.drawX = x1; h.drawY = y1;
        if (p.x === x1 && p.y === y1) { api.hitPlayerCells([[x1, y1]], d); snd(api, 0x70); }
        if (standable(s, x1, y1)) api.setPanel(x1, y1, 'sea');
        s.effects.push({ kind: 'puff', x: x1, y: y1, t: 0 });
      }
      if (h.k === T.flight + T.sea) { // 0x80D5DEC: a column on, a random row
        const nx = x1 - 1; snd(api, 0x116); /* 0x80D5CEC */ h.from = [x1, y1]; h.to = [nx, nx >= 0 ? pick([0, 1, 2].filter(y => standable(s, nx, y)), api) ?? rnd(api, 3) : rnd(api, 3)]; h.k = 0; return true;
      }
      h.k++; return true; } });
  }
  function decide() {
    if (m.t > pv([65, 60, 55, 50], v)) { m.t = 0; m.b++; }
    if (p.paralyzed > 0 && seaBeside().length) return go(e, 'ambushwait', null);
    if (!m.tadOut) {
      if (m.c >= 1 && m.b >= 1) { m.c = 0; if (seaBeside().length) { m.b = 0; return go(e, 'ambush', null); } return; }
      if (m.a >= 2 && m.b >= 2) { m.a = m.b = 0; m.c++; return go(e, 'tadpole', null); }
      if (m.b > 2) { m.b = 0; m.a++; return go(e, 'wave', null); }
    }
    if (p.y === e.y && m.pad !== null) return go(e, 'hop', 'idle');
  }
}

// ======================= ShadeMan =======================
// AI table 0x80FD18C: 7 move, 8 noise crash (and the bite at low HP), 9 bats, 0xA claw.
function shademan(e, api) {
  const P = NAVI_AI.ShadeMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const dmg = k => pv(P.damage.value[k], v), MV = P.move.value;
  const done = () => { e.faceBack = false; go(e, 'decide', 'idle'); };
  const free = (x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(s, x, y) && (!api.at(x, y) || api.at(x, y) === e) && !(p.x === x && p.y === y);
  const warp = (dest, after, wait = 0) => { e.dest = dest; e.after = after; e.afterWait = wait; go(e, 'vanish', 'vanish'); };
  m.a ??= 0; m.b ??= 0;
  switch (e.state) {
    case 'idle': case 'decide': return decide();
    case 'vanish': if (e.stateT >= MV.vanish) { if (e.dest) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; } go(e, 'appear', 'appear'); } return;
    case 'appear': if (e.stateT < MV.appear) return; setAnim(e, 'idle'); if (e.after === 'move') return go(e, 'wait', null); return go(e, e.after, null);
    case 'wait': if (e.stateT >= e.afterWait) done(); return;
    case 'noise': {
      const N = P.noise.value, t = e.stateT - N.wait;
      if (t === 0) { setAnim(e, 'cast'); counter(e, 0x1E); e.highlight = [[[e.x - 1, e.y]]]; snd(api, 0xDE); } // 0x80FD766
      if (t === N.cast) { e.highlight = null; noise(); snd(api, 0xDE); } // 0x80FD91C
      if (t === N.cast + N.after) setAnim(e, 'fold');
      if (t === N.cast + N.after + N.end) setAnim(e, 'idle');
      if (t >= N.cast + N.after + N.end + N.back) {
        if (m.bite) { m.bite = false; const bx = p.x - 1; if (free(bx, p.y)) return warp([bx, p.y], 'bite'); }
        warp(m.home, 'move', pv(MV.waits[0], v));
      }
      return;
    }
    case 'bite': {
      const B = P.bite.value, t = e.stateT;
      if (t === 0) { e.faceBack = true; setAnim(e, 'lunge'); snd(api, 0x12A); } // 0x80FD8F6
      if (t === 0xE) counter(e, 0x10);
      if (t >= B.approach && t < B.approach + B.window && !m.bit && p.x === e.x + 1 && p.y === e.y && !(p.invuln > 0)) {
        m.bit = true; const d = dmg('bite'); api.hitPlayerCells([[p.x, p.y]], d); e.hp = Math.min(e.maxHp, e.hp + d); setAnim(e, 'bite');
      }
      if (t === B.approach + B.window && !m.bit) setAnim(e, 'bite');
      if (t >= B.approach + B.window + B.chew) { m.bit = false; e.faceBack = false; warp(m.home, 'move', B.end); }
      return;
    }
    case 'bats': {
      const B = P.bats.value, t = e.stateT - B.wait;
      if (t === 0) { setAnim(e, 'cast'); counter(e, 0x19); bats(); snd(api, 0xDE); snd(api, 0x90); } // 0x80FD59A / 0x80FD5C2
      if (t === B.after + B.rest) setAnim(e, 'fold');
      if (t === B.after + B.rest + B.fold) setAnim(e, 'idle');
      if (t >= B.after + B.rest + B.fold + B.end) {
        if (m.afterBats) { m.afterBats = false; m.a = m.b = 0; if (rnd(api, 16) >= pv([8, 10, 12, 14], v)) { m.home = [e.x, e.y]; return noiseGo(false); } } // state 0xC
        done();
      }
      return;
    }
    case 'claw': {
      const C = P.claw.value, t = e.stateT;
      if (t === 0) { setAnim(e, 'clawup'); counter(e, 0x1B); }
      if (t === C.windup) { setAnim(e, 'claw'); counter(e, 6); snd(api, 0x10A); } // 0x8103CD4
      if (t === C.windup + C.hitAt) { api.hitPlayerCells([[e.x - 1, e.y]], dmg('claw')); s.effects.push({ kind: 'hit', x: e.x - 1, y: e.y, t: 0 }); }
      if (t === C.windup + C.swing) setAnim(e, 'idle');
      if (t >= C.windup + C.swing + C.end) warp(m.home, 'move', 0);
      return;
    }
  }
  function noise() { // t3 0xE: region 0x15 for 60 frames, one hit; paralysis or confusion
    const N = P.noise.value, st = pv(N.status[rnd(api, 2)], v), d = dmg('noise'), x = e.x - 1, y = e.y;
    const cells = [[x, y], [x - 1, y - 1], [x - 1, y + 1], [x - 1, y]].filter(([cx, cy]) => cx >= 0 && cy >= 0 && cy <= 2);
    obj(api, e, { lit: cells, hit: false, step(h) {
      h.draw = { key: 'shademan', seq: 'noise', x: x - 1, y, z: 0, flip: true };
      if (!h.hit && cells.some(([cx, cy]) => p.x === cx && p.y === cy)) { h.hit = true; api.hitPlayerCells(cells, d, { status: st }); snd(api, 0xF3); } // 0x80C666C
      return h.t < N.life; } });
  }
  function bats() { // t3 0x10 on up to N free panels around him
    const B = P.bats.value, d = dmg('bats'), [hb, hn] = B.hp[Math.min(v, 3)];
    const spots = B.spots.map(([dx, dy]) => [e.x + dx, e.y + dy]).filter(([x, y]) => free(x, y) && api.side(x, y) === 'e');
    for (let i = spots.length - 1; i > 0; i--) { const j = rnd(api, i + 1); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    for (const [x, y] of spots.slice(0, pv(B.count, v))) {
      const sp = B.speed[Math.min(v, 3)][rnd(api, 2)] / PANEL;
      body(api, e, { sprite: 'shademan', anim: 'bat', hp: hb + rnd(api, hn), x, y, drawX: x, drawY: y, fx: x, fy: y, t: 0, vx: -sp, vy: 0, cell: `${x},${y}`, stepFn(h) {
        h.t++; if (h.t <= B.hold) return true; if ((h.t - B.hold) % 16 === 1) snd(api, 0x130); // 0x80C699A: every 16 frames
        h.fx += h.vx; h.fy += h.vy; h.drawX = h.fx; h.drawY = h.fy;
        const cx = Math.round(h.fx), cy = Math.round(h.fy), key = `${cx},${cy}`;
        if (key !== h.cell) { h.cell = key; h.x = Math.max(0, Math.min(5, cx)); h.y = Math.max(0, Math.min(2, cy));
          if (cx === p.x && cy === p.y) { api.hitPlayerCells([[cx, cy]], d); snd(api, 0x70); return false; } // 0x80C6954
          if (h.vy === 0 && cx <= p.x && cy !== p.y) { h.vy = Math.sign(p.y - cy) * sp; h.vx = 0; h.fx = cx; } // byte 7: turn toward his row
        }
        return h.fx > -0.6 && h.fy > -0.6 && h.fy < 2.6; } });
    }
  }
  function moveGo(wait) { const opts = freePanels(e, api).filter(([x, y]) => y !== p.y); return warp(pick(opts.length ? opts : freePanels(e, api), api) || [e.x, e.y], 'move', wait); }
  function noiseGo(withBite) { // 0x80FDBA4: two panels in front of MegaMan, else one
    m.home = [e.x, e.y]; m.bite = withBite;
    const t = [p.x + 2, p.x + 1].map(x => [x, p.y]).find(([x, y]) => free(x, y) && api.side(x, y) === 'e');
    return t ? warp(t, 'noise') : warp([e.x, e.y], 'noise');
  }
  function decide() {
    if (m.a + 1 < 4) { m.a++; return moveGo(pv(MV.waits[rnd(api, 3)], v)); }
    m.a++;
    if (m.b === 0) {
      if (api.side(p.x + 1, p.y) === 'e' && !dazed(e) && free(p.x + 1, p.y)) { m.b = 1; m.home = [e.x, e.y]; return warp([p.x + 1, p.y], 'claw'); }
      if (rnd(api, 16) < 12) { m.b = 1; m.a = 0; return noiseGo(false); }
      m.a = Math.max(0, m.a - 3); m.home = null; return warp(pick(freePanels(e, api).filter(([x, y]) => y !== p.y), api) || [e.x, e.y], 'bats');
    }
    if (e.hp < e.maxHp / 2 && rnd(api, 2)) { m.a = m.b = 0; return noiseGo(true); }
    m.afterBats = true; return go(e, 'bats', null);
  }
}

// ======================= BlizzardMan =======================
// AI table 0x80FDDE8: 7 move, 8 two snowball kicks, 9 breath (ice), 0xA roll.
function blizzardman(e, api) {
  const P = NAVI_AI.BlizzardMan, s = api.s, p = s.player, v = e.variant, m = e.mem, MV = P.move.value;
  const dmg = k => pv(P.damage.value[k], v);
  const done = () => { e.airborne = false; go(e, 'decide', 'idle'); };
  const own = () => freePanels(e, api);
  const rowPanels = () => own().filter(([, y]) => y === p.y);
  const front = y => own().filter(([, py]) => py === y).sort((a, b) => a[0] - b[0])[0]; // sub_800D120 from game column 1 rightward: his front-most free panel in that row
  const warp = (dest, after) => { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); };
  m.a ??= 0; m.b ??= 0; m.c ??= 0;
  switch (e.state) {
    case 'idle': case 'decide': return decide();
    case 'vanish': if (e.stateT >= (e.vanishT ?? MV.vanish)) { if (e.dest) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; } go(e, 'appear', 'appear'); } return;
    case 'appear': if (e.stateT < MV.appear) return; setAnim(e, 'idle'); return go(e, e.after, null);
    case 'move': if (e.stateT >= pv(MV.wait, v) + (dazed(e) ? MV.dazed : 0)) done(); return;
    case 'kick': {
      const K = P.kicks.value, k = m.kick, t = e.stateT - K.appear[k];
      if (t === 0) { setAnim(e, 'kick'); counter(e, 10); }
      if (t === K.kick && !dazed(e)) { snowball(); snd(api, 0x132); } // 0x80FE25E
      const g = K.gap[Math.min(v, 3)][k];
      if (t === K.kick + g) {
        setAnim(e, 'idle');
        if (k === 0) { // 0x80FEB74: a row next to his (0x80FEC28: top → middle, middle → top / bottom, bottom → middle), MegaMan's if it is one
          m.kick = 1; const rows = [[1], [0, 2], [1]][e.y], dest = rows.includes(p.y) ? front(p.y) : pick(rows.map(front).filter(Boolean), api);
          if (dest) { [e.x, e.y] = dest; e.drawX = e.x; e.drawY = e.y; } return go(e, 'kick', null); }
        return go(e, 'kickend', null);
      }
      return;
    }
    case 'kickend': if (e.stateT >= pv(P.kicks.value.end, v)) done(); return;
    case 'breath': {
      const B = P.breath.value, w = pv(B.windup, v);
      if (e.stateT === 0) setAnim(e, 'breathe');
      if (e.stateT === w) { setAnim(e, 'blow'); counter(e, 10); breath(); snd(api, 0xAD); } // 0x80FE41A
      if (e.stateT >= w + B.life + B.end) { setAnim(e, 'idle'); done(); }
      return;
    }
    case 'roll': {
      const R = P.roll.value, t = e.stateT;
      if (t === 0) setAnim(e, 'curl');
      if (t === R.windup) { setAnim(e, 'roll'); counter(e, 0x10); snd(api, 0xE3); /* 0x80FE5CE */ m.dir = -1; m.fx = e.x; m.back = v >= R.back; m.cell = e.x; m.home = [e.x, e.y]; e.airborne = true; }
      if (t > R.windup) {
        m.fx += m.dir * pv(R.speed, v) / PANEL; e.drawX = m.fx; const cx = Math.round(m.fx);
        if (cx !== m.cell) { m.cell = cx; if (cx === p.x && e.y === p.y) { api.hitPlayerCells([[cx, e.y]], dmg('roll')); snd(api, 0x85); } }
        if (m.fx < -1 || m.fx > 6.2) {
          if (m.back && m.dir < 0) { m.back = false; m.dir = 1; snd(api, 0xE3); return; } // 0x80FE70E
          e.airborne = false; e.drawX = e.x; setAnim(e, 'idle'); snd(api, 0xC0); // 0x80FE73E: shake, sound 0xC0
          return warp(pick(own(), api) || m.home, 'move');
        }
      }
      return;
    }
  }
  function snowball() { // t3 0x26: 50 HP, 0.5 then 3.5 px a frame down the row
    const K = P.kicks.value.ball, d = dmg('snowball'), y = e.y, x0 = e.x - K.from / PANEL;
    body(api, e, { sprite: 'blizzardman', anim: 'ball', hp: K.hp, x: Math.round(x0), y, drawX: x0, drawY: y, fx: x0, t: 0, stepFn(h) {
      h.fx -= (h.t++ === 0 ? K.first : K.speed) / PANEL; h.drawX = h.fx; const cx = Math.round(h.fx);
      if (cx < 0 || !standable(s, cx, y)) return false;
      h.x = cx; h.highlight = cx - 1 >= 0 ? [[[cx - 1, y]]] : null;
      if (cx === p.x && y === p.y) { api.hitPlayerCells([[cx, y]], d); snd(api, 0x85); return false; } // 0x80C9860
      return true; } });
  }
  function breath() { // t3 0x27: the two panels in front, 40 frames; ice from V2
    const B = P.breath.value, d = dmg('breath'), cells = [[e.x - 1, e.y], [e.x - 2, e.y]].filter(([x]) => x >= 0);
    if (v >= 1) for (const [x, y] of cells) if (standable(s, x, y)) { api.setPanel(x, y, 'ice'); snd(api, 0x118); } // 0x80C99CC
    obj(api, e, { lit: cells, hit: false, step(h) {
      h.draw = { key: 'blizzardman', seq: 'breath', x: e.x - 1, y: e.y, z: 0, flip: true };
      if (!h.hit && cells.some(([x, y]) => p.x === x && p.y === y)) { h.hit = true; api.hitPlayerCells(cells, d); }
      return h.t < B.life; } });
  }
  function decide() {
    if (m.a >= 1) { m.a = m.c = 0; // 0x80FED1C: his front-most panel in MegaMan's row; Blind / Confused: a random panel of his back-most column with room
      const dest = dazed(e) ? pick([5, 4, 3].map(x => own().filter(([px]) => px === x)).find(l => l.length) || [], api) : front(p.y); return warp(dest || [e.x, e.y], 'roll'); }
    if (m.b >= 2) {
      if (m.c >= 1) { m.c = 0; m.a++; m.b = 0; return warp(front(p.y) || [e.x, e.y], 'breath'); }
      m.c++; return warp(pick(own(), api) || [e.x, e.y], 'move');
    }
    if (m.c >= 2 + rnd(api, 2)) { m.c = 0; m.b++; m.kick = 0; return warp(front(p.y) || [e.x, e.y], 'kick'); } // 0x80FE994
    m.c++; return warp(pick(own(), api) || [e.x, e.y], 'move');
  }
}

// ======================= CloudMan =======================
// AI table 0x80FEE9C: 7 move, 8 thunder (4 thunderclouds by MegaMan), 9 cloud cover. Clouds on his side fire paralysing shots.
function cloudman(e, api) {
  const P = NAVI_AI.CloudMan, s = api.s, p = s.player, v = e.variant, m = e.mem, C = P.clouds.value;
  const dmg = k => pv(P.damage.value[k], v);
  const done = () => go(e, 'decide', 'idle');
  const warp = (dest, after) => { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); };
  const busy = () => e.state === 'thunder' || e.state === 'cover';
  if (!m.init) { m.init = true; m.a = m.b = 0; m.clouds = []; m.dir = [-1, -1, 1][e.y]; /* 0x80FF00C by row */ m.cool = pv(C.every, v); for (let i = 0; i < pv(C.count, v); i++) cloud(); }
  // the cloud manager t3 0x5F
  m.clouds = m.clouds.filter(c => c.hp > 0 && s.enemies.includes(c));
  for (const r of m.respawn || []) if (--r.t <= 0) cloud(); m.respawn = (m.respawn || []).filter(r => r.t > 0);
  if (!(p.paralyzed > 0) && !busy() && --m.cool <= 0) {
    const c = m.clouds.filter(c => c.y === p.y && c.state === 'idle').sort((a, b) => a.x - b.x)[0];
    if (c) { c.state = 'fire'; c.t = 0; m.cool = pv(C.every, v); }
  }
  switch (e.state) {
    case 'idle': case 'decide': return decide();
    case 'vanish': if (e.stateT >= P.move.value.vanish) { if (e.dest) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; } go(e, 'appear', 'appear'); } return;
    case 'appear': if (e.stateT < P.move.value.appear) return; setAnim(e, 'idle'); return go(e, e.after, null);
    case 'drift': { // attack 7 0x80FF0D0: up / down his column at 0.42–0.56 px a frame, turning at the edges (not in the middle row)
      const sp = pv(P.move.value.speed, v) / 24;
      if (e.stateT === 0) {
        if (e.y !== 1) m.dir = -m.dir;
        // the panel test 0x800B350 with table 0x80FF15C (enemy side): flag 0x20 needed, 0xF880080 (characters and support
        // objects) not allowed — his clouds are attack objects (t3 0x37 / 0x40), so he drifts through them
        const mine = o => m.clouds.includes(o) || (m.cover || []).includes(o);
        const blocked = ny => ny < 0 || ny > 2 || !standable(s, e.x, ny) || api.side(e.x, ny) !== 'e' || (api.at(e.x, ny) && !mine(api.at(e.x, ny)));
        let ny = e.y + m.dir; if (blocked(ny)) { m.dir = -m.dir; ny = e.y + m.dir; }
        if (blocked(ny)) return done();
        m.fy = e.y; m.ny = ny;
      }
      if (m.ny === undefined) return done();
      m.fy += m.dir * sp; e.drawY = m.fy;
      if (Math.abs(m.fy - m.ny) < sp || (m.dir > 0 ? m.fy > m.ny : m.fy < m.ny)) { e.y = m.ny; e.drawY = e.y; m.ny = undefined; e.afterWait = P.move.value.wait + (dazed(e) ? P.move.value.dazed : 0); go(e, 'move', null); }
      return;
    }
    case 'move': if (e.stateT >= (e.afterWait ?? 1)) done(); return;
    case 'thunder': {
      const T = P.thunder.value, t = e.stateT - T.windup;
      if (e.stateT === 0) { setAnim(e, 'raise'); counter(e, 0x10); m.mode = 0; }
      if (t < 0) return;
      if (t === 0) setAnim(e, 'cast');
      const gap = pv(T.gap, v), k = t / gap;
      if (Number.isInteger(k) && k < T.strikes) thundercloud();
      if (t >= (T.strikes - 1) * gap + pv(T.form, v) + T.flash + T.strike + T.fade) { setAnim(e, 'idle'); done(); }
      return;
    }
    case 'cover': {
      const V = P.cover.value, t = e.stateT, ride = pv(V.ride, v);
      if (t === 0) { setAnim(e, 'cast'); m.home = [e.x, e.y]; }
      if (t === V.start) { e.airborne = true; e.hidden = true; }
      if (t === V.start + V.hide) coverClouds();
      if (t > V.start + V.hide && t < V.start + V.hide + ride) { // he rides the cloud in MegaMan's row
        // 0x80CDF68: he rides a cloud out of MegaMan's row, and moves to another when his comes into it
        if (!m.host || m.host.y === p.y) { const opts = (m.cover || []).filter(c => c.y !== p.y); if (opts.length) m.host = pick(opts, api); }
        const c = m.host; if (c) { e.x = c.x; e.y = c.y; e.drawX = c.drawX; e.drawY = c.drawY; }
      }
      if (t === V.start + V.hide + ride) { for (const c of m.cover || []) c.hp = 0; m.cover = []; m.host = null; [e.x, e.y] = m.home; e.drawX = e.x; e.drawY = e.y; e.airborne = false; e.hidden = false; setAnim(e, 'idle'); }
      if (t === V.start + V.hide + ride + pv(V.back, v)) setAnim(e, 'cast');
      if (t >= V.start + V.hide + ride + pv(V.back, v) + V.start) { setAnim(e, 'idle'); done(); }
      return;
    }
  }
  function cloud() { // t3 0x37 on his columns, a row each first
    const rows = [0, 1, 2].filter(y => !m.clouds.some(c => c.y === y));
    const opts = []; for (const x of C.cols) for (let y = 0; y < 3; y++) if (!api.at(x, y) && standable(s, x, y) && api.side(x, y) === 'e' && (!rows.length || rows.includes(y))) opts.push([x, y]);
    const at = pick(opts, api); if (!at) return;
    const c = body(api, e, { sprite: 'cloudman', anim: 'cloud', hp: C.hp, x: at[0], y: at[1], drawX: at[0], drawY: at[1], z: 16, t: 0, stepFn(h) {
      if (h.state === 'fire') {
        if (h.t === 0) h.anim = 'cloudfire';
        if (h.t === C.windup) { h.anim = 'cloud'; shot(h.x, h.y); }
        if (h.t >= C.windup + C.after) h.state = 'idle';
        h.t++;
      }
      return true; } });
    c.onGone = () => {}; m.clouds.push(c);
    const watch = c; obj(api, e, { step() { if (watch.hp <= 0 || !s.enemies.includes(watch)) { (m.respawn ||= []).push({ t: C.respawn }); return false; } return e.hp > 0; } });
  }
  function shot(x, y) { // t3 0xB: 3–4.5 px a frame, 8 panels, paralysis
    const S = C.shot, sp = pv(S.speed, v) / PANEL, d = dmg('cloud');
    obj(api, e, { fx: x - C.from / PANEL, n: 0, cell: x, step(h) {
      h.fx -= sp; const cx = Math.round(h.fx);
      if (cx !== h.cell) { h.cell = cx; if (++h.n > S.reach) return false; }
      h.draw = { key: 'bn5cloudshot', seq: 'shot', x: h.fx, y, z: 16, flip: true };
      if (cx === p.x && y === p.y) { api.hitPlayerCells([[cx, y]], d, { status: S.status }); snd(api, 0x85); return false; }
      return h.fx > -0.6; } });
  }
  function thundercloud() { // t3 0x3D beside MegaMan, above / below and left / right in turn
    const T = P.thunder.value, d = dmg('thunder');
    const ok = ([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'p' && standable(s, x, y) && !(p.x === x && p.y === y);
    const vert = [[p.x, p.y - 1], [p.x, p.y + 1]].filter(ok), hor = [[p.x - 1, p.y], [p.x + 1, p.y]].filter(ok);
    let list = dazed(e) ? [] : m.mode === 1 ? vert : m.mode === 2 ? hor : [...vert, ...hor];
    if (!list.length && !dazed(e) && m.mode) list = m.mode === 1 ? hor : vert;
    let at = pick(list, api);
    if (at && !dazed(e)) m.mode = vert.some(([x, y]) => x === at[0] && y === at[1]) ? 2 : 1;
    if (!at) { const all = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (ok([x, y])) all.push([x, y]); at = pick(all, api); m.mode = 0; }
    if (!at) return;
    const [x, y] = at, form = pv(T.form, v), cells = [[x, y], [x, y - 1], [x, y + 1], [x - 1, y], [x + 1, y]].filter(([cx, cy]) => cx >= 0 && cx <= 5 && cy >= 0 && cy <= 2);
    obj(api, e, { hit: false, step(h) {
      const t = h.t, seq = t < form ? 'tform' : t < form + T.flash ? 'tflash' : t < form + T.flash + T.strike ? 'tstrike' : 'tfade';
      h.draw = { key: 'cloudman', seq, x, y, z: 0, flip: true };
      h.lit = t >= form && t < form + T.flash ? cells : null; if (t === form + T.flash) snd(api, 0xBA); // 0x80CCD74
      if (t >= form + T.flash && t < form + T.flash + T.strike && !h.hit && cells.some(([cx, cy]) => p.x === cx && p.y === cy)) { h.hit = true; api.hitPlayerCells(cells, d); }
      return t < form + T.flash + T.strike + T.fade; } });
  }
  function coverClouds() { // 0x80CDE3A: one on each of his columns, the rest on free panels of them; t3 0x40 chase MegaMan (0x80CD4C0)
    const V = P.cover.value, d = dmg('cover'), n = pv(V.count, v), sp = pv(V.speed, v); m.cover = [];
    const cols = [3, 4, 5], spots = [];
    for (const x of cols) { const c = [0, 1, 2].filter(y => standable(s, x, y) && !api.at(x, y)); const y = pick(c, api); if (y !== undefined && spots.length < n) spots.push([x, y]); }
    const rest = []; for (const x of cols) for (const y of [0, 1, 2]) if (standable(s, x, y) && !api.at(x, y) && !spots.some(([sx, sy]) => sx === x && sy === y)) rest.push([x, y]);
    for (let i = rest.length - 1; i > 0; i--) { const j = rnd(api, i + 1); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    spots.push(...rest.slice(0, n - spots.length));
    const ok = (x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(s, x, y);
    const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    const steer = h => { // 0x80CD60E: toward MegaMan's row and column, one at random; on him / Blind or Confused: any way (0x80CD700)
      let opts = [];
      if (!dazed(e) && !(h.x === p.x && h.y === p.y)) { if (h.y !== p.y) opts.push(h.y > p.y ? 0 : 1); if (h.x !== p.x) opts.push(h.x > p.x ? 2 : 3); opts = opts.filter(k => ok(h.x + DIRS[k][0], h.y + DIRS[k][1])); }
      if (!opts.length) opts = [0, 1, 2, 3].filter(k => ok(h.x + DIRS[k][0], h.y + DIRS[k][1]));
      h.dir = opts.length ? DIRS[pick(opts, api)] : [0, 0];
    };
    for (const [x, y] of spots) m.cover.push(body(api, e, { sprite: 'cloudman', anim: 'cover', hp: 9999, noHp: true, x, y, drawX: x, drawY: y, fx: x, fy: y, t: 0, stepFn(h) {
      if (h.t++ === 0) { steer(h); snd(api, 0x133); } // t3 0x40 0x80CD490
      h.fx += h.dir[0] * sp / PANEL; h.fy += h.dir[1] * sp / 24; h.drawX = h.fx; h.drawY = h.fy;
      const cx = Math.round(h.fx), cy = Math.round(h.fy);
      if (cx !== h.x || cy !== h.y) { // a new panel: snap, collision on again, steer
        h.x = cx; h.y = cy; h.fx = cx; h.fy = cy; h.done = false; steer(h);
      }
      if (!h.done && p.x === h.x && p.y === h.y) { h.done = true; api.hitPlayerCells([[h.x, h.y]], d); }
      return true; } }));
  }
  function decide() {
    if (m.b >= 2 || m.a >= 3 || (p.paralyzed > 0 && rnd(api, 16) < pv([6, 8, 10, 12], v))) {
      m.a = 0; if (m.b < 2) { m.b++; return go(e, 'thunder', null); }
      m.b = 0; return go(e, 'cover', null);
    }
    m.a++; return go(e, 'drift', 'idle');
  }
}

// ======================= CosmoMan =======================
// AI table 0x80FF728: 7 move, 8 counter strike, 9 planets, 0xA planet drop, 0xB comets (below half HP).
function cosmoman(e, api) {
  const P = NAVI_AI.CosmoMan, s = api.s, p = s.player, v = e.variant, m = e.mem, MV = P.move.value;
  const dmg = () => pv(P.damage.value.all, v);
  const done = () => go(e, 'decide', 'idle');
  const own = () => freePanels(e, api);
  const warp = (dest, after) => { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); };
  m.a ??= 0; m.b ??= 0; m.c ??= 0;
  switch (e.state) {
    case 'idle': case 'decide': return decide();
    case 'vanish': if (e.stateT >= MV.vanish) { if (e.dest) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; } go(e, 'appear', 'appear'); } return;
    case 'appear': if (e.stateT < MV.appear) return; setAnim(e, 'idle'); return go(e, e.after, null);
    case 'settle': if (e.stateT >= pv(MV.settle, v)) { if (m.a >= 2) return done(); m.hit0 = e.hp; m.win = MV.window[rnd(api, 2)]; return go(e, 'watch', null); } return;
    case 'watch': // state 8: hit during the window → counter
      if (!dazed(e) && e.hp < m.hit0) return go(e, 'counter', null);
      if (e.stateT >= m.win) done(); return;
    case 'counter': {
      const C = P.counter.value, t = e.stateT;
      if (t === 0) { e.guard = true; setAnim(e, 'cast'); snd(api, 0xA0); } // 0x80D7102
      if (t === C.windup) strike(p.x, p.y);
      if (t === C.windup + C.form + C.mark + C.end) { e.guard = false; setAnim(e, 'idle'); }
      if (t >= C.windup + C.form + C.mark + C.end + C.wait) done();
      return;
    }
    case 'planets': {
      const PL = P.planets.value, t = e.stateT - PL.start, gap = pv(PL.gap, v);
      if (e.stateT === 0) { setAnim(e, 'cast'); counter(e, 10); const r = Math.min(2, p.y); m.pattern = PL.pick[r][rnd(api, 16)]; }
      if (t >= 0 && t % gap === 0 && t / gap < PL.count) planet(PL.rows[m.pattern][t / gap] - 1);
      if (t >= (PL.count - 1) * gap + PL.wait) { setAnim(e, 'idle'); done(); }
      return;
    }
    case 'drop': {
      const D = P.drop.value, t = e.stateT;
      if (t === 0) setAnim(e, 'wind');
      if (t === D.throwAt) { setAnim(e, 'throw'); counter(e, 0x10); }
      if (t === D.throwAt + 3) { drop(dazed(e) ? [e.x, e.y] : [p.x, p.y]); snd(api, 0x135); } // 0x80FFEE6
      if (t >= D.throwAt + 3 + D.end) { setAnim(e, 'idle'); done(); }
      return;
    }
    case 'comets': {
      const K = P.comets.value, t = e.stateT, gap = pv(K.gap, v);
      if (t === 0) { setAnim(e, 'rise'); counter(e, 10); m.rows = [0, 0]; snd(api, 0x13A); } // 0x8100020
      if (t === 10) { e.airborne = true; }
      if (t === K.rise) setAnim(e, 'float');
      const k = (t - K.rise) / gap;
      if (t >= K.rise && Number.isInteger(k) && k < K.count) comet();
      if (t >= K.rise + K.count * gap) { if (t === K.rise + K.count * gap) { e.airborne = false; setAnim(e, 'idle'); } if (t >= K.rise + K.count * gap + K.end) done(); }
      return;
    }
  }
  function strike(x, y) { // t4 0x45: the cross round MegaMan's panel lit, then a meteor t3 0x85 (0x80D6DC8) on it
    const C = P.counter.value, d = dmg();
    const cells = [[x, y], [x, y - 1], [x, y + 1], [x - 1, y], [x + 1, y]].filter(([cx, cy]) => cx >= 0 && cx <= 5 && cy >= 0 && cy <= 2);
    obj(api, e, { hit: false, step(h) {
      const t = h.t, fall = t - C.form - C.mark;
      h.draw = t < C.form ? { key: 'cosmoman', seq: 'strike', x, y, z: 0, flip: true } : null;
      h.lit = t >= C.form && t < C.form + C.mark ? cells.filter(([cx, cy]) => standable(s, cx, cy)) : null;
      if (fall >= 0 && fall < C.meteor.fall) h.draw = { key: 'cosmoman', seq: 'meteor', x: x + (16 - 2 * fall) / PANEL, y, z: 40 - 5 * fall, flip: true };
      if (fall === C.meteor.fall) { // 0x80D6F08: one region on each panel of the cross for 10 frames; the centre cracks
        if (!standable(s, x, y)) return false;
        s.effects.push({ kind: 'shake', t: 0, life: 20 }); crackPanel(s, x, y);
        for (const [cx, cy] of cells) s.effects.push({ kind: 'blast', x: cx, y: cy, t: 0 });
      }
      if (fall >= C.meteor.fall && fall < C.meteor.fall + C.meteor.linger && !h.hit && cells.some(([cx, cy]) => p.x === cx && p.y === cy && standable(s, cx, cy))) { h.hit = true; api.hitPlayerCells(cells, d); }
      return fall < C.meteor.fall + C.meteor.linger; } });
  }
  function planet(y) { // t3 0x6C (rings, HP) + t3 0x6D (guarded core): down a row, hitting the column it is in
    const PL = P.planets.value, sp = pv(PL.speed, v) / PANEL, d = dmg(), x0 = e.x - 20 / PANEL;
    const ring = pv(PL.hp, v), BIG = 9999; // the core is guarded: the planet takes hits on its rings' HP only, then flies on broken
    snd(api, 0x136); // 0x80FFDA6
    body(api, e, { sprite: 'cosmoman', anim: 'planet', hp: BIG, x: Math.round(x0), y, drawX: x0, drawY: y, fx: x0, t: 0, noFlip: true, stepFn(h) {
      const left = ring - (BIG - h.hp); h.showHp = h.broken ? '' : Math.max(0, left);
      if (!h.broken && left <= 0) { h.broken = true; h.anim = 'planetbroken'; h.guard = true; snd(api, 0x70); } // 0x80D365A
      h.t++; if (h.t <= 5) return true;
      if (h.t === 6 && !h.broken) h.anim = 'planetgo';
      h.fx -= sp; h.drawX = h.fx; const cx = Math.round(h.fx);
      if (cx !== h.cell) { h.cell = cx; h.x = Math.max(0, cx); h.hitRing = h.hitCore = false; }
      if (cx < 0) return false;
      if (!h.hitCore && p.x === cx && p.y === y) { h.hitCore = true; api.hitPlayerCells([[cx, y]], d); snd(api, 0x85); }
      if (!h.hitRing && !h.broken && p.x === cx && Math.abs(p.y - y) === 1) { h.hitRing = true; api.hitPlayerCells([[cx, p.y]], d); }
      return true; } });
  }
  function drop([tx, ty]) { // t3 0x70: off and up, then down on MegaMan's panel, a 20 px circle round it
    const D = P.drop.value, d = dmg();
    obj(api, e, { fx: e.x - 30 / PANEL, z: 16, step(h) {
      const t = h.t;
      if (t < D.up) { h.fx -= 4 / PANEL; h.z += 8; h.draw = { key: 'cosmoman', seq: 'drop', x: h.fx, y: e.y, z: h.z, flip: true }; return true; }
      if (t === D.up) { h.z = D.from; h.lit = [[tx, ty]]; }
      if (t < D.up + D.mark) { h.draw = null; return true; }
      if (h.z > 0) { h.z = Math.max(0, h.z - D.fall); h.draw = { key: 'cosmoman', seq: 'drop', x: tx, y: ty, z: h.z, flip: true }; if (h.z === 0) { h.lit = null; h.land = t; snd(api, 0x139); if (p.x === tx && p.y === ty) api.hitPlayerCells([[tx, ty]], d); } return true; } /* 0x80D3E06 */
      const o = t - h.land - D.rest; if (o < 0) { h.draw = { key: 'cosmoman', seq: 'landed', x: tx, y: ty, z: 0, flip: true }; return true; }
      if (o >= D.orbit.frames) { // 0x80D3E96: off downward (direction 0x80D3EEC[0]) at 0x80D3EC8, no more hits
        const ex = o - D.orbit.frames, sp = pv(D.exit, v) / 24, a0 = (32 + D.orbit.frames * D.orbit.turn) * 2 * Math.PI / 256;
        const fy = ty + Math.sin(a0) * D.orbit.radius / 24 + ex * sp; h.draw = { key: 'cosmoman', seq: 'landed', x: tx + Math.cos(a0) * D.orbit.radius / PANEL, y: fy, z: 0, flip: true };
        return fy < 2.6;
      }
      const a = (32 + o * D.orbit.turn) * 2 * Math.PI / 256, ox = Math.cos(a) * D.orbit.radius, oy = Math.sin(a) * D.orbit.radius;
      const cx = tx + Math.round(ox / PANEL), cy = ty + Math.round(oy / 24), key = cx + ',' + cy;
      if (key !== h.cell) { h.cell = key; if (p.x === cx && p.y === cy) api.hitPlayerCells([[cx, cy]], d); }
      h.draw = { key: 'cosmoman', seq: 'landed', x: tx + ox / PANEL, y: ty + oy / 24, z: 0, flip: true };
      return true; } });
  }
  function comet() { // t3 0x74: a row other than the last two
    const K = P.comets.value, opts = [0, 1, 2].filter(y => !m.rows.includes(y + 1)), y = opts.length ? pick(opts, api) : 1;
    m.rows = [m.rows[1], y + 1];
    const aimed = rnd(api, 16) >= K.aim, sp = pv(K.speed[aimed ? 1 : 0], v) / PANEL, d = dmg(); snd(api, aimed ? 0x137 : 0x138); /* 0x80D49D6 */
    obj(api, e, { fx: e.x - 20 / PANEL, fy: y, vy: 0, cell: null, step(h) {
      h.fx -= sp; h.fy += h.vy; const cx = Math.round(h.fx), cy = Math.round(h.fy);
      if (cx !== h.cell) { h.cell = cx; h.hit = false;
        if (aimed && h.vy === 0 && cx - 1 === p.x && Math.abs(p.y - cy) === 1) h.vy = Math.sign(p.y - cy) * 2.4 / 24; // 0x80D4AF6
      }
      if (h.vy && Math.abs(h.fy - Math.round(h.fy)) < Math.abs(h.vy) && Math.round(h.fy) === p.y) { h.fy = p.y; h.vy = 0; }
      h.draw = { key: 'cosmoman', seq: aimed ? 'comet2' : 'comet', x: h.fx, y: h.fy, z: 0, flip: true };
      if (!h.hit && cx === p.x && cy === p.y) { h.hit = true; api.hitPlayerCells([[cx, cy]], d); snd(api, 0x70); } // 0x80D4990
      return h.fx > -0.6 && h.fy > -0.6 && h.fy < 2.6; } });
  }
  function decide() {
    if (m.c >= 2) {
      if (m.a >= 2) { if (e.hp < e.maxHp / 2) { m.a = 0; m.c = 0; const mid = [5, 1]; return warp(!api.at(...mid) || api.at(...mid) === e ? mid : [e.x, e.y], 'comets'); } m.c = 0; }
      else { m.a++; return warp(pick(own().filter(([x, y]) => x !== e.x || y !== e.y), api) || [e.x, e.y], 'settle'); }
    }
    if (m.b >= 2 && m.a >= 2) { m.a = m.b = 0; m.c++; return warp(pick(own().filter(([x]) => x === 5), api) || [e.x, e.y], 'planets'); }
    if (m.a < 2) { m.a++; return warp(pick(own().filter(([x, y]) => x !== e.x || y !== e.y), api) || [e.x, e.y], 'settle'); }
    if (rnd(api, 2)) m.a = 0; else m.a--;
    m.b += 1 + rnd(api, 2);
    return go(e, 'drop', null);
  }
}

// ======================= LarkMan =======================
// AI table 0x810035C: 7 move, 8 shot, 9 dive, 0xA swoop.
function larkman(e, api) {
  const P = NAVI_AI.LarkMan, s = api.s, p = s.player, v = e.variant, m = e.mem, MV = P.move.value;
  const dmg = k => pv(P.damage.value[k], v);
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const warp = (dest, after) => { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); };
  const onField = (x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2;
  m.a ??= 0; m.b ??= 0; m.c ??= 0;
  switch (e.state) {
    case 'idle': if (--e.think > 0) return; return decide();
    case 'vanish': if (e.stateT >= MV.vanish) { if (e.dest) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; } go(e, 'appear', 'appear'); } return;
    case 'appear':
      if (e.stateT < MV.appear) return;
      if (e.after === 'move') return done(pv(MV.wait, v) + (dazed(e) ? 30 : 0));
      setAnim(e, 'idle'); return go(e, e.after, null);
    case 'shoot': {
      const S = P.shot.value, t = e.stateT;
      if (t === 0) { setAnim(e, 'shoot'); counter(e, 10); }
      if (t === S.fireAt) { shot(); snd(api, 0xFF); } // 0x8100800
      if (t === S.anim) setAnim(e, 'idle');
      if (t >= S.anim + S.wait) done(1);
      return;
    }
    case 'dive': case 'swoop': {
      const D = e.state === 'dive' ? P.dive.value : P.swoop.value, t = e.stateT;
      if (t === 0) { setAnim(e, 'vanish'); m.home = [e.x, e.y]; }
      if (t === D.vanish) { e.hidden = true; if (e.state === 'dive') diveMarks(); }
      if (t === D.vanish + (e.state === 'dive' ? D.mark : D.wait)) { counter(e, 10); m.flier = e.state === 'dive' ? dive() : swoop(); }
      if (t > D.vanish + 1 && m.flier) { // his body rides the object (collision 0x13 / 0x4D)
        const f = m.flier;
        if (f.done) { m.flier = null; [e.x, e.y] = m.home; e.drawX = e.x; e.drawY = e.y; e.airborne = false; e.hidden = false; return go(e, 'back', 'appear'); }
        if (onField(f.cx, f.cy)) { e.x = f.cx; e.y = f.cy; e.drawX = e.x; e.drawY = e.y; e.airborne = false; } else e.airborne = true;
      }
      return;
    }
    case 'back': {
      const D = m.after4 === 'swoop' ? P.swoop.value : P.dive.value;
      if (e.stateT === D.appear) setAnim(e, 'idle');
      if (e.stateT < D.appear + (m.after4 === 'swoop' ? D.idle : D.wait)) return;
      if (m.after4 === 'swoop' && m.follow) { m.follow = false; m.after4 = 'dive'; return go(e, 'dive', null); } // state 4 → attack 9
      m.after4 = null; return done(1);
    }
  }
  function decide() {
    if (m.b >= 2) {
      if (m.c >= 3) { m.b = m.c = 0; m.after4 = 'swoop'; m.follow = rnd(api, 16) < [0, 2, 4, 8][Math.min(v, 3)]; return go(e, 'swoop', null); } // 0x81004A0 is 16: always
      m.b = 0; m.c += 1 + rnd(api, 2); m.after4 = 'dive'; return go(e, 'dive', null);
    }
    if (m.a >= 3) { m.a = 0; m.b++; // picker 0x8100C10: a panel of his in MegaMan's row
      const row = freePanels(e, api).filter(([, y]) => y === p.y); return warp(pick(row, api) || [e.x, e.y], 'shoot'); }
    m.a++;
    return warp(pick(freePanels(e, api).filter(([x, y]) => x !== e.x || y !== e.y), api) || [e.x, e.y], 'move');
  }
  function shot() { // t3 0xB0
    const S = P.shot.value, sp = pv(S.speed, v) / PANEL, straight = dazed(e), d = dmg('shot');
    obj(api, e, { fx: e.x, fy: e.y, cx: e.x, cy: e.y, dir: -1, phase: 'out', step(h) {
      if (h.phase === 'turn') {
        h.tt++; h.fy = h.y0 + (h.y1 - h.y0) * (1 - Math.cos(Math.PI * h.tt / h.tn)) / 2; h.fx = 0.5 - 0.3 * Math.sin(Math.PI * h.tt / h.tn); // 0x80DC5C8: 12 px round x −80 (the back column's edge)
        if (h.tt >= h.tn) { h.phase = 'back'; h.fy = h.y1; h.dir = 1; }
      } else h.fx += h.dir * sp;
      const cx = Math.round(h.fx), cy = Math.round(h.fy);
      if (cx !== h.cx || cy !== h.cy) { h.cx = cx; h.cy = cy; if (onField(cx, cy)) api.hitPlayerCells([[cx, cy]], d); }
      if (h.phase === 'out' && !straight && cx === 0) { // 0x80DC4C8
        let to = onField(p.x, p.y) ? p.y : rnd(api, 3); if (to === cy) to = S.rows[cy][rnd(api, 2)];
        h.phase = 'turn'; h.tt = 0; h.tn = pv(S.turn[Math.abs(to - cy)], v); h.y0 = h.fy; h.y1 = to;
      }
      h.draw = { key: 'larkman', seq: h.dir < 0 ? 'shot' : 'shotback', x: h.fx, y: h.fy, flip: true };
      return h.fx > -1 && h.fx < 6.5;
    } });
  }
  function divePath() { // the panels t3 0xBA crosses, frame by frame (app columns = game − 1)
    const D = P.dive.value, pat = D.pattern[Math.max(0, Math.min(5, p.x))], sc = D.start[pat - 1] - 1, c = sc - 3;
    const top = m.top, r = k => top ? k - 1 : 3 - k; // game row 0 + k / 4 − k → app row
    const path = [];
    for (let k = 0; k < 3; k++) for (let f = 0; f < D.frames; f++) path.push([sc - k - (f >= 3 ? 1 : 0), r(k + (f >= 3 ? 1 : 0))]);
    const loop = [[c, 3], [c, 3], [c, 3], [c - 1, 3], [c - 1, 3], [c - 1, 3], [c - 1, 2], [c - 1, 2], [c - 1, 1], [c - 1, 1], [c - 1, 1], [c - 1, 1], [c, 1]]; // 0x80DDBA4: 31 px circle, 19° a frame
    for (const [x, gy] of loop) path.push([x, top ? gy - 1 : 3 - gy]);
    for (let k = 0; k < 3; k++) for (let f = 0; f < D.frames; f++) path.push([c + k, top ? k : 2 - k]); // 0x80DDA00: back diagonally
    return path;
  }
  function diveMarks() { // 0x8100C9C: 8 panels round the loop from table 0x8100CD0, lit while timer bit 3 is clear
    m.top = rnd(api, 2) === 0; const D = P.dive.value, pat = D.pattern[Math.max(0, Math.min(5, p.x))];
    const cells = D.marks.map(([dx, dy]) => [pat + dx - 1, dy + 1]).filter(([x, y]) => onField(x, y));
    obj(api, e, { lit: cells, step(h) { if (h.t >= D.mark) return false; h.lit = ((D.mark - h.t) & 8) ? null : cells; return true; } }); }
  function dive() {
    const path = divePath(), d = dmg('dive');
    const f = { cx: path[0][0], cy: path[0][1], done: false };
    snd(api, 0x13B); // t3 0xBA 0x80DD824
    obj(api, e, { i: 0, step(h) {
      const [x, y] = path[h.i];
      if (x !== f.cx || y !== f.cy || h.i === 0) { f.cx = x; f.cy = y; if (onField(x, y)) api.hitPlayerCells([[x, y]], d); }
      const L = h.i - 15, seq = L < 0 ? (m.top ? 'dive' : 'diveup') : L < 4 ? (m.top ? 'diveup' : 'dive') : L < 8 ? (m.top ? 'divebackup' : 'diveback') : (m.top ? 'diveback' : 'divebackup'); // loop 0x80DDBD4: 0xB → 6 → 8 (from over the field), 9 → 8 → 6 (from under)
      h.draw = { key: 'larkman', seq, x, y, flip: true };
      if (++h.i >= path.length) { f.done = true; return false; }
      return true;
    } });
    return f;
  }
  function swoop() { // t3 0xBB
    const W = P.swoop.value, sp = pv(W.speed, v), n = Math.floor(128 / sp), d = dmg('swoop');
    const col = p.x >= 0 && p.x <= 4 ? p.x : 2, row = dazed(e) ? W.rows[Math.min(2, p.y)][rnd(api, 2)] : (p.y >= 0 && p.y <= 2 ? p.y : 0);
    const f = { cx: null, cy: row, done: false }; snd(api, 0x13C); // t3 0xBB 0x80DDDC4
    obj(api, e, { step(h) {
      const a = Math.PI * h.t / n, dx = (40 + W.radius * Math.cos(a)) / PANEL, fx = col + dx, cx = Math.round(fx);
      if (cx !== f.cx) { f.cx = cx; if (onField(cx, row)) { api.hitPlayerCells([[cx, row]], d); } }
      h.lit = onField(cx, row) ? [[cx, row]] : null;
      const deg = h.t * sp; h.draw = { key: 'larkman', seq: deg < 48 ? 'dive' : deg < 80 ? 'swoop' : 'swoopup', x: fx, y: row, z: Math.round(160 - 128 * Math.sin(a)) - 16, flip: true };
      if (h.t >= n) { f.done = true; return false; }
      return true;
    } });
    return f;
  }
}

// ======================= GridMan =======================
// AI table 0x8100DD8: 7 move, 8 dash, 9 cube, 0xA block drop, 0xB roll; two blocks of his (t1 0x18) from the start.
function gridman(e, api) {
  const P = NAVI_AI.GridMan, s = api.s, p = s.player, v = e.variant, m = e.mem, MV = P.move.value, B = P.blocks.value;
  const dmg = k => pv(P.damage.value[k], v);
  const onField = (x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2;
  const free = (x, y) => onField(x, y) && standable(s, x, y) && !api.at(x, y);
  m.a ??= 0; m.b ??= 0; m.c ??= 0;
  if (!m.init) { m.init = true; m.slots = B.at.map((at, i) => ({ i, home: at, blk: null, dead: -1 })); for (const sl of m.slots) spawnBlock(sl, sl.home, B.start[i(sl)]); }
  for (const sl of m.slots) if (sl.blk && sl.blk.hp <= 0) { sl.blk = null; sl.dead = 0; }
    else if (!sl.blk && sl.dead >= 0 && ++sl.dead >= B.fade + B.respawn) { sl.dead = -1; spawnBlock(sl, free(...sl.home) ? sl.home : pick(blockPanels(), api) || sl.home, 0); } // 0x80BCE7E
  const done = () => go(e, 'decide', 'idle');
  switch (e.state) {
    case 'idle': case 'decide': return decide();
    case 'vanish': if (e.stateT >= MV.vanish) { m.prev = [e.x, e.y]; [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); } return;
    case 'appear': if (e.stateT < MV.appear + MV.settle) return; setAnim(e, 'idle'); return go(e, e.after, null);
    case 'watch': // state 4: the wait after a move, the dash on a chance
      if (m.mayDash && !dazed(e) && p.y === e.y && p.x < e.x && !m.slots.some(sl => sl.blk && sl.blk.hp > 0 && !sl.blk.airborne && sl.blk.y === e.y)) return go(e, 'dash', null);
      if (e.stateT >= m.wait) done(); return;
    case 'dash': {
      const D = P.dash.value, t = e.stateT;
      if (t === 0) { setAnim(e, 'wind'); m.home = [e.x, e.y]; }
      if (t === D.wind) { setAnim(e, 'dash'); counter(e, D.counter); m.fx = e.x; m.cx = e.x; snd(api, 0xE3); } // 0x8101368
      if (t > D.wind && m.fx !== null) {
        m.fx -= pv(D.speed, v) / PANEL; const cx = Math.round(m.fx);
        if (cx !== m.cx) { m.cx = cx; if (!onField(cx, e.y) || !standable(s, cx, e.y)) { m.fx = null; [e.x, e.y] = m.home; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'idle'); m.end = t; return; } api.hitPlayerCells([[cx, e.y]], dmg('dash')); e.x = cx; }
        if (m.fx !== null) e.drawX = m.fx;
      }
      if (m.fx === null && t >= m.end + D.wait) { m.fx = undefined; done(); }
      return;
    }
    case 'cube': {
      const C = P.cube.value, t = e.stateT;
      if (t === C.settle) { setAnim(e, 'throw'); counter(e, 16); }
      if (t === C.settle + C.throwAt) { cube(dazed(e) ? 1 : pv(C.hops, v)); snd(api, 0xB2); } // 0x8101576
      if (t === C.settle + C.anim) setAnim(e, 'idle');
      if (t >= C.settle + C.anim + C.wait) done();
      return;
    }
    case 'drop': {
      const D = P.drop.value, t = e.stateT;
      if (t === D.settle) { setAnim(e, 'lift'); counter(e, 16); }
      if (t === D.settle + D.throwAt) { drop(); snd(api, 0x13E); } // 0x81016D8
      if (t === D.settle + D.anim) setAnim(e, 'idle');
      if (t >= D.settle + D.anim + D.wait) done();
      return;
    }
    case 'roll': {
      const R = P.roll.value, t = e.stateT;
      if (t === 0) { setAnim(e, 'wind'); m.rollHome = [e.x, e.y]; m.target = dazed(e) ? -1 : 0; }
      if (t === R.wind) { setAnim(e, 'roll'); m.fx = e.x; m.fy = e.y; m.cx = e.x; m.hp0 = e.hp; m.vy = R.dir[rnd(api, 16)] * pv(R.speedY, v) / 24; m.rollEnd = null; }
      if (t > R.wind && m.rollEnd === null) {
        if ((t - R.wind) % 32 === 1) snd(api, 0xE4); // 0x8101974: every 0x20 frames
        const ox = m.fx; m.fx -= pv(R.speedX, v) / PANEL; m.fy += m.vy;
        let stop = m.hp0 - e.hp >= pv(R.stopHurt, v), crash = false;
        if (Math.floor(ox) !== Math.floor(m.fx)) { // a panel centre (0x81018F6)
          const nx = Math.ceil(m.fx); m.fy = Math.round(m.fy);
          if (!onField(nx, m.fy) || !standable(s, nx, m.fy)) stop = true;
          else { if (m.fy !== 1) m.vy = -m.vy; if (nx === m.target) { crash = true; stop = true; } }
        }
        const cx = Math.round(m.fx), cy = Math.round(m.fy);
        if (!stop && cx !== m.cx && onField(cx, cy)) { m.cx = cx; api.hitPlayerCells([[cx, cy]], dmg('roll')); }
        if (onField(cx, cy)) { e.x = cx; e.y = cy; }
        e.drawX = m.fx; e.drawY = m.fy;
        if (crash) { snd(api, 0x70); const all = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p') all.push([x, y]); api.hitPlayerCells(all, dmg('roll'));
          obj(api, e, { lit: all, step(h) { if (h.t >= 6) h.lit = null; return h.t < 20; } }); } // area 1: all of MegaMan's side
        if (stop) { [e.x, e.y] = m.rollHome; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'idle'); m.rollEnd = t; m.rolling = false; }
      }
      if (m.rollEnd !== null && m.rollEnd !== undefined && t >= m.rollEnd + R.wait) { m.rollEnd = undefined; done(); }
      return;
    }
  }
  function i(sl) { return sl.i; }
  function blockPanels() { const out = []; for (const x of B.cols) for (let y = 0; y < 3; y++) if (free(x, y)) out.push([x, y]); return out; }
  function decide() {
    const W = pv(MV.wait, v) + (dazed(e) ? 30 : 0);
    if (m.a < 3) { m.a++; m.mayDash = rnd(api, 16) < MV.chance; m.wait = W; return move('watch'); }
    if (m.b < 2) { m.a = 0; m.b++; return move('cube'); }
    if (m.c < 3) { m.a = m.b = 0; m.c++; return move('drop'); }
    m.a = m.b = m.c = 0;
    if (e.hp * 3 / 2 > e.maxHp) return; // HP above 2/3: nothing this time
    m.rolling = true; e.dest = [5, 1]; e.after = 'roll'; return go(e, 'vanish', 'vanish'); // 0x8101B34: the middle of his back column
  }
  function move(after) { // 0x8101A78: a neighbour in his back two columns, not where he came from
    const opts = [[0, 1], [0, -1], [-1, 0], [1, 0]].map(([dx, dy]) => [e.x + dx, e.y + dy])
      .filter(([x, y]) => MV.cols.includes(x) && free(x, y) && !(m.prev && m.prev[0] === x && m.prev[1] === y));
    e.dest = pick(opts, api) || [e.x, e.y]; e.after = after; go(e, 'vanish', 'vanish');
  }
  function spawnBlock(sl, at, delay) { // t1 0x18
    const d = dmg('dash');
    sl.blk = body(api, e, { sprite: 'gridman', anim: 'block', hp: pv(B.hp, v), x: at[0], y: at[1], drawX: at[0], drawY: at[1], st: 'wait', t: 0, wait: delay, stepFn(h) {
      h.t++;
      if (m.rolling && h.st !== 'gone') { h.st = 'gone'; h.ret = [h.x, h.y]; h.hidden = true; h.airborne = true; h.x = -9; } // they leave during the roll
      switch (h.st) {
        case 'gone': if (!m.rolling) { h.hidden = false; h.airborne = false; [h.x, h.y] = free(...h.ret) ? h.ret : (pick(blockPanels(), api) || h.ret); h.drawX = h.x; h.drawY = h.y; h.hp = h.maxHp; h.st = 'move'; h.t = 0; } return true;
        case 'wait': if (h.t >= h.wait) { h.st = 'move'; h.t = 0; } return true;
        case 'move': if (h.t === 3) { const at = pick(blockPanels(), api); if (at) { [h.x, h.y] = at; h.drawX = h.x; h.drawY = h.y; } }
          if (h.t >= 6) { h.st = 'watch'; h.t = 0; } return true;
        case 'watch': if (p.y === h.y && p.x < h.x) { h.st = 'wind'; h.t = 0; h.anim = 'blockwind'; h.home = [h.x, h.y]; return true; }
          if (h.t >= B.watch) { h.st = 'move'; h.t = 0; } return true;
        case 'wind': if (h.t >= B.wind) { h.st = 'dash'; h.t = 0; h.anim = 'blockdash'; h.fx = h.x; h.cx = h.x; } return true;
        case 'dash': { h.fx -= pv(B.speed, v) / PANEL; const cx = Math.round(h.fx);
          if (cx !== h.cx) { h.cx = cx; if (!onField(cx, h.y) || !standable(s, cx, h.y)) { h.st = 'away'; h.t = 0; h.hidden = true; h.airborne = true; h.x = -9; return true; } api.hitPlayerCells([[cx, h.y]], d); h.x = cx; }
          h.drawX = h.fx; return true; }
        case 'away': if (h.t >= B.away) { const [x, y] = free(...h.home) ? h.home : (pick(blockPanels(), api) || h.home); h.x = x; h.y = y; h.drawX = x; h.drawY = y; h.hidden = false; h.airborne = false; h.anim = 'block'; h.st = 'back'; h.t = 0; } return true;
        case 'back': if (h.t >= B.back) { h.st = 'move'; h.t = 0; } return true;
      }
      return true; } });
  }
  function cube(hops) { // t3 0x94
    const C = P.cube.value, d = dmg('cube');
    const aim = from => { const r = rnd(api, 16), [a0, a1] = C.aim[Math.min(v, 3)], mine = ([x, y]) => onField(x, y) && api.side(x, y) === 'p'; // filters 0x80D921C / 0x80D9230: MegaMan's side, not a reserved panel
      const same = ([x, y]) => x === from[0] && y === from[1];
      const near = [[0, 1], [0, -1], [-1, 0], [1, 0]].map(([dx, dy]) => [p.x + dx, p.y + dy]).filter(c => mine(c) && !same(c));
      if (r < a0 && mine([p.x, p.y]) && !same([p.x, p.y])) return [p.x, p.y];
      if (r >= a0 && r < a1 && near.length) return pick(near, api);
      const rest = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (mine([x, y]) && !same([x, y]) && !near.some(c => c[0] === x && c[1] === y)) rest.push([x, y]); // 0x800B49C: his neighbours are reserved for the pick, his own panel is not
      return pick(rest, api) || [p.x, p.y]; };
    const hop = (h, from, to, T, z0) => { h.from = from; h.to = to; h.T = T; h.z0 = z0; h.k = 0; h.vz = (-8 - z0 + 0.375 * T * T / 2) / T; };
    obj(api, e, { left: hops, exit: false, step(h) {
      if (h.k === undefined) hop(h, [e.x, e.y], aim([e.x, e.y]), C.flight[rnd(api, 16)], C.z);
      h.k++; const f = h.k / h.T, x = h.from[0] + (h.to[0] - h.from[0]) * f, y = h.from[1] + (h.to[1] - h.from[1]) * f;
      const z = Math.max(0, h.z0 + h.vz * h.k - 0.375 * h.k * (h.k - 1) / 2); // math_getThrowSpeeds 0x80012CC: land at z −8, gravity 0x6000
      h.lit = !h.exit && ((h.T - h.k) & 8) === 0 ? [h.to] : null;
      h.draw = { key: 'gridman', seq: h.k >= h.T ? 'cubeland' : 'cube', x, y, z, flip: true };
      if (h.k < h.T) return true;
      if (h.exit) return false;
      if (!onField(...h.to) || !standable(s, ...h.to)) return false; // 0x80D8F16: no panel there ends it
      api.hitPlayerCells([h.to], d); snd(api, 0x13D); // landing (animation 0x10), sound 0x13D (0x80D8F2C)
      if (--h.left > 0) hop(h, h.to, aim(h.to), C.flight[rnd(api, 16)], 0);
      else { hop(h, h.to, [-1, h.to[1]], C.exit, 0); h.exit = true; }
      return true;
    } });
  }
  function drop() { // t3 0x95
    const D = P.drop.value, d = dmg('drop'), gone = dazed(e);
    const opts = [[0, 0], [0, -1], [-1, 0], [-1, -1]].map(([dx, dy]) => [p.x + dx, p.y + dy]).filter(([x, y]) => x >= 0 && x <= 4 && y >= 0 && y <= 1);
    obj(api, e, { x0: e.x - 0.8, y0: e.y, step(h) {
      const t = h.t;
      if (t < D.rise) { h.draw = { key: 'gridman', seq: 'cube', x: h.x0 - t * 5 / PANEL, y: h.y0, z: 48 + 12 * t, flip: true }; return true; }
      if (t === D.rise) { if (gone || !opts.length) return false; h.at = pick(opts, api); h.cells = [[0, 0], [0, 1], [1, 0], [1, 1]].map(([dx, dy]) => [h.at[0] + dx, h.at[1] + dy]); }
      const u = t - D.rise, cx = h.at[0] + 0.5, cy = h.at[1] + 0.5;
      if (u < D.lit) { h.lit = ((D.lit - u) & 8) === 0 ? h.cells.filter(c => standable(s, ...c)) : null; h.draw = null; return true; }
      h.lit = null;
      const f = u - D.lit; let z = D.from; for (let k = 0; k < f; k++) z -= 8 + k;
      if (f < D.fall) { h.draw = { key: 'gridman', seq: 'cubefall', x: cx, y: cy, z: Math.max(8, z), flip: true }; return true; }
      if (f === D.fall) { api.hitPlayerCells(h.cells, d); snd(api, 0x13F); } // 0x80D9466
      h.draw = { key: 'gridman', seq: 'cubefall', x: cx, y: cy, z: 8, flip: true };
      return f < D.fall + D.linger;
    } });
  }
}


// ======================= Nebula Grey =======================
// AI 20, attack list 0x8102EB0 (Team ProtoMan): pre 0x80177D4 / 0x8102EC8, post 0x8102F90, 6 decision 0x8103096, 7 wait, 8 dark ball, 9 Dark
// MegaMan, 0xA meteor, 0xB claws. He fills the back (BN5 (6, 2) = app (5, 1), column 4 reserved by 0x800B46A); the body is t4 0x63, whose
// five t1 0x1A parts show sprite 8/0x14 animations 13 (vortex), 4 (claw arm), 7 (punch arm), 1 (fist) and 10 (head). First wait 60.
// Decision 0x81030CA: after two meteor rounds at half HP or less: claws (counters cleared); else after 3 attacks: meteor (round + 1);
// else after 2 steps: Dark MegaMan; else dark ball (steps + 1 or 2, RNG). Damage tables 0x81031B4 / 0x81031BC: 100 / 200 / 300 / 400.
const NEBULA = [{ hit: 100, body: 50, claw: 10 }, { hit: 200, body: 100, claw: 20 }, { hit: 300, body: 150, claw: 30 }, { hit: 400, body: 200, claw: 40 }];
function nebulagrey(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = NEBULA[v], m = e.mem;
  if (!m.init) { m.init = true; e.x = e.drawX = 5; e.y = e.drawY = 1; m.wait = 60; m.a = 0; m.b = 0; m.c = 0; m.head = 'head';
    for (const [seq, dz] of [['vortex', 0], ['claws', 0], ['punchArm', 0]]) obj(api, e, { t: 0, step(h) { if (e.hp <= 0) return false; h.draw = { key: 'nebulagrey', seq, t: h.t, x: e.x, y: e.y - 0.05, z: dz, flip: true }; return true; } });
  }
  setAnim(e, m.head); e.animT = s.tick;
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (m.wait > 0) { m.wait--; return; }
      if (m.c >= 2 && e.hp * 2 <= e.maxHp) { m.a = m.b = m.c = 0; return go(e, 'claws', null); }
      if (m.b >= 3) { m.b = 0; m.c = Math.min(10, m.c + 1); return go(e, 'meteor', null); }
      if (m.a >= 2) { m.a = rnd(api, 2); m.b++; return go(e, 'dark', null); }
      m.a += 1 + rnd(api, 2); m.b++; return go(e, 'ball', null);
    }
    case 'ball': { // 8 (0x810320C): head 0x80E7C74, 19; the target (MegaMan's column, BN5 row 2, or 3 when MegaMan is in row 2) flashes 25;
      // t3 0xB5 (a dark ball, animation 15, sound 0x146) is thrown from (6, 2) in version + 7 frames; on landing t3 0xB6 (dark flame, animations
      // 16–18, sound 0xF7) burns 69 frames and moves to MegaMan's panel every 23 (0x80DD174), flashing it first; then 40
      const t = e.stateT;
      if (t === 19) { m.tgt = [p.x, p.y]; }
      if (t === 44) { snd(api, 0x146); const [tx, ty] = m.tgt, fl = v + 7; let k = 0;
        obj(api, e, { t: 0, step(h) { k++; const f = k / fl; h.draw = { key: 'nebulagrey', seq: 'ball', t: k, x: e.x + (tx - e.x) * f, y: e.y + (ty - e.y) * f, z: 40 * Math.sin(Math.PI * f), flip: true }; if (k < fl) return true; flame(tx, ty, 3); return false; } }); }
      e.highlight = t >= 19 && t < 44 && (t & 4) ? [[m.tgt]] : null;
      if (t >= 44 + v + 7 + 69 + 40) { go(e, 'idle', null); }
      return;
    }
    case 'dark': { // 9 (0x81032DC): t4 0x7A — an orb (animation 0x1B, sound 0x90) slides from (5, 2) to BN x 4, turns (animation 14, sound 0x139)
      // and rises 30 frames, then calls t1 0x23 at (4, 2): a dark copy of MegaMan (sprite 0/0, palette 1) that slashes the panel ahead (sound 0xCE)
      // or throws thunder down the row; 20 (40 if MegaMan is ... flag 0x800)
      const t = e.stateT;
      if (t === 0) { snd(api, 0x90); m.orb = 4; }
      if (t < 30) { m.orb = 4 - t / 30; s.effects.push({ kind: 'bfx', key: 'nebulagrey', seq: 'trail', x: m.orb, y: 1, z: 0, t, life: 1, flip: true }); }
      if (t === 30) snd(api, 0x139);
      if (t >= 30 && t < 60) s.effects.push({ kind: 'bfx', key: 'nebulagrey', seq: 'orb', x: 3, y: 1, z: (t - 30), t: t - 30, life: 1, flip: true });
      if (t === 60) darkMegaMan();
      if (t >= 60 + 90 + 20) go(e, 'idle', null);
      return;
    }
    case 'meteor': { // 0xA (0x810333A): head opens (0x80E7C7A, sound 0x107); at 3 MegaMan's panel is the target, flashing; t3 0xBD (animation 0x13,
      // sound 0x147) arcs onto it; landing: shake (2, 40), sound 0x13F, the hit; the panel smoulders (x + 3) × 6 + 20 frames; head shuts, 60
      const t = e.stateT;
      if (t === 0) { m.head = 'headOpen'; snd(api, 0x107); }
      if (t === 1) m.tgt = [p.x, p.y];
      e.highlight = t >= 1 && t < 5 ? [[m.tgt]] : null;
      if (t === 5) { snd(api, 0x147); const [tx, ty] = m.tgt; let k = 0;
        obj(api, e, { t: 0, step(h) { k++; const f = k / 30; h.draw = { key: 'nebulagrey', seq: 'meteor', t: k, x: e.x + (tx - e.x) * f, y: e.y + (ty - e.y) * f, z: 60 * Math.sin(Math.PI * f) + 20 * (1 - f), flip: true }; h.lit = [[tx, ty]];
          if (k < 30) return true; snd(api, 0x13F); s.effects.push({ kind: 'shake', t: 0, life: 40 }); s.effects.push({ kind: 'blast', x: tx, y: ty, t: 0 }); api.hitPlayerCells([[tx, ty]], T.hit); return false; } }); }
      if (t === 40) m.head = 'head';
      if (t >= 40 + 60) go(e, 'idle', null);
      return;
    }
    case 'claws': { // 0xB (0x81033EA): head opens (sound 0x107), 27; 12 claws (t3 0xBE, animation 0x16), one every 10 frames, each thrown onto a
      // panel (0x81034AA) with a shake (0, 15); one landing on MegaMan grabs him (animations 0x19 / 0x1A, 90 frames) — app: the hit only, no hold
      const t = e.stateT;
      if (t === 0) { m.head = 'headOpen'; snd(api, 0x107); }
      if (t >= 27 && t < 27 + 120 && (t - 27) % 10 === 0) { const k = (t - 27) / 10; const tx = k % 3 === 2 ? p.x : rnd(api, 3), ty = k % 3 === 2 ? p.y : rnd(api, 3); claw(tx, ty); }
      if (t === 27 + 120 + 30) m.head = 'head';
      if (t >= 27 + 120 + 30 + 60) go(e, 'idle', null);
      return;
    }
  }
  function flame(x, y, jumps) { // t3 0xB6: 69 frames, hits its panel; at 16 left it picks MegaMan's panel, flashes it and jumps
    snd(api, 0xF7); let tx = x, ty = y, k = 0, left = jumps, next = null;
    obj(api, e, { t: 0, step(h) { k++;
      h.draw = { key: 'nebulagrey', seq: k < 8 ? 'flameRise' : k > 60 ? 'flameEnd' : 'flame', t: k, x: tx, y: ty, z: 0, flip: true };
      if (k >= 4 && k < 60) api.hitPlayerCells([[tx, ty]], T.hit);
      if (left > 0 && k === 46) next = [p.x, p.y];
      h.lit = next ? [next] : null;
      if (left > 0 && k === 69) { [tx, ty] = next; next = null; left--; k = 0; snd(api, 0xF7); }
      return k < 69; } });
  }
  function darkMegaMan() { // t1 0x23: appears in MegaMan's row at the front of Nebula Grey's side, slashes or throws thunder, and goes (app timings)
    const y = p.y, x = 3, mode = rnd(api, 2); let k = 0;
    obj(api, e, { t: 0, step(h) { k++;
      h.draw = { key: 'megaman', seq: k > 20 && k < 40 ? (mode ? 'slash' : 'buster') : 'idle', t: k, x, y, z: 0, flip: true, shade: { sub: [14, 14, 6] } };
      if (k === 1) snd(api, 0x94);
      if (k === 22 && mode) { snd(api, 0xCE); api.hitPlayerCells([[x - 1, y]], T.body); }
      if (k === 22 && !mode) { let fx = x - 1; obj(api, e, { t: 0, step(b) { fx -= 0.08; const c = Math.round(fx); b.draw = { key: 'nebulagrey', seq: 'orb', t: b.t, x: fx, y, z: 8, flip: true }; if (c < 0) return false; if (p.x === c && p.y === y) { api.hitPlayerCells([[c, y]], T.body, { element: 'elec' }); return false; } return true; } }); }
      return k < 90; } });
  }
  function claw(x, y) { let k = 0; snd(api, 0x10E);
    obj(api, e, { t: 0, step(h) { k++; const f = Math.min(1, k / 20);
      h.draw = { key: 'nebulagrey', seq: k <= 20 ? 'claw' : h.grab ? 'clawGrab' : 'clawLand', t: k, x: e.x + (x - e.x) * f, y: e.y + (y - e.y) * f, z: 50 * Math.sin(Math.PI * f), flip: true }; h.lit = k < 20 ? [[x, y]] : null;
      if (k === 20) { s.effects.push({ kind: 'shake', t: 0, life: 15 }); if (p.x === x && p.y === y) { api.hitPlayerCells([[x, y]], T.claw); h.grab = true; } }
      return k < 60; } });
  }
}

export const BN5_BEHAVIOUR = { NebulaGrey: nebulagrey, GridMan: gridman, LarkMan: larkman, CosmoMan: cosmoman, CloudMan: cloudman, BlizzardMan: blizzardman, ShadeMan: shademan, ToadMan: toadman, KnightMan: knightman, NumberMan: numberman, GyroMan: gyroman, SearchMan: searchman, NapalmMan: napalmman, MagnetMan: magnetman, Meddy: meddy, ShadowMan: shadowman };
