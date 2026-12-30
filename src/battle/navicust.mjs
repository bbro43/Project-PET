import { LINK_NAVIS, LINK_FORMS } from '../../data/link-navis.mjs';
// BN6 Navi Customizer rules, following the game's code (dism-exe/bn6f labels; data from data/bn6-navicust.mjs):
// placement sub_813BB00 / sub_813BB68, the RUN check sub_813BBD4 (command line sub_813BC1C, off the line
// sub_813BC98, same colours touching sub_813BD24, colour count sub_813BEA8, the frame sub_813C584), and the
// program effects applyNavicustPrograms_813C684 / navicust_jt_NCPs.
// The Cross parts are the app's own (owner decision): 1×1, colour-coded per Cross, picked like a program.
import NC from '../../data/bn6-navicust.mjs';
import { BASS_CROSS, STYLES as STYLE_RULES, FORMS } from '../../data/rules.mjs';

export const PROGRAMS = NC.parts;
export const LAYOUTS = NC.layouts;          // by Expand Memory count (0–2); the app uses the full board (2)
export const COMMAND_ROW = NC.commandLine;  // row 3 of the 7×7 grid
export const COLOR_NAMES = ['', 'White', 'Yellow', 'Pink', 'Red', 'Blue', 'Green'];
// Inner 5×5 (byte_813C640): only neighbours inside it count for the same-colour rule.
const INNER = (x, y) => x >= 1 && x <= 5 && y >= 1 && y <= 5;

// Cross parts (app-made, owner decision): one per BN6 Cross, a 1×1 program in one of the game's six colours
// (1 white 2 yellow 3 pink 4 red 5 blue 6 green), so the colour rules apply to them like any program. Only the
// first one on the command line counts. `transformation` is the game's TF_ number.
const ONE = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 1, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]];
// 2 × 6 (owner, 1 Dec 2026): wider than the 5 × 5 board, so the Beast Out and Chaos Unison parts always reach the frame
const WIDE = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [1, 1, 1, 1, 1, 1, 0], [1, 1, 1, 1, 1, 1, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]];
// Beast Out and Chaos Unison parts (owner rule, 1 Dec 2026): bug type 9, the HP bug, on the frame or the command line.
// 2×6 since 0.230.0 (owner), wider than the 5×5 board, so they always reach the frame and always bring the HP bug.
const HP_BUG = 9;
export const CROSSES = [
  ['HeatCross', 'HeatCros', 4, 1], ['ElecCross', 'ElecCros', 2, 2], ['SlashCross', 'SlshCros', 1, 3], ['EraseCross', 'ErasCros', 3, 4],
  ['ChargeCross', 'ChrgCros', 6, 5], ['SpoutCross', 'SpotCros', 5, 6], ['TomahawkCross', 'TmhkCros', 6, 7], ['TenguCross', 'TngCross', 4, 8],
  ['GroundCross', 'GrndCros', 2, 9], ['DustCross', 'DustCros', 1, 10],
].map(([name, short, color, tf]) => ({ id: `cross:${name}`, name, short, transformation: tf, cross: true, form: 'cross', plus: false, group: 0, bug: 0,
  side: tf <= 5 ? 'Gregar' : 'Falzar', variants: [{ variant: 0, color }], shape: ONE, compressed: ONE, info: ['Fight as', name.replace('Cross', ''), 'Cross'] }));
// Soul parts (app-made, owner decisions 27–28 Nov 2026): one 1×1 program per Double Soul (BN5) / Soul Unison (BN4) not
// already covered by a newer game (data/rules.mjs SOULS), on the command line like a Cross; one Cross or Soul at most, and
// a Soul cannot go with a Beast. Colours are the app's own.
export const SOULS = [
  ['ProtoSoul', 'ProtSoul', 4], ['GyroSoul', 'GyroSoul', 2], ['SearchSoul', 'SrchSoul', 6], ['NapalmSoul', 'NplmSoul', 4],
  ['MagnetSoul', 'MagnSoul', 5], ['MeddySoul', 'MedySoul', 3], ['ColonelSoul', 'ColSoul', 1], ['ShadowSoul', 'ShdwSoul', 1],
  ['NumberSoul', 'NumSoul', 6], ['TomahawkSoul', 'TmhkSoul', 6], ['KnightSoul', 'KngtSoul', 5], ['ToadSoul', 'ToadSoul', 5],
  ['RollSoul', 'RollSoul', 3], ['GutsSoul', 'GutsSoul', 2], ['WindSoul', 'WindSoul', 6], ['FireSoul', 'FireSoul', 4],
  ['ThunderSoul', 'ThunSoul', 2], ['MetalSoul', 'MetlSoul', 1], ['JunkSoul', 'JunkSoul', 2], ['AquaSoul', 'AquaSoul', 5],
  ['WoodSoul', 'WoodSoul', 6],
].map(([name, short, color]) => ({ id: `soul:${name}`, name, short, cross: true, form: 'soul', plus: false, group: 0, bug: 0,
  variants: [{ variant: 0, color }], shape: ONE, compressed: ONE, info: ['Fight as', name.replace('Soul', ''), 'Soul'] }))
  // BassCross MegaMan (BN5 Patch Card; owner decision 29 Nov 2026): a Soul part each, Gold yellow, Silver white.
  .concat([['GoldBassCross', 'GBassCrs', 2, 'Gold'], ['SilverBassCross', 'SBassCrs', 1, 'Silver']].map(([name, short, color, kind]) => ({ id: `soul:${name}`, name, short, cross: true,
    form: 'soul', bass: true, plus: false, group: 0, bug: 0, variants: [{ variant: 0, color }], shape: ONE, compressed: ONE, info: ['Fight as', `${kind} Bass`, 'Cross'] })));
