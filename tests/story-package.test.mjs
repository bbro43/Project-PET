// Story Mode campaign packages (Checkpoint D1): safe unzip, validation, compile, versions, save migration, and the demo
// package's events run through the engine's event runner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync, crc32 } from 'node:zlib';
import { readPackageZip, parsePackage, validatePackage, compilePackage, loadPackage, satisfies, saveCompat, migrateSave, parseRef } from '../src/story/package.mjs';
import { engineCatalog } from '../src/story/catalog.mjs';
import { validateScenario } from '../src/story/validate.mjs';
import { startEvent, holds } from '../src/story/script.mjs';
import { ACTORS } from '../data/story/actors.mjs';
import { newSave } from '../src/story/save.mjs';

const dir = mkdtempSync(join(tmpdir(), 'pet-pkg-')), demoZip = join(dir, 'demo.zip');
execFileSync('node', ['tools/pack_story.mjs', 'examples/story-demo', demoZip]);
const demo = () => new Uint8Array(readFileSync(demoZip));

// a hand-made ZIP: entries [name, bytes, { method, flags, attr, size }]
function zip(list) {
  const parts = [], dirs = []; let off = 0;
  for (const [name, data0, o = {}] of list) {
    const data = typeof data0 === 'string' ? Buffer.from(data0) : Buffer.from(data0), nb = Buffer.from(name, 'latin1'), m = o.method ?? 8, comp = m === 8 ? deflateRawSync(data) : data;
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(o.flags || 0, 6); h.writeUInt16LE(m, 8); h.writeUInt32LE(crc32(data), 14); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(o.size ?? data.length, 22); h.writeUInt16LE(nb.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(o.flags || 0, 8); c.writeUInt16LE(m, 10); c.writeUInt32LE(crc32(data), 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(o.size ?? data.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(o.attr ?? 0, 38); c.writeUInt32LE(off, 42);
    parts.push(h, nb, comp); dirs.push(c, nb); off += 30 + nb.length + comp.length;
  }
  const cd = Buffer.concat(dirs), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(list.length, 8); e.writeUInt16LE(list.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return new Uint8Array(Buffer.concat([...parts, cd, e]));
}
const rejects = async (bytes, re) => { const Z = await readPackageZip(bytes); assert.ok(Z.errors.some(e => re.test(e)), `${re}\n${Z.errors.join('\n')}`); assert.equal(Z.files.size, 0, 'nothing kept'); };

test('package ZIP: unsafe paths, file types and archive tricks are refused before anything is unpacked', async () => {
  await rejects(zip([['../evil.json', '{}']]), /bad path segment/);
  await rejects(zip([['/abs.json', '{}']]), /unsafe path/);
  await rejects(zip([['events\\x.json', '{}']]), /unsafe path/);
  await rejects(zip([['events/a.js', 'alert(1)']]), /file type not allowed/);
  await rejects(zip([['index.html', '<script>']]), /file type not allowed/);
  await rejects(zip([['assets/x.svg', '<svg/>']]), /file type not allowed/);
  await rejects(zip([['Events/A.json', '{}']]), /bad path segment/);
  await rejects(zip([['events/a.json', '{}', { flags: 1 }]]), /encrypted/);
  await rejects(zip([['events/a.json', '{}', { attr: (0o120777 << 16) >>> 0 }]]), /symbolic links/);
  await rejects(zip([['events/a.json', '{}', { method: 12 }]]), /compression/);
  await rejects(zip([['a/b/c/d/e/f/g.json', '{}']]), /too deep/);
  await rejects(zip([['events/a.json', '{}'], ['events/a.json', '{}']]), /duplicate/);
  await rejects(zip([['events/big.json', 'x'.repeat(10), { size: 2 << 20 }]]), /over the 1024 KB limit/);
  await rejects(zip([['events/bomb.json', 'x'.repeat(5000), { size: 100 }]]), /past its declared size/); // a bomb lying about its size
  assert.match((await readPackageZip(new Uint8Array([1, 2, 3]))).errors[0], /not a ZIP/);
  // a wrapping folder and Mac clutter are fine
  const Z = await readPackageZip(zip([['demo/manifest.json', '{}'], ['demo/events/a.json', '{}'], ['__MACOSX/demo/._a', 'x']]));
  assert.deepEqual(Z.errors, []); assert.deepEqual([...Z.files.keys()].sort(), ['events/a.json', 'manifest.json']);
});

test('the demo package packs, validates against the engine, compiles, and passes the engine scenario check', async () => {
  const L = await loadPackage(demo(), engineCatalog());
  assert.deepEqual(L.errors, []); assert.deepEqual(L.warnings, []);
  const C = L.content;
  assert.equal(C.meta.id, 'demo.engine-tour'); assert.equal(C.meta.saveSchema, 2);
  assert.deepEqual(C.areas['demo.area.room'].source, { game: 'bn6', group: 1, map: 2 });
  assert.equal(C.areas['demo.area.room'].objects[0xF1].id, 'demo.area.room#0xF1');
  assert.deepEqual(C.scenario.encounters['demo.enc.hp_viruses'].enemies[2], ['Champy', 0, 6, 3]);
  assert.equal(C.scenario.encounters['demo.enc.trainer'].navi, 'HeatMan');
  assert.equal(C.nets['demo.net.lan_hp'].group, 136);
  const V = validateScenario(C.scenario, { areas: C.areas, devices: C.devices, nets: C.nets, actors: { ...ACTORS, ...C.actors }, playable: [] });
  assert.deepEqual(V.errors, []);
});

test('package checks: a changed file, bad references and engine versions are reported with the record responsible', async () => {
  const Z = await readPackageZip(demo());
  const tamper = (path, f) => { const F = new Map(Z.files); F.set(path, Buffer.from(JSON.stringify(f(JSON.parse(Buffer.from(Z.files.get(path)).toString()))))); return F; };
  const errs = async F => { const P = await parsePackage(F); return validatePackage(P, engineCatalog()).errors; };
  assert.ok((await errs(tamper('events/ch1.json', x => x))).some(e => /checksum differs/.test(e)));
  const noSums = F => { const m = JSON.parse(Buffer.from(F.get('manifest.json')).toString()); delete m.files; F.set('manifest.json', Buffer.from(JSON.stringify(m))); return F; };
  const has = (L, re) => assert.ok(L.some(e => re.test(e)), `${re}\n${L.join('\n')}`);
  has(await errs(noSums(tamper('events/ch1.json', x => { x.items['demo.ev.bed'].cases[0].do.push({ flag: { set: 'NOT_DECLARED' } }); return x; }))), /flag NOT_DECLARED isn't declared/);
  has(await errs(noSums(tamper('events/ch1.json', x => { x.items['demo.ev.bed'].cases[0].do.push({ say: 'demo.dlg.nope' }); return x; }))), /dialogue demo.dlg.nope unknown/);
  has(await errs(noSums(tamper('events/ch1.json', x => { x.items['demo.ev.bed'].cases[0].do.push({ eval: 'x' }); return x; }))), /unknown command/);
  has(await errs(noSums(tamper('events/ch1.json', x => { x.items['demo.ev.jack_in'].do.push({ call: 'demo.ev.pc' }); return x; }))), /call cycle/);
  has(await errs(noSums(tamper('encounters/ch1.json', x => { delete x.items['demo.enc.trainer'].results.lose; return x; }))), /results.lose missing/);
  has(await errs(noSums(tamper('rewards/ch1.json', x => { x.items['demo.rwd.trainer'].chips = { 'Cannon Z': 1 }; return x; }))), /isn't a chip and code/);
  has(await errs(noSums(tamper('encounters/ch1.json', x => { x.items['demo.enc.hp_viruses'].enemies[0].virus = 'app:virus/Nope'; return x; }))), /family Nope isn't in the app/);
  has(await errs(noSums(tamper('encounters/ch1.json', x => { x.items['demo.enc.trainer'].variant = 9; return x; }))), /HeatMan has variants 0–4/);
  has(await errs(noSums(tamper('manifest.json', x => { x.engine = '>=2.0.0'; return x; }))), /needs story engine >=2.0.0; this app has 1.0.0/);
  has(await errs(noSums(tamper('manifest.json', x => { x.saveSchema = 3; return x; }))), /no migration from saveSchema 2 to 3/);
  has(await errs(noSums(tamper('maps/devices.json', x => { x.items['demo.dev.pc'].returnSpawn = 'nowhere'; return x; }))), /returnSpawn nowhere/);
  const F = noSums(new Map(Z.files)); F.set('events/stray.json', Buffer.from(JSON.stringify({ kind: 'area', items: {} }))); has(await errs(F), /kind "area" doesn't belong in events/);
});

test('versions: ranges for the engine and for dependencies', () => {
  assert.ok(satisfies('1.0.0', '>=1.0.0 <2.0.0')); assert.ok(!satisfies('2.0.0', '>=1.0.0 <2.0.0'));
  assert.ok(satisfies('1.4.2', '^1.2.0')); assert.ok(!satisfies('2.0.0', '^1.2.0')); assert.ok(!satisfies('1.1.9', '^1.2.0'));
  assert.ok(satisfies('1.2.3', '1.2.3')); assert.ok(!satisfies('1.2.4', '1.2.3'));
  assert.deepEqual(parseRef('rom:bn6/human/1/2'), { kind: 'romHuman', game: 'bn6', group: 1, map: 2 });
  assert.deepEqual(parseRef('rom:bn6/song/0x13'), { kind: 'romSong', game: 'bn6', n: 0x13 });
  assert.equal(parseRef('javascript:alert(1)'), null);
});

test('saves: an older save is migrated on a copy, a newer one is kept and explained, another campaign is refused', async () => {
  const C = (await loadPackage(demo(), engineCatalog())).content;
  const S = newSave({ slot: 1, campaign: C.scenario, start: { area: 'demo.area.room', x: 4, y: 28, z: 0, dir: 4 }, folder: [['Cannon', 'A']], pkg: { ...C.meta, version: '1.0.0', saveSchema: 1 } });
  S.flags.story.push('DEMO_SAW_BED'); S.objective = 'demo.obj.start';
  assert.deepEqual(saveCompat(S, C.meta), { ok: true, migrate: true });
  const { save, log } = migrateSave(S, C);
  assert.deepEqual(save.flags.story, ['DEMO_LOOKED']); assert.equal(save.objective, 'demo.obj.look'); assert.equal(save.package.saveSchema, 2); assert.deepEqual(log, ['renameFlag', 'renameObjective']);
  assert.deepEqual(S.flags.story, ['DEMO_SAW_BED'], 'the original is untouched');
  assert.match(saveCompat({ ...S, package: { id: 'demo.engine-tour', version: '1.5.0', saveSchema: 3 } }, C.meta).why, /Install 1.5.0 or newer/);
  assert.match(saveCompat({ ...S, package: { id: 'other.game', version: '1.0.0', saveSchema: 1 } }, C.meta).why, /belongs to other.game/);
});

test('demo events run in the engine: dialogue by id, calls inlined, rewards once, battles wait for their result', async () => {
  const C = (await loadPackage(demo(), engineCatalog())).content, SC = C.scenario;
  const S = newSave({ slot: 1, campaign: SC, start: { area: 'demo.area.room', x: 4, y: 28, z: 0, dir: 4 }, folder: [['Cannon', 'A']], pkg: C.meta });
  const said = [], battles = [], jacks = [];
  const host = { say: (p, f, done) => { said.push([p[0][0], f]); done(); }, checkpoint() {}, encounter: (id, done) => battles.push({ id, done }), jackIn: d => jacks.push(d), jackOut() {}, transfer() {}, face() {}, fade() {}, music() {}, sound() {}, warn: t => { throw new Error(t); } };
  const run = id => { const R = startEvent(SC.events[id], S, {}, host); for (let i = 0; i < 200 && R.step(); i++); return R; };
  run('demo.cut.opening'); assert.equal(said.at(-1)[0], 'Morning already?'); assert.equal(said.at(-1)[1], 'actor.lan'); assert.equal(S.objective, 'demo.obj.look');
  run('demo.ev.pc'); assert.match(said.at(-1)[0], /good/); assert.equal(jacks.length, 0, 'not yet');
  run('demo.talk.mom'); assert.ok(S.flags.story.includes('DEMO_TALKED_MOM'));
  run('demo.talk.dex'); assert.equal(said.at(-1)[1], 'demo.char.dex'); assert.equal(S.objective, 'demo.obj.jack_in');
  run('demo.ev.pc'); assert.deepEqual(jacks, ['demo.dev.pc'], 'the called event jacked in'); assert.equal(said.at(-1)[0], 'Jack in!');
  const R = run('demo.ev.zone'); assert.equal(battles[0].id, 'demo.enc.hp_viruses'); assert.equal(R.step(), true, 'waiting for the battle');
  battles[0].done('win'); for (let i = 0; i < 5 && R.step(); i++);
  run('demo.ev.won'); run('demo.ev.won'); assert.equal(S.zenny, 200, 'reward once'); assert.equal(S.inventory.chips['Cannon A'], 2);
  assert.ok(holds({ zenny: { min: 200 } }, S)); assert.ok(holds({ chip: 'Cannon A' }, S)); assert.ok(holds({ karma: 'neutral' }, S));
  run('demo.ev.zone'); assert.equal(battles[1].id, 'demo.enc.trainer', 'the optional Navi after the viruses');
});
