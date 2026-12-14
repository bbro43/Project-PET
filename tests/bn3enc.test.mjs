import test from 'node:test';
import assert from 'node:assert/strict';
import ENC3 from '../data/bn3-encounters.mjs';
import { encounterPool, pickEncounter } from '../src/ui/net.mjs';
import { PLAYABLE_FAMILIES } from '../src/battle/viruses.mjs';

test('BN3 encounters: playable families, board positions, no squares', () => {
  assert.ok(ENC3.encounters.length > 100);
  for (const E of ENC3.encounters) {
    assert.ok(E.weight > 0 && E.level > 0);
    for (const [f, v, x, y] of E.enemies) { assert.ok(PLAYABLE_FAMILIES.includes(f), f); assert.ok(v >= 0 && v <= 4); assert.ok(x >= 4 && x <= 6 && y >= 1 && y <= 3, `${f} ${x},${y}`); }
    for (const [g, m] of E.maps) assert.ok(!(g === 0x90 && m === 3) && !(g === 0x91 && m === 2) && !(g === 0x92 && m === 2) && !(g === 0x93 && m === 2) && !(g === 0x94 && m === 7), 'a square has no battles');
  }
});

test('BN3 maps and the maps that replaced BN3 ones draw BN3 battles', () => {
  const p = encounterPool('bn3', 0x92, 0); assert.ok(p.length && p[0].length);
  assert.ok(encounterPool('bn4', 0x94, 5).some(L => L.some(E => E.area.startsWith('BN3'))));
  const E = pickEncounter(p, () => 0.5); assert.ok(E && E.enemies.length);
});
