// BN5 virus families (data/bn5-viruses.mjs; AI read from the Team ProtoMan ROM: virus object t1 0 → actor type 0 0x8104444,
// attack lists 0x81044EC by AI index, sprites 4/AI from enemy_getStruct1 0x8104578, palette = version × its byte 2).
// Values and their sources are in data/rules.mjs AI (BN5 families). Shared families (Mettaur, Trumpy, WindBox, Catack,
// Champy) stay BN6's.
import BN5V from '../../data/bn5-viruses.mjs';
import { AI } from '../../data/rules.mjs';
import { standable } from './panels.mjs';

export const BN5_VIRUS_FAMILIES = ['Powie', 'Bugtank', 'Handi', 'Dominerd', 'MetFire', 'Shakey', 'NinJoy'];
export const BN5_VIRUS_SPRITE = Object.fromEntries(Object.keys(BN5V.families).map(f => [f, 'bn5' + f.toLowerCase()]));
const PAL_STEP = { Powie: 3, Bugtank: 1, Handi: 1, Dominerd: 1, MetFire: 2, Shakey: 3, NinJoy: 1, Lark: 1, BomBoy: 1, Zomon: 1, CanGard: 1, Drixol: 1, Batty: 1, Skarab: 1, Draggin: 3, Whirly: 1, Marina: 1, Flashy: 2, Eleogre: 1, Cactikil: 1, WuNote: 1, Appley: 1, BigBrute: 1, TinHawk: 1, Bladia: 1 }; // enemy_getStruct1 byte 2
export const bn5Palette = (family, v) => v * (PAL_STEP[family] ?? 1);

const setAnim = (e, anim) => { e.anim = anim; e.animT = 0; };
const go = (e, state, anim) => { e.state = state; e.stateT = 0; if (anim) setAnim(e, anim); };
const dazed = e => e.blind > 0 || e.confused > 0;
const pv = (param, v) => Array.isArray(param.value) ? param.value[v] : param.value;
// a short ROM effect (t4 0x0 types 0x14 / 0x15: sprite 0x14/0x0D animation 2 / 3, 4 frames)
const fx = (api, e, seq, x, y, z = 16, n = 4) => (api.s.spawning || api.s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.draw = { key: 'bn5fx13', seq, x, y, z }; return h.t < n; } });
const freeOwn = (api, e, test = () => true) => { const out = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'e' && standable(api.s, x, y) && !api.at(x, y) && test(x, y)) out.push([x, y]); return out; };
const pick = (api, l) => l.length ? l[Math.floor(api.rng() * l.length)] : null;
const OFF = { 0: [], 5: [[0, -1], [0, 1]], 30: [[1, 0], [-1, 0]], 10: [[0, -1], [0, 1], [1, 0], [-1, 0]] }; // hit regions (data/rules.mjs REGIONS)

