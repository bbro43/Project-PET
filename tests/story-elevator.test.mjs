// Elevators (engine 1.19): the floor menu, the ride, who rides, cancelling, closed floors, a skip, and a save that never lands on the way.
import { pickInteraction } from '../src/story/human.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOORS, doorSpot, inside, outside, depthOf, floorsFrom, LIFT } from '../src/story/elevators.mjs';
const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i], get length() { return m.size; } }; };
const map = () => ({ width: 720, height: 576, triggers: new Map(), floorAt: () => 0, triggerAt: () => 0, eventAt: () => -1, signAt: () => -1, walkable: () => true, move: (a, b, z, x, y) => ({ x, y, z: 0 }), screen: (x, y, z = 0) => [x + y + 360, (y - x) / 2 - z + 288] });
const npc = (n, a) => a < 24 ? [{ canvas: {}, originX: 0, originY: 0, ticks: 4 }] : [];
const H = { map: (g, m) => m === 5 ? null : map(), warps: () => [], song: () => null, npcSprite: npc }, OW = { nets: { bn6: { ...H, map } }, humans: { bn3: H, bn6: H } };
const room = (m, actors = []) => ({ name: 'F' + m, source: { game: 'bn3', group: 6, map: m }, spawns: { s: { x: 60, y: -35, z: 0, dir: 1 } }, exits: {}, devices: {}, actors });
const SC = () => ({ scenario: { id: 'dev.lift', start: { area: 'lobby', spawn: 's' }, objective: null, objectives: {}, onEnter: {}, inspect: {}, devices: {}, hintFaces: {}, guests: {}, net: {}, encounters: {},
  events: Object.fromEntries(Object.entries({ ride: [{ elevator: { id: 'tower', party: [] } }, { flag: { set: 'AFTER' } }], duo: [{ elevator: { id: 'tower', party: ['actor.mom'] } }, { flag: { set: 'AFTER' } }] }).map(([id, d]) => [id, { id, do: d }])),
  elevators: { tower: { name: 'Tower', sounds: {}, floors: [{ id: 'l', label: 'Lobby', area: 'lobby' }, { id: 'u', label: '50F - Block B', area: 'upper' }, { id: 'v', label: '51F', area: 'top', when: { flag: 'KEY' }, closed: [['That floor is locked.']] }, { id: 'n', label: 'Nowhere', area: 'gone' }] } } },
  areas: { lobby: room(1, [{ id: 'actor.mom', placement: 'p.mom', at: { x: 70, y: -10, z: 0, dir: 4 }, talk: 't' }]), upper: room(2), top: room(4), gone: room(5) }, devices: {}, nets: {} });
async function session(content = SC(), fresh = true) {
  if (fresh) globalThis.localStorage = mem(); const { createStory } = await import('../src/story/runtime.mjs'), { setProfile } = await import('../src/ui/kv.mjs'), sounds = [];
  const host = { bank: () => ({ overworld: OW }), app: 't', dev: false, clearInput() {}, setProfile, starterFolder: () => Array.from({ length: 30 }, () => ['Cannon', 'A']), maxHp: () => 100, face: id => ({ id }), naviLook: () => ({ playerNavi: 'megaman' }), music() {}, sound: n => sounds.push(n), exit() {}, openScreen() {}, startBattle() {} };
  const R = createStory(host, content), keys = (...k) => R.tick(new Set(), new Set(k)), frames = (n, f) => { for (let i = 0; i < n; i++) { R.tick(new Set(), new Set()); f?.(i); } }; R.open(); keys('a'); if (fresh) keys('up'); keys('a'); frames(40);
  return { R, st: R.state, sounds, keys, frames, ev: id => { R.state.queue.push(id); frames(3); } };
}
const settle = (S, n = 900) => { for (let i = 0; i < n && (S.st.R || S.st.fade || S.st.queue.length); i++) S.frames(1); };

