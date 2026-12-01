// Every chip the app knows: BN6's 411 (data/bn6-chips.mjs) and the BN5 chips BN6 doesn't have (data/bn5-chips.mjs,
// ids 1000 + the BN5 id). Owner rules (1 Dec 2026): BN5 chips come after BN6's in chip order; sorting by name mixes both.
// The name order (ABCDE) is each game's own alphabetical position (ChipData +0x18); the two lists are merged by name
// (letters before digits as the games do, case ignored), an app addition since no game holds both.
import BN6 from '../../data/bn6-chips.mjs';
import BN5 from '../../data/bn5-chips.mjs';

const key = s => s.toLowerCase();
function merge(a, b) { // a, b: each in its own game's ABCDE order
  const out = []; let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (j >= b.length || (i < a.length && key(a[i].name) <= key(b[j].name))) out.push(a[i++]); else out.push(b[j++]);
  }
  return out;
}
const bn6 = BN6.chips.map(c => ({ ...c, game: 'bn6', ...(/^Django[23]?$/.test(c.name) ? { hidden: true } : {}) })); // owner (1 Dec 2026): Django skipped entirely (BN6's has no code in the US ROMs)
const bn5 = BN5.chips.map(c => ({ ...c, game: 'bn5', bn5abc: c.abc, order: 1000 + c.bn5, library: c.pa ? 0 : 1 }));
const named = merge(bn6.filter(c => c.name && c.abc && !c.hidden).sort((x, y) => x.abc - y.abc), bn5.filter(c => !c.pa).sort((x, y) => x.bn5abc - y.bn5abc));
named.forEach((c, k) => { c.abc = k + 1; });
export const ALL_CHIPS = [...bn6, ...bn5];
export const BN5_CHIPS = bn5;
export const FOLDERS = BN6.folders;
