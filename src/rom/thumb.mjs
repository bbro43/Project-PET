// A small GBA Thumb interpreter, for running a game routine on its own data (the cyberworld's wall collision,
// checkCollision_8030b6a and its BN5 / BN4 copies). It runs the ROM's own code on the device; nothing of the game is
// kept in the app. Covers the whole Thumb instruction set except SWI and the coprocessor forms; ARM code is not run.
// Memory: the ROM at 0x08000000, EWRAM (256 KB) at 0x02000000, IWRAM (32 KB) at 0x03000000.

export function createThumb(rom) {
  const ew = new Uint8Array(0x40000), iw = new Uint8Array(0x8000);
  const r = new Int32Array(16); let N = 0, Z = 0, C = 0, V = 0;
  const stubs = new Map(); // address → function(cpu) run instead of the code there (then returns to lr)
  const region = a => { a >>>= 0; const h = a >>> 24;
    if (h === 2) return [ew, a & 0x3FFFF]; if (h === 3) return [iw, a & 0x7FFF];
    if (h === 8 || h === 9) return [rom, a & 0x1FFFFFF]; throw new Error('thumb: no memory at 0x' + a.toString(16)); };
  const r8 = a => { const [m, o] = region(a); return m[o] ?? 0; };
  const r16 = a => { const [m, o] = region(a & ~1); return (m[o] ?? 0) | ((m[o + 1] ?? 0) << 8); };
  const r32 = a => { const [m, o] = region(a & ~3); return ((m[o] ?? 0) | ((m[o + 1] ?? 0) << 8) | ((m[o + 2] ?? 0) << 16) | ((m[o + 3] ?? 0) << 24)) | 0; };
  const w8 = (a, v) => { const [m, o] = region(a); if (m === rom) throw new Error('thumb: write to ROM'); m[o] = v & 0xFF; };
  const w16 = (a, v) => { a &= ~1; w8(a, v); w8(a + 1, v >> 8); };
  const w32 = (a, v) => { a &= ~3; w8(a, v); w8(a + 1, v >> 8); w8(a + 2, v >> 16); w8(a + 3, v >> 24); };
  const nz = v => { v |= 0; N = v < 0 ? 1 : 0; Z = v === 0 ? 1 : 0; return v; };
  const add = (a, b, c = 0) => { const s = (a >>> 0) + (b >>> 0) + c; const res = s | 0; C = s > 0xFFFFFFFF ? 1 : 0; V = ((a ^ res) & (b ^ res)) < 0 ? 1 : 0; return nz(res); };
  const sub = (a, b, c = 1) => add(a, ~b, c);
  const cond = c => [Z, !Z, C, !C, N, !N, V, !V, C && !Z, !C || Z, N === V, N !== V, !Z && N === V, Z || N !== V][c];

  const RET = 0x0EFFFFF0; // a return address outside memory: the call is over when pc reaches it
  function call(addr, args = [], max = 200000) {
    args.forEach((v, i) => { r[i] = v; });
    r[13] = 0x03007F00; r[14] = RET | 1; let pc = addr & ~1;
    for (let n = 0; n < max; n++) {
      if ((pc | 1) === (RET | 1)) return r[0];
      if (api.trace) api.trace(pc); // debugging hook (tools)
      const stub = stubs.get(pc >>> 0); if (stub) { stub(api); pc = r[14] & ~1; continue; }
      const op = r16(pc); pc += 2; r[15] = pc + 2; // pc reads as the instruction's address + 4
      const t = op >> 13;
      if (t === 0) {
        if ((op >> 11) === 3) { // add / sub register or 3-bit immediate
          const rd = op & 7, rs = r[(op >> 3) & 7], v = (op & 0x400) ? (op >> 6) & 7 : r[(op >> 6) & 7];
          r[rd] = (op & 0x200) ? sub(rs, v) : add(rs, v);
        } else { // shifts by immediate
          const rd = op & 7, rs = r[(op >> 3) & 7], sh = (op >> 6) & 31, k = (op >> 11) & 3; let v;
          if (k === 0) { if (sh) C = (rs >>> (32 - sh)) & 1; v = rs << sh; }
          else if (k === 1) { const s = sh || 32; C = (rs >>> (s - 1)) & 1; v = s === 32 ? 0 : rs >>> s; }
          else { const s = sh || 32; C = (rs >> Math.min(s - 1, 31)) & 1; v = s === 32 ? rs >> 31 : rs >> s; }
          r[rd] = nz(v);
        }
      } else if (t === 1) { // mov / cmp / add / sub 8-bit immediate
        const rd = (op >> 8) & 7, im = op & 0xFF, k = (op >> 11) & 3;
        if (k === 0) r[rd] = nz(im); else if (k === 1) sub(r[rd], im); else if (k === 2) r[rd] = add(r[rd], im); else r[rd] = sub(r[rd], im);
      } else if ((op >> 10) === 0x10) { // ALU operations
        const rd = op & 7, rs = r[(op >> 3) & 7], d = r[rd], k = (op >> 6) & 15;
        switch (k) {
          case 0: r[rd] = nz(d & rs); break; case 1: r[rd] = nz(d ^ rs); break;
          case 2: { const s = rs & 0xFF; if (s) { C = s <= 32 ? (d >>> (32 - s)) & 1 : 0; r[rd] = nz(s >= 32 ? 0 : d << s); } else nz(d); break; }
          case 3: { const s = rs & 0xFF; if (s) { C = s <= 32 ? (d >>> (s - 1)) & 1 : 0; r[rd] = nz(s >= 32 ? 0 : d >>> s); } else nz(d); break; }
          case 4: { const s = rs & 0xFF; if (s) { C = (d >> Math.min(s - 1, 31)) & 1; r[rd] = nz(d >> Math.min(s, 31)); } else nz(d); break; }
          case 5: r[rd] = add(d, rs, C); break; case 6: r[rd] = sub(d, rs, C); break;
          case 7: { const s = rs & 31; r[rd] = nz(s ? (d >>> s) | (d << (32 - s)) : d); break; }
          case 8: nz(d & rs); break; case 9: r[rd] = sub(0, rs); break; case 10: sub(d, rs); break; case 11: add(d, rs); break;
          case 12: r[rd] = nz(d | rs); break; case 13: r[rd] = nz(Math.imul(d, rs)); break; case 14: r[rd] = nz(d & ~rs); break; case 15: r[rd] = nz(~rs); break;
        }
      } else if ((op >> 10) === 0x11) { // high registers, bx
        const k = (op >> 8) & 3, rd = (op & 7) | ((op >> 4) & 8), rs = (op >> 3) & 15, v = r[rs];
        if (k === 0) { r[rd] = r[rd] + v; if (rd === 15) pc = r[15] & ~1; }
        else if (k === 1) sub(r[rd], v);
        else if (k === 2) { if (rd === 15) pc = v & ~1; else r[rd] = v; }
        else { if (!(v & 1)) throw new Error('thumb: bx to ARM code at 0x' + (v >>> 0).toString(16)); pc = v & ~1; }
      } else if ((op >> 11) === 9) r[(op >> 8) & 7] = r32(((r[15] & ~3) + (op & 0xFF) * 4)); // ldr pc-relative
      else if ((op >> 12) === 5) { // load / store with register offset
        const rd = op & 7, a = r[(op >> 3) & 7] + r[(op >> 6) & 7], k = (op >> 9) & 7;
        switch (k) { case 0: w32(a, r[rd]); break; case 1: w16(a, r[rd]); break; case 2: w8(a, r[rd]); break; case 3: r[rd] = (r8(a) << 24) >> 24; break;
          case 4: r[rd] = r32(a); break; case 5: r[rd] = r16(a); break; case 6: r[rd] = r8(a); break; case 7: r[rd] = (r16(a) << 16) >> 16; break; }
      } else if ((op >> 13) === 3) { // load / store word or byte, immediate offset
        const rd = op & 7, b = r[(op >> 3) & 7], im = (op >> 6) & 31, byte = op & 0x1000, ld = op & 0x800;
        if (byte) { if (ld) r[rd] = r8(b + im); else w8(b + im, r[rd]); } else { if (ld) r[rd] = r32(b + im * 4); else w32(b + im * 4, r[rd]); }
      } else if ((op >> 12) === 8) { const rd = op & 7, a = r[(op >> 3) & 7] + ((op >> 6) & 31) * 2; if (op & 0x800) r[rd] = r16(a); else w16(a, r[rd]); }
      else if ((op >> 12) === 9) { const rd = (op >> 8) & 7, a = r[13] + (op & 0xFF) * 4; if (op & 0x800) r[rd] = r32(a); else w32(a, r[rd]); }
      else if ((op >> 12) === 10) r[(op >> 8) & 7] = ((op & 0x800) ? r[13] : (r[15] & ~3)) + (op & 0xFF) * 4;
      else if ((op >> 8) === 0xB0) r[13] += (op & 0x80) ? -(op & 0x7F) * 4 : (op & 0x7F) * 4;
      else if ((op >> 12) === 11 && ((op >> 9) & 3) === 2) { // push / pop
        const list = op & 0xFF, extra = op & 0x100;
        if (!(op & 0x800)) { let n = 0; for (let i = 0; i < 8; i++) if (list & (1 << i)) n++; if (extra) n++;
          r[13] -= n * 4; let a = r[13]; for (let i = 0; i < 8; i++) if (list & (1 << i)) { w32(a, r[i]); a += 4; } if (extra) w32(a, r[14]); }
        else { let a = r[13]; for (let i = 0; i < 8; i++) if (list & (1 << i)) { r[i] = r32(a); a += 4; } if (extra) { pc = r32(a) & ~1; a += 4; } r[13] = a; }
      } else if ((op >> 12) === 12) { // ldmia / stmia
        const rb = (op >> 8) & 7; let a = r[rb];
        for (let i = 0; i < 8; i++) if (op & (1 << i)) { if (op & 0x800) r[i] = r32(a); else w32(a, r[i]); a += 4; }
        if (!((op & 0x800) && (op & (1 << rb)))) r[rb] = a;
      } else if ((op >> 12) === 13) { const c = (op >> 8) & 15; if (c === 15) throw new Error('thumb: swi');
        if (cond(c)) pc = r[15] + (((op & 0xFF) << 24) >> 23); }
      else if ((op >> 11) === 0x1C) pc = r[15] + (((op & 0x7FF) << 21) >> 20);
      else if ((op >> 11) === 0x1E) r[14] = r[15] + (((op & 0x7FF) << 21) >> 9);
      else if ((op >> 11) === 0x1F) { const t2 = r[14] + ((op & 0x7FF) << 1); r[14] = pc | 1; pc = t2 & ~1; }
      else throw new Error('thumb: unknown instruction 0x' + op.toString(16) + ' at 0x' + (pc - 2).toString(16));
    }
    throw new Error('thumb: call to 0x' + addr.toString(16) + ' ran too long');
  }
  const api = { r, call, stubs, r8, r16, r32, w8, w16, w32, ew, iw, flags: { get Z() { return Z; }, set Z(v) { Z = v ? 1 : 0; } } };
  return api;
}
