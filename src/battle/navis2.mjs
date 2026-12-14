// CPU boss Navis from BN2 (US). Stats and names: data/bn2-navis.mjs (ROM tables). AI decoded from the BN2 code (no public
// disassembly; documentation/audit/2026-12-13-bn2-navi-ai.md). BN2 runs the BN3 Navi framework (0x8083280 here): the
// object's state byte [r5+9] indexes a list — entries 0–8 shared, 9 the decision (state 0x24), the rest its moves and
// attacks; panels are 1-based in the code (BN2 (x, y) = app (x − 1, y − 1)). Three versions a Navi (V1, V2, V3).
import BN2 from '../../data/bn2-navis.mjs';
import { standable, setPanel, panelType } from './panels.mjs';

export const BN2_NAVIS = ['AirMan', 'QuickMan', 'CutMan', 'FreezeMan', 'Gospel', 'SnakeMan', 'GateMan', 'PlanetMan', 'PharaohMan']; // brought in one by one (owner, 13 Dec 2026: the BN2 bosses no newer game has)
export const BN2_SPRITE = { AirMan: 'bn2airman', QuickMan: 'bn2quickman', CutMan: 'bn2cutman', FreezeMan: 'bn2freezeman', Gospel: 'bn2gospel', SnakeMan: 'bn2snakeman', GateMan: 'bn2gateman', PlanetMan: 'bn2planetman', PharaohMan: 'bn2pharaohman' };
export const bn2Stats = navi => BN2.navis[navi];

const snd = (api, id) => api.sound(id, 'bn2'); // a BN2 sound effect (registry audio2) at the frame its code plays it
const rnd = (api, n) => Math.floor(api.rng() * n);
function setAnim(e, anim) { e.anim = anim; e.animT = 0; }
function go(e, state, anim) { e.state = state; e.stateT = -1; if (anim) setAnim(e, anim); }
const free = (api, x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(api.s, x, y) && !api.at(x, y);
function own(api, e, test = () => true) { const out = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'e' && test(x, y) && (free(api, x, y) || api.at(x, y) === e)) out.push([x, y]); return out; }
function obj(api, e, o) { (api.s.spawning || api.s.hazards).push({ kind: 'fn', owner: e.id, t: 0, ...o }); }
function body(api, e, o) { return api.addEnemy({ kind: 'coil', family: 'NaviObject', name: '', owner: e.id, palette: 0, state: 'idle', stateT: 0, animT: 0, flash: 0, discharge: 0, flip: false, z: 0, ...o, maxHp: o.hp }); }
const push = (api, p) => { if (p.x > 0 && standable(api.s, p.x - 1, p.y) && !api.at(p.x - 1, p.y)) { p.x--; p.drawX = null; } }; // a wind hit pushes MegaMan back a panel

// The shared warp (state 0x28): anim 3, then 3 hidden, the jump, 3 more; then `wait`, then `after`.
function move(e, dest, wait, after) { e.dest = dest; e.moveWait = wait; e.after = after; go(e, 'fadeOut', null); }
function stepMove(e) {
  if (e.state === 'fadeOut') { e.hidden = true; if (e.stateT >= 2) { if (e.dest) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; } go(e, 'fadeIn', null); } return true; }
  if (e.state === 'fadeIn') { if (e.stateT >= 2) { e.hidden = false; go(e, 'settle', null); } return true; }
  if (e.state === 'settle') { if (e.stateT >= e.moveWait) go(e, e.after, null); return true; }
  return false;
}

// ======================= AirMan =======================
// t1 3 (0x8089CB8), sprite 2/0. State list 0x8089D50: 9 decision 0x8089FBC, 0xA warp 0x808A0FA (wait 40), 0xB tornadoes
// 0x808A21A, 0xC fan shot 0x808A418, 0xD whirlwind 0x808A5B4. Per-version bytes 0x8089C9C: tornado wait 240 / 200 / 160,
// tornado damage 10 / 40 / 80, shot damage 15 / 50 / 100, whirlwind damage 15 / 50 / 100, whirlwind time 60 / 45 / 30.
// Decision V1 (0x8089FE8): 5 warps, then at half HP or more the fan shot or the tornadoes (1 in 2), below half 3 in 4 the
// whirlwind, else the tornadoes. V2 / V3 (0x808A04C): warp and fan shot in turn 4 times, then the tornadoes (half HP or more) or
// the whirlwind and a warp-or-shot (1 in 2).
// Tornadoes: to his back column off MegaMan's row (0x808A3AE), frame 5, one of 6 patterns (0x808A34C) of 3 tornadoes (t3 0xD,
// sprite 4/0xF) rolling left at 1 or 0.5 px a frame, sound 0xEE, frame 6. Fan shot: to a panel of his in MegaMan's row
// (0x808A550), frame 7, frame 8 with the fan (0x80BAFF0) and sound 0xC9, a wind shot (t3 0xE) from the panel ahead, a panel
// every 12 frames. Whirlwind: frame 8 and the fan, a whirlwind (t3 0xF, sprite 4/0x10) at the near or far end of MegaMan's
// row (0x808A6E4 / 0x808A73A) that flashes 30, then (sound 0xEF) drives at him for the whirlwind time.
const AIR = [{ tw: 240, tor: 10, shot: 15, whirl: 15, wt: 60 }, { tw: 200, tor: 40, shot: 50, whirl: 50, wt: 45 }, { tw: 160, tor: 80, shot: 100, whirl: 100, wt: 30 }];
const AIR_PAT = [[[4, 0, 1], [4, 1, 0.5], [4, 2, 0.5]], [[4, 0, 0.5], [4, 1, 1], [4, 2, 0.5]], [[4, 0, 1], [4, 1, 1], [4, 2, 0.5]],
  [[3, 0, 0.5], [4, 1, 0.5], [4, 2, 1]], [[3, 0, 0.5], [3, 1, 1], [3, 2, 1]], [[3, 0, 1], [3, 1, 0.5], [4, 2, 1]]];
function airman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 2), T = AIR[v], m = e.mem;
  m.n ??= 0; m.sub ??= 0;
  if (stepMove(e)) return;
  const warp = after => { const d = own(api, e, (x, y) => !(x === e.x && y === e.y)); return d.length ? move(e, d[rnd(api, d.length)], 40, after) : go(e, after, null); };
  const half = e.hp * 2 >= e.maxHp;
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (--e.think > 0) return;
      if (v === 0) {
        if (m.n < 5) { m.n++; return warp('idle'); }
        m.n = 0; if (half) return go(e, rnd(api, 2) ? 'fan' : 'tornado', null);
        return go(e, rnd(api, 4) < 3 ? 'whirl' : 'tornado', null);
      }
      if (m.sub === 4) { m.sub = 0; m.n++; return warp('idle'); }
      if (m.sub === 8) { m.sub = 0; if (rnd(api, 2)) { m.n = 0; return go(e, 'fan', null); } m.sub = 12; return warp('idle'); }
      if (m.sub === 12) { m.sub = 0; m.n = 0; return go(e, 'whirl', null); }
      if (m.n < 4) { m.sub = 4; return go(e, 'fan', null); }
      if (half) { m.n = 0; return go(e, 'tornado', null); }
      m.sub = 8; return go(e, 'whirl', null);
    }
    case 'tornado': {
      const t = e.stateT;
      if (t === 0) { const rows = [0, 1, 2].filter(y => y !== p.y && (free(api, 5, y) || api.at(5, y) === e)); if (rows.length && !(e.x === 5 && rows.includes(e.y))) return move(e, [5, rows[rnd(api, rows.length)]], 3, 'tornado2'); return go(e, 'tornado2', null); }
      return;
    }
    case 'tornado2': {
      const t = e.stateT;
      if (t === 0) { setAnim(e, 'aim'); for (const [x, y, sp] of AIR_PAT[rnd(api, 6)]) tornado(x, y, sp); snd(api, 0xEE); }
      if (t === T.tw) setAnim(e, 'shoot');
      if (t >= T.tw + 20) { setAnim(e, 'idle'); e.think = 1; go(e, 'idle', null); }
      return;
    }
    case 'fan': {
      const t = e.stateT;
      if (t === 0) { const d = own(api, e, (x, y) => y === p.y); if (d.length && e.y !== p.y) return move(e, d[rnd(api, d.length)], 3, 'fan2'); return go(e, 'fan2', null); }
      return;
    }
    case 'fan2': {
      const t = e.stateT;
      if (t === 0) setAnim(e, 'fanReady');
      if (t === 10) { setAnim(e, 'fan'); snd(api, 0xC9); shot(e.x - 1, e.y); }
      if (t >= 70) { setAnim(e, 'idle'); e.think = 1; go(e, 'idle', null); }
      return;
    }
    case 'whirl': {
      const t = e.stateT;
      if (t === 0) setAnim(e, 'fanReady');
      if (t === 10) { setAnim(e, 'fan'); snd(api, 0xC9); whirl(); }
      if (t >= 10 + 30 + T.wt + 30) { setAnim(e, 'idle'); e.think = 1; go(e, 'idle', null); }
      return;
    }
  }
  function tornado(x, y, sp) { let fx = x; obj(api, e, { t: 0, step(h) { fx -= sp / 40; const c = Math.round(fx); h.draw = { key: 'bn2tornado', seq: 'spin', t: h.t, x: fx, y, z: 0 }; if (c < 0) return false; if (c === p.x && y === p.y) api.hitPlayerCells([[c, y]], T.tor); return true; } }); }
  function shot(x0, y) { let x = x0, k = 0; obj(api, e, { t: 0, step(h) { k++; h.draw = { key: 'bn2ball', seq: 'ball', t: 0, x, y, z: 32 }; if (x < 0) return false; if (k % 12 === 0) { if (p.x === x && p.y === y) { api.hitPlayerCells([[x, y]], T.shot); push(api, p); return false; } x--; } return true; } }); }
  function whirl() { // the far or near end of MegaMan's row in his area, then straight at him (0x808A858)
    const ends = []; for (const d of [1, -1]) { let x = p.x; while (x + d >= 0 && x + d <= 2) x += d; if (x !== p.x) ends.push(x); }
    const sx = ends.length ? ends[rnd(api, ends.length)] : p.x, sy = p.y, tx = p.x, ty = p.y; let fx = sx, fy = sy, k = 0;
    const vx = Math.sign(tx - sx) * 0.06, vy = Math.sign(ty - sy) * 0.06;
    obj(api, e, { t: 0, step(h) { k++; h.lit = k < 30 ? [[sx, sy]] : null;
      if (k === 30) snd(api, 0xEF);
      if (k > 30) { fx += vx; fy += vy; }
      h.draw = { key: 'bn2whirl', seq: 'spin', t: k, x: fx, y: fy, z: 0 };
      if (k > 30) { const c = Math.round(fx), r = Math.round(fy); if (c === p.x && r === p.y) { api.hitPlayerCells([[c, r]], T.whirl); return false; } }
      return k < 30 + T.wt + 30 && fx >= -0.5 && fx <= 5.5; } });
  }
}