test('doors: each stands on its wall, the car behind it, the way out in front; no picture is stored', () => {
  for (const [k, D] of Object.entries(DOORS)) { const P = doorSpot(map(), D); assert.ok(depthOf(P, inside(P, 0, 3)) > 0, k); assert.ok(depthOf(P, inside(P, 2, 3)) > 0, k); assert.ok(depthOf(P, outside(map(), P, 0)) < -20, k); assert.ok(D.split > 0 && D.split < D.w, k); }
  const src = readFileSync(new URL('../src/story/elevators.mjs', import.meta.url), 'utf8'); assert.ok(src.length < 14000);
});
test('floors: the one he is on is left out, a locked one only shows with a line', () => {
  const E = SC().scenario.elevators.tower; assert.deepEqual(floorsFrom(E, 'lobby', () => false).map(f => [f.id, f.open]), [['u', true], ['v', false], ['n', true]]); assert.deepEqual(floorsFrom(E, 'top', () => true).map(f => f.id), ['l', 'u', 'n']);
});
test('a ride: the menu, the games\' own cues in order, the floor\'s name, out of the doors facing away, then the event goes on', async () => {
  const S = await session(), { st, sounds, keys, ev } = S; ev('ride'); assert.deepEqual(st.choice.options.map(o => o.label), ['50F - Block B', '51F', 'Never mind'], 'a floor whose game isn\'t there isn\'t offered');
  sounds.length = 0; keys('a'); let title = null, opened = 0, inCar = false, slid = 0, prev = null;
  for (let i = 0; i < 900 && st.R; i++) { S.frames(1); const w = st.w; if (st.title) title = st.title.lines; if (w.lift?.k === 1) opened++; if (w.lift && depthOf(w.lift.spot, w) > 10) inCar = true; if (prev && prev.w === w && !w.hidePlayer && Math.hypot(w.x - prev.x, w.y - prev.y) > 0.01 && w.anim < 8) slid++; prev = { w, x: w.x, y: w.y }; }
  assert.deepEqual(title, ['50F - Block B']); assert.deepEqual(sounds.filter(n => n > 0xB0), [0x171, 0xE7, 0x171]); assert.ok(opened > 20 && inCar); assert.ok(slid <= 2, `steps on standing frames: ${slid}`);
  assert.equal(st.w.areaId, 'upper'); assert.equal(st.w.lift, null); assert.equal(st.w.hidePlayer, false); const P = doorSpot(st.w.map, DOORS['bn3/6/2']); assert.ok(depthOf(P, st.w) < -25); assert.equal(st.w.dir, P.dirOut); assert.ok(st.S.flags.story.includes('AFTER')); S.frames(5); assert.equal(st.choice, null); assert.equal(S.R.roaming, true);
});
test('going down has the other sound; ten rides in a row leave nobody behind', async () => {
  const S = await session(), { st, sounds, keys, ev } = S; for (let i = 0; i < 10; i++) { ev('ride'); sounds.length = 0; keys('a'); settle(S); assert.equal(st.w.areaId, i & 1 ? 'lobby' : 'upper'); assert.ok(sounds.includes(i & 1 ? 0xEC : 0xE7)); assert.equal(st.w.lift, null); }
});
test('cancel: the last line or B gives control back where he stood', async () => {
  for (const how of ['b', 'line']) { const S = await session(), { st, keys, ev } = S; const at = [st.w.x, st.w.y]; ev('ride'); if (how === 'b') keys('b'); else { keys('up'); keys('a'); } settle(S); assert.deepEqual([st.w.x, st.w.y, st.w.areaId], [...at, 'lobby']); assert.equal(st.choice, null); assert.equal(S.R.roaming, true); }
});
test('a locked floor says so and shows the menu again; its condition opens it', async () => {
  const S = await session(), { st, keys, ev } = S; ev('ride'); keys('down'); keys('a'); assert.match(st.w.msg.pages.flat().join(' '), /locked/); keys('a'); S.frames(3); if (st.w.msg) keys('a'); assert.equal(st.choice.sel, 1); st.S.flags.story.push('KEY'); keys('b'); settle(S); ev('ride'); keys('down'); keys('a'); settle(S); assert.equal(st.w.areaId, 'top');
});
test('a companion rides along: in the car together, once on each floor, never doubled on the way back', async () => {
  const S = await session(), { st, keys, ev } = S; ev('duo'); keys('a'); settle(S); const mom = () => st.w.npcs.filter(n => n.id === 'actor.mom'); assert.equal(st.w.areaId, 'upper'); assert.equal(mom().length, 1); assert.ok(!mom()[0].hidden); assert.ok(Math.hypot(mom()[0].x - st.w.x, mom()[0].y - st.w.y) > 14); S.frames(30); assert.equal(mom().length, 1, 'and stays when the story is checked again');
  ev('duo'); keys('a'); settle(S); assert.equal(st.w.areaId, 'lobby'); assert.equal(mom().length, 1); assert.ok(!mom()[0].hidden);
  const P = doorSpot(st.w.map, DOORS['bn3/6/1']); st.w.spots = [{ id: 'button', x: P.x - 10, y: P.y, r: 26, event: 'e' }]; for (const d of [P.dirIn - 1, P.dirIn, P.dirIn + 1]) { st.w.dir = d & 7; assert.equal(pickInteraction(st.w)?.id, 'spot:button', 'someone standing beside him is not in the way, facing ' + d); }
});
test('skipped at any moment, everyone still ends outside the doors of that floor', async () => {
  for (const n of [2, 20, 60, 90, 130, 200, 290, 330, 380, 420]) { const S = await session(), { st, keys, ev } = S; ev('duo'); keys('a'); S.frames(n); keys('select'); settle(S); S.frames(60); assert.equal(st.w.areaId, 'upper', 'at ' + n); assert.equal(st.w.lift, null); assert.equal(st.w.hidePlayer, false); assert.ok(depthOf(doorSpot(st.w.map, DOORS['bn3/6/2']), st.w) < -20); assert.equal(st.w.npcs.filter(q => q.id === 'actor.mom' && !q.hidden).length, 1); assert.equal(st.veil, null); assert.equal(S.R.roaming, true); }
});
test('Menu in the middle of a ride: the last save is whole and free to move', async () => {
  const content = SC(), S = await session(content); S.R.commit('t'); for (const n of [10, 60, 150, 300, 400]) { S.ev('ride'); S.keys('a'); S.frames(n); S.R.close(); const T = await session(content, false); assert.equal(T.st.w.areaId, 'lobby', 'at ' + n); assert.equal(T.st.w.lift, undefined); assert.equal(T.R.roaming, true); Object.assign(S, T); }
});
test('on a raised floor (NAXA lobby, Sky Town) companions stand on it, not above it', async () => {
  const c = SC(), high = z => ({ ...map(), floorAt: () => z, move: (a, b, q, x, y) => ({ x, y, z }) }), old = H.map; c.scenario.elevators.tower.floors[1].door = { ...DOORS['bn4/5/3'] };
  H.map = (g, m) => m === 2 ? high(64) : old(g, m); try { const S = await session(c), { st, keys, ev } = S; ev('duo'); keys('a'); settle(S); S.frames(5); const mom = st.w.npcs.find(n => n.id === 'actor.mom'); assert.equal(st.w.areaId, 'upper'); assert.deepEqual([st.w.z, mom.z, mom.hop || 0], [64, 64, 0]); } finally { H.map = old; }
});
void LIFT;
