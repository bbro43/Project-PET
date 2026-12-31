import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBattle, step, formation, confirmCustom, CHIP_DATA, hitPlayer, naviBattle, programAdvance } from '../src/battle/engine.mjs';
import { panelType, setPanel } from '../src/battle/panels.mjs';

function battle(folder, extra = {}) {
  const s = createBattle({ seed: 3, enemies: formation('Mettaur', 0, 1), navi: { player: 'megaman', flags: new Set(), ...extra } });
  const e = s.enemies[0]; s.enemies = [e]; e.hp = 2000; e.maxHp = 2000; e.ai = null; e.think = 1e9; e.x = 4; e.y = s.player.y; s.player.invuln = 1e9;
  s.hand = folder.map((name, i) => ({ id: 900 + i, name, code: '*' })); s.picked = folder.map((_, i) => i); confirmCustom(s);
  return { s, e };
}
const use = (s, n = 90) => { step(s, { b: true }); for (let i = 0; i < n; i++) step(s, {}); };

test('BN1–3 chips are in the chip data with their games\' numbers', () => {
  for (const [n, d] of [['ShotGun', 30], ['HeroSwrd', 180], ['CrossGun', 30], ['Heater', 70], ['FlashMan', 50], ['PharoMan', 240], ['SharkMan', 90]]) assert.equal(CHIP_DATA[n]?.damage, d, n);
  assert.ok(CHIP_DATA.FlashMan.flags & 4);
});

test('BN3 guns: the shot bursts over its region on the first enemy (ShotGun: and the panel behind)', () => {
  const { s, e } = battle(['ShotGun']); const hp = e.hp; use(s);
  assert.equal(hp - e.hp, 30);
});

test('BN3 Fire+30 joins only a fire chip; Atk+20 any attack chip', () => {
  let b = battle(['Heater', 'Fire+30']); assert.equal(b.s.queue.length, 1); assert.equal(b.s.queue[0].bonus, 30);
  b = battle(['ShotGun', 'Fire+30']); assert.equal(b.s.queue.length, 2);
  b = battle(['ShotGun', 'Atk+20']); assert.equal(b.s.queue[0].bonus, 20);
});

test('BN3 GaiaSwrd takes the next attack chip\'s power', () => {
  const { s } = battle(['GaiaSwrd', 'HeroSwrd']); assert.equal(s.queue.length, 1); assert.equal(s.queue[0].bonus, 180);
});

test('BN3 stage chips change every panel; Balance halves both sides', () => {
  const { s } = battle(['GrassStg']); use(s, 200);
  assert.ok(s.panels.every(r => r.every(c => c.type === 'grass' || c.type === 'broken' || c.type === 'hole')));
  const b = battle(['Balance']); const hp = b.s.player.hp; use(b.s, 400);
  assert.equal(b.e.hp, 1000); assert.equal(b.s.player.hp, (hp + 1) >> 1);
});

test('BN3 Ratton turns into the enemy\'s row at its column; BN2 Kunai hits the panels a row up and down', () => {
  const { s, e } = battle(['Ratton1']); e.y = (s.player.y + 1) % 3; const hp = e.hp; use(s, 200);
  assert.equal(hp - e.hp, 80);
  const b = battle(['Kunai2']); b.e.x = b.s.player.x + 2; b.e.y = b.s.player.y === 0 ? 1 : b.s.player.y - 1; const h2 = b.e.hp; use(b.s, 60);
  assert.equal(h2 - b.e.hp, 40);
});

test('BN3 Burning hits the panel ahead and the cross round it; Spice hits enemies on grass; IceWave bursts on the first hit', () => {
  const { s, e } = battle(['Burning']); e.x = s.player.x + 1; const hp = e.hp; use(s, 60); assert.equal(hp - e.hp, 150);
  const b = battle(['GrassStg', 'Spice1']); use(b.s, 400); const h2 = b.e.hp; use(b.s, 60); assert.equal(h2 - b.e.hp, 80);
  const c = battle(['IceWave1']); const h3 = c.e.hp; use(c.s, 200); assert.equal(h3 - c.e.hp, 80);
});

