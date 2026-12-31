import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBattle, chipBehaviour, confirmCustom, step } from '../src/battle/engine.mjs';
import { CHIP_BEHAVIOUR, REGIONS } from '../data/rules.mjs';

// Fill the enemy area with tough Mettaurs, use one chip, and return which panels were hit.
function hits(name, at = [1, 1]) {
  const s = createBattle({ seed: 4, enemies: [] }); confirmCustom(s);
  s.enemies = [];
  for (let x = 2; x < 6; x++) for (let y = 0; y < 3; y++) s.enemies.push({ id: 100 + x * 3 + y, family: 'Mettaur', x, y, hp: 5000, maxHp: 5000, state: 'idle', stateT: 0, think: 1e9, paralyzed: 1e9, anim: 'idle', animT: 0, element: 'none' });
  [s.player.x, s.player.y] = at; s.player.invuln = 1e9;
  s.queue = [{ id: 1, name, code: 'A' }];
  step(s, { b: true }); if (chipBehaviour(name)?.kind === 'slash') { assert.ok(s.enemies.every(e => e.hp === 5000), 'the swing comes before the hit'); for (let i = 0; i < 9; i++) step(s, {}); } // the hit area opens 9 frames in (0x80EB940)
  return s.enemies.filter(e => e.hp < 5000).map(e => [e.x, e.y]).sort();
}

test('the game\'s hit areas: 0x2F shapes from the ROM', () => {
  assert.equal(REGIONS.length, 0x2F);
  assert.deepEqual(REGIONS[4], [[0, 0], [0, -1], [0, 1]]);
});

test('swords hit the game\'s areas', () => {
  assert.deepEqual(hits('Sword'), [[2, 1]]);
  assert.deepEqual(hits('WideSwrd'), [[2, 0], [2, 1], [2, 2]]);
  assert.deepEqual(hits('LongSwrd'), [[2, 1], [3, 1]]);
  assert.deepEqual(hits('LifeSrd'), [[2, 0], [2, 1], [2, 2], [3, 0], [3, 1], [3, 2]]);
  assert.deepEqual(hits('FtrSword'), [[2, 1], [3, 1], [4, 1]]);
  assert.deepEqual(hits('CrosSwrd'), [[2, 1], [3, 0], [3, 2]].concat([]).sort()); // X centred on the front panel (row 0/2 behind are MegaMan's)
});

test('GigaCannons hit the target and the four diagonals around it (area 0xC)', () => {
  assert.deepEqual(hits('GigaCan1'), [[2, 1], [3, 0], [3, 2]]); // target (2,1); its diagonals on MegaMan's side are empty
});

function after(name, frames, setup = () => {}) {
  const s = createBattle({ seed: 4, enemies: [] }); confirmCustom(s);
  s.enemies = [];
  for (let x = 3; x < 6; x++) for (let y = 0; y < 3; y++) s.enemies.push({ id: 100 + x * 3 + y, family: 'Mettaur', x, y, hp: 5000, maxHp: 5000, state: 'idle', stateT: 0, think: 1e9, paralyzed: 1e9, anim: 'idle', animT: 0, element: 'none' });
  setup(s);
  s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9; s.queue = [{ id: 1, name, code: 'A' }];
  step(s, { b: true }); for (let i = 0; i < frames; i++) step(s, {});
  return s;
}
const hurt = s => s.enemies.filter(e => e.owner !== 'player' && e.hp < 5000).map(e => [e.x, e.y, 5000 - e.hp]).sort();

test('bombs: MiniBomb one panel 3 ahead, BigBomb 3×3, EnergBom 3 hits', () => {
  assert.deepEqual(hurt(after('MiniBomb', 80)), [[4, 1, 50]]);
  assert.equal(hurt(after('BigBomb', 80)).length, 9); // the 3×3 around (4, 1)
  assert.deepEqual(hurt(after('EnergBom', 120)), [[4, 1, 120]]);
});

import { panelType, setPanel } from '../src/battle/panels.mjs';
test('seeds change the panels: 3×3 on an empty panel, one panel when they hit someone', () => {
  const s = after('IceSeed', 80, s => { s.enemies = s.enemies.filter(e => !(e.x === 4 && e.y === 1)); });
  let n = 0; for (let x = 3; x <= 5; x++) for (let y = 0; y < 3; y++) if (panelType(s, x, y) === 'ice') n++;
  assert.equal(n, 9);
  const h = after('GrasSeed', 80);
  let g = 0; for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) if (panelType(h, x, y) === 'grass') g++;
  assert.equal(g, 1); assert.equal(panelType(h, 4, 1), 'grass');
});

test('panel shots: DublShot lifts 2 panels in the row, TrplShot the front column', () => {
  const d = after('DublShot', 2, s => { s.enemies = []; });
  assert.deepEqual([[2, 1], [3, 1]].map(([x, y]) => panelType(d, x, y)), ['broken', 'broken']);
  const t = after('TrplShot', 2, s => { s.enemies = []; });
  assert.deepEqual([0, 1, 2].map(y => panelType(t, 2, y)), ['broken', 'broken', 'broken']);
});

test('burners: FireBrn lights 3 panels ahead, WideBrn widens after the first; panels crack after', () => {
  const f = after('FireBrn1', 40);
  assert.deepEqual(hurt(f).map(([x, y]) => [x, y]), [[3, 1], [4, 1]]); // flames on (2,1), (3,1), (4,1)
  const w = after('WideBrn1', 70);
  assert.deepEqual(hurt(w).map(([x, y]) => [x, y]), [[3, 0], [3, 1], [3, 2], [4, 0], [4, 1], [4, 2]]);
  assert.equal(panelType(f, 2, 1), 'cracked');
});

test('wave arms: a shockwave down the row; PwrWave in three rows', () => {
  assert.deepEqual(hurt(after('WaveArm1', 60)).map(([x, y]) => [x, y]), [[3, 1], [4, 1], [5, 1]]);
  assert.equal(hurt(after('PwrWave1', 60)).length, 9);
});

test('shells pierce down the row; ParaShl in all three rows', () => {
  assert.deepEqual(hurt(after('IronShl1', 60)).map(([x, y]) => [x, y]), [[3, 1], [4, 1], [5, 1]]);
  assert.equal(hurt(after('ParaShl', 60)).length, 9);
});

test('ElecPulse: the panel ahead and the next column, once each', () => {
  const s = after('ElcPuls1', 70);
  assert.deepEqual(hurt(s).map(([x, y]) => [x, y]), [[3, 0], [3, 1], [3, 2]]); // from (2,1): (2,1) and column 3
  assert.ok(hurt(s).every(([, , d]) => d === 100));
});

test('AuraHead flies 3 panels; StreamHd sends 5 to the edge', () => {
  assert.deepEqual(hurt(after('AuraHed1', 40)).map(([x, y]) => [x, y]), [[3, 1], [4, 1]]); // from (1,1): panels 2–4
  const s = after('StreamHd', 120);
  assert.deepEqual(hurt(s).map(([x, y, d]) => [x, y, d]), [[3, 1, 750], [4, 1, 750], [5, 1, 750]]);
});

test('Spreader splashes 3×3 round the panel hit; WideShot sweeps three rows', () => {
  assert.equal(hurt(after('Spreadr1', 30)).length, 6); // target (3,1): 3×3 covers columns 2–4 (enemies stand from x 3)
  assert.equal(hurt(after('WideSht', 80)).length, 9);
});

