// NAVICUSTOMIZER: the BN6 screen decoded from the ROM (bank.navicust), the game's board colours and rules
// (src/battle/navicust.mjs). Parts list on the right (names from the ROM), INFORMATION below it.
// INFORMATION: the game's descriptions. List: Up/Down pick, A take, Left to the board. Every program uses the game's
// compressed shape (owner, 30 Nov 2026), so there are no compression codes to enter. Holding a part: D-pad move, L/R turn, A place, B put back.
// Board: A on a part → Move / Remove; Right (at the edge) or B back to the list. Start: RUN (checks, saves).
// Select (or the page tab at the top right): the other page (app-made second board; both share the list and the colours).
import { kv } from './kv.mjs';
import { autoFillSteps } from '../battle/autofill.mjs';
import { LINK_NAVIS, LINK_FORMS } from '../../data/link-navis.mjs';
import { requiredPrograms, SOULS, STYLE_PARTS, PROGRAMS, CROSSES, BEASTS, CHAOS_PARTS, COLOR_PARTS, SPECIAL_PARTS, REGUPS, WEAPLV, DARKLCNS, BN3_PARTS, PATCH_PARTS, APP_PARTS, LAYOUTS, COMMAND_ROW, COLOR_NAMES, programOf, cellsOf, colorOf, gridOf, canPlace, run, stats, linkFormOk } from '../battle/navicust.mjs';

const STORE = 'pet.navicust.v1';
export function loadNaviCust() {
  const ok = p => programOf(p.id) && !LEFT_OUT.has(programOf(p.id).name);
  try { const s = JSON.parse(kv.get(STORE)); if (Array.isArray(s?.parts)) { s.player = s.player === 'normal' || LINK_NAVIS.value.some(L => L.name === s.player) ? s.player : 'megaman'; s.parts = s.parts.filter(ok); s.parts2 = Array.isArray(s.parts2) ? s.parts2.filter(ok) : []; s.compressed = Array.isArray(s.compressed) ? s.compressed : []; return s; } } catch {}
  return { parts: [], parts2: [], compressed: [], player: 'megaman' };
}
export const saveNaviCust = n => { kv.set(STORE, JSON.stringify({ parts: n.parts, parts2: n.parts2 || [], compressed: n.compressed || [], player: n.player || 'megaman' })); };
// Both pages (the second is app-made; owner, 2 Dec 2026): src/battle/navicust.mjs stats.
export const naviStats = n => stats(n.parts, LAYOUTS[2], n.parts2 || [], n.player || 'megaman'); // player: MegaMan or Normal Navi (Settings → Your Navi)

// Programs with nothing to do here (owner decision): VS-only support (Rush, Beat, Tango) and overworld programs.
export const LEFT_OUT = new Set(['Rush', 'Beat', 'Tango', 'Collect', 'Millions', 'Humor', 'Poem', 'SlipRunr']);
// The list: every program in each of its colours, then the Cross parts.
const ALL = [
  ...PROGRAMS.filter(p => !LEFT_OUT.has(p.name)).flatMap(p => p.variants.map(v => ({ id: p.id, variant: v.variant, color: v.color, name: p.name, plus: p.plus }))),
  ...CROSSES.map(c => ({ id: c.id, variant: 0, color: c.variants[0].color, name: c.short, cross: true })),
  ...SOULS.map(c => ({ id: c.id, variant: 0, color: c.variants[0].color, name: c.short, cross: true })),
  ...STYLE_PARTS.map(c => ({ id: c.id, variant: 0, color: c.variants[0].color, name: c.short, cross: true })), // BN3 styles (owner, 13 Dec 2026)
  ...BEASTS.map(c => ({ id: c.id, variant: 0, color: c.variants[0].color, name: c.short, cross: true, plus: true })),
  ...CHAOS_PARTS.map(c => ({ id: c.id, variant: 0, color: c.variants[0].color, name: c.short, cross: true, plus: true })),
  ...COLOR_PARTS.map(c => ({ id: c.id, variant: 0, color: c.variants[0].color, name: c.short, cross: true, colorPart: true })),
  ...REGUPS.map(c => ({ id: c.id, variant: 0, color: c.variants[0].color, name: c.short, plus: true })),
  ...WEAPLV.flatMap(c => c.variants.map(v => ({ id: c.id, variant: v.variant, color: v.color, name: c.short }))),
  ...DARKLCNS.map(c => ({ id: c.id, variant: 0, color: c.variants[0].color, name: c.short })), // BN3 DarkLcns (owner, 14 Dec 2026)
  ...BN3_PARTS.flatMap(c => c.variants.map(v => ({ id: c.id, variant: v.variant, color: v.color, name: c.short, plus: c.plus }))), // BN3-only programs (owner, 14 Dec 2026)
  ...SPECIAL_PARTS.map(c => ({ id: c.id, variant: 0, color: c.variants[0].color, name: c.short, plus: true, special: c.special })), // a Link Navi's special chip (owner, 5 Dec 2026)
  ...APP_PARTS.map(c => ({ id: c.id, variant: 0, color: c.variants[0].color, name: c.short, plus: false })), // MegaBooster (owner, 29 Dec 2026)
  ...PATCH_PARTS.map(c => ({ id: c.id, variant: 0, color: c.variants[0].color, name: c.short, plus: c.plus, patch: true })), // Patch Card parts (owner plan, 7 Dec 2026)
];
// Bug types by the Navi stat their effect sets (byte_813CC18): 1 ProcessingBug (0x31), 2 EmotionBug (0x24),
// 4 TurnsUntilCustBugActivates (0x63); the others' stats are unnamed in the disassembly, so they show as numbers.
const BUG_NAMES = ['', 'Processing', 'Emotion', '', 'Custom'];
const CELL = (x, y) => [3 + 20 * x, 19 + 20 * y]; // board cell (x, y) top-left on screen
const ROWS = 4;

