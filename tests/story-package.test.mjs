// Story Mode campaign packages (Checkpoint D1): safe unzip, validation, compile, versions, save migration, and the demo
// package's events run through the engine's event runner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync, crc32 } from 'node:zlib';
import { readPackageZip, parsePackage, validatePackage, compilePackage, loadPackage, satisfies, assessSave, parseRef } from '../src/story/package.mjs';
import { engineCatalog } from '../src/story/catalog.mjs';
import { validateScenario } from '../src/story/validate.mjs';
import { startEvent, holds } from '../src/story/script.mjs';
import { ACTORS } from '../data/story/actors.mjs';
import { newSave } from '../src/story/save.mjs';

const dir = mkdtempSync(join(tmpdir(), 'pet-pkg-')), demoZip = join(dir, 'demo.zip');
execFileSync('node', ['tools/pack_story.mjs', 'examples/story-demo', demoZip, '--source-zip', join(dir, 'demo-source.zip')]);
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
  assert.equal(C.meta.id, 'demo.engine-tour'); assert.equal(C.meta.saveSchema, 3);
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
  has(await errs(noSums(tamper('manifest.json', x => { x.engine = '>=2.0.0'; return x; }))), /needs story engine >=2.0.0; this app has 1.11.0/);
  has(await errs(noSums(tamper('manifest.json', x => { x.saveSchema = 4; return x; }))), /no migration from saveSchema 3 to 4/);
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


// ---------- saves ----------
const demoContent = async () => (await loadPackage(demo(), engineCatalog())).content;
const mkSave = (C, over = {}) => { const S = newSave({ slot: 1, campaign: C.scenario, start: { area: 'demo.area.room', x: 4, y: 28, z: 0, dir: 4 }, folder: [['Cannon', 'A']], pkg: C.meta }); return Object.assign(S, over); };

test('saves: older saves migrate through every step on a copy; newer schema, other campaign and unsafe downgrades are refused and kept', async () => {
  const C = await demoContent();
  const old = mkSave(C); old.package = { id: C.meta.id, version: '1.0.0', saveSchema: 1 }; old.flags.story.push('DEMO_SAW_BED'); old.objective = 'demo.obj.start';
  const A = assessSave(old, C);
  assert.equal(A.state, 'migrate'); assert.deepEqual(A.log, ['renameFlag', 'renameObjective', 'renameObjective']);
  assert.deepEqual(A.save.flags.story, ['DEMO_LOOKED']); assert.equal(A.save.objective, 'demo.obj.mom', '1.0.0 start → 1.1.0 look → 1.2.0 mom');
  assert.deepEqual(A.save.package, { id: C.meta.id, version: '1.3.0', saveSchema: 3 });
  assert.deepEqual(old.flags.story, ['DEMO_SAW_BED'], 'the original is untouched');
  // a newer saveSchema: refused, whatever its references
  assert.equal(assessSave({ ...mkSave(C), package: { id: C.meta.id, version: '2.0.0', saveSchema: 4 } }, C).state, 'newerSchema');
  // newer content, same schema, everything it points at exists here: plays, marked
  assert.equal(assessSave({ ...mkSave(C), package: { id: C.meta.id, version: '1.4.0', saveSchema: 3 } }, C).state, 'newerContent');
  // a same-schema downgrade where the newer save points at an event this version lacks: refused, the version named
  const down = mkSave(C, { package: { id: C.meta.id, version: '1.4.0', saveSchema: 3 }, location: { mode: 'net', human: { area: 'demo.area.room', x: 4, y: 28, z: 0, dir: 4 }, net: { id: 'demo.net.lan_hp', x: 0, y: 0, z: 0, dir: 3 } } });
  down.returnStack = [{ device: 'demo.dev.pc', area: 'demo.area.room', spawn: 'pc_front', at: { x: -44, y: 4, z: 0, dir: 7 }, event: 'demo.ev.only_in_1_3' }];
  const R = assessSave(down, C); assert.equal(R.state, 'broken'); assert.match(R.why, /Install 1.4.0 or newer/); assert.match(R.problems[0], /event demo.ev.only_in_1_3 doesn't exist/);
  // broken return records and locations are caught too
  const bad = mkSave(C); bad.location = { mode: 'net', human: bad.location.human, net: { id: 'demo.net.lan_hp', x: 0, y: 0, z: 0 } }; // in the Net with no way home
  assert.match(assessSave(bad, C).problems.join(), /way home/);
  const gone = mkSave(C); gone.location.human.area = 'demo.area.attic'; assert.match(assessSave(gone, C).problems.join(), /area demo.area.attic doesn't exist/);
  assert.equal(assessSave({ ...mkSave(C), package: { id: 'other.game', version: '1.0.0', saveSchema: 1 } }, C).state, 'foreign');
});

test('saves: five slots per campaign — the demo and another campaign keep separate progress in the same slot number; legacy keys untouched', async () => {
  const { writeSlot, readSlot, slotKey } = await import('../src/story/save.mjs');
  globalThis.localStorage = memStore();
  const C = await demoContent();
  const a = mkSave(C); a.zenny = 111; const b = mkSave(C); b.package = { id: 'test.main-placeholder', version: '0.1.0', saveSchema: 1 }; b.zenny = 222;
  const legacy = mkSave(C); legacy.zenny = 333; legacy.package = null;
  assert.ok(writeSlot(1, a, 'demo.engine-tour')); assert.ok(writeSlot(1, b, 'test.main-placeholder')); assert.ok(writeSlot(1, legacy));
  assert.equal(readSlot(1, null, 'demo.engine-tour').save.zenny, 111); assert.equal(readSlot(1, null, 'test.main-placeholder').save.zenny, 222); assert.equal(readSlot(1, null).save.zenny, 333);
  assert.deepEqual([slotKey(1, 'demo.engine-tour'), slotKey(1)], ['pet.story.v1.demo.engine-tour.slot1', 'pet.story.v1.slot1']);
  assert.equal(readSlot(2, null, 'demo.engine-tour').state, 'empty');
});
function memStore() { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i] ?? null, get length() { return m.size; } }; }

