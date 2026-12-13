// PET Customizer: the menu's color scheme and the player's Navi Mark (64 px square, drawn here, from an uploaded picture or
// from the player's own mark library, added as a .zip or pictures). Everything is saved on the phone (localStorage); nothing is uploaded.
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
// The physical Advanced PET toys' colours (owner, 13 Dec 2026, from his photo of the three): MegaMan's blue PET with gold
// trim, a silver clip and the red / black emblem; ProtoMan's red PET with gold trim, a black clip and the black / white
// emblem; Bass's black PET with gold trim, purple sides and clip. Picked by eye from the photo (app-made).
export const TOY_SCHEMES = {
  MegaMan: { '--rim': '#d4a845', '--bg': '#0c1f4f', '--cy': '#2f63d6', '--box': '#c63a32', '--yel': '#f4dc8c', '--page': '#c4cad2' },
  'ProtoMan.EXE': { '--rim': '#d4a845', '--bg': '#1c0c0c', '--cy': '#d23428', '--box': '#3a3434', '--yel': '#f8f2ea', '--page': '#d8cec6' },
  'Bass.EXE': { '--rim': '#d4a845', '--bg': '#100c14', '--cy': '#8c44b0', '--box': '#36303c', '--yel': '#f2eaf8', '--page': '#c8bcd6' },
};
const PALETTE = ['#000000', '#ffffff', '#f83030', '#f8a020', '#f8e040', '#30c048', '#2a6cf0', '#38c8f8', '#8048d0', '#f080b0', '#806040', '#808890'];
const SIZE = 64, LIB_KEY = 'pet-marks';
import { listZip, readZipEntry } from '../rom/zip.mjs';

// ---------- colour helpers ----------
const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const shade = (hex, k) => rgb2hex(hex2rgb(hex).map(v => v * k));
function rgb2hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)), h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hsl(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return rgb2hex([(r + m) * 255, (g + m) * 255, (b + m) * 255]);
}
const isHex = v => /^#?[0-9a-f]{6}$/i.test(v.trim());
const normHex = v => '#' + v.trim().replace('#', '').toLowerCase();

// A scheme from the Navi's own colours: every visible pixel of the model (not its black shadow or outline) grouped by
// hue in 30° buckets, weighted by how many pixels — so a big area of dark teal armour beats a few bright red feathers.
// Greys (saturation under 0.2) don't vote. The biggest group gives the buttons, panel and page; the next one at least
// 75° away with at least a fifth as many pixels gives the frame, boxes and title (else a silver frame).
export function suggestTheme(canvas) {
  const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data, buckets = Array.from({ length: 12 }, () => ({ n: 0, h: 0, s: 0, l: 0 }));
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const [h, s, l] = rgb2hsl([d[i], d[i + 1], d[i + 2]]);
    if (l < 0.1 || l > 0.93 || s < 0.2) continue;
    const B = buckets[Math.floor(h / 30) % 12]; B.n++; B.h += h; B.s += s; B.l += l;
  }
  const top = buckets.map(B => B.n ? { n: B.n, h: B.h / B.n, s: B.s / B.n, l: B.l / B.n } : null).filter(Boolean).sort((a, b) => b.n - a.n);
  if (!top.length) return null;
  const gap = (a, b) => Math.abs(((a - b + 540) % 360) - 180); // the angle between two hues
  const A = top[0], Bc = top.find(t => gap(t.h, A.h) >= 75 && t.n >= 0.2 * A.n); // a real second colour, not a few stray pixels
  const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  return {
    '--cy': hsl(A.h, cl(A.s, 0.45, 0.8), cl(A.l + 0.12, 0.42, 0.55)), '--bg': hsl(A.h, 0.5, 0.12), '--page': hsl(A.h, 0.35, 0.8),
    ...(Bc ? { '--rim': hsl(Bc.h, cl(Bc.s, 0.55, 0.9), cl(Bc.l + 0.1, 0.45, 0.58)), '--box': hsl(Bc.h, cl(Bc.s, 0.45, 0.7), 0.36), '--yel': hsl(Bc.h, 0.85, 0.8) }
      : { '--rim': '#b8c0cc', '--box': hsl(A.h, 0.45, 0.32), '--yel': '#f0f4f8' }), // one main colour: a silver frame
  };
}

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

// ---------- the mark ----------
function defaultMark(n) { // the generic mark (owner's choice, for now): a gold ring with a dark outline round a black disc
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), r = n / 2;
  for (const [k, col] of [[1, '#1a1400'], [0.96, '#ffcc00'], [0.76, '#1a1400'], [0.73, '#000000']]) { g.fillStyle = col; g.beginPath(); g.arc(r, r, r * k, 0, 7); g.fill(); }
  if (n <= 32) { const d = g.getImageData(0, 0, n, n); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] < 128 ? 0 : 255; g.putImageData(d, 0, 0); } // crisp pixels at small sizes
  return c;
}
const loadImage = url => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = url; });
function fit(img, n, smooth) { // the picture centred in an n×n square
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
  g.imageSmoothingEnabled = smooth; g.imageSmoothingQuality = 'high';
  const w = img.width, h = img.height, k = Math.min(n / w, n / h);
  g.drawImage(img, (n - w * k) / 2, (n - h * k) / 2, w * k, h * k);
  return c;
}
function blit(g, src) { g.clearRect(0, 0, g.canvas.width, g.canvas.height); g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, g.canvas.width, g.canvas.height); }

