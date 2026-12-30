// Full-screen moving pictures for Story Mode (story engine 1.15, app-made; Volume 1 Chapter 3, 27 Dec 2026): original art drawn in code, no
// ROM graphics. A package plays one with { "film": { "id": "tunnel" } }; the event waits for its end, SELECT skips it.
//   depart   the train pulls out of ACDC Station
//   missed   its stop goes by outside, passengers left on the platform
//   gauge    the cab's display: the speed keeps climbing, the other train is found, the time to impact runs down
//   tunnel   the escape: both trains on one track, the boosters, the climb up the curved wall, the other train passing
//            underneath, and back down onto the rails
// draw(g, f, T): f = frame, T(text, x, y, colour) = the game font. Every beat reads with the sound off.
import { FILMS2 } from './films2.mjs';
const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const k01 = v => Math.max(0, Math.min(1, v)), ease = v => { v = k01(v); return v * v * (3 - 2 * v); }, ramp = (f, a, b) => ease((f - a) / (b - a));
const OURS = { body: '#f0ecc8', shade: '#c8c498', band: '#209888', roof: '#d8d4b0', glass: '#305080', lit: '#a8d8f0', dark: '#383850' };
const OTHER = { body: '#b05048', shade: '#803038', band: '#f0c040', roof: '#904048', glass: '#402838', lit: '#f8d890', dark: '#281820' };

