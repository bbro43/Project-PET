import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PROGRAMS, LAYOUTS, canPlace, run, stats, cellsOf, CROSSES, programOf } from '../src/battle/navicust.mjs';

const id = name => PROGRAMS.find(p => p.name === name).id;
const part = (name, x, y, rot = 0, variant = 0) => ({ id: id(name), variant, x, y, rot, compressed: false });

test('program data from the ROM: 46 programs, Plus Parts flagged, the full board 5×5 with a frame', () => {
  assert.equal(PROGRAMS.length, 46);
  assert.ok(PROGRAMS.find(p => p.name === 'HP+500').plus);
  assert.ok(!PROGRAMS.find(p => p.name === 'SuprArmr').plus);
  assert.deepEqual(LAYOUTS[2].map(r => r.join('')), ['0333330', '3111113', '3111113', '3111113', '3111113', '3111113', '0333330']);
  assert.deepEqual(LAYOUTS[0][1].join(''), '3111130');
});

test('placement: on the board, not only on the frame, no overlap', () => {
  const ua = part('UnderSht', 3, 3);
  assert.ok(canPlace([], ua));
  assert.ok(!canPlace([ua], { ...ua }));                     // overlap
  assert.ok(!canPlace([], part('UnderSht', 0, 0)));          // off the board (corner)
  assert.equal(cellsOf(ua).length, 1); // the compressed shape (every part is compressed since 0.163.0)
});

test('RUN: programs work on the command line, bug off it; Plus Parts work off it', () => {
  const custom = part('Custom1', 3, 3), hp = part('HP+50', 1, 2); // HP+50 centred on row 1 would reach the frame
  const s = stats([custom, hp]);
  assert.equal(s.custom, 6); assert.equal(s.hpPlus, 50);
  assert.equal(s.run.bugs.reduce((a, b) => a + b, 0), 0);
  const off = part('Custom1', 3, 5); // program off the line → its bug type (4) and no effect
  const t = stats([off]);
  assert.equal(t.custom, 5); assert.equal(t.run.bugs[PROGRAMS.find(p => p.name === 'Custom1').bug], 2); // off the line + on the frame (3 rows tall)
});

test('RUN: two touching parts of the same colour bug, a Cross part picks the form', () => {
  // Attack+1 (white variant 0? colours [3,4,5]) — use two HP+50 of the same colour side by side
  const a = part('HP+50', 2, 2), b = part('HP+50', 3, 2);
  const r = run([a, b]);
  const hpBug = PROGRAMS.find(p => p.name === 'HP+50').bug;
  assert.equal(r.bugs[hpBug], 2);
  const s = stats([{ id: CROSSES[0].id, variant: 0, x: 1, y: 3, rot: 0 }]);
  assert.equal(s.cross, 'HeatCross');
});

import { createBattle, step, confirmCustom, CHARGE_TIMES, hitPlayer, shuffleHand } from '../src/battle/engine.mjs';
import { setPanel } from '../src/battle/panels.mjs';
test('battle uses the Customizer: HP+, Attack, Charge, Custom, SuperArmor, UnderShirt', () => {
  const navi = { hpPlus: 100, attack: 4, speed: 4, charge: 4, custom: 8, flags: new Set(['superArmor', 'underShirt']) };
  const s = createBattle({ seed: 2, navi });
  assert.equal(s.player.maxHp, 200);
  assert.equal(s.chargeTime, CHARGE_TIMES[4]);
  assert.equal(s.hand.length, 8);
  confirmCustom(s);
  const e = s.enemies[0], hp0 = e.hp;
  s.player.y = e.y;
  step(s, { a: true }); step(s, { a: false }); // tap the buster
  assert.equal(hp0 - e.hp, 5);                 // Attack 4 → 5 damage
  s.player.hp = 10; s.player.invuln = 0; s.player.state = 'idle'; s.attacker = null;
  hitPlayer(s, 50);                            // UnderShirt: 10 HP → 1; SuperArmor: no flinch
  assert.equal(s.player.hp, 1);
  assert.notEqual(s.player.state, 'flinch');
});

const nav = (flags, extra = {}) => ({ hpPlus: 0, attack: 0, speed: 0, charge: 0, custom: 5, flags: new Set(flags), ...extra });
const ready = s => { confirmCustom(s); for (const e of s.enemies) e.paralyzed = 1e6; s.player.invuln = 0; return s; };

test('FstBarr: the 10 HP barrier stops whole hits until it breaks (sub_801A802 clears the breaking hit too)', () => {
  const s = ready(createBattle({ seed: 3, navi: nav(['firstBarrier']) }));
  hitPlayer(s, 4); assert.equal(s.player.hp, 100); assert.equal(s.player.barrier, 6);
  hitPlayer(s, 10); assert.equal(s.player.hp, 100); assert.equal(s.player.barrier, 0);
  s.player.invuln = 0; hitPlayer(s, 10); assert.equal(s.player.hp, 90);
});

