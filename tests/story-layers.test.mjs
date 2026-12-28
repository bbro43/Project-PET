// Story engine 1.18 in battle: shields, further HP bars, invulnerability, finishers, survival and damage goals, foe cues, a Full Synchro start,
// ProtoMan as the player's Navi, and the Life Virus under all of it. Hits here are given by the test: this is no evidence of a battle won in play.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, step, emotionOf, naviBattle, hitEnemyForTest as hit } from '../src/battle/engine.mjs';
const FOLDER = Array.from({ length: 30 }, () => ['Cannon', 'A']);
const make = (navi, rules = {}, o = {}) => { const s = createBattle({ seed: o.seed ?? 3, intro: false, folder: o.folder || FOLDER, field: 'normal', mode: 'navi', enemies: naviBattle(navi, 0), ...(o.navi ? { navi: { player: o.navi, attack: 0, speed: 0, charge: 0, ...(o.stats || {}) } } : {}), rules: { noCustom: true, ...rules } }); s.phase = 'battle'; return s; };
const run = (s, f, until, n = 6000) => { for (let i = 0; i < n && !until(s); i++) step(s, f?.(s, i) || {}); return s; }, over = s => ['interrupt', 'lose', 'win'].includes(s.phase);
const chipHit = (s, e, d, name = 'Cannon', x = {}) => { s.srcChip = name; e.flashInv = 0; hit(s, e, d, { chip: true, element: 'none', ...x }); s.srcChip = null; };
const boss = s => s.enemies.find(e => e.kind === 'navi');
// one chip, really used: the player beside a boss who is held still in his row
function use(s, name, at = [2, 1], foe = [3, 1], n = 90, input = { b: true }) { const e = boss(s); s.player.x = at[0]; s.player.y = at[1]; s.player.state = 'idle'; Object.assign(e, { x: foe[0], y: foe[1], drawX: foe[0], drawY: foe[1], flashInv: 0, flinchT: 0, paralyzed: 9999 }); s.hazards = []; const h = e.hp, sh = e.layer?.shield?.hp; s.queue = name ? [{ name, code: '*' }] : []; for (let i = 0; i < n; i++) { e.paralyzed = 9999; step(s, i === 0 ? input : {}); } return [h - e.hp, (sh ?? 0) - (e.layer?.shield?.hp ?? 0)]; }

