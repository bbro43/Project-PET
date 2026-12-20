// Phase 4J: the subway rooms (src/story/train.mjs, src/story/trainart.mjs) and the development test route
// (data/story/dev/train.mjs) run in the real Story runtime with the real train maps (no ROM needed: the rooms are app art).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { roomData, trainMap, createTrainNet, createTrain, syncTrain, stepTrain, trainView, modeOf, TRAIN_FLAGS, CLEARANCE_FRAMES } from '../src/story/train.mjs';
import { paintCar, SRC } from '../src/story/trainart.mjs';
import DEV from '../data/story/dev/train.mjs';
import { setPackageActors } from '../data/story/actors.mjs';
import { pickInteraction, enterArea, AHEAD } from '../src/story/human.mjs';
import { MD_BODY } from '../src/ui/cyberworld.mjs';
import { BODY } from '../src/rom/overworld.mjs';

const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
const hash = b => createHash('sha1').update(b).digest('hex').slice(0, 12);

test('scale and layout: Lan-scale car three times as long as wide, wider than one screen; the cab shares its width', () => {
  const car = SRC.rooms.car, cab = SRC.rooms.cab;
  assert.equal(car.length / car.width, 3);
  assert.equal(cab.width, car.width, 'same floor width');
  assert.ok(car.length + car.width > 240, 'the car scrolls (its floor alone is wider than the 240 px view)');
  const M = trainMap('car', { car: 1, train: createTrain() });
  assert.ok(M.width > 240 && M.height >= 160);
  // aisle wide enough to pass a standing passenger: aisle width − passenger block (2 × 8) ≥ Lan's feet (2 × BODY) with room
  const [a0, a1] = car.aisle; assert.ok(a1 - a0 - 2 * MD_BODY >= 4 * BODY, `aisle ${a1 - a0}`);
});

test('one geometry, instance art: car 1 and car 2 share every floor rule; only the number plate differs', () => {
  const A = paintCar({ car: 1 }), B = paintCar({ car: 2 }), R1 = roomData('car', { car: 1 }), R2 = roomData('car', { car: 2 });
  assert.deepEqual(R1.walkRects, R2.walkRects); assert.deepEqual(R1.thresholds, R2.thresholds);
  const S = SRC.rooms.car, [pX, pY] = [S.length + (S.plate.y[0] + S.plate.y[1]) / 2 + A.P.ox, ((S.plate.y[0] + S.plate.y[1]) / 2 - S.length) / 2 - (S.plate.z[0] + S.plate.z[1]) / 2 + A.P.oy];
  let diff = 0, far = 0;
  for (let i = 0; i < A.R0.rgba.length; i += 4) if (A.R0.rgba[i] !== B.R0.rgba[i] || A.R0.rgba[i + 1] !== B.R0.rgba[i + 1]) { diff++; const X = (i / 4) % A.R0.w, Y = (i / 4 / A.R0.w) | 0; if (Math.abs(X - pX) > 8 || Math.abs(Y - pY) > 10) far++; }
  assert.ok(diff > 0, 'the plates differ'); assert.equal(far, 0, 'nothing else differs');
  assert.equal(hash(A.R1.rgba), hash(B.R1.rgba));
});

test('painting is deterministic and matches the committed build (data/story/train/built/rooms.json)', async () => {
  const { readFileSync } = await import('node:fs'), J = JSON.parse(readFileSync(new URL('../data/story/train/built/rooms.json', import.meta.url)));
  const sha = b => createHash('sha1').update(b).digest('hex').slice(0, 16);
  for (const [k, R] of Object.entries({ car1: roomData('car', { car: 1 }), car2: roomData('car', { car: 2 }), cab: roomData('cab') }))
    assert.deepEqual({ layer0: sha(R.R0.rgba), layer1: sha(R.R1.rgba) }, J[k].sha1, `${k}: rebuild with node tools/build_train.mjs`);
});

