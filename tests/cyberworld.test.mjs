import { test } from 'node:test';
import assert from 'node:assert/strict';
import { directionOf, stepWorld } from '../src/ui/cyberworld.mjs';
import { OW_MOVE } from '../src/rom/overworld.mjs';

test('cyberworld: 8-way D-pad, walk / run steps from the game\'s table, walls stop MegaMan', () => {
  assert.equal(directionOf(new Set(['up'])), 0);
  assert.equal(directionOf(new Set(['down', 'right'])), 3);
  assert.equal(directionOf(new Set(['up', 'left'])), 7);
  assert.equal(directionOf(new Set(['up', 'down'])), null);
  const map = { walkable: (x, y) => x >= -8 && x < 8 && y >= -8 && y < 8 };
  const w = { map, x: 0, y: 0, dir: 4, anim: 4, frame: 0, frameT: 0, frameTicks: 4, t: 0 };
  stepWorld(w, new Set(['up'])); assert.deepEqual([w.x, w.y, w.anim], [1, -1, OW_MOVE.walk[0][0]]);
  stepWorld(w, new Set(['up', 'b'])); assert.deepEqual([w.x, w.y, w.anim], [3, -3, OW_MOVE.run[0][0]]);
  for (let i = 0; i < 20; i++) stepWorld(w, new Set(['up']));
  assert.ok(w.x < 8 && w.y >= -8, 'stopped at the wall');
  stepWorld(w, new Set()); assert.equal(w.anim, 0, 'stands facing up');
});

test('cyberworld: Central Area 1 has its own random encounters from the game', async () => {
  const { mapEncounters } = await import('../src/ui/cyberworld.mjs');
  const L = mapEncounters(0x90, 0);
  assert.ok(L.length > 20);
  assert.ok(L.every(E => E.area === 'Central Area' && E.enemies.every(e => e[2] >= 4)));
});

import { createPetMenu, petInput, saveWorld, loadWorld, PET_ACTIONS } from '../src/ui/cyberworld.mjs';
test('PET menu: cursor wraps, disabled entries pick nothing, MegaMan opens Status / NaviCust', () => {
  const m = createPetMenu();
  assert.equal(petInput(m, 'a'), 'folder');
  petInput(m, 'up'); assert.equal(m.cursor, 7); assert.equal(petInput(m, 'a'), 'save');
  m.cursor = 4; assert.equal(petInput(m, 'a'), null); // E-Mail: disabled
  m.cursor = 1; assert.equal(petInput(m, 'a'), null); assert.deepEqual(m.chips, { cursor: 0 }); petInput(m, 'b'); assert.equal(m.chips, null);
  m.cursor = 3; assert.equal(petInput(m, 'a'), null); assert.equal(m.sub, 0);
  petInput(m, 'down'); assert.equal(petInput(m, 'a'), 'navicust');
  assert.equal(petInput(m, 'b'), 'close');
  assert.deepEqual(PET_ACTIONS.filter(Boolean), ['folder', 'subchip', 'library', 'megaman', 'save']);
});
test('cyberworld save round-trips through storage', () => {
  const mem = new Map(), store = { setItem: (k, v) => mem.set(k, v), getItem: k => mem.get(k) ?? null };
  assert.equal(loadWorld(store), null);
  saveWorld({ group: 0x90, mapNo: 0, x: 12, y: -40, dir: 3, hp: 77 }, store);
  const s = loadWorld(store); assert.equal(s.x, 12); assert.equal(s.y, -40); assert.equal(s.hp, 77); assert.equal(s.map, 0);
});

import { petFade, PET_DIM } from '../src/ui/cyberworld.mjs';
test('PET menu dims the world 2 a frame up to 16, and back on close', () => {
  const m = createPetMenu(); const seen = [];
  for (let i = 0; i < 10; i++) { petFade(m); seen.push(m.dim); }
  assert.deepEqual(seen, [2, 4, 6, 8, 10, 12, 14, 16, 16, 16]);
  m.closing = true; let n = 0; while (!petFade(m)) n++;
  assert.equal(n, PET_DIM.max / PET_DIM.step - 1); assert.equal(m.dim, 0);
});