// Style parts (app-made, owner 13 Dec 2026: Style Change the way the Souls were done): one 1×1 part per BN3 style — the seven
// types in each element, and HubStyle — on the command line like a Soul; one Cross / Soul / Style at most, no Beast with it.
// Colours by element (the app's: Elec yellow, Heat red, Aqua blue, Wood green; Hub pink). Bass may run HubStyle too (LINK_FORMS).
const STYLE_COLOR = { Elec: 2, Heat: 4, Aqua: 5, Wood: 6 };
export const STYLE_PARTS = [
  ...STYLE_RULES.value.types.flatMap(T => STYLE_RULES.value.elements.map(E => [E.name + T.short, E.name + T.short, STYLE_COLOR[E.name], [E.name, T.name, 'Style']])),
  ['HubStyle', 'HubStyle', 3, ['Hub', 'Style', '']],
].map(([name, short, color, info]) => ({ id: `style:${name}`, name, short, cross: true, form: 'style', plus: false, group: 0, bug: 0,
  variants: [{ variant: 0, color }], shape: ONE, compressed: ONE, info }));
// Beast Out parts (app-made, owner decision, 28 Nov 2026): Gregar and Falzar, 1×1 Plus Parts (owner decision, 28 Nov 2026:
// placed off the command line like other Plus Parts; on it they still work but add a bug, like any Plus Part). With a Cross of the same
// side (Heat / Elec / Slash / Erase / Charge with Gregar, Spout / Tomahawk / Tengu / Ground / Dust with Falzar) they make
// that Beast Cross (TF 0xD–0x16 in the game's order).
export const BEASTS = [['GregarBeast', 'GregBst', 4, 11, 'Gregar'], ['FalzarBeast', 'FalzBst', 5, 12, 'Falzar']]
  .map(([name, short, color, tf, side]) => ({ id: `beast:${name}`, name, short, transformation: tf, cross: true, form: 'beast', side, plus: true, group: 0, bug: HP_BUG,
    variants: [{ variant: 0, color }], shape: WIDE, compressed: WIDE, info: ['Beast Out', side, ''] }));
// Chaos Unison part (app-made, owner decision 30 Nov 2026): BN5's Chaos Unison (a Soul Unison made with a Dark Chip) as
// a Plus Part like the Beast parts. It works only with one of BN5's twelve Double Soul parts; on the grid with no
// Soul, or with a Cross, a Beast, BassCross or a BN4 Soul, it cannot be executed.
export const CHAOS_PARTS = [{ id: 'chaos:ChaosUnison', name: 'ChaosUnison', short: 'Chaos', form: 'chaos', cross: true, plus: true, group: 0, bug: HP_BUG,
  variants: [{ variant: 0, color: 3 }], shape: WIDE, compressed: WIDE, info: ['Chaos', 'Unison', ''] }];
// Colour programs (app-made, owner 3 Dec 2026): Normal Navi's, in place of the forms (data/rules.mjs NN_COLORS). One at most,
// on the command line like a Cross; MegaMan can't run them, and Normal Navi can't run a Cross, Soul, Beast or Chaos part.
export const COLOR_PARTS = [['WoodColor', 'WoodCol', 6], ['HeatColor', 'HeatCol', 4], ['AquaColor', 'AquaCol', 5], ['ElecColor', 'ElecCol', 2], ['NullColor', 'NullCol', 1]]
  .map(([name, short, color]) => ({ id: `color:${name}`, name, short, cross: true, form: 'color', plus: false, group: 0, bug: 0,
    variants: [{ variant: 0, color }], shape: ONE, compressed: ONE, info: ['Normal Navi', name.replace('Color', ''), 'Color'] }));
// A Link Navi's special chip as a Navi Customizer part (owner, 5 Dec 2026): a 1×1 tile, shown only to that Navi; anywhere on
// the board it adds the chip to the folder as a 0 MB bonus chip (a 31st chip). Colour by the chip's element (app-made).
const SPECIAL_COLOR = { fire: 4, aqua: 5, elec: 2, wood: 6 };
export const SPECIAL_PARTS = LINK_NAVIS.value.filter(L => L.chip).map(L => ({ id: `special:${L.name}`, name: L.chip.name, short: L.chip.name.slice(0, 8), special: L.name, plus: true, group: 0, bug: 0,
  variants: [{ variant: 0, color: SPECIAL_COLOR[L.element] || 1 }], shape: ONE, compressed: ONE, info: [L.name, 'special chip:', L.chip.name] }));