test('a battle that asks for nothing has no layers, and no mode', () => { const s = make('LifeVirus'); assert.equal(s.layers, undefined); assert.equal(boss(s).layer, undefined); assert.equal(s.mode2, undefined); });
test('shield: takes the hits first, breaks with no overflow, stands again when told to', () => {
  const s = make('HeatMan', { layers: { shield: { hp: 100, regen: { after: 60, times: 1 } } } }), e = boss(s), h = e.hp;
  chipHit(s, e, 40); assert.deepEqual([e.hp, e.layer.shield.hp], [h, 60]); chipHit(s, e, 500); assert.deepEqual([e.hp, e.layer.shield.hp], [h, 0], 'the breaking hit goes no further');
  chipHit(s, e, 40); assert.equal(e.hp, h - 40); e.paralyzed = 9999; run(s, null, q => q.tick > 62); assert.equal(e.layer.shield.hp, 100, 'back once'); chipHit(s, e, 100); e.paralyzed = 9999; run(s, null, q => q.tick > 200); assert.equal(e.layer.shield.hp, 0, 'and not a second time');
});
test('shield.weak: only the named kinds of hit count', () => {
  const s = make('HeatMan', { layers: { shield: { hp: 100, weak: ['sword'] } } }), e = boss(s); chipHit(s, e, 50); hit(s, e, 1, { fx: 'buster' }); hit(s, e, 10, { fx: 'charge' }); assert.equal(e.layer.shield.hp, 100); chipHit(s, e, 80, 'Sword'); assert.equal(e.layer.shield.hp, 20);
});
test('bars: a new bar fills at 0, the surplus is dropped, and the last one ends the battle', () => {
  const s = make('HeatMan', { foe: { hp: 100 }, layers: { bars: [{ hp: 200, color: 'purple' }] } }), e = boss(s); chipHit(s, e, 999); step(s, {}); assert.equal(s.phase, 'battle'); assert.deepEqual([e.hp, e.maxHp, e.layer.color], [200, 200, 'purple']); chipHit(s, e, 999); run(s, null, over, 5); assert.equal(s.phase, 'win');
});
test('invulnerable: nothing hurts him, his aura isn\'t spent; then he can be hurt', () => {
  const s = make('LifeVirus', { layers: { invuln: { frames: 40 } } }), e = boss(s); run(s, null, q => q.tick > 5); assert.equal(e.auraMin, 100); chipHit(s, e, 500); assert.equal(e.auraMin, 100); run(s, null, q => q.tick > 50); chipHit(s, e, 500); assert.equal(e.auraMin, 0); chipHit(s, e, 60); assert.equal(e.hp, 940);
});
test('finisher: only the named kind takes the last HP; the end is an ordinary win', () => {
  for (const [name, ok] of [['Cannon', false], ['Sword', true], ['WideSwrd', true], ['#WideSword', true], ['LifeSrd', true]]) { const s = make('HeatMan', { foe: { hp: 100 }, layers: { finisher: { by: ['sword'], text: 'Use a sword!' } } }), e = boss(s); chipHit(s, e, 900, name); assert.equal(e.hp, ok ? 0 : 1, name); if (!ok) { assert.equal(s.layers.say.text, 'Use a sword!'); hit(s, e, 50, { fx: 'charge' }); assert.equal(e.hp, 1); chipHit(s, e, 5, 'Sword'); assert.equal(e.hp, 0); } run(s, null, over, 5); assert.equal(s.phase, 'win'); }
});
test('survive: the clock ends it standing; falling is a loss; the foes keep their last HP', () => {
  const s = make('HeatMan', { objective: { type: 'survive', frames: 300 } }); s.player.hp = s.player.maxHp = 9999; chipHit(s, boss(s), 9999); assert.equal(boss(s).hp, 1); run(s, null, over); assert.equal(s.interruptResult, 'interrupt'); assert.ok(s.tick >= 300 && s.tick < 360);
  const t = make('HeatMan', { objective: { type: 'survive', frames: 300 } }); t.player.hp = 0; run(t, null, over); assert.equal(t.phase, 'lose');
});
test('damage: so many points, over several hits', () => { const s = make('HeatMan', { objective: { type: 'damage', amount: 100 } }), e = boss(s); chipHit(s, e, 60); step(s, {}); assert.equal(s.mode2.done, 60); chipHit(s, e, 60); run(s, null, over, 80); assert.equal(s.interruptResult, 'interrupt'); });
test('cues change the foe: a shield at half HP, then healed when it breaks', () => {
  const s = make('HeatMan', { foe: { hp: 400 }, cues: [{ id: 'a', when: { enemyHp: '50%' }, shield: { hp: 50 }, invuln: 30 }, { id: 'b', when: { shieldBroken: 1 }, heal: '100%' }] }), e = boss(s);
  chipHit(s, e, 220); run(s, null, q => q.cues[0].fired && q.phase === 'battle'); assert.equal(e.layer.shield.hp, 50); chipHit(s, e, 60); assert.equal(e.layer.shield.hp, 50, 'untouchable for a moment'); e.paralyzed = 9999; run(s, null, q => !(e.layer.inv > 0)); chipHit(s, e, 60); assert.equal(e.layer.shield.hp, 0); run(s, null, q => q.cues[1].fired && q.phase === 'battle'); assert.equal(e.hp, 400);
});
test('synchroStart: Full Synchro from the start, spent by one chip; synchro: held; the next battle is ordinary', () => {
  const s = make('HeatMan', { emotion: 'synchroStart' }); assert.equal(emotionOf(s), 'synchro'); assert.equal(use(s, 'Cannon')[0], 80); assert.equal(emotionOf(s), 'normal'); assert.equal(use(s, 'Cannon')[0], 40);
  const h = make('HeatMan', { emotion: 'synchro' }); assert.equal(use(h, 'Cannon')[0], 80); assert.equal(use(h, 'Cannon')[0], 80); assert.equal(emotionOf(make('HeatMan')), 'normal');
});
test('ProtoMan: his own sword is the charge attack; sword chips and AreaGrab work', () => {
  const s = make('HeatMan', {}, { navi: 'ProtoMan', stats: { chargeDamage: 80 } }); assert.equal(s.link.name, 'ProtoMan'); assert.equal(s.link.bAttack.name, 'WideSword'); assert.equal(s.chargeTime, 40);
  const e = boss(s), H = e.hp; s.player.x = 2; s.player.y = 1; let ev = null; for (let i = 0; i < 120; i++) { Object.assign(e, { x: 3, y: 0, drawX: 3, drawY: 0, paralyzed: 9999, flashInv: 0 }); step(s, { a: i < 60 }); ev ||= s.events.find(q => q.type === 'chargeShot'); }
  assert.equal(ev?.name, 'WideSword'); assert.equal(H - e.hp >= 80, true, 'the wide cut reaches the row above');
  assert.deepEqual(['Sword', 'WideSwrd', 'LongSwrd'].map(n => use(s, n)[0]), [80, 80, 100]);
  const t = make('LifeVirus', {}, { navi: 'ProtoMan' }), own = () => [3, 4, 5].map(x => t.panels[1][x] ?? t.panels[x]?.[1]); assert.ok(own());
});
