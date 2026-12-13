import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBattle, step, naviBattle } from '../src/battle/engine.mjs';
import BN2 from '../data/bn2-navis.mjs';

test('BN2 Navi data: the 9 BN2-only bosses with the ROM\'s HP and elements (V2 / V3)', () => {
  assert.deepEqual(Object.keys(BN2.navis), ['AirMan', 'QuickMan', 'CutMan', 'FreezeMan', 'Gospel', 'SnakeMan', 'GateMan', 'PlanetMan', 'PharaohMan']);
  assert.deepEqual(BN2.navis.AirMan.variants.map(v => v.hp), [300, 500, 700]);
  assert.deepEqual(BN2.navis.FreezeMan.variants.map(v => [v.name, v.element]), [['FreezeMan', 'aqua'], ['FreezeMan V2', 'aqua'], ['FreezeMan V3', 'aqua']]);
});

test('BN2 AirMan: warps, tornadoes from his back column, fan shots that push, whirlwinds at the end of MegaMan\'s row', () => {
  for (const v of [0, 2]) {
    const t = createBattle({ mode: 'navi', enemies: naviBattle('AirMan', v), seed: 21 }); t.phase = 'battle';
    const e = t.enemies[0]; const seen = new Set(), keys = new Set(); t.player.hp = t.player.maxHp = 1e8;
    for (let i = 0; i < 12000; i++) { if (i === 6000) e.hp = Math.floor(e.maxHp / 3); step(t, {}); seen.add(e.state); t.player.invuln = 0; for (const h of t.hazards) if (h.draw) keys.add(h.draw.key); if (t.player.x === 0 && i % 500 === 0) t.player.x = 2; }
    for (const st of ['tornado2', 'fan2', 'whirl']) assert.ok(seen.has(st), v + ' ' + st);
    for (const k of ['bn2tornado', 'bn2ball', 'bn2whirl']) assert.ok(keys.has(k), k);
    assert.ok(t.player.hp < t.player.maxHp);
  }
});

