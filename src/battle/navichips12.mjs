// BN2 and BN1 Navi chips (owner, 31 Dec 2026: the 45 the app listed without an attack). Read from each chip's own object in the
// BN2 / BN1 US ROMs (documentation/audit/2026-12-31-bn12-navi-chips.md). BN2: chip family 24 → event types 14 / 15 / 16 / 23 /
// 33 / 36 / 44 / 51 (table 0x80C3078), each: name, MegaMan leaves 0x1E, the Navi's t1 object, MegaMan back. BN1: family 16 →
// types 16 / 17 / 29 / 35 / 37 / 44 / 45, MegaMan away 0x3C first. Sprites are the games' own, by number ('bn2:8:n' = category
// 2, 'bn1:0:n' = the flat list) with the games' animation numbers; a side-0 object is drawn flipped (0x800252A / 0x800272A).
// H: engine helpers (at, hitEnemy, foesOf, standable, sideAt, panelType, rng).

const PX = 40, PY = 24;
const cellOf = v => Math.floor(v + 0.5 + 1e-6); // the panel under a point (a boundary belongs to the panel after it)

// A script written as a generator: one `yield` is one frame. K.obj(step) runs a secondary object each frame until it returns false.
function script(s, sp, A, game, H, main) {
  sp.fx ??= []; sp.byRow = true;
  const objs = [], p = s.player;
  A.x = p.x; A.y = p.y; A.z = 0; A.flip = true;
  const K = {
    p, objs, ver: sp.def.ver,
    snd: id => s.events.push({ type: 'sound', id, game }),
    *wait(n) { for (let i = 0; i < n; i++) yield; },
    obj(step) { const o = { t: 0, step }; objs.push(o); return o; },
    // a drawn thing: raw sprite key, animation number; `once` ends with its animation
    draw(key, anim, x, y, more = {}) { const f = { key, seq: 's' + anim, x, y, z: 0, t: 0, life: 1e6, ...more }; sp.fx.push(f); return f; },
    anim(f, n) { f.seq = 's' + n; f.t = -1; }, // from its first frame (stepNaviChip adds 1 at the end of the frame)
    pose(n) { A.anim = 's' + n; A.shown = null; },
    inField: (x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2,
    solid: (x, y) => K.inField(x, y) && H.standable(s, x, y),
    foe(x, y) { const e = K.inField(x, y) ? H.at(s, x, y) : null; return e && e.owner !== 'player' ? e : null; }, // what a hit on that panel meets (an enemy or its object)
    block: (x, y) => { const e = K.inField(x, y) ? H.at(s, x, y) : null; return !!e && e.kind === 'coil'; },
    hit(x, y, damage = sp.damage, element = sp.element) { const e = K.foe(x, y); if (e) K.hurt(e, damage, element); return e; },
    // BN2 hits at once. BN1 adds up what each enemy takes and lands it in one hit the moment the freeze ends (seen in the running game on all seven).
    hurt(e, damage, element = sp.element) { if (game !== 'bn1') return H.hitEnemy(s, e, damage, { element, chip: true }); const d = (sp.pend ??= new Map()).get(e); if (d) d.damage += damage; else sp.pend.set(e, { damage, element }); },
    shake(life) { s.effects.push({ kind: 'shake', t: 0, life }); },
    pick: list => list[Math.floor(H.rng(s) * list.length)],
    shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(H.rng(s) * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; },
    jit: () => (Math.floor(H.rng(s) * 31) - 15) / PX, // a hit's effect lands up to 15 px off (0x800100E)
  };
  const it = main(K); let done = false;
  return () => {
    if (!done) done = !!it.next().done;
    for (let i = 0; i < objs.length; i++) if (objs[i].step(objs[i]) === false) { objs.splice(i, 1); i--; } else objs[i].t++;
    return done && !objs.length;
  };
}

// ---------------------------------------------------------------- BN2
// Effects of BN2's t4 0 (record table 0x80BA1CC): number → sprite, animation, frames.
const FX2 = { 0: ['bn2:14:0', 0, 29], 1: ['bn2:14:1', 0, 16], 2: ['bn2:14:1', 1, 16], 7: ['bn2:14:2', 4, 13], 8: ['bn2:14:2', 2, 18], 9: ['bn2:14:2', 3, 14], 0xA: ['bn2:14:2', 5, 16], 0xD: ['bn2:14:2', 8, 5], 0xF: ['bn2:14:4', 0, 26],
  0x14: ['bn2:14:e', 0, 4], 0x15: ['bn2:14:e', 1, 4], 0x16: ['bn2:14:e', 2, 4], 0x17: ['bn2:14:e', 3, 4], 0x18: ['bn2:14:e', 4, 4], 0x19: ['bn2:14:e', 5, 4], 0x3E: ['bn2:10:4b', 0, 16], 0x40: ['bn2:14:2', 6, 17] };
const fx2 = (K, n, x, y, z = 0, more = {}) => { const [key, a, life] = FX2[n]; return K.draw(key, a, x, y, { z, life, ...more }); };
// Coming in: his own warp (animation 4, 3 frames, sound 0xDE) or, for the heavy ones, effect 0x14 (3 frames, then he's there); 0x1E standing.
function* in2(K, A, warp) {
  K.snd(0xDE);
  if (warp) { A.visible = true; K.pose(4); yield* K.wait(warp); K.pose(0); }
  else { fx2(K, 0x14, A.x, A.y, 16); K.pose(0); yield* K.wait(3); A.visible = true; }
  yield* K.wait(0x1F);
}
function* out2(K, A, warp) {
  if (warp) { K.pose(3); yield* K.wait(warp); A.visible = false; yield* K.wait(0x10); }
  else { fx2(K, 0x15, A.x, A.y, 16); A.visible = false; yield* K.wait(3 + 0x1E); }
}
const okFloor = (K, A) => K.solid(A.x, A.y); // 0x8008D8A: not on a floor panel, he goes straight back

const BN2 = {
  AirMan: { sprite: 'bn2:8:0', *run(K, A, s, sp) { // t1 0x1F (0x8093714): animation 5, sound 0xEE, a tornado (t3 0x3C, sprite 4/0xF) in each row of the column ahead
    yield* in2(K, A, 3); // speeds by row 4 / 3.3 / 2.9 px a frame (0x8093924): each spins 0x22 frames, then runs its row through everything until the field or the floor ends
    if (okFloor(K, A)) {
      K.pose(5); K.snd(0xEE); let live = 0;
      [0x40000, 0x34CCC, 0x2E666].forEach((v, y) => {
        const x0 = A.x + 1; if (!K.solid(x0, y) || K.block(x0, y)) return;
        live++; const f = K.draw('bn2:10:f', 0, x0, y, { flip: true, fx: x0 }); let armed = true;
        const touch = () => { const c = cellOf(f.fx); if (armed && K.hit(c, y)) { armed = false; fx2(K, 0xD, c + K.jit(), y, 16); } }; // one hit a panel (0x80AD43A re-arms on the next)
        K.obj(o => {
          if (o.t === 0x22) armed = true;
          if (o.t > 0x22) { const was = cellOf(f.fx); f.fx += v / 65536 / PX; f.x = f.fx; if (cellOf(f.fx) !== was) armed = true; }
          const c = cellOf(f.fx); if (!K.inField(c, y) || !K.solid(c, y)) { f.life = 0; live--; return false; }
          touch(); return true;
        });
      });
      yield; while (live) yield;
      yield; K.pose(6); yield* K.wait(5); K.pose(0); yield* K.wait(0x1F);
    }
    yield* out2(K, A, 3);
  } },
  QuickMan: { sprite: 'bn2:8:1', *run(K, A) { // t1 0x1E (0x80934D8): animation 5 for 0xD, a boomerang (t3 0x3B, sprite 4/0x14, 40 px up, sound 0xB0) from the panel ahead:
    yield* in2(K, A, 3); // 8 px a frame to the end of the field and back to his hand, hitting each panel it enters both ways; animation 6
    if (okFloor(K, A) && A.x + 1 <= 5) {
      K.pose(5); yield* K.wait(0xD); K.snd(0xB0);
      const y = A.y, f = K.draw('bn2:10:14', 0, A.x + 1, y, { z: 0x28, flip: true, fx: A.x + 1 }); let v = 8, cell = null, back = false;
      K.obj(() => {
        const c = cellOf(f.fx); if (v < 0 && c <= A.x) { f.life = 0; back = true; return false; }
        if (c !== cell) { cell = c; if (K.hit(c, y)) fx2(K, 0xD, c + K.jit(), y, 16); }
        if (v > 0 && f.fx + v / PX >= 5 + 1 / PX) v = -v; f.fx += v / PX; f.x = f.fx; return true; // turns before it would pass the last column's centre (0x80AD1D8)
      });
      while (!back) yield;
      yield; K.pose(6); yield* K.wait(3); K.pose(0); yield* K.wait(0x1F);
    }
    yield* out2(K, A, 3);
  } },
  CutMan: { sprite: 'bn2:8:2', *run(K, A) { // t1 0x1D (0x8093298): animation 0xA for 0x14, animation 0xB; on its 2nd frame sound 0xF2 and the hit on the panel ahead (3 frames); 0xF
    yield* in2(K, A, 3);
    if (okFloor(K, A)) {
      K.pose(0xA); yield* K.wait(0x14); K.pose(0xB); yield* K.wait(2); K.snd(0xF2);
      let hit = false; K.obj(o => { if (!hit && K.hit(A.x + 1, A.y)) { hit = true; fx2(K, 0xD, A.x + 1 + K.jit(), A.y, 16); } return o.t < 2; });
      yield* K.wait(2 + 0xF); K.pose(0); yield* K.wait(0x1F);
    }
    yield* out2(K, A, 3);
  } },
  FreezeMan: { sprite: 'bn2:8:6', *run(K, A, s, sp, H) { // t1 0x43 (0x809EBF8): animation 3 (cased in ice, sound 0x124), 0x1E, effect 0x3E on him, 0x3C; then 8 icicles
    yield* in2(K, A, 0); // (t3 0x6E, sprite 4/0x49), one every 0x14: over the enemy with the most HP (a tie: at random), or the panel before or behind it if that's
    if (okFloor(K, A)) { // the enemy's (0x809EE1A). Each falls from 80 px, 0.25 px/frame² faster a frame, hits below 30 px and is gone; one that misses lands (sound 0xF4), shakes and flickers out
      K.pose(3); yield* K.wait(18); K.snd(0x124); yield* K.wait(0x1E); fx2(K, 0x3E, A.x, A.y, 0, { flip: true }); yield* K.wait(0x1E + 0x1F);
      for (let i = 0; i < 8; i++) {
        if (i) yield* K.wait(0x14);
        const foes = H.foesOf(s), top = Math.max(...foes.map(e => e.hp)), e = foes.length ? K.pick(foes.filter(q => q.hp === top)) : null;
        if (e) { const [x, y] = K.pick([[e.x, e.y], [e.x + 1, e.y], [e.x - 1, e.y]].filter(([a, b], k) => !k || (K.inField(a, b) && H.sideAt(s, a, b) === 'e' && !K.block(a, b)))); icicle(K, x, y); }
      }
      yield* K.wait(0x78); K.pose(5); yield* K.wait(8 + 0x1F);
    }
    yield* out2(K, A, 0);
  } },
  SnakeMan: { sprite: 'bn2:8:8', *run(K, A, s, sp, H) { // t1 0x2A (0x80965C8), in his pot (t3 0x40, sprite 4/0x21). First a snake (t3 0x48, sprite 4/0x23) out of every hole on
    const pot = K.draw('bn2:10:21', 0, A.x, A.y, { flip: true, z: 1 }); // MegaMan's side, three at a time from the front column back (0x80968C4)
    yield* in2(K, A, 6); yield;
    const holes = []; for (let x = 5; x >= 0; x--) for (let y = 0; y < 3; y++) if (H.sideAt(s, x, y) === 'p' && ['broken', 'hole'].includes(H.panelType(s, x, y))) holes.push([x, y]);
    for (let i = 0; i < holes.length; i += 3) {
      let live = 0; for (const [x, y] of holes.slice(i, i + 3)) { live++; snake(K, s, sp, H, x, y, () => live--); }
      yield; while (live) yield;
    }
    // then himself: the enemy nearest his row (then column); the first free panel 3, 2 or 1 before it (0x8096A86; MegaMan's own counts as taken)
    let to = null, best = null;
    for (const e of H.foesOf(s)) for (let x = Math.max(0, e.x - 3); x < e.x; x++) if (!H.at(s, x, e.y) && !(x === K.p.x && e.y === K.p.y)) { const k = [Math.abs(e.y - A.y), Math.abs(e.x - A.x), e.y]; if (!best || k[0] < best[0] || (k[0] === best[0] && (k[1] < best[1] || (k[1] === best[1] && k[2] < best[2])))) { best = k; to = [x, e.y]; } break; }
    if (to) {
      K.pose(3); yield* K.wait(6); A.visible = false; [A.x, A.y] = to; pot.x = A.x; pot.y = A.y; K.anim(pot, 2); yield* K.wait(0x17); // into the pot, the pot tipped there
      A.visible = true; K.pose(8); K.snd(0x89); // he shoots out: 1, 2 and 3 panels ahead on frames 1, 2 and 4 (0x8096870)
      for (const [n, at] of [[1, 3], [2, 4], [3, 6]]) K.obj(o => { if (o.t < at) return true; if (K.hit(A.x + n, A.y)) fx2(K, 0xA, A.x + n + K.jit(), A.y, 16); return false; }); // (the hits land two frames after)
      yield* K.wait(5);
      K.pose(9); yield* K.wait(0x28); K.pose(0xA); yield* K.wait(6); K.anim(pot, 0);
    }
    K.pose(3); yield* K.wait(6); A.visible = false; pot.life = 0; yield* K.wait(0x10);
  } },
  GateMan: { sprite: 'bn2:8:e', *run(K, A, s, sp) { // t1 0x4C (0x80A173C): animation 5 (the gate opens, sound 0x113), 3 / 4 / 5 soldiers (t3 0x82, sprite 4/0x55) 0x14 apart; each forms on his
    yield* in2(K, A, 5); // panel in 32 frames (sound 0x81), marches 4 px a frame and goes with its first hit (sound 0x70); animation 7, and he waits for the last one
    K.pose(5); K.snd(0x113); yield* K.wait(8); let out = 0;
    for (let i = 0; i < 3 + K.ver; i++) {
      if (i) yield* K.wait(0x14);
      out++; const y = A.y, f = K.draw('bn2:10:55', 0, A.x, y, { flip: true, fx: A.x });
      const gone = () => { f.life = 0; out--; return false; };
      K.obj(o => {
        if (o.t === 0x10) K.snd(0x81);
        if (o.t === 33) K.anim(f, 1);
        if (o.t > 33) { f.fx += 4 / PX; f.x = f.fx; }
        const c = cellOf(f.fx); if (c > 5) return gone();
        if (!K.solid(c, y)) { fx2(K, 1, f.fx, y); return gone(); }
        if (K.hit(c, y)) { K.snd(0x70); fx2(K, 0, f.fx + K.jit(), y, 16); return gone(); }
        return true;
      });
    }
    yield* K.wait(0x1E); K.pose(7); while (out) yield;
    yield; K.pose(0); yield; yield* out2(K, A, 3);
  } },
  PlanetMan: { sprite: 'bn2:8:f', *run(K, A, s, sp, H) { // t1 0x47 (0x809FDE8): the nearest enemy ahead (row, then column) is marked (effect 0x40, sound 0x98); 0x14 later up to four planets
    yield* in2(K, A, 0); // (t3 0x80, sprite 4/0x4C: red, blue, yellow, green) above, behind, below and before it, where the panel is floor and free: effect 0x19, sound 0xD2,
    const near = H.foesOf(s).filter(e => e.x > A.x).sort((a, b) => Math.abs(a.y - A.y) - Math.abs(b.y - A.y) || a.x - b.x || a.y - b.y)[0]; // 0x28 frames, then 2 px a frame into it
    if (near) {
      const [X, Y] = [near.x, near.y]; fx2(K, 0x40, X, Y, 0, { life: 0x14 }); yield* K.wait(0x14 - 4); K.snd(0x98); yield* K.wait(6);
      [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dy], n) => {
        const x0 = X + dx, y0 = Y + dy; if (!K.solid(x0, y0) || H.at(s, x0, y0) || (x0 === K.p.x && y0 === K.p.y)) return;
        const f = K.draw('bn2:10:4c', n, x0, y0, { z: 16, fx: x0, fy: y0 }); fx2(K, 0x19, x0, y0, 16); K.snd(0xD2);
        K.obj(o => {
          if (o.t < 0x28) return true;
          f.fx -= dx * 2 / PX; f.fy -= dy * 2 / PY; f.x = f.fx; f.y = f.fy;
          const there = cellOf(f.fx) === X && cellOf(f.fy) === Y;
          if (there && K.hit(X, Y)) { fx2(K, 0xA, f.fx + K.jit(), f.fy, 16); f.life = 0; return false; }
          if ((X - f.fx) * -dx < -1e-6 || (Y - f.fy) * -dy < -1e-6 || o.t > 0x28 + 24) { fx2(K, 0xA, X + K.jit(), Y, 16); f.life = 0; return false; }
          return true;
        });
      });
    }
    yield* K.wait(0x78); yield* out2(K, A, 0);
  } },
  PharaohMan: { sprite: 'bn2:8:11', *run(K, A, s, sp, H) { // t1 0x3C (0x809C78C): a coffin (t3 0x66, sprite 4/0x3D) falls on the panel ahead; then it opens and does one of three (0x80B30C8, of 16 by
    yield* in2(K, A, 0); // version): its laser 12 / 11 / 10, a Ratton 2 / 3 / 4, or a stone cube 2. He leaves when it has shut again
    if (A.x + 1 <= 5) { const c = { done: false }; coffin(K, s, sp, H, A.x + 1, A.y, c); yield; while (!c.done) yield; yield; }
    yield* out2(K, A, 0);
  } },
};

