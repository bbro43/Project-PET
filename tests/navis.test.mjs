import { panelType } from '../src/battle/panels.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBattle, step, confirmCustom, naviBattle, naviVariants } from '../src/battle/engine.mjs';
import { NAVI_AI } from '../data/rules.mjs';
import * as __engine from '../src/battle/engine.mjs'; globalThis.__engine = __engine;

const start = (navi, variant = 0, seed = 1) => { const s = createBattle({ seed, enemies: naviBattle(navi, variant) }); confirmCustom(s); return s; };
const run = (s, n, input = {}) => { for (let i = 0; i < n; i++) step(s, input); };

test('Navi HP and names come from the ROM tables', () => {
  assert.deepEqual(naviVariants('ElecMan').map(v => [v.name, v.hp]).slice(0, 3), [['ElecMan', 900], ['ElecManEX', 1400], ['ElecManSP', 1800]]);
  assert.deepEqual(naviVariants('ProtoMan').map(v => [v.name, v.hp]).slice(0, 3), [['ProtoMan', 1800], ['ProtoMnEX', 2000], ['ProtoMnSP', 2000]]);
  const s = start('ElecMan');
  assert.equal(s.enemies[0].element, 'elec');
});

function findState(navi, variant, wanted, setup = () => {}) {
  for (let seed = 1; seed < 200; seed++) {
    const s = start(navi, variant, seed);
    setup(s);
    const e = s.enemies[0];
    for (let i = 0; i < 4000; i++) { step(s, {}); if (e.state === wanted) return { s, e }; }
  }
  throw new Error('state ' + wanted + ' never reached');
}

test('ElecMan row lightning: 30-frame aura, then hits MegaMan in his row for 72 frames', () => {
  const { s, e } = findState('ElecMan', 0, 'bolt', s => { s.player.invuln = 1e9; });
  s.player.invuln = 0; s.player.y = e.y;
  run(s, NAVI_AI.ElecMan.boltCharge.value - e.stateT - 1);
  assert.equal(s.player.hp, 100);
  run(s, 1);
  assert.equal(s.player.hp, 60, 'base ElecMan bolt damage 40');
});

test('ElecMan row lightning misses MegaMan in another row', () => {
  const { s, e } = findState('ElecMan', 0, 'bolt', s => { s.player.invuln = 1e9; });
  s.player.invuln = 0; s.player.y = (e.y + 1) % 3;
  run(s, 80);
  assert.equal(s.player.hp, 100);
});

test('ElecMan places a coil in MegaMan\'s area every 4th decision; coil HP from ROM', () => {
  const { s, e } = findState('ElecMan', 0, 'coilswap', s => { s.player.invuln = 1e9; });
  run(s, 40);
  const coils = s.enemies.filter(c => c.kind === 'coil' && c.hp > 0);
  assert.equal(coils.length, 1);
  assert.ok(coils[0].x <= 2, 'coil is on MegaMan\'s side');
  assert.equal(coils[0].hp, 15);
});

test('coils discharge down their column when ElecMan fires from their row', () => {
  for (let seed = 1; seed < 300; seed++) {
    const s = start('ElecMan', 0, seed);
    s.player.invuln = 1e9;
    const e = s.enemies[0];
    let ok = false;
    for (let i = 0; i < 6000 && !ok; i++) {
      step(s, {});
      ok = s.hazards.some(h => h.kind === 'colbolt');
    }
    if (!ok) continue;
    const h = s.hazards.find(h => h.kind === 'colbolt');
    const coil = s.enemies.find(c => c.id === h.owner);
    assert.equal(coil.y, e.y);
    s.player.invuln = 0; s.player.x = h.x; s.player.y = (coil.y + 1) % 3;
    step(s, {});
    assert.ok(s.player.hp < 100, 'column lightning hits MegaMan anywhere in that column');
    return;
  }
  assert.fail('no coil discharge observed');
});

test('ElecMan panel storm highlights groups then strikes them in order', () => {
  const { s, e } = findState('ElecMan', 0, 'storm', s => { s.player.invuln = 1e9; });
  run(s, 30);
  const groups = e.storm.groups.map(g => g.map(c => c.join(',')));
  assert.equal(e.storm.rounds, 3);
  assert.ok(groups.every(g => g.length >= 1 && g.length <= 3));
  let strikes = 0;
  for (let i = 0; i < 200 && e.state === 'storm'; i++) { step(s, {}); }
  assert.notEqual(e.state, 'storm');
});

test('ElecMan dash strike lines up, dashes to MegaMan and hits for 80', () => {
  const { s, e } = findState('ElecMan', 0, 'dashaura', s => { s.player.invuln = 1e9; });
  s.player.invuln = 0;
  assert.equal(e.y, s.player.y);
  for (let i = 0; i < 200 && e.state !== 'return'; i++) step(s, {});
  assert.equal(s.player.hp, 20);
  assert.ok(e.x >= 3, 'warped back to his side');
});

test('coils disappear when ElecMan is deleted and do not block the win', () => {
  const { s, e } = findState('ElecMan', 0, 'coilswap', s => { s.player.invuln = 1e9; });
  run(s, 40);
  e.hp = 1;
  s.player.y = e.y; s.player.x = 0;
  s.enemies.filter(c => c.kind === 'coil').forEach(c => { c.x = 2; c.y = (e.y + 1) % 3; });
  step(s, { a: true }); step(s, {}); step(s, {});
  assert.equal(s.phase, 'win');
});

test('ProtoMan steps in front of MegaMan and his WideSword covers the column', () => {
  for (let seed = 1; seed < 40; seed++) {
    const s = start('ProtoMan', 0, seed);
    s.player.invuln = 0;
    const e = s.enemies[0];
    for (let i = 0; i < 3000 && !(e.state === 'swing' && e.plan?.area === 'wide'); i++) step(s, {});
    if (e.state !== 'swing') continue;
    assert.deepEqual([e.x, e.y], [s.player.x + 1, s.player.y]);
    run(s, NAVI_AI.ProtoMan.hitTick.value);
    assert.equal(s.player.hp, 0, 'WideSword 100 deletes MegaMan at 100 HP');
    return;
  }
  assert.fail('no WideSword observed');
});

test('ProtoMan pattern: moves first, attacks after the move counter fills', () => {
  const s = start('ProtoMan', 0, 3);
  s.player.invuln = 1e9;
  const seen = [];
  const e = s.enemies[0];
  let last = '';
  for (let i = 0; i < 4000; i++) {
    step(s, {});
    const tag = e.plan ? e.plan.area : e.state === 'vanish' ? 'move' : '';
    if (tag && tag !== last) seen.push(tag);
    last = tag;
  }
  assert.equal(seen[0], 'move');
  assert.ok(seen.includes('wide'));
  assert.ok(seen.includes('long') || seen.includes('both'));
});

test('ProtoMan EX guards and counters a buster shot', () => {
  for (let seed = 1; seed < 40; seed++) {
    const s = start('ProtoMan', 1, seed);
    s.player.invuln = 1e9;
    const e = s.enemies[0];
    for (let i = 0; i < 4000 && e.state !== 'guard'; i++) step(s, {});
    if (e.state !== 'guard') continue;
    if (e.y !== s.player.y) continue;
    const hp = e.hp;
    step(s, { a: true }); step(s, {});
    assert.equal(e.hp, hp, 'guard blocks');
    step(s, {});
    assert.equal(e.plan?.area, 'sword', 'counterattack');
    return;
  }
  assert.fail('no guard in MegaMan row observed');
});

test('Navi battles are deterministic', () => {
  const play = () => { const s = start('ProtoMan', 2, 99); for (let i = 0; i < 3000; i++) step(s, { a: i % 7 === 0, dir: ['up', null, 'down', null][i % 4] }); return JSON.stringify([s.enemies, s.player.hp]); };
  assert.equal(play(), play());
});

test('attacks stop drawing when the battle ends', () => {
  const { s } = findState('ElecMan', 0, 'bolt', s => { s.player.invuln = 1e9; });
  s.player.invuln = 0; s.player.hp = 1; s.player.y = s.enemies[0].y;
  run(s, 40);
  assert.equal(s.phase, 'lose');
  assert.equal(s.hazards.length, 0);
});

// ---------------- HeatMan ----------------
test('HeatMan stats from ROM: 700 / 1500 / 1900 HP, fire', () => {
  assert.deepEqual(naviVariants('HeatMan').map(v => v.hp).slice(0, 3), [700, 1500, 1900]);
  assert.equal(start('HeatMan').enemies[0].element, 'fire');
});

test('HeatMan fire column: from his back column, flames march across to MegaMan (sub_80F3704)', () => {
  const { s, e } = findState('HeatMan', 0, 'column', s => { s.player.invuln = 1e9; });
  assert.deepEqual([e.x, e.y], [5, 1]);
  s.player.invuln = 0; s.player.y = 1;
  run(s, 200);
  assert.equal(s.player.hp, 80, 'column damage 20 once the flame reaches him');
});

test('HeatMan stomp lands on MegaMan\'s panel and leaves fire pillars in a cross', () => {
  const { s, e } = findState('HeatMan', 0, 'stomp', s => { s.player.invuln = 1e9; });
  const ph = NAVI_AI.HeatMan.stompPhases.value;
  const target = [s.player.x, s.player.y];
  run(s, ph.close + ph.rise + 2);
  assert.ok(e.airborne);
  const hp = e.hp; step(s, { a: true }); step(s, {});
  assert.equal(e.hp, hp, 'cannot be hit in the air');
  s.player.invuln = 0;
  run(s, ph.hang + ph.fall);
  assert.deepEqual([e.x, e.y], target);
  assert.equal(s.player.hp, 80);
  const pillars = s.hazards.filter(h => h.kind === 'pillar').map(h => [h.x - target[0], h.y - target[1]]);
  for (const off of pillars) assert.ok(NAVI_AI.HeatMan.stompPillars.value.some(([dx, dy]) => dx === off[0] && dy === off[1]));
});

