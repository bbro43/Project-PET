// The menus in the game's own fonts, decoded on the phone from the imported BN6 ROM (bank.menus.status.text: the STATUS
// screen's bold font and the chatbox font). Elements marked data-gf="bold" / "chat" are redrawn as pixel canvases; their
// text stays in aria-label. Without a BN6 ROM the plain text stays.
let fontOf = null;
const KEEP = new WeakMap();
function canvasFor(img, cls) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.className = cls;
  c.getContext('2d').drawImage(img, 0, 0); return c;
}
export function renderGameText(el, str = KEEP.get(el) ?? el.textContent) {
  KEEP.set(el, str);
  if (!fontOf) { el.textContent = str; return; }
  const kind = el.dataset.gf;
  el.setAttribute('aria-label', str);
  if (kind === 'chat') { // one canvas a word, so the line wraps like text
    el.replaceChildren(...str.split(/\s+/).filter(Boolean).map(w => canvasFor(fontOf('chat', w + ' '), 'gf gf-chat')));
  } else el.replaceChildren(canvasFor(fontOf(kind, str), 'gf gf-' + kind));
}
export function applyGameFont(bank) {
  const T = bank?.menus?.status?.text;
  fontOf = T || null;
  for (const el of document.querySelectorAll('[data-gf]')) renderGameText(el);
}
