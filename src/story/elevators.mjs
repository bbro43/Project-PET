// Elevators (story engine 1.19): a building's floors, the doors the games' own rooms already have, and the ride between them.
// What the ROMs hold (audit 28 Dec 2026, documentation/audit/2026-12-28-elevators.md):
//   - closed elevator doors, drawn into the rooms' tiles (below, by map), with their call buttons and floor lamps. No opening frames were found, as
//     tiles or as sprites; so the leaves drawn here are the room's own pixels, slid apart along the wall, over an app-drawn dark car.
//   - the floor menu: BN1's and BN3's rides are a question in the chatbox ("Go to which floor?"), then a fade to the other floor.
//   - the ride itself: BN6's warp type 0x20 (sub_8005A50, sub_800536E; only its two Sky Town elevators use it): the screen fades out and a count of
//     0xA0 frames runs; at 0x9E the travel sound, 0xE7 up or 0xEC down; at 0x29 sound 0x171; at the end the other floor. Used here as it is.
// Only places and numbers are kept here: no picture or sound of a game.
//
// A door: x, y (top left, in the map's own pixels), w, h, s (how much the wall falls for each pixel to the right: 0.5 a wall facing down-left, -0.5 facing
// down-right, 0 facing the viewer), split (where the leaves meet), z (its floor's height).
export const DOORS = {
  'bn1/2/2': { x: 895, y: 326, w: 29, h: 62, s: 0.5, split: 20 }, 'bn1/2/3': { x: 100, y: 310, w: 28, h: 61, s: -0.5, split: 9 }, 'bn1/2/6': { x: 726, y: 215, w: 30, h: 61, s: 0.5, split: 21 },
  'bn2/1/2': { x: 325, y: 123, w: 59, h: 60, s: 0.5, split: 30 }, 'bn2/1/5': { x: 564, y: 186, w: 60, h: 60, s: 0.5, split: 31 }, 'bn2/7/1': { x: 252, y: 68, w: 40, h: 57, s: 0, split: 20 },
  ...Object.fromEntries([2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(m => [`bn2/7/${m}`, { x: 316, y: 156, w: 40, h: 57, s: 0, split: 20 }])),
  'bn3/2/1': { x: 600, y: 213, w: 56, h: 58, s: 0.5, split: 28 }, 'bn3/2/3': { x: 152, y: 117, w: 56, h: 58, s: 0.5, split: 28 },
  'bn3/6/1': { x: 433, y: 133, w: 49, h: 59, s: 0.5, split: 25 }, 'bn3/6/2': { x: 625, y: 133, w: 49, h: 59, s: 0.5, split: 25 }, 'bn3/6/4': { x: 465, y: 133, w: 49, h: 59, s: 0.5, split: 25 }, 'bn3/6/5': { x: 417, y: 133, w: 49, h: 59, s: 0.5, split: 25 },
  'bn4/5/3': { x: 745, y: 200, w: 24, h: 40, s: 0.5, split: 15, z: 64 }, 'bn4/5/1': { x: 649, y: 340, w: 24, h: 40, s: 0.5, split: 15 }, 'bn5/1/2': { x: 264, y: 125, w: 23, h: 41, s: 0.5, split: 12, z: 64 },
  'bn6/5/0': { x: 504, y: 204, w: 24, h: 40, s: 0.5, split: 13, z: 96 }, 'bn6/5/1': { x: 728, y: 573, w: 24, h: 42, s: 0.5, split: 12, z: 32 },
};
export const doorOf = (src, own) => own || (src ? DOORS[`${src.game}/${src.group}/${src.map}`] : null) || null;
export const LIFT = { call: 24, door: 18, gap: 14, fade: 24, title: 118, tail: 42, sounds: { up: 0xE7, down: 0xEC, arrive: 0x171 } }; // title + tail: BN6's 0xA0 frames, the arrival sound 0x29 from their end

// Where a door stands in the world: its threshold, the way in (a unit step), along the wall, and the facings in and out.
export function doorSpot(map, D) {
  const [cx, cy] = map.screen(0, 0, 0), px = D.x + D.w / 2 - cx, py = D.y + D.h + D.s * D.w / 2 - cy + (D.z || 0); // the middle of the sill
  const x = (px - 2 * py) / 2, y = (px + 2 * py) / 2; // screen = [x + y, (y - x) / 2 - z]
  const [inn, along, dirIn] = D.s > 0 ? [[1, 0], [0, 1], 1] : D.s < 0 ? [[0, -1], [1, 0], 7] : [[0.7071, -0.7071], [0.7071, 0.7071], 0];
  return { x, y, z: D.z || 0, inn, along, dirIn, dirOut: (dirIn + 4) & 7, half: (D.s ? D.w / 2 : D.w / 2 / 1.4142) };
}
const at = (P, deep, side) => ({ x: P.x + P.inn[0] * deep + P.along[0] * side, y: P.y + P.inn[1] * deep + P.along[1] * side });
export const depthOf = (P, o) => (o.x - P.x) * P.inn[0] + (o.y - P.y) * P.inn[1];
// Places in the car (the player first) and, clear of the door, outside. Going in along the wall's own diagonal also carries them sideways on the
// screen, so each goes in a little to the near side: all of them are seen through the doorway.
const laneOf = (P, i, n) => { const m = Math.max(3, P.half - 8), s = P.dirIn === 0 ? 0 : P.dirIn === 1 ? -1 : 1; return Math.max(-m, Math.min(m, n === 1 ? 10 * s : s ? [9 * s, 15 * s, -5 * s, 2 * s][i] : [0, 11, -11, 5][i])); };
export const inside = (P, i, n) => at(P, n === 1 ? 14 : [18, 9, 7, 12][i], laneOf(P, i, n));
export const sill = (P, i, n) => at(P, -12, laneOf(P, i, n)); // where each lines up before going in
export function outside(map, P, i, z = P.z) { // the first clear spot of a few: on the floor, off every trigger (so nothing starts by itself)
  const S = i === 0 ? [[-34, 0], [-30, 0], [-26, 0], [-42, 0], [-34, 14], [-34, -14]] : (k => [[-28, 22 * k], [-22, 24 * k], [-44, 18 * k], [-28, -22 * k], [-50, 0], [-56, 12 * k]])(i & 1 ? 1 : -1);
  for (const [d, s] of S) { const q = at(P, d, s), f = map.floorAt?.(q.x, q.y, z); if (f != null && Math.abs(f - z) <= 8 && !(map.triggerAt?.(q.x, q.y, f) > 0)) return { ...q, z: f }; }
  return { ...at(P, -26, 0), z };
}

// The floors a ride offers: those whose story condition holds, and those kept in the list with a line of their own when it doesn't (`closed`).
export const floorsFrom = (E, here, holds) => E.floors.map((F, i) => ({ ...F, i, open: !F.when || holds(F.when) })).filter(F => F.area !== here && (F.open || F.closed));

// The leaves and the car. k: 0 shut, 1 open. src: the room's picture; ox, oy: its offset on the screen; people(): draws whoever is inside, seen
// only through the doorway.
export function drawLift(g, src, D, k, ox, oy, people) {
  const col = i => D.y + Math.round(D.s * i), X = D.x - ox, trace = () => { g.beginPath(); g.moveTo(X, D.y - oy); g.lineTo(X + D.w, D.y + D.s * D.w - oy); g.lineTo(X + D.w, D.y + D.s * D.w + D.h - oy); g.lineTo(X, D.y + D.h - oy); g.closePath(); };
  g.save(); trace(); g.clip();
  g.fillStyle = '#10141c'; g.fillRect(X, D.y - oy - 4, D.w, D.h + Math.abs(D.s) * D.w + 8); g.fillStyle = '#2a3240'; // the car: dark, its floor a little lighter
  g.beginPath(); g.moveTo(X, D.y + D.h - 7 - oy); g.lineTo(X + D.w, D.y + D.s * D.w + D.h - 7 - oy); g.lineTo(X + D.w, D.y + D.s * D.w + D.h - oy); g.lineTo(X, D.y + D.h - oy); g.closePath(); g.fill();
  people?.(); g.restore();
  const strip = (from, to) => { g.drawImage(src, D.x + from, col(from), 1, D.h, X + to, col(to) - oy, 1, D.h); };
  const L = Math.round(D.split * k * 0.44) * 2, R = Math.round((D.w - D.split) * k * 0.44) * 2; // whole steps of the wall's slope
  for (let i = L; i < D.split; i++) strip(i, i - L); for (let i = D.split; i < D.w - R; i++) strip(i, i + R);
}
