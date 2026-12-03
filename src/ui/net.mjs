// The merged BN4 + BN5 + BN6 cyberworld (data/cyberworld-net.mjs): which maps are played, where links lead once maps are
// replaced, the gateway pads that join the games, and each map's random battles.
import NET from '../../data/cyberworld-net.mjs';
import ENC6 from '../../data/bn6-encounters.mjs';
import ENC54 from '../../data/bn5-bn4-encounters.mjs';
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
// where the replaced map's own link would have put MegaMan (its warp table entry into that map).
const GATES = new Map();
export function gateways(ow, game, group, map) {
  const k = mapKey(game, group, map); if (GATES.has(k)) return GATES.get(k);
  const here = norm(k), targets = [];
  for (const [R, P] of Object.entries(REPLACE)) {
    if (P !== here) continue;
    const r = parse(R), rnet = ow.nets[r.game]; if (!rnet) continue;
    const back = rnet.warps(r.group, r.map); // R's own links: where they put MegaMan in each neighbouring map
    for (const g of NET.groups[r.game] || []) for (let m = 0; m < (NET.maps[r.game][g] || 0); m++) {
      if (REPLACE[mapKey(r.game, g, m)]) continue; // its links are covered by the replacing game's own
      const into = rnet.warps(g, m).some(w => w && w.group === r.group && w.map === r.map && w.type !== 0x10);
      if (!into) continue;
      const ret = back.find(w => w && w.group === g && w.map === m);
      if (!ret) continue;
      if (targets.some(t => t.to.game === r.game && t.to.group === g && t.to.map === m)) continue;
      targets.push({ to: { game: r.game, group: g, map: m, x: ret.x, y: ret.y, z: ret.z, dir: ret.dir, type: 'gate' }, label: areaName(r.game, g, m) });
    }
  }
  const M = ow.nets[game]?.map(group, map), pads = targets.length && M ? placePads(M, targets.length) : [];
  const out = targets.map((t, i) => pads[i] && { ...pads[i], ...t, from: { game: t.to.game } }).filter(Boolean);
  GATES.set(k, out); return out;
}

// A free spot for something the app places on a map (a merchant moved to another game's map): the next spot the gateway
// placement would pick after the map's `after` gateways, so it keeps clear of them (app choice).
export function freeSpots(M, n) { return placePads(M, n); }
export function freeSpot(M, after = 0) { const p = placePads(M, after + 1); return p[after] || p[p.length - 1] || null; }
// Spread pad spots over the map's largest walkable area (one enclosed by walls), away from its own triggers (app placement).
function placePads(M, n) {
  const id = new Map(); let best = null;
  for (const [k, L] of M.walk) for (const f of L) {
    const cx = k % 0xFE - 0x7F, cy = Math.floor(k / 0xFE) - 0x7F, key = `${cx},${cy},${f}`; if (id.has(key)) continue;
    const comp = [[cx, cy, f]], q = [[cx, cy, f]]; id.set(key, comp);
    while (q.length) { const [x, y, z] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nz = M.stepTo(x * 8 + 4, y * 8 + 4, (x + a) * 8 + 4, (y + b) * 8 + 4, z); if (nz === null) continue; const kk = `${x + a},${y + b},${nz}`; if (!id.has(kk)) { id.set(kk, comp); comp.push([x + a, y + b, nz]); q.push([x + a, y + b, nz]); } } }
    if (comp.some(([x, y]) => Math.abs(x) >= 0x7D || Math.abs(y) >= 0x7D)) continue; // open to the grid's edge: the void around a see-through map
    if (!best || comp.length > best.length) best = comp;
  }
  if (!best) return [];
  const set = new Set(best.map(c => c.join(','))), trig = new Set();
  for (const [k, L] of M.triggers || []) if (L.length) { const cx = k % 0xFE - 0x7F, cy = Math.floor(k / 0xFE) - 0x7F; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) trig.add(`${cx + a},${cy + b}`); }
  const cand = best.filter(([x, y, z]) => !trig.has(`${x},${y}`) && [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].every(([a, b]) => set.has(`${x + a},${y + b},${z}`)));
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
  const pad = gateways(ow, P.game, P.group, P.map).find(g => g.to.game === from.game && g.to.group === from.group && g.to.map === from.map);
  const M = ow.nets[P.game]?.map(P.group, P.map); if (!M) return null;
  return pad ? { ...P, x: pad.x, y: pad.y, z: pad.z, dir: 4 } : { ...P, ...(gateways(ow, P.game, P.group, P.map)[0] || { x: 0, y: 0, z: 0 }), dir: 4 };
}

// A map's random battles: from its pool's games, each equally likely, then a formation of that game's map.
const byKey = new Map();
function ownList(k) {
  if (byKey.has(k)) return byKey.get(k);
  const { game, group, map } = parse(k); let L = [];
  if (game === 'bn6') L = (ENC6.maps[`${hex2(group)}-${map}`] || []).map(i => ENC6.encounters[i]).filter(E => E.stage !== 7);
  else L = ENC54.encounters.filter(E => E.area.startsWith(game.toUpperCase()) && (E.maps || []).some(([g, m]) => g === group && m === map));
  L = L.filter(E => E.enemies.every(([f]) => PLAYABLE_FAMILIES.includes(f)));
  byKey.set(k, L); return L;
}
export function encounterPool(game, group, map) {
  const k = mapKey(game, group, map), srcs = (NET.pools[norm(k)] || NET.pools[k] || [k]).map(norm);
  return srcs.map(ownList).filter(L => L.length);
}
export function pickEncounter(pool, rnd = Math.random) {
  if (!pool.length) return null; const L = pool[Math.floor(rnd() * pool.length)]; return L[Math.floor(rnd() * L.length)];
}
