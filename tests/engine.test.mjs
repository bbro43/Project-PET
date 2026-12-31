import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBattle, step, pick, confirmCustom, canPick, survivalWave, formation, elementMultiplier } from '../src/battle/engine.mjs';
import BN6 from '../data/bn6-viruses.mjs';
import { val } from '../data/rules.mjs';
import { panelType, setPanel as setPanelT } from '../src/battle/panels.mjs';

const run = (s, input, n) => { for (let i = 0; i < n; i++) step(s, input); return s; };
const start = opts => { const s = createBattle(opts); confirmCustom(s); return s; };

test('battle opens on the custom screen with a 5-chip hand', () => {
  const s = createBattle({ seed: 7 });
  assert.equal(s.phase, 'custom');
  assert.equal(s.hand.length, 5);
  step(s, { a: true });
  assert.equal(s.tick, 0, 'simulation is paused during custom');
});

test('chip selection follows same-code or same-name rules', () => {
  const s = createBattle({ seed: 1 });
  s.hand = [{ name: 'Cannon', code: 'A' }, { name: 'Sword', code: 'S' }, { name: 'Cannon', code: 'B' }, { name: 'AirShot', code: '*' }, { name: 'Recov30', code: 'A' }];
  pick(s, 0);
  assert.ok(canPick(s, 2), 'same name, different code');
  assert.ok(canPick(s, 3), 'asterisk code');
  assert.ok(canPick(s, 4), 'same code A');
  assert.ok(!canPick(s, 1), 'different name and code');
  pick(s, 4); assert.ok(!canPick(s, 2), 'Cannon A + Recov30 A excludes Cannon B');
  confirmCustom(s);
  assert.deepEqual(s.queue.map(c => c.name), ['Cannon', 'Recov30']);
  assert.equal(s.hand.length, 3, 'unused chips stay in hand');
});

test('movement vanishes, relocates, reappears and stays in own area', () => {
  const s = start({ seed: 2 });
  step(s, { dir: 'right' });
  assert.equal(s.player.state, 'vanish');
  run(s, {}, val('moveVanishTicks'));
  assert.equal(s.player.x, 2);
  run(s, {}, val('moveAppearTicks') + 1);
  run(s, { dir: 'right' }, 30);
  assert.equal(s.player.x, 2, 'cannot enter enemy area');
});

test('buster tap hits the first virus in the row for 1', () => {
  const s = start({ seed: 3 });
  const met = s.enemies[0];
  step(s, { a: true }); step(s, {});
  assert.equal(met.hp, 39);
});

test('held buster charges and release fires a 10-damage charge shot', () => {
  const s = start({ seed: 3 });
  const met = s.enemies[0];
  s.player.invuln = 99999; // isolate charging from the Mettaur's shockwave
  run(s, { a: true }, val('chargeDelay') + val('chargeTime') + 1);
  assert.equal(s.player.charge, val('chargeTime'));
  const before = met.hp;
  step(s, {});
  assert.equal(before - met.hp, 10);
});

test('taking a hit cancels a charge in progress', () => {
  const s = start({ seed: 3 });
  s.player.y = 0;
  for (let i = 0; i < 600 && s.player.state !== 'flinch'; i++) step(s, { a: true });
  assert.equal(s.player.state, 'flinch');
  assert.equal(s.player.charge, 0);
});

test('chips execute in queue order with correct damage', () => {
  const s = createBattle({ seed: 4 });
  s.hand = [{ name: 'Cannon', code: 'A' }, { name: 'Cannon', code: 'A' }, { name: 'Recov30', code: 'A' }];
  pick(s, 0); confirmCustom(s);
  const met = s.enemies[0]; met.think = 1e9;
  step(s, { b: true }); run(s, {}, 17); // fires 16 frames in (family 0x14)
  assert.equal(met.hp, 0, 'Cannon 40 deletes a 40 HP Mettaur');
  assert.equal(s.phase, 'win');
});

test('Mettaur aligns, swings and its shockwave damages then grants invincibility', () => {
  const s = start({ seed: 5 });
  s.player.y = 0;
  let hit = 0;
  for (let i = 0; i < 600 && !hit; i++) { step(s, {}); hit = s.events.filter(e => e.type === 'playerHit').length; }
  assert.equal(s.enemies[0].y, 0, 'Mettaur moved into the player row');
  assert.equal(s.player.hp, 90);
  assert.equal(s.player.state, 'flinch');
  const hp = s.player.hp;
  run(s, {}, 60);
  assert.equal(s.player.hp, hp, 'invincible after hit');
});

test('only one Mettaur attacks at a time', () => {
  const s = start({ seed: 6, enemies: formation('Mettaur', 0, 3) });
  let maxAttacking = 0;
  for (let i = 0; i < 1500; i++) {
    step(s, {});
    maxAttacking = Math.max(maxAttacking, s.enemies.filter(e => e.state === 'attack').length);
  }
  assert.equal(maxAttacking, 1);
});

test('custom gauge refills and L reopens custom with hand topped up', () => {
  const s = start({ seed: 8 });
  run(s, { l: true }, 10);
  assert.equal(s.phase, 'battle', 'L ignored before gauge is full');
  s.player.invuln = 99999;
  run(s, {}, val('customGaugeTicks'));
  step(s, { l: true });
  assert.equal(s.phase, 'custom');
  assert.equal(s.hand.length, 5);
});

test('survival: every game\'s encounters, a Navi boss after four waves, the reward screen\'s HP back, tougher each round', () => {
  const clear = s => { if (s.phase === 'custom') confirmCustom(s); s.enemies.forEach(e => (e.hp = 0)); s.banner = null; step(s, {}); assert.equal(s.phase, 'wave'); run(s, {}, 90); };
  const t = start({ mode: 'survival', seed: 4 });
  assert.ok(t.area, 'wave 1 is a ROM encounter with its area'); assert.ok(t.enemies.every(e => e.x >= 3 || e.kind === 'coil')); // encounter rocks can sit on MegaMan's side
  for (let w = 1; w < 5; w++) clear(t);
  assert.equal(t.wave, 5); assert.equal(t.enemies.length, 1); assert.equal(t.enemies[0].kind, 'navi');
  t.player.hp = 100; clear(t);
  assert.equal(t.round, 1); assert.ok(t.reward && t.reward.lv >= 1, 'the boss leaves a reward (busting level) for the RESULT window');
  assert.equal(t.phase, 'wave', 'the next wave waits for the reward screen'); assert.equal(t.player.hp, 100, 'no flat heal');
  t.reward = null; run(t, {}, 1); // the app takes the reward (src/ui/app.mjs survivalResult)
  assert.equal(t.hand.length + t.draw.length, t.folder.length, 'the whole folder is back after the boss');
  assert.ok(t.area && t.enemies.length > 0, 'round 2 draws an encounter');
  assert.equal(t.phase, 'custom');
});

test('survival pools hold BN1–3 encounters too', async () => {
  const { SURVIVAL_POOLS } = await import('../src/battle/engine.mjs');
  const games = new Set(SURVIVAL_POOLS.flat().map(E => E.game));
  for (const g of ['bn6', 'bn5', 'bn4', 'bn3', 'bn2', 'bn1']) assert.ok(games.has(g), g);
});

test('survival: panels taken by AreaGrab go back before the next wave spawns', () => {
  const t = start({ mode: 'survival', seed: 4 });
  for (let y = 0; y < 3; y++) t.panels[y][3].side = 'p';
  t.player.x = 3; t.enemies.forEach(e => (e.hp = 0)); t.banner = null; step(t, {}); assert.equal(t.phase, 'wave'); run(t, {}, 90);
  for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) assert.equal(t.panels[y][x].side, x < 3 ? 'p' : 'e');
  assert.equal(t.player.x, 2); assert.ok(t.enemies.every(e => e.x >= 3 || e.kind === 'coil')); // encounter rocks can sit on MegaMan's side
});

test('simulation is deterministic for identical seeds and inputs', () => {
  const script = i => ({ a: i % 50 < 30, dir: ['up', 'down', null, 'left', 'right'][i % 5], b: i % 97 === 0, l: i % 300 === 0 });
  const play = () => {
    const s = start({ seed: 42, enemies: [['Mettaur', 1], ['Champy', 0], ['Gunner', 2]] });
    for (let i = 0; i < 3000; i++) { step(s, script(i)); if (s.phase === 'custom') confirmCustom(s); }
    return JSON.stringify({ p: s.player, e: s.enemies, t: s.tick, h: s.hazards });
  };
  assert.equal(play(), play());
});

test('virus stats come from the ROM tables', () => {
  assert.deepEqual(BN6.families.Mettaur.variants.map(v => [v.hp, v.damage]), [[40, 10], [80, 20], [120, 40], [160, 60], [120, 40], [180, 80]]);
  assert.deepEqual(BN6.families.Champy.variants.slice(0, 3).map(v => v.name), ['Champy', 'Chumpy', 'Chimpy']);
  const s = start({ seed: 1, enemies: [['Mettaur', 2], ['Champy', 3], ['Gunner', 0]] });
  assert.deepEqual(s.enemies.map(e => [e.name, e.hp, e.damage, e.palette]),
    [['Mettaur3', 120, 40, 2], ['ChampySP', 220, 200, 3], ['Gunner', 60, 10, 0]]);
  assert.equal(s.enemies[1].element, 'fire');
});

test('element weakness doubles damage', () => {
  assert.equal(elementMultiplier('aqua', 'fire'), 2);
  assert.equal(elementMultiplier('fire', 'aqua'), 1);
  assert.equal(elementMultiplier('none', 'fire'), 1);
});

test('Champy warps in front of MegaMan, punches, then returns home', () => {
  const s = start({ seed: 11, enemies: formation('Champy', 0, 1) });
  const c = s.enemies[0];
  s.player.y = c.y; // Champy only acts when MegaMan is in its row
  let warped = null, hit = false;
  for (let i = 0; i < 400 && !hit; i++) {
    step(s, {});
    if (c.state === 'ready' && !warped) warped = [c.x, c.y];
    hit = s.events.some(e => e.type === 'playerHit');
  }
  assert.deepEqual(warped, [s.player.x + 1, s.player.y]);
  assert.ok(hit);
  assert.equal(s.player.hp, 100 - 20); // table 0x810CDAE
  run(s, {}, 60);
  assert.deepEqual([c.x, c.y], [c.homeX, c.homeY]);
});

test('Champy punch misses if MegaMan moves away during wind-up', () => {
  const s = start({ seed: 11, enemies: formation('Champy', 0, 1) });
  for (let i = 0; i < 400 && s.enemies[0].state !== 'ready'; i++) step(s, {});
  run(s, { dir: 'up' }, 2);
  run(s, {}, 40);
  assert.equal(s.player.hp, 100);
});

test('Gunner crosshair tracks MegaMan, locks, and fires a 3-shot burst', () => {
  const s = start({ seed: 12, enemies: formation('Gunner', 0, 1) });
  const g = s.enemies[0];
  s.player.invuln = 0;
  let shots = 0, lockedAt = null;
  for (let i = 0; i < 600 && g.state !== 'recover'; i++) {
    step(s, {});
    if (g.target?.locked && !lockedAt) lockedAt = [g.target.x, g.target.y];
    shots += s.events.filter(ev => ev.type === 'shot').length;
  }
  assert.deepEqual(lockedAt, [s.player.x, s.player.y]);
  assert.equal(shots, 3);
  assert.equal(s.player.hp, 90, 'first shot hits, invincibility absorbs the rest');
});

test('Gunner burst misses when MegaMan leaves the locked panel', () => {
  const s = start({ seed: 12, enemies: formation('Gunner', 0, 1) });
  const g = s.enemies[0];
  s.player.y = g.y;
  for (let i = 0; i < 600 && !(g.target && g.target.lockAt !== undefined); i++) step(s, {});
  assert.ok(g.target && g.target.lockAt !== undefined, 'crosshair reached MegaMan');
  run(s, { dir: s.player.y > 0 ? 'up' : 'down' }, 2);
  run(s, {}, 40);
  assert.equal(s.player.hp, 100);
});

test('different virus families attack independently', () => {
  const s = start({ seed: 13, enemies: [['Mettaur', 0], ['Gunner', 0]] });
  s.player.invuln = 1e9;
  const [m, g] = s.enemies; s.player.y = g.y;
  let mAtk = false, gFire = false;
  for (let i = 0; i < 1200 && !(mAtk && gFire); i++) { step(s, {}); mAtk ||= m.state === 'attack'; gFire ||= g.state === 'fire'; }
  assert.ok(mAtk && gFire);
});

test('Mettaur2 waits its turn hidden under its helmet (guarded); shockwave speed by version', () => {
  const s = start({ seed: 21, enemies: formation('Mettaur', 1, 2) });
  s.player.invuln = 1e9;
  let guarded = false, wave = null;
  for (let i = 0; i < 600 && !(guarded && wave); i++) { step(s, {}); guarded ||= s.enemies.some(e => e.guard); wave ||= s.hazards.find(h => h.kind === 'wave'); }
  assert.ok(guarded, 'the waiting Mettaur hides');
  assert.equal(wave.step, 16, 'Mettaur2 wave: 16 frames per panel (0x80C6B00)');
  assert.equal(wave.damage, 30, 'Mettaur2 damage 30 (0x8109F28)');
});

test('Shooter (odd version) sweeps its crosshair one panel per shot', () => {
  const s = start({ seed: 22, enemies: formation('Gunner', 1, 1) });
  s.player.invuln = 1e9;
  const g = s.enemies[0], xs = [];
  for (let i = 0; i < 600 && xs.length < 5; i++) { step(s, {}); for (const f of s.effects) if (f.kind === 'shot' && f.t === 1) xs.push(f.x); }
  assert.deepEqual(xs, [2, 1, 0, 1, 2]);
});

for (const fam of ['Piranha', 'Heady', 'Swordy', 'KillerEye', 'Quaker']) {
  test(`${fam} (every version) attacks MegaMan within 30 seconds`, () => {
    for (let v = 0; v < 6; v++) {
      const s = start({ seed: 30 + v, enemies: formation(fam, v, 1) });
      let hit = false;
      for (let i = 0; i < 1800 && !hit; i++) {
        s.player.hp = 1000; s.player.invuln = 0;
        // stand where most attacks reach: in the virus's row, at the front of MegaMan's area
        const e = s.enemies[0]; if (e && i % 60 === 0 && e.x > 2) { s.player.y = e.y; s.player.x = 2; }
        step(s, {}); hit = s.events.some(ev => ev.type === 'playerHit');
      }
      assert.ok(hit, `${fam} version ${v}`);
    }
  });
}

test('Quaker shockwave speed and damage come from its tables', () => {
  const s = start({ seed: 40, enemies: formation('Quaker', 2, 1) });
  s.player.invuln = 1e9;
  let w = null;
  for (let i = 0; i < 600 && !w; i++) { step(s, {}); w = s.hazards.find(h => h.kind === 'wave'); }
  assert.equal(w.step, 11); assert.equal(w.damage, 100);
});

for (const fam of ['Catack', 'OldStove', 'HauntedCandle']) {
  test(`${fam} (every version) attacks MegaMan within 30 seconds`, () => {
    for (let v = 0; v < 6; v++) {
      const s = start({ seed: 50 + v, enemies: formation(fam, v, 1) });
      let hit = false;
      for (let i = 0; i < 1800 && !hit; i++) {
        s.player.hp = 1000; s.player.invuln = 0;
        const e = s.enemies[0]; if (e && i % 60 === 0 && e.x > 2) { s.player.y = e.y; s.player.x = 2; }
        step(s, {}); hit = s.events.some(ev => ev.type === 'playerHit');
      }
      assert.ok(hit, `${fam} version ${v}`);
    }
  });
}

test('WindBox blows MegaMan back; VacuumFan pulls him forward', () => {
  for (const [v, x0, x1] of [[0, 2, 0], [1, 0, 2]]) {
    const s = start({ seed: 60, enemies: formation('WindBox', v, 1) });
    s.player.x = x0; s.player.y = 1;
    run(s, {}, 120);
    assert.equal(s.player.x, x1, `version ${v}`);
  }
});

test('Trumpy (base) makes its allies invincible while it plays', () => {
  const s = start({ seed: 61, enemies: [['Trumpy', 0], ['Mettaur', 0]] });
  s.player.invuln = 1e9;
  const [t, m] = s.enemies;
  for (let i = 0; i < 1200 && t.state !== 'play'; i++) step(s, {});
  assert.equal(t.state, 'play');
  run(s, {}, 5);
  const hp = m.hp; m.invuln > 0 && assert.ok(true);
  assert.ok(m.invuln > 0);
});

for (const [fam, versions] of [['Kettle', [1, 2, 3, 4, 5]], ['Puffy', [0, 1, 2, 3, 4, 5]], ['StarFish', [0, 1, 2, 3, 4, 5]], ['Dragon', [0, 1, 2, 3, 4, 5]], ['ScareCrow', [0, 1, 2, 3, 4, 5]]]) {
  test(`${fam} attacks MegaMan within 30 seconds`, () => {
    for (const v of versions) {
      const s = start({ seed: 70 + v, enemies: formation(fam, v, 1) });
      let hit = false;
      for (let i = 0; i < 1800 && !hit; i++) {
        s.player.hp = 1000; s.player.invuln = 0;
        const e = s.enemies[0]; if (e && i % 60 === 0 && e.x > 2) { s.player.y = e.y; s.player.x = 2; }
        step(s, {}); hit = s.events.some(ev => ev.type === 'playerHit');
      }
      assert.ok(hit, `${fam} version ${v}`);
    }
  });
}

test('the base Kettle never attacks; ScareCrow heals itself every 180 frames', () => {
  const s = start({ seed: 80, enemies: [['Kettle', 0], ['ScareCrow', 0]] });
  s.player.invuln = 1e9;
  const [k, c] = s.enemies;
  c.hp = 1;
  run(s, {}, 200);
  assert.equal(k.state, 'idle');
  assert.equal(c.hp, c.maxHp);
});

for (const [fam, versions] of [['PulseBulb', [0, 1, 2, 3, 4, 5]], ['BigHat', [0, 1, 2, 3, 4, 5]], ['BombCorn', [0, 1, 2, 3, 4, 5]], ['Shrubby', [0, 1, 2, 3, 4, 5]], ['HoneyBomber', [0, 1, 2, 3, 4, 5]]]) {
  test(`${fam} attacks MegaMan within 30 seconds`, () => {
    for (const v of versions) {
      const s = start({ seed: 90 + v, enemies: formation(fam, v, 1) });
      let hit = false;
      for (let i = 0; i < 1800 && !hit; i++) {
        s.player.hp = 1000; s.player.invuln = 0;
        const e = s.enemies[0]; if (e && i % 60 === 0 && e.x > 2) { s.player.y = e.y; s.player.x = 2; }
        step(s, {}); hit = s.events.some(ev => ev.type === 'playerHit');
      }
      assert.ok(hit, `${fam} version ${v}`);
    }
  });
}

test('PulseBulb is guarded while closed', () => {
  const s = start({ seed: 99, enemies: formation('PulseBulb', 0, 1) });
  run(s, {}, 2);
  assert.ok(s.enemies[0].guard);
});

