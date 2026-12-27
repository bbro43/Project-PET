import assert from 'node:assert/strict';
import { test } from 'node:test';

// A small in-memory localStorage for the storage tests.
const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m }; };

test('kv: without a profile every key is localStorage; with one, only the save keys go to the profile', async () => {
  const ls = mem(); globalThis.localStorage = ls;
  const { kv, setProfile, PROFILE_KEYS } = await import('../src/ui/kv.mjs');
  kv.set('pet.folders.v1', 'cyber'); kv.set('project-pet:prefs', 'p');
  assert.equal(ls.getItem('pet.folders.v1'), 'cyber');
  const slot = new Map(); setProfile({ get: k => slot.get(k) ?? null, set: (k, v) => slot.set(k, v), remove: k => slot.delete(k) });
  for (const k of PROFILE_KEYS) kv.set(k, 'story');
  kv.set('project-pet:prefs', 'p2');
  assert.equal(ls.getItem('pet.folders.v1'), 'cyber', 'the sandbox folders are untouched while a story is active');
  assert.equal(kv.get('pet.navicust.v1'), 'story'); assert.equal(ls.getItem('project-pet:prefs'), 'p2', 'settings stay shared');
  setProfile(null); assert.equal(kv.get('pet.folders.v1'), 'cyber');
});

test('kv: folders, Navi Customizer and karma saves follow the active profile', async () => {
  const ls = mem(); globalThis.localStorage = ls;
  const { setProfile } = await import('../src/ui/kv.mjs');
  const { loadFolders, saveFolders } = await import('../src/ui/folder.mjs');
  const { loadNaviCust, saveNaviCust } = await import('../src/ui/navicust.mjs');
  const { loadPet, savePet } = await import('../src/battle/karma.mjs');
  saveFolders({ equipped: 0, folders: [{ name: 'Cyber', chips: [] }] }); savePet({ value: 700 }); saveNaviCust({ parts: [], parts2: [], player: 'megaman' });
  const before = [...ls._m.entries()].sort().join('|');
  const slot = new Map(); setProfile({ get: k => slot.get(k) ?? null, set: (k, v) => slot.set(k, v), remove: k => slot.delete(k) });
  assert.equal(loadPet().value, 500, 'a story starts from its own karma'); assert.equal(loadFolders([['Cannon', 'A']]).folders[0].name, 'LanFldr');
  saveFolders({ equipped: 0, folders: [{ name: 'Story', chips: [] }] }); savePet({ value: 100 }); saveNaviCust({ parts: [], parts2: [], player: 'normal' });
  assert.equal([...ls._m.entries()].sort().join('|'), before, 'nothing written to the sandbox keys');
  setProfile(null); assert.equal(loadPet().value, 700); assert.equal(loadFolders([]).folders[0].name, 'Cyber'); assert.equal(loadNaviCust().player, 'megaman');
});

// ---------- saves ----------
const FOLDER = [['Cannon', 'A'], ['Cannon', 'A'], ['AirShot', '*']];
const CAMPAIGN = { id: 'dev.test', objective: 'o1' };
test('save: a New Game has the owner\'s defaults and its own PET copies', async () => {
  const { newSave } = await import('../src/story/save.mjs');
  const S = newSave({ slot: 1, campaign: CAMPAIGN, start: { area: 'a', x: 0, y: 0, z: 0, dir: 4 }, folder: FOLDER });
  assert.equal(S.zenny, 0); assert.equal(S.pet['pet.karma.v1'].value, 500); assert.equal(S.navi.primary, 'megaman');
  assert.deepEqual([S.pet['pet.navicust.v1'].parts, S.pet['pet.navicust.v1'].parts2], [[], []], 'both boards blank');
  assert.deepEqual(S.inventory.programs, {}); assert.deepEqual(S.inventory.subchips.have, {}); assert.deepEqual(S.library, { chips: { Cannon: ['A'], AirShot: ['*'] }, pa: [] }, 'the starter chips are registered in the slot\'s Library'); assert.equal(S.transformation, null); assert.equal(S.guest, null);
  assert.deepEqual(S.inventory.chips, { 'Cannon A': 2, 'AirShot *': 1 }, 'the starter folder is owned');
  assert.deepEqual(S.pet['pet.folders.v1'].folders[0].chips, FOLDER);
  for (const k of ['version', 'slot', 'campaign', 'chapter', 'event', 'objective', 'flags', 'claims', 'inventory', 'zenny', 'pet', 'navi', 'guest', 'transformation', 'displaced', 'location', 'returnStack', 'checkpoint', 'playtime', 'savedAt']) assert.ok(k in S, k);
  for (const k of ['items', 'keyItems', 'passcodes', 'purchases', 'mystery', 'chips', 'programs', 'subchips']) assert.ok(k in S.inventory, k);
});

