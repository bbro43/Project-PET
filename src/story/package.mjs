// Story Mode campaign packages (Checkpoint D1, 15 Dec 2026; documentation/story/PACKAGE_SPEC.md). A package is a ZIP of
// declarative JSON (plus optional PNG pictures) that the player imports; the public app holds only the engine. Nothing in a
// package is ever executed: no JavaScript, HTML, SVG or expressions — every behaviour is one of the engine's named commands
// and conditions, checked here before anything is installed.
//   readPackageZip(bytes)      → { files: Map(path → bytes), errors }   (safe unzip: paths, sizes, types, bombs)
//   parsePackage(files)        → { manifest, campaign, records: { kind: { id: record } }, errors }
//   validatePackage(P, catalog)→ { errors, warnings }   (schema, references, engine version, dependencies)
//   compilePackage(P)          → the engine's content { scenario, areas, devices, nets, actors, meta }
//   migrateSave(S, P)          → declarative save migration to the package's saveSchema
import { OPS, FUTURE_OPS } from './script.mjs';
import { LOCATIONS } from '../../data/story/locations.mjs';

import { POSE_NAMES, POSES_1_14, POSES_1_20 } from './poses.mjs';
import { FX_NAMES, VANISH } from './fx.mjs';
import { HIT_KINDS, BAR_COLORS } from '../battle/storylayers.mjs';
import { DOORS } from './elevators.mjs';
import { LINK_NAVIS } from '../../data/link-navis.mjs';
import { FILM_NAMES } from './films.mjs';
import { FILMS2 } from './films2.mjs';
const FILMS_1_20 = Object.keys(FILMS2);
export const CINE_OPS = ['camera', 'actorMove', 'playerMove', 'anim', 'lock', 'tint', 'scene', 'insert', 'show', 'choice', 'fx', 'shake', 'flash', 'vanish']; // engine 1.3 cinematics (src/story/cine.mjs)
export const MENU_ITEMS = ['folder', 'library', 'status', 'navicust', 'save', 'email']; // the Story START menu's working items (F4)
export const ENGINE_API = '1.20.0';
export const GUEST_NAVIS = LINK_NAVIS.value.map(L => L.name); // engine 1.18: every playable Navi can be a temporary one
// engine 1.18: a phase of an encounter is an encounter of its own: the shared fields, then the phase's
export const phaseOf = (X, i) => { const { phases, results, reward, drops, retry, objective, ...base } = X, { then, bossHp, ...own } = phases[i], last = i === phases.length - 1; return { ...base, ...own, ...(last ? { reward, drops: drops ?? own.drops } : { drops: 'none', spare: own.spare ?? ((own.kind ?? X.kind) === 'navi' ? true : undefined) }), ...(objective && own.objective == null ? { objective } : {}) }; };
import { SUBCHIP_NAMES } from './economy.mjs';
import { sharedMap } from './net.mjs';
export const PKG_FORMAT = 'pet.story.package', PKG_FORMAT_VERSION = 1;
export const SOURCE_BACKUP_MSG = 'This is the editable source backup of a campaign, not an installable package. Choose the runtime package instead: the ZIP named <campaign>-<version>.zip, without "-source".';
export const LIMITS = { zipBytes: 16 << 20, files: 2000, totalBytes: 32 << 20, jsonBytes: 1 << 20, pngBytes: 2 << 20, pngSide: 1024, pathChars: 200, depth: 6 };

// Folders and the record kinds each may hold. Kinds marked reserved are validated for shape but not run by engine 1.0.
export const FOLDERS = {
  chapters: ['chapter'], events: ['event'], cutscenes: ['cutscene'], dialogue: ['dialogue'], characters: ['character'],
  maps: ['area', 'net', 'device'], placements: ['placement', 'mystery'], encounters: ['encounter'], objectives: ['objective'],
  rewards: ['reward', 'dropTable'], flags: ['flag'], shops: ['shop'], quests: ['quest'], transformations: ['transformation'],
  gates: ['gate'], guests: ['guest'], migrations: ['migration'], assets: ['asset'], elevators: ['elevator'],
};
export const RESERVED_KINDS = ['quest', 'transformation', 'gate', 'mystery', 'asset'];
// Capabilities (owner, 15 Dec 2026): a package that needs anything the engine doesn't run is refused at import with a
// message naming it — it never plays with default rules in its place. The validator works out what a package needs from
// its content; a package may also list features in manifest.features. CAPABILITIES is what engine ENGINE_API runs.
export const CAPABILITIES = new Set(['battle.hand', 'battle.carry', 'battle.passive', 'battle.outcome.attacks', 'net.lanes', 'asset.colors', 'asset.oldNpc', 'cmd.navipose20', 'cmd.film20', 'field.partnerAwayEvent', 'cond.equipped', 'net.exact', 'cmd.moveFast', 'cmd.elevator', 'battle.move', 'battle.shieldReplace', 'battle.outcome.strike', 'guest.charge', 'battle.phases', 'battle.steady', 'battle.layers', 'battle.cueFoe', 'battle.synchroStart', 'battle.retryHere', 'battle.music', 'battle.outcome.survive', 'battle.outcome.damage', 'guest.navi', 'guest.human', 'guest.stats', 'guest.rules', 'cmd.fx', 'cmd.navipose', 'cmd.moveFree', 'cmd.phase', 'field.partnerAway', 'placement.mirror', 'battle.outcome.volleys', 'battle.outcome.half', 'battle.emotion', 'battle.foresight', 'battle.spare', 'net.gates', 'net.onLink', 'field.naviEventMaps', 'cmd.film', 'area.train', 'placement.look', 'battle.outcome.rescue', 'battle.outcome.defend', 'battle.foe', 'guest.partner', 'cmd.poses', 'exit.reasons', 'field.naviEvent', 'asset.naviFace', 'cmd.jackInOperator', 'placement.hold', 'area.effectMusic', 'area.effects', 'net.hideNpcs', 'field.rJackIn', 'field.partnerHint', 'pet.mail', 'cmd.askDefault', 'net.jackOutWhen', 'cond.bought', 'asset.romObject', 'net.random', 'cmd.transferBack', 'placement.still', 'battle.friendly', 'battle.cues', 'battle.tips', 'asset.png', 'cmd.cinematics', 'cmd.actorMove', 'cmd.playerMove', 'cmd.camera', 'cmd.lock', 'cmd.choice', 'area.spots', 'area.tint', 'placement.props', 'npc.talkWhen', 'cmd.menu', 'cmd.title', 'start.fromBlack', 'story.core', 'cmd.ask', 'cmd.call', 'cmd.chapter', 'exit.when', 'battle.virus', 'battle.navi', 'battle.noCustom', 'battle.noChips', 'battle.retryKeep', 'battle.fullHp', 'battle.reward', 'kind.shop', 'cmd.shop', 'cmd.trade', 'battle.drops', 'battle.outcome.exchange', 'battle.display', 'kind.guest', 'cmd.guest', 'battle.guest', 'battle.outcome.counter', 'battle.outcome.scripted', 'battle.control']);
export const FEATURE_LABELS = {
  'battle.tips': 'battle tips', 'asset.face': 'package portraits', 'cmd.cinematics': 'cutscene commands (camera, actor moves, tints, scenes, inserts, choices)', 'area.spots': 'inspectable spots', 'area.tint': 'area tints', 'placement.props': 'props (solid, prompts, poses)',
  'npc.talkWhen': 'NPC lines that follow the story', 'cmd.menu': 'START-menu items the story opens', 'cmd.title': 'chapter titles', 'start.fromBlack': 'opening from black',
  'kind.shop': 'shops', 'kind.quest': 'side quests', 'kind.transformation': 'story transformations', 'kind.gate': 'passcode gates', 'kind.guest': 'temporary Navis', 'kind.mystery': 'story Mystery Data', 'kind.asset': 'package pictures',
  'cmd.actorMove': 'moving characters', 'cmd.playerMove': 'moving Lan in a cutscene', 'cmd.camera': 'camera moves', 'cmd.guest': 'temporary Navis', 'cmd.restrict': 'area restrictions', 'cmd.passcode': 'passcodes', 'cmd.transform': 'story transformations', 'cmd.lock': 'input locks', 'cmd.choice': 'multiple-choice questions',
  'battle.outcome.exchange': 'battles that stop at the first exchange', 'battle.outcome.counter': 'battles that stop after the counter to the first hit', 'battle.outcome.scripted': 'battles with a scripted result', 'battle.control': 'battles the player watches', 'battle.display': 'story names for a Navi', 'battle.outcome.survive': 'survive-the-timer battles', 'battle.outcome.surviveUntil': 'survive-until battles', 'battle.outcome.damage': 'damage-target battles', 'battle.outcome.protect': 'protect battles', 'battle.outcome.escape': 'escape battles', 'battle.outcome.scripted': 'scripted-loss battles', 'battle.outcome.multiPhase': 'multi-phase battles', 'battle.outcome.witnessed': 'watched battles',
  'cmd.film20': 'the Volume 2 films', 'cmd.moveFast': 'very fast moves', 'net.exact': 'a Net on exactly the map it names', 'field.partnerAwayEvent': 'a scene after looking at the empty PET', 'cond.equipped': 'conditions on installed programs', 'battle.hand': 'a folder that always offers a way to the foe', 'battle.carry': 'chips and helpers kept from one phase to the next', 'battle.passive': 'practice targets', 'battle.outcome.attacks': 'battles won by standing through a boss\'s attacks', 'net.lanes': 'danger lanes on a Net', 'asset.colors': 'characters in their own colours', 'asset.oldNpc': 'BN1 and BN2 map characters', 'cmd.navipose20': 'the Navis\' further poses',
  'cmd.elevator': 'elevators', 'battle.move': 'a faster step for one battle', 'battle.shieldReplace': 'a shield in place of the boss\'s own aura', 'battle.outcome.strike': 'battles settled by one kind of hit', 'guest.charge': 'a temporary Navi\'s charge strength for one battle',
  'battle.phases': 'battles in several phases', 'battle.steady': 'a boss who doesn\'t flinch', 'battle.layers': 'shields, further HP bars, invulnerability and finishing attacks', 'battle.cueFoe': 'mid-battle changes to the foe', 'battle.synchroStart': 'battles that start in Full Synchro', 'battle.retryHere': 'losses that leave the player where he stands', 'guest.navi': 'any playable Navi as a temporary Navi', 'guest.human': 'a person walking the Net', 'guest.stats': 'a temporary Navi\'s own strength', 'guest.rules': 'what a temporary Navi may do (menu, jack-out)', 'cmd.fx': 'field effects (explosions, slashes, sparks, shakes, flashes, vanishing)', 'cmd.navipose': 'the Navis\' own poses', 'cmd.moveFree': 'free and fast scripted movement', 'cmd.phase': 'setting an encounter\'s phase', 'field.partnerAway': 'the player\'s Navi being away',
  'placement.mirror': 'mirrored object props', 'battle.outcome.volleys': 'battles won by stopping volleys', 'battle.outcome.half': 'rounds that end at a share of the boss\'s HP', 'battle.emotion': 'battles fought in Full Synchro', 'battle.foresight': 'attacks shown before they land', 'battle.spare': 'a boss who is beaten, not deleted',
  'net.gates': 'story gateways between Nets', 'net.onLink': 'events on walking into a Net', 'field.naviEventMaps': 'a Navi event across several Nets', 'cmd.film': 'full-screen films', 'area.train': 'the train rooms', 'placement.look': 'characters who look around', 'battle.outcome.rescue': 'rescue battles', 'battle.outcome.defend': 'battles won by holding out', 'battle.foe': 'a boss with the story\'s own strength', 'guest.partner': 'a partner Navi (GutsMan) as a temporary Navi',
  'cmd.poses': 'named poses (face-down, on the knees)', 'exit.reasons': 'closed doors whose line follows the story', 'field.naviEvent': 'events that keep a temporary Navi connected', 'asset.naviFace': 'Normal Navi portraits in the speaker\'s own colors',
  'cmd.jackInOperator': 'jack-ins made by someone other than Lan', 'battle.guest': 'battles with a temporary Navi', 'battle.cues': 'mid-battle dialogue, partner assists and scripted ends', 'placement.still': 'props that never turn toward Lan', 'placement.hold': 'object props at rest on their first frame until an event plays them', 'net.random': 'random virus battles while exploring a Net', 'cond.bought': 'conditions on a merchant\'s sales', 'cmd.askDefault': 'questions whose cursor starts on No', 'area.effectMusic': 'conditional area music', 'area.effects': 'conditional area looks (a backdrop colour, a veil) and props drawn behind the map or above everyone', 'net.hideNpcs': 'the map\'s own Net NPCs standing down where the story stages its own', 'field.rJackIn': 'R jacks in at the device Lan faces', 'field.partnerHint': 'L asks the partner for a reminder', 'pet.mail': 'mail read from the PET', 'net.jackOutWhen': 'a Net\'s jack-out block that holds only while its condition does', 'cmd.transferBack': 'cutaways that return Lan to where he stood', 'battle.friendly': 'friendly matches (no damage kept, no result screen)', 'battle.music': 'battle music choice', 'battle.panels': 'custom battle panels', 'battle.objects': 'battle objects', 'npc.move': 'walking NPCs', 'asset.png': 'package pictures', 'asset.romObject': 'game object sprites as props (lifts and bounces)', 'expansion.unlock': 'expansion unlock conditions',
  'battle.noCustom': 'battles without the Custom Screen', 'battle.noChips': 'battles without chips',
  'cmd.shop': 'shops', 'cmd.trade': 'chip trades', 'battle.drops': 'battle drop settings',
};
const ID = /^[a-z0-9]+([._-][a-z0-9]+)*$/, FLAG = /^[A-Z][A-Z0-9_]{0,47}$/, SEG = /^[a-z0-9][a-z0-9._-]{0,63}$/;

