import assert from 'node:assert/strict';
import { test } from 'node:test';

// A small in-memory localStorage for the storage tests.
const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m }; };

test('kv: without a profile every key is localStorage; with one, only the save keys go to the profile', async () => {
  const ls = mem(); globalThis.localStorage = ls;
  const { kv, setProfile, PROFILE_KEYS } = await import('../src/ui/kv.mjs');
  kv.set('pet.folders.v1', 'cyber'); kv.set('project-pet:prefs', 'p');
  assert.equal(ls.getItem('pet.folders.v1'), 'cyber');
  const slot = new Map(); setProfile({ get: k => slot.get(k) ?? null, set: (k, v) => slot.set(k, v), remove: k => slot.delete(k) });
  for (const k of PROFILE_KEYS) kv.set(k, 'story');
  kv.set('project-pet:prefs', 'p2');
  assert.equal(ls.getItem('pet.folders.v1'), 'cyber', 'the sandbox folders are untouched while a story is active');
  assert.equal(kv.get('pet.navicust.v1'), 'story'); assert.equal(ls.getItem('project-pet:prefs'), 'p2', 'settings stay shared');
  setProfile(null); assert.equal(kv.get('pet.folders.v1'), 'cyber');
});

test('kv: folders, Navi Customizer and karma saves follow the active profile', async () => {
  const ls = mem(); globalThis.localStorage = ls;
  const { setProfile } = await import('../src/ui/kv.mjs');
  const { loadFolders, saveFolders } = await import('../src/ui/folder.mjs');
  const { loadNaviCust, saveNaviCust } = await import('../src/ui/navicust.mjs');
  const { loadPet, savePet } = await import('../src/battle/karma.mjs');
  saveFolders({ equipped: 0, folders: [{ name: 'Cyber', chips: [] }] }); savePet({ value: 700 }); saveNaviCust({ parts: [], parts2: [], player: 'megaman' });
  const before = [...ls._m.entries()].sort().join('|');
  const slot = new Map(); setProfile({ get: k => slot.get(k) ?? null, set: (k, v) => slot.set(k, v), remove: k => slot.delete(k) });
  assert.equal(loadPet().value, 500, 'a story starts from its own karma'); assert.equal(loadFolders([['Cannon', 'A']]).folders[0].name, 'LanFldr');
  saveFolders({ equipped: 0, folders: [{ name: 'Story', chips: [] }] }); savePet({ value: 100 }); saveNaviCust({ parts: [], parts2: [], player: 'normal' });
  assert.equal([...ls._m.entries()].sort().join('|'), before, 'nothing written to the sandbox keys');
  setProfile(null); assert.equal(loadPet().value, 700); assert.equal(loadFolders([]).folders[0].name, 'Cyber'); assert.equal(loadNaviCust().player, 'megaman');
});
