import { test } from 'node:test';
import assert from 'node:assert/strict';
import { karmaAfter, karmaBand } from '../src/battle/karma.mjs';
import { createBattle, step, confirmCustom, formation } from '../src/battle/engine.mjs';
function arena(ex, ey) {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; p.invuln = 1e9; s.enemies = [e]; e.hp = 1000; e.ai = null; e.think = 1e9; e.paralyzed = 1e9; e.x = ex; e.y = ey; return s;
}
function use(s, name) { s.queue = [{ id: 990, name, code: '*' }]; step(s, { b: true }); for (let i = 0; i < 120; i++) step(s, {}); }

test('karma bands (BN4 0x800C052): 1000 Good, 500 Neutral, 470 Slightly Evil, below Evil', () => {
  assert.deepEqual([1000, 999, 500, 499, 470, 469, 0].map(karmaBand), ['good', 'neutral', 'neutral', 'slight', 'slight', 'evil', 'evil']);
});
test('karma after a battle (BN4 0x800F5BC)', () => {
  assert.equal(karmaAfter(500, { darkChip: true }), 480);
  assert.equal(karmaAfter(1000, { darkSoul: true }), 480);
  assert.equal(karmaAfter(480, { darkChip: true }), 476);
  assert.equal(karmaAfter(480, { darkSoul: true }), 470);
  assert.equal(karmaAfter(400, { darkChip: true }), 399);
  assert.equal(karmaAfter(0, { darkChip: true }), 0);
  assert.equal(karmaAfter(400), 401); assert.equal(karmaAfter(499), 500);
  assert.equal(karmaAfter(500), 500); assert.equal(karmaAfter(299), 299); // without the Patch Card stats it doesn't rise there
});
test('using a BN4 Dark Chip marks the battle', () => {
  const s = arena(4, 1); assert.ok(!s.darkChip); use(s, 'DarkBomb'); assert.equal(s.darkChip, true);
  const t = arena(4, 1); use(t, 'Cannon'); assert.ok(!t.darkChip);
});
test('DarkNeo forms only with Evil karma', async () => {
  const { programAdvance } = await import('../src/battle/engine.mjs');
  const pa = (k) => programAdvance([{ name: 'DrkLine', code: '*' }, { name: 'BugChain', code: '*' }, { name: 'Bass', code: 'X' }], k).map(c => c.name);
  assert.deepEqual(pa(500), ['DrkLine', 'BugChain', 'Bass']); assert.deepEqual(pa(470), ['DrkLine', 'BugChain', 'Bass']);
  assert.deepEqual(pa(469), ['DarkNeo']);
});
test('DarkNeo: 9 shots through the rows (ahead, above, below ×3) and Darkness Overload on the back two columns', () => {
  const s = arena(3, 1); const e = s.enemies[0];
  const b = { ...e, id: e.id + 50, x: 5, y: 0, hp: 5000 }; const c = { ...e, id: e.id + 60, x: 4, y: 2, hp: 5000 }; s.enemies.push(b, c); e.hp = 5000;
  s.queue = [{ id: 990, name: 'DarkNeo', code: '*' }]; step(s, { b: true }); for (let i = 0; i < 700; i++) step(s, {});
  assert.deepEqual([5000 - e.hp, 5000 - b.hp, 5000 - c.hp], [750, 1000, 1000]);
});
