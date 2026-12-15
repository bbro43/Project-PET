// Story Mode authoring catalogue: reads the player's own ROM and lists, for every human (real-world) map, the numbers a
// campaign package refers to — exits (ROM triggers 1–15 and where the game sends them), inspect points (0xF0 + n),
// jack-in points (0x40 + n; BN6 also their Net destination records), the map's song and a floor spot.
// Coordinates, trigger numbers and table offsets only: no graphics, text or audio leave the ROM.
//   node tools/story_catalogue.mjs <any BN1–BN6 .gba> [out.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { decodeMap, mapWarps, mapJackIns, jackInDest, mapSong } from '../src/rom/overworld.mjs';
import { identify } from '../src/rom/gba.mjs';
const registry = JSON.parse(readFileSync(new URL('../data/registry.json', import.meta.url)));

const [, , romPath, out] = process.argv;
if (!romPath) { console.error('usage: node tools/story_catalogue.mjs <rom> [out.json]'); process.exit(1); }
const rom = new Uint8Array(readFileSync(romPath)), id = identify(rom)?.id, S = registry.overworld.sources[id];
if (!S?.human) { console.error(`${id || 'this ROM'}: no human-map tables in the registry`); process.exit(1); }
const game = S.game || 'bn6', old = S.layout === 'old';
const hs = game !== 'bn6' ? { ...S, ...S.human, mapObjects: null } : { ...S.human, collision: S.collision, floorHeight: S.floorHeight, layerPriority: S.layerPriority, music: S.music };
const song = (g, m) => { try {
  if (hs.musicByGroup) { const p = new DataView(rom.buffer).getUint32(parseInt(hs.musicByGroup, 16) + 4 * (g - (hs.musicGroupBase ?? 0x80)), true); if (p >>> 24 !== 8) return null; const v = rom[(p & 0x1FFFFFF) + m]; return v === 0xFF ? null : v; }
  return mapSong(rom, hs, g, m); } catch { return null; } };
const GROUPS = game === 'bn6' ? { 0: 'ACDC Town', 1: 'Central Town', 2: 'Cyber Academy', 3: 'Seaside Town', 4: 'Green Town', 5: 'Sky Town', 6: 'Expo Site' }
  : Object.fromEntries(Object.keys(hs.areas).map(k => [parseInt(k, 16), ({ bn3: { 0: 'ACDC Town', 1: 'ACDC Elementary School' }, bn2: { 0: 'ACDC Town' }, bn1: { 0: 'ACDC Elementary School', 1: 'ACDC Town' } })[game]?.[parseInt(k, 16)] || `group ${k}`]));
const span = 900;
const r4 = v => Math.round(v / 4) * 4, maps = [];
for (const g of Object.keys(GROUPS).map(Number)) for (let m = 0; m < 32; m++) {
  const W = mapWarps(rom, hs, g, m); if (!W.length) continue;
  let M; try { M = decodeMap(rom, hs, g, m); } catch { continue; }
  if (!M.width) continue;
  const hit = new Map(), add = (k, x, y, z) => { if (!hit.has(k)) hit.set(k, []); hit.get(k).push([x, y, z]); };
  let floor = null, walkable = 0;
  for (let y = -700; y <= 700; y += 4) for (let x = -span; x <= span; x += 4) {
    const z = M.floorAt(x, y, 0); if (z === null) continue; if (!floor) floor = [x, y, z]; if (!(x & 7) && !(y & 7) && M.walkable(x, y, z)) walkable++;
    const t = M.triggerAt(x, y, z); if (t) add(`exit ${t}`, x, y, z);
    const s = M.signAt(x, y, z); if (s >= 0) add(`inspect ${0xF0 + s}`, x, y, z);
    const e = M.eventAt(x, y, z, 0x40, 0x57); if (e >= 0x40) add(`device ${e}`, x, y, z);
  }
  const mid = L => { const n = L.length, c = L.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0]); return { x: r4(c[0] / n), y: r4(c[1] / n), z: Math.round(c[2] / n) }; };
  const J = mapJackIns(rom, hs, g, m), list = k => [...hit].filter(([n]) => n.startsWith(k)).map(([n, L]) => [Number(n.split(' ')[1]), mid(L)]).sort((a, b) => a[0] - b[0]);
  maps.push({
    ref: `rom:${game}/human/${g}/${m}`, town: GROUPS[g], group: g, map: m, size: [M.width, M.height], walkable, song: (v => v == null ? null : `rom:${game}/song/${v}`)(song(g, m)),
    exits: list('exit').map(([t, at]) => ({ trigger: t, at, to: W[t - 1] ? { ref: W[t - 1].group < 0x80 ? `rom:${game}/human/${W[t - 1].group}/${W[t - 1].map}` : `rom:${game}/net/${W[t - 1].group}/${W[t - 1].map}`, x: W[t - 1].x, y: W[t - 1].y, z: W[t - 1].z, dir: W[t - 1].dir } : null })),
    inspect: list('inspect').map(([t, at]) => ({ trigger: t, hex: '0x' + t.toString(16).toUpperCase(), at })),
    devices: list('device').map(([t, at]) => { const rec = J[t - 0x40], d = rec != null && rec !== 0xFF ? jackInDest(rom, hs, rec) : null; return { trigger: t, hex: '0x' + t.toString(16).toUpperCase(), at, jackInRecord: rec == null || rec === 0xFF ? null : rec, dest: d ? { ref: `rom:${game}/net/${d.group}/${d.map}`, x: d.x, y: d.y, z: d.z } : null }; }),
    floor: floor && { x: floor[0], y: floor[1], z: floor[2] },
  });
}
const doc = { generatedBy: 'tools/story_catalogue.mjs', rom: id, game, note: 'walkable: floor points on an 8-unit grid (the size measure for the largest-version rule). Positions are the middle of each trigger area, rounded to 4 world units. Names of individual maps are not in the ROM tables; the town comes from the group.', maps };
if (out) writeFileSync(out, JSON.stringify(doc, null, 1)); else console.log(JSON.stringify(doc, null, 1));
console.error(`${maps.length} maps`);
