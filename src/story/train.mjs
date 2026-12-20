// Project PET Phase 4J (20 Dec 2026): the subway — one repeatable passenger car and one front control cab — as human maps
// for Story Mode, built from original art (src/story/trainart.mjs, data/story/train/train.src.mjs) instead of a ROM map.
//
// The adapter: createTrainNet() is a human "net" like ow.humans.bn6 (src/rom/bank.mjs) — map(group, map), warps(),
// objects(), song() — so src/story/human.mjs enterArea / stepHuman and src/ui/cyberworld.mjs drawWorld run these rooms
// unchanged: the same player movement (OW_MOVE steps, wall sliding), the same NPC drawing and sorting, the two-layer
// draw with behindAt, the area's spots, exits keyed by trigger number and spawns. Areas name it as source { game: 'train',
// group, map }: group 0 = the passenger car, map = the car number (one geometry and art; the number plate is the only
// difference), group 1 = the control cab.
//
// The train's state belongs to the campaign. A train area carries `train: { room, flags }`; each frame the story runtime
// calls net.tick(S, area) and the state follows the slot's story flags (names per area, defaults TRAIN_FLAGS):
//   boarding   stopped at a station, side doors open (the only state they open in)
//   (none)     moving normally
//   alert      missed stop: faster, a platform flashes past the windows, the route strip and the cab's beacon warn
//   pilotFree  emergency control (the pilot program is back; the levers can be worked)
//   levers     both levers pulled (each grip animates on its own)
//   clearance  the clearance run: the other train's light, the bank, the train passing, level again (CLEARANCE_FRAMES)
//   safe       safe stop: slows to a halt, green signal
// Scenery speed is one value for the whole train, so the car windows and the windshield always agree; nothing moves at
// rest. Reloading a slot puts every part straight into its state (no replays, no duplicates).
import { paintCar, paintCab, region, paintRegion, SHADERS, leverSprite, beaconSprite, SRC } from './trainart.mjs';
import { BODY } from '../rom/overworld.mjs';

export const TRAIN_FLAGS = { boarding: 'TRAIN_BOARDING', alert: 'TRAIN_ALERT', pilotFree: 'PILOT_FREE', levers: 'TRAIN_LEVERS', clearance: 'TRAIN_CLEARANCE', safe: 'TRAIN_SAFE' };
export const MODES = ['station', 'moving', 'alarm', 'emergency', 'clearance', 'safe'];
export const CLEARANCE_FRAMES = 480; // an event that sets `clearance` waits this long before setting `safe`
// The clearance run, beat by beat (frames from the levers; J09, readable on mute at 1×): the oncoming train's lights keep
// growing (0–120); the bank onto the wall (50–110); its front comes down the other track and sweeps past the windshield on the left (110–230)
// and, a moment later, past the car windows head to tail (160–270); the cleared view held, still banked (220–330); level again
// (330–400); green signal (400–480). Before the levers, in the emergency, its headlights grow slowly at the vanishing point.
export const BEATS = { lightsTo: 120, bankIn: [50, 110], front: [110, 230], cars: [160, 270], bankOut: [330, 400], green: 400 };
const SPEED = { station: 0, moving: 3, alarm: 4.5, emergency: 4.5, clearance: 4.5, safe: 0 }; // scenery, world units a frame (app values)
export const TRAIN_ROOMS = { car: { group: 0 }, cab: { group: 1 } };

