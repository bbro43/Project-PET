// BN3 / BN2 / BN1 chips the app adds (data/bn3-chips.mjs, bn2, bn1; owner 13 Dec 2026: only chips no newer game gives the
// app). Each attack is read from its own game's code (BN3 Blue: family list 0x80B0E94 by ChipData +7; BN2 / BN1 where BN3 has no
// such chip). The engine sets the chip state (lock, body animation) from BN123_CHIP_BEHAVIOUR in data/rules.mjs and calls
// oldAttack for the effect. H: the engine's helpers (at, hitEnemy, foesOf, setPanel, breakPanel, crackPanel, panelType,
// standable, rowTarget, REGIONS, rng, sideAt).

import { BURST, spark2 } from './look12.mjs';
export function oldAttack(s, chip, def, damage, element, H) {
  const p = s.player, x0 = p.x, y0 = p.y;
  const fn = (step) => s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step }); // inside a step, start more with its second argument (add)
  // Inside BN1's time stop a chip's damage lands as the freeze ends (engine: sp.pend), like its Navi chips'.
  const land = (e, d) => { const sp = s.timestop?.special; if (!sp || H.game !== 'bn1') return H.hitEnemy(s, e, d, { element, chip: true }); const q = (sp.pend ??= new Map()).get(e); if (q) q.damage += d; else sp.pend.set(e, { damage: d, element }); };
  const fx = (key, seq, x, y, life, o) => s.effects.push({ kind: 'bfx', key, seq, x, y, z: 0, t: 0, life, flip: true, ...o }); // one of the game's own effects
  switch (def.attack) {
    case 'gun': { // BN3 family 6: t3 2 (0x80D5F40) from the panel ahead moves a panel a frame (0x80D5FF0) and bursts on the
      // first enemy or object it meets over its region (0x80D60B0); the shot leaves the field otherwise.
      let x = x0; const B = BURST[chip.name]; // BN1 / BN2: the shot leaves later and bursts in its own way (logged from the games)
      fn(h => {
        if (B && h.t < B[2]) return true;
        x += 1; if (x > 5) return false;
        const e = H.at(s, x, y0);
        if (!e || e.owner === 'player') return true;
        for (const [dx, dy] of H.REGIONS[def.region]) {
          const tx = e.x + dx, ty = e.y + dy; if (tx < 0 || tx > 5 || ty < 0 || ty > 2) continue;
          if (B) fx(B[0], 's0', tx, ty, B[1]); else s.effects.push({ kind: 'blast', x: tx, y: ty, t: 0 });
          const o = H.at(s, tx, ty); if (o && o.owner !== 'player') H.hitEnemy(s, o, damage, { element, chip: true });
        }
        return false;
      });
      return;
    }
    case 'kunai': { // BN2 family 7 (0x8086B1F): animation 0x36; on its release frame two kunai (t3 0x70, 0x80B47C8; sprite
      // 0x10/0x43, sound 0xF1) on the panels (sub + 1) ahead, a row up and a row down; each hits its panel for 2 × 10 frames
      // (0x80B48B8), then it's gone. MegaMan waits 0x1E after.
      const x = x0 + def.range;
      fn(h => {
        if (h.t === def.release) { s.events.push({ type: 'sound', id: 0xF1, game: 'bn2' }); h.k = [y0 - 1, y0 + 1].filter(y => y >= 0 && y <= 2 && x <= 5 && H.standable(s, x, y)).map(y => ({ y, hit: new Set() }));
          for (const k of h.k) s.effects.push({ kind: 'bfx', key: 'bn2:10:43', seq: 's0', x, y: k.y, z: 0, t: 0, life: 20 }); }
        if (h.k && h.t < def.release + 20) for (const k of h.k) { const e = H.at(s, x, k.y); if (e && e.owner !== 'player' && !k.hit.has(e.id)) { k.hit.add(e.id); H.hitEnemy(s, e, damage, { element, chip: true }); } }
        return h.t < def.release + 20;
      });
      return;
    }
    case 'ratton': { // BN3 family 0x1D (0x80B2CD4): animation 0x23; on its release frame a rat (t3 0x23, 0x80D9D3C; sprite 0x10/0x0B,
      // record 0x80D9D1C[sub]: palette, frames a column, frames a row, speed) on the panel ahead, sound 0xB0. It runs down the row
      // a column per record[1] frames; at each column (0x80D9F88) if an enemy stands in another row of that column it turns
      // toward it and runs along the column (a row per record[2] frames) until it leaves the field. It hits the first thing it
      // touches (sound 0x76, explosion) and is gone.
      const R = def.rec; let x = x0 + 1, y = y0, dy = 0, k = 0, turned = false, f = null;
      fn(h => {
        if (h.t < def.release) return true;
        if (h.t === def.release) { s.events.push({ type: 'sound', id: 0xB0, game: 'bn3' }); if (x > 5 || !H.standable(s, x, y)) return false; f = { kind: 'bfx', key: 'bn3:10:b', seq: 's0', pal: R[0], x, y, z: 0, t: 0, life: 1e6 }; s.effects.push(f); }
        const e = H.at(s, x, y);
        if (e && e.owner !== 'player') { H.hitEnemy(s, e, damage, { element, chip: true }); s.events.push({ type: 'sound', id: 0x76, game: 'bn3' }); s.effects.push({ kind: 'blast', game: H.game, x, y, t: 0 }); f.life = 0; return false; }
        if (++k < (dy ? R[2] : R[1])) return true;
        k = 0;
        if (!dy) { x += 1; if (x > 5) { f.life = 0; return false; }
          if (!turned) { const foe = H.foesOf(s).find(o => o.x === x && o.y !== y); if (foe) { dy = Math.sign(foe.y - y); turned = true; } } }
        else { y += dy; if (y < 0 || y > 2) { f.life = 0; return false; } }
        f.x = x; f.y = y; return true;
      });
      return;
    }
    case 'hammer': { // see Hammer in data/rules.mjs
      const x = x0 + 1, y = y0, f = { kind: 'bfx', key: 'bn4gaia', seq: 'slam', x: x0, y, z: 0, t: 0, life: def.release + 20, flip: false }; // BigHamr's Gaia on MegaMan's panel, striking the one ahead
      s.effects.push(f);
      fn(h => {
        if (h.t < def.release) return true;
        const e = x <= 5 && H.at(s, x, y);
        s.events.push({ type: 'sound', id: e ? 0x7E : 0xCD, game: 'bn3' });
        if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true });
        return false;
      });
      return;
    }
    case 'totem': { // BN3 family 0x39 (0x80B43A0): on a free floor panel ahead (0x10 / 0x3E000000) a totem (t3 0x8C, 0x80E8C4C; sprite
      // 0x04/0x25, palette = sub, HP 50), sound 0x92, MegaMan waits 0x10. Its script (0x80E8D18): 0x1E frames; a fire breath
      // (t3 0xC, 0x80D70A4; sprite 0x0C/0x10) whose flames run 3 panels ahead, the next on each flame's animation end (6 frames),
      // each burning 0x1E frames from then; sound 0x82 every 0xF frames 0x1E times; animation 1; 10 frames, then MegaMan heals 120
      // (0x80ADB04, effect 0xD, sound 0x72); 0x64 frames; sub + 1 rounds (animation 3 and 0x1E frames between), then it goes.
      const x = x0 + 1, y = y0;
      s.events.push({ type: 'sound', id: 0x92, game: 'bn3' });
      if (x > 5 || !H.standable(s, x, y) || H.at(s, x, y)) return;
      const T = { id: s.nextId++, kind: 'coil', family: 'Totem', name: 'Totem', owner: 'player', sprite: 'bn3:4:25', palette: def.sub, flip: true, /* 0x8002D9E(side ^ 1): drawn the way the other side's objects are */ x, y, drawX: x, drawY: y, hp: 50, maxHp: 50, life: 1e9, anim: 's0', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, z: 0, cycle: 0 };
      s.enemies.push(T);
      const BLOW = 0x1E, FIRE = 0x1E * 0xF, HEAL = FIRE + 8 + 10, END = HEAL + 0x64;
      let rounds = def.sub + 1, t0 = 0, flames = [];
      fn(h => {
        if (T.hp <= 0 || !s.enemies.includes(T)) { flames = []; return false; }
        const k = h.t - t0;
        if (k === BLOW) { T.anim = 's0'; for (let i = 0; i < 3; i++) { const fx = x + 1 + i; if (fx > 5) break; flames.push({ x: fx, on: h.t + 6 * (i + 1), off: h.t + 6 * (i + 1) + 0x1E, hit: new Set() }); s.effects.push({ kind: 'bfx', key: 'bn3:c:10', seq: 's0', x: fx, y, z: 0, t: -6 * i, life: 6 * (i + 1) + 0x1E }); } }
        if (k > BLOW && k <= BLOW + FIRE && (k - BLOW - 1) % 0xF === 0) s.events.push({ type: 'sound', id: 0x82, game: 'bn3' });
        for (const F of flames) if (h.t >= F.on && h.t < F.off) { const e = H.at(s, F.x, y); if (e && e.owner !== 'player' && !F.hit.has(e.id)) { F.hit.add(e.id); H.hitEnemy(s, e, damage, { element, chip: true }); } }
        if (k === BLOW + FIRE) { T.anim = 's1'; T.animT = 0; }
        if (k === HEAL) { p.hp = Math.min(p.maxHp, p.hp + 120); s.events.push({ type: 'heal', amount: 120 }, { type: 'sound', id: 0x72, game: 'bn3' }); s.effects.push({ kind: 'heal', x: p.x, y: p.y, t: 0 }); }
        if (k === END) { if (--rounds <= 0) { T.hp = 0; s.effects.push({ kind: 'puff', x, y, t: 0 }); return false; } T.anim = 's3'; T.animT = 0; t0 = h.t; flames = []; }
        return true;
      });
      return;
    }
    case 'wave': { // BN3 family 0x33 (0x80B4004): animation 0x23; on its hit frame (11) a wave (t3 0x6B, 0x80E36CA; record 0x80E36C8:
      // sprite 0x10/0x3B, 20 frames a panel) on the panel ahead of each row, sound 0xB0. Each needs floor (0x10); 20 frames on it
      // spawns the next one panel on and ends with its animation (25 frames); it hits whatever stands in its panel. Cooldown 0x50.
      fn((h, add) => {
        if (h.t < def.release) return true;
        s.events.push({ type: 'sound', id: 0xB0, game: 'bn3' });
        for (const y of [0, 1, 2]) {
          let x = x0 + 1, k = 0, hit = new Set();
          add({ step: w => {
            if (k === 0) { if (x > 5 || !H.standable(s, x, y)) return false; s.effects.push({ kind: 'bfx', key: 'bn3:10:3b', seq: 's0', x, y, z: 0, t: 0, life: 25 }); s.events.push({ type: 'sound', id: 0xB3, game: 'bn3' }); hit = new Set(); }
            const e = H.at(s, x, y); if (e && e.owner !== 'player' && !hit.has(e.id)) { hit.add(e.id); H.hitEnemy(s, e, damage, { element, chip: true }); }
            if (++k >= 20) { k = 0; x++; }
            return true;
          } });
        }
        return false;
      });
      return;
    }
    case 'rope': { // BN3 family 0x32 (0x80B3F00): animation 0x3A (10 frames), then 0x3B; on each of the 8 panels round MegaMan
      // (0x80B3FC4) that is floor with an enemy on it a rope (t3 0x62, 0x80E2424; sprite 0x10/0x2E, sound 0xFF): it strikes on
      // its animation's hit frame (26) and holds 0x3C frames past its rise (34) — the enemy entwined — then sinks (22 frames).
      // MegaMan waits 0x3C, plays animation 0x3C (10) and cools down 0x36.
      fn((h, add) => {
        if (h.t < def.release) return true;
        for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
          const x = x0 + dx, y = y0 + dy, e = x >= 0 && x <= 5 && y >= 0 && y <= 2 && H.standable(s, x, y) ? H.at(s, x, y) : null;
          if (!e || e.owner === 'player') continue;
          s.events.push({ type: 'sound', id: 0xFF, game: 'bn3' });
          s.effects.push({ kind: 'bfx', key: 'bn3:10:2e', seq: 's0', x, y, z: 0, t: 0, life: 34, flip: true }, { kind: 'bfx', key: 'bn3:10:2e', seq: 's1', x, y, z: 0, t: -34, life: 34 + 0x3C, flip: true }, { kind: 'bfx', key: 'bn3:10:2e', seq: 's2', x, y, z: 0, t: -(34 + 0x3C), life: 34 + 0x3C + 22, flip: true });
          let done = false;
          add({ step: r => {
            if (r.t >= 26 && !done) { const o = H.at(s, x, y); if (o && o.owner !== 'player') { done = true; H.hitEnemy(s, o, damage, { element, chip: true }); if (o.hp > 0) o.immobile = Math.max(o.immobile || 0, [120, 180, 240][def.sub]); } /* hit status 0x30 + sub (0x80E2490): BN3's status lengths (0x8019DC6 group 0x3N: 120 / 180 / 240) — held in place */ }
            return r.t < 34 + 0x3C;
          } });
        }
        return false;
      });
      return;
    }
    case 'shake': { // BN3 family 0x36 (0x80B4244): animation 0x22; 7 frames, sound 0x77, a shaker thrown (t3 0x84, 0x80E7A14; sprite
      // 0x0C/0x2F) 0x28 frames to 3 panels ahead. If that panel is free floor (0x10010 / 0x3E000000) it lands (t3 0x82, 0x80E74B0;
      // sprite 0x04/0x19, record 0x80AEC70 + 5 × sub: a cycle of 60 / 50 / 40 frames): 5 frames, then it sways up and down its
      // column (24 px × sine, starting angle by row 0x80E7644: top 192, middle 0, bottom 64), hitting each panel it enters, for 8
      // panel changes. Otherwise it bursts on that panel (region 1, modifier 3). MegaMan cools down 0x1E after his animation.
      const X = x0 + 3, period = def.period, a0 = [192, 0, 64][y0];
      fn((h, add) => {
        if (h.t === def.release) { s.events.push({ type: 'sound', id: 0x77, game: 'bn3' }); s.effects.push({ kind: 'bfx', key: 'bn3:c:2f', seq: 's0', x: x0 + 4 / 40, y: y0, z: 48, vx: 0x2E666 / 65536, t: 0, life: 0x28 }); }
        if (h.t < def.release + 0x28) return true;
        if (X > 5) return false;
        if (!H.standable(s, X, y0) || H.at(s, X, y0)) {
          const e = H.at(s, X, y0); s.effects.push({ kind: 'blast', game: H.game, x: X, y: y0, t: 0 });
          if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true }); return false;
        }
        let row = y0, n = 0, t0 = h.t + 5; const f = { kind: 'bfx', key: 'bn3:4:19', seq: 's1', x: X, y: y0, z: 0, t: 0, life: 1e6, flip: true }; s.effects.push(f);
        add({ step: k => {
          if (k.t < 5) return true;
          const ang = (a0 + 256 * (k.t - 5) / period) * Math.PI / 128, sy = Math.sin(ang);
          f.y = 1 + sy; const r = 1 + Math.round(sy);
          if (r !== row) { row = r; n++; const e = H.at(s, X, row); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true }); }
          if (n >= 8) { f.life = 0; s.effects.push({ kind: 'puff', x: X, y: row, t: 0 }); return false; }
          return true;
        } });
        return false;
      });
      return;
    }
    case 'arrow': { // BN3 family 0x37 (0x80B42C8): on the chip animation's hit frame, sound 0x7D and a bee (t3 0x88, 0x80E81A4; sprite
      // 0x04/0x1D, palette sub × 2) on the panel ahead. It flies down its row 8 px a frame, hitting each panel it enters; every 5
      // frames it checks the panel's side, and on the first enemy panel it hovers 0xF frames, then flies on diagonally — down from
      // the top row, up from the bottom, from the middle toward a row with a foe (0x80E8444) or at random — 8 px a frame across and
      // 0x4CCCC (4.8 px) a frame up or down, until it leaves the field.
      let fx = (x0 + 1) * 40, fy = y0 * 24, cx = x0 + 1, cy = y0, k = 0, mode = 0, wait = 0, dy = 0; const hit = new Set();
      const f = { kind: 'bfx', key: 'bn3:4:1d', seq: 's0', x: cx, y: cy, z: 0, t: 0, life: 1e6, pal: def.sub * 2, flip: true };
      const enter = () => { const e = H.at(s, cx, cy); if (e && e.owner !== 'player' && !hit.has(e.id)) { hit.add(e.id); H.hitEnemy(s, e, damage, { element, chip: true }); } };
      fn(h => {
        if (h.t < def.release) return true;
        if (h.t === def.release) { s.events.push({ type: 'sound', id: 0x7D, game: 'bn3' }, { type: 'sound', id: 0x136, game: 'bn3' }); if (cx > 5) return false; s.effects.push(f); enter(); }
        if (mode === 0) { fx += 8; if (++k % 5 === 0 && H.sideAt(s, cx, cy) === 'e') { mode = 1; wait = 0xF; } }
        else if (mode === 1) { if (--wait <= 0) { mode = 2; dy = cy === 0 ? 1 : cy === 2 ? -1 : (() => { const foe = (r) => [0, 1, 2, 3, 4, 5].some(x => { const e = H.at(s, x, r); return e && e.owner !== 'player'; }); return foe(0) && !foe(2) ? -1 : foe(2) && !foe(0) ? 1 : (H.rng(s) < 0.5 ? -1 : 1); })(); f.seq = dy < 0 ? 's3' : 's1'; } }
        else { fx += 8; fy += dy * 0x4CCCC / 65536; }
        const nx = Math.round(fx / 40), ny = Math.round(fy / 24);
        f.x = fx / 40; f.y = fy / 24;
        if (nx < 0 || nx > 5 || ny < 0 || ny > 2) { f.life = 0; return false; }
        if (nx !== cx || ny !== cy) { cx = nx; cy = ny; enter(); }
        return true;
      });
      return;
    }
    case 'nobeam': { // BN3 family 0x3A (0x80B4414): animation 0x3E (6 frames); when it ends, if an object stands on the panel behind
      // MegaMan (flags 0xE000000) a beam (t3 0x81, 0x80E7344; sprite 0x0C/0x36) leaves the panel ahead, sound 0x97: every 4 frames it
      // moves 16 px and leaves a trail (effect 0x44); it hits the first thing it meets (then flies on harmless) and leaves the field.
      // MegaMan waits 0x14, then cools down 0xF.
      fn((h, add) => {
        if (h.t < def.release) return true;
        const back = x0 - 1 >= 0 && s.enemies.find(o => o.hp > 0 && o.x === x0 - 1 && o.y === y0);
        if (!back) return false;
        s.events.push({ type: 'sound', id: 0x97, game: 'bn3' });
        let fx = (x0 + 1) * 40, done = false, cell = -1;
        const f = { kind: 'bfx', key: 'bn3:c:36', seq: 's0', x: x0 + 1, y: y0, z: 0, t: 0, life: 1e6, flip: true }; s.effects.push(f);
        add({ step: b => {
          if (b.t > 0 && b.t % 4 === 0) { s.effects.push({ kind: 'puff', x: fx / 40, y: y0, t: 0 }); fx += 16; }
          const c = Math.round(fx / 40); f.x = fx / 40;
          if (c > 5) { f.life = 0; return false; }
          if (!done && c !== cell) { cell = c; const e = H.at(s, c, y0); if (e && e.owner !== 'player') { done = true; H.hitEnemy(s, e, damage, { element, chip: true }); } }
          return true;
        } });
        return false;
      });
      return;
    }
    case 'panic': { // BN3 family 0x38 (0x80B4352): only while MegaMan is Confused (flag 0x1000): every enemy panel is hit with
      // confusion (region 0x80, status 0x22), sound 0xC5; cooldown 0x10.
      if (!(p.confused > 0)) return;
      s.events.push({ type: 'sound', id: 0xC5, game: 'bn3' });
      for (const e of s.enemies) if (e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil') { e.confused = Math.max(e.confused || 0, def.confuse); s.effects.push({ kind: 'hit', x: e.x, y: e.y, t: 0, fx: 'buster', damage: 0, jx: 0, jy: 0 }); }
      return;
    }
    case 'poismask': { // BN3 family 0x2C (0x80B3A7A): a mask (t3 0x34, 0x80DC410; sprite 0x10/0x10, palette sub) rises on MegaMan's panel
      // (animation 1, 53 frames), then sits on the panel ahead (animation 2, sound 0xF5). MegaMan waits 0x38 frames, then keeps it
      // up while the chip button is held, at most 0x4B0 frames. Every record[0] = 5 frames it hits its region (0x80DC5B0: PoisMask
      // region 8, the row ahead; PoisFace region 0x11, two columns) for 1; every 0x10 frames it puffs poison over it (0x80DC608).
      // The mask has 1 HP: an enemy hit breaks it and the attack ends.
      const f = { kind: 'bfx', key: 'bn3:10:10', seq: 's1', x: x0, y: y0, z: 0, t: 0, life: 1e6, pal: def.sub, flip: true };
      s.effects.push(f);
      const mx = x0 + 1, area = () => H.REGIONS[def.region].map(([dx, dy]) => [mx + dx, y0 + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2);
      let k = 0, M = null;
      fn(h => {
        if (h.t === 53) { f.life = 0; s.events.push({ type: 'sound', id: 0xF5, game: 'bn3' });
          if (mx <= 5 && !H.at(s, mx, y0)) { M = { id: s.nextId++, kind: 'coil', family: 'PoisMask', name: 'PoisMask', owner: 'player', sprite: 'bn3:10:10', palette: def.sub, flip: true, x: mx, y: y0, drawX: mx, drawY: y0, hp: 1, maxHp: 1, noHp: true, life: 1e9, anim: 's2', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, z: 0, cycle: 0 }; s.enemies.push(M); } }
        const gone = M && (M.hp <= 0 || !s.enemies.includes(M)); // HP 1 (0x80DC45E): a hit breaks it (0x80DC4D6)
        if (gone || h.t > 0x38 && !s.chipHeld || h.t > 0x38 + 0x4B0 || p.state !== 'chip') { f.life = 0; if (M) { M.hp = 0; s.effects.push({ kind: 'puff', x: M.x, y: M.y, t: 0 }); } if (p.state === 'chip' && p.chip) p.chip.lock = p.stateT; return false; }
        if (h.t >= 53) {
          if (++k % 0x10 === 0) for (const [x, y] of area()) s.effects.push({ kind: 'puff', x, y, t: 0 });
          if (k % 5 === 0) for (const [x, y] of area()) { const e = H.at(s, x, y); if (e && e.owner !== 'player') H.hitEnemy(s, e, 1, { element, chip: true, hitFlags: 0 }); }
        }
        return true;
      });
      return;
    }
    case 'foldrbak': { // Facing: each BN3 object's flip is the value its init passes to 0x8002D9E — the side (player 0: none) or side ^ 1 (the
      // player's then flipped); the app draws the raw sprite the same way.
      // BN3 family 0xC sub 61 → special chip type 52 (0x80FC50C): sound 0x120, the screen flashes (0x8022B68(3,
      // 0x46)) for 0x46 frames, then the folder is reset (0x8010B20): every chip not in hand comes back, shuffled; 0x14 frames.
      s.events.push({ type: 'sound', id: 0x120, game: 'bn3' }); s.effects.push({ kind: 'flash', t: 0, life: 0x46 });
      const keep = new Set([...s.hand, ...s.queue].map(c => c.id));
      const back = s.folder.filter(c => !keep.has(c.id) && c.name !== chip.name).map(c => ({ ...c }));
      for (let i = back.length - 1; i > 0; i--) { const k = Math.floor(H.rng(s) * (i + 1)); [back[i], back[k]] = [back[k], back[i]]; }
      s.draw = back; s.events.push({ type: 'folderReload' });
      return;
    }
    case 'stonebod': { // BN2 family 13 sub 48 → special type 27 (0x80C51FC): name 0x41 frames, effect 0x2F on MegaMan, sound 0xD0;
      // 10 frames later status 0x4000 for 0x4B0 frames (0x80862B6, table 0x80C52D4): every hit on him counts 1; 0x1E frames, time runs.
      s.events.push({ type: 'sound', id: 0xD0, game: 'bn2' }); fx('bn2:c:22', 's0', p.x, p.y, 12, { flip: false });
      p.stoneT = 0x4B0;
      return;
    }
    case 'shadow': { // BN3 family 0xC sub 29 → special chip type 27 (0x80FA5E8), run inside the time stop: the screen dims
      // (0x8005288) and the name shows 0x41 frames; a puff on MegaMan (effect 0x25, sound 0x91), 10 frames, then Shadow for 0x168
      // frames (0x80FA6C0; 0x80B58E4 sets object flag 0x20): only sword hits land; 0x1E frames and time runs again.
      s.events.push({ type: 'sound', id: 0x91, game: 'bn3' }); s.effects.push({ kind: 'puff', x: p.x, y: p.y, t: 0 });
      p.shadowT = 0x168; // counts once time runs again
      return;
    }
    case 'guts': { // BN3 family 0x1A (0x80B26E2). Command phase (0x80B27D8): while the chip button is held, for 0x30 frames, the
      // held keys are matched in order against the command (a match moves on); done → sound 0x117 and the command attack;
      // timer out or button up → the plain attack.
      // Plain GutStrgt (0x80B2982): animation 0x2C; on its frame 4 a fist (t3 0x1A record 0: 8 px a frame, 2 panels; it ends on
      // its first hit); ends with the animation (14). Plain GutImpct (0x80B28EE): animation 0x2B; on frame 4 the panel ahead is
      // hit (region 1, modifier 4 = a push); ends with it (30).
      // Command GutStrgt (0x80B2868): 3 fists (0x80B2864[1]) of record 2 (16 px a frame, 8 panels) 0xF frames apart, sound 0xBD
      // each; then animation 0x25 (5). Command GutImpct (0x80B29DE…0x80B2BB4): four punches of 100 (modifier 0x1000: no flinch)
      // at 4, 12, 17 and 29 (animations 0x2C, 0x39, 0x1E, 0x2C; sounds 0x7F, 0x7F, 0x75, 0x7F), then the chip's own punch at 37
      // (animation 0x39, modifier 4: push) and 0x20 frames.
      const G = { kind: 'bfx', key: 'gutsman', seq: 'idle', x: x0, y: y0, z: 0, t: 0, life: 1e6, flip: false };
      s.effects.push(G);
      let prog = 0, mode = null, t0 = 0;
      const end = () => { G.life = 0; if (p.state === 'chip' && p.chip) p.chip.lock = p.stateT; };
      const punch = (dmg, push, hitFlags) => { G.seq = 'punch'; G.t = 0; const e = H.at(s, x0 + 1, y0); if (!e || e.owner === 'player') return;
        H.hitEnemy(s, e, dmg, { element, chip: true, ...(hitFlags != null ? { hitFlags } : {}) });
        if (push && e.hp > 0 && !e.cells && e.kind !== 'coil' && H.sideAt(s, e.x + 1, e.y) === 'e' && H.standable(s, e.x + 1, e.y) && !H.at(s, e.x + 1, e.y)) { e.x++; e.drawX = e.x; } };
      const fist = (add, speed, panels) => { let fx = x0 * 40, n = 0, cell = x0; const f = { kind: 'bfx', key: 'bn3:c:12', seq: 's1', x: x0, y: y0, z: 0, t: 0, life: 1e6 }; s.effects.push(f);
        add({ step: () => { fx += speed; f.x = fx / 40; const c = Math.round(fx / 40); if (c !== cell) { cell = c; if (c > 5 || ++n > panels) { f.life = 0; return false; } const e = H.at(s, c, y0); if (e && e.owner !== 'player') { H.hitEnemy(s, e, damage, { element, chip: true }); f.life = 0; return false; } } return true; } }); };
      fn((h, add) => {
        if (!mode) {
          if (s.keyCode === def.cmd[prog]) prog++;
          if (prog >= def.cmd.length) { mode = 'cmd'; t0 = h.t; s.events.push({ type: 'sound', id: 0x117, game: 'bn3' }, { type: 'guts command' }); }
          else if (h.t >= 0x30 || !s.chipHeld) { mode = 'plain'; t0 = h.t; }
          else return true;
        }
        const k = h.t - t0;
        if (mode === 'plain' && def.sub === 1) { if (k === 4) { G.seq = 'punch'; G.t = 0; fist(add, 8, 2); } if (k >= 14) { end(); return false; } return true; }
        if (mode === 'plain') { if (k === 4) punch(damage, true); if (k >= 30) { end(); return false; } return true; }
        if (def.sub === 1) { if (k === 4 || k === 4 + 0xF || k === 4 + 0x1E) { s.events.push({ type: 'sound', id: 0xBD, game: 'bn3' }); G.seq = 'punch'; G.t = 0; fist(add, 16, 8); } if (k >= 4 + 0x1E + 5) { end(); return false; } return true; }
        for (const [at, snd] of [[0, 0x7F], [8, 0x7F], [16, 0x75], [25, 0x7F], [33, 0x7F]]) if (k === at && at) s.events.push({ type: 'sound', id: snd, game: 'bn3' });
        if (k === 4 || k === 12 || k === 17 || k === 29) punch(100, false, 0);
        if (k === 37) punch(damage, true);
        if (k >= 37 + 0x20) { end(); return false; }
        return true;
      });
      return;
    }
    case 'metr': { // BN3 family 0xC sub 52–54 → special chip type 45 (0x80FB934), in the time stop: on a free floor panel ahead
      // (0x10 / 0x3E000000) a launcher (t3 0x30, 0x80DBAEE; sprite 0x0C/0x0F, HP 0x80FBA28[sub] = 40 / 60 / 80), sound 0x92;
      // else a puff. Once time runs, every record[1] frames it picks a panel (0x80DBC80 by sub) and drops a meteor (t3 0xA record
      // 2: 0x1E frames of marker, sound 0xE1, 0x10 frames falling, then the hit, effect 0x4F, sound 0x76), record[0] times
      // (0x80DBAE8: RndmMetr 12 / 30, HoleMetr 15 / 20, ShotMetr 9 / 20); a turn with no panel drops nothing and keeps its count.
      // Then 0x3C frames and it goes. Pickers — RndmMetr (0x80DBD10): 10 in 16 a random enemy panel with someone on it (0x410020),
      // else any enemy floor panel (0x10020); HoleMetr (0x80DBD88): the enemy area panel by panel, row 1–3 then the next column;
      // ShotMetr (0x80DBE12): the column as far past the launcher as MegaMan is behind it, rows 1–3 in turn, enemy floor only.
      // BN2's Meteor9–18 (family 13 sub 24–27 → special type 7, 0x80C39C4) is the same design: after 0x41 frames of the name, sound
      // 0x92 and a magic wand (t3 0x30, 0x80AB530; sprite 0x0C/0x26, HP 40 / 60 / 80 / 100 from 0x80C3A78) on the panel ahead; it
      // needs a free floor panel (0x8008D46: 0x10, not 0x3E100000) or it breaks. Records 0x80AB528: 9 / 30, 12 / 25, 15 / 20, 18 / 20
      // (count / frames). Its picker (0x80AB748) takes any enemy-area panel at random (flag 0x20); the meteor (t3 0xA, sprite
      // 0x10/0x07) shows its marker 0x1E frames, sound 0xE1, falls 0x10 frames and, over floor (0x3E100010), bursts (sound 0x76,
      // shake) with a 1-panel hit. With no panel to pick, the wand stops; after its last meteor it blinks 0x3C frames and goes.
      const G = def.game || 'bn3', x = x0 + 1, y = y0;
      s.events.push({ type: 'sound', id: 0x92, game: G });
      if (x > 5 || !H.standable(s, x, y) || H.at(s, x, y)) { s.effects.push({ kind: 'puff', x, y, t: 0 }); return; }
      const hp0 = def.hp ?? [40, 60, 80][def.sub];
      const L = { id: s.nextId++, kind: 'coil', family: 'MetrLaunch', lively: G === 'bn2', intro: G === 'bn2' ? ['s1', 13] : null, name: G === 'bn2' ? 'Wand' : 'Launcher', owner: 'player', sprite: G === 'bn2' ? 'bn2:c:26' : 'bn3:c:f', palette: 0, flip: false, x, y, drawX: x, drawY: y, hp: hp0, maxHp: hp0, life: 1e9, anim: 's0', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, z: 0, cycle: 0 };
      s.enemies.push(L);
      const [count0, every] = def.rec || [[12, 30], [15, 20], [9, 20]][def.sub];
      let count = count0, wait = every, done = -1, sx = x, sy = 0, row = 0;
      const enemyFloor = (cx, cy) => cx >= 0 && cx <= 5 && cy >= 0 && cy <= 2 && H.sideAt(s, cx, cy) === 'e' && H.standable(s, cx, cy);
      const pick = () => {
        if (G === 'bn2') { const all = [0, 1, 2, 3, 4, 5].flatMap(cx => [0, 1, 2].map(cy => [cx, cy])).filter(([cx, cy]) => H.sideAt(s, cx, cy) === 'e'); return all.length ? all[Math.floor(H.rng(s) * all.length)] : null; }
        if (def.sub === 0) { const all = [0, 1, 2, 3, 4, 5].flatMap(cx => [0, 1, 2].map(cy => [cx, cy])); const body = all.filter(([cx, cy]) => enemyFloor(cx, cy) && H.at(s, cx, cy) && H.at(s, cx, cy).owner !== 'player');
          const list = (Math.floor(H.rng(s) * 16) < 10 && body.length ? body : all.filter(([cx, cy]) => enemyFloor(cx, cy))); return list.length ? list[Math.floor(H.rng(s) * list.length)] : null; }
        if (def.sub === 1) { for (let n = 0; n < 18; n++) { sy++; if (sy > 3) { sy = 1; sx++; } if (sx > 5) sx = 0; if (sx >= 0 && sx <= 5 && H.sideAt(s, sx, sy - 1) === 'e') return [sx, sy - 1]; } return null; }
        row = row % 3 + 1; const cx = 2 * L.x - p.x; return enemyFloor(cx, row - 1) ? [cx, row - 1] : null;
      };
      fn((h, add) => {
        if (L.hp <= 0 || !s.enemies.includes(L)) return false;
        if (done >= 0) { if (h.t - done >= 0x3C) { L.hp = 0; s.effects.push({ kind: 'puff', x: L.x, y: L.y, t: 0 }); return false; } return true; }
        if (--wait > 0) return true;
        wait = every; const tg = pick(); if (!tg) { if (G === 'bn2') done = h.t; return true; }
        const [tx, ty] = tg; let m = 0;
        s.effects.push({ kind: 'panelflash', x: tx, y: ty, t: 0, life: 45, period: 10, on: 5 }); // the target panel flashes (0x80EE430 → t4 6, record 0x80EE370[0] = 45 frames, 5 lit of every 10)
        add({ step: () => {
          m++;
          if (m === 0x1E) { s.events.push({ type: 'sound', id: 0xE1, game: G }); s.effects.push({ kind: 'bfx', key: G === 'bn2' ? 'bn2:10:7' : 'bn3:8:a', seq: G === 'bn2' ? 's0' : 's16', x: tx, y: ty, z: 256, vz: -16, dx: -256, vx: 16, t: 0, life: 0x10, flip: true }); }
          if (m === 0x1E + 0x10) { if (G === 'bn2' && !H.standable(s, tx, ty)) return false; s.events.push({ type: 'sound', id: 0x76, game: G }); if (G === 'bn2') fx('bn2:14:6', 's0', tx, ty, 17); else s.effects.push({ kind: 'blast', x: tx, y: ty, t: 0 }); const e = H.standable(s, tx, ty) && H.at(s, tx, ty); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true }); return false; }
          return true;
        } });
        if (--count <= 0) done = h.t;
        return true;
      });
      return;
    }
    case 'holesummon': { // BN3 family 0xC sub 41 / 42 → special chip type 34 GodStone (0x80FAD1C) / 35 OldWood (0x80FAE7C), played out in
      // the time stop. 0x1E frames, then a stone (t3 0x50, 0x80E0068; sprite 0x0C/0x0E) falls 32 frames onto the panel ahead; if
      // that panel is a hole with nothing on it (no 0x3E000010) the summon rises from it, else the stone shatters (effect 0x35,
      // sound 0x112) and 0x1E frames later it's over.
      // GodStone (t1 0x29, 0x80C11B8; sprite 0x0C/0x2B) rises 32 frames with an arm (t3 0x51; 0x0C/0x2C) on the rows above and below,
      // 0x28 frames, then three claps 0x5A apart: the arms swing (animation 1, 35 frames) and rocks (t3 0x52, 0x80E0394; 0x0C/0x2D,
      // 32 frames' fall) drop on 3–5 shuffled enemy panels (0x80E02F6: 3 + rand % 3, at most the panels there), sound 0x7E, a flash;
      // 0x78 frames after the last it sinks (32).
      // OldWood (t1 0x2A, 0x80C13A4; 0x0C/0x2E) rises 32, 0x28 frames, then one wood spike every 0xF frames on each enemy floor panel
      // (0x80C1554, shuffled; t3 0x53 record 4: the panel flashes 30 frames, the spike (0x0C/0x31) rises 11 and hits, stays 8, sinks
      // 10); 0x78 after the last it sinks (32).
      const x = x0 + 1, y = y0, god = def.summon === 'GodStone', D = 0x1E + 32;
      let res = null, out = [], rocks = [];
      const stone = { kind: 'bfx', key: 'bn3:c:e', seq: 's0', x, y, z: 256, vz: -8, t: -0x1E, life: 32 };
      s.effects.push(stone);
      const S = { kind: 'bfx', key: god ? 'bn3:c:2b' : 'bn3:c:2e', seq: 's0', x, y, z: 0, t: 0, life: 0, flip: true };
      const arms = god ? [y - 1, y + 1].filter(r => r >= 0 && r <= 2).map(r => ({ kind: 'bfx', key: 'bn3:c:2c', seq: 's0', x, y: r, z: 0, t: 0, life: 0 })) : [];
      let order = [], next = 0, endAt = Infinity;
      const enemyPanels = floorOnly => [0, 1, 2, 3, 4, 5].flatMap(cx => [0, 1, 2].map(cy => [cx, cy])).filter(([cx, cy]) => H.sideAt(s, cx, cy) === 'e' && (!floorOnly || H.standable(s, cx, cy)));
      const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(H.rng(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
      return k => {
        if (k === D) {
          res = x <= 5 && ['broken', 'hole'].includes(H.panelType(s, x, y)) && !H.at(s, x, y);
          if (!res) { s.effects.push({ kind: 'puff', x, y, t: 0 }); s.events.push({ type: 'sound', id: 0x112, game: 'bn3' }); endAt = k + 0x1E; }
          else { S.life = 1e6; S.z = -32; S.vz = 1; S.t = 0; s.effects.push(S, ...arms.map(a => (a.life = 1e6, a))); s.events.push({ type: 'sound', id: 0x92, game: 'bn3' }); }
        }
        if (res) {
          const r = k - D; // from the rise
          if (r === 32) { S.vz = 0; S.z = 0; S.t = 0; }
          if (god) {
            for (let n = 0; n < 3; n++) { const c = 32 + 0x28 + 1 + n * 0x5A;
              if (r === c) for (const a of arms) { a.seq = 's1'; a.t = 0; }
              if (r === c + 35) { for (const a of arms) a.seq = 's0'; s.events.push({ type: 'sound', id: 0x7E, game: 'bn3' }); s.effects.push({ kind: 'flash', t: 0, life: 0x1E });
                const p2 = shuffle(enemyPanels(false)); let m = p2.length > 3 ? Math.min(p2.length, 3 + Math.floor(H.rng(s) * 3)) : p2.length;
                for (const [cx, cy] of p2.slice(0, m)) { rocks.push({ cx, cy, at: k + 32 }); s.effects.push({ kind: 'bfx', key: 'bn3:c:2d', seq: 's0', x: cx, y: cy, z: 256, vz: -8, t: 0, life: 32 }); } }
            }
            if (r === 32 + 0x28 + 1 + 2 * 0x5A + 0x78) { S.vz = -1; S.t = 0; for (const a of arms) a.life = 0; endAt = k + 32; }
          } else {
            if (r === 32 + 0x28) { order = damage ? shuffle(enemyPanels(true)) : []; next = 0; if (!order.length) endAt = k + 0x78 + 32; }
            if (order.length && r >= 32 + 0x28 && (r - 32 - 0x28) % 0xF === 0 && next < order.length) { const [cx, cy] = order[next++];
              s.effects.push({ kind: 'panelflash', x: cx, y: cy, t: 0, life: 30, period: 10, on: 5 }, { kind: 'bfx', key: 'bn3:c:31', seq: 's0', x: cx, y: cy, z: 0, t: -30, life: 30 + 11 + 8 + 10, flip: true });
              s.events.push({ type: 'sound', id: 0x9C, game: 'bn3' }); rocks.push({ cx, cy, at: k + 30 + 11 });
              if (next === order.length) endAt = k + 30 + 11 + 8 + 10 + 0x78 + 32; }
            if (k === endAt - 32 && endAt !== Infinity) { S.vz = -1; S.t = 0; }
          }
          for (const R of rocks) if (k === R.at) { const e = (god ? H.standable(s, R.cx, R.cy) : true) && H.at(s, R.cx, R.cy); if (god) { s.effects.push({ kind: 'blast', game: H.game, x: R.cx, y: R.cy, t: 0 }); s.events.push({ type: 'sound', id: 0x95, game: 'bn3' }); } if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true }); }
        }
        if (k >= endAt) { S.life = 0; for (const a of arms) a.life = 0; return false; }
        return true;
      };
    }
    case 'needler': { // BN3 family 0xC sub 48–50 → special chip type 40 (0x80FB44C): in the time stop, on a free floor panel ahead
      // (0x10 / 0x3E000000) a needler (t3 0x5C, 0x80E1778; sprite 0x04/0x1E, palette sub; HP 0x80E176C = 10 / 50 / 100), sound
      // 0x92; else a puff. Once time runs: 10 frames, then while MegaMan holds the chip button (0x80E1A92) it walks ahead, speed
      // 5 / 7 / 9 px every 0x28 / speed frames; it breaks off any panel without floor (0x10010). Let go and it fires (0x80E1A2C,
      // sound 0x7D) for 0x104 frames, a volley 10 frames after the last one is gone: needles (t3 0x5B; sprite 0x10/0x32) — one 21 px ahead at 6 / 7 / 8 px a frame
      // down the row, two from 13 px above / below at 3 px a frame up and down its column (t3 0x5B; records 0x80AEA70).
      const x = x0 + 1, y = y0;
      s.events.push({ type: 'sound', id: 0x92, game: 'bn3' });
      if (x > 5 || !H.standable(s, x, y) || H.at(s, x, y)) { s.effects.push({ kind: 'puff', x, y, t: 0 }); return; }
      const hp = [10, 50, 100][def.sub], speed = [5, 7, 9][def.sub], every = Math.floor(0x28 / speed), shot = [6, 7, 8][def.sub];
      const N = { id: s.nextId++, kind: 'coil', family: 'Needler', name: 'Needler', owner: 'player', sprite: 'bn3:4:1e', palette: def.sub, flip: true, x, y, drawX: x, drawY: y, hp, maxHp: hp, life: 1e9, anim: 's0', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, z: 0, cycle: 0 };
      s.enemies.push(N);
      let fx = x * 40, mode = 'wait', k = 0, left = 0x104, live = 0, gap = 10;
      fn((h, add) => {
        if (N.hp <= 0 || !s.enemies.includes(N)) return false;
        k++;
        if (mode === 'wait') { if (k >= 10) { mode = 'walk'; N.anim = 's1'; k = 0; } return true; }
        if (mode === 'walk') {
          if (!s.chipHeld) { mode = 'fire'; N.anim = 's2'; k = 0; return true; }
          if (k % every === 0) { fx += speed; const c = Math.round(fx / 40); N.drawX = fx / 40; if (c !== N.x) { if (c > 5 || !H.standable(s, c, y) || (H.at(s, c, y) && H.at(s, c, y) !== N)) { N.hp = 0; s.effects.push({ kind: 'puff', x: N.x, y, t: 0 }); return false; } N.x = c; } }
          return true;
        }
        if (--left < 0) { N.hp = 0; s.effects.push({ kind: 'puff', x: N.x, y, t: 0 }); return false; }
        if (live === 0 && --gap <= 0) {
          gap = 10; s.events.push({ type: 'sound', id: 0x7D, game: 'bn3' });
          for (const [dx, dy, vx, vy] of [[21, 0, shot, 0], [0, -13, 0, -3], [0, 13, 0, 3]]) {
            let px = N.drawX * 40 + dx, py = y * 24 + dy, cell = null; live++;
            const f = { kind: 'bfx', key: 'bn3:10:32', seq: 's0', x: px / 40, y: py / 24, z: 16, t: 0, life: 1e6, flip: vx < 0 };
            s.effects.push(f);
            add({ step: () => { px += vx; py += vy; f.x = px / 40; f.y = py / 24; const cx = Math.round(px / 40), cy = Math.round(py / 24);
              if (cx < 0 || cx > 5 || cy < 0 || cy > 2) { f.life = 0; live--; return false; }
              if (cell !== cx + ',' + cy) { cell = cx + ',' + cy; const e = H.at(s, cx, cy); if (e && e.owner !== 'player') { H.hitEnemy(s, e, damage, { element, chip: true }); f.life = 0; live--; return false; } }
              return true; } });
          }
        }
        return true;
      });
      return;
    }
    case 'mole': // BN3 family 0xC sub 32–34 → special chip type 3 (0x80F8E70), in the time stop: a puff on MegaMan (effect 0x25,
      // sound 0x91), then Mole for 0x80F8F00[sub] = 480 / 720 / 960 frames (0x80B58FC: collision flag 0x80): while he stands still
      // he is underground (flag 0x40, hidden, a mound) and nothing hits him; moving or attacking brings him up
      s.events.push({ type: 'sound', id: 0x91, game: 'bn3' }); s.effects.push({ kind: 'puff', x: p.x, y: p.y, t: 0 }); p.moleT = [480, 720, 960][def.sub]; return;
    case 'chess': { // BN3 family 0xC sub 62–64 → special chip type 53 (0x80FC5D8): in the time stop, on a free floor panel ahead
      // (0x10 / 0x3E000000) a piece (t3 0x73, 0x80E52C4; sprite 0x10/0x3D; records 0x80E52AC: wait, animation, HP, life), sound
      // 0x92; else a puff. Pawn (HP 10, 0x4B0 frames): on each fresh chip-button press, animation 1 and 8 frames, then a slash
      // (t3 6 record 2: the 2 panels ahead), sound 0x75, then 0x5A frames before the next. Knight (HP 300, 0x1770 frames): 40 frames,
      // then hops a column ahead every 0x32 frames, drifting to MegaMan's row (0x80E5616), 64 px up at the top; it lands with a hit
      // (region 1, modifier 3), cracks the panel, sound 0x7B and 0x134, a flash; landing off the floor ends it. Rook (HP 500, 0x7D0
      // frames) only stands in the way.
      const x = x0 + 1, y = y0, R = [[1, 0, 10, 0x4B0], [40, 6, 300, 0x1770], [1, 4, 500, 0x7D0]][def.sub];
      s.events.push({ type: 'sound', id: 0x92, game: 'bn3' });
      if (x > 5 || !H.standable(s, x, y) || H.at(s, x, y)) { s.effects.push({ kind: 'puff', x, y, t: 0 }); return; }
      const C = { id: s.nextId++, kind: 'coil', family: ['Pawn', 'Knight', 'Rook'][def.sub], name: ['Pawn', 'Knight', 'Rook'][def.sub], owner: 'player', sprite: 'bn3:10:3d', palette: 0, flip: true, x, y, drawX: x, drawY: y, hp: R[2], maxHp: R[2], life: 1e9, anim: 's' + R[1], animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, z: 0, cycle: 0 };
      s.enemies.push(C);
      let k = 0, cool = 0, swing = -1, hop = null;
      fn(h => {
        if (C.hp <= 0 || !s.enemies.includes(C)) return false;
        if (++k > R[3]) { C.hp = 0; s.effects.push({ kind: 'puff', x: C.x, y: C.y, t: 0 }); return false; }
        if (def.sub === 0) {
          if (cool > 0) cool--;
          else if (swing < 0 && s.chipPressed) { swing = 8; C.anim = 's1'; C.animT = 0; }
          if (swing > 0 && --swing === 0) { swing = -1; cool = 0x5A; C.anim = 's2'; C.animT = 0; s.events.push({ type: 'sound', id: 0x75, game: 'bn3' });
            s.effects.push({ kind: 'slash', x: C.x, y: C.y, t: 0, area: 'long' });
            for (const dx of [1, 2]) { const e = H.at(s, C.x + dx, C.y); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true }); } }
        }
        if (def.sub === 1 && k >= R[0]) {
          if (!hop) hop = { t: 0, x0: C.x, y0: C.y, tx: C.x + 1, ty: C.y + Math.sign(p.y - C.y) };
          hop.t++; const f = hop.t / 0x32; C.drawX = hop.x0 + (hop.tx - hop.x0) * f; C.drawY = hop.y0 + (hop.ty - hop.y0) * f; C.z = 64 * Math.sin(Math.PI * f);
          if (hop.t >= 0x32) { C.x = hop.tx; C.y = hop.ty; C.drawX = C.x; C.drawY = C.y; C.z = 0; hop = null;
            if (C.x > 5 || !H.standable(s, C.x, C.y)) { C.hp = 0; s.effects.push({ kind: 'puff', x: Math.min(C.x, 5), y: C.y, t: 0 }); return false; }
            const e = s.enemies.find(o => o !== C && o.hp > 0 && o.x === C.x && o.y === C.y); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true });
            H.crackPanel(s, C.x, C.y); s.events.push({ type: 'sound', id: 0x7B, game: 'bn3' }, { type: 'sound', id: 0x134, game: 'bn3' }); s.effects.push({ kind: 'shake', t: 0, life: 0x14 }); }
        }
        return true;
      });
      return;
    }
    case 'team': { // BN3 family 0xC sub 68 / 69 → special chip type 63 (0x80FD1AC): in the time stop, on a free floor panel ahead
      // (0x10000 / 0x3E000000) a partner (t3 0x8D, 0x80E8F04; sprite 0x04/0x26, palette sub × 4, HP 40, 300 × (sub + 1) frames),
      // sound 0x92; else a puff. It watches MegaMan's HP (0x80E9138): each drop raises its level (at most 4).
      // Team1 (0x80E904A): row by row (0x80E915E), a strike (t3 0x49; sprite 0x10/0x28, record level + 4, HP 10) appears on the front
      // enemy's panel of the next row with one, sound 0xB6; then 0x80E9098[level] = 60 / 35 / 30 / 25 / 20 frames. Team2 (0x80E90A0):
      // when a hit leaves MegaMan at a quarter of his max HP or less, he gets 500 back (effect 0xD, sound 0x72), then 0x3C frames.
      const x = x0 + 1, y = y0;
      s.events.push({ type: 'sound', id: 0x92, game: 'bn3' });
      if (x > 5 || !H.standable(s, x, y) || H.at(s, x, y)) { s.effects.push({ kind: 'puff', x, y, t: 0 }); return; }
      const T = { id: s.nextId++, kind: 'coil', family: 'Team', name: 'Team', owner: 'player', sprite: 'bn3:4:26', palette: def.sub * 4, flip: true, x, y, drawX: x, drawY: y, hp: 40, maxHp: 40, life: 1e9, anim: 's0', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, z: 0, cycle: 0 };
      s.enemies.push(T);
      let k = 0, lastHp = p.hp, level = 0, wait = 5, row = -1, cool = 0;
      fn((h, add) => {
        if (T.hp <= 0 || !s.enemies.includes(T)) return false;
        if (++k > 300 * (def.sub + 1)) { T.hp = 0; s.effects.push({ kind: 'puff', x: T.x, y: T.y, t: 0 }); return false; }
        const hurt = p.hp < lastHp; lastHp = p.hp; if (hurt && level < 4) level++;
        if (def.sub === 0) {
          if (--wait > 0) return true;
          let tg = null; for (let n = 0; n < 3 && !tg; n++) { row = (row + 1) % 3; for (let cx = 0; cx <= 5 && !tg; cx++) { const e = H.at(s, cx, row); if (e && e.owner !== 'player' && e.kind !== 'coil') tg = e; } }
          if (!tg) { wait = 1; return true; }
          s.events.push({ type: 'sound', id: 0xB6, game: 'bn3' }); wait = [60, 35, 30, 25, 20][level];
          const sp = [4, 5, 0x5B6DB / 65536, 0x6AAAA / 65536, 8][level], f = { kind: 'bfx', key: 'bn3:10:28', seq: 's0', x: tg.x, y: tg.y, z: 5, t: 0, life: 1e6 }; let px = tg.x * 40, m = 0;
          s.effects.push(f);
          add({ step: () => { // t3 0x49 (0x80DF124): 0x24 frames, then its hit turns on and it flies on down the row at the record's speed; the first hit (or one on it) ends it
            if (++m < 0x24) return true;
            if (m === 0x24) f.seq = 's1'; else { px += sp; f.x = px / 40; }
            const c = Math.round(px / 40); if (c > 5) { f.life = 0; return false; }
            const e = H.at(s, c, tg.y); if (e && e.owner !== 'player') { H.hitEnemy(s, e, damage, { element, chip: true }); f.life = 0; return false; }
            return true; } });
        } else {
          if (cool > 0) { cool--; return true; }
          if (hurt && p.hp > 0 && p.hp <= p.maxHp >> 2) { p.hp = Math.min(p.maxHp, p.hp + 500); s.events.push({ type: 'heal', amount: 500 }, { type: 'sound', id: 0x72, game: 'bn3' }); s.effects.push({ kind: 'heal', x: p.x, y: p.y, t: 0 }); cool = 0x3C; }
        }
        return true;
      });
      return;
    }
    case 'prism': { // BN3 family 0x30 (0x80B3D1E): animation 0x22; 7 frames, sound 0x77, a prism thrown (t3 0x4F, 0x80DFE74; sprite
      // 0x0C/0x2F) at 4 px a frame to 3 panels ahead; it lands with sound 0x7E and a flash, and stands there (t3 0x4E, 0x80DFBE4;
      // sprite 0x0C/0x2A) if the panel is floor (0x800BF4A). It never breaks and stays 0x168 frames; whatever damage hits it in a
      // frame (collision +0x18, summed into +0x64) is dealt the next frame to the 8 panels round it (0x80DFDDC: list 0x80AF568[16],
      // panels of the enemy side, 0x1020E01 region 1, modifier 3). MegaMan cools down 0x3C after his animation.
      const X = x0 + 3, y = y0;
      fn((h, add) => {
        if (h.t === 7) { s.events.push({ type: 'sound', id: 0x77, game: 'bn3' }); s.effects.push({ kind: 'bfx', key: 'bn3:c:2f', seq: 's0', x: x0, y, z: 48, vx: 4, t: 0, life: 30 }); }
        if (h.t < 7 + 30) return true;
        s.events.push({ type: 'sound', id: 0x7E, game: 'bn3' }); s.effects.push({ kind: 'flash', t: 0, life: 0xF });
        if (X > 5 || !H.standable(s, X, y) || H.at(s, X, y)) { s.effects.push({ kind: 'puff', x: Math.min(X, 5), y, t: 0 }); return false; }
        const P = { id: s.nextId++, kind: 'coil', family: 'Prism', name: 'Prism', owner: 'player', sprite: 'bn3:c:2a', palette: 0, flip: false, x: X, y, drawX: X, drawY: y, hp: 0xFFFF, maxHp: 0xFFFF, noHp: true, life: 1e9, anim: 's0', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, z: 0, cycle: 0 };
        s.enemies.push(P); let k = 0;
        add({ step: () => {
          if (!s.enemies.includes(P) || ++k > 0x168) { P.hp = 0; s.effects.push({ kind: 'puff', x: P.x, y: P.y, t: 0 }); return false; }
          if (P.prismDmg > 0) { const d = P.prismDmg; P.prismDmg = 0;
            for (const [dx, dy] of [[0, -1], [0, 1], [1, 0], [-1, 0], [1, -1], [-1, 1], [1, 1], [-1, -1]]) { const cx = P.x + dx, cy = P.y + dy;
              if (cx < 0 || cx > 5 || cy < 0 || cy > 2 || H.sideAt(s, cx, cy) !== 'e' || !H.standable(s, cx, cy)) continue;
              s.effects.push({ kind: 'blast', game: H.game, x: cx, y: cy, t: 0 }); const e = H.at(s, cx, cy); if (e && e.owner !== 'player') H.hitEnemy(s, e, d, { chip: true }); } }
          return true; } });
        return false;
      });
      return;
    }
    case 'plasma': { // BN3 family 0x1B (0x80B2BC4): animation 0x36; a plasma ball (t3 0x20, 0x80D947E; sprite 0x04/0x23, palette sub,
      // HP 0x80B2C34[sub] = 10 / 30 / 50) on the panel ahead, sound 0x92; MegaMan cools down 0x20 after his animation. The ball
      // waits 0x28 frames, then record 0x80D9478[sub] (count / interval: 12 / 15, 15 / 12, 22 / 8) times it zaps two panels
      // opposite each other round it (t3 0x1F, 0x80D9378; sprite 0x10/0x07, 0xF frames), sound 0xBC, turning a step each time
      // (0x80BA488: up-down, diagonal, left-right, the other diagonal); then it goes.
      const x = x0 + 1, y = y0;
      if (x > 5 || !H.standable(s, x, y) || H.at(s, x, y)) return;
      s.events.push({ type: 'sound', id: 0x92, game: 'bn3' });
      const [count0, every] = [[12, 15], [15, 12], [22, 8]][def.sub], hp = [10, 30, 50][def.sub];
      const B = { id: s.nextId++, kind: 'coil', family: 'Plasma', name: 'Plasma', owner: 'player', sprite: 'bn3:4:23', palette: def.sub, flip: true, x, y, drawX: x, drawY: y, hp, maxHp: hp, life: 1e9, anim: 's0', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, z: 0, cycle: 0 };
      s.enemies.push(B);
      let wait = 0x28, count = count0, rot = 0; const zaps = [];
      fn(h => {
        for (const Z of zaps) if (Z.t++ < 0xF) { const e = H.at(s, Z.x, Z.y); if (e && e.owner !== 'player' && !Z.hit.has(e.id)) { Z.hit.add(e.id); H.hitEnemy(s, e, damage, { element, chip: true }); } }
        if (B.hp <= 0 || !s.enemies.includes(B)) return zaps.some(Z => Z.t < 0xF);
        if (--wait > 0) return true;
        const [ox, oy] = [[0, -1], [-1, -1], [-1, 0], [-1, 1]][rot];
        for (const sg of [1, -1]) { const zx = B.x + ox * sg, zy = B.y + oy * sg; if (zx < 0 || zx > 5 || zy < 0 || zy > 2) continue;
          zaps.push({ x: zx, y: zy, t: 0, hit: new Set() }); s.effects.push({ kind: 'bfx', key: 'bn3:10:7', seq: 's1', x: zx, y: zy, z: 0, t: 0, life: 0xF }); }
        s.events.push({ type: 'sound', id: 0xBC, game: 'bn3' });
        if (--count <= 0) { B.hp = 0; s.effects.push({ kind: 'puff', x: B.x, y: B.y, t: 0 }); return true; }
        rot = (rot + 1) & 3; wait = every;
        return true;
      });
      return;
    }
    case 'airgust': // BN3 AirSwrd (family 8 sub 8): its slash record (0x80D66BC[8]: region 4, byte 6 = 1) spawns, as it strikes
      // (0x80D680C), an air shot (t3 0x1E, 0x80D9168; r4 0x80 = unseen, 0 damage) on each of the three rows of the slash column,
      // 10 px a frame ahead; the first thing each meets is pushed back a panel
      fn((h, add) => {
        if (h.t < def.release) return true;
        for (const y of [y0 - 1, y0, y0 + 1]) { if (y < 0 || y > 2) continue; let px = (x0 + 1) * 40, cell = x0 + 1;
          add({ step: () => { px += 10; const c = Math.round(px / 40); if (c > 5) return false;
            if (c !== cell) { cell = c; const e = H.at(s, c, y); if (e && e.owner !== 'player') { H.hitEnemy(s, e, 0, { push: true, chip: true, hitFlags: 0 }); return false; } } return true; } }); }
        return false;
      });
      return;
    case 'holechip': { // BN3 families 0x3B (StandOut / Salamndr, 0x80B44C2), 0x3C (WatrLine / Fountain, 0x80B45CA), 0x3D (Ligtning /
      // Bolt, 0x80B468C). Each needs its style's element in MegaMan (+0x17: Heat 2, Aqua 3, Elec 1); without it the chip runs
      // family 0x15 (0x80B2378): a puff 16 px ahead, sound 0xB6, cooldown 0x10.
      const need = { fire: 'fire', aqua: 'aqua', elec: 'elec' }[def.style];
      if (!(s.form?.style && s.form.element === need)) { s.effects.push({ kind: 'puff', x: Math.min(5, x0 + 1), y: y0, t: 0 }); s.events.push({ type: 'sound', id: 0xB6, game: 'bn3' }); p.chip && (p.chip.lock = 0x10); return; }
      const hole = (x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && ['broken', 'hole'].includes(H.panelType(s, x, y));
      if (def.style === 'fire') { // animation 0x3A, a fire on MegaMan's panel (0x80DD51C), sound 0x80; 0xF frames on, for up, down
        // and ahead (0x80B459C): if a hole lies that way (0x80B4A54: panel 0x10000 without floor 0x10), a flame (t3 0xAA, 0x80ECC20;
        // sprite 0x0C/0x38, sound 0x80) from the next panel that way, a panel further every 12 frames while there is floor; each hits
        // its panel. 0x3C frames, then cooldown 0x1E.
        s.events.push({ type: 'sound', id: 0x80, game: 'bn3' }); s.effects.push({ kind: 'bfx', key: 'bn3:c:38', seq: 's0', x: x0, y: y0, z: 0, t: 0, life: 20 });
        fn((h, add) => {
          if (h.t < 0xF) return true;
          for (const [dx, dy] of [[0, -1], [0, 1], [1, 0]]) {
            let x = x0 + dx, y = y0 + dy, found = false; while (x >= 0 && x <= 5 && y >= 0 && y <= 2) { if (hole(x, y)) { found = true; break; } x += dx; y += dy; }
            if (!found) continue;
            let cx = x0 + dx, cy = y0 + dy, k = 0;
            add({ step: () => {
              if (k === 0) { if (cx < 0 || cx > 5 || cy < 0 || cy > 2) return false; s.events.push({ type: 'sound', id: 0x80, game: 'bn3' }); s.effects.push({ kind: 'bfx', key: 'bn3:c:38', seq: 's0', x: cx, y: cy, z: 0, t: 0, life: 16 });
                const e = H.at(s, cx, cy); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true }); }
              if (++k < 12) return true;
              if (!H.standable(s, cx, cy)) return false; cx += dx; cy += dy; k = 0; return true; } });
          }
          return false;
        });
        return;
      }
      if (def.style === 'aqua') { // animation 0x23; on its hit frame (11): a hole ahead (0x10000, nothing 0x3E000010) → a spout (t3 0xAB,
        // 0x80ECDA4; sprite 0x10/0x23, sound 0xB2), then a water line (t3 0xAC, 0x80ECECC; sprite 0x0C/0x16) from the panel past it,
        // a panel every 12 frames to the end of the row, each cracking its panel (sound 0xAE) and hitting it; no hole → a 10-damage
        // hit on the panel ahead (region 1), sound 0x90. Cooldown 0x28.
        fn((h, add) => {
          if (h.t < 11) return true;
          const hx = x0 + 1;
          if (!hole(hx, y0) || H.at(s, hx, y0)) { s.events.push({ type: 'sound', id: 0x90, game: 'bn3' }); const e = hx <= 5 && H.at(s, hx, y0); if (e && e.owner !== 'player') H.hitEnemy(s, e, 10, { element, chip: true }); return false; }
          s.events.push({ type: 'sound', id: 0xB2, game: 'bn3' }); s.effects.push({ kind: 'bfx', key: 'bn3:10:23', seq: 's0', x: hx, y: y0, z: 0, t: 0, life: 30 });
          let cx = hx + 1, k = -10;
          add({ step: () => {
            if (k === 0) { if (cx > 5) return false; s.events.push({ type: 'sound', id: 0xAE, game: 'bn3' }); s.effects.push({ kind: 'bfx', key: 'bn3:c:16', seq: 's0', x: cx, y: y0, z: 0, t: 0, life: 16, flip: true });
              H.crackPanel(s, cx, y0); const e = H.at(s, cx, y0); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true }); }
            if (++k < 12) return true; cx++; k = 0; return true; } });
          return false;
        });
        return;
      }
      // Elec: animation 0x3A, sound 0xC5, a flash; after 10 frames, every 4 frames the next column (from column 1 of MegaMan's side,
      // 0x80B4700) gets a bolt (t3 0xAD, 0x80ED05C; sprite 0x14/0x0E, sound 0xBB) on each panel holding an object (0xE000000), hitting
      // the panels round it (region 0x10); then cooldown 0x14.
      s.events.push({ type: 'sound', id: 0xC5, game: 'bn3' }); s.effects.push({ kind: 'flash', t: 0, life: 0xF });
      let col = -1;
      fn(h => {
        if (h.t < 10 || (h.t - 10) % 4) return true;
        if (++col > 5) return false;
        for (const y of [2, 1, 0]) {
          const o = s.enemies.find(o => o.hp > 0 && o.kind === 'coil' && o.x === col && o.y === y); if (!o) continue;
          s.events.push({ type: 'sound', id: 0xBB, game: 'bn3' }); s.effects.push({ kind: 'bfx', key: 'bn3:14:e', seq: 's0', x: col, y, z: 0, t: 0, life: 20 });
          for (const [dx, dy] of H.REGIONS[16]) { const e = H.at(s, col + dx, y + dy); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true }); }
        }
        return true;
      });
      return;
    }
    case 'fireratn': { // BN3 family 0x1D sub 4 (0x80B2D44): on animation 0x23's hit frame a fire rat (t3 0x24, 0x80DA030; sprite 0x0C/0x20,
      // HP 0xC8, record 0x80DA028: a column per 4 frames, a row per 2) sits on the panel ahead, sound 0xB0. It waits until a fire hit
      // reaches it (collision +0x1E) or its panel carries flag 0x1000 (taken as lava), then runs like Ratton — down the row, turning
      // once toward an enemy in a column (0x80DA27C) — and blows up on the first thing it hits (sound 0x76); off the floor it is gone.
      fn((h, add) => {
        if (h.t < def.release) return true;
        const x = x0 + 1, y = y0;
        s.events.push({ type: 'sound', id: 0xB0, game: 'bn3' });
        if (x > 5 || !H.standable(s, x, y) || H.at(s, x, y)) return false;
        const O = { id: s.nextId++, kind: 'coil', family: 'FireRatn', name: 'FireRatn', owner: 'player', sprite: 'bn3:c:20', palette: 0, flip: false, x, y, drawX: x, drawY: y, hp: 0xC8, maxHp: 0xC8, life: 1e9, anim: 's0', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, z: 0, cycle: 0 };
        s.enemies.push(O);
        let run = false, dy = 0, k = 0, turned = false;
        add({ step: () => {
          if (O.hp <= 0 || !s.enemies.includes(O)) return false;
          if (!run) { if (O.lit || H.panelType(s, O.x, O.y) === 'lava') { run = true; O.anim = 's1'; } return true; }
          const e = s.enemies.find(o => o !== O && o.hp > 0 && o.owner !== 'player' && o.x === O.x && o.y === O.y);
          if (e) { H.hitEnemy(s, e, damage, { element, chip: true }); s.events.push({ type: 'sound', id: 0x76, game: 'bn3' }); s.effects.push({ kind: 'blast', game: H.game, x: O.x, y: O.y, t: 0 }); O.hp = 0; return false; }
          if (++k < (dy ? 2 : 4)) return true; k = 0;
          if (!dy) { O.x++; if (!turned) { const foe = H.foesOf(s).find(o => o.x === O.x && o.y !== O.y); if (foe) { dy = Math.sign(foe.y - O.y); turned = true; } } }
          else O.y += dy;
          if (O.x > 5 || O.y < 0 || O.y > 2 || !H.standable(s, O.x, O.y)) { O.hp = 0; s.effects.push({ kind: 'puff', x: Math.min(O.x, 5), y: Math.max(0, Math.min(2, O.y)), t: 0 }); return false; }
          O.drawX = O.x; O.drawY = O.y; return true; } });
        return false;
      });
      return;
    }
    case 'needles': { // BN2 family 23 (0x8087778): arm 0x0C/0x15 on; after 0x18 frames, def.count volleys (0x80877D8: 2 / 3 / 4, Trident 3)
      // 20 frames apart (0x8087871), sound 0x7D each: a needle (t3 0x24, 0x80A9C58; record 3, Trident's spear record 4: sprite
      // 0x0C/0x15, a panel every 4 frames) from the panel ahead down the row, ending on its first hit.
      let n = 0;
      fn((h, add) => {
        if (h.t < 0x18 || (h.t - 0x18) % 20) return true;
        s.events.push({ type: 'sound', id: 0x7D, game: 'bn2' });
        let x = x0 + 1, k = 0; const f = { kind: 'bfx', key: 'bn2:c:15', seq: def.seq || 's3', x, y: y0, z: 24, t: 0, life: 1e6, flip: true };
        s.effects.push(f);
        add({ step: () => { if (x > 5) { f.life = 0; return false; }
          const e = H.at(s, x, y0); if (e && e.owner !== 'player') { H.hitEnemy(s, e, damage, { element, chip: true }); spark2(s, H.rng, x, y0, 8, 3); f.life = 0; return false; }
          if (++k >= 4) { k = 0; x++; f.x = x; } return true; } });
        return ++n < def.count;
      });
      return;
    }
    case 'elemball': { // BN2 family 25 (0x808788E): animation 0x30; a ball (t3 0x1C, 0x80A8A9C; sprite 0x10/0x1A, palette sub) from the panel
      // ahead, 0x18 px up; MegaMan waits 0x41. The ball drifts ahead 0x9999 (0.6 px) a frame, bobbing 6 px (0x8004A6C sine); every
      // hit on it adds that damage to its power (0x80A8D1C, at most 999, sound 0x6F); touching an enemy it pops (0x80A8CE0) for its
      // power; it leaves at the field's end.
      const x = x0 + 1; if (x > 5) return;
      const O = { id: s.nextId++, kind: 'coil', family: 'ElemBall', name: chip.name, owner: 'player', sprite: 'bn2:10:1a', palette: def.sub, flip: true, x, y: y0, drawX: x, drawY: y0, hp: 1, maxHp: 1, noHp: true, life: 1e9, anim: 's0', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, z: 0x18, cycle: 0, power: damage, showPower: true };
      s.enemies.push(O); let bx = x * 40, k = 0;
      // Logged from the game: it stays in front of him while he holds his hands out (64 frames), then drifts. Popping, it hits every enemy
      // on the field for its power, with a burst on the other enemy-area panels in random order (heat, aqua) or on the ball alone (elec).
      fn((h) => {
        if (!s.enemies.includes(O) || O.hp <= 0) return false;
        if (h.t === 64) { O.anim = 's1'; O.animT = 0; }
        if (h.t >= 64) bx += 0x9999 / 65536; O.drawX = bx / 40; O.z = 0x18 + 6 * Math.sin((k += 2) * Math.PI / 128); const c = Math.round(bx / 40);
        if (c > 5) { O.hp = 0; return false; }
        const e = s.enemies.find(o => o.hp > 0 && o.owner !== 'player' && o.x === c && o.y === O.y);
        if (e) { const [ck, cs, cl, ok, os, ol] = [['bn2:c:8', 's0', 24, 'bn2:c:8', 's1', 8], ['bn2:14:14', 's0', 6], ['bn2:c:7', 's0', 34, 'bn2:c:7', 's1', 6]][def.sub];
          for (const o of H.foesOf(s)) H.hitEnemy(s, o, O.power, { element, chip: true });
          fx('bn2:10:1a', 's2', bx / 40, O.y, 2, { z: O.z, pal: def.sub }); fx(ck, cs, bx / 40, O.y, cl);
          if (ok) { const L = [0, 1, 2, 3, 4, 5].flatMap(cx => [0, 1, 2].map(cy => [cx, cy])).filter(([cx, cy]) => H.sideAt(s, cx, cy) === 'e' && !(cx === c && cy === O.y));
            for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(H.rng(s) * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
            L.forEach(([cx, cy], i) => fx(ok, os, cx, cy, ol, { t: -[0, 4, 6, 9, 13, 15, 18][i % 7] })); }
          s.events.push({ type: 'sound', id: 0xAE, game: 'bn2' }); O.hp = 0; return false; }
        O.x = c; return true;
      });
      return;
    }
    case 'whirl': { // BN2 family 36 (0x8088138): 7 frames, sound 0x77, a ball (t3 0x60, 0x80B1FB4; sprite 0x0C/0x27) thrown 3 panels ahead
      // (0x2C000 a frame, 44 frames). On a floor panel it becomes a whirlpool (t3 0x5C, 0x80B1018; sprite 0x10/0x35, record
      // 0x80B100C[sub + 1]: Whirlpl 120 frames, Blckhole 240, palette 0 / 1), sound 0x11C. Its hits are type 0x14 (flag 0x100000),
      // which the receiver turns into +200 damage (0x80833A8) — the "kills weak enemies" part. MegaMan cools down 0x3C.
      const X = x0 + 3, y = y0;
      fn((h, add) => {
        if (h.t === 7) { s.events.push({ type: 'sound', id: 0x77, game: 'bn2' }); s.effects.push({ kind: 'bfx', key: 'bn2:c:27', seq: 's0', x: x0, y, z: 48, vx: 0x2C000 / 65536, t: 0, life: 44 }); }
        if (h.t < 7 + 44) return true;
        if (X > 5 || !H.standable(s, X, y)) { s.effects.push({ kind: 'puff', x: Math.min(X, 5), y, t: 0 }); return false; }
        s.events.push({ type: 'sound', id: 0x11C, game: 'bn2' });
        const life = def.sub ? 240 : 120; fx('bn2:10:35', 's0', X, y, 12, { pal: def.sub }); fx('bn2:10:35', 's1', X, y, life - 12, { t: -12, pal: def.sub });
        let k = 0, inside = new Set();
        add({ step: () => { if (++k > life) return false;
          const e = H.at(s, X, y), now = new Set();
          if (e && e.owner !== 'player') { now.add(e.id); if (!inside.has(e.id)) H.hitEnemy(s, e, damage + 200, { element, chip: true }); }
          inside = now; return true; } });
        return false;
      });
      return;
    }
    case 'bn2style': { // BN2 families 46 (BgRedWav, 0x8088754), 47 (FreezBom, 0x80887EE), 48 (Sparker, 0x80888B0): each needs MegaMan's
      // style element (+0x68→+5: Heat 2, Aqua 3, Elec 1). Without it the chip state is set to 0x30 and ends; the app shows a puff.
      if (!(s.form?.style && s.form.element === def.style)) { fx('bn2:14:1', 's1', x0, y0, 16, { dx: 4, z: 44, vz: 1 }); p.anim = 'idle'; p.animT = 0; if (p.chip) p.chip.lock = 0x10; return; } // no pose, only the puff
      if (def.style === 'fire') { // BgRedWav: animation 0x25; on its hit frame, sound 0xB0 and a lava wave (t3 0x89, 0x80B7C1C) in each
        // row one panel ahead (animation 0x25's hit frame is frame 11). Each wave piece (sprite 0x0C/0x35, sound 0xB3) only starts on a
        // floor panel (flag 0x10), keeps its panel live for 20 frames (record 0x80B7CE0) and then starts the next piece a panel on;
        // a piece that hits something ends its row. MegaMan waits for the animation's end (34 frames), then cools down 0x50.
        fn((h, add) => {
          if (h.t < def.release) return true;
          s.events.push({ type: 'sound', id: 0xB0, game: 'bn2' });
          for (const y of [0, 1, 2]) { let x = x0 + 1, k = 0;
            add({ step: () => {
              if (k === 0) { if (x > 5 || ['hole', 'broken'].includes(H.panelType(s, x, y))) return false;
                s.events.push({ type: 'sound', id: 0xB3, game: 'bn2' }); s.effects.push({ kind: 'bfx', key: 'bn2:c:35', seq: 's0', x, y, z: 0, t: 0, life: 20, flip: true }); }
              const e = H.at(s, x, y); if (e && e.owner !== 'player') { H.hitEnemy(s, e, damage, { element, chip: true }); return false; } // a hit clears the piece's region (0x80840AA), so no next piece (0x80B7D58)
              if (++k >= 20) { k = 0; x++; } return true; } }); }
          return false;
        });
        return;
      }
      if (def.style === 'aqua') { // FreezBom: animation 0x0B, 7 frames, sound 0x77, an ice bomb (t3 0x8A, 0x80B7DC0; sprite 0x0C/0x36)
        // thrown 3 panels ahead (0x2C000 a frame). On a floor landing it marks its area (record 0x80B7DBC: region 8), sound 0x9C,
        // and 11 frames later its hit region opens on that area (plus, as MagBomb) with hit flags 0x80000010: freeze (status 0x800,
        // 0xF0 frames, 0x808306C); otherwise a splash. MegaMan cools down 0x3C.
        const X = x0 + 3, y = y0, area = H.REGIONS[9];
        fn((h, add) => {
          if (h.t === 7) { s.events.push({ type: 'sound', id: 0x77, game: 'bn2' }); s.effects.push({ kind: 'bfx', key: 'bn2:c:36', seq: 's0', x: x0, y, z: 48, vx: 0x2C000 / 65536, t: 0, life: 44 }); }
          if (h.t < 7 + 44) return true;
          if (X > 5 || ['hole', 'broken'].includes(H.panelType(s, X, y))) { s.effects.push({ kind: 'puff', x: Math.min(X, 5), y, t: 0 }); return false; }
          s.events.push({ type: 'sound', id: 0x9C, game: 'bn2' });
          for (const [dx, dy] of area) if (X + dx <= 5 && y + dy >= 0 && y + dy <= 2) s.effects.push({ kind: 'panelflash', x: X + dx, y: y + dy, life: 11, period: 4, on: 2 });
          let k = 0;
          add({ step: () => { if (++k < 11) return true;
            for (const [dx, dy] of area) { const e = H.at(s, X + dx, y + dy); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true, frozen: 0xF0 }); }
            return false; } });
          return false;
        });
        return;
      }
      // Sparker: while the chip button is held, every 2 frames MegaMan gives 1 HP (+0x24) to the chip's power (+0x32), down to 1 HP;
      // on release, animation 0x36 and on its hit frame (frame 1) a hit object (t3 7, 0x80A663E) on MegaMan's panel, region 0x0E
      // (3×3 round him), no status (flags entry 1), sound 0xBB. He cools down 0x1E.
      let charge = 0, fired = false;
      fn((h) => {
        if (fired === false) { if (s.chipHeld) { if (h.t % 2 === 1 && p.hp - 1 > 0) { p.hp--; charge++; } return true; } fired = h.t; }
        if (h.t - fired < def.release) return true;
        s.events.push({ type: 'sound', id: 0xBB, game: 'bn2' }); s.effects.push({ kind: 'bfx', key: 'bn2:c:37', seq: 's0', x: x0, y: y0, z: 0, t: 0, life: 20 });
        for (const [dx, dy] of H.REGIONS[15]) { const e = H.at(s, x0 + dx, y0 + dy); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage + charge, { element, chip: true }); }
        if (p.state === 'chip' && p.chip) p.chip.lock = p.stateT + 0x1E;
        return false;
      });
      return;
    }
    case 'mindbndr': { // BN2 family 44 (0x80885F8): the buster animation; on its hit frame sound 0x6E and a buster-type shot (0x80A5C8C,
      // record 5, 0x80A5B90: a panel a frame, hit flags 0x80008000) along the row; an enemy it hits is confused for 0xB4 frames
      // (flag 0x8000, 0x8085CB4). Cooldown: the buster table (0x80893D4) then 10.
      fn((h) => {
        if (h.t < def.release + 4) return true; // the hit lands 7 frames after the button in the game
        s.events.push({ type: 'sound', id: 0x6E, game: 'bn2' });
        const e = H.rowTarget(s, x0, y0);
        if (e) { fx('bn2:14:2', 's6', e.x, e.y, 15, { z: 16 }); H.hitEnemy(s, e, damage, { element, chip: true }); if (e.hp > 0 && e.kind !== 'coil') e.confused = Math.max(e.confused || 0, def.confuse); }
        return false;
      });
      return;
    }
    case 'lineout': { // BN2 family 13 sub 28 → special type 8 (0x80C3AAC): after 0x41 frames of the name, sound 0x92 and a digger (t3 0x32,
      // 0x80AB8F4; sprite 0x04/0x16, HP 40) on the panel ahead, which must be free floor (0x8008D46) or it breaks. It hits its own
      // panel as it lands, turns (animation 1, 0x2D frames; animation 2), jumps (sound 0xF3, 8 px a frame for 0x14 frames) and
      // comes down on the first enemy-area panel of its row (0x80ABD96). Then along the row, panel by panel: 0x1E frames under its
      // marker, then either a drop from 0xA0 at 8 px a frame or a pop-up from below; each touch hits the panel and, over free
      // floor, bursts and breaks it (0x800859C clears the floor flag; sound 0xF4 / 0x95). Past the field's edge it is gone.
      const x = x0 + 1, y = y0;
      if (x > 5 || !H.standable(s, x, y) || H.at(s, x, y)) { s.effects.push({ kind: 'puff', x: Math.min(x, 5), y, t: 0 }); return; }
      const D = { id: s.nextId++, kind: 'coil', family: 'LineOut', name: 'LineOut', owner: 'player', sprite: 'bn2:4:16', palette: 0, flip: true, x, y, drawX: x, drawY: y, hp: 40, maxHp: 40, life: 1e9, anim: 's1', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, z: 0, cycle: 0 };
      s.enemies.push(D); s.events.push({ type: 'sound', id: 0x92, game: 'bn2' });
      const touch = (tx, snd) => { const e = H.at(s, tx, y); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true });
        if (H.standable(s, tx, y) && !H.at(s, tx, y)) { s.effects.push({ kind: 'blast', game: H.game, x: tx, y, t: 0 }); H.breakPanel(s, tx, y); s.events.push({ type: 'sound', id: snd, game: 'bn2' }); } };
      touch(x, 0xF4);
      let first = -1; for (let cx = x + 1; cx <= 5; cx++) if (H.sideAt(s, cx, y) === 'e') { first = cx; break; }
      const plan = []; let T = 0x2D + 6 + 0x14;
      if (first >= 0) for (let cx = first, k = 0; cx <= 5; cx++, k++) { if (k % 2 === 0) { T += 0x1E + 0x14; plan.push([T, cx, 0xF4, 'fall']); } else { T += 0x1E; plan.push([T, cx, 0x95, 'pop']); T += 0x14; } }
      const end = (plan.length ? plan[plan.length - 1][0] : 0x2D + 6) + 0x14;
      fn((h) => {
        if (!s.enemies.includes(D) || D.hp <= 0) return false;
        const t = h.t;
        if (t === 0x2D) D.anim = 's2';
        if (t === 0x2D + 6) { D.anim = 's3'; s.events.push({ type: 'sound', id: 0xF3, game: 'bn2' }); s.effects.push({ kind: 'bfx', key: 'bn2:4:16', seq: 's3', x: D.x, y, z: 0, vz: 8, t: 0, life: 0x14, flip: true }); D.hidden = true; D.x = -9; D.drawX = -9; }
        for (const [at, cx, snd, how] of plan) {
          if (t === at - (how === 'fall' ? 0x14 + 0x1E : 0x1E)) s.effects.push({ kind: 'panelflash', x: cx, y, life: 0x1E, period: 4, on: 2 });
          if (how === 'fall' && t === at - 0x14) s.effects.push({ kind: 'bfx', key: 'bn2:4:16', seq: 's4', x: cx, y, z: 0xA0, vz: -8, t: 0, life: 0x14, flip: true });
          if (t === at) { touch(cx, snd); if (how === 'pop') s.effects.push({ kind: 'bfx', key: 'bn2:4:16', seq: 's3', x: cx, y, z: 0, vz: 8, t: 0, life: 0x14, flip: true }); }
        }
        if (t >= end) { D.hp = 0; return false; }
        return true;
      });
      return;
    }
    case 'satelit': { // BN2 family 13 sub 29–31 → special type 9 (0x80C3B94): after 0x41 frames of the name, sound 0x92 and a satellite
      // (t3 0x33, 0x80ABDE0; sprite 0x04/0x19, palette by level, HP 50 / 80 / 120) from the panel ahead, sound 0xBB. Records 0x808C9A8:
      // it flies forward 1.5 / 2.2 / 3 px a frame while swinging a row up and down (sine, period 53 / 36 / 26 frames, random start
      // side), hitting each panel it enters; leaving the field ends it. Meeting an obstacle (panel flag 0x8000000: rocks, cubes) it
      // circles it instead (a panel out, 2.4 / 3.3 / 4.5° a frame) for 300 frames, hitting as it goes, then bursts.
      const lv = def.sub, speed = [1.5, 0x23333 / 0x10000, 3][lv] / 40, per = [0x4D487, 0x71C71, 0x9D89D][lv] / 0x1000000, spin = [0x1B4E8, 0x253C8, 0x33333][lv] / 0x1000000;
      const hp0 = [50, 80, 120][lv];
      const S = { id: s.nextId++, kind: 'coil', family: 'Satelit', lively: true, name: 'Satelit', owner: 'player', sprite: 'bn2:4:19', palette: lv, flip: true, x: x0 + 1, y: y0, drawX: x0 + 1, drawY: y0, hp: hp0, maxHp: hp0, life: 1e9, anim: 's0', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, z: 0, cycle: 0, passable: true };
      s.enemies.push(S); s.events.push({ type: 'sound', id: 0x92, game: 'bn2' }); s.events.push({ type: 'sound', id: 0xBB, game: 'bn2' });
      let fx = x0 + 1, ph = H.rng(s) < 0.5 ? 0 : 0.5, orbit = null, cell = null;
      const enter = (cx, cy) => { const k = cx + ',' + cy; if (k === cell) return; cell = k; S.x = cx; S.y = cy;
        const e = s.enemies.find(o => o !== S && o.hp > 0 && o.owner !== 'player' && o.x === cx && o.y === cy && o.kind !== 'coil'); if (e) H.hitEnemy(s, e, damage, { element, chip: true }); };
      const obstacle = (cx, cy) => s.enemies.some(o => o !== S && o.hp > 0 && (o.kind === 'coil' || o.family === 'Rock' || o.family === 'Cube') && o.x === cx && o.y === cy) || (s.objects || []).some(o => o.x === cx && o.y === cy);
      fn(() => {
        if (!s.enemies.includes(S) || S.hp <= 0) return false;
        if (orbit) { orbit.a += spin; const ox = orbit.x + Math.cos(orbit.a * 2 * Math.PI), oy = orbit.y + Math.sin(orbit.a * 2 * Math.PI); S.drawX = ox; S.drawY = oy;
          const cx = Math.round(ox), cy = Math.round(oy); if (cx >= 0 && cx <= 5 && cy >= 0 && cy <= 2 && !obstacle(cx, cy)) enter(cx, cy);
          if (--orbit.left <= 0) { S.hp = 0; s.events.push({ type: 'sound', id: 0x76, game: 'bn2' }); s.effects.push({ kind: 'blast', game: H.game, x: S.x, y: S.y, t: 0 }); return false; } return true; }
        ph = (ph + per) % 1; fx += speed; const fy = 1 + Math.sin(ph * 2 * Math.PI);
        S.drawX = fx; S.drawY = fy;
        if (fx > 5.5 + 152 / 40 - 3) { S.hp = 0; return false; }
        const cx = Math.round(fx), cy = Math.max(0, Math.min(2, Math.round(fy)));
        if (cx > 5) return true;
        if (obstacle(cx, cy)) { orbit = { x: cx, y: cy, a: Math.atan2(fy - cy, fx - cx) / (2 * Math.PI), left: 300 }; return true; }
        enter(cx, cy); return true;
      });
      return;
    }
    case 'cloud': { // BN2 family 13 sub 49–51 → special type 29 (0x80C5458): after the name, a cloud (t3 0x52, 0x80AF658; sprite 0x10/0x02 drawn
      // mirrored, side ^ 1 to 0x800252A, as LineOut's digger, the satellite and the dragon;
      // 0x38 px up) from the panel ahead drifts forward 4 px a frame until it is over the first enemy-area column with someone in
      // it (0x80AF95E; flag 0x400000), or leaves. There it turns (animation 1), starts raining and, for 0x12C frames, moves up and
      // down the column (records 0x80AF640: 0.3 / 0.4 / 0.6 px a frame, turning every 80 / 60 / 40 frames or at the field's edge),
      // hitting the panel under it each time it reaches a new row; rain sound 0x9B every 15 frames.
      const lv = def.sub, [turn, vy] = [[80, 0x4CCC], [60, 0x6666], [40, 0x9999]][lv];
      const C = { id: s.nextId++, kind: 'coil', family: 'Cloud', lively: true, intro: ['s1', 13], name: 'Cloud', owner: 'player', sprite: 'bn2:10:2', palette: 0, flip: true, x: x0 + 1, y: y0, drawX: x0 + 1, drawY: y0, hp: 1, maxHp: 1, noHp: true, life: 1e9, anim: 's0', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, z: 0x38, cycle: 0, intangible: true };
      s.enemies.push(C); s.events.push({ type: 'sound', id: 0x92, game: 'bn2' });
      let fx = x0 + 1, fy = y0, dir = 1, rain = -1, k = 0, flip = turn, row = -1, drops = null;
      const column = (cx) => cx >= 0 && cx <= 5 && [0, 1, 2].some(cy => H.sideAt(s, cx, cy) === 'e') && s.enemies.some(o => o.hp > 0 && o.owner !== 'player' && o.kind !== 'coil' && o.x === cx);
      fn(() => {
        if (!s.enemies.includes(C)) return false;
        if (rain < 0) { fx += 4 / 40; C.drawX = fx; if (fx > 5.5) { C.hp = 0; return false; }
          if (++k % 10 === 0) { const cx = Math.round(fx); if (column(cx)) { fx = cx; C.x = cx; C.drawX = cx; rain = 0; C.intro = null; C.anim = 's2'; C.animT = 0; drops = { kind: 'bfx', key: 'bn2:10:3', seq: 's0', x: cx, y: C.y, z: 0x20, t: 0, life: 0x12C, flip: true }; s.effects.push(drops); } } return true; }
        rain++;
        if (rain % 15 === 0) s.events.push({ type: 'sound', id: 0x9B, game: 'bn2' });
        if (--flip <= 0 || (fy + dir * 0.5 > 2.5 || fy + dir * 0.5 < -0.5)) { if (flip <= 0) flip = turn; if (fy + dir > 2.49 || fy + dir < -0.49) dir = -dir; }
        fy = Math.max(0, Math.min(2, fy + dir * vy / 0x10000 / 24)); C.drawY = fy; drops.y = fy;
        const cy = Math.round(fy); if (cy !== row) { row = cy; C.y = cy; const e = H.at(s, C.x, cy); if (e && e.owner !== 'player') { spark2(s, H.rng, C.x, cy, 3, 12); H.hitEnemy(s, e, damage, { element, chip: true }); } }
        if (rain >= 0x12C) { C.hp = 0; return false; }
        return true;
      });
      return;
    }
    case 'sensor': { // BN2 family 13 sub 64 / 65 → special type 43 (0x80C65A8): after the name, a sensor (t3 0x7D, 0x80B6214; sprite 0x0C/0x32,
      // HP 30, sound 0x93) on the panel ahead, which must be free floor (0x8008D46). Its beam shows every 0x18 frames; it watches its
      // line (FrntSnsr: straight ahead; DblSnsr: both diagonals ahead, 0x80B6404) and when an enemy is on it (mask 0x1A400000),
      // 8 frames later it blows up (sound 0x76) and sends a blast (t3 0x7F, 0x80B6598; sprite 0x14/0x00) down each line, a panel
      // every 8 frames (its animation), hitting each panel. It waits at most 0xBB8 frames.
      const x = x0 + 1, y = y0, lines = def.sub ? [-1, 1] : [0];
      if (x > 5 || !H.standable(s, x, y) || H.at(s, x, y)) { s.effects.push({ kind: 'puff', x: Math.min(x, 5), y, t: 0 }); return; }
      const N = { id: s.nextId++, kind: 'coil', family: 'Sensor', lively: true, intro: ['s1', 14], name: def.sub ? 'DblSnsr' : 'FrntSnsr', owner: 'player', sprite: 'bn2:c:32', palette: 0, flip: false, x, y, drawX: x, drawY: y, hp: 30, maxHp: 30, life: 1e9, anim: 's0', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, z: 0, cycle: 0 };
      s.enemies.push(N); s.events.push({ type: 'sound', id: 0x93, game: 'bn2' });
      const sees = () => lines.some(dy => { for (let cx = x + 1, cy = y + dy; cx <= 5 && cy >= 0 && cy <= 2; cx++, cy += dy) if (s.enemies.some(o => o.hp > 0 && o.owner !== 'player' && o.kind !== 'coil' && o.x === cx && o.y === cy)) return true; return false; });
      let fire = -1;
      fn((h, add) => {
        if (!s.enemies.includes(N) || N.hp <= 0) return false;
        if (h.t && h.t % 0x18 === 0) for (const dy of lines) if (!dy) fx('bn2:c:33', 's0', x, y, 15); // its beam (straight ahead only; the diagonal one isn't drawn)
        if (fire < 0) { if (h.t >= 0xBB8) { N.hp = 0; return false; } if (sees()) fire = h.t + 8; return true; }
        if (h.t < fire) return true;
        N.hp = 0; s.events.push({ type: 'sound', id: 0x76, game: 'bn2' }); s.effects.push({ kind: 'blast', game: H.game, x, y, t: 0 });
        for (const dy of lines) { let cx = x + 1, cy = y + dy, m = 0;
          add({ step: () => { if (m++ % 8) return true; if (cx > 5 || cy < 0 || cy > 2) return false;
            s.events.push({ type: 'sound', id: 0x76, game: 'bn2' }); s.effects.push({ kind: 'bfx', key: 'bn2:14:0', seq: 's1', x: cx, y: cy, z: 0, t: 0, life: 24, flip: true });
            const e = H.at(s, cx, cy); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true });
            cx++; cy += dy; return true; } }); }
        return false;
      });
      return;
    }
    case 'lavadrag': { // BN2 family 13 sub 82 → special type 62 (0x80C7DD0), all inside the time stop. MegaMan is out of sight; 0x1E frames
      // in, a lava gate (t3 0x98, sprite 0x0C/0x0E, sound 0x78) falls 32 frames onto the panel ahead. Only over a hole with nothing on it
      // (0x8008D46, mask 0x3E100010) does the dragon (t1 0x58, 0x80A4F24; sprite 0x04/0x27) rise; on floor the gate breaks (effect 0x35,
      // sound 0x112) and time runs again. The dragon: animation 1 for 0x28 frames, 2 for 7, then it breathes (animation 3, sprite 0x10/0x62,
      // sound 0x82 every 15 frames) for 0x5A. As it starts, every floor panel ahead with someone on it lights up for 0x1E frames, then a
      // pillar (t3 0x97 record 3: sprite 0x10/0x19, sound 0x80) rises 6 frames, hits, stands 60 and closes. Animations 4 and 5, 0x1E, done.
      // Every frame count is logged from the running game (over a hole and over floor).
      const X = x0 + 1, y = y0, D = 62, roar = D + 0x28 + 7;
      let up = false, pillars = [];
      p.away = true;
      return (t) => {
        if (t === 30) { s.events.push({ type: 'sound', id: 0x78, game: 'bn2' }); fx('bn2:c:e', 's0', X, y, 32, { z: 256, vz: -8 }); }
        if (t === D) {
          up = X <= 5 && ['broken', 'hole'].includes(H.panelType(s, X, y)) && !H.at(s, X, y);
          if (!up) { fx('bn2:14:c', 's0', X, y, 8); s.events.push({ type: 'sound', id: 0x112, game: 'bn2' }); }
          else { s.events.push({ type: 'sound', id: 0x92, game: 'bn2' }); fx('bn2:10:61', 's0', X, y, 0x28); let at0 = 0; for (const [seq, n] of [['s1', 40], ['s2', 7], ['s3', 92], ['s4', 46], ['s5', 12]]) { fx('bn2:4:27', seq, X, y, n, { t: -at0 }); at0 += n; } fx('bn2:10:62', 's0', X, y, 90, { t: -(roar + 2 - D) }); }
        }
        if (!up) { if (t >= D + 0x1E) p.away = false; return t < D + 0x1E; }
        if (t >= roar && t < roar + 0x5A && (t - roar) % 15 === 0) s.events.push({ type: 'sound', id: 0x82, game: 'bn2' });
        if (t === roar + 2) for (let cx = X + 1; cx <= 5; cx++) for (const cy of [0, 1, 2]) { const e = H.standable(s, cx, cy) && H.at(s, cx, cy); if (e && e.owner !== 'player') { pillars.push([cx, cy]); s.effects.push({ kind: 'panelflash', x: cx, y: cy, t: 0, life: 0x1E, period: 4, on: 2 }); } }
        if (t === roar + 0x20) { if (pillars.length) s.events.push({ type: 'sound', id: 0x80, game: 'bn2' }); for (const [cx, cy] of pillars) { fx('bn2:10:19', 's0', cx, cy, 6); fx('bn2:10:19', 's1', cx, cy, 60, { t: -6 }); fx('bn2:10:19', 's0', cx, cy, 6, { t: -66 }); } }
        if (t === roar + 0x27) for (const [cx, cy] of pillars) { const e = H.at(s, cx, cy); if (e && e.owner !== 'player') { spark2(s, H.rng, cx, cy, 2, 16); H.hitEnemy(s, e, damage, { element, chip: true }); } }
        if (t >= D + 197 + 0x1E) { p.away = false; return false; }
        return true;
      };
    }
    case 'bn1tower': { // BN1 family 9 sub 0–2 (0x8057D44): animation 0xF (sound 0x8F); its flag-2 frame (23) sound 0xB4, its flag-1 frame
      // (32) starts the tower (t3 0x10, 0x8070CF4) on MegaMan's panel, aimed at his position. Records 0x8070D9C by level: sound
      // 0x80 / 0xB2 / 0x9C, sprite 0x76 / 0x7B / 0x7D. Each step it moves a panel forward and a row toward MegaMan's current row
      // (0x8070F44), plays animation 0 (3 frames) with its sound and hits its panel (0x80010DA), then waits 12 frames; it stops
      // past the field or over a panel that isn't floor. MegaMan waits for the 53-frame animation, then 0x78.
      // Checked frame by frame against the running game (documentation/audit/2026-12-31-real-game-check.md): it rises for 3 / 20 / 11 frames,
      // hits the frame after, stands 13 with its panel lit, and stops on the first enemy it hits. Leaving a panel it leaves a trail (t4 5,
      // 0x807BCDC, no hitbox): fire burns on for 0x78 frames, water and wood sink. A turn toward MegaMan's row is taken a step late (+0x60).
      const [snd, key, rise, burn, sink] = [[0x80, 'bn1:0:76', 3, 0x78, 3], [0xB2, 'bn1:0:7b', 20, 12, 20], [0x9C, 'bn1:0:7d', 11, 2, 10]][def.sub];
      let x = x0, y = y0, turn = 0, k = -1; const up = [];
      const put = (seq, life, o) => { const f = { kind: 'bfx', key, seq, x, y, z: 0, t: 0, life, flip: true, ...o }; s.effects.push(f); return f; };
      fn((h) => {
        if (h.t === 0) s.events.push({ type: 'sound', id: 0x8F, game: 'bn1' });
        if (h.t === 23) s.events.push({ type: 'sound', id: 0xB4, game: 'bn1' });
        if (h.t < 32) return true;
        const n = ++k % (rise + 13);
        if (n === 0) {
          if (k) { put('s1', burn); put('s2', sink + burn, { t: -burn }); }
          x += 1; y += turn; turn = Math.sign(p.y - y);
          if (x > 5 || y < 0 || y > 2 || ['hole', 'broken'].includes(H.panelType(s, x, y))) return false;
          s.events.push({ type: 'sound', id: snd, game: 'bn1' }); up[0] = put('s0', rise);
        } else if (n === rise) { up[0] = put('s1', 13); up[1] = { kind: 'panelflash', x, y, t: 0, life: 13, period: 13, on: 13 }; s.effects.push(up[1]); }
        else if (n === rise + 1) { const e = H.at(s, x, y); if (e && e.owner !== 'player') { H.hitEnemy(s, e, damage, { element, chip: true }); for (const f of up) f.life = 0; return false; } }
        return true;
      });
      return;
    }
    case 'triarrow': { // BN1 family 17 (0x80581CC): animation 0x11 for 0x18 frames, then three shots (animation 0x12, sound 0x7D) 20 / 14 / 8
      // frames apart by level (0x8058288), then animation 0x13 for 7 frames. Each arrow (t3 0x22 sub 1, 0x8072DAC; sprite 0x8E) moves a
      // panel every 4 frames from the panel ahead and stops at the first enemy (hit sound 0x98) or a non-floor panel.
      const gap = [20, 14, 8][def.sub];
      for (let i = 0; i < 3; i++) {
        const at = 0x18 + i * gap;
        fn((h, add) => {
          if (h.t < at) return true;
          s.events.push({ type: 'sound', id: 0x7D, game: 'bn1' });
          let x = x0 + 1, m = 0; const y = y0;
          const f = { kind: 'bfx', key: 'bn1:0:8e', seq: 's0', x, y, z: 16, t: 0, life: 1e6, flip: true }; s.effects.push(f);
          add({ step: () => {
            if (x > 5 || ['hole', 'broken'].includes(H.panelType(s, x, y))) { f.life = 0; return false; }
            const e = H.at(s, x, y); if (e && e.owner !== 'player') { f.life = 0; H.hitEnemy(s, e, damage, { element, chip: true }); s.events.push({ type: 'sound', id: 0x98, game: 'bn1' }); return false; }
            if (++m % 4 === 0) { x++; f.x = x; } return true; } });
          return false;
        });
      }
      return;
    }
    case 'bn1twister': { // BN1 family 28 (0x805884C): animation 0x17 (11 frames), then animation 0x19 and a twister (t3 0x43, 0x8077740;
      // sprite 0xAC, sound 0xC9) two panels ahead, if that's on the field; it stays 0x3C frames and hits its panel at frame 1 and then
      // every 25 / 12 / 8 frames (0x807773C: 3 / 5 / 8 hits). MegaMan: 0x3C frames, animation 0x1A (5), then 0x1E.
      const X = x0 + 2, y = y0, every = [25, 12, 8][def.sub];
      fn((h) => {
        if (h.t < 11) return true;
        const k = h.t - 11;
        if (k === 0) { if (X > 5) return false; s.events.push({ type: 'sound', id: 0xC9, game: 'bn1' }); s.effects.push({ kind: 'bfx', key: 'bn1:0:ac', seq: 's0', x: X, y, z: 0, t: 0, life: 0x3C, flip: true }); }
        if (k >= 1 && (k - 1) % every === 0 && k < 0x3C) { const e = H.at(s, X, y); if (e && e.owner !== 'player') fx('bn1:0:f8', 's0', X, y, 5, { dx: -4, z: 16 }), H.hitEnemy(s, e, damage, { element, chip: true }); }
        return k < 0x3C;
      });
      return;
    }
    case 'gaia': { // BN1 family 29 (0x8058920): animation 0xC; on its hit frame (15) an effect on the panel ahead and, if that panel is on
      // the field, an explosion (t3 0x50, 0x8079BC8; sprite 0x106, sound 0x76) in each of its three rows, sound 0x7E, a 0x3C-frame
      // shake. Each explosion hits its panel and at the end of its animation (22 frames) starts the next one a panel on, to the
      // field's edge. MegaMan: 0x3C frames, animation 0xD (5), then 0x28.
      fn((h, add) => {
        if (h.t < 15) return true;
        if (x0 + 1 > 5) return false;
        s.events.push({ type: 'sound', id: 0x7E, game: 'bn1' }); s.effects.push({ kind: 'shake', t: 0, life: 0x3C });
        for (const y of [0, 1, 2]) { let x = x0 + 1, m = 0;
          add({ step: () => { if (m++ % 22) return true; if (x > 5) return false;
            s.events.push({ type: 'sound', id: 0x76, game: 'bn1' }); s.effects.push({ kind: 'bfx', key: 'bn1:0:106', seq: 's0', x, y, z: 0, t: 0, life: 22 });
            const e = H.at(s, x, y); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true });
            x++; return true; } }); }
        return false;
      });
      return;
    }
    case 'howitzer': { // BN1 family 4 sub 4 (0x80579BA): animation 0xA; 7 frames, sound 0x77, a shell (t3 0x1B, 0x8071BC0; sprite 0x86) lobbed
      // 3 panels ahead (0x2C000 a frame, from 0x30 up). Landing, it hits there and, unless something stands on it (flags 0x6060C30),
      // breaks the panel (sound 0x7B; explosion effect 0x2B). MegaMan: the 22-frame animation, then 0x3C.
      const X = x0 + 3, y = y0;
      fn((h) => {
        if (h.t === 7) { s.events.push({ type: 'sound', id: 0x77, game: 'bn1' }); s.effects.push({ kind: 'bfx', key: 'bn1:0:86', seq: 's0', x: x0, y, z: 48, vx: 0x2C000 / 65536, t: 0, life: 44, flip: true }); }
        if (h.t < 7 + 44) return true;
        if (X > 5) return false;
        fx('bn1:0:f5', 's1', X, y, 15);
        const e = H.at(s, X, y); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true });
        else if (H.standable(s, X, y)) { H.breakPanel(s, X, y); s.events.push({ type: 'sound', id: 0x7B, game: 'bn1' }); }
        return false;
      });
      return;
    }
    case 'bodyburn': { // BN1 family 27 (0x8058792): animation 0x23; on its hit frame (12) sound 0x80 and five flames (t3 0x3F, 0x80772xx;
      // sprite 0x76, 0x1E frames) on MegaMan's panel and the four beside it (0x8058820), each hitting its panel. 0x1E frames, then 0x1E.
      fn((h) => {
        if (h.t < 12) return true;
        s.events.push({ type: 'sound', id: 0x80, game: 'bn1' });
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]]) { const x = x0 + dx, y = y0 + dy; if (x < 0 || x > 5 || y < 0 || y > 2) continue;
          s.effects.push({ kind: 'bfx', key: 'bn1:0:76', seq: 's1', x, y, z: 0, t: 0, life: 0x1E, flip: true });
          const e = H.at(s, x, y); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true }); }
        return false;
      });
      return;
    }
    case 'xpanel': { // BN1 family 11 (0x8057EF8): animation 0xC; after 0x14 frames, X-Panel1 the panel ahead, X-Panel3 the column ahead
      // (three rows): a free panel (not flags 0x2000C30) breaks (explosion 0x2B), a held one only gets a hit effect; sound 0x7B.
      fn((h) => {
        if (h.t < 0x14) return true;
        const x = x0 + 1; if (x > 5) return false;
        for (const y of def.sub ? [y0 - 1, y0, y0 + 1] : [y0]) { if (y < 0 || y > 2) continue;
          if (H.at(s, x, y) || !H.standable(s, x, y)) s.effects.push({ kind: 'hit', x, y, t: 0, fx: 'buster', damage: 0, jx: 0, jy: 0 });
          else { H.breakPanel(s, x, y); fx('bn1:0:f5', 's1', x, y, 15); } }
        s.events.push({ type: 'sound', id: 0x7B, game: 'bn1' });
        return false;
      });
      return;
    }
    case 'escape': { // BN1 family 13 sub 1 → special type 8 (0x8098C00): name 0x1E frames, sound 0x7C; then the battle's escape flag
      // (0x8010384 bit 8): set → 0x3C frames and MegaMan leaves the battle (0x80982F2); clear → time just runs again. The flag is clear in
      // boss battles; here (app rule) a battle with a Navi enemy or a Survival run can't be escaped.
      const ok = s.mode !== 'survival' && !s.enemies.some(e => e.hp > 0 && e.kind === 'navi');
      return (t) => {
        if (t === 1) s.events.push({ type: 'sound', id: 0x7C, game: 'bn1' });
        if (!ok) return t < 2;
        if (t === 1 + 0x3C) { s.escape = true; return false; }
        return true;
      };
    }
    case 'catcher': { // BN2 family 38 (0x80882A0) → t3 0x67 (0x80B33A0): a UFO (sprite 4/0x24 animation 1, 16 px up, sound 0xB0) from the panel ahead,
      // 4 px a frame down the field, drifting 2 px a frame to MegaMan's own row (0x80B350A), so walking steers it. On the first thing it touches it
      // turns: it swings back (0x2000 a frame) and climbs 2 px a frame out of sight. An enemy that holds a chip (+0x1A, hitbox flag 0x200000,
      // 0x8083FB6) loses it (0x8083060) and the chip (t4 0x29, sprite 0x10/0x3C animation 1) hangs under the UFO, sound 0x123. No floor or an
      // object ahead: two puffs (effects 0x16 / 0x17). It does no damage.
      // Checked in the running game: the enemy's chip is gone and MegaMan gets nothing, in the battle or in its result.
      const f = { kind: 'bfx', key: 'bn2:4:24', seq: 's1', x: x0 + 1 + 4 / 40, y: y0, z: 16, t: 0, life: 1e6, flip: true }; let v = 4, up = null, card = null, cell = null;
      const puffs = () => { for (const n of [2, 3]) s.effects.push({ kind: 'bfx', key: 'bn2:14:e', seq: 's' + n, x: f.x, y: f.y, z: 32, t: 0, life: 4 }); f.life = 0; return false; };
      fn(h => {
        if (h.t === 0) { if (x0 + 1 > 5) return false; s.effects.push(f); s.events.push({ type: 'sound', id: 0xB0, game: 'bn2' }); }
        if (up) { v -= 0x2000 / 65536; f.x += v / 40; f.z += 2; if (card) { card.x = f.x; card.z = f.z - 16; } if (f.z < 0xA0) return true; f.life = 0; if (card) card.life = 0; return false; }
        const cx = Math.round(f.x), cy = Math.round(f.y);
        if (cx > 5) return puffs();
        const key = cx * 3 + cy, e = H.at(s, cx, cy);
        if (key !== cell) { cell = key; if (!H.standable(s, cx, cy) || (e && e.kind === 'coil')) return puffs(); }
        if (e && e.owner !== 'player') {
          up = true; v = 2;
          if (e.chip4) { e.chip4 = null; s.events.push({ type: 'sound', id: 0x123, game: 'bn2' }, { type: 'stoleChip', id: e.id }); card = { kind: 'bfx', key: 'bn2:10:3c', seq: 's1', x: f.x, y: f.y, z: 0, t: 0, life: 1e6, flip: true }; s.effects.push(card); }
          return true;
        }
        f.x += v / 40; const d = p.y - f.y; f.y += Math.sign(d) * Math.min(Math.abs(d), 2 / 24);
        return true;
      });
      return;
    }
    case 'interupt': { // BN1 family 13 sub 29 → special type 28 (0x8099FC4): name 0x1E frames; then every enemy's chip list is wiped
      // (0x809A0A6: 0x8000A76 fills it with 0xFF) with effect 0x69 (sprite 0xC3, 0x3C frames) over each one, sound 0xCF, 0x5A frames,
      // and battle flag bit 29 is set (0x800164C), which ends ColorMan's AreaGrabs (0x80639A2).
      return (t) => {
        if (t === 1) {
          s.events.push({ type: 'sound', id: 0xCF, game: 'bn1' }); s.interupt = true;
          for (const e of s.enemies) if (e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil') { e.chip4 = null; s.effects.push({ kind: 'bfx', key: 'bn1:0:c3', seq: 's0', x: e.x, y: e.y, z: 40, t: 0, life: 0x3C }); }
        }
        return t < 1 + 0x5A;
      };
    }
    case 'ironbody': { // BN1 family 13 sub 20 → special type 24 (0x8099BE0): name 0x1E frames; then 0x80574A4: flag 0x40 for 0x708 frames
      // (30 s) and palette 3 (iron), sound 0xD0, 0x3C frames. While it lasts every hit is ⌈damage / 8⌉ (0x8056ECC) and MegaMan doesn't
      // flinch (0x8056F86); moving and attacking are untouched.
      return (t) => {
        if (t === 1) { s.events.push({ type: 'sound', id: 0xD0, game: 'bn1' }); p.ironT = 0x708; }
        return t < 1 + 0x3C;
      };
    }
    case 'drain': { // BN1 family 13 sub 33–35 → special type 34 (0x809A6D4), inside the time stop: a stand-in MegaMan (t1 0x38, 0x8069264;
      // the real one is hidden) plays the charge (animation 0x15, its charge glow) and at its flag-2 frame (23) the dash (0x16, 10 frames);
      // then it slides forward 10 px a frame (0xA0000). Before it moves and on each new panel, the panel ahead is checked: an enemy
      // there is hit (0x80010DA) and MegaMan heals the chip's power (0x8002F50, sound 0x94). At the field's edge, animation 3; time
      // runs again 0x90 frames after the name.
      let px = x0, cell = -1, done = false;
      const check = c => { const e = c + 1 <= 5 ? H.at(s, c + 1, y0) : null; if (e && e.owner !== 'player') { land(e, damage); p.hp = Math.min(p.maxHp, p.hp + damage); s.events.push({ type: 'sound', id: 0x94, game: 'bn1' }); } };
      return (t) => {
        if (t === 1) { fx('bn1:0:c0', 's0', x0, y0, 28, { flip: false }); fx('bn1:0:c0', 's1', x0, y0, 14, { t: -28, flip: false }); }
        if (t >= 1 + 42 && !done) {
          if (cell < 0) { cell = x0; check(cell); }
          px += 10 / 40; const c = Math.round(px);
          if (c !== cell) { cell = c; check(c); }
          p.drawX = px;
          if (c + 1 > 5) { done = true; p.drawX = p.x; }
        }
        if (t >= 0x90) { p.drawX = p.x; return false; }
        return true;
      };
    }
    case 'snakegg': { // BN1 family 13 sub 36–38 → special type 40 (0x809AE18): name 0x1E frames, MegaMan's pose (0x8057294), 0x30 frames;
      // then 0x80013A8 looks in each row, from MegaMan's back edge, for the first panel of the enemy area (flags 3) with nothing on it
      // (not 0x20; if no row has one, any), and one of those rows is picked at random. There an egg (t3 0x4E, 0x807968C; sprite 0xBF,
      // 30 HP) falls from 160 px at 8 a frame; landing (sound 0xAF) it hatches a snake (sprite 0xBE animation 1, palette by level).
      // The snake hops 16 times, 0x19 frames a hop, to a random one of the four panels round it that is enemy-area floor (0x807993A);
      // one touching an enemy hits it and bursts (effect 0x2B, 0x80798FC), as it does after its last hop. Time runs again 0x3C frames
      // after the egg. (Snakegg3's extra object, 0x807BEB4 with byte 0x1A, is not traced.)
      const D = [[0, 1], [0, -1], [1, 0], [-1, 0]];
      const enemyFloor = (x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && H.sideAt(s, x, y) === 'e' && H.standable(s, x, y);
      return (t) => {
        if (t !== 0x30) return t < 0x30 + 0x3C;
        const first = free => [0, 1, 2].map(y => { for (let x = 0; x <= 5; x++) if (enemyFloor(x, y) && (!free || !H.at(s, x, y))) return [x, y]; return null; }).filter(Boolean);
        let rows = first(true); if (!rows.length) rows = first(false); if (!rows.length) return true;
        const [x, y] = rows[Math.floor(H.rng(s) * rows.length)];
        const N = { id: s.nextId++, kind: 'coil', family: 'Snake', name: 'Snake', owner: 'player', sprite: 'bn1:0:bf', palette: 0, flip: true, x, y, drawX: x, drawY: y, hp: 30, maxHp: 30, noHp: true, life: 1e9, anim: 's0', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, z: 160, cycle: 0, airborne: true };
        s.enemies.push(N);
        let hops = 0, k = 0, from = null, to = null;
        const burst = () => { N.hp = 0; s.events.push({ type: 'sound', id: 0x76, game: 'bn1' }); s.effects.push({ kind: 'blast', game: H.game, x: N.x, y: N.y, t: 0 }); };
        const touch = () => { const e = s.enemies.find(o => o.hp > 0 && o.owner !== 'player' && o.kind !== 'coil' && o.x === N.x && o.y === N.y); if (!e) return false; H.hitEnemy(s, e, damage, { element, chip: true }); burst(); return true; };
        fn(() => {
          if (!s.enemies.includes(N) || N.hp <= 0) return false;
          if (N.z > 0) { N.z = Math.max(0, N.z - 8); if (N.z === 0) { N.airborne = false; N.sprite = 'bn1:0:be'; N.anim = 's1'; N.animT = 0; N.palette = def.sub; s.events.push({ type: 'sound', id: 0xAF, game: 'bn1' }); } return true; }
          if (!to) {
            if (touch()) return false;
            if (hops >= 16) { burst(); return false; }
            const opts = D.map(([dx, dy]) => [N.x + dx, N.y + dy]).filter(([cx, cy]) => enemyFloor(cx, cy));
            if (!opts.length) { burst(); return false; }
            to = opts[Math.floor(H.rng(s) * opts.length)]; from = [N.x, N.y]; k = 0; hops++;
            if (to[0] !== from[0]) N.flip = to[0] > from[0];
          }
          k++; N.drawX = from[0] + (to[0] - from[0]) * k / 0x19; N.drawY = from[1] + (to[1] - from[1]) * k / 0x19;
          if (k === 0x19) { N.x = to[0]; N.y = to[1]; to = null; }
          else { const cx = Math.round(N.drawX), cy = Math.round(N.drawY); if (cx !== N.x || cy !== N.y) { N.x = cx; N.y = cy; } if (touch()) return false; }
          return true;
        });
        return true;
      };
    }
    case 'lockon': { // BN1 family 13 sub 42–44 → special type 47 (0x809B6F4): name, MegaMan's pose (0x8057294), 0x15 frames, then the
      // satellite (t3 0x59, 0x807ADCC; sprite 0x52, 10 HP, 0xBB8 frames) on the panel ahead (none if that panel isn't floor); time
      // runs again 0x60 later. The satellite appears (effect 0x12), waits 0x3C and sends a cursor (t3 0x53, 0x807A086; sprite 0x8F):
      // it slides forward 2 px a frame until it reaches the enemy area, then every 15 / 12 / 9 frames by level (0x807A080; sound 0xE2)
      // steps a panel across the enemy area, bouncing at its edges, and up or down when it bounces (0x807A28C); 0x12C frames
      // without finding anyone and it's gone. On a panel with an enemy it locks on (animation 2, sound 0x98) and follows it. The
      // satellite rises 16 px (animation 1), waits 0x1E, and (animation 2) fires 10 shots, one every 10 frames, at the cursor's panel
      // (0x80719AC; effect 0x2D, sound 0xE0), then lowers and waits 0x3C for a new cursor. Shot down or out of time: sound 0x76, effect 0.
      const per = [15, 12, 9][def.sub];
      return (t) => {
        if (t !== 0x15) return t < 0x15 + 0x60;
        const X = x0 + 1, Y = y0;
        if (X > 5 || !H.standable(s, X, Y) || H.at(s, X, Y)) return true;
        const S = { id: s.nextId++, kind: 'coil', family: 'Lockon', name: 'Satellite', owner: 'player', sprite: 'bn1:0:52', palette: 0, flip: true, x: X, y: Y, drawX: X, drawY: Y, hp: 10, maxHp: 10, noHp: true, life: 1e9, anim: 's0', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, z: 0, cycle: 0 };
        s.enemies.push(S); s.effects.push({ kind: 'bfx', key: 'bn1:0:e7', seq: 's3', x: X, y: Y, z: 8, t: 0, life: 20, once: true });
        let life = 0xBB8, st = 'wait', k = 0x3C, cur = null, shots = 0;
        const anim = a => { S.anim = a; S.animT = 0; };
        const newCursor = () => { cur = { x: X, y: Y, fx: X, mode: 'slide', k: 0, hx: 1, vy: 1, left: 0x12C, target: null };
          fn((h) => { if (!cur || cur.dead) return false; h.draw = { key: 'bn1:0:8f', seq: cur.target ? 's2' : 's1', x: cur.target ? cur.target.drawX ?? cur.target.x : cur.fx, y: cur.target ? cur.target.drawY ?? cur.target.y : cur.y, z: 4, t: h.t }; return true; }); };
        const hStep = () => { for (let nx = cur.x + cur.hx; nx >= 0 && nx <= 5; nx += cur.hx) if (H.sideAt(s, nx, cur.y) === 'e') { cur.x += cur.hx; cur.fx = cur.x; return true; } cur.hx = -cur.hx; return false; };
        const vStep = () => { for (let ny = cur.y + cur.vy; ny >= 0 && ny <= 2; ny += cur.vy) if (H.sideAt(s, cur.x, ny) === 'e') { cur.y += cur.vy; return true; } cur.vy = -cur.vy; return false; };
        const stepCursor = () => {
          if (cur.target) return;
          if (cur.mode === 'slide') {
            cur.fx += 2 / 40; if (++cur.k < 20) return;
            cur.k = 0; cur.x = Math.round(cur.fx); cur.fx = cur.x;
            if (cur.x > 5) { cur.dead = true; return; }
            if (H.sideAt(s, cur.x, cur.y) === 'e') { cur.mode = 'search'; cur.k = per; }
            return;
          }
          if (--cur.left <= 0) { cur.dead = true; return; }
          if (--cur.k <= 0) { cur.k = per; s.events.push({ type: 'sound', id: 0xE2, game: 'bn1' }); if (!hStep() && !vStep() && !vStep()) hStep(); }
          const e = s.enemies.find(o => o.hp > 0 && o.owner !== 'player' && o.kind !== 'coil' && o.x === cur.x && o.y === cur.y);
          if (e) { cur.target = e; s.events.push({ type: 'sound', id: 0x98, game: 'bn1' }); }
        };
        fn(() => {
          if (!s.enemies.includes(S) || S.hp <= 0 || --life <= 0) {
            if (cur) cur.dead = true;
            if (S.hp > 0 || life <= 0) { S.hp = 0; s.events.push({ type: 'sound', id: 0x76, game: 'bn1' }); s.effects.push({ kind: 'blast', game: H.game, x: S.x, y: S.y, t: 0 }); }
            return false;
          }
          if (cur && !cur.dead) stepCursor();
          if (st === 'wait') { if (--k <= 0) { st = 'cursor'; newCursor(); } }
          else if (st === 'cursor') { if (cur.dead) { st = 'wait'; k = 0x3C; cur = null; } else if (cur.target) { st = 'rise'; k = 16; anim('s1'); } }
          else if (st === 'rise') { S.z++; if (--k <= 0) { st = 'aim'; k = 0x1E; } }
          else if (st === 'aim') { if (--k <= 0) { st = 'fire'; k = 10; shots = 0; anim('s2'); } }
          else if (st === 'fire') {
            if (--k <= 0) {
              k = 10; const T = cur.target, tx = T.x, ty = T.y;
              const e = H.at(s, tx, ty); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true });
              s.effects.push({ kind: 'bfx', key: 'bn1:0:113', seq: 's0', x: tx, y: ty, z: 0, t: 0, life: 20, once: true });
              s.events.push({ type: 'sound', id: 0xE0, game: 'bn1' });
              if (++shots === 10) { st = 'lower'; k = 16; anim('s1'); cur.dead = true; cur = null; }
            }
          }
          else if (st === 'lower') { S.z--; if (--k <= 0) { st = 'wait'; k = 0x3C; anim('s0'); } }
          return true;
        });
        return true;
      };
    }
    case 'bstr': { // BN1 family 21 (0x80827E0): special type 4 (0x8098770) with name 0x6C + sub — 0xC frames, effect 0x2C (sprite 0xBC)
      // over MegaMan, 0x28 frames — and [stats +8] = chip 34 / 13 / 4 / 28 (MetGuard, MiniBomb, Sword, GutsPnch) for the battle.
      return (t) => {
        if (t === 1) { p.bstr = ['MetGuard', 'MiniBomb', 'Sword', 'GutsPnch'][def.sub]; p.charge = 0; s.effects.push({ kind: 'bfx', key: 'bn1:0:bc', seq: 's0', x: p.x, y: p.y, z: 0, t: 0, life: 12 }); }
        return t < 1 + 0x28;
      };
    }
    case 'zpa': { // BN1 Z- / O- Program Advances (family 15, 0x808268C): special type 4 (name 0xCA + sub, effect 0x2C, 0x28 frames); then
      // table 0x808263C: [stats +5] = the chip, [stats +0x1A] = 300 (Z) / 600 (O) frames, the same frames of invincibility
      // (0x8057488 → stats +0x1C), sound 0x91. While it lasts, the chip button with no chips left uses that chip (0x8058AA8).
      return (t) => {
        if (t === 1) { p.zpa = { chip: def.chip, damage: def.power, t: def.frames }; p.invuln = Math.max(p.invuln || 0, def.frames); s.events.push({ type: 'sound', id: 0x91, game: 'bn1' }); s.effects.push({ kind: 'bfx', key: 'bn1:0:bc', seq: 's0', x: p.x, y: p.y, z: 0, t: 0, life: 12 }); }
        return t < 1 + 0x28;
      };
    }
    case 'bpa': { // BN1 B- / S- Program Advances (family 20, 0x8082760): special type 4 (name 0xDE + sub); then the chip list (stats +0x60)
      // is overwritten with the PA's 6 / 9 chips (table 0x8082710, 10 bytes a PA), used one at a time from the first; the rest of
      // the hand is gone. Powers: the BN1 chips' (Sword / WideSwrd / LongSwrd 80, Quake1–3 90 / 120 / 150).
      return (t) => {
        if (t === 1) { s.queue = def.list.map(([name, damage], i) => ({ id: -100 - i, name, code: '*', damage, bonus: 0 })); s.effects.push({ kind: 'bfx', key: 'bn1:0:bc', seq: 's0', x: p.x, y: p.y, z: 0, t: 0, life: 12 }); }
        return t < 1 + 0x28;
      };
    }
    case 'pwrcanon': { // BN1 PwrCanon (family 14, 0x80825F4 → special type 3, 0x80986A8): name 0x1E frames, then a stand-in MegaMan
      // (t1 0xB, 0x805BF40) plays animation 0x10: its charge glow (0x806F5A4) 0x19 frames, sound 0xE4; at its flag-1 frame (80) the
      // cannon shot (0x807168A, 200; sound 0x74) down the row; time runs again 0xC0 frames after the name.
      return (t) => {
        if (t === 1) fx('bn1:0:80', 's0', p.x, p.y, 134, { flip: false });
        if (t === 1 + 0x19) s.events.push({ type: 'sound', id: 0xE4, game: 'bn1' });
        if (t === 83) { s.events.push({ type: 'sound', id: 0x74, game: 'bn1' }); const e = H.rowTarget(s, p.x, p.y); // the shot bursts 3 × 3 round the first enemy in the row and hits everyone there (seen in the running game)
          if (e) for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) { const cx = e.x + dx, cy = e.y + dy; if (cx < 0 || cx > 5 || cy < 0 || cy > 2) continue; fx('bn1:0:d3', 's0', cx, cy, 8); const o = H.at(s, cx, cy); if (o && o.owner !== 'player') land(o, damage); } }
        if (t >= 0xC0) return false;
        return true;
      };
    }
    case 'dynamyt': { // BN1 family 13 sub 39–41 → special type 41 (0x809AF70): in the time stop, dynamite (t3 0x4A, 0x8078D48; sprite 0xC1,
      // 30 HP, sound 0x93) on the panel ahead, gone if that isn't free floor. It watches its lines (0x8078EF0: Dynamyt1 straight ahead,
      // Dynamyt2 both forward diagonals, Dynamyt3 up and down) to the field's edge for an enemy (0x8078FCC); one seen, 8 frames
      // later it goes off (sound 0x76, effect 0xB) and a chain of blasts (t3 0x42; sprite 0xD7) runs down each line, a panel every 8
      // frames, hitting each (seen in the running game). It waits at most 0xBB8 frames.
      const x = x0 + 1, y = y0, dirs = [[[1, 0]], [[1, -1], [1, 1]], [[0, -1], [0, 1]]][def.sub];
      if (x > 5 || !H.standable(s, x, y) || H.at(s, x, y)) { s.effects.push({ kind: 'puff', x: Math.min(x, 5), y, t: 0 }); return; }
      const N = { id: s.nextId++, kind: 'coil', family: 'Dynamyt', lively: true, intro: def.sub < 2 ? ['s' + def.sub, 13] : null, name: 'Dynamyt', owner: 'player', sprite: 'bn1:0:c1', palette: 0, flip: true, x, y, drawX: x, drawY: y, hp: 30, maxHp: 30, life: 1e9, anim: 's' + (def.sub === 2 ? 2 : 3), animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, z: 0, cycle: 0 };
      s.enemies.push(N); s.events.push({ type: 'sound', id: 0x93, game: 'bn1' });
      const foeAt = (cx, cy) => s.enemies.some(o => o.hp > 0 && o.owner !== 'player' && o.kind !== 'coil' && o.x === cx && o.y === cy);
      const sees = () => dirs.some(([dx, dy]) => { for (let cx = x + dx, cy = y + dy; cx >= 0 && cx <= 5 && cy >= 0 && cy <= 2; cx += dx, cy += dy) if (foeAt(cx, cy)) return true; return false; });
      let fire = -1;
      fn((h, add) => {
        if (!s.enemies.includes(N) || N.hp <= 0) return false;
        if (fire < 0) { if (h.t >= 0xBB8) { N.hp = 0; return false; } if (sees()) fire = h.t + 8; return true; }
        if (h.t < fire) return true;
        N.hp = 0; s.events.push({ type: 'sound', id: 0x76, game: 'bn1' }); s.effects.push({ kind: 'blast', game: H.game, x, y, t: 0 });
        for (const [dx, dy] of dirs) { let cx = x + dx, cy = y + dy, m = 0;
          add({ step: () => { if (m++ % 8) return true; if (cx < 0 || cx > 5 || cy < 0 || cy > 2) return false;
            s.effects.push({ kind: 'blast', game: 'bn1', x: cx, y: cy, t: 0 }); s.events.push({ type: 'sound', id: 0x76, game: 'bn1' });
            const e = H.at(s, cx, cy); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true });
            cx += dx; cy += dy; return true; } }); }
        return false;
      });
      return;
    }
    case 'treebom': { // BN2 family 16 (0x8087190): 7 frames, sound 0x77, a seed (t3 0x27, 0x80AA138) thrown 3 panels ahead (0x2E666 a
      // frame). It lands on any floor panel (flag 0x10, 0x8008D8A; otherwise a splash, 0x80BBEFE), holds a 1-panel hit region with
      // the chip's power (0x80840B4) and sits 0x5A frames, then grows a tree line (0x80A9FA6). Aqua damage on it (+0x1A) grows it at
      // once with record +3 at twice the power; any other hit it takes breaks it (flags 0x3E000040, engine objectsHitAt).
      // Each tree (t3 0x25, 0x80A9DF0; records 0x80A9D90: sprite 0x10/0x18, 0x0C/0x0B, 0x0C/0x0D) needs a floor panel, plays its grow
      // animation (0) with the record's sound (0x80 / 0xB2 / 0x9C), then hits its panel for rec[4] frames (animation 1; a hit ends its region) and plays animation 2; rec[1]
      // frames after its growth the next tree starts a panel on (16 / 16, watered 4 / 4). MegaMan cools down 0x3C.
      const X = x0 + 3, y = y0, key = ['bn2:10:18', 'bn2:c:b', 'bn2:c:d'][def.sub || 0], grow = [3, 20, 11][def.sub || 0], back = [3, 20, 10][def.sub || 0];
      const floor = (x) => x >= 0 && x <= 5 && !['hole', 'broken'].includes(H.panelType(s, x, y));
      fn((h, add) => {
        if (h.t === 7) { s.events.push({ type: 'sound', id: 0x77, game: 'bn2' }); s.effects.push({ kind: 'bfx', key: 'bn2:10:27', seq: 's0', x: x0, y, z: 48, vx: 0x2E666 / 65536, t: 0, life: 41 }); }
        if (h.t < 7 + 41) return true;
        if (!floor(X)) { s.effects.push({ kind: 'puff', x: Math.min(X, 5), y, t: 0 }); return false; }
        const O = { id: s.nextId++, kind: 'coil', family: 'TreeSeed', name: 'TreeBom', owner: 'player', sprite: 'bn2:10:27', palette: 0, flip: true, x: X, y, drawX: X, drawY: y, hp: 1, maxHp: 1, noHp: true, life: 1e9, anim: 's0', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, z: 0, cycle: 0 };
        s.enemies.push(O); const foe = H.at(s, X, y); if (foe && foe.owner !== 'player') H.hitEnemy(s, foe, damage, { element, chip: true });
        let k = 0;
        const tree = (tx, dmg, every, stay, add2) => { if (!floor(tx)) return; let m = 0, done = false;
          add2({ step: (h3, add3) => {
            if (m === 0) { s.events.push({ type: 'sound', id: [0x80, 0xB2, 0x9C][def.sub || 0], game: 'bn2' }); /* the record's byte 0 */ s.effects.push({ kind: 'bfx', key, seq: 's0', x: tx, y, z: 0, t: 0, life: grow, flip: true }); }
            if (m === grow) s.effects.push({ kind: 'bfx', key, seq: 's1', x: tx, y, z: 0, t: 0, life: stay, flip: true });
            if (m >= grow && m < grow + stay && !done) { const e = H.at(s, tx, y); if (e && e.owner !== 'player') { done = true; H.hitEnemy(s, e, dmg, { element: 'wood', chip: true }); } }
            if (m === grow + every) tree(tx + 1, dmg, every, stay, add3);
            if (m === grow + stay) s.effects.push({ kind: 'bfx', key, seq: 's2', x: tx, y, z: 0, t: 0, life: back, flip: true });
            return ++m < grow + Math.max(stay + back, every + 1); } }); };
        add({ step: (h2, add2) => {
          if (!s.enemies.includes(O) || O.hp <= 0) return false;
          if (!O.watered && ++k < 0x5A) return true;
          O.hp = 0; tree(X + 1, O.watered ? damage * 2 : damage, O.watered ? 4 : 16, O.watered ? 4 : 16, add2);
          return false; } });
        return false;
      });
      return;
    }
    case 'magbomb': { // BN2 family 37 (0x80881EC): 7 frames, sound 0x77, a magnet bomb (t3 0x63, 0x80B2658; sprite 0x0C/0x27) thrown 3
      // panels ahead (0x2C000 a frame). On floor it sets (sound 0x8F) and 7 frames later holds its area (0x80B2654[sub]: BN2 region
      // 1 / 4 / 8: one, a column of three, a plus — BN2's region table 0x808444C has no row-of-six entry, so 8 is the app's 9) for 0x1E
      // frames, its hits reaching even floating enemies. Its hit flags (0x80000008) give status 8 for 300 frames (0x80830EE, with the
      // status sprite 1): drawn as the app's hold (no moving)
      const X = x0 + 3, y = y0, area = H.REGIONS[[1, 4, 9][def.sub]];
      fn((h, add) => {
        if (h.t === 7) { s.events.push({ type: 'sound', id: 0x77, game: 'bn2' }); s.effects.push({ kind: 'bfx', key: 'bn2:c:27', seq: 's0', x: x0, y, z: 48, vx: 0x2C000 / 65536, t: 0, life: 44 }); }
        if (h.t < 7 + 44) return true;
        if (X > 5 || !H.standable(s, X, y)) { s.effects.push({ kind: 'puff', x: Math.min(X, 5), y, t: 0 }); return false; }
        s.events.push({ type: 'sound', id: 0x8F, game: 'bn2' });
        let k = 0; const hit = new Set();
        for (const [dx, dy] of area) { const cx = X + dx, cy = y + dy; if (cx >= 0 && cx <= 5 && cy >= 0 && cy <= 2) { fx('bn2:c:2c', 's0', cx, cy, 7); fx('bn2:c:2c', 's1', cx, cy, 29, { t: -7 }); } }
        add({ step: () => { if (++k < 7) return true; if (k > 7 + 0x1E) return false;
          for (const [dx, dy] of area) { const cx = X + dx, cy = y + dy;
            const e = s.enemies.find(o => o.hp > 0 && o.owner !== 'player' && o.x === cx && o.y === cy); if (e && !hit.has(e.id)) { hit.add(e.id); H.hitEnemy(s, e, damage, { element, chip: true }); if (e.hp > 0 && e.kind !== 'coil') e.immobile = Math.max(e.immobile || 0, 300); } }
          return true; } });
        return false;
      });
      return;
    }
    case 'burner': { // BN3 family 0x24 (0x80B3406): animation 0x23; on its release frame a flame (t3 0x3B, 0x80DD3BC; sprite 0x10/0x22)
      // for 0xF frames on the centre panel — MegaMan's own (Burner) or the one ahead (Burning) — sound 0x80, MegaMan untouchable;
      // 10 frames later four flames round it (0x80B3510: left, right, below, above), sound 0x80; 10 frames, then cooldown 0x30.
      const cx = x0 + def.ahead, cy = y0, flames = [];
      const flame = (x, y, t) => { if (x < 0 || x > 5 || y < 0 || y > 2 || !H.standable(s, x, y)) return; s.effects.push({ kind: 'bfx', key: 'bn3:10:22', seq: 's0', x, y, z: 0, t: 0, life: 0xF }); flames.push({ x, y, until: t + 0xF, hit: new Set() }); };
      p.invuln = Math.max(p.invuln || 0, def.release + 0x20);
      fn(h => { // hazards started inside a step would be lost, so the flames live in this one
        if (h.t === def.release) { s.events.push({ type: 'sound', id: 0x80, game: 'bn3' }); flame(cx, cy, h.t); }
        if (h.t === def.release + 10) { s.events.push({ type: 'sound', id: 0x80, game: 'bn3' }); for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) flame(cx + dx, cy + dy, h.t); }
        for (const F of flames) if (h.t < F.until) { const e = H.at(s, F.x, F.y); if (e && e.owner !== 'player' && !F.hit.has(e.id)) { F.hit.add(e.id); H.hitEnemy(s, e, damage, { element, chip: true }); } }
        return h.t < def.release + 10 + 0xF;
      });
      return;
    }
    case 'icewave': { // BN3 family 0x26 (0x80B3600): animation 0x36; a wave (t3 0x40, 0x80DDD70; sprite 0x10/0x25) from the panel ahead,
      // sound 0x10D; a column every 0x80B3674[sub] frames (20 / 15 / 10), swinging between its row and the next (up from the bottom
      // row, down from the top, either from the middle), so it covers 2 rows; it bursts on the first thing it hits.
      const other = y0 === 2 ? 1 : y0 === 0 ? 1 : (H.rng(s) < 0.5 ? 0 : 2), F = def.every;
      let x = x0 + 1, k = 0, f = null;
      s.events.push({ type: 'sound', id: 0x10D, game: 'bn3' });
      fn(h => {
        if (x > 5) { if (f) f.life = 0; return false; }
        if (!f) { f = { kind: 'bfx', key: 'bn3:10:25', seq: 's0', x, y: y0, z: 0, t: 0, life: 1e6 }; s.effects.push(f); }
        const ph = (h.t % (2 * F)) / (2 * F); f.x = x; f.y = y0 + (other - y0) * (0.5 - 0.5 * Math.cos(ph * 2 * Math.PI)); const y = Math.round(f.y); // 0x80DDE24: 12 px × sine round the mid-line, angle 0xC0 + (1 << 23) / F a frame; its panel is read from where it is (0x801453C)
        const e = H.at(s, x, y);
        if (e && e.owner !== 'player') { H.hitEnemy(s, e, damage, { element, chip: true }); s.effects.push({ kind: 'blast', game: H.game, x, y, t: 0 }); f.life = 0; return false; }
        if (++k >= F) { k = 0; x += 1; }
        return true;
      });
      return;
    }
    case 'spice': { // BN3 family 0x2B (0x80B3A62): t3 0x46 (0x80DE7AC) sweeps the columns from MegaMan's back column toward the enemy,
      // one every 8 frames, skipping columns with no grass (0x80DE834): every grass panel of a column is hit (region 1) with
      // powder (effect 0x33), sound 0x10D; MegaMan waits 0x40.
      const cols = [0, 1, 2, 3, 4, 5].filter(x => [0, 1, 2].some(y => H.panelType(s, x, y) === 'grass'));
      cols.forEach((x, i) => fn(h => {
        if (h.t < 8 * (i + 1)) return true;
        s.events.push({ type: 'sound', id: 0x10D, game: 'bn3' });
        for (const y of [0, 1, 2]) if (H.panelType(s, x, y) === 'grass') { s.effects.push({ kind: 'puff', x, y, t: 0 }); const e = H.at(s, x, y); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true }); }
        return false;
      }));
      return;
    }
    case 'airshoes': // BN3 family 0xC sub 4 → special chip type 13 (0x80F96AC), in the time stop: a puff on MegaMan (effect 0x25,
      // sound 0x91), then 0x80B5914 sets his flag 0x4000 (AirShoes) for the rest of the battle
      s.events.push({ type: 'sound', id: 0x91, game: 'bn3' }); s.effects.push({ kind: 'puff', x: p.x, y: p.y, t: 0 }); s.navi.airShoes = true; return;
    case 'balance': { // BN3 family 0xC sub 72 → special chip type 76 (0x80FDBE4), in the time stop: the screen shakes and flashes
      // (0x80EEE98, 0x8022B68(3, 0x3C)) 0x5A frames, two more flashes 0x14 apart, then every Navi slot's HP becomes (HP + 1) >> 1
      // (0x80FDCB4); 0x78 frames
      s.effects.push({ kind: 'shake', t: 0, life: 0x5A }, { kind: 'flash', t: 0, life: 0x3C });
      p.hp = (p.hp + 1) >> 1;
      for (const e of H.foesOf(s)) if (e.hp > 0 && !e.noHp) e.hp = (e.hp + 1) >> 1;
      return;
    }
  }
}
