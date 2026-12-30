// Story engine 1.18 outside battle: phases with their own retry point, a temporary Navi per phase, losses that go on, the player's Navi being
// away, a person on the Net, free movement and field effects, and the package checks for all of it. Battle results here are given by the test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { CAPABILITIES, ENGINE_API, readPackageZip, parsePackage, validatePackage, compilePackage, phaseOf, GUEST_NAVIS } from '../src/story/package.mjs';
import { engineCatalog } from '../src/story/catalog.mjs';
import { createCine } from '../src/story/cine.mjs';
import { poseFor } from '../src/story/poses.mjs';
import { FX, fxLength } from '../src/story/fx.mjs';
const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i], get length() { return m.size; } }; };
const map = () => ({ width: 512, height: 512, triggers: new Map(), floorAt: () => 0, triggerAt: () => 0, eventAt: () => -1, signAt: () => -1, walkable: () => true, move: (a, b, z, x, y) => ({ x, y, z: 0 }), screen: (x, y) => [x + y + 256, (y - x) / 2 + 256] });
const net = { map, warps: () => [], song: () => 0x13, npcSprite: (n, a) => a < 24 ? [{ canvas: {}, originX: 0, originY: 0, ticks: 4 }] : [] }, OW = { nets: { bn6: net, bn5: net }, humans: { bn6: { ...net, song: () => null } } };
const PH = [{ navi: 'HeatMan', enemies: [], guest: 'g.proto', foe: { hp: 100 }, then: 'e.mid', bossHp: 'full', hp: 'carry' }, { navi: 'HeatMan', enemies: [], guest: false, foe: { hp: 200 }, bossHp: 'carry', hp: 'carry' }, { navi: 'HeatMan', enemies: [], guest: null, bossHp: 'full', hp: 'full' }];
const TEST = { scenario: { id: 'dev.unit18', start: { area: 'h', spawn: 's' }, objective: null, objectives: { o: { text: 'Go.', hints: [] } }, onEnter: {}, inspect: {}, devices: {}, hintFaces: { human: { id: 1 }, net: { id: 2 } }, partnerAway: [{ when: { flag: 'AWAY' }, say: [['The PET is empty...']] }],
  guests: { 'g.proto': { name: 'ProtoMan', navi: 'ProtoMan', folder: 'default', hp: 200, lock: ['navicust'] }, 'g.lan': { name: 'Lan', human: true, actor: 'actor.lan', set: 'school' } },
  net: { n: { zones: [], jackOut: 'allowed', random: { encounters: ['v'], rate: 32 } } },
  encounters: { p: { phases: PH, results: { win: 'e.won', lose: 'e.lost' }, retry: { at: 'here' }, reward: { claim: 'c', zenny: 50 } }, r: { phases: PH.slice(0, 2), results: { win: 'e.won', lose: 'retry' } }, go: { enemies: [['Mettaur', 0, 4, 2]], results: { win: 'e.won', lose: 'e.on' }, retry: { hp: 'full', at: 'here' } }, v: { enemies: [['Mettaur', 0, 4, 2]], results: { win: 'e.won', lose: 'retry' } } },
  events: Object.fromEntries(Object.entries({ 'e.mid': [{ flag: { set: 'MID' } }], 'e.won': [{ flag: { set: 'WON' } }], 'e.lost': [{ flag: { set: 'LOST' } }, { ask: [['Again?']], yes: [{ encounter: 'p' }], no: [] }], 'e.on': [{ flag: { set: 'ON' } }], 'e.jack': [{ jackIn: 'd' }, { flag: { set: 'IN' } }], 'e.lan': [{ guest: 'g.lan' }] }).map(([id, d]) => [id, { id, do: d }])) },
  areas: { h: { name: 'Home', source: { game: 'bn6', group: 1, map: 2 }, spawns: { s: { x: 0, y: 0, z: 0, dir: 4 } }, exits: {}, devices: {}, actors: [] } }, devices: { d: { area: 'h', net: 'n', returnSpawn: 's' } }, nets: { n: { name: 'Net', game: 'bn6', group: 0x88, map: 0, spawn: { x: 5, y: 5, z: 0, dir: 3 } } } };
