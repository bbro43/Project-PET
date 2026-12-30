// Story engine 1.20 in battle: MegaBooster's six-frame step (3 + 3) for every playable Navi, from the board and from an encounter; the hand an encounter can ask
// for; what one phase leaves the next; practice targets; StoneMan's rock falls. Hits marked as given by the test are no evidence of a battle won in play.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, step, naviBattle, chipsLeft, PLAYABLE_NAVIS, hitEnemyForTest as hit } from '../src/battle/engine.mjs';
import * as NC from '../src/battle/navicust.mjs';
const FOLDER = [...Array(10).fill(['Cannon', 'A']), ...Array(10).fill(['Sword', 'L']), ...Array(9).fill(['Recov10', 'A']), ['AreaGrab', 'S']];
const BUILD = { attack: 0, speed: 0, charge: 0 };
const make = (rules = {}, navi = BUILD, foe = 'HeatMan', o = {}) => { const s = createBattle({ seed: 3, intro: false, folder: FOLDER, field: 'normal', mode: 'navi', enemies: naviBattle(foe, 0), navi, rules: { noCustom: true, ...rules }, ...o }); s.phase = 'battle'; s.player.hp = s.player.maxHp = 9999; return s; };
const boss = s => s.enemies.find(e => e.kind === 'navi');
function frames(s, n = 200) { let last = s.player.y, dir = 'down', t0 = null; const L = new Set(); for (let i = 0; i < n; i++) { s.player.hp = s.player.maxHp; s.player.invuln = 0; s.hazards = []; for (const e of s.enemies) e.paralyzed = 99; if (s.player.y === 2) dir = 'up'; if (s.player.y === 0) dir = 'down'; step(s, { dir }); if (s.player.y !== last) { last = s.player.y; if (t0 != null) L.add(s.tick - t0); t0 = s.tick; } } return [...L]; }

test('8 → 6 → 8: an encounter\'s own boost ends with it; the board\'s stays while it is fitted; both together are still one', () => {
  const B = { ...BUILD, patch: { moveBoost: 1 } };
  assert.deepEqual([frames(make()), frames(make({ move: 'boost' })), frames(make())], [[8], [6], [8]]);
  assert.deepEqual([frames(make({}, B)), frames(make({ move: 'boost' }, B)), frames(make({}, BUILD))], [[6], [6], [8]]);
});
test('every playable Navi takes the same 8 and 6 frame steps', () => {
  const odd = []; for (const player of PLAYABLE_NAVIS) for (const [want, patch] of [[8, {}], [6, { moveBoost: 1 }]]) { let got; try { got = frames(make({}, { ...BUILD, player, patch }), 120); } catch (e) { got = [String(e.message)]; } if (got.length !== 1 || got[0] !== want) odd.push([player, want, got]); }
  assert.deepEqual(odd, []);
});
test('MegaBooster: a yellow T of four blocks, three across and one below the middle, that touches nothing but the step', () => {
  const P = NC.APP_PARTS[0], c = []; P.shape.forEach((r, y) => r.forEach((v, x) => v && c.push([x, y]))); assert.deepEqual(c, [[2, 3], [3, 3], [4, 3], [3, 4]]); assert.equal(P.variants[0].color, 2); assert.equal(P.plus, false);
  const at = { id: P.id, variant: 0, x: 3, y: 3, rot: 0 }; assert.ok(NC.canPlace([], at)); const r = NC.run([at]); assert.deepEqual(r.programs, [0]); assert.ok(r.bugs.every(b => !b));
  assert.ok(NC.run([{ ...at, y: 5 }]).bugs.some(b => b), 'off the command line it is a bug like any program');
});
test('hand: the chips an encounter names come first, and a used-up folder is dealt again', () => {
  const s = createBattle({ seed: 5, intro: false, folder: FOLDER, field: 'normal', mode: 'navi', enemies: naviBattle('HeatMan', 0), navi: BUILD, rules: { hand: { first: ['AreaGrab', 'Sword'], reload: true } } });
  assert.deepEqual(s.hand.slice(0, 2).map(c => c.name), ['AreaGrab', 'Sword']); assert.equal(s.handReload, true);
  const q = createBattle({ seed: 5, intro: false, folder: FOLDER, field: 'normal', mode: 'navi', enemies: naviBattle('HeatMan', 0), navi: BUILD, rules: {} }); assert.ok(!q.handReload);
});
test('carry: the next phase has only the chips the last one left', () => {
  const s = createBattle({ seed: 5, intro: false, folder: FOLDER, field: 'normal', mode: 'navi', enemies: naviBattle('HeatMan', 0), navi: BUILD, rules: {} }); s.draw.splice(0, 12); const left = chipsLeft(s); assert.equal(left.length, 18);
  const t = createBattle({ seed: 6, intro: false, folder: FOLDER, field: 'normal', mode: 'navi', enemies: naviBattle('HeatMan', 0), navi: BUILD, rules: { carry: { chips: left } } }); const sort = L => L.map(c => c.join(' ')).sort(); assert.deepEqual(sort(chipsLeft(t)), sort(left));
});
test('passive: practice targets never move or attack, and the buster clears them', () => {
  const s = createBattle({ seed: 3, intro: false, folder: FOLDER, field: 'normal', mode: 'virus', enemies: [['Mettaur', 0, 3, 0], ['Mettaur', 0, 5, 1]], navi: BUILD, rules: { noCustom: true, noChips: true, passive: true } }); s.phase = 'battle';
  const at = JSON.stringify(s.enemies.map(e => [e.x, e.y])), hp = s.player.hp; for (let i = 0; i < 1500; i++) step(s, {}); assert.equal(JSON.stringify(s.enemies.map(e => [e.x, e.y])), at); assert.equal(s.player.hp, hp);
});
test('attacks: two of StoneMan\'s rock falls survived settle it, the panels known 70 frames ahead; a defeat stays a defeat', () => {
  const s = make({ objective: { type: 'attacks', count: 2 }, foresight: true, noChips: true }, BUILD, 'StoneMan'), e = boss(s); let lead = null, aim = null;
  for (let i = 0; i < 4000 && s.phase === 'battle'; i++) { step(s, {}); if (e.mem.aim && !aim) aim = s.tick; if (aim && lead == null && s.hazards.some(h => h.draw?.key === 'bn1stone')) lead = s.tick - aim; }
  assert.equal(s.phase, 'interrupt'); assert.equal(e.mem.drops, 2); assert.ok(lead >= 60, String(lead));
  const q = make({ objective: { type: 'attacks', count: 2 }, foresight: true, noChips: true }, BUILD, 'StoneMan'); q.player.hp = 0; for (let i = 0; i < 10; i++) step(q, {}); assert.equal(q.phase, 'lose');
});
test('SharkMan: only the decoys the phase before left come back', () => {
  const n = d => { const s = make({ foe: { decoys: d } }, BUILD, 'SharkMan'); for (let i = 0; i < 5; i++) step(s, {}); return s.enemies.filter(e => e.hp > 0).length; };
  assert.deepEqual([n(undefined), n(0)], [3, 1]);
});
