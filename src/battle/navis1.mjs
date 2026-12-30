// CPU boss Navis from BN1 (US). Stats: data/bn1-navis.mjs (enemy table 0x8009DD4). AI decoded from the BN1 code (no public
// disassembly; documentation/audit/2026-12-13-bn1-navi-ai.md). BN1's boss objects (t1) keep their state in [r5+9] (a list of
// handlers, 4 bytes apart) and a sub-step in [r5+0xA]; the animation is [r5+0x14]; [r5+0x1C] is the frame timer. Panels are
// 1-based in the code (BN1 (x, y) = app (x − 1, y − 1)). A boss flinches only from a hit of 100 or more (0x805F43A).
import BN1 from '../../data/bn1-navis.mjs';
import { standable } from './panels.mjs';
import { auraReplaced } from './storylayers.mjs';
import { createVirus } from './viruses.mjs';

export const BN1_NAVIS = ['StoneMan', 'IceMan', 'SkullMan', 'ColorMan', 'SharkMan', 'BombMan', 'MagicMan', 'LifeVirus']; // brought in one by one (owner, 13 Dec 2026: the BN1 bosses no newer game has)
export const BN1_SPRITE = { StoneMan: 'bn1stoneman', IceMan: 'bn1iceman', SkullMan: 'bn1skullman', ColorMan: 'bn1colorman', SharkMan: 'bn1sharkman', BombMan: 'bn1bombman', MagicMan: 'bn1magicman', LifeVirus: 'bn1lifevirus' };
export const bn1Stats = navi => BN1.navis[navi];

const snd = (api, id) => api.sound(id, 'bn1'); // a BN1 sound effect (registry audio1; 0x8000668 → m4a 0x809CC2C) at the frame its code plays it
const rnd = (api, n) => Math.floor(api.rng() * n);
function setAnim(e, anim) { e.anim = anim; e.animT = 0; }
function go(e, state, anim) { e.state = state; e.stateT = -1; if (anim) setAnim(e, anim); }
const free = (api, x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(api.s, x, y) && !api.at(x, y);
function own(api, e, test = () => true) { const out = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'e' && test(x, y) && (free(api, x, y) || api.at(x, y) === e)) out.push([x, y]); return out; }
function theirs(api, test = () => true) { const out = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && standable(api.s, x, y) && test(x, y)) out.push([x, y]); return out; }
function pickN(api, list, n) { const a = list.slice(), out = []; while (a.length && out.length < n) out.push(a.splice(rnd(api, a.length), 1)[0]); return out; }
function obj(api, e, o) { (api.s.spawning || api.s.hazards).push({ kind: 'fn', owner: e.id, t: 0, ...o }); }
function body(api, e, o) { return api.addEnemy({ kind: 'coil', family: 'NaviObject', name: '', owner: e.id, palette: 0, state: 'idle', stateT: 0, animT: 0, flash: 0, discharge: 0, flip: false, z: 0, ...o, maxHp: o.hp }); }
const shake = (api, life) => api.s.effects.push({ kind: 'shake', t: 0, life });

// ======================= StoneMan =======================
// t1 0x15 (0x805F3B0), sprite 0x3A. He never moves. States (0x805F500): 0 / 4 the entry, 8 idle 0x805F5CC (animation 0 for 60, then
// the next of 13 moves from 0x805F636: Rock, Drop × 3, three times, then Cube), 0xC Rock 0x805F648, 0x10 Drop 0x805F6CC, 0x14 Cube
// 0x805F7D4, 0x18 flinch 0x805F882 (animation 7, flicker 50, then 60 frames safe). Every row uses version 0 (no per-version table).
// Rock: animation 8 (45); at its end a rock cube (t3 0x25 type 1 — sprite 0x8B anim 1, sound 0x93, 100 HP, 900 frames) on a random
// free panel of MegaMan's area (0x8000EAC, flags 0x812). Drop: animation 1 for 60, animation 3 for 10; a 30-frame shake (0x8010E1C)
// and sound 0x7E; 40 frames; up to 3 random panels of MegaMan's area (flags 0x802): a stone (t3 0x26, sprite 0x8A) falls from 80 px,
// 0x2400 faster a frame (16.16), and at 18 px hits its panel for 30 (t3 0x18 0x80718E6, 1 frame), sound 0x95, breaks; 80 frames.
// Cube: animation 4 for 60; a stone cube (t3 0x27, sprite 0x8C) on a random panel of MegaMan's area from his column on (0x805F932);
// it rises (animation 0, 73, sound 0x96), animation 3 for 30, then a beam (t4 0x14, 0x807E16E): 70 to the panels behind it in its
// row for 50 frames (sound 0x97 15 frames in), 90 frames, animation 5 for 30, sinks (animation 2, sound 0x96) and is gone.
// It has no hit region and no HP (0x8073A7C: only panel flag 1 and a 30-damage attack record, 0x44028, on its own panel), so attacks
// pass through it and it can't be broken; it goes when StoneMan does (0x8073AE4).
// The code means 3 cubes ([r5+0x1E] = 3) but resets the 1-frame timer only once, so one cube comes and the 16-bit timer wraps.
// Owner (13 Dec 2026): fixed — the timer is re-armed to 1 after each cube, so the 3 come on 3 frames; then 0x180 frames,
// animation 6 for 32 and idle.
const STONE_SEQ = ['rock', 'drop', 'drop', 'drop', 'rock', 'drop', 'drop', 'drop', 'rock', 'drop', 'drop', 'drop', 'cube'];
function stoneman(e, api) {
  const s = api.s, p = s.player, m = e.mem;
  m.i ??= 0;
  const idle = () => { setAnim(e, 'idle'); go(e, 'idle', null); e.think = 60; };
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (--e.think > 0) return;
      const next = STONE_SEQ[m.i]; m.i = (m.i + 1) % STONE_SEQ.length;
      return go(e, next, next === 'rock' ? 'summon' : next === 'drop' ? 'raise' : 'cubeCall');
    }
    case 'rock': {
      if (e.stateT === 45) { const c = theirs(api, (x, y) => free(api, x, y)); if (c.length) rock(...c[rnd(api, c.length)]); idle(); }
      return;
    }
    case 'drop': {
      const t = e.stateT;
      if (t === 60) setAnim(e, 'stomp');
      if (t === 70) { shake(api, 30); snd(api, 0x7E); }
      if (t === 40 && s.foresight) m.aim = pickN(api, theirs(api), 3); // engine 1.20: a story battle that shows where they will fall picks early; the fall itself is the same
      if (t === 110) { for (const [x, y] of m.aim || pickN(api, theirs(api), 3)) stone(x, y); }
      if (t >= 190) { m.aim = null; m.drops = (m.drops || 0) + 1; idle(); }
      return;
    }
    case 'cube': {
      const t = e.stateT;
      if (t >= 61 && t < 64) { const c = theirs(api, (x, y) => x >= p.x && free(api, x, y)); if (c.length) cube(...c[rnd(api, c.length)]); } // owner (13 Dec 2026): the timer bug fixed — the 3 cubes the code means, its 1-frame timer re-armed each time
      if (t === 63 + 0x180) setAnim(e, 'cubeEnd');
      if (t >= 63 + 0x180 + 32) idle();
      return;
    }
  }
  function rock(x, y) { snd(api, 0x93); let k = 0; body(api, e, { sprite: 'bn1cubes', anim: 'rock', hp: 100, x, y, drawX: x, drawY: y, stepFn() { return ++k < 900; } }); }
  function stone(x, y) {
    let z = 80, vz = 0;
    obj(api, e, { step(h) {
      vz -= 0x2400 / 65536; z += vz;
      if (z <= 18) { snd(api, 0x95); if (p.x === x && p.y === y) api.hitPlayerCells([[x, y]], 30); return false; }
      h.draw = { key: 'bn1stone', seq: 'fall', t: 0, x, y, z }; return true; } });
  }
  function cube(x, y) {
    let k = 0; snd(api, 0x96);
    const c = body(api, e, { sprite: 'bn1stonecube', anim: 'rise', hp: 1, intangible: true, noHp: true, x, y, drawX: x, drawY: y, stepFn(h) {
      k++;
      if (k === 73) { h.anim = 'ready'; h.animT = 0; }
      if (k === 103) { h.anim = 'fire'; h.animT = 0; beam(h); }
      if (k === 193) { h.anim = 'shut'; h.animT = 0; }
      if (k === 223) { h.anim = 'sink'; h.animT = 0; snd(api, 0x96); }
      return k < 296; } });
    return c;
  }
  function beam(c) {
    const y = c.y, x0 = c.x; let hit = false;
    obj(api, e, { step(h) {
      if (h.t === 15) snd(api, 0x97);
      if (!(c.hp > 0)) return false;
      h.draw = { key: 'bn1stonecube', seq: 'beam', t: h.t, x: x0 - 1, y, z: 0 };
      if (!hit && p.y === y && p.x < x0) { hit = true; api.hitPlayerCells([[p.x, y]], 70); }
      return h.t < 50; } });
  }
}

