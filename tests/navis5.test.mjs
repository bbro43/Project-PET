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