export function setupPetCust({ $, root, onSay = () => {}, onTheme = () => {} }) {
  const cust = loadPetCust();
  applyTheme(root, cust.theme);
  let markCanvas = defaultMark(SIZE), size = SIZE, work = defaultMark(SIZE), pen = PALETTE[6], suggestion = null, suggestName = '';
  async function loadSaved() {
    if (Array.isArray(cust.mark)) { // 0.131.0 stored 256 colours
      const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d');
      cust.mark.forEach((col, i) => { if (col) { g.fillStyle = col; g.fillRect(i % 16, i / 16 | 0, 1, 1); } });
      cust.mark = c.toDataURL(); cust.markSize = size = 16; save(cust);
    }
    markCanvas = cust.mark ? fit(fit(await loadImage(cust.mark) || defaultMark(SIZE), cust.markSize || SIZE, false), SIZE, false) : defaultMark(size); // older 16 / 32 marks scale up to 64
  }
  function showMark() {
    blit($('#pet-mark').getContext('2d'), markCanvas);
    blit($('#pet-gem').getContext('2d'), markCanvas);
    const icon = document.querySelector('link[rel=icon]'); if (icon) icon.href = cust.mark || './icon-192.png'; // the browser tab icon
  }
  const cv = $('#mark-edit'), editG = cv.getContext('2d');
  cv.width = cv.height = 320;
  function redraw() {
    blit(editG, work);
    if (size <= 32) { // grid lines
      editG.strokeStyle = 'rgba(0,0,0,.12)'; editG.lineWidth = 1; const k = 320 / size; editG.beginPath();
      for (let i = 1; i < size; i++) { editG.moveTo(i * k + .5, 0); editG.lineTo(i * k + .5, 320); editG.moveTo(0, i * k + .5); editG.lineTo(320, i * k + .5); }
      editG.stroke();
    }
  }
  const startWork = src => { work = fit(src, size, src.width > size); redraw(); };
  const syncSize = () => document.querySelectorAll('#mark-size button').forEach(b => b.classList.toggle('on', +b.dataset.n === size));
  loadSaved().then(() => { showMark(); startWork(markCanvas); syncSize(); });

  // ---------- colours ----------
  const pickers = {}, texts = {};
  const syncPickers = () => { const t = { ...PRESETS.Classic, ...cust.theme }; for (const [v] of VARS) { pickers[v].value = t[v]; texts[v].value = t[v]; } };
  const setTheme = (t, say) => { cust.theme = { ...t }; save(cust); applyTheme(root, cust.theme); syncPickers(); onTheme(); if (say) onSay(say); };
  function presetButton(name, t) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = name;
    b.style.background = t['--bg']; b.style.borderColor = t['--rim']; b.style.color = t['--yel'];
    b.addEventListener('click', () => setTheme(t, `${name} colors.`));
    return b;
  }
  const renderPresets = () => $('#theme-presets').replaceChildren(
    ...(suggestion ? [Object.assign(presetButton(`Suggested: ${suggestName}`, suggestion), { className: 'suggested' })] : []),
    ...Object.entries(PRESETS).map(([n, t]) => presetButton(n, t)));
  renderPresets();
  $('#theme-colors').replaceChildren(...VARS.map(([v, label]) => {
    const l = document.createElement('label'), i = document.createElement('input'), t = document.createElement('input');
    i.type = 'color'; t.type = 'text'; t.maxLength = 7; t.spellcheck = false; t.autocomplete = 'off'; t.placeholder = '#rrggbb'; t.setAttribute('aria-label', label + ' hex code');
    const set = val => { cust.theme = { ...PRESETS.Classic, ...cust.theme, [v]: val }; save(cust); applyTheme(root, cust.theme); onTheme(); };
    i.addEventListener('input', () => { t.value = i.value; set(i.value); });
    t.addEventListener('input', () => { if (isHex(t.value)) { const h = normHex(t.value); i.value = h; set(h); t.classList.remove('bad'); } else t.classList.toggle('bad', t.value.replace('#', '').length >= 6); });
    t.addEventListener('blur', () => { t.value = i.value; t.classList.remove('bad'); });
    pickers[v] = i; texts[v] = t;
    const name = document.createElement('span'); name.textContent = label;
    l.append(i, name, t); return l;
  }));
  syncPickers();
  $('#theme-reset').addEventListener('click', () => setTheme({}, 'Classic colors.'));

  // ---------- mark editor ----------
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
  let down = false, last = null;
  const dot = (x, y) => { const g = work.getContext('2d'); if (pen) { g.fillStyle = pen; g.fillRect(x, y, 1, 1); } else g.clearRect(x, y, 1, 1); };
  const at = e => {
    const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * size), y = Math.floor((e.clientY - r.top) / r.height * size);
    if (x < 0 || x >= size || y < 0 || y >= size) return;
    if (last) { const n = Math.max(Math.abs(x - last[0]), Math.abs(y - last[1])); for (let k = 1; k <= n; k++) dot(Math.round(last[0] + (x - last[0]) * k / n), Math.round(last[1] + (y - last[1]) * k / n)); } // fill gaps while dragging
    else dot(x, y);
    last = [x, y]; redraw();
  };
  cv.addEventListener('pointerdown', e => { down = true; last = null; cv.setPointerCapture?.(e.pointerId); at(e); });
  cv.addEventListener('pointermove', e => { if (down) at(e); });
  for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => { down = false; last = null; });
  $('#mark-clear').addEventListener('click', () => { work.getContext('2d').clearRect(0, 0, size, size); redraw(); });
  $('#mark-default').addEventListener('click', () => { cust.mark = null; cust.markSize = size; save(cust); markCanvas = defaultMark(size); startWork(markCanvas); showMark(); onSay('Default Navi Mark.'); });
  $('#mark-save').addEventListener('click', () => { cust.mark = work.toDataURL(); cust.markSize = size; save(cust); markCanvas = work; work = fit(work, size, false); showMark(); onSay('Navi Mark saved!'); });
  $('#mark-upload').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const url = URL.createObjectURL(f), img = await loadImage(url); URL.revokeObjectURL(url);
    if (!img) { onSay('That picture could not be read.'); return; }
    work = fit(img, size, true); redraw(); onSay(`Picture loaded at ${size}×${size}. Touch it up, then Save mark.`);
  });

  // ---------- mark library (the player's own pictures, kept on the phone) ----------
  const loadLib = () => { try { return JSON.parse(localStorage.getItem(LIB_KEY) || '[]'); } catch { return []; } };
  const saveLib = lib => { try { localStorage.setItem(LIB_KEY, JSON.stringify(lib)); return true; } catch { return false; } };
  function renderLib() {
    const lib = loadLib();
    $('#mark-library').replaceChildren(...lib.map(({ name, url }) => {
      const b = document.createElement('button'); b.type = 'button'; b.title = name; b.classList.toggle('on', cust.mark === url);
      const i = new Image(); i.src = url; i.alt = name; b.append(i);
      b.addEventListener('click', async () => {
        const img = await loadImage(url); if (!img) return;
        work = fit(img, SIZE, true); redraw();
        cust.mark = url; cust.markSize = SIZE; save(cust); markCanvas = work; work = fit(work, SIZE, false); showMark(); renderLib(); onSay(`${name} mark.`);
      });
      return b;
    }));
    $('#mark-lib-clear').hidden = !lib.length;
  }
  async function toMark(blob) { // any picture → a 64×64 PNG
    const url = URL.createObjectURL(blob), img = await loadImage(url); URL.revokeObjectURL(url);
    return img ? fit(img, SIZE, true).toDataURL() : null;
  }
  const nice = n => n.split('/').pop().replace(/\.[^.]+$/, '');
  $('#mark-import').addEventListener('change', async e => {
    const files = [...e.target.files]; e.target.value = ''; if (!files.length) return;
    const lib = loadLib(), have = new Set(lib.map(m => m.name)); let added = 0;
    const add = async (name, blob) => { if (have.has(name)) return; const url = await toMark(blob); if (url) { lib.push({ name, url }); have.add(name); added++; } };
    for (const f of files) {
      if (/\.zip$/i.test(f.name)) {
        const bytes = new Uint8Array(await f.arrayBuffer());
        let entries = []; try { entries = listZip(bytes); } catch { onSay('That .zip could not be read.'); continue; }
        for (const en of entries) if (/\.(png|gif|jpe?g|webp|bmp)$/i.test(en.name) && !/(^|\/)(__MACOSX|\.)/.test(en.name)) {
          const type = /\.png$/i.test(en.name) ? 'image/png' : 'image/*';
          await add(nice(en.name), new Blob([await readZipEntry(bytes, en)], { type }));
        }
      } else await add(nice(f.name), f);
    }
    lib.sort((a, b) => a.name.localeCompare(b.name));
    onSay(saveLib(lib) ? `${added} mark${added === 1 ? '' : 's'} added.` : 'Not enough room on this phone for those marks.');
    renderLib();
  });
  $('#mark-lib-clear').addEventListener('click', () => { localStorage.removeItem(LIB_KEY); renderLib(); onSay('Added marks removed.'); });
  renderLib();

  return { // called when the Navi or form changes: refresh the suggested scheme from the model
    suggest(canvas, name) { suggestion = TOY_SCHEMES[name] || suggestTheme(canvas); suggestName = TOY_SCHEMES[name] ? name.replace('.EXE', '') + ' PET' : name; renderPresets(); }, // MegaMan, ProtoMan and Bass: their PET toy's colours
  };
}
