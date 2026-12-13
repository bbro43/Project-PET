import { test } from 'node:test';
import assert from 'node:assert/strict';
import { karmaAfter, karmaBand, settleDark } from '../src/battle/karma.mjs';
import { panelType } from '../src/battle/panels.mjs';
import { createBattle, step, confirmCustom, formation } from '../src/battle/engine.mjs';
function arena(ex, ey) {
  const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi: { flags: new Set() } }); confirmCustom(s);
  const p = s.player, e = s.enemies[0]; p.x = 1; p.y = 1; p.invuln = 1e9; s.enemies = [e]; e.hp = 1000; e.ai = null; e.think = 1e9; e.paralyzed = 1e9; e.x = ex; e.y = ey; return s;
}
function use(s, name) { s.queue = [{ id: 990, name, code: '*' }]; step(s, { b: true }); for (let i = 0; i < 120; i++) step(s, {}); }

test('karma bands (BN4 0x800C052): 1000 Good, 500 Neutral, 470 Slightly Evil, below Evil', () => {
  assert.deepEqual([1000, 999, 500, 499, 470, 469, 0].map(karmaBand), ['good', 'neutral', 'neutral', 'slight', 'slight', 'evil', 'evil']);
});
test('karma after a battle (BN4 0x800F5BC)', () => {
  assert.equal(karmaAfter(500, { darkChip: true }), 480);
  assert.equal(karmaAfter(1000, { darkSoul: true }), 480);
  assert.equal(karmaAfter(480, { darkChip: true }), 476);
  assert.equal(karmaAfter(480, { darkSoul: true }), 470);
  assert.equal(karmaAfter(400, { darkChip: true }), 399);
  assert.equal(karmaAfter(0, { darkChip: true }), 0);
  assert.equal(karmaAfter(400), 401); assert.equal(karmaAfter(499), 500);
  assert.equal(karmaAfter(500), 500); assert.equal(karmaAfter(299), 299); // without the Patch Card stats it doesn't rise there
});
test('using a BN4 Dark Chip marks the battle', () => {
  const s = arena(4, 1); assert.ok(!s.darkChip); use(s, 'DarkBomb'); assert.equal(s.darkChip, true);
  const t = arena(4, 1); use(t, 'Cannon'); assert.ok(!t.darkChip);
});
test('DarkNeo forms only with Evil karma', async () => {
  const { programAdvance } = await import('../src/battle/engine.mjs');
  const pa = (k) => programAdvance([{ name: 'DrkLine', code: '*' }, { name: 'BugChain', code: '*' }, { name: 'Bass', code: 'X' }], k).map(c => c.name);
  assert.deepEqual(pa(500), ['DrkLine', 'BugChain', 'Bass']); assert.deepEqual(pa(470), ['DrkLine', 'BugChain', 'Bass']);
  assert.deepEqual(pa(469), ['DarkNeo']);
});
test('DarkNeo: 9 shots through the rows (ahead, above, below ×3) and Darkness Overload on the back two columns', () => {
  const s = arena(3, 1); s.karma = 400; const e = s.enemies[0];
  const b = { ...e, id: e.id + 50, x: 5, y: 0, hp: 5000 }; const c = { ...e, id: e.id + 60, x: 4, y: 2, hp: 5000 }; s.enemies.push(b, c); e.hp = 5000;
  s.queue = [{ id: 990, name: 'DarkNeo', code: '*' }]; step(s, { b: true }); for (let i = 0; i < 700; i++) step(s, {});
  assert.deepEqual([5000 - e.hp, 5000 - b.hp, 5000 - c.hp], [750, 1000, 1000]);
});
test('Good-only and Evil-only BN4 chips fizzle on the wrong side of 470', () => {
  let s = arena(1 + 1, 1); s.karma = 400; use(s, 'GutPnch1'); assert.equal(1000 - s.enemies[0].hp, 0);
  s = arena(2, 1); s.karma = 500; use(s, 'GutPnch1'); assert.ok(1000 - s.enemies[0].hp > 0);
  s = arena(4, 0); s.karma = 500; use(s, 'Hole'); assert.equal(panelType(s, 2, 1), 'normal');
});
test('dark slots: two Dark Chips after the hand when Worried or Evil, only with each other, gone after the turn', async () => {
  const { setKarma, canPick, bn4EmotionCode } = await import('../src/battle/engine.mjs');
  const s = createBattle({ seed: 3, enemies: formation('Mettaur', 0, 1), navi: { flags: new Set() } });
  setKarma(s, 400); assert.equal(bn4EmotionCode(s), 'evil');
  const dark = s.hand.map((c, i) => c.darkSlot ? i : -1).filter(i => i >= 0); assert.equal(dark.length, 2);
  assert.notEqual(s.hand[dark[0]].name, s.hand[dark[1]].name);
  s.picked = [0]; assert.equal(canPick(s, dark[0]), false); s.picked = [dark[0]]; assert.equal(canPick(s, dark[1]), true);
  confirmCustom(s); assert.ok(!s.hand.some(c => c.darkSlot));
  const t = createBattle({ seed: 3, enemies: formation('Mettaur', 0, 1), navi: { flags: new Set() } }); setKarma(t, 600); assert.ok(!t.hand.some(c => c.darkSlot));
  t.bn4emo.value = 0x40; assert.equal(bn4EmotionCode(t), 'worried');
});
test('Dark Soul: Evil MegaMan survives his first deletion at 1 HP and is driven', async () => {
  const { setKarma, hitPlayer } = await import('../src/battle/engine.mjs');
  const s = arena(4, 1); setKarma(s, 400, { Cannon: 5 }); s.player.invuln = 0; hitPlayer(s, 9999);
  assert.equal(s.player.hp, 1); assert.equal(s.darkSoul, true);
  for (let i = 0; i < 600; i++) step(s, {}); assert.ok(s.player.hp >= 1);
  s.player.invuln = 0; hitPlayer(s, 9999); assert.equal(s.player.hp, 0);
  const t = arena(4, 1); setKarma(t, 600); t.player.invuln = 0; hitPlayer(t, 9999); assert.equal(t.player.hp, 0);
});
test('max HP loss after a dark battle (BN4 0x800F6C4), capped at 499', () => {
  assert.deepEqual(settleDark({ value: 500, hpLost: 0, chips: {} }, { darkChip: true }), { value: 480, hpLost: 1, chips: {} });
  assert.equal(settleDark({ value: 500, hpLost: 499, chips: {} }, { darkChip: true }).hpLost, 499);
  assert.equal(settleDark({ value: 400, hpLost: 3, chips: {} }).hpLost, 3);
});
test('DrkStage: holes on MegaMan\'s free panels, poison on the enemy\'s', () => {
  const s = arena(4, 1); use(s, 'DrkStage', 200);
  assert.equal(panelType(s, 0, 0), 'broken'); assert.equal(panelType(s, 1, 1), 'normal'); assert.equal(panelType(s, 5, 2), 'poison'); assert.equal(panelType(s, 4, 1), 'normal');
});
test('Dark Chip bugs once the custom screen closes (BN4 0x801EAF4)', async () => {
  const { setKarma } = await import('../src/battle/engine.mjs');
  const mk = name => { const s = createBattle({ seed: 3, enemies: formation('Mettaur', 0, 1), navi: { flags: new Set(), attack: 3, custom: 5 } }); setKarma(s, 400); s.hand = [{ id: 1, name, code: '*', darkSlot: true }]; s.picked = [0]; confirmCustom(s); return s; };
  let s = mk('DrkCanon'); assert.equal(s.navi.attack, 0); assert.equal(s.bn4emo.value, 0);
  s = mk('DrkSword'); assert.equal(s.darkBug.move, 'right');
  s = mk('DarkBomb'); assert.equal(s.darkBug.move, 'left');
  s = mk('DrkVulcn'); assert.equal(s.player.confused, 720);
  s = mk('DrkStage'); assert.equal(s.navi.custom, 4);
  s = mk('DrkRecov'); assert.deepEqual([s.darkBug.drain.n, s.darkBug.customDrain.n], [10, 6]);
  s.player.hp = 50; s.queue = []; for (let i = 0; i < 100; i++) step(s, {}); assert.ok(s.player.hp < 50 && s.player.hp >= 40);
});
test('Dark Soul pool (BN4 0x800EFA8): 16 standard chips weighted 4,4,2,2,1…, 5 Mega, 1 Giga, 1 PA, blacklist out', async () => {
  const { setKarma, hitPlayer } = await import('../src/battle/engine.mjs');
  const s = arena(4, 1); setKarma(s, 400, { Cannon: 9, Sword: 8, MiniBomb: 7, AirShot: 6, 'Atk+10': 50, GutsMan: 3, RedSun: 2, HeatSprd: 1 });
  s.player.invuln = 0; hitPlayer(s, 9999); step(s, {});
  const pool = s.darkSoulMode.pool, n = x => pool.filter(c => c === x).length;
  assert.deepEqual([n('Cannon'), n('Sword'), n('MiniBomb'), n('AirShot'), n('Atk+10'), n('GutsMan'), n('RedSun'), n('HeatSprd')], [4, 4, 2, 2, 0, 1, 1, 1]);
});
test('BlakBarr on a holy panel takes half (BN4 0x8012E84)', async () => {
  const { hitPlayer } = await import('../src/battle/engine.mjs');
  const { setPanel } = await import('../src/battle/panels.mjs');
  const s = arena(4, 1); s.karma = 400; use(s, 'BlakBarr'); setPanel(s, 1, 1, 'holy'); s.player.invuln = 0; hitPlayer(s, 41); assert.equal(s.player.barrier, 150 - 21);
});
test('DrkCanon flower charge shot: 0 damage, one burst on the panel ahead (BN4 0x800CFEC)', async () => {
  const { setKarma } = await import('../src/battle/engine.mjs');
  const s = createBattle({ seed: 3, enemies: formation('Mettaur', 0, 1), navi: { flags: new Set(), custom: 5 } }); setKarma(s, 400);
  s.hand = [{ id: 1, name: 'DrkCanon', code: '*', darkSlot: true }]; s.picked = [0]; confirmCustom(s); s.queue = [];
  const e = s.enemies[0]; e.y = (s.player.y + 1) % 3;
  for (let i = 0; i < 200 && s.player.charge < s.chargeTime; i++) step(s, { a: true });
  s.player.x = 2; e.x = 3; e.y = s.player.y; const hp = e.hp; step(s, {});
  assert.ok(s.effects.some(f => f.key === 'bn4flowerburst')); for (let i = 0; i < 40; i++) step(s, {}); assert.equal(e.hp, hp);
});
test('Dark Soul never counts chips without ChipData +0xE bit 4 (BN4 0x800EC68)', async () => {
  const { setKarma, hitPlayer } = await import('../src/battle/engine.mjs');
  const s = arena(4, 1); setKarma(s, 400, { Cannon: 3, GigaCan3: 9, MagShok1: 9 }); s.enemies[0].hp = s.enemies[0].maxHp = 1e6;
  s.player.invuln = 0; hitPlayer(s, 9999); step(s, {});
  assert.deepEqual([...new Set(s.darkSoulMode.pool)], ['Cannon']);
});
test('Dark Soul panel rules: stolen panels → a grab chip; move first before a +9 bit 1 chip (BN4 0x800E548)', async () => {
  const { setKarma, hitPlayer } = await import('../src/battle/engine.mjs');
  const s = arena(4, 1); setKarma(s, 400, { Cannon: 9, AreaGrab: 1 }); s.enemies[0].hp = s.enemies[0].maxHp = 1e6;
  s.player.invuln = 0; hitPlayer(s, 9999);
  for (let y = 0; y < 3; y++) s.panels[y][2].side = 'e';
  let used = false; const q = s.queue;
  for (let i = 0; i < 60 * 30 && !used; i++) { step(s, {}); used = s.darkSoulMode.stolenT === 0 && s.darkSoulMode.pool.at(-1) === 'AreaGrab'; }
  assert.ok(used, 'AreaGrab used once 3 stolen panels lasted ~17 s');
  const t = arena(4, 1); setKarma(t, 400, { Barrier: 9 }); t.enemies[0].hp = t.enemies[0].maxHp = 1e6;
  t.player.invuln = 0; hitPlayer(t, 9999); let moved = false;
  for (let i = 0; i < 600 && !moved; i++) { step(t, {}); moved = !!t.darkSoulMode.goto; }
  assert.ok(moved);
});
test('combo recording (BN4 0x800ECFE / 0x800ED46): same panel, within 30 frames, offset to the hit enemy; merge 0x800EFA8', async () => {
  const { closeCombo } = await import('../src/battle/engine.mjs');
  const { mergeCombos } = await import('../src/battle/karma.mjs');
  const s = arena(4, 1); s.enemies[0].hp = 9000;
  use(s, 'Cannon'); assert.equal(s.comboRec.ids.length, 0); // 120 frames passed: the chain of one closed, nothing kept
  s.queue = [{ id: 1, name: 'Cannon', code: '*' }, { id: 2, name: 'AirShot', code: '*' }];
  step(s, { b: true }); for (let i = 0; i < 60 && s.player.state !== 'idle'; i++) step(s, {}); step(s, { b: true });
  for (let i = 0; i < 60; i++) step(s, {}); closeCombo(s);
  assert.deepEqual(s.combos, [{ dx: -3, dy: 0, ids: ['Cannon', 'AirShot'] }]);
  const m = mergeCombos([{ dx: -3, dy: 0, ids: ['Cannon', 'AirShot'], score: 10 }, { dx: 0, dy: 0, ids: ['A', 'B'], score: 1 }], s.combos);
  assert.deepEqual(m.map(c => c.score), [14, 1]);
  assert.equal(mergeCombos([], [{ dx: 1, dy: 0, ids: ['A', 'B'] }])[0].score, 10);
});
test('Dark Soul plays a recorded combo: moves beside the target, then each chip', async () => {
  const { setKarma, hitPlayer } = await import('../src/battle/engine.mjs');
  const s = arena(4, 1); setKarma(s, 400, {}, [{ dx: -3, dy: 0, ids: ['Cannon', 'AirShot'], score: 10 }]); s.enemies[0].hp = s.enemies[0].maxHp = 1e6;
  s.player.invuln = 0; s.player.x = 0; s.player.y = 2; hitPlayer(s, 9999);
  const used = []; for (let i = 0; i < 1200 && used.length < 2; i++) { const q = s.queue[0]?.name; step(s, {}); if (q && s.queue[0]?.name !== q && s.darkSoulMode.comboQ) used.push(q); }
  assert.ok(s.darkSoulMode.pool.some(c => c.combo));
});
test('Dark Soul in a form and for a Link Navi (owner, 7 Dec 2026)', async () => {
  const { setKarma, hitPlayer } = await import('../src/battle/engine.mjs');
  for (const navi of [{ flags: new Set(), cross: 'HeatCross' }, { flags: new Set(), player: 'HeatMan' }, { flags: new Set(), player: 'normal', cross: 'HeatColor' }]) {
    const s = createBattle({ seed: 7, enemies: formation('Mettaur', 0, 1), navi }); confirmCustom(s); setKarma(s, 400);
    s.player.invuln = 0; hitPlayer(s, 9999); assert.ok(s.darkSoulMode, JSON.stringify(navi.cross || navi.player));
    for (let i = 0; i < 600; i++) step(s, {});
  }
});
test('DarkNeo leaves a dark hole on MegaMan\'s panel for the rest of the battle (0x8009DC4 type 0xB)', () => {
  const s = arena(4, 1); s.karma = 400; s.player.x = 1; s.enemies[0].hp = 9000;
  s.queue = [{ id: 990, name: 'DarkNeo', code: '*' }]; step(s, { b: true }); for (let i = 0; i < 300; i++) step(s, {});
  assert.equal(panelType(s, 1, 1), 'darkhole'); for (let i = 0; i < 900; i++) step(s, {}); assert.equal(panelType(s, 1, 1), 'darkhole');
});
test('Beast Over (owner rule): a Beast form survives its first deletion at 1 HP, goes Beast Over (TF 0x17 / 0x18) and is driven', async () => {
  const { hitPlayer } = await import('../src/battle/engine.mjs');
  for (const [cross, tf] of [['GregarBeast', 0x17], ['HeatBeast', 0x17], ['SpoutBeast', 0x18]]) {
    const s = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross, flags: new Set() } }); confirmCustom(s);
    s.player.invuln = 0; hitPlayer(s, 9999);
    assert.equal(s.player.hp, 1, cross); assert.equal(s.form.tf, tf); assert.equal(s.form.element, null); assert.equal(s.form.a, null);
    assert.equal(s.darkSoul, true); assert.ok(s.darkSoulMode);
    for (let i = 0; i < 300; i++) step(s, {});
    s.player.invuln = 0; hitPlayer(s, 9999); assert.equal(s.player.hp, 0); // once a battle
  }
  const t = createBattle({ seed: 2, enemies: formation('Mettaur', 0, 1), navi: { cross: 'HeatCross', flags: new Set() } }); confirmCustom(t);
  t.player.invuln = 0; hitPlayer(t, 9999); assert.equal(t.player.hp, 0); // not in a Cross
});