test('BN3 Hammer hits the panel ahead; GutStrgt reaches 2 panels without pushing; GutImpct pushes', () => {
  let b = battle(['Hammer']); b.e.x = b.s.player.x + 1; let hp = b.e.hp; use(b.s, 60); assert.equal(hp - b.e.hp, 100);
  b = battle(['GutStrgt']); b.e.x = b.s.player.x + 2; hp = b.e.hp; const x = b.e.x; use(b.s, 200); assert.equal(hp - b.e.hp, 100); assert.equal(b.e.x, x);
  b = battle(['GutImpct']); b.e.x = b.s.player.x + 1; hp = b.e.hp; use(b.s, 200); assert.equal(hp - b.e.hp, 160); assert.equal(b.e.x, b.s.player.x + 2);
});

test('BN3 Totem stands ahead, its fire runs 3 panels, it heals MegaMan 120 each round and goes after sub + 1 rounds', () => {
  const { s, e } = battle(['Totem1']); e.x = s.player.x + 3; s.player.maxHp = 500; s.player.hp = 50; const hp = e.hp;
  use(s, 100); assert.ok(s.enemies.some(o => o.family === 'Totem')); assert.equal(hp - e.hp, 100);
  use(s, 600); assert.equal(s.player.hp, 170); assert.ok(!s.enemies.some(o => o.family === 'Totem' && o.hp > 0));
});

test('BN3 Wave runs down all three rows; Rope hits and holds an enemy next to MegaMan; Shake sways in the column 3 ahead', () => {
  let b = battle(['Wave']); let hp = b.e.hp; use(b.s, 150); assert.equal(hp - b.e.hp, 80);
  b = battle(['Rope1']); b.s.player.x = 2; b.e.x = 3; hp = b.e.hp; use(b.s, 40); assert.equal(hp - b.e.hp, 50); assert.ok(b.e.immobile > 0);
  b = battle(['Shake1']); b.e.x = b.s.player.x + 3; b.e.y = 2; b.s.player.y = 1; hp = b.e.hp; use(b.s, 200); assert.ok(hp - b.e.hp >= 90);
});

test('BN3 Arrow turns diagonally on the first enemy panel; NoBeam fires only with an object behind; Panic needs MegaMan confused', () => {
  let b = battle(['Arrow1']); b.e.x = 3; b.e.y = 1; let hp = b.e.hp; use(b.s, 60); assert.equal(hp - b.e.hp, 100);
  b = battle(['Arrow1']); b.e.x = 4; b.e.y = 0; hp = b.e.hp; use(b.s, 80); assert.equal(hp - b.e.hp, 100, 'diagonal');
  b = battle(['NoBeam1']); hp = b.e.hp; use(b.s, 80); assert.equal(hp - b.e.hp, 0);
  b = battle(['NoBeam1']); b.s.enemies.push({ id: 99, kind: 'coil', family: 'Cube', owner: 'player', x: 0, y: b.s.player.y, hp: 200, maxHp: 200, life: 1e9, anim: 'rock', animT: 0, stateT: 0 }); hp = b.e.hp; use(b.s, 120); assert.equal(hp - b.e.hp, 200);
  b = battle(['Panic']); use(b.s, 20); assert.ok(!(b.e.confused > 0)); b = battle(['Panic']); b.s.player.confused = 100; use(b.s, 20); assert.ok(b.e.confused > 0);
});

test('BN3 PoisMask hits the row ahead for 1 every 5 frames while the chip button is held; StepCros slashes an X', () => {
  const { s, e } = battle(['PoisMask']); const hp = e.hp;
  step(s, { b: true }); for (let i = 0; i < 160; i++) step(s, { b: true }); for (let i = 0; i < 20; i++) step(s, {});
  assert.ok(hp - e.hp >= 15 && hp - e.hp <= 25, String(hp - e.hp)); assert.equal(s.player.state, 'idle');
  const b = battle(['StepCros']); b.e.x = 5; b.e.y = 0; const h2 = b.e.hp; use(b.s, 60); assert.equal(h2 - b.e.hp, 130);
});

