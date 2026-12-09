import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bustingLevel, netReward, deleteTime, S_RANK } from '../src/battle/busting.mjs';
import { createBattle, step, formation, confirmCustom } from '../src/battle/engine.mjs';
test('busting level: time, hits, moves, multi-deletes, counters', () => {
  assert.equal(bustingLevel({ t: 240, hits: 0, moves: 1, multi: 1, counters: 0 }), 9);
  assert.equal(bustingLevel({ t: 3000, hits: 5, moves: 20, multi: 1, counters: 0 }), 1);
  assert.equal(bustingLevel({ t: 240, hits: 0, moves: 0, multi: 3, counters: 2 }), S_RANK);
  assert.equal(bustingLevel({ t: 1500, hits: 1, moves: 9, multi: 1, counters: 0 }, true), 10);
  assert.deepEqual(netReward(7, 120, 500), { zenny: 50, heal: 105 });
  assert.equal(deleteTime(754), '0:12.56');
});
test('the battle keeps a tally for the busting level', () => {
  const s = createBattle({ enemies: formation('Mettaur', 0, 1), seed: 3, navi: { flags: new Set() } }); confirmCustom(s);
  for (let i = 0; i < 60; i++) step(s, {});
  assert.ok(s.tally && s.tally.t > 0 && s.tally.multi >= 1);
});
