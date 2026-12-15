// LIBRARY, drawn as the BN6 game draws it (HandleLibraryMenu8124B3C), from the screen decoded from the ROM (bank.menus.library).
// Pages: StdChip, MegaChip, GigaChip and P.A.Memo (the game's labels, text archive unk_201CC20 entries 0, 1, 2, 3). The game's
// Secret page is left out (owner, 1 Dec 2026). Every chip the app has is shown, BN6's and BN5's together, numbered in one order
// per page (src/battle/chiplist.mjs `no`), and all of them as seen.
// Layout, all from the code:
//   frame eTextScript201BA20; the wide panel eTextScript201BF20 at tile (11, 2), one page every 18 tiles (sub_81252C0);
//   the page label (renderTextGfx, the 8×16 font) at tile (12, 2), 9 tiles (sub_812546C);
//   7 rows from tile row 4, two tiles a row: the number in 3 tiles from column 12, leading zeros blank (sub_81261FC); the
//   chip's icon (ChipData +0x20) at column 15 (sub_8126430); the name, 8 characters, at column 17 (sub_812626C); the
//   rarity stars, bottom half, at column 25 (sub_8126494);
//   the cursor (byte_8124A84, the FOLDER EDIT one) at (0x5A, 0x20 + 16 · row) (sub_81264F4);
//   page arrows (byte_8124A8C) at (0x58, 0x14) flipped when there is a page to the left and (0xE2, 0x14) to the right (sub_812674C);
//   the scroll thumb (tile 0xC24C) at x 0xE2, y 0x1A + top · 0x6A / (count − 7), only with 7 or more rows (sub_81267A8 → sub_811FA98);
//   the chip card at (8, 18) without a code letter (sub_8126630 → sub_811980C(chip, 0xFF)); on the P.A. page the PA's card.
//   Changing page slides the panel 2 tiles a frame (sub_8124CE8 / sub_8124D30: +0x74 ± 2 until 18 tiles have passed).
// Story Mode (Checkpoint E1, 15 Dec 2026): `known()` gives the save slot's own Library ({ chips: Set(name), pa: Set(name) },
// src/story/economy.mjs). An entry the slot hasn't obtained shows its number and "--------" with no icon, stars or card,
// and each page shows how much of it the slot has found (app-made line under the page label). Without `known` every
// entry shows (the sandbox's unrestricted Library, unchanged).
// Keys: up / down move a row, L / R a page of 7 rows (sub_8125594: 0x300 with 7, as the game), left / right change page, B leaves.
import { ALL_CHIPS, LIB_SECTIONS } from '../battle/chiplist.mjs';
import { cardKit } from './folder.mjs';
import { PROGRAM_ADVANCES } from '../../data/rules.mjs';

const LABELS = { standard: 'StdChip', mega: 'MegaChip', giga: 'GigaChip', pa: 'P.A.Memo' };
const ROWS = 7, PAGE_PX = 18 * 8;
export const LIBRARY_PAGES = LIB_SECTIONS.map(sec => ({ sec, label: LABELS[sec],
  chips: ALL_CHIPS.filter(c => c.section === sec).sort((a, b) => a.no - b.no) }));