test('floor: benches block, the aisle runs threshold to threshold, side doors only open at a station', () => {
  const T = createTrain(), M = trainMap('car', { car: 1, train: T }), R = M.room;
  assert.equal(M.walkable(52, 8), false, 'far bench'); assert.equal(M.walkable(52, 64), false, 'near bench'); assert.equal(M.walkable(52, 36), true, 'aisle');
  assert.equal(R.triggerAt(-4, 36), 1); assert.equal(R.triggerAt(220, 36), 2);
  assert.equal(R.triggerAt(108, 4), 0, 'doors shut: no exit'); assert.equal(M.walkable(108, 4), false);
  syncTrain(T, f => f === TRAIN_FLAGS.boarding, TRAIN_FLAGS, true);
  assert.equal(R.triggerAt(108, 4), 3, 'doors open at the station'); assert.equal(M.walkable(108, 4), true);
  // sliding along a bench
  const p = M.move(52, 19, 0, 53, 18); assert.deepEqual([p.x, p.y], [53, 19], 'slides along the far bench');
});

test('layer order: behind a near bench back is under layer 1; the aisle and the far side are not', () => {
  const R = roomData('car', { car: 1 });
  assert.equal(R.behindAt(52, 54), true, 'just behind the near bench');
  assert.equal(R.behindAt(52, 30), false, 'mid-aisle');
  assert.equal(R.behindAt(52, 20), false, 'by the far bench');
  assert.equal(R.behindAt(108, 66), false, 'in the boarding gap, beside the benches');
});

// A walkable route that keeps clear of standing passengers (blockedStep's MD_BODY), on a 1-unit grid.
function reachable(M, npcs, from, to) {
  const key = (x, y) => x + ',' + y, seen = new Set([key(from.x, from.y)]), q = [[from.x, from.y]];
  const free = (x, y) => M.walkable(x, y) && !npcs.some(n => Math.hypot(n.x - x, n.y - y) < MD_BODY);
  while (q.length) { const [x, y] = q.shift(); if (Math.abs(x - to.x) <= 1 && Math.abs(y - to.y) <= 1) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = key(nx, ny); if (!seen.has(k) && free(nx, ny)) { seen.add(k); q.push([nx, ny]); } } }
  return false;
}
test('passengers: never on the only path, a threshold, a door or a spawn; both cars cross end to end', () => {
  for (const id of ['dev.train.car1', 'dev.train.car2']) {
    const A = DEV.areas[id], M = trainMap('car', { car: A.source.map, train: createTrain() }), N = A.actors.map(P => P.at);
    assert.equal(N.length, 5, `${id}: five passengers`);
    for (const n of N) { assert.ok(M.walkable(n.x, n.y), `${id}: ${n.x},${n.y} on floor`); assert.equal(M.room.triggerAt(n.x, n.y, 0, { boarding: true }), 0);
      assert.ok(!(n.x >= 88 && n.x < 128 && n.y > 56), 'not in the boarding gap (the near doors)'); assert.ok(!(n.x >= 94 && n.x < 122 && n.y < 16), 'not at the side doors');
      for (const s of Object.values(A.spawns)) assert.ok(Math.hypot(n.x - s.x, n.y - s.y) >= MD_BODY + 4, `${id}: spawn clear`); }
    assert.ok(reachable(M, N, { x: 14, y: 36 }, { x: 214, y: 36 }), `${id}: rear to front`);
  }
  const pop = id => DEV.areas[id].actors.map(P => P.id).sort().join();
  assert.notEqual(pop('dev.train.car1'), pop('dev.train.car2'), 'the second car has other passengers');
});

test('every inspection spot can be reached from the floor, facing it', () => {
  setPackageActors(DEV.actors);
  for (const [id, A] of Object.entries(DEV.areas)) {
    const T = createTrain(); syncTrain(T, () => false, TRAIN_FLAGS, true);
    const M = trainMap(A.source.group === 0 ? 'car' : 'cab', { car: A.source.map, train: T });
    for (const P of A.spots) {
      let ok = false;
      for (let y = -8; y < 80 && !ok; y += 2) for (let x = -8; x < 224 && !ok; x += 2) { if (!M.walkable(x, y)) continue;
        for (let d = 0; d < 8 && !ok; d++) { const w = { x, y, z: 0, dir: d, map: M, npcs: [], spots: A.spots }; const t = pickInteraction(w); if (t?.kind === 'spot' && t.target.id === P.id) ok = true; } }
      assert.ok(ok, `${id}: ${P.id}`);
    }
  }
});

