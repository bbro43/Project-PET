// CPU Navis (BN6). HP/element/names from data/bn6-viruses.mjs (ROM tables);
// AI timings, damage and decision logic from data/rules.mjs NAVI_AI (each value tagged).
// See documentation/audit/2026-11-27-bn6-navi-ai.md for the decoded routines.
import BN6 from '../../data/bn6-viruses.mjs';
import { NAVI_AI, STATUS_FRAMES } from '../../data/rules.mjs';
import { standable } from './panels.mjs';
import { BN5_NAVIS, BN5_SPRITE, BN5_BEHAVIOUR, bn5Stats } from './navis5.mjs';
import { BN4_NAVIS, BN4_SPRITE, BN4_BEHAVIOUR, BN4_PALETTE, bn4Stats } from './navis4.mjs';
import { BN3_NAVIS, BN3_SPRITE, BN3_BEHAVIOUR, bn3Stats } from './navis3.mjs';
import { BN2_NAVIS, BN2_SPRITE, BN2_BEHAVIOUR, bn2Stats } from './navis2.mjs';
import { BN1_NAVIS, BN1_SPRITE, BN1_BEHAVIOUR, bn1Stats } from './navis1.mjs';

export const PLAYABLE_NAVIS = ['HeatMan', 'ElecMan', 'SlashMan', 'EraseMan', 'ChargeMan', 'SpoutMan', 'TomahawkMan', 'TenguMan', 'GroundMan', 'DustMan', 'BlastMan', 'DiveMan', 'CircusMan', 'JudgeMan', 'ElementMan', 'Colonel', 'Bass', 'Gregar', 'Falzar', 'ProtoMan', ...BN5_NAVIS, ...BN4_NAVIS, ...BN3_NAVIS, ...BN2_NAVIS, ...BN1_NAVIS];
const SPRITE = { HeatMan: 'heatman', ElecMan: 'elecman', SlashMan: 'slashman', EraseMan: 'eraseman', ChargeMan: 'chargeman', SpoutMan: 'spoutman', TomahawkMan: 'tomahawkman', TenguMan: 'tenguman', GroundMan: 'groundman', DustMan: 'dustman', BlastMan: 'blastman', DiveMan: 'diveman', CircusMan: 'circusman', JudgeMan: 'judgeman', ElementMan: 'elementman', Colonel: 'colonel', Bass: 'bass', Gregar: 'gregar', Falzar: 'falzar', ProtoMan: 'protoman' };
const snd6 = (api, id) => api.sound(id, 'bn6'); // a BN6 sound at the frame its code plays it (PlaySoundEffect 0x80005CC)
const pv = (param, variant) => Array.isArray(param.value) ? param.value[Math.min(variant, param.value.length - 1)] : param.value;

// Variants whose in-game name decodes cleanly (one ProtoMan name uses a glyph not yet mapped).
export function naviVariants(navi) {
  if (BN5_SPRITE[navi]) return bn5Stats(navi).variants.map((v, i) => ({ ...v, index: i }));
  if (BN4_SPRITE[navi]) return bn4Stats(navi).variants.map((v, i) => ({ ...v, index: i }));
  if (BN3_SPRITE[navi]) return bn3Stats(navi).variants.map((v, i) => ({ ...v, index: i }));
  if (BN2_SPRITE[navi]) return bn2Stats(navi).variants.map((v, i) => ({ ...v, index: i }));
  if (BN1_SPRITE[navi]) return bn1Stats(navi).variants.map((v, i) => ({ ...v, index: i }));
  return BN6.navis[navi].variants.map((v, i) => ({ ...v, index: i, ...(NAVI_AI[navi]?.hp ? { hp: pv(NAVI_AI[navi].hp, i) } : {}) })).filter(v => !v.name.includes('?'));
}

export function createNavi(navi, variant, x, y, id) {
  const st = BN5_SPRITE[navi] ? bn5Stats(navi).variants[variant] : BN4_SPRITE[navi] ? bn4Stats(navi).variants[variant] : BN3_SPRITE[navi] ? bn3Stats(navi).variants[variant] : BN2_SPRITE[navi] ? bn2Stats(navi).variants[variant] : BN1_SPRITE[navi] ? bn1Stats(navi).variants[variant] : BN6.navis[navi].variants[variant];
  return {
    id, kind: 'navi', family: navi, variant, name: st.name, sprite: SPRITE[navi] || BN5_SPRITE[navi] || BN4_SPRITE[navi] || BN3_SPRITE[navi] || BN2_SPRITE[navi] || BN1_SPRITE[navi], palette: BN4_PALETTE[navi] ? BN4_PALETTE[navi](variant) : 0, game: BN5_SPRITE[navi] ? 'bn5' : BN4_SPRITE[navi] ? 'bn4' : BN3_SPRITE[navi] ? 'bn3' : BN2_SPRITE[navi] ? 'bn2' : BN1_SPRITE[navi] ? 'bn1' : 'bn6', ...(BN3_SPRITE[navi] || BN2_SPRITE[navi] || BN1_SPRITE[navi] ? { facesLeft: true } : {}),
    x, y, drawX: x, drawY: y, homeX: x, homeY: y, hp: st.hp, maxHp: st.hp, element: st.element,
    state: 'idle', stateT: 0, anim: 'idle', animT: 0, think: 40, flash: 0,
    mem: { c4: 0, c5: 0, c6: 0, c7: 0, c7x: 0, toggle: 0, special: 0 }, plan: null, guard: false, guardHit: false,
    ...(navi === 'Gregar' || navi === 'Falzar' ? cybeast(NAVI_AI[navi], variant) : {}),
  };
}

// Cybeasts reserve the whole enemy area (0x8103DA8 / 0x81055C0) and start on its middle panel (game 5,2).
function cybeast(P, variant) {
  const hp = pv(P.hp, variant);
  return { hp, maxHp: hp, x: 4, y: 1, drawX: 4, drawY: 1, homeX: 4, homeY: 1, cells: [[4, 1]], big: true };
}

// Counter windows (object_setCounterTime n): opened only where each Navi's attack code calls it, for n frames.
// [app state, animation that starts with the call (null = on entering the state), frames]; found by scanning the
// AI ranges 0x80F2B14-0x8103C74 for the call and the animation set just before it.
const COUNTER = {
  HeatMan: [['column', 'fire', 0x12], ['stomp', 'box', 0x12], ['nozzle', 'fire', 0x1E]],          // 0x80F30B2, 0x80F3230, 0x80F357C
  ElecMan: [['coilswap', 'charge', 0xC], ['bolt', 'summon', 6], ['storm', 'charge', 0xC], ['dashstrike', 'dash', 6]], // 0x80F3E48, 0x80F4008, 0x80F422C, 0x80F441C
  SlashMan: [['combo', 'down', 0xC], ['roll', 'spin', 0xC], ['kunai', 'throw', 6]],           // 0x80F4E44, 0x80F50E2, 0x80F5390
  EraseMan: [['strike', null, 0x28]],                                                            // 0x80F5D3E (animation 0x13, wind-up)
  ChargeMan: [['run', 'run', 0xC]],                                                              // 0x80F6C96 (0xB runs; 0xA and 0xC have none)
  SpoutMan: [['bomb', 'aim', 0xC], ['hose', 'spray', 0x12], ['spin', null, 0x18]],              // 0x80F7BDE, 0x80F7DBA, 0x80F7F7C
  TomahawkMan: [['throw', 'throw', 0x12], ['swing', 'swing', 0xC], ['chop', 'chop', 8]],         // 0x80F8914, 0x80F8A9C, 0x80F8C7A
  TenguMan: [['nose', 'nose', 6], ['fan', 'fanup', 0xC], ['arms', 'armsup', 6]],                 // 0x80F94D8, 0x80F961A, 0x80F96EC
  GroundMan: [['popped', 'drillup', 0xC], ['fly', 'missilefly', 0x12], ['tank', 'tank', 0xC]],   // 0x80FA284, 0x80FA4FE, 0x80FA7C2
  DustMan: [['vacuum', 'mouth', 0x18], ['junk', 'throw', 0x12]],                                 // 0x80FB30E, 0x80FB540
  ProtoMan: [['swing', 'swing', 0xC]],                                                           // 0x80FC26A / 0x80FC51C / 0x80FC700 / 0x80FC8FE (0xE: 6, 0x80FCB64)
  BlastMan: [['punch', 'punch', 0x12], ['fireball', 'kick', 0x18], ['storm', 'charge', 0x12]],    // 0x80FD6A6, 0x80FD852, 0x80FD9CE
  DiveMan: [['torpedo', 'launch', 0x12], ['slam', 'slam', 0x12]],                                // 0x80FE2A8, 0x80FE3EC
  CircusMan: [['lions', 'whip', 0x12], ['tentmark', 'tentprep', 6]],                             // 0x80FF174, 0x80FF284
  JudgeMan: [['whip', 'windup', 0xC], ['press', 'summon', 0x12], ['book', 'summon', 0x12]],      // 0x80FFDAC, 0x80FFE72, 0x80FFF24
  ElementMan: [['fire', null, 0x12], ['aqua', 'push', 0x12], ['wood', null, 0x12], ['elec', null, 0x12]], // 0x8100968, 0x8100B72, 0x8100CFE, 0x8100DF8
};
// Blind or Confused (object flags 0xA000): the BN6 Navis' wait routines add to the wait (0x3C for most, 0x1E for SlashMan,
// EraseMan and TenguMan), e.g. sub_80F2CC2 (HeatMan), sub_80F49A2 (SlashMan), sub_80FD27A (BlastMan).
const dazed = e => e.blind > 0 || e.confused > 0;
const dz = (e, n, add) => n + (dazed(e) ? add : 0);
function counterAt(e, anim) { const r = COUNTER[e.family]?.find(([st, an]) => st === e.state && an === anim); if (r && !(anim === null && e.prevGo === e.state)) e.counterT = r[2]; }
const setAnim = (e, anim) => { e.anim = anim; e.animT = 0; if (e.kind === 'navi') counterAt(e, anim); };
const go = (e, state, anim) => { e.state = state; e.stateT = 0; if (e.kind === 'navi') counterAt(e, null); if (anim) setAnim(e, anim); e.prevGo = state; };
const rnd16 = api => Math.floor(api.rng() * 16);
const pick = (list, api) => list.length ? list[Math.floor(api.rng() * list.length)] : null;

function freeEnemyPanels(e, api) {
  const free = [];
  for (let x = 3; x < 6; x++) for (let y = 0; y < 3; y++) if ((x !== e.x || y !== e.y) && !api.at(x, y)) free.push([x, y]);
  return free;
}

// ======================= ElecMan =======================
// Decision 0x80F3A24 → 0xA coil swap, 0xB row lightning, 0xC panel storm, 0xD dash strike, 9 glide.
function elecman(e, api) {
  const P = NAVI_AI.ElecMan, s = api.s, p = s.player, v = e.variant, D = P.decision.value;
  const done = wait => { go(e, 'wait', 'idle'); e.think = wait; };
  switch (e.state) {
    case 'idle':
    case 'wait': {
      if (--e.think > 0) return;
      e.mem.special++;
      if (e.mem.special >= D.coilEvery) { e.mem.special = 0; return go(e, 'coilswap', 'charge'); }
      const r = rnd16(api);
      if (r < D.bolt[1]) {
        s.effects.push({ kind: 'aura', owner: e.id, t: 0, life: P.boltCharge.value }); snd6(api, 0xA0); // aura 0x80E3E4A
        return go(e, 'bolt', 'summon');
      }
      if (r < D.storm[1]) { const d = pick(freeEnemyPanels(e, api), api) || [e.x, e.y]; return glideTo(e, d, 'stormcharge', axisTicks(e, d, P.glideSpeed.value[Math.min(3, v)])); }
      if (r < D.dash[1]) return go(e, 'dashalign', 'idle');
      { const d = pick(freeEnemyPanels(e, api), api) || [e.x, e.y]; return glideTo(e, d, 'moved', axisTicks(e, d, P.glideSpeed.value[Math.min(3, v)])); }
    }
    case 'glide': // position interpolation happens in stepNavi; this runs when it finishes
      [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y;
      if (e.after === 'moved') return done(P.moveWait.value);
      if (e.after === 'stormcharge') return startStorm(e);
      return go(e, 'dashalign', 'idle');
    // ---- 0xA: coils explode, a new one appears in MegaMan's area
    case 'coilswap': {
      const [explode, place] = P.coilSwapTicks.value;
      if (e.stateT === explode) for (const c of api.coils(e)) api.removeEnemy(c, 'explode');
      if (e.stateT === explode + place) { placeCoil(e); done(dz(e, pv(P.attackWait, v), 0x3C)); }
      return;
    }
    // ---- 0xB: aura, then lightning along his row; coils in his row discharge down their column
    case 'bolt':
      if (e.stateT === P.boltCharge.value) {
        setAnim(e, 'point'); snd6(api, 0xBA); // 0x80F406E
        s.hazards.push({ kind: 'rowbolt', owner: e.id, x: e.x, y: e.y, start: s.tick, until: s.tick + P.boltActive.value, damage: pv(P.boltDamage, v) });
        for (const c of api.coils(e)) if (c.y === e.y) {
          c.discharge = P.coilDischarge.value; setAnim(c, 'discharge');
          s.hazards.push({ kind: 'colbolt', owner: c.id, x: c.x, start: s.tick, until: s.tick + P.coilDischarge.value, damage: pv(P.boltDamage, v) });
        }
      }
      if (e.stateT >= P.boltCharge.value + P.boltActive.value) done(dz(e, pv(P.attackWait, v), 0x3C));
      return;
    // ---- 0xC: panel storm — groups of panels light up, then are struck in order
    case 'storm': {
      const st = e.storm, period = pv(P.stormPeriod, v);
      if (st.picked < st.rounds && e.stateT >= st.picked * period) {
        const n = st.dazed ? 1 : P.stormGroup.value[st.rounds][Math.floor(api.rng() * 8)]; // loc_80C7B04: one panel MegaMan isn't on
        const panels = [];
        for (const [x, y] of playerPanels(s)) if (!(st.dazed && p.x === x && p.y === y)) panels.push([x, y]); // MegaMan's panels, stolen ones included
        for (let i = panels.length - 1; i > 0; i--) { const j = Math.floor(api.rng() * (i + 1)); [panels[i], panels[j]] = [panels[j], panels[i]]; }
        st.groups.push(panels.slice(0, n)); st.picked++;
      }
      if (e.stateT === P.stormCharge.value) setAnim(e, 'charged');
      const strikeStart = Math.max(st.rounds * period, P.stormCharge.value);
      const k = (e.stateT - strikeStart) / P.stormStrikeEvery.value;
      if (e.stateT >= strikeStart && Number.isInteger(k) && k < st.groups.length) {
        api.hitPlayerCells(st.groups[k], pv(P.stormDamage, v)); snd6(api, 0x12E); // strike 0x80C7CB6
        for (const [x, y] of st.groups[k]) s.effects.push({ kind: 'bolt-v', x, y, t: 0 });
        st.struck = k + 1;
      }
      e.highlight = st.groups.slice(st.struck);
      if (st.struck >= st.rounds) { e.highlight = null; e.storm = null; done(dz(e, pv(P.attackWait, v), 0x3C)); }
      return;
    }
    // ---- 0xD: line up with MegaMan's row, aura, dash, strike, warp back
    case 'dashalign': {
      if (e.y === p.y) {
        if (!e.dashHome) e.dashHome = [e.x, e.y];
        s.effects.push({ kind: 'aura', owner: e.id, t: 0, life: P.dashAura.value });
        return go(e, 'dashaura', 'ready');
      }
      if (!e.dashHome) e.dashHome = [e.x, e.y];
      const ny = e.y + Math.sign(p.y - e.y);
      if (api.at(e.x, ny)) { e.dashHome = null; return done(dz(e, pv(P.attackWait, v), 0x3C)); }
      return glideTo(e, [e.x, ny], 'dashalign', axisTicks(e, [e.x, ny], P.alignSpeed.value[Math.min(3, v)]));
    }
    case 'dashaura':
      if (e.stateT >= P.dashAura.value) {
        e.dashFrom = e.x; e.dashTo = Math.min(e.x, p.x + 1);
        e.dashTicks = Math.max(1, Math.ceil(((e.dashFrom - e.dashTo) * 40) / pv(P.dashSpeed, v)));
        go(e, 'dash', 'dash');
      }
      return;
    case 'dash': {
      const k = Math.min(1, e.stateT / e.dashTicks);
      e.drawX = e.dashFrom + (e.dashTo - e.dashFrom) * k;
      const px = Math.round(e.drawX);
      if (px !== e.x && !api.at(px, e.y)) e.x = px;
      if (k >= 1) { e.drawX = e.x; go(e, 'dashstrike', 'dash'); }
      return;
    }
    case 'dashstrike':
      if (e.stateT === P.dashStrikeDelay.value) {
        setAnim(e, 'strike'); snd6(api, 0xB0); // 0x80F4524
        api.hitPlayerCells([[e.x - 1, e.y]], pv(P.dashDamage, v), { sword: true }); // type 7 (0x80F4554)
        s.effects.push({ kind: 'spark', x: e.x - 1, y: e.y, t: 0 });
      }
      if (e.stateT >= P.dashStrikeDelay.value + 12) {
        const [hx, hy] = e.dashHome; e.dashHome = null;
        const blocked = api.at(hx, hy) && api.at(hx, hy) !== e;
        [e.x, e.y] = blocked ? (pick(freeEnemyPanels(e, api), api) || [hx, hy]) : [hx, hy];
        e.drawX = e.x; e.drawY = e.y;
        go(e, 'return', 'appear');
      }
      return;
    case 'return':
      if (e.stateT >= 3) done(dz(e, pv(P.dashWait, v), 0x3C));
  }

  function axisTicks(n, d, speed) { return Math.max(1, Math.floor((d[0] !== n.x ? 40 : 24) / speed)); } // sub_80F46A4: one panel's time along the axis that changes
  function glideTo(n, dest, after, ticks) {
    n.from = [n.x, n.y]; n.dest = dest; n.after = after; n.glideTicks = ticks;
    go(n, 'glide', 'idle');
  }
  function startStorm(n) {
    const rounds = dazed(n) ? 1 : n.hp <= n.maxHp / 2 ? P.stormRounds.value.halfHp : P.stormRounds.value.normal; // sub_80F4108: Blind / Confused → 1
    n.storm = { rounds, picked: 0, groups: [], struck: 0, dazed: dazed(n) };
    go(n, 'storm', 'charge');
  }
  function placeCoil(n) {
    let col, y;
    if (dazed(n)) { // sub_80C758E: Blind / Confused → any free standing panel of MegaMan's side (0x80C760C)
      const opts = []; for (let x = 0; x <= 5; x++) for (let yy = 0; yy < 3; yy++) if (api.side(x, yy) === 'p' && standable(s, x, yy) && !api.at(x, yy) && !(p.x === x && p.y === yy)) opts.push([x, yy]);
      if (!opts.length) return; [col, y] = pick(opts, api);
    } else {
      const cols = n.hp <= n.maxHp / 4 ? P.coilColumns.value.lowHp : P.coilColumns.value.normal;
      col = cols[Math.floor(api.rng() * 8)];
      const rows = [0, 1, 2].filter(y => !api.at(col, y) && !(p.x === col && p.y === y));
      if (!rows.length) return;
      y = rows.includes(p.y) ? p.y : pick(rows, api);
    }
    const hp = pv(P.coilHp, v);
    api.addEnemy({ kind: 'coil', family: 'Coil', name: 'Coil', owner: n.id, sprite: 'eleccoil', palette: 0,
      x: col, y, drawX: col, drawY: y, hp, maxHp: hp, anim: 'appear', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0 });
  }
}

// ======================= HeatMan =======================
// Decision 0x80F2B6C / 0x80F2BEE → 9 move, 0xA fire column, 0xB lighter stomp, 0xC wall nozzle.
function heatman(e, api) {
  const P = NAVI_AI.HeatMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const [VAN, APP] = P.warpTicks.value;
  const lowHp = e.hp < e.maxHp / 2;
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  const pillar = (x, y, burn, damage) => {
    if (x < 0 || x > 5 || y < 0 || y > 2 || !standable(s, x, y)) return; // sub_80F37D8: only on standing panels (0x10)
    s.hazards.push({ kind: 'pillar', x, y, start: s.tick, rise: P.pillarRise.value, burn, fall: P.pillarFall.value, damage });
  };
  switch (e.state) {
    case 'idle':
      if (--e.think > 0) return;
      return decide();
    case 'vanish':
      if (e.stateT >= VAN) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); }
      return;
    case 'appear':
      if (e.stateT >= APP) {
        if (e.after) { const a = e.after; e.after = null; return go(e, a, 'aim'); }
        done(dz(e, pv(P.moveWait, v), 0x3C));
      }
      return;
    // ---- 0xA: aim, fire, three pillars in the column in front
    case 'column':
      if (e.stateT === P.aimTicks.value) setAnim(e, 'fire');
      if (e.stateT === P.aimTicks.value + P.columnFire.value) { // sub_80F382C: t3 0x25 on standing panels, rows −1..+1
        setAnim(e, 'arm'); snd6(api, 0x106); // t3 0x25 0x80C8B34
        const show = P.columnFlame.value.show[Math.min(v, 4)], hide = P.columnFlame.value.hide[Math.min(v, 4)];
        for (const dy of [-1, 0, 1]) { const x = e.x - 1, y = e.y + dy; if (x >= 0 && y >= 0 && y <= 2 && standable(s, x, y)) s.hazards.push({ kind: 'heatflame', owner: e.id, x, y, dir: -1, show, hide, timer: show + hide, bounce: e.bounce, back: false, live: true, damage: pv(P.columnDamage, v), snd: 0x106 }); }
      }
      if (e.stateT >= P.aimTicks.value + P.columnFire.value + 20) returnHome('column');
      return;
    // ---- 0xB: lighter stomp, repeated
    case 'stomp': {
      const ph = P.stompPhases.value, t = e.stateT;
      const tRise = ph.close, tHang = tRise + ph.rise, tFall = tHang + ph.hang, tLand = tFall + ph.fall;
      if (t === 1 && e.anim !== 'box') setAnim(e, 'close');
      if (t > tRise && t <= tHang) { e.z = (t - tRise) * 16; e.airborne = true; }
      if (t === tHang) { e.x = p.x; e.y = p.y; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'box'); snd6(api, 0xC0); } // 0x80F32AC
      if (t > tFall && t <= tLand) e.z = (tLand - t) * 16;
      if (t === tLand) {
        e.z = 0; e.airborne = false; s.effects.push({ kind: 'shake', t: 0 });
        const burn = pv(P.stompBurn, v), dmg = pv(P.stompDamage, v);
        api.hitPlayerCells([[e.x, e.y]], dmg);
        for (const [dx, dy] of P.stompPillars.value) pillar(e.x + dx, e.y + dy, burn, dmg);
        snd6(api, 0xF7); // pillar 0x80C8D72
      }
      if (t >= tLand + pv(P.stompBurn, v)) {
        if (--e.stomps > 0) { e.stateT = ph.close; return; } // jump again from the box
        setAnim(e, 'open');
        returnHome('stomp');
      }
      return;
    }
    // ---- 0xC: wall nozzle at the back edge of MegaMan's row, repeated
    case 'nozzle':
      if (e.stateT === P.aimTicks.value) setAnim(e, 'fire');
      if (e.stateT === P.aimTicks.value + P.fireTicks.value) {
        setAnim(e, 'arm');
        const cells = []; for (let x = 0; x < P.nozzleReach.value; x++) cells.push([x, e.y]);
        s.hazards.push({ kind: 'nozzle', y: e.y, cells, start: s.tick, until: s.tick + P.nozzleBurn.value, damage: pv(P.nozzleDamage, v) }); snd6(api, 0x12B); // 0x80C8EF8
      }
      if (e.stateT >= P.aimTicks.value + P.fireTicks.value + P.nozzleBurn.value) {
        if (--e.nozzles > 0) return warp(rowPanel(), 'nozzle');
        returnHome('nozzle');
      }
      return;
    case 'home':
      if (e.stateT >= APP) done(e.homeWait);
  }

  function decide() {
    if (e.mem.followUp) { // second step 0x80F2BEE
      e.mem.followUp = false; m.c4 = 0;
      if (rnd16(api) < 6) { e.stomps = (lowHp ? P.stompCount.value.lowHp : P.stompCount.value.normal)[Math.min(v, 4)]; e.homeX = e.x; e.homeY = e.y; return go(e, 'stomp', 'close'); }
      e.nozzles = (lowHp ? P.nozzleCount.value.lowHp : P.nozzleCount.value.normal)[Math.min(v, 4)];
      e.homeX = e.x; e.homeY = e.y;
      return warp(rowPanel(), 'nozzle');
    }
    if (m.c4 >= 3) {
      e.homeX = e.x; e.homeY = e.y;
      e.bounce = !!m.c5; // AttackVars +0x0C = AIState +5 before it toggles (sub_80F2B6C)
      if (v > 0) { m.c5 ^= 1; if (m.c5 === 0) m.c4 = 0; else e.mem.followUp = true; } else e.mem.followUp = true;
      const free = ([x, y]) => !api.at(x, y) || api.at(x, y) === e; // sub_80F3704: ROM (6,2), (6,1), (6,3), then (5,2)
      const t = [[5, 1], [5, 0], [5, 2], [4, 1]].find(free) || [e.x, e.y];
      return warp(t, 'column');
    }
    if (rnd16(api) < 12) m.c4++;
    const free = freeEnemyPanels(e, api);
    return warp(pick(free, api) || [e.x, e.y], null);
  }
  function rowPanel() {
    for (const x of [3, 4, 5]) if (!api.at(x, p.y) || api.at(x, p.y) === e) return [x, p.y];
    return [e.x, e.y];
  }
  function warp(dest, after) { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); }
  function returnHome(kind) {
    const blocked = api.at(e.homeX, e.homeY) && api.at(e.homeX, e.homeY) !== e;
    const home = blocked || e.homeX < 3 ? (pick(freeEnemyPanels(e, api), api) || [e.homeX, e.homeY]) : [e.homeX, e.homeY];
    [e.x, e.y] = home; e.drawX = e.x; e.drawY = e.y; e.z = 0;
    e.homeWait = dz(e, (kind === 'column' ? P.columnWait.value : pv(P.attackWait, v)), 0x3C);
    go(e, 'home', 'appear');
  }
}

