// Story battles with an objective of their own (story engine 1.15, app-made; Volume 1 Chapters 3 and 4, 27 Dec 2026). Both are ordinary
// battles in every other way: the Custom Screen, the folder, the buster, moving and losing work as always. The objective is
// kept in s.mode2 (nothing else reads or writes it) and drawn by src/ui/storybattle.mjs.
//
//   rescue  { hits }    B08. A possessed Navi (the pilot) can't be hurt: a bug on the back of his neck steers him. Roll lures
//                       him; while his back is turned the bug is exposed, and the first hit on his panel loosens it. After
//                       `hits` such hits MegaMan's Cannon knocks it off and the battle ends as `interrupt` (freed).
//                       Each opening: mark (the bug is exposed) → danger (he strikes; any hit on him stops the blow and Roll
//                       gets away, but the bug holds) → Roll is hit: the result is `lose` with s.mode2.why = 'roll'.
//   defend  { cycles }  B10. NumberMan studies his opponent behind a scanning shield nothing gets through, and throws one big
//                       die at a time. Its value is its strength: value × 10 damage, 1–3 over its row, 4–6 over its row and
//                       column. A die counts once, when it is resolved: burst, or shot down first. After `cycles` dice with
//                       the player's side still standing the battle ends as `interrupt` (held out).
//   volleys { count }   B12 (engine 1.17). Ordinary viruses; each attacker counts once: when its volley has been fired to the end with
//                       MegaMan still standing (it then withdraws), or when it is deleted first. A shot leaving, a hit that doesn't
//                       delete or time passing count for nothing. After `count` of them the battle ends as `interrupt`.
//   half    { percent } B13, round 1 (engine 1.17). The boss's HP stops at that share of his maximum, whatever the hit; reaching it with
//                       MegaMan standing ends the battle as `interrupt`, once. No victory, deletion or drops.
//   survive { frames }  engine 1.18. Stay standing that long; the seconds left show. The foes fight as always but keep their last HP.
//   damage  { amount }  engine 1.18. Take that much HP from the foes (a threshold in points rather than a share); they keep their last HP.
//   strike  { by, text? }  engine 1.19. The first hit of one of these kinds (storylayers.mjs HIT_KINDS) that takes HP from the boss settles it,
//                       once. A blocked hit, a hit on a shield or an aura and every other kind count for nothing; those never take his last HP.
//   attacks { count }   engine 1.20. Stay standing through that many of StoneMan's falling-stone attacks; each counts once, when it is over. He keeps his last HP.
export const STORY_MODES = ['rescue', 'defend', 'volleys', 'half', 'survive', 'damage', 'strike', 'attacks'];
export const VOLLEYS = { stagger: 45, leave: 24, done: 60, nudge: 420 }, HALF = { done: 44 }; // frames; app values
export const RESCUE = { rest: 150, lure: 34, mark: 130, danger: 56, strike: 14, freed: 60, shot: { at: 50, every: 90, damage: 10, speed: 1 / 14 }, finale: { warp: 8, fire: 26, off: 44, end: 130 } }; // frames; app values
export const DEFEND = { start: 70, ballGap: 100, between: 70, faces: [3, 6], hp: [20, 40], fuse: [150, 190], flight: 40, perPip: 10, done: 70 }; // frames; app values, the die and the NumberBalls are BN5's

const anim = (e, a) => { if (e.anim !== a) { e.anim = a; e.animT = 0; } };
const go = (e, st) => { e.state = st; e.stateT = 0; };
const say = (M, text, tone = 'info', t = 120) => { M.say = { text, tone, t }; };

