// Story Mode Battle Chip economy (Checkpoints E1–E4): the slot's own Library, battle rewards from the games' drop tables and
// campaign guarantees, merchants and trades. ROM-free: data/story/drops.mjs holds the decoded tables.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newSave, migrate } from '../src/story/save.mjs';
import { registerChip, registerPA, libraryStats, battleRewards, applyRewards, rollDrop, parseReward, shopStock, buy, applyTrade, normalizeEconomy, LIBRARY_ENTRIES } from '../src/story/economy.mjs';
import DROPS from '../data/story/drops.mjs';

const fresh = () => newSave({ slot: 1, campaign: { id: 't', objective: null }, start: { area: 'a', x: 0, y: 0 }, folder: [['Cannon', 'A'], ['Cannon', 'A'], ['AirShot', '*']] });
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; }; // a scripted random number

test('E1: a New Game registers the starter chips; discoveries stay after the chips are gone; new chip vs new code', () => {
  const S = fresh();
  assert.deepEqual(S.library.chips, { Cannon: ['A'], AirShot: ['*'] });
  assert.deepEqual(registerChip(S, 'Cannon', 'A'), { newChip: false, newCode: false });
  assert.deepEqual(registerChip(S, 'Cannon', 'B'), { newChip: false, newCode: true });
  assert.deepEqual(registerChip(S, 'Sword', 'S'), { newChip: true, newCode: true });
  S.inventory.chips = {}; const L = libraryStats(S);
  assert.equal(L.standard.seen, 3, 'discovered chips are kept when none are owned'); assert.deepEqual(L.formerly.sort(), ['AirShot', 'Cannon', 'Sword']);
  assert.ok(L.standard.total > 400 && L.mega.total > 0 && L.giga.total > 0 && L.pa.total > 0);
  assert.equal(registerPA(S, 'O-Canon1'), true); assert.equal(registerPA(S, 'O-Canon1'), false); assert.equal(libraryStats(S).pa.seen, 1);
  assert.ok(LIBRARY_ENTRIES.pa.includes('O-Canon1'));
});

test('E1: a save from before the economy gets its Library from what it owns', () => {
  const S = fresh(); delete S.library; delete S.shops; S.inventory.subchips = { have: [], max: 4 }; S.inventory.chips['Sword S'] = 1;
  const M = migrate(S);
  assert.deepEqual(Object.keys(M.library.chips).sort(), ['AirShot', 'Cannon', 'Sword']); assert.deepEqual(M.inventory.subchips.have, {}); assert.deepEqual(M.shops, {});
});

test('E3: the drop roll follows the games\' code (enemy pick, HP half, level tier, pair)', () => {
  assert.equal(DROPS.levels.length, 12); assert.deepEqual(DROPS.levels[11], Array(16).fill(16)); assert.deepEqual(DROPS.levels[0], Array(16).fill(0));
  const t = k => DROPS.tables[DROPS.enemies[k]].map(i => DROPS.rewards[i]);
  assert.deepEqual(t('Mettaur/0').slice(0, 10), ['z100', 'z100', 'z100', 'z100', 'z150', 'z150', 'Rflectr1 P', 'Rflectr1 P', 'Rflectr1 A', 'Rflectr1 A']);
  assert.ok(t('navi:HeatMan/0').every(r => r === 'HeatMan H'));
  // level S, healthy: tier 16 → entries 8 / 9
  assert.equal(rollDrop(DROPS, ['Mettaur/0'], { level: 11, hp: 100, maxHp: 100 }, seq(0, 0, 0)).text, 'Rflectr1 A');
  // level 1, hurt (HP ≤ 3/8): the second half, tier 0 → HP
  assert.equal(rollDrop(DROPS, ['Mettaur/0'], { level: 1, hp: 30, maxHp: 100 }, seq(0, 0, 0)).text, 'hp100');
  // one enemy picked from all of them
  assert.equal(rollDrop(DROPS, ['Mettaur/0', 'navi:HeatMan/0'], { level: 5, hp: 100, maxHp: 100 }, seq(0.9, 0, 0)).enemy, 'navi:HeatMan/0');
  assert.deepEqual(parseReward('!bn4 Thunder L'), { kind: 'none', why: '!bn4 Thunder L' }); assert.deepEqual(parseReward('z300'), { kind: 'zenny', n: 300 });
});

