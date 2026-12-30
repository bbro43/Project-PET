// Story engine 1.16 (27 Dec 2026): story gateways between Nets, onLink, and naviEvents that span several Nets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, cpSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readPackageZip, parsePackage, validatePackage, compilePackage, ENGINE_API, CAPABILITIES } from '../src/story/package.mjs';
import { engineCatalog } from '../src/story/catalog.mjs';

async function build({ net = {}, far = {}, naviEvents }) {
  const dir = mkdtempSync(join(tmpdir(), 'pet-0471-')), src = join(dir, 'src'), zip = join(dir, 'demo.zip');
  cpSync('examples/story-demo', src, { recursive: true });
  const edit = (p, f) => { const x = JSON.parse(readFileSync(join(src, p), 'utf8')); f(x); writeFileSync(join(src, p), JSON.stringify(x)); };
  edit('maps/nets.json', x => { Object.assign(x.items['demo.net.lan_hp'], net); x.items['demo.net.far'] = { name: 'Far Net', map: 'rom:bn6/net/144/0', spawn: { x: 0, y: 0, z: 0, dir: 3 }, ...far }; });
  if (naviEvents) edit('campaign.json', x => { x.naviEvents = naviEvents; });
  try { execFileSync('node', ['tools/pack_story.mjs', src, zip], { stdio: 'pipe' }); } catch (e) { return { refused: String(e.stdout) + String(e.stderr) }; }
  const P = await parsePackage((await readPackageZip(new Uint8Array(readFileSync(zip)))).files), V = validatePackage(P, engineCatalog());
  return { V, C: V.errors.length ? null : compilePackage(P) };
}
const gate = { id: 'g1', x: 10, y: 20, to: 'demo.net.far' };

test('1.16: the engine offers gates, onLink and naviEvents maps', () => {
  assert.equal(ENGINE_API, '1.20.0'); for (const c of ['net.gates', 'net.onLink', 'field.naviEventMaps']) assert.ok(CAPABILITIES.has(c), c);
});
test('gates and onLink reach the compiled Net; a Net without them has none', async () => {
  const { V, C } = await build({ net: { gates: [{ ...gate, at: { x: 1, y: 2, z: 0, dir: 5 }, when: { all: [] } }, { ...gate, id: 'g2' }], onLink: 'demo.ev.net_enter' } });
  assert.deepEqual(V.errors, []); const N = C.scenario.net['demo.net.lan_hp'];
  assert.deepEqual(N.gates.map(g => [g.id, g.to, g.at?.x ?? null, g.when]), [['g1', 'demo.net.far', 1, { all: [] }], ['g2', 'demo.net.far', null, null]]);
  assert.equal(N.onLink, 'demo.ev.net_enter'); assert.deepEqual(C.scenario.net['demo.net.far'].gates, []); assert.equal(C.scenario.net['demo.net.far'].onLink, undefined);
});
test('bad gates are refused by name', async () => {
  assert.match((await build({ net: { gates: [{ ...gate, to: 'demo.net.nope' }] } })).refused, /gate g1.*demo\.net\.nope/);
  assert.match((await build({ net: { gates: [{ id: 'g1', to: 'demo.net.far' }] } })).refused, /a gate needs id, x, y/);
  assert.match((await build({ net: { gates: [gate] }, far: { spawn: 'rom', jackInRecord: 1, map: 'rom:bn6/net/136/0' } })).refused, /gate g1 needs at/);
  assert.match((await build({ net: { onLink: 'demo.ev.nope' } })).refused, /demo\.ev\.nope/);
});
test('naviEvents maps must be Nets and hold the device\'s own', async () => {
  const E = maps => [{ id: 'demo.nav', when: { flag: 'NEVER' }, device: 'demo.dev.pc', maps, blocked: 'demo.dlg.finish_first', points: [{ at: { x: 0, y: 0, z: 0, dir: 3 } }] }].map(e => ({ ...e, when: { all: [] } }));
  const { V, C } = await build({ naviEvents: E(['demo.net.lan_hp', 'demo.net.far']) }); assert.deepEqual(V.errors, []); assert.deepEqual(C.scenario.naviEvents[0].maps, ['demo.net.lan_hp', 'demo.net.far']);
  for (const m of [['demo.net.far'], [], ['demo.net.lan_hp', 'demo.net.nope']]) assert.match((await build({ naviEvents: E(m) })).refused, /maps lists Net records/);
});
