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
// Saved on the phone, one value for the PET (owner, 6 Dec 2026: per PET for now).
export function loadKarma() { try { const v = JSON.parse(globalThis.localStorage?.getItem('pet.karma.v1'))?.value; return Number.isFinite(v) ? v : KARMA_START; } catch { return KARMA_START; } }
export function saveKarma(v) { try { globalThis.localStorage?.setItem('pet.karma.v1', JSON.stringify({ value: v })); } catch {} }