test('E2: rewards — repeatable drops, exemptions, a guarantee given once and never with a duplicate ordinary reward', () => {
  const S = fresh(), b = { enemies: ['Mettaur/0'], level: 11, hp: 100, maxHp: 100 }, rng = seq(0, 0, 0);
  const X = { drops: 'rom' };
  let R = battleRewards(S, X, b, { drops: DROPS }, rng);
  assert.equal(R.items.length, 1); assert.deepEqual(R.items[0], { kind: 'chip', name: 'Rflectr1', code: 'A', n: 1, ordinary: true, newChip: true, newCode: true });
  applyRewards(S, R); assert.equal(S.inventory.chips['Rflectr1 A'], 1); assert.deepEqual(S.library.chips.Rflectr1, ['A']);
  R = battleRewards(S, X, b, { drops: DROPS }, rng); assert.equal(R.items[0].newChip, false); applyRewards(S, R);
  assert.equal(S.inventory.chips['Rflectr1 A'], 2, 'a repeatable virus battle keeps giving chips');
  for (const ex of [{ drops: 'none' }, { outcome: { type: 'scripted' } }, { outcome: { type: 'witnessed' } }]) { const E = battleRewards(S, ex, b, { drops: DROPS }, rng); assert.equal(E.items.length, 0); assert.equal(E.screen, false); }
  const G = { reward: { claim: 'c1', chips: { 'Sword S': 1 }, zenny: 500 } };
  R = battleRewards(S, G, b, { drops: DROPS }, rng);
  assert.deepEqual(R.items.map(i => i.kind), ['chip', 'zenny'], 'the guarantee takes the reward screen; no ordinary drop beside it');
  let hp = 0; applyRewards(S, R, n => { hp += n; }); assert.ok(S.claims.includes('c1')); assert.equal(S.zenny, 500);
  applyRewards(S, R); assert.equal(S.zenny, 500, 'a stale or repeated result gives the guarantee nothing');
  R = battleRewards(S, G, b, { drops: DROPS }, rng); assert.equal(R.guaranteed, null); assert.equal(R.items[0].ordinary, true, 'after the claim the battle drops normally');
  const H = battleRewards(S, { reward: { claim: 'c2', hp: 50, subchips: { MiniEnrg: 1 }, programs: { '1.0': 1 } } }, b, {}, rng);
  applyRewards(S, H, n => { hp += n; }); assert.equal(hp, 50); assert.equal(S.inventory.subchips.have.MiniEnrg, 1); assert.equal(S.inventory.programs['1.0'], 1);
  const A = battleRewards(fresh(), { drops: { table: 't', mode: 'replace' } }, b, { drops: DROPS, tables: { t: { entries: [{ reward: 'Cannon B', minLevel: 8 }] } } }, rng);
  assert.deepEqual(A.items.map(i => i.name + ' ' + i.code), ['Cannon B'], 'an authored table replaces the ROM one');
});

test('E4: merchants — prices, limited stock per slot, conditions, Library registration, never the folder', () => {
  const S = fresh(); S.zenny = 1000;
  const shop = { stock: [{ chip: 'Sword S', price: 400, stock: 1 }, { chip: 'Cannon B', price: 100 }, { subchip: 'MiniEnrg', price: 50 }, { chip: 'WideSwrd Y', price: 900, when: { flag: 'POSTGAME' } }] };
  const holds = c => !c.flag; let L = shopStock(S, 'm', shop, holds);
  assert.equal(L.length, 3, 'postgame stock hidden'); assert.equal(L[0].left, 1); assert.equal(L[1].left, null);
  const folder0 = JSON.stringify(S.pet['pet.folders.v1']);
  let r = buy(S, 'm', shop, 0); assert.equal(r.ok, true); assert.equal(r.given.newChip, true); assert.equal(S.zenny, 600);
  assert.equal(buy(S, 'm', shop, 0).why, 'stock'); assert.equal(S.inventory.chips['Sword S'], 1); assert.deepEqual(S.library.chips.Sword, ['S']);
  assert.equal(JSON.stringify(S.pet['pet.folders.v1']), folder0, 'a bought chip never goes into a folder');
  assert.equal(buy(S, 'm', shop, 1).given.newCode, true); assert.equal(S.inventory.purchases.length, 2);
  S.zenny = 10; assert.equal(buy(S, 'm', shop, 1).why, 'zenny');
  S.zenny = 1000; S.inventory.subchips.max = 1; buy(S, 'm', shop, 2); assert.equal(buy(S, 'm', shop, 2).why, 'full');
  assert.equal(shopStock(fresh(), 'm', shop, holds)[0].left, 1, 'stock is per slot');
});

test('trades: give and get once; refused while a folder needs the chip', () => {
  const S = fresh(); S.inventory.chips['Sword S'] = 1;
  const T = { id: 'tr1', give: { chips: { 'Sword S': 1 } }, get: { chips: { 'WideSwrd Y': 1 } } };
  let r = applyTrade(S, T); assert.equal(r.ok, true); assert.equal(S.inventory.chips['Sword S'], undefined); assert.equal(S.inventory.chips['WideSwrd Y'], 1); assert.equal(r.given[0].newChip, true);
  assert.equal(applyTrade(S, T).why, 'done');
  r = applyTrade(S, { id: 'tr2', give: { chips: { 'Cannon A': 1 } }, get: { zenny: 10 } }); assert.equal(r.why, 'inFolder', 'both owned Cannon A are in LanFldr');
  assert.equal(S.inventory.chips['Cannon A'], 2);
});