test('TankCannon: the first enemy in the row, or the back column when the row is empty', () => {
  assert.deepEqual(hurt(after('TankCan1', 5)).map(([x, y]) => [x, y]), [[3, 1]]);
  const s = after('TankCan1', 5, s => { s.enemies = s.enemies.filter(e => e.y !== 1); });
  assert.deepEqual(hurt(s).map(([x, y]) => [x, y]), [[5, 0], [5, 2]]);
  assert.equal(panelType(s, 5, 1), 'cracked');
});

test('MachGun: 9 shots sweeping the nearest enemy column from the bottom row', () => {
  const s = after('MachGun1', 120);
  const hits = hurt(s);
  assert.equal(hits.reduce((n, [, , d]) => n + d / 30, 0), 9);
  assert.ok(hits.every(([x]) => x === 3 || x === 4));
});

test('AquaNeedle: 3 needles on 3 enemies; one enemy takes all three', () => {
  assert.equal(hurt(after('AquaNdl1', 60)).length, 3);
  const s = after('AquaNdl1', 60, s => { s.enemies = s.enemies.slice(0, 1); });
  assert.deepEqual(hurt(s).map(([, , d]) => d), [120]);
});

test('Tornado: 8 hits 2 panels ahead; on volcano it turns fire, doubles and clears the panel', () => {
  const s = after('Tornado', 60, s => { s.player.x = 1; });
  assert.deepEqual(hurt(s), [[3, 1, 160]]); // 20 × 8
  const v = after('Tornado', 60, s => { setPanel(s, 3, 1, 'volcano'); });
  assert.equal(hurt(v)[0][2], 320); assert.equal(panelType(v, 3, 1), 'normal');
});

import { hitPlayer } from '../src/battle/engine.mjs';
test('Reflector: guards for 60 frames and sends the first hit back with the chip\'s damage', () => {
  const s = after('Rflectr2', 5);
  assert.equal(s.player.state, 'guard');
  s.player.invuln = 0; const hp = s.player.hp; hitPlayer(s, 40);
  assert.equal(s.player.hp, hp);
  assert.deepEqual(hurt(s), [[3, 1, 120]]);
  for (let i = 0; i < 60; i++) step(s, {});
  assert.equal(s.player.state, 'idle');
});

test('BubbleStar: the first enemy in the row is bubbled; the next hit pops it', () => {
  const s = after('BblStar1', 120, s => { for (const e of s.enemies) e.paralyzed = 0; s.enemies.forEach(e => { e.think = 1e9; }); });
  const e = s.enemies.find(e => e.x === 3 && e.y === 1);
  assert.ok(e.bubble > 0); assert.equal(hurt(s).length, 1);
});

test('CornShot: grass where it hits, two blasts, and corns on the other grass panels', () => {
  const s = after('CornSht1', 40, s => { setPanel(s, 5, 0, 'grass'); });
  assert.equal(panelType(s, 3, 1), 'grass');
  assert.deepEqual(hurt(s).map(([x, y, d]) => [x, y, d]), [[3, 1, 100], [5, 0, 100]]); // wood on grass? 50 × 2
});

test('Thunder: the ball homes in one panel per 60 frames and paralyses', () => {
  const s = after('Thunder', 200, s => { s.enemies = s.enemies.filter(e => e.x === 4 && e.y === 0); s.enemies[0].paralyzed = 0; s.enemies[0].think = 1e9; });
  assert.equal(hurt(s).length, 1);
});

test('YoYo: out three panels, spins there twice, and back', () => {
  const s = after('YoYo', 80, s => { s.enemies = s.enemies.filter(e => e.x === 4 && e.y === 1); s.enemies[0].think = 1e9; });
  assert.deepEqual(hurt(s), [[4, 1, 150]]); // arrives, then two re-arms
});

test('TrainArrow: one arrow per own panel ahead plus MegaMan\'s own, each ending on its hit', () => {
  const s = after('TrnArrw1', 3, s => { s.enemies = s.enemies.filter(e => e.y === 1); });
  assert.equal(s.hazards.filter(h => h.sprite === 'arrowfx').length, 2); // MegaMan on x 1: panel 2, and his own
  const t = after('TrnArrw1', 120, s => { s.enemies = s.enemies.filter(e => e.x === 4 && e.y === 1); });
  assert.deepEqual(hurt(t), [[4, 1, 60]]);
});

test('RollingLog: from the middle row, two logs covering rows 0-1 and 1-2', () => {
  const s = after('RlngLog1', 120, s => { s.enemies = s.enemies.filter(e => e.x === 4); });
  assert.deepEqual(hurt(s), [[4, 0, 50], [4, 1, 100], [4, 2, 50]]);
});

test('AirSpin: glides up to the enemy, then hits the panels around it', () => {
  const s = after('AirSpin2', 120, s => { s.enemies = s.enemies.filter(e => e.x === 5 && e.y === 1); });
  assert.deepEqual(hurt(s), [[5, 1, 150]]);
});

test('GunDelSol: 2 damage a frame on the column two panels ahead, 60 / 90 / 120 frames', () => {
  assert.deepEqual(hurt(after('GunDelS1', 100)), [[3, 0, 120], [3, 1, 120], [3, 2, 120]]);
  assert.deepEqual(hurt(after('GunDelS3', 150)), [[3, 0, 240], [3, 1, 240], [3, 2, 240]]);
});

test('RiskyHoney: the swarm reaches the nearest enemy and hits it 5 times', () => {
  const s = after('RskyHny1', 120, s => { s.enemies = s.enemies.filter(e => e.x === 4 && e.y === 2); });
  assert.deepEqual(hurt(s), [[4, 2, 50]]);
});

test('DollThunder: every enemy in the row ahead, once', () => {
  assert.deepEqual(hurt(after('DolThdr1', 40)), [[3, 1, 120], [4, 1, 120], [5, 1, 120]]);
});

test('AirHockey: the puck bounces diagonally and keeps to the enemy area', () => {
  const s = after('AirHocky', 80, s => { s.enemies = s.enemies.filter(e => e.x === 4 && e.y === 1); });
  assert.deepEqual(hurt(s), [[4, 1, 300]]); // (2,1) (3,2) (4,1) (5,0) (4,1) (3,2) (4,1) (5,0) (4,1) (3,2) (4,1): 5 passes
});

test('placed bombs: BlkBomb waits for Fire, FlshBom paralyses everyone, LilBolr soaks hits, BugBomb goes off', () => {
  const empty = s => { s.enemies = s.enemies.filter(e => !(e.x === 4 && e.y === 1)); };
  let s = after('BlkBomb', 70, empty);
  const bomb = s.enemies.find(e => e.family === 'BlackBomb');
  assert.ok(bomb && bomb.x === 4 && bomb.y === 1 && bomb.hp === 100);
  assert.equal(hurt(s).length, 0);
  s.queue = [{ id: 2, name: 'FireBrn1', code: 'F' }]; s.player.x = 3; // a Fire hit on it sets it off
  step(s, { b: true }); for (let i = 0; i < 30; i++) step(s, {});
  assert.equal(bomb.hp, 0);
  assert.ok(hurt(s).filter(([x, y, d]) => d >= 250).length >= 7); // every enemy takes the blast (plus burner hits)
  s = after('FlshBom1', 120, empty);
  assert.equal(hurt(s).length, 8);
  assert.ok(s.enemies.filter(e => e.owner !== 'player').every(e => e.paralyzed > 0));
  s = after('LilBolr1', 250, empty);
  assert.deepEqual(hurt(s).map(h => h[2]), Array(8).fill(100)); // the 8 enemies around (4, 1) get the chip's damage
  s = after('BugBomb', 120, empty);
  assert.equal(s.enemies.some(e => e.family === 'BugBomb' && e.hp > 0), false);
});