// ======================= IceMan =======================
// t1 0x1B (0x8060C14), sprite 0x2A, aqua. Per-version bytes 0x8060BF8 (the same for all three): ice ball 30, ice cube 60.
// States (0x8060D18): 0 entry (sound 0x92), 4 start → Cubes, 8 / 0xC wander 0x8060DBE: 4 or 5 warps (to a random panel of his,
// animation 1 out, 2 in) 32 frames apart, then the decision 0x8060C04 (1 of 16: 9 Cubes, 5 Throw, 2 Kick). 0x10 flinch.
// Cubes 0x8060FA4, 3 times: warp to a row (0x80614AC, top to bottom), animation 3, animation 4 (a pass), an ice cube (t3 0x25 type
// 6, sprite 0x89) on the panel ahead (sound 0x9D), 4 passes, animation 5 (the kick) sends it down the row, 60 on a hit; then Throw.
// Throw 0x8061146: animation 7; at its throw frame an ice ball (t3 1 type 3, sprite 0x9D) arcs to MegaMan's panel (sound 0x77) and
// bursts in a plus (0x806F78C: own panel, up, down, back, ahead) for 30; at the end 180 frames; wander.
// Kick 0x80611DE: warp to MegaMan's row (0x80614E0); an ice cube (type 2) ahead unless one is there; animation 6; a 1-frame kick
// (t3 0x19, 40 px ahead, sound 0x99) sends it sliding; idle. A sliding cube checks the next panel every 10 frames (0x8073684).
const ICE_DEC = ['cubes', 'cubes', 'cubes', 'cubes', 'cubes', 'cubes', 'cubes', 'cubes', 'cubes', 'kick', 'kick', 'throw', 'throw', 'throw', 'throw', 'throw'];
function iceman(e, api) {
  const s = api.s, p = s.player, m = e.mem;
  m.start ??= (go(e, 'cubes', 'idle'), 1);
  const warpTo = (x, y) => { if (x !== e.x || y !== e.y) { [e.x, e.y] = [x, y]; e.drawX = x; e.drawY = y; } };
  switch (e.state) {
    case 'idle': case 'idle0': { m.left = 4 + rnd(api, 2); return go(e, 'wander', 'vanish'); }
    case 'wander': {
      const t = e.stateT;
      if (t === 6) { const c = own(api, e, (x, y) => !(x === e.x && y === e.y)); if (c.length) warpTo(...c[rnd(api, c.length)]); setAnim(e, 'appear'); }
      if (t === 12) setAnim(e, 'idle');
      if (t >= 12 + 32) { if (--m.left > 0) return go(e, 'wander', 'vanish'); return go(e, ICE_DEC[rnd(api, 16)], 'idle'); }
      return;
    }
    case 'cubes': {
      const t = e.stateT; m.n ??= 0;
      if (t === 0) { const row = m.n; if (!(e.y === row) && (free(api, e.x, row) || api.at(e.x, row) === e)) { setAnim(e, 'vanish'); m.warp = [e.x, row]; } else m.warp = null; }
      const o = m.warp ? 12 : 0;
      if (m.warp && t === 6) { warpTo(...m.warp); setAnim(e, 'appear'); }
      if (t === o) setAnim(e, 'ready');
      if (t === o + 7) setAnim(e, 'hold');
      if (t === o + 21) { snd(api, 0x9D); m.ice = iceCube(e.x - 1, e.y); }
      if (t === o + 21 + 56) { setAnim(e, 'kick'); if (m.ice && m.ice.hp > 0) slide(m.ice); }
      if (t >= o + 21 + 56 + 4) { if (++m.n < 3) return go(e, 'cubes', null); m.n = 0; return go(e, 'throw', 'throw'); }
      return;
    }
    case 'throw': {
      const t = e.stateT;
      if (t === 13) { snd(api, 0x77); iceBall(p.x, p.y); }
      if (t === 39) setAnim(e, 'idle');
      if (t >= 39 + 180) go(e, 'idle', null);
      return;
    }
    case 'kick': {
      const t = e.stateT;
      if (t === 0) { const c = own(api, e, (x, y) => y === p.y); if (c.length && e.y !== p.y) { setAnim(e, 'vanish'); m.warp = c.sort((a, b) => Math.abs(a[0] - e.x) - Math.abs(b[0] - e.x))[0]; } else m.warp = null; }
      const o = m.warp ? 12 : 0;
      if (m.warp && t === 6) { warpTo(...m.warp); setAnim(e, 'appear'); }
      if (t === o) { const there = api.at(e.x - 1, e.y); m.ice = there && there.iceCube ? there : null; if (!m.ice) { setAnim(e, 'ready'); } }
      if (!m.ice && t === o + 7) setAnim(e, 'hold');
      if (!m.ice && t === o + 21) { snd(api, 0x9D); m.ice = iceCube(e.x - 1, e.y); }
      const k = m.ice && t >= o + 21 ? o + 21 : o;
      if (t === k + 1) setAnim(e, 'push');
      if (t === k + 26) { snd(api, 0x99); if (m.ice && m.ice.hp > 0) slide(m.ice); }
      if (t >= k + 30) { setAnim(e, 'idle'); go(e, 'idle', null); }
      return;
    }
  }
  function iceCube(x, y) {
    if (x < 0 || !free(api, x, y)) return null;
    return body(api, e, { sprite: 'bn1icecube', anim: 'cube', hp: 100, iceCube: true, x, y, drawX: x, drawY: y, stepFn(h) {
      if (!h.sliding) return true;
      h.k = (h.k || 0) + 1; h.drawX = h.x - (h.k % 10) / 10;
      if (h.k % 10) return true;
      const nx = h.x - 1;
      if (p.x === nx && p.y === h.y) { api.hitPlayerCells([[nx, h.y]], 60); return false; }
      if (nx < 0 || !standable(s, nx, h.y) || (api.at(nx, h.y) && api.at(nx, h.y) !== h)) return false;
      h.x = nx; h.drawX = nx; return true; } });
  }
  function slide(c) { c.sliding = true; c.k = 0; }
  function iceBall(tx, ty) {
    // t3 1 type 3 (0x806F5F0): from 16 px up, 0x2E666 px a frame toward the panel (0x8000C9C angle), falling 0x2800 a frame²;
    // frames = the distance ÷ that speed, rounded (0x8000DD4; a panel is 40 × 24 px, 0x80097E6)
    const x0 = e.x, y0 = e.y, G = 0x2800 / 65536, T = Math.max(1, Math.round(Math.hypot(40 * (tx - x0), 24 * (ty - y0)) / (0x2E666 / 65536))), vz = -16 / T + G * T / 2;
    obj(api, e, { step(h) {
      const f = h.t / T;
      if (h.t >= T) {
        for (const [dx, dy] of [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]]) { const x = tx + dx, y = ty + dy; if (x >= 0 && x <= 5 && y >= 0 && y <= 2) burst(x, y); }
        if ([[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dy]) => p.x === tx + dx && p.y === ty + dy)) api.hitPlayerCells([[p.x, p.y]], 30);
        return false;
      }
      h.draw = { key: 'bn1iceball', seq: 'ball', t: 0, x: x0 + (tx - x0) * f, y: y0 + (ty - y0) * f, z: Math.max(0, 16 + vz * h.t - G * h.t * h.t / 2) }; return true; } });
  }
  function burst(x, y) { obj(api, e, { step(h) { h.draw = { key: 'bn1iceball', seq: 'burst', t: h.t, x, y, z: 0 }; return h.t < 30; } }); }
}

