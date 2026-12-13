import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBattle, confirmCustom, step, formation } from '../src/battle/engine.mjs';
import { stats, LAYOUTS, CROSSES } from '../src/battle/navicust.mjs';
import { LINK_NAVIS } from '../data/link-navis.mjs';

test('Link Navis: eleven, in the game\'s index order, with their B power attacks', () => {
  const L = LINK_NAVIS.value.filter(n => !n.game);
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
  assert.equal(hp0 - e.hp, 1 + 10 * 1); // the press's buster shot + MegaMan's charge damage (owner) // level = Attack 0 + 1
});

test('Link Navi special chip part: only for its Navi, adds a 0 MB 31st chip', async () => {
  const { SPECIAL_PARTS } = await import('../src/battle/navicust.mjs');
  const part = SPECIAL_PARTS.find(P => P.special === 'HeatMan'); assert.equal(part.name, 'HeatPres');
  const on = [{ id: part.id, variant: 0, x: 1, y: 1, rot: 0 }];
  assert.equal(stats(on, LAYOUTS[2], [], 'HeatMan').special, 'HeatPres');
  assert.equal(stats(on, LAYOUTS[2], [], 'megaman').special, undefined);
  const folder = Array.from({ length: 30 }, () => ['Cannon', 'A']);
  const s = createBattle({ folder, navi: { player: 'HeatMan', special: 'HeatPres', flags: new Set() } });
  assert.equal(s.folder.length, 31); assert.equal(s.folder[30].name, 'HeatPres'); assert.equal(s.folder[30].code, 'H');
});

test('HeatMan: HeatPres leaps 3 panels, presses the enemy there and burns the four panels round it, then comes back', () => {
  const s = createBattle({ seed: 5, enemies: formation('Mettaur', 0, 1), navi: { player: 'HeatMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; e.hp = 1000; e.x = p.x + 3; e.y = p.y; e.ai = null; const x0 = p.x;
  s.hand = [{ id: 99, chip: 400, name: 'HeatPres', code: 'H' }]; s.queue = [s.hand[0]];
  step(s, { b: true }); step(s, {});
  for (let i = 0; i < 30 && e.hp === 1000; i++) step(s, {});
  assert.equal(1000 - e.hp, 50 + 20 * 1);
  assert.ok(s.hazards.some(h => h.draw?.key === 'firepillar'));
  for (let i = 0; i < 80; i++) step(s, {});
  assert.equal(p.x, x0); assert.equal(p.state, 'idle'); assert.equal(p.drawX, null);
});

test('ElecMan: Thunderbolt strikes every enemy\'s panel after its 0x14-frame flash', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 3), navi: { player: 'ElecMan', flags: new Set() } }); confirmCustom(s);
  s.player.invuln = 1e9; for (const e of s.enemies) { e.hp = 1000; e.ai = null; }
  assert.equal(s.chargeTime, 110);
  for (let i = 0; i < s.chargeTime + 5; i++) step(s, { a: true });
  step(s, {}); assert.equal(s.player.chip?.name, '#Thunderbolt');
  for (const e of s.enemies) e.hp = 1000; // (the first press's buster shot)
  for (let i = 0; i < 0x14 + 3; i++) step(s, {});
  for (const e of s.enemies) assert.equal(1000 - e.hp, 10 * 1);
});

