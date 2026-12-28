// Story engine 1.3 cinematics (src/story/cine.mjs) and the runner's waiting / skipping of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCine, animFor, nearestDir } from '../src/story/cine.mjs';
import { startEvent } from '../src/story/script.mjs';

const world = () => ({ x: 0, y: 0, z: 0, dir: 4, npcs: [{ pid: 'p.car', id: 'c', x: 50, y: 0, z: 0, dir: 3 }], map: { screen: (x, y) => [x + y, (y - x) / 2], floorAt: () => 0 } });

test('camera pans to a point, then back to the player; moves walk the game steps and stand at the end; skip lands everything', () => {
  const w = world(), C = createCine(); let done = 0;
  C.start(w, 'camera', { to: { x: 40, y: 0 }, frames: 10 }, false, () => done++);
  for (let i = 0; i < 10; i++) C.step(w);
  assert.deepEqual(w.cam, [40, -20]); assert.equal(done, 1);
  C.start(w, 'camera', { to: 'player', frames: 4 }, false, () => done++); for (let i = 0; i < 4; i++) C.step(w);
  assert.equal(w.cam, null); assert.equal(done, 2);
  C.start(w, 'actorMove', { actor: 'p.car', path: [[1, 10]] }, false, () => done++);
  C.step(w); assert.equal(w.npcs[0].anim, animFor('walk', 1));
  for (let i = 0; i < 9; i++) C.step(w);
  assert.equal(w.npcs[0].x, 60); assert.equal(w.npcs[0].anim, 1); assert.equal(done, 3);
  C.start(w, 'playerMove', { path: [{ x: 0, y: 30 }], face: 2 }, false, () => done++); C.start(w, 'tint', { color: '#000000', alpha: 0.5, frames: 30 }, false, () => {});
  C.finish(w); assert.equal(w.y, 30); assert.equal(w.dir, 2); assert.equal(C.tintNow().alpha, 0.5); assert.equal(done, 4);
  C.start(w, 'show', { actor: 'p.car', visible: false }); assert.equal(w.npcs[0].hidden, true);
  C.start(w, 'lock', { input: true }); assert.equal(C.locked, true);
  assert.equal(nearestDir(1, 0), 1); assert.equal(nearestDir(0, -1), 7);
});

test('the runner waits for a camera move, holds an insert until A, runs the chosen answer and skips cinematics to their end', () => {
  const w = world(), C = createCine(), S = { flags: { story: [], mission: [] } };
  let choose = null;
  const host = { cine: (k, v, now, done) => C.start(w, k, v, now, done), choose: (c, pick) => { choose = pick; }, warn: t => { throw new Error(t); } };
  const R = startEvent({ do: [{ camera: { to: { x: 10, y: 10 }, frames: 5 } }, { insert: { lines: ['MEGAMAN.EXE 87%'] } }, { choice: { ask: [['Which?']], options: [{ label: 'One', do: [{ flag: { set: 'ONE' } }] }, { label: 'Two', do: [{ flag: { set: 'TWO' } }] }] } }] }, S, {}, host);
  assert.equal(R.step(), true); for (let i = 0; i < 5; i++) { C.step(w); R.step(); }
  assert.ok(C.C.insert, 'the insert is up after the pan'); C.press('a'); R.step();
  assert.ok(choose); choose(1); while (R.step()); assert.deepEqual(S.flags.story, ['TWO']);
  const R2 = startEvent({ do: [{ playerMove: { path: [[2, 100]] } }, { flag: { set: 'AFTER' } }] }, S, {}, host);
  R2.step(); R2.skip(); while (R2.step()); assert.ok(S.flags.story.includes('AFTER')); assert.equal(Math.round(w.x), 50);
});

test('engine 1.4: a game object prop keeps its sequence while it moves, and a path z lifts it off the floor (a bounce)', async () => {
  const { createCine } = await import('../src/story/cine.mjs');
  const { parseRef } = await import('../src/story/package.mjs');
  assert.deepEqual(parseRef('rom:bn6/obj/5/0xae'), { kind: 'romObj', game: 'bn6', cat: 5, n: 0xae });
  const ball = { id: 'ball', pid: 'p.ball', x: 0, y: 0, z: 0, dir: 4, anim: 2, obj: { cat: 5, id: 0xae } };
  const w = { x: 50, y: 50, dir: 4, anim: 4, npcs: [ball], map: { screen: (x, y) => [x, y] } };
  const C = createCine(); let done = false;
  C.start(w, 'actorMove', { actor: 'p.ball', path: [{ x: 4, y: 0, z: 8 }, { x: 8, y: 0, z: 0 }], speed: 2 }, false, () => { done = true; });
  let top = 0; for (let i = 0; i < 40 && !done; i++) { C.step(w); top = Math.max(top, ball.hop || 0); }
  assert.ok(done); assert.equal(ball.anim, 2); assert.equal(ball.x, 8); assert.equal(ball.hop, 0); assert.ok(top >= 7.9);
});

test('engine 1.14 (F145): a named pose holds the sprite\'s own view on the same spot; a sprite without it stands', async () => {
  const { createCine, poseFor, POSE_NAMES } = await import('../src/story/cine.mjs');
  const w = world(); w.npcs = [{ pid: 'mm', game: 'bn6', sprite: 55, x: 5, y: 6, z: 0, dir: 6 }, { pid: 'other', game: 'bn4', sprite: 79, x: 1, y: 2, z: 0, dir: 3 }]; const C = createCine(), [m, o] = w.npcs;
  C.start(w, 'anim', { actor: 'mm', anim: 'prone' }); assert.equal(m.anim, 58); for (let i = 0; i < 90; i++) C.step(w); assert.deepEqual([m.anim, m.x, m.y], [58, 5, 6], 'held, not moved');
  C.start(w, 'anim', { actor: 'mm', anim: 'kneel' }); assert.equal(m.anim, 65); C.start(w, 'anim', { actor: 'mm', anim: 'stand', dir: 6 }); assert.equal(m.anim, 6);
  C.start(w, 'anim', { actor: 'other', anim: 'prone' }); assert.equal(o.anim, 3); assert.deepEqual(POSE_NAMES.map(n => poseFor(o, n)).filter(Boolean), []);
});