// ======================= QuickMan =======================
// t1 7 (0x808B7BC), sprite 2/1. State list 0x808B864: 9 decision 0x808BAF0, 0xA stance 0x808BBF6, 0xB boomerangs 0x808BCB6,
// 0xC slash 0x808BF30. Per-version bytes 0x808B7AB: wait after throws 60 / 45 / 30, boomerang damage 40 / 80 / 120, slash
// damage 60 / 120 / 180, stance 240 / 120 / 120.
// Decision: the stance, then the boomerangs — V1: 1 at half HP or more, else 0x808BB6C (2 in 3 of 4: two); V2 / V3: 1–2,
// below half 2 and 1 in 4 the slash after. Stance 0x808BC14: guarded (collision flag 4, 0x8084094) for the stance time; a
// hit on him (+0x6C) plays sound 0xF0 and frame 8 for 30. Boomerangs: 6 quick warps (0x808BEC2), then frame 5 for 13 and
// t3 0x1A (sprite 4/0x14) from the panel ahead with sound 0xB0, again after 10 for each more; wait, frame 6. The boomerang
// flies to MegaMan's edge and back (V3's second, table 0x808BE7C: along the field edge, the U path 0x80A8660 / 0x80A86E0).
// Slash: beside MegaMan (0x808C108: his panel + 1), frame 7, at 24 the hit on the panel ahead (t3 7, sound 0x75), back.
const QUICK = [{ after: 60, boom: 40, slash: 60, stance: 240 }, { after: 45, boom: 80, slash: 120, stance: 120 }, { after: 30, boom: 120, slash: 180, stance: 120 }];
function quickman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 2), T = QUICK[v], m = e.mem;
  if (e.state !== 'stance') e.guard = false;
  if (stepMove(e)) return;
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (--e.think > 0) return;
      if (!m.stood) { m.stood = true; return go(e, 'stance', null); }
      m.stood = false; const half = e.hp * 2 >= e.maxHp;
      if (v === 0) m.count = half ? 1 : [2, 2, 2, 1][rnd(api, 4)]; else m.count = half ? 1 + rnd(api, 2) : 2;
      m.slashNext = v > 0 && !half && rnd(api, 4) === 3; m.zips = 6; return go(e, 'zip', null);
    }
    case 'stance': {
      const t = e.stateT;
      if (t === 0) { e.guard = true; e.guardHit = false; setAnim(e, 'idle'); }
      if (e.guardHit) { e.guardHit = false; snd(api, 0xF0); setAnim(e, 'slash'); m.react = 30; }
      if (m.react && --m.react === 0) setAnim(e, 'idle');
      if (t >= T.stance) { e.guard = false; e.think = 1; go(e, 'idle', null); }
      return;
    }
    case 'zip': {
      if (m.zips-- > 0) { const d = own(api, e, (x, y) => !(x === e.x && y === e.y)); if (d.length) return move(e, d[rnd(api, d.length)], 1, 'zip'); }
      m.k = 0; return go(e, 'throw', null);
    }
    case 'throw': {
      const t = e.stateT;
      if (t === 0) setAnim(e, 'throwReady');
      if (t === 13) { setAnim(e, 'throw'); snd(api, 0xB0); boomerang(v >= 2 && m.k === 1 ? 1 : 0); m.k++; }
      if (t === 23 && m.k < m.count) return go(e, 'throw', null);
      if (t >= 23 + T.after) { setAnim(e, 'idle'); if (m.slashNext) { m.slashNext = false; return go(e, 'slash', null); } e.think = 1; go(e, 'idle', null); }
      return;
    }
    case 'slash': {
      const t = e.stateT;
      if (t === 0) { m.home = [e.x, e.y]; const x = p.x + 1, y = p.y; if (x <= 5 && !api.at(x, y)) return move(e, [x, y], 1, 'slash2'); e.think = 1; return go(e, 'idle', null); }
      return;
    }
    case 'slash2': {
      const t = e.stateT;
      if (t === 0) { setAnim(e, 'slashReady'); }
      if (t === 24) { setAnim(e, 'slash'); snd(api, 0x75); api.hitPlayerCells([[e.x - 1, e.y]], T.slash, { sword: true }); }
      if (t >= 24 + 20) { setAnim(e, 'idle'); const h = m.home && (!api.at(...m.home) || api.at(...m.home) === e) ? m.home : null; return h ? move(e, h, 20, 'idle') : (e.think = 20, go(e, 'idle', null)); }
      return;
    }
  }
  function boomerang(kind) { // out to the far edge of MegaMan's side and back (kind 1: across to the other edge row first)
    let fx = e.x - 1, fy = e.y, dir = -1, phase = 0, hits = new Set(); const y2 = e.y === 2 ? 0 : 2, sp = 0.12;
    obj(api, e, { t: 0, step(h) {
      if (phase === 0) { fx -= sp; if (fx <= 0) { fx = 0; phase = kind ? 1 : 2; } }
      else if (phase === 1) { fy += Math.sign(y2 - fy) * sp; if (Math.abs(fy - y2) < sp) { fy = y2; phase = 2; } }
      else { fx += sp; if (fx > 6) return false; }
      h.draw = { key: 'bn2boomerang', seq: 'spin', t: h.t, x: fx, y: fy, z: 40 };
      const c = Math.round(fx), r = Math.round(fy), key = phase + ':' + c + ':' + r;
      if (c === p.x && r === p.y && !hits.has(phase)) { hits.add(phase); api.hitPlayerCells([[c, r]], T.boom); }
      return true; } });
  }
}

// ======================= CutMan =======================
// t1 0xE (0x808E1F0), sprite 2/2. State list 0x808E288: 9 decision 0x808E4FA, 0xA warp 0x808E5F6, 0xB rolling cutter 0x808E78C,
// 0xC cutter shot 0x808E884, 0xD head cut 0x808EA28. Per-version bytes 0x808E1E4: shot damage 100 / 140 / 180, shot speed
// 0x26 / 0x40 / 0x60 (<< 12), head cut 100 / 150 / 200, rolling cutter 80 / 160 / 240.
// Decision: warps — 3 at half HP or more, 2 at a quarter, else 1 (0x808E5DC) — then the rolling cutter while fewer than
// 1 (V1) / 2 (V2, V3) are out (+5), else the head cut if the panel in front of MegaMan is free (0x808EBA4), else the shot.
// Rolling cutter: frame 5, frame 6 at its end: t3 0x20 (sprite 4/0x1F, sound 0xF1) on the first free edge panel of MegaMan's
// area in his row (0x808E82E, table 0x808E878), going round the edge of his area (0x80A95A0: the 8 edge panels, anticlockwise),
// a step every 30 / 22 / 15 frames after 70 / 50 / 30 (0x80A9378); wait 60. Shot: to his first free panel in MegaMan's row
// (0x808E9EE), frame 7 for 34, frame 8 and at 6 t3 0x21 (sprite 4/0x20, sound 0xB7) down the row. Head cut: to the panel in
// front of MegaMan, frame 10 for 20, frame 11 and the hit on the panel ahead (t3 7, sound 0xF2), back after 30.
const CUT = [{ shot: 100, speed: 0x26, head: 100, roll: 80, step: 30, delay: 70, max: 1 }, { shot: 140, speed: 0x40, head: 150, roll: 160, step: 22, delay: 50, max: 2 }, { shot: 180, speed: 0x60, head: 200, roll: 240, step: 15, delay: 30, max: 2 }];
const CUT_RING = [[2, 0, 'left'], [1, 0, 'left'], [0, 0, 'down'], [0, 1, 'down'], [0, 2, 'right'], [1, 2, 'right'], [2, 2, 'up'], [2, 1, 'up']];
const CUT_START = [[0, 1, 2], [7, 3], [6, 5, 4]];
function cutman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 2), T = CUT[v], m = e.mem;
  m.n ??= 0; m.out ??= 0;
  if (stepMove(e)) return;
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (--e.think > 0) return;
      const moves = e.hp * 2 >= e.maxHp ? 3 : e.hp * 4 >= e.maxHp ? 2 : 1;
      if (m.n < moves) { m.n++; const d = own(api, e, (x, y) => !(x === e.x && y === e.y)); return d.length ? move(e, d[rnd(api, d.length)], 30, 'idle') : (e.think = 30, undefined); }
      m.n = 0;
      if (m.out < T.max) return go(e, 'roll', null);
      if (p.x + 1 <= 5 && !api.at(p.x + 1, p.y)) return move(e, [p.x + 1, p.y], 1, 'head');
      const d = [3, 4, 5].map(x => [x, p.y]).find(([x, y]) => !api.at(x, y) || api.at(x, y) === e); return d ? move(e, d, 1, 'shot') : go(e, 'shot', null);
    }
    case 'roll': {
      const t = e.stateT;
      if (t === 0) setAnim(e, 'throwReady');
      if (t === 12) { setAnim(e, 'throw'); cutter(); }
      if (t >= 12 + 60) { setAnim(e, 'idle'); e.think = 1; go(e, 'idle', null); }
      return;
    }
    case 'shot': {
      const t = e.stateT;
      if (t === 0) setAnim(e, 'cutReady');
      if (t === 34) setAnim(e, 'cut');
      if (t === 40) { snd(api, 0xB7); const y = e.y; let fx = e.x - 1; obj(api, e, { t: 0, step(h) { fx -= T.speed / 16 / 40; const c = Math.round(fx); h.draw = { key: 'bn2cutwave', seq: 'fly', t: h.t, x: fx, y, z: 20 }; if (c < 0) return false; if (c === p.x && y === p.y) { api.hitPlayerCells([[c, y]], T.shot); return false; } return true; } }); }
      if (t >= 40 + 60) { setAnim(e, 'idle'); e.think = 1; go(e, 'idle', null); }
      return;
    }
    case 'head': {
      const t = e.stateT;
      if (t === 0) setAnim(e, 'dive');
      if (t === 20) setAnim(e, 'headCut');
      if (t === 22) { snd(api, 0xF2); api.hitPlayerCells([[e.x - 1, e.y]], T.head, { sword: true }); }
      if (t >= 22 + 30) { setAnim(e, 'idle'); const d = own(api, e, (x, y) => x >= 3); return d.length ? move(e, d[rnd(api, d.length)], 20, 'idle') : (e.think = 20, go(e, 'idle', null)); }
      return;
    }
  }
  function cutter() { // round the edge of MegaMan's area with no lap limit (path index & 7, 0x80A94F6); gone on a hit (0x80A946C) or with CutMan
    const start = CUT_START[p.y].find(i => !api.at(CUT_RING[i][0], CUT_RING[i][1]) && !(CUT_RING[i][0] === p.x && CUT_RING[i][1] === p.y)); if (start == null) return; // a free panel: not MegaMan's own (it used to appear on him and hit at once)
    m.out++; snd(api, 0xF1); let i = start, k = 0, laps = 0, fx = CUT_RING[i][0], fy = CUT_RING[i][1], wait = T.delay;
    obj(api, e, { t: 0, step(h) { k++;
      const [x, y, dir] = CUT_RING[i];
      if (k > wait) { const [nx, ny] = CUT_RING[(i + 1) % 8], f = (k - wait) / T.step; fx = x + (nx - x) * f; fy = y + (ny - y) * f; if (k - wait >= T.step) { i = (i + 1) % 8; wait = k; } }
      h.draw = { key: 'bn2cutter', seq: dir, t: k, x: fx, y: fy, z: 20, flip: true }; // t3 0x20: z 0x14 << 16, flip = side
      const c = Math.round(fx), r = Math.round(fy); if (c === p.x && r === p.y) { api.hitPlayerCells([[c, r]], T.roll); m.out--; return false; }
      if (e.hp <= 0) { m.out--; return false; }
      return true; } });
  }
}

