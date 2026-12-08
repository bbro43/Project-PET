import { test } from 'node:test';
import assert from 'node:assert/strict';
import { warpDest } from '../src/ui/cyberworld.mjs';
test('a walk-off link back into its own map stays closed (BN6 Central Area 1 trigger 6)', () => {
  const warps = [{ group: 0x90, map: 0, type: 0, dir: 5, x: 424, y: -116, z: 0 }, { group: 0x90, map: 0, type: 12, dir: 7, x: 84, y: -148, z: 0 }];
  const ow = { warps: () => warps, map: () => ({}) }, w = { group: 0x90, mapNo: 0 };
  assert.equal(warpDest(w, ow, 1), null);
  assert.ok(warpDest(w, ow, 2)); // in-map teleporters still work
});