// ---------- state ----------
export function createTrain() { return { mode: 'moving', phase: 0, speed: SPEED.moving, doors: 0, t: 0, platformAt: null, passT: 0, approachT: 0, leversOn: false, lan: 0, akira: 0, leverT: 0, pilotFree: false, owner: null }; }
export const TRAIN = createTrain();
export function modeOf(has, F = TRAIN_FLAGS) {
  return has(F.safe) ? 'safe' : has(F.clearance) ? 'clearance' : has(F.pilotFree) ? 'emergency' : has(F.alert) ? 'alarm' : has(F.boarding) ? 'station' : 'moving';
}
// Follow the flags. instant: a load (or the first frame of a slot) — every part jumps to its state.
export function syncTrain(T, has, F = TRAIN_FLAGS, instant = false) {
  const m = modeOf(has, F), was = T.mode;
  T.pilotFree = has(F.pilotFree); T.leversOn = has(F.levers);
  if (instant) {
    T.mode = m; T.speed = SPEED[m]; T.doors = m === 'station' ? 1 : 0; T.platformAt = null; T.passT = m === 'safe' ? CLEARANCE_FRAMES : 0;
    T.lan = T.akira = T.leversOn ? 1 : 0; T.leverT = T.leversOn ? 99 : 0; T.approachT = m === 'emergency' ? 300 : 0; return T;
  }
  if (m !== was) {
    if (m === 'alarm' && was !== 'alarm') T.platformAt = T.phase + 200; // the station the train misses, coming up along the windows
    if (m === 'clearance') T.passT = 0;
    T.mode = m;
  }
  return T;
}
// One frame: speed eases toward the mode's, the scenery slides by it, doors and levers move toward their states.
export function stepTrain(T) {
  T.t++;
  const target = SPEED[T.mode], acc = T.mode === 'safe' ? 0.025 : 0.06;
  T.speed = T.speed < target ? Math.min(target, T.speed + acc) : Math.max(target, T.speed - acc);
  T.phase += T.speed;
  const dt = T.mode === 'station' ? 1 : 0; T.doors = T.doors < dt ? Math.min(dt, T.doors + 1 / 16) : Math.max(dt, T.doors - 1 / 16);
  if (T.mode === 'clearance') T.passT = Math.min(CLEARANCE_FRAMES, T.passT + 1);
  if (T.mode === 'emergency') T.approachT++;
  if (T.platformAt != null && T.phase - T.platformAt > 460) T.platformAt = null;
  if (T.leversOn) { T.leverT++; T.lan = spring(T.leverT); T.akira = spring(T.leverT - 8); } else { T.leverT = 0; T.lan = Math.max(0, T.lan - 0.1); T.akira = Math.max(0, T.akira - 0.1); }
  return T;
}
const spring = t => t <= 0 ? 0 : t >= 30 ? 1 : 1 - Math.cos(t / 30 * Math.PI * 2.5) * Math.exp(-t / 8) * (1 - t / 30); // a pull with a small overshoot that settles
const smooth = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
// What the painters read (src/story/trainart.mjs SHADERS). Also accepts a bare { mode, phase, t } for the build tool.
export function trainView(T) {
  const mode = T.mode, n = mode === 'clearance' ? (T.passT ?? 0) : mode === 'safe' ? CLEARANCE_FRAMES : 0, B = BEATS;
  const ramp = (t, a, b) => smooth((t - a) / (b - a));
  const bank = mode === 'clearance' ? ramp(n, ...B.bankIn) * (1 - ramp(n, ...B.bankOut)) : 0;
  const t = T.t ?? 0, warn = mode === 'alarm' || mode === 'emergency' || (mode === 'clearance' && n < B.green);
  const approach = mode === 'emergency' ? Math.min(0.55, (T.approachT ?? 0) / 600) : mode === 'clearance' && n < B.front[0] ? 0.55 + 0.45 * ramp(n, 0, B.lightsTo) : 0;
  return {
    mode, t, phase: T.phase ?? 0, speed: T.speed ?? SPEED[mode], stopped: (T.speed ?? SPEED[mode]) < 0.05,
    platform: mode === 'station' ? 0 : T.platformAt != null ? (T.phase - T.platformAt) : null,
    doors: T.doors ?? (mode === 'station' ? 1 : 0), alarm: warn, blink: ((t >> 4) & 1) === 0, pass: n / CLEARANCE_FRAMES,
    tilt: bank * 0.3, shiftX: -bank * 9, shiftY: bank * 4, approach,
    oncoming: mode === 'clearance' && n >= B.front[0] && n < B.front[1] ? (n - B.front[0]) / (B.front[1] - B.front[0]) : null,
    carPass: mode === 'clearance' && n >= B.cars[0] && n < B.cars[1] ? (n - B.cars[0]) / (B.cars[1] - B.cars[0]) : null,
    lamp: (mode === 'clearance' && n >= B.green) || mode === 'safe' ? 'green' : warn ? 'amber' : 'off',
    levers: { lan: T.lan ?? 0, akira: T.akira ?? 0 }, pilotFree: T.pilotFree ?? (mode === 'emergency' || mode === 'clearance' || mode === 'safe'),
  };
}

