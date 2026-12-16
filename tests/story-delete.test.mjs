import assert from 'node:assert/strict';
import { test } from 'node:test';

const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m }; };
import { newSave } from '../src/story/save.mjs';
const save = (slot, tag) => Object.assign(newSave({ slot, campaign: { id: 't', objective: null }, start: { area: 'a', x: 0, y: 0, z: 0, dir: 4 }, folder: [['Cannon', 'A']] }), { tag });

test('F31 Delete Save: only this campaign\'s slot (main, .bak, .tmp) goes; other slots, campaigns and keys stay', async () => {
  const ls = mem(); globalThis.localStorage = ls;
  const { writeSlot, deleteSlot, slotKey } = await import('../src/story/save.mjs');
  writeSlot(2, save(2, 'a1'), 'pet.main'); writeSlot(2, save(2, 'a2'), 'pet.main'); // makes a .bak
  writeSlot(3, save(3, 'b'), 'pet.main'); writeSlot(2, save(2, 'other'), 'pet.other'); ls.setItem('project-pet:prefs', 'p'); ls.setItem('pet.roms', 'r');
  ls.setItem(slotKey(2, 'pet.main') + '.tmp', 'half');
  const before = new Map(ls._m);
  assert.equal(deleteSlot(2, 'pet.main'), true);
  for (const s of ['', '.bak', '.tmp']) assert.equal(ls.getItem(slotKey(2, 'pet.main') + s), null);
  for (const [k, v] of before) if (!k.startsWith(slotKey(2, 'pet.main'))) assert.equal(ls.getItem(k), v, k);
});

test('F31: a session that began before the delete can\'t write the slot back; a new game or copy can', async () => {
  const ls = mem(); globalThis.localStorage = ls;
  const { writeSlot, deleteSlot, slotGen, bumpGen, copySlot, readSlot } = await import('../src/story/save.mjs');
  writeSlot(1, save(1, 'x'), 'pet.main'); const g = slotGen(1, 'pet.main');
  assert.equal(writeSlot(1, save(1, 'checkpoint'), 'pet.main', { gen: g }), true);
  deleteSlot(1, 'pet.main');
  assert.equal(writeSlot(1, save(1, 'stale'), 'pet.main', { gen: g }), false, 'the stale checkpoint is refused');
  assert.equal(readSlot(1, null, 'pet.main').state, 'empty');
  bumpGen(1, 'pet.main'); const g2 = slotGen(1, 'pet.main'); assert.equal(writeSlot(1, save(1, 'new'), 'pet.main', { gen: g2 }), true, 'a new game writes');
  writeSlot(4, save(4, 'src'), 'pet.main'); const g1 = slotGen(1, 'pet.main');
  assert.equal(copySlot(4, 1, 'pet.main'), true); assert.equal(writeSlot(1, save(1, 'stale2'), 'pet.main', { gen: g1 }), false, 'a copy over the slot ends the old session too');
});

test('F31: a failed write during delete leaves the slot exactly as it was', async () => {
  const ls = mem(); globalThis.localStorage = ls;
  const { writeSlot, deleteSlot, slotKey } = await import('../src/story/save.mjs');
  writeSlot(5, save(5, 'keep'), 'pet.main'); const before = ls.getItem(slotKey(5, 'pet.main'));
  const rm = ls.removeItem; let n = 0; ls.removeItem = k => { if (++n === 2) throw new Error('quota'); rm(k); };
  assert.equal(deleteSlot(5, 'pet.main'), false); ls.removeItem = rm;
  assert.equal(ls.getItem(slotKey(5, 'pet.main')), before);
});