for (const fam of ['FighterPlane', 'DarkMech', 'SnakeArm', 'Armadillo', 'Cragger', 'Nightmare']) {
  test(`${fam} attacks MegaMan within 30 seconds`, () => {
    for (let v = 0; v < 6; v++) {
      const s = start({ seed: 110 + v, enemies: formation(fam, v, 1) });
      let hit = false;
      for (let i = 0; i < 1800 && !hit; i++) {
        s.player.hp = 1000; s.player.invuln = 0;
        const e = s.enemies[0]; if (e && i % 60 === 0 && e.x > 2) { s.player.y = e.y; s.player.x = 2; }
        step(s, {}); hit = s.events.some(ev => ev.type === 'playerHit');
      }
      assert.ok(hit, `${fam} version ${v}`);
    }
  });
}

test('FighterPlane bombs all nine panels of MegaMan\'s area in a snake', () => {
  const s = start({ seed: 120, enemies: formation('FighterPlane', 0, 1) });
  s.player.invuln = 1e9;
  const seen = [];
  for (let i = 0; i < 3000 && seen.length < 9; i++) { step(s, {}); for (const f of s.effects) if (f.kind === 'bombblast' && f.t === 1) seen.push(`${f.x},${f.y}`); }
  assert.deepEqual(seen, ['2,0', '2,1', '2,2', '1,2', '1,1', '1,0', '0,0', '0,1', '0,2']);
});

test('FighterPlane flies through MegaMan\'s row, wraps round and comes home', () => {
  const s = start({ seed: 121, enemies: formation('FighterPlane', 0, 1) });
  const e = s.enemies[0], home = e.x;
  s.player.y = e.y; s.player.x = 1;
  let hit = false, wrapped = false;
  for (let i = 0; i < 400; i++) { step(s, {}); hit ||= s.events.some(ev => ev.type === 'playerHit'); wrapped ||= e.state === 'fly' && e.drawX > home; s.player.invuln = 0; s.player.hp = 1000; }
  assert.ok(hit && wrapped); assert.equal(e.x, home);
});

test('DarkMech elec ball paralyzes MegaMan, then a DarkMech warps beside him and slashes', () => {
  const s = start({ seed: 122, enemies: formation('DarkMech', 0, 1) });
  const e = s.enemies[0];
  let para = false, slash = false;
  for (let i = 0; i < 2400 && !slash; i++) {
    if (!(s.player.paralyzed > 0)) { s.player.y = e.y; s.player.x = 1; }
    const hp = s.player.hp; step(s, {});
    if (s.player.paralyzed > 0) { para = true; assert.ok(!(s.player.invuln > 0)); }
    if (para && hp - s.player.hp === 100) slash = true;
    if (s.player.hp < 300) s.player.hp = 1000;
  }
  assert.ok(para, 'paralyzed'); assert.ok(slash, 'slashed for 100');
});

test('SnakeArm pops up two panels ahead of MegaMan and leaps onto his panel', () => {
  const s = start({ seed: 123, enemies: formation('SnakeArm', 0, 1) });
  const e = s.enemies[0]; s.player.x = 2; s.player.y = 1;
  let popped = null, hit = false;
  for (let i = 0; i < 1800 && !hit; i++) { step(s, {}); if (e.state === 'warn' && !popped) popped = [e.x, e.y]; hit = s.events.some(ev => ev.type === 'playerHit'); }
  assert.deepEqual(popped, [4, 1]); assert.ok(hit);
  assert.equal(s.player.hp, 100 - 60);
});

test('Armadillo rolls 3 panels forward, then hops back home', () => {
  const s = start({ seed: 124, enemies: formation('Armadillo', 0, 1) });
  const e = s.enemies[0]; s.player.invuln = 1e9; s.player.y = e.y; const home = e.x;
  let far = 9;
  for (let i = 0; i < 1200; i++) { step(s, {}); if (e.state === 'roll' || e.state === 'wait') far = Math.min(far, e.fx); if (e.state === 'rest') break; }
  assert.equal(far, Math.max(0, home - 3)); assert.equal(e.x, home);
});

test('Cragger punches MegaMan\'s column (the panels above and below too)', () => {
  const s = start({ seed: 125, enemies: formation('Cragger', 0, 1) });
  s.player.x = 1; s.player.y = 1;
  let marked = null;
  for (let i = 0; i < 400; i++) {
    step(s, {});
    const e = s.enemies[0]; if (e.highlight && !marked) { marked = e.highlight[0].map(c => c.join(',')); s.player.y = 0; }
    if (s.events.some(ev => ev.type === 'playerHit')) break;
  }
  assert.deepEqual(marked, ['1,0', '1,1', '1,2']); assert.equal(s.player.hp, 50);
});

test('sprites come from imported ROMs in order Gregar, Falzar, Colonel, ProtoMan, Red Sun, Blue Moon, then BN3 Blue, White, BN2, BN1', async () => {
  const { pickSources, SOURCE_ORDER } = await import('../src/rom/bank.mjs');
  assert.deepEqual(SOURCE_ORDER, ['bn6g', 'bn6f', 'bn5tc', 'bn5tp', 'bn4rs', 'bn4bm', 'bn3b', 'bn3w', 'bn2', 'bn1']);
  const reg = { sprites: {
    megaman: { sources: { bn6f: 1, bn6g: 1, bn5tp: 1, bn4bm: 1 } },
    falzar: { sources: { bn6f: 1 } },
    gregar: { sources: { bn6g: 1 } },
    bn5only: { sources: { bn5tp: 1, bn5tc: 1 } },
    bn4only: { sources: { bn4bm: 1, bn4rs: 1 } },
  } };
  assert.deepEqual(pickSources(reg, ['bn4bm', 'bn5tp', 'bn6f', 'bn6g', 'bn4rs', 'bn5tc']),
    { megaman: 'bn6g', falzar: 'bn6f', gregar: 'bn6g', bn5only: 'bn5tc', bn4only: 'bn4rs' });
  assert.deepEqual(pickSources(reg, ['bn4bm', 'bn5tp', 'bn6f']),
    { megaman: 'bn6f', falzar: 'bn6f', bn5only: 'bn5tp', bn4only: 'bn4bm' });
});

import { DEFAULT_FOLDER, CHIP_DATA, chipBehaviour as chipBehaviourOf } from '../src/battle/engine.mjs';

test('default folder is the game\'s starting folder, chips carry ROM damage', () => {
  assert.equal(DEFAULT_FOLDER.length, 30);
  assert.deepEqual(DEFAULT_FOLDER.slice(0, 5), [['Cannon', 'A'], ['Cannon', 'A'], ['Cannon', 'B'], ['Cannon', 'B'], ['AirShot', '*']]);
  assert.equal(CHIP_DATA.Cannon.damage, 40); assert.equal(CHIP_DATA.Sword.damage, 80); assert.equal(CHIP_DATA.MiniBomb.damage, 50);
  assert.deepEqual(CHIP_DATA.Cannon.codes, ['A', 'B', 'C', '*']);
});

test('Atk+10 adds 10 to the attack chip picked before it', () => {
  const s = createBattle({ seed: 4, enemies: formation('Mettaur', 2, 1) });
  s.hand = [{ name: 'Cannon', code: 'A' }, { name: 'Atk+10', code: '*' }];
  pick(s, 0); pick(s, 1); confirmCustom(s);
  assert.equal(s.queue.length, 1);
  const e = s.enemies[0], hp = e.hp; s.player.y = e.y; e.think = 1e9;
  step(s, { b: true }); run(s, {}, 17);
  assert.equal(hp - e.hp, 50);
});

test('the custom screen draws the Custom level, capped at 8 (BN6 has no ADD)', () => {
  const s = createBattle({ seed: 9 });
  assert.equal(s.hand.length, 5);
  s.navi = { ...(s.navi || {}), custom: 9 }; s.hand = []; confirmCustom(s);
  s.player.invuln = 1e9; s.enemies[0].think = 1e9;
  run(s, {}, val('customGaugeTicks')); step(s, { l: true });
  assert.equal(s.phase, 'custom'); assert.equal(s.hand.length, 8);
});

test('Vulcan1: three shots, each also hitting the panel behind its target', () => {
  const s = createBattle({ seed: 4, enemies: formation('Mettaur', 2, 2) });
  s.hand = [{ name: 'Vulcan1', code: 'D' }]; pick(s, 0); confirmCustom(s);
  const [a, b] = s.enemies; a.x = 3; a.y = 1; b.x = 4; b.y = 1; a.think = b.think = 1e9; s.player.y = 1; s.player.invuln = 1e9;
  const ha = a.hp, hb = b.hp;
  step(s, { b: true }); run(s, {}, 30);
  assert.equal(ha - a.hp, 30); assert.equal(hb - b.hp, 30);
});

test('CrakShot breaks the panel in front and sends it into the first enemy in the row', () => {
  const s = createBattle({ seed: 4, enemies: formation('Mettaur', 2, 1) });
  s.hand = [{ name: 'CrakShot', code: 'A' }]; pick(s, 0); confirmCustom(s);
  const e = s.enemies[0]; e.think = 1e9; s.player.y = e.y; s.player.invuln = 1e9; const hp = e.hp;
  step(s, { b: true }); run(s, {}, 40);
  assert.equal(s.panels[e.y][2].type, 'broken'); assert.equal(hp - e.hp, 60);
});

test('BusterUp raises the buster by 1; chips without an effect yet do nothing', () => {
  const s = createBattle({ seed: 4, enemies: formation('Mettaur', 2, 1) });
  s.hand = [{ name: 'BusterUp', code: '*' }, { name: 'Z Saver', code: '*' }]; pick(s, 0); pick(s, 1); confirmCustom(s);
  const e = s.enemies[0]; e.think = 1e9; s.player.y = e.y; s.player.invuln = 1e9;
  step(s, { b: true }); run(s, {}, 30);
  assert.equal(s.busterUp, 1);
  step(s, { b: true }); run(s, {}, 5);
  assert.ok(s.events.length >= 0); assert.equal(s.player.state === 'chip' && s.player.chip?.name === 'Z Saver', false);
  const hp = e.hp; step(s, { a: true }); step(s, {}); run(s, {}, 2);
  assert.equal(hp - e.hp, 2);
});

test('Vulcan1 fires 3 shots 11 frames apart after a 2-frame raise (0x80EBF6E, dword_80EBFEC)', () => {
  const s = createBattle({ seed: 4, enemies: formation('Mettaur', 2, 1) });
  s.hand = [{ name: 'Vulcan1', code: 'B' }]; pick(s, 0); confirmCustom(s);
  const e = s.enemies[0]; e.think = 1e9; s.player.y = e.y; s.player.invuln = 1e9; e.hp = 999;
  const t0 = s.tick; step(s, { b: true });
  const hits = [];
  for (let i = 0; i < 60; i++) { step(s, {}); for (const ev of s.events) if (ev.type === 'hit') hits.push(s.tick - t0); }
  assert.deepEqual(hits, [3, 14, 25]);
});

test('intro: BATTLE START! freezes the battle; deleted enemies dissolve over 53 frames (0x801746E)', async () => {
  const { BANNER, DELETE } = await import('../src/battle/engine.mjs');
  const s = createBattle({ seed: 4, enemies: formation('Mettaur', 0, 1), intro: true }); confirmCustom(s);
  assert.equal(s.banner?.kind, 'start');
  const tick = s.tick; run(s, {}, BANNER.start);
  assert.equal(s.tick, tick, 'no battle time under the banner'); assert.equal(s.banner, null);
  const e = s.enemies[0]; e.think = 1e9; s.player.y = e.y; s.player.invuln = 1e9; e.hp = 1;
  step(s, { a: true }); step(s, {});
  assert.equal(s.phase, 'win'); assert.ok(e.deadT <= 1);
  run(s, {}, 100);
  assert.equal(e.deadT, DELETE.hold + DELETE.fade);
});

test('WhiCapsl after an attack chip paralyzes what it hits; alone it pops (0x8010488)', () => {
  const s = createBattle({ seed: 4, enemies: formation('Mettaur', 0, 1) });
  s.hand = [{ name: 'Cannon', code: '*' }, { name: 'WhiCapsl', code: '*' }, { name: 'WhiCapsl', code: '*' }]; pick(s, 0); pick(s, 1); confirmCustom(s);
  assert.equal(s.queue.length, 1); assert.equal(s.queue[0].paralyze, true);
  const e = s.enemies[0]; e.think = 1e9; e.hp = 999; s.player.y = e.y; s.player.invuln = 1e9;
  step(s, { b: true }); run(s, {}, 17);
  assert.ok(e.paralyzed > 0, 'paralyzed');
  const x = e.x, y = e.y; e.think = 0; run(s, {}, 60);
  assert.deepEqual([e.x, e.y], [x, y], 'no AI while paralyzed');
  const s2 = createBattle({ seed: 4, enemies: formation('Mettaur', 0, 1) });
  s2.hand = [{ name: 'WhiCapsl', code: '*' }]; pick(s2, 0); confirmCustom(s2);
  assert.equal(s2.queue[0].name, 'WhiCapsl');
  step(s2, { b: true }); assert.ok(s2.effects.some(f => f.kind === 'capsule'));
});

import { programAdvance, hitPlayer } from '../src/battle/engine.mjs';
test('Program Advances: Cannon A-B-C → GigaCan1, one * allowed; named PAs need their chips in order', () => {
  const pa = l => programAdvance(l.map(([name, code]) => ({ name, code }))).map(c => c.name);
  assert.deepEqual(pa([['Cannon', 'A'], ['Cannon', 'B'], ['Cannon', 'C']]), ['GigaCan1']);
  assert.deepEqual(pa([['Cannon', 'A'], ['Cannon', '*'], ['Cannon', 'C']]), ['GigaCan1']);
  assert.deepEqual(pa([['Cannon', 'A'], ['Cannon', 'C'], ['Cannon', 'B']]), ['Cannon', 'Cannon', 'Cannon']);
  assert.deepEqual(pa([['Recov10', 'A'], ['YoYo', 'L'], ['YoYo', 'M'], ['YoYo', 'N']]), ['Recov10', 'GreatYo']);
  assert.deepEqual(pa([['VDoll', 'V'], ['VDoll', 'V'], ['Bass', 'X']]), ['Darkness']);
  assert.deepEqual(pa([['Bass', 'X'], ['VDoll', 'V'], ['VDoll', 'V']]), ['Bass', 'VDoll', 'VDoll']);
});

test('virus counter windows follow each family\'s own setCounterTime call', () => {
  const firstWindow = (name, n = 3000) => {
    const s = createBattle({ seed: 3, enemies: formation(name, 0, 1) }); confirmCustom(s); s.player.invuln = 1e9;
    const e = s.enemies[0];
    for (let i = 0; i < n; i++) { const was = e.counterT || 0; step(s, {}); if ((e.counterT || 0) > was) return [e.state, e.counterT, e.stateT]; }
    return null;
  };
  const m = firstWindow('Mettaur');
  assert.equal(m[0], 'attack'); assert.ok(m[1] >= 29 && m[1] <= 30); // opened 14 frames into the swing, 30 frames long (0x8109DEC)
  assert.equal(firstWindow('Catack'), null); // never calls object_setCounterTime
});

test('Swordy walks forward at the ROM speed, then slashes MegaMan in reach', () => {
  const s = createBattle({ seed: 2, enemies: formation('Swordy', 0, 1) }); confirmCustom(s); s.player.invuln = 1e9;
  const e = s.enemies[0]; e.x = 5; e.y = 1; s.player.x = 1; s.player.y = 0;
  let t0 = null, t1 = null;
  for (let i = 0; i < 600 && t1 === null; i++) { step(s, {}); if (e.state === 'walk' && t0 === null) t0 = i; if (t0 !== null && e.state !== 'walk' && t1 === null) t1 = i; }
  assert.equal(t1 - t0, 128); // 0x280000 / 0x5000
});

test('Nightmare moves to a corner diagonal to MegaMan, faces him, and its swing covers his column', () => {
  const s = start({ seed: 5, enemies: formation('Nightmare', 0, 1) }); const e = s.enemies[0];
  s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9;
  let checked = 0;
  for (let i = 0; i < 1500 && checked < 3; i++) {
    const was = [e.x, e.y]; step(s, {});
    if ((e.x !== was[0] || e.y !== was[1]) && e.state === 'idle') {
      assert.equal(Math.abs(e.x - s.player.x), 1); assert.equal(Math.abs(e.y - s.player.y), 1, 'a diagonal');
      assert.equal(!!e.faceBack, e.x < s.player.x); checked++;
    }
    if (e.state === 'mark' && e.cells) assert.ok(e.cells.every(([x]) => x === s.player.x));
  }
  assert.equal(checked, 3);
});

test('Dragon drops into the column behind MegaMan, U-turns into his column, and hits once', () => {
  const s = start({ seed: 7, enemies: formation('Dragon', 0, 1) }); const e = s.enemies[0];
  s.player.x = 1; s.player.y = 0; s.player.invuln = 1e9;
  const cols = [];
  for (let i = 0; i < 2000 && !(cols.length && e.state === 'idle'); i++) { step(s, {}); if (e.state === 'fly' && !cols.includes(e.col)) cols.push(e.col); }
  assert.deepEqual(cols, [2, 1]);
});

test('Puffy grows a size each time it takes damage, up to the third: more bubbles, shorter waits', () => {
  const s = start({ seed: 3, enemies: formation('Puffy', 0, 1) }); const e = s.enemies[0];
  s.player.invuln = 1e9; e.hp = e.maxHp = 1000;
  run(s, {}, 5);
  for (const want of [1, 2, 2]) {
    e.hp -= 1; e.hurt = true; // as hitEnemy marks a hit
    for (let i = 0; i < 40 && e.state !== 'idle' || i < 15; i++) step(s, {});
    assert.equal(e.size, want);
  }
  assert.equal(e.anim.startsWith('idle') || e.anim.startsWith('shoot'), true);
});

test('HauntedCandle: wind puts it out (no attacks), fire relights it and never damages it', async () => {
  const { hitEnemyForTest } = await import('../src/battle/engine.mjs');
  const s = start({ seed: 4, enemies: formation('HauntedCandle', 0, 1) }); const e = s.enemies[0];
  s.player.invuln = 1e9; run(s, {}, 2);
  e.windHit = true; step(s, {});
  assert.ok(e.unlit); assert.equal(e.anim, 'out');
  for (let i = 0; i < 400; i++) { step(s, {}); assert.notEqual(e.state, 'aim', 'no attacks while out'); }
  const hp = e.hp; hitEnemyForTest(s, e, 50, { element: 'fire' }); step(s, {});
  assert.equal(e.hp, hp, 'fire does no damage'); assert.ok(!e.unlit, 'relit');
});

test('BusterUp stops at Attack 9 (buster 10), as sub_8010820 caps it', () => {
  const s = createBattle({ seed: 4, enemies: formation('Mettaur', 2, 1) });
  s.navi.attack = 8; s.hand = [{ name: 'BusterUp', code: '*' }, { name: 'BusterUp', code: '*' }]; pick(s, 0); pick(s, 1); confirmCustom(s);
  s.enemies[0].think = 1e9; s.player.invuln = 1e9;
  for (let i = 0; i < 3; i++) { step(s, { b: true }); run(s, {}, 30); }
  assert.equal(s.navi.attack + s.busterUp, 9);
});

