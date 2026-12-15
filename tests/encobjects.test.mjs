import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, step, placeEncounterObjects } from '../src/battle/engine.mjs';
import ENC from '../data/bn5-bn4-encounters.mjs';

const kinds = () => { const c = {}; for (const e of ENC.encounters) for (const o of e.objects || []) c[o[0]] = (c[o[0]] || 0) + 1; return c; };
const battle = kind => {
  const E = ENC.encounters.find(e => (e.objects || []).some(o => o[0] === kind));
  const s = createBattle({ enemies: E.enemies.map(([f, v, x, y]) => [f, v, x - 1, y - 1]), seed: 5 }); s.phase = 'battle';
  placeEncounterObjects(s, E.objects); return [s, E];
};

test('BN5 / BN4 encounters carry their rocks, MetalGears and winds', () => {
  const c = kinds(); assert.ok(c.rock > 100 && c.metalgear > 0 && c.wind > 0, JSON.stringify(c));
  for (const e of ENC.encounters) for (const o of e.objects || []) if (o[0] === 'rock') assert.equal(o[3], 100);
});

test('BN4 encounter rocks have 100 HP; a MetalGear on MegaMan\'s area is breakable and rolls', () => {
  const [s] = battle('rock'); assert.ok(s.enemies.some(e => e.name === 'rock' && e.hp === 100));
  const [g] = battle('metalgear'); const gear = g.enemies.find(e => e.name === 'MetalGear'); assert.ok(gear && gear.hp === 50);
  const x0 = gear.drawX; for (let i = 0; i < 120; i++) step(g, {}); assert.notEqual(gear.drawX, x0);
});

test('BN4 encounter Fan pulls MegaMan to the front of his area', () => {
  const [s, E] = battle('wind'); assert.ok(E.objects.some(o => o[0] === 'wind' && o[1] === 1 && o[2] === 1));
  s.player.x = 1; s.player.y = 1; for (let i = 0; i < 60; i++) step(s, {}); // the gust starts one panel behind the front, so column 0 is out of its reach
  assert.equal(s.player.x, 2);
});