// ======================= SlashMan =======================
// Decision 0x80F48E8 → 9 dart, 0xA claw combo, 0xB rolling slash, 0xC kunai volleys.
function slashman(e, api) {
  const P = NAVI_AI.SlashMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const W = P.warpTicks.value;
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  switch (e.state) {
    case 'idle':
      if (--e.think > 0) return;
      return decide();
    case 'vanish':
      if (e.stateT >= W) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); }
      return;
    case 'appear':
      if (e.stateT >= W) {
        const a = e.after; e.after = null;
        if (a === 'combo') return go(e, 'combo', 'ready');
        if (a === 'roll') return go(e, 'roll', 'crouch');
        if (a === 'kunai') return go(e, 'kunai', 'up');
        if (a === 'home') return done(e.homeWait);
        done(dz(e, (m.moves >= 2 ? pv({ value: P.moveWait.value.chained }, v) : pv({ value: P.moveWait.value.first }, v)), 0x1E));
      }
      return;
    // ---- 0xA: down swipe (column in front), short gap, side swipe (two ahead)
    case 'combo': {
      const ready = pv(P.comboReady, v), sw = P.comboSwipe.value, gap = P.comboGap.value, t = e.stateT, dmg = pv(P.comboDamage, v);
      const swipe = (shape, anim) => {
        setAnim(e, anim);
        api.hitPlayerCells(P.comboShapes.value[shape].map(([dx, dy]) => [e.x + dx, e.y + dy]), dmg, { sword: true }); // type 7 (0x80F4EC4 / 0x80F4F80)
        s.effects.push({ kind: 'claw', shape, x: e.x - 1, y: e.y, t: 0 });
      };
      if (t === ready) { swipe('down', 'down'); snd6(api, 0x158); } // 0x80F4E54
      if (t === ready + sw + gap) { swipe('side', 'side'); snd6(api, 0xC7); } // 0x80F4F22
      if (t >= ready + 2 * sw + gap) goHome(dz(e, pv(P.comboWait, v), 0x1E));
      return;
    }
    // ---- 0xB: crouch, spin, roll along the row
    case 'roll':
      if (e.stateT === pv(P.rollCrouch, v)) { setAnim(e, 'spin'); snd6(api, 0x164); /* 0x80F5108 */ e.rollFrom = e.x; e.rollT = 0; e.state = 'rolling'; e.stateT = 0; }
      return;
    case 'rolling': {
      e.drawX = e.rollFrom - (e.stateT * pv(P.rollSpeed, v)) / 40;
      const px = Math.round(e.drawX);
      if (px >= 0 && px <= 5) { e.x = px; api.hitPlayerCells([[px, e.y]], pv(P.rollDamage, v), { sword: true }); } // body type 0x53 (0x80F50E2)
      if (e.drawX < -1) { setAnim(e, 'recover'); goHome(dz(e, pv(P.rollWait, v), 0x1E)); }
      return;
    }
    // ---- 0xC: three rounds — warp, claws up, two kunai fly across their rows
    case 'kunai': {
      const raise = pv(P.kunaiRaise, v);
      if (e.stateT === raise) {
        setAnim(e, 'throw'); snd6(api, 0xB7); // kunai 0x80CC876 (0xB3 as they fly, 0x80CC8C8)
        const rowSet = P.kunaiPatterns.value[p.y];
        const pair = rowSet[Math.floor(api.rng() * 3)];
        for (const [kx, ky] of pair) s.hazards.push({ kind: 'kunai', x: kx, y: ky, fx: kx, start: s.tick, spin: pv(P.kunaiRaise, v) + 2, speed: P.kunaiSpeed.value[Math.min(3, v)], damage: pv(P.kunaiDamage, v), sword: true }); // t3 0x43, type 0x40
      }
      if (e.stateT >= raise + 12) {
        if (++e.kunaiRound < P.kunaiRounds.value) return warpTo(pick(freeEnemyPanels(e, api), api) || [e.x, e.y], 'kunai');
        goHome(dz(e, pv(P.kunaiWait, v), 0x1E));
      }
      return;
    }
  }

  function decide() {
    if (m.c4 < 5) { m.c4++; m.moves = (m.moves || 0) + 1; return warpTo(pick(freeEnemyPanels(e, api), api) || [e.x, e.y], null); }
    m.c4 = 0; m.moves = 0; e.homeX = e.x; e.homeY = e.y;
    if (m.c5 < 4) {
      m.c5++;
      if (m.c6 < 2) { m.c6 += api.rng() < 0.5 ? 2 : 1; return warpTo(front(), 'combo'); }
      m.c6 = 0; return warpTo(backOfRow(), 'roll');
    }
    m.c5 = 0; e.kunaiRound = 0;
    return warpTo(pick(freeEnemyPanels(e, api), api) || [e.x, e.y], 'kunai');
  }
  function front() {
    const t = [p.x + 1, p.y];
    return t[0] <= 5 && (!api.at(...t) || api.at(...t) === e) ? t : backOfRow();
  }
  function backOfRow() {
    for (const x of [5, 4, 3]) if (!api.at(x, p.y) || api.at(x, p.y) === e) return [x, p.y];
    return [e.x, e.y];
  }
  function warpTo(dest, after) { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); }
  function goHome(wait) {
    const free = freeEnemyPanels(e, api);
    const home = (!api.at(e.homeX, e.homeY) || api.at(e.homeX, e.homeY) === e) && e.homeX >= 3 ? [e.homeX, e.homeY] : pick(free, api) || [5, 1];
    e.homeWait = wait; e.drawX = e.x;
    warpTo(home, 'home');
  }
}

// ======================= ProtoMan =======================
// ======================= EraseMan =======================
// Decision 0x80F594C: move (9) N times, then scythe strike (0xA) 3-4 times, then eye marker + beam (0xB).
function eraseman(e, api) {
  const P = NAVI_AI.EraseMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const W = P.warpTicks.value;
  const done = wait => { go(e, 'idle', 'idle'); e.think = wait; };
  switch (e.state) {
    case 'idle':
      if (--e.think > 0) return;
      return decide();
    case 'vanish':
      if (e.stateT >= W) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); }
      return;
    case 'appear':
      if (e.stateT >= W) {
        if (e.after) { const a = e.after; e.after = null; return go(e, a, a === 'strike' ? 'windup' : a === 'burstfire' ? 'fire' : 'idle'); }
        const half = P.moveWait.value[api.rng() < 0.5 ? 'slow' : 'fast'];
        done(dz(e, half[Math.min(v, half.length - 1)], 0x1E));
      }
      return;
    // ---- 0xA: scythe wind-up, then a swing over the two panels ahead
    case 'strike': {
      const wind = P.strikeWindup.value, hold = P.strikeHold.value;
      if (e.stateT === wind) { setAnim(e, 'strike'); snd6(api, 0xC7); } // 0x80F5D86
      if (e.stateT === wind + hold) {
        const cells = P.strikeShape.value.map(([dx, dy]) => [e.x + dx, e.y + dy]);
        e.struck = cells.some(([x, y]) => p.x === x && p.y === y && p.state !== 'vanish');
        api.hitPlayerCells(cells, pv(P.strikeDamage, v), { sword: true }); // type 7 (0x80F624C)
        for (const [x, y] of cells) s.effects.push({ kind: 'spark', x, y, t: 0 });
        s.effects.push({ kind: 'shake', t: 0 });
      }
      if (e.stateT >= wind + hold + 4) {
        if (!e.struck) { m.c5 = 0; return burst(); } // state 4: var 0x1A clear → burst at once
        done(pv(P.strikeWait, v));
      }
      return;
    }
    // ---- 0xB (sub_80F5DD2): to the middle row, eye marker sweeps the field, beam at the panel it stops on
    case 'markwait': // states 8 / 0xC: 3 frames, then 30 more before the marker
      if (e.stateT >= 3 + 30) {
        e.marker = { kind: 'mark', fx: 5, fy: 0, x: 5, y: 0, vx: -P.markerSpeed.value[Math.min(v, 4)] / 40, vy: 0, turns: 0, start: s.tick, lit: P.markerLit.value, locked: false, owner: e.id };
        s.hazards.push(e.marker); go(e, 'mark', 'mark'); snd6(api, 0x10E); // 0x80F5EF2
      }
      return;
    case 'mark': // state 0x10: wait for the marker to find MegaMan; it leaving the field ends the attack
      if (e.marker.locked) { e.lock = [e.marker.x, e.marker.y]; snd6(api, 0xBD); return go(e, 'aim', 'idle'); } // marker 0x80D16A2
      if (!s.hazards.includes(e.marker)) { e.marker = null; return done(1); }
      return;
    case 'aim': // states 0x14 / 0x20: 20 frames; off the middle row he moves beside the marked panel (sub_80F61E4)
      if (e.stateT < 20) return;
      e.home = null; e.pre = 0;
      if (e.lock[1] !== 1) {
        const d = [e.lock[0] + 1, 1], o = api.at(...d);
        if (d[0] > 5 || (o && o !== e) || (p.x === d[0] && p.y === d[1])) { e.marker = null; return done(1); }
        e.home = [e.x, e.y]; e.pre = 3; return warp(d, 'burstfire');
      }
      return go(e, 'burstfire', 'fire');
    case 'burstfire': // state 0x24: beam object 0x68 on up to 5 panels ahead (sub_80F6310), each for 60 frames
      if (e.stateT === e.pre) {
        const dy = e.lock[1] - 1, look = ['up', 'straight', 'down'][dy + 1]; snd6(api, 0xBA); // 0x80F600A
        for (let r = 1; r <= 5; r++) {
          const x = e.x - r, y = e.y + dy * r;
          if (x < 0 || y < 0 || y > 2) break;
          s.hazards.push({ kind: 'burst', x, y, look, start: s.tick, until: s.tick + P.burstTicks.value, damage: pv(P.burstDamage, v), owner: e.id });
        }
        e.marker = null;
      }
      if (e.stateT >= e.pre + P.burstTicks.value) {
        if (e.home) { const h = e.home; e.home = null; return warp(h, 'burstend'); }
        go(e, 'burstend', 'idle');
      }
      return;
    case 'burstend': // state 0x30
      if (e.stateT >= P.burstWait.value) done(1);
      return;
  }

  function decide() {
    if (m.c4 < pv(P.moveCount, v)) { m.c4++; return warp(pick(freeEnemyPanels(e, api), api) || [e.x, e.y], null); }
    m.c4 = 0;
    m.target ??= 3 + (api.rng() < 0.5 ? 0 : 1);
    if (m.c5 < m.target) { m.c5++; return warp(strikePanel(), 'strike'); }
    m.c5 = 0; m.target = null;
    return burst();
  }
  function burst() { // state 0: the first free panel of the middle row from his back edge (sub_80F61B6)
    m.target = null;
    const x = [5, 4, 3].find(x => !api.at(x, 1) || api.at(x, 1) === e);
    if (x == null) return done(1);
    warp([x, 1], 'markwait');
  }
  function strikePanel() { // two panels ahead of MegaMan if that is EraseMan's side, else his row nearest the front
    if (dazed(e)) return pick(freeEnemyPanels(e, api), api) || [e.x, e.y]; // sub_80F6154: Blind / Confused → a random panel of his
    const want = [p.x + 2, p.y];
    if (want[0] >= 3 && want[0] <= 5 && (!api.at(...want) || api.at(...want) === e)) return want;
    return frontPanel(p.y);
  }
  function frontPanel(y) {
    for (const x of [3, 4, 5]) if (!api.at(x, y) || api.at(x, y) === e) return [x, y];
    return [e.x, e.y];
  }
  function warp(dest, after) { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); }
}

// ======================= ChargeMan =======================
// Decision 0x80F64B0: 0xB, 0xC, 0xB, 0xC, 0xB, then 0xA, each followed by a 60-frame pause (0xD).
// Game columns 0 and 7 are off-screen; here column = game column - 1, so -1 and 6+ are off the field.
function chargeman(e, api) {
  const P = NAVI_AI.ChargeMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const W = P.warpTicks.value, vi = Math.min(v, 4);
  const pause = () => { go(e, 'idle', 'idle'); e.think = P.pause.value; };
  const row = () => Math.max(0, Math.min(2, p.y));
  switch (e.state) {
    case 'idle':
      if (--e.think > 0) return;
      return decide();
    case 'vanish':
      if (e.stateT >= W) { place(...e.dest); go(e, 'appear', 'appear'); }
      return;
    case 'appear':
      if (e.stateT >= W) { const a = e.after; e.after = null; if (a) return a(); pause(); }
      return;
    case 'ready': // standing at the start line before a run
      if (e.stateT >= P.runWait.value) startRun();
      return;
    case 'run': {
      const r = e.run, step = r.speed / 40 * Math.sign(r.to - e.fx);
      e.fx = Math.abs(r.to - e.fx) <= Math.abs(step) ? r.to : e.fx + step;
      place(e.fx, e.y, true);
      for (const c of e.cars) { c.fx = e.fx + c.off; if (c.type !== 'coal') c.y = e.y; } // the big charge's cars stay hitched behind him
      if (e.x >= 0 && e.x <= 5) api.hitPlayerCells([[e.x, e.y]], r.damage);
      if (e.fx === r.to) { e.run = null; return r.then(); }
      return;
    }
    case 'whistle': // state 0x10: the 4 panels ahead blink (list 7) while he whistles
      e.highlight = e.stateT & 4 ? null : [[0, 1, 2, 3].map(k => [e.x - k, e.y]).filter(([x]) => x >= 0)];
      if (e.stateT >= P.bigWhistle.value) { e.highlight = null; rush(); }
      return;
    case 'bigend': // state 0x18: 30 frames, cars gone, attack over
      if (e.stateT >= 30) { clearCars(); home(); }
      return;
  }

  function decide() {
    if (e.homeSet === undefined) { e.homeSet = [e.homeX, e.homeY]; e.cars = []; }
    if (m.c4 < 5) {
      m.c4++; const prev = m.c5; m.c5 ^= 1;
      if (prev === 0) { e.rounds = P.dashCount.value; return dash(); }
      e.rounds = P.trainRounds.value; e.pattern = 0; return train();
    }
    m.c4 = 0;
    return big();
  }
  // ---- 0xB: five runs along MegaMan's row from the right edge
  function dash() {
    warp([6, row()], () => { e.run = { to: -1, speed: pv(P.dashSpeed, v), damage: pv(P.dashDamage, v), then: () => (--e.rounds > 0 ? dash() : home()) }; go(e, 'ready', 'run'); snd6(api, 0x146); }); // 0x80F6CFA
  }
  // ---- 0xC: five rounds of ChargeMan plus two cars in the other rows
  function train() {
    const [[lead, gy], ...cars] = P.trainPatterns.value[e.pattern];
    warp([9 - lead, gy - 1], () => {
      clearCars();
      for (const [cl, cy] of cars) addCar(cy - 1, (9 - cl) - e.fx, 'coal', pv(P.carDamage, v));
      e.run = { to: e.fx - 9, speed: pv(P.trainSpeed, v), damage: pv(P.trainDamage, v), then: nextRound };
      go(e, 'ready', 'run'); snd6(api, 0xE3); // 0x80F6EB8
    });
  }
  function nextRound() {
    clearCars();
    if (--e.rounds <= 0) return home();
    let n = Math.floor(api.rng() * 8); if (n === e.pattern) n = (n + 1) & 7;
    e.pattern = n; train();
  }
  // ---- 0xA (sub_80F68C4): to his back column in MegaMan's row, three cars hitched, edges forward one panel, whistles, rushes;
  // then four more rushes, each from a fresh warp to the back column in MegaMan's row
  function big() { e.rushes = 0; bigWarp(); }
  function bigWarp() { // chooser sub_80F6FEC: game column 6 in MegaMan's row, else a free row beside it
    const free = y => y >= 0 && y <= 2 && standable(s, 5, y) && (!api.at(5, y) || api.at(5, y) === e);
    let ys = dazed(e) ? [] : free(row()) ? [row()] : [row() - 1, row() + 1].filter(free);
    if (!ys.length) ys = [0, 1, 2].filter(free); // loc_80F7056: Blind / Confused, or no row near MegaMan's: any free panel of that column
    if (!ys.length) { clearCars(); return home(); }
    warp([5, ys[Math.floor(api.rng() * ys.length)]], () => {
      if (e.rushes === 0) { // state 8 → 0xC: cars (sub_80F73CA), forward to game column 5 at 2 px, then the whistle
        clearCars();
        ['skull', 'crate', 'red'].slice(0, P.bigCars.value).forEach((t, i) => addCar(e.y, i + 1, t, pv(P.bigDamage, v)));
        e.run = { to: P.bigTargets.value.back, speed: P.bigSpeeds.value.back, damage: pv(P.bigDamage, v), then: () => { snd6(api, 0xE3); go(e, 'whistle', 'whistle'); } }; // whistle 0x80F6AA6
        snd6(api, 0xE3); return go(e, 'run', 'run'); // 0x80F6A6E
      }
      rush(); // state 8 → 0x14 straight away
    });
  }
  function rush() {
    e.run = { to: P.bigTargets.value.rush, speed: P.bigSpeeds.value.rush[vi], damage: pv(P.bigDamage, v), then: () => (++e.rushes < P.bigRushes.value ? bigWarp() : go(e, 'bigend', 'idle')) };
    go(e, 'run', 'rush'); snd6(api, 0xE4); // 0x80F6ACE
  }
  function startRun() { go(e, 'run', e.anim === 'rush' ? 'rush' : 'run'); }
  function home() { clearCars(); warp(e.homeSet, null); }
  function place(x, y, keepFx) {
    if (!keepFx) e.fx = x;
    e.y = y; e.drawX = e.fx; e.drawY = y;
    e.x = Math.round(e.fx);
    e.airborne = e.x < 0 || e.x > 5; // off the field: cannot be hit
  }
  function addCar(y, off, type, damage) {
    const c = { kind: 'car', y, off, fx: e.fx + off, type, damage, owner: e.id };
    e.cars.push(c); s.hazards.push(c);
  }
  function clearCars() { s.hazards = s.hazards.filter(h => !e.cars.includes(h)); e.cars = []; }
  function warp(dest, after) { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); }
}

