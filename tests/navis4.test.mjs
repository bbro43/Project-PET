import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, step, naviBattle } from '../src/battle/engine.mjs';

test('BN4 Roll: moves, lines up for arrows or a warp strike, and summons her version\'s viruses', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('Roll', 2), seed: 6 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(), summoned = new Set(); t.player.hp = t.player.maxHp = 99999;
  for (let i = 0; i < 12000; i++) {
    if (i % 400 === 0) t.player.y = (t.player.y + 1) % 3;
    step(t, {}); seen.add(e.state); t.player.invuln = 0; t.player.paralyzed = 0;
    for (const o of t.enemies) if (o !== e && o.hp > 0) summoned.add(o.name);
    if (i % 900 === 0) for (const o of t.enemies) if (o !== e) o.hp = 0; // free her slots
  }
  for (const st of ['moved', 'arrow', 'strike', 'summon']) assert.ok(seen.has(st), st);
  for (const n of ['Mettaur2', 'Silly', 'Hellody']) assert.ok(summoned.has(n), n);
  assert.equal(e.name, 'Roll V3');
  assert.ok(t.player.hp < t.player.maxHp);
});

test('BN4 Roll summons BN4 Mettaurs (own AI, sprite and wave)', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('Roll', 0), seed: 6 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 99999; let wave = false, mett = null;
  for (let i = 0; i < 9000; i++) {
    step(t, {}); t.player.invuln = 0;
    mett ||= t.enemies.find(o => o.family === 'Mettaur4');
    if (t.hazards.some(h => h.kind === 'wave' && h.key === 'bn4shockwave' && h.step === 25)) wave = true;
  }
  assert.ok(mett && mett.sprite === 'bn4mettaur' && mett.name === 'Mettaur' && mett.hp <= 40); assert.ok(wave);
});

test('BN4 GutsMan: moves, slam with cracks and rocks, punch with a fist, machine gun', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('GutsMan', 2), seed: 5 }); t.phase = 'battle';
  const e = t.enemies[0]; e.hp = Math.floor(e.maxHp / 3); const seen = new Set(); t.player.hp = t.player.maxHp = 99999;
  let rocks = false, fist = false, shots = false, cracked = false;
  for (let i = 0; i < 12000; i++) {
    if (i % 500 === 0) { t.player.x = [0, 1, 2][(i / 500) % 3]; t.player.y = (t.player.y + 1) % 3; }
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    for (const h of t.hazards) { if (h.draw?.key === 'bn4rock') rocks = true; if (h.draw?.key === 'bn4gutsfist') fist = true; if (h.draw?.key === 'bn4gutsshot') shots = true; }
    if (t.panels?.some?.(c => c.type === 'cracked') || JSON.stringify(t.panels || '').includes('cracked')) cracked = true;
  }
  for (const st of ['moved', 'slam', 'punch', 'gun']) assert.ok(seen.has(st), st);
  assert.ok(rocks && fist && shots, `${rocks} ${fist} ${shots}`); assert.ok(cracked, 'cracks');
  assert.equal(e.palette, 0);
});

test('BN4 WindMan: wind pushes MegaMan back, whirlwinds, hook winds, loop winds', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('WindMan', 3), seed: 9 }); t.phase = 'battle';
  const e = t.enemies[0]; e.hp = Math.floor(e.maxHp / 3); t.player.hp = t.player.maxHp = 99999;
  const seen = new Set(), keys = new Set(); let pushed = false;
  for (let i = 0; i < 15000; i++) {
    if (i % 400 === 0) { t.player.x = 2; t.player.y = (t.player.y + 1) % 3; }
    const x0 = t.player.x; step(t, {}); seen.add(e.state); t.player.invuln = 0;
    if (t.player.x < x0) pushed = true;
    for (const h of t.hazards) if (h.draw?.key) keys.add(h.draw.key);
    for (const o of t.enemies) if (o.sprite) keys.add(o.sprite);
  }
  for (const st of ['moved', 'whirl', 'hook', 'loop']) assert.ok(seen.has(st), st);
  for (const k of ['bn4gust', 'bn4windball', 'bn4windhook', 'bn4windloop', 'windmanfan']) assert.ok(keys.has(k), k);
  assert.ok(pushed, 'pushed back');
  assert.equal(e.palette, 4);
});

