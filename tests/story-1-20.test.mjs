// Story engine 1.20 outside battle: danger lanes, a scene after looking at the empty PET, conditions on fitted programs, a cutaway's device, wide
// choices, very fast moves, and the package checks. Battle results are given by the test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPABILITIES, ENGINE_API } from '../src/story/package.mjs';
import { holds } from '../src/story/script.mjs';
import { createCine } from '../src/story/cine.mjs';
const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i], get length() { return m.size; } }; };
const map = () => ({ width: 512, height: 512, triggers: new Map(), floorAt: () => 0, triggerAt: () => 0, eventAt: () => -1, signAt: () => -1, walkable: () => true, move: (a, b, z, x, y) => ({ x, y, z: 0 }), screen: (x, y) => [x + y + 256, (y - x) / 2 + 256] });
const net = { map, warps: () => [], song: () => 0x13, npcSprite: (n, a) => a < 24 ? [{ canvas: {}, originX: 0, originY: 0, ticks: 4 }] : [] }, OW = { nets: { bn6: net, bn5: net }, humans: { bn6: { ...net, song: () => null } } };
const PH = [{ navi: 'HeatMan', enemies: [], guest: 'g.proto', foe: { hp: 100 }, then: 'e.mid', bossHp: 'full', hp: 'carry' }, { navi: 'HeatMan', enemies: [], guest: false, foe: { hp: 200 }, bossHp: 'carry', hp: 'carry' }, { navi: 'HeatMan', enemies: [], guest: null, bossHp: 'full', hp: 'full' }];
const TEST = { scenario: { id: 'dev.unit18', start: { area: 'h', spawn: 's' }, objective: null, objectives: { o: { text: 'Go.', hints: [] } }, onEnter: {}, inspect: {}, devices: {}, hintFaces: { human: { id: 1 }, net: { id: 2 } }, partnerAway: [{ when: { flag: 'SEEN' }, say: [['The PET is empty...']] }, { when: { flag: 'AWAY' }, say: [['The PET is empty...']], event: 'e.looked' }],
  guests: { 'g.proto': { name: 'ProtoMan', navi: 'ProtoMan', folder: 'default', hp: 200, lock: ['navicust'] }, 'g.lan': { name: 'Lan', human: true, actor: 'actor.lan', set: 'school' } },
  net: { n: { zones: [], jackOut: 'allowed', lanes: [{ id: 'l', x0: 0, y0: 0, x1: 10, y1: 10, rest: 30, warn: 20, hot: 10, offset: 0, ease: 15, when: null, event: 'e.miss' }] } },
  encounters: { p: { phases: PH, results: { win: 'e.won', lose: 'e.lost' }, retry: { at: 'here' }, reward: { claim: 'c', zenny: 50 } }, r: { phases: PH.slice(0, 2), results: { win: 'e.won', lose: 'retry' } }, go: { enemies: [['Mettaur', 0, 4, 2]], results: { win: 'e.won', lose: 'e.on' }, retry: { hp: 'full', at: 'here' } }, v: { enemies: [['Mettaur', 0, 4, 2]], results: { win: 'e.won', lose: 'retry' } } },
  events: Object.fromEntries(Object.entries({ 'e.mid': [{ flag: { set: 'MID' } }], 'e.won': [{ flag: { set: 'WON' } }], 'e.lost': [{ flag: { set: 'LOST' } }, { ask: [['Again?']], yes: [{ encounter: 'p' }], no: [] }], 'e.on': [{ flag: { set: 'ON' } }], 'e.jack': [{ jackIn: 'd' }, { flag: { set: 'IN' } }], 'e.lan': [{ guest: 'g.lan' }], 'e.miss': [{ flag: { set: 'MISSED' } }], 'e.looked': [{ flag: { set: 'SEEN' } }], 'e.far': [{ transfer: { area: 'h2', spawn: 'x' } }, { jackIn: 'd', operator: 'other' }, { checkpoint: true }] }).map(([id, d]) => [id, { id, do: d }])) },
  areas: { h: { name: 'Home', source: { game: 'bn6', group: 1, map: 2 }, spawns: { s: { x: 0, y: 0, z: 0, dir: 4 } }, exits: {}, devices: {}, actors: [] }, h2: { name: 'Elsewhere', source: { game: 'bn6', group: 1, map: 3 }, spawns: { x: { x: 90, y: 0, z: 0, dir: 4 } }, exits: {}, devices: {}, actors: [] } }, devices: { d: { area: 'h', net: 'n', returnSpawn: 's' } }, nets: { n: { name: 'Net', game: 'bn6', group: 0x88, map: 0, spawn: { x: 5, y: 5, z: 0, dir: 3 } } } };