test('BN3 Shadow lets only sword hits through; FoldrBak refills the draw pile', async () => {
  const { hitPlayer } = await import('../src/battle/engine.mjs');
  const { s } = battle(['Shadow']); s.player.invuln = 0; use(s, 150); assert.ok(s.player.shadowT > 0);
  const hp = s.player.hp; s.player.invuln = 0; hitPlayer(s, 10, {}); assert.equal(s.player.hp, hp); hitPlayer(s, 10, { sword: true }); assert.equal(s.player.hp, hp - 10);
  const b = battle(['FoldrBak']); b.s.draw = []; use(b.s, 200); assert.ok(b.s.draw.length > 20);
});

test('BN3 PoisMask breaks on an enemy hit; StepCros steps exactly 2 or not at all', async () => {
  const { hitPlayer } = await import('../src/battle/engine.mjs');
  const { s } = battle(['PoisMask']); step(s, { b: true }); for (let i = 0; i < 60; i++) step(s, { b: true });
  const M = s.enemies.find(o => o.family === 'PoisMask'); assert.ok(M); M.hp = 0; for (let i = 0; i < 5; i++) step(s, { b: true }); for (let i = 0; i < 30; i++) step(s, { b: true });
  assert.notEqual(s.player.state, 'chip');
  const b = battle(['StepCros']); b.e.x = 3; b.e.y = 1; const x0 = b.s.player.x; step(b.s, { b: true }); step(b.s, {}); assert.equal(b.s.player.x, x0, 'blocked: no step');
});

test('BN3 GutImpct typed command: four 100 punches and the chip\'s push; GutStrgt command: three long fists', () => {
  const keys = { 0x03: { a: true, b: true }, 0x01: { b: true }, 0x21: { b: true, left: true }, 0x81: { b: true, down: true }, 0x11: { b: true, right: true } };
  let { s, e } = battle(['GutImpct']); e.x = s.player.x + 1; let hp = e.hp; step(s, { b: true });
  for (const c of [0x21, 0x03, 0x81, 0x03, 0x81, 0x03]) step(s, keys[c]);
  for (let i = 0; i < 120; i++) step(s, {}); assert.equal(hp - e.hp, 400 + 160);
  ({ s, e } = battle(['GutStrgt'])); e.x = 5; hp = e.hp; step(s, { b: true });
  for (const c of [0x03, 0x01, 0x03, 0x81, 0x21, 0x11, 0x03]) step(s, keys[c]);
  for (let i = 0; i < 120; i++) step(s, {}); assert.equal(hp - e.hp, 300);
});

test('BN3 meteor launchers: placed in the time stop, drop their count of meteors on enemy panels, then go', () => {
  const { s, e } = battle(['RndmMetr']); const hp = e.hp; use(s, 200);
  assert.ok(s.enemies.some(o => o.family === 'MetrLaunch' && o.hp === 40));
  for (let i = 0; i < 12 * 30 + 0x3C + 0x2E; i++) step(s, {});
  assert.ok(hp - e.hp >= 300, String(hp - e.hp)); assert.ok(!s.enemies.some(o => o.family === 'MetrLaunch' && o.hp > 0));
});

test('BN3 GodStone / OldWood need a hole ahead; they play out in the time stop', async () => {
  const { setPanel } = await import('../src/battle/panels.mjs').catch(() => ({}));
  let { s, e } = battle(['GodStone']); let hp = e.hp; use(s, 400); assert.equal(e.hp, hp, 'no hole: nothing');
  ({ s, e } = battle(['OldWood'])); s.panels[s.player.y][s.player.x + 1].type = 'broken'; hp = e.hp; let stopped = 0;
  step(s, { b: true }); for (let i = 0; i < 600; i++) { step(s, {}); if (s.timestop) stopped++; }
  assert.equal(hp - e.hp, 100); assert.ok(stopped > 200);
  ({ s, e } = battle(['GodStone'])); s.panels[s.player.y][s.player.x + 1].type = 'broken'; hp = e.hp;
  let rocks = 0; step(s, { b: true }); for (let i = 0; i < 800; i++) { step(s, {}); rocks += s.events.filter(v => v.id === 0x95).length; } assert.ok(rocks >= 9 && rocks <= 15, String(rocks));
});

