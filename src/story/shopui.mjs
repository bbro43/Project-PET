// Story Mode merchants (Checkpoint E4, 15 Dec 2026): the Net's shop screen (BN6 ShopControl's backdrop, item list window and
// ZENNY box decoded from the ROM, src/rom/shopscreen.mjs; the same opening and closing slides) selling what a package's
// shop record lists — chips with their codes, SubChips, Navi Customizer programs, items — at its own prices and stock,
// kept per save slot (src/story/economy.mjs). Rows: the chip's icon, name and code, the price and the stock left (blank when
// unlimited); the line below adds how many the slot has. The selected chip's picture, attack and description show on the
// right and below. Up / Down pick, A buy (Yes / No), B leave. A bought chip goes to the pack and the slot's Library, never the folder.
import { worldText, fitText, drawChat, SHOP_COL, SHOP_FADE } from '../ui/cyberworld.mjs';
import { engineCatalog } from './catalog.mjs';
import { shopStock, buy } from './economy.mjs';
import { ALL_CHIPS } from '../battle/chiplist.mjs';

const byName = new Map(ALL_CHIPS.filter(c => c.name && !c.hidden && c.class !== 'secret').map(c => [c.name, c]));
const ROWS = 5;
const label = e => e.chip || e.subchip || (e.program ? engineCatalog().programs.get(e.program) || e.program : e.item); // a program by its name
const chipOf = e => e.chip ? byName.get(e.chip.slice(0, e.chip.lastIndexOf(' '))) : null;

export function openStoryShop(S, id, shop, holds) {
  const list = shopStock(S, id, shop, holds);
  const hi = shop.greeting?.[0] || ['Welcome!', 'What would you like?'];
  return { id, shop, holds, list, cursor: 0, top: 0, msg: null, line: hi, col: 0, t: 0, closing: 0 };
}
const refresh = (S, sh) => { sh.list = shopStock(S, sh.id, sh.shop, sh.holds); sh.cursor = Math.min(sh.cursor, Math.max(0, sh.list.length - 1)); };

