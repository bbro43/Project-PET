// BN4 chips the app adds (data/bn4-chips.mjs, owner 6 Dec 2026: only chips the app lacks under any name). Each is read from
// the BN4 Red Sun US ROM: the chip's family (ChipData +0xB) picks MegaMan's attack (list 0x80EAEFC, by family), family 0xC
// its subfamily's spawner (0x80220E0). The engine sets the chip state (lock, body animation) from BN4_CHIP_BEHAVIOUR in
// data/rules.mjs and calls bn4Attack for the effect. H: the engine's helpers (at, hitEnemy, foesOf, setPanel, breakPanel,
// crackPanel, panelType, standable, REGIONS).

const PANEL = { fire: 'lava', aqua: 'ice', wood: 'grass', elec: 'broken' }; // 0x80D3DF4 [8, 7, 6, 3] by element row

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
    case 'magbolt': { // family 0x59 (0x80EE012): animation 0xD, the arm (entry 0x23 + sub); 6 frames in the bolt t3 0x75
      // (0x80DBD72) rides the panel ahead of MegaMan (MagShok, Unk_03 3: also above and below) for 0x1E frames with the chip's
      // damage, sound 0xB9 every 16; then 0xA. Not modelled: each of those frames also puts a 0-damage hit with modifier 0x08
      // (MagShok 0x81 / 0x82 by side) on the panel ahead (0x80EE10C) — taken to be the magnet's pull, not traced.
      arm('bn4armmag', [[0, 'a0'], [6, 'a1'], [6 + 0x1E, 'a2']]);
      const rows = def.wide ? [-1, 0, 1] : [0], hit = new Set();
      fn(h => {
        const t = h.t - 6; if (t < 0) return true;
        if (t % 16 === 0) s.events.push({ type: 'sound', id: 0xB9, game: 'bn4' });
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
      // BublSide 4 = above and below), effect 0x29 (fire) / 0x25 (aqua).
      const region = [2, 13, 4][def.shape], burst = element === 'fire' ? 'bn4fireburst' : 'bn4bubburst';
      let x = x0, started = false;
      arm(element === 'fire' ? 'bn4armheat' : 'bn4armbubble', [[0, 'a0'], [11, 'a1']]);
      fn(h => {
        if (h.t < 11) return true;
        if (!started) { started = true; s.events.push({ type: 'sound', id: 0x8D, game: 'bn4' }); }
        x += 1; if (x > 5) return false;
        const e = H.at(s, x, y0);
        if (!e || e.owner === 'player') return true;
        const ex = e.x, ey = e.y;
        for (const [dx, dy] of H.REGIONS[region]) {
          const tx = ex + dx, ty = ey + dy; if (tx < 0 || tx > 5 || ty < 0 || ty > 2) continue;
          s.effects.push({ kind: 'bfx', key: burst, seq: 'a', x: tx, y: ty, z: 0, t: 0, life: 40, once: true });
          const o = H.at(s, tx, ty); if (o && o.owner !== 'player') H.hitEnemy(s, o, damage, { element, chip: true });
        }
        return false;
      });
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
        const t = h.t - start, turn = (x, y) => { if (!H.panelAt(s, x, y) || !H.standable(s, x, y)) return; if (PANEL[element] === 'broken') H.breakPanel(s, x, y); else H.setPanel(s, x, y, PANEL[element]); };
        if (t === 0x37 - 0xF) turn(x1, y0);
        if (t === 0x37 - 1) for (const [x, y, d] of panels) if (d) turn(x, y);
        return t < 0x37;
      });
      return;
    }
  }
}