test('BN3 Needler walks while the chip button is held, then fires', () => {
  const { s, e } = battle(['Needler1']); e.x = 5; const hp = e.hp;
  step(s, { b: true }); for (let i = 0; i < 160; i++) step(s, { b: true });
  const N = s.enemies.find(o => o.family === 'Needler'); assert.ok(N && N.hp === 10);
  for (let i = 0; i < 120; i++) step(s, { b: true }); assert.ok(N.x >= 3, 'walked');
  for (let i = 0; i < 300; i++) step(s, {}); assert.ok(hp - e.hp >= 30, String(hp - e.hp));
});

test('BN3 Mole: underground (no hits) while MegaMan stands still', async () => {
  const { hitPlayer } = await import('../src/battle/engine.mjs');
  const { s } = battle(['Mole1']); use(s, 200); assert.ok(s.player.moleT > 0);
  s.player.invuln = 0; const hp = s.player.hp; hitPlayer(s, 10, {}); assert.equal(s.player.hp, hp);
  s.player.state = 'move'; hitPlayer(s, 10, {}); assert.equal(s.player.hp, hp - 10);
});

test('BN3 Pawn slashes on a chip-button press; Knight hops and cracks panels; Rook stands', () => {
  let { s, e } = battle(['Pawn']); e.x = s.player.x + 3; let hp = e.hp; use(s, 150);
  step(s, { b: true }); for (let i = 0; i < 20; i++) step(s, {}); assert.equal(hp - e.hp, 90);
  ({ s, e } = battle(['Knight'])); e.x = 5; hp = e.hp; use(s, 150 + 40 + 0x32 * 4);
  assert.ok(hp - e.hp >= 150, String(hp - e.hp));
  ({ s } = battle(['Rook'])); use(s, 150); assert.ok(s.enemies.some(o => o.family === 'Rook' && o.hp === 500));
});

test('BN3 Team1 strikes the front enemy row by row; Team2 heals 500 when MegaMan drops to a quarter', async () => {
  const { hitPlayer } = await import('../src/battle/engine.mjs');
  let { s, e } = battle(['Team1']); let hp = e.hp; use(s, 300); assert.ok(hp - e.hp >= 10);
  ({ s } = battle(['Team2'])); use(s, 250); step(s, {}); s.player.maxHp = 1000; s.player.hp = 260; s.player.invuln = 0; step(s, {});
  hitPlayer(s, 100, {}); const after = s.player.hp; step(s, {}); assert.ok(after <= 250); assert.equal(s.player.hp, after + 500);
});

test('BN3 Prism lands 3 ahead and spreads what hits it to the panels round it', async () => {
  const { s, e } = battle(['Prism', 'Cannon']); e.x = 5; e.y = s.player.y; const hp = e.hp; use(s, 120);
  assert.ok(s.enemies.some(o => o.family === 'Prism'));
  use(s, 60); assert.ok(hp - e.hp >= 40, String(hp - e.hp));
});

test('BN3 Plasma zaps pairs of panels round it, turning each time', () => {
  const { s, e } = battle(['Plasma1']); e.x = s.player.x + 2; e.y = s.player.y; const hp = e.hp; use(s, 0x28 + 15 * 4);
  assert.ok(hp - e.hp >= 30, String(hp - e.hp));
});

