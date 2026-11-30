import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Track, LEN } from '../src/rom/m4a.mjs';

// A made-up track: KEYSH 0, TEMPO 75 (150 BPM), VOICE 2, VOL 100, a note N24 key 60 vel 100, wait 24, a tie + EOT, FINE.
test('m4a track: tempo, voice, notes with running status, ties, waits and the end', () => {
  const bytes = [0xBC, 0x00, 0xBB, 0x4B, 0xBD, 0x02, 0xBE, 0x64, 0xE7, 0x3C, 0x64, 0x98, 0xCF, 0x40, 0x50, 0x8C, 0xCE, 0x40, 0xB1];
  const rom = new Uint8Array(0x100); rom.set(bytes, 0x10);
  const T = new Track(rom, 0x8000010), ev = [];
  const on = { tempo: b => ev.push(['tempo', b]), note: (t, k, v, l) => ev.push(['note', t.voice, k, v, l]), off: (t, k) => ev.push(['off', k]), end: () => ev.push(['end']) };
  for (let i = 0; i < 60; i++) T.step(on);
  assert.deepEqual(ev, [['tempo', 150], ['note', 2, 60, 100, LEN[0xE7 - 0xCF]], ['note', 2, 64, 80, null], ['off', 64], ['end']]);
  assert.equal(LEN[0x98 - 0x80], 24);
});