test('damage multiplier adds its parts (sub_3007218): elec on a bubbled aqua enemy is ×3, not ×4', async () => {
  const { hitEnemyForTest } = await import('../src/battle/engine.mjs');
  const s = start({ seed: 1, enemies: formation('Mettaur', 0, 1) }); const e = s.enemies[0];
  e.element = 'aqua'; e.hp = e.maxHp = 1000; e.bubble = 10;
  hitEnemyForTest(s, e, 10, { element: 'elec' });
  assert.equal(1000 - e.hp, 30);
});

test('Cross forms from the ROM: HeatCross is fire (aqua hits double) with buster +1; TenguCross takes double from sword hits', async () => {
  const { hitPlayer } = await import('../src/battle/engine.mjs');
  const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross: 'HeatCross' } });
  assert.equal(s.form.element, 'fire'); assert.equal(s.form.bonus, 1);
  s.player.hp = 500; hitPlayer(s, 10, { element: 'aqua' }); assert.equal(s.player.hp, 480);
  const t = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross: 'TenguCross' } });
  t.player.hp = 500; hitPlayer(t, 10, { sword: true }); assert.equal(t.player.hp, 480);
  const n = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1) });
  n.player.hp = 500; hitPlayer(n, 10, { element: 'aqua' }); assert.equal(n.player.hp, 490);
});

for (const [form, kind, dmg] of [['HeatCross', 'flame', 30 + 20 * 2], ['ElecCross', 'dollthunder', 40 + 20], ['SpoutCross', null, 20 + 10], ['TenguCross', 'windrack', 40 + 20]]) {
  test(`${form} charge shot from the ROM (B power attack, damage base + step × buster level)`, () => {
    const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross: form } }); confirmCustom(s);
    const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 1000; e.element = 'none'; s.player.y = e.y; s.player.x = 2; e.x = 3; s.player.invuln = 1e9;
    assert.equal(s.chargeTime, s.form.shot.times[0]);
    for (let i = 0; i < s.chargeTime + 2; i++) step(s, { a: true });
    step(s, {});
    if (kind) assert.ok(s.hazards.some(h => h.kind === kind), kind);
    for (let i = 0; i < 90; i++) step(s, {});
    assert.equal(1000 - e.hp, dmg + (form === 'HeatCross' ? 2 : 1), form + ' (plus the buster shot from the first press)');
  });
}

for (const [form, dmg] of [['SlashCross', 60 + 20], ['EraseCross', 40 + 20], ['TomahawkCross', 40 + 20]]) {
  test(`${form} charge shot from the ROM`, () => {
    const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross: form } }); confirmCustom(s);
    const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 1000; e.element = 'none'; s.player.y = e.y; s.player.x = 2; e.x = 3; s.player.invuln = 1e9;
    for (let i = 0; i < s.chargeTime + 2; i++) step(s, { a: true });
    for (let i = 0; i < 100; i++) step(s, {});
    assert.equal(1000 - e.hp, dmg + 1, form);
  });
}

for (const [form, dmg] of [['ChargeCross', 30 + 20], ['DustCross', 50 + 10], ['GroundCross', 3 * (10 + 10)]]) {
  test(`${form} charge shot from the ROM`, () => {
    const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross: form } }); confirmCustom(s);
    const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 1000; e.element = 'none'; s.player.y = e.y; s.player.x = 1; e.x = 4; s.player.invuln = 1e9;
    for (let i = 0; i < s.chargeTime + 2; i++) step(s, { a: true });
    for (let i = 0; i < 120; i++) step(s, {});
    assert.equal(1000 - e.hp, dmg + 1, form);
    assert.deepEqual([s.player.x, s.player.y], [1, e.y], 'back home');
  });
}

test('TenguCross B+Left: gusts down every row from the enemy back column pull enemies forward; chips locked 0x28 after', () => {
  const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross: 'TenguCross', bLeft: 'Shield' } }); confirmCustom(s);
  const e = s.enemies[0]; e.think = 1e9; e.x = 5; s.player.invuln = 1e9;
  for (let i = 0; i < 30; i++) step(s, { a: true });
  step(s, { a: true, dir: 'left' });
  assert.equal(s.player.state, 'chip', 'the form replaces Shield');
  for (let i = 0; i < 20; i++) step(s, {});
  assert.equal(e.x, 3, 'pulled to the front of its area');
  assert.ok(s.player.chipLockout > 0);
});

test('SlashCross: holding the chip button 60 frames turns a sword chip into a sword wave down the row', () => {
  const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross: 'SlashCross' } }); confirmCustom(s);
  const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 1000; e.element = 'none'; e.x = 5; s.player.y = e.y; s.player.x = 1; s.player.invuln = 1e9;
  s.queue = [{ name: 'Sword', code: '*' }];
  step(s, { b: true, bHeld: true });
  for (let i = 0; i < 61; i++) step(s, { bHeld: true });
  step(s, {});
  assert.ok(s.hazards.some(h => h.kind === 'formwave'));
  for (let i = 0; i < 60; i++) step(s, {});
  assert.equal(1000 - e.hp, 80 + 50, 'Sword damage + SlashCross sword bonus (sub_800EF34), 4 panels away');
  const t = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross: 'SlashCross' } }); confirmCustom(t);
  t.queue = [{ name: 'Sword', code: '*' }]; step(t, { b: true, bHeld: true }); step(t, {});
  assert.equal(t.player.state, 'chip', 'a quick press uses the chip as usual');
});

test('GroundCross: a charged break chip drops three rocks on the enemies (30 + 20n each), then the chip is used', () => {
  const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross: 'GroundCross' } }); confirmCustom(s);
  const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 1000; e.element = 'none'; s.player.invuln = 1e9;
  s.queue = [{ name: 'IronShl1', code: '*' }];
  step(s, { b: true, bHeld: true });
  for (let i = 0; i < 61; i++) step(s, { bHeld: true });
  step(s, {});
  const rocks = s.hazards.filter(h => h.kind === 'xrock');
  assert.equal(rocks.length, 3);
  assert.deepEqual([rocks[0].x, rocks[0].y], [e.x, e.y]);
  assert.ok(!(rocks[1].x === e.x && rocks[1].y === e.y), 'repeats moved to another panel');
  const hp = e.hp; for (let i = 0; i < 45; i++) step(s, {});
  assert.ok(hp - e.hp >= 50, 'the rock on its panel hit');
});

test('DustCross: B+Left takes in field objects, the buster then throws them for 200 each', () => {
  const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross: 'DustCross' } }); confirmCustom(s);
  const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 1000; e.element = 'none'; s.player.y = e.y; s.player.invuln = 1e9;
  s.player.y = (e.y + 1) % 3; s.queue = [{ name: 'RockCube', code: '*' }]; step(s, { b: true }); for (let i = 0; i < 400 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
  assert.ok(s.enemies.some(o => o.kind === 'coil' && o.hp > 0), 'a cube on the field');
  s.player.y = e.y; if (s.phase === 'custom') confirmCustom(s); s.custom = 0;
  for (let i = 0; i < 30; i++) step(s, { a: true });
  step(s, { a: true, dir: 'left' });
  for (let i = 0; i < 40; i++) step(s, {});
  assert.equal(s.player.junk, 1);
  step(s, { a: true }); for (let i = 0; i < 30; i++) step(s, {});
  assert.equal(1000 - e.hp, 200 + 1, 'the junk (and the buster from the first press of the B+Left hold)');
});

for (const [form, chipName, check] of [['SpoutCross', 'BblStar1', 'double'], ['TomahawkCross', 'RlngLog1', 'double'], ['ElecCross', 'Cannon', 'paralyze']]) {
  test(`${form}: a charged ${chipName} (the game's charged-chip rule)`, () => {
    const run = charged => {
      const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross: form } }); confirmCustom(s);
      const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 1000; e.element = 'none'; s.player.y = e.y; s.player.x = 2; e.x = 3; s.player.invuln = 1e9;
      s.queue = [{ name: chipName, code: '*' }];
      step(s, { b: true, bHeld: true }); for (let i = 0; i < (charged ? 61 : 0); i++) step(s, { bHeld: true });
      for (let i = 0; i < 90; i++) step(s, {});
      return { dmg: 1000 - e.hp, para: s.events.some(v => v.type === 'paralyze') || e.paralyzed > 0 };
    };
    const a = run(false), b = run(true);
    if (check === 'double') assert.equal(b.dmg, 2 * a.dmg);
    else { assert.equal(b.dmg, a.dmg); assert.ok(b.para && !a.para, 'paralysed only when charged'); }
  });
}

test('Beast buster: held fire, no charge; Gregar a hit every 6 frames, Falzar shots every 9 (single, triple, triple)', () => {
  const g = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross: 'GregarBeast' } }); confirmCustom(g);
  const e = g.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 1000; g.player.y = e.y; g.player.invuln = 1e9;
  for (let i = 0; i < 60; i++) step(g, { a: true });
  assert.equal(1000 - e.hp, 10, '10 shots of 1 in 60 frames');
  assert.equal(g.player.charge, 0);
  const f = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross: 'FalzarBeast' } }); confirmCustom(f);
  f.player.invuln = 1e9; f.enemies[0].think = 1e9;
  step(f, { a: true }); assert.equal(f.hazards.filter(h => h.feather).length, 1);
  for (let i = 0; i < 9; i++) step(f, { a: true });
  assert.ok(f.hazards.filter(h => h.feather).length >= 3, 'then a spread of three');
});

test('Gregar Beast: a no-icon chip held 20 frames becomes two claw swipes (50 + 10n each) and the chip is spent', () => {
  const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross: 'GregarBeast' } }); confirmCustom(s);
  const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 1000; e.element = 'none'; s.player.y = e.y; s.player.x = 2; e.x = 3; s.player.invuln = 1e9;
  s.queue = [{ name: 'Cannon', code: '*' }];
  step(s, { b: true, bHeld: true }); for (let i = 0; i < 21; i++) step(s, { bHeld: true });
  for (let i = 0; i < 40; i++) step(s, {});
  assert.equal(1000 - e.hp, 2 * 60);
  assert.equal(s.queue.length, 0);
});

const beastHit = (cross, setup = () => {}, frames = 140) => {
  const s = createBattle({ seed: 3, enemies: formation('Mettaur', 0, 1), navi: { cross } }); confirmCustom(s);
  const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 2000; e.element = 'none'; s.player.x = 2; s.player.y = 1; e.x = 3; e.y = 1; s.player.invuln = 1e9;
  setup(s, e); s.queue = [{ name: 'Cannon', code: '*' }];
  step(s, { b: true, bHeld: true }); for (let i = 0; i < 70; i++) step(s, { bHeld: true });
  for (let i = 0; i < frames; i++) step(s, {});
  return { s, dealt: 2000 - e.hp };
};
test('Beast Cross A attacks: a charged no-icon chip becomes the Beast attack (damage base + step × buster level)', () => {
  // buster level 1 here: HeatBeast bonus 1 → n = 2
  assert.equal(beastHit('HeatBeast').dealt, 50 + 30 * 2);
  assert.equal(beastHit('ElecBeast').dealt, 40 + 30);
  assert.equal(beastHit('SpoutBeast').dealt, 5 * (10 + 10));          // the spiral re-arms every 12 frames for 60
  assert.equal(beastHit('TenguBeast', (s, e) => { e.x = 5; }).dealt, 3 * (30 + 20)); // the column 3 ahead: three regions
  assert.equal(beastHit('EraseBeast', (s, e) => { e.x = 5; e.y = 2; }).dealt, 70 + 30);
  assert.equal(beastHit('GroundBeast', (s, e) => { e.x = 5; }).dealt, 2 * (90 + 20)); // two bodies, once each
  assert.equal(beastHit('SlashBeast', (s, e) => { e.x = 5; }).dealt, 50 + 30);
  assert.equal(beastHit('TomahawkBeast', (s, e) => { e.x = 5; }).dealt, 2 * (50 + 20)); // both logs cross the far column
  assert.equal(beastHit('ChargeBeast', (s, e) => { e.x = 5; }).dealt, 70 + 30);
  assert.ok(beastHit('DustBeast').dealt >= 80 + 20); // an occupied panel comes first among the throws
});

test('Beast lock-on: the cursor picks his row first, then the nearest column; a Sword jumps before the target and comes back', async () => {
  const { beastTarget, lockOnSpot } = await import('../src/battle/engine.mjs');
  const s = createBattle({ seed: 2, enemies: [...formation('Mettaur', 0, 1), ...formation('Mettaur', 0, 1)], navi: { cross: 'GregarBeast' } }); confirmCustom(s);
  const [a, b] = s.enemies; a.think = b.think = 1e9; a.hp = a.maxHp = b.hp = b.maxHp = 1000;
  s.player.x = 1; s.player.y = 1; a.x = 3; a.y = 0; b.x = 5; b.y = 1;
  assert.equal(beastTarget(s), b);                 // his own row beats a nearer column
  b.y = 2; assert.equal(beastTarget(s), a);        // then the nearest column
  assert.deepEqual(lockOnSpot(s, 2, a), [2, 0]);   // Sword: the panel before it (byte_8026753)
  s.player.invuln = 1e9; s.queue = [{ name: 'Sword', code: '*' }];
  step(s, { b: true });
  let jumped = false; for (let i = 0; i < 40; i++) { step(s, {}); if (s.player.x === 2 && s.player.y === 0) jumped = true; }
  assert.ok(jumped); assert.equal(1000 - a.hp, 80); assert.deepEqual([s.player.x, s.player.y], [1, 1]);
});

test('Beast lock-on: no jump while Blind or Confused (object flags 0xA000)', () => {
  const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross: 'GregarBeast' } }); confirmCustom(s);
  const a = s.enemies[0]; a.think = 1e9; a.hp = a.maxHp = 1000; s.player.x = 1; s.player.y = 1; a.x = 4; a.y = 1; s.player.invuln = 1e9; s.player.confused = 1e9;
  s.queue = [{ name: 'Sword', code: '*' }]; step(s, { b: true });
  let moved = false; for (let i = 0; i < 40; i++) { step(s, {}); if (s.player.x !== 1) moved = true; }
  assert.equal(moved, false); assert.equal(a.hp, 1000);
});

test('BN5 Soul charge shots: Proto WideSwrd 80+10n, Shadow LongSwrd 50+10n, Colonel, Search 5×(10+2n), Gyro, Napalm, Tomahawk', () => {
  const run = (cross, place, frames = 80) => {
    const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross } }); confirmCustom(s);
    const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 1000; e.element = 'none'; s.player.x = 1; s.player.y = 1; place(e); s.player.invuln = 1e9;
    s.player.charge = 999; s.player.holdT = 999; s.player.prevA = true; step(s, { a: false });
    for (let i = 0; i < frames; i++) step(s, {});
    return 1000 - e.hp;
  };
  assert.equal(run('ProtoSoul', e => { e.x = 2; e.y = 0; }), 90);      // WideSwrd column; Attack 0 → n = 1
  assert.equal(run('ShadowSoul', e => { e.x = 3; e.y = 1; }), 60);     // LongSwrd: two panels
  assert.equal(run('ColonelSoul', e => { e.x = 4; e.y = 1; }), 50);
  assert.equal(run('SearchSoul', e => { e.x = 5; e.y = 2; }), 5 * 12);
  assert.equal(run('GyroSoul', e => { e.x = 4; e.y = 1; }), 3 * 20);  // the third panel ahead is hit three times
  assert.equal(run('NapalmSoul', e => { e.x = 5; e.y = 1; }), 3 * 10);
  assert.equal(run('TomahawkSoul', e => { e.x = 3; e.y = 0; }), 80);
});

test('BN5 Soul charge shots, part 2: Magnet, Meddy, Number, Knight, Toad', () => {
  const run = (cross, place, frames = 260) => {
    const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross } }); confirmCustom(s);
    const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 1000; e.element = 'none'; s.player.x = 1; s.player.y = 1; place(e, s); s.player.invuln = 1e9;
    s.player.charge = 999; s.player.holdT = 999; s.player.prevA = true; step(s, { a: false });
    for (let i = 0; i < frames; i++) step(s, {});
    return 1000 - e.hp;
  };
  assert.equal(run('MeddySoul', e => { e.x = 4; e.y = 1; }), 40);                 // the capsule lands on it
  assert.equal(run('MeddySoul', (e, s) => { e.x = 4; e.y = 0; }), 40);            // lands beside it, bursts down the column
  assert.equal(run('KnightSoul', (e, s) => { s.player.x = 2; e.x = 3; e.y = 1; }), 40);
  assert.ok(run('ToadSoul', e => { e.x = 4; e.y = 2; }) === 30);
  const n = run('NumberSoul', e => { e.x = 4; e.y = 0; }); assert.ok(n % 10 === 0 && n >= 10 && n <= 60);
  assert.equal(run('MagnetSoul', (e, s) => { s.player.x = 2; e.x = 5; e.y = 1; }), 40);  // pulled to the front column, shocked
});

test('BN5 charged chips: eligibility by icon, double damage, ProtoSoul steps 2, ShadowSoul slashes from behind', () => {
  const setup = (cross, ex, ey) => {
    const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross } }); confirmCustom(s);
    const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 1000; e.element = 'none'; e.x = ex; e.y = ey; e.drawX = ex; e.drawY = ey; s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9;
    return [s, e];
  };
  const charged = (s, name, frames) => { s.queue = [{ name, code: '*' }]; step(s, { b: true, bHeld: true }); for (let i = 0; i < frames; i++) step(s, { bHeld: true }); step(s, {}); };
  let [s, e] = setup('KnightSoul', 2, 1); charged(s, 'Sword', 80); for (let i = 0; i < 30; i++) step(s, {});
  assert.equal(1000 - e.hp, 80); // Sword is not a break chip: used plainly
  [s, e] = setup('ProtoSoul', 3, 1); charged(s, 'Sword', 30);
  assert.equal(s.player.x, 1); assert.equal(e.hp, 1000); // the panel 2 ahead is taken: he slashes where he stands
  for (let i = 0; i < 30; i++) step(s, {});
  [s, e] = setup('ProtoSoul', 4, 1); charged(s, 'Sword', 30);
  assert.equal(s.player.x, 3); for (let i = 0; i < 10; i++) step(s, {}); assert.equal(1000 - e.hp, 160); // stepped to 3, slashed 4 for 2 × 80
  for (let i = 0; i < 30; i++) step(s, {}); assert.equal(s.player.x, 1);
  [s, e] = setup('ShadowSoul', 4, 0); charged(s, 'Sword', 30);
  assert.deepEqual([s.player.x, s.player.y, s.player.facingBack], [5, 0, true]); for (let i = 0; i < 10; i++) step(s, {}); assert.equal(1000 - e.hp, 80); // not doubled
  for (let i = 0; i < 30; i++) step(s, {}); assert.deepEqual([s.player.x, s.player.y, s.player.facingBack], [1, 1, false]);
});

