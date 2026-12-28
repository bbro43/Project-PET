// Story engine 1.3 cinematics: the camera, scripted actor and player movement, animations, input locks, tints, full-screen
// scenes, display inserts and many-answer choices. Package commands (documentation/story/PACKAGE_SPEC.md, revision 5.0):
//   camera     { to: { x, y } | "player" | { actor }, frames, wait }         pan the view; "player" pans back and follows again
//   actorMove  { actor, path: [[dir, frames] | { x, y, z? }], speed, face, wait } walk an actor (or "player") along a route (z: height, speed: walk | run | units a frame)
//   playerMove { path, speed, face, wait }                                   the same for Lan / MegaMan
//   anim       { actor, anim: "stand" | "walk" | "run" | n, dir }            hold an animation (n: the sprite's own sequence; an object prop takes n only)
//   lock       { input: true | false }                                       the player can't walk or open START until unlocked
//   tint       { color: "#rrggbb", alpha: 0–1, frames, wait } | null          a colour wash over the field (night, dusk)
//   scene      { color, image, face, lines, at } | null                      a full-screen still in place of the field
//   insert     { lines, style: "screen" | "pet" | "notice", frames }          a display panel; held for frames, else until A
//   show       { actor, visible }                                            show or hide a placed actor or prop now
// Movement is the game's own per-frame steps (src/rom/overworld.mjs OW_MOVE): a path entry [dir, frames] walks that many
// frames in screen direction dir (0 up … 7 up-left); { x, y } walks straight to the point. Scripted moves ignore walls:
// the author routes them. Skipping lands everything on its end state at once.
import { OW_MOVE } from '../rom/overworld.mjs';
import { POSE_NAMES, poseFor } from './poses.mjs';
import { FX, VANISH, fxFrames, fxLength } from './fx.mjs';
export { POSE_NAMES, poseFor };

const DIRV = [[0.7071, -0.7071], [1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1]]; // world direction per screen direction
export const nearestDir = (dx, dy) => { let best = 4, bd = -2; DIRV.forEach(([x, y], i) => { const d = dx * x + dy * y; if (d > bd) { bd = d; best = i; } }); return best; };
const SPEED = { walk: 1, run: 2 }; // world units per frame along a straight { x, y } leg (the game's walk is ~1–1.4)
export const animFor = (kind, dir) => kind === 'walk' ? 8 + (dir & 7) : kind === 'run' ? 16 + (dir & 7) : (dir & 7);

