// What a Story Mode package may name from the engine (src/story/package.mjs validatePackage catalog): virus families, boss
// Navis and their variant counts, folder chips as "<Name> <Code>", battle fields. The ROM-side parts (human maps, floor
// checks, imported games) are added by the caller when ROMs are at hand.
import { CHIP_DATA, PLAYABLE_FAMILIES, PLAYABLE_NAVIS, naviVariants, FIELDS } from '../battle/engine.mjs';

let cached = null;
export function engineCatalog() {
  if (cached) return cached;
  const chips = new Set();
  for (const c of Object.values(CHIP_DATA)) if (['standard', 'mega', 'giga'].includes(c.class)) for (const k of c.codes || []) chips.add(`${c.name} ${k}`);
  const navis = {}; for (const n of PLAYABLE_NAVIS) navis[n] = Math.max(1, naviVariants(n).length);
  return cached = { families: [...PLAYABLE_FAMILIES], navis, chips, fields: [...FIELDS] };
}
