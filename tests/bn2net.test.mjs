import test from 'node:test';
import assert from 'node:assert/strict';
import ENC2 from '../data/bn2-encounters.mjs';
import NET from '../data/cyberworld-net.mjs';
import NAVIS from '../data/cyberworld-navis.mjs';
import { encounterPool } from '../src/ui/net.mjs';
import { PLAYABLE_FAMILIES } from '../src/battle/viruses.mjs';

test('BN2 encounters: playable families, weights out of 256, no squares', () => {
  assert.ok(ENC2.encounters.length > 50);
  for (const E of ENC2.encounters) {
    assert.ok(E.weight > 0 && E.weight <= 256);
    for (const [f, v, x, y] of E.enemies) { assert.ok(PLAYABLE_FAMILIES.includes(f), f); assert.ok(x >= 1 && x <= 6 && y >= 1 && y <= 3); }
    for (const [g, m] of E.maps) assert.ok(!(g === 0x90 && m === 3) && !(g === 0x91 && m === 2), 'a square has no battles');
  }
  assert.ok(encounterPool('bn2', 0x90, 0).length);
});

test('BN2 net: replaced maps, computers on the squares, Navi models on kept or replaced net maps', () => {
  assert.equal(NET.replace['bn2:94-0'], 'bn4:94-0'); assert.equal(NET.replace['bn2:93-0'], 'bn4:93-1');
  for (const c of NET.comps.filter(c => c.at.startsWith('bn2'))) assert.ok(['bn2:90-3', 'bn2:91-2'].includes(c.at));
  const bn2 = NAVIS.filter(e => e.game === 'bn2'); assert.equal(bn2.length, 9);
  for (const e of bn2) assert.ok(e.group >= 0x90, 'main net, not a computer');
});

test('BN1 net: Internet 1–16 and computers in the net, Navi models on the Internet, battles named from sprites or swapped', async () => {
  const ENC1 = (await import('../data/bn1-encounters.mjs')).default;
  assert.equal(NET.maps.bn1[0x90], 16);
  assert.ok(ENC1.encounters.length > 100);
  for (const E of ENC1.encounters) for (const [f] of E.enemies) assert.ok(PLAYABLE_FAMILIES.includes(f), f);
  const bn1 = NAVIS.filter(e => e.game === 'bn1'); assert.equal(bn1.length, 8);
  for (const e of bn1) assert.equal(e.group, 0x90);
  assert.ok(NET.comps.filter(c => c.at.startsWith('bn1')).length === 6);
});
