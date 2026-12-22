// Story engine 1.11 (F114–F131, 22 Dec 2026): questions that default to No, props at rest, conditional area music, the
// E-Mail screen, scripted walking frames, and gateways that leave room on a through-path.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, cpSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readPackageZip, parsePackage, validatePackage, compilePackage, CAPABILITIES } from '../src/story/package.mjs';
import { engineCatalog } from '../src/story/catalog.mjs';
import { openMailScreen, mailInput, stepMail } from '../src/story/mailui.mjs';
import { gaitKind, gaitFrames, stepImage } from '../src/ui/gait.mjs';
import { inTheWay } from '../src/ui/net.mjs';

async function demo(edits) {
  const dir = mkdtempSync(join(tmpdir(), 'pet-f114-')), src = join(dir, 'src'), zip = join(dir, 'demo.zip');
  cpSync('examples/story-demo', src, { recursive: true });
  for (const [p, f] of Object.entries(edits)) writeFileSync(join(src, p), JSON.stringify(f(JSON.parse(readFileSync(join(src, p), 'utf8')))));
  execFileSync('node', ['tools/pack_story.mjs', src, zip], { stdio: 'pipe' });
  const P = await parsePackage((await readPackageZip(new Uint8Array(readFileSync(zip)))).files), V = validatePackage(P, engineCatalog());
  assert.deepEqual(V.errors, []); return compilePackage(P);
}
test('F131: a question that defaults to No keeps its default through the package', async () => {
  let id; const C = await demo({ 'events/ch1.json': x => { id = Object.keys(x.items)[0]; x.items[id] = { do: [{ ask: [['Load it?']], default: 'no', yes: [{ wait: 1 }], no: [] }] }; return x; } });
  assert.equal(C.scenario.events[id].do.find(o => o.ask).default, 'no');
});
test('F114 / F115: the engine offers props at rest and conditional area music', () => { assert.ok(CAPABILITIES.has('placement.hold')); assert.ok(CAPABILITIES.has('area.effectMusic')); });
test('F117: opening and leaving the list reads nothing; the last page of a message reads it once', () => {
  let reads = 0, closed = 0; const list = [{ id: 'a', from: 'Dad', subject: 'Morning', pages: [['one'], ['two']], read: () => reads > 0 }];
  const open = () => openMailScreen(list, { done: () => closed++, onRead: () => reads++ }); const settle = M => { for (let i = 0; i < 200 && !stepMail(M); i++); };
  let M = open(); for (let i = 0; i < 40; i++) stepMail(M); mailInput(M, 'b'); settle(M); assert.equal(reads, 0);
  M = open(); for (let i = 0; i < 40; i++) stepMail(M); for (let i = 0; i < 30 && !reads; i++) { mailInput(M, 'a'); for (let k = 0; k < 120; k++) stepMail(M); } assert.equal(reads, 1);
});
test('F124: BN5 / BN6 people have eight walks, BN3 / BN4 four, others the app\'s own step', () => {
  const F = [{}, {}], eight = (id, a) => a < 24 ? F : null, four = (id, a) => a < 12 ? (a < 8 ? [{}] : F) : [{}], none = (id, a) => a < 8 ? [{}] : null;
  assert.equal(gaitKind(eight, 1), 'eight'); assert.equal(gaitKind(four, 1), 'four'); assert.equal(gaitKind(none, 1), 'none');
  const seen = []; const spy = (id, a) => { seen.push(a); return four(id, a); }; gaitFrames(spy, 1, 'walk', 1); assert.equal(seen.at(-1), 8, 'up-right shows the up-right walk');
  gaitFrames(spy, 1, 'walk', 3); assert.equal(seen.at(-1), 9, 'down-right shows the down-right walk');
  assert.equal(gaitFrames(none, 1, 'walk', 1).made, true);
});
test('F122: a pad across a narrow path is in the way; one in a dead end or on a wide square is not', () => {
  const floor = f => ({ stepTo: (x, y, X, Y, z) => f(Math.floor(X / 8), Math.floor(Y / 8)) ? z : null });
  assert.equal(inTheWay(floor((x, y) => Math.abs(y) <= 2), 4, 4), true, 'a walkway'); assert.equal(inTheWay(floor((x, y) => Math.abs(y) <= 2 && x <= 2), 4, 4), false, 'its end');
  assert.equal(inTheWay(floor((x, y) => Math.abs(x) <= 12 && Math.abs(y) <= 12), 4, 4), false, 'an open square');
});