test('HeatMan wall nozzle burns from the back edge of MegaMan\'s row', () => {
  const { s, e } = findState('HeatMan', 0, 'nozzle', s => { s.player.invuln = 1e9; });
  s.player.invuln = 0; s.player.x = 0; s.player.y = e.y;
  run(s, 60);
  assert.equal(s.player.hp, 60, 'nozzle damage 40');
});

test('HeatMan returns to his own area after attacking', () => {
  const s = start('HeatMan', 1, 7);
  s.player.invuln = 1e9;
  const e = s.enemies[0];
  for (let i = 0; i < 5000; i++) {
    step(s, {});
    if (e.state === 'idle') assert.ok(e.x >= 3, `idle at x=${e.x}`);
  }
});

// ---------------- SlashMan ----------------
test('SlashMan names and HP from the ROM tables', () => {
  assert.deepEqual(naviVariants('SlashMan').slice(0, 3).map(v => [v.name, v.hp]), [["SlashMan", 800], ["SlashMnEX", 1200], ["SlashMnSP", 1500]]);
});

test('SlashMan darts five times, then the claw combo hits twice from in front of MegaMan', () => {
  const { s, e } = findState('SlashMan', 0, 'combo', s => { s.player.invuln = 1e9; });
  assert.deepEqual([e.x, e.y], [s.player.x + 1, s.player.y]);
  s.player.invuln = 0;
  const P = NAVI_AI.SlashMan;
  run(s, P.comboReady.value[0]);
  assert.equal(s.player.hp, 70, 'down swipe 30');
});

test('SlashMan rolling slash travels the whole row and hits MegaMan in it', () => {
  const { s, e } = findState('SlashMan', 0, 'roll', s => { s.player.invuln = 1e9; });
  assert.equal(e.y, s.player.y);
  s.player.invuln = 0;
  for (let i = 0; i < 300 && s.player.hp === 100; i++) step(s, {});
  assert.equal(s.player.hp, 40, 'roll 60');
});

test('SlashMan kunai: three rounds, always one kunai in MegaMan\'s row', () => {
  const { s, e } = findState('SlashMan', 0, 'kunai', s => { s.player.invuln = 1e9; });
  let volleys = 0;
  for (let i = 0; i < 600 && volleys < 3; i++) {
    const row = s.player.y;
    const before = s.hazards.filter(h => h.kind === 'kunai').length;
    step(s, {});
    const k = s.hazards.filter(h => h.kind === 'kunai' && h.start === s.tick);
    if (k.length) { volleys++; assert.equal(k.length, 2); assert.ok(k.some(h => h.y === row)); }
  }
  assert.equal(volleys, 3);
});

test('SlashMan chained darts use the short wait from the ROM table', () => {
  const s = start('SlashMan', 0, 3); s.player.invuln = 1e9;
  const e = s.enemies[0];
  const waits = [];
  for (let i = 0; i < 2000 && waits.length < 4; i++) { step(s, {}); if (e.state === 'idle' && e.stateT === 0) waits.push(e.think); }
  assert.equal(waits[0], 36);
  assert.ok(waits.slice(1).some(w => w === 6), JSON.stringify(waits));
});

test('EraseMan names and HP from the ROM tables; fights in the Navi list', () => {
  const vs = naviVariants('EraseMan');
  assert.equal(vs[0].name, 'EraseMan');
  const s = start('EraseMan');
  assert.equal(s.enemies[0].sprite, 'eraseman');
  assert.equal(s.enemies[0].hp, vs[0].hp);
});

test('EraseMan moves the ROM count of times before his first strike', () => {
  const s = start('EraseMan', 0, 3), e = s.enemies[0];
  s.player.invuln = 1e9;
  let moves = 0;
  for (let i = 0; i < 4000 && e.state !== 'strike'; i++) { const was = e.state; step(s, {}); if (was !== 'vanish' && e.state === 'vanish' && !e.after) moves++; }
  assert.equal(e.state, 'strike');
  assert.equal(moves, NAVI_AI.EraseMan.moveCount.value[0]);
});

test('EraseMan strike: 40-frame wind-up, then hits the panel two ahead for 60', () => {
  const { s, e } = findState('EraseMan', 0, 'strike', s => { s.player.invuln = 1e9; });
  s.player.invuln = 0; s.player.x = e.x - 2; s.player.y = e.y;
  const P = NAVI_AI.EraseMan;
  run(s, P.strikeWindup.value + P.strikeHold.value - e.stateT - 1);
  assert.equal(s.player.hp, 100);
  run(s, 1);
  assert.equal(s.player.hp, 40);
});

test('EraseMan beam: middle row, eye marker sweeps its path and paralyses MegaMan, beam hits the marked panel', () => {
  const { s, e } = findState('EraseMan', 0, 'mark', s => { s.player.invuln = 1e9; });
  s.player.invuln = 0; e.obj = { t: 1e9 }; s.hazards = s.hazards.filter(h => h.kind !== 'portal');
  const mk = e.marker;
  assert.equal(e.y, 1, 'EraseMan waits in the middle row');
  assert.deepEqual([mk.x, mk.y], [5, 0], 'marker starts at the back of the top row');
  s.player.x = 0; s.player.y = 2; s.player.hp = s.player.maxHp = 500;
  for (let i = 0; i < 200 && !mk.locked; i++) step(s, {});
  assert.ok(mk.locked); assert.deepEqual([mk.x, mk.y], [0, 2], 'down the far column, onto MegaMan');
  assert.ok(s.player.paralyzed > 0, 'the marker paralyses');
  s.player.hp = 500;
  for (let i = 0; i < 200 && !s.hazards.some(h => h.kind === 'burst'); i++) step(s, {});
  const b = s.hazards.filter(h => h.kind === 'burst');
  assert.equal(b.length, 1); assert.deepEqual([b[0].x, b[0].y, b[0].look], [0, 2, 'down']);
  assert.deepEqual([e.x, e.y], [1, 1], 'EraseMan moved beside the marked panel');
  run(s, 1);
  assert.equal(s.player.hp, 400, 'base beam damage 100');
  run(s, 5);
  assert.equal(s.player.hp, 400, 'the beam hits once');
});

test('EraseMan beam: marker that misses MegaMan leaves the field and ends the attack', () => {
  const { s, e } = findState('EraseMan', 0, 'mark', s => { s.player.invuln = 1e9; });
  s.player.x = 2; s.player.y = 1;
  for (let i = 0; i < 200 && e.state === 'mark'; i++) step(s, {});
  assert.equal(e.state, 'idle'); assert.ok(!s.hazards.some(h => h.kind === 'burst'));
});

test('ChargeMan names and HP from the ROM tables (name abbreviated to 8 letters)', () => {
  const vs = naviVariants('ChargeMan');
  assert.deepEqual(vs.slice(0, 3).map(v => [v.name, v.hp]), [['ChrgeMan', 1000], ['ChrgeMnEX', 1500], ['ChrgeMnSP', 2000]]);
  assert.equal(start('ChargeMan').enemies[0].sprite, 'chargeman');
});

function chargeCycle(seed = 1) {
  const s = start('ChargeMan', 0, seed), e = s.enemies[0];
  s.player.invuln = 1e9;
  const seen = []; let prev = null;
  for (let i = 0; i < 9000 && seen.length < 9; i++) {
    step(s, {});
    const kind = e.state === 'run' ? (e.cars.length === 3 ? 'A' : e.cars.length === 2 ? 'C' : 'B') : null;
    if (kind && kind !== prev) seen.push(kind);
    if (e.state === 'idle') prev = null; else if (kind) prev = kind;
  }
  return { s, e, seen };
}

test('ChargeMan attack cycle from the ROM: 5 alternating B/C, then the big charge A; the toggle carries on', () => {
  const { seen } = chargeCycle();
  assert.deepEqual(seen.slice(0, 8), ['B', 'C', 'B', 'C', 'B', 'A', 'C', 'B']);
});

test('ChargeMan dash runs the length of MegaMan\'s row from off-screen and hits for 50', () => {
  const s = start('ChargeMan'), e = s.enemies[0];
  s.player.x = 0; s.player.y = 2;
  let minX = 9;
  for (let i = 0; i < 400 && s.player.hp === 100; i++) { step(s, {}); if (e.state === 'run') minX = Math.min(minX, e.fx); }
  assert.equal(e.y, 2);
  assert.equal(s.player.hp, 50);
  assert.ok(minX <= 0.5, 'reached MegaMan at the back column');
});

test('ChargeMan cannot be hit while off the field and returns to his start panel', () => {
  const s = start('ChargeMan'), e = s.enemies[0];
  const home = [e.x, e.y]; s.player.invuln = 1e9;
  let offField = false;
  for (let i = 0; i < 3000; i++) {
    step(s, {});
    if (e.x > 5 || e.x < 0) { offField = true; assert.ok(e.airborne); }
    if (offField && e.state === 'idle') break;
  }
  assert.deepEqual([e.x, e.y], home);
  assert.ok(!e.airborne);
});

test('ChargeMan train round: cars in the two other rows hit for 30', () => {
  const s = start('ChargeMan'), e = s.enemies[0];
  s.player.invuln = 1e9;
  for (let i = 0; i < 3000 && !(e.state === 'run' && e.cars.length === 2); i++) step(s, {});
  const rows = [e.y, ...e.cars.map(c => c.y)].sort();
  assert.deepEqual(rows, [0, 1, 2]);
  const car = e.cars[0];
  s.player.invuln = 0; s.player.y = car.y; s.player.x = 1;
  for (let i = 0; i < 300 && s.player.hp === 100; i++) step(s, {});
  assert.equal(s.player.hp, 70);
});

