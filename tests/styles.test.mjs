import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBattle, step, formation, confirmCustom } from '../src/battle/engine.mjs';
import { FORMS, STYLE_SHOTS } from '../data/rules.mjs';

function battle(cross, extra = {}) {
  const s = createBattle({ seed: 4, enemies: formation('Mettaur', 0, 1), navi: { player: 'megaman', cross, flags: new Set(), ...extra } }); confirmCustom(s);
  const e = s.enemies[0]; s.enemies = [e]; e.hp = 2000; e.maxHp = 2000; e.ai = null; e.think = 1e9; e.paralyzed = 1e9; e.x = 4; e.y = s.player.y; s.player.invuln = 1e9;
  return { s, e };
}
const charge = (s, n = 400) => { for (let i = 0; i < Math.max(n, s.chargeTime + 2); i++) step(s, { a: true }); step(s, {}); for (let i = 0; i < 80; i++) step(s, {}); };

test('BN3 style charge shots: element, charge time by Charge level, damage by level', () => {
  for (const [name, el, dmg] of [['ElecGuts', 'elec', 20], ['HeatCust', 'fire', 50], ['AquaTeam', 'aqua', 40], ['WoodShld', 'wood', 10]]) {
    const { s, e } = battle(name); if (el === 'wood') e.x = s.player.x + 2;
    assert.equal(s.chargeTime, FORMS.value[name].shot.times[0], name);
    const hp = e.hp; charge(s);
    assert.ok(hp - e.hp >= dmg, `${name} ${hp - e.hp}`);
  }
  assert.deepEqual(STYLE_SHOTS.value.Elec.times, [301, 251, 211, 171, 131]);
});

test('BN3 Elec style charge paralyses; Shadow style charge turns MegaMan invisible for 80 frames', () => {
  const { s, e } = battle('ElecTeam'); e.paralyzed = 0; charge(s, 320); assert.ok(e.paralyzed > 0 || s.enemies[0].paralyzed > 0);
  const b = battle('HeatShdw'); assert.equal(b.s.chargeTime, 91);
  for (let i = 0; i < 95; i++) step(b.s, { a: true }); step(b.s, {}); step(b.s, {});
  assert.ok(b.s.player.invis > 60);
});

test('BN3 Guts style: Attack +1 and the 5-tap machine gun', () => {
  const { s, e } = battle('HeatGuts'); assert.equal(s.form.bonus, 1);
  const hp = e.hp;
  for (let k = 0; k < 5; k++) { step(s, { a: true }); step(s, {}); step(s, {}); }
  for (let i = 0; i < 60; i++) step(s, {});
  assert.equal(s.player.chip?.name ?? '#GutsGun', '#GutsGun');
  assert.ok(hp - e.hp >= 6 * 2, `${hp - e.hp}`);
});

test('BN3 Shield style starts with a 10 HP barrier; Ground style\'s buster cracks the hit panel', () => {
  assert.equal(battle('AquaShld').s.player.barrier, 10);
  const { s, e } = battle('WoodGrnd');
  step(s, { a: true }); for (let i = 0; i < 20; i++) step(s, {});
  assert.equal(s.panels[e.y][e.x].type, 'cracked');
});

test('BN3 Bug style: one bad and two different good effects each battle', () => {
  const seen = new Set();
  for (let seed = 1; seed < 40; seed++) {
    const s = createBattle({ seed, enemies: formation('Mettaur', 0, 1), navi: { player: 'megaman', cross: 'HeatBug', flags: new Set() } });
    const B = s.styleBug; assert.ok(B); assert.notEqual(B.good[0], B.good[1]);
    assert.ok(B.jam || B.drift || B.drain); seen.add(B.bad);
  }
  assert.ok(seen.size >= 3);
});
