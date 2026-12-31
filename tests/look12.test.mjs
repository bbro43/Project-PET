// BN1 / BN2 chips against the running games: which panels are hit, for how much and on which frame after the button
// (audit 2026-12-31-bn12-chip-looks.md), and the art keys they use.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBattle, step, CHIP_DATA, chipBehaviour } from '../src/battle/engine.mjs';
import { ARM12, BURST } from '../src/battle/look12.mjs';

function run(name, foes, { frames = 460, setup, each, seed = 5 } = {}) { // foes: the game's panels (1–6, 1–3); MegaMan on (2, 2)
  const s = createBattle({ seed, enemies: foes.map(([x, y]) => ['Mettaur', 0, x - 1, y - 1]), rules: { noCustom: true, passive: true } });
  s.phase = 'battle'; const F = s.enemies.slice(), h = F.map(() => 2000), ev = F.map(() => []); for (const e of F) e.hp = e.maxHp = 2000; setup?.(s);
  s.queue = [{ id: 1, name, code: 'A', bonus: 0 }]; let thaw = null, froze = false;
  for (let t = 1; t < frames; t++) { step(s, { b: t < 4 }); each?.(s, t); if (s.timestop) froze = true; else if (froze && thaw === null) thaw = t; F.forEach((e, i) => { if (e.hp !== h[i]) { ev[i].push([t, h[i] - e.hp]); h[i] = e.hp; } }); }
  return { s, ev, thaw };
}
const near = (ev, want, slack = 1) => { assert.equal(ev.length, want.length); ev.forEach(([t, d], i) => { assert.equal(d, want[i][1]); assert.ok(Math.abs(t - want[i][0]) <= slack, `frame ${t}, the game's ${want[i][0]}`); }); };

test('frames and damage measured in the running games', () => {
  near(run('Heater', [[5, 2], [6, 1]]).ev[0], [[5, 70]]); near(run('Heater', [[5, 2], [6, 1]]).ev[1], [[6, 70]]);
  near(run('CrossGun', [[5, 2], [6, 1], [6, 2]]).ev[1], [[8, 30]]); assert.equal(run('CrossGun', [[5, 2], [6, 1], [6, 2]]).ev[2].length, 0);
  near(run('BubCross', [[4, 2], [5, 1]]).ev[1], [[7, 40]]);
  for (const n of ['FireBlde', 'AquaBlde', 'ElecBlde']) near(run(n, [[4, 2]]).ev[0], [[9, 90]], 0);
  near(run('Twister', [[4, 2]]).ev[0], [14, 17, 21, 25, 29, 33, 37, 41].map(t => [t, 20]));
  near(run('Mindbndr', [[5, 2]]).ev[0], [[7, 30]]); near(run('Wrecker', [[5, 2]]).ev[0], [[53, 80]]); near(run('MagBomb1', [[5, 2]]).ev[0], [[60, 80]]);
  near(run('Trident', [[4, 2]]).ev[0], [[29, 60], [49, 60], [69, 60]]); near(run('TripNdl', [[5, 2]]).ev[0], [[33, 50], [53, 50], [73, 50]]);
});
test('an element ball pops on the first enemy it meets and hits every enemy on the field', () => {
  for (const n of ['AquaBall', 'ElecBall', 'HeatBall']) for (const e of run(n, [[4, 2], [5, 1], [6, 3]]).ev) near(e, [[101, CHIP_DATA[n].damage]], 3);
});
test('PwrCanon bursts 3 × 3 round the first enemy in the row, all of it as the freeze ends', () => {
  let r = run('PwrCanon', [[5, 2], [6, 1], [4, 3]]); for (const e of r.ev) { assert.equal(e.length, 1); assert.equal(e[0][1], 200); assert.ok(Math.abs(e[0][0] - r.thaw) <= 1); }
  r = run('PwrCanon', [[6, 2], [4, 1]]); assert.equal(r.ev[1].length, 0);
  r = run('Drain1', [[5, 2], [6, 2]]); for (const e of r.ev) { assert.equal(e[0][1], 50); assert.ok(Math.abs(e[0][0] - r.thaw) <= 1); }
});
test('Dynamyt1 blasts its line a panel every 8 frames; its art moves on during the time stop', () => {
  const seen = new Set(), r = run('Dynamyt1', [[5, 2], [6, 2]], { each: s => { const d = s.timestop && s.enemies.find(e => e.family === 'Dynamyt'); if (d) seen.add(d.anim); } });
  assert.equal(r.ev[1][0][0] - r.ev[0][0][0], 8); assert.deepEqual(r.ev.map(e => e.map(h => h[1])), [[100], [100]]); assert.deepEqual([...seen], ['s3', 's0']);
});
test('BN2 panel lines change all six panels of the row, people on them or not', () => {
  const { s } = run('IceLine', [[5, 2]]); assert.ok(s.panels[1].every(p => p.type === 'ice'), JSON.stringify(s.panels[1].map(p => p.type)));
});
test('BgRedWav without Heat style: a puff and no throw', () => {
  let anims = new Set(); const r = run('BgRedWav', [[5, 2]], { frames: 30, each: s => anims.add(s.player.anim) }); assert.deepEqual([...anims], ['idle']); assert.equal(r.ev[0].length, 0);
});
test('a flinch during the swing stops the sword', () => {
  const r = run('Sword', [[3, 2]], { frames: 40, each: (s, t) => { if (t === 5) { s.player.state = 'flinch'; s.player.stateT = 0; s.player.chip = null; } } }); assert.equal(r.ev[0].length, 0);
  near(run('Sword', [[3, 2]]).ev[0], [[10, 80]], 0);
});
test('MagicMan can delete a Navi met as a ghost on the net, never a boss', () => {
  const set = g => s => { s.ghost = g; s.enemies[0].family = 'HeatMan'; s.enemies[0].hp = s.enemies[0].maxHp = 2000; };
  const big = g => { let n = 0; for (let seed = 1; seed < 30; seed++) if (run('MagicMan', [[5, 2]], { seed, frames: 700, setup: set(g) }).ev[0].some(h => h[1] >= 1000)) n++; return n; };
  assert.equal(big(false), 0); assert.ok(big(true) > 2);
});
test('every chip with its own arm or burst exists', () => { for (const n of [...Object.keys(ARM12), ...Object.keys(BURST)]) assert.ok(CHIP_DATA[n] && chipBehaviour(n), n); });