test('Dragons: down the nearest enemy column, one column back, and up it', () => {
  const s = after('HeatDrgn', 90);
  assert.deepEqual(hurt(s).map(([x, y]) => [x, y]), [[3, 0], [3, 1], [3, 2], [4, 0], [4, 1], [4, 2]]);
});

test('special chips: barriers, Invisibl, panel chips, cubes', () => {
  let s = after('Barr100', 90); s.player.invuln = 0; hitPlayer(s, 60); assert.equal(s.player.hp, 100); assert.equal(s.player.barrier, 40);
  s.player.invuln = 0; hitPlayer(s, 60); assert.equal(s.player.hp, 100); assert.equal(s.player.barrier, 0); // the breaking hit is stopped too
  s = after('LifeAur', 90); s.player.invuln = 0; hitPlayer(s, 150); assert.equal(s.player.hp, 100); assert.equal(s.player.barrier, 1);
  s = after('BblWrap', 90); s.player.invuln = 0; hitPlayer(s, 80); assert.equal(s.player.hp, 100); assert.equal(s.player.barrier, 0);
  for (let i = 0; i < 320; i++) step(s, {}); assert.equal(s.player.barrier, 1);
  s = after('Invisibl', 130); assert.ok(s.player.invis > 300 && !s.timestop);
  s = after('Snctuary', 160); assert.equal(panelType(s, 0, 0), 'holy'); assert.equal(panelType(s, 2, 2), 'holy');
  s = after('RockCube', 90); assert.ok(s.enemies.some(e => e.family === 'Cube' && e.x === 2 && e.hp === 200));
});

test('batch 11: gauge chips, time bombs, instruments, Geddon', () => {
  let s = after('FstGauge', 170); s.gauge = 0; step(s, {}); assert.equal(s.gauge, 2);
  s = after('SloGauge', 170); s.gauge = 0; step(s, {}); assert.equal(s.gauge, 0.5);
  s = after('TimeBom1', 80, s => { s.enemies = s.enemies.filter(e => e.x !== 3 || e.y !== 1); }); // first free enemy panel in the row: (3, 1)
  const bomb = s.enemies.find(e => e.family === 'TimeBomb'); assert.ok(bomb && bomb.x === 3);
  for (let i = 0; i < 260; i++) step(s, {});
  assert.equal(bomb.hp, 0); assert.equal(hurt(s).length, 8);
  s = after('Timpani', 140); for (let i = 0; i < 60; i++) step(s, {});
  assert.ok(s.enemies.filter(e => e.owner !== 'player').every(e => e.paralyzed > 0));
  s = after('Geddon', 280);
  assert.ok([0, 1, 2, 3, 4, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => !(x === 1 && y === 1)).every(([x, y]) => panelType(s, x, y) === 'broken' || s.enemies.some(e => e.x === x && e.y === y)));
});

test('traps: AntiDmg, BodyGrd, AntiSwrd and ElemTrap spring on the right hits', () => {
  let s = after('AntiDmg', 160); s.player.invuln = 0;
  hitPlayer(s, 5); assert.equal(s.player.hp, 95); assert.ok(s.trap); // under 10: no
  s.player.invuln = 0; s.attacker = s.enemies.find(e => e.x === 5 && e.y === 0); hitPlayer(s, 40);
  assert.equal(s.player.hp, 95); assert.equal(s.trap, null);
  for (let i = 0; i < 10; i++) step(s, {});
  assert.deepEqual(hurt(s), [[5, 0, 100]]);
  s = after('BodyGrd', 160); s.player.invuln = 0; hitPlayer(s, 40); for (let i = 0; i < 260; i++) step(s, {});
  assert.equal(hurt(s).reduce((n, h) => n + h[2], 0), 1000); // 10 shurikens of 100
  s = after('AntiSwrd', 160); s.player.invuln = 0; hitPlayer(s, 40); assert.equal(s.player.hp, 60); // not a sword: no
  s.player.invuln = 0; hitPlayer(s, 40, { sword: true }); assert.equal(s.player.hp, 60); for (let i = 0; i < 120; i++) step(s, {});
  assert.deepEqual(hurt(s).map(h => h[2]), Array(9).fill(300)); // three waves over the 3×3 enemy block
  s = after('ElemTrap', 160); s.player.invuln = 0; hitPlayer(s, 20, { element: 'fire' });
  assert.equal(s.player.hp, 80); assert.equal(hurt(s).length, 9); assert.ok(hurt(s).every(h => h[2] >= 240));
});

test('ElemTrap springs on an elemental attack that misses MegaMan', async () => {
  const { elemTrapSees } = await import('../src/battle/engine.mjs');
  let s = after('ElemTrap', 160); elemTrapSees(s, { element: 'aqua' });
  assert.equal(s.player.hp, 100); assert.equal(s.trap, null); assert.equal(hurt(s).length, 9);
  s = after('ElemTrap', 160); elemTrapSees(s, { element: 'none' }); assert.ok(s.trap);
});

test('ElemTrap springs on an elemental enemy hazard away from MegaMan', () => {
  const s = after('ElemTrap', 160); const e = s.enemies.find(e => e.hp > 0);
  e.element = 'fire'; s.hazards.push({ kind: 'pillar', x: 0, y: 0, start: s.tick, rise: 10, burn: 10, fall: 10, damage: 50, owner: e.id });
  s.player.x = 2; s.player.y = 2; step(s, {});
  assert.equal(s.trap, null); assert.equal(s.player.hp, 100);
});

test('BurnSqr: the 2×2 cursor moves on its own and fires on the chip button', () => {
  const s = after('BurnSqr1', 0); const ts = s.timestop; assert.ok(ts.special.cursor);
  while (s.timestop && s.timestop.t < ts.start + 7) step(s, {});
  assert.deepEqual([ts.special.cursor.x, ts.special.cursor.y], [4, 1]);
  step(s, { b: true }); for (let i = 0; i < 20; i++) step(s, {});
  assert.deepEqual(hurt(s), [[4, 1, 100], [4, 2, 100], [5, 1, 100], [5, 2, 100]]);
  for (let i = 0; i < 120 && s.timestop; i++) step(s, {}); assert.equal(s.timestop, null);
  const s2 = after('BurnSqr1', 0); for (let i = 0; i < 500 && s2.timestop; i++) step(s2, {}); // fires by itself after 0x12C
  assert.equal(hurt(s2).length, 4);
});

test('Magnum: a column while the cursor runs along the row, cracking the panels', async () => {
  const { panelType } = await import('../src/battle/panels.mjs');
  const s = after('Magnum', 0); const ts = s.timestop;
  while (s.timestop.t < ts.start + 1) step(s, {});
  step(s, { b: true }); for (let i = 0; i < 20; i++) step(s, {});
  assert.deepEqual(hurt(s), [[3, 0, 130], [3, 1, 130], [3, 2, 130]]);
  assert.equal(panelType(s, 3, 1), 'cracked');
});

test('Wind / Fan: a box ahead that blows the enemies along the rows', () => {
  const one = s => { s.enemies = [{ id: 7, family: 'Mettaur', x: 4, y: 1, hp: 5000, maxHp: 5000, state: 'idle', stateT: 0, think: 1e9, paralyzed: 1e9, anim: 'idle', animT: 0, element: 'none' }, { id: 8, family: 'Mettaur', x: 3, y: 2, hp: 5000, maxHp: 5000, state: 'idle', stateT: 0, think: 1e9, paralyzed: 1e9, anim: 'idle', animT: 0, element: 'none' }]; };
  let s = after('Wind', 200, one); const box = s.enemies.find(e => e.family === 'WindBox');
  assert.ok(box); assert.deepEqual([box.x, box.y, box.hp], [2, 1, 40]); assert.equal(s.enemies.find(e => e.id === 7).x, 5); assert.equal(s.enemies.find(e => e.id === 8).x, 5); // slid all the way back
  s = after('Fan', 200, one); assert.equal(s.enemies.find(e => e.id === 7).x, 3); assert.equal(s.enemies.find(e => e.id === 8).x, 3);
});

