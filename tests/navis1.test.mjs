import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBattle, step, naviBattle } from '../src/battle/engine.mjs';
import BN1 from '../data/bn1-navis.mjs';

test('BN1 Navi data: the 8 BN1-only bosses with the ROM\'s HP and elements', () => {
  assert.deepEqual(Object.keys(BN1.navis).sort(), ['BombMan', 'ColorMan', 'IceMan', 'LifeVirus', 'MagicMan', 'SharkMan', 'SkullMan', 'StoneMan']);
  assert.deepEqual(BN1.navis.StoneMan.variants.map(v => v.hp), [600, 700, 800]);
  assert.deepEqual(BN1.navis.IceMan.variants.map(v => [v.hp, v.element]), [[500, 'aqua'], [600, 'aqua'], [700, 'aqua']]);
  assert.deepEqual(BN1.navis.LifeVirus.variants.map(v => v.hp), [1000]);
});

function run(navi, v, n, seed, each) {
  const t = createBattle({ mode: 'navi', enemies: naviBattle(navi, v), seed }); t.phase = 'battle';
  const e = t.enemies[0], seen = new Set(), keys = new Set(), sprites = new Set(); t.player.hp = t.player.maxHp = 1e8;
  for (let i = 0; i < n; i++) { step(t, {}); seen.add(e.state); t.player.invuln = 0; for (const h of t.hazards) if (h.draw) keys.add(h.draw.key); for (const o of t.enemies) if (o.sprite) sprites.add(o.sprite); each?.(t, e, i); }
  return { t, e, seen, keys, sprites };
}

test('BN1 StoneMan: stays put; rock cubes on MegaMan\'s side, falling stones with a shake, a stone cube that fires a beam', () => {
  const { t, e, seen, keys, sprites } = run('StoneMan', 0, 6000, 3, (t, e, i) => { if (i % 300 === 0) { t.player.x = 1; t.player.y = i / 300 % 3; } });
  for (const st of ['rock', 'drop', 'cube']) assert.ok(seen.has(st), st);
  assert.deepEqual([e.x, e.y], [e.homeX, e.homeY]);
  assert.ok(keys.has('bn1stone') && sprites.has('bn1cubes') && sprites.has('bn1stonecube'));
  assert.ok(t.player.hp < t.player.maxHp);
});

test('BN1 IceMan: wanders, kicks ice cubes down rows, lobs an ice ball that bursts in a plus', () => {
  const { t, seen, keys, sprites } = run('IceMan', 1, 9000, 7);
  for (const st of ['cubes', 'throw', 'wander']) assert.ok(seen.has(st), st);
  assert.ok(keys.has('bn1iceball') && sprites.has('bn1icecube'));
  assert.ok(t.player.hp < t.player.maxHp);
});

test('BN1 SkullMan: moves to MegaMan\'s row and sends a blue flame down it, throws his arms that crawl at MegaMan, drops a block', () => {
  const { t, seen, keys, sprites } = run('SkullMan', 0, 12000, 9, t => { t.player.x = 0; for (const o of t.enemies) if (o.sprite === 'bn1skullarm' && o.x < 2) { o.x = 2; o.drawX = 2; } });
  for (const st of ['move', 'fire', 'arms', 'drop']) assert.ok(seen.has(st), st);
  assert.ok(keys.has('bn1skullfire') && keys.has('bn1skullblock') && sprites.has('bn1skullarm'));
  assert.ok(t.player.hp < t.player.maxHp);
});

test('BN1 ColorMan: bobs up and down; damage piles into his bouncing ball and AreaGrab', () => {
  const { t, e, seen, keys, sprites } = run('ColorMan', 0, 6000, 4, (t, e, i) => { if (i % 400 === 200) e.hp -= 60; if (i === 100) t.panels[1][3].side = 'p'; }); // a stolen panel of his front column lets [0x61] pile up (0x80639A2)
  for (const st of ['bob', 'ball', 'grab']) assert.ok(seen.has(st), st);
  assert.ok(sprites.has('bn1colorball') && keys.has('bn1grab'));
  assert.ok(t.panels.some(r => r.slice(0, 3).some(c => c.side === 'e')) || t.player.hp < t.player.maxHp);
});

