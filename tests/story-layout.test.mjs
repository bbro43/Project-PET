import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutPages, sentences } from '../src/story/layout.mjs';

const measure = s => s.length * 6; // a fixed-advance stand-in for the chat font
const opt = { measure, maxW: 176 };

test('F21: one sentence per line when they fit; whole sentences per page; nothing dropped or squeezed', () => {
  assert.deepEqual(layoutPages([["Happy birthday! I'm", "MegaMan! I'm your NetNavi!"]], { ...opt, flow: true }), [['Happy birthday!', "I'm MegaMan!", "I'm your NetNavi!"]]);
  assert.deepEqual(layoutPages([["That's him. Tomorrow's his birthday."]], opt), [["That's him.", "Tomorrow's his birthday."]]);
  const mom = layoutPages([["Your dad stayed up late to get him here in time. He's waiting for you downstairs."]], opt);
  assert.deepEqual(mom, [['Your dad stayed up late', 'to get him here in time.'], ["He's waiting for", 'you downstairs.']]);
  for (const P of [mom]) for (const p of P) for (const l of p) assert.ok(measure(l) <= 176);
  assert.equal(mom.flat().join(' '), "Your dad stayed up late to get him here in time. He's waiting for you downstairs.");
});

test('F21: long sentences take more pages; authored page breaks stay; the question keeps a line free; titles are not sentence ends', () => {
  const long = 'word '.repeat(60).trim() + '.';
  const P = layoutPages([[long]], opt); assert.ok(P.length >= 3); assert.ok(P.every(p => p.length <= 3)); assert.equal(P.flat().join(' '), long);
  assert.deepEqual(layoutPages([['First page.'], ['Second page.']], opt), [['First page.'], ['Second page.']]);
  const q = layoutPages([['One. Two. Three.']], { ...opt, askLast: true }); assert.ok(q.at(-1).length <= 2);
  assert.deepEqual(sentences('I could hear Ms. Mari from the stairs. Yes!'), ['I could hear Ms. Mari from the stairs.', 'Yes!']);
});