// ---------- capabilities, source backups ----------
test('a package needing something the engine does not run is refused with a useful message; a buster-only tutorial is accepted', async () => {
  const Z = await readPackageZip(demo()), F = new Map(Z.files);
  const edit = (path, f) => F.set(path, Buffer.from(JSON.stringify(f(JSON.parse(Buffer.from(F.get(path)).toString())))));
  edit('manifest.json', m => { delete m.files; return m; });
  edit('encounters/ch1.json', x => { x.items['demo.enc.tutorial'] = { kind: 'virus', enemies: [{ virus: 'app:virus/Mettaur', version: 0, col: 4, row: 2 }], noCustom: true, noChips: true, outcome: { type: 'survive', frames: 1800 }, results: { win: 'demo.ev.won', lose: 'retry' } }; return x; });
  let V = validatePackage(await parsePackage(F), engineCatalog());
  const msg = V.errors.find(e => /survive-the-timer battles/.test(e));
  assert.ok(msg, V.errors.join('\n')); assert.match(msg, /encounter demo.enc.tutorial: needs survive-the-timer battles \(battle.outcome.survive\), which this app's story engine 1.11.0 doesn't have/);
  edit('encounters/ch1.json', x => { delete x.items['demo.enc.tutorial'].outcome; return x; });
  V = validatePackage(await parsePackage(F), engineCatalog());
  assert.ok(!V.errors.some(e => /needs/.test(e)), 'noCustom + noChips run now: ' + V.errors.join('\n'));
  F.set('quests/quest.json', Buffer.from(JSON.stringify({ kind: 'quest', items: { 'demo.quest.x': { title: 'x' } } })));
  V = validatePackage(await parsePackage(F), engineCatalog()); assert.ok(V.errors.some(e => /needs side quests \(kind.quest\)/.test(e)), 'a reserved kind is still refused');
  F.delete('quests/quest.json');
  F.set('shops/shop.json', Buffer.from(JSON.stringify({ kind: 'shop', items: { 'demo.shop.x': { stock: [{ chip: 'Cannon A', price: 300 }, { chip: 'Cannon Q', price: 1 }, { subchip: 'MiniEnrg', price: 50, stock: 2 }] } } })));
  V = validatePackage(await parsePackage(F), engineCatalog()); assert.ok(!V.errors.some(e => /needs shops/.test(e)), 'shops run now (E4)'); assert.ok(V.errors.some(e => /Cannon Q/.test(e)), 'a chip and code the app lacks is refused');
  const G = new Map(Z.files); const m = JSON.parse(Buffer.from(G.get('manifest.json')).toString()); m.features = ['cmd.transform']; delete m.files; G.set('manifest.json', Buffer.from(JSON.stringify(m)));
  V = validatePackage(await parsePackage(G), engineCatalog()); assert.ok(V.errors.some(e => /needs story transformations/.test(e)));
});