export function setupStoryMode(s, O) {
  if (!O || !STORY_MODES.includes(O.type)) return;
  if (O.type === 'volleys') {
    s.mode2 = { type: 'volleys', need: O.count || 2, done: 0, idle: 0, settle: 0, result: null, say: null };
    s.enemies.forEach((q, i) => { q.volley = { n: i, over: false }; q.think = (q.think || 0) + i * VOLLEYS.stagger; });
    say(s.mode2, `Stop ${s.mode2.need === 2 ? 'two' : s.mode2.need} volleys!`, 'goal', 240); return;
  }
  if (O.type === 'survive' || O.type === 'damage') {
    for (const q of s.enemies) q.hpFloor = 1;
    s.mode2 = O.type === 'survive' ? { type: 'survive', need: 1, left: O.frames, settle: 0, result: null, say: null } : { type: 'damage', need: O.amount, done: 0, last: new Map(s.enemies.map(q => [q.id, q.hp])), settle: 0, result: null, say: null };
    say(s.mode2, O.type === 'survive' ? 'Hold out!' : 'Wear them down!', 'goal', 240); return;
  }
  const e = s.enemies.find(q => q.kind === 'navi'); if (!e) return;
  if (O.type === 'strike') { e.hpFloor = 2; s.mode2 = { type: 'strike', by: O.by, need: 1, foe: e.id, hit: false, settle: 0, result: null, say: null, ...(O.shieldText ? { lines: [O.shieldText, O.brokenText || 'Barrier broken!', O.text || 'Land the blow!'], broke: 0 } : {}) }; if (!O.shieldText) say(s.mode2, O.text || 'Land the blow!', 'goal', 240); return; } // shieldText (1.20): one instruction at a time, in the objective line itself
  if (O.type === 'attacks') { e.hpFloor = 1; e.mem.i = 1; s.mode2 = { type: 'attacks', need: O.count || 2, done: 0, foe: e.id, settle: 0, result: null, say: null }; say(s.mode2, 'Stay off the lit panels!', 'goal', 240); return; }
  if (O.type === 'half') {
    const floor = Math.max(1, Math.floor(e.maxHp * (O.percent || 50) / 100)); e.hpFloor = floor;
    s.mode2 = { type: 'half', floor, max: e.maxHp, settle: 0, result: null, say: null }; say(s.mode2, 'Bring his HP down to half!', 'goal', 240); return;
  }
  if (O.type === 'rescue') {
    s.mode2 = { type: 'rescue', need: O.hits || 2, done: 0, open: null, tries: 0, roll: { x: 5, y: 0, seq: 'idle', t: 0, hit: 0 }, result: null, say: null };
    Object.assign(e, { x: 4, y: 1, drawX: 4, drawY: 1, noHp: true, storyFoe: 'pilot', storyHit: pilotHit }); go(e, 'rest');
    say(s.mode2, 'Protect Roll! Hit the bug!', 'goal', 240);
  } else {
    s.mode2 = { type: 'defend', need: O.cycles || 2, done: 0, die: null, result: null, say: null };
    Object.assign(e, { x: 5, y: 1, drawX: 5, drawY: 1, noHp: true, storyFoe: 'scan', storyHit: scanHit }); go(e, 'start');
    say(s.mode2, `Survive ${s.mode2.need === 2 ? 'two' : s.mode2.need} dice attacks!`, 'goal', 240);
  }
}
// The foe's own step instead of his AI (engine.mjs main loop).
export function stepStoryFoe(e, api) { e.animT++; e.stateT++; if (e.flash) e.flash--;
  if (e.storyFoe === 'pause') return; // the round is over: he stands still for the last moment
  if (e.storyFoe === 'leave') { e.hidden = e.stateT > VOLLEYS.leave || !!(e.stateT & 2); return; } // a spent attacker withdraws
  (e.storyFoe === 'pilot' ? pilot : scanner)(e, api); }