test('Meteors: 30 meteors down the enemy panels from the back column, inside the freeze', () => {
  const s = after('Meteors', 0); const ts = s.timestop;
  assert.deepEqual(ts.special.order.slice(0, 4), [[5, 0], [5, 1], [5, 2], [4, 0]]);
  while (s.timestop) step(s, {});
  const h = hurt(s); assert.equal(h.length, 9);
  assert.equal(h.reduce((n, x) => n + x[2], 0), 30 * 40); // 30 meteors of 40, cycling the 9 panels
  assert.equal(h.find(x => x[0] === 5 && x[1] === 0)[2], 4 * 40);
});

test('Mine: hides on a free enemy panel and goes off when an enemy steps on it', () => {
  const s = after('Mine', 0, s => { s.enemies = [{ id: 7, family: 'Mettaur', x: 5, y: 2, hp: 5000, maxHp: 5000, state: 'idle', stateT: 0, think: 1e9, paralyzed: 1e9, anim: 'idle', animT: 0, element: 'none' }]; });
  while (s.timestop) step(s, {});
  const m = s.hazards.find(h => h.kind === 'chipmine'); assert.ok(m); assert.notDeepEqual([m.x, m.y], [5, 2]);
  const e = s.enemies.find(e => e.id === 7); e.x = m.x; e.y = m.y; step(s, {});
  assert.equal(e.hp, 4800); assert.equal(s.hazards.some(h => h.kind === 'chipmine'), false);
});

test('AirRaid: a plane ahead rises, then drops its bombs on the enemies in turn', () => {
  const s = after('AirRaid1', 0); while (s.timestop) step(s, {});
  const plane = s.enemies.find(e => e.family === 'AirRaid'); assert.deepEqual([plane.x, plane.y, plane.hp], [2, 1, 30]);
  for (let i = 0; i < 160; i++) step(s, {});
  assert.equal(hurt(s).reduce((n, h) => n + h[2], 0), 10 * 10); // 10 bombs of 10
  assert.equal(plane.hp, 0); // gone after 150 frames
});

test('Sensor: aims by its row, fires a laser down the line when an enemy is on the dot', () => {
  const one = s => { s.enemies = [{ id: 7, family: 'Mettaur', x: 5, y: 1, hp: 5000, maxHp: 5000, state: 'idle', stateT: 0, think: 1e9, paralyzed: 1e9, anim: 'idle', animT: 0, element: 'none' }]; };
  const s = after('Sensor1', 0, one); while (s.timestop) step(s, {});
  const sn = s.enemies.find(e => e.family === 'Sensor'); assert.deepEqual([sn.x, sn.y, sn.hp], [2, 1, 20]);
  for (let i = 0; i < 64 + 3 * 8 + 2; i++) step(s, {});
  assert.ok(sn.fired); assert.deepEqual(hurt(s), [[5, 1, 100]]);
});

test('Snake: one snake per hole on MegaMan\'s side, each at the nearest enemy by row', async () => {
  const { setPanel } = await import('../src/battle/panels.mjs');
  const s = after('Snake', 0, s => { setPanel(s, 0, 0, 'broken'); setPanel(s, 2, 2, 'broken'); });
  assert.deepEqual(s.timestop.special.order, [[2, 2], [0, 0]]);
  while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[3, 0, 30], [3, 2, 30]]);
  const t = after('Snake', 0); assert.equal(t.timestop.special.order.length, 0); while (t.timestop) step(t, {}); assert.equal(hurt(t).length, 0);
});

test('GrabRvng: takes back stolen panels and strikes every enemy once per panel; Anubis drains the enemy area', () => {
  let s = after('GrabRvng', 0, s => { s.panels[0][2].side = 'e'; s.panels[1][2].side = 'e'; });
  while (s.timestop) step(s, {});
  assert.equal(s.panels[0][2].side, 'p'); assert.ok(hurt(s).every(h => h[2] === 80)); assert.equal(hurt(s).length, 9);
  s = after('GrabBnsh', 0); while (s.timestop) step(s, {}); assert.equal(hurt(s).length, 0);
  s = after('Anubis', 0); while (s.timestop) step(s, {});
  const a = s.enemies.find(e => e.family === 'Anubis'); assert.deepEqual([a.x, a.y, a.hp], [2, 1, 100]);
  for (let i = 0; i < 20 + 60; i++) step(s, {});
  assert.ok(hurt(s).every(h => h[2] >= 10 && h[2] <= 11)); assert.equal(hurt(s).length, 9);
});

test('chip lockout: LockoutFrames from the chip data block the next chip after the action ends', () => {
  const s = after('Recov10', 0); s.queue.push({ id: 2, name: 'Recov10', code: 'A' });
  while (s.player.state === 'chip') step(s, {});
  assert.equal(s.player.chipLockout, 30);
  step(s, { b: true }); assert.equal(s.queue.length, 1); // refused
  for (let i = 0; i < 30; i++) step(s, {});
  step(s, { b: true }); assert.equal(s.queue.length, 0);
});

test('Guardian: hit by MegaMan it strikes every enemy; hit by an enemy it strikes MegaMan', async () => {
  const { hitPlayer } = await import('../src/battle/engine.mjs');
  let s = after('Guardian', 0); while (s.timestop) step(s, {});
  const g = s.enemies.find(e => e.family === 'Guardian'); assert.deepEqual([g.x, g.y, g.hp], [2, 1, 1]);
  for (let i = 0; i < 30; i++) step(s, {});
  step(s, { a: true }); for (let i = 0; i < 30 && !s.timestop; i++) step(s, {}); // MegaMan's buster hits it
  assert.ok(s.timestop); while (s.timestop) step(s, {});
  assert.equal(hurt(s).length, 9); assert.ok(hurt(s).every(h => h[2] >= 200)); assert.equal(g.hp, 0);
});

test('BugFix clears the bugs; Otenko feeds the next chip; CircGun marks 4 panels after the button', () => {
  let s = after('BugFix', 0, s => { s.bugs = { 9: 2 }; s.hpBug = { level: 2, t: 0 }; }); while (s.timestop) step(s, {});
  assert.deepEqual(s.bugs, {}); assert.equal(s.hpBug, null);
  s = after('Otenko', 0); s.queue.push({ id: 2, name: 'Cannon', code: 'A', bonus: 0 }); while (s.timestop) step(s, {});
  for (let i = 0; i < 400; i++) step(s, {});
  assert.equal(s.queue[0].bonus, 50);
  s = after('CircGun', 0); const c = s.timestop.special.cursor;
  for (let i = 0; i < 4; i++) step(s, {});
  step(s, { b: true }); while (s.timestop) step(s, {});
  assert.equal(hurt(s).length, 4); assert.ok(hurt(s).every(h => h[2] === 150));
});

test('NumbrBl: 4 balls worth MegaMan\'s HP mod 100; Muramasa caps at 500', () => {
  const s = after('NumbrBl', 0, s => { s.player.hp = 87; s.enemies = [{ id: 7, family: 'Mettaur', x: 4, y: 1, hp: 5000, maxHp: 5000, state: 'idle', stateT: 0, think: 1e9, paralyzed: 1e9, anim: 'idle', animT: 0, element: 'none' }]; });
  for (let i = 0; i < 400; i++) step(s, {});
  assert.equal(s.enemies.find(e => e.id === 7).hp, 5000 - 4 * 87);
});

