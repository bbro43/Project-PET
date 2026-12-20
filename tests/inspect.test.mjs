// F56: the real world's descriptions (src/rom/inspect.mjs). Byte strings taken from the decoded BN1 / BN3 archives.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { oldText } from '../src/rom/inspect.mjs';
const hex = s => Uint8Array.from(s.split(' ').map(x => parseInt(x, 16)));
test('BN3: flag checks before the text are passed over; lines, pages and punctuation', () => {
  // BN3 Blue map 0/2 text 0xE0: "Mom's collection of / cooking utensils is / arranged here"
  const d = hex('f3 00 5e 12 e7 ff f1 00 17 33 31 50 37 00 27 33 30 30 29 27 38 2d 33 32 00 33 2a e8 27 33 33 2f 2d 32 2b 00 39 38 29 32 37 2d 30 37 00 2d 37 e8 25 36 36 25 32 2b 29 28 00 2c 29 36 29 eb e7');
  assert.deepEqual(oldText(d, 0, d.length, 'bn3'), [["Mom's collection of", 'cooking utensils is', 'arranged here']]);
});
test('BN1: its own alphabet and two-byte punctuation', () => {
  // BN1 map 0/0 text 0xDD: "A cleanup schedule. / I hope I don't get / ..."
  const d = hex('f2 00 5f 00 7b 84 7d 79 86 8d 88 00 8b 7b 80 7d 7c 8d 84 7d e5 16 e8 67 00 80 87 88 7d 00 67 00 7c 87 86 e5 0a 8c 00 7f 7d 8c eb e7');
  assert.deepEqual(oldText(d, 0, d.length, 'bn1'), [['A cleanup schedule.', "I hope I don't get"]]);
});
test('a text with no words gives nothing (the area fallback shows)', () => {
  assert.equal(oldText(hex('f3 33 73 73 f6 ff e7'), 0, 7, 'bn3'), null);
});
