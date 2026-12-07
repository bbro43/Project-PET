// Karma (owner, 6 Dec 2026): BN4's light / dark value, kept for the whole PET (every Navi shares it) and always shown.
// Read from the BN4 Red Sun US ROM (BN5 Team ProtoMan's code is the same, 0x801289C / 0x800DE5C):
//  - the value: a halfword (BN4 Navi stats +0x36, 0x800F5A6 / 0x800F5B0), 0–1000 (clamped at 0x800F6AC);
//  - bands (0x800C052, MegaMan's palette): 1000 and up Good (palette 4), 500 Neutral (0), 470 Slightly Evil (3), below
//    470 Evil (2);
//  - after a battle (0x800F5BC; not in a battle with flag 0x40 or battle id 0x46 and up):
//      Dark Soul used (0x800802A flag 1): 500 and up → 480, 470 and up → −10, else −1;
//      a Dark Chip used (flag 2):         500 and up → 480, 470 and up → −4,  else −1;
//      neither: 300–499 → +1. At 500 and up it rises only with Navi stat 0x20, below 300 it rises only with stat 0x1E
//      (SoulClean: +1, or +3 when the battle can't always be escaped) — both set by e-Reader Patch Cards (0x8042xxx), which
//      the app doesn't have, so there it stays.
// The starting 500 is the fan-documented value (therockmanexezone.com, Karma); the new-game init isn't traced.
export const KARMA_START = 500, KARMA_MAX = 1000;
export const karmaBand = k => k >= 1000 ? 'good' : k >= 500 ? 'neutral' : k >= 470 ? 'slight' : 'evil';
export const KARMA_LABEL = { good: 'Good', neutral: 'Neutral', slight: 'Slightly Evil', evil: 'Evil' };
export const MEGAMAN_KARMA_PAL = { good: 4, neutral: 0, slight: 3, evil: 2 }; // 0x800C052 → BN4 MegaMan (sprite 0/0) palette
export function karmaAfter(k, { darkSoul = false, darkChip = false } = {}) {
  if (darkSoul || darkChip) k = k >= 500 ? 480 : k >= 470 ? k - (darkSoul ? 10 : 4) : k - 1;
  else if (k >= 300 && k < 500) k += 1;
  return Math.max(0, Math.min(KARMA_MAX, k));
}
// BN4's Dark Chips (description "DARKCHIP CREATED BY DESIRE"). Using one in a battle marks it (flag 2 above).
export const BN4_DARK_CHIPS = new Set(['DrkCanon', 'DarkBomb', 'DrkVulcn', 'DrkSpred', 'DrkStage']);
// Saved on the phone, one record for the PET (owner, 6 Dec 2026: per PET for now): karma and the max HP lost to dark power.
export function loadPet() { try { const o = JSON.parse(globalThis.localStorage?.getItem('pet.karma.v1')) || {}; return { value: Number.isFinite(o.value) ? o.value : KARMA_START, hpLost: Number.isFinite(o.hpLost) ? o.hpLost : 0, chips: o.chips && typeof o.chips === 'object' ? o.chips : {}, combos: Array.isArray(o.combos) ? o.combos : [] }; } catch { return { value: KARMA_START, hpLost: 0, chips: {}, combos: [] }; } }
export function savePet(o) { try { globalThis.localStorage?.setItem('pet.karma.v1', JSON.stringify({ value: o.value, hpLost: o.hpLost || 0, chips: o.chips || {}, combos: o.combos || [] })); } catch {} } // chips: how often each chip was used (Dark Soul's)
export const loadKarma = () => loadPet().value;
export function saveKarma(v) { savePet({ ...loadPet(), value: v }); }
export const resetPet = () => savePet({ ...loadPet(), value: KARMA_START, hpLost: 0 }); // Settings → Reset PET (owner, 6 Dec 2026, app-made)
// Max HP lost (BN4 0x800F6C4, after the karma update): a battle where a Dark Chip or Dark Soul was used takes 1 from the base
// max HP (Navi stats +0x16, never below 1) and adds 1 to the count (+0x2A), until the count reaches 0x1F3 (499).
export const HP_LOSS_CAP = 0x1F3;
export function settleDark(o, { darkSoul = false, darkChip = false } = {}) {
  const value = karmaAfter(o.value, { darkSoul, darkChip });
  const hpLost = (darkSoul || darkChip) && o.hpLost < HP_LOSS_CAP ? o.hpLost + 1 : o.hpLost;
  return { ...o, value, hpLost };
}

// Dark Soul's recorded chip combos (BN4 pool builder 0x800EFA8, run at each battle's end): the 16 kept records (0x2000000,
// 0x10 bytes: offset, up to 5 chips, score +0xC) each lose 1 point (never below 1); a combo from this battle (0x2039900, up
// to 8, score 10 from 0x800EF3C) that matches a kept one exactly (0x800F248: offset and chips) adds 5 to it and drops out
// (score 0); then all are sorted by score (0x800F26A) and the top 16 kept.
const sameCombo = (a, b) => a.dx === b.dx && a.dy === b.dy && a.ids.length === b.ids.length && a.ids.every((n, i) => n === b.ids[i]);
export function mergeCombos(kept = [], fresh = []) {
  const out = kept.map(c => ({ ...c, score: Math.max(1, (c.score || 1) - 1) }));
  for (const f of fresh.slice(0, 8)) { const k = out.find(c => sameCombo(c, f)); if (k) k.score += 5; else out.push({ ...f, score: 10 }); }
  return out.sort((a, b) => b.score - a.score).slice(0, 16);
}
