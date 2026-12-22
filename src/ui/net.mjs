// The merged BN4 + BN5 + BN6 cyberworld (data/cyberworld-net.mjs): which maps are played, where links lead once maps are
// replaced, the gateway pads that join the games, and each map's random battles.
import NET from '../../data/cyberworld-net.mjs';
import ENC6 from '../../data/bn6-encounters.mjs';
import ENC54 from '../../data/bn5-bn4-encounters.mjs';
import ENC3 from '../../data/bn3-encounters.mjs';
import ENC2 from '../../data/bn2-encounters.mjs';
import ENC1 from '../../data/bn1-encounters.mjs';
import { PLAYABLE_FAMILIES } from '../battle/viruses.mjs';

const hex2 = g => g.toString(16).toUpperCase();
export const mapKey = (game, group, map) => `${game}:${hex2(group)}-${map}`;
const parse = k => { const [game, rest] = k.split(':'), [g, m] = rest.split('-'); return { game, group: parseInt(g, 16), map: +m }; };
const REPLACE = Object.fromEntries(Object.entries(NET.replace).map(([a, b]) => [a.toUpperCase().replace(/^BN/, 'bn'), b.toUpperCase().replace(/^BN/, 'bn')]));
const norm = k => k.toUpperCase().replace(/^BN/, 'bn');
export const START = NET.start;

export function inNet(game, group, map) { return (NET.groups[game] || []).includes(group) && map < (NET.maps[game]?.[group] ?? 0); }
export function replacedBy(game, group, map) { const r = REPLACE[mapKey(game, group, map)]; return r ? parse(r) : null; }
export function areaName(game, group, map) { return NET.names[game]?.[group]?.[map] || `${game.toUpperCase()} ${hex2(group)}-${map}`; }

// Gateway pads in a map: one for each map of another game whose links led into a map this one replaces. Each leads back to
// where the replaced map's own link would have put MegaMan (its warp table entry into that map). NET.moveGates sends some of
// a map's gateways to another map (owner, 8 Dec 2026: Lan's HP held too many), and links into the replaced map then arrive
// at the gateway where it now stands.
const RAW = new Map(), GATES = new Map(), MOVED = new Map(); // MOVED: replaced-map target key → map key holding its gateway
for (const [from, L] of Object.entries(NET.moveGates || {})) for (const [t, to] of Object.entries(L)) MOVED.set(`${norm(from)}>${norm(t)}`, norm(to));
function rawTargets(ow, here) {
  if (RAW.has(here)) return RAW.get(here);
  const targets = [];
  for (const [R, P] of Object.entries(REPLACE)) {
    if (P !== here) continue;
    const r = parse(R), rnet = ow.nets[r.game]; if (!rnet) continue;
    const back = rnet.warps(r.group, r.map); // R's own links: where they put MegaMan in each neighbouring map
    for (const g of NET.groups[r.game] || []) for (let m = 0; m < (NET.maps[r.game][g] || 0); m++) {
      if (REPLACE[mapKey(r.game, g, m)]) continue; // its links are covered by the replacing game's own
      if ((NET.placeholders || []).includes(mapKey(r.game, g, m))) continue; // a placeholder map: nothing to go to
      const into = rnet.warps(g, m).some(w => w && w.group === r.group && w.map === r.map && w.type !== 0x10);
      if (!into) continue;
      const ret = back.find(w => w && w.group === g && w.map === m);
      if (!ret) continue;
      if (targets.some(t => t.to.game === r.game && t.to.group === g && t.to.map === m)) continue;
      targets.push({ to: { game: r.game, group: g, map: m, x: ret.x, y: ret.y, z: ret.z, dir: ret.dir, type: 'gate' }, label: areaName(r.game, g, m) });
    }
  }
  RAW.set(here, targets); return targets;
}
const tkey = t => mapKey(t.to.game, t.to.group, t.to.map);
export function gateways(ow, game, group, map) {
  const k = mapKey(game, group, map); if (GATES.has(k)) return GATES.get(k);
  const here = norm(k), targets = rawTargets(ow, here).filter(t => !MOVED.has(`${here}>${norm(tkey(t))}`));
  for (const [mk, to] of MOVED) if (to === here) { const [from, t] = mk.split('>'); const T = rawTargets(ow, from).find(x => norm(tkey(x)) === t); if (T && !targets.some(x => norm(tkey(x)) === t)) targets.push(T); } // a map that already links there keeps one gateway
  const M = ow.nets[game]?.map(group, map), pads = targets.length && M ? linkSpots(M, targets.length, ow.nets[game]?.warps(group, map) || [], game, here, ow) : [];
  const out = targets.map((t, i) => { const p = placed(M, here, tkey(t)) || pads[i]; return p && { ...p, ...t, from: { game: t.to.game } }; }).filter(Boolean);
  if (M) M.gateSpots = out.map(g => [g.x, g.y]);
  GATES.set(k, out); return out;
}

