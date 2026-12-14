import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, step, naviBattle } from '../src/battle/engine.mjs';
import BN3 from '../data/bn3-navis.mjs';

test('BN3 Navi data: the 15 BN3-only bosses with the ROM\'s HP, elements and names (V2 / V3 / Ω)', () => {
  assert.deepEqual(Object.keys(BN3.navis), ['FlashMan', 'BeastMan', 'BubbleMan', 'DesertMan', 'PlantMan', 'FlameMan', 'DrillMan', 'Alpha', 'Punk', 'KingMan', 'MistMan', 'BowlMan', 'DarkMan', 'JapanMan', 'Serenade']);
  assert.deepEqual(BN3.navis.FlashMan.variants.map(v => [v.name, v.hp, v.element]), [['FlashMan', 300, 'elec'], ['FlashMan V2', 500, 'elec'], ['FlashMan V3', 700, 'elec'], ['FlashMan Ω', 1500, 'elec']]);
});

test('BN3 FlashMan: roams, shoots spark chains, sparks the column ahead, sets lamps that paralyse', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('FlashMan', 2), seed: 7 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 99999;
  let bullet = false, spark = false, lamp = false, paralysed = false;
  assert.equal(e.name, 'FlashMan V3'); assert.equal(e.hp, 700); assert.equal(e.sprite, 'bn3flashman');
  for (let i = 0; i < 15000; i++) {
    if (i === 7000) e.hp = Math.floor(e.maxHp / 3);
    if (i % 450 === 0) t.player.y = (t.player.y + 1) % 3;
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    if (t.player.paralyzed > 0) { paralysed = true; t.player.paralyzed = 0; t.player.state = 'idle'; }
    for (const h of t.hazards) { if (h.draw?.seq === 'bullet') bullet = true; if (h.draw?.seq?.startsWith('sparkFx')) spark = true; }
    if (t.enemies.some(o => o.sprite === 'bn3flashman' && o.kind === 'coil')) lamp = true;
  }
  for (const st of ['shot', 'spark', 'lamps', 'settle']) assert.ok(seen.has(st), st);
  assert.ok(bullet && spark && lamp && paralysed, JSON.stringify({ bullet, spark, lamp, paralysed }));
  assert.ok(t.player.hp < t.player.maxHp);
});

test('BN3 PlantMan: seed shots down his row, a thorn vine that creeps toward MegaMan, flowers on MegaMan\'s side that throw petals', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('PlantMan', 2), seed: 9 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 99999;
  let seeds = false, vines = 0, flower = false, petals = false;
  assert.equal(e.name, 'PlantMan V3'); assert.equal(e.hp, 1700); assert.equal(e.element, 'wood');
  for (let i = 0; i < 20000; i++) {
    if (i === 6000) e.hp = Math.floor(e.maxHp / 3);
    if (i % 450 === 0) t.player.y = (t.player.y + 1) % 3;
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    for (const h of t.hazards) { if (h.draw?.seq === 'seeds') seeds = true; if (h.draw?.seq === 'petals') petals = true; }
    vines = Math.max(vines, t.enemies.filter(o => o.sprite === 'bn3vine' && o.hp > 0).length);
    if (t.enemies.some(o => o.anim?.startsWith('flower') && o.hp > 0)) flower = true;
  }
  for (const st of ['seed', 'vine', 'flowers']) assert.ok(seen.has(st), st);
  assert.ok(seeds && vines >= 2 && flower && petals, JSON.stringify({ seeds, vines, flower, petals }));
  assert.ok(t.player.hp < t.player.maxHp);
});