test('save: slots are independent, writes are safe, damaged and newer saves are handled', async () => {
  const ls = mem(); globalThis.localStorage = ls;
  const { newSave, writeSlot, readSlot, copySlot, slotKey } = await import('../src/story/save.mjs');
  const refs = { areas: { a: {} }, nets: {} };
  const mk = n => newSave({ slot: n, campaign: CAMPAIGN, start: { area: 'a', x: 1, y: 2, z: 0, dir: 4 }, folder: FOLDER });
  for (let n = 1; n <= 5; n++) { const S = mk(n); S.zenny = n * 10; assert.ok(writeSlot(n, S)); }
  for (let n = 1; n <= 5; n++) assert.equal(readSlot(n, refs).save.zenny, n * 10, 'each slot its own');
  // a write that fails part-way keeps the last valid save
  const S2 = mk(2); S2.zenny = 999; const set = ls.setItem; ls.setItem = (k, v) => { if (k === slotKey(2)) throw new Error('quota'); return set(k, v); };
  assert.equal(writeSlot(2, S2), false); ls.setItem = set; assert.equal(readSlot(2, refs).save.zenny, 20);
  // damaged main copy: the backup is used
  const S3 = mk(3); S3.zenny = 33; writeSlot(3, S3); ls.setItem(slotKey(3), '{broken'); const r3 = readSlot(3, refs); assert.equal(r3.state, 'ok'); assert.equal(r3.from, 'bak'); assert.equal(r3.save.zenny, 30);
  // both damaged
  ls.setItem(slotKey(4), 'x'); ls.removeItem(slotKey(4) + '.bak'); assert.equal(readSlot(4, refs).state, 'damaged');
  // a newer format: refused and never overwritten
  const newer = JSON.stringify({ format: 'pet.story', version: 99 }); ls.setItem(slotKey(5), newer);
  assert.equal(readSlot(5, refs).state, 'newer'); assert.equal(writeSlot(5, mk(5)), false); assert.equal(ls.getItem(slotKey(5)), newer);
  assert.ok(copySlot(1, 4)); assert.equal(readSlot(4, refs).save.zenny, 10); assert.equal(readSlot(4, refs).save.slot, 4);
});

// ---------- events ----------
test('events: playback and skip leave the same state; a grant happens once; a battle is never skipped', async () => {
  const { newSave } = await import('../src/story/save.mjs');
  const { startEvent } = await import('../src/story/script.mjs');
  const E = { id: 'e', do: [{ say: [['hi']] }, { flag: { set: 'A' } }, { wait: 30 }, { grant: { claim: 'c1', chips: { 'Cannon A': 1 }, zenny: 50 } }, { objective: 'o2' }, { if: { flag: 'A' }, then: [{ flag: { set: 'B' } }], else: [{ flag: { set: 'X' } }] }] };
  const run = skip => { const S = newSave({ slot: 1, campaign: CAMPAIGN, start: { area: 'a', x: 0, y: 0 }, folder: FOLDER }), log = [];
    const host = { say: (p, f, done) => log.push(['say', done]), checkpoint: () => log.push('cp'), objectiveChanged: () => {}, granted: () => {} };
    const R = startEvent(E, S, {}, host); if (skip) R.skip(); else { for (let i = 0; i < 200 && R.step(); i++) { const l = log.at(-1); if (Array.isArray(l) && l[0] === 'say' && !l.done) { l.done = true; l[1](); } } }
    return S; };
  const A = run(false), B = run(true);
  for (const S of [A, B]) { assert.deepEqual(S.flags.story, ['A', 'B']); assert.equal(S.objective, 'o2'); assert.deepEqual(S.claims, ['c1']); assert.equal(S.zenny, 50); assert.equal(S.inventory.chips['Cannon A'], 3); }
  // the same grant again: no duplicate
  const { applyGrant } = await import('../src/story/script.mjs'); assert.equal(applyGrant(A, { claim: 'c1', zenny: 50 }), false); assert.equal(A.zenny, 50);
  // a skip stops at an encounter and waits for its result
  const S = newSave({ slot: 1, campaign: CAMPAIGN, start: { area: 'a', x: 0, y: 0 }, folder: FOLDER }); let cb = null;
  const R = startEvent({ id: 'f', do: [{ flag: { set: 'P' } }, { encounter: 'x' }, { flag: { set: 'Q' } }] }, S, {}, { encounter: (id, done) => { cb = done; } });
  assert.equal(R.skip(), true); assert.deepEqual(S.flags.story, ['P']); assert.ok(cb, 'battle started');
  cb('win'); while (R.step()); assert.deepEqual(S.flags.story, ['P', 'Q']);
});