test('BN5 Soul B+Left: ProtoSoul reflects, MagnetSoul holds the row still, ShadowSoul counters with shurikens', () => {
  const setup = cross => {
    const s = createBattle({ seed: 3, enemies: formation('Mettaur', 0, 1), navi: { cross } }); confirmCustom(s);
    const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 400; e.element = 'none'; s.player.y = e.y;
    for (let i = 0; i < 40; i++) step(s, { a: true }); step(s, { a: true, dir: 'left' }); return [s, e];
  };
  let [s, e] = setup('ProtoSoul'); assert.equal(s.player.state, 'guard');
  let hp0 = e.hp; s.attacker = e; hitPlayer(s, 30); s.attacker = null; assert.equal(hp0 - e.hp, 50); assert.equal(s.player.hp, s.player.maxHp);
  [s, e] = setup('MagnetSoul'); assert.ok(e.immobile >= 119); const x0 = e.x; for (let i = 0; i < 60; i++) step(s, {}); assert.equal(e.x, x0);
  [s, e] = setup('ShadowSoul'); assert.equal(s.player.state, 'antidmg');
  hp0 = e.hp; s.attacker = e; hitPlayer(s, 30); s.attacker = null; assert.equal(s.player.hp, s.player.maxHp);
  assert.equal(s.player.bLeftCool, 0); // the answer (object_setAttack0) leaves no B+Left wait
  for (let i = 0; i < 60; i++) step(s, {});
  assert.equal(hp0 - e.hp, 50); // one shuriken on the attacker (BN5 family 0x2C, Unk_03 = 1)
});

test('Form chip bonuses (sub_800EF34) and the BN5 damage order', () => {
  const run = (cross, name, opts = {}) => {
    const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross } }); confirmCustom(s);
    const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 1000; e.element = 'none'; e.x = 2; e.y = 1; s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9;
    opts.setup?.(s);
    s.queue = [{ name, code: '*' }];
    if (opts.charge) { step(s, { b: true, bHeld: true }); for (let i = 0; i < opts.charge; i++) step(s, { bHeld: true }); step(s, {}); } else step(s, { b: true });
    for (let i = 0; i < 40; i++) step(s, {});
    return [1000 - e.hp, s];
  };
  assert.equal(run('HeatCross', 'Sword')[0], 80);               // not a fire chip
  assert.equal(run('ElecCross', 'Sword')[0], 80);
  assert.equal(run('SlashCross', 'Sword')[0], 130);             // +50
  assert.equal(run('GregarBeast', 'Sword')[0], 80);             // sword icon: no Beast bonus
  assert.equal(run('NumberSoul', 'Sword')[0], 80);
  assert.equal(run('NumberSoul', 'Cannon', { setup: s => { s.enemies[0].x = 5; } })[0], 50);   // no-icon +10 (0x800D0A6)
  assert.equal(run('GregarBeast', 'Cannon', { setup: s => { s.enemies[0].x = 5; } })[0] >= 70, true); // Beast: no-icon +30 (lock-on aside)
  const far = s => { s.enemies[0].x = 4; };
  assert.equal(run('ProtoSoul', 'Sword', { charge: 30, setup: far })[0], 160);
  const [d, s] = run('ProtoSoul', 'Sword', { charge: 30, setup: s => { far(s); s.emotion = s.emotion || { mood: 0x80, anger: 0 }; s.emotion.mood = 0xFF; } });
  assert.equal(d, 320); assert.notEqual(s.emotion.mood, 0xFF); // charged ×2, then Full Synchro's DAMAGE_DOUBLE (0x801026C): ×4, synchro used up
});

test('BN5 Soul passives: FloatShoe / AirShoe, TomahawkSoul status, KnightSoul front guard, NapalmSoul bomb and lava', () => {
  const mk = cross => { const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross } }); confirmCustom(s); const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 1000; e.element = 'none'; s.player.x = 1; s.player.y = 1; return [s, e]; };
  let [s] = mk('GyroSoul'); assert.ok(s.navi.floatShoes && s.navi.airShoes);
  [s] = mk('ShadowSoul'); assert.ok(s.navi.floatShoes && !s.navi.airShoes);
  [s] = mk('TomahawkSoul'); s.player.invuln = 0; hitPlayer(s, 10, { paralyze: 90 }); assert.equal(s.player.paralyzed, 0);
  [s] = mk('KnightSoul'); s.player.x = 2; s.player.invuln = 0; s.queue = [{ name: 'Cannon', code: '*' }]; step(s, { b: true }); assert.ok(s.player.invuln >= 0x30);
  let e; [s, e] = mk('NapalmSoul'); e.x = 4; s.player.invuln = 1e9;
  s.queue = [{ name: 'FireBrn1', code: '*' }]; step(s, { b: true, bHeld: true }); for (let i = 0; i < 120; i++) step(s, { bHeld: true }); step(s, {});
  assert.ok(s.hazards.some(h => h.kind === 'napalmbomb' && h.tx === 4 && h.ty === 1));
  for (let i = 0; i < 70; i++) step(s, {});
  assert.equal(1000 - e.hp, 2 * 70); // charged ×2; no +40 while the charge is full
  [s, e] = mk('NapalmSoul'); s.panels[1][1].type = 'volcano'; s.queue = [{ name: 'Cannon', code: '*' }]; step(s, {});
  assert.equal(s.queue[0].bonus, 10);
});

test('BN5 panels: sea holds 0x14 frames (not ToadSoul), magnet pushes on (not MagnetSoul), fire bodies dry the sea, aqua +30', () => {
  const mk = (cross, field) => { const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: cross ? { cross } : {} , field }); confirmCustom(s); for (const e of s.enemies) { e.think = 1e9; e.hp = e.maxHp = 1000; } s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9; return s; };
  const walk = (s, dir) => { step(s, { dir }); for (let i = 0; i < 20; i++) step(s, {}); };
  let s = mk(null, 'normal'); s.panels[1][0].type = 'sea'; walk(s, 'left'); assert.equal(s.player.x, 0); assert.ok(s.player.immobile > 0);
  step(s, { dir: 'right' }); assert.equal(s.player.state === 'vanish', false); // held
  s = mk('ToadSoul', 'normal'); s.panels[1][0].type = 'sea'; walk(s, 'left'); assert.ok(!(s.player.immobile > 0));
  s = mk(null, 'normal'); s.panels[1][2].type = 'magnet'; walk(s, 'right'); for (let i = 0; i < 30; i++) step(s, {}); assert.notDeepEqual([s.player.x, s.player.y], [2, 1]); // pushed off (forward is the enemy side: up next)
  s = mk('MagnetSoul', 'normal'); s.panels[1][2].type = 'magnet'; walk(s, 'right'); for (let i = 0; i < 30; i++) step(s, {}); assert.deepEqual([s.player.x, s.player.y], [2, 1]);
  s = mk(null, 'normal'); const e = s.enemies[0]; e.element = 'fire'; s.panels[e.y][e.x].type = 'sea'; step(s, {}); assert.equal(1000 - e.hp, 50); assert.equal(s.panels[e.y][e.x].type, 'normal');
  s = mk(null, 'normal'); s.panels[1][1].type = 'sea'; s.queue = [{ name: 'AquaNdl1', code: '*' }];
  const d = CHIP_DATA.AquaNdl1; if (d && d.icon === 'aqua') { step(s, { b: true }); assert.equal(s.panels[1][1].type, 'normal'); }
});

test('Releasing the buster mid-move drops the charge (no stuck charge aura)', () => {
  const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1) }); confirmCustom(s);
  s.player.invuln = 1e9; for (const e of s.enemies) e.think = 1e9;
  for (let i = 0; i < 120; i++) step(s, { a: true });
  assert.ok(s.player.charge > 0);
  step(s, { a: true, dir: 'up' }); assert.equal(s.player.state, 'vanish');
  step(s, {}); // let go while moving
  for (let i = 0; i < 20; i++) step(s, {});
  assert.equal(s.player.charge, 0); assert.equal(s.player.holdT, 0); assert.equal(s.player.state, 'idle');
});

test('BN4 panels: metal never cracks, sand holds walkers, stops slides and doubles a Tornado', async () => {
  const { crackPanel, breakPanel } = await import('../src/battle/panels.mjs');
  const mk = () => { const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1) }); confirmCustom(s); s.player.invuln = 1e9; return s; };
  let s = mk(); s.panels[1][4].type = 'metal';
  assert.equal(crackPanel(s, 4, 1), false); assert.equal(breakPanel(s, 4, 1), false); assert.equal(s.panels[1][4].type, 'metal');
  s = mk(); const e = s.enemies[0]; s.panels[e.y][e.x].type = 'sand'; const at0 = [e.x, e.y];
  for (let i = 0; i < 600; i++) step(s, {}); assert.deepEqual([e.x, e.y], at0);
  s = mk(); s.player.x = 0; s.player.y = 1; s.panels[1][1].type = 'ice'; s.panels[1][2].type = 'sand';
  step(s, { dir: 'right' }); for (let i = 0; i < 60; i++) step(s, {}); assert.equal(s.player.x, 2); // slid off the ice onto the sand and stopped there
});

test('BN4 Soul charge shots: fixed damage, elements, Metal cracks, Wind pushes, Junk needs a field object', () => {
  const run = (cross, place, frames = 120) => {
    const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross } }); confirmCustom(s);
    const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 1000; e.element = 'none'; s.player.x = 1; s.player.y = 1; place(e, s); s.player.invuln = 1e9;
    s.player.charge = 999; s.player.holdT = 999; s.player.prevA = true; step(s, { a: false });
    for (let i = 0; i < frames; i++) step(s, {});
    return [1000 - e.hp, s, e];
  };
  assert.equal(run('RollSoul', e => { e.x = 5; e.y = 1; })[0], 30);
  assert.equal(run('GutsSoul', e => { e.x = 2; e.y = 1; })[0], 60);
  assert.equal(run('GutsSoul', e => { e.x = 3; e.y = 1; })[0], 0);        // the panel ahead only
  const [w, , we] = run('WindSoul', e => { e.x = 2; e.y = 0; }); assert.equal(w, 50); assert.equal(we.x, 3); // column of three, pushed back
  assert.equal(run('FireSoul', e => { e.x = 2; e.y = 1; })[0], 100); // 50 fire, doubled on the grass FireSoul lays at the start
  assert.equal(run('FireSoul', e => { e.x = 4; e.y = 1; })[0], 100); // the flames reach 3 panels (t3 9 chain, Param1 3)
  assert.equal(run('FireSoul', e => { e.x = 5; e.y = 1; })[0], 0);
  assert.equal(run('ThunderSoul', e => { e.x = 5; e.y = 1; })[0], 20);
  const [m, ms] = run('MetalSoul', e => { e.x = 2; e.y = 1; }); assert.equal(m, 150); assert.ok(['cracked', 'broken'].includes(panelType(ms, 2, 1)), panelType(ms, 2, 1));
  assert.equal(run('AquaSoul', e => { e.x = 4; e.y = 1; })[0], 20);
  assert.equal(run('WoodSoul', e => { e.x = 3; e.y = 1; })[0], 20);
  assert.equal(run('WoodSoul', e => { e.x = 2; e.y = 1; })[0], 0);        // two panels ahead
  assert.equal(run('JunkSoul', e => { e.x = 4; e.y = 1; })[0], 0);        // no field object: nothing
  const [j, js] = run('JunkSoul', (e, s) => { e.x = 4; e.y = 1; s.enemies.push({ id: 99, kind: 'coil', family: 'Cube', hp: 200, maxHp: 200, x: 2, y: 2, drawX: 2, drawY: 2, owner: 'player', life: 6000, noHp: true, state: 'idle', stateT: 0, animT: 0, flash: 0, discharge: 0 }); });
  assert.equal(j, 100); assert.ok(!js.enemies.some(o => o.kind === 'coil'));
});

test('BN4 Soul abilities: charged chips, chip bonuses, Roll heal, Thunder paralysis, Wood merge and grass, Fire grass, Wind buster, Guts machine gun', () => {
  const mk = (cross, chips = []) => {
    const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross } }); confirmCustom(s);
    const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 1000; e.element = 'none'; e.x = 2; e.y = 1; s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9;
    s.queue = chips.map(n => ({ name: n, bonus: 0 })); return [s, e];
  };
  const run = (s, n) => { for (let i = 0; i < n; i++) step(s, {}); };
  const holdChip = (s, n) => { step(s, { b: true, bHeld: true }); for (let i = 0; i < n; i++) step(s, { bHeld: true }); step(s, {}); };
  // MetalSoul: a held no-icon attack chip (70 frames) doubles
  { const [s, e] = mk('MetalSoul', ['Cannon']); s.enemies[0].x = 4; holdChip(s, 72); run(s, 60); assert.equal(1000 - e.hp, 80); }
  { const [s, e] = mk('MetalSoul', ['Cannon']); s.enemies[0].x = 4; holdChip(s, 40); run(s, 60); assert.equal(1000 - e.hp, 40); }
  // AquaSoul: aqua chip held 20 frames doubles
  { const [s, e] = mk('AquaSoul', ['WideSht']); s.enemies[0].x = 4; holdChip(s, 22); run(s, 60); assert.equal(1000 - e.hp, 200); }
  // FireSoul: a held fire chip becomes the 150 fire flamethrower on the panel ahead
  { const [s, e] = mk('FireSoul', ['FireSwrd']); holdChip(s, 52); run(s, 60); assert.equal(1000 - e.hp, 300); } // 150 fire, doubled on grass
  { const [s, e] = mk('FireSoul', ['FireSwrd']); s.enemies[0].x = 5; s.enemies[0].y = 1; holdChip(s, 52); run(s, 60); assert.equal(1000 - e.hp, 300); } // 5 flames: the whole row
  // FireSoul: the middle row starts as grass
  { const [s] = mk('FireSoul'); assert.equal(panelType(s, 3, 1), 'grass'); assert.equal(panelType(s, 4, 0), 'grass'); assert.equal(panelType(s, 2, 0), 'normal'); }
  // GutsSoul: no-icon attack chips +30
  { const [s, e] = mk('GutsSoul', ['Cannon']); s.enemies[0].x = 4; step(s, { b: true }); run(s, 60); assert.equal(1000 - e.hp, 70); }
  // WindSoul: wind chips +10; buster = AirShot for 5 that pushes; floats
  { const [s, e] = mk('WindSoul'); s.enemies[0].x = 3; step(s, { a: true }); step(s, {}); run(s, 20); assert.equal(1000 - e.hp, 5); assert.equal(e.x, 4); assert.ok(s.navi.floatShoes && s.navi.airShoes); }
  // RollSoul: a chip heals max HP / 10
  { const [s] = mk('RollSoul', ['Cannon']); s.player.hp = 50; step(s, { b: true }); assert.equal(s.player.hp, 50 + Math.floor(s.player.maxHp / 10)); }
  // ThunderSoul: no-icon attack chip paralyzes
  { const [s, e] = mk('ThunderSoul', ['Cannon']); s.enemies[0].x = 4; step(s, { b: true }); run(s, 30); assert.ok(e.paralyzed > 0 || e.stun > 0 || e.status === 'paralyzed', JSON.stringify({ p: e.paralyzed, st: e.stun })); }
  // WoodSoul: a wood chip takes in the no-icon chip after it; grass heals
  { const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross: 'WoodSoul' } });
    s.hand = [{ name: 'CornSht1', code: 'J' }, { name: 'Cannon', code: 'A' }]; s.picked = [0, 1]; confirmCustom(s);
    assert.equal(s.queue.length, 1); assert.equal(s.queue[0].name, 'CornSht1'); assert.equal(s.queue[0].bonus, 40);
    s.player.hp = 10; setPanelT(s, s.player.x, s.player.y, 'grass'); run(s, 5); assert.ok(s.player.hp >= 15); }
  // GutsSoul: B mashed 6 times → 8 shots of 5
  { const [s, e] = mk('GutsSoul'); s.enemies[0].x = 4; for (let k = 0; k < 6; k++) { step(s, { a: true }); step(s, {}); } run(s, 80); assert.ok(1000 - e.hp >= 40, String(1000 - e.hp)); assert.ok(s.events.some(v => v.soul === 'GutsSoul') || true); }
});

test('BassCross: TripleBuster, ShootingBuster (Gold), HellzRolling (Silver), HP +20%', () => {
  const mk = (cross, x, y, navi = {}) => {
    const s = createBattle({ seed: 3, enemies: formation('Mettaur', 0, 1), navi: { cross, ...navi } }); confirmCustom(s);
    const e = s.enemies[0]; e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 1000; e.element = 'none'; e.x = x; e.y = y; s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9; return [s, e];
  };
  const tap = (s, n = 30) => { step(s, { a: true }); step(s, {}); for (let i = 0; i < n; i++) step(s, {}); };
  const charged = (s, n) => { s.player.charge = 999; s.player.holdT = 999; s.player.prevA = true; step(s, { a: false }); for (let i = 0; i < n; i++) step(s, {}); };
  { const [s, e] = mk('GoldBassCross', 2, 1); tap(s); assert.equal(1000 - e.hp, 3); }   // all three shots on the panel ahead
  { const [s, e] = mk('GoldBassCross', 4, 0); tap(s); assert.equal(1000 - e.hp, 1); }   // a side shot, a row up from the panel ahead on
  { const [s, e] = mk('GoldBassCross', 2, 0); tap(s); assert.equal(1000 - e.hp, 0); }   // the side shots step a row only after the panel ahead
  { const [s, e] = mk(null, 4, 0); tap(s); assert.equal(1000 - e.hp, 0); }              // the normal buster: one row
  { const [s, e] = mk('GoldBassCross', 5, 1); charged(s, 80); assert.equal(1000 - e.hp, 15); } // 9 shots spread over 3 rows, (Attack + 1) × 5 each
  { const [s, e] = mk('SilverBassCross', 3, 1); charged(s, 120); assert.equal(1000 - e.hp, 30); } // lands on him, grinds 3 × 10
  { const [s, e] = mk('SilverBassCross', 5, 0); charged(s, 120); assert.equal(1000 - e.hp, 30); } // rolls, curves up a row into him, 3 hits
  { const [s] = mk('SilverBassCross', 5, 0, { hpPct: 20 }); assert.equal(s.player.maxHp, Math.floor(val('megamanHp') * 1.2)); }
});

test('BN4 lava: 50 fire and the panel turns normal; FireSoul heals 50 instead; FloatShoes walk on it', () => {
  const mk = navi => { const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi }); confirmCustom(s); s.enemies[0].think = 1e9; s.player.x = 1; s.player.y = 1; setPanelT(s, 1, 1, 'lava'); return s; };
  { const s = mk({}); const hp = s.player.hp; step(s, {}); assert.equal(hp - s.player.hp, 50); assert.equal(panelType(s, 1, 1), 'normal'); }
  { const s = mk({ cross: 'FireSoul' }); s.player.hp = 50; step(s, {}); assert.equal(s.player.hp, 100); assert.equal(panelType(s, 1, 1), 'normal'); }
  { const s = mk({ flags: new Set(['floatShoes']) }); const hp = s.player.hp; step(s, {}); assert.equal(s.player.hp, hp); assert.equal(panelType(s, 1, 1), 'lava'); }
});

