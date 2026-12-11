// An NPC's line on the net: its text script run the way the chatbox does (BN6 text script commands, from the bn6f
// disassembly's text_script_commands.inc; BN5 uses the same codes, BN4 the same commands one code lower), with the app's
// fixed story state: every event flag clear, the given chapter / area / map, MegaMan as the Navi, the first game version.
// Branch commands (0xEF xx) jump to another script of the same archive (0xFF = carry on). The line ends at the end of the
// script (0xE6) or where it would ask for a choice or start something (an option list, a battle, a shop: the app shows the
// pages up to there). Characters: BN6's table (src/rom/subchips.mjs char) with each game's own punctuation codes, read from
// their texts (BN5: ? ! , . ' " at 0x98 0x9D 0xA1 0xA3 0xA6 0xA7 and … as 0xE4 0x2E; BN4: - : ? ! , . ' " … at 0x40 0x43 0x45 0x4A 0x4C 0x4E
// 0x51 0x52 0x64).
const LEN = { e5: 1, e6: 1, e7: 2, e8: 2, 'e8:04': 4, 'e8:05': 4, 'e8:06': 4, 'e8:07': 4, e9: 1, ea: 4, 'ea:03': 5, 'ea:04': 5, 'ea:06': 3,
  eb: 4, ec: 3, ed: 10, ee: 4, f0: 3, 'f0:01': 2, f1: 3, f2: 1, f3: 2, 'f3:02': 3, f4: 4, 'f4:10': 6, 'f4:11': 6, 'f4:12': 6, 'f4:15': 2,
  f5: 3, 'f5:01': 2, f6: 3, f7: 4, 'f7:00': 5, 'f7:02': 5, 'f7:07': 3, 'f7:08': 3, 'f7:09': 3, f8: 2, 'f8:01': 3, 'f8:05': 3, f9: 4,
  fa: 4, 'fa:01': 3, 'fa:0b': 3, 'fa:0c': 3, fd: 2, 'fd:00': 4, 'fd:01': 4, 'fd:05': 4, 'fd:0b': 4, fe: 3, 'fe:01': 2, 'fe:03': 5, 'fe:05': 5,
  'fe:10': 6, 'fe:12': 2, ff: 3 };
const EF = { 0: 6, 1: 6, 2: 6, 3: 6, 4: 6, 5: 4, 6: 4, 7: 7, 8: 9, 9: 9, 0xA: 7, 0xB: 7, 0xC: 4, 0xD: 2, 0xE: 9, 0xF: 9, 0x10: 6, 0x11: 9, 0x12: 9,
  0x13: 9, 0x14: 6, 0x15: 9, 0x1A: 6, 0x1B: 5, 0x1C: 5, 0x1D: 5, 0x1E: 8, 0x20: 6, 0x21: 6, 0x22: 5, 0x28: 7, 0x29: 3, 0x2A: 8, 0x2B: 4, 0x2E: 15,
  0x2F: 14, 0x31: 6, 0x32: 4, 0x33: 7, 0x34: 6, 0x35: 6, 0x36: 6, 0x37: 6, 0x38: 6, 0x39: 6, 0x3B: 7 };
