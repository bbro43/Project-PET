// BN1–3 virus families the app adds for the thin net maps (owner, 14 Dec 2026). Stats and names: data/bn123-viruses.mjs
// (ROM tables). AI decoded from each family's own code (BN3 Blue t1 objects; no public disassembly). Per-version numbers
// are copied from each family's table, with its address.
//
// The BN3 virus framework is the Navis' (0x80AD808): the object's state byte [r5+9] indexes a list whose entries 0–7 are
// shared (flinch, paralysis …) and 8 on are the family's own; [r5+0xA] steps through a state's phases. The version is
// [r5+4]; the sprite palette is the version (0x8002BDC).
import BN123V from '../../data/bn123-viruses.mjs';
import { standable } from './panels.mjs';

// GBA BIOS ArcTan2 (swi 0xA), as hardware computes it (the polynomial and quadrant rules of the BIOS routine).
function biosArcTan(i) {
  const a = -((i * i) >> 14); let b = ((0xA9 * a) >> 14) + 0x390;
  for (const k of [0x91C, 0xFB6, 0x16AA, 0x2081, 0x3651, 0xA2F9]) b = ((b * a) >> 14) + k;
  return (i * b) >> 16;
}
function biosArcTan2(x, y) {
  if (!y) return x >= 0 ? 0 : 0x8000; if (!x) return y >= 0 ? 0x4000 : 0xC000;
  const q = (n, d) => Math.trunc((n << 14) / d);
  if (y >= 0) { if (x >= 0) { if (x >= y) return biosArcTan(q(y, x)); } else if (-x >= y) return biosArcTan(q(y, x)) + 0x8000; return 0x4000 - biosArcTan(q(x, y)); }
  if (x <= 0) { if (-x > -y) return biosArcTan(q(y, x)) + 0x8000; } else if (x >= -y) return biosArcTan(q(y, x)) + 0x10000;
  return 0xC000 - biosArcTan(q(x, y));
}
// BN3 0x8000E86 + 0x8000EE0: the nearest of 4 directions toward (dx, dy) — ((angle >> 8) + 0x20) >> 6 — as a panel step.
export function bn3Step4(dx, dy) {
  if (!dx && !dy) return [0, 0];
  const q = ((((biosArcTan2(dx, dy) & 0xFFFF) >> 8) + 0x20) & 0xFF) >> 6;
  return [[1, 0], [0, 1], [-1, 0], [0, -1]][q];
}

export const BN123_VIRUS_FAMILIES = ['Canodumb', 'Ratty', 'Fishy', 'Totem', 'Beetle', 'Slimer', 'Scuttle', 'Spooky', 'Handy', 'Snapper'];
export const bn123Stats = family => BN123V.families[family];
export const BN123_VIRUS_SPRITE = Object.fromEntries(BN123_VIRUS_FAMILIES.map(f => [f, BN123V.families[f].sprite]));

const snd = (api, id) => api.sound(id, 'bn3'); // a BN3 sound effect at the frame its code plays it
const snd2 = (api, id) => api.sound(id, 'bn2'); // a BN2 one
const setAnim = (e, anim) => { e.anim = anim; e.animT = 0; };
const go = (e, state, anim) => { e.state = state; e.stateT = 0; if (anim) setAnim(e, anim); };
const fn = (api, e, o) => (api.s.spawning || api.s.hazards).push({ kind: 'fn', owner: e.id, t: 0, ...o });

