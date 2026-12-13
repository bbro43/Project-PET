import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBattle, step, naviBattle } from '../src/battle/engine.mjs';
import BN2 from '../data/bn2-navis.mjs';

test('BN2 Navi data: the 9 BN2-only bosses with the ROM\'s HP and elements (V2 / V3)', () => {
  assert.deepEqual(Object.keys(BN2.navis), ['AirMan', 'QuickMan', 'CutMan', 'FreezeMan', 'Gospel', 'SnakeMan', 'GateMan', 'PlanetMan', 'PharaohMan']);
  assert.deepEqual(BN2.navis.AirMan.variants.map(v => v.hp), [300, 500, 700]);
  assert.deepEqual(BN2.navis.FreezeMan.variants.map(v => [v.name, v.element]), [['FreezeMan', 'aqua'], ['FreezeMan V2', 'aqua'], ['FreezeMan V3', 'aqua']]);
});

test('BN2 AirMan: warps, tornadoes from his back column, fan shots that push, whirlwinds at the end of MegaMan\'s row', () => {
  for (const v of [0, 2]) {
    const t = createBattle({ mode: 'navi', enemies: naviBattle('AirMan', v), seed: 21 }); t.phase = 'battle';
    const e = t.enemies[0]; const seen = new Set(), keys = new Set(); t.player.hp = t.player.maxHp = 1e8;
    for (let i = 0; i < 12000; i++) { if (i === 6000) e.hp = Math.floor(e.maxHp / 3); step(t, {}); seen.add(e.state); t.player.invuln = 0; for (const h of t.hazards) if (h.draw) keys.add(h.draw.key); if (t.player.x === 0 && i % 500 === 0) t.player.x = 2; }
    for (const st of ['tornado2', 'fan2', 'whirl']) assert.ok(seen.has(st), v + ' ' + st);
    for (const k of ['bn2tornado', 'bn2ball', 'bn2whirl']) assert.ok(keys.has(k), k);
    assert.ok(t.player.hp < t.player.maxHp);
  }
});