test('ElecMan: DElecSwd dashes to the enemy in his row, slashes it, warps home', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'ElecMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; e.hp = 1000; e.ai = null; e.x = 5; e.y = p.y; const x0 = p.x; p.invuln = 1e9;
  s.hand = [{ id: 99, chip: 401, name: 'DElecSwd', code: 'E' }]; s.queue = [s.hand[0]];
  step(s, { b: true });
  let maxX = p.x; for (let i = 0; i < 60; i++) { step(s, {}); maxX = Math.max(maxX, p.x); }
  assert.equal(maxX, 4); assert.equal(1000 - e.hp, 40 + 20 * 1);
  for (let i = 0; i < 60; i++) step(s, {});
  assert.equal(p.x, x0); assert.equal(p.state, 'idle');
});
test('ElecMan: DElecSwd stops beside a diagonal enemy and its wide slash hits it', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'ElecMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.y = 1; e.hp = 1000; e.ai = null; e.x = 4; e.y = 0; p.invuln = 1e9;
  s.hand = [{ id: 99, chip: 401, name: 'DElecSwd', code: 'E' }]; s.queue = [s.hand[0]];
  step(s, { b: true });
  let maxX = p.x; for (let i = 0; i < 60; i++) { step(s, {}); maxX = Math.max(maxX, p.x); }
  assert.equal(maxX, 3); assert.equal(1000 - e.hp, 40 + 20 * 1);
});
test('SlashMan: TripleEdge kunai strike their panels twice, then fly and hit', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'SlashMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; e.hp = 1000; e.ai = null; e.x = 4; e.y = 0; p.invuln = 1e9;
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true }); step(s, {}); assert.equal(p.chip?.name, '#TripleEdge');
  assert.equal(s.hazards.filter(h => h.kind === 'fn').length, 3);
  for (let i = 0; i < 120; i++) step(s, {});
  const lvl = 1, dmg = Math.round(10 * lvl / 3); assert.equal(1000 - e.hp, dmg); // the upper kunai (x 1, y 0) flies into it
});
test('SlashMan: RSlash loops down, forward to the enemy column, up, back and home', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'SlashMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; e.hp = 1000; e.ai = null; e.x = 4; e.y = 1;
  s.hand = [{ id: 99, chip: 402, name: 'RSlash', code: 'R' }]; s.queue = [s.hand[0]];
  step(s, { b: true });
  const seen = new Set(); for (let i = 0; i < 400; i++) { step(s, {}); seen.add(p.x + ',' + p.y); }
  for (const c of ['1,2', '4,2', '4,0', '1,0']) assert.ok(seen.has(c), c);
  assert.ok(!seen.has('5,2'));
  assert.equal(1000 - e.hp, 80 + 20 * 1); assert.equal(p.x, 1); assert.equal(p.y, 1); assert.equal(p.state, 'idle');
});
test('SlashMan: RSlash ends early at an obstacle on his route', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'SlashMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; e.hp = 1000; e.ai = null; e.x = 4; e.y = 1;
  s.enemies.push({ id: 900, kind: 'coil', family: 'Cube', name: 'RockCube', owner: 'player', sprite: 'rockcube', x: 2, y: 2, hp: 200, maxHp: 200, anim: 'idle', animT: 0, state: 'idle', stateT: 0, life: 1e9, noHp: true });
  s.hand = [{ id: 99, chip: 402, name: 'RSlash', code: 'R' }]; s.queue = [s.hand[0]];
  step(s, { b: true });
  const seen = new Set(); for (let i = 0; i < 300; i++) { step(s, {}); seen.add(p.x + ',' + p.y); }
  assert.ok(!seen.has('2,2')); assert.equal(e.hp, 1000); assert.equal(p.x, 1); assert.equal(p.state, 'idle');
});
test('EraseMan: HexSickle cuts the column two panels ahead', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'EraseMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; e.hp = 1000; e.ai = null; e.x = 3; e.y = 2; p.invuln = 1e9;
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true }); step(s, {}); assert.equal(p.chip?.name, '#HexSickle');
  for (let i = 0; i < 80; i++) step(s, {});
  assert.equal(1000 - e.hp, 10 * 1); assert.equal(p.state, 'idle');
});
test('EraseMan: EDeletBm beams his row and paralyses', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'EraseMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; e.hp = 1000; e.ai = null; e.x = 5; e.y = 1; p.invuln = 1e9;
  s.hand = [{ id: 99, chip: 403, name: 'EDeletBm', code: 'E' }]; s.queue = [s.hand[0]];
  step(s, { b: true }); for (let i = 0; i < 30; i++) step(s, {});
  assert.equal(1000 - e.hp, 30 + 20 * 1); assert.ok(e.paralyzed > 0 || e.status?.paralyze > 0 || e.para > 0, JSON.stringify(Object.keys(e)));
  for (let i = 0; i < 120; i++) step(s, {}); assert.equal(1000 - e.hp, 50); assert.equal(p.state, 'idle');
});
test('ChargeMan: CrazyLocomotive runs his row with two cars and warps home', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'ChargeMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; e.hp = 1000; e.ai = null; e.x = 4; e.y = 1; p.invuln = 1e9;
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true }); step(s, {}); assert.equal(p.chip?.name, '#CrazyLocomotive'); e.hp = 1000; // (the first press's buster shot)
  let maxX = 0, cars = 0; for (let i = 0; i < 100; i++) { step(s, {}); maxX = Math.max(maxX, p.x); cars = Math.max(cars, s.hazards.filter(h => h.draw?.key === 'traincar').length); }
  assert.equal(maxX, 5); assert.equal(cars, 2); assert.equal(1000 - e.hp, 3 * 3); assert.equal(p.x, 1); assert.equal(p.state, 'idle');
});
test('ChargeMan: VolcChrg drops rocks on the enemies first', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'ChargeMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player; p.invuln = 1e9; for (const e of s.enemies) { e.hp = 1000; e.ai = null; }
  s.hand = [{ id: 99, chip: 404, name: 'VolcChrg', code: 'V' }]; s.queue = [s.hand[0]];
  step(s, { b: true }); for (let i = 0; i < 100; i++) step(s, {});
  for (const e of s.enemies) assert.equal(1000 - e.hp, 30 + 10 * 1);
  assert.equal(p.state, 'idle');
});
test('SpoutMan: AquaHose lobs a water bomb two panels ahead, splashing it and the panel beyond', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'SpoutMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; e.hp = 1000; e.ai = null; e.x = 4; e.y = 1; p.invuln = 1e9;
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true }); step(s, {}); assert.equal(p.chip?.name, '#AquaHose'); e.hp = 1000;
  for (let i = 0; i < 60; i++) step(s, {});
  assert.equal(1000 - e.hp, 10 * 1); assert.equal(p.state, 'idle');
});
test('SpoutMan: DripShwr lands 3 ahead and sprinkles around him', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'SpoutMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player; p.x = 1; p.y = 1; p.invuln = 1e9; s.enemies = s.enemies.slice(0, 1); const e = s.enemies[0]; e.hp = 1000; e.ai = null; e.x = 5; e.y = 1;
  s.hand = [{ id: 99, chip: 405, name: 'DripShwr', code: 'D' }]; s.queue = [s.hand[0]];
  step(s, { b: true }); let seen = false; for (let i = 0; i < 200; i++) { step(s, {}); if (p.x === 4) seen = true; }
  assert.ok(seen); assert.equal(p.x, 1); assert.equal(p.state, 'idle');
  assert.equal(1000 - e.hp, 3 * (20 + 10 * 1)); // horizontal turns at 0, 40, 80 frames
});
test('TomahawkMan: TomahawkSwing chops the 2×3 block ahead', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'TomahawkMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; e.hp = 1000; e.ai = null; e.x = 3; e.y = 0; p.invuln = 1e9;
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true }); step(s, {}); assert.equal(p.chip?.name, '#TomahawkSwing'); e.hp = 1000;
  for (let i = 0; i < 100; i++) step(s, {});
  assert.equal(1000 - e.hp, 10 * 1); assert.equal(p.state, 'idle');
});
test('TomahawkMan: ETomahwk strikes and breaks his row ahead', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'TomahawkMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player; p.x = 1; p.y = 1; p.invuln = 1e9; s.enemies = s.enemies.slice(0, 1); const e = s.enemies[0]; e.hp = 1000; e.ai = null; e.x = 4; e.y = 1;
  s.hand = [{ id: 99, chip: 406, name: 'ETomahwk', code: 'E' }]; s.queue = [s.hand[0]];
  step(s, { b: true }); for (let i = 0; i < 120; i++) step(s, {});
  assert.equal(1000 - e.hp, 100 + 30 * 1); assert.equal(p.state, 'idle');
  assert.equal(s.panels[1][2].type ?? s.panels[2]?.[1]?.type, 'broken');
});
test('Link Navi own programs: pre-installed, required on a board, then working', async () => {
  const { installRequired, requiredPrograms } = await import('../src/battle/navicust.mjs');
  assert.deepEqual(requiredPrograms('TomahawkMan').map(P => P.name), ['SuprArmr']);
  assert.deepEqual(requiredPrograms('HeatMan').map(P => P.name), ['FlotShoe']);
  assert.deepEqual(requiredPrograms('ProtoMan').map(P => P.name), ['Shield']);
  assert.deepEqual(requiredPrograms('SlashMan'), []); assert.deepEqual(requiredPrograms('megaman'), []);
  assert.equal(stats([], LAYOUTS[2], [], 'TomahawkMan').formError?.error, 'required');
  const n = { parts: [], parts2: [], player: 'TomahawkMan' };
  assert.ok(installRequired(n)); assert.equal(n.parts.length, 1);
  const st = stats(n.parts, LAYOUTS[2], n.parts2, 'TomahawkMan');
  assert.equal(st.formError, null); assert.ok(st.flags.has('superArmor'));
  installRequired(n); assert.equal(n.parts.length, 1); // already there: nothing added
  const moved = { parts: [], parts2: n.parts, player: 'TomahawkMan' }; // on page 2 instead: still fine
  assert.equal(stats(moved.parts, LAYOUTS[2], moved.parts2, 'TomahawkMan').formError, null);
});
test('TenguMan: ThrustTengu hits the 3 panels ahead, paralysing at the third', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'TenguMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player; p.x = 1; p.y = 1; p.invuln = 1e9; const a = s.enemies[0]; s.enemies = [a, { ...a, id: 999 }]; const b = s.enemies[1];
  a.hp = b.hp = 1000; a.ai = b.ai = null; a.x = 3; a.y = 0; b.x = 4; b.y = 0;
  p.y = 0; for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true }); a.hp = b.hp = 1000; step(s, {});
  assert.equal(p.chip?.name, '#ThrustTengu'); assert.equal(1000 - a.hp, 10); assert.equal(1000 - b.hp, 10); assert.ok(b.paralyzed > 0);
});
test('TenguMan: FTornado puts a 3-hit tornado on every enemy ahead; his own B+Left gust', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'TenguMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player; p.invuln = 1e9; for (const e of s.enemies) { e.hp = 1000; e.ai = null; }
  s.hand = [{ id: 99, chip: 407, name: 'FTornado', code: 'F' }]; s.queue = [s.hand[0]];
  step(s, { b: true }); for (let i = 0; i < 80; i++) step(s, {});
  for (const e of s.enemies) assert.equal(1000 - e.hp, 3 * 20);
  for (let i = 0; i < 30; i++) step(s, { a: true }); step(s, { a: true, dir: 'left' });
  assert.ok(s.hazards.some(h => h.kind === 'windgust'));
});
test('GroundMan: DrillAttacker drills the enemy ahead three times', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'GroundMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; p.invuln = 1e9; e.hp = 1000; e.ai = null; e.x = 3; e.y = 1;
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true }); step(s, {}); assert.equal(p.chip?.name, '#DrillAttacker'); e.hp = 1000;
  for (let i = 0; i < 120; i++) step(s, {});
  assert.equal(1000 - e.hp, 3 * 3); assert.equal(p.state, 'idle');
});
test('GroundMan: RC Brakr stops at an enemy in his row; with the row clear, nine rocks', () => {
  let s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'GroundMan', flags: new Set() } }); confirmCustom(s);
  let p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; p.invuln = 1e9; s.enemies = [e]; e.hp = 1000; e.ai = null; e.x = 4; e.y = 1;
  s.hand = [{ id: 99, chip: 408, name: 'RC Brakr', code: 'R' }]; s.queue = [s.hand[0]];
  step(s, { b: true }); for (let i = 0; i < 150; i++) step(s, {});
  assert.equal(1000 - e.hp, 40); assert.equal(p.x, 1); assert.equal(p.state, 'idle');
  s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'GroundMan', flags: new Set() } }); confirmCustom(s);
  p = s.player; e = s.enemies[0]; p.x = 1; p.y = 1; p.invuln = 1e9; s.enemies = [e]; e.hp = 1000; e.ai = null; e.think = 1e9; e.paralyzed = 1e9; e.x = 4; e.y = 0;
  s.hand = [{ id: 99, chip: 408, name: 'RC Brakr', code: 'R' }]; s.queue = [s.hand[0]];
  step(s, { b: true }); for (let i = 0; i < 400; i++) step(s, {});
  assert.equal(1000 - e.hp, 9 * 40); assert.equal(p.state, 'idle');
});
test('DustMan: ScrapReborn slides to the first enemy in his row and smashes it', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'DustMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; p.invuln = 1e9; s.enemies = [e]; e.hp = 1000; e.ai = null; e.think = 1e9; e.paralyzed = 1e9; e.x = 4; e.y = 1;
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true }); step(s, {}); assert.equal(p.chip?.name, '#ScrapReborn'); e.hp = 1000;
  for (let i = 0; i < 80; i++) step(s, {});
  assert.equal(1000 - e.hp, 10 * 1); assert.equal(p.state, 'idle');
});
test('DustMan: DustBrk pulls his row in and crushes the panel ahead', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'DustMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 2; p.y = 1; p.invuln = 1e9; s.enemies = [e]; e.hp = 1000; e.ai = null; e.think = 1e9; e.paralyzed = 1e9; e.x = 5; e.y = 1;
  s.hand = [{ id: 99, chip: 409, name: 'DustBrk', code: 'D' }]; s.queue = [s.hand[0]];
  step(s, { b: true }); for (let i = 0; i < 120; i++) step(s, {});
  assert.equal(e.x, 3); assert.equal(1000 - e.hp, 80 + 30 * 1); assert.equal(p.state, 'idle');
});
test('ProtoMan: WideSword power attack cuts the column ahead at 60 + 20 × level; Shield pre-installed; StepSwrd special', async () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'ProtoMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; p.invuln = 1e9; s.enemies = [e]; e.hp = 1000; e.ai = null; e.think = 1e9; e.paralyzed = 1e9; e.x = 2; e.y = 0;
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true }); e.hp = 1000; step(s, {});
  for (let i = 0; i < 60; i++) step(s, {});
  assert.equal(1000 - e.hp, 10 * 1);
  const { requiredPrograms, SPECIAL_PARTS } = await import('../src/battle/navicust.mjs');
  assert.deepEqual(requiredPrograms('ProtoMan').map(P => P.name), ['Shield']);
  assert.equal(SPECIAL_PARTS.find(P => P.special === 'ProtoMan').name, 'StepSwrd');
});
test('BN5 GyroMan: tornado charge at his 7-step damage walked by buster level; B over a hole drops bombs', async () => {
  const L = LINK_NAVIS.value.find(L => L.name === 'GyroMan');
  assert.equal(L.game, 'bn5'); assert.equal(L.chip, null); assert.deepEqual(L.bAttack.charge, [80, 75, 70, 65, 60]);
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'GyroMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; p.invuln = 1e9; s.enemies = [e]; e.hp = 1000; e.ai = null; e.think = 1e9; e.paralyzed = 1e9; e.x = 4; e.y = 1;
  assert.equal(s.chargeTime, 80);
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true }); e.hp = 1000; step(s, {}); assert.equal(p.chip?.name, '#Tornado');
  for (let i = 0; i < 60; i++) step(s, {});
  assert.equal(1000 - e.hp, 3 * 3); // level 1 → step 0 (20); the enemy 3 ahead is in all three steps
  const { requiredPrograms } = await import('../src/battle/navicust.mjs');
  assert.deepEqual(requiredPrograms('GyroMan').map(P => P.name).sort(), ['AirShoes', 'FlotShoe']);
});
test('BN5 SearchMan: SearchSoul\'s scope shots at the nearest enemy, 5 × 10', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'SearchMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; p.invuln = 1e9; s.enemies = [e]; e.hp = 1000; e.ai = null; e.think = 1e9; e.paralyzed = 1e9; e.x = 4; e.y = 0;
  assert.equal(s.chargeTime, 110);
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true }); e.hp = 1000; step(s, {});
  for (let i = 0; i < 80; i++) step(s, {});
  assert.equal(1000 - e.hp, 5 * 2); assert.equal(p.state, 'idle');
});
for (const [name, chip, x, y, expect] of [['MagnetMan', null, 4, 1, 10], ['Meddy', null, 4, 1, 10], ['Colonel', null, 4, 1, 10]]) test(`BN5 ${name}: charged attack lands`, () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: name, flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; p.invuln = 1e9; s.enemies = [e]; e.hp = 1000; e.ai = null; e.think = 1e9; e.paralyzed = 1e9; e.x = x; e.y = y;
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true }); e.hp = 1000; step(s, {});
  for (let i = 0; i < 120; i++) step(s, {});
  assert.equal(1000 - e.hp, expect); assert.equal(p.state, 'idle');
});
for (const [name, x, y, expect] of [['ShadowMan', 4, 2, 10], ['ToadMan', 4, 0, 10], ['KnightMan', 2, 1, 10]]) test(`BN5 ${name}: charged attack lands`, () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: name, flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; p.invuln = 1e9; s.enemies = [e]; e.hp = 1000; e.ai = null; e.think = 1e9; e.paralyzed = 1e9; e.x = x; e.y = y;
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true }); e.hp = 1000; step(s, {});
  for (let i = 0; i < 160; i++) step(s, {});
  assert.ok(1000 - e.hp >= expect, `${1000 - e.hp}`); assert.equal(p.state, 'idle'); assert.deepEqual([p.x, p.y], [1, 1]);
});
test('BN5 NapalmMan: B held fires a shot every 9 frames, no charged attack', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'NapalmMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; p.invuln = 1e9; s.enemies = [e]; e.hp = 1000; e.ai = null; e.think = 1e9; e.paralyzed = 1e9; e.x = 4; e.y = 1;
  for (let i = 0; i < 90; i++) step(s, { a: true });
  assert.ok(1000 - e.hp >= 8 * 1 && 1000 - e.hp <= 10 * 1, `${1000 - e.hp}`);
});
test('BN5 NumberMan: dice 3 ahead', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'NumberMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; p.invuln = 1e9; s.enemies = [e]; e.hp = 1000; e.ai = null; e.think = 1e9; e.paralyzed = 1e9; e.x = 4; e.y = 1;
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true }); e.hp = 1000; step(s, {});
  for (let i = 0; i < 200; i++) step(s, {});
  assert.ok(1000 - e.hp >= 10, `${1000 - e.hp}`); assert.equal(p.state, 'idle');
});
test('BN6 Link Navi chip bonus: none against the CPU, table by NetBattle level', () => {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: 'HeatMan', flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; p.invuln = 1e9; s.enemies = [e]; e.hp = 1000; e.ai = null; e.think = 1e9; e.paralyzed = 1e9; e.x = 2; e.y = 1;
  const fire = (lv) => { s.linkLevel = lv; e.hp = 1000; p.state = 'idle'; s.queue = [{ id: 900 + (lv || 0), name: 'FireBrn1', code: 'A' }]; step(s, { b: true }); for (let i = 0; i < 90; i++) step(s, {}); return 1000 - e.hp; };
  const base = fire(undefined);
  assert.ok(base > 0, `${base}`);
  assert.equal(fire(14) - base, 50);
});
test('BN5 NapalmMan: a fire chip held 120 frames doubles; TomahawkMan (BN6) can\'t charge vs the CPU', () => {
  const run = (navi, hold) => {
    const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { player: navi, flags: new Set() } }); confirmCustom(s);
    const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; p.invuln = 1e9; s.enemies = [e]; e.hp = 1000; e.ai = null; e.think = 1e9; e.paralyzed = 1e9; e.x = 2; e.y = 1;
    s.queue = [{ id: 950, name: 'FireBrn1', code: 'A' }];
    for (let i = 0; i < hold; i++) step(s, { b: true, bHeld: true });
    step(s, {}); for (let i = 0; i < 90; i++) step(s, {}); return 1000 - e.hp;
  };
  const tap = run('NapalmMan', 1), held = run('NapalmMan', 125);
  assert.equal(held, tap * 2, `${tap} ${held}`);
  assert.equal(run('NapalmMan', 100), tap);
});

