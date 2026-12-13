import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, step, naviBattle } from '../src/battle/engine.mjs';
import BN3 from '../data/bn3-navis.mjs';

test('BN3 Navi data: the 15 BN3-only bosses with the ROM\'s HP, elements and names (V2 / V3 / Ω)', () => {
  assert.deepEqual(Object.keys(BN3.navis), ['FlashMan', 'BeastMan', 'BubbleMan', 'DesertMan', 'PlantMan', 'FlameMan', 'DrillMan', 'Alpha', 'Punk', 'KingMan', 'MistMan', 'BowlMan', 'DarkMan', 'JapanMan', 'Serenade']);
  assert.deepEqual(BN3.navis.FlashMan.variants.map(v => [v.name, v.hp, v.element]), [['FlashMan', 300, 'elec'], ['FlashMan V2', 500, 'elec'], ['FlashMan V3', 700, 'elec'], ['FlashMan Ω', 1500, 'elec']]);
});

test('BN3 FlashMan: roams, shoots spark chains, sparks the column ahead, sets lamps that paralyse', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('FlashMan', 2), seed: 7 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 99999;
  let bullet = false, spark = false, lamp = false, paralysed = false;
  assert.equal(e.name, 'FlashMan V3'); assert.equal(e.hp, 700); assert.equal(e.sprite, 'bn3flashman');
  for (let i = 0; i < 15000; i++) {
    if (i === 7000) e.hp = Math.floor(e.maxHp / 3);
    if (i % 450 === 0) t.player.y = (t.player.y + 1) % 3;
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    if (t.player.paralyzed > 0) { paralysed = true; t.player.paralyzed = 0; t.player.state = 'idle'; }
    for (const h of t.hazards) { if (h.draw?.seq === 'bullet') bullet = true; if (h.draw?.seq?.startsWith('sparkFx')) spark = true; }
    if (t.enemies.some(o => o.sprite === 'bn3flashman' && o.kind === 'coil')) lamp = true;
  }
  for (const st of ['shot', 'spark', 'lamps', 'settle']) assert.ok(seen.has(st), st);
  assert.ok(bullet && spark && lamp && paralysed, JSON.stringify({ bullet, spark, lamp, paralysed }));
  assert.ok(t.player.hp < t.player.maxHp);
});

test('BN3 PlantMan: seed shots down his row, a thorn vine that creeps toward MegaMan, flowers on MegaMan\'s side that throw petals', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('PlantMan', 2), seed: 9 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 99999;
  let seeds = false, vines = 0, flower = false, petals = false;
  assert.equal(e.name, 'PlantMan V3'); assert.equal(e.hp, 1700); assert.equal(e.element, 'wood');
  for (let i = 0; i < 20000; i++) {
    if (i === 6000) e.hp = Math.floor(e.maxHp / 3);
    if (i % 450 === 0) t.player.y = (t.player.y + 1) % 3;
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    for (const h of t.hazards) { if (h.draw?.seq === 'seeds') seeds = true; if (h.draw?.seq === 'petals') petals = true; }
    vines = Math.max(vines, t.enemies.filter(o => o.sprite === 'bn3vine' && o.hp > 0).length);
    if (t.enemies.some(o => o.anim?.startsWith('flower') && o.hp > 0)) flower = true;
  }
  for (const st of ['seed', 'vine', 'flowers']) assert.ok(seen.has(st), st);
  assert.ok(seeds && vines >= 2 && flower && petals, JSON.stringify({ seeds, vines, flower, petals }));
  assert.ok(t.player.hp < t.player.maxHp);
});

test('BN3 BeastMan: roams, pounces beside MegaMan and slashes, rushes across the field, throws claws and lunges with his head', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('BeastMan', 2), seed: 11 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 99999;
  let claw = false, head = false;
  assert.equal(e.name, 'BeastMan V3'); assert.equal(e.hp, 900);
  for (let i = 0; i < 20000; i++) {
    if (i === 6000) e.hp = Math.floor(e.maxHp / 3);
    if (i % 450 === 0) t.player.y = (t.player.y + 1) % 3;
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    if (t.hazards.some(h => h.draw?.seq === 'claw')) claw = true; if (e.anim === 'head') head = true;
  }
  for (const st of ['rush', 'pounce', 'claws', 'settle']) assert.ok(seen.has(st), st);
  assert.ok(claw && head); assert.ok(t.player.hp < t.player.maxHp);
});
