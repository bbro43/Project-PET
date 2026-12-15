// Installed Story Mode campaign packages, kept in this device's IndexedDB (database project-pet-story). Nothing is
// uploaded. A record keeps the package ZIP exactly as imported plus the details Settings lists; the ZIP is checked again
// every time it is loaded. Installing is one IndexedDB transaction: until it commits, the previously installed version
// stays as it was, so a failed or interrupted update never leaves a half-written package.
const DB = 'project-pet-story', STORE = 'packages';

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode); let out;
    try { out = fn(t.objectStore(STORE), t); } catch (e) { try { t.abort(); } catch {} db.close(); reject(e); return; }
    t.oncomplete = () => { db.close(); resolve(typeof IDBRequest !== "undefined" && out instanceof IDBRequest ? out.result : out); };
    t.onabort = () => { db.close(); reject(t.error || new Error('install interrupted')); };
    t.onerror = () => {};
  });
}
// test hook: { failInstall: true } aborts the next install after its write, as an interrupted update would
export const storeTest = { failInstall: false };
export function installPackage(rec) {
  return tx('readwrite', (s, t) => { const r = s.put(rec); if (storeTest.failInstall) { storeTest.failInstall = false; r.onsuccess = () => t.abort(); } return r; });
}
export const getPackage = id => tx('readonly', s => s.get(id));
export const removePackage = id => tx('readwrite', s => s.delete(id));
export async function listPackages() {
  const all = await tx('readonly', s => s.getAll());
  return (all || []).map(({ zip, ...info }) => info).sort((a, b) => a.title.localeCompare(b.title));
}
