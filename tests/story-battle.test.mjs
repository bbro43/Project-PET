// Story battle rules (Checkpoint D1): noCustom and noChips act in the battle engine; ordinary battles are unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, step, confirmCustom, setKarma, DEFAULT_FOLDER } from '../src/battle/engine.mjs';

const run = (s, n, input = {}) => { for (let i = 0; i < n; i++) step(s, input); };
const mk = rules => createBattle({ mode: 'virus', enemies: [['Mettaur', 0, 4, 1]], seed: 7, folder: DEFAULT_FOLDER, intro: true, rules });

test('ordinary battle: hand drawn, Custom Screen first, the gauge fills and L reopens it', () => {
  const s = mk(null);
  assert.equal(s.phase, 'custom'); assert.ok(s.hand.length >= 5, 'initial draw');
  s.picked = [0]; confirmCustom(s); assert.equal(s.phase, 'battle'); assert.equal(s.queue.length, 1, 'the picked chip is queued');
  run(s, 600); assert.ok(s.gauge > 0, 'gauge fills');
  run(s, 1, { l: true }); assert.equal(s.phase, 'custom', 'L reopens the Custom Screen');
});

test('noCustom: no Custom Screen at the start, the gauge never fills, L never opens it', () => {
  const s = mk({ noCustom: true });
  assert.equal(s.phase, 'battle'); assert.ok(s.banner, 'BATTLE START! still shows');
  run(s, 1200); run(s, 5, { l: true });
  assert.equal(s.phase === 'custom', false); assert.equal(s.gauge, 0);
  assert.equal(s.queue.length, 0, 'nothing selected');
});

test('noChips: nothing drawn (no Dark Chips either), no chip can be used, the folder is untouched', () => {
  const folder = DEFAULT_FOLDER.map(c => [...c]), before = JSON.stringify(folder);
  const s = createBattle({ mode: 'virus', enemies: [['Mettaur', 0, 4, 1]], seed: 7, folder, intro: true, rules: { noChips: true } });
  setKarma(s, 400); // Evil karma would add dark slots to a hand
  assert.equal(s.hand.length, 0); assert.equal(s.draw.length, 0);
  s.picked = [0, 1]; confirmCustom(s); assert.equal(s.queue.length, 0); assert.equal(s.phase, 'battle');
  s.queue.push({ id: 0, name: 'Cannon', code: 'A', bonus: 0 }); // even a chip forced into the queue
  run(s, 200, { b: true }); run(s, 3);
  assert.equal(s.queue.length, 0); assert.equal(s.player.state === 'chip', false);
  run(s, 1200); run(s, 1, { l: true }); assert.equal(s.phase, 'custom', 'the Custom Screen still opens (noCustom is separate)'); assert.equal(s.hand.length, 0, 'still empty');
  assert.equal(JSON.stringify(folder), before);
});

test('noCustom + noChips (a tutorial): buster only, and the battle can still be won', () => {
  const s = mk({ noCustom: true, noChips: true });
  for (let i = 0; i < 4000 && s.phase !== 'win'; i++) step(s, { a: (i % 20) < 2, dir: null });
  assert.equal(s.phase, 'win'); assert.equal(s.hand.length, 0); assert.equal(s.gauge, 0);
});
