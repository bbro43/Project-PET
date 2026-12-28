// The page and the service worker both start from release.js: an empty or broken one stops the app (it happened for minutes on 27 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

test('release.js names an app version with notes, and an assets version', () => {
  const self = {}; vm.runInNewContext(readFileSync('release.js', 'utf8'), { self });
  const R = self.PROJECT_PET_RELEASE; assert.ok(R, 'release.js sets PROJECT_PET_RELEASE');
  assert.match(R.app, /^\d+\.\d+\.\d+$/); assert.match(R.assets, /^\d+$/); assert.equal(self.SIGNAL_YARD_RELEASE, R);
  assert.ok(existsSync(`documentation/releases/${R.app}.md`), `release notes for ${R.app}`);
});
