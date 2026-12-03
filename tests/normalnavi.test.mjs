import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stats, LAYOUTS, COLOR_PARTS } from '../src/battle/navicust.mjs';
import { createBattle, confirmCustom, step } from '../src/battle/engine.mjs';
import { nnSwap, nnSwapOW, nnOWAnim, nnBusterSwap } from '../src/ui/nncolors.mjs';

const at = id => ({ id, variant: 0, x: 1, y: 3, rot: 0 });
test('Normal Navi: colour programs run only on it, the forms only on MegaMan', () => {
  assert.equal(COLOR_PARTS.length, 5);
  const n = stats([at('color:HeatColor')], LAYOUTS[2], [], 'normal');
  assert.equal(n.cross, 'HeatColor'); assert.equal(n.formError, null); assert.equal(n.player, 'normal');
  assert.equal(stats([at('color:HeatColor')], LAYOUTS[2], [], 'megaman').formError.error, 'navi');
  assert.equal(stats([at('cross:HeatCross')], LAYOUTS[2], [], 'normal').formError.error, 'navi');
  assert.equal(stats([at('cross:HeatCross')], LAYOUTS[2], [], 'megaman').cross, 'HeatCross');
});

test('Normal Navi: a colour gives its element (weakness) in battle', () => {
  const s = createBattle({ navi: { cross: 'AquaColor', player: 'normal', flags: new Set() } });
  assert.equal(s.playerNavi, 'normal'); assert.equal(s.form.element, 'aqua'); assert.ok(s.form.color);
  assert.equal(createBattle({ navi: { cross: null, player: 'normal', flags: new Set() } }).form, null);
});

test('Normal Navi colours: shade ramps in palette slots 2–10 (battle) and 2–9 (net); net walks by direction', () => {
  const sw = nnSwap('#d83820', '#f0d040');
  assert.deepEqual(Object.keys(sw).map(Number), [2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.ok(sw[4][0] > sw[4][1] && sw[4][0] > sw[4][2], 'the base body shade is red');
  assert.ok(sw[2].reduce((a, b) => a + b) > sw[6].reduce((a, b) => a + b), 'light to dark');
  assert.deepEqual(Object.keys(nnSwapOW('#2868d8', '#ffffff')).map(Number), [2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual([0, 4, 5, 8, 9, 10, 11, 12, 15, 16, 17, 23].map(nnOWAnim), [30, 25, 5, 23, 8, 9, 9, 10, 11, 23, 8, 11]); // straight up: back walk 23 / stand 30; straight down standing: front 25
  const b = nnBusterSwap('#d83820', '#f0d040');
  assert.deepEqual(Object.keys(b).map(Number), [2, 3, 4, 5, 6, 7, 8, 9]); assert.deepEqual(b[2], sw[3]);
});

test('Normal Navi: a colour program fires its element\'s BN4 Soul charge shot; NullColor the plain one', () => {
  const want = { HeatColor: ['FireSoul', 'flamechain', 'fire'], AquaColor: ['AquaSoul', 'soulshots', 'aqua'], WoodColor: ['WoodSoul', 'formarea', 'wood'], ElecColor: ['ThunderSoul', 'shot', 'elec'] };
  for (const [c, [soul, kind, el]] of Object.entries(want)) {
    const s = createBattle({ seed: 3, navi: { cross: c, player: 'normal', flags: new Set() } }); confirmCustom(s);
    assert.ok(s.formShot, c); assert.equal(s.form.shot.def.kind, kind); assert.equal(s.form.shot.element, el);
    s.player.invuln = 1e9; let used = null;
    for (let i = 0; i < s.chargeTime + 20; i++) { step(s, { a: true }); }
    step(s, {}); used = s.player.chip?.name;
    assert.equal(used, '#' + soul, c);
  }
  const n = createBattle({ navi: { cross: 'NullColor', player: 'normal', flags: new Set() } });
  assert.ok(!n.formShot);
});
