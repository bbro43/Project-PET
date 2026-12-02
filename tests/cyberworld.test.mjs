import { test } from 'node:test';
import assert from 'node:assert/strict';
import { directionOf, stepWorld } from '../src/ui/cyberworld.mjs';
import { OW_MOVE } from '../src/rom/overworld.mjs';

test('cyberworld: 8-way D-pad, walk / run steps from the game\'s table, walls stop MegaMan', () => {
  assert.equal(directionOf(new Set(['up'])), 0);
  assert.equal(directionOf(new Set(['down', 'right'])), 3);
  assert.equal(directionOf(new Set(['up', 'left'])), 7);
  assert.equal(directionOf(new Set(['up', 'down'])), null);
  const map = { walkable: (x, y) => x >= -8 && x < 8 && y >= -8 && y < 8 };
  const w = { map, x: 0, y: 0, dir: 4, anim: 4, frame: 0, frameT: 0, frameTicks: 4, t: 0 };
  stepWorld(w, new Set(['up'])); assert.deepEqual([w.x, w.y, w.anim], [1, -1, OW_MOVE.walk[0][0]]);
  stepWorld(w, new Set(['up', 'b'])); assert.deepEqual([w.x, w.y, w.anim], [3, -3, OW_MOVE.run[0][0]]);
  for (let i = 0; i < 20; i++) stepWorld(w, new Set(['up']));
  assert.ok(w.x < 8 && w.y >= -8, 'stopped at the wall');
  stepWorld(w, new Set()); assert.equal(w.anim, 0, 'stands facing up');
});

test('cyberworld: Central Area 1 has its own random encounters from the game', async () => {
  const { mapEncounters } = await import('../src/ui/cyberworld.mjs');
  const L = mapEncounters(0x90, 0);
  assert.ok(L.length > 20);
  assert.ok(L.every(E => E.area === 'Central Area' && E.enemies.every(e => e[2] >= 4)));
});
