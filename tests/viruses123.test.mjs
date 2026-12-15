import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAYABLE_FAMILIES, createVirus } from '../src/battle/viruses.mjs';
import { BN123_VIRUS_FAMILIES } from '../src/battle/viruses123.mjs';
import ENC3 from '../data/bn3-encounters.mjs';
import ENC2 from '../data/bn2-encounters.mjs';
import ENC1 from '../data/bn1-encounters.mjs';

test('BN1-3 thin-spot families: twenty, playable, every version builds', () => {
  assert.deepEqual([...BN123_VIRUS_FAMILIES].sort(), ['Beetle', 'Bunny', 'CanDevil', 'Canodumb', 'Eleball', 'Fishy', 'Flappy', 'Handy', 'HardHead', 'MettFire', 'Mushy', 'Needler', 'Ratty', 'Scuttle', 'Slimer', 'Snapper', 'Sparky', 'Spooky', 'Totem', 'Yort']);
  for (const f of BN123_VIRUS_FAMILIES) { assert.ok(PLAYABLE_FAMILIES.includes(f)); const v = createVirus(f, 0, 5, 2); assert.ok(v.hp > 0 && v.name, f); }
  assert.equal(createVirus('Scuttle', 5, 5, 2).name, 'ScuttleΩ');
});

test('BN1-3 encounters: every enemy is a family and version the app can build', () => {
  for (const E of [...ENC3.encounters, ...ENC2.encounters, ...ENC1.encounters])
    for (const [f, v] of E.enemies) { const x = createVirus(f, v, 5, 2); assert.ok(x && x.name && x.hp > 0, `${f} ${v}`); }
  const used = new Set([...ENC3.encounters, ...ENC2.encounters, ...ENC1.encounters].flatMap(E => E.enemies.map(e => e[0])));
  for (const f of BN123_VIRUS_FAMILIES) assert.ok(used.has(f), f + ' appears on the net');
});

test('BN1-3 added ten: each one lands hits on a MegaMan who stands still', async () => {
  const m = await import('../src/battle/engine.mjs');
  for (const [f, v] of [['Bunny', 1], ['HardHead', 0], ['Mushy', 1], ['Yort', 1], ['Needler', 1], ['Eleball', 1], ['MettFire', 2], ['CanDevil', 1], ['Flappy', 2], ['Sparky', 1]]) {
    let best = 0;
    for (let seed = 1; seed <= 4 && !best; seed++) {
      const s = m.createBattle({ enemies: m.formation(f, v, 1), seed }); s.phase = 'battle'; s.player.hp = s.player.maxHp = 99999;
      for (let i = 0; i < 2400; i++) m.step(s, {});
      best = 99999 - s.player.hp;
    }
    assert.ok(best > 0, f + ' never hit');
  }
});

test('CanDevil: putting out its candle deletes it, and deleting it puts out the candle', async () => {
  const m = await import('../src/battle/engine.mjs');
  for (const which of ['candle', 'devil']) {
    const s = m.createBattle({ enemies: m.formation('CanDevil', 0, 1), seed: 2 }); s.phase = 'battle'; s.player.hp = s.player.maxHp = 99999;
    m.step(s, {}); const c = s.enemies.find(e => e.name === 'Candle'); assert.ok(c && c.x === 5 && c.hp === 50);
    (which === 'candle' ? c : s.enemies.find(e => e.family === 'CanDevil')).hp = 0;
    for (let i = 0; i < 60; i++) m.step(s, {});
    assert.equal(s.phase, 'win', which); assert.ok(!s.enemies.some(e => e.name === 'Candle' && e.hp > 0), which);
  }
});
