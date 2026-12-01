// BN5 virus families (data/bn5-viruses.mjs; AI read from the Team ProtoMan ROM: virus object t1 0 → actor type 0 0x8104444,
// attack lists 0x81044EC by AI index, sprites 4/AI from enemy_getStruct1 0x8104578, palette = version × its byte 2).
// Values and their sources are in data/rules.mjs AI (BN5 families). Shared families (Mettaur, Trumpy, WindBox, Catack,
// Champy) stay BN6's.
import BN5V from '../../data/bn5-viruses.mjs';
import { AI, GRAB } from '../../data/rules.mjs';
import { standable } from './panels.mjs';

export const BN5_VIRUS_FAMILIES = ['Powie', 'Bugtank', 'Handi', 'Dominerd', 'MetFire', 'Shakey', 'NinJoy', 'Lark', 'BomBoy', 'Zomon', 'CanGard', 'Drixol', 'Batty'];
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
  // Batty (AI 17, attack list 0x8109D88): flies up out of reach (40 px, no collision) and back down by turns. Each time it lands
  // with MegaMan in its row it cries a sound wave down the row; a wave that hits him bursts round him 8 frames later. The EX and
  // higher versions' waves paralyse or confuse (at random).
  Batty(e, api) {
    const P = AI.Batty, s = api.s, p = s.player, v = e.variant, W = P.wave.value;
    if (!e.init) { e.init = true; e.z = 0; e.timer = 1; e.checked = false; } // state 0: its start timer, then 0x8109F22
    switch (e.state) {
      case 'idle': return decide();
      case 'fly': { const t = e.stateT, n = e.flyN, f = Math.min(1, t / n); e.z = e.z0 + (e.zTo - e.z0) * f; e.airborne = e.z >= 10; // attack 7 0x8109BFC: no collision from 10 px up
        if (t >= n + 10) { e.z = e.zTo; e.airborne = e.z >= 10; go(e, 'idle', null); } return; }
      case 'cry': return cry();
    }
    function wait() { return W.wait[(e.z ? 0 : 12) + v * 2 + Math.floor(api.rng() * 2)]; } // 0x8109F22, table 0x8109F48
    function fly() { e.checked = false; e.z0 = e.z; e.zTo = e.z ? 0 : 40; e.flyN = pv(P.fly, v); go(e, 'fly', null); e.timer = wait(); } // 0x8109EFA
    function decide() { // state 4 0x8109E28
      if (!e.airborne && !e.checked) { e.checked = true;
        if (p.y === e.y) { e.status = v === 0 ? 0 : api.rng() < 0.5 ? 0x10 : 0x20; return go(e, 'cry', null); } }
      if (--e.timer <= 0) { fly(); e.timer = wait(); }
    }
    function cry() { // attack 8 0x8109CB0
      const t = e.stateT - 1, after = pv(P.after, v);
      if (t === 0) { setAnim(e, 'ready'); e.speed = W.speed[v] * (dazed(e) ? 0.5 : 1); }
      if (t === 7) setAnim(e, 'hold');
      if (t === 20 - 15) e.counterT = 20;
      if (t === 21) setAnim(e, 'cry');
      if (t === 35) { setAnim(e, 'after'); wave(); }
      if (t === 35 + (after >> 1)) setAnim(e, 'idle');
      if (t >= 35 + 2 * (after >> 1)) { fly(); }
    }
    function wave() { // t3 0x6A (0x80D32D0, sprite 0x10/0x3A), sound 0xF2: along the row hitting its panel (region 1) with the status
      const d = pv(P.damage, v), y = e.y, st = e.status, sp = e.speed; let fx0 = e.x - 1, burst = -1, at = null;
      const hitOpts = st ? { status: st } : {};
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) {
        if (burst < 0) { fx0 -= sp / 40; const x = Math.round(fx0); if (x < 0) return false;
          h.draw = { key: 'bn5battywave', seq: 'wave', x: fx0, y, z: 16, flip: true };
          if (p.x === x && p.y === y && p.invuln <= 0) { api.hitPlayerCells([[x, y]], d, hitOpts); burst = h.t; at = [x, y]; } // hit a character (0x3800000): 8 frames at a quarter speed
          return true; }
        fx0 -= sp / 160; h.draw = { key: 'bn5battywave', seq: 'wave', x: fx0, y, z: 16, flip: true };
        if (h.t - burst < 8) return true;
        (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(g) { g.draw = { key: 'bn5battyburst', seq: 'burst', x: at[0], y: at[1], z: 8 }; return g.t < 34; } }); // effect 0x56
        const ring = []; for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) if ((dx || dy) && at[0] + dx >= 0 && at[0] + dx <= 5 && at[1] + dy >= 0 && at[1] + dy <= 2) ring.push([at[0] + dx, at[1] + dy]);
        api.hitPlayerCells(ring, d, hitOpts); return false; } }); // t3 0x3 record 0x0405FF10: region 0x10, the wave's status, sound 0xF3
    }
  },
  // Drixol (AI 16, attack list 0x8109978): steps up and down its column. When MegaMan is in its row it revs up for 30 frames
  // and drills down the row and off the field, then drills down through MegaMan's column from the top, and warps home.
  Drixol(e, api) {
    const P = AI.Drixol, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.dir = Math.floor(api.rng() * 2); e.think = 1; } // state 0 0x81099D0
    switch (e.state) {
      case 'idle': if (--e.think > 0 && !(e.early && p.y === e.y)) return; e.early = false; return decide();
      case 'move': { const t = e.stateT, n = e.moveN, f = Math.min(1, t / n); e.drawY = e.from + (e.dest - e.from) * f;
        if (t === Math.ceil(n / 2)) e.y = e.dest;
        if (t >= n) { e.y = e.dest; e.drawY = e.y; go(e, 'idle', null); e.think = pv(P.wait, v); e.early = true; } return; }
      case 'drill': return drill();
    }
    function decide() { // state 4 0x81099E2
      if (p.y === e.y) { e.home = [e.x, e.y]; go(e, 'drill', null); return; }
      const y = e.y + (e.dir ? 1 : -1), ok = y >= 0 && y <= 2 && api.side(e.x, y) === 'e' && standable(s, e.x, y) && !api.at(e.x, y);
      e.dir ^= 1; // 0x81099E2 flips +0x60 after every try
      if (!ok) { e.think = pv(P.wait, v); e.early = true; return; } // state 8 0x8109ABA: the wait, cut short by MegaMan in its row
      e.from = e.y; e.dest = y; e.moveN = Math.ceil(24 / pv(P.speed, v)); go(e, 'move', null);
    }
    function body(x, y) { if (p.x === x && p.y === y && !e.hitCells.has(x + ',' + y)) { e.hitCells.add(x + ',' + y); api.hitPlayerAt(x, y, e.damage); } } // its body, once a panel
    function drill() { // attack 9 0x8109634
      const t = e.stateT - 1, sp = pv(P.drill, v) / 40;
      if (t === 0) { setAnim(e, 'ready'); e.hitCells = new Set(); e.phase = 'rev'; e.n = 0; }
      if (e.phase === 'rev') { if (t === 20) e.counterT = 20; if (t === 30) { setAnim(e, 'drill'); e.phase = 'row'; e.fx = e.x; } return; } // sound 0xF0
      if (e.phase === 'row') { // sub 4: along the row (body collision 0x39) until the panel is off the field
        e.fx -= sp; e.drawX = e.fx; const x = Math.round(e.fx); if (x >= 0 && x !== e.x && !api.at(x, e.y)) e.x = x;
        if (x >= 0 && api.at(x, e.y) && api.at(x, e.y) !== e) { e.phase = 'home'; e.n = 0; return; } // 0x8109716: something in its way
        if (x >= 0) body(x, e.y);
        if (e.fx < -0.5) { e.hidden = true; setAnim(e, 'down'); e.phase = 'under'; e.n = 0; } return;
      }
      if (e.phase === 'under') { e.n++; // sub 8: 45 frames; 5 in, it picks MegaMan's column (0x810980C) and comes down it
        if (e.n === 5) { e.cx = Math.max(0, Math.min(5, p.x)); e.drawX = e.cx; }
        if (e.n === 45) { e.hidden = false; e.fy = -0.67; e.phase = 'col'; } return; } // 16 px into the field, sound 0xF1
      if (e.phase === 'col') { e.fy += sp * 40 / 24; e.drawY = e.fy; const y = Math.round(e.fy); body(e.cx, y);
        if (e.fy >= 3.5) { e.hidden = true; e.phase = 'home'; e.n = 0; } return; }
      if (e.phase === 'home') { e.n++; e.hidden = true; // sub 0x10: 30 frames, effect 0x15 at home at 3, then home and 30 more
        if (e.n === 27) fx(api, e, 'warp', e.home[0], e.home[1]);
        if (e.n === 30) { [e.x, e.y] = e.home; e.drawX = e.x; e.drawY = e.y; e.hidden = false; setAnim(e, 'idle'); }
        if (e.n === 60) { e.phase = null; go(e, 'idle', null); e.think = 1; } }
    }
  },
  // CanGard (AI 14, attack list 0x8108F18): a guarded cannon. With MegaMan in its row it opens and, after 10 frames of aim,
  // sets a sight (t3 0x25): its first sight sweeps down the whole row to the back panel, later ones sit on MegaMan's panel; when
  // the sight locks the panel is hit and CanGard shows its shot. The
  // EX and higher versions close again when he leaves its row.
  CanGard(e, api) {
    const P = AI.CanGard, s = api.s, p = s.player, v = e.variant, Sh = P.shell.value;
    if (!e.init) { e.init = true; e.guard = true; setAnim(e, 'idle'); }
    switch (e.state) {
      case 'idle': return watch();
      case 'anim': if (e.stateT >= e.animN) { if (e.after) e.after(); } return;
      case 'aim': if (p.y !== e.y) { go(e, 'idle', null); return; } if (e.stateT >= 10) open(fire); return; // attack 8 sub 4: 10 frames, MegaMan still in its row
      case 'wait': if (e.shell && !e.shell.done) return; if (e.stateT < 1e6 && !e.waitAt) { e.waitAt = e.stateT; e.counterT = 15; }
        if (e.stateT === e.waitAt + 5) { setAnim(e, 'fire'); fxAt('bn5cansmoke', 'smoke', e.x, e.y, 18); }
        if (e.stateT >= e.waitAt + 5 + pv(P.after, v)) { e.waitAt = 0; e.shell = null; go(e, 'idle', null); } return;
    }
    function play(anim, n, then) { setAnim(e, anim); e.animN = n; e.after = then; go(e, 'anim', null); }
    function open(then) { if (!e.guard) return then(); play('open', 8, () => { e.guard = false; then(); }); } // animation 2, flag 1 cleared
    function watch() { // attack 7 0x8108D2C (state 4 → state 8)
      if (p.y === e.y) return open(() => { if (dazed(e)) { go(e, 'idle', null); return; } go(e, 'aim', null); }); // state 8: not while Blind / Confused (0xA000)
      if (v > 0 && !e.guard) play('close', 9, () => { e.guard = true; setAnim(e, 'idle'); go(e, 'idle', null); });
    }
    function fxAt(key, seq, x, y, n) { (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.draw = { key, seq, x, y, z: 16 }; return h.t < n; } }); }
    function fire() { // attack 8 sub 0xC: t3 0x25 (0x80C9670 → 0x80C9430, sprite 0x10/0x24)
      const first = !e.fired; e.fired = true; const d = pv(P.damage, v), y = e.y;
      let fx0 = first ? e.x : p.x, n = first ? 1e9 : pv(P.delay, v), t = 0; const sp = first ? Sh.speed[v] : 0;
      const sh = e.shell = { done: false };
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) {
        if (first && n === 1e9) { // the first shell flies until the back panel of the row, then 10 frames
          fx0 -= sp / 40; if (fx0 <= 0) { fx0 = 0; n = t + 10; } }
        t++; const x = Math.round(fx0);
        if (t < n) { h.draw = { key: 'bn5canshell', seq: 'fly', x: fx0, y, z: 0, flip: true }; return true; }
        h.draw = { key: 'bn5canshell', seq: 'land', x, y, z: 0, flip: true };
        if (t === n + 1) sh.done = true; // reports to CanGard, sound 0xAE
        if (t === n + 11) { api.hitPlayerCells([[x, y]], d); fxAt('bn5fx1', 'boom', x, y, 18); return false; }
        return true; } });
      go(e, 'wait', null);
    }
  },
  // Zomon (AI 13, attack list 0x810881C): darts up and down its column; with MegaMan in its row and a clear way, half the time
  // it dashes to the front of its area and slashes twice, LongSword then WideSword (WideSword first when he is off its row).
  // Every 240 frames, then 2100 / 2040 for the whole family, it grabs his front column (its chip, AreaGrab).
  Zomon(e, api) {
    const P = AI.Zomon, s = api.s, p = s.player, v = e.variant, S = P.slash.value;
    if (e.grabT === undefined) { e.grabT = P.grab.value.first; e.dir = Math.floor(api.rng() * 2); e.think = 1; } // state 0 0x81088A4
    e.grabT--;
    switch (e.state) {
      case 'idle': if (--e.think > 0 && !(e.early && lined())) return; e.early = false; return decide();
      case 'move': { const t = e.stateT, n = e.moveN, f = Math.min(1, t / n); e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * f; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * f;
        if (t === Math.ceil(n / 2)) [e.x, e.y] = e.dest;
        if (t >= n) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'idle', null); e.think = e.then.think; e.early = !!e.then.early; } return; }
      case 'slash': { const t = e.stateT - 1, W = pv(P.windup, v), A = W + 30; // attack 9 0x81086F0
        for (const [k, at] of [[0, 0], [1, A]]) {
          if (t === at) setAnim(e, k ? 'ready2' : 'ready');
          if (t === at + W - 15) e.counterT = 20; // 0x800CCDA(0x14)
          if (t === at + W) { setAnim(e, k ? 'slash2' : 'slash'); e.wide = k ? !e.wide : p.y !== e.y; cut(k); }
        }
        if (t >= 2 * A + 30) { setAnim(e, 'idle'); e.phase = 'home'; go(e, 'idle', null); e.think = 1; } return; }
    }
    function lined() { // 0x8108BDC: MegaMan in its row, and the way to the front of its area clear
      if (p.y !== e.y) return false; let x = e.x; while (x - 1 >= 0 && api.side(x - 1, e.y) === 'e') x--; return clear(x);
    }
    function clear(tx) { for (let x = e.x - 1; x >= tx; x--) if (!standable(s, x, e.y) || api.at(x, e.y)) return false; return true; } // 0x8108B4A
    function slide(x, y, speed, then) { e.from = [e.x, e.y]; e.dest = [x, y]; e.moveN = Math.max(1, Math.ceil((x !== e.x ? 40 : 24) / speed)); e.then = then; go(e, 'move', null); }
    function free(x, y) { return x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y); }
    function decide() { // decision 0x8108878
      if (e.phase === 'dash') { // state 8 0x8108A06
        if (e.x === e.tx) { e.phase = null; return go(e, 'slash', null); }
        if (!free(e.x - 1, e.y)) { e.phase = null; e.think = 1; return; }
        return slide(e.x - 1, e.y, pv(P.dash, v), { think: 1 });
      }
      if (e.phase === 'home') { // state 0x10 0x8108A74
        if (e.x === e.home || !free(e.x + 1, e.y)) { e.phase = null; e.think = pv(P.wait, v); return; }
        return slide(e.x + 1, e.y, pv(P.dash, v), { think: 1 });
      }
      if (e.grabT <= 0 && [0, 1, 2, 3, 4, 5].filter(x => api.side(x, e.y) === 'p').length > 2) { grab(); e.think = 1; return; } // 0x8108B7E
      if (api.rng() < 0.5 && p.y === e.y) { let x = e.x; while (x - 1 >= 0 && api.side(x - 1, e.y) === 'e') x--;
        if (clear(x)) { e.tx = x; e.home = e.x; e.phase = 'dash'; e.think = 1; return; } } // sound 0xEF
      let y = e.y + (e.dir ? 1 : -1); if (!free(e.x, y)) { e.dir ^= 1; y = e.y + (e.dir ? 1 : -1); } // 0x81089D8
      const then = { think: pv(P.wait, v), early: true }; // state 0xC: wait, cut short when MegaMan lines up (attack 7)
      if (!free(e.x, y)) { e.think = then.think; e.early = true; return; }
      slide(e.x, y, pv(P.speed, v), then);
    }
    function cut(k) { // 0x81087A4: effect 0x17 / 0x16 12 px up on the panel ahead, t3 0x3 there (record 0x0705FF02 / 04: region 2 / 4), sound 0xB0
      const x = e.x - 1, y = e.y, cells = e.wide ? [[x, y - 1], [x, y], [x, y + 1]] : [[x, y], [x - 1, y]];
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.draw = { key: 'bn5protoslash', seq: e.wide ? 'slash' : 'long', x, y, z: 12, flip: true, vflip: !!k }; return h.t < 15; } });
      api.hitPlayerCells(cells.filter(([cx, cy]) => cx >= 0 && cy >= 0 && cy <= 2), pv(P.damage, v));
    }
    function grab() { // its chip (0x800D018 → 0x800FE72): AreaGrab, MegaMan's column nearest it becomes its; the family waits again
      for (const o of s.enemies) if (o.family === 'Zomon') o.grabT = P.grab.value.again[o.variant ? 1 : 0];
      let col = -1; for (let x = 5; x >= 0; x--) if ([0, 1, 2].some(y => api.side(x, y) === 'p')) { col = x; break; }
      if (col < 0) return;
      for (const y of [0, 1, 2]) { if (p.x === col && p.y === y) { api.hitPlayerCells([[col, y]], 10); continue; }
        const c = s.panels[y][col]; if (c.side === 'p') { c.side = 'e'; c.stolenT = GRAB.returnTicks.value; s.effects.push({ kind: 'grabland', x: col, y, t: 0 }); } }
    }
  },
  // BomBoy (AI 12, attack list 0x8108444): warps to the front of its area, sets a bomb on MegaMan's panel ahead of it (t3 0x3E,
  // HP 50) and 30 frames later lights it: the bomb flashes for 60 frames and blasts MegaMan's whole area unless shot first.
  // If its own area runs on ahead, it walks forward pushing the bomb before lighting it.
  BomBoy(e, api) {
    const P = AI.BomBoy, s = api.s, v = e.variant, B = P.bomb.value;
    if (e.think === undefined) e.think = 1;
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'move': { const t = e.stateT - 1; // generic move 0x8104CC0: effect 0x15 at the target at frame 3, 0x14 where it was at 0, then the version's wait
        if (t === 0) fx(api, e, 'warp', e.dest[0], e.dest[1]);
        if (t === 3) { fx(api, e, 'boom', e.x, e.y); [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; }
        if (t === 6) { go(e, 'idle', null); e.think = e.after; } return; }
      case 'place': if (e.stateT === 1) setBomb(); if (e.stateT > 30) { go(e, 'idle', null); e.think = 1; } return; // attack 9: wait 30
      case 'push': { const t = e.stateT, n = e.moveN, f = Math.min(1, t / n), b = e.bomb; // attack 10: a slide of 40 px at the version's speed
        e.drawX = e.from + (e.dest - e.from) * f; if (b) { b.drawX = e.drawX - 1; }
        if (t >= n) { e.x = e.dest; e.drawX = e.x; if (b) { b.x = e.x - 1; b.drawX = b.x; } go(e, 'idle', null); e.think = 1; } return; }
    }
    function front() { // 0x81085D0 → 0x800B690: the first free panel of its own area from MegaMan's side in its row (its own panel counts as free)
      for (let x = 0; x <= 5; x++) if (api.side(x, e.y) === 'e' && standable(s, x, e.y) && (!api.at(x, e.y) || api.at(x, e.y) === e)) return x;
      return e.x;
    }
    function moveTo(x, wait) { e.dest = [x, e.y]; e.after = wait; go(e, 'move', null); }
    function decide() { // decision 0x8108492
      const b = e.bomb && e.bomb.hp > 0 && !e.bomb.lit ? e.bomb : null;
      if (e.phase === 4) { // state 4: the bomb still next to it → attack 10, else back to the front, else wait
        if (b && b.x === e.x - 1) {
          const x = e.x - 1, own = x >= 0 && api.side(x, e.y) === 'e';
          if (!own) { light(b); setAnim(e, 'kick'); e.kickT = 12; e.phase = 8; e.think = 12; return; } // 0x80CD1EA
          if (standable(s, x, e.y) && x - 1 >= 0 && standable(s, x - 1, e.y) && !api.at(x - 1, e.y)) { e.from = e.x; e.dest = x; e.moveN = Math.ceil(40 / pv(P.speed, v)); go(e, 'push', null); return; }
          e.phase = 8; e.think = 1; return;
        }
        if (b) b.hp = 0; // 0x81085A6: a bomb left behind is destroyed
        e.bomb = null; const fx0 = front(); e.phase = 0; if (fx0 !== e.x) return moveTo(fx0, pv(P.wait, v));
        e.think = pv(P.wait, v) >> 1; return;
      }
      if (e.phase === 8) { setAnim(e, 'idle'); e.phase = 0; return moveTo(front(), pv(P.wait, v)); } // state 8: the move 0x8108570
      const fx0 = front(); if (fx0 !== e.x) return moveTo(fx0, pv(P.wait, v));
      e.phase = 4; go(e, 'place', null); // attack 9
    }
    function setBomb() { // 0x8108274: the panel ahead must be standable and free (0x800B350 0x10 / 0xF880080)
      const x = e.x - 1, y = e.y; if (x < 0 || !standable(s, x, y) || api.at(x, y)) return;
      const d = pv(P.damage, v);
      e.bomb = api.addEnemy({ kind: 'coil', family: 'BomBoyBomb', name: '', owner: e.id, sprite: 'bn5bbomb', anim: 'bomb', palette: 0, state: 'idle', stateT: 0, animT: 0, flip: true, z: 0,
        x, y, drawX: x, drawY: y, hp: B.hp, maxHp: B.hp, damage: d, stepFn(c) {
          if (!c.lit) return true;
          c.fuse--; c.shade = (c.fuse & 4) ? { add: B.flash } : undefined;
          if (c.fuse <= 0) { blast(c); c.hp = 0; return false; } return true; } });
    }
    function light(b) { b.lit = true; b.fuse = B.fuse; e.bomb = null; }
    function blast(c) { // 0x80CCFDA type 0: sound 0xC3, t3 0x3 over the area the bomb is on (region 0x81 / 0x82), explosions there, a 30-frame shake
      const side = api.side(c.x, c.y), cells = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === side) cells.push([x, y]);
      if (side === 'p') api.hitPlayerCells(cells, c.damage); s.effects.push({ kind: 'blast', x: c.x, y: c.y, t: 0 }); s.effects.push({ kind: 'shake', t: 0, life: 30 });
    }
  },
  // Lark (AI 11, attack list 0x8107F44): swims up and down its column (a step sideways when blocked); from a top or bottom row,
  // every 240–160 frames (one wave at a time), it sends a tall wave down the row that hits a whole column.
  Lark(e, api) {
    const P = AI.Lark, s = api.s, p = s.player, v = e.variant, D = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    if (e.c === undefined) { e.c = 0; e.dir = e.y === 2 ? 0 : e.y === 0 ? 1 : Math.floor(api.rng() * 2); e.ok = true; e.think = 1; }
    if (e.state !== 'shoot') e.c++; // 0x8107FF2: every frame but while paused, frozen or in states 2 / 4
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'move': { const t = e.stateT, n = e.moveN, f = Math.min(1, t / n); e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * f; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * f;
        if (t === Math.ceil(n / 2)) [e.x, e.y] = e.dest;
        if (t >= n) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'idle', null); e.think = 1; } return; }
      case 'shoot': { const t = e.stateT - 1; if (t === 0) { setAnim(e, 'shoot'); e.counterT = 20; } if (t === 6) wave();
        if (t >= 14) { setAnim(e, 'idle'); go(e, 'idle', null); e.think = 15; } return; }
    }
    function decide() {
      const waveOut = s.enemies.some(o => o.hp > 0 && o.family === 'Lark' && o.waveOut);
      if (e.c >= pv(P.every, v) && e.y !== 1 && !waveOut) { e.c = 0; return go(e, 'shoot', null); }
      if (dazed(e)) e.ok = false;
      if (e.dir >= 2) e.dir = e.y === 2 ? 0 : e.y === 0 ? 1 : Math.floor(api.rng() * 2);
      else if (!e.ok) e.dir = side();
      const [dx, dy] = D[e.dir], x = e.x + dx, y = e.y + dy;
      if (x < 0 || x > 5 || y < 0 || y > 2 || api.side(x, y) !== 'e' || !standable(s, x, y) || api.at(x, y)) { e.ok = false; e.think = 1; return; }
      e.ok = true; e.from = [e.x, e.y]; e.dest = [x, y]; e.moveN = Math.ceil((dx ? 40 : 24) / pv(P.speed, v)); go(e, 'move', null);
    }
    function side() { // 0x810802C: right if it can, left if it can (either: at random)
      const free = x => x >= 0 && x <= 5 && api.side(x, e.y) === 'e' && standable(s, x, e.y) && !api.at(x, e.y);
      let d = 2; if (free(e.x + 1)) d = 3; if (free(e.x - 1)) d = 2 + Math.floor(api.rng() * 2); return d;
    }
    function wave() { // t3 0x3B types 0–2 (0x80CC790, sprite 0x10/0x1D): 9 frames rising, 15 waiting, then down the row hitting a column
      const W = P.wave.value, type = pv(P.type, v), speed = W.speed[type], d = pv(P.damage, v), y = e.y; let fx = e.x - 1; const hit = new Set(); e.waveOut = true;
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) {
        if (h.t >= 9 + 15) fx -= speed / 40;
        const x = Math.round(fx); if (x < 0) { e.waveOut = false; return false; }
        h.draw = { key: 'bn5larkwave', seq: h.t < 9 ? 'wave' : 'go', x: fx, y, z: 0, flip: true };
        if (h.t >= 9 && !hit.has(x)) { hit.add(x); api.hitPlayerCells([[x, y - 1], [x, y], [x, y + 1]].filter(([, cy]) => cy >= 0 && cy <= 2), d, { element: 'aqua' }); }
        if (p.x === x && Math.abs(p.y - y) <= 1 && hit.has(x)) { /* one hit per panel entered */ }
        return true; } });
    }
  },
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