import { placeMystery, takeMystery, mysteryAt, mdReward, msgInput, useSubChip, createSubChips, petFill, SWAP } from '../src/ui/cyberworld.mjs';
import { SUB, SUBCHIPS } from '../src/rom/subchips.mjs';
// A stand-in for the ROM text (src/rom/subchips.mjs): each message names its number and item.
const T = { name: id => 'S' + id.toString(16), menu: (i, id) => [[`menu ${i}` + (id ? ' ' + id.toString(16) : '')]], mystery: (i, id) => i === 5 || i === 54 ? [[`md ${i} a`], [`md ${i} b`]] : [[`md ${i}` + (id ? ' ' + id.toString(16) : '')]] };
const read = w => { const out = []; while (w.msg) { out.push(...w.msg.pages[w.msg.i]); if (w.msg.ask && w.msg.i === w.msg.pages.length - 1) break; msgInput(w, 'a'); } return out; };
test('mystery data: placed by the game list and weights; contents swap to SubChips (owner); blue / purple keep theirs', () => {
  const list = [{ type: 'blue', flag: 0x1400, places: [[12, 0, 0]], contents: [{ kind: 1, weight: 32, value: 9 }] },
    { type: 'green', flag: 0x1402, places: [[-100, 0, 0], [-200, 0, 0]], weights: [32, 32], contents: [{ kind: 5, weight: 32, value: 1 }] },
    { type: 'purple', flag: 0x1411, places: [[0, 300, 0]], contents: [{ kind: 2, weight: 32, value: 0x84 }] }];
  const md = placeMystery(list, new Set([0x1411]), () => 0.99);
  assert.deepEqual(md.map(m => [m.type, m.x, m.taken]), [['blue', 12, false], ['green', -200, false], ['purple', 0, true]]);
  assert.deepEqual(md[2].reward, { item: 0x84, trapped: false }); // a real SubChip stays itself
  assert.deepEqual(mdReward(list[0]), mdReward(list[0])); // blue: always the same swap
  assert.ok(SUBCHIPS.includes(md[0].reward.item) && SUBCHIPS.includes(md[1].reward.item));
  assert.deepEqual(mdReward({ type: 'blue', flag: 1, contents: [{ kind: 11, value: 0x75 }] }), { submem: true, trapped: false });
  assert.equal(mdReward({ type: 'blue', flag: 1, contents: [{ kind: 6, value: 9 }] }).trapped, true);
  assert.equal(SWAP.reduce((t, x) => t + x[1], 0), 100);
  const w = { x: 0, y: 0, hp: 100, md };
  assert.equal(mysteryAt(w, 15, 0), true); assert.equal(mysteryAt(w, 0, 0), false);
  assert.equal(takeMystery(w, T), true); const id = md[0].reward.item;
  assert.deepEqual(read(w), [`md 17 ${id.toString(16)}`]); assert.equal(w.sub.have[id], 1); assert.equal(md[0].taken, true);
  assert.equal(takeMystery(w, T), false); // the green one is out of reach
});
test('mystery data: full carry stays; SubMem raises the limit; traps start a battle unless Untrap; purple needs Unlocker', () => {
  const w = { x: 0, y: 0, sub: createSubChips({ have: { [SUB.mini]: 4 } }), md: [{ type: 'blue', flag: 1, x: 0, y: 0, reward: { item: SUB.mini } }] };
  takeMystery(w, T); assert.deepEqual(read(w), ['md 16 80']); assert.ok(!w.md[0].taken); // "Too many": it stays
  w.md = [{ type: 'blue', flag: 2, x: 0, y: 0, reward: { submem: true } }]; takeMystery(w, T); read(w); assert.equal(w.sub.max, 5);
  w.md = [{ type: 'blue', flag: 3, x: 0, y: 0, reward: { item: SUB.full, trapped: true } }]; w.pool = [[{ enemies: [['Mettaur', 0, 4, 2]] }]];
  takeMystery(w, T); assert.deepEqual(read(w), ['md 54 a', 'md 57']); assert.ok(w.battle); assert.equal(w.md[0].taken, true); assert.equal(w.sub.have[SUB.full], 0);
  w.battle = null; w.sub.untrap = true; w.md = [{ type: 'blue', flag: 4, x: 0, y: 0, reward: { item: SUB.full, trapped: true } }];
  takeMystery(w, T); assert.deepEqual(read(w), ['md 54 a', 'md 54 b', 'md 17 81']); assert.equal(w.battle, null); assert.equal(w.sub.untrap, false);
  w.md = [{ type: 'purple', flag: 5, x: 0, y: 0, reward: { item: SUB.sneak } }];
  takeMystery(w, T); assert.deepEqual(read(w), ['md 5 a']); assert.ok(!w.md[0].taken); // no Unlocker
  w.sub.have[SUB.unlock] = 1; takeMystery(w, T); assert.deepEqual(read(w), ['md 5 a', 'md 5 b']); msgInput(w, 'a'); // Yes
  assert.deepEqual(read(w), ['md 8 85', 'md 17 82']); assert.equal(w.sub.have[SUB.unlock], 0); assert.equal(w.md[0].taken, true);
});
test('SubChips from the PET menu: energy fills 1 HP a frame; SneakRun / LocEnemy / Untrap / Unlocker by the game rules', () => {
  const w = { hp: 100, sub: createSubChips({ have: Object.fromEntries(SUBCHIPS.map(id => [id, 1])) }), md: [] };
  assert.deepEqual(useSubChip({ ...w, hp: 400 }, SUB.mini, T, 400).pages, [['menu 6']]); // HP full: not yet
  const r = useSubChip(w, SUB.mini, T, 400); assert.deepEqual(r.ask, [['menu 7 80']]);
  const out = r.yes(); assert.equal(out.heal, 50); assert.equal(w.sub.have[SUB.mini], 0);
  const m = { fill: { left: out.heal, then: out.then } }; let n = 0; while (m.fill) { petFill(m, w, 400); n++; }
  assert.equal(n, 50); assert.equal(w.hp, 150); assert.deepEqual(m.msg.pages, [['menu 8 80']]);
  const m2 = { fill: { left: 400, skip: true } }; petFill(m2, w, 400); assert.equal(w.hp, 400); // A / B: all at once
  useSubChip(w, SUB.sneak, T, 400).yes(); assert.equal(w.sub.sneak, 6000); assert.deepEqual(useSubChip(w, SUB.sneak, T, 400), null); // none left
  w.sub.have[SUB.sneak] = 1; assert.deepEqual(useSubChip(w, SUB.sneak, T, 400).pages, [['menu 11 82']]); // in use
  assert.deepEqual(useSubChip(w, SUB.loc, T, 400).pages, [['menu 13']]); // no last battle yet
  w.sub.last = { enemies: [] }; useSubChip(w, SUB.loc, T, 400).yes(); assert.equal(w.sub.loc, 6000); assert.equal(w.sub.locBattle, w.sub.last);
  assert.deepEqual(useSubChip(w, SUB.unlock, T, 400).pages, [['menu 12']]); // no locked data here
  w.md = [{ type: 'purple', taken: false }]; const u = useSubChip(w, SUB.unlock, T, 400).yes(); assert.equal(u.close, true); assert.equal(w.sub.unlock, true);
  useSubChip(w, SUB.untrap, T, 400).yes(); assert.equal(w.sub.untrap, true);
});
test('SneakRun drops weak encounters; LocEnemy repeats the last battle half the time', async () => {
  const { stepWorld } = await import('../src/ui/cyberworld.mjs');
  const weak = { level: 20, enemies: [] }, strong = { level: 200, enemies: [] };
  const mk = E => ({ x: 0, y: 0, z: 0, t: 0, dir: 2, count: 0x3F, checked: 0, maxHp: 400, frameTicks: 8, map: { stepTo: () => 0, triggerAt: () => 0 }, enc: { cls: () => 0, rate: () => 32 }, pool: [[E]], sub: createSubChips() });
  let w = mk(weak); w.sub.sneak = 10; stepWorld(w, new Set(['right'])); assert.equal(w.battle, undefined); assert.equal(w.sub.sneak, 9);
  w = mk(strong); w.sub.sneak = 10; stepWorld(w, new Set(['right'])); assert.equal(w.battle, strong); assert.equal(w.sub.last, strong);
  let hits = 0; for (let i = 0; i < 400; i++) { w = mk(weak); w.sub.loc = 10; w.sub.locBattle = strong; stepWorld(w, new Set(['right'])); if (w.battle === strong) hits++; }
  assert.ok(hits > 150 && hits < 250, `about half: ${hits}`);
});