// Once a frame after everything has moved. Returns a result ('interrupt' | 'lose') when the objective settles the battle.
export function storyModeEnd(s) {
  const M = s.mode2; if (!M) return null;
  if (M.say && --M.say.t <= 0) M.say = null;
  if (M.type === 'volleys') return volleysEnd(s, M);
  if (M.type === 'half') return halfEnd(s, M);
  if (M.type === 'strike' && M.lines) { const up = s.enemies.find(q => q.id === M.foe)?.layer?.shield?.hp > 0; if (!up && M.broke < 110) M.broke++; M.line = M.lines[up ? 0 : M.broke < 110 ? 1 : 2]; }
  if (M.type === 'strike') { if (s.player.hp <= 0 || !M.hit) return null; if (!M.settle) { const e = s.enemies.find(q => q.id === M.foe); if (e) anim(e, 'flinch'); if (!M.lines) say(M, 'A clean hit!', 'good', 100); } return settle(s, M, HALF.done); }
  if (M.type === 'attacks') { const e = s.enemies.find(q => q.id === M.foe), n = Math.min(M.need, e?.mem.drops || 0); if (s.player.hp <= 0) return null; if (n > M.done) { M.done = n; say(M, n >= M.need ? 'You held out!' : 'Again! Watch the panels!', n >= M.need ? 'good' : 'info', 110); } return M.done >= M.need ? settle(s, M, HALF.done) : null; }
  if (M.type === 'survive') { if (s.player.hp <= 0) return null; if (M.left > 0 && --M.left > 0) return null; if (!M.settle) say(M, 'You held out!', 'good', 100); return settle(s, M, HALF.done); }
  if (M.type === 'damage') { for (const q of s.enemies) { const h = M.last.get(q.id); if (h == null) continue; if (q.hp < h) M.done = Math.min(M.need, M.done + h - q.hp); M.last.set(q.id, q.hp); } if (s.player.hp <= 0 || (M.done < M.need && s.enemies.some(q => q.hpFloor && q.hp > 1))) return null; if (!M.settle) say(M, 'That did it!', 'good', 100); return settle(s, M, HALF.done); }
  for (const e of s.enemies) if (e.storyFoe) { e.hp = e.maxHp; e.paralyzed = e.frozen = e.bubble = e.flinchT = e.immobile = e.confused = e.blind = 0; } // nothing reaches him, whatever the chip
  if (M.result && s.player.hp > 0) return M.result;
  return null;
}

// ---------- volleys (B12) and half (B13, round 1) ----------
function settle(s, M, frames) { // the objective is met: everything still in the air is gone, and the last moment plays out
  s.hazards = []; s.modeHold = true; s.queue = []; for (const e of s.enemies) { e.target = null; if (!e.storyFoe) e.storyFoe = 'pause'; } if (++M.settle >= frames) M.result = 'interrupt'; return M.result;
}
function volleysEnd(s, M) {
  if (M.done >= M.need) return settle(s, M, VOLLEYS.done);
  if (s.player.hp <= 0) return null; // a lethal last shot is a defeat, never a volley stopped
  for (const e of s.enemies) { const V = e.volley; if (!V || V.over) continue;
    const spent = V.was === 'fire' && e.state === 'recover'; V.was = e.state;
    if (e.hp > 0 && !spent) continue;
    V.over = true; M.done++; M.idle = 0; say(M, e.hp > 0 ? `Dodged! ${M.done}/${M.need}` : `Attacker down! ${M.done}/${M.need}`, 'good', 110);
    if (e.hp > 0) { e.storyFoe = 'leave'; e.stateT = 0; e.intangible = true; e.target = null; e.counterT = 0; } // his part is over: he can't be hit or shoot again
  }
  if (!s.enemies.some(e => e.target) && ++M.idle === VOLLEYS.nudge && M.done < M.need) { M.idle = 0; say(M, 'Same row? They will fire!', 'info', 150); } // Gunners only fire down MegaMan's row
  return null;
}
function halfEnd(s, M) {
  const e = s.enemies.find(q => q.hpFloor); if (!e) return null; if (e.hp < M.floor) e.hp = M.floor; // whatever took the HP, it stops here
  if (s.player.hp <= 0) return null; // both at once: a defeat
  if (e.hp > M.floor && !M.settle) return null;
  if (!M.settle) { anim(e, 'flinch'); say(M, 'His HP is at half!', 'good', 100); }
  return settle(s, M, HALF.done);
}
// ---------- foresight (engine 1.17, B13 round 2): where the boss's next blow will land, lit while he winds up. Drawing only: his attacks
// and their timing are untouched. Known for JapanMan (src/battle/navis3.mjs): the spin two panels ahead, the arrow and the thrust down
// his row, the spearmen's rows.
export function foresee(e) {
  if (e.family === 'StoneMan') return e.state === 'drop' && e.mem.aim ? e.mem.aim : null;
  if (e.family !== 'JapanMan') return null; const row = (x1, y) => { const C = []; for (let x = 0; x <= x1; x++) C.push([x, y]); return C; };
  if (['fadeOut', 'fadeIn', 'settle'].includes(e.state) && e.dest) return e.after === 'spin' ? [[e.dest[0] - 2, e.dest[1]]] : e.after === 'thrust' ? row(e.dest[0] - 1, e.dest[1]) : null;
  if (e.state === 'spin' && e.stateT <= 58) return [[e.x - 2, e.y]];
  if (e.state === 'arrow' && e.stateT < 60) return row(e.x - 1, e.y);
  if (e.state === 'thrust' && e.stateT < 33) return [1, 2, 3].map(k => [e.x - k, e.y]).filter(c => c[0] >= 0);
  if (e.state === 'soldiers') return [0, 1, 2].flatMap(y => row(2, y));
  return null;
}