test('BN4 FireMan: moves, fire bombs, flamethrower, fire towers, fire ring; head flame', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('FireMan', 3), seed: 4 }); t.phase = 'battle';
  const e = t.enemies[0]; e.hp = Math.floor(e.maxHp / 3); t.player.hp = t.player.maxHp = 99999;
  const seen = new Set(), keys = new Set();
  for (let i = 0; i < 20000; i++) {
    if (i % 300 === 0) { t.player.x = i % 600 ? 1 : 0; t.player.y = (t.player.y + 1) % 3; }
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    for (const h of t.hazards) if (h.draw?.key) keys.add(h.draw.key);
  }
  for (const st of ['moved', 'bombs', 'flamethrower', 'towers', 'ring']) assert.ok(seen.has(st), st);
  for (const k of ['firemanhead', 'bn4firebomb', 'bn4bombflame', 'bn4flame', 'bn4firetower']) assert.ok(keys.has(k), k);
  assert.equal(e.palette, 2);
});

test('BN4 ThunderMan: back-column moves, charge beam, thunderbolts, his circling cloud and its shots', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('ThunderMan', 2), seed: 8 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 99999;
  const seen = new Set(), keys = new Set(); let lit = false;
  for (let i = 0; i < 15000; i++) {
    if (i % 350 === 0) { t.player.x = 1; t.player.y = (t.player.y + 1) % 3; }
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    for (const h of t.hazards) { if (h.draw?.key) keys.add(h.draw.key); if (h.lit) lit = true; }
    if (e.state === 'moved') assert.equal(e.x, 5);
  }
  for (const st of ['moved', 'bolts', 'charge']) assert.ok(seen.has(st), st);
  for (const k of ['bn4thundercloud', 'bn4cloudshot', 'bn4bolt', 'bn4thunderbeam']) assert.ok(keys.has(k), k);
  assert.ok(lit); assert.equal(e.palette, 0);
});

test('BN4 MetalMan: MetalGears, moves, metal blade, rocket fists, punch and quake, gear reset; no flinching', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('MetalMan', 2), seed: 12 }); t.phase = 'battle';
  const e = t.enemies[0]; e.hp = Math.floor(e.maxHp / 3); t.player.hp = t.player.maxHp = 99999;
  const seen = new Set(), keys = new Set(); let held = false, gears = 0;
  for (let i = 0; i < 20000; i++) {
    if (i % 400 === 0) { t.player.x = 1; t.player.y = (t.player.y + 1) % 3; }
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    for (const h of t.hazards) if (h.draw?.key) keys.add(h.draw.key);
    gears = Math.max(gears, t.enemies.filter(o => o.sprite === 'bn4metalgear' && o.hp > 0).length);
    if (t.player.immobile > 0) held = true;
  }
  for (const st of ['moved', 'blade', 'fists', 'punch', 'reset']) assert.ok(seen.has(st), st);
  for (const k of ['bn4metalblade', 'bn4rocketfist']) assert.ok(keys.has(k), k);
  assert.equal(gears, 2); assert.ok(held, 'quake'); assert.ok(e.superArmor);
});

test('BN4 JunkMan: junk drops in free rows, back-column moves, junk throws, junk press; junk breaks when shot', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('JunkMan', 1), seed: 21 }); t.phase = 'battle';
  const e = t.enemies[0]; e.hp = Math.floor(e.maxHp / 3); t.player.hp = t.player.maxHp = 99999;
  const seen = new Set(), keys = new Set(); let most = 0, broke = false;
  for (let i = 0; i < 20000; i++) {
    if (i % 400 === 0) { t.player.x = 1; t.player.y = (t.player.y + 1) % 3; }
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    for (const h of t.hazards) if (h.draw?.key) keys.add(h.draw.key);
    const junk = t.enemies.filter(o => o.sprite === 'bn4junk' && o.hp > 0);
    most = Math.max(most, junk.length); assert.ok(new Set(junk.map(j => j.y)).size === junk.length, 'one a row');
    if (i === 5000 && junk[0]) junk[0].hp -= 1;
    if (junk.some(j => j.broken)) broke = true;
  }
  for (const st of ['moved', 'throws', 'press']) assert.ok(seen.has(st), st);
  for (const k of ['bn4junkthrow', 'bn4junkpress']) assert.ok(keys.has(k), k);
  assert.ok(most >= 2 && most <= 3); assert.ok(broke);
});