async function session(fresh = true) {
  if (fresh) globalThis.localStorage = mem(); const { createStory } = await import('../src/story/runtime.mjs'), { setProfile } = await import('../src/ui/kv.mjs'), battles = [];
  const host = { bank: () => ({ overworld: OW }), app: 't', dev: false, clearInput() {}, setProfile, starterFolder: () => Array.from({ length: 30 }, () => ['Cannon', 'A']), maxHp: () => 100, face: id => ({ id }), naviLook: n => n === 'ProtoMan' ? { playerNavi: n, link: { name: n } } : { playerNavi: 'megaman' }, music() {}, sound() {}, exit() {}, openScreen() {}, startBattle: (cfg, done) => battles.push({ cfg, done }) };
  const R = createStory(host, TEST), keys = (...k) => R.tick(new Set(), new Set(k)), frames = (n, held = []) => { for (let i = 0; i < n; i++) R.tick(new Set(held), new Set()); }; R.open(); keys('a'); if (fresh) keys('up'); keys('a'); frames(3);
  return { R, st: R.state, battles, keys, frames, ev: (id, n = 4) => { R.state.queue.push(id); frames(n); } };
}
test('phases: a Navi and a foe each, the boss carried or whole, the scene between, one win and one reward at the end', async () => {
  const { st, battles, ev, frames } = await session(); st.queue.push('e.start'); TEST.scenario.events['e.start'] = { id: 'e.start', do: [{ encounter: 'p' }] }; st.queue.length = 0; ev('e.start');
  let B = battles.at(-1); assert.equal(B.cfg.guest.name, 'ProtoMan'); assert.equal(B.cfg.rewards, null, 'no RESULT screen before the last phase'); B.done({ result: 'win', hp: 150, foeHp: 0 }); assert.equal(st.S.navi.hp, null, "a guest's HP isn't the player's"); assert.deepEqual([st.S.phase.i, st.S.phase.then], [1, 'e.mid']);
  frames(6); assert.ok(st.S.flags.story.includes('MID')); B = battles.at(-1); assert.equal(battles.length, 2); assert.equal(B.cfg.guest, null, "the player's own Navi"); assert.deepEqual(B.cfg.foe, { hp: 200 }, 'nothing to carry from a beaten boss');
  B.done({ result: 'interrupt', hp: 40, foeHp: 90 }); assert.equal(st.S.navi.hp, 40, 'the damage stays between phases'); frames(4); B = battles.at(-1); assert.equal(B.cfg.hp, null, 'a phase that starts whole'); assert.ok(B.cfg.rewards); assert.ok(!st.S.encounters.p.won);
  B.done({ result: 'win', hp: 70 }); frames(4); assert.equal(st.S.phase, undefined); assert.equal(st.S.encounters.p.won, true); assert.ok(st.S.flags.story.includes('WON')); assert.equal(st.S.zenny, 50); assert.equal(battles.length, 3);
});
test('phases: a loss comes back to the same phase, by the campaign\'s question or at once; a restart too', async () => {
  let { st, battles, ev, frames, keys } = await session(); ev('e.start'); battles.at(-1).done({ result: 'win', hp: 9, foeHp: 0 }); frames(6); battles.at(-1).done({ result: 'lose', hp: 0, foeHp: 60 }); frames(3); assert.ok(st.S.flags.story.includes('LOST')); assert.equal(st.S.navi.hp, null); assert.equal(st.S.phase.i, 1); keys('a'); keys('a'); frames(4);
  assert.equal(battles.length, 3); assert.equal(battles.at(-1).cfg.guest, null, 'phase 2 again, not phase 1');
  ({ st, battles, ev, frames, keys } = await session(false)); frames(8); assert.equal(battles.length, 1, 'Continue goes back into the phase saved'); assert.equal(battles[0].cfg.guest, null); assert.ok(st.S.flags.story.includes('MID'));
  ({ st, battles, ev, frames } = await session()); TEST.scenario.events['e.r'] = { id: 'e.r', do: [{ encounter: 'r' }] }; ev('e.r'); battles.at(-1).done({ result: 'lose', hp: 0 }); frames(3); assert.equal(battles.length, 2); assert.equal(battles[1].cfg.guest.name, 'ProtoMan');
});
test('a loss that goes on: the scene plays where he stands, at full HP', async () => { const { st, battles, ev, frames } = await session(); TEST.scenario.events['e.go'] = { id: 'e.go', do: [{ encounter: 'go' }] }; ev('e.go'); Object.assign(st.w, { x: 30, y: 12 }); battles.at(-1).done({ result: 'lose', hp: 0 }); frames(4); assert.ok(st.S.flags.story.includes('ON')); assert.equal(st.S.navi.hp, null); });
test('his Navi away: L opens the empty window, R and jack-in do nothing, nothing of his changes; cleared, all answers again', async () => {
  const { st, ev, frames, keys } = await session(); st.S.objective = 'o'; keys('l'); assert.ok(st.w.msg.face); keys('b'); const own = JSON.stringify([st.S.pet, st.S.inventory, st.S.navi]);
  st.S.flags.story.push('AWAY'); for (const k of ['a', 'b']) { keys('l'); assert.equal(st.w.msg.pages.flat().join(' '), 'The PET is empty...'); assert.equal(st.w.msg.face, null); keys(k); assert.equal(st.w.msg, null); }
  ev('e.jack'); assert.equal(st.ctx, 'human'); assert.ok(!st.S.flags.story.includes('IN'), 'the rest of the event isn\'t played in the room'); keys('a'); frames(2); assert.equal(JSON.stringify([st.S.pet, st.S.inventory, st.S.navi]), own);
  st.S.flags.story = []; keys('l'); assert.ok(st.w.msg.face); keys('b'); ev('e.jack', 40); assert.equal(st.ctx, 'net');
});
test('Lan on the Net: his own walk and run, no viruses, no jack-out, kept by a restart; his Navi whole again after', async () => {
  let { R, st, battles, ev, frames, keys } = await session(); ev('e.jack', 40); ev('e.lan'); assert.equal(st.w.noHp, true); assert.ok(st.w.actorFrames); const x = st.w.x; frames(200, ['right', 'b']); assert.ok(st.w.x > x + 150); assert.equal(st.w.anim, 18); assert.equal(battles.length, 0); keys('r'); assert.match(st.w.msg.pages.flat().join(' '), /finish/); keys('b'); R.commit('t');
  ({ R, st, battles, ev, frames, keys } = await session(false)); assert.equal(st.S.guest, 'g.lan'); assert.ok(st.w.actorFrames && st.w.noHp); st.S.guest = null; R.enterNet('n', { x: 5, y: 5 }); assert.equal(st.w.actorFrames, null); assert.equal(st.w.noHp, false); for (let i = 0; i < 40 && !battles.length; i++) frames(64, ['right']); assert.equal(battles.length, 1, 'MegaMan still meets viruses');
});
test('movement: free legs head straight, eight facings; turning mid-walk keeps the step; a skate is his run', () => {
  const C = createCine(), w = { x: 0, y: 0, z: 0, dir: 3, anim: 3, frame: 0, frameT: 0, npcs: [], map: map() }; let done = 0;
  C.start(w, 'playerMove', { path: [{ x: 60, y: 30 }], speed: 'skate', free: true }, false, () => done++); const at = []; for (let i = 0; i < 80 && !done; i++) { C.step(w); at.push([w.x, w.y, w.anim]); } assert.ok(done); assert.deepEqual([w.x, w.y], [60, 30]); assert.ok(at.slice(0, -1).every(([x, y]) => Math.abs(y - x / 2) < 1e-6), 'one straight line'); assert.ok(at[3][2] >= 16 && at[3][2] < 24);
  Object.assign(w, { x: 0, y: 0, frame: 0, frameT: 0 }); C.start(w, 'playerMove', { path: [[1, 9], [2, 9]], speed: 'walk' }, false, () => {}); let f = -1; for (let i = 0; i < 17; i++) { C.step(w); if (i === 8) f = w.frame; if (i === 9) assert.ok(w.frame >= f, 'the step goes on'); } assert.equal(w.anim, 10);
});
test('poses: only what the games draw; another game\'s sprite of the same Navi; a neighbour facing', () => {
  assert.deepEqual(poseFor({ game: 'bn6', sprite: 59 }, 'slash', 5), { game: 'bn5', npc: 52, seq: 53, once: true }); assert.equal(poseFor({ game: 'bn6', sprite: 59 }, 'ready', 2).seq, 42); assert.deepEqual(poseFor({ game: 'bn6', sprite: 57 }, 'prone'), { game: 'bn4', npc: 66, seq: 12, once: false }); assert.equal(poseFor({ game: 'bn6', sprite: 56 }, 'prone')?.game !== 'bn4', true); assert.deepEqual([poseFor({ game: 'bn1', sprite: 57 }, 'kneel').seq, poseFor({ game: 'bn2', sprite: 69 }, 'fallen').seq], [18, 15]); assert.equal(poseFor({ game: 'bn4', sprite: 80 }, 'ready'), null, 'NumberMan has none'); assert.equal(poseFor({ game: 'bn6', sprite: 0 }, 'shock').seq, 43);
});
test('effects end by themselves, a skip lands them, a vanished actor stays gone until shown', () => {
  const C = createCine(), n = { pid: 'a', game: 'bn6', sprite: 55, x: 1, y: 1, z: 0, dir: 3, anim: 3 }, w = { x: 0, y: 0, z: 0, dir: 3, npcs: [n], map: map() }; let d = 0; const go = (k, v, now = false) => C.start(w, k, v, now, () => d++);
  go('fx', { id: 'electric', actor: 'a' }); for (let i = 0; i < fxLength(null, 'electric') + 1; i++) C.step(w); assert.equal(d, 1); assert.equal(w.fx.length, 0); go('shake', { frames: 10 }); C.step(w); assert.ok(w.shake); go('flash', {}); go('vanish', { actor: 'a', style: 'delete' }); C.step(w); C.finish(w); assert.equal(d, 4); assert.equal(n.hidden, true); assert.equal(w.shake, null); go('vanish', { actor: 'a', style: 'warp', appear: true }); for (let i = 0; i < 60; i++) C.step(w); assert.equal(n.hidden, false); assert.equal(d, 5); assert.ok(Object.values(FX).every(f => f.obj.length === 3));
});
test('packages: 1.18 is offered, the new fields validate and compile, mistakes name their record', async () => {
  assert.equal(ENGINE_API, '1.20.0'); for (const c of ['battle.phases', 'battle.layers', 'guest.navi', 'guest.human', 'field.partnerAway', 'cmd.fx']) assert.ok(CAPABILITIES.has(c), c); assert.ok(['ProtoMan', 'GutsMan', 'Roll', 'NumberMan'].every(n => GUEST_NAVIS.includes(n)));
  const X = { kind: 'navi', navi: 'app:navi/LifeVirus', phases: [{ guest: 'g' }, { bossHp: 'carry', spare: false }], results: { win: 'a', lose: 'b' }, reward: 'r', objective: 'o' }; assert.deepEqual([phaseOf(X, 0).reward, phaseOf(X, 0).spare, phaseOf(X, 0).drops, phaseOf(X, 1).reward], [undefined, true, 'none', 'r']); assert.equal('results' in phaseOf(X, 0), false);
});
