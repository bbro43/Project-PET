// BN6's shops (ShopControl 0x8046D04, opened by the text script command ts_start_shop): a table of 16-byte records
// (dword_8046B98, Gregar 0x8046B68): type (0 Zenny, prices × 100 — loc_8046F12; 1 BugFrags), the shop's text archive
// (LZ77), the offset of its stock in the shop data and the number of entries (8). The stock (new-game copy at 0x8047DA0,
// Gregar 0x8047D70): 8 bytes an entry — kind (1 item, 2 chip, 3 NaviCust program), stock (0xFF = no limit), id (u16),
// code / colour, ?, price (u16). The app sells only SubChips (owner, 2 Dec 2026).
// The welcome script shows the merchant's mugshot (ts_mugshot_show 0xF5 0x00 id; mugshotSpritePtrs = sprite category 8).
// Messages from the shop's archive: 0 welcome, 1 again, 2 leave? (Yes / No), 3 come again, 4 "…"? sure? (Yes / No),
// 6 bought, 8 not enough Zennys, 9 can't carry more.
import { archive, readPages } from './subchips.mjs';

const hex = h => parseInt(h, 16);
const u16 = (r, o) => r[o] | r[o + 1] << 8, u32 = (r, o) => (r[o] | r[o + 1] << 8 | r[o + 2] << 16 | r[o + 3] << 24) >>> 0;
export function decodeShop(rom, src, k, name = () => '') {
  const S = src?.shops; if (!S) return null;
  const rec = hex(S.table) + 16 * k, type = u32(rom, rec), text = u32(rom, rec + 4), off = u32(rom, rec + 8), n = u32(rom, rec + 12);
  if (n > 16 || text >>> 24 !== 8) return null;
  const items = [];
  for (let i = 0; i < n; i++) {
    const o = hex(S.data) + off + 8 * i; if (!rom[o]) continue;
    items.push({ kind: rom[o], stock: rom[o + 1], id: u16(rom, o + 2), code: rom[o + 4], price: u16(rom, o + 6) * (type === 1 ? 1 : 100) });
  }
  const A = archive(rom, (text & 0x1FFFFFF).toString(16), true);
  let mugshot = null; for (let o = A.at(0); o < A.end(0) - 2 && mugshot == null; o++) if (A.d[o] === 0xF5 && A.d[o + 1] === 0) mugshot = A.d[o + 2]; // ts_mugshot_show
  return { shop: k, type, items, mugshot, say: (i, item) => readPages(A.d, A.at(i), A.end(i), { item: typeof item === 'number' ? name(item) : item || '', name }) };
}