test('train state: flags pick the mode; speed shared; nothing moves at rest; a load jumps straight to the state', () => {
  const has = (...f) => x => f.includes(x), F = TRAIN_FLAGS;
  assert.equal(modeOf(has()), 'moving'); assert.equal(modeOf(has(F.boarding)), 'station'); assert.equal(modeOf(has(F.alert)), 'alarm');
  assert.equal(modeOf(has(F.alert, F.pilotFree)), 'emergency'); assert.equal(modeOf(has(F.pilotFree, F.levers, F.clearance)), 'clearance'); assert.equal(modeOf(has(F.clearance, F.safe)), 'safe');
  const T = createTrain(); syncTrain(T, has(F.boarding), F, true); const p0 = T.phase; for (let i = 0; i < 30; i++) stepTrain(T);
  assert.equal(T.phase, p0, 'stopped at the station: the scenery stands still'); assert.equal(T.doors, 1);
  syncTrain(T, has(), F); for (let i = 0; i < 20; i++) stepTrain(T); assert.equal(T.doors, 0, 'doors closed'); assert.ok(T.phase > p0);
  syncTrain(T, has(F.alert), F); assert.ok(T.platformAt != null, 'the missed station comes past'); assert.equal(trainView(T).alarm, true);
  syncTrain(T, has(F.alert, F.pilotFree, F.levers, F.clearance), F); for (let i = 0; i < CLEARANCE_FRAMES; i++) stepTrain(T);
  const V = trainView(T); assert.equal(V.pass, 1); assert.equal(V.tilt, 0, 'level again'); assert.equal(V.lamp, 'green'); assert.equal(V.levers.lan, 1); assert.equal(V.levers.akira, 1);
  let tilted = false; const U = createTrain(); syncTrain(U, has(F.pilotFree, F.levers), F, true); syncTrain(U, has(F.pilotFree, F.levers, F.clearance), F); for (let i = 0; i < CLEARANCE_FRAMES; i++) { stepTrain(U); if (trainView(U).tilt > 0.05) tilted = true; } assert.ok(tilted, 'a readable bank');
  syncTrain(T, has(F.safe, F.levers), F); for (let i = 0; i < 400; i++) stepTrain(T); assert.equal(T.speed, 0, 'safe stop'); const p1 = T.phase; stepTrain(T); assert.equal(T.phase, p1);
  const L = createTrain(); syncTrain(L, has(F.alert, F.pilotFree, F.levers, F.clearance, F.safe), F, true); assert.deepEqual([L.mode, L.speed, L.lan, L.akira], ['safe', 0, 1, 1], 'reload after the levers');
});

// ---------- the route in the real runtime ----------
function world() {
  const map = () => ({ width: 512, height: 512, triggers: new Map(), floorAt: () => 0, triggerAt: () => 0, eventAt: () => -1, signAt: () => -1, walkable: () => true, move: (x0, y0, z, x1, y1) => ({ x: x1, y: y1, z: 0 }), screen: (x, y) => [x + y + 256, (y - x) / 2 + 256] });
  const net = { map, warps: () => [], song: () => 0x13 }, train = createTrain();
  return { train, OW: { nets: { bn6: net }, humans: { bn6: { map, warps: () => [], song: () => null, jackInDest: () => null }, train: createTrainNet({ train }) } } };
}
async function session(W = world()) {
  const { createStory } = await import('../src/story/runtime.mjs'); const { setProfile } = await import('../src/ui/kv.mjs');
  setPackageActors(DEV.actors);
  const host = { bank: () => ({ overworld: W.OW }), app: 'test', clearInput() {}, setProfile, starterFolder: () => [['Cannon', 'A']], maxHp: () => 100, face: () => null, music() {}, sound() {}, exit() {}, openScreen() {}, startBattle() {} };
  const R = createStory(host, { scenario: DEV.scenario, areas: DEV.areas, devices: {}, nets: {}, slotNs: 'dev.train' });
  const tick = (held = [], pressed = []) => R.tick(new Set(held), new Set(pressed)), frames = (n, held = []) => { for (let i = 0; i < n; i++) tick(held); };
  return { R, st: R.state, tick, frames, train: W.train, W };
}
const clearMsgs = (s, n = 40) => { for (let i = 0; i < n && (s.st.w?.msg || s.st.R || s.st.queue.length || s.st.choice || s.st.fade); i++) { s.tick([], s.st.w?.msg ? ['a'] : []); s.tick(); } };
const at = (s, x, y, dir) => Object.assign(s.st.w, { x, y, z: 0, dir, anim: dir, moving: false });
const lines = s => (s.st.w?.msg?.pages || []).flat().join(' ');

