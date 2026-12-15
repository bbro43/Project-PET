// Story Mode Battle Chip economy (owner, 15 Dec 2026, Checkpoints E1–E4): one save slot's chip ownership, its own Chip
// Library, battle rewards (campaign guarantees and the games' own enemy drop tables) and merchants. Nothing here touches
// the sandbox: the unrestricted Library, Pack and Cyberspace inventory are untouched (src/ui/library.mjs without `known`).
//
// Save fields (all per slot, src/story/save.mjs):
//   inventory.chips     { "Cannon A": count }   owned now; a folder may hold no more copies of a chip + code than this
//   library.chips       { "Cannon": ["A", "*"] } every chip and code ever obtained (kept after the chip is gone)
//   library.pa          ["Z-Saber"]             Program Advances performed (formed on the Custom Screen)
//   inventory.subchips  { have: { MiniEnrg: n }, max }   inventory.programs { "id.variant": n }   inventory.items { id: n }
//   shops               { shopId: { "<entry index>": bought } }   inventory.purchases [{ shop, entry, what, price, at }]
//   claims              guaranteed rewards already given (once per claim ID, ever)
import { ALL_CHIPS, LIB_SECTIONS } from '../battle/chiplist.mjs';

export const ZENNY_MAX = 999999;
export const SUBCHIP_NAMES = ['MiniEnrg', 'FullEnrg', 'SneakRun', 'Untrap', 'LocEnemy', 'Unlocker'];
const split = key => { const i = key.lastIndexOf(' '); return [key.slice(0, i), key.slice(i + 1)]; };

// The Library's entries: every standard, Mega and Giga chip the app has and every Program Advance, in the LIBRARY's
// order (src/ui/library.mjs pages); a chip without codes or outside the Library (secret records) doesn't count.
export const LIBRARY_ENTRIES = Object.fromEntries(LIB_SECTIONS.map(sec => [sec, ALL_CHIPS.filter(c => c.section === sec && c.name && !c.hidden).map(c => c.name)]));

// Older saves (written before E1) get the new fields; the starter folder they own is registered (it was obtained).
export function normalizeEconomy(S) {
  const I = S.inventory || (S.inventory = {});
  I.chips ||= {}; I.programs ||= {}; I.items ||= {}; I.purchases ||= []; I.mystery ||= [];
  if (!I.subchips || Array.isArray(I.subchips.have)) I.subchips = { have: {}, max: I.subchips?.max ?? 4 };
  S.shops ||= {}; S.trades ||= [];
  if (!S.library) { S.library = { chips: {}, pa: [] }; for (const k of Object.keys(I.chips)) if (I.chips[k] > 0) registerChip(S, ...split(k)); }
  return S;
}

// Registers a chip and code in the slot's Library. Returns { newChip, newCode } (a new chip is also a new code).
export function registerChip(S, name, code) {
  const L = (S.library ||= { chips: {}, pa: [] }).chips, have = L[name];
  if (!have) { L[name] = [code]; return { newChip: true, newCode: true }; }
  if (!have.includes(code)) { have.push(code); return { newChip: false, newCode: true }; }
  return { newChip: false, newCode: false };
}
export function registerPA(S, name) { const P = (S.library ||= { chips: {}, pa: [] }).pa; if (P.includes(name)) return false; P.push(name); return true; }
// Adds chips to the slot's inventory (never the folder) and registers them.
export function gainChip(S, key, n = 1) { const [name, code] = split(key); S.inventory.chips[key] = (S.inventory.chips[key] || 0) + n; return registerChip(S, name, code); }