test('validator: the dev scenario is clean; broken content is reported with its record', async () => {
  const { validateScenario } = await import('../src/story/validate.mjs');
  const SC = (await import('../data/story/dev/scenario.mjs')).default, AR = (await import('../data/story/dev/areas.mjs')).default;
  const NETS = (await import('../data/story/net.mjs')).default, { ACTORS } = await import('../data/story/actors.mjs');
  const ctx = { areas: AR.areas, devices: AR.devices, nets: NETS, actors: ACTORS, playable: ['MegaMan', 'GutsMan'] };
  assert.deepEqual(validateScenario(SC, ctx), { errors: [], warnings: [] });
  const bad = JSON.parse(JSON.stringify(SC));
  bad.events['dev.ev.won'].do.push({ grant: { chips: { 'Cannon A': 1 } } });
  bad.events['dev.ev.escaped'].do.push({ grant: { claim: 'dev.claim.test_reward' } });
  bad.events['dev.ev.escaped'].do.push({ transfer: { area: 'nowhere', spawn: 'x' } }, { guest: { navi: 'KingMan' } }, { bogus: 1 });
  bad.onEnter['dev.lan_house'] = 'dev.ev.loopA'; bad.events['dev.ev.loopA'] = { id: 'dev.ev.loopA', do: [{ transfer: { area: 'dev.lan_room', spawn: 'start' } }] };
  bad.onEnter['dev.lan_room'] = 'dev.ev.loopB'; bad.events['dev.ev.loopB'] = { id: 'dev.ev.loopB', do: [{ transfer: { area: 'dev.lan_house', spawn: 'x' } }] };
  const devices = { ...AR.devices, 'dev.device.lan_pc': { ...AR.devices['dev.device.lan_pc'], returnSpawn: null } };
  const { errors } = validateScenario(bad, { ...ctx, devices }), has = re => assert.ok(errors.some(e => re.test(e)), re + '\n' + errors.join('\n'));
  has(/grant without a claim/); has(/claim dev.claim.test_reward also used/); has(/transfer nowhere/); has(/guest KingMan is not a playable/); has(/unknown op/); has(/automatic transfer cycle/); has(/no return anchor/);
});

