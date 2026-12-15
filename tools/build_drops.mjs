// Builds data/story/drops.mjs and the coverage report (documentation/story/drop-coverage.md, drop-coverage.json) from
// documentation/story/drops-raw.json (tools/extract_drops.py, read from the BN3–BN6 ROMs).
//
// Each enemy the app has is matched to its own game's table: the game it comes from in the app (newest game first, the
// owner's rule) — a BN6 Mettaur uses BN6's table, a BN5-only virus BN5's, BN3's BN3's. Version: Falzar, Team ProtoMan,
// Red Sun and Blue (the versions the merged net reads); where the other version's table differs it is reported.
// Every chip reward is named by its own game's chip name list and matched to the app's chip of that name (or the chip
// the app's chip extractors list as the same chip). A reward the app can't give — a chip it doesn't have, a code its chip
// lacks, the games' fourth reward kind (BN6 BugFrags) — is kept as unavailable: it gives nothing, it is never swapped for
// another reward, and the report lists it.
// Usage: node tools/build_drops.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { ALL_CHIPS } from '../src/battle/chiplist.mjs';
import { PLAYABLE_FAMILIES } from '../src/battle/viruses.mjs';
import { PLAYABLE_NAVIS } from '../src/battle/navis.mjs';
import { BN123_VIRUS_FAMILIES } from '../src/battle/viruses123.mjs';
import { BN5_SPRITE } from '../src/battle/navis5.mjs';
import { BN4_SPRITE } from '../src/battle/navis4.mjs';
import { BN3_SPRITE } from '../src/battle/navis3.mjs';
import { BN2_SPRITE } from '../src/battle/navis2.mjs';
import { BN1_SPRITE } from '../src/battle/navis1.mjs';
import BN6 from '../data/bn6-viruses.mjs';
import BN5V from '../data/bn5-viruses.mjs';
import BN4V from '../data/bn4-viruses.mjs';
import BN123V from '../data/bn123-viruses.mjs';
import BN5N from '../data/bn5-navis.mjs';
import BN4N from '../data/bn4-navis.mjs';
import BN3N from '../data/bn3-navis.mjs';

const root = new URL('..', import.meta.url);
const RAW = JSON.parse(readFileSync(new URL('documentation/story/drops-raw.json', root)));
const CODES = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ*'];
const PRIMARY = { bn6: 'bn6f', bn5: 'bn5tp', bn4: 'bn4rs', bn3: 'bn3b' }, OTHER = { bn6: 'bn6g', bn5: 'bn5tc', bn4: 'bn4bm', bn3: 'bn3w' };

// BN1–3 virus families: (game, first enemy ID, count), as tools/extract_bn123_viruses.py reads them.
const fam123 = {};
for (const m of readFileSync(new URL('tools/extract_bn123_viruses.py', root), 'utf8').matchAll(/'(\w+)': \('(bn\d)', (\d+), (\d+)\)/g)) fam123[m[1]] = { game: m[2], first: +m[3], n: +m[4] };