// ======================= SpoutMan =======================
// Decision 0x80F7690: moves and water bombs (0xA) until the counter fills, then hose (0xB) / sprinkler (0xC) in turn.
function spoutman(e, api) {
  const P = NAVI_AI.SpoutMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const [VAN, APP] = P.warpTicks.value;
  const wait = t => { go(e, 'idle', 'idle'); e.think = t; };
  const free = (x, y) => !api.at(x, y) || api.at(x, y) === e;
  switch (e.state) {
    case 'idle':
      if (--e.think > 0) return;
      return decide();
    case 'vanish':
      if (e.stateT >= VAN) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); }
      return;
    case 'appear':
      if (e.stateT >= APP) { const a = e.after; e.after = null; if (a) return a(); wait(pv(P.moveWait, v)); }
      return;
    // ---- 0xA: aim, then lob a water bomb onto MegaMan's panel
    case 'bomb': {
      const [aim, hold] = P.bombAim.value;
      if (e.stateT === aim) setAnim(e, 'throw');
      if (e.stateT === aim + hold) {
        s.hazards.push({ kind: 'lob', x0: e.x, y: p.y, tx: p.x, start: s.tick, land: s.tick + P.bombFlight.value, damage: pv(P.bombDamage, v), owner: e.id, boom: 0x11D }); snd6(api, 0x12D); // 0x80F7C30; splash 0x80C8666
      }
      if (e.stateT >= aim + hold + 8) wait(dz(e, pv(P.attackWait, v), 0x3C));
      return;
    }
    // ---- 0xB: hose along his row, repeated from panels in the same column
    case 'hose': {
      const aim = P.hoseAim.value, spray = P.hoseSpray.value;
      if (e.stateT === 1) {
        let tip = e.x - 1; // sub_80C6F08: on to the first occupied panel, at most MegaMan's back column
        while (tip > 0 && !(p.x === tip && p.y === e.y) && !(api.at(tip, e.y) && api.at(tip, e.y) !== e)) tip--;
        e.hoseTip = tip; e.hoseCells = [];
        for (let x = e.x - 1; x > tip; x--) e.hoseCells.push([x, e.y]);
        for (const y of [e.y - 1, e.y, e.y + 1]) if (y >= 0 && y <= 2) e.hoseCells.push([tip, y]); // sub_80C6F50: the tip and the panels above and below
        e.highlight = [e.hoseCells];
      }
      if (e.stateT === aim) {
        e.highlight = null; setAnim(e, 'spray'); snd6(api, 0x189); // 0x80F7DD4
        s.hazards.push({ kind: 'stream', y: e.y, x0: e.x, tip: e.hoseTip, cells: e.hoseCells, start: s.tick, until: s.tick + spray, damage: pv(P.hoseDamage, v), owner: e.id });
      }
      if (e.stateT === aim + spray) setAnim(e, 'hold');
      if (e.stateT >= aim + spray + pv(P.hoseGap, v)) {
        if (--e.rounds > 0) return warp(hoseRepeat(), () => go(e, 'hose', 'windup'));
        wait(dz(e, pv(P.attackWait, v), 0x3C));
      }
      return;
    }
    // ---- 0xC: jump into MegaMan's area and spin the sprinkler
    case 'jump':
      e.z = Math.round(Math.sin(Math.PI * e.stateT / P.sprinklerJump.value) * 40);
      e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * e.stateT / P.sprinklerJump.value;
      e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * e.stateT / P.sprinklerJump.value;
      if (e.stateT === 1) e.airborne = true;
      if (e.stateT >= P.sprinklerJump.value) {
        e.z = 0; e.airborne = false; [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y;
        e.turns = pv(P.sprinklerTurns, v) * 4 + 1; go(e, 'spin', 'spin'); snd6(api, 0x128); // sprinkler 0x80C9276 // Timer = Param3 × 4 × turns + Param3
      }
      return;
    case 'spin': {
      const st = pv(P.sprinklerStep, v);
      if (e.stateT % st === 1) {
        const dir = Math.floor(e.stateT / st) % 4; // t3 0x29 (byte_80C93C4 for his side): horizontal, ↖↘, vertical, ↗↙
        const d = [[[-1, 0], [1, 0]], [[-1, -1], [1, 1]], [[0, -1], [0, 1]], [[1, -1], [-1, 1]]][dir];
        s.effects.push({ kind: 'sprinkle', x: e.x, y: e.y, dir, t: 0 });
        api.hitPlayerCells(d.map(([dx, dy]) => [e.x + dx, e.y + dy]), pv(P.sprinklerDamage, v));
      }
      if (e.stateT >= e.turns * st) warp(e.homeSet, null, dz(e, pv(P.attackWait, v), 0x3C));
      return;
    }
  }

  function decide() {
    if (e.homeSet === undefined) e.homeSet = [e.homeX, e.homeY];
    if (m.c4 < 4) {
      if (rnd16(api) < 12) m.c4++;
      if (rnd16(api) < 8) return warp(pick(freeEnemyPanels(e, api), api) || [e.x, e.y], null);
      return bomb();
    }
    m.c4 = 0;
    if (m.c5 === 0) { m.c5 = 1; e.rounds = pv(P.hoseCount, v); return warp(hosePanel(), () => go(e, 'hose', 'windup')); }
    const jump = P.sprinklerPanels.value.find(([x, y]) => free(x, y) && !(p.x === x && p.y === y));
    if (!jump) { e.think = 1; return; } // 0x80F77E8 failed: nothing this frame
    m.c5 = 0;
    e.from = [e.x, e.y]; e.dest = jump; go(e, 'jump', 'jump');
  }
  function bomb() {
    const spots = P.bombPanels.value.map(d => [p.x + d, p.y]).filter(([x, y]) => x >= 3 && x <= 5 && free(x, y));
    if (!spots.length) return warp(pick(freeEnemyPanels(e, api), api) || [e.x, e.y], null);
    warp(pick(spots, api), () => go(e, 'bomb', 'aim'));
  }
  function hosePanel() {
    const [hx, hy] = P.hosePanel.value;
    if (free(hx, hy)) return [hx, hy];
    return hoseRepeat();
  }
  function hoseRepeat() {
    const col = P.hosePanel.value[0];
    const rows = [0, 1, 2].filter(y => y !== e.y && free(col, y));
    return rows.length ? [col, pick(rows, api)] : [e.x, e.y];
  }
  function warp(dest, after, thenWait) {
    e.dest = dest; e.after = after ?? (thenWait ? () => wait(thenWait) : null);
    go(e, 'vanish', 'vanish');
  }
}

// ======================= TomahawkMan =======================
// Decision 0x80F8448: moves (4, or 2 below half HP), then throw 0xA / swing 0xB by MegaMan's distance, every few attacks the row chop 0xC.
function tomahawkman(e, api) {
  const P = NAVI_AI.TomahawkMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const [VAN, APP] = P.warpTicks.value;
  const wait = t => { go(e, 'idle', 'rearm'); e.think = Math.max(1, t); };
  const [PX, PY] = P.eaglePerch.value;
  const free = (x, y) => x >= 3 && x <= 5 && y >= 0 && y <= 2 && !(x === PX && y === PY) && (!api.at(x, y) || api.at(x, y) === e);
  switch (e.state) {
    case 'idle':
      if (e.anim === 'rearm' && e.animT > 12) setAnim(e, 'idle');
      if (--e.think > 0) return;
      return decide();
    case 'vanish':
      if (e.stateT >= VAN) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); }
      return;
    case 'appear':
      if (e.stateT >= APP + 8) { const a = e.after; e.after = null; if (a) return a(); wait(dz(e, pv(P.moveWait, v), 0x3C)); }
      return;
    // ---- 0xA: mark MegaMan's column, then throw the axe onto it
    case 'throw':
      if (e.stateT === 1) { e.mark = [0, 1, 2].map(y => [p.x, y]); e.highlight = [e.mark]; }
      if (e.stateT === P.throwMark.value) {
        e.highlight = null; setAnim(e, 'throw'); snd6(api, 0x109); // 0x80F8948
        { const k = Math.min(3, v); s.hazards.push({ kind: 'axe', x0: e.x, tx: p.x, start: s.tick, life: P.axeLife.value[k], speed: P.axeSpeed.value[k], damage: pv(P.throwDamage, v), owner: e.id, sword: true }); } // t3 0x3A, Param1 = version, Param2 = the target column
      }
      if (e.stateT >= P.throwMark.value + 0xF) wait(pv(P.throwWait, v)); // sub_80F8914: 0xF frames after the throw
      return;
    // ---- 0xB: wind up with the area lit, then a wide swing in front
    case 'swing': {
      const cells = P.swingShape.value.map(([dx, dy]) => [e.x + dx, e.y + dy]).filter(([x, y]) => y >= 0 && y <= 2 && x >= 0);
      if (e.stateT === 1) e.highlight = [cells];
      if (e.stateT === P.swingWindup.value) { e.highlight = null; setAnim(e, 'swing'); snd6(api, 0x10A); } // 0x80F8AB6
      if (e.stateT === P.swingWindup.value + P.swingHit.value) {
        api.hitPlayerCells(cells, pv(P.swingDamage, v), { sword: true }); // type 7 (0x80F8B18)
        s.effects.push({ kind: 'slash', x: e.x, y: e.y, area: 'wide', t: 0 });
      }
      if (e.stateT >= P.swingWindup.value + P.swingHit.value + 10) wait(pv(P.swingWait, v));
      return;
    }
    // ---- 0xC: raise the axe, chop, a wave runs down his row panel by panel
    case 'chop':
      if (e.stateT === P.chopRaise.value) { setAnim(e, 'chop'); snd6(api, 0x10C); } // 0x80F8C94
      if (e.stateT === P.chopRaise.value + P.chopHit.value) {
        s.effects.push({ kind: 'shake', t: 0 });
        for (let k = 1; e.x - k >= 0; k++) {
          const at = s.tick + P.chopStep.value * (k - 1);
          s.hazards.push({ kind: 'axewave', x: e.x - k, y: e.y, start: at, until: at + 8, damage: pv(P.chopDamage, v), owner: e.id });
        }
      }
      if (e.stateT >= P.chopRaise.value + P.chopHit.value + 30) wait(pv(P.chopWait, v));
      return;
  }

  function decide() {
    const limit = e.hp < e.maxHp / 2 ? P.moveCount.value.lowHp : P.moveCount.value.normal;
    if (m.c4 < limit) { m.c4++; return warp(pick(freeEnemyPanels(e, api), api) || [e.x, e.y], null); }
    m.c4 = 0;
    if (m.c5 < pv(P.attackCount, v)) {
      m.c5++;
      const dist = 3 - p.x; // 0x80F8610: MegaMan's distance from the border in his row
      if (dist < 3) {
        const spot = free(3, p.y) ? [3, p.y] : (pick([0, 1, 2].filter(y => free(3, y)).map(y => [3, y]), api) || [e.x, e.y]);
        return warp(spot, () => go(e, 'swing', 'windup'));
      }
      const row = [3, 4, 5].filter(x => free(x, p.y)).map(x => [x, p.y]);
      return warp(pick(row, api) || [e.x, e.y], () => go(e, 'throw', 'rearm'));
    }
    m.c5 = 0;
    const row = [3, 4, 5].filter(x => free(x, p.y) && !(x === e.x && p.y === e.y)).map(x => [x, p.y]);
    return warp(pick(row, api) || [e.x, e.y], () => go(e, 'chop', 'raise'));
  }
  function warp(dest, after) { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); }
}

// ======================= TenguMan =======================
// Decision 0x80F9000: moves, then nose spear 0xA / tornadoes 0xB, then the dash 0xC.
function tenguman(e, api) {
  const P = NAVI_AI.TenguMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const [VAN, APP] = P.warpTicks.value;
  const wait = t => { go(e, 'idle', 'idle'); e.think = Math.max(1, t); };
  const free = (x, y) => x >= 3 && x <= 5 && y >= 0 && y <= 2 && (!api.at(x, y) || api.at(x, y) === e);
  const low = e.hp < e.maxHp / 2;
  switch (e.state) {
    case 'idle':
      if (--e.think > 0) return;
      return decide();
    case 'vanish':
      if (e.stateT >= VAN) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); }
      return;
    case 'appear':
      if (e.stateT >= APP + 8) { const a = e.after; e.after = null; if (a) return a(); wait(e.moveWait); }
      return;
    // ---- 0xA: brace with 3 panels lit, then the nose shoots out over them
    case 'nose': {
      const brace = pv(P.noseBrace, v), cells = [1, 2, 3].map(k => [e.x - k, e.y]).filter(([x]) => x >= 0);
      if (e.stateT === 1) e.highlight = [cells];
      if (e.stateT === brace) { e.highlight = null; setAnim(e, 'nose'); snd6(api, 0xFB); } // 0x80F94EA
      if (e.stateT === brace + P.noseHit.value) api.hitPlayerCells(cells, pv(P.noseDamage, v));
      if (e.stateT >= brace + 20) wait(pv(P.noseWait, v));
      return;
    }
    // ---- 0xB: fan wind-up, then three tornadoes in MegaMan's area
    case 'fan': {
      const wind = pv(P.tornadoWindup, v);
      if (e.stateT === wind) {
        setAnim(e, 'fan'); snd6(api, 0xB8); // 0x80F9664
        for (const [gx, gy, kind] of P.tornadoPatterns.value[e.pattern]) {
          const [dx, dy] = P.tornadoDrift.value[kind];
          { const k = Math.min(3, v); s.hazards.push({ kind: 'tornado', fx: gx - 1, fy: gy - 1, dx, dy, start: s.tick, lit: P.tornadoLit.value[k], move: P.tornadoLife.value, speed: P.tornadoSpeed.value[k], damage: pv(P.tornadoDamage, v), owner: e.id }); }
        }
      }
      if (e.stateT >= wind + 12) wait(dz(e, pv(P.moveWait.value.normal, v), 0x1E));
      return;
    }
    // ---- 0xC: arms up, vanish, path lights up, then he flies across it
    case 'arms':
      if (e.stateT >= pv(P.dashArms, v)) {
        // 0x80F9B4C: the base version runs along the top row (bottom row if MegaMan is there);
        // stronger versions pick a row or a diagonal from MegaMan's panel.
        const kind = v === 0 ? (p.y === 2 ? 3 : 0) : (p.x === 0 && p.y === 1) ? 0 : (p.y === 0 && p.x <= 1) ? 1 : 2;
        const [sx, sy, dy, cols] = P.dashPaths.value.starts[kind];
        e.dashPath = { sx, sy, dy, cols };
        go(e, 'dashvanish', 'vanish');
      }
      return;
    case 'dashvanish':
      if (e.stateT >= VAN) {
        const { sx, sy, dy, cols } = e.dashPath;
        e.fx = sx; e.fy = sy; e.drawX = sx; e.drawY = sy; e.airborne = true;
        const cells = [];
        for (let i = 0; i <= cols; i++) { const x = sx - i, y = sy + dy * i; if (x >= 0 && x <= 5 && y >= 0 && y <= 2) cells.push([x, y]); }
        e.highlight = [cells];
        go(e, 'dashmark', 'dash');
      }
      return;
    case 'dashmark':
      if (e.stateT >= P.dashMark.value) { e.highlight = null; e.hitDone = false; go(e, 'dashfly', 'dash'); snd6(api, 0x13C); } // 0x80F97F8
      return;
    case 'dashfly': {
      const { sx, sy, dy, cols } = e.dashPath, per = 40 / pv(P.dashSpeed, v), k = e.stateT / per;
      e.fx = sx - k; e.fy = sy + dy * k; e.drawX = e.fx; e.drawY = e.fy;
      const x = Math.round(e.fx), y = Math.round(e.fy);
      e.airborne = true; // untargetable while dashing (collision region 4 is his attack)
      if (!e.hitDone && x >= 0 && x <= 5 && x === p.x && y === p.y && p.state !== 'vanish') { e.hitDone = true; api.hitPlayerCells([[x, y]], pv(P.dashDamage, v)); }
      if (k >= cols) {
        e.airborne = false;
        const home = free(e.homeX, e.homeY) ? [e.homeX, e.homeY] : (pick(freeEnemyPanels(e, api), api) || [5, 1]);
        [e.x, e.y] = home; e.drawX = e.x; e.drawY = e.y; e.moveWait = dz(e, pv(P.moveWait.value.normal, v), 0x1E); go(e, 'appear', 'appear');
      }
      return;
    }
  }

  function decide() {
    if (m.c4 < (low ? P.moveCount.value.lowHp : P.moveCount.value.normal)) {
      if (rnd16(api) < 14) m.c4++;
      // 0x80F90BA: a chained move follows with a 1-frame pause
      if (m.c7 >= 1) { m.c7 = 0; e.moveWait = dz(e, P.moveWait.value.chained, 0x1E); }
      else { if (rnd16(api) <= 8) m.c7++; e.moveWait = dz(e, pv(P.moveWait.value.normal, v), 0x1E); }
      return warp(pick(freeEnemyPanels(e, api), api) || [e.x, e.y], null);
    }
    m.c4 = 0;
    if (m.c5 < (low ? P.attackCount.value.lowHp : P.attackCount.value.normal)) {
      m.c5++;
      if (m.c6 < 1) {
        if (rnd16(api) < 14) m.c6++;
        const front = [3, 4, 5].find(x => free(x, p.y)); // 0x80F9980: closest panel in MegaMan's row
        return warp(front !== undefined ? [front, p.y] : [e.x, e.y], () => go(e, 'nose', 'brace'));
      }
      m.c6 = 0;
      let n = Math.floor(api.rng() * 4); if (n === m.last) n = (n + 1) & 3; m.last = n;
      e.pattern = n + (v > 0 ? 4 : 0);
      const col = [0, 1, 2].filter(y => free(5, y)).map(y => [5, y]); // 0x80F9992: back column
      return warp(pick(col, api) || [e.x, e.y], () => go(e, 'fan', 'fanup'));
    }
    m.c5 = 0;
    e.homeX = e.x; e.homeY = e.y;
    go(e, 'arms', 'armsup');
  }
  function warp(dest, after) { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); }
}