test('BN3 BeastMan: roams, pounces beside MegaMan and slashes, rushes across the field, throws claws and lunges with his head', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('BeastMan', 2), seed: 11 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 99999;
  let claw = false, head = false;
  assert.equal(e.name, 'BeastMan V3'); assert.equal(e.hp, 900);
  for (let i = 0; i < 20000; i++) {
    if (i === 6000) e.hp = Math.floor(e.maxHp / 3);
    if (i % 450 === 0) t.player.y = (t.player.y + 1) % 3;
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    if (t.hazards.some(h => h.draw?.seq === 'claw')) claw = true; if (e.anim === 'head') head = true;
  }
  for (const st of ['rush', 'pounce', 'claws', 'settle']) assert.ok(seen.has(st), st);
  assert.ok(claw && head); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN3 BubbleMan: keeps to his back column off MegaMan\'s row, drops bubble shots on his area, sends drifting bubbles; shields and fires below ¼ HP', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('BubbleMan', 2), seed: 13 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 99999;
  let bubbles = 0, shot = false, harpoon = false;
  assert.equal(e.name, 'BubbleMan V3'); assert.equal(e.hp, 1200); assert.equal(e.element, 'aqua');
  for (let i = 0; i < 16000; i++) {
    if (i === 8000) e.hp = Math.floor(e.maxHp / 5);
    if (i % 450 === 0) t.player.y = (t.player.y + 1) % 3;
    step(t, {}); seen.add(e.state); t.player.invuln = 0; t.player.immobile = 0;
    bubbles = Math.max(bubbles, t.enemies.filter(o => o.sprite === 'bn3bubbleman' && o.kind === 'coil' && o.hp > 0).length);
    for (const h of t.hazards) { if (h.draw?.seq === 'shotFly') shot = true; if (h.draw?.seq === 'harpoon') harpoon = true; }
  }
  for (const st of ['bshot', 'shield', 'settle']) assert.ok(seen.has(st), st);
  assert.ok(bubbles >= 1 && shot && harpoon, JSON.stringify({ bubbles, shot, harpoon })); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN3 DesertMan: hands punch down MegaMan\'s row, sand rises under him, and DesertMan sinks to a new spot when hit', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('DesertMan', 1), seed: 15 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 99999; const spots = new Set(); let hands = 0, sand = false;
  assert.equal(e.name, 'DesertMan V2'); assert.equal(e.hp, 1200);
  for (let i = 0; i < 6000; i++) {
    if (i % 700 === 350) e.hp -= 10;
    if (i % 450 === 0) t.player.y = (t.player.y + 1) % 3;
    step(t, {}); t.player.invuln = 0; spots.add(e.x + ',' + e.y);
    hands = Math.max(hands, t.enemies.filter(o => o.anim?.startsWith('hand') && o.hp > 0).length);
    if (t.hazards.some(h => h.draw?.seq === 'pit')) sand = true;
  }
  assert.ok(hands === 2 && sand && spots.size >= 2, JSON.stringify({ hands, sand, spots: [...spots] })); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN3 FlameMan: roams, lines up two panels in front of MegaMan for his flame, candles that light in colours and roll fire', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('FlameMan', 2), seed: 17 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 99999; let flame = false, roll = false, candles = 0;
  assert.equal(e.name, 'FlameMan V3'); assert.equal(e.hp, 1800); assert.equal(e.element, 'fire');
  for (let i = 0; i < 16000; i++) {
    if (i % 450 === 0) t.player.y = (t.player.y + 1) % 3;
    if (i === 3000) for (const o of t.enemies) if (o.anim?.startsWith('candle')) o.hp = 0;
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    for (const h of t.hazards) { if (h.draw?.key === 'bn3flame') flame = true; if (h.draw?.seq === 'fire') roll = true; }
    candles = Math.max(candles, t.enemies.filter(o => o.anim?.startsWith('candle') && o.hp > 0).length);
  }
  for (const st of ['flame', 'settle']) assert.ok(seen.has(st), st);
  assert.ok(flame && roll && candles === 2, JSON.stringify({ flame, roll, candles })); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN3 DrillMan: digs under, rushes down MegaMan\'s row, throws drills, drills burst up under MegaMan\'s area', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('DrillMan', 2), seed: 19 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 99999; let fly = false, up = false;
  assert.equal(e.name, 'DrillMan V3'); assert.equal(e.hp, 1200);
  for (let i = 0; i < 16000; i++) {
    if (i % 450 === 0) t.player.y = (t.player.y + 1) % 3;
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    for (const h of t.hazards) { if (h.draw?.seq === 'drillFly') fly = true; if (h.draw?.seq === 'drillUp') up = true; }
  }
  for (const st of ['dig', 'dash', 'throw', 'towers']) assert.ok(seen.has(st), st);
  assert.ok(fly && up); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN3 Alpha: shield over the core, claw sweeps, head shots and beam, then spear or rocket below half HP', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('Alpha', 0), seed: 23 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 99999; let arm = false, laser = false, rocket = false;
  assert.equal(e.name, 'Alpha'); assert.equal(e.hp, 2000);
  for (let i = 0; i < 3000; i++) { step(t, {}); seen.add(e.state); t.player.invuln = 0; }
  assert.equal(e.hp, 2000); e.mem.shield = 0; e.hp = 900; e.mem.lastHp = 900;
  for (let i = 0; i < 9000; i++) {
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    for (const h of t.hazards) { if (h.draw?.seq === 'swing') arm = true; if (h.draw?.key === 'bn3alphalaser') laser = true; if (h.draw?.key === 'bn3alpharocket') rocket = true; }
  }
  for (const st of ['claws', 'shots', 'beam']) assert.ok(seen.has(st), st);
  assert.ok(seen.has('spear') || seen.has('rocket')); assert.ok(arm && laser); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN3 Punk: moves, punches down his row, Screw Crusher in three modes, smashes in front of MegaMan after 20 rounds', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('Punk', 1), seed: 29 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(), modes = new Set(); t.player.hp = t.player.maxHp = 1e8;
  assert.equal(e.name, 'Punk V2'); assert.equal(e.hp, 1000);
  for (let i = 0; i < 40000; i++) {
    if (i % 300 === 0) t.player.y = (t.player.y + 1) % 3;
    if (i === 20000) e.hp = 400;
    step(t, {}); seen.add(e.state); if (e.state === 'screw') modes.add(e.mem.mode); t.player.invuln = 0;
  }
  for (const st of ['punch', 'screw', 'smash']) assert.ok(seen.has(st), st);
  assert.ok(modes.size >= 2, [...modes].join()); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN3 KingMan: hides behind his pawns and knight; pawns slash and step, the knight jumps on MegaMan, knocked-down pieces come back', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('KingMan', 1), seed: 17 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 1e8; let slash = false, jump = false, moved = false, revived = false;
  assert.equal(e.name, 'KingMan V2'); assert.equal(e.hp, 1000);
  step(t, {}); const pieces = () => t.enemies.filter(o => o.sprite === 'bn3kingpiece' && o.hp > 0);
  assert.equal(pieces().length, 3);
  for (let i = 0; i < 4000; i++) {
    if (i % 400 === 0) t.player.y = (t.player.y + 1) % 3;
    if (i === 100) pieces()[0].hp = 0;
    step(t, {}); t.player.invuln = 0;
    for (const o of pieces()) { if (o.anim === 'pawnSlash') slash = true; if (o.anim === 'knight' && o.z > 5) jump = true; if (e.state === 'settle') moved = true; }
    if (i > 500 && pieces().length === 3) revived = true;
  }
  assert.ok(slash && jump && moved && revived); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN3 MistMan: moves, sends out his mist; the genie rises from it and punches MegaMan beside it; lamp rub', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('MistMan', 0), seed: 13 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 1e8; let mist = false, genie = false;
  assert.equal(e.name, 'MistMan'); assert.equal(e.hp, 1000);
  for (let i = 0; i < 12000; i++) {
    const w = e.mem.wisp; if (w && !w.gone && i % 7 === 0) { t.player.y = w.y; t.player.x = Math.max(0, Math.min(2, w.x - 1)); }
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    for (const h of t.hazards) { if (h.draw?.key === 'bn3mistwisp') mist = true; if (h.draw?.seq === 'punch') genie = true; }
  }
  for (const st of ['sendMist', 'blow', 'rub']) assert.ok(seen.has(st), st);
  assert.ok(mist && genie); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN3 BowlMan: moves, fires pins down three rows, sets standing pins and bowls into them', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('BowlMan', 2), seed: 7 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 1e8; let pinFly = false, ball = false, pins = 0;
  assert.equal(e.name, 'BowlMan V3'); assert.equal(e.hp, 1600);
  for (let i = 0; i < 12000; i++) {
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    for (const h of t.hazards) if (h.draw?.seq === 'ballRoll') ball = true;
    if (t.enemies.some(o => o.anim === 'pinFly' && o.hp > 0)) pinFly = true;
    pins = Math.max(pins, t.enemies.filter(o => o.anim === 'pin' && o.hp > 0).length);
  }
  for (const st of ['shots', 'setPins', 'bowl']) assert.ok(seen.has(st), st);
  assert.ok(pinFly && ball && pins >= 2); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN3 BowlMan: pin shots can be shot down (6 HP on V1, 50 on V2+); a V1 pin shot down arcs a pin at MegaMan', () => {
  for (const v of [0, 1]) {
    const t = createBattle({ mode: 'navi', enemies: naviBattle('BowlMan', v), seed: 5 }); t.phase = 'battle'; t.player.hp = t.player.maxHp = 1e8;
    let pin = null, arc = false;
    for (let i = 0; i < 3000 && !pin; i++) { step(t, {}); t.player.invuln = 0; pin = t.enemies.find(o => o.anim === 'pinFly' && o.hp > 0); }
    assert.ok(pin); assert.equal(pin.hp, v ? 50 : 6);
    pin.hp = 0; step(t, {});
    assert.ok(!t.enemies.includes(pin) && t.effects.some(f => f.kind === 'blast'));
    for (let i = 0; i < 3; i++) { step(t, {}); if (t.hazards.some(h => h.draw?.seq === 'pinFly')) arc = true; }
    assert.equal(arc, !v);
  }
});