// What the slot's Library shows and its completion: per section, entries seen / total and the percentage; codes seen.
export function libraryStats(S) {
  const L = S.library || { chips: {}, pa: [] }, out = {};
  let seen = 0, total = 0;
  for (const sec of LIB_SECTIONS) {
    const E = LIBRARY_ENTRIES[sec], n = sec === 'pa' ? E.filter(x => L.pa.includes(x)).length : E.filter(x => L.chips[x]).length;
    out[sec] = { seen: n, total: E.length, percent: E.length ? Math.floor(100 * n / E.length) : 0 }; seen += n; total += E.length;
  }
  const codes = Object.values(L.chips).reduce((a, c) => a + c.length, 0), allCodes = ALL_CHIPS.filter(c => c.name && !c.hidden && ['standard', 'mega', 'giga'].includes(c.section)).reduce((a, c) => a + c.codes.length, 0);
  const owned = Object.entries(S.inventory?.chips || {}).filter(([, n]) => n > 0).length;
  return { ...out, overall: { seen, total, percent: total ? Math.floor(100 * seen / total) : 0 }, codes: { seen: codes, total: allCodes }, owned, formerly: Object.keys(L.chips).filter(name => !Object.entries(S.inventory?.chips || {}).some(([k, n]) => n > 0 && split(k)[0] === name)) };
}
export const libraryKnown = S => ({ chips: new Set(Object.keys(S.library?.chips || {})), pa: new Set(S.library?.pa || []) });

// ---------- rewards ----------
// A reward text (data/story/drops.mjs and package reward tables): "<Chip> <Code>", "z<n>", "hp<n>", "!…" (gives nothing).
export function parseReward(t) {
  if (!t || t[0] === '!') return { kind: 'none', why: t };
  let m = /^z(\d+)$/.exec(t); if (m) return { kind: 'zenny', n: +m[1] };
  m = /^hp(\d+)$/.exec(t); if (m) return { kind: 'hp', n: +m[1] };
  const [name, code] = split(t); return { kind: 'chip', name, code, n: 1 };
}
// The games' drop roll (BN6 sub_80AA910 mode 0; BN5, BN4, BN3 the same code): one enemy picked at random from every enemy
// in the battle, its table's half by MegaMan's HP (above 3/8 of max: the first), the tier from the level table by the
// busting level (S = 11) and a random 0–15, then the first or second reward of the tier's pair. rng() → [0, 1).
export function rollDrop(D, keys, { level, hp, maxHp }, rng = Math.random) {
  const known = keys.filter(k => D.enemies[k]); if (!known.length) return null;
  const key = known[Math.floor(rng() * known.length)], t = D.enemies[key], T = D.tables[t], half = D.halves[t.split(':')[0]];
  const L = Math.max(0, Math.min(11, level | 0)), hurt = hp <= 3 * (maxHp >> 3);
  const i = (D.levels[L][Math.floor(rng() * 16)] >> 1) + (rng() < 0.5 ? 0 : 1) + (hurt ? half : 0);
  return { enemy: key, table: t, index: i, text: D.rewards[T[i]] };
}
// An authored drop table (records kind "dropTable"): { entries: [{ reward, weight?, minLevel?, maxLevel?, hurt? }] }.
export function rollAuthored(T, { level, hp, maxHp }, rng = Math.random) {
  const hurt = hp <= 3 * (maxHp >> 3);
  const E = (T?.entries || []).filter(e => (e.minLevel ?? 1) <= level && level <= (e.maxLevel ?? 11) && (e.hurt == null || e.hurt === hurt));
  const sum = E.reduce((a, e) => a + (e.weight ?? 1), 0); if (!sum) return null;
  let r = rng() * sum; for (const e of E) { r -= e.weight ?? 1; if (r < 0) return { text: e.reward }; }
  return { text: E[E.length - 1].reward };
}