// ---------- session (a stub world: every point is floor, no triggers) ----------
function stubWorld() {
  const map = () => ({ width: 512, height: 512, triggers: new Map(), floorAt: () => 0, triggerAt: () => 0, eventAt: () => -1, signAt: () => -1, walkable: () => true, move: (x0, y0, z, x1, y1) => ({ x: x1, y: y1, z: 0 }), screen: (x, y) => [x + y + 256, (y - x) / 2 + 256] });
  const net = { map, warps: () => [], song: () => 0x13 };
  return { nets: { bn6: net, bn5: net }, humans: { bn6: { map, warps: () => [], song: () => null, jackInDest: () => null } } }; // bn5: the shared Cyberspace plays BN6's Lan's HP (88-0) as BN5's
}
const TEST = {
  scenario: { id: 'dev.unit', start: { area: 'h', spawn: 'start' }, objective: null, objectives: {},
    onEnter: { h: 'ev.go' }, inspect: {}, devices: {},
    net: { n: { zones: [{ id: 'z', x: 20, y: 20, r: 4, event: 'ev.fight' }], jackOut: 'allowed' } },
    encounters: { x: { enemies: [['Mettaur', 0, 4, 2]], results: { win: 'ev.win', lose: 'retry' } } },
    events: { 'ev.go': { id: 'ev.go', cases: [{ when: { notFlag: 'W' }, do: [{ jackIn: 'd' }] }] }, 'ev.fight': { id: 'ev.fight', do: [{ checkpoint: true }, { encounter: 'x' }] }, 'ev.win': { id: 'ev.win', do: [{ flag: { set: 'W' } }, { grant: { claim: 'c', zenny: 10 } }, { checkpoint: true }] } } },
  areas: { h: { name: 'Home', source: { game: 'bn6', group: 1, map: 2 }, spawns: { start: { x: 0, y: 0, z: 0, dir: 4 }, pc: { x: 2, y: 2, z: 0, dir: 7 } }, exits: {}, devices: {}, actors: [] } },
  devices: { d: { area: 'h', net: 'n', returnSpawn: 'pc' } },
  nets: { n: { name: 'Net', game: 'bn6', group: 0x88, map: 0, spawn: { x: 5, y: 5, z: 0, dir: 3 } } },
};
async function session() {
  const { createStory } = await import('../src/story/runtime.mjs'); const { setProfile } = await import('../src/ui/kv.mjs');
  const OW = stubWorld(), battles = [];
  const host = { bank: () => ({ overworld: OW }), app: 'test', dev: false, clearInput() {}, setProfile, starterFolder: () => FOLDER.map(c => [...c]), maxHp: () => 100, face: () => null, music() {}, sound() {}, exit() {}, openScreen() {}, startBattle: (cfg, done) => battles.push({ cfg, done }) };
  const R = createStory(host, TEST), keys = (...k) => R.tick(new Set(), new Set(k)), frames = n => { for (let i = 0; i < n; i++) R.tick(new Set(), new Set()); };
  return { R, battles, keys, frames, st: R.state };
}
test('session: jack in, fight, a repeated or late result is ignored, jack out to the anchor, reload on both sides', async () => {
  globalThis.localStorage = mem();
  let { R, battles, keys, frames, st } = await session();
  R.open(); keys('a'); keys('up'); keys('a'); // slot 1: New Game, Yes
  frames(40); assert.equal(st.ctx, 'net', 'the arrival event jacked in'); assert.equal(st.S.returnStack.length, 1);
  Object.assign(st.w, { x: 20, y: 20 }); frames(3); assert.equal(st.ctx, 'battle'); assert.equal(battles.length, 1);
  assert.equal(battles[0].cfg.noCustom, false, 'Custom Screen on by default'); assert.equal(battles[0].cfg.noChips, false);
  battles[0].done({ result: 'lose', hp: 0 }); frames(2);
  assert.equal(st.ctx, 'net'); assert.equal(st.S.navi.hp, null, 'retry at full HP'); assert.deepEqual([st.w.x, st.w.y], [20, 20], 'back at the checkpoint');
  battles[0].done({ result: 'win', hp: 77 }); frames(2); assert.ok(!st.S.flags.story.includes('W'), 'a late result from the lost attempt is ignored');
  Object.assign(st.w, { x: 0, y: 0 }); frames(2); Object.assign(st.w, { x: 20, y: 20 }); frames(3); assert.equal(battles.length, 2, 'the zone fights again once left and re-entered');
  battles[1].done({ result: 'win', hp: 77 }); battles[1].done({ result: 'win', hp: 77 }); frames(5);
  assert.deepEqual(st.S.flags.story, ['W']); assert.equal(st.S.zenny, 10, 'the reward once'); assert.equal(st.S.navi.hp, 77);
  // reload on the Net side: the checkpoint after the win is in the Net, with the way home kept
  ({ R, keys, frames, st } = await session()); R.open(); keys('a'); keys('a'); frames(2);
  assert.equal(st.ctx, 'net'); assert.deepEqual([st.w.x, st.w.y], [20, 20]); assert.equal(st.S.returnStack.length, 1); assert.equal(st.S.zenny, 10);
  keys('r'); keys('a'); frames(30); // Jack out? Yes
  assert.equal(st.ctx, 'human'); assert.deepEqual([st.w.areaId, st.w.x, st.w.y, st.w.dir], ['h', 2, 2, 7], 'back at the device anchor'); assert.equal(st.S.returnStack.length, 0);
  assert.ok(R.commit('test'));
  ({ R, keys, frames, st } = await session()); R.open(); keys('a'); keys('a'); frames(2);
  assert.equal(st.ctx, 'human', 'reload on the human side'); assert.deepEqual([st.w.x, st.w.y], [2, 2]); assert.ok(st.S.flags.story.includes('W'));
});