test('BN4.5 Navis: partner index (stat 0x23), net / mugshot ids from 0x8021AAC, specials from 0x8023320', () => {
  const L = LINK_NAVIS.value.filter(n => n.game === 'bn45');
  assert.deepEqual(L.map(n => [n.name, n.index, n.ow.bn45]), [['Roll', 1, 0x18], ['GutsMan', 2, 0x19], ['WindMan', 3, 0x2B], ['FireMan', 5, 0x26], ['ThunderMan', 6, 0x2F],
    ['MetalMan', 9, 0x2C], ['JunkMan', 10, 0x31], ['WoodMan', 12, 0x1E], ['StarMan', 15, 0x34], ['IceMan', 19, 0x1C], ['PlantMan', 21, 0x3F], ['Bass', 22, 0x39]]);
  assert.deepEqual(L.filter(n => !n.bAttack.mega).map(n => [n.name, n.bAttack.game, n.bAttack.base, n.bAttack.step]), [['Roll', 5, 10, 10], ['GutsMan', 30, 60, 20], ['WindMan', 0, 0, 0], ['FireMan', 10, 20, 10],
    ['ThunderMan', 10, 20, 10], ['MetalMan', 10, 20, 10], ['JunkMan', 10, 20, 10], ['WoodMan', 10, 20, 10], ['StarMan', 0, 0, 0], ['IceMan', 0, 0, 0], ['PlantMan', 0, 0, 0], ['Bass', 0, 0, 0]]);
  const s = createBattle({ navi: { player: 'FireMan', flags: new Set() } }); assert.equal(s.chargeTime, createBattle({}).chargeTime); assert.equal(s.form, null);
});