// ======================= SkullMan =======================
// t1 0x22 (0x8062CC4), sprite 0x46. Version bytes 0x8062CB8 (equal for V1–V3): skull fire 80, arms 80, skull drop 100, 50.
// States (0x8062DDC): 8 idle 0x8062E2A (5 frames, then 0x80632C4: 5 rounds of Move, then Arms — or Drop while an arm is out),
// 0xC flinch, 0x10 Move 0x8062F0C: to a panel of his in MegaMan's row (any of his when already there; flags 0xC20), animation 1
// out / 2 in (0x80631C4); then 0x14 Skull fire 0x8062FD2: animation 3; at its fire frame a blue flame (t3 0x2E, sprite 0xA0) on
// the panel ahead (sound 0xB6) that sits 9 + 15 frames and passes itself one panel on (0x807499C), 80 a hit.
// 0x18 Arms 0x8063040: animation 4, animation 5 (he throws both arms), animation 6: two arms (t3 0x2F, sprite 0xA1) on the top and
// bottom rows (0x80013A8; sound 0xB7) that wait 120 / 100 / 80 frames (0x8074A38 by version) and crawl a panel in 20 (2 px / 1.2 px a frame) along the longer axis to MegaMan, x on a tie, the other axis when blocked (0x8074C64),
// 80 on contact; an arm breaks with sound 0x76. 0x1C Drop 0x806313A: animation 7, animation 8: a stone block (t3 0x30, sprite 0xA2,
// sound 0x81) leaves upward, comes over MegaMan's panel, waits 0x60 frames, drops: shake 30, sound 0x7E, 100 there; 60 frames;
// he waits for it, animation 9, idle.
function skullman(e, api) {
  const s = api.s, p = s.player, m = e.mem, v = Math.min(e.variant, 2);
  m.left ??= 5; m.arms ??= [];
  m.arms = m.arms.filter(a => a.hp > 0);
  switch (e.state) {
    case 'idle': case 'idle0': {
      if (e.stateT < 5) return;
      if (m.left-- > 0) return go(e, 'move', 'vanish');
      m.left = 5; return m.arms.length ? go(e, 'drop', 'call') : go(e, 'arms', 'armReady');
    }
    case 'move': {
      const t = e.stateT;
      if (t === 3) { let c = own(api, e, (x, y) => y === p.y && !(x === e.x && y === e.y)); if (e.y === p.y || !c.length) c = own(api, e, (x, y) => !(x === e.x && y === e.y)); if (c.length) { [e.x, e.y] = c[rnd(api, c.length)]; e.drawX = e.x; e.drawY = e.y; } setAnim(e, 'appear'); }
      if (t >= 10) go(e, 'fire', 'fire');
      return;
    }
    case 'fire': {
      const t = e.stateT;
      if (t === 40) { snd(api, 0xB6); flame(e.x - 1, e.y); }
      if (t >= 106) { setAnim(e, 'idle'); go(e, 'idle', null); }
      return;
    }
    case 'arms': {
      const t = e.stateT;
      if (t === 12) setAnim(e, 'throwArms');
      if (t === 52) { setAnim(e, 'thrown'); snd(api, 0xB7); for (const y of [0, 2]) { const x = [2, 1, 0].find(x => free(api, x, y)); if (x != null) m.arms.push(arm(x, y)); } }
      if (t >= 56) { setAnim(e, 'idle'); go(e, 'idle', null); }
      return;
    }
    case 'drop': {
      const t = e.stateT;
      if (t === 5) { setAnim(e, 'dropCall'); snd(api, 0x81); m.block = block(p.x, p.y); }
      if (t > 5 && m.block && m.block.done) { m.block = null; setAnim(e, 'dropEnd'); m.endT = t; }
      if (m.endT != null && t >= m.endT + 5) { m.endT = null; setAnim(e, 'idle'); go(e, 'idle', null); }
      return;
    }
  }
  function flame(x, y) {
    let hit = false;
    obj(api, e, { step(h) {
      if (x < 0 || !standable(s, x, y)) return false;
      const k = h.t % 24;
      if (h.t && k === 0) { x--; if (x < 0 || !standable(s, x, y)) return false; }
      h.draw = { key: 'bn1skullfire', seq: k < 9 ? 'appear' : 'burn', t: k < 9 ? k : k - 9, x, y, z: 16 };
      if (!hit && p.x === x && p.y === y) { hit = true; api.hitPlayerCells([[x, y]], 80); }
      return true; } });
  }
  function arm(x, y) {
    let k = 0, wait = [120, 100, 80][v], from = null, to = null;
    return body(api, e, { sprite: 'bn1skullarm', anim: 'crawl', hp: 50, x, y, drawX: x, drawY: y, stepFn(h) {
      if (h.hp <= 0) return false;
      k++;
      if (!to && k >= wait) { const ax = p.x - h.x, ay = p.y - h.y, ok = n => n[0] >= 0 && n[0] <= 5 && standable(s, ...n) && (!api.at(...n) || (n[0] === p.x && n[1] === p.y));
        // 0x8074C64: the longer axis first (x on a tie), the other when that panel is blocked (0x8074C9A ↔ 0x8074CDC)
        const nx = ax ? [h.x + Math.sign(ax), h.y] : null, ny = ay ? [h.x, h.y + Math.sign(ay)] : null, order = ax * ax >= ay * ay ? [nx, ny] : [ny, nx];
        const n = order.find(c => c && ok(c)); if (n) { from = [h.x, h.y]; to = n; [h.x, h.y] = n; } k = 0; }
      if (to) { const f = Math.min(1, k / 20); h.drawX = from[0] + (to[0] - from[0]) * f; h.drawY = from[1] + (to[1] - from[1]) * f; if (k >= 20) { from = to = null; k = 0; } }
      if ((!to || k >= 10) && p.x === h.x && p.y === h.y) { api.hitPlayerCells([[p.x, p.y]], 80); snd(api, 0x76); return false; }
      return true; } });
  }
  function block(tx, ty) {
    const o = { done: false };
    let z = 50, k = 0, phase = 'up';
    obj(api, e, { step(h) {
      k++;
      if (phase === 'up') { z += 10; // t3 0x30 (0x8074D64): [r5+0x4C] = 10 px a frame, up from 50 to 256, down the same (0x8074EC0)
        h.draw = { key: 'bn1skullblock', seq: 'block', t: 0, x: e.x, y: e.y, z }; if (z >= 256) { phase = 'wait'; k = 0; } return true; }
      if (phase === 'wait') { h.lit = (k >> 2) & 1 ? [[tx, ty]] : null; if (k >= 0x60) { phase = 'fall'; h.lit = null; } return true; }
      if (phase === 'fall') { z -= 10; if (z <= 0) { z = 0; phase = 'land'; k = 0; shake(api, 30); snd(api, 0x7E); if (p.x === tx && p.y === ty) api.hitPlayerCells([[tx, ty]], 100); } h.draw = { key: 'bn1skullblock', seq: 'block', t: 0, x: tx, y: ty, z }; return true; }
      h.draw = { key: 'bn1skullblock', seq: 'block', t: 0, x: tx, y: ty, z: 0 };
      if (k >= 60) { o.done = true; return false; }
      return true; } });
    return o;
  }
}