// A train from the side, its nose at x (dir 1: heading right). Two cars, wheels turning with the distance travelled.
function side(g, x, y, P, { dir = 1, roll = 0, boost = 0, f = 0 } = {}) {
  g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(dir, 1);
  for (let c = 0; c < 2; c++) {
    const X = -96 - c * 100;
    R(g, P.roof, X + 3, -40, 90, 3); R(g, P.body, X, -37, 96, 29); R(g, P.shade, X, -12, 96, 4); R(g, P.band, X, -19, 96, 3); R(g, P.dark, X + 2, -8, 92, 3);
    for (let i = 0; i < 5; i++) { R(g, P.glass, X + 8 + i * 17, -33, 12, 11); R(g, P.lit, X + 9 + i * 17, -32, 10, 5); }
    if (c) R(g, P.dark, X + 96, -30, 4, 18);
    for (const w of [14, 28, 66, 80]) { g.fillStyle = '#202028'; g.beginPath(); g.arc(X + w, -3, 4, 0, 7); g.fill(); g.strokeStyle = '#a0a0b0'; g.lineWidth = 1; g.beginPath(); g.moveTo(X + w - 3 * Math.cos(roll), -3 - 3 * Math.sin(roll)); g.lineTo(X + w + 3 * Math.cos(roll), -3 + 3 * Math.sin(roll)); g.stroke(); }
  }
  R(g, P.glass, -8, -34, 8, 13); R(g, P.lit, -6, -33, 5, 5); R(g, '#fff8c0', -2, -16, 4, 4); // the cab window and the headlight
  if (boost > 0) for (const by of [-30, -16]) { const L = (18 + 10 * ((f >> 1) & 1)) * boost; R(g, '#60606c', -204, by - 1, 8, 8); R(g, '#ff7020', -204 - L, by, L, 6); R(g, '#ffd860', -204 - L * 0.65, by + 1, L * 0.65, 4); R(g, '#ffffff', -204 - L * 0.3, by + 2, L * 0.3, 2); }
  g.restore();
}
function beam(g, x, y, dir, len = 90) { const G = g.createLinearGradient(x, 0, x + dir * len, 0); G.addColorStop(0, 'rgba(255,248,190,.55)'); G.addColorStop(1, 'rgba(255,248,190,0)'); g.fillStyle = G; g.beginPath(); g.moveTo(x, y - 2); g.lineTo(x + dir * len, y - 22); g.lineTo(x + dir * len, y + 14); g.lineTo(x, y + 2); g.fill(); }
// The tunnel cut open lengthwise: its curved wall as bands of light, ribs and lamps sliding by, one track on the floor.
function bore(g, scroll) {
  const bands = ['#12121c', '#1c1c2a', '#28283a', '#34344a', '#3e3e56', '#44445e', '#3e3e56', '#343448', '#2a2a3a'];
  bands.forEach((c, i) => R(g, c, 0, 12 + i * 14, 240, 14)); R(g, '#080810', 0, 0, 240, 12); R(g, '#101018', 0, 138, 240, 22);
  const m = (v, n) => ((v % n) + n) % n;
  for (let x = -m(scroll, 48); x < 240; x += 48) { R(g, '#20202e', x, 12, 5, 126); R(g, '#565672', x + 5, 12, 1, 126); R(g, '#ffe8a0', x + 24, 30, 10, 3); R(g, 'rgba(255,232,160,.18)', x + 16, 33, 26, 10); }
  R(g, '#8890a0', 0, 131, 240, 2); R(g, '#505868', 0, 133, 240, 2); for (let x = -m(scroll, 12); x < 240; x += 12) R(g, '#5a4a3a', x, 135, 7, 4);
}
// Our train on the far wall, seen from the side at an angle from the floor: the more it leans, the more of its roof faces us.
function lean(g, x, ang, o) {
  const a = Math.abs(ang), c = Math.cos(a), sn = Math.sin(a), yw = 131 - 60 * (1 - c), H = 28 * sn, yt = yw - 40 * c; // yw: where the wheels meet the wall; yt: the roof's near edge
  if (sn > 0.08) for (let q = 0; q < 2; q++) { const X = x - 96 - q * 100; R(g, OURS.roof, X + 1, yt, 94, H); R(g, OURS.shade, X + 1, yt + H - 2, 94, 2); for (let i = 0; i < 4; i++) R(g, '#a8a888', X + 12 + i * 21, yt + H * 0.3, 11, H * 0.4); }
  g.save(); g.translate(0, Math.round(yw)); g.scale(1, c || 0.02); side(g, x, 0, OURS, o); g.restore();
}
// Looking down the tunnel from behind our train: its round wall, and both trains on (or off) the one track.
const CX = 120, CY = 82, RAD = 72;
function round(g, scroll) {
  R(g, '#04040a', 0, 0, 240, 160);
  for (let i = 0; i <= 10; i++) { const z = i + 1 - (((scroll / 40) % 1) + 1) % 1, r = 128 / (1 + z * 0.55); g.fillStyle = `rgb(${[60, 60, 82].map(c => Math.round(c / (1 + z * 0.22))).join(',')})`; g.beginPath(); g.arc(CX, CY, r, 0, 7); g.fill(); g.strokeStyle = `rgba(150,150,190,${0.5 / (1 + z * 0.3)})`; g.lineWidth = 1; g.stroke();
    for (const a of [-0.9, Math.PI + 0.9]) { g.fillStyle = `rgba(255,236,170,${0.95 / (1 + z * 0.2)})`; const q = 5 / (1 + z * 0.55) + 0.6; g.fillRect(CX + Math.cos(a) * r * 0.97 - q, CY + Math.sin(a) * r * 0.97 - q / 2, 2 * q, q); } }
  g.fillStyle = '#04040a'; g.beginPath(); g.arc(CX, CY, 13, 0, 7); g.fill();
  g.strokeStyle = '#9098a8'; g.lineWidth = 1.5; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(CX + d * 5, CY + 11); g.lineTo(CX + d * 34, CY + 84); g.stroke(); } // the one track, on the tunnel's floor
  for (let i = 0; i < 9; i++) { const z = i + 1 - (((scroll / 14) % 1) + 1) % 1, s = 1 / (0.35 + z * 0.5), y = CY + 11 + 26 * s; if (y < 160) R(g, '#4a3c30', CX - 15 * s, y, 30 * s, Math.max(1, 2 * s)); }
}
function rear(g, ang, boost, f) { // our train from behind, standing on the wall at an angle from the floor
  g.save(); g.translate(CX, CY); g.rotate(ang); g.translate(0, RAD - 4);
  const P = OURS; R(g, P.dark, -17, -5, 34, 5); R(g, P.body, -20, -42, 40, 37); R(g, P.roof, -17, -45, 34, 3); R(g, P.shade, -20, -9, 40, 4); R(g, P.band, -20, -18, 40, 4); R(g, P.glass, -15, -38, 30, 14); R(g, P.lit, -13, -37, 26, 5); R(g, '#e83030', -18, -13, 4, 3); R(g, '#e83030', 14, -13, 4, 3);
  for (const d of [-1, 1]) { R(g, '#202028', d * 13 - 3, -4, 6, 6); R(g, '#60606c', d * 9 - 5, -12, 10, 6); if (boost) { const q = 5 + ((f >> 1) & 1) * 3; g.fillStyle = '#ff7020'; g.beginPath(); g.ellipse(d * 9, -9, q + 3, q, 0, 0, 7); g.fill(); g.fillStyle = '#ffe070'; g.beginPath(); g.ellipse(d * 9, -9, q - 1, q - 2, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(d * 9, -9, 2, 2, 0, 0, 7); g.fill(); } }
  if (Math.abs(ang) > 0.15) for (let i = 0; i < 5; i++) { const q = (f * 7 + i * 13) % 26; R(g, i & 1 ? '#ffe070' : '#ff9040', (i & 1 ? 13 : -13) + (i - 2) * q * 0.16, -1 + (q & 3), 2, 1); } // the wheels strike sparks off the wall
  g.restore();
}
function front(g, k) { // the other train, coming at us along the floor: k 0 (a light far off) → 1 (going by underneath)
  const s = 0.1 + 1.55 * k * k, y = CY + 12 + 66 * k * k; const P = OTHER;
  if (s < 0.22) { for (const d of [-1, 1]) { g.fillStyle = 'rgba(255,248,200,.35)'; g.beginPath(); g.arc(CX + d * 3, y - 3, 4 + 10 * k, 0, 7); g.fill(); R(g, '#fffbe0', CX + d * 3 - 1, y - 4, 2, 2); } return; }
  g.save(); g.translate(CX, y); g.scale(s, s); R(g, P.dark, -18, -5, 36, 6); R(g, P.body, -21, -44, 42, 39); R(g, P.roof, -17, -47, 34, 3); R(g, P.shade, -21, -10, 42, 5); R(g, P.band, -21, -20, 42, 3); R(g, P.glass, -16, -40, 32, 16); R(g, P.lit, -14, -38, 28, 5);
  for (const d of [-1, 1]) { g.fillStyle = 'rgba(255,248,200,.4)'; g.beginPath(); g.arc(d * 14, -13, 9, 0, 7); g.fill(); R(g, '#fffbe0', d * 14 - 3, -16, 6, 6); } g.restore();
}
const letterbox = g => { R(g, '#000', 0, 0, 240, 10); R(g, '#000', 0, 150, 240, 10); };
function platform(g, scroll, name, T) {
  R(g, '#283048', 0, 0, 240, 160); R(g, '#e8ecd8', 0, 18, 240, 62); R(g, '#a8b0a0', 0, 76, 240, 4); R(g, '#c8ccc0', 0, 80, 240, 22); R(g, '#f0c040', 0, 99, 240, 4); R(g, '#70757a', 0, 103, 240, 8); R(g, '#202430', 0, 111, 240, 49);
  for (let x = -((scroll % 80) + 80) % 80; x < 240; x += 80) { R(g, '#90a8a0', x, 18, 8, 84); R(g, '#c0d8d0', x + 1, 18, 2, 84); }
  const sx = 96 - scroll; if (sx > -90 && sx < 240) { const w = name.length * 8 + 16; R(g, '#fff', sx, 34, w, 22); R(g, '#184890', sx + 2, 36, w - 4, 18); T(name, sx + 8, 37, '#fff'); }
  for (let i = 0; i < 7; i++) { const x = 20 + i * 34 - scroll * 1 + (i % 3) * 5; if (x < -10 || x > 240) continue; const c = ['#c04848', '#4878c0', '#48a060', '#b080c0'][i & 3]; R(g, '#f0c8a0', x + 1, 72, 6, 6); R(g, '#503828', x, 70, 8, 3); R(g, c, x, 78, 8, 11); R(g, '#404050', x + 1, 89, 6, 8); }
}
export const FILMS = {
  depart: { frames: 190, draw(g, f, T) {
    const d = 560 * Math.pow(k01((f - 40) / 150), 2.2); platform(g, 0, 'ACDC', T); R(g, '#8890a0', 0, 146, 240, 2); for (let x = 0; x < 240; x += 12) R(g, '#5a4a3a', x, 149, 7, 4); side(g, 214 + d, 146, OURS, { roll: d / 4, f }); letterbox(g); } },
  missed: { frames: 230, draw(g, f, T) { // from beside the train: the stop slides in, doesn't slow, and is gone
    const s = -330 + f * 3.2; platform(g, s, 'NEXT STOP', T); const j = (f >> 2) & 1; R(g, '#8890a0', 0, 146, 240, 2); for (let x = -((s * 1.6 % 12) + 12) % 12; x < 240; x += 12) R(g, '#5a4a3a', x, 149, 7, 4); side(g, 222, 146 - j, OURS, { roll: f / 1.5, f });
    if (f > 70 && f < 190) { R(g, (f >> 3) & 1 ? '#c02020' : '#601010', 62, 14, 116, 15); T('STOP SKIPPED', 72, 14, '#fff'); } letterbox(g); } },
  gauge: { frames: 330, draw(g, f, T) {
    const v = Math.round(62 + 96 * ramp(f, 10, 250)), red = v > 100, on = (f >> 3) & 1, other = f > 120, left = Math.max(28, 75 - Math.floor(Math.max(0, f - 150) / 4));
    R(g, '#0a1018', 0, 0, 240, 160); R(g, red && on ? '#d02828' : '#28384c', 6, 6, 228, 148); R(g, '#0c1826', 10, 10, 220, 140);
    T('SPEED', 20, 14, '#80c0e0'); T(String(v), 24, 32, red ? '#ff6050' : '#fff'); T('LIMIT 80', 16, 52, red ? '#ff6050' : '#80a0b0');
    for (let i = 0; i < 20; i++) { const a = i / 20 * 160 < v; R(g, a ? (i * 8 > 100 ? '#e83828' : i * 8 > 80 ? '#e8a828' : '#30b080') : '#1c2c3c', 82 + i * 7, 58 - i * 1.7, 5, 6 + i * 1.7); }
    R(g, '#1c3448', 20, 92, 200, 8); for (let x = 24; x < 220; x += 12) R(g, '#305068', x, 95, 7, 2); if (!other) T('TUNNEL', 20, 74, '#80c0e0');
    const a = 26 + f * 0.16, b = 212 - Math.max(0, f - 120) * 0.26; R(g, '#40e0c0', a, 91, 12, 10);
    if (other) { R(g, on ? '#ff5040' : '#a02820', b, 91, 12, 10); T('ANOTHER TRAIN AHEAD!', 40, 74, on ? '#ff8070' : '#ffd060'); }
    if (f > 150) { T('IMPACT IN', 50, 106, '#ffd060'); T(`${left} SEC`, 134, 106, on ? '#ff6050' : '#fff'); T('BRAKES: NO RESPONSE', 44, 126, '#ff8070'); } else { if (red) T('BRAKES: NO RESPONSE', 44, 116, '#ff8070'); }; } },
  tunnel: { frames: 700, draw(g, f, T) {
    if (f < 130) { // 1. one track, two trains, closing
      bore(g, 0); const a = 84 + f * 0.36, b = 178 - f * 0.36; beam(g, a + 2, 115, 1, 60); beam(g, b - 2, 115, -1, 60); side(g, a, 131, OURS, { roll: f / 3, f }); side(g, b, 131, OTHER, { dir: -1, roll: f / 3, f });
      if ((f >> 4) & 1) { R(g, '#c02020', 112, 60, 16, 16); R(g, '#fff', 119, 62, 3, 8); R(g, '#fff', 119, 72, 3, 2); }
    } else if (f < 240) { // 2. the boosters
      const t = f - 130; bore(g, t * t * 0.09); for (let i = 0; i < 9; i++) R(g, 'rgba(255,255,255,.35)', 240 - ((t * (7 + i % 3 * 2) + i * 37) % 300), 22 + i * 11, 34, 1); side(g, 232 + (t < 12 ? 0 : ((t >> 1) & 1)), 131, OURS, { roll: t, boost: ramp(t, 14, 34), f });
    } else if (f < 480) { // 3. up the curved wall, the other train going by underneath
      const t = f - 240, ang = -2.15 * ramp(t, 14, 96); round(g, t * 9); front(g, k01((t - 20) / 176)); rear(g, ang, 1, f); if (t > 196) { g.globalAlpha = k01((t - 226) / 14); R(g, '#000', 0, 0, 240, 160); g.globalAlpha = 1; }
    } else if (f < 610) { // 4. from the side: ours on the upper wall, theirs below; then back down onto the rails
      const t = f - 480, down = ramp(t, 64, 108), ang = 2.15 * (1 - down); bore(g, t * 5); const ox = 290 - t * 6.5; if (ox > -230) { side(g, ox, 131, OTHER, { dir: -1, roll: t, f }); if (ox > 0) beam(g, ox - 2, 115, -1, 60); }
      if (down > 0.93) for (let i = 0; i < 10; i++) { const q = (t * 5 + i * 11) % 40; R(g, i & 1 ? '#ffe070' : '#ff8030', 40 + i * 18 - q, 130 - (q % 9), 3, 2); }
      const sh = t > 106 && t < 118 ? (t & 1) * 2 : 0; g.save(); g.translate(0, sh); lean(g, 214, ang, { roll: t, boost: 1 - ramp(t, 100, 124), f }); g.restore();
    } else { // 5. on the rails, the way clear, slowing
      const t = f - 610; bore(g, t * 4 - t * t * 0.02); side(g, 214, 131, OURS, { roll: t * 0.8 - t * t * 0.004, f }); beam(g, 216, 115, 1, 40); if (t > 30) { R(g, '#30c060', 112, 58, 16, 16); R(g, '#c0ffd0', 115, 61, 5, 5); } }
    letterbox(g); } },
};
// the finishing cut (Chapter 4): the blade is raised, one long row-wide cut, and the target's numbers fall apart
FILMS.fightersword = { frames: 210, draw(g, f, T) {
  R(g, '#040818', 0, 0, 240, 160); const c = ramp(f, 62, 78), out = ramp(f, 170, 208);
  for (let i = 0; i < 26; i++) { const x = (i * 53) % 240, y = 150 - ((f * (1 + i % 3) + i * 31) % 150); R(g, i & 1 ? '#40c8ff' : '#205890', x, y, 1, 5 + i % 4); }
  if (f < 66) { const k = ramp(f, 4, 44), h = 104 * k; g.fillStyle = `rgba(90,220,255,${0.12 + 0.08 * ((f >> 2) & 1)})`; g.beginPath(); g.ellipse(120, 150, 46 * k, 118 * k, 0, 0, 7); g.fill(); R(g, '#184868', 108, 134, 24, 12); R(g, '#70d0f0', 110, 136, 20, 3); for (let i = 0; i < h; i += 2) { const w = Math.max(2, 13 - i * 0.07); R(g, '#30b8f0', 120 - w, 134 - i, w * 2, 2); R(g, '#e8ffff', 120 - w * 0.45, 134 - i, w * 0.9, 2); } }
  else { const w = 40 * (1 - ramp(f, 80, 130)); g.fillStyle = '#e8ffff'; g.beginPath(); g.moveTo(-10, 112); g.quadraticCurveTo(120, 60 - w, -10 + 270 * c, 44); g.quadraticCurveTo(120, 74 + w, -10, 112); g.fill(); g.strokeStyle = '#40d0ff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-10, 113); g.quadraticCurveTo(120, 78 + w, -10 + 270 * c, 45); g.stroke();
    if (f > 84) for (let i = 0; i < 22; i++) { const t = f - 84, a = i * 2.4, r = t * (0.5 + (i % 5) * 0.22); T(String(i % 10), 116 + Math.cos(a) * r * 1.5, 70 + Math.sin(a) * r + t * t * 0.006, '#fff'); } }
  if (f > 20 && f < 66) T('FighterSword!', 68, 12, '#fff'); if (f >= 76 && f < 82) R(g, '#fff', 0, 0, 240, 160); if (out > 0) { g.globalAlpha = out; R(g, '#000', 0, 0, 240, 160); g.globalAlpha = 1; } letterbox(g); } };
// ---------- Chapter 5 (engine 1.17): moments on the ordinary 6 × 3 battle field. K (the host's kit) draws a posed battle with the games' own
// sprites and the usual HUD: K.stage({ synchro }) → { s, draw(g) }; K.mug(ref) and K.chip(name) are a portrait and a chip picture.
// Without a ROM the film falls back to its words. The spear motion is one function, so both showings run at the same speed.
const JX = { from: [4, 1], front: [3, 1] }, SPEAR = { gone: 34, back: 37, ready: 37, hit: 57, end: 100 };
function posed(K, F, synchro, hp = 500, hud = true) { const S = F.stage ||= K?.stage?.({ synchro }) || null; if (!S) return null; const s = S.s, e = s.enemies[0], p = s.player; e.hp = hp; e.noHp = !hud; s.noHud = !hud; Object.assign(s, { hazards: [], effects: [], tick: 0, phase: 'battle', phaseT: 60, banner: null, gauge: 0 });
  Object.assign(e, { x: JX.from[0], y: JX.from[1], drawX: JX.from[0], drawY: JX.from[1], anim: 'idle', animT: 0, hidden: false, highlight: null, flash: 0, flinchT: 0 }); Object.assign(p, { x: 1, y: 1, drawX: 1, drawY: 1, state: 'idle', anim: 'idle', animT: 0, invuln: 0, chip: null, charge: 0 }); return { S, s, e, p }; }
const put = (a, x, y, anim, t) => { Object.assign(a, { x: Math.round(x), y, drawX: x, drawY: y }); if (anim) { a.anim = anim; a.animT = Math.max(0, t | 0); } };
function spear(P, f) { // he is gone, he is at the front, the spear is out: 23 frames from the first to the blow
  const { e } = P, A = SPEAR; P.s.tick = f;
  if (f < A.gone) put(e, 4, 1, 'idle', f); else if (f < A.back) { put(e, 4, 1); e.hidden = true; } else if (f < A.hit) put(e, 3, 1, 'thrustReady', f - A.ready); else if (f < A.end) put(e, 3, 1, 'thrust', Math.min(f - A.hit, 24)); else put(e, 4, 1, 'idle', f);
}
const bar = (g, T, str, y, c = '#fff') => { const w = str.length * 8 + 10; R(g, 'rgba(0,16,48,.9)', 120 - w / 2, y, w, 15); R(g, c, 120 - w / 2, y, 2, 15); T(str, 120 - w / 2 + 6, y, c); };
const veil = (g, c, a) => { if (a > 0) { g.globalAlpha = Math.min(1, a); R(g, c, 0, 0, 240, 160); g.globalAlpha = 1; } };
const face = (g, K, ref, x, y, k) => { const c = K?.mug?.(ref); if (c) { g.imageSmoothingEnabled = false; g.drawImage(c, Math.round(x), Math.round(y), c.width * k, c.height * k); } return c; };
const LAN = { game: 'bn6', id: 0 }, MEGA = { game: 'bn6', id: 55 }, JAPAN = { game: 'bn3', id: 102 };
FILMS.spear1 = { frames: 150, draw(g, f, T, K, F) { // the opening: too fast to see where it goes
  const P = posed(K, F); if (!P) { R(g, '#102040', 0, 0, 240, 160); bar(g, T, 'A spear strikes!', 70); return; } spear(P, f);
  if (f >= SPEAR.hit) { const t = f - SPEAR.hit; put(P.p, Math.max(0, 1 - t / 6), 1, 'flinch', t); if (t < 6) P.s.effects = [{ kind: 'shake', t, life: 8 }]; } else put(P.p, 1, 1, 'idle', f);
  P.S.draw(g); veil(g, '#fff', f >= SPEAR.hit && f < SPEAR.hit + 4 ? .8 : 0); veil(g, '#000', 1 - f / 10); veil(g, '#000', (f - 138) / 12); } };
FILMS.spear2 = { frames: 190, draw(g, f, T, K, F) { // the same motion at the same speed: this time the path shows first, and MegaMan isn't there
  const P = posed(K, F, true); if (!P) { R(g, '#102040', 0, 0, 240, 160); bar(g, T, 'FullSynchro', 70, '#80e0ff'); return; } spear(P, f);
  if (f >= 8 && f < SPEAR.hit + 8) P.e.highlight = [[[2, 1], [1, 1], [0, 1]]];
  if (f < 44) put(P.p, 1, 1, 'idle', f); else put(P.p, 1, f < 47 ? 1 : 0, f < 47 ? 'vanish' : f < 51 ? 'appear' : 'idle', f < 47 ? f - 44 : f < 51 ? f - 47 : f);
  P.S.draw(g); if (f > 8) bar(g, T, 'FullSynchro', 26, '#80e0ff'); if (f > SPEAR.hit + 6 && f < SPEAR.end) bar(g, T, 'He missed!', 144, '#90ffb0'); veil(g, '#000', 1 - f / 10); veil(g, '#000', (f - 178) / 12); } };
FILMS.pin = { frames: 170, draw(g, f, T, K, F) { // the shaft holds MegaMan; the same red pulse will cross Lan's face
  const P = posed(K, F, false, 250); if (!P) { R(g, '#301018', 0, 0, 240, 160); bar(g, T, 'Pinned!', 70, '#ff9080'); return; } P.s.tick = f; const j = (f >> 2) & 1;
  put(P.p, 1 + j * 0.03, 1, 'flinch', 3); put(P.e, f < 14 ? 3 : 3 - 0.75 * ramp(f, 14, 26), 1, 'thrust', 14); P.S.draw(g);
  for (const q of [40, 90, 140]) { const t = f - q; if (t >= 0 && t < 26) { veil(g, '#d01828', .5 * (1 - t / 26)); g.strokeStyle = `rgba(255,120,120,${1 - t / 26})`; g.lineWidth = 3; g.beginPath(); g.arc(60, 96, 6 + t * 6, 0, 7); g.stroke(); } } veil(g, '#000', 1 - f / 8); veil(g, '#000', (f - 160) / 10); } };
FILMS.pushback = { frames: 130, draw(g, f, T, K, F) { // the spear stops, and goes back
  const P = posed(K, F, false, 250); if (!P) { R(g, '#102040', 0, 0, 240, 160); bar(g, T, 'He forces it back!', 70, '#80e0ff'); return; } P.s.tick = f; const k = ramp(f, 40, 100), j = f < 100 ? ((f >> 1) & 1) * 0.04 : 0;
  put(P.p, 1 + k * 0.4, 1, f < 40 ? 'flinch' : 'charge-hold', 3); put(P.e, 2.25 + k * 1.1 + j, 1, 'thrust', 14); P.S.draw(g); veil(g, '#40c0ff', .32 * k * (0.7 + 0.3 * Math.sin(f / 4))); veil(g, '#000', 1 - f / 8); veil(g, '#000', (f - 120) / 10); } };
FILMS.zero = { frames: 300, draw(g, f, T, K, F) { // two faces, one pair of eyes opening; then the spear holds nothing
  if (f < 190) { R(g, '#041024', 0, 0, 240, 160); const k = ramp(f, 0, 40), open = ramp(f, 62, 92), c = face(g, K, LAN, -80 + 104 * k, 32, 2), d = face(g, K, MEGA, 240 - 104 * k, 32, 2), H = c ? c.height * 2 : 96;
    const lid = Math.round(H * 0.5 * (1 - open)); if (lid > 0) { R(g, '#041024', 0, 32, 240, lid); R(g, '#041024', 0, 32 + H - lid, 240, lid); R(g, '#80e0ff', 0, 32 + lid - 1, 240, 1); R(g, '#80e0ff', 0, 32 + H - lid, 240, 1); }
    if (f > 92) { const t = f - 92; g.strokeStyle = `rgba(128,224,255,${Math.max(0, 1 - t / 50)})`; g.lineWidth = 3; g.beginPath(); g.arc(120, 80, t * 4, 0, 7); g.stroke(); bar(g, T, 'FULLSYNCHRO', 138, '#80e0ff'); bar(g, T, '100%', 6, '#80e0ff'); } veil(g, '#fff', f >= 92 && f < 98 ? 1 - (f - 92) / 6 : 0); veil(g, '#000', (f - 178) / 12); return; }
  const t = f - 190, P = posed(K, F, true, 250); if (!P) { R(g, '#102040', 0, 0, 240, 160); bar(g, T, 'He is gone!', 70, '#80e0ff'); return; } P.s.tick = t;
  put(P.e, t < 34 ? 2.25 : 2.25 + 0.75 * ramp(t, 60, 80), 1, 'thrust', 14); if (t < 22) put(P.p, 1, 1, 'flinch', 3); else if (t < 26) put(P.p, 1, 1, 'vanish', t - 22); else { put(P.p, 1, 1, 'idle', t); P.p.hidden = true; } P.gone = t >= 26; if (P.gone) put(P.p, -3, 1, 'idle', 0);
  P.S.draw(g); if (P.gone && t < 40) { g.strokeStyle = `rgba(128,224,255,${1 - (t - 26) / 14})`; g.lineWidth = 2; g.beginPath(); g.ellipse(60, 100, 4 + (t - 26) * 2, 22, 0, 0, 7); g.stroke(); } veil(g, '#000', 1 - t / 8); veil(g, '#000', (t - 100) / 10); } };
FILMS.nightmare = { frames: 150, draw(g, f, T, K) { // Lan's dream: MegaMan comes apart in bands
  R(g, '#0a0410', 0, 0, 240, 160); const c = K?.mug?.(MEGA), t = Math.max(0, f - 34); if (c) { g.imageSmoothingEnabled = false; for (let y = 0; y < c.height; y += 4) { const i = y / 4, d = t * (i & 1 ? 1 : -1) * (0.5 + (i % 3) * .5), a = k01(1 - (t - i * 2) / 70); g.globalAlpha = a; g.drawImage(c, 0, y, c.width, 4, Math.round(120 - c.width + d), 20 + y * 2, c.width * 2, 7); } g.globalAlpha = 1; } else bar(g, T, 'MegaMan is fading!', 70, '#80c0ff');
  if (f > 34) for (let i = 0; i < 14; i++) R(g, 'rgba(90,180,255,.35)', (i * 47 + f * 3) % 240, (i * 31 + f) % 160, 18, 2); veil(g, '#000', 1 - f / 8); veil(g, '#000', (f - 130) / 20); } };
function blade(g, x, y, h, w, tone = ['#30b8f0', '#e8ffff']) { for (let i = 0; i < h; i += 2) { const q = Math.max(1.5, w - i * w / 130); R(g, tone[0], x - q, y - i, q * 2, 2); R(g, tone[1], x - q * .45, y - i, q * .9, 2); } R(g, '#184868', x - w - 4, y, w * 2 + 8, 8); R(g, '#70d0f0', x - w - 2, y + 2, w * 2 + 4, 2); }
FILMS.cyberblade = { frames: 110, draw(g, f, T) { R(g, '#040818', 0, 0, 240, 160); blade(g, 120, 136, 84 * ramp(f, 6, 40), 6); if (f > 40) bar(g, T, 'CyberSword', 8, '#c0f0ff'); veil(g, '#000', 1 - f / 8); veil(g, '#000', (f - 100) / 10); letterbox(g); } };
FILMS.tricyber = { frames: 200, draw(g, f, T, K, F) { // three chip faces, one after another; their light becomes one blade; one cut
  const pic = K?.chip?.('Sword');
  { R(g, '#040818', 0, 0, 240, 160); const join = ramp(f, 92, 122);
    if (f < 126) for (let i = 0; i < 3; i++) { const t = f - 8 - i * 24; if (t < 0) continue; const x = 20 + i * 70 + (90 - (20 + i * 70)) * join, y = 40; g.globalAlpha = 1 - ramp(f, 112, 126); R(g, '#e8f8ff', x, y, 60, 76); R(g, '#206890', x + 2, y + 2, 56, 72); if (pic) g.drawImage(pic, x + 2, y + 4); else blade(g, x + 30, y + 46, 34, 4); T('Sword P', x + 2, y + 56, '#fff'); g.globalAlpha = 1; if (t < 6) { g.globalAlpha = 1 - t / 6; R(g, '#fff', x - 4, y - 4, 68, 84); g.globalAlpha = 1; } }
    else blade(g, 120, 146, 128 * ramp(f, 126, 150), 20);
    veil(g, '#c0f4ff', f >= 118 && f < 134 ? 1 - Math.abs(f - 126) / 8 : 0); if (f > 146) bar(g, T, 'TriCyberSword!', 8, '#c0f0ff'); veil(g, '#000', (f - 188) / 12); letterbox(g); } } };
FILMS.tristrike = { frames: 140, draw(g, f, T, K, F) {
  const t = f, P = posed(K, F, true, 1, false); if (P) { P.s.tick = t; put(P.p, 2, 1, t < 24 ? 'idle' : 'slash', Math.max(0, t - 24)); put(P.e, 3, 1, t < 34 ? 'thrustReady' : 'idle', t < 34 ? 6 : 0); if (t >= 34 && t < 44) P.s.effects = [{ kind: 'shake', t: t - 34, life: 12 }]; P.S.draw(g); } else R(g, '#040818', 0, 0, 240, 160);
  const c = ramp(t, 30, 40); if (t >= 30 && t < 74) { const w = 30 * (1 - ramp(t, 40, 72)); for (const [o, col] of [[-16, '#80e0ff'], [0, '#ffffff'], [16, '#80e0ff']]) { g.fillStyle = col; g.beginPath(); g.moveTo(20, 128 + o * .5); g.quadraticCurveTo(130, 86 - w + o, 20 + 210 * c, 54 + o * .5); g.quadraticCurveTo(130, 92 + w * .3 + o, 20, 128 + o * .5); g.fill(); } }
  veil(g, '#fff', t >= 34 && t < 39 ? .9 : 0); veil(g, '#000', 1 - t / 8); veil(g, '#fff', (t - 128) / 12); } };
const CRACK = [[[30, 0], [26, 9], [33, 16], [27, 26], [31, 34]], [[26, 9], [16, 13], [9, 11]], [[33, 16], [43, 20], [50, 17]], [[27, 26], [18, 30], [12, 37]], [[27, 26], [38, 31], [46, 38]]]; // app-drawn over the portrait; the portrait itself is untouched
FILMS.helmet = { frames: 330, draw(g, f, T, K) { // the crack runs, the pieces fly, and he is alive
  R(g, '#181028', 0, 0, 240, 160); const X = 70, Y = 26, k = 2.5, c = face(g, K, JAPAN, X, Y, k), W = c ? c.width * k : 100, H = c ? c.height * k : 120, n = f < 24 ? 0 : f < 130 ? 1 + Math.floor((f - 24) / 22) : 0; if (!c) R(g, '#3860a0', X, Y, W, H);
  if (f < 130) { for (const L of CRACK.slice(0, n)) for (const [w, col] of [[5, '#100818'], [2, '#f8f0d0']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); L.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](X + x * W / 60, Y + y * H / 74)); g.stroke(); } if (n && (f - 24) % 22 < 3) veil(g, '#fff', .5); }
  else { const t = f - 130; for (let i = 0; i < 26; i++) { const a = -2.8 + i * 0.1, v = 1.6 + (i % 5) * .5, x = X + W * (.2 + .6 * ((i * 7 % 26) / 26)) + Math.cos(a) * v * t * (i & 1 ? 1 : -1), y = Y + H * .2 + Math.sin(a) * v * t + t * t * .05, z = 3 + i % 4; if (y < 160) { g.save(); g.translate(x, y); g.rotate(t * .15 * (i & 1 ? 1 : -1)); R(g, ['#5080c8', '#f0c840', '#304880', '#c0d8f8'][i & 3], -z, -z * .6, z * 2, z * 1.2); g.restore(); } } veil(g, '#fff', 1 - t / 10); }
  veil(g, '#fff', 1 - f / 10); veil(g, '#000', (f - 316) / 14); letterbox(g); } };
Object.assign(FILMS, FILMS2); // engine 1.20 (src/story/films2.mjs)
export const FILM_NAMES = Object.keys(FILMS);