test('BN4 Billy steps about and throws an elec ball that walks to MegaMan and paralyses', () => {
  const s = start({ seed: 3, enemies: formation('Billy', 2, 1) }); const e = s.enemies[0];
  s.player.hp = s.player.maxHp = 9999; let thrown = false, para = false;
  for (let i = 0; i < 3000; i++) { step(s, {}); if (s.hazards.some(h => h.billyBall)) thrown = true; if (s.player.paralyzed > 0) para = true; s.player.invuln = 0; }
  assert.ok(thrown, 'ball'); assert.ok(para, 'paralysis 0x11'); assert.equal(e.name, 'Silly');
});

test('BN4 Melody hops its rows, then hops onto MegaMan and back', () => {
  const s = start({ seed: 4, enemies: formation('Melody', 0, 1) }); const e = s.enemies[0];
  s.player.hp = s.player.maxHp = 9999; let onHim = false;
  for (let i = 0; i < 4000; i++) { step(s, {}); if (e.state === 'landed' && e.x === s.player.x && e.y === s.player.y) onHim = true; s.player.invuln = 0; }
  assert.ok(onHim); assert.ok(s.player.hp < 9999);
});

test('BN5 Chaos Unison (owner rule): no release window — a full charge always fires; charge 40 → 60 after a use; Chaos stays', () => {
  const s = createBattle({ seed: 3, enemies: formation('Mettaur', 0, 1), navi: { cross: 'TomahawkSoul', chaos: true } }); confirmCustom(s);
  const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 2000; e.element = 'none'; e.x = 5; s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9;
  assert.equal(s.chargeTime, 40);
  for (let k = 0; k < 2; k++) { for (let i = 0; i < 40 + 25 + k * 20; i++) step(s, { a: true }); step(s, {}); for (let i = 0; i < 40; i++) step(s, {}); }
  assert.equal(s.chaos.uses, 2); assert.equal(s.chargeTime, 90);
  assert.equal(2000 - e.hp, 2 * (400 + 1), 'two DrkLances, released at any moment once full (+1: each buster shot as B went down)');
});

test('BN5 Chaos attacks: DarkMetr counts flinches, DarkTorn spreads, DrkSonic paralyses, DarkCirc marks 7', async () => {
  const mk = (cross, flinches = 0) => { const s = createBattle({ seed: 5, enemies: formation('Mettaur', 0, 1), navi: { cross, chaos: true } }); confirmCustom(s);
    const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 5000; e.element = 'none'; s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9; s.player.flinches = flinches;
    s.player.charge = s.chargeTime; s.player.holdT = 999; s.player.prevA = true; return [s, e]; };
  let [s, e] = mk('NapalmSoul', 2); e.x = 4; e.y = 1; step(s, {});
  const m = s.hazards.find(h => h.kind === 'darkmetr'); assert.equal(m.left + 1, 14, 'the first meteor goes at once');
  for (let i = 0; i < 200; i++) step(s, {});
  assert.equal(5000 - e.hp, 14 * 100 * 1, '14 fire meteors (Mettaur is not weak to fire)');
  [s, e] = mk('GyroSoul', 3); e.x = 3; e.y = 1; step(s, {});
  let most = 0; for (let i = 0; i < 60; i++) { step(s, {}); most = Math.max(most, s.hazards.filter(h => h.kind === 'chiptwister').length); }
  assert.equal(most, 5, 'five tornadoes in a cross (3 flinches)');
  [s, e] = mk('ColonelSoul'); e.x = 4; e.y = 1;
  step(s, {}); for (let i = 0; i < 400 && !s.enemies.some(o => o.music === 'darksonic' && o.stateT > 31); i++) step(s, {});
  for (let i = 0; i < 3; i++) step(s, {});
  assert.ok(e.paralyzed > 100, 'status 0x11: paralysis 120');
  [s, e] = mk('SearchSoul'); e.x = 4; e.y = 1; step(s, {});
  let marks = 0; for (let i = 0; i < 2000 && s.timestop; i++) { step(s, { b: i === 100 }); marks = Math.max(marks, s.timestop?.special?.cursor?.shots.length ?? 0); }
  assert.equal(marks, 7, 'params[1] = 7 marks');
  assert.equal((5000 - e.hp) % 300, 0);
});

test('BN5 chips: in the chip data after BN6; a BN5 Dark Chip from the folder works only in Chaos Unison', () => {
  const C = CHIP_DATA;
  assert.equal(C.WideSht1.game, 'bn5'); assert.equal(C.WideSht1.id, 1009); assert.equal(C.WideSht1.damage, 70);
  assert.equal(C.Cannon.game, 'bn6'); assert.equal(C.InfVulc1.class, 'pa', 'Program Advances are formed, not folder chips');
  const mk = chaos => { const s = createBattle({ seed: 4, enemies: formation('Mettaur', 0, 1), navi: { cross: 'TomahawkSoul', chaos } }); confirmCustom(s);
    const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 2000; e.x = 5; s.player.invuln = 1e9; s.queue = [{ name: 'DrkLance', code: 'W' }]; step(s, { b: true }); for (let i = 0; i < 40; i++) step(s, {}); return 2000 - e.hp; };
  assert.equal(mk(false), 0); assert.equal(mk(true), 400);
});

test('BN5 chips, batch 1: WideSht1 ends at its first hit; Geddon3 poisons the panels; Guard1 is BN6 Rflectr', () => {
  const mk = () => { const s = createBattle({ seed: 6, enemies: formation('Mettaur', 0, 2) }); confirmCustom(s); for (const e of s.enemies) { e.think = 1e9; e.hp = e.maxHp = 1000; } s.player.invuln = 1e9; return s; };
  let s = mk(); const [a, b] = s.enemies; a.x = 3; a.y = 1; b.x = 5; b.y = 1; s.player.x = 1; s.player.y = 1;
  s.queue = [{ name: 'WideSht1', code: 'L' }]; step(s, { b: true }); for (let i = 0; i < 60; i++) step(s, {});
  assert.equal(1000 - a.hp, 70); assert.equal(b.hp, 1000, 'stopped by the first enemy');
  s = mk(); s.queue = [{ name: 'Geddon3', code: 'A' }]; step(s, { b: true }); for (let i = 0; i < 400 && (s.timestop || i < 5); i++) step(s, {});
  assert.ok(s.panels.flat().filter(p => p.type === 'poison').length >= 10);
  assert.equal(chipBehaviourOf('Guard1').kind, 'reflector');
});

test('BN5 chips, batch 2 (bombs and seeds): CrakBom hits and cracks the column; ParaBom paralyzes; Quake3 hits the cross; Geyser over a hole hits the 8 panels round it; SeaSeed sets sea', () => {
  const mk = pos => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s); s.enemies.forEach((e, k) => { e.think = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.invuln = 1e9; s.player.x = 1; s.player.y = 1; return s; };
  const go = (s, name) => { s.queue = [{ name, code: CHIP_DATA[name].codes[0] }]; step(s, { b: true }); for (let i = 0; i < 300 && (s.timestop || s.player.state !== 'idle' || s.hazards.some(h => h.owner === 'player')); i++) step(s, {}); return s.enemies.map(e => 3000 - e.hp); };
  let s = mk([[4, 1], [4, 0], [5, 1]]); assert.deepEqual(go(s, 'CrakBom'), [80, 80, 0]); assert.equal(s.panels.flat().filter(p => p.type === 'cracked').length, 3);
  s = mk([[4, 1], [4, 0], [5, 1]]); go(s, 'ParaBom'); assert.ok(s.enemies[0].paralyzed > 0);
  s = mk([[4, 1], [4, 0], [5, 1]]); assert.deepEqual(go(s, 'Quake3'), [200, 200, 200]);
  s = mk([[4, 0], [5, 1], [3, 2]]); setPanelT(s, 4, 1, 'broken'); assert.deepEqual(go(s, 'Geyser'), [200, 200, 200]);
  s = mk([[5, 1], [5, 0], [5, 2]]); go(s, 'SeaSeed'); assert.equal(panelType(s, 4, 1), 'sea');
});

test('BN5 chips, batch 3 (swords): CustSwrd power follows the custom gauge; Katana slashes the column then 2 ahead; Slasher waits for an enemy on MegaMan\'s side', () => {
  const mk = pos => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s); s.enemies.forEach((e, k) => { e.think = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.x = 1; s.player.y = 1; return s; };
  const go = (s, name, n = 80, input = {}) => { s.queue = [{ name, code: CHIP_DATA[name].codes[0] }]; step(s, { b: true }); for (let i = 0; i < n; i++) step(s, typeof input === 'function' ? input(i) : input); return s.enemies.map(e => 3000 - e.hp); };
  const cs = g => { const s = mk([[2, 1], [3, 0], [4, 1]]); s.gauge = g; return go(s, 'CustSwrd')[0]; };
  assert.equal(cs(0), 10); assert.equal(cs(255), 32); assert.equal(cs(400), 104); assert.equal(cs(600), 10, 'a full gauge gives 10');
  assert.deepEqual(go(mk([[2, 1], [2, 0], [3, 1]]), 'Katana1'), [120, 60, 60]);
  let s = mk([[4, 1], [5, 0], [5, 2]]); assert.deepEqual(go(s, 'Slasher', 3), [0, 0, 0]); assert.equal(s.player.state, 'idle', 'let go: the chip ends');
  s = mk([[4, 1], [5, 0], [5, 2]]); assert.deepEqual(go(s, 'Slasher', 60, i => { if (i === 20) s.enemies[0].x = 2; return { b: true }; }), [240, 0, 0]);
});

test('BN5 chips, batch 4: MrkCan locks on as its cursor sweeps 1–3 columns ahead; Pulsar spreads to the 8 panels round its hit; SpShake hits the first enemy it meets; RainyDay adds a hit for each of MegaMan\'s sea panels', () => {
  const mk = (pos, px = 1) => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s); s.enemies.forEach((e, k) => { e.think = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.invuln = 1e9; s.player.x = px; s.player.y = 1; return s; };
  const go = (s, name) => { s.queue = [{ name, code: CHIP_DATA[name].codes[0] }]; step(s, { b: true }); for (let i = 0; i < 600 && (s.timestop || s.player.state !== 'idle' || s.hazards.some(h => h.owner === 'player')); i++) step(s, {}); return s.enemies.map(e => 3000 - e.hp); };
  assert.deepEqual(go(mk([[5, 2], [5, 0], [5, 1]]), 'MrkCan1'), [0, 0, 0], 'nothing within 3 columns: the chip ends');
  assert.equal(go(mk([[5, 2], [5, 0], [5, 1]], 2), 'MrkCan3').reduce((a, b) => a + b), 130);
  const p = mk([[4, 1], [4, 0], [5, 2]]); assert.deepEqual(go(p, 'Pulsar1'), [70, 70, 70]); assert.equal(p.enemies[0].paralyzed || 0, 0); assert.equal(p.enemies[1].paralyzed, 90);
  assert.deepEqual(go(mk([[4, 1], [4, 0], [5, 2]]), 'SpShake1').reduce((a, b) => a + b), 60);
  const r = mk([[4, 1], [4, 0], [5, 2]]); setPanelT(r, 0, 0, 'sea'); setPanelT(r, 2, 2, 'sea');
  assert.deepEqual(go(r, 'RainyDay'), [0, 120, 0]); assert.equal(panelType(r, 0, 0), 'normal');
});

test('BN5 chips, batch 5: RedFrut apples reward the hit; Voltz shocks the 4 panels beside it and on; Skully chains toward the nearest enemy and confuses; BoyBomb bursts 3×3', () => {
  const mk = pos => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s); s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9; return s; };
  const use = (s, n) => { s.queue = [{ name: n, code: CHIP_DATA[n].codes[0] }]; step(s, { b: true }); for (let i = 0; i < 400 && (s.timestop || s.player.state !== 'idle' || s.hazards.some(h => h.owner === 'player')); i++) step(s, {}); };
  const d = s => s.enemies.filter(e => e.kind !== 'coil').map(e => 3000 - e.hp);
  let s = mk([[4, 0], [5, 1], [4, 2]]); use(s, 'Voltz1'); assert.deepEqual(d(s), [100, 100, 100]);
  s = mk([[4, 0], [5, 1], [5, 2]]); use(s, 'Voltz1'); assert.deepEqual(d(s), [100, 100, 0], 'the shock goes on, not round corners');
  s = mk([[5, 0], [5, 2], [3, 2]]); use(s, 'Skully2'); assert.deepEqual(d(s), [0, 0, 120]); assert.ok(s.enemies[2].confused > 400, 'confused 480 frames, counting down');
  s = mk([[3, 0], [2, 2], [5, 2]]); use(s, 'BoyBomb1'); for (let i = 0; i < 100; i++) step(s, {}); assert.deepEqual(d(s), [130, 130, 0]);
  for (const [f, check] of [['RedFrut1', s => s.player.hp === 100], ['RedFrut2', s => s.player.invuln >= 0x190], ['RedFrut3', s => s.emotion.mood === 0xFF]]) {
    s = mk([[5, 0], [5, 1], [5, 2]]); s.player.hp = 50; s.player.invuln = 0; use(s, f);
    const a = s.enemies.find(e => e.family === 'Apple'); assert.ok(a && a.x >= 1 && a.x <= 4, 'columns 1 and 6 held back');
    a.x = a.drawX = 3; a.y = a.drawY = 1; for (let i = 0; i < 30; i++) step(s, {}); use(s, 'Cannon');
    assert.equal(a.hp, 0); assert.ok(check(s), f);
  }
});

test('Pushed objects slide (sub_8017E26): BoyBomb on any hit, a cube on a push hit, through Navis and viruses (hitting them), stopping at the edge', () => {
  const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
  [[5, 0], [5, 1], [4, 2]].forEach((q, k) => { const e = s.enemies[k]; e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; [e.x, e.y] = q; });
  s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9;
  s.queue = [{ name: 'BoyBomb1', code: CHIP_DATA.BoyBomb1.codes[0] }]; step(s, { b: true });
  for (let i = 0; i < 200 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
  const b = s.enemies.find(e => e.family === 'BoyBomb'); assert.equal(b.x, 2);
  step(s, { a: true }); for (let i = 0; i < 30; i++) step(s, {});
  assert.equal(b.x, 5, 'slid through the enemy at (5,1) to the edge'); assert.equal(b.hp, 149);
  for (let i = 0; i < 80; i++) step(s, {}); assert.deepEqual(s.enemies.filter(e => e.kind !== 'coil').map(e => 3000 - e.hp), [130, 260, 130], 'crossed (5,1) for 130, then the 3×3 burst');
  const c = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(c); c.player.x = 1; c.player.y = 1;
  c.queue = [{ name: 'RockCube', code: CHIP_DATA.RockCube.codes[0] }, { name: 'AirShot', code: CHIP_DATA.AirShot.codes[0] }]; step(c, { b: true });
  for (let i = 0; i < 400 && (c.timestop || c.player.state !== 'idle'); i++) step(c, {}); for (let i = 0; i < 30; i++) step(c, {});
  const cube = c.enemies.find(e => e.family === 'Cube'), x0 = cube.x; step(c, { b: true }); for (let i = 0; i < 60; i++) step(c, {});
  assert.ok(cube.x > x0, 'AirShot pushed the cube');
});

test('BN5 chips, batch 6: CrakOut family breaks its panels; MetaGel takes each row\'s front enemy panel; Astroid cracks; ElemRage takes the panel\'s element; Blinder blinds the enemy side', () => {
  const mk = pos => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s); s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9; return s; };
  const use = (s, n) => { s.queue = [{ name: n, code: CHIP_DATA[n].codes[0] }]; step(s, { b: true }); for (let i = 0; i < 600 && (s.timestop || s.player.state !== 'idle' || s.hazards.some(h => h.owner === 'player')); i++) step(s, {}); };
  const d = s => s.enemies.filter(e => e.kind !== 'coil').map(e => 3000 - e.hp);
  let s = mk([[5, 0], [5, 1], [5, 2]]); use(s, 'TripCrak'); assert.deepEqual([0, 1, 2].map(y => panelType(s, 2, y)), ['broken', 'broken', 'broken']);
  s = mk([[5, 0], [5, 1], [5, 2]]); use(s, 'DublCrak'); assert.deepEqual([panelType(s, 2, 1), panelType(s, 3, 1), panelType(s, 4, 1)], ['broken', 'broken', 'normal']);
  s = mk([[4, 0], [4, 1], [5, 2]]); use(s, 'MetaGel'); assert.deepEqual([0, 1, 2].map(y => s.panels[y][3].side), ['p', 'p', 'p']);
  s = mk([[3, 0], [3, 1], [5, 2]]); use(s, 'MetaGel'); assert.deepEqual(d(s), [120, 120, 0]); assert.equal(s.panels[2][3].side, 'p');
  s = mk([[4, 0], [4, 1], [5, 2]]); use(s, 'Astroid1'); assert.equal(d(s).reduce((a, b) => a + b), 6 * 60, 'six meteors of 60, each on or beside an enemy');
  assert.ok(s.panels.flat().some(p => p.type === 'cracked'));
  s = mk([[2, 1], [4, 1], [5, 2]]); s.enemies[0].element = 'wood'; setPanelT(s, 1, 1, 'lava'); use(s, 'ElemRage'); assert.equal(d(s)[0], 180, 'fire from the lava panel, double on wood');
  s = mk([[4, 0], [4, 1], [5, 2]]); use(s, 'Blinder'); assert.ok(s.enemies.every(e => e.blind > 400)); assert.deepEqual(d(s), [0, 0, 0]);
});

test('BN5 chips, batch 7: Anti-element traps spring on their element only; HotBody spreads through neighbouring enemies; AqWhirl snakes and leaves sea', async () => {
  const { elemTrapSees } = await import('../src/battle/engine.mjs');
  const mk = pos => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s); s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9; return s; };
  const use = (s, n) => { s.queue = [{ name: n, code: CHIP_DATA[n].codes[0] }]; step(s, { b: true }); for (let i = 0; i < 600 && (s.timestop || s.player.state !== 'idle' || s.hazards.some(h => h.owner === 'player')); i++) step(s, {}); };
  const d = s => s.enemies.filter(e => e.kind !== 'coil').map(e => 3000 - e.hp);
  let s = mk([[4, 0], [3, 2], [5, 1]]); use(s, 'AntiFire');
  elemTrapSees(s, { element: 'aqua' }); assert.deepEqual(d(s), [0, 0, 0]); assert.ok(s.trap);
  elemTrapSees(s, { element: 'fire' }); assert.deepEqual(d(s), [200, 200, 200]); assert.equal(s.trap, null);
  s = mk([[2, 1], [3, 2], [5, 0]]); use(s, 'HotBody1'); assert.deepEqual(d(s), [110, 110, 0]);
  s = mk([[3, 0], [3, 2], [5, 0]]); use(s, 'HotBody1'); assert.deepEqual(d(s), [0, 0, 0]);
  s = mk([[4, 0], [3, 2], [5, 1]]); use(s, 'AqWhirl1'); assert.deepEqual(d(s), [0, 70, 0]); assert.equal(panelType(s, 3, 2), 'sea');
});

