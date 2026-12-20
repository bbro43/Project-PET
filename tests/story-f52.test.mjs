// F52–F77 (20 Dec 2026): scripted walks along the screen diagonals only (F68), and the cutscene animation clock (F55).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCine } from '../src/story/cine.mjs';
import { stats, LAYOUTS } from '../src/battle/navicust.mjs';

const field = () => ({ x: 0, y: 0, z: 0, dir: 3, npcs: [{ pid: 'a', x: 0, y: 0, dir: 3, anim: 3 }], map: { screen: (x, y) => [x, y], floorAt: () => 0 } });

test('F68: a walk to an off-axis waypoint goes along one world axis, then the other (no screen-horizontal or vertical leg)', () => {
  const C = createCine(), w = field(), a = w.npcs[0], dirs = new Set(); let done = false;
  C.start(w, 'actorMove', { actor: 'a', path: [{ x: 40, y: 24 }], speed: 'walk' }, false, () => { done = true; });
  for (let i = 0; i < 400 && !done; i++) { const px = a.x, py = a.y; C.step(w); if (a.x !== px || a.y !== py) { assert.ok(a.x === px || a.y === py, `moved on both axes at once at step ${i}`); dirs.add(a.dir); } }
  assert.ok(done, 'arrived'); assert.equal(a.x, 40); assert.equal(a.y, 24);
  for (const d of dirs) assert.equal(d % 2, 1, `walk direction ${d} is a screen diagonal`);
});
test('F68: hops and props (a numeric speed) keep their straight line', () => {
  const C = createCine(), w = field(), a = w.npcs[0]; let both = false;
  C.start(w, 'actorMove', { actor: 'a', path: [{ x: 20, y: 20 }], speed: 2 }, false, () => {});
  for (let i = 0; i < 30; i++) { const px = a.x, py = a.y; C.step(w); if (a.x !== px && a.y !== py) both = true; }
  assert.ok(both);
});
test('F55: the field clock runs during a cutscene (NPC walk cycles animate while an event holds the field)', () => {
  const C = createCine(), w = field(); C.step(w); C.step(w); assert.equal(w.clock, 2);
});
test('F54: Bass takes the Falzar Beast Out part; other Link Navis and other forms stay refused', () => {
  const P = id => [{ id, variant: 0, x: 0, y: 0, rot: 0 }];
  assert.equal(stats(P('beast:FalzarBeast'), LAYOUTS[2], [], 'Bass').cross, 'FalzarBeast');
  assert.equal(stats(P('beast:GregarBeast'), LAYOUTS[2], [], 'Bass').cross, null);
  assert.equal(stats(P('beast:FalzarBeast'), LAYOUTS[2], [], 'HeatMan').cross, null);
  assert.equal(stats(P('beast:FalzarBeast'), LAYOUTS[2], [], 'megaman').cross, 'FalzarBeast');
});
