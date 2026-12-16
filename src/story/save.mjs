// Story Mode saves (Checkpoint C, 15 Dec 2026): five independent slots, each one versioned JSON document under its own
// key. Nothing here touches the sandbox PET's keys: a slot carries its own folders, Navi Customizer boards and karma (read
// and written through src/ui/kv.mjs while the slot is active).
//
// Writes are safe: the new text is written to `<key>.tmp`, read back and parsed, the old save is kept as `<key>.bak`, and
// only then is `<key>` replaced. If any step fails the previous save is untouched and the write reports false. Loading
// falls back to `.bak` when the main copy is damaged. A save from a newer format is refused and never overwritten.
import { normalizeEconomy } from './economy.mjs';
export const SAVE_FORMAT = 'pet.story';
export const SAVE_VERSION = 1;
export const SLOTS = 5;
// Five slots per campaign (owner, 15 Dec 2026): a package's slots are keyed by its package ID, so a campaign and an
// expansion (or two campaigns) never share a slot. The development test scenario keeps the original keys
// (pet.story.v1.slotN, the "legacy" slots): only the dev preview ever wrote them, packages never read, migrate or delete them.
export const slotKey = (n, ns = null) => ns ? `pet.story.v${SAVE_VERSION}.${ns}.slot${n}` : `pet.story.v${SAVE_VERSION}.slot${n}`;
export const lastKey = (ns = null) => ns ? `pet.story.last.${ns}` : 'pet.story.last';
export const LAST_KEY = lastKey();

const store = () => globalThis.localStorage;
const clone = o => JSON.parse(JSON.stringify(o));

// A New Game (owner, 15 Dec 2026): MegaMan, base HP, 0 Zenny, karma 500 (Neutral), both boards blank, no programs, no
// transformation, no SubChips, the starter folder (the game's own first folder, data passed in) owned and equipped.
export function newSave({ slot, campaign, start, folder, app = '', pkg = null }) {
  const chips = {}; for (const [n, c] of folder) chips[`${n} ${c}`] = (chips[`${n} ${c}`] || 0) + 1;
  return normalizeEconomy({ // the starter folder's chips are registered in the slot's Library
    format: SAVE_FORMAT, version: SAVE_VERSION, slot, campaign: campaign.id, chapter: campaign.chapter ?? null,
    package: pkg ? { id: pkg.id, version: pkg.version, saveSchema: pkg.saveSchema } : null, // the campaign package and content version (src/story/package.mjs saveCompat)
    event: null, // { id, step } of an unfinished event (resumes at its checkpoint; see checkpoint)
    objective: campaign.objective ?? null,
    flags: { story: [], mission: [] }, claims: [], encounters: {}, // completed / attempted encounters by ID
    inventory: { items: {}, keyItems: [], passcodes: [], purchases: [], mystery: [], chips, programs: {}, subchips: { have: {}, max: 4 } },
    library: null, shops: {}, trades: [], // the slot's own Chip Library (src/story/economy.mjs), merchant stock bought, trades done
    zenny: 0,
    pet: { // the slot's copies of the PET save keys (src/ui/kv.mjs PROFILE_KEYS)
      'pet.folders.v1': { equipped: 0, folders: [{ name: 'LanFldr', chips: folder.map(c => [...c]) }, null, null] },
      'pet.navicust.v1': { parts: [], parts2: [], compressed: [], player: 'megaman' },
      'pet.karma.v1': { value: 500, hpLost: 0, chips: {}, combos: [] },
    },
    navi: { primary: 'megaman', hp: null }, // hp null = full
    guest: null, // the active temporary Navi (a guest record id) or null; the player's own Navi, folders and NaviCust are never touched by it
    transformation: null, displaced: [], // a story transformation on Board 2 and the programs it moved (future)
    location: { mode: 'human', human: { ...start }, net: null },
    returnStack: [], // [{ device, area, spawn, at, event }]
    checkpoint: { location: { mode: 'human', human: { ...start }, net: null }, objective: campaign.objective ?? null, event: null },
    playtime: 0, savedAt: null, app,
  });
}

// Checks a save's shape and references (areas, net destinations). Returns a list of problems (empty = valid).
export function checkSave(S, { areas = null, nets = null } = {}) { // refs may be null // without areas / nets only the shape is checked
  const bad = [];
  if (!S || typeof S !== 'object') return ['not a save'];
  if (S.format !== SAVE_FORMAT) bad.push('format');
  if (!Number.isInteger(S.version) || S.version < 1) bad.push('version');
  for (const k of ['flags', 'inventory', 'pet', 'location', 'checkpoint']) if (!S[k] || typeof S[k] !== 'object') bad.push(k);
  if (bad.length) return bad;
  if (!Array.isArray(S.flags.story) || !Array.isArray(S.claims) || !Array.isArray(S.returnStack)) bad.push('lists');
  const L = S.location; if (L.mode !== 'human' && L.mode !== 'net') bad.push('location.mode');
  if (areas && L.human && !areas[L.human.area]) bad.push(`unknown area ${L.human.area}`);
  if (L.mode === 'net' && (!L.net || (nets && !nets[L.net.id]))) bad.push(`unknown net ${L.net?.id}`);
  for (const k of ['x', 'y']) if (L.human && !Number.isFinite(L.human[k])) bad.push('location.human.' + k);
  return bad;
}

