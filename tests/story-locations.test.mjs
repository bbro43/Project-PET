// Human World places (data/story/locations.mjs, tools/build_locations.mjs): logical IDs independent of the games, the
// largest compatible version chosen, doors wired across games, and packages that use places get those doors.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LOCATIONS } from '../data/story/locations.mjs';
import { validatePackage, compilePackage } from '../src/story/package.mjs';
import { engineCatalog } from '../src/story/catalog.mjs';

const REG = JSON.parse(readFileSync(new URL('../documentation/story/locations.json', import.meta.url))).locations;
test('the largest-version rule: ACDC Town is BN1–3\'s (BN3 on the tie), the school is BN1\'s whole, BN6\'s doorless maps never win', () => {
  assert.equal(LOCATIONS['acdc.town'].map, 'rom:bn3/human/0/0');
  assert.equal(LOCATIONS['acdc.lan_room'].map, 'rom:bn3/human/0/3');
  assert.equal(LOCATIONS['acdc.yai_grounds'].map, 'rom:bn2/human/0/10');
  assert.equal(LOCATIONS['acdc.higsby_shop'].map, 'rom:bn5/human/0/6');
  assert.equal(LOCATIONS['acdc.school.hall_1f'].map, 'rom:bn1/human/0/9');
  assert.equal(REG['acdc.town'].versions.bn6.doors, false, "BN6's ACDC Town has no doors of its own");
  assert.ok(REG['acdc.school.office'].excluded, 'a BN3-only school room is left out when the school is BN1\'s');
  for (const [id, r] of Object.entries(REG)) if (!r.excluded) { const best = Math.max(...Object.values(r.versions).filter(v => v.doors).map(v => v.walkable)); if (!r.cluster) assert.ok(r.walkable >= best * 0.98, `${id} is within 2% of the largest`); }
});

test('every door leads to a place with an arrival spot, and every place you can enter has a door back', () => {
  for (const [id, P] of Object.entries(LOCATIONS)) for (const [t, X] of Object.entries(P.exits)) {
    if (!X.to) continue;
    assert.ok(LOCATIONS[X.to], `${id} t${t} → ${X.to}`); assert.ok(LOCATIONS[X.to].spawns[X.spawn], `${X.to} has ${X.spawn}`);
    assert.ok(Object.values(LOCATIONS[X.to].exits).some(Y => Y.to === id), `${X.to} has a door back to ${id}`);
  }
});

test('a package that uses places gets their doors between its own areas, across games; doors to places it has no area for stay closed', () => {
  const ids = Object.keys(LOCATIONS).filter(k => k.startsWith('acdc.')), area = id => 'a.' + id.replace(/\./g, '-');
  const records = { area: Object.fromEntries(ids.map(id => [area(id), { location: id, $file: 'maps/a.json' }])), flag: { T: {} }, objective: { 'o.x': { text: 'x' } } };
  const P = { manifest: { format: 'pet.story.package', formatVersion: 1, id: 'test.places', type: 'campaign', title: 'places', version: '1.0.0', engine: '>=1.0.0 <2.0.0', saveSchema: 1, files: {} },
    campaign: { id: 'test.places', start: { area: area('acdc.lan_room'), spawn: 'from:acdc.lan_house', objective: 'o.x' } }, records, files: new Map(), errors: [] };
  const V = validatePackage(P, engineCatalog()); assert.deepEqual(V.errors, []);
  const C = compilePackage(P), town = C.areas[area('acdc.town')];
  assert.deepEqual(town.source, { game: 'bn3', group: 0, map: 0 });
  assert.deepEqual(town.exits[5], { to: area('acdc.yai_grounds'), spawn: 'from:acdc.town' }, 'BN3 town → BN2 Yai grounds');
  assert.deepEqual(C.areas[area('acdc.yai_grounds')].spawns['from:acdc.town'], { x: -184, y: 22, z: 0, dir: 1 }, "arrival at BN2's own gate");
  assert.deepEqual(C.areas[area('acdc.yai_grounds')].source, { game: 'bn2', group: 0, map: 10 });
  assert.deepEqual(town.exits[1], { to: area('acdc.school_yard'), spawn: 'from:acdc.town' }, 'BN3 town → BN1 schoolyard');
  // without the grounds area, the town's door has nowhere to go and stays closed
  delete records.area[area('acdc.yai_grounds')];
  const C2 = compilePackage(P); assert.equal(C2.areas[area('acdc.town')].exits[5].to, undefined);
  // the validator refuses an unknown place and two areas on one place
  records.area['a.bad'] = { location: 'acdc.moon_base', $file: 'maps/a.json' }; records.area['a.dup'] = { location: 'acdc.town', $file: 'maps/a.json' };
  const V2 = validatePackage(P, engineCatalog()); assert.ok(V2.errors.some(e => /acdc.moon_base isn't a Human World place/.test(e))); assert.ok(V2.errors.some(e => /already area/.test(e)));
});