// Returns true once the shop has closed.
export function stepStoryShop(sh) {
  sh.t++;
  if (!sh.closing) { sh.col = Math.min(SHOP_COL, sh.col + 2); return false; }
  if (sh.col > 0) { sh.col = Math.max(0, sh.col - 2); return false; }
  return ++sh.closing > 16 + SHOP_FADE;
}
export function storyShopInput(S, sh, k, { playtime = 0, sound = () => {} } = {}) {
  if (sh.col < SHOP_COL || sh.closing) return;
  if (sh.msg) { // a message, or a Yes / No question on it
    const M = sh.msg;
    if (M.ask && (k === 'left' || k === 'right')) { M.sel ^= 1; return; }
    if (k !== 'a' && k !== 'b') return;
    sh.msg = null; if (M.ask) (k === 'a' && !M.sel ? M.ask.yes : M.ask.no)?.(); else M.then?.(); return;
  }
  const n = sh.list.length, e = sh.list[sh.cursor];
  if (k === 'up' && n) { sh.cursor = (sh.cursor + n - 1) % n; }
  else if (k === 'down' && n) { sh.cursor = (sh.cursor + 1) % n; }
  else if (k === 'b') sh.msg = { lines: ['Leaving already?'], ask: { yes: () => { sh.msg = { lines: ['Come again!'], then: () => { sh.closing = 1; } }; }, no: () => {} }, sel: 0 };
  else if (k === 'a' && e) {
    if (e.left === 0) { sh.msg = { lines: ['Sorry, that\'s sold out.'] }; return; }
    sh.msg = { lines: [`${label(e)} for ${e.price}z?`, 'Are you sure?'], sel: 0, ask: { no: () => {}, yes: () => {
      const r = buy(S, sh.id, sh.shop, e.entry, playtime);
      if (!r.ok) { sh.msg = { lines: [r.why === 'zenny' ? 'You don\'t have enough Zennys!' : r.why === 'full' ? 'You can\'t carry any more!' : 'Sorry, that\'s sold out.'] }; return; }
      sound(0x95); refresh(S, sh);
      const tag = r.given.newChip ? 'NEW chip! ' : r.given.newCode ? 'NEW code! ' : '';
      sh.msg = { lines: [`Got ${label(e)}!`, tag ? `${tag}Added to the Library.` : 'Thank you!'] };
    } } };
  }
  if (sh.cursor < sh.top) sh.top = sh.cursor; else if (sh.cursor >= sh.top + ROWS) sh.top = sh.cursor - ROWS + 1;
}
export function drawStoryShop(g, bank, ow, S, sh) {
  const G = ow?.shopScreen, t = sh.t, col = sh.col, lx = (col - SHOP_COL) * 8, zx = (42 - col) * 8;
  if (G) { for (let y = t % 256 - 256; y < 160; y += 256) for (let x = t % 256 - 256; x < 240; x += 256) g.drawImage(G.backdrop, x, y); g.drawImage(G.list, lx, 0); g.drawImage(G.zenny, zx, 0); }
  else { g.fillStyle = '#102850'; g.fillRect(0, 0, 240, 160); g.fillStyle = 'rgba(8,16,40,0.9)'; g.fillRect(lx, 0, 168, 96); g.fillRect(zx, 0, 72, 40); }
  worldText(g, bank, `${S.zenny || 0}z`, zx + 10, 18);
  sh.list.slice(sh.top, sh.top + ROWS).forEach((e, r) => {
    const y = 12 + 16 * r, c = chipOf(e), icon = c ? bank?.chips?.icon?.(c.id) : null;
    if (icon) g.drawImage(icon, lx + 14, y + 2);
    fitText(g, bank, label(e), lx + 30, y, 82); // name and code
    right(g, bank, `${e.price}z`, lx + 148, y); // price, right-aligned
    if (e.left != null) right(g, bank, String(e.left), lx + 164, y, e.left === 0 ? '#f08080' : '#fff'); // stock left (blank: unlimited)
  });
  if (sh.list.length > ROWS) { if (sh.top > 0) worldText(g, bank, '▲', lx + 152, 2); if (sh.top + ROWS < sh.list.length) worldText(g, bank, '▼', lx + 152, 84); }
  if (sh.list.length && col === SHOP_COL) { const cy = 18 + 16 * (sh.cursor - sh.top); g.fillStyle = '#f8f8f8'; g.strokeStyle = '#183048'; g.beginPath(); g.moveTo(5, cy - 4); g.lineTo(10, cy); g.lineTo(5, cy + 4); g.closePath(); g.fill(); g.stroke(); }
  const e = sh.list[sh.cursor], c = e && chipOf(e);
  if (c && col === SHOP_COL) { const pic = bank?.chips?.picture?.(c.id); if (pic) g.drawImage(pic, 176, 44); if (c.damage && c.damage < 1000) worldText(g, bank, String(c.damage), 184, 92); }
  const desc = (c ? bank?.menus?.describe?.(c.id) : null)?.join(' ').replace(/\s+/g, ' ');
  const lines = sh.msg ? sh.msg.lines : e ? [`${label(e)}${c?.damage && c.damage < 1000 ? '  AT ' + c.damage : ''}  Have ${e.owned}  ${e.left == null ? '' : e.left ? e.left + ' left' : 'Sold out'}`.trim(), ...(desc ? wrap(desc, 30) : []).slice(0, 2)] : sh.line;
  drawChat(g, bank, ow || {}, { pages: [lines], i: 0, ask: sh.msg?.ask ? { labels: ['Yes', 'No'] } : null, sel: sh.msg?.sel || 0 }, null);
  const fade = sh.closing ? Math.max(0, sh.closing - 16) / SHOP_FADE : 1 - Math.min(1, t / SHOP_FADE);
  if (fade > 0) { g.fillStyle = `rgba(0,0,0,${Math.min(1, fade)})`; g.fillRect(0, 0, 240, 160); }
}

function right(g, bank, str, x, y, color = '#fff') { const w = bank?.menus?.status?.text?.('bold', str)?.width ?? str.length * 7; worldText(g, bank, str, x - w, y, color); }
function wrap(t, n) { const out = []; let l = ''; for (const w of t.split(' ')) { if ((l + ' ' + w).trim().length > n) { out.push(l.trim()); l = w; } else l += ' ' + w; } if (l.trim()) out.push(l.trim()); return out; }
