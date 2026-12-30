// Drawing for the story objectives of src/battle/storymodes.mjs (story engine 1.15): Roll, the bug on the pilot's neck and its mark, the
// scanning shield, a die's blast area and countdown, and the objective line. All app-drawn; the Navis, the die and the
// NumberBalls are the games' own sprites. Every cue has a shape and words, so none depends on colour or sound.
import { BAR_COLORS } from '../battle/storylayers.mjs';
import { blastCells } from '../battle/storymodes.mjs';
const BUG = ['..r.r..', '.kkkkk.', 'kRrrrRk', 'kryryrk', 'kRrrrRk', '.kkkkk.', 'k.k.k.k'], PAL = { k: '#30081c', r: '#e02848', R: '#ff7088', y: '#ffe860' };
export function drawBug(g, x, y, wig = 0) { BUG.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') { g.fillStyle = PAL[c]; g.fillRect(Math.round(x) + i + (j === 6 ? wig : 0), Math.round(y) + j, 1, 1); } })); }
export function storyModeDraw(g, s, bank, draw, { anchor, sprite, PANEL_W, PANEL_H, FIELD_Y }) {
  const M = s.mode2; if (!M || !['rescue', 'defend'].includes(M.type)) return; const e = s.enemies.find(q => q.storyFoe); if (!e) return; const [ax, ay] = anchor(e.drawX ?? e.x, e.drawY ?? e.y);
  if (M.type === 'rescue') {
    const q = M.roll, [rx, ry] = anchor(q.x, q.y);
    draw.push({ y: q.y + 0.02, fn: () => { sprite(g, bank, 'roll', q.seq, q.t, rx - (q.seq === 'flinch' ? 0 : 0), ry, () => { g.fillStyle = '#ff70a0'; g.fillRect(rx - 6, ry - 28, 12, 28); }, 0, true); } });
    const back = !!e.faceBack, bx = ax + (back ? -10 : 5), by = ay - 33;
    draw.push({ y: e.y + (back ? 0.03 : -0.03), fn: () => { if (!M.bug && !e.calm && e.anim !== 'vanish') drawBug(g, bx, by, (s.tick >> 3) & 1); } });
    if (M.bug) draw.push({ y: 9, fn: () => { const t = M.bug.t; if (t < 34) drawBug(g, ax - 10 + t * 1.6, ay - 33 - t * 2 + t * t * 0.09, t & 1); else if (t < 48) { g.strokeStyle = `rgba(255,232,96,${1 - (t - 34) / 14})`; g.lineWidth = 2; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, r0 = 3 + (t - 34), X = ax + 48, Y = ay + 4; g.beginPath(); g.moveTo(X + Math.cos(a) * r0, Y + Math.sin(a) * r0); g.lineTo(X + Math.cos(a) * (r0 + 5), Y + Math.sin(a) * (r0 + 5)); g.stroke(); } } } });
    if (M.open) {
      const mark = M.open === 'mark', on = (s.tick >> 2) & 1, left = 1 - M.openT / M.openLen;
      draw.push({ y: 9, fn: () => {
        if (mark) { // a lit row to shoot down, closing brackets and an arrow on the bug
          const cx = bx + 3.5, cy = by + 3.5, r = 10 + Math.round(8 * left); g.strokeStyle = on ? '#80ffb0' : '#20c070'; g.lineWidth = 2;
          for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(cx + u * r, cy + v * (r - 5)); g.lineTo(cx + u * r, cy + v * r); g.lineTo(cx + u * (r - 5), cy + v * r); g.stroke(); }
          const X0 = cx - 30 + (on ? 3 : 0); g.fillStyle = '#102030'; g.beginPath(); g.moveTo(X0 + 5, cy - 9); g.lineTo(X0 + 17, cy); g.lineTo(X0 + 5, cy + 9); g.fill(); g.fillRect(X0 - 5, cy - 4, 11, 8); g.fillStyle = '#ffe860'; g.beginPath(); g.moveTo(X0 + 7, cy - 6); g.lineTo(X0 + 15, cy); g.lineTo(X0 + 7, cy + 6); g.fill(); g.fillRect(X0 - 3, cy - 2, 10, 4);
        } else { g.fillStyle = on ? '#ff3030' : '#fff'; g.beginPath(); g.moveTo(rx, ry - 62); g.lineTo(rx - 9, ry - 46); g.lineTo(rx + 9, ry - 46); g.fill(); g.fillStyle = on ? '#fff' : '#d02020'; g.fillRect(rx - 1, ry - 57, 2, 6); g.fillRect(rx - 1, ry - 50, 2, 2); }
        const w = 44, X = (mark ? ax : rx) - w / 2, Y = ay + 7; g.fillStyle = '#101020'; g.fillRect(X - 1, Y - 1, w + 2, 5); g.fillStyle = mark ? '#40e080' : '#ff4040'; g.fillRect(X, Y, Math.max(0, w * left), 3);
      } });
      for (let x = 0; x < 4; x++) { g.fillStyle = mark ? `rgba(90,255,160,${on ? .28 : .16})` : `rgba(255,80,80,${on ? .3 : .16})`; g.fillRect(x * PANEL_W + 3, FIELD_Y + e.y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9); }
    }
    for (const h of s.hazards) if (h.bolt) { const [hx, hy] = anchor(h.bolt.x, h.bolt.y); draw.push({ y: h.bolt.y + 0.04, fn: () => { g.fillStyle = '#ffb040'; g.beginPath(); g.arc(hx, hy - 20, 6, 0, 7); g.fill(); g.fillStyle = '#fff4c0'; g.beginPath(); g.arc(hx - 1, hy - 20, 3, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(hx - 5, hy - 2, 10, 2); } }); }
  } else {
    if (e.state !== 'over') draw.push({ y: e.y + 0.03, fn: () => { // the scanning shield: a hex screen in front of him, brighter when something hits it
      const hit = e.scanHit > 0, x = ax - 20, k = (s.tick >> 1) % 36; g.strokeStyle = hit ? '#fff' : 'rgba(120,230,255,.85)'; g.fillStyle = hit ? 'rgba(200,245,255,.6)' : 'rgba(90,200,255,.22)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, ay - 44); g.lineTo(x + 7, ay - 38); g.lineTo(x + 7, ay - 6); g.lineTo(x, ay); g.lineTo(x - 5, ay - 6); g.lineTo(x - 5, ay - 38); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#d8ffff'; g.fillRect(x - 4, ay - 42 + k, 10, 1); } });
    const D = M.die; if (D?.landed) { const left = D.fuse + 40 - D.t, on = ((s.tick >> (left < 60 ? 2 : 3)) & 1); for (const [x, y] of D.cells) { g.fillStyle = D.face >= 4 ? (on ? 'rgba(255,60,60,.75)' : 'rgba(255,60,60,.35)') : (on ? 'rgba(255,190,40,.75)' : 'rgba(255,190,40,.35)'); g.fillRect(x * PANEL_W + 3, FIELD_Y + y * PANEL_H + 3, PANEL_W - 6, PANEL_H - 9); g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(x * PANEL_W + 4.5, FIELD_Y + y * PANEL_H + 4.5, PANEL_W - 9, PANEL_H - 12); }
      const [dx, dy] = anchor(D.x, D.y); draw.push({ y: 9, fn: () => { const n = Math.max(0, Math.ceil(left / 60)); g.fillStyle = '#101020'; g.fillRect(dx - 17, dy - 40, 34, 5); g.fillStyle = D.face >= 4 ? '#ff4040' : '#ffc040'; g.fillRect(dx - 16, dy - 39, 32 * Math.max(0, left / D.fuse), 3); } }); }
  }
}
const TONE = { goal: '#ffe070', info: '#ffffff', good: '#90ffb0', mark: '#90ffb0', danger: '#ff9080', roll: '#ffb0d0', die: '#ffd060' };
// text(font, str): the ROM font's canvas (null without a ROM). Two lines under the gauge, right of the emotion window.
export function storyModeHud(g, s, text) {
  const M = s.mode2; if ((!M && !s.synchroLock && !s.layers) || s.phase === 'custom') return;
  const bar = (str, y, c) => { const k = text?.('chat', str), w = Math.min(k ? k.width : str.length * 6, 190); g.fillStyle = 'rgba(0,16,48,.9)'; g.fillRect(140 - w / 2 - 5, y, w + 10, 13); g.fillStyle = c; g.fillRect(140 - w / 2 - 5, y, 2, 13);
    if (!k) { g.fillStyle = '#fff'; g.font = '8px monospace'; g.textAlign = 'left'; g.fillText(str, 140 - w / 2, y + 9); return; }
    g.drawImage(tinted(k, '#ffffff'), Math.round(140 - w / 2), y + Math.round((13 - k.height) / 2)); };
  if (s.layers) { // engine 1.18: the foe's shield and his HP bar at the foot of the screen, right
    const e = s.enemies.find(q => q.id === s.layers.foe), L = e?.layer; let y = 147;
    const row = (label, v, max, c, flash) => { const [a, b] = BAR_COLORS[c] || BAR_COLORS.purple, k = text?.('chat', label), w = Math.min(k ? k.width : label.length * 6, 60), n = text?.('chat', String(v)), nw = n ? n.width : 18, x = 238 - nw - 62;
      g.fillStyle = 'rgba(0,16,48,.85)'; g.fillRect(x - w - 6, y, 240 - x + w + 6, 12); if (k) g.drawImage(tinted(k, b), Math.round(x - w - 3), y + Math.round((12 - k.height) / 2));
      g.fillStyle = '#101020'; g.fillRect(x, y + 3, 58, 6); g.fillStyle = flash ? '#fff' : a; g.fillRect(x + 1, y + 4, Math.max(v > 0 ? 1 : 0, Math.round(56 * v / max)), 4); g.fillStyle = b; g.fillRect(x + 1, y + 4, Math.max(0, Math.round(56 * v / max)), 1);
      if (n) g.drawImage(tinted(n, '#ffffff'), 238 - nw, y + Math.round((12 - n.height) / 2)); y -= 13; };
    if (e && e.hp > 0 && L?.bar) row(L.total > 1 ? `HP x${L.bars.length + 1}` : 'HP', e.hp, e.maxHp, L.color, e.flash > 0);
    if (e && e.hp > 0 && L?.shield?.hp > 0) row(L.shield.label, L.shield.hp, L.shield.max, L.shield.color, L.shield.hit > 0);
    const Y = s.layers.say; if (Y) bar(Y.text, 28, TONE[Y.tone] || '#fff'); }
  if (!M) { if (s.synchroLock) bar('FullSynchro', 15, '#80e0ff'); return; } // engine 1.17: held for this round
  bar(M.type === 'rescue' ? `Bug loosened  ${M.done}/${M.need}` : M.type === 'volleys' ? `Volleys stopped  ${M.done}/${M.need}` : M.type === 'attacks' ? `Rock falls  ${M.done}/${M.need}` : M.type === 'half' ? `HP down to ${M.floor}` : M.type === 'survive' ? `Hold out  ${Math.ceil(M.left / 60)}` : M.type === 'strike' ? (M.hit ? 'Direct hit!' : M.line || 'Strike his HP') : M.type === 'damage' ? `Damage  ${M.done}/${M.need}` : `Dice survived  ${M.done}/${M.need}`, 15, '#80c0ff');
  if (M.say && !s.layers?.say) bar(M.say.text, 28, TONE[M.say.tone] || '#fff');
}
const inked = new WeakMap();
function tinted(k, c) { let r = inked.get(k); if (r) return r; r = document.createElement('canvas'); r.width = k.width; r.height = k.height; const x = r.getContext('2d'); x.drawImage(k, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = c; x.fillRect(0, 0, r.width, r.height); inked.set(k, r); return r; } // the chatbox font is dark on white: here it is white on dark
export { blastCells };