function icicle(K, x, y) {
  const f = K.draw('bn2:10:49', 0, x, y, { z: 80, flip: true }); let v = 0, land = null;
  K.obj(o => {
    if (land === null) {
      v += 0.25; f.z -= v;
      if (f.z < 0x1E && K.hit(x, y)) { fx2(K, 9, x + K.jit(), y, 16); f.life = 0; return false; }
      if (f.z <= 0) { f.z = 0; if (!K.solid(x, y)) { fx2(K, 0x18, x, y, 16); f.life = 0; return false; } land = o.t; K.snd(0xF4); }
      return true;
    }
    const k = o.t - land; if (k <= 0xA) f.x = x + (k & 1 ? -1 : 1) / PX; else f.x = x; // shakes a pixel each way for 0xA; its hit stays on 0x14 frames
    if (k <= 0x14 && K.hit(x, y)) { fx2(K, 9, x + K.jit(), y, 16); f.life = 0; return false; }
    if (k > 0x14) f.hidden = !(k & 2);
    if (k >= 0x14 + 0x1E) { f.life = 0; return false; }
    return true;
  });
}
function snake(K, s, sp, H, x, y, end) { // rises 2 px a frame to 10, waits 0x30, sound 0xB0, animation 1 (9 frames), then 16 px a frame straight at the nearest enemy ahead (0x80AE86E; none: down the row)
  const f = K.draw('bn2:10:23', 0, x, y, { flip: true, fx: x, fy: y });
  const t = H.foesOf(s).filter(e => e.x > x).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y) || a.x - b.x || a.y - b.y)[0], to = t ? [t.x, t.y] : null;
  const dx = to ? (to[0] - x) * PX : 1, dy = to ? (to[1] - y) * PY : 0, d = Math.hypot(dx, dy), n = to ? Math.max(1, Math.round(d / 16)) : 1e9; let k = 0;
  const gone = () => { f.life = 0; end(); return false; };
  K.obj(o => {
    if (o.t < 5) { f.z += 2; return true; }
    if (o.t === 5 + 0x30) { K.snd(0xB0); K.anim(f, 1); }
    if (o.t < 5 + 0x30 + 9) return true;
    k++; f.fx += 16 * dx / d / PX; f.fy += 16 * dy / d / PY; f.x = f.fx; f.y = f.fy;
    if (to && k >= n) { if (K.hit(to[0], to[1])) fx2(K, 0xA, to[0] + K.jit(), to[1], 16); fx2(K, 0x18, to[0], to[1], f.z); return gone(); }
    return K.inField(cellOf(f.fx), cellOf(f.fy)) ? true : gone();
  });
}
function coffin(K, s, sp, H, x, y, c) {
  const f = K.draw('bn2:10:3d', 0, x, y, { z: 100, flip: true }), end = () => { f.life = 0; c.done = true; return false; };
  let v = 0, land = null, act = null, shut = null;
  K.obj(o => {
    if (land === null) { // from 100 px, 0x2800 faster a frame; onto an empty floor panel (shake 10, sound 0x7E), else only a puff
      f.z += v; v -= 0x2800 / 65536; if (f.z > 0) return true; f.z = 0;
      if (!K.solid(x, y) || H.at(s, x, y)) { fx2(K, 0x18, x, y); return end(); }
      land = o.t; K.shake(10); K.snd(0x7E); return true;
    }
    if (o.t === land + 0x20) { const r = Math.floor(H.rng(s) * 16); act = r < [12, 11, 10][K.ver] ? 'laser' : r < 14 ? 'ratton' : 'cube'; K.anim(f, 1); }
    const k = o.t - land - 0x20; if (k < 0) return true;
    if (k === 5) K.anim(f, 2);
    if (k === 0x1B + (act === 'laser' ? 0 : 0x16)) { // the Ratton and the cube come 0x14 later (state 8 / 0x10 of the coffin)
      if (act === 'laser') { // t3 0x61 (sprite 4/0x40, sound 0x97): it reaches the panels ahead one by one on frames 6, 9, 0xC, 0xE and 0x11 (0x80B2308); 0x32, then animation 2
        K.snd(0x97); const L = K.draw('bn2:10:40', 0, x + 2.4, y, { flip: true });
        K.obj(q => { const n = [6, 9, 0xC, 0xE, 0x11].indexOf(q.t); if (n >= 0 && K.hit(x + 1 + n, y)) fx2(K, 0xD, x + 1 + n + K.jit(), y, 16); if (q.t === 0x32) K.anim(L, 2); if (q.t < 0x32 + 12) return true; L.life = 0; shut = 0; return false; });
      }
      if (act === 'ratton') { ratton(K, s, H, x + 1, y); shut = -0x15; }
      if (act === 'cube') cube(K, s, H, x + 1, y, () => { shut = 0; });
    }
    if (shut !== null) { if (shut === 0) K.anim(f, 0); if (++shut > 0x1E) return end(); }
    return true;
  });
}
function ratton(K, s, H, x, y) { // t3 0x55 (sprite 4/0xD, sound 0xAF, 100 damage): 2.5 px a frame, a panel every 16; at each one it turns up or down once an enemy is in that column, another row
  K.snd(0xAF); const f = K.draw('bn2:10:d', 0, x, y, { flip: true, fx: x, fy: y }); let vy = 0;
  K.obj(o => {
    if (!vy && o.t % 16 === 0) { const c = cellOf(f.fx), e = H.foesOf(s).find(q => q.x === c && q.y !== y); if (e) vy = Math.sign(e.y - y); }
    if (vy) f.fy += vy * 2.5 / PY; else f.fx += 2.5 / PX;
    f.x = f.fx; f.y = f.fy; const cx = cellOf(f.fx), cy = cellOf(f.fy);
    if (!K.inField(cx, cy) || !K.solid(cx, cy)) { f.life = 0; return false; }
    if (K.hit(cx, cy, 100, 'none')) { K.snd(0x76); fx2(K, 0xF, f.fx, f.fy, 16); f.life = 0; return false; }
    return true;
  });
}
function cube(K, s, H, x, y, landed) { // t3 0x62 (sprite 4/0xE animation 3): its panel flashes 0x18, it falls from 100 px, 100 to whoever is under it; else it stands there, 100 HP, 6000 frames
  if (x > 5) { landed(); return; }
  let f = null, v = 0;
  K.obj(o => {
    if (o.t === 0) s.effects.push({ kind: 'panelflash', x, y, t: 0, life: 0x18, period: 8, on: 4 });
    if (o.t < 0x18) return true;
    f ??= K.draw('bn2:10:e', 3, x, y, { z: 100 }); f.z += v; v -= 0x2800 / 65536; if (f.z > 0) return true;
    f.life = 0; landed(); if (!K.solid(x, y)) return false;
    K.shake(10); K.snd(0x7E);
    if (H.at(s, x, y)) { K.hit(x, y, 100, 'none'); K.snd(0x95); fx2(K, 2, x, y, 16); return false; } // broken on it (sound 0x95)
    s.enemies.push({ id: s.nextId++, kind: 'coil', family: 'Cube', name: 'Cube', owner: 'player', sprite: 'bn2:10:e', palette: 0, flip: false, x, y, drawX: x, drawY: y, hp: 100, maxHp: 100, noHp: true, anim: 's3', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, life: 6000, z: 0, cycle: 0 });
    return false;
  });
}