test('BN4 AquaMan: neighbour moves, small and big water bombs, faucets that spray in turn', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('AquaMan', 2), seed: 31 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 99999;
  const seen = new Set(), keys = new Set(); let faucets = 0;
  for (let i = 0; i < 20000; i++) {
    if (i % 400 === 0) { t.player.x = 1; t.player.y = (t.player.y + 1) % 3; }
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    for (const h of t.hazards) if (h.draw?.key) keys.add(h.draw.key);
    faucets = Math.max(faucets, t.enemies.filter(o => o.sprite === 'bn4faucet' && o.hp > 0).length);
  }
  for (const st of ['moved', 'small', 'big', 'faucet']) assert.ok(seen.has(st), st);
  for (const k of ['bn4waterbomb', 'bn4firebomb', 'aquamanhead']) assert.ok(keys.has(k), k);
  assert.ok(faucets >= 1 && faucets <= 2); assert.equal(e.palette, 0);
});

test('BN4 WoodMan: jumps that send logs, big jump with wood spikes, leaf shots', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('WoodMan', 2), seed: 41 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 99999;
  const seen = new Set(), keys = new Set(); let logs = 0;
  for (let i = 0; i < 20000; i++) {
    if (i % 400 === 0) { t.player.x = 1; t.player.y = (t.player.y + 1) % 3; }
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    for (const h of t.hazards) if (h.draw?.key) keys.add(h.draw.key);
    logs = Math.max(logs, t.enemies.filter(o => o.sprite === 'bn4log' && o.hp > 0).length);
  }
  for (const st of ['jump', 'spikes', 'leaves']) assert.ok(seen.has(st), st);
  for (const k of ['bn4woodspike', 'bn4leaf']) assert.ok(keys.has(k), k);
  assert.ok(logs >= 1 && logs <= 2, String(logs)); assert.equal(e.palette, 0);
});

test('BN4 TopMan: teleports, spin dash, spin jump, tops that zigzag', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('TopMan', 3), seed: 51 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 99999;
  const seen = new Set(); let tops = 0, hurt = false;
  for (let i = 0; i < 25000; i++) {
    if (i % 400 === 0) { t.player.x = 1; t.player.y = (t.player.y + 1) % 3; }
    if (i === 12000) e.hp = Math.floor(e.maxHp / 3);
    const hp = t.player.hp; step(t, {}); seen.add(e.state); t.player.invuln = 0; if (t.player.hp < hp) hurt = true;
    tops = Math.max(tops, t.enemies.filter(o => o.anim === 'top' && o.hp > 0).length);
  }
  for (const st of ['moved', 'windup', 'dash', 'leap', 'summon']) assert.ok(seen.has(st), st);
  assert.ok(tops >= 2 && tops <= 3, String(tops)); assert.ok(hurt); assert.equal(e.palette, 3);
});

test('BN4 BurnerMan: teleports, flamethrower, flame dash, two burners that take turns and come back', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('BurnerMan', 3), seed: 52 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 99999;
  const seen = new Set(), bst = new Set(); let both = 0, burnerHurt = false, killed = false, back = false, hurt = false;
  for (let i = 0; i < 12000; i++) {
    if (i % 300 === 0) { t.player.x = 1; t.player.y = (t.player.y + 1) % 3; }
    const bs = t.enemies.filter(o => o.sprite === 'burnerman' && o !== e && o.hp > 0);
    const active = bs.filter(o => /wind|fire/.test(o.anim)).length; both = Math.max(both, active);
    if (i === 3000 && bs[0]) { bs[0].hp = 0; killed = true; }
    if (killed && i > 3000 + 1440 + 80 && bs.length === 2) back = true;
    const hp = t.player.hp; step(t, {}); seen.add(e.state); for (const o of bs) bst.add(o.anim); t.player.invuln = 0;
    if (t.player.hp < hp) { hurt = true; if (bs.some(o => /fire/.test(o.anim))) burnerHurt = true; }
  }
  for (const st of ['moved', 'flame', 'dash']) assert.ok(seen.has(st), st);
  for (const a of ['b0', 'b0wind', 'b0fire', 'b1', 'b1fire']) assert.ok(bst.has(a), a);
  assert.equal(both, 1); assert.ok(hurt); assert.ok(burnerHurt); assert.ok(back); assert.equal(e.palette, 2);
});

