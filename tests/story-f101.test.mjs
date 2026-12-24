// Story engine 1.9 (F101, 21 Dec 2026): R in Real World free movement jacks in at the device Lan faces. A device record
// opts in with jackInWhen (when R works there), an optional jackInCall dialogue (Lan's "Jack in, MegaMan!" / "Power up!")
// or its own jackInEvent. The compiled device carries `r` and, without jackInEvent, a synthesized event: Lan's jack-in
// pose, the call, then the device's ordinary jack-in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, cpSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readPackageZip, parsePackage, validatePackage, compilePackage, ENGINE_API, CAPABILITIES } from '../src/story/package.mjs';
import { engineCatalog } from '../src/story/catalog.mjs';

async function withDevice(patch, dialogue) {
  const dir = mkdtempSync(join(tmpdir(), 'pet-f101-')), src = join(dir, 'src'), zipPath = join(dir, 'demo.zip');
  cpSync('examples/story-demo', src, { recursive: true });
  const edit = (p, f) => writeFileSync(join(src, p), JSON.stringify(f(JSON.parse(readFileSync(join(src, p), 'utf8')))));
  edit('maps/devices.json', x => { Object.assign(x.items['demo.dev.pc'], patch); return x; });
  if (dialogue) edit('dialogue/ch1.json', x => { Object.assign(x.items, dialogue); return x; });
  execFileSync('node', ['tools/pack_story.mjs', src, zipPath]);
  const Z = await readPackageZip(new Uint8Array(readFileSync(zipPath))), P = await parsePackage(Z.files), V = validatePackage(P, engineCatalog());
  return { V, C: V.errors.length ? null : compilePackage(P) };
}
const CALL = { 'demo.dlg.r_call': { speaker: null, pages: [['Jack in, MegaMan!', 'Power up!']] } };

test('1.9: the engine offers R jack-in', () => {
  assert.equal(ENGINE_API, '1.12.0'); assert.ok(CAPABILITIES.has('field.rJackIn'));
});
test('F101: a device without jackInWhen has no R record (R stays silent there)', async () => {
  const { V, C } = await withDevice({});
  assert.deepEqual(V.errors, []); assert.equal(C.devices['demo.dev.pc'].r, undefined);
});
test('F101: the compiled R event — pose, call, unlock, jackIn — runs once per press', async () => {
  const { V, C } = await withDevice({ jackInWhen: { all: [] }, jackInCall: 'demo.dlg.r_call' }, CALL);
  assert.deepEqual(V.errors, []);
  const r = C.devices['demo.dev.pc'].r; assert.ok(r); assert.deepEqual(r.when, { all: [] });
  const E = C.scenario.events[r.event], kinds = E.do.map(o => Object.keys(o)[0]);
  assert.deepEqual(kinds.filter(k => k !== 'face'), ['lock', 'anim', 'say', 'lock', 'jackIn'].filter(k => kinds.includes(k)));
  assert.equal(E.do.find(o => o.anim).anim.anim, 'jackIn'); assert.equal(E.do.at(-1).jackIn, 'demo.dev.pc');
  assert.equal(E.do.filter(o => o.jackIn).length, 1, 'one connection per press');
});
test('F101: bad R records are refused with the device named', async () => {
  await assert.rejects(withDevice({ jackInWhen: { all: [] }, jackInCall: 'demo.dlg.nope' }), e => /device demo.dev.pc.*jackInCall demo.dlg.nope/.test(String(e.stdout) + String(e.stderr)));
});
test('1.12 (F132): a jack-in someone else makes keeps its operator from the package to the host', async () => {
  const { startEvent } = await import('../src/story/script.mjs');
  const add = async operator => { const dir = mkdtempSync(join(tmpdir(), 'pet-f132-')), src = join(dir, 'src'), zip = join(dir, 'demo.zip'); cpSync('examples/story-demo', src, { recursive: true });
    const { readdirSync } = await import('node:fs'), f = join(src, 'events', readdirSync(join(src, 'events'))[0]), x = JSON.parse(readFileSync(f, 'utf8')); x.items['demo.ev.f132'] = { do: [{ jackIn: 'demo.dev.pc', operator }] }; writeFileSync(f, JSON.stringify(x));
    try { execFileSync('node', ['tools/pack_story.mjs', src, zip], { stdio: 'pipe' }); } catch { return null; }
    return compilePackage(await parsePackage((await readPackageZip(new Uint8Array(readFileSync(zip)))).files)); };
  assert.equal(await add('dad'), null, 'only "lan" or "other"'); const C = await add('other'); assert.ok(C); assert.ok(CAPABILITIES.has('cmd.jackInOperator'));
  const got = [], host = { jackIn: (id, done, op) => { got.push([id, op]); done(); } };
  startEvent({ id: 'x', ...C.scenario.events['demo.ev.f132'] }, { flags: { story: [], counters: {} } }, {}, host).step(); assert.deepEqual(got, [['demo.dev.pc', 'other']]);
});