// owned (Story Mode, 15 Dec 2026): () => { 'id.variant': count } — the list holds only owned programs; null (the sandbox
// PET) lists every program. Rewards go to that inventory unequipped.
export function createNaviCustUI({ getBank, navi, onExit, owned = null }) {
  let mode = 'list', cur = 0, top = 0, held = null, heldFrom = null, heldPage = null, bx = 3, by = 3, menu = 0, msg = null, running = null, pg = 0, auto = null, undo = null;
  navi.compressed ||= []; navi.parts2 ||= [];
  const own = e => LINK_FORMS[navi.player]?.[e.id]; // a form's name on this Navi (Bass's MegaMan Crosses)
  const page = () => pg ? navi.parts2 : navi.parts, both = () => [...navi.parts, ...navi.parts2];
  // The list holds the programs not on the board (nor in hand): a placed program leaves it, a removed one comes back.
  let ENTRIES = ALL;
  const refresh = () => { // a program leaves the list once every copy owned is on the boards (Story: the slot's count, e.g. a second HP+50; the sandbox has one of each)
    const O = owned?.();
    ENTRIES = ALL.filter(e => !O || (O[`${e.id}.${e.variant}`] || 0) > 0).filter(e => e.special ? e.special === navi.player : (e.colorPart ? navi.player === 'normal' : !(e.cross && (navi.player || 'megaman') !== 'megaman' && !linkFormOk(navi.player, e.id)))).filter(e => { const same = p => p && p.id === e.id && p.variant === e.variant; return both().filter(same).length + (same(held) ? 1 : 0) < (O ? O[`${e.id}.${e.variant}`] || 0 : 1); }); // a Link Navi (owner, 5 Dec 2026): only its own special chip part; no Soul / Cross / Beast / Chaos / colour parts
    cur = Math.max(0, Math.min(cur, ENTRIES.length - 1)); top = Math.max(0, Math.min(top, cur, Math.max(0, ENTRIES.length - ROWS)));
    if (cur >= top + ROWS) top = cur - ROWS + 1;
  };
  refresh();
  const say = t => { msg = new String(t); }; // a String object, so it can carry flags (auto)
  const layout = LAYOUTS[2];

  // Auto Fill (app-made, owner request 7 Dec 2026; src/battle/autofill.mjs): keeps form parts and the Navi's own programs,
  // refills both boards with the parts that raise its stats most with no bugs; then A keeps it, B puts the boards back.
  function startAuto() {
    if (running || auto || held) return;
    undo = { parts: navi.parts.map(q => ({ ...q })), parts2: navi.parts2.map(q => ({ ...q })) };
    auto = { it: autoFillSteps({ parts: navi.parts, parts2: navi.parts2, player: navi.player || 'megaman' }) };
  }
  function stepAuto() {
    const t0 = performance.now();
    while (performance.now() - t0 < 12) {
      const r = auto.it.next(); if (!r.done) continue;
      const before = naviStats(navi);
      navi.parts.splice(0, navi.parts.length, ...r.value.parts); navi.parts2.splice(0, navi.parts2.length, ...r.value.parts2);
      saveNaviCust(navi); refresh(); auto = null; mode = 'list';
      const s = naviStats(navi), hp = s.hpPlus - before.hpPlus;
      say(['AUTO FILL done!', `HP+${s.hpPlus} Atk${s.attack + 1} Spd${s.speed + 1} Chg${s.charge + 1}`, `Custom ${s.custom}  No bugs`, 'A: keep   B: undo'].join('|'));
      msg.auto = true; void hp; return;
    }
  }
  function input(k, pad) {
    if (running || auto) return; // the RUN animation / Auto Fill plays out
    if (msg) { if (msg.auto && k === 'b') { navi.parts.splice(0, navi.parts.length, ...undo.parts); navi.parts2.splice(0, navi.parts2.length, ...undo.parts2); saveNaviCust(navi); refresh(); } if (k === 'a' || k === 'b' || k === 'start') msg = null; return; }
    if (k === 'l' && mode === 'board') { startAuto(); return; } // L on the board: Auto Fill
    if (k === 'select' && (mode === 'list' || mode === 'board' || mode === 'place')) { pg ^= 1; return; } // the other page (a part in hand goes with you)
    if (mode === 'list') {
      if (k === 'up') { cur = cur > 0 ? cur - 1 : ENTRIES.length - 1; if (cur < top) top = cur; if (cur >= top + ROWS) top = Math.max(0, cur - ROWS + 1); } // up from the top wraps to the bottom
      else if (k === 'down') { cur = cur < ENTRIES.length - 1 ? cur + 1 : 0; if (cur >= top + ROWS) top = cur - ROWS + 1; if (cur < top) top = cur; } // and down from the bottom to the top
      else if (k === 'l') { cur = Math.max(0, cur - ROWS); top = Math.max(0, top - ROWS); }
      else if (k === 'r') { cur = Math.min(ENTRIES.length - 1, cur + ROWS); top = Math.max(0, Math.min(ENTRIES.length - ROWS, top + ROWS)); }
      else if (k === 'a') { const e = ENTRIES[cur]; if (!e) return; held = { id: e.id, variant: e.variant, x: 3, y: 3, rot: 0 }; heldFrom = null; mode = 'place'; }
      else if (k === 'left') mode = 'board';
      else if (k === 'start') runCheck();
      else if (k === 'b') onExit();
      return;
    }
    if (mode === 'place') {
      const step = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[k];
      if (step) { held.x = Math.max(-1, Math.min(7, held.x + step[0])); held.y = Math.max(-1, Math.min(7, held.y + step[1])); }
      else if (k === 'r' || k === 'l') held.rot = (held.rot + (k === 'r' ? 1 : 3)) & 3;
      else if (k === 'a') {
        if (!canPlace(page(), held, layout)) { say("It won't fit|there."); return; }
        page().push(held); held = null; mode = heldFrom ? 'board' : 'list'; saveNaviCust(navi); refresh();
      } else if (k === 'b') { if (heldFrom) (heldPage || page()).push(heldFrom); held = null; mode = heldFrom ? 'board' : 'list'; refresh(); }
      return;
    }
    if (mode === 'board') {
      const step = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[k];
      if (step) { if (k === 'right' && bx >= 6) { mode = 'list'; return; } bx = Math.max(0, Math.min(6, bx + step[0])); by = Math.max(0, Math.min(6, by + step[1])); }
      else if (k === 'a') { if (gridOf(page())[by][bx]) { mode = 'menu'; menu = 0; } }
      else if (k === 'b') mode = 'list';
      else if (k === 'start') runCheck();
      return;
    }
    if (mode === 'menu') {
      if (k === 'up' || k === 'down') menu ^= 1;
      else if (k === 'b') mode = 'board';
      else if (k === 'a') {
        const i = gridOf(page())[by][bx] - 1; if (i < 0) { mode = 'board'; return; }
        if (menu === 1 && requiredPrograms(navi.player).some(P => P.id === page()[i].id)) { mode = 'board'; say(["This is your Navi's", 'own program. It', 'can only be moved.'].join('|')); return; } // owner, 5 Dec 2026
        const [p] = page().splice(i, 1);
        if (menu === 0) { held = { ...p }; heldFrom = p; heldPage = page(); mode = 'place'; } else mode = 'board';
        saveNaviCust(navi); refresh();
      }
    }
  }
  // RUN (sub_813686C → states 0x04–0x1C, 0x20, 0x30, 0x28): the game's chevron band runs along the command line while the
  // parts on it light up cell by cell (20 frames a cell, 1 px a frame), then all of them blink for 0x50 frames at 2 px a frame,
  // the band narrows away over 0x50 frames at 3 px, and the message "OK! RUN complete!" (script 1) closes it.
  const RUN = { cell: 20, cells: 7, fast: 0x50, out: 0x50 };
  function runCheck() { saveNaviCust(navi); running = { t: 0 }; }
  function runDone() {
    running = null;
    const s = naviStats(navi);
    if (s.formError?.error === 'required') { say(['ERROR!', `Install ${s.formError.parts.join(', ')}`.slice(0, 24), `for ${navi.player}.`].join('|')); return; } // a Link Navi's own program is off both boards
    if (s.formError) { say(['ERROR!', 'This program', 'cannot be executed.'].join('|')); return; } // owner rule: incompatible Cross / Soul / Beast parts
    const bugs = s.run.levels.map((n, t) => n ? `${BUG_NAMES[t] ? BUG_NAMES[t] + ' bug' : 'Bug type ' + t} Lv${n}` : '').filter(Boolean);
    const N = getBank()?.navicust, game = N?.message?.(1)?.map(l => l.split(/\s{2,}/).pop().trim()).filter(Boolean) || ['OK!', 'RUN complete!'];
    say([...game, ...(bugs.length && !s.bugStop ? [`Bugs: ${bugs.slice(0, 2).join(', ')}`] : [])].join('|'));
  }
  function tap(x, y) {
    if (auto) return;
    if (msg) { msg = null; return; } // a tap keeps an Auto Fill
    if (x >= 140 && y >= 22 && y < 22 + 16 * ROWS) { const i = top + ((y - 24) / 16 | 0); if (i === cur && mode === 'list') input('a'); else { cur = Math.min(ENTRIES.length - 1, Math.max(0, i)); mode = 'list'; } return; }
    const gx = Math.floor((x - 3) / 20), gy = Math.floor((y - 19) / 20);
    if (gx >= 0 && gx < 7 && gy >= 0 && gy < 7) {
      if (mode === 'place') { if (held.x === gx && held.y === gy) input('a'); else { held.x = gx; held.y = gy; } return; }
      bx = gx; by = gy; mode = 'board'; input('a'); return;
    }
    if (y < 16 && x >= 206) { input('select'); return; } // the page tab
    if (y < 16 && x >= 166 && x < 204) { startAuto(); return; } // the AUTO tab
    if (y < 16) input(mode === 'list' ? 'b' : 'start');
  }

  function text(g, str, x, y, color) {
    const T = getBank()?.custom?.text;
    if (!T) { g.fillStyle = color || '#fff'; g.font = '8px monospace'; g.fillText(str, x, y + 11); return; }
    const c = T(str);
    if (!color) { g.drawImage(c, x, y); return; }
    const t = document.createElement('canvas'); t.width = c.width; t.height = c.height;
    const tg = t.getContext('2d'); tg.drawImage(c, 0, 0); // the glyphs' light pixels take the colour, the dark outline stays (the whole glyph height)
    const im = tg.getImageData(0, 0, t.width, t.height), d = im.data, k = parseInt(color.slice(1), 16), rgb = [k >> 16, k >> 8 & 255, k & 255];
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] && d[i] + d[i + 1] + d[i + 2] > 450) { d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; }
    tg.putImageData(im, 0, 0);
    g.drawImage(t, x, y);
  }
  const rgbOf = e => { const c = getBank()?.navicust?.colors[0][e.color] ?? 0x7fff; return `rgb(${(c & 31) << 3},${(c >> 5 & 31) << 3},${(c >> 10 & 31) << 3})`; };

  // The board's frame pixels in the band's rows, drawn back over the band: everything outside the command line's
  // cells except the notch interiors (the window's dark fill, 0x3128 → (40, 64, 104)).
  const over = document.createElement('canvas'); over.width = 140; over.height = 24;
  function overFrame(g, board) {
    const line = layout[COMMAND_ROW].map((v, x) => v === 1 ? x : -1).filter(x => x >= 0), [lx] = CELL(line[0], 0), [rx] = CELL(line.at(-1) + 1, 0);
    const og = over.getContext('2d'); og.clearRect(0, 0, 140, 24); og.drawImage(board, 3, 80, 140, 24, 0, 0, 140, 24);
    const d = og.getImageData(0, 0, 140, 24), px = d.data;
    for (let y = 0; y < 24; y++) for (let x = 0; x < 140; x++) {
      const p = (y * 140 + x) * 4, X = x + 3;
      if ((X >= lx && X < rx) || (px[p] === 40 && px[p + 1] === 64 && px[p + 2] === 104)) px[p + 3] = 0;
    }
    og.putImageData(d, 0, 0); g.drawImage(over, 3, 80);
  }
  function draw(g) {
    const N = getBank()?.navicust;
    g.save(); g.imageSmoothingEnabled = false;
    if (!N) { g.fillStyle = '#000'; g.fillRect(0, 0, 240, 160); text(g, 'Import a BN6 ROM', 40, 70); g.restore(); return; }
    // board cells: installed parts, the held part highlighted
    const parts = page(), grid = gridOf(parts);
    const cells = Array.from({ length: 7 }, (_, y) => Array.from({ length: 7 }, (_, x) => {
      const i = grid[y][x] - 1, frame = layout[y][x] === 3;
      if (i < 0) return { color: 0, frame };
      const P = programOf(parts[i].id);
      return { color: colorOf(parts[i]), plus: P.plus, frame: false, covered: frame };
    }));
    let fits = true;
    if (held) {
      const P = programOf(held.id); fits = canPlace(parts, held, layout);
      const blink = (performance.now() >> 7) & 1;
      for (const [x, y] of cellsOf(held)) if (x >= 0 && x < 7 && y >= 0 && y < 7 && layout[y][x])
        cells[y][x] = { color: colorOf(held), plus: P.plus, hi: fits || blink, frame: false };
    }
    if (running) { // RUN: light the parts on the command line, blinking between the normal and bright sets (sub_813C06C)
      const t = running.t, upto = t < RUN.cell * RUN.cells ? Math.floor(t / RUN.cell) : 6, blink = (t >> 3) & 1;
      for (let x = 0; x <= upto; x++) {
        const i = grid[COMMAND_ROW][x] - 1; if (i < 0) continue;
        for (let y = 0; y < 7; y++) for (let xx = 0; xx < 7; xx++) if (grid[y][xx] - 1 === i) cells[y][xx] = { ...cells[y][xx], hi: !!blink };
      }
    }
    const used = [...new Set(both().map(colorOf))]; // the colour strip: the board's colours in the order they were placed (unk_2022B70); both pages share it (owner)
    const boardImg = N.board(cells, 0, used);
    g.drawImage(boardImg, 0, 0);
    { // the page tab (app-drawn): which board is shown; Select or a tap switches
      g.fillStyle = 'rgba(8,24,48,.9)'; g.fillRect(206, 1, 32, 14); g.strokeStyle = '#a8d8f8'; g.strokeRect(206.5, 1.5, 31, 13);
      text(g, `${pg + 1}/2`, 210, 2, pg ? '#f8f040' : null);
      g.fillStyle = 'rgba(8,24,48,.9)'; g.fillRect(166, 1, 38, 14); g.strokeStyle = '#a8d8f8'; g.strokeRect(166.5, 1.5, 37, 13); // the AUTO tab (app-drawn): tap or L on the board
      text(g, 'AUTO', 170, 2, auto ? '#f8f040' : null);
    }
    if (auto) stepAuto();
    if (running) { // the band (BG3 maps 0 / 1, scrolling right from 252), clipped to the board's command line
      const t = running.t, A = RUN.cell * RUN.cells, B = A + RUN.fast, C = B + RUN.out;
      const scroll = 252 - (t < A ? t : t < B ? A + 2 * (t - A) : A + 2 * RUN.fast + 3 * (t - B));
      const img = N.bandImage?.[t < A ? 0 : 1];
      if (img) {
        const h = t < B ? 24 : Math.max(0, Math.round(24 * (C - t) / RUN.out)), y0 = 80 + (24 - h) / 2;
        g.save(); g.beginPath(); g.rect(3, y0, 140, h); g.clip();
        const x0 = ((-scroll % 256) + 256) % 256;
        g.drawImage(img, x0 - 256, 80); g.drawImage(img, x0, 80);
        g.restore();
        overFrame(g, boardImg); // the band runs above the programs but behind the window frame and the green screen (owner)
      }
      if (++running.t >= C) runDone();
    }
    // parts that sit off the board while held: outline only
    if (held) for (const [x, y] of cellsOf(held)) if (x >= 0 && x <= 6 && y >= 0 && y <= 6 && !layout[y][x]) { const [sx, sy] = CELL(x, y); g.strokeStyle = '#f04040'; g.strokeRect(sx + 1.5, sy + 1.5, 16, 16); } // corner cells: off the board
    // list
    for (let r = 0; r < ROWS; r++) {
      const i = top + r; if (i >= ENTRIES.length) break;
      const e = ENTRIES[i], y = 26 + 16 * r;
      if (i === cur) { g.fillStyle = mode === 'list' ? 'rgba(248,248,160,.55)' : 'rgba(248,248,248,.25)'; g.fillRect(142, y - 2, 94, 15); }
      g.fillStyle = rgbOf(e); g.fillRect(144, y + 2, 8, 8); g.strokeStyle = '#183048'; g.strokeRect(144.5, y + 2.5, 7, 7);
      if (e.plus) { g.fillStyle = 'rgba(24,48,72,.6)'; g.fillRect(147, y + 3, 2, 6); g.fillRect(145, y + 5, 6, 2); }
      text(g, own(e)?.short || e.name, 155, y);
    }
    g.fillStyle = '#f8f8f8'; g.fillRect(236, 26 + Math.round((16 * ROWS - 10) * cur / Math.max(1, ENTRIES.length - 1)), 2, 10); // list position
    // INFORMATION
    // the part in hand, the list's cursor, or the placed part under the board cursor (looked up in the full list: placed
    // and held parts leave ENTRIES)
    const find = q => ALL.find(x => x.id === q.id && x.variant === q.variant);
    const e = held ? find(held) : mode === 'list' ? ENTRIES[cur] : (() => { const i = gridOf(parts)[by][bx] - 1; return i >= 0 ? find(parts[i]) : null; })();
    if (running) text(g, 'RUN...', 150, 111); // script 6
    else if (e) { // its name (app), then the game's description (CompText873ECC8), 3 lines of up to 8 characters
      const P = programOf(e.id);
      text(g, own(e)?.short || e.name, 150, 106, '#f8f040');
      (own(e)?.info || P.info).slice(0, 3).forEach((l, i) => text(g, l, 150, 117 + 11 * i));
    }
    // cursor on the board
    if (mode === 'board' || mode === 'menu') {
      const [sx, sy] = CELL(bx, by), f = N.cursor[(performance.now() / 100 | 0) % N.cursor.length];
      g.drawImage(f.image, sx + 9 - f.originX, sy + 9 - f.originY);
    }
    if (mode === 'menu') { const [sx, sy] = CELL(bx, by), m = N.menu; const mx = Math.min(240 - m.image.width, sx + 20), my = Math.min(160 - m.image.height, sy); g.drawImage(m.image, mx, my); g.fillStyle = '#f8f040'; g.fillRect(mx + 3, my + 4 + 10 * menu, 3, 5); }
    if (auto) { g.fillStyle = 'rgb(8,24,48)'; g.fillRect(12, 96, 216, 32); g.strokeStyle = '#a8d8f8'; g.strokeRect(12.5, 96.5, 215, 31); text(g, 'AUTO FILL...', 20, 99); text(g, 'Finding the best parts', 20, 113); }
    if (msg) {
      const T0 = getBank()?.custom?.text, lh = Math.max(12, T0 ? T0('A').height - 1 : 14), lines = msg.split('|'), h = lh * lines.length + 6, y0 = Math.max(2, 160 - 2 - h); // the box sized to its lines and kept on screen (owner, 13 Dec 2026)
      g.fillStyle = 'rgb(8,24,48)'; g.fillRect(12, y0, 216, h); g.strokeStyle = '#a8d8f8'; g.strokeRect(12.5, y0 + 0.5, 215, h - 1);
      const T = getBank()?.custom?.text, fit = l => { if (T) while (l.length > 1 && T(l).width > 204) l = l.slice(0, -1); return l; }; // inside the box
      lines.forEach((l, i) => text(g, fit(l), 20, y0 + 3 + lh * i));
    }
    g.restore();
  }
  return { input, tap, draw, refresh }; // refresh: after the boards change from outside (a Story slot loaded)
}