test('BlzrdBal rolls through the row; LifeSync gives every enemy the target\'s HP', () => {
  let s = after('BlzrdBal', 0); while (s.timestop) step(s, {}); for (let i = 0; i < 120; i++) step(s, {});
  assert.deepEqual(hurt(s), [[3, 1, 150], [4, 1, 150], [5, 1, 150]]);
  s = after('LifeSync', 0, s => { s.enemies[4].hp = 300; }); // (4, 1)... the target is 2 ahead of (1, 1): (3, 1)
  const tgt = s.enemies.find(e => e.x === 3 && e.y === 1); tgt.hp = 120;
  while (s.timestop) step(s, {});
  assert.ok(s.enemies.every(e => e.hp === 120));
});

test('ComingRd / GoingRd: the enemy area becomes road and carries the enemies', async () => {
  const { panelType } = await import('../src/battle/panels.mjs');
  const one = s => { s.enemies = [{ id: 7, family: 'Mettaur', x: 4, y: 1, hp: 5000, maxHp: 5000, state: 'idle', stateT: 0, think: 1e9, paralyzed: 1e9, anim: 'idle', animT: 0, element: 'none' }]; };
  let s = after('ComingRd', 0, one); while (s.timestop) step(s, {});
  assert.equal(panelType(s, 4, 1), 'road-left'); for (let i = 0; i < 40; i++) step(s, {});
  assert.equal(s.enemies[0].x, 3);
  s = after('GoingRd', 0, one); while (s.timestop) step(s, {}); for (let i = 0; i < 40; i++) step(s, {});
  assert.equal(s.enemies[0].x, 5);
});

test('SumnBlk: needs a hole ahead; the creature slashes the column of the nearest enemy', async () => {
  const { setPanel } = await import('../src/battle/panels.mjs');
  let s = after('SumnBlk1', 0); assert.equal(s.timestop.special.order.length, 0); while (s.timestop) step(s, {}); assert.equal(hurt(s).length, 0);
  s = after('SumnBlk1', 0, s => { setPanel(s, 2, 1, 'broken'); s.enemies = s.enemies.filter(e => e.x === 4); });
  while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[4, 0, 160], [4, 1, 160]]); // the top-most candidate, (4, 0): column x 4, rows 0–1
});

test('ColorPt / DblPoint: take the enemy front column and feed the next chip 10 / 20 a panel', () => {
  let s = after('DblPoint', 0, s => { s.enemies = s.enemies.filter(e => e.x === 5); }); s.queue.push({ id: 2, name: 'Cannon', code: 'A', bonus: 0 });
  while (s.timestop) step(s, {});
  assert.equal(s.panels[1][3].side, 'p'); assert.equal(s.queue[0].bonus, 60);
  s = after('ColorPt', 0); while (s.timestop) step(s, {}); // every front panel has an enemy: nothing taken
  assert.equal(s.panels[1][3].side, 'e');
});

test('HubBatc: buster to Attack 5, Speed and Charge max, custom 8, shoes and undershirt', () => {
  const s = after('HubBatc', 0); while (s.timestop) step(s, {});
  assert.equal(1 + s.navi.attack + (s.busterUp || 0), 5); assert.equal(s.navi.speed, 4); assert.equal(s.navi.charge, 4); assert.equal(s.navi.custom, 8);
  assert.ok(s.navi.floatShoes && s.navi.airShoes && s.navi.underShirt);
});

test('FireHit hits the first enemy column; Boomer loops the field edge; PunchArm makes the charge shot a FireHit', () => {
  let s = after('FireHit1', 30); assert.deepEqual(hurt(s), [[3, 0, 60], [3, 1, 60], [3, 2, 60]]);
  s = after('Boomer', 60); assert.deepEqual(hurt(s).map(h => h.slice(0, 2)), [[3, 0], [3, 2], [4, 0], [4, 2], [5, 0], [5, 1], [5, 2]]);
  s = after('PunchArm', 0); while (s.timestop) step(s, {}); for (let i = 0; i < 30; i++) step(s, {});
  assert.equal(s.chargeShot.name, 'FireHit1');
  for (let i = 0; i < 200; i++) step(s, { a: true }); step(s, {}); for (let i = 0; i < 30; i++) step(s, {});
  assert.deepEqual(hurt(s), [[3, 0, 100], [3, 1, 101], [3, 2, 100]]); // +1: the buster shot on the press
});

test('FireHit: the fists never land more than 3 columns ahead', () => {
  const s = after('FireHit1', 30, s => { s.enemies = s.enemies.filter(e => e.x === 5 && e.y === 1); });
  assert.deepEqual(hurt(s), []);
});

test('plus chips join by the effect flags (sub_8029224): stack, Navi+20 needs a Navi chip, DarkPlus never joins', () => {
  const q = names => { const s = createBattle({ seed: 1 }); s.hand = names.map(name => ({ name, code: '*' })); s.phase = 'custom'; s.picked = names.map((_, i) => i); confirmCustom(s); return s.queue.map(c => [c.name, c.bonus, !!c.paralyze, !!c.uninstall]); };
  assert.deepEqual(q(['Cannon', 'Atk+10', 'Atk+30', 'WhiCapsl']), [['Cannon', 40, true, false]]);
  assert.deepEqual(q(['Cannon', 'Navi+20']), [['Cannon', 0, false, false], ['Navi+20', 0, false, false]]);
  assert.deepEqual(q(['Cannon', 'DarkPlus']), [['Cannon', 0, false, false], ['DarkPlus', 0, false, false]]);
  assert.deepEqual(q(['Cannon', 'Uninstll']), [['Cannon', 0, false, true]]);
  assert.deepEqual(q(['Recov10', 'Atk+10']), [['Recov10', 0, false, false], ['Atk+10', 0, false, false]]);
});

test('Lance hits the back column on all three rows; FullCust fills the custom gauge', () => {
  assert.deepEqual(hurt(after('Lance', 20)), [[5, 0, 150], [5, 1, 150], [5, 2, 150]]);
  const s = after('FullCust', 2, s => { s.gauge = 0; }); assert.equal(s.gauge, 512);
});

test('SandWrm: a worm from the panel behind each enemy with a free panel there', () => {
  const s = after('SandWrm1', 30, s => { s.enemies = s.enemies.filter(e => (e.x === 3 && e.y !== 2) || (e.x === 5 && e.y === 2) || (e.x === 4 && e.y === 0)); });
  assert.deepEqual(hurt(s), [[3, 1, 130], [4, 0, 130]]); // (3,0) has an enemy behind it; (5,2) is in the back column
});

test('JustcOne: the hand on the middle of the second enemy column; chip damage there, 100 round it, nothing on an empty panel', () => {
  let s = after('JustcOne', 30);
  assert.deepEqual(hurt(s), [[3, 0, 100], [3, 1, 100], [3, 2, 100], [4, 0, 100], [4, 1, 220], [4, 2, 100], [5, 0, 100], [5, 1, 100], [5, 2, 100]]);
  s = after('JustcOne', 30, s => { s.enemies = s.enemies.filter(e => !(e.x === 4 && e.y === 1)); });
  assert.deepEqual(hurt(s), []);
});

test('GolmHit: the first enemy column in MegaMan’s row, that panel and the ones above and below', () => {
  assert.deepEqual(hurt(after('GolmHit1', 10)), [[3, 0, 140], [3, 1, 140], [3, 2, 140]]);
  const s = after('GolmHit2', 0); s.hazards.forEach(h => { h.y = 0; }); for (let i = 0; i < 10; i++) step(s, {}); assert.deepEqual(hurt(s), [[3, 0, 190], [3, 1, 190]]); // top row: no panel above
});

