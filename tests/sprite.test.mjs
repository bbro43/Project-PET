import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeFrame } from '../src/rom/sprite.mjs';

// A one-piece frame whose OAM entry carries palette offset 1 (high nibble of its 5th byte) draws with the block's
// second palette (Reflect, Shield, the bubble and MegaMan's warp frames rely on this).
test('OAM palette offsets pick the next palettes of the block', () => {
  const data = new Uint8Array(256);
  const tiles = 0, pals = 40, sub = 120, oam = 140;
  data[tiles] = 32; for (let i = 0; i < 32; i++) data[tiles + 4 + i] = 0x11; // one 8×8 tile of colour 1
  data[pals] = 32;
  const put = (o, v) => { data[o] = v & 255; data[o + 1] = v >> 8; };
  put(pals + 4 + 2, 0x001F);      // palette 0, colour 1: red
  put(pals + 4 + 32 + 2, 0x7C00); // palette 1, colour 1: blue
  data[sub] = 4; data[sub + 4] = 0;              // subanim table → OAM list 0
  data[oam] = 4; data.set([0, 0, 0, 0, 0x10, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF], oam + 4); // tile 0 at (0,0), 8×8, palette +1
  const f = decodeFrame(data, { tiles, palettes: pals, subanim: sub, oam, ticks: 1, flags: 0x80 });
  assert.deepEqual([...f.rgba.slice(0, 3)], [0, 0, 255]);
});
