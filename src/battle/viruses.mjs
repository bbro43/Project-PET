// Virus definitions and AI. Stats are read from data/bn6-viruses.mjs (ROM tables);
// behaviour timings come from data/rules.mjs AI (each tagged with confidence).
import BN6 from '../../data/bn6-viruses.mjs';
import BN4 from '../../data/bn4-viruses.mjs';
import BN5V from '../../data/bn5-viruses.mjs';
import { BN5_VIRUS_FAMILIES, BN5_VIRUS_SPRITE, BN5_VIRUS_BEHAVIOUR, bn5Palette } from './viruses5.mjs';
import { useVirusChip, assignVirusChips } from './viruschips4.mjs';
import { BN4_VIRUS_FAMILIES, BN4_VIRUS_SPRITE, BN4_VIRUS_BEHAVIOUR, bn4Palette } from './viruses4.mjs';
import { AI } from '../../data/rules.mjs';
import { BN123_VIRUS_FAMILIES, BN123_VIRUS_SPRITE, BN123_VIRUS_BEHAVIOUR, bn123Stats } from './viruses123.mjs';
import { standable } from './panels.mjs';
const snd6 = (api, id) => api.sound(id, 'bn6'); // a BN6 sound at the frame its code plays it (PlaySoundEffect 0x80005CC)

export const PLAYABLE_FAMILIES = ['Mettaur', 'Piranha', 'Heady', 'Swordy', 'KillerEye', 'Quaker', 'Catack', 'Champy', 'WindBox', 'Trumpy', 'OldStove', 'HauntedCandle', 'Kettle', 'Puffy', 'StarFish', 'Dragon', 'ScareCrow', 'PulseBulb', 'BigHat', 'BombCorn', 'Shrubby', 'HoneyBomber', 'Gunner', 'FighterPlane', 'DarkMech', 'SnakeArm', 'Armadillo', 'Cragger', 'Nightmare', 'Billy', 'Melody', ...BN5_VIRUS_FAMILIES, ...BN4_VIRUS_FAMILIES, ...BN123_VIRUS_FAMILIES];
const SPRITE = { Mettaur: 'mettaur', Piranha: 'piranha', Heady: 'heady', Swordy: 'swordy', KillerEye: 'killereye', Quaker: 'quaker', Catack: 'catack', Champy: 'champy', WindBox: 'windbox', Trumpy: 'trumpy', OldStove: 'oldstove', HauntedCandle: 'hauntedcandle', Kettle: 'kettle', Puffy: 'puffy', StarFish: 'starfish', Dragon: 'dragon', ScareCrow: 'scarecrow', PulseBulb: 'pulsebulb', BigHat: 'bighat', BombCorn: 'bombcorn', Shrubby: 'shrubby', HoneyBomber: 'honeybomber', FighterPlane: 'fighterplane', DarkMech: 'darkmech', SnakeArm: 'snakearm', Armadillo: 'armadillo', Cragger: 'cragger', Nightmare: 'nightmare', Gunner: 'gunner', Billy: 'billy', Melody: 'melody', Mettaur4: 'bn4mettaur' };
// BN4 families (data/bn4-viruses.mjs, six versions: base, EX, 2, 2EX, 3, 3EX); their palettes come from each AI's own code.
const BN4_PALETTE = { Billy: v => v * 2, Melody: v => v < 3 ? 0 : v < 4 ? 3 : 6, Mettaur4: v => v };
const isOld = family => BN123_VIRUS_FAMILIES.includes(family);
const stats = family => isOld(family) ? bn123Stats(family) : family === 'Mettaur4' ? BN4.families.Mettaur : BN6.families[family] || (BN5V.families[family]?.shared ? null : BN5V.families[family]) || BN4.families[family];
const isBN4 = family => BN4_VIRUS_FAMILIES.includes(family);
const isBN5 = family => !BN6.families[family] && !!BN5V.families[family] && !BN5V.families[family].shared;
// BN4 warp effects (t4 0 effects 0x15 / 0x16 → sprite 0x14/0x0D animation 2 / 3, 4 frames)
const warpFx = (api, e, seq, x, y, z) => (api.s.spawning || api.s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.draw = { key: 'bn4warp', seq, x, y, z }; return h.t < 4; } });
const pv = (param, variant) => Array.isArray(param.value) ? param.value[variant] : param.value;

// In-game names, read from the ROM's enemy name strings.
export function virusName(family, variant) {
  return stats(family).variants[variant].name;
}

export function createVirus(family, variant, x, y, id) {
  const st = stats(family).variants[variant];
  if (isOld(family)) return { id, family, variant, name: st.name, sprite: BN123_VIRUS_SPRITE[family], palette: st.version, game: bn123Stats(family).game, // BN1–3: palette = version (0x8002BDC)
    x, y, homeX: x, homeY: y, hp: st.hp, maxHp: st.hp, element: st.element, damage: 0, state: 'idle', stateT: 0, anim: 'idle', animT: 0, think: 30, flash: 0, mem: {} };
  return {
    id, family, variant, name: virusName(family, variant), sprite: SPRITE[family] || (isBN4(family) ? BN4_VIRUS_SPRITE[family] : BN5_VIRUS_SPRITE[family]), palette: BN4_PALETTE[family] ? BN4_PALETTE[family](variant) : isBN4(family) ? bn4Palette(family, variant) : isBN5(family) ? bn5Palette(family, variant) : st.palette, ...(BN4_PALETTE[family] || isBN4(family) ? { game: 'bn4' } : isBN5(family) ? { game: 'bn5' } : {}),
    x, y, homeX: x, homeY: y, hp: st.hp, maxHp: st.hp, element: st.element, damage: st.damage,
    state: 'idle', stateT: 0, anim: 'idle', animT: 0, think: 30, flash: 0,
  };
}

const setAnim = (e, anim) => { e.anim = anim; e.animT = 0; };
// Counter window (object_setDefaultCounterTime, 16 frames): opened when an attack state starts (the app's reading).
// Counter windows come from each family's own object_setCounterTime call (set where it happens below); Catack, Champy, WindBox,
// Trumpy, OldStove, Kettle and HoneyBomber never call it, so they can't be countered.
// Blind or Confused (object flags 0xA000): each BN6 virus AI has its own reaction, read from its code (0x810A004 and on).
const isDazed = e => e.blind > 0 || e.confused > 0;
const freeOwn = (api, e, test = () => true) => { const out = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'e' && standable(api.s, x, y) && !api.at(x, y) && test(x, y)) out.push([x, y]); return out; };
const pickOne = (api, list) => list.length ? list[Math.floor(api.rng() * list.length)] : null;
const go = (e, state, anim) => { e.state = state; e.stateT = 0; if (anim) setAnim(e, anim); };