// Patch Card parts (owner plan, 7 Dec 2026; documentation/audit/2026-12-07-patch-card-parts.md): BN4 / BN5 e-Reader Patch Card
// effects turned into app-made Navi Customizer parts. Effects follow the cards (card lists: TREZ wiki; the cards' data in the
// US ROMs is not traced yet); sizes are app-made, scaled to the games' own compressed parts; shapes and colours are app-made.
// `cardBug`: the card's own bug (HP bug, type 9), which BugStop doesn't stop (TREZ, BN5: "only bugs in the NaviCust are fixed").
const blob = (n, k = 0) => { // an n-tile shape from one of four fill orders round the centre, picked per part (app-made)
  const orders = [
    [[3, 3], [4, 3], [3, 4], [4, 4], [2, 3], [2, 4], [3, 2], [4, 2], [2, 2], [5, 3], [5, 4], [3, 5], [4, 5], [5, 2]], // block
    [[3, 3], [3, 2], [3, 4], [2, 3], [4, 3], [2, 2], [4, 4], [2, 4], [4, 2], [3, 1], [3, 5], [1, 3], [5, 3], [1, 2]], // plus
    [[3, 3], [4, 3], [2, 3], [3, 4], [5, 3], [1, 3], [3, 2], [4, 4], [2, 2], [5, 4], [1, 2], [4, 2], [2, 4], [3, 5]], // bar
    [[3, 3], [4, 3], [3, 4], [2, 4], [4, 2], [1, 4], [5, 2], [2, 5], [5, 1], [1, 5], [3, 5], [3, 2], [2, 3], [4, 4]], // zigzag
  ];
  const g = Array.from({ length: 7 }, () => Array(7).fill(0)); for (const [x, y] of orders[k % 4].slice(0, n)) g[y][x] = 1; return g;
};
const PATCH = [ // [name, tiles, colour, group, kind, value, info, plus, cardBug]
  ['ChipHl40', 4, 3, 0, 'chipHeal', 40, ['Chip use', 'heals', '40 HP'], true],
  ['AtkDoubl', 9, 4, 0, 'atkDouble', 2, ['Buster', 'Attack', 'level x2'], true, 9],
  ...[['GrassSht', 'grass', 'Grass'], ['IceSht', 'ice', 'Ice'], ['CrakSht', 'cracked', 'Cracked'], ['PoisSht', 'poison', 'Poison']].map(([n, v, w]) => [n, 3, 6, 14, 'shotPanel', v, ['Buster', `leaves`, `${w}`]]),
  ['BlndSht', 3, 1, 14, 'shotBlind', 1, ['Buster', 'shots', 'blind']],
  ['ParaChrg', 4, 2, 15, 'chargeAdd', 'paralyze', ['Charge', 'shot', 'paralyzes']], ['BrkChrg', 4, 1, 15, 'chargeAdd', 'break', ['Charge', 'shot', 'breaks']],
  ['BlndChrg', 4, 5, 15, 'chargeAdd', 'blind', ['Charge', 'shot', 'blinds']],
  ...[['B+AirSht', 3, 'AirShot'], ['B+Recov', 3, 'Recov10'], ['B+CrkOut', 3, 'CrakOut'], ['B+Guard1', 3, 'Guard1'], ['B+CrsShd', 4, 'CrsShld1'], ['B+Lance', 4, 'Lance'],
    ['B+DbCrak', 4, 'DublCrak'], ['B+PnlRet', 4, 'PnlRetrn'], ['B+TrCrak', 5, 'TripCrak'], ['B+BugBom', 5, 'BugBomb'], ['B+MegEnB', 5, 'MegEnBom']]
    .map(([n, t, c]) => [n, t, 5, 2, 'bLeftChip', c, ['B+Left=', c, 'once/turn']]),
  ...[['ChgSword', 'Sword', 1], ['ChgCanon', 'Cannon', 1], ['ChgBomb', 'Bomb', 1], ['ChgThund', 'Thunder', 2], ['ChgWdSht', 'WideSht', 5], ['ChgSprd', 'Spreadr', 1],
    ['ChgHeat', 'Heat', 4], ['ChgBubbl', 'Bubbler', 5], ['ChgGutMG', 'GutMG', 2]].map(([n, f, c]) => [n, 4, c, 16, 'chargeSwap', f, ['Charge', 'shot =', f]]),
  ...[['BstBomb', 'Bomb'], ['BstSword', 'Sword'], ['BstGuard', 'Guard'], ['BstCrack', 'Crack'], ['WaterGun', 'WaterGun'], ['BstRflct', 'Reflect']]
    .map(([n, f]) => [n, 5, f === 'WaterGun' ? 5 : 3, 17, 'busterSwap', f, ['B button', '=', f], false, f === 'Reflect' ? 9 : 0]),
  ...[['MetlTrl', 'metal'], ['HolyTrl', 'holy'], ['GrasTrl', 'grass'], ['IceTrl', 'ice'], ['WatrTrl', 'sea'], ['LavaTrl', 'lava']]
    .map(([n, v]) => [n, 4, 6, 18, 'trail', v, ['Panel', 'left =', v === 'sea' ? 'water' : v]]),
  ['FstBr100', 4, 5, 19, 'startChip', 'Barr100', ['Start', 'with', 'Barr100']], ['FstBr200', 5, 5, 19, 'startChip', 'Barr200', ['Start', 'with', 'Barr200']],
  ['FstBubl', 4, 5, 19, 'startChip', 'BblWrap', ['Start', 'with', 'BblWrap']], ['FstSynch', 6, 3, 0, 'startSynchro', 1, ['Start in', 'Full', 'Synchro']],
  ['FstAura', 8, 3, 19, 'startChip', 'LifeAur', ['Start', 'with', 'LifeAura'], false, 9],
  ['AllGuard', 10, 1, 0, 'allGuard', 1, ['Guard', 'body:', 'half dmg'], false, 9],
];
export const PATCH_PARTS = PATCH.map(([name, n, color, group, kind, value, info, plus = false, cardBug = 0], i) => ({ id: `patch:${name}`, name, short: name, patch: { kind, value },
  plus, group, bug: plus ? 7 : 1, cardBug, variants: [{ variant: 0, color }], shape: blob(n, i), compressed: blob(n, i), info, tiles: n }));
