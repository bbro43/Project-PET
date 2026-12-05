import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBattle, confirmCustom, step, formation } from '../src/battle/engine.mjs';
import { stats, LAYOUTS, CROSSES } from '../src/battle/navicust.mjs';
import { LINK_NAVIS } from '../data/link-navis.mjs';

test('Link Navis: eleven, in the game\'s index order, with their B power attacks', () => {
  const L = LINK_NAVIS.value;
  assert.deepEqual(L.map(n => n.name), ['HeatMan', 'ElecMan', 'SlashMan', 'EraseMan', 'ChargeMan', 'SpoutMan', 'TomahawkMan', 'TenguMan', 'GroundMan', 'DustMan', 'ProtoMan']);
  assert.deepEqual(L.map(n => n.index), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  const H = L[0].bAttack; assert.equal(H.name, 'HeatArm'); assert.deepEqual([H.base, H.step], [20, 20]); assert.deepEqual(H.charge, [90, 80, 70, 65, 60]);
});

test('Link Navi: MegaMan\'s baseline HP, its own charge time, no form parts', () => {
  const s = createBattle({ navi: { player: 'HeatMan', flags: new Set() } });
  assert.equal(s.link.name, 'HeatMan'); assert.equal(s.player.maxHp, createBattle({}).player.maxHp); assert.equal(s.chargeTime, 90);
  const st = stats([{ id: CROSSES[0].id, variant: 0, x: 2, y: 2, rot: 0 }], LAYOUTS[2], [], 'HeatMan');
  assert.equal(st.cross, null);
});

test('HeatMan: HeatArm burns the panel ahead and the three two ahead', () => {
  const s = createBattle({ seed: 5, enemies: formation('Mettaur', 0, 1), navi: { player: 'HeatMan', flags: new Set() } }); confirmCustom(s);
  const e = s.enemies[0]; e.x = s.player.x + 2; e.y = s.player.y; const hp0 = e.hp; s.player.invuln = 1e9;
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true });
  step(s, {}); assert.equal(s.player.chip?.name, '#HeatArm');
  for (let i = 0; i < 20; i++) step(s, {});
  assert.equal(hp0 - e.hp, 20 + 20 * 1); // level = Attack 0 + 1
});