// A gateway with a place of its own (NET.places: map → destination → [x, y]): the dedicated landings of Phase 4M (floor added to
// the map, src/rom/landings.mjs) and gateways set by eye. One place serves the pad, its trigger and the arrival from the far side.
export function placed(M, here, to) { const p = NET.places?.[here]?.[norm(to)]; return p ? { x: p[0], y: p[1], z: p[2] ?? M?.floorAt?.(p[0], p[1], 0) ?? 0 } : null; }
export function kidSpot(ow, parent, kid, i, n) { const P = parse(norm(parent)); return placed(ow.nets?.[P.game]?.map(P.group, P.map), norm(parent), kid) || homeSpots(ow, P.game, P.group, P.map, 2 + n)[2 + i] || null; }
// Where MegaMan arrives in a bought homepage and where its way back stands: its first link spot (a dead jack pad, …).
const SPOTS = new Map(); // per map and count: linkSpots is slow (paths between every pair of the map's links)
export function homeSpots(ow, game, group, map, n) {
  const k = `${mapKey(game, group, map)}/${n}`; if (SPOTS.has(k)) return SPOTS.get(k);
  const M = ow.nets?.[game]?.map(group, map); if (!M) return [];
  const out = linkSpots(M, n, ow.nets[game].warps(group, map) || [], game, norm(mapKey(game, group, map)), ow); SPOTS.set(k, out); return out;
}
export function homeExit(ow, game, group, map) { const L = NET.landing?.[norm(mapKey(game, group, map))]; if (L) { const M = ow.nets?.[game]?.map(group, map); return { x: L[0], y: L[1], z: M?.floorAt?.(L[0], L[1], L[2] ?? 0) ?? L[2] ?? 0 }; } return homeSpots(ow, game, group, map, 2)[0] || null; }
// F107: the bare trigger squares of a homepage's links to other homepages (NET.markHomeLinks): one drawn pad each, at the
// squares' centre (the warp itself is the game's, unchanged).
export function homeLinkMarks(M, warps, game, group, map) {
  if (!(NET.markHomeLinks || []).includes(norm(mapKey(game, group, map)))) return [];
  const by = new Map();
  for (const [k, L] of M.triggers || []) for (const t of L) if (t.b >= 1 && t.b <= 15) { const w = warps[t.b - 1]; if (!w || w.type === 0x10 || w.group !== group) continue; const c = by.get(t.b) || []; c.push([(k % 0xFE - 0x7F) * 8 + 4, (Math.floor(k / 0xFE) - 0x7F) * 8 + 4, t.z]); by.set(t.b, c); }
  return [...by.values()].map(C => ({ x: Math.round(C.reduce((a, c) => a + c[0], 0) / C.length), y: Math.round(C.reduce((a, c) => a + c[1], 0) / C.length), z: C[0][2] || 0 }));
}
export const parseKey = parse;