// ======================= ColorMan =======================
// t1 0x23 (0x80633C6), sprite 0x47 (he rides a ball). He keeps the damage he takes in two counters (0x80638A0): [r5+0x60] and
// [r5+0x61]. States (0x80634F4): 4 start (animation 1 for 48), 0xC flinch, 0x10 Bob 0x8063628: up or down a panel over 32
// frames (0xC000 a frame, turning at an edge or a blocked panel), then the decision 0x806395C: AreaGrab while [r5+0x62] (3 at
// the start) lasts and 100+ damage has piled up since the last; else the Ball once a quarter of his max HP has piled up; else
// Bob again. Ball 0x80636D6: animation 2, animation 3: a ball (t3 0x31 0x8074FD4, sprite 0xA4, 100 HP, 100 a hit) drops on
// MegaMan's panel from 96 px (sound 0xAC) and keeps bouncing a panel at a time toward him (0x80751EA: the longer axis, x on a tie; 2.5 px a frame up, 1/16 down each frame: 80 frames a hop)
// until broken; he waits for it, then animation 4. AreaGrab 0x806377A: battle event 2 (0x8006A24 → 0x809857C): after 30 frames
// three orbs (t3 0x17 0x80716D0, sprite 0x7E, sound 0x78) fall 8 px a frame on the front column of MegaMan's area; on landing
// (sound 0x79) a panel with MegaMan takes 10, the others become ColorMan's.
function colorman(e, api) {
  const s = api.s, p = s.player, m = e.mem;
  m.dir ??= 1; m.grabs ??= 3; m.d60 ??= 0; m.d61 ??= 0; m.hp0 ??= e.hp;
  if (e.hp < m.hp0) { const d = m.hp0 - e.hp; m.d60 = Math.min(255, m.d60 + d); m.d61 = Math.min(255, m.d61 + d); }
  m.hp0 = e.hp;
  if (s.interupt) m.grabs = 0; // [r5+0x62] (grabs left) = 0 once battle flag bit 29 is set: battle event 0x1C (0x8099FC5, sound 0xCF) on MegaMan's side — BN1's Interupt chip (family 0x34 sub 29, event table 0x80580C0)
  if ([0, 1, 2].every(y => s.panels[y][3].side === 'e')) m.d61 = 0; // 0x80639A2, every frame: while his front column (BN1 column 4) is all his, [r5+0x61] stays 0 — so AreaGrab answers a steal of it
  const decide = () => {
    if (m.grabs > 0 && m.d61 >= 100) { m.d61 = 0; m.grabs--; return go(e, 'grab', 'idle'); }
    if (m.d60 >= e.maxHp / 4) return go(e, 'ball', 'throw');
    return go(e, 'bob', 'roll');
  };
  switch (e.state) {
    case 'idle': case 'idle0': { setAnim(e, 'roll'); return go(e, 'start', null); }
    case 'start': { if (e.stateT >= 48) go(e, 'bob', null); return; }
    case 'bob': {
      const t = e.stateT;
      if (t === 0) {
        let ok = false;
        for (let k = 0; k < 2 && !ok; k++) { const ny = e.y + m.dir; if (ny >= 0 && ny <= 2 && (free(api, e.x, ny))) ok = true; else m.dir = -m.dir; }
        if (!ok) return decide();
        m.from = e.y; e.y += m.dir;
      }
      e.drawY = m.from + m.dir * Math.min(1, (t + 1) / 32);
      if (t >= 31) { e.drawY = e.y; decide(); }
      return;
    }
    case 'ball': {
      const t = e.stateT;
      if (t === 20) { setAnim(e, 'hold'); m.ball = ball(p.x, p.y); }
      if (t > 20 && !(m.ball && m.ball.hp > 0) && m.endT == null) { m.endT = t; setAnim(e, 'after'); m.d60 = 0; }
      if (m.endT != null && t >= m.endT + 6) { m.endT = null; m.ball = null; decide(); }
      return;
    }
    case 'grab': {
      const t = e.stateT;
      if (t === 30) { let col = -1; for (let x = 5; x >= 0; x--) if ([0, 1, 2].some(y => s.panels[y][x].side === 'p')) { col = x; break; } if (col >= 0) { snd(api, 0x78); for (const y of [0, 1, 2]) orb(col, y); } }
      if (t >= 30 + 32 + 60) decide();
      return;
    }
  }
  function ball(x0, y0) {
    let x = x0, y = y0, z = 96, vz = 0, fx = x0, fy = y0, from = null, k = 0;
    return body(api, e, { sprite: 'bn1colorball', anim: 'ball', hp: 100, x, y, drawX: x, drawY: y, z, airborne: true, stepFn(h) {
      if (h.hp <= 0) return false;
      vz -= 1 / 16; z += vz; k++;
      if (from) { const f = Math.min(1, k / 80); fx = from[0] + (h.x - from[0]) * f; fy = from[1] + (h.y - from[1]) * f; }
      if (z <= 0) {
        z = 0; snd(api, 0xAC); fx = h.x; fy = h.y;
        if (p.x === h.x && p.y === h.y) api.hitPlayerCells([[h.x, h.y]], 100);
        from = [h.x, h.y]; k = 0; vz = 2.5; const dx = p.x - h.x, dy = p.y - h.y; // 0x80751EA: one panel toward MegaMan, on the longer axis (x on a tie)
        if (dx * dx >= dy * dy) { if (dx) h.x += Math.sign(dx); } else h.y += Math.sign(dy);
      }
      h.z = z; h.airborne = z > 16; h.drawX = fx; h.drawY = fy;
      return true; } });
  }
  function orb(x, y) {
    let z = 256;
    obj(api, e, { step(h) {
      z -= 8;
      if (z <= 0) {
        snd(api, 0x79);
        if (p.x === x && p.y === y) api.hitPlayerCells([[x, y]], 10);
        else { const c = s.panels[y][x]; if (c.side === 'p' && !api.at(x, y)) { c.side = 'e'; c.stolenT = 600; s.effects.push({ kind: 'grabland', x, y, t: 0 }); } }
        return false;
      }
      h.draw = { key: 'bn1grab', seq: 'fall', t: h.t, x, y, z }; return true; } });
  }
}