test('the editable source backup is recognised and points to the runtime package; a package without its checksum list is refused', async () => {
  const src = new Uint8Array(readFileSync(join(dir, 'demo-source.zip'))), Z = await readPackageZip(src);
  assert.equal(Z.errors.length, 1); assert.match(Z.errors[0], /editable source backup.*runtime package/);
  const L = await loadPackage(zip([['manifest.json', '{"format":"pet.story.package"}']]), engineCatalog());
  assert.ok(L.errors.some(e => /checksum list\) is missing/.test(e)));
});

// ---------- the demo's events ----------
async function playDemo() {
  const C = await demoContent(), SC = C.scenario, S = mkSave(C);
  const said = [], battles = [], jacks = [], asks = [];
  const host = { say: (p, f, done) => { said.push([p[0][0], f]); done(); }, ask: (p, f, answer) => asks.push({ q: p.at(-1)[1] || p.at(-1)[0], answer }), checkpoint() {}, encounter: (id, done) => battles.push({ id, done }), jackIn: d => jacks.push(d), jackOut() {}, transfer() {}, face() {}, fade() {}, music() {}, sound() {}, warn: t => { throw new Error(t); } };
  const run = id => { const R = startEvent(SC.events[id], S, {}, host); for (let i = 0; i < 200 && R.step(); i++); return R; };
  const finish = R => { for (let i = 0; i < 200 && R.step(); i++); };
  return { C, SC, S, said, battles, jacks, asks, run, finish };
}
test('demo: the bed is optional and never moves the objective — Mom first, late bed, bed after the clear', async () => {
  const { C, S, said, run } = await playDemo();
  run('demo.cut.opening'); assert.equal(S.objective, 'demo.obj.mom');
  assert.ok(!holds(C.areas['demo.area.town'].actors.find(a => a.placement === 'demo.pl.dex').when, S), 'Dex is not outside before Mom');
  run('demo.talk.mom'); assert.equal(S.objective, 'demo.obj.dex');
  run('demo.ev.bed'); assert.equal(S.objective, 'demo.obj.dex', 'a late bed keeps the objective'); assert.ok(S.flags.story.includes('DEMO_LOOKED'));
  run('demo.talk.dex'); run('demo.ev.pc'); run('demo.ev.won'); run('demo.talk.mom');
  assert.equal(S.objective, 'demo.obj.done'); run('demo.ev.bed'); assert.equal(S.objective, 'demo.obj.done', 'after DEMO_DONE too'); assert.equal(said.at(-1)[0], 'My bed.');
});
test('demo: the trainer asks first; No keeps the objective; escape, loss and repeat wins never repeat the reward', async () => {
  const { S, battles, asks, run, finish } = await playDemo();
  run('demo.ev.trainer'); assert.equal(asks.length, 0, 'locked before the viruses are cleared'); assert.equal(battles.length, 0);
  run('demo.talk.mom'); run('demo.talk.dex'); run('demo.ev.won'); assert.equal(S.objective, 'demo.obj.report');
  let R = run('demo.ev.trainer'); assert.equal(asks.length, 1); assert.match(asks[0].q, /against HeatMan\?/);
  asks[0].answer(false); finish(R); assert.equal(battles.length, 0, 'No: no battle'); assert.equal(S.objective, 'demo.obj.report', 'No keeps the objective');
  R = run('demo.ev.trainer'); asks[1].answer(true); for (let i = 0; i < 5; i++) R.step(); assert.equal(battles.at(-1).id, 'demo.enc.trainer');
  // the runtime handles results; the encounter's own reward is granted once per claim
  const { applyGrant } = await import('../src/story/script.mjs'), grant = (await demoContent()).scenario.encounters['demo.enc.trainer'].reward;
  assert.equal(grant.claim, 'demo.rwd.trainer');
  assert.ok(applyGrant(S, grant), 'the first win gives it'); assert.equal(applyGrant(S, grant), false, 'a second win: nothing'); assert.equal(S.inventory.chips['Recov10 A'], 1);
  run('demo.ev.trained'); run('demo.ev.trained'); assert.equal(S.inventory.chips['Recov10 A'], 1); assert.equal(S.objective, 'demo.obj.report');
});