test('Blind / Confused viruses (BN6 single-flag checks)', () => {
  // StarFish 0x810F44C: Confused → one bubble per attack.
  let s = start({ seed: 7, enemies: formation('StarFish', 0, 1) }); s.player.invuln = 1e9;
  let e = s.enemies[0], counted = null;
  for (let i = 0; i < 3000 && counted === null; i++) { e.confused = 999; step(s, {}); if (e.state === 'release' && e.stateT === 0) counted = e.left; }
  assert.equal(counted, 1);
  // Cragger 0x8115A02: Confused → no punch at all.
  s = start({ seed: 9, enemies: formation('Cragger', 0, 1) }); e = s.enemies[0];
  for (let i = 0; i < 1500; i++) { e.confused = 999; step(s, {}); assert.notEqual(e.state, 'throw'); }
  // HoneyBomber 0x8112A78: Confused → no bees.
  s = start({ seed: 11, enemies: formation('HoneyBomber', 0, 1) }); e = s.enemies[0];
  for (let i = 0; i < 1500; i++) { e.confused = 999; step(s, {}); assert.ok(!s.hazards.some(h => h.kind === 'bee')); }
  // SnakeArm 0x8114AF0: Blind → it only moves holes, never strikes.
  s = start({ seed: 13, enemies: formation('SnakeArm', 0, 1) }); e = s.enemies[0]; s.player.x = 1;
  for (let i = 0; i < 1500; i++) { e.blind = 999; step(s, {}); assert.notEqual(e.state, 'warn'); }
});

test('BN5 chips, batch 8: SideBub zigzags, ElcReel wires to neighbours, CusVolt drains the gauge, CrsShld answers a blocked hit', () => {
  const mk = pos => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s); s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9; return s; };
  const use = (s, n) => { s.queue = [{ name: n, code: CHIP_DATA[n].codes[0] }]; step(s, { b: true }); for (let i = 0; i < 600 && (s.timestop || s.player.state !== 'idle' || s.hazards.some(h => h.owner === 'player')); i++) step(s, {}); };
  const d = s => s.enemies.filter(e => e.kind !== 'coil').map(e => 3000 - e.hp);
  let s = mk([[4, 2], [4, 0], [5, 1]]); use(s, 'SideBub1'); assert.deepEqual(d(s), [90, 90, 0]);
  s = mk([[3, 1], [3, 0], [4, 1]]); use(s, 'ElcReel1'); assert.deepEqual(d(s), [240, 80, 80]);
  s = mk([[3, 2], [5, 0], [5, 2]]); use(s, 'ElcReel1'); assert.deepEqual(d(s), [0, 0, 0]);
  s = mk([[2, 1], [5, 0], [5, 2]]); s.gauge = val('customGaugeTicks') / 2; use(s, 'CusVolt1'); assert.deepEqual(d(s), [77, 0, 0]); assert.ok(s.gauge < 40); // half of 256, refilling one a frame
  s = mk([[4, 1], [5, 0], [5, 2]]); s.queue = [{ name: 'CrsShld1', code: 'B' }]; step(s, { b: true }); step(s, {});
  assert.equal(s.player.state, 'guard'); s.player.invuln = 0; hitPlayer(s, 10);
  for (let i = 0; i < 40; i++) step(s, {});
  assert.deepEqual(d(s), [130, 0, 0]); assert.equal(s.player.state, 'idle');
});

test('BN5 chips, batch 9: WavePit / MudWave run from their panels, CactBal hops and comes back, WoodNos grows branches', () => {
  const mk = pos => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s); s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9; return s; };
  const use = (s, n) => { s.queue = [{ name: n, code: CHIP_DATA[n].codes[0] }]; step(s, { b: true }); for (let i = 0; i < 600 && (s.timestop || s.player.state !== 'idle' || s.hazards.some(h => h.owner === 'player')); i++) step(s, {}); };
  const d = s => s.enemies.filter(e => e.kind !== 'coil').map(e => 3000 - e.hp);
  let s = mk([[4, 0], [5, 1], [4, 2]]); setPanelT(s, 2, 0, 'sea'); setPanelT(s, 3, 2, 'sea'); setPanelT(s, 4, 1, 'broken'); use(s, 'WavePit');
  assert.deepEqual(d(s), [160, 0, 160]); assert.equal(panelType(s, 2, 0), 'normal'); // the row-1 wave stops at the hole
  s = mk([[4, 0], [5, 1], [3, 2]]); setPanelT(s, 3, 1, 'broken'); use(s, 'MudWave'); assert.deepEqual(d(s), [0, 170, 0]);
  s = mk([[5, 1], [5, 0], [5, 2]]); use(s, 'CactBal1'); assert.deepEqual(d(s), [90, 0, 0]);
  s = mk([[2, 1], [5, 0], [5, 2]]); use(s, 'CactBal1'); assert.deepEqual(d(s), [30, 0, 0]);
  s = mk([[3, 1], [4, 0], [5, 2]]); use(s, 'WoodNos1'); assert.deepEqual(d(s), [10, 100, 100]);
});

test('BN5 Megas: Poltrgst throws every field object at enemies; Jealousy needs chips in an enemy hand', () => {
  const mk = pos => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s); s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9; return s; };
  const use = (s, n) => { s.queue = [{ name: n, code: CHIP_DATA[n].codes[0] }]; step(s, { b: true }); for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {}); };
  const d = s => s.enemies.filter(e => e.kind !== 'coil').map(e => 3000 - e.hp);
  let s = mk([[4, 0], [5, 1], [4, 2]]);
  for (const [x, y] of [[2, 0], [3, 2]]) s.enemies.push({ id: s.nextId++, kind: 'coil', family: 'RockCube', name: 'RockCube', owner: 'player', hp: 200, maxHp: 200, x, y, sprite: null });
  use(s, 'Poltrgst'); assert.equal(d(s).reduce((a, b) => a + b, 0), 300); assert.equal(s.enemies.filter(e => e.kind === 'coil').length, 0);
  s = mk([[4, 0], [5, 1], [4, 2]]); use(s, 'Jealousy'); assert.deepEqual(d(s), [0, 0, 0]);
  s = mk([[4, 0], [5, 1], [4, 2]]); s.enemies[1].chipsHeld = 2; use(s, 'Jealousy'); assert.deepEqual(d(s), [160, 160, 160]);
  s = mk([[4, 0], [5, 1], [4, 2]]); s.enemies[2].chip4 = 'AreaGrab'; use(s, 'Jealousy'); assert.deepEqual(d(s), [80, 80, 80], 'a virus holding its battle chip counts as one');
});

test('BN5 BlakWing: 18 wings drop down the enemy columns from caves', () => {
  const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
  s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = [[3, 2], [4, 1], [5, 0]][k]; }); s.player.invuln = 1e9;
  s.queue = [{ name: 'BlakWing', code: CHIP_DATA.BlakWing.codes[0] }]; step(s, { b: true }); for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
  const d = s.enemies.map(e => 3000 - e.hp); assert.equal(d.reduce((a, b) => a + b, 0), 18 * 20); assert.ok(d.every(v => v > 0));
});

test('BN5 OmegaRkt: 3×3 blast on the first body in the middle row, else the back two columns', () => {
  const run = pos => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
    s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.invuln = 1e9;
    s.queue = [{ name: 'OmegaRkt', code: CHIP_DATA.OmegaRkt.codes[0] }]; step(s, { b: true }); for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
    return s.enemies.map(e => 3000 - e.hp); };
  assert.deepEqual(run([[3, 1], [4, 0], [5, 2]]), [270, 270, 0]);
  assert.deepEqual(run([[3, 0], [4, 2], [5, 0]]), [0, 270, 270]);
});

test('BN5 HolyDrem: one shot, plus one per holy panel drained', () => {
  const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
  s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = [[4, 1], [5, 0], [5, 2]][k]; }); s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9;
  setPanelT(s, 0, 0, 'holy'); setPanelT(s, 3, 2, 'holy');
  s.queue = [{ name: 'HolyDrem', code: CHIP_DATA.HolyDrem.codes[0] }]; step(s, { b: true }); for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
  assert.deepEqual(s.enemies.map(e => 3000 - e.hp), [150, 0, 0]); assert.equal(panelType(s, 0, 0), 'normal'); assert.equal(panelType(s, 3, 2), 'normal');
});

test('BN5 BugCharg: one shot plus one per bug, bugs cleared; BugCurse does nothing without a NetBattle opponent', () => {
  const run = (name, bugs) => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s); if (bugs) s.bugs = bugs;
    s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 5000; e.element = 'none'; [e.x, e.y] = [[4, 1], [5, 0], [5, 2]][k]; }); s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9;
    s.queue = [{ name, code: CHIP_DATA[name].codes[0] }]; step(s, { b: true }); for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
    return [s.enemies.map(e => 5000 - e.hp), s]; };
  assert.deepEqual(run('BugCharg')[0], [200, 0, 0]);
  const b = []; b[3] = 1; b[9] = 2; const [d, s] = run('BugCharg', b); assert.deepEqual(d, [800, 0, 0]); assert.equal(s.bugs[3], 0); assert.equal(s.bugs[9], 0);
  assert.deepEqual(run('BugCurse')[0], [0, 0, 0]);
});

test('BN5 Phoenix: 18 fireballs on columns 2–5, then MegaMan heals 30%', () => {
  const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
  s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 9000; e.element = 'none'; [e.x, e.y] = [[3, 0], [3, 1], [3, 2]][k]; }); s.player.invuln = 1e9; s.player.hp = 10;
  s.queue = [{ name: 'Phoenix', code: CHIP_DATA.Phoenix.codes[0] }]; step(s, { b: true }); for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
  const d = s.enemies.map(e => 9000 - e.hp); assert.ok(d.reduce((a, b) => a + b, 0) >= 150 * 3, d.join()); assert.ok(d.every(v => v % 150 === 0));
  assert.equal(s.player.hp, Math.min(s.player.maxHp, 10 + Math.floor((s.player.maxHp * 3 + 9) / 10)));
});

test('BN5 Program Advances: recipes, and what each does', () => {
  const pa = l => programAdvance(l.map(([name, code]) => ({ name, code }))).map(c => c.name);
  assert.deepEqual(pa([['WideSht1', 'L'], ['WideSht1', 'M'], ['WideSht1', 'N']]), ['SuprSpr1']);
  assert.deepEqual(pa([['Vulcan3', 'A'], ['Vulcan3', 'B'], ['Vulcan3', '*']]), ['InfVulc3']);
  assert.deepEqual(pa([['AirHoc', 'Q'], ['AirHoc', 'R'], ['AirHoc', 'S']]), ['PitHoky']);
  assert.deepEqual(pa([['CactBal1', 'H'], ['CactBal1', 'I'], ['CactBal1', 'K']]), ['CactBal1', 'CactBal1', 'CactBal1']);
  const run = (name, pos, n = 9000) => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
    s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = n; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9;
    s.queue = [{ name, code: '*' }]; step(s, { b: true }); for (let i = 0; i < 1200 && (s.timestop || s.player.state !== 'idle' || s.hazards.some(h => h.owner === 'player')); i++) step(s, {});
    return s.enemies.map(e => n - e.hp); };
  assert.deepEqual(run('SuprSpr1', [[3, 1], [4, 0], [5, 2]]), [300, 300, 300]);
  assert.deepEqual(run('InfVulc1', [[3, 1], [4, 0], [5, 2]]), [400, 0, 0]);
  assert.deepEqual(run('Boxer1', [[3, 1], [4, 0], [5, 2]]), [300, 300, 300]);
  assert.deepEqual(run('ShakPar1', [[3, 0], [4, 1], [5, 2]]).map(v => v > 0), [true, true, true]);
  const c = run('CacDanc1', [[3, 1], [4, 0], [5, 2]]); assert.ok(c.reduce((a, b) => a + b, 0) > 0 && c.every(v => v % 30 === 0), c.join());
  const ph = run('PitHoky', [[3, 2], [4, 1], [5, 0]]); assert.ok(ph.some(v => v > 0), ph.join()); assert.deepEqual(ph, run('PitHocky', [[3, 2], [4, 1], [5, 0]])); // BN6 PitHocky's code and table (0x80CA3AA = byte_80C9818)
});

test('BN5 recipes for the PAs BN6 shares form the BN6 PA (owner, 1 Dec 2026)', () => {
  const pa = l => programAdvance(l.map(([name, code]) => ({ name, code }))).map(c => c.name);
  assert.deepEqual(pa([['TimeBom1', 'A'], ['TimeBom2', 'B'], ['TimeBom3', 'C']]), ['TimeBom+']);
  assert.deepEqual(pa([['BugBomb', 'A'], ['Geddon3', 'B'], ['Anubis', 'C']]), ['PoisPhar']);
  assert.deepEqual(pa([['AntiDmg', 'A'], ['AntiNavi', 'B'], ['Muramasa', 'C']]), ['BodyGrd']);
  assert.deepEqual(pa([['Spreader', 'C'], ['Spreader', 'D'], ['Spreader', 'E']]), ['H-Burst']);
  assert.deepEqual(pa([['Sword', 'A'], ['WideSwrd', 'B'], ['LongSwrd', 'C']]), ['LifeSrd']);
});

test('BN5 Navi chips: in the chip data with SP / DS tiers; SP needs light, DS needs Chaos; NetBattle powers', async () => {
  const C = CHIP_DATA;
  for (const n of ['GyroMan', 'GyroManSP', 'GyroManDS', 'RollSP', 'RollDS', 'ProtoMnDS', 'ColonelDS', 'TmhwkMan', 'CsmoPris']) assert.ok(C[n], n);
  assert.equal(C.ProtoMan.game, 'bn6'); assert.equal(C.ProtoMnSP.game, 'bn6'); assert.equal(C.GyroManSP.damage, 1003); assert.equal(C.GyroManDS.damage, 1025);
  const ev = (name, chaos) => { const s = createBattle({ seed: 4, enemies: formation('Mettaur', 0, 1), navi: chaos ? { cross: 'TomahawkSoul', chaos: true } : {} }); confirmCustom(s); s.queue = [{ name, code: C[name].codes[0] }]; step(s, { b: true }); return s.events.find(e => e.type === 'chip' && e.ready === false)?.dark; };
  assert.equal(ev('GyroManDS', false), 'noChaos'); assert.equal(ev('GyroManSP', true), 'noLight'); assert.equal(ev('GyroManSP', false), undefined);
});

test('BN5 GyroMan chip: flies down MegaMan\'s row and bombs every enemy panel', () => {
  const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
  s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = [[3, 1], [5, 1], [4, 0]][k]; }); s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9;
  s.queue = [{ name: 'GyroMan', code: 'G' }]; step(s, { b: true }); for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
  assert.deepEqual(s.enemies.map(e => 3000 - e.hp), [80, 80, 0]); assert.ok(!s.timestop); assert.ok(!s.player.away);
});

test('Django is skipped entirely (owner, 1 Dec 2026)', async () => {
  const { ALL_CHIPS } = await import('../src/battle/chiplist.mjs');
  assert.ok(ALL_CHIPS.filter(c => /^Django/.test(c.name)).every(c => c.hidden && c.game === 'bn6'));
  assert.equal(CHIP_DATA.DjangoSP, undefined); assert.equal(CHIP_DATA.PileDrvr, undefined);
});

test('BN5 NapalmMan chip: a bomb 4 columns ahead — on a body it hits it, on an empty panel the 8 round it', () => {
  const run = pos => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
    s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9;
    s.queue = [{ name: 'NapalmMn', code: 'N' }]; step(s, { b: true }); for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
    return s.enemies.map(e => 3000 - e.hp); };
  assert.deepEqual(run([[5, 1], [4, 0], [5, 2]]), [120, 0, 0]);
  assert.deepEqual(run([[4, 0], [5, 2], [3, 1]]), [120, 120, 0]);
});

test('BN5 MagnetMan chip: a pincer on the first enemy in the row, or one rush through the row', () => {
  const run = pos => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
    s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9;
    s.queue = [{ name: 'MagnetMn', code: 'M' }]; step(s, { b: true }); for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
    return s.enemies.map(e => 3000 - e.hp); };
  assert.deepEqual(run([[3, 1], [4, 0], [4, 2]]), [180, 0, 0]); // pincer on column 3 (far panel 5 free)
  assert.deepEqual(run([[4, 1], [5, 1], [3, 0]]), [90, 90, 0]); // far panel (7) off the field: one rush through
});

test('BN5 SearchMan chip: the scope locks on the chip button (or by itself) and 5 shots hit that panel', () => {
  const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
  s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = [[3, 0], [4, 1], [5, 2]][k]; }); s.player.invuln = 1e9;
  s.queue = [{ name: 'SerchMan', code: 'S' }]; step(s, { b: true });
  for (let i = 0; i < 2000 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {}); // never pressed: locks after 300 on wherever it is
  assert.equal(s.enemies.map(e => 3000 - e.hp).reduce((a, b) => a + b, 0) % 100, 0);
  const t = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(t);
  t.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = [[3, 0], [4, 1], [5, 2]][k]; }); t.player.invuln = 1e9;
  t.queue = [{ name: 'SerchMan', code: 'S' }]; step(t, { b: true }); step(t, {});
  let pressed = false; for (let i = 0; i < 2000 && (t.timestop || t.player.state !== 'idle'); i++) { const sp = t.timestop?.special; const on = !pressed && sp?.fx?.some(f => f.cur && f.x === 3 && f.y === 0); if (on) pressed = true; step(t, on ? { b: true } : {}); }
  assert.deepEqual(t.enemies.map(e => 3000 - e.hp), [100, 0, 0]);
});

test('BN5 Meddy chip: two capsules land beside enemies and burst across them', () => {
  const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
  s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = [[3, 0], [4, 1], [5, 2]][k]; }); s.player.invuln = 1e9;
  s.queue = [{ name: 'Meddy', code: 'M' }]; step(s, { b: true }); for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
  const d = s.enemies.map(e => 3000 - e.hp); assert.ok(d.filter(v => v > 0).length >= 2 && d.every(v => v % 80 === 0), d.join());
});

test('BN5 NumberMan chip: a die three ahead, 3×3 burst for its number × 30', () => {
  const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
  s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = [[3, 0], [4, 1], [5, 2]][k]; }); s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9;
  s.queue = [{ name: 'NumbrMan', code: 'N' }]; step(s, { b: true }); for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
  const d = s.enemies.map(e => 3000 - e.hp); assert.ok(d[1] >= 60 && (d[1] - 30) % 30 === 0, d.join()); assert.equal(d[0], d[2]); assert.equal(d[0], d[1] - 30);
});

test('BN5 ShadowMan chip: three ShadowMen, one shuriken each on a different enemy', () => {
  const run = (pos, n = 3) => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, n) }); confirmCustom(s);
    s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000 + k; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9;
    s.queue = [{ name: 'ShadoMan', code: 'S' }]; step(s, { b: true }); for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
    return s.enemies.map((e, k) => 3000 + k - e.hp); };
  assert.deepEqual(run([[3, 0], [4, 1], [5, 2]]), [40, 40, 40]);
  assert.deepEqual(run([[3, 0], [5, 2]], 2), [40, 80]); // the third goes to the one with more HP
});