export const BN123_VIRUS_BEHAVIOUR = {
  // Canodumb (BN3 t1 0xF, 0x80BAC88; sprite 4/2). Per-version table 0x80AE850 (2 bytes): wait 40, damage 10 / 50 / 100.
  // State 8 (0x80BAD5C): animation 0, waits the table's 40 frames, then until MegaMan stands in its row (0x80013D2).
  // State 9 (0x80BADB6): 0x20 frames, then its sight (t3 0x1C 0x80D8D60, sprite 0x10/0x01) on the panel ahead. The sight
  // moves down the row a panel every 12 / 9 / 6 frames (table 0x80D8DF8); touching MegaMan it stops, flashes white every 4
  // frames for 15, then sets the Canodumb's signal byte [r5+5] and goes; off the field it goes without it and the Canodumb
  // waits again. State 10 (0x80BAE1A): animation 1; on its fire frame a cannon (t3 1 0x80D5F18, the BN3 Cannon: it strikes
  // the first thing down the row) with the table's damage, sound 0x74; back to 8 when the animation ends.
  Canodumb(e, api) {
    const s = api.s, p = s.player, v = Math.min(e.variant, 2), D = [10, 50, 100][v], per = [12, 9, 6][v];
    switch (e.state) {
      case 'idle': if (e.stateT < 40 || p.y !== e.y) return; return go(e, 'aim', null);
      case 'aim':
        if (e.stateT === 0x20) { e.sight = { x: e.x - 1, t: 0, lock: -1 }; if (e.sight.x < 0) { e.sight = null; return go(e, 'idle', 'idle'); } sight(); }
        if (e.stateT <= 0x20 || !e.sight) return;
        if (e.sight.done) { const ok = e.sight.fire; e.sight = null; return ok ? go(e, 'fire', 'fire') : go(e, 'idle', 'idle'); }
        return;
      case 'fire':
        if (e.stateT === 1) { // the animation's flagged frame (frame 2, sprite_getFrameParameters & 0x81)
          snd(api, 0x74); e.counterT = 0;
          for (let x = e.x - 1; x >= 0; x--) { if (p.x === x && p.y === e.y) { api.hitPlayerAt(x, e.y, D, { element: 'none' }); s.effects.push({ kind: 'blast', x, y: e.y, t: 0 }); break; } }
        }
        if (e.stateT >= 16) go(e, 'idle', 'idle'); // the end of animation 1 (16 frames)
    }
    function sight() {
      const S = e.sight, y = e.y;
      fn(api, e, { step(h) {
        if (!(e.hp > 0) || e.sight !== S) return false;
        if (S.lock < 0) { if (p.x === S.x && p.y === y) S.lock = 0; else if (++S.t >= per) { S.t = 0; S.x--; if (S.x < 0) { S.done = true; return false; } } }
        else if (++S.lock >= 15) { S.fire = true; S.done = true; return false; }
        h.draw = { key: 'bn3:10:1', seq: 's0', x: S.x, y, z: 7, shade: S.lock >= 0 && S.lock & 4 ? { add: 31 } : undefined };
        return true; } });
    }
  },

  // Fishy (BN3 t1 0x18, 0x80BCFDC; sprite 4/3). Per-version table 0x80AE900 (8 bytes): re-runs, damage (u16), dash speed
  // (16.16 a frame): 1, 30, −4 · 0, 60, −5.5 · 2, 90, −6.5 · 4, 150, −8.
  // State 9 (0x80BD12C): it swims up and down its column, a row per 0x20 frames (0xC000 a frame; animation 1 or 3 by its
  // direction), turning where the next panel isn't its own free one (0x800BF06, flags 0x20). When MegaMan stands in its row
  // (0x80013D2) state 10 (0x80BD246): animation 5 (13 frames, counter window 20), then animation 6, sound 0x94, and it
  // dashes down the row at the table's speed. Off the field's left edge it comes back at the right edge in MegaMan's row
  // and dashes again, the table's re-runs times (0x80BD2FE); then it returns to its panel (0x80AF1A6). Fishy2 (version 1)
  // leaves a flame (t3 0x33 0x80DC3F0, sprite 0x10/0x3A, 180 frames, its damage) on each panel it crosses. Its body hits MegaMan on contact.
  Fishy(e, api) {
    const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = [[1, 30, 4], [0, 60, 5.5], [2, 90, 6.5], [4, 150, 8]][v], per = 40 / T[2];
    if (!e.init) { e.init = true; e.dir = 1; }
    switch (e.state) {
      case 'idle':
        if (p.y === e.y && e.stateT > 0) { e.runs = T[0]; return go(e, 'windup', 'windup'); }
        { const ny = e.y + e.dir; if (ny < 0 || ny > 2 || api.side(e.x, ny) !== 'e' || !standable(s, e.x, ny) || api.at(e.x, ny)) { e.dir = -e.dir; return; }
          e.from = e.y; e.ny = ny; return go(e, 'swim', e.dir > 0 ? 'swimDown' : 'swimUp'); }
      case 'swim': {
        const f = Math.min(1, e.stateT / 0x20); e.drawY = e.from + (e.ny - e.from) * f; if (f >= 0.5) e.y = e.ny;
        if (f >= 1) { e.drawY = e.y; go(e, 'idle', 'idle'); } return;
      }
      case 'windup': if (e.stateT === 1) e.counterT = 20; if (e.stateT < 13) return; snd(api, 0x94); e.fx = e.x; e.hit = false; e.lastX = e.x; return go(e, 'dash', 'dash');
      case 'dash': {
        e.fx -= 1 / per; e.drawX = e.fx; const x = Math.round(e.fx);
        if (x !== e.lastX) { e.lastX = x; if (x >= 0) { e.x = Math.max(0, x); if (v === 1 && standable(s, x, e.y)) flame(x, e.y); } }
        if (!e.hit && x === p.x && e.y === p.y && p.invuln <= 0) { e.hit = true; api.hitPlayerAt(p.x, p.y, T[1], { element: e.element }); }
        if (e.fx > -1) return;
        if (e.runs-- > 0) { e.fx = 6; e.lastX = 6; e.y = p.y; e.drawY = p.y; e.hit = false; snd(api, 0x94); return; }
        e.x = e.homeX; e.y = e.homeY; e.drawX = e.x; e.drawY = e.y; return go(e, 'idle', 'idle');
      }
    }
    function flame(x, y) { let t = 0; fn(api, e, { step(h) { h.draw = { key: 'bn3:10:3a', seq: 's0', x, y, z: 0 }; if (p.x === x && p.y === y && p.invuln <= 0) api.hitPlayerAt(x, y, T[1], { element: 'fire' }); return ++t < 180; } }); }
  },

  // Totem (BN3 t1 0x4F, 0x80CCC38; sprite 4/0x25; fire). Per-version table 0x80AED50 (8 bytes): wait 50 / 50 / 25 / 25,
  // damage 50 / 100 / 150 / 200, heal 75 / 100 / 150 / 150 (×2), and its flame's parameters: 3 panels, life 180 / 180 / 150 / 150, gap 60 / 60 / 50 / 50.
  // Each flame (t3 0x86) starts the next one down the row gap / 2 frames later with life − gap, so the three end together
  // or sooner (180 / 120 / 60); a flame that has hit something doesn't spread.
  // State 8 (0x80CCD1C): animation 0; after the wait it raises a flame tower (t3 0x86 0x80E7FDE, sprite 0x0C/0x10) on the
  // panel ahead (counter window 10) and keeps a sound (0x82) going every 15 frames while it burns; the wait again once it's
  // gone. A hit (its damage flag, 0x80AF178) switches it to state 9 (0x80CCDE8): animation 1 then 2, and every 100 frames,
  // three times in all, it heals the ally (virus) at half HP or less with the least HP by twice the table's heal
  // (0x80CCE76 → 0x80ADBFC). The next hit switches it back (animation 3).
  Totem(e, api) {
    const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = [[50, 50, 75, 180, 30], [50, 100, 100, 180, 30], [25, 150, 150, 150, 25], [25, 200, 150, 150, 25]][v];
    if (!e.init) { e.init = true; e.heals = 3; e.lastHp = e.hp; e.mode = 'fire'; e.think = T[0]; }
    const hit = e.hp < e.lastHp; e.lastHp = e.hp;
    if (hit) { if (e.mode === 'fire') { e.mode = 'heal'; e.burning = null; return go(e, 'toHeal', 'toHeal'); } e.mode = 'fire'; return go(e, 'toFire', 'toFire'); }
    switch (e.state) {
      case 'idle':
        if (e.burning) { if (e.stateT % 15 === 0) snd(api, 0x82); return; }
        if (e.stateT < e.think) return; e.counterT = 10; tower(); return;
      case 'toHeal': if (e.stateT >= 8) go(e, 'heal', 'healIdle'); return;
      case 'toFire': if (e.stateT >= 11) { e.think = T[0]; go(e, 'idle', 'idle'); } return;
      case 'heal':
        if (e.stateT % 100 !== 99 || e.heals <= 0) return;
        { const ally = s.enemies.filter(o => o !== e && o.hp > 0 && o.kind !== 'coil' && o.hp <= o.maxHp / 2).sort((a, b) => a.hp - b.hp)[0];
          if (ally) { ally.hp = Math.min(ally.maxHp, ally.hp + 2 * T[2]); s.effects.push({ kind: 'heal', x: ally.x, y: ally.y, t: 0 }); e.heals--; } }
    }
    function tower() { // t3 0x86 (0x80E7E14): the record's bytes 4–7 = panels 3, flag, life, gap × 2
      if (e.x - 1 < 0) return; const life0 = v < 2 ? 180 : 150, step = v < 2 ? 60 : 50; e.burning = true;
      flame(e.x - 1, 3, life0, true);
      function flame(x, n, life, first) {
        if (x < 0) { if (first) e.burning = null; return; } let t = 0, hit = false, spread = false;
        fn(api, e, { step(h) {
          // a flame that has hit something doesn't spread (0x80E7F44: [0x50]+0x2C); the next one starts gap / 2 frames on,
          // n − 1 left, life − gap; the first one ending ends the Totem's sound loop
          if (!spread && !hit && t === step / 2 && n > 1) { spread = true; flame(x - 1, n - 1, life - step, false); }
          if (t++ >= life) { if (first) { e.burning = null; e.think = T[0]; e.stateT = 0; } return false; }
          h.draw = { key: 'bn3:c:10', seq: 's0', x, y: e.y, z: 0 };
          if (p.x === x && p.y === e.y && p.invuln <= 0) { hit = true; api.hitPlayerAt(x, e.y, T[1], { element: 'fire' }); }
          return true; } });
      }
    }
  },

  // Beetle (BN3 t1 0xD, 0x80BA540; sprite 4/0x13; Beetle / Deetle / Geetle / BeetleΩ). Per-version table 0x80AE810
  // (12 bytes): frames a column move 25 / 22 / 20 / 16, a row move 15 / 13 / 12 / 10, damage 20 / 50 / 80 / 140, bombs a
  // throw 1 / 2 / 3 / 3. State 8 (0x80BA618): animation 0 for 60 frames. State 9 (0x80BA658): moves (animation 1) — to
  // keep three columns ahead of MegaMan in his row (0x80BA894), else to a free panel of its area; after each move, with
  // MegaMan ahead of it, a count from 4 runs down (0x80BA85C) and at 0 it throws: state 10 (0x80BA776), animation 2, on its
  // flagged frame a bomb (t3 0x27 0x80DAD90, sprite 0x0C/2; 2.9 px a frame toward MegaMan's panel, falling 0x2800) with the
  // damage, sound 0x74; for each further bomb it aims at a random panel round MegaMan (0x800B84E). Then state 8.
  Beetle(e, api) {
    const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = [[25, 15, 20, 1], [22, 13, 50, 2], [20, 12, 80, 3], [16, 10, 140, 3]][v];
    if (!e.init) { e.init = true; e.count = 4; }
    switch (e.state) {
      case 'idle': if (e.stateT < 60) return; return go(e, 'move', 'move');
      case 'move': {
        if (!e.dest) {
          let d = null;
          if (p.y === e.y) { const want = p.x + 3, nx = e.x + Math.sign(want - e.x); if (want !== e.x && nx >= 0 && nx <= 5 && api.side(nx, e.y) === 'e' && standable(s, nx, e.y) && !api.at(nx, e.y)) d = [nx, e.y]; }
          else { const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [e.x + a, e.y + b]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y)); d = opts.length ? opts[Math.floor(api.rng() * opts.length)] : null; }
          if (!d) { if (e.stateT >= T[1]) { e.stateT = 0; if (check()) return attack(); } return; }
          e.dest = d; e.from = [e.x, e.y]; e.len = d[0] !== e.x ? T[0] : T[1]; e.stateT = 0; return;
        }
        const f = Math.min(1, e.stateT / e.len); e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * f; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * f;
        if (f >= 0.5) { e.x = e.dest[0]; e.y = e.dest[1]; }
        if (f >= 1) { e.drawX = e.x; e.drawY = e.y; e.dest = null; e.stateT = 0; if (check()) return attack(); }
        return;
      }
      case 'throw':
        if (e.stateT === 8) { e.counterT = 16; snd(api, 0x74); bomb(e.target); }
        if (e.stateT >= 27) {
          if (++e.thrown < T[3]) { const opts = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const x = p.x + a, y = p.y + b; if (x >= 0 && x < e.x && y >= 0 && y <= 2) opts.push([x, y]); }
            if (opts.length) { e.target = opts[Math.floor(api.rng() * opts.length)]; return go(e, 'throw', 'throw'); } }
          return go(e, 'idle', 'idle');
        }
    }
    function check() { if (p.x >= e.x) { e.count = 4; return false; } if (--e.count > 0) return false; e.count = 4; return true; }
    function attack() { e.target = [p.x, p.y]; e.thrown = 0; go(e, 'throw', 'throw'); }
    function bomb([tx, ty]) {
      const x0 = e.x - 0.4, y0 = e.y, dist = Math.hypot((tx - x0) * 40, (ty - y0) * 24), n = Math.max(8, Math.round(dist / 2.9)), H = Math.min(24, 0.156 * n * n / 8); let t = 0;
      fn(api, e, { step(h) { t++; const f = t / n;
        h.draw = { key: 'bn3:c:2', seq: 's0', x: x0 + (tx - x0) * f, y: y0 + (ty - y0) * f, z: 16 * (1 - f) + 4 * H * f * (1 - f) };
        if (t < n) return true;
        if (standable(s, tx, ty)) { s.effects.push({ kind: 'blast', x: tx, y: ty, t: 0 }); api.hitPlayerAt(tx, ty, T[2], { element: 'none' }); }
        return false; } });
    }
  },

  // Slimer (BN3 t1 0x1A, 0x80BDB1C; sprite 4/0x1C; aqua; Slimer / Slimey / Slimest / SlimerΩ). Per-version table 0x80AE940
  // (3 bytes): wait 180 / 140 / 100 / 60, damage 30 / 60 / 90 / 150, wait after a leap 120 / 100 / 80 / 60.
  // State 8 (0x80BDC24): the wait, then — MegaMan on one of the 4 panels around it (0x800B85A, flags 0x810000) — a leap
  // (state 10), else a hop (state 9). Where it hops (0x80BDF7C), one picked at random: the panel above or below it that
  // isn't its side's but has its side's panel (or the field's edge) behind (0x80BE014); else the panel ahead, if free and
  // not in MegaMan's back column; else a free panel of its side around it, not in the back column (0x80BE054).
  // So it comes out onto MegaMan's front column and goes up and down it.
  // Hop (0x80BDC6C): animation 1, then 2 for 16 frames — 1.5 px a frame for a row, 2.5 for a column, Z from 8.5 down by 1 a
  // frame — then 3 and the wait (byte 0). Leap (0x80BDDAA): animation 1 (counter window 20), then 2, sound 0xAB, 8 frames
  // toward him at 3 px a frame (0x80BDE16 picks 5 for a column move by comparing X with [r5+0x14], but [r5+0x14] was just
  // set to the same X and 0x80AEEC6 only writes the field's panel table, so it is always 3: a whole row, 0.6 of a column),
  // Z from 4.25 down by 0.5; at the top a splash (t3 7 0x80D693C) on his panel for the damage; 8 frames back the same way;
  // animation 3, then the wait after a leap (byte 2).
  Slimer(e, api) {
    const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = [[180, 30, 120], [140, 60, 100], [100, 90, 80], [60, 150, 60]][v];
    if (!e.init) { e.init = true; e.think = T[0]; }
    switch (e.state) {
      case 'idle':
        if (e.stateT < e.think) return;
        if (Math.abs(p.x - e.x) + Math.abs(p.y - e.y) === 1) { e.target = [p.x, p.y]; e.counterT = 20; return go(e, 'crouchL', 'crouch'); }
        return go(e, 'crouchH', 'crouch');
      case 'crouchH': {
        if (e.stateT < 12) return;
        const t = pick(); if (!t) { e.think = T[0]; return go(e, 'land', 'land'); }
        e.from = [e.x, e.y]; e.to = t; e.x = t[0]; e.y = t[1]; return go(e, 'hop', 'air'); // the panel is its own from the start (0x80AEEC6)
      }
      case 'hop': { const f = Math.min(1, e.stateT / 16), k = e.stateT;
        e.drawX = e.from[0] + (e.to[0] - e.from[0]) * f; e.drawY = e.from[1] + (e.to[1] - e.from[1]) * f; e.z = 8.5 * k - k * (k + 1) / 2;
        if (f < 1) return; e.z = 0; e.drawX = e.x; e.drawY = e.y; e.think = T[0]; return go(e, 'land', 'land'); }
      case 'crouchL': if (e.stateT < 12) return; snd(api, 0xAB); return go(e, 'leap', 'air');
      case 'leap': {
        const k = e.stateT, [tx, ty] = e.target, f = k <= 8 ? k / 8 : (16 - k) / 8; // 3 px a frame × 8 = 24 px: a whole row, 0.6 of a column
        e.drawX = e.x + (tx - e.x) * f * 0.6; e.drawY = e.y + (ty - e.y) * f;
        e.z = Math.max(0, 4.25 * k - 0.25 * k * (k + 1));
        if (k === 8) { s.effects.push({ kind: 'splash', x: tx, y: ty, t: 0 }); if (p.x === tx && p.y === ty) api.hitPlayerAt(tx, ty, T[1], { element: 'aqua' }); }
        if (k < 16) return; e.z = 0; e.drawX = e.x; e.drawY = e.y; e.think = T[2]; return go(e, 'land', 'land'); }
      case 'land': if (e.stateT >= 12) go(e, 'idle', 'idle'); return;
    }
    function free(x, y) { return x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(s, x, y) && !api.at(x, y) && !(p.x === x && p.y === y); }
    function pick() {
      let c = [-1, 1].map(d => [e.x, e.y + d]).filter(([x, y]) => free(x, y) && api.side(x, y) !== 'e' && (x + 1 > 5 || api.side(x + 1, y) === 'e'));
      if (!c.length && e.x - 1 >= 1 && free(e.x - 1, e.y)) return [e.x - 1, e.y]; // the game's column (1–6) over 1
      if (!c.length) c = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [e.x + a, e.y + b]).filter(([x, y]) => x >= 1 && free(x, y) && api.side(x, y) === 'e');
      return c.length ? c[Math.floor(api.rng() * c.length)] : null;
    }
  },

  // Scuttle family (BN3 t1 0x48, 0x80CB33C; sprite 4/0x12): Scutz (fire), Scuttle (aqua), Scuttler (elec), Scuttzer (wood),
  // Scuttlest, ScuttleΩ. Per-version table 0x80AECD0 (12 bytes): wait 40, how it picks a row (0: MegaMan's; 4: a random free
  // one that isn't MegaMan's — Scutz, Scuttler, Scuttzer), wait after an attack 60 / 90 / 120 / 60 / 60 / 60, aura (byte 3),
  // damage 200 (Ω 300), frames a row 30 / 20 / 40 / 24 / 15 / 15 (24 px each).
  // Aura: the init sets its collision barrier byte to 0x18 (Scutz–Scuttzer) or 0x1C (Scuttlest, Ω) and shows t4 0x4 (sprite
  // 0x0C/0x04, palette 0 / 1, hide mask 0x3B0 / 0x3D0 — which leaves its value label, 100 / 200) on it; the barrier handlers (0x80AD988, table 0x80AD9A8) absorb every hit under 100 (0x18) or
  // 200 (0x1C), and one at or over it breaks the aura (absorbed too).
  // State 8 (0x80CB42C): the wait. State 9 (0x80CB470): it walks only up or down its column, a row at a time, to the row it
  // picked (0x80CB6F8 / 0x80CB73C), and attacks there or where the next panel isn't free. State 10 (0x80CB5B4): animation 2,
  // counter window 20; on its flagged frame its version's attack (0x80CB60C); after the animation the wait after an attack,
  // which also holds while the attack's object lasts.
  //   Scutz: fire towers (t3 0x7B 0x80E6910, sprite 0x10/0x22, record 0x80E6900: sound 0x80, 20, 90) — one on the panel
  //   ahead; each starts the next one a panel further 20 frames after it rises, a row nearer MegaMan's row (as it was when
  //   it rose), stands 90 frames; off the field the chain ends.
  //   Scuttle: an IceCube (t3 0x12 0x80D7B96 record 4: animation 4 of sprite 0x10/0x08, 200 HP, 6000 frames) on the panel
  //   ahead, sound 0xE8.
  //   Scuttler: three lightning bolts (t3 0x7F → t3 0x53 record 2: sprite 0x14/0x0E, sound 0xBB) on MegaMan's panel, at 1, 31
  //   and 61 frames; each strikes 15 frames after it's placed, plays 8 frames, then hits for 8.
  //   Scuttzer: a vine (t3 0x61 → t3 0x62, sprite 0x10/0x2E) rises on the panel ahead; every 43 frames another rises a panel
  //   nearer MegaMan (0x8001436 / 0x8000EE0: the BIOS ArcTan2 toward him rounded to 4 directions). It hits as it tops out (frame 26) until it
  //   sinks; one that hits MegaMan or is broken ends the chain.
  //   Scuttlest / Ω: a laser (t3 0x7C 0x80E6B74, sprite 0x10/0x47, sound 0x97): 50 frames; it reaches 1–5 panels down the
  //   row at frames 6 / 9 / 12 / 14 / 17 (table 0x80E6CC4), each panel's hit lasting to frame 40.
  Scuttle(e, api) {
    const s = api.s, p = s.player, v = Math.min(e.variant, 5), R = [[4, 60, 30], [0, 90, 20], [4, 120, 40], [4, 60, 24], [0, 60, 15], [0, 60, 15]][v];
    const D = v === 5 ? 300 : 200, el = ['fire', 'aqua', 'elec', 'wood', 'none', 'none'][v];
    if (!e.init) { e.init = true; e.auraMin = v >= 4 ? 200 : 100; aura(); }
    switch (e.state) {
      case 'idle': if (e.stateT < 40) return; return pick();
      case 'walk': {
        const f = Math.min(1, e.stateT / R[2]); e.drawY = e.from + (e.ny - e.from) * f;
        if (f < 1) return; e.drawY = e.y; if (e.y === e.goal) return go(e, 'attack', 'attack'); return step();
      }
      case 'attack':
        if (e.stateT === 1) e.counterT = 20;
        if (e.stateT === 25) attack(); // the flagged frame of animation 2
        if (e.stateT === 31) setAnim(e, 'idle');
        if (e.stateT >= 31 && (e.busy || e.stateT < 31 + R[1])) return;
        if (e.stateT >= 31 + R[1]) go(e, 'idle', 'idle');
    }
    function free(y) { return y >= 0 && y <= 2 && api.side(e.x, y) === 'e' && standable(s, e.x, y) && !api.at(e.x, y); }
    function pick() {
      if (R[0] === 0) e.goal = p.y;
      else { const rows = [2, 1, 0].filter(y => y !== e.y && y !== p.y && free(y)); if (!rows.length) return go(e, 'attack', 'attack'); e.goal = rows[Math.floor(api.rng() * rows.length)]; }
      if (e.goal === e.y) return go(e, 'attack', 'attack');
      step();
    }
    function step() { const ny = e.y + Math.sign(e.goal - e.y); if (!free(ny)) return go(e, 'attack', 'attack'); e.from = e.y; e.ny = ny; e.y = ny; go(e, 'walk', 'walk'); } // the panel it walks to is its own from the start (0x80AEEC6)
    function aura() { fn(api, e, { step(h) { if (!(e.hp > 0) || !(e.auraMin > 0)) return false; h.draw = { key: v >= 4 ? 'bn3:c:4#h3d0' : 'bn3:c:4#h3b0', seq: 's0', x: e.drawX ?? e.x, y: e.drawY ?? e.y, z: 4, pal: v >= 4 ? 1 : 0, alpha: 0.5 }; return true; } }); }
    function hit(x, y, h, mem) { if (p.x === x && p.y === y && p.invuln <= 0 && !mem.hit) { mem.hit = true; api.hitPlayerAt(x, y, D, { element: el }); return true; } return false; }
    function attack() {
      if (v === 0) { snd(api, 0x80); return tower(e.x - 1, e.y); }
      if (v === 1) { snd(api, 0xE8); return icecube(e.x - 1, e.y); }
      if (v === 2) { e.busy = true; let t = 0; return fn(api, e, { step() { if (t === 1 || t === 31 || t === 61) bolt(p.x, p.y); if (++t > 61) { e.busy = false; return false; } return true; } }); }
      if (v === 3) return vines();
      return laser();
    }
    function tower(x, y) { // t3 0x7B: rise 3, stand (collision on), the next one after 20, sink after 90
      if (x < 0 || x > 5 || !standable(s, x, y)) return; const ny = y + Math.sign(p.y - y); let t = 0; const m = {};
      fn(api, e, { step(h) {
        t++; const up = t > 3 && t <= 93;
        h.draw = { key: 'bn3:10:22', seq: t <= 3 ? 's0' : up ? 's1' : 's2', t: t <= 3 ? t : up ? t - 3 : t - 93, x, y, z: 0 };
        if (t === 23) { snd(api, 0x80); tower(x - 1, ny); }
        if (up) { if (!hit(x, y, h, m) && m.hit && p.invuln <= 0) m.hit = false; }
        return t < 96; } });
    }
    function icecube(x, y) { // t3 0x12 record 4: HP 200 (byte 2 × 2), slide damage 200 (byte 1), 6000 frames; pushed, it slides like the
      // other field cubes (0x80AFCA0) and its body hits each enemy it crosses
      if (x < 0 || !standable(s, x, y) || api.at(x, y) || (p.x === x && p.y === y)) return;
      api.addEnemy({ kind: 'coil', family: 'Cube', name: 'IceCube', owner: 'player', encounterObj: false, sprite: 'bn3:10:8', anim: 's4', palette: 0, flip: false, state: 'idle', stateT: 0, animT: 0, x, y, drawX: x, drawY: y, hp: 200, maxHp: 200, noHp: true, life: 6000, damage: 200, element: 'aqua', z: 0 });
    }
    function bolt(x, y) { // t3 0x53 record 2: 15 frames unseen, 8 shown, 8 hitting
      let t = 0; const m = {};
      fn(api, e, { step(h) { t++; if (t <= 15) return true; if (t === 16) snd(api, 0xBB);
        h.draw = { key: 'bn3:14:e', seq: 's0', t: t - 16, x, y, z: 0 };
        if (t > 23) hit(x, y, h, m); return t < 31; } });
    }
    function vines() { // t3 0x61 / 0x62: a vine every 43 frames, a panel nearer MegaMan each time
      e.busy = true; let x = e.x - 1, y = e.y, t = 0, cur = null;
      fn(api, e, { step() {
        if (!(e.hp > 0)) { e.busy = false; return false; }
        if (t % 43 === 0) { if (t > 0 && (!cur || cur.done)) { e.busy = false; return false; } cur = vine(x, y); if (!cur) { e.busy = false; return false; } }
        if (t % 43 === 42) { const [sx, sy] = bn3Step4(p.x - x, p.y - y); x += sx; y += sy; } // 0x80E23DE
        t++; return true; } });
    }
    function vine(x, y) {
      if (x < 0 || x > 5 || y < 0 || y > 2 || !standable(s, x, y) || api.at(x, y)) return null;
      const v1 = { done: false }, m = {}; let t = 0;
      fn(api, e, { step(h) {
        t++; const seq = t <= 34 ? 's0' : t <= 44 ? 's1' : 's2', st = t <= 34 ? t : t <= 44 ? t - 34 : t - 44;
        h.draw = { key: 'bn3:10:2e', seq, t: st, x, y, z: 0 };
        if (t > 26 && t <= 44 && hit(x, y, h, m)) { v1.done = true; s.effects.push({ kind: 'blast', x, y, t: 0 }); return false; }
        if (t >= 66) { v1.done = true; return false; } return true; } });
      return v1;
    }
    function laser() { // t3 0x7C
      e.busy = true; snd(api, 0x97); const y = e.y, x0 = e.x, reach = [6, 9, 12, 14, 17]; let t = 0; const hitAt = new Set();
      fn(api, e, { step(h) {
        t++; h.draw = { key: 'bn3:10:47', seq: t <= 18 ? 's0' : t <= 50 ? 's1' : 's2', t: t <= 18 ? t : t <= 50 ? t - 18 : t - 50, x: x0, y, z: 0, dx: -96, flip: true };
        if (t <= 40) for (let k = 0; k < 5; k++) { const x = x0 - 1 - k; if (t >= reach[k] && x >= 0 && !hitAt.has(x) && p.x === x && p.y === y && p.invuln <= 0) { hitAt.add(x); api.hitPlayerAt(x, y, D, { element: el }); } }
        if (t >= 59) { e.busy = false; return false; } return true; } });
    }
  },

  // ---- BN2 families (BN2 t1 objects; BN2 snd table) ----
  // Spooky (BN2 t1 0x10, 0x808EE14; sprite 4/6). Per-version table 0x808EDFC (8 bytes): wait 5 / 2 / 1, time unseen 120 /
  // 60 / 30, damage 30 / 80 / 140. It drifts about its area; when its 300-frame timer runs out (0x808EF08) it fades
  // (animation 1), stays unseen and untouchable for the table's time, appears on the panel in front of MegaMan (0x808F3A4;
  // animation 2), licks (animation 3, sound 0x89; on its flagged frame a hit on the panel ahead, 0x80A663E) and fades back to
  // its own panel (animation 4).
  // Heal (0x808F3E4 → state 0x2C, 0x808F2B4; record bytes 3–5): while it has heals left (1 / 2 / 1) and the enemy-side
  // object with the most HP missing (0x80013D4, itself included) lacks 40 / 60 / 100 or more, it stops for 30 frames,
  // flashing, and heals that one by 50 / 80 / 150 (0x80837CA: the heal and its effect 0x1D). It is a Recov chip: record
  // byte 6 (0x7C / 0x7D / 0x7F = Recov50 / Recov80 / Recov150 in BN2's chip names) goes to 0x800E134, the chip-name
  // record at 0x200EF90, shown 90 frames.
  Spooky(e, api) {
    const s = api.s, p = s.player, v = Math.min(e.variant, 2), T = [[120, 30], [60, 80], [30, 140]][v], H = [[1, 40, 50], [2, 60, 80], [1, 100, 150]][v];
    if (!e.init) { e.init = true; e.timer = 300; e.heals = H[0]; }
    const hurt = () => { let best = null, m = 0; for (const o of s.enemies) if (o.hp > 0 && o.kind !== 'coil' && o.maxHp - o.hp >= m) { best = o; m = o.maxHp - o.hp; } return best && m >= H[1] ? best : null; };
    e.timer--;
    switch (e.state) {
      case 'heal':
        e.flash = e.stateT & 2 ? 1 : 0;
        if (e.stateT < 30) return; e.flash = 0; e.heals--;
        { const o = hurt() || (s.enemies.filter(o => o.hp > 0 && o.kind !== 'coil').sort((a, b) => (b.maxHp - b.hp) - (a.maxHp - a.hp))[0]);
          if (o) { o.hp = Math.min(o.maxHp, o.hp + H[2]); let t = 0; fn(api, e, { step(h) { h.draw = { key: 'bn2:c:5', seq: 's0', t, x: o.drawX ?? o.x, y: o.drawY ?? o.y, z: 0 }; return ++t < 16; } }); } // effect 0x1D: sprite 0x0C/0x05, animation 0 (16 frames)
          s.enemyName = { name: ['Recov50', 'Recov80', 'Recov150'][v], at: s.tick, len: 90 }; }
        return go(e, 'idle', 'idle');
      case 'idle':
        if (e.heals > 0 && hurt()) return go(e, 'heal', 'idle');
        if (e.timer <= 0) { e.timer = 300; e.home = [e.x, e.y]; return go(e, 'fade', 'fade'); }
        if (e.stateT < 40) return;
        { const opts = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y)) opts.push([x, y]);
          e.stateT = 0; if (opts.length) { [e.x, e.y] = opts[Math.floor(api.rng() * opts.length)]; e.drawX = e.x; e.drawY = e.y; } return; }
      case 'fade': if (e.stateT < 20) return; e.hidden = true; e.intangible = true; return go(e, 'unseen', null);
      case 'unseen': {
        if (e.stateT < T[0]) return;
        const x = p.x + 1, y = p.y; e.hidden = false; e.intangible = false;
        if (x <= 5 && standable(s, x, y) && !api.at(x, y)) { e.x = x; e.y = y; e.drawX = x; e.drawY = y; }
        return go(e, 'appear', 'appear');
      }
      case 'appear': if (e.stateT >= 19) { snd2(api, 0x89); go(e, 'lick', 'lick'); } return;
      case 'lick': if (e.stateT === 11 && e.x - 1 >= 0) api.hitPlayerAt(e.x - 1, e.y, T[1], { element: 'none' }); if (e.stateT >= 16) go(e, 'leave', 'leave'); return;
      case 'leave': if (e.stateT < 7) return; [e.x, e.y] = e.home; e.drawX = e.x; e.drawY = e.y; return go(e, 'idle', 'idle');
    }
  },
  // Handy (BN2 t1 0x14, 0x8090524; sprite 4/7). Per-version table 0x8090518 (4 bytes): wait 240 / 180 / 120, its bomb's
  // HP 10 / 20 / 30, damage 50 / 80 / 200 (u16).
  // State 8 (0x80905FC): animation 0; half the time (0x8001480) 60 frames first. State 9 (0x809064E): it picks at random a
  // front-edge panel of its area — the first enemy panel of a row whose panel ahead is MegaMan's and empty (0x8090792) —
  // or goes back to 8 if none; warps out (animation 5, 26 frames) and in there (animation 4, 28); animation 2, and on its
  // flagged frame (13) a TimeBomb (t3 0x29 0x80AA770 variant 1, sprite 0x10/5) on the panel ahead; animation 3 and the
  // table's wait, then 8 again.
  // The bomb: animation 0 (28 frames), then 1, 2, 3 for 60 frames each with sound 0x8A, 4 for 30 with 0x8B; then it blows
  // (sound 0xED): hit area 0x81 (0x80AA9C0) = every panel of the side it stands on, so MegaMan anywhere on his side. Broken
  // first (its HP), it goes with sound 0x76 and no blast.
  Handy(e, api) {
    const s = api.s, p = s.player, v = Math.min(e.variant, 2), T = [[240, 10, 50], [180, 20, 80], [120, 30, 200]][v];
    switch (e.state) {
      case 'idle': if (e.stateT === 0) e.pause = api.rng() < 0.5 ? 60 : 0; if (e.stateT < e.pause) return; return pick();
      case 'out': if (e.stateT < 26) return; e.drawX = e.x; e.drawY = e.y; return go(e, 'in', 'in');
      case 'in': if (e.stateT >= 28) go(e, 'plant', 'plant'); return;
      case 'plant': if (e.stateT === 13) bomb(e.x - 1, e.y); if (e.stateT >= 30) go(e, 'after', 'after'); return;
      case 'after': if (e.stateT >= T[0]) go(e, 'idle', 'idle'); return;
    }
    function pick() {
      const opts = [];
      for (let y = 0; y < 3; y++) { let x = -1; for (let c = 0; c <= 5; c++) if (api.side(c, y) === 'e') { x = c; break; }
        if (x < 1 || api.side(x - 1, y) !== 'p' || !standable(s, x - 1, y) || api.at(x - 1, y) || (p.x === x - 1 && p.y === y)) continue;
        if ((x !== e.x || y !== e.y) && (api.at(x, y) || !standable(s, x, y))) continue; opts.push([x, y]); }
      if (!opts.length) { e.stateT = 0; return; }
      e.dest = opts[Math.floor(api.rng() * opts.length)]; e.drawX = e.x; e.drawY = e.y; [e.x, e.y] = e.dest; go(e, 'out', 'out'); // the panel is reserved from the start (0x8083DD6); it's drawn where it was until it warps
    }
    function bomb(x, y) {
      if (x < 0 || api.at(x, y) || (p.x === x && p.y === y)) return;
      const b = api.addEnemy({ kind: 'coil', family: 'NaviObject', name: 'TimeBomb', owner: e.id, sprite: 'bn2:10:5', anim: 's0', palette: 0, x, y, drawX: x, drawY: y, hp: T[1], maxHp: T[1], noHp: true, state: 'idle', stateT: 0, animT: 0, flash: 0, flip: false, z: 0, element: 'none' });
      const marks = [28, 88, 148, 208, 238]; let t = 0;
      fn(api, e, { step() {
        if (b.hp <= 0) { snd2(api, 0x76); s.effects.push({ kind: 'blast', x: b.x, y: b.y, t: 0 }); return false; }
        t++; const k = marks.findIndex(m => t === m);
        if (k >= 0 && k < 4) { b.anim = 's' + (k + 1); b.animT = 0; snd2(api, k < 3 ? 0x8A : 0x8B); }
        if (t < marks[4]) return true;
        b.hp = 0; snd2(api, 0xED); for (let c = 0; c <= 5; c++) for (let r = 0; r < 3; r++) if (api.side(c, r) === api.side(b.x, b.y)) s.effects.push({ kind: 'blast', x: c, y: r, t: 0 });
        if (api.side(p.x, p.y) === api.side(b.x, b.y)) api.hitPlayerAt(p.x, p.y, T[2], { element: 'none' });
        return false; } });
    }
  },
  // Snapper (BN2 t1 0x41, 0x809E3B0; sprite 4/0x25). Per-version table 0x809E3A4 (4 bytes): wait 30 / 24 / 20, wait before
  // biting (the same), damage 40 / 60 / 80.
  // State 8 (0x809E488): animation 0 and the wait; a count from 21 drops at each wait's end and on every frame MegaMan is
  // in an attack action (0x80012C6 reads the player side's flag 1, which 27 of MegaMan's action routines 0x80865D4–
  // 0x80889A4 set as they start: the buster and chips). At 0 (back to 21) it attacks, else it moves (state 9, 0x809E4FC:
  // to a random free panel of its area: warp-out sparkle 0x16, 3 frames, there, warp-in sparkle 0x17, 3 frames).
  // State 10 (0x809E656): it picks the panel one column behind MegaMan, one row above or below (0x809E822, which first at
  // random), free; none, back to 8. It warps there, waits, bites (animation 1; on its flagged frame two thorns, t3 0x70
  // 0x80B47C8, sprite 0x10/0x43, sound 0xF1, on the panels diagonally ahead — one of them MegaMan's — each hitting for 20
  // frames), after 30 frames warps back.
  // Each thorn's collision is set by 0x8082B1C, which stores its r3 in collision +0xA — the hit modifier (BN6's twin,
  // object_setupCollisionData, stores r3 in HitModifierBase; both set the region byte +1 to 1). It is 1 (flinch, no
  // flashing) for 10 frames, then 3 (flinch + flashing), re-armed (0x80840B4) — so a MegaMan bitten in the first half can
  // be bitten again in the second.
  Snapper(e, api) {
    const s = api.s, p = s.player, v = Math.min(e.variant, 2), T = [[30, 40], [24, 60], [20, 80]][v];
    if (!e.init) { e.init = true; e.count = 21; }
    if (e.state === 'idle' && (p.state === 'chip' || p.state === 'buster')) e.count--;
    switch (e.state) {
      case 'idle':
        if (e.count > 0 && e.stateT < T[0]) return;
        if (e.stateT >= T[0]) e.count--;
        if (e.count <= 0) { e.count = 21; return attack(); }
        return move();
      case 'out': if (e.stateT < 3) return; e.drawX = e.x; e.drawY = e.y; e.hidden = false; fx(0x17); return go(e, 'in', null);
      case 'in': if (e.stateT < 3) return; return go(e, e.next, e.next === 'idle' ? 'idle' : null);
      case 'ready': if (e.stateT >= T[0]) go(e, 'bite', 'bite'); return;
      case 'bite':
        if (e.stateT === 19) { snd2(api, 0xF1); thorn(e.x - 1, e.y - 1); thorn(e.x - 1, e.y + 1); }
        if (e.stateT === 19 + 30) { setAnim(e, 'idle'); warp(e.home, 'idle'); }
    }
    function fx(n) { // effect type 0 (0x80BA304) record 0x16 / 0x17 (0x80BA1CC): sprite 0x14/0x0E, animation 2 / 3, 4 frames, 16 px up
      const x = e.drawX ?? e.x, y = e.drawY ?? e.y; let t = 0;
      fn(api, e, { step(h) { h.draw = { key: 'bn2:14:e', seq: 's' + (n - 0x14), t, x, y, z: 16 }; return ++t < 4; } });
    }
    function warp(dest, next) { e.next = next; fx(0x16); e.hidden = true; e.drawX = e.x; e.drawY = e.y; [e.x, e.y] = dest; go(e, 'out', null); } // dest reserved (0x8083DD6)
    function move() {
      const opts = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y)) opts.push([x, y]);
      if (!opts.length) { e.stateT = 0; return; } warp(opts[Math.floor(api.rng() * opts.length)], 'idle');
    }
    function attack() {
      const ys = api.rng() < 0.5 ? [-1, 1] : [1, -1], x = p.x + 1;
      for (const d of ys) { const y = p.y + d; if (x <= 5 && y >= 0 && y <= 2 && standable(s, x, y) && !api.at(x, y)) { e.home = [e.x, e.y]; return warp([x, y], 'ready'); } }
      e.stateT = 0;
    }
    function thorn(x, y) {
      if (x < 0 || y < 0 || y > 2) return; snd2(api, 0xF1); let t = 0; const hit = [false, false];
      fn(api, e, { step(h) { t++; h.draw = { key: 'bn2:10:43', seq: 's0', t, x, y, z: 0 };
        // two arms of its collision: hit modifier 1 (flinch, no flashing) for 10 frames, then re-armed (0x80840B4) with 3
        const k = t <= 10 ? 0 : 1;
        if (!hit[k] && p.x === x && p.y === y && p.invuln <= 0) { hit[k] = true; api.hitPlayerAt(x, y, T[1], { element: 'none', hitFlags: k ? 3 : 1 }); }
        return t < 20; } });
    }
  },

  // Ratty (BN3 t1 0x11, 0x80BB1B8; sprite 4/5). Per-version table 0x80AE860 (8 bytes): wait between hops healthy / hurt,
  // wait after a throw healthy / hurt, its rat's HP, damage, hop speed, hops:
  //   12 / 1, 60 / 30, 4, 20, 3, 6 · 12 / 1, 40 / 20, 10, 50, 4, 5 · 12 / 1, 40 / 20, 40, 80, 5, 4 · 12 / 1, 40 / 20, 80, 150, 5, 3.
  // At half HP or less it switches to its hurt animations (seq 1 / 3) and waits (0x80BB1B8's update).
  // State 8: the wait. State 9 (0x80BB302): a hop to a random free panel next to it in its area (0x800B85A), 40 / speed
  // frames across a column or 24 / speed down a row; after its hops (or 180 frames unable to hop) state 10 (0x80BB496):
  // animation 2, on its throw frame a rat (t3 0x23, 0x80DA008; the Ratton: HP from the table, record 0x80D9D1C by version
  // — 16 / 12 / 10 / 10 frames a column, 9 / 7 / 6 / 6 a row) on the panel ahead, sound 0xAF. The rat runs down the row
  // and turns once toward MegaMan when he's in the column it reaches (0x80D9F88), hitting him for the damage.
  Ratty(e, api) {
    const s = api.s, p = s.player, v = Math.min(e.variant, 3);
    const T = [[12, 1, 60, 30, 4, 20, 3, 6], [12, 1, 40, 20, 10, 50, 4, 5], [12, 1, 40, 20, 40, 80, 5, 4], [12, 1, 40, 20, 80, 150, 5, 3]][v];
    const hurt = e.hp <= e.maxHp / 2, idleA = hurt ? 'hurt' : 'idle';
    if (!e.init) { e.init = true; e.hops = T[7]; e.stuck = 180; e.think = T[0]; }
    switch (e.state) {
      case 'idle': if (e.anim !== idleA) setAnim(e, idleA); if (e.stateT < e.think) return; return go(e, 'hop', null);
      case 'hop': {
        if (!e.dest) {
          if (e.hops > 0) {
            const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [e.x + a, e.y + b]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y));
            if (opts.length) { e.dest = opts[Math.floor(api.rng() * opts.length)]; e.hops--; e.from = [e.x, e.y]; e.len = e.dest[0] !== e.x ? Math.round(40 / T[6]) : Math.round(24 / T[6]); e.stateT = 0; e.stuck = 180; return; }
          }
          if (e.hops <= 0 || --e.stuck < 0) { e.hops = T[7]; e.stuck = 180; return go(e, 'throw', hurt ? 'hurtThrow' : 'throw'); }
          return;
        }
        const f = Math.min(1, e.stateT / e.len);
        e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * f; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * f;
        if (f >= 0.5) { e.x = e.dest[0]; e.y = e.dest[1]; }
        if (f >= 1) { e.drawX = e.x; e.drawY = e.y; e.dest = null; e.think = hurt ? T[1] : T[0]; go(e, 'idle', null); }
        return;
      }
      case 'throw':
        if (e.stateT === 6) { snd(api, 0xAF); rat(); } // animation 2 has no flagged frame: the rat goes at its last frame (& 0x81)
        if (e.stateT >= 7) { e.think = hurt ? T[3] : T[2]; go(e, 'idle', null); }
    }
    function rat() { // the Ratton (t3 0x23 0x80D9D3C; sprite 0x10/0x0B, the Ω's 0x0C/0x1F; palette from the record)
      const R = [[0, 16, 9], [1, 12, 7], [2, 10, 6], [1, 10, 6]][v], x0 = e.x - 1, y0 = e.y;
      if (x0 < 0 || !standable(s, x0, y0)) return;
      const r = api.addEnemy({ kind: 'coil', family: 'NaviObject', name: 'Ratton', owner: e.id, sprite: v === 3 ? 'bn3:c:1f' : 'bn3:10:b', anim: 's0', palette: R[0], x: x0, y: y0, drawX: x0, drawY: y0, hp: T[4], maxHp: T[4], state: 'idle', stateT: 0, animT: 0, flash: 0, flip: false, z: 0 });
      let k = 0, dy = 0, turned = false;
      fn(api, e, { step() {
        if (r.hp <= 0) return false;
        if (p.x === r.x && p.y === r.y && p.invuln <= 0) { api.hitPlayerAt(r.x, r.y, T[5], { element: 'none' }); snd(api, 0x76); s.effects.push({ kind: 'blast', x: r.x, y: r.y, t: 0 }); r.hp = 0; return false; }
        const per = dy ? R[2] : R[1];
        if (++k < per) { if (dy) r.drawY = r.y + dy * k / per; else r.drawX = r.x - k / per; return true; }
        k = 0;
        if (!dy) { r.x -= 1; if (r.x < 0) { r.hp = 0; return false; } if (!turned && p.x === r.x && p.y !== r.y) { dy = Math.sign(p.y - r.y); turned = true; } }
        else { r.y += dy; if (r.y < 0 || r.y > 2) { r.hp = 0; return false; } }
        r.drawX = r.x; r.drawY = r.y; return true;
      } });
    }
  },
};
