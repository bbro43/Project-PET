// Story engine 1.8 (Phase 4I Chapter 2): the `bought` condition — a merchant's line changes once something from that
// merchant was bought in this slot (the park kiosk's "That was my last one."). Per-slot stock records, nothing else.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { holds } from '../src/story/script.mjs';
import { ENGINE_API, CAPABILITIES } from '../src/story/package.mjs';

const slot = shops => ({ flags: { story: [], mission: [] }, shops });

test('1.8: bought holds only after a purchase from that merchant in this slot', () => {
  assert.equal(holds({ bought: 'main.shop.kiosk' }, slot(undefined)), false);
  assert.equal(holds({ bought: 'main.shop.kiosk' }, slot({})), false);
  assert.equal(holds({ bought: 'main.shop.kiosk' }, slot({ 'main.shop.kiosk': { 0: 0 } })), false);
  assert.equal(holds({ bought: 'main.shop.kiosk' }, slot({ 'main.shop.other': { 0: 1 } })), false);
  assert.equal(holds({ bought: 'main.shop.kiosk' }, slot({ 'main.shop.kiosk': { 0: 1 } })), true);
  assert.equal(holds({ not: { bought: 'main.shop.kiosk' } }, slot({ 'main.shop.kiosk': { 0: 1 } })), false);
});
test('1.8: the engine says so', () => {
  assert.ok(parseInt(ENGINE_API.split('.')[1]) >= 8); assert.ok(CAPABILITIES.has('cond.bought'));
});

// Story engine 1.8 (Phase 4I B05): under 'counter' the player can lose normally before landing a hit (the campaign retries
// the battle as the guest); once the first hit lands, neither side can be deleted until the counter finishes.
import { createBattle, step, DEFAULT_FOLDER } from '../src/battle/engine.mjs';
test("1.8 counter: a lethal enemy hit before the player's first hit is a normal loss", () => {
  const s = createBattle({ mode: 'virus', enemies: [['Mettaur', 0, 4, 1], ['Mettaur', 0, 5, 2]], field: 'normal', seed: 11, intro: false, folder: DEFAULT_FOLDER, rules: { noCustom: true, stopOn: 'counter' } });
  s.phase = 'battle'; s.player.hp = 1;
  let t = 0; while (s.phase === 'battle' && t < 6000) { step(s, {}); t++; }
  assert.notEqual(s.phase, 'interrupt'); assert.equal(s.countering, undefined); assert.equal(s.player.hp, 0);
});
test("1.8 counter: a first hit on a guard already at 1 HP still starts the counter (lethal opening)", () => {
  const s = createBattle({ mode: 'virus', enemies: [['Mettaur', 0, 4, 1], ['Mettaur', 0, 5, 2]], field: 'normal', seed: 11, intro: false, folder: DEFAULT_FOLDER, rules: { noCustom: true, stopOn: 'counter' } });
  s.phase = 'battle'; for (const e of s.enemies) e.hp = 1;
  let t = 0; while (s.phase === 'battle' && t < 6000) { step(s, { a: t % 2 === 0 }); t++; }
  assert.equal(s.phase, 'interrupt'); assert.equal(s.countering, true); assert.ok(s.enemies.every(e => e.hp === 1), 'nobody deleted');
});
