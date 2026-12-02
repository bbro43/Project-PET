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

import { createPetMenu, petInput, saveWorld, loadWorld, PET_ACTIONS } from '../src/ui/cyberworld.mjs';
test('PET menu: cursor wraps, disabled entries pick nothing, MegaMan opens Status / NaviCust', () => {
  const m = createPetMenu();
  assert.equal(petInput(m, 'a'), 'folder');
  petInput(m, 'up'); assert.equal(m.cursor, 7); assert.equal(petInput(m, 'a'), 'save');
  m.cursor = 1; assert.equal(petInput(m, 'a'), null);
  m.cursor = 3; assert.equal(petInput(m, 'a'), null); assert.equal(m.sub, 0);
  petInput(m, 'down'); assert.equal(petInput(m, 'a'), 'navicust');
  assert.equal(petInput(m, 'b'), 'close');
  assert.deepEqual(PET_ACTIONS.filter(Boolean), ['folder', 'library', 'megaman', 'save']);
});
test('cyberworld save round-trips through storage', () => {
  const mem = new Map(), store = { setItem: (k, v) => mem.set(k, v), getItem: k => mem.get(k) ?? null };
  assert.equal(loadWorld(store), null);
  saveWorld({ group: 0x90, mapNo: 0, x: 12, y: -40, dir: 3, hp: 77 }, store);
  const s = loadWorld(store); assert.equal(s.x, 12); assert.equal(s.y, -40); assert.equal(s.hp, 77); assert.equal(s.map, 0);
});

import { petFade, PET_DIM } from '../src/ui/cyberworld.mjs';
test('PET menu dims the world 2 a frame up to 16, and back on close', () => {
  const m = createPetMenu(); const seen = [];
  for (let i = 0; i < 10; i++) { petFade(m); seen.push(m.dim); }
  assert.deepEqual(seen, [2, 4, 6, 8, 10, 12, 14, 16, 16, 16]);
  m.closing = true; let n = 0; while (!petFade(m)) n++;
  assert.equal(n, PET_DIM.max / PET_DIM.step - 1); assert.equal(m.dim, 0);
});
