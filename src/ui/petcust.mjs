// PET Customizer: the menu's color scheme and the player's Navi Mark (16×16, drawn here or from an uploaded picture).
// Everything is saved on the phone (localStorage); nothing is uploaded.
const KEY = 'project-pet:petcust';
const VARS = [ // [css variable, label]
  ['--rim', 'Frame'], ['--bg', 'Panel'], ['--cy', 'Buttons'], ['--box', 'Boxes'], ['--yel', 'Title'], ['--page', 'Page'],
];
export const PRESETS = {
  Classic: { '--rim': '#f0a818', '--bg': '#0e3448', '--cy': '#22c4c8', '--box': '#38c048', '--yel': '#f8e040', '--page': '#8fd8a0' },
  Crimson: { '--rim': '#d83030', '--bg': '#2a1018', '--cy': '#e85860', '--box': '#c03040', '--yel': '#f8f0f0', '--page': '#e8b0b0' },
  Midnight: { '--rim': '#8060d0', '--bg': '#101028', '--cy': '#5868c8', '--box': '#6048b0', '--yel': '#e0d0ff', '--page': '#303050' },
  Sakura: { '--rim': '#f080b0', '--bg': '#3a1830', '--cy': '#f8a0c8', '--box': '#d0609a', '--yel': '#fff0f8', '--page': '#f8d8e8' },
  Ocean: { '--rim': '#30a0e8', '--bg': '#0a2850', '--cy': '#38b0f0', '--box': '#2878c8', '--yel': '#e8f8ff', '--page': '#a8d8f8' },
  Forest: { '--rim': '#78b838', '--bg': '#142818', '--cy': '#58b868', '--box': '#408838', '--yel': '#f0f8c0', '--page': '#b8d8a0' },
};
const PALETTE = ['#000000', '#ffffff', '#f83030', '#f8a020', '#f8e040', '#30c048', '#2a6cf0', '#38c8f8', '#8048d0', '#f080b0', '#806040', '#808890'];

const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');

export function loadPetCust() {
  try { return { theme: {}, mark: null, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { theme: {}, mark: null }; }
}
function save(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch {} }

export function applyTheme(root, theme) {
  const t = { ...PRESETS.Classic, ...theme };
  for (const [v] of VARS) root.style.setProperty(v, t[v]);
  root.style.setProperty('--rim-d', shade(t['--rim'], 0.7)); root.style.setProperty('--bg2', shade(t['--bg'], 0.72));
  root.style.setProperty('--cy-hi', shade(t['--cy'], 1.45));
  document.documentElement.style.setProperty('--page', t['--page']);
}

// The default mark: an original emblem (not a game asset) — a blue disc, a light ring and a red core.
function defaultMark() {
  const px = [];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.hypot(x - 7.5, y - 7.5);
    px.push(d > 7.6 ? null : d > 6.4 ? '#0a2a68' : d > 4.6 ? '#2a6cf0' : d > 3.4 ? '#e8f4ff' : d > 1.6 ? '#f83030' : '#ffd0c0');
  }
  return px;
}
const toPixels = url => new Promise(res => {
  const img = new Image(); img.onload = () => {
    const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d');
    g.imageSmoothingEnabled = true; const k = Math.min(16 / img.width, 16 / img.height), w = img.width * k, h = img.height * k;
    g.drawImage(img, (16 - w) / 2, (16 - h) / 2, w, h);
    const d = g.getImageData(0, 0, 16, 16).data, px = [];
    for (let i = 0; i < 256; i++) px.push(d[i * 4 + 3] < 96 ? null : '#' + [0, 1, 2].map(j => d[i * 4 + j].toString(16).padStart(2, '0')).join(''));
    res(px);
  }; img.onerror = () => res(null); img.src = url;
});
function paint(g, px) {
  g.clearRect(0, 0, g.canvas.width, g.canvas.height); g.imageSmoothingEnabled = false;
  const k = g.canvas.width / 16;
  px.forEach((c, i) => { if (c) { g.fillStyle = c; g.fillRect((i % 16) * k, (i / 16 | 0) * k, k, k); } });
}

