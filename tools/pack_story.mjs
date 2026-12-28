// Builds an importable Story Mode package from a campaign source folder (documentation/story/PACKAGE_SPEC.md), checking
// it with the same validator the app runs on import. The source folder is never inside this repository except for the
// public demo (examples/story-demo); private campaigns live in their own workspace.
//   node tools/pack_story.mjs <source folder> <out.zip> [--rom <BN6 .gba>] [--source-zip <backup.zip>]
// --rom (repeatable: BN6, BN3, BN2, BN1 …) adds the ROM checks: every map reference is a real human map of a given game and
// every spawn / placement / zone stands on floor.
// --source-zip also writes a backup ZIP of the whole source folder (every file, editable as-is).
// The package ZIP is deterministic: files sorted, fixed timestamps, manifest.files filled with SHA-256 checksums.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { deflateRawSync, crc32 } from 'node:zlib';
import { createHash } from 'node:crypto';
import { createTrainNet } from '../src/story/train.mjs';
const TRAIN_ROOMS_NET = createTrainNet();
import { readPackageZip, parsePackage, validatePackage, compilePackage, fileType, checkPath, parseRef } from '../src/story/package.mjs';
import { engineCatalog } from '../src/story/catalog.mjs';

const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
const romPaths = []; for (let r; (r = opt('--rom'));) romPaths.push(r); // --rom may repeat: one ROM per game the package uses
const romPath = romPaths[0] || null, srcZip = opt('--source-zip'), [src, out] = args;
if (!src || !out) { console.error('usage: node tools/pack_story.mjs <source folder> <out.zip> [--rom <BN6 .gba>] [--source-zip <backup.zip>]'); process.exit(2); }

