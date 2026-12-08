import assert from 'node:assert/strict';
import { test } from 'node:test';
import { autoFill } from '../src/battle/autofill.mjs';
import { stats, LAYOUTS, programOf, CROSSES } from '../src/battle/navicust.mjs';

const check = (n, r) => { const s = stats(r.parts, LAYOUTS[2], r.parts2, n.player); assert.ok(s.bugs.every(b => b === 0), 'no bugs'); assert.ok(!s.formError, 'runs'); return s; };
test('Auto Fill: bug-free boards with more HP, Attack and abilities than empty', () => {
  const n = { parts: [], parts2: [], player: 'megaman' }, r = autoFill(n, { rounds: 10 }), s = check(n, r);
  assert.ok(s.hpPlus >= 500 && s.attack >= 2 && s.flags.size >= 1, JSON.stringify({ hp: s.hpPlus, a: s.attack, f: [...s.flags] }));
  assert.deepEqual(n.parts, []); // the save isn't changed
});
test('Auto Fill keeps a form part and adds a Link Navi’s own programs', () => {
  const C = CROSSES[0], n = { parts: [{ id: C.id, variant: 0, x: 3, y: 3, rot: 0 }], parts2: [], player: 'megaman' };
  const r = autoFill(n, { rounds: 5 }); check(n, r);
  assert.ok(r.parts.some(q => q.id === C.id && q.x === 3 && q.y === 3), 'the Cross stays put');
  const h = { parts: [], parts2: [], player: 'GyroMan' }, rh = autoFill(h, { rounds: 5 }), sh = check(h, rh);
  assert.ok(sh.flags.has('floatShoes') && sh.flags.has('airShoes'));
});
