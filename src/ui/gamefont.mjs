// The menus in the game's own fonts, decoded on the phone from the imported BN6 ROM (bank.menus.status.text: the STATUS
// screen's bold font and the chatbox font). Elements marked data-gf="bold" / "chat" are redrawn as pixel canvases; their
// text stays in aria-label. Without a BN6 ROM the plain text stays.
let fontOf = null;
const KEEP = new WeakMap();
function canvasFor(img, cls, tint = null) { // tint: the light (white) strokes take this colour, the outline stays
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.className = cls;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  if (tint) {
    const m = tint.match(/\d+/g)?.map(Number); if (!m) return c;
    const im = g.getImageData(0, 0, c.width, c.height), D = im.data;
    for (let p = 0; p < D.length; p += 4) { const L = (D[p] + D[p + 1] + D[p + 2]) / 765; if (D[p + 3] && L > 0.6) { D[p] = m[0] * L; D[p + 1] = m[1] * L; D[p + 2] = m[2] * L; } }
    g.putImageData(im, 0, 0);
  }
  return c;
}
export function renderGameText(el, str = KEEP.get(el) ?? el.textContent) {
  KEEP.set(el, str);
  if (!fontOf) { el.textContent = str; return; }
  const kind = el.dataset.gf;
  el.setAttribute('aria-label', str);
  if (kind === 'chat') { // one canvas a word, so the line wraps like text
    el.replaceChildren(...str.split(/\s+/).filter(Boolean).map(w => canvasFor(fontOf('chat', w + ' '), 'gf gf-chat')));
  } else el.replaceChildren(canvasFor(fontOf(kind, str), 'gf gf-' + kind, 'tint' in el.dataset ? getComputedStyle(el).color : null));
}
export function applyGameFont(bank) {
  const T = bank?.menus?.status?.text;
  fontOf = T || null;
  for (const el of document.querySelectorAll('[data-gf]')) renderGameText(el);
}
export const retintGameText = () => { if (fontOf) for (const el of document.querySelectorAll('[data-gf][data-tint]')) renderGameText(el); };