test('B+Left: Shield blocks for 20 ticks, Reflect answers with 50, AntiDmg throws a star', () => {
  for (const [ability, check] of [['Shield', s => assert.equal(s.player.hp, 100)], ['Reflect', s => assert.ok(s.enemies.some(e => e.maxHp - e.hp === 50) || s.enemies.every(e => e.hp >= 0))], ['AntiDmg', s => assert.equal(s.player.hp, 100)]]) {
    const s = ready(createBattle({ seed: 3, navi: nav([], { bLeft: ability }) }));
    for (const e of s.enemies) { e.hp = e.maxHp = 400; }
    s.player.y = s.enemies[0].y;
    for (let i = 0; i < 40; i++) step(s, { a: true }); // B held (the first press fires a shot), then Left
    step(s, { a: true, dir: 'left' });
    assert.equal(s.player.state, ability === 'AntiDmg' ? 'antidmg' : 'guard');
    const hp0 = s.enemies[0].hp; s.attacker = s.enemies[0]; hitPlayer(s, 30); s.attacker = null;
    check(s);
    if (ability !== 'Shield') assert.equal(hp0 - s.enemies[0].hp, 50);
    else assert.equal(hp0 - s.enemies[0].hp, 0);
  }
});

test('NumbrOpn deals 10 chips; ChpShufl reshuffles once', () => {
  const s = createBattle({ seed: 4, navi: nav(['numberOpen', 'chipShuffle']) });
  assert.equal(s.hand.length, 10);
  const before = s.hand.map(c => c.id).join();
  assert.ok(shuffleHand(s)); assert.equal(s.hand.length, 10);
  assert.ok(!shuffleHand(s));
  assert.notEqual(s.hand.map(c => c.id).join(), before);
});

test('AirShoes walk onto holes; FlotShoe ignores poison', () => {
  const s = ready(createBattle({ seed: 5, navi: nav(['airShoes', 'floatShoes']) }));
  s.player.x = 1; s.player.y = 1; setPanel(s, 0, 1, 'broken'); setPanel(s, 1, 1, 'poison');
  for (let i = 0; i < 60; i++) step(s, {});
  assert.equal(s.player.hp, 100);
  step(s, { dir: 'left' }); for (let i = 0; i < 30; i++) step(s, {});
  assert.equal(s.player.x, 0);
});

test('AutoHeal: 10% back when the battle is won', () => {
  const s = ready(createBattle({ seed: 6, navi: nav(['autoHeal']) }));
  s.player.hp = 50; for (const e of s.enemies) e.hp = 0;
  step(s, {});
  assert.equal(s.player.hp, 60);
});

import { REGUPS, REG_MAX } from '../src/battle/navicust.mjs';
test('RegUP parts: Regular memory 4 + 1/2/3 each, at most 99 (sub_803CFB0)', () => {
  const [r1, r2, r3] = REGUPS.map(r => r.id);
  assert.equal(stats([]).reg, 4);
  assert.equal(stats([{ id: r1, x: 1, y: 1, rot: 0 }, { id: r3, x: 2, y: 1, rot: 0 }]).reg, 8);
  const many = []; for (let y = 1; y <= 5; y++) for (let x = 1; x <= 5; x++) many.push({ id: r3, x, y, rot: 0 });
  assert.equal(stats(many).reg, Math.min(REG_MAX, 4 + 3 * 25));
});

test('every part uses its compressed shape (owner, 30 Nov 2026), never larger than the normal one', async () => {
  const { shapeOf } = await import('../src/battle/navicust.mjs');
  const n = s => s.flat().filter(Boolean).length;
  for (const P of PROGRAMS) { assert.deepEqual(shapeOf({ id: P.id, rot: 0 }), P.compressed, P.name); assert.ok(n(P.compressed) <= n(P.shape), P.name); }
});

test('compression codes from the ROM (byte_813B522): 10 buttons for every program whose shape compresses', () => {
  for (const P of PROGRAMS) {
    const shrinks = JSON.stringify(P.shape) !== JSON.stringify(P.compressed);
    assert.equal(!!P.code, shrinks, P.name);
    if (P.code) assert.match(P.code, /^[ABLR]{10}$/);
  }
  assert.equal(PROGRAMS.find(p => p.name === 'SuprArmr').code, 'ABLLAALRBA');
});