test('route: doors close and the train leaves; walk car 1 → car 2 → cab and back with the direction held; no bounce-back', async () => {
  globalThis.localStorage = mem();
  const s = await session(); s.R.open(); s.tick([], ['a']); s.tick([], ['up']); s.tick([], ['a']); // slot 1, New Game, Yes
  s.frames(3); assert.equal(s.st.w.areaId, 'dev.train.car1'); assert.equal(s.train.mode, 'station'); assert.ok(s.st.S.flags.story.includes('DEV_TRAIN_BOARDING'));
  clearMsgs(s, 200); s.frames(60); assert.equal(s.train.mode, 'moving'); assert.equal(s.train.doors, 0, 'doors shut once moving');
  const UR = ['up', 'right'], DL = ['down', 'left'], visits = [];
  for (let i = 0; i < 1200 && visits.length < 3; i++) { s.tick(UR); const a = s.st.w?.areaId; if (a && a !== visits.at(-1)) visits.push(a); }
  assert.deepEqual(visits, ['dev.train.car1', 'dev.train.car2', 'dev.train.cab']);
  s.frames(30, UR); assert.equal(s.st.w.areaId, 'dev.train.cab', 'held direction carries Lan inward, no bounce');
  for (let i = 0; i < 1200 && visits.length < 5; i++) { s.tick(DL); const a = s.st.w?.areaId; if (a && a !== visits.at(-1)) visits.push(a); }
  assert.deepEqual(visits.slice(3), ['dev.train.car2', 'dev.train.car1']);
  s.frames(400, DL); assert.equal(s.st.w.areaId, 'dev.train.car1'); assert.ok(lines(s).includes('locked'), 'the unused rear door answers in the box');
  clearMsgs(s); assert.ok(s.st.w.x >= 0, 'refused: Lan stays inside');
});