// The rewards of one won battle, before they are given (the RESULT screen shows them, then applyRewards gives them).
// X: the compiled encounter. battle: { enemies: ["Family/version" | "navi:Name/variant"], level, hp, maxHp }.
// Ordinary rewards (the drop roll) are skipped for: encounters with drops "none", outcomes scripted / witnessed / escape,
// and the battle in which a guaranteed reward is given (that reward takes the reward screen, so the two never duplicate),
// unless the encounter sets drops.withReward. Guaranteed rewards are given once per claim ID, ever.
export function battleRewards(S, X, battle, { drops, tables = {} } = {}, rng = Math.random) {
  const items = [], seen = { chips: new Map() };
  const flag = it => { if (it.kind !== 'chip') return it; const L = S.library?.chips?.[it.name], local = seen.chips.get(it.name) || [];
    const newChip = !L && !local.length, newCode = newChip || (!(L || []).includes(it.code) && !local.includes(it.code)); local.push(it.code); seen.chips.set(it.name, local); return { ...it, newChip, newCode }; };
  const G = X.reward && !S.claims.includes(X.reward.claim) ? X.reward : null;
  if (G) items.push(...grantItems(G).map(flag));
  const D = X.drops ?? 'rom', type = X.outcome?.type;
  const ordinary = D !== 'none' && !['scripted', 'witnessed', 'escape'].includes(type) && (!G || D?.withReward);
  if (ordinary) {
    const rolls = [];
    if ((D === 'rom' || D?.mode === 'add') && drops) { const r = rollDrop(drops, battle.enemies, battle, rng); if (r) rolls.push(r); }
    if (D?.table) { const r = rollAuthored(tables[D.table], battle, rng); if (r) rolls.push(r); }
    for (const r of rolls) { const it = parseReward(r.text); if (it.kind !== 'none') items.push(flag({ ...it, ordinary: true })); }
  }
  return { items, guaranteed: G ? G.claim : null, screen: !!G || ordinary }; // screen false: an exempt battle shows no RESULT window
}
export function grantItems(G) {
  const out = [];
  for (const [k, n] of Object.entries(G.chips || {})) { const [name, code] = split(k); out.push({ kind: 'chip', name, code, n }); }
  if (G.zenny) out.push({ kind: 'zenny', n: G.zenny });
  for (const [k, n] of Object.entries(G.subchips || {})) out.push({ kind: 'subchip', name: k, n });
  for (const [k, n] of Object.entries(G.programs || {})) out.push({ kind: 'program', key: k, n });
  for (const [k, n] of Object.entries(G.items || {})) out.push({ kind: 'item', id: k, n });
  if (G.hp) out.push({ kind: 'hp', n: G.hp });
  return out;
}
// Gives the items. A guaranteed reward's claim is recorded with them (a second call with the same claim gives nothing);
// HP goes to `heal(n)` (the battle's current HP). Returns what was given.
export function applyRewards(S, { items, guaranteed }, heal = () => {}) {
  if (guaranteed) { if (S.claims.includes(guaranteed)) items = items.filter(i => i.ordinary); else S.claims.push(guaranteed); }
  for (const it of items) giveItem(S, it, heal);
  return items;
}
export function giveItem(S, it, heal = () => {}) {
  const I = S.inventory;
  if (it.kind === 'chip') gainChip(S, `${it.name} ${it.code}`, it.n || 1);
  else if (it.kind === 'zenny') S.zenny = Math.min(ZENNY_MAX, (S.zenny || 0) + it.n);
  else if (it.kind === 'hp') heal(it.n);
  else if (it.kind === 'subchip') I.subchips.have[it.name] = Math.min(I.subchips.max, (I.subchips.have[it.name] || 0) + (it.n || 1));
  else if (it.kind === 'program') I.programs[it.key] = (I.programs[it.key] || 0) + (it.n || 1);
  else if (it.kind === 'item') I.items[it.id] = (I.items[it.id] || 0) + (it.n || 1);
}

