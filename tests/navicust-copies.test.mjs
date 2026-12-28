// Story Mode can own two of the same Navi Customizer program (HP+50 from Chapter 1 and Chapter 5): each copy can be placed once and counts.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({}), set: () => true }) }) };
const { createNaviCustUI } = await import('../src/ui/navicust.mjs');
const { stats } = await import('../src/battle/navicust.mjs');

function board(owned) { // place as many HP+50 as the list still offers, by the pad and A
  const navi = { parts: [], parts2: [], compressed: [], player: 'megaman' }, ui = createNaviCustUI({ getBank: () => null, navi, onExit() {}, owned });
  let n = 0; for (; n < 4; n++) { const was = navi.parts.length; ui.input('a'); // take it, then try every square until it fits
    for (let i = 0; i < 9; i++) { ui.input('up'); ui.input('left'); }
    out: for (let y = 0; y < 9; y++) { for (let x = 0; x < 9; x++) { ui.input('a'); if (navi.parts.length > was) break out; ui.input('a'); ui.input('right'); } for (let i = 0; i < 9; i++) ui.input('left'); ui.input('down'); }
    if (navi.parts.length === was) break; }
  return { n, navi };
}
test('two owned copies of HP+50 both go on the board and give 100 HP; a third does not exist', () => {
  const { n, navi } = board(() => ({ '41.0': 2 })); assert.equal(n, 2); assert.ok(navi.parts.every(p => p.id === 41)); assert.equal(stats(navi.parts, undefined, []).hpPlus, 100);
});
test('one owned copy is placed once', () => { assert.equal(board(() => ({ '41.0': 1 })).n, 1); });