export function setupPetCust({ $, root, onSay = () => {} }) {
  const cust = loadPetCust();
  applyTheme(root, cust.theme);
  let pixels = cust.mark || defaultMark(), pen = PALETTE[6];
  const showMark = () => paint($('#pet-mark').getContext('2d'), cust.mark || defaultMark());
  const editG = $('#mark-edit').getContext('2d'), redraw = () => paint(editG, pixels);
  showMark(); redraw();

  // Colors: presets and one picker per variable.
  $('#theme-presets').replaceChildren(...Object.entries(PRESETS).map(([name, t]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = name;
    b.style.background = t['--bg']; b.style.borderColor = t['--rim']; b.style.color = t['--yel'];
    b.addEventListener('click', () => { cust.theme = { ...t }; save(cust); applyTheme(root, cust.theme); syncPickers(); onSay(`${name} colors.`); });
    return b;
  }));
  const pickers = {};
  $('#theme-colors').replaceChildren(...VARS.map(([v, label]) => {
    const l = document.createElement('label'), i = document.createElement('input'); i.type = 'color';
    i.addEventListener('input', () => { cust.theme = { ...PRESETS.Classic, ...cust.theme, [v]: i.value }; save(cust); applyTheme(root, cust.theme); });
    pickers[v] = i; l.append(i, label); return l;
  }));
  const syncPickers = () => { const t = { ...PRESETS.Classic, ...cust.theme }; for (const [v] of VARS) pickers[v].value = t[v]; };
  syncPickers();
  $('#theme-reset').addEventListener('click', () => { cust.theme = {}; save(cust); applyTheme(root, {}); syncPickers(); });

  // Navi Mark editor: tap / drag paints with the pen; the eraser is the first swatch.
  const pal = $('#mark-palette'), swatch = [];
  const pick = c => { pen = c; swatch.forEach(b => b.classList.toggle('on', b.dataset.c === String(c))); };
  for (const c of [null, ...PALETTE]) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.c = String(c); b.title = c ? c : 'Eraser';
    b.style.background = c || 'repeating-conic-gradient(#ccc 0 25%, #fff 0 50%) 0 0 / 50% 50%';
    b.addEventListener('click', () => pick(c)); swatch.push(b); pal.append(b);
  }
  const own = document.createElement('input'); own.type = 'color'; own.title = 'Any color'; own.value = '#2a6cf0';
  own.addEventListener('input', () => pick(own.value)); pal.append(own);
  pick(pen);
  const cv = $('#mark-edit'); let down = false;
  const at = e => { const r = cv.getBoundingClientRect(); const x = Math.floor((e.clientX - r.left) / r.width * 16), y = Math.floor((e.clientY - r.top) / r.height * 16); if (x >= 0 && x < 16 && y >= 0 && y < 16) { pixels[y * 16 + x] = pen; redraw(); } };
  cv.width = cv.height = 160; redraw();
  cv.addEventListener('pointerdown', e => { down = true; cv.setPointerCapture?.(e.pointerId); pixels = [...pixels]; at(e); });
  cv.addEventListener('pointermove', e => { if (down) at(e); });
  for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => { down = false; });
  $('#mark-clear').addEventListener('click', () => { pixels = Array(256).fill(null); redraw(); });
  $('#mark-default').addEventListener('click', () => { pixels = defaultMark(); cust.mark = null; save(cust); redraw(); showMark(); onSay('Default Navi Mark.'); });
  $('#mark-save').addEventListener('click', () => { cust.mark = [...pixels]; save(cust); showMark(); onSay('Navi Mark saved!'); });
  $('#mark-upload').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const url = URL.createObjectURL(f), px = await toPixels(url); URL.revokeObjectURL(url);
    if (!px) { onSay('That picture could not be read.'); return; }
    pixels = px; redraw(); onSay('Picture loaded as 16×16. Touch it up, then Save mark.');
  });
}