test('route: missed stop, terminal (first look, No keeps it usable, Yes), simulated return, Akira to his mark, paired levers, safe stop, reloads', async () => {
  globalThis.localStorage = mem();
  let s = await session(); s.R.open(); s.tick([], ['a']); s.tick([], ['up']); s.tick([], ['a']); s.frames(3); clearMsgs(s, 200);
  // [TEST] missed stop from car 1's route map
  at(s, 94, 18, 7); s.tick([], ['a']); s.frames(2); assert.ok(lines(s).includes('line map')); s.tick([], ['a']); s.frames(1);
  assert.ok(s.st.choice, 'test choice'); s.tick([], ['down']); s.tick([], ['down']); s.tick([], ['a']); s.frames(3);
  assert.ok(s.st.S.flags.story.includes('DEV_TRAIN_ALERT')); s.frames(5); assert.equal(s.train.mode, 'alarm');
  assert.ok(s.R.commit('t')); // reload in car 1 with the alarm on
  s = await session(s.W); s.R.open(); s.tick([], ['a']); s.tick([], ['a']); s.frames(2); assert.equal(s.st.w.areaId, 'dev.train.car1'); assert.equal(s.train.mode, 'alarm');
  // to the cab by its areas (the walk is tested above)
  // terminal: first inspection then No
  const enterCab = () => { const ev = { id: 'x', do: [{ transfer: { area: 'dev.train.cab', spawn: 'from_rear' } }] }; DEV.scenario.events.x = ev; s.st.queue.push('x'); s.frames(40); delete DEV.scenario.events.x; };
  enterCab(); assert.equal(s.st.w.areaId, 'dev.train.cab');
  const akiras = () => s.st.w.npcs.filter(n => n.id === 'dev.train.akira');
  assert.equal(akiras().length, 1); assert.equal(akiras()[0].pid, 'cab.akira.wait');
  at(s, 25, 22, 7); s.tick([], ['a']); s.frames(2);
  for (let i = 0; i < 200 && !s.st.w.msg?.ask; i++) { s.tick([], s.st.w.msg ? ['a'] : []); s.tick(); }
  assert.ok(s.st.w.msg?.ask, 'the link choice follows the first inspection'); assert.ok(s.st.S.flags.story.includes('DEV_TRAIN_TERM_SEEN'));
  s.tick([], ['right']); s.tick([], ['a']); clearMsgs(s); assert.ok(!s.st.S.flags.story.includes('DEV_TRAIN_PILOT_FREE'), 'No: nothing happened');
  at(s, 25, 22, 7); s.tick([], ['a']); s.frames(2); assert.ok(s.st.w.msg?.ask, 'still usable: straight to the link choice');
  s.tick([], ['a']); // Yes
  for (let i = 0; i < 600 && !s.st.S.flags.story.includes('DEV_TRAIN_PILOT_FREE'); i++) { s.tick([], s.st.w.msg || s.st.R?.waiting?.kind === 'cine' ? ['a'] : []); s.tick(); }
  clearMsgs(s, 400);
  assert.ok(s.st.S.flags.story.includes('DEV_TRAIN_PILOT_FREE')); assert.equal(s.train.mode, 'emergency');
  assert.equal(akiras().length, 1, 'one Akira'); assert.deepEqual([Math.round(akiras()[0].x), Math.round(akiras()[0].y)], [DEV.marks.akira.x, DEV.marks.akira.y], 'Akira at his mark');
  assert.ok(s.st.trace.some(t => t.startsWith('saved')), 'checkpoint after the return');
  // reload in the cab before the levers
  s = await session(s.W); s.R.open(); s.tick([], ['a']); s.tick([], ['a']); s.frames(2);
  assert.equal(s.st.w.areaId, 'dev.train.cab'); assert.equal(s.train.mode, 'emergency'); assert.equal(akiras().length, 1); assert.equal(akiras()[0].pid, 'cab.akira.mark');
  // Lan's lever from off his mark: he walks there (no teleport), both levers, clearance, safe
  at(s, 70, 58, 1); s.tick([], ['a']); s.frames(1);
  const pos = []; let pressedTwice = 0;
  for (let i = 0; i < 900 && !s.st.S.flags.story.includes('DEV_TRAIN_SAFE'); i++) { pos.push([s.st.w.x, s.st.w.y]); if (s.st.w.msg) { s.tick([], ['a']); s.tick([], ['a']); pressedTwice++; } else s.tick(); }
  const jumps = pos.slice(1).filter((p, i) => Math.hypot(p[0] - pos[i][0], p[1] - pos[i][1]) > 2.1);
  assert.equal(jumps.length, 0, 'no teleport: one step a frame'); assert.deepEqual([s.st.w.x, s.st.w.y], [DEV.marks.lan.x, DEV.marks.lan.y]);
  clearMsgs(s, 300);
  assert.equal(s.st.trace.filter(t => t === 'event dev.train.ev.lever_lan').length, 1, 'repeated A never starts the levers twice');
  for (let i = 0; i < 300; i++) s.tick(); assert.equal(s.train.mode, 'safe'); assert.equal(s.train.speed, 0); assert.equal(trainView(s.train).lamp, 'green');
  // reload after the levers, in the cab and in car 2
  s = await session(s.W); s.R.open(); s.tick([], ['a']); s.tick([], ['a']); s.frames(2);
  assert.equal(s.train.mode, 'safe'); assert.equal(s.train.lan, 1); assert.equal(akiras().length, 1);
  at(s, 86 - 10, 52, 1); s.tick([], ['a']); s.frames(2); assert.ok(lines(s).includes('locked in the stop'), 'levers stay done');
});