const walk = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const all = walk(src).map(p => relative(src, p).split('\\').join('/')).sort();
if (!all.includes('changelog.md')) { console.error('changelog.md is missing: every package carries its content changelog (packed and shown in Settings)'); process.exit(1); }
const packed = all.filter(p => !/(^|\/)\./.test(p) && (p === 'manifest.json' || fileType(p)) && !/^(notes|design|private)\//.test(p));
for (const p of packed) { const e = checkPath(p); if (e) { console.error(`${p}: ${e}`); process.exit(1); } }

// manifest.files: checksums of everything else in the package
const manifest = JSON.parse(readFileSync(join(src, 'manifest.json'), 'utf8')), files = {};
for (const p of packed) if (p !== 'manifest.json' && fileType(p) !== 'doc') files[p] = createHash('sha256').update(readFileSync(join(src, p))).digest('hex');
manifest.files = files;
const entries = packed.map(p => [p, p === 'manifest.json' ? Buffer.from(JSON.stringify(manifest, null, 2) + '\n') : readFileSync(join(src, p))]);

writeFileSync(out, zip(entries));
if (srcZip) { // the whole source folder, plus pet-source.json so the app recognises it and points to the runtime package
  const marker = Buffer.from(JSON.stringify({ format: 'pet.story.source', id: manifest.id, version: manifest.version, runtimePackage: `${manifest.id}-${manifest.version}.zip` }, null, 2) + '\n');
  writeFileSync(srcZip, zip([['pet-source.json', marker], ...all.filter(p => !/(^|\/)\.DS_Store$/.test(p) && p !== 'pet-source.json').map(p => [p, readFileSync(join(src, p))])]));
}

// check the written ZIP exactly as the app would
const bytes = new Uint8Array(readFileSync(out)), Z = await readPackageZip(bytes);
if (Z.errors.length) { console.error(Z.errors.join('\n')); process.exit(1); }
const P = await parsePackage(Z.files), catalog = { ...engineCatalog() };
if (romPaths.length) Object.assign(catalog, await romCatalog(romPaths));
const V = validatePackage(P, catalog);
if (romPath && !V.errors.length) floorChecks(P, catalog, V);
for (const w of V.warnings) console.log('warning: ' + w);
for (const e of V.errors) console.log('ERROR: ' + e);
if (V.errors.length) { console.log(`${V.errors.length} error(s): ${out} is NOT importable`); process.exit(1); }
const C = compilePackage(P);
console.log(`${manifest.id} ${manifest.version} (saveSchema ${manifest.saveSchema}): ${entries.length} files, ${bytes.length} bytes, ` +
  `${Object.keys(C.scenario.events).length} events, ${Object.keys(C.areas).length} areas, ${Object.keys(C.scenario.encounters).length} encounters — OK${romPath ? ' (ROM-checked)' : ''}`);

async function romCatalog(paths) {
  const { decodeMap } = await import('../src/rom/overworld.mjs'), { identify } = await import('../src/rom/gba.mjs');
  const reg = JSON.parse(readFileSync(new URL('../data/registry.json', import.meta.url))), humanMaps = new Set(), games = {}, cache = new Map();
  for (const path of paths) {
    const rom = new Uint8Array(readFileSync(path)), id = identify(rom)?.id, S = reg.overworld.sources[id]; if (!S) { console.error(`${path}: not a ROM with maps`); process.exit(2); }
    const game = S.game || 'bn6'; if (games[game]) continue;
    const hs = S.human && (game !== 'bn6' ? { ...S, ...S.human, mapObjects: null } : { ...S.human, collision: S.collision, floorHeight: S.floorHeight, layerPriority: S.layerPriority });
    const dec = (src, g, m) => { const k = `${game}/${src === hs ? 'h' : 'n'}/${g}/${m}`; if (!cache.has(k)) { try { cache.set(k, decodeMap(rom, src, g, m)); } catch { cache.set(k, null); } } return cache.get(k); };
    games[game] = { human: (g, m) => hs ? dec(hs, g, m) : null, net: (g, m) => dec(S, g, m) };
    // which human maps exist: each group's warp table has one entry per map (the catalogue reads the same); no decode here —
    // decoding every map of several games at once runs out of memory. Referenced maps are decoded later, once each.
    if (hs) { const u32 = o => (rom[o] | rom[o + 1] << 8 | rom[o + 2] << 16 | rom[o + 3] << 24) >>> 0;
      for (const [k, a] of Object.entries(hs.areas)) { if (!a.warps) continue; const g = parseInt(k, 16);
        for (let m = 0; m < 32; m++) { const q = u32(parseInt(a.warps, 16) + 4 * m); if (q === 0) continue; /* a gap (BN1's school has no map 4) */ if (q >>> 24 !== 8) break; humanMaps.add(`${game}/${g}/${m}`); } } }
  }
  games.train = { human: (g, m) => TRAIN_ROOMS_NET.map(g, m), net: () => null }; // the app's own subway rooms
  return { humanMaps, romGames: Object.keys(games).filter(g => g !== 'train'), humanMap: (game, g, m) => games[game]?.human(g, m) || null, netMap: (game, g, m) => games[game]?.net(g, m) || null, hasGame: game => !!games[game] };
}
function floorChecks(P, catalog, V) {
  const A = P.records.area || {}, on = (ref, at, where) => { const r = parseRef(ref); if (!r || !catalog.hasGame(r.game)) return; const M = catalog.humanMap(r.game, r.group, r.map); if (M && M.floorAt(at.x, at.y, at.z ?? 0) === null) V.errors.push(`${where}: (${at.x}, ${at.y}, ${at.z ?? 0}) is not on the floor of ${ref}`); };
  for (const [id, a] of Object.entries(A)) { for (const [s, at] of Object.entries(a.spawns || {})) on(a.map, at, `area ${id} spawn ${s}`); const r = parseRef(a.map); if (r && !catalog.hasGame(r.game)) V.warnings.push(`area ${id}: no ${r.game.toUpperCase()} ROM given, so its spawns weren't floor-checked`); }
  for (const [id, p] of Object.entries(P.records.placement || {})) if (A[p.area]) on(A[p.area].map, p.at, `placement ${id}`);
  for (const [id, n] of Object.entries(P.records.net || {})) { const r = parseRef(n.map); if (!r || !catalog.hasGame(r.game)) continue; const M = catalog.netMap(r.game, r.group, r.map); if (!M) { V.errors.push(`net ${id}: ${n.map} doesn't decode`); continue; } for (const Z of n.zones || []) if (M.floorAt(Z.x, Z.y, 0) === null) V.errors.push(`net ${id} zone ${Z.id}: centre is not on the floor`); }
}

// A plain ZIP (deflate, fixed 2026-01-01 timestamps so the same source gives the same bytes).
function zip(list) {
  const parts = [], dir = []; let off = 0; const T = 0, D = ((2026 - 1980) << 9) | (1 << 5) | 1;
  for (const [name, data] of list) {
    const nb = Buffer.from(name), comp = deflateRawSync(data, { level: 9 }), crc = crc32(data);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0, 6); h.writeUInt16LE(8, 8); h.writeUInt16LE(T, 10); h.writeUInt16LE(D, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nb.length, 26); h.writeUInt16LE(0, 28);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(0x031E, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0, 8); c.writeUInt16LE(8, 10); c.writeUInt16LE(T, 12); c.writeUInt16LE(D, 14); c.writeUInt32LE(crc, 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE((0o100644 << 16) >>> 0, 38); c.writeUInt32LE(off, 42);
    parts.push(h, nb, comp); dir.push(c, nb); off += 30 + nb.length + comp.length;
  }
  const cd = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(list.length, 8); e.writeUInt16LE(list.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, e]);
}