// Future formats migrate here, one version at a time (none yet). Saves from before the chip economy (Checkpoint E1) get its
// fields: the Library registers the chips they own.
export function migrate(S) { return S?.inventory ? normalizeEconomy(S) : S; }

// Reads a slot: { state: 'empty' | 'ok' | 'damaged' | 'newer', save, from: 'main' | 'bak' }.
export function readSlot(n, refs, ns = null) {
  const parse = k => { try { const t = store()?.getItem(k); return t == null ? undefined : JSON.parse(t); } catch { return null; } };
  const main = parse(slotKey(n, ns));
  if (main === undefined && parse(slotKey(n, ns) + '.bak') === undefined) return { state: 'empty' };
  for (const [S, from] of [[main, 'main'], [parse(slotKey(n, ns) + '.bak'), 'bak']]) {
    if (!S) continue;
    if (S.format === SAVE_FORMAT && S.version > SAVE_VERSION) return { state: 'newer', save: null, version: S.version };
    const M = migrate(S); if (!checkSave(M, refs || {}).length) return { state: 'ok', save: M, from };
  }
  return { state: 'damaged' };
}

// Writes a slot safely (see above). Returns true when the new save is in place.
export function writeSlot(n, S, ns = null, opts = {}) {
  const k = slotKey(n, ns), ls = store(); if (!ls) return false;
  if (opts.gen != null && slotGen(n, ns) !== opts.gen) return false; // the slot was deleted or replaced since this session began (F31)
  try {
    const cur = ls.getItem(k); if (cur) { try { const o = JSON.parse(cur); if (o?.format === SAVE_FORMAT && o.version > SAVE_VERSION) return false; } catch {} } // never overwrite a newer save
    const text = JSON.stringify(S);
    ls.setItem(k + '.tmp', text);
    if (ls.getItem(k + '.tmp') !== text) throw new Error('read-back');
    JSON.parse(ls.getItem(k + '.tmp'));
    if (cur) ls.setItem(k + '.bak', cur);
    ls.setItem(k, text);
    ls.removeItem(k + '.tmp');
    return true;
  } catch { try { ls.removeItem(k + '.tmp'); } catch {} return false; }
}
export function copySlot(from, to, ns = null) { const r = readSlot(from, null, ns); if (r.state !== 'ok') return false; if (!writeSlot(to, { ...clone(r.save), slot: to }, ns)) return false; bumpGen(to, ns); return true; }
// F31: a slot's write generation. Deleting (or overwriting by New Game or a copy) bumps it, so a session that was playing
// the old save can't write it back: commits carry the generation they started from and are refused once it has moved on.
export function slotGen(n, ns = null) { try { return +(store()?.getItem(slotKey(n, ns) + '.gen') || 0); } catch { return 0; } }
export function bumpGen(n, ns = null) { try { store()?.setItem(slotKey(n, ns) + '.gen', String(slotGen(n, ns) + 1)); return true; } catch { return false; } }
// F31 Delete Save: removes exactly this campaign's slot (main copy, .bak, .tmp) and nothing else. All or nothing: if any
// step fails the slot is put back as it was and false is returned.
export function deleteSlot(n, ns = null) {
  const ls = store(), k = slotKey(n, ns); if (!ls) return false;
  const keep = {}; for (const s of ['', '.bak', '.tmp']) keep[s] = ls.getItem(k + s);
  try {
    if (!bumpGen(n, ns)) throw new Error('gen');
    for (const s of ['', '.bak', '.tmp']) ls.removeItem(k + s);
    for (const s of ['', '.bak', '.tmp']) if (ls.getItem(k + s) != null) throw new Error('still there');
    return true;
  } catch { try { for (const [s, v] of Object.entries(keep)) if (v != null) ls.setItem(k + s, v); } catch {} return false; }
}
export function eraseSlot(n, ns = null) { const ls = store(); try { for (const s of ['', '.bak', '.tmp']) ls?.removeItem(slotKey(n, ns) + s); return true; } catch { return false; } }

// The kv profile for a slot's working copy (src/ui/kv.mjs): reads and writes S.pet in memory; persisted with the slot.
export function slotProfile(S) {
  return { get: k => S.pet[k] == null ? null : JSON.stringify(S.pet[k]), set: (k, v) => { try { S.pet[k] = JSON.parse(v); S.dirty = true; return true; } catch { return false; } }, remove: k => { delete S.pet[k]; } };
}
// A detached copy of a slot's build for other modes (NetBattle, Virus Busting, Survival — the future loadout picker):
// changes to it never reach the slot. Guest overrides and temporary story transformations are not carried.
export function detachedLoadout(S) {
  const pet = clone(S.pet); if (S.guest?.restore) { pet['pet.navicust.v1'] = clone(S.guest.restore.navicust); pet['pet.folders.v1'] = clone(S.guest.restore.folders); }
  return { pet, profile: { get: k => pet[k] == null ? null : JSON.stringify(pet[k]), set: (k, v) => { try { pet[k] = JSON.parse(v); } catch {} return true; }, remove: k => { delete pet[k]; } } };
}