// ---------- refinement pass (J04 / J07 / J08 / J09) ----------
test('J07: the wall terminal leaves its old floor open and is reached from the front and both corners, facing it in place', () => {
  const M = trainMap('cab', { train: createTrain() }), A = DEV.areas['dev.train.cab'], P = A.spots.find(s => s.id === 'cab.terminal');
  assert.equal(M.walkable(25, 10), true, 'where the floor cabinet stood'); assert.equal(M.walkable(20, 8), true, 'against the wall');
  for (const [x, y, d] of [[26, 14, 7], [14, 10, 1], [38, 10, 5]]) {
    const w = { x, y, z: 0, dir: d, map: M, npcs: [], spots: A.spots }, t = pickInteraction(w);
    assert.equal(t?.target?.id, P.id, `from ${x},${y} facing ${d}`); assert.deepEqual([w.x, w.y], [x, y], 'no snap');
  }
});
test('J04: side doors look and collide the same — fully shut in transit, fully open at a station', () => {
  const T = createTrain(), M = trainMap('car', { car: 1, train: T });
  syncTrain(T, () => false, TRAIN_FLAGS, true); assert.equal(trainView(T).doors, 0); assert.equal(M.walkable(108, 4), false);
  syncTrain(T, f => f === TRAIN_FLAGS.boarding, TRAIN_FLAGS); for (let i = 0; i < 20; i++) stepTrain(T);
  assert.equal(trainView(T).doors, 1); assert.equal(M.walkable(108, 4), true);
  const A = M.room.anims.find(a => a.name === 'doors'), p = A.paint(trainView(T)); // open: no panel pixel left in the opening
  const door = [200, 204, 212].join(); let panel = 0; for (let i = 0; i < p.rgba.length; i += 4) if (p.rgba[i + 3] && [p.rgba[i], p.rgba[i + 1], p.rgba[i + 2]].join() === door) panel++;
  assert.equal(panel, 0, 'panels hidden in their pockets');
});
test('J08: machine output is a portraitless dialogue page; MegaMan speaks with his own mugshot (0x37)', () => {
  const E = DEV.scenario.events['dev.train.ev.terminal'], first = E.cases[1].do;
  assert.ok(!first.some(op => op.insert), 'no centre card'); const s = first.find(op => op.say);
  assert.ok(s && !s.face && /AUTOPILOT/.test(s.say.flat().join(' ')) && /UNKNOWN PROGRAM/.test(s.say.flat().join(' ')));
  const all = JSON.stringify(DEV.scenario.events); assert.ok(all.includes('"MegaMan: The pilot program"')); assert.ok(/"MegaMan: The pilot program[^\]]*\]\],"face":\{"game":"bn6","id":55\}/.test(all), 'face 0x37');
  assert.ok(all.includes('TEST ONLY:'), 'the simulation warning stays');
});
test('J09: the clearance beats run in order and land the same when skipped or reloaded', () => {
  const F = TRAIN_FLAGS, has = (...f) => x => f.includes(x), T = createTrain(); syncTrain(T, has(F.pilotFree), F, true);
  for (let i = 0; i < 300; i++) stepTrain(T); assert.ok(trainView(T).approach > 0.3, 'headlights growing before the levers');
  syncTrain(T, has(F.pilotFree, F.levers, F.clearance), F); const seen = [];
  for (let i = 0; i < CLEARANCE_FRAMES; i++) { stepTrain(T); const v = trainView(T); if (v.tilt > 0.29 && !seen.includes('bank')) seen.push('bank'); if (v.oncoming != null && !seen.includes('front')) seen.push('front'); if (v.carPass != null && !seen.includes('cars')) seen.push('cars');
    if (v.tilt < 0.01 && seen.includes('cars') && !seen.includes('level')) seen.push('level'); if (v.lamp === 'green' && !seen.includes('green')) seen.push('green'); }
  assert.deepEqual(seen, ['bank', 'front', 'cars', 'level', 'green']);
  const K = createTrain(); syncTrain(K, has(F.pilotFree, F.levers, F.clearance, F.safe), F, true); const v = trainView(K);
  assert.deepEqual([K.mode, v.tilt, v.oncoming, v.carPass, v.lamp], ['safe', 0, null, null, 'green'], 'skip / reload: straight to the safe state');
  assert.equal(DEV.scenario.events['dev.train.ev.lever_lan'].cases[1].do.find(op => op.wait === CLEARANCE_FRAMES)?.wait, CLEARANCE_FRAMES, 'the event waits the whole run');
});