test('BN4.5 Roll: her special is the bow shot, 10 + 10 × level', () => {
  const s = createBattle({ seed: 5, enemies: formation('Mettaur', 0, 1), navi: { player: 'Roll', flags: new Set() } }); confirmCustom(s);
  const e = s.enemies[0]; e.x = s.player.x + 3; e.y = s.player.y; const hp0 = e.hp; s.player.invuln = 1e9;
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true });
  const hp1 = e.hp; assert.equal(hp0 - hp1, 1); // the buster shot on the press
  step(s, {}); assert.equal(s.player.chip?.name, '#Roll'); assert.equal(s.player.anim, 's07');
  for (let i = 0; i < 40; i++) step(s, {});
  assert.equal(hp1 - e.hp, 10); // MegaMan's charge damage at Attack 0 (owner)
  const t = createBattle({ seed: 5, enemies: formation('Mettaur', 0, 1), navi: { player: 'Roll', attack: 2, flags: new Set() } });
  assert.equal(t.navi.attack, 2);
});

test('BN4.5 GutsMan: warps to the front of his area, punches (animation 0xF) and the fist flies on down the row, then he goes home', () => {
  const s = createBattle({ seed: 5, enemies: formation('Mettaur', 0, 1), navi: { player: 'GutsMan', flags: new Set() } }); confirmCustom(s);
  const e = s.enemies[0]; e.x = 5; e.y = s.player.y; const home = [s.player.x, s.player.y]; s.player.invuln = 1e9; e.think = 1e9; e.ai = null;
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true });
  const hp1 = e.hp; step(s, {}); assert.equal(s.player.chip?.name, '#GutsMan');
  for (let i = 0; i < 8; i++) step(s, {});
  assert.equal(s.player.x, 2); assert.equal(s.player.anim, 's0f');
  for (let i = 0; i < 120; i++) step(s, {});
  assert.equal(hp1 - e.hp, 10);
  assert.deepEqual([s.player.x, s.player.y], home);
});

