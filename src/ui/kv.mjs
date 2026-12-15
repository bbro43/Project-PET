// The PET's saved data, by profile (Story Mode, 15 Dec 2026). The Cyberspace / sandbox PET keeps its keys in localStorage
// exactly as before. While a Story Mode slot is active, the keys that belong to a save — the folders, the Navi Customizer
// boards and the karma / chip-use record — read and write that slot's working copy instead (src/story/save.mjs), so a story
// never touches the sandbox's saves and the sandbox never touches a story. Everything else (settings, PET look, ROMs) is
// shared and stays in localStorage.
export const PROFILE_KEYS = ['pet.folders.v1', 'pet.navicust.v1', 'pet.karma.v1'];
let profile = null; // { get(key) → string|null, set(key, string), remove(key) }
export function setProfile(p) { profile = p || null; }
export const activeProfile = () => profile;
const own = key => profile && PROFILE_KEYS.includes(key);
export const kv = {
  get(key) { if (own(key)) return profile.get(key); try { return globalThis.localStorage?.getItem(key) ?? null; } catch { return null; } },
  set(key, v) { if (own(key)) return profile.set(key, v); try { globalThis.localStorage?.setItem(key, v); return true; } catch { return false; } },
  remove(key) { if (own(key)) return profile.remove(key); try { globalThis.localStorage?.removeItem(key); } catch {} },
};