test('BN3 DarkMan: warps, casts fire, ice and thunder in turn, summons bats and meteors every third warp', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('DarkMan', 0), seed: 11 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 1e8; const keys = new Set();
  assert.equal(e.name, 'DarkMan'); assert.equal(e.hp, 1400);
  for (let i = 0; i < 12000; i++) { step(t, {}); seen.add(e.state); t.player.invuln = 0; for (const h of t.hazards) if (h.draw) keys.add(h.draw.key + ':' + h.draw.seq); }
  for (const st of ['spell', 'summon']) assert.ok(seen.has(st), st);
  for (const k of ['bn3flame:idle', 'bn3snow:big', 'bn3darkman:orb', 'bn3darkman:bat', 'bn3darkman:orb2']) assert.ok(keys.has(k), k);
  assert.ok(t.player.hp < t.player.maxHp);
});

test('BN3 JapanMan: moves and shoots arrows down his row, jumps in front of MegaMan to spin, thrusts, calls soldiers at half HP', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('JapanMan', 2), seed: 9 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 1e8; let soldier = false;
  assert.equal(e.name, 'JapanMan V3'); assert.equal(e.hp, 2000);
  t.player.x = 1;
  for (let i = 0; i < 20000; i++) {
    if (i % 200 === 0) t.player.y = (t.player.y + 1) % 3;
    if (i === 10000) e.hp = 800;
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    for (const h of t.hazards) if (h.draw?.seq === 'soldierRun') soldier = true;
  }
  for (const st of ['arrow', 'spin', 'thrust', 'soldiers']) assert.ok(seen.has(st), st);
  assert.ok(soldier); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN3 Serenade: guarded; a hit brings the holy shock; waves every second move; the light every 16 rounds, unguarded', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('Serenade', 0), seed: 3 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(); t.player.hp = t.player.maxHp = 1e8; let wave = false, openHit = false;
  assert.equal(e.name, 'Serenade'); assert.equal(e.hp, 2000);
  for (let i = 0; i < 20000; i++) {
    if (i === 300) e.guardHit = true;
    step(t, {}); seen.add(e.state); t.player.invuln = 0;
    if (e.state === 'light' && !e.guard) openHit = true;
    for (const h of t.hazards) if (h.draw?.seq === 'wave') wave = true;
  }
  for (const st of ['shock', 'light']) assert.ok(seen.has(st), st);
  assert.ok(wave && openHit); assert.ok(t.player.hp < t.player.maxHp);
});