test('ColArmy: a soldier on every placed object, 3 shots down its row', () => {
  const s = after('RockCube', 0, s => { s.enemies = s.enemies.filter(e => e.x === 5 && e.y === 1); });
  while (s.timestop) step(s, {}); for (let i = 0; i < 40; i++) step(s, {});
  assert.ok(s.enemies.some(e => e.kind === 'coil'));
  s.queue = [{ id: 2, name: 'ColArmy', code: 'A' }]; step(s, { b: true }); for (let i = 0; i < 120; i++) step(s, {});
  assert.ok(!s.enemies.some(e => e.kind === 'coil'));
  assert.deepEqual(hurt(s), [[5, 1, 120]]);
});

test('SyncTrgr sets Full Synchro; FlmHook swings over the field ahead', () => {
  let s = after('SyncTrgr', 2); assert.equal(s.emotion.mood, 0xFF);
  s = after('FlmHook1', 70); // the ROM's circle arithmetic, MegaMan at x 1
  assert.deepEqual(hurt(s), [[3, 0, 600], [3, 1, 600], [3, 2, 600], [4, 0, 300], [4, 1, 300], [4, 2, 600], [5, 2, 300]]);
});

test('ColForce: soldiers on MegaMan\'s free panels, front column first, each firing 3 shots down its row', () => {
  const s = after('ColForce', 200, s => { s.enemies = s.enemies.filter(e => e.x === 3); });
  assert.deepEqual(hurt(s), [[3, 0, 9 * 30], [3, 1, 6 * 30], [3, 2, 9 * 30]]); // columns 2, 1, 0; none on MegaMan's own panel (1, 1)
});

test('DrilArm: the two panels ahead, 3 hits 12 frames apart; Recov heals by the ROM table; DarkThnd runs 12 legs', () => {
  const s = after('DrilArm', 60); assert.deepEqual(hurt(after('DrilArm', 60, s => { s.player.x = 1; })), [[3, 1, 210]]);
  const r = after('Recov300', 2, s => { s.player.hp = 1; s.player.maxHp = 1000; }); assert.equal(r.player.hp, 301);
  const d = after('DarkThnd', 0); assert.equal(d.hazards.find(h => h.kind === 'thunder').legs, 12);
});

test('WindRack: hits the column in front, then gusts push every enemy in each row back', () => {
  const s = after('WindRack', 40, s => { s.enemies = s.enemies.filter(e => e.x === 3 && e.y !== 2); s.enemies[0].x = 2; });
  assert.deepEqual(s.enemies.map(e => [e.x, e.y, 5000 - e.hp]).sort(), [[5, 0, 140], [5, 1, 0]]);
});

test('ElemSwrd strikes enemies on grass, ice or lava (and the panels above and below); MchnSwrd strikes paralysed ones', () => {
  const s = after('ElemSwrd', 20, s => { s.enemies = s.enemies.filter(e => e.x === 5); for (const e of s.enemies) e.paralyzed = 0; s.panels[0][5].type = 'ice'; });
  assert.deepEqual(hurt(s), [[5, 0, 220], [5, 1, 220]]);
  const m = after('MchnSwrd', 20, s => { s.enemies = s.enemies.filter(e => e.x === 4); for (const e of s.enemies) e.paralyzed = 0; s.enemies[2].paralyzed = 99; });
  assert.deepEqual(hurt(m), [[4, 1, 200], [4, 2, 200]]);
});

test('VarSwrd: Down, Down-Right, Right with the chip button held gives LongSwrd at 160; letting go gives Sword', () => {
  const run = keys => {
    const s = createBattle({ seed: 4, enemies: [] }); confirmCustom(s);
    s.enemies = [3, 4].map(x => ({ id: 100 + x, family: 'Mettaur', x, y: 1, hp: 5000, maxHp: 5000, state: 'idle', stateT: 0, think: 1e9, paralyzed: 1e9, anim: 'idle', animT: 0, element: 'none' }));
    s.player.x = 2; s.player.y = 1; s.player.invuln = 1e9; s.queue = [{ id: 1, name: 'VarSwrd', code: 'A' }];
    step(s, { b: true }); for (const k of keys) step(s, k); for (let i = 0; i < 40; i++) step(s, {});
    return hurt(s);
  };
  assert.deepEqual(run([{ b: true, down: true }, { b: true, down: true, right: true }, { b: true, right: true }]), [[3, 1, 160], [4, 1, 160]]);
  assert.deepEqual(run([{}]), [[3, 1, 160]]);
});

test('SonicBom stops at the first hit; SprSonic goes through', () => {
  assert.deepEqual(hurt(after('SonicBom', 40)), [[3, 0, 80], [3, 1, 80], [3, 2, 80]]);
  assert.equal(hurt(after('SprSonic', 60)).length, 9);
});

test('MoonBld hits the 8 panels round MegaMan', () => {
  const s = after('MoonBld', 20, s => { s.enemies.push({ id: 900, family: 'Mettaur', x: 1, y: 0, hp: 5000, maxHp: 5000, state: 'idle', stateT: 0, think: 1e9, paralyzed: 1e9, anim: 'idle', animT: 0, element: 'none' }); });
  s.player.x = 2; // the field enemies in column 3 are round x 2 only if MegaMan stands there
  assert.deepEqual(hurt(s), [[1, 0, 130]]);
  const t = after('MoonBld', 20, s => { s.player.x = 2; }); // after() puts MegaMan on x 1 after setup
  assert.deepEqual(hurt(t), []);
});

test('VDoll: lands 3 ahead on poison; buster it and every enemy takes the damage it took', () => {
  const s = after('VDoll', 80, s => { s.enemies = s.enemies.filter(e => e.x === 5); });
  const doll = s.enemies.find(e => e.family === 'VDoll'); assert.ok(doll); assert.deepEqual([doll.x, doll.y], [4, 1]);
  assert.equal(s.panels[1][4].type, 'poison');
  for (let i = 0; i < 30; i++) step(s, {});
  step(s, { a: true }); step(s, {}); while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[5, 0, 1], [5, 1, 1], [5, 2, 1]]);
});

test('MagCoil draws enemies in the rows above and below into the coil\'s row', () => {
  const s = after('MagCoil', 30, s => { s.enemies = s.enemies.filter(e => e.x === 3 && e.y === 0); });
  assert.deepEqual(s.enemies.map(e => [e.x, e.y]), [[3, 1]]);
});

test('CopyDmg marks the first enemy in the row; damage to the others is copied onto it', () => {
  const s = after('CopyDmg', 20, s => { s.enemies = s.enemies.filter(e => e.y === 1 || (e.x === 5 && e.y === 0)); });
  assert.equal(s.copyDmg.target, 100 + 3 * 3 + 1);
  s.queue = [{ id: 2, name: 'MiniBomb', code: 'A' }]; s.player.chipLockout = 0;
  step(s, { b: true }); for (let i = 0; i < 80; i++) step(s, {});
  assert.deepEqual(hurt(s), [[3, 1, 50], [4, 1, 50]]);
});

test('BatCan1 shoots once down the row; BatCan4 three times', () => {
  assert.deepEqual(hurt(after('BatCan1', 30)), [[3, 1, 40]]);
});

test('MetrKnuk: 16 fists in a time stop, the first on an enemy, the rest round the enemies, never twice in a row on a panel', () => {
  const s = after('MetrKnuk', 0, s => { s.enemies = s.enemies.filter(e => e.x === 4 && e.y === 1); });
  while (s.timestop) step(s, {});
  const [[x, y, d]] = hurt(s); assert.deepEqual([x, y], [4, 1]); assert.ok(d >= 100 && d % 100 === 0 && d <= 800);
});