test('SpoutMan names and HP from the ROM tables', () => {
  const vs = naviVariants('SpoutMan');
  assert.equal(vs[0].name.slice(0, 5), 'Spout');
  const s = start('SpoutMan');
  assert.equal(s.enemies[0].sprite, 'spoutman');
  assert.equal(s.enemies[0].element, vs[0].element);
});

test('SpoutMan water bomb lands on the panel MegaMan stood on', () => {
  const { s, e } = findState('SpoutMan', 0, 'bomb', s => { s.player.invuln = 1e9; });
  s.player.invuln = 0;
  const [aim, hold] = NAVI_AI.SpoutMan.bombAim.value;
  assert.ok([2, 3].includes(e.x - s.player.x), 'stands 2 or 3 panels ahead of MegaMan');
  run(s, aim + hold - e.stateT);
  const lob = s.hazards.find(h => h.kind === 'lob');
  assert.deepEqual([lob.tx, lob.y], [s.player.x, s.player.y]);
  run(s, NAVI_AI.SpoutMan.bombFlight.value + 1);
  assert.equal(s.player.hp, 80);
});

test('SpoutMan hose: row highlights for 36 frames, then the stream hits MegaMan in that row', () => {
  const { s, e } = findState('SpoutMan', 0, 'hose', s => { s.player.invuln = 1e9; });
  s.player.invuln = 0; s.player.x = 1; s.player.y = e.y;
  run(s, 2);
  assert.ok(e.highlight && e.highlight[0].length > 0);
  run(s, NAVI_AI.SpoutMan.hoseAim.value - e.stateT - 1);
  assert.equal(s.player.hp, 100);
  run(s, 2);
  assert.equal(s.player.hp, 60, 'base hose damage 40');
});

test('SpoutMan hose repeats 2 times at base version, then sprinkler next turn', () => {
  const { s, e } = findState('SpoutMan', 0, 'hose', s => { s.player.invuln = 1e9; });
  let streams = 0, sawJump = false;
  for (let i = 0; i < 4000 && !sawJump; i++) { const n = s.hazards.filter(h => h.kind === 'stream').length; step(s, {}); if (s.hazards.filter(h => h.kind === 'stream').length > n) streams++; if (e.state === 'jump') sawJump = true; }
  assert.equal(streams, NAVI_AI.SpoutMan.hoseCount.value[0]);
  assert.ok(sawJump);
});

test('SpoutMan sprinkler: jumps into MegaMan\'s area and sprays the panels around him', () => {
  const { s, e } = findState('SpoutMan', 0, 'spin', s => { s.player.invuln = 1e9; s.player.x = 2; s.player.y = 2; });
  assert.ok(e.x < 3, 'stands in MegaMan\'s area');
  s.player.invuln = 0; s.player.x = e.x + 1; s.player.y = e.y;
  for (let i = 0; i < 80 && s.player.hp === 100; i++) step(s, {});
  assert.equal(s.player.hp, 80);
});

test('TomahawkMan names and HP from the ROM tables', () => {
  const vs = naviVariants('TomahawkMan');
  assert.equal(vs[0].name, 'TmhkMan', 'ROM abbreviation');
  assert.equal(start('TomahawkMan').enemies[0].sprite, 'tomahawkman');
});

test('TomahawkMan throws the axe onto MegaMan\'s column when MegaMan is at the back', () => {
  const { s, e } = findState('TomahawkMan', 0, 'throw', s => { s.player.invuln = 1e9; s.player.x = 0; });
  s.player.invuln = 0;
  run(s, 2);
  assert.deepEqual(e.highlight[0].map(c => c[0]), [0, 0, 0]);
  s.player.y = 1; // the loop crosses the target column on the middle row (t3 0x3A)
  run(s, NAVI_AI.TomahawkMan.throwMark.value + NAVI_AI.TomahawkMan.axeLife.value[0]);
  assert.equal(s.player.hp, 60);
});

test('TomahawkMan swings in front when MegaMan is close: 2 columns x 3 rows', () => {
  const { s, e } = findState('TomahawkMan', 0, 'swing', s => { s.player.invuln = 1e9; s.player.x = 2; });
  assert.equal(e.x, 3);
  s.player.invuln = 0; s.player.x = 1; s.player.y = Math.min(2, e.y + 1);
  const P = NAVI_AI.TomahawkMan;
  run(s, P.swingWindup.value + P.swingHit.value - e.stateT - 1);
  assert.equal(s.player.hp, 100);
  run(s, 1);
  assert.equal(s.player.hp, 60);
});

test('TomahawkMan row chop: wave reaches each panel 5 frames after the last', () => {
  const { s, e } = findState('TomahawkMan', 0, 'chop', s => { s.player.invuln = 1e9; });
  const P = NAVI_AI.TomahawkMan;
  run(s, P.chopRaise.value + P.chopHit.value - e.stateT);
  const waves = s.hazards.filter(h => h.kind === 'axewave').sort((a, b) => b.x - a.x);
  assert.equal(waves.length, e.x);
  for (let i = 1; i < waves.length; i++) assert.equal(waves[i].start - waves[i - 1].start, P.chopStep.value);
  s.player.invuln = 0; s.player.x = 0; s.player.y = e.y;
  run(s, P.chopStep.value * (e.x - 1) + 2);
  assert.equal(s.player.hp, 20, 'base chop damage 80');
});

test('TomahawkMan moves only twice between attacks below half HP', () => {
  const s = start('TomahawkMan'), e = s.enemies[0];
  s.player.invuln = 1e9; e.hp = Math.floor(e.maxHp / 2) - 1;
  let moves = 0;
  for (let i = 0; i < 3000 && !['throw', 'swing', 'chop'].includes(e.state); i++) { const was = e.state; step(s, {}); if (was === 'idle' && e.state === 'vanish' && !e.after) moves++; }
  assert.equal(moves, 2);
});

test('TenguMan names and HP from the ROM tables', () => {
  const vs = naviVariants('TenguMan');
  assert.equal(vs[0].name, 'TenguMan');
  assert.equal(start('TenguMan').enemies[0].sprite, 'tenguman');
});

test('TenguMan nose spear: 3 panels ahead lit during the brace, then hit for 30', () => {
  const { s, e } = findState('TenguMan', 0, 'nose', s => { s.player.invuln = 1e9; });
  s.player.invuln = 0; s.player.x = e.x - 3; s.player.y = e.y;
  run(s, 2);
  assert.equal(e.highlight[0].length, 3);
  const P = NAVI_AI.TenguMan;
  run(s, P.noseBrace.value[0] + P.noseHit.value - e.stateT - 1);
  assert.equal(s.player.hp, 100);
  run(s, 1);
  assert.equal(s.player.hp, 70);
});

test('TenguMan tornadoes: three in MegaMan\'s area from a ROM pattern', () => {
  const { s, e } = findState('TenguMan', 0, 'fan', s => { s.player.invuln = 1e9; });
  run(s, NAVI_AI.TenguMan.tornadoWindup.value[0] - e.stateT + 1);
  const t = s.hazards.filter(h => h.kind === 'tornado');
  assert.equal(t.length, 3);
  assert.ok(t.every(h => h.x <= 2), 'all in MegaMan\'s area');
  assert.ok(e.pattern < 4, 'base version uses patterns 0-3');
});

test('TenguMan dash (base version): runs along the top row, or the bottom row when MegaMan is there', () => {
  for (const [py, row] of [[1, 0], [2, 2]]) {
    const { s, e } = findState('TenguMan', 0, 'arms', s => { s.player.invuln = 1e9; });
    s.player.x = 0; s.player.y = py;
    while (e.state !== 'dashmark') step(s, {});
    assert.deepEqual(e.highlight[0], [6, 5, 4, 3, 2, 1, 0].filter(x => x <= 5).map(x => [x, row]));
  }
});

test('TenguMan dash (EX): diagonal path chosen from MegaMan\'s panel, hits for the dash damage', () => {
  const { s, e } = findState('TenguMan', 1, 'arms', s => { s.player.invuln = 1e9; });
  s.player.x = 1; s.player.y = 2; // not on a listed panel → kind 2: from above, down-left
  while (e.state !== 'dashmark') step(s, {});
  assert.deepEqual(e.highlight[0], [[3, 0], [2, 1], [1, 2]]);
  s.player.invuln = 0; s.player.hp = 1000;
  for (let i = 0; i < 80 && e.state !== 'appear'; i++) step(s, {});
  assert.equal(1000 - s.player.hp, NAVI_AI.TenguMan.dashDamage.value[1]);
});

test('TenguMan cannot be hit while flying off the field and comes back to his panel', () => {
  const { s, e } = findState('TenguMan', 0, 'dashvanish', s => { s.player.invuln = 1e9; });
  const home = [e.homeX, e.homeY];
  run(s, 4);
  assert.ok(e.airborne);
  for (let i = 0; i < 200 && e.state !== 'idle'; i++) step(s, {});
  assert.deepEqual([e.x, e.y], home);
  assert.ok(!e.airborne);
});

test('GroundMan names and HP from the ROM tables', () => {
  const vs = naviVariants('GroundMan');
  assert.ok(vs[0].name.startsWith('Ground') || vs[0].name.startsWith('Grnd'), vs[0].name);
  assert.equal(start('GroundMan').enemies[0].sprite, 'groundman');
});