// ======================= SharkMan =======================
// t1 0x29 (0x8065880), sprite 0x59 (a fin in the water), aqua. Version bytes 0x8065874: fin 120, spike 80, fin speed 5 / 7 / 9 px
// a frame. At the start two fake fins join him (0x80660CA: the same object with [r5+4] bit 7, at (4,1) and (6,3); a fake goes at
// the first hit, sound 0x70). Bob 0x8065B08: up or down a panel in 32 frames (0xC000 a frame, random first way), then 0x806606A:
// the real one leaps when he was hit since ([r5+6], set by 0x8065FBE); a fin in MegaMan's row cuts at him when no other fin is
// cutting (shared flag 0, 0x800164C); else Bob. Fin cutter 0x8065E68: animation 1, then 3 and sound 0x94, it races left until the
// panel ends (120 to MegaMan on the way), animation 7, back home, animation 9 (0x8065E14). Leap 0x8065C02: animation 4 for 53
// with a splash (effect 0x26): a spike (t3 0x10 type 3, sprite 0x7D, 80) rises at the edge of MegaMan's area in his row and runs
// at MegaMan a panel every 24 frames, turning a row a step toward his (0x8070E08 / 0x8070F44); he stays out 120 frames; animation 6 (the dive); then the three fins shuffle
// (0x8065D44): one to each of his columns 4–6, each on a random free row (0x8066100).
// App rules (owner, 28 Dec 2026): a fake breaks in one hit and stays gone, and a fin can be hit while it races, where it is drawn (BN1's own
// fakes can't be broken and a racing fin can't be hit: [r5+0x60], 0x8065FE6). BN1 never makes him flinch; the app does, so an attack cut
// short is put right here: the cutter turn belongs to a fin only while it is racing (`turnTaken`), a fin stopped on its way surfaces on
// its own panel again, and a leap stopped after its spike goes on with the dive and the shuffle.
// `racing` = [home x, home y] while a fin is on its way: MegaMan can step onto it, and panels don't act on it (engine.mjs, panels.mjs).
function sharkman(e, api) {
  const s = api.s, p = s.player, m = e.mem, v = Math.min(e.variant, 2), SPEED = [5, 7, 9][v];
  m.dir ??= rnd(api, 2) ? 1 : -1;
  if (m.hp0 == null) { m.hp0 = e.hp; m.fakes = [fake(3, 0), fake(5, 2)].slice(0, m.decoys ?? 2); if (m.decoys != null) for (const f of s.enemies) if (f.owner === e.id && f.sprite === 'bn1sharkman' && !m.fakes.includes(f)) f.hp = 0; }
  if (e.hp < m.hp0) m.hit = true;
  m.hp0 = e.hp;
  switch (e.state) {
    case 'idle': case 'idle0': // the start, and where a flinch leaves him
      if (e.racing) { home(e); return go(e, 'back', 'appear'); }
      if (m.up) { go(e, 'leap', 'dive'); e.stateT = 53 + 120 - 1; m.hit = false; return; }
      return go(e, 'bob', 'fin');
    case 'back': if (e.stateT >= 12) go(e, 'bob', 'fin'); return;
    case 'bob': return bob(e, () => {
      if (m.hit) { m.hit = false; return go(e, 'leap', 'rise'); }
      if (p.y === e.y && !turnTaken()) { s.bn1FinCut = e.id; return go(e, 'cut', 'emerge'); }
      go(e, 'bob', e.anim === 'fin' ? null : 'fin');
    });
    case 'cut': return cut(e, () => go(e, 'bob', 'fin'));
    case 'leap': {
      const t = e.stateT;
      if (t === 0) snd(api, 0x94);
      if (t === 53) { setAnim(e, 'leap'); spike(); m.up = true; }
      if (t >= 53 + 120) m.hit = false; // the dive clears the mark (0x8065CCA), hits on the way down and up again included
      if (t === 53 + 120) setAnim(e, 'dive');
      if (t === 53 + 126) { m.up = false; shuffle(); setAnim(e, 'appear'); }
      if (t >= 53 + 138) { setAnim(e, 'fin'); go(e, 'bob', null); }
      return;
    }
  }
  function bob(f, done) {
    const t = f.stateT;
    if (t === 0) {
      let ok = false;
      f.bobDir ??= m.dir;
      for (let k = 0; k < 2 && !ok; k++) { const ny = f.y + f.bobDir; if (ny >= 0 && ny <= 2 && clear(f.x, ny)) ok = true; else f.bobDir = -f.bobDir; }
      f.from = f.y; if (ok) f.y += f.bobDir;
    }
    f.drawY = f.from + (f.y - f.from) * Math.min(1, (t + 1) / 32);
    if (t >= 31) { f.drawY = f.y; done(); }
  }
  function cut(f, done) {
    const t = f.stateT;
    if (t === 0) { f.racing = [f.x, f.y]; f.fx = f.x; f.hitDone = false; f.endT = null; }
    if (t === 12) { setAnim(f, 'cutter'); snd(api, 0x94); }
    if (t > 12 && f.fx > -1 && !(f.immobile > 0)) {
      f.fx -= SPEED / 40; const c = Math.round(f.fx); f.drawX = Math.max(-0.5, f.fx); f.x = Math.max(0, c); // his body goes where he is drawn
      if (!f.hitDone && c === p.x && f.y === p.y) { f.hitDone = true; api.hitPlayerCells([[c, f.y]], 120); }
      if (c < 0 || !standable(s, c, f.y)) { f.fx = -1; f.endT = t; setAnim(f, 'splash'); }
    }
    if (f.endT != null && t === f.endT + 8) { home(f); setAnim(f, 'appear'); }
    if (f.endT != null && t >= f.endT + 20) { f.endT = null; if (s.bn1FinCut === f.id) s.bn1FinCut = null; done(); }
  }
  function turnTaken() { const f = s.bn1FinCut && s.enemies.find(q => q.id === s.bn1FinCut); return !!f && f.hp > 0 && f.state === 'cut' && !(f.flinchT > 0); }
  function clear(x, y) { return free(api, x, y) || (y >= 0 && y <= 2 && standable(s, x, y) && !(x >= 3 && api.side(x, y) === 'p') && !!api.at(x, y)?.racing); } // a fin passing by doesn't block
  function home(f) { // back to the panel it left; if that is MegaMan's by now, the nearest free one of his own
    let [x, y] = f.racing || [f.x, f.y]; f.racing = null;
    if (api.side(x, y) === 'p') { const c = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) if (api.side(i, j) === 'e' && clear(i, j)) c.push([i, j]); c.sort((a, b) => Math.abs(a[0] - x) + Math.abs(a[1] - y) - Math.abs(b[0] - x) - Math.abs(b[1] - y)); if (c.length) [x, y] = c[0]; }
    f.x = f.drawX = x; f.y = f.drawY = y;
  }
  function fake(x, y) {
    if (!free(api, x, y)) return null;
    const f = body(api, e, { sprite: 'bn1sharkman', anim: 'fin', hp: 1, element: 'aqua', x, y, drawX: x, drawY: y, stateT: -1, state: 'bob', onDeath() { if (e.hp > 0) snd(api, 0x70); }, stepFn(h) {
      if (!(e.hp > 0)) return false;
      if (h.state === 'bob') bob(h, () => { if (p.y === h.y && !turnTaken()) { s.bn1FinCut = h.id; h.state = 'cut'; h.stateT = -1; h.anim = 'emerge'; h.animT = 0; } else h.stateT = -1; });
      else if (h.state === 'cut') cut(h, () => { h.state = 'bob'; h.stateT = -1; h.anim = 'fin'; h.animT = 0; });
      return true; } });
    return f;
  }
  function spike() {
    let fx = -1; for (let x = 0; x <= 5; x++) if (api.side(x, e.y) === 'p') fx = x;
    if (fx < 0) return;
    let fy = e.y, turn = 0, hit = false; // 0x8070E08: a step, animation 0 (11 frames), a 12-frame wait (record 3, 0x8070D9C) — 24 frames
    obj(api, e, { step(h) { // a panel; the first cycle only rises. Each step adds the last turn to the row, then turns toward MegaMan's row (0x8070F44)
      if (h.t > 0 && h.t % 24 === 0) { fy += turn; turn = Math.sign(p.y - fy); fx -= 1; hit = false; }
      if (fx < 0) return false;
      if (!hit && fx === p.x && fy === p.y) { hit = true; api.hitPlayerCells([[fx, fy]], 80); }
      h.draw = { key: 'bn1sharkspike', seq: h.t % 24 < 11 ? 'rise' : 'spike', t: h.t % 24, x: fx, y: fy, z: 0 }; return true; } });
  }
  function shuffle() {
    m.fakes = m.fakes.filter(f => f && f.hp > 0);
    const fins = [e, ...m.fakes], cols = [3, 4, 5];
    for (const f of fins) { f.x = -9; }
    for (const f of fins) { const x = cols.splice(rnd(api, cols.length), 1)[0], rows = [0, 1, 2].filter(y => free(api, x, y)); f.racing = [x, rows.length ? rows[rnd(api, rows.length)] : 1]; home(f); // a column that is all MegaMan's (AreaGrab): the nearest panel still his
      f.state = 'bob'; f.stateT = -1; f.endT = null; if (f !== e && f.anim !== 'fin') setAnim(f, 'fin'); }
  }
}