const PUNCT = {
  bn6: { 0x98: '-', 0x9A: '=', 0x9B: ':', 0x9C: '%', 0x9D: '?', 0x9E: '+', 0xA2: '!', 0xA3: '&', 0xA4: ',', 0xA6: '.', 0xA9: "'", 0xAA: '"', 0xAC: '/' },
  bn5: { 0x98: '?', 0x9D: '!', 0xA1: ',', 0xA3: '.', 0xA6: "'", 0xA7: '"' },
  bn4: { 0x40: '-', 0x43: ':', 0x45: '?', 0x4A: '!', 0x4C: ',', 0x4E: '.', 0x4F: '.', 0x51: "'", 0x52: '"', 0x64: '...' },
};
const STOP = new Set([0xEB, 0xEC, 0xFB, 0xFC, 0xED]); // an option, a menu, a battle or shop, PET effects: the line ends here
// opts.pick: the option chosen at the script's choice (ts_select 0xED): the line then goes on from that option's branch
// with only the pages after it; opts.zenny: the Zenny MegaMan has, for ts_check_take_zenny (0xEF 0x0F) — the result
// carries `zenny` (Zenny taken) and `heal` (ts_start_heal 0xFB 0x08). Without a pick, a choice ends the line and the
// result's `choice` lists its options (BN6 text-script commands; used by the NetCafe's coffee seller).
export function npcLine(d, at, end, idx, game = 'bn6', ctx = {}, opts = {}) {
  const shift = game === 'bn4' ? 1 : 0, P = PUNCT[game] || PUNCT.bn6, pages = [['']]; let mugshot = null;
  const char = b => b === 0 ? ' ' : b <= 10 ? String(b - 1) : b <= 0x24 ? String.fromCharCode(54 + b) : b >= 0x26 && b <= 0x3F ? String.fromCharCode(59 + b) : P[b] ?? '';
  const add = s => { const p = pages.at(-1); p[p.length - 1] += s; };
  let i = idx, o = at(i), e = end(i), steps = 0, shop = null, choice = null, zenny = 0, heal = 0, have = opts.zenny ?? 0, picked = false;
  const go = t => { if (t === 0xFF) return false; i = t; o = at(i); e = end(i); return true; };
  while (o < e && o < d.length && steps++ < 4000) {
    const b = d[o] + (d[o] >= 0xE4 ? shift : 0);
    if (game === 'bn5' && d[o] === 0xE4) { add(d[o + 1] === 0x2E ? '...' : ''); o += 2; continue; } // BN5's two-byte characters (0xE4 0x2E: …)
    if (b < 0xE5) { add(char(d[o])); o++; continue; }
    const sub = d[o + 1] ?? 0, key = b.toString(16), n = LEN[`${key}:${sub.toString(16).padStart(2, '0')}`] ?? LEN[key];
    if (b === 0xFB && sub === 5) { shop = d[o + 2]; break; } // ts_start_shop: the line hands over to that shop
    if (b === 0xFB && sub === 8) { heal += d[o + 2] | d[o + 3] << 8; o += 4; continue; } // ts_start_heal
    if (b === 0xEB && !shift && !picked) { // an option list up to its ts_select
      let q = o; const labels = [''];
      while (q < e && d[q] !== 0xED) { const c = d[q]; if (c === 0xEB) { if (labels.at(-1).trim()) labels.push(''); q += 4; } else if (c === 0xEC) q += 3; else if (c < 0xE5) { labels[labels.length - 1] += char(c); q++; } else q++; }
      if (d[q] !== 0xED) break;
      const L = labels.map(l => l.trim()).filter(Boolean), targets = [...d.subarray(q + 3, q + d[q + 1])];
      if (opts.pick == null) { choice = { labels: L, targets }; break; }
      picked = true; pages.length = 0; pages.push(['']); const t = targets[opts.pick] ?? 0xFF; o = q + d[q + 1]; if (go(t)) continue; continue;
    }
    if (b === 0xE6 || STOP.has(b)) break;
    if (b === 0xE9) { pages.at(-1).push(''); o++; continue; }
    if (b === 0xE7) { o += 2; if (d[o] + shift === 0xF2) o++; pages.push(['']); continue; }
    if (b === 0xF2) { o++; continue; }
    if (b === 0xF5 && sub === 0) { mugshot = d[o + 2]; o += 3; continue; }
    if (b === 0xF0 && sub === 0) { if (go(d[o + 2])) continue; o += 3; continue; } // ts_jump
    if (b === 0xFA && sub === 1) { add('MegaMan'); o += 3; continue; } // the script's own space follows
    if (b === 0xEF) {
      const len = EF[sub]; if (!len) break;
      let t = 0xFF;
      if (sub === 0) t = d[o + 5]; // flag: clear
      else if (sub === 1) t = ctx.chapter >= d[o + 2] && ctx.chapter <= d[o + 3] ? d[o + 4] : d[o + 5];
      else if (sub === 2) t = ctx.map >= d[o + 2] && ctx.map <= d[o + 3] ? d[o + 4] : d[o + 5];
      else if (sub === 4) t = ctx.area >= d[o + 2] && ctx.area <= d[o + 3] ? d[o + 4] : d[o + 5];
      else if (sub === 3) t = d[o + 5];
      else if (sub === 5) t = d[o + 2];
      else if (sub === 0x2F) t = d[o + 2]; // MegaMan
      else if (sub === 0x0F) { const amt = (d[o + 2] | d[o + 3] << 8 | d[o + 4] << 16 | d[o + 5] << 24) >>> 0; // ts_check_take_zenny
        if (have >= amt) { have -= amt; zenny += amt; t = d[o + 6]; } else t = have > 0 ? d[o + 8] : d[o + 7]; }
      else if (len >= 4) t = d[o + len - 1]; // the "no" / "not" branch of other checks
      if (picked && sub === 1 && t === 0xFF) break; // after a choice, a story-progress line none of whose ranges fit the app's state: stop
      if (go(t)) continue; o += len; continue;
    }
    if (!n) break;
    o += n;
  }
  const out = pages.map(p => p.map(l => l.replace(/\s+$/, '')).filter((l, k, a) => l || k < a.length - 1)).filter(p => p.some(Boolean));
  return { pages: out, mugshot, shop, choice, zenny, heal };
}