test('BN3 Navi chips: FlashMan paralyses the enemy area, BeastMan\'s claws hit 3 ahead, BubbleMan fires 6 + version shots', async () => {
  const { formation, confirmCustom } = await import('../src/battle/engine.mjs');
  const mk = name => { const t = createBattle({ seed: 3, enemies: formation('Mettaur', 0, 1), navi: { player: 'megaman', flags: new Set() } });
    const e = t.enemies[0]; t.enemies = [e]; e.hp = e.maxHp = 5000; e.think = 1e9; e.ai = null; e.x = t.player.x + 3; e.y = t.player.y;
    t.hand = [{ id: 900, name, code: '*' }]; t.picked = [0]; confirmCustom(t); step(t, { b: true }); return { t, e }; };
  { const { t, e } = mk('FlashMan'); let par = false; for (let i = 0; i < 400; i++) { step(t, {}); if (e.paralyzed > 0) par = true; } assert.equal(5000 - e.hp, 50); assert.ok(par); }
  { const { t, e } = mk('BeastMan'); for (let i = 0; i < 400; i++) step(t, {}); assert.ok(5000 - e.hp >= 120); }
  { const { t, e } = mk('BubblMnV2'); for (let i = 0; i < 500; i++) step(t, {}); const { CHIP_DATA } = await import('../src/battle/engine.mjs'); assert.equal(5000 - e.hp, 7 * CHIP_DATA.BubblMnV2.damage); }
});