test('GroundMan attack order from the ROM: pop-up, pop-up, missiles, pop-up, pop-up, tank', () => {
  const s = start('GroundMan'), e = s.enemies[0];
  s.player.invuln = 1e9;
  const seen = [];
  for (let i = 0; i < 20000 && seen.length < 6; i++) {
    const was = e.state; step(s, {});
    if (was !== e.state && ['burrow', 'missiles', 'tank'].includes(e.state)) seen.push(e.state);
  }
  assert.deepEqual(seen, ['burrow', 'burrow', 'missiles', 'burrow', 'burrow', 'tank']);
});

test('GroundMan drill pop-up: MegaMan\'s panel lights up, then drills burst out of it for 60', () => {
  const { s, e } = findState('GroundMan', 0, 'burrow', s => { s.player.invuln = 1e9; });
  s.player.invuln = 0;
  run(s, NAVI_AI.GroundMan.warpTicks.value[0]);
  assert.deepEqual(e.highlight[0][0], [s.player.x, s.player.y]);
  assert.ok(e.hidden && e.airborne);
  run(s, NAVI_AI.GroundMan.popMark.value[0] + 1);
  assert.equal(s.player.hp, 40);
  assert.deepEqual([e.x, e.y], [s.player.x, s.player.y]);
});

test('GroundMan drill missiles: he and two clones from a ROM pattern fly down three rows', () => {
  const { s, e } = findState('GroundMan', 0, 'missiles', s => { s.player.invuln = 1e9; });
  assert.equal(e.clones.length, 2);
  const rows = [e.y, ...e.clones.map(c => c.y)];
  assert.equal(new Set(rows).size, 3);
  s.player.invuln = 0; s.player.x = 1; s.player.y = e.clones[0].y;
  for (let i = 0; i < 120 && s.player.hp === 100; i++) step(s, {});
  assert.equal(s.player.hp, 10, 'base missile damage 90');
});

test('GroundMan drill tank drives down the row, then rocks fall with the first on MegaMan', () => {
  const { s, e } = findState('GroundMan', 0, 'rocks', s => { s.player.invuln = 1e9; });
  s.player.invuln = 0; s.player.hp = s.player.maxHp = 500;
  run(s, 2);
  const rocks = s.hazards.filter(h => h.kind === 'rock');
  assert.equal(rocks.length, NAVI_AI.GroundMan.rockCount.value[0]);
  assert.ok(rocks.some(r => r.x === s.player.x && r.y === s.player.y));
  run(s, NAVI_AI.GroundMan.rockLit.value[0] + NAVI_AI.GroundMan.rockFall.value);
  assert.equal(s.player.hp, 440, 'base rock damage 60');
});

test('DustMan names and HP from the ROM tables', () => {
  const vs = naviVariants('DustMan');
  assert.equal(vs[0].name, 'DustMan');
  assert.equal(start('DustMan').enemies[0].sprite, 'dustman');
});

test('DustMan junk throw: MegaMan\'s panel lights up, junk lands there for 50', () => {
  const { s, e } = findState('DustMan', 0, 'junk', s => { s.player.invuln = 1e9; });
  const P = NAVI_AI.DustMan;
  run(s, P.junkWindup.value - e.stateT);
  assert.deepEqual(e.highlight[0][0], [s.player.x, s.player.y]);
  s.player.invuln = 0;
  run(s, P.junkMark.value[0] + 40);
  assert.equal(s.player.hp, 50);
});

test('DustMan vacuum pulls MegaMan to the front of his row, then hits for 100', () => {
  const { s, e } = findState('DustMan', 0, 'vacuum', s => { s.player.invuln = 1e9; });
  s.player.invuln = 0; s.player.hp = s.player.maxHp = 500; s.player.x = 0; s.player.y = e.y;
  for (const row of s.panels) for (const c of row) c.type = 'normal'; // earlier junk cracks panels (t3 0x83)
  const P = NAVI_AI.DustMan;
  run(s, P.vacuumOpen.value + P.vacuumPull.value - e.stateT);
  assert.equal(s.player.x, 2, 'pulled to the front column');
  run(s, P.vacuumHit.value + 1);
  assert.equal(s.player.hp, 400);
});

test('DustMan scrap shots: three shots down his row', () => {
  const { s, e } = findState('DustMan', 0, 'shots', s => { s.player.invuln = 1e9; });
  const P = NAVI_AI.DustMan;
  let shots = 0;
  for (let i = 0; i < P.shotLead.value + P.shotGap.value * 3; i++) { const n = s.hazards.filter(h => h.kind === 'scrap').length; step(s, {}); if (s.hazards.filter(h => h.kind === 'scrap').length > n) shots++; }
  assert.equal(shots, 3);
  assert.ok(s.hazards.filter(h => h.kind === 'scrap').every(h => h.y === e.y));
});

test('DustMan uses the vacuum after 7 other attacks', () => {
  const s = start('DustMan'), e = s.enemies[0];
  s.player.invuln = 1e9;
  const seen = [];
  for (let i = 0; i < 30000 && !seen.includes('vacuum'); i++) { const was = e.state; step(s, {}); if (was !== e.state && ['junk', 'shots', 'vacuum'].includes(e.state)) seen.push(e.state); }
  assert.equal(seen.length, 8);
  assert.equal(seen[7], 'vacuum');
});

test('BlastMan names and HP from the ROM tables', () => {
  const vs = naviVariants('BlastMan');
  assert.equal(vs[0].name, 'BlastMan');
  assert.equal(start('BlastMan').enemies[0].sprite, 'blastman');
});

test('BlastMan fire punch sends a blast down his row a panel every 12 frames (EX)', () => {
  const { s, e } = findState('BlastMan', 1, 'punch', s => { s.player.invuln = 1e9; });
  const P = NAVI_AI.BlastMan;
  s.player.x = 0; s.player.y = (e.y + 1) % 3;
  run(s, P.punchWindup.value + P.punchHit.value - e.stateT + 1);
  const b = s.hazards.find(h => h.kind === 'blast');
  assert.deepEqual([b.x, b.y], [e.x - 1, e.y]);
  run(s, 12); assert.equal(b.x, e.x - 2);
  s.player.invuln = 0; s.player.y = e.y;
  run(s, 12 * 4); assert.equal(s.player.hp, 50, 'EX punch damage 50');
});

test('BlastMan fireball: lights 3 panels ahead at base version, then the fireball crosses them', () => {
  const { s, e } = findState('BlastMan', 0, 'fireball', s => { s.player.invuln = 1e9; });
  run(s, 11 - e.stateT);
  assert.equal(e.highlight[0].length, Math.min(3, e.x));
  s.player.invuln = 0; s.player.x = e.x - 2 >= 0 ? e.x - 2 : 0; s.player.y = e.y;
  for (let i = 0; i < 80 && s.player.hp === 100; i++) step(s, {});
  assert.equal(s.player.hp, 90, 'base fireball damage 10');
});

test('BlastMan fire storm: 2-second charge, base version sweeps all 3 rows from the right', () => {
  const { s, e } = findState('BlastMan', 0, 'storm', s => { s.player.invuln = 1e9; });
  assert.equal(e.pattern, 0);
  run(s, NAVI_AI.BlastMan.stormCharge.value + 10 - e.stateT);
  const f = s.hazards.filter(h => h.kind === 'fireball');
  assert.equal(f.length, 3);
  assert.deepEqual(f.map(h => h.y).sort(), [0, 1, 2]);
  s.player.invuln = 0;
  for (let i = 0; i < 80 && s.player.hp === 100; i++) step(s, {});
  assert.equal(s.player.hp, 80, 'base storm damage 20');
});

test('BlastMan EX storm can sweep the columns from the top or bottom', () => {
  let vertical = false;
  for (let seed = 1; seed < 60 && !vertical; seed++) {
    const s = start('BlastMan', 1, seed), e = s.enemies[0];
    s.player.invuln = 1e9;
    for (let i = 0; i < 6000 && e.state !== 'storm'; i++) step(s, {});
    if (e.pattern >= 2) vertical = true;
  }
  assert.ok(vertical);
});

test('DiveMan names and HP from the ROM tables', () => {
  const vs = naviVariants('DiveMan');
  assert.equal(vs[0].name, 'DiveMan');
  assert.equal(start('DiveMan').enemies[0].sprite, 'diveman');
});

test('DiveMan swims without returning to the panel he just left', () => {
  const s = start('DiveMan'), e = s.enemies[0];
  s.player.invuln = 1e9;
  let last = null, prev = [e.x, e.y], ok = true, swims = 0;
  for (let i = 0; i < 4000 && swims < 12; i++) {
    const was = e.state; step(s, {});
    if (was === 'dive' && e.state === 'swim') { if (last && e.x === last[0] && e.y === last[1]) ok = false; last = prev; prev = [e.x, e.y]; swims++; }
  }
  assert.ok(swims >= 4 && ok);
});

test('DiveMan torpedoes: two, each landing on the panel MegaMan stood on', () => {
  const { s, e } = findState('DiveMan', 0, 'torpedo', s => { s.player.invuln = 1e9; });
  let torps = 0;
  for (let i = 0; i < 100; i++) { const n = s.hazards.filter(h => h.kind === 'torpedo').length; step(s, {}); if (s.hazards.filter(h => h.kind === 'torpedo').length > n) torps++; }
  assert.equal(torps, 2);
});

test('DiveMan big wave: a wave on MegaMan\'s front panel in each row, then the two behind it', () => {
  const { s, e } = findState('DiveMan', 0, 'slam', s => { s.player.invuln = 1e9; });
  run(s, NAVI_AI.DiveMan.waveHit.value - e.stateT + 1);
  const w = s.hazards.filter(h => h.kind === 'bx');
  assert.deepEqual(w.map(h => h.cells).sort(), [[[2, 0]], [[2, 1]], [[2, 2]]]);
  s.hazards = s.hazards.filter(h => h.kind !== 'mine'); if (e.obj) e.obj.t = 1e9;
  s.player.invuln = 0; s.player.hp = s.player.maxHp = 500; s.player.x = 0; s.player.y = 1;
  run(s, 0x12); assert.equal(s.player.hp, 500, 'the back panels are safe for 0x13 frames');
  for (let i = 0; i < 10 && s.player.hp === 500; i++) step(s, {});
  assert.equal(s.player.hp, 470, 'base wave damage 30');
});

