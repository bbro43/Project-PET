// CPU boss Navis from BN2 (US). Stats and names: data/bn2-navis.mjs (ROM tables). AI decoded from the BN2 code (no public
// disassembly; documentation/audit/2026-12-13-bn2-navi-ai.md). BN2 runs the BN3 Navi framework (0x8083280 here): the
// object's state byte [r5+9] indexes a list — entries 0–8 shared, 9 the decision (state 0x24), the rest its moves and
// attacks; panels are 1-based in the code (BN2 (x, y) = app (x − 1, y − 1)). Three versions a Navi (V1, V2, V3).
import BN2 from '../../data/bn2-navis.mjs';
import { standable } from './panels.mjs';

export const BN2_NAVIS = ['AirMan']; // brought in one by one (owner, 13 Dec 2026: the BN2 bosses no newer game has)
export const BN2_SPRITE = { AirMan: 'bn2airman' };
export const bn2Stats = navi => BN2.navis[navi];

const snd = (api, id) => api.sound(id, 'bn2'); // a BN2 sound effect (registry audio2) at the frame its code plays it
const rnd = (api, n) => Math.floor(api.rng() * n);
function setAnim(e, anim) { e.anim = anim; e.animT = 0; }
function go(e, state, anim) { e.state = state; e.stateT = -1; if (anim) setAnim(e, anim); }
const counter = (e, n) => { e.counterT = n; };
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

export const BN2_BEHAVIOUR = { AirMan: airman };