// ======================= FreezeMan =======================
// t1 0x40 (0x809DC70), sprite 2/6. He stays put; his own state list 0x809DD20: 0xA blizzard 0x809DFA6, 0xB ice 0x809E096, with
// an attack timer 0x809E148 and the field freeze 0x809E364 running under both. Per-version bytes 0x809DC64: ice spike gap
// 70 / 60 / 60, spike damage 100 / 150 / 200, icicle damage 50 / 100 / 150, blizzard length 2 × 150 / 120 / 90.
// Blizzard: sound 0xEF, then every 13 frames a gust (t3 0x2A, sprite 4/0x31) from the front column of MegaMan's area, rows
// 2, 1, 3 in turn (0x80B1E7E), blowing back at 10 px a frame; it pushes MegaMan and is gone (no damage). After it, 20 frames,
// then the ice: frame 3, sound 0x124, an ice cover (t3 0x6F) with 40 / 80 / 120 HP (0x80B46E8) takes the hits until broken
// (sound 0x6F a hit), frame 5, sound 0x125, blizzard again.
// Attack timer: 160 at first, then 200 / 160 / 120 (HP half or more / a quarter / less), one of 8 from 0x809E1B4 —
// icicles 4 in 8 (6 in 8 under half HP), else spikes. Icicles (0x809E234): after 30, MegaMan's panel and 2 others of his area,
// each a t3 0x6E (sprite 4/0x49) 80 px up: 20 frames, 40 shaking, then a fall at +0.25 px a frame each frame, sound 0xF4.
// Spikes: after 30, 3 lines (t3 0x25, entries 9–11 of 0x80A9D90: sprite 4/0x4A, sound 0x9C) from the panel ahead of him,
// a spike every 12 frames, each a row nearer MegaMan's row; each stands 30 frames.
// Field freeze: while no ice panel is left, the field turns to ice (event 0x16) — 3 times a battle (confirmed, see below).
const FREEZE = [{ gap: 70, spike: 100, icicle: 50, blizzard: 300, ice: 40 }, { gap: 60, spike: 150, icicle: 100, blizzard: 240, ice: 80 }, { gap: 60, spike: 200, icicle: 150, blizzard: 180, ice: 120 }];
const FREEZE_PICK = [[4, 4, 4, 4, 8, 8, 8, 8], [4, 4, 4, 4, 4, 4, 8, 8], [4, 4, 4, 4, 4, 4, 8, 8]];
function freezeman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 2), T = FREEZE[v], m = e.mem;
  m.atkT ??= 160; m.freezes ??= 3;
  // Field freeze (confirmed): event 0x16 → after 0x41 frames t4 0x1D version 6 (table 0x80BC724: panel type 7, every panel but
  // missing ones); it flashes them 64 frames (sound 0x10F every 4) and sets them (sound 0x110). Type 7 is ice: the chip events 4 / 1–7
  // give LavaLine, IceLine, GrassLne types 8, 7, 6 and LavaStge, IceStage, GrassStg types 8, 7, 6 (flag table 0x81E67E0).
  if (m.freezes > 0 && m.freezeT == null) { let ice = false; for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) if (panelType(s, x, y) === 'ice') ice = true;
    if (!ice) { m.freezes--; m.freezeT = 0; } }
  if (m.freezeT != null) { const k = ++m.freezeT, all = []; for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) all.push([x, y]);
    if (k > 0x41) { e.highlight = (k >> 2) & 1 ? [all] : null; if (k % 4 === 0) snd(api, 0x10F); }
    if (k >= 0x41 + 64) { e.highlight = null; snd(api, 0x110); for (const [x, y] of all) setPanel(s, x, y, 'ice'); m.freezeT = null; } }
  attacks();
  switch (e.state) {
    case 'idle': case 'idle0': go(e, 'blizzard', 'idle'); return;
    case 'blizzard': {
      const t = e.stateT;
      if (t === 0) { snd(api, 0xEF); m.row = 3; }
      if (t < T.blizzard && t % 13 === 0) { m.row = m.row === 1 ? 3 : m.row - 1; gust(m.row - 1); }
      if (t >= T.blizzard + 20) go(e, 'ice', 'encase');
      return;
    }
    case 'ice': {
      const t = e.stateT;
      if (t === 18) { snd(api, 0x124); e.shieldHp = T.ice; setAnim(e, 'ice'); }
      if (t > 18 && e.shieldHit) { e.shieldHit = false; if (e.shieldHp > 0) snd(api, 0x6F); }
      if (t > 18 && !(e.shieldHp > 0) && e.anim === 'ice') { setAnim(e, 'shatter'); snd(api, 0x125); m.out = t; }
      if (m.out != null && t >= m.out + 7) { m.out = null; go(e, 'blizzard', 'idle'); }
      return;
    }
  }
  function gust(y) {
    let x0 = -1; for (let x = 5; x >= 0; x--) if (api.side(x, y) !== 'e') { x0 = x; break; } if (x0 < 0) return;
    let fx = x0; obj(api, e, { t: 0, step(h) { fx -= 0.25; h.draw = { key: 'bn2wind', seq: 'blow', t: h.t, x: fx, y, z: 0, flip: true }; if (fx < -0.5) return false;
      if (Math.round(fx) === p.x && y === p.y) { push(api, p); return false; } return true; } });
  }
  function attacks() {
    if (m.atk) return;
    if (--m.atkT > 0) return;
    const tier = e.hp * 2 >= e.maxHp ? 0 : e.hp * 4 >= e.maxHp ? 1 : 2;
    m.atkT = [200, 160, 120][tier]; m.atk = FREEZE_PICK[tier][rnd(api, 8)] === 4 ? 'icicles' : 'spikes';
    let k = 0; obj(api, e, { t: 0, step() { k++;
      if (m.atk === 'icicles' && k === 30) { icicles(); m.atk = null; return false; }
      if (m.atk === 'spikes' && k >= 30 && (k - 30) % T.gap === 0) { spikeLine(e.x - 1, e.y, p.y); if (k - 30 >= 2 * T.gap) { m.atk = null; return false; } }
      return true; } });
  }
  function icicles() {
    const cells = [[p.x, p.y]], rest = [];
    for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && standable(s, x, y) && !(x === p.x && y === p.y) && !api.at(x, y)) rest.push([x, y]);
    while (cells.length < 3 && rest.length) cells.push(rest.splice(rnd(api, rest.length), 1)[0]);
    for (const [x, y] of cells) { let z = 80, vz = 0, k = 0;
      obj(api, e, { t: 0, step(h) { k++;
        if (k > 60 && z > 0) { vz += 0.25; z -= vz; if (z <= 0) { z = 0; snd(api, 0xF4); h.land = k; } }
        if (!h.hit && k > 60 && z < 30 && (!h.land || k <= h.land + 20) && p.x === x && p.y === y) { h.hit = true; api.hitPlayerCells([[x, y]], T.icicle); } // collision on below 30 px (0x80B45C2), off 20 frames after landing (0x80B4666)
        const shake = k > 20 && k <= 60 ? (k & 1 ? 1 : -1) : 0;
        if (h.land && k > h.land + 50) return false;
        if (!h.land || k <= h.land + 20 || (k & 2)) h.draw = { key: 'bn2icicle', seq: 'fall', t: 0, x: x + shake / 40, y, z }; else h.draw = null;
        return true; } }); }
  }
  function spikeLine(x, y, ty) {
    if (x < 0 || y < 0 || y > 2 || !standable(s, x, y)) return;
    snd(api, 0x9C); let k = 0, hit = false;
    obj(api, e, { t: 0, step(h) { k++;
      if (k === 6 + 12) spikeLine(x - 1, y + Math.sign(ty - y), ty);
      if (!hit && k > 2 && k < 36 && x === p.x && y === p.y) { hit = true; api.hitPlayerCells([[x, y]], T.spike); }
      h.draw = { key: 'bn2icespike', seq: k < 6 ? 'rise' : k < 36 ? 'stand' : 'sink', t: k < 6 ? k : k < 36 ? 0 : k - 36, x, y, z: 0 };
      return k < 44; } });
  }
}

