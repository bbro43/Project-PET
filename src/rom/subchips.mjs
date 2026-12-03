// BN6 SubChips: items 0x80–0x85 (sub_8124384 lists them for the PET's SubChip menu, DispatchSubChipMenu8123F5C), their names,
// descriptions and the menu's and mystery data's own messages, all read from the ROM (data/registry.json overworld.sources
// .<id>.subchips). Rules from the code:
// - carry limit: every SubChip up to the count of item 0x75 (SubMem; GiveItem 0x803CD9C), 4 on a new game (0x803CD74);
// - MiniEnrg heals 50, FullEnrg to max HP (sub_8124624), 1 HP a frame, B finishes at once (submenu_subchip_81241A0); not
//   with HP full ("Let's not use it yet.");
// - SneakRun: 6000 frames (S2001c04 +0x24); an encounter whose level (BattleSettings byte 1) is below (base max HP + 4) / 5
//   is dropped (sub_80AA4C0); used again while it runs: "… is in use.";
// - Untrap: armed (EVENT_1709) until trapped mystery data is opened; then the hidden virus is deleted;
// - LocEnemy: 6000 frames (+0x28) of the last battle (+0x1C, copied to +0x2C); each encounter then has a 1 in 2 chance of
//   being that battle; with no last battle: "No viruses around here yet!";
// - Unlocker: needs locked data nearby (sub_809F9BE; else "There isn't any locked data!"), arms EVENT_1708 for it.
import { lz77 } from './lz77.mjs';

export const SUBCHIPS = [0x80, 0x81, 0x82, 0x83, 0x84, 0x85]; // MiniEnrg, FullEnrg, SneakRun, Untrap, LocEnemy, Unlocker
export const SUBMEM = 0x75;
export const SUB = { mini: 0x80, full: 0x81, sneak: 0x82, untrap: 0x83, loc: 0x84, unlock: 0x85 };
export const SUB_RULES = { start: 4, miniHeal: 50, timer: 6000, locChance: 2 };

const hex = h => parseInt(h, 16);
const CHARMAP = { 0x98: '-', 0x9A: '=', 0x9B: ':', 0x9C: '%', 0x9D: '?', 0x9E: '+', 0xA2: '!', 0xA3: '&', 0xA4: ',', 0xA6: '.', 0xA9: "'", 0xAA: '"', 0xAC: '/' };
export const char = b => b === 0 ? ' ' : b <= 10 ? String(b - 1) : b <= 0x24 ? String.fromCharCode(54 + b) : b >= 0x26 && b <= 0x3F ? String.fromCharCode(59 + b) : CHARMAP[b] ?? '';

// A text script read straight through: pages (split where it waits for a key, 0xE7 0x00, and clears, 0xF2), each a list of
// lines (0xE9). 0xFA 01 04 00 prints the Navi's name, 0xFA 00 <item> 00 an item's name (0 = the one passed in). Reading stops
// at the end (0xE6) and at commands that branch to a menu (0xF7 Yes / No, 0xEB, 0xEC, 0xFB start battle) — those choices are
// the app's own controls. 0xEF checks: 0x00 a flag (6 bytes), 0x07 an item count (7), 0x0A a gift (7), 0x0E Zenny (9).
// 0xFA 03 00 03 00 prints a number (`value`).
const LEN = { 0xE8: 2, 0xEA: 3, 0xEE: 4, 0xF8: 3, 0xF5: 3, 0xF1: 3, 0xF4: 5, 0xF0: 2, 0xFC: 2 };
const EF = { 0x00: 6, 0x07: 7, 0x0A: 7, 0x0E: 9, 0x2F: 14 }; // 0x0E: a Zenny gift; 0x2F: the shop's purchase
export function readPages(d, o, end = d.length, { item = '', navi = 'MegaMan', name = () => '', value = '' } = {}) {
  const pages = [['']], add = s => { const p = pages[pages.length - 1]; p[p.length - 1] += s; };
  for (let g = 0; g < 400 && o < end; g++) {
    const b = d[o];
    if (b === 0xE6 || b === 0xF7 || b === 0xEB || b === 0xEC || b === 0xFB || b === 0xFF) break;
    if (b === 0xE7) { o += 2; if (d[o] === 0xF2) o++; pages.push(['']); continue; }
    if (b === 0xF2) { o++; continue; }
    if (b === 0xE9) { pages[pages.length - 1].push(''); o++; continue; }
    if (b === 0xFA && d[o + 1] === 3) { add(value + ' '); o += 5; continue; } // a number from a buffer (the Zenny amount), with its space
    if (b === 0xFA) { add(d[o + 1] === 1 ? navi + ' ' : d[o + 2] ? name(d[o + 2]) : item); o += 4; continue; } // the Navi's name with its space
    if (b === 0xEF) { const n = EF[d[o + 1]]; if (!n) break; o += n; continue; }
    if (b >= 0xE4) { const n = LEN[b]; if (!n) break; o += n; continue; }
    add(char(b)); o++;
  }
  return pages.map(p => p.map(l => l.trimEnd()).filter((l, i, a) => l || i < a.length - 1)).filter(p => p.join('').length > 2); // trailing commands leave a stray character
}
const u16 = (d, o) => d[o] | d[o + 1] << 8;
// An archive: u16 offsets from its start, one script each (compressed ones: LZ77, a 4-byte size first, offsets after it).
export function archive(rom, at, compressed) {
  const d = compressed ? lz77(rom, hex(at)) : rom, base = compressed ? 4 : hex(at);
  return { d, at: i => base + u16(d, base + 2 * i), end: i => base + u16(d, base + 2 * i + 2) };
}

export function decodeSubChips(rom, src) {
  if (!src?.subchips) return null;
  const S = src.subchips, N = archive(rom, S.names, false), D = archive(rom, S.descriptions, true);
  const M = archive(rom, S.menu, true), T = archive(rom, S.mystery, false);
  const name = id => readPages(N.d, N.at(id), N.d.length)[0]?.[0] || '';
  const opts = (item, value) => ({ item: typeof item === 'number' ? name(item) : item || '', name, value });
  return {
    name,
    describe: id => readPages(D.d, D.at(id), D.end(id))[0] || [],
    menu: (i, item) => readPages(M.d, M.at(i), M.end(i), opts(item)), // 0–5 short descriptions, 6 not yet, 7 use?, 8 / 9 recovered, 10 used, 11 in use, 12 no locked data, 13 no viruses
    mystery: (i, item, value) => readPages(T.d, T.at(i), T.end(i), opts(item, value)), // TextScript873D108: 5 locked, 8 Unlocker activated, 16 too many, 17 got a SubChip, 54 accessed (+ Untrap pages), 57 a virus!
  };
}
