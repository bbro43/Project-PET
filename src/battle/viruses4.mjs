// BN4 virus families (data/bn4-viruses.mjs; AI read from the Red Sun ROM: each family is its own t1 object (its number in the
// data), whose step runs a state list through 0x8013C48 — entries 0–5 shared, 6 the decision, 7 on its attacks; sprite group 4,
// index from the data). Values and their sources are in data/rules.mjs AI (BN4 families). Families a newer game also has
// (Mettaur, Trumpy, Lark, BomBoy, WindBox) use the newer game's.
import BN4 from '../../data/bn4-viruses.mjs';
import { AI } from '../../data/rules.mjs';
import { standable, crackPanel, setPanel, panelAt } from './panels.mjs';
import { useVirusChip } from './viruschips4.mjs';

export const BN4_VIRUS_FAMILIES = ['VolGear', 'Gaia', 'Spikey', 'Shrimpy', 'Boomer', 'MagTect', 'Dharma', 'Kilby', 'Weather', 'Spidy', 'CirKill', 'Moloko', 'Walla', 'Elmperor'];
export const BN4_VIRUS_SPRITE = Object.fromEntries(Object.keys(BN4.families).map(f => [f, 'bn4' + f.toLowerCase()]));
const PAL = { VolGear: v => v, Gaia: v => v, Spikey: v => v, Shrimpy: v => v, Boomer: v => v, MagTect: v => v, Dharma: v => v, Kilby: v => v, Weather: v => v, Spidy: v => v, CirKill: v => v, Moloko: v => v, Walla: v => v, Elmperor: v => v }; // sprite_setPalette in each family's set-up
export const bn4Palette = (family, v) => (PAL[family] ? PAL[family](v) : v);

const setAnim = (e, anim) => { e.anim = anim; e.animT = 0; };
const go = (e, state, anim) => { e.state = state; e.stateT = 0; if (anim) setAnim(e, anim); };
const dazed = e => e.blind > 0 || e.confused > 0;
const pv = (param, v) => Array.isArray(param.value) ? param.value[v] : param.value;
const KIND = { grass: 1, ice: 2, lava: 3, poison: 4 }, KIND_PANEL = [null, 'grass', 'ice', 'lava', 'poison'];
const snd = (api, id) => api.sound(id, 'bn4'); // a BN4 sound effect at the frame its code plays it (src/ui/audio.mjs)
const pick = (api, l) => l.length ? l[Math.floor(api.rng() * l.length)] : null;
// BN4 warp effects t4 0 types 0x13–0x16 (sprite 0x14/0x0D animations 0–3), 4 frames
const warp = (api, e, seq, x, y, z = 8) => (api.s.spawning || api.s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.draw = { key: 'bn4warp', seq, x, y, z }; return h.t < 4; } });
const lit = (api, e, cells) => (api.s.spawning || api.s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.lit = cells; return h.t < 1; } });
// a splash after a hit (t3 0x3 record 0x0405FF01 for 22 frames on each panel of the list, along its direction)
const splash = (api, e, list, x, y, d, opts) => { const p = api.s.player;
  for (const [cx, cy] of list.map(([dx, dy]) => [x - dx, y + dy]).filter(([cx, cy]) => cx >= 0 && cx <= 5 && cy >= 0 && cy <= 2)) { let hit = false;
    (api.s.spawning || api.s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(g) { if (!hit && p.x === cx && p.y === cy && p.invuln <= 0) { hit = true; api.hitPlayerCells([[cx, cy]], d, opts); } return g.t < 22; } }); } };
const attacking = (s, e, fam) => s.enemies.some(o => o !== e && o.hp > 0 && o.family === fam && o.attacking);