export function createLibraryUI({ getBank, onExit, known = null }) {
  const { text, card } = cardKit(getBank);
  let page = 0, slide = 0, variant = 0; // variant: which of a PA's recipes the card shows (A steps through them; app control, the game's not traced) // slide: pixels still to scroll (+ the panel moves left to a later page, − right)
  const pos = LIBRARY_PAGES.map(() => ({ top: 0, cur: 0 }));
  const frame3 = () => Math.floor(performance.now() / (1000 / 60) / 6) % 3;

  function input(k) {
    if (slide) return;
    const P = pos[page], n = LIBRARY_PAGES[page].chips.length;
    if (k === 'b' || k === 'start') { onExit(); return; }
    if (k !== 'a') variant = 0;
    if (k === 'a') { variant++; const c = LIBRARY_PAGES[page].chips[P.cur]; const n = c?.game === 'bn6' && LIBRARY_PAGES[page].sec === 'pa' ? getBank()?.menus?.library?.recipes(c.id - 0x140) || 1 : 1; if (variant >= n) variant = 0; }
    if (k === 'up') { P.cur = Math.max(0, P.cur - 1); if (P.cur < P.top) P.top = P.cur; }
    else if (k === 'down') { P.cur = Math.min(n - 1, P.cur + 1); if (P.cur >= P.top + ROWS) P.top = P.cur - ROWS + 1; }
    else if (k === 'l') { P.top = Math.max(0, P.top - ROWS); P.cur = Math.max(0, P.cur - ROWS); }
    else if (k === 'r') { P.top = Math.max(0, Math.min(n - ROWS, P.top + ROWS)); P.cur = Math.min(n - 1, P.cur + ROWS); }
    else if (k === 'right' && page < LIBRARY_PAGES.length - 1) { page++; slide = PAGE_PX; }
    else if (k === 'left' && page > 0) { page--; slide = -PAGE_PX; }
  }
  function tap(x, y) {
    if (y < 16) { onExit(); return; }
    if (y < 32) { if (x >= 200) input('right'); else if (x >= 80 && x < 120) input('left'); return; }
    if (x >= 88 && y >= 32 && y < 32 + ROWS * 16) { const P = pos[page], i = P.top + ((y - 32) >> 4); if (i < LIBRARY_PAGES[page].chips.length) P.cur = i; }
  }

  const isKnown = (K, p, c) => !K || (LIBRARY_PAGES[p].sec === 'pa' ? K.pa.has(c.name) : K.chips.has(c.name));
  function list(g, L, b, p, ox, K) { // one page's label and rows, its panel origin at screen x `ox`
    L.bold(g, LIBRARY_PAGES[p].label, ox + 8, 16);
    const P = pos[p], chips = LIBRARY_PAGES[p].chips;
    if (K) { const n = chips.filter(c => isKnown(K, p, c)).length; L.bold(g, `${n}/${chips.length}`, ox + 90, 16, null, 'thin'); }
    for (let r = 0; r < ROWS; r++) {
      const c = chips[P.top + r]; if (!c) break;
      const y = 32 + 16 * r;
      L.text(g, String(c.no).padStart(3, ' '), ox + 8, y);
      if (!isKnown(K, p, c)) { L.text(g, '--------', ox + 48, y); continue; } // not obtained in this save
      const icon = b.chips?.icon(c.id); if (icon) g.drawImage(icon, ox + 32, y);
      L.text(g, c.name.slice(0, 8), ox + 48, y);
      const st = L.stars[Math.max(0, Math.min(4, c.rarity ?? 0))]; if (st) g.drawImage(st, ox + 112, y + 8);
    }
  }

  // The P.A. card (object 0x1A, sub_8119E40) at (0x2F, 0x58): frame unk_2024C00 sequence 0 (OBJ palette 2), the recipe in the
  // bold font, 9 tiles × 3 lines from y 31 (unk_2026C00 sequence 0, palette 3), the PA's description in the thin font from y 92
  // (sequence 2, palette 2). The recipe is BN6's own text (unk_2028000, entry 5k + recipe); a BN5 PA's is BN5's own text
  // (src/rom/menus.mjs recipes5, archive index = its BN5 library number − 301), on BN6's card. A to cycle the recipes.
  function paCard(g, b, L, c) {
    const bn6 = c.game === 'bn6', R5 = !bn6 && b.menus.recipes5, k5 = c.number - 301;
    const n = bn6 ? Math.max(1, L.recipes(c.id - 0x140)) : R5 ? Math.max(1, R5.count(k5)) : 1, k = Math.min(n, variant + 1) - 1;
    const F = L.paFrame(n, k + 1) ?? L.cards[0][0], X = 0x2F, Y = 0x58;
    if (F) g.drawImage(F.image, X - F.originX, Y - F.originY);
    let lines = bn6 ? L.recipe(c.id - 0x140, k) : R5 ? R5.recipe(k5, k) : [];
    if (!lines.length) { const pa = PROGRAM_ADVANCES.find(r => r[0] === c.name); if (pa) lines = pa[1] === 'codes' ? Array(pa[2]).fill(pa[3][0]) : pa[3].slice(); }
    lines.slice(0, 5).forEach((t, i) => L.bold(g, t.slice(0, 9), X - 38, Y - 57 + 16 * i, 3));
    const desc = b.menus.describe?.(c.id) || [];
    desc.slice(0, 3).forEach((t, i) => L.bold(g, t.slice(0, 9), X - 38, Y + 4 + 16 * i, 2, 'thin'));
  }

  function draw(g) {
    const b = getBank(), M = b?.menus, L = M?.library;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    g.fillStyle = '#000'; g.fillRect(0, 0, 240, 160);
    if (!L) { g.fillStyle = '#fff'; g.font = '10px monospace'; g.fillText('Import a BN6 ROM to see the Library.', 8, 80); g.restore(); return; }
    if (slide) slide -= Math.sign(slide) * 16; // 2 tiles a frame
    g.drawImage(L.frame, 0, 0);
    const base = 88 - PAGE_PX * page + slide; // panel origin: page `page` sits at tile 11 once the slide is over
    g.save(); g.beginPath(); g.rect(88, 16, 152, 136); g.clip();
    g.drawImage(L.panel, base, 16);
    const K = known?.();
    for (let p = 0; p < LIBRARY_PAGES.length; p++) { const ox = base + PAGE_PX * p; if (ox > -PAGE_PX && ox < 240) list(g, L, b, p, ox, K); }
    g.restore();
    const P = pos[page], chips = LIBRARY_PAGES[page].chips;
    if (!slide) {
      if (M.cursor) g.drawImage(M.cursor[frame3()], 0x5A, 0x20 + 16 * (P.cur - P.top));
      if (M.pageArrow) {
        const a = M.pageArrow[frame3()];
        if (page < LIBRARY_PAGES.length - 1) g.drawImage(a, 0xE2, 0x14);
        if (page > 0) { g.save(); g.translate(0x58 + 8, 0x14); g.scale(-1, 1); g.drawImage(a, 0, 0); g.restore(); }
      }
      if (chips.length >= ROWS && M.scrollThumb) {
        const step = Math.floor((0x6A << 16) / (Math.max(1, chips.length - ROWS) << 4)); // sub_811FA98: (0x6A << 16) / ((count − 7) << 4) · top >> 12
        g.drawImage(M.scrollThumb, 0xE2, 0x1A + ((step * P.top) >> 12));
      }
    }
    const c = chips[P.cur] && isKnown(K, page, chips[P.cur]) ? chips[P.cur] : null;
    if (K) { const all = LIBRARY_PAGES.reduce((a, Pg, i) => a + Pg.chips.filter(x => isKnown(K, i, x)).length, 0), tot = LIBRARY_PAGES.reduce((a, Pg) => a + Pg.chips.length, 0); L.bold(g, `All ${all}/${tot} ${Math.floor(100 * all / tot)}%`, 8, 146, null, 'thin'); }
    if (c && LIBRARY_PAGES[page].sec === 'pa') paCard(g, b, L, c);
    else if (c && M.card) card(g, [c.name, ''], 0x2F - M.card.originX, 0x58 - M.card.originY, { code: false }); // sub_811980C(chip, 0xFF) at (0x2F, 0x58)
    g.restore();
  }
  return { input, tap, draw, open() {}, get view() { return 'library'; } };
}