test('Chapter 2 sequence (engine 1.5): guest + battle cues reach the battle; a reload mid-sequence keeps the guest; the end restores the player\'s own setup', async () => {
  globalThis.localStorage = mem();
  TEST.scenario.guests = { 'g.alpha': { name: 'Alpha-I', navi: 'normal', color: 'null', folder: 'default', hp: 120 } };
  TEST.scenario.encounters.y = { enemies: [['Mettaur', 0, 4, 2]], results: { win: 'ev.after', lose: 'retry', interrupt: 'ev.after' }, control: 'player',
    cues: [{ id: 'c1', when: { frames: 20 }, say: [['Alpha-I, hold', 'the line!']], face: null, assist: 'GutsMan' }, { id: 'c2', when: { frames: 600 }, end: 'interrupt' }] };
  TEST.scenario.events['ev.guest'] = { id: 'ev.guest', do: [{ guest: 'g.alpha' }, { checkpoint: true }, { encounter: 'y' }] };
  TEST.scenario.events['ev.after'] = { id: 'ev.after', do: [{ guest: { end: true } }, { checkpoint: true }] };
  TEST.scenario.net.n.zones.push({ id: 'g', x: 40, y: 40, r: 4, event: 'ev.guest' });
  try {
    let { R, battles, keys, frames, st } = await session();
    R.open(); keys('a'); keys('up'); keys('a'); frames(40); assert.equal(st.ctx, 'net');
    const pet0 = JSON.stringify(st.S.pet), navi0 = JSON.stringify(st.S.navi);
    Object.assign(st.w, { x: 40, y: 40 }); frames(3); assert.equal(st.ctx, 'battle');
    let B = battles.at(-1).cfg; assert.equal(B.cues.length, 2); assert.equal(B.cues[0].pages.flat().join(' '), 'Alpha-I, hold the line!', 'cue dialogue laid out for the battle');
    assert.equal(B.cues[0].assist, 'GutsMan'); assert.equal(B.cues[1].end, 'interrupt'); assert.equal(B.cues[1].pages, null);
    // the phone is closed mid-battle: Continue comes back with the guest still assigned and nothing of the player's changed
    ({ R, battles, keys, frames, st } = await session()); R.open(); keys('a'); keys('a'); frames(4);
    assert.equal(st.S.guest, 'g.alpha', 'the guest survives a reload'); assert.equal(JSON.stringify(st.S.pet), pet0); assert.equal(JSON.stringify(st.S.navi), navi0);
    Object.assign(st.w, { x: 0, y: 0 }); frames(2); Object.assign(st.w, { x: 40, y: 40 }); frames(3); assert.equal(st.ctx, 'battle', 'the battle again');
    B = battles.at(-1).cfg; assert.equal(B.guest.id, 'g.alpha'); assert.equal(B.cues.length, 2);
    battles.at(-1).done({ result: 'interrupt', hp: 3 }); frames(4);
    assert.equal(st.S.guest, null); assert.equal(JSON.stringify(st.S.pet), pet0, 'folders, NaviCust and karma as they were'); assert.equal(JSON.stringify(st.S.navi), navi0, 'HP as it was');
    ({ R, battles, keys, frames, st } = await session()); R.open(); keys('a'); keys('a'); frames(4);
    assert.equal(st.S.guest, null, 'after the end checkpoint a reload has the player\'s own Navi');
  } finally { delete TEST.scenario.guests; delete TEST.scenario.encounters.y; delete TEST.scenario.events['ev.guest']; delete TEST.scenario.events['ev.after']; TEST.scenario.net.n.zones.pop(); }
});

