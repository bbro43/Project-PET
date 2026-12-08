// BN4 chips the app adds (data/bn4-chips.mjs, owner 6 Dec 2026: only chips the app lacks under any name). Each is read from
// the BN4 Red Sun US ROM: the chip's family (ChipData +0xB) picks MegaMan's attack (list 0x80EAEFC, by family), family 0xC
// its subfamily's spawner (0x80220E0). The engine sets the chip state (lock, body animation) from BN4_CHIP_BEHAVIOUR in
// data/rules.mjs and calls bn4Attack for the effect. H: the engine's helpers (at, hitEnemy, foesOf, setPanel, breakPanel,
// crackPanel, panelType, standable, REGIONS).

const PANEL = { fire: 'lava', aqua: 'ice', wood: 'grass', elec: 'cracked' }; // 0x80D3DF4 [8, 7, 6, 3] by element row; BN4's type 3 is
// the cracked panel (AquaUp's towers rise "frm crack" from type 3, 0x80DF8B0; ElecShok is the "Cracker")

export function bn4Attack(s, chip, def, damage, element, H) {
  const p = s.player, x0 = p.x, y0 = p.y, T = s.tick;
  const area = (at, x, y, region, extra = {}) => s.hazards.push({ kind: 'formarea', owner: 'player', at: T + at, x, y, region, damage, element, ...extra });
  const fn = (step) => s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step });
  // A collision kept up for `frames` from `at`: each enemy on the panel is hit once (BN4 object collision, one hit a target).
  const zone = (at, x, y, frames, extra = {}) => { const hit = new Set(); fn(h => {
    const t = h.t - at; if (t < 0) return true;
    for (const [dx, dy] of H.REGIONS[extra.region || 1]) { const e = H.at(s, x + dx, y + dy); if (e && e.owner !== 'player' && !hit.has(e.id)) { hit.add(e.id); H.hitEnemy(s, e, damage, { element, chip: true, ...extra.hit }); } }
    return t < frames - 1; }); };
  const arm = (key, plan, pal = 0) => { p.chip.bn4arm = { key, plan, pal }; };
  switch (def.attack) {
    case 'bamboo': { // family 0x20 sub 5 (0x80D5DDA): a bamboo lance (t3 0x44, sprite 0x04/0x0C) 3 panels ahead in MegaMan's row;
      // it thrusts (animation 2, sound 0x8E) for 0x1F frames, then draws back (3) for 0x1E. MegaMan waits 0x28 frames. Its hit
      // region isn't traced: taken as its panel for the thrust.
      const x = x0 + 3; if (x > 5) return;
      s.events.push({ type: 'sound', id: 0x8E, game: 'bn4' });
      s.effects.push({ kind: 'bfx', key: 'bn4bamboo', seq: 'thrust', x, y: y0, z: 0, t: 0, life: 0x1F });
      s.effects.push({ kind: 'bfx', key: 'bn4bamboo', seq: 'back', x, y: y0, z: 0, t: -0x1F, life: 0x1E });
      zone(0, x, y0, 0x1F);
      return;
    }
    case 'counter': { // family 0x20 sub 0 (0x80CFE02): every enemy whose counter window is open (collision +0xB) takes a hit
      // (t3 0x17 on its panel). The chip ends at once.
      for (const e of H.foesOf(s)) if (e.counterT > 0) { H.hitEnemy(s, e, damage, { element, chip: true }); s.effects.push({ kind: 'blast', x: e.x, y: e.y, t: 0 }); }
      return;
    }
    case 'moloko': { // family 0x20 sub 1 (0x80D252A): rows 1–3 shuffled (ShuffleByteList), a Moloko (t3 0x2C, sprite 4/0x11
      // animation 2) in each, 10 frames apart; each starts 140 px behind the field's middle, runs 3 px a frame (sound 0xC7) and
      // hits the first enemy it meets (region 1), then is gone.
      const rows = [0, 1, 2]; for (let i = 2; i > 0; i--) { const j = Math.floor(H.rng(s) * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
      rows.forEach((y, k) => {
        let px = -140, done = false;
        fn(h => {
          if (h.t < 10 * k) return true;
          if (h.t === 10 * k) s.events.push({ type: 'sound', id: 0xC7, game: 'bn4' });
          px += 3; const x = Math.floor((px + 120) / 40);
          s.effects.push({ kind: 'bfx', key: 'bn4moloko', seq: 'charge', x: 2.5 + px / 40, y, z: 0, t: h.t, life: 1 });
          const e = x >= 0 && x <= 5 ? H.at(s, x, y) : null;
          if (e && e.owner !== 'player') { H.hitEnemy(s, e, damage, { element, chip: true }); done = true; }
          return !done && px < 0x8C * 2;
        });
      });
      return;
    }
    case 'tower': { // family 0x20 sub 12 (0x80DF98C → t3 0x93): from the column in front of MegaMan's back (x 1) towards the
      // enemy, every 10 frames the next column holding the chip's panels raises a tower on each: AquaUp (row 0) cracked enemy
      // panels, GreenWd (1) enemy grass, Ligtnin (2) any panel with an obstacle (flags 0x3800000). AquaUp / GreenWd's towers are
      // t3 0x92 (sprites 0x0C/0x25, 0x0C/0x0B), Ligtnin's t3 0x8E (0x14/0x14). The tower's own rise isn't traced: it hits as
      // it appears.
      const R = def.row, key = ['bn4aquatower', 'bn4woodtower', 'bn4lightning'][R];
      const match = (x, y) => R === 2 ? s.enemies.some(o => o.hp > 0 && o.kind === 'coil' && o.x === x && o.y === y)
        : H.sideAt(s, x, y) !== 'p' && H.panelType(s, x, y) === (R === 0 ? 'cracked' : 'grass');
      let x = 1, wait = 10;
      fn(h => {
        if (--wait > 0) return true;
        for (; x <= 5; x++) {
          const ys = [0, 1, 2].filter(y => match(x, y)); if (!ys.length) continue;
          for (const y of ys) { s.effects.push({ kind: 'bfx', key, seq: 'a', x, y, z: 0, t: 0, life: 40, once: true }); const e = H.at(s, x, y); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true }); }
          x++; wait = 10; return x <= 5;
        }
        return false;
      });
      return;
    }
    case 'magbolt': { // family 0x59 (0x80EE012): animation 0xD, the arm (entry 0x23 + sub); 6 frames in the bolt t3 0x75
      // (0x80DBD72) rides the panel ahead of MegaMan (MagShok, Unk_03 3: also above and below) for 0x1E frames with the chip's
      // damage, sound 0xB9 every 16; then 0xA. Each of those frames also puts a 0-damage hit with hit modifier 4 (0x80EE10C:
      // r7 = 4) over region 8 from the panel ahead — MegaMan's whole row ahead — or for MagShok region 0x82 (0x80EE148 by side:
      // the whole enemy side). Modifier 4 is BN4's pull (0x800B1C0, table 0x800B218: (±1, 0, 6), toward whoever hit): each
      // enemy there slides toward MegaMan as far as the enemy side lets it, like the Fan chip.
      arm('bn4armmag', [[0, 'a0'], [6, 'a1'], [6 + 0x1E, 'a2']]);
      const rows = def.wide ? [-1, 0, 1] : [0], hit = new Set();
      fn(h => {
        const t = h.t - 6; if (t < 0) return true;
        if (t % 16 === 0) s.events.push({ type: 'sound', id: 0xB9, game: 'bn4' });
        for (const e of s.enemies) { // the pull
          if (e.hp <= 0 || e.owner === 'player' || e.kind === 'coil' || e.cells || (!def.wide && e.y !== p.y) || e.x <= p.x) continue;
          while (H.sideAt(s, e.x - 1, e.y) === 'e' && H.standable(s, e.x - 1, e.y) && !H.at(s, e.x - 1, e.y) && e.x - 1 > p.x) e.x--;
          e.drawX = e.x;
        }
        for (const dy of rows) { const e = H.at(s, p.x + 1, p.y + dy); if (e && e.owner !== 'player' && !hit.has(e.id)) { hit.add(e.id); H.hitEnemy(s, e, damage, { element, chip: true }); } }
        return t < 0x1E - 1;
      });
      return;
    }
    case 'elem': { // family 0x60 (0x80EE2AE): MegaMan standing on the chip's panel (0x80EE3EF[sub]: ElemFlar lava, ElemIce ice,
      // ElemLeaf grass, ElemSand sand, ElemDark poison) sets hit flag 0x04 (0x80EE3F4; ElemDark 0x44) — the doubled attack the
      // descriptions call "Powerful on …" — and the panel turns normal (sub_80E2ACA, effect 0xB). Then a t3 9 flame chain
      // (0x80CE49C → FireSoul's object: 3 flames one panel apart, sprite 0x0C/0x0E in palette = subfamily) from the panel ahead;
      // animation 0xD, the arm (entry 0x2C); the arm moves on at 6, the chip ends at 0x1E + 5 + 1.
      arm('bn4armelem', [[0, 'a0'], [6, 'a1']]);
      const want = ['lava', 'ice', 'grass', 'sand', 'poison'][def.sub], boosted = H.panelType(s, x0, y0) === want;
      if (boosted) { H.setPanel(s, x0, y0, 'normal'); s.events.push({ type: 'elemBoost', name: chip.name }); }
      const dmg = boosted ? damage * 2 : damage;
      for (let k = 0; k < 3; k++) { const x = x0 + 1 + k; if (x > 5 || !H.standable(s, x, y0)) break;
        s.effects.push({ kind: 'bfx', key: 'bn4flame', seq: 'flame', pal: def.sub, x, y: y0, dx: -4, z: 26, t: -(1 + 4 * k), life: 0x1E });
        s.hazards.push({ kind: 'formarea', owner: 'player', at: T + 1 + (k + 1) * 4, x, y: y0, region: 1, damage: dmg, element }); }
      return;
    }
    case 'flame': { // family 0x22 (0x80ECAAE): animation 0xD, the arm (t1 0x5 entry 0xC); 5 frames in animation 0x11 and t3 0x19
      // (0x80CFF80) flames: FlmLine the column 2 ahead (0x80D00D8: its row, above, below), FlmCros (Unk_03 1, 0x80D00F8) that
      // column and the panels before and after it in its row. A flame rises 3 frames, then burns (region 1) for ChipData
      // params[2] frames (40), sound 0x9D. The chip lasts 0x21 + 0xB frames.
      const cx = x0 + 2, cells = [[cx, y0], [cx, y0 - 1], [cx, y0 + 1], ...(def.cross ? [[cx - 1, y0], [cx + 1, y0]] : [])].filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2);
      const burn = def.burn ?? 40;
      arm('bn4armflame', [[0, 'a0'], [5, 'a1']]);
      fn(h => { if (h.t === 5) { p.anim = 's11'; p.animT = 0; } return h.t < 5; });
      for (const [x, y] of cells) {
        if (!H.standable(s, x, y)) continue; // 0x8009ECC: no flame on a hole
        s.effects.push({ kind: 'bfx', key: 'bn4flmline', seq: 'rise', x, y, z: 0, t: -5, life: 3 });
        s.effects.push({ kind: 'bfx', key: 'bn4flmline', seq: 'burn', x, y, z: 0, t: -8, life: burn });
        zone(8, x, y, burn);
      }
      s.events.push({ type: 'sound', id: 0x9D, game: 'bn4' });
      return;
    }
    case 'shot': { // family 0x1E (0x80EC760): animation 0xE (the buster pose), the arm (t1 0x5 entry 0x80EC814[Unk_03]: Heat 6,
      // Bubble 0xE); after 0x80EC818[Unk_03] frames (10) sound 0x8D and t3 0x12 from the panel ahead, one panel a frame
      // (0x80CF4E0). It stops at the first enemy and bursts there over the region of its row in 0x80CF3DC (by ChipData
      // params[1]: HeatShot / Bubbler 2 = also the panel behind, Heat-V / Bub-V 13 = the two diagonal panels behind, HeatSide /
      // BublSide 4 = above and below; HeatSprd / BubSprd 15 = the 3×3 round it — that table's entry is Unk_03), effect 0x29 (fire) / 0x25 (aqua).
      // DrkSpred (sub 3, Unk_03 15): arm entry 0x32 (sprite 0x0C/0x19 palette 3), 0x80EC818[3] = 1 frame, entry 15 of
      // 0x80CF3DC: region 15, effect 0x64 (sprite 0x14/0x04 palette 1).
      const region = [2, 13, 4, 15][def.shape], dark = !!def.dark, burst = dark ? 'bn4darkburst' : element === 'fire' ? 'bn4fireburst' : 'bn4bubburst';
      const D = dark ? 2 : 11, bpal = dark ? 1 : 0;
      let x = x0, started = false;
      if (dark) arm('bn4armspread', [[0, 'a0'], [D, 'a1']], 3); else arm(element === 'fire' ? 'bn4armheat' : 'bn4armbubble', [[0, 'a0'], [11, 'a1']]);
      fn(h => {
        if (h.t < D) return true;
        if (!started) { started = true; s.events.push({ type: 'sound', id: 0x8D, game: 'bn4' }); }
        x += 1; if (x > 5) return false;
        const e = H.at(s, x, y0);
        if (!e || e.owner === 'player') return true;
        const ex = e.x, ey = e.y;
        for (const [dx, dy] of H.REGIONS[region]) {
          const tx = ex + dx, ty = ey + dy; if (tx < 0 || tx > 5 || ty < 0 || ty > 2) continue;
          s.effects.push({ kind: 'bfx', key: burst, seq: 'a', x: tx, y: ty, z: 0, t: 0, life: 40, once: true, pal: bpal });
          const o = H.at(s, tx, ty); if (o && o.owner !== 'player') H.hitEnemy(s, o, damage, { element, chip: true });
        }
        return false;
      });
      return;
    }
    case 'meteors': { // family 0x20 sub 17 (0x80EAE92): the chip ends at once. The target (0x800FC48) is the nearest panel in
      // MegaMan's row holding an enemy, else the nearest enemy panel in it; none: nothing. t4 0x81 (0x80EADF4) then drops 5 meteors
      // on it, one every 0x14 frames from the first frame: t3 0x56 Param1 6 (0x80D85AA, entry 6 of 0x80D8580: sprite 0x0C/0x31,
      // shake 15, the panel left alone), 0x1E frames high up, 0x10 frames down, region 1, effect 0x34, sound 0x70.
      const foes = H.foesOf(s);
      let tx = null;
      for (let x = p.x + 1; x <= 5 && tx == null; x++) if (foes.some(e => e.x === x && e.y === p.y)) tx = x;
      for (let x = p.x + 1; x <= 5 && tx == null; x++) if (H.sideAt(s, x, p.y) === 'e') tx = x;
      if (tx == null) return;
      for (let k = 0; k < 5; k++) s.hazards.push({ kind: 'darkmeteor', owner: 'player', x: tx, y: p.y, start: s.tick + 0x14 * k, land: s.tick + 0x14 * k + 0x1E + 0x10, damage, element, panel: 'none' });
      return;
    }
    case 'repair': { // family 0x20 sub 11 (0x800C720): the chip ends at once. Each of MegaMan's side's 3 object slots holding an object
      // with HP left goes back to its full HP, with effect 7 and sound 0x9A.
      for (const o of s.enemies.filter(e => e.owner === 'player' && e.kind === 'coil' && e.hp > 0).slice(0, 3)) {
        o.hp = o.maxHp; s.effects.push({ kind: 'heal', x: o.x, y: o.y, t: 0 }); // effect 7: sprite 0x0C/0x12, the recovery sparkle s.events.push({ type: 'sound', id: 0x9A, game: 'bn4' });
      }
      return;
    }
    case 'web': { // family 0x20 sub 8–10 (0x80D4EC4, row 1 / 2 / 3 = WhitWeb1 / 2 / 3): the chip ends at once. On every enemy panel of
      // that row (filter 0x20), back column first, a web t3 0x3D (0x80D4D30 — Spidy's web: sprite 0x10/0x1C, HP 1, sound 0xF7)
      // for 0x78 frames; an enemy on it takes the chip's damage (wood) and the web goes (effect 0xF, sound 0x70).
      const y = def.row;
      for (let x = 5; x >= 0; x--) {
        if (H.sideAt(s, x, y) !== 'e' || !H.standable(s, x, y)) continue;
        const spin = { kind: 'bfx', key: 'bn4web', seq: 'spin', x, y, z: 0, t: 0, life: 12 }, net = { kind: 'bfx', key: 'bn4web', seq: 'web', x, y, z: 0, t: -12, life: 0x78 - 12 };
        s.effects.push(spin, net);
        fn(h => {
          const e = H.at(s, x, y);
          if (e && e.owner !== 'player' && e.hp > 0) {
            H.hitEnemy(s, e, damage, { element, chip: true }); spin.life = Math.min(spin.life, spin.t); net.life = Math.min(net.life, Math.max(0, net.t));
            s.effects.push({ kind: 'blast', x, y, t: 0 }); s.events.push({ type: 'sound', id: 0x70, game: 'bn4' }); return false;
          }
          return h.t < 0x78 - 1;
        });
      }
      s.events.push({ type: 'sound', id: 0xF7, game: 'bn4' });
      return;
    }
    case 'fang': { // family 0x34 (0x80ED4C6): MegaMan's animation 0x12; subfamily × 7 + 1 pairs (TwnFng 1, BstFang 8), one every 10
      // frames from the first; then 0x1E frames. Each fang t3 0x51 (0x80D79B8; sprite 0x10/0x27 animation 0, sound 0xA6) leaves
      // MegaMan's panel 4 px a frame up (Param1 1) or down (0) for 6 frames, takes that row's panel, then flies 10 px a frame
      // ahead with region 1 until it hits something or leaves the screen (effect 0x15 where it ends).
      const pairs = def.sub * 7 + 1;
      for (let k = 0; k < pairs; k++) for (const dy of [-1, 1]) {
        let fx = x0 * 40, y = y0 + dy, done = false;
        s.hazards.push({ kind: 'fn', owner: 'player', t: -10 * k, step: h => {
          if (h.t < 0) return true;
          if (h.t === 0) { s.events.push({ type: 'sound', id: 0xA6, game: 'bn4' }); h.fx = { kind: 'bfx', key: 'bn4wallaball', seq: 'spin', x: x0, y: y0, z: 0, t: 0, life: 1e6 }; s.effects.push(h.fx); }
          if (h.t < 6) { h.fx.z = -dy * 4 * (h.t + 1); return true; } // 4 px a frame: 24 px, one row
          if (h.t === 6) { h.fx.y = y; h.fx.z = 0; }
          fx += 10; const x = Math.floor((fx + 20) / 40); h.fx.x = fx / 40;
          if (x > 6 || y < 0 || y > 2) { h.fx.life = h.fx.t; return false; }
          const e = x <= 5 ? H.at(s, x, y) : null;
          if (e && e.owner !== 'player' && e.hp > 0) { H.hitEnemy(s, e, damage, { element, chip: true }); h.fx.life = h.fx.t; s.effects.push({ kind: 'hit', x, y, t: 0 }); return false; }
          return true;
        } });
      }
      return;
    }
    case 'binder': { // family 0x09 sub 3 (0x80EB3FE → 0x80D2748): MegaMan's throw (animation 6, sound 0x90); at frame 9 a Melody t3 0x2D
      // (0x80D2568; sprite 0x04/0x0A, animation 2 in the air, palette params[3] × 2) arcs 0x1A frames (math_getThrowSpeeds,
      // gravity 0xFFFF6000) to the panel 2 ahead. Landing (0x80D26B6) hits it (0x04050601: region 1, 1 frame); on a hole it's
      // gone (effect 0x15); on floor it squats (animation 3) 4 frames, sound 0xC3, and jumps again — onto the same panel if an
      // enemy holds it (0x80D271C), else 2 further ahead. The fourth jump ends 0xD frames in; off the field it ends too.
      const pal = 2 * (def.pal ?? 0), FL = 0x1A; // def.pal = params[3]
      let fx = x0, tx = x0 + 2, lands = 0, k = -9, phase = 'air';
      const fxo = { kind: 'bfx', key: 'melody', seq: 'air', pal, x: x0, y: y0, z: 0, t: 0, life: 1e6 };
      s.events.push({ type: 'sound', id: 0x90, game: 'bn4' });
      fn(h => {
        k++; if (k < 0) return true;
        if (k === 0) { s.effects.push(fxo); }
        if (phase === 'air') {
          const t = k + 1; fxo.x = fx + (tx - fx) * t / FL; fxo.z = (0.375 * FL / 2) * t - 0.1875 * t * t; fxo.seq = 'air';
          if (lands >= 3 && t === FL - 0xD) { fxo.life = fxo.t; return false; }
          if (t < FL) return true;
          fx = tx; fxo.x = tx; fxo.z = 0; lands++;
          if (tx > 5) { fxo.life = fxo.t; return false; }
          const e = H.at(s, tx, y0); if (e && e.owner !== 'player' && e.hp > 0) H.hitEnemy(s, e, damage, { element, chip: true });
          if (!H.standable(s, tx, y0)) { fxo.life = fxo.t; s.effects.push({ kind: 'puff', x: tx, y: y0, t: 0 }); return false; }
          phase = 'land'; k = 0; fxo.seq = 'land'; return true;
        }
        if (k < 4) return true;
        s.events.push({ type: 'sound', id: 0xC3, game: 'bn4' });
        const held = H.at(s, fx, y0); tx = held && held.owner !== 'player' && held.hp > 0 ? fx : fx + 2;
        phase = 'air'; k = 0; return true;
      });
      return;
    }
    case 'seekbom': { // family 0x09 sub 9 (0x80DEEF2): MegaMan's throw, at frame 9. Target (0x80DEF1A): of the panels ahead holding an
      // enemy (flag 0x4000000), the nearest column, then the nearest row; none: the panel past the back of his row's far end
      // (game x 7, row 2). t3 0x8D (0x80DED60; sprite 0x10/0x24 animation 1) arcs 0x28 frames there (gravity 0xFFFFD000); on a
      // hole it's gone (effect 0x15), else it hits region 1 and explodes (0x80E33D4).
      const foes = H.foesOf(s).filter(e => e.x > x0);
      foes.sort((a, b) => (a.x - x0) - (b.x - x0) || Math.abs(a.y - y0) - Math.abs(b.y - y0) || a.y - b.y);
      const tx = foes[0] ? foes[0].x : 6, ty = foes[0] ? foes[0].y : 1, FL = 0x28;
      const fxo = { kind: 'bfx', key: 'bn4seekbom', seq: 'fly', x: x0, y: y0, z: 0, t: 0, life: 1e6 };
      s.events.push({ type: 'sound', id: 0x90, game: 'bn4' });
      fn(h => {
        const t = h.t - 9; if (t < 0) return true;
        if (t === 0) s.effects.push(fxo);
        const u = t + 1; fxo.x = x0 + (tx - x0) * u / FL; fxo.y = y0 + (ty - y0) * u / FL; fxo.z = (FL * 0.1875 / 2) * u - 0.09375 * u * u;
        if (u < FL) return true;
        fxo.life = fxo.t;
        if (tx > 5 || !H.standable(s, tx, ty)) { s.effects.push({ kind: 'puff', x: Math.min(tx, 5), y: ty, t: 0 }); return false; }
        s.effects.push({ kind: 'blast', x: tx, y: ty, t: 0 });
        const e = H.at(s, tx, ty); if (e && e.owner !== 'player' && e.hp > 0) H.hitEnemy(s, e, damage, { element, chip: true });
        return false;
      });
      return;
    }
    case 'propbom': { // family 0x62 (0x80EE532): MegaMan's animation 0x12; 5 frames in, sound 0x8D and a propeller bomb t3 0x8C
      // (0x80DEB70; sprite 0x10/0x2B, HP 10, one of MegaMan's side's field objects: enemy attacks break it) on the panel ahead; the chip
      // ends 0x1E later. The bomb waits 5 frames (animation 1, then 0), then flies params[4] << 12 a frame (1.5 px; ChipData +0x10 → AIData +0x7C at 0x800D514, confirmed). Touching an
      // enemy it blows up there (its own hit, region 1; effect 0, sound 0xC8); past the screen edge it blows up over region 0x11
      // centred on game panel (5, 2) (0x80DECF6): all 3 rows of the back two columns.
      const speed = (def.speed ?? 24) / 16;
      let px = (x0 + 1) * 40; const fxo = { kind: 'bfx', key: 'bn4propbom', seq: 'wait', x: x0 + 1, y: y0, z: 0, t: 0, life: 1e6 };
      fn(h => {
        const t = h.t - 5; if (t < 0) return true;
        if (t === 0) { s.events.push({ type: 'sound', id: 0x8D, game: 'bn4' }); s.effects.push(fxo); if (x0 + 1 > 5) { fxo.life = 0; return false; } h.fieldObj = { hp: 10, x: x0 + 1, y: y0 }; } // one of MegaMan's side's field objects, 10 HP: an enemy attack breaks it
        if (h.fieldObj && h.fieldObj.hp <= 0) { fxo.life = fxo.t; return false; }
        if (t === 5) fxo.seq = 'fly';
        if (t <= 5) return true;
        px += speed; const x = Math.floor((px + 20) / 40); fxo.x = px / 40; h.fieldObj.x = x;
        if (px > 6 * 40 + 20) {
          fxo.life = fxo.t; s.events.push({ type: 'sound', id: 0xC8, game: 'bn4' });
          for (const [dx, dy] of H.REGIONS[0x11]) { const e = H.at(s, 4 + dx, 1 + dy); s.effects.push({ kind: 'blast', x: 4 + dx, y: 1 + dy, t: 0 }); if (e && e.owner !== 'player' && e.hp > 0) H.hitEnemy(s, e, damage, { element, chip: true }); }
          return false;
        }
        const e = x <= 5 ? H.at(s, x, y0) : null;
        if (e && e.owner !== 'player' && e.hp > 0) { fxo.life = fxo.t; H.hitEnemy(s, e, damage, { element, chip: true }); s.effects.push({ kind: 'blast', x, y: y0, t: 0 }); s.events.push({ type: 'sound', id: 0xC8, game: 'bn4' }); return false; }
        return true;
      });
      return;
    }
    case 'sandring': { // family 0x47 (0x80EDC5A), params[3] 3: MegaMan's animation 0x12, no arm; 5 frames in, t3 0x6D (ThunderSoul's ball
      // object, entry 3 of 0x80DAFB0: sprite 0x0C/0x3A, 10 px a frame, sound 0x8D) from the panel ahead. It goes to the first
      // thing it touches (its hit: 0 damage, flags 1), and that panel turns to sand (0x8009DC4 type 10); off the field it's gone.
      let px = (x0 + 1) * 40; const fxo = { kind: 'bfx', key: 'bn4sandring', seq: 'ring', x: x0 + 1, y: y0, z: 0, t: 0, life: 1e6 };
      fn(h => {
        const t = h.t - 5; if (t < 0) return true;
        if (t === 0) { s.events.push({ type: 'sound', id: 0x8D, game: 'bn4' }); s.effects.push(fxo); }
        else px += 10;
        const x = Math.floor((px + 20) / 40); fxo.x = px / 40;
        if (x > 5) { fxo.life = fxo.t; return false; }
        const e = H.at(s, x, y0);
        if (e && e.owner !== 'player' && e.hp > 0) { fxo.life = fxo.t; if (damage > 0) H.hitEnemy(s, e, damage, { element, chip: true }); H.setPanel(s, x, y0, 'sand'); return false; }
        return true;
      });
      return;
    }
    case 'drkcanon': { // family 0xB sub 3 (0x80EB854, BN4's Cannon code): animation 9; the arm 0x80EB9B4[3] = entry 0x30 (sprite
      // 0x0C/0x01, the Cannon arm, palette 3); at frame 0xF sound 0x8C and the shot (0x80CD45A) down the row to the first
      // enemy, region 0x80EB9BB[3] = 1; done at 0x1D. Power 1046: max HP − HP, at most 999 (0x80195AE).
      arm('bn4cannon', [[0, 'cannon']], 3);
      fn(h => {
        if (h.t < 0xF) return true;
        s.events.push({ type: 'sound', id: 0x8C, game: 'bn4' });
        for (let x = x0 + 1; x <= 5; x++) { const e = H.at(s, x, y0); if (e && e.owner !== 'player') { H.hitEnemy(s, e, damage, { element, chip: true }); s.effects.push({ kind: 'blast', x, y: y0, t: 0 }); break; } }
        return false;
      });
      return;
    }
    case 'darkbomb': { // family 9 sub 2 (0x80EB41C): animation 6, the hand bomb 0x80EB4EC[2] = entry 0x11 (sprite 0x0C/0x02 palette
      // 3), sound 0x90; at frame 9 the bomb, 0x80EB4C4[2] = 0x80CE2B8 (MiniBomb's): t3 8 kind 6 (0x80CE088: palette 3), 48 px up,
      // 40 frames to 3 panels ahead (0x20666 up, 0x2800 less a frame), region 1; done at 0x15.
      arm('bn4bomb', [[0, 'hold'], [9, 'none']], 3);
      s.events.push({ type: 'sound', id: 0x90, game: 'bn4' });
      const tx = x0 + 3, FL = 40, fxo = { kind: 'bfx', key: 'bn4bomb', seq: 'fly', x: x0, y: y0, z: 48, t: 0, life: 1e6, pal: 3 };
      fn(h => {
        const t = h.t - 9; if (t < 0) return true;
        if (t === 0) s.effects.push(fxo);
        const u = t + 1; fxo.x = x0 + (tx - x0) * u / FL; fxo.z = Math.max(0, 48 + (0x20666 / 65536) * u - (0x2800 / 65536) * u * (u + 1) / 2);
        if (u < FL) return true;
        fxo.life = fxo.t;
        if (tx > 5 || !H.standable(s, tx, y0)) { if (tx <= 5) s.effects.push({ kind: 'puff', x: tx, y: y0, t: 0 }); return false; }
        s.effects.push({ kind: 'blast', x: tx, y: y0, t: 0 });
        const e = H.at(s, tx, y0); if (e && e.owner !== 'player') H.hitEnemy(s, e, damage, { element, chip: true });
        return false;
      });
      return;
    }
    case 'drkvulcn': { // family 0x1F sub 4 (0x80EC864): animation 0xD, then 0x11; the arm entry 0x31 (sprite 0x0C/0x1D, palette 3)
      // one animation on. 0x80EC934[4] = 24 shots, the first at once, then one every 11 frames (0x80EC8BA), sound 0xBB: the shot
      // 0x80CF596 down the row to the first enemy, Unk_03 14 → 0x80CF3DC entry 14: region 2 (it and the panel behind), effect
      // 0x6A (sprite 0x14/0x0F palette 2).
      arm('bn4armvulcan', [[0, 'a0'], [1, 'a1']], 3);
      let n = 0;
      fn(h => {
        if (h.t < 1 || (h.t - 1) % 11) return true;
        s.events.push({ type: 'sound', id: 0xBB, game: 'bn4' });
        for (let x = x0 + 1; x <= 5; x++) { const e = H.at(s, x, y0); if (!e || e.owner === 'player') continue;
          for (const [dx, dy] of H.REGIONS[2]) { const o = H.at(s, x + dx, y0 + dy); if (o && o.owner !== 'player') H.hitEnemy(s, o, damage, { element, chip: true }); }
          s.effects.push({ kind: 'bfx', key: 'bn4darkvulchit', seq: 'a', x, y: y0, z: 8 * (1 + (n & 3)), t: 0, life: 30, once: true, pal: 2 }); break; }
        return ++n < 24;
      });
      return;
    }
    case 'pitrng': { // family 0x20 sub 13 (0x80E9A36 → t4 0x6C, 0x80E999C): the chip ends at once; 3 boomerangs t3 0x32 (0x80D3430,
      // Param 5: 8 / 4.8 px a frame, 0x80D31EC — BN6 Boomer's speeds), one every 0xF frames from the first, at game column 1 in
      // rows 3, 1, 3 (row 1 + 2 × (count & 1)), 16 up; from the top row it comes down the far column (0x80D3294).
      for (let k = 0; k < 3; k++) { const fy = k === 1 ? 0 : 2; s.hazards.push({ kind: 'boomer', owner: 'player', fx: 0, fy, down: fy === 0, leg: 0, vx: 8 / 40, vy: 4.8 / 24, last: null, damage, element, wait: 0xF * k }); }
      return;
    }
    case 'breath': { // family 0x33 (0x80ED412): body animation 0xD, the arm (t1 0x5 entry 0x17 + row); 6 frames in t3 0x36 (0x80D3A7C) on
      // the panel ahead. Its row (ChipData params[1]: 0 fire, 1 aqua, 2 wood, 3 elec) picks the hit (0x80D3BE4: flinch + flash, the
      // element), the region (0x80D3C0C: 1 / 2 / 4 / 3), the effect (0x80D3BF8) and the panel it leaves (0x80D3DF4). It hits its own
      // panel at once and the 3 panels of the next column 15 frames later (0x80D3B6C each, only on a floor panel); the panels turn
      // 0x28 and 0x36 frames in (0x80D3DB6 → 0x8009DC4, a panel that exists; timer 0xBE). It lasts 0x37 frames.
      const R = def.row, region = [1, 2, 4, 3][R], fx = ['bn4breathfire', 'bn4breathaqua', 'bn4breathwood', 'bn4breathelec'][R];
      const x1 = x0 + 1, x2 = x0 + 2, start = 6;
      arm(R ? 'bn4armbreath' : 'bn4armbreathf', [[0, 'a0'], [6, 'a2']], [0, 0, 2, 4][R]);
      const panels = [[x1, y0, 0], [x2, y0 - 1, 15], [x2, y0, 15], [x2, y0 + 1, 15]].filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2);
      for (const [x, y, d] of panels) {
        if (!H.standable(s, x, y)) continue;
        area(start + d, x, y, region);
        s.effects.push({ kind: 'bfx', key: fx, seq: 'a', x, y, z: 0, t: -(start + d), life: 0x37 - d, once: true });
      }
      fn(h => {
        const t = h.t - start, turn = (x, y) => { if (!H.panelAt(s, x, y) || !H.standable(s, x, y)) return; if (PANEL[element] === 'cracked') H.crackPanel(s, x, y); else H.setPanel(s, x, y, PANEL[element]); };
        if (t === 0x37 - 0xF) turn(x1, y0);
        if (t === 0x37 - 1) for (const [x, y, d] of panels) if (d) turn(x, y);
        return t < 0x37;
      });
      return;
    }
  }
}