// ======================= Gospel =======================
// t1 0x56 (0x80A3B3C), sprite 2/7, one version (2000 HP). He fills BN (5, 2)–(6, 2) (three t3 0x92 layers; hit on both panels).
// State list 0x80A3C10: 9 decision 0x80A3ED4, 0xA shockwave 0x80A3F5C, 0xB drill 0x80A400E, 0xC copy 0x80A40D4, 0xD fire
// 0x80A45C8, 0xE big wave 0x80A478C. Decision: a counter to 150 (HP half or more) or 100; at half or more the next of
// 0x80A3F58 (big wave, shockwave, shockwave, shockwave) — the drill instead when the panel in front of him is a hole (no flag
// 0x10, read as solid); at a quarter or more that or the copy (1 in 2); below a quarter the fire.
// Bug pieces (0x80A4AC6, while [0x78] is set): after 255 frames, then every 100 / 100 / 60 × 5 / 40 (0x80A4B8B, random), a
// t3 0x93 (sprite 4/0x5F, 20 HP, z 16) on a free one of BN (5, 1), (4, 2), (5, 3) other than the last; after 8 frames it flies
// down its row at 3 px a frame (sound 0x9A), 50 damage.
// Shockwave: frame 3, then t3 8 version 6 (sprite 4/0 animation 2, a panel every 6 frames, sound 0x7A) from the panel in
// front, 80; 80 frames; frame 5. Drill: frame 6, frame 7 and t3 0x95 (sprite 4/0x5E, 50 HP, z 40) fading in for 15, then 7 px
// a frame (sound 0x12D), 100; 80 frames; frame 8. Big wave: frame 3, sound 0x12B, three 12-frame glows, then t3 0x94 (sprite
// 4/0x63, sound 0x7B, a step every 9 frames, a row nearer MegaMan's row each step), 80; 80 frames; frame 5.
// Copy: frame 6, then AirMan (always first), QuickMan or CutMan (CutMan only with the panel in front of MegaMan free) — his
// sprite becomes theirs (2/0, 2/1, 2/2), fading in for 15: AirMan's three tornadoes (rows 1–3, 3.25 / 1.375 / 4 px a frame,
// sound 0xEE); QuickMan (BN (5, 1) / (5, 2) / (5, 3)) frame 5, 13 frames, a U-path boomerang (sound 0xB0); CutMan (in front
// of MegaMan) frame 10 for 20, frame 11 and the head cut (sound 0xF2); all 80; then 100 / 40 frames, frame 3, fade out,
// Gospel again (frame 8).
// Fire: frame 2, sound 0xEF, 120 frames of gusts from MegaMan's back column blowing him forward (t3 0x2A version 1); frame 3;
// t3 0x96 (sprite 4/0x60, type 4 / 3 / 1 / 2 at random) on the 3 panels in front, 3 frames apart, 100 (sound 0x82 every 16
// frames); 10 frames; three times (30 frames of gusts between); 30 frames; frame 5. Fire (confirmed): the type is its element —
// 1 elec, 2 fire, 3 aqua, 4 wood (palette 0x80B9618, hit type 0x80B9684); piece 0 has no collision, pieces 1–2 region 4 (its column).
const ELEM = { 1: 'elec', 2: 'fire', 3: 'aqua', 4: 'wood' };
function gospel(e, api) {
  const s = api.s, p = s.player, m = e.mem, DMG = 80;
  m.spawnT ??= 255; m.cycle ??= 0; m.count ??= 0; m.copies ??= 0;
  if (m.spawner !== false) bugs();
  if (e.fade > 0) { e.fade--; e.hidden = !!(e.fade & 1); if (!e.fade) e.hidden = false; }
  const home = () => { e.x = 4; e.y = 1; e.drawX = 4; e.drawY = 1; e.cells = [[4, 1], [5, 1]]; };
  switch (e.state) {
    case 'idle': case 'idle0': {
      home();
      const half = e.hp * 2 >= e.maxHp, quarter = e.hp * 4 >= e.maxHp;
      if (++m.count < (half ? 150 : 100)) return;
      m.count = 0;
      const cycle = () => { if (!standable(s, 3, 1)) return go(e, 'drill', 'charge'); m.cycle = (m.cycle + 1) & 3; return m.cycle === 0 ? go(e, 'bigwave', 'breath') : go(e, 'wave', 'breath'); };
      if (half) return cycle();
      if (quarter) return rnd(api, 2) ? go(e, 'copy', 'charge') : cycle();
      return go(e, 'fire', 'inhale');
    }
    case 'wave': {
      const t = e.stateT;
      if (t === 40) { snd(api, 0x7A); shock(3, 1); }
      if (t === 40 + 80) setAnim(e, 'close');
      if (t >= 40 + 80 + 10) go(e, 'idle', 'idle');
      return;
    }
    case 'drill': {
      const t = e.stateT;
      // 0x80A402C: frame 7, the drill, then 0x80837BC — collision off and z 160: he is gone above the field for 80 frames;
      // 0x80A4090: back down (z 0, collision on), frame 8 fading in
      if (t === 16) { setAnim(e, 'spit'); drill(); e.hidden = true; e.airborne = true; m.spawner = false; }
      if (t === 16 + 80) { e.hidden = false; e.airborne = false; e.fade = 8; setAnim(e, 'land'); m.spawner = true; }
      if (t >= 16 + 80 + 10) go(e, 'idle', 'idle');
      return;
    }
    case 'bigwave': {
      const t = e.stateT;
      if (t === 0) { snd(api, 0x12B); m.spawner = false; }
      if (t === 0 || t === 12 || t === 24) s.effects.push({ kind: 'spark', x: e.x - 0.5, y: e.y, t: 0 });
      if (t === 40) { m.spawner = true; bigWave(3, 1, p.y); }
      if (t === 40 + 80) setAnim(e, 'close');
      if (t >= 40 + 80 + 10) go(e, 'idle', 'idle');
      return;
    }
    case 'copy': {
      const t = e.stateT;
      if (t === 0) { m.spawner = false; e.fade = 15; }
      if (t === 16) {
        const cut = free(api, p.x + 1, p.y) && p.x + 1 <= 5;
        m.copy = m.copies++ === 0 ? 'air' : cut ? ['air', 'quick', 'cut'][rnd(api, 3)] : ['quick', 'air'][rnd(api, 2)];
        e.sprite = { air: 'bn2airman', quick: 'bn2quickman', cut: 'bn2cutman' }[m.copy];
        if (m.copy === 'quick') { const c = [[4, 1], ...[[4, 0], [4, 2]].filter(([x, y]) => free(api, x, y))]; [e.x, e.y] = c[rnd(api, c.length)]; }
        if (m.copy === 'cut') { e.x = p.x + 1; e.y = p.y; }
        e.drawX = e.x; e.drawY = e.y; e.cells = [[e.x, e.y]]; setAnim(e, 'warp'); e.fade = 15; m.ct = t + 15;
      }
      if (m.copy && t > 16) {
        const k = t - m.ct;
        if (m.copy === 'air') {
          if (k === 0) { setAnim(e, 'aim'); snd(api, 0xEE); [3.25, 1.375, 4].forEach((sp, y) => tornado(3, y, sp)); }
          if (k === 100) { setAnim(e, 'move'); e.fade = 15; } if (k === 115) back();
        } else if (m.copy === 'quick') {
          if (k === 0) setAnim(e, 'throwReady');
          if (k === 13) { setAnim(e, 'throw'); snd(api, 0xB0); boomerang(); }
          if (k === 113) { setAnim(e, 'move'); e.fade = 15; } if (k === 128) back();
        } else {
          if (k === 0) setAnim(e, 'dive');
          if (k === 20) setAnim(e, 'headCut');
          if (k === 22) { snd(api, 0xF2); api.hitPlayerCells([[e.x - 1, e.y]], DMG, { sword: true }); }
          if (k === 70) { setAnim(e, 'move'); e.fade = 15; } if (k === 85) back();
        }
      }
      if (m.copy == null && m.back != null && t >= m.back + 10) { m.back = null; go(e, 'idle', 'idle'); }
      return;
    }
    case 'fire': {
      const t = e.stateT;
      if (t === 0) { m.spawner = false; m.rounds = 3; m.ft = 0; m.windEnd = 120; snd(api, 0xEF); m.row = 3; }
      m.ft++;
      if (m.ft <= m.windEnd && m.ft % 13 === 1) { m.row = m.row === 1 ? 3 : m.row - 1; gust(m.row - 1); }
      if (m.ft === m.windEnd + 1) setAnim(e, 'breath');
      if (m.ft === m.windEnd + 40) fire(3, 1, [4, 3, 1, 2][rnd(api, 4)], 0);
      if (m.ft === m.windEnd + 50) { if (--m.rounds > 0) { m.ft = 0; m.windEnd = 30; setAnim(e, 'inhale'); } else m.endT = t; }
      if (m.endT != null && t === m.endT + 30) setAnim(e, 'close');
      if (m.endT != null && t >= m.endT + 40) { m.endT = null; m.spawner = true; go(e, 'idle', 'idle'); }
      return;
    }
  }
  function back() { m.copy = null; e.sprite = 'bn2gospel'; home(); setAnim(e, 'land'); e.fade = 10; m.back = e.stateT; m.spawner = true; }
  function bugs() {
    if (--m.spawnT > 0) return;
    m.spawnT = [100, 100, 60, 60, 60, 60, 60, 40][rnd(api, 8)];
    const c = [[4, 0], [3, 1], [4, 2]].filter(([x, y]) => free(api, x, y) && !(m.last && m.last[0] === x && m.last[1] === y)); if (!c.length) return;
    const [x, y] = m.last = c[rnd(api, c.length)];
    let fx = x, k = 0;
    body(api, e, { sprite: 'bn2gospelbug', anim: 'fly', hp: 20, x, y, drawX: x, drawY: y, z: 16, stepFn(h) { k++;
      if (k === 9) snd(api, 0x9A);
      if (k > 8) { fx -= 3 / 40; h.drawX = fx; h.x = Math.round(fx); }
      if (h.x === p.x && h.y === p.y && k > 8) { api.hitPlayerCells([[p.x, p.y]], 50); return false; }
      return fx > -0.5; } });
  }
  function shock(x, y) {
    if (x < 0 || !standable(s, x, y)) return; let k = 0, hit = false;
    obj(api, e, { t: 0, step(h) { k++; if (k === 6) shock(x - 1, y);
      if (!hit && x === p.x && y === p.y) { hit = true; api.hitPlayerCells([[x, y]], DMG); }
      h.draw = { key: 'bn2wave', seq: 'wave2', t: k, x, y, z: 0 }; return k < 14; } });
  }
  function drill() {
    let fx = e.x, k = 0;
    body(api, e, { sprite: 'bn2gospeldrill', anim: 'fly', hp: 50, x: e.x, y: e.y, drawX: e.x, drawY: e.y, z: 40, stepFn(h) { k++;
      h.hidden = k < 15 && !!(k & 1);
      if (k === 15) snd(api, 0x12D);
      if (k > 15) { fx -= 7 / 40; h.drawX = fx; h.x = Math.round(fx); if (h.x === p.x && h.y === p.y) { api.hitPlayerCells([[p.x, p.y]], 100); return false; } }
      return fx > -0.5; } });
  }
  function bigWave(x, y, ty) {
    if (x < 0 || y < 0 || y > 2 || !standable(s, x, y)) return;
    snd(api, 0x7B); let k = 0, hit = false;
    obj(api, e, { t: 0, step(h) { k++; if (k === 9) bigWave(x - 1, y + Math.sign(ty - y), ty);
      if (!hit && x === p.x && y === p.y) { hit = true; api.hitPlayerCells([[x, y]], DMG); }
      h.draw = { key: 'bn2bigwave', seq: 'wave', t: k, x, y, z: 0 }; return k < 19; } });
  }
  function fire(x, y, type, n) {
    if (x < 0 || n > 2) return; let k = 0; const hit = new Set();
    if (n === 0) obj(api, e, { t: 0, step() { k++; if (k % 16 === 1) snd(api, 0x82); return k < 20; } });
    let j = 0; obj(api, e, { t: 0, step(h) { j++; if (j === 3) fire(x - 1, y, type, n + 1);
      const rows = n ? [0, 1, 2] : []; // region 4 for pieces 1–2 (0x80B9590), none for piece 0
      for (const r of rows) if (x === p.x && r === p.y && !hit.has(r)) { hit.add(r); api.hitPlayerCells([[x, r]], 100, { element: ELEM[type] }); } // type = element (palette 0x80B9618, hit type 0x80B9684)
      h.draw = { key: 'bn2gospelfire', seq: n ? (j < 9 ? 'triple' : 'triple2') : (j < 4 ? 'small' : 'big'), pal: [4, 2, 0, 1, 3][type] ?? 0, t: j, x, y, z: n ? -10 : 0 }; return j < 18; } });
  }
  function gust(y) { // version 1: from MegaMan's back column, blowing him forward
    let x0 = 0; while (x0 < 5 && api.side(x0, y) === 'e') x0++;
    let fx = x0; obj(api, e, { t: 0, step(h) { fx += 0.25; h.draw = { key: 'bn2wind', seq: 'blow', t: h.t, x: fx, y, z: 0, flip: true }; if (fx > 5.5) return false;
      if (Math.round(fx) === p.x && y === p.y) { if (p.x < 5 && api.side(p.x + 1, y) === 'p' && free(api, p.x + 1, y)) { p.x++; p.drawX = null; } return false; } return true; } });
  }
  function tornado(x, y, sp) { let fx = x; obj(api, e, { t: 0, step(h) { fx -= sp / 40; const c = Math.round(fx); h.draw = { key: 'bn2tornado', seq: 'spin', t: h.t, x: fx, y, z: 0 }; if (c < 0) return false; if (c === p.x && y === p.y) { api.hitPlayerCells([[c, y]], DMG); return false; } return true; } }); }
  function boomerang() {
    let fx = e.x - 1, fy = e.y, phase = 0; const hits = new Set(), y2 = e.y === 2 ? 0 : 2, sp = 0.12;
    obj(api, e, { t: 0, step(h) {
      if (phase === 0) { fx -= sp; if (fx <= 0) { fx = 0; phase = 1; } }
      else if (phase === 1) { fy += Math.sign(y2 - fy) * sp; if (Math.abs(fy - y2) < sp) { fy = y2; phase = 2; } }
      else { fx += sp; if (fx > 6) return false; }
      h.draw = { key: 'bn2boomerang', seq: 'spin', t: h.t, x: fx, y: fy, z: 40 };
      const c = Math.round(fx), r = Math.round(fy);
      if (c === p.x && r === p.y && !hits.has(phase)) { hits.add(phase); api.hitPlayerCells([[c, r]], DMG); }
      return true; } });
  }
}