test('engine 1.1 (Chapter 2): guests, the guest command and condition, counter / scripted outcomes and watched battles validate and compile', async () => {
  const Z = await readPackageZip(demo()), F = new Map(Z.files);
  const edit = (path, f) => F.set(path, Buffer.from(JSON.stringify(f(JSON.parse(Buffer.from(F.get(path)).toString())))));
  edit('manifest.json', m => { delete m.files; return m; });
  F.set('guests/guests.json', Buffer.from(JSON.stringify({ kind: 'guest', items: { 'demo.guest.alpha': { name: 'Alpha-I', navi: 'app:navi/normal', color: 'null', folder: 'default', navicust: 'blank', hp: 100 } } })));
  edit('encounters/ch1.json', x => {
    x.items['demo.enc.guard'] = { kind: 'virus', enemies: [{ virus: 'app:virus/Gunner', version: 0, col: 5, row: 1 }], guest: 'demo.guest.alpha', outcome: { type: 'counter' }, results: { win: 'retry', lose: 'retry', interrupt: 'demo.ev.home' } };
    x.items['demo.enc.watch'] = { kind: 'navi', navi: 'app:navi/NormalNavi', control: 'auto', outcome: { type: 'scripted', frames: 300, result: 'interrupt' }, results: { win: 'retry', lose: 'retry', interrupt: 'demo.ev.home' } };
    return x; });
  const evs = JSON.parse(Buffer.from(F.get('events/ch1.json')).toString()); const anyEv = Object.keys(evs.items)[0];
  edit('encounters/ch1.json', x => { for (const k of ['demo.enc.guard', 'demo.enc.watch']) x.items[k].results.interrupt = anyEv; x.items['demo.enc.guard'].results.win = anyEv; x.items['demo.enc.watch'].results.win = anyEv; return x; });
  edit('events/ch1.json', x => { x.items['demo.ev.g'] = { do: [{ guest: 'demo.guest.alpha' }, { if: { guest: 'demo.guest.alpha' }, then: [{ guest: { end: true } }] }] }; return x; });
  let V = validatePackage(await parsePackage(F), engineCatalog());
  assert.deepEqual(V.errors.filter(e => /guest|counter|scripted|control|NormalNavi|watch|guard/.test(e)), [], V.errors.join('\n'));
  const C = compilePackage(await parsePackage(F), engineCatalog());
  const S = C.content?.scenario || C.scenario || C; const enc = (S.encounters || S.scenario?.encounters);
  assert.equal(enc['demo.enc.guard'].guest, 'demo.guest.alpha'); assert.equal(enc['demo.enc.watch'].control, 'auto');
  assert.deepEqual((S.guests || S.scenario?.guests)['demo.guest.alpha'], { name: 'Alpha-I', navi: 'normal', color: 'null', folder: 'default', hp: 100 });
  F.set('guests/guests.json', Buffer.from(JSON.stringify({ kind: 'guest', items: { 'demo.guest.bad': { name: 'X', navi: 'app:navi/ProtoMan', color: 'pink', folder: ['Cannon A'], hp: 9000 } } })));
  V = validatePackage(await parsePackage(F), engineCatalog());
  for (const re of [/navi: "app:navi\/normal"/, /color/, /folder/, /hp: 1–2500/]) assert.ok(V.errors.some(e => re.test(e)), re + '\n' + V.errors.join('\n'));
});