test('Cross / Beast parts (owner rules): one Cross, one Beast; same side makes the Beast Cross; anything else cannot be executed', async () => {
  const { formOf, CROSSES, BEASTS } = await import('../src/battle/navicust.mjs');
  const C = n => CROSSES.find(c => c.name === n), B = n => BEASTS.find(c => c.name === n);
  assert.deepEqual(formOf([C('HeatCross'), B('GregarBeast')]).form, 'HeatBeast');
  assert.deepEqual(formOf([C('DustCross'), B('FalzarBeast')]).form, 'DustBeast');
  assert.equal(formOf([B('GregarBeast')]).form, 'GregarBeast');
  assert.equal(formOf([C('HeatCross')]).form, 'HeatCross');
  assert.equal(formOf([C('HeatCross'), B('FalzarBeast')]).error, 'side');
  assert.equal(formOf([B('GregarBeast'), B('FalzarBeast')]).error, 'beasts');
  assert.equal(formOf([C('HeatCross'), C('ElecCross')]).error, 'two');
  assert.equal(formOf([{ form: 'soul', name: 'ProtoSoul' }, B('GregarBeast')]).error, 'soul');
});

test('A Beast Out part on its own makes plain Gregar / Falzar Beast', async () => {
  const { formOf, BEASTS, stats } = await import('../src/battle/navicust.mjs');
  for (const B of BEASTS) assert.deepEqual(formOf([B]), { form: B.name, cross: null, beast: B.name });
  const s = stats([{ id: 'beast:FalzarBeast', variant: 0, x: 3, y: 1, rot: 0 }]); // a Plus Part, off the command line
  assert.equal(s.cross, 'FalzarBeast'); assert.equal(s.formError, null);
  const hb = stats([{ id: 'cross:HeatCross', variant: 0, x: 1, y: 3, rot: 0 }, { id: 'beast:GregarBeast', variant: 0, x: 3, y: 1, rot: 0 }]);
  assert.equal(hb.cross, 'HeatBeast');

});

test('Soul parts: the newest game first, no duplicates; a Soul on the command line is the form', async () => {
  const { SOULS: PARTS, BEASTS } = await import('../src/battle/navicust.mjs');
  const { SOULS, FORMS } = await import('../data/rules.mjs');
  const names = SOULS.value.map(s => s.name);
  assert.equal(names.length, 21); assert.equal(new Set(names).size, 21);
  assert.equal(SOULS.value.filter(s => s.game === 'bn4').some(s => ['ProtoSoul', 'SearchSoul', 'NumberSoul'].includes(s.name)), false);
  assert.deepEqual(PARTS.map(p => p.name), [...names, 'GoldBassCross', 'SilverBassCross']); // + the BassCross Patch Card parts
  const s = stats([{ id: 'soul:NapalmSoul', variant: 0, x: 3, y: 3, rot: 0 }]);
  assert.equal(s.cross, 'NapalmSoul'); assert.equal(FORMS.value.NapalmSoul.element, 'fire');
  const bad = stats([{ id: 'soul:NapalmSoul', variant: 0, x: 3, y: 3, rot: 0 }, { id: 'beast:GregarBeast', variant: 0, x: 3, y: 1, rot: 0 }]);
  assert.equal(bad.formError?.error, 'soul');
});

test('BassCross parts: Gold yellow / Silver white Soul parts; the card\'s effects after the programs', () => {
  const g = stats([{ id: 'soul:GoldBassCross', variant: 0, x: 3, y: 3, rot: 0 }]), sv = stats([{ id: 'soul:SilverBassCross', variant: 0, x: 3, y: 3, rot: 0 }]);
  assert.equal(programOf('soul:GoldBassCross').variants[0].color, 2); assert.equal(programOf('soul:SilverBassCross').variants[0].color, 1);
  assert.equal(g.cross, 'GoldBassCross'); assert.equal(g.hpPlus, 200); assert.ok(g.flags.has('superArmor')); assert.equal(g.mega, 3);
  assert.equal(sv.cross, 'SilverBassCross'); assert.equal(sv.hpPct, 20); assert.ok(sv.flags.has('floatShoes')); assert.equal(sv.mega, 3);
  const two = stats([{ id: 'soul:GoldBassCross', variant: 0, x: 3, y: 3, rot: 0 }, { id: 'soul:NapalmSoul', variant: 0, x: 2, y: 3, rot: 0 }]);
  assert.equal(two.formError?.error, 'two');
});

test('Chaos Unison part (owner rule): only with one BN5 Soul; alone, with a Cross, a Beast, BassCross or a BN4 Soul it cannot be executed', async () => {
  const { formOf, CROSSES, BEASTS, SOULS, CHAOS_PARTS } = await import('../src/battle/navicust.mjs');
  const S = n => SOULS.find(c => c.name === n), [X] = CHAOS_PARTS;
  assert.deepEqual(formOf([S('ProtoSoul'), X]), { form: 'ProtoSoul', cross: 'ProtoSoul', beast: null, chaos: true });
  assert.equal(formOf([X]).error, 'chaos');
  assert.equal(formOf([S('RollSoul'), X]).error, 'chaos');
  assert.equal(formOf([S('GoldBassCross'), X]).error, 'chaos');
  assert.equal(formOf([CROSSES[0], X]).error, 'chaos');
  assert.equal(formOf([S('ProtoSoul'), BEASTS[0], X]).error, 'chaos');
  assert.equal(formOf([S('ProtoSoul'), X, X]).error, 'chaos');
  assert.equal(formOf([S('ToadSoul')]).chaos, undefined);
});