// ======================= SnakeMan =======================
// t1 0x25 (0x8094B84), sprite 2/8, with his pot (t3 0x40, sprite 4/0x21) under him. State list 0x8094C44: 9 decision
// 0x8094FCC, 0xA pot 0x809502C, 0xB snakes 0x809510A, 0xC lunge 0x8095216. Per-version bytes 0x8094B7A: snakes 3 / 5 / 18,
// snake damage 5 / 10 / 15 (0x8094B7D), lunge 2 × 50 / 100 / 150 (0x8095552).
// Decision: a counter to 180; before it, MegaMan in his row sends him into the pot; at 180, half HP or more the snakes, else
// the snakes or the lunge (1 in 2).
// Pot: 15 frames, frame 3, hidden in the pot (hits blocked) until MegaMan has been out of his row 10 frames, frame 4.
// Snakes: frame 5 for 52, frame 6, every 10 frames a snake (t3 0x42, sprite 4/0x22, sound 0xE0) on MegaMan's panel, biting
// after 15; frame 7; frame 0 for 90. Lunge (0x8095458): into the pot and out 3 panels in front of MegaMan (if free), 23 frames,
// frame 8 (sound 0x89) stretching over 1, 2, 3, 3, 4 panels (collision regions 1, 2, 6, 6, 7 — read as panel counts:
// confirmed: region table 0x808444C gives lines of 1, 2, 3, 4 panels ahead), frame 9 for 40, frame 10 back, home.
const SNAKE = [{ n: 3, dmg: 5, lunge: 100 }, { n: 5, dmg: 10, lunge: 200 }, { n: 18, dmg: 15, lunge: 300 }];
function snakeman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 2), T = SNAKE[v], m = e.mem;
  m.cnt ??= 0;
  if (!m.pot) { m.pot = true; const pe = e; obj(api, e, { t: 0, step(h) { if (pe.hp <= 0) return false; h.draw = pe.potHidden ? null : { key: 'bn2pot', seq: pe.state === 'lunge' && pe.stateT > 6 ? 'tipped' : 'pot', t: 0, x: pe.potX ?? pe.x, y: pe.potY ?? pe.y, z: 0 }; return true; } }); }
  if (stepMove(e)) return;
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (++m.cnt < 180) { if (p.y === e.y) go(e, 'pot', null); return; }
      m.cnt = 0;
      return e.hp * 2 >= e.maxHp || rnd(api, 2) ? go(e, 'snakes', 'cast') : go(e, 'lunge', null);
    }
    case 'pot': {
      const t = e.stateT;
      if (t === 15) { setAnim(e, 'dive'); }
      // 0x8095094: at the end of frame 3, 0x80837BC — collision off and z 160 (out of reach, shots pass), until he pops out (z 0)
      if (t === 21) { e.airborne = true; e.inPot = true; e.hidden = true; m.out = 0; }
      if (e.inPot) { m.out = p.y === e.y ? 0 : m.out + 1; if (m.out >= 10) { e.inPot = false; e.airborne = false; e.hidden = false; setAnim(e, 'rise'); m.up = t; } }
      if (m.up != null && t >= m.up + 6) { m.up = null; setAnim(e, 'idle'); go(e, 'idle', null); }
      return;
    }
    case 'snakes': {
      const t = e.stateT;
      if (t === 52) { setAnim(e, 'summon'); s.effects.push({ kind: 'spark', x: e.x, y: e.y, t: 0 }); m.k = 0; }
      if (t > 52 && m.k < T.n && (t - 52) % 10 === 0) { m.k++; if (standable(s, p.x, p.y)) snake(p.x, p.y); if (m.k === T.n) m.end = t; }
      if (m.end != null && t === m.end + 1) setAnim(e, 'summonEnd');
      if (m.end != null && t === m.end + 24) setAnim(e, 'idle');
      if (m.end != null && t >= m.end + 24 + 90) { m.end = null; go(e, 'idle', null); }
      return;
    }
    case 'lunge': {
      const t = e.stateT;
      // 0x8095286: at the end of frame 3 he moves there with 0x80837BC (collision off, z 160) and the pot tips; 23 frames later z 0 and frame 8
      if (t === 0) { const tx = p.x + 3; if (tx > 5 || !free(api, tx, p.y)) return go(e, 'idle', null); m.home = [e.x, e.y]; m.to = [tx, p.y]; setAnim(e, 'dive'); }
      if (t === 6) { [e.x, e.y] = m.to; e.drawX = e.x; e.drawY = e.y; e.hidden = true; e.airborne = true; }
      if (t === 6 + 23) { e.hidden = false; e.airborne = false; setAnim(e, 'stretch'); snd(api, 0x89); m.hit = false; }
      const k = t - 29, len = k < 0 ? 0 : k < 5 ? [1, 2, 3, 3, 4][k] : k < 45 ? 4 : k < 50 ? [3, 3, 2, 2, 1][k - 45] : 0;
      if (k === 5) setAnim(e, 'stretched');
      if (k === 45) setAnim(e, 'retract');
      if (len) { e.cells = Array.from({ length: len }, (_, i) => [e.x - i, e.y]).filter(([x]) => x >= 0); if (!m.hit && e.cells.some(([x, y]) => x === p.x && y === p.y)) { m.hit = true; api.hitPlayerCells([[p.x, p.y]], T.lunge); } }
      if (k === 50) { e.cells = null; [e.x, e.y] = m.home; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'rise'); }
      if (k >= 56) { setAnim(e, 'idle'); go(e, 'idle', null); }
      return;
    }
  }
  function snake(x, y) {
    snd(api, 0xE0); let k = 0;
    obj(api, e, { t: 0, step(h) { k++; if (k === 16 && x === p.x && y === p.y) api.hitPlayerCells([[x, y]], T.dmg);
      h.draw = { key: 'bn2snake', seq: k <= 15 ? 'appear' : 'bite', t: k <= 15 ? k : k - 15, x, y, z: 0 }; return k < 22; } });
  }
}