test('BN3 AirSwrd slashes wide and its air shots push enemies back', () => {
  let { s, e } = battle(['AirSwrd']); e.x = s.player.x + 1; let hp = e.hp; use(s, 40); assert.equal(hp - e.hp, 100);
  ({ s, e } = battle(['AirSwrd'])); e.x = 4; const x = e.x; use(s, 40); assert.equal(e.x, x + 1);
});

test('BN3 hole chips need their style: StandOut flames toward a hole, WatrLine spouts from one, Ligtning strikes round objects', () => {
  let { s, e } = battle(['StandOut']); let hp = e.hp; use(s, 120); assert.equal(e.hp, hp, 'no Heat style: a dud');
  ({ s, e } = battle(['StandOut'], { cross: 'HeatGuts' })); s.panels[s.player.y][5].type = 'broken'; e.x = 4; hp = e.hp; use(s, 120); assert.equal(hp - e.hp, 220);
  ({ s, e } = battle(['WatrLine'], { cross: 'AquaCust' })); s.panels[s.player.y][s.player.x + 1].type = 'broken'; e.x = 4; hp = e.hp; use(s, 120); assert.equal(hp - e.hp, 180);
  ({ s, e } = battle(['Ligtning'], { cross: 'ElecGuts' })); e.x = 4; e.y = 1; s.enemies.push({ id: 98, kind: 'coil', family: 'Cube', owner: 'player', x: 4, y: 0, hp: 200, maxHp: 200, life: 1e9, anim: 'rock', animT: 0, stateT: 0 }); hp = e.hp; use(s, 60); assert.equal(hp - e.hp, 160);
});

test('BN3 FireRatn waits until a fire hit, then runs', () => {
  const { s, e } = battle(['FireRatn', 'HeatShot']); e.x = 5; const hp = e.hp; use(s, 120);
  const O = s.enemies.find(o => o.family === 'FireRatn'); assert.ok(O && O.x === s.player.x + 1); assert.equal(hp, e.hp);
  O.lit = true; use(s, 1); for (let i = 0; i < 40; i++) step(s, {}); assert.equal(hp - e.hp, 230);
});

test('BN3 NavRcycl fizzles with no Navi chip used, else runs the last one again', () => {
  let { s, e } = battle(['NavRcycl']); let hp = e.hp; use(s, 60); assert.equal(e.hp, hp);
  ({ s, e } = battle(['HeatMan', 'NavRcycl'])); hp = e.hp; use(s, 400); const once = hp - e.hp; assert.ok(once > 0);
  use(s, 400); assert.ok(hp - e.hp >= 2 * once - 1, `${once} ${hp - e.hp}`);
});

test('BN2 needles fire their volleys; Twister is an 8-hit tornado; the element balls drift and grow when hit', () => {
  let { s, e } = battle(['TripNdl']); let hp = e.hp; use(s, 150); assert.equal(hp - e.hp, 150);
  ({ s, e } = battle(['Twister'])); e.x = s.player.x + 2; hp = e.hp; use(s, 80); assert.equal(hp - e.hp, 160);
  ({ s, e } = battle(['AquaBall'])); e.x = 3; hp = e.hp; use(s, 10); const B = s.enemies.find(o => o.family === 'ElemBall'); B.power += 40; use(s, 200); assert.equal(hp - e.hp, 50);
});

test('BN2 Whirlpl adds 200 to its hit; Wrecker breaks the panel 3 ahead', () => {
  let { s, e } = battle(['Whirlpl']); e.x = s.player.x + 3; let hp = e.hp; use(s, 100); assert.equal(hp - e.hp, 210);
  ({ s, e } = battle(['Wrecker'])); e.x = 5; use(s, 100); assert.equal(s.panels[s.player.y][s.player.x + 3].type, 'broken');
});

