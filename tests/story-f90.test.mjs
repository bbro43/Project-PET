// Story engine 1.10 (21 Dec 2026): partner hints on objectives (F90), campaign mail (F91), objective panel labels (F92) and
// conditional area looks / props behind the map or above everyone (F94–F96) — compiled from campaign data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, cpSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readPackageZip, parsePackage, validatePackage, compilePackage, ENGINE_API, CAPABILITIES } from '../src/story/package.mjs';
import { engineCatalog } from '../src/story/catalog.mjs';

async function demo(edit) {
  const dir = mkdtempSync(join(tmpdir(), 'pet-f90-')), src = join(dir, 'src'), zip = join(dir, 'demo.zip');
  cpSync('examples/story-demo', src, { recursive: true });
  const J = p => JSON.parse(readFileSync(join(src, p), 'utf8')), W = (p, v) => writeFileSync(join(src, p), JSON.stringify(v));
  edit(J, W);
  execFileSync('node', ['tools/pack_story.mjs', src, zip]);
  const Z = await readPackageZip(new Uint8Array(readFileSync(zip))), P = await parsePackage(Z.files), V = validatePackage(P, engineCatalog());
  return { V, C: V.errors.length ? null : compilePackage(P) };
}

test('1.10: the engine offers hints, mail and area effects', () => {
  assert.equal(ENGINE_API, '1.12.0');
  for (const c of ['field.partnerHint', 'pet.mail', 'area.effects']) assert.ok(CAPABILITIES.has(c), c);
});
test('F90 / F92: objective hints (one or two lines, conditional, self) and a panel label compile; old objectives keep working', async () => {
  const { V, C } = await demo((J, W) => {
    const O = J('objectives/objectives.json');
    O.items['demo.obj.mom'].hints = [{ when: { flag: 'DEMO_LOOKED' }, lines: ['First line.', 'Second line.'] }, { lines: ['Fallback.'], self: true }];
    O.items['demo.obj.mom'].panel = 'Talk to Mom.';
    W('objectives/objectives.json', O);
    const c = J('campaign.json'); c.hintFaces = { human: 'rom:bn6/mugshot/55', net: 'app:actor/lan' }; W('campaign.json', c);
  });
  assert.deepEqual(V.errors, []);
  const o = C.scenario.objectives['demo.obj.mom'];
  assert.deepEqual(o.hints.map(h => [h.lines.length, h.self]), [[2, false], [1, true]]);
  assert.equal(o.panel, 'Talk to Mom.');
  assert.deepEqual(C.scenario.objectives['demo.obj.dex'].hints, []);
  assert.deepEqual(C.scenario.hintFaces.human, { game: 'bn6', id: 55 });
});
test('F90: a hint with three lines is refused', async () => {
  await assert.rejects(demo((J, W) => { const O = J('objectives/objectives.json'); O.items['demo.obj.mom'].hints = [{ lines: ['a', 'b', 'c'] }]; W('objectives/objectives.json', O); }),
    e => /hints\[0\] needs lines/.test(String(e.stdout) + String(e.stderr)));
});
test('F91: campaign mail compiles with its read flag and first-read event; a mail command needs a known message', async () => {
  const { V, C } = await demo((J, W) => {
    const c = J('campaign.json'); c.mail = { 'demo.mail.dad': { from: 'Dad', date: 'This morning', face: 'rom:bn6/mugshot/13', pages: [['Hello.']], readFlag: 'DEMO_LOOKED', onRead: 'demo.ev.bed' } }; W('campaign.json', c);
  });
  assert.deepEqual(V.errors, []);
  assert.equal(C.scenario.mail['demo.mail.dad'].readFlag, 'DEMO_LOOKED');
  await assert.rejects(demo((J, W) => { const E = J('events/ch1.json'); const e = E.items['demo.ev.bed']; (e.do || e.cases[0].do).push({ mail: 'demo.mail.none' }); W('events/ch1.json', E); }),
    e => /mail demo.mail.none unknown/.test(String(e.stdout) + String(e.stderr)));
});
test('F94–F96: area effects and placement layers compile', async () => {
  const { V, C } = await demo((J, W) => {
    const A = J('maps/areas.json'); const id = Object.keys(A.items)[0];
    A.items[id].effects = [{ when: { flag: 'DEMO_LOOKED' }, backdrop: '#5a6878', tint: { color: '#8a8a8a', alpha: 0.12 } }]; W('maps/areas.json', A);
  });
  assert.deepEqual(V.errors, []);
  const a = Object.values(C.areas)[0];
  assert.deepEqual(a.effects[0], { when: { flag: 'DEMO_LOOKED' }, backdrop: '#5a6878', tint: { color: '#8a8a8a', alpha: 0.12 }, music: null });
});