// MegaBooster (app-made, owner, 29 Dec 2026): Lan and MegaMan's own program. A yellow T, three across and one below the middle; on the command line like
// any program; every playable Navi. In battle a step takes 3 + 3 frames instead of 4 + 4, once, whatever else asks for it (src/battle/engine.mjs MOVE_BOOST).
const TEE = (() => { const g = Array.from({ length: 7 }, () => Array(7).fill(0)); for (const [x, y] of [[2, 3], [3, 3], [4, 3], [3, 4]]) g[y][x] = 1; return g; })();
export const APP_PARTS = [{ id: 'app:MegaBooster', name: 'MegaBooster', short: 'MegaBstr', patch: { kind: 'moveBoost', value: 1 }, plus: false, group: 0, bug: 1, cardBug: 0,
  variants: [{ variant: 0, color: 2 }], shape: TEE, compressed: TEE, info: ['Panel', 'steps', 'faster'], tiles: 4 }];
const BN5_SOULS = new Set(['ProtoSoul', 'GyroSoul', 'SearchSoul', 'NapalmSoul', 'MagnetSoul', 'MeddySoul', 'ColonelSoul', 'ShadowSoul', 'NumberSoul', 'TomahawkSoul', 'KnightSoul', 'ToadSoul']);
// The form the programs on the command line make (owner rules, 28 Nov 2026): at most one Cross or Soul and at most one
// Beast; a Beast with a Cross of its own side makes the Beast Cross; a Soul with a Beast, a Cross with the other side's
// Beast, two Beasts, or two Crosses / Souls cannot be executed. Chaos (owner rule, 30 Nov 2026): only with a BN5 Soul.
export function formOf(list) {
  const crosses = list.filter(P => P.form === 'cross' || P.form === 'soul' || P.form === 'color' || P.form === 'style'), beasts = list.filter(P => P.form === 'beast'), chaos = list.filter(P => P.form === 'chaos');
  if (!crosses.length && !beasts.length && !chaos.length) return { form: null };
  if (crosses.length > 1 || beasts.length > 1 || chaos.length > 1) return { form: null, error: crosses.length > 1 ? 'two' : beasts.length > 1 ? 'beasts' : 'chaos', parts: [...crosses, ...beasts, ...chaos].map(P => P.name) };
  const [c] = crosses, [b] = beasts;
  if (chaos.length && (!c || b || !BN5_SOULS.has(c.name))) return { form: null, error: 'chaos', parts: [...crosses, ...beasts, ...chaos].map(P => P.name) };
  if (chaos.length) return { form: c.name, cross: c.name, beast: null, chaos: true };
  if (c && b && (c.form === 'soul' || c.form === 'color' || c.form === 'style' || c.side !== b.side)) return { form: null, error: c.form === 'soul' || c.form === 'color' || c.form === 'style' ? 'soul' : 'side', parts: [c.name, b.name] };
  if (c && b) return { form: c.name.replace('Cross', 'Beast'), cross: c.name, beast: b.name };
  return { form: (c || b).name, cross: c?.name ?? null, beast: b?.name ?? null };
}

// RegUP parts (app-made, owner decision): the game's RegUP1/2/3 are key items found in the overworld; here they are
// 1×1 white Plus Parts. Regular memory = 4 + RegUP1 + 2·RegUP2 + 3·RegUP3, at most 99 (sub_803CFB0, rom-verified).
// WeapLV+1 (BN3 program 35, effect 0x803CB30, "+1 to PwrAtks"): a style's charge-shot level, 1 + one a part, up to 3 (ability 0xD).
// Its part (BN3 program table 0x8039408, 16 bytes per program × 4 + colour slot): three panels in a row, the same compressed
// (pointers +8 / +0xC), in colours 1 / 2 / 3 (byte 3; 0 = no such slot) — read with BN6's colour numbers: White, Yellow, Pink.
const ROW3 = Array.from({ length: 7 }, (_, y) => Array.from({ length: 7 }, (_, x) => (y === 3 && x >= 2 && x <= 4 ? 1 : 0)));
export const WEAPLV = [{ id: 'style:WeapLV+1', name: 'WeapLV+1', short: 'WeapLV+1', plus: false, group: 0, bug: 0,
  variants: [{ variant: 0, color: 1 }, { variant: 1, color: 2 }, { variant: 2, color: 3 }], shape: ROW3, compressed: ROW3, info: ['Style', 'charge', 'level +1'] }];
export const REGUPS = [1, 2, 3].map(n => ({ id: `regup:${n}`, name: `RegUP${n}`, short: `RegUP${n}`, regUp: n, plus: true, group: 0, bug: 0,
  variants: [{ variant: 0, color: 1 }], shape: ONE, compressed: ONE, info: ['Regular', 'memory', `+${n}MB`] }));