// ======================= GroundMan =======================
// Decision 0x80F9D94: 2 moves, then drill pop-up 0xA twice, then drill missiles 0xB / drill tank 0xC in turn.
function groundman(e, api) {
  const P = NAVI_AI.GroundMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const [VAN, APP] = P.warpTicks.value;
  const wait = t => { go(e, 'idle', 'idle'); e.think = Math.max(1, t); };
  const free = (x, y) => x >= 3 && x <= 5 && y >= 0 && y <= 2 && (!api.at(x, y) || api.at(x, y) === e);
  const RUN = 8 / 40; // panels per frame while flying / driving (40 frames to cross)
  switch (e.state) {
    case 'idle':
      if (--e.think > 0) return;
      return decide();
    case 'vanish':
      if (e.stateT >= VAN) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); }
      return;
    case 'appear':
      if (e.stateT >= APP) { const a = e.after; e.after = null; if (a) return a(); wait(dz(e, pv(P.moveWait, v), 0x3C)); }
      return;
    // ---- 0xA: burrow, MegaMan's panel lights up, drills burst out of it
    case 'burrow':
      if (e.stateT === 1) e.airborne = true;
      if (e.stateT === VAN) { e.hidden = true; e.popAt = [p.x, p.y]; e.highlight = [[e.popAt]]; }
      if (e.stateT >= VAN + pv(P.popMark, v)) {
        e.highlight = null; e.hidden = false; e.airborne = false;
        [e.x, e.y] = e.popAt; e.drawX = e.x; e.drawY = e.y; e.popAt = null;
        s.effects.push({ kind: 'shake', t: 0 }); snd6(api, 0x1BF); // 0x80FA298
        go(e, 'popped', 'drillup');
      }
      return;
    case 'popped':
      if (e.stateT <= 14) api.hitPlayerCells([[e.x, e.y]], pv(P.popDamage, v));
      if (e.stateT === P.popHold.value) setAnim(e, 'drills');
      if (e.stateT >= P.popHold.value + 20) return goHome(dz(e, pv(P.popWait, v), 0x3C));
      return;
    // ---- 0xB: GroundMan and two drill clones line up, then fly down their rows
    case 'missiles':
      if (e.stateT >= pv(P.missileAim, v)) {
        setAnim(e, 'missilefly'); e.fx = e.x; e.airborne = false;
        for (const c of e.clones) c.flying = true;
        go(e, 'fly', 'missilefly'); snd6(api, 0x14C); // 0x80FA532
      }
      return;
    case 'fly':
    case 'drive': {
      e.fx -= RUN; e.drawX = e.fx; e.x = Math.round(e.fx);
      e.airborne = e.x < 0;
      const dmg = e.state === 'fly' ? pv(P.missileDamage, v) : pv(P.tankDamage, v);
      if (e.x >= 0) api.hitPlayerCells([[e.x, e.y]], dmg);
      if (e.fx <= -1.5) {
        if (e.state === 'fly') { clearClones(); return goHome(dz(e, pv(P.missileWait, v), 0x3C)); }
        e.rounds = pv(P.rockRounds, v); e.hidden = true; return go(e, 'rocks', null);
      }
      return;
    }
    // ---- 0xC: transform, rev up, drive down the row, then rocks rain on MegaMan
    case 'tank':
      if (e.stateT === P.tankCharge.value[0]) { setAnim(e, 'tankrun'); snd6(api, 0x1C0); } // 0x80FA806
      if (e.stateT >= P.tankCharge.value[0] + P.tankCharge.value[1]) { e.fx = e.x; go(e, 'drive', 'tankrun'); snd6(api, 0x1C1); } // 0x80FA82E
      return;
    case 'rocks':
      if (e.stateT % P.rockGap.value === 1) {
        const cells = [[p.x, p.y]];
        const around = [];
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
          const x = p.x + dx, y = p.y + dy;
          if ((dx || dy) && x >= 0 && x <= 5 && y >= 0 && y <= 2 && api.side(x, y) === 'p') around.push([x, y]); // MegaMan's panels, stolen ones included
        }
        while (cells.length < pv(P.rockCount, v) && around.length) cells.push(around.splice(Math.floor(api.rng() * around.length), 1)[0]);
        for (const [x, y] of cells) s.hazards.push({ kind: 'rock', x, y, start: s.tick, lit: s.tick + pv(P.rockLit, v), land: s.tick + pv(P.rockLit, v) + P.rockFall.value, damage: pv(P.rockDamage, v), owner: e.id, snd: 0xD9 }); // rock 0x80D54E2
        if (--e.rounds <= 0) e.rocksDone = s.tick + pv(P.rockLit, v) + P.rockFall.value;
      }
      if (e.rocksDone && s.tick >= e.rocksDone) { e.rocksDone = null; e.hidden = false; return goHome(dz(e, pv(P.tankWait, v), 0x3C)); }
      return;
  }

  function decide() {
    if (e.homeSet === undefined) { e.homeSet = [e.homeX, e.homeY]; e.clones = []; }
    if (m.c4 < 2) { m.c4++; return warp(pick(freeEnemyPanels(e, api), api) || [e.x, e.y], null); }
    m.c4 = 0;
    e.homeSet = [e.x, e.y];
    if (m.c5 < 2) { m.c5++; return go(e, 'burrow', 'vanish'); }
    m.c5 = 0;
    const was = m.c6; m.c6 ^= 1;
    if (was === 0) {
      const [[gx, gy], ...clones] = P.missilePatterns.value[Math.floor(api.rng() * 4)];
      return warp([6 - gx, gy - 1], () => {
        clearClones();
        for (const [cx, cy] of clones) {
          const c = { kind: 'missile', fx: 6 - cx, y: cy - 1, start: s.tick, flying: false, damage: pv(P.missileDamage, v), owner: e.id };
          e.clones.push(c); s.hazards.push(c);
        }
        go(e, 'missiles', 'missile'); snd6(api, 0xF0); // clones 0x80FA5C6
      });
    }
    const spot = free(5, p.y) ? [5, p.y] : [e.x, e.y];
    return warp(spot, () => { go(e, 'tank', 'tank'); snd6(api, 0xE6); }); // 0x80FA7D4
  }
  function clearClones() { s.hazards = s.hazards.filter(h => !e.clones.includes(h)); e.clones = []; }
  function goHome(t) {
    const home = free(...e.homeSet) ? e.homeSet : (pick(freeEnemyPanels(e, api), api) || [5, 1]);
    e.airborne = false; e.hidden = false; e.dest = home; e.after = () => wait(t); go(e, 'vanish', 'vanish');
  }
  function warp(dest, after) { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); }
}

// ======================= DustMan =======================
// Decision 0x80FADF0: 1 move, then junk throw 0xB / scrap shots 0xC, every 7th (5th below half HP) the vacuum 0xA.
function dustman(e, api) {
  const P = NAVI_AI.DustMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const [VAN, APP] = P.warpTicks.value;
  const wait = t => { go(e, 'idle', 'idle'); e.think = Math.max(1, t); };
  const free = (x, y) => x >= 3 && x <= 5 && y >= 0 && y <= 2 && (!api.at(x, y) || api.at(x, y) === e);
  switch (e.state) {
    case 'idle':
      if (--e.think > 0) return;
      return decide();
    case 'vanish':
      if (e.stateT >= VAN) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); }
      return;
    case 'appear':
      if (e.stateT >= APP) { const a = e.after; e.after = null; if (a) return a(); wait(dz(e, pv(P.moveWait, v), 0x3C)); }
      return;
    // ---- 0xA: open up and suck MegaMan toward the front of his row, then punch the panel in front
    case 'vacuum': {
      const open = P.vacuumOpen.value, pull = P.vacuumPull.value;
      if (e.stateT === open) { setAnim(e, 'mouth'); e.gust = 0; snd6(api, 0xAD); } // 0x80FB320
      if (e.stateT > open && e.stateT <= open + pull) {
        if (e.stateT === open + 8) setAnim(e, 'suck');
        if ((e.stateT - open) % P.vacuumStep.value === 0) { // t4 0x41 (the VacuumFan wind): a gust every 12 frames, rows middle → top → bottom
          e.gust = e.gust ? e.gust - 1 || 3 : 2; const y = e.gust - 1;
          s.effects.push({ kind: 'gust', y, dir: 1, t: 0 });
          if (p.y === y && p.state !== 'vanish' && !s.navi?.superArmor) // the gust (t3 0x49) slides him as far as he can on his side (byte_800F604)
            while (p.x + 1 <= e.x - 1 && api.side(p.x + 1, p.y) === 'p' && !api.at(p.x + 1, p.y)) p.x++;
        }
        s.effects.push({ kind: 'suction', x: e.x, y: e.y, t: 0 });
      }
      if (e.stateT === open + pull) { setAnim(e, 'fist'); snd6(api, 0x17B); } // 0x80FB3B8
      if (e.stateT === open + pull + P.vacuumHit.value) {
        api.hitPlayerCells([[e.x - 1, e.y]], pv(P.vacuumDamage, v));
        s.effects.push({ kind: 'spark', x: e.x - 1, y: e.y, t: 0 }, { kind: 'shake', t: 0 });
      }
      if (e.stateT >= open + pull + 22) wait(dz(e, pv(P.vacuumWait, v), 0x3C));
      return;
    }
    // ---- 0xB: transform, light MegaMan's panel, throw a junk cube onto it
    case 'junk': {
      const wind = P.junkWindup.value, mark = pv(P.junkMark, v);
      if (e.stateT === wind) { setAnim(e, 'mouth'); e.junkAt = [p.x, p.y]; e.highlight = [[e.junkAt]]; }
      if (e.stateT === wind + mark) {
        e.highlight = null; setAnim(e, 'throw'); snd6(api, 0xFF); // 0x80FB558
        e.junkT = Math.max(1, Math.ceil(Math.abs(e.x * PX - 18 - e.junkAt[0] * PX) / P.junkFlight.value[Math.min(3, v)])) + 5; // flight, then 5 frames to the hit
        s.hazards.push({ kind: 'junk', x0: e.x, y0: e.y, x: e.junkAt[0], y: e.junkAt[1], start: s.tick, land: s.tick + e.junkT, crack: true, damage: pv(P.junkDamage, v), owner: e.id, snd: 0xC0 }); // landing 0x80D59D4
      }
      if (e.stateT >= wind + mark + (e.junkT || 0) + 10) wait(dz(e, pv(P.junkWait, v), 0x3C));
      return;
    }
    // ---- 0xC: scrap shots down his row
    case 'shots': {
      const lead = P.shotLead.value, gap = P.shotGap.value, n = P.shotCount.value;
      if (e.stateT === lead) { setAnim(e, 'suck'); snd6(api, 0x120); } // 0x80FB6D8
      if (e.stateT >= lead && (e.stateT - lead) % gap === 0 && (e.stateT - lead) / gap < n) {
        s.hazards.push({ kind: 'scrap', fx: e.x - 0.5, y: e.y, speed: P.shotSpeed.value[Math.min(3, v)] / PX, start: s.tick, damage: pv(P.shotDamage, v), owner: e.id });
      }
      if (e.stateT >= lead + gap * n + 10) wait(dz(e, pv(P.shotWait, v), 0x3C));
      return;
    }
  }

  function decide() {
    if (m.c4 < 1) { m.c4++; return warp(pick(freeEnemyPanels(e, api), api) || [e.x, e.y], null); }
    m.c4 = 0;
    const limit = e.hp < e.maxHp / 2 ? P.attackCount.value.lowHp : P.attackCount.value.normal;
    const front = () => { const x = [3, 4, 5].find(x => free(x, p.y)); return x !== undefined ? [x, p.y] : [e.x, e.y]; };
    if (m.c5 < limit) {
      m.c5++;
      if (m.c6 < 1) {
        if (rnd16(api) < 12) m.c6++;
        const col = [0, 1, 2].filter(y => free(5, y)).map(y => [5, y]); // 0x80FB7B4: back column
        return warp(pick(col, api) || [e.x, e.y], () => go(e, 'junk', 'transform'));
      }
      m.c6 = 0;
      return warp(front(), () => go(e, 'shots', 'mouth'));
    }
    m.c5 = 0;
    return warp(front(), () => go(e, 'vacuum', 'hold'));
  }
  function warp(dest, after) { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); }
}

// ======================= BlastMan =======================
// Decision 0x80FD158: 3 moves; fire punch 0xA twice, then fireball 0xB or fire storm 0xC; 0xB at once if a blast sits in front of MegaMan.
function blastman(e, api) {
  const P = NAVI_AI.BlastMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const [VAN, APP] = P.warpTicks.value;
  const wait = t => { go(e, 'idle', 'idle'); e.think = Math.max(1, t); };
  const free = (x, y) => x >= 3 && x <= 5 && y >= 0 && y <= 2 && (!api.at(x, y) || api.at(x, y) === e);
  const front = () => { const x = [3, 4, 5].find(x => free(x, p.y)); return x !== undefined ? [x, p.y] : [e.x, e.y]; };
  switch (e.state) {
    case 'idle':
      if (--e.think > 0) return;
      return decide();
    case 'vanish':
      if (e.stateT >= VAN) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); }
      return;
    case 'appear':
      if (e.stateT >= APP + 8) { const a = e.after; e.after = null; if (a) return a(); wait(dz(e, pv(P.moveWait, v), 0x3C)); }
      return;
    // ---- 0xA: fire punch, a blast on the panel in front
    case 'punch':
      if (e.stateT === P.punchWindup.value) setAnim(e, 'punch');
      if (e.stateT === P.punchWindup.value + P.punchHit.value) {
        s.hazards.push({ kind: 'blast', x: e.x - 1, y: e.y, start: s.tick, step: P.blastStep.value[Math.min(3, v)], damage: pv(P.punchDamage, v), owner: e.id }); snd6(api, 0x106); // t3 0x1F (sub_80FD6A6); 0x80C80F6
      }
      if (e.stateT >= P.punchWindup.value + P.punchHit.value + 24) wait(dz(e, pv(P.punchWait, v), 0x3C));
      return;
    // ---- 0xB: light the panels ahead, burn up, kick a fireball across them
    case 'fireball': {
      const range = pv(P.fireballRange, v), mark = P.fireballMark.value;
      if (e.stateT === 10) { setAnim(e, 'burn'); e.highlight = [[...Array(range)].map((_, k) => [e.x - 1 - k, e.y]).filter(([x]) => x >= 0)]; }
      if (e.stateT === mark) {
        snd6(api, 0x17E); // 0x80FD88A
        e.highlight = null; setAnim(e, 'kick');
        for (let k = 1; k <= range && e.x - k >= 0; k++) s.hazards.push({ kind: 'blast', x: e.x - k, y: e.y, start: s.tick, until: s.tick + P.fireLife.value, damage: pv(P.fireballDamage, v), owner: e.id }); // t3 0x20: every panel at once (sub_80C82D0)
      }
      if (e.stateT >= mark + P.fireLife.value) wait(dz(e, pv(P.fireballWait, v), 0x3C));
      return;
    }
    // ---- 0xC: two-second charge, then fire sweeps the whole field from one edge
    case 'storm': {
      const charge = P.stormCharge.value;
      if (e.stateT === charge) { setAnim(e, 'raise'); snd6(api, 0x17F); } // 0x80FDA34
      if (e.stateT === charge + 9) {
        setAnim(e, 'release'); s.effects.push({ kind: 'shake', t: 0 });
        const k = e.pattern, sp = pv(P.stormSpeed, v), dmg = pv(P.stormDamage, v); // t3 0x21 Param1 = version → px a frame
        const add = (fx, y, dx, dy, seq) => s.hazards.push({ kind: 'fireball', fx, y, dx, dy, left: dx ? 8 : 4, step: (dx ? 40 : 24) / sp, start: s.tick, damage: dmg, owner: e.id, seq });
        if (k === 0) for (let y = 0; y < 3; y++) add(6, y, -1, 0, 'fireball');
        if (k === 1) for (let y = 0; y < 3; y++) add(-1, y, 1, 0, 'fireball');
        if (k === 2) for (let x = 0; x < 6; x++) add(x, 3, 0, -1, 'fireup');
        if (k === 3) for (let x = 0; x < 6; x++) add(x, -1, 0, 1, 'fireup');
      }
      if (e.stateT >= charge + 9 + Math.ceil(8 * 40 / pv(P.stormSpeed, v))) wait(dz(e, pv(P.stormWait, v), 0x3C));
      return;
    }
  }

  function decide() {
    if (m.c4 < 3) { m.c4++; return warp(pick(freeEnemyPanels(e, api), api) || [e.x, e.y], null); }
    m.c4 = 0;
    const blastAhead = s.hazards.some(h => h.kind === 'blast' && h.owner === e.id && h.y === p.y && h.x === p.x + 1);
    if (!blastAhead && m.c5 < 2) { m.c5++; return warp(front(), () => go(e, 'punch', 'idle')); }
    if (!blastAhead) { m.c5 = 0; if (rnd16(api) >= 8) return storm(); }
    return warp(front(), () => go(e, 'fireball', 'idle'));
  }
  function storm() {
    // 0x80FD376: base version always pattern 0; others draw from the weighted table
    const table = [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3];
    e.pattern = v === 0 ? 0 : table[rnd16(api)];
    const col = [0, 1, 2].filter(y => free(5, y)).map(y => [5, y]);
    warp(pick(col, api) || [e.x, e.y], () => go(e, 'storm', 'charge'));
  }
  function warp(dest, after) { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); }
}

// ======================= DiveMan =======================
// Decision 0x80FDE04: swims twice (submerged), then surfaces for torpedoes 0xA or a pause 0xC; every 4th attack the big wave 0xB.
function diveman(e, api) {
  const P = NAVI_AI.DiveMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const [DIVE, GLIDE] = P.swimTicks.value;
  const wait = t => { go(e, 'idle', e.anim === 'submerged' ? 'submerged' : 'idle'); e.think = Math.max(1, t); };
  switch (e.state) {
    case 'idle':
      if (--e.think > 0) return;
      return decide();
    case 'dive':
      if (e.stateT >= DIVE) { e.from = [e.x, e.y]; [e.x, e.y] = e.dest; go(e, 'swim', 'submerged'); }
      return;
    case 'swim': {
      const k = Math.min(1, e.stateT / GLIDE);
      e.drawX = e.from[0] + (e.x - e.from[0]) * k; e.drawY = e.from[1] + (e.y - e.from[1]) * k;
      if (k >= 1) wait(P.moveWait.value);
      return;
    }
    case 'surface':
      if (e.stateT >= e.surfaceFor) { const a = e.after; e.after = null; a(); }
      return;
    case 'pause':
      return wait(pv(P.pauseWait, v));
    // ---- 0xA: two torpedoes at MegaMan's panel
    case 'torpedo': {
      const [aim, each] = P.torpedoAim.value, n = P.torpedoCount.value;
      const t = e.stateT - aim;
      if (t >= 0 && t % each === 0 && t / each < n) {
        setAnim(e, 'launch'); snd6(api, 0xAE); // 0x80FE306
        s.hazards.push({ kind: 'torpedo', x0: e.x, y0: e.y, x: p.x, y: p.y, start: s.tick, land: s.tick + P.torpedoFlight.value, damage: pv(P.torpedoDamage, v), owner: e.id });
      }
      if (t >= each * n) wait(dz(e, pv(P.torpedoWait, v), 0x3C));
      return;
    }
    // ---- 0xB: leap with the rows lit, slam, a wave rolls down every row
    case 'leap':
      if (e.stateT === 1) e.highlight = [[0, 1, 2].flatMap(y => [0, 1, 2].map(x => [x, y]))];
      if (e.stateT >= P.waveLift.value[1]) { e.highlight = null; go(e, 'slam', 'slam'); }
      return;
    case 'slam':
      if (e.stateT === P.waveHit.value) {
        s.effects.push({ kind: 'shake', t: 0 }); snd6(api, 0xA7); // wave t3 0x39 0x80CB14A
        for (let y = 0; y < 3; y++) { // 0x80FE6C8: a t3 0x39 wave on MegaMan's closest panel in each row; it doesn't travel
          const xs = playerPanels(s).filter(c => c[1] === y).map(c => c[0]); if (!xs.length) continue;
          const x = Math.max(...xs), d = pv(P.waveDamage, v);
          bx(s, e, { x, y, cells: [[x, y]], damage: d, until: s.tick + 0x20, draw: { key: 'diveman', seq: 'wave', flip: true } }); // own panel, 0x20 frames
          const next = [[x - 1, y], [x - 2, y]].filter(inField);
          s.hazards.push({ kind: 'bxlater', at: s.tick + 0x13, o: { owner: e.id, x, y, cells: next, damage: d, until: s.tick + 0x20 } }); // the next two at Timer 0xD, for 0xD frames
          for (const [k, c] of [[0x19, next[0]], [0x20, next[1]]]) if (c) s.hazards.push({ kind: 'bxlater', at: s.tick + k, fx: { key: 'diveman', seq: 'splash', x: c[0], y, life: 16, flip: true } }); // effect 0x2B at Timer 7 and 0
        }
      }
      if (e.stateT >= P.waveHit.value + 0x20 + 6) wait(dz(e, P.waveWait.value, 0x3C));
      return;
  }

  function decide() {
    if (m.c4 < 2) {
      m.c4++;
      const options = freeEnemyPanels(e, api).filter(([x, y]) => !(e.prev && x === e.prev[0] && y === e.prev[1]));
      e.prev = [e.x, e.y];
      e.dest = pick(options, api) || [e.x, e.y];
      return go(e, 'dive', 'dive');
    }
    m.c4 = 0;
    if (m.c5 < 3) {
      m.c5++;
      if (rnd16(api) >= 6) return surface(P.surface.value, () => go(e, 'pause', 'idle'));
      return surface(P.surface.value, () => go(e, 'torpedo', 'idle'));
    }
    m.c5 = 0;
    return surface(P.waveLift.value[0], () => go(e, 'leap', 'leap'));
  }
  function surface(t, after) { e.surfaceFor = t; e.after = after; go(e, 'surface', 'surface'); snd6(api, 0xE1); } // 0x80FE268 / 0x80FE376 / 0x80FE48E
}