test('BN2 QuickMan: guarded stance, zips, boomerangs out and back, the slash beside MegaMan (V2 / V3 below half)', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('QuickMan', 2), seed: 5 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 1e8; let boom = false, guarded = false;
  for (let i = 0; i < 20000; i++) { if (i === 8000) e.hp = 200; step(t, {}); seen.add(e.state); if (e.state === 'stance' && e.guard) guarded = true; t.player.invuln = 0; for (const h of t.hazards) if (h.draw?.key === 'bn2boomerang') boom = true; }
  for (const st of ['stance', 'zip', 'throw', 'slash2']) assert.ok(seen.has(st), st);
  assert.ok(boom && guarded); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN2 CutMan: warps, rolling cutters round the edge of MegaMan\'s area, head cut in front of MegaMan, cutter shots', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('CutMan', 1), seed: 8 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 1e8; let ring = false, wave = false;
  for (let i = 0; i < 16000; i++) { if (i % 900 === 0) t.player.x = (t.player.x + 1) % 3; step(t, {}); seen.add(e.state); t.player.invuln = 0; for (const h of t.hazards) { if (h.draw?.key === 'bn2cutter') ring = true; if (h.draw?.key === 'bn2cutwave') wave = true; } }
  for (const st of ['roll', 'head']) assert.ok(seen.has(st), st);
  assert.ok(ring); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN2 FreezeMan: ice field, wind gusts, ice cover with its own HP, icicles and ice spikes', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('FreezeMan', 1), seed: 3 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 1e8; const keys = new Set(); let covered = false;
  for (let i = 0; i < 6000; i++) { step(t, {}); t.player.invuln = 0; for (const h of t.hazards) if (h.draw) keys.add(h.draw.key); if (e.shieldHp > 0) { covered = true; e.shieldHp = 0; e.shieldHit = true; } }
  assert.equal(t.panels[0][0].type, 'ice');
  for (const k of ['bn2wind', 'bn2icicle', 'bn2icespike']) assert.ok(keys.has(k), k);
  assert.ok(covered); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN2 Gospel: bug pieces, shockwave, big wave; copies of AirMan / QuickMan / CutMan below half HP; fire below a quarter', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('Gospel', 0), seed: 5 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 1e8; const seen = new Set(), sprites = new Set(), keys = new Set(); let bug = false;
  step(t, {}); assert.deepEqual(e.cells, [[4, 1], [5, 1]]);
  for (let i = 0; i < 20000; i++) {
    if (i === 6000) e.hp = Math.floor(e.maxHp * 0.4); if (i === 14000) e.hp = Math.floor(e.maxHp * 0.2);
    step(t, {}); t.player.invuln = 0; seen.add(e.state); sprites.add(e.sprite);
    for (const h of t.hazards) if (h.draw) keys.add(h.draw.key); if (t.enemies.some(o => o.sprite === 'bn2gospelbug' && o.hp > 0)) bug = true;
  }
  for (const st of ['wave', 'bigwave', 'copy', 'fire']) assert.ok(seen.has(st), st);
  for (const sp of ['bn2airman', 'bn2quickman']) assert.ok(sprites.has(sp), sp);
  for (const k of ['bn2wave', 'bn2bigwave', 'bn2gospelfire', 'bn2wind']) assert.ok(keys.has(k), k);
  assert.ok(bug); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN2 SnakeMan: hides in his pot while MegaMan shares his row, snakes on MegaMan\'s panel, the lunge below half HP', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('SnakeMan', 2), seed: 4 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 1e8; const seen = new Set(); let guarded = false, long = 0;
  for (let i = 0; i < 8000; i++) {
    if (i === 3000) e.hp = Math.floor(e.maxHp * 0.4);
    t.player.y = Math.floor(i / 400) % 3; step(t, {}); t.player.invuln = 0; seen.add(e.state); if (e.airborne && e.hidden) guarded = true; long = Math.max(long, e.cells?.length ?? 0);
  }
  for (const st of ['pot', 'snakes', 'lunge']) assert.ok(seen.has(st), st);
  assert.ok(guarded); assert.equal(long, 4); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN2 GateMan: warps, marching soldiers that turn to MegaMan\'s row, gate shots down his row, summons below half HP', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('GateMan', 1), seed: 6 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 1e8; const seen = new Set(); let soldiers = 0, shots = false;
  for (let i = 0; i < 9000; i++) {
    if (i === 4000) e.hp = Math.floor(e.maxHp * 0.4);
    if (i % 500 === 0) t.player.y = (t.player.y + 1) % 3;
    step(t, {}); t.player.invuln = 0; seen.add(e.state); soldiers = Math.max(soldiers, t.enemies.filter(o => o.sprite === 'bn2soldier' && o.hp > 0).length);
    if (t.hazards.some(h => h.draw?.key === 'bn2gateshot')) shots = true;
  }
  for (const st of ['warp', 'soldiers', 'shot']) assert.ok(seen.has(st), st);
  assert.ok(soldiers >= 2); assert.ok(shots); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN2 PlanetMan: two orbiting planets that shoot along MegaMan\'s row, a satellite in his front column, gravity and meteors below half HP', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('PlanetMan', 1), seed: 9 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 1e8; const seen = new Set(), keys = new Set(), sprites = new Set();
  for (let i = 0; i < 9000; i++) {
    if (i === 2500) e.hp = Math.floor(e.maxHp * 0.4);
    if (i % 300 === 0) t.player.y = (t.player.y + 1) % 3;
    step(t, {}); t.player.invuln = 0; seen.add(e.state); for (const h of t.hazards) if (h.draw) keys.add(h.draw.key); for (const o of t.enemies) if (o.hp > 0) sprites.add(o.sprite);
    if (i === 2000) { const sat = t.enemies.find(o => o.sprite === 'bn2satellite' && o.hp > 0); if (sat) sat.hp = 0; }
  }
  assert.equal(t.enemies.filter(o => o.sprite === 'bn2planet').length, 2);
  for (const k of ['bn2satellite', 'bn2meteor']) assert.ok(sprites.has(k), k);
  assert.ok(seen.has('gravity')); assert.ok(['bn2flame', 'bn2geyser', 'bn2ring'].some(k => keys.has(k)));
  assert.ok(t.player.hp < t.player.maxHp);
});