test('guest Navis: a temporary Navi fights with its own build; the player\'s own HP, folders, NaviCust and karma are untouched; { end } restores', async () => {
  globalThis.localStorage = mem();
  TEST.scenario.guests = { 'g.alpha': { name: 'Alpha-I', navi: 'normal', color: 'null', folder: 'default', hp: 120 } };
  TEST.scenario.encounters.y = { enemies: [['Mettaur', 0, 4, 2]], results: { win: 'ev.after', lose: 'retry', interrupt: 'ev.after' }, outcome: { type: 'counter' }, control: 'player' };
  TEST.scenario.events['ev.guest'] = { id: 'ev.guest', do: [{ guest: 'g.alpha' }, { checkpoint: true }, { encounter: 'y' }] };
  TEST.scenario.events['ev.after'] = { id: 'ev.after', do: [{ guest: { end: true } }, { checkpoint: true }] };
  TEST.scenario.net.n.zones.push({ id: 'g', x: 40, y: 40, r: 4, event: 'ev.guest' });
  try {
    const { R, battles, keys, frames, st } = await session();
    R.open(); keys('a'); keys('up'); keys('a'); frames(40); assert.equal(st.ctx, 'net');
    st.S.navi.hp = 55; const pet0 = JSON.stringify(st.S.pet);
    Object.assign(st.w, { x: 40, y: 40 }); frames(3); assert.equal(st.ctx, 'battle');
    const B = battles.at(-1).cfg; assert.equal(B.guest.id, 'g.alpha'); assert.equal(B.guest.navi, 'normal'); assert.equal(B.guest.hp, 120); assert.equal(B.hp, null, 'not the player\'s HP');
    assert.equal(B.stopOn, 'counter'); assert.equal(st.S.guest, 'g.alpha', 'the assignment is saved with the slot');
    assert.equal(st.S.checkpoint.guest ?? JSON.parse(JSON.stringify(st.S)).guest, 'g.alpha');
    battles.at(-1).done({ result: 'interrupt', hp: 1, pa: ['LifeSrd'] }); frames(4);
    assert.equal(st.S.navi.hp, 55, 'the player\'s own HP untouched'); assert.equal(JSON.stringify(st.S.pet), pet0, 'folders, NaviCust and karma untouched');
    assert.equal(st.S.guest, null, 'restored'); assert.ok(!(st.S.library?.pa || []).includes?.('LifeSrd'), 'a guest\'s P.A. is not the player\'s');
  } finally { delete TEST.scenario.guests; delete TEST.scenario.encounters.y; delete TEST.scenario.events['ev.guest']; delete TEST.scenario.events['ev.after']; TEST.scenario.net.n.zones.pop(); }
});

test('F137: Menu in the middle of a cutscene or an area change leaves nothing behind; Continue plays on from the save (25 Dec 2026)', async () => {
  globalThis.localStorage = mem();
  const E = TEST.scenario.events, H = TEST.scenario.inspect, before = Object.keys(E);
  E['ev.cut'] = { id: 'ev.cut', do: [{ lock: { input: true } }, { camera: { to: { x: 50, y: 50 }, frames: 5 } }, { tint: { color: '#000000', alpha: 0.9, frames: 2 } }, { flag: { set: 'HALF' } }, { wait: 500 }, { flag: { set: 'SEEN' } }, { lock: { input: false } }] };
  E['ev.move'] = { id: 'ev.move', do: [{ transfer: { area: 'h', spawn: 'pc' } }, { checkpoint: true }] };
  E['ev.fade'] = { id: 'ev.fade', do: [{ lock: { input: true } }, { fade: { to: 'black', frames: 4 } }, { wait: 500 }] };
  try {
    const { R, keys, frames, st, battles } = await session();
    R.open(); keys('a'); keys('up'); keys('a'); frames(40); assert.equal(st.ctx, 'net');
    Object.assign(st.w, { x: 0, y: 0 }); assert.ok(R.commit('test'));
    const cont = () => { R.open(); keys('a'); keys('a'); };
    const clean = why => { assert.equal(R.cine.locked, false, `${why}: no input lock`); assert.equal(R.cine.C.tint, null, `${why}: no tint`); assert.equal(R.cine.busy(), false, `${why}: nothing scripted running`);
      assert.deepEqual([st.R, st.queue, st.fade, st.veil, st.choice, st.jack, st.w.msg ?? null, st.w.cam ?? null], [null, [], null, null, null, null, null, null], why);
      assert.equal(R.roaming, true, `${why}: MegaMan can walk`); assert.deepEqual([st.ctx, st.w.x, st.w.y], ['net', 0, 0], `${why}: at the save`); };
    for (const [id, n] of [['ev.cut', 30], ['ev.fade', 20], ['ev.move', 4]]) {
      st.queue.push(id); frames(n); assert.equal(R.roaming, false, `${id} has the controls`);
      R.close(); assert.equal(R.active, false); cont(); clean(id);
      frames(60); clean(`${id}, a second later`); assert.ok(!st.S.flags.story.includes('HALF'), 'what the cut-short scene did was never saved');
      st.queue.push('ev.cut'); frames(3); assert.equal(st.R?.id, 'ev.cut', 'the scene can be started again'); R.close(); cont();
    }
    Object.assign(st.w, { x: 20, y: 20 }); frames(3); assert.equal(st.ctx, 'battle'); const old = battles.at(-1); R.close(); cont();
    const tries = JSON.stringify(st.S.encounters); old.done({ result: 'win', hp: 5 }); frames(3); assert.equal(st.ctx, 'net'); assert.equal(JSON.stringify(st.S.encounters), tries, 'a battle of the session that is over reports nothing');
  } finally { for (const k of Object.keys(E)) if (!before.includes(k)) delete E[k]; }
});