test('BN3 Navi chips: DesertMan\'s fists fly the rows above and below (↘ + A turns the top one down); PlantMan hits the enemy area 3 times', async () => {
  const { formation, confirmCustom, CHIP_DATA } = await import('../src/battle/engine.mjs');
  const mk = (name, dy) => { const t = createBattle({ seed: 3, enemies: formation('Mettaur', 0, 1), navi: { player: 'megaman', flags: new Set() } });
    const e = t.enemies[0]; t.enemies = [e]; e.hp = e.maxHp = 5000; e.think = 1e9; e.ai = null; t.player.y = 1; e.x = t.player.x + (dy === 0 ? 2 : 3); e.y = 1 + dy;
    t.hand = [{ id: 900, name, code: '*' }]; t.picked = [0]; confirmCustom(t); step(t, { b: true }); return { t, e }; };
  { const { t, e } = mk('DesrtMan', -1); for (let i = 0; i < 400; i++) step(t, {}); assert.equal(5000 - e.hp, CHIP_DATA.DesrtMan.damage); }
  { const { t, e } = mk('DesrtMan', 0); for (let i = 0; i < 400; i++) step(t, { bHeld: true, dirs: ['down', 'right'] }); assert.equal(5000 - e.hp, CHIP_DATA.DesrtMan.damage); }
  { const { t, e } = mk('PlantMan', 1); for (let i = 0; i < 400; i++) step(t, {}); assert.equal(5000 - e.hp, 3 * CHIP_DATA.PlantMan.damage); }
});

test('BN3 Navi chips: FlameMan\'s flame column walks the row (↑ / ↓ steers it); KingMan lands 3 ahead and hits a + shape', async () => {
  const { formation, confirmCustom, CHIP_DATA } = await import('../src/battle/engine.mjs');
  const mk = (name, ex, ey) => { const t = createBattle({ seed: 3, enemies: formation('Mettaur', 0, 1), navi: { player: 'megaman', flags: new Set() } });
    const e = t.enemies[0]; t.enemies = [e]; e.hp = e.maxHp = 5000; e.think = 1e9; e.ai = null; t.player.y = 1; e.x = t.player.x + ex; e.y = ey;
    t.hand = [{ id: 900, name, code: '*' }]; t.picked = [0]; confirmCustom(t); step(t, { b: true }); return { t, e }; };
  { const { t, e } = mk('FlamManV2', 3, 1); for (let i = 0; i < 500; i++) step(t, {}); assert.equal(5000 - e.hp, CHIP_DATA.FlamManV2.damage); }
  { const { t, e } = mk('FlamMan', 4, 0); for (let i = 0; i < 500; i++) step(t, { dirs: ['up'] }); assert.equal(5000 - e.hp, CHIP_DATA.FlamMan.damage); }
  { const { t, e } = mk('KingMan', 3, 2); for (let i = 0; i < 500; i++) step(t, {}); assert.equal(5000 - e.hp, CHIP_DATA.KingMan.damage); }
});

