// F117 (22 Dec 2026): Story Mode's E-Mail, on BN6's own screen (src/rom/mailscreen.mjs: HandleEmailMenu 0x81279F8) with the
// campaign's messages. The game's rules: four rows at a time, newest first; Up / Down move the cursor (its three frames 6
// ticks each) and scroll the list; A opens the message in the chatbox with its sender's face, page by page; its last page
// marks it read (white → light blue, the flashing NEW mark goes); B leaves. MegaMan's line in the chatbox: new mail / pick
// one / none yet. START turns the order round (the game's sort window orders by kind and sender too; a story slot has too
// few messages for that — app choice). Looking at the list changes nothing in the story.
import { worldText, drawChat, msgInput, fitText } from '../ui/cyberworld.mjs';
import { MAIL_SCREEN as L } from '../rom/mailscreen.mjs';
import { UI_SOUND } from '../../data/sounds.mjs';

const FADE = 8;
// list: [{ id, from, subject, pages, face, read() }] in the order they came; done(): the screen has closed.
export function openMailScreen(list, { at = null, done = () => {}, onRead = () => {}, sound = () => {}, layout = p => p } = {}) {
  const M = { list: [...list].reverse(), cur: 0, top: 0, t: 0, fade: 0, closing: false, msg: null, newest: true, done, onRead, sound, layout };
  M.greet = !M.list.length ? 'none' : M.list.some(m => !m.read()) ? 'isNew' : 'pick';
  if (at) { M.cur = Math.max(0, M.list.findIndex(m => m.id === at)); scroll(M); }
  return M;
}
const scroll = M => { if (M.cur < M.top) M.top = M.cur; else if (M.cur >= M.top + L.rows) M.top = M.cur - L.rows + 1; };
export const closeMail = M => { M.closing = true; M.msg = null; };
export function stepMail(M) { // true once closed
  M.t++; if (!M.closing) { M.fade = Math.min(FADE, M.fade + 1); return false; }
  return --M.fade <= 0;
}
export function mailInput(M, k) {
  if (M.closing || M.fade < FADE) return;
  if (M.msg) { // the open message: A (or B) turns the page; the last page marks it read; B before that leaves it unread
    const it = M.reading, last = M.msg.i >= M.msg.pages.length - 1;
    if (k === 'b' && !last) { M.msg = null; M.sound(UI_SOUND.menuBack); return; }
    if (k === 'a' || k === 'b') { msgInput(M, 'a'); if (!M.msg) { const first = !it.read(); M.greet = 'pick'; M.onRead(it, first); } }
    return;
  }
  const n = M.list.length;
  if (k === 'b' || (k === 'a' && !n)) { M.sound(UI_SOUND.menuBack); closeMail(M); return; }
  if (!n) return;
  if (k === 'up' || k === 'down') { if (n > 1) { M.cur = (M.cur + (k === 'up' ? n - 1 : 1)) % n; scroll(M); M.sound(UI_SOUND.menuCursor); } return; }
  if (k === 'start') { const id = M.list[M.cur].id; M.list.reverse(); M.newest = !M.newest; M.cur = M.list.findIndex(m => m.id === id); M.top = 0; scroll(M); M.sound(UI_SOUND.menuSelect); return; }
  if (k === 'a') { M.sound(UI_SOUND.menuSelect); M.reading = M.list[M.cur]; M.msg = { pages: M.layout(M.reading.pages, M.reading.face), i: 0, face: M.reading.face }; }
}
// The game's bold letters in a palette row's ink and shadow (the font is decoded white on a dark shadow).
const inked = new Map();
function ink(bank, str, P, maxW) {
  const T = bank?.menus?.status?.text; if (!T) return null;
  let s = String(str), c = T('bold', s), font = 'bold'; if (c.width > maxW) { font = 'thin'; c = T(font, s); } while (c.width > maxW && s.length > 1) { s = s.slice(0, -1).trimEnd(); c = T(font, s + '.'); }
  const k = font + s + P[1]; if (inked.has(k)) return inked.get(k);
  const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const g = o.getContext('2d'); g.drawImage(c, 0, 0);
  const d = g.getImageData(0, 0, o.width, o.height); for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3]) { const lit = d.data[i] + d.data[i + 1] + d.data[i + 2] > 380, q = lit ? P[1] : P[2]; d.data[i] = q[0]; d.data[i + 1] = q[1]; d.data[i + 2] = q[2]; }
  g.putImageData(d, 0, 0); inked.set(k, o); return o;
}
export function drawMail(g, bank, ow, M, faceOf, promptFace = null) {
  const S = ow?.mailScreen, rows = M.list.slice(M.top, M.top + L.rows);
  if (S) g.drawImage(S.back, 0, 0); else { g.fillStyle = '#103850'; g.fillRect(0, 0, 240, 160); worldText(g, bank, 'E-MAIL', 16, 2); }
  rows.forEach((m, r) => {
    const y = L.row(r), read = m.read(), P = S?.text[read ? 'read' : 'unread'];
    if (S) { g.drawImage(S.icons[m.icon ?? 1] || S.icons[1], L.icon, y);
      const a = ink(bank, m.subject, P, L.firstW), b = ink(bank, m.from, S.text.second, L.secondW); if (a) g.drawImage(a, L.first, y + 2); if (b) g.drawImage(b, L.second, y + 2);
      if (!read) g.drawImage(S.isNew[(M.t / 6 | 0) % 2], L.isNew, y - 1); }
    else { fitText(g, bank, m.subject, L.first, y, L.firstW); fitText(g, bank, m.from, L.second, y, L.secondW); if (!read) worldText(g, bank, 'NEW', 8, y); }
  });
  if (M.list.length && S) { g.drawImage(S.cursor[(M.t / 6 | 0) % 3], L.cursor, L.row(M.cur - M.top)); const more = Math.max(0, M.list.length - L.rows); g.drawImage(S.bar, L.bar.x, L.bar.y + (more ? Math.round((L.bar.h - 16) * M.top / more) : 0)); }
  if (M.msg) drawChat(g, bank, ow, M.msg, faceOf(M.msg.face));
  else { const p = S?.prompts[M.greet] || ({ isNew: ["You've got mail!"], pick: ['Which mail?'], none: ['No mail yet.'] })[M.greet]; drawChat(g, bank, ow, { pages: [p], i: 0, choice: true }, faceOf(promptFace)); }
  if (M.fade < FADE) { g.fillStyle = `rgba(0,0,0,${1 - Math.max(0, M.fade) / FADE})`; g.fillRect(0, 0, 240, 160); }
}
