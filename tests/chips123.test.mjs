import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBattle, step, formation, confirmCustom, CHIP_DATA } from '../src/battle/engine.mjs';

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
  const b = battle(['Balance']); const hp = b.s.player.hp; use(b.s, 30);
  assert.equal(b.e.hp, 1000); assert.equal(b.s.player.hp, Math.floor(hp / 2));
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