// ---------- rooms ----------
const inR = (x, y, r) => x >= r.x[0] && x < r.x[1] && y >= r.y[0] && y < r.y[1];
// A room: its painted layers, its moving parts, and its floor (walkable rectangles less blocked ones; the side doors'
// threshold only while open), thresholds (exit triggers 1–15) and layer order.
export function roomData(kind, { car = 1, train = TRAIN } = {}) {
  const painted = kind === 'car' ? paintCar({ car }) : paintCab(), { R0, R1, P, S } = painted;
  const ths = Object.values(S.thresholds), blocked = S.blocked || [];
  const open = (th, st) => !th.open || (st ? !!st[th.open] : train.doors > 0.9);
  const walkable = (x, y, st) => !blocked.some(r => inR(x, y, r)) && (S.walk.some(r => inR(x, y, r)) || ths.some(th => open(th, st) && inR(x, y, th)));
  const triggerAt = (x, y, z = 0, st) => { for (const th of ths) if (open(th, st) && inR(x, y, th)) return th.trigger; return 0; };
  const anims = [];
  const add = (name, shader) => { const G = region(R0, name); if (!G) return; const buf = new Uint8ClampedArray(G.w * G.h * 4); anims.push({ name, x: G.x, y: G.y, w: G.w, h: G.h, region: G, paint: v => ({ x: G.x, y: G.y, w: G.w, h: G.h, rgba: paintRegion(G, shader(v, G), buf) }) }); };
  if (kind === 'car') {
    S.windows.forEach((_, i) => add('win' + i, v => SHADERS.window(v, S.windowZ)));
    add('doors', v => SHADERS.doors(v, S)); add('route', v => SHADERS.route(v, S));
  } else {
    add('shield', (v, G) => SHADERS.shield(v, G)); { const G = anims.find(a => a.name === 'shield')?.region, ws = S.windshield; if (G) { G.cx = S.length + (ws.y[0] + ws.y[1]) / 2 + P.ox; G.cy = ((ws.y[0] + ws.y[1]) / 2 - S.length) / 2 - (ws.z[0] + (ws.z[1] - ws.z[0]) * (ws.horizon ?? 0.62)) + P.oy; } } add('tscreen', v => SHADERS.tscreen(v, S));
    S.gauges.forEach((_, i) => add('gauge' + i, v => SHADERS.gauge(v, S, i))); add('diagram', v => SHADERS.diagram(v, S));
    const sprite = (name, at, make) => { const [X, Y] = [Math.round(at[0] + at[1] + P.ox), Math.round((at[1] - at[0]) / 2 - at[2] + P.oy)]; anims.push({ name, sprite: true, paint: v => { const s = make(v); return { x: X - s.ox, y: Y - s.oy, w: s.w, h: s.h, rgba: s.rgba }; } }); };
    const K = S.console, Lv = S.levers;
    sprite('lever.akira', [Lv.x, Lv.akira.y, K.z], v => leverSprite(v.levers.akira));
    sprite('beacon', [S.beacon.x, S.beacon.y, S.beacon.z], v => beaconSprite(v.lamp, v.lamp === 'green' || (v.alarm && v.blink)));
    sprite('lever.lan', [Lv.x, Lv.lan.y, K.z], v => leverSprite(v.levers.lan));
  }
  // Layer order (behindAt): someone is drawn under layer 1 when a layer-1 pixel nearer the camera (larger y − x) covers
  // the box their sprite fills above their feet — the near benches' backs, the rear frame.
  const behindAt = (x, y, z = 0) => {
    const X = Math.round(x + y + P.ox), Y = Math.round((y - x) / 2 - z + P.oy), d = y - x + 0.5;
    for (let yy = Math.max(0, Y - 30); yy <= Math.min(R1.h - 1, Y + 1); yy++) for (let xx = Math.max(0, X - 8); xx < Math.min(R1.w, X + 8); xx++) { const i = yy * R1.w + xx; if (R1.rgba[i * 4 + 3] && R1.depth[i] > d) return true; }
    return false;
  };
  return { kind, R0, R1, P, S, anims, walkable, triggerAt, behindAt, walkRects: S.walk, thresholds: S.thresholds };
}