// ---------- versions ----------
export function parseVer(v) { const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(v)); return m ? m.slice(1).map(Number) : null; }
export const cmpVer = (a, b) => { a = parseVer(a); b = parseVer(b); for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
// A range: space-separated comparators (>=1.2.0 <2.0.0), an exact version, or ^1.2.0 (same major, at least 1.2.0).
export function satisfies(ver, range) {
  if (!parseVer(ver)) return false;
  for (const c of String(range).trim().split(/\s+/)) {
    const m = /^(\^|>=|<=|>|<|=)?(\d+\.\d+\.\d+)$/.exec(c); if (!m) return false;
    const d = cmpVer(ver, m[2]), op = m[1] || '=';
    const ok = op === '^' ? d >= 0 && parseVer(ver)[0] === parseVer(m[2])[0] : op === '>=' ? d >= 0 : op === '<=' ? d <= 0 : op === '>' ? d > 0 : op === '<' ? d < 0 : d === 0;
    if (!ok) return false;
  }
  return true;
}
export const validRange = r => typeof r === 'string' && String(r).trim().split(/\s+/).every(c => /^(\^|>=|<=|>|<|=)?\d+\.\d+\.\d+$/.test(c));

// ---------- safe unzip ----------
// Every entry is checked from the central directory before any data is inflated: path shape, type, count, declared sizes,
// encryption, symlinks, ZIP64. Inflation stops the moment an entry passes its declared size or the package its total.
export function checkPath(p) {
  if (p.length > LIMITS.pathChars) return 'path too long';
  if (p.includes('\\') || p.startsWith('/') || /^[a-z]:/i.test(p) || p.includes('\0')) return 'unsafe path';
  const segs = p.replace(/\/$/, '').split('/');
  if (segs.length > LIMITS.depth) return 'path too deep';
  for (const s of segs) if (s === '.' || s === '..' || !SEG.test(s)) return `bad path segment "${s}"`;
  return null;
}
const IGNORED = p => /^__MACOSX\//.test(p) || /(^|\/)\.DS_Store$/.test(p) || /(^|\/)Thumbs\.db$/i.test(p);
export const fileType = p => /\.json$/.test(p) ? 'json' : /^assets\/.+\.png$/.test(p) ? 'png' : /^[a-z0-9._-]+\.(md|txt)$/.test(p) ? 'doc' : null;

export async function readPackageZip(bytes) {
  const errors = [], files = new Map(), fail = e => ({ files: new Map(), errors: [...errors, e] });
  if (!(bytes instanceof Uint8Array)) return fail('not a file');
  if (bytes.length > LIMITS.zipBytes) return fail(`package is larger than ${LIMITS.zipBytes >> 20} MB`);
  const V = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1; for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (V.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) return fail('not a ZIP file');
  const count = V.getUint16(eocd + 10, true), dirAt = V.getUint32(eocd + 16, true);
  if (count === 0xFFFF || dirAt === 0xFFFFFFFF) return fail('ZIP64 archives are not supported');
  if (count > LIMITS.files) return fail(`more than ${LIMITS.files} files`);
  const entries = []; let p = dirAt, total = 0;
  { // the editable source backup (tools/pack_story.mjs --source-zip writes pet-source.json into it) is not a package
    let q = dirAt; for (let n = 0; n < count && q + 46 <= bytes.length && V.getUint32(q, true) === 0x02014b50; n++) {
      const nl = V.getUint16(q + 28, true), nm = new TextDecoder().decode(bytes.subarray(q + 46, q + 46 + nl));
      if (/^([^/]+\/)?pet-source\.json$/.test(nm)) return fail(SOURCE_BACKUP_MSG);
      q += 46 + nl + V.getUint16(q + 30, true) + V.getUint16(q + 32, true);
    }
  }
  for (let n = 0; n < count; n++) {
    if (p + 46 > bytes.length || V.getUint32(p, true) !== 0x02014b50) return fail('damaged ZIP directory');
    const flags = V.getUint16(p + 8, true), method = V.getUint16(p + 10, true), csize = V.getUint32(p + 20, true), size = V.getUint32(p + 24, true);
    const nl = V.getUint16(p + 28, true), xl = V.getUint16(p + 30, true), cl = V.getUint16(p + 32, true), attr = V.getUint32(p + 38, true), local = V.getUint32(p + 42, true);
    const raw = bytes.subarray(p + 46, p + 46 + nl), name = new TextDecoder('utf-8', { fatal: false }).decode(raw); p += 46 + nl + xl + cl;
    if (raw.some(b => b > 0x7E || b < 0x20)) { errors.push(`${JSON.stringify(name)}: file names must be plain lowercase ASCII`); continue; }
    if (IGNORED(name)) continue;
    if (name.endsWith('/')) { const e = checkPath(name); if (e) errors.push(`${name}: ${e}`); continue; } // a folder entry
    const e = checkPath(name); if (e) { errors.push(`${name}: ${e}`); continue; }
    if (flags & 1) { errors.push(`${name}: encrypted entries are not allowed`); continue; }
    if (((attr >>> 16) & 0xF000) === 0xA000) { errors.push(`${name}: symbolic links are not allowed`); continue; }
    if (method !== 0 && method !== 8) { errors.push(`${name}: unsupported compression ${method}`); continue; }
    const t = fileType(name); if (!t) { errors.push(`${name}: file type not allowed (packages hold .json, assets/*.png and root .md/.txt only)`); continue; }
    const cap = t === 'json' ? LIMITS.jsonBytes : t === 'png' ? LIMITS.pngBytes : LIMITS.jsonBytes;
    if (size > cap) { errors.push(`${name}: ${size} bytes is over the ${cap >> 10} KB limit`); continue; }
    total += size; if (total > LIMITS.totalBytes) return fail(`unpacked size over ${LIMITS.totalBytes >> 20} MB`);
    if (files.has(name) || entries.some(x => x.name.toLowerCase() === name.toLowerCase())) { errors.push(`${name}: duplicate entry`); continue; }
    entries.push({ name, method, csize, size, local, t });
  }
  if (errors.length) return { files: new Map(), errors };
  for (const E of entries) {
    if (E.local + 30 > bytes.length || V.getUint32(E.local, true) !== 0x04034b50) return fail(`${E.name}: damaged entry`);
    const start = E.local + 30 + V.getUint16(E.local + 26, true) + V.getUint16(E.local + 28, true);
    if (start + E.csize > bytes.length) return fail(`${E.name}: damaged entry`);
    const data = bytes.subarray(start, start + E.csize);
    let out;
    if (E.method === 0) out = data.slice();
    else { try { out = await inflateCapped(data, E.size); } catch (x) { return fail(`${E.name}: ${x.message}`); } }
    if (out.length !== E.size) return fail(`${E.name}: size differs from the directory`);
    files.set(E.name, out);
  }
  // A ZIP made by zipping the folder itself has one wrapping folder: accept it when the manifest sits inside it.
  if (!files.has('manifest.json')) {
    const tops = new Set([...files.keys()].map(k => k.split('/')[0]));
    if (tops.size === 1) { const top = [...tops][0]; if (files.has(top + '/manifest.json')) { const F = new Map(); for (const [k, v] of files) F.set(k.slice(top.length + 1), v); return { files: F, errors: [] }; } }
  }
  return { files, errors: [] };
}
async function inflateCapped(data, cap) {
  const r = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > cap) { r.cancel(); throw new Error('unpacks past its declared size'); } parts.push(value); }
  const out = new Uint8Array(n); let o = 0; for (const q of parts) { out.set(q, o); o += q.length; } return out;
}
export async function sha256(bytes) { const h = await crypto.subtle.digest('SHA-256', bytes); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }

// ---------- parse ----------
export async function parsePackage(files) {
  const errors = [], records = {}, owner = {}, json = p => { try { const t = new TextDecoder('utf-8', { fatal: true }).decode(files.get(p)).replace(/^﻿/, ''); return JSON.parse(t); } catch (x) { errors.push(`${p}: not valid JSON (${x.message.split('\n')[0]})`); return null; } };
  const manifest = files.has('manifest.json') ? json('manifest.json') : (errors.push('manifest.json missing'), null);
  const campaign = files.has('campaign.json') ? json('campaign.json') : null;
  if (manifest && !manifest.files) errors.push('manifest.json: files (the checksum list) is missing — this is not a built package. Build it with tools/pack_story.mjs, or choose the runtime package rather than the source backup.');
  if (manifest?.files) { // integrity (not authorship: anyone can rebuild a package with matching checksums): every file listed, every listed file present and matching
    for (const [p, h] of Object.entries(manifest.files)) { if (!files.has(p)) errors.push(`manifest.files: ${p} missing from the package`); else if (await sha256(files.get(p)) !== h) errors.push(`${p}: checksum differs from manifest.files`); }
    for (const p of files.keys()) if (p !== 'manifest.json' && fileType(p) !== 'doc' && !(p in manifest.files)) errors.push(`${p}: not listed in manifest.files`);
  }
  for (const [p, b] of files) {
    if (p === 'manifest.json' || p === 'campaign.json' || fileType(p) === 'doc') continue;
    const top = p.split('/')[0];
    if (fileType(p) === 'png') { if (!(b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47)) errors.push(`${p}: not a PNG`); else { const w = new DataView(b.buffer, b.byteOffset).getUint32(16), h = new DataView(b.buffer, b.byteOffset).getUint32(20); if (w > LIMITS.pngSide || h > LIMITS.pngSide) errors.push(`${p}: ${w}×${h} is over ${LIMITS.pngSide}×${LIMITS.pngSide}`); } continue; }
    if (!FOLDERS[top] || !p.includes('/')) { errors.push(`${p}: JSON files go in one of the package folders (${Object.keys(FOLDERS).join(', ')})`); continue; }
    const F = json(p); if (!F) continue;
    if (!F || typeof F !== 'object' || typeof F.kind !== 'string' || !F.items || typeof F.items !== 'object') { errors.push(`${p}: a content file is { "kind": …, "items": { id: record } }`); continue; }
    if (!FOLDERS[top].includes(F.kind)) { errors.push(`${p}: kind "${F.kind}" doesn't belong in ${top}/ (${FOLDERS[top].join(', ')})`); continue; }
    const R = records[F.kind] ||= {};
    for (const [id, rec] of Object.entries(F.items)) {
      if (F.kind === 'flag' ? !FLAG.test(id) : !ID.test(id) || id.length > 64) { errors.push(`${p}: id "${id}" is not a valid ${F.kind === 'flag' ? 'flag name (UPPER_SNAKE)' : 'id (lowercase, digits, . _ -)'}`); continue; }
      const key = F.kind === 'flag' ? 'flag:' + id : id;
      if (owner[key]) { errors.push(`${p}: id "${id}" is already used in ${owner[key]}`); continue; }
      if (!rec || typeof rec !== 'object' || Array.isArray(rec)) { errors.push(`${p}: ${id} must be an object`); continue; }
      owner[key] = p; R[id] = { ...rec, $file: p };
    }
  }
  return { manifest, campaign, records, files, errors };
}

// ---------- references ----------
// app: refs name engine content; rom: refs name decoded ROM content; bare IDs name this package's records.
export function parseRef(r) {
  if (typeof r !== 'string') return null;
  let m = /^app:actor\/([a-z0-9]+)$/.exec(r); if (m) return { kind: 'appActor', id: 'actor.' + m[1] };
  m = /^app:navi\/normal\/(null|heat|aqua|elec|wood)$/.exec(r); if (m) return { kind: 'naviFace', color: m[1] }; // Normal Navi's portrait in a colour program's colours (engine 1.13)
  m = /^app:(virus|navi|program|field|chip)\/(.+)$/.exec(r); if (m) return { kind: 'app' + m[1][0].toUpperCase() + m[1].slice(1), id: m[2] };
  m = /^rom:(bn[1-6])\/(human|net)\/(\d+)\/(\d+)$/.exec(r); if (m) return { kind: m[2] === 'human' ? 'romHuman' : 'romNet', game: m[1], group: +m[3], map: +m[4] };
  m = /^rom:(bn[1-6])\/(npc|mugshot|song|sound)\/(\d+|0x[0-9a-f]+)$/i.exec(r); if (m) return { kind: 'rom' + m[2][0].toUpperCase() + m[2].slice(1).toLowerCase(), game: m[1], n: Number(m[3]) };
  m = /^rom:(bn[1-6])\/obj\/(\d+)\/(\d+|0x[0-9a-f]+)$/i.exec(r); if (m) return { kind: 'romObj', game: m[1], cat: +m[2], n: Number(m[3]) }; // a map object sprite (category, id) as a still or animated prop (engine 1.4)
  m = /^app:train\/(car1|car2|cab)$/.exec(r); if (m) return { kind: 'romHuman', game: 'train', group: m[1] === 'cab' ? 1 : 0, map: m[1] === 'car2' ? 2 : m[1] === 'car1' ? 1 : 0 }; // the app's own subway rooms (engine 1.15, src/story/train.mjs)
  m = /^pkg:(assets\/.+\.png)$/.exec(r); if (m) return { kind: 'pkg', path: m[1] };
  return null;
}
const num = k => /^0x[0-9a-f]+$/i.test(k) ? parseInt(k, 16) : /^\d+$/.test(k) ? +k : NaN;