// ======================= CircusMan =======================
// Decision 0x80FE8E4: every attack starts with a hop; clap 0xA / lion hoop 0xB, every 5th counted attack the tent 0xC.
function circusman(e, api) {
  const P = NAVI_AI.CircusMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const wait = t => { go(e, 'idle', 'idle'); e.think = Math.max(1, t); };
  switch (e.state) {
    case 'idle':
      if (--e.think > 0) return;
      return decide();
    case 'hop': {
      const k = Math.min(1, e.stateT / P.hop.value);
      e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * k; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * k;
      e.z = Math.round(Math.sin(Math.PI * k) * 40); e.airborne = k < 1;
      if (k >= 1) { [e.x, e.y] = e.dest; e.z = 0; const a = e.after; e.after = null; a(); }
      return;
    }
    // ---- 0xA: giant hands clap on MegaMan's column, 1/3/3/5 times
    case 'clap': {
      const mark = pv(P.clapMark, v), cyc = mark + P.clapHit.value + 6;
      const t = e.stateT % cyc, n = Math.floor(e.stateT / cyc);
      if (n >= pv(P.clapCount, v)) { setAnim(e, 'bow'); return wait(dz(e, P.attackWait.value, 0x3C) + 23); }
      if (t === 1) { setAnim(e, 'raise'); e.clapCells = [0, 1, 2].map(y => [p.x, y]); e.highlight = [e.clapCells]; }
      if (t === mark) {
        e.highlight = null; setAnim(e, 'clap'); snd6(api, 0x180); // clap 0x80D01B6
        s.hazards.push({ kind: 'clap', cells: e.clapCells, start: s.tick, hit: s.tick + P.clapHit.value, damage: pv(P.clapDamage, v), owner: e.id });
      }
      return;
    }
    // ---- 0xB: hoop in front of MegaMan's row, lions run through it
    case 'lions': {
      const lead = P.lionLead.value, gap = pv(P.lionGap, v), n = pv(P.lionCount, v);
      if (e.stateT === lead) { setAnim(e, 'present'); e.hoop = { kind: 'hoop', x: 3, y: p.y, start: s.tick, until: s.tick + lead + gap * n + 40, owner: e.id }; s.hazards.push(e.hoop); snd6(api, 0xBF); } // 0x80FF1C8
      const t = e.stateT - lead;
      if (t >= 0 && t % gap === 0 && t / gap < n) snd6(api, 0x146); // lion 0x80D0320
      if (t >= 0 && t % gap === 0 && t / gap < n) s.hazards.push({ kind: 'lion', x0: 3, y: e.hoop.y, start: s.tick, step: 40 / P.lionSpeed.value[Math.min(3, v)], damage: pv(P.lionDamage, v), owner: e.id });
      if (t >= gap * n + 30) { s.hazards = s.hazards.filter(h => h !== e.hoop); wait(dz(e, P.attackWait.value, 0x3C)); }
      return;
    }
    // ---- 0xC: lights MegaMan's panel, leaps and drops the tent on it
    case 'tentmark':
      if (e.stateT === 1) { e.tentAt = [p.x, p.y]; e.highlight = [[e.tentAt]]; }
      if (e.stateT >= P.tentMark.value) { e.highlight = null; go(e, 'tentleap', 'leap'); }
      return;
    case 'tentleap': {
      const [up, drop] = P.tentLeap.value;
      if (e.stateT === 1) { e.from = [e.x, e.y]; e.airborne = true; }
      const k = Math.min(1, e.stateT / (up + drop));
      e.drawX = e.from[0] + (e.tentAt[0] - e.from[0]) * k; e.drawY = e.from[1] + (e.tentAt[1] - e.from[1]) * k;
      e.z = Math.round(Math.sin(Math.PI * k) * 60);
      if (e.stateT === up) setAnim(e, 'tentdrop');
      if (e.stateT >= up + drop) {
        [e.x, e.y] = e.tentAt; e.z = 0; e.airborne = false;
        s.effects.push({ kind: 'shake', t: 0 }); snd6(api, 0x1AA); // 0x80E9E64
        if (p.x === e.x && p.y === e.y && p.state !== 'vanish' && p.hp > 0 && !(p.invuln > 0)) {
          p.trapped = pv(P.tentHold, v); p.trapWin = p.trapPresses = 0; p.trapDir = null; p.state = 'trapped'; p.trapKeys = '';
          return go(e, 'tent', 'tentshake');
        }
        return go(e, 'tentmiss', 'tent');
      }
      return;
    }
    case 'tent':
      if (p.trapped > 0 && e.stateT % P.tentTick.value === 0) { p.hp = Math.max(0, p.hp - pv(P.tentDamage, v)); s.events.push({ type: 'playerHit', damage: pv(P.tentDamage, v) }); }
      if (!(p.trapped > 0)) return tentDone();
      return;
    case 'tentmiss':
      if (e.stateT >= pv(P.tentGap, v)) {
        if (--e.tries > 0) return go(e, 'tentmark', 'tentprep');
        return tentDone();
      }
      return;
  }

  function decide() {
    if (m.c5 < 5) {
      if (rnd16(api) < 14) m.c5++;
      if (m.c6 >= 1) { m.c6 = 0; return hop(() => go(e, 'lions', 'whip')); }
      if (rnd16(api) < 8) m.c6++;
      return hop(() => go(e, 'clap', 'raise'));
    }
    m.c5 = 0; m.alt = (m.alt || 0) ^ 1;
    e.tries = pv(P.tentTries, v); e.homeX = e.x; e.homeY = e.y;
    go(e, 'tentmark', 'tentprep');
  }
  function tentDone() {
    const home = (!api.at(e.homeX, e.homeY) || api.at(e.homeX, e.homeY) === e) ? [e.homeX, e.homeY] : (pick(freeEnemyPanels(e, api), api) || [5, 1]);
    const t = dz(e, pv(P.tentWait.value.base, v) + (m.alt ? P.tentWait.value.alternate : 0), 0x3C);
    hop(() => wait(t), home);
  }
  function hop(after, dest) {
    e.from = [e.x, e.y]; e.dest = dest || pick(freeEnemyPanels(e, api), api) || [e.x, e.y]; e.after = after;
    go(e, 'hop', 'jump');
  }
}

// ======================= JudgeMan =======================
// Decision 0x80FF904: 2 moves; whip 0xA / book press 0xB; every 5th attack alternates 0xB and summoning the law book 0xC.
function judgeman(e, api) {
  const P = NAVI_AI.JudgeMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const [VAN, APP] = P.warpTicks.value;
  const wait = t => { go(e, 'idle', 'idle'); e.think = Math.max(1, t); };
  const free = (x, y) => x >= 3 && x <= 5 && y >= 0 && y <= 2 && (!api.at(x, y) || api.at(x, y) === e);
  const bookUp = () => e.book && e.book.hp > 0;
  switch (e.state) {
    case 'idle':
      if (--e.think > 0) return;
      return decide();
    case 'vanish':
      if (e.stateT >= VAN) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); }
      return;
    case 'appear':
      if (e.stateT >= APP + 8) { const a = e.after; e.after = null; if (a) return a(); wait(dz(e, pv(P.moveWait, v), 0x3C)); }
      return;
    // ---- 0xA: row ahead lit, wind up, the whip cracks over 3 panels
    case 'whip': {
      const mark = pv(P.whipMark, v), hit = mark + pv(P.whipWind, v) - 16;
      const cells = [1, 2, 3].map(k => [e.x - k, e.y]).filter(([x]) => x >= 0);
      if (e.stateT === 1) e.highlight = [cells];
      if (e.stateT === mark) { e.highlight = null; setAnim(e, 'windup'); }
      if (e.stateT === hit) {
        setAnim(e, 'whip'); snd6(api, 0xBA); /* 0x80FFDF2 */ api.hitPlayerCells(cells, pv(P.whipDamage, v));
        s.effects.push({ kind: 'lash', x: e.x, y: e.y, t: 0 });
      }
      if (e.stateT >= hit + 40) wait(dz(e, pv(P.moveWait, v), 0x3C));
      return;
    }
    // ---- 0xB (sub_80FFE72 / sub_80FFEC0): the top and bottom panels of his front column blink, then two books walk out
    case 'press': {
      const mark = pv(P.pressMark, v), t0 = 5; // state 0: 5 frames
      if (e.stateT === t0) {
        e.pressX = frontColumn(); // sub_81000E0: the column after MegaMan's front one
        if (e.pressX == null) return wait(1);
        e.pressCells = [[e.pressX, 0], [e.pressX, 2]]; if (bookUp()) e.book.anim = 'open';
      }
      if (e.stateT > t0 && e.stateT <= t0 + mark) e.highlight = (e.stateT - t0) & 4 ? null : [e.pressCells]; // lit 4 frames of every 8
      if (e.stateT === t0 + mark + 1) {
        e.highlight = null; snd6(api, 0x94); // books 0x80D215A
        for (const [x, y] of e.pressCells) if (standable(s, x, y) && !api.at(x, y) && !(p.x === x && p.y === y))
          s.hazards.push({ kind: 'pressbook', x, y, fx: x, fy: y, vx: 0, vy: 0, start: s.tick, go: s.tick + 31, speed: pv(P.bookSpeed, v), hp: pv(P.bookHp, v), damage: pv(P.pressDamage, v), owner: e.id });
        if (bookUp()) e.book.anim = 'idle';
      }
      if (e.stateT >= t0 + mark + 1 + 30) wait(dz(e, pv(P.pressWait, v), 0x3C));
      return;
    }
    // ---- 0xC: raise his arms and summon the law book in front of himself, in MegaMan's row
    case 'book':
      if (e.stateT === pv(P.bookMark, v)) {
        const x = 3, y = p.y;
        if (!bookUp() && free(x, y)) {
          const hp = pv(P.bookHp, v);
          e.book = api.addEnemy({ kind: 'coil', family: 'LawBook', name: 'LawBook', owner: e.id, sprite: 'lawbook', palette: 0,
            x, y, drawX: x, drawY: y, hp, maxHp: hp, anim: 'appear', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0 });
          snd6(api, 0x188); // law book 0x80E4E4C
        }
      }
      if (e.stateT >= pv(P.bookMark, v) + 30) wait(dz(e, pv(P.moveWait, v), 0x3C));
      return;
  }

  function frontColumn() { // sub_800D58C: from his side, the first column holding a panel not his, then one back
    for (let x = 5; x >= 0; x--) if ([0, 1, 2].some(y => s.panels[y][x].side !== 'e')) return x + 1 <= 5 ? x + 1 : null;
    return null;
  }
  function decide() {
    if (m.c4 < 2) { m.c4++; return warp(pick(freeEnemyPanels(e, api), api) || [e.x, e.y], null); }
    m.c4 = 0;
    const row = () => { const x = [3, 4, 5].find(x => free(x, p.y)); return x !== undefined ? [x, p.y] : [e.x, e.y]; };
    if (m.c5 < 5) {
      m.c5++;
      if (bookUp()) {
        if (rnd16(api) < 14) return warp(row(), () => go(e, 'whip', 'idle'));
        return warp(pick(freeEnemyPanels(e, api), api) || [e.x, e.y], null);
      }
      if (m.c6 < 2) { if (rnd16(api) < 14) m.c6++; return warp(row(), () => go(e, 'whip', 'idle')); }
      m.c6 = 0; return go(e, 'press', 'summon');
    }
    m.c5 = 0;
    const was = m.c7; m.c7 ^= 1;
    if (!was) { m.c6 = 0; return go(e, 'press', 'summon'); }
    return go(e, 'book', 'summon');
  }
  function warp(dest, after) { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); }
}

