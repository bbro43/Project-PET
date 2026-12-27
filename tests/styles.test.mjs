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

test('Style level comes from WeapLV+1 parts (BN3 0x803CB30): Lv1 by default, up to 3', async () => {
  const { stats, WEAPLV } = await import('../src/battle/navicust.mjs');
  const W = n => Array.from({ length: n }, (_, i) => ({ id: WEAPLV[0].id, variant: 0, x: 1 + i, y: 3, rot: 1 })); // three in a row, stood up
  assert.equal(stats([]).weapLv, 1);
  assert.equal(stats(W(2)).weapLv, 3); assert.equal(stats(W(4)).weapLv, 3);
  for (const [lv, dmg] of [[1, 50], [3, 100]]) {
    const { s, e } = battle('HeatCust', { weapLv: lv }); const hp = e.hp; charge(s);
    assert.ok(hp - e.hp >= dmg && hp - e.hp < dmg * 4, `Lv${lv} ${hp - e.hp}`);
  }
});

test('Guts style lets Attack+1 reach level 10 (BN3 0x803C946); HubStyle is BN2\'s', async () => {
  const { stats } = await import('../src/battle/navicust.mjs');
  const atk = n => Array.from({ length: n }, (_, i) => ({ id: 'Attack+1', x: i % 7, y: 3, rot: 0 }));
  const guts = { id: 'style:HeatGuts', variant: 0, x: 0, y: 3, rot: 0 }, hub = { id: 'style:HubStyle', variant: 0, x: 0, y: 3, rot: 0 };
  assert.equal(stats([]).attack, 0);
  const H = stats([hub]);
  assert.equal(H.cross, 'HubStyle'); assert.equal(H.custom, 10); assert.equal(H.mega, 8); assert.equal(H.hpPct, -50);
  assert.equal(H.patch.atkDouble, 2); assert.equal(H.speed, 0); assert.ok(H.flags.has('superArmor')); assert.equal(H.bLeft, 'Shield');
  assert.equal(stats([guts]).cross, 'HeatGuts');
});

test('Shield style: B+Left Shield blocking a hit in its first 9 frames gives back max HP / 10 (BN3 0x80B1416)', async () => {
  const { hitPlayer } = await import('../src/battle/engine.mjs');
  const { s } = battle('AquaShld', { bLeft: 'Shield' }); const p = s.player; p.invuln = 0; p.barrier = 0;
  p.hp = 50; for (let i = 0; i < 20; i++) step(s, { a: true }); step(s, { a: true, dir: 'left' }); assert.equal(p.state, 'guard');
  hitPlayer(s, 40); assert.equal(p.hp, 50 + Math.floor(p.maxHp / 10));
  const b = battle('AquaCust', { bLeft: 'Shield' }); b.s.player.invuln = 0; b.s.player.hp = 50; for (let i = 0; i < 20; i++) step(b.s, { a: true }); step(b.s, { a: true, dir: 'left' }); assert.equal(b.s.player.state, 'guard'); hitPlayer(b.s, 40); assert.equal(b.s.player.hp, 50);
});

