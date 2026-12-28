// Story engine 1.19 in battle: the faster step, a temporary Navi's charge strength, a shield in the Life Virus's aura's place, and the phase a
// sword settles. Hits marked chipHit are given by the test (no evidence of a battle won in play); `use` really plays the chip or the charge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, step, emotionOf, naviBattle, hitEnemyForTest as hit } from '../src/battle/engine.mjs';
import { setPanel } from '../src/battle/panels.mjs';
const FOLDER = Array.from({ length: 30 }, () => ['Cannon', 'A']);
const make = (navi, rules = {}, o = {}) => { const s = createBattle({ seed: 3, intro: false, folder: FOLDER, field: 'normal', mode: 'navi', enemies: naviBattle(navi, 0), ...(o.navi ? { navi: { player: o.navi, attack: 0, speed: 0, charge: 0, ...(o.stats || {}) } } : o.build ? { navi: o.build } : {}), rules: { noCustom: true, ...rules } }); s.phase = 'battle'; return s; };
const run = (s, until, n = 3000, f) => { for (let i = 0; i < n && !until(s); i++) step(s, f?.(s, i) || {}); return s; }, over = s => ['interrupt', 'lose', 'win'].includes(s.phase);
const chipHit = (s, e, d, name = 'Cannon', x = {}) => { s.srcChip = name; e.flashInv = 0; hit(s, e, d, { chip: true, element: 'none', ...x }); s.srcChip = null; };
const boss = s => s.enemies.find(e => e.kind === 'navi');
const own = (s, x) => { for (let y = 0; y < 3; y++) s.panels[y][x].side = 'p'; };

function stepsOf(s, n = 240) { // frames a panel with the pad held, up and down the column
  let last = s.player.y, dir = 'down', k = 0; const at = []; for (let i = 0; i < n; i++) { s.player.hp = s.player.maxHp; s.player.invuln = 0; s.hazards = []; boss(s).paralyzed = 99; if (s.player.y === 2) dir = 'up'; if (s.player.y === 0) dir = 'down'; step(s, { dir }); if (s.player.y !== last) { last = s.player.y; k++; at.push(s.tick); } }
  return [k, [...new Set(at.slice(1).map((t, i) => t - at[i]))]];
}
test('move: 8 frames a panel as always, 4 with the boost; a program later sets the same switch and never adds to it', () => {
  assert.deepEqual(stepsOf(make('HeatMan')), [30, [8]]); assert.deepEqual(stepsOf(make('HeatMan', { move: 'standard' })), [30, [8]]);
  assert.deepEqual(stepsOf(make('HeatMan', { move: 'boost' })), [60, [4]]);
  const build = { attack: 0, speed: 0, charge: 0, patch: { moveBoost: true } }; assert.deepEqual(stepsOf(make('HeatMan', {}, { build })), [60, [4]]); assert.deepEqual(stepsOf(make('HeatMan', { move: 'boost' }, { build })), [60, [4]], 'both on: still one boost');
  assert.deepEqual(stepsOf(make('HeatMan')), [30, [8]], 'the next battle is an ordinary one');
});
test('move: ice slides, the charge, the buster and the foe keep their time', () => {
  const T = move => { const s = make('HeatMan', { move }), out = {}; boss(s).paralyzed = 9999; for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) setPanel(s, x, y, 'ice'); s.player.x = 0; s.player.y = 1;
    step(s, { dir: 'right' }); run(s, q => q.player.state === 'slide', 40); const t0 = s.tick; run(s, q => q.player.state !== 'slide', 60); out.slide = s.tick - t0;
    const q = make('HeatMan', { move }); boss(q).paralyzed = 9999; let n = 0; while (q.player.charge < q.chargeTime && n < 400) { step(q, { a: true }); n++; } out.charge = n;
    const r = make('HeatMan', { move }), L = []; r.player.y = 0; for (let i = 0; i < 600; i++) { r.player.hp = r.player.maxHp; r.player.invuln = 0; step(r, {}); L.push(boss(r).state + boss(r).x + boss(r).y); } out.foe = L.join(); return out; };
  assert.deepEqual(T('boost'), T(undefined));
});