// ---------------------------------------------------------------- BN1
// Effects of BN1's t4 0 (0x807B4E4): number → sprite, animation, frames.
const FX1 = { 0: ['bn1:0:ce', 0, 17], 1: ['bn1:0:d3', 0, 9], 0xF: ['bn1:0:e7', 0, 4], 0x10: ['bn1:0:e7', 1, 4], 0x19: ['bn1:0:f8', 0, 6], 0x26: ['bn1:0:a8', 0, 10] };
const fx1 = (K, n, x, y, z = 0, more = {}) => { const [key, a, life] = FX1[n]; return K.draw(key, a, x, y, { z, life, ...more }); };

const BN1 = {
  StoneMan: { sprite: 'bn1:0:3a', *run(K, A, s, sp, H) { // t1 0x1E (0x8061C70), three times: 0x1E, animation 1 for 0x3C, animation 3 for 0xA, he stamps (shake 0x1E, sound 0x7E), 0x3C, then 3 / 4 / 5
    K.snd(0xDE); A.visible = true; K.pose(0); const count = new Map(); // stones (t3 0x26, sprite 0x8A) on different enemy floor panels without an object; the damage of all of them lands together 0x3C after (0x8061E9C)
    for (let r = 0; r < 3; r++) {
      K.pose(0); yield* K.wait(0x1E); K.pose(1); yield* K.wait(0x3C); K.pose(3); yield* K.wait(0xA); K.shake(0x1E); K.snd(0x7E); yield* K.wait(0x3D);
      const cells = []; for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) if (H.sideAt(s, x, y) === 'e' && K.solid(x, y) && !K.block(x, y)) cells.push([x, y]);
      for (const [x, y] of K.shuffle(cells).slice(0, 3 + K.ver)) { count.set(x * 3 + y, (count.get(x * 3 + y) || 0) + 1); stone(K, H, s, x, y); }
    }
    K.pose(0); yield* K.wait(0x3C);
    for (const e of H.foesOf(s)) { let n = 0; for (const [cx, cy] of e.cells || [[e.x, e.y]]) n = Math.max(n, count.get(cx * 3 + cy) || 0); if (n) { K.hurt(e, sp.damage * n); fx1(K, 0, e.x + K.jit(), e.y, 16); } }
    A.visible = false;
  } },
  IceMan: { sprite: 'bn1:0:2a', *run(K, A, s, sp) { // t1 0x1D (0x8061A64): animation 3, then 4 with his icy breath (sprite 0x89 animation 4); a blizzard (t3 0x2B, sprite 0x9D animation 1) in all three rows
    K.snd(0xDE); A.visible = true; K.pose(2); yield* K.wait(6); K.pose(0); yield* K.wait(0x2E); // (damage only: no freeze, checked in the running game) from the column ahead, a panel each 31 frames to the end of the field (sound 0x9C; no floor: unseen), hitting each panel it lights
    K.pose(3); yield* K.wait(7); K.pose(4); const breath = K.draw('bn1:0:89', 4, A.x, A.y, { flip: true });
    for (let y = 0; y < 3; y++) K.obj(o => {
      if (o.t % 31) return true; const x = A.x + 1 + o.t / 31; if (x > 5) return false;
      if (K.solid(x, y)) { K.snd(0x9C); K.draw('bn1:0:9d', 1, x, y, { life: 30 }); if (K.hit(x, y)) fx1(K, 0x19, x + K.jit(), y, 16); } return true;
    });
    yield* K.wait(0x78); breath.life = 0; K.pose(5); yield* K.wait(4 + 0x3C); K.pose(1); yield* K.wait(6); A.visible = false; yield* K.wait(0x3C);
  } },
  SkullMan: { sprite: 'bn1:0:46', *run(K, A, s, sp, H) { // t1 0x2F (0x8067970): animation 7, 8 as his skull (t3 0x30, sprite 0xA2, sound 0x81) goes up 10 px a frame from 50, comes over the enemy with the most HP
    K.snd(0xDE); A.visible = true; K.pose(2); yield* K.wait(7); K.pose(0); yield* K.wait(0x2E); // (0x8067B44; the first of equals), waits 0x30, falls: shake 0x1E, sound 0x7E; it sits 0x3C, then bursts (effect 0xF) as the hit lands
    K.pose(7); yield* K.wait(5); K.pose(8); K.snd(0x81);
    const foes = H.foesOf(s), top = Math.max(...foes.map(e => e.hp)), e = foes.find(q => q.hp === top), to = e ? [e.x, e.y] : [3 + Math.floor(H.rng(s) * 3), Math.floor(H.rng(s) * 3)];
    const f = K.draw('bn1:0:a2', 0, A.x + 8 / PX, A.y, { z: 0x32, flip: true });
    while (f.z < 256) { f.z = Math.min(256, f.z + 10); yield; }
    [f.x, f.y] = to; yield* K.wait(0x31); K.anim(f, 1);
    while (f.z > 0) { f.z = Math.max(0, f.z - 10); yield; }
    K.shake(0x1E); K.snd(0x7E); K.anim(f, 2); yield* K.wait(0x3C); f.life = 0; fx1(K, 0xF, to[0], to[1], 16); if (K.hit(to[0], to[1])) fx1(K, 0, to[0] + K.jit(), to[1], 16);
    K.pose(9); yield* K.wait(5 + 0x64); K.pose(1); yield* K.wait(3); A.visible = false; yield* K.wait(0x3C);
  } },
  ColorMan: { sprite: 'bn1:0:47', *run(K, A) { // t1 0x3A (0x8069BC8) in the middle of MegaMan's back column, and two dolls (t1 0x3B, sprite 0xA5) above and below: the top one sends a fire tower down its row at once,
    A.x = 0; A.y = 1; K.snd(0xDE); fx1(K, 0x10, 0, 1, 0x20); A.visible = true; K.pose(1); // the bottom one an aqua tower 0x79 later (0x8069E9C / 0x8069EEC); all leave with effect 0xF
    const dolls = [[0, 0, 1, 1, 0xF0, 'fire'], [0, 2, 0, 0x79, 0x78, 'aqua']].map(([x, y, pal, at, stay, el]) => {
      const f = K.draw('bn1:0:a5', 0, x, y, { flip: true, pal }); fx1(K, 0x10, x, y, 0x18);
      K.obj(o => { if (o.t === 0x1F + at) tower(K, x, y, el); if (o.t < 0x1F + at + stay + 0x78) return true; fx1(K, 0xF, x, y, 0x18); f.life = 0; return false; }); return f;
    });
    yield* K.wait(0x1F + 0xF0 + 0x78); fx1(K, 0xF, 0, 1, 0x20); A.visible = false; while (dolls.some(f => f.life)) yield; yield;
  } },
  SharkMan: { sprite: 'bn1:0:59', *run(K, A) { // t1 0x3D (0x806A324), a fin in each row of MegaMan's column that has floor and no object: his own rises (splash, animation 4), 0x3C, dives (6), and all three come up
    K.snd(0xDE); const X = A.x, rows = [2, 1, 0].filter(y => y !== A.y && K.solid(X, y) && !K.block(X, y)); // (animation 9) and race (animation 3, sound 0x94) at 5 / 7 / 9 px a frame, hitting every panel, until the floor ends or an object stands in the way
    fx1(K, 0x26, X, A.y); A.visible = true; K.pose(4); yield* K.wait(5 + 0x3C); K.pose(6); fx1(K, 0x26, X, A.y); yield* K.wait(6);
    A.visible = false; let live = 0;
    for (const y of [A.y, ...rows]) {
      live++; const f = K.draw('bn1:0:59', 9, X, y, { flip: true, fx: X }); let cell = X, stop = null;
      K.obj(o => {
        if (stop !== null) { if (o.t < stop + 8) return true; f.life = 0; live--; return false; }
        if (o.t === 14) { K.anim(f, 3); if (y === A.y) K.snd(0x94); }
        if (o.t < 14) return true;
        f.fx += [5, 7, 9][K.ver] / PX; f.x = f.fx; const c = cellOf(f.fx); if (c === cell) return true; cell = c;
        if (!K.solid(c, y) || K.block(c, y)) { stop = o.t; K.anim(f, 7); fx1(K, 0x26, f.fx, y); return true; }
        if (K.hit(c, y)) fx1(K, 0x19, c + K.jit(), y, 16); return true;
      });
    }
    while (live) yield; yield;
  } },
  BombMan: { sprite: 'bn1:0:5b', *run(K, A, s, sp, H) { // t1 0x4B (0x806DE2C): a bomb (t3 0x57, sprite 0xAB) 18 px before him; 0x3C, animation 5, kicked on its 15th frame (sound 0x8E) three panels on (53 frames in the air); it
    K.snd(0xDE); A.visible = true; K.pose(3); const y = A.y, tx = A.x + 3, b = K.draw('bn1:0:ab', 0, A.x + 18 / PX, y); // lands and blinks (animation 3) 0x3C, then the cross explosion (0x8081C68); only on an enemy floor panel
    yield* K.wait(0x3C); K.pose(5); yield* K.wait(0x10); K.snd(0x8E); const x0 = b.x; let done = false, v = 2.5;
    K.obj(o => {
      const k = o.t + 1; if (k < 53) { b.x = x0 + (tx - x0) * k / 53; b.z = Math.max(0, b.z + (v -= 0x1800 / 65536)); return true; }
      if (k === 53) { b.x = tx; b.z = 0; if (!K.solid(tx, y)) { b.life = 0; done = true; return false; } K.anim(b, 3); return true; }
      if (k < 53 + 0x3C) return true;
      b.life = 0; done = true; if (H.sideAt(s, tx, y) === 'e') blast(K, s, H, tx, y, null); else fx1(K, 0, tx, y); return false;
    });
    yield* K.wait(3); K.pose(7); while (!done) yield;
    yield* K.wait(0x1E + 0xA); A.visible = false;
  } },
  MagicMan: { sprite: 'bn1:0:51', *run(K, A, s, sp, H) { // t1 0x4A (0x806DC38): animation 3, a spark (t4 0x3B, sprite 0xA7, sound 0x8F) for 0x1E, then blue fire (t3 0x56, sprite 0xA0) from the panel ahead, a panel every 0xF frames; the
    K.snd(0xDE); A.visible = true; K.pose(2); yield* K.wait(6); K.pose(0); yield* K.wait(0xA); K.pose(3); yield* K.wait(6); // first one on an enemy burns out there and hits; against viruses, 1 in 4 it deletes it outright (0x807A9A8: a spark, 1000)
    const sp1 = K.draw('bn1:0:a7', 0, A.x, A.y, { flip: true }); K.snd(0x8F); yield* K.wait(0x1E); sp1.life = 0; K.snd(0xB6);
    const st = { done: false }; fire(K, s, sp, H, A.x + 1, A.y, st); yield* K.wait(0xA); K.pose(5); while (!st.done) yield;
    yield* K.wait(0xB); K.pose(1); yield* K.wait(6); A.visible = false; yield* K.wait(0x3C + 0xA);
  } },
};
function stone(K, H, s, x, y) { // from 80 px, 0x2400 faster a frame; at 18 px sound 0x95 and four chips (t4 0x13) that bounce off
  const f = K.draw('bn1:0:8a', 0, x, y, { z: 80 }); let v = 0;
  K.obj(() => {
    v += 0x2400 / 65536; f.z -= v; if (f.z > 18) return true; f.life = 0; K.snd(0x95);
    for (const [vx, vz] of [[0.5, 2.5], [-0.5, 3], [1, 2.5], [-0.5, 1.5]]) { const c = K.draw('bn1:0:8a', 1 + Math.floor(H.rng(s) * 4), x, y, { fx: x }); let w = vz, land = null; K.obj(o => { if (land === null) { c.fx += vx / PX; w -= 0x3000 / 65536; c.z += w; if (c.z < 0) { c.z = 0; land = o.t; } return true; } c.hidden = !!((o.t - land) & 2); if (o.t - land < 0xF) return true; c.life = 0; return false; }); }
    return false;
  });
}
function tower(K, x0, y, element) { // t3 0x10 records 4 (fire: sound 0x80, sprite 0x76) and 5 (aqua: 0xB2, 0x7B): each step a panel on; animation 0 (3 / 20 frames), animation 1 for 9; behind it a tower stays 0x1E more and sinks (t4 5)
  const [key, id, up] = element === 'fire' ? ['bn1:0:76', 0x80, 3] : ['bn1:0:7b', 0xB2, 20], step = up + 9;
  K.obj(o => {
    if (o.t % step) return true; const x = x0 + 1 + o.t / step; K.snd(id); if (x > 5) return false;
    const f = K.draw(key, 0, x, y, { flip: true }); if (K.hit(x, y, undefined, element)) fx1(K, element === 'fire' ? 1 : 0x19, x + K.jit(), y, 16);
    K.obj(q => { if (q.t === up) K.anim(f, 1); if (q.t === step + 0x1E) K.anim(f, 2); if (q.t < step + 0x1E + up) return true; f.life = 0; return false; });
    return true;
  });
}
function blast(K, s, H, x, y, dir) { // t4 0x4A (sprite 0xCC, sound 0x76): hits its panel; on its 8th frame the next one on — from the middle one all four ways, each of those straight on, over enemy floor panels
  K.snd(0x76); K.draw('bn1:0:cc', 0, x, y, { life: 12 }); if (K.hit(x, y)) fx1(K, 0, x + K.jit(), y, 16);
  K.obj(o => { if (o.t < 7) return true; for (const [dx, dy] of dir ? [dir] : [[0, -1], [0, 1], [-1, 0], [1, 0]]) if (K.solid(x + dx, y + dy) && H.sideAt(s, x + dx, y + dy) === 'e') blast(K, s, H, x + dx, y + dy, [dx, dy]); return false; });
}
// The instant hit (0x807A9A8): 1 in 4, 1000 damage (0x807A8E6), in battles of kind 0 only. BN1 starts every random encounter with kind 0 (0x8014A0C) and its
// boss fights with 5 (0x8084E76 …). So here: viruses and a Navi's SP ghost met while walking the net (s.ghost), not a boss Navi.
function fire(K, s, sp, H, x, y, st) {
  const f = K.draw('bn1:0:a0', 1, x, y, { z: 16, flip: true }); let mode = null, t0 = 0;
  const navi = !s.ghost && H.foesOf(s).some(H.isNavi), end = () => { f.life = 0; return false; };
  K.obj(o => {
    if (mode === null && o.t < 36 && K.foe(x, y)) { mode = !navi && Math.floor(H.rng(s) * 4) === 2 ? 'delete' : 'burn'; }
    if (mode === null && o.t === 0xF - 1) { if (x + 1 <= 5) fire(K, s, sp, H, x + 1, y, st); else mode = 'last'; }
    if (o.t < 36) return true;
    if (mode === 'burn') { if (K.hit(x, y)) fx1(K, 0, x + K.jit(), y, 16); st.done = true; return end(); }
    if (mode === 'delete') {
      if (o.t === 36) { f.life = 0; K.draw('bn1:0:a6', 1, x, y, { life: 0x1E, flip: true }); K.snd(0x8F); }
      if (o.t < 36 + 0x1E) return true; K.hit(x, y, 1000); fx1(K, 0, x + K.jit(), y, 16); st.done = true; return false;
    }
    if (mode === 'last') st.done = true; return end();
  });
}

// NAVI_SCRIPTS entries: 'AirMan12' … (a name of their own, so no newer game's script is replaced)
export function oldNaviScripts(H) {
  const out = {};
  for (const [game, list] of [['bn2', BN2], ['bn1', BN1]]) for (const [name, N] of Object.entries(list)) out[name + '12'] = (s, sp, A) => { A.sprite = N.sprite; return script(s, sp, A, game, H, K => N.run(K, A, s, sp, H)); };
  return out;
}
