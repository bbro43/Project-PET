// BN2 / BN1 Navi chips and Catcher (src/battle/navichips12.mjs, chips123.mjs catcher; audit 2026-12-31-bn12-navi-chips.md).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBattle, step, chipBehaviour, CHIP_DATA, naviBattle } from '../src/battle/engine.mjs';
import { PACK } from '../src/ui/folder.mjs';

const SETS = [['AirMan', 'AirManV2', 'AirManV3'], ['QuickMan', 'QuickMnV2', 'QuickMnV3'], ['CutMan', 'CutManV2', 'CutManV3'], ['FreezeMn', 'FrzManV2', 'FrzManV3'], ['SnakeMan', 'SnakeMnV2', 'SnakeMnV3'], ['GateMan', 'GateManV2', 'GateManV3'], ['PlanetMn', 'PlnetMnV2', 'PlnetMnV3'], ['PharoMan', 'PharoMnV2', 'PharoMnV3'],
  ['StoneMan', 'StoneMn2', 'StoneMn3'], ['IceMan', 'IceMan2', 'IceMan3'], ['SkullMan', 'SkullMn2', 'SkullMn3'], ['ColorMan', 'ColorMn2', 'ColorMn3'], ['SharkMan', 'SharkMn2', 'SharkMn3'], ['BombMan', 'BombMan2', 'BombMan3'], ['MagicMan', 'MagicMn2', 'MagicMn3']];
// one use; returns the loss of each foe by hit, the sprites and sounds seen, and the frame the battle runs again
function run(name, { foes = [[3, 1], [4, 0], [5, 2]], seed = 5, setup, navi = false, each } = {}) {
  const s = createBattle({ seed, ...(navi ? { mode: 'navi', enemies: naviBattle('HeatMan', 0) } : { enemies: foes.map(([x, y]) => ['Mettaur', 0, x, y]) }), rules: { noCustom: true, passive: true } });
  s.phase = 'battle'; for (const e of s.enemies) e.hp = e.maxHp = 1e6; setup?.(s);
  s.queue = [{ id: 1, name, code: CHIP_DATA[name].codes[0], bonus: 0 }];
  const list = s.enemies.slice(), hits = list.map(() => []), last = list.map(e => e.hp), keys = new Set(), snd = new Set(); let end = null;
  for (let i = 0; i < 1500; i++) {
    s.events.length = 0; step(s, { b: i < 1 }); each?.(s, i);
    for (const e of s.events) if (e.type === 'sound' && e.game) snd.add(e.id);
    for (const f of [...(s.timestop?.special?.fx || []), ...s.effects]) if (f.key) keys.add(f.key);
    list.forEach((e, k) => { if (e.hp < last[k]) hits[k].push(last[k] - e.hp); last[k] = e.hp; });
    if (end === null && i > 5 && !s.timestop && s.player.state === 'idle') end = i;
  }
  return { s, hits, keys, snd, end };
}

