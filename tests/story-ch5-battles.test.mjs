// Story engine 1.17 (Chapter 5): the volleys of B12, and B13's two rounds — the HP stop, the held Full Synchro, the spared boss.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, step, emotionOf, naviBattle, hitEnemyForTest as hit } from '../src/battle/engine.mjs';

const FOLDER = Array.from({ length: 30 }, () => ['Cannon', 'A']);
const make = (o = {}) => { const s = createBattle({ seed: o.seed ?? 3, intro: false, folder: FOLDER, field: 'normal', ...o, rules: { noCustom: true, ...(o.rules || {}) } }); s.phase = 'battle'; return s; };
const b13 = (rules, seed) => make({ mode: 'navi', enemies: naviBattle('JapanMan', 0), seed, rules: { foe: { hp: 500 }, ...rules } });
const b12 = seed => make({ mode: 'virus', enemies: [['Gunner', 0, 4, 0], ['Gunner', 0, 5, 2]], seed, rules: { objective: { type: 'volleys', count: 2 } } });
const run = (s, f, until, n = 6000) => { for (let i = 0; i < n && !until(s); i++) step(s, f?.(s, i) || {}); return s; };
const over = s => ['interrupt', 'lose', 'win'].includes(s.phase);
// what one Cannon does to a boss who stands still in MegaMan's row
function cannon(s) { const e = s.enemies[0]; s.player.x = 1; s.player.y = 1; s.player.state = 'idle'; Object.assign(e, { x: 4, y: 1, drawX: 4, drawY: 1, state: 'idle', think: 9999, hidden: false, flashInv: 0, paralyzed: 0, flinchT: 0 }); s.hazards = []; const h = e.hp; s.queue = [{ name: 'Cannon', code: 'A' }]; for (let i = 0; i < 80; i++) { e.think = 9999; step(s, i === 0 ? { b: true } : {}); if (e.hp !== h) break; } for (let i = 0; i < 60; i++) { e.think = 9999; step(s, {}); } return h - e.hp; }

test('round 1: HP stops at half whatever the hit, and the round ends once', () => {
  for (const [first, last] of [[249, 40], [0, 9999]]) { const s = b13({ objective: { type: 'half', percent: 50 } }); const e = s.enemies[0]; if (first) { e.hp = 251; run(s, null, q => q.tick > 30); assert.equal(s.phase, 'battle', '251 keeps going'); }
    hit(s, e, last); assert.equal(e.hp, 250); hit(s, e, 500); assert.equal(e.hp, 250); run(s, null, over); assert.equal(s.phase, 'interrupt'); assert.equal(s.interruptResult, 'interrupt'); assert.equal(e.hp, 250); assert.equal(s.deleted, 0); }
});
test('round 1: both at once is a defeat', () => { const s = b13({ objective: { type: 'half', percent: 50 } }), e = s.enemies[0]; hit(s, e, 400); s.player.hp = 0; run(s, null, over); assert.equal(s.phase, 'lose'); });
test('round 2: Full Synchro holds through hits, chips, counters and time, and doubles each chip once', () => {
  const s = b13({ emotion: 'synchro', spare: true, foresight: true }), e = s.enemies[0]; assert.equal(emotionOf(s), 'synchro');
  s.emotion.anger = 300; s.emotion.pending = true; s.emotion.mood = 1; assert.equal(emotionOf(s), 'synchro'); run(s, null, q => q.tick > 200 || over(q)); assert.equal(emotionOf(s), 'synchro');
  const t = b13({}); assert.equal(emotionOf(t), 'normal', 'an ordinary battle after it starts Normal'); assert.equal(t.synchroLock, undefined);
});
test('round 2: two Cannons on separate turns do 80 each; an ordinary battle 40, and an earned Full Synchro is used up by one chip', () => {
  const s = b13({ emotion: 'synchro', spare: true }); assert.equal(cannon(s), 80); s.player.invuln = 0; assert.equal(cannon(s), 80); assert.equal(emotionOf(s), 'synchro');
  const t = b13({}); assert.equal(cannon(t), 40); t.emotion.mood = 0xFF; assert.equal(emotionOf(t), 'synchro'); assert.equal(cannon(t), 80); assert.equal(emotionOf(t), 'normal'); assert.equal(cannon(t), 40);
});
test('foresight: JapanMan lights the panels of his next blow, and only when asked', () => {
  const look = r => { const s = b13(r, 5); s.player.hp = s.player.maxHp = 9999; let n = 0; run(s, null, q => { const H = q.enemies[0].highlight; if (H) { n++; assert.ok(H.every(g => g.every(([x, y]) => Number.isInteger(x) && y >= 0 && y < 3)), 'groups of panels, as the field draws them'); } return q.tick > 1500; }); return n; };
  assert.ok(look({ foresight: true }) > 60); assert.equal(look({}), 0);
});
test('round 2: only 0 HP ends it, as a win, with no deletion; both at once is a defeat', () => {
  const s = b13({ emotion: 'synchro', spare: true }), e = s.enemies[0]; hit(s, e, 260); run(s, null, q => q.tick > 20); assert.equal(s.phase, 'battle', 'half is nothing here'); e.flashInv = 0; hit(s, e, 9999); step(s, {}); assert.equal(s.phase, 'interrupt'); assert.equal(s.interruptResult, 'win'); assert.ok(!s.effects.some(f => /^delete/.test(f.kind)));
  const t = b13({ emotion: 'synchro', spare: true }); hit(t, t.enemies[0], 9999); t.player.hp = 0; step(t, {}); assert.equal(t.phase, 'lose');
});
test('B12: two attackers deleted together count once each; one deleted counts one', () => {
  const s = b12(); for (const e of s.enemies) hit(s, e, 999); step(s, {}); assert.equal(s.mode2.done, 2); assert.notEqual(s.phase, 'win'); run(s, null, over); assert.equal(s.interruptResult, 'interrupt'); assert.equal(s.mode2.done, 2);
  const t = b12(); hit(t, t.enemies[0], 999); run(t, null, q => q.tick > 60); assert.equal(t.mode2.done, 1); assert.equal(t.phase, 'battle');
});
test('B12: a hit that does not delete, or waiting, resolves nothing', () => { const s = b12(); hit(s, s.enemies[0], 10); s.player.y = 1; run(s, null, q => q.tick > 1500); assert.equal(s.mode2.done, 0); assert.equal(s.phase, 'battle'); });
test('B12: a volley fired to its end counts once, dodged or taken; a lethal one is a defeat', () => {
  const s = b12(); s.player.hp = s.player.maxHp = 1000; s.player.y = 0; run(s, null, q => q.mode2.done === 1 || over(q)); assert.equal(s.mode2.done, 1); const e = s.enemies[0]; assert.equal(e.storyFoe, 'leave'); run(s, null, q => q.tick > 2500); assert.equal(s.mode2.done, 1, 'the one who left fires no more');
  const t = b12(); t.player.hp = 1; t.player.y = 0; run(t, null, over); assert.equal(t.phase, 'lose'); assert.equal(t.mode2.done, 0);
});