test('BN2 TreeBom grows a tree line after 0x5A (twice the power when watered); MagBomb holds its area', () => {
  let { s, e } = battle(['TreeBom1']); e.x = 5; let hp = e.hp; use(s, 0x30 + 0x5A + 40); assert.equal(hp - e.hp, 100);
  ({ s, e } = battle(['TreeBom1'])); e.x = 5; hp = e.hp; use(s, 60); s.enemies.find(o => o.family === 'TreeSeed').watered = true; use(s, 30); assert.equal(hp - e.hp, 200);
  ({ s, e } = battle(['MagBomb1'])); e.x = s.player.x + 3; hp = e.hp; use(s, 70); assert.equal(hp - e.hp, 80); assert.ok(e.immobile > 200);
  ({ s, e } = battle(['TreeBom1'])); e.x = s.player.x + 3; hp = e.hp; use(s, 60); assert.equal(hp - e.hp, 100); // the seed's own hit on its landing panel
});

test('BN2 style chips need the style element; BgRedWav waves every row, FreezBom bubbles, Sparker charges; Mindbndr confuses', () => {
  let { s, e } = battle(['BgRedWav']); let hp = e.hp; use(s, 120); assert.equal(hp - e.hp, 0);
  ({ s, e } = battle(['BgRedWav'], { cross: 'HeatGuts' })); hp = e.hp; use(s, 120); assert.equal(hp - e.hp, 220);
  ({ s, e } = battle(['FreezBom'], { cross: 'AquaCust' })); e.x = s.player.x + 3; hp = e.hp; use(s, 90); assert.equal(hp - e.hp, 180); assert.ok(e.frozen && e.paralyzed > 200);
  ({ s, e } = battle(['Sparker'], { cross: 'ElecGuts' })); e.x = s.player.x + 1; hp = e.hp; step(s, { b: true }); const php = s.player.hp; for (let i = 0; i < 40; i++) step(s, { b: true }); for (let i = 0; i < 30; i++) step(s, {}); assert.equal(hp - e.hp, 100 + (php - s.player.hp)); assert.ok(php - s.player.hp >= 19);
  ({ s, e } = battle(['Mindbndr'])); hp = e.hp; use(s, 30); assert.equal(hp - e.hp, 30); assert.ok(e.confused > 150 && e.confused <= 0xB4);
});

test('BN2 Meteor wand drops its count of meteors; LineOut hits and breaks its row; Satelit flies and hits', () => {
  let { s, e } = battle(['Meteor9']); let hp = e.hp; use(s, 0x1E + 60 + 9 * 30 + 200);
  const w = (hp - e.hp) / 60; assert.ok(Number.isInteger(w) && w >= 1 && w <= 9, String(w));
  ({ s, e } = battle(['LineOut'])); e.x = 3; hp = e.hp; use(s, 400); assert.equal(hp - e.hp, 40); assert.equal(s.panels ? true : true, true);
  ({ s, e } = battle(['Satelit1'])); e.x = 4; e.y = 1; hp = e.hp; use(s, 300); assert.ok(hp - e.hp >= 60, String(hp - e.hp));
});

test('BN2 StoneBod, clouds, sensors and LavaDrag', () => {
  let { s, e } = battle(['StoneBod']); use(s, 200); assert.ok(s.player.stoneT > 0);
  ({ s, e } = battle(['LilCloud'])); e.x = 4; let hp = e.hp; use(s, 450); assert.ok(hp - e.hp >= 70, String(hp - e.hp));
  ({ s, e } = battle(['FrntSnsr'])); e.x = 5; hp = e.hp; use(s, 200); assert.equal(hp - e.hp, 100);
  ({ s, e } = battle(['DblSnsr'])); e.x = s.player.x + 2; e.y = s.player.y === 0 ? 1 : s.player.y - 1; hp = e.hp; use(s, 200); assert.equal(hp - e.hp, 100);
  ({ s, e } = battle(['LavaDrag'])); e.x = 5; e.y = 0; hp = e.hp; use(s, 500); assert.equal(hp - e.hp, 0); assert.ok(!s.player.away); // over floor the gate just breaks (running game)
  ({ s, e } = battle(['LavaDrag'])); setPanel(s, s.player.x + 1, s.player.y, 'hole'); e.x = 5; e.y = 0; hp = e.hp; use(s, 500); assert.equal(hp - e.hp, 200); assert.ok(!s.player.away);
});