// Chips: the app's chips by name; the older games' chips the app keeps under another name (tools/extract_bn5_chips.py
// RENAMES, tools/extract_bn4_chips.py SAME: the same chip, the app's name first in each value).
const byName = new Map();
for (const c of ALL_CHIPS) if (c.name && !c.hidden && ['standard', 'mega', 'giga'].includes(c.class) && !byName.has(c.name)) byName.set(c.name, c);
const alias = { 'Attck+10': 'Atk+10', 'Attck+30': 'Atk+30' };
const same4 = readFileSync(new URL('tools/extract_bn4_chips.py', root), 'utf8').match(/SAME = \{([\s\S]*?)\n\}/)[1];
for (const m of same4.matchAll(/'([^']+)': '([^' (]+)/g)) if (m[1] !== m[2]) alias[m[1]] = m[2];

const rewards = [], rIndex = new Map();
const R = s => { if (!rIndex.has(s)) { rIndex.set(s, rewards.length); rewards.push(s); } return rIndex.get(s); };
const problems = new Map(); // reward text → why it can't be given
function decode(game, v) {
  const kind = v >> 14;
  if (kind === 1) return `z${v & 0x3FFF}`;
  if (kind === 2) return `hp${v & 0x3FFF}`;
  if (kind === 3) { const t = `!${game.slice(0, 3)} kind3 ${v & 0x3FFF}`; problems.set(t, game.startsWith('bn6') ? 'BugFrags (the app has none)' : 'the game\'s fourth reward kind (not decoded)'); return t; }
  const id = v & 0x1FF, code = (v >> 9) & 31, own = RAW.games[game].chipNames[id] || `#${id}`;
  const name = byName.has(own) ? own : alias[own] && byName.has(alias[own]) ? alias[own] : null;
  const c = CODES[code] ?? '?';
  if (!name) { const t = `!${game.slice(0, 3)} ${own} ${c}`; problems.set(t, `${game.slice(0, 3).toUpperCase()} chip ${own} (ID ${id}) isn't a chip the app has`); return t; }
  if (!byName.get(name).codes.includes(c)) { const t = `!${game.slice(0, 3)} ${name} ${c}`; problems.set(t, `${name} has no code ${c} in the app (its codes: ${byName.get(name).codes.join(' ')})`); return t; }
  return `${name} ${c}`;
}

// Each app enemy → [game, enemy ID].
const ENEMIES = {}, missing = {};
const idx = (g, key) => RAW.games[PRIMARY[g]].enemies?.[key];
for (const f of PLAYABLE_FAMILIES) {
  let src = null, n = 0;
  if (BN123_VIRUS_FAMILIES.includes(f)) { const F = fam123[f]; n = BN123V.families[f].variants.length; if (F?.game === 'bn3') src = v => ['bn3', F.first + v]; else { missing[f] = `${(F?.game || 'BN1–2').toUpperCase()} virus: its game's reward table isn't decoded`; continue; } }
  else if (f === 'Mettaur4') { n = 6; src = v => ['bn4', BN4V.families.Mettaur.enemy + v]; }
  else if (BN6.families[f]) { n = 6; src = v => ['bn6', idx('bn6', `0:${BN6.families[f].ai}:${v}`)]; }
  else if (BN5V.families[f] && !BN5V.families[f].shared) { n = 6; src = v => ['bn5', idx('bn5', `0:${BN5V.families[f].ai}:${v}`)]; }
  else if (BN4V.families[f]) { n = 6; src = v => ['bn4', BN4V.families[f].enemy + v]; }
  if (!src) { missing[f] = 'no source game found'; continue; }
  for (let v = 0; v < n; v++) ENEMIES[`${f}/${v}`] = src(v);
}
for (const N of PLAYABLE_NAVIS) {
  let src = null, n = 0;
  if (BN5_SPRITE[N]) { const D = BN5N.navis[N]; n = D.variants.length; src = v => ['bn5', idx('bn5', `1:${D.ai}:${v}`) ?? D.enemy + v]; }
  else if (BN4_SPRITE[N]) { const D = BN4N.navis[N]; n = D.variants.length; src = v => ['bn4', D.enemy + v]; }
  else if (BN3_SPRITE[N]) { const D = BN3N.navis[N]; n = D.variants.length; src = v => ['bn3', D.enemy + v]; }
  else if (BN2_SPRITE[N] || BN1_SPRITE[N]) { missing[`navi:${N}`] = `${BN2_SPRITE[N] ? 'BN2' : 'BN1'} Navi: its game's reward table isn't decoded`; continue; }
  else if (BN6.navis[N]) { n = BN6.navis[N].variants.length; src = v => ['bn6', idx('bn6', `1:${BN6.navis[N].ai}:${v}`)]; }
  if (!src) { missing[`navi:${N}`] = 'no source game found'; continue; }
  for (let v = 0; v < n; v++) ENEMIES[`navi:${N}/${v}`] = src(v);
}

const tables = {}, enemies = {}, report = { complete: [], partial: [], missing: [], versionDiffers: [] };
for (const [key, [g, id]] of Object.entries(ENEMIES)) {
  const game = PRIMARY[g], raw = RAW.games[game]?.rows?.[id];
  if (id == null || !raw) { missing[key] = `${g.toUpperCase()} enemy ID not found`; continue; }
  const t = `${game}:${id}`;
  if (!tables[t]) tables[t] = raw.map(v => R(decode(game, v)));
  enemies[key] = t;
  const bad = [...new Set(tables[t].map(i => rewards[i]).filter(s => s.startsWith('!')))];
  (bad.length ? report.partial : report.complete).push(bad.length ? { enemy: key, table: t, unavailable: bad } : { enemy: key, table: t });
  const o = RAW.games[OTHER[g]]?.rows?.[id];
  if (o && o.join() !== raw.join()) report.versionDiffers.push({ enemy: key, table: t, other: OTHER[g], differs: raw.map((v, i) => v === o[i] ? null : [i, decode(game, v), decode(OTHER[g], o[i])]).filter(Boolean) });
}
report.missing = Object.entries(missing).map(([enemy, why]) => ({ enemy, why }));

// Chips no decoded table can give (folder chips only: standard, Mega, Giga).
const dropped = new Set(); for (const T of Object.values(tables)) for (const i of T) { const s = rewards[i]; if (!s.startsWith('!') && !/^(z|hp)\d/.test(s)) dropped.add(s.slice(0, s.lastIndexOf(' '))); }
const undroppable = [...byName.values()].filter(c => c.codes.length && c.library !== 0 && !dropped.has(c.name)).map(c => `${c.name} (${c.game}, ${c.class})`);
const halves = Object.fromEntries(Object.entries(RAW.games).map(([g, G]) => [g, G.half]));

const out = { source: 'documentation/story/drops-raw.json (tools/extract_drops.py, BN3–BN6 ROMs) via tools/build_drops.mjs', levels: RAW.games.bn6f.levelRows, halves, rewards, tables, enemies };
writeFileSync(new URL('data/story/drops.mjs', root), `// Generated by tools/build_drops.mjs — do not edit by hand. Enemy reward tables of BN3–BN6, read from the ROMs (numbers and names).\n// rewards: "<Chip> <Code>", "z<Zenny>", "hp<HP>", or "!<why>" (unavailable: gives nothing). tables: "<game>:<enemy ID>" → reward indexes,\n// two halves (MegaMan's HP above 3/8 of max, then at or below). enemies: "<Family>/<version>" or "navi:<Navi>/<variant>" → table.\nexport default ${JSON.stringify(out)};\n`);
const cov = { ...report, unavailableRewards: [...problems].map(([reward, why]) => ({ reward, why })), undroppableChips: undroppable, counts: { complete: report.complete.length, partial: report.partial.length, missing: report.missing.length, tables: Object.keys(tables).length, rewards: rewards.length } };
writeFileSync(new URL('documentation/story/drop-coverage.json', root), JSON.stringify(cov, null, 1) + '\n');
const md = [
  '# Enemy drop tables: coverage', '', `Generated by tools/build_drops.mjs from the ROMs (tools/extract_drops.py). ${cov.counts.complete} enemy versions have a complete original table, ${cov.counts.partial} a table with rewards the app can't give, ${cov.counts.missing} no decoded table.`, '',
  '## How a reward is picked (BN3–BN6, the games\' own code)', '', '- One enemy is picked at random from every enemy that entered the battle (duplicates count). Its table is read.', '- MegaMan\'s HP above 3/8 of max uses the first half, otherwise the second (the second swaps most Zenny for HP).', '- The busting level (S = 11) and a random number 0–15 pick a tier in the level table; a random bit picks one reward of the tier\'s pair.', '- A reward is a chip and code, Zenny or HP. BN6\'s fourth kind is BugFrags (the app has none).', '',
  '## Missing tables', '', ...report.missing.map(m => `- ${m.enemy}: ${m.why}`), '',
  '## Partially usable tables (rewards that give nothing)', '', ...report.partial.map(p => `- ${p.enemy} (${p.table}): ${p.unavailable.join('; ')}`), '',
  '## Unavailable rewards', '', ...cov.unavailableRewards.map(u => `- \`${u.reward}\`: ${u.why}`), '',
  '## Version differences (the other version\'s table; the app uses Falzar, Team ProtoMan, Red Sun, Blue)', '', ...report.versionDiffers.map(d => `- ${d.enemy}: ${d.differs.map(([i, a, b]) => `#${i} ${a} → ${d.other} ${b}`).join(', ')}`), '',
  `## Folder chips no decoded table gives (${undroppable.length})`, '', undroppable.join(', '), ''];
writeFileSync(new URL('documentation/story/drop-coverage.md', root), md.join('\n'));
console.log(cov.counts, 'unavailable kinds', cov.unavailableRewards.length, 'undroppable', undroppable.length);
