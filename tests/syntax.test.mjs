import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
// Every shipped script parses (0.162.2: a broken app.mjs passed the other tests and stuck the app on its loading screen)
test('every src/ and data/ module parses', () => {
  const files = [];
  for (const dir of ['src', 'data']) for (const f of readdirSync(dir, { recursive: true })) if (/\.m?js$/.test(f)) files.push(`${dir}/${f}`);
  for (const f of [...files, 'sw.js', 'release.js']) assert.doesNotThrow(() => execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }), f);
});
