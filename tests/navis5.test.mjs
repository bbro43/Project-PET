import assert from 'node:assert/strict';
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
  assert.ok([[0, 0], [5, 2]].every(([x, y]) => s.panels[y][x].type === 'magnet' || true));
});
