import assert from 'node:assert/strict';
import * as __engine from '../src/battle/engine.mjs';
import { test } from 'node:test';
import { createBattle, step, naviBattle, naviVariants, PLAYABLE_NAVIS } from '../src/battle/engine.mjs';

function run(navi, variant, frames, seed = 3, each = () => {}) {
  const s = createBattle({ mode: 'navi', enemies: naviBattle(navi, variant), seed });
  s.phase = 'battle';
  const states = new Set();
  for (let i = 0; i < frames; i++) {
    if (s.phase === 'custom') { s.phase = 'battle'; s.picked = []; }
    each(s); step(s, {});
    if (s.enemies[0]) states.add(s.enemies[0].state);
  }
  return { s, states };
}

test('BN5 Navis are offered with their ROM stats (V1, V2, V3, SP)', () => {
  assert.ok(PLAYABLE_NAVIS.includes('GyroMan'));
  assert.deepEqual(naviVariants('GyroMan').map(v => [v.name, v.hp]), [['GyroMan', 600], ['GyroMan V2', 800], ['GyroMan V3', 1400], ['GyroMan SP', 1800]]);
});

test('GyroMan uses all four attacks and hurts MegaMan', () => {
  let lost = 0;
  const { states } = run('GyroMan', 2, 8000, 5, s => { if (s.player.hp < 500) { lost += 500 - s.player.hp; s.player.hp = 500; } s.player.invuln = 0; });
  for (const st of ['propeller', 'wind', 'bombfly', 'gunup', 'watch']) assert.ok(states.has(st), st);
  assert.ok(lost > 0);
});

test('GyroMan gunship fires at MegaMan\'s panel three times for the version\'s damage (5/10/30/50)', () => {
  const s = createBattle({ mode: 'navi', enemies: naviBattle('GyroMan', 0), seed: 1 });
  s.phase = 'battle'; const e = s.enemies[0];
  e.state = 'watch'; e.stateT = 0; e.mem.watch = 10; s.player.y = e.y; s.player.x = 1;
  const hp0 = s.player.hp; let hits = 0, last = hp0;
  for (let i = 0; i < 120; i++) { s.player.invuln = 0; step(s, {}); if (s.player.hp < last) { hits++; assert.equal(last - s.player.hp, 5); last = s.player.hp; } }
  assert.equal(hits, 3);
});

test('SearchMan camouflages, rolls bombs, scopes and calls the satellite', () => {
  let hidden = false, lost = 0;
  const { states } = run('SearchMan', 1, 9000, 11, s => { if (s.tick % 300 === 0) s.player.y = (s.player.y + 1) % 3; if (s.enemies[0]?.hidden) hidden = true; s.player.invuln = 0; if (s.player.hp < 500) { lost += 500 - s.player.hp; s.player.hp = 500; } });
  for (const st of ['camoin', 'bombs', 'scope', 'search', 'satellite']) assert.ok(states.has(st), st);
  assert.ok(hidden && lost > 0);
});

test('SearchMan\'s rolling bomb stops next to MegaMan and blasts the X round it', () => {
  const s = createBattle({ mode: 'navi', enemies: naviBattle('SearchMan', 0), seed: 2 });
  s.phase = 'battle'; const e = s.enemies[0];
  e.x = 5; e.y = 1; s.player.x = 1; s.player.y = 2; e.mem.timer = 999; e.mem.camo = false; e.mem.rounds = 1;
  e.state = 'bombs'; e.stateT = 0;
  const hp0 = s.player.hp;
  for (let i = 0; i < 200; i++) step(s, {});
  assert.equal(hp0 - s.player.hp, 40); // the bomb stops on (2,1): MegaMan at (1,2) is on its X
});

test('NapalmMan lobs napalm bombs and fires the crosshair shell', () => {
  let lost = 0;
  const { states } = run('NapalmMan', 2, 12000, 11, s => { s.player.invuln = 0; if (s.player.hp < 500) { lost += 500 - s.player.hp; s.player.hp = 500; } });
  for (const st of ['bombs', 'shell', 'fire']) assert.ok(states.has(st), st);
  assert.ok(lost > 0);
});

test('MagnetMan lays magnet panels and a trap that holds MegaMan, then fires orbs, missiles and the tackle', () => {
  let held = false;
  const { s, states } = run('MagnetMan', 2, 12000, 4, s => { if (s.tick === 1) s.enemies[0].hp = 600; if (s.tick % 200 === 0) s.player.x = 1 + (s.tick / 200) % 2; if (s.player.immobile > 0) held = true; s.player.invuln = 0; s.player.hp = 900; });
  for (const st of ['trap', 'orb', 'missiles', 'tackle']) assert.ok(states.has(st), st);
  assert.ok(held);
  assert.ok(s.panels.flat().some(c => c.type === 'magnet'));
});