export const REG_MAX = 99;
// DarkLcns (BN3 program 50, effect 0x803CCD4: NaviStats +0x20 = 1) lets the Serenade / Bass / BassGS chips through (0x80B5A4C).
// Its part (BN3 program table 0x8039408, program 50): a program (byte 1 = 0, so it must touch the command line), one colour slot,
// colour 9 — a BN3 colour the BN6 board doesn't have, so it shows as White (app-made). Shape: the game's 5×5 compressed shape
// (pointer +0xC), centred in the 7×7 grid.
const DARK_SHAPE = (() => { const g = Array.from({ length: 7 }, () => Array(7).fill(0)); ['.....', '.##..', '..##.', '...#.', '.....'].forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') g[y + 1][x + 1] = 1; })); return g; })();
const G5 = rows => { const g = Array.from({ length: 7 }, () => Array(7).fill(0)); rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') g[y + 1][x + 1] = 1; })); return g; };
// BN3-only programs (owner, 14 Dec 2026), from BN3's program table 0x8039408 (16 bytes a program × 4 colour slots: byte 1 = 1 Plus Part,
// byte 3 the colour, +0xC the compressed 5×5 shape) and their effects (handler table 0x803C7E4, index = program − 1). Colours read with
// BN6's numbers (as WeapLV+1); BrakChrg's colour-7 slot is a BN3-only colour and is left out. Left out: Press, EngyChng, Alpha (read only
// by net-map scripts) and BlckMind (NaviStats +0x21: nothing in the code reads it).
const BN3P = [ // [name, stat comment, colours, plus, shape, info]
  ['BrakBust', [4], false, ['.....', '####.', '..##.', '..#..', '.....'], ['Buster', 'shots', 'break']],      // +6 = 1 → shot type 3 (0x80B1040)
  ['BrakChrg', [4], false, ['.....', '...#.', '..##.', '..#..', '.....'], ['Charge', 'shot', 'breaks']],   // +0xE = 1 → shot type 4 (0x80B105E)
  ['SetGreen', [6], false, ['.....', '...#.', '..##.', '..#..', '.....'], ['Start on', 'Grass', 'panels']], // +0x17 = 0x36 (0x8006C62)
  ['SetIce', [6], false, ['.....', '...#.', '..##.', '..#..', '.....'], ['Start on', 'Ice', 'panels']],     // 0x37
  ['SetLava', [6], false, ['..##.', '..##.', '..##.', '.###.', '.....'], ['Start on', 'Lava', 'panels']],  // 0x38
  ['SetSand', [6], false, ['.....', '...#.', '..##.', '..#..', '.....'], ['Start on', 'Sand', 'panels']],   // 0x3A
  ['SetMetal', [6], false, ['.....', '...#.', '..##.', '..#..', '.....'], ['Start on', 'Metal', 'panels']], // 0x35
  ['SetHoly', [6], false, ['.###.', '.###.', '.###.', '..#..', '.....'], ['Own area', 'Holy', 'panels']],   // 0x19: own area only
  ['Block', [5], false, ['.....', '.....', '..#..', '.....', '.....'], ['B+Left', '=', 'Guard']],            // +0xF = 2 → chip 0x160 C-Guard (0x80B496C)
  ['ShdwShoe', [4], false, ['.....', '..#..', '.##..', '.....', '.....'], ['Sand', 'doesn\'t', 'hold']],     // +2 = 1 → region 0x61 (0x80B04BC)
  ['FstGauge', [2], false, ['..##.', '..#..', '..#..', '..#..', '..#..'], ['Custom', 'gauge', 'fast']],     // +0x18 = 1 → gauge 0x40 a frame (0x8006D06)
  ['Reg+5', [1, 2, 3], true, ['.....', '.....', '.###.', '.....', '.....'], ['Regular', 'memory', '+5MB']], // +0x12 += 5, at most 99 (0x803CBA0)
  ['BustrMAX', [2], false, ['.....', '..#..', '.###.', '..#..', '.....'], ['Buster', 'all', 'MAX']],         // Attack to the cap, Rapid 4, Charge 4 (0x803CC38)
];
export const BN3_PARTS = BN3P.map(([name, cols, plus, rows, info]) => ({ id: `bn3:${name}`, name, short: name, plus, group: 0, bug: 0,
  variants: cols.map((color, variant) => ({ variant, color })), shape: G5(rows), compressed: G5(rows), info }));
export const DARKLCNS = [{ id: 'bn3:DarkLcns', name: 'DarkLcns', short: 'DarkLcns', plus: false, group: 0, bug: 0,
  variants: [{ variant: 0, color: 1 }], shape: DARK_SHAPE, compressed: DARK_SHAPE, info: ['Serenade', 'Bass chips', 'usable'] }];

const byId = new Map([...PROGRAMS.map(p => [p.id, p]), ...CROSSES.map(c => [c.id, c]), ...SOULS.map(c => [c.id, c]), ...STYLE_PARTS.map(c => [c.id, c]), ...BEASTS.map(c => [c.id, c]), ...CHAOS_PARTS.map(c => [c.id, c]), ...COLOR_PARTS.map(c => [c.id, c]), ...SPECIAL_PARTS.map(c => [c.id, c]), ...REGUPS.map(c => [c.id, c]), ...APP_PARTS.map(c => [c.id, c]), ...WEAPLV.map(c => [c.id, c]), ...DARKLCNS.map(c => [c.id, c]), ...BN3_PARTS.map(c => [c.id, c]), ...PATCH_PARTS.map(c => [c.id, c])]);
export const programOf = id => byId.get(id);

// The shape of an installed part: 7×7, always the game's compressed shape (owner, 30 Nov 2026: no codes to enter), turned 90° clockwise `rot` times
// (sub_813B7FC: input (r, c) → (c, 6 − r)).
export function shapeOf(part) {
  const P = byId.get(part.id);
  let s = P.compressed.map(r => r.slice());
  for (let k = 0; k < (part.rot & 3); k++) s = s.map((_, r) => s.map((_, c) => s[6 - c][r]));
  return s;
}
// Cells a part covers on the 7×7 grid, its shape centred on (x, y).
export function cellsOf(part) {
  const s = shapeOf(part), out = [];
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) if (s[r][c]) out.push([part.x + c - 3, part.y + r - 3]);
  return out;
}
export const colorOf = part => byId.get(part.id).variants.find(v => v.variant === part.variant)?.color ?? byId.get(part.id).variants[0].color;

// 7×7 grid of installed-part indexes + 1 (0 = empty).
export function gridOf(parts) {
  const g = Array.from({ length: 7 }, () => Array(7).fill(0));
  parts.forEach((p, i) => { for (const [x, y] of cellsOf(p)) if (x >= 0 && x < 7 && y >= 0 && y < 7) g[y][x] = i + 1; });
  return g;
}

// Can `part` go at its (x, y)? Every block on the board (layout ≠ 0), at least one on a usable cell (1),
// none on another part (sub_813BB00 / sub_813BB68).
export function canPlace(parts, part, layout = LAYOUTS[2], skip = -1) {
  const g = gridOf(parts.filter((_, i) => i !== skip));
  let inside = false;
  for (const [x, y] of cellsOf(part)) {
    if (x < 0 || x > 6 || y < 0 || y > 6 || !layout[y][x]) return false;
    if (layout[y][x] !== 3) inside = true;
    if (g[y][x]) return false;
  }
  return inside;
}

// The RUN check: which parts work and how many bugs of each type (0–15) the board has. `colors`: the colours to count for
// the 4-colour rule (the app's second page shares one count with the first; owner, 2 Dec 2026).
export function run(parts, layout = LAYOUTS[2], colors = new Set(parts.map(colorOf))) {
  const bugs = Array(16).fill(0), g = gridOf(parts), P = i => byId.get(parts[i].id);
  const onLine = new Set(); for (let x = 0; x < 7; x++) if (g[COMMAND_ROW][x]) onLine.add(g[COMMAND_ROW][x] - 1);
  const programs = [], plus = [];
  // command line, right to left (sub_813BC1C): programs work; Plus Parts still apply but bug
  for (let x = 6; x >= 0; x--) {
    const i = g[COMMAND_ROW][x] - 1;
    if (i < 0 || programs.includes(i) || plus.includes(i)) continue;
    if (P(i).plus) { bugs[P(i).bug]++; plus.push(i); } else programs.push(i);
  }
  // off the line (sub_813BC98): Plus Parts work, programs bug
  parts.forEach((p, i) => { if (onLine.has(i)) return; if (P(i).plus) plus.push(i); else bugs[P(i).bug]++; });
  // same colour touching (sub_813BD24 → sub_813BE38): each neighbour of the same colour adds its bug type
  parts.forEach((p, i) => {
    const seen = new Set();
    for (const [x, y] of cellsOf(p)) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || X > 6 || Y < 0 || Y > 6 || !INNER(X, Y)) continue;
      const j = g[Y][X] - 1;
      if (j < 0 || j === i || seen.has(j)) continue;
      seen.add(j);
    }
    for (const j of seen) if (colorOf(parts[j]) === colorOf(p)) bugs[P(j).bug]++;
  });
  // more than 4 colours (sub_813BEA8): 5 → type 0xB + 1, 6 → type 0xC + 2
  if (colors.size === 5) bugs[0xB]++; else if (colors.size > 5) bugs[0xC] += 2;
  // parts on the frame (sub_813C584): each adds its bug type once
  const onFrame = new Set(); for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if (layout[y][x] === 3 && g[y][x]) onFrame.add(g[y][x] - 1);
  for (const i of onFrame) bugs[P(i).bug]++;
  bugs[0] = 0; // type 0 has no effect (byte_813CC18)
  return { programs, plus, bugs, levels: bugs.map(n => Math.min(3, n)), colors: colors.size };
}

