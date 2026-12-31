// Chip Folder AUTO BUILD (src/battle/autofolder.mjs, app-made): always a legal folder that suits the Navi and his parts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { autoFolder, folderTheme } from '../src/battle/autofolder.mjs';
import { PACK, copyLimit, folderRule, FOLDER_SIZE, TAG_MEMORY, createFolderUI } from '../src/ui/folder.mjs';
import { CHIP_DATA, chipBehaviour, createBattle, chipSupport } from '../src/battle/engine.mjs';
import { FORMS, NN_COLORS } from '../data/rules.mjs';
import { LINK_NAVIS } from '../data/link-navis.mjs';

const STATS = { attack: 0, speed: 0, charge: 0, custom: 5, mega: 5, giga: 1, reg: 4, flags: new Set(), cross: null };
const build = (stats = {}, player = 'megaman', more = {}) => autoFolder({ stats: { ...STATS, ...stats }, player, pack: PACK, copyLimit, rounds: 1, ...more });
function legal(r, st = STATS) {
  assert.ok(r.ok); assert.equal(r.chips.length, FOLDER_SIZE);
  const F = []; for (const c of r.chips) { assert.equal(folderRule(F, c, -1, { mega: st.mega, giga: st.giga }), null, c.join(' ')); F.push(c); assert.ok(CHIP_DATA[c[0]].codes.includes(c[1])); assert.ok(chipBehaviour(c[0]), `${c[0]} works`); assert.ok(!CHIP_DATA[c[0]].darkOnly); }
  assert.ok(r.reg != null && CHIP_DATA[r.chips[r.reg][0]].mb <= st.reg, 'a Regular that fits the memory');
  if (r.tag) { assert.ok(!r.tag.includes(r.reg)); assert.ok(r.tag.reduce((t, i) => t + CHIP_DATA[r.chips[i][0]].mb, 0) <= TAG_MEMORY); }
}
test('every form and every Navi gets a legal folder of working chips', () => {
  for (const f of Object.keys(FORMS.value)) legal(build({ cross: f }));
  for (const L of LINK_NAVIS.value) legal(build({}, L.name));
  for (const c of Object.keys(NN_COLORS.value)) legal(build({ cross: c }, 'normal'));
});
test('the folder follows the form: its element or chip kind fills at least half of it', () => {
  for (const [f, icon] of [['HeatCross', 'fire'], ['ElecCross', 'elec'], ['SpoutCross', 'aqua'], ['TomahawkCross', 'wood'], ['SlashCross', 'sword'], ['ProtoSoul', 'sword'], ['EraseCross', 'cursor'], ['HeatGuts', 'fire']]) {
    const r = build({ cross: f }, 'megaman', { rounds: 3 }), n = r.chips.filter(([c]) => CHIP_DATA[c].icon === icon || CHIP_DATA[c].element === icon).length;
    assert.equal(r.theme, icon); assert.ok(n >= 15, `${f}: ${n} ${icon}`);
  }
  assert.ok(build({}, 'Roll', { rounds: 3 }).chips.filter(([c]) => /^Recov/.test(c)).length >= 3, 'Roll heals');
});
test('the Customizer parts count: MegaChip / GigaChip caps and Regular memory', () => {
  for (const st of [{ mega: 0, giga: 0 }, { mega: 9, giga: 3, reg: 50, custom: 10 }]) legal(build(st), { ...STATS, ...st });
  const none = build({ mega: 0, giga: 0 }); assert.equal(none.mega + none.giga, 0);
  const big = build({ reg: 50 }, 'megaman', { rounds: 3 }); assert.ok(CHIP_DATA[big.chips[big.reg][0]].mb > 4);
});
test('a form that failed to fit is not built for', () => assert.equal(folderTheme({ ...STATS, cross: 'HeatCross', formError: { error: 'side' } }).theme, null));
test('chipSupport reads the battle\'s own rules', () => {
  const s = f => createBattle({ navi: { ...STATS, cross: f } });
  assert.equal(chipSupport(s('HeatCross'), 'FireBrn1').bonus, 50); assert.equal(chipSupport(s('HeatCross'), 'Cannon').bonus, 0);
  assert.equal(chipSupport(s('SpoutCross'), 'WideSht').double, true);
});
test('the same press gives the same folder, the next press another', () => {
  assert.deepEqual(build().chips, build().chips); assert.notDeepEqual(build().chips, build({}, 'megaman', { seed: 2 }).chips);
});
test('Story Mode: only owned copies; too few chips is said, not built', () => {
  const owned = { 'Cannon A': 5, 'Sword S': 4, 'MiniBomb B': 5, 'Vulcan1 *': 4, 'AirShot *': 5, 'Recov10 *': 5, 'AreaGrab *': 3, 'WideSwrd S': 2 }, pack = PACK.filter(c => owned[c.join(' ')]);
  const r = build({}, 'megaman', { owned, pack }); assert.ok(r.ok); const n = {}; for (const c of r.chips) { const k = c.join(' '); n[k] = (n[k] || 0) + 1; assert.ok(n[k] <= owned[k], k); }
  const few = build({}, 'megaman', { owned: { 'Cannon A': 3 }, pack: [['Cannon', 'A']] }); assert.equal(few.ok, false); assert.equal(few.chips.length, 3);
});
test('CHIP FOLDER: nothing changes until it is done; Start is AUTO there and still SORT in FOLDER EDIT', () => {
  const folders = { equipped: 0, folders: [{ name: 'Mine', chips: Array(30).fill(['Cannon', 'A']) }, null, null] };
  const ui = createFolderUI({ getBank: () => null, folders, onExit() {}, limits: () => STATS }); ui.input('start');
  assert.equal(folders.folders[0].chips[0][0], 'Cannon'); assert.equal(ui.view, 'folders'); ui.input('b'); ui.input('a'); assert.equal(ui.view, 'folders', 'keys wait for it');
});