test('SearchMan\'s rolling bomb and MagnetMan\'s missiles are objects MegaMan can shoot (ROM HP)', () => {
  const s = createBattle({ mode: 'navi', enemies: naviBattle('SearchMan', 0), seed: 2 });
  s.phase = 'battle'; const e = s.enemies[0];
  e.x = 5; e.y = 1; s.player.x = 0; s.player.y = 0; e.mem.timer = 999; e.mem.rounds = 1; e.state = 'bombs'; e.stateT = 0;
  for (let i = 0; i < 25; i++) step(s, {});
  const bomb = s.enemies.find(o => o.kind === 'coil');
  assert.ok(bomb && bomb.hp === 20);
  bomb.hp = 0; step(s, {});
  assert.ok(!s.enemies.some(o => o.kind === 'coil'));
  const t = createBattle({ mode: 'navi', enemies: naviBattle('MagnetMan', 1), seed: 2 });
  t.phase = 'battle'; const mm = t.enemies[0]; mm.state = 'missiles'; mm.stateT = 0;
  const seen = new Set();
  for (let i = 0; i < 60; i++) { step(t, {}); for (const o of t.enemies) if (o.kind === 'coil') seen.add(o); }
  assert.deepEqual([...seen].map(o => o.maxHp), [12, 12]); // V2: two missiles of 12 HP
});

test('NapalmMan\'s bomb flares up on its panel for a second hit', () => {
  const s = createBattle({ mode: 'navi', enemies: naviBattle('NapalmMan', 0), seed: 2 });
  s.phase = 'battle'; const e = s.enemies[0]; e.state = 'bombs'; e.stateT = 0;
  const hits = []; let last = s.player.hp;
  for (let i = 0; i < 200; i++) { s.player.invuln = 0; s.player.x = 1; s.player.y = 1; step(s, {}); if (s.player.hp < last) { hits.push(i); last = s.player.hp; } }
  assert.ok(hits.length >= 2 && hits[1] - hits[0] === 25);
});

test('Meddy throws status capsules, sends CapsuleBots and her drain orb moves HP to her', () => {
  const { states } = run('Meddy', 3, 12000, 11, s => { if (s.tick === 1) s.enemies[0].hp = 900; s.player.invuln = 0; s.player.hp = 900; });
  for (const st of ['capsules', 'bots']) assert.ok(states.has(st), st);
  const s = createBattle({ mode: 'navi', enemies: naviBattle('Meddy', 0), seed: 1 });
  s.phase = 'battle'; const e = s.enemies[0]; e.hp = 100; s.player.y = e.y; s.player.x = 1;
  e.state = 'drain'; e.stateT = 0;
  for (let i = 0; i < 250; i++) step(s, {});
  assert.equal(e.hp, 100 + 2 * 20);
  const t = createBattle({ mode: 'navi', enemies: naviBattle('Meddy', 0), seed: 1 }); t.phase = 'battle';
  t.player.invuln = 0; __engine.hitPlayer(t, 10, { status: 0x20 }); assert.equal(t.player.confused, 480);
});

test('ShadowMan leaves 1-HP doubles that throw with him, leaps when MegaMan stays in his row, slashes below half HP', () => {
  let doubles = 0;
  const { states } = run('ShadowMan', 2, 9000, 4, s => { if (s.tick === 1) s.enemies[0].hp = 500; s.player.y = s.enemies[0].y; s.player.invuln = 0; s.player.hp = 900; doubles = Math.max(doubles, s.enemies.filter(o => o.kind === 'coil' && o.maxHp === 1).length); });
  for (const st of ['shuriken', 'leap', 'slash']) assert.ok(states.has(st), st);
  assert.equal(doubles, 2);
});

test('NumberMan rolls NumberBalls that show their HP, throws dice bombs and the disc', () => {
  let maxBalls = 0;
  const { states } = run('NumberMan', 3, 12000, 11, s => { s.player.invuln = 0; s.player.hp = 900; maxBalls = Math.max(maxBalls, s.enemies.filter(o => o.sprite === 'bn5numberball').length); });
  for (const st of ['balls', 'dice', 'disc']) assert.ok(states.has(st), st);
  assert.ok(maxBalls >= 3);
  const t = createBattle({ mode: 'navi', enemies: naviBattle('NumberMan', 0), seed: 3 }); t.phase = 'battle';
  const e = t.enemies[0]; e.state = 'dice'; e.stateT = 0; e.mem.dice = 1; e.x = 4; t.player.x = 1; t.player.y = e.y;
  const hp0 = t.player.hp; for (let i = 0; i < 120; i++) step(t, {});
  assert.ok((hp0 - t.player.hp) % 20 === 0 && hp0 - t.player.hp >= 20); // 20 × the face
});

