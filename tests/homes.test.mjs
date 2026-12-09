import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOMES, HOME_PRICE, homeBlocks, offerHome, blockAt, homeAt } from '../src/ui/homes.mjs';
test('homepages: two per area, each its own unused computer', () => {
  const areas = new Set(HOMES.map(h => h.area));
  assert.equal(areas.size, 14);
  for (const a of areas) assert.deepEqual(HOMES.filter(h => h.area === a).map(h => h.size).sort(), ['large', 'small']);
  assert.equal(new Set(HOMES.map(h => h.home)).size, HOMES.length);
  assert.ok(homeAt('bn6', 0x8C, 0));
});
test('a homepage block: buy it with Zenny', () => {
  const h = HOMES[0], [game, rest] = h.at.split(':'), [g, m] = rest.split('-');
  const w = { zenny: 100, homes: new Set(), x: h.x + 10, y: h.y };
  w.blocks = homeBlocks(w, game, parseInt(g, 16), +m); assert.equal(w.blocks.length >= 1, true);
  const b = blockAt(w); assert.ok(b);
  offerHome(w, b); w.msg.ask.yes(); assert.equal(w.homes.has(h.id), false); assert.match(w.msg.pages[0][0], /Not enough/);
  w.zenny = 5000; offerHome(w, b, () => (w.saved = true)); w.msg.ask.yes();
  assert.equal(w.homes.has(h.id), true); assert.equal(w.zenny, 5000 - HOME_PRICE[h.size]); assert.equal(w.saved, true);
  assert.equal(homeBlocks(w, game, parseInt(g, 16), +m).some(x => x.home.id === h.id), false);
});
