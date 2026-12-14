// BN3 / BN2 / BN1 chips the app adds (data/bn3-chips.mjs, bn2, bn1; owner 13 Dec 2026: only chips no newer game gives the
// app). Each attack is read from its own game's code (BN3 Blue: family list 0x80B0E94 by ChipData +7; BN2 / BN1 where BN3 has no
// such chip). The engine sets the chip state (lock, body animation) from BN123_CHIP_BEHAVIOUR in data/rules.mjs and calls
// oldAttack for the effect. H: the engine's helpers (at, hitEnemy, foesOf, setPanel, breakPanel, crackPanel, panelType,
// standable, rowTarget, REGIONS, rng, sideAt).

export function oldAttack(s, chip, def, damage, element, H) {
  const p = s.player, x0 = p.x, y0 = p.y;
  const fn = (step) => s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step });
  switch (def.attack) {
    case 'gun': { // BN3 family 6: t3 2 (0x80D5F40) from the panel ahead moves a panel a frame (0x80D5FF0) and bursts on the
      // first enemy or object it meets over its region (0x80D60B0); the shot leaves the field otherwise.
      let x = x0;
      fn(h => {
        x += 1; if (x > 5) return false;
        const e = H.at(s, x, y0);
        if (!e || e.owner === 'player') return true;
        for (const [dx, dy] of H.REGIONS[def.region]) {
          const tx = e.x + dx, ty = e.y + dy; if (tx < 0 || tx > 5 || ty < 0 || ty > 2) continue;
          s.effects.push({ kind: 'blast', x: tx, y: ty, t: 0 });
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
        if (e && e.owner !== 'player') { H.hitEnemy(s, e, damage, { element, chip: true }); s.events.push({ type: 'sound', id: 0x76, game: 'bn3' }); s.effects.push({ kind: 'blast', x, y, t: 0 }); f.life = 0; return false; }
        if (++k < (dy ? R[2] : R[1])) return true;
        k = 0;
        if (!dy) { x += 1; if (x > 5) { f.life = 0; return false; }
          if (!turned) { const foe = H.foesOf(s).find(o => o.x === x && o.y !== y); if (foe) { dy = Math.sign(foe.y - y); turned = true; } } }
        else { y += dy; if (y < 0 || y > 2) { f.life = 0; return false; } }
        f.x = x; f.y = y; return true;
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
        const ph = (h.t % (2 * F)) / (2 * F), y = ph < 0.5 ? y0 : other; f.x = x; f.y = y0 + (other - y0) * (0.5 - 0.5 * Math.cos(ph * 2 * Math.PI));
        const e = H.at(s, x, y);
        if (e && e.owner !== 'player') { H.hitEnemy(s, e, damage, { element, chip: true }); s.effects.push({ kind: 'blast', x, y, t: 0 }); f.life = 0; return false; }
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
    case 'airshoes': s.navi.airShoes = true; return; // "Can stand on empty squares": AirShoes for the rest of the battle
    case 'balance': { // "Both HP reduced by half"
      p.hp = Math.max(1, Math.floor(p.hp / 2));
      for (const e of H.foesOf(s)) if (e.hp > 0 && !e.noHp) e.hp = Math.max(1, Math.floor(e.hp / 2));
      return;
    }
  }
}