test('BN4 ColdMan: moves, jump, penguins, IceCube time stop, cube kick', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('ColdMan', 3), seed: 53 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 99999;
  const seen = new Set(); let penguins = 0, cubes = 0, freeze = false, slid = false, hurt = false;
  for (let i = 0; i < 20000; i++) {
    if (i % 500 === 0) { t.player.x = 1; t.player.y = (t.player.y + 1) % 3; }
    const hp = t.player.hp; step(t, {}); seen.add(e.state); t.player.invuln = 0; if (t.player.hp < hp) hurt = true;
    if (t.efreeze?.name === 'IceCube') freeze = true;
    penguins = Math.max(penguins, t.enemies.filter(o => o.anim === 'slide' && o.hp > 0).length);
    const cs = t.enemies.filter(o => o.family === 'Cube' && o.hp > 0); cubes = Math.max(cubes, cs.length); if (cs.some(c => c.slide && c.slide.left > 0)) slid = true;
  }
  for (const st of ['jump', 'penguins', 'kick']) assert.ok(seen.has(st), st);
  assert.equal(penguins, 3); assert.ok(cubes >= 1 && cubes <= 3, String(cubes)); assert.ok(freeze); assert.ok(slid); assert.ok(hurt); assert.equal(e.palette, 2);
});

test('BN4 SparkMan: vanishing moves, spark ball, spark column, the sword copy', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('SparkMan', 3), seed: 54 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 99999;
  const seen = new Set(); let balls = 0, hurt = false, white = false, copies = 0;
  for (let i = 0; i < 20000; i++) {
    if (i % 400 === 0) { t.player.x = 1 + (i / 400) % 2; t.player.y = (t.player.y + 1) % 3; }
    if (i === 10000) e.hp = Math.floor(e.maxHp / 3);
    const hp = t.player.hp; step(t, {}); seen.add(e.state); t.player.invuln = 0; if (t.player.hp < hp) hurt = true;
    balls = Math.max(balls, t.enemies.filter(o => o.sprite === 'bn4sparkball' && o.hp > 0).length);
    if (t.effects.some(f => f.kind === 'whiteout')) white = true;
    copies = Math.max(copies, t.hazards.filter(h => h.draw?.key === 'bn4megaman').length);
  }
  for (const st of ['vanish', 'moved', 'ball', 'column', 'copy']) assert.ok(seen.has(st), st);
  assert.ok(balls >= 1); assert.ok(white); assert.equal(copies, 1); assert.ok(hurt); assert.equal(e.palette, 3);
});

test('BN4 LaserMan: fading moves, laser with cracks, row laser, DarkLaser hole that heals him, sky laser rocks', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('LaserMan', 3), seed: 55 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 99999;
  const seen = new Set(); let hurt = false, hole = false, healed = false, cracked = false, freezes = new Set();
  for (let i = 0; i < 30000; i++) {
    if (i % 400 === 0) { t.player.x = 1; t.player.y = (t.player.y + 1) % 3; }
    if (i === 6000) e.hp = Math.floor(e.maxHp / 3);
    const hp = t.player.hp, ehp = e.hp; step(t, {}); seen.add(e.state); t.player.invuln = 0; if (t.player.hp < hp) hurt = true;
    if (e.hp > ehp && !t.efreeze) healed = true;
    if (t.efreeze?.name) freezes.add(t.efreeze.name); else if (t.efreeze) freezes.add('row');
    for (const r of t.panels) for (const c of r) { if (c.type === 'darkhole') hole = true; if (c.type === 'cracked') cracked = true; }
  }
  for (const st of ['move', 'beam', 'row', 'dark', 'sky']) assert.ok(seen.has(st), st);
  assert.ok(hurt); assert.ok(hole); assert.ok(healed); assert.ok(cracked); assert.ok(freezes.has('DarkLase') && freezes.has('row')); assert.equal(e.palette, 10);
});

test('BN4 KendoMan: steps, chip-punishing dash-slash, wide slash, charge, Training strikes', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('KendoMan', 3), seed: 56 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 99999;
  const seen = new Set(); let hurt = false, training = false, strikes = 0, lastSt = null;
  for (let i = 0; i < 30000; i++) {
    if (i % 300 === 0) { t.player.x = 1 + (i / 300) % 2; t.player.y = (t.player.y + 1) % 3; }
    if (i % 97 === 0 && t.player.state === 'idle') { t.player.state = 'chip'; t.player.stateT = 0; t.player.chip = { name: 'Cannon', lock: 30 }; t.player.chipFlag = true; } // a chip in use
    if (t.player.state === 'chip' && t.player.stateT >= 30) { t.player.state = 'idle'; t.player.chip = null; }
    const hp = t.player.hp; step(t, {}); seen.add(e.state); t.player.invuln = 0; if (t.player.hp < hp) hurt = true;
    if (t.efreeze?.name === 'Training') training = true;
    if (e.mem.strike && e.mem.strike !== lastSt) strikes++; lastSt = e.mem.strike;
  }
  for (const st of ['step', 'watch', 'dash', 'wide', 'charge', 'training']) assert.ok(seen.has(st), st);
  assert.ok(hurt); assert.ok(training); assert.ok(strikes >= 15, String(strikes)); assert.equal(e.palette, 3);
});