export const BN4_VIRUS_BEHAVIOUR = {
  // Elmperor (t1 0x2E, 0x80C2790): a lamp that stands still and takes on the kind of panel it stands on (grass, ice, lava or
  // poison: its flame changes colour). One Elmperor at a time marks MegaMan's panel for 30 frames, then a pillar bursts out
  // of it; with a panel kind, the pillar turns that panel to the same kind.
  Elmperor(e, api) {
    const P = AI.Elmperor, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.think = 90; e.kind = 0; } // 0x80C28D4
    const k = KIND[panelAt(s, e.x, e.y)?.type] || 0; // 0x80C2922: flags 0x400 / 0x800 / 0x1000 / 0x100
    if (k !== e.kind) { e.kind = k; if (k) { flame(); snd(api, 0xFC); } } // state 9 0x80C2A50, sound 0xFC
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; if (attacking(s, e, 'Elmperor')) { e.think = 10; return; }
        e.attacking = true; e.tgt = [p.x, p.y]; go(e, 'mark', null); return;
      case 'mark': { const t = e.stateT; if (t === 10) e.counterT = 10; // 0x80C2998: 30 frames, his panel lit while bit 2 is clear
        if (!(30 - t & 4)) lit(api, e, [e.tgt]);
        if (t >= 30) go(e, 'pillar', 'attack'); return; }
      case 'pillar': { const t = e.stateT; if (t === 5) pillar(e.tgt[0], e.tgt[1]); // 0x80C29E4
        if (t >= 35) { setAnim(e, 'idle'); e.attacking = false; go(e, 'idle', null); e.think = pv(P.rest, v); } return; }
    }
    function pillar(x, y) { // t3 0x79 0x80DC678 (sound 0x9D)
      const d = pv(P.damage, v), kind = e.kind; let hit = false; snd(api, 0x9D);
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) {
        h.draw = { key: 'bn4elmpillar', seq: 'pillar', x, y, z: 0, pal: kind, flip: true };
        if (!hit && p.x === x && p.y === y && p.invuln <= 0) { hit = true; api.hitPlayerCells([[x, y]], d, {}); }
        if (h.t >= 30) { if (kind && panelAt(s, x, y) && standable(s, x, y)) setPanel(s, x, y, KIND_PANEL[kind]); return false; } // 0x80DC74C → 0x8009DC4
        return true; } });
    }
    function flame() { // t4 0x4C 0x80E74E0: sprite 0x10/0x37, palette kind − 1, following Elmperor's animation
      if (e.leafOn) return; e.leafOn = true;
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { if (e.hp <= 0 || !e.kind) { e.leafOn = false; return false; }
        h.draw = { key: 'bn4elmflame', seq: e.anim === 'attack' ? 'attack' : 'idle', x: e.drawX ?? e.x, y: e.drawY ?? e.y, z: 0.5, pal: e.kind - 1, flip: true, t: e.animT }; return true; } });
    }
  },
  // Walla (t1 0x25, 0x80BE888): stands still; whenever MegaMan is in its row it throws two balls one panel ahead — one into its
  // own row, one into the row below (from the top row) or above — which then roll down their rows, the first after 20 frames,
  // the second after 50. 140 frames later it can throw again.
  Walla(e, api) {
    const P = AI.Walla, s = api.s, p = s.player, v = e.variant;
    switch (e.state) {
      case 'idle': if (useVirusChip(e, api) || dazed(e) || p.y !== e.y) return; go(e, 'throw', 'throw'); snd(api, 0xB7); return; // 0x80BEAEA // 0x80BE970 (its chip first, 0x80BE9EE)
      case 'throw': { const t = e.stateT; // 0x80BEAD4, sound 0xB7
        if (t === 5) e.counterT = 10;
        if (t === 12) { balls(); snd(api, 0xC8); e.wait = 140; } // t3 0x3C start (0x80CDD28)
        if (t > 12) { if (e.wait === 80) setAnim(e, 'recover'); if (--e.wait < 0) { go(e, 'idle', 'idle'); } } return; }
    }
    function balls() { // t3 0x3C 0x80D4B04, twice (+0x100 for the second)
      const d = pv(P.damage, v), sp = pv(P.speed, v) / 40, x0 = e.x - 1;
      for (const k of [0, 1]) { const y = k === 0 ? e.y : (e.y === 0 ? 1 : e.y - 1), wait = k ? 50 : 20; let fx = e.x - 0.2, fy = e.y - 1 / 3;
        (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { const t = h.t;
          if (t === 11 + wait) snd(api, 0xA6); if (t <= 10) { fx += (x0 - (e.x - 0.2)) / 10; fy += (y - (e.y - 1 / 3)) / 10; } else if (t > 10 + wait) fx -= sp; // sound 0xA6 (0x80D4CE4)
          const x = Math.round(fx), yy = Math.round(fy); if (x < 0 || x > 5) return false;
          h.draw = { key: 'bn4wallaball', seq: t > 10 + wait ? 'roll' : 'spin', x: fx, y: fy, z: 0, flip: true };
          if (p.x === x && p.y === yy && p.invuln <= 0) { api.hitPlayerCells([[x, yy]], d, {}); snd(api, 0x70); return false; } // effect 0xF, sound 0x70
          return true; } });
      }
    }
  },
  // Moloko (t1 7, 0x80B5C84): charges for 60 frames, then rushes forward across the whole field, its body hitting MegaMan;
  // off the far edge it comes back round from the back of its own area in MegaMan's row (another row at random if that panel
  // is blocked), and keeps going until a hole or an obstacle stops it, then warps home. Its wool comes off once it has taken
  // as much damage as its version's wool count (looks only).
  Moloko(e, api) {
    const P = AI.Moloko, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.wool = pv(P.wool, v); e.lastHp = e.hp; go(e, 'charge', 'charge'); e.M = { k: 0 }; } // 0x80B5DA8
    if (e.hp < e.lastHp && e.wool > 0) { e.wool = Math.max(0, e.wool - (e.lastHp - e.hp)); if (!e.wool) { e.shearT = 12; snd(api, 0xC5); } } e.lastHp = e.hp; // 0x80B5DE4, sound 0xC5
    const look = n => e.wool > 0 ? n : n + 'Shorn';
    if (e.shearT > 0 && --e.shearT >= 0) setAnim(e, e.shearT ? 'shear' : look(e.state === 'rush' || e.state === 'charge' ? 'charge' : 'idle'));
    const ok = (x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(s, x, y) && !obstacle(x, y); // 0x8009EAC (0x10, not 0x3800000)
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; go(e, 'charge', look('charge')); snd(api, 0xC6); return; // 0x80B5EB2
      case 'charge': if (e.stateT >= 60) { go(e, 'rush', null); e.fx = e.x; snd(api, 0xC7); } return; // 0x80B5ED6 // 0x80B5E88: 60 frames, sound 0xC6 → 0xC7
      case 'rush': return rush();
      case 'hidden': if (e.stateT < 20) return; return reenter();
      case 'home': { const t = e.stateT; if (t === 1) warp(api, e, 'e16', e.home[0], e.home[1], 8); // 0x80B6108: effect 0x16 there, 0x15 here
        if (t === 4) { warp(api, e, 'e15', e.x, e.y, 8); [e.x, e.y] = e.home; e.drawX = e.x; e.drawY = e.y; setAnim(e, look('idle')); }
        if (t >= 37) { go(e, 'idle', null); e.think = 1; } return; }
    }
    function obstacle(x, y) { const o = api.at(x, y); return !!o && o !== e && o.kind === 'coil' && o.hp > 0; }
    function rush() { // 0x80B5F0C
      if (!e.home) e.home = [e.x, e.y];
      e.fx -= pv(P.speed, v) / 40 * (dazed(e) ? 0.5 : 1); e.drawX = e.fx; e.drawY = e.y;
      const x = Math.round(e.fx);
      if (x < 0) { e.hidden = true; go(e, 'hidden', null); e.fx += 6; e.wool = pv(P.wool, v); setAnim(e, look('charge')); return; } // wrap; wool regrows
      if (x !== e.x) { if (!ok(x, e.y)) return goHome(); e.x = x; }
      if (p.x === e.x && p.y === e.y && p.invuln <= 0) api.hitPlayerAt(e.x, e.y, e.damage, {});
    }
    function reenter() { // 0x80B5FFC: MegaMan's row, else a random free row of the back column, else home
      const x = Math.round(e.fx); const molo = y => s.enemies.some(o => o !== e && o.hp > 0 && o.family === 'Moloko' && o.x === x && o.y === y);
      let y = p.y; if (!ok(x, y) || molo(y)) { y = pick(api, [0, 1, 2].filter(r => ok(x, r) && !molo(r))); }
      e.hidden = false; if (y == null) { [e.x, e.y] = [x, e.home[1]]; return goHome(); }
      e.y = y; e.x = x; e.drawX = e.fx; e.drawY = y; go(e, 'rush', null); snd(api, 0xC7); // 0x80B6078
    }
    function goHome() { e.drawX = e.x; go(e, 'home', null); }
  },
  // CirKill (t1 0x20, 0x80BD094): circles its area without stopping, a panel at a time (clockwise or counter-clockwise by
  // version), turning at each edge and waiting at most 180 frames behind a blocked panel; whenever it is in MegaMan's row and
  // fewer than 2 of its shots are out, it fires a shot down the row (8 panels).
  CirKill(e, api) {
    const P = AI.CirKill, s = api.s, p = s.player, v = e.variant;
    const DIRS = v & 1 ? [[0, -1], [-1, 0], [0, 1], [1, 0]] : [[0, 1], [-1, 0], [0, -1], [1, 0]]; // table 0x80BD214
    if (!e.init) { e.init = true; e.dir = 0; e.wait = 0; e.fire = 0; e.shots = 0; e.mv = null; }
    shoot();
    if (e.mv) { const M = e.mv; M.k++; const f = Math.min(1, M.k / M.n); e.drawX = M.from[0] + (M.to[0] - M.from[0]) * f; e.drawY = M.from[1] + (M.to[1] - M.from[1]) * f; // 0x80BD2F2
      if (M.k >= M.n) { [e.x, e.y] = M.to; e.drawX = e.x; e.drawY = e.y; e.mv = null; } return; }
    const [dx, dy] = DIRS[e.dir], nx = e.x + dx, ny = e.y + dy; // 0x80BD194
    if (nx < 0 || nx > 5 || ny < 0 || ny > 2 || api.side(nx, ny) !== 'e' || !standable(s, nx, ny)) { e.dir = (e.dir + 1) & 3; return; }
    if (api.at(nx, ny) || (p.x === nx && p.y === ny)) { if (++e.wait >= 180) { e.wait = 0; e.dir = (e.dir + 1) & 3; } return; }
    e.wait = 0; e.mv = { from: [e.x, e.y], to: [nx, ny], k: 0, n: Math.ceil(pv(P.move, v) / 2) * (dazed(e) ? 2 : 1) }; [e.x, e.y] = [nx, ny];
    function shoot() { // 0x80BD3A4 / 0x80BD44E / 0x80BD466
      if (e.fire > 0) { e.fire--; if (e.fire === 50) setAnim(e, 'idle'); return; }
      const out = s.enemies.filter(o => o.family === 'CirKill').reduce((n, o) => n + (o.shots || 0), 0);
      if (dazed(e) || p.y !== e.y || out >= 2) return;
      setAnim(e, 'fire'); e.fire = 55; e.shots++; snd(api, 0xF9); /* 0x80BD430 */ const y = e.y, d = pv(P.damage, v), sp = pv(P.speed, v) / 40; let fx = e.x - 1, n = 0;
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.draw = { key: 'bn4cirfx', seq: 'flash', x: e.x - 0.5, y, z: 16, flip: true }; return h.t < 6; } }); // effect 0x46, sound 0xF9
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { // t3 0x0B variant 10 + version / 2
        const x0 = Math.round(fx); fx -= sp; const x = Math.round(fx); if (x !== x0 && ++n >= 8) { e.shots--; return false; }
        if (x < 0 || x > 5) { e.shots--; return false; }
        h.draw = { key: 'bn4cirshot', seq: 'shot', x: fx, y, z: 8, flip: true };
        if (p.x === x && p.y === y && p.invuln <= 0) { api.hitPlayerCells([[x, y]], d, {}); e.shots--; return false; }
        return true; } });
    }
  },
  // Spidy (t1 0x27, 0x80BF0E0; wood): waits (60 frames more for each Spidy before it), then warps into MegaMan's area at the
  // top (else bottom) of his column and crawls after him panel by panel, its body hitting him: it keeps its direction while he
  // is still ahead that way, then turns along the other axis toward him (at random on his panel), pausing before each step.
  // Stuck behind something for 300 frames, it warps home. EX and higher versions, when alone, spin webs (HP 1) on every third
  // turn into a horizontal crawl; a web hits him if he steps on it.
  Spidy(e, api) {
    const P = AI.Spidy, s = api.s, p = s.player, v = e.variant;
    const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]]; // table 0x80BF4E0: up, down, left, right
    if (!e.init) { e.init = true; const fam = s.enemies.filter(o => o.family === 'Spidy'); e.think = (fam.indexOf(e) + 1) * 60; e.webs = 0; } // 0x80BF1DC
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'crawl': return crawl();
    }
    function decide() { // 0x80BF21C: MegaMan's column, the top row, else the bottom (any panel without objects)
      const tgt = [[p.x, 0], [p.x, 2]].find(([x, y]) => standable(s, x, y) && !api.at(x, y) && !(p.x === x && p.y === y));
      if (!tgt) { e.think = 60; return; } e.home = [e.x, e.y]; e.tgt = tgt; e.C = { k: 0, phase: 'in', t: 0 }; go(e, 'crawl', null);
    }
    function crawl() { // state 8 0x80BF278
      const C = e.C, t = e.stateT - 1;
      if (C.phase === 'in') { if (t === 0) { warp(api, e, 'e14', e.tgt[0], e.tgt[1], 16); snd(api, 0xF6); } // sound 0xF6 (0x80BF2DA)
        if (t === 3) { warp(api, e, 'e13', e.x, e.y, 16); [e.x, e.y] = e.tgt; e.drawX = e.x; e.drawY = e.y;
          C.dir = C.prev = e.y === 0 ? 1 : 0; C.turns = 1; face(); } // 0x80BF2F6: down from the top row, else up
        if (t === 13) e.counterT = 10;
        if (t >= 33) { C.phase = 'walk'; C.step = null; C.stuck = 0; } return; }
      if (C.phase === 'walk') { body();
        if (!C.step) { // 0x80BF418
          turn(); const [dx, dy] = DIRS[C.dir], nx = e.x + dx, ny = e.y + dy;
          if (!open(nx, ny)) { if (++C.stuck >= 300) { C.phase = 'out'; C.k = 0; } return; } // 300 frames blocked → home
          C.stuck = 0; web(); face();
          C.step = { from: [e.x, e.y], to: [nx, ny], pause: pv(P.pause, v), n: Math.ceil((dx ? pv(P.across, v) : pv(P.down, v)) / 2) * (dazed(e) ? 2 : 1), k: 0 }; }
        const S = C.step; if (S.pause > 0) { S.pause--; return; } // 0x80BF4F4: the pause first
        S.k++; const f = Math.min(1, S.k / S.n); e.drawX = S.from[0] + (S.to[0] - S.from[0]) * f; e.drawY = S.from[1] + (S.to[1] - S.from[1]) * f;
        if (S.k === Math.ceil(S.n / 2)) [e.x, e.y] = S.to;
        if (S.k >= S.n) { [e.x, e.y] = S.to; e.drawX = e.x; e.drawY = e.y; C.step = null; } return; }
      if (C.phase === 'out') { C.k++; if (C.k === 1) warp(api, e, 'e14', e.home[0], e.home[1], 16);
        if (C.k === 4) { warp(api, e, 'e13', e.x, e.y, 16); [e.x, e.y] = e.home; e.drawX = e.x; e.drawY = e.y; e.faceBack = false; setAnim(e, 'idle'); }
        if (C.k >= 7) { go(e, 'idle', null); e.think = 60; } }
    }
    function open(x, y) { // 0x8009EAC(0, 0x3800000): on the field and no object there (other viruses and MegaMan don't block)
      if (x < 0 || x > 5 || y < 0 || y > 2 || !standable(s, x, y)) return false;
      const o = api.at(x, y); return !(o && o !== e && o.kind === 'coil' && o.hp > 0 && o.family !== 'SpidyWeb');
    }
    function turn() { // 0x80BF548
      const C = e.C; C.prev = C.dir;
      if (p.x === e.x && p.y === e.y) { C.dir = Math.floor(api.rng() * 4); return; }
      const across = () => { C.turns = C.turns + 1 >= 4 ? 1 : C.turns + 1; if (p.x === e.x) return down(); C.dir = p.x > e.x ? 3 : 2; };
      const down = () => { if (p.y === e.y) return across(); C.dir = p.y < e.y ? 0 : 1; };
      if (C.dir === 0) { if (p.y < e.y) return; return across(); }
      if (C.dir === 1) { if (p.y > e.y) return; return across(); }
      if (C.dir === 2) { if (p.x < e.x) return; return down(); }
      if (p.x > e.x) return; return down();
    }
    function face() { const d = e.C.dir; setAnim(e, ['crawl2', 'crawl', 'side', 'side'][d]); e.faceBack = d === 3; } // 0x80BF5D2: tables 0x80BF5EC / 0x80BF5F4
    function body() { if (p.x === e.x && p.y === e.y && p.invuln <= 0) api.hitPlayerAt(e.x, e.y, e.damage, { element: 'wood' }); }
    function web() { // 0x80BF5F8: not the first version, the only Spidy, turn count 3, the last or new direction across, fewer than 2 out
      const C = e.C; if (v === 0 || C.turns !== 3 || (C.prev < 2 && C.dir < 2) || e.webs >= 2 || s.enemies.some(o => o !== e && o.hp > 0 && o.family === 'Spidy')) return;
      const x = e.x, y = e.y, dmg = pv(P.webDamage, v); e.webs++; snd(api, 0xF7);
      api.addEnemy({ kind: 'coil', family: 'SpidyWeb', name: '', owner: e.id, sprite: 'bn4web', anim: 'spin', palette: 0, state: 'idle', stateT: 0, animT: 0, flip: true, z: 0, game: 'bn4',
        x, y, drawX: x, drawY: y, hp: 1, maxHp: 1, stepFn(c) { if (c.stateT === 12) { c.anim = 'web'; c.animT = 0; } // 0x80D4D30: HP 1, 120 frames, sound 0xF7
          if (c.hp <= 0 || c.stateT >= 120) { e.webs--; return false; }
          if (p.x === c.x && p.y === c.y && p.invuln <= 0) { api.hitPlayerCells([[c.x, c.y]], dmg, { element: 'wood' }); e.webs--; c.hp = 0; return false; } return true; } });
    }
  },
  // Weather (t1 0x1F, 0x80BCA20): flies up out of sight and drops onto a panel of its area; landed, it watches the panels ahead
  // and, with MegaMan there, calls weather onto the panel ahead and then the column beyond it. Every third trip it drops into
  // his row. The kind of weather cycles by version: fire, rain, a confusing wood gust or thunder.
  Weather(e, api) {
    const P = AI.Weather, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.count = 0; e.k = 0; e.z = 0; rise(); }
    switch (e.state) {
      case 'rise': { const t = e.stateT; // attack 7 0x80BCD1A: animation 3, up from 1 px a frame, + 0.5 each; 180 px at 5 left
        if (t < 25) { e.z += e.vz; e.vz += 0.5; } if (t === 25) { e.z = 180; e.airborne = true; e.hidden = true; }
        if (t >= 30) decide(); return; }
      case 'drop': { const t = e.stateT; // 0x80BCE42 / 0x80BCE8A: there, animation 1, 20 frames, then down (+1 px a frame each frame) to 16 px
        if (t === 1) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; e.hidden = false; setAnim(e, 'land'); e.vz = 1; }
        if (t > 20) { e.z = Math.max(16, e.z - e.vz); e.vz += 1; if (e.z === 16) { e.airborne = false; setAnim(e, 'landed'); go(e, 'watch', null); e.wait = pv(P.watch, v); } } return; }
      case 'watch': { // state 0xA 0x80BCD80: MegaMan on the panels ahead (0x800F902, region 0x15) → attack 9; else the watch, then up
        if (e.attack || ahead()) { e.attack = false; return go(e, 'cast', null); }
        if (--e.wait < 0) rise(); return; }
      case 'cast': return cast();
    }
    function rise() { setAnim(e, 'rise'); e.vz = 1; go(e, 'rise', null); }
    function ahead() { const x0 = e.x - 1; return [[x0, e.y], [x0 - 1, e.y - 1], [x0 - 1, e.y + 1], [x0 - 1, e.y]].some(([x, y]) => p.x === x && p.y === y); }
    function own(x, y) { return x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y); }
    function decide() { // decision 0x80BCBA6
      e.count++;
      if (e.count >= 3 && !s.enemies.some(o => o !== e && o.hp > 0 && o.family === 'Weather' && (o.state === 'cast' || o.mode8))) { e.count = 0; e.mode8 = true;
        let d = null; if (!dazed(e)) { for (let x = Math.max(0, p.x + 2); x <= 5 && !d; x++) if (own(x, p.y)) d = [x, p.y]; } // 0x80BCC8A: his row from 2 ahead of him
        if (!d) { const l = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (own(x, y)) l.push([x, y]); d = pick(api, l) || [e.x, e.y]; }
        e.dest = d; e.attack = true; return go(e, 'drop', null); }
      e.mode8 = false; const l = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (own(x, y)) l.push([x, y]); // 0x80BCC60
      e.dest = pick(api, l) || [e.x, e.y]; go(e, 'drop', null);
    }
    function cast() { // attack 9 0x80BCF60
      const t = e.stateT - 1;
      if (t === 0) setAnim(e, 'cast');
      if (t < 30 && !((30 - t) & 4)) lit(api, e, [[e.x - 1, e.y], [e.x - 2, e.y - 1], [e.x - 2, e.y], [e.x - 2, e.y + 1]].filter(([x, y]) => x >= 0 && y >= 0 && y <= 2)); // region 0x15
      if (t === 30) { setAnim(e, 'casting'); e.counterT = 10; const list = P.kinds.value[v]; const kind = list[e.k % list.length] & 3; e.k++; weather(kind); }
      if (t >= 30 + 55) { e.mode8 = false; setAnim(e, 'settle'); rise(); }
    }
    function weather(kind) { // t3 0x36 (0x80D3B42 → 0x80D3A7C): 55 frames; the panel ahead now, the column beyond at 40 left; each hit 40 frames
      const d = pv(P.damage, v), K = P.kind.value, el = K.element[kind], st = K.status[kind], x0 = e.x - 1, y0 = e.y;
      const spot = (x, y) => { if (x < 0 || x > 5 || y < 0 || y > 2 || !standable(s, x, y)) return; let hit = false; // 0x80D3B6C: a panel with flag 0x10
        (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.draw = { key: 'bn4wx' + kind, seq: 'fx', x, y, z: 0 };
          if (!hit && p.x === x && p.y === y && p.invuln <= 0) { hit = true; api.hitPlayerCells([[x, y]], d, { element: el, ...(st ? { status: st } : {}) }); } return h.t < 40; } }); };
      snd(api, 0x11F); snd(api, [0xA8, 0xE5, 0xE6, 0xAD][kind]); // 0x80D3AB8; the kind's own (table 0x80D3E64)
      spot(x0, y0);
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { if (h.t === 15) for (const dy of [0, -1, 1]) spot(x0 - 1, y0 + dy); return h.t < 15; } });
    }
  },
  // Kilby (t1 0x1E, 0x80BC3FC; wood): slides about its area (up / down while in MegaMan's row, else sideways); after 2–4 slides
  // (one Kilby at a time) it warps into MegaMan's area onto a free panel above him in his column, charges, and thrusts down
  // through the two panels below it; then it warps home.
  Kilby(e, api) {
    const P = AI.Kilby, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.count = 0; e.limit = limit(); e.think = 1; }
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'move': { const t = e.stateT, n = e.moveN, f = Math.min(1, t / n); e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * f; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * f;
        if (t === Math.ceil(n / 2)) [e.x, e.y] = e.dest;
        if (t >= n) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'idle', null); e.think = 20; } return; }
      case 'thrust': return thrust();
    }
    function limit() { return P.limit.value[v] + (v <= 1 ? Math.floor(api.rng() * 2) : 0); } // 0x80BC594
    function decide() { // decision 0x80BC4FC
      if (e.count >= e.limit && !s.enemies.some(o => o !== e && o.hp > 0 && o.family === 'Kilby' && o.state === 'thrust')) {
        const tg = target(); if (tg) { e.tgt = tg; e.home = [e.x, e.y]; e.count = 0; e.limit = limit(); return go(e, 'thrust', null); } }
      if (!dazed(e) || api.rng() < 0.5) e.count++; // 0x80BC544
      const offs = p.y === e.y ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]]; // 0x80BC5BE: lists 0x80BC5F8 / 0x80BC5FD
      const d = pick(api, offs.map(([dx, dy]) => [e.x + dx, e.y + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y)));
      if (!d) { e.think = 60; return; } e.from = [e.x, e.y]; e.dest = d; e.moveN = pv(P.slide, v); go(e, 'move', null);
    }
    function target() { // 0x80BC60C: in MegaMan's column, two rows above him, else one (Blind / Confused: a random panel, 0x80B56A4)
      if (dazed(e)) { const l = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (standable(s, x, y) && !api.at(x, y) && !(x === p.x && y === p.y)) l.push([x, y]); return pick(api, l); }
      for (const y of [p.y - 2, p.y - 1]) if (y >= 0 && standable(s, p.x, y) && !api.at(p.x, y)) return [p.x, y];
      return null;
    }
    function thrust() { // attack 9 0x80BC7E0
      const t = e.stateT - 1, C = pv(P.charge, v), d = pv(P.damage, v);
      if (t === 0) warp(api, e, 'e14', e.tgt[0], e.tgt[1], 16);
      if (t === 3) { warp(api, e, 'e13', e.x, e.y, 16); [e.x, e.y] = e.tgt; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'charge'); }
      if (t >= 3 && t < 3 + C && (t - 3) % 5 === 0) { const x = e.x, y = e.y; (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.draw = { key: 'bn4kilbyfx', seq: 'spark', x, y, z: 16, pal: v }; return h.t < 12; } }); } // effect 0x2D
      const S = 3 + C;
      if (t === S) { setAnim(e, 'strike'); e.counterT = 10; snd(api, 0xCD); } // 0x80BC90E: sound 0xCD
      if (t === S + 4) stab(e.x, e.y + 1, d);
      if (t === S + 6) stab(e.x, e.y + 2, d);
      if (t === S + 31) setAnim(e, 'after');
      if (t === S + 31 + 15) warp(api, e, 'e14', e.home[0], e.home[1], 16);
      if (t === S + 31 + 18) { warp(api, e, 'e13', e.x, e.y, 16); [e.x, e.y] = e.home; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'idle'); }
      if (t >= S + 31 + 21 + 30) { go(e, 'idle', null); e.think = 1; }
    }
    function stab(x, y, d) { if (y > 2) return; let hit = false; // 0x80CD7E2 record 0x04050401 (region 1) for 20 frames
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { if (!hit && p.x === x && p.y === y && p.invuln <= 0) { hit = true; api.hitPlayerCells([[x, y]], d, { element: 'wood' }); } return h.t < 20; } }); }
  },
  // Dharma (t1 0x15, 0x80B9B44): rolls about its area panel by panel (not straight back where it came from); after 5 rolls (one
  // ball out for the family) it sends a ball bouncing diagonally across the field, off the top and bottom rows and MegaMan's back
  // wall, hitting each panel it enters, until it leaves the field.
  Dharma(e, api) {
    const P = AI.Dharma, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.count = 0; e.prev = null; e.think = 1; }
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'move': { const t = e.stateT, n = e.moveN, f = Math.min(1, t / n); e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * f; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * f;
        if (t === Math.ceil(n / 2)) [e.x, e.y] = e.dest;
        if (t >= n) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'idle', null); e.think = 1; } return; }
      case 'throw': { const t = e.stateT - 1; // attack 9 0x80B9FD4: 50 frames, animation 1 (counter window 20), 21 frames, the ball (sound 0xCB), animation 2, 60 frames
        if (t === 50) { setAnim(e, 'ready'); e.counterT = 20; }
        if (t === 71) { ball(); snd(api, 0xCB); } // 0x80BA05C: sound 0xCB
        if (t === 71 + 21) setAnim(e, 'throw');
        if (t >= 71 + 60) { setAnim(e, 'idle'); go(e, 'idle', null); e.think = 1; } return; }
    }
    function decide() { // decision 0x80B9C80
      if (e.count >= 5 && useVirusChip(e, api)) { e.think = 1; return; } // 0x80B9D84: its chip, if it has one and the time has come
      if (e.count >= 5 && !s.enemies.some(o => o.hp > 0 && o.family === 'Dharma' && o.ballOut)) { e.count = 0; return go(e, 'throw', null); }
      if (!dazed(e) || api.rng() < 0.5) e.count++; // state 0xC 0x80B9D1E
      const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [e.x + dx, e.y + dy]) // 0x80B9DFC: not back to the last panel (lists 0x80B9E78 …)
        .filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y) && !(e.prev && x === e.prev[0] && y === e.prev[1]));
      const d = pick(api, n) || (e.prev && api.side(...e.prev) === 'e' && !api.at(...e.prev) ? e.prev : null);
      if (!d) { e.think = 90; return; } e.prev = [e.x, e.y]; e.from = [e.x, e.y]; e.dest = d; e.moveN = pv(P.slide, v); go(e, 'move', null);
    }
    function ball() { // t3 0x2E (0x80D2B08 → 0x80D2788, sprite 0x10/0x12, sound 0xC0): records 0x80D2768: a panel every n frames
      snd(api, 0xC0);
      const d = pv(P.damage, v), n = P.step.value[v]; let cx = e.x, cy = e.y, dx = -1, dy = api.rng() < 0.5 ? -1 : 1, k = 0, tx = cx, ty = cy, last = null; e.ballOut = true;
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) {
        if (k === 0) { if (cy + dy < 0 || cy + dy > 2 || cx + dx < 0) snd(api, 0xCC); if (cy + dy < 0 || cy + dy > 2) dy = -dy; if (cx + dx < 0) dx = -dx; tx = cx + dx; ty = cy + dy; } // 0x80D29BC: off the rows and MegaMan's back wall (sound 0xCC)
        k++; const f = k / n, fx0 = cx + (tx - cx) * f, fy = cy + (ty - cy) * f;
        if (k === Math.floor(n / 2)) { if (tx > 5 || !standable(s, tx, ty)) { e.ballOut = false; return false; } } // off the field / a bad panel: effect 0x15, gone
        if (k >= n) { cx = tx; cy = ty; k = 0; }
        h.draw = { key: 'bn4dharmaball', seq: 'ball', x: fx0, y: fy, z: 0 };
        const x = Math.round(fx0), y = Math.round(fy), kk = x + ',' + y;
        if (kk !== last) { last = kk; h.armed = true; } if (h.armed && p.x === x && p.y === y && p.invuln <= 0) { h.armed = false; api.hitPlayerCells([[x, y]], d); } // region 1 re-armed on each new panel
        if (x > 5) { e.ballOut = false; return false; } return true; } });
    }
  },
  // MagTect (t1 0x26, 0x80BEB68; elec): darts up and down its column. After 8 or so darts (one MagTect at a time) it warps to the
  // free panel of its area nearest MegaMan in his row, pulls him toward it for 30 frames, then zaps the panel ahead.
  MagTect(e, api) {
    const P = AI.MagTect, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.count = 0; e.dir = 0; e.think = 1; }
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'move': { const t = e.stateT, n = 8, f = Math.min(1, t / n); e.drawY = e.from + (e.dest - e.from) * f; // state 8 0x80BED84: 8 frames, slowing (0x54000, −0x7B74 a frame)
        if (t === 4) e.y = e.dest;
        if (t >= n) { e.y = e.dest; e.drawY = e.y; go(e, 'idle', null); e.think = dazed(e) ? 50 + pv(P.dazedWait, v) : 1; } return; }
      case 'zap': return zap();
    }
    function free(x, y) { return x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y); }
    function decide() { // decision 0x80BEC5C
      if (e.count >= 8 && !s.enemies.some(o => o !== e && o.hp > 0 && o.family === 'MagTect' && o.state === 'zap')) { // 0x80BED04
        let best = null; for (let x = 0; x <= 5; x++) if (free(x, p.y) || (x === e.x && p.y === e.y)) { if (!best || Math.abs(x - p.x) < Math.abs(best - p.x)) best = x; } // 0x80BED2C
        if (best !== null) { e.count = 0; e.dest = [best, p.y]; e.home = [e.x, e.y]; return go(e, 'zap', null); } }
      for (let k = 0; k < 2; k++) { e.dir ^= 1; const y = e.y + (e.dir ? 1 : -1); // 0x80BECDA, twice
        if (free(e.x, y)) { e.count += 1 + Math.floor(api.rng() * 2); e.from = e.y; e.dest = y; return go(e, 'move', null); } }
      e.count++; e.think = 60;
    }
    function zap() { // attack 9 0x80BEE6A
      const t = e.stateT - 1;
      if (t === 0) warp(api, e, 'e14', e.dest[0], e.dest[1], 16);
      if (t === 3) { warp(api, e, 'e13', e.x, e.y, 16); [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'pull'); snd(api, 0xF8); } // sound 0xF8 (0x80BEF36)
      if (t > 3 && t <= 33 && (t - 3) % 4 === 0 && p.y === e.y && p.x < e.x && !p.slide && p.state !== 'vanish') { // 0x80BF04A: t3 0x3 region 8 along the row, 0 damage (the pull: our reading)
        const nx = p.x + 1; if (nx < e.x && api.side(nx, p.y) === 'p' && standable(s, nx, p.y) && !api.at(nx, p.y)) p.slide = [1, 0]; }
      if (t === 33) { setAnim(e, 'zap'); e.counterT = 10; }
      if (t === 37) { snd(api, 0xB8); const x = e.x - 1; let n = 0; (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { if (!n && p.x === x && p.y === e.y && p.invuln <= 0) { n = 1; api.hitPlayerCells([[x, e.y]], pv(P.damage, v), { element: 'elec' }); } return h.t < 8; } }); } // record 0x04050301, sound 0xB8
      if (t === 53) { setAnim(e, 'idle'); warp(api, e, 'e14', e.home[0], e.home[1], 16); }
      if (t === 56) { warp(api, e, 'e13', e.x, e.y, 16); [e.x, e.y] = e.home; e.drawX = e.x; e.drawY = e.y; }
      if (t >= 59 + 30) { go(e, 'idle', null); e.think = 1; }
    }
  },
  // Boomer (t1 0x18, 0x80BA7F4): guarded; slides up and down its column and, at the top or bottom row, throws its boomerang: it
  // flies down the row to MegaMan's back column, across to the other edge row and back along it, hitting each panel it enters.
  // When only Boomers are left, the EX and higher versions chase MegaMan's row faster and throw straight down it.
  Boomer(e, api) {
    const P = AI.Boomer, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.dir = 0; e.guard = true; e.think = 1; }
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'move': { const t = e.stateT, n = e.moveN, f = Math.min(1, t / n); e.drawY = e.from + (e.dest - e.from) * f;
        if (t === Math.ceil(n / 2)) e.y = e.dest;
        if (t >= n) { e.y = e.dest; e.drawY = e.y; go(e, 'idle', null); // 0x80BABD8: then at an edge row (normal mode, not Blind / Confused) it throws
          if (!dazed(e) && !chase() && e.y !== 1) return throwIt(); e.think = 1; } return; }
      case 'throw': return throwing();
    }
    function chase() { return v > 0 && s.enemies.filter(o => o.hp > 0 && o.kind !== 'coil').every(o => o.family === 'Boomer'); } // 0x80BA984 mode 4
    function decide() {
      if (dazed(e)) { e.think = 1; return; }
      if (!chase() && useVirusChip(e, api)) { e.think = 1; return; } // 0x80BAAB8: PanlGrab from its middle row
      if (chase()) { if (p.y === e.y) return throwIt(); e.dir = e.y > p.y ? 1 : 0; } // 0x80BA9C2
      const y = e.y + (e.dir ? -1 : 1); // 0x80BA9FC: guard on; a slide by +7, else (blocked, after 120) turn round in the middle row or throw
      if (!(y >= 0 && y <= 2 && api.side(e.x, y) === 'e' && standable(s, e.x, y) && !api.at(e.x, y))) { if (e.y === 1) e.dir ^= 1; else return throwIt(); e.think = 16; return; }
      e.from = e.y; e.dest = y; e.moveN = P.slide.value[v + (chase() ? 6 : 0)]; go(e, 'move', null);
    }
    function throwIt() { e.dir ^= 1; go(e, 'throw', null); } // 0x80BAA78: animation 1, 19 frames, +7 flipped
    function throwing() { // attack 9 0x80BAC48
      const t = e.stateT - 1, c = chase();
      if (t === 0) setAnim(e, 'throw');
      if (t === 19) { e.guard = false; e.counterT = 16; e.rang = boomerang(c); e.back = P.back.value[v + (c ? 6 : 0)]; }
      if (t === 21) setAnim(e, 'wait');
      if (t <= 19 || (e.rang !== 'done' && t < 19 + e.back)) return;
      if (!e.caught) { e.caught = t; setAnim(e, 'catch'); }
      if (t === e.caught + 2) e.guard = true;
      if (t >= e.caught + 9) { e.caught = 0; setAnim(e, 'idle'); go(e, 'idle', null); e.think = Math.max(1, pv(P.after, v)); }
    }
    function boomerang(straight) { // t3 0x32 (0x80D3430 → 0x80D3234, sprite 0x10/0x14) from the panel ahead 16 px up, records 0x80D31EC, sound 0xAB
      snd(api, 0xAB);
      const d = pv(P.damage, v), vx = P.speed.value[v] / 40, vy = (e.y === 2 ? -1 : 1) * P.across.value[v] / 24; let fx0 = e.x - 1, fy = e.y, ph = 0, last = null;
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) {
        if (ph === 0) { fx0 -= vx; if (!straight && fx0 <= 0) { fx0 = 0; ph = 1; } }
        else if (ph === 1) { fy += vy; if (fy <= 0 || fy >= 2) { fy = Math.max(0, Math.min(2, fy)); ph = 2; } }
        else fx0 += vx;
        const x = Math.round(fx0), y = Math.round(fy); if (x < 0 || x > 5) { e.rang = 'done'; return false; }
        h.draw = { key: 'bn4boomerang', seq: 'spin', x: fx0, y: fy, z: 16, pal: v, flip: ph < 2 };
        const k = x + ',' + y; if (k !== last) { last = k; h.armed = true; } if (h.armed && p.x === x && p.y === y && p.invuln <= 0) { h.armed = false; api.hitPlayerCells([[x, y]], d); } // re-armed on each new panel
        return true; } });
      return 'out';
    }
  },
  // Shrimpy (t1 0x16, 0x80BA0AC; aqua): bobs up and down its column; the longer since its last shot the likelier (by version)
  // it blows a bubble that bounces down the row; a bubble that hits splashes like Spikey's fire (one bubble out at a time).
  Shrimpy(e, api) {
    const P = AI.Shrimpy, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.count = 0; e.dir = 0; e.think = 1; }
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'move': { const t = e.stateT, n = e.moveN, f = Math.min(1, t / n); e.drawY = e.from + (e.dest - e.from) * f; // state 8 0x80BA2B8
        if (t === Math.ceil(n / 2)) e.y = e.dest;
        if (t >= n) { e.y = e.dest; e.drawY = e.y; go(e, 'idle', null); e.think = 1; } return; }
      case 'shoot': { const t = e.stateT - 1; // attack 9 0x80BA390: animation 1, the bubble from the panel ahead, counter window 10; 12 frames
        if (t === 0) { setAnim(e, 'shoot'); e.counterT = 10; bubble(); }
        if (t >= 12) { go(e, 'idle', null); e.think = 1; } return; }
    }
    function decide() { // decision 0x80BA1B4: no bubble out and RNG & 7 below its table's value for the count → shoot, else a move
      if (!e.bubble && Math.floor(api.rng() * 8) < P.odds.value[v * 9 + Math.min(8, e.count)]) { e.count = 0; return go(e, 'shoot', null); }
      const dy = e.dir ? -1 : 1, y = e.y + dy; // 0x80BA21E: up or down by +7, turning (16 frames) when blocked
      if (!(y >= 0 && y <= 2 && api.side(e.x, y) === 'e' && standable(s, e.x, y) && !api.at(e.x, y))) { e.dir ^= 1; e.think = 16; return; }
      if (!dazed(e) || (api.rng() < 0.5 && !e.bubble)) e.count++;
      e.from = e.y; e.dest = y; e.moveN = pv(P.slide, v); go(e, 'move', null);
    }
    function bubble() { // t3 0x2F (0x80D2D58 → 0x80D2B28, sprite 0x10/0x0B), sound 0xC9: animation 0, then bounces down the row
      snd(api, 0xC9);
      const d = pv(P.damage, v), sp = P.speed.value[v] / 40, per = pv(P.bounce, v), g = P.gravity.value[v], y = e.y; let fx0 = e.x - 1, z = 0, vz = 3.5, k = -1;
      const b = e.bubble = {};
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) {
        if (k < 0) { h.draw = { key: 'bn4bubble', seq: 'bubble', x: fx0, y, z: 0, flip: true }; if (h.t >= 12) k = 0; return true; }
        fx0 -= sp; z += vz; vz -= g; k++;
        if (k >= per) { k = 0; z = 0; vz = 3.5; snd(api, 0xCA); const x = Math.round(fx0); if (x < 0 || x > 5 || !standable(s, x, y)) { e.bubble = null; return false; } } // sound 0xCA
        const x = Math.round(fx0); if (x < 0) { e.bubble = null; return false; }
        h.draw = { key: 'bn4bubble', seq: 'bounce', x: fx0, y, z: Math.max(0, z), flip: true };
        if (p.x === x && p.y === y && p.invuln <= 0) { api.hitPlayerCells([[x, y]], d, { element: 'aqua' }); splash(api, e, P.splash.value[v >> 1], x, y, d, { element: 'aqua' }); snd(api, 0x9F); e.bubble = null; return false; } // sound 0x9F, effect 0x25
        void b; return true; } });
    }
  },
  // Spikey (t1 0x17, 0x80BA404; fire): warps about its area 4–7 times, then warps to a panel of its area in MegaMan's row and
  // breathes a fireball down the row; a fireball that hits splashes onto more panels (behind him, the diagonals behind, or
  // above and below, by version).
  Spikey(e, api) {
    const P = AI.Spikey, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.limit = 4 + Math.floor(api.rng() * 4); e.count = 0; e.think = 1; } // 0x80BA5BC
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'move': { const t = e.stateT - 1; // state 8 0x80BA638: effect 0x14 at the target, 3 frames, effect 0x13 where it was, animation 2, 3 frames, a wait
        if (t === 0) warp(api, e, 'e14', e.dest[0], e.dest[1], 16);
        if (t === 3) { warp(api, e, 'e13', e.x, e.y, 16); [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; setAnim(e, e.breath ? 'breathe' : 'after'); }
        if (t === 6) { if (e.breath) { e.breath = false; return go(e, 'breathe', null); } go(e, 'idle', null); e.think = P.waits.value[Math.floor(api.rng() * 3)][v]; } return; }
      case 'breathe': { const t = e.stateT - 1; // attack 9: 3 frames, then 99: at 60 left the fireball (counter window 10), at the end animation 2
        if (t === 3 + 39) { e.counterT = 10; fireball(); }
        if (t >= 3 + 99) { setAnim(e, 'after'); e.limit = 4 + Math.floor(api.rng() * 4); e.count = 0; go(e, 'idle', null); e.think = 1; } return; }
    }
    function freeOwn(test = () => true) { const l = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y) && test(x, y)) l.push([x, y]); return l; }
    function decide() { // decision 0x80BA500
      if (e.count >= e.limit) { // 0x80BA562: a free panel of its area in MegaMan's row (0x80BA5D4; Blind / Confused: any, 0x80B56A4)
        const d = pick(api, dazed(e) ? freeOwn() : freeOwn((x, y) => y === p.y));
        if (d && d[1] === p.y) { e.dest = d; e.breath = true; return go(e, 'move', null); } }
      const d = pick(api, freeOwn()); // 0x80BA516 (0x80B552A)
      if (!dazed(e) || api.rng() < 0.5) e.count++;
      if (!d) { e.think = 20; return; } e.dest = d; go(e, 'move', null);
    }
    function fireball() { // t3 0x30 (0x80D2F70 → 0x80D2DE8, sprite 0x10/0x13) from the panel ahead 23 px up, sound 0xC4
      const d = pv(P.damage, v), sp = P.speed.value[v] / 40, y = e.y, splash = P.splash.value[v >> 1]; let fx0 = e.x - 1;
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { fx0 -= sp; const x = Math.round(fx0); if (x < 0) return false;
        h.draw = { key: 'bn4spikeyfire', seq: 'ball', x: fx0, y, z: 23, flip: true };
        if (p.x === x && p.y === y && p.invuln <= 0) { api.hitPlayerCells([[x, y]], d, { element: 'fire' }); // effect 0x2A, sound 0xBC, the splash (t3 0x3 region 1, 22 frames)
          const cells = splash.map(([dx, dy]) => [x - dx, y + dy]).filter(([cx, cy]) => cx >= 0 && cx <= 5 && cy >= 0 && cy <= 2);
          for (const [cx, cy] of cells) { let hit = false; (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(g) { if (!hit && p.x === cx && p.y === cy && p.invuln <= 0) { hit = true; api.hitPlayerCells([[cx, cy]], d, { element: 'fire' }); } return g.t < 22; } }); }
          return false; }
        return true; } });
    }
  },
  // Gaia (t1 0x1B, 0x80BB158): guards (no damage) for 50–30 frames at a time; after 4 of those (one Gaia at a time) it
  // drops its guard, blinks, and slams its hammer on the panel ahead: the ground shakes, the EX and higher versions crack 1–3
  // panels of MegaMan's area and hold him still, and 30 frames later two rocks fall on other panels of his area.
  Gaia(e, api) {
    const P = AI.Gaia, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.count = 0; e.think = 1; }
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'guard': if (e.stateT >= pv(P.guard, v)) { go(e, 'idle', null); e.think = 1; } return; // attack 7 0x80BB3E0
      case 'slam': return slam();
    }
    function decide() { // decision 0x80BB27C
      if (e.count < 4) { e.count++; setAnim(e, 'guard'); e.guard = true; return go(e, 'guard', null); }
      if (useVirusChip(e, api)) { e.think = 1; return; } // 0x80BB35C
      if (attacking(s, e, 'Gaia')) { e.think = 1; return; } // 0x80B6568 ids 0x13–0x18 in state 8
      e.count = 0; e.attacking = true; go(e, 'slam', null);
    }
    function slam() { // attack 8 0x80BB42A
      const t = e.stateT - 1, d = pv(P.damage, v);
      if (t < 30) { e.guard = false; setAnim(e, (t >> 1) & 1 ? 'guard' : 'idle'); return; } // 30 frames, animations 0 / 1 by turns, flag 1 off
      if (t === 30) setAnim(e, 'idle');
      if (t === 30 + 22) e.counterT = 14;
      if (t === 60) { setAnim(e, 'slam'); snd(api, 0x122); } // 0x80BB4A4: sound 0x122
      const S = 66; // 6 frames on: the hammer's hit on the panel ahead (t3 0x7C record 0x1505FF01, region 1) for 90 − 6 frames
      if (t === S) { e.hx = e.x - 1; e.ground = e.hx >= 0 && standable(s, e.hx, e.y);
        if (e.ground) { s.effects.push({ kind: 'shake', t: 0, life: 40 }); cracks(); snd(api, 0xA2); } } // 0x80BB518: sound 0xA2
      if (t >= S && t < 60 + 90 && e.hx >= 0 && p.x === e.hx && p.y === e.y && !e.hit) { e.hit = true; api.hitPlayerCells([[e.hx, e.y]], d); }
      if (e.ground && t >= S && t <= 60 + 40 && v > 0 && p.hp > 0) p.immobile = Math.max(p.immobile || 0, 4); // t3 0x3 region 0x84, status 0x43 (held), while 90 → 50
      if (e.ground && t === 60 + 30) rocks(d);
      if (t === 60 + 90) setAnim(e, 'recover');
      if (t >= 60 + 90 + 14) { e.hit = false; e.attacking = false; setAnim(e, 'idle'); go(e, 'idle', null); e.think = 1; }
    }
    function mine() { const l = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && standable(s, x, y) && !(x === p.x && y === p.y)) l.push([x, y]);
      for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(api.rng() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
    function cracks() { for (const [x, y] of mine().slice(0, P.cracks.value[v])) crackPanel(s, x, y); } // 0x80BB5BE: 0x8009AEC on shuffled panels
    function rocks(d) { // 0x80D06BE: 2 shuffled panels of his area (Blind / Confused: 0x80D0740); t3 0x1D from 160 px, 1/16 px a frame² more
      for (const [x, y] of mine().slice(0, 2)) { let z = 160, vz = 0, hit = false;
        (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { vz += 1 / 16; z -= vz;
          h.draw = { key: 'bn4rock', seq: 'rock', x, y, z: Math.max(0, z) };
          if (z < 30 && !hit && p.x === x && p.y === y && p.invuln <= 0) { hit = true; api.hitPlayerCells([[x, y]], d); }
          if (z <= 0) { warp(api, e, 'e15', x, y, 0); snd(api, 0xA3); return false; } return true; } }); } // landing: debris, sound 0xA3 (0x80D0A16)
    }
  },
  // VolGear (t1 8, 0x80B6208; fire): moves up and down its column, toward MegaMan's row when it can. In his row, or after 8 or
  // so moves, it fires: the base versions send a fire tower down the row that steps toward his row; the EX versions mark his
  // panel and 2 others of his area and raise fire pillars on them. One VolGear fires at a time.
  VolGear(e, api) {
    const P = AI.VolGear, s = api.s, p = s.player, v = e.variant;
    if (!e.init) { e.init = true; e.count = 0; e.think = 1; }
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; if (e.waited) { e.waited = false; return moveTo(); } return decide();
      case 'move': { const t = e.stateT - 1; // state 8 0x80B65A8: the wait, animation 1 for 6, effect 0x15 8 px up, there, animation 2 for 5, the after wait
        if (t === 0) setAnim(e, 'sink');
        if (t === 6) { warp(api, e, 'e15', e.x, e.y); [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'rise'); }
        if (t === 11) setAnim(e, 'idle');
        if (t >= 11 + pv(P.after, v)) { go(e, 'idle', null); e.think = 1; } return; }
      case 'tower': case 'pillars': return fire();
    }
    function decide() { // decision 0x80B62FC
      if (!attacking(s, e, 'VolGear') && (p.y === e.y || e.count >= 8)) { e.count = 0; e.attacking = true; return go(e, v & 1 ? 'pillars' : 'tower', null); } // 0x80B6410: odd versions attack 0xA
      if (useVirusChip(e, api)) { e.think = 1; return; } // 0x80B63AA: its chip instead of a move
      e.count += 1 + Math.floor(api.rng() * 2);
      e.waited = true; e.think = pv(P.wait, v); // state 8 0x80B65D0: the wait first (flag 0x4000: 80)
    }
    function moveTo() { // 0x80B642C: a panel of its column, MegaMan's row first; Blind / Confused: any (0x80B649E)
      const l = [0, 1, 2].filter(y => y !== e.y && api.side(e.x, y) === 'e' && standable(s, e.x, y) && !api.at(e.x, y)).map(y => [e.x, y]);
      let d = null; if (dazed(e)) d = pick(api, l); else if (l.length === 1) d = l[0]; else if (l.length > 1) { const r = Math.floor(api.rng() * l.length); d = l[r][1] === p.y ? l[r] : l[r ^ 1] || l[r]; }
      if (!d) { e.think = 1; return; } e.dest = d; go(e, 'move', null);
    }
    function fire() {
      const t = e.stateT - 1, d = pv(P.damage, v);
      if (t === 0) setAnim(e, 'ready');
      if (t === 6) setAnim(e, 'fire');
      if (e.state === 'tower') { // attack 9 0x80B67F8: 20 frames, then (not while Blind / Confused) the tower from the panel ahead, counter window 20; 30 frames
        if (t === 20) { e.counterT = 20; if (!dazed(e)) tower(e.x - 1, e.y, d, P.tower.value); }
        if (t === 50 + 10) setAnim(e, 'after');
        if (t >= 50 + 10 + 20) done(); return; }
      if (t === 20) { e.marks = targets(); e.counterT = 20; } // attack 0xA 0x80B66E2
      if (t > 20 && t < 60 && !((60 - t) & 4)) lit(api, e, e.marks);
      if (t === 60) { for (const [x, y] of e.marks) pillar(x, y, d); snd(api, 0x9D); } // 0x80B67AA / t3 0x19 0x80CFFFA: sound 0x9D
      if (t === 70) setAnim(e, 'after');
      if (t >= 90) done();
    }
    function done() { e.attacking = false; setAnim(e, 'idle'); go(e, 'idle', null); e.think = 1; }
    function targets() { // 0x80B64FC: MegaMan's panel (Blind / Confused: a random one) and two more panels of his area, shuffled
      const l = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && standable(s, x, y) && !(x === p.x && y === p.y)) l.push([x, y]);
      for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(api.rng() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
      return dazed(e) ? l.slice(0, 3) : [[p.x, p.y], ...l.slice(0, 2)];
    }
    function tower(x, y, d, T) { // t3 0x1A (0x80D014E, record 0x80D013C by version / 2: sprite 0x10/0x0A, 80 frames; the next tower a panel on,
      if (x < 0 || x > 5 || !standable(s, x, y)) return; //   a row toward MegaMan's row, after 24 / 22 / 20 frames), region 1, sound 0x9D
      const next = T.next[v >> 1]; let hit = false; snd(api, 0x9D); // 0x80D021E
      (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) {
        h.draw = { key: 'bn4volfire', seq: h.t < 3 ? 'rise' : h.t < T.life - 3 ? 'burn' : 'fall', t: h.t < 3 ? h.t : h.t < T.life - 3 ? h.t - 3 : h.t - T.life + 3, x, y, z: 0 };
        if (h.t === next) tower(x - 1, y + Math.sign(p.y - y), d, T);
        if (!hit && p.x === x && p.y === y && p.invuln <= 0) { hit = true; api.hitPlayerCells([[x, y]], d, { element: 'fire' }); }
        return h.t < T.life; } });
    }
    function pillar(x, y, d) { // t3 0x19 (0x80D00B8 → 0x80CFF80, sprite 0x10/0x0A): 3 frames, then 60 burning (region 1), then gone
      let hit = false; (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) {
        h.draw = { key: 'bn4volfire', seq: h.t < 3 ? 'rise' : h.t < 63 ? 'burn' : 'fall', t: h.t < 3 ? h.t : h.t < 63 ? h.t - 3 : h.t - 63, x, y, z: 0 };
        if (h.t >= 3 && h.t < 63 && !hit && p.x === x && p.y === y && p.invuln <= 0) { hit = true; api.hitPlayerCells([[x, y]], d, { element: 'fire' }); }
        return h.t < 66; } });
    }
  },
};