import { stepBelt } from '../src/ui/cyberworld.mjs';
test('belts: the start row carries MegaMan past the end row, input-free, then he walks again', () => {
  const B = Array.from({ length: 8 }, (_, i) => [[1, 3, 5, 7][i & 3], [4, 0, -4, 0][i & 3], [0, 4, 0, -4][i & 3]]);
  const beltAt = (x, y) => Math.floor(y / 8) === -1 ? 0x4B : Math.floor(y / 8) === -5 ? 0x4F : 0; // start row y −1, end row y −5 (moving −y)
  const w = { x: 4, y: -4, z: 0, t: 0, map: { beltAt, floorAt: () => 0 }, beltTable: B };
  let n = 0; while (stepBelt(w) && n < 100) n++;
  assert.ok(w.y < -40 && w.y >= -48, `stopped past the end row (y ${w.y})`); assert.equal(w.belt, null); assert.equal(w.dir, 7);
});

test('cyberworld: a gateway is taken anywhere on its drawn diamond, at its own height', async () => {
  const { appLinkAt } = await import('../src/ui/cyberworld.mjs');
  const w = { x: 0, y: 0, z: 0, links: [{ x: 100, y: 100, z: 0 }, { x: -12, y: -76, z: 0 }] };
  for (const [x, y, want] of [[-12, -76, 'app:1'], [-4, -70, 'app:1'], [-21, -84, 'app:1'], [-24, -76, 0], [100, 108, 'app:0'], [0, 0, 0]]) {
    Object.assign(w, { x, y }); assert.equal(appLinkAt(w), want, `${x},${y}`);
  }
  Object.assign(w, { x: -12, y: -76, z: 32 }); assert.equal(appLinkAt(w), 0, 'another height');
});

