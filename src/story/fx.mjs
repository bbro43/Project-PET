// Effects a cutscene can put on the field (engine 1.18, 28 Dec 2026). The pictures are BN6's own effect and map-object sprites, decoded on the
// phone ([category, sprite, sequence]; the categories are the ROM's sprite list, as rom:bn6/obj/<c>/<n>). Only the flash and the shake are the app's.
export const FX = {
  explosion: { obj: [5, 1, 0], z: 12, sound: 0x70 }, blast: { obj: [5, 0, 0], z: 14, sound: 0x70 }, smoke: { obj: [5, 2, 1], z: 8 },
  spark: { obj: [5, 5, 0], z: 16, sound: 0x6D }, burst: { obj: [5, 4, 0], z: 16, sound: 0x6D }, impact: { obj: [5, 7, 0], z: 20, sound: 0x6D }, scatter: { obj: [5, 8, 0], z: 0 },
  slash: { obj: [4, 59, 0], z: 16, sound: 0xB0 }, spin: { obj: [4, 60, 0], z: 14, sound: 0xB0 }, electric: { obj: [4, 50, 0], z: 0, loops: 4, sound: 0x97 }, lightning: { obj: [5, 20, 0], z: 0, sound: 0x97 },
  data: { obj: [5, 21, 0], z: 0, loops: 3 }, dark: { obj: [5, 31, 0], z: 0 }, beamIn: { obj: [7, 0, 0], z: 0 }, beamOut: { obj: [7, 0, 1], z: 0 }, ring: { obj: [7, 4, 0], z: 0 },
};
export const FX_NAMES = Object.keys(FX);
export const VANISH = { delete: 46, warp: 34, digitize: 60, fade: 30, blink: 24 }; // styles and their frames
export const fxFrames = (ow, name) => { const D = FX[name], N = ow?.nets?.bn6 || ow; try { const F = N?.objectSprite?.(D.obj[0], D.obj[1], D.obj[2], 0); return F?.length ? F : null; } catch { return null; } };
export const fxLength = (F, name) => (F ? F.reduce((a, q) => a + (q.ticks || 1), 0) : 20) * (FX[name].loops || 1);
export function drawFx(g, ow, f, X, Y) {
  const F = fxFrames(ow, f.name); if (!F) return; const len = F.reduce((a, q) => a + (q.ticks || 1), 0); let t = f.t % len, k = 0; while (k < F.length - 1 && t >= (F[k].ticks || 1)) t -= F[k++].ticks || 1; const q = F[k];
  if (f.flip) { g.save(); g.translate(Math.round(X), Math.round(Y)); g.scale(-1, 1); g.drawImage(q.canvas, -q.originX, -q.originY); g.restore(); } else g.drawImage(q.canvas, Math.round(X) - q.originX, Math.round(Y) - q.originY);
}