// ---------- merchants ----------
// A shop record: { name, stock: [{ chip | subchip | program | item, price, stock?: n (unlimited when left out), when? }] }.
// Stock is kept per slot (S.shops[shopId][entry] = bought). `holds(condition)` tests an entry's `when` (story progress,
// postgame flags). Returns the entries on sale now with how many are left (null = unlimited) and how many the slot has.
export function shopStock(S, id, shop, holds = () => true) {
  const B = S.shops[id] || {};
  return (shop.stock || []).map((e, i) => ({ ...e, entry: i, left: e.stock == null ? null : Math.max(0, e.stock - (B[i] || 0)), owned: owned(S, e) }))
    .filter(e => !e.when || holds(e.when));
}
export function owned(S, e) {
  const I = S.inventory;
  if (e.chip) return I.chips[e.chip] || 0;
  if (e.subchip) return I.subchips.have[e.subchip] || 0;
  if (e.program) return I.programs[e.program] || 0;
  return I.items[e.item] || 0;
}
// Buys one: { ok, why? ('zenny' not enough, 'stock' sold out, 'full' SubChips at their carry limit), given }.
export function buy(S, id, shop, entry, at = 0) {
  const e = shop.stock?.[entry]; if (!e) return { ok: false, why: 'none' };
  const B = (S.shops[id] ||= {}), left = e.stock == null ? Infinity : e.stock - (B[entry] || 0);
  if (left <= 0) return { ok: false, why: 'stock' };
  if ((S.zenny || 0) < e.price) return { ok: false, why: 'zenny' };
  if (e.subchip && (S.inventory.subchips.have[e.subchip] || 0) >= S.inventory.subchips.max) return { ok: false, why: 'full' };
  S.zenny -= e.price; B[entry] = (B[entry] || 0) + 1;
  const it = e.chip ? { kind: 'chip', ...Object.fromEntries([['name', split(e.chip)[0]], ['code', split(e.chip)[1]]]), n: 1 } : e.subchip ? { kind: 'subchip', name: e.subchip, n: 1 } : e.program ? { kind: 'program', key: e.program, n: 1 } : { kind: 'item', id: e.item, n: 1 };
  const reg = it.kind === 'chip' ? gainChip(S, e.chip, 1) : (giveItem(S, it), null);
  S.inventory.purchases.push({ shop: id, entry, what: e.chip || e.subchip || e.program || e.item, price: e.price, at });
  return { ok: true, given: { ...it, ...(reg ? { newChip: reg.newChip, newCode: reg.newCode } : {}) } };
}

// ---------- trades ----------
// A chip trade: { id, give: { chips: { "Cannon A": 1 }, zenny }, get: grant ({ chips, zenny, items, programs, subchips }),
// repeat }. Done once per ID unless `repeat`. Refused (nothing changes) when the slot lacks what it gives, or when taking
// the chips would leave a saved folder holding more copies than the slot owns. Returns { ok, why?, given }.
export function applyTrade(S, T) {
  if (!T?.id) return { ok: false, why: 'id' };
  S.trades ||= [];
  if (!T.repeat && S.trades.includes(T.id)) return { ok: false, why: 'done' };
  const give = T.give || {}, I = S.inventory;
  for (const [k, n] of Object.entries(give.chips || {})) if ((I.chips[k] || 0) < n) return { ok: false, why: 'missing', chip: k };
  if ((S.zenny || 0) < (give.zenny || 0)) return { ok: false, why: 'zenny' };
  const folders = S.pet?.['pet.folders.v1']?.folders || [];
  for (const [k, n] of Object.entries(give.chips || {})) { const [name, code] = split(k); for (const F of folders) if (F && F.chips.filter(c => c[0] === name && c[1] === code).length > (I.chips[k] || 0) - n) return { ok: false, why: 'inFolder', chip: k }; }
  for (const [k, n] of Object.entries(give.chips || {})) { I.chips[k] -= n; if (!I.chips[k]) delete I.chips[k]; }
  if (give.zenny) S.zenny -= give.zenny;
  const given = grantItems(T.get || {}).map(it => { if (it.kind === 'chip') { const r = gainChip(S, `${it.name} ${it.code}`, it.n || 1); return { ...it, newChip: r.newChip, newCode: r.newCode }; } giveItem(S, it); return it; });
  if (!S.trades.includes(T.id)) S.trades.push(T.id);
  return { ok: true, given };
}