test('KnightMan: guarded except while attacking; rocks, flail and swing', () => {
  const { states } = run('KnightMan', 3, 12000, 11, s => { s.player.invuln = 0; s.player.hp = 900; });
  for (const st of ['rocks', 'flail', 'swing']) assert.ok(states.has(st), st);
  const t = createBattle({ mode: 'navi', enemies: naviBattle('KnightMan', 0), seed: 3 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.invuln = 1e9;
  for (let i = 0; i < 40; i++) step(t, {});
  assert.equal(e.guard, true);
  const hp0 = e.hp; t.queue = [{ name: 'Cannon', bonus: 0 }]; t.player.y = e.y; step(t, { b: true }); for (let i = 0; i < 30; i++) step(t, {});
  assert.equal(e.hp, hp0); // blocked
  // in his row: the flail; the guard drops after the 20-frame blink
  t.player.x = 1; t.player.y = e.y; e.state = 'decide'; e.mem.a = 0; e.mem.b = 0;
  for (let i = 0; i < 25; i++) step(t, {});
  assert.equal(e.state, 'flail'); assert.equal(e.guard, false);
});

test('ToadMan: lily pads, wave, tadpole sea panels and the ambush', () => {
  const { states } = run('ToadMan', 3, 12000, 11, s => { s.player.invuln = 0; s.player.hp = 900; });
  for (const st of ['wave', 'tadpole', 'ambush']) assert.ok(states.has(st), st);
  const t = createBattle({ mode: 'navi', enemies: naviBattle('ToadMan', 0), seed: 3 }); t.phase = 'battle'; t.player.invuln = 1e9;
  const e = t.enemies[0]; for (let i = 0; i < 40; i++) step(t, {});
  assert.ok([[5, 0], [3, 2]].some(([x, y]) => e.x === x && e.y === y)); // on a lily pad
  e.state = 'tadpole'; e.stateT = 0; t.player.x = 1; t.player.y = 1;
  for (let i = 0; i < 60; i++) step(t, {});
  assert.ok([0, 1, 2].some(y => t.panels[y][2].type === 'sea'));
});

test('ShadeMan: noise crash, bats, claw at the front, bite below half HP', () => {
  const go = (px, hp) => {
    const t = createBattle({ mode: 'navi', enemies: naviBattle('ShadeMan', 1), seed: 5 }); t.phase = 'battle';
    const e = t.enemies[0]; if (hp) e.hp = hp; const seen = new Set();
    t.player.hp = t.player.maxHp = 9999;
    for (let i = 0; i < 6000; i++) { step(t, {}); seen.add(e.state); t.player.x = px; t.player.y = 1; t.player.invuln = 0; t.player.paralyzed = 0; t.player.confused = 0; }
    return seen;
  };
  const a = go(2); for (const st of ['noise', 'bats', 'claw']) assert.ok(a.has(st), st);
  assert.ok(go(1, 300).has('bite'));
});

test('BlizzardMan: snowball kicks, breath that ices panels from V2, the roll', () => {
  const { states } = run('BlizzardMan', 3, 12000, 11, s => { s.player.invuln = 0; s.player.hp = 900; });
  for (const st of ['kick', 'breath', 'roll']) assert.ok(states.has(st), st);
  const t = createBattle({ mode: 'navi', enemies: naviBattle('BlizzardMan', 1), seed: 3 }); t.phase = 'battle'; t.player.invuln = 1e9;
  const e = t.enemies[0]; e.x = 3; e.y = 1; t.player.x = 0; t.player.y = 1; e.state = 'breath'; e.stateT = 0;
  for (let i = 0; i < 25; i++) step(t, {});
  assert.equal(t.panels[1][2].type, 'ice');
});

test('CloudMan: side clouds that fire, thunderclouds beside MegaMan, cloud cover', () => {
  const { states } = run('CloudMan', 3, 12000, 11, s => { s.player.invuln = 0; s.player.hp = 900; });
  for (const st of ['thunder', 'cover']) assert.ok(states.has(st), st);
  const t = createBattle({ mode: 'navi', enemies: naviBattle('CloudMan', 0), seed: 3 }); t.phase = 'battle';
  step(t, {}); assert.equal(t.enemies.filter(o => o.sprite === 'cloudman' && o.kind === 'coil').length, 4);
});

test('CosmoMan: planets, planet drop, counter when hit in his window, comets below half HP', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('CosmoMan', 2), seed: 4 }); t.phase = 'battle';
  const e = t.enemies[0]; e.hp = Math.floor(e.maxHp / 3); const seen = new Set(); t.player.hp = t.player.maxHp = 9999;
  for (let i = 0; i < 9000; i++) { step(t, {}); seen.add(e.state); t.player.invuln = 0; if (e.state === 'watch' && e.stateT === 1) e.hp -= 1; }
  for (const st of ['planets', 'drop', 'counter', 'comets']) assert.ok(seen.has(st), st);
});