// ======================= GateMan =======================
// t1 0x4B (0x80A0E88), sprite 2/0xE. State list 0x80A0F28: 9 decision (V1 0x80A11D0, V2 / V3 0x80A122C), 0xA warp 0x80A1282,
// 0xB soldiers 0x80A13C0, 0xC gate shot 0x80A1490; 0x80A1660 runs under all. Per-version bytes 0x80A0E7C: soldier damage
// 30 / 50 / 100, shot damage 60 / 100 / 150, summon value 40 / 80 / 120, summon gap 4 × 150 / 120 / 90.
// Decision V1: +1 or 2 a time to 6, warping each time; then the soldiers at half HP or more, else soldiers or shot (1 in 2).
// V2 / V3: +1 to 3 a time to 5; then shot or soldiers (1 in 2) at half or more, else soldiers and next time the shot.
// Warp (0x80A1374): a free panel of his in his row, else any of his; frame 3, 4 frames, frame 4; then 80 / 80 / 80 / 80 / 60
// / 60 / 30 / 30 frames (0x80A136C). Soldiers: frame 5, sound 0x113, 20 frames, then 3 soldiers (t3 0x82, sprite 4/0x55,
// 5 / 10 / 20 HP from 0x80B6B0C) on his panel 20 frames apart; each appears for 32 (sound 0x81 at 16), then marches at
// 1 / 1.5 / 2 px a frame (0x80B6CF8), turning toward MegaMan's row at the same speed while he is ahead of it; 30 frames, frame
// 7 for 30. Gate shot: to a free panel of his in MegaMan's row (0x80A1624), frame 5 (sound 0x113), at its end a gate (t3 0x84,
// 40 HP, invisible) which at 30 sends a shot (t3 0xE: sprite 4/0x57, sound 0x74) a panel every 12 / 6 / 6 frames
// (0x80B7470); when the gate is gone he warps back, 20 frames.
// Below half HP (0x80A1660): every 4 × 150 / 120 / 90 frames, event 0x30 on a free panel of BN column 4 (0x80A16BC) with
// 40 / 80 / 120 — confirmed: the gate (t3 0x83, gate() below) whose hit is that value.
const GATE = [{ sol: 30, shot: 60, sum: 40, gap: 600, hp: 5, sp: 1, step: 12 }, { sol: 50, shot: 100, sum: 80, gap: 480, hp: 10, sp: 1.5, step: 6 }, { sol: 100, shot: 150, sum: 120, gap: 360, hp: 20, sp: 2, step: 6 }];
const GATE_WAIT = [80, 80, 80, 80, 60, 60, 30, 30];
function gateman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 2), T = GATE[v], m = e.mem;
  m.n ??= 0; m.sumT ??= 800;
  if (e.hp * 2 < e.maxHp && !(m.gate && m.gate.hp > 0) && ++m.sumT >= T.gap) { const c = [0, 1, 2].map(y => [3, y]).filter(([x, y]) => free(api, x, y) && !(x === e.x && y === e.y)); if (c.length) { m.sumT = 0; m.gate = gate(...c[rnd(api, c.length)]); } }
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (--e.think > 0) return;
      const lim = v ? 5 : 6;
      if (m.next === 'shot') { m.next = null; return go(e, 'shot', null); }
      if (m.n < lim) { m.n += 1 + rnd(api, v ? 3 : 2); return go(e, 'warp', 'move'); }
      m.n = 0;
      if (e.hp * 2 >= e.maxHp) return v === 0 ? go(e, 'soldiers', 'open') : rnd(api, 2) ? go(e, 'shot', null) : go(e, 'soldiers', 'open');
      if (v === 0) return rnd(api, 2) ? go(e, 'shot', null) : go(e, 'soldiers', 'open');
      m.next = 'shot'; return go(e, 'soldiers', 'open');
    }
    case 'warp': {
      const t = e.stateT;
      if (t === 3) { let c = own(api, e, (x, y) => y === e.y && !(x === e.x)); if (!c.length) c = own(api, e, (x, y) => !(x === e.x && y === e.y)); if (c.length) { [e.x, e.y] = c[rnd(api, c.length)]; e.drawX = e.x; e.drawY = e.y; } }
      if (t === 4) setAnim(e, 'warp');
      if (t === 9) { setAnim(e, 'idle'); e.think = GATE_WAIT[rnd(api, 8)]; go(e, 'idle', null); }
      return;
    }
    case 'soldiers': {
      const t = e.stateT;
      if (t === 0) snd(api, 0x113);
      if (t === 20 || t === 40 || t === 60) soldier(e.x, e.y, T.hp, T.sp, 32);
      if (t === 60 + 30) setAnim(e, 'close');
      if (t >= 60 + 60) { setAnim(e, 'idle'); e.think = 1; go(e, 'idle', null); }
      return;
    }
    case 'shot': {
      const t = e.stateT;
      if (t === 0) { const c = own(api, e, (x, y) => y === p.y); if (!c.length) { e.think = 1; return go(e, 'idle', null); } m.home = [e.x, e.y]; [e.x, e.y] = c[rnd(api, c.length)]; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'open'); snd(api, 0x113); }
      if (t === 8) { let k = 0; m.gate = body(api, e, { sprite: 'bn2gateshot', anim: 'muzzle', hp: 40, x: e.x, y: e.y, drawX: e.x, drawY: e.y, stepFn() { k++; if (k === 30) { snd(api, 0x74); shot(e.x - 1, e.y); } return k < 36; } }); }
      if (t > 8 && m.gate && !(m.gate.hp > 0) && m.back == null) m.back = t;
      if (m.back != null && t === m.back) { [e.x, e.y] = m.home; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'warp'); }
      if (m.back != null && t >= m.back + 20) { m.back = null; m.gate = null; setAnim(e, 'idle'); e.think = 1; go(e, 'idle', null); }
      return;
    }
  }
  function soldier(x, y, hp, sp, appear) {
    let fx = x, fy = y, k = 0;
    body(api, e, { sprite: 'bn2soldier', anim: appear ? 'appear' : 'march', hp, x, y, drawX: x, drawY: y, stepFn(h) { k++;
      if (appear && k === 16) snd(api, 0x81);
      if (k === appear) { h.anim = 'march'; h.animT = 0; }
      if (k > appear) {
        if (Math.round(fx) > p.x && Math.abs(fy - p.y) > 0.01) fy += Math.sign(p.y - fy) * Math.min(sp / 24, Math.abs(p.y - fy));
        else fx -= sp / 40;
        h.drawX = fx; h.drawY = fy; h.x = Math.round(fx); h.y = Math.round(fy);
        if (h.x === p.x && h.y === p.y) { api.hitPlayerCells([[p.x, p.y]], T.sol); return false; }
      }
      return fx > -0.5; } });
  }
  function gate(x, y) { // event 0x30 (0x80C6BF0) → t3 0x83 (0x80B6E04): a gate, 100 HP, its hit 40 / 80 / 120. It follows MegaMan's row at
    // 1 / 1.5 / 2 px a frame (0x80B701C); in his row it slides to the panel in front of him over 10 frames (sound 0xBD), opens (frame 3,
    // sound 0x89) and at its 5th frame hits the panel ahead; 8 frames; slides back to where it was
    let fy = y, fx = x, k = 0, phase = 'track', home = null, tx = x;
    return body(api, e, { sprite: 'bn2gate', anim: 'shut', hp: 100, x, y, drawX: x, drawY: y, stepFn(h) { k++;
      if (k === 1) snd(api, 0xD2);
      if (phase === 'track') { if (Math.abs(fy - p.y) > 0.01) fy += Math.sign(p.y - fy) * Math.min(T.sp / 24, Math.abs(p.y - fy));
        else { tx = p.x + 1; if (tx <= 5 && tx !== h.x && (free(api, tx, h.y) || api.at(tx, h.y) === h)) { home = [h.x, h.y]; phase = 'slide'; k = 0; snd(api, 0xBD); } } }
      else if (phase === 'slide') { fx = home[0] + (tx - home[0]) * Math.min(1, k / 10); if (k >= 10) { phase = 'open'; k = 0; h.anim = 'open'; h.animT = 0; snd(api, 0x89); } }
      else if (phase === 'open') { if (k === 5 && h.x - 1 === p.x && h.y === p.y) api.hitPlayerCells([[p.x, p.y]], T.sum); if (k >= 16) { phase = 'back'; k = 0; h.anim = 'shut'; h.animT = 0; } }
      else if (phase === 'back') { fx = tx + (home[0] - tx) * Math.min(1, k / 10); if (k >= 10) { phase = 'track'; k = 0; } }
      h.drawX = fx; h.drawY = fy; h.x = Math.round(fx); h.y = Math.round(fy); return true; } });
  }
  function shot(x, y) {
    if (x < 0 || !standable(s, x, y)) return; let k = 0;
    obj(api, e, { t: 0, step(h) { k++; if (k === 1 && x === p.x && y === p.y) { api.hitPlayerCells([[x, y]], T.shot); return false; }
      if (k === T.step) { shot(x - 1, y); return false; }
      h.draw = { key: 'bn2gateshot', seq: 'shot', t: k, x, y, z: 0 }; return true; } });
  }
}