// ======================= BombMan =======================
// t1 0x2E (0x8067228), sprite 0x5B. Wait 0x8067406: animation 0 for 300 / 240 / 180 frames (0x8067452 by version); with no bomb
// out he sets up to 3 bombs (t3 0x44 0x807787C, sprite 0xAB, 40 HP) on shuffled panels of his area off his back column
// (0x80678B8, flags 0x6000820); at the end, with none left, one under himself (0x8067918). Kick 0x806751A, bomb by bomb: warp onto
// its panel (animation 1 out, 2 in), animation 5 and at its 15th frame the kick (0x8077BE6, sound 0x8E): the bomb arcs (vz 2.5,
// 0x1800 down a frame in 16.16) to a random panel of MegaMan's area (0x8067848), sits 60 frames blinking, then explodes on that
// panel for 140 (t4 0x34, sprite 0xCC, sound 0x76) — as it does when broken; animation 7 for 25. Then a warp to a random panel
// of his (0x806788C) and Wait. Index 6 (battle event 0x15: a named attack, t3 0x35) is never chosen by this code.
function bombman(e, api) {
  const s = api.s, p = s.player, m = e.mem, v = Math.min(e.variant, 2);
  m.bombs = (m.bombs || []).filter(b => b.hp > 0 && !b.thrown);
  const warp = (x, y, then) => { m.dest = [x, y]; m.then = then; go(e, 'warp', 'vanish'); };
  switch (e.state) {
    case 'idle': case 'idle0': return go(e, 'wait', 'idle');
    case 'wait': {
      const t = e.stateT;
      if (t === 0 && !m.bombs.length) { const c = []; for (let x = 0; x <= 4; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'e' && free(api, x, y)) c.push([x, y]); for (const [x, y] of pickN(api, c, 3)) m.bombs.push(bomb(x, y)); }
      if (t >= [300, 240, 180][v]) { if (!m.bombs.length) m.bombs.push(bomb(e.x, e.y)); m.queue = m.bombs.slice(); return next(); }
      return;
    }
    case 'warp': {
      const t = e.stateT;
      if (t === 3) { [e.x, e.y] = m.dest; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'appear'); }
      if (t >= 7) { const f = m.then; m.then = null; f(); }
      return;
    }
    case 'kick': {
      const t = e.stateT;
      if (t === 0) setAnim(e, 'kick');
      if (t === 15) { const b = m.cur; if (b && b.hp > 0) { const c = theirs(api, (x, y) => !api.at(x, y) || (x === p.x && y === p.y)); if (c.length) { snd(api, 0x8E); throwBomb(b, ...c[rnd(api, c.length)]); } } }
      if (t === 20) setAnim(e, 'kicked');
      if (t >= 45) return next();
      return;
    }
  }
  function next() {
    m.queue = (m.queue || []).filter(b => b.hp > 0 && !b.thrown);
    const b = m.queue.shift();
    if (b) { m.cur = b; return warp(b.x, b.y, () => go(e, 'kick', null)); }
    const c = own(api, e, (x, y) => !(x === e.x && y === e.y));
    if (c.length) return warp(...c[rnd(api, c.length)], () => { setAnim(e, 'idle'); go(e, 'wait', null); });
    setAnim(e, 'idle'); go(e, 'wait', null);
  }
  function bomb(x, y) {
    return body(api, e, { sprite: 'bn1bomb', anim: 'appear', hp: 40, x, y, drawX: x, drawY: y, z: 0, stepFn(h) {
      h.k = (h.k || 0) + 1;
      if (h.k === 11 && !h.thrown) { h.anim = 'sit'; h.animT = 0; }
      if (h.hp <= 0) { boom(h.x, h.y); return false; }
      if (h.thrown) {
        if (h.flying) { h.vz -= 0x1800 / 65536; h.z += h.vz; const f = Math.min(1, (h.k - h.t0) / h.T); h.drawX = h.from[0] + (h.x - h.from[0]) * f; h.drawY = h.from[1] + (h.y - h.from[1]) * f; if (h.z <= 0) { h.z = 0; h.flying = false; h.airborne = false; h.drawX = h.x; h.drawY = h.y; h.landT = h.k; h.anim = 'blink'; h.animT = 0; if (!standable(s, h.x, h.y)) return false; } return true; }
        if (h.k >= h.landT + 60) { boom(h.x, h.y); return false; }
      }
      return true; } });
  }
  function throwBomb(b, x, y) { b.thrown = true; b.flying = true; b.airborne = true; b.from = [b.x, b.y]; b.vz = 2.5; b.t0 = b.k; b.T = Math.round(2 * 2.5 / (0x1800 / 65536)); [b.x, b.y] = [x, y]; }
  function boom(x, y) {
    snd(api, 0x76); let hit = false;
    obj(api, e, { step(h) { if (!hit && p.x === x && p.y === y) { hit = true; api.hitPlayerCells([[x, y]], 140); } h.draw = { key: 'bn1explosion', seq: 'boom', t: h.t, x, y, z: 0 }; return h.t < 12; } });
  }
}