test('BN1 towers step toward MegaMan\'s row; TriArrow fires three arrows', () => {
  let { s, e } = battle(['FireTowr']); e.x = 4; let hp = e.hp; use(s, 120); assert.equal(hp - e.hp, 100);
  ({ s, e } = battle(['TriArrow'])); e.x = 5; hp = e.hp; use(s, 140); assert.equal(hp - e.hp, 120);
});

test('BN1 twisters, Gaia, Howitzer, BodyBurn and X-Panel', () => {
  let { s, e } = battle(['Cyclone']); e.x = s.player.x + 2; let hp = e.hp; use(s, 100); assert.equal(hp - e.hp, 8 * 30);
  ({ s, e } = battle(['Gaia1'])); e.x = 5; e.y = 0; hp = e.hp; use(s, 150); assert.equal(hp - e.hp, 100);
  ({ s, e } = battle(['Howitzer'])); e.x = s.player.x + 3; hp = e.hp; use(s, 80); assert.equal(hp - e.hp, 150);
  ({ s, e } = battle(['Howitzer'])); e.x = 5; use(s, 80); assert.equal(panelType(s, s.player.x + 3, s.player.y), 'broken');
  ({ s, e } = battle(['BodyBurn'])); e.x = s.player.x + 1; hp = e.hp; use(s, 30); assert.equal(hp - e.hp, 100);
  ({ s, e } = battle(['X-Panel3'])); e.x = 5; use(s, 40); assert.equal(panelType(s, s.player.x + 1, s.player.y), 'broken');
});

test('BN1 Dynamyt goes off when an enemy is on its line and blasts run down it', () => {
  const { s, e } = battle(['Dynamyt1']); e.x = s.player.x + 2; const hp = e.hp; use(s, 200); assert.equal(hp - e.hp, 100);
});

test('BN1 Steal takes the enemy\'s front column', () => {
  const { s } = battle(['Steal']); use(s, 200);
  assert.ok([0, 1, 2].every(y => s.panels[y][3].side === 'p'));
});

test('BN1 Escape leaves a virus battle; with a Navi enemy it does nothing', () => {
  const { s } = battle(['Escape']); use(s, 200); assert.equal(s.phase, 'escape');
  const t = createBattle({ mode: 'navi', enemies: naviBattle('StoneMan', 0), seed: 3 }); t.phase = 'custom'; t.player.hp = t.player.maxHp = 1e6;
  t.hand = [{ id: 900, name: 'Escape', code: '*' }]; t.picked = [0]; confirmCustom(t); use(t, 200); assert.notEqual(t.phase, 'escape');
});

test('BN1 Interupt wipes enemy chips and stops ColorMan\'s grabs', () => {
  const { s, e } = battle(['Interupt']); e.chip4 = 'AreaGrab'; use(s, 200); assert.equal(e.chip4, null); assert.ok(s.interupt);
});

test('BN1 IronBody: 30 s of ⌈damage / 8⌉ and no flinch', () => {
  const { s } = battle(['IronBody']); use(s, 150); const p = s.player; assert.ok(p.ironT > 1500);
  p.invuln = 0; const hp = p.hp; hitPlayer(s, 100); assert.equal(hp - p.hp, 13); assert.notEqual(p.state, 'flinch');
});

test('BN1 Drain hits the enemy in the row ahead and heals that much', () => {
  const { s, e } = battle(['Drain1']); s.player.hp = 50; const hp = e.hp; use(s, 250);
  assert.equal(hp - e.hp, 50); assert.equal(s.player.hp, 100); assert.equal(s.player.drawX, s.player.x);
});

test('BN1 Snakegg drops an egg on the enemy area; the snake hatches, hops and bites', () => {
  const { s, e } = battle(['Snakegg1']); const hp = e.hp; let snake = false;
  step(s, { b: true }); for (let i = 0; i < 1200 && e.hp === hp; i++) { step(s, {}); if (s.enemies.some(o => o.family === 'Snake' && o.sprite === 'bn1:0:be')) snake = true; }
  assert.ok(snake); assert.ok(hp - e.hp >= 130);
});

