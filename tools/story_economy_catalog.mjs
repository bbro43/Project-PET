// The Story Mode economy catalogs (Checkpoint E5, 15 Dec 2026), machine-readable, for planning a campaign's chip
// distribution, merchants and progression. Names and numbers only. Writes documentation/story/economy/:
//   chips.json            every Battle Chip the app has: class, Library section and number, every valid code, element,
//                         MB, attack, rarity, source game, whether a folder may hold it, the enemies that drop each code
//   drops.json            every enemy (virus version, boss Navi variant): its table's rewards, healthy and hurt halves,
//                         the level tiers, and the enemy's chips by busting level
//   program-advances.json every Program Advance the battle forms: its recipe, and whether the Library lists it
//   programs.json         Navi Customizer program identifiers ("<id>.<variant>") and names
//   library-rules.json    what registers in the Story Library, its sections and totals
//   schemas.json          the package records and fields for merchants, rewards, drop tables, trades and encounter drops
//   node tools/story_economy_catalog.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { ALL_CHIPS, LIB_SECTIONS } from '../src/battle/chiplist.mjs';
import { PROGRAM_ADVANCES } from '../data/rules.mjs';
import { engineCatalog } from '../src/story/catalog.mjs';
import { LIBRARY_ENTRIES, SUBCHIP_NAMES } from '../src/story/economy.mjs';
import DROPS from '../data/story/drops.mjs';

const dir = new URL('../documentation/story/economy/', import.meta.url); mkdirSync(dir, { recursive: true });
const write = (f, o) => writeFileSync(new URL(f, dir), JSON.stringify(o, null, 1) + '\n');
const GEN = 'tools/story_economy_catalog.mjs';

// Which enemies drop each chip + code, and at which busting levels (the tiers whose pair holds it).
const dropsOf = {};
const tierLevels = t => { const out = []; DROPS.levels.forEach((row, L) => { if (L && row.includes(t * 4)) out.push(L); }); return out; };
for (const [enemy, tab] of Object.entries(DROPS.enemies)) {
  const T = DROPS.tables[tab], half = DROPS.halves[tab.split(':')[0]];
  T.forEach((ri, i) => { const r = DROPS.rewards[ri]; if (r[0] === '!' || /^(z|hp)\d/.test(r)) return;
    const k = i % half, tier = k >> 1; if (tier > 4) return; // BN3's entries past the 10th are read only by the chip-search modifier
    const e = ((dropsOf[r] ||= {})[enemy] ||= { levels: new Set(), hurt: false, healthy: false });
    tierLevels(tier).forEach(L => e.levels.add(L)); if (i >= half) e.hurt = true; else e.healthy = true; });
}
const levelText = S => { const L = [...S].sort((a, b) => a - b); return L.length ? `${L[0] === 11 ? 'S' : L[0]}${L.length > 1 ? '–' + (L.at(-1) === 11 ? 'S' : L.at(-1)) : ''}` : ''; };

const folderClasses = ['standard', 'mega', 'giga'];
const chips = ALL_CHIPS.filter(c => c.name && !c.hidden && c.class !== 'secret').map(c => ({
  name: c.name, game: c.game, class: c.pa ? 'pa' : c.class, library: c.section ? { section: c.section, number: c.no } : null, folder: folderClasses.includes(c.class) && !c.pa && !!c.codes.length,
  codes: c.codes, element: c.element, mb: c.mb ?? null, attack: c.damage && c.damage < 1000 ? c.damage : null, rarity: c.rarity ?? null,
  ...(c.darkOnly ? { darkOnly: true } : {}),
  drops: Object.fromEntries(c.codes.map(code => [code, Object.entries(dropsOf[`${c.name} ${code}`] || {}).map(([enemy, e]) => `${enemy} (Lv ${levelText(e.levels)}${e.hurt && !e.healthy ? ', hurt' : ''})`)]).filter(([, l]) => l.length)),
}));
write('chips.json', { generatedBy: GEN, note: 'Every Battle Chip the app has. "folder": a folder may hold it (Program Advances are formed, not held). Valid chip + code pairs are name + each of "codes"; a package names them "<Name> <Code>". "drops": enemies whose original table gives that code, with the busting levels (S = 11) that reach it; "hurt" = only at or below 3/8 of max HP.',
  counts: { chips: chips.length, folder: chips.filter(c => c.folder).length, pairs: chips.filter(c => c.folder).reduce((a, c) => a + c.codes.length, 0), droppable: chips.filter(c => Object.keys(c.drops).length).length }, chips });

const half = t => DROPS.halves[t.split(':')[0]];
write('drops.json', { generatedBy: GEN, source: 'data/story/drops.mjs (tools/extract_drops.py, tools/build_drops.mjs)',
  rule: 'One enemy is picked from every enemy in the battle. MegaMan above 3/8 of max HP: "healthy", otherwise "hurt". levels[busting level] (S = 11) lists the tier picked for each random 0–15; tier t gives entry 2t or 2t + 1 of the half, 50 / 50. "!" rewards give nothing (see drop-coverage.md).',
  levels: DROPS.levels.map(r => r.map(v => v / 4)),
  enemies: Object.fromEntries(Object.entries(DROPS.enemies).map(([e, t]) => { const T = DROPS.tables[t].map(i => DROPS.rewards[i]), h = half(t); return [e, { table: t, healthy: T.slice(0, h), hurt: T.slice(h, 2 * h) }]; })) });