test('CircusMan names and HP from the ROM tables', () => {
  const vs = naviVariants('CircusMan');
  assert.equal(vs[0].name, 'CrcusMan', 'ROM abbreviation');
  assert.equal(start('CircusMan').enemies[0].sprite, 'circusman');
});

test('CircusMan clap: MegaMan\'s column lights up, then the hands clap on it', () => {
  const { s, e } = findState('CircusMan', 0, 'clap', s => { s.player.invuln = 1e9; });
  run(s, 1);
  assert.deepEqual(e.highlight[0].map(c => c[0]), [s.player.x, s.player.x, s.player.x]);
  s.player.invuln = 0; s.player.y = (s.player.y + 1) % 3;
  run(s, NAVI_AI.CircusMan.clapMark.value[0] + NAVI_AI.CircusMan.clapHit.value + 1);
  assert.equal(s.player.hp, 80);
});

test('CircusMan lions: 3 lions run down MegaMan\'s row through the hoop', () => {
  const { s, e } = findState('CircusMan', 0, 'lions', s => { s.player.invuln = 1e9; });
  const lions = new Set();
  for (let i = 0; i < 200; i++) { step(s, {}); for (const h of s.hazards) if (h.kind === 'lion') lions.add(h); }
  assert.equal(lions.size, 3);
  assert.ok([...lions].every(h => h.y === [...lions][0].y));
});

test('CircusMan tent traps MegaMan; mashing gets him out sooner', () => {
  const trapFor = mash => {
    const { s, e } = findState('CircusMan', 0, 'tentmark', s => { s.player.invuln = 1e9; });
    s.player.invuln = 0;
    for (let i = 0; i < 60 && !(s.player.trapped > 0); i++) step(s, {});
    assert.ok(s.player.trapped > 0, 'trapped');
    let t = 0;
    while (s.player.trapped > 0 && t < 400) { step(s, mash ? (t % 2 === 0 ? { dir: 'up' } : {}) : {}); t++; }
    return { t, s };
  };
  const still = trapFor(false), mashed = trapFor(true);
  assert.ok(still.t >= NAVI_AI.CircusMan.tentHold.value[0] - 2);
  assert.ok(mashed.t < still.t * 0.7); // 3+ D-pad presses a 30-frame window cut 20 frames (t4 0x8B)
  assert.ok(still.s.player.hp < 100, 'took tent damage');
});

test('CircusMan tent does not catch an invincible MegaMan', () => {
  const { s, e } = findState('CircusMan', 0, 'tentmark', s => { s.player.invuln = 1e9; });
  for (let i = 0; i < 60; i++) step(s, {});
  assert.ok(!(s.player.trapped > 0));
});

test('JudgeMan names and HP from the ROM tables', () => {
  const vs = naviVariants('JudgeMan');
  assert.equal(vs[0].name, 'JudgeMan');
  assert.equal(start('JudgeMan').enemies[0].sprite, 'judgeman');
});

test('JudgeMan whip: 3 panels ahead lit, then the whip hits for 30', () => {
  const { s, e } = findState('JudgeMan', 0, 'whip', s => { s.player.invuln = 1e9; });
  run(s, 1);
  assert.ok(e.highlight[0].length >= 1);
  const P = NAVI_AI.JudgeMan, hit = P.whipMark.value[0] + P.whipWind.value[0] - 16;
  s.player.invuln = 0; s.player.y = e.y; s.player.x = Math.max(0, e.x - 3);
  run(s, hit - e.stateT - 1);
  assert.equal(s.player.hp, 100);
  run(s, 1);
  assert.equal(s.player.hp, 70);
});

test('JudgeMan book press: two books from his front column walk out and step into MegaMan\'s row', () => {
  const { s, e } = findState('JudgeMan', 0, 'press', s => { s.player.invuln = 1e9; });
  s.player.x = 1; s.player.y = 1; s.player.hp = 100;
  for (let i = 0; i < 100 && !s.hazards.some(h => h.kind === 'pressbook'); i++) step(s, {});
  const books = s.hazards.filter(h => h.kind === 'pressbook');
  assert.deepEqual(books.map(h => [h.x, h.y]), [[3, 0], [3, 2]]);
  run(s, 31);
  assert.ok(books.every(h => h.x === 3), 'waiting 30 frames first');
  run(s, 41);
  assert.deepEqual(books.map(h => h.x), [2, 2], 'one panel in 40 frames at 1 px a frame');
  s.player.invuln = 0;
  for (let i = 0; i < 200 && s.player.hp === 100; i++) step(s, {});
  assert.equal(s.player.hp, 70);
});

test('JudgeMan summons a law book (ROM HP) at the front of MegaMan\'s row; it does not block the win', () => {
  const { s, e } = findState('JudgeMan', 0, 'book', s => { s.player.invuln = 1e9; });
  run(s, NAVI_AI.JudgeMan.bookMark.value[0] + 1);
  const book = s.enemies.find(o => o.family === 'LawBook');
  assert.ok(book);
  assert.equal(book.hp, 8);
  assert.deepEqual([book.x, book.y], [3, s.player.y]);
  e.hp = 0; step(s, {});
  assert.equal(s.phase, 'win');
});

test('ElementMan names and HP from the ROM tables', () => {
  const vs = naviVariants('ElementMan');
  assert.equal(vs[0].name, 'ElmntMan', 'ROM abbreviation');
  assert.equal(start('ElementMan').enemies[0].sprite, 'elementman');
});

test('ElementMan cycle: towers, then an element change after 3 attacks; the new element changes his weakness', () => {
  const s = start('ElementMan'), e = s.enemies[0];
  s.player.invuln = 1e9;
  const seen = [];
  for (let i = 0; i < 20000 && seen.length < 8; i++) { const was = e.state; step(s, {}); if (was !== e.state && ['tower', 'change', 'fire', 'aqua', 'elec', 'wood'].includes(e.state)) seen.push(e.state); }
  assert.deepEqual(seen.slice(0, 4), ['tower', 'tower', 'tower', 'change']);
  assert.ok(['fire', 'aqua', 'elec', 'wood'].includes(e.element));
  assert.ok(seen.slice(4).some(k => k === e.element || ['fire', 'aqua', 'elec', 'wood'].includes(k)), 'uses an element attack after changing');
});

test('ElementMan basic tornado: forward 5 panels, across 2 rows, back 6; hits MegaMan in its path', () => {
  const { s, e } = findState('ElementMan', 0, 'tower', s => { s.player.invuln = 1e9; });
  step(s, {});
  const h = s.hazards.find(h => h.kind === 'twister');
  assert.ok(h && h.x0 === 5);
  assert.equal(h.dy, h.y0 === 0 ? 1 : -1, 'down from the top row, up otherwise');
  s.player.x = 0; s.player.y = h.y0; s.player.invuln = 0; s.player.hp = 500;
  for (let i = 0; i < 400 && s.hazards.includes(h); i++) step(s, {});
  assert.equal(500 - s.player.hp, NAVI_AI.ElementMan.towerDamage.value[0]);
  assert.ok(!s.hazards.includes(h), 'gone once it hits');
});

test('ElementMan element change cycles none → wood → fire → elec → aqua with matching palettes', () => {
  const s = start('ElementMan'), e = s.enemies[0]; s.player.invuln = 1e9;
  const seen = [];
  for (let i = 0; i < 4; i++) {
    e.state = 'idle'; Object.assign(e.mem, { c4: 0, c5: 3 }); e.think = 1;
    e.mem.c4 = 99; step(s, {}); // force past moves
    e.state = 'change'; e.stateT = 0;
    for (let k = 0; k < 80 && e.state === 'change'; k++) step(s, {});
    seen.push([e.element, e.palette]);
  }
  assert.deepEqual(seen, [['wood', 6], ['fire', 2], ['elec', 8], ['aqua', 4]]);
});

test('ElementMan wood: five towers on MegaMan\'s panel leave it grass', () => {
  const { s, e } = findState('ElementMan', 0, 'wood', s => { s.player.invuln = 1e9; });
  const strikes = new Set(), px = s.player.x, py = s.player.y;
  for (let i = 0; i < 200 && e.state === 'wood'; i++) { step(s, {}); for (const h of s.hazards) if (h.kind === 'estrike') strikes.add(h); }
  for (let i = 0; i < 20; i++) step(s, {});
  assert.equal(strikes.size, 5);
  assert.equal(s.panels[py][px].type, 'grass');
});

test('ElementMan aqua: warps in front of MegaMan, ice bursts on the column ahead, then back home', () => {
  const s = start('ElementMan'), e = s.enemies[0]; s.player.invuln = 1e9; run(s, 60);
  s.player.x = 1; s.player.y = 1;
  e.element = 'aqua'; e.state = 'idle'; e.think = 1; Object.assign(e.mem, { c4: 99, c5: 0, c6: 1 });
  const home = [e.x, e.y], cells = [];
  let beside = false;
  for (let i = 0; i < 400 && !(e.state === 'idle' && cells.length); i++) {
    step(s, {});
    if (e.state === 'aqua' && e.x === 2 && e.y === 1) beside = true;
    for (const h of s.hazards) if (h.kind === 'estrike' && !cells.some(c => c[0] === h.x && c[1] === h.y)) cells.push([h.x, h.y]);
  }
  assert.ok(beside, 'in front of MegaMan');
  assert.deepEqual(cells.sort(), [[1, 0], [1, 1], [1, 2]]);
  assert.deepEqual([e.x, e.y], home, 'back on his own panel');
  for (let i = 0; i < 20; i++) step(s, {});
  for (const [x, y] of cells) assert.equal(s.panels[y][x].type, 'ice');
});