test('engine 1.2 (Phase 4F): NPC lines that follow the story, START-menu locks, chapter titles, fades to and from black, opening from black', async () => {
  const Z = await readPackageZip(demo()), F = new Map(Z.files);
  const edit = (path, f) => F.set(path, Buffer.from(JSON.stringify(f(JSON.parse(Buffer.from(F.get(path)).toString())))));
  edit('manifest.json', m => { delete m.files; return m; });
  const evs = JSON.parse(Buffer.from(F.get('events/ch1.json')).toString()), [e1, e2] = Object.keys(evs.items);
  edit('placements/ch1.json', x => { x.items['demo.pl.mom'].talk = [{ talk: e1, when: { flag: 'DEMO_LOOKED' } }, { talk: e2 }]; return x; });
  edit('events/ch1.json', x => { x.items['demo.ev.f'] = { do: [{ fade: { to: 'black', frames: 20 } }, { title: { lines: ['Chapter 1', 'A Test'], frames: 90 } }, { fade: { to: 'clear', frames: 20 } }, { menu: { unlock: 'navicust' } }] }; return x; });
  edit('campaign.json', c => { c.start.fromBlack = true; c.start.menuLocked = ['navicust']; return c; });
  let V = validatePackage(await parsePackage(F), engineCatalog()); const real = V.errors.filter(e => !/checksum list/.test(e));
  assert.deepEqual(real, [], real.join('\n'));
  const C = compilePackage(await parsePackage(F), engineCatalog()), S = C.content?.scenario || C.scenario || C;
  assert.equal(S.start.fromBlack, true); assert.deepEqual(S.start.menuLocked, ['navicust']);
  // the conditional talk list reaches the area's actors unchanged
  const areas = C.content?.areas || C.areas; const mom = Object.values(areas).flatMap(a => a.actors || []).find(a => a.placement === 'demo.pl.mom');
  assert.equal(mom.talk.length, 2); assert.equal(mom.talk[1].talk, e2);
  // the menu command opens an item on the save
  const sv = { menu: {} }; const R = startEvent({ do: [{ menu: { unlock: 'navicust' } }, { menu: { lock: 'library' } }] }, sv, {}, {}); for (let i = 0; i < 10 && R.step(); i++);
  assert.deepEqual(sv.menu, { navicust: true, library: false });
  // bad shapes are refused with the record named
  edit('events/ch1.json', x => { x.items['demo.ev.f'] = { do: [{ fade: { to: 'grey', frames: 20 } }, { title: { lines: [] } }, { menu: { unlock: 'subchip' } }] }; return x; });
  edit('placements/ch1.json', x => { x.items['demo.pl.mom'].talk = [{ when: { flag: 'DEMO_LOOKED' } }]; return x; });
  edit('campaign.json', c => { c.start.menuLocked = ['email']; return c; });
  V = validatePackage(await parsePackage(F), engineCatalog());
  for (const re of [/demo.ev.f.*fade/, /demo.ev.f.*title/, /demo.ev.f.*menu is/, /placement demo.pl.mom.*talk\[0\]/, /start.menuLocked/]) assert.ok(V.errors.some(e => re.test(e)), re + '\n' + V.errors.join('\n'));
});