// ======================= PlanetMan =======================
// t1 0x46 (0x809F69C), sprite 2/0xF. Two planets (t3 0x74, sprite 4/0x4C, the first two of red / blue / yellow shuffled) orbit
// him, the angle +1.5 / 256 a frame (0x809FC84). State list 0x809F7A4: 9 decision 0x809FA1A, 0xA gravity 0x809FA5C.
// Per-version bytes 0x809F690: gravity 4 × 75 / 105 / 150 frames, meteor damage 100 / 150 / 200, satellite cooldown
// 60 / 30 / 10 (0x809F699). Planet shot damage 100 / 120 / 150 (0x80B4DDC), satellite 100 / 120 / 150 (0x80B5B00).
// Decision: 300 frames at first; then, while no satellite is out and its cooldown has run, a satellite (0x809FDB8); below half
// HP after two of them the gravity. Satellite (t3 0x79, sprite 4/0x4D, 40 HP): over him for 128 frames, then from BN (5, 3)
// to BN (3, 1) and up and down BN column 3 at 0.8 px a frame, hitting each panel it enters (sound 0x126). Planets: with
// MegaMan in their row and 120 frames since the last, red a flame (t3 0x73, sprite 4/0x2E, a panel every 15 frames, sound
// 0xB6), blue a geyser line (t3 0x25 entry 1: sprite 3/0xB, sound 0xB2, a step every 16 frames toward MegaMan's row), yellow a
// ring (t3 0x16, sprite 4/6, 8 px a frame, sound 0xBC). Gravity: frame 3, frame 4, gusts from MegaMan's back column blowing
// him forward (t3 0x2A version 1), and meteors (t3 0x7C, sprite 4/0x4F, 40 HP) every 80 / 60 / 40, 70 / 50 / 30 or 60 / 40 /
// 30 frames (0x809FC74) along a row other than the last (0x809FC7D) from the left edge at 4 px a frame, gone at his area;
// frame 5; frame 0 for 180. Confirmed: the orbit (rectangle, see planet()), the planets blocking shots and the respawn below a
// quarter HP (0x809FCC8, event 0x2A).
const PLANET = [{ grav: 300, met: 100, cool: 60, shot: 100, gap: [80, 60, 40] }, { grav: 420, met: 150, cool: 30, shot: 120, gap: [70, 50, 30] }, { grav: 600, met: 200, cool: 10, shot: 150, gap: [60, 40, 30] }];
function planetman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 2), T = PLANET[v], m = e.mem;
  if (!m.init) { m.init = true; m.wait = 300; m.cool = 0; m.sats = 0; m.angle = 0; const types = [0, 1, 2]; for (let i = 2; i > 0; i--) { const j = rnd(api, i + 1); [types[i], types[j]] = [types[j], types[i]]; } m.planets = [0, 128].map((a, i) => planet(types[i], a)); }
  // below a quarter HP, once, a destroyed planet comes back (0x809FCC8 → event 0x2A, 0x80C64D4): green first, then a type not in use
  if (!m.refilled && e.hp * 4 < e.maxHp && m.planets.some(pl => !(pl.hp > 0))) { m.refilled = true; const used = m.planets.filter(pl => pl.hp > 0).map(pl => pl.type); const pool = [3, ...[0, 1, 2].filter(t => !used.includes(t))];
    m.planets = m.planets.map((pl, i) => pl.hp > 0 ? pl : planet(pool.shift(), i ? 128 : 0)); }
  m.angle = (m.angle + 1.5) % 256;
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (m.wait > 0) { m.wait--; return; }
      if (e.hp * 2 < e.maxHp && m.sats >= 2) { m.sats = 0; return go(e, 'gravity', 'raise'); }
      if (m.sat && m.sat.hp > 0) return;
      if (m.cool > 0) { m.cool--; return; }
      m.cool = T.cool; m.sats++; satellite(); return;
    }
    case 'gravity': {
      const t = e.stateT;
      if (t === 20) { setAnim(e, 'hold'); m.row = 3; m.mt = 1; m.mrow = 1 + rnd(api, 3); }
      if (t > 20 && t <= 20 + T.grav) {
        if ((t - 21) % 13 === 0) { m.row = m.row === 1 ? 3 : m.row - 1; gust(m.row - 1); }
        if (--m.mt <= 0) { m.mt = T.gap[rnd(api, 3)]; const o = [1, 2, 3].filter(r => r !== m.mrow); m.mrow = o[rnd(api, 2)]; meteor(m.mrow - 1); }
      }
      if (t === 21 + T.grav) setAnim(e, 'lower');
      if (t === 31 + T.grav) setAnim(e, 'idle');
      if (t >= 31 + T.grav + 180) go(e, 'idle', null);
      return;
    }
  }
  function planet(type, a0) { // t3 0x74: on the 256-px track round BN (4, 1)–(6, 3) (0x80B50BA: down 48, right 80, up 48, left 80), z 16;
    // it stops every hit and is broken only by its weak element (0x80B5146: red aqua, blue elec, yellow wood, green fire); green never fires
    let k = 0;
    return body(api, e, { sprite: 'bn2planet', anim: ['red', 'blue', 'yellow', 'green'][type], hp: 1, noHp: true, z: 16, onlyElement: ['aqua', 'elec', 'wood', 'fire'][type], type, x: 3, y: 0, drawX: 3, drawY: 0, stepFn(h) { k++;
      const a = Math.floor(m.angle + a0) & 0xFF, [px, py] = a <= 0x2F ? [0, a] : a <= 0x7F ? [a - 0x30, 0x30] : a <= 0xAF ? [0x50, 0xB0 - a] : [0x100 - a, 0];
      const fx = 3 + px / 40, fy = py / 24;
      h.drawX = fx; h.drawY = fy; h.x = Math.round(fx); h.y = Math.max(0, Math.min(2, Math.round(fy)));
      if (type === 3) return true;
      if (h.cd > 0) h.cd--;
      else if (h.y === p.y && k > 30) { h.cd = 120;
        if (type === 0) { snd(api, 0xB6); flame(h.x - 1, h.y); }
        else if (type === 1) { snd(api, 0xB2); geyser(h.x - 1, h.y, p.y); }
        else { snd(api, 0xBC); ring(h.x - 1, h.y); } }
      return true; } });
  }
  function satellite() {
    let k = 0, fx, fy, dir = 1, last = null;
    m.sat = body(api, e, { sprite: 'bn2satellite', anim: 'fly', hp: 40, x: e.x, y: e.y, drawX: e.x, drawY: e.y, z: 8, stepFn(h) { k++;
      if (k <= 128) { const a = (k + 0xC0) / 256 * Math.PI, nx = e.x + Math.cos(a) * 0.8; h.flip = nx > h.drawX; h.drawX = nx; h.drawY = e.y - Math.sin(a) * 0.4; h.x = Math.round(h.drawX); h.y = e.y; return true; }
      if (k === 129) { fx = 4; fy = 2; h.flip = false; }
      if (fx > 2.01) { fx = Math.max(2, fx - 0.69 / 40 * 2); fy = Math.max(0, fy - 0.41 / 24 * 2); }
      else { fx = 2; fy += dir * 0.8 / 24; if (fy >= 2) { fy = 2; dir = -1; } if (fy <= 0) { fy = 0; dir = 1; } }
      h.drawX = fx; h.drawY = fy; h.x = Math.round(fx); h.y = Math.round(fy);
      const cell = h.x + ':' + h.y; if (cell !== last && fx <= 2.01) { last = cell; snd(api, 0x126); if (h.x === p.x && h.y === p.y) api.hitPlayerCells([[p.x, p.y]], T.shot); }
      return true; } });
  }
  function flame(x, y) {
    if (x < 0 || !standable(s, x, y)) return; let k = 0;
    obj(api, e, { t: 0, step(h) { k++; if (k === 1 && x === p.x && y === p.y) api.hitPlayerCells([[x, y]], T.shot); if (k === 15) flame(x - 1, y);
      h.draw = { key: 'bn2flame', seq: 'burn', t: k, x, y, z: 0 }; return k < 20; } });
  }
  function geyser(x, y, ty) {
    if (x < 0 || y < 0 || y > 2 || !standable(s, x, y)) return; let k = 0, hit = false;
    obj(api, e, { t: 0, step(h) { k++; if (k === 16) geyser(x - 1, y + Math.sign(ty - y), ty);
      if (!hit && x === p.x && y === p.y) { hit = true; api.hitPlayerCells([[x, y]], T.shot); }
      h.draw = { key: 'bn2geyser', seq: k < 4 ? 'rise' : 'stand', t: k, x, y, z: 0 }; return k < 22; } });
  }
  function ring(x, y) { let fx = x + 1; obj(api, e, { t: 0, step(h) { fx -= 8 / 40; const c = Math.round(fx); h.draw = { key: 'bn2ring', seq: 'ring', t: h.t, x: fx, y, z: 0 }; if (c < 0) return false; if (c === p.x && y === p.y) { api.hitPlayerCells([[c, y]], T.shot); return false; } return true; } }); }
  function meteor(y) {
    let fx = -1;
    body(api, e, { sprite: 'bn2meteor', anim: 'big', hp: 40, x: 0, y, drawX: fx, drawY: y, z: 16, stepFn(h) {
      fx += 4 / 40; h.drawX = fx; h.x = Math.max(0, Math.round(fx));
      if (fx >= 0 && api.side(h.x, y) === 'e') { s.effects.push({ kind: 'blast', x: h.x, y, t: 0 }); return false; }
      if (h.x === p.x && y === p.y && fx >= -0.4) { api.hitPlayerCells([[p.x, p.y]], T.met); return false; }
      return true; } });
  }
  function gust(y) {
    let x0 = 0; while (x0 < 5 && api.side(x0, y) === 'e') x0++;
    let fx = x0; obj(api, e, { t: 0, step(h) { fx += 0.25; h.draw = { key: 'bn2wind', seq: 'blow', t: h.t, x: fx, y, z: 0, flip: true }; if (fx > 5.5) return false;
      if (Math.round(fx) === p.x && y === p.y) { if (p.x < 5 && api.side(p.x + 1, y) === 'p' && free(api, p.x + 1, y)) { p.x++; p.drawX = null; } return false; } return true; } });
  }
}