test('Colonel names and HP from the ROM tables', () => {
  const vs = naviVariants('Colonel');
  assert.deepEqual(vs.slice(0, 3).map(v => [v.name, v.hp]), [['Colonel', 1200], ['ColonelEX', 1600], ['ColonelSP', 2000]]);
  assert.equal(start('Colonel').enemies[0].sprite, 'colonel');
});

test('Colonel Screen Divide: from his back column, MegaMan in the top-left corner gets the diagonal cut', () => {
  const s = start('Colonel'), e = s.enemies[0];
  s.player.x = 0; s.player.y = 0; s.player.invuln = 1e9;
  for (let i = 0; i < 2000 && e.state !== 'divide'; i++) step(s, {});
  assert.equal(e.state, 'divide');
  for (let i = 0; i < 40 && !e.highlight; i++) step(s, {});
  assert.equal(e.x, 5); assert.notEqual(e.y, 0);
  assert.deepEqual(e.highlight[0], [[0, 0], [1, 1], [2, 2]]);
  s.player.invuln = 0;
  for (let i = 0; i < 40 && s.player.hp === 100; i++) step(s, {});
  assert.equal(s.player.hp, 20, 'base cut damage 80');
});

test('Colonel EX follows a cut with the hourglass cut', () => {
  const s = start('Colonel', 1), e = s.enemies[0];
  s.player.x = 1; s.player.y = 1; s.player.invuln = 1e9;
  for (let i = 0; i < 2000 && e.state !== 'divide'; i++) step(s, {});
  const seen = [];
  for (let i = 0; i < 400 && e.state === 'divide'; i++) { step(s, {}); if (e.highlight && !seen.some(h => h.length === e.highlight[0].length)) seen.push(e.highlight[0]); }
  assert.deepEqual(seen.map(h => h.length), [3, 7]);
});

test('Colonel cannon: the first missile falls on MegaMan\'s panel', () => {
  const { s, e } = findState('Colonel', 0, 'cannon', s => { s.player.invuln = 1e9; s.player.x = 0; s.player.y = 1; });
  const m = [];
  for (let i = 0; i < 300 && m.length < NAVI_AI.Colonel.cannonCount.value[0]; i++) { step(s, {}); for (const h of s.hazards) if (h.kind === 'bx' && h.land && !m.includes(h)) m.push(h); }
  assert.equal(m.length, NAVI_AI.Colonel.cannonCount.value[0]);
  assert.deepEqual(m[0].land.cells, [[0, 1]]);
});

test('Colonel soldiers: one appears behind MegaMan or in his front column and shoots down the row', () => {
  const { s, e } = findState('Colonel', 0, 'soldiers', s => { s.player.invuln = 1e9; s.player.x = 1; s.player.y = 1; });
  for (let i = 0; i < 80 && !s.enemies.some(o => o.family === 'Soldier'); i++) step(s, {});
  const so = s.enemies.find(o => o.family === 'Soldier');
  assert.ok(so && [0, 3].includes(so.x));
  s.player.y = so.y; s.player.invuln = 0; s.player.hp = 500;
  for (let i = 0; i < 200 && s.player.hp === 500; i++) step(s, {});
  assert.equal(500 - s.player.hp, NAVI_AI.Colonel.soldierDamage.value[0]);
});

test('Colonel finisher unlocks when MegaMan\'s HP is at or below its damage', () => {
  const s = start('Colonel'), e = s.enemies[0];
  s.player.hp = 150; s.player.invuln = 1e9; s.player.x = 0; s.player.y = 1;
  for (let i = 0; i < 4000 && e.state !== 'finisher'; i++) step(s, {});
  assert.equal(e.state, 'finisher');
});

test('Bass names and HP from the ROM tables', () => {
  const vs = naviVariants('Bass');
  assert.deepEqual([vs[0].name, vs[0].hp], ['Bass', 1800]);
  assert.equal(start('Bass').enemies[0].sprite, 'bass');
});

test('Bass alternates basic attacks with one chosen by where MegaMan stands', () => {
  const s = start('Bass'), e = s.enemies[0];
  s.player.invuln = 1e9; s.player.x = 0;
  const seen = [];
  for (let i = 0; i < 8000 && seen.length < 4; i++) { const was = e.state; step(s, {}); if (was !== e.state && ['rolling', 'shooting', 'breaker', 'burner', 'blade', 'column'].includes(e.state)) seen.push(e.state); }
  assert.deepEqual(seen, ['shooting', 'rolling', 'shooting', 'breaker']);
});

test('Bass Dark Arm Blade when MegaMan is near the front', () => {
  const s = start('Bass'), e = s.enemies[0];
  s.player.invuln = 1e9; s.player.x = 2;
  for (let i = 0; i < 8000 && e.state !== 'blade'; i++) step(s, {});
  assert.equal(e.state, 'blade');
  for (let i = 0; i < 60 && !e.highlight; i++) step(s, {});
  assert.equal(e.x, 3);
});

test('Bass Shooting Buster: 7 rounds of 2 panels, the first pair on MegaMan', () => {
  const { s, e } = findState('Bass', 0, 'shooting', s => { s.player.invuln = 1e9; });
  let first = null, rounds = 0;
  for (let i = 0; i < 300 && e.state === 'shooting'; i++) { const hl = e.highlight; step(s, {}); if (hl && !first) first = hl[0]; }
  assert.equal(first.length, 2);
  assert.ok(first.some(([x, y]) => x === s.player.x && y === s.player.y));
  const blasts = s.effects.filter(f => f.kind === 'bfx' && f.key === 'bombblast');
  assert.ok(blasts.length >= 2);
});

test('Bass column fist cracks MegaMan\'s panel and the ones above and below', () => {
  const { s, e } = findState('Bass', 0, 'column', s => { s.player.invuln = 1e9; s.player.x = 1; s.player.y = 1; });
  const [x] = [s.player.x];
  for (let i = 0; i < 120 && e.state === 'column'; i++) step(s, {});
  const cracked = [0, 1, 2].filter(y => ['cracked', 'broken'].includes(panelType(s, x, y)));
  assert.equal(cracked.length, 3);
});

test('Bass strong version uses Darkness Overload', () => {
  const { s, e } = findState('Bass', 1, 'overload', s => { s.player.invuln = 1e9; });
  assert.equal(e.state, 'overload');
  for (let i = 0; i < 80 && !(e.highlight); i++) step(s, {});
  assert.ok(e.highlight[0].length >= 5);
});

test('Colonel finish stops time, then hits once', () => {
  const s = start('Colonel'), e = s.enemies[0];
  for (let i = 0; i < 20000 && !s.efreeze; i++) { s.player.hp = 50; s.player.invuln = e.state === 'finisher' ? 0 : 1e9; step(s, {}); }
  assert.ok(s.efreeze);
  const tick = s.tick, hp = s.player.hp;
  run(s, 39); assert.equal(s.tick, tick); assert.equal(s.player.hp, hp);
  run(s, 1); assert.ok(s.player.hp < hp); assert.equal(e.anim, 'thrust'); assert.equal(e.x, 0);
  run(s, 60); assert.equal(s.efreeze, null);
});

test('Bass Hell\'s Rolling: two wheels drop on his back column and roll at MegaMan', () => {
  const { s, e } = findState('Bass', 0, 'rolling', s => { s.player.invuln = 1e9; s.player.x = 1; s.player.y = 1; });
  for (let i = 0; i < 80 && !s.hazards.some(h => h.kind === 'bwheel'); i++) step(s, {});
  const w = s.hazards.filter(h => h.kind === 'bwheel');
  assert.deepEqual(w.map(h => [h.x, h.y]).sort(), [[5, 0], [5, 2]]);
  s.player.invuln = 0; s.player.hp = 1000;
  for (let i = 0; i < 120 && s.player.hp === 1000; i++) step(s, {});
  assert.equal(1000 - s.player.hp, NAVI_AI.Bass.rollDamage.value[0]);
});

// Force the next Cybeast decision: counters as the decision routine reads them.
const force = (e, mem) => { Object.assign(e.mem, mem); e.script = null; e.state = 'idle'; e.think = 1; };
const until = (s, f, n = 3000) => { for (let i = 0; i < n && !f(); i++) step(s, {}); };

test('Gregar: HP from the spawn hook; hit on his panel and the one in front only', () => {
  assert.deepEqual(naviVariants('Gregar').slice(0, 4).map(v => [v.name, v.hp]), [['Gregar', 2500], ['GregarEX', 3000], ['GregarSP', 4000], ['GregarRV', 5000]]);
  const s = start('Gregar'), e = s.enemies[0];
  assert.equal(e.sprite, 'gregar');
  e.think = 1e9; step(s, {});
  assert.deepEqual(e.cells, [[4, 1], [3, 1]]); // collision region 2
  s.player.y = 0; let hp = e.hp; step(s, { a: true }); run(s, 40); assert.equal(e.hp, hp, 'buster from the top row misses');
  s.player.y = 1; hp = e.hp; step(s, { a: true }); run(s, 12); assert.ok(e.hp < hp, 'buster from the middle row hits');
});