// Where the app's gateways stand (owner, 8 Dec 2026: on open dead-end spots, never mid-walkway): first the spots listed in
// NET.spots (jack pads and ring patterns of the BN5 homepages, picked by eye), then the map's own jack-in / jack-out pads
// (warp type 0x10, dead without a real world), then the centres of free square platforms (F122 / F126), then open floor away from every path between the map's links.
const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
// F108 (21 Dec 2026): two pads 24 units apart along the screen's vertical still overlapped (BN5 ACDC Area 1). The drawn pad
// is an oval about 56 × 28 screen pixels, so pads must also clear each other on screen.
const apart = (p, x, y) => { const dsx = (x + y) - (p.x + p.y), dsy = ((y - x) - (p.y - p.x)) / 2; return (dsx / 56) ** 2 + (dsy / 28) ** 2 >= 1; };
// Does a pad here stand in a through-path? The floor within 9 cells of it, less the pad and a body's room round it: two or
// more pieces that each lead on out of that window mean the pad would sit across a way through.
export function inTheWay(M, x, y, z = 0, R = 9, room = 18) {
  const k = c => c[0] + ',' + c[1], blk = c => Math.abs(c[0] * 8 + 4 - x) <= room && Math.abs(c[1] * 8 + 4 - y) <= room, X = Math.floor(x / 8), Y = Math.floor(y / 8);
  const nb = c => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => { if (Math.abs(c[0] + a - X) > R || Math.abs(c[1] + b - Y) > R) return null; const nz = M.stepTo(c[0] * 8 + 4, c[1] * 8 + 4, (c[0] + a) * 8 + 4, (c[1] + b) * 8 + 4, c[2]); return nz === null ? null : [c[0] + a, c[1] + b, nz]; }).filter(Boolean);
  const s = [X, Y, z], all = new Map([[k(s), s]]), q = [s]; while (q.length) for (const c of nb(q.pop())) if (!all.has(k(c))) { all.set(k(c), c); q.push(c); }
  const seen = new Set(); let ways = 0;
  for (const f of all.values()) { if (blk(f) || seen.has(k(f))) continue; let edge = false; const Q = [f]; seen.add(k(f)); while (Q.length) { const c = Q.pop(); if (Math.abs(c[0] - X) === R || Math.abs(c[1] - Y) === R) edge = true; for (const d of nb(c)) if (!blk(d) && !seen.has(k(d))) { seen.add(k(d)); Q.push(d); } } if (edge) ways++; }
  return ways > 1;
}
function linkSpots(M, n, warps, game, here, ow = null) {
  // the giant squares that hold a homepage or a story computer's link stay clear of gateways (owner, 9 Dec 2026)
  const held = ow ? [...fixedSpots(ow, here).values()] : [...(NET.homes || []), ...(NET.comps || [])].filter(h => norm(h.at) === here);
  const me = parse(here), out = [], far = (x, y) => out.every(p => Math.hypot(p.x - x, p.y - y) >= 24 && apart(p, x, y)) && held.every(h => Math.max(Math.abs(h.x - x), Math.abs(h.y - y)) >= 56);
  const add = (x, y, z) => { if (out.length < n && far(x, y)) out.push({ x, y, z }); };
  const pads = new Map(); // live and dead warp pads: trigger value → its cells
  for (const [k, L] of M.triggers || []) for (const t of L) if (t.b >= 1 && t.b <= 15) { const c = pads.get(t.b) || []; c.push([k % 0xFE - 0x7F, Math.floor(k / 0xFE) - 0x7F, t.z]); pads.set(t.b, c); }
  for (const [x, y, z = 0] of NET.spots?.[here] || []) add(x, y, z); // picked by eye: used first
  for (const [b, C] of [...pads].sort((a, c) => a[0] - c[0])) {
    const xs = C.map(c => c[0]), ys = C.map(c => c[1]); if (Math.max(...xs) - Math.min(...xs) < 1 || Math.max(...ys) - Math.min(...ys) < 1) continue; // a line: a walk-off edge, not a pad
    const w = warps[b - 1]; if (!w || w.type !== 0x10) continue; // only a jack-in / jack-out pad (warp type 0x10: to the real world)
    const cx = xs.reduce((a, v) => a + v, 0) / xs.length, cy = ys.reduce((a, v) => a + v, 0) / ys.length;
    add(Math.round(cx * 8 + 4), Math.round(cy * 8 + 4), C[0][2]);
  }
  // F122 / F126: the exact centre of a square platform of its own, before any pocket of open floor
  if (out.length < n) for (const q of openSquares(M, here, warps)) add(q.x, q.y, q.z);
  // no square left (flagged in the gateway list): open floor, first only where the pad leaves room to walk by on the way through
  const rest = []; for (const f of [deadEnds, platforms, placePads]) if (out.length < n) for (const p of f(M, n + out.length + 6)) { if (inTheWay(M, p.x, p.y, p.z)) rest.push(p); else add(p.x, p.y, p.z); }
  if (out.length < n) for (const p of rest) add(p.x, p.y, p.z);
  return out;
}
// Open floor off the map's through-routes: the shortest paths between every pair of its links (warp triggers) are marked with
// a margin, and the open cells farthest from them are taken, spread apart (app heuristic).
function deadEnds(M, n) {
  const comp = mainArea(M); if (!comp) return [];
  const set = new Set(comp.map(c => c.join(','))), key = c => c.join(',');
  const exits = [], seenB = new Set();
  for (const [k, L] of M.triggers || []) for (const t of L) if (t.b >= 1 && t.b <= 15) { const c = [k % 0xFE - 0x7F, Math.floor(k / 0xFE) - 0x7F]; const hit = comp.find(([x, y]) => x === c[0] && y === c[1]); if (hit && !seenB.has(t.b)) { seenB.add(t.b); exits.push(hit); } }
  const route = new Set();
  const nb = ([x, y, z]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => { const nz = M.stepTo(x * 8 + 4, y * 8 + 4, (x + a) * 8 + 4, (y + b) * 8 + 4, z); return nz === null ? null : [x + a, y + b, nz]; }).filter(c => c && set.has(key(c)));
  for (const e of exits) { // BFS tree from each exit; trace to every other exit
    const par = new Map([[key(e), null]]), q = [e];
    for (let i = 0; i < q.length; i++) for (const c of nb(q[i])) if (!par.has(key(c))) { par.set(key(c), q[i]); q.push(c); }
    for (const f of exits) { let c = f; while (c && par.has(key(c))) { route.add(`${c[0]},${c[1]}`); c = par.get(key(c)); } }
  }
  const dist = new Map(), q = []; // distance (cells) from the routes, over the floor
  for (const c of comp) if (route.has(`${c[0]},${c[1]}`)) { dist.set(key(c), 0); q.push(c); }
  if (!q.length) return [];
  for (let i = 0; i < q.length; i++) for (const c of nb(q[i])) if (!dist.has(key(c))) { dist.set(key(c), dist.get(key(q[i])) + 1); q.push(c); }
  const trig = new Set(); for (const [k, L] of M.triggers || []) if (L.length) { const cx = k % 0xFE - 0x7F, cy = Math.floor(k / 0xFE) - 0x7F; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) trig.add(`${cx + a},${cy + b}`); }
  const open = c => N8.every(([a, b]) => set.has(`${c[0] + a},${c[1] + b},${c[2]}`) && set.has(`${c[0] + 2 * a},${c[1] + 2 * b},${c[2]}`));
  // pockets: the floor 3+ cells off every route (side platforms, dead ends), biggest first; each gives the open cell nearest
  // its middle
  const off = comp.filter(c => (dist.get(key(c)) || 0) >= 3), offSet = new Set(off.map(key)), seen = new Set(), pockets = [];
  for (const c of off) {
    if (seen.has(key(c))) continue; const P = [c]; seen.add(key(c));
    for (let i = 0; i < P.length; i++) for (const d of nb(P[i])) if (offSet.has(key(d)) && !seen.has(key(d))) { seen.add(key(d)); P.push(d); }
    pockets.push(P);
  }
  pockets.sort((a, b) => b.length - a.length);
  const picked = [];
  for (const P of pockets) {
    if (picked.length >= n || P.length < 9) break;
    const mx = P.reduce((s, c) => s + c[0], 0) / P.length, my = P.reduce((s, c) => s + c[1], 0) / P.length;
    const ok = P.filter(c => open(c) && !trig.has(`${c[0]},${c[1]}`)); if (!ok.length) continue;
    const c = ok.reduce((b, c) => Math.hypot(c[0] - mx, c[1] - my) < Math.hypot(b[0] - mx, b[1] - my) ? c : b);
    if (picked.every(p => Math.hypot(p[0] - c[0], p[1] - c[1]) >= 6)) picked.push(c);
  }
  return picked.map(([x, y, z]) => ({ x: x * 8 + 4, y: y * 8 + 4, z }));
}
// Wide floor (40 of the 7 × 7 round a cell walkable: a platform, not a path or a crossing), clear of triggers, spread apart (app heuristic).
function platforms(M, n) {
  const comp = mainArea(M); if (!comp) return [];
  const set = new Set(comp.map(c => c.join(','))), trig = new Set();
  for (const [k, L] of M.triggers || []) if (L.length) { const cx = k % 0xFE - 0x7F, cy = Math.floor(k / 0xFE) - 0x7F; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) trig.add(`${cx + a},${cy + b}`); }
  const area = ([x, y, z]) => { let n = 0; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) n += set.has(`${x + a},${y + b},${z}`); return n; };
  const near = ([x, y, z]) => N8.every(([a, b]) => set.has(`${x + a},${y + b},${z}`));
  const cand = comp.filter(c => !trig.has(`${c[0]},${c[1]}`) && near(c) && area(c) >= 40).sort((a, b) => area(b) - area(a)), picked = [];
  for (const gap of [12, 8, 5]) for (const c of cand) { if (picked.length >= n) break; if (picked.every(p => Math.hypot(p[0] - c[0], p[1] - c[1]) >= gap)) picked.push(c); }
  return picked.map(([x, y, z]) => ({ x: x * 8 + 4, y: y * 8 + 4, z }));
}
// F122 / F126 (22 Dec 2026): the map's square platforms — open floor at one height at least 9 × 9 cells (72 units) all round,
// wider than any walkway or bridge — each with its exact centre in map units, its half-width in cells and how many of its
// sides open onto other floor (1: a dead end; more: a way through). Read from the walkable cells, so it holds for every game.
export function squarePlatforms(M) {
  if (M._squares) return M._squares;
  const comp = mainArea(M); if (!comp) return (M._squares = []);
  const set = new Set(comp.map(c => c.join(','))), has = (x, y, z) => set.has(`${x},${y},${z}`), R = new Map();
  for (const [x, y, z] of comp) { let r = 0; for (;;) { const q = r + 1; let ok = true; for (let i = -q; i <= q && ok; i++) ok = has(x + i, y - q, z) && has(x + i, y + q, z) && has(x - q, y + i, z) && has(x + q, y + i, z); if (!ok || q > 14) break; r = q; } if (r >= 4) R.set(`${x},${y},${z}`, [x, y, z, r]); }
  const seen = new Set(), out = [];
  for (const [k, c] of R) {
    if (seen.has(k)) continue; const P = [c]; seen.add(k);
    for (let i = 0; i < P.length; i++) for (const [a, b] of N8) { const kk = `${P[i][0] + a},${P[i][1] + b},${P[i][2]}`; if (R.has(kk) && !seen.has(kk)) { seen.add(kk); P.push(R.get(kk)); } }
    const top = Math.max(...P.map(q => q[3])), T = P.filter(q => q[3] === top), xs = T.map(q => q[0]), ys = T.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const z = c[2], hx = (x1 - x0) / 2 + top, hy = (y1 - y0) / 2 + top; if (Math.max(hx, hy) > 2 * Math.min(hx, hy)) continue; // a wide strip, not a square
    let sides = 0; const ring = Math.max(hx, hy) + 3; // the floor two cells outside each side
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let open = 0; for (let i = -Math.floor(ring); i <= ring; i++) { const x = Math.round(cx + (a ? a * (hx + 2) : i)), y = Math.round(cy + (b ? b * (hy + 2) : i)); if (has(x, y, z)) open++; } if (open >= 2) sides++; }
    out.push({ x: Math.round(cx * 8 + 4), y: Math.round(cy * 8 + 4), z, r: Math.min(hx, hy), sides });
  }
  out.sort((a, b) => b.r - a.r || a.sides - b.sides); // one entry a platform: overlapping finds (a raised rim, a joined corner) keep the largest
  return (M._squares = out.filter((s, i) => out.slice(0, i).every(p => Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) >= 40)));
}
// The squares a gateway may take: not one the game's own pad already has, and not one kept for a scene (NET.keepClear). Dead
// ends first, then the ones with fewer ways through, then the larger.
function openSquares(M, here, warps) {
  const T = []; for (const [k, L] of M.triggers || []) for (const t of L) if (t.b >= 1 && t.b <= 15 && warps?.[t.b - 1]) T.push([(k % 0xFE - 0x7F) * 8 + 4, (Math.floor(k / 0xFE) - 0x7F) * 8 + 4]);
  const clear = [...(NET.keepClear?.[here] || []), ...(NET.landingMaps?.includes(here) ? Object.values(NET.places?.[here] || {}) : []), ...(NET.homes || []).filter(h => h.landing && norm(h.at) === here).map(h => [h.x, h.y])];
  return squarePlatforms(M).filter(s => !T.some(([x, y]) => Math.abs(x - s.x) <= s.r * 8 && Math.abs(y - s.y) <= s.r * 8) && !clear.some(([x, y]) => Math.abs(x - s.x) <= s.r * 8 && Math.abs(y - s.y) <= s.r * 8)).sort((a, b) => a.sides - b.sides || b.r - a.r);
}
// Homepages for sale and story computers were placed by hand in cells: each now stands on the exact centre of the square it is
// on; one that was on no square takes a free one of its map; with none free it keeps its hand-picked spot (flagged by
// tests/gateways.local.test.mjs's list, off: true).
const FIXED = new Map();
export function fixedSpots(ow, here) {
  if (FIXED.has(here)) return FIXED.get(here); const { game, group, map } = parse(here), M = ow?.nets?.[game]?.map(group, map), out = new Map(); if (!M) return out;
  const L = [...(NET.homes || []), ...(NET.comps || [])].filter(h => norm(h.at) === here), S = [...openSquares(M, here, ow.nets[game].warps(group, map))], rest = [];
  for (const h of L) { if (h.landing) { out.set(h.id, { x: h.x, y: h.y, z: h.z }); continue; } const i = S.findIndex(s => Math.max(Math.abs(s.x - h.x), Math.abs(s.y - h.y)) <= s.r * 8); if (i >= 0) { const [s] = S.splice(i, 1); out.set(h.id, { x: s.x, y: s.y, z: s.z }); } else rest.push(h); }
  for (const h of rest) { S.sort((a, b) => a.sides - b.sides || Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y)); const s = S.shift(); out.set(h.id, s ? { x: s.x, y: s.y, z: s.z } : { x: h.x, y: h.y, z: h.z, off: true }); }
  FIXED.set(here, out); return out;
}
export const fixedSpot = (ow, h) => fixedSpots(ow, norm(h.at)).get(h.id) || { x: h.x, y: h.y, z: h.z };
function mainArea(M) { // the map's largest walkable area (one enclosed by walls)
  if (M._main !== undefined) return M._main;
  const id = new Map(); let best = null;
  for (const [k, L] of M.walk) for (const f of L) {
    const cx = k % 0xFE - 0x7F, cy = Math.floor(k / 0xFE) - 0x7F, key = `${cx},${cy},${f}`; if (id.has(key)) continue;
    const comp = [[cx, cy, f]], q = [[cx, cy, f]]; id.set(key, comp);
    while (q.length) { const [x, y, z] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nz = M.stepTo(x * 8 + 4, y * 8 + 4, (x + a) * 8 + 4, (y + b) * 8 + 4, z); if (nz === null) continue; const kk = `${x + a},${y + b},${nz}`; if (!id.has(kk)) { id.set(kk, comp); comp.push([x + a, y + b, nz]); q.push([x + a, y + b, nz]); } } }
    if (comp.some(([x, y]) => Math.abs(x) >= 0x7D || Math.abs(y) >= 0x7D)) continue; // open to the grid's edge: the void around a see-through map
    if (!best || comp.length > best.length) best = comp;
  }
  return (M._main = best);
}

