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
