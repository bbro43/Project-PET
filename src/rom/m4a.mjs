// GBA "MusicPlayer2000" (m4a / Sappy) data as BN6 stores it (dism-exe/bn6f: m4a_SongNumStart, sound_MusicTable).
// Read on device from the imported ROM; nothing here is game audio, only the format.
//   song table   : 8 bytes a song: u32 song header, u16 player (music 0x1F, sound effects their own), u16 —
//   song header  : u8 tracks, u8 blocks, u8 priority, u8 reverb, u32 voice group, u32 track[tracks]
//   voice (12 B) : u8 type, u8 base key, u8 —, u8 pan / sweep, u32 sample / duty / wave / period / sub-group,
//                  u32 key map (key-split) or u8 attack, decay, sustain, release
//   reverb       : header byte 3; bit 7 set → the song's own reverb level (bits 0–6, of 128)
//   sample       : u16 0, u16 loop flag (0x4000), u32 frequency × 1024 (at key 60), u32 loop start, u32 length, s8 data
const u8 = (b, o) => b[o];
const u32 = (b, o) => (b[o] | b[o + 1] << 8 | b[o + 2] << 16 | b[o + 3] << 24) >>> 0;
const off = p => p - 0x8000000;

// Wait / note lengths in ticks (24 a quarter note): commands 0x80 + i wait LEN[i], 0xCF + i (i ≥ 1) play a note LEN[i] long.
export const LEN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 28, 30, 32, 36, 40, 42, 44, 48, 52, 54, 56, 60, 64, 66, 68, 72, 76, 78, 80, 84, 88, 90, 92, 96];

export function songHeader(rom, table, id) {
  const p = u32(rom, off(table) + 8 * id);
  if (p < 0x8000000 || p >= 0x8000000 + rom.length) return null;
  const h = off(p), n = u8(rom, h);
  return { id, addr: p, priority: u8(rom, h + 2), reverb: u8(rom, h + 3), voices: u32(rom, h + 4),
    tracks: Array.from({ length: n }, (_, k) => u32(rom, h + 8 + 4 * k)) };
}

export function voice(rom, group, index) {
  const o = off(group) + 12 * index;
  const type = u8(rom, o), v = { type, key: u8(rom, o + 1), pan: u8(rom, o + 3), ptr: u32(rom, o + 4),
    attack: u8(rom, o + 8), decay: u8(rom, o + 9), sustain: u8(rom, o + 10), release: u8(rom, o + 11) };
  if (type === 0x40) v.keyMap = u32(rom, o + 8);
  return v;
}

// The voice that sounds a key: key-split groups pick by the key map, drum sets by the key itself (and play at the drum's own key).
export function resolveVoice(rom, group, index, key) {
  let v = voice(rom, group, index), k = key, fixedKey = false;
  for (let guard = 0; guard < 3 && (v.type === 0x40 || v.type === 0x80); guard++) {
    if (v.type === 0x40) v = voice(rom, v.ptr, u8(rom, off(v.keyMap) + key));
    else { v = voice(rom, v.ptr, key); k = v.key; fixedKey = true; }
  }
  return { v, key: k, fixedKey };
}

const sampleCache = new WeakMap();
export function sample(rom, ptr) {
  let m = sampleCache.get(rom); if (!m) sampleCache.set(rom, m = new Map());
  if (m.has(ptr)) return m.get(ptr);
  const o = off(ptr);
  if (o < 0 || o + 16 > rom.length) return null;
  const loop = (u8(rom, o + 3) & 0x40) !== 0, freq = u32(rom, o + 4) / 1024, loopStart = u32(rom, o + 8), len = u32(rom, o + 12);
  if (!len || len > 0x200000 || o + 16 + len > rom.length) return null;
  const data = new Float32Array(len);
  for (let i = 0; i < len; i++) { const b = rom[o + 16 + i]; data[i] = (b < 128 ? b : b - 256) / 128; }
  const s = { freq, loop, loopStart, data };
  m.set(ptr, s); return s;
}

// Programmable wave (PSG channel 3): 16 bytes, 32 4-bit steps, high nibble first.
export function wave(rom, ptr) {
  const o = off(ptr), out = new Float32Array(32);
  for (let i = 0; i < 16; i++) { const b = rom[o + i]; out[2 * i] = ((b >> 4) - 7.5) / 7.5; out[2 * i + 1] = ((b & 15) - 7.5) / 7.5; }
  return out;
}