async function session(fresh = true) {
  if (fresh) globalThis.localStorage = mem(); const { createStory } = await import('../src/story/runtime.mjs'), { setProfile } = await import('../src/ui/kv.mjs'), battles = [];
  const host = { bank: () => ({ overworld: OW }), app: 't', dev: false, clearInput() {}, setProfile, starterFolder: () => Array.from({ length: 30 }, () => ['Cannon', 'A']), maxHp: () => 100, face: id => ({ id }), naviLook: n => n === 'ProtoMan' ? { playerNavi: n, link: { name: n } } : { playerNavi: 'megaman' }, music() {}, sound() {}, exit() {}, openScreen() {}, startBattle: (cfg, done) => battles.push({ cfg, done }) };
  const R = createStory(host, TEST), keys = (...k) => R.tick(new Set(), new Set(k)), frames = (n, held = []) => { for (let i = 0; i < n; i++) R.tick(new Set(held), new Set()); }; R.open(); keys('a'); if (fresh) keys('up'); keys('a'); frames(3);
  return { R, st: R.state, battles, keys, frames, ev: (id, n = 4) => { R.state.queue.push(id); frames(n); } };
}
test('lanes: quiet, lit, erupting; only standing in an eruption is a miss, and every miss gives a longer quiet time', async () => {
  const { st, ev, frames } = await session(); ev('e.jack', 45); assert.equal(st.ctx, 'net'); st.w.x = 40; st.w.y = 40; st.w.laneT = -1; const seen = {}; for (let i = 0; i < 120; i++) { frames(1); const L = st.w.lanes[0]; seen[L.state] = (seen[L.state] || 0) + 1; }
  assert.deepEqual(seen, { rest: 60, warn: 40, hot: 20 }); assert.ok(!st.S.flags.story.includes('MISSED'));
  st.w.laneT = -1; st.w.x = st.w.y = 5; frames(49); assert.ok(!st.S.flags.story.includes('MISSED'), 'the warning light alone does nothing'); frames(6); assert.ok(st.S.flags.story.includes('MISSED')); assert.equal(st.laneMiss.n, 1);
  st.w.x = 40; frames(1); st.w.laneT = -1; let rest = 0; for (let i = 0; i < 100; i++) { frames(1); if (st.w.lanes[0].state !== 'rest') break; rest++; } assert.equal(rest, 45);
});
test('the empty PET: the window, then its scene once, only when it is closed', async () => {
  const { st, keys, frames } = await session(); st.S.flags.story.push('AWAY'); keys('l'); assert.equal(st.w.msg.pages.flat().join(' '), 'The PET is empty...'); assert.ok(!st.S.flags.story.includes('SEEN')); keys('a'); frames(4); assert.ok(st.S.flags.story.includes('SEEN')); keys('l'); assert.ok(st.w.msg); keys('b'); frames(4); assert.equal(st.S.flags.story.filter(f => f === 'SEEN').length, 1);
});
test('a cutaway that jacks in from another place saves the device\'s own way home (B23, 30 Dec 2026: that slot could not be loaded)', async () => {
  const { st, ev } = await session(); ev('e.far', 90); assert.equal(st.ctx, 'net'); assert.deepEqual([st.S.returnStack[0].area, st.S.returnStack[0].spawn, st.S.returnStack[0].at.x], ['h', 's', 0]);
  const B = await session(); B.ev('e.jack', 45); assert.equal(B.st.S.returnStack[0].area, 'h');
});
test('equipped: a program counts while it is fitted, on either page', () => {
  const S = p => ({ flags: { story: [] }, pet: { 'pet.navicust.v1': p } }), c = { equipped: 'app:MegaBooster.0' }, P = { id: 'app:MegaBooster', variant: 0, x: 3, y: 3, rot: 0 };
  assert.equal(holds(c, S({ parts: [], parts2: [] }), {}), false); assert.equal(holds(c, S({ parts: [P], parts2: [] }), {}), true); assert.equal(holds(c, S({ parts: [], parts2: [P] }), {}), true);
});
test('a move at 200 lands the next frame; the engine names all it added', () => {
  const C = createCine(), w = { x: 0, y: 0, z: 0, dir: 3, anim: 3, frame: 0, frameT: 0, npcs: [], map: map() }; let d = 0; C.start(w, 'playerMove', { path: [{ x: 180, y: 0 }], speed: 200 }, false, () => d++); C.step(w); C.step(w); assert.equal(w.x, 180);
  assert.equal(ENGINE_API, '1.20.0'); for (const k of ['battle.hand', 'battle.carry', 'battle.passive', 'battle.outcome.attacks', 'net.lanes', 'asset.colors', 'asset.oldNpc', 'cmd.navipose20', 'cmd.film20', 'field.partnerAwayEvent', 'cond.equipped', 'net.exact', 'cmd.moveFast']) assert.ok(CAPABILITIES.has(k), k);
});