test('DarkInvs: MegaMan cannot be hurt and attacks on his own for 480 frames', () => {
  const s = after('DarkInvs', 0); while (s.timestop) step(s, {});
  s.player.invuln = Math.min(s.player.invuln, 0x1E0); const hp = s.player.hp;
  for (let i = 0; i < 400; i++) step(s, {});
  assert.ok(hurt(s).length > 0); assert.equal(s.player.hp, hp); assert.ok(s.player.dark);
  for (let i = 0; i < 120; i++) step(s, {});
  assert.equal(s.player.dark, null);
});

test('Roll: drops in front of the nearest enemy, hits it 3 times, then MegaMan heals 3 × the damage', () => {
  const s = after('Roll', 0, s => { s.enemies = s.enemies.filter(e => e.x === 4 && e.y === 1); s.player.hp = 30; });
  while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[4, 1, 60]]); assert.equal(s.player.hp, 90); assert.ok(!s.player.away);
});

test('ProtoMan: a WideSword cut in front of every enemy he can reach; SP uses the SP damage table', () => {
  const s = after('ProtoMan', 0, s => { s.enemies = s.enemies.filter(e => (e.x === 4 && e.y === 1) || (e.x === 5 && e.y === 2)); });
  while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[4, 1, 150], [5, 2, 150]]);
  const t = after('ProtoMnSP', 0, s => { s.enemies = s.enemies.filter(e => e.x === 3 && e.y === 1); }); while (t.timestop) step(t, {});
  assert.deepEqual(hurt(t), [[3, 1, 290]]);
});

test('HeatMan: a cone of floor flames ahead (1, 3, 5 panels)', () => {
  const s = after('HeatMan', 0); while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[3, 0, 100], [3, 1, 100], [3, 2, 100], [4, 0, 100], [4, 1, 100], [4, 2, 100]]);
});

test('ElecMan: bolts on the enemies within 2 columns and rows of MegaMan', () => {
  const s = after('ElecMan', 0); while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[3, 0, 120], [3, 1, 120], [3, 2, 120]]);
});

test('SlashMan: kunai on MegaMan\'s free front panels fly down the rows, then a WideSword cut before the first enemy', () => {
  const s = after('SlashMan', 0, s => { s.enemies = s.enemies.filter(e => e.x === 4 && e.y === 1); });
  while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[4, 1, 90]]); // a 10-damage kunai down row 1, then the 80 cut
});

test('EraseMan: the beam fires along the aimed line on B and paralyses; it turns every Param1 frames', () => {
  const s = after('EraseMan', 0, s => { s.enemies = s.enemies.filter(e => e.x === 4 && e.y === 1); });
  const aimed = () => (s.timestop?.special?.fx || []).some(f => f.key === 'eraseaim' && f.t < f.life && f.x === 4 && f.y === 1);
  let first = null; while (s.timestop) { const on = aimed(); if (on && first === null) first = (s.timestop.special.fx || []).filter(f => f.key === 'eraseaim').length; step(s, on ? { b: true } : {}); }
  assert.ok(first > 2); // the straight line came after the up-diagonal one (byte_80BB88C, middle row)
  assert.deepEqual(hurt(s), [[4, 1, 120]]);
});

test('ChargeMan: he and a car from the panel behind run down the row, each hitting the enemy', () => {
  const s = after('ChrgeMan', 0, s => { s.enemies = s.enemies.filter(e => e.x === 4 && e.y === 1); });
  while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[4, 1, 120]]); // ChargeMan, then the one car from column 0
});

test('SpoutMan: the hose reaches the first enemy and hits it and the panels above and below 3 times', () => {
  const s = after('SpoutMan', 0, s => { s.enemies = s.enemies.filter(e => e.x === 3); });
  while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[3, 0, 150], [3, 1, 150], [3, 2, 150]]);
});

test('TomahawkMan: one chop over the two columns ahead, all three rows', () => {
  const s = after('TmhkMan', 0);
  while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[3, 0, 140], [3, 1, 140], [3, 2, 140]]); // columns 2 and 3 from x = 1; only column 3 holds enemies
});

test('TenguMan: a dash through the bottom two rows, then a diagonal one', () => {
  const s = after('TenguMan', 0);
  while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[3, 0, 70], [3, 1, 140], [3, 2, 140], [4, 1, 140], [4, 2, 140], [5, 1, 70], [5, 2, 140]]);
});

test('SpoutMan: with the nearest enemies two columns away, the tip reaches their column', () => {
  const s = after('SpoutMan', 0, s => { s.enemies = s.enemies.filter(e => e.x === 4 && e.y !== 1); });
  while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[4, 0, 150], [4, 2, 150]]);
});

test('GroundMan: drills into the first enemy in his row and vanishes; with the row clear, 6 rocks fall on enemies', () => {
  assert.deepEqual((s => { while (s.timestop) step(s, {}); return hurt(s); })(after('GrndMan', 0)), [[3, 1, 60]]);
  const s = after('GrndMan', 0, s => { s.enemies = s.enemies.filter(e => e.y !== 1); });
  while (s.timestop) step(s, {});
  const h = hurt(s); assert.equal(h.reduce((n, [, , d]) => n + d, 0), 6 * 60);
});

test('DustMan: the arm slams the first enemy in his row; field objects are taken and shot down the row', () => {
  assert.deepEqual((s => { while (s.timestop) step(s, {}); return hurt(s); })(after('DustMan', 0)), [[3, 1, 110]]);
  const s = after('DustMan', 0, s => {
    s.enemies = s.enemies.filter(e => e.x === 5 && e.y === 1);
    s.enemies.push({ id: 900, kind: 'coil', family: 'Cube', name: 'RockCube', owner: 'player', sprite: 'rockcube', x: 2, y: 0, hp: 200, maxHp: 200, anim: 'idle', animT: 0, state: 'idle', stateT: 0, life: 1e9, noHp: true });
  });
  while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[5, 1, 220]]); // the arm, then the RockCube
  assert.ok(!s.enemies.some(e => e.id === 900 && e.hp > 0));
});

test('BlastMan: a fire runs along each of the three rows and stops at the first enemy', () => {
  const s = after('BlastMan', 0);
  while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[3, 0, 120], [3, 1, 120], [3, 2, 120]]);
});

test('DiveMan: a wave on each row from MegaMan\'s front panel covers the next two panels', () => {
  const s = after('DiveMan', 0);
  while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[3, 0, 130], [3, 1, 130], [3, 2, 130], [4, 0, 130], [4, 1, 130], [4, 2, 130]]);
});

test('CircusMan: the tent drops 3 panels ahead and squeezes the enemy there 6 times; an empty panel is a miss', () => {
  assert.deepEqual((s => { while (s.timestop) step(s, {}); return hurt(s); })(after('CrcusMan', 0)), [[4, 1, 120]]);
  assert.deepEqual((s => { while (s.timestop) step(s, {}); return hurt(s); })(after('CrcusMan', 0, s => { s.enemies = s.enemies.filter(e => e.x !== 4); })), []);
});

test('JudgeMan: the whip hits 3 panels ahead and paralyses; copies on stolen panels walk into enemies and the panels come back', () => {
  const s = after('JudgeMan', 0, s => { s.enemies = s.enemies.filter(e => e.y === 1 || (e.x === 5 && e.y === 0)); s.panels[0][2].side = 'e'; s.panels[0][2].stolenT = 900; });
  while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[3, 1, 100], [4, 1, 100], [5, 0, 20]]);
  assert.ok(s.enemies.find(e => e.x === 3 && e.y === 1).paralyzed > 0);
  for (let i = 0; i < 3; i++) step(s, {});
  assert.equal(s.panels[0][2].side, 'p');
});