// ---------- rescue ----------
function pilotHit(s, damage) { // every hit on his panel comes here instead of taking HP
  const e = this, M = s.mode2; if (!(damage > 0) || M.result || e.state === 'finale' || e.state === 'freed') return;
  if (e.state === 'mark') {
    M.done++; M.tries++; s.effects.push({ kind: 'hit', x: e.x, y: e.y, t: 0, damage: 0, jx: 6, jy: -18 }); s.events.push({ type: 'hit', target: e.id, damage: 0 });
    if (M.done >= M.need) { go(e, 'finale'); M.open = null; anim(e, 'flinch'); say(M, 'BattleChip, in! Cannon!', 'good', 120); return; }
    go(e, 'freed'); M.open = null; anim(e, 'flinch'); say(M, `It's loose! ${M.need - M.done} more hit!`, 'good', 130); return;
  }
  if (e.state === 'danger') { M.tries++; go(e, 'freed'); M.open = null; anim(e, 'flinch'); s.effects.push({ kind: 'guard', x: e.x, y: e.y, t: 0 }); say(M, "It's still there! Again!", 'info', 130); return; }
  s.events.push({ type: 'guard', target: e.id }); s.effects.push({ kind: 'guard', x: e.x, y: e.y, t: 0 });
  if (e.state === 'rest' && !(M.say?.tone === 'goal')) say(M, "The bug's behind him. Wait!", 'info', 70);
}
function pilot(e, api) {
  const s = api.s, M = s.mode2, R = M.roll, T = RESCUE, p = s.player; R.t++;
  const place = (x, y) => { e.x = x; e.y = y; e.drawX = x; e.drawY = y; };
  switch (e.state) {
    case 'rest': { // facing MegaMan: he shoots down the rows, the bug is out of reach
      e.faceBack = false; if (e.stateT === 1) { anim(e, 'idle'); R.seq = 'idle'; }
      const S = T.shot, k = e.stateT - S.at;
      if (k === -16) { const y = p.y; if (y !== e.y) { place(4, y); api.sound(0x6B); } R.y = (e.y + 1) % 3; anim(e, 'gun'); }
      if (k === 0) { api.sound(0x8C); bolt(e, api); }
      if (k === 20) anim(e, 'idle');
      if (e.stateT >= T.rest) { go(e, 'lure'); M.next = [0, 1, 2].filter(y => y !== p.y)[Math.floor(api.rng() * 2)]; }
      return;
    }
    case 'lure': // Roll steps in behind him; he turns to her, his back to MegaMan
      if (e.stateT === 1) { R.y = M.next; R.x = 5; R.seq = 'appear'; R.t = 0; api.sound(0x6B); say(M, 'Roll: Over here!', 'roll', 70); }
      if (e.stateT === 14) { place(4, M.next); R.seq = 'idle'; }
      if (e.stateT >= 14) e.faceBack = true;
      if (e.stateT >= T.lure) { go(e, 'mark'); M.open = 'mark'; M.openT = 0; M.openLen = T.mark; api.sound(0x82); say(M, 'Now! Hit the bug!', 'mark', T.mark); }
      return;
    case 'mark': M.openT = e.stateT; if (e.stateT === 30) anim(e, 'throw'); if (e.stateT > 30) e.animT = 0;
      if (e.stateT >= T.mark) { go(e, 'danger'); M.open = 'danger'; M.openT = 0; M.openLen = T.danger; api.sound(0x8B); say(M, 'Stop him! Protect Roll!', 'danger', T.danger); }
      return;
    case 'danger': M.openT = e.stateT; e.animT = 0; if (e.stateT >= T.danger) { go(e, 'strike'); M.open = null; anim(e, 'throw'); api.sound(0xB0); } return;
    case 'strike': if (e.stateT === 8) { R.seq = 'flinch'; R.t = 0; R.hit = 1; s.effects.push({ kind: 'blast', x: R.x, y: R.y, t: 0 }); api.sound(0x70); say(M, 'Roll was hit! Try again.', 'danger', 200); }
      if (e.stateT >= T.strike + 50) { M.why = 'roll'; M.result = 'lose'; } return;
    case 'freed': if (e.stateT === 20) { R.seq = 'vanish'; R.t = 0; } if (e.stateT === 28) { R.y = (R.y + 1) % 3; R.seq = 'appear'; R.t = 0; } if (e.stateT === 36) R.seq = 'idle';
      if (e.stateT >= T.freed) { e.faceBack = false; go(e, 'rest'); e.stateT = 20; } return;
    case 'finale': { // the visual finish of the player's own hit: MegaMan's Cannon (no chip is used) and the bug comes away
      const F = T.finale, t = e.stateT; s.modeHold = true; s.hazards = s.hazards.filter(h => h.owner === 'story');
      if (t === F.warp) { p.x = Math.min(p.x, 2); p.y = e.y; p.drawX = undefined; p.drawY = undefined; p.dest = null; p.state = 'idle'; p.invuln = 200; }
      if (t === F.fire) { p.state = 'chip'; p.stateT = 0; p.chip = { name: 'Cannon', code: '*', lock: 40, story: true }; p.anim = 'cannon'; p.animT = 0; api.sound(0x8C); }
      if (t === F.off) { M.bug = { t: 0, x: e.x, y: e.y }; s.effects.push({ kind: 'blast', x: e.x + 0.3, y: e.y, z: 20, t: 0 }); api.sound(0x70); say(M, 'The pilot is free!', 'good', 200); }
      if (M.bug) M.bug.t++;
      if (t === F.off + 34) api.sound(0x72);
      if (t === F.off + 6) { anim(e, 'idle'); e.calm = true; }
      if (t >= F.end) M.result = 'interrupt'; return;
    }
  }
}
function bolt(e, api) { // his shot down the row (he aims at MegaMan while Roll is out of the way)
  const S = RESCUE.shot, y = e.y; let fx = e.x - 0.5;
  (api.s.spawning || api.s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { fx -= S.speed; h.bolt = { x: fx, y }; const p = api.s.player;
    if (Math.abs(fx - p.x) < 0.35 && p.y === y) { api.hitPlayerCells([[p.x, p.y]], S.damage); return false; } return fx > -0.6; } });
}

