// Local-only: verifies registry offsets against real ROMs. Skipped unless ROM_DIR
// points at a folder of .gba files. ROMs are never committed.
//   ROM_DIR=/path/to/roms node --test tests/rom.local.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { identify } from '../src/rom/gba.mjs';
import { lz77 } from '../src/rom/lz77.mjs';
import { sequenceCount, sequenceFrames, decodeFrame } from '../src/rom/sprite.mjs';

const dir = process.env.ROM_DIR;
const registry = JSON.parse(readFileSync(new URL('../data/registry.json', import.meta.url)));

test('registry sprite blocks match ROM bytes and decode cleanly', { skip: !dir && 'ROM_DIR not set' }, () => {
  const roms = {};
  for (const f of readdirSync(dir).filter(f => /\.gba$/i.test(f))) {
    const rom = new Uint8Array(readFileSync(join(dir, f)));
    const g = identify(rom);
    if (g) roms[g.id] = rom;
  }
  let checked = 0;
  for (const [key, sprite] of Object.entries(registry.sprites)) {
    for (const [game, src] of Object.entries(sprite.sources)) {
      const rom = roms[game];
      if (!rom) continue;
      const off = parseInt(src.offset, 16);
      const bytes = src.compression === 'lz77' ? lz77(rom, off) : rom.subarray(off, off + src.bytes);
      assert.equal(createHash('sha256').update(bytes).digest('hex'), src.sha256, `${key}/${game} hash`);
      const block = src.compression === 'lz77' ? 4 : 0;
      for (let seq = 0; seq < sequenceCount(bytes, block); seq++) {
        for (const rec of sequenceFrames(bytes, block, seq)) assert.ok(decodeFrame(bytes, rec).width > 0);
      }
      checked++;
    }
  }
  assert.ok(checked > 0, 'no registry entries matched the supplied ROMs');
});

test('bn6-viruses.mjs sprite hashes match both BN6 ROMs', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { default: BN6 } = await import('../data/bn6-viruses.mjs');
  let checked = 0;
  for (const f of readdirSync(dir).filter(f => /\.gba$/i.test(f))) {
    const rom = new Uint8Array(readFileSync(join(dir, f)));
    if (!['bn6f', 'bn6g'].includes(identify(rom)?.id)) continue;
    for (const [name, fam] of Object.entries(BN6.families)) {
      if (fam.sprite.compression !== 'lz77') continue;
      const bytes = lz77(rom, parseInt(fam.sprite.offset, 16));
      assert.equal(createHash('sha256').update(bytes).digest('hex'), fam.sprite.sha256, name);
      checked++;
    }
  }
  assert.ok(checked > 0);
});

test('navi-sprites.json blocks match ROM bytes', { skip: !dir && 'ROM_DIR not set' }, () => {
  const doc = JSON.parse(readFileSync(new URL('../data/navi-sprites.json', import.meta.url)));
  const roms = {};
  for (const f of readdirSync(dir).filter(f => /\.gba$/i.test(f))) {
    const rom = new Uint8Array(readFileSync(join(dir, f)));
    const g = identify(rom);
    if (g) roms[g.id] = rom;
  }
  let checked = 0;
  for (const [name, navi] of Object.entries(doc.navis)) {
    for (const game of Object.values(navi.games)) {
      for (const [id, src] of Object.entries(game.sources)) {
        const rom = roms[id];
        if (!rom) continue;
        const off = parseInt(src.offset, 16);
        const bytes = src.compression === 'lz77' ? lz77(rom, off) : rom.subarray(off, off + src.bytes);
        assert.equal(createHash('sha256').update(bytes).digest('hex'), src.sha256, `${name} ${id}`);
        checked++;
      }
    }
  }
  assert.ok(checked >= 100, `only ${checked} checked`);
});

test('BN5 P.A. recipes: the library archive reads with codes, five entries a PA (both versions)', async t => {
  const { recipes5 } = await import('../src/rom/menus.mjs');
  const fs = await import('node:fs'), d = dir;
  if (!d) { t.skip('ROM_DIR not set'); return; }
  for (const [f, at] of [['Protoman', '6EFE48'], ['Colonel', '6F1104']]) {
    const path = `${d}/Megaman Battle Network 5 - Team ${f} (U).gba`;
    if (!fs.existsSync(path)) { t.skip('no BN5 ROM'); return; }
    const R = recipes5(new Uint8Array(fs.readFileSync(path)), at);
    assert.deepEqual(R.recipe(0, 0), ['Cannon  A', 'Cannon  B', 'Cannon  C']);
    assert.equal(R.count(19), 2); assert.deepEqual(R.recipe(19, 1), ['Sword   L', 'WideBldeL', 'LongBldeL']);
    assert.deepEqual(R.recipe(27, 0), ['TimeBom1H', 'TimeBom2H', 'TimeBom3H']);
  }
});

test('cyberworld: a long random walk never leaves the floor (Central Area 1 and 2)', { skip: !dir && 'ROM_DIR not set' }, async () => {
  const { decodeMap } = await import('../src/rom/overworld.mjs');
  const { createWorld, stepWorld } = await import('../src/ui/cyberworld.mjs');
  const f = readdirSync(dir).find(n => /Falzar/i.test(n) && n.endsWith('.gba')); if (!f) return;
  const rom = new Uint8Array(readFileSync(join(dir, f))), src = registry.overworld.sources.bn6f;
  for (const [g, mp] of [[0x90, 0], [0x91, 0]]) {
    const m = decodeMap(rom, src, g, mp), legal = new Set(['0,0']), q = [[0, 0]];
    while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + a) + ',' + (y + b); if (!legal.has(k) && m.walkable((x + a) * 8 + 4, (y + b) * 8 + 4)) { legal.add(k); q.push([x + a, y + b]); } } }
    const w = createWorld({ map: () => m }), D = ['up', 'down', 'left', 'right', 'up,left', 'up,right', 'down,left', 'down,right'];
    let s = 12345, keys = []; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (let i = 0; i < 100000; i++) {
      if (i % 40 === 0) keys = [...D[Math.floor(rnd() * 8)].split(','), ...(rnd() < 0.5 ? ['b'] : [])];
      stepWorld(w, new Set(keys));
      assert.ok(legal.has(Math.floor(w.x / 8) + ',' + Math.floor(w.y / 8)), `off the floor at ${w.x},${w.y} (map ${g.toString(16)}-${mp})`);
    }
  }
});