// ---------- the human net ----------
const mkCanvas = (w, h) => typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : null;
function toCanvas(w, h, rgba) { const c = mkCanvas(w, h); if (!c) return null; const g = c.getContext('2d'); const im = g.createImageData(w, h); im.data.set(rgba); g.putImageData(im, 0, 0); return c; }
export function trainMap(kind, opts = {}) {
  const R = roomData(kind, opts), { P } = R, W = R.R0.w, H = R.R0.h, train = opts.train || TRAIN;
  const screen = (x, y, z = 0) => [x + y + P.ox, (y - x) / 2 - z + P.oy];
  const ok = (x, y) => [[-BODY, -BODY], [BODY, -BODY], [-BODY, BODY], [BODY, BODY]].every(([a, b]) => R.walkable(x + a, y + b));
  // the player's step: the whole step, else along one axis (slides along benches and walls, as stepWorld expects)
  const moveRaw = (x0, y0, z, x1, y1) => ok(x1, y1) ? { x: x1, y: y1, z: 0 } : x1 !== x0 && ok(x1, y0) ? { x: x1, y: y0, z: 0 } : y1 !== y0 && ok(x0, y1) ? { x: x0, y: y1, z: 0 } : { x: x0, y: y0, z: 0 };
  const move = (...a) => moveRaw(...a); move.raw = moveRaw;
  const stepTo = (x0, y0, x1, y1) => ok(x1, y1) ? 0 : null;
  let c0 = null, c1 = null; const live = new Map();
  const tileAnims = R.anims.map(A => ({ name: A.name, get x() { return A.sprite ? (live.get(A)?.x ?? 0) : A.x; }, get y() { return A.sprite ? (live.get(A)?.y ?? 0) : A.y; }, group: 0, canvas: () => {
    const v = trainView(train), key = JSON.stringify([v.phase.toFixed(1), v.platform == null ? null : v.platform.toFixed(1), v.doors.toFixed(3), v.alarm, v.blink, v.pass.toFixed(3), v.lamp, v.levers.lan.toFixed(3), v.levers.akira.toFixed(3), v.speed.toFixed(2), v.pilotFree, (v.t >> 3) & 3, v.approach.toFixed(3)]);
    let L = live.get(A); if (L && L.key === key) return L.c;
    const p = A.paint(v); if (!L || L.w !== p.w || L.h !== p.h) L = { c: mkCanvas(p.w, p.h), w: p.w, h: p.h };
    if (L.c) { const g = L.c.getContext('2d'), im = g.createImageData(p.w, p.h); im.data.set(p.rgba); g.putImageData(im, 0, 0); }
    Object.assign(L, { key, x: p.x, y: p.y }); live.set(A, L); return L.c;
  } }));
  return {
    kind: 'train', room: R, width: W, height: H, backdropColor: [16, 12, 72], screen,
    get canvas0() { return c0 ||= toCanvas(W, H, R.R0.rgba); }, get canvas1() { return c1 ||= toCanvas(W, H, R.R1.rgba); }, get canvas() { return this.canvas0; },
    behindAt: R.behindAt, move, stepTo, canStep: (x0, y0, x1, y1) => ok(x1, y1), walkable: (x, y) => ok(x, y),
    floorAt: (x, y) => ok(x, y) ? 0 : null, triggerAt: (x, y, z) => R.triggerAt(x, y, z), eventAt: () => -1, signAt: () => -1, beltAt: () => 0,
    triggers: new Map(), tileAnims, palAnims: [], onDrawn: () => true,
  };
}
export function createTrainNet({ train = TRAIN } = {}) {
  const maps = new Map();
  return {
    kind: 'human', train,
    map(group, map) { const k = group + '/' + map; if (!maps.has(k)) maps.set(k, group === 0 ? trainMap('car', { car: map, train }) : group === 1 ? trainMap('cab', { train }) : null); return maps.get(k); },
    warps: () => [], objects: () => [], song: () => null, inspectText: () => null, jackIns: () => [], jackInDest: () => null,
    // Story runtime, every field frame in a train area: follow the slot's flags (a new slot or a load: at once), then step.
    tick(S, area) {
      if (!area?.train || !S) return;
      const F = { ...TRAIN_FLAGS, ...(area.train.flags || {}) }, has = f => S.flags.story.includes(f) || S.flags.mission.includes(f);
      const fresh = train.owner !== S; train.owner = S;
      syncTrain(train, has, F, fresh); stepTrain(train);
    },
  };
}
export { SRC as TRAIN_SRC };