test('a Program Advance registers only when it is used: forming and backing out of the Custom Screen does not', async () => {
  const { createBattle, step, formation, confirmCustom } = await import('../src/battle/engine.mjs');
  const s = createBattle({ enemies: formation('Mettaur', 0, 1), seed: 3, navi: { flags: new Set() } });
  s.hand = [['Cannon', 'A'], ['Cannon', 'B'], ['Cannon', 'C']].map(([name, code]) => ({ name, code, id: 1 }));
  s.picked = [0, 1, 2]; s.picked = []; // picked, then put back (cancelled): nothing confirmed
  assert.equal(s.paFormed, undefined);
  s.picked = [0, 1, 2]; confirmCustom(s);
  assert.equal(s.queue[0].name, 'GigaCan1', 'Cannon A B C forms GigaCan1'); assert.equal(s.paFormed, undefined, 'formed, not yet used');
  for (let i = 0; i < 400 && s.queue.length; i++) step(s, i % 2 ? {} : { b: true });
  assert.deepEqual(s.paFormed, ['GigaCan1'], 'registered once it was used');
});

test('deferred receipts: the grant pays at once; the receipt shows later, once, and never pays again', async () => {
  const { applyGrant, startEvent } = await import('../src/story/script.mjs');
  const S = fresh(); const g = { claim: 'main.rwd.v1_b11', chips: { 'NumbrMan N': 1 }, zenny: 250, display: 'defer' };
  const ev = { id: 'e', do: [{ grant: g }, { flag: { set: 'ROOM_FREE' } }] };
  const said = []; const host = { say: (p, f, done) => { said.push(p); host.next = done; }, granted() {}, checkpoint() {} };
  const R = startEvent(ev, S, {}, host); R.step();
  assert.equal(S.zenny, 250); assert.equal(S.inventory.chips['NumbrMan N'], 1); assert.equal(said.length, 0, 'no receipt yet'); assert.equal(S.receipts.length, 1);
  const copy = JSON.parse(JSON.stringify(S)); // a reload before the receipt shows: the payment and the pending receipt are both saved
  const R2 = startEvent({ id: 'r', do: [{ receipts: true }] }, copy, {}, host); R2.step();
  assert.deepEqual(said[0][0], ['Got NumbrMan N!', 'NEW chip!']); assert.deepEqual(said[0][1], ['Got 250 Zenny!']);
  host.next(); R2.step(); assert.deepEqual(copy.receipts, [], 'dismissed: cleared');
  const R3 = startEvent({ id: 'r', do: [{ receipts: true }, { grant: g }] }, copy, {}, host); R3.step();
  assert.equal(said.length, 1, 'nothing to show again'); assert.equal(copy.zenny, 250, 'the grant never repays'); assert.equal(copy.inventory.chips['NumbrMan N'], 1);
});

test('fixed-only encounters: drops "none" keeps the fixed award and never falls back to an ordinary drop, even once claimed', () => {
  const S = fresh(), b = { enemies: ['Mettaur/0'], level: 11, hp: 100, maxHp: 100 }, rng = seq(0, 0, 0);
  const X = { reward: { claim: 'main.rwd.v1_b02', chips: { 'Wave S': 1 }, zenny: 100 }, drops: 'none' };
  let R = battleRewards(S, X, b, { drops: DROPS }, rng);
  assert.deepEqual(R.items.map(i => i.kind + ':' + (i.name || i.n)), ['chip:Wave', 'zenny:100']); assert.equal(R.screen, true);
  applyRewards(S, R); assert.equal(S.zenny, 100); assert.equal(S.inventory.chips['Wave S'], 1);
  R = battleRewards(S, X, b, { drops: DROPS }, rng);
  assert.deepEqual(R.items, [], 'claimed: no ordinary fallback'); assert.equal(R.screen, false);
  const none = battleRewards(fresh(), { drops: 'none' }, b, { drops: DROPS }, rng); assert.deepEqual(none.items, []); assert.equal(none.screen, false, 'B00: no RESULT screen, no loot');
});

test('trades protect every saved folder preset, not just the equipped one', () => {
  const S = fresh(); S.inventory.chips['Sword S'] = 3;
  const F = S.pet['pet.folders.v1']; F.folders[1] = { name: 'Preset2', chips: [['Sword S'.split(' ')[0], 'S'], ['Sword', 'S'], ['Sword', 'S']] }; // the unequipped preset uses all three
  const r = applyTrade(S, { id: 't', give: { chips: { 'Sword S': 1 } }, get: { zenny: 1 } });
  assert.equal(r.why, 'inFolder'); assert.equal(S.inventory.chips['Sword S'], 3, 'nothing taken');
  F.folders[1].chips.pop(); assert.equal(applyTrade(S, { id: 't', give: { chips: { 'Sword S': 1 } }, get: { zenny: 1 } }).ok, true, 'once every preset fits, it trades');
});