// ======================= ElementMan =======================
// Decision 0x8100308: moves, then a basic tower 0xF and his element's attack in turn; every 3 attacks he changes element (0xA).
const ELEMENTS = ['fire', 'aqua', 'elec', 'wood'];
function elementman(e, api) {
  const P = NAVI_AI.ElementMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const [VAN, APP] = P.warpTicks.value;
  const wait = t => { go(e, 'idle', 'idle'); e.think = Math.max(1, t); };
  const free = (x, y) => x >= 3 && x <= 5 && y >= 0 && y <= 2 && (!api.at(x, y) || api.at(x, y) === e);
  const LOOK = { fire: 'meteor', aqua: 'sparkle', wood: 'tower' }; // object sprites: 0xC/0x31 meteor, 0x10/0x0F sparkle, his own tower 18/19
  const PANEL = { aqua: 'ice', wood: 'grass' }; // 0x8E sets ice, 0x8F sets grass where it lands
  const strike = (x, y, delay, damage, kind) => s.hazards.push({ kind: 'estrike', x, y, start: s.tick, hit: s.tick + delay, elem: kind, look: LOOK[kind], panel: PANEL[kind], damage, owner: e.id });
  switch (e.state) {
    case 'idle':
      if (--e.think > 0) return;
      return decide();
    case 'vanish':
      if (e.stateT >= VAN) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); }
      return;
    case 'appear':
      if (e.stateT >= APP + 8) { const a = e.after; e.after = null; if (a) return a(); wait(dz(e, pv(P.moveWait, v), 0x3C)); }
      return;
    case 'change': { // 0xA: charge, element ring, white flash, then the next element in the cycle and its palette
      const [a, b, c, d] = P.changeTicks.value;
      if (e.stateT === 1) snd6(api, 0x77); // 0x81008AA
      if (e.stateT === a) setAnim(e, 'castloop');
      if (e.stateT === a + b) e.flash = c; // white flash (sprite_forceWhitePalette)
      if (e.stateT === a + b + c) {
        const order = P.elementOrder.value;
        m.elementIndex = ((m.elementIndex ?? 0) + 1) % order.length;
        e.element = order[m.elementIndex];
        e.palette = P.elementPalette.value[e.element];
        setAnim(e, 'idle');
      }
      if (e.stateT >= a + b + c + d) wait(dz(e, pv(P.moveWait, v), 0x3C));
      return;
    }
    case 'tower': // 0xF: a tornado from his back column sweeps out and back (type3 0x90)
      if (e.stateT === 1) {
        const rows = [0, 1, 2].filter(y => !api.at(5, y)); // 0x810112C: a free panel of his back column (0x10000 / 0x0F880080)
        if (!rows.length) return wait(P.towerWait.value[0]);
        const row = rows[Math.floor(api.rng() * rows.length)]; snd6(api, 0xB8); // twister 0x80D716A
        s.hazards.push({ kind: 'twister', x: 5, y: row, fx: 5, fy: row, x0: 5, y0: row, dy: row === 0 ? 1 : -1, /* t3 0x90: down from the top row, up from the others */ start: s.tick + P.towerMark.value, speed: pv(P.twisterSpeed, v), legs: P.twisterLegs.value, damage: pv(P.towerDamage, v), owner: e.id });
      }
      if (e.stateT >= P.towerMark.value + 10) wait(P.towerWait.value[0]);
      return;
    case 'fire': { // 0xB: meteors onto MegaMan's panel, one after another
      const n = e.hp < e.maxHp / 2 ? pv(P.fireCount.value.lowHp, v) : pv(P.fireCount.value.normal, v), gap = P.fireMark.value;
      if (e.stateT % gap === 1 && Math.floor(e.stateT / gap) < n) { strike(p.x, p.y, gap, pv(P.fireDamage, v), 'fire'); snd6(api, 0xC4); } // meteor 0x80D6CA4
      if (e.stateT >= n * gap + 12) wait(dz(e, pv(P.fireWait, v), 0x3C));
      return;
    }
    case 'aqua': { // 0xC (sub_8100A2C): beside MegaMan, the column ahead blinks, three ice bursts, then back home
      const mark = pv(P.aquaMark, v), cast = 0x13, cells = [-1, 0, 1].map(d => [e.x - 1, e.y + d]).filter(([x, y]) => x >= 0 && y >= 0 && y <= 2);
      if (e.stateT === cast) setAnim(e, 'castloop');
      if (e.stateT > cast && e.stateT <= cast + mark) e.highlight = (e.stateT - cast) & 4 ? null : [cells]; // list 4, lit 4 frames of every 8
      if (e.stateT === cast + mark + 1) { e.highlight = null; setAnim(e, 'push'); snd6(api, 0x99); /* 0x8100B8E */ for (const [x, y] of cells) strike(x, y, 1, pv(P.aquaDamage, v), 'aqua'); }
      if (e.stateT === cast + mark + 1 + 30) setAnim(e, 'idle');
      if (e.stateT >= cast + mark + 1 + 30 + dz(e, pv(P.elementWait, v), 0x3C)) { const h = e.home; e.home = null; return warp(h, () => wait(1)); }
      return;
    }
    case 'wood': { // 0xD: five wood towers on MegaMan's panel, leaving grass
      const lead = P.woodLead.value, gap = pv(P.woodGap, v), t = e.stateT - lead;
      if (t >= 0 && t % gap === 0 && t / gap < P.woodCount.value) { strike(p.x, p.y, 8, pv(P.woodDamage, v), 'wood'); snd6(api, 0x181); } // tower 0x80D6FEC
      if (t >= gap * P.woodCount.value + 10) wait(dz(e, pv(P.elementWait, v), 0x3C));
      return;
    }
    case 'elec': // 0xE: lightning runs down his row
      if (e.stateT === P.elecLead.value) { snd6(api, 0x12E); for (let x = e.x - 1; x >= 0; x--) strike(x, e.y, 2, pv(P.elecDamage, v), 'elec'); } // 0x80C7CB6
      if (e.stateT >= P.elecLead.value + 24) wait(dz(e, pv(P.elementWait, v), 0x3C));
      return;
  }

  function decide() {
    if (m.c4 < pv(P.moveCount, v)) { m.c4++; return warp(pick(freeEnemyPanels(e, api), api) || [e.x, e.y], null); }
    m.c4 = 0;
    if (m.c5 < 3) {
      m.c5++;
      const prev = m.c6; m.c6 ^= 1;
      if (prev) {
        const k = ELEMENTS.includes(e.element) ? e.element : null;
        if (!k) return go(e, 'tower', 'cast');
        if (k === 'aqua') { // chooser sub_8100F8A: the panel in front of MegaMan, else one diagonal to it (0x10 / 0x0F880080)
          const ok = ([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(s, x, y) && (!api.at(x, y) || api.at(x, y) === e) && !(p.x === x && p.y === y);
          const front = [p.x + 1, p.y], diag = [[p.x + 1, p.y - 1], [p.x + 1, p.y + 1]].filter(ok);
          const d = ok(front) ? front : diag.length ? diag[Math.floor(api.rng() * diag.length)] : null;
          if (!d) return wait(1);
          e.home = [e.x, e.y]; return warp(d, () => go(e, 'aqua', 'cast'));
        }
        if (k === 'elec') { const x = [3, 4, 5].find(x => free(x, p.y)); return warp(x !== undefined ? [x, p.y] : [e.x, e.y], () => go(e, k, 'push')); }
        return go(e, k, 'castloop');
      }
      const prev7 = m.c7; m.c7 ^= 1;
      if (!prev7) m.c4 += 3;
      return go(e, 'tower', 'cast');
    }
    m.c4 += 3; m.c5 = 0; m.c6 = 0; m.c7 = 0;
    return go(e, 'change', 'cast');
  }
  function warp(dest, after) { e.dest = dest; e.after = after; go(e, 'vanish', 'vanish'); }
}

// ======================= Colonel =======================
// Decision 0x8101360: 2 moves; Screen Divide when MegaMan stands on a corner or the centre; cannon / lance; finisher when MegaMan is low.
function colonel(e, api) { // AI table 0x8101328; attacks 0x81030A0 (move), 0x8103176 (0xA), 0x81032F4 (0xB), 0x8103476 (0xC), 0x810359E (0xD)
  const P = NAVI_AI.Colonel, s = api.s, p = s.player, v = e.variant, m = e.mem, V = q => pv(q, v);
  const ver = Math.min(v, 3);
  const free = (x, y) => x >= 3 && x <= 5 && y >= 0 && y <= 2 && (!api.at(x, y) || api.at(x, y) === e);
  const back = () => { const c = [0, 1, 2].filter(y => y !== p.y && free(5, y)).map(y => [5, y]); return pick(c, api); }; // 0x81038A4 / 0x81038FE: back column, not MegaMan's row
  const place = (x, y) => { e.x = x; e.y = y; e.drawX = x; e.drawY = y; };
  const warp = to => [ // vanish (animation 4) 3, appear (3) 3, stand (0) 3
    { n: 4, enter: () => setAnim(e, 'vanish') }, { n: 4, enter: () => { place(...to); setAnim(e, 'appear'); } }, { n: 4, enter: () => setAnim(e, 'idle') }];
  if (e.script) { if (runScript(e)) { setAnim(e, 'idle'); e.state = 'idle'; e.think = 1; } return; }
  if (--e.think > 0) return;
  decide();

  function start(state, steps) { e.state = state; e.stateT = 0; script(e, steps); }
  function decide() { // 0x810138C (state 0) / 0x81013AA (state 4)
    if (!m.ready) { if (m.c4 < 2) { m.c4++; return move(); } m.c4 = 0; m.ready = true; }
    if (m.queue === 'cannon') { m.queue = null; return cannon(); } // state 0xC → 0x8101456
    if (p.hp <= V(P.finisherDamage)) { // 0x81015E4
      if (m.c5 >= 2) { m.c5 = 0; return finisher(); }
      m.c5++;
    }
    const spot = P.divideSpots.value.find(([x, y]) => p.x === x && p.y === y);
    if (spot) {
      if (m.c6 >= 1) { m.c6 = 0; return soldiers(); }
      m.c6 += 1 + (api.rng() < 0.5 ? 0 : 1);
      return divide(spot[2], ver >= 1);
    }
    if (m.c7x < 3) { m.c7x++; return move(); }
    m.c7x = 0;
    if (e.hp < e.maxHp / 2) { m.queue = 'cannon'; return soldiers(); } // the cannon follows (decision state 0xC)
    const was = m.c7; m.c7 ^= 1;
    return was ? soldiers() : cannon();
  }
  function done(wait) { return { n: wait + 1, enter: () => setAnim(e, 'idle') }; }
  function move() { // 9 (0x8103808): a random free panel away from his own and the 4 around it
    const near = c => Math.abs(c[0] - e.x) + Math.abs(c[1] - e.y) <= 1;
    const all = freeEnemyPanels(e, api), far = all.filter(c => !near(c));
    start('move', [...warp(pick(far.length ? far : all, api) || [e.x, e.y]), done(V(P.moveWait))]);
  }
  function divide(cut, follow) { // 0xA: from the back column, the cut lit around MegaMan's centre, then the slash
    const to = back(); if (!to) { e.think = 1; return; }
    const shape = P.divideShapes.value[cut], first = cut !== 4, [mark0, mark1] = P.divideMark.value, [w0, w1] = P.divideWait.value;
    start('divide', [...warp(to),
      { n: (first ? mark0 : mark1) + 1, enter: () => setAnim(e, 'ready'), tick: t => { e.highlight = (t >> 2) & 1 ? null : [shape]; } },
      { n: 30 + 1, enter: () => {
        e.highlight = null; setAnim(e, 'slash'); e.counterT = 12; shake(s); snd6(api, 0xC7); // 0x810329E
        api.hitPlayerCells(shape, first ? V(P.divideDamage) : V(P.divideFollowDamage), { sword: true }); // region 0x12 / 0x13 / 0x1F / 0x22 at (2,2)
        bfx(s, { key: 'dividefx', seq: ['cross2', 'cross1', 'cut0', 'divide'][cut - 1], x: 1, y: 1, life: 30, flip: true }); // effects 0x37 / 0x36 / 0x35 / 0x38
      } },
      done(first ? w0 : w1)]);
    if (first && follow) e.script.steps.push({ n: 1, enter: () => e.script.steps.push(...divideSteps()) }); // EX and up: decision state 8 → 0x8101652, pattern 4
    function divideSteps() { const to2 = back() || [e.x, e.y]; const sh = P.divideShapes.value[4]; return [...warp(to2),
      { n: mark1 + 1, enter: () => setAnim(e, 'ready'), tick: t => { e.highlight = (t >> 2) & 1 ? null : [sh]; } },
      { n: 30 + 1, enter: () => { e.highlight = null; setAnim(e, 'slash'); e.counterT = 12; shake(s); snd6(api, 0xC7); api.hitPlayerCells(sh, V(P.divideFollowDamage), { sword: true }); bfx(s, { key: 'dividefx', seq: 'divide', x: 1, y: 1, life: 30, flip: true }); } },
      done(w1)]; }
  }
  function cannon() { // 0xB: from the back column, missiles rise off screen, then fall on MegaMan's panel and the panels around his area's centre
    const to = back(); if (!to) { e.think = 1; return; }
    const n = V(P.cannonCount), steps = [...warp(to), { n: V(P.cannonGap) + 1, enter: () => setAnim(e, 'cannon') }];
    for (let i = 0; i < n; i++) steps.push({ n: 15 + 1, enter: () => {
      setAnim(e, 'fire'); if (i === 0) e.counterT = 0x12; snd6(api, 0xAE); snd6(api, 0xFF); // 0x8103412 / 0x8103418
      const fall = P.cannonFall.value[ver], x0 = e.x, y0 = e.y, idx = i;
      bx(s, e, { x: x0, y: y0, until: s.tick + 12, draw: { key: 'colonel', seq: 'launch', flip: true } }); // t3 0x53: 11 frames on his panel (animation 0x1E)
      s.hazards.push({ kind: 'bxlater', at: s.tick + 12, o: { owner: e.id, x: x0 - 38 / PX, y: y0, z: 0x54, vx: -6 / PX, vz: 6, until: s.tick + 12 + 21, draw: { key: 'colonel', seq: 'rise', flip: true } } }); // up and ahead, 6 px a frame for 20
      s.hazards.push({ kind: 'bxlater', at: s.tick + 12 + 21, make: () => { // 0x80CED78: the first on MegaMan's panel, the others on the panels around his area's centre (0x80CEE1C)
        const tgt = idx === 0 ? [p.x, p.y] : pick([[1, 0], [1, 2], [2, 1], [0, 1]], api);
        return { owner: e.id, x: tgt[0] + 2, y: tgt[1], z: 0xC0, vx: -2 / (11 + fall), vz: -0xC0 / (11 + fall), lit: [tgt], until: s.tick + 11 + fall, land: { cells: [tgt], damage: V(P.cannonDamage), fx: 'explosionfx', crack: true }, draw: { key: 'colonel', seq: 'missile', flip: true } }; // lit 10, then falls 20/18/16/14 frames
      } });
    } });
    steps.push(done(V(P.cannonWait)));
    start('cannon', steps);
  }
  function soldiers() { // 0xC: from the back column, soldiers appear behind MegaMan or in Colonel's front column and fire 3 shots each
    const to = back(); if (!to) { e.think = 1; return; }
    start('soldiers', [...warp(to),
      { n: 40 + 1, enter: () => setAnim(e, 'raise'), tick: t => { if (t === 20) summon(); } },
      done(V(P.soldierWait))]);
    function summon() { // 0x8103A20: columns 1 and 4 (game), MegaMan's row first, then the others, each group shuffled
      const cols = [0, 3], ok = ([x, y]) => !api.s.enemies.some(o => o.hp > 0 && (o.x === x && o.y === y)) && !(p.x === x && p.y === y);
      const shuf = a => a.map(c => [api.rng(), c]).sort((u, w) => u[0] - w[0]).map(q => q[1]);
      const list = [...shuf(cols.map(x => [x, p.y]).filter(ok)), ...shuf(cols.flatMap(x => [0, 1, 2].filter(y => y !== p.y).map(y => [x, y])).filter(ok))];
      for (const [x, y] of list.slice(0, V(P.soldierCount))) {
        const dir = x === 0 ? 1 : (p.x >= x ? 1 : -1); // 0x80CF080: at column 1 they face right; at 4 they face MegaMan
        api.addEnemy({ kind: 'coil', family: 'Soldier', name: 'Soldier', owner: e.id, sprite: 'colarmyfx', palette: 0, flip: dir < 0, x, y, drawX: x, drawY: y, hp: P.soldierHp.value[ver], maxHp: P.soldierHp.value[ver], noHp: true, dir, lead: P.soldierLead.value[ver], damage: V(P.soldierDamage), anim: 'stand', animT: 0, state: 'wait', stateT: 0, flash: 0, discharge: 0 });
      }
    }
  }
  function finisher() { // 0xD: appears 2 panels in front of MegaMan and shoots a grab at him; caught → the big finish (t4 0x43)
    const home = [e.x, e.y], to = [p.x + 2, p.y];
    if (!(to[0] <= 5 && !api.s.enemies.some(o => o !== e && o.hp > 0 && o.x === to[0] && o.y === to[1]))) { e.think = 1; return; }
    let caught = null;
    start('finisher', [...warp(to),
      { n: 5 + 1, enter: () => { setAnim(e, 'grab'); snd6(api, 0xCF); } }, // 0x81036BE
      { n: 7, enter: () => { caught = false; bx(s, e, { x: e.x - 1, y: e.y, z: 20, vx: -6 / PX, until: s.tick + 6, draw: { key: 'colonel', seq: 'grabfx', flip: true } }); }, // t3 0x57: 6 px a frame for one panel
        tick: t => { const x = Math.round(e.x - 1 - t * 6 / PX); if (!caught && p.y === e.y && p.x === x && p.state !== 'vanish' && !(p.invuln > 0)) caught = true; } },
      { n: () => (caught ? 1 : V(P.finisherMiss) + 1), enter: () => { if (caught) finish(); } }, // missed: wait byte_8101568 row 1
      ...warp(home), done(V(P.finisherWait))]);
    function finish() { // t4 0x43 (0x80E5600): time stops; after 40 frames MegaMan's panel is hit; Colonel is shown behind him (0x8103B20) thrusting (animation 0xB) for 60 frames
      const row = [p.y, p.y + 1, p.y - 1].find(y => y >= 0 && y <= 2 && !(p.x === 0 && p.y === y)) ?? e.y;
      snd6(api, 0xCE); // t4 0x43 0x80E5666
      s.efreeze = { t: 0, len: 100, tick: t => {
        if (t === 40) { api.hitPlayerCells([[p.x, p.y]], V(P.finisherDamage)); s.effects.push({ kind: 'spark', x: p.x, y: p.y, t: 0 }); place(0, row); setAnim(e, 'thrust'); }
        e.animT++;
      } };
    }
  }
}

// ======================= Bass =======================
// Decision 0x8101AA0: moves, then a basic attack (Hell's Rolling / Shooting Buster) and a positional one (Earth Breaker / Dark Arm Blade) in turn.
function bass(e, api) { // AI table 0x8101940; decision 0x8101AA0; attacks 0x81023A0 (0xA), 0x81024AA (0xB), 0x8102562 (0xC modes 0-3)
  const P = NAVI_AI.Bass, s = api.s, p = s.player, v = e.variant, m = e.mem, V = q => pv(q, v);
  const low = () => e.hp < e.maxHp / 2;
  const free = (x, y) => x >= 3 && x <= 5 && y >= 0 && y <= 2 && (!api.at(x, y) || api.at(x, y) === e);
  const place = (x, y) => { e.x = x; e.y = y; e.drawX = x; e.drawY = y; };
  const warp = to => to ? [{ n: 4, enter: () => setAnim(e, 'vanish') }, { n: 4, enter: () => { place(...to); setAnim(e, 'appear'); } }] : [];
  const done = w => ({ n: w + 1, enter: () => setAnim(e, 'idle') });
  if (e.script) { if (runScript(e)) { setAnim(e, 'idle'); e.state = 'idle'; e.think = 1; } return; }
  if (--e.think > 0) return;
  decide();

  function start(state, steps) { e.state = state; e.stateT = 0; script(e, steps); }
  function decide() { // 0x8101AA0: table by Param1 (1 = the strong version) and HP
    const strong = v === 1;
    if (strong) return low() ? decideStrongLow() : decideStrong();
    return low() ? decideLow() : decideBase();
  }
  function inCol1() { return p.x === 0; } function inCol23() { return p.x === 1 || p.x === 2; } function inCol3() { return p.x === 2; }
  function basic() { m.c0d = (m.c0d || 0) ^ 1; return m.c0d ? shooting() : rolling(); }
  function decideBase() { // 0x8101AD4
    if (m.c4 < 3) { m.c4 += api.rng() < 0.5 ? 1 : 2; return move(); }
    m.c4 = 0; m.c0c = (m.c0c || 0) ^ 1;
    if (m.c0c) return basic();
    if (inCol1()) { if (m.c5 >= 1) { m.c5 = 0; m.c0f = (m.c0f || 0) ^ 1; return m.c0f ? breaker() : burner(); } m.c5 += api.rng() < 0.5 ? 1 : 2; }
    if (inCol23()) { if (m.c6 >= 1) { m.c6 = 0; m.c0e = (m.c0e || 0) ^ 1; return m.c0e ? blade() : column(); } m.c6 += api.rng() < 0.5 ? 1 : 2; }
    return basic();
  }
  function decideLow() { // 0x8101B90
    if (m.c4 >= 1) { m.c4 = 0; return move(); }
    let check = true;
    if (rnd16(api) >= 4) {
      m.c4++; m.c0c = (m.c0c || 0) ^ 1;
      if (m.c0c) return basic();
      if (inCol1()) { if (m.c5 >= 1) { m.c5 = 0; m.c0f = (m.c0f || 0) ^ 1; return m.c0f ? breaker() : burner(); } if (rnd16(api) >= 4) m.c5++; }
    }
    if (check && inCol23()) { if (m.c6 >= 1) { m.c6 = 0; m.c0e = (m.c0e || 0) ^ 1; return m.c0e ? blade() : column(); } m.c6++; }
    return basic();
  }
  function decideStrong() { // 0x8101C3A
    if (m.c4 < 3) { m.c4 += api.rng() < 0.5 ? 1 : 2; return move(); }
    m.c4 = 0;
    if (m.c5 >= 3) { m.c5 = 0; return overload(); }
    m.c5 += api.rng() < 0.5 ? 1 : 2;
    if (m.c6 >= 2) { m.c6 = 0; if (inCol1()) return breaker(); if (inCol3()) return blade(); } else m.c6++;
    return basic();
  }
  function decideStrongLow() { // 0x8101CC0: every second time MegaMan stands in the cone ahead of his overload spot (0x8101DD7), the overload
    const x = [3, 4, 5].find(x => free(x, 1));
    if (x !== undefined && [[1, 0], [2, -1], [2, 0], [2, 1], [3, -1], [3, 0], [3, 1]].some(([dx, dy]) => p.x === x - dx && p.y === 1 + dy)) {
      m.c0c = (m.c0c || 0) ^ 4; if (!m.c0c) return overload();
    }
    if (m.c5 < 4) { m.c5 += api.rng() < 0.5 ? 1 : 2; return move(); }
    m.c4 = 0;
    if (m.c6 >= 2) { m.c6 = 0; if (inCol1()) return breaker(); if (inCol3()) return blade(); } else m.c6++;
    return basic();
  }
  function move() { start('move', [...warp(pick(freeEnemyPanels(e, api), api) || [e.x, e.y]), done(V(P.moveWait))]); }
  function shooting() { // 0xA Shooting Buster: 7 rounds of 2 panels; each pair: MegaMan's panel first when he is in front and not in the last pair, then random panels of his area outside the last pair (0x8102CF8)
    const rounds = P.shootRounds.value, gap = V(P.shootGap);
    const pickPair = prev => {
      const out = (c, l) => !l.some(q => q[0] === c[0] && q[1] === c[1]);
      const area = playerPanels(s).filter(c => out(c, prev)), mm = [p.x, p.y];
      const first = p.x < e.x && out(mm, prev) ? [mm] : [];
      const rest = area.filter(c => out(c, first)).map(c => [api.rng(), c]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
      return [...first, ...rest].slice(0, 2);
    };
    let cur;
    const steps = [{ n: V(P.shootLead) + 1, enter: () => setAnim(e, 'aim') },
      { n: 1, enter: () => { setAnim(e, 'rapid2'); e.counterT = 8; cur = pickPair([]); } }];
    for (let i = 0; i < rounds; i++) steps.push({ n: gap + 1, tick: k => {
      e.highlight = (s.tick >> 3) & 1 ? null : [cur];
      if (k === gap) { e.highlight = null; snd6(api, 0xB9); /* 0x8102E7A */ api.hitPlayerCells(cur, V(P.shootDamage)); for (const [x, y] of cur) bfx(s, { key: 'bombblast', seq: 'burst', x, y, life: 16 }); cur = pickPair(cur); } // effect 0x54
    } });
    steps.push(done(V(P.shootWait)));
    start('shooting', steps);
  }
  function rolling() { // 0xB Hell's Rolling: from (6,2) two wheels drop at his back column, rows 1 and 3, then roll at MegaMan
    const to = free(5, 1) ? [5, 1] : null;
    start('rolling', [...warp(to),
      { n: 6 + 1, enter: () => setAnim(e, 'call') },
      { n: V(P.rollCharge) + 1, enter: () => setAnim(e, 'charge') },
      { n: 15, enter: () => { setAnim(e, 'point'); e.counterT = 0x10; }, tick: k => { if (k === 3) snd6(api, 0x140); /* wheels 0x80DC824 */ if (k === 3) for (const y of [0, 2]) s.hazards.push({ kind: 'bwheel', owner: e.id, x: 5, y, start: s.tick, land: s.tick + 20, step: V(P.rollStep), damage: V(P.rollDamage) }); } },
      done(V(P.rollWait))]);
  }
  function breaker() { // 0xC mode 0 Earth Breaker: in MegaMan's row, a shock runs along it a panel a frame
    const x = [5, 4, 3].find(x => free(x, p.y));
    start('breaker', [...warp(x !== undefined ? [x, p.y] : null),
      { n: V(P.breakerLead) + 1, enter: () => setAnim(e, 'brace') },
      { n: 18, enter: () => { setAnim(e, 'punch'); e.counterT = 0x10; }, tick: k => { if (k === 5) { shake(s); snd6(api, 0xAE); /* 0x80CB75C */ s.hazards.push({ kind: 'bshock', owner: e.id, x: e.x - 1, y: e.y, start: s.tick, damage: V(P.breakerDamage) }); } } },
      done(V(P.breakerWait))]);
  }
  function blade() { // 0xC mode 1 Dark Arm Blade: from his front column in the middle row, the 2 × 3 panels ahead
    const to = free(3, 1) ? [3, 1] : null; let cells;
    start('blade', [...warp(to),
      { n: V(P.bladeLead) + 1, enter: () => { setAnim(e, 'idle'); cells = [1, 2].flatMap(d => [e.y - 1, e.y, e.y + 1].map(y => [e.x - d, y])).filter(inField); }, tick: k => { e.highlight = (k >> 2) & 1 ? null : [cells]; } },
      { n: 30, enter: () => { e.highlight = null; setAnim(e, 'blade'); e.counterT = 0x10; }, tick: k => { if (k === 10) { api.hitPlayerCells(cells, V(P.bladeDamage), { sword: true }); bfx(s, { key: 'bassbladefx', seq: 'slash', x: e.x - 1, y: e.y, z: 16, life: 20, flip: true }); } } }, // region 0x11 (0x81027A0), effect 0x1B
      done(V(P.bladeWait))]);
  }
  function burner() { // 0xC mode 2: from his front column in MegaMan's row, a dark flame (t3 0x4, Param1 0x50, Param2 4) that spreads a panel ahead every 4 frames, up to 5 panels
    const x = [3, 4, 5].find(x => free(x, p.y));
    start('burner', [...warp(x !== undefined ? [x, p.y] : null),
      { n: V(P.burnerLead) + 1, enter: () => setAnim(e, 'brace') },
      { n: P.burnerHold.value, enter: () => { setAnim(e, 'flame'); e.counterT = 0x10; snd6(api, 0x12B); // 0x810284A
        for (let k = 0; k < 5; k++) { const c = [e.x - 1 - k, e.y]; if (!inField(c)) break; const o = { owner: e.id, x: c[0], y: c[1], cells: [c], damage: V(P.burnerDamage), until: s.tick + P.burnerHold.value, draw: { key: 'burnerfx', seq: 'flame', flip: true } };
          if (k === 0) bx(s, e, o); else s.hazards.push({ kind: 'bxlater', at: s.tick + 4 * k, o }); } } }, // 0x80C552A: Timer 4, Param2 counts down
      done(V(P.burnerWait))]);
  }
  function column() { // 0xC mode 3: MegaMan's panel and the ones above and below lit, then a dark fist (t4 0x3F) falls there: the 3 panels are hit and cracked
    let tgt;
    const cells = () => [tgt, [tgt[0], tgt[1] - 1], [tgt[0], tgt[1] + 1]].filter(inField);
    start('column', [{ n: V(P.columnLead) + 1, enter: () => { setAnim(e, 'call'); tgt = [p.x, p.y]; }, tick: k => { e.highlight = (k >> 2) & 1 ? null : [cells()]; } },
      { n: 15, enter: () => { e.highlight = null; setAnim(e, 'point'); e.counterT = 8; }, tick: k => {
        if (k === 0) snd6(api, 0x188); // dark fist t4 0x3F 0x80E4E4C
        if (k === 4) { snd6(api, 0xC0); snd6(api, 0x10D); } // its landing 0x80E4F74 / 0x80E4F7C
        if (k === 4) bx(s, e, { x: tgt[0] + 95 / PX, y: tgt[1], z: 40, vx: -95 / PX / 4, vz: -10, until: s.tick + 4, land: { cells: cells(), fxCells: [tgt], damage: V(P.columnDamage), crack: true, fx: 'bassfistfx', seq: 'land' }, draw: { key: 'bassfistfx', seq: 'fall', flip: true } }); // falls in 2 + 2 frames (dword_80E509C…), sub_80E5050
      } },
      done(V(P.columnWait))]);
  }
  function overload() { // 0xD Darkness Overload (0x81020F0, no Cross form): from his frontmost panel in the middle row, a dark beam over the row ahead and the panels around its far end
    const to = [3, 4, 5].find(x => free(x, 1)); let lit;
    start('overload', [...warp(to !== undefined ? [to, 1] : null),
      { n: 1 + 1, enter: () => setAnim(e, 'idle') },
      { n: 7, enter: () => setAnim(e, 'dark0') },
      { n: 12, enter: () => { setAnim(e, 'dark1'); s.effects.push({ kind: 'shake', t: 0, life: 60 }); snd6(api, 0xFD); snd6(api, 0xE3); } }, // 0x81029EE / 0x8102A08
      { n: V(P.overloadMark) + 5, enter: () => { setAnim(e, 'dark2'); lit = region(0x28, e.x - 1, e.y); }, tick: k => { e.highlight = k >= 5 && !((k >> 2) & 1) ? [lit] : null; } },
      { n: P.overloadHold.value + 16, enter: () => { e.highlight = null; setAnim(e, 'dark3'); e.counterT = 8; snd6(api, 0x12B); snd6(api, 0xF3); /* 0x8102ADA, beam 0x80DC65A */ bx(s, e, { x: e.x - 1, y: e.y, cells: lit, damage: V(P.overloadDamage), hold: 'overload', fade: 0, until: s.tick + P.overloadHold.value + 1, draw: { key: 'overloadfx', seq: 'beam', dx: -40, flip: true } }); } }, // t3 0xBA region 0x28, 40 px ahead
      { n: V(P.overloadWait) + 1, enter: () => setAnim(e, 'dark4') }]);
  }

}

const AREAS = { // by attack (the damage tables follow the attack index): 0xA list 6 at the panel ahead, 0xC list 4 there, 0xD list 9 two panels ahead
  wide: [[-1, 0], [-2, 0], [-3, 0]],
  long: [[-1, -1], [-1, 0], [-1, 1]],
  both: [[-2, 0], [-2, -1], [-2, 1], [-3, 0], [-1, 0]],
  sword: [[-1, 0]],
};

function protoman(e, api) {
  const P = NAVI_AI.ProtoMan, s = api.s, p = s.player, v = e.variant, m = e.mem;
  const W = P.warpTicks.value;
  switch (e.state) {
    case 'idle':
      if (--e.think > 0) return;
      return decide(e);
    case 'vanish':
      if (e.stateT >= W) { [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; go(e, 'appear', 'appear'); }
      return;
    case 'appear':
      if (e.stateT >= W) {
        if (e.plan && e.plan.phase === 'in') { e.plan.phase = 'pre'; return go(e, 'pre', 'idle'); }
        if (e.plan && e.plan.phase === 'guard') { e.plan = null; e.guard = true; e.guardHit = false; return go(e, 'guard', 'guard'); }
        if (e.plan && e.plan.phase === 'out') e.plan = null;
        go(e, 'idle', 'idle'); e.think = pv(P.waitTicks, v);
      }
      return;
    case 'pre':
      if (e.stateT >= P.preReadyTicks.value) go(e, 'ready', 'ready');
      return;
    case 'ready':
      if (e.stateT >= pv(P.readyTicks, v)) { go(e, 'swing', 'swing'); snd6(api, 0xB0); } // 0x80FC282 / 0x80FC534 / 0x80FC718 / 0x80FC916 / 0x80FCB80
      return;
    case 'swing':
      if (e.stateT === P.hitTick.value) {
        const cells = AREAS[e.plan.area].map(([dx, dy]) => [e.x + dx, e.y + dy]);
        api.hitPlayerCells(cells, e.plan.damage, { sword: true }); // type 7 (0x80FCE54); 0xE's dash body is type 0x53
        s.effects.push({ kind: 'slash', area: e.plan.area, x: e.x, y: e.y, t: 0 });
      }
      if (e.stateT >= P.recoverTicks.value) {
        if (--e.plan.repeats > 0 && retarget(e, 'front')) return;
        e.plan.phase = 'out'; e.dest = [e.homeX, e.homeY];
        if (api.at(e.homeX, e.homeY) && api.at(e.homeX, e.homeY) !== e) e.dest = pick(freeEnemyPanels(e, api), api) || [e.x, e.y];
        go(e, 'vanish', 'vanish');
      }
      return;
    case 'guard':
      if (e.guardHit) { e.guard = false; return startSlash(e, 'sword', pv(P.guardDamage, v), 'front'); }
      if (e.stateT >= pv(P.guardTicks, v)) { e.guard = false; go(e, 'idle', 'idle'); e.think = pv(P.waitTicks, v); }
  }

  // Decision routines: base 0x80FBA24 / 0x80FBA9A (≤ 50% HP), EX+ 0x80FBB34 / 0x80FBBCA.
  function decide(n) {
    const phase2 = n.hp <= n.maxHp / 2, ex = v >= 1, step = () => 1 + (api.rng() < 0.5 ? 0 : 1);
    if (!phase2) {
      if (m.c4 < (ex ? 3 : 4)) {
        if (ex) {
          m.c4++;
          if (m.c7 >= 4) { m.c7 = 0; return startGuard(n); }
          m.c7++; if (rnd16(api) < 12) m.c7++;
        } else m.c4 += step();
        return startMove(n);
      }
      m.c4 = 0;
      if (m.c5 < 2) {
        m.c5++;
        if (m.c6 < 1) { if (rnd16(api) < 12) m.c6++; return startSlash(n, 'wide', pv(P.wideDamage, v), 'front'); }
        m.c6 = 0; return startSlash(n, 'long', pv(P.longDamage, v), 'front');
      }
      m.c5 = 0; return startSlash(n, 'both', pv(P.bothDamage, v), 'row');
    }
    // Phase 2: MegaMan standing on the danger panels builds toward the multi-slash (attack 0xE).
    if (P.dangerPanels.value.some(([x, y]) => p.x === x && p.y === y)) {
      if (m.c4 >= 2) { m.c4 = 0; return startSlash(n, 'sword', pv(P.deltaDamage, v), 'front', 3); }
      if (rnd16(api) < 14) m.c4++;
    }
    if (ex && m.c7 >= 4) { m.c7 = 0; return startGuard(n); }
    if (m.c5 < 3) { m.c5 += step(); if (ex) m.c7++; return startMove(n); }
    m.c5 = 0;
    if (m.c6 < 2) {
      m.c6 += step(); const t = m.toggle; m.toggle ^= 1;
      return t === 0 ? startSlash(n, 'wide', pv(P.wideDamage, v), 'front') : startSlash(n, 'long', pv(P.longDamage, v), 'front');
    }
    m.c6 = 0; return startSlash(n, 'both', pv(P.bothDamage, v), 'row');
  }
  function startMove(n) {
    n.dest = pick(freeEnemyPanels(n, api), api) || [n.x, n.y]; n.homeX = n.dest[0]; n.homeY = n.dest[1];
    go(n, 'vanish', 'vanish');
  }
  function startGuard(n) { // guard target 0x80FCD92: random panel in MegaMan's row on his side
    const row = [3, 4, 5].filter(x => !api.at(x, p.y) || api.at(x, p.y) === n);
    if (!row.length) return startMove(n);
    n.plan = { phase: 'guard' }; n.dest = [pick(row, api), p.y]; n.homeX = n.dest[0]; n.homeY = n.dest[1];
    go(n, 'vanish', 'vanish');
  }
  function target(n, mode) {
    if (mode === 'row') { // nearest panel on his side in MegaMan's row (0x80FCDDE)
      for (const x of [3, 4, 5]) if (!api.at(x, p.y) || api.at(x, p.y) === n) return [x, p.y];
      return null;
    }
    const t = [p.x + 1, p.y]; // in front of MegaMan (0x80FCD70 / 0x80FCDBA)
    if (t[0] > 5 || (api.at(...t) && api.at(...t) !== n)) return null;
    return t;
  }
  function retarget(n, mode) {
    const t = target(n, mode);
    if (!t) return false;
    n.plan.phase = 'in'; n.dest = t; go(n, 'vanish', 'vanish');
    return true;
  }
  function startSlash(n, area, damage, mode, repeats = 1) {
    n.plan = { area, damage, repeats, phase: 'in' };
    n.homeX = n.x; n.homeY = n.y;
    if (!retarget(n, mode)) { n.plan = null; return startMove(n); }
  }
}

// ======================= Cybeasts: shared pieces =======================
// Attacks run as scripts: a list of steps { n: frames, enter(), tick(t) }. The game's states that set a
// timer on an "init" frame and count it down on the next ones last timer + 1 frames; the steps below say so.
function script(e, steps) { e.script = { steps, i: 0, t: 0 }; }
function runScript(e) {
  const sc = e.script; if (!sc) return true;
  const st = sc.steps[sc.i];
  if (sc.t === 0) st.enter?.();
  st.tick?.(sc.t);
  sc.t++;
  const n = typeof st.n === 'function' ? st.n() : st.n;
  if (sc.t >= n) { sc.i++; sc.t = 0; }
  if (sc.i >= sc.steps.length) { e.script = null; return true; }
  return false;
}
const inField = ([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2;
const PX = 40, PY = 24; // panel size in px
// Panel offset lists (PanelOffsetListsPointerTable 0x19B78); dx is in front-direction units (toward MegaMan = -1 here).
const LIST = {
  0x08: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0]],
  0x0F: [[0, 0], [0, -1], [0, 1], [1, 0], [-1, 0], [1, -1], [-1, 1], [1, 1], [-1, -1]],
  0x11: [[0, 0], [0, -1], [0, 1], [1, 0], [1, -1], [1, 1]],
  0x1A: [[0, 0], [1, -1], [1, 0], [1, 1], [2, -1], [2, 0], [2, 1]],
  0x1D: [[0, 0], [1, 0], [-1, 0]],
  0x23: [0, 1, 2, 3, 4, 5].flatMap(dx => [[dx, -1], [dx, 0], [dx, 1]]),
  0x28: [[0, 0], [1, 0], [2, 0], [2, -1], [2, 1]],
  0x2E: [[0, -2], [0, -1], [0, 1], [0, 2]],
};
const region = (list, x, y, front = -1) => LIST[list].map(([dx, dy]) => [x + dx * front, y + dy]).filter(inField);
const playerPanels = s => [0, 1, 2, 3, 4, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => (s.panels?.[y]?.[x]?.side ?? (x < 3 ? 'p' : 'e')) === 'p');
const shake = s => s.effects.push({ kind: 'shake', t: 0 });
// A boss object on the field (hazard 'bx', engine stepHazards / render): drawn from a ROM sprite, hurting MegaMan on its cells.
const bx = (s, e, o) => { const h = { kind: 'bx', owner: e.id, start: s.tick, ...o }; s.hazards.push(h); return h; };
const bfx = (s, o) => s.effects.push({ kind: 'bfx', t: 0, ...o });
// t4 0x8A (0x80E9C88): rocks on MegaMan's panel (another panel of his area if he hasn't moved), one every gap + 1 frames.
const rockRain = (s, e, total, gap, lit, damage) => s.hazards.push({ kind: 'rockrain', owner: e.id, start: s.tick, until: s.tick + total, next: s.tick, gap: gap + 1, lit, damage, last: null });

// ======================= Cybeast Gregar =======================
// Decision 0x8103CD0 → 9 leap, 0xA Claw, 0xB Beast Thunder, 0xC pounce (claws, then he rolls in as a ball),
// 0xD Beast Breath (fireballs), 0xE Giga Rush. Every attack but 0xC/0xD/0xE starts with a leap to a new panel.
function gregar(e, api) {
  const P = NAVI_AI.Gregar, s = api.s, p = s.player, v = e.variant, m = e.mem, V = q => pv(q, v);
  const place = (x, y) => { e.x = x; e.y = y; e.drawX = x; e.drawY = y; e.cells = [[x, y], [x - 1, y]].filter(inField); }; // collision region 2
  const hide = () => { e.hidden = true; e.cells = []; e.highlight = null; };
  const show = () => { e.hidden = false; e.cells = [[e.x, e.y], [e.x - 1, e.y]].filter(inField); };
  if (!e.ready) { e.ready = true; place(e.x, e.y); }

  function start(state, steps) { e.state = state; e.stateT = 0; script(e, steps); }
  // Leap (0x81041B0 → 0x8104290): crouch, gone, fall from Z 150, land.
  function leap(target, air) {
    return [
      { n: P.leapCrouch.value, enter: () => setAnim(e, 'crouch') },
      { n: air + 1, enter: () => { place(...target()); hide(); } },
      { n: P.leapFall.value + 1, enter: () => { e.hidden = false; setAnim(e, 'fall'); e.z = 150; }, tick: t => { if (t) e.z -= 20; } },
    ];
  }
  const land = () => { e.z = 0; setAnim(e, 'land'); show(); shake(s); snd6(api, 0x1C8); }; // 0x81042CC
  const otherRow = () => { const c = [4, 5].flatMap(x => [0, 1, 2].filter(y => y !== e.y).map(y => [x, y])); return pick(c, api) || [e.x, e.y]; };
  if (e.script) { if (runScript(e)) { setAnim(e, 'idle'); e.state = 'idle'; e.think = 1; } return; }
  if (--e.think > 0) return;
  decide();

  function decide() {
    if (m.c4 < 2) { m.c4++; return doLeap(); }
    m.c4 = 0;
    if (m.c5 < 5) {
      m.c5++;
      if (m.c6 < 3) { m.c6++; return rnd16(api) < 8 ? doClaw() : doThunder(); }
      m.c6 = 0;
      return doBreath();
    }
    m.c5 = 0;
    if (e.hp >= e.maxHp / 2) return doPounce();
    const was = m.c7; m.c7 = was ? 0 : 1;
    return was ? doRush() : doPounce();
  }
  function doLeap() { // 9: to column 5 or 6 in another row; the landing drops rocks on MegaMan
    start('leap', [...leap(otherRow, V(P.leapAir)),
      { n: V(P.leapWait) + 1, enter: () => { land(); rockRain(s, e, 24, 12, 12, V(P.leapDamage)); } }]);
  }
  function doClaw() { // 0xA: lands in the middle, then claws 7 panels for 120 frames
    let cells;
    start('claw', [...leap(() => [4, 1], V(P.clawMark)),
      { n: P.landHold.value + 1, enter: land },
      { n: V(P.clawMark) + 1, enter: () => { setAnim(e, 'clawready'); cells = region(0x1A, e.x - 2, e.y); }, tick: t => { e.highlight = (t >> 2) & 1 ? null : [cells]; } },
      { n: P.clawHold.value + 1, enter: () => { e.highlight = null; setAnim(e, 'clawstrike'); e.counterT = 12; snd6(api, 0x191); snd6(api, 0x12B); // 0x81044C8 / 0x81044D0
        for (const c of cells) bx(s, e, { x: c[0], y: c[1], cells: [c], damage: V(P.clawDamage), hold: 'claw', fade: 4, until: s.tick + 0x78, draw: { key: 'gregarclaw', seq: 'claw', end: 'fade', flip: true, z: 2 } }); } },
      { n: P.endWait.value + 1, enter: () => setAnim(e, 'idle') }]);
  }
  function doThunder() { // 0xB: lands in MegaMan's row, charges, then a cross of lightning that paralyses
    let row, col;
    start('thunder', [...leap(() => [4, p.y], V(P.thunderMark)),
      { n: P.landHold.value + 1, enter: land },
      { n: V(P.thunderMark) + 1, enter: () => { setAnim(e, 'thundercharge'); snd6(api, 0xC6); /* 0x81046A6 */ row = region(0x08, e.x - 2, e.y); col = region(0x2E, e.x - 2, e.y); bfx(s, { key: 'gregar', seq: 'thunderglow', follow: e.id, life: V(P.thunderMark) + 1, blend: 'lighter' }); /* t4 0x74 uses OBJ palette 0x10 (not decoded): drawn additively */ },
        tick: t => { e.highlight = (t >> 2) & 1 ? null : [row, col]; } },
      { n: P.thunderHold.value + 1, enter: () => {
        e.highlight = null; setAnim(e, 'clawstrike'); e.counterT = 12; snd6(api, 0x191); snd6(api, 0x19A); // 0x8104714 / 0x810471C
        bfx(s, { key: 'gregar', seq: 'thunderbeam', follow: e.id, life: P.thunderHold.value + 1, blend: 'lighter' });
        const o = { damage: V(P.thunderDamage), opts: { paralyze: STATUS_FRAMES[0x10], element: 'elec' }, hold: 'thunder', fade: 0, until: s.tick + 0x78 };
        bx(s, e, { ...o, x: e.x - 2, y: e.y, cells: row, draw: { key: 'dollfx', seq: 'zap', dx: -80, flip: true } });
        bx(s, e, { ...o, x: e.x - 2, y: e.y, cells: col, draw: { key: 'dollfx', seq: 'column', flip: true } });
      } },
      { n: P.endWait.value + 1, enter: () => setAnim(e, 'idle') }]);
  }
  function doPounce() { // 0xC: gone, claws sweep the middle columns, then he rolls in as a ball onto MegaMan
    const home = [e.x, e.y], lit = region(0x0F, 2, 1);
    let target, row, speed = [8, 10, 10, 10][Math.min(v, 3)];
    const claws = n => { // t3 0xAB (sequence 81): up columns 4/3 from below the field, then down columns 3/2 from above
      for (const [x, y, dir] of n === 0 ? [[3, 3, -1], [2, 3, -1]] : [[2, -1, 1], [1, -1, 1]])
        bx(s, e, { x, y, vy: dir * 10 / PY, until: s.tick + 9, damage: V(P.pounceClawDamage), moving: true, draw: { key: 'gregar', seq: 'clawsweep', flip: true } });
      bfx(s, { key: 'clawfx', seq: 'gregar', x: n === 0 ? 2 : 1, y: 1, z: 16, life: 14, flip: true }); // effect 0x4C
      snd6(api, 0x1C6); // t3 0xAB 0x80DADFA
    };
    let fly;
    const flyTo = (x, z, n) => { fly = { fx: e.drawX, z0: e.z, x, z, n }; };
    start('pounce', [
      { n: P.leapCrouch.value, enter: () => setAnim(e, 'crouch') },
      { n: P.pounceGone.value + 1, enter: hide },
      { n: V(P.pounceMark) + 1, tick: t => { e.highlight = (t >> 2) & 1 ? null : [lit]; } },
      { n: 20 + 1, enter: () => { e.highlight = null; claws(0); }, tick: t => { if (t === 10) claws(1); } },
      { n: () => fly.n + 1, enter: () => { // the ball, from off the field in MegaMan's row
        row = p.y; target = [p.x, p.y]; e.hidden = false; setAnim(e, 'ball'); snd6(api, 0x1C7); // 0x8104924 e.y = row; e.drawY = row; e.drawX = 6; e.z = 64;
        flyTo(target[0], 16, Math.max(1, Math.floor((6 - target[0]) * PX / speed)));
      }, tick: t => { step(t); e.highlight = (t >> 2) & 1 ? null : [[target]]; body(); } },
      { n: P.pounceShake.value + 1, enter: () => { e.highlight = null; shake(s); } },
      { n: () => fly.n + 1, enter: () => flyTo(4, 32, Math.max(1, Math.floor(Math.abs(4 - e.drawX) * PX / speed))), tick: t => { step(t); body(); } },
      { n: P.endWait.value + 1, enter: () => { place(4, row); land(); } }]);
    function step(t) { const k = Math.min(1, (t + 1) / fly.n); e.drawX = fly.fx + (fly.x - fly.fx) * k; e.z = fly.z0 + (fly.z - fly.z0) * k; e.x = Math.round(e.drawX); e.cells = inField([e.x, e.y]) ? [[e.x, e.y]] : []; }
    function body() { if (e.cells.length) api.hitPlayerCells(e.cells, V(P.pounceBodyDamage)); }
  }
  function doBreath() { // 0xD: fireballs from his mouth onto lit panels, rows 1,2,3,3,2,1…
    const n = V(P.breathCount), rows = P.breathRows.value, steps = [{ n: P.breathReady.value + 1, enter: () => setAnim(e, 'breathready') }];
    let col = p.x, target;
    for (let i = 0; i < n; i++) {
      steps.push({ n: P.breathMark.value + 1, enter: () => {
        if (i === 0) col = p.x; else if (i % 3 === 0 && v > 0 && col !== p.x) col += Math.sign(p.x - col); // 0x8105124
        target = [col, rows[i % 6] - 1];
      }, tick: t => { e.highlight = (t >> 2) & 1 ? null : [[target]]; } });
      steps.push({ n: 1, enter: () => {
        e.highlight = null; setAnim(e, 'breathfire'); if (i === 0) e.counterT = 12; snd6(api, 0xAE); // 0x8104B74
        bfx(s, { key: 'gregar', seq: 'mouthflash', follow: e.id, life: 16 });
        const [tx, ty] = target, frames = tx !== e.x ? Math.max(1, Math.floor(Math.abs(tx - e.x) * PX / P.breathSpeed.value)) : Math.max(1, Math.floor(Math.abs(ty - e.y) * PY / P.breathSpeed.value));
        bx(s, e, { x: e.x, y: e.y, z: 90, vx: (tx - e.x) / frames, vy: (ty - e.y) / frames, vz: -90 / frames, until: s.tick + frames, land: { cells: [[tx, ty]], damage: V(P.breathDamage), fx: 'gregarblast' }, draw: { key: 'gregar', seq: 'fireball', flip: true } });
      } });
    }
    steps.push({ n: V(P.breathWait) + 1, enter: () => setAnim(e, 'breathend') });
    start('breath', steps);
  }
  function doRush() { // 0xE: roars, then charges down his row to the far side; rocks rain on MegaMan
    const home = [e.x, e.y]; let lit, n, x0;
    const speed = V(P.rushSpeed);
    start('rush', [
      { n: P.rushRoar.value + 1, enter: () => { setAnim(e, 'roar'); shake(s); snd6(api, 0x191); snd6(api, 0xE3); } }, // 0x8104C34 / 0x8104C3A
      { n: P.rushRoar.value + 1, enter: () => { setAnim(e, 'roar2'); snd6(api, 0xE3); } }, // 0x8104C5A
      { n: P.rushMark.value + 1, enter: () => { lit = region(0x08, e.x, e.y); }, tick: t => { e.highlight = (t >> 2) & 1 ? null : [lit]; } },
      { n: () => n + 1, enter: () => { e.highlight = null; setAnim(e, 'rush'); snd6(api, 0x1C7); /* 0x8104CDA */ x0 = e.drawX; n = Math.max(1, Math.floor(x0 * PX / speed)); },
        tick: t => { e.drawX = x0 - Math.min(n, t + 1) * speed / PX; e.x = Math.round(e.drawX); e.cells = region(0x1D, e.x, e.y); api.hitPlayerCells(e.cells, V(P.rushDamage)); } },
      { n: 30 + 1, enter: () => { setAnim(e, 'rushend'); e.drawX = 0; e.x = 0; e.cells = [[0, e.y]]; shake(s); snd6(api, 0xC0); // 0x8104D70
        rockRain(s, e, 0xB4, [18, 18, 12, 12][Math.min(v, 3)], [12, 12, 6, 6][Math.min(v, 3)], V(P.rushDamage)); } },
      { n: P.landHold.value + 1, enter: () => { place(...home); land(); } },
      { n: P.rushAfter.value + 1, enter: () => setAnim(e, 'idle'), tick: t => { if (t % 10 === 0) { shake(s); snd6(api, 0xE4); } } }]); // 0x8104E82
  }
}

// ======================= Cybeast Falzar =======================
// Decision 0x81054D8 → 9 move, 0xA Feather Rain, 0xB Gust, 0xC Feather Shot, 0xD Feather Storm, 0xE Drill Dive.
// He hides all 9 enemy panels and is hit on his own panel only (collision region 1).
function falzar(e, api) {
  const P = NAVI_AI.Falzar, s = api.s, p = s.player, v = e.variant, m = e.mem, V = q => pv(q, v);
  const place = (x, y) => { e.x = x; e.y = y; e.drawX = x; e.drawY = y; e.cells = [[x, y]]; };
  if (!e.ready) {
    e.ready = true; e.hover = true; place(e.x, e.y);
    for (let y = 0; y < 3; y++) for (let x = 3; x < 6; x++) if (s.panels?.[y]?.[x]) s.panels[y][x].hidden = true; // object_hidePanel
  }
  e.z = e.lift || 0; // the game's Z: 0 at rest (his sprite hangs 61 px below its origin), 64 in Rain / Storm

  function start(state, steps) { e.state = state; e.stateT = 0; script(e, steps); }
  const W = P.warp.value + 1;
  const warp = (to, lift = 0) => [ // vanish 0x15, appear 0x16 (4 frames each)
    { n: W, enter: () => { setAnim(e, 'vanish'); e.cells = []; } },
    { n: W, enter: () => { place(...to()); e.lift = lift; setAnim(e, 'appear'); } }];
  const back = home => ({ n: W, enter: () => { place(...home); e.lift = 0; setAnim(e, 'appear'); } });
  const done = wait => ({ n: wait + 1, enter: () => setAnim(e, 'idle') });
  if (e.script) { if (runScript(e)) { setAnim(e, 'idle'); e.state = 'idle'; e.think = 1; } return; }
  if (--e.think > 0) return;
  decide();

  function decide() {
    if (m.c4 < 2) { m.c4++; return doMove(); }
    m.c4 = 0;
    if (m.c5 < 2) { m.c5++; return rnd16(api) < 6 ? doShot() : doGust(); }
    m.c5 = 0;
    if (m.c6 < 2) { m.c6++; return doRain(); }
    m.c6 = 0;
    if (e.hp >= e.maxHp / 2) return doStorm();
    const was = m.c7; m.c7 = was ? 0 : 1;
    return was ? doDive() : doStorm();
  }
  function doMove() { // 9: a random panel of his columns outside his row
    const spots = () => pick([3, 4, 5].flatMap(x => [0, 1, 2].filter(y => y !== e.y).map(y => [x, y])), api) || [e.x, e.y];
    start('move', [{ n: P.moveCrouch.value + 1, enter: () => { setAnim(e, 'crouch'); snd6(api, 0x1C3); } }, ...warp(spots), done(1)]);
  }
  function doRain() { // 0xA: from the middle at Z 64, feathers fall one after another on lit panels
    const home = [e.x, e.y], n = V(P.rainCount); let target = null;
    const steps = [{ n: P.moveCrouch.value + 1, enter: () => { setAnim(e, 'crouch'); snd6(api, 0x1C3); } }, ...warp(() => [4, 1], 64),
      { n: P.charge.value + 1, enter: () => { setAnim(e, 'flap'); snd6(api, 0x193); } }];
    for (let i = 0; i < n; i++) steps.push({ n: P.rainMark.value + 1, enter: () => {
      if (i === 0) setAnim(e, 'cast');
      const here = [p.x, p.y], same = target && target[0] === here[0] && target[1] === here[1];
      target = same ? pick(playerPanels(s).filter(([x, y]) => x !== here[0] || y !== here[1]), api) || here : here; // 0x81064F4
    }, tick: t => {
      e.highlight = (t >> 2) & 1 ? null : [[target]];
      if (t === P.rainMark.value) snd6(api, 0xC4); // feather 0x80DCBDA
      if (t === P.rainMark.value) { e.highlight = null; const f = P.rainFall.value; bx(s, e, { x: target[0] + f * 12 / PX, y: target[1], z: 192, vx: -12 / PX, vz: -12, until: s.tick + f, land: { cells: [target], damage: V(P.rainDamage) }, draw: { key: 'falzarfeather', seq: 'fall', flip: true } }); } // t3 0xBC
    } });
    steps.push(back(home), done(V(P.rainWait)));
    start('rain', steps);
  }
  function doGust() { // 0xB: to the front of MegaMan's row, a gust down it
    let lit;
    const spot = () => { for (let x = 3; x <= 5; x++) if (!api.s.enemies.some(o => o !== e && o.hp > 0 && o.x === x && o.y === p.y)) return [x, p.y]; return [e.x, e.y]; }; // 0x8106460
    start('gust', [{ n: P.charge.value + 1, enter: () => { setAnim(e, 'flap'); snd6(api, 0x193); } }, ...warp(spot),
      { n: P.gustMark.value + 1, enter: () => { lit = region(0x28, e.x - 1, e.y); }, tick: t => { e.highlight = (t >> 2) & 1 ? null : [lit]; } },
      { n: P.gustHold.value + 1, enter: () => {
        e.highlight = null; setAnim(e, 'attack'); e.counterT = 6; snd6(api, 0xF3); snd6(api, 0xAD); // 0x8105DF8, gust 0x80E526C
        const x = e.x - 1, y = e.y, d = V(P.gustDamage);
        bx(s, e, { x, y, cells: [], hold: 'gust', fade: 4, until: s.tick + P.gustHold.value, draw: { key: 'falzargust', seq: 'gust', dx: -40, flip: true } });
        bx(s, e, { x, y, cells: [[x, y]].filter(inField), damage: d, until: s.tick + 0x2D });           // byte_80D56D0
        bx(s, e, { x, y, cells: [[x - 1, y]].filter(inField), damage: d, until: s.tick + 0xF });
        bx(s, e, { x, y, cells: [[x - 2, y - 1], [x - 2, y], [x - 2, y + 1]].filter(inField), damage: d, until: s.tick + 0xF }); // region 4
      }, tick: t => { if (t % 10 === 0) shake(s); } },
      done(V(P.gustWait))]);
  }
  function doShot() { // 0xC: from the middle, a feather wall in front, 8 shots down MegaMan's row
    const gap = P.shotGap.value, n = P.shotCount.value, steps = [{ n: P.charge.value + 1, enter: () => { setAnim(e, 'flap'); snd6(api, 0x193); } }, ...warp(() => [4, 1])];
    steps.push({ n: gap + 1, enter: () => { setAnim(e, 'attack'); snd6(api, 0x12B); /* 0x8105F7E */ for (const y of [0, 1, 2]) bx(s, e, { x: e.x - 1, y, cells: [], until: s.tick + gap * n, draw: { key: 'falzar', seq: 'wall', flip: true } }); } });
    for (let i = 0; i < n; i++) steps.push({ n: i < n - 1 ? gap : 1, enter: () => {
      const y = p.y, sp = P.shotSpeed.value / PX; snd6(api, 0x1C2); // t3 0xBF 0x80DD004
      bx(s, e, { x: e.x - 1, y, vx: -sp, until: s.tick + Math.ceil((e.x + 1) / sp), moving: true, once: true, damage: V(P.shotDamage), draw: { key: 'falzar', seq: 'shot', flip: true } }); // t3 0xBF
    } });
    steps.push(done(V(P.shotWait)));
    start('shot', steps);
  }
  function doStorm() { // 0xD: from (4,2) at Z 64, quick strikes on MegaMan's two back columns
    const home = [e.x, e.y], n = V(P.stormCount); let lit;
    const steps = [{ n: P.stormReady.value + 1, enter: () => { setAnim(e, 'flap'); snd6(api, 0x193); } }, ...warp(() => [3, 1], 64),
      { n: P.stormMark.value + 1, enter: () => { lit = region(0x11, 1, 1); }, tick: t => { e.highlight = (t >> 2) & 1 ? null : [lit]; } }];
    let last = null;
    for (let i = 0; i < n; i++) steps.push({ n: P.stormGap.value + 1, enter: () => {
      e.highlight = null; setAnim(e, i & 1 ? 'strike1' : 'strike2'); shake(s); snd6(api, 0x17F); // 0x80DCD84
      const back2 = [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]];
      const t = i === 0 && p.x <= 1 ? [p.x, p.y] : pick(back2.filter(c => !last || c[0] !== last[0] || c[1] !== last[1]), api); // 0x81065A8
      last = t;
      const f = P.stormFall.value;
      bx(s, e, { x: t[0] + f * 8 / PX, y: t[1], z: 48 + P.stormGap.value * 8, vx: -8 / PX, vz: -8, until: s.tick + P.stormGap.value + 1 + f, land: { cells: [t], damage: V(P.stormDamage) }, draw: { key: 'falzar', seq: 'pierce', flip: true } }); // t3 0xBD
    } });
    steps.push(back(home), done(V(P.stormWait)));
    start('storm', steps);
  }
  function doDive() { // 0xE: two drill passes across the field, each over two rows
    const home = [e.x, e.y]; let y0, lit, x0, n;
    const pass = k => [
      { n: V(P.diveMark) + 1, enter: () => {
        if (k === 0) { const r = p.y + 1; y0 = r <= 1 ? 2 : r >= 3 ? 3 : 2 + (api.rng() < 0.5 ? 0 : 1); } else y0 = y0 === 2 ? 3 : 2; // tables 0x8106764 / 0x8106770 (game rows)
        place(k === 0 ? 6 : -1, y0 - 1); e.cells = []; e.hidden = true; lit = region(0x23, 0, y0 - 1, 1);
      }, tick: t => { e.highlight = (t >> 2) & 1 ? null : [lit]; } },
      { n: () => n + 1, enter: () => {
        e.highlight = null; e.hidden = false; e.drill = true; setAnim(e, 'drill'); e.faceBack = k === 1; snd6(api, 0x1C7); // 0x8106330
        x0 = e.drawX; n = Math.floor(7 * PX / P.diveSpeed.value);
      }, tick: t => {
        e.drawX = x0 + (k === 0 ? -1 : 1) * Math.min(n, t + 1) * P.diveSpeed.value / PX; e.x = Math.round(e.drawX);
        e.cells = inField([e.x, e.y]) ? [[e.x, e.y]] : [];
        api.hitPlayerCells([[e.x, e.y], [e.x, e.y - 1]].filter(inField), V(P.diveDamage)); // region 0x18
      } }];
    start('dive', [{ n: P.charge.value + 1, enter: () => { setAnim(e, 'flap'); snd6(api, 0x193); } },
      { n: W, enter: () => { setAnim(e, 'vanish'); e.cells = []; } },
      { n: P.diveGone.value + 1, enter: () => { e.hidden = true; } },
      ...pass(0), ...pass(1),
      { n: P.diveGone.value + 1, enter: () => { e.hidden = true; e.drill = false; e.faceBack = false; e.cells = []; } },
      { n: W, enter: () => { e.hidden = false; place(...home); setAnim(e, 'appear'); } },
      done(V(P.diveWait))]);
  }
}

// ======================= Battle-start objects =======================
// Helpers the spawn hooks place when the fight begins; they act on their own clocks.
function startObjects(e, api) {
  const s = api.s, p = s.player, v = e.variant;
  if (e.family === 'EraseMan') { // type4 0x88: a dark ghost in each row of his area, which then dashes down its row
    const P = NAVI_AI.EraseMan;
    e.obj ??= { t: 40 };
    if (dazed(e)) return; // sub_80E99DC: its clock stops while EraseMan is Blind or Confused
    if (--e.obj.t > 0) return;
    e.obj.t = pv(P.portalInterval, v);
    const order = [0, 1, 2].sort(() => api.rng() - 0.5);
    let prev = null; // sub_80E9A38: a free panel of his own area in each row, never the column picked for the row above
    order.forEach((slot, y) => {
      const free = [3, 4, 5].filter(x => x !== prev && !api.at(x, y) && !s.hazards.some(h => h.kind === 'portal' && h.x0 === x && h.y === y && !h.dashing));
      const x = free.length ? free[Math.floor(api.rng() * free.length)] : prev != null && !api.at(prev, y) ? prev : null;
      prev = x;
      if (x == null) return;
      const start = s.tick + slot * P.portalStagger.value + 1;
      s.hazards.push({ kind: 'portal', x, x0: x, fx: x, y, start, dash: start + P.portalOpen.value, speed: pv(P.portalSpeed, v) / 40, damage: pv(P.portalDamage, v), owner: e.id });
    });
  }
  if (e.family === 'DiveMan') { // type3 0x36: mines surface in his own area, then shoot off down their rows as torpedoes
    const P = NAVI_AI.DiveMan;
    e.obj ??= { t: pv(P.mineInterval, v), second: false };
    if (['torpedo', 'leap', 'slam'].includes(e.state)) return;
    if (--e.obj.t > 0) return;
    if (!e.obj.second) { // sub_80CAC82: free panels of his own area (filter byte_80CAD04), one in MegaMan's row, one in another row
      const free = [3, 4, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => standable(s, x, y) && !api.at(x, y));
      const one = list => list.length ? list[Math.floor(api.rng() * list.length)] : null;
      e.obj.pair = [one(free.filter(c => c[1] === p.y)), one(free.filter(c => c[1] !== p.y))];
    }
    const c = e.obj.pair[e.obj.second ? 1 : 0];
    if (c) { const [x, y] = c; s.hazards.push({ kind: 'mine', x, y, x0: x, start: s.tick, arm: s.tick + P.mineArm.value, launch: s.tick + P.mineLaunch.value, step: pv(P.mineStep, v), damage: pv(P.mineDamage, v), owner: e.id }); }
    e.obj.second = !e.obj.second;
    e.obj.t = e.obj.second ? pv(P.mineSecond, v) : pv(P.mineInterval, v);
  }
  if (e.family === 'TomahawkMan' && !e.obj) { // type3 0x41 totem pole with the type3 0x40 eagle on it
    const P = NAVI_AI.TomahawkMan, [x, y] = P.eaglePerch.value;
    e.obj = { totem: api.addEnemy({ kind: 'coil', family: 'Totem', name: 'Totem', owner: e.id, sprite: 'totem', palette: 0, flip: true, x, y, drawX: x, drawY: y, hp: 1, maxHp: 1, airborne: true, noHp: true, anim: 'idle', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0 }) };
    e.obj.eagle = api.addEnemy({ kind: 'coil', family: 'Eagle', name: 'Eagle', owner: e.id, sprite: 'eagle', palette: 0, flip: true, noHp: true, x, y, drawX: x, drawY: y, z: 40, hp: P.eagleHp.value, maxHp: P.eagleHp.value, sturdy: true, airborne: true, anim: 'perch', animT: 0, state: 'perch', stateT: 0, flash: 0, discharge: 0, variant: v });
  }
}

// Colonel's soldier (t3 0x54, 0x80CEF0A): stands lead + 20 frames, fires 3 shots (t3 0x12 Param1 0xC, 10 frames apart)
// down its row, stands lead frames (animation 3), leaves (animation 2, 15 frames). It has HP and can be shot down.
function stepSoldier(c, api) {
  const s = api.s, p = s.player, to = (st, anim) => { c.state = st; c.stateT = 0; c.anim = anim; c.animT = 0; };
  const owner = s.enemies.find(o => o.id === c.owner);
  if (!owner || owner.hp <= 0) { c.hp = 0; c.hidden = true; return; }
  if (c.state === 'wait' && c.stateT >= c.lead + 20) { to('fire', 'fire'); c.shots = 3; c.next = 1; }
  if (c.state === 'fire' && c.stateT >= c.next) {
    c.next = c.stateT + 10;
    const hit = p.y === c.y && (c.dir > 0 ? p.x > c.x : p.x < c.x) && p.state !== 'vanish';
    if (hit) api.hitPlayerCells([[p.x, p.y]], c.damage);
    snd6(api, 0xB9); // soldier shot 0x80CEFDC
    s.effects.push({ kind: 'shot', x: hit ? p.x : (c.dir > 0 ? 5 : 0), y: c.y, t: 0, z: [8, 16, 24, 32][Math.floor(api.rng() * 4)], hit }); // Z from dword_80CEFF8
    if (--c.shots <= 0) to('after', 'air');
  }
  if (c.state === 'after' && c.stateT >= c.lead) to('leave', 'leave');
  if (c.state === 'leave' && c.stateT >= 15) { c.hp = 0; c.hidden = true; }
}

function stepEagle(c, api) {
  const P = NAVI_AI.TomahawkMan, s = api.s, p = s.player, v = c.variant, [PX, PY] = P.eaglePerch.value;
  const to = (state, anim) => { c.state = state; c.stateT = 0; c.anim = anim; c.animT = 0; };
  switch (c.state) {
    case 'perch':
      if (c.stateT >= P.eagleWait.value) { to('warn', 'flap'); c.highlight = [[[0, PY], [1, PY], [2, PY]]]; }
      return;
    case 'warn':
      if (c.stateT >= P.eagleWarn.value + P.eagleLead.value) {
        c.highlight = null; to('fly', 'swoop');
        c.fx = PX - 1; c.x = c.fx; c.drawX = c.fx; c.z = 20; c.airborne = false; c.hp = c.maxHp; c.hitDone = false;
      }
      return;
    case 'fly': {
      if (c.hp < c.maxHp) return home(); // any hit sends it back
      c.fx -= 1 / pv(P.eagleStep, v); c.drawX = c.fx; c.x = Math.round(c.fx);
      if (!c.hitDone && c.x === p.x && PY === p.y && p.state !== 'vanish') { c.hitDone = true; api.hitPlayerCells([[p.x, p.y]], pv(P.eagleDamage, v)); }
      if (c.fx < -1) home();
      return;
    }
    case 'return':
      if (c.stateT === 5) c.anim = 'perch';
      if (c.stateT >= P.eagleReturn.value) to('perch', 'perch');
      return;
  }
  function home() { c.x = PX; c.y = PY; c.drawX = PX; c.drawY = PY; c.z = 40; c.airborne = true; c.hp = c.maxHp; to('return', 'return'); }
}

const BEHAVIOUR = { HeatMan: heatman, ElecMan: elecman, SlashMan: slashman, EraseMan: eraseman, ChargeMan: chargeman, SpoutMan: spoutman, TomahawkMan: tomahawkman, TenguMan: tenguman, GroundMan: groundman, DustMan: dustman, BlastMan: blastman, DiveMan: diveman, CircusMan: circusman, JudgeMan: judgeman, ElementMan: elementman, Colonel: colonel, Bass: bass, Gregar: gregar, Falzar: falzar, ProtoMan: protoman, ...BN5_BEHAVIOUR, ...BN4_BEHAVIOUR, ...BN3_BEHAVIOUR, ...BN2_BEHAVIOUR, ...BN1_BEHAVIOUR };

export function stepNavi(e, api) {
  e.animT++; e.stateT++;
  if (e.flash) e.flash--;
  startObjects(e, api);
  if (e.state === 'glide') {
    const k = Math.min(1, e.stateT / e.glideTicks);
    e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * k; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * k;
    if (k < 1) return;
  }
  BEHAVIOUR[e.family](e, api);
}

// Coils: idle until told to discharge; removed when their ElecMan is deleted.
export function stepCoil(c, api) {
  c.animT++; c.stateT++;
  if (c.flash) c.flash--;
  if (c.stepFn) { // a BN5 / BN4 Navi's shootable attack object (src/battle/navis5.mjs)
    const owner = api.s.enemies.find(e => e.id === c.owner);
    if (!owner || owner.hp <= 0 || !c.stepFn(c)) c.hp = 0;
    return;
  }
  if (c.family === 'Eagle') stepEagle(c, api);
  if (c.family === 'Soldier') return stepSoldier(c, api);
  if (c.anim === 'appear' && c.animT > 9) { c.anim = 'idle'; c.animT = 0; }
  if (c.discharge > 0 && --c.discharge === 0) { c.anim = 'idle'; c.animT = 0; }
  const owner = api.s.enemies.find(e => e.id === c.owner);
  if (!owner || owner.hp <= 0) api.removeEnemy(c, 'explode');
}