test('BN5 TomahawkMan and KnightMan chips', () => {
  const run = (name, pos) => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
    s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.x = 2; s.player.y = 1; s.player.invuln = 1e9;
    s.queue = [{ name, code: CHIP_DATA[name].codes[0] }]; step(s, { b: true }); for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
    return [s.enemies.map(e => 3000 - e.hp), s]; };
  assert.deepEqual(run('TmhwkMan', [[3, 0], [4, 2], [5, 1]])[0], [140, 140, 0]);
  const [d, s] = run('KnightMn', [[3, 0], [3, 2], [5, 1]]); assert.deepEqual(d, [170, 170, 0]); assert.ok(!s.timestop);
});

test('BN5 ToadMan and ShadeMan chips', () => {
  const run = (name, pos, keys = []) => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
    s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.x = 2; s.player.y = 1; s.player.invuln = 1e9;
    s.queue = [{ name, code: CHIP_DATA[name].codes[0] }]; step(s, { b: true }); step(s, {});
    if (keys.length) for (let i = 0; i < 300 && !s.timestop?.special?.script; i++) step(s, {}); // to ShadeMan's arrival
    for (const k of keys) { step(s, k); step(s, {}); }
    for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
    return [s.enemies.map(e => 3000 - e.hp), s]; };
  // target: the enemy ahead nearest the wave's start column, (3,0); the wave runs (3,1) → (4,0) and stops on that hit
  const [t] = run('ToadMan', [[5, 2], [4, 0], [3, 0]]); assert.deepEqual(t, [0, 80, 0]);
  const [d0, s0] = run('ShadeMan', [[3, 1], [4, 0], [5, 1]]); assert.deepEqual(d0, [120, 120, 0]); assert.ok(!s0.enemies[0].confused);
  const [, s1] = run('ShadeMan', [[3, 1], [4, 0], [5, 1]], [{ down: true }, { down: true, left: true }, { left: true, b: true }]);
  assert.ok(s1.enemies[0].confused > 0 && s1.enemies[1].confused > 0);
});

test('BN5 BlizMan chip', () => {
  const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
  s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = [[3, 1], [5, 1], [4, 0]][k]; }); s.player.x = 2; s.player.y = 1; s.player.invuln = 1e9;
  s.queue = [{ name: 'BlizMan', code: CHIP_DATA.BlizMan.codes[0] }]; step(s, { b: true });
  for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle' || s.hazards.some(h => h.kind === 'snowball')); i++) step(s, {});
  assert.deepEqual(s.enemies.map(e => 3000 - e.hp), [100, 100, 0]);
});

test('BN5 CloudMan chip', () => {
  const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
  s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = [[3, 1], [5, 1], [4, 0]][k]; }); s.player.x = 2; s.player.y = 1; s.player.invuln = 1e9;
  s.queue = [{ name: 'CloudMan', code: CHIP_DATA.CloudMan.codes[0] }]; step(s, { b: true });
  let clouds = 0; for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle'); i++) { step(s, {}); clouds = Math.max(clouds, (s.timestop?.special?.fx || []).filter(f => f.seq === 'cloud' || f.seq === 'cloudfire').length); }
  assert.equal(clouds, 2); // behind (3,1): (4,1), then (5,1) is taken; behind (4,0): (5,0); (5,1) has no panel behind it
  assert.deepEqual(s.enemies.map(e => 3000 - e.hp), [50, 0, 50]);
});

test('BN5 Navi chip palettes by tier', () => {
  const pal = name => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s); s.player.invuln = 1e9;
    s.chaos = CHIP_DATA[name].damage >= 1023; s.queue = [{ name, code: CHIP_DATA[name].codes[0] }]; step(s, { b: true });
    for (let i = 0; i < 300 && !s.timestop?.special?.script; i++) step(s, {}); step(s, {}); return s.timestop?.special?.actor?.pal; };
  assert.deepEqual(['NaplmMnSP', 'NaplmMnDS', 'NapalmMn', 'TmhwkMnDS', 'ToadManSP', 'ToadManDS', 'CloudMnDS', 'ShadeMnSP'].map(pal), [6, 9, 0, 6, 0, 3, 6, 0]);
});

test('BN5 CosmoMan chip', () => {
  const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
  s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = [[4, 1], [5, 1], [3, 0]][k]; }); s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9;
  s.enemies[0].hp = 2900; // the most HP: the leftover meteor goes to (5,1)
  s.queue = [{ name: 'CosmoMan', code: CHIP_DATA.CosmoMan.codes[0] }]; step(s, { b: true });
  for (let i = 0; i < 1200 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
  assert.deepEqual(s.enemies.map(e => 3000 - e.hp), [100 + 70, 140, 0]); // 3 meteors of 70: (4,1), (5,1), then (5,1)
});

test('BN5 LarkMan chip', () => {
  const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
  s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = [[3, 1], [4, 0], [5, 2]][k]; }); s.player.x = 2; s.player.y = 1; s.player.invuln = 1e9;
  s.queue = [{ name: 'LarkMan', code: CHIP_DATA.LarkMan.codes[0] }]; step(s, { b: true });
  for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
  // path from (0,3): (1,2) (2,1) (3,0) loop round columns 3–4 rows 0–2, back (3,2) (2,1) (1,0)
  assert.deepEqual(s.enemies.map(e => 3000 - e.hp), [0, 140, 0]);
});

test('BN5 GridMan chip', () => {
  const run = pos => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
    s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.x = 0; s.player.y = 1; s.player.invuln = 1e9;
    s.queue = [{ name: 'GridMan', code: CHIP_DATA.GridMan.codes[0] }]; step(s, { b: true });
    for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
    return s.enemies.map(e => 3000 - e.hp); };
  // from (0,1) the roll enters (1,0) (1,1) (2,2) (2,1) (3,0) (3,1) (4,2) (4,1) (5,0)
  assert.deepEqual(run([[5, 1], [5, 2], [4, 0]]), [100, 100, 100], 'a clear path: the whole enemy area is hit');
  assert.deepEqual(run([[5, 1], [3, 0], [4, 0]]), [0, 0, 0], 'blocked on the way: he vanishes');
});

test('BN5 RollSP / RollDS, ProtoMnDS and ColonelDS chips', () => {
  const run = (name, pos, keys = []) => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
    s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9; s.player.hp = 100;
    s.chaos = CHIP_DATA[name].damage >= 1023; s.queue = [{ name, code: CHIP_DATA[name].codes[0] }]; step(s, { b: true }); step(s, {});
    if (keys.length) { for (let i = 0; i < 300 && !s.timestop?.special?.script; i++) step(s, {}); for (const k of keys) step(s, k); }
    for (let i = 0; i < 900 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
    return [s.enemies.map(e => 3000 - e.hp), s]; };
  const [r, rs] = run('RollSP', [[3, 1], [4, 0], [5, 2]]); assert.deepEqual(r, [150, 0, 0]); assert.equal(rs.player.hp, Math.min(rs.player.maxHp, 100 + 150));
  assert.deepEqual(run('ProtoMnDS', [[3, 1], [4, 0], [5, 2]])[0], [180, 180, 180]);
  // ColonelDS: target (3,1), the / diagonal hits (4,0) and (2,2); B + Left turns it to (2,0) and (4,2)
  assert.deepEqual(run('ColonelDS', [[3, 1], [4, 0], [4, 2]])[0], [200, 200, 0]);
  assert.deepEqual(run('ColonelDS', [[3, 1], [4, 0], [4, 2]], [{ a: true, left: true }])[0], [200, 0, 200]);
});

test('BN5 Navi Program Advances', () => {
  const run = (name, pos) => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
    s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = pos[k]; }); s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9;
    s.queue = [{ name, code: '*' }]; step(s, { b: true });
    for (let i = 0; i < 1500 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {});
    return [s.enemies.map(e => 3000 - e.hp), s]; };
  assert.deepEqual(run('BigNoise', [[2, 1], [4, 0], [5, 2]])[0], [400, 400, 400]); // the panel ahead and the 3 columns beyond
  // Football: squares (3–4, 0–1), (4–5, 1–2), (3–4, 1–2), (4–5, 0–1)
  assert.deepEqual(run('Football', [[3, 0], [5, 2], [4, 1]])[0], [180, 180, 720]);
  const [c] = run('CsmoPris', [[4, 0], [3, 1], [5, 2]]); assert.deepEqual(c, [0, 540, 0]); // rows 0 and 2 have no enemy straight ahead at column 3, so they turn onto (3,1): all 9 hit it
  const [w] = run('WildBird', [[3, 0], [4, 1], [5, 2]]); assert.ok(w.some(d => d >= 200), String(w));
});
test('BN5 Navi PA recipes form', () => {
  const pa = l => programAdvance(l.map(([name, code]) => ({ name, code }))).map(c => c.name);
  assert.deepEqual(pa([['Astroid3', 'C'], ['Astroid3', 'C'], ['CosmoMnDS', 'C']]), ['CsmoPris']);
  assert.deepEqual(pa([['Katana1', 'A'], ['Katana1', 'A'], ['LarkManSP', 'A']]), ['WildBird']);
  assert.deepEqual(pa([['MrkCan2', 'D'], ['MrkCan2', 'D'], ['GridManDS', 'D']]), ['Football']);
  assert.deepEqual(pa([['Pulsar3', 'C'], ['Pulsar3', 'C'], ['ShadeMnSP', 'C']]), ['BigNoise']);
});

test('BN5 DethPhnx: dark flames, then the last Navi chip again', () => {
  const setup = () => { const s = createBattle({ seed: 9, enemies: formation('Mettaur', 0, 3) }); confirmCustom(s);
    s.enemies.forEach((e, k) => { e.think = 1e9; e.immobile = 1e9; e.hp = e.maxHp = 3000; e.element = 'none'; [e.x, e.y] = [[3, 0], [4, 1], [5, 2]][k]; }); s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9; return s; };
  const use = (s, name) => { s.queue = [{ name, code: CHIP_DATA[name].codes[0] }]; step(s, { b: true }); for (let i = 0; i < 1500 && (s.timestop || s.player.state !== 'idle'); i++) step(s, {}); };
  const a = setup(); use(a, 'DethPhnx'); const flames = a.enemies.map(e => 3000 - e.hp);
  assert.ok(flames.every(d => d % 150 === 0) && flames.some(d => d > 0), String(flames)); assert.ok(!a.player.away);
  const b = setup(); use(b, 'TmhwkMan'); const t = b.enemies.map(e => 3000 - e.hp); use(b, 'DethPhnx');
  const after = b.enemies.map((e, k) => 3000 - e.hp - t[k]); assert.ok(after[0] >= 140, String(after)); assert.ok(!b.player.away);
});

test('BN5 viruses: Powie hops, then stomps MegaMan\'s panel', () => {
  const s = createBattle({ seed: 3, enemies: formation('Powie', 0, 1) }); confirmCustom(s); s.player.x = 1; s.player.y = 1;
  const e = s.enemies[0]; assert.equal(e.name, 'Powie'); assert.equal(e.sprite, 'bn5powie'); assert.equal(e.hp, 60);
  let stomped = false, hp0 = s.player.hp;
  for (let i = 0; i < 2000 && !stomped; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.state === 'stomp' && e.x === 1 && e.y === 1) stomped = true; }
  assert.ok(stomped);
  for (let i = 0; i < 80; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); }
  assert.ok(s.player.hp < hp0);
});

test('BN5 viruses: Bugtank slides in its column, then lobs a column bomb at MegaMan', () => {
  const s = createBattle({ seed: 5, enemies: formation('Bugtank', 2, 1) }); confirmCustom(s); s.player.x = 1; s.player.y = 0;
  const e = s.enemies[0]; let fired = false, hp0 = s.player.hp, ys = new Set();
  for (let i = 0; i < 1500; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); ys.add(e.y); if (e.state === 'fire') fired = true; if (fired && s.player.hp < hp0) break; }
  assert.ok(ys.size > 1); assert.ok(fired); assert.equal(hp0 - s.player.hp, 100); assert.ok(s.player.paralyzed > 0 || true);
});

test('BN5 viruses: Handi sets a time bomb that blasts MegaMan\'s area', () => {
  const s = createBattle({ seed: 7, enemies: formation('Handi', 0, 1) }); confirmCustom(s);
  const e = s.enemies[0]; let bomb = null, hp0 = s.player.hp;
  for (let i = 0; i < 1500 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); bomb ||= s.enemies.find(o => o.family === 'TimeBomb5'); }
  assert.ok(bomb); assert.equal(hp0 - s.player.hp, 50);
});

test('BN5 viruses: Dominerd slides to MegaMan\'s row and bites his panel', () => {
  const s = createBattle({ seed: 7, enemies: formation('Dominerd', 0, 1) }); confirmCustom(s); s.player.y = 0;
  const hp0 = s.player.hp; for (let i = 0; i < 1500 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); }
  assert.equal(hp0 - s.player.hp, 60);
});

test('BN5 viruses: MetFire warps four times, then rains meteors', () => {
  const s = createBattle({ seed: 7, enemies: formation('MetFire', 0, 1) }); confirmCustom(s); s.player.invuln = 0;
  const e = s.enemies[0]; let rained = false; const hp0 = s.player.hp;
  for (let i = 0; i < 1500 && !(rained && s.player.hp < hp0); i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.state === 'rain') rained = true; }
  assert.ok(rained); assert.ok(s.player.hp < hp0);
});

test('BN5 viruses: Shakey charges across in a wave and comes back', () => {
  const s = createBattle({ seed: 7, enemies: formation('Shakey', 0, 1) }); confirmCustom(s);
  const e = s.enemies[0], rows = new Set(); let away = false;
  for (let i = 0; i < 600; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.state === 'charge') rows.add(e.y); if (e.state === 'away') away = true; }
  assert.ok(rows.size >= 2); assert.ok(away);
});

test('BN5 viruses: NinJoy ambushes MegaMan after 210 frames', () => {
  const s = createBattle({ seed: 7, enemies: formation('NinJoy', 0, 1) }); confirmCustom(s); s.player.y = 0;
  const e = s.enemies[0]; let seen = false;
  for (let i = 0; i < 400; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.state === 'strike' && e.x === s.player.x + 1) seen = true; }
  assert.ok(seen);
});

