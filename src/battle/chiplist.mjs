// Every chip the app knows: BN6's 411 (data/bn6-chips.mjs) and the BN5 chips BN6 doesn't have (data/bn5-chips.mjs,
// ids 1000 + the BN5 id). Owner rules (1 Dec 2026): BN5 chips come after BN6's in chip order; sorting by name mixes both.
// The name order (ABCDE) is each game's own alphabetical position (ChipData +0x18); the two lists are merged by name
// (letters before digits as the games do, case ignored), an app addition since no game holds both.
import BN6 from '../../data/bn6-chips.mjs';
import BN5 from '../../data/bn5-chips.mjs';
import BN4 from '../../data/bn4-chips.mjs';
import BN3 from '../../data/bn3-chips.mjs';
import BN2 from '../../data/bn2-chips.mjs';
import BN1 from '../../data/bn1-chips.mjs';

const key = s => s.toLowerCase();
function merge(a, b) { // a, b: each in its own game's ABCDE order
  const out = []; let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (j >= b.length || (i < a.length && key(a[i].name) <= key(b[j].name))) out.push(a[i++]); else out.push(b[j++]);
  }
  return out;
}
// ChipData entries the US BN6 games never hand out, kept out of the Pack and the Library: blank chip pictures in both ROMs
// (picture tiles of one colour) and library numbers that clash with real chips: Otenko 153, HackJack 275–277, the unused arm /
// trigger / dark entries 281–290, DblBeast 311, Gregar 312 / Falzar 313 (the Beast Out attacks), BatCan1–4 315–318; BeastOut 319
// is the custom screen's Beast Out entry (library 1 clashes with Bass). Their code stays for the attacks that use them.
const NOT_IN_LIBRARY = new Set([153, 275, 276, 277, 281, 282, 283, 284, 285, 286, 287, 288, 289, 290, 311, 312, 313, 315, 316, 317, 318, 319]);
const bn6 = BN6.chips.map(c => ({ ...c, game: 'bn6', ...(/^Django[23]?$/.test(c.name) || NOT_IN_LIBRARY.has(c.id) ? { hidden: true } : {}) })); // owner (1 Dec 2026): Django skipped entirely (BN6's has no code in the US ROMs)
const bn5 = BN5.chips.map(c => ({ ...c, game: 'bn5', bn5abc: c.abc, order: 1000 + c.bn5, library: c.pa ? 0 : 1 }));
// BN4's (owner, 6 Dec 2026): only chips neither newer game has, under any name (tools/extract_bn4_chips.py), ids 2000 + BN4 id,
// after BN5's in chip order.
const bn4 = BN4.chips.map(c => ({ ...c, game: 'bn4', bn4abc: c.abc, order: 2000 + c.bn4, library: c.pa ? 0 : 1, ...(c.flags & 0x20 ? { darkOnly: true } : {}) })); // darkOnly: BN4's Dark Chips (ChipData +9 flag 0x20) come only from the custom screen's dark slots (src/battle/engine.mjs), never the Pack
// BN3, BN2 and BN1's (owner, 13 Dec 2026): only chips no newer game gives the app (tools/extract_bn123_chips.py), ids 3000 / 4000 /
// 5000 + the game's id, after BN4's in chip order. BN1 has no MB: its chips carry app-made MB by rarity (mbAppMade).
const NAVI_FAMILY = { bn3: 0x14, bn2: 24, bn1: 16 }; // the Navi chips' family in each game
const old = (D, g, base) => D.chips.map(c => ({ ...c, game: g, [g + 'abc']: c.abc, order: base + c[g], library: c.pa ? 0 : 1, icon: c.icon || (c.element !== 'none' ? c.element : 'none'), flags: c.flags ?? ((c.damage > 0 && c.damage < 9999 ? 2 : 0) | (NAVI_FAMILY[g] === c.family ? 4 : 0)), lockout: c.lockout ?? 30 })); // flags 2: an attack chip, 4: a Navi chip (the plus chips' joins)
const bn3 = old(BN3, 'bn3', 3000), bn2 = old(BN2, 'bn2', 4000), bn1 = old(BN1, 'bn1', 5000);
const byOwn = g => (x, y) => x[g + 'abc'] - y[g + 'abc'];
const named = merge(merge(bn6.filter(c => c.name && c.abc && !c.hidden).sort((x, y) => x.abc - y.abc), bn5.filter(c => !c.pa).sort((x, y) => x.bn5abc - y.bn5abc)), bn4.filter(c => !c.pa).sort((x, y) => x.bn4abc - y.bn4abc));
const namedAll = [bn3, bn2, bn1].reduce((acc, L, k) => merge(acc, L.filter(c => !c.pa).sort(byOwn(['bn3', 'bn2', 'bn1'][k]))), named);
namedAll.forEach((c, k) => { c.abc = k + 1; });
// One numbering for every chip the app has (owner, 1 Dec 2026): the Library's sections, Standard, Mega, Giga and P.A., each
// numbered from 1 — BN6's chips in their BN6 Library order (ChipData +0x15), then BN5's in their BN5 order (its chip number).
// `no` is the number in its section; `order` (the ID sort) runs through the sections in that order. An app addition: no game
// holds both games' chips. BN6's Secret chips (none of them in the Pack) have no section; the owner left that page out.
export const LIB_SECTIONS = ['standard', 'mega', 'giga', 'pa'];
const sectionOf = c => c.game !== 'bn6' ? (c.pa ? 'pa' : c.class) : c.class === 4 ? 'pa' : c.class;
const LEFT_OUT = new Set(['MstrCros', 'CrosOver']); // owner (28 Nov 2026): these two PAs are left out of the app
let seq = 0;
for (const sec of LIB_SECTIONS) {
  const inSec = c => sectionOf(c) === sec && c.name && !c.hidden && !LEFT_OUT.has(c.name) && (c.game !== 'bn6' ? true : c.library > 0 && (sec === 'pa' || c.codes.length));
  const a = bn6.filter(inSec).sort((x, y) => x.library - y.library || x.id - y.id), b = bn5.filter(inSec).sort((x, y) => x.number - y.number || x.id - y.id), b4 = bn4.filter(inSec).sort((x, y) => x.number - y.number || x.id - y.id);
  const older = [bn3, bn2, bn1].flatMap(L => L.filter(inSec).sort((x, y) => x.number - y.number || x.id - y.id));
  [...a, ...b, ...b4, ...older].forEach((c, k) => { c.section = sec; c.no = k + 1; c.order = ++seq; });
}
for (const c of [...bn6, ...bn5, ...bn4, ...bn3, ...bn2, ...bn1]) if (!c.section) c.order = 10000 + (c.order ?? 0); // the rest (Secret, hidden, form attacks) sort after
export const ALL_CHIPS = [...bn6, ...bn5, ...bn4, ...bn3, ...bn2, ...bn1];
export const OLD_CHIPS = [...bn3, ...bn2, ...bn1];
export const BN4_CHIPS = bn4;
export const BN5_CHIPS = bn5;
export const FOLDERS = BN6.folders;