export const BN5_VIRUS_BEHAVIOUR = {
  // NinJoy (AI 9, attack list 0x8107B2C): waits; when MegaMan attacks from its row (his flag 0x400000), or every 210 frames, it
  // vanishes in smoke, appears diagonally in front of him and slashes, then smokes off to a new panel of its area.
  NinJoy(e, api) {
    const P = AI.NinJoy, s = api.s, p = s.player, v = e.variant, N = P.strike.value;
    if (e.c === undefined) e.c = 0;
    const sfx = (seq, key, x, y, n) => (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.draw = { key, seq, x, y, z: 16 }; return h.t < n; } });
    switch (e.state) {
      case 'idle': { e.c++; const attacking = p.state && p.state !== 'idle' && p.state !== 'move';
        if (e.c >= 210 || (p.y === e.y && attacking)) { e.c = 0; go(e, 'strike', null); } return; }
      case 'strike': { const t = e.stateT - 1, hold = pv(P.hold, v), after = pv(P.after, v);
        if (t === 0) { e.home = [e.x, e.y]; e.hidden = true; sfx('puff', 'bn5smoke', e.x, e.y, 12); e.dest = target(); }
        if (t === 7) { if (e.dest) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; } fx(api, e, 'warp', e.x, e.y); }
        if (t === 10) { e.hidden = false; if (!e.dest) { go(e, 'idle', 'idle'); return; } setAnim(e, 'ready'); }
        const A = 10 + hold;
        if (t === A - 15) e.counterT = 15;
        if (t === A) { setAnim(e, 'slash'); sfx('slash', 'bn5ninslash', e.x, e.y, 12); }
        if (t === A + 8) { setAnim(e, 'after'); const hx = e.x - N.offset[0], hy = e.y + N.offset[1]; if (hx >= 0 && hy >= 0 && hy <= 2) api.hitPlayerAt(hx, hy, pv(P.damage, v)); }
        const B = A + 8 + after + 30;
        if (t === A + 8 + after) { e.hidden = true; sfx('puff', 'bn5smoke', e.x, e.y, 12); }
        if (t === B - 3) { const d = pick(api, freeOwn(api, e)) || e.home; e.newHome = d; fx(api, e, 'warp', d[0], d[1]); }
        if (t >= B) { [e.x, e.y] = e.newHome; e.drawX = e.x; e.drawY = e.y; e.hidden = false; setAnim(e, 'idle'); go(e, 'idle', null); }
        return; }
    }
    function target() { // 0x8107BE2: the panel in front of MegaMan, a row up or down from his middle row (else the middle row)
      const x = p.x + 1; let y = p.y === 1 ? (api.rng() < 0.5 ? 0 : 2) : (x === 1 || x === 4 ? p.y : 1);
      for (let cx = x; cx <= 5; cx++) for (const cy of [y, 2 - y]) if (standable(s, cx, cy) && (!api.at(cx, cy) || api.at(cx, cy) === e)) return [cx, cy];
      return null;
    }
  },
  // Shakey (AI 7, attack list 0x8107124): every 20 frames it charges across the field in a sine wave over the rows (from the middle
  // row; from a top or bottom row straight until it leaves its panel), body-hitting what it passes; an object in its way it circles
  // three times; off the field it is gone 60 frames and comes back home.
  Shakey(e, api) {
    const P = AI.Shakey, s = api.s, p = s.player, v = e.variant, C = P.charge.value;
    if (e.c === undefined) { e.c = 0; e.think = 20; }
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return start();
      case 'charge': {
        if (e.orbit) { const O = e.orbit; O.a += O.da; if (--O.n <= 0) return gone();
          e.px = O.cx + 40 * Math.cos(O.a * 2 * Math.PI); e.py = O.cy + 24 * Math.sin(O.a * 2 * Math.PI); }
        else { e.phase += e.dphase; e.px -= pv(P.speed, v);
          if (e.straight) { if (Math.floor(e.px / 40) !== e.x0) e.straight = false; } else e.py = 36 + 24 * Math.sin(e.phase * 2 * Math.PI);
          const cx = Math.floor(e.px / 40), cy = Math.floor(e.py / 24); const o = cx >= 0 && cx <= 5 && cy >= 0 && cy <= 2 ? api.at(cx, cy) : null;
          if (o && o !== e && o.kind === 'coil') { e.orbit = { cx: cx * 40 + 20, cy: cy * 24 + 12, a: 0.5, da: 1 / pv(P.circle, v), n: 3 * pv(P.circle, v) }; } }
        const cx = Math.floor(e.px / 40), cy = Math.floor(e.py / 24);
        if (cx < 0 || cx > 5 || cy < 0 || cy > 2) return gone();
        e.x = cx; e.y = cy; e.drawX = e.px / 40 - 0.5; e.drawY = e.py / 24 - 0.5;
        if (p.x === cx && p.y === cy && e.lastHit !== cx * 8 + cy) { e.lastHit = cx * 8 + cy; api.hitPlayerAt(cx, cy, e.damage, { element: 'elec' }); }
        return; }
      case 'away': if (e.stateT === 60) { [e.x, e.y] = e.home; e.drawX = e.x; e.drawY = e.y; e.hidden = false; fx(api, e, 'warp', e.x, e.y); go(e, 'idle', null); e.think = 20; } return;
    }
    function start() { // attack 8 0x8106DD8: collision 0x39, sound 0xC5, counter window 20; 10 frames, then the run
      e.home = [e.x, e.y]; e.px = e.x * 40 + 20; e.py = e.y * 24 + 12; e.x0 = e.x; e.orbit = null; e.lastHit = null;
      e.dphase = pv(P.speed, v) / 80; e.straight = e.y !== 1; e.phase = e.y === 1 ? (api.rng() < 0.5 ? 0 : 0.5) : (e.y === 0 ? 0.5 : 0);
      e.counterT = 20; e.wait10 = true; go(e, 'charge', null);
    }
    function gone() { fx(api, e, 'boom', e.x, e.y); e.hidden = true; e.orbit = null; go(e, 'away', null); }
  },
  // MetFire (AI 6, attack list 0x8106A04): warps about its area four times, then rains 7–12 meteors on and around MegaMan.
  MetFire(e, api) {
    const P = AI.MetFire, s = api.s, p = s.player, v = e.variant;
    if (e.c === undefined) { e.c = 0; e.think = 1; }
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'move': { const t = e.stateT - 1; // generic 0x8104CC0: effect 0x15 at the target 3 frames before, effect 0x14 as it goes
        if (t === 0) fx(api, e, 'warp', e.dest[0], e.dest[1]);
        if (t === 3) { fx(api, e, 'boom', e.x, e.y); [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; }
        if (t >= 6) { go(e, 'idle', null); e.think = pv(P.wait, v); } return; }
      case 'rain': { const R = P.rain.value, t = e.stateT - 1;
        if (t === 0) { e.counterT = 20; e.shots = pv(P.shots, v); }
        const k = t - 1; if (k >= 0 && k % R.every === 0 && e.shots > 0) { e.shots--; setAnim(e, 'shoot'); meteor(); if (!e.shots) e.endAt = t + R.every; }
        if (k >= 0 && k % R.every === 9) setAnim(e, 'firing');
        if (e.endAt !== undefined && t === e.endAt) setAnim(e, 'end');
        if (e.endAt !== undefined && t >= e.endAt + 9) { e.endAt = undefined; setAnim(e, 'idle'); go(e, 'idle', null); e.think = 30; } return; }
    }
    function decide() {
      if (e.c >= 4) { e.c = 0; return go(e, 'rain', null); }
      e.c++; const d = pick(api, freeOwn(api, e, (x, y) => x !== e.x || y !== e.y)); if (!d) { e.think = pv(P.wait, v); return; }
      e.dest = d; go(e, 'move', null);
    }
    function meteor() { // 0x8106A9C: half the time a random panel round MegaMan (0x8012C26, region 10), else his panel; t3 0x56 record 0
      let tx = p.x, ty = p.y; if (api.rng() < 0.5) { const l = [[0, -1], [0, 1], [1, 0], [-1, 0]].map(([dx, dy]) => [p.x + dx, p.y + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'p'); const q = pick(api, l); if (q) [tx, ty] = q; }
      const d = pv(P.damage, v), M = P.rain.value; (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) {
        const k = h.t - M.high; h.lit = h.t < M.high + M.fall && (h.t >> 2) & 1 ? null : [[tx, ty]];
        if (k >= 0) h.draw = { key: 'bn5meteorfx', seq: 'fall', x: tx + (M.fall - k) * 0.4, y: ty, z: Math.max(0, (M.fall - k) * 16) };
        if (k < M.fall) return true;
        if (standable(s, tx, ty)) { api.hitPlayerAt(tx, ty, d, { element: 'fire' }); s.effects.push({ kind: 'blast', x: tx, y: ty, t: 0 }, { kind: 'shake', t: 0, life: 15 }); }
        return false; } });
    }
  },
  // Dominerd (AI 5, attack list 0x81065FC): the base, 2 and 3 versions slide toward MegaMan's row; the EX versions hide and warp
  // in front of an opponent. Once in MegaMan's row (one of its family at a time) it jumps onto his panel and bites.
  Dominerd(e, api) {
    const P = AI.Dominerd, s = api.s, p = s.player, v = e.variant, odd = v & 1;
    if (e.c === undefined) { e.c = 0; e.think = 1; if (odd) { e.hidden = true; e.mode = 'warp'; } }
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'slide': { const t = e.stateT, n = e.slideN; e.drawY = e.from + (e.dest - e.from) * Math.min(1, t / n); if (t === Math.ceil(n / 2)) e.y = e.dest;
        if (t >= n) { e.y = e.dest; e.drawY = e.y; go(e, 'idle', null); e.think = 1; } return; }
      case 'bite': { const B = odd ? P.biteEx.value : P.bite.value, t = e.stateT - 1, c = B.close[v >> 1], hold = B.hold[v >> 1], wait = B.wait[v >> 1];
        if (t === 0) { e.hidden = false; setAnim(e, 'charge'); }
        if (t === hold - 3) { e.tx = Math.max(0, Math.min(5, p.x)); fxAt(e.tx, e.y, 'warp'); }
        if (t === hold) { setAnim(e, 'shut'); }
        if (t === hold + 1) { fxAt(e.x, e.y, 'boom'); e.home = [e.x, e.y]; e.x = e.tx; e.drawX = e.x; setAnim(e, 'open'); }
        const T = hold + 1 + wait;
        if (t === T) setAnim(e, 'bite');
        if (t === T + 7) e.counterT = 20;
        if (t === T + 15) { api.hitPlayerAt(e.x, e.y, e.damage); }
        if (t === T + c + 7) fxAt(e.home[0], e.home[1], 'warp');
        if (t >= T + c + 10) { setAnim(e, 'idle'); [e.x, e.y] = e.home; e.drawX = e.x; e.drawY = e.y; e.attacking = false; if (odd) e.hidden = true; go(e, 'idle', null); e.think = 30; }
        return; }
    }
    function fxAt(x, y, seq) { fx(api, e, seq, x, y, 16); }
    function free() { return !s.enemies.some(o => o !== e && o.hp > 0 && o.family === 'Dominerd' && o.attacking); }
    function decide() {
      if (!odd) { // state 4 (0x81066C0): a step toward MegaMan's row, or the bite in it
        if (p.y !== e.y) { const y = e.y + Math.sign(p.y - e.y); if (standable(s, e.x, y) && !api.at(e.x, y)) { e.from = e.y; e.dest = y; e.slideN = Math.ceil(24 / pv(P.speed, v)); return go(e, 'slide', null); } e.think = 10; return; }
        if (!free()) { e.think = 1; return; } e.attacking = true; return go(e, 'bite', null);
      }
      if (p.y === e.y && free() && !e.hidden2) { e.attacking = true; return go(e, 'bite', null); } // state 0xC (0x81067D4)
      if (--e.c > 0) { e.think = 1; return; }
      e.c = 30; // state 8 (0x810677E): to a free panel in front of an opponent (0x8106870), hidden
      const opts = []; const fx0 = p.x + 1; if (fx0 <= 5 && standable(s, fx0, p.y) && !api.at(fx0, p.y)) opts.push([fx0, p.y]);
      const d = pick(api, opts); if (d) { [e.x, e.y] = d; e.drawX = e.x; e.drawY = e.y; } e.think = 20;
    }
  },
  // Handi (AI 4, attack list 0x81061A0): warps to the front of its area and sets a time bomb on the panel ahead (t3 0x4B): it
  // counts down and blasts MegaMan's whole area unless shot first; every few bombs (versions 2 / 3) it sets a decoy instead,
  // which blasts when it is shot. At most two Handis set bombs at once.
  Handi(e, api) {
    const P = AI.Handi, s = api.s, v = e.variant, M = P.move.value;
    if (e.c === undefined) { e.c = 0; e.n = 1 + Math.floor(api.rng() * 2); e.think = P.start.value[Math.floor(api.rng() * 2) * 4 + ((e.slot || 0) & 3)] ?? 1; }
    if (e.bomb && e.bomb.hp <= 0 && !e.bomb.gone) { e.bomb.gone = true; if (e.bomb.decoy && e.bomb.shot) blast(e.bomb); }
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'move': { const t = e.stateT - 1;
        if (t === 0) setAnim(e, 'vanish');
        if (t === M.vanish) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'appear'); }
        if (t === M.vanish + 8) e.counterT = 25;
        if (t === M.vanish + M.appear) { setAnim(e, 'place'); go(e, 'place', null); } return; }
      case 'place': { const t = e.stateT - 1;
        if (t === 16) setBomb();
        if (t === 26) setAnim(e, 'hold');
        if (t > 26 && (!e.bomb || e.bomb.gone || e.bomb.hp <= 0)) { e.attacking = false; setAnim(e, 'idle'); go(e, 'idle', null); e.think = pv(P.after, v); } return; }
    }
    function decide() {
      if (s.enemies.filter(o => o !== e && o.hp > 0 && o.family === 'Handi' && o.attacking).length >= 2) { e.think = 1; return; } // 0x81062B0
      const decoy = v > 0 && e.c === e.n; e.type = (v & ~1) + (decoy ? 3 : 2);
      if (++e.c >= 3) { e.n = Math.floor(api.rng() * 3); e.c = 0; }
      const front = []; for (let y = 0; y < 3; y++) { let x = 0; while (x <= 5 && api.side(x, y) !== 'e') x++; if (x <= 5 && x < 5 && standable(s, x, y) && (!api.at(x, y) || api.at(x, y) === e)) front.push([x, y]); }
      e.dest = pick(api, front) || [e.x, e.y]; e.attacking = true; go(e, 'move', null);
    }
    function setBomb() { // t3 0x4B on the panel ahead, record 0x80CEEE4 [type]: HP 3 / 5 / 10, a decoy HP 1
      const x = e.x - 1, y = e.y; if (x < 0 || !standable(s, x, y) || api.at(x, y)) return;
      const R = P.bomb.value, decoy = e.type & 1, hp = decoy ? 1 : R.hp[e.type >> 1] ?? 3, d = pv(P.damage, v);
      e.bomb = api.addEnemy({ kind: 'coil', family: 'TimeBomb5', name: '', owner: e.id, sprite: 'bn5timebomb', anim: decoy ? 'decoy' : 'bomb', palette: 0, state: 'idle', stateT: 0, animT: 0, flash: 0, discharge: 0, flip: true, z: 0,
        x, y, drawX: x, drawY: y, hp, maxHp: hp, decoy: !!decoy, damage: d, stepFn(c) { c.shot = true;
          if (!c.decoy && c.stateT === R.count) { blast(c); c.hp = 0; return false; } return true; } });
    }
    function blast(c) { // 0x80CF2D6: the whole opposing area (region 0x81 / 0x82), sound 0xC3, a shake
      const cells = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p') cells.push([x, y]);
      api.hitPlayerCells(cells, c.damage); s.effects.push({ kind: 'blast', x: c.x, y: c.y, t: 0 }); s.effects.push({ kind: 'shake', t: 0, life: 30 });
    }
  },
  // Bugtank (AI 3, attack list 0x8105DBC): slides up and down its column 3–5 times (turning at the edges), then lobs a bomb at
  // MegaMan's panel that hits his column (t3 0x24 types 4 / 6 / 7: plain, paralysis, 0xFB "reduce power").
  Bugtank(e, api) {
    const P = AI.Bugtank, s = api.s, p = s.player, v = e.variant;
    if (e.c === undefined) { e.dir = e.y === 2 ? 0 : e.y === 0 ? 1 : Math.floor(api.rng() * 2); e.c = 0; e.moves = 0; e.think = 40; } // 0x8105E0C
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'slide': { const t = e.stateT, n = e.slideN, f = Math.min(1, t / n);
        e.drawY = e.from + (e.dest - e.from) * f; if (t === Math.ceil(n / 2)) e.y = e.dest;
        if (t >= n) { e.y = e.dest; e.drawY = e.y; setAnim(e, 'idle'); go(e, 'idle', null); e.think = 1; } return; }
      case 'fire': { const F = P.fire.value, t = e.stateT - 1;
        if (t === 0) { setAnim(e, 'fire'); e.counterT = 20; e.tx = p.x; e.ty = p.y; e.flight = F.flight[Math.min(5, Math.abs(e.tx - e.x))]; }
        if (t === 3) bomb();
        if (t >= e.flight) { setAnim(e, 'idle'); go(e, 'idle', null); e.think = pv(P.after, v) || 1; } return; }
    }
    function step() { // 0x8105FAC: the panel above / below (by its direction), else the other way
      for (const d of [e.dir, 1 - e.dir]) { const y = e.y + d * 2 - 1; if (y >= 0 && y <= 2 && standable(s, e.x, y) && !api.at(e.x, y) && api.side(e.x, y) === 'e') { e.dir = d; return y; } }
      return null; }
    function decide() {
      if (!e.moves) e.moves = 3 + Math.floor(api.rng() * 3);
      if (e.moves > 0) { const y = step(); if (y === null) { e.think = 60; return; }
        e.from = e.y; e.dest = y; e.slideN = Math.ceil(24 / pv(P.speed, v)); setAnim(e, 'move'); go(e, 'slide', null);
        if (--e.moves === 0) e.moves = -1; return; }
      e.moves = 0;
      if (dazed(e) && api.rng() < 0.5) { e.think = pv(P.after, v) || 1; return; }
      go(e, 'fire', null);
    }
    function bomb() { // t3 0x24 from 21 px ahead, 26 px up, to MegaMan's panel in the version's flight time; a column hit there
      const F = P.fire.value, type = pv(P.type, v), d = pv(P.damage, v), tx = e.tx, ty = e.ty, x0 = e.x - 21 / 40, n = e.flight - 3, g = 0.1875;
      const vz = (n * g) / 2 - 26 / n; (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) {
        const k = h.t, f = Math.min(1, k / n); h.draw = { key: 'bn5throwbomb', seq: 'ball', x: x0 + (tx - x0) * f, y: e.y + (ty - e.y) * f, z: Math.max(0, 26 + vz * k - g * k * k / 2) };
        if (type >= 4 && ((k >> 3) & 1) === 0) h.lit = [[tx, ty]]; else h.lit = null;
        if (k < n) return true;
        if (standable(s, tx, ty)) api.hitPlayerCells([[tx, ty - 1], [tx, ty], [tx, ty + 1]].filter(([, y]) => y >= 0 && y <= 2), d, type === 6 ? { status: 0x10 } : {});
        s.effects.push({ kind: 'blast', x: tx, y: ty, t: 0 }); return false; } });
    }
  },
  // Powie (AI 2, attack list 0x8105A1C): hops about its area; every 2+ hops (counter + 1, or + 2 one time in 5) with no other
  // Powie stomping, it warps over MegaMan and stomps his panel.
  Powie(e, api) {
    const P = AI.Powie, s = api.s, p = s.player, v = e.variant;
    if (e.c === undefined) { e.c = 0; e.think = 1; }
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'wait': if (e.stateT >= pv(P.wait, v)) { go(e, 'idle', null); e.think = 1; e.next = 'hop'; } return;
      case 'hop': { // attack 8 0x81056A8: animation 1 for 5, then a 40-frame arc (6.25 px a frame up, gravity 6.25 / 20); animation 2 to its end
        const H = P.hop.value, t = e.stateT - 1;
        if (t === 0) { setAnim(e, 'crouch'); e.from = [e.x, e.y]; }
        if (t < 5) return;
        const k = t - 5, f = Math.min(1, k / H.frames);
        if (k === 0) { setAnim(e, 'idle'); e.airborne = true; }
        e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * f; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * f;
        e.z = Math.max(0, H.rise * k - H.rise / (H.frames / 2) * k * (k - 1) / 2);
        if (k < H.frames) return;
        e.z = 0; e.airborne = false; [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'land');
        return go(e, 'landed', null);
      }
      case 'landed': if (e.stateT >= P.hop.value.land) { go(e, 'idle', 'idle'); e.think = 1; } return;
      case 'stomp': { // attack 9 0x81057EE
        const S = P.stomp.value, t = e.stateT - 1, hold = pv(P.hold, v);
        if (t === 0) { fx(api, e, 'warp', e.dest[0], e.dest[1], 80); e.home = [e.x, e.y]; } // effect 0x15 80 px over the target
        if (t === 3) { fx(api, e, 'boom', e.x, e.y); [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; e.z = 50; e.airborne = true; setAnim(e, 'drop'); }
        if (t > 3 + hold && t <= 3 + hold + 4) e.z = Math.max(0, 50 - 12.5 * (t - 3 - hold));
        const L = 3 + hold + 4;
        if (t === L) { e.z = 0; e.airborne = false; e.counterT = 15; setAnim(e, 'stomp');
          api.hitPlayerAt(e.x, e.y, e.damage); }
        if (t === L + 2 && standable(s, e.x, e.y)) { // 0x810593C: shake, sound 0xC0, the shock (region by version), the panel cracks
          s.effects.push({ kind: 'shake', t: 0, life: 20 });
          const R = OFF[pv(P.shock, v)]; if (R.length) api.hitPlayerCells(R.map(([dx, dy]) => [e.x + dx, e.y + dy]), e.damage);
          if (api.panelType(e.x, e.y) === 'cracked') e.breakLater = true; else api.crackPanel(e.x, e.y);
        }
        if (t === L + 37) fx(api, e, 'warp', e.home[0], e.home[1], 16);
        if (t === L + 40) { fx(api, e, 'boom', e.x, e.y); const at = [e.x, e.y]; [e.x, e.y] = e.home; e.drawX = e.x; e.drawY = e.y; if (e.breakLater) api.crackPanel(...at); e.breakLater = false; e.attacking = false; go(e, 'idle', 'idle'); e.think = 1; }
        return;
      }
    }
    function decide() {
      if (e.next === 'hop') { e.next = null; const d = pick(api, freeOwn(api, e, (x, y) => x !== e.x || y !== e.y)); if (!d) { go(e, 'wait', 'idle'); return; } e.dest = d; return go(e, 'hop', null); }
      if (e.c >= 2 && !s.enemies.some(o => o !== e && o.hp > 0 && o.family === 'Powie' && o.attacking)) { // 0x8105A90
        e.c = 0; e.attacking = true;
        if (dazed(e)) { const l = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && standable(s, x, y)) l.push([x, y]); e.dest = pick(api, l) || [p.x, p.y]; }
        else e.dest = [p.x, p.y];
        return go(e, 'stomp', null);
      }
      if (!(dazed(e) && api.rng() < 0.5)) e.c += Math.floor(api.rng() * 5) === 0 ? 2 : 1;
      go(e, 'wait', 'idle');
    }
  },
};
