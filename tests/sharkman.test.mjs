// SharkMan's attack cycle (0.474.0): the cutter turn, the hit panel while racing, one-hit decoys, the leap that isn't repeated.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, step, naviBattle, hitEnemyForTest as hit } from '../src/battle/engine.mjs';
import { sideAt, setPanel } from '../src/battle/panels.mjs';

const mk = (v, seed) => { const s = createBattle({ seed, intro: false, folder: Array.from({ length: 30 }, () => ['Cannon', 'A']), mode: 'navi', enemies: naviBattle('SharkMan', v), rules: { noCustom: true } }); s.phase = 'battle'; return s; };
const fins = s => s.enemies.filter(e => e.hp > 0 && (e.sprite === 'bn1sharkman' || e.family === 'SharkMan'));
const decoys = s => fins(s).filter(f => f.kind === 'coil');
const chip = (s, e, d = 10) => { s.srcChip = 'Cannon'; hit(s, e, d, { chip: true, element: 'none' }); };
const tick = (s, y = 1) => { s.player.hp = 9999; s.player.invuln = 0; s.player.x = 1; s.player.y = y; step(s, {}); };
function until(s, f, y, n = 6000) { for (let i = 0; i < n; i++) { if (f()) return true; tick(s, typeof y === 'function' ? y() : y); } return false; }

for (const v of [0, 1, 2]) {
  test(`SharkMan V${v + 1}: a chip hit during his cutter, before or past the middle, gives the turn back and brings him home`, () => {
    for (const past of [false, true]) for (let seed = 1; seed <= 8; seed++) {
      const s = mk(v, seed), e = s.enemies[0];
      assert.ok(until(s, () => e.state === 'cut' && e.anim === 'cutter' && (past ? e.x <= 2 : e.x === 3), 1));
      const home = [...e.racing]; assert.equal(e.x, Math.max(0, Math.round(e.drawX))); chip(s, e); assert.ok(e.flinchT > 0);
      assert.ok(until(s, () => e.state === 'back', 1, 60)); assert.deepEqual([e.x, e.y], home); assert.equal(e.racing, null);
      let cuts = 0; for (let i = 0; i < 1500; i++) { tick(s, (i >> 6) % 3); if (e.state === 'bob') assert.equal(sideAt(s, e.x, e.y), 'e'); if (fins(s).some(f => f.state === 'cut')) cuts++; }
      assert.ok(cuts > 0, 'a fin cuts again');
    }
  });
  test(`SharkMan V${v + 1}: decoys move and cut; one hit breaks a cutting one for good, and the others go on cutting`, () => {
    for (let seed = 1; seed <= 6; seed++) {
      const s = mk(v, seed), e = s.enemies[0]; tick(s); assert.equal(decoys(s).length, 2);
      assert.ok(until(s, () => decoys(s).some(f => f.state === 'cut' && f.anim === 'cutter' && f.x < f.racing[0]), () => { const d = decoys(s).find(f => f.state === 'bob' && f.y !== e.y); return fins(s).some(f => f.state === 'cut') ? s.player.y : d ? d.y : (e.y + 1) % 3; }));
      const f = decoys(s).find(q => q.state === 'cut'); hit(s, f, 1, { fx: 'buster' }); tick(s); assert.equal(decoys(s).length, 1);
      let cuts = 0, leaps = 0, prev = ''; for (let i = 0; i < 4000; i++) { if (i % 900 === 100) hit(s, e, 1, { fx: 'buster' }); tick(s, (i >> 6) % 3); if (fins(s).some(q => q.state === 'cut')) cuts++; if (e.anim === 'rise' && prev !== 'rise') leaps++; prev = e.anim; assert.ok(decoys(s).length <= 1); }
      assert.ok(cuts > 0 && leaps >= 3);
    }
  });
  test(`SharkMan V${v + 1}: hits while he is up don't make him leap again; a flinch there still ends in the dive and the shuffle`, () => {
    for (const how of ['buster', 'chip']) for (let seed = 1; seed <= 6; seed++) {
      const s = mk(v, seed), e = s.enemies[0]; tick(s); hit(s, e, 1, { fx: 'buster' }); assert.ok(until(s, () => e.state === 'leap' && e.stateT === 80, 1));
      how === 'chip' ? chip(s, e) : hit(s, e, 1, { fx: 'buster' });
      let dive = 0, shuffled = 0, rise = 0, prev = e.anim; for (let i = 0; i < 700; i++) { tick(s, (i >> 6) % 3); if (e.anim !== prev) { if (e.anim === 'dive') dive++; if (prev === 'dive' && e.anim === 'appear') shuffled++; if (e.anim === 'rise') rise++; prev = e.anim; } }
      assert.deepEqual([dive, shuffled, rise], [1, 1, 0]); assert.deepEqual(fins(s).map(f => f.state).filter(q => !['bob', 'cut'].includes(q)), []);
    }
  });
}

test('SharkMan: a racing fin is hit where it is drawn, not on the panel it left; MegaMan can step onto it; panels don\'t act on it', () => {
  const s = mk(0, 3), e = s.enemies[0]; setPanel(s, 2, 1, 'poison');
  assert.ok(until(s, () => e.state === 'cut' && e.x === 2, 1)); const hp = e.hp, home = e.racing[0];
  assert.ok(!s.enemies.some(q => q === e && q.x === home)); for (let i = 0; i < 4; i++) tick(s); assert.equal(e.hp, hp, 'no poison on the way');
  s.player.x = 0; s.player.y = 1; s.player.state = 'idle'; hit(s, e, 5, { fx: 'buster' }); assert.equal(e.hp, hp - 5, 'and it can be hurt');
});

test('SharkMan: beating the real one ends the battle with the decoys still up; a column taken by AreaGrab never gets a fin', () => {
  const s = mk(0, 5), e = s.enemies[0]; tick(s); hit(s, e, 9999, { fx: 'buster' }); for (let i = 0; i < 200 && s.phase === 'battle'; i++) step(s, {}); assert.equal(s.phase, 'win');
  for (let seed = 1; seed <= 20; seed++) { const t = mk(0, seed), r = t.enemies[0]; tick(t); hit(t, r, 1, { fx: 'buster' }); assert.ok(until(t, () => r.state === 'leap', 1)); for (let y = 0; y < 3; y++) t.panels[y][3].side = 'p';
    assert.ok(until(t, () => r.anim === 'appear', 1)); for (const f of fins(t)) assert.equal(sideAt(t, f.x, f.y), 'e'); assert.equal(new Set(fins(t).map(f => f.x + ',' + f.y)).size, 3); }
});