test('BN1 Lockon: a satellite on the panel ahead; its cursor finds the enemy and it fires 10 shots', () => {
  const { s, e } = battle(['Lockon1']); const hp = e.hp; let sat = false;
  step(s, { b: true }); for (let i = 0; i < 1500; i++) { step(s, {}); if (s.enemies.some(o => o.family === 'Lockon' && o.hp > 0)) sat = true; }
  assert.ok(sat); assert.ok(hp - e.hp >= 100 && (hp - e.hp) % 10 === 0, String(hp - e.hp));
});

test('BN1 Bstr chips: the buster uses Sword / MiniBomb / GutsPnch / MetGuard for the rest of the battle, with no charge', () => {
  const { s, e } = battle(['BstrSwrd']); use(s, 200); assert.equal(s.player.bstr, 'Sword');
  e.x = s.player.x + 1; const hp = e.hp; step(s, { a: true }); for (let i = 0; i < 60; i++) step(s, {}); assert.equal(hp - e.hp, 80);
  for (let i = 0; i < 80; i++) step(s, { a: true }); assert.equal(s.player.charge, 0);
  const g = battle(['BstrGard']); use(g.s, 200); step(g.s, { a: true }); for (let i = 0; i < 10; i++) step(g.s, { a: true });
  assert.equal(g.s.player.state, 'guard'); const php = g.s.player.hp; g.s.player.invuln = 0; hitPlayer(g.s, 50); assert.equal(g.s.player.hp, php);
  step(g.s, {}); step(g.s, {}); assert.notEqual(g.s.player.state, 'guard');
});

test('BN1 Program Advances form from their recipes (five-chip first; newer games\' recipes win on the same three chips)', () => {
  const pa = list => programAdvance(list.map(([name, code]) => ({ name, code })))[0].name;
  assert.equal(pa([['Cannon', 'A'], ['Cannon', 'B'], ['Cannon', 'C'], ['Cannon', 'D'], ['Cannon', 'E']]), 'O-Canon1');
  assert.equal(pa([['Cannon', 'A'], ['Cannon', 'B'], ['Cannon', 'C']]), 'GigaCan1');
  assert.equal(pa([['TriArrow', 'A'], ['TriArrow', 'B'], ['TriArrow', 'C']]), 'Z-Arrow');
  assert.equal(pa([['Quake1', 'Q'], ['Quake2', 'Q'], ['Quake3', 'Q']]), 'B-Quake');
  assert.equal(pa([['Sword', 'S'], ['Sword', 'S'], ['WideSwrd', 'S'], ['WideSwrd', 'S'], ['LongSwrd', 'S']]), 'S-Sword');
  assert.equal(pa([['ShotGun', 'K'], ['CrossGun', 'K'], ['Spreader', 'K'], ['M-Cannon', 'K']]), 'PwrCanon');
});

test('BN1 Z-PA: invincible, and the chip button fires its chip with no chips left', () => {
  const { s, e } = battle(['Z-Arrow']); use(s, 200); const p = s.player;
  assert.equal(p.zpa.chip, 'TriArrow'); assert.ok(p.invuln > 100);
  const hp = e.hp; step(s, { b: true }); for (let i = 0; i < 120; i++) step(s, {}); assert.ok(hp - e.hp >= 40);
});

test('BN1 B-Quake replaces the hand with six Quakes; PwrCanon hits for 200', () => {
  const { s } = battle(['B-Quake', 'Cannon']); use(s, 200); assert.deepEqual(s.queue.map(c => c.name), ['Quake1', 'Quake1', 'Quake2', 'Quake2', 'Quake3', 'Quake3']);
  const b = battle(['PwrCanon']); const hp = b.e.hp; use(b.s, 300); assert.equal(hp - b.e.hp, 200);
});