export function createCine() {
  const C = { cam: null, moves: [], tint: null, scene: null, insert: null, insertDone: null, lock: false, choice: null };

  // who: the player world (w) or one of its NPCs by placement / actor id
  const look = (w, id) => (w.npcs || []).find(n => n.pid === id || n.id === id) || null;
  // Phase 4K: a placement whose condition came true inside the running event (the plaza crowd after B04's win flag) is
  // placed when a step first names it (w.refresh: the runtime's actor refresh), not only when the event ends.
  const find = (w, id) => (!id || id === 'player') ? w : look(w, id) || (w.refresh ? (w.refresh(), look(w, id)) : null);
  const isPlayer = (w, o) => o === w;
  const sameGait = (a, b) => a >= 8 && a < 24 && b >= 8 && b < 24 && (a >> 3) === (b >> 3); // engine 1.18: turning mid-walk keeps the step he is in
  const setAnim = (w, o, a, dir, still = false) => { o.pose = null; // F124: gait — the walk src/ui/gait.mjs draws, its clock advancing only with the steps taken
    if (isPlayer(w, o)) { if (o.anim !== a) { if (!sameGait(o.anim, a)) { o.frame = 0; o.frameT = 0; } o.anim = a; o.flip = OW_MOVE.walk[dir & 7][1]; } else if (++o.frameT >= (o.frameTicks || 4)) { o.frame++; o.frameT = 0; } o.dir = dir; o.animHold = true; }
    else { if (!o.obj) o.anim = a; o.dir = dir; o.gait = !o.obj && a >= 8 && a < 24 && !still ? { kind: a >= 16 ? 'run' : 'walk', dir: dir & 7, t: (o.gait?.t ?? -1) + 1 } : null; } }; // an object prop keeps its own sequence while it moves

  // F68 (owner, 20 Dec 2026): scripted people and Navis walk and run only along the screen diagonals (NE, NW, SE, SW: the
  // world's x and y axes), as the games' scripts move them. A waypoint off those lines becomes two straight legs — along one
  // axis, then the other — turning at the corner that keeps both legs on open floor (the map's own walls), else x first.
  // Hops (z) and vehicles / props (a numeric speed) keep their straight line.
  function diagonalLegs(w, o, legs) {
    const out = []; let px = o.x, py = o.y;
    const open = (x0, y0, x1, y1) => { const M = w.map; if (!M?.canStep) return true; const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2);
      for (let i = 1; i <= n; i++) { const a = (i - 1) / n, b = i / n; if (!M.canStep(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b, o.z || 0)) return false; } return true; };
    for (const L of legs) {
      if (L.dir != null) { const [, , dx, dy] = OW_MOVE.walk[L.dir]; px += dx * L.n; py += dy * L.n; out.push(L); continue; }
      if (L.z != null || Math.abs(L.x - px) < 1 || Math.abs(L.y - py) < 1) { out.push(L); px = L.x; py = L.y; continue; }
      const xFirst = open(px, py, L.x, py) && open(L.x, py, L.x, L.y), yFirst = open(px, py, px, L.y) && open(px, L.y, L.x, L.y);
      out.push(!xFirst && yFirst ? { x: px, y: L.y, z: null } : { x: L.x, y: py, z: null }, L); px = L.x; py = L.y;
    }
    return out;
  }

  function camTarget(w, to) {
    if (to === 'player' || !to) return w.map.screen(w.x, w.y, w.z || 0);
    if (to.actor) { const o = find(w, to.actor); if (o) return w.map.screen(o.x, o.y, o.z || 0); }
    return w.map.screen(to.x ?? 0, to.y ?? 0, to.z ?? 0);
  }

  function start(w, k, v, now, done) {
    if (k === 'finish') { finish(w); return; }
    if (k === 'camera') {
      const from = w.cam || w.map.screen(w.x, w.y, w.z || 0), to = camTarget(w, v.to), n = Math.max(0, v.frames | 0);
      C.cam = { from, to, n, t: 0, back: v.to === 'player' || !v.to, done };
      if (now || n === 0) { endCam(w); } return;
    }
    if (k === 'actorMove' || k === 'playerMove') {
      const o = find(w, k === 'playerMove' ? 'player' : v.actor); if (!o) { done(); return; }
      let legs = (v.path || []).map(p => Array.isArray(p) ? { dir: p[0] & 7, n: p[1] | 0 } : { x: p.x, y: p.y, z: p.z ?? null });
      const speed = v.speed === 'skate' ? 'run' : v.speed || 'walk'; // Lan's run is his skating (BN3–BN6 sequences 16–23)
      if (typeof speed !== 'number' && !v.free) legs = diagonalLegs(w, o, legs);
      const M = { o, legs, i: 0, t: 0, speed, face: v.face, done, free: !!v.free, gait: v.gait || null, pose: v.pose || null, trail: !!v.trail }; // engine 1.18: free (straight to the point, any of the eight facings), gait and pose (what a numeric speed shows), trail (afterimages)
      C.moves = C.moves.filter(m => m.o !== o); C.moves.push(M);
      if (now) endMove(w, M); return;
    }
    if (k === 'anim') { const o = find(w, v.actor); if (o?.obj) { if (typeof v.anim === 'number') o.anim = v.anim; return; } if (o) { const d = v.dir ?? o.dir ?? 4; if (POSE_NAMES.includes(v.anim)) { setAnim(w, o, animFor('stand', d), d); setPose(w, o, v.anim, d); return; } const n = typeof v.anim === 'number' ? v.anim : null; setAnim(w, o, n != null ? n : v.anim === 'jackIn' ? (o.actor?.jackIn ?? animFor('stand', d)) : animFor(v.anim, d), d, n != null); } return; }
    if (k === 'lock') { C.lock = !!v?.input; return; }
    if (k === 'show') { const o = find(w, v.actor); if (o && !isPlayer(w, o)) o.hidden = v.visible === false; else if (o) w.hidePlayer = v.visible === false; return; }
    if (k === 'tint') {
      const cur = C.tint ? { ...C.tint.to } : { color: v?.color || '#000000', alpha: 0 };
      const to = v ? { color: v.color || cur.color, alpha: v.alpha ?? 0.4 } : { color: cur.color, alpha: 0 }, n = Math.max(0, v?.frames | 0);
      C.tint = { from: cur, to, n, t: 0, done, clear: !v };
      if (now || n === 0) endTint(); return;
    }
    // engine 1.18: effects on the field, the shaken view, a flash, someone leaving or arriving
    if (k === 'fx') { const at = v.actor ? find(w, v.actor) : null, F = fxFrames(C.ow?.(), v.id), x = at ? at.x : v.at?.x ?? w.x, y = at ? at.y : v.at?.y ?? w.y, z = (at ? (at.z || 0) + (at.hop || 0) : v.at?.z ?? w.map?.floorAt?.(x, y, w.z || 0) ?? 0) + (v.lift ?? FX[v.id].z);
      if (now) { done(); return; } if (v.silent !== true && FX[v.id].sound) C.sound?.(FX[v.id].sound); (w.fx ||= []).push({ name: v.id, x, y, z, t: 0, n: fxLength(F, v.id), flip: !!v.flip, follow: at && v.follow ? at : null, lift: v.lift ?? FX[v.id].z, done: v.wait === false ? null : done }); if (v.wait === false) done(); return; }
    if (k === 'shake') { if (now || !v) { C.shake = null; done(); return; } C.shake = { n: v.frames, t: 0, p: v.power ?? 2, done: v.wait === false ? null : done }; if (v.wait === false) done(); return; }
    if (k === 'flash') { if (now) { done(); return; } C.flash = { n: v.frames ?? 12, t: 0, color: v.color || '#ffffff', done: v.wait === false ? null : done }; if (v.wait === false) done(); return; }
    if (k === 'vanish') { const o = find(w, v.actor || 'player'); if (!o) { done(); return; } const V = { o, style: v.style || 'fade', back: !!v.appear, t: 0, n: VANISH[v.style || 'fade'], done };
      if (o.vanish) { const q = o.vanish; o.vanish = null; endVanish(w, q); } if (V.back) setHidden(w, o, false); if (now) { endVanish(w, V); return; } o.vanish = V; startVanish(w, V); return; }
    if (k === 'scene') { C.scene = v ? { ...v } : null; return; }
    if (k === 'insert') { C.insert = v ? { ...v, t: 0 } : null; if (!v) { const d = C.insertDone; C.insertDone = null; d?.(); } return; }
    if (k === 'insertWait') { C.insertDone = done; return; }
  }

  function setPose(w, o, name, d) { const P = poseFor(isPlayer(w, o) ? w.self || { game: 'bn6', sprite: 55 } : o, name, d); if (P && P.game === (isPlayer(w, o) ? w.self?.game || 'bn6' : o.game || 'bn6') && P.npc === (isPlayer(w, o) ? w.self?.sprite ?? 55 : o.sprite) && !P.once) { setAnim(w, o, P.seq, d, true); return; } if (P) { o.pose = { ...P, t0: w.clock || 0 }; o.gait = null; if (isPlayer(w, o)) o.animHold = true; } }
  const setHidden = (w, o, h) => { if (isPlayer(w, o)) w.hidePlayer = h; else o.hidden = h; };
  function fxAt(w, o, name, dz = 0, dx = 0) { (w.fx ||= []).push({ name, x: o.x + dx, y: o.y - dx, z: (o.z || 0) + FX[name].z + dz, t: 0, n: fxLength(fxFrames(C.ow?.(), name), name), done: null }); }
  function startVanish(w, V) { if (V.style === 'warp') { fxAt(w, V.o, V.back ? 'beamIn' : 'beamOut'); if (V.back) fxAt(w, V.o, 'ring'); C.sound?.(V.back ? 0x77 : 0x75); } if (V.style === 'digitize') { fxAt(w, V.o, 'data'); C.sound?.(0x77); } }
  function stepVanish(w, V) { const o = V.o; V.t++;
    if (V.style === 'delete' && V.t % 9 === 1 && V.t < 38) { fxAt(w, o, 'explosion', [2, 14, -4, 20, 8][V.t / 9 | 0], [-6, 6, 4, -4, 0][V.t / 9 | 0]); C.sound?.(0x70); }
    if (V.style === 'digitize' && V.t === (V.back ? 8 : 34)) { fxAt(w, o, V.back ? 'beamIn' : 'beamOut'); fxAt(w, o, 'ring'); }
    if (V.t >= V.n) { o.vanish = null; endVanish(w, V); } }
  function endVanish(w, V) { V.o.vanish = null; setHidden(w, V.o, !V.back); V.done?.(); }
  function endCam(w) { const c = C.cam; if (!c) return; if (c.back) { w.cam = null; } else w.cam = c.to; C.cam = null; c.done?.(); }
  function endTint() { const T = C.tint; if (!T) return; T.t = T.n; if (T.clear) C.tint = null; const d = T.done; T.done = null; d?.(); }
  function endMove(w, M) {
    const o = M.o;
    for (const L of M.legs.slice(M.i)) { if (L.dir != null) { const [, , dx, dy] = OW_MOVE[M.speed === 'run' ? 'run' : 'walk'][L.dir]; o.x += dx * (L.n - (L === M.legs[M.i] ? M.t : 0)); o.y += dy * (L.n - (L === M.legs[M.i] ? M.t : 0)); o.dir = L.dir; } else { o.dir = nearestDir(L.x - o.x, L.y - o.y); o.x = L.x; o.y = L.y; if (L.z != null) o.hop = L.z; } }
    stopMove(w, M);
  }
  function stopMove(w, M) {
    const o = M.o, d = M.face ?? o.dir ?? 4; setAnim(w, o, animFor('stand', d), d); if (isPlayer(w, o)) { o.animHold = false; o.moving = false; }
    o.trail = null; o.z = w.map?.floorAt?.(o.x, o.y, o.z || 0) ?? o.z;
    C.moves = C.moves.filter(m => m !== M); M.done?.();
  }

  // one frame of every running cinematic
  function step(w) {
    w.clock = (w.clock || 0) + 1; // F55: the field's animation clock runs every frame, cutscenes included (stepWorld's w.t stops while an event runs, so walking NPCs slid on one frame)
    const c = C.cam; if (c) { c.t++; const live = c.back ? w.map.screen(w.x, w.y, w.z || 0) : c.to, k = c.n ? Math.min(1, c.t / c.n) : 1, e = k * k * (3 - 2 * k);
      w.cam = [c.from[0] + (live[0] - c.from[0]) * e, c.from[1] + (live[1] - c.from[1]) * e]; if (k >= 1) endCam(w); }
    for (const f of [...(w.fx || [])]) { if (f.follow) { f.x = f.follow.x; f.y = f.follow.y; f.z = (f.follow.z || 0) + (f.follow.hop || 0) + f.lift; } if (++f.t >= f.n) { w.fx = w.fx.filter(q => q !== f); f.done?.(); } }
    { const S = C.shake; if (S) { const a = S.p * (1 - S.t / S.n); w.shake = [S.t & 2 ? a : -a, S.t & 1 ? a / 2 : -a / 2]; if (++S.t >= S.n) { C.shake = null; w.shake = null; S.done?.(); } } }
    { const F = C.flash; if (F && ++F.t >= F.n) { C.flash = null; F.done?.(); } }
    for (const o of [w, ...(w.npcs || [])]) if (o.vanish) stepVanish(w, o.vanish);
    for (const M of [...C.moves]) {
      const o = M.o, L = M.legs[M.i]; if (!L) { stopMove(w, M); continue; }
      if (M.trail) { (o.trail ||= []).push([o.x, o.y, (o.z || 0) + (o.hop || 0)]); if (o.trail.length > 9) o.trail.shift(); }
      if (L.dir != null) { const [, , dx, dy] = OW_MOVE[M.speed === 'run' ? 'run' : 'walk'][L.dir]; o.x += dx; o.y += dy; setAnim(w, o, animFor(M.speed === 'run' ? 'run' : 'walk', L.dir), L.dir); if (++M.t >= L.n) { M.i++; M.t = 0; } }
      else if (M.free && typeof M.speed !== 'number' && L.z == null) { // engine 1.18: straight at the point; the nearest of the eight facings, at that facing's own pace
        const vx = L.x - o.x, vy = L.y - o.y, d = Math.hypot(vx, vy), dir = d ? nearestDir(vx, vy) : o.dir ?? 4, [, , sx, sy] = OW_MOVE[M.speed === 'run' ? 'run' : 'walk'][dir], sp = Math.hypot(sx, sy);
        if (d <= sp) { o.x = L.x; o.y = L.y; M.i++; } else { o.x += vx / d * sp; o.y += vy / d * sp; } setAnim(w, o, animFor(M.speed === 'run' ? 'run' : 'walk', dir), dir); }
      else if (typeof M.speed !== 'number' && L.z == null) { // F40: walk / run as the game steps — along one of its eight directions at that direction's own speed (OW_MOVE), so feet and ground move together
        const vx = L.x - o.x, vy = L.y - o.y; const dir = vx || vy ? nearestDir(vx, vy) : o.dir ?? 4, [, , sx, sy] = OW_MOVE[M.speed === 'run' ? 'run' : 'walk'][dir];
        const along = (vx * sx + vy * sy) / (sx * sx + sy * sy); // how many steps of this direction the target still is
        if (Math.hypot(vx, vy) <= Math.hypot(sx, sy) || along <= 0) { o.x = L.x; o.y = L.y; M.i++; }
        else { const k = Math.min(1, along); o.x += sx * k; o.y += sy * k; }
        setAnim(w, o, animFor(M.speed === 'run' ? 'run' : 'walk', dir), dir); }
      else { const vz = L.z != null ? L.z - (o.hop || 0) : 0, vx = L.x - o.x, vy = L.y - o.y, d = Math.hypot(vx, vy, vz), sp = typeof M.speed === 'number' ? M.speed : SPEED[M.speed] || 1; const dir = vx || vy ? nearestDir(vx, vy) : o.dir ?? 4; // z: height above the floor (a bounce, engine 1.4); a number: a vehicle or a prop gliding
        if (d <= sp) { o.x = L.x; o.y = L.y; if (L.z != null) o.hop = L.z; M.i++; } else { o.x += vx / d * sp; o.y += vy / d * sp; if (L.z != null) o.hop = (o.hop || 0) + vz / d * sp; } if (!o.still && M.pose) { if (!o.pose || o.pose.name !== M.pose || o.pose.dir !== dir) { setAnim(w, o, animFor('stand', dir), dir); setPose(w, o, M.pose, dir); if (o.pose) Object.assign(o.pose, { name: M.pose, dir }); } } else if (!o.still) setAnim(w, o, animFor(M.gait && (vx || vy) ? M.gait : d <= sp && !vx && !vy || !vx && !vy ? 'stand' : M.speed === 'run' ? 'run' : 'walk', dir), dir); }
      if (isPlayer(w, o)) { o.moving = true; o.frame = (o.frame || 0); }
      if (M.i >= M.legs.length) stopMove(w, M);
    }
    const T = C.tint; if (T && T.t < T.n) { T.t++; if (T.t >= T.n) endTint(); }
    const I = C.insert; if (I) { I.t++; if (I.frames && I.t >= I.frames) { C.insert = null; const d = C.insertDone; C.insertDone = null; d?.(); } }
  }

  function finish(w) { for (const f of w.fx || []) { const d = f.done; f.done = null; d?.(); } w.fx = null; for (const k of ['shake', 'flash']) { const q = C[k]; C[k] = null; q?.done?.(); } w.shake = null; for (const o of [w, ...(w.npcs || [])]) if (o.vanish) endVanish(w, o.vanish); if (C.cam) endCam(w); for (const M of [...C.moves]) endMove(w, M); if (C.tint) endTint(); if (C.insert) { C.insert = null; const d = C.insertDone; C.insertDone = null; d?.(); } }
  // an insert waiting for A
  function press(k) { if (C.insert && !C.insert.frames && (k === 'a' || k === 'b')) { C.insert = null; const d = C.insertDone; C.insertDone = null; d?.(); return true; } return false; }
  // area change or reload: nothing carries over but the lock and the tint
  function reset(w) { C.cam = null; C.moves = []; C.scene = null; C.insert = null; C.insertDone = null; C.shake = null; C.flash = null; if (w) { w.cam = null; w.hidePlayer = false; w.fx = null; w.shake = null; w.pose = null; } }
  // F137: a session ended (Menu, exit, or another save starting): everything goes, the lock and the tint included, and nobody
  // is told — the events that were waiting belong to the session that is over
  function clear() { Object.assign(C, { cam: null, moves: [], tint: null, scene: null, insert: null, insertDone: null, shake: null, flash: null, lock: false, choice: null }); }
  const busy = () => !!(C.shake || C.flash || C.cam || C.moves.length || C.insert || C.scene);
  const tintNow = () => { const T = C.tint; if (!T) return null; const k = T.n ? Math.min(1, T.t / T.n) : 1; return { color: T.to.color, alpha: T.from.alpha + (T.to.alpha - T.from.alpha) * k }; };
  return { C, start, step, finish, press, reset, clear, busy, tintNow, get locked() { return C.lock; } };
}