// A free spot for something the app places on a map (a merchant moved to another game's map): the next spot the gateway
// placement would pick after the map's `after` gateways, so it keeps clear of them (app choice).
export function freeSpots(M, n) { return placePads(M, n); }
export function freeSpot(M, after = 0) { const p = placePads(M, after + 1); return p[after] || p[p.length - 1] || null; }
// Spread pad spots over the map's largest walkable area, away from its own triggers and its gateways (app placement).
function placePads(M, n) {
  const best = mainArea(M);
  if (!best) return [];
  const set = new Set(best.map(c => c.join(','))), trig = new Set();
  for (const [k, L] of M.triggers || []) if (L.length) { const cx = k % 0xFE - 0x7F, cy = Math.floor(k / 0xFE) - 0x7F; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) trig.add(`${cx + a},${cy + b}`); }
  for (const [gx, gy] of M.gateSpots || []) { const cx = Math.floor(gx / 8), cy = Math.floor(gy / 8); for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) trig.add(`${cx + a},${cy + b}`); }
  const cand = best.filter(([x, y, z]) => !trig.has(`${x},${y}`) && N8.every(([a, b]) => set.has(`${x + a},${y + b},${z}`)));
  if (!cand.length) return [];
  const mx = cand.reduce((s, c) => s + c[0], 0) / cand.length, my = cand.reduce((s, c) => s + c[1], 0) / cand.length;
  const picked = [cand.reduce((b, c) => Math.hypot(c[0] - mx, c[1] - my) < Math.hypot(b[0] - mx, b[1] - my) ? c : b)];
  while (picked.length < n) { // farthest from those already picked
    let far = null, fd = -1;
    for (const c of cand) { const d = Math.min(...picked.map(p => Math.hypot(c[0] - p[0], c[1] - p[1]))); if (d > fd) { fd = d; far = c; } }
    if (!far || fd < 2) break; picked.push(far);
  }
  return picked.map(([x, y, z]) => ({ x: x * 8 + 4, y: y * 8 + 4, z }));
}