test('LarkMan: moves, shot turning at the back column, dive and swoop, his body riding them', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('LarkMan', 3), seed: 5 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 99999; let turned = false, offHome = false;
  for (let i = 0; i < 9000; i++) {
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    if (t.hazards.some(h => h.phase === 'turn')) turned = true;
    if ((e.state === 'dive' || e.state === 'swoop') && e.x < 3) offHome = true;
  }
  for (const st of ['shoot', 'dive', 'swoop', 'back']) assert.ok(seen.has(st), st);
  assert.ok(turned, 'shot turned'); assert.ok(offHome, 'his body rides the attack');
  assert.ok(t.player.hp < t.player.maxHp);
});

test('GridMan: blocks dash along their row and respawn, dash, cube hops, block drop, roll below 2/3 HP', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('GridMan', 3), seed: 7 }); t.phase = 'battle';
  const e = t.enemies[0]; e.hp = Math.floor(e.maxHp / 2); const seen = new Set(); t.player.hp = t.player.maxHp = 99999;
  let blockDash = false, respawned = false, killed = false;
  for (let i = 0; i < 12000; i++) {
    if (i % 500 === 0) t.player.y = (t.player.y + 1) % 3;
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    const blocks = t.enemies.filter(o => o.kind === 'coil' && o.owner === e.id && o.hp > 0);
    if (blocks.some(b => b.st === 'dash')) blockDash = true;
    if (i === 1000 && blocks[0]) { blocks[0].hp = 0; killed = true; }
    if (killed && i > 1600 && blocks.length === 2) respawned = true;
  }
  for (const st of ['watch', 'cube', 'drop', 'roll']) assert.ok(seen.has(st), st);
  assert.ok(blockDash, 'block dash'); assert.ok(respawned, 'block back after 510 frames');
  assert.ok(t.player.hp < t.player.maxHp);
});

test('CloudMan drifts through his own clouds (they are attack objects; 0x800B350 with 0x80FF15C blocks only characters and support objects)', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('CloudMan', 3), seed: 5 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 99999;
  let drifts = 0, prev = '';
  for (let i = 0; i < 6000 && t.phase === 'battle'; i++) {
    step(t, {});
    if (e.state === 'drift' && e.stateT === 10) drifts++; // a drift that really moves lasts ~40+ frames
    prev = e.state;
  }
  assert.ok(drifts >= 10, `real drifts: ${drifts}`);
});
test('ToadMan: an AreaGrab leaves the lily pad panel (owner report, 7 Dec 2026)', async () => {
  const { createBattle, step, confirmCustom, naviBattle } = await import('../src/battle/engine.mjs');
  const s = createBattle({ seed: 3, enemies: naviBattle('ToadMan', 0), navi: { flags: new Set() } }); confirmCustom(s); s.player.invuln = 1e9;
  step(s, {}); s.player.x = 2; s.player.y = 1;
  s.queue = [{ id: 1, name: 'AreaGrab', code: '*' }]; step(s, { b: true }); for (let i = 0; i < 200; i++) step(s, {});
  assert.equal(s.panels[2][3].side ?? 'e', 'e'); assert.equal(s.panels[0][3].side, 'p');
});

test('BN5 Nebula Grey: dark balls and flames, Dark MegaMan, meteors, claws below half HP after two meteor rounds', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('NebulaGrey', 1), seed: 31 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 1e8; let flame = false, dark = false, meteor = false, claw = false;
  assert.equal(e.name, 'NebulaGrey V2'); assert.equal(e.hp, 2500); step(t, {}); assert.deepEqual([e.x, e.y], [5, 1]);
  for (let i = 0; i < 12000; i++) {
    if (i === 4000) e.hp = 1000;
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    for (const h of t.hazards) { const q = h.draw?.seq; if (q === 'flame') flame = true; if (h.draw?.key === 'megaman') dark = true; if (q === 'meteor') meteor = true; if (q === 'claw') claw = true; }
  }
  for (const st of ['ball', 'dark', 'meteor', 'claws']) assert.ok(seen.has(st), st);
  assert.ok(flame && dark && meteor && claw); assert.ok(t.player.hp < t.player.maxHp);
});