test('Beast and Chaos parts are 2×6 (owner rule): wherever they fit they reach the frame and bring the HP bug', async () => {
  const { stats, canPlace, cellsOf, BEASTS, CHAOS_PARTS } = await import('../src/battle/navicust.mjs');
  for (const P of [...BEASTS, ...CHAOS_PARTS]) assert.equal(P.bug, 9, P.name);
  const soul = { id: 'soul:ToadSoul', variant: 0, x: 1, y: 3, rot: 0 };
  let n = 0;
  for (const id of ['chaos:ChaosUnison', 'beast:GregarBeast']) for (let rot = 0; rot < 4; rot++) for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
    const part = { id, variant: 0, x, y, rot };
    if (!canPlace([soul], part)) continue;
    n++; assert.equal(cellsOf(part).length, 12); const b = stats([soul, part]).bugs[9]; assert.ok(b >= 1 && b <= 2, `${id} at ${x},${y} rot ${rot}`); // the frame, plus one more if it also crosses the command line
  }
  assert.ok(n > 0);
  assert.ok(stats([soul, { id: 'chaos:ChaosUnison', variant: 0, x: 3, y: 1, rot: 0 }]).chaos);
});

test('second page (app-made): shared colour count, programs from both under the caps, one form across both, bugs add up', async () => {
  const { stats, programOf, PROGRAMS, COMMAND_ROW } = await import('../src/battle/navicust.mjs');
  const P = n => PROGRAMS.find(p => p.name === n);
  const at = (name, x, y, variant = 0) => ({ id: P(name).id, variant: P(name).variants[variant].variant, x, y, rot: 0 });
  // HP+500 on each page's command line: both apply
  const one = [at('HP+500', 3, COMMAND_ROW)], two = [at('HP+500', 3, COMMAND_ROW, 1)];
  const s1 = stats(one), s2 = stats(one, undefined, two);
  assert.equal(s2.hpPlus, s1.hpPlus + 500, `page 2 adds HP (${s1.hpPlus} → ${s2.hpPlus})`);
  assert.ok(s2.run2, 'page 2 has its own RUN result');
  // the 4-colour limit counts both pages: colours split 3 + 2 still make 5 (bug type 0xB)
  const cols = new Map(); for (const p of PROGRAMS) for (const v of p.variants) if (!cols.has(v.color) && p.variants.length && !p.plus) cols.set(v.color, { id: p.id, variant: v.variant });
  const five = [...cols.values()].slice(0, 5);
  if (five.length === 5) {
    const a = five.slice(0, 3).map((q, i) => ({ ...q, x: 1 + 2 * i, y: 1, rot: 0 })), b = five.slice(3).map((q, i) => ({ ...q, x: 1 + 2 * i, y: 5, rot: 0 }));
    assert.ok(stats(a, undefined, b).bugs[0xB] >= 1, 'five colours across the pages bug');
    assert.equal(stats(a).bugs[0xB], 0);
  }
});

test('MegaMan max HP is capped at 2500 (owner)', async () => {
  const { megamanMaxHp, HP_CAP } = await import('../src/battle/engine.mjs');
  assert.equal(HP_CAP, 2500); assert.equal(megamanMaxHp({}), 100); assert.equal(megamanMaxHp({ hpPlus: 1550 }), 1650); assert.equal(megamanMaxHp({ hpPlus: 4650 }), 2500);
});

test('second page: two Cross parts across the pages cannot be executed; a Cross and its Beast make the Beast Cross', async () => {
  const { stats, CROSSES, BEASTS, COMMAND_ROW } = await import('../src/battle/navicust.mjs');
  const c = (P, x) => ({ id: P.id, variant: 0, x, y: COMMAND_ROW, rot: 0 });
  const heat = CROSSES.find(x => x.name === 'HeatCross'), elec = CROSSES.find(x => x.name === 'ElecCross'), greg = BEASTS.find(x => x.name === 'GregarBeast');
  assert.ok(stats([c(heat, 3)], undefined, [c(elec, 3)]).formError, 'two Crosses');
  const s = stats([c(heat, 3)], undefined, [{ id: greg.id, variant: 0, x: 1, y: 1, rot: 0 }]);
  assert.equal(s.formError, null); assert.equal(s.cross, 'HeatBeast');
});
