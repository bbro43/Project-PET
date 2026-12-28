// Full-screen moving pictures for Story Mode (story engine 1.15, app-made; Volume 1 Chapter 3, 27 Dec 2026): original art drawn in code, no
// ROM graphics. A package plays one with { "film": { "id": "tunnel" } }; the event waits for its end, SELECT skips it.
//   depart   the train pulls out of ACDC Station
//   missed   its stop goes by outside, passengers left on the platform
//   gauge    the cab's display: the speed keeps climbing, the other train is found, the time to impact runs down
//   tunnel   the escape: both trains on one track, the boosters, the climb up the curved wall, the other train passing
//            underneath, and back down onto the rails
// draw(g, f, T): f = frame, T(text, x, y, colour) = the game font. Every beat reads with the sound off.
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
export const FILM_NAMES = Object.keys(FILMS);
