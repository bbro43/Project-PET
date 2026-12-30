// What a Story Mode package may name from the engine (src/story/package.mjs validatePackage catalog): virus families, boss
// Navis and their variant counts, folder chips as "<Name> <Code>", battle fields. The ROM-side parts (human maps, floor
// checks, imported games) are added by the caller when ROMs are at hand.
import { CHIP_DATA, PLAYABLE_FAMILIES, PLAYABLE_NAVIS, naviVariants, FIELDS, virusName } from '../battle/engine.mjs';
import { PROGRAMS, programOf } from '../battle/navicust.mjs';
import * as NC from '../battle/navicust.mjs';

let cached = null;
export function engineCatalog() {
  if (cached) return cached;
  const chips = new Set();
  for (const c of Object.values(CHIP_DATA)) if (['standard', 'mega', 'giga'].includes(c.class)) for (const k of c.codes || []) chips.add(`${c.name} ${k}`);
  const navis = {}; for (const n of PLAYABLE_NAVIS) navis[n] = Math.max(1, naviVariants(n).length);
  const virusVersions = {}; for (const f of PLAYABLE_FAMILIES) { let n = 0; for (; n < 12; n++) { try { if (!virusName(f, n)) break; } catch { break; } } virusVersions[f] = n; }
  // NaviCust programs as the Story inventory keys them (src/ui/navicust.mjs owned): '<id>.<variant>'
  const programs = new Map();
  for (const list of [PROGRAMS, NC.CROSSES, NC.SOULS, NC.STYLE_PARTS, NC.BEASTS, NC.CHAOS_PARTS, NC.COLOR_PARTS, NC.SPECIAL_PARTS, NC.REGUPS, NC.WEAPLV, NC.DARKLCNS, NC.BN3_PARTS, NC.APP_PARTS, NC.PATCH_PARTS])
    for (const p of list || []) { if (!p?.id && p?.id !== 0) continue; const vs = p.variants?.length ? p.variants : [{ variant: 0 }]; for (const v of vs) programs.set(`${p.id}.${v.variant ?? 0}`, p.name); }
  return cached = { families: [...PLAYABLE_FAMILIES], virusVersions, navis, chips, fields: [...FIELDS], programs };
}
