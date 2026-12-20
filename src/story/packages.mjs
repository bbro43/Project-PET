// Story Mode packages on this device: import (check, then install in one transaction), update, replace, remove, load for
// play, and Story save backups. The UI (src/ui/app.mjs, Settings → Story Mode) calls these; nothing here touches the
// sandbox PET, Cyberspace or Survival.
import { loadPackage, cmpVer, ENGINE_API } from './package.mjs';
import { installPackage, getPackage, removePackage, listPackages } from './store.mjs';
import { engineCatalog } from './catalog.mjs';
import { SAVE_FORMAT, SAVE_VERSION, SLOTS, slotKey, checkSave, writeSlot } from './save.mjs';

const catalog = async () => { const L = await listPackages(); return { ...engineCatalog(), installed: Object.fromEntries(L.map(p => [p.id, p.version])) }; };
const firstSection = (md, v) => { const S = (md || '').split(/^(?=## )/m).filter(p => p.startsWith('## ')); return (S.find(p => v && p.startsWith('## ' + v + ' ')) || S.find(p => v && p.startsWith('## ' + v)) || S.at(-1) || '').trim(); }; // this version's changelog entry (changelogs add entries at the end)

// Step 1: check a file. Returns { ok, errors, warnings, plan } — nothing is written. plan.action: install | update |
// reinstall | downgrade, with the installed record (if any) and the slots that use the package.
export async function checkPackageFile(bytes) {
  const L = await loadPackage(bytes, await catalog());
  if (!L.ok) return { ok: false, errors: L.errors, warnings: L.warnings };
  const m = L.content.meta, cur = await getPackage(m.id).catch(() => null);
  const action = !cur ? 'install' : cmpVer(m.version, cur.version) > 0 ? 'update' : cmpVer(m.version, cur.version) === 0 ? 'reinstall' : 'downgrade';
  return { ok: true, errors: [], warnings: L.warnings, L, plan: { action, meta: m, installed: cur ? { version: cur.version, saveSchema: cur.saveSchema } : null, slots: slotsUsing(m.id) } };
}
// Step 2: install what step 1 checked. One IndexedDB transaction: on failure the installed version is untouched.
export async function installChecked(checked, bytes) {
  const m = checked.L.content.meta, P = checked.L.P, changelog = P.files.has('changelog.md') ? new TextDecoder().decode(P.files.get('changelog.md')) : '';
  const cur = await getPackage(m.id).catch(() => null);
  await installPackage({ id: m.id, title: m.title, type: m.type, version: m.version, saveSchema: m.saveSchema, engine: m.engine, dependencies: m.dependencies,
    author: P.manifest.author || '', description: P.manifest.description || '', size: bytes.length, unpacked: checked.L.bytes, changelog, whatsNew: firstSection(changelog, m.version),
    installedAt: new Date().toISOString(), previousVersion: cur?.version || null, zip: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
  return m;
}
// Remove: the package only. Its slots stay (they say which package they need).
export async function removeInstalled(id) { await removePackage(id); return slotsUsing(id); }
export { listPackages };

// Load an installed package for play: checked again from its stored ZIP (and against what else is installed).
export async function loadInstalled(id) {
  const rec = await getPackage(id); if (!rec) return { ok: false, errors: [`${id} isn't installed.`] };
  const L = await loadPackage(new Uint8Array(rec.zip), await catalog());
  return L.ok ? { ok: true, content: L.content, record: rec } : { ok: false, errors: L.errors };
}

// The slots that hold a save for a package (by its key namespace).
export function slotsUsing(id) { const ls = globalThis.localStorage, out = []; for (let n = 1; n <= SLOTS; n++) if (ls?.getItem(slotKey(n, id)) != null) out.push(n); return out; }

// ---------- Story save backups ----------
// One JSON file with every Story slot of every campaign (and the dev test's legacy slots), independent of packages.
export function exportSaves(app = '') {
  const ls = globalThis.localStorage, slots = {};
  for (let i = 0; i < (ls?.length || 0); i++) { const k = ls.key(i); if (/^pet\.story\.v\d+\.(.+\.)?slot\d$/.test(k)) { try { slots[k] = JSON.parse(ls.getItem(k)); } catch {} } }
  return { format: 'pet.story.backup', version: 1, exportedAt: new Date().toISOString(), app, engine: ENGINE_API, slots };
}
// Check a backup file: { ok, error?, items: [{ key, ns, n, save, replaces, problem? }] }. Nothing is written.
export function checkBackup(text) {
  let B; try { B = JSON.parse(text); } catch { return { ok: false, error: "That file isn't a Story save backup (not JSON)." }; }
  if (B?.format !== 'pet.story.backup' || !B.slots || typeof B.slots !== 'object') return { ok: false, error: "That file isn't a Story save backup." };
  if (B.version > 1) return { ok: false, error: 'That backup was made by a newer version of the app.' };
  const ls = globalThis.localStorage, items = [];
  for (const [key, S] of Object.entries(B.slots)) {
    const m = /^pet\.story\.v(\d+)\.(?:(.+)\.)?slot(\d)$/.exec(key);
    if (!m || +m[3] < 1 || +m[3] > SLOTS) { items.push({ key, problem: 'not a slot' }); continue; }
    if (S?.format === SAVE_FORMAT && S.version > SAVE_VERSION) { items.push({ key, problem: 'saved by a newer app' }); continue; }
    const bad = checkSave(S, {}); if (bad.length) { items.push({ key, problem: `damaged (${bad[0]})` }); continue; }
    if ((m[2] || null) !== (S.package?.id || null) && !(m[2] == null && !S.package)) { items.push({ key, problem: 'slot and campaign disagree' }); continue; }
    items.push({ key, ns: m[2] || null, n: +m[3], save: S, replaces: ls?.getItem(key) != null });
  }
  return { ok: items.some(i => !i.problem), items, error: items.some(i => !i.problem) ? null : 'No usable saves in that backup.' };
}
// Write the usable slots of a checked backup (each through the safe slot write: the old save kept as .bak).
export function restoreBackup(checked) { let n = 0; for (const it of checked.items) if (!it.problem && writeSlot(it.n, it.save, it.ns)) n++; return n; }
