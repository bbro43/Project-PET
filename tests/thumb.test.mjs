import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createThumb } from '../src/rom/thumb.mjs';

const prog = hw => { const b = new Uint8Array(0x100); hw.forEach((h, i) => { b[2 * i] = h & 0xFF; b[2 * i + 1] = h >> 8; }); return b; };

test('thumb: a loop with flags and a conditional branch', () => {
  // mov r1,#0 · loop: add r1,r1,r0 · sub r0,#1 · bne loop · add r0,r1,#0 · bx lr
  const cpu = createThumb(prog([0x2100, 0x1809, 0x3801, 0xD1FC, 0x1C08, 0x4770]));
  assert.equal(cpu.call(0x08000000, [5]), 15);
});

test('thumb: bl, push / pop and memory, and stubs', () => {
  // push {lr} · bl +4 (to 0x0A) · str r0,[r2] · pop {pc} · [0x0A] lsl r0,r0,#2 · bx lr
  const cpu = createThumb(prog([0xB500, 0xF000, 0xF802, 0x6010, 0xBD00, 0x0080, 0x4770]));
  assert.equal(cpu.call(0x08000000, [3, 0, 0x02000010]), 12);
  assert.equal(cpu.r32(0x02000010), 12);
  cpu.stubs.set(0x0800000A, c => { c.r[0] = 99; });
  assert.equal(cpu.call(0x08000000, [3, 0, 0x02000010]), 99);
});