test('PET SubChip list: A asks the game\'s "use it?", Yes uses it (MiniEnrg starts filling), No keeps it', async () => {
  const { createPetMenu, petInput, createSubChips } = await import('../src/ui/cyberworld.mjs');
  const w = { hp: 100, sub: createSubChips({ have: { 0x80: 2 } }), md: [] }, ctx = { w, T, maxHp: 400 };
  const m = createPetMenu(1); petInput(m, 'a', ctx); assert.deepEqual(m.chips, { cursor: 0 });
  petInput(m, 'a', ctx); assert.deepEqual(m.msg.pages, [['menu 7 80']]); assert.ok(m.msg.ask);
  petInput(m, 'right', ctx); petInput(m, 'a', ctx); assert.equal(m.msg, null); assert.equal(w.sub.have[0x80], 2); // No
  petInput(m, 'a', ctx); petInput(m, 'a', ctx); assert.equal(m.fill.left, 50); assert.equal(w.sub.have[0x80], 1); // Yes
});

test('Zenny from mystery data (kind 3; 7 trapped), and buying SubChips at a net merchant', async () => {
  const { takeMystery, mdReward, openShop, shopInput, stepShop, createSubChips, msgInput } = await import('../src/ui/cyberworld.mjs');
  assert.deepEqual(mdReward({ type: 'blue', flag: 1, contents: [{ kind: 3, value: 300 }] }), { zenny: 300, trapped: false });
  assert.deepEqual(mdReward({ type: 'blue', flag: 1, contents: [{ kind: 7, value: 500 }] }), { zenny: 500, trapped: true });
  const w = { x: 0, y: 0, sub: createSubChips(), md: [{ type: 'blue', flag: 9, x: 0, y: 0, reward: { zenny: 1200 } }] };
  takeMystery(w, T); assert.equal(w.zenny, 1200); assert.deepEqual(w.msg.pages, [['md 27']]); msgInput(w, 'a');
  const say = (i, id) => [[`shop ${i}` + (id ? ' ' + id.toString(16) : '')]];
  const ow = { shop: () => ({ items: [{ kind: 1, id: 0x81, price: 1000 }, { kind: 2, id: 9, price: 600 }, { kind: 1, id: 0x84, price: 7000 }], say }), subchips: { describe: () => ['desc'] } };
  assert.equal(openShop(w, ow, { shop: 2 }), true); assert.equal(w.shop.items.length, 2); // chips aren't sold (owner)
  shopInput(w, 'a'); assert.equal(w.shop.msg, null); // still sliding in: input waits
  for (let i = 0; i < 10; i++) stepShop(w); assert.equal(w.shop.col, 20); stepShop(w); assert.equal(w.shop.col, 21); // 2 columns a frame, 11 frames
  shopInput(w, 'a'); assert.deepEqual(w.shop.msg.pages, [['shop 4 81']]); shopInput(w, 'a'); // Yes
  assert.deepEqual(w.shop.msg.pages, [['shop 6 81']]); assert.equal(w.zenny, 200); assert.equal(w.sub.have[0x81], 1); shopInput(w, 'a');
  shopInput(w, 'down'); shopInput(w, 'a'); shopInput(w, 'a'); assert.deepEqual(w.shop.msg.pages, [['shop 8']]); shopInput(w, 'a'); // not enough
  w.zenny = 99999; w.sub.have[0x84] = 4; shopInput(w, 'a'); shopInput(w, 'a'); assert.deepEqual(w.shop.msg.pages, [['shop 9']]); shopInput(w, 'a'); // can't carry
  shopInput(w, 'r'); assert.deepEqual(w.shop.line, ['desc']);
  shopInput(w, 'b'); assert.deepEqual(w.shop.msg.pages, [['shop 2']]); shopInput(w, 'a'); assert.deepEqual(w.shop.msg.pages, [['shop 3']]); shopInput(w, 'a');
  let n = 0; while (w.shop && n < 100) { stepShop(w); n++; } assert.equal(n, 11 + 16 + 12); // slide out, wait, fade to black
});

