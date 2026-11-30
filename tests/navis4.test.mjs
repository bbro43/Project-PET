import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, step, naviBattle } from '../src/battle/engine.mjs';

test('BN4 Roll: moves, lines up for arrows or a warp strike, and summons her version\'s viruses', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('Roll', 2), seed: 6 }); t.phase = 'battle';
  const e = t.enemies[0]; const seen = new Set(), summoned = new Set(); t.player.hp = t.player.maxHp = 99999;
  for (let i = 0; i < 12000; i++) {
    if (i % 400 === 0) t.player.y = (t.player.y + 1) % 3;
    step(t, {}); seen.add(e.state); t.player.invuln = 0; t.player.paralyzed = 0;
    for (const o of t.enemies) if (o !== e && o.hp > 0) summoned.add(o.name);
    if (i % 900 === 0) for (const o of t.enemies) if (o !== e) o.hp = 0; // free her slots
  }
  for (const st of ['moved', 'arrow', 'strike', 'summon']) assert.ok(seen.has(st), st);
  for (const n of ['Mettaur2', 'Silly', 'Hellody']) assert.ok(summoned.has(n), n);
  assert.equal(e.name, 'Roll V3');
  assert.ok(t.player.hp < t.player.maxHp);
});

test('BN4 Roll summons BN4 Mettaurs (own AI, sprite and wave)', () => {
  const t = createBattle({ mode: 'navi', enemies: naviBattle('Roll', 0), seed: 6 }); t.phase = 'battle';
  const e = t.enemies[0]; t.player.hp = t.player.maxHp = 99999; let wave = false, mett = null;
  for (let i = 0; i < 9000; i++) {
    step(t, {}); t.player.invuln = 0;
    mett ||= t.enemies.find(o => o.family === 'Mettaur4');
    if (t.hazards.some(h => h.kind === 'wave' && h.key === 'bn4shockwave' && h.step === 25)) wave = true;
  }
  assert.ok(mett && mett.sprite === 'bn4mettaur' && mett.name === 'Mettaur' && mett.hp <= 40); assert.ok(wave);
});
