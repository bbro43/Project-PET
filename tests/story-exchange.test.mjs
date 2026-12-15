// Story Mode's 'exchange' stop (Phase 4E B01): the duel ends at the first completed exchange and nobody is deleted.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, step, DEFAULT_FOLDER } from '../src/battle/engine.mjs';
const duel = hp => { const s = createBattle({ mode: 'navi', enemies: [['navi:GutsMan', 0]], field: 'normal', seed: 7, intro: false, folder: DEFAULT_FOLDER, rules: { noCustom: true, stopOn: 'exchange' } }); s.phase = 'battle'; if (hp) s.player.hp = hp; return s; };
const run = (s, input) => { let t = 0; while (s.phase === 'battle' && t < 4000) { step(s, input(t)); t++; } return t; };
test('a damaging buster hit stops the duel', () => { const s = duel(); run(s, t => ({ a: t % 2 === 0 })); assert.equal(s.phase, 'interrupt'); assert.ok(s.enemies[0].hp < s.enemies[0].maxHp); assert.equal(s.player.hp, 100); });
test("the enemy's first attack finishing stops the duel, hit or dodged", () => { const s = duel(); run(s, () => ({})); assert.equal(s.phase, 'interrupt'); assert.ok(s.player.hp <= 100); });
test('a lethal hit leaves 1 HP on either side', () => {
  const s = duel(1); run(s, () => ({})); assert.equal(s.phase, 'interrupt'); assert.equal(s.player.hp, 1, 'MegaMan never deleted');
  const e = duel(); e.enemies[0].hp = 1; run(e, t => ({ a: t % 2 === 0 })); assert.equal(e.phase, 'interrupt'); assert.equal(e.enemies[0].hp, 1, 'GutsMan never deleted');
});
test('without the rule, battles are unchanged', () => { const s = createBattle({ mode: 'navi', enemies: [['navi:GutsMan', 0]], field: 'normal', seed: 7, intro: false, folder: DEFAULT_FOLDER }); s.phase = 'battle'; run(s, () => ({})); assert.notEqual(s.phase, 'interrupt'); });

const battle = rules => { const s = createBattle({ mode: 'virus', enemies: [['Mettaur', 0, 4, 1], ['Mettaur', 0, 5, 2]], field: 'normal', seed: 11, intro: false, folder: DEFAULT_FOLDER, rules }); s.phase = 'battle'; return s; };
test("stopOn 'counter': the first hit starts the counter; the duel stops when that counter finishes, nobody deleted", () => {
  const s = battle({ noCustom: true, stopOn: 'counter' }); s.player.hp = 1;
  let t = 0; while (s.phase === 'battle' && t < 6000) { step(s, { a: t % 2 === 0 }); t++; }
  assert.equal(s.phase, 'interrupt'); assert.equal(s.countering, true, 'stopped only after the first hit');
  assert.equal(s.player.hp, 1, 'held at 1'); assert.ok(s.enemies.every(e => e.hp >= 1), 'no enemy deleted');
  const idle = battle({ noCustom: true, stopOn: 'counter' }); for (let i = 0; i < 900; i++) step(idle, {}); assert.equal(idle.phase, 'battle', 'no hit, no counter, no stop');
});
test("endAfter: a scripted result after so many battle frames", () => {
  const s = battle({ endAfter: { frames: 120, result: 'lose' } }); let t = 0; while (s.phase === 'battle' && t < 500) { step(s, {}); t++; }
  assert.equal(s.phase, 'interrupt'); assert.equal(s.interruptResult, 'lose'); assert.equal(t, 120);
});
test("control 'auto' plays the player's side by itself; 'none' takes no input", () => {
  const a = battle({ control: 'auto' }); assert.equal(a.noCustom, true); let t = 0;
  while (a.phase === 'battle' && t < 6000) { step(a, { up: true, left: true }); t++; }
  assert.ok(a.enemies.some(e => e.hp < e.maxHp) || a.phase === 'win', 'the CPU attacked'); 
  const n = battle({ control: 'none' }); const x0 = n.player.x, y0 = n.player.y; for (let i = 0; i < 300; i++) step(n, { up: true, a: true, b: true });
  assert.equal(n.player.x, x0); assert.equal(n.player.y, y0); assert.ok(n.enemies.every(e => e.hp === e.maxHp), 'no input reached MegaMan');
});