// ---------- defend ----------
function scanHit(s, damage) { const e = this, M = s.mode2; if (!(damage > 0) || M.result) return;
  s.events.push({ type: 'guard', target: e.id }); s.effects.push({ kind: 'guard', x: e.x, y: e.y, t: 0 }); e.scanHit = 14;
  if (M.say?.tone !== 'goal' && M.say?.tone !== 'die') say(M, 'Shielded! Hit the dice!', 'info', 110); }
function scanner(e, api) {
  const s = api.s, M = s.mode2, T = DEFEND, p = s.player; if (e.scanHit > 0) e.scanHit--;
  const place = (x, y) => { e.x = x; e.y = y; e.drawX = x; e.drawY = y; };
  if (M.done >= M.need) { if (e.state !== 'over') { go(e, 'over'); anim(e, 'idle'); s.modeHold = true; s.hazards = []; for (const q of s.enemies) if (q !== e) q.hp = 0; say(M, 'You held out!', 'good', 200); api.sound(0x72); } if (e.stateT >= T.done) M.result = 'interrupt'; return; }
  switch (e.state) {
    case 'start': if (e.stateT >= T.start) { M.balls = 1 + M.done; go(e, 'balls'); } return;
    case 'balls': // his own NumberBalls (BN5: one a row), so there is something to dodge between the dice
      if (e.stateT === 1) { place(5, Math.floor(api.rng() * 3)); anim(e, 'raise'); }
      if (e.stateT === 18) volley(e, api);
      if (e.stateT === 40) anim(e, 'idle');
      if (e.stateT >= T.ballGap + 30) { if (--M.balls > 0) { go(e, 'balls'); return; } go(e, 'kick'); }
      return;
    case 'kick':
      if (e.stateT === 1) { place(5, 1); anim(e, 'kick'); }
      if (e.stateT === 6) { die(e, api, M.done); api.sound(0xB2, 'bn5'); }
      if (e.stateT === 24) anim(e, 'idle');
      if (e.stateT > 24 && !M.die) { go(e, 'start'); }
      return;
  }
}
function volley(e, api) {
  const s = api.s, p = s.player, rows = [0, 1, 2]; const gap = Math.floor(api.rng() * 3); rows.splice(gap, 1); // two rows of three: there is always a way through
  rows.forEach((y, i) => { if (api.at(4, y)) return; api.addEnemy({ kind: 'coil', family: 'NaviObject', name: '', owner: e.id, palette: 0, state: 'idle', stateT: 0, animT: 0, flash: 0, discharge: 0, flip: false, z: 0, sprite: 'bn5numberball', anim: 'appear', hp: 10, maxHp: 10, x: 4, y, drawX: 4, drawY: y, fx: 4, t: 0, noFlip: true, stepFn(h) {
    h.t++; if (h.t === 1) api.sound(0x112, 'bn5'); if (h.t === 29) h.anim = 'ball'; if (h.t < 34 + 26 * i) return true;
    h.fx -= 1.7 / 40; h.drawX = h.fx; h.x = Math.max(0, Math.min(5, Math.round(h.fx)));
    if (y === p.y && Math.abs(h.fx - p.x) < 0.5) { api.hitPlayerCells([[p.x, p.y]], 20); api.sound(0x70, 'bn5'); s.effects.push({ kind: 'blast', x: p.x, y, t: 0 }); return false; }
    return h.fx > -0.6; } }); });
}
export const blastCells = (face, x, y) => { const C = []; for (let i = 0; i < 3; i++) C.push([i, y]); if (face >= 4) for (let j = 0; j < 3; j++) if (j !== y) C.push([x, j]); return C; };
function die(e, api, n) {
  const s = api.s, M = s.mode2, T = DEFEND, p = s.player, face = T.faces[n % T.faces.length], x = p.x, y = p.y, hp = T.hp[n % T.hp.length], fuse = T.fuse[n % T.fuse.length], x0 = e.x - 0.5, y0 = e.y, damage = face * T.perPip;
  // it comes down on the panel in front of the player's (or behind, at the edge): never on top of them
  const tx = x < 2 ? x + 1 : x - 1, cells = blastCells(face, tx, y); let resolved = false;
  const resolve = how => { if (resolved) return; resolved = true; M.die = null; if (p.hp > 0) { M.done++; say(M, how === 'shot' ? `Die destroyed! ${M.done}/${M.need}` : `Still standing! ${M.done}/${M.need}`, 'good', 100); } };
  M.die = { face, damage, cells, x: tx, y, t: 0, fuse, landed: false };
  say(M, `${face}: ${damage} damage, ${face >= 4 ? 'row+column' : 'one row'}!`, 'die', T.flight + fuse);
  api.addEnemy({ kind: 'coil', family: 'NaviObject', name: '', owner: e.id, palette: 0, state: 'idle', stateT: 0, animT: 0, flash: 0, discharge: 0, flip: false, sprite: 'bn5dice', anim: 'roll', hp, maxHp: hp, x: tx, y, drawX: x0, drawY: y0, z: 24, t: 0, airborne: true, storyDie: true, noHp: false,
    onDeath() { s.effects.push({ kind: 'blast', x: tx, y, t: 0 }); resolve('shot'); },
    stepFn(h) { h.t++; const D = M.die; if (D) D.t = h.t;
      if (h.t <= T.flight) { const k = h.t / T.flight; h.drawX = x0 + (tx - x0) * k; h.drawY = y0 + (y - y0) * k; h.z = 24 * (1 - k) + 70 * k * (1 - k); if (h.t === T.flight) { h.airborne = false; h.z = 0; h.anim = 'f' + face; if (D) D.landed = true; api.sound(0x115, 'bn5'); } return true; }
      const t = h.t - T.flight; h.hidden = t > fuse - 24 && !!(t & 2); if (t > fuse - 60 && t % 15 === 0) api.sound(0x82);
      if (t < fuse) return true;
      api.hitPlayerCells(cells, damage); for (const [cx, cy] of cells) s.effects.push({ kind: 'blast', x: cx, y: cy, t: 0 }); api.sound(0x10F, 'bn5');
      h.onDeath = null; resolve('burst'); return false; } });
}
