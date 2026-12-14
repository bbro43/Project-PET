// BN1–3 virus families the app adds for the thin net maps (owner, 14 Dec 2026). Stats and names: data/bn123-viruses.mjs
// (ROM tables). AI decoded from each family's own code (BN3 Blue t1 objects; no public disassembly). Per-version numbers
// are copied from each family's table, with its address.
//
// The BN3 virus framework is the Navis' (0x80AD808): the object's state byte [r5+9] indexes a list whose entries 0–7 are
// shared (flinch, paralysis …) and 8 on are the family's own; [r5+0xA] steps through a state's phases. The version is
// [r5+4]; the sprite palette is the version (0x8002BDC).
import BN123V from '../../data/bn123-viruses.mjs';
import { standable } from './panels.mjs';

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
  // State 9 (0x80BADB6): 0x20 frames; it raises its sight (t4 0x1C, 0x80D8ECE, on the panel ahead) and goes on when the
  // sight's signal comes, else back to waiting. State 10 (0x80BAE1A): animation 1; on its fire frame a cannon (t3 1
  // 0x80D5F18, the BN3 Cannon: it strikes the first thing down the row) with the table's damage, sound 0x74; back to 8 when
  // the animation ends. The sight's signal ([r5+5]) isn't traced: the app fires once the 0x20 frames pass with MegaMan
  // still in the row.
  Canodumb(e, api) {
    const s = api.s, p = s.player, D = [10, 50, 100][Math.min(e.variant, 2)];
    switch (e.state) {
      case 'idle': if (e.stateT < 40 || p.y !== e.y) return; return go(e, 'aim', null);
      case 'aim': if (e.stateT < 0x20) return; if (p.y !== e.y) return go(e, 'idle', 'idle'); return go(e, 'fire', 'fire');
      case 'fire':
        if (e.stateT === 1) { // the animation's flagged frame (frame 2, sprite_getFrameParameters & 0x81)
          snd(api, 0x74); e.counterT = 0;
          for (let x = e.x - 1; x >= 0; x--) { if (p.x === x && p.y === e.y) { api.hitPlayerAt(x, e.y, D, { element: 'none' }); s.effects.push({ kind: 'blast', x, y: e.y, t: 0 }); break; } }
        }
        if (e.stateT >= 16) go(e, 'idle', 'idle'); // the end of animation 1 (16 frames)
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
  // damage 50 / 100 / 150 / 200, heal 75 / 100 / 150 / 150 (×2), its flame's record (life 180 / 180 / 150 / 150 frames,
  // 30 / 30 / 25 / 25 frames a panel — read as the tower's pace; candidate).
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
    function tower() {
      let x = e.x - 1; const y = e.y; if (x < 0) return; let t = 0, hitOnce = false; e.burning = true;
      fn(api, e, { step(h) {
        if (e.hp <= 0 || e.mode !== 'fire') { e.burning = null; return false; }
        if (t > 0 && t % T[4] === 0) { x--; hitOnce = false; }
        if (x < 0 || t++ >= T[3]) { e.burning = null; e.think = T[0]; e.stateT = 0; return false; }
        h.draw = { key: 'bn3:c:10', seq: 's0', x, y, z: 0 };
        if (!hitOnce && p.x === x && p.y === y && p.invuln <= 0) { hitOnce = true; api.hitPlayerAt(x, y, T[1], { element: 'fire' }); }
        return true; } });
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
  // (3 bytes): wait 180 / 140 / 100 / 60, damage 30 / 60 / 90 / 150, wait after a hop 120 / 100 / 80 / 60.
  // After its wait it hops a row toward MegaMan's (animation 1, sound 0xAB; a free panel of its area, 0x800B85A); in his row
  // it leaps at him (animation 3, sound 0xAB; an arc falling 0x8000 a frame, 0x80BDE58), and where it lands a splash (t3 7
  // 0x80D693C) hits that panel for the damage; then it bounces back the same way to its panel. Read at the level of its
  // moves; the exact arc frames are the app's (24 each way).
  Slimer(e, api) {
    const s = api.s, p = s.player, v = Math.min(e.variant, 3), T = [[180, 30, 120], [140, 60, 100], [100, 90, 80], [60, 150, 60]][v];
    if (!e.init) { e.init = true; e.think = T[0]; }
    switch (e.state) {
      case 'idle':
        if (e.stateT < e.think) return;
        if (p.y === e.y) { e.home = [e.x, e.y]; e.target = [p.x, p.y]; snd(api, 0xAB); return go(e, 'leap', 'leap'); }
        { const ny = e.y + Math.sign(p.y - e.y); if (api.side(e.x, ny) === 'e' && standable(s, e.x, ny) && !api.at(e.x, ny)) { e.from = e.y; e.ny = ny; snd(api, 0xAB); return go(e, 'hop', 'hop'); } }
        e.think = T[2]; e.stateT = 0; return;
      case 'hop': { const f = Math.min(1, e.stateT / 12); e.drawY = e.from + (e.ny - e.from) * f; if (f >= 0.5) e.y = e.ny; if (f >= 1) { e.drawY = e.y; e.think = T[2]; go(e, 'idle', 'idle'); } return; }
      case 'leap': case 'back': {
        const out = e.state === 'leap', [ax, ay] = out ? e.home : e.target, [bx, by] = out ? e.target : e.home, f = Math.min(1, e.stateT / 24);
        e.drawX = ax + (bx - ax) * f; e.drawY = ay + (by - ay) * f; e.z = 40 * 4 * f * (1 - f);
        if (f < 1) return;
        e.z = 0;
        if (out) { s.effects.push({ kind: 'splash', x: bx, y: by, t: 0 }); api.hitPlayerAt(bx, by, T[1], { element: 'aqua' }); return go(e, 'back', 'leap'); }
        e.drawX = e.x; e.drawY = e.y; e.think = T[0]; return go(e, 'idle', 'idle');
      }
    }
  },

  // Scuttle family (BN3 t1 0x48, 0x80CB33C; sprite 4/0x12): Scutz (fire), Scuttle (aqua), Scuttler (elec), Scuttzer (wood),
  // Scuttlest, ScuttleΩ. Per-version table 0x80AECD0 (12 bytes): wait 40, damage 200, wait after an attack 60 / 90 / 120 /
  // 60 / 60 / 60, move speed 0.8 / 1.2 / 0.6 / 1 / 1.2 / 1.2 px a frame. It walks between free panels of its area (state 9);
  // then attacks (state 10, 0x80CB5D8: animation 2, counter window 20) with its version's own attack on the flagged frame
  // (0x80CB60C: t3 0x80E6ADE / 0x80D7D92 / 0x80E7032 / 0x80E23FE / 0x80E6D00). Those attack objects aren't traced yet:
  // the app gives each a wave down the row in its element with the table's damage (candidate).
  Scuttle(e, api) {
    const s = api.s, p = s.player, v = Math.min(e.variant, 5), after = [60, 90, 120, 60, 60, 60][v], speed = [0.8, 1.2, 0.6, 1, 1.2, 1.2][v];
    if (!e.init) { e.init = true; e.steps = 2 + Math.floor(api.rng() * 3); }
    switch (e.state) {
      case 'idle': if (e.stateT < 40) return; if (e.steps-- <= 0) { e.steps = 2 + Math.floor(api.rng() * 3); return go(e, 'attack', 'attack'); }
        { const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [e.x + a, e.y + b]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y));
          if (!opts.length) { e.stateT = 0; return; } e.dest = opts[Math.floor(api.rng() * opts.length)]; e.from = [e.x, e.y]; e.len = Math.round((e.dest[0] !== e.x ? 40 : 24) / speed); return go(e, 'walk', 'walk'); }
      case 'walk': { const f = Math.min(1, e.stateT / e.len); e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * f; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * f; if (f >= 0.5) { e.x = e.dest[0]; e.y = e.dest[1]; } if (f >= 1) { e.drawX = e.x; e.drawY = e.y; go(e, 'idle', 'idle'); } return; }
      case 'attack':
        if (e.stateT === 1) e.counterT = 20;
        if (e.stateT === 25) { if (e.x - 1 >= 0) api.spawnWave(e, e.x - 1, e.y, 8, 200, { element: e.element }); } // the flagged frame (25)
        if (e.stateT >= 31 + after) go(e, 'idle', 'idle');
    }
  },

  // ---- BN2 families (BN2 t1 objects; BN2 snd table) ----
  // Spooky (BN2 t1 0x10, 0x808EE14; sprite 4/6). Per-version table 0x808EDFC (8 bytes): wait 5 / 2 / 1, time unseen 120 /
  // 60 / 30, damage 30 / 80 / 140. It drifts about its area; when its 300-frame timer runs out (0x808EF08) it fades
  // (animation 1), stays unseen and untouchable for the table's time, appears on the panel in front of MegaMan (0x808F3A4;
  // animation 2), licks (animation 3, sound 0x89; on its flagged frame a hit on the panel ahead, 0x80A663E) and fades back to
  // its own panel (animation 4). Its heal of hurt allies (state 0x2C) is left out.
  Spooky(e, api) {
    const s = api.s, p = s.player, v = Math.min(e.variant, 2), T = [[120, 30], [60, 80], [30, 140]][v];
    if (!e.init) { e.init = true; e.timer = 300; }
    e.timer--;
    switch (e.state) {
      case 'idle':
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
  // fuse 10 / 20 / 30, damage 50 / 80 / 200 (u16). It moves about its area; after its wait, animation 2 and on its flagged
  // frame (13) a bomb (t3 0x29 0x80AAA0C, sprite 0x10/5) on the panel ahead; animation 3 after. The bomb object isn't traced yet: the app
  // slides it down the row to MegaMan's column and blows it after 60 frames plus the fuse, hitting that panel (candidate).
  Handy(e, api) {
    const s = api.s, p = s.player, v = Math.min(e.variant, 2), T = [[240, 10, 50], [180, 20, 80], [120, 30, 200]][v];
    switch (e.state) {
      case 'idle': if (e.stateT < T[0]) return; return go(e, 'plant', 'plant');
      case 'plant': if (e.stateT === 13) bomb(); if (e.stateT >= 30) go(e, 'after', 'after'); return;
      case 'after': if (e.stateT >= 11) go(e, 'idle', 'idle'); return;
    }
    function bomb() { let x = e.x - 1; const y = e.y, tx = Math.max(0, Math.min(x, p.x)); let t = 0; if (x < 0) return;
      fn(api, e, { step(h) { t++; if (x > tx && t % 6 === 0) x--; h.draw = { key: 'bn2:10:5', seq: 's0', x, y, z: 0 };
        if (t < 60 + T[1]) return true; s.effects.push({ kind: 'blast', x, y, t: 0 }); api.hitPlayerAt(x, y, T[2], { element: 'none' }); return false; } }); }
  },
  // Snapper (BN2 t1 0x41, 0x809E3B0; sprite 4/0x25; wood). Per-version table 0x809E3A4 (4 bytes): waits 30 / 30, 24 / 24,
  // damage 40 / 60 (version 2 from the next row). It moves to a free panel of its area in MegaMan's row when it can, then
  // bites (animation 1, sound 0xF1; on its flagged frame two shots, 0x80B48F2 → t3 0x70, sprite 0x10/0x43). The shots aren't traced yet: the app sends a
  // seed down the row (6 frames a panel) for the damage (candidate).
  Snapper(e, api) {
    const s = api.s, p = s.player, v = Math.min(e.variant, 2), T = [[30, 40], [24, 60], [20, 80]][v];
    switch (e.state) {
      case 'idle':
        if (e.stateT < T[0] * 2) return;
        if (e.y !== p.y) { for (let x = 3; x <= 5; x++) if (api.side(x, p.y) === 'e' && standable(s, x, p.y) && !api.at(x, p.y)) { e.x = x; e.y = p.y; e.drawX = x; e.drawY = p.y; break; } }
        return go(e, 'bite', 'bite');
      case 'bite':
        if (e.stateT === 19) { snd2(api, 0xF1); let x = e.x - 1, t = 0; const y = e.y; fn(api, e, { step(h) { if (++t % 6 === 0) x--; if (x < 0) return false; h.draw = { key: 'bn2:10:43', seq: 's0', x, y, z: 16 }; if (p.x === x && p.y === y && p.invuln <= 0) { api.hitPlayerAt(x, y, T[1], { element: 'wood' }); return false; } return true; } }); }
        if (e.stateT >= 27) go(e, 'idle', 'idle');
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