function charge(s, at, foe) { const e = boss(s), p = s.player; Object.assign(p, { x: at[0], y: at[1], state: 'idle', charge: 0, holdT: 0 }); Object.assign(e, { x: foe[0], y: foe[1], drawX: foe[0], drawY: foe[1], paralyzed: 9999 }); s.hazards = []; let n = 0; while (p.charge < s.chargeTime && n < 300) { e.paralyzed = 9999; step(s, { a: true }); n++; } const h = e.hp, sh = e.layer?.shield?.hp ?? 0; /* after the first press's own buster shot */ for (let i = 0; i < 70; i++) { e.paralyzed = 9999; step(s, {}); } s.took = sh - (e.layer?.shield?.hp ?? 0); return h - e.hp; }
test('ProtoMan\'s charge: 100 where the story says so, his own BN6 strength with "native", the app\'s rule everywhere else', () => {
  const P = (cd, attack = 0) => charge(make('HeatMan', {}, { navi: 'ProtoMan', stats: { attack, ...(cd ? { chargeDamage: cd } : {}) } }), [2, 1], [3, 1]);
  assert.equal(P(100), 100); assert.equal(P(0), 10); assert.equal(P(0, 4), 50);
  assert.deepEqual([0, 1, 2, 3, 4].map(a => P('native', a)), [80, 100, 120, 140, 160]); // BN6: 60 + 20 × level
  assert.equal(make('HeatMan', {}, { navi: 'ProtoMan', stats: { chargeDamage: 100 } }).chargeTime, make('HeatMan', {}, { navi: 'ProtoMan' }).chargeTime);
});

const reinforced = (rules = {}, o) => make('LifeVirus', { layers: { shield: { hp: 300, replace: true } }, outcome: undefined, objective: { type: 'strike', by: ['sword'] }, ...rules }, o);
const lit = s => s.hazards.some(h => h.draw?.key === 'bn1lifeaura');
test('a shield in the aura\'s place: small hits wear it down, the aura stays off through whole cycles, and is up again the moment it breaks', () => {
  const s = reinforced(), e = boss(s); s.player.y = 0; s.player.x = 0; s.player.maxHp = s.player.hp = 9999;
  for (let i = 0; i < 1300; i++) { step(s, {}); assert.equal(e.auraMin || 0, 0); assert.ok(!lit(s)); }
  chipHit(s, e, 40); assert.deepEqual([e.layer.shield.hp, e.hp], [260, 1000]); hit(s, e, 1, { fx: 'buster' }); assert.equal(e.layer.shield.hp, 259); chipHit(s, e, 80, 'Sword'); assert.equal(e.layer.shield.hp, 179); assert.equal(s.mode2.hit, false, 'a sword on the shield is not the blow');
  chipHit(s, e, 500, 'Sword'); assert.deepEqual([e.layer.shield.hp, e.hp, e.auraMin], [0, 1000, 100]); step(s, {}); step(s, {}); assert.ok(lit(s)); assert.equal(s.mode2.hit, false);
  chipHit(s, e, 80, 'Sword'); assert.equal(e.hp, 1000); assert.equal(s.mode2.hit, false, 'blocked by the aura'); chipHit(s, e, 100, '#WideSword'); assert.deepEqual([e.auraMin, e.hp, s.mode2.hit], [0, 1000, false], 'breaking the aura is not the blow either');
});
test('strike: only a sword that takes HP settles it, once; other hits never end the fight', () => {
  for (const [name, ok] of [['Cannon', false], ['Sword', true], ['WideSwrd', true], ['LongSwrd', true], ['#WideSword', true]]) {
    const s = reinforced({ layers: undefined }), e = boss(s); step(s, {}); e.auraMin = 0; chipHit(s, e, 80, name); assert.equal(s.mode2.hit, ok, name); assert.equal(e.hp, 920);
    if (ok) { chipHit(s, e, 80, name); run(s, over, 80); assert.equal(s.phase, 'interrupt'); assert.equal(s.enemies.length, 1); }
    else { run(s, over, 60); assert.equal(s.phase, 'battle'); chipHit(s, e, 5000, 'Cannon'); hit(s, e, 5000, { fx: 'buster' }); assert.equal(e.hp, 2); assert.equal(s.mode2.hit, false); chipHit(s, e, 80, 'Sword'); assert.equal(e.hp, 1); run(s, over, 80); assert.equal(s.phase, 'interrupt'); }
  }
  const s = reinforced({ layers: undefined }), e = boss(s); step(s, {}); e.auraMin = 0; chipHit(s, e, 80, 'Sword'); s.player.hp = 0; run(s, over, 5); assert.equal(s.phase, 'lose', 'both at once: a defeat');
});
test('ProtoMan reaches the Life Virus with his charge once AreaGrab gives him the column', () => {
  const P = grab => { const s = reinforced({}, { navi: 'ProtoMan', stats: { chargeDamage: 100 } }), e = boss(s); if (grab) own(s, 3); return [charge(s, [grab ? 3 : 2, 1], [4, 1]), s.took]; };
  assert.deepEqual(P(false), [0, 0]); assert.deepEqual(P(true), [0, 100]);
});
test('the ordinary Life Virus is as before', () => { const s = make('LifeVirus'), e = boss(s); run(s, q => q.tick > 3); assert.equal(e.auraMin, 100); assert.ok(lit(s)); assert.equal(s.mode2, undefined); assert.equal(e.hpFloor, undefined); assert.equal(s.moveBoost, false); });