// ======================= PharaohMan =======================
// t1 0x39 (0x809B71C), sprite 2/0x11, with two coffins (t3 0x5F, sprite 4/0x3D, shots blocked) at BN (5, 1) and (5, 3).
// State list 0x809B7F0: 9 → 0xA glide 0x809BA64, 0xB curse 0x809BCB0; the coffins are driven by 0x809BBB0.
// Glide: up or down his column a panel at a time at 0.5 px a frame, turning at the ends, 30 frames between. Every 480 frames
// (counter [0x6C] / 2 ≥ 240) the curse: t4 0x3C over him, 69 frames, battle event 0x20 (not traced: shown, no effect in the app).
// Coffins (0x809BBB0, every 20 frames while both are shut): in turn, the coffin in MegaMan's row (or the nearer one) moves a row
// toward him (2 px a frame), then the coffin in his row (or either) opens with one of 0x809BCA0 (middle row: bombs ×4, laser ×2,
// cube, nothing; other rows: laser ×4, wind ×2, cube, nothing). Each opens (frame 1), waits 20, then:
// laser t3 0x61 (sprite 4/0x40, sound 0x97, 50 frames, the row ahead) 100 / 150 / 200 (0x80B1888);
// bombs t3 0x55 (sprite 4/0xD, sound 0xAF, 1 — 2 for V3 — every 30) 40 / 70 / 100 (0x80B188B);
// cube t3 0x62 (sprite 4/0xE animation 3, 100 HP) dropped from 100 px on MegaMan's panel, 100, the last one removed;
// wind 3 gusts (0x80B1E7E, sound 0xEF) blowing him back; shut (frame 0) for 30.
const PHARAOH = [{ laser: 100, bomb: 40, shots: 1 }, { laser: 150, bomb: 70, shots: 1 }, { laser: 200, bomb: 100, shots: 2 }];
const PHARAOH_CMD = [['bomb', 'bomb', 'bomb', 'bomb', 'laser', 'laser', 'cube', 'none'], ['laser', 'laser', 'laser', 'laser', 'wind', 'wind', 'cube', 'none']];
function pharaohman(e, api) {
  const s = api.s, p = s.player, v = Math.min(e.variant, 2), T = PHARAOH[v], m = e.mem;
  if (!m.init) { m.init = true; m.cnt = 0; m.tick = 0; m.turn = 0; m.dir = 1; e.x = 5; e.y = 1; e.drawX = 5; e.drawY = 1; m.coffins = [coffin(4, 0), coffin(4, 2)]; }
  drive();
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (m.trap) m.cnt = 0; else if (++m.cnt >= 480) { m.cnt = 0; return go(e, 'curse', 'curse'); }
      if (m.glide) { m.gy += m.dir * 0.5 / 24; e.drawY = m.gy; if (Math.abs(m.gy - m.glide) < 0.03) { e.y = m.glide; e.drawY = e.y; m.glide = null; m.pause = 30; } return; }
      if (m.pause > 0) { m.pause--; return; }
      let ny = e.y + m.dir; if (ny < 0 || ny > 2 || !free(api, e.x, ny)) { m.dir = -m.dir; ny = e.y + m.dir; }
      if (ny >= 0 && ny <= 2 && free(api, e.x, ny)) { m.glide = ny; m.gy = e.y; e.y = ny; } else m.pause = 30;
      return;
    }
    case 'curse': {
      if (e.stateT === 0) s.effects.push({ kind: 'bfx', x: e.x - 0.2, y: e.y, t: 0 });
      if (e.stateT === 69) trap();
      if (e.stateT >= 69) { setAnim(e, 'idle'); go(e, 'idle', null); }
      return;
    }
  }
  function trap() { // event 0x20 (0x80C5834): after 30, a trap (t3 0x64, sprite 4/0x3E) on a free panel of MegaMan's back column (0x80C5932);
    // when he stands on it (0x80B29B8): sound 0xA5, 30, then one of three (0x80B2A08; the Anubis only while none is out):
    // Arrows (t3 0xA): 9 / 12 / 18, every 30 / 25 / 20, on his panel 10 in 16 else a free panel beside him (0x8089C04), 30 / 80 / 120;
    // Eggsnake (t3 0x65 via 0x80B2F24): 40 / 70 / 100; Anubis (t3 0x75 version 0 via 0x80B544C at BN (4, 2)).
    const c = [0, 1, 2].filter(y => free(api, 0, y)); if (!c.length) return;
    const y = c[rnd(api, c.length)]; let k = 0, on = -1, n = 0, kind = null;
    m.trap = true;
    obj(api, e, { t: 0, step(h) { k++;
      if (e.hp <= 0) { m.trap = false; return false; }
      if (on < 0 && k > 3 && p.x === 0 && p.y === y) { on = k; snd(api, 0xA5); }
      if (on >= 0) { const t = k - on - 30;
        if (t === 0) kind = m.anubis && m.anubis.hp > 0 ? ['arrows', 'egg'][rnd(api, 2)] : ['arrows', 'egg', 'anubis'][rnd(api, 3)];
        if (kind === 'egg' && t === 0) { eggsnake(); m.trap = false; return false; }
        if (kind === 'anubis' && t === 0) { anubis(); m.trap = false; return false; }
        if (kind === 'arrows') { const gap = [30, 25, 20][v];
          if (t >= 0 && t % gap === 0) { n++; let tx = p.x, ty = p.y;
            if (rnd(api, 16) >= 10) { const near = [[p.x, p.y - 1], [p.x, p.y + 1], [p.x + 1, p.y], [p.x - 1, p.y]].filter(([a, b]) => free(api, a, b) && api.side(a, b) === 'p'); if (near.length) [tx, ty] = near[rnd(api, near.length)]; }
            arrow(tx, ty); }
          if (n >= [9, 12, 18][v] && t > 0) { m.trap = false; return false; } } }
      h.draw = { key: 'bn2trap', seq: 'trap', t: k, x: 0, y, z: 0 }; return true; } });
  }
  function arrow(x, y) { // t3 0xA (0x80A69D4): from 256 px behind and above, 16 px a frame each way for 16 frames (sound 0xE1); lands with sound 0x76,
    // a shake and a one-frame hit on its panel (sprite 4/7, its flip side ^ 1)
    let k = 0; snd(api, 0xE1); obj(api, e, { t: 0, step(h) { k++; const z = Math.max(0, 256 - k * 16), fx = x + z / 40;
      if (k === 16) { snd(api, 0x76); s.effects.push({ kind: 'shake', t: 0, life: 15 }); s.effects.push({ kind: 'blast', x, y, t: 0 }); if (p.x === x && p.y === y) api.hitPlayerCells([[x, y]], [30, 80, 120][v]); return false; }
      h.draw = { key: 'bn2curserock', seq: 'fall', t: k, x: fx, y, z }; return true; } }); }
  function eggsnake() { // t3 0x65 (0x80B2B84): a free panel of MegaMan's area (0x80B2AD0) flashes 24, it falls from 100, 16, then for 90 / 120 / 150
    // frames crawls a panel at a time toward him at 0.6 px a frame (sideways first, 0x80B2DB8); 40 HP, contact 40 / 70 / 100 (0x80B289C)
    const c = []; for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && free(api, x, y)) c.push([x, y]); if (!c.length) return;
    const [x0, y0] = c[rnd(api, c.length)]; let k = 0, z = 100, fx = x0, fy = y0, tx = x0, ty = y0, life = [90, 120, 150][v];
    body(api, e, { sprite: 'bn2eggsnake', anim: 'egg', hp: 40, x: x0, y: y0, drawX: x0, drawY: y0, z: 0, hidden: true, airborne: true, stepFn(h) { k++;
      if (k <= 24) { e.highlight = (k >> 2) & 1 ? [[[x0, y0]]] : null; if (k === 24) { e.highlight = null; h.hidden = false; } return true; }
      if (z > 0) { z = Math.max(0, z - 8); h.z = z; if (!z) { h.airborne = false; h.t0 = k; } return true; }
      if (k < h.t0 + 16) return true;
      if (h.anim !== 'crawl') { h.anim = 'crawl'; h.animT = 0; }
      if (Math.abs(fx - tx) < 0.01 && Math.abs(fy - ty) < 0.01) { if (p.x !== tx) tx += Math.sign(p.x - tx); else if (p.y !== ty) ty += Math.sign(p.y - ty); }
      const d = 0.6 / 40; if (fx !== tx) { fx += Math.sign(tx - fx) * Math.min(d, Math.abs(tx - fx)); h.flip = tx > fx; } else if (fy !== ty) fy += Math.sign(ty - fy) * Math.min(0.6 / 24, Math.abs(ty - fy));
      h.drawX = fx; h.drawY = fy; h.x = Math.round(fx); h.y = Math.round(fy);
      if (h.x === p.x && h.y === p.y) api.hitPlayerCells([[p.x, p.y]], [40, 70, 100][v]);
      return --life > 0 || k < h.t0 + 16; } });
  }
  function anubis() { // t3 0x75 version 0 (0x80B51DC): sprite 4/0x41, 50 HP, falls from 160 at 8 px a frame onto BN (4, 2), a shake (sound 0x7E);
    // then every 6 frames 1 damage to MegaMan anywhere in his area (0x80B535A, region 0x80B53C0) until it is broken; it stays 6000 frames
    if (!free(api, 3, 1)) return; let z = 160, k = 0;
    m.anubis = body(api, e, { sprite: 'bn2anubis', anim: 'stand', hp: 50, x: 3, y: 1, drawX: 3, drawY: 1, z, airborne: true, stepFn(h) { k++;
      if (z > 0) { z = Math.max(0, z - 8); h.z = z; if (!z) { h.airborne = false; snd(api, 0x7E); s.effects.push({ kind: 'shake', t: 0, life: 30 }); } return true; }
      if (k % 6 === 0 && api.side(p.x, p.y) === 'p' && p.hp > 1) p.hp -= 1; // a drain like a poison panel's: no flinch
      return k < 6000; } });
  }
  function coffin(x, y) { return body(api, e, { sprite: 'bn2coffin', anim: 'shut', hp: 1e9, noHp: true, x, y, drawX: x, drawY: y, cmd: null, stepFn(h) { h.hp = 1e9; run(h); return true; } }); }
  function drive() {
    const [a, b] = m.coffins; if (a.cmd || b.cmd) return;
    if (++m.tick < 20) return; m.tick = 0;
    const inRow = m.coffins.find(c => c.y === p.y);
    if (m.turn ^= 1) { const c = inRow || (Math.abs(a.y - p.y) < Math.abs(b.y - p.y) ? a : Math.abs(a.y - p.y) > Math.abs(b.y - p.y) ? b : m.coffins[rnd(api, 2)]); const ny = c.y + Math.sign(p.y - c.y); if (ny !== c.y && free(api, c.x, ny)) { c.cmd = 'move'; c.to = ny; c.k = 0; } }
    else { const c = inRow || m.coffins[rnd(api, 2)]; c.cmd = PHARAOH_CMD[c.y === 1 ? 0 : 1][rnd(api, 8)]; c.k = 0; }
  }
  function run(c) {
    if (!c.cmd) return;
    const k = c.k++;
    if (c.cmd === 'move') { c.drawY += Math.sign(c.to - c.drawY) * 2 / 24; if (Math.abs(c.drawY - c.to) < 0.09) { c.y = c.to; c.drawY = c.y; c.cmd = null; } return; }
    if (k === 0) { c.anim = 'opening'; c.animT = 0; }
    if (k === 6) { c.anim = 'open'; c.animT = 0; }
    const t = k - 26; let end = 0;
    if (c.cmd === 'laser') { if (t === 0) { snd(api, 0x97); laser(c.x - 1, c.y); } end = 50; }
    if (c.cmd === 'bomb') { for (let i = 0; i < T.shots; i++) if (t === i * 30) { snd(api, 0xAF); bomb(c.x - 1, c.y); } end = T.shots * 30; }
    if (c.cmd === 'cube') { if (t === 0) cube(); end = 30; }
    if (c.cmd === 'wind') { if (t === 0) snd(api, 0xEF); for (let i = 0; i < 3; i++) if (t === i * 12) gust(2 - i); end = 56; }
    if (t === end) { c.anim = 'shut'; c.animT = 0; }
    if (t >= end + 30) c.cmd = null;
  }
  function laser(x, y) { let k = 0, hit = false; obj(api, e, { t: 0, step(h) { k++;
    if (!hit && y === p.y && p.x <= x) { hit = true; api.hitPlayerCells([[p.x, p.y]], T.laser); }
    h.draw = { key: 'bn2laser', seq: k < 4 ? 'start' : k < 44 ? 'beam' : 'fade', t: k, x: x - 1, y, z: 0 }; return k < 50; } }); }
  function bomb(x, y) { // Ratton (t3 0x55, sprite 4/0xD, table 0x80AFE50 by version: palette, frames a panel 16 / 12 / 10, frames a row 9 / 7 / 6,
    // 2.5 / 3.2 / 4 px a frame), 20 HP. Down the row; at each panel (0x80B0088), once MegaMan stands in its column or behind it, it turns
    // up or down toward his row and keeps going (0x80B001A) until it leaves the field; contact 40 / 70 / 100
    snd(api, 0x76); const sp = [2.5, 3.2, 4][v]; let fx = x + 1, fy = y, vy = 0, k = 0;
    body(api, e, { sprite: 'bn2bomb', anim: 'fly', palette: v, hp: 20, x: Math.max(0, x), y, drawX: fx, drawY: y, z: 0, stepFn(h) { k++;
      if (!vy) { fx -= sp / 40; if (k % [16, 12, 10][v] === 0 && p.x >= Math.round(fx)) vy = p.y < fy ? -1 : 1; }
      else fy += vy * sp / 24;
      h.drawX = fx; h.drawY = fy; h.x = Math.round(fx); h.y = Math.round(fy);
      if (fx < -0.5 || fy < -0.5 || fy > 2.5) return false;
      if (h.x === p.x && h.y === p.y) { api.hitPlayerCells([[p.x, p.y]], T.bomb); return false; }
      return true; } });
  }
  function cube() {
    if (m.cube && m.cube.hp > 0) m.cube.hp = 0;
    const x = p.x, y = p.y; let z = 100, mark = 0; // t3 0x62: its panel flashes 24 frames (0x80B2478), then it falls from 100 (0x80B24B0, sound 0x7E, a shake)
    m.cube = body(api, e, { sprite: 'bn2cube', anim: 'dark', hp: 100, x, y, drawX: x, drawY: y, z, airborne: true, hidden: true, stepFn(h) {
      if (mark < 24) { mark++; e.highlight = (mark >> 2) & 1 ? [[[x, y]]] : null; if (mark === 24) { e.highlight = null; h.hidden = false; } return true; }
      if (z > 0) { z = Math.max(0, z - 8); h.z = z; if (!z) { h.airborne = false; snd(api, 0x7E); s.effects.push({ kind: 'shake', t: 0, life: 10 }); if (p.x === x && p.y === y) { api.hitPlayerCells([[x, y]], 100); return false; } } return true; }
      return ++h.t < 6000; }, t: 0 });
  }
  function gust(y) {
    let x0 = -1; for (let x = 5; x >= 0; x--) if (api.side(x, y) !== 'e') { x0 = x; break; } if (x0 < 0) return;
    let fx = x0; obj(api, e, { t: 0, step(h) { fx -= 0.25; h.draw = { key: 'bn2wind', seq: 'blow', t: h.t, x: fx, y, z: 0, flip: true }; if (fx < -0.5) return false;
      if (Math.round(fx) === p.x && y === p.y) { push(api, p); return false; } return true; } });
  }
}

export const BN2_BEHAVIOUR = { AirMan: airman, QuickMan: quickman, CutMan: cutman, FreezeMan: freezeman, Gospel: gospel, SnakeMan: snakeman, GateMan: gateman, PlanetMan: planetman, PharaohMan: pharaohman };