test('BN4.5 PlantMan: his charge is his BN3 boss\'s thorn vine, creeping through the enemy area toward the nearest enemy', () => {
  const s = createBattle({ seed: 5, enemies: formation('Mettaur', 0, 1), navi: { player: 'PlantMan', flags: new Set() } }); confirmCustom(s);
  const e = s.enemies[0]; e.x = 5; e.y = (s.player.y + 1) % 3; s.player.invuln = 1e9; e.think = 1e9; e.ai = null;
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true });
  const hp1 = e.hp; step(s, {}); assert.equal(s.player.chip?.name, '#PlantMan');
  let segs = 0;
  for (let i = 0; i < 400; i++) { step(s, {}); segs = Math.max(segs, s.hazards.filter(h => h.draw?.key === 'bn3vine').length); }
  assert.ok(segs >= 2, 'segments ' + segs);
  assert.equal(hp1 - e.hp, 3); // MegaMan's charge damage at Attack 0 shared by 3 hits; the vine reaches the Mettaur once
});

test('BN4.5 IceMan: his charge is his BN1 boss\'s ice ball, lobbed onto the nearest enemy and bursting in a plus (aqua)', () => {
  const s = createBattle({ seed: 5, enemies: formation('Mettaur', 0, 1), navi: { player: 'IceMan', flags: new Set() } }); confirmCustom(s);
  const e = s.enemies[0]; e.x = 4; e.y = 0; e.think = 1e9; e.ai = null; s.player.invuln = 1e9;
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true });
  const hp1 = e.hp; step(s, {}); assert.equal(s.player.chip?.name, '#IceMan');
  let ball = false; for (let i = 0; i < 80; i++) { step(s, {}); if (s.hazards.some(h => h.draw?.key === 'bn1iceball')) ball = true; }
  assert.ok(ball); assert.equal(hp1 - e.hp, 10);
});

test('BN4.5 StarMan: his charge is an app-made star fall — three stars on the nearest enemies, the charge damage shared', () => {
  const s = createBattle({ seed: 5, enemies: formation('Mettaur', 0, 1), navi: { player: 'StarMan', flags: new Set() } }); confirmCustom(s);
  const e = s.enemies[0]; s.enemies = [e]; e.hp = 1000; e.x = 4; e.y = 2; e.think = 1e9; e.ai = null; e.paralyzed = 1e9; s.player.invuln = 1e9;
  for (let i = 0; i < s.chargeTime + 15; i++) step(s, { a: true });
  const hp1 = e.hp; step(s, {}); assert.equal(s.player.chip?.name, '#StarMan');
  let star = false; for (let i = 0; i < 80; i++) { step(s, {}); if (s.hazards.some(h => h.draw?.key === 'meteorfx')) star = true; }
  assert.ok(star); assert.equal(hp1 - e.hp, 9);
});