test('every chip in the Pack that isn\'t a Dark Chip card has an effect', () => {
  const none = [...new Set(PACK.map(c => c[0]))].filter(n => !chipBehaviour(n));
  assert.deepEqual(none, ['DarkCirc', 'DrkLance', 'DarkWide', 'DarkMetr', 'DarkDril', 'DarkTorn', 'DrkSonic']); // used through Chaos Unison
});
test('all 45 play out, bring MegaMan back and freeze nothing', () => {
  for (const n of SETS.flat()) { const r = run(n); assert.ok(r.end > 200 && r.end < 1000, `${n} ${r.end}`); assert.ok(!r.s.player.away, n); assert.ok(r.snd.has(0xDE), n); assert.equal(r.s.enemies.filter(e => e.family === 'Mettaur').length, 3, n); }
});
test('BN2: AirMan a tornado a row, QuickMan out and back, CutMan the panel ahead only', () => {
  assert.deepEqual(run('AirMan').hits, [[40], [40], [40]]);
  assert.deepEqual(run('QuickMan').hits, [[50, 50], [], []]);
  assert.deepEqual(run('CutMan').hits, [[], [], []]); assert.deepEqual(run('CutMan', { foes: [[3, 1]], setup: s => { s.player.x = 2; } }).hits, [[150]]);
});
test('BN2: FreezeMan\'s icicles pick the enemy with the most HP, SnakeMan bites at three panels and sends a snake from every hole', () => {
  let n = 0; for (let seed = 1; seed < 12; seed++) { const r = run('FreezeMn', { seed, setup: s => { s.enemies[2].hp += 500; } }); n += r.hits[2].length; assert.ok(r.hits[2].length <= 8); assert.ok(r.keys.has('bn2:10:49')); } assert.ok(n > 10);
  assert.deepEqual(run('SnakeMan').hits, [[30], [], []]);
  const r = run('SnakeMan', { setup: s => { for (const [x, y] of [[0, 0], [1, 2], [0, 2], [2, 0]]) s.panels[y][x].type = 'broken'; } });
  assert.equal(r.hits.flat().length, 5); assert.ok(r.keys.has('bn2:10:23'));
});
test('BN2: GateMan 3 / 4 / 5 soldiers, PlanetMan a planet from every free side', () => {
  for (const [i, n] of SETS[5].entries()) assert.deepEqual(run(n).hits[0], Array(3 + i).fill(40), n);
  const open = run('PlanetMn', { foes: [[4, 1]] }), back = run('PlanetMn', { foes: [[5, 1]] });
  assert.equal(open.hits[0].reduce((a, b) => a + b), 280); assert.equal(back.hits[0].reduce((a, b) => a + b), 210);
});
test('BN2 PharaohMan: the coffin\'s laser, Ratton or cube; no room for the coffin, no attack', () => {
  const seen = {}; for (let seed = 1; seed < 40; seed++) { const r = run('PharoMnV3', { seed, foes: [[4, 1], [5, 1], [5, 0]] }); const k = r.keys.has('bn2:10:40') ? 'laser' : r.keys.has('bn2:10:d') ? 'ratton' : 'cube'; seen[k] = r; }
  assert.deepEqual(seen.laser.hits.map(h => h[0]), [300, 300, undefined]); assert.equal(seen.ratton.hits[0][0], 100); assert.ok(seen.cube.s.enemies.some(e => e.name === 'Cube' && e.hp === 100 && e.x === 3));
  assert.deepEqual(run('PharoMan', { foes: [[2, 1]], setup: s => { s.player.x = 1; } }).hits, [[]]);
});
test('BN1: StoneMan\'s stones add up, IceMan and SharkMan sweep the rows, SkullMan drops on the most HP', () => {
  for (const [i, n] of SETS[8].entries()) { const r = run(n); assert.ok(r.hits.every(h => h.length <= 1 && (h[0] || 0) % 100 === 0 && (h[0] || 0) <= 300), n); let all = 0; for (let seed = 1; seed < 8; seed++) all += run(n, { seed }).hits.flat().reduce((a, b) => a + b, 0); assert.ok(all > 500 * (i + 1), `${n} ${all}`); }
  assert.deepEqual(run('IceMan').hits, [[60], [60], [60]]); assert.deepEqual(run('SharkMan').hits, [[90], [90], [90]]);
  assert.deepEqual(run('SkullMan', { setup: s => { s.enemies[1].hp += 9; } }).hits, [[], [150], []]);
  assert.deepEqual(run('SharkMan', { setup: s => { s.panels[0][3].type = 'broken'; } }).hits, [[90], [], [90]]); // the fin stops at a hole
});
test('BN1: ColorMan fire above and aqua below, BombMan a cross three panels on, MagicMan the first in the row', () => {
  const c = run('ColorMan'); assert.deepEqual(c.hits, [[], [90], [90]]); assert.ok(c.keys.has('bn1:0:76') && c.keys.has('bn1:0:7b'));
  assert.deepEqual(run('BombMan', { foes: [[4, 1], [4, 0], [3, 0]] }).hits, [[120], [120], []]); assert.deepEqual(run('BombMan', { foes: [[4, 1]], setup: s => { s.panels[1][4].type = 'broken'; } }).hits, [[]]);
  const got = new Set(); for (let seed = 1; seed < 40; seed++) got.add(run('MagicMan', { seed }).hits[0].join()); assert.deepEqual([...got].sort(), ['100', '1000']); // 1 in 4 deletes a virus outright
  for (let seed = 1; seed < 20; seed++) assert.ok(run('MagicMan', { seed, navi: true, setup: s => { s.enemies[0].x = 4; s.enemies[0].y = 1; s.player.y = 1; } }).hits[0].every(d => d < 1000), 'never a Navi');
});
test('BN2 Catcher: follows MegaMan\'s row, takes a held chip, does no damage', () => {
  const r = run('Catcher', { setup: s => { s.enemies[0].chip4 = 'Cannon'; } }); assert.deepEqual(r.hits, [[], [], []]); assert.equal(r.s.enemies[0].chip4, null); assert.ok(r.snd.has(0x123) && r.keys.has('bn2:10:3c'));
  assert.ok(!run('Catcher').snd.has(0x123));
  const t = run('Catcher', { foes: [[5, 0]], setup: s => { s.enemies[0].chip4 = 'Cannon'; }, each: s => { if (s.player.state === 'chip') s.player.y = 0; } }); assert.equal(t.s.enemies[0].chip4, null);
});