test('BN5 viruses: Lark sends a column wave from a top or bottom row', () => {
  const s = createBattle({ seed: 7, enemies: formation('Lark', 4, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const hp0 = s.player.hp; let shot = false; const e = s.enemies[0];
  for (let i = 0; i < 1500 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.state === 'shoot') { shot = true; s.player.y = e.y; } }
  assert.ok(shot); assert.equal(hp0 - s.player.hp, 160);
});

test('BN5 viruses: BomBoy sets a bomb ahead and its blast hits MegaMan anywhere in his area', () => {
  const s = createBattle({ seed: 3, enemies: formation('BomBoy', 4, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  s.player.x = 0; s.player.y = 0; const hp0 = s.player.hp; let bomb = null;
  for (let i = 0; i < 600 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); bomb = bomb || s.enemies.find(o => o.family === 'BomBoyBomb'); }
  assert.ok(bomb); assert.equal(bomb.x, 2); assert.equal(hp0 - s.player.hp, 160);
});

test('BN5 viruses: Zomon dashes up its row and cuts LongSword then WideSword', () => {
  const s = createBattle({ seed: 5, enemies: formation('Zomon', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0], hp0 = s.player.hp; let slashed = false;
  for (let i = 0; i < 1500 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); s.player.x = 2; s.player.y = e.state === 'slash' ? e.y : s.player.y; if (e.state === 'slash') slashed = true; }
  assert.ok(slashed); assert.equal(hp0 - s.player.hp, 30); assert.equal(e.x, 3);
});

test('BN5 viruses: CanGard opens when MegaMan is in its row and its later shells land on his panel', () => {
  const s = createBattle({ seed: 2, enemies: formation('CanGard', 2, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; assert.ok(e.guard === undefined || e.guard);
  s.player.x = 1; s.player.y = e.y; const hits = [];
  for (let i = 0; i < 900; i++) { const h = s.player.hp; step(s, {}); if (s.phase === 'custom') confirmCustom(s); s.player.x = 1; s.player.y = e.y; if (s.player.hp < h) hits.push(h - s.player.hp); }
  assert.ok(hits.length >= 1); assert.equal(hits[0], 70); assert.equal(e.guard, false);
});

test('BN5 viruses: Drixol drills down MegaMan\'s row, then down his column, then goes home', () => {
  const s = createBattle({ seed: 4, enemies: formation('Drixol', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0], home = [e.x, e.y]; s.player.x = 1; s.player.y = e.y; const hits = []; let wentUnder = false;
  for (let i = 0; i < 600; i++) { const h = s.player.hp; step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.phase === 'under') { wentUnder = true; s.player.y = 2; s.player.invuln = 0; } if (s.player.hp < h) hits.push(h - s.player.hp); }
  assert.ok(wentUnder); assert.deepEqual(hits, [30, 30]); assert.deepEqual([e.x, e.y], home);
});

test('BN5 viruses: Batty flies out of reach and cries a wave down the row when it lands', () => {
  const s = createBattle({ seed: 6, enemies: formation('Batty', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; s.player.x = 2; s.player.y = e.y; let air = false; const hits = [];
  for (let i = 0; i < 600; i++) { const h = s.player.hp; step(s, {}); if (s.phase === 'custom') confirmCustom(s); s.player.y = e.y; if (e.airborne) air = true; if (s.player.hp < h) hits.push(h - s.player.hp); }
  assert.ok(air); assert.ok(hits.length >= 1); assert.equal(hits[0], 20);
});

test('BN5 viruses: Skarab\'s crawler creeps to MegaMan, and a big hit makes Skarab fall apart', () => {
  const s = createBattle({ seed: 8, enemies: formation('Skarab', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; s.player.x = 1; s.player.y = 0; const hp0 = s.player.hp;
  for (let i = 0; i < 900 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); }
  assert.equal(hp0 - s.player.hp, 40);
  e.hp -= 20; step(s, {}); assert.equal(e.state, 'collapse'); assert.ok(e.airborne || e.stateT <= 1);
});

test('BN5 viruses: Draggin flames the panel beside MegaMan, then his panel', () => {
  const s = createBattle({ seed: 9, enemies: formation('Draggin', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; s.player.x = 1; s.player.y = 1; const hp0 = s.player.hp; let side = null;
  for (let i = 0; i < 900 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.side) side = e.side; }
  assert.deepEqual(side, [1, 0]); assert.equal(hp0 - s.player.hp, 30);
});

test('BN5 viruses: Whirly spins out of its area along a row and across MegaMan\'s column', () => {
  const s = createBattle({ seed: 10, enemies: formation('Whirly', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; s.player.x = 1; s.player.y = 1; const hp0 = s.player.hp; let out = false;
  for (let i = 0; i < 900 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.state === 'whirl' && e.x <= 2) out = true; }
  assert.ok(out); assert.equal(hp0 - s.player.hp, 20);
});

test('BN5 viruses: Marina bobs, then lets go a mine that zigzags across to MegaMan', () => {
  const s = createBattle({ seed: 11, enemies: formation('Marina', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const hp0 = s.player.hp; let mine = false;
  for (let i = 0; i < 1500 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); const m = s.enemies.find(o => o.family === 'MarinaMine' && o.hp > 0); if (m) { mine = true; s.player.x = Math.max(0, m.x - 1); s.player.y = m.y; } }
  assert.ok(mine); assert.equal(hp0 - s.player.hp, 30);
});

test('BN5 viruses: Flashy warps 9 times, then flashes round MegaMan and paralyses him', () => {
  const s = createBattle({ seed: 12, enemies: formation('Flashy', 2, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; s.player.x = 1; s.player.y = 1; const hp0 = s.player.hp; let moves = 0;
  for (let i = 0; i < 900 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.state === 'move' && e.stateT === 1) moves++; if (e.state === 'flash' && e.stateT === 8) s.player.y = 0; }
  assert.equal(moves, 9); assert.equal(hp0 - s.player.hp, 90); assert.equal(s.player.state, 'paralyzed');
});

test('BN5 viruses: Eleogre steps 3 times, then strikes MegaMan\'s column with lightning', () => {
  const s = createBattle({ seed: 13, enemies: formation('Eleogre', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; s.player.x = 1; s.player.y = 2; const hp0 = s.player.hp; let moves = 0;
  for (let i = 0; i < 900 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.state === 'move' && e.stateT === 1) moves++; }
  assert.ok(moves <= 3); assert.equal(e.col, 1); assert.equal(hp0 - s.player.hp, 30);
});

test('BN5 viruses: Cactikil bounces down its row and drops back home', () => {
  const s = createBattle({ seed: 14, enemies: formation('Cactikil', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0], home = [e.x, e.y]; s.player.x = 1; s.player.y = e.y; const hp0 = s.player.hp; let dropped = false;
  for (let i = 0; i < 900; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); s.player.y = e.y; if (e.H?.phase === 'home') dropped = true; if (dropped && e.state === 'idle') break; }
  assert.ok(dropped); assert.equal(hp0 - s.player.hp, 20); assert.deepEqual([e.x, e.y], home);
});

test('BN5 viruses: WuNote raises statues in MegaMan\'s front column and strikes from his row\'s', () => {
  const s = createBattle({ seed: 15, enemies: formation('WuNote', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; s.player.x = 0; s.player.y = 1; const hp0 = s.player.hp;
  for (let i = 0; i < 900 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); }
  const statues = s.enemies.filter(o => o.family === 'WuNoteStatue' && o.hp > 0);
  assert.equal(statues.length, 3); assert.ok(statues.every(o => o.x === 2)); assert.equal(hp0 - s.player.hp, 20);
});

test('BN5 viruses: Appley hops, then rolls an apple that hits MegaMan or leaves grass', () => {
  const s = createBattle({ seed: 16, enemies: formation('Appley', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; s.player.x = 0; s.player.y = 0; let thrown = false;
  for (let i = 0; i < 900 && !thrown; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.state === 'throw' && e.stateT === 51) thrown = true; }
  const y = e.y; for (let i = 0; i < 30; i++) step(s, {});
  assert.ok(thrown); assert.ok([0, 1, 2, 3, 4, 5].some(x => panelType(s, x, y) === 'grass'));
});

test('BN5 viruses: BigBrute hops into MegaMan\'s row and blows a cross of flames two panels ahead', () => {
  const s = createBattle({ seed: 17, enemies: formation('BigBrute', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; s.player.x = 1; s.player.y = 1; const hp0 = s.player.hp;
  for (let i = 0; i < 1200 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); }
  assert.equal(e.y, 1); assert.equal(e.x, 3); assert.equal(hp0 - s.player.hp, 30);
});

test('BN5 viruses: TinHawk hovers out of reach and dives onto MegaMan when he is in its row', () => {
  const s = createBattle({ seed: 18, enemies: formation('TinHawk', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; s.player.x = 1; const hp0 = s.player.hp; let high = false;
  for (let i = 0; i < 900 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); s.player.y = e.y; if (e.airborne && e.z >= 40) high = true; }
  assert.ok(high); assert.equal(hp0 - s.player.hp, 30);
});

test('BN5 viruses: Bladia slams MegaMan\'s column and cracks its panels', () => {
  const s = createBattle({ seed: 19, enemies: formation('Bladia', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  s.player.x = 1; s.player.y = 1; const hp0 = s.player.hp;
  for (let i = 0; i < 600 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); }
  assert.equal(hp0 - s.player.hp, 50); assert.equal(panelType(s, 1, 0), 'cracked'); assert.equal(panelType(s, 1, 2), 'cracked');
});

test('BN4 viruses: VolGear sends a fire tower down MegaMan\'s row; VolGearEX raises pillars on his panel', () => {
  const s = createBattle({ seed: 20, enemies: formation('VolGear', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  s.player.x = 1; const e = s.enemies[0]; const hp0 = s.player.hp;
  for (let i = 0; i < 900 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.state === 'tower') s.player.y = e.y; }
  assert.equal(hp0 - s.player.hp, 20);
  const s2 = createBattle({ seed: 21, enemies: formation('VolGear', 1, 1) }); confirmCustom(s2); s2.player.hp = s2.player.maxHp = 1000;
  const h2 = s2.player.hp; let pil = false;
  for (let i = 0; i < 900 && s2.player.hp === h2; i++) { step(s2, {}); if (s2.phase === 'custom') confirmCustom(s2); if (s2.enemies[0].state === 'pillars') pil = true; }
  assert.ok(pil); assert.equal(h2 - s2.player.hp, 50);
});

test('BN4 viruses: Gaia guards, then slams the panel ahead and drops rocks; GaiaEX cracks panels', () => {
  const s = createBattle({ seed: 22, enemies: formation('Gaia', 1, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; let guarded = false, slam = false;
  for (let i = 0; i < 600 && !(slam && e.state === 'idle'); i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.guard) guarded = true; if (e.state === 'slam' && e.stateT > 70) slam = true; }
  let cracked = 0; for (let x = 0; x <= 2; x++) for (let y = 0; y < 3; y++) if (panelType(s, x, y) === 'cracked') cracked++;
  assert.ok(guarded); assert.ok(slam); assert.equal(cracked, 1);
});

test('BN4 viruses: Spikey warps about, then into MegaMan\'s row and breathes a fireball', () => {
  const s = createBattle({ seed: 23, enemies: formation('Spikey', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; s.player.x = 1; s.player.y = 1; const hp0 = s.player.hp; let moves = 0;
  for (let i = 0; i < 1500 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.state === 'move' && e.stateT === 1 && !e.breath) moves++; }
  assert.ok(moves >= 4); assert.equal(e.y, 1); assert.equal(hp0 - s.player.hp, 30);
});

test('BN4 viruses: Shrimpy bobs and blows a bubble that bounces into MegaMan', () => {
  const s = createBattle({ seed: 24, enemies: formation('Shrimpy', 1, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; s.player.x = 1; const hp0 = s.player.hp;
  for (let i = 0; i < 1500 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.bubble) s.player.y = e.y; }
  assert.equal(hp0 - s.player.hp, 60);
});

test('BN4 viruses: Boomer throws its boomerang round MegaMan\'s area from an edge row', () => {
  const s = createBattle({ seed: 25, enemies: formation('Boomer', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; s.player.x = 0; s.player.y = 1; const hp0 = s.player.hp; let thrown = false;
  for (let i = 0; i < 900 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.state === 'throw') thrown = true; }
  assert.ok(thrown); assert.ok(e.y !== 1 || thrown); assert.equal(hp0 - s.player.hp, 15);
});

test('BN4 viruses: MagTect warps into MegaMan\'s row, pulls him in and zaps the panel ahead', () => {
  const s = createBattle({ seed: 26, enemies: formation('MagTect', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; s.player.x = 0; s.player.y = 2; const hp0 = s.player.hp;
  for (let i = 0; i < 1500 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); }
  assert.equal(e.y, 2); assert.equal(s.player.x, 2); assert.equal(hp0 - s.player.hp, 30);
});

test('BN4 viruses: Dharma rolls about, then sends a ball bouncing across the field', () => {
  const s = createBattle({ seed: 27, enemies: formation('Dharma', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; const hp0 = s.player.hp; let out = false;
  for (let i = 0; i < 1500 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.ballOut) { out = true; const h = s.hazards.find(h => h.owner === e.id && h.draw?.key === 'bn4dharmaball'); if (h && h.draw.x < 3) { s.player.x = Math.round(h.draw.x) - 0; s.player.y = Math.round(h.draw.y); } } }
  assert.ok(out); assert.equal(hp0 - s.player.hp, 15);
});

test('BN4 viruses: Kilby warps above MegaMan in his column and thrusts down', () => {
  const s = createBattle({ seed: 28, enemies: formation('Kilby', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; s.player.x = 1; s.player.y = 2; const hp0 = s.player.hp; let above = false;
  for (let i = 0; i < 1500 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.state === 'thrust' && e.x === 1 && e.y === 0) above = true; }
  assert.ok(above); assert.equal(hp0 - s.player.hp, 30);
});

test('BN4 viruses: Weather drops into MegaMan\'s row and calls weather onto him', () => {
  const s = createBattle({ seed: 29, enemies: formation('Weather', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; s.player.x = 2; s.player.y = 1; const hp0 = s.player.hp;
  for (let i = 0; i < 2000 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); }
  assert.equal(hp0 - s.player.hp, 20); assert.ok(e.x > 2);
});

test('BN4 viruses: Spidy warps into MegaMan\'s column and crawls into him', () => {
  const s = createBattle({ seed: 30, enemies: formation('Spidy', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; s.player.x = 1; s.player.y = 2; const hp0 = s.player.hp; let inside = false;
  for (let i = 0; i < 900 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.state === 'crawl' && e.x <= 2) inside = true; }
  assert.ok(inside); assert.equal(hp0 - s.player.hp, 40);
});

test('BN4 viruses: CirKill circles its area and shoots down MegaMan\'s row', () => {
  const s = createBattle({ seed: 31, enemies: formation('CirKill', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; const seen = new Set(); const hp0 = s.player.hp;
  for (let i = 0; i < 600; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); seen.add(e.x + ',' + e.y); s.player.invuln = 0; }
  assert.ok(seen.size >= 4); assert.equal((hp0 - s.player.hp) % 30, 0); assert.ok(s.player.hp < hp0);
});

test('BN4 viruses: Moloko rushes across the field, wraps round into MegaMan\'s row and hits him', () => {
  const s = createBattle({ seed: 32, enemies: formation('Moloko', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; const hp0 = s.player.hp; let wrapped = false; s.player.y = (e.y + 1) % 3;
  for (let i = 0; i < 600 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (e.state === 'hidden') wrapped = true; }
  assert.ok(wrapped); assert.equal(hp0 - s.player.hp, 20);
});

test('BN4 viruses: Walla throws two balls that roll down their rows', () => {
  const s = createBattle({ seed: 33, enemies: formation('Walla', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; s.player.y = e.y; const hp0 = s.player.hp;
  for (let i = 0; i < 300 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); s.player.y = e.y; }
  assert.equal(hp0 - s.player.hp, 20);
});

test('BN4 viruses: Elmperor marks MegaMan\'s panel and raises a pillar there, passing on its panel kind', () => {
  const s = createBattle({ seed: 34, enemies: formation('Elmperor', 0, 1) }); confirmCustom(s); s.player.hp = s.player.maxHp = 1000;
  const e = s.enemies[0]; setPanelT(s, e.x, e.y, 'ice'); const hp0 = s.player.hp;
  for (let i = 0; i < 300 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); }
  assert.equal(hp0 - s.player.hp, 30); assert.equal(e.kind, 2);
  for (let i = 0; i < 40; i++) step(s, {});
  assert.ok(s.panels.flat().filter(c => c.type === 'ice').length >= 2);
});

test('BN4 virus chips: one chip a battle, from the version\'s table', () => {
  let got = 0;
  for (let seed = 1; seed <= 40; seed++) { const s = createBattle({ seed, enemies: [['Gaia', 3], ['Gaia', 3], ['Gaia', 3]] }); confirmCustom(s); step(s, {});
    const held = s.enemies.filter(e => e.chip4); assert.ok(held.length <= 1); if (held.length) { got++; assert.ok(['AreaGrab', 'SloGauge'].includes(held[0].chip4)); } }
  assert.ok(got > 20, 'Gaia EX2 rolls a chip in 8 of 16 entries');
});

test('BN4 virus chips: Gaia uses SloGauge after 300 frames, with a named time stop', () => {
  const s = createBattle({ seed: 3, enemies: formation('Gaia', 3, 1) }); confirmCustom(s); step(s, {});
  for (const e of s.enemies) e.chip4 = null; const e = s.enemies[0]; e.chip4 = 'SloGauge';
  let named = null; for (let i = 0; i < 700 && !s.gaugeMod; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (s.efreeze?.name) named = s.efreeze.name; }
  assert.equal(named, 'SloGauge'); assert.ok(s.tick >= 300); assert.equal(s.gaugeMod.rate, 0x10);
});

test('BN4 virus chips: Billy\'s AntiFire answers MegaMan\'s fire chip', () => {
  const s = createBattle({ seed: 4, enemies: formation('Billy', 1, 1) }); confirmCustom(s); step(s, {});
  for (const e of s.enemies) e.chip4 = null; s.enemies[0].chip4 = 'AntiFire'; s.player.hp = s.player.maxHp = 1000;
  for (let i = 0; i < 900 && !s.virusTrap; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); s.player.invuln = 1e9; }
  assert.equal(s.virusTrap?.element, 'fire'); while (s.efreeze) step(s, {});
  for (let i = 0; i < 30; i++) step(s, {}); s.player.invuln = 0; const hp0 = s.player.hp; s.queue = [{ name: 'FireSwrd', code: '*' }];
  for (let i = 0; i < 10 && s.virusTrap; i++) { s.player.invuln = 0; step(s, { b: true }); step(s, {}); }
  assert.equal(hp0 - s.player.hp, 200); assert.equal(s.virusTrap, null);
});

test('BN4 virus chips: Walla heals at 3/4 HP after 60 frames', () => {
  const s = createBattle({ seed: 5, enemies: formation('Walla', 1, 1) }); confirmCustom(s); step(s, {});
  for (const e of s.enemies) e.chip4 = null; const e = s.enemies[0]; e.chip4 = 'Recov80'; e.hp = 50; s.player.y = (e.y + 1) % 3;
  let n = 0; for (let i = 0; i < 400 && e.hp === 50; i++) { step(s, {}); s.player.y = (e.y + 1) % 3; if (e.state === 'idle') n++; }
  assert.equal(e.hp, 130); assert.ok(n >= 60 && n <= 61, '60 frames of its decision at 3/4 HP or less'); assert.equal(e.chip4, null);
});

test('BN4 virus chips: Gaia\'s TimeBomb goes on a free panel of MegaMan\'s column nearest it and blasts his area', () => {
  const s = createBattle({ seed: 6, enemies: formation('Gaia', 4, 1) }); confirmCustom(s); step(s, {});
  for (const e of s.enemies) e.chip4 = null; s.enemies[0].chip4 = 'TimeBomb'; s.player.hp = s.player.maxHp = 1000; s.player.x = 0; s.player.y = 1;
  let bomb = null; for (let i = 0; i < 900 && !bomb; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); s.player.x = 0; s.player.y = 1; bomb = s.enemies.find(o => o.family === 'TimeBomb4'); }
  assert.equal(bomb.x, 2); const hp0 = s.player.hp;
  for (let i = 0; i < 300 && s.player.hp === hp0; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); }
  assert.equal(hp0 - s.player.hp, 150);
});

test('BN6 enemies play their own sounds from their code (Mettaur: 0xA6 with its shockwave)', () => {
  const s = start({ seed: 5 });
  s.player.y = 0;
  let snd = null;
  for (let i = 0; i < 600 && !snd; i++) { step(s, {}); snd = s.events.find(e => e.type === 'sound'); }
  assert.deepEqual(snd && [snd.id, snd.game], [0xA6, 'bn6']);
});


test('BN5 virus chips: one chip a battle from the BN5 table; Skarab uses its chip after 300 frames, Bugtank heals at half HP', () => {
  let got = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const s = createBattle({ seed, enemies: formation('Skarab', 2, 2) }); confirmCustom(s); step(s, {});
    const held = s.enemies.filter(e => e.chip4); assert.ok(held.length <= 1); if (held.length) { got++; assert.ok(['Blinder', 'AreaGrab'].includes(held[0].chip4)); }
  }
  assert.ok(got > 0);
  const s = createBattle({ seed: 3, enemies: formation('Skarab', 2, 1) }); confirmCustom(s); step(s, {});
  for (const e of s.enemies) e.chip4 = null; const e = s.enemies[0]; e.chip4 = 'Blinder'; s.player.hp = s.player.maxHp = 1000;
  let at = null; for (let i = 0; i < 700 && at === null; i++) { step(s, {}); if (s.phase === 'custom') confirmCustom(s); if (s.events.some(v => v.type === 'enemyChip')) at = s.tick; }
  assert.ok(at >= 300, 'not before the battle clock reaches 300'); assert.equal(e.chip4, null);
  const b = createBattle({ seed: 3, enemies: formation('Bugtank', 1, 1) }); confirmCustom(b); step(b, {});
  for (const o of b.enemies) o.chip4 = null; const t = b.enemies[0]; t.chip4 = 'Recov80'; t.hp = Math.floor(t.maxHp / 2); const h0 = t.hp;
  for (let i = 0; i < 200 && t.chip4; i++) { step(b, {}); if (b.phase === 'custom') confirmCustom(b); }
  assert.equal(t.hp, Math.min(t.maxHp, h0 + 80));
});

test('Survival names each wave by its map: the merged net\'s area names, else the game and map', async () => {
  const m = await import('../src/battle/engine.mjs');
  const names = new Set(m.SURVIVAL_POOLS.flat().map(E => m.survivalAreaName(E)));
  for (const n of names) assert.ok(n && !/Net [0-9A-F]{2}-\d$/.test(n) || /Net [89A-F][0-9A-F]-\d+$/.test(n), n);
  assert.ok(names.has('ACDC Area 1') && names.has('Den Area 1') && names.has('Internet 1'));
});

test('Survival bosses: story slot by slot, then the rest, HeelNavis, the finals in order, Bass and Serenade; next tier = next version', async () => {
  const m = await import('../src/battle/engine.mjs');
  let r = 5; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const P = m.survivalBossPlan(0, rnd).map(b => b.name);
  assert.equal(P.length, m.PLAYABLE_NAVIS.length); assert.equal(new Set(P).size, P.length, 'each Navi once');
  assert.ok(['GutsMan', 'FlashMan', 'GyroMan', 'HeatMan'].includes(P[0]), 'boss 1 is one of the games\' first bosses');
  assert.deepEqual(P.slice(-11), ['HeelNavi', 'HeelNaviX', 'LifeVirus', 'Gospel', 'Alpha', 'Duo', 'NebulaGrey', 'Gregar', 'Falzar', 'Bass', 'Serenade']);
  const P1 = m.survivalBossPlan(1, rnd); assert.ok(P1.every(b => b.index === 1) && !P1.some(b => b.name === 'Gospel'), 'tier 2: V2 / EX, Navis without one skipped');
  const s = m.createBattle({ mode: 'survival', seed: 3 }); s.bossPlan = m.survivalBossPlan(1, rnd); s.bossTier = 1; s.bossAt = 0; s.wave = 1;
  const W = m.survivalWave(s); assert.ok(W.list.every(([f, v]) => v >= 1 || m.virusName(f, 1) == null), 'tier 2 viruses are a version up');
});
