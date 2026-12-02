// BN5 virus families (data/bn5-viruses.mjs; AI read from the Team ProtoMan ROM: virus object t1 0 → actor type 0 0x8104444,
// attack lists 0x81044EC by AI index, sprites 4/AI from enemy_getStruct1 0x8104578, palette = version × its byte 2).
// Values and their sources are in data/rules.mjs AI (BN5 families). Shared families (Mettaur, Trumpy, WindBox, Catack,
// Champy) stay BN6's.
import BN5V from '../../data/bn5-viruses.mjs';
import { useVirusChip } from './viruschips4.mjs';
import { AI, GRAB } from '../../data/rules.mjs';
import { standable, setPanel, crackPanel } from './panels.mjs';

export const BN5_VIRUS_FAMILIES = ['Powie', 'Bugtank', 'Handi', 'Dominerd', 'MetFire', 'Shakey', 'NinJoy', 'Lark', 'BomBoy', 'Zomon', 'CanGard', 'Drixol', 'Batty', 'Skarab', 'Draggin', 'Whirly', 'Marina', 'Flashy', 'Eleogre', 'Cactikil', 'WuNote', 'Appley', 'BigBrute', 'TinHawk', 'Bladia'];
export const BN5_VIRUS_SPRITE = Object.fromEntries(Object.keys(BN5V.families).map(f => [f, 'bn5' + f.toLowerCase()]));
const snd = (api, id) => api.sound(id, 'bn5'); // a BN5 sound effect at the frame its code plays it (src/ui/audio.mjs)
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
  // Bladia (AI 30, attack list 0x810E998): watches for 150–110 frames, guarding for 60 frames 10 frames after MegaMan attacks from
  // its row; then it raises its blade, marks MegaMan's column and slams it, cracking its three panels; then it vanishes and
  // reappears in the back column of its area.
  Bladia(e, api) {
    const P = AI.Bladia, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.phase = 0; e.think = 1; }
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'watch': { const W = e.W; // attack 7 0x810E714
        if (W.g === 0) { const attacking = p.state && p.state !== 'idle' && p.state !== 'move'; if (p.y === e.y && attacking) { W.g = 1; W.k = 0; } }
        else if (W.g === 1) { if (++W.k >= 10) { W.g = 2; W.k = 0; setAnim(e, 'guard'); e.guard = true; } }
        else if (++W.k >= 60) { W.g = 0; W.k = 0; setAnim(e, 'idle'); e.guard = false; }
        if (--W.n < 0) { e.guard = false; if (W.g === 2) setAnim(e, 'idle'); e.phase = 4; go(e, 'idle', null); e.think = 1; } return; }
      case 'slam': return slam();
      case 'move': { const t = e.stateT - 1; // attack 8 0x810E890: effect 0x12, gone 43 frames, effect 0x13 at the target 3 before, back, the wait
        if (t === 0) { fx(api, e, 'dust', e.x, e.y); e.hidden = true; e.airborne = true; }
        if (t === 43) fx(api, e, 'dustIn', e.dest[0], e.dest[1]);
        if (t === 46) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; e.hidden = false; e.airborne = false; }
        if (t >= 46 + pv(P.after, v)) { e.phase = 0; go(e, 'idle', null); e.think = 1; } return; }
    }
    function decide() { // decision 0x810E9C8
      if (e.phase === 0) { e.W = { n: pv(P.watch, v), g: 0, k: 0 }; return go(e, 'watch', null); }
      if (e.phase === 4) { e.phase = 8; return go(e, 'slam', null); }
      // state 8 0x810EA82 → 0x810EAB2: a random free panel of its back column
      const l = [0, 1, 2].map(y => [5, y]).filter(([x, y]) => api.side(x, y) === 'e' && standable(s, x, y) && (!api.at(x, y) || api.at(x, y) === e));
      e.dest = dazed(e) ? [e.x, e.y] : pick(api, l) || [e.x, e.y]; go(e, 'move', null);
    }
    function col() { const [tx, ty] = e.tgt; return [[tx, ty], [tx, ty - 1], [tx, ty + 1]].filter(([, y]) => y >= 0 && y <= 2); }
    function slam() { // attack 9 0x810E788
      const t = e.stateT - 1, R = pv(P.raise, v), M = pv(P.mark, v);
      if (t === 0) setAnim(e, 'raise');
      if (t === R) e.tgt = [Math.max(0, Math.min(5, p.x)), p.y];
      if (t >= R && t < R + M) { const k = R + M - t;
        if (k === 12) e.counterT = 20; if (k === 7) { setAnim(e, 'slam'); snd(api, 0x10A); } // 0x810E810: sound 0x10A
        if (k & 4) (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.lit = col(); return h.t < 1; } }); }
      if (t === R + M) { s.effects.push({ kind: 'shake', t: 0, life: 30 }); for (const [x, y] of col()) crackPanel(s, x, y); // sub_80C8A60 ×3
        const [tx, ty] = e.tgt; (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.draw = { key: 'bn5bladiafx', seq: 'slam', x: tx, y: ty, z: 8 }; return h.t < 24; } }); // effect 0x60
        api.hitPlayerCells(col(), pv(P.damage, v)); snd(api, 0xE5); } // t3 0x3 record 0x4505FF04 (region 4), sound 0xE5 (0x810E884)
      if (t === R + M + 10) setAnim(e, 'idle');
      if (t >= R + M + pv(P.after, v)) { go(e, 'idle', null); e.think = 1; }
    }
  },
  // TinHawk (AI 29, attack list 0x810E26C): hovers 40 px up (out of reach) and flits between panels of its area. When it is in
  // MegaMan's row it marks the panels from him back toward it, dives to land just in front of him (its beak on his panel), and
  // dives again from nearer each time (2–3 dives); then it flies home.
  TinHawk(e, api) {
    const P = AI.TinHawk, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.z = 40; e.airborne = true; setAnim(e, 'fly'); e.think = 1; }
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'move': { const t = e.stateT - 1; // 0x810DD74: effect 0x13 at the target 56 px up 3 before, 0x12 where it was; then 40 px up
        if (t === 0) fx(api, e, 'dustIn', e.dest[0], e.dest[1], 56);
        if (t === 3) { fx(api, e, 'dust', e.x, e.y, e.z + 16); [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; e.z = 40; e.airborne = true; }
        if (t >= 6) { if (e.then) { const f = e.then; e.then = null; return f(); } go(e, 'idle', null); e.think = e.wait; } return; }
      case 'dive': return dive();
    }
    function own(x, y) { return x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'e' && standable(s, x, y) && (!api.at(x, y) || api.at(x, y) === e); }
    function decide() { // state 4 0x810E348
      if (p.y === e.y) { e.home = [e.x, e.y]; e.k = 0; e.left = pv(P.dives, v); e.speed = pv(P.speed, v) * (dazed(e) ? 0.5 : 1); return go(e, 'dive', null); }
      let l; // 0x810E43C: at an edge column, its edge columns off its row (else in it); else above / below and its back column
      if (e.x === 0 || e.x === 5) { const all = [0, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => own(x, y) && !(x === e.x && y === e.y)); const off = all.filter(([, y]) => y !== e.y); l = off.length ? off : all; }
      else l = [[e.x, e.y - 1], [e.x, e.y + 1]].filter(([x, y]) => own(x, y)).concat([0, 1, 2].map(y => [0, y]).filter(([x, y]) => own(x, y)));
      const d = pick(api, l); e.wait = pv(P.wait, v) * (dazed(e) ? 2 : 1);
      if (!d) { e.think = e.wait; return; } e.dest = d; go(e, 'move', null);
    }
    function dive() { // attack 9 0x810DE86
      const t = e.stateT - 1, D = e.D;
      if (t === 0) { snd(api, 0x127); const tx = Math.max(0, Math.min(5, p.x + 1)), dist = Math.max(0, e.x - tx); // 0x810DFA4: sound 0x127
 // the panel in front of MegaMan from its side
        const n = dist === 0 ? Math.ceil(40 / e.speed) : Math.ceil((dist * 40 + 4) / e.speed);
        e.D = { tx, dist, n, mark: pv(P.mark, v), from: e.x, k: 0, phase: 'mark', reach: dist < 2 ? 0 : dist < 4 ? 1 : 2 }; setAnim(e, 'fly'); return; }
      if (D.phase === 'mark') { D.k++; if (!(D.k & 4)) { const l = []; for (let i = 0, x = D.tx - 1; i < D.reach + 2; i++, x++) if (x >= 0 && x <= 5 && api.side(x, e.y) !== 'e') l.push([x, e.y]);
          (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.lit = l; return h.t < 1; } }); }
        if (D.k >= D.mark) { D.phase = 'go'; D.k = 0; setAnim(e, 'dive'); } return; } // sound 0x128
      if (D.phase === 'go') { D.k++; const f = Math.min(1, D.k / D.n); e.drawX = D.from + (D.tx - D.from) * f; e.z = 40 * (1 - f);
        e.x = Math.round(e.drawX);
        if (D.k >= D.n) { e.x = D.tx; e.drawX = e.x; e.z = 0; e.airborne = false; e.counterT = 15; D.phase = 'land'; D.k = 0;
          if (D.tx - 1 >= 0 && p.x === D.tx - 1 && p.y === e.y) api.hitPlayerAt(p.x, p.y, pv(P.damage, v)); // collision region 1, 21 px ahead
          { const bx = D.tx, by = e.y; (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.draw = { key: 'bn5fx14', seq: 'boom', x: bx, y: by, z: 0 }; return h.t < 17; } }); } s.effects.push({ kind: 'shake', t: 0, life: 10 }); } return; } // effect 0x62, a 10-frame shake
      if (D.phase === 'land') { D.k++; if (D.k < 35) return;
        e.k++; if (--e.left > 0) { const nx = next(); if (nx) { e.dest = nx; e.then = () => { go(e, 'dive', null); }; return go(e, 'move', null); } }
        D.phase = 'home'; e.dest = e.home; e.wait = 60; e.then = () => { setAnim(e, 'fly'); go(e, 'idle', null); e.think = 63; }; return go(e, 'move', null); }
    }
    function next() { // 0x810E5A4: the first free panel of its area in MegaMan's row from column 5 − dives done, toward the back (else the other way)
      const y = p.y; for (let x = 5 - e.k; x <= 5; x++) if (own(x, y)) return [x, y];
      for (let x = e.k; x >= 0; x--) if (own(x, y)) return [x, y];
      return null;
    }
  },
  // BigBrute (AI 28, attack list 0x810D974): hops about the back two columns of its area, off MegaMan's row when it can. After 5
  // hops' worth it hops to the front two columns in his row, marks a cross of 5 panels centred two ahead of it and breathes flames
  // onto it.
  BigBrute(e, api) {
    const P = AI.BigBrute, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.count = 0; e.think = 1; }
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'move': { const t = e.stateT - 1; // generic move 0x8104CC0 with effects 0x13 / 0x12 (sprite 0x14/0x0D animations 1 / 0), 3 frames each
        if (t === 0) fx(api, e, 'dustIn', e.dest[0], e.dest[1]);
        if (t === 3) { fx(api, e, 'dust', e.x, e.y); [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; }
        if (t >= 6) { if (e.then) { const f = e.then; e.then = null; return f(); } go(e, 'idle', null); e.think = e.wait; } return; }
      case 'blow': return blow();
    }
    function wait() { return pv(P.wait, v) * (dazed(e) ? 2 : 1); } // 0x810DA60, table 0x810DAB0
    function cols(c0) { const l = []; for (const x of [c0, c0 + 1]) for (let y = 0; y < 3; y++) if (x >= 0 && x <= 5 && api.side(x, y) === 'e' && standable(s, x, y) && (!api.at(x, y) || api.at(x, y) === e)) l.push([x, y]); return l; }
    function decide() { // state 0 0x810D9BC
      if (e.count >= 5 && !dazed(e)) { e.count = 0; // attack 9: the front two columns in MegaMan's row (0x810DBD0), else its back column in his row
        const l = cols(3).filter(([, y]) => y === p.y); const d = pick(api, l) || (standable(s, 5, p.y) && !api.at(5, p.y) ? [5, p.y] : [e.x, e.y]);
        e.dest = d; e.wait = wait(); e.then = () => go(e, 'blow', null); return go(e, 'move', null); }
      const l = cols(4), off = l.filter(([, y]) => y !== p.y); // 0x810DAB6: its back two columns, off MegaMan's row first
      const d = pick(api, off.length ? off : l);
      e.count += 1 + Math.floor(api.rng() * 2);
      if (!d || (d[0] === e.x && d[1] === e.y)) { e.think = 60; return; } // state 4 0x810DA48: a failed move → 60 frames
      e.dest = d; e.wait = wait(); go(e, 'move', null);
    }
    function cross() { const cx = e.x - 2; return [[0, 0], [0, -1], [0, 1], [1, 0], [-1, 0]].map(([dx, dy]) => [cx - dx, e.y + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2); }
    function blow() { // attack 9 0x810D878 subs 0xC–0x14
      const t = e.stateT - 1, M = e.wait, life = pv(P.life, v);
      if (t < M) { if ((M - t) & 4) (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.lit = cross(); return h.t < 1; } });
        if (t === M - 5) e.counterT = 20; return; }
      if (t === M) { setAnim(e, 'blow'); snd(api, 0xF7); const d = pv(P.damage, v); // t3 0x61 on each (0x80D2266, sprite 0x10/0x03), sound 0xF7
        for (const [x, y] of cross()) { let hit = false; (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) {
          h.draw = { key: 'bn5brutefire', seq: h.t < 6 ? 'rise' : h.t < life - 3 ? 'burn' : 'fall', t: h.t < 6 ? h.t : h.t < life - 3 ? h.t - 6 : h.t - life + 3, x, y, z: 0 };
          if (!hit && p.x === x && p.y === y && p.invuln <= 0) { hit = true; api.hitPlayerCells([[x, y]], d); } return h.t < life; } }); } }
      if (t === M + life + 25) setAnim(e, 'idle');
      if (t >= M + life + 25 + 25) { go(e, 'idle', null); e.think = 1; }
    }
  },
  // Appley (AI 27, attack list 0x810D35C): hops to a panel beside it 3–5 times (next to another virus if it can), with short and
  // long rests, then rolls an apple fast down its row; an apple that hits nothing leaves grass where it stops.
  Appley(e, api) {
    const P = AI.Appley, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.left = 3 + Math.floor(api.rng() * 3); e.think = 1; } // state 0 0x810D490
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'move': { const t = e.stateT - 1; // generic move 0x8104CC0: animation 1 for 8 (effect 0x15 at the target 3 before), effect 0x14, animation 0 for 3
        if (t === 0) setAnim(e, 'hop'); if (t === 5) fx(api, e, 'warp', e.dest[0], e.dest[1]);
        if (t === 8) { fx(api, e, 'boom', e.x, e.y); [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'idle'); }
        if (t >= 11) { go(e, 'idle', null); e.think = 2; } return; }
      case 'throw': return roll();
    }
    function decide() { // state 4 0x810D4A4
      if (e.moved) { e.moved = false; return hop(); }
      if (e.left <= 0) { e.left = 3 + Math.floor(api.rng() * 3); return go(e, 'throw', null); }
      e.left--; let r = 1; if (e.left & 1) { r = 0; if ((e.left & 3) !== 3) r = Math.floor(api.rng() * 2); } // short (1) or long (0) rest
      e.think = P.rest.value[r + v * 2]; e.moved = true; // state 8 next: the move
    }
    function hop() { // 0x810D568: a free panel of the 4 round it; next to another virus if any, else not the back column
      const n = [[0, -1], [0, 1], [1, 0], [-1, 0]].map(([dx, dy]) => [e.x + dx, e.y + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y));
      const near = n.filter(([x, y]) => s.enemies.some(o => o !== e && o.hp > 0 && o.kind !== 'coil' && Math.abs(o.x - x) <= 1 && Math.abs(o.y - y) <= 1));
      const d = pick(api, near.length ? near : n.filter(([x]) => x !== 5).length ? n.filter(([x]) => x !== 5) : n);
      if (!d) { e.think = 1; return; } e.dest = d; go(e, 'move', null);
    }
    function roll() { // attack 9 0x810D294
      const t = e.stateT - 1, W = 12 + 30, after = pv(P.after, v);
      if (t === 0) { setAnim(e, 'ready'); e.attacking = true; }
      if (t === 12) setAnim(e, 'hold');
      if (t === W - 5) e.counterT = 20;
      if (t === W) setAnim(e, 'throw');
      if (t === W + 8) apple();
      if (t === W + after + 12) setAnim(e, 'after');
      if (t >= W + after + 12 + 9) { e.attacking = false; setAnim(e, 'idle'); go(e, 'idle', null); e.think = 1; }
    }
    function apple() { // t3 0xAC (0x80DBB64 → 0x80DBA0C, sprite 0x10/0x39): from 16 px ahead, 104 px in (count × 3) frames, region 1; sound 0x126
      snd(api, 0x126);
      const n = pv(P.count, v) * 3, d = pv(P.damage, v), y = e.y; let fx0 = e.x - 0.4, k = 0;
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { k++; fx0 -= 2.6 / n; const x = Math.round(fx0);
        h.draw = { key: 'bn5apple', seq: 'roll', x: fx0, y, z: 0, flip: true };
        if (x >= 0 && x <= 5 && p.x === x && p.y === y && p.invuln <= 0) { api.hitPlayerCells([[x, y]], d, { element: 'wood' }); return false; }
        if (x >= 0 && x <= 5 && api.at(x, y) && api.at(x, y).kind === 'coil') return false;
        if (k < n) return x >= 0;
        fx(api, e, 'boom', x, y); if (x >= 0 && x <= 5 && standable(s, x, y)) { setPanel(s, x, y, 'grass'); snd(api, 0x11B); } // effect 0x14; standable → effect 6, panel type 6 (grass), sound 0x11B
        return false; } });
    }
  },
  // WuNote (AI 26, attack list 0x810CFDC): raises a statue of itself (HP 1) on the front panel of MegaMan's area in each row,
  // then swaps into the statue in MegaMan's row and strikes the panel ahead, then the one after; then it goes home, waits and
  // warps to another panel of its area in his row. Statues that are broken are raised again.
  WuNote(e, api) {
    const P = AI.WuNote, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.posts = [null, null, null]; e.phase = 4; e.think = 40; } // state 0: 40 frames
    if (e.hp <= 0) { for (const c of e.posts) if (c) c.hp = 0; return; } // hook 0x810D008: deleted → the statues go
    for (let r = 0; r < 3; r++) if (e.posts[r] && e.posts[r].hp <= 0) e.posts[r] = null;
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'raise': { const t = e.stateT - 1; // attack 8 0x810CC90: animation 1, then 2 for 20 frames; the statues 10 before the end
        if (t === 0) setAnim(e, 'summon'); if (t === 12) setAnim(e, 'summoning');
        if (t === 22) for (let r = 0; r < 3; r++) if (!e.posts[r]) post(r);
        if (t >= 32) { setAnim(e, 'idle'); e.phase = 0xc; go(e, 'idle', null); e.think = 7; } return; }
      case 'strike': return strike();
      case 'move': { const t = e.stateT - 1;
        if (t === 0) fx(api, e, 'warp', e.dest[0], e.dest[1]);
        if (t === 3) { fx(api, e, 'boom', e.x, e.y); [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; }
        if (t >= 6) { e.phase = 4; go(e, 'idle', null); e.think = 5; } return; }
    }
    function decide() { // decision 0x810D028
      if (e.phase === 4) return go(e, 'raise', null);
      if (e.phase === 0xc) { if (dazed(e)) { e.phase = 0x10; e.think = pv(P.wait, v); return; } return go(e, 'strike', null); }
      if (e.phase === 0x10) { e.phase = 0x14; e.think = 1; return; } // after the wait (state 0x10)
      if (e.phase === 0x14) { // attack 10 0x810D0F4: the generic move to a random free panel of its area in MegaMan's row (0x810D12A)
        const l = []; for (let x = 0; x <= 5; x++) if (api.side(x, p.y) === 'e' && standable(s, x, p.y) && !api.at(x, p.y)) l.push([x, p.y]);
        e.dest = pick(api, l) || [e.x, e.y]; return go(e, 'move', null); }
    }
    function post(r) { // 0x810CD32: the first panel from it that is not its area, in row r, if free; else the one behind it; t3 0x84
      let x = e.x; while (x >= 0 && api.side(x, r) === 'e') x--;
      const ok = (cx) => cx >= 0 && cx <= 5 && standable(s, cx, r) && !api.at(cx, r) && !(p.x === cx && p.y === r);
      const cx = ok(x) ? x : ok(x + 1) ? x + 1 : -1; if (cx < 0) return;
      e.posts[r] = api.addEnemy({ kind: 'coil', family: 'WuNoteStatue', name: '', owner: e.id, sprite: e.sprite, anim: 'statueIn', palette: e.palette, state: 'idle', stateT: 0, animT: 0, flip: true, z: 0,
        x: cx, y: r, drawX: cx, drawY: r, hp: 1, maxHp: 1, stepFn(c) { if (e.hp <= 0) { c.hp = 0; return false; } if (c.stateT === 21) { c.anim = 'statue'; c.animT = 0; } return c.hp > 0; } }); // sprite 4/0x1A animation 4, then 5; sound 0x11B
    }
    function strike() { // attack 9 0x810CD88
      const t = e.stateT - 1, d = pv(P.damage, v);
      if (t === 0) setAnim(e, 'vanish');
      if (t === 23) { // the statue in MegaMan's row, else row 2's, else one at random; none → out
        const have = [0, 1, 2].filter(r => e.posts[r]); let r = e.posts[p.y] ? p.y : null;
        if (r === null) { if (!have.length) { setAnim(e, 'idle'); e.phase = 0x10; go(e, 'idle', null); e.think = pv(P.wait, v); return; } r = e.posts[1] ? 1 : pick(api, have); }
        e.used = e.posts[r]; e.used.hidden = true; e.used.airborne = true; e.home = [e.x, e.y]; [e.x, e.y] = [e.used.x, e.used.y]; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'ready'); }
      const S = 23 + 1;
      if (t >= S && t < S + 40 && !((S + 40 - t) & 4)) (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.lit = [[e.x - 1, e.y], [e.x - 2, e.y]].filter(([x]) => x >= 0); return h.t < 1; } }); // region 2 (0x8104A64)
      if (t === S + 35) e.counterT = 20;
      if (t === S + 40) { setAnim(e, 'strike'); hit(e.x - 1, e.y, 40, d); snd(api, 0x125); } // sound 0x125 (0x810CEFE)
      if (t === S + 48) hit(e.x - 2, e.y, 31, d);
      if (t === S + 80) setAnim(e, 'ready');
      if (t === S + 86) { setAnim(e, 'back'); [e.x, e.y] = e.home; e.drawX = e.x; e.drawY = e.y; if (e.used && e.used.hp > 0) { e.used.hidden = false; e.used.airborne = false; } e.used = null; }
      if (t >= S + 86 + 16) { setAnim(e, 'idle'); e.phase = 0x10; go(e, 'idle', null); e.think = pv(P.wait, v); }
    }
    function hit(x, y, n, d) { if (x < 0) return; let done = false; // 0x810CFA0: t3 0x3 record 0x04050401 (region 1) staying n frames
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { if (!done && p.x === x && p.y === y && p.invuln <= 0) { done = true; api.hitPlayerCells([[x, y]], d, { element: 'wood' }); } return h.t < n; } }); }
  },
  // Cactikil (AI 25, attack list 0x810C9E8): waits, then crouches and bounces down its row a panel a hop, hitting what it lands
  // on, until the next panel is off the field or blocked; then it drops back onto its home panel from above.
  Cactikil(e, api) {
    const P = AI.Cactikil, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.think = 1; } // state 0: its start count (AIData +0x88), then state 4
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; if (e.waited) { e.waited = false; return go(e, 'hop', null); }
        e.waited = true; e.think = P.wait.value[v * 2 + Math.floor(api.rng() * 2)]; return; // state 4 0x810CAF4 → state 8
      case 'hop': return hop();
    }
    function hop() { // attack 7 0x810C784
      const t = e.stateT - 1, H = e.H;
      if (t === 0) { setAnim(e, 'crouch'); e.counterT = 20; const k = dazed(e) ? 2 : 1;
        e.H = { sp: pv(P.speed, v) / k, g: pv(P.gravity, v) / k, home: [e.x, e.y], phase: 'crouch', hit: new Set() }; return; }
      if (H.phase === 'crouch') { if (t < 20) return; snd(api, 0xF5); // 20 frames, then sound 0xF5, animation 2; a 6-frame lead-in a panel ahead
        setAnim(e, 'jump'); H.phase = 'lead'; H.k = 0; H.fx = e.x; H.per = Math.max(1, Math.floor(40 / H.sp) - 1);
        H.vz0 = -H.g * H.per / 2; return; } // math_getThrowSpeeds: up and down again in one panel's time
      if (H.phase === 'lead') { H.k++; if (H.k === 2) { setAnim(e, 'spin'); e.z = 12; } H.fx -= 1 / 6; e.drawX = H.fx;
        if (H.k >= 6) { H.phase = 'bounce'; H.k = 0; H.vz = H.vz0; land(); } return; }
      if (H.phase === 'bounce') { H.k++; H.fx -= H.sp / 40; e.drawX = H.fx; e.z = Math.max(0, (e.z || 0) + H.vz); H.vz += H.g; // sound 0xF6 each landing
        if (H.k >= H.per) { H.k = 0; H.vz = H.vz0; e.z = 0; land(); } else body(); return; }
      if (H.phase === 'home') { H.k++; if (H.k === 1) { fx(api, e, 'boom', Math.round(H.fx), e.y); [e.x, e.y] = H.home; e.drawX = e.x; e.drawY = e.y; e.z = 160; e.airborne = true; setAnim(e, 'drop'); H.vz = 0; }
        if (H.k > 20) { e.z -= H.vz; H.vz += 0.28; if (e.z < 16) { e.z = 0; e.airborne = false; setAnim(e, 'idle'); H.phase = 'rest'; H.k = 0; } } return; } // 0x810C96A
      if (H.phase === 'rest') { if (++H.k >= 20) { e.H = null; go(e, 'idle', null); e.think = 1; } }
    }
    function land() { snd(api, 0xF6); const x = Math.round(e.H.fx); // 0x810C8E8: the panel standable and free of objects (0x10 / 0x3800000) → on; else home
      if (x < 0 || x > 5 || !standable(s, x, e.y) || (api.at(x, e.y) && api.at(x, e.y) !== e)) { e.H.phase = 'home'; e.H.k = 0; return; }
      e.x = x; body(); }
    function body() { const x = Math.round(e.H.fx); if (p.x === x && p.y === e.y && (e.z || 0) < 24 && !e.H.hit.has(x)) { e.H.hit.add(x); api.hitPlayerAt(x, e.y, e.damage, { element: 'wood' }); } }
  },
  // Eleogre (AI 24, attack list 0x810C4B0): steps about its area 3 times (sideways 1 in 3, else up or down; a 60-frame rest every
  // third step), then (one Eleogre at a time) charges, marking MegaMan's column, and brings lightning down the whole column for
  // 100 frames.
  Eleogre(e, api) {
    const P = AI.Eleogre, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.steps = 0; e.k8 = 0; e.think = 90; } // state 0 0x810C500
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'move': { const t = e.stateT, n = e.moveN, f = Math.min(1, t / n); e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * f; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * f;
        if (t === Math.ceil(n / 2)) [e.x, e.y] = e.dest;
        if (t >= n) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; rest(); } return; }
      case 'bolt': return bolt();
    }
    function free(x, y) { return x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y); }
    function rest() { e.k8 = (e.k8 + 1) % 3; go(e, 'idle', null); e.think = e.k8 === 0 && e.steps !== 3 ? 60 : 1; } // state 0xC 0x810C5EC
    function decide() {
      if (e.steps >= 3) { // state 8 0x810C580: no other Eleogre attacking; Blind / Confused: only RNG & 1
        if (s.enemies.some(o => o !== e && o.hp > 0 && o.family === 'Eleogre' && o.attacking) || (dazed(e) && api.rng() < 0.5)) { e.think = 1; return; }
        e.steps = 0; e.k8 = 0; e.attacking = true; return go(e, 'bolt', null);
      }
      let d = null; // 0x810C616: 1 in 3 a step along the row (forward, turning at the ends), else a free panel above / below (region 5)
      if (Math.floor(api.rng() * 3) === 0) { const x = e.x === 0 ? 1 : e.x === 5 ? 4 : e.x - 1; if (free(x, e.y)) d = [x, e.y]; }
      if (!d) d = pick(api, [[e.x, e.y - 1], [e.x, e.y + 1]].filter(([x, y]) => free(x, y)));
      e.steps++;
      if (!d) { rest(); return; }
      e.from = [e.x, e.y]; e.dest = d; e.moveN = pv(P.slide, v); go(e, 'move', null);
    }
    function bolt() { // attack 8 0x810C1C8
      const t = e.stateT - 1, C = pv(P.charge, v);
      if (t === 0) { e.col = Math.max(0, Math.min(5, p.x)); setAnim(e, 'charge'); }
      if (t < C) { if (!((C - t) & 4)) (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.lit = [[e.col, 0], [e.col, 1], [e.col, 2]]; return h.t < 1; } });
        if (t === C - 15) e.counterT = 20; return; }
      if (t === C) { const rows = [0, 2, 1]; // 0x810C2D2: rows 1, 3, 2 (every row is in the field)
        setAnim(e, 'strike'); snd(api, 0xBA); for (const y of rows) strike(e.col, y, y === 1 ? 'bolt2' : 'bolt'); } // sound 0xBA; t3 0x6F types 0 / 1, 100 frames
      if (t === C + 30 + 70) setAnim(e, 'idle');
      if (t >= C + 30 + 70 + 90) { e.attacking = false; go(e, 'idle', null); e.think = 1; }
    }
    function strike(x, y, seq) { const d = pv(P.damage, v); let armed = 0;
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) {
        h.draw = { key: 'bn5flash', seq, x, y, z: 0 };
        if (h.t >= armed && p.x === x && p.y === y && p.invuln <= 0) { api.hitPlayerCells([[x, y]], d, { element: 'elec' }); armed = h.t + 30; } // off for 30 frames after a hit
        return h.t < 100; } }); }
  },
  // Flashy (AI 23, attack list 0x810BF64): warps about its area 9 times, faster each time; then (one Flashy at a time) it warps in
  // front of MegaMan, marks the 4 panels round it and flashes them (paralysing, elec); the higher versions then mark and flash the
  // 4 diagonal panels too. Then it warps home.
  Flashy(e, api) {
    const P = AI.Flashy, s = api.s, p = s.player, v = e.variant;
    const PLUS = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]], X = [[0, 0], [1, -1], [-1, 1], [1, 1], [-1, -1]];
    if (!e.init) { e.init = true; e.moves = 9; e.k = 0; e.think = 70; } // state 0 0x810BFAC
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'move': { const t = e.stateT - 1; // generic move 0x8104CC0: effects 0x15 / 0x14, 3 frames each
        if (t === 0) fx(api, e, 'warp', e.dest[0], e.dest[1]);
        if (t === 3) { fx(api, e, 'boom', e.x, e.y); [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; }
        if (t >= 6) { go(e, 'idle', null); e.think = e.wait; } return; }
      case 'flash': return flash();
    }
    function decide() { // state 4 0x810C018
      if (e.moves > 0) { e.moves--; e.wait = P.waits.value[v >> 1][e.k++] * (dazed(e) ? 2 : 1);
        const d = pick(api, freeOwn(api, e)); if (!d) { e.think = e.wait; return; } e.dest = d; return go(e, 'move', null); } // 0x8012A29: a random panel of its area
      if (s.enemies.some(o => o !== e && o.hp > 0 && o.family === 'Flashy' && o.attacking)) { e.think = 1; return; } // 0x8104A34 ids 0x85–0x8A
      e.attacking = true; e.moves = 9; e.k = 0; go(e, 'flash', null);
    }
    function lit(cells) { (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.lit = cells; return h.t < 1; } }); }
    function ring(offs) { return offs.map(([dx, dy]) => [e.x + dx, e.y + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2); }
    function flash() { // attack 9 0x810BC60
      const t = e.stateT - 1, A = pv(P.hold, v), B = pv(P.hold2, v), F = e.F;
      if (t === 0) { e.home = [e.x, e.y]; e.dest = target(); e.F = { a: 6 + 30, b: 6 + 30 + A, c: B ? 6 + 30 + A + 30 : -1, d: B ? 6 + 30 + A + 30 + B : 6 + 30 + A };
        fx(api, e, 'warp', e.dest[0], e.dest[1]); return; }
      if (t === 3) { fx(api, e, 'boom', e.x, e.y); [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; }
      if (t >= 6 && t < F.a && !((F.a - t) & 4)) lit(ring(PLUS)); // region 9, every other 4 frames (0x8104A64)
      if (t === F.a - 5) e.counterT = 20;
      if (t === F.a) { setAnim(e, 'flash'); snd(api, 0xBA); burst([[0, -1], [0, 1], [1, 0], [-1, 0]], A); } // region 10, sound 0xBA (0x810BF1A)
      if (t === F.b) setAnim(e, 'idle');
      if (B) { if (t > F.b && t < F.c && !((F.c - t) & 4)) lit(ring(X)); // region 11
        if (t === F.c) { setAnim(e, 'flash'); burst([[1, -1], [-1, 1], [1, 1], [-1, -1]], B); } // region 12
        if (t === F.d) setAnim(e, 'idle'); }
      const R = F.d, back = dazed(e) ? 60 : 20; // 0x810BDE8: effect 0x15 at home 3 before the end, 0x14 at the end
      if (t === R + back - 3) fx(api, e, 'warp', e.home[0], e.home[1]);
      if (t >= R + back) { fx(api, e, 'boom', e.x, e.y); [e.x, e.y] = e.home; e.drawX = e.x; e.drawY = e.y; e.attacking = false; go(e, 'idle', null); e.think = 70; }
    }
    function target() { // 0x810BE64: the panel in front of MegaMan, else one above / below him (region 5), else its own
      const fx0 = p.x + 1; if (fx0 <= 5 && standable(s, fx0, p.y) && !api.at(fx0, p.y)) return [fx0, p.y];
      const l = [[p.x, p.y - 1], [p.x, p.y + 1]].filter(([x, y]) => y >= 0 && y <= 2 && standable(s, x, y) && !api.at(x, y));
      return pick(api, l) || [e.x, e.y];
    }
    function burst(offs, n) { // t3 0x6F type 2 (0x80D3A68, sprite 0x10/0x3E): n frames on the panel, jittering, status 0x10 (paralysis)
      const d = pv(P.damage, v);
      for (const [x, y] of ring(offs)) { let hit = false, jx = 0, jy = 0;
        (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) {
          if (!(h.t % 2)) { jx = (Math.floor(api.rng() * 30) - 15) / 40; jy = (Math.floor(api.rng() * 16) - 8) / 24; }
          h.draw = { key: 'bn5flash', seq: 'flash', x: x + jx, y: y + jy, z: 0 };
          if (!hit && p.x === x && p.y === y && p.invuln <= 0) { hit = true; api.hitPlayerCells([[x, y]], d, { element: 'elec', status: 0x10 }); }
          return h.t < n; } }); }
    }
  },
  // Marina (AI 22, attack list 0x810B8BC): bobs up and down its column 2–4 times (a step sideways every third round), then (at
  // most 3 out for the family) lets go a mine (t3 0x8F, HP 1) that drifts diagonally across the field, bouncing off the top and
  // bottom rows. A mine that meets MegaMan hits him and, 20 frames later, bursts into a shot along the row.
  Marina(e, api) {
    const P = AI.Marina, s = api.s, p = s.player, v = e.variant, M = P.mine.value;
    if (!e.init) { e.init = true; e.mines = 0; e.rounds = 0; e.phase = 0; e.think = 40; // state 0 0x810B970
      e.vdir = e.y === 2 ? 0 : e.y === 0 ? 1 : Math.floor(api.rng() * 2); e.hdir = Math.floor(api.rng() * 2); }
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'move': { const t = e.stateT, n = e.moveN, f = Math.min(1, t / n); e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * f; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * f;
        if (t === Math.ceil(n / 2)) [e.x, e.y] = e.dest;
        if (t >= n) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; e.ok = true; after(); } return; }
      case 'mine': { if (e.stateT === 10) e.counterT = 20; // attack 9 0x810B828: 10 frames (counter window 20)
        if (e.stateT === 10) { if (e.mines >= 3 || !standable(s, e.x - 1, e.y) || api.at(e.x - 1, e.y)) { e.think = 30; } else { mine(); e.think = pv(P.after, v); } go(e, 'idle', null); e.phase = 4; e.first = true; } return; }
    }
    function free(x, y) { return x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y); }
    function vstep() { let d = e.vdir; if (!free(e.x, e.y + (d ? 1 : -1))) d ^= 1; e.vdir = d; const y = e.y + (d ? 1 : -1); return free(e.x, y) ? [e.x, y] : null; } // 0x810BADA
    function hstep() { let d = e.hdir; if (!free(e.x + (d ? 1 : -1), e.y)) d ^= 1; e.hdir = d; const x = e.x + (d ? 1 : -1); return free(x, e.y) ? [x, e.y] : null; } // 0x810BB16
    function slide(d) { e.ok = false; e.from = [e.x, e.y]; e.dest = d; e.moveN = pv(P.slide, v) * (dazed(e) ? 2 : 1); go(e, 'move', null); }
    function after() { if (--e.left <= 0) { e.phase = 0xc; go(e, 'idle', null); e.think = 10; return; } go(e, 'idle', null); e.think = 1; } // state 0xC: 10 frames, then state 8
    function decide() { // decision 0x810B948
      if (e.phase === 0xc) { e.rounds++; if (dazed(e)) { e.phase = 4; e.first = true; e.think = 1; return; } return go(e, 'mine', null); } // state 8 0x810BA68
      if (e.phase === 0 || e.first !== false) { e.phase = 4; e.first = false; // state 4, first time: 2–4 bobs, not the last count
        let n = 2 + Math.floor(api.rng() * 3); if (n === e.lastN) { n--; if (n < 2) n = 4; } e.left = n; e.lastN = n;
        if (e.rounds >= 2) { e.left = n + 1; e.rounds = 0; const d = hstep(); if (d) return slide(d); e.rounds = 1; e.think = 1; e.left--; return; }
      } else if (!e.ok) { e.think = 90; if (--e.left <= 0) { e.phase = 0xc; e.think = 10; } return; }
      const d = vstep(); if (d) return slide(d);
      e.think = 90; if (--e.left <= 0) { e.phase = 0xc; e.think = 10; }
    }
    function mine() { // t3 0x8F (0x80D86BA → 0x80D8484, sprite 0x10/0x41, HP 1): 15 frames, then a panel a step (50 frames) diagonally, bouncing off rows 0 / 2
      const d = pv(P.damage, v), n = M.step, sx = e.x - 1; let vy = e.y === 2 ? -1 : e.y === 0 ? 1 : (api.rng() < 0.5 ? -1 : 1);
      e.mines++; snd(api, 0x123); // 0x80D8572
      const m = api.addEnemy({ kind: 'coil', family: 'MarinaMine', name: '', owner: e.id, sprite: 'bn5marinamine', anim: 'thrown', palette: 0, state: 'idle', stateT: 0, animT: 0, flip: true, z: 0,
        x: sx, y: e.y, drawX: sx, drawY: e.y, hp: 1, maxHp: 1, stepFn(c) {
          const t = c.stateT; if (c.hp <= 0) { e.mines--; snd(api, 0x124); return false; } // shot: gone (sound 0x124)
          if (c.caught != null) { if (t - c.caught >= 20) { burst(c); e.mines--; c.hp = 0; return false; } return true; }
          if (t === 10) c.anim = 'drift';
          if (t < 15) return true;
          const k = (t - 15) % n, i = Math.floor((t - 15) / n);
          if (k === 0) { c.from = [c.x, c.y]; c.to = [c.x - 1, c.y + vy]; if (c.to[0] < 0 || c.to[1] < 0 || c.to[1] > 2) { e.mines--; return false; } }
          const f = (k + 1) / n; c.drawX = c.from[0] + (c.to[0] - c.from[0]) * f; c.drawY = c.from[1] + (c.to[1] - c.from[1]) * f;
          if (k + 1 === Math.floor(n / 2)) [c.x, c.y] = c.to;
          if (k + 1 === n) { [c.x, c.y] = c.to; if (c.y !== 1) vy = -vy; } // off the top or bottom row it turns back
          if (!standable(s, c.x, c.y)) { e.mines--; return false; }
          if (p.x === c.x && p.y === c.y && p.invuln <= 0) { api.hitPlayerCells([[c.x, c.y]], d, { element: 'aqua' }); c.caught = t; c.anim = 'caught'; c.animT = 0; snd(api, 0x124); } // sound 0x124, animation 1, 20 frames
          void i; return true; } });
      void m;
    }
    function burst(c) { // 0x80C5EE6: t3 0xB record 7–10 (sprite 0x10/0x41 animation 2), forward at 4 / 4 / 5.5 / 7 px a frame, up to 8 panels
      const d = pv(P.damage, v), sp = M.shot[Math.min(3, Math.max(0, M.type[v] - 7))] / 40, y = c.y; let fx0 = c.x; const hit = new Set(); let n = 0;
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { fx0 -= sp; const x = Math.round(fx0); if (x < 0 || n > 8) return false;
        h.draw = { key: 'bn5marinamine', seq: 'shot', x: fx0, y, z: 8, flip: true };
        if (!hit.has(x)) { hit.add(x); n++; if (p.x === x && p.y === y) api.hitPlayerCells([[x, y]], d, { element: 'aqua' }); }
        return true; } });
    }
  },
  // Whirly (AI 21, attack list 0x810B4D8): drifts about its area, a step up or down then a step sideways. Every 240–160 frames it
  // sinks, appears as a whirlpool at the front of its area in the top or bottom row and spins into MegaMan's area: along the row
  // to his column, across the column, then back toward its side, hitting what it touches; then it warps home.
  Whirly(e, api) {
    const P = AI.Whirly, s = api.s, p = s.player, v = e.variant, D = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    if (!e.init) { e.init = true; e.vdir = Math.floor(api.rng() * 2); e.hdir = 2 + Math.floor(api.rng() * 2); e.c = 0; e.last = 2; e.think = 1; } // attack list entry 1 0x810B500
    if (e.state !== 'whirl') e.c++; // hook 0x810B5AC
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; if (useVirusChip(e, api)) { e.think = 1; return; } return decide(); // its chip first (0x810B6F6), if it has one and the time has come
      case 'move': { const t = e.stateT, n = e.moveN, f = Math.min(1, t / n); e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * f; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * f;
        if (t === Math.ceil(n / 2)) [e.x, e.y] = e.dest;
        if (t >= n) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'idle', null); e.think = 1; } return; }
      case 'whirl': return whirl();
    }
    function ownFree(x, y) { return x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y); }
    function decide() { // state 0 0x810B550
      if (e.c >= pv(P.every, v)) { e.c = 0; return go(e, 'whirl', null); } // (its chip, 0x810B6F0, not modelled)
      const flip = (d, a, b) => (api.rng() * 16 < 10 ? (d === a ? b : a) : d);
      let d;
      if (e.last >= 2) { d = flip(e.vdir, 0, 1); if (!ownFree(e.x + D[d][0], e.y + D[d][1])) d ^= 1; } // 0x810B5CE: 10 in 16 turn round, and turn when blocked
      else { d = flip(e.hdir, 2, 3); if (!ownFree(e.x + D[d][0], e.y + D[d][1])) d ^= 1; } // 0x810B610
      e.last = d; const x = e.x + D[d][0], y = e.y + D[d][1];
      if (!ownFree(x, y)) { e.think = 1; return; }
      if (d >= 2) e.hdir = d; else e.vdir = d;
      e.from = [e.x, e.y]; e.dest = [x, y]; e.moveN = pv(P.slide, v); go(e, 'move', null); // 0x810B652: a slide of the version's frames
    }
    function free(x, y) { return x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) !== 'e' && standable(s, x, y) && !api.at(x, y) && !s.enemies.some(o => o !== e && o.hp > 0 && o.family === 'Whirly' && o.tx === x && o.ty === y); } // 0x810B418, table 0x810B4BC
    function whirl() { // attack 9 0x810B084
      const t = e.stateT - 1, W = e.whirl;
      if (t === 0) { e.counterT = 20; e.home = [e.x, e.y]; e.whirl = { n: pv(P.step, v) * (dazed(e) ? 2 : 1), phase: 'start' }; return; }
      if (W.phase === 'start') {
        if (t === 13) setAnim(e, 'sink');
        if (t === 17) { let c = 5; while (c >= 0 && [0, 1, 2].every(y => api.side(c, y) === 'e')) c--; // 0x810B1B8: the first non-enemy column from the back, one on
          const opts = [0, 2].map(y => [c + 1, y]).filter(([x, y]) => x <= 5 && api.side(x, y) === 'e' && standable(s, x, y) && (!api.at(x, y) || api.at(x, y) === e) && !s.enemies.some(o => o !== e && o.family === 'Whirly' && o.tx === x && o.ty === y));
          W.start = pick(api, opts) || [e.x, e.y]; [e.tx, e.ty] = W.start; if (W.start[0] !== e.x || W.start[1] !== e.y) fx(api, e, 'warp', W.start[0], W.start[1]); }
        if (t === 20) { if (W.start[0] !== e.x || W.start[1] !== e.y) fx(api, e, 'boom', e.x, e.y);
          [e.x, e.y] = W.start; e.drawX = e.x; e.drawY = e.y; e.sprite0 = e.sprite; e.sprite = 'bn5whirlpool'; setAnim(e, 'spin'); snd(api, 0xF4); // sound 0xF4
          W.phase = 'wait'; W.k = 10; W.d = 0; W.hit = new Set(); }
        return;
      }
      if (W.phase === 'wait') { if (--W.k <= 0) next(); return; }
      if (W.phase === 'pause') { if (--W.k <= 0) go2(); return; }
      if (W.phase === 'go') { W.k++; const f = Math.min(1, W.k / W.n); e.drawX = W.from[0] + (W.to[0] - W.from[0]) * f; e.drawY = W.from[1] + (W.to[1] - W.from[1]) * f;
        if (W.k === Math.ceil(W.n / 2)) { if (!free(...W.to)) { W.phase = 'home'; W.k = 0; return; } [e.x, e.y] = W.to; }
        body();
        if (W.k >= W.n) { [e.x, e.y] = W.to; e.drawX = e.x; e.drawY = e.y; next(); } return; }
      if (W.phase === 'home') { W.k++; e.hidden = W.k > 3; // 0x810B376: effect 0x15 at home, 3 frames, effect 0x14, home
        if (W.k === 1) fx(api, e, 'warp', e.home[0], e.home[1]);
        if (W.k === 3) { fx(api, e, 'boom', e.x, e.y); [e.x, e.y] = e.home; e.drawX = e.x; e.drawY = e.y; e.hidden = false; e.sprite = e.sprite0; setAnim(e, 'rise'); e.tx = e.ty = undefined; }
        if (W.k >= 3 + 8) { setAnim(e, 'idle'); e.c = 0; go(e, 'idle', null); e.think = 1; } }
    }
    function body() { if (p.x === e.x && p.y === e.y && !e.whirl.hit.has(e.x + ',' + e.y)) { e.whirl.hit.add(e.x + ',' + e.y); api.hitPlayerAt(e.x, e.y, e.damage, { element: 'aqua' }); } }
    function next() { // 0x810B2DC: forward while short of MegaMan's column and clear; then across (up from the bottom row, else down); blocked → back
      const W = e.whirl; let d = W.d;
      if (d === 0) { if (!(e.x > p.x && free(e.x - 1, e.y))) d = e.y === 2 ? 1 : 2; }
      if (d === 1 && !free(e.x, e.y - 1)) d = 3;
      if (d === 2 && !free(e.x, e.y + 1)) d = 3;
      const step = [[-1, 0], [0, -1], [0, 1], [1, 0]][d]; W.to = [e.x + step[0], e.y + step[1]]; [e.tx, e.ty] = W.to; W.from = [e.x, e.y];
      if (d !== W.d) { W.d = d; W.phase = 'pause'; W.k = 6; return; } // a 6-frame pause on a turn
      go2();
    }
    function go2() { const W = e.whirl; W.phase = 'go'; W.k = 0; }
  },
  // Draggin (AI 20, attack list 0x810ADF0): warps about its area twice, then (one Draggin at a time) marks MegaMan's panel and a
  // free panel beside it, breathes a flame onto the panel beside him and, 10 frames later, onto his panel. Flames stay 60 frames.
  Draggin(e, api) {
    const P = AI.Draggin, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.moves = 3; e.think = 1; } // state 0 0x810AE3C (its chip, 0x810AEEA: src/battle/viruschips4.mjs)
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; if (useVirusChip(e, api)) { e.think = 1; return; } return decide(); // its chip first (0x810AEF0), if it has one and the time has come
      case 'move': { const t = e.stateT - 1; // generic move 0x8104CC0: effects 0x15 / 0x14, 3 frames each
        if (t === 0) fx(api, e, 'warp', e.dest[0], e.dest[1]);
        if (t === 3) { fx(api, e, 'boom', e.x, e.y); [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; }
        if (t >= 6) { go(e, 'idle', null); e.think = pv(P.wait, v); } return; }
      case 'breathe': return breathe();
    }
    function decide() { // state 4 0x810AE58
      if (--e.moves <= 0) { e.moves = 1;
        if (!s.enemies.some(o => o !== e && o.hp > 0 && o.family === 'Draggin' && o.attacking)) { e.attacking = true; return go(e, 'breathe', null); } } // 0x8104A34 ids 0x73–0x78
      const d = pick(api, freeOwn(api, e)); if (!d) { e.think = pv(P.wait, v); return; } // 0x810AF30 (0x8012FC4)
      e.dest = d; go(e, 'move', null);
    }
    function breathe() { // attack 9 0x810ABF8
      const t = e.stateT - 1;
      if (t === 0) { setAnim(e, 'inhale'); e.moves = 3;
        if (dazed(e)) { const l = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && standable(s, x, y)) l.push([x, y]); e.tgt = pick(api, l) || [p.x, p.y]; }
        else e.tgt = [p.x, p.y];
        const [tx, ty] = e.tgt; e.side = [[0, -1], [0, 1], [1, 0], [-1, 0]].map(([dx, dy]) => [tx - dx, ty + dy]) // region 10 (table 0x80162A4) facing its way
          .find(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(s, x, y) && !api.at(x, y) && !(x === p.x && y === p.y)) || null; }
      if (!e.side) { if (t === 20) setAnim(e, 'idle'); if (t >= 20 + 60) done(); return; } // none: 60 frames
      const F = 20; // 20 frames, then 30 marking (MegaMan's panel too from 20 left; counter window 20 at 5 left)
      if (t >= F && t < F + 30) { if (!((F + 30 - t) & 4)) mark(e.side); if (F + 30 - t <= 20 && !((F + 30 - t) & 4)) mark(e.tgt); }
      if (t === F + 25) e.counterT = 20;
      if (t === F + 30) { setAnim(e, 'breathe'); flame(e.side); snd(api, 0xF7); } // sound 0xF7 (0x810ACFE)
      if (t > F + 30 && t < F + 40 && !((F + 40 - t) & 4)) mark(e.tgt);
      if (t === F + 40) flame(e.tgt);
      if (t >= F + 40 + 45) { setAnim(e, 'idle'); done(); }
    }
    function done() { e.attacking = false; go(e, 'idle', null); e.think = 1; }
    function mark(c) { (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.lit = [c]; return h.t < 1; } }); } // object_highlightPanel
    function flame([x, y]) { // t3 0x87 (0x80D7272 → 0x80D7188, sprite 0x10/0x40): 60 frames on the panel, hitting once (region 1)
      const d = pv(P.damage, v); let hit = false;
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) {
        h.draw = { key: 'bn5dragfire', seq: h.t < 8 ? 'rise' : h.t < 51 ? 'burn' : 'fall', t: h.t < 8 ? h.t : h.t < 51 ? h.t - 8 : h.t - 51, x, y, z: 0 };
        if (!hit && p.x === x && p.y === y && p.invuln <= 0) { hit = true; api.hitPlayerCells([[x, y]], d, { element: 'fire' }); }
        return h.t < 60; } });
    }
  },
  // Skarab (AI 18, attack list 0x810A1C8): sinks and rises onto a panel beside it. Every 120–60 frames with none out, it sends a
  // bone (t3 0xC1) that creeps panel by panel toward MegaMan and hits him on contact. A hit of 10 or more makes it fall apart
  // for 180 frames (no collision; its bone goes too).
  Skarab(e, api) {
    const P = AI.Skarab, s = api.s, p = s.player, v = e.variant, C = P.bone.value;
    if (!e.init) { e.init = true; e.count = 120; e.lastHp = e.hp; e.think = 60; } // 0x810A1F4; state 0: 60 frames (attack 7)
    if (e.state !== 'collapse' && e.lastHp - e.hp >= 10) e.broken = true; // hook 0x810A200
    e.lastHp = e.hp;
    if (!e.bug && e.state !== 'collapse') e.count++;
    if (e.broken && e.state !== 'collapse') { e.hidden = false; go(e, 'collapse', null); }
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; if (useVirusChip(e, api)) { e.think = 1; return; } return decide(); // its chip first (0x810A36E), if it has one and the time has come
      case 'move': { const t = e.stateT - 1; // generic move 0x8104CC0: animation 1 for 13 (effect 0x15 at the target 3 before its end), effect 0x14, animation 2 for 13, the wait
        if (t === 0) setAnim(e, 'sink');
        if (t === 10) fx(api, e, 'warp', e.dest[0], e.dest[1]);
        if (t === 13) { fx(api, e, 'boom', e.x, e.y); [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'rise'); }
        if (t === 26) { setAnim(e, 'idle'); go(e, 'idle', null); e.think = e.wait; } return; }
      case 'throw': { const t = e.stateT - 1; if (t === 8) snd(api, 0xB7); // attack 10 0x810A13A: not while Blind / Confused; animation 3, counter window 20; 40 frames, the bone 8 in (sound 0xB7)
        if (t === 0) { if (dazed(e)) { go(e, 'idle', null); e.think = 1; return; } setAnim(e, 'throw'); e.counterT = 20; }
        if (t === 8) bone();
        if (t >= 40) { setAnim(e, 'idle'); go(e, 'idle', null); e.think = 1; } return; }
      case 'collapse': { const t = e.stateT - 1; // attack 9 0x810A0E8: animation 4, no collision, 180 frames; animation 5 at 17 left
        if (t === 0) { setAnim(e, 'collapse'); e.airborne = true; e.bug = null; }
        if (t === 180 - 17) setAnim(e, 'rebuild');
        if (t >= 180) { e.airborne = false; e.broken = false; setAnim(e, 'idle'); go(e, 'idle', null); e.think = 1; } return; }
    }
    function decide() { // state 4 0x810A282
      if (e.count >= pv(P.every, v) && !e.bug) { e.count = 0; return go(e, 'throw', null); } // (its chip, 0x810A368, after 300 frames: src/battle/viruschips4.mjs)
      e.wait = pv(P.wait, v);
      const n = [[0, -1], [0, 1], [1, 0], [-1, 0]].map(([dx, dy]) => [e.x + dx, e.y + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y));
      const d = pick(api, n); if (!d) { e.think = e.wait; return; } // 0x810A39C: a random free panel of the 4 round it (0x8012C26, region 10)
      e.dest = d; go(e, 'move', null);
    }
    function bone() { // t3 0xC1 (0x80DECF4): on the panel ahead; waits, then moves a panel toward MegaMan (the longer way first), body hit
      const x0 = e.x - 1; if (x0 < 0 || !standable(s, x0, e.y)) return;
      const d = pv(P.damage, v), step = C.step[v], pause = C.pause[v], bug = { x: x0, y: e.y, fx: x0, fy: e.y };
      e.bug = bug; let t = 0, phase = 'wait', n = pause, from = null, to = null;
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) {
        if (e.bug !== bug || e.hp <= 0) return false; // its token cleared (Skarab fell apart) → gone
        t++;
        if (phase === 'wait' && t >= n) { const nx = next(); if (nx) { from = [bug.x, bug.y]; to = nx; phase = 'move'; t = 0; n = step; } else t = 0; }
        if (phase === 'move') { const f = Math.min(1, t / n); bug.fx = from[0] + (to[0] - from[0]) * f; bug.fy = from[1] + (to[1] - from[1]) * f;
          if (t === Math.ceil(n / 2)) [bug.x, bug.y] = to;
          if (t >= n) { [bug.x, bug.y] = to; phase = 'wait'; t = 0; n = pause; } }
        h.draw = { key: 'bn5skarabbug', seq: 'crawl', x: bug.fx, y: bug.fy, z: 0, pal: v, flip: true };
        if (p.x === bug.x && p.y === bug.y && p.invuln <= 0) { api.hitPlayerCells([[bug.x, bug.y]], d); fx(api, e, 'boom', bug.x, bug.y); e.bug = null; return false; }
        return true; } });
      function next() { // 0x80DEE8E: toward MegaMan's panel (0x80DEF5E), the axis with the larger gap first, then the other
        const tx = p.x, ty = p.y, dx = Math.abs(bug.x - tx), dy = Math.abs(bug.y - ty);
        const hx = bug.x + (tx > bug.x ? 1 : -1), hy = bug.y + (ty > bug.y ? 1 : -1);
        const okH = tx !== bug.x && hx >= 0 && hx <= 5 && standable(s, hx, bug.y), okV = ty !== bug.y && hy >= 0 && hy <= 2 && standable(s, bug.x, hy);
        if (dx >= dy) return okH ? [hx, bug.y] : okV ? [bug.x, hy] : null;
        return okV ? [bug.x, hy] : okH ? [hx, bug.y] : null;
      }
    }
  },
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
      snd(api, 0xF2);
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
        api.hitPlayerCells(ring, d, hitOpts); snd(api, 0xF3); return false; } }); // t3 0x3 record 0x0405FF10: region 0x10, the wave's status, sound 0xF3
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
      if (e.phase === 'rev') { if (t === 20) e.counterT = 20; if (t === 30) { setAnim(e, 'drill'); e.phase = 'row'; e.fx = e.x; } if (t === 0) snd(api, 0xF0); return; } // sound 0xF0 (0x81096C4)
      if (e.phase === 'row') { // sub 4: along the row (body collision 0x39) until the panel is off the field
        e.fx -= sp; e.drawX = e.fx; const x = Math.round(e.fx); if (x >= 0 && x !== e.x && !api.at(x, e.y)) e.x = x;
        if (x >= 0 && api.at(x, e.y) && api.at(x, e.y) !== e) { e.phase = 'home'; e.n = 0; return; } // 0x8109716: something in its way
        if (x >= 0) body(x, e.y);
        if (e.fx < -0.5) { e.hidden = true; setAnim(e, 'down'); e.phase = 'under'; e.n = 0; } return;
      }
      if (e.phase === 'under') { e.n++; // sub 8: 45 frames; 5 in, it picks MegaMan's column (0x810980C) and comes down it
        if (e.n === 5) { e.cx = Math.max(0, Math.min(5, p.x)); e.drawX = e.cx; }
        if (e.n === 45) { e.hidden = false; e.fy = -0.67; e.phase = 'col'; snd(api, 0xF1); } return; } // 16 px into the field, sound 0xF1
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
        if (t === n + 1) { sh.done = true; snd(api, 0xAE); } // reports to CanGard, sound 0xAE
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
        if (clear(x)) { e.tx = x; e.home = e.x; e.phase = 'dash'; e.think = 1; snd(api, 0xEF); return; } } // sound 0xEF
      let y = e.y + (e.dir ? 1 : -1); if (!free(e.x, y)) { e.dir ^= 1; y = e.y + (e.dir ? 1 : -1); } // 0x81089D8
      const then = { think: pv(P.wait, v), early: true }; // state 0xC: wait, cut short when MegaMan lines up (attack 7)
      if (!free(e.x, y)) { e.think = then.think; e.early = true; return; }
      slide(e.x, y, pv(P.speed, v), then);
    }
    function cut(k) { // 0x81087A4: effect 0x17 / 0x16 12 px up on the panel ahead, t3 0x3 there (record 0x0705FF02 / 04: region 2 / 4), sound 0xB0
      snd(api, 0xB0);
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
  // BomBoy (AI 12, attack list 0x8108444): warps to the back of its area and sets a bomb (t3 0x3E, HP 50) on the panel ahead.
  // 30 frames later it pushes it slowly through its area; when the panel ahead is MegaMan's it kicks it there and lights it: the
  // bomb flashes for 60 frames and blasts MegaMan's whole area unless shot first.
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
    function front() { // 0x81085D0 → 0x800B690: the first free panel of its own area from the back of its row (its own panel counts as free)
      for (let x = 5; x >= 0; x--) if (api.side(x, e.y) === 'e' && standable(s, x, e.y) && (!api.at(x, e.y) || api.at(x, e.y) === e)) return x;
      return e.x;
    }
    function moveTo(x, wait) { e.dest = [x, e.y]; e.after = wait; go(e, 'move', null); }
    function decide() { // decision 0x8108492
      const b = e.bomb && e.bomb.hp > 0 && !e.bomb.lit ? e.bomb : null;
      if (e.phase === 4) { // state 4: the bomb still next to it → attack 10, else back to the front, else wait
        if (b && b.x === e.x - 1) {
          const x = e.x - 1, own = x >= 0 && api.side(x, e.y) === 'e';
          if (!own) { light(b); setAnim(e, 'kick'); snd(api, 0x10F); e.kickT = 12; e.phase = 8; e.think = 12; return; } // 0x80CD1EA (sound 0x10F, 0x80CD066)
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
      snd(api, 0x112); // t3 0x3E 0x80CCED2
      e.bomb = api.addEnemy({ kind: 'coil', family: 'BomBoyBomb', name: '', owner: e.id, sprite: 'bn5bbomb', anim: 'bomb', palette: 0, state: 'idle', stateT: 0, animT: 0, flip: true, z: 0,
        x, y, drawX: x, drawY: y, hp: B.hp, maxHp: B.hp, damage: d, stepFn(c) {
          if (c.hp <= 0) { snd(api, 0x70); return false; } if (!c.lit) return true; // shot down: sound 0x70 (0x80CD0B8)
          c.fuse--; c.shade = (c.fuse & 4) ? { add: B.flash } : undefined;
          if (c.fuse <= 0) { blast(c); c.hp = 0; return false; } return true; } });
    }
    function light(b) { b.lit = true; b.fuse = B.fuse; e.bomb = null; }
    function blast(c) { // 0x80CCFDA type 0: sound 0xC3, t3 0x3 over the area the bomb is on (region 0x81 / 0x82), explosions there, a 30-frame shake
      snd(api, 0xC3); const side = api.side(c.x, c.y), cells = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === side) cells.push([x, y]);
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
      case 'idle': if (--e.think > 0) return; if (useVirusChip(e, api)) { e.think = 1; return; } return decide(); // its chip first (0x810811A), if it has one and the time has come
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
      snd(api, 0xA7); // 0x80CC876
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
      case 'idle': if (--e.think > 0) return; if (useVirusChip(e, api)) { e.think = 1; return; } return decide(); // its chip first (0x8106BF0), if it has one and the time has come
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
        if (t === T) { setAnim(e, 'bite'); snd(api, 0x122); } // 0x8106514: sound 0x122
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
      snd(api, 0x94); // t3 0x4B 0x80CEFC2
      e.bomb = api.addEnemy({ kind: 'coil', family: 'TimeBomb5', name: '', owner: e.id, sprite: 'bn5timebomb', anim: decoy ? 'decoy' : 'bomb', palette: 0, state: 'idle', stateT: 0, animT: 0, flash: 0, discharge: 0, flip: true, z: 0,
        x, y, drawX: x, drawY: y, hp, maxHp: hp, decoy: !!decoy, damage: d, stepFn(c) { c.shot = true; // ticks 0x80CF130–0x80CF184: sound 0xC1, 0xC1, 0xC2 (not a decoy)
          if (c.stateT === 60 || c.stateT === 120) snd(api, 0xC1); if (c.stateT === 180 && !c.decoy) snd(api, 0xC2);
          if (!c.decoy && c.stateT === R.count) { blast(c); c.hp = 0; return false; } return true; } });
    }
    function blast(c) { // 0x80CF2D6: the whole opposing area (region 0x81 / 0x82), sound 0xC3, a shake
      snd(api, 0xC3);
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
      case 'idle': if (--e.think > 0) return; if (useVirusChip(e, api)) { e.think = 1; return; } return decide(); // its chip first (0x8105F6A), if it has one and the time has come
      case 'slide': { const t = e.stateT, n = e.slideN, f = Math.min(1, t / n);
        e.drawY = e.from + (e.dest - e.from) * f; if (t === Math.ceil(n / 2)) e.y = e.dest;
        if (t >= n) { e.y = e.dest; e.drawY = e.y; setAnim(e, 'idle'); go(e, 'idle', null); e.think = 1; } return; }
      case 'fire': { const F = P.fire.value, t = e.stateT - 1;
        if (t === 0) { setAnim(e, 'fire'); e.counterT = 20; e.tx = p.x; e.ty = p.y; e.flight = F.flight[Math.min(5, Math.abs(e.tx - e.x))]; }
        if (t === 3) { bomb(); snd(api, 0xAE); } // 0x8105D9A: sound 0xAE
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
      case 'idle': if (--e.think > 0) return; if (useVirusChip(e, api)) { e.think = 1; return; } return decide(); // its chip first (0x8105B98), if it has one and the time has come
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
          snd(api, 0xC0);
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