test('engine 1.5 (Chapter 2): battle cues — dialogue pauses, partner assists and scripted ends — validate and compile', async () => {
  const Z = await readPackageZip(demo()), F = new Map(Z.files);
  const edit = (path, f) => F.set(path, Buffer.from(JSON.stringify(f(JSON.parse(Buffer.from(F.get(path)).toString())))));
  edit('manifest.json', m => { delete m.files; return m; });
  const line = 'demo.dlg.opening';
  const evs = JSON.parse(Buffer.from(F.get('events/ch1.json')).toString()), anyEv = Object.keys(evs.items)[0];
  edit('encounters/ch1.json', x => { x.items['demo.enc.cue'] = { kind: 'navi', navi: 'app:navi/NormalNavi', variant: 0,
    cues: [{ id: 'a', when: { frames: 60 }, say: line }, { when: { enemyHp: '50%' }, say: line, assist: 'GutsMan' }, { when: { deleted: 1 }, end: 'interrupt' }],
    results: { win: anyEv, lose: 'retry', interrupt: anyEv } }; return x; });
  let V = validatePackage(await parsePackage(F), engineCatalog());
  assert.deepEqual(V.errors.filter(e => /cue/.test(e)), [], V.errors.join('\n'));
  const C = compilePackage(await parsePackage(F), engineCatalog()), S = C.content?.scenario || C.scenario || C, enc = (S.encounters || S.scenario?.encounters)['demo.enc.cue'];
  assert.equal(enc.cues.length, 3); assert.equal(enc.cues[0].id, 'a'); assert.ok(Array.isArray(enc.cues[0].say), 'dialogue pages compiled in');
  assert.equal(enc.cues[1].assist, 'GutsMan'); assert.equal(enc.cues[2].end, 'interrupt'); assert.equal(enc.cues[2].say, undefined);
  edit('encounters/ch1.json', x => { x.items['demo.enc.cue'].cues = [{ when: { enemyHp: 'half' }, say: 'nope.none' }, { assist: 'NotAChip' }, { when: { frames: 5 } }, { end: 'draw' }]; return x; });
  V = validatePackage(await parsePackage(F), engineCatalog());
  for (const re of [/when: \{/, /dialogue nope.none unknown/, /assist NotAChip/, /needs say, assist or end/, /end is win, lose or interrupt/]) assert.ok(V.errors.some(e => re.test(e)), re + '\n' + V.errors.join('\n'));
});

test('engine 1.6 (4I): still placements and friendly encounters validate and compile; bad shapes are refused', async () => {
  const Z = await readPackageZip(demo()), F = new Map(Z.files);
  const edit = (path, f) => F.set(path, Buffer.from(JSON.stringify(f(JSON.parse(Buffer.from(F.get(path)).toString())))));
  edit('manifest.json', m => { delete m.files; return m; });
  const evs = JSON.parse(Buffer.from(F.get('events/ch1.json')).toString()), anyEv = Object.keys(evs.items)[0];
  edit('placements/ch1.json', x => { x.items['demo.pl.mom'].still = true; return x; });
  edit('encounters/ch1.json', x => { x.items['demo.enc.duel'] = { kind: 'navi', navi: 'app:navi/NormalNavi', variant: 0, friendly: true, results: { win: anyEv, lose: anyEv } }; return x; });
  let V = validatePackage(await parsePackage(F), engineCatalog());
  assert.deepEqual(V.errors.filter(e => /still|friendly|demo.enc.duel|demo.pl.mom/.test(e)), [], V.errors.join('\n'));
  const C = compilePackage(await parsePackage(F), engineCatalog()), S = C.content?.scenario || C.scenario || C;
  assert.equal((S.encounters || S.scenario?.encounters)['demo.enc.duel'].friendly, true);
  const mom = Object.values(C.content?.areas || C.areas).flatMap(a => a.actors || []).find(a => a.placement === 'demo.pl.mom');
  assert.equal(mom.still, true);
  edit('placements/ch1.json', x => { x.items['demo.pl.mom'].still = 'yes'; return x; });
  V = validatePackage(await parsePackage(F), engineCatalog());
  assert.ok(V.errors.some(e => /demo.pl.mom.*still/.test(e)), V.errors.join('\n'));
});
