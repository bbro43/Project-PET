// The offline app (sw.js): every module the app imports, directly or through other modules, is in the service worker's
// shell list, so the app starts with no connection. Campaigns, ROMs and saves are not files and are never in the list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
test('every module in the app\'s import graph is in the service worker shell', () => {
  const seen = new Set(), stack = ['src/ui/app.mjs'];
  while (stack.length) { const f = stack.pop(); if (seen.has(f)) continue; seen.add(f); const src = readFileSync(join(root, f), 'utf8');
    for (const m of src.matchAll(/(?:import|export)[^'"`;]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)) { const s = m[1] || m[2]; if (!s.startsWith('.')) continue; const p = normalize(join(dirname(f), s)); assert.ok(existsSync(join(root, p)), `${f} imports ${s}`); stack.push(p); } }
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  const missing = [...seen, 'data/registry.json', 'index.html', 'release.js'].filter(f => !sw.includes(`'${f}'`));
  assert.deepEqual(missing, []);
  assert.ok(seen.has('src/story/runtime.mjs') && seen.has('src/story/packages.mjs'), 'Story Mode is in the graph');
  assert.ok(!/\.zip'|\.gba'|pet\.story/.test(sw), 'no campaign, ROM or save in the shell');
});
