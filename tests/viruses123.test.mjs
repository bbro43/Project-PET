import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAYABLE_FAMILIES, createVirus } from '../src/battle/viruses.mjs';
import { BN123_VIRUS_FAMILIES } from '../src/battle/viruses123.mjs';
import ENC3 from '../data/bn3-encounters.mjs';
import ENC2 from '../data/bn2-encounters.mjs';
import ENC1 from '../data/bn1-encounters.mjs';

test('BN1-3 thin-spot families: ten, playable, every version builds', () => {
  assert.deepEqual([...BN123_VIRUS_FAMILIES].sort(), ['Beetle', 'Canodumb', 'Fishy', 'Handy', 'Ratty', 'Scuttle', 'Slimer', 'Snapper', 'Spooky', 'Totem']);
  for (const f of BN123_VIRUS_FAMILIES) { assert.ok(PLAYABLE_FAMILIES.includes(f)); const v = createVirus(f, 0, 5, 2); assert.ok(v.hp > 0 && v.name, f); }
  assert.equal(createVirus('Scuttle', 5, 5, 2).name, 'ScuttleΩ');
});

test('BN1-3 encounters: every enemy is a family and version the app can build', () => {
  for (const E of [...ENC3.encounters, ...ENC2.encounters, ...ENC1.encounters])
    for (const [f, v] of E.enemies) { const x = createVirus(f, v, 5, 2); assert.ok(x && x.name && x.hp > 0, `${f} ${v}`); }
  const used = new Set([...ENC3.encounters, ...ENC2.encounters, ...ENC1.encounters].flatMap(E => E.enemies.map(e => e[0])));
  for (const f of BN123_VIRUS_FAMILIES) assert.ok(used.has(f), f + ' appears on the net');
});
