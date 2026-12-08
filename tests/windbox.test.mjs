import assert from 'node:assert/strict';
import { test } from 'node:test';
test('WindBox: a gust slides MegaMan all the way back (t3 0x49, owner report 7 Dec 2026)', async () => {
  const { createBattle, step, confirmCustom, formation } = await import('../src/battle/engine.mjs');
  const s = createBattle({ seed: 1, enemies: formation('WindBox', 0, 1), navi: { flags: new Set() } }); confirmCustom(s);
  s.player.invuln = 1e9; s.player.x = 2; s.player.y = 2; s.enemies[0].gustRow = 1; // the next gust takes the bottom row
  for (let i = 0; i < 13; i++) step(s, {});
  assert.equal(s.player.x, 0);
});
