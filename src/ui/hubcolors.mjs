// HubStyle's colours (owner, 26 Dec 2026; app-made): the green of the official HubStyle artwork, not the battle sprite's.
// BN2 itself only brightens MegaMan's blue (palette 0x33 of its sprite; the same 15 colours are palette 49 of BN3's): teal
// armour, a dark teal bodysuit, orange-gold trim and a red emblem, picked by eye from the artwork the owner sent.
// Palette slots of the BN3 MegaMan sprite (0x237820, palette 0): 1–7 the blues, light to dark, 10 the trim, 11 the gems.
const px = h => [1, 3, 5].map(i => Math.round(Math.round(parseInt(h.slice(i, i + 2), 16) * 31 / 255) * 255 / 31)); // GBA colours: 5 bits a channel
const set = o => Object.fromEntries(Object.entries(o).map(([i, h]) => [i, px(h)]));
export const HUB_MEGAMAN = set({ 1: '#b4f6de', 2: '#5ee6b4', 3: '#2cb89c', 4: '#1f9484', 5: '#186a62', 6: '#104a4a', 7: '#0c3034', 10: '#ffa818', 11: '#c02810' });
// Bass (app-made; no game gives him HubStyle): the same teal on the body of his boss sprite (BN6 0x2E4050). Palette 0 — 3 blue,
// 9–10 purple, 11–12 light greys, 13–15 the dark suit; 1 its lighter copy, for his warp. Gold and skin stay his own, and so does
// the brown cloak (owner, 26 Dec 2026), whose pieces use palettes 2 and 3.
export const HUB_BASS = { ...set({ 3: '#5ee6b4', 9: '#4ade9c', 10: '#1f9484', 11: '#b4e6de', 12: '#2cb89c', 13: '#1f8478', 14: '#0f4a4a', 15: '#0c3034' }),
  more: { 1: set({ 3: '#a4ffd6', 9: '#94ffcd', 10: '#5ec8b4', 11: '#e6fff6', 12: '#7be0c8', 13: '#5ec0b0', 14: '#4a8c88', 15: '#3c6c6e' }) } };
