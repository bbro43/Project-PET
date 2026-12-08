import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, step, confirmCustom, formation } from '../src/battle/engine.mjs';
import { panelType } from '../src/battle/panels.mjs';

export function arena(ex = 2, ey = 1, more = []) {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; p.invuln = 1e9; s.enemies = [e];
  for (const o of [e, ...more.map(([x, y]) => { const c = { ...e, id: e.id + 100 + x * 3 + y }; s.enemies.push(c); return c; })]) { o.hp = 1000; o.ai = null; o.think = 1e9; o.paralyzed = 1e9; }
  e.x = ex; e.y = ey; more.forEach(([x, y], k) => { s.enemies[k + 1].x = x; s.enemies[k + 1].y = y; });
  return s;
}
export function use(s, name, frames = 120) { s.queue = [{ id: 990, name, code: '*' }]; step(s, { b: true }); for (let i = 0; i < frames; i++) step(s, {}); }
const lost = s => s.enemies.map(e => 1000 - e.hp);

test('BN4 breath chips: own panel then the 3 panels of the next column, element panels left behind', () => {
  let s = arena(2, 1, [[3, 0], [3, 2]]); use(s, 'Blizzard'); assert.deepEqual(lost(s), [100, 100, 100]); assert.equal(panelType(s, 3, 0), 'ice');
  s = arena(2, 1, [[3, 1]]); use(s, 'HeatBrth'); assert.deepEqual(lost(s), [90, 90]); assert.equal(panelType(s, 2, 1), 'lava');
  s = arena(2, 1); use(s, 'WoodPwdr'); assert.equal(1000 - s.enemies[0].hp, 100); assert.equal(panelType(s, 3, 1), 'grass');
  s = arena(4, 1); use(s, 'ElecShok'); assert.equal(1000 - s.enemies[0].hp, 80); assert.equal(panelType(s, 3, 1), 'cracked'); // region 3: the panel behind each hit panel
});
test('BN4 power tiers of existing chips use their attack with their own damage', () => {
  let s = arena(4, 1); use(s, 'Thunder2', 200); assert.equal(1000 - s.enemies[0].hp, 60);
  s = arena(3, 1); use(s, 'HawkCut2'); assert.equal(1000 - s.enemies[0].hp, 90);
});
test('BN4 FlmLine: the column 2 ahead burns 40 frames; HeatShot / Heat-V / HeatSide burst shapes', () => {
  let s = arena(3, 0, [[3, 2], [4, 1]]); use(s, 'FlmLine1'); assert.deepEqual(lost(s), [70, 70, 0]);
  s = arena(4, 1, [[5, 1], [5, 0], [4, 0]]); use(s, 'HeatShot'); assert.deepEqual(lost(s), [40, 40, 0, 0]);
  s = arena(4, 1, [[5, 0], [5, 2], [4, 0]]); use(s, 'Heat-V'); assert.deepEqual(lost(s), [70, 70, 70, 0]);
  s = arena(4, 1, [[4, 0], [4, 2], [5, 1]]); use(s, 'BublSide'); assert.deepEqual(lost(s), [110, 110, 110, 0]);
});
test('BN4 Elem chips: a 3-flame chain, doubled from the matching panel (which turns normal); MagBolt holds the panel ahead', async () => {
  const { setPanel } = await import('../src/battle/panels.mjs');
  let s = arena(4, 1); use(s, 'ElemIce'); assert.equal(1000 - s.enemies[0].hp, 100);
  s = arena(4, 1); setPanel(s, 1, 1, 'ice'); use(s, 'ElemIce'); assert.equal(1000 - s.enemies[0].hp, 200); assert.equal(panelType(s, 1, 1), 'normal');
  s = arena(5, 1); use(s, 'ElemFlar'); assert.equal(1000 - s.enemies[0].hp, 0);
  s = arena(2, 1); use(s, 'MagBolt1'); assert.equal(1000 - s.enemies[0].hp, 90);
});
test('BN4 family 0x20: Counter hits enemies in a counter window, Molokos run each row, towers rise from cracks / grass', async () => {
  const { setPanel } = await import('../src/battle/panels.mjs');
  let s = arena(4, 0, [[5, 2]]); s.enemies[0].counterT = 10; use(s, 'Counter1'); assert.deepEqual(lost(s), [70, 0]);
  s = arena(4, 0, [[5, 1], [3, 2]]); use(s, 'MokoRus1', 150); assert.deepEqual(lost(s), [60, 60, 60]);
  s = arena(4, 0, [[5, 2]]); setPanel(s, 4, 0, 'cracked'); use(s, 'AquaUp1', 100); assert.deepEqual(lost(s), [110, 0]);
  s = arena(4, 0, [[5, 2]]); setPanel(s, 5, 2, 'grass'); use(s, 'GreenWd1', 100); assert.deepEqual(lost(s), [0, 120]);
});
test('BN4 batch 3: FlmCros, MagShok, HeatSprd / BubSprd, Meteors', () => {
  let s = arena(3, 1, [[2, 1], [4, 1], [3, 0], [5, 1]]); use(s, 'FlmCros1'); assert.deepEqual(lost(s), [300, 300, 300, 300, 0]);
  s = arena(2, 0, [[2, 2]]); use(s, 'MagShok1'); assert.deepEqual(lost(s), [200, 200]);
  s = arena(4, 1, [[3, 0], [5, 2], [4, 0]]); use(s, 'HeatSprd'); assert.deepEqual(lost(s), [300, 300, 300, 300]);
  s = arena(4, 1, [[3, 1]]); use(s, 'Meteors1', 200); assert.deepEqual(lost(s), [0, 250]); // nearest enemy in the row, 5 × 50
  s = arena(4, 0); use(s, 'Meteors2', 200); assert.equal(1000 - s.enemies[0].hp, 0); // no enemy in the row: the nearest enemy panel
});
test('BN4 Repair: MegaMan side objects back to full HP', () => {
  const s = arena(4, 1); use(s, 'RockCube', 200);
  const cube = s.enemies.find(e => e.owner === 'player'); assert.ok(cube); cube.hp = 50;
  use(s, 'Repair', 10); assert.equal(cube.hp, cube.maxHp);
});
test('BN4 BigHamr / GodHammr: a hammer on the panel ahead strikes the next panel; GodHammr hits every enemy', () => {
  let s = arena(3, 1, [[5, 0]]); use(s, 'BigHamr1', 260); assert.deepEqual(lost(s), [160, 0]);
  const cracked = [3, 4, 5].flatMap(x => [0, 1, 2].map(y => panelType(s, x, y))).filter(t => t === 'cracked').length; assert.equal(cracked, 2);
  s = arena(3, 1, [[5, 0]]); use(s, 'GodHammr', 260); assert.deepEqual(lost(s), [250, 250]);
  s = arena(2, 1); use(s, 'BigHamr1', 260); assert.equal(1000 - s.enemies[0].hp, 0); // the panel ahead is taken: no hammer
});
test('BN4 Hole / DrkLine: a hole ahead, a row of holes', () => {
  // Evil-only chips (BN4 ChipData +0x15 = 2): karma under 470
  let s = arena(4, 0); s.karma = 400; use(s, 'Hole', 200); assert.equal(panelType(s, 2, 1), 'broken'); assert.equal(panelType(s, 3, 1), 'normal');
  s = arena(4, 1); s.karma = 400; use(s, 'DrkLine', 200); assert.deepEqual([0, 2, 3, 4, 5].map(x => panelType(s, x, 1)), ['broken', 'broken', 'broken', 'normal', 'broken']); assert.equal(panelType(s, 1, 1), 'normal');
});
test('BN4 WhitWeb: webs on the enemy panels of a row; an enemy on one is hit once', () => {
  let s = arena(4, 0, [[5, 1]]); use(s, 'WhitWeb1', 30); assert.deepEqual(lost(s), [40, 0]);
  s = arena(4, 2); use(s, 'WhitWeb1', 30); assert.equal(1000 - s.enemies[0].hp, 0); s.enemies[0].y = 0; for (let i = 0; i < 5; i++) step(s, {}); assert.equal(1000 - s.enemies[0].hp, 40);
});
test('BN4 TwnFng / BstFang: a fang up and one down, then ahead along those rows', () => {
  let s = arena(4, 0, [[5, 2], [3, 1]]); use(s, 'TwnFng1', 60); assert.deepEqual(lost(s), [70, 70, 0]);
  s = arena(4, 0); use(s, 'BstFang1', 160); assert.equal(1000 - s.enemies[0].hp, 400); // 8 fangs up the top row
});
test('BN4 Binder: a Melody jumps 2 ahead, keeps landing on an enemy it hits, up to 3 landings', () => {
  let s = arena(3, 1); use(s, 'Binder1', 150); assert.equal(1000 - s.enemies[0].hp, 180);
  s = arena(5, 1); use(s, 'Binder1', 150); assert.equal(1000 - s.enemies[0].hp, 120); // misses at 3, lands on 5 twice
});
test('BN4 SeekBom: a thrown bomb on the nearest enemy ahead, any row', () => {
  let s = arena(5, 0, [[4, 2]]); use(s, 'SeekBom1', 80); assert.deepEqual(lost(s), [0, 80]);
});
test('BN4 PropBom: a slow bomb down the row, blowing up on the first enemy, or over the back two columns at the edge', () => {
  let s = arena(4, 1, [[5, 1]]); use(s, 'PropBom1', 200); assert.deepEqual(lost(s), [120, 0]);
  s = arena(5, 0, [[4, 2]]); use(s, 'PropBom1', 300); assert.deepEqual(lost(s), [120, 120]);
});
test('BN4 SandRing: the ring turns the first enemy panel it reaches to sand', () => {
  const s = arena(4, 1); use(s, 'SandRing', 40); assert.equal(panelType(s, 4, 1), 'sand'); assert.equal(1000 - s.enemies[0].hp, 0);
});
test('BN4 PanlSht: panels torn up and thrown down their rows', () => {
  let s = arena(4, 1); use(s, 'PanlSht1', 300); assert.equal(1000 - s.enemies[0].hp, 100); assert.equal(panelType(s, 2, 1), 'broken');
  s = arena(4, 0, [[5, 2]]); use(s, 'PanlSht3', 300); assert.deepEqual(lost(s), [80, 80]); // above and below
});
test('BN4 GutPnch: GutsMan punches the panel ahead of MegaMan', () => {
  let s = arena(3, 1); s.enemies[0].x = 2; use(s, 'GutPnch1', 300); assert.equal(1000 - s.enemies[0].hp, 100); // the panel ahead only
  s = arena(3, 1); use(s, 'GutPnch1', 300); assert.equal(1000 - s.enemies[0].hp, 0);
});
test('BN4 RollAro: Roll shoots an arrow down MegaMan row', () => {
  const s = arena(5, 1); use(s, 'RollAro1', 300); assert.equal(1000 - s.enemies[0].hp, 50);
});
test('BN4 MetlGer: a gear on the front enemy panel of the row rolls inside the enemy area hitting what it meets', () => {
  const s = arena(5, 1); use(s, 'MetlGer1', 400); assert.equal(1000 - s.enemies[0].hp, 100);
  s.enemies[0].x = 3; for (let i = 0; i < 400; i++) step(s, {}); assert.equal(1000 - s.enemies[0].hp, 300); // it rolls back and forth: two more passes
});
test('BN4 NumbrBl: 3 balls down the row, each MegaMan HP mod 100; BN4 power codes', () => {
  const s = arena(4, 1); s.player.hp = 1234; use(s, 'NumbrBl1', 500); assert.equal(1000 - s.enemies[0].hp, 3 * 34);
});
test('BN4 GutsMan chips: slam ahead, cracks, three rocks on the enemy area; SP / DS power codes', () => {
  let s = arena(4, 1); s.enemies[0].x = 2; use(s, 'GutsMan', 400); assert.ok(1000 - s.enemies[0].hp >= 80);
  s = arena(4, 1); use(s, 'GutsMnSP', 400); const cracked = [3, 4, 5].flatMap(x => [0, 1, 2].map(y => panelType(s, x, y))).filter(t => t === 'cracked').length;
  assert.equal(cracked, 2); // SP / DS: mode 2, two enemy panels cracked
});
test('BN4 FireMan chips: 5 flames along the row, each hitting once', () => {
  const s = arena(4, 1, [[2, 1]]); use(s, 'FireMan', 400); assert.deepEqual(lost(s), [100, 100]);
});
test('BN4 AquaMan chips: a faucet ahead sprays the next two panels twice', () => {
  const s = arena(3, 1, [[4, 1]]); use(s, 'AquaMan', 400); assert.deepEqual(lost(s), [140, 140]);
});
test('BN4 SparkMan chips: a spark chain climbing and zig-zagging through the columns ahead', () => {
  const s = arena(2, 0, [[3, 2], [4, 1]]); use(s, 'SparkMan', 400); assert.deepEqual(lost(s), [70, 70, 70]);
});
test('BN4 TopMan chips: tops around the landing panel, TopMan jumps 3 ahead and hits 3 times', () => {
  const s = arena(4, 1, [[3, 0]]); use(s, 'TopMan', 400); assert.deepEqual(lost(s), [60, 20]);
});
test('BN4 BurnerMan chips: a flamethrower over 3 panels ahead and two burners firing down / up the column 2 ahead', () => {
  const s = arena(4, 1, [[3, 1], [3, 2]]); use(s, 'BurnMan', 400); assert.deepEqual(lost(s), [60, 180, 60]); // (3, 1): the flamethrower and both burners
});
test('BN4 ThunMan chips: thunderbolts on the column 3 ahead, top, middle, bottom', () => {
  const s = arena(4, 1, [[4, 0], [4, 2], [5, 1]]); use(s, 'ThunMan', 400); assert.deepEqual(lost(s), [90, 90, 90, 0]);
});
test('BN4 MetalMan chips: a punch on the panel ahead, breaking it when free', () => {
  let s = arena(4, 1); s.enemies[0].x = 2; use(s, 'MetalMan', 300); assert.equal(1000 - s.enemies[0].hp, 160);
  s = arena(4, 1); use(s, 'MetalMan', 300); assert.equal(panelType(s, 2, 1), 'broken');
});
test('BN4 MetalMan chips: held chip button + D-pad moves MetalMan to the enemy', () => {
  const s = arena(4, 1); s.queue = [{ id: 990, name: 'MetalMan', code: '*' }]; step(s, { b: true });
  let n = 0, k = 0;
  for (let i = 0; i < 300; i++) { const vis = s.timestop?.special?.actor?.visible; const dir = vis && n < 2 && k++ % 2 === 0 ? (n++, 'right') : null; step(s, { b: true, dir }); }
  assert.equal(1000 - s.enemies[0].hp, 160);
});
test('BN4 JunkMan chips: every field object thrown at the nearest enemy ahead', () => {
  const s = arena(4, 1); use(s, 'RockCube', 200); const cubes = s.enemies.filter(e => e.kind === 'coil').length; assert.equal(cubes, 1);
  use(s, 'JunkMan', 400); assert.equal(1000 - s.enemies[0].hp, 100); assert.equal(s.enemies.filter(e => e.kind === 'coil').length, 0);
});
test('BN4 WindMan chips: whirlwinds loop down, 2 ahead, up and back', () => {
  const s = arena(3, 2, [[4, 2], [3, 1]]); use(s, 'WindMan', 500); assert.deepEqual(lost(s), [120, 120, 120]);
});
test('BN4 KendoMan chips: dash to the first enemy in the row and slash, then from behind it charge back along the row', () => {
  const s = arena(4, 1); use(s, 'KendoMan', 300); assert.equal(1000 - s.enemies[0].hp, 140); // slash + charge
});
test('BN4 LaserMan chips: one laser hit along the whole row', () => {
  const s = arena(3, 1, [[5, 1], [4, 0]]); use(s, 'LaserMan', 300); assert.deepEqual(lost(s), [100, 100, 0]);
});
test('BN4 VideoMan chips: two 2×2 tape blocks 2 ahead, 3 hits each; MegaMan row gets both', () => {
  const s = arena(3, 1, [[4, 0], [3, 2]]); use(s, 'VideoMan', 400); assert.deepEqual(lost(s), [150, 75, 75]);
});
test('BN4 WoodMan chips: 4–5 wood spikes on random enemy panels', () => {
  let total = 0; for (let k = 0; k < 6; k++) { const s = arena(4, 1, [[3, 0], [5, 2]]); s.seed = k; use(s, 'WoodMan', 400); total += lost(s).filter(d => d === 130).length; }
  assert.ok(total >= 6, 'spikes land on enemies across seeds');
});
test('BN4 ColdMan chips: a kicked ice block down the row', () => {
  const s = arena(4, 1); use(s, 'ColdMan', 300); assert.equal(1000 - s.enemies[0].hp, 100);
});
test('BN4 ColdMan chips: he kicks a field object from behind; it slides into the enemy', () => {
  const s = arena(4, 1); use(s, 'RockCube', 200); const cube = s.enemies.find(e => e.kind === 'coil'); assert.ok(cube);
  use(s, 'ColdMan', 600); assert.ok(1000 - s.enemies[0].hp >= 100);
});
test('BN4 PitRng: 3 boomerangs, bottom row, top row (comes back along the bottom), bottom row', () => {
  for (const [x, y, d] of [[3, 2, 600], [3, 0, 600], [5, 1, 600], [4, 1, 0]]) { const s = arena(x, y); use(s, 'PitRng1', 300); assert.equal(1000 - s.enemies[0].hp, d, `${x},${y}`); }
});
test('BN4 Program Advance recipes form with the app chip names', async () => {
  const { programAdvance } = await import('../src/battle/engine.mjs');
  const pa = l => programAdvance(l.map(([name, code]) => ({ name, code }))).map(c => c.name);
  assert.deepEqual(pa([['TwnFng1', 'A'], ['TwnFng1', 'B'], ['TwnFng1', 'C']]), ['BstFang1']);
  assert.deepEqual(pa([['Boomer', 'J'], ['Boomer', 'K'], ['Boomer', 'L']]), ['PitRng3']);
  assert.deepEqual(pa([['HeatShot', 'B'], ['Heat-V', 'C'], ['HeatSide', 'D']]), ['HeatSprd']);
  assert.deepEqual(pa([['Hole', '*'], ['DrkLine', '*'], ['Anubis', 'A']]), ['PoisPhar']);
  assert.deepEqual(pa([['MagBolt2', 'D'], ['MagBolt2', 'E'], ['MagBolt2', 'F']]), ['MagShok2']);
});
test('BN4 Dark chips: DrkCanon (max HP − HP), DarkBomb (3 ahead), DrkVulcn (24 shots, the panel behind too), DrkSpred (3×3)', () => {
  let s = arena(4, 1); s.player.maxHp = 1000; s.player.hp = 863; use(s, 'DrkCanon'); assert.equal(1000 - s.enemies[0].hp, 137);
  s = arena(4, 1); use(s, 'DarkBomb'); assert.equal(1000 - s.enemies[0].hp, 200);
  s = arena(3, 1, [[4, 1]]); use(s, 'DrkVulcn', 300); assert.deepEqual(lost(s), [480, 480]);
  s = arena(4, 1, [[5, 2], [3, 0]]); use(s, 'DrkSpred'); assert.deepEqual(lost(s), [400, 400, 400]);
});
test('BN4 Gigas: RedSun (5 meteors of 40 then the sun), BlueMoon (one hit 3 ahead), BlakBarr (comes back), SignlRed', async () => {
  let s = arena(4, 1); use(s, 'RedSun', 600); assert.equal(1000 - s.enemies[0].hp, 5 * 40 + 200);
  s = arena(5, 1); use(s, 'RedSun', 600); assert.equal(panelType(s, 4, 1), 'broken'); assert.equal(1000 - s.enemies[0].hp, 0);
  s = arena(4, 1); use(s, 'BlueMoon', 400); assert.equal(1000 - s.enemies[0].hp, 200);
  const { hitPlayer } = await import('../src/battle/engine.mjs');
  s = arena(4, 1); s.karma = 400; use(s, 'BlakBarr'); // Evil-only assert.equal(s.player.barrier, 150); s.player.invuln = 0; hitPlayer(s, 500); assert.equal(s.player.barrier, 0);
  for (let i = 0; i < 0xB4 + 2; i++) step(s, {}); assert.equal(s.player.barrier, 150);
  s = arena(4, 1); use(s, 'SignlRed', 200); const sig = s.enemies.find(o => o.signal); assert.ok(sig && sig.x === 2 && sig.red);
});
test('BN4 MagBolt / MagShok pull (hit modifier 4, 0x80EE10C / 0x800B1C0): enemies slide toward MegaMan, then take the bolt', () => {
  let s = arena(5, 1); s.player.x = 2; use(s, 'MagBolt1'); assert.equal(s.enemies[0].x, 3); assert.equal(1000 - s.enemies[0].hp, 90); // to the front of the enemy side
  s = arena(5, 0, [[4, 2]]); s.player.x = 2; use(s, 'MagShok1'); assert.deepEqual(s.enemies.map(e => e.x), [3, 3]);
});
test('BN4 GutPnch knocks the enemy one panel back (hit modifier 0x21 → 0x20, 0x800B218)', () => {
  const s = arena(3, 1); s.player.x = 2; use(s, 'GutPnch1', 300); assert.equal(s.enemies[0].x, 4); assert.equal(1000 - s.enemies[0].hp, 100);
});
