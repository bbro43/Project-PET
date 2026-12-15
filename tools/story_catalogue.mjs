// Story Mode authoring catalogue (Checkpoint D1, 15 Dec 2026): reads the player's own BN6 ROM and lists, for every human
// (real-world) map, the numbers a campaign package refers to — exits (ROM triggers 1–15 and where the game sends them),
// inspect points (0xF0 + n), jack-in points (0x40 + n) with their Net destination records, and a floor spot near each.
// Coordinates, trigger numbers and table offsets only: no graphics, text or audio leave the ROM.
//   node tools/story_catalogue.mjs <BN6 Falzar or Gregar .gba> [out.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { decodeMap, mapWarps, mapJackIns, jackInDest, mapSong } from '../src/rom/overworld.mjs';
const registry = JSON.parse(readFileSync(new URL('../data/registry.json', import.meta.url)));

const [, , romPath, out] = process.argv;
if (!romPath) { console.error('usage: node tools/story_catalogue.mjs <BN6 rom> [out.json]'); process.exit(1); }
const rom = new Uint8Array(readFileSync(romPath)), id = /gregar/i.test(romPath) ? 'bn6g' : 'bn6f', S = registry.overworld.sources[id];
const hs = { ...S.human, collision: S.collision, floorHeight: S.floorHeight, layerPriority: S.layerPriority, music: S.music };
const GROUPS = { 0: 'ACDC Town', 1: 'Central Town', 2: 'Cyber Academy', 3: 'Seaside Town', 4: 'Green Town', 5: 'Sky Town', 6: 'Expo Site' };
const r4 = v => Math.round(v / 4) * 4, maps = [];
for (const g of Object.keys(GROUPS).map(Number)) for (let m = 0; m < 32; m++) {
  const W = mapWarps(rom, hs, g, m); if (!W.length) continue;
  let M; try { M = decodeMap(rom, hs, g, m); } catch { continue; }
  if (!M.width) continue;
  const hit = new Map(), add = (k, x, y, z) => { if (!hit.has(k)) hit.set(k, []); hit.get(k).push([x, y, z]); };
  let floor = null;
  for (let y = -640; y <= 640; y += 4) for (let x = -640; x <= 640; x += 4) {
    const z = M.floorAt(x, y, 0); if (z === null) continue; if (!floor) floor = [x, y, z];
    const t = M.triggerAt(x, y, z); if (t) add(`exit ${t}`, x, y, z);
    const s = M.signAt(x, y, z); if (s >= 0) add(`inspect ${0xF0 + s}`, x, y, z);
    const e = M.eventAt(x, y, z, 0x40, 0x57); if (e >= 0x40) add(`device ${e}`, x, y, z);
  }
  const mid = L => { const n = L.length, c = L.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0]); return { x: r4(c[0] / n), y: r4(c[1] / n), z: Math.round(c[2] / n) }; };
  const J = mapJackIns(rom, hs, g, m), list = k => [...hit].filter(([n]) => n.startsWith(k)).map(([n, L]) => [Number(n.split(' ')[1]), mid(L)]).sort((a, b) => a[0] - b[0]);
  maps.push({
    ref: `rom:bn6/human/${g}/${m}`, town: GROUPS[g], group: g, map: m, size: [M.width, M.height], song: (() => { try { const v = mapSong(rom, hs, g, m); return v == null ? null : `rom:bn6/song/${v}`; } catch { return null; } })(),
    exits: list('exit').map(([t, at]) => ({ trigger: t, at, to: W[t - 1] ? { ref: W[t - 1].group < 0x80 ? `rom:bn6/human/${W[t - 1].group}/${W[t - 1].map}` : `rom:bn6/net/${W[t - 1].group}/${W[t - 1].map}`, x: W[t - 1].x, y: W[t - 1].y, z: W[t - 1].z, dir: W[t - 1].dir } : null })),
    inspect: list('inspect').map(([t, at]) => ({ trigger: t, hex: '0x' + t.toString(16).toUpperCase(), at })),
    devices: list('device').map(([t, at]) => { const rec = J[t - 0x40], d = rec != null && rec !== 0xFF ? jackInDest(rom, hs, rec) : null; return { trigger: t, hex: '0x' + t.toString(16).toUpperCase(), at, jackInRecord: rec == null || rec === 0xFF ? null : rec, dest: d ? { ref: `rom:bn6/net/${d.group}/${d.map}`, x: d.x, y: d.y, z: d.z } : null }; }),
    floor: floor && { x: floor[0], y: floor[1], z: floor[2] },
  });
}
const doc = { generatedBy: 'tools/story_catalogue.mjs', rom: id, note: 'Positions are the middle of each trigger area, rounded to 4 world units. Names of individual maps are not in the ROM tables; the town comes from the group.', maps };
if (out) writeFileSync(out, JSON.stringify(doc, null, 1)); else console.log(JSON.stringify(doc, null, 1));
console.error(`${maps.length} maps`);