test('BN4 VideoMan: moves, target blocks, FastFwd / Rewind, replays, screens', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('VideoMan', 3), seed: 57 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 99999;
  const seen = new Set(), names = new Set(); let hurt = false, healed = false, ff = false, screens = 0;
  for (let i = 0; i < 30000; i++) {
    if (i % 300 === 0) { t.player.x = (i / 300) % 2; t.player.y = (t.player.y + 1) % 3; }
    if (i === 15000) e.hp = Math.floor(e.maxHp / 2);
    if (i % 2500 === 2499 && !t.efreeze) e.flinchT = 0x18; // a flinch ends FastFwd / Rewind
    const hp = t.player.hp, ehp = e.hp; step(t, {}); seen.add(e.state); t.player.invuln = 0; if (t.player.hp < hp) hurt = true;
    if (t.efreeze?.name) names.add(t.efreeze.name); if (e.mem.ff) ff = true; if (e.hp > ehp && !t.efreeze) healed = true;
    screens = Math.max(screens, t.enemies.filter(o => o.sprite === 'videoman' && o !== e && o.hp > 0 && /screen/.test(o.anim)).length);
  }
  for (const st of ['move', 'block', 'ffrw', 'replay']) assert.ok(seen.has(st), st);
  assert.ok(names.has('FastFwd') && names.has('Rewind')); assert.ok(ff); assert.ok(healed); assert.ok(hurt); assert.equal(screens, 2); assert.equal(e.palette === 5 || e.palette === 3 || e.palette === 4, true);
});

for (const [navi, states, seed] of [['HeelNavi', ['moved', 'sword', 'throw'], 61], ['HeelNaviX', ['moved', 'sword', 'throw', 'summon'], 62]]) {
  test(`BN4 ${navi}: moves, sword, bomb throw${navi === 'HeelNaviX' ? ', virus summons, back column' : ''}`, () => {
    const t = createBattle({ mode: 'navi', enemies: naviBattle(navi, 3), seed }); t.phase = 'battle';
    const e = t.enemies[0]; t.player.hp = t.player.maxHp = 99999;
    const seen = new Set(); let hurt = 0, viruses = 0, cols = new Set();
    for (let i = 0; i < 20000; i++) {
      if (i % 400 === 0) { t.player.x = (i / 400) % 3; t.player.y = (t.player.y + 1) % 3; }
      const hp = t.player.hp; step(t, {}); seen.add(e.state); t.player.invuln = 0; if (t.player.hp < hp) hurt++;
      viruses = Math.max(viruses, t.enemies.filter(o => o !== e && o.hp > 0 && o.kind !== 'coil').length);
      if (e.state === 'idle' && e.anim !== 'land') cols.add(e.x);
    }
    for (const st of states) assert.ok(seen.has(st), st);
    assert.ok(hurt > 3, String(hurt)); assert.equal(e.palette, 1); assert.equal(e.sprite, 'heelnavi');
    if (navi === 'HeelNaviX') { assert.ok(viruses >= 1 && viruses <= 2, String(viruses)); }
  });
}

test('BN4 Duo: moves rows, combos of missiles and spike balls, laser, hand slams, palm sweeps, fist rain and the big strike', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('Duo', 3), seed: 41 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 1e8; let missile = false, ball = false;
  assert.equal(e.name, 'Duo SP'); assert.equal(e.hp, 3500); assert.equal(e.palette, 10);
  for (let i = 0; i < 30000; i++) {
    if (i === 10000) e.hp = 1000;
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    for (const h of t.hazards) if (h.draw?.seq === 'missile') missile = true;
    if (t.enemies.some(o => o.sprite === 'bn4duoball' && o.hp > 0)) ball = true;
  }
  for (const st of ['move', 'combo', 'laser', 'slam', 'sweep', 'rain', 'strike']) assert.ok(seen.has(st), st);
  assert.ok(missile && ball); assert.ok(t.player.hp < t.player.maxHp);
});
