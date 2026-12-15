// The names a Story Mode package can use from the engine (documentation/story/engine-catalog.json): story engine
// version and capabilities, built-in characters, virus families and their versions, boss Navis and their variants,
// folder chips, NaviCust program keys, battle fields, and the songs and sounds the app already plays. Names only.
//   node tools/story_engine_catalog.mjs > documentation/story/engine-catalog.json
import { engineCatalog } from '../src/story/catalog.mjs';
import { ENGINE_API, CAPABILITIES, FEATURE_LABELS } from '../src/story/package.mjs';
import { ACTORS } from '../data/story/actors.mjs';
import { virusName, naviVariants } from '../src/battle/engine.mjs';
import { UI_SOUND } from '../data/sounds.mjs';
import { LOCATIONS } from '../data/story/locations.mjs';
import { SUBCHIP_NAMES } from '../src/story/economy.mjs';
const C = engineCatalog();
const out = {
  generatedBy: 'tools/story_engine_catalog.mjs', engine: ENGINE_API,
  capabilities: { runs: [...CAPABILITIES].sort(), notYet: Object.keys(FEATURE_LABELS).filter(k => !CAPABILITIES.has(k)).sort().map(k => `${k} — ${FEATURE_LABELS[k]}`) },
  actors: Object.fromEntries(Object.entries(ACTORS).map(([id, A]) => [`app:actor/${id.slice(6)}`, { name: A.name, sets: Object.fromEntries(Object.entries(A.sets).map(([k, v]) => [k, v.standIn ? `stand-in: ${v.standIn}` : `rom:${v.game}/npc/${v.npc}`])), face: A.face ? `rom:${A.face.game}/mugshot/${A.face.id}` : null }])),
  viruses: Object.fromEntries(C.families.map(f => [`app:virus/${f}`, Array.from({ length: C.virusVersions[f] }, (_, v) => `${v}: ${virusName(f, v)}`)])),
  navis: Object.fromEntries(Object.keys(C.navis).map(n => [`app:navi/${n}`, naviVariants(n).map((v, i) => `${i}: ${v.name}`)])),
  places: { note: 'Human World places for an area\'s "location" (documentation/story/locations.json has every version, its size and why it was chosen).', ...Object.fromEntries(Object.entries(LOCATIONS).map(([id, P]) => [id, `${P.name} — ${P.map}`])) },
  humanMaps: 'Any rom:<game>/human/<group>/<map> of BN1–BN6 (documentation/story/<game>-human-maps.json).',
  fields: C.fields,
  economy: { note: 'Story Mode chip economy (Checkpoints E1–E5). Machine-readable detail in documentation/story/economy/: chips.json (every chip, codes, class, Library number, drop sources), drops.json (every enemy\'s original table), program-advances.json, programs.json, library-rules.json, schemas.json (shop, reward, dropTable, encounter drops, trade). Coverage of the drop tables: documentation/story/drop-coverage.md.',
    records: ['reward', 'dropTable', 'shop'], commands: ['grant', 'shop', 'trade'], conditions: ['chip', 'claim', 'trade', 'zenny'], encounterDrops: ['rom (default)', 'none', '{ table, mode: replace | add, withReward }'], subchips: SUBCHIP_NAMES },
  chips: [...C.chips].sort(),
  programs: Object.fromEntries([...C.programs].sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }))),
  songs: { note: 'BN6 song numbers the app already plays; any rom:bn6/song/<n> from the ROM song table works. Each human map lists its own song in bn6-human-maps.json.',
    'rom:bn6/song/3': 'Central Town', 'rom:bn6/song/4': "Lan's house", 'rom:bn6/song/5': 'Cyber Academy / classroom', 'rom:bn6/song/19': 'the Net (Central Area)', 'rom:bn6/song/21': 'virus battle', 'rom:bn6/song/22': 'boss battle', 'rom:bn6/song/25': 'battle won', 'rom:bn6/song/26': 'battle lost', 'rom:bn6/song/36': 'ACDC Town' },
  sounds: { note: 'BN6 sound numbers the app already plays; others from the ROM sound table work.', 'rom:bn6/sound/119': 'jack in', 'rom:bn6/sound/117': 'jack out',
    ...Object.fromEntries(Object.entries(UI_SOUND).map(([k, v]) => [`rom:bn6/sound/${v}`, k])) },
};
console.log(JSON.stringify(out, null, 1));