test('boss Navis: models where the ghosts appear (replaced maps follow the merge), base battle, then 1 in 10 SP ghosts', async () => {
  const { navisFor, ghostsFor, spIndex, stepWorld, createSubChips } = await import('../src/ui/cyberworld.mjs');
  const NAVIS = (await import('../data/cyberworld-navis.mjs')).default;
  const fixed = NAVIS.filter(e => !e.walk); assert.equal(new Set(fixed.map(e => e.navi)).size, fixed.length); // each standing Navi once (the walking HeelNavis roam several maps)
  assert.deepEqual(NAVIS.filter(e => e.walk).map(e => `${e.navi} ${e.map}`), ['HeelNavi 0', 'HeelNavi 1', 'HeelNavi 2', 'HeelNaviX 3', 'HeelNaviX 4', 'HeelNaviX 5']);
  const M = { walk: new Map([[0x7F * 0xFE + 0x7F, [0]]]), triggers: new Map(), stepTo: () => null };
  const spot = { x: 4, y: 4, z: 0 };
  const net = await import('../src/ui/net.mjs');
  // BN5 ACDC Area 1 gets KnightMan and MagnetMan from BN5, and BN4's AquaMan (BN4 ACDC Area 1 is replaced by BN5's)
  const here = NAVIS.filter(e => { const P = net.replacedBy(e.game, e.group, e.map) || e; return P.game === 'bn5' && P.group === 0x90 && P.map === 0; }).map(e => e.navi).sort();
  assert.deepEqual(here, ['AquaMan', 'KnightMan', 'MagnetMan']);
  assert.deepEqual(ghostsFor('bn5', 0x90, 0, new Set(['KnightMan', 'HeatMan'])), ['KnightMan']);
  assert.ok(/SP/.test((await import('../src/battle/navis.mjs')).naviVariants('KnightMan')[spIndex('KnightMan')].name));
  let ghosts = 0;
  for (let i = 0; i < 2000; i++) {
    const w = { x: 0, y: 0, z: 0, t: 0, dir: 2, count: 0x3F, checked: 0, maxHp: 400, frameTicks: 8, map: { stepTo: () => 0, triggerAt: () => 0 }, enc: { cls: () => 0, rate: () => 32 }, pool: [[{ enemies: [] }]], sub: createSubChips(), ghosts: ['KnightMan'] };
    stepWorld(w, new Set(['right'])); if (w.battle?.ghost) { ghosts++; assert.equal(w.battle.navi, 'KnightMan'); assert.equal(w.battle.variant, spIndex('KnightMan')); }
  }
  assert.ok(ghosts > 120 && ghosts < 290, `about 1 in 10: ${ghosts} / 2000`);
});

import { naviModel } from '../src/ui/cyberworld.mjs';
test('Navi models: this BN6 version first, else any imported game that has the sprite', () => {
  const calls = [], mk = tag => (id, a) => (calls.push([tag, id, a]), tag === 'none' ? null : [{ tag, id }]);
  const ow = { version: 'bn6g', npc: mk('bn6g'), npcs: { bn5tc: mk('bn5tc'), bn4rs: mk('bn4rs') } };
  assert.deepEqual(naviModel(ow, { ow: { bn6g: 0x4A, bn5tc: 0x48 } }), [{ tag: 'bn6g', id: 0x4A }]);
  assert.deepEqual(naviModel(ow, { ow: { bn6f: 0x4A, bn5tc: 0x48 } }), [{ tag: 'bn5tc', id: 0x48 }]);
  assert.deepEqual(naviModel(ow, { ow: { bn5tp: 0x40 } }), null); // Team Protoman not imported: battle-sprite stand-in
  assert.deepEqual(naviModel(ow, { ow: { bn4rs: 0x55, bn4bm: 0x55 } }), [{ tag: 'bn4rs', id: 0x55 }]);
  assert.equal(naviModel(ow, {}), null);
});

