import assert from 'node:assert/strict';
import { test } from 'node:test';
import ENC from '../data/bn6-encounters.mjs';
import { createBattle, step, confirmCustom, placeEncounterObjects } from '../src/battle/engine.mjs';

test('BN6 encounter rocks and cubes (off_80073A0) are placed and can be broken', () => {
  const E = ENC.encounters.find(E => E.objects?.some(o => o[0] === 'rock'));
  assert.ok(E, 'an encounter with a rock');
  const s = createBattle({ seed: 1, enemies: E.enemies.map(([f, v, x, y]) => [f, v, x - 1, y - 1]), navi: { flags: new Set() } }); confirmCustom(s);
  placeEncounterObjects(s, E.objects);
  const objs = s.enemies.filter(o => o.encounterObj);
  assert.equal(objs.length, E.objects.length);
  placeEncounterObjects(s, []); assert.equal(s.enemies.filter(o => o.encounterObj).length, 0); // the next wave clears them
});