// ======================= MagicMan =======================
// t1 0x3F (0x806A82C), sprite 0x51. Two summon slots ([r5+0x70], [r5+0x78]: a virus or 0xFF, a timer; 0x806ACFA): an empty slot
// whose virus is gone counts down (60 at the start, 420 after a summon) and then draws a virus from its version's list of 16
// (0x806AD44). Wait 0x806A992: 100 frames, then Summon if a slot holds a virus, else Fire. Summon 0x806AA04: animation 1, hidden
// for 60, animation 2: the viruses appear at (4,1) and (5,3) (0x806AC7C → enemy table, effect 0x11). Fire 0x806AB28: animation 3,
// a spark (0x8080B7A, sound 0x8F), 30 frames, a blue flame (t3 0x2E, SkullMan's, sprite 0xA0) on the panel ahead, 160 a hit,
// sound 0xB6; 10 frames; animation 5.
// The lists hold BN1 enemies 2 (Mettaur, V2), 12, 30 (Swordy, aqua V3), 45, 69, 73, 79. Mettaur and Swordy have a newer-game family
// in the app (owner rule: newest game first) — BN6's Mettaur2 and Swordy3. The other five are BN1 viruses no app family covers;
// owner (13 Dec 2026): five of the weaker BN4–6 viruses in their place, picked by the app to match each slot's element / role:
// 12 → BN6 Quaker, 45 (aqua) → BN6 Piranha, 69 (a cannon box) → BN5 CanGard, 73 (elec) → BN4 Billy, 79 → BN4 Moloko (first versions).
const MAGIC_LIST = [[2, 2, 2, 12, 12, 30, 30, 30, 45, 45, 45, 69, 69, 73, 79, 79], [2, 2, 12, 12, 12, 30, 30, 30, 30, 45, 69, 69, 73, 73, 79, 79], [2, 2, 2, 12, 12, 12, 12, 30, 30, 30, 30, 45, 69, 73, 73, 79]];
const MAGIC_VIRUS = { 2: ['Mettaur', 1], 30: ['Swordy', 2], 12: ['Quaker', 0], 45: ['Piranha', 0], 69: ['CanGard', 0], 73: ['Billy', 0], 79: ['Moloko', 0] };
function magicman(e, api) {
  const s = api.s, p = s.player, m = e.mem, v = Math.min(e.variant, 2);
  m.slots ??= [{ id: null, t: 60, o: null, at: [3, 0] }, { id: null, t: 60, o: null, at: [4, 2] }];
  for (const sl of m.slots) {
    if (sl.id != null) continue;
    if (sl.o && sl.o.hp > 0 && s.enemies.includes(sl.o)) continue;
    if (sl.o) { sl.o = null; sl.t = 420; }
    if (--sl.t < 0) sl.id = MAGIC_LIST[v][rnd(api, 16)];
  }
  switch (e.state) {
    case 'idle': case 'idle0': return go(e, 'wait', 'idle');
    case 'wait': {
      if (e.stateT < 100) return;
      return m.slots.some(sl => sl.id != null) ? go(e, 'summon', 'vanish') : go(e, 'fire', 'cast');
    }
    case 'summon': {
      const t = e.stateT;
      if (t === 6) e.hidden = true;
      if (t === 66) { e.hidden = false; setAnim(e, 'appear'); for (const sl of m.slots) if (sl.id != null) { const [x, y] = sl.at; if (free(api, x, y)) { const [f, vv] = MAGIC_VIRUS[sl.id]; const o = createVirus(f, vv, x, y, 0); o.drawX = x; o.drawY = y; sl.o = api.addEnemy(o); } sl.id = null; sl.t = 420; } }
      if (t >= 72) { setAnim(e, 'idle'); go(e, 'wait', null); }
      return;
    }
    case 'fire': {
      const t = e.stateT;
      if (t === 6) { setAnim(e, 'hold'); snd(api, 0x8F); }
      if (t === 36) { snd(api, 0xB6); flame(e.x - 1, e.y); }
      if (t === 46) setAnim(e, 'after');
      if (t >= 51) { setAnim(e, 'idle'); go(e, 'wait', null); }
      return;
    }
  }
  function flame(x, y) {
    let hit = false;
    obj(api, e, { step(h) {
      if (x < 0 || !standable(s, x, y)) return false;
      const k = h.t % 24;
      if (h.t && k === 0) { x--; if (x < 0 || !standable(s, x, y)) return false; }
      h.draw = { key: 'bn1skullfire', seq: k < 9 ? 'appear' : 'burn', t: k < 9 ? k : k - 9, x, y, z: 8 };
      if (!hit && p.x === x && p.y === y) { hit = true; api.hitPlayerCells([[x, y]], 160); }
      return true; } });
  }
}