// ---------- validate ----------
// catalog: what the engine and the player's ROMs offer — { families: [...], navis: { name: variantCount }, chips: Set('Name Code'),
// fields: [...], programs: Set?, humanMaps: Set('g/m')?, romGames: [...]? }. Missing parts skip those checks.
export function validatePackage(P, catalog = {}) {
  const errors = [...P.errors], warnings = [], M = P.manifest || {}, C = P.campaign, R = P.records, K = k => R[k] || {};
  const err = (w, t) => errors.push(`${w}: ${t}`), warn = (w, t) => warnings.push(`${w}: ${t}`);
  const needs = new Map(), need = (cap, where) => { if (!needs.has(cap)) needs.set(cap, where); };
  const caps = catalog.capabilities || CAPABILITIES;
  for (const f of M.features || []) need(f, 'manifest.json features');
  if (M.unlock) need('expansion.unlock', 'manifest.json unlock');
  // manifest
  if (M.format !== PKG_FORMAT) err('manifest.json', `format must be "${PKG_FORMAT}"`);
  if (M.formatVersion !== PKG_FORMAT_VERSION) err('manifest.json', `formatVersion ${M.formatVersion} is not supported (this app reads ${PKG_FORMAT_VERSION})`);
  if (!ID.test(M.id || '')) err('manifest.json', 'id is missing or not a valid id');
  if (!['campaign', 'expansion'].includes(M.type)) err('manifest.json', 'type must be "campaign" or "expansion"');
  if (!M.title) err('manifest.json', 'title is missing');
  if (!parseVer(M.version)) err('manifest.json', 'version must be MAJOR.MINOR.PATCH');
  if (!validRange(M.engine)) err('manifest.json', 'engine must be a version range such as ">=1.0.0 <2.0.0"');
  else if (!satisfies(ENGINE_API, M.engine)) err('manifest.json', `needs story engine ${M.engine}; this app has ${ENGINE_API}`);
  if (!Number.isInteger(M.saveSchema) || M.saveSchema < 1) err('manifest.json', 'saveSchema must be a whole number from 1');
  for (const g of M.requires?.roms || []) if (catalog.romGames && !catalog.romGames.includes(g)) warn('manifest.json', `needs a ${g.toUpperCase()} ROM, which isn't imported`);
  for (const D of M.dependencies || []) { if (!ID.test(D.id || '') || !validRange(D.version)) err('manifest.json', `dependency ${JSON.stringify(D)} needs an id and a version range`); else if (catalog.installed) { const I = catalog.installed[D.id]; if (!I) err('manifest.json', `needs package ${D.id} ${D.version}, which isn't installed`); else if (!satisfies(I, D.version)) err('manifest.json', `needs ${D.id} ${D.version}; ${I} is installed`); } }
  if (M.type === 'expansion' && !(M.dependencies || []).length) warn('manifest.json', 'an expansion usually depends on its main campaign');
  if (!C) { err('campaign.json', 'missing'); return { errors, warnings }; }
  // campaign
  if (C.id !== M.id) err('campaign.json', 'id must equal the manifest id');
  const isRec = (k, id) => !!K(k)[id], flagOk = f => !!K('flag')[f];
  const spawnsOf = A => ({ ...(LOCATIONS[A?.location]?.spawns || {}), ...(A?.spawns || {}) }); // a place's door arrivals ("from:<place>") plus the package's own
  if (!isRec('area', C.start?.area)) err('campaign.json', `start.area ${C.start?.area} unknown`);
  else if (C.start?.spawn && !spawnsOf(K('area')[C.start.area])[C.start.spawn]) err('campaign.json', `start.spawn ${C.start.spawn} unknown in ${C.start.area}`);
  if (C.start?.objective && !isRec('objective', C.start.objective)) err('campaign.json', `start.objective ${C.start.objective} unknown`);
  if (C.start?.chapter && !isRec('chapter', C.start.chapter)) err('campaign.json', `start.chapter ${C.start.chapter} unknown`);
  if (C.start?.fromBlack != null && typeof C.start.fromBlack !== 'boolean') err('campaign.json', 'start.fromBlack is true or false');
  if (C.start?.menuLocked != null && (!Array.isArray(C.start.menuLocked) || C.start.menuLocked.some(n => !MENU_ITEMS.includes(n)))) err('campaign.json', `start.menuLocked lists START-menu items: ${MENU_ITEMS.join(', ')}`);
  if (C.start?.fromBlack) need('start.fromBlack', 'campaign.json');
  if (C.start?.fromBlack && !C.start.event) err('campaign.json', 'start.fromBlack needs a start.event that fades in');
  if (C.start?.event && !isRec('event', C.start.event) && !isRec('cutscene', C.start.event)) err('campaign.json', `start.event ${C.start.event} unknown`);
  const NG = C.newGame || {};
  if (NG.folder && NG.folder !== 'default') { if (!Array.isArray(NG.folder) || NG.folder.length !== 30) err('campaign.json', 'newGame.folder must be "default" or 30 chips'); else for (const c of NG.folder) chipOk(c, 'campaign.json newGame.folder'); }
  for (const v of C.volumes || []) for (const ch of v.chapters || []) if (!isRec('chapter', ch)) err('campaign.json', `volume ${v.id}: chapter ${ch} unknown`);
  function chipOk(key, where) { if (typeof key !== 'string' || !/^\S+ [A-Z*]$/.test(key)) err(where, `chip "${key}" must be "<Name> <Code>"`); else if (catalog.chips && !catalog.chips.has(key)) err(where, `chip "${key}" isn't a chip and code the app has`); }
  // conditions
  const condOk = (c, where) => {
    if (c == null) return;
    if (typeof c !== 'object' || Array.isArray(c)) return err(where, `condition ${JSON.stringify(c)} must be an object`);
    const keys = Object.keys(c); if (keys.length !== 1) return err(where, `condition ${JSON.stringify(c)} must have exactly one test`);
    const [k] = keys, v = c[k];
    if (k === 'all' || k === 'any') { if (!Array.isArray(v)) err(where, `${k} needs a list`); else v.forEach(x => condOk(x, where)); }
    else if (k === 'not') condOk(v, where);
    else if (k === 'flag' || k === 'notFlag') { if (!flagOk(v)) err(where, `flag ${v} isn't declared in flags/`); }
    else if (k === 'objective') { if (v !== null && !isRec('objective', v)) err(where, `objective ${v} unknown`); }
    else if (k === 'looking') { need('placement.look', where); if (!v || !isRec('placement', v.actor) || !Array.isArray(v.dirs) || !v.dirs.length || !v.dirs.every(d => Number.isInteger(d) && d >= 0 && d <= 7)) err(where, 'looking is { "actor": placement, "dirs": [0–7, …] }'); }
    else if (k === 'area') { if (!isRec('area', v) && !isRec('net', v)) err(where, `area ${v} unknown`); }
    else if (k === 'encounter') { if (!isRec('encounter', v)) err(where, `encounter ${v} unknown`); }
    else if (k === 'claim') { if (!isRec('reward', v) && !claims.has(v)) warn(where, `claim ${v} isn't a reward id or an inline grant's claim`); }
    else if (k === 'chip') chipOk(v, where);
    else if (k === 'equipped') { need('cond.equipped', where); if (catalog.programs && !catalog.programs.has(v)) err(where, `program ${v} unknown`); }
    else if (k === 'trade') { if (!ID.test(v || '')) err(where, `trade ${v} must be a trade id`); }
    else if (k === 'bought') { need('cond.bought', where); if (!isRec('shop', v)) err(where, `bought ${v} isn't a shop id`); }
    else if (k === 'chapter') { if (!isRec('chapter', v)) err(where, `chapter ${v} unknown`); }
    else if (k === 'folderReady') { if (typeof v !== 'boolean') err(where, 'folderReady is true or false'); }
    else if (k === 'guest') { if (v !== null && !isRec('guest', v)) err(where, `guest ${v} unknown (an id or null)`); }
    else if (k === 'item' || k === 'keyItem') { if (typeof v !== 'string') err(where, `${k} needs an item id`); }
    else if (k === 'zenny') { if (!Number.isInteger(v?.min)) err(where, 'zenny needs { "min": n }'); }
    else if (k === 'karma') { if (!['good', 'neutral', 'slight', 'evil'].includes(v) && !Number.isInteger(v?.min) && !Number.isInteger(v?.max)) err(where, 'karma is "good" | "neutral" | "slight" | "evil" or { min, max }'); }
    else err(where, `unknown condition "${k}"`);
  };
  for (const R0 of C.continue || []) { condOk(R0.when, 'campaign.json continue'); if (!isRec('event', R0.event)) err('campaign.json', `continue: event ${R0.event} unknown`); }
  // events and dialogue
  const claims = new Map(); for (const id of Object.keys(K('reward'))) claims.set(K('reward')[id].claim || id, 'rewards/' + id);
  const pagesOk = (pages, where) => {
    if (!Array.isArray(pages) || !pages.length || !pages.every(p => Array.isArray(p) && p.length >= 1 && p.length <= 3 && p.every(l => typeof l === 'string'))) return err(where, 'text is a list of pages, each 1–3 lines of text');
    for (const p of pages) for (const l of p) if (l.length > 28) warn(where, `line "${l}" is ${l.length} characters (28 fit beside a portrait)`);
  };
  const isColor = c => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c);
  const actorRef = (a, where) => { if (a === 'player') return; if (typeof a !== 'string' || !isRec('placement', a)) err(where, `actor ${a} isn't a placement (or "player")`); };
  const linesOk = (L, where, max = 3) => { if (!Array.isArray(L) || !L.length || L.length > max || L.some(l => typeof l !== 'string' || l.length > 28)) err(where, `lines: 1–${max} strings of at most 28 characters`); };
  const pathOk = (P, where) => { if (!Array.isArray(P) || !P.length || P.length > 64) return err(where, 'path: 1–64 entries'); P.forEach((p, i) => { if (Array.isArray(p) ? !(p.length === 2 && Number.isInteger(p[0]) && p[0] >= 0 && p[0] <= 7 && Number.isInteger(p[1]) && p[1] >= 1 && p[1] <= 600) : !(p && Number.isFinite(p.x) && Number.isFinite(p.y) && (p.z == null || (Number.isFinite(p.z) && p.z >= 0 && p.z <= 96)))) err(where, `path[${i}] is [dir 0–7, frames 1–600] or { x, y, z? 0–96 }`); }); };
  function cineOk(k, v, where) {
    const o = v && typeof v === 'object' ? v : null, fr = n => n == null || (Number.isInteger(n) && n >= 0 && n <= 1200);
    if (k === 'camera') { if (!o || !(o.to === 'player' || (o.to && (o.to.actor ? (actorRef(o.to.actor, where), true) : Number.isFinite(o.to.x) && Number.isFinite(o.to.y)))) || !fr(o.frames)) err(where, 'camera is { "to": { x, y } | "player" | { "actor" }, "frames": 0–1200, "wait"? }'); }
    else if (k === 'actorMove' || k === 'playerMove') { if (!o) return err(where, `${k} needs an object`); if (k === 'actorMove') actorRef(o.actor, where); pathOk(o.path, where); if (o.speed != null && !['walk', 'run', 'skate'].includes(o.speed) && !(Number.isFinite(o.speed) && o.speed >= 0.25 && o.speed <= 400)) err(where, 'speed is walk, run, skate or 0.25–400 units a frame'); if (o.speed > 8) need('cmd.moveFast', where); // 1.20: above 8, a dash or a cut to a new mark
      if (o.speed === 'skate' || o.free != null || o.gait != null || o.pose != null || o.trail != null) { need('cmd.moveFree', where); if (['free', 'trail'].some(q => o[q] != null && typeof o[q] !== 'boolean')) err(where, 'free and trail are true or false'); if (o.gait != null && !['stand', 'walk', 'run'].includes(o.gait)) err(where, 'gait is stand | walk | run'); if (o.pose != null && !POSE_NAMES.includes(o.pose)) err(where, `pose is ${POSE_NAMES.join(' | ')}`); if ((o.gait != null || o.pose != null) && typeof o.speed !== 'number') err(where, 'gait and pose go with a numeric speed'); } if (o.face != null && !(Number.isInteger(o.face) && o.face >= 0 && o.face <= 7)) err(where, 'face is 0–7'); }
    else if (k === 'anim') { if (!o) return err(where, 'anim needs an object'); actorRef(o.actor ?? 'player', where); if (POSE_NAMES.includes(o.anim)) need(POSES_1_14.includes(o.anim) ? 'cmd.poses' : POSES_1_20.includes(o.anim) ? 'cmd.navipose20' : 'cmd.navipose', where); else if (!(['stand', 'walk', 'run', 'jackIn'].includes(o.anim) || (Number.isInteger(o.anim) && o.anim >= 0 && o.anim < 64))) err(where, 'anim is stand | walk | run | jackIn | prone | kneel | a sequence 0–63'); if (o.dir != null && !(Number.isInteger(o.dir) && o.dir >= 0 && o.dir <= 7)) err(where, 'dir is 0–7'); }
    else if (k === 'fx') { need('cmd.fx', where); if (!o || !FX_NAMES.includes(o.id)) return err(where, `fx id is ${FX_NAMES.join(' | ')}`); if (o.actor != null) actorRef(o.actor, where); else if (!(Number.isFinite(o.at?.x) && Number.isFinite(o.at?.y))) err(where, 'fx needs an actor or at: { x, y, z? }'); if (o.lift != null && !(o.lift >= -32 && o.lift <= 96)) err(where, 'fx lift is -32–96'); }
    else if (k === 'shake') { need('cmd.fx', where); if (!o || !(Number.isInteger(o.frames) && o.frames >= 1 && o.frames <= 600) || (o.power != null && !(o.power >= 1 && o.power <= 8))) err(where, 'shake is { "frames": 1–600, "power"?: 1–8, "wait"? }'); }
    else if (k === 'flash') { need('cmd.fx', where); if (!o || (o.color != null && !isColor(o.color)) || (o.frames != null && !(Number.isInteger(o.frames) && o.frames >= 6 && o.frames <= 120))) err(where, 'flash is { "color"?: "#rrggbb", "frames"?: 6–120, "wait"? }'); }
    else if (k === 'vanish') { need('cmd.fx', where); if (!o) return err(where, 'vanish is { "actor", "style", "appear"? }'); actorRef(o.actor ?? 'player', where); if (o.style != null && !(o.style in VANISH)) err(where, `vanish style is ${Object.keys(VANISH).join(' | ')}`); if (o.appear != null && typeof o.appear !== 'boolean') err(where, 'appear is true or false'); }
    else if (k === 'lock') { if (!o || typeof o.input !== 'boolean') err(where, 'lock is { "input": true | false }'); }
    else if (k === 'tint') { if (v !== null && (!o || (o.color != null && !isColor(o.color)) || (o.alpha != null && !(o.alpha >= 0 && o.alpha <= 1)) || !fr(o.frames))) err(where, 'tint is { "color": "#rrggbb", "alpha": 0–1, "frames"? } or null'); }
    else if (k === 'scene') { if (v !== null) { if (!o) return err(where, 'scene is an object or null'); if (o.color != null && !isColor(o.color)) err(where, 'scene color is #rrggbb'); if (o.image != null) { const r = parseRef(o.image); if (r?.kind !== 'pkg' || !P.files?.has(r.path)) err(where, `scene image ${o.image} isn't a package picture (pkg:assets/….png)`); else need('asset.png', where); } if (o.lines != null) linesOk(o.lines, where); faceOk(o.face, where); } }
    else if (k === 'insert') { if (!o) return err(where, 'insert needs an object'); linesOk(o.lines, where); if (o.style && !['screen', 'pet', 'notice'].includes(o.style)) err(where, 'insert style is screen | pet | notice'); if (!fr(o.frames)) err(where, 'insert frames 0–1200 (none: until A)'); }
    else if (k === 'show') { if (!o || typeof o.visible !== 'boolean') return err(where, 'show is { "actor", "visible": true | false }'); actorRef(o.actor, where); }
    else if (k === 'choice') { if (!o || !Array.isArray(o.options) || o.options.length < 2 || o.options.length > 4) return err(where, 'choice is { "ask": pages | dialogue, "options": 2–4 × { "label", "do" } }'); o.options.forEach((x, i) => { if (!x || typeof x.label !== 'string' || x.label.length > 14) err(where, `option ${i}: label up to 14 characters`); }); if (typeof o.ask === 'string' && !isRec('dialogue', o.ask)) err(where, `ask ${o.ask} unknown`); }
  }
  const faceOk = (f, where) => { if (f == null) return; const r = parseRef(f); if (typeof f === 'string' && isRec('character', f)) return; if (r?.kind === 'naviFace') { need('asset.naviFace', where); return; } if (!r || !['appActor', 'romMugshot', 'pkg'].includes(r.kind)) err(where, `face ${f} must be a character id, app:actor/…, rom:bn6/mugshot/n or pkg:assets/….png`); else if (r.kind === 'pkg') { need('asset.face', where); if (!P.files.has(r.path)) err(where, `${r.path} isn't in the package`); } }; // package portraits: reserved (scene pictures run, engine 1.3)
  for (const [id, D] of Object.entries(K('dialogue'))) { pagesOk(D.pages, `dialogue ${id}`); faceOk(D.face, `dialogue ${id}`); if (D.flow != null && typeof D.flow !== 'boolean') err(`dialogue ${id}`, 'flow is true or false'); if (D.speaker && !isRec('character', D.speaker) && parseRef(D.speaker)?.kind !== 'appActor') err(`dialogue ${id}`, `speaker ${D.speaker} unknown`); }
  const evIds = new Set([...Object.keys(K('event')), ...Object.keys(K('cutscene'))]), evOk = (e, where) => { if (e != null && !evIds.has(e)) err(where, `event ${e} unknown`); };
  const opsOk = (ops, where) => {
    if (!Array.isArray(ops)) return err(where, 'do must be a list of commands');
    for (const op of ops) {
      const ks = Object.keys(op || {}), k = ks.find(x => CMDS.includes(x));
      if (!k) { err(where, `unknown command ${JSON.stringify(op)}`); continue; }
      const extra = ks.filter(x => x !== k && !(CMD_ARGS[k] || []).includes(x)); if (extra.length) err(where, `${k}: unexpected field ${extra.join(', ')}`);
      const v = op[k];
      if (FUTURE_CMDS.includes(k)) need('cmd.' + k, where);
      if (k === 'say') { if (typeof v === 'string') { if (!isRec('dialogue', v)) err(where, `dialogue ${v} unknown`); } else { pagesOk(v, where); faceOk(op.face, where); } }
      else if (k === 'ask') { if (op.default != null) { need('cmd.askDefault', where); if (op.default !== 'yes' && op.default !== 'no') err(where, 'ask default is "yes" or "no"'); } if (typeof v === 'string') { if (!isRec('dialogue', v)) err(where, `dialogue ${v} unknown`); else if (K('dialogue')[v].pages.at(-1).length > 2) err(where, `ask ${v}: the question's last page has room for 2 lines`); } else { pagesOk(v, where); faceOk(op.face, where); if (v?.at?.(-1)?.length > 2) err(where, "ask: the question's last page has room for 2 lines"); } opsOk(op.yes || [], where + ' yes'); opsOk(op.no || [], where + ' no'); }
      else if (k === 'flag') { for (const f of [].concat(v?.set || [], v?.clear || [])) if (!flagOk(f)) err(where, `flag ${f} isn't declared in flags/`); }
      else if (k === 'objective') { if (v !== null && !isRec('objective', v)) err(where, `objective ${v} unknown`); }
      else if (k === 'grant') { if (typeof v === 'string') { if (!isRec('reward', v)) err(where, `reward ${v} unknown`); } else if (!v?.claim) err(where, 'an inline grant needs a claim id'); else { if (claims.has(v.claim) && claims.get(v.claim) !== where) err(where, `claim ${v.claim} also used in ${claims.get(v.claim)}`); claims.set(v.claim, where); grantOk(v, where); } }
      else if (k === 'screen') { if (!['black', 'field'].includes(v)) err(where, 'screen is "black" or "field"'); }
      else if (k === 'film') { need('cmd.film', where); if (FILMS_1_20.includes(v?.id)) need('cmd.film20', where); if (!v || !FILM_NAMES.includes(v.id) || Object.keys(v).length !== 1) err(where, `film is { "id": ${FILM_NAMES.join(' | ')} }`); }
      else if (k === 'receipts') { if (v !== true) err(where, 'receipts is true'); }
      else if (CINE_OPS.includes(k)) { need('cmd.cinematics', where); cineOk(k, v, where); if (k === 'choice' && Array.isArray(v?.options)) v.options.forEach((x, i) => opsOk(x?.do || [], `${where} option ${i}`)); }
      else if (k === 'menu') { need('cmd.menu', where); const n = v && (v.unlock || v.lock); if (!v || typeof v !== 'object' || !MENU_ITEMS.includes(n) || (v.unlock && v.lock)) err(where, `menu is { "unlock" | "lock": ${MENU_ITEMS.join(' | ')} }`); }
      else if (k === 'open') { if (!['folder', 'navicust', 'library'].includes(v)) err(where, 'open is "folder", "navicust" or "library"'); }
      else if (k === 'jackOut') { if (v !== true && v !== 'force') err(where, 'jackOut is true or "force"'); }
      else if (k === 'phase') { need('cmd.phase', where); const Q = K('encounter')[v?.encounter]; if (!Array.isArray(Q?.phases)) err(where, `phase: ${v?.encounter} isn't an encounter with phases`); else if (v.to !== null && !(Number.isInteger(v.to) && v.to >= 0 && v.to < Q.phases.length)) err(where, `phase.to is 0–${Q.phases.length - 1}, or null for the start`); }
      else if (k === 'elevator') { need('cmd.elevator', where); const x = Object.keys(v || {}).filter(q => !['id', 'party'].includes(q)); if (!v || !isRec('elevator', v.id) || x.length) err(where, 'elevator is { "id": elevator, "party"?: [placements or characters] }'); if (v?.party != null && (!Array.isArray(v.party) || v.party.length > 3 || v.party.some(a => !isRec('placement', a) && !isRec('character', a) && parseRef(a)?.kind !== 'appActor'))) err(where, 'elevator party: up to 3 placements or characters'); }
      else if (k === 'encounter') { if (!isRec('encounter', v)) err(where, `encounter ${v} unknown`); }
      else if (k === 'jackIn') { if (!isRec('device', v)) err(where, `device ${v} unknown`); if (op.operator !== undefined) { need('cmd.jackInOperator', where); if (!['lan', 'other'].includes(op.operator)) err(where, 'jackIn operator is "lan" or "other"'); } }
      else if (k === 'transfer') { const A = K('area')[v?.area]; if (!A) err(where, `transfer area ${v?.area} unknown`); else if (v.back !== undefined && typeof v.back !== 'boolean') err(where, 'transfer back must be true or false'); else if (v.back) need('cmd.transferBack', where); else if (v.spawn && !spawnsOf(A)[v.spawn]) err(where, `spawn ${v.spawn} unknown in ${v.area}`); }
      else if (k === 'face') { if (!(Number.isInteger(v) && v >= 0 && v <= 7)) err(where, 'face is a direction 0–7'); }
      else if (k === 'wait') { if (!(Number.isInteger(v) && v >= 1 && v <= 600)) err(where, `${k} is 1–600 frames`); }
      else if (k === 'fade') { if (typeof v === 'number') { if (!(Number.isInteger(v) && v >= 1 && v <= 600)) err(where, 'fade is 1–600 frames'); } else if (!(v && ['black', 'clear'].includes(v.to) && Number.isInteger(v.frames) && v.frames >= 0 && v.frames <= 600 && Object.keys(v).every(q => ['to', 'frames'].includes(q)))) err(where, 'fade is 1–600 frames, or { "to": "black" | "clear", "frames": 0–600 }'); }
      else if (k === 'title') { need('cmd.title', where); if (!(v && Array.isArray(v.lines) && v.lines.length >= 1 && v.lines.length <= 3 && v.lines.every(l => typeof l === 'string' && l.length <= 28) && (v.frames == null || (Number.isInteger(v.frames) && v.frames >= 1 && v.frames <= 600)) && Object.keys(v).every(q => ['lines', 'frames'].includes(q)))) err(where, 'title is { "lines": [1–3 lines of up to 28 characters], "frames": 1–600 }'); }
      else if (k === 'music') { if (v && typeof v === 'object') { need('cmd.cinematics', where); if (v.song != null && parseRef(v.song)?.kind !== 'romSong') err(where, 'music.song is rom:<game>/song/<n> or null'); if (v.fade != null && !(Number.isInteger(v.fade) && v.fade >= 0 && v.fade <= 600)) err(where, 'music.fade is 0–600 frames'); } else if (v !== null && parseRef(v)?.kind !== 'romSong') err(where, 'music is rom:<game>/song/<n>, null or { song, fade }'); }
      else if (k === 'sound') { if (parseRef(v)?.kind !== 'romSound') err(where, 'sound is rom:<game>/sound/<n>'); }
      else if (k === 'if') { condOk(v, where); opsOk(op.then || [], where + ' then'); opsOk(op.else || [], where + ' else'); }
      else if (k === 'call') { evOk(v, where); }
      else if (k === 'chapter') { if (!isRec('chapter', v)) err(where, `chapter ${v} unknown`); }
      else if (k === 'guest') { if (v && typeof v === 'object' && v.end === true) { if (Object.keys(v).length !== 1) err(where, 'guest end is { "end": true }'); } else if (!isRec('guest', v)) err(where, `guest ${JSON.stringify(v)} unknown`); }
      else if (k === 'mail') { need('pet.mail', where); if (!P.campaign?.mail?.[v]) err(where, `mail ${v} unknown`); }
      else if (k === 'shop') { need('cmd.shop', where); if (!isRec('shop', v)) err(where, `shop ${v} unknown`); }
      else if (k === 'trade') { need('cmd.trade', where); if (!ID.test(v?.id || '')) err(where, 'trade needs an id'); for (const c of Object.keys(v?.give?.chips || {})) chipOk(c, where); if (v?.give?.zenny != null && !(Number.isInteger(v.give.zenny) && v.give.zenny > 0)) err(where, 'trade give.zenny is a positive whole number'); if (typeof v?.get === 'string') { if (!isRec('reward', v.get)) err(where, `reward ${v.get} unknown`); } else if (v?.get) grantOk(v.get, where); else err(where, 'trade needs get (a reward id or { chips, zenny, items, programs, subchips })'); }
    }
  };
  for (const kind of ['event', 'cutscene']) for (const [id, E] of Object.entries(K(kind))) {
    if (E.cases) { if (!Array.isArray(E.cases)) err(`${kind} ${id}`, 'cases must be a list'); else E.cases.forEach((c, i) => { condOk(c.when, `${kind} ${id} case ${i}`); opsOk(c.do, `${kind} ${id} case ${i}`); }); }
    else opsOk(E.do, `${kind} ${id}`);
  }
  // calls: no cycles (they are inlined)
  const calls = id => { const E = K('event')[id] || K('cutscene')[id], out = []; const walk = ops => (ops || []).forEach(o => { if (o.call) out.push(o.call); if (o.if) { walk(o.then); walk(o.else); } if (o.choice?.options) o.choice.options.forEach(x => walk(x.do)); }); if (E?.cases) E.cases.forEach(c => walk(c.do)); else walk(E?.do); return out; };
  for (const id of evIds) { const seen = new Set(), go = (x, d) => { if (d > 32) return true; for (const n of calls(x)) { if (n === id || go(n, d + 1)) return true; } return false; }; if (go(id, 0)) err(`event ${id}`, 'call cycle'); }
  // elevators (engine 1.19): a building's floors, bottom to top
  for (const [id, E] of Object.entries(K('elevator'))) { const w = `elevator ${id}`; need('cmd.elevator', w); const x = Object.keys(E).filter(k => !['name', 'floors', 'ask', 'cancel', 'sounds', 'note', '$file'].includes(k)); if (x.length) err(w, `unknown field ${x.join(', ')}`);
    if (E.ask != null) { textOk(E.ask, w + ' ask'); } if (E.cancel != null && !(typeof E.cancel === 'string' && E.cancel && E.cancel.length <= 20)) err(w, 'cancel is a short label');
    if (E.sounds != null && (typeof E.sounds !== 'object' || Object.entries(E.sounds).some(([k, v]) => !['up', 'down', 'arrive'].includes(k) || (v !== null && parseRef(v)?.kind !== 'romSound')))) err(w, 'sounds: { up, down, arrive }, each rom:bn6/sound/<n> or null');
    if (!Array.isArray(E.floors) || E.floors.length < 2 || E.floors.length > 24) { err(w, 'floors: 2–24, bottom to top'); continue; } const seen = new Set(), rooms = new Set();
    E.floors.forEach((F, i) => { const fw = `${w} floor ${i + 1}`; if (!F || !ID.test(F.id || '') || seen.has(F.id)) return err(fw, 'needs an id of its own'); seen.add(F.id); const u = Object.keys(F).filter(k => !['id', 'label', 'area', 'spawn', 'door', 'when', 'closed'].includes(k)); if (u.length) err(fw, `unknown field ${u.join(', ')}`);
      if (typeof F.label !== 'string' || !F.label || F.label.length > 20) err(fw, 'label: up to 20 characters'); const A = K('area')[F.area]; if (!A) return err(fw, `area ${F.area} unknown`); if (rooms.has(F.area)) err(fw, `area ${F.area} is already a floor`); rooms.add(F.area);
      condOk(F.when, fw); if (F.closed != null) textOk(F.closed, fw + ' closed'); const D = F.door; if (D != null && !(['x', 'y', 'w', 'h', 's', 'split'].every(k => Number.isFinite(D[k])) && D.w >= 12 && D.w <= 80 && D.h >= 24 && D.h <= 100 && [-0.5, 0, 0.5].includes(D.s) && D.split > 0 && D.split < D.w)) err(fw, 'door: { x, y, w 12–80, h 24–100, s -0.5 | 0 | 0.5, split, z? } in the map\'s own pixels');
      const Lc = A.location != null ? LOCATIONS[A.location] : null, r = parseRef(Lc ? Lc.map : A.map); if (!D && !DOORS[`${r?.game}/${r?.group}/${r?.map}`] && !(F.spawn && spawnsOf(A)[F.spawn])) err(fw, 'this room has no known elevator door: give door, or a spawn to arrive at'); if (F.spawn != null && !spawnsOf(A)[F.spawn]) err(fw, `spawn ${F.spawn} unknown`); }); }
  // maps
  const locOwner = {};
  for (const [id, A] of Object.entries(K('area'))) {
    const w = `area ${id}`, Lc = A.location != null ? LOCATIONS[A.location] : null, r = parseRef(Lc ? Lc.map : A.map);
    if (A.location != null) { if (!Lc) err(w, `location ${A.location} isn't a Human World place (documentation/story/locations.json)`); else if (A.map) err(w, 'give a location or a map, not both'); else if (locOwner[A.location] && locOwner[A.location] !== id) err(w, `location ${A.location} is already area ${locOwner[A.location]}`); else locOwner[A.location] = id; }
    if (A.location != null) { /* the registry's map */ } else if (r?.kind !== 'romHuman') err(w, 'give a location (a Human World place) or a map (rom:<game>/human/<group>/<map>)'); else if (catalog.humanMaps && catalog.romGames?.includes(r.game) && !catalog.humanMaps.has(`${r.game}/${r.group}/${r.map}`)) err(w, `${A.map} isn't a human map the engine has`); 
    for (const [s, at] of Object.entries(A.spawns || {})) if (!atOk(at)) err(w, `spawn ${s} needs x, y, z and dir 0–7`);
    for (const [t, X] of Object.entries(A.exits || {})) { const n = num(t); if (!(n >= 1 && n <= 15)) err(w, `exit key ${t} must be a ROM trigger 1–15`); if (X.to) { const T = K('area')[X.to]; if (!T) err(w, `exit ${t} to ${X.to} unknown`); else if (X.spawn && !spawnsOf(T)[X.spawn]) err(w, `exit ${t}: spawn ${X.spawn} unknown in ${X.to}`); if (X.blocked) blockedOk(X.blocked, `${w} exit ${t}`); } else if (X.blocked == null) err(w, `exit ${t} needs "to" or "blocked"`); else blockedOk(X.blocked, `${w} exit ${t}`); if (X.when) { if (!X.to) err(w, `exit ${t}: "when" needs "to"`); condOk(X.when, `${w} exit ${t}`); } }
    for (const [t, O] of Object.entries(A.inspect || {})) { const n = num(t); if (!(n >= 0xF0 && n <= 0xFF)) err(w, `inspect key ${t} must be 0xF0–0xFF`); if (O.event) evOk(O.event, `${w} inspect ${t}`); else if (O.text) textOk(O.text, `${w} inspect ${t}`); else err(w, `inspect ${t} needs event or text`); }
    if (A.inspectDefault) textOk(A.inspectDefault, `${w} inspectDefault`);
    for (const [t, d] of Object.entries(A.devices || {})) { const n = num(t); if (!(n >= 0x40 && n <= 0x57)) err(w, `device key ${t} must be 0x40–0x57`); if (!isRec('device', d)) err(w, `device ${d} unknown`); }
    for (const Z of A.zones || []) { if (!ID.test(Z.id || '') || ![Z.x, Z.y, Z.r].every(Number.isFinite)) err(w, `zone ${JSON.stringify(Z)} needs id, x, y, r`); evOk(Z.event, `${w} zone ${Z.id}`); condOk(Z.when, `${w} zone ${Z.id}`); }
    if (A.onMove) { evOk(A.onMove.event, `${w} onMove`); condOk(A.onMove.when, `${w} onMove`); } // fires once on Lan's first step after arriving
    for (const P of A.spots || []) { need('area.spots', w); const ww = `${w} spot ${P?.id}`; if (!P || !ID.test(P.id || '') || ![P.x, P.y].every(Number.isFinite) || !(P.r == null || (P.r > 0 && P.r <= 64))) err(ww, 'a spot needs id, x, y (r 1–64)'); if (P?.event) evOk(P.event, ww); else if (P?.text) textOk(P.text, ww); else err(ww, 'a spot needs an event or a text'); condOk(P?.when, ww); if (P?.prompt != null && !(typeof P.prompt === 'string' && P.prompt.length <= 16)) err(ww, 'prompt: up to 16 characters'); }
    if (A.effects != null) { need('area.effects', w); if (!Array.isArray(A.effects)) err(w, 'effects is a list'); else A.effects.forEach((e, i) => { if (e.backdrop != null && !/^#[0-9a-fA-F]{6}$/.test(e.backdrop)) err(w, `effects[${i}].backdrop is #rrggbb`); if (e.tint != null && !(/^#[0-9a-fA-F]{6}$/.test(e.tint.color || '') && e.tint.alpha >= 0 && e.tint.alpha <= 1)) err(w, `effects[${i}].tint is { color, alpha }`); if (e.music != null) { need('area.effectMusic', w); if (parseRef(e.music)?.kind !== 'romSong') err(w, `effects[${i}].music is rom:<game>/song/<n>`); } condOk(e.when, `${w} effects[${i}]`); }); }
    if (A.tint !== undefined) { need('area.tint', w); if (A.tint !== null && !(A.tint && /^#[0-9a-fA-F]{6}$/.test(A.tint.color || '') && A.tint.alpha >= 0 && A.tint.alpha <= 1)) err(w, 'tint is { "color": "#rrggbb", "alpha": 0–1 } or null'); }
    for (const [t, L] of Object.entries(A.prompts || {})) { const n = num(t); if (!((n >= 0x40 && n <= 0x57) || (n >= 0xF0 && n <= 0xFF)) || typeof L !== 'string' || L.length > 16) err(w, `prompt ${t}: a device (0x40–0x57) or inspect (0xF0–0xFF) trigger, up to 16 characters`); }
    if (r?.game === 'train') need('area.train', w); if (A.train != null) { need('area.train', w); const TF = ['boarding', 'alert', 'pilotFree', 'levers', 'clearance', 'safe']; if (r?.game !== 'train') err(w, 'train belongs to an app:train/… area'); for (const [k, f] of Object.entries(A.train.flags || {})) { if (!TF.includes(k)) err(w, `train flag ${k} unknown (${TF.join(', ')})`); if (!flagOk(f)) err(w, `train flag ${f} isn't declared in flags/`); } }
    evOk(A.onEnter, w); if (A.music != null && parseRef(A.music)?.kind !== 'romSong') err(w, 'music is rom:<game>/song/<n>');
  }
  function atOk(at) { return at && [at.x, at.y, at.z ?? 0].every(Number.isFinite) && Number.isInteger(at.dir ?? 0) && (at.dir ?? 0) >= 0 && (at.dir ?? 0) <= 7; }
  function textOk(t, w) { if (typeof t === 'string') { if (!isRec('dialogue', t)) err(w, `dialogue ${t} unknown`); } else pagesOk(t, w); }
  function blockedOk(t, w) { // engine 1.13: false (silent), or [{ when?, say }] beside plain text
    if (t === false) { need('exit.reasons', w); return; }
    if (Array.isArray(t) && t.length && t.every(q => q && typeof q === 'object' && !Array.isArray(q))) { need('exit.reasons', w); for (const q of t) { if (Object.keys(q).some(k => k !== 'when' && k !== 'say') || q.say == null) err(w, 'blocked entries are { when?, say }'); else if (q.say !== false) textOk(q.say, w); if (q.when != null) condOk(q.when, w); } return; }
    textOk(t, w);
  }
  for (const [id, D] of Object.entries(K('device'))) { const w = `device ${id}`; if (!isRec('area', D.area)) err(w, `area ${D.area} unknown`); else if (!spawnsOf(K('area')[D.area])[D.returnSpawn]) err(w, `returnSpawn ${D.returnSpawn} isn't a spawn in ${D.area} (needed to come back after jacking out)`); if (D.net && !isRec('net', D.net)) err(w, `net ${D.net} unknown`); evOk(D.event, w);
    if (D.jackInWhen != null || D.jackInCall || D.jackInEvent) { need('field.rJackIn', w); if (D.jackInWhen != null) condOk(D.jackInWhen, w + ' jackInWhen'); if (D.jackInCall && !isRec('dialogue', D.jackInCall)) err(w, `jackInCall ${D.jackInCall} isn't a dialogue`); evOk(D.jackInEvent, w + ' jackInEvent'); if (!D.net) err(w, 'R jack-in needs a net'); } }
  for (const [id, N] of Object.entries(K('net'))) {
    const w = `net ${id}`, r = parseRef(N.map); if (r?.kind !== 'romNet') err(w, 'map must be rom:<game>/net/<group>/<map>');
    if (N.spawn !== 'rom' && N.spawn !== 'pad' && !atOk(N.spawn)) err(w, 'spawn is "pad" (the shared map\'s own jack-in spot) or { x, y, z, dir }'); if (r?.kind === 'romNet') { const Sm = sharedMap(r.game, r.group, r.map); if (N.exact != null) { need('net.exact', w); if (typeof N.exact !== 'boolean') err(w, 'exact is true or false'); } if (!N.exact && Sm.replaced && N.spawn !== 'rom' && N.spawn !== 'pad') err(w, `${N.map} is played as ${Sm.game}:${Sm.group.toString(16).toUpperCase()}-${Sm.map} in the shared Cyberspace; name that map for a { x, y, z } spawn or use "pad"`); }
    if (N.hideNpcs != null) { need('net.hideNpcs', w); if (!Array.isArray(N.hideNpcs)) err(w, 'hideNpcs is a list'); else N.hideNpcs.forEach((h, i) => { if (![h?.x, h?.y].every(Number.isFinite)) err(w, `hideNpcs[${i}] needs x and y`); condOk(h?.when, `${w} hideNpcs[${i}]`); }); }
    for (const B of N.talk || []) { if (![B.x, B.y].every(Number.isFinite) || !B.event) err(w, 'talk entries need x, y and an event (a net NPC standing there)'); else evOk(B.event, `${w} talk`); condOk(B.when, `${w} talk`); }
    for (const P of N.points || []) { if (!ID.test(P.id || '') || ![P.x, P.y].every(Number.isFinite)) err(w, `point ${JSON.stringify(P)} needs id, x, y (r optional)`); evOk(P.event, `${w} point ${P.id}`); if (!P.event) err(w, `point ${P.id} needs an event`); condOk(P.when, `${w} point ${P.id}`); if (P.prompt != null && !(typeof P.prompt === 'string' && P.prompt.length <= 24)) err(w, `point ${P.id}: prompt is a short label`); }
    for (const L of N.locks || []) { condOk(L.when, `${w} lock`); if (L.text) textOk(L.text, `${w} lock`); }
    evOk(N.onEnter, w); evOk(N.afterReturn, w); for (const Z of N.zones || []) { if (!ID.test(Z.id || '') || ![Z.x, Z.y, Z.r].every(Number.isFinite)) err(w, `zone ${JSON.stringify(Z)} needs id, x, y, r`); evOk(Z.event, `${w} zone ${Z.id}`); condOk(Z.when, `${w} zone ${Z.id}`); }
    if (N.blocked) textOk(N.blocked, `${w} blocked`);
    if (N.onLink != null) { need('net.onLink', w); evOk(N.onLink, w + ' onLink'); }
    if (N.lanes != null) { need('net.lanes', w); if (!Array.isArray(N.lanes) || N.lanes.length > 12) err(w, 'lanes is a list of up to 12'); else for (const L of N.lanes) { const ww = `${w} lane ${L?.id}`; if (!ID.test(L?.id || '')) err(w, 'a lane needs an id'); if (![L?.x0, L?.y0, L?.x1, L?.y1].every(Number.isFinite) || !(L.x1 > L.x0 && L.y1 > L.y0)) err(ww, 'x0 < x1 and y0 < y1');
      for (const [k, lo, hi] of [['rest', 20, 600], ['warn', 30, 300], ['hot', 10, 200]]) if (!(Number.isInteger(L?.[k]) && L[k] >= lo && L[k] <= hi)) err(ww, `${k} is ${lo}–${hi} frames`); for (const k of ['offset', 'ease']) if (L?.[k] != null && !(Number.isInteger(L[k]) && L[k] >= 0 && L[k] <= 1200)) err(ww, `${k} is 0–1200 frames`); if (!L?.event) err(ww, 'event missing (what a miss does)'); else evOk(L.event, ww); condOk(L?.when, ww); } }
    if (N.gates != null) { need('net.gates', w); if (!Array.isArray(N.gates)) err(w, 'gates is a list'); else for (const G of N.gates) { if (!ID.test(G?.id || '') || ![G.x, G.y].every(Number.isFinite)) err(w, 'a gate needs id, x, y'); if (!isRec('net', G?.to)) err(w, `gate ${G?.id}: net ${G?.to} unknown`); else if (!G.at && !atOk(K('net')[G.to].spawn)) err(w, `gate ${G.id} needs at: { x, y, z, dir } (that Net's spawn is not a point)`); if (G?.at && !atOk(G.at)) err(w, `gate ${G.id}: at is { x, y, z, dir }`); condOk(G?.when, `${w} gate ${G?.id}`); } }
    if (N.random !== undefined) { const R = N.random; need('net.random', w); // engine 1.7 (F75): movement-based random virus battles while exploring this Net
      if (!R || !Array.isArray(R.encounters) || !R.encounters.length) err(w, 'random needs encounters: [encounter ids]');
      else for (const e of R.encounters) if (!K('encounter')[e]) err(w, `random encounter ${e} unknown`);
      if (R.rate !== undefined && !(Number.isInteger(R.rate) && R.rate >= 1 && R.rate <= 31)) err(w, 'random rate is 1–31 (out of 32, each check)');
      condOk(R.when, `${w} random`); }
    if (N.jackOut && N.jackOut !== 'allowed' && !N.jackOut.blocked) err(w, 'jackOut is "allowed" or { "blocked": text, "when"? }'); if (N.jackOut?.when) { need('net.jackOutWhen', w); condOk(N.jackOut.when, w + ' jackOut'); }
  }
  // placements and characters
  const actorOk = (a, w) => { if (!isRec('character', a) && parseRef(a)?.kind !== 'appActor') err(w, `actor ${a} must be a character id or app:actor/<name>`); };
  for (const [id, P2] of Object.entries(K('placement'))) { const w = `placement ${id}`; if (P2.covers != null) { need('asset.romObject', w); if (typeof P2.covers !== 'boolean') err(w, 'covers is true or false'); } if (P2.look != null) { need('placement.look', w); if (!Array.isArray(P2.look) || P2.look.length < 2 || !P2.look.every(q => Array.isArray(q) && Number.isInteger(q[0]) && q[0] >= 0 && q[0] <= 7 && Number.isInteger(q[1]) && q[1] >= 10 && q[1] <= 1200)) err(w, 'look is [[dir 0–7, frames 10–1200], …], two or more'); } if (P2.still != null) { need('placement.still', w); if (typeof P2.still !== 'boolean') err(w, 'still is true or false'); } if (P2.mirror != null) { need('placement.mirror', w); if (typeof P2.mirror !== 'boolean') err(w, 'mirror is true or false'); } if (P2.hold != null) { need('placement.hold', w); if (typeof P2.hold !== 'boolean') err(w, 'hold is true or false'); } if (P2.lift != null) { need('asset.romObject', w); if (!(Number.isFinite(P2.lift) && P2.lift >= 0 && P2.lift <= 96)) err(w, 'lift is a height 0–96 above the floor'); } if (P2.anim != null || P2.solid != null || P2.prompt != null) { need('placement.props', w); if (P2.anim != null && !(['stand', 'walk', 'run'].includes(P2.anim) || (Number.isInteger(P2.anim) && P2.anim >= 0 && P2.anim < 64))) err(w, 'anim is stand | walk | run | 0–63'); if (P2.solid != null && !(P2.solid > 0 && P2.solid <= 48)) err(w, 'solid is a radius 1–48'); if (P2.prompt != null && !(typeof P2.prompt === 'string' && P2.prompt.length <= 16)) err(w, 'prompt: up to 16 characters'); } if (P2.layer != null || P2.alpha != null) { need('area.effects', w); if (P2.layer != null && !['under', 'over'].includes(P2.layer)) err(w, 'layer is "under" (behind the map) or "over" (above everyone)'); if (P2.alpha != null && !(P2.alpha > 0 && P2.alpha <= 1)) err(w, 'alpha is 0–1'); } if (P2.move) need('npc.move', w); if (isRec('net', P2.area)) need('asset.romObject', w); else if (!isRec('area', P2.area)) err(w, `area ${P2.area} unknown`); actorOk(P2.actor, w); if (!atOk(P2.at)) err(w, 'at needs x, y, z and dir 0–7'); if (Array.isArray(P2.talk)) { need('npc.talkWhen', w); if (!P2.talk.length) err(w, 'talk list is empty'); P2.talk.forEach((T, i) => { if (!T || typeof T !== 'object' || !T.talk) return err(w, `talk[${i}] needs { "talk": event, "when"?: condition }`); evOk(T.talk, `${w} talk[${i}]`); condOk(T.when, `${w} talk[${i}]`); }); } else evOk(P2.talk, w); condOk(P2.when, w); }
  for (const [id, Ch] of Object.entries(K('character'))) { const w = `character ${id}`; if (!Ch.name) err(w, 'name missing'); if (Ch.colors != null) { need('asset.colors', w); if (typeof Ch.colors !== 'object' || Object.entries(Ch.colors).some(([k, c]) => !(+k >= 1 && +k <= 15) || !/^#[0-9a-f]{6}$/i.test(c))) err(w, 'colors: { "1"–"15": "#rrggbb" }'); } if (Object.values(Ch.sets || {}).some(r => /^rom:bn[12]\/npc\//.test(r))) need('asset.oldNpc', w); const S = Object.entries(Ch.sets || {}); if (!S.length) err(w, 'sets missing'); for (const [s, ref] of S) { const r = parseRef(ref); if (r?.kind === 'pkg') { need('asset.png', w); if (!P.files.has(r.path)) err(w, `${r.path} isn't in the package`); } else if (r?.kind === 'romObj') need('asset.romObject', w); else if (r?.kind !== 'romNpc' && !(ref?.standIn && Ch.sets[ref.standIn])) err(w, `set ${s} must be rom:<game>/npc/<n>, rom:<game>/obj/<category>/<n>, pkg:assets/….png (a still prop) or { "standIn": "<set>" }`); } faceOk(Ch.face, w); }
  // encounters
  const list = [];
  for (const [id, X] of Object.entries(K('encounter'))) { if (X.phases == null) { list.push([id, X]); continue; }
    const w = `encounter ${id}`; need('battle.phases', w); const Q = X.results || {}; if (!Array.isArray(X.phases) || X.phases.length < 2 || X.phases.length > 6 || X.phases.some(p => !p || typeof p !== 'object')) { err(w, 'phases: 2–6 phases'); continue; }
    if (!Q.win || !Q.lose) err(w, 'results.win and results.lose missing ("retry" fights the phase again)'); if (Q.win) evOk(Q.win, w); if (Q.lose && Q.lose !== 'retry') evOk(Q.lose, w); if (Object.keys(Q).some(k => !['win', 'lose'].includes(k))) err(w, 'an encounter with phases has results win and lose'); if (X.friendly || X.phases.some(p => p.friendly)) err(w, 'a phase can\'t be a friendly match');
    X.phases.forEach((p, i) => { const ww = `${w} phase ${i + 1}`; for (const k of ['results', 'reward', 'phases']) if (p[k] != null) err(ww, `${k} belongs to the encounter`); if (p.then != null) { evOk(p.then, ww); if (i === X.phases.length - 1) err(ww, 'the last phase goes on to results.win'); } if (p.bossHp != null && (!['full', 'carry'].includes(p.bossHp) || !i)) err(ww, 'bossHp is "full" or "carry", from the second phase'); if (p.bossHp === 'carry' && ((p.navi ?? X.navi) !== (X.phases[i - 1]?.navi ?? X.navi))) err(ww, 'bossHp "carry" needs the same boss');
      list.push([`${id} phase ${i + 1}`, { ...phaseOf(X, i), results: { win: Q.win, lose: Q.lose, interrupt: Q.win } }]); }); }
  for (const [id, X] of list) {
    const w = `encounter ${id}`;
    if (X.tips != null) { need('battle.tips', w); if (!Array.isArray(X.tips) || X.tips.length > 6 || X.tips.some(t => !t || typeof t.text !== 'string' || t.text.length > 36 || (t.after != null && !(Number.isInteger(t.after) && t.after >= 0 && t.after <= 36000)) || (t.frames != null && !(t.frames > 0 && t.frames <= 600)) || (t.skipIf != null && !['moved', 'fired', 'charged'].includes(t.skipIf)))) err(w, 'tips: up to 6 × { text (≤ 36), after frames, frames, skipIf: moved | fired | charged }'); }
    if (X.kind === 'virus') { if (!Array.isArray(X.enemies) || !X.enemies.length || X.enemies.length > 6) err(w, 'enemies: 1–6 viruses'); for (const e of X.enemies || []) { const f = parseRef(e.virus); if (f?.kind !== 'appVirus') err(w, `virus ${e.virus} must be app:virus/<Family>`); else if (catalog.families && !catalog.families.includes(f.id)) err(w, `virus family ${f.id} isn't in the app`); const nv = f && catalog.virusVersions?.[f.id]; if (!(Number.isInteger(e.version) && e.version >= 0 && e.version < (nv || 6))) err(w, `${e.virus}: version is 0–${(nv || 6) - 1}`); if (!(e.col >= 4 && e.col <= 6 && e.row >= 1 && e.row <= 3)) err(w, `${e.virus}: col 4–6, row 1–3`); }
      const cells = (X.enemies || []).map(e => e.col + ',' + e.row); if (new Set(cells).size !== cells.length) err(w, 'two enemies on one panel'); }
    else if (X.kind === 'navi') { const n = parseRef(X.navi); if (n?.kind !== 'appNavi') err(w, 'navi must be app:navi/<Name>'); else if (catalog.navis && !(n.id in catalog.navis)) err(w, `${n.id} isn't a boss Navi in the app`); else if (catalog.navis && !(Number.isInteger(X.variant ?? 0) && (X.variant ?? 0) < catalog.navis[n.id])) err(w, `${n.id} has variants 0–${catalog.navis[n.id] - 1}`); }
    else err(w, 'kind is "virus" or "navi"');
    if (X.field && catalog.fields && !catalog.fields.includes(X.field)) err(w, `field ${X.field} unknown (${catalog.fields.join(', ')})`);
    const Rr = X.results || {}; if (!Rr.win) err(w, 'results.win missing'); if (!Rr.lose) err(w, 'results.lose missing (an event or "retry")');
    const stops = ['exchange', 'counter'].includes(X.outcome?.type) || (X.outcome?.type === 'scripted' && (X.outcome.result ?? 'interrupt') === 'interrupt') || ['rescue', 'defend', 'volleys', 'half', 'survive', 'damage', 'strike', 'attacks'].includes(X.outcome?.type) || (Array.isArray(X.cues) && X.cues.some(c => c?.end === 'interrupt'));
    for (const [k, e] of Object.entries(Rr)) { if (k === 'interrupt' && / phase \d$/.test(id)) continue; if (!['win', 'lose', 'escape', ...(stops ? ['interrupt'] : [])].includes(k)) err(w, `results.${k} is not an outcome (win, lose, escape${stops ? ', interrupt' : ''})`); if (e !== 'retry') evOk(e, `${w} results.${k}`); }
    if (X.retry && !['full', 'keep'].includes(X.retry.hp ?? 'full')) err(w, 'retry.hp is "full" or "keep"'); if (X.retry?.at != null) { need('battle.retryHere', w); if (X.retry.at !== 'here') err(w, 'retry.at is "here" (or left out: the checkpoint)'); }
    if (X.hp && !['carry', 'full'].includes(X.hp)) err(w, 'hp is "carry" or "full"');
    if (X.noCustom) need('battle.noCustom', w); if (X.noChips) need('battle.noChips', w);
    if (X.outcome && X.outcome.type !== 'deleteAll') { if (!FEATURE_LABELS['battle.outcome.' + X.outcome.type]) err(w, `outcome ${X.outcome.type} unknown`); else need('battle.outcome.' + X.outcome.type, w); }
    for (const f of ['music', 'panels', 'objects']) if (X[f] != null) need('battle.' + f, w);
    if (X.music != null && parseRef(X.music)?.kind !== 'romSong') err(w, 'music is rom:<game>/song/<n>');
    if (['survive', 'damage'].includes(X.outcome?.type)) { const O = X.outcome; if (O.type === 'survive' && !(Number.isInteger(O.frames) && O.frames >= 60 && O.frames <= 36000)) err(w, 'outcome.frames is 60–36000'); if (O.type === 'damage' && !(Number.isInteger(O.amount) && O.amount >= 1 && O.amount <= 9999)) err(w, 'outcome.amount is 1–9999'); if (!Rr.interrupt) err(w, 'results.interrupt missing (the objective met)'); }
    layersOk(X, w);
    if (X.outcome?.type === 'strike') { if (X.kind !== 'navi') err(w, 'outcome strike needs a Navi battle'); kindsOk(X.outcome.by, w + ' outcome.by'); if (X.outcome.text != null && !(typeof X.outcome.text === 'string' && X.outcome.text.length <= 28)) err(w, 'outcome.text: up to 28 characters'); if (X.bars) err(w, 'outcome strike doesn\'t go with bars'); if (!Rr.interrupt) err(w, 'results.interrupt missing (the objective met)'); }
    if (X.move != null) { need('battle.move', w); if (!['boost', 'standard'].includes(X.move)) err(w, 'move is "boost" (3 + 3 frames a panel) or "standard" (4 + 4)'); }
    if (X.outcome?.type === 'attacks') { need('battle.outcome.attacks', w); if (X.navi !== 'app:navi/StoneMan') err(w, 'outcome attacks needs app:navi/StoneMan'); if (!(Number.isInteger(X.outcome.count) && X.outcome.count >= 1 && X.outcome.count <= 5)) err(w, 'outcome.count is 1–5'); if (!Rr.interrupt) err(w, 'results.interrupt missing (the objective met)'); }
    if (X.hand != null) { need('battle.hand', w); const F = X.hand; if (typeof F !== 'object' || Object.keys(F).some(k => !['first', 'reload'].includes(k)) || (F.first != null && (!Array.isArray(F.first) || F.first.length > 4)) || (F.reload != null && typeof F.reload !== 'boolean')) err(w, 'hand: { first?: up to 4 chip names, reload?: true }'); }
    if (X.passive != null) { need('battle.passive', w); if (X.kind !== 'virus' || typeof X.passive !== 'boolean') err(w, 'passive: true on a virus battle'); }
    if (X.carry != null) { need('battle.carry', w); if (typeof X.carry !== 'boolean') err(w, 'carry is true or false (a phase after the first)'); }
    if (X.guestCharge != null) { need('guest.charge', w); if (X.guestCharge !== 'native' && !(Number.isInteger(X.guestCharge) && X.guestCharge >= 1 && X.guestCharge <= 500)) err(w, 'guestCharge is 1–500 or "native"'); }
    if (X.shield?.replace != null) { need('battle.shieldReplace', w); if (typeof X.shield.replace !== 'boolean') err(w, 'shield.replace is true or false'); else if (X.navi !== 'app:navi/LifeVirus') err(w, 'shield.replace needs a boss with an aura of his own (app:navi/LifeVirus)'); if (X.shield.replace && X.shield.regen) err(w, 'shield.replace doesn\'t go with regen'); }
    if (['rescue', 'defend'].includes(X.outcome?.type)) { const O = X.outcome, n = O.type === 'rescue' ? O.hits : O.cycles; if (X.kind !== 'navi') err(w, `outcome ${O.type} needs a Navi battle`); if (!(Number.isInteger(n) && n >= 1 && n <= 5)) err(w, `outcome.${O.type === 'rescue' ? 'hits' : 'cycles'} is 1–5`); if (!Rr.interrupt) err(w, 'results.interrupt missing (the objective met)'); }
    if (['volleys', 'half'].includes(X.outcome?.type)) { const O = X.outcome, V = O.type === 'volleys', n = V ? O.count : O.percent ?? 50; if (X.kind !== (V ? 'virus' : 'navi')) err(w, `outcome ${O.type} needs a ${V ? 'virus' : 'Navi'} battle`); if (V && (!Array.isArray(X.enemies) || X.enemies.some(e => parseRef(e.virus)?.id !== 'Gunner'))) err(w, 'outcome volleys works with Gunners'); if (!(Number.isInteger(n) && n >= 1 && n <= (V ? X.enemies?.length || 0 : 99))) err(w, V ? 'outcome.count is 1 to the number of enemies' : 'outcome.percent is 1–99'); if (!Rr.interrupt) err(w, 'results.interrupt missing (the objective met)'); }
    if (X.emotion != null) { need(X.emotion === 'synchroStart' ? 'battle.synchroStart' : 'battle.emotion', w); if (!['synchro', 'synchroStart'].includes(X.emotion)) err(w, 'emotion is "synchro" (held) or "synchroStart" (at the start, used up as always)'); }
    for (const k of ['foresight', 'spare']) if (X[k] != null) { need('battle.' + k, w); if (typeof X[k] !== 'boolean') err(w, `${k} is true or false`); else if (X.kind !== 'navi') err(w, `${k} needs a Navi battle`); }
    if (X.outcome?.type === 'scripted') { const O = X.outcome; if (!['win', 'lose', 'interrupt', undefined].includes(O.result)) err(w, 'outcome.result is win, lose or interrupt'); if (!(Number.isInteger(O.frames) && O.frames >= 1 && O.frames <= 36000)) err(w, 'outcome.frames: 1–36000'); }
    if (X.guest != null) { if (X.guest !== false && !isRec('guest', X.guest)) err(w, `guest ${X.guest} unknown (a guest id, or false for the player's own Navi)`); else need('battle.guest', w); }
    if (X.control != null) { if (!['player', 'auto', 'none'].includes(X.control)) err(w, 'control is "player", "auto" or "none"'); else if (X.control !== 'player') need('battle.control', w); }
    const extra = Object.keys(X).filter(k => !['kind', 'enemies', 'navi', 'variant', 'field', 'objective', 'results', 'retry', 'hp', 'noCustom', 'noChips', 'outcome', 'reward', 'drops', 'guest', 'control', 'music', 'panels', 'objects', 'note', 'display', 'tips', 'cues', 'friendly', 'foe', 'emotion', 'foresight', 'spare', 'shield', 'bars', 'bar', 'invuln', 'finisher', 'move', 'guestCharge', 'hand', 'passive', 'carry', '$file'].includes(k)); if (X.foe != null) { need('battle.foe', w); if (X.foe?.steady != null) need('battle.steady', w); const F = X.foe, lim = { hp: [1, 9999], damage: [10, 200], volleys: [1, 9] }; if (X.kind !== 'navi' || typeof F !== 'object' || !Object.keys(F).length || (F.steady != null && typeof F.steady !== 'boolean') || Object.keys(F).some(k => k !== 'steady' && (!lim[k] || !Number.isInteger(F[k]) || F[k] < lim[k][0] || F[k] > lim[k][1]))) err(w, 'foe: { hp 1–9999, damage 10–200 percent, volleys 1–9 (NumberMan), steady true | false } for a navi battle'); } if (X.friendly != null) { need('battle.friendly', w); if (typeof X.friendly !== 'boolean') err(w, 'friendly is true or false'); } if (X.display !== undefined) { if (X.kind !== 'navi' || typeof X.display !== 'string' || !X.display || X.display.length > 16) err(w, 'display is a short name for a navi battle'); else need('battle.display', w); } if (extra.length) err(w, `unknown field ${extra.join(', ')}`);
    if (X.cues != null) { need('battle.cues', w); // mid-battle moments (engine 1.5): dialogue pauses, a partner's assist, a scripted end
      if (!Array.isArray(X.cues) || X.cues.length > 12) err(w, 'cues is a list of up to 12');
      else X.cues.forEach((c, i) => { const cw = `${w} cue ${i + 1}`, W = c?.when || {};
        const hpv = v => v == null || (typeof v === 'number' && v >= 0) || (typeof v === 'string' && /^\d{1,3}%$/.test(v));
        if (!c || typeof c !== 'object') return err(cw, 'a cue is an object');
        if (Object.keys(W).some(k => !['frames', 'enemyHp', 'playerHp', 'deleted', 'shieldBroken', 'bar'].includes(k)) || [W.shieldBroken, W.bar].some(n => n != null && !(Number.isInteger(n) && n >= 1 && n <= 9)) || !hpv(W.enemyHp) || !hpv(W.playerHp) || (W.frames != null && !(Number.isInteger(W.frames) && W.frames >= 0 && W.frames <= 36000)) || (W.deleted != null && !(Number.isInteger(W.deleted) && W.deleted >= 1)))
          err(cw, 'when: { frames 0–36000, enemyHp / playerHp (a number or "50%"), deleted n }');
        if (c.say != null && !isRec('dialogue', c.say)) err(cw, `dialogue ${c.say} unknown`);
        if (c.assist != null && !(typeof c.assist === 'string' && (!catalog.chips || [...catalog.chips].some(k => k.startsWith(c.assist + ' '))))) err(cw, `assist ${c.assist}: a chip name the app has (a partner's Navi chip, e.g. "GutsMan")`);
        if (c.end != null && !['win', 'lose', 'interrupt'].includes(c.end)) err(cw, 'end is win, lose or interrupt');
        const foeCue = c.heal != null || c.shield !== undefined || c.invuln != null; if (foeCue || W.shieldBroken != null || W.bar != null) need('battle.cueFoe', w); if (c.shield?.replace != null) err(cw, 'shield.replace belongs to the encounter'); if (c.heal != null && !(Number.isInteger(c.heal) && c.heal > 0) && !/^\d{1,3}%$/.test(c.heal)) err(cw, 'heal is HP or "50%"'); if (c.shield) shieldOk(c.shield, cw); if (c.invuln != null && c.invuln !== true && !(Number.isInteger(c.invuln) && c.invuln >= 0 && c.invuln <= 36000)) err(cw, 'invuln is frames, true (until a cue\'s 0) or 0');
        if (c.say == null && c.assist == null && c.end == null && !foeCue) err(cw, 'a cue needs say, assist or end (or heal, shield, invuln)'); }); }
    if (X.objective && !isRec('objective', X.objective)) err(w, `objective ${X.objective} unknown`);
    if (X.reward && !isRec('reward', X.reward)) err(w, `reward ${X.reward} unknown`);
    if (X.drops != null && X.drops !== 'rom') { need('battle.drops', w); if (X.drops !== 'none') { const D = X.drops; if (typeof D !== 'object' || (D.table == null && D.withReward == null)) err(w, 'drops is "rom", "none" or { "table": id, "mode": "replace" | "add", "withReward": true }'); else { if (D.table != null && !isRec('dropTable', D.table)) err(w, `dropTable ${D.table} unknown`); if (D.mode != null && !['replace', 'add'].includes(D.mode)) err(w, 'drops.mode is "replace" or "add"'); } } }
  }
  function kindsOk(L, w) { if (!Array.isArray(L) || !L.length || !L.every(k => HIT_KINDS.includes(k) || (/^chip:/.test(k) && (!catalog.chips || [...catalog.chips].some(q => q.startsWith(k.slice(5) + ' ')))))) err(w, `kinds of hit: ${HIT_KINDS.join(', ')} or chip:<Name>`); }
  function shieldOk(S, w) { if (!(Number.isInteger(S.hp) && S.hp >= 1 && S.hp <= 9999)) err(w, 'shield.hp is 1–9999'); if (S.color != null && !(S.color in BAR_COLORS)) err(w, `shield.color is ${Object.keys(BAR_COLORS).join(' | ')}`); if (S.label != null && !(typeof S.label === 'string' && S.label && S.label.length <= 10)) err(w, 'shield.label: up to 10 characters'); if (S.weak != null) kindsOk(S.weak, w + ' shield.weak'); if (S.regen != null && !(Number.isInteger(S.regen.after) && S.regen.after >= 30 && S.regen.after <= 36000 && (S.regen.times == null || (Number.isInteger(S.regen.times) && S.regen.times >= 1)))) err(w, 'shield.regen is { after: 30–36000 frames, times? }'); const x = Object.keys(S).filter(k => !['hp', 'label', 'color', 'weak', 'regen', 'replace'].includes(k)); if (x.length) err(w, `shield: unknown field ${x.join(', ')}`); }
  function layersOk(X, w) { if (['shield', 'bars', 'bar', 'invuln', 'finisher'].every(k => X[k] == null)) return; need('battle.layers', w); if (['rescue', 'defend'].includes(X.outcome?.type)) err(w, `outcome ${X.outcome.type} has its own shield`);
    if (X.shield != null) shieldOk(X.shield, w); if (X.bar != null && typeof X.bar !== 'boolean') err(w, 'bar is true or false');
    if (X.bars != null && (!Array.isArray(X.bars) || !X.bars.length || X.bars.length > 4 || X.bars.some(b => !(Number.isInteger(b?.hp) && b.hp >= 1 && b.hp <= 9999) || (b.color != null && !(b.color in BAR_COLORS))))) err(w, `bars: 1–4 × { hp 1–9999, color? ${Object.keys(BAR_COLORS).join(' | ')} }`);
    if (X.invuln != null && !(typeof X.invuln === 'object' && (X.invuln.frames == null || (Number.isInteger(X.invuln.frames) && X.invuln.frames >= 1 && X.invuln.frames <= 36000)))) err(w, 'invuln is { frames? 1–36000 }'); if (X.invuln && X.invuln.frames == null && !(X.cues || []).some(c => c.invuln === 0 || c.end)) err(w, 'invuln without frames needs a cue with invuln 0 or an end');
    if (X.finisher != null) { kindsOk(X.finisher.by, w + ' finisher.by'); if (X.finisher.text != null && !(typeof X.finisher.text === 'string' && X.finisher.text.length <= 28)) err(w, 'finisher.text: up to 28 characters'); } }
  for (const [id, Rw] of Object.entries(K('reward'))) grantOk(Rw, `reward ${id}`);
  function grantOk(Rw, w) { if (Rw.display != null && !['now', 'defer'].includes(Rw.display)) err(w, 'display is "now" or "defer" (leave it out for none)'); for (const c of Object.keys(Rw.chips || {})) chipOk(c, w); for (const k of Object.keys(Rw.programs || {})) programOk(k, w); for (const k of Object.keys(Rw.subchips || {})) if (!SUBCHIP_NAMES.includes(k)) err(w, `SubChip ${k} unknown (${SUBCHIP_NAMES.join(', ')})`); if (Rw.zenny != null && !(Number.isInteger(Rw.zenny) && Rw.zenny > 0)) err(w, 'zenny is a positive whole number'); if (Rw.hp != null && !(Number.isInteger(Rw.hp) && Rw.hp > 0)) err(w, 'hp is a positive whole number'); }
  function programOk(k, w) { if (catalog.programs && !catalog.programs.has(k)) err(w, `program ${k} isn't a NaviCust program key ('<id>.<variant>', see engine-catalog.json)`); }
  const rewardTextOk = (t, w) => { if (typeof t !== 'string') return err(w, 'a reward is "<Chip> <Code>", "z<Zenny>" or "hp<HP>"'); if (/^(z|hp)\d+$/.test(t)) return; chipOk(t, w); };
  for (const [id, T] of Object.entries(K('dropTable'))) { const w = `dropTable ${id}`; if (!Array.isArray(T.entries) || !T.entries.length) err(w, 'entries: a list of { reward, weight?, minLevel?, maxLevel?, hurt? }'); for (const e of T.entries || []) { rewardTextOk(e.reward, w); if (e.weight != null && !(e.weight > 0)) err(w, 'weight is a positive number'); for (const L of ['minLevel', 'maxLevel']) if (e[L] != null && !(Number.isInteger(e[L]) && e[L] >= 1 && e[L] <= 11)) err(w, `${L} is a busting level 1–11 (S = 11)`); } }
  for (const [id, Sh] of Object.entries(K('shop'))) { const w = `shop ${id}`; if (!Array.isArray(Sh.stock) || !Sh.stock.length) err(w, 'stock: a list of { chip | subchip | program | item, price, stock?, when? }');
    for (const e of Sh.stock || []) { const kinds = ['chip', 'subchip', 'program', 'item'].filter(k => e[k] != null); if (kinds.length !== 1) { err(w, `entry ${JSON.stringify(e)} needs exactly one of chip, subchip, program, item`); continue; }
      if (e.chip) chipOk(e.chip, w); if (e.subchip && !SUBCHIP_NAMES.includes(e.subchip)) err(w, `SubChip ${e.subchip} unknown`); if (e.program) programOk(e.program, w); if (e.item && typeof e.item !== 'string') err(w, 'item is an item id');
      if (!(Number.isInteger(e.price) && e.price >= 0)) err(w, 'price is a whole number of Zenny'); if (e.stock != null && !(Number.isInteger(e.stock) && e.stock > 0)) err(w, 'stock is a positive whole number (leave it out for unlimited)'); condOk(e.when, w); }
    if (Sh.greeting) textOk(Sh.greeting, `${w} greeting`); if (Sh.mugshot != null && parseRef(Sh.mugshot)?.kind !== 'romMugshot') err(w, 'mugshot is rom:bn6/mugshot/<n>'); }
  for (const [id, O] of Object.entries(K('objective'))) { if (!O.text) err(`objective ${id}`, 'text missing');
    if (O.panel != null && typeof O.panel !== 'string') err(`objective ${id}`, 'panel is a short text');
    if (O.hints != null) { need('field.partnerHint', `objective ${id}`); if (!Array.isArray(O.hints)) err(`objective ${id}`, 'hints is a list'); else O.hints.forEach((h, i) => { if (!h || !Array.isArray(h.lines) || !h.lines.length || h.lines.length > 2 || !h.lines.every(l => typeof l === 'string' && l.trim())) err(`objective ${id}`, `hints[${i}] needs lines: one or two texts`); condOk(h?.when, `objective ${id} hints[${i}]`); }); } }
  if (C.mail != null) { need('pet.mail', 'campaign mail'); for (const [id, M] of Object.entries(C.mail)) { const w = `mail ${id}`; if (!M.from || !Array.isArray(M.pages) || !M.pages.length) err(w, 'needs from and pages'); condOk(M.when, w); if (M.readFlag && !isRec('flag', M.readFlag)) err(w, `readFlag ${M.readFlag} isn't declared`); if (M.onRead) evOk(M.onRead, w); } }
  for (const [id, Ch] of Object.entries(K('chapter'))) { evOk(Ch.onStart, `chapter ${id}`); condOk(Ch.complete, `chapter ${id}`); }
  // migrations: a chain from 1 to saveSchema
  const mig = Object.values(K('migration')).sort((a, b) => a.from - b.from);
  for (let s = 1; s < (M.saveSchema || 1); s++) if (!mig.some(m => m.from === s && m.to === s + 1)) err('migrations', `no migration from saveSchema ${s} to ${s + 1}`);
  for (const m of mig) for (const st of m.steps || []) { const k = Object.keys(st)[0]; if (!MIGRATION_STEPS.includes(k)) err(`migration ${m.$file}`, `unknown step ${k}`); }
  // engine 1.13 (F143): while `when` holds the player is on the device's Net as `guest` (none: their own Navi) and stays there:
  // no voluntary jack-out, no walking off its map; a save found anywhere else is put back at the first point that holds.
  for (const N of C.naviEvents || []) { const w = `campaign.json naviEvents ${N.id}`; need('field.naviEvent', w);
    if (typeof N.id !== 'string') err(w, 'id missing'); condOk(N.when, w); if (N.guest != null && !isRec('guest', N.guest)) err(w, `guest ${N.guest} unknown`);
    const D = K('device')[N.device]; if (!D?.net) err(w, `device ${N.device} unknown or without a net`);
    if (N.maps != null) { need('field.naviEventMaps', w); if (!Array.isArray(N.maps) || !N.maps.length || !N.maps.every(m => isRec('net', m)) || !N.maps.includes(D?.net)) err(w, "maps lists Net records, the device's own among them"); }
    textOk(N.blocked, w + ' blocked'); if (N.leave) textOk(N.leave, w + ' leave');
    if (!N.points?.length) err(w, 'points missing'); for (const p of N.points || []) { if (!atOk(p.at)) err(w, 'a point needs at: x, y, z, dir'); if (p.when != null) condOk(p.when, w); } }
  if (C.partnerAway != null) { need('field.partnerAway', 'campaign.json partnerAway'); if (!Array.isArray(C.partnerAway)) err('campaign.json', 'partnerAway is a list'); else for (const q of C.partnerAway) { if (q?.when == null) err('campaign.json partnerAway', 'needs a when'); condOk(q?.when, 'campaign.json partnerAway'); if (q?.say != null) textOk(q.say, 'campaign.json partnerAway'); if (q?.event != null) { need('field.partnerAwayEvent', 'campaign.json partnerAway'); evOk(q.event, 'campaign.json partnerAway'); } } }
  // guest: a temporary Navi the player uses instead of their own (engine 1.1). Nothing of the player's own Navi, folder or
  // Navi Customizer is read or written while a guest is active.
  for (const [id, G] of Object.entries(K('guest'))) {
    const w = `guest ${id}`; need('kind.guest', w);
    const extra = Object.keys(G).filter(k => !['name', 'navi', 'color', 'folder', 'navicust', 'hp', 'note', 'human', 'set', 'stats', 'lock', 'jackOut', 'blocked', '$file'].includes(k)); if (extra.length) err(w, `unknown field ${extra.join(', ')}`);
    if (typeof G.name !== 'string' || !G.name || G.name.length > 16) err(w, 'name: a short name');
    if (G.lock != null || G.jackOut != null || G.blocked != null) { need('guest.rules', w); if (G.lock != null && (!Array.isArray(G.lock) || !G.lock.every(k => MENU_ITEMS.includes(k)))) err(w, `lock lists START-menu items: ${MENU_ITEMS.join(', ')}`); if (G.jackOut != null && !['allowed', 'blocked'].includes(G.jackOut)) err(w, 'jackOut is "allowed" or "blocked" (the default)'); if (G.blocked != null) textOk(G.blocked, w + ' blocked'); }
    if (G.human != null) { need('guest.human', w); actorOk(G.human, w); for (const k of ['navi', 'color', 'folder', 'navicust', 'hp', 'stats']) if (G[k] != null) err(w, `${k} belongs to a Navi, not a person`); continue; }
    if (G.stats != null) { need('guest.stats', w); const lim = { attack: [1, 5], speed: [1, 5], charge: [1, 5], custom: [1, 10], chargeDamage: [1, 500] }; if (Object.keys(G.stats).some(k => !lim[k] || !Number.isInteger(G.stats[k]) || G.stats[k] < lim[k][0] || G.stats[k] > lim[k][1])) err(w, 'stats: { attack, speed, charge 1–5, custom 1–10, chargeDamage 1–500 }'); }
    if (G.navi === 'app:navi/GutsMan') need('guest.partner', w); else if (GUEST_NAVIS.includes(parseRef(G.navi)?.kind === 'appNavi' ? parseRef(G.navi).id : '')) need('guest.navi', w); else if (!['app:navi/normal', 'app:navi/megaman'].includes(G.navi)) err(w, 'navi: "app:navi/normal" (Normal Navi), "app:navi/megaman" or a playable Navi (app:navi/ProtoMan, …)');
    if (G.color != null && !(G.navi === 'app:navi/normal' && ['null', 'heat', 'aqua', 'elec', 'wood'].includes(G.color))) err(w, 'color: "null", "heat", "aqua", "elec" or "wood" (Normal Navi only)');
    if (G.folder != null && G.folder !== 'own' && G.folder !== 'default' && !(Array.isArray(G.folder) && G.folder.length === 30 && G.folder.every(c => typeof c === 'string' && /^\S+ [A-Z*]$/.test(c)))) err(w, 'folder: "own", "default" or 30 "<Name> <Code>" chips');
    if (G.navicust != null && G.navicust !== 'blank') err(w, 'navicust: "blank" (programs for guests are not supported yet)');
    if (G.hp != null && !(Number.isInteger(G.hp) && G.hp >= 1 && G.hp <= 2500)) err(w, 'hp: 1–2500');
  }
  for (const k of RESERVED_KINDS) if (Object.keys(K(k)).length) need('kind.' + k, `${k} ${Object.keys(K(k))[0]}`);
  for (const [cap, where] of needs) if (!caps.has(cap)) errors.push(`${where}: needs ${FEATURE_LABELS[cap] || cap} (${cap}), which this app's story engine ${ENGINE_API} doesn't have. Update the app, or use a campaign version that doesn't need it.`);
  // unused declarations
  const used = JSON.stringify(R) + JSON.stringify(C);
  for (const f of Object.keys(K('flag'))) if (!used.includes(`"${f}"`)) warn(`flag ${f}`, 'declared but never used');
  for (const o of Object.keys(K('objective'))) if (!used.includes(`"${o}"`) || used.split(`"${o}"`).length < 2) warn(`objective ${o}`, 'never set');
  return { errors, warnings };
}
export const CMDS = [...OPS, 'call', 'chapter', ...FUTURE_OPS];
export const FUTURE_CMDS = FUTURE_OPS;
const CMD_ARGS = { say: ['face'], ask: ['face', 'yes', 'no', 'default'], if: ['then', 'else'], jackIn: ['operator'] };
export const MIGRATION_STEPS = ['renameFlag', 'removeFlag', 'setFlag', 'renameObjective', 'renameClaim', 'renameEncounter', 'renameItem', 'renameArea', 'renameSpawn', 'moveSpawn', 'renameEvent', 'renameChapter', 'renameDevice', 'renameNet'];

// ---------- compile ----------
// Turns a validated package into the engine's content objects (the same shapes as data/story/dev): dialogue and reward
// references are filled in, calls inlined, refs resolved.
export function compilePackage(P) {
  const R = P.records, K = k => R[k] || {}, C = P.campaign, M = P.manifest;
  const actorId = a => parseRef(a)?.kind === 'appActor' ? parseRef(a).id : a;
  const face = f => { if (f == null) return null; const r = parseRef(f); if (r?.kind === 'appActor') return r.id; if (r?.kind === 'naviFace') return { game: 'bn4', id: 73, color: r.color }; if (r?.kind === 'romMugshot') return { game: r.game, id: r.n }; if (K('character')[f]) return f; return null; };
  const text = t => typeof t === 'string' ? K('dialogue')[t].pages : t;
  const closed = t => t === false ? false : t == null ? undefined : Array.isArray(t) && t.length && !Array.isArray(t[0]) ? t.map(q => ({ when: q.when ?? null, say: q.say === false ? false : text(q.say) })) : text(t);
  const song = s => { if (s == null) return null; const R = parseRef(s); return !R.game || R.game === 'bn6' ? R.n : { song: R.n, game: R.game }; }; // F115: another game's song keeps its game
  const ops = (L, depth = 0) => (L || []).flatMap(op => {
    if (op.say !== undefined) { if (typeof op.say === 'string') { const D = K('dialogue')[op.say]; return [{ say: D.pages, face: face('face' in D ? D.face : D.speaker), ...(D.flow ? { flow: true } : {}) }]; } return [{ say: op.say, face: face(op.face) }]; }
    if (op.grant !== undefined && typeof op.grant === 'string') return [{ grant: rewardGrant(op.grant) }];
    if (op.ask !== undefined) { const D = typeof op.ask === 'string' ? K('dialogue')[op.ask] : null; return [{ ask: D ? D.pages : op.ask, face: face(D ? ('face' in D ? D.face : D.speaker) : op.face), yes: ops(op.yes, depth), no: ops(op.no, depth), ...(op.default ? { default: op.default } : {}) }]; } // F131: the default answer reaches the question (it was dropped here, so "no" started on Yes)
    if (op.call !== undefined) { const E = K('event')[op.call] || K('cutscene')[op.call]; if (E.cases) return casesAsIf(E.cases, depth); return ops(E.do, depth + 1); }
    if (op.choice !== undefined) { const C = op.choice, D = typeof C.ask === 'string' ? K('dialogue')[C.ask] : null; return [{ choice: { ask: D ? D.pages : C.ask, face: face(D ? ('face' in D ? D.face : D.speaker) : C.face), options: C.options.map(o => ({ label: o.label, do: ops(o.do, depth) })) } }]; }
    if (op.scene !== undefined && op.scene) return [{ scene: { ...op.scene, face: face(op.scene.face) } }];
    if (op.music !== undefined && op.music && typeof op.music === 'object') return op.music.song == null ? [{ music: null, fade: op.music.fade | 0 }] : [{ music: song(op.music.song) }]; // { song: null, fade: frames } fades out (app)
    if (op.elevator !== undefined) return [{ elevator: { id: op.elevator.id, party: (op.elevator.party || []).map(a => K('placement')[a] ? a : actorId(a)) } }];
    if (op.sound !== undefined) return [{ sound: parseRef(op.sound).n }];
    if (op.if !== undefined) return [{ if: cond(op.if), then: ops(op.then, depth), else: ops(op.else, depth) }];
    if (op.trade !== undefined) { const { claim, ...get } = typeof op.trade.get === 'string' ? rewardGrant(op.trade.get) : op.trade.get; return [{ trade: { ...op.trade, get } }]; }
    return [op];
  });
  const casesAsIf = (cases, depth) => { // a called conversation: the first case that holds
    let tail = []; for (let i = cases.length - 1; i >= 0; i--) tail = [{ if: cond(cases[i].when) || { all: [] }, then: ops(cases[i].do, depth + 1), else: tail }]; return tail; };
  const cond = c => c; // conditions are already in the engine's form
  const rewardGrant = id => { const G = K('reward')[id]; return { claim: G.claim || id, chips: G.chips, zenny: G.zenny, items: G.items, programs: G.programs, subchips: G.subchips, hp: G.hp, display: G.display }; };
  const events = {};
  for (const kind of ['event', 'cutscene']) for (const [id, E] of Object.entries(K(kind))) events[id] = E.cases ? { id, cutscene: kind === 'cutscene', cases: E.cases.map(k => ({ when: k.when, do: ops(k.do) })) } : { id, cutscene: kind === 'cutscene', do: ops(E.do) };
  const areas = {}, inspect = {}, onEnter = {}, devEvents = {};
  // Human World places (data/story/locations.mjs): an area with a location takes the place's chosen map, its doors to the
  // other places this package has areas for (arriving at the destination game's own door spot), and those arrival spots.
  const locArea = Object.fromEntries(Object.entries(K('area')).filter(([, A]) => A.location).map(([id, A]) => [A.location, id]));
  for (const [id, A] of Object.entries(K('area'))) {
    const Lc = A.location ? LOCATIONS[A.location] : null, r = parseRef(Lc ? Lc.map : A.map), objects = {}, exits = {}, devices = {};
    if (Lc) for (const [t, X] of Object.entries(Lc.exits)) exits[t] = X.to && locArea[X.to] ? { to: locArea[X.to], spawn: X.spawn } : { blocked: closed(A.blocked) };
    for (const [t, O] of Object.entries(A.inspect || {})) { const oid = `${id}#${t}`; objects[num(t)] = { id: oid, text: O.text ? text(O.text) : undefined, prompt: A.prompts?.[t] }; if (O.event) inspect[oid] = O.event; }
    for (const [t, X] of Object.entries(A.exits || {})) exits[num(t)] = X.to ? { to: X.to, spawn: X.spawn, when: X.when, blocked: closed(X.blocked) } : { blocked: closed(X.blocked) };
    for (const [t, d] of Object.entries(A.devices || {})) devices[num(t)] = d;
    areas[id] = { name: A.name || Lc?.name || id, location: A.location, source: { game: r.game, group: r.group, map: r.map }, train: r.game === 'train' ? { flags: A.train?.flags || {} } : undefined, music: song(A.music), spawns: { ...(Lc?.spawns || {}), ...(A.spawns || {}) }, exits, objects, devices,
      spots: (A.spots || []).map(P => ({ ...P, text: P.text ? text(P.text) : undefined })), tint: A.tint, effects: (A.effects || []).map(e => ({ when: e.when ?? null, backdrop: e.backdrop || null, tint: e.tint || null, music: song(e.music) })), devicePrompts: Object.fromEntries(Object.entries(A.prompts || {}).filter(([t]) => num(t) < 0xF0).map(([t, L]) => [num(t), L])),
      inspectDefault: A.inspectDefault ? text(A.inspectDefault) : [['Nothing special here.']], blocked: closed(A.blocked), actors: [], zones: A.zones || [], onMove: A.onMove || undefined };
    if (A.onEnter) onEnter[id] = A.onEnter;
  }
  const netActors = {}; // a placement in a net (engine 1.4: story props on the Net, e.g. viruses in the way)
  for (const [pid, P2] of Object.entries(K('placement'))) (areas[P2.area]?.actors || (netActors[P2.area] ||= [])).push({ id: actorId(P2.actor), placement: pid, at: P2.at, talk: P2.talk, when: P2.when, priority: P2.priority, set: P2.set, anim: P2.anim, solid: P2.solid, prompt: P2.prompt, lift: P2.lift, covers: P2.covers, still: P2.still, look: P2.look, hold: P2.hold, mirror: P2.mirror, layer: P2.layer || null, alpha: P2.alpha ?? null });
  const devices = {}; for (const [id, D] of Object.entries(K('device'))) { devices[id] = { name: D.name || id, area: D.area, access: ['jackIn'], net: D.net, returnSpawn: D.returnSpawn }; if (D.event) devEvents[id] = D.event;
    // engine 1.9 (F101): R at this device jacks in while jackInWhen holds — the campaign's own event, or Lan's pose, the call and the link
    if (D.jackInWhen != null || D.jackInEvent) { const ev = D.jackInEvent || '@jackin:' + id; devices[id].r = { when: D.jackInWhen ?? null, event: ev };
      if (!D.jackInEvent) events[ev] = { id: ev, cutscene: false, do: ops([{ lock: { input: true } }, { anim: { actor: 'player', anim: 'jackIn' } }, ...(D.jackInCall ? [{ say: D.jackInCall }] : []), { lock: { input: false } }, { jackIn: id }]) }; } }
  const nets = {}, net = {};
  for (const [id, N] of Object.entries(K('net'))) {
    const r = parseRef(N.map);
    const M = N.exact ? { game: r.game, group: r.group, map: r.map } : sharedMap(r.game, r.group, r.map), pad = N.spawn === 'rom' || N.spawn === 'pad'; // the shared Cyberspace's map (replacements resolved)
    nets[id] = { name: N.name || id, game: M.game, group: M.group, map: M.map, spawn: pad ? 'pad' : N.spawn, dir: pad ? (N.dir ?? 3) : N.spawn.dir, ...(N.exact ? { exact: true } : {}) };
    net[id] = { actors: netActors[id] || [], talk: N.talk || [], hideNpcs: (N.hideNpcs || []).map(h => ({ x: h.x, y: h.y, r: h.r ?? 8, when: h.when ?? null })), onEnter: N.onEnter, onLink: N.onLink, afterReturn: N.afterReturn, zones: N.zones || [], points: N.points || [], locks: (N.locks || []).map(L => ({ when: L.when, text: L.text ? text(L.text) : undefined })), exits: { blocked: N.blocked ? text(N.blocked) : undefined }, gates: (N.gates || []).map(G => ({ ...G, when: G.when ?? null })), ...(N.lanes ? { lanes: N.lanes.map(L => ({ ease: 0, offset: 0, ...L, when: L.when ?? null })) } : {}), jackOut: N.jackOut === 'allowed' || !N.jackOut ? 'allowed' : { blocked: text(N.jackOut.blocked), when: N.jackOut.when || null }, random: N.random ? { encounters: [...N.random.encounters], rate: N.random.rate ?? 4, when: N.random.when } : undefined };
  }
  const encounters = {}, compileEnc = X => ({ tips: X.tips, kind: X.kind,
    enemies: X.kind === 'virus' ? X.enemies.map(e => [parseRef(e.virus).id, e.version, e.col, e.row]) : [], navi: X.kind === 'navi' ? parseRef(X.navi).id : undefined, variant: X.variant ?? 0,
    field: X.field || 'normal', objective: X.objective, results: X.results, retry: X.retry || { hp: 'full' }, hp: X.hp || 'carry', noCustom: !!X.noCustom, noChips: !!X.noChips, friendly: !!X.friendly, cues: (X.cues || []).map((c, i) => ({ id: c.id || `cue${i + 1}`, when: c.when || {}, assist: c.assist, end: c.end, ...(c.heal != null ? { heal: c.heal } : {}), ...(c.shield !== undefined ? { shield: c.shield } : {}), ...(c.invuln != null ? { invuln: c.invuln } : {}), ...(c.say ? (D => ({ say: D.pages, face: face('face' in D ? D.face : D.speaker), flow: !!D.flow }))(K('dialogue')[c.say]) : {}) })), reward: X.reward ? rewardGrant(X.reward) : null, drops: X.drops ?? 'rom', outcome: X.outcome || null, foe: X.foe || null, emotion: X.emotion || null, foresight: !!X.foresight, spare: !!X.spare, display: X.display, guest: X.guest ?? null, control: X.control || 'player',
    music: X.music ? { song: parseRef(X.music).n, game: parseRef(X.music).game || 'bn6' } : null, layers: ['shield', 'bars', 'bar', 'invuln', 'finisher'].some(k => X[k] != null) ? { shield: X.shield, bars: X.bars, bar: X.bar, invuln: X.invuln, finisher: X.finisher } : null, ...(X.move ? { move: X.move } : {}), ...(X.hand ? { hand: X.hand } : {}), ...(X.passive ? { passive: true } : {}), ...(X.carry ? { carry: true } : {}), ...(X.guestCharge != null ? { guestCharge: X.guestCharge } : {}) });
  for (const [id, X] of Object.entries(K('encounter'))) encounters[id] = !X.phases ? compileEnc(X) : { objective: X.objective, results: X.results, retry: X.retry || { hp: 'full' }, reward: X.reward ? rewardGrant(X.reward) : null, phases: X.phases.map((p, i) => ({ ...compileEnc(phaseOf(X, i)), then: p.then || null, bossHp: p.bossHp || 'full' })) };
  const actors = {};
  for (const [id, Ch] of Object.entries(K('character'))) { const sets = {}; for (const [s, ref] of Object.entries(Ch.sets)) { const r = parseRef(ref); sets[s] = r?.kind === 'pkg' ? { image: r.path } : r?.kind === 'romObj' ? { game: r.game, obj: { cat: r.cat, id: r.n } } : r ? { game: r.game, npc: r.n, ...(Ch.colors ? { swap: Object.fromEntries(Object.entries(Ch.colors).map(([k, c]) => [k, [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))])) } : {}) } : { standIn: ref.standIn }; } const f = parseRef(Ch.face); actors[id] = { name: Ch.name, sets, face: f?.kind === 'romMugshot' ? { game: f.game, id: f.n } : null }; }
  const objectives = {}; for (const [id, O] of Object.entries(K('objective'))) objectives[id] = { text: O.text, hint: O.hint || '', panel: O.panel || null, hints: (O.hints || []).map(h => ({ when: h.when ?? null, lines: h.lines, self: !!h.self })) };
  const flags = Object.fromEntries(Object.entries(K('flag')).map(([f, d]) => [f, { mission: !!d.mission }]));
  const scenario = { id: M.id, name: M.title, chapter: C.start.chapter ?? null, start: { area: C.start.area, spawn: C.start.spawn, fromBlack: !!C.start.fromBlack, menuLocked: C.start.menuLocked || [] }, objective: C.start.objective ?? null, startEvent: C.start.event,
    objectives, inspect, devices: devEvents, onEnter, net, encounters, events, flags, newGame: C.newGame || {}, player: C.player || {}, continue: C.continue || [], partnerAway: (C.partnerAway || []).map(q => ({ when: q.when, say: q.say ? text(q.say) : [['The PET is empty...']], ...(q.event ? { event: q.event } : {}) })), naviEvents: (C.naviEvents || []).map(N => ({ ...N, guest: N.guest || null, blocked: text(N.blocked), leave: N.leave ? text(N.leave) : null })), hintFaces: Object.fromEntries(Object.entries(C.hintFaces || {}).map(([k, f]) => [k, face(f)])), mail: Object.fromEntries(Object.entries(C.mail || {}).map(([id, M]) => [id, { ...M, face: face(M.face) }])),
    guests: Object.fromEntries(Object.entries(K('guest')).map(([id, G]) => [id, G.human ? { name: G.name, human: true, actor: actorId(G.human), set: G.set, lock: G.lock || null, jackOut: G.jackOut || null, blocked: G.blocked ? text(G.blocked) : null } : { name: G.name, ...(G.lock ? { lock: G.lock } : {}), ...(G.jackOut ? { jackOut: G.jackOut } : {}), ...(G.blocked ? { blocked: text(G.blocked) } : {}), ...(G.stats ? { stats: G.stats } : {}), navi: G.navi.split('/')[1], color: G.color ?? null, folder: G.folder ?? 'default', hp: G.hp ?? 100 }])),
    ...(Object.keys(K('elevator')).length ? { elevators: Object.fromEntries(Object.entries(K('elevator')).map(([id, E]) => [id, { name: E.name || id, ask: E.ask ? text(E.ask) : null, cancel: E.cancel || null, sounds: Object.fromEntries(Object.entries(E.sounds || {}).map(([k, v]) => [k, v === null ? null : parseRef(v).n])), floors: E.floors.map(F => ({ ...F, closed: F.closed ? text(F.closed) : null })) }])) } : {}),
    dropTables: Object.fromEntries(Object.entries(K('dropTable')).map(([id, { $file, ...T }]) => [id, T])),
    shops: Object.fromEntries(Object.entries(K('shop')).map(([id, { $file, ...Sh }]) => [id, { ...Sh, name: Sh.name || id, greeting: Sh.greeting ? text(Sh.greeting) : null, mugshot: Sh.mugshot ? parseRef(Sh.mugshot).n : null }])) };
  const migrations = Object.values(K('migration')).map(({ $file, ...m }) => m).sort((a, b) => a.from - b.from);
  const assets = Object.fromEntries([...(P.files || new Map())].filter(([f]) => fileType(f) === 'png')); // package pictures (scene stills, props): bytes, decoded on use
  return { scenario, areas, devices, nets, actors, chapters: K('chapter'), migrations, assets, meta: { id: M.id, type: M.type, title: M.title, version: M.version, saveSchema: M.saveSchema, engine: M.engine, dependencies: M.dependencies || [] } };
}

// ---------- saves ----------
// A save records the package it belongs to: S.package = { id, version, saveSchema }. assessSave decides what may happen
// to a slot before anything is written:
//   ok           same package, references all resolve — play
//   newerContent made with a later content version of the same saveSchema, and everything it points at exists here — play
//                (the slot says so)
//   migrate      an older saveSchema: the package's migrations ran on a copy and the copy resolves — the caller writes the
//                copy (the old one stays as .bak) and plays
//   newerSchema  made with a package whose saveSchema is higher — refused, kept untouched, the needed version named
//   foreign      another package's save — refused, kept
//   broken       its references don't resolve here (a downgrade to a version without its event / area …, or a damaged
//                save) — refused, kept, the problems listed
export function checkSaveRefs(S, C) {
  const bad = [], A = C.areas, ev = C.scenario.events, has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  const loc = (L, where) => {
    if (!L || typeof L !== 'object') return bad.push(`${where}: missing`);
    if (L.human && !has(A, L.human.area)) bad.push(`${where}: area ${L.human.area} doesn't exist`);
    if (L.human && !['x', 'y'].every(k => Number.isFinite(L.human[k]))) bad.push(`${where}: position`);
    if (L.mode === 'net' && !has(C.nets, L.net?.id) && !(L.net?.game && Number.isInteger(L.net.group))) bad.push(`${where}: Net ${L.net?.id} doesn't exist`);
    if (L.mode !== 'net' && L.mode !== 'human') bad.push(`${where}: mode`);
  };
  loc(S.location, 'location'); loc(S.checkpoint?.location, 'checkpoint');
  (S.returnStack || []).forEach((r, i) => {
    if (!has(C.devices, r.device)) bad.push(`return ${i}: device ${r.device} doesn't exist`);
    if (!has(A, r.area)) bad.push(`return ${i}: area ${r.area} doesn't exist`); else if (r.spawn && !has(A[r.area].spawns, r.spawn)) bad.push(`return ${i}: spawn ${r.spawn} doesn't exist in ${r.area}`);
    if (r.event && !has(ev, r.event)) bad.push(`return ${i}: event ${r.event} doesn't exist`);
  });
  if ((S.location?.mode === 'net') !== ((S.returnStack || []).length > 0)) bad.push('location and the way home disagree');
  for (const E of [S.event, S.checkpoint?.event]) if (E && !has(ev, E.id ?? E)) bad.push(`event ${E.id ?? E} doesn't exist`);
  for (const o of [S.objective, S.checkpoint?.objective]) if (o != null && !has(C.scenario.objectives, o)) bad.push(`objective ${o} doesn't exist`);
  if (S.chapter != null && !has(C.chapters, S.chapter)) bad.push(`chapter ${S.chapter} doesn't exist`);
  return bad;
}
export function assessSave(S, C) {
  const p = S?.package, m = C.meta;
  if (!p || typeof p !== 'object') return { state: 'broken', why: 'This save has no campaign record.', problems: ['package'] };
  if (p.id !== m.id) return { state: 'foreign', why: `This save belongs to ${p.id}.` };
  if (p.saveSchema > m.saveSchema) return { state: 'newerSchema', why: `Saved with ${p.id} ${p.version}. Install ${p.version} or newer to continue it.` };
  if (p.saveSchema < m.saveSchema) {
    const { save, log } = migrateSave(S, C), problems = checkSaveRefs(save, C);
    if (problems.length) return { state: 'broken', why: `This save couldn't be updated to ${m.version}. It is kept as it was.`, problems };
    save.package = { id: m.id, version: m.version, saveSchema: m.saveSchema };
    return { state: 'migrate', save, log, why: `Updated from ${p.version} to ${m.version}.` };
  }
  const problems = checkSaveRefs(S, C), newer = parseVer(p.version) && cmpVer(p.version, m.version) > 0;
  if (problems.length) return { state: 'broken', why: newer ? `Saved with ${p.id} ${p.version}, which has content ${m.version} lacks. Install ${p.version} or newer to continue it.` : `This save doesn't match ${m.title} ${m.version}. It is kept as it was.`, problems };
  if (newer) return { state: 'newerContent', save: S, why: `Saved with ${p.version}; playing with ${m.version}.` };
  if (parseVer(p.version) && cmpVer(p.version, m.version) < 0) return { state: 'ok', save: { ...S, package: { ...p, version: m.version } }, why: `Continued with ${m.version} (saved with ${p.version}).` }; // newer content, same save schema: the slot now records the content it is played with
  return { state: 'ok', save: S };
}
export function saveCompat(S, meta) { // kept for the shape-only check (no content at hand)
  const p = S.package; if (!p) return { ok: false, why: 'This save has no package record.' };
  if (p.id !== meta.id) return { ok: false, why: `This save belongs to ${p.id}.` };
  if (p.saveSchema > meta.saveSchema) return { ok: false, why: `Saved with ${p.id} ${p.version}. Install ${p.version} or newer to continue it.` };
  return { ok: true, migrate: p.saveSchema < meta.saveSchema };
}
export function migrateSave(S0, C) {
  const S = JSON.parse(JSON.stringify(S0)), log = [];
  const ren = (L, a, b) => { const i = L.indexOf(a); if (i >= 0) { if (L.includes(b)) L.splice(i, 1); else L[i] = b; return true; } return false; };
  const locs = () => [S.location, S.checkpoint?.location].filter(Boolean);
  for (const m of C.migrations) {
    if (m.from !== S.package.saveSchema) continue;
    for (const st of m.steps || []) {
      const [k, v] = Object.entries(st)[0];
      if (k === 'renameFlag') { ren(S.flags.story, v.from, v.to) || ren(S.flags.mission, v.from, v.to); }
      else if (k === 'removeFlag') { for (const L of [S.flags.story, S.flags.mission]) { const i = L.indexOf(v); if (i >= 0) L.splice(i, 1); } }
      else if (k === 'setFlag') { if (!v.if || holdsMini(v.if, S)) { if (!S.flags.story.includes(v.flag)) S.flags.story.push(v.flag); } }
      else if (k === 'renameObjective') { if (S.objective === v.from) S.objective = v.to; if (S.checkpoint?.objective === v.from) S.checkpoint.objective = v.to; }
      else if (k === 'renameClaim') ren(S.claims, v.from, v.to);
      else if (k === 'renameEncounter') { if (S.encounters[v.from]) { S.encounters[v.to] = S.encounters[v.from]; delete S.encounters[v.from]; } }
      else if (k === 'renameItem') { const I = S.inventory.items; if (v.from in I) { I[v.to] = (I[v.to] || 0) + I[v.from]; delete I[v.from]; } ren(S.inventory.keyItems, v.from, v.to); }
      else if (k === 'renameArea') { for (const L of locs()) if (L.human?.area === v.from) L.human.area = v.to; for (const r of S.returnStack || []) if (r.area === v.from) r.area = v.to; }
      else if (k === 'renameSpawn') { for (const r of S.returnStack || []) if (r.area === v.area && r.spawn === v.from) r.spawn = v.to; }
      else if (k === 'moveSpawn') { for (const L of locs()) if (L.human?.area === v.area) Object.assign(L.human, v.at); }
      else if (k === 'renameEvent') { for (const E of ['event']) { if (S[E]?.id === v.from) S[E].id = v.to; else if (S[E] === v.from) S[E] = v.to; } if (S.checkpoint?.event === v.from) S.checkpoint.event = v.to; for (const r of S.returnStack || []) if (r.event === v.from) r.event = v.to; }
      else if (k === 'renameChapter') { if (S.chapter === v.from) S.chapter = v.to; }
      else if (k === 'renameDevice') { for (const r of S.returnStack || []) if (r.device === v.from) r.device = v.to; }
      else if (k === 'renameNet') { for (const L of locs()) if (L.net?.id === v.from) L.net.id = v.to; }
      log.push(k);
    }
    S.package.saveSchema = m.to;
  }
  return { save: S, log };
}
function holdsMini(c, S) { if (c.flag) return S.flags.story.includes(c.flag) || S.flags.mission.includes(c.flag); if (c.notFlag) return !holdsMini({ flag: c.notFlag }, S); if (c.claim) return S.claims.includes(c.claim); if (c.all) return c.all.every(x => holdsMini(x, S)); if (c.any) return c.any.some(x => holdsMini(x, S)); return false; }

// The whole check, for the importer: bytes → { ok, P, content, errors, warnings }.
export async function loadPackage(bytes, catalog) {
  const Z = await readPackageZip(bytes); if (Z.errors.length) return { ok: false, errors: Z.errors, warnings: [] };
  const P = await parsePackage(Z.files), V = validatePackage(P, catalog);
  if (V.errors.length) return { ok: false, errors: V.errors, warnings: V.warnings };
  return { ok: true, P, content: compilePackage(P), errors: [], warnings: V.warnings, bytes: [...Z.files.values()].reduce((a, b) => a + b.length, 0) };
}