// Where a link leads in the merged net: its own destination, or the gateway pad in the map that replaces it.
export function resolveDest(ow, from, d) {
  const dest = { game: from.game, ...d };
  if (!inNet(dest.game, dest.group, dest.map)) return null;
  const P = replacedBy(dest.game, dest.group, dest.map);
  if (!P) return ow.nets[dest.game]?.map(dest.group, dest.map) ? dest : null;
  const moved = MOVED.get(`${norm(mapKey(P.game, P.group, P.map))}>${norm(mapKey(from.game, from.group, from.map))}`), Q = moved ? parse(moved) : P;
  const pad = gateways(ow, Q.game, Q.group, Q.map).find(g => g.to.game === from.game && g.to.group === from.group && g.to.map === from.map);
  const M = ow.nets[Q.game]?.map(Q.group, Q.map); if (!M) return null;
  return pad ? { ...Q, x: pad.x, y: pad.y, z: pad.z, dir: 4 } : { ...Q, ...(gateways(ow, Q.game, Q.group, Q.map)[0] || { x: 0, y: 0, z: 0 }), dir: 4 };
}

// A map's random battles: from its pool's games, each equally likely, then a formation of that game's map.
const byKey = new Map();
function ownList(k) {
  if (byKey.has(k)) return byKey.get(k);
  const { game, group, map } = parse(k); let L = [];
  if (game === 'bn6') L = (ENC6.maps[`${hex2(group)}-${map}`] || []).map(i => ENC6.encounters[i]).filter(E => E.stage !== 7);
  else if (game === 'bn3' || game === 'bn2' || game === 'bn1') L = ({ bn3: ENC3, bn2: ENC2, bn1: ENC1 })[game].encounters.filter(E => E.maps.some(([g, m]) => g === group && m === map));
  else L = ENC54.encounters.filter(E => E.area.startsWith(game.toUpperCase()) && (E.maps || []).some(([g, m]) => g === group && m === map));
  L = L.filter(E => E.enemies.every(([f]) => PLAYABLE_FAMILIES.includes(f)));
  byKey.set(k, L); return L;
}
export function encounterPool(game, group, map) {
  const k = mapKey(game, group, map), srcs = (NET.pools[norm(k)] || NET.pools[k] || [k]).map(norm);
  return srcs.map(ownList).filter(L => L.length);
}
export function pickEncounter(pool, rnd = Math.random) {
  if (!pool.length) return null; const L = pool[Math.floor(rnd() * pool.length)];
  if (L.some(E => E.weight)) { let r = rnd() * L.reduce((a, E) => a + (E.weight || 0), 0); for (const E of L) if ((r -= E.weight || 0) < 0) return E; } // BN3 lists pick by weight (0x8005C5E)
  return L[Math.floor(rnd() * L.length)];
}