const paSet = new Set(LIBRARY_ENTRIES.pa);
write('program-advances.json', { generatedBy: GEN, note: 'Program Advances the battle forms (data/rules.mjs). "codes": n of the chip with consecutive codes (or *); "chips": these chips in this order. A PA joins the Story Library the first time it forms in battle.',
  advances: PROGRAM_ADVANCES.map(([name, kind, n, list, only]) => ({ name, kind, count: n, chips: list, ...(only ? { only } : {}), library: paSet.has(name) })),
  libraryOnly: LIBRARY_ENTRIES.pa.filter(n => !PROGRAM_ADVANCES.some(p => p[0] === n)) });

const C = engineCatalog();
write('programs.json', { generatedBy: GEN, note: 'Navi Customizer program identifiers for rewards, shops and trades ("<id>.<variant>").', programs: Object.fromEntries([...C.programs].sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }))), subchips: SUBCHIP_NAMES });

write('library-rules.json', { generatedBy: GEN, sections: Object.fromEntries(LIB_SECTIONS.map(s => [s, LIBRARY_ENTRIES[s].length])),
  registers: ['New Game: every chip and code of the starter folder', 'battle rewards (guaranteed and drops)', 'merchant purchases', 'trades', 'grant commands (story rewards)', 'Program Advances: the first time one forms in battle', 'Mystery Data: through grants until story Mystery Data runs (kind.mystery, reserved)'],
  rules: ['A chip entry is discovered when any code of it is obtained; every code is recorded.', 'Discoveries are permanent: selling, trading or losing the chips leaves them.', 'Completion per section = discovered entries / entries; overall the same across all four sections.', 'Undiscovered entries show as "--------".', 'Nothing obtained is put into a folder; a folder may hold no more copies of a chip + code than the slot owns.', 'The sandbox Library (outside Story Mode) lists everything, unchanged.'] });

const cond = { $ref: '#/condition' }, grant = { type: 'object', properties: { chips: { type: 'object', additionalProperties: { type: 'integer', minimum: 1 }, description: '"<Name> <Code>": count' }, zenny: { type: 'integer', minimum: 1 }, hp: { type: 'integer', minimum: 1, description: 'current HP restored (battle rewards)' }, subchips: { type: 'object', additionalProperties: { type: 'integer' }, description: `${SUBCHIP_NAMES.join(', ')}` }, programs: { type: 'object', additionalProperties: { type: 'integer' }, description: 'programs.json identifiers' }, items: { type: 'object', additionalProperties: { type: 'integer' } } } };
write('schemas.json', { generatedBy: GEN, note: 'Package records and fields for the chip economy (documentation/story/PACKAGE_SPEC.md section "Chip economy"). JSON Schema, draft 2020-12 style.',
  reward: { folder: 'rewards/', kind: 'reward', ...grant, properties: { claim: { type: 'string', description: 'given once per claim ID, ever; defaults to the record id' }, ...grant.properties } },
  dropTable: { folder: 'rewards/', kind: 'dropTable', type: 'object', required: ['entries'], properties: { entries: { type: 'array', items: { type: 'object', required: ['reward'], properties: { reward: { type: 'string', description: '"<Name> <Code>", "z<Zenny>" or "hp<HP>"' }, weight: { type: 'number', exclusiveMinimum: 0, default: 1 }, minLevel: { type: 'integer', minimum: 1, maximum: 11 }, maxLevel: { type: 'integer', minimum: 1, maximum: 11 }, hurt: { type: 'boolean', description: 'only when MegaMan is at or below 3/8 HP (true) or above it (false)' } } } } } },
  encounterDrops: { field: 'encounter.drops', oneOf: [{ const: 'rom', description: 'default: the enemies\' own tables' }, { const: 'none', description: 'no ordinary reward (tutorials, story battles)' }, { type: 'object', properties: { table: { type: 'string', description: 'a dropTable id' }, mode: { enum: ['replace', 'add'], default: 'replace' }, withReward: { type: 'boolean', description: 'also roll ordinary drops in the battle that gives the guaranteed reward' } } }] },
  shop: { folder: 'shops/', kind: 'shop', type: 'object', required: ['stock'], properties: { name: { type: 'string' }, greeting: { description: 'dialogue id or pages' }, mugshot: { type: 'string', description: 'rom:bn6/mugshot/<n>' }, stock: { type: 'array', items: { type: 'object', description: 'exactly one of chip, subchip, program, item', properties: { chip: { type: 'string' }, subchip: { enum: SUBCHIP_NAMES }, program: { type: 'string' }, item: { type: 'string' }, price: { type: 'integer', minimum: 0 }, stock: { type: 'integer', minimum: 1, description: 'per save slot; leave out for unlimited' }, when: cond } } } } },
  commands: { shop: { shop: 'shop id', note: 'opens the merchant; the event waits until it closes' }, trade: { trade: { id: 'trade id', give: { chips: '{ "<Name> <Code>": n }', zenny: 'n' }, get: 'a reward id or a grant (no claim)', repeat: 'false by default: once per save' } } },
  conditions: { trade: 'a trade id: true once that trade is done', chip: '"<Name> <Code>": the slot owns at least one' },
  condition: { description: 'see PACKAGE_SPEC.md section 6' } });
console.log('written', ['chips', 'drops', 'program-advances', 'programs', 'library-rules', 'schemas'].join(', '), '| chips', chips.length);
