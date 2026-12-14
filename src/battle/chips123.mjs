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
    case 'airshoes': s.navi.airShoes = true; return; // "Can stand on empty squares": AirShoes for the rest of the battle
    case 'balance': { // "Both HP reduced by half"
      p.hp = Math.max(1, Math.floor(p.hp / 2));
      for (const e of H.foesOf(s)) if (e.hp > 0 && !e.noHp) e.hp = Math.max(1, Math.floor(e.hp / 2));
      return;
    }
  }
}
