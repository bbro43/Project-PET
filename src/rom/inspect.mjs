// What the games say when Lan checks something in the real world (F56, 20 Dec 2026). Every BN1–6 ROM handles A at a
// coordinate trigger 0xF0 + n the same way (BN6 HandleCoordinateInteractionCutscene 0x8034F22; BN1 0x801875C, BN2
// 0x8023F62, BN3 Blue 0x802A08E / White 0x802A0A6, BN4 Red Sun 0x802A298, BN5 Team ProtoMan 0x803543C): a per-group,
// per-map table of 16 text indices (0xFF = nothing; registry human.inspect.signs: the real-world table, groups from 0),
// then that index in the map's own text archive (registry human.inspect.text: per group, per map — BN6
// chatbox_selectCompTextByMap_8040794 0x804448C; BN1 0x8014D0C (uncompressed), BN2 0x802282C, BN3 Blue 0x80287D8 /
// White 0x80287F0, BN4 Red Sun 0x80523F8, BN5 Team ProtoMan 0x8043C40, BN6 Gregar 0x804445C: LZ77). The archive starts with one u16 offset a text.
// The games run the text as a cutscene; here it is only read: flag and progress checks take their "not set" way (the
// first version of a description), nothing is set, given or started.
import { lz77 } from './lz77.mjs';
import { npcLine } from './npctext.mjs';

// BN1–3 character codes (from the decoded descriptions): 0 space, 1–10 digits 0–9, then the alphabet in two runs.
const ENC = {
  bn1: { upper: 0x5F, lower: 0x79, punct: {}, two: { 0x16: '.', 0x14: ',', 0x0A: "'", 0x03: '"', 0x00: '!', 0x02: '?' }, // 0x17 unidentified (one text ends with it): left out
    start: 0xF2, startLen: 2, nl: 0xE8, wait: 0xEB, page: 0xE9, pageLen: 3, end: [0xE7, 0xE6] },
  bn2: { upper: 0x25, lower: 0x0B, punct: { 0x50: '.', 0x53: "'", 0x41: '-', 0x4A: '!', 0x45: '?', 0x4E: ',', 0x4F: '...', 0x54: '"' },
    start: 0xF1, startLen: 2, nl: 0xE8, wait: 0xEB, page: 0xE9, pageLen: 1, end: [0xE7, 0xE6] },
  bn3: { upper: 0x0B, lower: 0x25, punct: { 0x4D: '.', 0x50: "'", 0x3F: '-', 0x47: '!', 0x48: '?', 0x4B: ',', 0x4C: '...', 0x51: '"' },
    start: 0xF1, startLen: 2, nl: 0xE8, wait: 0xEB, page: 0xE9, pageLen: 1, end: [0xE7, 0xE6] },
};

// One text of a BN1–3 archive as pages of lines (null when it has no words). The commands before the text's start
// command (flag / progress checks that choose a later version) are passed over.
export function oldText(d, at, end, enc) {
  const E = ENC[enc]; if (!E) return null;
  let o = at, i = at; const pages = [['']]; const add = s => { const p = pages.at(-1); p[p.length - 1] += s; };
  while (i < end && d[i] !== E.start) i++;
  if (i >= end) return null; o = i + E.startLen;
  while (o < end && o < d.length) {
    const b = d[o];
    if (E.end.includes(b)) break;
    if (b === E.nl) { pages.at(-1).push(''); o++; continue; }
    if (b === E.wait) { o++; if (d[o] === E.page) { o += E.pageLen; pages.push(['']); } continue; }
    if (b === E.page) { o += E.pageLen; pages.push(['']); continue; }
    if (enc === 'bn1' && b === 0xE5) { add(E.two[d[o + 1]] ?? ''); o += 2; continue; }
    if (b >= 0xE5) break; // any other command (a choice, a cutscene, an item): the description ends here
    add(b === 0 ? ' ' : b <= 10 ? String(b - 1) : b >= E.upper && b < E.upper + 26 ? String.fromCharCode(65 + b - E.upper)
      : b >= E.lower && b < E.lower + 26 ? String.fromCharCode(97 + b - E.lower) : E.punct[b] ?? '');
    o++;
  }
  const out = pages.map(p => p.map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean)).filter(p => p.length);
  return out.length ? out : null;
}

// (group, map, n) → { pages } | null, for a game's real world (src.inspect: { signs, text, enc, base }).
export function inspectTexts(rom, src) {
  const I = src.inspect, u32 = o => (rom[o] | rom[o + 1] << 8 | rom[o + 2] << 16 | rom[o + 3] << 24) >>> 0, cache = new Map();
  const ptr = (tab, g, m) => { const t = u32(parseInt(tab, 16) + 4 * g); if (t >>> 24 !== 8) return 0; const p = u32((t & 0x1FFFFFF) + 4 * m); return p >>> 24 === 8 ? p & 0x1FFFFFF : 0; };
  const arc = (g, m) => {
    const k = g * 64 + m; if (cache.has(k)) return cache.get(k); let A = null;
    try { const a = ptr(I.text, g, m); if (a) { const d = rom[a] === 0x10 ? lz77(rom, a) : rom.subarray(a, Math.min(rom.length, a + 0x10000)), base = I.base ?? 0, u16 = o => d[o] | d[o + 1] << 8;
      A = { d, at: i => base + u16(base + 2 * i), end: i => base + u16(base + 2 * i + 2) }; } } catch { A = null; }
    cache.set(k, A); return A;
  };
  // A text that hands something over (a chip, Zenny, an item: "Lan got a BattleChip: ..."): that is an event, not a
  // description; inspection is read-only, so it is left out (the area's own fallback line shows).
  const gives = pages => /\b(got|received|obtained)\b.*\b(BattleChip|SubChip|Zenny|HPMemory|PowerUP|RegUP|item|data)\b|" "/i.test(pages.map(p => p.join(' ')).join(' '));
  const keep = r => r && !gives(r.pages) ? r : null;
  return (g, m, n) => keep(read(g, m, n));
  function read(g, m, n) {
    try {
      const t = ptr(I.signs, g, m); if (!t || n < 0 || n > 15) return null; const idx = rom[t + n]; if (idx === 0xFF) return null;
      const A = arc(g, m); if (!A) return null;
      if (I.enc === 'bn6' || I.enc === 'bn5' || I.enc === 'bn4') { const L = npcLine(A.d, A.at, A.end, idx, I.enc, { chapter: 0, area: g, map: m }); return L?.pages?.some(p => p.some(x => x.trim())) ? { pages: L.pages, index: idx } : null; }
      const pages = oldText(A.d, A.at(idx), A.end(idx), I.enc); return pages ? { pages, index: idx } : null;
    } catch { return null; }
  }
}