// A track's interpreter. step() runs one tick: commands until the next wait, calling `on` for what sounds.
export class Track {
  constructor(rom, pc) {
    Object.assign(this, { rom, pc: off(pc), stack: [], wait: 0, done: false, last: 0, key: 60, vel: 127, gate: 0,
      voice: 0, vol: 100, pan: 64, bend: 64, bendRange: 2, keyShift: 0, tune: 64, mod: 0, lfoSpeed: 22, repeat: new Map(),
      modT: 0, lfoDelay: 0, lfoDelayC: 0, lfoSpeedC: 0, modM: 0 });
  }
  byte() { return this.rom[this.pc++]; }
  peekArg() { return this.rom[this.pc] < 0x80; }
  word() { const v = u32(this.rom, this.pc); this.pc += 4; return v; }
  step(on) {
    if (this.done) return;
    let guard = 0;
    while (this.wait === 0 && !this.done && guard++ < 512) {
      let cmd = this.rom[this.pc];
      if (cmd < 0x80) cmd = this.last; else { this.pc++; if (cmd >= 0xBD) this.last = cmd; }
      if (cmd >= 0x80 && cmd <= 0xB0) { this.wait = LEN[cmd - 0x80]; break; }
      switch (cmd) {
        case 0xB1: this.done = true; on.end?.(this); return;
        case 0xB2: { const p = this.word(); on.loop?.(this, p); this.pc = off(p); break; }
        case 0xB3: { const p = this.word(); this.stack.push(this.pc); this.pc = off(p); break; }
        case 0xB4: if (this.stack.length) this.pc = this.stack.pop(); break;
        case 0xB5: { const at = this.pc - 1, n = this.byte(), p = this.word(), c = (this.repeat.get(at) || 0) + 1;
          if (c < n) { this.repeat.set(at, c); this.pc = off(p); } else this.repeat.delete(at); break; }
        case 0xB9: this.pc += 3; break;
        case 0xBA: this.byte(); break;
        case 0xBB: { const bpm = this.byte() * 2; on.tempo?.(bpm); break; } // read first: an optional call skips its arguments
        case 0xBC: { const b = this.byte(); this.keyShift = b < 128 ? b : b - 256; break; }
        case 0xBD: this.voice = this.byte(); break;
        case 0xBE: this.vol = this.byte(); on.control?.(this); break;
        case 0xBF: this.pan = this.byte(); on.control?.(this); break;
        case 0xC0: this.bend = this.byte(); on.control?.(this); break;
        case 0xC1: this.bendRange = this.byte(); on.control?.(this); break;
        case 0xC2: this.lfoSpeed = this.byte(); break;
        case 0xC3: this.lfoDelay = this.byte(); break; // LFODL
        case 0xC4: this.mod = this.byte(); if (!this.mod) this.clearMod(); on.control?.(this); break; // MOD depth
        case 0xC5: this.modT = this.byte(); this.clearMod(); on.control?.(this); break; // MODT: 0 pitch, 1 volume, 2 pan
        case 0xC8: this.tune = this.byte(); on.control?.(this); break;
        case 0xCD: this.pc += 2; break;
        case 0xCE: { const k = this.peekArg() ? this.byte() : null; on.off?.(this, k == null ? null : k); break; }
        default:
          if (cmd >= 0xCF) { // note (0xCF = tie: held until EOT)
            if (this.peekArg()) { this.key = this.byte(); if (this.peekArg()) { this.vel = this.byte(); if (cmd !== 0xCF && this.peekArg()) this.gate = this.byte(); else this.gate = 0; } else this.gate = 0; } else this.gate = 0;
            if (this.lfoDelay) { this.lfoDelayC = this.lfoDelay; this.clearMod(); } // ply_note: the LFO waits again from each note
            on.note?.(this, this.key, this.vel, cmd === 0xCF ? null : LEN[cmd - 0xCF] + this.gate);
          } else if (cmd < 0x80) { this.done = true; return; } // no running status to fall back on
          else { /* unused command: no argument */ }
      }
    }
    if (this.wait > 0) this.wait--;
  }
  clearMod() { this.lfoSpeedC = 0; this.modM = 0; }
  // The m4a LFO (MPlayMain, once a tick after the commands): a triangle from the speed counter, scaled by MOD (>> 6).
  // Returns true when modM changed, so the pitch / volume / pan must be set again.
  lfo() {
    if (this.done || !this.mod || !this.lfoSpeed) return false;
    if (this.lfoDelayC) { this.lfoDelayC--; return false; }
    this.lfoSpeedC = (this.lfoSpeedC + this.lfoSpeed) & 0xFF;
    const c = this.lfoSpeedC, r = c < 64 ? c : c < 192 ? 128 - c : c - 256; // (s8) counter, folded at ±64
    const m = (this.mod * r) >> 6;
    if (m === this.modM) return false;
    this.modM = m; return true;
  }
}