test('BN3 Navi chips: MistMan\'s genie punches each enemy; BowlMan\'s ball hits the row and knocked pins land on enemies', async () => {
  const { formation, confirmCustom, CHIP_DATA } = await import('../src/battle/engine.mjs');
  const mk = (name, ex, ey) => { const t = createBattle({ seed: 3, enemies: formation('Mettaur', 0, 1), navi: { player: 'megaman', flags: new Set() } });
    const e = t.enemies[0]; t.enemies = [e]; e.hp = e.maxHp = 5000; e.think = 1e9; e.ai = null; t.player.y = 1; e.x = t.player.x + ex; e.y = ey;
    t.hand = [{ id: 900, name, code: '*' }]; t.picked = [0]; confirmCustom(t); step(t, { b: true }); return { t, e }; };
  { const { t, e } = mk('MistManV2', 3, 0); for (let i = 0; i < 500; i++) step(t, {}); assert.equal(5000 - e.hp, CHIP_DATA.MistManV2.damage); }
  { const { t, e } = mk('BowlMan', 4, 1); for (let i = 0; i < 600; i++) step(t, {}); assert.equal(5000 - e.hp, CHIP_DATA.BowlMan.damage + 3 * 50); }
});

test('BN3 Navi chips: DrillMan\'s drills run the rows, burst up, then rocks; Punk\'s four moves; DarkMan\'s caves, bats and dark object; JapanMan\'s spear; Serenade needs the dark object', async () => {
  const { formation, confirmCustom, CHIP_DATA } = await import('../src/battle/engine.mjs');
  const mk = (name, ex, ey, o = {}) => { const t = createBattle({ seed: o.seed ?? 3, enemies: formation('Mettaur', 0, 1), navi: { player: 'megaman', flags: new Set() } });
    const e = t.enemies[0]; t.enemies = [e]; e.hp = e.maxHp = 5000; e.think = 1e9; e.ai = null; t.player.y = 1; if (o.px != null) t.player.x = o.px; e.x = t.player.x + ex; e.y = ey; if (o.hp) t.player.hp = o.hp;
    if (o.charged) t.player.charge = 1e4; if (o.dark) t.enemies.push({ id: 999, kind: 'coil', owner: 'player', hp: 1, x: 5, y: 2, darkObj: true, darkOn: true, life: 1e9, stateT: 0x130 });
    t.hand = [{ id: 900, name, code: '*' }]; t.picked = [0]; confirmCustom(t); step(t, { b: true }); return { t, e }; };
  const run = (t, n, inp = () => ({})) => { for (let i = 0; i < n; i++) { step(t, inp(i)); t.player.invuln = 0; } };
  { const { t, e } = mk('DrillMnV2', 3, 1); run(t, 700); const d = 5000 - e.hp; assert.ok(d >= CHIP_DATA.DrillMnV2.damage && d % CHIP_DATA.DrillMnV2.damage === 0, String(d)); }
  { const { t, e } = mk('Punk', 3, 0); run(t, 400); assert.equal(5000 - e.hp, 180); }
  { const { t, e } = mk('Punk', 3, 1, { hp: 10 }); run(t, 400); assert.equal((5000 - e.hp) % 360, 0); }
  { const { t, e } = mk('Punk', 3, 1); run(t, 400, i => ({ a: i < 200, dirs: i < 200 ? ['left'] : [] })); assert.equal(5000 - e.hp, 400); }
  { const { t, e } = mk('Punk', 3, 2, { px: 0, charged: true }); run(t, 400); assert.equal(5000 - e.hp, 400); }
  { const { t, e } = mk('DarkManV2', 3, 2); run(t, 900); const d = 5000 - e.hp; assert.ok(d > 0 && d % 30 === 0, String(d)); assert.ok(t.enemies.some(o => o.darkObj && o.hp > 0)); }
  { const { t, e } = mk('JapanMan', 2, 0); run(t, 600); assert.equal(5000 - e.hp, 3 * 40); }
  { const { t, e } = mk('JapanMan', 2, 1); run(t, 700, i => ({ b: i % 2 === 0, a: i % 2 === 1 })); assert.ok(5000 - e.hp >= 6 * 40, String(5000 - e.hp)); }
  { const { t, e } = mk('Serenade', 3, 1); run(t, 600); assert.equal(5000 - e.hp, 0); }
  { const { t, e } = mk('Serenade', 3, 1, { dark: true }); run(t, 600); const d = 5000 - e.hp; assert.ok(d > 0 && d % 100 === 0 && d < 1600, String(d)); }
});