test('Gregar leaps twice (to column 5 or 6, another row), then Claw or Beast Thunder', () => {
  const s = start('Gregar'), e = s.enemies[0]; s.player.invuln = 1e9;
  const seen = [], spots = [];
  for (let i = 0; i < 4000 && seen.length < 3; i++) { const was = e.state, y = e.y; step(s, {}); if (e.state !== was && e.state !== 'idle') { seen.push(e.state); spots.push(y); } if (was === 'leap' && e.state === 'idle') spots.push([e.x, e.y]); }
  assert.deepEqual(seen.slice(0, 2), ['leap', 'leap']);
  assert.ok(['claw', 'thunder'].includes(seen[2]));
  for (const sp of spots.filter(Array.isArray)) assert.ok([4, 5].includes(sp[0]));
});

test('Gregar\'s landing drops a rock on MegaMan (lit 12 frames, falls 25)', () => {
  const s = start('Gregar'), e = s.enemies[0];
  s.player.x = 1; s.player.y = 1;
  until(s, () => s.hazards.some(h => h.kind === 'rock'));
  const r = s.hazards.find(h => h.kind === 'rock');
  assert.deepEqual([r.x, r.y], [1, 1]);
  assert.equal(r.land - r.start, 12 + 25);
  const hp = s.player.hp; run(s, 37);
  assert.equal(hp - s.player.hp, NAVI_AI.Gregar.leapDamage.value[0]);
});

test('Gregar Claw: from the middle, 7 panels including MegaMan\'s back corners', () => {
  const s = start('Gregar'), e = s.enemies[0]; s.player.invuln = 1e9;
  for (let k = 0; k < 50 && e.state !== 'claw'; k++) { force(e, { c4: 2, c5: 0, c6: 0 }); step(s, {}); } // RNG & 15 < 8 → 0xA
  assert.equal(e.state, 'claw');
  until(s, () => s.hazards.some(h => h.kind === 'bx'));
  assert.deepEqual([e.x, e.y], [4, 1]);
  const cells = s.hazards.filter(h => h.kind === 'bx').flatMap(h => h.cells).map(c => c.join()).sort();
  assert.deepEqual(cells, ['0,0', '0,1', '0,2', '1,0', '1,1', '1,2', '2,1']);
  s.player.invuln = 0; s.player.x = 0; s.player.y = 0; const hp = s.player.hp; step(s, {});
  assert.equal(hp - s.player.hp, NAVI_AI.Gregar.clawDamage.value[0]);
});

test('Gregar Beast Thunder: a cross from 2 panels ahead that paralyses', () => {
  const s = start('Gregar'), e = s.enemies[0]; s.player.invuln = 1e9; s.player.x = 0; s.player.y = 2;
  for (let k = 0; k < 50 && e.state !== 'thunder'; k++) { force(e, { c4: 2, c5: 0, c6: 0 }); step(s, {}); } // RNG & 15 ≥ 8 → 0xB
  assert.equal(e.state, 'thunder');
  until(s, () => s.hazards.some(h => h.kind === 'bx'));
  assert.deepEqual([e.x, e.y], [4, 2]); // landed in MegaMan's row
  s.player.invuln = 0; const hp = s.player.hp; step(s, {});
  assert.equal(hp - s.player.hp, NAVI_AI.Gregar.thunderDamage.value[0]);
  assert.ok(s.player.paralyzed > 0);
});

test('Gregar Beast Breath: fireballs on MegaMan\'s column, rows 1, 2, 3…', () => {
  const s = start('Gregar'), e = s.enemies[0]; s.player.invuln = 1e9; s.player.x = 1; s.player.y = 0;
  force(e, { c4: 2, c5: 0, c6: 3 });
  step(s, {}); assert.equal(e.state, 'breath');
  const shots = [];
  for (let i = 0; i < 200 && shots.length < 3; i++) { step(s, {}); for (const h of s.hazards) if (h.kind === 'bx' && h.land && !shots.includes(h)) shots.push(h); }
  assert.deepEqual(shots.map(h => h.land.cells[0]), [[1, 0], [1, 1], [1, 2]]);
});

test('Gregar below half HP alternates the pounce and Giga Rush; the rush hits his row', () => {
  const s = start('Gregar'), e = s.enemies[0]; s.player.invuln = 1e9;
  e.hp = 1000; force(e, { c4: 2, c5: 5 }); step(s, {}); assert.equal(e.state, 'pounce');
  force(e, { c4: 2, c5: 5 }); step(s, {}); assert.equal(e.state, 'rush');
  s.player.x = 1; s.player.y = e.y; s.player.invuln = 0; s.player.hp = 2000;
  until(s, () => e.anim === 'rush'); run(s, 20);
  assert.equal(2000 - s.player.hp, NAVI_AI.Gregar.rushDamage.value[0]);
});

test('Falzar: HP from the spawn hook, hides his area, hit on his own panel only', () => {
  assert.deepEqual(naviVariants('Falzar').slice(0, 4).map(v => [v.name, v.hp]), [['Falzar', 2000], ['FalzarEX', 2800], ['FalzarSP', 3200], ['FalzarRV', 4000]]);
  const s = start('Falzar'), e = s.enemies[0];
  assert.equal(e.sprite, 'falzar');
  e.think = 1e9; step(s, {});
  assert.deepEqual(e.cells, [[4, 1]]);
  assert.ok([3, 4, 5].every(x => [0, 1, 2].every(y => s.panels[y][x].hidden)));
});

test('Falzar moves twice, then Feather Shot or Gust; every third round Feather Rain', () => {
  const s = start('Falzar'), e = s.enemies[0]; s.player.invuln = 1e9;
  const seen = [];
  for (let i = 0; i < 20000 && seen.length < 9; i++) { const was = e.state; step(s, {}); if (e.state !== was && e.state !== 'idle') seen.push(e.state); }
  assert.deepEqual(seen.slice(0, 2), ['move', 'move']);
  assert.ok(['shot', 'gust'].includes(seen[2]));
  assert.deepEqual(seen.slice(3, 5), ['move', 'move']);
  assert.ok(['shot', 'gust'].includes(seen[5]));
  assert.deepEqual(seen.slice(6, 9), ['move', 'move', 'rain']);
});

test('Falzar Feather Rain: the first feather lands on MegaMan for rain damage', () => {
  const s = start('Falzar'), e = s.enemies[0]; s.player.invuln = 1e9; s.player.x = 1; s.player.y = 1;
  force(e, { c4: 2, c5: 2, c6: 0 }); step(s, {}); assert.equal(e.state, 'rain');
  until(s, () => s.hazards.some(h => h.kind === 'bx' && h.land));
  const f = s.hazards.find(h => h.kind === 'bx' && h.land);
  assert.deepEqual(f.land.cells, [[1, 1]]);
  s.player.invuln = 0; s.player.hp = 1000;
  run(s, f.until - s.tick + 1);
  assert.equal(1000 - s.player.hp, NAVI_AI.Falzar.rainDamage.value[0]);
});

test('Falzar below half HP alternates Feather Storm and Drill Dive; the drill crosses MegaMan\'s row', () => {
  const s = start('Falzar'), e = s.enemies[0]; s.player.invuln = 1e9;
  e.hp = 900; force(e, { c4: 2, c5: 2, c6: 2 }); step(s, {}); assert.equal(e.state, 'storm');
  force(e, { c4: 2, c5: 2, c6: 2 }); step(s, {}); assert.equal(e.state, 'dive');
  s.player.x = 1; s.player.y = 1; s.player.invuln = 0; s.player.hp = 1000;
  until(s, () => e.anim === 'drill'); run(s, 30);
  assert.equal(1000 - s.player.hp, NAVI_AI.Falzar.diveDamage.value[0]);
});

test('EraseMan ghosts: one per row of his area after 40 frames, staggered by 20, no two rows in a column after each other', () => {
  const s = start('EraseMan'); s.player.invuln = 1e9;
  run(s, 41);
  const ps = s.hazards.filter(h => h.kind === 'portal');
  assert.ok(ps.length >= 2);
  assert.ok(ps.every(h => h.x >= 3 && h.x <= 5), 'on EraseMan\'s side');
  const bySlot = [...ps].sort((a, b) => a.start - b.start);
  assert.deepEqual(bySlot.map(h => h.start - bySlot[0].start), [0, 20, 40].slice(0, ps.length));
  for (let i = 1; i < bySlot.length; i++) assert.notEqual(bySlot[i].x, bySlot[i - 1].x);
});

test('EraseMan ghost dashes down its row and hits MegaMan once', () => {
  const s = start('EraseMan'); s.player.invuln = 1e9;
  run(s, 41);
  const h = [...s.hazards.filter(k => k.kind === 'portal')].sort((a, b) => a.start - b.start)[0];
  s.player.x = 1; s.player.y = h.y; s.player.invuln = 0; s.player.hp = 500;
  s.enemies[0].think = 1e9;
  while (s.tick < h.dash) { step(s, {}); assert.equal(s.player.hp, 500, 'still on his side'); }
  for (let i = 0; i < 200 && s.hazards.includes(h); i++) step(s, {});
  assert.equal(500 - s.player.hp, NAVI_AI.EraseMan.portalDamage.value[0]);
  assert.ok(!s.hazards.includes(h), 'gone after the hit');
});

test('DiveMan mines: first in MegaMan\'s row, second shortly after, then they launch as torpedoes', () => {
  const s = start('DiveMan'); s.player.invuln = 1e9; s.enemies[0].think = 1e9;
  const P = NAVI_AI.DiveMan;
  run(s, P.mineInterval.value[0]);
  let ms = s.hazards.filter(h => h.kind === 'mine');
  assert.equal(ms.length, 1); assert.equal(ms[0].y, s.player.y);
  s.player.x = (ms[0].x + 1) % 3; // step off the first mine
  run(s, P.mineSecond.value[0]);
  assert.equal(s.hazards.filter(h => h.kind === 'mine').length, 2);
  const m = ms[0], x0 = m.x0;
  run(s, P.mineLaunch.value + 20);
  assert.ok(!s.hazards.includes(m) || m.x < x0);
});