test('BN2 PharaohMan: glides up and down, coffins follow MegaMan\'s row and open with lasers, bombs, cubes or wind; the curse', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('PharaohMan', 2), seed: 2 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 1e8; const seen = new Set(), keys = new Set(), cmds = new Set(); const ys = new Set();
  for (let i = 0; i < 8000; i++) {
    if (i % 400 === 0) t.player.y = (t.player.y + 1) % 3;
    step(t, {}); t.player.invuln = 0; seen.add(e.state); ys.add(e.y); for (const h of t.hazards) if (h.draw) keys.add(h.draw.key);
    for (const c of t.enemies) if (c.sprite === 'bn2coffin' && c.cmd) cmds.add(c.cmd);
  }
  assert.ok(seen.has('curse')); assert.ok(ys.size >= 2);
  for (const c of ['move', 'laser']) assert.ok(cmds.has(c), c);
  assert.ok(keys.has('bn2laser')); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN2 confirmed events: FreezeMan freezes every panel after the flash, GateMan summons a gate, PharaohMan lays a curse trap that drops on MegaMan', () => {
  const f = createBattle({ mode: 'navi', enemies: naviBattle('FreezeMan', 0), seed: 1 }); f.phase = 'battle'; f.player.hp = f.player.maxHp = 1e8;
  for (let i = 0; i < 0x41 + 64 + 5; i++) { step(f, {}); f.player.invuln = 0; }
  for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) assert.equal(f.panels[y][x].type, 'ice');
  const g = createBattle({ mode: 'navi', enemies: naviBattle('GateMan', 2), seed: 2 }); g.phase = 'battle'; g.player.hp = g.player.maxHp = 1e8;
  g.enemies[0].hp = Math.floor(g.enemies[0].maxHp * 0.4); let gate = false;
  for (let i = 0; i < 1500; i++) { step(g, {}); g.player.invuln = 0; if (g.enemies.some(o => o.sprite === 'bn2gate' && o.hp > 0)) gate = true; }
  assert.ok(gate);
  const ph = createBattle({ mode: 'navi', enemies: naviBattle('PharaohMan', 0), seed: 3 }); ph.phase = 'battle'; ph.player.hp = ph.player.maxHp = 1e8; let trap = false;
  for (let i = 0; i < 3000; i++) { ph.player.x = 0; step(ph, {}); ph.player.invuln = 0; if (ph.hazards.some(h => h.draw?.key === 'bn2trap')) trap = true; }
  assert.ok(trap); assert.ok(ph.player.hp < ph.player.maxHp);
});

test('BN2 PlanetMan planets: the rectangle track round BN (4,1)–(6,3), weak-element only, refilled once below a quarter HP (green first)', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('PlanetMan', 0), seed: 4 }); t.phase = 'battle'; t.player.hp = t.player.maxHp = 1e8;
  const cells = new Set();
  for (let i = 0; i < 200; i++) { step(t, {}); t.player.invuln = 0; for (const o of t.enemies) if (o.sprite === 'bn2planet') cells.add(o.x + ',' + o.y); }
  for (const c of cells) { const [x, y] = c.split(',').map(Number); assert.ok(x >= 3 && x <= 5 && y >= 0 && y <= 2 && !(x === 4 && y === 1), c); }
  const pl = t.enemies.filter(o => o.sprite === 'bn2planet'); assert.ok(pl.every(o => ['aqua', 'elec', 'wood'].includes(o.onlyElement)));
  pl[0].hp = 0; t.enemies[0].hp = Math.floor(t.enemies[0].maxHp * 0.2); step(t, {});
  assert.ok(t.enemies.some(o => o.sprite === 'bn2planet' && o.hp > 0 && o.type === 3));
});

test('BN2 PharaohMan per the game: Ratton turns at MegaMan\'s column, the curse trap gives Arrows, Eggsnake or Anubis', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('PharaohMan', 2), seed: 7 }); t.phase = 'battle'; t.player.hp = t.player.maxHp = 1e8;
  const seen = new Set(); let turned = false;
  for (let i = 0; i < 30000; i++) {
    t.player.x = 0; if (i % 700 === 0) t.player.y = (t.player.y + 1) % 3;
    step(t, {}); t.player.invuln = 0;
    for (const o of t.enemies) if (o.hp > 0) { seen.add(o.sprite); if (o.sprite === 'bn2bomb' && Math.abs(o.drawY - Math.round(o.drawY)) > 0.05) turned = true; }
    for (const h of t.hazards) if (h.draw) seen.add(h.draw.key);
  }
  assert.ok(seen.has('bn2bomb')); assert.ok(turned);
  assert.ok(['bn2curserock', 'bn2eggsnake', 'bn2anubis'].filter(k => seen.has(k)).length >= 2, [...seen].join());
});