test('DarkLcns (BN3 program 50): on the command line it lets Serenade through', async () => {
  const { stats, DARKLCNS, cellsOf } = await import('../src/battle/navicust.mjs');
  const part = { id: DARKLCNS[0].id, variant: 0, x: 3, y: 3, rot: 0 };
  assert.equal(cellsOf(part).length, 5);
  assert.ok(stats([part]).flags.has('darkLicense'));
  assert.ok(!stats([{ ...part, y: 0 }]).flags?.has('darkLicense'));
  const { formation, confirmCustom } = await import('../src/battle/engine.mjs');
  const t = createBattle({ seed: 3, enemies: formation('Mettaur', 0, 1), navi: { player: 'megaman', flags: new Set(['darkLicense']) } });
  const e = t.enemies[0]; t.enemies = [e]; e.hp = e.maxHp = 5000; e.think = 1e9; e.ai = null; e.x = 4; e.y = 1;
  t.hand = [{ id: 900, name: 'Serenade', code: '*' }]; t.picked = [0]; confirmCustom(t); step(t, { b: true });
  for (let i = 0; i < 600; i++) { step(t, {}); t.player.invuln = 0; }
  assert.ok(5000 - e.hp > 0);
});

test('BN3-only Navi Customizer programs: stats and battle effects from BN3 code', async () => {
  const { stats, BN3_PARTS } = await import('../src/battle/navicust.mjs');
  const P = n => ({ id: `bn3:${n}`, variant: 0, x: 3, y: 3, rot: 0 });
  assert.equal(BN3_PARTS.length, 13);
  const st = n => stats([P(n)]);
  assert.ok(st('BrakBust').flags.has('breakBuster')); assert.ok(st('BrakChrg').flags.has('breakCharge'));
  assert.equal(st('SetLava').setPanel, 'lava'); assert.equal(st('SetHoly').setPanel, 'holy'); assert.equal(st('Block').bLeft, 'Block');
  assert.ok(st('ShdwShoe').flags.has('shadowShoes')); assert.ok(st('FstGauge').flags.has('fastGauge'));
  assert.equal(stats([{ ...P('Reg+5'), y: 1 }]).reg, 9);
  const m = st('BustrMAX'); assert.deepEqual([m.attack, m.speed, m.charge], [4, 4, 4]);
  const { formation, panelType } = await import('../src/battle/engine.mjs').then(async m => ({ ...m, ...(await import('../src/battle/panels.mjs')) }));
  const b = navi => createBattle({ seed: 3, enemies: formation('Mettaur', 0, 1), navi: { player: 'megaman', flags: new Set(), ...navi } });
  { const t = b({ setPanel: 'ice' }); assert.equal(panelType(t, 0, 0), 'ice'); assert.equal(panelType(t, 5, 2), 'ice'); }
  { const t = b({ setPanel: 'holy' }); assert.equal(panelType(t, 0, 0), 'holy'); assert.equal(panelType(t, 5, 2), 'normal'); }
  { const t = b({ flags: new Set(['fastGauge']) }); t.phase = 'battle'; const g0 = t.gauge; step(t, {}); assert.equal(t.gauge - g0, 2); }
  { const t = b({ bLeft: 'Block' }); t.phase = 'battle'; for (let i = 0; i < 20; i++) step(t, { a: true }); step(t, { a: true, dir: 'left' }); assert.equal(t.player.state, 'guard'); for (let i = 0; i < 25; i++) step(t, {}); assert.notEqual(t.player.state, 'guard'); }
});