// api: { s, at(x,y), hitPlayerAt(x,y,damage,element), spawnWave(e,x,y,stepTicks), turnFree(e), takeTurn(e), endTurn(e) }
const BEHAVIOUR = {

  // 0x81135CC: flies forward across the whole field (wrapping round), twice; then a bombing run over MegaMan's area.
  FighterPlane(e, api) {
    const P = AI.FighterPlane, s = api.s, p = s.player, v = e.variant;
    switch (e.state) {
      case 'idle':
        if (--e.think > 0) return;
        if ((e.flights || 0) >= 2 && e.blind > 0 && !(e.confused > 0)) { e.flights = 0; e.think = 0x3C; return; } // 0x811368A: Blind → a 0x3C pause (attack 9) instead
        if ((e.flights || 0) >= 2 && e.confused > 0) e.flights = 0; // Confused → the count starts again, no attack
        if ((e.flights || 0) < 2) { e.flights = (e.flights || 0) + 1; e.fx = e.x; e.wrapped = false; e.passHit = -1; snd6(api, 0x1A9); /* 0x8113374 */ return go(e, 'fly', 'idle'); }
        if (!api.turnFree(e)) { e.think = pv(P.wait, v); return; }
        e.flights = 0; api.takeTurn(e); return go(e, 'windup', 'bank');
      case 'fly': {
        e.fx -= pv(P.flySpeed, v) / 40;
        if (!e.wrapped && e.fx < -0.5) { // off MegaMan's edge, back in from the far side
          e.fx += 6; e.wrapped = true;
          if (v > 0 && e.flights === 1 && p.y !== e.y && !api.at(e.x, p.y)) e.y = p.y;
        }
        const x = Math.round(e.fx);
        if (x === p.x && e.y === p.y && e.passHit !== x) { e.passHit = x; api.hitPlayerAt(x, e.y, e.damage); }
        if (e.wrapped && e.fx <= e.x) { e.drawX = null; e.think = pv(P.wait, v); return go(e, 'idle', null); }
        e.drawX = e.fx;
        return;
      }
      case 'windup':
        if (e.stateT >= P.windup.value) { e.k = 0; e.bx = 2; e.by = 0; go(e, 'bombs', 'bomb'); e.counterT = 30; /* counter window: 0x81134B0 */  BEHAVIOUR.FighterPlane(e, api); }
        return;
      case 'bombs': {
        const gap = pv(P.bombGap, v), path = P.path.value;
        if (e.stateT % gap === 0 && e.k <= path.length) {
          if (e.k > 0) { e.bx -= path[e.k - 1][0]; e.by += path[e.k - 1][1]; }
          s.hazards.push({ kind: 'planebomb', x: e.bx, y: e.by, burst: s.tick + gap, damage: pv(P.damage, v), owner: e.id });
          e.k++;
        }
        if (e.k > path.length && e.stateT % gap === 0) go(e, 'end', 'return');
        return;
      }
      case 'end':
        if (e.stateT >= 8) { setAnim(e, 'idle'); api.endTurn(e); e.think = pv(P.wait, v); go(e, 'idle', null); }
        return;
    }
  },

  // 0x8113D50: moves; every 3rd turn throws an elec ball that paralyzes; warps next to a paralyzed MegaMan and slashes.
  DarkMech(e, api) {
    const P = AI.DarkMech, s = api.s, p = s.player, v = e.variant;
    const front = () => e.x + (e.faceBack ? 1 : -1);
    switch (e.state) {
      case 'idle': {
        if (--e.think > 0) return;
        if (isDazed(e)) { e.think = 1; return; } // 0x8113DFC: no decisions while Blind / Confused
        if (p.paralyzed > 0 && !(p.invuln > 0) && api.turnFree(e)) {
          const spot = [[p.x + 1, p.y], [p.x - 1, p.y]].find(([x, y]) => x >= 0 && x <= 5 && !api.at(x, y));
          if (spot) { api.takeTurn(e); e.home = [e.x, e.y]; e.dest = spot; return go(e, 'charge', 'dash'); }
        }
        e.turns = (e.turns || 0) + 1;
        if (e.turns >= 3) { e.turns = 0; snd6(api, 0xB0); /* 0x8113A94 */ return go(e, 'throw', 'ready'); }
        const free = []; for (let x = 3; x < 6; x++) for (let y = 0; y < 3; y++) if (!api.at(x, y)) free.push([x, y]);
        if (free.length) [e.x, e.y] = free[Math.floor(api.rng() * free.length)];
        e.think = pv(P.moveWait, v); return;
      }
      case 'throw': {
        const rel = 4 + P.throwTicks.value;
        if (e.stateT === 4) setAnim(e, 'hold');
        if (e.stateT === rel) {
          setAnim(e, 'throw');
          s.hazards.push({ kind: 'elecball', fx: e.x - 1, fy: e.y, x: e.x - 1, y: e.y, speed: pv(P.ballSpeed, v), damage: P.throwDamage.value, paralyze: P.paralyzeTicks.value, owner: e.id });
        }
        if (e.stateT >= rel + P.throwAfter.value) { setAnim(e, 'idle'); e.think = pv(P.moveWait, v); go(e, 'idle', null); }
        return;
      }
      case 'charge': // the dash-ready animation runs, then it warps over two frames a panel
        if (e.stateT >= 3 + P.charge.value) { e.from = [e.x, e.y]; e.dashT = Math.max(1, Math.abs(e.dest[0] - e.x) * P.dashTicksPerPanel.value); go(e, 'dash', null); snd6(api, 0xBA); /* 0x81138FE */ e.counterT = 24; /* counter window: 0x81138D8, as it dashes */ }
        return;
      case 'dash': {
        const k = Math.min(1, e.stateT / e.dashT);
        e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * k; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * k;
        e.hidden = (e.stateT & 2) && k < 1;
        if (k >= 1) {
          e.hidden = false; e.drawX = e.drawY = null;
          if (!api.at(...e.dest)) [e.x, e.y] = e.dest;
          e.faceBack = e.x < p.x; e.highlight = [[[front(), e.y]]];
          go(e, 'warn', null);
        }
        return;
      }
      case 'warn':
        if (e.stateT >= P.slashWarn.value) { e.highlight = null; go(e, 'slash', 'slash'); snd6(api, 0xBD); /* 0x811396C */ e.counterT = 16; /* counter window: 0x8113A1C */ }
        return;
      case 'slash':
        if (e.stateT === 3) { api.hitPlayerAt(front(), e.y, pv(P.slashDamage, v), { sword: true }); /* type 7 (0x8113C10) */ s.effects.push({ kind: 'slash', area: 'sword', x: e.x, y: e.y, t: 0, flip: e.faceBack }); }
        if (e.stateT >= 12 + pv(P.slashAfter, v)) {
          const [hx, hy] = e.home; if (!api.at(hx, hy)) { e.x = hx; e.y = hy; }
          e.faceBack = false; setAnim(e, 'idle'); api.endTurn(e); e.think = pv(P.moveWait, v); go(e, 'idle', null);
        }
        return;
    }
  },

  // 0x8114710: hops between holes; pops up two panels in front of MegaMan and leaps onto him.
  SnakeArm(e, api) {
    const P = AI.SnakeArm, s = api.s, p = s.player, v = e.variant;
    const leap = (T, next) => {
      const k = Math.min(1, e.stateT / T);
      e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * k; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * k;
      e.z = Math.sin(Math.PI * k) * P.leapHeight.value;
      const q = Math.min(3, Math.floor(k * 4)); if (e.anim !== 'leap' + (q + 1)) setAnim(e, 'leap' + (q + 1));
      const x = Math.round(e.drawX);
      if (next === 'stay' && x !== e.lastX) { e.lastX = x; api.hitPlayerAt(x, e.dest[1], pv(P.damage, v)); }
      if (k >= 1) { e.z = 0; e.drawX = e.drawY = null; [e.x, e.y] = e.dest; e.airborne = false; setAnim(e, 'hole'); go(e, next, null); snd6(api, 0x1BE); } // into the hole 0x81145EC / 0x8114ECC
    };
    switch (e.state) {
      case 'idle': {
        if (e.anim !== 'hole') setAnim(e, 'hole');
        if (--e.think > 0) return;
        const tx = p.x + 2;
        if (!isDazed(e) && api.turnFree(e) && tx <= 5 && (tx >= 3 || p.x === 0) && (!api.at(tx, p.y) || api.at(tx, p.y) === e)) { // 0x8114AF0 (Blind) / 0x8114CF2 (Confused): no strike, it moves holes
          api.takeTurn(e); e.home = [e.x, e.y]; e.holes = [[e.x, e.y]];
          e.x = tx; e.y = p.y; e.dest = [tx - 2, p.y];
          e.highlight = [[[tx - 1, p.y], [tx - 2, p.y]].filter(([x]) => api.side(x, p.y) === 'p')];
          return go(e, 'warn', null);
        }
        const free = []; for (let x = 3; x < 6; x++) for (let y = 0; y < 3; y++) if (!api.at(x, y)) free.push([x, y]);
        if (!free.length) { e.think = pv(P.hopWait, v); return; }
        e.from = [e.x, e.y]; e.dest = free[Math.floor(api.rng() * free.length)]; e.airborne = true;
        snd6(api, 0xE1); /* 0x8114A42 */ return go(e, 'hop', null);
      }
      case 'hop': return leap(pv(P.hopTicks, v), 'rest');
      case 'rest': e.think = pv(P.hopWait, v); return go(e, 'idle', null);
      case 'warn':
        if (e.stateT >= P.warn.value) { e.highlight = null; e.from = [e.x, e.y]; e.lastX = e.x; e.airborne = true; go(e, 'leap', null); snd6(api, 0xE1); /* 0x8114546 */ e.counterT = 30; /* counter window: 0x81144E8 */ }
        return;
      case 'leap': return leap(pv(P.leapTicks, v), 'stay');
      case 'stay':
        if (e.stateT >= pv(P.stay, v)) {
          const [hx, hy] = e.home; if (!api.at(hx, hy)) { e.x = hx; e.y = hy; }
          e.holes = null; go(e, 'after', null);
        }
        return;
      case 'after':
        if (e.stateT >= P.after.value) { api.endTurn(e); e.think = pv(P.hopWait, v); go(e, 'idle', null); }
        return;
    }
  },

  // 0x81154F0: lines up with MegaMan's row, curls up and rolls 3–5 panels forward, then hops home.
  Armadillo(e, api) {
    const P = AI.Armadillo, s = api.s, p = s.player, v = e.variant;
    switch (e.state) {
      case 'idle': {
        if (--e.think > 0) return;
        if (isDazed(e)) { const ny = pickOne(api, [e.y - 1, e.y + 1].filter(y => y >= 0 && y <= 2 && !api.at(e.x, y) && standable(s, e.x, y))); if (ny !== null) { e.from = e.y; e.dest = ny; return go(e, 'slide', 'walk'); } e.think = 20; return; } // 0x8115598 → sub_81156AC: up or down at random, no roll
        if (e.y !== p.y) {
          const ny = e.y + Math.sign(p.y - e.y);
          if (!api.at(e.x, ny)) { e.from = e.y; e.dest = ny; return go(e, 'slide', 'walk'); }
          e.think = 20; return;
        }
        if (s.enemies.some(o => o !== e && o.hp > 0 && o.family === 'Armadillo' && o.rolling && o.y === e.y)) { e.think = 20; return; }
        e.rolling = true; e.fx = e.x; e.left = pv(P.rolls, v); e.passHit = -1;
        return go(e, 'curl', 'curl');
      }
      case 'slide': {
        const T = Math.round(24 / pv(P.slideSpeed, v)), k = Math.min(1, e.stateT / T);
        e.drawY = e.from + (e.dest - e.from) * k;
        if (k >= 1) { if (!api.at(e.x, e.dest)) e.y = e.dest; e.drawY = null; e.think = 1; go(e, 'idle', 'idle'); }
        return;
      }
      case 'curl':
        if (e.stateT >= P.curl.value) { e.next = e.x - 1; go(e, 'roll', 'roll'); snd6(api, 0x187); /* 0x8115264 */ e.counterT = 16; /* counter window: 0x81151CC, as it starts rolling */ }
        return;
      case 'roll': {
        e.fx = Math.max(e.next, e.fx - pv(P.rollSpeed, v) / 40); e.drawX = e.fx;
        const x = Math.round(e.fx);
        if (x === p.x && e.y === p.y && e.passHit !== x) { e.passHit = x; api.hitPlayerAt(x, e.y, e.damage); }
        if (e.fx <= e.next) {
          if (--e.left <= 0 || e.next - 1 < 0) return go(e, 'wait', 'ball');
          e.next--;
        }
        return;
      }
      case 'wait':
        if (e.stateT >= P.after.value) { e.hopFrom = e.fx; go(e, 'hop', 'roll'); }
        return;
      case 'hop': {
        const T = P.hop.value, k = Math.min(1, e.stateT / T);
        e.drawX = e.hopFrom + (e.x - e.hopFrom) * k; e.z = Math.sin(Math.PI * k) * 70;
        if (e.stateT === T - 8) setAnim(e, 'uncurl');
        if (k >= 1) { e.drawX = null; e.z = 0; e.rolling = false; go(e, 'rest', null); }
        return;
      }
      case 'rest':
        if (e.stateT === 16) setAnim(e, 'idle');
        if (e.stateT >= 24) { e.think = 20; go(e, 'idle', null); }
        return;
    }
  },

  // 0x8115950: raises its rock fist while MegaMan's column flashes, punches it down onto him, then catches it.
  Cragger(e, api) {
    const P = AI.Cragger, s = api.s, p = s.player, v = e.variant;
    switch (e.state) {
      case 'idle':
        if (!e.started) { e.started = true; e.think = P.firstWait.value; }
        if (--e.think > 0) return;
        if (v > 0 && !e.moved) {
          e.moved = true;
          const free = []; for (let x = 3; x < 6; x++) for (let y = 0; y < 3; y++) if (!api.at(x, y)) free.push([x, y]);
          if (free.length) [e.x, e.y] = free[Math.floor(api.rng() * free.length)];
          e.think = P.moveWait.value; return;
        }
        e.moved = false;
        if (e.confused > 0) { e.think = 1; return; } // 0x8115A02: Confused → its AI doesn't run
        e.tgt = [p.x, p.y];
        if (e.blind > 0) { const t = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p') t.push([x, y]); e.tgt = pickOne(api, t) || e.tgt; } // 0x811581C → sub_811592A: Blind → any panel of MegaMan's
        e.cells = [-1, 0, 1].map(dy => [e.tgt[0], e.tgt[1] + dy]).filter(([, y]) => y >= 0 && y <= 2);
        e.highlight = [e.cells];
        return go(e, 'lift', 'lift');
      case 'lift':
        if (e.stateT >= P.lift.value) { go(e, 'throw', 'throw'); snd6(api, 0x188); /* 0x8115868 */ e.counterT = 60; /* counter window: 0x811581C */ }
        return;
      case 'throw': {
        if (e.stateT === P.release.value) e.fist = { x: e.tgt[0], y: e.tgt[1], start: s.tick, land: s.tick + P.slam.value };
        if (e.stateT === P.release.value + P.slam.value) {
          api.hitPlayerCells(e.cells, pv(P.damage, v));
          s.effects.push({ kind: 'shake', t: 0 });
          for (const [x, y] of e.cells) { s.effects.push({ kind: 'spark', x, y, t: 0 }); api.crackPanel(x, y); } // 0x80B8748: the three panels crack
        }
        if (e.stateT >= P.release.value + P.slam.value + P.stay.value) { e.highlight = null; go(e, 'catch', 'catch'); }
        else if (e.stateT >= P.release.value + P.slam.value + 3) e.highlight = null;
        return;
      }
      case 'catch':
        if (e.stateT === 8) setAnim(e, 'settle');
        if (e.stateT >= 11) { e.fist = null; setAnim(e, 'idle'); e.think = P.after.value + (e.blind > 0 ? 0x3C : 0); go(e, 'idle', null); } // 0x81158DC: Blind → 0x3C longer
        return;
    }
  },

  // 0x8115DE0: hidden at first, then rises; moves around and swings its scythe over the column in front.
  // BN4 Mettaur (t1 2 0x80B3594), only as BN4 Roll's summons: BN6's structure with BN4's numbers, wave and dazed steps.
  Mettaur4(e, api) {
    const P = AI.Mettaur4, s = api.s, p = s.player, v = e.variant;
    const done = () => { api.endTurn(e); go(e, 'idle', 'idle'); };
    const dazed = e.blind > 0 || e.confused > 0;
    switch (e.state) {
      case 'idle':
        if (!api.turnFree(e)) { if (v > 0) go(e, 'hide', 'hide'); return; }
        api.takeTurn(e);
        if (!e.waited) { e.waited = true; e.think = 30; return go(e, 'wait', 'idle'); }
        if (dazed) { // 0x80B37A0: up or down, the first free in RNG order; then 2 in 16 the swing, else 50 and decide again
          const ny = [api.rng() < 0.5 ? [1, -1] : [-1, 1]][0].map(d => e.y + d).find(y => y >= 0 && y <= 2 && !api.at(e.x, y) && standable(s, e.x, y));
          e.dazedRoll = true; if (ny !== undefined) { e.ny = ny; return go(e, 'step', null); }
          return dazedRoll();
        }
        if (e.y !== p.y) { const ny = e.y + Math.sign(p.y - e.y); if (!api.at(e.x, ny) && standable(s, e.x, ny)) { e.ny = ny; return go(e, 'step', null); } }
        return go(e, 'attack', 'idle');
      case 'wait':
        if (--e.think <= 0) { if (e.dazedRoll) return dazedRoll(); go(e, 'idle', 'idle'); }
        return;
      case 'step': { // state 8: effect 0x15 8 px up, intangible 3 + 3, then the wait
        if (e.stateT === 1) { warpFx(api, e, 'e15', e.x, e.y, 8); e.hidden = true; }
        if (e.stateT === 4 && !api.at(e.x, e.ny)) { e.y = e.ny; e.drawY = e.y; }
        if (e.stateT >= 7) { e.hidden = false; e.think = pv(P.moveWait, v); go(e, 'wait', 'idle'); }
        return;
      }
      case 'attack': { // state 9: with no chip (+0x2A = 0xFFFF) straight to animation 1 for 64 (counter window 20 at 14, the wave at 37), then 40
        const t = e.stateT - 1, T = P.attackTicks.value;
        if (t === 0) setAnim(e, 'attack');
        if (t === 14) e.counterT = 20;
        if (t === 37) api.spawnWave(e, e.x - 1, e.y, pv(P.waveStepTicks, v), pv(P.damage, v), { key: 'bn4shockwave', anim: ['slow', 'slow', 'medium', 'medium', 'fast', 'fast'][v] });
        if (t === T) setAnim(e, 'idle');
        if (t >= T + 40) done();
        return;
      }
      case 'hide': {
        const [down, up] = P.hideTicks.value;
        if (e.stateT === down) { setAnim(e, 'hidden'); e.guard = true; }
        if (e.stateT >= down && api.turnFree(e) && e.anim === 'hidden') { setAnim(e, 'unhide'); e.guard = false; e.upAt = e.stateT; }
        if (e.upAt !== undefined && e.stateT >= e.upAt + up) { e.upAt = undefined; go(e, 'idle', 'idle'); }
        return;
      }
    }
    function dazedRoll() { e.dazedRoll = false; if (api.rng() * 16 < 2) return go(e, 'attack', 'idle'); e.think = 50; go(e, 'wait', 'idle'); }
  },
  // BN4 Billy, t1 0x13 (0x80B94E4): steps about; every 7+ (1–2 a step) throws a slow elec ball that walks toward MegaMan.
  Billy(e, api) {
    const P = AI.Billy, s = api.s, p = s.player, v = e.variant, ST = P.step.value;
    if (e.c === undefined) { e.c = 0; e.think = 40; } // 0x80B95F8: a 40-frame wait first
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'vanish':
        if (e.stateT === 1) warpFx(api, e, 'e16', e.x, e.y, 16); // 0x80B97FE: effect 0x16 16 px up
        if (e.stateT >= ST.vanish) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; warpFx(api, e, 'e15', e.x, e.y, 16); go(e, 'appear', 'appear'); } return; // 0x80B984A: 0x15
      case 'appear': if (e.stateT >= ST.appear) { go(e, 'idle', 'idle'); e.think = ST.wait[v]; } return;
      case 'throw': {
        const T = P.throw.value, t = e.stateT - 1;
        if (t === T.wind) { e.counterT = T.counter; setAnim(e, 'throw'); }
        if (t === T.wind + T.anim - T.releaseAt) { setAnim(e, 'throw2'); ball(); }
        if (t === T.wind + T.anim) setAnim(e, 'after');
        if (t >= T.wind + T.anim + T.after) { go(e, 'idle', 'idle'); e.think = 1; }
        return;
      }
    }
    function decide() {
      const dazed = e.blind > 0 || e.confused > 0;
      if (e.c < 7) { if (!dazed) e.c += 1 + Math.floor(api.rng() * 2); return step(); }
      e.c = 0;
      if (!dazed && useVirusChip(e, api)) { e.think = 1; return; } // 0x80B973A: its chip, if it has one and the time has come
      if (s.enemies.some(o => o !== e && o.hp > 0 && o.family === 'Billy' && o.state === 'throw') || s.hazards.some(h => h.owner === e.id && h.billyBall)) return step();
      return go(e, 'throw', 'idle');
    }
    function step() { // 0x800F83C with 0x80B96B8: a free neighbour of its own side
      const opts = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy]) => [e.x + dx, e.y + dy])
        .filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y));
      e.dest = opts.length ? opts[Math.floor(api.rng() * opts.length)] : [e.x, e.y]; go(e, 'vanish', 'vanish');
    }
    function ball() { // t3 0x2A 0x80D2000
      api.sound(0xAD, 'bn4'); // 0x80D20B0
      const B = P.ball.value, d = B.damage[v], status = B.status[v];
      s.hazards.push({ kind: 'fn', owner: e.id, billyBall: true, t: 0, fx: e.x - 1, fy: e.y, left: B.steps[v], k: 0, step(h) {
        if (h.k === 0) { // 0x80D2176: a step toward MegaMan's column, or (in it) toward his row
          h.dx = 0; h.dy = 0; const cx = Math.round(h.fx), cy = Math.round(h.fy);
          if (cy !== p.y && cx === p.x) h.dy = p.y > cy ? 1 : -1; else h.dx = p.x >= cx ? 1 : -1;
          if (cy === p.y && cx === p.x) h.dx = p.x >= cx ? 1 : -1;
        }
        h.k++; h.fx += h.dx / B.stepFrames; h.fy += h.dy / B.stepFrames;
        const x = Math.round(h.fx), y = Math.round(h.fy);
        if (x < 0 || x > 5 || y < 0 || y > 2) return false;
        if (x === p.x && y === p.y) { api.hitPlayerAt(x, y, d, { status }); return false; }
        h.draw = { key: 'bn4billyball', seq: 'ball', x: h.fx, y: h.fy, z: 10, flip: true };
        if (h.k >= B.stepFrames) { h.k = 0; if (--h.left <= 0) return false; }
        return true;
      } });
    }
  },

  // BN4 Melody, t1 0x11 (0x80B8BB8): hops between its rows; at 2+ hops it hops onto MegaMan's panel 1–4 times, then home.
  Melody(e, api) {
    const P = AI.Melody, s = api.s, p = s.player, v = e.variant, H = P.hop.value, A = P.attackHop.value;
    if (e.c === undefined) { e.c = 0; e.think = [10, 20, 30, 40, 50, 60][Math.floor(api.rng() * 2) * 4 + Math.min(3, e.slot || 0)] || 10; } // 0x80B8CE8
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'hop': case 'strike': {
        const J = e.state === 'hop' ? H : A, t = e.stateT - 1; // stepVirus counts the first frame as 1
        if (t === 0) { setAnim(e, 'crouch'); e.airborne = true; e.from = [e.x, e.y]; api.sound(0xC3, 'bn4'); } // 0x80B90E8: sound 0xC3
        if (t === 2) setAnim(e, 'air');
        const f = Math.min(1, t / J.frames);
        e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * f; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * f;
        e.z = Math.max(0, J.rise * t - J.gravity * t * (t - 1) / 2);
        if (e.state === 'strike') e.highlight = (t % 10) >= 5 ? null : [[e.dest]]; // 0x80B9274: lit 5 of every 10 frames
        if (e.state === 'strike' && e.z < A.hitBelow && t > J.frames / 2 && !e.struck && p.x === e.dest[0] && p.y === e.dest[1]) { e.struck = true; api.hitPlayerAt(p.x, p.y, e.damage); } // 0x80B91D6
        if (t < J.frames) return;
        e.z = 0; e.highlight = null; e.airborne = false; e.struck = false;
        if (!standable(s, ...e.dest)) e.dest = e.home || e.from; // a missing panel: back to its own (0x80B90F2)
        const o = api.at(...e.dest); if (o && o !== e) e.dest = e.from;
        [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'land');
        return go(e, 'landed', null);
      }
      case 'landed': {
        const t = e.stateT - 1;
        if (t === 4) setAnim(e, 'landed');
        if (e.plan === 'strike') { if (t < A.land[v]) return; return nextStrike(); }
        if (e.plan === 'first') { if (t < 10) return; e.plan = 'strike'; return nextStrike(true); }
        if (t < H.wait[v]) return;
        e.plan = null; go(e, 'idle', 'idle'); e.think = 1; return;
      }
    }
    function decide() {
      if (e.c >= 2 && !s.enemies.some(o => o !== e && o.hp > 0 && o.family === 'Melody' && o.plan)) { // attack 0x80B8DC0
        e.c -= [3, 2, 1, 2, 1, 1][v]; e.hops = [1, 2, 2, 3, 3, 4][v]; e.plan = 'first'; return hop();
      }
      e.c++; return hop();
    }
    function hop() { // 0x80B552A: a free panel of its side in another row
      const opts = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (y !== e.y && api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y)) opts.push([x, y]);
      e.dest = opts.length ? opts[Math.floor(api.rng() * opts.length)] : [e.x, e.y]; go(e, 'hop', null);
    }
    function nextStrike(first) {
      if (first) e.home = [e.x, e.y];
      else if (--e.hops <= 0) { e.plan = 'back'; e.dest = e.home; return go(e, 'hop', null); } // back home (0x80B8E24)
      const dazed = e.blind > 0 || e.confused > 0;
      if (dazed) { const opts = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && !(x === e.x && y === e.y)) opts.push([x, y]); e.dest = opts[Math.floor(api.rng() * opts.length)]; }
      else e.dest = [p.x, p.y];
      go(e, 'strike', null);
    }
  },
  Nightmare(e, api) {
    const P = AI.Nightmare, s = api.s, v = e.variant;
    switch (e.state) {
      case 'idle':
        if (!e.shown) { e.airborne = true; if (e.anim !== 'hidden') setAnim(e, 'hidden'); if (s.tick >= P.hiddenTicks.value) { e.shown = true; e.airborne = false; go(e, 'rise', 'appear'); snd6(api, 0x143); /* 0x8115EB2 */ } return; }
        if (--e.think > 0) return;
        e.moves = isDazed(e) ? 0 : (e.moves || 0) + 1; // 0x8115EF4: Blind / Confused → the count resets, it only moves
        if (isDazed(e) || e.moves <= pv(P.moves, v) || !api.turnFree(e)) {
          // picker 0x8115FCE: a free panel diagonal to MegaMan other than its corner, else beside him, else any of the six
          // (lists byte_8116100… by var 0x68, filter off_8116190: free on either side); then it faces him (sub_81161B0)
          const p = s.player, ok = ([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && (!api.at(x, y) || api.at(x, y) === e) && !(x === p.x && y === p.y);
          const at = ([dx, dy]) => [p.x - dx, p.y + dy]; // list offsets × his enemy direction (−1)
          const lists = [[[1, -1], [-1, 1], [1, 1]], [[-1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [1, 1]], [[-1, -1], [1, -1], [-1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]]];
          const side = [[[-1, 0], [1, 0]], [[-1, 0], [1, 0]], [[-1, 0], [1, 0]], [[-1, 0], [1, 0]], [[-1, 0]], [[1, 0]]];
          const all = [[-1, -1], [1, -1], [-1, 1], [1, 1], [-1, 0], [1, 0]];
          const k = e.corner ?? 0, one = l => { const c = l.map(at).filter(ok); return c.length ? c[Math.floor(api.rng() * c.length)] : null; };
          const pick = isDazed(e) ? pickOne(api, (() => { const o = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (ok([x, y]) && !(x === e.x && y === e.y)) o.push([x, y]); return o; })()) : one(lists[k]) || one(side[k]) || one(all); // sub_81160B0: anywhere free
          if (pick) {
            [e.x, e.y] = pick;
            const dx = p.x - e.x, dy = e.y - p.y; // (his X − MegaMan's) × enemy direction, and the row difference (sub_8116210)
            e.corner = dy === 0 ? (dx < 1 ? 4 : 5) : dx < 1 ? (dy < 1 ? 0 : 2) : (dy < 1 ? 1 : 3);
            e.faceBack = p.x > e.x;
          }
          e.think = pv(P.moveWait, v) + (isDazed(e) ? 0x3C : 0); return; // sub_8115F74
        }
        e.moves = 0; api.takeTurn(e);
        e.cells = [-1, 0, 1].map(dy => [e.x + (e.faceBack ? 1 : -1), e.y + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2); // list 4 at the panel it faces
        return go(e, 'mark', 'raise');
      case 'rise':
        if (e.stateT >= 35) { e.think = 20; go(e, 'idle', 'idle'); }
        return;
      case 'mark': // 16 frames with the scythe up, then the column flashes
        if (e.stateT === P.raise.value) e.highlight = [e.cells];
        if (e.stateT >= P.raise.value + P.mark.value) {
          e.highlight = null; setAnim(e, 'slash'); snd6(api, 0x10A); /* 0x8115D2A */ e.counterT = 16; /* counter window: 0x8115CF8 */  api.hitPlayerCells(e.cells, pv(P.damage, v), { sword: true }); // type 7 (0x8115D9C)
          s.effects.push({ kind: 'slash', area: 'wide', x: e.x, y: e.y, flip: !!e.faceBack, t: 0 });
          go(e, 'after', null);
        }
        return;
      case 'after':
        if (e.stateT === 26) setAnim(e, 'idle');
        if (e.stateT >= 26 + pv(P.after, v)) { api.endTurn(e); e.think = 1; go(e, 'idle', null); }
        return;
    }
  },

  PulseBulb(e, api) {
    const P = AI.PulseBulb, s = api.s, p = s.player, v = e.variant;
    if (isDazed(e)) return; // 0x8110E90: its AI doesn't run while Blind / Confused
    switch (e.state) {
      case 'idle':
        e.guard = true;
        if (--e.think > 0) return;
        if (e.y !== p.y) { const ny = e.y + Math.sign(p.y - e.y); if (!api.at(e.x, ny)) e.y = ny; e.think = 20; return; }
        if (!api.turnFree(e)) { e.think = 30; return; }
        api.takeTurn(e); e.guard = false; return go(e, 'open', 'open');
      case 'open': // sub_8110A8E: Unk_36 frames open, then the pulse
        if (e.stateT >= pv(P.preTicks, v)) {
          setAnim(e, 'pulse'); snd6(api, 0xF3); /* t3 0x80D6B04 */ e.counterT = 16; /* counter window: 0x8110A8E */ 
          const cells = [[e.x - 1, e.y], [e.x - 2, e.y - 1], [e.x - 2, e.y], [e.x - 2, e.y + 1]].filter(([x, y]) => x >= 0 && y >= 0 && y <= 2); // region 0x15 at the panel ahead
          const st = P.pulseStatus.value[v], opts = st.paralyze ? { paralyze: st.paralyze } : {};
          s.hazards.push({ kind: 'bx', owner: e.id, start: s.tick, cells, damage: pv(P.damage, v), opts, until: s.tick + pv(P.openTicks, v), lit: cells, draw: { key: 'pulsefx', seq: 'ring', dx: -40, flip: true }, x: e.x - 1, y: e.y }); // t3 0x8C, Param3 = Unk_0e
          go(e, 'pulsing', null);
        }
        return;
      case 'pulsing':
        if (e.stateT >= pv(P.openTicks, v)) go(e, 'close', null);
        return;
      case 'close':
        if (e.stateT >= pv(P.closeTicks, v)) { e.guard = true; api.endTurn(e); e.think = 60; go(e, 'idle', 'idle'); }
        return;
    }
  },

  // 0x8111330: three moves, then a hat thrown onto a marked panel.
  BigHat(e, api) {
    const P = AI.BigHat, s = api.s, p = s.player, v = e.variant;
    switch (e.state) {
      case 'idle':
        if (--e.think > 0) return;
        e.moves = (e.moves || 0) + 1;
        if (e.moves <= 3 || !api.turnFree(e)) {
          const free = []; for (let x = 3; x < 6; x++) for (let y = 0; y < 3; y++) if (!api.at(x, y)) free.push([x, y]);
          // the 4th move (sub_8111674): list 0xF around game panel (6,2) — his back two columns — never MegaMan's row
          const back = free.filter(([x, y]) => x >= 4 && y !== p.y);
          if (e.moves === 4) { if (back.length) [e.x, e.y] = back[Math.floor(api.rng() * back.length)]; }
          else if (free.length) [e.x, e.y] = free[Math.floor(api.rng() * free.length)];
          if (e.moves < 4 || !api.turnFree(e)) { if (e.moves > 4) e.moves = 3; e.think = pv(P.moveTicks, v) + 20; return; }
        }
        e.moves = 0; api.takeTurn(e); e.target = [e.x - 3, e.y];
        if (isDazed(e)) { const t = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && standable(s, x, y) && !api.at(x, y) && !(p.x === x && p.y === y)) t.push([x, y]); e.target = pickOne(api, t) || e.target; } // 0x81116D2 → sub_8111726: a random free panel of MegaMan's e.highlight = [[e.target]]; return go(e, 'aim', 'aim'); // sub_811170C: 3 panels ahead in its row
      case 'aim':
        if (e.stateT >= P.mark.value) { e.highlight = null; setAnim(e, 'throw'); snd6(api, 0xB2); /* 0x81112A2 */ e.counterT = 24; /* counter window: 0x811123C */  go(e, 'throw', null); }
        return;
      case 'throw':
        if (e.stateT === P.throwTicks.value) { s.hazards.push({ kind: 'estrike', x: e.target[0], y: e.target[1], hit: s.tick + 1, damage: pv(P.damage, v), elem: 'none', look: 'hat', owner: e.id }); snd6(api, 0x1BD); } // the hat 0x80D9C66
        if (e.stateT >= P.throwTicks.value + P.after.value) { api.endTurn(e); e.think = 30; go(e, 'idle', 'idle'); }
        return;
    }
  },

  // 0x8111DC0: from the front of its area, lob corn bombs onto MegaMan.
  BombCorn(e, api) {
    const P = AI.BombCorn, s = api.s, p = s.player, v = e.variant;
    switch (e.state) {
      case 'idle':
        if (--e.think > 0) return;
        if (e.x > 3 && !api.at(e.x - 1, e.y)) { e.x--; e.think = 30; return; }
        if (s.enemies.filter(o => o.family === 'BombCorn' && o.state === 'fire').length >= 2) { e.think = 20; return; }
        return go(e, 'fire', 'aim');
      case 'fire': {
        const n = pv(P.count, v), t = e.stateT - P.windup.value;
        if (t === -18 || (e.stateT === 0 && P.windup.value < 18)) e.counterT = 20; /* counter window: 0x8111B88, 18 frames before the shot */
        if (t === 0) { // sub_8111BDE: all the bombs at once — MegaMan's panel, a random panel of his back column, one of his middle column (each skipped when he stands in that column)
          setAnim(e, 'shoot'); snd6(api, 0x180); // 0x8111BA8
          const pick = x => { const ys = [0, 1, 2].filter(y => y !== p.y || x !== p.x); return [x, ys[Math.floor(api.rng() * ys.length)]]; };
          let targets = [[p.x, p.y], p.x !== 0 ? pick(0) : null, p.x !== 1 ? pick(1) : null].filter(Boolean).slice(0, n);
          if (isDazed(e)) { const own = []; for (let x = 3; x <= 5; x++) for (let y = 0; y < 3; y++) own.push([x, y]); targets = targets.map(() => pickOne(api, own)); } // 0x8111BFE → sub_8111D28: region 0x23 round game (6, 2), its own area
          for (const [x, y] of targets) s.hazards.push({ kind: 'lob', x0: e.x, y0: e.y, tx: x, y, start: s.tick, land: s.tick + P.flight.value, lit: true, damage: pv(P.damage, v), owner: e.id, boom: 0x70 }); // 0x80C576C
        }
        if (t >= pv(P.after, v) + (e.confused > 0 ? 0x3C : 0)) { e.think = 30; go(e, 'idle', 'idle'); } // 0x8111E14: Confused → 0x3C longer
        return;
      }
    }
  },

  // 0x81121F0: walk around; after standing a while, a thorn wave down the row.
  Shrubby(e, api) {
    const P = AI.Shrubby, s = api.s, p = s.player, v = e.variant;
    switch (e.state) {
      case 'idle':
        if (--e.think > 0) return;
        e.steps = (e.steps || 0) + 1;
        if (isDazed(e)) { const f = freeOwn(api, e, (x, y) => !(x === e.x && y === e.y)); const d = pickOne(api, f); if (d) [e.x, e.y] = d; e.steps = 0; e.think = 0x3C; return; } // 0x81122A0: Blind / Confused → off_8112688, a move with a 0x3C wait, no thorns
        if (e.steps <= 3 || !api.turnFree(e)) {
          const ny = e.y + Math.sign(p.y - e.y);
          if (ny !== e.y && !api.at(e.x, ny)) e.y = ny;
          else { const free = []; for (let x = 3; x < 6; x++) if (!api.at(x, e.y)) free.push(x); if (free.length) e.x = free[Math.floor(api.rng() * free.length)]; }
          e.think = pv(P.walkWait, v); return;
        }
        e.steps = 0; api.takeTurn(e);
        e.highlight = [[0, 1, 2, 3, 4, 5].filter(x => x < e.x).map(x => [x, e.y])];
        return go(e, 'aim', 'roll');
      case 'aim':
        if (e.stateT >= pv(P.mark, v)) {
          e.highlight = null; setAnim(e, 'attack'); e.counterT = 30; /* counter window: 0x8112104 */ 
          go(e, 'after', null);
        }
        return;
      case 'after':
        if (e.stateT === 0x19) snd6(api, 0x1A6), snd6(api, 0x1A7); // 0x81121CE
        if (e.stateT === 0x19) s.hazards.push({ kind: 'bolt', x: e.x - 1, fx: e.x - 1, y: e.y, dx: -P.waveSpeed.value / 40, damage: pv(P.damage, v), sprite: 'thornfx', seq: 'thorn', owner: e.id }); // sub_811219C: the thorn (t3 0x66) 0x19 frames in
        if (e.stateT >= pv(P.after, v) + 20) { api.endTurn(e); e.think = 60; go(e, 'idle', 'idle'); }
        return;
    }
  },

  // 0x81129A0: hop around now and then; one hive at a time releases 3 homing bees.
  HoneyBomber(e, api) {
    const P = AI.HoneyBomber, s = api.s, v = e.variant;
    const every = pv(P.moveEvery, v);
    if (every && e.state === 'idle' && s.tick % every === 0) {
      const free = []; for (let x = 3; x < 6; x++) for (let y = 0; y < 3; y++) if (!api.at(x, y)) free.push([x, y]);
      if (free.length) [e.x, e.y] = free[Math.floor(api.rng() * free.length)];
    }
    switch (e.state) {
      case 'idle':
        if (--e.think > 0) return;
        if (s.hazards.some(h => h.kind === 'bee' && h.owner === e.id) || !api.turnFree(e) || e.confused > 0) { e.think = 20; return; } // 0x8112A78: no bees while Confused
        api.takeTurn(e); return go(e, 'open', 'open');
      case 'open': {
        const T = pv(P.open, v), t = e.stateT - T;
        if (t === 0) { setAnim(e, 'release'); snd6(api, 0x1A8); } // 0x811293C
        if (t >= 0 && t % P.beeGap.value === 0 && t / P.beeGap.value < P.bees.value)
          s.hazards.push({ kind: 'bee', fx: e.x - 1, fy: e.y, x: e.x - 1, y: e.y, step: P.beeStep.value, next: s.tick + P.beeStep.value, until: s.tick + 6000, damage: pv(P.damage, v), owner: e.id });
        if (t >= P.beeGap.value * P.bees.value + P.after.value) { setAnim(e, 'close'); api.endTurn(e); e.think = 60; go(e, 'idle', null); }
        return;
      }
    }
  },

  // 0x810E7B0: the base Kettle is harmless; others appear beside MegaMan and burst steam.
  Kettle(e, api) {
    const P = AI.Kettle, s = api.s, p = s.player, v = e.variant;
    const hop = () => { const free = []; for (let x = 3; x < 6; x++) for (let y = 0; y < 3; y++) if (!api.at(x, y)) free.push([x, y]); if (free.length) [e.x, e.y] = free[Math.floor(api.rng() * free.length)]; };
    switch (e.state) {
      case 'idle': {
        if (v === 0) return;
        if (--e.think > 0) return;
        e.turns = (e.turns || 0) + 1;
        if (e.turns < 3 || !api.turnFree(e)) { hop(); e.think = pv(P.moveWait, v); return; }
        e.turns = 0;
        const spots = [[0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0]].map(([dx, dy]) => [p.x + dx, p.y + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && !api.at(x, y) && !(x === p.x && y === p.y));
        if (!spots.length) { e.think = 60; return; }
        api.takeTurn(e); e.home = [e.x, e.y]; [e.x, e.y] = spots[0];
        return go(e, 'boil', 'boil');
      }
      case 'boil':
        if (e.stateT === pv(P.boil, v)) { setAnim(e, 'hiss'); snd6(api, 0x184); } // 0x810E60C
        if (e.stateT === pv(P.boil, v) + P.hold.value) { setAnim(e, 'burst'); e.highlight = [[]]; snd6(api, 0x185); } // 0x810E6B4
        if (e.stateT === pv(P.boil, v) + P.hold.value + P.burst.value - 8) {
          const cells = []; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (dx || dy) cells.push([e.x + dx, e.y + dy]); // region list 0x10 (0x405FF10)
          api.hitPlayerCells(cells, pv(P.damage, v));
          for (const [x, y] of cells) if (x >= 0 && x <= 5 && y >= 0 && y <= 2) s.effects.push({ kind: 'spark', x, y, t: 0 });
        }
        if (e.stateT >= pv(P.boil, v) + P.hold.value + P.burst.value) {
          e.highlight = null; if (e.home && !api.at(...e.home)) [e.x, e.y] = e.home; api.endTurn(e);
          e.think = pv(P.moveWait, v); go(e, 'idle', 'idle');
        }
        return;
    }
  },

  // 0x810F010: drift every 20 frames, every 4th time spit a bubble.
  Puffy(e, api) {
    const P = AI.Puffy, s = api.s, p = s.player, v = e.variant;
    e.size ??= 0;
    if (e.hurt) { e.hurt = false; if (e.size < 2) e.grow = true; } // sub_810F090: any damage taken sets the grow flag below the largest size
    const sz = k => (e.size ? `${k}${e.size}` : k);
    if (e.state === 'grow') { // 0xB (sub_810EE64): animation 3 / 7, then the new size's idle
      if (e.stateT >= P.growTicks.value[e.size]) go(e, 'idle', sz('idle'));
      return;
    }
    if (e.state !== 'spit' && e.grow) { e.grow = false; e.size++; e.think = P.moveWait.value[e.size]; return go(e, 'grow', e.size === 1 ? 'grow1' : 'grow2'); } // decision 0x810F0D8 checks it first
    if (e.state === 'spit') { // 0xA (0x810EDB8 / 0x810EE04): one bubble every 15 frames, each lobbed onto MegaMan's panel (t3 0x6, lands after 49 frames)
      if (e.stateT % 15 === 0 && e.left > 0) {
        e.left--; snd6(api, 0x186); // 0x810EE30
        s.hazards.push({ kind: 'lob', x0: e.x - 1, y0: e.y, tx: p.x, y: p.y, start: s.tick, land: s.tick + 49, lit: true, damage: pv(P.damage, v), sprite: 'puffybubble', seq: 'fly', pal: v * 4, owner: e.id, boom: 0x1D0 }); // pop 0x80C5982
      }
      if (e.left <= 0 && e.stateT >= 20) go(e, 'idle', sz('idle'));
      return;
    }
    if (--e.think > 0) return;
    e.think = P.moveWait.value[e.size]; e.count = (e.count || 0) + 1;
    if (e.count >= 4) {
      e.count = 0; e.left = P.bubbles.value[e.size]; // byte_810F192 by size
      go(e, 'spit', sz('shoot')); e.counterT = 30; /* counter window: 0x810EDB8 */ return;
    }
    const free = []; for (let x = 3; x < 6; x++) for (let y = 0; y < 3; y++) if (!api.at(x, y)) free.push([x, y]);
    if (free.length) [e.x, e.y] = free[Math.floor(api.rng() * free.length)];
  },

  // 0x810F39C: three slow bubbles down its row, then a long wait.
  StarFish(e, api) {
    const P = AI.StarFish, s = api.s, v = e.variant;
    switch (e.state) {
      case 'idle':
        if (--e.think > 0) return;
        if (s.hazards.some(h => h.owner === e.id)) { e.think = 10; return; }
        e.left = e.confused > 0 ? 1 : P.count.value; e.nRel = e.left; go(e, 'release', 'open'); e.counterT = 16; /* counter window: 0x810F310 */ return; // 0x810F44C: Confused (0x8000) → one bubble
      case 'release':
        if ((e.stateT - 16) % P.gap.value === 0 && e.stateT >= 16 && e.left > 0) {
          e.left--; setAnim(e, 'shoot'); snd6(api, 0x124); // bubble 0x80CB93A (t3 0x3D: turns at MegaMan's front column toward his row, sub_80CBAFA; no Blind / Confused check in it, so a Blind StarFish's bubbles still aim)
          s.hazards.push({ kind: 'bolt', x: e.x - 1, fx: e.x - 1, y: e.y, dx: -pv(P.speed, v) / 40, turn: pv(P.speed, v), bubble: true, damage: pv(P.damage, v), sprite: 'starbubble', seq: 'bubble', owner: e.id });
        }
        if (e.left === 0 && e.stateT >= 16 + P.gap.value * (e.nRel ?? P.count.value)) { e.think = P.after.value + (e.blind > 0 ? 0x3C : 0); go(e, 'idle', 'idle'); } // Blind (0x2000): 0x3C longer
        return;
    }
  },

  // 0x810FCE0: dive under, then fly through MegaMan's column.
  Dragon(e, api) {
    const P = AI.Dragon, s = api.s, p = s.player, v = e.variant;
    switch (e.state) {
      case 'idle': {
        if (--e.think > 0) return;
        e.turns = (e.turns || 0) + 1;
        if (e.turns < 3 || !api.turnFree(e)) {
          const free = []; for (let x = 3; x < 6; x++) for (let y = 0; y < 3; y++) if (!api.at(x, y)) free.push([x, y]);
          if (free.length) [e.x, e.y] = free[Math.floor(api.rng() * free.length)];
          e.think = pv(P.after, v) + (e.confused > 0 ? 0x3C : 0); return;
        }
        e.turns = 0; api.takeTurn(e); e.home = [e.x, e.y]; e.passes = pv(P.passes, v);
        snd6(api, 0x1C9); return go(e, 'rise', 'rise'); // 0x810F66C
      }
      case 'rise':
        if (e.stateT >= P.rise.value) { e.hidden = true; e.airborne = true; go(e, 'under', null); }
        return;
      case 'under': // 0xA state 4: hidden, then the head drops in above the column behind MegaMan's (sub_810F9F6)
        if (e.stateT >= pv(P.under, v)) {
          if (p.hp <= 0) return finish();
          e.col = Math.min(5, p.x + 1); if (isDazed(e)) e.col = pickOne(api, [0, 1, 2, 3, 4, 5].filter(x => api.side(x, 0) === 'e')) ?? e.col; e.fx = e.col; e.fy = -1; // 0x810F660 → sub_810FA2C: Blind / Confused → random column
          e.dir = 1; e.turns = pv(P.passes, v); e.hitDone = false;
          e.hidden = false; e.drawX = e.col; e.drawY = e.fy; go(e, 'fly', 'rise'); snd6(api, 0xF7); /* 0x810F742 */ e.counterT = 16; /* counter window: 0x810F6C4 */
        }
        return;
      case 'fly': { // state 8: straight down / up the column at 4 px a frame
        e.fy += e.dir * P.speed.value / 24; e.drawY = e.fy;
        if (Math.round(e.fy) === (e.dir > 0 ? 2 : -1)) { // reached the bottom row / the top edge
          if (e.turns > 0 && e.col !== 0) { e.turnFrom = e.col; snd6(api, 0xF7); /* 0x810F860 */ return go(e, 'uturn', 'rise'); }
          e.tail = (e.dir > 0 ? 0x40 : 0x10) / P.speed.value; return go(e, 'out', 'rise'); // sub_810FCA2
        }
        hitCell();
        return;
      }
      case 'uturn': { // state 0xC: 40 px toward MegaMan's side in 10 frames on a 12 px half-circle, then back the other way
        const n = 40 / P.speed.value, k = Math.min(e.stateT, n);
        e.fx = e.turnFrom - k / n; e.drawX = e.fx; e.drawY = e.fy + e.dir * Math.sin(Math.PI * k / n) * 12 / 24;
        if (e.stateT >= n) { e.col = e.turnFrom - 1; e.fx = e.col; e.drawX = e.col; e.drawY = e.fy; e.dir = -e.dir; e.turns--; return go(e, 'fly', 'rise'); }
        hitCell();
        return;
      }
      case 'out': // state 0x10: carries on off the field, then home
        e.fy += e.dir * P.speed.value / 24; e.drawY = e.fy;
        if (e.stateT >= e.tail) finish();
        return;
    }
    function hitCell() {
      const x = Math.round(e.fx), y = Math.round(e.fy);
      e.highlight = y >= 0 && y <= 2 && x >= 0 ? [[[x, y]]] : null;
      if (!e.hitDone && y === p.y && x === p.x && p.state !== 'vanish') { e.hitDone = true; api.hitPlayerAt(x, y, pv(P.damage, v)); } // region cleared after a hit
    }
    function finish() {
      e.highlight = null; e.hidden = false;
      const [hx, hy] = e.home; if (!api.at(hx, hy)) { e.x = hx; e.y = hy; }
      e.drawX = e.x; e.drawY = e.y; e.airborne = false; api.endTurn(e); e.think = pv(P.after, v) + (e.confused > 0 ? 0x3C : 0); go(e, 'idle', 'idle'); // 0x810FF1C: Confused → 0x3C longer
    }
  },

  // 0x81104D4: heals itself every 180 frames and attacks; being hit sets it off too.
  ScareCrow(e, api) {
    const P = AI.ScareCrow, s = api.s, v = e.variant;
    e.lastHp ??= e.hp;
    const hit = e.hp < e.lastHp; e.lastHp = e.hp;
    switch (e.state) {
      case 'idle':
        e.clock = (e.clock ?? P.cycle.value) - 1;
        e.highlight = e.clock <= 60 && (e.clock & 4) ? [[[e.x, e.y]]] : null;
        if (e.clock > 0 && !hit) return;
        e.highlight = null;
        if (e.clock <= 0) { e.hp = e.maxHp; e.lastHp = e.hp; s.effects.push({ kind: 'heal', x: e.x, y: e.y, t: 0 }); snd6(api, 0x8A); }
        e.clock = P.cycle.value; return go(e, 'raise', 'raise');
      case 'raise':
        if (e.stateT >= P.windup.value) { setAnim(e, 'lit'); snd6(api, 0x12E); /* 0x81103D2 */ e.counterT = 30; /* counter window: 0x81103A0 */  e.beam = []; for (let x = e.x - 1; x >= 0; x--) e.beam.push([x, e.y]); go(e, 'thunder', null); }
        return;
      case 'thunder':
        api.hitPlayerCells(e.beam, pv(P.damage, v));
        if (e.stateT >= P.thunder.value) { e.beam = null; setAnim(e, 'end'); go(e, 'idle', null); }
        return;
    }
  },

  // 0x810C6F0: roll along the row, then fire the cannon (one Catack at a time).
  Catack(e, api) {
    const P = AI.Catack, s = api.s, v = e.variant;
    switch (e.state) {
      case 'idle':
        if (e.think === 30 && !e.started) { e.started = true; e.think = pv(P.firstWait, v); }
        if (--e.think > 0) return;
        {
          const row = [3, 4, 5].filter(x => x !== e.x && !api.at(x, e.y));
          e.from = e.x; e.dest = row.length ? row[Math.floor(api.rng() * row.length)] : e.x;
        }
        snd6(api, 0xC8); return go(e, 'roll', 'roll'); // 0x810C6C6
      case 'roll': {
        const T = pv(P.rollTicks, v), k = Math.min(1, e.stateT / T);
        e.drawX = e.from + (e.dest - e.from) * k;
        if (k >= 1) { if (!api.at(e.dest, e.y) || api.at(e.dest, e.y) === e) e.x = e.dest; e.drawX = e.x; go(e, 'ready', 'idle'); }
        return;
      }
      case 'ready':
        if (!api.turnFree(e)) { e.think = P.waitAfter.value; return go(e, 'idle', 'idle'); }
        api.takeTurn(e); return go(e, 'aim', 'aim');
      case 'aim':
        if (e.stateT === 20) {
          setAnim(e, 'fire'); snd6(api, 0xAE); // shell 0x80CB75C
          s.hazards.push({ kind: 'bolt', x: e.x - 1, fx: e.x - 1, y: e.y, dx: -1 / P.shellStep.value, damage: pv(P.damage, v), sprite: 'catack', seq: 'shell', owner: e.id, edge: { shift: 1 } }); // t3 0x3C, Param3 1 (0x810C4B4)
        }
        if (e.stateT === 40) setAnim(e, 'recover');
        if (e.stateT >= 60) { api.endTurn(e); e.think = P.waitAfter.value; go(e, 'idle', 'idle'); }
        return;
    }
  },

  // 0x810D0F4: a wind object pushes (WindBox) or pulls (VacuumFan) MegaMan, one row at a time.
  WindBox(e, api) {
    const P = AI.WindBox, s = api.s, p = s.player;
    e.gustRow ??= 3;
    if (s.tick % P.gustEvery.value !== 0) return;
    e.gustRow = e.gustRow <= 1 ? 3 : e.gustRow - 1;
    const y = e.gustRow - 1, dir = e.variant % 2 ? 1 : -1; // VacuumFan pulls toward the front column
    s.effects.push({ kind: 'gust', y, dir, t: 0 }); snd6(api, 0xAD); // 0x80E526C
    if (p.y === y && p.state !== 'vanish' && !s.navi?.superArmor) { // SuperArmor: "Won't be pushed!"
      // the gust is the Wind chip's t3 0x49 (sub_80CD488): MegaMan slides as far as he can on his side (byte_800F604, 6)
      while (p.x + dir >= 0 && p.x + dir <= 5 && api.side(p.x + dir, p.y) === 'p' && !api.at(p.x + dir, p.y)) p.x += dir;
    }
  },

  // 0x810D554: hop around, then play a song (effect by version).
  Trumpy(e, api) {
    const P = AI.Trumpy, s = api.s, v = e.variant;
    const allies = () => s.enemies.filter(o => o !== e && o.hp > 0 && !o.kind);
    switch (e.state) {
      case 'idle':
        if (--e.think > 0) return;
        e.hops = (e.hops || 0) + 1;
        {
          const free = []; for (let x = 3; x < 6; x++) for (let y = 0; y < 3; y++) if (!api.at(x, y)) free.push([x, y]);
          if (free.length) [e.x, e.y] = free[Math.floor(api.rng() * free.length)];
        }
        if (e.hops <= 3) { e.think = pv(P.hopWait, v); setAnim(e, 'hop'); return; }
        e.hops = 0; return go(e, 'play', 'play');
      case 'play': {
        const T = pv(P.song, v), fx = v === 5 ? 0 : v;
        if (fx === 0) for (const o of allies()) o.invuln = Math.max(o.invuln || 0, 2);
        if (fx === 4 && e.stateT === T - 25) { snd6(api, 0x8A); for (const o of allies()) { o.hp = o.maxHp; s.effects.push({ kind: 'heal', x: o.x, y: o.y, t: 0 }); } } // 0x810D546
        if (e.stateT % 16 === 0) s.effects.push({ kind: 'note', x: e.x, y: e.y, t: 0 });
        if (e.stateT % 0x40 === 1) snd6(api, [0xA8, 0xA9, 0xAA, 0xAB, 0xAC, 0xA8][v]); // 0x810D378: every 0x40 frames, byte_810D3DE by version
        if (e.stateT >= T) { setAnim(e, 'idle'); e.think = P.afterSong.value; go(e, 'idle', null); }
        return;
      }
    }
  },

  // 0x810D910: slide to line up, then breathe fire ahead.
  OldStove(e, api) {
    const P = AI.OldStove, s = api.s, p = s.player, v = e.variant;
    switch (e.state) {
      case 'idle':
        if (--e.think > 0) return;
        if (p.y === e.y && p.x < e.x && p.x >= e.x - 3) { e.highlight = null; return go(e, 'open', 'open'); } // 0x810DA00: MegaMan in list 6 (3 panels) from the panel ahead
        if (isDazed(e)) { const n = [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([dx, dy]) => [e.x + dx, e.y + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'e' && standable(s, x, y) && !api.at(x, y)); const d = pickOne(api, n); if (d) { e.from = [e.x, e.y]; e.dest = d; e.span = d[0] !== e.x ? 40 : 24; return go(e, 'slide', null); } e.think = 30; return; } // 0x810DAAA → sub_810DB72: a random panel beside it
        if (p.y === e.y) { e.from = [e.x, e.y]; e.dest = [e.x - 1, e.y]; e.span = 40; return go(e, 'slide', null); } // close in along the row
        { const ny = e.y + Math.sign(p.y - e.y); if (!api.at(e.x, ny)) { e.from = [e.x, e.y]; e.dest = [e.x, ny]; e.span = 24; return go(e, 'slide', null); } }
        e.think = 30; return;
      case 'slide': {
        const T = Math.round(e.span / pv(P.slideSpeed, v)), k = Math.min(1, e.stateT / T);
        e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * k; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * k;
        if (k >= 1) { if (!api.at(...e.dest)) [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; e.think = 1; go(e, 'idle', null); }
        return;
      }
      case 'open': // 0x26 frames with the 3 panels ahead flashing (list 6), then the flame
        e.highlight = (e.stateT & 4) ? null : [[1, 2, 3].map(d => [e.x - d, e.y]).filter(([x]) => x >= 0)];
        if (e.stateT >= P.windup.value) { e.highlight = null; e.flame = [[e.x - 1, e.y]]; go(e, 'breathe', 'breathe'); }
        return;
      case 'breathe': // t3 0x4 (sub_80C5578), Param2 = count − 1: one more panel every 4 frames
        if (e.stateT % 0x10 === 0) snd6(api, 0x12B); // 0x810D8CC: every 0x10 frames
        if (e.stateT % 4 === 0 && e.flame.length < P.flameLength.value && e.x - 1 - e.flame.length >= 0) e.flame.push([e.x - 1 - e.flame.length, e.y]);
        api.hitPlayerCells(e.flame, pv(P.damage, v));
        if (e.stateT >= pv(P.flameTicks, v)) { e.flame = null; setAnim(e, 'close'); e.think = pv(P.after, v); go(e, 'idle', null); }
        return;
    }
  },

  // 0x810E120: one candle at a time marks MegaMan's panel, then a flame strikes it.
  HauntedCandle(e, api) {
    const P = AI.HauntedCandle, s = api.s, p = s.player, v = e.variant;
    // sub_810E2A6 / sub_810E2EC: a wind hit puts the flame out; a fire hit while out relights it, 120 frames before it attacks
    if (e.windHit) { e.windHit = false; if (!e.unlit) { e.unlit = true; e.highlight = null; if (e.state !== 'idle') api.endTurn(e); go(e, 'idle', 'out'); e.think = 1; } }
    if (e.fireHit) { e.fireHit = false; if (e.unlit) { e.unlit = false; go(e, 'idle', 'lit'); e.think = P.relight.value[v]; } }
    if (e.unlit) return;
    if (e.anim === 'lit' && e.animT > 20) setAnim(e, 'idle');
    switch (e.state) {
      case 'idle':
        if (--e.think > 0) return;
        if (!api.turnFree(e)) { e.think = 10; return; }
        api.takeTurn(e); e.target = [p.x, p.y]; e.dazedMark = 0;
        if (isDazed(e)) { const t = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p') t.push([x, y]); e.target = pickOne(api, t) || e.target; e.dazedMark = 0x3C; } // 0x810E1F0 → sub_810E3A0: any panel of MegaMan's, 0x3C longer
        e.highlight = [[e.target]]; return go(e, 'aim', 'aim');
      case 'aim':
        if (e.stateT >= pv(P.mark, v) + (e.dazedMark || 0)) {
          e.highlight = null; setAnim(e, 'strike'); snd6(api, 0xF7); /* 0x810DEAA */ e.counterT = 16; /* counter window: 0x810DE3C */ 
          s.hazards.push({ kind: 'estrike', x: e.target[0], y: e.target[1], hit: s.tick + 1, damage: pv(P.damage, v), elem: 'fire', owner: e.id });
          go(e, 'after', null);
        }
        return;
      case 'after':
        if (e.stateT === 20) setAnim(e, 'idle');
        if (e.stateT >= P.after.value) { api.endTurn(e); e.think = P.interval.value; go(e, 'idle', null); }
        return;
    }
  },

  // 0x810A550: swim to MegaMan's row, sonar mark down the row, hold, torpedo.
  Piranha(e, api) {
    const P = AI.Piranha, s = api.s, p = s.player, v = e.variant;
    switch (e.state) {
      case 'idle': {
        if (--e.think > 0) return;
        if (e.y !== p.y && !api.at(e.x, p.y)) { e.fromY = e.y; e.y = e.dest = p.y; return go(e, 'swim', 'aim'); } // the new panel is taken at once, so two Piranhas can't swim into one panel
        e.mark = { fx: e.x - 1 }; snd6(api, 0x183); return go(e, 'sonar', 'aim'); // sonar 0x810A432
      }
      case 'swim':
        e.drawY = e.fromY + (e.dest - e.fromY) * Math.min(1, e.stateT / P.moveTicks.value);
        if (e.stateT >= P.moveTicks.value) { e.drawY = e.y; e.think = 10; go(e, 'idle', 'idle'); }
        return;
      case 'sonar': { // the sonar (t4 0x42, 0x80E5494) runs ahead (animation 9); on MegaMan's panel it snaps to the panel and plays
        // animation 0xA to its end (sub_80E5546, 8 frames), then animation 8 stays while the fish holds and fires
        const M = e.mark;
        if (M.lock != null) { if (++M.lock >= P.sonarLock.value) { M.locked = true; return go(e, 'hold', 'lock'); } return; }
        M.fx -= pv(P.markSpeed, v) / 40;
        if (Math.round(M.fx) === p.x && e.y === p.y) { M.fx = p.x; M.lock = 0; return; }
        if (M.fx < -0.5) { e.mark = null; e.think = 30; return go(e, 'idle', 'idle'); }
        return;
      }
      case 'hold':
        if (e.stateT === pv(P.hold, v)) setAnim(e, 'charge');
        if (e.stateT === pv(P.hold, v) + 20) {
          setAnim(e, 'fire'); snd6(api, 0xAF); /* 0x810A4F6 */ e.counterT = 30; e.mark = null; /* counter window: 0x810A49C */ 
          s.hazards.push({ kind: 'bolt', x: e.x - 1, fx: e.x - 1, y: e.y, dx: -P.torpedoSpeed.value / 40, damage: pv(P.damage, v), sprite: 'piranha', seq: 'torpedo', owner: e.id });
        }
        if (e.stateT >= pv(P.hold, v) * 2 + 20) { e.think = 20; go(e, 'idle', 'idle'); }
        return;
    }
  },

  // 0x810A9EC: four moves, then the head flies down the row.
  Heady(e, api) {
    const P = AI.Heady, s = api.s, v = e.variant;
    switch (e.state) {
      case 'idle':
        if (--e.think > 0) return;
        e.moves = (e.moves || 0) + 1;
        if (e.moves < 5 || isDazed(e)) { // 0x810AC38: no drop while Blind / Confused, only moves (0x810ACC4 → sub_810AD9E)
          const free = []; for (let x = 3; x < 6; x++) for (let y = 0; y < 3; y++) if (!api.at(x, y)) free.push([x, y]);
          if (free.length) [e.x, e.y] = free[Math.floor(api.rng() * free.length)];
          e.think = pv(P.moveWait, v) + (e.confused > 0 ? 0x3C : 0); return; // 0x810AB40: Confused → 0x3C longer
        }
        e.moves = 0; e.highlight = [[[e.x - 1, e.y]]]; return go(e, 'warn', 'drop');
      case 'warn':
        if (e.stateT >= P.warn.value) {
          e.highlight = null; e.hidden = true; snd6(api, 0x120); // 0x810A980
          s.hazards.push({ kind: 'bolt', x: e.x - 1, fx: e.x - 1, y: e.y, dx: -pv(P.headSpeed, v) / 40, damage: pv(P.damage, v), sprite: 'heady', seq: 'head', owner: e.id, until: s.tick + P.headLife.value, keep: true });
          e.counterT = 20; /* counter window: 0x810A94C, as the head launches */ go(e, 'flying', null);
        }
        return;
      case 'flying':
        if (e.stateT >= P.headLife.value) { e.hidden = false; e.think = P.recover.value; go(e, 'idle', 'idle'); }
        return;
    }
  },

  // 0x810B2D0: three sword styles by version.
  Swordy(e, api) {
    const P = AI.Swordy, s = api.s, p = s.player, v = e.variant, kind = v % 3;
    const shapeCells = (type, x, y) => type === 'wide' ? [[x - 1, y - 1], [x - 1, y], [x - 1, y + 1]] : [[x - 1, y], [x - 2, y]];
    // 0x810B598: from the panel in front, bit 1 = MegaMan in the column there (list 4), bit 2 = in that panel or the one past it (list 2)
    const reach = x => (p.x === x - 1 && Math.abs(p.y - e.y) <= 1 ? 1 : 0) | (p.y === e.y && (p.x === x - 1 || p.x === x - 2) ? 2 : 0);
    const pickType = r => r === 1 ? 'wide' : r === 2 ? 'long' : (api.rng() < 0.5 ? 'wide' : 'long'); // sub_810B6F0
    const slash = type => { e.type = type; e.highlight = [shapeCells(type, e.x, e.y).filter(([x, y]) => y >= 0 && y <= 2 && x >= 0)]; go(e, 'windup', type === 'wide' ? 'ready' : 'ready2'); };
    const free = (x, y) => x >= 3 && x <= 5 && y >= 0 && y <= 2 && !api.at(x, y);
    const walk = (x, y) => { e.from = [e.x, e.y]; e.dest = [x, y]; e.walkT = Math.floor((x !== e.x ? 0x280000 : 0x180000) / P.walkSpeed.value[v]); go(e, 'walk', null); }; // sub_81098C4: 40 / 24 px at Unk_30
    const dazedStep = then => { const n = [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([dx, dy]) => [e.x + dx, e.y + dy]).filter(([x, y]) => free(x, y)); const t = pickOne(api, n); if (t) return then(...t); e.think = 1; }; // Blind / Confused: a random free panel beside it (0x810B6D4)
    const bounce = () => { e.dir = e.dir || 1; if (!free(e.x, e.y + e.dir)) e.dir = -e.dir; if (free(e.x, e.y + e.dir)) return walk(e.x, e.y + e.dir); e.think = 1; }; // sub_810B62E
    switch (e.state) {
      case 'idle': {
        if (--e.think > 0) return;
        if (kind === 0) { // Swordy / SP (0x810B3E4): slash when MegaMan is in reach, else walk forward, else up and down
          const r = reach(e.x); if (r) return slash(pickType(r));
          if (isDazed(e)) return dazedStep(walk); // sub_810B6B4
          if (free(e.x - 1, e.y)) return walk(e.x - 1, e.y); // sub_810B60C
          return bounce();
        }
        if (kind === 1) { // Swordy2 / Rare (0x810B436): the frontmost free panel of its row; if MegaMan is in reach from there, slide there and slash
          let x = e.x; while (free(x - 1, e.y)) x--;
          const r = reach(x);
          if (r) { e.type = pickType(r); e.home = [e.x, e.y]; e.slideTo = x; return go(e, 'slide', 'idle'); }
          if (isDazed(e)) return dazedStep(walk);
          return bounce();
        }
        e.turns = (e.turns || 0) + 1; // Swordy3 / Rare2 (0x810B49C): every 4th turn warps in front of MegaMan and slashes
        if (e.turns >= 4 && p.x + 1 <= 5 && !api.at(p.x + 1, p.y)) { e.turns = 0; e.home = [e.x, e.y]; e.x = p.x + 1; e.y = p.y; return slash(pickType(0)); }
        if (isDazed(e)) return dazedStep((x, y) => { e.warpTo = [x, y]; go(e, 'warp', 'idle'); });
        const spots = []; for (let x = 3; x < 6; x++) for (let y = 0; y < 3; y++) if (x !== e.x && free(x, y)) spots.push([x, y]); // sub_810B65E
        if (!spots.length) { e.think = 0x50; return; } // attack 9: wait 80
        e.warpTo = spots[Math.floor(api.rng() * spots.length)]; return go(e, 'warp', 'idle');
      }
      case 'walk': { // attack 0xA (sub_8109804): glides at Unk_30 px a frame
        const k = Math.min(1, e.stateT / e.walkT);
        e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * k; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * k;
        if (e.stateT === Math.floor(e.walkT / 2)) [e.x, e.y] = e.dest;
        if (k >= 1) { [e.x, e.y] = e.dest; e.drawX = e.drawY = null; e.think = 1; go(e, 'idle', null); }
        return;
      }
      case 'slide': // attack 0xC: 6 frames a panel to the spot, the slash, then back the same way (0x810B0B8)
        if (e.x <= e.slideTo) return slash(e.type);
        if (e.stateT % 6 === 5) { if (free(e.x - 1, e.y)) e.x--; else return slash(e.type); }
        return;
      case 'warp': // attack 0xD (genericAI_movementRelated_8109952): vanish 3, move, appear 3, then wait 60
        if (e.stateT === 3) [e.x, e.y] = e.warpTo;
        e.hidden = e.stateT < 6 && e.stateT >= 2;
        if (e.stateT >= 6) { e.hidden = false; e.think = 0x3C; go(e, 'idle', 'idle'); }
        return;
      case 'windup':
        if (e.stateT >= pv(P.windup, v)) {
          e.highlight = null; setAnim(e, 'slash'); snd6(api, 0xB0); /* 0x810AFC6 */ e.counterT = 30; /* counter window: 0x810AF50 */ 
          api.hitPlayerCells(shapeCells(e.type, e.x, e.y), pv(P.damage, v), { sword: true }); // collision type 7 (0x810B2C0)
          s.effects.push({ kind: 'slash', area: e.type, x: e.x, y: e.y, t: 0 });
          go(e, 'after', null);
        }
        return;
      case 'after':
        if (e.stateT === 16) setAnim(e, 'idle');
        if (e.stateT >= pv(P.after, v)) { if (e.home) { [e.x, e.y] = e.home; e.home = null; } e.think = 1; go(e, 'idle', 'idle'); }
        return;
    }
  },

  // 0x810BB94: scan a line, then a long beam if MegaMan was caught.
  KillerEye(e, api) {
    const P = AI.KillerEye, s = api.s, p = s.player, v = e.variant;
    if (isDazed(e)) { // 0x810BC44 / 0x810B878: Blind / Confused → it stops looking (state 8, the dizzy animations) and drops a beam
      if (e.state !== 'idle' || e.scan || e.beam) { e.scan = null; e.beam = null; go(e, 'idle', 'idle'); }
      e.think = Math.max(e.think || 0, 1); return;
    }
    const line = dir => { const dy = dir - 1, cells = []; for (let k = 1; k <= 5; k++) { const x = e.x - k, y = e.y + dy * k; if (x < 0 || y < 0 || y > 2) break; cells.push([x, y]); } return cells; };
    switch (e.state) {
      case 'idle':
        if (--e.think > 0) return;
        { const seq = P.directions.value[e.y]; e.dirIdx = ((e.dirIdx ?? -1) + 1) % seq.length; e.cells = line(seq[e.dirIdx]); }
        snd6(api, 0x10E); return go(e, 'scan', 'open'); // the scan line 0x80D91BE
      case 'scan':
        e.scan = e.cells;
        if (e.cells.some(([x, y]) => x === p.x && y === p.y)) { e.scan = null; go(e, 'aim', 'scan'); e.counterT = 16; /* counter window: 0x810B8EC */ return; }
        if (e.stateT >= P.scan.value) { e.scan = null; e.think = P.interval.value; go(e, 'idle', 'idle'); }
        return;
      case 'aim':
        if (e.stateT >= pv(P.delay, v)) { setAnim(e, 'beam'); go(e, 'beam', null); snd6(api, 0x19A); } // 0x810B97E
        return;
      case 'beam':
        e.beam = e.cells; api.hitPlayerCells(e.cells, pv(P.damage, v));
        if (e.stateT >= P.beam.value) { e.beam = null; setAnim(e, 'close'); e.think = P.recover.value + P.interval.value; go(e, 'idle', null); }
        return;
    }
  },

  // 0x810C170: hop to MegaMan's row and slam out a shockwave.
  Quaker(e, api) {
    const P = AI.Quaker, s = api.s, p = s.player, v = e.variant;
    switch (e.state) {
      case 'idle':
        if (e.think === 30 && !e.started) { e.started = true; const [a, b] = P.firstWait.value; e.think = a + 10 * Math.floor(api.rng() * 8); }
        if (--e.think > 0) return;
        {
          const row = [3, 4, 5].filter(x => !api.at(x, p.y) || api.at(x, p.y) === e);
          e.from = [e.x, e.y]; e.dest = row.length ? [row[Math.floor(api.rng() * row.length)], p.y] : [e.x, e.y];
          e.dazedHop = isDazed(e); if (e.dazedHop) e.dest = pickOne(api, freeOwn(api, e, (x, y) => !(x === e.x && y === e.y))) || [e.x, e.y]; // 0x810C212: Blind / Confused → sub_8015C48 (any free panel of its own), 0x50 frames up
        }
        e.airborne = true; go(e, 'hop', 'jump'); e.counterT = 10; /* counter window: 0x810BFE0, at the jump */ return;
      case 'hop': {
        const T = e.dazedHop ? 0x50 : pv(P.hop, v), k = Math.min(1, e.stateT / T);
        e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * k; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * k; e.z = Math.round(40 * Math.sin(Math.PI * k));
        if (k >= 1) {
          const o = api.at(...e.dest); if (!o || o === e) [e.x, e.y] = e.dest;
          e.drawX = e.x; e.drawY = e.y; e.z = 0; e.airborne = false;
          s.effects.push({ kind: 'shake', t: 0 }); snd6(api, 0xC0); snd6(api, 0xA6); // 0x810C0F2, shockwave 0x80C6C00
          api.spawnWave(e, e.x - 1, e.y, pv(P.waveStep, v), pv(P.damage, v));
          go(e, 'slam', 'slam');
        }
        return;
      }
      case 'slam':
        if (e.stateT === 20) setAnim(e, 'idle');
        if (e.stateT >= pv(P.after, v)) { e.think = 1; go(e, 'idle', 'idle'); }
        return;
    }
  },
  // ForMettaur 0x8109EF4: one Mettaur at a time steps to MegaMan's row and swings; the rest wait (or hide).
  Mettaur(e, api) {
    const P = AI.Mettaur, s = api.s, p = s.player, v = e.variant;
    const done = () => { api.endTurn(e); go(e, 'idle', 'idle'); };
    switch (e.state) {
      case 'idle':
        if (!api.turnFree(e)) { if (v > 0) go(e, 'hide', 'hide'); return; }
        api.takeTurn(e);
        if (!e.waited) { e.waited = true; e.think = P.firstWait.value; return go(e, 'wait', 'idle'); }
        if (isDazed(e)) { // 0x810A004 → state 8 (sub_810A0D4 / sub_810A254): up or down, the first free in RNG order; then 2 in 16 the swing, else 50 and decide again
          const ny = (api.rng() < 0.5 ? [1, -1] : [-1, 1]).map(d => e.y + d).find(y => y >= 0 && y <= 2 && !api.at(e.x, y) && standable(s, e.x, y));
          e.dazedRoll = true; if (ny !== undefined) { e.ny = ny; return go(e, 'step', null); }
          e.dazedRoll = false; if (api.rng() * 16 < 2) return go(e, 'attack', 'attack'); e.think = 50; return go(e, 'wait', 'idle');
        }
        if (e.y !== p.y) {
          const ny = e.y + Math.sign(p.y - e.y);
          if (!api.at(e.x, ny)) { e.ny = ny; return go(e, 'step', null); }
        }
        return go(e, 'attack', 'attack');
      case 'wait':
        if (--e.think <= 0) { if (e.dazedRoll) { e.dazedRoll = false; if (api.rng() * 16 < 2) return go(e, 'attack', 'attack'); e.think = 50; return; } go(e, 'idle', 'idle'); }
        return;
      case 'step': { // 0xA: vanish 3, move, appear 3, then wait
        const [a, b] = P.moveTicks.value;
        e.hidden = e.stateT < a;
        if (e.stateT === a) { if (!api.at(e.x, e.ny)) e.y = e.ny; }
        if (e.stateT >= a + b) { e.hidden = false; e.think = pv(P.moveWait, v); go(e, 'wait', 'idle'); }
        return;
      }
      case 'attack': // 0xB: pickaxe swing, shockwave from the panel ahead
        if (e.stateT === 14) e.counterT = 30; /* counter window: 0x8109DEC: timer 0x40, at 0x32 */
        if (e.stateT === P.waveSpawnTick.value) { api.spawnWave(e, e.x - 1, e.y, pv(P.waveStepTicks, v), pv(P.damage, v)); snd6(api, 0xA6); } // shockwave t3 0x16 0x80C6C00
        if (e.stateT === P.attackTicks.value) setAnim(e, 'idle');
        if (e.stateT >= P.attackTicks.value + P.afterAttack.value) done();
        return;
      case 'hide': { // 0xC: helmet down and guarded until its turn
        const [down, up] = P.hideTicks.value;
        if (e.stateT === down) { setAnim(e, 'hidden'); e.guard = true; }
        if (e.stateT >= down && api.turnFree(e) && e.anim === 'hidden') { setAnim(e, 'unhide'); e.guard = false; e.upAt = e.stateT; }
        if (e.upAt !== undefined && e.stateT >= e.upAt + up) { e.upAt = undefined; go(e, 'idle', 'idle'); }
        return;
      }
    }
  },

  // 0x810CD60: only when MegaMan is in its row: warp in front of him and punch.
  Champy(e, api) {
    const P = AI.Champy, s = api.s, p = s.player, v = e.variant;
    const front = () => { const x = p.x + 1, y = p.y, o = api.at(x, y); return x <= 5 && (!o || o === e) ? [x, y] : null; };
    switch (e.state) {
      case 'idle':
        if (--e.think > 0) return;
        if (e.y !== p.y || !front()) return;
        e.hidden = true; return go(e, 'vanish', null);
      case 'vanish':
        if (e.stateT >= pv(P.vanishWait, v)) {
          const d = front();
          if (!d) { e.hidden = false; return home(); }
          e.dest = d; go(e, 'appear', null);
        }
        return;
      case 'appear':
        if (e.stateT >= P.appearTicks.value) {
          const o = api.at(...e.dest);
          if (o && o !== e) { e.hidden = false; return home(); }
          [e.x, e.y] = e.dest; e.hidden = false; go(e, 'ready', 'idle');
        }
        return;
      case 'ready':
        if (e.stateT >= pv(P.readyTicks, v)) go(e, 'punch', 'uppercut');
        return;
      case 'punch':
        if (e.stateT === 3) snd6(api, 0xED); // 0x810CB52: the 3rd frame of the punch
        if (e.stateT === P.punchHitTick.value) api.hitPlayerAt(e.x - 1, e.y, pv(P.damage, v), e.element);
        if (e.stateT >= P.punchTicks.value) {
          if (v >= 2 && front()) { e.dest = front(); e.hidden = true; return go(e, 'reposition', null); }
          go(e, 'hold', 'idle');
        }
        return;
      case 'reposition': // SP and up: a second punch from MegaMan's new front panel
        if (e.stateT >= 3) { const o = api.at(...e.dest); if (!o || o === e) [e.x, e.y] = e.dest; e.hidden = false; go(e, 'punch2', 'punch'); }
        return;
      case 'punch2':
        if (e.stateT === 5) snd6(api, 0xEE); // 0x810CC38: the 5th frame of the second punch
        if (e.stateT === P.secondHitTick.value) api.hitPlayerAt(e.x - 1, e.y, pv(P.damage, v), e.element);
        if (e.stateT >= P.punchTicks.value) go(e, 'hold', 'idle');
        return;
      case 'hold':
        if (e.stateT >= pv(P.holdTicks, v)) { e.hidden = true; go(e, 'return', null); }
        return;
      case 'return':
        if (e.stateT >= 3) {
          const o = api.at(e.homeX, e.homeY);
          if (!o || o === e) { e.x = e.homeX; e.y = e.homeY; }
          e.hidden = false; return home();
        }
        return;
    }
    function home() { go(e, 'idle', 'idle'); e.think = pv(P.holdTicks, v) + pv(P.postWait, v); }
  },

  // ForGunner 0x8113078: crosshair search (even versions) or sweep (odd versions), then a burst.
  Gunner(e, api) {
    const P = AI.Gunner, s = api.s, p = s.player, v = e.variant, sweep = v % 2 === 1;
    if (isDazed(e) && e.state === 'idle') return; // 0x8113124: no decisions while Blind / Confused
    const per = 40 / pv(P.crossSpeed, v);
    switch (e.state) {
      case 'idle':
        if (--e.think > 0) return;
        if (!sweep && e.y !== p.y) return;
        go(e, 'aim', 'aim'); snd6(api, 0x10E); // crosshair 0x80E3BE0
        e.target = sweep ? { x: 2, y: e.y, fx: 2, locked: false, owner: e.id, t: 0 } : { x: e.x, y: e.y, fx: e.x, locked: false, owner: e.id, t: 0 };
        return;
      case 'aim': { // crosshair slides along the row; locks when it reaches MegaMan
        const T = e.target;
        T.t++;
        if (!sweep && !T.lockAt) {
          T.fx -= 1 / per; T.x = Math.round(T.fx);
          if (T.x < 0) { e.target = null; return go(e, 'recover', 'recover'); }
          if (T.x === p.x && T.y === p.y) T.lockAt = e.stateT;
        }
        if (sweep && !T.lockAt) T.lockAt = e.stateT;
        if (T.lockAt !== undefined && e.stateT >= T.lockAt + pv(P.lockTicks, v)) { T.locked = true; snd6(api, 0xBD); /* lock 0x80E3CD6 */ e.shots = pv(P.shots, v); e.dir = -1; go(e, 'fire', 'fire'); }
        return;
      }
      case 'fire': {
        const T = e.target;
        if (e.stateT % P.shotGap.value === 1) {
          e.counterT = 30; /* counter window: 0x8112CF4 / 0x8112E34 / 0x8112FBA, each shot */ api.hitPlayerAt(T.x, T.y, pv(P.damage, v), e.element);
          s.effects.push({ kind: 'shot', x: T.x, y: T.y, t: 0 }); snd6(api, 0xB9); // burst 0x80DFF52
          s.events.push({ type: 'shot', by: e.id });
          if (--e.shots <= 0) { e.target = null; return go(e, 'recover', 'recover'); }
          if (sweep) { if (T.x + e.dir < 0 || T.x + e.dir > 2) e.dir = -e.dir; T.x += e.dir; }
        }
        return;
      }
      case 'recover':
        if (e.stateT >= pv(P.recoverTicks, v)) { go(e, 'idle', 'idle'); e.think = 1; }
    }
  },
};

export function stepVirus(e, api) {
  e.animT++; e.stateT++;
  if (e.flash) e.flash--;
  if (e.invuln > 0) e.invuln--;
  if (e.game === 'bn4' || e.game === 'bn5' || e.family === 'Billy') assignVirusChips(api.s, api); // battle start: BN4 0x80F576C, BN5 0x810F9E0
  (BEHAVIOUR[e.family] || BN5_VIRUS_BEHAVIOUR[e.family] || BN4_VIRUS_BEHAVIOUR[e.family] || BN123_VIRUS_BEHAVIOUR[e.family])(e, api);
}