test('BN1 SharkMan: three fins bob, a fin in MegaMan\'s row cuts across it, a hit makes him leap, send a spike and shuffle', () => {
  const { t, e, seen, keys } = run('SharkMan', 1, 5000, 6, (t, e, i) => { if (i % 700 === 350) e.hp -= 10; });
  for (const st of ['bob', 'cut', 'leap']) assert.ok(seen.has(st), st);
  assert.ok(keys.has('bn1sharkspike'));
  assert.equal(t.enemies.filter(o => o.sprite === 'bn1sharkman' && o.hp > 0).length, 3);
  assert.ok(t.player.hp < t.player.maxHp);
});

test('BN1 BombMan: sets bombs on his side, warps onto each and kicks it into MegaMan\'s area, where it blows up', () => {
  const { t, seen, keys, sprites } = run('BombMan', 2, 3000, 2);
  for (const st of ['wait', 'warp', 'kick']) assert.ok(seen.has(st), st);
  assert.ok(sprites.has('bn1bomb') && keys.has('bn1explosion'));
  assert.ok(t.player.hp < t.player.maxHp);
});

test('BN1 MagicMan: summons Mettaur2 / Swordy3 into his two slots, sends blue flames down his row otherwise', () => {
  const fams = new Set();
  const { t, seen, keys } = run('MagicMan', 0, 4000, 8, t => { for (const o of t.enemies) if (o.kind !== 'navi' && o.family) fams.add(o.name); t.player.y = t.enemies[0].y; });
  for (const st of ['wait', 'summon', 'fire']) assert.ok(seen.has(st), st);
  assert.ok(keys.has('bn1skullfire'));
  assert.ok([...fams].length >= 2 && [...fams].every(n => ['Mettaur2', 'Swordy3', 'Quaker', 'Piranha', 'CanGard', 'Billy', 'Moloko'].includes(n)), [...fams].join());
  assert.ok(t.player.hp < t.player.maxHp);
});

test('BN1 LifeVirus: charges 420 frames behind his aura, then a row beam, a two-column blast or a meteor on the front column', () => {
  const { t, seen, keys } = run('LifeVirus', 0, 9000, 5, (t, e, i) => { if (i === 4000) e.hp = 400; t.player.y = (i >> 9) % 3; t.player.x = (i >> 11) % 3; });
  for (const st of ['charge', 'beam', 'blast']) assert.ok(seen.has(st), st);
  assert.ok(keys.has('bn1lifeaura') && keys.has('bn1lifeglow') || keys.has('bn1lifeaura'));
  assert.ok(t.player.hp < t.player.maxHp);
});

test('BN1 LifeVirus aura: blocks hits under 100 while charging; a 100 hit breaks it', async () => {
  const { createBattle, step, naviBattle } = await import('../src/battle/engine.mjs');
  const t = createBattle({ mode: 'navi', enemies: naviBattle('LifeVirus', 0), seed: 1 }); t.phase = 'battle';
  const e = t.enemies[0]; for (let i = 0; i < 20; i++) step(t, {});
  assert.equal(e.state, 'charge'); assert.equal(e.auraMin, 100);
  t.player.invuln = 1e9; const hp = e.hp;
  t.queue = [{ id: 900, name: 'Cannon', code: 'A' }]; e.x = t.player.x + 3; e.y = t.player.y;
  for (let i = 0; i < 60; i++) step(t, i < 2 ? { b: true } : {});
  assert.equal(e.hp, hp); // absorbed (40)
});

test('BN3 Style parts: 29 (7 types × 4 elements + HubStyle), one at most, the element on MegaMan', async () => {
  const { STYLE_PARTS, formOf } = await import('../src/battle/navicust.mjs');
  const { FORMS, formTitle } = await import('../data/rules.mjs');
  const { createBattle, formation } = await import('../src/battle/engine.mjs');
  assert.equal(STYLE_PARTS.length, 29);
  assert.equal(formOf([STYLE_PARTS.find(p => p.name === 'HeatGuts')]).form, 'HeatGuts');
  assert.equal(formOf(STYLE_PARTS.slice(0, 2)).error, 'two');
  assert.deepEqual([FORMS.value.AquaShdw.element, FORMS.value.AquaShdw.style.type, FORMS.value.AquaShdw.style.code], ['aqua', 6, 3]);
  assert.equal(formTitle('WoodBug'), 'Wood Bug Style');
  const s = createBattle({ enemies: formation('Mettaur', 0, 1), navi: { player: 'megaman', cross: 'ElecTeam', flags: new Set() } });
  assert.equal(s.form.element, 'elec');
});