import { navisFor, ghostsFor } from '../src/ui/cyberworld.mjs';
test('SP-only Navis (GridMan, TopMan, SparkMan): no model, ghost from the start', () => {
  assert.deepEqual(ghostsFor('bn5', 0x91, 1), ['GridMan']);
  assert.deepEqual(ghostsFor('bn4', 0x91, 0), ['TopMan']);
  assert.ok(!navisFor({}, 'bn5', 0x91, 1, { }).some(m => m.navi === 'GridMan'));
  if (ghostsFor('bn5', 0x86, 0).includes('SparkMan')) return; // BN4's ACDC Area 3 → BN5's ACDC Area
  assert.fail('SparkMan ghost not in BN5 ACDC Area');
});

import { npcsFor, NPC_THIN } from '../src/ui/cyberworld.mjs';
test('net NPCs: own spots, left-out ones moved onto the replacing map, thin main areas filled with general chatter', async () => {
  const NPCS = (await import('../data/cyberworld-npcs.mjs')).default;
  const net = await import('../src/ui/net.mjs');
  const M = { walk: new Map([[0, [0]]]), floorAt: () => 0 };
  // BN5 ACDC Area 1 keeps its own NPCs where the game puts them and takes BN6's and BN4's ACDC Area NPCs on free spots
  const own = NPCS.filter(r => r[0] === 'bn5' && r[1] === 0x90 && r[2] === 0).length;
  const moved = NPCS.filter(r => { const P = net.replacedBy(r[0], r[1], r[2]); return P && P.game === 'bn5' && P.group === 0x90 && P.map === 0; }).length;
  assert.ok(own > 0 && moved > 0);
  const L = npcsFor('bn5', 0x90, 0, { ...M, walk: null });
  assert.equal(L.length, own); // no free spots without a walk map: the moved ones wait
  // a main area with few NPCs of its own is filled up to NPC_THIN with general-chatter NPCs, the same ones each time
  const thin = [['bn6', 0x93, 1], ['bn6', 0x96, 1], ['bn4', 0x94, 1]].find(([g, gr, m]) => NPCS.filter(r => r[0] === g && r[1] === gr && r[2] === m).length < NPC_THIN);
  assert.ok(thin);
  const cells = new Map(); for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) cells.set((x + 0x7F) + (y + 0x7F) * 0xFE, [0]);
  const fake = { walk: cells, triggers: new Map(), floorAt: () => 0, stepTo: (fx, fy, tx, ty) => cells.has((Math.floor(tx / 8) + 0x7F) + (Math.floor(ty / 8) + 0x7F) * 0xFE) ? 0 : null };
  const a = npcsFor(...thin, fake).map(n => `${n.game}${n.text}`), b = npcsFor(...thin, fake).map(n => `${n.game}${n.text}`);
  assert.deepEqual(a, b); assert.equal(a.length, NPC_THIN);
  assert.ok(NPCS.filter(r => r[11]).length >= 40);
});

test('cyberworld: an NPC walks its game routine (turns from the start direction, 8-unit steps, waits), and waits for MegaMan', async () => {
  const { stepNpcs } = await import('../src/ui/cyberworld.mjs');
  const n = { x: 0, y: 0, z: 0, anim: 3, move: [3, 8, 2, 1, 11, 2, 0, 1, 3, 3, 60, 1, 15, 2, 4, 1, 7, 3, 60, 4] }; // the commonest BN6 walk
  const w = { x: 500, y: 500, npcs: [n] };
  for (let i = 0; i < 33; i++) stepNpcs(w); // the routine starts the walk, then 2 steps of 16 frames at speed 8 (0.5 a frame)
  assert.deepEqual([n.x, n.y], [0, 16]); assert.equal(n.anim, 11);
  stepNpcs(w); assert.equal(n.anim, 3); // stands, waits 60
  for (let i = 0; i < 60; i++) stepNpcs(w);
  for (let i = 0; i < 33; i++) stepNpcs(w); // back the other way (turned 4 eighths)
  assert.deepEqual([n.x, n.y], [0, 0]); assert.equal(n.anim, 15);
  for (let i = 0; i < 61; i++) stepNpcs(w);
  w.x = 0; w.y = 9; // MegaMan in the way of its next step
  for (let i = 0; i < 40; i++) stepNpcs(w);
  assert.ok(n.y < 2, 'it waits');
});