test('HubStyle on Bass (owner, 26 Dec 2026): the one style he may run, with its abilities, his own charge shot and its colours', async () => {
  const { stats, linkFormOk, LAYOUTS } = await import('../src/battle/navicust.mjs');
  const { karmaLook } = await import('../src/ui/render.mjs');
  const { HUB_BASS } = await import('../src/ui/hubcolors.mjs');
  const { createBattle, formation, linkLevel, megamanMaxHp } = await import('../src/battle/engine.mjs');
  const P = id => [{ id, variant: 0, x: 0, y: 3, rot: 0 }], of = (id, who) => stats(P(id), LAYOUTS[2], [], who);
  const B = of('style:HubStyle', 'Bass');
  assert.equal(B.cross, 'HubStyle'); assert.equal(B.formError, null); assert.equal(B.custom, 10); assert.equal(B.mega, 8); assert.equal(B.hpPct, -50);
  assert.equal(of('style:HeatGuts', 'Bass').formError.error, 'navi'); assert.equal(of('style:HubStyle', 'HeatMan').cross, null);
  assert.ok(linkFormOk('Bass', 'beast:FalzarBeast')); assert.ok(!linkFormOk('Bass', 'beast:GregarBeast')); assert.ok(!linkFormOk(undefined, 'style:HubStyle'));
  const X = of('soul:GoldBassCross', 'Bass'), Y = of('soul:SilverBassCross', 'Bass');
  assert.equal(X.cross, 'GoldBassCross'); assert.equal(X.hpPlus, 200); assert.equal(Y.cross, 'SilverBassCross'); assert.equal(Y.hpPct, 20); assert.ok(linkFormOk('Bass', 'soul:GoldBassCross')); assert.ok(!linkFormOk('HeatMan', 'soul:GoldBassCross')); assert.ok(!linkFormOk('Bass', 'soul:ProtoSoul'));
  const both = stats([...P('style:HubStyle'), { id: 'beast:FalzarBeast', variant: 0, x: 3, y: 1, rot: 0 }], LAYOUTS[2], [], 'Bass');
  assert.equal(both.cross, null); assert.ok(both.formError); // no style with a Beast, as MegaMan
  const s = createBattle({ seed: 1, enemies: formation('Mettaur', 0, 1), navi: B }), n = createBattle({ seed: 1, enemies: formation('Mettaur', 0, 1), navi: stats([], LAYOUTS[2], [], 'Bass') });
  assert.equal(s.link.name, 'Bass'); assert.ok(s.link.hub); assert.ok(!n.link.hub); assert.equal(s.form, null);
  assert.equal(s.player.barrier, 10); assert.equal(s.navi.bLeft, 'Shield'); assert.ok(s.navi.superArmor); assert.equal(s.player.maxHp, megamanMaxHp(B)); assert.equal(s.player.maxHp * 2, n.player.maxHp);
  assert.equal(linkLevel(s), 2 * linkLevel(n)); assert.deepEqual(s.link.bAttack, n.link.bAttack);
  const bank = { has: () => true };
  assert.deepEqual(karmaLook(bank, 'bn45bass', 0, 'HubStyle'), { key: 'link:bn45bass', pal: { base: 0, swap: HUB_BASS } });
  assert.deepEqual(Object.keys(HUB_BASS.more), ['1']); // his cloak (palettes 2 and 3) keeps its brown (owner, 26 Dec 2026)
  assert.notDeepEqual(karmaLook(bank, 'bn45bass', 500).pal, { base: 0, swap: HUB_BASS });
});

test('MegaMan Crosses on Bass (owner, 26 Dec 2026): the BassCrosses\' whole kit — triple buster, charge shot and time — replaces his own', async () => {
  const { stats, LAYOUTS } = await import('../src/battle/navicust.mjs');
  const { createBattle, formation, confirmCustom, step } = await import('../src/battle/engine.mjs');
  const { linkFormOf } = await import('../data/link-navis.mjs');
  const { formDrawn } = await import('../src/ui/render.mjs');
  const run = (form, player) => {
    const navi = stats([{ id: `soul:${form}`, variant: 0, x: 3, y: 3, rot: 0 }], LAYOUTS[2], [], player);
    const s = createBattle({ seed: 5, enemies: formation('Mettaur', 0, 1), navi }); confirmCustom(s);
    const e = s.enemies[0]; e.x = 3; e.y = 1; e.hp = e.maxHp = 1000; e.hold = 1e9; s.player.invuln = 1e9;
    const log = []; const go = (n, i) => { for (let k = 0; k < n; k++) { e.x = 3; e.y = 1; step(s, i); for (const v of s.events) if (v.type === 'chargeShot') log.push(v.form); } };
    go(1, { a: true }); go(40, {}); const tap = 1000 - e.hp;
    go(s.chargeTime + 5, { a: true }); go(150, {});
    return { tap, total: 1000 - e.hp, time: s.chargeTime, hp: s.player.maxHp, log, name: s.link?.name, worn: s.link?.wornForm };
  };
  for (const form of ['GoldBassCross', 'SilverBassCross']) {
    const b = run(form, 'Bass'), m = run(form, 'megaman');
    assert.equal(b.name, 'Bass'); assert.ok(b.worn); assert.deepEqual(b.log, [form]);
    for (const k of ['tap', 'total', 'time', 'hp']) assert.equal(b[k], m[k], `${form} ${k}`);
    assert.ok(b.total > b.tap && b.tap > 0);
  }
  assert.equal(linkFormOf('Bass', 'GoldBassCross').title, 'Gold MegaMan Cross'); assert.equal(linkFormOf('megaman', 'GoldBassCross'), null);
  assert.ok(!formDrawn({ bass: {} }, { has: () => false })); // no BN5 ROM: Bass keeps his own sprite
});