// ---- 0.478.0: measured in the running BN1 / BN2 (documentation/audit/2026-12-31-real-game-check.md) ----
// Foes at (4,2), (5,1), (6,3), MegaMan at (2,2), panels counted from 1; frame 1 = the Navi's first frame.
const timeline = (name, { foes = [[3, 1], [4, 0], [5, 2]], seed = 1, mm = [1, 1] } = {}) => {
  const s = createBattle({ seed, enemies: foes.map(([x, y]) => ['Mettaur', 0, x, y]), rules: { noCustom: true, passive: true } }); s.phase = 'battle'; [s.player.x, s.player.y] = mm;
  const F = s.enemies.slice(); for (const e of F) e.hp = e.maxHp = 9000; const hp = F.map(() => 9000), hits = [], spots = []; let t0 = null, first = null;
  s.queue = [{ id: 1, name, code: '*', bonus: 0 }];
  for (let i = 0; i < 1200; i++) { step(s, { b: i < 1 }); const sp = s.timestop?.special, A = sp?.actor; if (t0 === null && sp?.script) t0 = i;
    F.forEach((e, k) => { if (e.hp !== hp[k]) { hits.push([i - t0, k, hp[k] - e.hp]); hp[k] = e.hp; } });
    if (A && sp.script) { const q = `${Math.round(A.x) + 1},${Math.round(A.y) + 1}`; if (spots.at(-1) !== q) spots.push(q); } }
  return { hits, spots };
};
test('BN2 Navi chips hit on the frames the game does', () => {
  assert.deepEqual(timeline('AirMan').hits, [[75, 0, 40], [83, 1, 40], [103, 2, 40]]);
  assert.deepEqual(timeline('QuickMan').hits, [[50, 0, 50], [70, 0, 50]]);
  assert.deepEqual(timeline('SnakeMan').hits, [[73, 0, 30]]);
  assert.deepEqual(timeline('GateMan').hits, [[92, 0, 40], [112, 0, 40], [132, 0, 40]]);
  assert.deepEqual(timeline('PlanetMn').hits, [[101, 0, 70], [102, 0, 70], [105, 0, 70], [106, 0, 70]]);
});
test('BN2 PharaohMan: the coffin\'s laser, Ratton and stone cube each hit on the game\'s frame', () => {
  const seen = {}; for (let seed = 1; seed < 60; seed++) { const [h] = timeline('PharoMan', { seed }).hits; seen[h[0]] = h[2]; }
  assert.deepEqual(seen, { 135: 240, 151: 100, 211: 100 });
});
test('BN2 SnakeMan: MegaMan\'s own panel counts as taken', () => {
  assert.deepEqual(timeline('SnakeMan', { foes: [[5, 2]], mm: [2, 2] }).spots, ['3,3', '4,3']);
  assert.deepEqual(timeline('SnakeMan', { foes: [[5, 0]], mm: [2, 0] }).spots, ['3,1', '4,1']);
});
test('BN1 towers: 16 / 33 / 24 frames a panel, a hit as they stand up, and they stop on it', () => {
  for (const [n, a, b, d] of [['FireTowr', 20, 52, 100], ['AquaTowr', 54, 120, 120], ['WoodTowr', 36, 84, 140]]) for (const [foes, want] of [[[[3, 1], [5, 1]], [a, d]], [[[5, 1]], [b, d]]]) {
    const s = createBattle({ seed: 1, enemies: foes.map(([x, y]) => ['Mettaur', 0, x, y]), rules: { noCustom: true, passive: true } }); s.phase = 'battle'; const F = s.enemies.slice(); for (const e of F) e.hp = e.maxHp = 9000;
    s.queue = [{ id: 1, name: n, code: '*', bonus: 0 }]; let t0 = null; const hp = F.map(() => 9000), hits = [];
    for (let i = 0; i < 400; i++) { step(s, { b: i < 1 }); if (t0 === null && s.effects.some(f => /^bn1:0:7/.test(f.key))) t0 = i; F.forEach((e, k) => { if (e.hp !== hp[k]) { hits.push([i - t0, hp[k] - e.hp]); hp[k] = e.hp; } }); }
    assert.deepEqual(hits, [want], n);
  }
});