test('F138: the exit question — No is chosen, held buttons don\'t answer, B is No, and the session behind it is untouched', async () => {
  globalThis.localStorage = mem();
  const { R, keys, frames, st } = await session(), S = (...k) => new Set(k);
  assert.equal(R.leavePrompt(), null, 'no session, no question'); R.open(); assert.equal(R.leavePrompt(), null, 'nor on the save slots');
  keys('a'); keys('up'); keys('a'); frames(40);
  const snap = () => JSON.stringify([st.t, st.S, st.ctx, st.w.x, st.w.y, st.R?.id ?? null, st.queue]), s0 = snap();
  let P = R.leavePrompt(); assert.equal(P.sel, 1, 'No by default');
  assert.equal(P.input(S('a'), S('a')), null, 'A already down when it opened'); assert.equal(P.input(S('a'), S('a')), null);
  assert.equal(P.input(S(), S()), null); assert.equal(P.input(S('a'), S('a')), 'no', 'a fresh A takes the default');
  P = R.leavePrompt(); P.input(S(), S()); assert.equal(P.input(S('left'), S('left')), null); assert.equal(P.sel, 0); assert.equal(P.input(S('b'), S('b')), 'no', 'B is No even on Yes');
  P = R.leavePrompt(); P.input(S(), S()); P.input(S('right'), S('right')); assert.equal(P.input(S('a'), S('a')), 'yes');
  assert.equal(snap(), s0, 'asking changes nothing'); assert.equal(R.roaming, true);
});