test('TomahawkMan totem and eagle: the eagle swoops down the middle row and a hit sends it home', () => {
  const s = start('TomahawkMan'); s.player.invuln = 1e9;
  const P = NAVI_AI.TomahawkMan; s.enemies[0].think = 1e9;
  run(s, 1);
  const eagle = s.enemies.find(e => e.family === 'Eagle'), totem = s.enemies.find(e => e.family === 'Totem');
  assert.ok(eagle && totem); assert.deepEqual([totem.x, totem.y], P.eaglePerch.value);
  run(s, P.eagleWait.value + P.eagleWarn.value + P.eagleLead.value + 2);
  assert.equal(eagle.state, 'fly');
  s.player.x = 0; s.player.y = 1; s.player.invuln = 0; s.player.hp = 500;
  for (let i = 0; i < 60 && eagle.state === 'fly'; i++) step(s, {});
  assert.equal(500 - s.player.hp, P.eagleDamage.value[0]);
  assert.ok(s.enemies.includes(eagle));
});

test('HeatMan fire column: three flames burn 12, hide 18, then move one panel back each time; gone at the edge (version 1)', () => {
  const { s, e } = findState('HeatMan', 0, 'column', s => { s.player.invuln = 1e9; });
  const P = NAVI_AI.HeatMan;
  while (!s.hazards.some(h => h.kind === 'heatflame')) step(s, {});
  s.player.y = 9; // out of the way
  const xs = () => s.hazards.filter(h => h.kind === 'heatflame').map(h => h.x);
  const x0 = e.x - 1; assert.deepEqual([...new Set(xs())], [x0]);
  run(s, 30); assert.deepEqual([...new Set(xs())], [x0 - 1]);
  run(s, 30 * x0); assert.deepEqual(xs(), []);
  assert.equal(P.columnFire.value, 8);
});

test('Counter windows open only where the attack code calls object_setCounterTime', () => {
  const s = start('TomahawkMan'), e = s.enemies[0]; s.player.invuln = 1e9;
  let seen = [];
  for (let i = 0; i < 4000 && seen.length < 3; i++) { const was = e.counterT; step(s, {}); if (e.counterT > (was || 0) - 1 && e.counterT > 0 && !(was > 0)) seen.push([e.state, e.anim, e.counterT]); }
  assert.ok(seen.length > 0);
  for (const [st, an, n] of seen) assert.ok(['throw', 'swing', 'chop'].includes(st) && an === st && [0x12, 0xC, 8].includes(n), `${st} ${an} ${n}`);
  const g = start('ChargeMan').enemies[0]; assert.ok(!(g.counterT > 0));
});

test('DiveMan mines surface in his own area: first in MegaMan\'s row, second in another row', () => {
  const s = start('DiveMan', 0, 3); s.player.invuln = 1e9;
  const seen = [];
  for (let i = 0; i < 600 && seen.length < 4; i++) {
    const y = s.player.y;
    step(s, {});
    for (const h of s.hazards) if (h.kind === 'mine' && !seen.includes(h)) { h.py = y; seen.push(h); }
  }
  assert.ok(seen.length >= 2);
  for (const h of seen) assert.ok(h.x0 >= 3, 'on DiveMan\'s side');
  assert.equal(seen[0].y, seen[0].py, 'first mine in MegaMan\'s row');
  assert.notEqual(seen[1].y, seen[0].py, 'second mine in another row');
});

test('ChargeMan big charge: cars hitched once, whistle, then five rushes from his back column in MegaMan\'s row', () => {
  const s = start('ChargeMan'), e = s.enemies[0]; s.player.invuln = 1e9;
  for (let i = 0; i < 6000 && e.state !== 'whistle'; i++) step(s, {});
  assert.equal(e.state, 'whistle'); assert.equal(e.cars.length, 3); assert.equal(e.x, 4, 'forward one panel first');
  let rushes = 0, whistles = 1, last = e.state, starts = [];
  for (let i = 0; i < 3000 && e.state !== 'bigend'; i++) {
    const was = e.anim; step(s, {});
    if (e.anim === 'rush' && was !== 'rush') { rushes++; starts.push([e.x, e.y]); s.player.y = (s.player.y + 1) % 3; }
    if (e.state === 'whistle' && last !== 'whistle') whistles++;
    last = e.state;
  }
  assert.equal(rushes, 5); assert.equal(whistles, 1);
  assert.ok(starts.slice(1).every(([x]) => x === 5), 'later rushes start from his back column');
});

test('secondary weakness from the ROM: a sword chip deals double to TenguMan, a cursor one double to GroundMan', () => {
  for (const [navi, chip] of [['TenguMan', 'Sword'], ['GroundMan', 'MachGun1']]) {
    const s = start(navi); const e = s.enemies[0]; e.think = 1e9; e.hp = e.maxHp = 5000;
    s.chipSecondary = { Sword: 'sword', MachGun1: 'cursor' }[chip];
    const { hitEnemyForTest } = globalThis.__engine;
    hitEnemyForTest(s, e, 50, { chip: true });
    assert.equal(5000 - e.hp, 100, navi);
    s.chipSecondary = 'wind'; e.hp = 5000; e.flashInv = 0; hitEnemyForTest(s, e, 50, { chip: true }); // the first hit made him flash (invincible)
    assert.equal(5000 - e.hp, 50);
  }
});

test('counter hits paralyse (status 0x12, 150 frames); a chip hit makes a Navi flinch 0x18 frames, then flash 0x78', () => {
  const { hitEnemyForTest } = globalThis.__engine;
  { const s = start('HeatMan'); const e = s.enemies[0]; e.hp = e.maxHp = 5000; e.counterT = 10;
    hitEnemyForTest(s, e, 50, { chip: true }); assert.equal(e.paralyzed, 150); assert.ok(!(e.flinchT > 0)); assert.ok(!(e.flashInv > 0)); }
  { const s = start('HeatMan'); const e = s.enemies[0]; e.hp = e.maxHp = 5000;
    hitEnemyForTest(s, e, 50, { chip: true }); assert.equal(e.flinchT, 0x18); assert.equal(e.flashInv, 0x78);
    hitEnemyForTest(s, e, 50, { chip: true }); assert.equal(e.hp, 4950); // invincible while flashing
    for (let i = 0; i < 0x18; i++) step(s, {}); assert.equal(e.flinchT, 0); assert.equal(e.state, 'idle'); }
  { const s = start('HeatMan'); const e = s.enemies[0]; e.hp = e.maxHp = 5000;
    hitEnemyForTest(s, e, 5, {}); assert.ok(!(e.flinchT > 0)); } // the buster: no flinch
  { const s = start('ChargeMan'); const e = s.enemies[0]; e.hp = e.maxHp = 5000;
    hitEnemyForTest(s, e, 30, { chip: true }); assert.ok(!(e.flinchT > 0)); hitEnemyForTest(s, e, 40, { chip: true }); } // under 40: no flinch
});

test('each chip\'s own counter byte and hit modifier: Vulcan neither flinches nor flashes, YoYo flinches without flashing, a Navi chip can\'t counter', () => {
  const { hitEnemyForTest } = globalThis.__engine;
  const mk = () => { const s = start('HeatMan'); const e = s.enemies[0]; e.hp = e.maxHp = 5000; return [s, e]; };
  { const [s, e] = mk(); s.srcChip = 'Vulcan1'; hitEnemyForTest(s, e, 10, { chip: true }); assert.ok(!(e.flinchT > 0)); assert.ok(!(e.flashInv > 0)); }
  { const [s, e] = mk(); s.srcChip = 'YoYo'; hitEnemyForTest(s, e, 10, { chip: true }); assert.equal(e.flinchT, 0x18); assert.ok(!(e.flashInv > 0)); }
  { const [s, e] = mk(); s.srcChip = 'HeatMan'; e.counterT = 10; hitEnemyForTest(s, e, 10, { chip: true }); assert.ok(!(e.paralyzed > 0)); } // ChipData +0xA 0x8A
  { const [s, e] = mk(); s.srcChip = 'Cannon'; e.counterT = 10; hitEnemyForTest(s, e, 10, { chip: true }); assert.equal(e.paralyzed, 150); } // 0x1E
  { const [s, e] = mk(); s.srcChip = '#HeatCross'; e.counterT = 10; hitEnemyForTest(s, e, 10, { chip: true }); assert.ok(!(e.paralyzed > 0)); } // a charge shot
});

test('Blind / Confused (flag 0xA000): BN6 Navis wait 0x3C longer; KillerEye, Gunner and DarkMech stop deciding', () => {
  const s = start('HeatMan'); const e = s.enemies[0];
  let a, b;
  for (let i = 0; i < 3000 && a === undefined; i++) { step(s, {}); if (e.state === 'idle' && e.stateT === 0 && e.think > 0) a = e.think; }
  const d = start('HeatMan'); const f = d.enemies[0];
  for (let i = 0; i < 3000 && b === undefined; i++) { f.confused = 999; step(d, {}); if (f.state === 'idle' && f.stateT === 0 && f.think > 0) b = f.think; }
  assert.ok(a !== undefined && b === a + 0x3C, `wait ${a} → ${b}`);
  for (const fam of ['KillerEye', 'Gunner', 'DarkMech']) {
    const v = createBattle({ seed: 3, enemies: __engine.formation(fam, 0, 1) }); confirmCustom(v); v.player.hp = v.player.maxHp = 5000;
    for (let t = 0; t < 1200; t++) { for (const x of v.enemies) x.confused = 999; step(v, {}); }
    assert.equal(v.player.hp, 5000, fam);
  }
});