// The second page (app-made, owner, 2 Dec 2026): a second board of the same size and rules with its own command line. Both
// pages draw on the one list of parts (a part placed on either leaves it), share the 4-colour count, and their programs and
// Plus Parts apply together under the game's caps; one Cross / Soul and one Beast across both; bugs from both add up.
// Navi stats after the programs (applyNavicustPrograms_813C684). Starting values from
// initNaviStats_WithDefaultStatsMaybe_8013438: Custom 5, MegaChips 5, GigaChips 1, Regular memory 4 MB.
// A Link Navi's own abilities (owner, 5 Dec 2026): its default-stat traits (byte_80210DD) come as pre-installed programs that
// must stay on one of the two boards — they can be moved between them, not removed; missing → RUN error.
const TRAIT_PROGRAMS = { floatShoes: 'FlotShoe', airShoes: 'AirShoes', superArmor: 'SuprArmr', underShirt: 'UnderSht', bLeft: { 0x34: 'Shield' } };
export function requiredPrograms(player) {
  const L = LINK_NAVIS.value.find(L => L.name === player); if (!L) return [];
  return Object.entries(L.traits || {}).map(([k, v]) => typeof TRAIT_PROGRAMS[k] === 'string' ? TRAIT_PROGRAMS[k] : TRAIT_PROGRAMS[k]?.[v])
    .filter(Boolean).map(name => PROGRAMS.find(P => P.name === name)).filter(Boolean);
}
// Put any missing required program on a board: page 1 then page 2, command-line rows first so it runs; true if all fit.
export function installRequired(n, layout = LAYOUTS[2]) {
  n.parts2 ||= []; let ok = true;
  for (const P of requiredPrograms(n.player)) {
    if ([...n.parts, ...n.parts2].some(q => q.id === P.id)) continue;
    const rows = [COMMAND_ROW, ...[0, 1, 2, 3, 4, 5, 6].filter(y => y !== COMMAND_ROW)];
    let placed = false;
    for (const page of [n.parts, n.parts2]) { for (const y of rows) { for (let x = 0; x < 7 && !placed; x++) for (let rot = 0; rot < 4 && !placed; rot++) {
      const q = { id: P.id, variant: P.variants[0].variant, x, y, rot }; if (canPlace(page, q, layout) && cellsOf(q).every(([cx, cy]) => layout[cy][cx] !== 3)) { page.push(q); placed = true; } } if (placed) break; } if (placed) break; }
    if (!placed) ok = false;
  }
  return ok;
}
export const linkFormOk = (player, id) => !!LINK_FORMS[player]?.[id]; // the form parts a Link Navi may equip (data/link-navis.mjs)
export function stats(parts, layout = LAYOUTS[2], page2 = [], player = 'megaman') { // player: 'megaman' or 'normal' (Normal Navi)
  const colors = new Set([...parts, ...page2].map(colorOf));
  const r1 = run(parts, layout, colors), r2 = page2.length ? run(page2, layout, new Set()) : null;
  const all = [...parts, ...page2], off = parts.length; // page 2's indexes follow page 1's
  const r = r2 ? { programs: [...r1.programs, ...r2.programs.map(i => i + off)], plus: [...r1.plus, ...r2.plus.map(i => i + off)], bugs: r1.bugs.map((n, k) => n + r2.bugs[k]), colors: colors.size } : r1;
  r.levels = r.bugs.map(n => Math.min(3, n));
  const s = { attack: 0, speed: 0, charge: 0, weapLv: 1, custom: 5, mega: 5, giga: 1, reg: 4, hpPlus: 0, flags: new Set(), cross: null, bugs: r.levels, bugStop: false, run: r1, run2: r2 };
  parts = all;
  const add = (k, n, max) => { s[k] = Math.min(max, s[k] + n); };
  const fx = {
    SuprArmr: () => s.flags.add('superArmor'), Custom1: () => add('custom', 1, 8), Custom2: () => add('custom', 2, 8),
    MegFldr1: () => add('mega', 1, 10), MegFldr2: () => add('mega', 2, 10), GigFldr1: () => add('giga', 1, 10),
    FstBarr: () => s.flags.add('firstBarrier'), Shield: () => (s.bLeft = 'Shield'), Reflect: () => (s.bLeft = 'Reflect'), AntiDmg: () => (s.bLeft = 'AntiDmg'),
    FlotShoe: () => s.flags.add('floatShoes'), AirShoes: () => s.flags.add('airShoes'), UnderSht: () => s.flags.add('underShirt'),
    ChpShufl: () => s.flags.add('chipShuffle'), NumbrOpn: () => s.flags.add('numberOpen'), SneakRun: () => s.flags.add('sneakRun'),
    OilBody: () => (s.body = 'OilBody'), Fish: () => (s.body = 'Fish'), Battery: () => (s.body = 'Battery'), Jungle: () => (s.body = 'Jungle'),
    Collect: () => s.flags.add('collect'), Millions: () => s.flags.add('millions'), Humor: () => s.flags.add('humor'), Poem: () => s.flags.add('poem'),
    SlipRunr: () => s.flags.add('slipRunner'), AutoHeal: () => s.flags.add('autoHeal'),
    BustPack: () => { add('attack', 3, 4); add('speed', 3, 4); add('charge', 3, 4); },
    BodyPack: () => ['superArmor', 'floatShoes', 'airShoes', 'underShirt'].forEach(f => s.flags.add(f)),
    FldrPak1: () => { add('mega', 1, 10); add('custom', 1, 8); }, FldrPak2: () => { add('mega', 2, 10); add('custom', 2, 8); },
    BugStop: () => { s.bugStop = true; }, DarkLcns: () => s.flags.add('darkLicense'), BrakBust: () => s.flags.add('breakBuster'), BrakChrg: () => s.flags.add('breakCharge'),
    SetGreen: () => (s.setPanel = 'grass'), SetIce: () => (s.setPanel = 'ice'), SetLava: () => (s.setPanel = 'lava'), SetSand: () => (s.setPanel = 'sand'), SetMetal: () => (s.setPanel = 'metal'), SetHoly: () => (s.setPanel = 'holy'),
    Block: () => (s.bLeft = 'Block'), ShdwShoe: () => s.flags.add('shadowShoes'), FstGauge: () => s.flags.add('fastGauge'), 'Reg+5': () => add('reg', 5, REG_MAX), BustrMAX: () => { s.bustrMax = true; s.speed = 4; s.charge = 4; }, Rush: () => s.flags.add('rush'), Beat: () => s.flags.add('beat'), Tango: () => s.flags.add('tango'),
    'Attack+1': () => add('attack', 1, 9), 'WeapLV+1': () => add('weapLv', 1, 3), 'Speed+1': () => add('speed', 1, 4), 'Charge+1': () => add('charge', 1, 4),
    AttckMAX: () => (s.attack = 4), SpeedMAX: () => (s.speed = 4), ChargMAX: () => (s.charge = 4),
    'HP+50': () => (s.hpPlus += 50), 'HP+100': () => (s.hpPlus += 100), 'HP+200': () => (s.hpPlus += 200),
    RegUP1: () => add('reg', 1, REG_MAX), RegUP2: () => add('reg', 2, REG_MAX), RegUP3: () => add('reg', 3, REG_MAX),
    'HP+300': () => (s.hpPlus += 300), 'HP+400': () => (s.hpPlus += 400), 'HP+500': () => (s.hpPlus += 500),
  };
  s.patch = {}; const cardBugs = [];
  const patchFx = P => { const { kind, value } = P.patch; if (P.cardBug) cardBugs.push(P.cardBug);
    if (kind === 'bLeftChip') { s.bLeft = null; s.patch.bLeftChip = value; } else if (kind === 'chargeAdd' || kind === 'shotPanel') s.patch[kind] = value; else s.patch[kind] = value; };
  // programs on the line, right to left; of two in one nonzero group only the first applies (byte_2006DD8)
  const groups = new Set(), forms = [];
  for (const i of r.programs) {
    const P = byId.get(parts[i].id);
    if (P.cross) { forms.push(P); continue; }
    if (P.group) { if (groups.has(P.group)) continue; groups.add(P.group); }
    if (P.patch) { patchFx(P); continue; }
    fx[P.name]?.();
  }
  for (const i of r.plus) { const P = byId.get(parts[i].id); if (P.special) { if (P.special === player) s.special = P.name; continue; } if (P.form === 'beast' || P.form === 'chaos') forms.push(P); else if (P.patch) patchFx(P); else fx[P.name]?.(); }
  const f = formOf(forms); s.cross = f.form; s.chaos = !!f.chaos; s.formError = f.error ? f : null; s.player = player;
  const wrong = forms.filter(P => !linkFormOk(player, P.id) && ((player !== 'megaman' && player !== 'normal') || (P.form === 'color') !== (player === 'normal'))); // a colour program on MegaMan, a form on Normal Navi; a Link Navi takes no form part at all (owner, 5 Dec 2026)
  if (wrong.length) { s.cross = null; s.chaos = false; s.formError = { form: null, error: 'navi', parts: wrong.map(P => P.name) }; }
  const missing = requiredPrograms(player).filter(P => !all.some(q => q.id === P.id)); // a Link Navi's own programs off both boards
  if (missing.length) s.formError = { form: s.cross, error: 'required', parts: missing.map(P => P.name) };
  const B = BASS_CROSS.value[s.cross]; // the Patch Card's effects, after the programs (TREZ: Patch Cards apply after NaviCust changes)
  if (B) { s.hpPlus += B.hpPlus || 0; s.hpPct = B.hpPct || 0; for (const k of B.flags) s.flags.add(k); s.mega = Math.max(0, s.mega - B.megaMinus); }
  const SA = FORMS.value[s.cross]?.style?.ability; // a BN3 style's NaviCust-side abilities (data/rules.mjs STYLE_ABILITY): Custom +1, Mega limit +1, Hub's half HP
  s.attack = Math.min(s.attack, SA && !s.formError && SA.atkCap || 4); if (s.bustrMax) s.attack = SA && !s.formError && SA.atkCap || 4; // BustrMAX: Attack to 0x803C946's cap // Attack+1 stops at level 5; Guts Style raises it to 10 (BN3 0x803C946)
  if (SA && !s.formError) { if (SA.custom) add('custom', SA.custom, 8); if (SA.mega) add('mega', SA.mega, 10); if (SA.hpPct) s.hpPct = (s.hpPct || 0) + SA.hpPct;
    if (SA.customSet) s.custom = SA.customSet; if (SA.atkDouble) s.patch.atkDouble = SA.atkDouble; if (SA.speedFix != null) s.speed = SA.speedFix;
    if (SA.superArmor) s.flags.add('superArmor'); if (SA.bLeft) s.bLeft = SA.bLeft; } // HubStyle (BN2)
  if (s.bugStop) s.bugs = Array(16).fill(0); // BugStop: bug effects are skipped (sub_813CBCC → sub_813C490)
  for (const t of cardBugs) s.bugs[t] = Math.min(3, s.bugs[t] + 1); // a Patch Card part's own bug: one level each, past BugStop
  return s;
}
