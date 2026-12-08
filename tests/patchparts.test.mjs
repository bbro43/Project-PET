import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PATCH_PARTS, stats } from '../src/battle/navicust.mjs';
import { createBattle, step, confirmCustom, formation, hitPlayer, atkLevel, patchChargeChip, patchBusterChip } from '../src/battle/engine.mjs';
import { panelType } from '../src/battle/panels.mjs';

const on = name => ({ id: `patch:${name}`, variant: 0, x: 3, y: 3, rot: 0 }); // the command line, middle
const navi = (names, base = {}) => ({ ...stats(names.map((n, i) => ({ ...on(n), x: 1 + 3 * i }))), ...base });
function arena(n) {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: n }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; p.invuln = 1e9; s.enemies = [e]; e.hp = 1000; e.ai = null; e.think = 1e9; e.paralyzed = 1e9; e.x = 4; e.y = 1; return s;
}
const charge = s => { for (let i = 0; i < 30; i++) step(s, { a: true }); const e = s.enemies[0], h0 = e.hp; for (let i = 0; i < 400 && s.player.charge < s.chargeTime; i++) step(s, { a: true }); step(s, {}); for (let i = 0; i < 90; i++) step(s, {}); return h0 - e.hp; };

test('Patch Card parts: 48 entries, sizes from the plan, the card bugs past BugStop', () => {
  assert.equal(PATCH_PARTS.length, 48);
  const T = Object.fromEntries(PATCH_PARTS.map(P => [P.name, P.tiles]));
  assert.deepEqual([T.ChipHl40, T.AtkDoubl, T.GrassSht, T.ParaChrg, T['B+TrCrak'], T.ChgSword, T.BstSword, T.LavaTrl, T.FstSynch, T.FstAura, T.AllGuard], [4, 9, 3, 4, 5, 4, 5, 4, 6, 8, 10]);
  const s = stats([on('AllGuard')]); assert.equal(s.bugs[9], 1); assert.ok(s.patch.allGuard);
});
test('charge swap by chip family and Attack level: 10 at 1, full at 4, the 2nd chip at 5, the 3rd at 10', () => {
  const lv = a => ({ navi: { attack: a, patch: {} }, busterUp: 0 });
  assert.deepEqual([0, 1, 2, 3].map(a => patchChargeChip(lv(a), 'Sword').damage), [10, 33, 57, 80]);
  assert.equal(patchChargeChip(lv(4), 'Sword').name, 'WideSwrd');
  const d = { navi: { attack: 4, patch: { atkDouble: 2 } }, busterUp: 0 };
  assert.equal(atkLevel(d), 10); assert.deepEqual([patchChargeChip(d, 'Sword').name, patchChargeChip(d, 'Sword').damage], ['LongSwrd', 100]);
  assert.equal(patchChargeChip({ navi: { attack: 1, patch: { atkDouble: 2 } }, busterUp: 0 }, 'Cannon').name, 'Cannon'); // level 2 → 4
  assert.equal(patchBusterChip(lv(0), 'Sword').damage, 8); // buster swap: chip × level ÷ 10
});
test('a charge swap fires its chip; the normal charge doubles with AtkDoubl', () => {
  const s = arena(navi(['ChgCanon'], { attack: 3 })); assert.equal(charge(s), 40);
  const t = arena(navi([], {})); t.navi.attack = 4; t.navi.patch = { atkDouble: 2 }; assert.equal(charge(t), 100);
});
test('B+Left chip once a turn; trails; buster add-ons; FstBr200; AllGuard halves', () => {
  const s = arena(navi(['B+Recov'])); s.player.hp = 50;
  const bl = () => { for (let i = 0; i < 30; i++) step(s, { a: true }); step(s, { a: true, dir: 'left' }); for (let i = 0; i < 60; i++) step(s, {}); };
  bl(); const hp = s.player.hp; assert.ok(hp > 50); bl(); assert.equal(s.player.hp, hp);
  const t = arena(navi(['LavaTrl'])); step(t, { dir: 'up' }); for (let i = 0; i < 30; i++) step(t, {}); assert.equal(panelType(t, 1, 1), 'lava');
  const g = arena(navi(['GrassSht'])); step(g, { a: true }); step(g, {}); assert.equal(panelType(g, 4, 1), 'grass');
  const b = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: navi(['FstBr200']) }); assert.equal(b.player.barrier, 200);
  const a = arena(navi(['AllGuard'])); a.player.invuln = 0; a.player.hp = 100; hitPlayer(a, 40); assert.equal(a.player.hp, 80); assert.equal(a.player.state === 'flinch', false);
});
test('every Patch Card part runs a battle without errors', () => {
  for (const P of PATCH_PARTS) {
    const s = arena(navi([P.name], { attack: 2 })); s.enemies[0].paralyzed = 0; s.enemies[0].think = 0;
    const ins = [{ a: true }, { a: true }, {}, { a: true, dir: 'left' }, { dir: 'up' }, { dir: 'down' }, { b: true }];
    for (let i = 0; i < 900; i++) step(s, ins[Math.floor(i / 23) % ins.length]);
    assert.ok(s.player.hp >= 0, P.name);
  }
});
test('Link / Liberation Navis: power attacks go past level 5 only with AtkDoubl', async () => {
  const { linkStep, linkLevel } = await import('../src/battle/engine.mjs');
  const st = [10, 20, 30, 40, 50, 60, 70];
  assert.deepEqual([1, 5, 6, 10].map(l => linkStep(st, l)), [10, 70, 85, 145]);
  assert.equal(linkLevel({ navi: { attack: 4, patch: {} }, busterUp: 0 }), 5);
  assert.equal(linkLevel({ navi: { attack: 4, patch: { atkDouble: 2 } }, busterUp: 0 }), 10);
});
test('Patch Card part shapes: the planned tile count, all in one piece, inside the board', () => {
  for (const P of PATCH_PARTS) {
    const cells = []; P.compressed.forEach((r, y) => r.forEach((v, x) => v && cells.push([x, y])));
    assert.equal(cells.length, P.tiles, P.name); assert.ok(cells.every(([x, y]) => x >= 1 && x <= 5 && y >= 1 && y <= 5), P.name);
    const key = ([x, y]) => `${x},${y}`, all = new Set(cells.map(key)), seen = new Set([key(cells[0])]), q = [cells[0]];
    while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + dx},${y + dy}`; if (all.has(k) && !seen.has(k)) { seen.add(k); q.push([x + dx, y + dy]); } } }
    assert.equal(seen.size, cells.length, P.name);
  }
});
test('timed panel changes: a Patch Card shot or trail panel goes back to normal after 600 frames (owner, 7 Dec 2026)', () => {
  const g = arena(navi(['PoisSht'])); step(g, { a: true }); step(g, {}); assert.equal(panelType(g, 4, 1), 'poison');
  for (let i = 0; i < 600; i++) step(g, {}); assert.equal(panelType(g, 4, 1), 'normal');
});