test('F143: a temporary Navi stays connected until its event is over; a stranded save is put back, once, and nothing else is', async () => {
  globalThis.localStorage = mem(); const SC = TEST.scenario, old = { nv: SC.naviEvents, g: SC.guests, ev: SC.events['ev.guest'], w: SC.net.n.zones };
  const W = { all: [{ flag: 'EVENT' }, { notFlag: 'DONE' }] };
  SC.naviEvents = [{ id: 'a', when: W, guest: 'g.a', device: 'd', blocked: [['Stay here.']], leave: [['Wrong way.']], points: [{ at: { x: 7, y: 9, z: 0, dir: 7 } }] }];
  SC.guests = { 'g.a': { name: 'Alpha', navi: 'normal', color: 'null', hp: 100 } };
  try {
    let { R, keys, frames, st } = await session();
    const again = async () => { ({ R, keys, frames, st } = await session()); R.open(); keys('a'); keys('a'); frames(2); };
    const place = () => [st.ctx, st.w.netId || st.w.areaId, Math.round(st.w.x), Math.round(st.w.y), st.S.guest, st.S.returnStack.length];
    R.open(); keys('a'); keys('up'); keys('a'); frames(40); assert.equal(st.ctx, 'net');
    // ordinary play: R offers to jack out
    keys('r'); assert.deepEqual(st.w.msg.pages, [['Jack out?']]); keys('b'); frames(2);
    // the event: R gives the reason, asks nothing, and nothing moves
    st.S.flags.story.push('EVENT'); st.S.guest = 'g.a'; Object.assign(st.w, { x: 0, y: 0 }); keys('r'); assert.ok(!st.w.msg.ask); assert.match(st.w.msg.pages.flat().join(' '), /Stay here/); keys('a'); frames(3); assert.equal(st.ctx, 'net');
    assert.ok(R.commit('test')); await again(); assert.deepEqual(place(), ['net', 'n', 0, 0, 'g.a', 1], 'a valid save inside the event stays where it is');
    // stranded: at home, the event unfinished
    st.S.location = null; st.S.zenny = 55; st.S.claims.push('kept'); const w = st.w;
    st.S.returnStack = []; st.ctx = 'human'; st.w = { ...w, kind: undefined, areaId: 'h', netId: undefined, x: 2, y: 2, dir: 3 }; assert.ok(R.commit('stranded'));
    await again(); assert.deepEqual(place(), ['net', 'n', 7, 9, 'g.a', 1], 'reconnected at the event point'); assert.equal(st.S.zenny, 55); assert.equal(st.S.claims.filter(c => c === 'kept').length, 1); assert.equal(R.roaming, true);
    Object.assign(st.w, { x: 3, y: 4 }); assert.ok(R.commit('later')); await again(); assert.deepEqual(place(), ['net', 'n', 3, 4, 'g.a', 1], 'the next load leaves it alone');
    // over: the player's own Navi, jack-out as ever
    st.S.guest = null; st.S.flags.story.push('DONE', 'W'); keys('r'); assert.deepEqual(st.w.msg.pages, [['Jack out?']]); keys('a'); frames(40); assert.equal(st.ctx, 'human'); assert.ok(R.commit('home'));
    await again(); assert.equal(st.ctx, 'human', 'a finished event never pulls a save back');
  } finally { SC.naviEvents = old.nv; SC.guests = old.g; }
});

test('F139: a closed way — plain text, the first reason that holds, or silence', async () => {
  const { closedText } = await import('../src/story/human.mjs'); const B = [{ when: 'fire', say: [['Too hot!']] }, { when: 'gone', say: false }, { say: [['Locked.']] }], t = (...on) => c => on.includes(c);
  assert.deepEqual(closedText(B, t('fire', 'gone')), [['Too hot!']], 'the emergency first'); assert.equal(closedText(B, t('gone')), false); assert.deepEqual(closedText(B, t()), [['Locked.']]);
  assert.equal(closedText(false), false); assert.deepEqual(closedText([['Shut.']]), [['Shut.']]); assert.deepEqual(closedText(undefined), [['The way is closed.']]);
});

test('F141: each Normal Navi speaks in the colours it stands there in', async () => {
  const { nnFaceSwap, isVisor, NN_PROGRAM } = await import('../src/ui/nncolors.mjs');
  const pal = (b, t) => { const P = Array.from({ length: 16 }, () => [0, 0, 0]); P[3] = b; P[7] = t; return P; }, fn = () => []; fn.palette = (id, k) => k === 9 ? pal([0, 0, 200], [200, 200, 0]) : id === 63 ? pal([222, 41, 115], [246, 156, 131]) : pal([82, 189, 90], [222, 189, 32]);
  const ow = { nets: { bn6: { npcSprite: fn }, bn4: { npcSprite: fn } } };
  assert.equal(nnFaceSwap(ow, { game: 'bn6', id: 55 }), null, 'other portraits are never touched'); assert.equal(nnFaceSwap(ow, { game: 'bn6', id: 62 }), null, 'the green one keeps the game\'s own colours');
  const pink = nnFaceSwap(ow, { game: 'bn6', id: 63 }); assert.ok(pink[6][0] > pink[6][1]); assert.deepEqual(nnFaceSwap(ow, { game: 'bn6', id: 62, npc: 62, palette: 9 }).hasOwnProperty(6), true, 'a script\'s own palette counts');
  const five = Object.keys(NN_PROGRAM).map(color => JSON.stringify(nnFaceSwap(ow, { game: 'bn4', id: 73, color }))); assert.equal(new Set(five).size, 5, 'five variants, five portraits'); assert.ok(isVisor('bn4', 74)); assert.ok(!isVisor('bn4', 76));
  for (const s of five) for (const i of Object.keys(JSON.parse(s) || {})) assert.ok(![1, 2, 11, 13, 14, 15].includes(+i), 'outline, eyes and whites stay');
});