// ======================= LifeVirus =======================
// t1 0x39 (0x80694F0), sprite 0x68, 1000 HP — BN1's last boss. He never moves. Charge 0x80696D6: [r5+0xC] = 1 (the aura, t4 0x37
// type 0, sprite 0xC8: the number 100 over him), a glow (t4 0x37 type 1, sprite 0x72, animation 3 / 4 / 5 from 0 / 180 / 360
// frames), sound 0xD3, then 0xD4 every 10 frames for 420; then he is charged ([r5+0xE]). A frame's hits of 100 or more drop the
// aura (0x8069AE0 → 0x8066E3C mode 0). 0x8066E3C zeroes the frame's damage (the five element sums 0x8002CEC collected) on both
// paths — below 100 the hit is simply absorbed, at 100+ it breaks the aura and is absorbed too — so 0x8002E9C then applies
// nothing. The engine's e.auraMin does the same. Charged, the decision 0x8069B1C (phase by HP 0x8069BA6: 750+, 500+, below):
// MegaMan in his row → Beam (in the last phase 1 in 4 Meteor); else Blast (in the last phase Meteor when MegaMan is on his back
// column, else 1 in 4). Each attack: aura off, animation 2 for 10, the attack, 90 frames, animation 4, animation 0 for 60, Charge.
// Beam 0x8069770: t4 0x14 type 1 — 200 along his row ahead of him for 50 frames, sound 0x97. Blast 0x806981E: t3 0x45 (sprite 0xC6)
// on the panel ahead; at its 44th frame, sound 0xD6, 200 on MegaMan's columns 2–3 (0x8077CC2) for 3 frames. Meteor 0x80698BE:
// t4 0x3A (sprite 0xCD, sound 0xE1) dives 4 px a frame from 208 px up and ahead onto (3,2), then 200 on every panel of column 3.
function lifevirus(e, api) {
  const s = api.s, p = s.player, m = e.mem;
  e.auraFull = 100; if (auraReplaced(e)) { e.auraMin = 0; m.replaced = true; } else if (m.replaced) { m.replaced = false; if (e.auraMin > 0) { snd(api, 0xD3); aura(); } } // engine 1.19: a story shield in the aura's place; the aura is back as it breaks
  m.charged ??= false;
  const phase = e.hp >= 750 ? 0 : e.hp >= 500 ? 1 : 2;
  switch (e.state) {
    case 'idle': case 'idle0': return go(e, 'charge', 'idle');
    case 'charge': {
      const t = e.stateT;
      if (t === 0) { if (!auraReplaced(e)) e.auraMin = 100; snd(api, 0xD3); glow(); }
      if (t > 0 && t % 10 === 0) snd(api, 0xD4);
      if (t >= 420) {
        m.charged = true; const r = rnd(api, 4);
        let a;
        if (p.y === e.y) a = phase < 2 ? 'beam' : r === 2 ? 'meteor' : 'beam';
        else a = phase < 2 ? 'blast' : p.x < 1 ? 'meteor' : r === 2 ? 'meteor' : 'blast';
        e.auraMin = 0; return go(e, a, 'attack');
      }
      return;
    }
    case 'beam': case 'blast': case 'meteor': {
      const t = e.stateT;
      if (t === 10) ({ beam, blast, meteor })[e.state]();
      if (t === 100) setAnim(e, 'attackEnd');
      if (t === 111) setAnim(e, 'idle');
      if (t >= 171) { m.charged = false; go(e, 'charge', null); }
      return;
    }
  }
  function glow() {
    obj(api, e, { step(h) {
      if (e.state !== 'charge' || !(e.hp > 0)) return false;
      const k = e.stateT, seq = k < 180 ? 'glow1' : k < 360 ? 'glow2' : 'glow3';
      h.draw = { key: 'bn1lifeglow', seq, t: h.t, x: e.x, y: e.y, z: 0 };
      return true; } });
    if (e.auraMin > 0) aura();
  }
  function aura() {
    const n = m.auraN = (m.auraN || 0) + 1; // one at a time
    obj(api, e, { step(h) { if (!(e.hp > 0) || !(e.auraMin > 0) || m.auraN !== n) return false; h.draw = { key: 'bn1lifeaura', seq: 'aura', t: h.t, x: e.x, y: e.y, z: 0 }; return true; } });
  }
  function beam() {
    const y = e.y, x0 = e.x; let hit = false;
    obj(api, e, { step(h) {
      if (h.t === 15) snd(api, 0x97);
      h.draw = { key: 'bn1stonecube', seq: 'beam', t: h.t, x: x0 - 1, y, z: 0 };
      if (!hit && p.y === y && p.x < x0) { hit = true; api.hitPlayerCells([[p.x, y]], 200); }
      return h.t < 50; } });
  }
  function blast() {
    const x0 = e.x - 1, y0 = e.y; let hit = false;
    obj(api, e, { step(h) {
      if (h.t === 44) snd(api, 0xD6);
      if (h.t >= 44 && h.t < 47) { const cells = [1, 2].flatMap(x => [0, 1, 2].map(y => [x, y])); h.lit = cells; if (!hit && cells.some(([x, y]) => x === p.x && y === p.y)) { hit = true; api.hitPlayerCells([[p.x, p.y]], 200); } } else h.lit = null;
      h.draw = { key: 'bn1lifeblast', seq: 'blast', t: h.t, x: x0, y: y0, z: 0 };
      return h.t < 66; } });
  }
  function meteor() {
    snd(api, 0xE1);
    obj(api, e, { step(h) {
      const z = 208 - 4 * h.t;
      if (z <= 0) { for (const y of [0, 1, 2]) if (p.x === 2 && p.y === y) api.hitPlayerCells([[2, y]], 200); shake(api, 20); return false; }
      h.draw = { key: 'bn1lifemeteor', seq: 'fall', t: 0, x: 2 + z / 40, y: 1, z }; return true; } });
  }
}

export const BN1_BEHAVIOUR = { StoneMan: stoneman, IceMan: iceman, SkullMan: skullman, ColorMan: colorman, SharkMan: sharkman, BombMan: bombman, MagicMan: magicman, LifeVirus: lifevirus };
