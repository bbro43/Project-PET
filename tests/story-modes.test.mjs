// Story engine 1.15: the rescue and hold-out battles, a boss's own strength, films and look-outs (synthetic data only).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, naviBattle, step, hitEnemyForTest as hitEnemy, hitPlayer } from '../src/battle/engine.mjs';
import { RESCUE, DEFEND } from '../src/battle/storymodes.mjs';
import { FILMS2 } from '../src/story/films2.mjs';
import { FILMS, FILM_NAMES } from '../src/story/films.mjs';

const make = (navi, rules) => { const s = createBattle({ mode: 'navi', enemies: naviBattle(navi, 0), seed: 5, rules }); s.phase = 'battle'; return s; };
const until = (s, f, n = 6000, each = () => {}) => { for (let i = 0; i < n; i++) { if (s.phase === 'custom') s.phase = 'battle'; if (f(s)) return true; each(s); step(s, {}); } return false; };

test('rescue: only a hit on the marked bug counts; two free the pilot, and his HP never moves', () => {
  const s = make('NormalNavi', { objective: { type: 'rescue', hits: 2 } }), e = s.enemies[0], hp = e.hp, safe = q => { q.player.invuln = 9; };
  hitEnemy(s, e, 500, { chip: true }); assert.equal(e.hp, hp); assert.equal(s.mode2.done, 0, 'he faces MegaMan: nothing');
  for (const n of [1, 2]) { assert.ok(until(s, q => q.enemies[0].state === 'mark', 6000, safe)); hitEnemy(s, e, 1, {}); assert.equal(s.mode2.done, n); }
  assert.ok(until(s, q => q.phase !== 'battle', 900, safe)); assert.equal(s.mode2.result, 'interrupt'); assert.equal(e.hp, hp);
});
test('rescue: a late hit saves Roll without counting; no hit at all loses, with the reason', () => {
  const s = make('NormalNavi', { objective: { type: 'rescue', hits: 2 } }), safe = q => { q.player.invuln = 9; };
  assert.ok(until(s, q => q.enemies[0].state === 'danger', 6000, safe)); hitEnemy(s, s.enemies[0], 1, {}); assert.equal(s.mode2.done, 0); assert.equal(s.enemies[0].state, 'freed');
  assert.ok(until(s, q => q.mode2.result, 3000, safe)); assert.deepEqual([s.mode2.result, s.mode2.why], ['lose', 'roll']); assert.ok(RESCUE.mark > 60);
});
test('defend: each die counts once, shot down or burst; the player falling is a plain loss', () => {
  const s = make('NumberMan', { objective: { type: 'defend', cycles: 2 } }), hp = s.enemies[0].hp;
  assert.ok(until(s, q => q.mode2.die?.landed, 6000, q => { q.player.invuln = 9; }));
  const die = s.enemies.find(e => e.sprite === 'bn5dice'); hitEnemy(s, die, 99, { chip: true }); step(s, {}); assert.equal(s.mode2.done, 1);
  assert.ok(until(s, q => q.mode2.done === 2, 6000, q => { q.player.invuln = 9; })); assert.ok(until(s, q => q.mode2.result, 600)); assert.equal(s.mode2.result, 'interrupt'); assert.equal(s.enemies[0].hp, hp);
  const t = make('NumberMan', { objective: { type: 'defend', cycles: 2 } }); t.player.hp = 1; assert.ok(until(t, q => q.player.hp <= 0)); assert.notEqual(t.mode2.result, 'interrupt'); until(t, q => q.phase !== 'battle', 400); assert.equal(t.phase, 'lose'); assert.equal(DEFEND.faces.length, 2);
});
test('foe: HP, damage and volleys for one story boss; without it the game\'s own', () => {
  const a = make('NumberMan', { foe: { hp: 400, damage: 50, volleys: 3 } }), b = make('NumberMan', null);
  assert.deepEqual([a.enemies[0].hp, a.enemies[0].maxHp, b.enemies[0].hp], [400, 400, 600]);
  for (const s of [a, b]) { s.player.invuln = 0; hitPlayer(s, 40); } assert.deepEqual([100 - a.player.hp, 100 - b.player.hp], [20, 40]);
  const rounds = s => { let most = 0; until(s, () => false, 9000, q => { q.player.hp = 100; q.player.invuln = 9; most = Math.max(most, q.enemies[0].mem?.round || 0); }); return most; };
  assert.equal(rounds(a), 3); assert.equal(rounds(b), 7);
});
test('foe: a hit that does not delete him never ends the battle; the one that does wins', () => {
  const s = make('NumberMan', { foe: { hp: 400 } }), e = s.enemies[0]; hitEnemy(s, e, 10, { chip: true }); assert.equal(e.hp, 390);
  until(s, () => false, 200, q => { q.player.invuln = 9; }); assert.equal(s.phase, 'battle'); hitEnemy(s, e, 999, { chip: true }); assert.ok(until(s, q => q.phase === 'win', 900));
});
test('films: every name a package may use has a film with a length', () => {
  assert.deepEqual([...FILM_NAMES].sort(), ['cyberblade', 'depart', 'fightersword', 'gauge', 'helmet', 'missed', 'nightmare', 'pin', 'pushback', 'spear1', 'spear2', 'tricyber', 'tristrike', 'tunnel', 'zero', ...Object.keys(FILMS2)].sort()); for (const n of FILM_NAMES) assert.ok(FILMS[n]);
});