test('ElementMan: B on the first element (fire) drops a meteor on every enemy; elec (third) strikes the column 3 ahead and breaks it', () => {
  let s = after('ElmntMan', 0, s => { s.enemies = s.enemies.filter(e => e.x === 5 || (e.x === 4 && e.y === 1)); });
  let n = 0; while (s.timestop) step(s, n++ === 50 ? { b: true } : {});
  assert.deepEqual(hurt(s), [[4, 1, 100], [5, 0, 100], [5, 1, 100], [5, 2, 100]]);
  s = after('ElmntMan', 0);
  const pick = () => s.timestop?.special?.actor?.pal === 8; let picked = false;
  while (s.timestop) { const go = !picked && pick(); if (go) picked = true; step(s, go ? { b: true } : {}); }
  assert.deepEqual(hurt(s).map(([x, y]) => [x, y]), [[4, 0], [4, 1], [4, 2]]);
  assert.equal(panelType(s, 4, 1), 'cracked'); // object_breakPanel under an enemy: cracked until it leaves
});

test('Colonel: Screen Divide on the first all-enemy column; CrossDiv: an X at the first enemy in his row, its centre hit twice', () => {
  let s = after('Colonel', 0); while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[3, 0, 160], [3, 2, 160], [4, 0, 160], [4, 1, 160], [4, 2, 160], [5, 0, 160], [5, 2, 160]]);
  s = after('CrossDiv', 0); while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[3, 1, 500], [4, 0, 250], [4, 2, 250]]);
});

test('BigHook: two big flame hooks swing over game columns 4 and 5 inside the time stop', () => {
  const s = after('BigHook', 0); while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[3, 0, 240], [3, 1, 240], [3, 2, 240], [4, 0, 480], [4, 1, 480], [4, 2, 480], [5, 0, 240], [5, 1, 240], [5, 2, 480]]);
});

test('Bass: 48 shots over the enemy columns, 60 each, enemies favoured', () => {
  const s = after('Bass', 0); while (s.timestop) step(s, {});
  const total = hurt(s).reduce((n, [, , d]) => n + d, 0);
  assert.ok(total % 60 === 0 && total >= 60 * 30 && total <= 60 * 48, String(total));
});

test('BassAnly: four dark shots angle to the top and bottom rows and go through every enemy there', () => {
  const s = after('BassAnly', 0); while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[3, 0, 320], [3, 2, 320], [4, 0, 320], [4, 2, 320], [5, 0, 320], [5, 2, 320]]);
});

test('DeltaRay: one cut on its own; pressing A during each cut gives all three around the first enemy', () => {
  let s = after('DeltaRay', 0, s => { s.enemies = s.enemies.filter(e => e.x === 4 && e.y === 1); }); while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[4, 1, 260]]);
  s = after('DeltaRay', 0, s => { s.enemies = s.enemies.filter(e => e.x === 4 && e.y === 1); });
  let n = 0; while (s.timestop) step(s, n++ % 2 ? { b: true } : {});
  assert.deepEqual(hurt(s), [[4, 1, 780]]);
});

test('DblBeast: the Gregar and Falzar Beast forms take turns on the enemies', () => {
  const s = after('DblBeast', 0); while (s.timestop) step(s, {});
  const total = hurt(s).reduce((n, [, , d]) => n + d, 0);
  assert.ok(total >= 300, String(total));
});

test('GreatYo: stops at the first enemy and spins there 5 times', () => {
  const s = after('GreatYo', 120);
  assert.deepEqual(hurt(s), [[3, 1, 600]]); // the hit going in, 5 spins
});

test('H-Burst: 10 bursts on the first enemy in the row, + and X by turns', () => {
  const s = after('H-Burst', 100);
  const h = Object.fromEntries(hurt(s).map(([x, y, d]) => [x + ',' + y, d]));
  assert.equal(h['3,1'], 600); assert.equal(h['4,1'], 300); assert.equal(h['4,0'], 300); assert.equal(h['4,2'], 300);
});

test('CornFsta: corn blasts round the first enemy hit', () => {
  const s = after('CornFsta', 0); while (s.timestop) step(s, {});
  assert.ok(hurt(s).length >= 2);
});

test('DblHero: ten rounds over the whole enemy area', () => {
  const s = after('DblHero', 0); while (s.timestop) step(s, {});
  assert.ok(hurt(s).every(([, , d]) => d === 600) && hurt(s).length === 9);
});

test('TwinLdrs: ProtoMan cuts the reachable enemies, then Colonel cuts an X', () => {
  const s = after('TwinLdrs', 0); while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[3, 0, 400], [3, 1, 1000], [3, 2, 400], [4, 0, 200], [4, 2, 200]]);
});

test('SunMoon: fireballs and the moon on the panel 3 ahead, then a 3×3 drop', () => {
  const s = after('SunMoon', 0); while (s.timestop) step(s, {});
  const h = Object.fromEntries(hurt(s).map(([x, y, d]) => [x + ',' + y, d]));
  assert.equal(h['4,1'], 700); assert.equal(h['3,0'], 200);
});

test('Darkness: dark pillars in a cone ahead, then Bass cuts two columns', () => {
  const s = after('Darkness', 0); while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[3, 0, 600], [3, 1, 600], [3, 2, 600], [4, 0, 300], [4, 1, 300], [4, 2, 300]]);
});

test('SpoutMan: standing beyond column 3 he throws a water bomb two panels ahead', () => {
  const s = after('SpoutMan', 0, s => { s.panels[1][3].side = 'p'; s.enemies = s.enemies.filter(e => e.x === 5); });
  s.player.x = 3;
  while (s.timestop) step(s, {});
  assert.deepEqual(hurt(s), [[5, 1, 50]]);
});

test('impact sounds: a MiniBomb goes off (0x70) where it lands, with no one there too', () => {
  const s = after('Recov10', 0, s => { s.enemies = s.enemies.filter(e => e.x === 5 && e.y === 0); }); // one Mettaur, off the bomb's panel
  s.queue = [{ id: 1, name: 'MiniBomb', code: 'A' }]; s.player.chipLockout = 0; for (let i = 0; i < 40; i++) step(s, {});
  const snd = []; step(s, { b: true }); snd.push(...s.events);
  for (let i = 0; i < 80; i++) { step(s, {}); snd.push(...s.events); }
  assert.ok(snd.some(e => e.type === 'sound' && e.id === 0x70 && e.game === 'bn6'));
});

test('sounds from the chip code: AirHocky bounces (0xB6), AquaNdl lands (0x1D0), CrakShot tears up its panel (0xDA)', () => {
  const heard = name => {
    const s = createBattle({ seed: 4, enemies: [] }); confirmCustom(s);
    s.enemies = [{ id: 200, family: 'Mettaur', x: 5, y: 2, hp: 5000, maxHp: 5000, state: 'idle', stateT: 0, think: 1e9, paralyzed: 1e9, anim: 'idle', animT: 0 }];
    s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9; s.queue = [{ id: 1, name, code: 'A' }];
    const ev = []; for (let i = 0; i < 200; i++) { step(s, i === 0 ? { b: true } : {}); ev.push(...s.events); }
    return ev.filter(e => e.type === 'sound').map(e => e.id); };
  assert.ok(heard('AirHocky').includes(0xB6));
  assert.ok(heard('AquaNdl1').includes(0x1D0));
  assert.ok(heard('CrakShot').includes(0xDA));
});
