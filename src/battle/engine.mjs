// Deterministic fixed-tick Battle Network battle simulation (BN6 ruleset).
// No rendering, DOM or timing here: the client feeds one input object per tick.
// Input: { dir: 'up'|'down'|'left'|'right'|null, a: held bool, b: pressed bool, l: pressed bool }
import { BN4_DARK_CHIPS, KARMA_START, karmaBand, loadPet } from './karma.mjs';
import { CHIP_IMPACT, CHIP_IMPACT5, CHIP_SOUND5 } from '../../data/sounds.mjs';
import ENCOUNTERS from '../../data/bn6-encounters.mjs';
import { bustingLevel } from './busting.mjs';
import BN54 from '../../data/bn5-bn4-encounters.mjs';
import BN3E from '../../data/bn3-encounters.mjs';
import NETDATA from '../../data/cyberworld-net.mjs';
import BN2E from '../../data/bn2-encounters.mjs';
import BN1E from '../../data/bn1-encounters.mjs';
import { PROGRAM_ADVANCES, STATUS_FRAMES, val, CHIP_BEHAVIOUR, BN5_CHIP_BEHAVIOUR, CHAOS, CHAOS_BEHAVIOUR, WEAKNESS, SECONDARY, FORMS, colorForm, SWORD_WAVE, CHIP_CHARGE, FORM_CHIP_BONUS, LINK_CHIP_BONUS, LINK5_CHIP, BN4_CHIP_BEHAVIOUR, BN123_CHIP_BEHAVIOUR, SOUL_CHIP, SOUL_PASSIVE, SOUL_SWORDS, SOUL_ROW_ORDER, SOUL_BLEFT, GROUND_ROCKS, COUNTER_HIT, NAVI_FLINCH, CHIP_HIT_MOD, BEAST_BUSTER, BEAST_CLAW, BEAST_A, BEAST_LOCK, PANELS, GRAB, BUGS, EMOTION, BUBBLE, REGIONS } from '../../data/rules.mjs';
import { ALL_CHIPS, FOLDERS } from './chiplist.mjs';
import { LINK_NAVIS, linkFormOf } from '../../data/link-navis.mjs';
import { createVirus, stepVirus, virusName, PLAYABLE_FAMILIES } from './viruses.mjs';
import { setupLayers, layerInvulnerable, layerShield, layerDamage, layerHarm, layerSpill, stepLayers, layerCue, hitKinds } from './storylayers.mjs';
import { createNavi, stepNavi, stepCoil, naviVariants, PLAYABLE_NAVIS } from './navis.mjs';
// MegaMan's max HP: base (BN6 new-game 100) + the Navi Customizer's HP+ programs, × BassCross Silver's +20%; capped at 2500
// (app-made, owner, 2 Dec 2026: the HP cap the way Attack / Speed / Charge stop at 5; the game caps only base HP, at 1000).
export const HP_CAP = 2500;
export const megamanMaxHp = (navi = {}) => Math.min(HP_CAP, Math.floor(Math.max(1, val('megamanHp') + (navi.hpPlus || 0) - (navi.hpLost ?? loadPet().hpLost)) * (100 + (navi.hpPct || 0)) / 100)); // hpLost: dark power (src/battle/karma.mjs)
import { createPanels, stepPanels, panelHit, standable, sideAt, crackPanel, breakPanel, setPanel, panelType, panelAt, FIELDS, magnetDirs } from './panels.mjs';
import { bn4Attack } from './chips4.mjs';
import { setupStoryMode, stepStoryFoe, storyModeEnd, foresee } from './storymodes.mjs';
import { oldAttack } from './chips123.mjs';
import { oldNaviScripts } from './navichips12.mjs';
import { ARM12, spark2 } from './look12.mjs';
export { FIELDS };
export { hitEnemy as hitEnemyForTest }; // tests only

// ROM chip data by name; the default folder is the game's starting folder (FolderTable entry 0).
export const CHIP_DATA = {};
for (const c of ALL_CHIPS) if (c.name && !CHIP_DATA[c.name]) CHIP_DATA[c.name] = c; // BN5 PAs too (formed in the custom screen; chiplist keeps them out of folders) // BN6, then BN5's own chips (src/battle/chiplist.mjs)
export const DEFAULT_FOLDER = FOLDERS[0].map(([id, code]) => [ALL_CHIPS[id].name, code]);
const RECOV_HEAL = [10, 30, 50, 80, 120, 150, 200, 300, 1000]; // byte_80EC870 by subfamily
export const chipBehaviour = name => CHIP_BEHAVIOUR[name] || BN5_CHIP_BEHAVIOUR[name] || BN4_CHIP_BEHAVIOUR[name] || BN123_CHIP_BEHAVIOUR[name] || (name?.[0] === '#' ? FORMS.value[name.slice(1)]?.shot?.def : null) || (/^Recov\d+$/.test(name) ? { ...CHIP_BEHAVIOUR.Recov, heal: RECOV_HEAL[CHIP_DATA[name]?.subfamily ?? 0] } : null);
export { PLAYABLE_FAMILIES, virusName, PLAYABLE_NAVIS, naviVariants };

// Single CPU Navi battle (Navi starts on the middle panel of the enemy area).
export const naviBattle = (navi, variant) => [['navi:' + navi, variant]];

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const SLOTS = [[4, 1], [5, 0], [5, 2], [3, 1], [4, 0], [4, 2]];

// A formation is a list of [family, variant] pairs (up to 3 for now).
export function formation(family, variant, count) {
  return Array.from({ length: count }, () => [family, variant]);
}

function rng(state) {
  let t = (state.seed = (state.seed + 0x6D2B79F5) >>> 0);
  t = Math.imul(t ^ t >>> 15, t | 1);
  t ^= t + Math.imul(t ^ t >>> 7, t | 61);
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}

// Survival (owner, 1 Dec 2026): five waves of the game's own random virus encounters (data/bn6-encounters.mjs, BN6's
// formations and panels), then a Navi boss; after each boss MegaMan heals half his max HP, the folder reloads and the next
// round is tougher. Owner, 2 Dec 2026: the rounds follow the game's areas — round r draws the encounters of story stage r
// (Central Area, Seaside, Green, Sky / ACDC, Undernet / Underground, Expo, Graveyard, then the post-game rare encounters);
// within a round the four virus waves rise through that stage's encounters, ranked by the average of their place in the game
// (area and map order) and their total virus HP, easiest quarter first (app-made); the fifth wave is the boss. The boss is a random Navi whose version
// rises with the rounds. Past the last stage the app adds 10% HP a round (app-made; the game has nothing tougher).
export const SURVIVAL = { waves: 4, topRound: ENCOUNTERS.stages.length - 1, hpStep: 0.1 }; // owner, 14 Dec 2026: 4 virus waves, a boss Navi every 5th; HP back from the reward screen after each boss
export const SURVIVAL_STAGES = ENCOUNTERS.stages;
// Owner, 2 Dec 2026 (Survival follow-ups): BN5's and BN4's encounters (data/bn5-bn4-encounters.mjs) and BN6's small computers
// and homepages join the stages. Their areas aren't named here, so each map goes to the story stage (1–7) whose BN6
// encounters' median total HP is closest to its own (app-made placement); a wave picks one of the games that has
// encounters in its quarter, at even odds, then an encounter of it.
const encHp = E => E.enemies.reduce((a, [f, v]) => a + createVirus(f, v, 4, 1, 0).maxHp, 0);
const median = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
const ENC_STAGE = ENCOUNTERS.stages.map(() => []);
const ok = E => E.enemies.every(([f]) => PLAYABLE_FAMILIES.includes(f));
ENCOUNTERS.encounters.forEach((E, i) => { if (ok(E) && E.stage != null) ENC_STAGE[E.stage].push({ ...E, game: 'bn6', order: i, hp: encHp(E) }); });
{
  const story = ENC_STAGE.slice(0, -1).map(T => median(T.map(E => E.hp))), byArea = new Map();
  ENCOUNTERS.encounters.forEach((E, i) => { if (ok(E) && E.stage == null) (byArea.get(E.area) || byArea.set(E.area, []).get(E.area)).push({ ...E, game: 'bn6', order: i }); });
  BN54.encounters.forEach((E, i) => { if (ok(E)) (byArea.get(E.area) || byArea.set(E.area, []).get(E.area)).push({ ...E, game: E.area.slice(0, 3).toLowerCase(), order: i }); });
  for (const L of [BN3E, BN2E, BN1E]) L.encounters.forEach((E, i) => { if (ok(E)) (byArea.get(E.area) || byArea.set(E.area, []).get(E.area)).push({ ...E, game: E.area.slice(0, 3).toLowerCase(), order: i }); }); // owner, 14 Dec 2026: every game's viruses
  for (const list of byArea.values()) {
    for (const E of list) E.hp = encHp(E);
    const m = median(list.map(E => E.hp)); let best = 0;
    story.forEach((v, k) => { if (Math.abs(v - m) < Math.abs(story[best] - m)) best = k; });
    for (const E of list) ENC_STAGE[best].push({ ...E, stage: best });
  }
}
for (const T of ENC_STAGE) { // rank: place in its own game (percentile) + total HP (percentile)
  const n = T.length, per = {}; for (const E of T) (per[E.game] ||= []).push(E);
  const place = new Map(); for (const L of Object.values(per)) L.sort((a, b) => a.order - b.order).forEach((E, i) => place.set(E, i / L.length));
  const hp = new Map(T.slice().sort((a, b) => a.hp - b.hp || a.order - b.order).map((E, i) => [E, i / n]));
  T.sort((a, b) => (place.get(a) + hp.get(a)) - (place.get(b) + hp.get(b)) || a.order - b.order);
}
export const SURVIVAL_POOLS = ENC_STAGE; // for tests and the notes
// Survival's bosses (owner, 14 Dec 2026). Each game's boss Navis in story order (chapter bosses with the ones met along the
// way, then its side bosses), named as the app has them, so a Navi from several games sits in each of their lists and is
// fought once. The order is the games' story as published (chapter lists: therockmanexezone.com, strategywiki.org), not
// read from the ROMs; BN4's tournaments draw from pools, so its list is by tournament tier.
// Pass 1: boss k is a random pick among the k-th Navis of the six lists not fought yet, slot by slot to the longest list.
// Pass 2: the Navis still unfought, earliest slot first, random within a slot. Then BN4's HeelNavi and HeelNaviX, the
// six games' final bosses in order, and the post-game Bass and Serenade. Each later tier runs the whole order again with
// the next version (V2, V3, then SP / EX / Ω …), skipping a Navi without it; past the last tier it repeats with +10% HP.
export const BOSS_STORY = {
  bn1: ['GutsMan', 'FireMan', 'NumberMan', 'StoneMan', 'IceMan', 'ColorMan', 'ElecMan', 'BombMan', 'MagicMan', 'WoodMan', 'SkullMan', 'SharkMan', 'ProtoMan'],
  bn2: ['GutsMan', 'AirMan', 'QuickMan', 'CutMan', 'ShadowMan', 'KnightMan', 'MagnetMan', 'FreezeMan', 'GateMan', 'SnakeMan', 'PharaohMan', 'NapalmMan', 'PlanetMan', 'ProtoMan'],
  bn3: ['FlashMan', 'BeastMan', 'BubbleMan', 'DesertMan', 'PlantMan', 'FlameMan', 'DrillMan', 'KingMan', 'MistMan', 'BowlMan', 'Punk', 'DarkMan', 'JapanMan', 'ProtoMan'],
  bn4: ['GutsMan', 'Roll', 'FireMan', 'AquaMan', 'WoodMan', 'WindMan', 'ThunderMan', 'TopMan', 'BurnerMan', 'ColdMan', 'SparkMan', 'MetalMan', 'JunkMan', 'KendoMan', 'VideoMan', 'LaserMan'],
  bn5: ['GyroMan', 'ToadMan', 'BlizzardMan', 'SearchMan', 'ShadowMan', 'ShadeMan', 'NapalmMan', 'NumberMan', 'CloudMan', 'MagnetMan', 'KnightMan', 'Meddy', 'CosmoMan', 'TomahawkMan', 'LarkMan', 'GridMan', 'Colonel', 'ProtoMan'],
  bn6: ['HeatMan', 'ElecMan', 'BlastMan', 'SpoutMan', 'SlashMan', 'DiveMan', 'TomahawkMan', 'EraseMan', 'CircusMan', 'ChargeMan', 'JudgeMan', 'TenguMan', 'GroundMan', 'DustMan', 'ElementMan', 'Colonel', 'ProtoMan'],
};
export const BOSS_BEFORE_FINALS = ['NormalNavi', 'HeelNavi', 'HeelNaviX']; // BN4's NormalNavi (0.448.0) with the other generic Navis, before the finals
export const BOSS_FINALS = ['LifeVirus', 'Gospel', 'Alpha', 'Duo', 'NebulaGrey', 'Gregar', 'Falzar'];
export const BOSS_POSTGAME = ['Bass', 'Serenade'];
const tierCount = n => naviVariants(n).length;
export const BOSS_TIERS = Math.max(...PLAYABLE_NAVIS.map(tierCount));
export function survivalBossPlan(tier, rnd) {
  const has = n => PLAYABLE_NAVIS.includes(n) && naviVariants(n).some(v => v.index === tier);
  const lists = Object.values(BOSS_STORY), used = new Set(), plan = [], len = Math.max(...lists.map(L => L.length));
  const pickOne = a => a[Math.floor(rnd() * a.length)];
  for (let k = 0; k < len; k++) { // pass 1: one Navi from slot k
    const c = [...new Set(lists.map(L => L[k]).filter(n => n && !used.has(n) && has(n)))];
    if (c.length) { const n = pickOne(c); used.add(n); plan.push(n); }
  }
  for (let k = 0; k < len; k++) { // pass 2: the rest, slot by slot
    const c = [...new Set(lists.map(L => L[k]).filter(n => n && !used.has(n) && has(n)))];
    while (c.length) { const n = c.splice(Math.floor(rnd() * c.length), 1)[0]; used.add(n); plan.push(n); }
  }
  for (const n of [...BOSS_BEFORE_FINALS, ...BOSS_FINALS, ...BOSS_POSTGAME]) if (has(n) && !used.has(n)) { used.add(n); plan.push(n); }
  return plan.map(name => ({ name, index: tier }));
}
// Viruses follow the bosses (owner): wave k of the run draws from the story stage matching how far the current tier's boss
// order has got (early → mid → late), and each tier raises every virus that many versions (BN4 / BN5 families step by 2
// past their EX entries), up to the family's last.
function survivalPlan(s) {
  while (!s.bossPlan || s.bossAt >= s.bossPlan.length) {
    const t = s.bossPlan ? s.bossTier + 1 : 0, last = t >= BOSS_TIERS;
    s.bossTier = last ? BOSS_TIERS - 1 : t; s.bossLoop = last ? (s.bossLoop || 0) + 1 : 0;
    s.bossPlan = survivalBossPlan(s.bossTier, () => rng(s)); s.bossAt = 0;
  }
  return s.bossPlan;
}
const upgrade = (f, v, tier) => {
  if (!tier) return v;
  let n = 0; for (;;) { try { virusName(f, n); n++; } catch { break; } }
  const step = n > 1 && /EX$/.test(virusName(f, 1)) ? 2 : 1; // BN4 / BN5: V1, V1 EX, V2, V2 EX …
  return Math.min(n - 1, v + step * tier);
};
// The name Survival shows for a wave (top right): BN6 encounters carry theirs; the other games' lists name their maps by
// [group, map], so the first one with a name on the merged net (data/cyberworld-net.mjs, each game's own area names) is
// used, and a story computer or homepage the net doesn't place reads like the net's own unnamed ones ("BN3 Comp 84-1").
export function survivalAreaName(E) {
  if (!E?.maps) return E?.area ?? null;
  const g = E.game || E.area.slice(0, 3).toLowerCase(), N = NETDATA.names[g] || {};
  for (const [gr, mp] of E.maps) if (N[gr]?.[mp]) return N[gr][mp];
  const [gr, mp] = E.maps[0]; return `${g.toUpperCase()} ${gr >= 0x90 ? 'Net' : 'Comp'} ${gr.toString(16).toUpperCase()}-${mp + 1}`;
}
export const survivalBoss = wave => wave % (SURVIVAL.waves + 1) === 0;
export const survivalStage = s => { const P = survivalPlan(s); return Math.min(SURVIVAL.topRound, Math.floor((SURVIVAL.topRound + 1) * s.bossAt / P.length)); }; // the story stage the viruses come from
export function survivalWave(s) {
  const P = survivalPlan(s), tier = s.bossTier, bonus = 1 + SURVIVAL.hpStep * (s.bossLoop || 0);
  if (survivalBoss(s.wave)) { const B = P[s.bossAt]; s.lastBoss = B.name; return { list: [['navi:' + B.name, B.index]], bonus }; }
  // The stage's encounters (ranked easiest first) are shared out among the boss rounds that fall in it, so each round's
  // four waves climb a little past the last round's; wave k takes the k-th quarter of its round's share.
  const r = survivalStage(s), S = SURVIVAL.topRound + 1, first = Math.ceil(r * P.length / S), end = Math.max(first + 1, Math.ceil((r + 1) * P.length / S));
  const all0 = ENC_STAGE[r], c = end - first, j = Math.min(c - 1, s.bossAt - first);
  const all = all0.slice(Math.floor(j * all0.length / c), Math.max(Math.floor(j * all0.length / c) + SURVIVAL.waves, Math.floor((j + 1) * all0.length / c))), k = (s.wave - 1) % (SURVIVAL.waves + 1);
  let tier4 = all.slice(Math.floor(k * all.length / SURVIVAL.waves), Math.max(Math.floor(k * all.length / SURVIVAL.waves) + 1, Math.floor((k + 1) * all.length / SURVIVAL.waves))); // this wave's quarter
  if (s.navi?.sneakRun) { const strong = tier4.filter(E => E.enemies.some(e => e[1] > 0)); if (strong.length) tier4 = strong; } // SneakRun: no base-version-only encounters
  const want = BODY_ELEMENT[s.navi?.body];
  const elem = want && rng(s) < 0.5 ? tier4.filter(E => E.enemies.some(([f]) => FAMILY_ELEMENT[f] === want)) : [];
  let from = elem.length ? elem : tier4;
  const games = [...new Set(from.map(E => E.game))], g = games[Math.floor(rng(s) * games.length)]; from = from.filter(E => E.game === g); // even odds per game
  const E = from[Math.floor(rng(s) * from.length)];
  return { list: E.enemies.map(([f, v, x, y]) => [f, f.startsWith('navi:') ? v : upgrade(f, v, tier), x - 1, y - 1]), bonus, at: E.at, area: survivalAreaName(E), objects: E.objects };
}
function spawnSurvival(s) {
  // Each game encounter is a new battle, so the area starts as the game's (MegaMan columns 0–2, enemies 3–5): stolen panels go
  // back before the next wave spawns, and MegaMan steps back onto his side if he stood on a taken panel.
  if (s.panels) {
    for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) { const c = s.panels[y][x]; c.side = x < 3 ? 'p' : 'e'; c.stolenT = 0; }
    const p = s.player; if (p && p.x > 2) { p.x = 2; if (p.drawX !== undefined) p.drawX = p.x; }
  }
  s.tally = null; // each wave is its own battle for the busting level
  const W = survivalWave(s); s.encounter = W.at ?? null; s.area = W.area ?? null; spawn(s, W.list); placeEncounterObjects(s, W.objects);
  if (W.bonus > 1) for (const e of s.enemies) { e.maxHp = Math.round(e.maxHp * W.bonus); e.hp = e.maxHp; }
}

// The field objects a BN6 random encounter sets up (data/bn6-encounters.mjs `objects`, off_80073A0): a rock (t3 0x6E, sprite
// 0x10/0x08, 200 HP), a RockCube (t3 0x59, 200 HP) or a MetalCube (t3 0x98: the cube sheet's animation 3, 100 HP — it takes any
// hit here, where the game wants a breaking one). They stay until broken; the last wave's go when the next spawns.
// BN5 / BN4 (data/bn5-bn4-encounters.mjs, owner 14 Dec 2026): BN5 setup type 3 (0x80068A0) and BN4 type 3 (0x8006880) are
// the same rock with 100 HP (r6 = 0x64); BN4 type 5 a MetalGear (0x80068C0 → t3 0x76 variant 0, damage 0x14), BN4 type 6 a
// wind (0x80068DE → t4 0x41) — [kind, column, row, HP] / ['metalgear', column, row] / ['wind', mode, side].
export function placeEncounterObjects(s, objects = []) {
  s.enemies = s.enemies.filter(o => !o.encounterObj); s.hazards = (s.hazards || []).filter(h => !h.encounterObj);
  for (const [kind, gx, gy, hp] of objects || []) {
    if (kind === 'wind') { encounterWind(s, gx, gy); continue; }
    const x = gx - 1, y = gy - 1; if (x < 0 || x > 5 || y < 0 || y > 2 || at(s, x, y) || (s.player.x === x && s.player.y === y)) continue;
    if (kind === 'metalgear') { encounterGear(s, x, y); continue; }
    const look = { rock: ['fieldrock', 'rock', 200], rockcube: ['cubefx', 'rock', 200], metalcube: ['cubefx', 'metal', 100] }[kind]; if (!look) continue;
    const H = hp ?? look[2];
    s.enemies.push({ id: s.nextId++, kind: 'coil', family: 'Cube', name: kind, owner: 'player', encounterObj: true, sprite: look[0], palette: 0, flip: false, x, y, drawX: x, drawY: y, hp: H, maxHp: H, noHp: true, anim: look[1], animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, life: Infinity, damage: 0, element: 'none', z: 0, cycle: 0 });
  }
}
// BN4 t3 0x76 variant 0 (0x80DBD94): its side comes from its panel (flag 0x20) and its alliance is the other one, so it hurts
// whoever's area it rolls in; 50 HP, 0x708 frames; it rolls 0.5 px a frame toward the back of that area ([0x40] = ±0x8000),
// turning at the area's edge like MetlGer's, and hits for 0x14 each time it rolls onto someone.
function encounterGear(s, x, y) {
  const area = sideAt(s, x, y), D = 0x14; let fx = x, vx = (area === 'e' ? 1 : -1) * 0.5 / 40; const touching = new Set();
  if (area === 'p') { // an enemy-side object on MegaMan's area: his attacks can break it
    const g = { id: s.nextId++, kind: 'coil', family: 'MetalGear', name: 'MetalGear', owner: 'player', encounterObj: true, sprite: 'bn4metalgear', palette: 0, flip: false, x, y, drawX: x, drawY: y, hp: 50, maxHp: 50, noHp: true, anim: 'roll', animT: 0, state: 'idle', stateT: 0, flash: 0, life: 0x708, damage: 0, element: 'none', z: 0 };
    s.enemies.push(g);
    s.hazards.push({ kind: 'fn', owner: 'enemy', t: 0, encounterObj: true, step: h => {
      if (g.hp <= 0 || h.t >= 0x708) { g.hp = 0; return false; }
      const nx = fx + vx, c = Math.round(nx + Math.sign(vx) * 0.5), gc = Math.round(fx);
      if (c !== gc && (c < 0 || c > 5 || sideAt(s, c, y) !== area || !standable(s, c, y))) vx = -vx; else fx = nx;
      g.drawX = fx; g.x = Math.round(fx); const p = s.player, on = p.x === g.x && p.y === y;
      if (on && !touching.has(p)) hitPlayer(s, D, { element: 'none' });
      if (on) touching.add(p); else touching.delete(p);
      return true;
    } });
    return;
  }
  const f = { kind: 'bfx', key: 'bn4metalgear', seq: 'roll', x, y, z: 0, t: 0, life: 0x708 }; s.effects.push(f);
  s.hazards.push({ kind: 'fn', owner: 'player', t: 0, encounterObj: true, fieldObj: { hp: 50, x, y }, step: h => { // as MetlGer's gear
    if (h.t >= 0x708 || h.fieldObj.hp <= 0) { f.life = f.t; return false; }
    const nx = fx + vx, c = Math.round(nx + Math.sign(vx) * 0.5), gc = Math.round(fx);
    if (c !== gc && (c < 0 || c > 5 || sideAt(s, c, y) !== area || !standable(s, c, y))) vx = -vx; else fx = nx;
    f.x = fx; const cx = Math.round(fx); h.fieldObj.x = cx;
    for (const e of s.enemies) if (e.owner !== 'player' && e.hp > 0) {
      const on = e.x === cx && e.y === y;
      if (on && !touching.has(e)) hitEnemy(s, e, D, { element: 'none' });
      if (on) touching.add(e); else touching.delete(e);
    }
    return true;
  } });
}
// BN4 t4 0x41 from an encounter (0x80E6932: mode = record byte 0, alliance = byte 1): every 13 frames (12-frame wait
// 0x80E68D0) a gust t3 0x49 on the other side's front panel of the next row (middle → top → bottom), 10 px a frame toward
// that area's back (mode 0, Wind) or from one panel further back toward its front (mode 1, Fan); whoever it meets slides as
// far as they can. Byte 6 = 1 makes it wait while that side has a registered wind (WindMan's, 0x80E69C6) — never in an
// encounter.
function encounterWind(s, mode, side) {
  const target = side ? 'p' : 'e', row = { r: 3 }, inward = target === 'p' ? -1 : 1, dir = mode ? -inward : inward;
  s.hazards.push({ kind: 'fn', owner: side ? 'enemy' : 'player', t: 0, encounterObj: true, step: (h, spawn) => {
    if (h.t % 13) return true;
    row.r = row.r <= 1 ? 3 : row.r - 1; const y = row.r - 1;
    let x = target === 'p' ? 5 : 0; while (x >= 0 && x <= 5 && sideAt(s, x, y) !== target) x += inward; // the front panel of that area (scanning from the far edge)
    if (x < 0 || x > 5) return true;
    if (mode && sideAt(s, x + inward, y) === target) x += inward; // Fan: one panel further back
    let fx = x, hit = new Set();
    spawn({ step: g => {
      const c = Math.round(fx); if (c < 0 || c > 5 || sideAt(s, c, y) !== target) return false;
      const p = s.player;
      if (target === 'p' && p.x === c && p.y === y && !hit.has(p) && p.state !== 'vanish' && !s.navi?.superArmor) { hit.add(p); while (p.x + dir >= 0 && p.x + dir <= 5 && sideAt(s, p.x + dir, p.y) === 'p' && standable(s, p.x + dir, p.y) && !at(s, p.x + dir, p.y)) p.x += dir; }
      if (target === 'e') for (const e of s.enemies) if (e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil' && e.x === c && e.y === y && !hit.has(e)) {
        hit.add(e); while (e.x + dir >= 0 && e.x + dir <= 5 && sideAt(s, e.x + dir, y) === 'e' && standable(s, e.x + dir, y) && !at(s, e.x + dir, y)) { e.x += dir; e.drawX = e.x; }
      }
      g.draw = { key: 'bn4gust', seq: 'gust', x: fx, y, z: 0, flip: dir < 0, pal: mode * 2 };
      fx += dir * 10 / 40; return true;
    } });
    return true;
  } });
}

// Navi Customizer results (src/battle/navicust.mjs stats): HP+, Attack / Speed / Charge levels, Custom, SuperArmor,
// UnderShirt. Charge times powerAttackChargeTimes_8020404 row 1; buster wait byte_80209CC [Speed][panels to target].
export const CHARGE_TIMES = [100, 90, 80, 70, 60];
const BUSTER_WAIT = [[4, 8, 12, 16, 20, 24], [3, 7, 10, 14, 17, 20], [3, 6, 9, 12, 15, 17], [2, 4, 6, 8, 10, 12], [2, 3, 4, 5, 6, 7]];
const NO_NAVI = { hpPlus: 0, attack: 0, speed: 0, charge: 0, custom: 5, flags: new Set() };

export function createBattle({ mode = 'virus', enemies = formation('Mettaur', 0, 1), seed = 1, folder = DEFAULT_FOLDER, regular = null, tag = null, field = 'normal', intro = false, navi = NO_NAVI, rules = null } = {}) {
  const s = {
    intro, banner: null,
    tick: 0, seed: seed >>> 0, mode, wave: 1, round: 0, deleted: 0,
    phase: 'custom', phaseT: 0, gauge: 0, events: [],
    player: {
      x: 1, y: 1, hp: megamanMaxHp(navi), maxHp: megamanMaxHp(navi), // hpPct: Silver BassCross +20% (after the programs); at most HP_CAP
      state: 'idle', stateT: 0, anim: 'idle', animT: 0, dest: null,
      holdT: 0, charge: 0, prevA: false, invuln: 0, chip: null,
    },
    enemies: [], hazards: [], effects: [], nextId: 1, turns: {},
    folder: [...folder, ...(navi.special && CHIP_DATA[navi.special] ? [[navi.special, CHIP_DATA[navi.special].codes[0] || '*']] : [])] // a Link Navi's special chip part: a 0 MB bonus chip (a 31st; owner, 5 Dec 2026)
      .map(([name, code], i) => ({ id: i, chip: CHIP_DATA[name]?.id ?? 0, name, code })),
    draw: [], hand: [], picked: [], queue: [], busterUp: 0,
    form: FORMS.value[navi.cross] || colorForm(navi.cross) || null, // the Cross part on the command line: element, weakness, buster bonus (sub_801086C, sub_801265A); Normal Navi: its colour program (app)
    playerNavi: navi.player || 'megaman', // MegaMan, Normal Navi (owner, 3 Dec 2026) or a BN6 Link Navi (owner, 5 Dec 2026)
    link: LINK_NAVIS.value.find(L => L.name === navi.player) || null, // a Link Navi: its own sprite and B power attack (data/link-navis.mjs); MegaMan's baseline otherwise (owner)
    navi: { attack: navi.attack || 0, speed: navi.speed || 0, charge: navi.charge || 0, weapLv: navi.weapLv || 1, custom: navi.custom ?? 5, chargeDamage: navi.chargeDamage || 0, bLeft: navi.bLeft || null, body: navi.body || null, patch: navi.patch || {},
      ...Object.fromEntries(['superArmor', 'underShirt', 'firstBarrier', 'floatShoes', 'airShoes', 'chipShuffle', 'numberOpen', 'sneakRun', 'autoHeal', 'darkLicense', 'breakBuster', 'breakCharge', 'shadowShoes', 'fastGauge'].map(f => [f, !!navi.flags?.has(f)])) },
  };
  s.emotion = { mood: 0x80, anger: 0, tired: 0, held: 0, pending: false, bugT: 0 }; // base MegaMan starts Normal
  const SP = s.form?.soul ? SOUL_PASSIVE.value[s.form.name] : null; // BN5 per-Soul setup, 0x8011B92 (table 0x8011BAC by TF)
  if (SP?.floatShoes) s.navi.floatShoes = true; if (SP?.airShoes) s.navi.airShoes = true;
  s.bugs = (navi.bugs || []).slice(0, 16); // NaviCust bug levels by type (0 = none); BugStop already zeroed them
  if (bug(s, 9)) s.hpBug = { level: bug(s, 9), t: 0 }; // HP bug: stat 0x18 starts at the level
  const startBug = bug(s, 0xB) ? 0 : bug(s, 0xC) ? 1 : -1; // colour bugs: a random status at the start (sub_8013E58)
  if (startBug >= 0) {
    const kind = BUGS.startStatus.value[Math.floor(rng(s) * 4)], T = BUGS.startStatusFrames.value[startBug], p = s.player;
    if (kind === 'invisible') p.invis = T; else if (kind === 'invulnerable') p.invuln = T; else if (kind === 'blind') p.blind = T; else p.confused = T;
    s.startBug = kind;
  }
  if (s.navi.firstBarrier) s.player.barrier = val('firstBarrierHp'); // FstBarr: "Start with Barrier" (loc_80138D2 → sub_80E0D98)
  const PT = s.navi.patch; // Patch Card parts (src/battle/navicust.mjs PATCH_PARTS)
  if (PT.startChip) { const d = chipBehaviour(PT.startChip); if (d?.kind === 'barrier') { const p = s.player; p.barrier = d.hp; p.barrierMin = d.min || 0; p.barrierTime = d.time || 0; p.barrierWrap = d.wrap || 0; p.wrapT = 0; } }
  if (PT.startSynchro) s.emotion.mood = 0xFF; // FstSynch: Full Synchro from the start (BN4 card 045)
  const SA = s.form?.style?.ability; // BN3 style abilities at the start (data/rules.mjs STYLE_ABILITY)
  if (SA?.barrier) { const d = chipBehaviour('Barrier'); s.player.barrier = SA.barrier; s.player.barrierMin = d?.min || 0; s.player.barrierTime = d?.time || 0; } // Shield Style: the Barrier chip's 10 HP
  if (SA?.bug) { // Bug Style (0x8007558): one bad bug and two different good ones, drawn each battle
    const B = SA.bug, r16 = () => Math.floor(rng(s) * 16), bad = B.bad[r16()], g1 = B.good[r16()], rest = B.good.filter(g => g !== g1), g2 = rest[Math.floor(rng(s) * rest.length)];
    s.styleBug = { bad, good: [g1, g2] };
    if (bad === 0) s.styleBug.jam = B.jam; else if (bad === 1) s.styleBug.drift = rng(s) < 0.5 ? 'up' : 'down'; else s.styleBug.drain = B.drain;
    for (const g of [g1, g2]) {
      if (g === 0) { s.navi.attack = 4; s.navi.speed = 4; s.navi.charge = 4; }
      else if (g === 1) s.player.invis = B.invis;
      else if (g === 2) { s.player.barrier = B.barrier; s.player.barrierMin = 0; s.player.barrierTime = 0; }
      else s.navi.custom = B.custom;
    }
  }
  s.chargeTime = CHARGE_TIMES[s.navi.charge];
  if (s.link && s.form && linkFormOf(s.link.name, s.form.name)?.worn) { s.link = { ...s.link, wornForm: true }; } // Bass keeps the Falzar Beast Out (F54, owner, 20 Dec 2026) and the BassCrosses (owner, 26 Dec 2026) — the form's kit (buster, charge shot and time, claw) replaces his own while equipped
  else if (s.link) { if (s.form?.name === 'HubStyle') s.link = { ...s.link, hub: true }; // Bass's HubStyle (owner, 26 Dec 2026): its abilities are in his stats and the start Barrier above; he keeps his own charge shot and sprite, in its colours
    s.form = null; s.chargeTime = s.link.bAttack.mega || !s.link.bAttack.charge ? CHARGE_TIMES[s.navi.charge] : s.link.bAttack.charge[s.navi.charge]; } // BN4.5 StarMan: MegaMan's own charge shot (power attack 0x01) // a Link Navi: no forms; its B power attack's charge time (powerAttackChargeTimes_8020404[BPwrAtk × 5 + Charge])
  if (s.form?.shot?.def) { // the form's charge shot (sub_800FEEC → B power attack) and its charge time (powerAttackChargeTimes_8020404)
    s.chargeTime = s.form.shot.times[s.navi.charge];
    s.formShot = true;
  }
  if (navi.chaos && s.form?.soul?.game === 'bn5' && CHAOS.value.souls[s.form.name]) { // Chaos Unison (AIData +0x12): the charge shot becomes the Chaos charge
    s.chaos = { chip: CHAOS.value.souls[s.form.name], uses: 0 }; // kept for the whole battle (owner rule, as the Beast forms)
    s.chargeTime = chaosChargeTime(s);
  }
  s.panels = createPanels(field, () => rng(s));
  if (navi.setPanel) for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) // BN3 Set* programs (0x8006C62 → 0x8006CC2 → 0x800B7AA): every normal panel
    if ((navi.setPanel !== 'holy' || sideAt(s, x, y) === 'p') && panelType(s, x, y) === 'normal') setPanel(s, x, y, navi.setPanel); // of the field; SetHoly (high nibble 1): MegaMan's area only
  if (SP?.grassPanels) for (const [x, y] of SP.grassPanels) setPanel(s, x, y, 'grass'); // BN4 FireSoul: t4 0x12 (0x80E3552) turns the middle row and 4 more panels to grass (type 6; at once here, 10 frames in the game)
  // Story battle rules (src/story, owner 15 Dec 2026; app-made, a story encounter's own setting, off for every other battle):
  // noChips — nothing is drawn from the folder, the hand stays empty and no chip can be used (chips, PAs, Patch Card B+Left
  // chips, specials); noCustom — the battle starts without the Custom Screen and the gauge never fills or reopens it.
  s.noChips = !!rules?.noChips; s.noCustom = !!rules?.noCustom;
  // stopOn 'exchange' (Story Mode, app-made): the battle stops at the first completed exchange — MegaMan's first damaging hit, or
  // an enemy's first attack finishing, hit or dodged — and neither side can be deleted (lethal hits leave 1 HP).
  // stopOn 'counter': the first damaging hit by the player's side starts the enemies' counter; the battle stops when that
  // counter attack finishes (hit or dodged). From that first hit neither side can be deleted until then; before it, the player
  // can be deleted (a normal loss).
  if (rules?.stopOn === 'exchange' || rules?.stopOn === 'counter') s.stopOn = rules.stopOn;
  // endAfter (Story Mode, app-made): a scripted result after so many battle frames — { frames, result: win | lose | interrupt }.
  if (rules?.endAfter) s.endAfter = { frames: rules.endAfter.frames | 0, result: rules.endAfter.result || 'interrupt', t: 0 };
  // cues (Story Mode, app-made, engine 1.5): mid-battle moments, each once — `when` { frames | enemyHp | playerHp | deleted }
  // (HP as a number or "50%"; deleted = enemies deleted so far); the battle pauses for `pages` of dialogue (A turns them),
  // then a partner's `assist` (a Navi chip used on the player's side, outside the hand) and/or `end` (a scripted result).
  if (rules?.cues?.length) { s.cues = rules.cues.map(c => ({ ...c, fired: false })); s.cueT = 0; }
  // control (Story Mode, app-made): 'auto' — the player's side is driven by the CPU (the Dark Soul driver, 0x800E5xx, on the
  // battle folder's chips), 'none' — it takes no input at all. Either way there is no Custom Screen and the player watches.
  if (rules?.control === 'auto' || rules?.control === 'none') { s.control = rules.control; s.noCustom = true; }
  s.draw = s.noChips ? [] : deal(s, s.folder, regular, tag); s.dealt = { regular, tag }; storyHand(s, rules); // kept for Survival's reload after each boss
  if (mode === 'survival') spawnSurvival(s); else spawn(s, enemies);
  if (s.stopOn) for (const e of s.enemies) e.sturdy = true;
  if (rules?.foe) { s.foe = rules.foe; for (const e of s.enemies) if (e.kind === 'navi') { if (s.foe.hp) e.hp = e.maxHp = s.foe.hp; if (s.foe.decoys != null) e.mem.decoys = s.foe.decoys; if (s.foe.steady) e.superArmor = true; /* engine 1.18: hits don't make him flinch out of what he's doing */ if (s.foe.start) e.hp = Math.max(1, Math.min(e.maxHp, s.foe.start)); } } // engine 1.15: a story encounter's own strength for its boss (HP, damage in percent, volleys); never set outside Story Mode
  setupStoryMode(s, rules?.objective); // engine 1.15: a rescue or a defence (src/battle/storymodes.mjs)
  // engine 1.17, each off unless the encounter itself asks for it; they live and end with this battle's state:
  // emotion 'synchro' — Full Synchro holds for the whole battle: hits, chips, counters and time neither use it up nor replace it, and it
  // doubles each eligible chip once, as always; foresight — where the boss's next blow lands is lit while he winds up; spare — the
  // boss at 0 HP isn't deleted: the battle ends there as a win, without the deletion.
  if (rules?.emotion === 'synchro') s.synchroLock = true;
  if (rules?.emotion === 'synchroStart') s.emotion.mood = 0xFF; // engine 1.18: Full Synchro at the start, used up as always
  s.moveBoost = rules?.move === 'boost' || !!s.navi.patch?.moveBoost; // engine 1.19: his step at 3 + 3 frames for this battle. One switch: MegaBooster on the board and an encounter asking for it are the same boost, never added
  setupLayers(s, rules?.layers); // engine 1.18: shield, further HP bars, invulnerability, finisher
  if (rules?.foresight) s.foresight = true;
  if (rules?.passive) for (const e of s.enemies) e.storyFoe = 'pause'; // engine 1.20: practice targets, they never move or attack
  if (rules?.carry?.emotion) Object.assign(s.emotion, rules.carry.emotion);
  if (rules?.spare) for (const e of s.enemies) if (e.kind === 'navi') e.spare = true;
  if (s.control === 'auto') { s.chipUse = {}; for (const c of s.folder || []) { const n = Array.isArray(c) ? c[0] : c?.name; if (n) s.chipUse[n] = (s.chipUse[n] || 0) + 1; } s.autoMode = { t: 0, next: 0x3C }; }
  refillHand(s);
  if (s.noCustom) { s.phase = 'battle'; s.phaseT = 0; if (s.intro) { s.begun = true; s.banner = { kind: 'start', t: 0 }; } }
  return s;
}

// Chaos Unison (BN5): charge time by uses (0x801065C), the release window (0x80105F8), the Dark Chip attack (0x800FE78).
function chaosChargeTime(s) { const C = CHAOS.value; return (C.charge[s.chaos.chip] || C.charge.default)[Math.min(4, s.chaos.uses)]; }
function chaosChip(s) {
  const name = s.chaos.chip, d = CHAOS.value.chips[name];
  return { id: -1, name, code: '*', damage: d.damage, element: d.element, chaos: true, data: { ...(CHIP_DATA[name] || {}), ...d, name }, def: CHAOS_BEHAVIOUR[name] || chipBehaviour(name) };
}
// Battle folder order (sub_800A350 / sub_800A570): the Regular chip is swapped to the front and left out of the
// shuffle, so it is always in the first hand; GigaChips are shuffled apart and each inserted at index
// 10 + rnd % (count − 12) of the main list, so they never come in the first hand. Tag chips (sub_800A318):
// swapped to slots 28 / 29 and left out of the shuffle, then moved as a pair to k, k + 1 with k = 1 + rnd % 19.
export function deal(s, folder, regular = null, tag = null) {
  const list = folder.slice();
  let tg = tag?.length === 2 ? tag.slice() : null;
  if (regular != null && list[regular]) {
    [list[0], list[regular]] = [list[regular], list[0]];
    if (tg) tg = tg.map(i => i === 0 ? regular : i); // keep pointing at the same chips
  }
  if (tg && list.length >= 4) { // the game's two swaps into the last two slots
    const L = list.length - 2, [a, b] = tg;
    if (b === L) { [list[L + 1], list[a]] = [list[a], list[L + 1]]; }
    else { [list[L], list[a]] = [list[a], list[L]]; const bb = b === L ? a : b; [list[L + 1], list[bb]] = [list[bb], list[L + 1]]; }
  } else tg = null;
  const giga = c => CHIP_DATA[c.name]?.class === 'giga';
  const n = list.length, lead = regular != null && list[0] ? 1 : 0, trail = tg ? 2 : 0;
  const isFixed = i => i < lead || i >= n - trail;
  const main = list.filter((c, i) => isFixed(i) || !giga(c)), gigas = list.filter((c, i) => !isFixed(i) && giga(c));
  const middle = shuffle(s, main.slice(lead, main.length - trail));
  const out = [...main.slice(0, lead), ...middle, ...main.slice(main.length - trail)];
  for (const g of shuffle(s, gigas)) out.splice(10 + Math.floor(rng(s) * 0x7fffffff) % Math.max(1, out.length - 12), 0, g);
  if (tg) {
    const k = 1 + Math.floor(rng(s) * 0x7fffffff) % 19, e = out.length - 2;
    [out[e], out[k]] = [out[k], out[e]]; [out[e + 1], out[k + 1]] = [out[k + 1], out[e + 1]];
  }
  return out.filter(c => !CHIP_DATA[c.name]?.darkOnly); // a BN4 Dark Chip left in an old folder never comes up (dark slots only)
}

function shuffle(s, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng(s) * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Survival stands in for the game's random encounters, so the encounter programs act here (the app's reading):
// OilBody / Fish / Battery / Jungle ("Attracts … Viruses!") make half the picks an encounter with a virus of that element,
// SneakRun ("No weak enemies") skips the base-version round.
const FAMILY_ELEMENT = Object.fromEntries(PLAYABLE_FAMILIES.map(f => [f, createVirus(f, 0, 4, 1, 0).element]));
const BODY_ELEMENT = { OilBody: 'fire', Fish: 'aqua', Battery: 'elec', Jungle: 'wood' };

function spawn(s, list) {
  s.enemies = list.map(([family, variant, ex, ey], i) => {
    const [x, y] = ex === undefined ? SLOTS[i] : [ex, ey]; // an encounter's own panel, else the app's slots
    if (family.startsWith('navi:')) return createNavi(family.slice(5), variant, x, y, s.nextId++);
    const e = createVirus(family, variant, x, y, s.nextId++);
    e.think = 30 + i * 20;
    return e;
  });
  s.hazards = []; s.turns = {};
}

const bug = (s, type) => s.bugs?.[type] || 0;
// Custom bug (type 4): from turn stat 0x63 on, the custom screen shows turn − value + 1 fewer chips, at least 2.
function customBugLoss(s) {
  const at = BUGS.customTurn.value[bug(s, 4)];
  return at && s.customTurn >= at ? s.customTurn - at + 1 : 0;
}
// Story engine 1.20 (app-made, 29 Dec 2026), each only when an encounter asks: hand.first — these chips are in the first hand; hand.reload — a folder used
// up is shuffled and dealt again; carry — the chips a phase before left (what it had drawn first, then the rest of its folder, in order).
function storyHand(s, rules) {
  if (s.noChips || !rules) return;
  if (rules.carry?.chips) { const left = rules.carry.chips.map(([name, code]) => { const i = s.draw.findIndex(c => c.name === name && c.code === code); return i < 0 ? null : s.draw.splice(i, 1)[0]; }).filter(Boolean); s.draw = left; }
  for (const name of [...(rules.hand?.first || [])].reverse()) { const i = s.draw.findIndex(c => c.name === name); if (i > 0) s.draw.unshift(s.draw.splice(i, 1)[0]); }
  if (rules.hand?.reload) s.handReload = true;
}
export const chipsLeft = s => [...(s.queue || []), ...(s.hand || []), ...(s.draw || [])].filter(c => c && c.code && !c.chaos && (s.folder || []).some(f => f.name === c.name && f.code === c.code)).map(c => [c.name, c.code]);
function refillHand(s) {
  if (s.noChips) return; // a story battle without chips (createBattle rules)
  if (s.handReload && !s.draw.length && !s.hand.length) { s.draw = deal(s, s.folder, s.dealt?.regular ?? null, s.dealt?.tag ?? null); s.events?.push({ type: 'folderReload' }); }
  // Custom level (Navi stat 0xA, 5 at start); NumbrOpn: 10 chips (sub_802A40C → sub_802A5A0)
  s.customTurn = (s.customTurn || 0) + 1;
  const raw = s.navi?.custom ?? val('handSize'); // BN6 has no ADD: the draw is the Custom level alone
  let size = Math.min(val('maxHand'), raw), spare = Math.max(0, raw - val('maxHand')); // sub_802A40C: capped at 8, the overflow kept
  if (s.navi?.numberOpen) { size = 10; spare = 0; } // NumbrOpn (stat 0x61)
  const loss = customBugLoss(s);
  if (loss) { spare -= loss; if (spare < 0) size = Math.max(2, size + spare); } // the custom bug eats the overflow first
  while (s.hand.length < size && s.draw.length) s.hand.push(s.draw.shift());
}

// ---------- custom screen ----------
export function canPick(s, index) {
  const chip = s.hand[index];
  if (!chip || s.picked.includes(index) || s.picked.length >= val('maxSelect')) return false;
  const chosen = s.picked.map(i => s.hand[i]).concat(chip);
  if (chosen.some(c => c.darkSlot) && chosen.some(c => !c.darkSlot)) return false; // BN4: a Dark Chip goes only with another Dark Chip
  const sameName = chosen.every(c => c.name === chosen[0].name);
  const codes = new Set(chosen.map(c => c.code).filter(c => c !== '*'));
  return sameName || codes.size <= 1;
}
export function pick(s, index) { if (s.phase === 'custom' && canPick(s, index)) s.picked.push(index); }
export function unpick(s) { if (s.phase === 'custom') s.picked.pop(); }
// ChpShufl ("CustmScr Shuffle chp once", sub_802A5DA): once per battle, the chips not picked go back and the
// hand is dealt again.
export function shuffleHand(s) {
  if (s.phase !== 'custom' || !s.navi?.chipShuffle || s.shuffled) return false;
  const keep = s.picked.map(i => s.hand[i]);
  const back = s.hand.filter((_, i) => !s.picked.includes(i));
  s.draw = shuffle(s, [...s.draw, ...back]);
  s.hand = keep; s.picked = keep.map((_, i) => i);
  const size = s.navi.numberOpen ? 10 : Math.min(val('maxHand'), s.navi.custom);
  while (s.hand.length < size && s.draw.length) s.hand.push(s.draw.shift());
  s.shuffled = true; s.events.push({ type: 'shuffle' });
  return true;
}

// Program Advances (sub_8029520): from each start in the selection, the first table entry whose chips follow on there
// becomes one chip in their place (one PA a turn).
const codeNum = c => c === '*' ? 0x1A : c.charCodeAt(0) - 65;
function consecutive(codes) { // sub_80295C8: ascending by one, at most one * standing for the missing code
  let stars = 0, want = null;
  for (let i = codes.length - 1; i >= 0; i--) {
    let c = codeNum(codes[i]);
    if (c === 0x1A) { stars++; c = want === null ? (i > 0 && codeNum(codes[i - 1]) !== 0x1A ? codeNum(codes[i - 1]) + 1 : 0x1A) : want; }
    if (want !== null && c !== want) return false;
    want = c - 1;
  }
  return stars <= 1 && want >= -1;
}
export function programAdvance(list, karma = KARMA_START) {
  for (let k = 0; k + 3 <= list.length; k++) for (const [pa, kind, n, chips, only] of PROGRAM_ADVANCES) {
    if (k + n > list.length || (only?.evil && karmaBand(karma) !== 'evil')) continue;
    const run = list.slice(k, k + n);
    const ok = kind === 'codes' ? run.every(c => c.name === chips[0]) && consecutive(run.map(c => c.code)) : run.every((c, i) => c.name === chips[i]);
    if (ok) return [...list.slice(0, k), { ...run[0], name: pa, bonus: 0, pa: true }, ...list.slice(k + n)];
  }
  return list;
}
export function confirmCustom(s) {
  if (s.phase !== 'custom') return;
  if (s.noChips) { s.picked = []; s.hand = []; }
  s.patchBLeftUsed = false; // a Patch Card B+Left chip: once a custom turn (app-made)
  // sub_8029224: a plus chip joins the chip before it when that chip's effect flags allow it (Atk+10 / Atk+30 / WhiCapsl:
  // flag 2; Navi+20: flag 4; Uninstll: flag 2 without flag 1), then leaves the list, so several stack on one chip.
  // Atk+ adds its power; WhiCapsl marks paralysis (chip flag 2), Uninstll marks Uninstall (chip flag 4, collision code 0xF8).
  s.queue = [];
  for (const c of programAdvance(s.picked.map(i => ({ ...s.hand[i], bonus: 0 })), s.karma)) {
    const b = chipBehaviour(c.name), prev = s.queue[s.queue.length - 1];
    if (b?.join && prev) {
      const f = CHIP_DATA[prev.name]?.flags || 0;
      if ((f & b.join.need) && !(f & (b.join.not || 0)) && (!b.join.element || (CHIP_DATA[prev.name]?.element === b.join.element))) { prev.bonus += b.adds ? 0 : b.amount ?? CHIP_DATA[c.name].damage; if (b.adds) prev[b.adds] = true; continue; }
    }
    if (prev && chipBehaviour(prev.name)?.gaia && (CHIP_DATA[c.name]?.flags & 2) && !prev.gaiaFed) { prev.bonus += (CHIP_DATA[c.name].damage || 0) + (c.bonus || 0); prev.gaiaFed = true; continue; } // BN3 GaiaSwrd / GaiaBlad: "Take power frm next chip"
    s.queue.push(c);
  }
  if (s.form?.name === 'WoodSoul') for (let i = 0; i + 1 < s.queue.length; i++) { // BN4 0x800E294: a wood chip takes in the no-icon attack chip after it
    const a = CHIP_DATA[s.queue[i].name], b = CHIP_DATA[s.queue[i + 1].name];
    if (a?.icon === 'wood' && b?.icon === 'none' && (b.flags & 2)) { s.queue[i].bonus = (s.queue[i].bonus || 0) + (b.damage || 0) + (s.queue[i + 1].bonus || 0); s.queue.splice(i + 1, 1); s.events.push({ type: 'soulBoost', soul: 'WoodSoul' }); }
  }
  for (const i of s.picked) if (s.hand[i]?.darkSlot) darkBug(s, s.hand[i].name);
  s.hand = s.hand.filter((c, i) => !s.picked.includes(i) && !c.darkSlot); // the dark slots go, picked or not
  s.picked = [];
  s.phase = 'battle'; s.phaseT = 0; s.gauge = 0;
  if (s.intro && !s.begun) { s.begun = true; s.banner = { kind: 'start', t: 0 }; } // "BATTLE START!" before the first turn
}
// Karma for this battle (src/battle/karma.mjs): BN4's emotion value starts from it (0x800F56A: under 470 → 0 (Evil), under
// 500 → 0x40, 1000 → 0xBE, else karma / 20 + 0x80); the first custom screen gets its dark slots then.
export const closeCombo = s => comboClose(s);
export function setKarma(s, k, chips = {}, combos = []) {
  s.karma = k; s.chipUse = chips; s.comboKept = combos;
  s.bn4emo = { value: k < 470 ? 0 : k < 500 ? 0x40 : k >= 1000 ? 0xBE : Math.floor(k / 20) + 0x80 };
  if (s.phase === 'custom' && !s.hand.some(c => c.darkSlot)) darkSlots(s);
}
// Dark Soul (BN4, after 0x800EBC8): MegaMan is driven for the rest of the battle. Its chip pool is built as the game's
// 0x800EFA8 does from the PET's chip use counts (sorted per class, 0x8110BC4): 24 slots of Standard chips — the 16 most used,
// weights 0x800F1F8 = 4, 4, 2, 2, then 1 — then the 5 most used Mega chips, the most used Giga chip and the most used PA.
// Only chips with ChipData +0xE bit 4 are ever counted (the use recorder 0x800EC68 skips the rest) — DS_NEVER below is every
// BN4 chip without it. Chips from BN5/BN6 have no such byte; the app lets them in. Left out: the game's 3 entries from a second
// score table (0x2001BB0: +1 a use, +4 or +8 by two per-slot bytes of the selected-chip list it doesn't name) and up to 8
// recorded chip combos (0x2000000, ids 0x8000 + n, played back chip by chip until 0xFFFF) — the app records neither.
// Moves, ROM (AI 0x800E4F8, decision state 0x800E548): only when he can act (0x8007C3E); chips locked → idle. Otherwise
// random & 15 < 12 → the pool's front chip, which then goes to the back (0x800E9B4); an empty pool counts a miss, and after 5
// misses each decision first swaps a random entry to the front (0x800EB60). Idle is a coin flip: the Buster twice, each shot
// after a straight move into the row of the enemy nearest his own row (0x800E638 / 0x800FA0C / 0x800C9BA), or a PowerAttack held
// at least 50 frames (0x32, 0x800E6B6) where he stands, then fired. There is no timer between actions — each one's own length is the pace. Before the roll, two panel rules
// (counters kept every frame by 0x800E9E0, outside time stops): stolen panels (0x800EA16: MegaMan's three columns owned by the
// other side) — frames while any are stolen ÷ 60 × how many ≥ 50 → the first of the pool's first 30 entries with ChipData +0xE
// bit 1 (the grab chips, 0x800E910) goes to the front and is used; bad panels (0x800EA5E: his side's broken (type 1) or poison
// (type 4) panels) the same way → the first of the first 42 with bit 2 (PnlRetrn, Snctuary, 0x800E952). And a chip with
// ChipData +9 bit 1 (support, placement and Navi chips) is not used on the first try after a use: he first moves to a random
// free panel of his own (0x800E7B8 → 0x800F734) and counts a miss, then uses it on a later decision.
const DS_GRAB = new Set(['MetaGel', 'PanlGrab', 'AreaGrab', 'GrabRvng', 'GrabBnsh']), DS_PANEL = new Set(['PnlRetrn', 'Snctuary']);
const DS_MOVE_FIRST = new Set(['Silence', 'LifeSync', 'CircGun1', 'CircGun2', 'CircGun3', 'Hole', 'Wind', 'Fan', 'BoyBomb1', 'BoyBomb2', 'BoyBomb3', 'Magnum', 'MetaGel', 'Snake', 'TimeBomb', 'Mine', 'RockCube', 'Fanfare', 'Discord', 'Timpani', 'BigHamr1', 'BigHamr2', 'BigHamr3', 'PanlGrab', 'AreaGrab', 'GrabRvng', 'GrabBnsh', 'SloGauge', 'FstGauge', 'PnlRetrn', 'Geddon1', 'Geddon2', 'Geddon3', 'ColorPt', 'Blinder', 'Invis', 'PopUp', 'Barrier', 'Barr100', 'Barr200', 'NrthWind', 'HolyPanl', 'AntiFire', 'AntiWatr', 'AntiElec', 'AntiWood', 'AntiNavi', 'AntiDmg', 'AntiSwrd', 'AntiRecv', 'RollAro1', 'RollAro2', 'RollAro3', 'GutPnch1', 'GutPnch2', 'GutPnch3', 'HawkCut1', 'HawkCut2', 'HawkCut3', 'NumbrBl1', 'NumbrBl2', 'NumbrBl3', 'MetlGer1', 'MetlGer2', 'MetlGer3', 'PanlSht1', 'PanlSht2', 'PanlSht3', 'DrkStage', 'LifeAura', 'Guardian', 'Anubis', 'BugFix', 'DblPoint', 'Snctuary', 'ShotStar', 'BugChain', 'Jealousy', 'BlakWing', 'GodHammr', 'DrkLine', 'Roll', 'RollSP', 'RollDS', 'GutsMan', 'GutsMnSP', 'GutsMnDS', 'WindMan', 'WindMnSP', 'WindMnDS', 'SerchMan', 'SrchMnSP', 'SrchMnDS', 'FireMan', 'FireMnSP', 'FireMnDS', 'ThunMan', 'ThunMnSP', 'ThunMnDS', 'ProtoMan', 'ProtoMSP', 'ProtoMDS', 'NumbrMan', 'NumbMnSP', 'NumbMnDS', 'MetalMan', 'MetlMnSP', 'MetlMnDS', 'JunkMan', 'JunkMnSP', 'JunkMnDS', 'AquaMan', 'AquaMnSP', 'AquaMnDS', 'WoodMan', 'WoodMnSP', 'WoodMnDS', 'TopMan', 'TopMnSP', 'TopMnDS', 'ShadeMan', 'ShadMnSP', 'ShadMnDS', 'BurnMan', 'BurnMnSP', 'BurnMnDS', 'ColdMan', 'ColdMnSP', 'ColdMnDS', 'SparkMan', 'SprkMnSP', 'SprkMnDS', 'LaserMan', 'LasrMnSP', 'LasrMnDS', 'KendoMan', 'KendMnSP', 'KendMnDS', 'VideoMan', 'VideMnSP', 'VideMnDS', 'DeltaRay', 'BugCurse', 'RedSun', 'SignlRed', 'BassAnly', 'HolyDrem', 'BlakBarr', 'BlueMoon', 'BugCharg']); // ChipData +9 bit 1 (BN4)
const DS_NEVER = new Set(['LifeSync', 'SloGauge', 'FstGauge', 'ColorPt', 'CopyDmg', 'Atk+10', 'Navi+20', 'Atk+30', 'BugFix', 'DblPoint', 'FullCust', 'BugChain', 'Marking', 'CannMode', 'CannBall', 'SwrdMode', 'FirePlus', 'ThunPlus', 'AquaPowr', 'WoodPowr', 'BlakWeap', 'FinalGun', 'Bass', 'DarkNeo', 'GigaCan3', 'MagShok1', 'MagShok2', 'MagShok3', 'P.Driver', 'PoisPhar', 'BodyGrd', 'H-Burst']);
function darkSoulPool(s) {
  const used = Object.entries(s.chipUse || {}).filter(([n]) => chipBehaviour(n) && !DS_NEVER.has(n) && CHIP_DATA[n]).sort((a, b) => b[1] - a[1]);
  const cls = n => CHIP_DATA[n].pa ? 'pa' : CHIP_DATA[n].class === 'giga' ? 'giga' : CHIP_DATA[n].class === 'mega' ? 'mega' : 'standard';
  const of = c => used.filter(([n]) => cls(n) === c).map(([n]) => n);
  const W = [4, 4, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  const combos = (s.comboKept || []).slice(0, 8).map(c => ({ combo: c })); // 0x800F2DC: the 8 best recorded combos (ids 0x8000 + n)
  return [...of('standard').slice(0, 16).flatMap((n, i) => Array(W[i]).fill(n)), ...of('mega').slice(0, 5), ...of('giga').slice(0, 1), ...combos, ...of('pa').slice(0, 1)];
}
function darkSoulInput(s, input) {
  const D = s.darkSoulMode, p = s.player; D.t++;
  const out = { l: input.l, r: input.r };
  D.pool ??= shuffle(s, darkSoulPool(s)); D.miss ??= 0;
  { // 0x800E9E0: stolen / bad panel counts and how long each has lasted (this runs only outside time stops)
    let stolen = 0, bad = 0;
    for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) {
      const side = sideAt(s, x, y);
      if (x < 3 && side !== 'p') stolen++;
      if (side === 'p' && ['broken', 'poison'].includes(panelType(s, x, y))) bad++;
    }
    D.stolen = stolen; D.stolenT = stolen ? (D.stolenT || 0) + 1 : 0;
    D.bad = bad; D.badT = bad ? (D.badT || 0) + 1 : 0;
  }
  const foes = s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil');
  const target = foes.sort((a, b) => Math.abs(a.y - p.y) - Math.abs(b.y - p.y) || a.x - b.x)[0];
  if (D.charge) { // PowerAttack (0x800E69C / 0x800E6B6): held at least 0x32 frames where he stands, then let go
    D.charge.t++; out.a = true;
    if (D.charge.t >= 0x32 && p.state === 'idle') { out.a = false; D.charge = null; }
    return out;
  }
  if (D.shots) { // Buster (0x800E638 / 0x800E656): before each shot a straight move (0x800C9BA) to a random free panel of his in the row of
    // the enemy nearest his row (0x800FA0C); none free → he shoots from where he is. Two shots.
    if (p.state !== 'idle') { D.prevA = false; return out; }
    if (!D.lined) { D.lined = true; const ty = target?.y;
      const row = ty == null ? [] : [0, 1, 2, 3, 4, 5].filter(x => sideAt(s, x, ty) === 'p' && standable(s, x, ty) && !at(s, x, ty) && !(x === p.x && ty === p.y));
      if (ty != null && ty !== p.y && row.length) { const x = row[Math.floor(rng(s) * row.length)]; p.dest = [x, ty]; p.moveDir = null; p.state = 'vanish'; p.stateT = 0; setAnim(p, 'vanish'); return out; } }
    out.a = !D.prevA; D.prevA = out.a; if (out.a) { D.shots--; D.lined = false; } return out; }
  if (D.goto) { // moving to a free panel of his own before a +9 bit 1 chip
    if (p.x === D.goto.x && p.y === D.goto.y) D.goto = null;
    else { if (p.state === 'idle') out.dir = p.y !== D.goto.y ? (D.goto.y < p.y ? 'up' : 'down') : D.goto.x < p.x ? 'left' : 'right'; if (++D.goto.t > 60) D.goto = null; return out; }
  }
  if (p.state !== 'idle') return out;
  if (D.comboQ?.length) { if (p.chipLockout > 0) return out; s.queue.unshift({ id: 8000 + D.t, name: D.comboQ.shift(), code: '*', darkSoulAI: true }); out.b = true; return out; } // state 0x14: the next chip of the combo
  const locked = p.chipLockout > 0; // (SignlRed only stops enemy chips here: the app has no enemy SignlRed)
  const use = name => { D.pool.splice(D.pool.indexOf(name), 1); D.pool.push(name); D.miss = 0; s.queue.unshift({ id: 8000 + D.t, name, code: '*', darkSoulAI: true }); out.b = true; return out; };
  if (!locked) {
    const grab = D.stolenT / 60 * D.stolen >= 50 && D.pool.slice(0, 30).find(n => DS_GRAB.has(n));
    if (grab) { D.stolenT = 0; return use(grab); }
    const fix = D.badT / 60 * D.bad >= 50 && D.pool.slice(0, 42).find(n => DS_PANEL.has(n));
    if (fix) { D.badT = 0; return use(fix); }
    if (D.miss >= 5 && D.pool.length > 1) { const i = 1 + Math.floor(rng(s) * (D.pool.length - 1)); [D.pool[0], D.pool[i]] = [D.pool[i], D.pool[0]]; }
    if (Math.floor(rng(s) * 16) < 12) {
      if (D.pool.length) {
        const name = D.pool[0];
        if (name?.combo) { // a recorded combo (states 0x10 / 0x14, 0x800E70E / 0x800E784): move to the recorded spot by the target, then its chips in turn
          const C = name.combo, ok = (x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && sideAt(s, x, y) === 'p' && standable(s, x, y) && !at(s, x, y);
          const gx = target ? target.x + C.dx : -1, gy = target ? target.y + C.dy : -1; // the row offset isn't mirrored back (0x800E738), as the game does
          if (!target || !ok(gx, gy)) { D.miss++; const free = []; for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) if (ok(x, y)) free.push({ x, y }); if (free.length) D.goto = { ...free[Math.floor(rng(s) * free.length)], t: 0 }; return out; } // 0x800E762: a miss, a random free panel (0x800F734)
          D.pool.shift(); D.pool.push(name); D.miss = 0; D.comboQ = C.ids.slice();
          if (gx !== p.x || gy !== p.y) { p.dest = [gx, gy]; p.moveDir = null; p.state = 'vanish'; p.stateT = 0; setAnim(p, 'vanish'); } // 0x800C9BA: a move straight there
          return out;
        }
        if (DS_MOVE_FIRST.has(name) && D.miss === 0) { // 0x800E5CA: move first, count a miss
          D.miss++;
          const free = [];
          for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) if (sideAt(s, x, y) === 'p' && standable(s, x, y) && !(x === p.x && y === p.y) && !at(s, x, y)) free.push({ x, y });
          if (free.length) D.goto = { ...free[Math.floor(rng(s) * free.length)], t: 0 };
          return out;
        }
        return use(name);
      }
      D.miss++;
    }
  }
  if (rng(s) < 0.5) D.shots = 2; else D.charge = { t: 0 };
  return out;
}
// Each Dark Chip's bug once it is picked and the custom screen closes (0x801EA1C, table 0x801EAF4: Navi stat, value; read via
// 0x801EA9A), for the rest of the battle: DrkCanon stat 0xA 0x21 (Buster stats to 1 — its flower charge shot only angers a
// NetBattle MegaMan), DrkSword / DarkBomb stat 0xD 0x10 / 0x20 (0x800B4D8: he keeps moving forward / back), DrkVulcn status
// 0x21 (confused, 720 frames), DrkLance / DrkRecov stat 0xF (0x800C194: 1 HP every N frames while the custom screen is open;
// N 6, then 4, 3), DrkRecov also stat 0xE (0x800C164: 1 HP every N frames in battle; 10, then 6, 3), DrkSpred stat 0x1B 4
// (the panel he leaves turns to poison), DrkStage stat 0x12 (one chip fewer in the custom screen, at least 2). HP never below 1.
function darkBug(s, name) {
  const B = s.darkBug ??= {}, p = s.player;
  if (name === 'DrkCanon') { s.navi = { ...s.navi, attack: 0, speed: 0, charge: 0 }; B.flower = true; }
  else if (name === 'DrkSword') B.move = 'right';
  else if (name === 'DarkBomb') B.move = 'left';
  else if (name === 'DrkVulcn') p.confused = Math.max(p.confused || 0, STATUS_FRAMES[0x21]);
  else if (name === 'DrkSpred') B.panel = 'poison';
  else if (name === 'DrkStage') s.navi = { ...s.navi, custom: Math.max(2, Math.min(s.navi.custom ?? 5, s.navi.custom - 1)) };
  if (name === 'DrkLance' || name === 'DrkRecov') B.customDrain = { n: !B.customDrain ? 6 : B.customDrain.n > 6 ? 3 : 4, t: 0 };
  if (name === 'DrkRecov') B.drain = { n: !B.drain ? 10 : B.drain.n > 10 ? 3 : 6, t: 0 };
}
function stepDarkDrain(D, p) { if (D && p.hp > 1 && ++D.t >= D.n) { D.t = 0; p.hp--; } }
function openCustom(s) {
  if (s.noCustom) return; // a story battle without the Custom Screen (createBattle rules)
  refillHand(s);
  darkSlots(s);
  s.phase = 'custom'; s.phaseT = 0;
}
// BN4's dark slots (0x801DF38, from the custom screen's opening, 0x801DE90): when MegaMan is Worried (emotion value 1–0x40,
// 0x800F49C) or Evil (value 0: karma under 470), two different Dark Chips come up after the hand, code *, drawn from 64-entry
// tables (0x801DF9C): HP over half — DrkSword, DarkBomb, DrkVulcn, DrkLance 12 each, DrkSpred, DrkStage 8; HP at most half —
// DrkCanon and DrkRecov 24 each, DrkSword, DarkBomb, DrkVulcn, DrkLance 3, DrkSpred, DrkStage 2. App: for every Navi (owner).
const DARK_DRAW = [[['DrkSword', 12], ['DarkBomb', 12], ['DrkVulcn', 12], ['DrkLance', 12], ['DrkSpred', 8], ['DrkStage', 8]],
  [['DrkCanon', 24], ['DrkSword', 3], ['DarkBomb', 3], ['DrkVulcn', 3], ['DrkLance', 3], ['DrkSpred', 2], ['DrkStage', 2], ['DrkRecov', 24]]];
export const bn4EmotionCode = s => { const v = s.bn4emo?.value ?? 0x80; return v === 0 ? 'evil' : v >= 0xFF ? 'synchro' : v < 0x41 ? 'worried' : 'normal'; }; // 0x800F49C
function darkSlots(s) {
  if (s.noChips) return; // no Dark Chips either in a story battle without chips
  const code = bn4EmotionCode(s); if (code !== 'worried' && code !== 'evil') return;
  const T = DARK_DRAW[s.player.hp * 2 <= s.player.maxHp ? 1 : 0].flatMap(([n, w]) => Array(w).fill(n)).filter(n => CHIP_DATA[n]);
  if (!T.length) return;
  const a = T[Math.floor(rng(s) * 64) % T.length]; let b = a, guard = 0;
  while (b === a && guard++ < 200) b = T[Math.floor(rng(s) * 64) % T.length];
  for (const n of b === a ? [a] : [a, b]) s.hand.push({ id: 9000 + s.hand.length, name: n, code: '*', darkSlot: true });
}

// ---------- combat helpers ----------
// Big bosses (the Cybeasts) fill several panels: e.cells lists the ones they can be hit on.
const covers = (e, x, y) => e.cells ? e.cells.some(c => c[0] === x && c[1] === y) : e.x === x && e.y === y;
const at = (s, x, y) => s.enemies.find(e => e.hp > 0 && !e.airborne && !e.intangible && covers(e, x, y)); // intangible: blocks the panel but has no hit region (BN1 StoneMan's cube)
const atSolid = (s, x, y) => s.enemies.find(e => e.hp > 0 && !e.airborne && !e.passable && !e.racing && covers(e, x, y)); // what MegaMan can't step onto (a passable object, e.g. VideoMan's screen, only hits)

export function elementMultiplier(attack, defend) {
  return attack && WEAKNESS[attack] === defend ? 2 : 1;
}
// sub_3007218: 1 + primary + secondary + elec on a bubble (the parts add up)
function damageMultiplier(s, e, extra) {
  let m = 1;
  if (extra.element && WEAKNESS[extra.element] === e.element) m++;
  const weak = SECONDARY.weakness.value[e.family], sec = extra.secondary ?? (extra.chip ? s.chipSecondary : extra.sword ? 'sword' : null);
  if (weak && (sec === weak || (weak === 'sword' && extra.sword))) m++; // flag 0x2000 collision types count as sword
  if (e.bubble > 0 && extra.element === 'elec') m++;
  return m;
}

// Dragon path in panels (4 px a frame: 6 frames a row, 10 frames for the column step), t from the dragon's start; null once gone.
export function dragonAt(t, col) {
  if (t < 0) return { x: col, y: -2, dir: 'down' };
  if (t < 18) return { x: col, y: -1 + t / 6, dir: 'down' };
  if (t < 28) return { x: col + (t - 18) / 10, y: 2 + 0.3 * Math.sin(Math.PI * (t - 18) / 10), dir: 'down' };
  if (t < 62) return { x: col + 1, y: 2 - (t - 28) / 6, dir: 'up' };
  return null;
}
// MegaMan's placed bombs (BlkBomb, FlshBom, LilBolr, BugBomb): what a hit does to them, and how they go off.
function placedBombBurst(s, o) {
  o.hp = 0; s.effects.push({ kind: 'blast', x: o.x, y: o.y, t: 0 });
  // BlkBomb / FlshBom: hit area 0x82 / 0x81 (byte_80CD828, byte_80D9D24) = every panel of one side (byte_8019C34: 0x82 needs
  // panel flag 0x20, the enemy side; 0x81 lacks it). On the enemy side it hits the enemies standing on enemy panels; on
  // MegaMan's side it would hit MegaMan.
  const wide = (fn) => {
    if (sideAt(s, o.x, o.y) === 'e') { for (const e of s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil' && sideAt(s, e.x, e.y) === 'e')) fn(e); }
    else if (sideAt(s, s.player.x, s.player.y) === 'p') hitPlayer(s, o.damage, {});
  };
  if (o.family === 'BoyBomb') { for (const [dx, dy] of REGIONS[0xF]) { const x = o.x + dx, y = o.y + dy; if (x < 0 || x > 5 || y < 0 || y > 2) continue; const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, o.damage, { element: o.element, chip: true }); s.effects.push({ kind: 'blast', x, y, t: 0 }); } return; } // 0x405FF0F
  if (o.family === 'BlackBomb') wide(e => hitEnemy(s, e, o.damage, { element: 'fire', chip: true }));
  else if (o.family === 'TimeBomb') wide(e => hitEnemy(s, e, o.damage, { element: o.element, chip: true }));
  else if (o.family === 'FlashBomb') { s.effects.push({ kind: 'flash', t: 0 }); wide(e => hitEnemy(s, e, o.damage, { element: o.element, paralyze: STATUS_FRAMES[o.statusCode] || val('chipParalyzeTicks'), chip: true })); }
  else for (const [dx, dy] of REGIONS[0x10]) { // Boiler / BugBomb: the 8 panels around it
    const e = at(s, o.x + dx, o.y + dy); if (!e || e.owner === 'player') continue;
    hitEnemy(s, e, o.family === 'Boiler' ? Math.min(999, o.damage + o.soaked) : 0, { element: o.element, chip: true }); // LilBolr: MaxHP 4000 − HP, HP starting at 4000 − the chip's damage, floor 3001
    s.effects.push({ kind: 'blast', x: o.x + dx, y: o.y + dy, t: 0 });
  }
}
// BN5 RedFrut's apple (t3 0x8D, 0x80D810C): the reward to whoever hit it (in the app, always MegaMan's side).
function eatApple(s, o) {
  const p = s.player; o.hp = 0; s.effects.push({ kind: 'blast', x: o.x, y: o.y, t: 0 });
  if (o.fruit === 0) { const h = Math.min(p.maxHp, p.hp + 300) - p.hp; p.hp += h; s.events.push({ type: 'heal', amount: h }); s.effects.push({ kind: 'heal', x: p.x, y: p.y, t: 0 }); if (s.emotion?.mood) s.emotion.mood = Math.min(0xFE, s.emotion.mood + 0x32); }
  else if (o.fruit === 1) p.invuln = Math.max(p.invuln || 0, 0x1A4);
  else if (s.emotion?.mood && emotionOf(s) !== 'angry') s.emotion.mood = 0xFF;
}
// A random free standing panel for RedFrut's apple (0x800B4D8 / 0x80D81AC), columns 1 and 6 held back.
function applePanel(s, row) {
  const ok = (x, y) => standable(s, x, y) && !at(s, x, y) && !(s.player.x === x && s.player.y === y);
  let list = row != null ? [1, 2, 3, 4].filter(x => ok(x, row)).map(x => [x, row]) : [];
  if (!list.length) for (let y = 0; y < 3; y++) for (let x = 1; x <= 4; x++) if (ok(x, y)) list.push([x, y]);
  return list.length ? list[Math.floor(rng(s) * list.length)] : null;
}
function hitPlacedBomb(s, o, damage, extra) {
  o.flash = 4;
  if (o.family === 'Guardian') return guardianStrikes(s, o, 'enemies');
  if (o.family === 'FireRatn' && extra.element === 'fire') { o.lit = true; return; } // BN3 FireRatn (t3 0x24): a fire hit sets it running
  if (o.family === 'ElemBall') { o.power = Math.min(999, (o.power || 0) + damage); s.events.push({ type: 'sound', id: 0x6F, game: 'bn2' }); return; } // BN2 Aqua / Elec / HeatBall (t3 0x1C, 0x80A8D1C): a hit adds its damage to the ball's power, at most 999
  if (o.family === 'TreeSeed' && extra.element === 'aqua') { o.watered = true; return; } // BN2 TreeBom (t3 0x27, 0x80AA2DC): an aqua hit (+0x1A) powers it up
  if (o.family === 'Prism') { o.prismDmg = (o.prismDmg || 0) + damage; return; } // BN3 Prism (t3 0x4E): never breaks; the damage it takes is spread round it next frame (chips123.mjs)
  if (o.family === 'BlackBomb' && extra.element === 'fire') return placedBombBurst(s, o);
  if (o.family === 'VDoll') { if (!o.cursed && damage > 0 && !s.timestop) { o.cursed = true; o.hp = 0; startSpecial(s, 'VDoll', { kind: 'curse', hold: 0x3C + 10 + 0x1E }, damage); } return; } // sub_80D48AE → t4 0x4E
  if (o.family === 'Apple') { if (damage > 0 || o.hp > 0) eatApple(s, o); return; } // BN5 RedFrut: MegaMan's side hit it
  if (o.family === 'BoyBomb' || (o.family === 'Cube' && extra.push)) startSlide(s, o, 1); // BN5 0x8017A78 (any hit from one side pushes it) / BN6 sub_801AD9E (a push hit)
  if (o.family === 'Boiler') { o.soaked += damage; if (--o.hitsLeft <= 0) placedBombBurst(s, o); return; }
  o.hp = Math.max(0, o.hp - damage);
  if (!o.hp) { o.slide = null; s.effects.push({ kind: 'blast', x: o.x, y: o.y, t: 0 }); }
}
// A pushed object slides (BN6 sub_8017E26, BN5 the same code): up to 6 panels, 0xA px a frame (4 frames a panel), one more on
// ice (unless aqua), stopping before a panel it can't enter (sub_800F534: needs flag 0x10, a standing panel, and none of
// 0x3800000, a support object). Navis and viruses don't stop it: its body hits each one it crosses (its chip damage).
function startSlide(s, o, dx) { if (!o.slide && o.hp > 0) o.slide = { dx, left: 6, t: 0, hit: [] }; }
function stepSlide(s, o) {
  const S = o.slide; if (!S) return;
  if (S.t === 0) { const nx = o.x + S.dx, b = nx >= 0 && nx <= 5 ? at(s, nx, o.y) : null; if (S.left <= 0 || nx < 0 || nx > 5 || !standable(s, nx, o.y) || (b && b.kind === 'coil')) { o.slide = null; o.drawX = o.x; return; } S.from = o.x; S.to = nx; }
  S.t++; o.drawX = S.from + (S.to - S.from) * Math.min(1, S.t / 4);
  const cx = Math.round(o.drawX), e = s.enemies.find(e => e.hp > 0 && e.kind !== 'coil' && e.owner !== 'player' && covers(e, cx, o.y));
  if (e && o.damage > 0 && !S.hit.includes(e.id)) { S.hit.push(e.id); hitEnemy(s, e, o.damage, { element: o.element, chip: true }); }
  if (S.t >= 4) { S.t = 0; o.x = S.to; S.left -= panelType(s, o.x, o.y) === 'ice' && o.element !== 'aqua' ? 0 : 1; o.drawX = o.x; }
}
// Guardian (t3 0x7D / t4 0x53): hit → time stops, it strikes the side opposite to whoever hit it, then crumbles.
function guardianStrikes(s, o, target) {
  if (o.struck || o.stateT < 3 || s.timestop) return;
  o.struck = true; o.anim = 'strike';
  startSpecial(s, 'Guardian', { kind: 'guardianstrike', hold: 0x3C, target, obj: o }, o.damage, o.element);
}
function stepPlacedBomb(o, api) {
  const s = api.s; o.animT++; o.stateT++; if (o.flash) o.flash--;
  stepSlide(s, o);
  if (o.family === 'Apple') { // appears 4, sits 0x28, fades 4, moves (params[1] times), then goes
    if (o.stateT < 4 + 0x28 + 4) return;
    if (--o.moves < 0) { o.hp = 0; s.effects.push({ kind: 'puff', x: o.x, y: o.y, t: 0 }); return; }
    const to = applePanel(s, o.y); if (to) { [o.x, o.y] = to; o.drawX = o.x; o.drawY = o.y; }
    o.stateT = 0; return;
  }
  if (o.music) { // the instrument box (t3 0x78): ready 0x1E frames, play, rest, again
    const c = o.cycle++ % (30 + o.play + o.rest), playing = c >= 30 && c < 30 + o.play;
    o.anim = playing ? 'play' : 'idle';
    if (playing && (c - 30) % (o.every || 3) === 0) { // the effect every byte 1 of its row (BN5 0x80D5158: 3; DrkSonic 0x78, once a play)
      const foes = s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil');
      if (o.music === 'fanfare') s.player.invuln = Math.max(s.player.invuln, 4);                     // object_setInvulnerableTime(4)
      else if (o.music === 'timpani') for (const e of foes) e.paralyzed = Math.max(e.paralyzed || 0, 4); // status 0x43: held still
      else if (o.music === 'darksonic') for (const e of foes) hitEnemy(s, e, 0, { paralyze: STATUS_FRAMES[o.status] }); // BN5 0x80D5502: a 0-damage hit on each enemy, status 0x11
    }
  }
  if (o.wind && o.stateT >= 1 && (o.stateT - 1) % 12 === 0) { // Wind / Fan: a gust down rows 2, 1, 3 (game) in turn
    const y = [1, 0, 2][o.cycle++ % 3];
    let x0 = o.x + 1; while (x0 <= 5 && sideAt(s, x0, y) !== 'e') x0++; // Wind: the first enemy panel in the row (sub_80CD26C); Fan: the back edge (sub_80CD236)
    if (x0 <= 5) s.hazards.push({ kind: 'windgust', owner: 'player', fx: o.wind > 0 ? x0 : 5, y, dir: o.wind, hit: [] });
  }
  if (o.signal) { // BN4 SignlRed (t3 0x81, 0x80DD668): animation 0 for 0x1A4 frames with the other side's chip flag set (0x80019B4) —
    // its chips can't be used — then animation 1, sound 0x15C, the flag cleared, for 0x32; round again
    const c = o.stateT % (0x1A5 + 0x33);
    if (c === 0) o.anim = 'stop';
    if (c === 0x1A5) { o.anim = 'go'; s.events.push({ type: 'sound', id: 0x15C, game: 'bn4' }); }
    o.red = c < 0x1A5;
  }
  if (o.raid) stepAirRaid(s, o);
  if (o.sensor) stepSensor(s, o);
  if (o.otenko && o.stateT >= 5) { // Otenko (t3 0xAD): +1 to the next chip's damage every 5 frames, 0x32 at most per chip
    o.anim = 'shine';
    const c = s.queue[0];
    if (c !== o.boosting) { o.boosting = c; o.boosted = 0; }
    if (c && (o.stateT - 5) % 5 === 0 && ((CHIP_DATA[c.name]?.flags || 0) & 2) && o.boosted < 0x32) { c.bonus = (c.bonus || 0) + 1; o.boosted++; }
  }
  if (o.anubis) { // Anubis (t3 0x55): drops 8 px a frame, then every 6 frames hits the whole enemy area (region 0x82)
    if (o.z > 0) { o.z = Math.max(0, o.z - 8); if (o.z === 0) s.effects.push({ kind: 'shake', t: 0 }); return; }
    if (o.stateT % (o.every || 6) === 0) for (const e of s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil')) if (sideAt(s, e.x, e.y) === 'e') hitEnemy(s, e, o.damage, { element: o.element, chip: true, quiet: true });
  }
  if (o.darkObj) { // BN3 DarkMan's object (t3 0x6C, 0x80E38A0; sprite 0x10/0x42, 1 HP): animation 0 for 0x12C, then animation 1 and sound
    // 0x8F, and for 0x64 frames it sets battle flag 0x16 + side (0x80012B4) — the flag that lets Bass / Serenade chips through
    // (0x80B5A4C) — then animation 2 and it goes
    if (o.stateT === 0x12C) { o.anim = 's1'; s.events.push({ type: 'sound', id: 0x8F, game: 'bn3' }); }
    o.darkOn = o.stateT >= 0x12C && o.stateT < 0x12C + 0x64;
    if (o.stateT === 0x12C + 0x64) o.anim = 's2';
  }
  if (--o.life > 0) return;
  if (o.family === 'DarkObj' || o.family === 'BlackBomb' || o.family === 'Cube' || o.family === 'MusicBox' || o.family === 'WindBox' || o.family === 'AirRaid' || o.family === 'Sensor' || o.family === 'Guardian' || o.family === 'Anubis' || o.family === 'Otenko' || o.family === 'SignlRed') { o.hp = 0; s.effects.push({ kind: 'puff', x: o.x, y: o.y, t: 0 }); } // left alone: it just goes away
  else placedBombBurst(s, o);
}
// AirRaid's plane (t3 0x75): rises 0x1E frames, then a bomb every 0xA frames.
function stepAirRaid(s, o) {
  const t = o.stateT;
  if (t <= 30) { o.anim = 'bank'; o.z = 0.625 * t; return; }
  o.anim = 'bomb';
  if ((t - 31) % 10 !== 0 || (t - 31) / 10 >= o.raid) return;
  const foes = [];
  for (let x = o.x + 1; x <= 5; x++) for (let y = 0; y < 3; y++) { const e = at(s, x, y); if (e && e.owner !== 'player') foes.push([x, y]); } // sub_80D37F4
  let target;
  if (!foes.length) target = [5, o.y];
  else {
    target = foes[(o.cycle = (o.cycle || 0) >= foes.length ? 0 : (o.cycle || 0))]; o.cycle++;
    const r = Math.floor(rng(s) * 8);
    if (r === 1 || r === 5) { const c = [3, 4, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => sideAt(s, x, y) === 'e'); target = c[Math.floor(rng(s) * c.length)] || target; }
  }
  s.hazards.push({ kind: 'raidbomb', owner: 'player', x: target[0], y: target[1], hit: s.tick + 6, damage: o.damage, element: o.element });
}
// Sensor (t3 0xA6): aims by its row, scans with a dot, fires a laser down the line when an enemy is on the dot.
function stepSensor(s, o) {
  const t = o.stateT, aim = [2, 1, 0][o.y], dy = [-1, 0, 1][aim];
  if (o.fired) return;
  if (t === 1) o.anim = 's10';
  if (t === 40) o.anim = 's0';
  if (t === 50) o.anim = ['s1', 's0', 's4'][aim];
  if (t === 64) { o.anim = ['s2', 's0', 's5'][aim]; o.dot = { x: o.x + 1, y: o.y + dy, t: 0 }; }
  if (!o.dot) return;
  const d = o.dot;
  if (++d.t >= 8) { d.t = 0; d.x++; d.y += dy; if (d.x > 5 || d.y < 0 || d.y > 2) { d.x = o.x + 1; d.y = o.y + dy; } } // sub_80D9298
  const e = d.x <= 5 && d.y >= 0 && d.y <= 2 && at(s, d.x, d.y);
  if (e && e.owner !== 'player') { // fire: a laser on every panel of the line (sub_80DA290)
    o.dot = null; o.fired = true; o.anim = ['s8', 's7', 's9'][aim]; o.life = 0x78;
    const cells = []; for (let x = o.x + 1, y = o.y + dy; x <= 5 && y >= 0 && y <= 2; x++, y += dy) cells.push([x, y]);
    for (const c of cells) s.hazards.push({ kind: 'sensorlaser', owner: 'player', cells: [c], start: s.tick, until: s.tick + 0x78, damage: o.damage, element: o.element, aim, hit: [] }); // one t3 0xA0 a panel; all go with the Sensor
  }
}
// A Navi's flinch (sub_80174FE, action 3): animation 1 for 0x18 frames, his attack dropped, back on his panel, then the
// decision again (action 8). Hazards he already put out stay.
function navyFlinch(s, e) {
  if (e.flinchT === NAVI_FLINCH.value.flinch) { e.flinched = true; e.x = Math.round(e.drawX ?? e.x); e.y = Math.round(e.drawY ?? e.y); e.drawX = e.x; e.drawY = e.y; e.z = 0; e.airborne = false; e.hidden = false; e.after = null; e.anim = 'flinch'; e.animT = 0; }
  else e.animT++;
  if (--e.flinchT > 0) return true;
  e.state = 'idle'; e.stateT = 0; e.anim = 'idle'; e.animT = 0; e.think = 1; e.counterT = 0;
  return true;
}
// BN5 CustSwrd (ChipData damage 1045 → 0x800EA20): the custom gauge sets the power; a full gauge gives 10.
// BN5 objects in the game's pixels: panel x (app 0–5) ↔ the field's x in px (0x800C67E: 0x28 a panel, −0x8C; back by 0x800C660).
const gamePx = x => (x + 1) * 0x28 - 0x8C, pxPanel = px => Math.trunc((Math.floor(px) + 0xA0) / 0x28) - 1, pyRow = py => Math.trunc((Math.floor(py) + 0x20) / 0x18) - 1;
const SIN256 = a => Math.trunc(256 * Math.sin(2 * Math.PI * (a & 0xFF) / 256)), COS256 = a => Math.trunc(256 * Math.cos(2 * Math.PI * (a & 0xFF) / 256)); // 0x8005CD0 / 0x8005D50
function markCursor(p) { // t4 0x44's start (0x80E54BC): centre 0x50 px behind MegaMan on the middle row, angle 0x40, 8 a frame
  return { cx: (gamePx(p.x) - 0x50) * 0x10000, cy: (2 * 0x18 - 0x14) * 0x10000, ang: 0x40 << 16, base: 0x40 << 16, da: -0x80000, sweeps: 3, timer: -1, fx: 0, fy: 0, lock: null };
}
function custSwordDamage(s) {
  const g = Math.floor(Math.min(0x4000, Math.round(s.gauge * 0x4000 / val('customGaugeTicks'))) / 0x80);
  if (g >= 0x80) return 10;
  if (g <= 0x40) return 10 + Math.floor(0x16 * g / 0x40);
  if (g <= 0x70) return 0x20 + Math.floor(0x60 * (g - 0x40) / 0x30);
  return 0x80 + Math.floor(0x80 * (g - 0x70) / 0xF);
}
const CACT_FALL = (() => { let z = 0xA00000, v = 0, t = 0; while (z > 0) { z += v; v -= 0x4000; t++; } return t; })(); // t3 0xB1 (0x80DC6AC): z from 0xA00000, the speed falls 0x4000 a frame
function cusVoltDamage(s, base) { // BN5 0x800EB0E / 14 / 1A: the gauge (>> 7) up to 0x5F adds 100 × g / 0x5F; to 0x7E, 100; full, nothing
  const g = Math.floor(Math.min(0x4000, Math.round(s.gauge * 0x4000 / val('customGaugeTicks'))) / 0x80);
  return base + (g < 0x60 ? Math.floor(100 * g / 0x5F) : g <= 0x7E ? 100 : 0);
}
const chipSnd = (s, chip, id) => s.events.push({ type: 'sound', id, game: CHIP_SOUND5[chip] != null ? 'bn5' : 'bn6' }); // a sound from that chip's own game
function impactSound(s, chip) { // a chip's second sound (data/sounds.mjs CHIP_IMPACT / CHIP_IMPACT5), once a frame
  if (s.impactTick === s.tick) return;
  const i6 = CHIP_IMPACT[chip], i5 = CHIP_IMPACT5[chip]; if (i6 == null && i5 == null) return;
  s.impactTick = s.tick; s.events.push({ type: 'sound', id: i6 ?? i5, game: i6 != null ? 'bn6' : 'bn5' });
}
const storyChip = n => { const d = CHIP_DATA[n], b = chipBehaviour(n); return { sword: b?.kind === 'slash' || d?.icon === 'sword', pa: d?.section === 'pa', navi: b?.kind === 'navichip' }; }; // what a story finisher or shield asks about a chip
function hitEnemy(s, e, damage, extra = {}) {
  if (s.virusTrap?.kind === 'element' && extra.element === s.virusTrap.element && !extra.copied && s.enemies.some(o => o.id === s.virusTrap.owner && o.hp > 0)) virusTrapSprings(s, { element: extra.element }); // the catcher sees his attack
  if (e?.storyHit) { e.storyHit(s, damage, extra); return; } // a story objective's foe: hits count for the objective, never as HP (src/battle/storymodes.mjs)
  if (!e || e.hp <= 0 || e.airborne || e.intangible || e.invuln > 0 || e.flashInv > 0 || e.fruitInv > 0) return; // invuln: e.g. Trumpy's song; flashInv: a Navi's flashing after a flinching hit
  if (e.owner === 'player') return hitPlacedBomb(s, e, damage, extra);
  if (s.form?.style?.ability?.crack && (extra.fx === 'buster' || (extra.chip && s.tick < (s.styleCrackUntil || 0))) && !e.cells) crackPanel(s, e.x, e.y); // Ground / Hub Style: the buster's and charge shots' hits crack the panel (0x80B1068)
  if (e.guard) { e.guardHit = true; s.events.push({ type: 'guard', target: e.id }); s.effects.push({ kind: 'guard', x: e.x, y: e.y, t: 0 }); return; }
  damage *= damageMultiplier(s, e, extra);
  if (e.layer && layerInvulnerable(s, e)) return; // engine 1.18: a story encounter's own layers (src/battle/storylayers.mjs)
  if (e.onlyElement) { if (extra.element === e.onlyElement) e.hp = 0; else { e.guardHit = true; s.effects.push({ kind: 'guard', x: e.x, y: e.y, t: 0 }); } return; } // blocks every hit; broken only by one element (BN2 PlanetMan's planets)
  if (e.auraMin > 0) { if (damage >= e.auraMin) { e.auraMin = 0; e.auraBroke = true; } e.guardHit = true; s.effects.push({ kind: 'guard', x: e.x, y: e.y, t: 0 }); return; } // an aura (BN1 LifeVirus, 0x8066E3C): every hit is absorbed; one of its value or more breaks it (and is absorbed too)
  const kindsOf = () => hitKinds(s.srcChip, extra, storyChip); if (e.layer && layerShield(s, e, damage, kindsOf)) return;
  if (e.shieldHp > 0) { e.shieldHp = Math.max(0, e.shieldHp - damage); e.shieldHit = true; s.effects.push({ kind: 'spark', x: e.x, y: e.y, t: 0 }); return; } // a cover with its own HP (BN2 FreezeMan's ice, t3 0x6F)
  if (extra.wind) e.windHit = true; // wind collision types (byte_8019C7C flags 0x200 / 0x800: Wind / Fan gust 0x1E, Tornado 0x12)
  if (e.family === 'HauntedCandle' && extra.element === 'fire') { e.fireHit = true; damage = 0; } // sub_8108FFE: fire damage removed (sub_800EAC4), relight flag 0x67
  if (e.bubble > 0) { e.bubble = 0; e.paralyzed = 0; } // Bubbled: popped by the hit (elec's +1 is in the multiplier)
  if (!e.cells) damage = panelHit(s, e.x, e.y, damage, extra.element).damage;
  const struck = s.mode2?.type === 'strike' && e.id === s.mode2.foe && damage > 0 && s.mode2.by.some(k => kindsOf().has(k)); // engine 1.19: the hit the story waits for
  if (struck) damage = Math.min(damage, e.hp - 1); else if (e.hpFloor) damage = Math.min(damage, Math.max(0, e.hp - e.hpFloor)); // engine 1.17: a story round that ends at a share of the boss's HP; the surplus is dropped
  if (e.layer) { layerSpill(e, damage); damage = layerDamage(s, e, damage, kindsOf); }
  const hp0 = e.hp; e.hp = Math.max(e.sturdy ? 1 : 0, e.hp - damage); if (struck && e.hp < hp0) s.mode2.hit = true;
  if (e.sturdy && damage > 0) s.landedHit = true; // a Story stop's enemies keep 1 HP: a hit still counts when their HP can't fall (engine 1.8, a lethal first hit)
  if (s.bn4emo?.value > 0 && hp0 > e.hp) s.bn4emo.value = Math.min(0xFF, s.bn4emo.value + hp0 - e.hp); // BN4 0x80131E4 → 0x800F4FA: the attacker's emotion value + the damage dealt
  if (damage > 0) e.hurt = true; // damage taken this frame (collision data +0x82…0x8A; Puffy grows from it, sub_810F090)
  if (s.copyDmg && e.id !== s.copyDmg.target && !extra.copied) s.copyDmg.now = Math.max(s.copyDmg.now, damage); // sub_802CE10: the frame's largest
  e.flash = 4;
  const CR = s.comboRec; if (CR?.ids.length && e.kind !== 'coil') CR.hits[CR.ids.length - 1] = [e.x, e.y]; // 0x800EE4C: where the chain's chip hit
  let countered = false;
  const src = extra.chip ? CHIP_DATA[s.srcChip] : null, ctr = src ? src.counter : null; // ChipData +0xA: counters when its low 7 bits are set and 0x80 isn't (0x3007360); a form's charge shot ('#…') has no chip data here (theirs carry 0x80 or more)
  const canCounter = extra.chip && (ctr == null ? !String(s.srcChip ?? '').startsWith('#') : (ctr & 0x7F) && !(ctr & 0x80));
  const hm = extra.chip ? (extra.hitFlags ?? CHIP_HIT_MOD.value[s.srcChip] ?? 3) : 0; // hit modifier: bit 1 flinch, bit 2 flash
  if (canCounter && e.counterT > 0) { if (s.tally) s.tally.counters++; // counter hit: Full Synchro (sub_801A45C) and the target is paralysed (sub_800EB26: status 0x12, not over a bubble; no flinch or flash)
    e.counterT = 0; setMood(s, 0xFF); countered = true;
    if (e.hp > 0 && e.kind !== 'coil' && !(e.bubble > 0)) e.paralyzed = Math.max(e.paralyzed || 0, STATUS_FRAMES[COUNTER_HIT.value.status]);
    s.events.push({ type: 'counter', target: e.id }); s.effects.push({ kind: 'counter', x: e.x, y: e.y, t: 0 });
  }
  if (hm && !countered && e.kind === 'navi' && !e.big && e.hp > 0) { // hit modifier (sub_801AEB0 / sub_801A5EE): bit 1 flinch, bit 2 flashing
    if ((hm & 1) && !(e.paralyzed > 0) && !e.superArmor && (e.family !== 'ChargeMan' || damage >= NAVI_FLINCH.value.chargeManMin)) e.flinchT = NAVI_FLINCH.value.flinch;
    if (hm & 2) e.flashInv = NAVI_FLINCH.value.flash;
  }
  if (extra.frozen && e.hp > 0 && e.kind !== 'coil' && !e.cells) { e.paralyzed = extra.frozen; e.frozen = true; s.events.push({ type: 'paralyze', target: e.id }); } // BN2 freeze (hit flag 0x10 → status 0x800, 0xF0 frames, 0x808306C): held like paralysis, drawn iced
  if (extra.paralyze && e.hp > 0 && e.kind !== 'coil') { e.frozen = false; e.paralyzed = extra.paralyze; s.events.push({ type: 'paralyze', target: e.id }); }
  if (extra.bubble && e.hp > 0 && e.kind !== 'coil' && !e.cells) { e.bubble = e.paralyzed = BUBBLE.frames.value; s.events.push({ type: 'bubble', target: e.id }); } // status 0x60
  if (!extra.quiet || s.tick % 8 === 0) s.effects.push({ kind: 'hit', x: e.x, y: e.y, t: 0, damage, fx: extra.fx, jx: (s.tick * 7) % 15 - 7, jy: (s.tick * 11) % 15 - 7 }); // jitter from the frame count so the battle RNG is untouched // hit effect: t4 0x4 near the target (0x801A0D8, ±7 px)
  s.events.push({ type: 'hit', target: e.id, damage });
  if (extra.chip && !extra.quiet) impactSound(s, s.srcChip); // the chip going off where it hits
  if (extra.push && e.hp > 0) {
    const nx = e.x + 1;
    if (nx <= 5 && !at(s, nx, e.y)) { e.x = nx; e.pushed = true; } // pushed: list entry 5 (BN4 LaserMan overrides it)
  }
  if (e.hp === 0 && e.spare) { s.spared = e.id; return; } // engine 1.17: beaten, not deleted (step ends the battle)
  if (e.hp === 0) {
    if (e.kind !== 'coil') s.deleted++;
    s.events.push({ type: 'delete', target: e.id });
    s.effects.push({ kind: 'delete', x: e.x, y: e.y, t: 0 });
    if (s.turns[e.family] === e.id) delete s.turns[e.family];
  }
}

export function hitPlayer(s, damage, opts = {}) {
  const p = s.player;
  if (s.foe?.damage && damage > 0) damage = Math.max(1, Math.round(damage * s.foe.damage / 100));
  elemTrapSees(s, opts);
  if (p.moleT > 0 && p.state === 'idle') return; // BN3 Mole: underground (collision flag 0x40) whenever MegaMan stands still (0x80B540A)
  if (p.shadowT > 0 && !opts.sword) return; // BN3 Shadow (0x80FA5E8 → 0x80B58E4: object flag 0x20 for 0x168 frames): only sword attacks hurt
  if (p.invuln > 0 || p.invis > 0 || p.intangible || p.hp <= 0) return; // intangible: no collision region (RSlash); invisible (colour bug): attacks pass through
  const element = opts.element ?? s.attacker?.element;
  if (p.state === 'guard' && p.metGuard && p.stateT < 8) { /* BstrGard's helmet isn't up yet */ } else
  if (p.state === 'guard') { // Shield / Reflect (attack family 0x2B): the hit is blocked; Reflect answers with a 50-damage shot
    s.events.push({ type: 'guard' }); s.effects.push({ kind: 'guard', x: p.x, y: p.y, t: 0 }); p.guardHitT = 12; // the guard's hit animation
    if (p.bLeftGuard && s.form?.style?.typeName === 'Shield' && p.stateT < 9 && p.hp > 0) { // Shield Style (BN3 0x80B1416): B+Left Shield / Reflect (chips 353 / 354, family 5
      // sub 1 / 2; table 0x80B1490 = 9) hit in its first 9 frames (collision 0x2C bits 25–31, the hit-received flags) → max HP ÷ 10 back (0x80B59F0, sound 0x72)
      const h = Math.min(p.maxHp, p.hp + Math.floor(p.maxHp / 10)) - p.hp; p.hp += h; s.events.push({ type: 'heal', amount: h }, { type: 'sound', game: 'bn3', id: 0x72 }); s.effects.push({ kind: 'heal', x: p.x, y: p.y, t: 0 });
    }
    if (p.guardReflect && !p.reflected && p.crsShld != null) { // CrsShld1–3 (BN5 family 0x1F sub 5–7): t3 0xA8 from the panel ahead, and the guard ends
      p.reflected = true; s.hazards.push({ kind: 'crsshot', owner: 'player', fx: p.x + 1, x: p.x + 1, y: p.y, start: s.tick, pal: p.crsShld * 2, damage: p.reflectDamage, srcChip: true }); p.abilityTicks = p.stateT;
    }
    else if (p.guardReflect && !p.reflected) { p.reflected = true; hitEnemy(s, rowTarget(s, p.x, p.y), p.reflectDamage ?? 50, { fx: 'buster', chip: p.reflectDamage != null }); } // B+Left: sub_80C4FFE, 0x32; Rflectr: the chip's damage (sub_80C9CDA)
    return;
  }
  if (p.state === 'antidmg') { // AntiDmg (family 0x5A): hit inside the window → no damage, a 50-damage star at the attacker
    if (p.antiCounter) { // ShadowSoul: BN5 family 0x2C = BN6's AntiDmg answer (sub_80EE996) with Unk_03 = 1 → the log, then one shuriken (sub_80DD91A) on the attacker
      const A = p.antiCounter; p.antiCounter = null; s.events.push({ type: 'antiDamage' });
      const t = s.attacker?.hp > 0 && s.attacker.owner !== 'player' ? s.attacker : s.enemies.find(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil');
      s.effects.push({ kind: 'puff', x: p.x, y: p.y, t: 0 });
      s.hazards.push({ kind: 'shuriken', owner: 'player', at: s.tick + A.at, targets: t ? [t.id] : [], every: 0, damage: A.damage });
      p.state = 'chip'; p.stateT = 0; p.chip = { name: '#ShadowShuriken', lock: A.lock, charge: true }; setAnim(p, 'idle'); p.invuln = Math.max(p.invuln || 0, A.lock);
      p.bLeftCool = 0; // object_setAttack0: AttackVars Unk_1c = 0, so no B+Left wait is written when it ends (sub_801171C)
      return;
    }
    const t = s.attacker?.hp > 0 ? s.attacker : rowTarget(s, p.x, p.y) || s.enemies.find(e => e.hp > 0);
    s.events.push({ type: 'antiDamage' }); s.effects.push({ kind: 'star', x: t?.x ?? p.x, y: t?.y ?? p.y, t: 0 });
    if (t) hitEnemy(s, t, 50, { fx: 'buster' });
    p.state = 'idle'; setAnim(p, 'idle'); p.invuln = val('invincibleTicks');
    return;
  }
  if (s.trap && springTrap(s, damage, element, opts)) return; // AntiDmg / BodyGrd / AntiSwrd: the hit is cleared
  if (p.barrier > 0 && p.barrierWeak && element === p.barrierWeak) { p.barrier = 0; p.barrierMin = 0; p.barrierWeak = null; s.effects.push({ kind: 'guard', x: p.x, y: p.y, t: 0 }); } // BN2 ElecAura (barrier type 28, 0x808361C): a wood hit breaks it and gets through
  if (p.barrier > 0 && p.barrierMin && damage < p.barrierMin && !(p.barrierWeak && element === p.barrierWeak)) { s.effects.push({ kind: 'guard', x: p.x, y: p.y, t: 0 }); s.events.push({ type: 'barrier' }); return; } // LifeAur: too small to touch it
  if (p.barrier > 0 && p.barrierWrap) { // BblWrap: pops, blocking the hit; grows back unless Elec popped it
    p.barrier = 0; p.wrapT = 0; if (element === 'elec') p.barrierWrap = 0;
    s.effects.push({ kind: 'guard', x: p.x, y: p.y, t: 0 }); s.events.push({ type: 'barrier' }); return;
  }
  if (p.barrier > 0) { // barrier (FstBarr, Barrier chips): the hit loses its HP, and the whole hit is stopped even when it breaks
    p.barrier = Math.max(0, p.barrier - (p.barrierRegen && panelType(s, p.x, p.y) === 'holy' ? (damage + 1) >> 1 : damage)); // (sub_801A802: the hit's damage is cleared at loc_801A96E either way); a BN4 barrier on a holy panel takes half, rounded up (0x8012E84)
    s.effects.push({ kind: 'guard', x: p.x, y: p.y, t: 0 }); s.events.push({ type: 'barrier' }); return;
  }
  if (p.bubble > 0) { if (element === 'elec') damage *= 2; p.bubble = 0; s.events.push({ type: 'bubblePop' }); } // Bubbled: popped by the hit; Elec doubles
  if (s.form) { // the form's element and secondary weakness (sub_801086C) in the multiplier (sub_3007218)
    let m = 1;
    if (element && WEAKNESS[element] === s.form.element) m++;
    if (s.form.weak === 'sword' && opts.sword) m++; // flag 0x2000 collision types count as sword
    damage *= m;
  }
  else if (s.link?.body && element && WEAKNESS[element] === s.link.body) damage *= 2; // a BN4.5 partner's body element (0x800D504)
  if (s.form?.soul && SOUL_PASSIVE.value[s.form.name]?.noStatus) opts = { ...opts, paralyze: 0, bubble: false, frozen: false }; // TomahawkSoul: the status step (0x801733C) is skipped (0x8017942)
  const ph = s.navi?.floatShoes ? { damage, freeze: 0 } : panelHit(s, p.x, p.y, damage, element); // FlotShoe: no panel effects
  damage = ph.damage;
  if (ph.freeze && !opts.paralyze && !(s.form?.soul && SOUL_PASSIVE.value[s.form.name]?.noStatus)) opts = { ...opts, paralyze: ph.freeze, frozen: true }; // aqua on ice: frozen solid (0x3007460)
  if (p.ironT > 0 && damage > 0) damage = Math.ceil(damage / 8); // BN1 IronBody (flag 0x40, 0x8056ECC): (damage + 7) >> 3
  if (p.stoneT > 0 && damage > 0) damage = 1; // BN2 StoneBod (status 0x4000, 0x8083420): every hit's total becomes 1 (a hit with flag 0x40 would end it; no enemy attack here carries it)
  if (s.navi?.patch?.allGuard) damage = Math.ceil(damage / 2); // AllGuard (Patch Card part): a guard body — app-made as half damage and no flinch (enemy breaking attacks aren't modelled)
  const before = p.hp;
  p.hp = Math.max(0, p.hp - damage);
  if (s.bn4emo?.value > 0 && before > p.hp) s.bn4emo.value = Math.max(1, s.bn4emo.value - (before - p.hp)); // 0x800F546: the target's value − the damage taken, at least 1
  if (s.emotion && damage > 0) {
    if (s.emotion.mood) s.emotion.mood = Math.max(1, s.emotion.mood - damage); // a hit lowers the mood: Full Synchro ends (sub_8015C12)
    if (damage >= EMOTION.angryAfter.value.bigHit) s.emotion.pending = true; // a huge hit makes MegaMan angry (sub_80142DC)
  }
  if (opts.bubble && p.hp > 0) { p.bubble = BUBBLE.frames.value; p.state = 'idle'; setAnim(p, 'idle'); p.dest = null; s.events.push({ type: 'playerHit', damage, bubble: true }); return; }
  if (s.hpBug && damage > 0) s.hpBug.level = Math.min(7, s.hpBug.level + 1); // HP bug drains faster after each hit (sub_8013F96)
  if (p.hp === 0 && before > 1 && s.navi?.underShirt) p.hp = 1; // UnderShirt: a hit from above 1 HP leaves 1 HP
  // Beast Over (owner, 12 Dec 2026: "treat it like Dark Soul"): in a Beast or Beast Cross form, once a battle, a hit that
  // would delete MegaMan leaves him at 1 HP and he goes Beast Over for the rest of the battle, driven like Dark Soul, at
  // Dark Soul's cost (karma, 1 max HP). In BN6 it comes when the Beast Out counter runs out with MegaMan still a Beast
  // (sub_80159C6); the app's Beasts last the whole battle, so the trigger is the owner's. The form is the game's:
  // TF_GREGARBEASTOVER 0x17 / TF_FALZARBEASTOVER 0x18 — the side's Beast sprite (byte_800FCBC 11 / 12), no element or
  // weakness (byte_80108B8 / 80108D1 0), the Beast buster and claw but no A power attack (off_800FFE0: FF, FF, 4 / 3, FF,
  // FF, 30), lock-on kept while Blind or Confused. How the game itself drives him isn't traced: the Dark Soul driver does.
  if (p.hp === 0 && before > 0 && !s.darkSoulUsed && s.form && s.form.tf >= 0xB && s.form.tf <= 0x16) {
    const gregar = s.form.tf === 0xB || (s.form.tf >= 0xD && s.form.tf <= 0x11), base = FORMS.value[gregar ? 'GregarBeast' : 'FalzarBeast'];
    s.form = { ...base, tf: gregar ? 0x17 : 0x18, a: null, beastOver: true, label: gregar ? 'Gregar Beast Over' : 'Falzar Beast Over' };
    p.hp = 1; s.darkSoulUsed = true; s.darkSoul = true; s.beastOver = true; s.darkSoulMode = { t: 0, next: 0x3C };
    s.events.push({ type: 'sound', id: 0x129, game: 'bn4' }); s.effects.push({ kind: 'shake', t: 0, life: 0x3C }); // Dark Soul's sound and shake (the game's Beast Over cue not traced)
  }
  if (p.hp === 0 && before > 0 && !s.darkSoulUsed && bn4EmotionCode(s) === 'evil') { // Dark Soul (BN4 0x8013AB0 → 0x800EBC8): once a battle, Evil; BN4 skips it in a Soul, but forms last the whole battle here, so (owner, 7 Dec 2026) any Navi, in any form, can fall
    p.hp = 1; s.darkSoulUsed = true; s.darkSoul = true; s.darkSoulMode = { t: 0, next: 0x3C };
    s.events.push({ type: 'sound', id: 0x129, game: 'bn4' }); s.effects.push({ kind: 'shake', t: 0, life: 0x3C }); // battle flag 0x1000; family 0x80EBA44: sound 0x129, effect 3
  }
  if (opts.status) { // a status code (BN6 table off_80209EC: 0x1N paralysis, 0x2N confusion, 0x3N blind, 0x4N held)
    const T = STATUS_FRAMES[opts.status] || 0, g = opts.status >> 4;
    if (g === 1) opts = { ...opts, paralyze: T }; else if (g === 2) p.confused = T; else if (g === 3) p.blind = T; else if (g === 4) p.immobile = T;
  }
  if (opts.paralyze) { // paralysis: no flinch and no flashing; MegaMan just freezes (DarkMech waits for this)
    p.paralyzed = opts.paralyze; p.frozen = !!opts.frozen; p.state = 'paralyzed'; p.stateT = 0; setAnim(p, 'idle'); p.holdT = 0; p.charge = 0; p.dest = null;
    s.events.push({ type: 'playerHit', damage, paralyze: true });
    return;
  }
  p.paralyzed = 0; p.frozen = false;
  const hf = opts.hitFlags ?? 3; // the hit's flags (collision +0xC → +0xD): bit 0 asks for a flinch, bit 1 for the 120-frame invincibility (BN4 0x80135EE / 0x8013500; BN6 the same)
  if (p.ironT > 0) { s.events.push({ type: 'playerHit', damage }); return; } // BN1 IronBody: the hit handler skips the flinch (0x8056F86)
  if (s.navi?.superArmor || s.navi?.patch?.allGuard) { if (hf & 2) p.invuln = val('invincibleTicks'); s.events.push({ type: 'playerHit', damage }); return; } // SuperArmor: no flinch
  if (hf & 1) p.flinches = (p.flinches || 0) + 1; // BN5 battle byte 3 of his side (0x203E540): +1 in each hit-reaction state (0x80141B4 / 0x8014272 / 0x8014376)
  if (hf & 1) { p.state = 'flinch'; p.stateT = 0; setAnim(p, 'flinch'); p.holdT = 0; p.charge = 0; p.dest = null; }
  if (hf & 2) p.invuln = val('invincibleTicks');
  s.events.push({ type: 'playerHit', damage });
}

// The nearest column ahead of x holding an enemy (sub_80ED040), or the back column.
function nearestEnemyColumn(s, x) {
  let best = 5;
  for (const e of s.enemies) if (e.hp > 0 && e.x > x && e.x < best) best = e.x;
  return best;
}
// Buster bug (type 7): each normal buster shot rolls one of 16 slots — stat 0x14 ones, then stat 0x15 twos, the rest 0 (sub_8013D5E).
function busterBugRoll(s) {
  const [ones, twos] = BUGS.busterTable.value[bug(s, 7)], r = Math.floor(rng(s) * 16);
  return r < ones ? 1 : r < ones + twos ? 2 : 0;
}
// ---------- emotions (base MegaMan) ----------
// Emotion code as possiblyGetBattleEmotion_8015B64 reads it: Anger timer → Angry, AIData 0x32 → Tired, mood 0xFF → Full Synchro.
export function emotionOf(s) {
  if (s.synchroLock) return 'synchro'; // engine 1.17: a story round fought in Full Synchro
  const E = s.emotion;
  if (!E) return 'normal';
  return E.anger > 0 ? 'angry' : E.tired > 0 ? 'tired' : E.mood === 0xFF ? 'synchro' : 'normal';
}
function setMood(s, m) { if (s.emotion && !(s.emotion.tired > 0)) s.emotion.mood = m; } // sub_8015BEC: not while Tired
function resetEmotion(s) { Object.assign(s.emotion, { mood: 0x80, anger: 0, pending: false }); } // sub_80143A6
function stepEmotion(s) {
  const E = s.emotion, p = s.player;
  if (!E || s.phase !== 'battle') return;
  E.held = p.paralyzed > 0 || p.bubble > 0 ? E.held + 1 : 0; // frames held by a status (flag 0xC00, AIData 0x4C)
  if (!(E.anger > 0) && E.held >= EMOTION.angryAfter.value.paralyzed) E.pending = true;
  if (E.anger > 0) { if (--E.anger <= 0) resetEmotion(s); } // Angry for 600 frames (sub_8014326)
  else if (E.pending) { E.pending = false; if (!(E.tired > 0)) { E.anger = EMOTION.angryFrames.value; E.mood = 0x80; } }
  if (bug(s, 2) && ++E.bugT >= EMOTION.bugEvery.value) { // emotion bug: every 60 frames a new emotion (sub_8013DA0)
    E.bugT = 0;
    const cur = { normal: 0, tired: 1, angry: 2, synchro: 3 }[emotionOf(s)];
    resetEmotion(s); E.tired = 0;
    const pool = EMOTION.bugTable.value.map(v => v === cur ? (cur === 0 ? 1 : 0) : v);
    const next = pool[Math.floor(rng(s) * pool.length)];
    if (next === 1) E.tired = 0xFFFF; else if (next === 2) E.pending = true; else E.mood = next === 3 ? 0xFF : 0x99;
  }
}

const setAnim = (a, anim) => { a.anim = anim; a.animT = 0; };
const frontX = (e, y) => e.cells ? Math.min(...e.cells.filter(c => c[1] === y).map(c => c[0])) : e.x;
// B+Left programs (sub_801216E / sub_8012586 / sub_80121BC → attack families 0x2B / 0x5A): Shield and Reflect guard for
// 0x14 ticks (Unk_0c low byte, sub_80ED154), AntiDmg's window is 0x1E ticks (Unk_10, sub_80EFEAC); `cool` is the
// Unk_05 value (0x28 / 0x46), read here as the wait before the next use (unverified).
const B_LEFT = {
  Shield: { state: 'guard', ticks: 20, cool: 40 }, Reflect: { state: 'guard', ticks: 20, cool: 40, reflect: true },
  AntiDmg: { state: 'antidmg', ticks: 30, cool: 70 },
  Block: { state: 'guard', ticks: 19, cool: 0 }, // BN3 Block: chip 0x160 C-Guard (family 2, 0x80B1230): guard flag 8 while MegaMan's animation 0x26 plays (frames 2+2+2+2+3+4+4)
};
// Buster recovery: 5 ticks, then byte_80209CC[Speed][empty panels before the target, max 5] (0x80EB502).
function busterWait(s, p) {
  const t = rowTarget(s, p.x, p.y), panels = Math.min(5, t ? frontX(t, p.y) - p.x - 1 : 5 - p.x);
  return 5 + BUSTER_WAIT[s.navi.speed][Math.max(0, panels)];
}
const rowTarget = (s, x, y) => s.enemies.filter(e => e.hp > 0 && !e.airborne && !e.intangible && (e.cells ? e.cells.some(c => c[1] === y) : e.y === y) && frontX(e, y) > x).sort((a, b) => frontX(a, y) - frontX(b, y))[0];

function fireShot(s, def, damage, element, paralyze) {
  const p = s.player, target = rowTarget(s, p.x, p.y);
  if (target && def.impact) for (const [dx, dy] of REGIONS[def.impact]) { // the impact area around the target panel
    const e = at(s, target.x + dx, target.y + dy);
    if (e && e !== target) hitEnemy(s, e, damage, { element, fx: def.fx, chip: true });
    if (target.y + dy >= 0 && target.y + dy < 3) s.effects.push({ kind: 'hit', x: target.x + dx, y: target.y + dy, t: 0, fx: def.fx, damage: 0, jx: 0, jy: 0 });
  }
  hitEnemy(s, target, damage, { push: def.push, element, fx: def.fx, paralyze, chip: true });
}
function beastClaw(s) { // family 0x52
  const p = s.player, C = BEAST_CLAW.value, n = Math.min(5, Math.min(10, 1 + s.navi.attack + s.busterUp + (s.form?.bonus || 0)));
  lockJump(s, 0xC); // family 0x52 runs inside the lock-on sequence (sub_800FBE0, sub_80EAF1A)
  p.state = 'chip'; p.stateT = 0; p.chip = { name: '#BeastClaw', lock: C.lock + BEAST_LOCK.value.jump, charge: true }; setAnim(p, 'claw'); // animation 0xC
  for (const w of C.swipes) s.hazards.push({ kind: 'formarea', owner: 'player', at: s.tick + w.at, x: p.x + 1, y: p.y, region: w.region, damage: C.base + C.step * n, at: s.tick + BEAST_LOCK.value.jump + w.at });
  s.events.push({ type: 'beastClaw' });
}
const beastElement = d => ['fire', 'aqua', 'elec', 'wood'].includes(d.element) ? { element: d.element, secondary: 'none' } : { element: null, secondary: d.element, wind: d.element === 'wind', sword: d.element === 'sword' };
const isBeast = s => s.form && s.form.tf >= 0xB && s.form.tf <= 0x18;
export function beastTarget(s) { // the lock-on cursor's pick (sub_80E1670), app coordinates
  const p = s.player, foes = s.enemies.filter(e => e.hp > 0 && e.owner !== 'player');
  for (const [lo, hi] of [[p.x + 1, 5], [0, p.x - 1], [p.x, p.x]]) {
    let best = null;
    for (const e of foes) {
      if (e.x < lo || e.x > hi) continue;
      if (!best) { best = e; continue; }
      if (best.y === p.y && e.y !== p.y) continue;
      if (best.y !== p.y && e.y === p.y) { best = e; continue; }
      const dn = Math.abs(e.x - p.x), db = Math.abs(best.x - p.x);
      if (dn < db) best = e;
      else if (dn === db && e.x === best.x) { const rn = Math.abs(e.y - p.y), rb = Math.abs(best.y - p.y); if (rn < rb || (rn === rb && p.y >= e.y)) best = e; }
    }
    if (best) return best;
  }
  return null;
}
function lockFree(s, x, y) { // sub_800E680: a standing panel with no opposing object on it (mask 0x07800000; his own 0x08000000 is not in it), either side
  return x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(s, x, y) && !s.enemies.some(e => e.hp > 0 && covers(e, x, y));
}
export function lockOnSpot(s, mode, t) { // battle_beastJumpLockOn_8026554 → app [x, y], or null to stay
  const p = s.player, M = BEAST_LOCK.value.modes[mode];
  if (!M || !t) return null;
  if (M.kind === 'row') { // his column at the target's row, then nearer columns (byte_802673C / 0x802673A), then rows ±1, ±2
    const cols = t.y === p.y ? [1, 0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5] : [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5];
    for (const [ry, list] of [[t.y, cols], ...[-1, 1, -2, 2].map(d => [t.y + d, [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]])])
      for (const dx of list) { const x = p.x + dx; if (x <= t.x && lockFree(s, x, ry)) return [x, ry]; }
    return null;
  }
  let list = M.list, y0 = t.y;
  if (M.kind === 'ownRow') { list = t.x === 5 ? [[-2, 0]] : [[0, 0], [-2, 0]]; y0 = p.y; }
  const clear = (x, y) => { for (let c = x + 1; c < t.x; c++) if (s.enemies.some(e => e.hp > 0 && covers(e, c, y))) return false; return true; };
  for (const b of [0, ...(M.noStep ? [] : BEAST_LOCK.value.steps)]) {
    for (const [dx, dy] of list) {
      const x = t.x + b + dx, y = y0 + dy;
      if (x <= t.x && lockFree(s, x, y) && (!M.clear || clear(x, y))) return M.mid && lockFree(s, x, 1) ? [x, 1] : [x, y];
    }
  }
  return null;
}
function lockJump(s, mode) { // sub_80EAE28: the jump; he returns to his own panel when the sequence ends
  const p = s.player, off = (p.blind > 0 || p.confused > 0) && s.form.tf !== 0x17 && s.form.tf !== 0x18; // object flags 0xA000 (Blind | Confused): mode 0
  const spot = off ? null : lockOnSpot(s, mode, beastTarget(s));
  if (!p.home) p.home = [p.x, p.y];
  if (spot) { [p.x, p.y] = spot; s.effects.push({ kind: 'lockjump', x: p.x, y: p.y, t: 0 }); }
}
function beastAttack(s) { // the Beast Crosses' Beast A (BEAST_A)
  const p = s.player, d = BEAST_A.value[s.form.name], n = Math.min(5, Math.min(10, 1 + s.navi.attack + s.busterUp + (s.form?.bonus || 0)));
  const damage = d.base + d.step * n, el = beastElement(d), T = s.tick, H = o => s.hazards.push({ owner: 'player', damage, ...el, ...o });
  p.state = 'chip'; p.stateT = 0; p.chip = { name: '#' + s.form.name, lock: d.lock ?? 60, charge: true };
  const plan = d.anims || [[0, 'b12']]; setAnim(p, plan[0][1]); p.animPlan = plan.slice(1);
  if (d.kind === 'flames') { // t3 0x61 on byte_80199B6 from the panel ahead
    const panels = [[0, 0], [1, -1], [1, 0], [1, 1], [2, -1], [2, 0], [2, 1]].map(([dx, dy]) => [p.x + 1 + dx, p.y + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2);
    H({ kind: 'bzone', from: T + d.at, until: T + d.at + d.life, panels, paralyze: d.status ? STATUS_FRAMES[d.status] : undefined, crack: d.crack, fx: 'flame' });
  } else if (d.kind === 'spiral') H({ kind: 'bzone', from: T + d.at, until: T + d.at + d.life, panels: [[p.x + 1, p.y]], rehit: d.rehit, fx: 'spiral' });
  else if (d.kind === 'tornado') for (const [dx, region, a, b] of d.zones)
    H({ kind: 'bzone', from: T + d.at + a, until: T + d.at + b, panels: REGIONS[region].map(([rx, ry]) => [p.x + 1 + dx + rx, p.y + ry]), fx: 'tornado' });
  else if (d.kind === 'drop') { // sub_80ED040: the nearest column ahead holding an enemy, then a row of it with an enemy
    let x = null, y = p.y;
    for (let c = p.x + 1; c <= 5 && x === null; c++) if (s.enemies.some(e => e.hp > 0 && e.owner !== 'player' && e.x === c)) x = c;
    if (x === null) x = p.x + 3; else for (const dy of d.rows) { const e = at(s, x, p.y + dy); if (e && e.owner !== 'player') { y = p.y + dy; break; } }
    H({ kind: 'formarea', at: T + d.at + d.fall, x, y, region: 1 }); s.effects.push({ kind: 'erasedrop', x, y, t: 0, life: d.at + d.fall });
  } else if (d.kind === 'drill') { p.chip.lock = 1e9; p.invuln = Math.max(p.invuln || 0, 600); H({ kind: 'bdrill', at: T + d.at, x0: p.x, y: p.y, k: 0, px: 0, v: 1, last: [null, null], accel: d.accel, top: d.top, ahead: d.ahead, back: d.back, end: null }); }
  else if (d.kind === 'jumpslash') H({ kind: 'bjump', t0: T, x0: p.x, y0: p.y, def: d, done: false });
  else if (d.kind === 'logs') d.at.forEach((a, i) => H({ kind: 'blog', at: T + a, fx: 0, fy: i ? 2 : 0, dy: i ? -1 : 1, phase: 0, speed: d.speed / 40, cross: d.cross / 24, last: null }));
  else if (d.kind === 'rush') H({ kind: 'bproj', at: T + d.at, fx: p.x, y: p.y, speed: d.speed / 40, last: null });
  else if (d.kind === 'junkrain') { p.chip.lock = d.lock; p.invuln = Math.max(p.invuln || 0, d.lock); H({ kind: 'bjunk', at: T, x0: p.x + 2, y0: p.y, list: null, def: d }); }
  s.events.push({ type: 'beastAttack', form: s.form.name });
}
function groundRocks(s) { // sub_8012CB2
  const R = GROUND_ROCKS.value, foes = s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil');
  if (!foes.length) return;
  const spots = foes.slice(0, 3).map(e => [e.x, e.y]); while (spots.length < 3) spots.push(spots[spots.length - 1]);
  for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) if (spots[i][0] === spots[j][0] && spots[i][1] === spots[j][1]) { // sub_8012D8C: a random unreserved panel of their area instead
    const free = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (sideAt(s, x, y) === 'e' && !at(s, x, y) && !(x === spots[i][0] && y === spots[i][1])) free.push([x, y]);
    if (free.length) spots[j] = free[Math.floor(rng(s) * free.length)];
  }
  const n = Math.min(5, Math.min(10, 1 + s.navi.attack + s.busterUp + (s.form?.bonus || 0)));
  for (const [x, y] of spots) s.hazards.push({ kind: 'xrock', owner: 'player', x, y, start: s.tick, damage: R.base + R.step * n });
}
function chipChargeable(s, chip) { // sub_8013236 for the forms simulated so far
  const d = CHIP_DATA[chip.name]; if (!d) return false;
  const L5 = s.link?.game === 'bn5' && LINK5_CHIP.value[s.link.name]; // a BN5 Team Navi (sub_801090A, stat 0x29)
  if (L5) return d.id < 0x190 && !(d.flags & 1) && !(d.flags & 0x20) && d.icon === L5.icon;
  if (!s.form) return false;
  if (s.form.tf >= 11 && s.form.tf <= 22 && d.icon === 'none') return true; // a Beast: any no-icon chip (icon 0xA, no flag check)
  if (s.form.soul) { // BN5 sub_801090A; BN4 0x800BC82 (Fire: any fire chip; Metal: attack chips, break or no icon; Aqua: aqua, not flag 1)
    const C = SOUL_CHIP.value[s.form.name]; if (!C) return false;
    if (s.form.soul.game === 'bn4') return (C.icons || [C.icon]).includes(d.icon) && (!C.attack || (d.flags & 2)) && (C.anyFlag || !(d.flags & 1));
    return d.id < 0x190 && !(d.flags & 1) && !(d.flags & 0x20) && d.icon === C.icon;
  }
  if (s.form.color) return !!s.form.element && !!(d.flags & 2) && !(d.flags & 1) && d.icon === s.form.element; // Normal Navi's colour (app): its element's attack chips charge, like SpoutCross
  if (!CHIP_CHARGE.value[s.form.a]) return false;
  const ok = (d.flags & 2) && !(d.flags & 1);
  if (s.form.a === 0x11) return !!ok && (d.icon === 'sword' || (d.id >= 0x4C && d.id <= 0x4F)); // SlashCross / SlashBeast
  if (s.form.a === 0x18) return !!ok && d.icon === 'break'; // GroundCross / GroundBeast
  if (s.form.a === 0x0D) return !!ok && d.icon === 'none'; // ElecCross
  if (s.form.a === 0x1F) return !!ok && d.icon === 'aqua'; // SpoutCross / SpoutBeast
  if (s.form.a === 0x20) return !!ok && d.icon === 'wood'; // TomahawkCross / TomahawkBeast
  return false;
}
// The form's chip bonus, added to the chip's attack (BN6 sub_800EF34, BN5 0x800D0A6; only attack chips, ChipData flag 2).
function formChipBonus(s, d, chip) {
  if (!(d.flags & 2)) return 0;
  const f1 = !!(d.flags & 1), p = s.player;
  if (s.link && !s.link.game) { // BN6 Link Navi (sub_800F09E): only with a NetBattle level (s.linkLevel), never set against the CPU
    const N = LINK_CHIP_BONUS.value.navis[s.link.index], lv = s.linkLevel;
    if (!N || lv == null || lv === 0xFF || N[0] !== d.icon || (N[1] && f1)) return 0;
    return LINK_CHIP_BONUS.value.table[LINK_CHIP_BONUS.value.rows[s.link.index]][lv] || 0;
  }
  if (!s.form || s.form.soul) { // BN5 0x800D0A6
    if (s.form?.name === 'NumberSoul') return d.icon === 'none' ? 10 : 0;
    if (s.form?.name === 'GutsSoul') return SOUL_PASSIVE.value.GutsSoul.icons.includes(d.icon) ? SOUL_PASSIVE.value.GutsSoul.noIcon : 0; // BN4 0x800E1CA: no-icon (0xC) and icon 8 attack chips +30
    if (s.form?.name === 'WindSoul') return d.icon === 'wind' ? SOUL_PASSIVE.value.WindSoul.wind : 0; // BN4 0x800E208: wind attack chips +10
    if (s.form?.name === 'NapalmSoul') return d.icon === 'fire' && !chip.charged ? 40 : 0; // not while the chip button's charge is full (AIData PwrAtkButton 1, PwrAtkState 2)
    if (d.icon === 'aqua' && panelType(s, p.x, p.y) === 'sea') { setPanel(s, p.x, p.y, 'normal'); return PANELS.seaAqua.value; } // sea: +30, then the panel turns normal (0x80100B0)
    return 0;
  }
  const tf = s.form.tf;
  const T = FORM_CHIP_BONUS.value.find(([tfs, icon, , flag1]) => tfs.includes(tf) && icon === d.icon && !(flag1 && f1));
  if (T) return T[2];
  if (tf >= 11 && tf <= 22 && d.icon === 'none' && !f1) return 30; // a Beast form: no-icon chips (battle mode 1 excepted)
  return 0;
}
// What the player's form or Navi does for a chip, read by the same checks the battle uses (for the folder AUTO BUILD,
// src/battle/autofolder.mjs): { bonus: attack added, charge: it can be charged, double: a charged one does double }.
export function chipSupport(s, name) {
  const d = CHIP_DATA[name]; if (!d) return { bonus: 0, charge: false, double: false };
  const charge = chipChargeable(s, { name }), f = s.form, el = f?.element;
  const double = charge && !!(d.flags & 2) && (s.link?.game === 'bn5' && !!LINK5_CHIP.value[s.link.name] || !!(f?.soul && SOUL_CHIP.value[f.name]?.double) || (f?.a === 0x1F && d.element === 'aqua') || (f?.a === 0x20 && d.element === 'wood') || (!!f?.color && d.element === el));
  return { bonus: formChipBonus(s, d, { name }), charge, double };
}
// A Link Navi's B power attack (data/link-navis.mjs; documentation/audit/2026-12-05-bn6-link-navis.md). Damage
// base + step × level, level = Attack + 1 (+ busterUp) capped at 5 (sub_8012642); element AttackVars Unk_02.
const LINK_ELEMENT = ['none', 'fire', 'aqua', 'elec', 'wood'];
const linkSolid = (s, x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(s, x, y); // panel parameter 0x10
// the floor flame sub_80C8DE0 (t3 0x26): rise 5, burn (its parameter), fall 2; hits each enemy on its panel once while burning
function linkFlame(s, x, y, damage, element, burn) {
  const hit = new Set();
  return { step: f => {
    f.draw = { key: 'firepillar', seq: f.t < 5 ? 'rise' : f.t < 5 + burn ? 'burn' : 'fall', t: f.t < 5 ? f.t : f.t < 5 + burn ? f.t - 5 : f.t - 5 - burn, x, y };
    if (f.t >= 5 && f.t < 5 + burn) { const e = at(s, x, y); if (e && e.owner !== 'player' && !hit.has(e)) { hit.add(e); hitEnemy(s, e, damage, { element, chip: true }); } }
    return f.t < 5 + burn + 2; } };
}
// ElecMan's bolt (t3 0x64): flashes its panel 0x14 frames, then strikes it (region 1); drawn with his Navi chip's bolt
function linkBolt(s, x, y, damage, element) {
  return { kind: 'fn', owner: 'player', t: 0, step: h => {
    if (h.t < 0x14) { h.lit = [[x, y]]; h.draw = null; } // the panel flashes
    else { h.lit = null; h.draw = { key: 'elecchipbolt', seq: 'strike', t: h.t - 0x14, x, y }; }
    if (h.t === 0x14) { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, damage, { element, chip: true }); }
    return h.t < 0x14 + 30; } };
}
// SlashMan's TripleEdge kunai (t3 0x62, Param1 0): two strikes on its own panel (region 0x405FF01, at 0 and 10 frames, sound
// 0xB7), spins 0x14 frames, armed 0xA (animation 1, its body hits), then flies forward 6 px a frame (sound 0xB3) until it hits
// something or leaves the field. No homing (that needs Param1 1, the Navi chip's kunai).
function linkKunai(s, x, y, damage, element) {
  let fx = x, gone = false;
  const hitHere = () => { const e = at(s, Math.round(fx), y); if (e && e.owner !== 'player') { hitEnemy(s, e, damage, { element, chip: true }); return true; } return false; };
  return { kind: 'fn', owner: 'player', t: 0, step: h => {
    if (gone) return false;
    const t = h.t;
    if (t === 0) s.events.push({ type: 'sound', id: 0xB7, game: 'bn6' });
    if (t === 0 || t === 10) hitHere(); // the region object, not the kunai: the kunai stays
    if (t === 0x1E) s.events.push({ type: 'sound', id: 0xB3, game: 'bn6' });
    if (t > 0x1E) fx += 6 / 40;
    if (Math.round(fx) > 5) return false;
    if (t >= 0x14 && hitHere()) gone = true; // its own collision region: gone on a hit
    h.draw = { key: 'kunai', seq: t < 0x14 ? 'spin' : 'fly', t: t < 0x14 ? t : t - 0x14, x: fx, y, z: 20 };
    return !gone; } };
}
// ChargeMan's train car (t3 0xAC, Param1 0, Param4 0xFF): from his starting panel at the given speed, 1 + n px up; region
// 0x6050A01 (one panel) on each new panel; gone at a panel without 0x10 or after |7 − x| × 0x28 / speed frames (sub_80DB04C)
function linkCar(s, x0, y, n, damage, element, speed, stop = { v: false }) {
  let fx = x0, px = x0; const T = Math.floor((6 - x0) * 40 / speed);
  return { kind: 'fn', owner: 'player', t: 0, step: h => {
    if (stop.v || h.t >= T) return false;
    if (h.t > 0) fx += speed / 40;
    const nx = Math.round(fx);
    if (nx <= 5 && !linkSolid(s, nx, y)) return false;
    if (nx !== px) { px = nx; if (nx <= 5) { const e = at(s, nx, y); if (e && e.owner !== 'player') hitEnemy(s, e, damage, { element, chip: true }); } }
    h.draw = nx <= 5 ? { key: 'traincar', seq: 'coal', t: h.t, x: fx, y, z: n + 1 } : null;
    return true; } };
}
// VolcChrg's rock (t3 0x86): thrown from 10 px ahead of him, z 0x30, to its panel in 0x2D frames (gravity 0xFFFFC000), the
// panel flashing; on landing, if the panel is on the field: SOUND_HIT_BOMB_1, effect 0 and region 0xA050101 (one panel, 5 frames)
function linkVolcRock(s, x0, y0, tx, ty, damage, element) {
  const T = 0x2D, vz = (0.125 * T * T - 0x30) / T;
  return { kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => {
    const t = h.t, u = Math.min(1, t / T);
    if (t <= T) { h.lit = (t >> 2) & 1 ? null : [[tx, ty]]; h.draw = { key: 'volcrock', seq: 'fly', t, x: x0 + 0.25 + (tx - x0 - 0.25) * u, y: y0 + (ty - y0) * u, z: Math.max(0, 0x30 + vz * t - 0.125 * t * t) }; return true; }
    h.lit = null; h.draw = null;
    if (tx <= 5 && ty >= 0 && ty <= 2) {
      s.events.push({ type: 'sound', id: 0x70, game: 'bn6' }); // SOUND_HIT_BOMB_1
      spawn({ step: f => { f.draw = { key: 'smallblastfx', seq: 'burst', t: f.t, x: tx, y: ty }; return f.t < 20; } });
      const e = at(s, tx, ty); if (e && e.owner !== 'player') hitEnemy(s, e, damage, { element, chip: true });
    }
    return false; } };
}
// SpoutMan's water bomb (t3 0x22): from 0x18 px ahead and z 0x10, 4 px a frame for (0x50 − 0x18) / 4 = 14 frames; landing on a
// solid panel (0x10): sound 0x11D and a splash t3 0x23 there (Param2 1: cracks it) and on the panel beyond if solid
function linkWaterBomb(s, x0, y0, damage, element) {
  return { kind: 'fn', owner: 'player', t: 0, step: h => {
    const t = h.t;
    if (t < 14) { h.draw = { key: 'bubblebomb', seq: 'fly', t, x: x0 + 0.6 + t * 0.1, y: y0, z: 16 - 16 * t / 14 }; return true; }
    h.draw = null; const x = x0 + 2;
    if (x <= 5 && linkSolid(s, x, y0)) {
      s.events.push({ type: 'sound', id: 0x11D, game: 'bn6' });
      for (const xx of [x, x + 1]) { if (xx > 5 || !linkSolid(s, xx, y0)) continue; const e = at(s, xx, y0); if (e && e.owner !== 'player') hitEnemy(s, e, damage, { element, chip: true }); s.effects.push({ kind: 'splash', x: xx, y: y0, t: 0 }); }
      crackPanel(s, x, y0);
    }
    return false; } };
}
// DripShwr's sprinkler (t3 0x29, player side): turns every 0xA frames through horizontal, ↗↙, vertical, ↘↖ (animations 0–3;
// offsets byte_80C93B0 via byte_80C93C4) for 90 frames; each turn a 0xA-frame region 0x4050201 on the two panels (gone after a
// hit), both flashing; sound 0x128 every 0x10 frames
function linkSprinkler(s, x, y, damage, element) {
  const SETS = [[[-1, 0], [1, 0]], [[1, -1], [-1, 1]], [[0, -1], [0, 1]], [[-1, -1], [1, 1]]], KEYS = ['horizontal', 'rising', 'vertical', 'falling'];
  let hit = [];
  return { kind: 'fn', owner: 'player', t: 0, step: h => {
    const t = h.t; if (t >= 90) return false;
    const d = Math.floor(t / 0xA) % 4, cells = SETS[d].map(([dx, dy]) => [x + dx, y + dy]).filter(([cx, cy]) => cx >= 0 && cx <= 5 && cy >= 0 && cy <= 2);
    if (t % 0xA === 0) hit = cells.map(() => false);
    if (t % 0x10 === 0) s.events.push({ type: 'sound', id: 0x128, game: 'bn6' });
    cells.forEach(([cx, cy], i) => { if (hit[i]) return; const e = at(s, cx, cy); if (e && e.owner !== 'player') { hit[i] = true; hitEnemy(s, e, damage, { element, chip: true }); } });
    h.lit = cells; h.draw = { key: 'sprinkler', seq: KEYS[d], t: t % 0xA, x, y };
    return true; } };
}
// GroundMan's drill (t3 0xC6, sprite 8/9 = his own battle sprite): on its panel from the start (collision type 6, z 0x14,
// animation 0x15 / 0x17 by Param1), after Param2 frames it flies 8 px a frame for 10 frames (animation 0x16 / 0x18); on a hit
// (enemy or obstacle) or at the end of the flight it stops and drills: region 0x6050A01 10 and 20 frames on, then gone after 0x1E
function linkDrill(s, x0, y, kind, wait, damage, element) {
  let fx = x0, phase = 0, t1 = 0;
  const strike = x => { const e = at(s, x, y); if (e && e.owner !== 'player') { hitEnemy(s, e, damage, { element, chip: true }); return true; } return false; };
  return { kind: 'fn', owner: 'player', t: 0, step: h => {
    const t = h.t, x = Math.round(fx);
    if (phase < 2 && x <= 5 && strike(x)) { phase = 2; t1 = t; }
    else if (phase === 0 && t >= wait) phase = 1;
    else if (phase === 1) { fx += 8 / 40; if (Math.round(fx) > 5) return false; if (t >= wait + 10) { phase = 2; t1 = t; } }
    if (phase === 2 && (t === t1 + 10 || t === t1 + 20)) strike(Math.round(fx));
    if (phase === 2 && t >= t1 + 0x1E) return false;
    h.draw = { key: 'link:groundman', seq: phase === 0 ? (kind ? 's17' : 's15') : (kind ? 's18' : 's16'), t, x: fx, y, z: 0x14 };
    return true; } };
}
// GroundMan's rock (t3 0x80, Param1 0xA): its panel flashes 0xA frames, it falls 0x19 from z 0xA0 (0x65000 a frame), then
// region 1 and the panel cracks
function linkRock(s, x, y, damage, element) {
  return { kind: 'fn', owner: 'player', t: 0, step: h => {
    const t = h.t;
    if (t < 10) { h.lit = (t >> 1) & 1 ? null : [[x, y]]; h.draw = null; return true; }
    h.lit = null;
    if (t < 10 + 0x19) { h.draw = { key: 'rock', seq: 'fall', t, x, y, z: Math.max(0, 0xA0 - (t - 9) * 0x65000 / 0x10000) }; return true; }
    if (t === 10 + 0x19) { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, damage, { element, chip: true }); if (standable(s, x, y)) crackPanel(s, x, y); }
    h.draw = { key: 'rock', seq: 'break', t: t - 10 - 0x19, x, y };
    return t < 10 + 0x19 + 16; } };
}
// A Link Navi's special chip (ChipData 400–409 → AI attack 10): damage base + step × level (+ the chip's AttackBoost).
function linkSpecial(s, chip) {
  const p = s.player, L = s.link, C = L?.chip;
  if (!C || chip.name !== C.name) return false;
  const lvl = Math.min(5, 1 + s.navi.attack + s.busterUp), damage = C.base + C.step * lvl + (chip.plus || 0);
  if (L.name === 'HeatMan') { // HeatPres (sub_80F0778)
    const element = LINK_ELEMENT[1], x0 = p.x, y0 = p.y, tx = x0 + 3;
    p.state = 'chip'; p.stateT = 0; p.chip = { ...chip, lock: 1e9 }; setAnim(p, 's12'); p.invuln = Math.max(p.invuln || 0, 21); // no collision region in the air
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => {
      const k = h.t;
      if (k <= 20) { // leap 3 panels ahead in 0x14 frames, gravity 0xFFFE8000 (math_getThrowSpeeds)
        const u = k / 20; p.drawX = x0 + 3 * u; p.drawZ = 15 * k - 0.75 * k * k;
        if (k === 20) {
          p.drawX = tx; p.drawZ = 0;
          if (!linkSolid(s, tx, y0)) { h.end = k + 1; return true; } // no panel there: straight back (phase 8)
          for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (linkSolid(s, tx + dx, y0 + dy)) spawn(linkFlame(s, tx + dx, y0 + dy, damage, element, 0x3C)); // sub_80F37D8, burn 0x3C
          const hit = new Set(); // the press: a collision region on his landing panel for 0x3C frames (object_spawnCollisionRegion), sound 0xC0
          spawn({ step: f => { const e = at(s, tx, y0); if (e && e.owner !== 'player' && !hit.has(e)) { hit.add(e); hitEnemy(s, e, damage, { element, chip: true }); } return f.t < 0x3C; } });
          s.events.push({ type: 'sound', id: 0xC0, game: 'bn6' });
          h.end = k + 0x3C;
        }
        return true;
      }
      if (k >= h.end) { p.drawX = null; p.drawZ = 0; setAnim(p, 'idle'); if (p.chip) p.chip.lock = p.stateT; return false; } // phase 8: back on his own panel
      return true; } });
    return true;
  }
  if (L.name === 'SlashMan') { // RSlash (sub_80F0CB0)
    // animation 0x12 for 0x14 frames; then no collision, animation 0x13, the hitbox t3 0x69 rides with him (sub_80D19D4, region
    // 0x1FF03: hits once on each panel he enters), sound 0x164, 0xA frames; then a loop at 4 px a frame (0x40000): down to the
    // bottom row, forward until a column holds an enemy (sub_80F0F78) or the back column, up to the top row, back to his own
    // column, then down to his own row (byte_80F0F50); turns are taken at panel centres (sub_800E708). A panel without 0x10010
    // or carrying 0x800000 (an obstacle: RockCube and the like) ends it early; animation 7, he warps home, 0x14 frames, idle.
    const element = CHIP_DATA[chip.name]?.element || 'none', x0 = p.x, y0 = p.y;
    p.state = 'chip'; p.stateT = 0; p.chip = { ...chip, lock: 1e9 }; setAnim(p, 's12');
    const LEGS = [[null, 2, 1, 0], [5, null, 0, -1], [null, 0, -1, 0], ['home', null, 0, 1], ['homeY']]; // [turn at x, turn at y, then dx, dy]
    let phase = 0, t1 = 0, fx = x0, fy = y0, vx = 0, vy = 0, leg = 0, px = x0, py = y0;
    const enter = () => { const e = at(s, px, py); if (e && e.owner !== 'player') hitEnemy(s, e, damage, { element, chip: true, sword: true }); };
    const turn = (cx, cy) => { // sub_80F0EC0 at a panel centre: true = done
      const L2 = LEGS[leg];
      if (leg === 3) { if (cx !== x0) return false; if (cy === y0) return true; }
      else if (leg === 4) return cy === y0;
      else if (!(leg === 1 && foesOf(s).some(o => [0, 1, 2].some(y => covers(o, cx, y)))) && (L2[0] != null ? cx !== L2[0] : cy !== L2[1])) return false;
      vx = L2[2]; vy = L2[3]; leg++; return false;
    };
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: h => {
      if (phase === 0 && h.t >= 0x14) { phase = 1; t1 = h.t; setAnim(p, 's13'); p.intangible = true; s.events.push({ type: 'sound', id: 0x164, game: 'bn6' }); }
      else if (phase === 1 && h.t >= t1 + 0xA) { phase = 2; if (y0 === 2) { vx = 1; leg = 1; } else vy = 1; } // sub_80F0E96
      else if (phase === 2) {
        const ox = fx, oy = fy; fx += vx * 4 / 40; fy += vy * 4 / 24;
        const nx = Math.round(fx), ny = Math.round(fy);
        if (!linkSolid(s, nx, ny) || s.enemies.some(o => o.hp > 0 && o.kind === 'coil' && covers(o, nx, ny))) phase = 3; // 0x800000: an obstacle's own collision type 0xE (0x810082, RockCube t3 0x59)
        else {
          const c = vx ? Math.round(ox + vx * 0.5) : Math.round(oy + vy * 0.5), crossed = vx ? (fx - c) * vx >= 0 && (ox - c) * vx < 0 : (fy - c) * vy >= 0 && (oy - c) * vy < 0;
          if (crossed) { if (vx) fx = c; else fy = c; if (turn(Math.round(fx), Math.round(fy))) phase = 3; }
          p.drawX = fx; p.drawY = fy;
          if (nx !== px || ny !== py) { px = nx; py = ny; p.x = nx; p.y = ny; enter(); }
        }
        if (phase === 3) { t1 = h.t; setAnim(p, 's07'); p.x = x0; p.y = y0; p.drawX = null; p.drawY = null; p.intangible = false; }
      } else if (phase === 3 && h.t >= t1 + 0x14) { setAnim(p, 'idle'); if (p.chip) p.chip.lock = p.stateT; return false; }
      return true; } });
    return true;
  }
  if (L.name === 'EraseMan') { // EDeletBm (sub_80F1056): animation 0x11 for 9 frames; animation 0x12, a beam (sub_80F1148 → t3 0xC3, Param1 1
    // straight, Param2 0x3C frames) on each panel 1–5 ahead in his row until one is off the field, sound 0xBA; each beam hits
    // once (region cleared on a hit), paralysis (status 0x10); 0x3C frames, then 0x1E, idle
    const element = CHIP_DATA[chip.name]?.element || 'none', x0 = p.x, y0 = p.y;
    p.state = 'chip'; p.stateT = 0; p.chip = { ...chip, lock: 9 + 0x3C + 0x1E }; setAnim(p, 's11');
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => {
      if (h.t === 9) {
        setAnim(p, 's12'); s.events.push({ type: 'sound', id: 0xBA, game: 'bn6' });
        for (let r = 1; r <= 5 && x0 + r <= 5; r++) { const bx = x0 + r; let done = false;
          spawn({ step: f => { if (!done) { const e = at(s, bx, y0); if (e && e.owner !== 'player') { done = true; hitEnemy(s, e, damage, { element, chip: true, paralyze: STATUS_FRAMES[0x10] }); } }
            f.draw = { key: 'erasebeam', seq: 'straight', t: f.t, x: bx, y: y0, z: 0x28 }; return f.t < 0x3C; } }); }
      }
      return h.t < 9; } });
    return true;
  }
  if (L.name === 'ChargeMan') { // VolcChrg (sub_80F1334): animation 6 for 0x1E frames; at the 19th, sub_80F13B4: up to 5 rocks — the enemy
    // panels holding an enemy (scan y 3→1, x 6→1), then the other enemy panels shuffled, then the off-field column — sound 0x146;
    // then 0x1E, idle
    const element = CHIP_DATA[chip.name]?.element || 'fire', x0 = p.x, y0 = p.y;
    p.state = 'chip'; p.stateT = 0; p.chip = { ...chip, lock: 0x3C }; setAnim(p, 's06');
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => {
      if (h.t === 0x1E - 0xB) {
        const held = [], free = [];
        for (let y = 2; y >= 0; y--) for (let x = 5; x >= 0; x--) { if (sideAt(s, x, y) !== 'e') continue; (foesOf(s).some(o => covers(o, x, y)) ? held : free).push([x, y]); }
        const list = [...held, ...shuffle(s, free), [6, 0], [6, 1], [6, 2]].slice(0, 5);
        for (const [tx, ty] of list) spawn(linkVolcRock(s, x0, y0, tx, ty, damage, element));
        s.events.push({ type: 'sound', id: 0x146, game: 'bn6' });
      }
      return h.t < 0x1E - 0xB; } });
    return true;
  }
  if (L.name === 'SpoutMan') { // DripShwr (sub_80F15CE): animation 0x11, 0x12 after 5, 0x23 frames in all; then, if he can move and the
    // panel 3 ahead is solid and free (set 0x10, clear 0xF880080), he leaves his collision behind and lands there 2 frames later
    // with a sprinkler t3 0x29 (Param1 4, Param2 2 turns, Param3 0xA: 0xA × 4 × 2 + 0xA = 90 frames); animation 4 for 6, then
    // animation 3 home for 8. If not, only animation 3 for 8 after 2 frames.
    const element = CHIP_DATA[chip.name]?.element || 'aqua', x0 = p.x, y0 = p.y, tx = x0 + 3;
    p.state = 'chip'; p.stateT = 0; p.chip = { ...chip, lock: 1e9 }; setAnim(p, 's11');
    let phase = 0, t1 = 0;
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => {
      if (phase === 0 && h.t === 5) setAnim(p, 's12');
      if (phase === 0 && h.t >= 0x23) {
        const free = tx <= 5 && linkSolid(s, tx, y0) && !s.enemies.some(o => o.hp > 0 && covers(o, tx, y0));
        phase = free ? 1 : 9; t1 = h.t; if (free) p.intangible = true;
      }
      if (phase === 1 && h.t >= t1 + 2) { phase = 2; t1 = h.t; p.x = tx; spawn(linkSprinkler(s, tx, y0, damage, element)); }
      if (phase === 2 && h.t >= t1 + 90) { phase = 3; t1 = h.t; setAnim(p, 's04'); }
      if (phase === 3 && h.t >= t1 + 6) { phase = 4; t1 = h.t; setAnim(p, 's03'); p.x = x0; p.intangible = false; }
      if (phase === 9 && h.t >= t1 + 2) { phase = 4; t1 = h.t; setAnim(p, 's03'); }
      if (phase === 4 && h.t >= t1 + 8) { setAnim(p, 'idle'); if (p.chip) p.chip.lock = p.stateT; return false; }
      return true; } });
    return true;
  }
  if (L.name === 'TomahawkMan') { // ETomahwk (sub_80F18AC): animation 0x11 for 0x10 with his eagle over him (t4 0x32: sprite 0x10/0x2A
    // animation 6, 7 from the swing, gone after); animation 0x12 for 0x1E — at the 10th a 0x1E shake, sound 0x10C and sub_80F197A:
    // t3 0x6A on each panel 1–6 ahead in his row (stopping off the field), (r − 1) × 5 frames apart: effect 0x34, the panel broken
    // (object_breakPanel_dup3: cracked if something stands there), region 1 for 0xA frames (once); animation 7 for 0x1E, idle
    const element = CHIP_DATA[chip.name]?.element || 'wood', x0 = p.x, y0 = p.y;
    p.state = 'chip'; p.stateT = 0; p.chip = { ...chip, lock: 0x10 + 0x1E + 0x1E }; setAnim(p, 's11');
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => {
      const t = h.t;
      if (t === 0x10) setAnim(p, 's12');
      if (t === 0x10 + 10) {
        s.effects.push({ kind: 'shake', t: 0, life: 0x1E }); s.events.push({ type: 'sound', id: 0x10C, game: 'bn6' });
        for (let r = 1; r <= 6 && x0 + r <= 5; r++) { const x = x0 + r, wait = (r - 1) * 5 + 1; let done = false;
          spawn({ step: f => {
            if (f.t < wait) return true;
            const k = f.t - wait;
            if (k === 0) { breakPanel(s, x, y0); s.events.push({ type: 'sound', id: 0x97, game: 'bn6' }); }
            if (!done && k < 0xA) { const e = at(s, x, y0); if (e && e.owner !== 'player') { done = true; hitEnemy(s, e, damage, { element, chip: true }); } }
            f.draw = { key: 'tmhkwavefx', seq: 'strike', t: k, x, y: y0 }; return k < 24; } });
        }
      }
      if (t === 0x10 + 0x1E) setAnim(p, 's07');
      h.draw = t < 0x10 + 0x1E ? { key: 'eagle', seq: t < 0x10 ? 'hold' : 'dive', t: t < 0x10 ? t : t - 0x10, x: p.x, y: p.y } : null;
      return t < 0x10 + 0x1E; } });
    return true;
  }
  if (L.name === 'TenguMan') { // FTornado (sub_80F1A46): animation 0x10, sound 0xB8, effect 0x41 on him (sprite 0xC/0x28 animation 1, palette 1,
    // z 0x20) and sub_80F1B24: a tornado t3 0x60 (sprite 0x10/0x42) on every panel ahead of him holding an enemy or an obstacle
    // (flags 0x5800000), each 0x1E frames with region 0x1200FF01 every 0xC frames from the first (3 hits); 0x1E, then animation
    // 7 for 0x14, idle. (sub_80F1B78's region 0x102FF80 has damage 0 and no panel list — not modelled.)
    const element = CHIP_DATA[chip.name]?.element || 'wood', x0 = p.x;
    p.state = 'chip'; p.stateT = 0; p.chip = { ...chip, lock: 0x1E + 0x14 }; setAnim(p, 's10');
    s.events.push({ type: 'sound', id: 0xB8, game: 'bn6' });
    const cells = []; for (let y = 0; y <= 2; y++) for (let x = x0 + 1; x <= 5; x++) if (s.enemies.some(o => o.hp > 0 && o.owner !== 'player' && covers(o, x, y))) cells.push([x, y]);
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => {
      if (h.t === 0) for (const [x, y] of cells) spawn({ step: f => { if (f.t % 0xC === 0) { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, damage, { element, chip: true }); } f.draw = { key: 'tornado', seq: 'spin', t: f.t, x, y }; return f.t < 0x1E; } });
      if (h.t === 0x1E) setAnim(p, 's07');
      h.draw = h.t < 24 ? { key: 'tengufx', seq: 'gust', t: h.t, x: p.x, y: p.y, z: 0x20, pal: 1 } : null;
      return h.t < 0x1E; } });
    return true;
  }
  if (L.name === 'GroundMan') { // RC Brakr (sub_80F1C1C): animation 0x11 for 0xC; animation 0x12, invulnerable, sound 0x1C0, overlay t4 0x61
    // (sprite 0x10/0x4F); 4 px a frame (0x40000) for |6 − x| × 0x28 / 4 frames; each new panel region 0x6050A01; a panel
    // lacking 0x10 or carrying 0x7800000 (an enemy / obstacle) stops him at once (state 0xC). Reaching the end: sound 0xE5, then
    // 9 times: a rock (t3 0x80) on a random panel holding an enemy (0x4000020), shake (1, 0x14), 0x14 frames. Then animation 4
    // for 4 (overlay gone), animation 3 home for 9, animation 0 for 0x14.
    const element = CHIP_DATA[chip.name]?.element || 'none', x0 = p.x, y0 = p.y, T = Math.floor((5 - x0) * 40 / 4);
    p.state = 'chip'; p.stateT = 0; p.chip = { ...chip, lock: 1e9 }; setAnim(p, 's11');
    let phase = 0, t1 = 0, fx = x0, px = x0, rocks = 0;
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => {
      const t = h.t;
      if (phase === 0 && t >= 0xC) { phase = 1; t1 = t; setAnim(p, 's12'); p.intangible = true; s.events.push({ type: 'sound', id: 0x1C0, game: 'bn6' }); }
      else if (phase === 1) {
        fx += 4 / 40; const nx = Math.round(fx);
        if (nx !== px) { px = nx; const e = at(s, nx, y0); if (e && e.owner !== 'player') hitEnemy(s, e, damage, { element, chip: true }); }
        if (nx > 5 || !linkSolid(s, nx, y0) || s.enemies.some(o => o.hp > 0 && covers(o, nx, y0))) { phase = 3; t1 = t; setAnim(p, 's04'); }
        else { p.drawX = fx; p.x = nx; if (t - t1 >= T) { phase = 2; t1 = t; s.events.push({ type: 'sound', id: 0xE5, game: 'bn6' }); } }
      } else if (phase === 2 && (t - t1 - 1) % 0x14 === 0) {
        if (rocks++ >= 9) { phase = 3; t1 = t; setAnim(p, 's04'); }
        else { // sub_80F1E98
          const cells = []; for (let y = 2; y >= 0; y--) for (let x = 5; x >= 0; x--) if (sideAt(s, x, y) === 'e' && foesOf(s).some(o => covers(o, x, y))) cells.push([x, y]);
          if (cells.length) { const [rx, ry] = cells[Math.floor(rng(s) * cells.length)]; spawn(linkRock(s, rx, ry, damage, element)); }
          s.effects.push({ kind: 'shake', t: 0, life: 0x14 });
        }
      }
      if (phase === 3 && t === t1 + 4) { setAnim(p, 's03'); p.x = x0; p.drawX = null; p.intangible = false; }
      if (phase === 3 && t === t1 + 4 + 9) setAnim(p, 'idle');
      if (phase === 3 && t >= t1 + 4 + 9 + 0x14) { if (p.chip) p.chip.lock = p.stateT; return false; }
      h.draw = phase === 1 || phase === 2 ? { key: 'gmdrillfx', seq: 'run', t, x: p.drawX ?? p.x, y: y0 } : null;
      return true; } });
    return true;
  }
  if (L.name === 'DustMan') { // DustBrk (sub_80F1FA0): animation 0x12, vacuum t4 0x72 (sprite 0x10/0x59) on him, sound 0xAD, 0x1E frames — every
    // frame sub_80F20A0: region 0x1E05FF01 (damage 0, hit modifier 0x10: pulled one panel toward him, sub_800F598) on each
    // enemy panel (0x20) of his row; then animation 0x14 with his arm t4 0x71 (sprite 8/0xA animation 0x15), 0x28 frames — at
    // the 10th region 0x6050A01 on the panel ahead, sound 0x17B; then 0x1E, animation 0
    const element = CHIP_DATA[chip.name]?.element || 'none', x0 = p.x, y0 = p.y;
    p.state = 'chip'; p.stateT = 0; p.chip = { ...chip, lock: 0x1E + 0x28 + 0x1E }; setAnim(p, 's12');
    s.events.push({ type: 'sound', id: 0xAD, game: 'bn6' });
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: h => {
      const t = h.t;
      if (t < 0x1E) {
        if (t % 4 === 0) for (const e of s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && !e.cells && e.y === y0 && sideAt(s, e.x, e.y) === 'e').sort((a, b) => a.x - b.x)) {
          const nx = e.x - 1; if (nx > x0 && sideAt(s, nx, y0) === 'e' && standable(s, nx, y0) && !at(s, nx, y0)) { e.x = nx; e.drawX = nx; }
        }
        h.draw = { key: 'dustvacfx', seq: 'suck', t, x: x0, y: y0 };
      } else h.draw = t < 0x1E + 0x28 ? { key: 'link:dustman', seq: 's15', t: t - 0x1E, x: x0, y: y0 } : null;
      if (t === 0x1E) setAnim(p, 's14');
      if (t === 0x1E + 10) { s.events.push({ type: 'sound', id: 0x17B, game: 'bn6' }); const e = at(s, x0 + 1, y0); if (e && e.owner !== 'player') hitEnemy(s, e, damage, { element, chip: true }); }
      if (t === 0x1E + 0x28 + 0x1E) setAnim(p, 'idle');
      return t < 0x1E + 0x28 + 0x1E; } });
    return true;
  }
  if (L.name === 'ElecMan') { // DElecSwd (sub_80F09B8)
    const element = CHIP_DATA[chip.name]?.element || 'elec', x0 = p.x, y0 = p.y;
    p.state = 'chip'; p.stateT = 0; p.chip = { ...chip, lock: 1e9 }; setAnim(p, 's10');
    const blocked = x => { // sub_80F0BD2: stop with something on the panel ahead, or with no panel two ahead
      if (x + 1 > 5) return true;
      if (at(s, x + 1, y0) || s.enemies.some(o => o.hp > 0 && o.kind === 'coil' && covers(o, x + 1, y0))) return true;
      if (x + 2 > 5) return true;
      // third test: GetRandomRelativePanelFiltered with offset list 4 ((0,0), (0,-1), (0,+1)) round the panel ahead and the
      // enemy-held flag 0x4000000 — only its count is used, so nothing random: stop when an enemy stands on the panel ahead
      // or either panel diagonally ahead — the same three panels the slash covers (region 4).
      return foesOf(s).some(o => [-1, 0, 1].some(d => covers(o, x + 1, y0 + d)));
    };
    let fx = x0, phase = blocked(x0) ? 1 : 0, t1 = 0;
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => {
      if (phase === 0) { // dash 5 px a frame (0x50000), checking each new panel
        fx += 5 / 40; p.drawX = fx; const nx = Math.floor(fx + 0.5);
        if (nx !== p.x) { p.x = nx; if (blocked(nx)) { phase = 1; p.drawX = p.x; } }
        if (phase === 0) return true;
      }
      if (phase === 1) { // animation 0x11, 0x14 frames: the sword (region at the panel ahead, sound 0xB0, slash effect 0x16)
        phase = 2; t1 = h.t; setAnim(p, 's11'); s.events.push({ type: 'sound', id: 0xB0, game: 'bn6' });
        for (const d of [0, -1, 1]) { const e = at(s, p.x + 1, y0 + d); if (e && e.owner !== 'player') hitEnemy(s, e, damage, { element, chip: true, sword: true, paralyze: STATUS_FRAMES[0x10] }); } // region 4 (byte_80198F4): the column ahead; r7 0x1001 → status 0x10 (paralysis)
        const sx = p.x + 1; s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: f => { f.draw = { key: 'swordfx', seq: 'wide', t: f.t, x: sx, y: y0, z: 16 }; return f.t < 16; } }); // effect 0x16: sprite 0xC/0x14 animation 0
        return true;
      }
      if (phase === 2 && h.t >= t1 + 0x14) { phase = 3; t1 = h.t; setAnim(p, 's03'); p.x = x0; p.drawX = null; return true; } // animation 3: back home (3 frames)
      if (phase === 3 && h.t >= t1 + 3) { phase = 4; t1 = h.t; setAnim(p, 'idle'); return true; }
      if (phase === 4 && h.t >= t1 + 0x1E) { if (p.chip) p.chip.lock = p.stateT; return false; }
      return true; } });
    return true;
  }
  return false;
}
// A Link / Liberation Navi's power attack by Attack level (owner, 7 Dec 2026): levels 1–5 as their games give them; with
// AtkDoubl up to 10 — BN6's straight formula (base + step × level) just goes on, and BN5's 7 story steps (walked by
// round((level − 1) × 1.5)) keep climbing by their average gain per level from 1 to 5 (app-made).
export const linkLevel = s => Math.min(5 * (s.navi.patch?.atkDouble || 1), atkLevel(s));
export function linkStep(steps, lvl) {
  if (lvl <= 5) return steps[Math.round((lvl - 1) * 1.5)];
  return Math.round(steps[6] + (steps[6] - steps[0]) / 4 * (lvl - 5));
}
// BN4.5 partner specials (data/link-navis.mjs): BN4.5's partner command 2 runs these BN4 Navi attacks from the shared attack
// table (0x80B4550 = BN4 0x80EAEFC by index). Object behaviour from the BN4 CPU Navis' decoding (data/rules.mjs NAVI_AI);
// timings from the BN4.5 handlers; damage from the caller. Mirrored for the player's side. Where the BN4.5 AI picks a panel
// to warp to, the app picks it as noted.
function bn45Special(s, kind, damage, element) {
  const p = s.player, x0 = p.x, y0 = p.y, snd = id => s.events.push({ type: 'sound', id, game: 'bn4' });
  const lock = n => { p.state = 'chip'; p.stateT = 0; p.chip = { name: '#' + s.link.bAttack.name, lock: n, charge: true }; };
  const foes = () => s.enemies.filter(e => e.hp > 0 && e.owner !== 'player');
  const hitOnce = (h, x, y, opts = {}) => { const e = at(s, x, y); if (e && e.owner !== 'player' && !h.hit.includes(e)) { h.hit.push(e); hitEnemy(s, e, damage, { element, chip: true, ...opts }); } };
  const ownFree = test => { const out = []; for (let x = 0; x <= 2; x++) for (let y = 0; y < 3; y++) if (sideAt(s, x, y) === 'p' && standable(s, x, y) && !at(s, x, y) && !(x === p.x && y === p.y) && test(x, y)) out.push([x, y]); return out.length ? out[Math.floor(rng(s) * out.length)] : null; };
  const warpTo = (h, t0, dest) => { if (h.t === t0) setAnim(p, 's04'); if (h.t === t0 + 3 && dest) [p.x, p.y] = dest; if (h.t === t0 + 3) setAnim(p, 's03'); }; // animation 4 for 3, then 3 for 3 (the BN4.5 handlers' warp)
  const mine = (x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && sideAt(s, x, y) === 'p' && standable(s, x, y) && !(x === p.x && y === p.y ? false : at(s, x, y));
  if (kind === 'wind' || kind === 'fan') { // WindMan: his wind t4 0x41 (0x80AFB1A; BN4 WindMan's, 0x80E68F8): a gust every 13 frames, rows middle →
    // top → bottom; mode 0 (Wind, his special) from the front panel of the enemy area toward its back, mode 1 (Fan, B+Left as
    // BN4.5's other command) from its back edge toward him. One at a time; like the boss's, it blows until he flinches.
    const dir = kind === 'wind' ? 1 : -1; s.windMode = { dir, n: 0, t: 0 };
    for (const h of s.hazards) if (h.windT4) h.dead = true; let n = 0;
    (s.spawning || s.hazards).push({ kind: 'fn', owner: 'player', t: 0, windT4: true, step: h => {
      if (h.dead || p.state === 'flinch' || p.hp <= 0) return false;
      if (h.t % 13 === 0) { const y = [1, 0, 2][n % 3]; let x = 0; while (x <= 5 && sideAt(s, x, y) !== 'e') x++; if (x <= 5) (s.spawning || s.hazards).push({ kind: 'windgust', owner: 'player', fx: dir > 0 ? x : 5, y, dir, hit: [] }); n++; }
      return true; } });
    return;
  }
  if (kind === 'shooting') { // Bass: his boss's Shooting Buster (owner, 13 Dec 2026: show the attack, as the boss does; BN6 0x8102CF8):
    // aim (animation 0xA) for 18, then rapid fire (0xC; mapped to his rapid pose 0xB) — 7 rounds, 12 frames apart, each a
    // pair of enemy-area panels that flash and then burst (effect 0x54, sound 0xB9): the nearest enemy's panel first while he
    // is not in the last pair, the rest random outside it. Mirrored for your side; MegaMan's charge damage shared by 7.
    const lead = 18, gap = 12, rounds = 7, wait = 18;
    const area = () => { const out = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (sideAt(s, x, y) === 'e') out.push([x, y]); return out; };
    const pick = prev => {
      const out = (c, l) => !l.some(q => q[0] === c[0] && q[1] === c[1]);
      const t = foes().sort((a, b) => Math.abs(a.y - p.y) - Math.abs(b.y - p.y) || a.x - b.x)[0], first = t && out([t.x, t.y], prev) ? [[t.x, t.y]] : [];
      const rest = area().filter(c => out(c, prev) && out(c, first)).map(c => [rng(s), c]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
      return [...first, ...rest].slice(0, 2);
    };
    lock(lead + 1 + rounds * (gap + 1) + wait); setAnim(p, 's08');
    let cur = null, k = 0;
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: h => {
      if (h.t === lead) { setAnim(p, 's0d'); cur = pick([]); }
      if (h.t > lead && k < rounds) {
        const q = (h.t - lead - 1) % (gap + 1);
        h.lit = cur && (h.t >> 3) & 1 ? cur : null;
        if (q === gap) { h.lit = null; s.events.push({ type: 'sound', id: 0xB9 }); for (const [x, y] of cur) { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, damage, { element, chip: true }); s.effects.push({ kind: 'bfx', key: 'bombblast', seq: 'burst', x, y, z: 0, t: 0, life: 16, once: true }); } cur = pick(cur); k++; }
      }
      if (k >= rounds && h.t >= lead + 1 + rounds * (gap + 1)) { if (h.t === lead + 1 + rounds * (gap + 1)) setAnim(p, 'idle'); return h.t < lead + 1 + rounds * (gap + 1) + wait; }
      return true; } });
    return;
  }
  if (kind === 'waterbomb') { // AquaMan → attack 0x52 (0x80BDBA6 = BN4 AquaMan's small bomb): animation 0xF for 17; animation 7 and a water bomb
    // t3 0x23 from 24 px ahead, 12 up, 21 frames to 2 panels ahead: there and the panel beyond if it stands (region 2), aqua;
    // 11 frames, animation 0 for 21.
    lock(17 + 11 + 21); setAnim(p, 's0f'); p.animPlan = [[17, 's07'], [17 + 11, 'idle']];
    const tx = x0 + 2;
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, hit: [], step: h => {
      if (h.t < 17) return true;
      const k = (h.t - 17) / 21;
      if (k < 1) { h.draw = { key: 'bn4waterbomb', seq: 'fly', x: x0 + 0.6 + (tx - x0 - 0.6) * k, y: y0, z: 12 * (1 - k) + 24 * k * (1 - k), t: h.t - 17 }; return true; }
      if (tx <= 5 && standable(s, tx, y0)) { for (const x of [tx, tx + 1]) if (x <= 5) hitOnce(h, x, y0); snd(0x9E); }
      return false; } });
    return;
  }
  if (kind === 'punch') { // GutsMan's charge as his boss's punch (owner, 13 Dec 2026: the punch, in the pose where he lets the fist go). BN4
    // attack 9 (0x80F05BA): warp to the front-most free panel of his area in the nearest enemy's row; animation 0xF for 20, at 8 a hit on
    // the panel ahead and the fist (t3 0x1E, 4 px a frame, a hit on each panel it enters; the boss's V3 reach, app-picked) flies on down
    // the row; 20 more, then back home. (BN4.5's own attack 0x44 is the slam; swapped by the owner.)
    const near = foes().sort((a, b) => Math.abs(a.y - y0) - Math.abs(b.y - y0) || a.x - b.x)[0];
    let dest = [x0, y0]; if (near) for (let x = 5; x >= 0; x--) if (mine(x, near.y)) { dest = [x, near.y]; break; }
    const W = 6, hitAt = W + 8, end = W + 20 + 20;
    lock(end + 6); setAnim(p, 's04');
    let fx = null, cell = null;
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, hit: [], step: h => {
      const t = h.t;
      if (t === 3) { [p.x, p.y] = dest; setAnim(p, 's03'); }
      if (t === W) setAnim(p, 's0f');
      if (t === hitAt) { snd(0xA4); fx = p.x + 1; cell = fx; if (fx <= 5) hitOnce(h, fx, p.y); }
      if (fx !== null && fx <= 5.5) {
        fx += 4 / 40; const c = Math.round(fx);
        if (c !== cell) { cell = c; if (c <= 5) hitOnce(h, c, p.y); }
        h.draw = c <= 5 && standable(s, c, p.y) ? { key: 'bn4gutsfist', seq: 'fist', x: fx, y: p.y, z: 0 } : null;
        if (!h.draw) fx = 9;
      } else h.draw = null;
      if (t === W + 20) setAnim(p, 'idle');
      if (t === end) setAnim(p, 's04');
      if (t === end + 3) { [p.x, p.y] = [x0, y0]; setAnim(p, 's03'); }
      if (t === end + 6) { setAnim(p, 'idle'); return false; }
      return true; } });
    return;
  }
  if (kind === 'iceball') { // IceMan: his BN1 boss's ice ball (owner, 13 Dec 2026: the playable Navis take their boss's attack; BN1 t3 1 type 3,
    // 0x806F5F0 — BN4.5 gives him MegaMan's kit). The throw pose for 13, then the ball (sprite 0x9D, sound 0x77) arcs to the nearest
    // enemy's panel (the front panel of the enemy area in his row when none) in 40 frames (app timing, as the CPU's) and bursts
    // in a plus (0x806F78C: its panel, up, down, back, ahead); MegaMan's charge damage to each enemy caught, aqua.
    const near = foes().sort((a, b) => Math.abs(a.x - x0) + Math.abs(a.y - y0) - Math.abs(b.x - x0) - Math.abs(b.y - y0))[0];
    let tx = near ? near.x : -1, ty = near ? near.y : y0; if (!near) { for (let x = 0; x <= 5; x++) if (sideAt(s, x, y0) === 'e') { tx = x; break; } }
    lock(13 + 40 + 6); setAnim(p, 's12');
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, hit: [], step: h => {
      if (h.t === 13) s.events.push({ type: 'sound', id: 0x77, game: 'bn1' });
      if (h.t < 13 || tx < 0) return tx >= 0;
      const f = (h.t - 13) / 40;
      if (f >= 1) {
        for (const [dx, dy] of [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]]) { const x = tx + dx, y = ty + dy; if (x < 0 || x > 5 || y < 0 || y > 2) continue; hitOnce(h, x, y); (s.spawning || s.hazards).push({ kind: 'fn', owner: 'player', t: 0, step: g => { g.draw = { key: 'bn1iceball', seq: 'burst', t: g.t, x, y, z: 0 }; return g.t < 30; } }); }
        setAnim(p, 'idle'); return false;
      }
      h.draw = { key: 'bn1iceball', seq: 'ball', t: 0, x: x0 + (tx - x0) * f, y: y0 + (ty - y0) * f, z: 24 + 128 * f * (1 - f) };
      return true; } });
    return;
  }
  if (kind === 'stars') { // StarMan: an app-made star attack (owner, 13 Dec 2026: StarMan has no boss to take one from). He raises his arm
    // ('s12') and three shooting stars (BN6's meteor sprite, the Meteors chip's sound) fall one after another, 8 frames apart, on the
    // enemies nearest first (again from the first when there are fewer), each landing 20 frames after it starts; MegaMan's charge
    // damage shared by the 3.
    const order = foes().sort((a, b) => Math.abs(a.x - x0) + Math.abs(a.y - y0) - Math.abs(b.x - x0) - Math.abs(b.y - y0));
    let fx = -1; for (let x = 0; x <= 5; x++) if (sideAt(s, x, y0) === 'e') { fx = x; break; }
    const spots = [0, 1, 2].map(i => order.length ? [order[i % order.length].x, order[i % order.length].y] : [fx, y0]).filter(([x]) => x >= 0);
    lock(16 + 20 + 10); setAnim(p, 's12'); s.events.push({ type: 'sound', id: 371, game: 'bn6' });
    spots.forEach(([x, y], i) => s.hazards.push({ kind: 'fn', owner: 'player', t: -8 * i, hit: [], step: h => {
      if (h.t < 0) return true;
      const z = 120 * (1 - h.t / 20);
      if (h.t >= 20) { hitOnce(h, x, y); return false; }
      h.draw = { key: 'meteorfx', seq: 'fall', t: h.t, x: x + z / 80, y, z }; return true; } }));
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: h => { if (h.t === 36) { setAnim(p, 'idle'); return false; } return true; } });
    return;
  }
  if (kind === 'vine') { // PlantMan: his BN3 boss's thorn vine (owner, 13 Dec 2026: the playable Navis take their boss's attack; BN3 t3 0x55, 0x80E08E8 —
    // BN4.5 gives him MegaMan's kit). Animation 3-style cast for 43 with the target flashing in the last 16; the vine starts on the front
    // panel of the enemy area in his row; each segment grows 33 (hit live from 22), stands 50, withers 21, and after 40 reaches one
    // panel on toward the nearest enemy (rows first) while it stays in the enemy area. MegaMan's charge damage shared by 3 hits.
    let tx = -1; for (let x = 0; x <= 5; x++) if (sideAt(s, x, y0) === 'e') { tx = x; break; }
    lock(43 + 12); setAnim(p, 's12');
    const grow = (x, y) => {
      if (x < 0 || x > 5 || y < 0 || y > 2 || sideAt(s, x, y) !== 'e' || !standable(s, x, y)) return;
      (s.spawning || s.hazards).push({ kind: 'fn', owner: 'player', t: 0, hit: [], step: h => {
        h.draw = { key: 'bn3vine', seq: h.t < 33 ? 'grow' : h.t < 83 ? 'idle' : 'wither', t: h.t < 33 ? h.t : h.t < 83 ? h.t - 33 : h.t - 83, x, y, z: 0 };
        if (h.t >= 22 && h.t < 83) hitOnce(h, x, y);
        if (h.t === 40) { const n = foes().sort((a, b) => Math.abs(a.y - y) + Math.abs(a.x - x) - Math.abs(b.y - y) - Math.abs(b.x - x))[0]; if (n && (n.x !== x || n.y !== y)) { if (n.y !== y) grow(x, y + Math.sign(n.y - y)); else grow(x + Math.sign(n.x - x), y); } }
        return h.t < 104; } });
    };
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: h => {
      h.lit = h.t >= 27 && h.t < 43 && tx >= 0 && ((h.t >> 2) & 1) ? [[tx, y0]] : null;
      if (h.t === 43) { h.lit = null; snd(0xA3); if (tx >= 0) grow(tx, y0); setAnim(p, 'idle'); return false; }
      return true; } });
    return;
  }
  if (kind === 'thunder') { // ThunderMan → attack 0x57 (0x80BB8A8 = BN4 ThunderMan's charge, 0x80F22FC): animation 4 for 3; to the target panel,
    // animation 3 for 3; animation 7 for 33 (4 × 8: the panels ahead flash); t3 0x70 beam: a hit on every panel ahead in the
    // row for 12 frames (elec); 13; animation 0 for 20; back (animation 4 / 3). The AI picks the target ([r7+0x16]); the app
    // takes the front-most free panel of his area in the row of the nearest enemy (BN4's rule for the CPU, 0x80C3A44).
    const near = foes().sort((a, b) => Math.abs(a.x - x0) + Math.abs(a.y - y0) - Math.abs(b.x - x0) - Math.abs(b.y - y0))[0];
    let dest = [x0, y0]; if (near) for (let x = 5; x >= 0; x--) if (mine(x, near.y)) { dest = [x, near.y]; break; }
    const T = 3 + 3 + 33, end = T + 13 + 20;
    lock(end + 6); setAnim(p, 's04');
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, hit: [], step: h => {
      const t = h.t;
      if (t === 3) { [p.x, p.y] = dest; setAnim(p, 's03'); }
      if (t === 6) setAnim(p, 's07');
      h.lit = t >= 6 && t < T && (t - 6) % 8 < 4 ? [1, 2, 3, 4, 5].map(k => [p.x + k, p.y]).filter(([x]) => x <= 5) : null;
      if (t === T) snd(0x143);
      if (t >= T && t < T + 12) { h.draw = { key: 'bn4thunderbeam', seq: 'beam', x: p.x, y: p.y, z: 0, dx: 92, t: t - T }; for (let x = p.x + 1; x <= 5; x++) hitOnce(h, x, p.y, { element: 'elec' }); }
      if (t === T + 12) h.draw = null;
      if (t === T + 13) setAnim(p, 'idle');
      if (t === end) setAnim(p, 's04');
      if (t === end + 3) { [p.x, p.y] = [x0, y0]; setAnim(p, 's03'); }
      if (t === end + 6) { setAnim(p, 'idle'); return false; }
      return true; } });
    return;
  }
  if (kind === 'blade') { // MetalMan → attack 0x66 (0x80BD0B8 = BN4 MetalMan's blade, 0x80F3AB4): animation 7 for 25; animation 0x10 for 60, at 9 a
    // metal blade t3 0x8F, 16 up, 4 px a frame, along the path for his row (top: to the far corner, down the back column, back
    // along the bottom row; middle: straight across; bottom: mirrored), passing through; gone at a field object.
    // Warp first, as the boss does (0x80C7AF0 with no gears: a random free panel of his area off the middle row), and stay.
    const dest = ownFree((x, y) => y !== 1), W = 6;
    lock(W + 25 + 60); setAnim(p, 's04');
    let k = 0, fx = x0, fy = y0, path = null;
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, hit: [], step: h => {
      warpTo(h, 0, dest);
      if (h.t === W) { setAnim(p, 's07'); p.animPlan = null; fx = p.x; fy = p.y; path = [[[5, 0], [5, 2], [-1, 2, 1]], [[6, 1, 1]], [[5, 2], [5, 0], [-1, 0, 1]]][p.y]; }
      if (h.t === W + 25) setAnim(p, 's10');
      if (h.t < W + 25 + 9) return true;
      if (h.t === W + 25 + 9) snd(0xAB);
      const sp = 4, [tx, ty, through] = path[k] || []; if (tx === undefined) return false;
      const dx = tx - fx, dy = ty - fy;
      if (through) { if (dx) fx += Math.sign(dx) * sp / 40; else fy += Math.sign(dy) * sp / 24; }
      else { fx += Math.sign(dx) * Math.min(Math.abs(dx), sp / 40); fy += Math.sign(dy) * Math.min(Math.abs(dy), sp / 24); if (Math.abs(fx - tx) < 1e-9 && Math.abs(fy - ty) < 1e-9) { fx = tx; fy = ty; k++; } }
      const cx = Math.round(fx), cy = Math.round(fy);
      if (cx < 0 || cx > 5 || cy < 0 || cy > 2) return false;
      const o = at(s, cx, cy); if (o && o.owner === 'player') return false; // a field object stops it
      hitOnce(h, cx, cy);
      h.draw = { key: 'bn4metalblade', seq: 'spin', x: fx, y: fy, z: 16 };
      return true; } });
    return;
  }
  if (kind === 'press') { // JunkMan → attack 0x6F (0x80BD858 = BN4 JunkMan's press, 0x80F4200): animation 7 for 40; animation 0xA (sound 0x4B);
    // animation 0xF for 50: t3 0x98 sweeps the row from 48 px ahead at 10 px a frame, each panel it reaches takes a hit and the
    // panels behind it keep hitting until the attack ends; shake at 22.
    // Warp first, as the boss does (to MegaMan's row in his back column): here the nearest enemy's row, in the back column of
    // his area (x 0); stays.
    const near = foes().sort((a, b) => Math.abs(a.y - y0) - Math.abs(b.y - y0) || a.x - b.x)[0], W = 6;
    const dest = near && mine(0, near.y) && !(0 === x0 && near.y === y0) ? [0, near.y] : null;
    lock(W + 40 + 4 + 50); setAnim(p, 's04');
    let fx = 0, last = -1, yr = y0, xr = x0; const passed = [];
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, hit: [], step: h => {
      warpTo(h, 0, dest);
      if (h.t === W) { setAnim(p, 's07'); p.animPlan = [[40, 's0a'], [44, 's0f']]; xr = p.x; yr = p.y; fx = xr + 48 / 40; }
      const t = h.t - W - 44; if (h.t === W + 40) snd(0x14B); if (t < 0) return true;
      if (t === 22) { s.effects.push({ kind: 'shake', t: 0, life: 40 }); snd(0xA2); }
      if (t < 26) { fx += 10 / 40; const c = Math.round(fx); if (c !== last && c <= 5) { if (last > xr) passed.push(last); last = c; hitOnce(h, c, yr); } }
      for (const x of passed) hitOnce(h, x, yr); // t3 0x9B: the passed panels keep a hit box (one hit a target, like every attack object)
      h.draw = { key: 'bn4junkpress', seq: 'press', x: xr, y: yr, z: 0, dx: 80, t };
      return t < 50; } });
    return;
  }
  if (kind === 'spikes') { // WoodMan → attack 0x6B (0x80BE4B0 = BN4 WoodMan's big jump, 0x80F4DA0): 3 rounds (Param 3), 60 frames apart (the last
    // waits 10): 11 frames, then 3 or 4 wood spikes t3 7 on shuffled panels of the enemy area that always include the target's
    // panel: each flashes 31, rises with its hit for 11, stays 21, sinks 10.
    // First, as the boss does (0x80F4DA0): animation 4 for 6, a 54-frame jump (27 up, gravity 1; animation 0xF in the air) to
    // a random free panel of his area, landing shake 15 and animation 7, then animation 0xA for the rounds.
    const rounds = 3, per = 60, J = 6 + 54, dest = ownFree(() => true);
    lock(J + per * (rounds - 1) + 11 + 31 + 11 + 21 + 10); setAnim(p, 's04');
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => {
      if (h.t < J) {
        if (h.t === 6) { setAnim(p, 's0f'); p.airborne = true; }
        if (h.t >= 6) { const u = h.t - 6, k = u / 54; p.drawZ = Math.max(0, 27 * 4 * k * (1 - k)); if (dest) { p.drawX = x0 + (dest[0] - x0) * k; p.drawY = y0 + (dest[1] - y0) * k; } }
        if (h.t === J - 1) { if (dest) [p.x, p.y] = dest; p.drawX = null; p.drawY = null; p.drawZ = 0; p.airborne = false; setAnim(p, 's07'); s.effects.push({ kind: 'shake', t: 0, life: 15 }); snd(0xA2); }
        return true;
      }
      if (h.t === J) setAnim(p, 's0a');
      const k = Math.floor((h.t - J) / per), q = (h.t - J) % per;
      if (k < rounds && q === 11) {
        const area = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (sideAt(s, x, y) === 'e') area.push([x, y]);
        const tgt = foes().sort((a, b) => a.x - b.x)[0], n = 3 + Math.floor(rng(s) * 2), pick = [];
        if (tgt) pick.push([tgt.x, tgt.y]);
        const rest = area.filter(([x, y]) => !pick.some(([a, b]) => a === x && b === y));
        while (pick.length < n && rest.length) pick.push(rest.splice(Math.floor(rng(s) * rest.length), 1)[0]);
        for (const [x, y] of pick) if (standable(s, x, y)) spawn({ hit: [], step: g => {
          const t = g.t; if (t < 31) { g.lit = t % 16 < 8 ? [[x, y]] : null; return true; } g.lit = null;
          const u = t - 31; if (u < 11) hitOnce(g, x, y, { element: 'wood' });
          g.draw = { key: 'bn4woodspike', seq: u < 32 ? 'up' : 'down', x, y, z: 0, t: u < 32 ? u : u - 32 };
          return u < 42; } });
      }
      if (h.t >= J + per * (rounds - 1) + 11 + 31 + 11 + 21 + 10) { setAnim(p, 'idle'); return false; }
      return true; } });
    return;
  }
}

// Owner, 12 Dec 2026: a charge that hits one target several times shares MegaMan's charge damage among its hits (each hit
// = (Attack + 1) × 10 / hits, rounded), so its total matches everyone's. NumberMan's dice are the exception: each pip does
// 5 + 2.5 a level above 1 (5 … 15), so an average roll of 3.5 makes 17.5 at level 1 and 52.5 at level 5.
const LINK_HITS = { StarMan: 3, PlantMan: 3, SlashMan: 3, ChargeMan: 3, GroundMan: 3, GyroMan: 3, SearchMan: 5, WoodMan: 3, Bass: 7 };
function linkPowerAttack(s) {
  const p = s.player, L = s.link, B = L.bAttack, lv = atkLevel(s), damage = s.navi.chargeDamage === 'native' && L.name !== 'NumberMan' ? (B.steps?.length ? linkStep(B.steps, linkLevel(s)) : B.base + B.step * linkLevel(s)) /* engine 1.19: his own game's strength, each hit */ : s.navi.chargeDamage > 0 ? Math.max(1, Math.round(s.navi.chargeDamage / (LINK_HITS[L.name] || 1))) : L.name === 'NumberMan' ? Math.round(5 + 2.5 * (lv - 1)) : Math.max(1, Math.round(10 * lv / (LINK_HITS[L.name] || 1))); // owner, 12 Dec 2026: every playable Navi's charge does MegaMan's Charge Shot damage, (Attack + 1) × 10 (0x8011A7E), so all scale the same; the attack itself stays the Navi's (data keeps each game's own base / step)
  s.events.push({ type: 'chargeShot', link: L.name, name: B.name });
  if (L.name === 'HeatMan') { // HeatArm (sub_80F070E): animation 0x15 for 8 frames, then 0x10 and the floor flames (sub_80F08BA → sub_80C8DE0, burn 0x1E), 0x1E frames, idle
    const element = LINK_ELEMENT[1];
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#' + B.name, lock: 8 + 0x1E, charge: true }; setAnim(p, 's15');
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => {
      if (h.t === 8) {
        if (p.state === 'chip' && p.chip?.name === '#' + B.name) setAnim(p, 's10');
        const solid = (x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(s, x, y);
        if (solid(p.x + 1, p.y)) { // sub_80F08BA: nothing at all unless the panel ahead stands
          const cells = [[p.x + 1, p.y], ...[-1, 0, 1].map(d => [p.x + 2, p.y + d])].filter(([x, y]) => solid(x, y));
          for (const [x, y] of cells) spawn(linkFlame(s, x, y, damage, element, 0x1E));
        }
        return false;
      }
      return true; } });
    return;
  }
  if (L.name === 'SlashMan') { // TripleEdge (sub_80F0C48): animation 0xC for 0xF frames; kunai (sub_80F0E3A → sub_80D0996, t3 0x62)
    // on the panel ahead and the panels above and below him, each only if on the field; then 0x1E frames, idle
    const element = LINK_ELEMENT[0];
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#' + B.name, lock: 0xF + 0x1E, charge: true }; setAnim(p, 's0c');
    for (const [x, y] of [[p.x + 1, p.y], [p.x, p.y - 1], [p.x, p.y + 1]]) if (x >= 0 && x <= 5 && y >= 0 && y <= 2) s.hazards.push(linkKunai(s, x, y, damage, element));
    return;
  }
  if (L.name === 'EraseMan') { // HexSickle (sub_80F0FB4): animation 0x13 for 0x14 frames; animation 0x14, sound 0xC7, and 5 frames on the
    // region 0x705FF04 (region 4: the column) two panels ahead with effect 0x64 (sprite 0xC/0x14 animation 0, palette 6); 0x1E, idle
    const element = LINK_ELEMENT[0], x2 = p.x + 2, y0 = p.y;
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#' + B.name, lock: 0x14 + 0xA + 0x1E, charge: true }; setAnim(p, 's13');
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => {
      if (h.t === 0x14) { if (p.chip?.name === '#' + B.name) setAnim(p, 's14'); s.events.push({ type: 'sound', id: 0xC7, game: 'bn6' }); }
      if (h.t === 0x14 + 5) {
        for (const d of [0, -1, 1]) { const e = at(s, x2, y0 + d); if (e && e.owner !== 'player') hitEnemy(s, e, damage, { element, chip: true, sword: true }); }
        if (x2 <= 5) spawn({ step: f => { f.draw = { key: 'swordfx', seq: 'wide', t: f.t, x: x2, y: y0, z: 24, pal: 6 }; return f.t < 16; } });
      }
      return h.t < 0x14 + 5; } });
    return;
  }
  if (L.name === 'ChargeMan') { // CrazyLocomotive (sub_80F1198): untouchable (invulnerable 0xFFFF, body damage 0), animation 0xF, sound 0xE4,
    // running 6 px a frame (0x60000) for |7 − x| × 0x28 / 6 frames; at the first two panel centres a car (t3 0xAC) starts from his
    // panel; region 0x6050A01 on each new panel; a field panel he can't stand on stops him (animation 4 for 3, cars removed);
    // then he warps home (animation 3, 3 frames) and stands 0x1E
    const element = LINK_ELEMENT[1], x0 = p.x, y0 = p.y, SP = 6, T = Math.floor((6 - x0) * 40 / SP);
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#' + B.name, lock: 1e9, charge: true }; setAnim(p, 's0f'); p.intangible = true;
    s.events.push({ type: 'sound', id: 0xE4, game: 'bn6' });
    let phase = 0, t1 = 0, fx = x0, px = x0, cars = 0; const stop = { v: false };
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => {
      if (phase === 0) {
        const ox = fx; fx += SP / 40; const nx = Math.round(fx);
        if (Math.floor(fx) !== Math.floor(ox) && cars < 2) spawn(linkCar(s, x0, y0, cars++, damage, element, SP, stop)); // sub_800E708 → sub_80F14BC
        if (nx <= 5 && !linkSolid(s, nx, y0)) { phase = 1; t1 = h.t; setAnim(p, 's04'); stop.v = true; }
        else {
          p.drawX = fx; if (nx <= 5) p.x = nx;
          if (nx !== px) { px = nx; if (nx <= 5) { const e = at(s, nx, y0); if (e && e.owner !== 'player') hitEnemy(s, e, damage, { element, chip: true }); } }
          if (h.t + 1 >= T) { phase = 2; t1 = h.t; }
        }
        if (phase === 0) return true;
      }
      if (phase === 1 && h.t >= t1 + 3) { phase = 2; t1 = h.t; }
      if (phase === 2 && h.t === t1) { setAnim(p, 's03'); p.x = x0; p.drawX = null; p.intangible = false; return true; }
      if (phase === 2 && h.t >= t1 + 3) { phase = 3; t1 = h.t; setAnim(p, 'idle'); }
      if (phase === 3 && h.t >= t1 + 0x1E) { if (p.chip) p.chip.lock = p.stateT; return false; }
      return true; } });
    return;
  }
  if (L.name === 'SpoutMan') { // AquaHose (sub_80F153C): animation 0x13 for 8 frames; animation 0x14, a water bomb (t3 0x22 Param1 2) from his
    // panel, effect 0x2A (sprite 0x10/0x23 animation 0) on him, sound 0x12D; 0x1E, idle
    const element = LINK_ELEMENT[2], x0 = p.x, y0 = p.y;
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#' + B.name, lock: 8 + 0x1E, charge: true }; setAnim(p, 's13');
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => {
      if (h.t < 8) return true;
      if (p.chip?.name === '#' + B.name) setAnim(p, 's14');
      s.events.push({ type: 'sound', id: 0x12D, game: 'bn6' });
      spawn({ step: f => { f.draw = { key: 'bubblebomb', seq: 'splash', t: f.t, x: x0, y: y0 }; return f.t < 12; } });
      spawn(linkWaterBomb(s, x0, y0, damage, element));
      return false; } });
    return;
  }
  if (L.name === 'TomahawkMan') { // TomahawkSwing (sub_80F17C4, init tomahawkmanBPwrAtk_init_8012258): animation 0xF for 0x1E; animation 0x10,
    // sound 0x10A, and at the 10th frame region 0x700FF11 (list 0x11: the two columns ahead) with effect 0x33 (sprite 0xC/0x15
    // animation 1, z 0x10) on the panel ahead; after 0x1E, animation 7 for 0x1E, idle
    const element = LINK_ELEMENT[4], x0 = p.x, y0 = p.y;
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#' + B.name, lock: 0x1E * 3, charge: true }; setAnim(p, 's0f');
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => {
      const t = h.t, mine = p.chip?.name === '#' + B.name;
      if (t === 0x1E && mine) { setAnim(p, 's10'); s.events.push({ type: 'sound', id: 0x10A, game: 'bn6' }); }
      if (t === 0x1E + 10 && mine) {
        for (const [dx, dy] of [[1, 0], [1, -1], [1, 1], [2, 0], [2, -1], [2, 1]]) { const e = at(s, x0 + dx, y0 + dy); if (e && e.owner !== 'player') hitEnemy(s, e, damage, { element, chip: true, sword: true }); }
        spawn({ step: f => { f.draw = { key: 'tmhkchopfx', seq: 'chop', t: f.t, x: x0 + 1, y: y0, z: 16 }; return f.t < 24; } });
      }
      if (t === 0x1E * 2 && mine) setAnim(p, 's07');
      return t < 0x1E * 2; } });
    return;
  }
  if (L.name === 'TenguMan') { // ThrustTengu (sub_80F19D4, init sub_8012210): animation 0x16, sound 0xFB, regions 0x400FF01 on the 3 panels ahead
    // (byte_80F1B18: the first two hit modifier 3, the third none but status 0x10, paralysis), 0x1E frames; animation 7 for 0x14
    const element = LINK_ELEMENT[0], x0 = p.x, y0 = p.y;
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#' + B.name, lock: 0x1E + 0x14, charge: true }; setAnim(p, 's16');
    s.events.push({ type: 'sound', id: 0xFB, game: 'bn6' });
    for (let r = 1; r <= 3; r++) { const e = at(s, x0 + r, y0); if (e && e.owner !== 'player') hitEnemy(s, e, damage, r < 3 ? { element, chip: true } : { element, chip: true, hitFlags: 0, paralyze: STATUS_FRAMES[0x10] }); }
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: h => { if (h.t === 0x1E && p.chip?.name === '#' + B.name) setAnim(p, 's07'); return h.t < 0x1E; } });
    return;
  }
  if (L.name === 'GroundMan') { // DrillAttacker (sub_80F1BA8, init sub_80122DA: no element): animation 0xF, sound 0x14C, a drill t3 0xC6 on
    // the panels ahead above, level and below (byte_80F1E48: Param1 1 / 0 / 1, waits 0xC / 0 / 0x18), 0x46 frames; animation 7
    // for 0x14
    const element = LINK_ELEMENT[0], x0 = p.x, y0 = p.y;
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#' + B.name, lock: 0x46 + 0x14, charge: true }; setAnim(p, 's0f');
    s.events.push({ type: 'sound', id: 0x14C, game: 'bn6' });
    for (const [dy, kind, wait] of [[-1, 1, 0xC], [0, 0, 0], [1, 1, 0x18]]) if (x0 + 1 <= 5 && y0 + dy >= 0 && y0 + dy <= 2) s.hazards.push(linkDrill(s, x0 + 1, y0 + dy, kind, wait, damage, element));
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: h => { if (h.t === 0x46 && p.chip?.name === '#' + B.name) setAnim(p, 's07'); return h.t < 0x46; } });
    return;
  }
  if (L.name === 'DustMan') { // ScrapReborn (sub_80F1F18, init sub_80122C2: no element): animation 0x17, sound 0xFF, t3 0xB0 (sub_80DB800,
    // Param1 0) from his panel — the same scrap as DustCross's charge shot: slides 6 px a frame to the first panel holding an
    // enemy (or the back column) and smashes it, cracking it; 0x23 frames, then animation 0 for 0x1E
    const element = LINK_ELEMENT[0];
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#' + B.name, lock: 0x23 + 0x1E, charge: true }; setAnim(p, 's17');
    s.events.push({ type: 'sound', id: 0xFF, game: 'bn6' });
    s.hazards.push({ kind: 'formcrush', owner: 'player', fx: p.x + 1, y: p.y, speed: 6 / 40, stop: null, damage, element });
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: h => { if (h.t === 0x23 && p.chip?.name === '#' + B.name) setAnim(p, 'idle'); return h.t < 0x23; } });
    return;
  }
  if (L.name === 'ElecMan') { // Thunderbolt (sub_80F094C): animation 0x12 for 0x14 frames with a bolt (t3 0x64, sub_80F0B32 → sub_80D0F0C) on every panel an enemy holds (flag 0x4000000); animation 0x13 for 0x1E, idle
    const element = LINK_ELEMENT[3];
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#' + B.name, lock: 0x14 + 0x1E, charge: true }; setAnim(p, 's12');
    const cells = foesOf(s).map(e => [e.x, e.y]);
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: h => { if (h.t === 0x14 && p.state === 'chip' && p.chip?.name === '#' + B.name) setAnim(p, 's13'); return h.t < 0x14; } });
    for (const [x, y] of cells) s.hazards.push(linkBolt(s, x, y, damage, element));
    return;
  }
  if (L.name === 'ProtoMan') { // WideSword (power attack 0x32, sub_801206E): loc_80126EA loads chip 0x48 (WideSwrd) as the attack — its family,
    // timing and region — with the damage replaced by byte_80212D4[0x14] (60 + 20 × level)
    useChip(s, { name: '#WideSword', code: '*', def: chipBehaviour('WideSwrd'), data: CHIP_DATA.WideSwrd, damage, charge: true });
    return;
  }
  if (B.bn45) { bn45Special(s, B.bn45, damage, L.element || 'none'); return; } // BN4.5 partner specials that are BN4 Navi attacks
  if (B.def) { // a BN4.5 partner's special (data/link-navis.mjs): its own attack code, as a chip action
    useChip(s, { id: -1, name: '#' + B.name, code: '*', def: B.def, damage, element: L.element || 'none', charge: true });
    return;
  }
  if (B.soul) { // a BN5 Navi whose power attack init returns a Soul's charge family (BN5 0x800F370 table): the same attack code
    const d0 = chipBehaviour('#' + B.soul); useChip(s, { id: -1, name: '#' + B.name, code: '*', def: B.soulDef ? { ...d0, ...B.soulDef } : d0, damage, element: L.element || 'none', charge: true });
    return;
  }
  if (L.name === 'ShadowMan') { // power attack 0x24 (0x800F98E: damage index 0xE, Unk_03 1) → attack 9 (0x80F95F0): no collision, up to z 0xA0, sound
    // 0x107; animation 3 at z 0x30 for 3; animation 0xC, sound 0xB7, one shuriken (sub_80DD91A, t3 0xC2) at the first panel ahead
    // holding an enemy, own row first (sub_8016218, rows byte_8016298); 0xF, then animation 0xC for 0x14; animation 0, back on
    // the floor with his collision, 0x14
    const x0 = p.x, y0 = p.y, order = [[0, 1, 2], [1, 0, 2], [2, 0, 1]][y0];
    let tg = null; for (let x = x0 + 1; x <= 5 && !tg; x++) for (const y of order) { const e = at(s, x, y); if (e && e.owner !== 'player' && e.hp > 0) { tg = e; break; } }
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#' + B.name, lock: 1 + 3 + 0xF + 0x14 + 0x14, charge: true }; setAnim(p, 's03'); p.intangible = true; p.drawZ = 0xA0;
    s.events.push({ type: 'sound', id: 0x107, game: 'bn5' });
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => {
      const t = h.t;
      if (t === 1) p.drawZ = 0x30;
      if (t === 4) { setAnim(p, 's0c'); s.events.push({ type: 'sound', id: 0xB7, game: 'bn5' }); if (tg) spawn({ kind: 'shuriken', owner: 'player', at: s.tick, targets: [tg.id], every: 0, damage }); }
      if (t === 4 + 0xF + 0x14) { setAnim(p, 'idle'); p.drawZ = 0; p.intangible = false; }
      return t < 4 + 0xF + 0x14; } });
    return;
  }
  if (L.name === 'ToadMan') { // power attack 0x2E (0x800FA1C: damage index 0x16, aqua) → attack 8 (0x80F19D8): animation 4 for 4; gone (effect 0x5D,
    // sound 0xE2, no collision) for 0x1E; then on the panel before the first enemy ahead (0x80F1C20: columns from his own,
    // rows top first; that panel solid and free, 0xF800000 clear), animation 0x12 for 2 (sound 0xE1); animation 0x13 — at the
    // 8th frame region 0x4050201 on the panel ahead, 0xC; 5; animation 4 for 4; home, animation 3 for 4; animation 0 for 0x14.
    // No such panel → straight to animation 4 and home.
    const element = 'aqua', x0 = p.x, y0 = p.y;
    // 0x80F1C20: columns from the one ahead of him to the field's edge, rows top first; the first panel holding an enemy being (flag
    // 0x4000000 — not an object) whose panel behind it is a floor panel (0x10) with no being or object on it (0xF800000; he is gone
    // from his own panel by then). None → he comes straight back.
    let land = null; for (let x = x0 + 1; x <= 5 && !land; x++) for (const y of [0, 1, 2]) { const e = at(s, x, y); if (e && e.owner !== 'player' && e.kind !== 'coil' && linkSolid(s, x - 1, y) && !s.enemies.some(o => o.hp > 0 && covers(o, x - 1, y))) { land = [x - 1, y]; break; } }
    const puff = (x, y) => s.effects.push({ kind: 'bfx', key: 'bn5fx5d', seq: 'puff', x, y, z: 0, t: 0, life: 120, once: true }); // effect 0x5D (sprite 0x14/0x1E)
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#' + B.name, lock: 1e9, charge: true }; setAnim(p, 's04');
    let T = 0;
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: h => {
      const t = h.t;
      if (t === 4) { p.away = true; p.intangible = true; puff(x0, y0); s.events.push({ type: 'sound', id: 0xE2, game: 'bn5' }); }
      if (t === 4 + 0x1E) {
        if (land) { [p.x, p.y] = land; p.away = false; p.intangible = false; setAnim(p, 's12'); puff(p.x, p.y); s.events.push({ type: 'sound', id: 0xE1, game: 'bn5' }); T = t + 2; }
        else T = t - 1000;
      }
      if (T > 0 && t === T) setAnim(p, 's13');
      if (T > 0 && t === T + 8) { const e = at(s, p.x + 1, p.y); if (e && e.owner !== 'player') hitEnemy(s, e, damage, { element, chip: true }); }
      const end = T > 0 ? T + 0xD + 5 : 4 + 0x1E;
      if (t === end) { setAnim(p, 's04'); }
      if (t === end + 4) { [p.x, p.y] = [x0, y0]; p.away = false; p.intangible = false; setAnim(p, 's03'); }
      if (t === end + 8) setAnim(p, 'idle');
      if (t >= end + 8 + 0x14) { if (p.chip) p.chip.lock = p.stateT; return false; }
      return true; } });
    return;
  }
  if (L.name === 'MagnetMan') { // power attack 0x26 (0x800F9BA: damage index 8, elec) → attack 7 (0x80F1158): animation 0xC for 5 (counter 0xA);
    // a magnet missile t3 0x63 (0x80D26D4, Param1 4) 20 px ahead at z 0x10, 4 px a frame, turning toward its target's row at 0x26666
    // once level with or past it (0x80D2708); 0x1E, idle. Its target (AttackVars +0x2C) is cleared by the init (0x800F9CE), so the
    // missile's target pointer is null: 0x80D2716 reads the target's panel from address 0x12 / 0x13 (BIOS, open bus — 0x5E / 0xA3
    // or similar, far past the field), so it is never level and the missile flies straight down his row.
    const element = 'elec', x0 = p.x, y0 = p.y;
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#' + B.name, lock: 5 + 0x1E, charge: true }; setAnim(p, 's0c');
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => {
      if (h.t !== 5) return h.t < 5;
      const tg = null;
      let fx = x0 + 0.5, fy = y0, turned = 0;
      s.events.push({ type: 'sound', id: 0xFF, game: 'bn5' });
      spawn({ step: f => {
        if (!turned) { fx += 4 / 40; if (tg && tg.hp > 0 && Math.round(fx) >= tg.x && tg.y !== Math.round(fy)) { turned = Math.sign(tg.y - fy); fx = Math.round(fx); } }
        else fy += turned * 2.4 / 24;
        const x = Math.round(fx), y = Math.round(fy), e = at(s, x, y);
        if (e && e.owner !== 'player') { hitEnemy(s, e, damage, { element, chip: true }); s.effects.push({ kind: 'blast', x, y, t: 0 }); s.events.push({ type: 'sound', id: 0x85, game: 'bn5' }); return false; }
        f.draw = { key: 'bn5magmissile', seq: turned ? (turned < 0 ? 'up' : 'down') : 'side', t: f.t, x: fx, y: fy, z: 16 };
        return fx < 6.6 && fy > -0.6 && fy < 2.6; } });
      return false; } });
    return;
  }
  if (L.name === 'GyroMan') { // BN5 power attack 0x28 (0x800F9D6: damage 0x801D74F[2], attack 8 = 0x80F0B6E): animation 0x11 for 4 frames;
    // the tornado t3 0x1E (0x80C828C, as GyroSoul's) on the panel ahead, sound 0x103; 0x1E frames, idle. The tornado hits its
    // three steps 8 frames apart (0x80C82A2, offsets 0x80C82FC: ahead +0/+1/+2, then +1/+2, then +2), region 0x4705FF01.
    const element = 'none', x0 = p.x, y0 = p.y;
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#' + B.name, lock: 4 + 0x1E, charge: true }; setAnim(p, 's11');
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => {
      if (h.t === 4) {
        s.events.push({ type: 'sound', id: 0x103, game: 'bn5' });
        if (x0 + 1 <= 5) spawn({ step: f => {
          const k = Math.floor(f.t / 8);
          if (f.t % 8 === 1 && k < 3) for (const dx of [[0, 1, 2], [1, 2], [2]][k]) { const e = at(s, x0 + 1 + dx, y0); if (e && e.owner !== 'player') hitEnemy(s, e, damage, { element, chip: true }); }
          f.draw = { key: 'bn5tornado', seq: 'spin', t: f.t, x: x0 + 1 + 38 / 40, y: y0, z: -15 }; return f.t < 8 * 3 + 1; } });
      }
      return h.t < 4; } });
    return;
  }
  // not built yet: the plain charged buster, so the Navi still plays
  p.state = 'buster'; p.stateT = 0; setAnim(p, 'buster'); p.chargeShot = false;
  hitEnemy(s, rowTarget(s, p.x, p.y), 10 * atkLevel(s), { fx: 'charge' }); p.busterWait = busterWait(s, p);
}
// Patch Card parts (owner plan, 7 Dec 2026; src/battle/navicust.mjs PATCH_PARTS). The buster's Attack level is 1 + Attack +
// buster-up, doubled by AtkDoubl. Swapped chips go by chip family: level 1–4 the first chip, 5–9 the second, 10 the third.
// A charge swap rises from 10 at level 1 to the chip's full damage at 4, then each later chip hits at its full damage; a buster
// swap hits for its chip's damage × level ÷ 10 (all app-made, owner).
export const atkLevel = s => (1 + s.navi.attack + s.busterUp) * (s.navi.patch?.atkDouble || 1);
export const PATCH_FAMILY = { Sword: ['Sword', 'WideSwrd', 'LongSwrd'], Cannon: ['Cannon', 'HiCannon', 'M-Cannon'], Bomb: ['MiniBomb', 'EnergBom', 'MegEnBom'],
  Thunder: ['Thunder', 'Thunder2', 'Thunder3'], WideSht: ['WideSht1', 'WideSht2', 'WideSht3'], Spreadr: ['Spreadr1', 'Spreadr2', 'Spreadr3'],
  Heat: ['HeatShot', 'Heat-V', 'HeatSide'], Bubbler: ['Bubbler', 'Bub-V', 'BublSide'], Guard: ['Guard1', 'Guard2', 'Guard3'], Crack: ['CrakOut', 'DublCrak', 'TripCrak'] };
const patchStep = L => (L >= 10 ? 2 : L >= 5 ? 1 : 0);
const rampTo = (D, L) => Math.round(10 + (D - 10) * (Math.min(L, 4) - 1) / 3);
export function patchChargeChip(s, fam) {
  const L = atkLevel(s), k = patchStep(L), name = PATCH_FAMILY[fam][k], D = CHIP_DATA[name]?.damage || 0;
  return { id: -1, name, code: '*', damage: k ? D : rampTo(D, L), charge: true, patch: true };
}
export function patchBusterChip(s, fam) {
  const L = atkLevel(s), name = PATCH_FAMILY[fam][patchStep(L)], D = CHIP_DATA[name]?.damage || 0;
  return { id: -1, name, code: '*', damage: Math.round(D * Math.min(L, 10) / 10), charge: true, patch: true, buster: true };
}
function patchCharge(s) {
  const p = s.player, fam = s.navi.patch.chargeSwap;
  s.events.push({ type: 'chargeShot', patch: fam });
  if (fam === 'GutMG') { // GutsMan's machine gun (BN4 card 020): 8 rounds; their total rises to 40 at level 4
    const M = SOUL_PASSIVE.value.GutsSoul.mash, n = Math.max(1, Math.round(rampTo(40, atkLevel(s)) / M.rounds));
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#GutMG', lock: M.rounds * M.round, charge: true }; setAnim(p, 's07');
    for (let k = 0; k < M.rounds; k++) s.hazards.push({ kind: 'pbuster', owner: 'player', at: s.tick + 1 + k * M.round, damage: n });
    return;
  }
  useChip(s, patchChargeChip(s, fam));
}
// BN1 BstrGard / BstrBomb / BstrSwrd / BstrPnch (family 21, 0x80827E0): [stats +8] = chip 34 / 13 / 4 / 28 (table 0x80827DC) for the
// rest of the battle; the buster button then uses that chip (0x8058AD6, its ChipData power) and the buster doesn't charge (0x8056C2E).
// MetGuard (family 6, 0x8057B7C): the helmet (t3 7, sprite 0x6F), sound 0x8C, guarding from 8 frames for up to 0xB4 while a button is held.
// GutsPnch (BN1 60) plays as BN4's GutPnch1.
const BSTR = { MetGuard: null, MiniBomb: ['MiniBomb', 50], Sword: ['Sword', 80], GutsPnch: ['GutPnch1', 60] };
function bstrBuster(s) {
  const p = s.player;
  if (p.bstr === 'MetGuard') { p.state = 'guard'; p.stateT = 0; p.abilityTicks = 8 + 0xB4; p.metGuard = true; p.guardReflect = false; p.reflected = false; setAnim(p, 'idle'); s.events.push({ type: 'sound', id: 0x8C, game: 'bn1' }); return; }
  const [name, damage] = BSTR[p.bstr];
  useChip(s, { id: -1, name, code: '*', damage, buster: true });
}
function patchBuster(s) {
  const p = s.player, fam = s.navi.patch.busterSwap, L = Math.min(10, atkLevel(s));
  if (fam === 'Reflect') { const A = B_LEFT.Reflect; p.state = A.state; p.stateT = 0; p.abilityTicks = A.ticks; p.guardReflect = true; p.reflected = false; p.reflectDamage = null; setAnim(p, 'idle'); return; }
  if (fam === 'WaterGun') { // BN4 card 108: one panel, 100 power
    p.state = 'buster'; p.stateT = 0; setAnim(p, 'buster'); p.chargeShot = false; p.busterWait = busterWait(s, p);
    const e = at(s, p.x + 1, p.y); if (e && e.owner !== 'player') hitEnemy(s, e, Math.round(100 * L / 10), { element: 'aqua', fx: 'buster' });
    return;
  }
  useChip(s, patchBusterChip(s, fam));
}
// Combo recording (BN4 0x800ECFE at each chip use): chips counted for Dark Soul (ChipData +0xE bit 4, here: not DS_NEVER) used
// one after another from the same panel, each within 30 idle frames (0x1E, counted down by 0x800EE2E only in his normal state) of the last, make a chain;
// any other chip, a move between chips or the 30 frames running out ends it (0x800ED46). A chain of 2+ is kept (up to 8 a
// battle) with MegaMan's place relative to the enemy the first or second chip hit — the one nearer in rows, then in columns,
// the second on a tie (hits recorded by 0x800EE4C) — and its first 5 chips; no hit, no combo.
function comboChip(s, chip) {
  const p = s.player, C = (s.comboRec ??= { ids: [], hits: [], t: 0, pos: null });
  if (chip.darkSoulAI) return;
  const ok = chip.name?.[0] !== '#' && !chip.patch && !chip.pa && CHIP_DATA[chip.name] && !DS_NEVER.has(chip.name);
  if (!ok) return comboClose(s);
  if (C.ids.length && (C.pos[0] !== p.x || C.pos[1] !== p.y || C.ids.length >= 6)) comboClose(s);
  C.pos = [p.x, p.y]; C.ids.push(chip.name); C.t = 0x1E;
}
function comboClose(s) {
  const C = s.comboRec; if (!C || !C.ids.length) return;
  if (C.ids.length >= 2 && (C.hits[0] || C.hits[1])) {
    const d = [C.hits[0], C.hits[1]].map(h => h ? { ax: Math.abs(h[0] - C.pos[0]), ay: Math.abs(h[1] - C.pos[1]), dx: C.pos[0] - h[0], dy: h[1] - C.pos[1] } : { ax: 0xFF, ay: 0xFF });
    const k = d[0].ay < d[1].ay || (d[0].ay === d[1].ay && d[0].ax < d[1].ax) ? 0 : 1;
    if ((s.combos ??= []).length < 8) s.combos.push({ dx: d[k].dx, dy: d[k].dy, ids: C.ids.slice(0, 5) });
  }
  s.comboRec = { ids: [], hits: [], t: 0, pos: null };
}
function useChip(s, chip) {
  if (s.noChips || !chip) { if (s.queue) s.queue.length = 0; return; } // a story battle without chips (createBattle rules)
  if (chip.pa && !(s.paFormed ||= []).includes(chip.name)) s.paFormed.push(chip.name); // Story Mode's Library: a Program Advance registers when it is used, not when it is formed and cancelled
  const d5 = CHIP_DATA[chip.name];
  s.player.chargedAtChip = s.player.charge >= s.chargeTime; // AIData +0x28 = the charge when the chip button went (0x80B47EE); 0xFFFF = full (BN3 Punk reads it)
  if (chip.name === 'Serenade' && !s.navi.darkLicense && !s.enemies.some(o => o.hp > 0 && o.darkObj && o.darkOn)) { // BN3 0x80474CE / 0x80B5A4C: Serenade (and Bass / BassGS) need
    // the DarkLcns program (NaviStats +0x20, 0x803CCD4; not in the app) or DarkMan's object's flag; else action 0x15: a puff, sound 0xB6, 10 frames
    s.events.push({ type: 'chip', name: chip.name, ready: false }, { type: 'sound', id: 0xB6, game: 'bn3' }); s.effects.push({ kind: 'puff', x: s.player.x, y: s.player.y, t: 0 }); return;
  }
  if (d5?.game === 'bn5' && d5.family === 0x41 && d5.damage >= 1001 && d5.damage <= 1044 && !!s.chaos !== d5.damage >= 1023) { // BN5 SP chips need light, DS chips dark (Chaos Unison stands in for the dark side)
    s.events.push({ type: 'chip', name: chip.name, ready: false, dark: s.chaos ? 'noLight' : 'noChaos' }); s.effects.push({ kind: 'note', x: s.player.x, y: s.player.y, t: 0 }); return;
  }
  if (d5?.game === 'bn5' && CHAOS.value.chips[chip.name] && !chip.chaos) { // a BN5 Dark Chip from the folder (owner rule, 1 Dec 2026): it works only in Chaos Unison
    if (!s.chaos && !chip.darkSlot) { s.events.push({ type: 'chip', name: chip.name, ready: false, dark: 'noChaos' }); s.effects.push({ kind: 'note', x: s.player.x, y: s.player.y, t: 0 }); return; }
    const d = CHAOS.value.chips[chip.name];
    chip = { ...chip, damage: chip.damage ?? d.damage, element: d.element, data: { ...d5, ...d, name: chip.name }, def: CHAOS_BEHAVIOUR[chip.name] || chipBehaviour(chip.name) };
  }
  const d4 = d5?.game === 'bn4' ? d5 : null; // BN4 ChipData +0x15 (0x800D5D8): 1 Good-only (needs karma 470+), 2 Evil-only (under 470); else it fizzles: family 0x20 sub 4 (0x800C6D2: a puff 48 px up, sound 0x124)
  if (d4?.params?.[8] && (d4.params[8] === 1) !== (karmaBand(s.karma ?? KARMA_START) !== 'evil')) { s.effects.push({ kind: 'puff', x: s.player.x, y: s.player.y, t: 0 }); s.events.push({ type: 'sound', id: 0x124, game: 'bn4' }); s.events.push({ type: 'chip', name: chip.name, ready: false, karma: d4.params[8] === 1 ? 'good' : 'evil' }); return; }
  if (BN4_DARK_CHIPS.has(chip.name) || chip.darkSlot) { s.darkChip = true; if (s.bn4emo) s.bn4emo.value = 0; } // 0x800D5C8: the emotion value to 0 — Evil for the rest of the battle // karma: a Dark Chip used this battle (src/battle/karma.mjs)
  comboChip(s, chip);
  if (!chip.pa && !chip.darkSoulAI && !chip.patch && CHIP_DATA[chip.name] && !CHIP_DATA[chip.name].pa) (s.usedChips ??= {})[chip.name] = (s.usedChips[chip.name] || 0) + 1; // Dark Soul's chips: the PET's most used
  if (s.virusTrap && virusTrapSprings(s, chip)) return;
  const n0 = s.hazards.length, prev = s.srcChip; s.srcChip = chip.name;
  try { return useChipBody(s, chip); } finally { for (let i = n0; i < s.hazards.length; i++) s.hazards[i].srcChip ??= chip.name; s.srcChip = prev; }
}
// A BN4 virus's trap (src/battle/viruschips4.mjs, t4 0x2A). An element trap is a catcher on every panel (t3 0x4D); the first
// attack of his with its element that touches a panel springs t4 0x2B on the panels holding him (his chip still goes): taken
// here as the moment he uses a chip (charge shots included) of that element, or any hit of that element on an enemy.
// (AntiNavi is left out, owner 1 Dec 2026.) Never stops the chip.
function virusTrapSprings(s, chip) {
  const tr = s.virusTrap, d = (chip.name && CHIP_DATA[chip.name]) || {}, p = s.player;
  if (!s.enemies.some(e => e.id === tr.owner && e.hp > 0)) { s.virusTrap = null; return false; }
  if (tr.kind === 'element' && (chip.element ?? d.element) === tr.element) {
    s.virusTrap = null; s.events.push({ type: 'trap', chip: tr.name, enemy: true }); s.enemyName = { name: tr.name, at: s.tick };
    s.effects.push({ kind: 'blast', x: p.x, y: p.y, t: 0 }); hitPlayer(s, tr.damage, { element: tr.element });
  }
  return false;
}
function useChipBody(s, chip) {
  const p = s.player, def = chip.def || chipBehaviour(chip.name), data = chip.data || CHIP_DATA[chip.name] || { damage: 0, element: 'none' };
  if (s.link && s.link.chip?.name === chip.name && linkSpecial(s, chip)) return; // the Link Navi's own special chip // a Chaos attack brings its BN5 Dark Chip's data and behaviour
  if (isBeast(s) && !chip.lockedOn && !chip.charge && data.beastLock != null && def) { // sub_80EAD9C: the lock-on sequence
    p.state = 'lockjump'; p.stateT = p.lockSeq ? BEAST_LOCK.value.jump - BEAST_LOCK.value.chain : 0; p.lockChip = chip; setAnim(p, 'idle');
    p.lockSeq = p.lockSeq || { t: 0, chain: false }; p.lockSeq.window = BEAST_LOCK.value.window; return;
  }
  if (!String(chip.name).startsWith('#')) p.chipFlag = true; // set as the chip starts (BN4 0x80EECD6), before its effect runs
  s.events.push({ type: 'chip', name: chip.name, ready: !!def });
  if (!def) { s.effects.push({ kind: 'note', x: p.x, y: p.y, t: 0 }); return; } // effect not implemented yet
  if (def.kind === 'plus' || def.kind === 'puff') { // used on its own: the capsule pops (t4 0x14 via 0x8010488)
    p.state = 'chip'; p.stateT = 0; p.chip = { ...chip, lock: def.lock }; setAnim(p, 'idle');
    s.effects.push({ kind: 'capsule', x: p.x, y: p.y, t: 0, life: 16 }); return;
  }
  const SP4 = s.form?.soul?.game === 'bn4' ? SOUL_PASSIVE.value[s.form.name] || {} : {};
  if (chip.charged && SOUL_CHIP.value[s.form?.name]?.flame) // BN4 0x800D638: FireSoul's charged fire chip becomes family 0x19, 150 fire (Unk_0c 0x1E05)
    { s.events.push({ type: 'chargedChip', name: chip.name, flame: true }); return useChip(s, { id: -1, name: '#FireSoul', code: '*', damage: SOUL_CHIP.value.FireSoul.flame, element: 'fire', charge: true, flameCount: SOUL_CHIP.value.FireSoul.flameCount }); }
  if (SP4.chipHeal && chip.name?.[0] !== '#' && !(data.flags & 1) && data.icon !== 'recovery' && def.kind !== 'heal') { // BN4 0x80EED04: RollSoul, each chip used heals a tenth of max HP
    const h = Math.floor(p.maxHp / SP4.chipHeal); if (h > 0) { p.hp = Math.min(p.maxHp, p.hp + h); s.events.push({ type: 'heal', amount: h }); s.effects.push({ kind: 'heal', x: p.x, y: p.y, t: 0 }); }
  }
  if (s.navi.patch?.chipHeal && !chip.patch && chip.name?.[0] !== '#') { const h = s.navi.patch.chipHeal; p.hp = Math.min(p.maxHp, p.hp + h); s.events.push({ type: 'heal', amount: h }); s.effects.push({ kind: 'heal', x: p.x, y: p.y, t: 0 }); } // ChipHl40 (BN5 card A038 FlameMan: 40 HP on chip use)
  if (SP4.paralyzeChips && (data.flags & 2) && !(data.flags & 1) && SP4.paralyzeChips.includes(data.icon)) chip = { ...chip, paralyze: true }; // BN4 0x800C4C4: ThunderSoul's elec / no-icon attack chips, flag 0x4000
  let damage = (chip.damage ?? chipPower(s, data)) + (chip.bonus || 0); // 1001–1018: SP Navi chips (sub_8010AE4) // 1021: NumbrBl, sub_8010BF0 = HP mod 100
  const formBonus = damage > 0 && chip.name?.[0] !== '#' && !chip.buster && !chip.chaos ? formChipBonus(s, data, chip) : 0; // a Chaos attack: 0x800FE78 sets Unk_06 = 0, and none of 0x800FF48's doubles // sub_800EF34 (BN6) / 0x800D0A6 (BN5): AttackVars Unk_06, added after the charged double of Unk_08
  const mood = emotionOf(s);
  if (chip.charged && s.form?.a === 0x11 && (data.family === 0x53 || data.family === 0x54)) damage += 40; // sub_8012C7C: SlashCross charged (VarSwrd / NeoVari keep their attack)
  const formDouble = chip.charged && damage > 0 && ((s.form?.a === 0x1F && data.element === 'aqua') || (s.form?.a === 0x20 && data.element === 'wood') || (s.form?.color && data.element === s.form.element) || (s.link?.game === 'bn5' && !!LINK5_CHIP.value[s.link.name])); // sub_8012B4E / sub_8012AFA; BN5 Team Navi 0x80103D0
  if ((data.flags & 2) && damage > 0 && formDouble && !(mood === 'synchro' || mood === 'angry')) { damage *= 2; s.events.push({ type: 'chargedChip', name: chip.name }); }
  const soulC = chip.charged && s.form?.soul ? SOUL_CHIP.value[s.form.name] : null, real = chip.name?.[0] !== '#' && !chip.chaos;
  const atk = real && (data.flags & 2) && !(data.flags & 1); // an attack chip, not flag 1
  if (s.form?.soul) { // BN5 order (0x800FF48): charged double, then 0x801026C's one DAMAGE_DOUBLE (0x8000), then the Gyro flag
    if (soulC?.double && damage > 0) { damage *= 2; s.events.push({ type: 'chargedChip', name: chip.name }); } // 0x80103D0 (sound 0x87)
    damage += formBonus;
    if (real && (data.flags & 2) && damage > 0) {
      if (p.gyroNext) { if (atk && (data.icon === 'wind' || data.icon === 'none')) { damage *= 2; p.gyroNext = false; s.events.push({ type: 'soulBoost', soul: 'GyroSoul' }); } } // 0x8010302; while set, no emotion double
      else if (mood === 'synchro' || mood === 'angry') { damage *= 2; s.events.push({ type: 'emotionBoost', emotion: mood }); if (mood === 'synchro') s.emotion.mood = 0x80; else resetEmotion(s); } // emotion 2 / 3
      else if (s.form.name === 'TomahawkSoul' && atk && data.icon === 'wood' && panelType(s, p.x, p.y) === 'grass') { // 0x801032a: then the grass becomes a normal panel
        damage *= 2; setPanel(s, p.x, p.y, 'normal'); s.events.push({ type: 'soulBoost', soul: 'TomahawkSoul' });
      }
    }
    if (s.form.name === 'GyroSoul' && real && data.icon === 'wind' && !(data.flags & 1)) p.gyroNext = true; // 0x80102D2 (sound 0x167)
  }
  if (!s.form?.soul) damage += formBonus;
  if (chip.charged && s.form?.a === 0x0D) chip = { ...chip, paralyze: true }; // sub_8012C7C: + 0x4000 → status 0x10 (sub_8019F44)
  if (!s.form?.soul && (data.flags & 2) && damage > 0 && (mood === 'synchro' || mood === 'angry')) { // Full Synchro / Angry: double damage, then it's used up (sub_8012A38)
    damage *= 2; s.events.push({ type: 'emotionBoost', emotion: mood });
    if (mood === 'synchro') s.emotion.mood = 0x80; else resetEmotion(s);
  }
  if (s.form?.name === 'KnightSoul' && atk && sideAt(s, p.x + 1, p.y) !== 'p') p.invuln = Math.max(p.invuln || 0, SOUL_PASSIVE.value.KnightSoul.frontInvuln); // 0x8010392: the panel in front is not his: invincible 0x32 frames
  if (soulC && s.form.name === 'NapalmSoul' && damage > 0) { // 0x8010442: a charged fire chip's attack becomes family 0x4B (the napalm bomb)
    const N = SOUL_PASSIVE.value.NapalmSoul.bomb;
    let tx = null, ty = p.y; // 0x801265C: from 2 columns ahead, each column's rows in byte_80126D8 order, the first enemy; else 4 ahead
    find: for (let x = p.x + 2; x <= 5; x++) for (const y of SOUL_ROW_ORDER[p.y]) { const e = at(s, x, y); if (e && e.owner !== 'player' && e.hp > 0) { tx = x; ty = y; break find; } }
    if (tx == null) tx = p.x + 4;
    p.state = 'chip'; p.stateT = 0; p.chip = { ...chip, lock: N.lock }; setAnim(p, 'throw');
    s.hazards.push({ kind: 'napalmbomb', owner: 'player', x: p.x, y: p.y, tx, ty, start: s.tick + N.release, land: s.tick + N.release + N.flight, region: N.region, damage, element: 'fire' });
    s.events.push({ type: 'chargedChip', name: chip.name, napalm: true }); return;
  }
  const el = chip.element ?? data.element, element = el === 'none' ? undefined : el;
  s.chipSecondary = chip.secondary !== undefined ? chip.secondary : SECONDARY.chipIcon.value[data.icon] ?? null; // the chip's secondary element (off_80129E0 by icon); its hits carry it
  const paralyze = chip.paralyze ? val('chipParalyzeTicks') : 0;
  if (chip.charged && s.form?.a === 0x11 && data.family !== 0x53 && data.family !== 0x54) { // sub_8011CB4: the charged sword chip becomes the sword wave (family 0x41)
    const [region, panels] = SWORD_WAVE.value[data.family === 0x40 ? 0x11 : data.subfamily] || SWORD_WAVE.value[0];
    p.state = 'chip'; p.stateT = 0; p.chip = { ...chip, lock: 22 }; setAnim(p, 'slash');
    s.hazards.push({ kind: 'formwave', owner: 'player', at: s.tick + 4, fx: p.x + 1, y: p.y, region, speed: 8 / 40, life: panels * 5, damage, element });
    s.events.push({ type: 'chargedChip', name: chip.name }); return;
  }
  p.state = 'chip'; p.stateT = 0; p.chip = { ...chip, lock: def.lock }; setAnim(p, def.anim); p.animPlan = def.anims || null;
  if (ARM12[chip.name]) p.chip.bn4arm = { ...ARM12[chip.name], solo: true };
  if (def.kind === 'old' && !def.freeze) return oldAttack(s, chip, def, damage, element, { game: data.game, at, hitEnemy, foesOf, setPanel, breakPanel, crackPanel, panelType, panelAt, standable, rowTarget, REGIONS, rng, sideAt });
  if (def.kind === 'bn4') return bn4Attack(s, chip, def, damage, element, { at, hitEnemy, foesOf, setPanel, breakPanel, crackPanel, panelType, panelAt, standable, rowTarget, REGIONS, rng, sideAt });
  if (def.kind === 'shot') {
    if (def.at) s.hazards.push({ kind: 'pshot', owner: 'player', at: s.tick + def.at, name: chip.name, def, damage, element, paralyze }); // the action fires the shot def.at frames in
    else fireShot(s, def, damage, element, paralyze);
  }
  else if (def.kind === 'hburst') { const target = rowTarget(s, p.x, p.y); if (target) s.hazards.push({ kind: 'hburst', owner: 'player', x: target.x, y: target.y, left: data.params?.[0] || 10, next: s.tick + 1, damage, element }); } // t3 0x9E
  else if (def.kind === 'slash') {
    if (def.gusts) oldAttack(s, chip, { attack: 'airgust', release: def.gusts }, 0, element, { at, hitEnemy, foesOf, setPanel, breakPanel, crackPanel, panelType, panelAt, standable, rowTarget, REGIONS, rng, sideAt }); // BN3 AirSwrd: the slash's three air shots
    const home = [p.x, p.y];
    if (def.step) { // StepSwrd: step forward first (as far as `step` free panels), slash, then back
      let k = 0; while (k < def.step && p.x + k + 1 <= 5 && !at(s, p.x + k + 1, p.y) && standable(s, p.x + k + 1, p.y)) k++;
      if (def.exactStep && (p.x + def.step > 5 || at(s, p.x + def.step, p.y) || !standable(s, p.x + def.step, p.y))) k = 0; else if (def.exactStep) k = def.step; // BN3 StepCros (0x80B3858): only the destination panel is checked (floor 0x10000, no 0x38000000); else no step
      p.x += k; p.home = home;
    }
    let back = false;
    if (soulC?.sword && (data.family === 0x13 || SOUL_SWORDS.value.includes(chip.name))) { // BN5 sword family, AttackVars Unk_04 set
      const free = (x, y) => x >= 0 && x <= 5 && !at(s, x, y) && standable(s, x, y);
      if (soulC.sword === 'step' && free(p.x + 2, p.y)) { p.home = home; p.x += 2; } // 0x80125D4
      if (soulC.sword === 'behind') { // 0x8012538: the first enemy down the columns ahead, the free panel behind it
        find: for (let x = p.x + 1; x <= 5; x++) for (const y of SOUL_ROW_ORDER[p.y]) {
          const e = at(s, x, y); if (!e || e.owner === 'player' || e.hp <= 0) continue;
          if (free(x + 1, y)) { p.home = home; p.x = x + 1; p.y = y; back = true; s.effects.push({ kind: 'puff', x: home[0], y: home[1], t: 0 }); break find; }
        }
      }
      if (p.home) s.events.push({ type: 'chargedChip', name: chip.name, sword: soulC.sword });
    }
    p.facingBack = back;
    if (def.damageFromLostHp) damage = Math.min(500, p.maxHp - p.hp); // Muramasa: sub_8010BD0
    const fd = back ? -1 : 1;
    // The blade comes out first: the code counts a timer down from 0x15 and opens the hit area with the slash at 0xC (BN6 0x80EB8BC / 0x80EB940;
    // the same in BN4 and BN5), so 9 frames in; BN1 / BN2 measured 8 in the running games, BN3 taken as those. A flinch before that stops it.
    const me = p.chip, wait = def.wait ?? (['bn1', 'bn2', 'bn3'].includes(data.game) ? 8 : 9), secondary = s.chipSecondary ?? undefined;
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: h => {
      if (p.state !== 'chip' || p.chip !== me) return false;
      if (h.t < wait) return true;
      for (const [dx, dy] of def.area) hitEnemy(s, at(s, p.x + dx * fd, p.y + dy), damage, { element, paralyze, chip: true, secondary });
      if (def.slashFx) s.effects.push({ kind: 'slash', x: p.x, y: p.y, t: 0, area: def.slashFx, flip: !back, pal: def.slashPal || 0 }); // the game's slash, swinging right
      return false;
    } });
  }
  else if (def.kind === 'dragon') { const col = s.enemies.some(e => e.hp > 0 && e.owner !== 'player' && e.x > p.x) ? nearestEnemyColumn(s, p.x) : p.x + 1; s.hazards.push({ kind: 'dragon', owner: 'player', col, t: -2, pal: def.pal, damage, element, last: null }); }
  else if (def.freeze) startSpecial(s, chip.name, def, damage, element); // family 0x15: time stops, the name shows, then the effect
  else if (def.kind === 'place') { const r = def.release || 0; s.hazards.push({ kind: 'bomb', owner: 'player', x: p.x, y: p.y, tx: p.x + 3, land: s.tick + r + def.flight, start: s.tick + r, damage, element, place: def, sprite: def.sprite }); }
  else if (def.kind === 'throw') for (let k = 0; k < (def.count || 1); k++) { const r = (def.release || 0) + k * (def.every || 0); s.hazards.push({ kind: 'bomb', owner: 'player', x: p.x, y: p.y, tx: p.x + def.range, land: s.tick + r + def.flight, start: s.tick + r, damage, paralyze, element, region: def.region, hits: def.hits, seed: def.seed, special: def.special, def, pal: def.pal }); } // the ball leaves the hand on frame 9 (0x80EB69A)
  else if (def.kind === 'heal') { p.hp = Math.min(p.maxHp, p.hp + def.heal); s.events.push({ type: 'heal', amount: def.heal }); s.effects.push({ kind: 'heal', x: p.x, y: p.y, t: 0 }); } // effect object 6 (0x800E2FC): sprite 0x0C/0x12
  else if (def.kind === 'vulcan') for (let k = 0; k < def.hits; k++) s.hazards.push({ kind: 'pvulcan', owner: 'player', y: p.y, from: p.x, at: s.tick + (def.lead || 0) + k * def.gap, damage, element, paralyze });
  else if (def.kind === 'grab') startGrab(s, def, damage, element);
  else if (def.kind === 'firehit') { // sub_80CFE08: the first column ahead holding an enemy, a fist on each enemy there
    for (let x = p.x + 1, n = 0; x <= 5; x++, n++) { const col = [0, 1, 2].map(y => at(s, x, y)).filter(e => e && e.owner !== 'player'); if (!col.length) continue; for (const e of col) s.hazards.push({ kind: 'firefist', owner: 'player', x: p.x + 1 + Math.min(n, 2), y: e.y, hit: s.tick + 10, until: s.tick + 10 + 0x26, damage, element }); break; } // the drop column stops after two empty ones
  }
  else if (def.kind === 'sandworm') for (const e of s.enemies.filter(e => e.owner !== 'player' && e.hp > 0 && e.kind !== 'coil').slice(0, 4)) { // sandwormAttack_80DEDE0
    const bx = e.x + 1; if (bx > 5 || !standable(s, bx, e.y) || at(s, bx, e.y)) continue;
    s.hazards.push({ kind: 'sandworm', owner: 'player', bx, y: e.y, fx: bx, start: s.tick, last: bx, pal: data.params?.[0] || 0, damage, element });
  }
  else if (def.kind === 'golmhit') { // sub_80E4DD0: the nearest enemy-side panel in MegaMan's row
    let x = p.x + 1; while (x <= 5 && sideAt(s, x, p.y) === 'p') x++; if (x > 5) x = p.x + 1;
    s.hazards.push({ kind: 'golmfist', owner: 'player', x, y: p.y, start: s.tick, hit: s.tick + 4, until: s.tick + 4 + 0x2D, pal: data.params?.[0] || 0, damage, element });
  }
  else if (def.kind === 'justcone') s.hazards.push({ kind: 'golemhand', owner: 'player', x: 4, y: 1, start: s.tick, land: s.tick + 16, until: s.tick + 16 + 0x1E, damage, element }); // sub_80DB4B4: ROM panel (5, 2)
  else if (def.kind === 'colarmy') { // sub_80C9ECE: a soldier on every field object
    const objs = s.enemies.filter(e => e.kind === 'coil' && e.hp > 0); s.enemies = s.enemies.filter(e => !objs.includes(e));
    for (const o of objs) {
      const foe = x => { const e = at(s, x, o.y); return e && e.owner !== 'player' && e.kind !== 'coil'; };
      let ahead = false, behind = false; for (let x = 0; x <= 5; x++) if (foe(x)) { if (x > o.x) ahead = true; else if (x < o.x) behind = true; }
      const dir = ahead ? 1 : behind || o.x === 5 ? -1 : 1; // sub_80C9F18
      s.hazards.push({ kind: 'soldier', owner: 'player', x: o.x, y: o.y, dir, start: s.tick, damage, element });
    }
  }
  else if (def.kind === 'synctrgr') setMood(s, 0xFF); // sub_80EC44C
  else if (def.kind === 'flmhook') { // sub_80EA05C / sub_80EA0A0: two swings, 0x14 apart
    for (const [n, dx, a0, da] of [[0, 1, 0x16, -0x380], [1, 2, 0xF5, 0x380]]) s.hazards.push({ kind: 'flmhook', owner: 'player', n, col: p.x + 1 + dx, a: a0 << 8, da, start: s.tick + n * 0x14, life: 0x1E, last: null, hit: [], damage, element });
  }
  else if (def.kind === 'colforce') s.hazards.push({ kind: 'colforce', owner: 'player', col: 5, next: s.tick, damage, element }); // t4 0x80: app column 5 = ROM 6
  else if (def.kind === 'drill') s.hazards.push({ kind: 'drill', owner: 'player', start: s.tick, lead: def.lead, every: def.every, span: data.params?.[1] || 24, hold: def.hold, damage, element }); // sub_80ED374 (DarkDril: MegaMan holds Unk_0D = 60)
  else if (def.kind === 'darkmetr') s.hazards.push({ kind: 'darkmetr', owner: 'player', next: s.tick, every: def.every, left: def.base + def.perFlinch * Math.min(3, p.flinches || 0), up: def.up, jitter: def.jitter, panel: def.panel, down: def.down, damage, element }); // t4 0x46
  else if (def.kind === 'chaosplus') { // 0x800E198: +50 to the next attack chip in his hand (ChipData flag 2), else the pop
    const next = s.queue[0];
    if (next && (CHIP_DATA[next.name]?.flags & 2)) { next.bonus = (next.bonus || 0) + def.bonus; s.events.push({ type: 'chipBoost', name: next.name, bonus: def.bonus }); }
    s.effects.push({ kind: 'capsule', x: p.x, y: p.y, t: 0, life: 16 });
  }
  else if (def.kind === 'formdash') { s.hazards.push({ kind: 'formdash', owner: 'player', at: s.tick + def.at, frames: def.frames, x0: p.x, y: p.y, speed: def.speed / 40, last: null, damage, element }); p.invuln = Math.max(p.invuln || 0, def.lock); } // ChargeCross (family 0x56)
  else if (def.kind === 'formcrush') s.hazards.push({ kind: 'formcrush', owner: 'player', fx: p.x + 1, y: p.y, speed: def.speed / 40, stop: null, damage, element }); // DustCross: t3 0xB0
  else if (def.kind === 'formdrill') { // GroundCross (family 0x4D): leap in front of the nearest enemy in the row, drill 3 times 12 frames apart, back
    const foes = s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.y === p.y && e.x > p.x && !e.airborne).sort((a, b) => a.x - b.x);
    const tx = foes.length ? foes[0].x - 1 : [3, 4, 5].find(x => sideAt(s, x, p.y) === 'e') - 1;
    s.hazards.push({ kind: 'formdrill', owner: 'player', land: s.tick + def.leap, drill: s.tick + def.leap + def.settle, hits: def.hits, gap: def.gap, tx: Math.max(p.x, tx), y: p.y, home: [p.x, p.y], back: s.tick + def.lock - 3, damage, element });
    p.invuln = Math.max(p.invuln || 0, def.leap);
  }
  else if (def.kind === 'formwave') s.hazards.push({ kind: 'formwave', owner: 'player', at: s.tick + def.at, fx: p.x + 1, y: p.y, region: def.region, speed: def.speed / 40, life: def.life, damage, element }); // SlashCross: t3 0x96
  else if (def.kind === 'formbeam' && !s.effects.push({ kind: 'bfx', key: 'erasebeamfx', seq: 'beam', x: p.x, y: p.y, dx: 60, z: 0, t: -def.at, life: 0x46 })) {} // the beam (t3 0x9D: sprite 0x10/0x4C, 60 px ahead, 0x46 frames)
  else if (def.kind === 'formbeam') s.hazards.push({ kind: 'formbeam', owner: 'player', at: s.tick + def.at, until: s.tick + def.life, cells: Array.from({ length: def.reach }, (_, k) => p.x + 1 + k).filter(x => x <= 5), y: p.y, hit: [], damage, element }); // EraseCross: t3 0x9D → t3 0x8B
  else if (def.kind === 'soultarget') { // ColonelSoul (0x80BA54C: first enemy panel ahead in his row, else 3 ahead) / SearchSoul (0x8012E50)
    let tx = null, ty = p.y;
    if (def.target === 'row') { for (let x = p.x + 1; x <= 5 && tx === null; x++) if (at(s, x, p.y)) tx = x; if (tx === null && p.x + 3 <= 5) tx = p.x + 3; }
    else { // the nearest enemy ahead by column, the upper row on a tie; else behind
      for (const ahead of [true, false]) {
        const c = s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && (ahead ? e.x > p.x : e.x < p.x)).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x) || a.y - b.y);
        if (c.length) { tx = c[0].x; ty = c[0].y; break; }
      }
    }
    if (tx !== null && def.slashFx) s.effects.push({ kind: 'bfx', key: 'bn5colonelslash', seq: 'slash', x: tx, y: ty, z: 0, t: -def.at, life: 120, once: true }); // Colonel: effect 0x48 + Unk_03 at the target panel (0x80F8AA4; table 0x80DFC94 → sprite 0x10/0x1F animation 0)
    if (tx !== null) for (let k = 0; k < (def.hits || 1); k++) s.hazards.push({ kind: 'formarea', owner: 'player', at: s.tick + def.at + k * (def.gap || 0), x: tx, y: ty, region: def.region, damage, element, secondary: chip.secondary || undefined, sword: def.region === 0x1F, hitFx: def.hitFx });
  }
  else if (def.kind === 'soultornado' && !s.effects.push({ kind: 'bfx', key: 'bn5tornado', seq: 'spin', x: p.x + 1, y: p.y, z: -15, dx: 38, t: -def.at, life: def.gap * def.steps.length })) {} // the tornado (t3 0x1E 0x80C81xx, BN5 sprite 0x10/0x0C): on the panel ahead, 38 px further on and 15 down
  else if (def.kind === 'soultornado') def.steps.forEach((cols, k) => { for (const dx of cols) s.hazards.push({ kind: 'formarea', owner: 'player', at: s.tick + def.at + k * def.gap, x: p.x + 1 + dx, y: p.y, region: 1, damage, element }); }) // GyroSoul (t3 0x1E)
  else if (def.kind === 'soulmagnet') { // MagnetSoul (0x42): pull the row in, then a paralysing field on the panel ahead
    s.hazards.push({ kind: 'soulfield', owner: 'player', at: s.tick + def.at, until: s.tick + def.at + def.life, damage, element, hit: [], paralyze: STATUS_FRAMES[0x10] });
    for (const e of s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.y === p.y && !e.cells).sort((a, b) => a.x - b.x))
      while (sideAt(s, e.x - 1, e.y) === 'e' && standable(s, e.x - 1, e.y) && !at(s, e.x - 1, e.y) && e.x - 1 > p.x) { e.x--; e.drawX = e.x; }
  }
  else if (def.kind === 'bassshoot') { // Gold BassCross ShootingBuster (family 0x2E): 9 shots 6 frames apart, row offset from one random order (byte_80EDA00)
    const order = def.orders[Math.floor(rng(s) * def.orders.length)];
    for (let n = 0; n < def.shots; n++) s.hazards.push({ kind: 'bshot', owner: 'player', at: s.tick + def.first + n * def.gap, dy: order[n % 3], damage });
  }
  else if (def.kind === 'hellzwheel') { // Silver BassCross HellzRolling (family 0x47 → t3 0xC0): onto the first enemy-area panel ahead in his row
    let tx = null; for (let x = p.x + 1; x <= 5 && tx === null; x++) if (sideAt(s, x, p.y) === 'e') tx = x;
    if (tx !== null) s.hazards.push({ kind: 'hwheel', owner: 'player', x: tx, y: p.y, px: tx, py: p.y, start: s.tick + def.at, land: s.tick + def.at + def.drop, every: def.every, hits: def.hits, gap: def.gap, mode: null, t: 0, n: 0, cool: 0, damage });
  }
  else if (def.kind === 'soulcapsule') s.hazards.push({ kind: 'soulcapsule', owner: 'player', start: s.tick + def.at, x0: p.x, land: s.tick + def.at + def.flight, x: p.x + 3, y: p.y, sit: def.sit, damage, element });
  else if (def.kind === 'souldice') { const n = def.faces[Math.floor(rng(s) * 16)]; s.hazards.push({ kind: 'souldice', owner: 'player', start: s.tick + def.at, x0: p.x, bounce: def.bounce, land: s.tick + def.at + def.flight, boom: s.tick + def.at + def.flight + def.bounce + def.show, x: p.x + 3, y: p.y, n, damage, element }); }
  else if (def.kind === 'soulball' && !s.effects.push({ kind: 'bfx', key: 'bn5knightball', seq: 'ball', x: p.x, y: p.y, z: 16, t: -def.at, life: def.path.length, orbit: { r: 30, a0: Math.PI, da: 12 / 256 * 2 * Math.PI } })) {} // the ball on its chain (t3 0x17, BN5 sprite 0x10/0x47), 30 px out, 12/256 of a turn a frame from behind him
  else if (def.kind === 'soulball') { const seen = new Set(); def.path.forEach(([dx, dy], k) => { const key = dx * 8 + dy; if (seen.has(key)) return; seen.add(key); s.hazards.push({ kind: 'formarea', owner: 'player', at: s.tick + def.at + k, x: p.x + dx, y: p.y + dy, region: 1, damage, element }); }); }
  else if (def.kind === 'soulnotes') { // ToadSoul (t3 0x81)
    let ty = p.y; const foes = s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.x > p.x).sort((a, b) => (a.x - b.x) || (a.y - b.y)); if (foes[0]) ty = foes[0].y;
    s.hazards.push({ kind: 'soulnotes', owner: 'player', next: s.tick + def.at, x: p.x + 1, y: p.y, ty, every: def.every, life: def.life, damage, element, paralyze: STATUS_FRAMES[0x10] });
  }
  else if (def.kind === 'soulshots') for (let k = 0; k < def.shots; k++) s.hazards.push({ kind: 'soulshot', owner: 'player', at: s.tick + def.at + k * def.gap, fx: p.x + 1, y: p.y, region: def.region, damage, element }); // NapalmSoul (t3 0x12)
  else if (def.kind === 'flamechain') { // BN4 t3 9 (0x80CE2D8): each flame turns its hit on when its sprite reaches the flagged frame (0x80CE44C) and there spawns the next flame one panel on, count − 1 (Param1), until the count runs out or the panel is off the field
    const n = chip.flameCount ?? def.count;
    for (let k = 0; k < n; k++) { const x = p.x + 1 + k; if (x > 5) break;
      s.effects.push({ kind: 'bfx', ...def.fx, x, y: p.y, t: -(def.at + k * def.step) });
      s.hazards.push({ kind: 'formarea', owner: 'player', at: s.tick + def.at + (k + 1) * def.step, x, y: p.y, region: 1, damage, element: def.element || element }); }
  }
  else if (def.kind === 'formarea') s.hazards.push({ kind: 'formarea', owner: 'player', at: s.tick + def.at, x: p.x + (def.dx || 1), y: p.y, region: def.region, sword: def.sword, push: def.push, crack: def.crack, shake: def.shake, damage, element: def.element || element, fx: def.fx });
  else if (def.kind === 'poltergeist') { // BN4 JunkSoul (chip 0x17D, t4 0x72 → t1 0x58): only with a field object standing (0x80EA0DC)
    s.effects.push({ kind: 'dim', t: 0, life: def.at });
    s.hazards.push({ kind: 'poltergeist', owner: 'player', at: s.tick + def.at, damage, element });
  }
  else if (def.kind === 'windrack') s.hazards.push({ kind: 'windrack', owner: 'player', at: s.tick + def.hit, damage, element });
  else if (def.kind === 'elemsword') s.hazards.push({ kind: 'elemsword', owner: 'player', at: s.tick + 9, when: def.when, damage, element });
  else if (def.kind === 'sonic') s.hazards.push({ kind: 'widewave', owner: 'player', fx: p.x + 1, x: p.x + 1, y: p.y, speed: 8 / 40, damage, element, start: s.tick + 9, hit: [], sprite: 'swordwavefx', stop: !def.pierce }); // sub_80EF9A2 → t3 0x58
  else if (def.kind === 'apple') { const at0 = applePanel(s, null); if (at0) s.enemies.push({ id: s.nextId++, kind: 'coil', family: 'Apple', name: 'Apple', owner: 'player', sprite: 'bn5applefx', palette: 0, flip: true, x: at0[0], y: at0[1], drawX: at0[0], drawY: at0[1], hp: 1, maxHp: 1, noHp: true, anim: 'idle', animT: 0, state: 'idle', stateT: 0, flash: 0, life: 1e9, fruit: def.fruit, moves: def.moves }); }
  else if (def.kind === 'voltz') { const x = p.x + 3; if (x <= 5) s.hazards.push({ kind: 'voltz', owner: 'player', x, y: p.y, start: s.tick, pal: def.pal, every: def.every, damage, element, srcChip: s.srcChip }); }
  else if (def.kind === 'skully') s.hazards.push({ kind: 'skull', owner: 'player', x: p.x + 1, y: p.y, start: s.tick + 4, left: def.count - 1, every: def.every, pal: def.pal, hit: [], damage, element, srcChip: s.srcChip });
  else if (def.kind === 'hotbody') { s.hazards.push({ kind: 'hotbody', owner: 'player', start: s.tick, every: def.every, left: def.waves, lit: [[p.x, p.y]], done: [[p.x, p.y]], damage, element, srcChip: s.srcChip }); s.effects.push({ kind: 'hotflame', x: p.x, y: p.y, t: 0 }); }
  else if (def.kind === 'sidebub') for (const [dy, side] of [[-1, 1], [1, 2]]) { // BN5 t3 0x8F ×2 at frame 1: the panels ahead and above / below
    const y = Math.min(2, Math.max(0, p.y + dy)), dir = y === 2 ? -1 : y === 0 ? 1 : side === 1 ? -1 : 1;
    s.hazards.push({ kind: 'sidebub', owner: 'player', start: s.tick + 1, fx: p.x + 1, fy: y, x: p.x + 1, y, dir, per: def.per, moving: -1, damage, element, srcChip: s.srcChip });
  }
  else if (def.kind === 'suprspr') for (let i = 0; i < 3; i++) s.hazards.push({ kind: 'widewave', owner: 'player', fx: p.x, x: p.x, y: p.y, speed: def.speed / 40, damage, element, start: s.tick + 5 + 0xE * i, hit: [], stop: false }); // BN5 family 0x25 sub 1: 3 waves (0x80ED008), params[0] ≥ 6 pierce
  else if (def.kind === 'boxer') s.hazards.push({ kind: 'boxer', owner: 'player', start: s.tick + 1, n: 0, damage, element, srcChip: s.srcChip });
  else if (def.kind === 'shakpar') for (let i = 0; i < 3; i++) { const N = Math.trunc(0x500000 / def.speed); s.hazards.push({ kind: 'shakey', owner: 'player', fx: gamePx(0) * 0x10000, row: [2, 0, 1][i], ang: 0x8000, step: Math.trunc(0x10000 / N), v: def.speed, start: s.tick + 1 + 0xF * i, pal: def.pal, pierce: true, damage, element, srcChip: s.srcChip }); }
  else if (def.kind === 'cacdanc') s.hazards.push({ kind: 'cacdanc', owner: 'player', x: p.x, y: p.y, start: s.tick + 1, n: 0, pal: def.pal, drops: [], damage, element, srcChip: s.srcChip });
  else if (def.kind === 'wavepit') for (let y = 0; y < 3; y++) { // BN5 family 0x1A sub 19 (0x80DAF18): in each row the first panel from MegaMan's back edge with sea (0x20000) / lava (0x1000) / no floor (not 0x10)
    const want = [t => t === 'sea', t => t === 'lava' || t === 'volcano', t => t === 'broken'][def.wave];
    for (let x = 0; x <= 5; x++) if (want(panelType(s, x, y))) {
      if (def.wave !== 2) setPanel(s, x, y, 'normal'); // 0x800B2AE type 2
      s.hazards.push({ kind: 'wavepit', owner: 'player', x, y, start: s.tick + 1, pal: def.wave, mud: def.wave === 2, damage, element, srcChip: s.srcChip });
      break;
    }
  }
  else if (def.kind === 'cactbal') s.hazards.push({ kind: 'cactbal', owner: 'player', start: s.tick + 1, x: p.x, y: p.y, from: p.x, to: p.x + 2, legT: 0, legN: 0xF, hops: 0, back: false, lastHit: null, pal: def.pal, damage, element, srcChip: s.srcChip });
  else if (def.kind === 'woodnos') s.hazards.push({ kind: 'woodnose', owner: 'player', start: s.tick + 1, px: gamePx(p.x + 1), x: p.x + 1, y: p.y, damage, element, srcChip: s.srcChip });
  else if (def.kind === 'elcreel') s.hazards.push({ kind: 'elcreel', owner: 'player', start: s.tick + 1, fx: p.x + 1, x: p.x + 1, y: p.y, phase: 'fly', damage, element, srcChip: s.srcChip });
  else if (def.kind === 'cusvolt') { // BN5 family 0x27: the custom gauge drops 0x2000 (of 0x4000) at once; t3 0xB8 sits on the panel ahead from frame 5
    s.gauge = Math.max(0, s.gauge - val('customGaugeTicks') / 2);
    s.hazards.push({ kind: 'cusvolt', owner: 'player', start: s.tick + 5, end: s.tick + def.lock, last: null, damage, element, srcChip: s.srcChip });
  }
  else if (def.kind === 'aqwhirl') s.hazards.push({ kind: 'aqwhirl', owner: 'player', start: s.tick + def.at, fx: p.x + 1, fy: p.y, x: p.x + 1, y: p.y, leg: 0, v: def.speed, pal: def.pal, last: null, damage, element, srcChip: s.srcChip });
  else if (def.kind === 'markcan') s.hazards.push({ kind: 'markcursor', owner: 'player', ...markCursor(p), damage, element, def, srcChip: s.srcChip });
  else if (def.kind === 'pulsar') s.hazards.push({ kind: 'pulsar', owner: 'player', px: gamePx(p.x + 1), y: p.y, start: s.tick + 1, v: 8, damage, element, srcChip: s.srcChip });
  else if (def.kind === 'shakey') { const N = Math.trunc(0x500000 / def.speed); s.hazards.push({ kind: 'shakey', owner: 'player', fx: gamePx(p.x + 1) * 0x10000, row: p.y, ang: 0x8000, step: Math.trunc(0x10000 / N), v: def.speed, start: s.tick + 1, pal: def.pal, damage, element, srcChip: s.srcChip }); }
  else if (def.kind === 'slasher') p.slasher = { first: true, damage, element, def };
  else if (def.kind === 'katana') { // BN5 family 0x54: the column now, 2 ahead one slash (0x16 frames) later
    for (const dy of [-1, 0, 1]) hitEnemy(s, at(s, p.x + 1, p.y + dy), damage, { element, chip: true, hitFlags: 1 });
    s.effects.push({ kind: 'slash', x: p.x, y: p.y, t: 0, area: 'wide', flip: true });
    s.hazards.push({ kind: 'pslash', owner: 'player', at: s.tick + 0x16, x: p.x, y: p.y, cells: [[1, 0], [2, 0]], fx: 'long', damage, element, hitFlags: 3, srcChip: s.srcChip });
  }
  else if (def.kind === 'navrcycl') { // BN3 family 0x35 (0x80B4204): with no Navi chip used this battle (0x20380C0) it runs family 0x15 (a
    // puff, sound 0xB6); else special type 0x37 (0x80FC7C0) flashes and plays the recycle effect, then starts the last Navi chip
    // again with its power (0x80FC8BE)
    const L = s.lastAnyNavi;
    if (!L) { s.effects.push({ kind: 'puff', x: Math.min(5, p.x + 1), y: p.y, t: 0 }); s.events.push({ type: 'sound', id: 0xB6, game: 'bn3' }); }
    else { s.effects.push({ kind: 'flash', t: 0, life: 0x14 }); p.state = 'idle'; p.chip = null; useChip(s, { id: -1, name: L.name, code: '*', damage: L.damage, bonus: 0 }); }
  }
  else if (def.kind === 'vari') p.vari = { t: 0x30, prog: def.commands.map(() => 0), commands: def.commands, damage, bonus: chip.bonus || 0, code: chip.code }; // sub_80EF6FC
  else if (def.kind === 'moonblade') s.hazards.push({ kind: 'moonblade', owner: 'player', start: s.tick + 3, hit: [], damage, element });
  else if (def.kind === 'magcoil') s.hazards.push({ kind: 'magcoil', owner: 'player', x: p.x + 1, y: p.y, start: s.tick + 1, life: data.params?.[0] || 60, every: def.every });
  else if (def.kind === 'copydmg') s.hazards.push({ kind: 'copyshot', owner: 'player', x: p.x + 1, y: p.y, at: s.tick + 1 });
  else if (def.kind === 'batcan') for (let k = 0; k < def.shots; k++) s.hazards.push({ kind: 'batshot', owner: 'player', x: p.x + 1, y: p.y, at: s.tick + 5 + 15 * k, n: 0, damage, element }); // sub_80EC11C → t3 0x1
  else if (def.kind === 'lance') for (let y = 0; y < 3; y++) s.hazards.push({ kind: 'lance', owner: 'player', x: 5, y, start: s.tick, hit: s.tick + 6, until: s.tick + 8 + 0x14, damage, element }); // sub_80D2596: the back column, rows 1–3
  else if (def.kind === 'styleinvis') { p.invis = Math.max(p.invis || 0, def.frames); s.events.push({ type: 'sound', id: 0x91, game: 'bn3' }); } // Shadow Style's charge: Invis sub 1 (0x80B20C0), 80 frames
  else if (def.kind === 'fullcust') s.gauge = val('customGaugeTicks'); // sub_800AF34: SetCustGauge 0x4000
  else if (def.kind === 'boomer') s.hazards.push({ kind: 'boomer', owner: 'player', fx: 0, fy: 2, leg: 0, vx: def.speed[0] / 40, vy: def.speed[1] / 24, last: null, damage, element }); // from the bottom row's back corner
  else if (def.kind === 'wavearm') for (const dy of def.rows) { // WaveArm / PwrWave (family 0x31): shockwaves (t3 0x16) from the panel ahead
    const x = p.x + 1, y = p.y + dy;
    if (y >= 0 && y < 3 && x <= 5) s.hazards.push({ kind: 'wave', fromPlayer: true, owner: 'player', x, y, dir: 1, step: def.step, next: s.tick + def.step, damage, start: s.tick, hit: [], anim: 'medium' }); // byte_80C6B00 kinds 12–15: animation 1
  }
  else if (def.kind === 'shell') for (const y of def.rows || [p.y]) for (let k = 0; k < (def.count || 1); k++) {
    const x = def.fromX === 'self' ? p.x : def.fromX ?? p.x + 1, start = s.tick + k * (def.gap || 0);
    if (x <= 5 && standable(s, x, y)) s.hazards.push({ kind: 'shell', owner: 'player', fx: x, x, y, speed: def.speed / 40, pal: def.pal, sprite: def.sprite, seq: def.seq, toX: def.range ? x + def.range : 5, damage, element, start, hit: [] });
  }
  else if (def.kind === 'pulse') s.hazards.push({ kind: 'pulse', owner: 'player', x: p.x + 1, y: p.y, start: s.tick, hold: def.hold, region: def.region, pal: def.pal, pull: def.pull, paralyze: def.status === 'paralyze' ? STATUS_FRAMES[def.statusCode] : paralyze, damage, element, hit: [] });
  else if (def.kind === 'widewave') s.hazards.push({ kind: 'widewave', owner: 'player', fx: p.x, x: p.x, y: p.y, speed: def.speed / 40, damage, element, start: s.tick, hit: [], stop: !!def.stop }); // BN5 WideSht1–3: params[0] < 6 → ends at its first hit
  else if (def.kind === 'tankcan') {
    const target = rowTarget(s, p.x, p.y);
    if (target) hitEnemy(s, target, damage, { element, fx: 'explosion', chip: true });
    else for (const dy of [-1, 0, 1]) { // the back edge: the last column's three rows, cracked
      const y = p.y + dy; if (y < 0 || y > 2) continue;
      hitEnemy(s, at(s, 5, y), damage, { element, fx: 'explosion', chip: true });
      s.effects.push({ kind: 'blast', x: 5, y, t: 0 }); crackPanel(s, 5, y);
    }
  }
  else if (def.kind === 'machgun') s.hazards.push({ kind: 'machgun', owner: 'player', col: nearestEnemyColumn(s, p.x), row: 2, dir: -1, left: def.shots, every: def.every, next: s.tick + 10, damage, element });
  else if (def.kind === 'needles') {
    const foes = s.enemies.filter(e => e.hp > 0).slice(0, 3);
    if (foes.length === 2) foes.push(foes[0].hp < foes[1].hp ? foes[0] : foes[1].hp < foes[0].hp ? foes[1] : foes[Math.floor(rng(s) * 2)]);
    while (foes.length && foes.length < 3) foes.push(foes[0]);
    foes.forEach((e, k) => s.hazards.push({ kind: 'needle', owner: 'player', x: e.x, y: e.y, at: s.tick + def.delay + k * def.every, damage, element }));
  }
  else if (def.kind === 'tornado') {
    const bugsOn = [1, 2, 3, 7].filter(t => bug(s, t)).length + (bug(s, 9) ? 2 : 0); // stats set by the bug table, as sub_800FE52 counts them
    const spots = def.byBugs ? def.byBugs[Math.min(3, bugsOn)] : def.byFlinches ? def.byFlinches[Math.min(3, p.flinches || 0)] : [[0, 0]]; // DarkTorn: 0x80CAED8 by his flinches (battle byte 3)
    for (const [dx, dy] of spots) {
      const x = p.x + 2 + dx, y = p.y + dy;
      if (x > 5 || y < 0 || y > 2 || !standable(s, x, y)) continue;
      let el = element, dmg = damage, pal = def.pal ?? (def.byBugs ? 3 : 0); // palettes byte_80CA064: kind 1 → 0, Static → 3, fire 4, wood 1, aqua 5
      if (def.panelElement) { const k = { volcano: ['fire', 4], grass: ['wood', 1], ice: ['aqua', 5] }[panelType(s, x, y)]; if (k) { [el, pal] = k; dmg *= 2; setPanel(s, x, y, 'normal'); } }
      else if (def.panelElement && panelType(s, x, y) === 'sand') { dmg *= PANELS.sandStorm.value; s.events.push({ type: 'sandStorm' }); } // BN4: a sandstorm (0x80D305C)
      s.hazards.push({ kind: 'chiptwister', owner: 'player', x, y, start: s.tick + (def.wait || 0), every: def.every, life: def.life, damage: dmg, element: el, pal, art: def.art });
    }
  }
  else if (def.kind === 'reflector') { // Rflectr (family 0x2B, subfamily 0–2): the guard for params[0] frames; the first hit blocked is sent back
    p.state = 'guard'; p.stateT = 0; p.abilityTicks = def.ticks; p.bLeftGuard = false; p.guardReflect = true; p.reflected = false; p.reflectDamage = damage; p.crsShld = def.crs ?? null; setAnim(p, 'idle');
    return;
  }
  else if (def.kind === 'bubblestar') s.hazards.push({ kind: 'shell', owner: 'player', fx: p.x + 1, x: p.x + 1, y: p.y, speed: def.speed / 40, pal: 0, sprite: 'starfish', seq: 'idle', toX: 5, stopOnHit: true, bubble: true, damage, element, start: s.tick, hit: [] });
  else if (def.kind === 'corn') {
    const target = rowTarget(s, p.x, p.y);
    if (target) {
      if (standable(s, target.x, target.y)) setPanel(s, target.x, target.y, 'grass');
      const blast = (x, y) => s.hazards.push({ kind: 'multihit', owner: 'player', x, y, left: def.hits, next: s.tick, gap: def.every, damage, element });
      blast(target.x, target.y); impactSound(s, s.srcChip); // the corn bursts (0x70), hit or not
      for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) // the other grass panels of the enemy area
        if ((x !== target.x || y !== target.y) && sideAt(s, x, y) === 'e' && panelType(s, x, y) === 'grass') blast(x, y);
    }
  }
  else if (def.kind === 'sunbeam') s.hazards.push({ kind: 'sunbeam', owner: 'player', x: p.x + 2, y: p.y, start: s.tick + def.delay, end: s.tick + def.delay + def.frames, area: REGIONS[def.region], per: def.per, pal: def.pal, element });
  else if (def.kind === 'bees') {
    const foes = s.enemies.filter(e => e.hp > 0 && e.x > p.x).sort((a, b) => a.x - b.x || Math.abs(a.y - p.y) - Math.abs(b.y - p.y));
    s.hazards.push({ kind: 'bees', owner: 'player', fx: p.x + 1, fy: p.y, tx: foes[0]?.x ?? 6, ty: foes[0]?.y ?? p.y, speed: def.speed / 40, vspeed: def.vspeed / 24, hits: def.hits, every: def.every, pal: def.pal, t: 0, damage, element });
  }
  else if (def.kind === 'dollthunder') s.hazards.push({ kind: 'dollthunder', owner: 'player', x: p.x, y: p.y, start: s.tick + def.delay, end: s.tick + def.delay + def.frames, hit: [], damage, element });
  else if (def.kind === 'hockey') {
    const h = { kind: 'hockey', owner: 'player', x: p.x + 1, y: p.y, dx: 1, dy: 1, left: def.moves, every: def.every, t: 0, damage, element };
    if (h.x <= 5 && standable(s, h.x, h.y)) { s.hazards.push(h); const e = at(s, h.x, h.y); if (e) hitEnemy(s, e, damage, { element, chip: true }); }
  }
  else if (def.kind === 'logs') def.rows[p.y].forEach((top, i) => s.hazards.push({ kind: 'log', owner: 'player', fx: p.x + 2, rows: [top, top + 1], speed: def.speed / 40, land: s.tick + def.air + i * def.gap, start: s.tick + i * def.gap, damage, element }));
  else if (def.kind === 'airspin') {
    const free = (x, y) => x <= 5 && standable(s, x, y) && !at(s, x, y);
    if (free(p.x + 1, p.y)) s.hazards.push({ kind: 'airspin', owner: 'player', fx: p.x + 1, x: p.x + 1, y: p.y, to: p.x + 1, max: def.maxPanels, speed: def.speed / 40, wait: def.wait, every: def.every, left: def.hits, phase: 'glide', t: 0, damage, element, free });
  }
  else if (def.kind === 'trainarrow') {
    const arrow = (x, wait) => s.hazards.push({ kind: 'shell', owner: 'player', fx: x, x, y: p.y, speed: def.speed / 40, sprite: 'arrowfx', seq: 'fly', flip: false, lift: 16, fly: true, showWait: true, toX: 5, stopOnHit: true, damage, element, start: s.tick + wait, hit: [] });
    for (let x = p.x + 1, wait = def.first; x <= 5 && sideAt(s, x, p.y) === 'p'; x++, wait -= def.gap) arrow(x, wait);
    arrow(p.x, def.last);
  }
  else if (def.kind === 'yoyo') {
    const x0 = p.x + 1, path = [];
    for (let i = 0; i <= def.out; i++) path.push(x0 + i);
    for (let i = 0; i < def.hold; i++) path.push(x0 + def.out);
    for (let i = def.out - 1; i >= 0; i--) path.push(x0 + i);
    s.hazards.push({ kind: 'yoyo', owner: 'player', y: p.y, path, step: def.step, t: 0, damage, element, stopOnHit: def.stopOnHit, hold: def.hold, out: def.out });
  }
  else if (def.kind === 'thunder') s.hazards.push({ kind: 'thunder', owner: 'player', fx: p.x + 1, fy: p.y, dx: 0, dy: 0, legs: data.params?.[1] || def.legs, leg: def.leg, t: 0, start: s.tick, damage, element });
  else if (def.kind === 'burner') { let el = element, pal = 0; // BN5 ElemRage: 0x80EFDE4 by the panel under MegaMan
    if (def.elemRage) [el, pal] = ({ lava: ['fire', 0], sea: ['aqua', 1], ice: ['aqua', 1], grass: ['wood', 2], magnet: ['elec', 3] })[panelType(s, p.x, p.y)] || ['none', 4];
    s.hazards.push({ kind: 'flame', owner: 'player', x: p.x + 1, y: p.y, born: s.tick, life: def.life, spread: def.spread, wide: def.wide, crack: def.crack, damage, element: el, pal, overHoles: !!def.elemRage, hit: [] }); }
  else if (def.kind === 'crakout') s.hazards.push({ kind: 'crakout', owner: 'player', at: s.tick + def.at, cells: def.cells.map(([dx, dy]) => [p.x + dx, p.y + dy]) });
  else if (def.kind === 'busterup') { // sub_8010820: Navi stat 1 (Attack) + params[0], 9 at most; effect 0x31 at the arm, sound 0x119
    const atk = s.navi.attack + s.busterUp, up = Math.min(9, atk + (def.amount ?? 1));
    s.busterUp += up - atk; s.events.push({ type: 'busterUp', level: 1 + s.navi.attack + s.busterUp });
  }
  else if (def.kind === 'crack') for (const [dx, dy] of REGIONS[def.region || 1]) { // the panels of the area are lifted and sent down their rows
    const x = p.x + 1 + dx, y = p.y + dy;
    if (x <= 5 && y >= 0 && y < 3 && standable(s, x, y) && !at(s, x, y) && panelType(s, x, y) !== 'metal') { // BN4 metal can't be lifted
      setPanel(s, x, y, 'broken'); s.effects.push({ kind: 'panelbreak', x, y, t: 0 });
      if (CHIP_SOUND5[s.srcChip] == null) s.events.push({ type: 'sound', id: 0xDA, game: 'bn6' }); // t3 0x33 init: the panel is torn up
      s.hazards.push({ kind: 'crackshot', owner: 'player', fx: x, x, y, speed: def.speed, wait: def.wait || 0, damage, element, paralyze });
    }
  }
}

// Deletion (0x801746E → 0x80174BE): the enemy holds its hurt pose for 21 frames under two deletion bursts
// (effect object 3), then dissolves over 32 frames (mosaic t/2, alpha 16 − t/2).
export const DELETE = { hold: 21, fade: 32 };
// Banner lengths are estimated (the code that runs them was not traced).
export const BANNER = { start: 70, deleted: 90 };
function stepDying(s) {
  for (const e of s.enemies) {
    if (e.hp > 0 || e.kind === 'coil') continue;
    if (e.deadT === undefined) { e.deadT = 0; s.effects.push({ kind: 'deleteburst', x: e.x, y: e.y, t: 0, life: 22 }); }
    else if (e.deadT < DELETE.hold + DELETE.fade) e.deadT++;
  }
}

// ---------- area stealing (AreaGrab 0x80E0754, beam t3 0xF 0x80C6414) ----------
// Special chips (family 0x15 → t4 objects): object_timefreezeBegin, object_dimScreen, object_drawChipName, the chip's own step
// (`hold` frames), object_undimScreen, object_timefreezeEnd. The dim and name lengths are the AreaGrab estimates (GRAB).
function startSpecial(s, name, def, damage, element) {
  const p = s.player, start = GRAB.dim.value + GRAB.name.value;
  // BN4 Hole / DrkLine (t4 0x1F, entry 9 / 10 of 0x80E423C: type 11 = hole after 0x40): the panel ahead (selector 8) / every
  // panel of MegaMan's row (selector 4) not carrying panel flag 0x8000 — read here as one with someone on it (not traced).
  const free = (x, y) => x >= 0 && x <= 5 && !(x === p.x && y === p.y) && !at(s, x, y);
  // BN4 DrkStage (sub 59 → t4 0x6A, 0x80E987C → two t4 0x1F, entries 0xC / 0xD): every free panel of MegaMan's side → hole (type
  // 0xB; side 0 filter: no flag 0x20, no 0x8000) and every free enemy panel → poison (type 4, flag 0x20), both after 0x1E.
  if (def.kind === 'panels' && def.where === 'stage') { const all = [0, 1, 2, 3, 4, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => free(x, y) && standable(s, x, y));
    def = { ...def, cellsTyped: [...all.filter(([x, y]) => sideAt(s, x, y) === 'p').map(c => [...c, 'broken']), ...all.filter(([x, y]) => sideAt(s, x, y) === 'e').map(c => [...c, 'poison'])] }; }
  let cells = def.cellsTyped ? def.cellsTyped : def.kind === 'panels' && def.where === 'ahead' ? [[p.x + 1, p.y]].filter(([x, y]) => free(x, y))
    : def.kind === 'panels' && def.where === 'row' ? [0, 1, 2, 3, 4, 5].map(x => [x, p.y]).filter(([x, y]) => def.held ? standable(s, x, y) : free(x, y)) // held: BN2's lines change the panels people stand on too
    : def.kind === 'panels' && def.where === 'all' ? [0, 1, 2, 3, 4, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => standable(s, x, y))
    : def.kind !== 'panels' ? [] : def.where === 'self' ? [[p.x, p.y]] : [0, 1, 2, 3, 4, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => sideAt(s, x, y) === (def.where === 'enemy' ? 'e' : 'p') && (def.where !== 'enemy' || standable(s, x, y)));
  let hold = def.hold || 0, order = null; const sp0 = {};
  if (def.kind === 'geddon') { // every solid panel but MegaMan's (reserved), shuffled (ShuffleByteList_PrimaryRNG), one every 8 frames
    order = [0, 1, 2, 3, 4, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => standable(s, x, y) && !(x === p.x && y === p.y));
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng(s) * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    hold = 8 * order.length + 8;
  }
  if (def.kind === 'snake') { // sub_80D2CBE: holes on MegaMan's side, back column first
    order = [];
    for (let x = 5; x >= 0; x--) for (let y = 0; y < 3; y++) if (sideAt(s, x, y) === 'p' && !standable(s, x, y)) order.push([x, y]);
    hold = 1e6;
  }
  if (def.kind === 'grabback') { // sub_80E2D98: MegaMan's panels the enemy holds go back
    order = [0, 1, 2, 3, 4, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => x <= 2 && sideAt(s, x, y) === 'e');
    for (const [x, y] of order) { s.panels[y][x].side = 'p'; s.panels[y][x].stolenT = 0; s.effects.push({ kind: 'grabland', x, y, t: 0 }); }
    hold = order.length ? 0x1E + 0x1E * order.length + 0x3C : 0x1E;
  }
  if (def.kind === 'lifesync') { // sub_80E72C8
    const tgt = at(s, p.x + 2, p.y), others = tgt && !tgt.big && tgt.owner !== 'player' ? s.enemies.filter(e => e !== tgt && e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil' && !e.big) : [];
    order = others.length ? [tgt, ...others] : [];
    hold = order.length ? 0x14 + 0x3C + 0x1E : 0;
  }
  if (def.kind === 'sumnblk') { // sub_80E9164: a hole ahead; sub_80C18B0: the target
    const hx = p.x + 1, hole = hx <= 5 && !standable(s, hx, p.y);
    // candidates walked from the last opponent slot; one joins while its distance is no more than the nearest so far; then the
    // top-most row wins, a tie going to the later one
    const list = []; let near = Infinity;
    for (const e of s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil' && !e.cells).reverse()) {
      if (at(s, e.x - 1, e.y)) continue; const d = e.x - p.x; if (d < 2) continue;
      if (!list.length || d <= near) { list.push(e); near = d; }
    }
    let pick = null; for (const e of list) if (!pick || e.y <= pick.y) pick = e;
    order = hole ? [[hx, p.y], pick ? [pick.x - 1, pick.y] : null] : [];
    const emerge = 0x18 + 35 + 0x1E;
    hold = !hole ? 0 : order[1] ? emerge + 2 + 41 + 0xA + 26 + 0x10 + 0x10 : emerge + 0x10;
  }
  if (def.kind === 'metagel') { // BN5 t4 0x21: rows shuffled, the enemy's front panel of each
    const rows = [0, 1, 2]; for (let i = 2; i > 0; i--) { const j = Math.floor(rng(s) * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
    order = rows.map((y, k) => { let x = 0; while (x <= 5 && sideAt(s, x, y) !== 'e') x++; return x <= 5 ? { x, y, at: def.every * (k + 1) } : null; }).filter(Boolean);
    hold = order.length ? def.every * 3 + def.fall + 0x14 : 0;
  }
  if (def.kind === 'blinder' || def.kind === 'nrthwind' || def.kind === 'bugcurse') order = [];
  if (def.kind === 'jealousy') { // BN5 t4 0x36 (0x80E443C): N = the most chips held by an opponent (0x80E4562: a Navi's hand, else ChipsHeld +0x1A); N waves, one every 10 frames, on every panel holding an enemy body
    const n = Math.max(0, ...s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil').map(e => e.chipsHeld || (e.chip4 ? 1 : 0))); // a BN4 / BN5 virus holding its battle chip: ChipsHeld +0x1A = 1 until used
    order = Array.from({ length: n }, (_, i) => 1 + 10 * i);
    hold = n ? 10 * n + 0x5A : 0;
  }
  if (def.kind === 'blakwing') { // BN5 t4 0x54 (0x80E6920) → t3 0x7E (0x80D6230): a cave (t4 0x55) above each of columns 4–6 that has an enemy panel;
    // 18 wings (t3 0x7F), the first after 0x1E frames then one every 0xC, each from a different cave than the last (random); 0x3C after
    const caves = [3, 4, 5].filter(x => [0, 1, 2].some(y => sideAt(s, x, y) === 'e'));
    order = []; let i = caves.length ? Math.floor(rng(s) * caves.length) : 0;
    if (caves.length) for (let n = 0; n < 18; n++) { const r = caves.length > 1 ? Math.floor(rng(s) * (caves.length - 1)) + 1 : 0; i = (i + r) % caves.length; order.push({ at: 0x1E + 0xC * n, x: caves[i] }); }
    sp0.caves = caves; sp0.wings = [];
    hold = caves.length ? 0x1E + 0xC * 17 + 0x3C : 0;
  }
  if (def.kind === 'omegarkt') { // BN5 t4 0x79 (0x80E95BC) → t3 0xB9 (0x80DD4CC): from column 1 of the middle row, 0xA frames, then 4 px a frame;
    // on the first body a 3×3 blast (region 0xF); past the edge, the back column then the one before it (region 4, frames 2 and 5)
    let hitAt = null, x = 0;
    for (let k = 1; ; k++) { const px = gamePx(0) + 4 * k, cx = pxPanel(px); if (px + 0x9B > 2 * 0x9B) { hitAt = { k: 0xA + k, miss: true }; break; } const e = cx >= 0 && cx <= 5 ? at(s, cx, 1) : null; if (e && e.owner !== 'player') { hitAt = { k: 0xA + k, x: cx }; break; } }
    order = [hitAt]; hold = hitAt.k + (hitAt.miss ? 0x1E : 0) + 0x1E;
  }
  if (def.kind === 'holydrem') { // BN5 t4 0x59 → t1 0x1C (0x80BD728): MegaMan (animation 0xE) shoots at frame 3; then each holy panel, found from the
    // back column forward (rows top first, 0x80BD96C), turns normal (0x800B2AE) and adds a shot 10 frames later; 0x3C after the last
    const holy = []; for (let x = 5; x >= 0; x--) for (let y = 0; y < 3; y++) if (panelType(s, x, y) === 'holy') holy.push([x, y]);
    order = [{ at: 3 }, ...holy.map((c, i) => ({ at: 13 + 10 * i, holy: c }))];
    sp0.shots = []; hold = order[order.length - 1].at + 0x3C;
  }
  if (def.kind === 'bugcharg') { // BN5 t4 0x7C → t1 0x59 (0x80C3B50): MegaMan (animation 0xA) waits 0x28 frames, then one shot every 0xF frames:
    // 1 + one per bug stat that is set (0x80C3C6C: 0x31 processing, 0x13 panel, 0x14 buster, 0x16 and 0x18 HP, 0x1A colour, …), each cleared
    const n = 1 + [1, 3, 7].filter(t => bug(s, t)).length + (bug(s, 9) ? 2 : 0) + (bug(s, 0xB) || bug(s, 0xC) ? 1 : 0);
    order = Array.from({ length: n }, (_, i) => 0x28 + 0xF * i); sp0.shots = [];
    for (const t of [1, 3, 7, 9, 0xB, 0xC]) if (s.bugs) s.bugs[t] = 0; s.hpBug = null;
    hold = order[n - 1] + 0x1E + 1;
  }
  if (def.kind === 'phoenix') { // BN5 t4 0xD (0x80E1590): 0x1E frames, then t1 0x27 (0x80BFA70): the bird on column 1 fades in (0x10), 0x1E, then
    // 18 fireballs 8 frames apart at a shuffled list (0x80BFD3A): 12 picks from columns 3–4 and 6 from columns 2 / 5 (game), any row
    const A = [0x13, 0x23, 0x33, 0x14, 0x24, 0x34], B = [0x12, 0x22, 0x32, 0x15, 0x25, 0x35], list = [];
    for (let i = 0; i < 12; i++) list.push(A[Math.floor(rng(s) * 6)]); for (let i = 0; i < 6; i++) list.push(B[Math.floor(rng(s) * 6)]);
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng(s) * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    const f0 = 0x1E + 1 + 0x10 + 0x1E;
    order = list.map((b, i) => ({ at: f0 + 8 * i, x: (b & 7) - 1, y: (b >> 4) - 1 }));
    sp0.heal = f0 + 8 * 17 + 0xF + 0x10 + 0x1E + 0x1E; sp0.f0 = f0;
    hold = sp0.heal + 0xA + 1;
  }
  if (def.kind === 'poltrgst') { // BN5 t4 0x72 → t1 0x58 (MegaMan, animation 0xC) → t4 0x73 (0x80E8CFC)
    // every field object (0x80E8CA0 leaves out types 0xD2 0xD3 0xDA 0xE4 0xE5 0xE7), front column first then top row first;
    // object i: rises to 64 px in 0x20 frames (0x801402C), shakes 0x1E + 0x14 × i (+0x1E), then flies at 8 px a frame
    // (0x800D6A0) to a random panel holding an enemy body (0x800D5FE) and hits it (0x6050001)
    const foes = () => { const c = []; for (const e of s.enemies) if (e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil') for (const [x, y] of e.cells || [[e.x, e.y]]) c.push([x, y]); return c; };
    const objs = s.enemies.filter(e => e.kind === 'coil' && e.hp > 0).sort((a, b) => b.x - a.x || a.y - b.y);
    order = objs.map((o, i) => {
      const c = foes(), [tx, ty] = c.length ? c[Math.floor(rng(s) * c.length)] : [5 - Math.floor(rng(s) * 3), Math.floor(rng(s) * 3)];
      const dx = (tx - o.x) * 40, dy = (ty - o.y) * 24, fly = Math.max(1, Math.floor(Math.floor(Math.sqrt(dx * dx + dy * dy)) / 8));
      const go = 0x20 + 0x1E + 0x14 * i; return { obj: o, x0: o.x, y0: o.y, tx, ty, go, fly, hit: go + fly };
    });
    hold = order.length ? Math.max(...order.map(q => q.hit)) + 1 + 0x1E : 0x1E;
  }
  if (def.kind === 'rainyday') { // BN5 0x80E9128: the first column ahead holding an enemy body, rows top first
    let tgt = null;
    find: for (let x = p.x + 1; x <= 5; x++) for (let y = 0; y < 3; y++) { const e = at(s, x, y); if (e && e.owner !== 'player' && e.kind !== 'coil') { tgt = [x, y]; break find; } }
    const seas = []; for (let x = 5; x >= 0; x--) for (let y = 0; y < 3; y++) if (sideAt(s, x, y) === 'p' && panelType(s, x, y) === 'sea') seas.push([x, y]);
    order = tgt ? [tgt, ...seas] : [];
    hold = tgt ? 0x1B + 0xA * (seas.length + 1) + 0x14 + 0x19 : 0;
  }
  if (def.kind === 'colorpoint') { // sub_80E650A: the enemy's front panel in each row
    order = [];
    for (let y = 0; y < 3; y++) { let x = 0; while (x <= 5 && sideAt(s, x, y) !== 'e') x++; if (x <= 5 && standable(s, x, y) && !at(s, x, y)) order.push({ x, y, z: 0, t: 0, v: 0, fx: x * 40, fy: y * 24 }); }
    for (const q of order) { const c = s.panels[q.y][q.x]; c.side = 'p'; c.stolenT = GRAB.returnTicks.value; s.events.push({ type: 'grab', x: q.x, y: q.y }); }
    hold = order.length ? 1e6 : 0;
  }
  if (def.kind === 'meteors') { // sub_80E42AA: back column first, rows top to bottom, while the column has enemy panels
    order = [];
    for (let x = 5; x >= 0; x--) { const col = [0, 1, 2].filter(y => sideAt(s, x, y) === 'e'); if (!col.length) break; for (const y of col) order.push([x, y]); }
  }
  if (def.kind === 'mine') { // sub_80CDF18: free solid enemy panels, shuffled
    order = [0, 1, 2, 3, 4, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => sideAt(s, x, y) === 'e' && standable(s, x, y) && !at(s, x, y));
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng(s) * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  }
  let cursor = null;
  if (def.kind === 'cursor') { // Magnum: from the front enemy column (sub_800D5F0)
    let fx = 5; while (fx > 0 && [0, 1, 2].some(y => sideAt(s, fx - 1, y) === 'e')) fx--;
    cursor = def.cursor === 'square' ? { x: 4, y: 0, phase: 0, front: 0 } : def.cursor === 'circgun' ? { x: 5, y: 0, vx: -1, vy: 1, phase: 0, wait: 2, shots: [], left: null, life: 0x168 } : { x: fx, y: 1, phase: 0, front: fx };
    hold = 1e6; // ends when it fires
  }
  s.timestop = { name, t: 0, start, special: { name, def, damage, element, cells, order, cursor, ...sp0 }, end: start + hold + GRAB.dim.value, beams: [], cells: [] };
}
// Navi chips (t4 0x10): MegaMan leaves for 0x1E frames, the Navi's script runs, 0x1E frames, undim.
// BN5 Navi chip SP (1001–1022) / DS (1023–1044) power (0x800E730): in the story it grows with a save counter (SP: 0x203E560
// against 0x800E93C; DS: 0x800931C) through 0x801D27E; the app uses the game's fixed NetBattle values (SP 0x800E964 / Roll SP
// 0x800E8DA 50 / Django SP 0x800E9AC 200; DS 0x800E9F4), as no save exists here.
const BN5_SP = [50, 220, 80, 45, 200, 150, 120, 230, 85, 70, 250, 300, 140, 190, 200, 80, 80, 220, 230], BN5_DS = [40, 180, 70, 35, 180, 120, 100, 200, 70, 50, 200, 250, 120, 160, 160, 60, 70, 180, 180, 180, 180, 150];
// BN4 power codes (0x8019348 → table 0x8019380[power − 1000]): 1001–1022 SP Navi chips (0x801949E) take row power − 1001 of
// 0x8018B48 (11 columns) at the column picked by the saved deletion time, or column 5 in a NetBattle — used here, as for BN5;
// 1023–1044 DS chips (0x8019518) take row power − 1023 at column 10 − (holes — type 0xB — in both areas, at most 10);
// 1046 DrkCanon (0x80195AE) max HP − HP (at most 999); 1047 RedSun / 1048 BlueMoon (0x80195CE / 0x8019606) 200 in a NetBattle
// (the story's value grows with a battle counter) — used here; 1049 NumbrBl (0x801963E) HP mod 100.
// BN4 Navi chips: Param1 = params[3] (0, SP 3, DS 4); palette 0x800B950(k) = [0, 0, 0, 2, 3][Param1] × [1, 2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 1, 2][k].
const bn4Tier = sp => CHIP_DATA[sp.name]?.params?.[3] ?? 0;
const bn4NaviPal = (k, v) => ([0, 0, 0, 2, 3][v] ?? 0) * ([1, 2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 1, 2][k] ?? 1);
function shuffled(s, list) { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(rng(s) * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; }
function bn4Appear(s, A, j, S, END) { // a BN4 Navi chip's t1: animation 3 and sound 0xB0 for 5, animation 0 until its attack; animation 4 for the last 5
  if (j === 0) { A.visible = true; A.anim = 'appear'; s.events.push({ type: 'sound', id: 0xB0, game: 'bn4' }); }
  if (j === 5) A.anim = 'idle';
  if (j === END - 5) A.anim = 'vanish';
  if (j === END) A.visible = false;
}
// A chip's power with its power code (≥ 1001) resolved, as the battle hand holds it.
export function chipPower(s, data) {
  const p = s.player;
  return (data.game === 'bn4' && data.damage > 1000 ? bn4Power(s, data.damage) : data.game === 'bn5' && data.damage >= 1001 && data.damage <= 1044 ? BN5_NAVI_DAMAGE(data.damage) : data.damage === 1021 ? p.hp % 100 : data.damage >= 1001 && data.damage <= 1018 ? SP_DAMAGE[data.damage - 1001][0] : data.damage === 1045 && data.game === 'bn5' ? custSwordDamage(s) : data.damage >= 1073 && data.damage <= 1075 && data.game === 'bn5' ? cusVoltDamage(s, [10, 30, 50][data.damage - 1073]) : data.damage);
}
const BN4_POWER = [[80, 75, 70, 65, 60, 55, 50, 45, 40, 35, 30], [200, 190, 180, 170, 160, 150, 140, 130, 120, 110, 100], [100, 95, 90, 85, 80, 75, 70, 65, 60, 55, 50], [75, 70, 65, 60, 55, 50, 45, 40, 35, 30, 25], [250, 240, 230, 220, 210, 200, 190, 180, 170, 160, 150], [220, 210, 200, 190, 180, 170, 160, 150, 140, 130, 120], [240, 230, 220, 210, 200, 190, 180, 170, 160, 150, 140], [90, 85, 80, 75, 70, 65, 60, 55, 50, 45, 40], [300, 290, 280, 270, 260, 250, 240, 230, 220, 210, 200], [200, 190, 180, 170, 160, 150, 140, 130, 120, 110, 100], [180, 170, 160, 150, 140, 130, 120, 110, 100, 90, 80], [250, 240, 230, 220, 210, 200, 190, 180, 170, 160, 150], [80, 75, 70, 65, 60, 55, 50, 45, 40, 35, 30], [240, 230, 220, 210, 200, 190, 180, 170, 160, 150, 140], [120, 115, 110, 105, 100, 95, 90, 85, 80, 75, 70], [230, 220, 210, 200, 190, 180, 170, 160, 150, 140, 130], [200, 190, 180, 170, 160, 150, 140, 130, 120, 110, 100], [220, 210, 200, 190, 180, 170, 160, 150, 140, 130, 120], [130, 125, 120, 115, 110, 105, 100, 95, 90, 85, 80], [80, 75, 70, 65, 60, 55, 50, 45, 40, 35, 30], [80, 75, 70, 65, 60, 55, 50, 45, 40, 35, 30], [80, 75, 70, 65, 60, 55, 50, 45, 40, 35, 30]];
function bn4Power(s, d) {
  const p = s.player;
  if (d <= 1022) return BN4_POWER[d - 1001]?.[5] ?? 0;
  if (d <= 1044) { let holes = 0; for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) if (panelType(s, x, y) === 'broken') holes++; return BN4_POWER[d - 1023]?.[10 - Math.min(10, holes)] ?? 0; }
  if (d === 1046) return Math.min(999, p.maxHp - p.hp);
  if (d === 1047 || d === 1048) return 200;
  if (d === 1049) return p.hp % 100;
  return 0;
}
const BN5_NAVI_DAMAGE = d => d <= 1022 ? (d === 1022 ? 200 : BN5_SP[d - 1001] ?? 0) : BN5_DS[d - 1023] ?? 0;
const SP_DAMAGE = [[260], [210], [220], [210], [130], [120], [280], [160], [130], [200], [290], [250], [270], [55], [190], [240], [50], [300]]; // byte_8020E54[code − 1001][0] (no saved time)
// BN5 Navi chip palettes: most Navis call 0x800DA8A(n) = byte_801D737[n] × byte_800DAE8[ChipData params[0]] (×2 for 3, ×3 for 4:
// the SP / DS tiers); ShadeMan, KnightMan, BlizMan and CloudMan read their own table or test (DS only). SP chips with params[0] = 0
// keep the normal colours.
const BN5_NAVI_PAL = { Colonel5: 2, NumberMan: 1, SearchMan: 1, GyroMan: 1, NapalmMan: 3, MagnetMan: 2, Meddy: 2, ShadowMan: 1, TomahawkMan5: 2, ToadMan5: 1 };
const BN5_NAVI_DS_PAL = { ShadeMan5: 6, KnightMan: 3, BlizMan: 3, CloudMan5: 6, CosmoMan5: 11, LarkMan5: 4, GridMan5: 5, ProtoMan5: 3, Roll5: 1 };
const bn5NaviPal = (navi, p0) => navi in BN5_NAVI_DS_PAL ? (p0 === 4 ? BN5_NAVI_DS_PAL[navi] : 0) : (BN5_NAVI_PAL[navi] ?? 0) * ([0, 0, 0, 2, 3, 0][p0] ?? 0);
// BN5 Navi chips' sounds (BN5 table): each Navi object plays 0x94 as it appears (animation 3), then its attack sound as the
// animation that goes with it starts — read from each t1 object reached through t4 0x10's table 0x80298C4 (by subfamily).
const BN5_NAVI_SND = { GyroMan: { heli: 0x104 }, NapalmMan: { blast: 0xAE }, MagnetMan: { dash: 0x100 }, SearchMan: { aim: 0x10E, fire: 0xB9 },
  Meddy: { kick: 0xB2 }, NumberMan: { kick: 0xB2 }, TomahawkMan5: { swing: 0x10A }, KnightMan: { swing: 0x101 }, ToadMan5: { sing: 0x117 },
  ShadeMan5: { cast: 0xDE }, BlizMan: { kick: 0x132 }, CloudMan5: { raise: 0x90 }, GridMan5: { roll: 0xE4 }, Colonel5: { slash: 0xC7 },
  CsmoPris: { float: 0x13A }, Football: { lift: 0x13E }, BigNoise: { cast: 0xF3 }, ProtoMan5: { swing: 0xB0 }, Roll5: { jump: 0xA3, attack: 0xBE }, DethPhnx: { bird: 0x144 } };
const snd5 = (s, id) => s.events.push({ type: 'sound', id, game: 'bn5' });
function stepNaviChip(s, ts, sp, t, input = {}) {
  sp.input = input; sp.pressA = !!input.b && sp.prevA === false; sp.prevA = !!input.b; // AIData +0x2C: keys newly pressed in the time stop (bit 0 = the game's A, the chip button)
  const k = t - ts.start, p = s.player, A = sp.actor ??= { anim: 'idle', z: 0, visible: false, x: p.x, y: p.y, t: 0 };
  A.t++;
  if (k === 0 && !sp.def.stay) p.away = true; // sub_80E1332(MegaMan, 1)
  const lead = sp.def.lead ?? 0x1E; if (k < lead) return;
  const j = k - lead, sc = sp.script ??= NAVI_SCRIPTS[sp.def.navi](s, sp, A);
  if (j === 0) s.lastAnyNavi = { name: sp.name, damage: sp.damage }; // BN3 NavRcycl: 0x20380C0 keeps the last Navi chip used
  if (j === 0) { const c = CHIP_DATA[sp.name]; if (c?.game === 'bn5' && c.family === 0x41 && !c.pa) s.lastNaviChip = { name: sp.name, damage: sp.damage, element: sp.element }; } // 0x80E192C: 0x203C430 keeps the last Navi chip (ids 0xDD–0x118)
  if (j === 0 && CHIP_DATA[sp.name]?.game === 'bn5') A.pal = bn5NaviPal(sp.def.navi, CHIP_DATA[sp.name].params?.[0] ?? 0);
  const bn5 = CHIP_DATA[sp.name]?.game === 'bn5';
  if (j === 0 && bn5 && sp.def.navi !== 'ShadowMan' && sp.def.navi !== 'DethPhnx') snd5(s, 0x94); // appear (animation 3)
  const done = sc(j);
  if (A.anim !== A.shown) { A.shown = A.anim; A.t = 0; if (bn5) { const id = BN5_NAVI_SND[sp.def.navi]?.[A.anim]; if (id != null) snd5(s, id); } } // each animation plays from its first frame
  for (const f of sp.fx || []) f.t++;
  if (sp.fx) sp.fx = sp.fx.filter(f => f.t < f.life);
  if (done && !sp.doneAt) { sp.doneAt = t; p.away = false; ts.end = t + 0x1E + GRAB.dim.value; }
}
function stepHook(s, h) { // t3 0xCA (FlmHook / BigHook): sub_80DE984
  const i = (h.a >> 8) & 255, X = -0x78 + (h.col - 4) * 0x28 + ((0xA000 * Math.round(256 * Math.cos(i * Math.PI / 128))) >> 16), Y = 0x30 + ((0xA000 * Math.round(256 * Math.sin(i * Math.PI / 128))) >> 16);
  h.X = X; h.Y = Y; h.a = (h.a + h.da) & 0xFFFF;
  const px = Math.floor((X + 0xA0) / 0x28), py = Math.floor((Y + 0x20) / 0x18), key = px * 16 + py;
  if (key !== h.last) { h.last = key; if (px >= 1 && px <= 6 && py >= 1 && py <= 3) for (const x of [px - 1, px]) { const e = at(s, x, py - 1); if (e && e.owner !== 'player' && !h.hit.includes(e.id)) { h.hit.push(e.id); hitEnemy(s, e, h.damage, { element: h.element, chip: true }); } } }
  return --h.life > 0;
}
const foesOf = s => s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil');
const NAVI_SCRIPTS = {
  SlashMan(s, sp, A) { // t1 0xD (sub_80B9FD8 … sub_80BA186), kunai t3 0x62
    const p = s.player; A.sprite = 'slashman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const freeMine = (x, y) => sideAt(s, x, y) === 'p' && standable(s, x, y) && !at(s, x, y) && !(x === p.x && y === p.y);
    let col = 5; while (col >= 0 && col !== A.x && ![0, 1, 2].some(y => freeMine(col, y))) col--; // sub_80BA1D6
    const cols = []; if (col > A.x) for (let c = col; c > A.x; c--) cols.push(c);
    const K0 = 13 + 10, kunaiEnd = K0 + 15 * Math.max(0, cols.length - 1), W = cols.length ? kunaiEnd + 0x3C : 13 + 0x3C;
    let target = null, end = W + 3;
    const kunais = [], kunaiDmg = CHIP_DATA[sp.name]?.params?.[0] ?? 10; // kunai damage = SlashMan's Param1 (sub_80BA238)
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 3) A.anim = 'idle';
      if (j === 13 && cols.length) A.anim = 'up'; // animation 0x14
      cols.forEach((c, i) => { if (j === K0 + 15 * i) for (const y of [0, 1, 2]) if (freeMine(c, y)) { const k = { key: 'kunai', seq: 'spin', x: c, y, fx: c, fy: y, t: 0, life: 1e6, z: 20, born: j, vx: 0, vy: 0 }; kunais.push(k); sp.fx.push(k); } });
      for (const k of kunais) { // hover 0x28, armed 0xF (B → home), then fly 12 px a frame
        const a = j - k.born;
        if (a >= 0x28 && a < 0x28 + 0xF && sp.input.a) k.home = true;
        if (a === 0x28 + 0xF) { k.seq = 'fly'; k.vx = 12 / 40; if (k.home) for (const dy of [0, -1, 1, -2, 2]) { const e = foesOf(s).filter(e => e.y === k.y + dy && e.x > k.x).sort((a, b) => a.x - b.x)[0]; if (e) { k.vy = dy * (12 / 40) / (e.x - k.x); break; } } }
        if (a >= 0x28 && !k.gone) {
          if (a > 0x28 + 0xF) { k.fx += k.vx; k.fy += k.vy; k.x = Math.round(k.fx); k.y = Math.round(k.fy); }
          if (k.x > 5 || k.y < 0 || k.y > 2) { k.gone = true; k.life = 0; continue; }
          const e = at(s, k.x, k.y); if (e && e.owner !== 'player') { hitEnemy(s, e, kunaiDmg, { element: sp.element, chip: true }); k.gone = true; k.life = 0; }
        }
      }
      if (j === W) { // sub_80BA294: before the first enemy ahead, if that panel is free
        for (let x = A.x + 1; x <= 5 && !target; x++) { const e = foesOf(s).filter(e => e.x === x).sort((a, b) => a.y - b.y)[0]; if (e) { if (standable(s, x - 1, e.y) && (!at(s, x - 1, e.y) || (x - 1 === A.x && e.y === A.y))) target = { x: x - 1, y: e.y }; break; } }
        if (target) { end = W + 16 + 0x1E + 3; A.anim = 'vanish'; }
      }
      if (target) {
        if (j === W + 3) { A.x = target.x; A.y = target.y; A.anim = 'appear'; }
        if (j === W + 16) { A.anim = 'down'; sp.fx.push({ key: 'clawfx', seq: 'down', x: A.x + 1, y: A.y, t: 0, life: 0x1E }); for (const dy of [-1, 0, 1]) { const e = at(s, A.x + 1, A.y + dy); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true, sword: true }); } }
      }
      if (j === end - 3) A.anim = 'vanish';
      if (j === end) A.visible = false;
      return j >= end && kunais.every(k => k.gone);
    };
  },
  Bass(s, sp, A) { // t1 0x4F bassChipObject_80C3970: rises, then 24 volleys of 2 shots (t3 0x9), 8 frames apart
    const p = s.player; A.sprite = 'bass'; A.x = p.x; A.y = p.y; A.z = 0; sp.fx ??= [];
    const F = 100 + 6, recent = {}, shots = [];
    const cols = []; for (let x = Math.max(A.x + 1, 3); x <= 5; x++) if ([0, 1, 2].some(y => sideAt(s, x, y) === 'e')) cols.push(x); // columns from game 4 on with enemy panels
    const pick = () => { // 5/8 a free-of-cooldown enemy's panel, else (or 3/8) any panel there, not used in the last 22 frames
      const all = cols.flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => !(recent[x * 3 + y] > 0));
      const foes = all.filter(([x, y]) => at(s, x, y) && at(s, x, y).owner !== 'player');
      const pool = (Math.floor(rng(s) * 8) >= 3 && foes.length) ? foes : all;
      if (!pool.length) return null; const c = pool[Math.floor(rng(s) * pool.length)]; recent[c[0] * 3 + c[1]] = 22; return c;
    };
    return j => {
      for (const k in recent) recent[k]--;
      if (j === 0) { A.visible = true; A.anim = 'idle'; }
      if (j >= 100 - 0x50 && j < 100) A.z += 0.5; // Timer ≤ 0x50: Z + 0x8000 a frame
      if (j === 100) A.anim = 'chipaim'; // animation 0xA to its end flag (6 frames)
      if (j === F) A.anim = 'rapid2'; // animation 0xC
      if (j >= F && j < F + 24 * 8 && (j - F) % 8 === 0) for (let k = 0; k < 2; k++) { const c = pick(); if (c) { const sh = { x: c[0], y: c[1], at: j + 0x14 }; shots.push(sh); } } // r4 0x1001400: lit 0x14, then a blast if solid
      for (const sh of shots) if (j === sh.at) { if (standable(s, sh.x, sh.y)) { sp.fx.push({ key: 'bombblast', seq: 'burst', x: sh.x, y: sh.y, t: 0, life: 20 }); const e = at(s, sh.x, sh.y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); } }
      sp.flash = shots.filter(sh => j < sh.at).map(sh => [sh.x, sh.y]); // object_highlightPanel
      const end = F + 23 * 8 + 12 + 0x1E;
      if (j === F + 23 * 8 + 12) A.anim = 'idle';
      if (j === end) { A.visible = false; sp.fx.push({ key: 'explosionfx', seq: 'burst', x: A.x, y: A.y, t: 0, life: 20, z: A.z + 16 }); } // effect 0x12
      return j >= end && shots.every(sh => j >= sh.at);
    };
  },
  BassAnly(s, sp, A) { // t1 0x50 (sub_80C3CE8 … sub_80C3E88): four dark shots t3 0xC1 (Param1 3), up / down / up / down
    const p = s.player; A.sprite = 'bass'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const C = 0x33 + 1 + 0x1F, shots = [];
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; }
      if (j === 0x33) A.anim = 'chipcall'; // animation 8 to its end flag (its first frame)
      if (j === 0x34) A.anim = 'charge'; // animation 0xD for 0x1F
      if (j === C) A.anim = 'point'; // animation 9 for 0x79
      [15, 35, 55, 75].forEach((d, i) => { if (j === C + d) { const sh = { key: 'bassanlyshot', seq: 'fly', x: A.x, y: A.y, fx: A.x + 24 / 40, fy: A.y, dir: i & 1 ? 1 : -1, n: 0, t: 0, life: 1e6, z: 8, hitAt: null }; shots.push(sh); sp.fx.push(sh); } }); // sub_80C3EBC
      for (const sh of shots) if (!sh.gone) { // 0x38000 across (+ 0x18000 up or down for the first 0x10 frames), region 1 on each new panel
        sh.n++; sh.fx += 3.5 / 40; if (sh.n <= 0x10) sh.fy += sh.dir * 1.5 / 24;
        const x = Math.round(sh.fx), y = Math.round(sh.fy);
        if (x > 5 || y < 0 || y > 2 || !standable(s, x, y)) { sh.gone = true; sh.life = 0; continue; } // off the field or not solid (sub_80DD5C8)
        if (x !== sh.x || y !== sh.y || sh.n === 1) { sh.x = x; sh.y = y; const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); }
      }
      const end = C + 0x79 + 0x15;
      if (j === C + 0x79) A.anim = 'idle';
      if (j === end) { A.visible = false; sp.fx.push({ key: 'explosionfx', seq: 'burst', x: A.x, y: A.y, t: 0, life: 20, z: 16 }); } // effect 0x12
      return j >= end && shots.every(sh => sh.gone);
    };
  },
  DeltaRay(s, sp, A) { // t1 0x3D (sub_80C2A78 … sub_80C2F40): ProtoMan cuts in a triangle around the first enemy; A in time continues
    const p = s.player; A.sprite = 'protoman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const home = [A.x, A.y], free = (x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(s, x, y) && !at(s, x, y) && !(x === p.x && y === p.y && !p.away);
    const OFF = [[-1, -1], [2, 1], [-2, 1]]; // byte_80C2F20
    let st = { ph: 'in', t: 0 }, fut = null, idx = 0, go = false;
    const set = (ph, extra = {}) => { st = { ph, t: 0, ...extra }; };
    return j => {
      st.t++;
      switch (st.ph) {
        case 'in': if (st.t === 1) { A.visible = true; A.anim = 'idle'; } if (st.t === 16 + 0x3C) { // fades in, effect 3, 0x3C
          for (let c = A.x + 1; c <= 5 && !fut; c++) for (const r of [0, 1, 2]) { const e = at(s, c, r); if (e && e.owner !== 'player' && free(c - 1, r - 1)) { fut = [c, r]; break; } } // sub_80C2C14
          set('mark', { len: fut ? 0x1E : 0xF }); if (fut) sp.fx.push({ key: 'hitfx', seq: 'copymark', pal: 1, x: fut[0], y: fut[1], t: 0, life: 0x1E, z: 16 }); } break; // effect 0x28
        case 'mark': if (st.t >= st.len) { if (!fut) set('out'); else { go = true; set('gone'); } } break;
        case 'gone': if (st.t === 1) A.anim = 'vanish'; if (st.t === 3) { // animation 4 for 3
          if (idx === 3) { set('back'); break; }
          if (!go) { set('out'); break; }
          const [dx, dy] = OFF[idx]; fut = [fut[0] + dx, fut[1] + dy]; A.flip = idx & 1; idx++; go = false; // sub_80C2EC4
          if (!free(fut[0], fut[1])) set('out'); else set('appear'); } break;
        case 'appear': if (st.t === 1) { A.x = fut[0]; A.y = fut[1]; A.anim = 'appear'; } if (st.t === 3) set('slash'); break;
        case 'slash': // animation 5 with the sword (t1 0x5 entry 3) for 0x14; A while more than 5 are left continues
          if (st.t === 1) { A.anim = 'swing'; A.arm = 'swordarm'; }
          if (st.t <= 0x14 - 6 && sp.pressA) go = true;
          if (st.t === 0x14 - 0xA) { const x = A.x + (A.flip ? -1 : 1); sp.fx.push({ key: 'swordfx', seq: 'wide', x, y: A.y, t: 0, life: 16, flip: !!A.flip }); for (const dy of [-1, 0, 1]) { const e = at(s, x, A.y + dy); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true, sword: true }); } } // 0x705FF04, effect 0x27
          if (st.t === 0x14) { A.arm = null; set('gone'); } break;
        case 'back': if (st.t === 1) { A.x = home[0]; A.y = home[1]; A.flip = 0; A.anim = 'appear'; } if (st.t === 3) set('delta'); break;
        case 'delta': if (st.t === 1) { A.anim = 'ready'; s.effects.push({ kind: 'flash', t: 0 }); } if (st.t === 0x3C) set('out'); break; // animation 0xF, the Δ (t4 0x31) at (x + 1, middle): not drawn
        case 'out': if (st.t === 1) { A.anim = 'vanish'; A.arm = null; } if (st.t === 5) { A.visible = false; set('done'); } break;
        case 'done': return true;
      }
      return false;
    };
  },
  DblBeast(s, sp) { // t4 0x7F (sub_80E9310): Gregar Beast (t1 0x33) and Falzar Beast (t1 0x34) MegaMen attack the enemies in turn
    const p = s.player; sp.fx ??= [];
    const foes = () => [0, 1, 2, 3, 4, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => { const e = at(s, x, y); return e && e.owner !== 'player' && e.kind !== 'coil'; }); // sub_80C1ECE: 0x4000000
    const reserved = new Set(), key = (x, y) => x * 3 + y;
    const CAND = { // (flip, dx, dy) around an enemy: off_80C1FE0 (Gregar), off_80C25E4 (Falzar)
      g: [[[0, -1, 0], [1, 1, 0], [0, -1, -1], [1, 1, -1], [0, -1, 1], [1, 1, 1]], [[0, -1, 0], [1, 1, 0], [0, -2, 0], [1, 2, 0]], [[0, -5, 0], [1, 5, 0], [0, -4, 0], [1, 4, 0], [0, -3, 0], [1, 3, 0], [0, -2, 0], [1, 2, 0]], [[0, -1, 0], [1, 1, 0]]],
      f: [[[0, -2, 0], [1, 2, 0]], [[0, -1, 0], [1, 1, 0], [0, -2, 0], [1, 2, 0]], [[0, -1, 0], [1, 1, 0], [0, -1, -1], [1, 1, -1], [0, -1, 1], [1, 1, 1]]],
    };
    const spot = (b, k) => { // sub_80C1EF4 / sub_80C2518: from enemy Param1 on, the first candidate panel that is there and free (0x10000, not 0xF880080)
      let mm = false;
      for (let i = b.next; i < b.list.length; i++) for (const [fl, dx, dy] of CAND[b.who][k]) {
        const x = b.list[i][0] + dx, y = b.list[i][1] + dy;
        if (x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(s, x, y) && !at(s, x, y) && !reserved.has(key(x, y)) && !(x === p.x && y === p.y)) { b.next = i + 1 >= b.list.length ? 0 : i + 1; return [x, y, fl]; }
        if (x === p.x && y === p.y) mm = true;
      }
      return mm ? [p.x, p.y, 0] : null;
    };
    const hit = (cells, d) => { for (const [x, y] of cells) { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, d, { chip: true }); } };
    const ahead = (o, n) => o.x + (o.flip ? -n : n);
    const mk = (who, sprite) => ({ who, key: sprite, seq: 'appear', x: p.x, y: p.y, fx: p.x + (10 / 40), t: 0, life: 1e6, flip: false, st: 'appear', k: 0, c: 0, next: 0, list: [] });
    const G = mk('g', 'gregarbeastmm'), F = mk('f', 'falzarbeastmm'); sp.fx.push(G, F);
    const home = o => { if (o.res) reserved.delete(o.res); o.res = null; o.x = p.x; o.y = p.y; o.fx = p.x + 10 / 40; o.flip = false; }; // sub_80C205C: 10 px ahead of MegaMan's panel
    const place = (o, k) => { if (o.res) reserved.delete(o.res); o.res = null; const c = spot(o, k); if (!c) { home(o); return false; } o.x = c[0]; o.y = c[1]; o.fx = undefined; o.flip = !!c[2]; o.res = key(c[0], c[1]); reserved.add(o.res); return true; };
    const ATK = { // per attack: animation, hits (frame → cells, damage), length 0x1E
      g: [
        { seq: 'sword', hits: o => ({ [0x1E - 0x12]: [[ahead(o, 1), o.y - 1], [ahead(o, 1), o.y], [ahead(o, 1), o.y + 1]] }), dmg: 50, fx: 'swordfx' }, // 0x04050604 list 4, 0x32
        { seq: 'claw', hits: o => ({ 0: [[ahead(o, 1), o.y], [ahead(o, 2), o.y]], 10: [[ahead(o, 1), o.y], [ahead(o, 2), o.y]], 20: [[ahead(o, 1), o.y], [ahead(o, 2), o.y]] }), dmg: 20 }, // 0x06050A02 list 2 every 0xA, 0x14
        { seq: 'shot', shots: true, dmg: 5 }, // sub_80C20B4 every 5: first occupied panel ahead, 0x4050501
        { seq: 'slam', hits: o => ({ 0: [[ahead(o, 1), o.y], [ahead(o, 2), o.y]], 0xF: [[ahead(o, 1), o.y], [ahead(o, 2), o.y]] }), dmg: 50, shake: true }, // 0x04050602, 0x32, twice
      ],
      f: [
        { seq: 'wing', hits: o => Object.fromEntries([0, 4, 8, 12, 16, 20, 24, 28].map(t => [t, [[ahead(o, 2), o.y]]])), dmg: 10, wind: true }, // 0x04050601 at +2 every 4, 0xA
        { seq: 'sword', hits: o => ({ [0x1E - 0x12]: [[ahead(o, 1), o.y], [ahead(o, 2), o.y]] }), dmg: 50, fx: 'swordfx' }, // 0x04050602 at +1, 0x32
        { seq: 'sword', hits: o => ({ [0x1E - 0x12]: [[ahead(o, 1), o.y - 1], [ahead(o, 1), o.y], [ahead(o, 1), o.y + 1]] }), dmg: 50, fx: 'swordfx' }, // 0x04050604 at +1, 0x32
      ],
    };
    const stepBeast = o => {
      o.c++;
      const atks = ATK[o.who];
      switch (o.st) {
        case 'appear': if (o.c === 3) { o.seq = 'idle'; o.st = 'wait0'; o.c = 0; o.list = foes(); } break;
        case 'wait0': if (o.c >= (o.who === 'g' ? 0x1E : 0x3C)) { o.c = 0; o.st = o.list.length ? 'atk' : 'out'; o.k = 0; } break;
        case 'atk': {
          const a = atks[o.k];
          if (o.c === 1) { o.ok = place(o, o.k); o.seq = o.ok ? a.seq : 'idle'; o.t = 0; o.plan = o.ok && a.hits ? a.hits(o) : {}; if (o.ok && a.wind) sp.fx.push({ key: 'falzarwindfx', seq: 'gust', x: ahead(o, 2), y: o.y, t: 0, life: 0x1E, flip: o.flip }); if (o.ok && a.shake) s.effects.push({ kind: 'shake', t: 0, life: 0x1E + 0x1E }); }
          const f = o.c - 1;
          if (o.ok) {
            if (o.plan[f]) { hit(o.plan[f], a.dmg); if (a.fx) sp.fx.push({ key: a.fx, seq: 'wide', x: ahead(o, 1), y: o.y, t: 0, life: 16, flip: o.flip }); }
            if (a.shots && f % 5 === 0 && f < 0x1E) { for (let n = 1; n <= 5; n++) { const x = ahead(o, n); if (x < 0 || x > 5) break; const e = at(s, x, o.y); if (e && e.owner !== 'player') { hit([[x, o.y]], a.dmg); break; } } } // first occupied panel (0x05800000) ahead
          }
          if (o.c >= 0x1E) { o.seq = 'idle'; o.c = 0; o.st = 'rest'; }
          break;
        }
        case 'rest': if (o.c >= 0x1E) { o.c = 0; o.k++; o.st = o.k < atks.length ? 'atk' : 'out'; } break;
        case 'out': if (o.c === 1) { o.seq = 'vanish'; o.t = 0; if (o.res) reserved.delete(o.res); } if (o.c === 3) { o.life = 0; o.st = 'done'; } break;
      }
    };
    return j => { for (const o of [G, F]) if (o.st !== 'done') stepBeast(o); return G.st === 'done' && F.st === 'done'; };
  },
  CornFsta(s, sp, A) { // family 0x15 sub 29 → t4 0x68 → t1 0x1E (MegaMan's copy, animation 0xA) → t3 0xAA (cornfiestaObject)
    const p = s.player; A.sprite = 'megaman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const later = [], hitAt = (x, y) => { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); };
    const recent = [], blast = (x, y) => { // t3 0x10 (sub_80C65A0): Param2 = 2 rounds of 13 frames, the region re-armed each round; the first turns a standing panel to grass (type 6)
      recent.unshift(x * 3 + y); recent.length = Math.min(recent.length, 3);
      if (standable(s, x, y)) setPanel(s, x, y, 'grass');
      sp.fx.push({ key: 'cornblastfx', seq: 'burst', pal: 1, x, y, t: 0, life: 20 }); hitAt(x, y); later.push([jNow + 13, x, y]);
      s.effects.push({ kind: 'shake', t: 0, life: 0x14 });
    };
    let jNow = 0;
    const R = [[0, 0], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]]; // byte_80DACC0
    let shot = null, at0 = null, n = 0, end = null;
    return j => {
      jNow = j;
      for (let i = later.length - 1; i >= 0; i--) if (later[i][0] === j) { hitAt(later[i][1], later[i][2]); later.splice(i, 1); }
      if (j === 0) { A.visible = true; A.anim = 'vulcan'; A.arm = null; } // animation 0xA with the gun (t1 0x5 entry 0x18)
      if (j === 10) shot = { x: A.x + 1, left: 2 }; // sub_80DAB9C, one panel a frame
      if (shot && !at0) {
        const e = at(s, shot.x, A.y); if (e && e.owner !== 'player') at0 = [shot.x, A.y];
        else { shot.x++; if (shot.x > 5) { shot = null; end = j; } else if (--shot.left <= 1 || (at(s, shot.x, A.y) && at(s, shot.x, A.y).owner !== 'player')) at0 = [shot.x, A.y]; }
        if (at0) { blast(...at0); shot.next = j + 8; }
      }
      if (at0 && end === null && j === shot.next) { // every 8 frames up to 0x10: 6/16 an enemy in the 3×3 round it, else a free panel there not among the last three
        shot.next = j + 8;
        if (++n >= 0x10) end = j;
        else {
          const cells = R.map(([dx, dy]) => [at0[0] + dx, at0[1] + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2);
          const foe = cells.filter(([x, y]) => at(s, x, y) && at(s, x, y).owner !== 'player'), free = cells.filter(([x, y]) => !(at(s, x, y) && at(s, x, y).owner !== 'player'));
          let pick = null;
          if (Math.floor(rng(s) * 16) < 6 && foe.length) pick = foe[Math.floor(rng(s) * foe.length)];
          if (!pick) { const fresh = free.filter(([x, y]) => !recent.includes(x * 3 + y)), pool = fresh.length ? fresh : free; if (pool.length) pick = pool[Math.floor(rng(s) * pool.length)]; }
          if (pick) blast(...pick); else end = j;
        }
      }
      if (end !== null && j === end + 0x1E) { A.visible = false; return true; } // the copy waits 0x1E, then goes
      return false;
    };
  },
  DblHero(s, sp, A) { // family 0x15 sub 30 → t4 0x6A → dblHeroObject (t1 0x1F): a MegaMan copy and ProtoMan (Param1 1) side by side
    const p = s.player; A.sprite = 'megaman'; A.x = p.x; A.y = p.y; A.fx = p.x - 10 / 40; sp.fx ??= [];
    const P = { key: 'protoman', seq: 'appear', x: p.x, y: p.y, fx: p.x + 10 / 40, t: 0, life: 1e6, z: 10 }; sp.fx.push(P); // dword_80BCE44: (−10, −10) and (+10, +10) px
    const R0 = 16 + 0x1E, C = R0 + 0x3C; // ProtoMan fades in, 0x1E; MegaMan charges 0x3C (effects 0x4E / 0x4F)
    const volley = () => { for (const y of [0, 1, 2]) { let c = A.x + 1; while (c <= 5 && sideAt(s, c, y) === 'p') c++; for (let x = c; x <= 5; x++) { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); } } }; // sub_80BD24C: from the first enemy panel of each row to the edge (byte_80BD2CC shapes)
    const spark = () => { const cells = [0, 1, 2, 3, 4, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => x > A.x && sideAt(s, x, y) === 'e'); if (cells.length) { const [x, y] = cells[Math.floor(rng(s) * cells.length)]; sp.fx.push({ key: 'hitfx', seq: 'buster', x, y, t: 0, life: 12, z: 8 }); } }; // sub_80BD2D8: effect 0x21 on a random enemy panel
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'charge-hold'; }
      if (j === 16) P.seq = 'idle';
      if (j >= C && j < C + 10 * 0xF) { const r = (j - C) % 0xF; if (r === 0) { A.anim = 'buster'; P.seq = 'swing'; P.t = 0; volley(); } if (r === 0 || r === 5 || r === 10) { spark(); spark(); } } // 10 rounds of 0xF: the shot, ProtoMan's cut (visual), 3 sparks each
      if (j === C + 10 * 0xF) { A.anim = 'idle'; P.seq = 'idle'; }
      if (j === C + 10 * 0xF + 0x1E) { P.seq = 'vanish'; P.t = 0; A.visible = false; }
      if (j === C + 10 * 0xF + 0x1E + 4) { P.life = 0; return true; }
      return false;
    };
  },
  TwinLdrs(s, sp, A) { // t1 0x20 (sub_80BD3AC …): ProtoMan cuts every enemy he can reach, then Colonel's X
    const p = s.player; A.sprite = 'colonel'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const P = { key: 'protoman', seq: 'idle', x: p.x, y: p.y, t: 0, life: 1e6, flip: false };
    const hit = (x, y) => { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true, sword: true }); };
    let col = p.x + 1, row = 0, st = 'in', t0 = 0;
    const next = () => { // sub_80BD5A8: columns ahead, rows top down: an enemy whose front panel is free (or MegaMan's)
      for (; col <= 5; col++, row = 0) for (; row <= 2; row++) { const e = at(s, col, row); if (e && e.owner !== 'player') { const fx = col - 1; if (fx >= 0 && standable(s, fx, row) && (!at(s, fx, row) || (fx === p.x && row === p.y))) { const c = [fx, row]; row++; return c; } } }
      return null;
    };
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; sp.fx.push(P); } // both fade in (colour shader), 0x1E
      if (st === 'in' && j === 16 + 0x1E) { st = 'go'; t0 = j; }
      if (st === 'go' && j === t0) { const c = next(); if (!c) { st = 'x'; t0 = j; } else { P.seq = 'vanish'; P.t = 0; P.to = c; } }
      if (st === 'go' && j === t0 + 3) { P.x = P.to[0]; P.y = P.to[1]; P.seq = 'swing'; P.t = 0; } // animation 4 for 3, then at the panel
      if (st === 'go' && j === t0 + 3 + 5) { for (const dy of [-1, 0, 1]) hit(P.x + 1, P.y + dy); sp.fx.push({ key: 'swordfx', seq: 'wide', x: P.x + 1, y: P.y, t: 0, life: 16 }); s.effects.push({ kind: 'shake', t: 0, life: 0xA }); } // 0x405FF04, effect 0x27
      if (st === 'go' && j === t0 + 3 + 0xA) t0 = j + 1;
      if (st === 'x' && j === t0) { // sub_80BD8BC / sub_80BDA08: the first enemy in his row ahead, else game column 5; regions 0x405FF12 and 0x405FF13 (an X, centre twice)
        P.seq = 'vanish'; P.t = 0; A.anim = 'slash'; A.arm = 'colonelsaber';
        let c = A.x + 1; while (c <= 5 && !(at(s, c, A.y) && at(s, c, A.y).owner !== 'player')) c++; if (c > 5) c = A.x === 4 ? 5 : 4;
        for (const [dx, dy] of [[0, 0], [1, -1], [-1, 1], [0, 0], [-1, -1], [1, 1]]) hit(c + dx, A.y + dy);
        sp.fx.push({ key: 'dividefx', seq: 'cross1', x: c, y: A.y, t: 0, life: 0x20, z: 0 }, { key: 'dividefx', seq: 'cross2', x: c, y: A.y, t: 0, life: 0x20, z: 0 }); s.effects.push({ kind: 'shake', t: 0, life: 0x23 });
      }
      if (st === 'x' && j === t0 + 3) P.life = 0;
      if (st === 'x' && j === t0 + 0x1E) { A.anim = 'idle'; A.arm = null; }
      if (st === 'x' && j === t0 + 0x1E + 0x14) { A.visible = false; return true; }
      return false;
    };
  },
  SunMoon(s, sp, A) { // t1 0x24 (t1_0x24_80BF260): sun fireballs, the moon's drain, then the whole thing drops 3 panels ahead
    const p = s.player; A.sprite = 'sunmoonfx'; A.x = p.x; A.y = p.y; A.z = 0x40; sp.fx ??= [];
    const tx = p.x + 3, ty = p.y, at3 = (d, o) => { const e = at(s, tx, ty); if (e && e.owner !== 'player') hitEnemy(s, e, d, { chip: true, ...o }); };
    const S = 0x3C, M = S + 2 + 5 * 0xF + 1 + 0x1E + 0x1E + 0x1E, D = M + 0x64 + 1 + 0x1E + 0x1E + 0x1E;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; }
      if (j === S) A.anim = 'sun'; // animation 2; 6 fireballs t3 0xB5, 0xF apart, each lands on the panel 3 ahead 0x11 later: region 1, 0x32 fire
      for (let k = 0; k < 6; k++) { const f = S + 2 + k * 0xF; if (j === f) sp.fx.push({ key: 'firehitfx', seq: 'hit', x: tx, y: ty, t: -0x11, life: 0x11 + 20 }); if (j === f + 0x11) at3(0x32, { element: 'fire' }); }
      if (j === S + 2 + 5 * 0xF + 1) A.anim = 'float';
      if (j === M) A.anim = 'moon'; // animation 3; t3 0xB6 on the panel 3 ahead: after 3, 0x64 frames of region 0x3005FF01 for 2
      if (j > M + 3 && j <= M + 3 + 0x64) at3(2, { quiet: true });
      if (j === M + 0x64 + 1) A.anim = 'float';
      if (j === D) s.effects.push({ kind: 'shake', t: 0, life: 0xA });
      if (j > D + 0xA && j <= D + 0xA + 0x10) { const n = j - D - 0xA; A.fx = p.x + 3 * n / 16; A.z = 0x40 * (1 - n / 16); } // to the panel 3 ahead over 0x10, Z to 0
      if (j === D + 0xA + 0x10) { A.visible = false; if (standable(s, tx, ty) || at(s, tx, ty)) { s.effects.push({ kind: 'shake', t: 0, life: 0x1E }); for (const [dx, dy] of REGIONS[0xF]) { const e = at(s, tx + dx, ty + dy); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); } sp.fx.push({ key: 'explosionfx', seq: 'burst', x: tx, y: ty, t: 0, life: 20 }); } } // 0xA05FF0F (3×3)
      return j >= D + 0xA + 0x10 + 0x3C;
    };
  },
  Darkness(s, sp, A) { // t1 0x25 (sub_80BF710 …): a dark MegaMan copy (Param1 0) raises dark pillars, then Bass (Param1 1) cuts
    const p = s.player; A.sprite = 'megaman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const B = { key: 'bass', seq: 'idle', x: p.x, y: p.y, fx: p.x - 100 / 40, t: 0, life: 1e6, z: 100 };
    const hit = (x, y, o = {}) => { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true, ...o }); };
    const P0 = 0x20 + 0x1E + 0x1E, BD = P0 + 0x5A + 0x10 + 1;
    const RINGS = [[[1, 0]], [[2, -1], [2, 0], [2, 1]], [[3, -1], [3, 0], [3, 1]]]; // byte_80BFD74 / 77 / 7E
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; } // fades in over 0x20 (alpha), 0x1E
      if (j === 0x20 + 0x1E) A.anim = 'vulcan'; // animation 0xA with t1 0x5 entry 0x32, 0x1E
      if (j === P0) s.effects.push({ kind: 'shake', t: 0, life: 0x6A });
      RINGS.forEach((ring, i) => { if (j === P0 + 8 * i) for (const [dx, dy] of ring) { const x = A.x + dx, y = A.y + dy; if (x > 5 || y < 0 || y > 2) continue; sp.fx.push({ key: 'darkpillar', seq: 'rise', x, y, t: 0, life: 0x5A + (2 - i) * 8 }); hit(x, y); } }); // sub_80BFD02 → t3 0x61 Param1 5: one hit each
      if (j === BD) { sp.fx.push(B); A.anim = 'idle'; } // Bass from 100 px back and up, 10 px a frame across and down, for 10
      if (j > BD && j <= BD + 10) { const n = j - BD; B.fx = p.x - (100 - 10 * n) / 40; B.z = 100 - 10 * n; }
      if (j === BD + 10 + 0x28) { B.seq = 'fist'; } // charges 0x28 (effects 0x4E / 0x4F), then animation 5 with t1 0x5 entry 3
      if (j === BD + 10 + 0x28 + 10) { for (const [dx, dy] of REGIONS[0x11]) hit(B.x + 1 + dx, B.y + dy, { sword: true }); s.effects.push({ kind: 'shake', t: 0, life: 0x28 }); } // 0x405FF11
      if (j === BD + 10 + 0x28 + 0x1F + 0x1E) { B.life = 0; A.visible = false; return true; }
      return false;
    };
  },
  BigHook(s, sp) { // sub_80EA11C → t4 0x8C Param1 1: flames t3 0xCA Param2 1 on game columns 4 and 5, 0x14 apart, then 0xA
    const hooks = [];
    return j => {
      for (const [n, a0, da] of [[0, 0x16, -0x280], [1, 0xD2, 0x280]]) if (j === n * 0x14) { const h = { kind: 'flmhook', owner: 'player', n, col: 4 + n, a: a0 << 8, da, start: s.tick, life: 0x1E, last: null, hit: [], damage: sp.damage, element: sp.element, pal: 1 }; hooks.push(h); s.hazards.push(h); } // byte_80DE89C, off_80DE9DC 0x280
      for (const h of hooks) if (!h.done && !stepHook(s, h)) h.done = true;
      return j >= 0x14 * 2 + 0xA && hooks.every(h => h.done);
    };
  },
  none: () => () => true, // off_802CD5C entries 18 / 19 (HackJack, Django) are NULL in the US ROMs
  Colonel(s, sp, A) { // t1 0x1 (sub_80B828C … sub_80B8406); Param3 0 Screen Divide (sub_80B8512), 1 CrossDiv (sub_80B8564)
    const p = s.player; A.sprite = 'colonel'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const cross = !!CHIP_DATA[sp.name]?.params?.[2], R = 16 + 0x1E;
    const hit = (x, y) => { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true, sword: true }); };
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; } // fades in (colour shader 0x1F → 0, 2 a frame), then 0x1E
      if (j === R) A.anim = 'chipready'; // animation 6 for 0x28
      if (j === R + 0x28) { A.anim = 'slash'; A.arm = 'colonelsaber'; } // animation 5, saber t1 0x5 entry 0x1F
      if (j === R + 0x28 + 8 && A.x !== 5) {
        s.effects.push({ kind: 'shake', t: 0, life: 0x23 });
        if (!cross) { // sub_80B845C: the first column ahead whose 3 panels are all the enemy's; region 0x705FF29 on its middle row
          let c = A.x + 1; while (c < 5 && [0, 1, 2].filter(y => sideAt(s, c, y) === 'e').length < 3) c++;
          for (const [dx, dy] of [[0, -1], [1, -1], [2, -1], [1, 0], [0, 1], [1, 1], [2, 1]]) hit(c + dx, 1 + dy); // list 0x29
          sp.fx.push({ key: 'dividefx', seq: 'divide', x: c + 1, y: 1, t: 0, life: 0x20, z: 16 }); // effect 0x38
        } else { // sub_80B84A4: the first enemy in his row ahead, else 3 ahead; regions 0x705FF0B (an X) and 0x705FF01 (its centre)
          let c = A.x + 1; while (c <= 5 && !(at(s, c, A.y) && at(s, c, A.y).owner !== 'player')) c++; if (c > 5) c = A.x + 3;
          for (const [dx, dy] of [[0, 0], [1, -1], [-1, 1], [1, 1], [-1, -1]]) hit(c + dx, A.y + dy); // list 0xB
          hit(c, A.y);
          sp.fx.push({ key: 'dividefx', seq: 'cross1', x: c, y: A.y, t: 0, life: 0x20, z: 12 }, { key: 'dividefx', seq: 'cross2', x: c, y: A.y, t: 0, life: 0x20, z: 12 }); // effects 0x36, 0x37
        }
      }
      if (j === R + 0x28 + 0x28) { A.anim = 'vanish'; A.arm = null; }
      if (j === R + 0x28 + 0x28 + 5) { A.visible = false; return true; }
      return false;
    };
  },
  ElementMan(s, sp, A) { // t1 0x10 (sub_80BAAB0 … sub_80BADE4): picks an element (B, or at random when the time runs out), then its attack
    const p = s.player; A.sprite = 'elementman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const PAL = [2, 4, 8, 6], ELEM = ['fire', 'aqua', 'elec', 'wood'], every = CHIP_DATA[sp.name]?.params?.[0] ?? 16; // dword_80BAC4C
    const S = 2 + 0xA;
    let el = 0, tick = every, left = every * 20, go = null, atk = null, end = null;
    const hit = (x, y, o = {}) => { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: ELEM[el], chip: true, ...o }); };
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 2) A.anim = 'idle';
      if (j === S) A.pal = PAL[0];
      if (j > S && go === null) { // A (AIData +0x2C bit 0) picks; each Param1 frames the next element; after Param1 × 20 a random one
        if (sp.pressA) go = j;
        else { if (--tick <= 0) { tick = every; el = (el + 1) & 3; A.pal = PAL[el]; } if (--left <= 0) { el = Math.floor(rng(s) * 4); A.pal = PAL[el]; go = j; } }
        if (go !== null) {
          A.anim = 'cast'; // animation 5 for 0x23, 7 from 0x10 left
          if (el === 3) for (let x = 0; x <= 5; x++) for (const y of [0, 1, 2]) if (standable(s, x, y)) { setPanel(s, x, y, 'grass'); sp.fx.push({ key: 'hitfx', seq: 'sparkle', x, y, t: 0, life: 16 }); } // sub_80BAF06: every solid panel to grass, effect 8 (sprite 0x14/0x05 animation 2)
        }
      }
      if (go !== null && j === go + 0x23 - 0x10) A.anim = 'push';
      if (go !== null && j === go + 0x23) { // off_80BACAC
        atk = { t0: j, n: 0 };
        if (el === 0) atk.cells = [0, 1, 2, 3, 4, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => foesOf(s).some(e => e.x === x && e.y === y)); // sub_80BAE3C
        if (el === 1) { for (const dy of [-1, 0, 1]) { const x = A.x + 1, y = A.y + dy; if (y < 0 || y > 2) continue; sp.fx.push({ key: 'elsparkle', seq: 'burst', x, y, t: 0, life: 0x1E }); hit(x, y, { bubble: true }); if (standable(s, x, y)) setPanel(s, x, y, 'ice'); } atk.end = j + 0x1E; } // t3 0x8E: region 1 at once, status 0x50, panel 7
        if (el === 0 && !atk.cells.length) atk.end = j;
      }
      if (atk && atk.end === undefined) {
        const a = j - atk.t0;
        if (el === 0 && a % 0xC === 0 && atk.n < atk.cells.length) { const [x, y] = atk.cells[atk.n++]; const m = { key: 'elmeteor', seq: 'fall', x, y, t: 0, life: 0x11 + 1, z: 0x11 * 4, born: j }; sp.fx.push(m); (atk.met ??= []).push(m); if (atk.n === atk.cells.length) atk.end = j; } // t3 0x8D every 0xC
        if (el === 2 && a % 0x10 === 0 && atk.n < 3) { const y = atk.n++, x = A.x + 3; sp.fx.push({ key: 'elecchipbolt', seq: 'strike', x, y, t: 0, life: 0x10 }); hit(x, y); if (x <= 5 && standable(s, x, y)) breakPanel(s, x, y); if (atk.n === 3) atk.end = j; } // t3 0xB8: hit and break, 0x10 apart
        if (el === 3 && a % 0xF === 0) { const x = A.x + 1 + atk.n; if (atk.n >= 5 || x > 5 || !standable(s, x, A.y)) atk.end = j; else { atk.n++; sp.fx.push({ key: 'elementman', seq: 'tower', x, y: A.y, t: 0, life: 0x1E }); hit(x, A.y); } } // t3 0xB9 while solid, up to 5
      }
      for (const m of atk?.met || []) { const a = j - m.born; m.z = Math.max(0, (0x11 - a) * 4); if (a === 0x11) hit(m.x, m.y); } // lands after 0x11
      if (atk?.end !== undefined && end === null && j >= atk.end) end = j + 0x14; // 0x14, animation 8 from 5 left
      if (end !== null && j === end - 5) A.anim = 'idle';
      if (end !== null && j === end) A.anim = 'vanish';
      if (end !== null && j === end + 2) A.visible = false;
      return end !== null && j >= end + 2 && (atk.met || []).every(m => j - m.born >= 0x11);
    };
  },
  JudgeMan(s, sp, A) { // t1 0xF (sub_80BA75C … sub_80BA8F6): whip 3 panels ahead; then a copy (t3 0x94) on each stolen panel of MegaMan's
    const p = s.player; A.sprite = 'judgeman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const WHIP = 2 + 0x1E + 0xF, dmg = CHIP_DATA[sp.name]?.params?.[0] ?? 20; // copies hit for JudgeMan's Param1 (sub_80BAA0C)
    let mins = null, done = null;
    const hit = (x, y, d, o) => { const e = at(s, x, y); if (e && e.owner !== 'player') { hitEnemy(s, e, d, { element: sp.element, chip: true, ...o }); return true; } return false; };
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 2) A.anim = 'idle';
      if (j === 2 + 0x1E) { A.anim = 'windup'; sp.fx.push({ key: 'judgeman', seq: 'chipbook', x: A.x, y: A.y, t: 0, life: 0xF + 0x1E }); } // animation 6 with his book (t4 0x5A, sub_80E71A0: JudgeMan's animation 8) until the whip ends
      if (j === WHIP) { A.anim = 'whip'; for (const dx of [1, 2, 3]) hit(A.x + dx, A.y, sp.damage, { paralyze: STATUS_FRAMES[0x11] }); } // 0x19050301, r7 0x1101
      if (j === WHIP + 0x1E) { // sub_80BA9A4: columns 4, 3, 2, 1 (game 5–2), rows top down: MegaMan's panels the enemy holds, solid and free
        mins = [];
        for (const x of [4, 3, 2, 1]) for (const y of [0, 1, 2]) if (x <= 2 && sideAt(s, x, y) === 'e' && standable(s, x, y) && !at(s, x, y)) mins.push({ key: 'judgeman', seq: 'press', x, y, fx: x, fy: y, t: 0, life: 1e6, i: mins.length });
        if (mins.length) { A.anim = 'summon'; sp.fx.push(...mins); } else done = j; // animation 5 for 0x1E, copies at 0xF
      }
      if (mins?.length) for (const m of mins) {
        if (m.gone) continue;
        const a = j - (WHIP + 0x1E + 0xF);
        if (a < 0) { m.life = a === -0xF ? 1e6 : m.life; continue; }
        if (a === m.i * 12 + 0x1E) { // sub_80D7CCC: the first enemy ahead in its row, else the first column with an enemy, else off the field
          m.seq = 'pressshut'; m.t = 0;
          const row = foesOf(s).filter(e => e.y === m.y && e.x > m.x).sort((a, b) => a.x - b.x)[0];
          let tgt = row ? [row.x, m.y] : null;
          for (let x = 0; x <= 5 && !tgt; x++) { const e = foesOf(s).filter(e => e.x === x).sort((a, b) => a.y - b.y)[0]; if (e) tgt = [e.x, e.y]; }
          m.tgt = tgt || [6, m.y];
        }
        if (m.tgt) { // 0x24000 a frame, across first, then up or down
          if (Math.abs(m.fx - m.tgt[0]) > 1e-6) m.fx += Math.sign(m.tgt[0] - m.fx) * Math.min(2.25 / 40, Math.abs(m.tgt[0] - m.fx));
          else if (Math.abs(m.fy - m.tgt[1]) > 1e-6) m.fy += Math.sign(m.tgt[1] - m.fy) * Math.min(2.25 / 24, Math.abs(m.tgt[1] - m.fy));
          m.x = Math.round(m.fx); m.y = Math.round(m.fy);
          const arrived = Math.abs(m.fx - m.tgt[0]) < 1e-6 && Math.abs(m.fy - m.tgt[1]) < 1e-6;
          if (m.x > 5 || !standable(s, m.x, m.y) || hit(m.x, m.y, dmg) || arrived) { m.gone = true; m.life = 0; }
        }
      }
      if (mins?.length && done === null && mins.every(m => m.gone)) { // sub_80BAA4C: each column's alliance timer to 1
        done = j; A.anim = 'idle';
        for (let x = 0; x <= 2; x++) if ([0, 1, 2].some(y => sideAt(s, x, y) === 'e')) for (const y of [0, 1, 2]) { const c = s.panels[y][x]; if (c.side === 'e') { c.side = 'p'; c.stolenT = 0; s.events.push({ type: 'areaReturn', x, y }); } } // timer 1: back on the next frame
      }
      if (done !== null && j === done) A.anim = 'vanish';
      if (done !== null && j === done + 2) { A.visible = false; return true; }
      return false;
    };
  },
  CircusMan(s, sp, A) { // t1 0xE (sub_80BA388 … sub_80BA62E): drops his tent 3 panels ahead; on an enemy it squeezes 6 times
    const p = s.player; A.sprite = 'circusman'; A.x = p.x; A.y = p.y;
    const L = 10 + 0x1E + 0x13; let caught = null, out = null;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'chipenter'; } // animation 0x13 for 0xA
      if (j === 10) A.anim = 'idle';
      if (j === 10 + 0x1E) A.anim = 'leap'; // animation 0xD for 0x13
      if (j === L) { A.x += 3; A.z = 0x1E; A.anim = 'tent'; } // 3 panels ahead, Z 0x1E falling 6 a frame for 5
      if (j > L && j <= L + 5) A.z = Math.max(0, A.z - 6);
      if (j === L + 5) { const e = A.x <= 5 && at(s, A.x, A.y); caught = !!(e && e.owner !== 'player'); if (caught) A.anim = 'tentdrop'; else out = j + 0x14; } // flag 0x4000000 on the panel
      if (caught) {
        const C = L + 5 + 0x2E; // animation 0xF for 0x2E, then 0x10 for 0x48: region 0x1605FF01 on his panel every 0xC
        if (j === C) A.anim = 'tentshake';
        if (j >= C && j < C + 0x48 && (j - C) % 0xC === 0) { sp.fx ??= []; sp.fx.push({ key: 'chargehitfx', seq: 'hit', x: A.x, y: A.y, fx: A.x + (rng(s) * 2 - 1) * 0x1F / 40, t: 0, life: 16, z: 0x14 + (rng(s) * 2 - 1) * 0xF }); const e = at(s, A.x, A.y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); }
        if (j === C + 0x48) A.anim = 'chiplift'; // animation 0x11 for 7
        if (j === C + 0x48 + 7) out = j;
      }
      if (out !== null && j === out) A.anim = 'chipexit'; // animation 0x12, rising 6 a frame for 5
      if (out !== null && j > out && j <= out + 5) A.z = (A.z || 0) + 6;
      if (out !== null && j === out + 5) { A.visible = false; return true; }
      return false;
    };
  },
  DiveMan(s, sp, A) { // t1 0xB (sub_80B99E4 … sub_80B9B58), sub_80B9B94 → t3 0x39 Param1 4 on each row's front panel of MegaMan's
    const p = s.player; A.sprite = 'diveman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const W = 0x13 + 0x1E + 0x1E, waves = [];
    const hit = (x, y) => { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); };
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; } // animation 7 for 0x13
      if (j === 0x13) A.anim = 'idle';
      if (j === 0x13 + 0x1E) { A.anim = 'leap'; s.effects.push({ kind: 'shake', t: 0, life: 0x1E }); } // animation 4 for 0x1E
      if (j === W) {
        A.anim = 'slam'; // animation 5 for 0x3C
        for (const y of [0, 1, 2]) { // object_getClosestPanelMatchingRowFiltered: MegaMan's front panel in the row; needs 0x10, not 0x3800000
          let x = 5; while (x >= 0 && sideAt(s, x, y) !== 'p') x--;
          if (x < 0 || !standable(s, x, y) || at(s, x, y)) continue;
          const w = { key: 'diveman', seq: 'wave', x, y, t: 0, life: 0x20, z: 0, born: j }; waves.push(w); sp.fx.push(w); hit(x, y); // 0xA050201 on its panel for 0x20
        }
      }
      for (const w of waves) { // 0x13 in: its next two panels for 0xD; effect 0x2B on them at 0x19 and 0x20
        const a = j - w.born;
        if (a === 0x13) { hit(w.x + 1, w.y); hit(w.x + 2, w.y); }
        if (a === 0x19 && w.x + 2 <= 5) sp.fx.push({ key: 'diveman', seq: 'chipsplash', x: w.x + 2, y: w.y, t: 0, life: 24 });
        if (a === 0x20 && w.x + 1 <= 5) sp.fx.push({ key: 'diveman', seq: 'chipsplash', x: w.x + 1, y: w.y, t: 0, life: 24 });
      }
      if (j === W + 0x1E) s.effects.push({ kind: 'shake', t: 0, life: 0x1E });
      if (j === W + 0x28) A.anim = 'idle';
      if (j === W + 0x3C) A.anim = 'dive'; // animation 8 for 0xE
      if (j === W + 0x3C + 0xE) { A.visible = false; return true; }
      return false;
    };
  },
  BlastMan(s, sp, A) { // t1 0x6 (sub_80B8EC4 … sub_80B8FEA), sub_80B903A → t3 0x21 Param1 4, Param2 1 per row
    const p = s.player; A.sprite = 'blastman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const F = 3 + 0x1E + 0x14, flames = [];
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 3) A.anim = 'idle';
      if (j === 3 + 0x1E) A.anim = 'charge'; // animation 0xA for 0x14
      if (j === F) { A.anim = 'release'; for (const y of [A.y - 1, A.y, A.y + 1]) if (y >= 0 && y <= 2) { const f = { key: 'blastman', seq: 'fireball', x: -1, y, fx: -1, fy: y, t: 0, life: 1e6, z: 0 }; flames.push(f); sp.fx.push(f); } }
      sp.flash = flames.filter(f => !f.gone && f.x >= 0 && f.x <= 5).map(f => [f.x, f.y]); // object_highlightPanel on the fire's panel
      for (const f of flames) if (!f.gone) { // byte_80C8454[4] = 6 px a frame, byte_80C8488[1] = 0x118 px; gone at its first hit
        const n = j - F + 1; f.fx = -1 + n * 6 / 40; f.x = Math.round(f.fx);
        if (n >= Math.floor(0x118 / 6)) { f.gone = true; f.life = 0; continue; }
        if (f.x >= 0 && f.x <= 5) { const e = at(s, f.x, f.y); if (e && e.owner !== 'player') { hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); f.gone = true; f.life = 0; } }
      }
      if (j === F + 0x3C + 1) A.anim = 'vanish';
      if (j === F + 0x3C + 4) A.visible = false;
      return j >= F + 0x3C + 4 && flames.every(f => f.gone);
    };
  },
  DustMan(s, sp, A) { // t1 0x18 (sub_80BBF30 … sub_80BC0B0): vacuums the field objects, a rocket arm (t3 0xB0), then shoots them (t3 0xB3)
    const p = s.player; A.sprite = 'dustman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const S = 10 + 0x14 + 0x22, hostile = (x, y) => { const o = at(s, x, y); return o && o.owner !== 'player'; };
    let junk = [], arm = null; const shots = [];
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 10) A.anim = 'idle';
      if (j === 10 + 10) { junk = s.enemies.filter(o => o.kind === 'coil' && o.hp > 0).slice(0, 8); for (const o of junk) o.hp = 0; } // sub_80BC100: BattleState +0xA0, flag2 0x8000
      if (j === 10 + 0x14) A.anim = 'transform'; // animation 0xF for 0x22, 0x11 from 9 left
      if (j === 10 + 0x14 + 0x22 - 9) A.anim = 'mouth';
      if (j === S) { sp.fx.push({ key: 'dustman', seq: 'junk', x: A.x, y: A.y, t: 0, life: 24 }); arm = { key: 'dustman', seq: 'chiparm', x: A.x, y: A.y, fx: A.x + 18 / 40, fy: A.y, t: 0, life: 1e6, z: 0 }; sp.fx.push(arm); }
      if (arm && !arm.stop) { // 6 px a frame; stops at the centre of the first occupied panel, else the last column (sub_80DB828, sub_80DB864)
        const was = arm.fx; arm.fx = Math.min(5, arm.fx + 6 / 40); arm.x = Math.round(arm.fx);
        if (Math.floor(arm.fx) > Math.floor(was) && hostile(Math.floor(arm.fx), A.y)) { arm.fx = Math.floor(arm.fx); arm.stop = j; }
        else if (arm.fx >= 5) arm.stop = j;
        if (arm.stop) { arm.x = Math.round(arm.fx); arm.seq = 'chipslam'; arm.t = 0; }
      }
      if (arm?.stop && j === arm.stop + 5) { // 0x15050A01, crack and shake on a solid panel
        const e = at(s, arm.x, A.y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true });
        if (standable(s, arm.x, A.y)) { crackPanel(s, arm.x, A.y); s.effects.push({ kind: 'shake', t: 0, life: 0x14 }); }
      }
      if (arm?.stop && j === arm.stop + 0x1E) arm.life = 0;
      junk.forEach((o, i) => { if (j === S + 0x14 * (i + 1)) { const k = { key: o.sprite, seq: o.anim || 'idle', pal: o.palette || 0, x: A.x, y: A.y, fx: A.x + 18 / 40, fy: A.y, t: 0, life: 1e6, z: 16 }; shots.push(k); sp.fx.push(k); } });
      for (const k of shots) if (!k.gone) { // t3 0xB3: 6 px a frame, gone at its first hit
        k.fx += 6 / 40; k.x = Math.round(k.fx);
        if (k.x > 5) { k.gone = true; k.life = 0; continue; }
        const e = at(s, k.x, A.y); if (e && e.owner !== 'player') { hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); k.gone = true; k.life = 0; }
      }
      const end = S + 0x14 * (junk.length + 1);
      if (j === end) A.anim = 'vanish';
      if (j === end + 4) A.visible = false;
      return j >= end + 4 && (!arm || (arm.stop && j >= arm.stop + 0x1E)) && shots.every(k => k.gone);
    };
  },
  GroundMan(s, sp, A) { // t1 0x17 (sub_80BBBBC … sub_80BBDAC): drill down the row; if nothing stops him, rocks (t3 0x80)
    const p = s.player; A.sprite = 'groundman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const DASH = 9 + 0x28, RUN = (5 - A.x) * 5; // sub_80BBE0E: |6 − x| × 0x28 / 8
    let stop = null, rocksFrom = null, prev = null; const rocks = [];
    const blocked = (x, y) => !standable(s, x, y) || (at(s, x, y) && at(s, x, y).owner !== 'player'); // byte_80BBD50: 0x10, not 0x05800000
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 9) A.anim = 'idle';
      if (j > 9 && j < DASH) { const n = j - 9; if (n >= 0x28 - 0x19 && n <= 0x28 - 0xA) A.fx = A.x - (n - (0x28 - 0x19) + 1) * 0.5 / 40; if (n === 0x28 - 0x19) A.anim = 'tank'; } // backs up 0.5 px a frame
      if (j >= DASH && stop === null && rocksFrom === null) {
        const n = j - DASH + 1; if (n === 1) { A.anim = 'tankrun'; A.x0 = A.fx ?? A.x; }
        A.fx = A.x0 + n * 8 / 40; const c = Math.round(A.fx);
        if (c !== A.x) { A.x = c; const e = at(s, c, A.y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); } // 0x15050A01 on each new panel
        if (c > 5 || blocked(c, A.y)) { stop = j; A.anim = 'vanish'; }
        else if (n >= RUN) { rocksFrom = j; A.anim = 'idle'; s.effects.push({ kind: 'shake', t: 0, life: 0x96 }); }
      }
      if (rocksFrom !== null && j - rocksFrom < 0x96 && (j - rocksFrom) % 0x19 === 0) { // sub_80BBE58: an enemy's panel, else any enemy panel, not the last one
        const all = [0, 1, 2, 3, 4, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => sideAt(s, x, y) === 'e' && !(prev && prev[0] === x && prev[1] === y));
        const foes = all.filter(([x, y]) => foesOf(s).some(e => e.x === x && e.y === y)), pool = foes.length ? foes : all;
        if (pool.length) { const [x, y] = pool[Math.floor(rng(s) * pool.length)]; prev = [x, y]; const r = { key: 'rock', seq: 'fall', x, y, t: 0, life: 10 + 0x19 + 10, z: 0xA0, born: j }; rocks.push(r); sp.fx.push(r); }
      }
      for (const r of rocks) { // highlight 0xA, fall 0x19 from Z 0xA0 at 0x65000, then region 1 and a crack
        const a = j - r.born; if (a >= 10 && a < 10 + 0x19) r.z = Math.max(0, 0xA0 - (a - 9) * 0x65000 / 0x10000);
        if (a === 10 + 0x19) { r.z = 0; r.seq = 'break'; r.t = 0; const e = at(s, r.x, r.y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); if (standable(s, r.x, r.y)) crackPanel(s, r.x, r.y); }
      }
      if (rocksFrom !== null && j === rocksFrom + 0x96) A.anim = 'vanish';
      const end = stop !== null ? stop + 4 : rocksFrom !== null ? rocksFrom + 0x96 + 4 : null;
      if (end !== null && j === end) A.visible = false;
      return end !== null && j >= end && rocks.every(r => j - r.born > 10 + 0x19);
    };
  },
  TenguMan(s, sp, A) { // t1 0x9 (sub_80B9C14): two dashes, region 4 (his column, rows ±1) on every panel he enters
    const p = s.player; A.sprite = 'tenguman'; A.x = p.x; A.y = p.y;
    const D1 = 3 + 0x1E + 0x17, D2 = D1 + 0x28;
    let last = null;
    const cut = (x, y) => { const c = Math.round(x); if (c === last) return; last = c; for (const dy of [-1, 0, 1]) { const e = at(s, c, Math.round(y) + dy); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); } };
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 3) A.anim = 'idle';
      if (j === 3 + 0x1E) A.anim = 'vanish'; // animation 4 for 0x17, gone after 3
      if (j === 3 + 0x1E + 3) A.visible = false;
      if (j >= D1 && j < D2) { // from game panel (0, 3) at 5 px a frame, +0xA000 a frame, for 0x28
        const n = j - D1 + 1; if (n === 1) { A.visible = true; A.anim = 'chipsweep'; A.z = 16; last = -1; }
        A.fx = -1 + (5 * n + 0.625 * n * (n - 1) / 2) / 40; A.fy = 2; if (A.fx <= 6) cut(A.fx, A.fy);
      }
      if (j >= D2 && j < D2 + 16) { // from game panel (2, 0) at 12 px and 0x73333 down a frame, for 0x28 × 5 / 12
        const n = j - D2 + 1; if (n === 1) { A.anim = 'chipdive'; last = 1; }
        A.fx = 1 + 0.3 * n; A.fy = -1 + 0.3 * n; cut(A.fx, A.fy);
      }
      if (j === D2 + 16) { A.visible = false; return true; }
      return false;
    };
  },
  TomahawkMan(s, sp, A) { // t1 0x7 (sub_80B97C0): a 2×3 chop on the 2 columns ahead (0x700FF11, list 0x11)
    const p = s.player; A.sprite = 'tomahawkman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const SWING = 3 + 0x1E + 0x1E;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 3) A.anim = 'idle';
      if (j === 3 + 0x1E) A.anim = 'windup'; // animation 0xF for 0x1E
      if (j === SWING) A.anim = 'swing'; // animation 0x10 for 0x3C
      if (j === SWING + 5) {
        sp.fx.push({ key: 'tmhkchopfx', seq: 'chop', x: A.x + 1, y: A.y, t: 0, life: 24, z: 16 }); s.effects.push({ kind: 'shake', t: 0, life: 0x1E });
        for (const [dx, dy] of [[1, 0], [1, -1], [1, 1], [2, 0], [2, -1], [2, 1]]) { const e = at(s, A.x + dx, A.y + dy); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true, sword: true }); }
      }
      if (j === SWING + 0x3C + 1) A.anim = 'vanish';
      if (j === SWING + 0x3C + 4) { A.visible = false; return true; }
      return false;
    };
  },
  SpoutMan(s, sp, A) { // t1 0xB (sub_80B9518): hose t3 0x17 for 0x5A, regions every 0x1E (sub_80C6E90)
    const p = s.player; A.sprite = 'spoutman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const gx = A.x + 1, foeCol = c => foesOf(s).some(e => e.x === c - 1) || [0, 1, 2].some(y => { const o = at(s, c - 1, y); return o && o.owner !== 'player'; });
    let col = gx + 1; while (!(foeCol(col) || col <= 1 || col >= 6)) col++; // sub_80B9776 returns the column (game columns 1–6)
    let tip = gx; for (let r = 1; r <= 5; r++) { tip = gx + r; const o = at(s, tip - 1, A.y); if ((o && o.owner !== 'player') || tip === col || tip <= 1 || tip >= 6) break; } // sub_80C6F08: stop at Param3's column
    tip -= 1; const cells = []; for (let x = A.x + 1; x < tip; x++) cells.push([x, A.y]); for (const y of [A.y - 1, A.y, A.y + 1]) if (y >= 0 && y <= 2) cells.push([tip, y]); // sub_80C6F50
    const SPRAY = 6 + 0x1E + 0x42, far = A.x > 2, T = 6 + 0x1E; // beyond his column 3 he throws a water bomb instead (action 8 / 0xC)
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 6) A.anim = 'idle';
      if (far) { // sub_80B95F2 / sub_80B961A → t3 0x22 (Param1 4): 0x18 px ahead, 4 px a frame for 14 frames; on a solid panel a splash t3 0x23 there (cracking it) and on the next one if solid
        if (j === T) A.anim = 'aim';
        if (j === T + 0x14) A.anim = 'throw';
        if (j === T + 0x14 + 14) { const x = A.x + 2; if (x <= 5 && standable(s, x, A.y)) { for (const xx of [x, x + 1]) { if (xx > 5 || !standable(s, xx, A.y)) continue; const e = at(s, xx, A.y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); s.effects.push({ kind: 'splash', x: xx, y: A.y, t: 0 }); } crackPanel(s, x, A.y); } }
        if (j === T + 0x14 + 0x3C) A.anim = 'vanish';
        if (j === T + 0x14 + 0x3C + 8) { A.visible = false; return true; }
        return false;
      }
      if (j === 6 + 0x1E) A.anim = 'windup'; // animation 0xF for 0x42 (0x10 after 9)
      if (j === 6 + 0x1E + 9) A.anim = 'hold';
      if (j === SPRAY) {
        A.anim = 'spray';
        sp.fx.push({ key: 'hosestream', seq: 'nozzle', x: A.x, y: A.y, t: 0, life: 0x5A, z: 2 });
        for (let x = A.x + 1; x < tip; x++) sp.fx.push({ key: 'hosestream', seq: 'stream', x, y: A.y, t: 0, life: 0x5A, z: 2 });
        sp.fx.push({ key: 'hosestream', seq: 'tip', x: tip, y: A.y, t: 0, life: 0x5A, z: 2 });
      }
      if (j >= SPRAY && j < SPRAY + 0x5A && (j - SPRAY) % 0x1E === 0) for (const [x, y] of cells) { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); }
      if (j === SPRAY + 0x5A) A.anim = 'vanish'; // animation 4 for 8
      if (j === SPRAY + 0x5A + 8) { A.visible = false; return true; }
      return false;
    };
  },
  ChargeMan(s, sp, A) { // t1 0x16 (sub_80BB914): cars t3 0xAC behind him (sub_80BBB38), then all run forward 4 px a frame
    const p = s.player; A.sprite = 'chargeman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const trains = [{ who: A, x: A.x }];
    for (let i = 0; i < 5; i++) { const x = A.x - 1 - i; if (x < 0 || !standable(s, x, A.y) || at(s, x, A.y)) break; const c = { key: 'traincar', seq: 'coal', x, y: A.y, fx: x, fy: A.y, t: 0, life: 1e6, z: i + 1 }; sp.fx.push(c); trains.push({ who: c, x }); }
    const GO = 3 + 0x3C, SPEED = 4 / 40;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 3) A.anim = 'idle';
      if (j === 3 + 0x1E) A.anim = 'run'; // animation 0xF with 0x1E of the 0x3C left
      if (j >= GO) for (const tr of trains) {
        if (tr.done) continue;
        const f = j - GO + 1, fx = tr.x + SPEED * f, nx = Math.round(fx), o = tr.who;
        if (o === A) A.fx = fx; else o.fx = fx;
        if (f > (7 - tr.x) * 10) { tr.done = true; if (o === A) A.visible = false; else o.life = 0; continue; } // sub_80BBAEC / sub_80DB04C: |7 − x| × 0x28 / 4
        if (nx !== (tr.px ?? tr.x)) {
          tr.px = nx;
          if (nx <= 5) {
            if (!standable(s, nx, A.y)) { tr.done = true; if (o === A) { A.x = nx; A.anim = 'vanish'; tr.vanish = j; } else o.life = 0; continue; } // a hole: he vanishes, a car breaks (effect 0x12)
            if (o === A) A.x = nx; else o.x = nx;
            const e = at(s, nx, A.y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); // 0x6050A01 on each new panel
          }
        }
      }
      const me = trains[0]; if (me.vanish != null && j === me.vanish + 3) A.visible = false;
      return trains.every(t => t.done) && (me.vanish == null || j >= me.vanish + 3);
    };
  },
  EraseMan(s, sp, A) { // t1 0x15 (sub_80BB608): aim up to 0x168, turning every Param1 frames (byte_80BB88C by row), B fires
    const p = s.player; A.sprite = 'eraseman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const CYCLE = [[1, 2], [0, 1, 2, 1], [0, 1]][A.y], DIRS = [-1, 0, 1]; // byte_80BB860: (1,−1) (1,0) (1,1)
    const every = CHIP_DATA[sp.name]?.params?.[0] ?? 20;
    let ci = 0, left = 0x168, tick = every, fireAt = null, marks = [];
    const line = d => { const out = []; for (let r = 1; r <= 5; r++) { const x = A.x + r, y = A.y + DIRS[d] * r; if (x > 5 || y < 0 || y > 2) break; out.push([x, y]); } return out; };
    const aim = () => { marks = line(CYCLE[ci]).map(([x, y]) => ({ key: 'eraseaim', seq: 'mark', x, y, t: 0, life: every })); sp.fx.push(...marks); }; // sub_80BB81C → t4 0x62, Param1 frames
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 3) A.anim = 'idle';
      if (j === 3 + 0x1E) { A.anim = 'idle'; aim(); }
      if (j > 3 + 0x1E && fireAt === null) {
        if (sp.pressA || --left <= 0) { fireAt = j; A.anim = 'mark'; } // animation 0x11, 10 frames
        else if (--tick <= 0) { tick = every; ci = (ci + 1) % CYCLE.length; aim(); }
      }
      if (fireAt !== null && j === fireAt + 10) { // sub_80BB8B0 → t3 0xC3 per panel: 0x3C, one hit each, paralysis (status 0x10)
        A.anim = 'fire'; const d = CYCLE[ci]; // animation 0x12
        for (const [x, y] of line(d)) {
          sp.fx.push({ key: 'erasebeam', seq: ['up', 'straight', 'down'][d], x, y, t: 0, life: 0x3C, z: [0x23, 0x28, 0x2D][d] });
          const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true, paralyze: STATUS_FRAMES[0x10] });
        }
      }
      if (fireAt !== null && j === fireAt + 10 + 0x3C) A.anim = 'vanish';
      if (fireAt !== null && j === fireAt + 10 + 0x3C + 3) { A.visible = false; return true; }
      return false;
    };
  },
  ElecMan(s, sp, A) { // t1 0x8 (sub_80B9340 … sub_80B9408), bolts t3 0x64
    const p = s.player; A.sprite = 'elecman'; A.x = p.x; A.y = p.y;
    const B = 3 + 30 + 13, end = B + 0x78 + 3, bolts = [];
    const near = (x, y) => Math.abs(x - A.x) <= 2 && Math.abs(y - A.y) <= 2; // panel list 0x26
    const strike = b => {
      const e = at(s, b.x, b.y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true });
      if (b.obstacle) for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) { const o = at(s, b.x + dx, b.y + dy); if (o && o.owner !== 'player') hitEnemy(s, o, sp.damage, { element: sp.element, chip: true, paralyze: STATUS_FRAMES[0x12] }); }
      sp.fx.push({ key: 'elecchipbolt', seq: 'strike', x: b.x, y: b.y, t: 0, life: 30 });
    };
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; sp.fx ??= []; }
      if (j === 3) A.anim = 'idle';
      if (j === 33) A.anim = 'charge';
      if (j === B) { A.anim = 'charged'; for (const e of foesOf(s)) if (near(e.x, e.y)) bolts.push({ x: e.x, y: e.y, at: B + 20 }); }
      if (j === B + 0x3C) for (const o of s.enemies) if (o.hp > 0 && o.kind === 'coil' && o.family === 'Cube' && near(o.x, o.y)) bolts.push({ x: o.x, y: o.y, at: B + 0x3C + 20, obstacle: true });
      sp.flash = bolts.filter(b => j < b.at).map(b => [b.x, b.y]);
      for (const b of bolts) if (j === b.at) strike(b);
      if (j === B + 0x78) A.anim = 'vanish';
      if (j === end) A.visible = false;
      return j >= end;
    };
  },
  PanlSht(s, sp, A) { // BN4 family 0xC sub 38: t4 0x4F (0x80E79B8). By params[3] (0x80E7A90): the panel ahead; every panel of
    // MegaMan's row from the back (game x 6 down); or ahead, above, below and behind (0x80E7B9C). Each that is floor, his side,
    // with nothing on it (0x80E7BC8: 0x10 / 0xF8800A0) is torn up — a hole (0x8009BAC) — into t3 0x7B (0x80DCAA4; sprite
    // 0x0C/0x38, sound 0x1C6): it rises 2 px a frame to 16, waits 0x28 (+4 for each panel before it), sound 0xBF, then flies 10
    // px a frame ahead until it hits (region 1, the chip's damage) or leaves the screen. The time stop lasts until all are gone.
    const p = s.player, v = CHIP_DATA[sp.name]?.params?.[3] ?? 0, y0 = p.y;
    const cand = v === 0 ? [[p.x + 1, y0]] : v === 1 ? [5, 4, 3, 2, 1, 0].map(x => [x, y0]) : [[1, 0], [0, -1], [0, 1], [-1, 0]].map(([dx, dy]) => [p.x + dx, y0 + dy]);
    const ok = ([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && sideAt(s, x, y) === 'p' && standable(s, x, y) && !at(s, x, y) && !(x === p.x && y === p.y);
    const list = cand.filter(ok).map(([x, y], k) => ({ x, y, fx: x * 40, wait: 0x28 + 4 * k, done: false }));
    sp.fx ??= [];
    return j => {
      if (j === 0) { for (const P of list) { breakPanel(s, P.x, P.y); P.f = { key: 'bn4panlsht', seq: 'panel', x: P.x, y: P.y, z: 0, t: 0, life: 1e6 }; sp.fx.push(P.f); } if (list.length) s.events.push({ type: 'sound', id: 0x1C6, game: 'bn4' }); }
      for (const P of list) {
        if (P.done) continue;
        if (j < 8) { P.f.z = 2 * (j + 1); continue; }
        if (j < 8 + P.wait) continue;
        if (j === 8 + P.wait) s.events.push({ type: 'sound', id: 0xBF, game: 'bn4' });
        P.fx += 10; const x = Math.floor((P.fx + 20) / 40); P.f.x = P.fx / 40;
        if (x > 6) { P.done = true; P.f.life = 0; continue; }
        const e = x <= 5 ? at(s, x, P.y) : null;
        if (e && e.owner !== 'player' && e.hp > 0) { hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); P.done = true; P.f.life = 0; }
      }
      return j > 0 && list.every(P => P.done);
    };
  },
  GutPnch(s, sp, A) { // BN4 family 0xC sub 54: t4 0x64 (0x80E90CC) hides MegaMan, 0x1E, then GutsMan t1 0x42 (0x80C83F8; sprite
    // 0x08/0x02) on his panel: animation 3 and sound 0xB0, 5 frames; then (0x80C8484 — if his panel is valid) animation 0 for 2
    // frames, animation 0xF and sound 0xA4, and 8 frames on a hit on the panel ahead (0x04050601: region 1, hit modifier 0x21 —
    // bit 0x20 is BN4's one-panel knockback, 0x800B1C0 table 0x800B218 entry (−1, 0, 1) × the side sign: the enemy goes one
    // panel back if it can), 0x14 frames on, 0x15 more, animation 0, then animation 4 for 5 frames (0x80C859A).
    const p = s.player; A.sprite = 'gutsman'; A.flip = false; A.x = p.x; A.y = p.y; A.pal = 0;
    const P = 7, HIT = P + 8, END = P + 0x15 + 0x15 + 5;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; s.events.push({ type: 'sound', id: 0xB0, game: 'bn4' }); }
      if (j === 5) A.anim = 'idle';
      if (j === P) { A.anim = 'punch'; s.events.push({ type: 'sound', id: 0xA4, game: 'bn4' }); }
      if (j === HIT) for (let r = 1; r <= (sp.def.reach || 1); r++) { const e = at(s, A.x + r, A.y); if (e && e.owner !== 'player' && e.hp > 0) { hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); // BN3 GutStrgt: 2 panels (sp.def.reach); BN3 GutImpct / BN4 GutPnch push
        if (sp.def.push !== false && e.hp > 0 && !e.cells && e.kind !== 'coil' && sideAt(s, e.x + 1, e.y) === 'e' && standable(s, e.x + 1, e.y) && !at(s, e.x + 1, e.y)) { e.x++; e.drawX = e.x; } } } // the knockback
      if (j === P + 0x2A) A.anim = 'vanish';
      if (j === END) A.visible = false;
      return j >= END;
    };
  },
  RollAro(s, sp, A) { // BN4 family 0xC sub 53: t4 0x63 (0x80E8FA0) hides MegaMan, 0x1E, then Roll t1 0x41 (0x80C8120; sprite 0x08/0x01)
    // on his panel: warp effect 0x2E and sound 0xB0, 0xF frames; animation 7 for 0xA; then the arrow — CPU Roll's t3 0xB, record
    // 0xF (0x80CE5B0: sprite 0x0C/0x10, 7 px a frame, 8 panels) from 8 px ahead, 36 up — and 6 frames; animation 0 for 0x1E;
    // animation 4 for 5 and away up 15 px a frame. Its other effect (removing an enemy's chips) has no target vs the CPU.
    const p = s.player; A.sprite = 'roll'; A.flip = false; A.x = p.x; A.y = p.y; A.pal = 0; sp.fx ??= [];
    const S = 0x10, F = S + 0xB, I = F + 7, V = I + 0x1F, END = V + 5 + 11;
    let ar = null;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; sp.fx.push({ key: 'bn4sparkle', seq: 'sparkle', x: A.x, y: A.y, z: 20, t: 0, life: 16, once: true }); /* effect 0x2E, 0x14 px up */ s.events.push({ type: 'sound', id: 0xB0, game: 'bn4' }); }
      if (j === S) A.anim = 'shoot';
      if (j === F) { s.events.push({ type: 'sound', id: 0x132, game: 'bn4' }); ar = { fx: A.x + 8 / 40, cell: A.x, n: 0, f: { key: 'bn4arrow', seq: 'fly', x: A.x + 8 / 40, y: A.y, z: 36, t: 0, life: 1e6 } }; sp.fx.push(ar.f); }
      if (ar && !ar.done) {
        ar.fx += 7 / 40; ar.f.x = ar.fx; const c = Math.round(ar.fx);
        if (c !== ar.cell) { ar.cell = c; if (++ar.n > 8 || c > 5) { ar.done = true; ar.f.life = 0; } }
        const e = !ar.done && at(s, c, A.y);
        if (e && e.owner !== 'player' && e.hp > 0) { hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); ar.done = true; ar.f.life = 0; }
      }
      if (j === I) A.anim = 'idle';
      if (j === V) A.anim = 'vanish';
      if (j > V + 5) A.z = (A.z || 0) + 15;
      if (j === END) { A.visible = false; A.z = 0; }
      return j >= END && (!ar || ar.done);
    };
  },
  MetlGer(s, sp, A) { // BN4 family 0xC sub 34: t4 0x49 (0x80E7244). In the time stop, the first panel of MegaMan's row from game x 1
    // that is enemy floor with no object on it (object_getClosestPanelMatchingRowFiltered, 0x30 / 0xF800000) gets a MetalGear t3
    // 0x76 (0x80DC006 → 0x80DBD94, mode 1: MegaMan's side object; 50 HP, enemy attacks break it; 0x708 frames), sound 0xA0, then 0x3C.
    // The gear rolls 0.5 px a frame toward the back, turning inside the area it stands in like MetalMan's, hitting what it meets.
    const p = s.player, y = p.y;
    let gx = null;
    for (let x = 0; x <= 5 && gx == null; x++) if (sideAt(s, x, y) === 'e' && standable(s, x, y) && !(at(s, x, y) && at(s, x, y).kind === 'coil')) gx = x;
    return j => {
      if (j === 0 && gx != null) {
        s.events.push({ type: 'sound', id: 0xA0, game: 'bn4' });
        let fx = gx, vx = 0.5 / 40; const area = sideAt(s, gx, y), touching = new Set(), d = sp.damage, el = sp.element;
        const f = { kind: 'bfx', key: 'bn4metalgear', seq: 'roll', x: gx, y, z: 0, t: 0, life: 0x708 };
        s.effects.push(f);
        s.hazards.push({ kind: 'fn', owner: 'player', t: 0, fieldObj: { hp: 50, x: gx, y }, step: h => { // t3 0x76 mode 1: one of MegaMan's side's field objects, 50 HP (0x80DBD94)
          if (h.t >= 0x708 || h.fieldObj.hp <= 0) { f.life = f.t; return false; }
          const nx = fx + vx, c = Math.round(nx + Math.sign(vx) * 0.5), gc = Math.round(fx);
          if (c !== gc && (c < 0 || c > 5 || sideAt(s, c, y) !== area || !standable(s, c, y))) vx = -vx; else fx = nx;
          f.x = fx; const cx = Math.round(fx); h.fieldObj.x = cx;
          for (const e of s.enemies) if (e.owner !== 'player' && e.hp > 0) {
            const on = e.x === cx && e.y === y;
            if (on && !touching.has(e)) hitEnemy(s, e, d, { element: el, chip: true });
            if (on) touching.add(e); else touching.delete(e);
          }
          return true;
        } });
      }
      return j >= 0x3C;
    };
  },
  NumbrBl(s, sp, A) { // BN4 family 0xC sub 58: t4 0x69 (0x80E970C) hides MegaMan, 0x1E, then a Navi t1 0x45 (0x80C8CC4; sprite
    // 0x08/0x08) on his panel: animation 3 and sound 0xB0, 5 frames; animation 0 for 0x14; then 3 throws (Param1 + 3, 0x80C8DD4):
    // 8 frames, animation 7 and a ball t3 0x91 (0x80DF4E4; sprite 0x10/0x05, 3 px a frame from the panel ahead, 16 up) that
    // bursts on the first thing it meets (effect 0, sound 0xC8; power code 1049 = MegaMan's HP mod 100), then 0x18; animation 0
    // for 0x1E; animation 4 for 5.
    const p = s.player; A.sprite = 'bn4numbrnavi'; A.flip = false; A.x = p.x; A.y = p.y; A.pal = 0; sp.fx ??= [];
    const balls = [], T0 = 5 + 0x15, per = 9 + 0x19, END = T0 + 3 * per + 0x1F + 5;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; s.events.push({ type: 'sound', id: 0xB0, game: 'bn4' }); }
      if (j === 5) A.anim = 'idle';
      for (let k = 0; k < 3; k++) if (j === T0 + k * per + 9) {
        A.anim = 'throw';
        const b = { fx: A.x + 1, f: { key: 'bn4numball', seq: 'fly', x: A.x + 1, y: A.y, z: 16, t: 0, life: 1e6 } }; balls.push(b); sp.fx.push(b.f);
      }
      if (j === T0 + 3 * per) A.anim = 'idle';
      if (j === T0 + 3 * per + 0x1F) A.anim = 'vanish';
      if (j === END) A.visible = false;
      for (const b of balls) {
        if (b.done) continue;
        const c = Math.round(b.fx);
        if (c > 5) { b.done = true; b.f.life = 0; continue; }
        const e = at(s, c, A.y);
        if (e && e.owner !== 'player' && e.hp > 0) { hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); b.done = true; b.f.life = 0; s.effects.push({ kind: 'blast', x: c, y: A.y, t: 0 }); s.events.push({ type: 'sound', id: 0xC8, game: 'bn4' }); continue; }
        b.fx += 3 / 40; b.f.x = b.fx;
      }
      return j >= END && balls.every(b => b.done);
    };
  },
  GutsMan4(s, sp, A) { // BN4 GutsMan chips (family 0xC sub 5 → t4 0x10, 0x80E31E8): MegaMan hidden, 0x1E, GutsMan t1 0x14 (0x80B999C;
    // sprite 0x08/0x02, Param1 = params[3]: 0 / SP 3 / DS 4): animation 3 and sound 0xB0, 5; animation 0 for 0x14; animation 0xA
    // for 0x5A, and 20 frames in a hit on the panel ahead (0x04050601, flags 1) and t3 0x1C in mode 1 (2 for SP / DS) — CPU
    // GutsMan's slam: if that panel stands, sound 0xA2, shake 40 and mode-many shuffled enemy panels cracked (0x80D05FE); 30
    // later 3 rocks t3 0x1D — on the enemy side's Navi (0x80D06BE; none in a virus battle) and on shuffled free enemy panels;
    // then animation 4 for 5.
    const p = s.player, v = bn4Tier(sp), mode = v >= 3 ? 2 : 1; A.sprite = 'gutsman'; A.flip = false; A.x = p.x; A.y = p.y; A.pal = bn4NaviPal(2, v); sp.fx ??= [];
    const S = 5 + 0x15, HIT = S + 20, ROCKS = HIT + 30, END = S + 0x5B + 5, rocks = [];
    return j => {
      bn4Appear(s, A, j, S, END);
      if (j === S) A.anim = 'slam';
      if (j === HIT) {
        const fx = A.x + 1, fy = A.y, e = at(s, fx, fy);
        if (e && e.owner !== 'player' && e.hp > 0) hitEnemy(s, e, sp.damage, { element: sp.element, chip: true });
        if (fx <= 5 && standable(s, fx, fy)) {
          s.effects.push({ kind: 'shake', t: 0, life: 40 }); s.events.push({ type: 'sound', id: 0xA2, game: 'bn4' });
          const side = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (sideAt(s, x, y) === 'e' && standable(s, x, y) && !(x === fx && y === fy)) side.push([x, y]);
          for (const [x, y] of shuffled(s, side).slice(0, mode)) crackPanel(s, x, y);
        }
      }
      if (j === ROCKS) {
        const navi = s.enemies.find(e => e.kind === 'navi' && e.hp > 0 && e.owner !== 'player');
        const area = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (sideAt(s, x, y) === 'e' && !at(s, x, y)) area.push([x, y]);
        const cells = navi ? [[navi.x, navi.y], ...shuffled(s, area).slice(0, 2)] : shuffled(s, area).slice(0, 3);
        s.events.push({ type: 'sound', id: 0xA3, game: 'bn4' });
        for (const [x, y] of cells) { const r = { x, y, z: 160, vz: 0, f: { key: 'bn4rock', seq: 'rock', x, y, z: 160, t: 0, life: 1e6 } }; rocks.push(r); sp.fx.push(r.f); }
      }
      for (const r of rocks) {
        if (r.done) continue;
        r.vz += 0.0625; r.z -= r.vz; r.f.z = Math.max(0, r.z);
        const e = at(s, r.x, r.y);
        if (r.z < 30 && e && e.owner !== 'player' && e.hp > 0) { hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); r.done = true; r.f.life = 0; }
        else if (r.z <= 0) { r.done = true; r.f.life = 0; }
      }
      return j >= END && rocks.every(r => r.done);
    };
  },
  FireMan4(s, sp, A) { // BN4 FireMan chips (family 0xC sub 4 → t4 0xF → FireMan t1 0x12, 0x80B92A2; sprite 0x08/0x05): appear;
    // animation 0 for 0x14; animation 0xA for 0x5A with CPU FireMan's flamethrower — t3 9 (0x80CE49C) Param 0x01F05005: 5
    // flames from the panel ahead along the row, one a panel on every 4 frames, 0x50 frames each (the 0x80 bit, set in the story
    // when MegaMan's HP matches a list at 0x80B9298, isn't used here); sound 0xA8 every 16 frames; animation 4 for 5.
    const p = s.player, v = bn4Tier(sp); A.sprite = 'fireman'; A.flip = false; A.x = p.x; A.y = p.y; A.pal = bn4NaviPal(5, v); sp.fx ??= [];
    const S = 5 + 0x15, END = S + 0x5B + 5, flames = [];
    return j => {
      bn4Appear(s, A, j, S, END);
      if (j === S) { A.anim = 'blaze'; for (let k = 0; k < 5; k++) { const x = A.x + 1 + k; if (x > 5) break; flames.push({ x, start: j + 4 * k, hit: new Set(), f: null }); } }
      if (j >= S && j < S + 0x5A && (j - S) % 16 === 0) s.events.push({ type: 'sound', id: 0xA8, game: 'bn4' });
      for (const F of flames) {
        if (j < F.start || j >= F.start + 0x50) { if (F.f && j >= F.start + 0x50) F.f.life = 0; continue; }
        if (!F.f) { F.f = { key: 'bn4flame', seq: 'flame', x: F.x, y: A.y, z: 0x22, t: 0, life: 1e6 }; sp.fx.push(F.f); }
        const e = at(s, F.x, A.y);
        if (e && e.owner !== 'player' && e.hp > 0 && !F.hit.has(e)) { F.hit.add(e); hitEnemy(s, e, sp.damage, { element: 'fire', chip: true }); }
      }
      return j >= END && j >= (flames.at(-1)?.start ?? 0) + 0x50;
    };
  },
  AquaMan4(s, sp, A) { // BN4 AquaMan chips (family 0xC sub 7 → t4 0x16 → AquaMan t1 0x1A, 0x80BAF88; sprite 0x08/0x0B): appear;
    // animation 0 for 0x14; animation 0xA for 0xA, then a faucet t3 0x33 (0x80D3468; sprite 0x10/0x10) on the panel ahead if
    // it is floor with nothing on it (else effect 0x15): animation 0 and sound 0xA0 for 0x14, 1 for 0x14, 5 for 0x19 (holding
    // the chip button raises a spray count, but 0x80D362E then overwrites it with 2, so every faucet sprays twice, as here), then per spray animation 2 and a hit on the panel ahead of it
    // (region 1) for 8, animation 3 and a hit 2 ahead for 7 (sound 0xA1); 0xA; animation 4 for 4; 0x14; gone (effect 0x15).
    // AquaMan waits for it, 0x14, then animation 4 for 0xA.
    const p = s.player, v = bn4Tier(sp); A.sprite = 'aquaman'; A.flip = false; A.x = p.x; A.y = p.y; A.pal = bn4NaviPal(0xB, v); sp.fx ??= [];
    const S = 5 + 0x15, F0 = S + 0xA, fx = A.x + 1, ok = fx <= 5 && standable(s, fx, A.y) && !at(s, fx, A.y);
    const SPRAY = F0 + 0x14 + 0x14 + 0x19, FEND = SPRAY + 2 * 15 + 0xA + 4 + 0x14, END = (ok ? FEND : F0) + 0x14 + 0xA;
    let f = null;
    const hit = x => { const e = at(s, x, A.y); if (e && e.owner !== 'player' && e.hp > 0) hitEnemy(s, e, sp.damage, { element: 'aqua', chip: true }); };
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; s.events.push({ type: 'sound', id: 0xB0, game: 'bn4' }); }
      if (j === 5) A.anim = 'idle';
      if (j === S) A.anim = 'faucet';
      if (j === F0) { A.anim = 'idle'; if (ok) { f = { key: 'bn4faucet', seq: 'appear', x: fx, y: A.y, z: 0, t: 0, life: 1e6 }; sp.fx.push(f); s.events.push({ type: 'sound', id: 0xA0, game: 'bn4' }); } else s.effects.push({ kind: 'puff', x: Math.min(fx, 5), y: A.y, t: 0 }); }
      if (f) {
        const k = j - F0;
        if (k === 0x14) f.seq = 'wait', f.t = 0;
        if (k === 0x28) f.seq = 'charge', f.t = 0;
        for (let n = 0; n < 2; n++) {
          if (j === SPRAY + 15 * n) { f.seq = 'spray1'; f.t = 0; hit(fx + 1); s.events.push({ type: 'sound', id: 0xA1, game: 'bn4' }); }
          if (j === SPRAY + 15 * n + 8) { f.seq = 'spray2'; f.t = 0; hit(fx + 2); }
        }
        if (j === SPRAY + 30 + 0xA) { f.seq = 'stop'; f.t = 0; }
        if (j === FEND) { f.life = 0; s.effects.push({ kind: 'puff', x: fx, y: A.y, t: 0 }); f = null; }
      }
      if (j === END - 0xA) A.anim = 'vanish';
      if (j === END) A.visible = false;
      return j >= END;
    };
  },
  SparkMan4(s, sp, A) { // BN4 SparkMan chips (family 0xC sub 3 → t4 0xE, 0x80E2FEC: MegaMan hidden, 0xA, then SparkMan t1 0x10
    // 0x80B89C0; sprite 0x08/0x13): on a floor panel animation 3 and sound 0xB9 for 0xA, animation 4 (0x14), then animation 5,
    // sound 0xBA and CPU SparkMan's spark t3 0x22 (0x80D1272 → 0x80D1252, Param 0x104: delay 4, climbing) on the panel ahead:
    // each link lasts 19 frames, hits once, and after its delay (doubled when it steps a column) starts the next — up to the
    // top row, a column on, down to the bottom, a column on... off the field. 0x1C more, then the t4 waits 0x14.
    const p = s.player, v = bn4Tier(sp); A.sprite = 'sparkman'; A.flip = false; A.x = p.x; A.y = p.y; A.pal = v === 3 ? 3 : 0; sp.fx ??= [];
    const C = 0xA, H = C + 0x14, END = H + 0x1C, links = [];
    const link = (x, y, up, t0) => { if (x < 0 || x > 5 || y < 0 || y > 2) return; let nx = x, ny = y, nup = up; if (up) { if (y === 0) { nx = x + 1; nup = 0; } else ny = y - 1; } else { if (y === 2) { nx = x + 1; nup = 1; } else ny = y + 1; } links.push({ x, y, t0, next: [nx, ny, nup, t0 + 4 * (nx !== x ? 2 : 1)], hit: false, f: null }); s.events.push({ type: 'sound', id: 0xB8, game: 'bn4' }); };
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'castAppear'; s.events.push({ type: 'sound', id: 0xB9, game: 'bn4' }); }
      if (j === C) A.anim = 'cast';
      if (j === H) { A.anim = 'castHold'; s.events.push({ type: 'sound', id: 0xBA, game: 'bn4' }); link(A.x + 1, A.y, 1, j); }
      for (const L of links.slice()) {
        const k = j - L.t0;
        if (k === 0) { L.f = { key: 'sparkman', seq: 'spark', x: L.x, y: L.y, z: 0, t: 0, life: 19, pal: 0 }; sp.fx.push(L.f); }
        if (!L.hit && k < 19 - 7) { const e = at(s, L.x, L.y); if (e && e.owner !== 'player' && e.hp > 0) { L.hit = true; hitEnemy(s, e, sp.damage, { element: 'elec', chip: true }); } }
        if (j === L.next[3]) link(...L.next.slice(0, 3), j);
      }
      if (j === END) A.visible = false;
      return j >= END && links.every(L => j >= L.t0 + 19);
    };
  },
  TopMan4(s, sp, A) { // BN4 TopMan chips (family 0xC sub 1 → t4 0xB: MegaMan hidden, 0xA, TopMan t1 0xE 0x80B8520; sprite 0x08/0x12):
    // on a floor panel, four tops t3 0x29 (0x80D1DD0: his animation 8, sound 0xA0) at (+2, −1), (+4, −1), (+4, +1), (+2, +1)
    // (0x80B8640) on floor panels without objects, lasting 0x1E + 15 × k frames, hitting what touches them; animation 4 for 0x1E
    // (sound 0xAC), animation 5 to its end, then animation 6, sound 0xB6 and a jump — 0x1B0AD px a frame ahead, 11 up slowing
    // 0x4F80 a frame; landing: shake 10, sound 0xA2 and region-1 hits on that panel 3 times 0xC apart while it stands.
    const p = s.player, v = bn4Tier(sp); A.sprite = 'topman'; A.flip = false; A.x = p.x; A.y = p.y; A.pal = v === 3 ? 3 : 0; sp.fx ??= [];
    const tops = [], JUMP = 0x1E + 8; let fx = A.x * 40, vz = 0, z = 0, landed = null, hits = 0;
    const hitAt = (x, y, set) => { const e = at(s, x, y); if (e && e.owner !== 'player' && e.hp > 0 && (!set || !set.has(e))) { set?.add(e); hitEnemy(s, e, sp.damage, { chip: true }); } };
    return j => {
      if (j === 0) {
        A.visible = true; A.anim = 'windup';
        [[2, -1], [4, -1], [4, 1], [2, 1]].forEach(([dx, dy], k) => { const x = A.x + dx, y = A.y + dy; if (x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(s, x, y) && !(at(s, x, y)?.kind === 'coil')) { const f = { key: 'topman', seq: 'top', x, y, z: 0, t: 0, life: 0x1E + 15 * k }; sp.fx.push(f); tops.push({ x, y, end: 0x1E + 15 * k, hit: new Set() }); } });
        if (tops.length) s.events.push({ type: 'sound', id: 0xA0, game: 'bn4' });
      }
      for (const T of tops) if (j < T.end) hitAt(T.x, T.y, T.hit);
      if (j < 0x1E && j % 4 === 0) s.events.push({ type: 'sound', id: 0xAC, game: 'bn4' });
      if (j === 0x1E) A.anim = 'launch';
      if (j === JUMP) { A.anim = 'spin'; vz = 11; s.events.push({ type: 'sound', id: 0xB6, game: 'bn4' }); }
      if (j > JUMP && landed == null) {
        fx += 0x1B0AD / 65536; z += vz; vz -= 0x4F80 / 65536; A.fx = undefined; A.drawFx = fx / 40; A.z = Math.max(0, z);
        if (z < 0) { A.z = 0; A.x = Math.round(fx / 40); landed = j; s.effects.push({ kind: 'shake', t: 0, life: 10 }); s.events.push({ type: 'sound', id: 0xA2, game: 'bn4' }); }
      }
      if (landed != null && hits < 3 && j === landed + 0xC * hits) { if (A.x <= 5) hitAt(A.x, A.y); hits = A.x <= 5 && standable(s, A.x, A.y) ? hits + 1 : 3; }
      const done = landed != null && hits >= 3 && j >= landed + 0x24 && j >= Math.max(0, ...tops.map(T => T.end));
      if (done) A.visible = false;
      return done;
    };
  },
  BurnerMan4(s, sp, A) { // BN4 BurnerMan chips (family 0xC sub 8 → t4 0x18: MegaMan hidden, 0xA, BurnerMan t1 0x23 0x80BE168; sprite
    // 0x08/0x15): on a floor panel, two burners t3 0x3A (0x80D46DC: his sprite, palette SP 2 / DS 4) 2 ahead in the rows above
    // and below, 8.5 px toward the middle (0x80D47A0), sound 0xA0. Each, after 0x14 + 30 / 40 frames (animations 9 / 0xA and
    // 0xC / 0xD), fires (animation 0xB / 0xE, sound 0xA8) for 78 / 68 frames with hit boxes t3 0x7C on the 2 panels of its
    // column toward and past MegaMan's row (0x80D48B8). BurnerMan: animation 4 for 0x32 after the first 0x14, then animation 5
    // with CPU BurnerMan's flamethrower t3 0x37 (0x80D3FA8) on the panel ahead, 8 px back, for 60: the 3 panels from there, a
    // hit box each (each hits once); sound 0x14D every 16 for 0x3C.
    const p = s.player, v = bn4Tier(sp); A.sprite = 'burnerman'; A.flip = false; A.x = p.x; A.y = p.y; A.pal = v === 3 ? 2 : 0; sp.fx ??= [];
    const bpal = v === 3 ? 2 : v === 4 ? 4 : 0, boxes = [], FL = 0x14 + 0x32, END = FL + 0x3C;
    const ok = standable(s, A.x, A.y);
    const box = (x, y, from, to) => { if (x >= 0 && x <= 5 && y >= 0 && y <= 2) boxes.push({ x, y, from, to, done: false }); };
    const burners = ok ? [[-1, 0], [1, 1]].map(([dy, k]) => ({ k, x: A.x + 2, y: A.y + dy, f: null })).filter(B => B.y >= 0 && B.y <= 2 && B.x <= 5) : [];
    return j => {
      if (!ok) return true;
      if (j === 0) {
        A.visible = true; A.anim = 'idle'; s.events.push({ type: 'sound', id: 0xA0, game: 'bn4' });
        for (const B of burners) { B.f = { key: 'burnerman', seq: B.k ? 'b1' : 'b0', x: B.x + (B.k ? -8.5 : 8.5) / 40, y: B.y, z: 0, t: 0, life: 1e6, pal: bpal, flip: false }; sp.fx.push(B.f); }
      }
      for (const B of burners) {
        const W = 0x14 + [30, 40][B.k], F = W + [78, 68][B.k];
        if (j === 0x14) { B.f.seq = B.k ? 'b1wind' : 'b0wind'; B.f.t = 0; }
        if (j === W) { B.f.seq = B.k ? 'b1fire' : 'b0fire'; B.f.t = 0; s.events.push({ type: 'sound', id: 0xA8, game: 'bn4' }); const dy = B.k ? -1 : 1; box(B.x, B.y + dy, j, F); box(B.x, B.y + 2 * dy, j, F); }
        if (j === F) { B.f.life = 0; s.effects.push({ kind: 'puff', x: B.x, y: B.y, t: 0 }); }
      }
      if (j === 0x14) A.anim = 'flameWind';
      if (j === FL) { A.anim = 'flame'; const f = { key: 'burnerman', seq: 'fire', x: A.x + 1 - 8 / 40, y: A.y, z: 0, t: 0, life: 60, flip: false }; sp.fx.push(f); for (let d = 1; d <= 3; d++) box(A.x + d, A.y, j, j + 60); }
      if (j >= FL && j < END && (j - FL) % 16 === 0) s.events.push({ type: 'sound', id: 0x14D, game: 'bn4' });
      for (const b of boxes) if (!b.done && j >= b.from && j < b.to) { const e = at(s, b.x, b.y); if (e && e.owner !== 'player' && e.hp > 0) { b.done = true; hitEnemy(s, e, sp.damage, { element: 'fire', chip: true }); } }
      const last = Math.max(END, ...burners.map(B => 0x14 + [30, 40][B.k] + [78, 68][B.k]));
      if (j === END) A.visible = false;
      return j >= last;
    };
  },
  ThunMan4(s, sp, A) { // BN4 ThunMan chips (family 0xC sub 35 → t4 0x42, spawner params[5] / 4 = 1 of 0x80E6AE0 → ThunderMan t1 0x37
    // 0x80C5920; sprite 0x08/0x06): MegaMan hidden, 0x1E; ThunderMan flickers in (sound 0xB0, 0x1F by 2s), 0x14; on a floor
    // panel animation 0xF for 0x1E, then animation 0xA and three thunderbolts — CPU ThunderMan's t3 0x71 (0x80DB6CE) at game
    // column +3 in rows 1, 2, 3 (0x80C5B3A), 0x14 apart: each panel flashes 33 frames, then the bolt (sound 0xAD at its start,
    // sprite 0x14/0x14) hits it for 20; animation 0 for 0x1E; animation 4 for 5.
    const p = s.player, v = bn4Tier(sp); A.sprite = 'thunderman'; A.flip = false; A.x = p.x; A.y = p.y; A.pal = bn4NaviPal(6, v); sp.fx ??= [];
    const IN = 16, R = IN + 0x14, B = R + 0x1E, I = B + 3 * 0x14, END = I + 0x1E + 5, bolts = [];
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; s.events.push({ type: 'sound', id: 0xB0, game: 'bn4' }); }
      if (j < IN) A.flicker = j; else A.flicker = 0;
      if (j === R) A.anim = 'raise';
      if (j === B) A.anim = 'call';
      for (let k = 0; k < 3; k++) if (j === B + 0x14 * k) { const x = A.x + 3; s.events.push({ type: 'sound', id: 0xAD, game: 'bn4' }); if (x <= 5) bolts.push({ x, y: k, t0: j, f: null, done: false }); }
      for (const L of bolts) {
        if (L.done) continue;
        const k = j - L.t0;
        if (k < 33) continue; // the panel's flashing isn't drawn here
        if (!L.f) { L.f = { key: 'bn4bolt', seq: 'bolt', x: L.x, y: L.y, z: 0, t: 0, life: 20 }; sp.fx.push(L.f); }
        const e = at(s, L.x, L.y);
        if (e && e.owner !== 'player' && e.hp > 0) { hitEnemy(s, e, sp.damage, { element: 'elec', chip: true }); L.done = true; L.f.life = 0; }
        else if (k >= 33 + 20) L.done = true;
      }
      if (j === I) A.anim = 'idle';
      if (j === END - 5) A.anim = 'vanish';
      if (j === END) A.visible = false;
      return j >= END && bolts.every(L => L.done);
    };
  },
  MetlMan4(s, sp, A) { // BN4 MetalMan chips (t4 0x42, spawner 4 → MetalMan t1 0x40 0x80C7D44; sprite 0x08/0x09): MegaMan hidden,
    // 0x1E; MetalMan on his panel, animation 0 for 0x16 (holding the chip button, the D-pad moves the target, 0x80C8002; a new target: animation 4
    // for 3, then animation 3 there for 3); animation 0xF and sound 0xB7 for 0x28; animation 0xA for 0x3C, and 4 in (0x80C80A4) a hit on the panel ahead
    // (0x15050A01: region 1); if it stands, it breaks (0x8009C4C), shake 40, sound 0xA2 and CPU MetalMan's 20-frame hold on
    // the enemy area (0x80F3E36: effect 0x47, sprite 0x14/0x13, on the punched panel — a visual); animation 4 for 5.
    const p = s.player, v = bn4Tier(sp); A.sprite = 'metalman'; A.flip = false; A.x = p.x; A.y = p.y; A.pal = bn4NaviPal(6, v);
    let AIM = 0x16, P = AIM + 0x28, HIT = P + 4, END = P + 0x3C + 5, tx = A.x, ty = A.y, lock = 0, prev = null;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; }
      if (j < 0x16) { // 0x80C8002: with the chip button held, each new D-pad press moves the target (game x 1–6, rows 1–3); let go, it's fixed
        const held = !!sp.input?.b, dir = sp.input?.dir || null;
        if (!held) { if (lock === 1) lock = 2; } else if (lock !== 2) { lock = 1; if (dir && dir !== prev) { if (dir === 'up') ty = Math.max(0, ty - 1); if (dir === 'down') ty = Math.min(2, ty + 1); if (dir === 'left') tx = Math.max(0, tx - 1); if (dir === 'right') tx = Math.min(5, tx + 1); } }
        prev = dir;
      }
      if (j === 0x16 && (tx !== A.x || ty !== A.y)) { A.anim = 'vanish'; AIM += 6; P += 6; HIT += 6; END += 6; } // 3 out, then 3 in at the target
      if (j === 0x16 + 3 && AIM > 0x16) { A.x = tx; A.y = ty; A.anim = 'appear'; }
      if (j === AIM) { A.anim = 'punchAim'; s.events.push({ type: 'sound', id: 0xB7, game: 'bn4' }); }
      if (j === P) A.anim = 'punch';
      if (j === HIT) {
        const x = A.x + 1, y = A.y, e = at(s, x, y);
        if (e && e.owner !== 'player' && e.hp > 0) hitEnemy(s, e, sp.damage, { chip: true });
        if (x <= 5 && standable(s, x, y)) { if (!at(s, x, y)) breakPanel(s, x, y); s.effects.push({ kind: 'shake', t: 0, life: 40 }); s.effects.push({ kind: 'bfx', key: 'bn4metalimpact', seq: 'a', x, y, z: 0, t: 0, life: 30, once: true }); s.events.push({ type: 'sound', id: 0xA2, game: 'bn4' }); } // effect 0x47 on the panel (0x80F3E36 → t4 0 effect, sprite 0x14/0x13)
      }
      if (j === END - 5) A.anim = 'vanish';
      if (j === END) A.visible = false;
      return j >= END;
    };
  },
  JunkMan4(s, sp, A) { // BN4 JunkMan chips (t4 0x42, spawner 5 → JunkMan t1 0x48 0x80C95E8; sprite 0x08/0x0A → t4 0x73 0x80EA13C):
    // MegaMan hidden, 0x1E; JunkMan on his panel while up to 8 field objects (battle list +0x68, a few types left out) are sorted
    // (column from the far side, then row) and each gets flag2 0x400, delay 0x1E + 0x14 × k and SeekBom's target (0x80DEF1A:
    // the nearest enemy panel ahead, column then row; else past the far end) (0x800B2C2). None: nothing. Each object then runs
    // the thrown-object code (0x80115A2): sound 0xFA, it rises to 64 px over 0x20 frames; waits its delay jittering (±3,
    // 0x8014620); sound 0x146 and flies straight at 8 px a frame to the target (0x800B37C), dropping to 0 on arrival, where a
    // region-1 hit (0x06050001) carries the chip's damage and the object is gone. Then 0x1E, JunkMan 0x14, animation 4 for 5.
    const p = s.player, v = bn4Tier(sp); A.sprite = 'junkman'; A.flip = false; A.x = p.x; A.y = p.y; A.pal = bn4NaviPal(0xA, v); sp.fx ??= [];
    const objs = s.enemies.filter(e => e.kind === 'coil' && e.hp > 0).sort((a, b) => b.x - a.x || a.y - b.y).slice(0, 8);
    const foes = s.enemies.filter(e => e.owner !== 'player' && e.kind !== 'coil' && e.hp > 0 && e.x > p.x).sort((a, b) => (a.x - b.x) || Math.abs(a.y - p.y) - Math.abs(b.y - p.y) || a.y - b.y);
    const tx = foes[0] ? foes[0].x : 6, ty = foes[0] ? foes[0].y : 1;
    const throws = objs.map((o, k) => { const dx = (tx - o.x) * 40, dy = (ty - o.y) * 24, n = Math.max(1, Math.floor(Math.hypot(dx, dy) / 8)); return { o, wait: 0x1E + 0x14 * k, n, f: null, done: false, t1: 0x20 + 0x1E + 0x14 * k + n }; });
    const last = throws.length ? Math.max(...throws.map(T => T.t1)) + 0x1E : 0, END = last + 0x14 + 5;
    return j => {
      if (j === 0) {
        A.visible = true; A.anim = 'idle';
        for (const T of throws) { T.o.hp = 0; T.o.gone = true; s.enemies = s.enemies.filter(e => e !== T.o); T.f = { key: T.o.sprite || 'bn4rock', seq: T.o.sprite ? T.o.anim : 'rock', pal: T.o.palette, flip: !!T.o.flip, x: T.o.x, y: T.o.y, z: 0, t: 0, life: 1e6 }; /* the object itself flies */ sp.fx.push(T.f); }
        if (throws.length) s.events.push({ type: 'sound', id: 0xFA, game: 'bn4' });
      }
      for (const T of throws) {
        if (T.done) continue;
        if (j <= 0x20) { T.f.z = 2 * j; continue; } // rise 64 px over 0x20
        const w = j - 0x20;
        if (w < T.wait) { T.f.fx = T.o.x + ((rng(s) * 7 | 0) - 3) / 40; continue; } // jitter
        const u = w - T.wait + 1;
        if (u === 1) { T.f.fx = undefined; s.events.push({ type: 'sound', id: 0x146, game: 'bn4' }); }
        T.f.x = T.o.x + (tx - T.o.x) * u / T.n; T.f.y = T.o.y + (ty - T.o.y) * u / T.n; T.f.z = 64 * (1 - u / T.n);
        if (u >= T.n) {
          T.done = true; T.f.life = 0; s.effects.push({ kind: 'blast', x: Math.min(tx, 5), y: ty, t: 0 });
          const e = tx <= 5 ? at(s, tx, ty) : null; if (e && e.owner !== 'player' && e.hp > 0) hitEnemy(s, e, sp.damage, { chip: true });
        }
      }
      if (j === END - 5) A.anim = 'vanish';
      if (j === END) A.visible = false;
      return j >= END;
    };
  },
  WindMan4(s, sp, A) { // BN4 WindMan chips (family 0xC sub 33 → t4 0x46 → WindMan t1 0x34, 0x80C3DA8; sprite 0x08/0x03): MegaMan
    // hidden, 0x1E; appear (animation 3, sound 0xB0) 5; animation 0 for 0x14; three times: 0xA, then animation 0x10 for 0xF and
    // 5 frames in a whirlwind t3 0x6B (0x80DAC54; sprite 0x10/0x2F, sound 0x126) on the panel ahead; 0xA; animation 4 for 3.
    // The whirlwind moves 4 px a frame (0x80DAD60): a row down (up if there is none — then no move, only the turn), 2 columns
    // ahead, a row back, then back along the row; region 1 re-armed on each panel it enters; gone 4 frames into its 7th new
    // panel or off the screen.
    const p = s.player, v = bn4Tier(sp); A.sprite = 'windman'; A.flip = false; A.x = p.x; A.y = p.y; A.pal = bn4NaviPal(3, v); sp.fx ??= [];
    const winds = [], S0 = 5 + 0x15, per = 0xB + 0x10, END = S0 + 3 * per + 0xB + 3;
    const spawn = (x0, y0) => {
      const way = []; let x = x0, y = y0, dy = 1;
      if (y + dy > 2) dy = -1; else way.push([x, y + dy]), y += dy, dy = -dy; // s0: down a row, or turn at the bottom
      for (let k = 0; k < 2 && x + 1 <= 6; k++) way.push([++x, y]); // s1: 2 columns ahead
      if (y + dy >= 0 && y + dy <= 2) way.push([x, y += dy]); // s2: a row back
      for (let k = 0; k < 6; k++) way.push([--x, y]); // s3: back along the row
      winds.push({ px: x0 * 40, py: y0 * 24, way, i: 0, changes: 0, since: 0, hit: new Set(), cell: [x0, y0], f: { key: 'bn4windloop', seq: 'loop', x: x0, y: y0, z: 0, t: 0, life: 1e6 }, done: false });
      sp.fx.push(winds.at(-1).f); s.events.push({ type: 'sound', id: 0x126, game: 'bn4' });
    };
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; s.events.push({ type: 'sound', id: 0xB0, game: 'bn4' }); }
      if (j === 5) A.anim = 'idle';
      for (let k = 0; k < 3; k++) { const t = S0 + k * per + 0xB; if (j === t) A.anim = 'loop'; if (j === t + 5) spawn(A.x + 1, A.y); if (j === t + 0x10) A.anim = 'idle'; }
      if (j === END - 3) A.anim = 'vanish';
      for (const W of winds) {
        if (W.done) continue;
        const [gx, gy] = W.way[W.i] ?? [W.cell[0] - 1, W.cell[1]], tx = gx * 40, ty = gy * 24;
        W.px += Math.sign(tx - W.px) * Math.min(4, Math.abs(tx - W.px)); W.py += Math.sign(ty - W.py) * Math.min(4, Math.abs(ty - W.py));
        if (W.px === tx && W.py === ty) W.i++;
        const cx = Math.round(W.px / 40), cy = Math.round(W.py / 24);
        if (cx !== W.cell[0] || cy !== W.cell[1]) { W.cell = [cx, cy]; W.changes++; W.since = 0; W.hit = new Set(); } else W.since++;
        W.f.x = W.px / 40; W.f.y = W.py / 24;
        if (W.px < -40 || W.px > 6 * 40 || (W.changes >= 7 && W.since >= 4)) { W.done = true; W.f.life = 0; continue; }
        const e = cx >= 0 && cx <= 5 ? at(s, cx, cy) : null;
        if (e && e.owner !== 'player' && e.hp > 0 && !W.hit.has(e)) { W.hit.add(e); hitEnemy(s, e, sp.damage, { element: 'wind', chip: true }); }
      }
      if (j === END) A.visible = false;
      return j >= END && winds.every(W => W.done);
    };
  },
  KendoMan4(s, sp, A) { // BN4 KendoMan chips (family 0xC sub 55 → t4 0x66: MegaMan hidden, 0xA → KendoMan t1 0x43, 0x80C85E8;
    // sprite 0x08/0x0D). On a floor panel: target (0x80C89E4) — the panel before the first one ahead in his row holding an enemy
    // (flag 0x4000000), else past the far end; animation 3, sound 0xBE, a 6-frame dash there (0x6AAAB a column, an afterimage
    // every 2); a panel that isn't solid or holds a support object (0x80C1DC8): effect 0x13 and gone. Then a hit on the panel
    // ahead (0x04050001: region 1, 16 up), animation 4 to its end + 0xA. Effect 0x13, sound 0x8E, and he reappears 2 panels on
    // if that is floor with no object (0x80C87C0), else gone; animation 5 (sound 0x88) to its end, then animation 6 with a hit
    // box (0x80DCD8E, 0x0405FF01) charging back along the row at 12 px a frame (afterimages every 4) until a panel isn't solid.
    const p = s.player, v = bn4Tier(sp); A.sprite = 'kendoman'; A.flip = false; A.x = p.x; A.y = p.y; A.pal = v === 3 ? 3 : 0; sp.fx ??= [];
    const y = p.y; let tx = 6; for (let x = p.x; x <= 5; x++) { const e = at(s, x, y); if (e && e.owner !== 'player' && e.hp > 0 && e.kind !== 'coil') { tx = x - 1; break; } }
    const solid = x => x >= 0 && x <= 5 && standable(s, x, y) && !(at(s, x, y)?.kind === 'coil');
    let ph = 'dash', t0 = 0, fx = A.x * 40; const dashV = (tx - A.x) * 40 / 6, hit = new Set();
    const ghost = () => sp.fx.push({ key: 'kendoman', seq: A.anim, x: A.drawFx ?? A.x, y, z: 0, t: 0, life: 12, flip: false, shade: 0.5 });
    return j => {
      const k = j - t0;
      if (ph === 'dash') {
        if (j === 0) { if (!standable(s, A.x, y)) return true; A.visible = true; A.anim = 'ready'; s.events.push({ type: 'sound', id: 0xBE, game: 'bn4' }); }
        if (k % 2 === 0) ghost();
        fx += dashV; A.drawFx = fx / 40;
        if (!solid(Math.round(fx / 40))) { s.effects.push({ kind: 'puff', x: Math.min(5, Math.max(0, Math.round(fx / 40))), y, t: 0 }); A.visible = false; return true; }
        if (k === 5) { A.x = Math.round(fx / 40); A.drawFx = undefined; const e = at(s, A.x + 1, y); if (e && e.owner !== 'player' && e.hp > 0) hitEnemy(s, e, sp.damage, { chip: true }); A.anim = 'slash'; ph = 'slash'; t0 = j + 1; }
        return false;
      }
      if (ph === 'slash') { if (k === 8 + 0xA) { s.effects.push({ kind: 'puff', x: A.x, y, t: 0 }); s.events.push({ type: 'sound', id: 0x8E, game: 'bn4' }); A.visible = false; ph = 'warp'; t0 = j + 1; } return false; }
      if (ph === 'warp') {
        if (k === 3) { const nx = A.x + 2; if (!(nx <= 5 && standable(s, nx, y) && !(at(s, nx, y)?.kind === 'coil') && !at(s, nx, y))) return true; A.x = nx; A.visible = true; A.anim = 'chargeWind'; s.events.push({ type: 'sound', id: 0x88, game: 'bn4' }); ph = 'wind'; t0 = j + 1; fx = A.x * 40; }
        return false;
      }
      if (ph === 'wind') { if (k === 9) { A.anim = 'charge'; ph = 'charge'; t0 = j + 1; } return false; }
      if (ph === 'charge') {
        if (k % 4 === 0) ghost();
        fx -= 12; A.drawFx = fx / 40; const cx = Math.round(fx / 40);
        if (!solid(cx)) { s.effects.push({ kind: 'puff', x: Math.max(0, cx), y, t: 0 }); A.visible = false; return true; }
        const e = at(s, cx, y); if (e && e.owner !== 'player' && e.hp > 0 && !hit.has(e)) { hit.add(e); hitEnemy(s, e, sp.damage, { chip: true }); }
        return false;
      }
      return true;
    };
  },
  LaserMan4(s, sp, A) { // BN4 LaserMan chips (family 0xC sub 67 → t4 0x75: MegaMan hidden, 0xA → LaserMan t1 0x4E, 0x80CABE4;
    // sprite 0x08/0x16): on a floor panel animation 2 for 0x1E (SP / DS read the held D-pad into a mode: up 1, down 2, right 3,
    // left 4); animation 3, sound 0x103 and a laser t3 0xA0 (0x80E0E0C: his sprite, animations 0x11 / 0x12 / 0x13) on the panel
    // ahead for 0x50; animation 4 to its end. The laser, every 6 frames once its opening animation ends, steps a list by mode
    // (0x80E0F4C): 0xFD = its hit, region 8 (the whole row from its panel, 0x0B05FF08); modes 1–4 first add zero-damage hits
    // whose r7 bytes 2–3 (0x80CD7E2 → 0x8013444 → collision +0x74 → the target's +0x48, read by the battle-hand code
    // 0x801F090) change the struck player Navi's battle chips — NetBattle only, nothing against the CPU.
    const p = s.player, v = bn4Tier(sp); A.sprite = 'laserman'; A.flip = false; A.x = p.x; A.y = p.y; A.pal = v === 3 ? 10 : 0; sp.fx ??= [];
    if (!standable(s, A.x, A.y)) return () => true;
    const L = 0x1E, HIT = L + 12 + 6, END = L + 0x50 + 8; // animation 0x11 (row0) 12 ticks, then the 6-frame step; rowEnd 8
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'rowWind'; }
      if (j === L) { A.anim = 'rowHold'; s.events.push({ type: 'sound', id: 0x103, game: 'bn4' }); sp.fx.push({ key: 'laserman', seq: 'row0', x: A.x + 1, y: A.y, z: 0, t: 0, life: 12 }, { key: 'laserman', seq: 'row1', x: A.x + 1, y: A.y, z: 0, t: -12, life: 0x50 - 12 }); }
      if (j === HIT) for (let x = A.x + 1; x <= 5; x++) { const e = at(s, x, A.y); if (e && e.owner !== 'player' && e.hp > 0) hitEnemy(s, e, sp.damage, { chip: true }); }
      if (j === L + 0x50) A.anim = 'rowEnd';
      if (j === END) A.visible = false;
      return j >= END;
    };
  },
  VideoMan4(s, sp, A) { // BN4 VideoMan chips (family 0xC sub 52 → t4 0x5F: MegaMan hidden, 0xA → VideoMan t1 0x3E, 0x80C76EC; sprite
    // 0x08/0x17): animation 5 (timer 0x6E); at its end animation 6 and a tape block t3 (0x80D924C → 0x80D90EC: his sprite,
    // animations 0xF / 0x10 / 0x11, 20 px across and 46 down from its panel) at game (+2, −1) unless he is on the top row; at
    // timer 0x41 one at (+2, 0) unless on the bottom row; animation 7 at 0x14. A block: sound 0xA0, 0x1E frames, then animation
    // 0x10 and sound 0x14F and three rounds 15 frames apart of hits on its 2×2 panels (0x80D926A).
    const p = s.player, v = bn4Tier(sp); A.sprite = 'videoman'; A.flip = false; A.x = p.x; A.y = p.y; A.pal = v === 3 ? 5 : 0; sp.fx ??= [];
    const blocks = [], CAST = 9; // animation 5: 9 ticks
    const block = (x, y, j) => { const f = { key: 'videoman', seq: 'block0', x: x + 0.5, y: y + 0.5, z: 0, t: 0, life: 1e6, flip: false }; sp.fx.push(f); blocks.push({ x, y, t0: j, f, n: 0 }); s.events.push({ type: 'sound', id: 0xA0, game: 'bn4' }); };
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'cast'; }
      if (j === CAST) { A.anim = 'castHold'; if (A.y > 0) block(A.x + 2, A.y - 1, j); }
      if (j === 0x6E - 0x41) { if (A.y < 2) block(A.x + 2, A.y, j); }
      if (j === 0x6E - 0x14) A.anim = 'castEnd';
      for (const B of blocks) {
        const k = j - B.t0;
        if (k === 0x1E) { B.f.seq = 'block1'; B.f.t = 0; s.events.push({ type: 'sound', id: 0x14F, game: 'bn4' }); }
        if (k >= 0x1E && (k - 0x1E) % 15 === 0 && B.n < 3) {
          B.n++;
          for (const [dx, dy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const e = at(s, B.x + dx, B.y + dy); if (e && e.owner !== 'player' && e.hp > 0) hitEnemy(s, e, sp.damage, { chip: true }); }
          if (B.n === 3) { B.f.seq = 'block2'; B.f.t = 0; B.end = j + 12; }
        }
        if (B.end && j === B.end) B.f.life = 0;
      }
      if (j === 0x6E) A.visible = false;
      return j >= 0x6E && blocks.every(B => B.end && j >= B.end);
    };
  },
  WoodMan4(s, sp, A) { // BN4 WoodMan chips (family 0xC sub 63 → t4 0x70: MegaMan hidden, 0xA → WoodMan t1 0x49, 0x80C980C; sprite
    // 0x08/0x0C): on a floor panel animation 4 for 6; a jump (z 27 up, gravity 1; animation 0xF); landing: shake 15, sound 0xA2,
    // animation 7 to its end, animation 0xA for 0xA; then RNG & 1 + 4 wood spikes — CPU WoodMan's t3 7 (0x80CE074 → 0x80CDEB8:
    // 31 frames flashing, up with its hit for 11, 21 more, down 10; sound 0x13E) — on shuffled enemy floor panels (0x80C9A60:
    // 0x30); 0x3C frames, and again while the chip button is pressed in time (0x80C9A94 sets +5).
    const p = s.player, v = bn4Tier(sp); A.sprite = 'woodman'; A.flip = false; A.x = p.x; A.y = p.y; A.pal = bn4NaviPal(0xC, v); sp.fx ??= [];
    if (!standable(s, A.x, A.y)) return () => true;
    const spikes = []; let z = 0, vz = 0, land = null, round = null, again = false;
    const plant = j => {
      const area = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (sideAt(s, x, y) === 'e' && standable(s, x, y)) area.push([x, y]);
      for (const [x, y] of shuffled(s, area).slice(0, 4 + (rng(s) < 0.5 ? 0 : 1))) spikes.push({ x, y, t0: j, hit: false, f: null });
      round = j; again = false;
    };
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'crouch'; }
      if (j === 6) { A.anim = 'air'; vz = 27; }
      if (j > 6 && land == null) { z += vz; vz -= 1; A.z = Math.max(0, z); if (z < 0) { A.z = 0; land = j; s.effects.push({ kind: 'shake', t: 0, life: 15 }); s.events.push({ type: 'sound', id: 0xA2, game: 'bn4' }); A.anim = 'stomp'; } }
      if (land != null && j === land + 7) A.anim = 'slam'; // stomp: 7 ticks
      if (land != null && j === land + 7 + 0xA) plant(j);
      if (round != null && j > round && sp.pressA) again = true;
      if (round != null && j === round + 0x3C) { if (again) plant(j); else round = -1; }
      for (const S of spikes) {
        const k = j - S.t0;
        if (k === 31) { if (!standable(s, S.x, S.y) || at(s, S.x, S.y)?.kind === 'coil') { S.dead = true; continue; } S.f = { key: 'bn4woodspike', seq: 'up', x: S.x, y: S.y, z: 0, t: 0, life: 32, flip: false }; sp.fx.push(S.f); s.events.push({ type: 'sound', id: 0x13E, game: 'bn4' }); }
        if (k === 31 + 32 && S.f) { S.f = { key: 'bn4woodspike', seq: 'down', x: S.x, y: S.y, z: 0, t: 0, life: 10, flip: false }; sp.fx.push(S.f); }
        if (!S.dead && !S.hit && k >= 31 && k < 31 + 32) { const e = at(s, S.x, S.y); if (e && e.owner !== 'player' && e.hp > 0) { S.hit = true; hitEnemy(s, e, sp.damage, { element: 'wood', chip: true }); } }
      }
      const done = round === -1 && spikes.every(S => S.dead || j >= S.t0 + 31 + 42);
      if (done) A.visible = false;
      return done;
    };
  },
  ColdMan4(s, sp, A) { // BN4 ColdMan chips (family 0xC sub 73 → t4 0x7B: MegaMan hidden, 0xA → ColdMan t1 0x56, 0x80CC04C; sprite
    // 0x08/0x0E). On a floor panel he lists his own panel plus, for up to 6 field objects (battle list +0x68, the types JunkMan
    // leaves out also left out, 0x80CC35A), the panel behind each if it is his or floor without an object (0x80CC320), and ices
    // each object (0x800B44C: flag2 0x2000, his side and damage; sound 0xAA). Sorted (0x80CC388), he works from the last: warp
    // there (animation 3 for 3, 4 for 3) and kick — animation 5 (9), animation 6 (13): at an object a zero-damage push (flags
    // 0x21) that slides it, its body carrying the chip's damage; at his own panel, if the panel ahead is floor with no object,
    // an ice block t3 0xA3 (0x80E13FC; sprite 0x10/0x02, 10 px a frame) that bursts on the first thing it meets; animation 7
    // (4); then 0x3C. (An iced object that isn't kicked in time turns into an ice cube after 0x3C frames, 0x8011746 — kicks come
    // sooner here.)
    const p = s.player, v = bn4Tier(sp); A.sprite = 'coldman'; A.flip = false; A.x = p.x; A.y = p.y; A.pal = v === 3 ? 2 : 0; sp.fx ??= [];
    if (!standable(s, A.x, A.y)) return () => true;
    const home = [A.x, A.y], list = [{ x: A.x, y: A.y, o: null }];
    for (const o of s.enemies.filter(e => e.kind === 'coil' && e.hp > 0).slice(0, 6)) {
      const bx = o.x - 1, by = o.y;
      if ((bx === A.x && by === A.y) || (bx >= 0 && standable(s, bx, by) && !at(s, bx, by))) { list.push({ x: bx, y: by, o }); o.damage = sp.damage; o.element = sp.element; }
    }
    if (list.length > 1) s.events.push({ type: 'sound', id: 0xAA, game: 'bn4' });
    list.sort((a, b) => (a.y * 16 + a.x) - (b.y * 16 + b.x));
    const steps = []; let t = 0;
    for (let k = list.length - 1; k >= 0; k--) { const L = list[k], warp = L.x !== A.x || L.y !== A.y || steps.length; steps.push({ ...L, warp: warp && !(L.x === home[0] && L.y === home[1] && !steps.length), t0: t }); t += (steps.at(-1).warp ? 6 : 0) + 9 + 13 + 4; }
    const END = t + 0x3C; let ice = null;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; }
      for (const S of steps) {
        const k = j - S.t0, w = S.warp ? 6 : 0;
        if (S.warp && k === 0) A.anim = 'warp';
        if (S.warp && k === 3) { A.x = S.x; A.y = S.y; A.anim = 'appear'; }
        if (k === w) A.anim = 'kickWind';
        if (k === w + 9) {
          A.anim = 'kick';
          if (S.o) { if (S.o.hp > 0) startSlide(s, S.o, 1); }
          else { const x = A.x + 1; if (x <= 5 && standable(s, x, A.y) && !(at(s, x, A.y)?.kind === 'coil')) { ice = { fx: x * 40, y: A.y, f: { key: 'bn4iceshard', seq: 'fly', x, y: A.y, z: 0, t: 0, life: 1e6 } }; sp.fx.push(ice.f); } }
        }
        if (k === w + 9 + 13) A.anim = 'kickEnd';
      }
      if (ice && !ice.done) {
        const c = Math.round(ice.fx / 40), e = c <= 5 ? at(s, c, ice.y) : null;
        if (e && e.owner !== 'player' && e.hp > 0) { hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); ice.done = true; ice.f.life = 0; s.effects.push({ kind: 'puff', x: c, y: ice.y, t: 0 }); }
        else { ice.fx += 10; ice.f.x = ice.fx / 40; if (ice.fx > 6 * 40) { ice.done = true; ice.f.life = 0; } }
      }
      if (j === END) A.visible = false;
      return j >= END && (!ice || ice.done);
    };
  },

  DarkNeo(s, sp, A) { // BN4 PA sub 70 (0x80EA722 → t4 0x78, 0x80EA668): MegaMan hidden (0x80E2D26), 0xA, then Bass t1 0x51 (0x80CB320;
    // sprite 0x08/0x19 palette 0, his cape t1 0x57 = the same sprite, animation + 0xE, behind) on MegaMan's panel, sound 0xB0. Timer
    // 0x64: from 0x50 down he rises 0.5 px a frame (0x80CB418). Animation 9 to its end, animation 0xA and sound 0x106 (again every
    // 0x20), 0x1E frames; his panel flashes as a dark hole (0x8009E38 type 0xB) and becomes one (0x8009DC4) unless its panel flag
    // 0x8000 is set — that flag is panel type 0's (the no-panel border, flags 0x18000), so on the field it always does. Its 0xBE
    // timer only counts down for type 0xA (0x8009774), so the dark hole stays for the rest of the battle. Then a MegaMan copy t3 0xA1 (0x80E1028: MegaMan's sprite and palette) on that panel,
    // sound 0xB0: 0xF frames, 0x14, animation 0xD and sound 0x139, then 9 shots t3 0xA2 (0x80E128C: sprite 0x0C/0x43, sound 0x88,
    // 10 px a frame from the panel ahead, region 1 on each panel, through every enemy in its row) 11 frames apart, rows by
    // 0x80E1258 — ahead, above, below, three times; 0xA, then he flickers away (0x1E). 0x8C after the copy Bass moves in 6
    // frames to game (4, 2) dropping his 40 px (0x80CB5D0), animation 0xB to its end, animation 0xC, sound 0xFC and Darkness
    // Overload: one hit over region 0x11 round game (5, 2), flags 3 (0x80CD81E); shake 0x3C; animation 0xD for 0x14; gone.
    // Every hit is the chip's power (ChipData 250).
    const p = s.player, x0 = p.x, y0 = p.y; A.sprite = 'bn4darkneonavi'; A.flip = false; A.x = x0; A.y = y0; A.z = 0; A.pal = 0; sp.fx ??= [];
    const R = 0x65, CH = R + 5, CP = CH + 0x1F, DV = CP + 0x8D, LD = DV + 6, HT = LD + 3, AN = HT + 0x3D, END = AN + 0x15;
    const cape = { key: 'bn4darkneonavi', seq: 'c0', x: x0, y: y0, z: 0, t: 0, life: 1e6, flip: false };
    const ROWS = [1, -1, 0, 1, -1, 0, 1, -1, 0], shots = [];
    let copy = null;
    const set = (a, c) => { A.anim = a; cape.seq = c; cape.t = 0; };
    return j => {
      if (j === 0) { A.visible = true; set('idle', 'c0'); sp.fx.push(cape); s.events.push({ type: 'sound', id: 0xB0, game: 'bn4' }); }
      if (j >= 0x14 && j < 0x64) A.z += 0.5;
      if (j === R) set('a9', 'c9');
      if (j === CH) set('a10', 'c10');
      if (j >= CH && j < CP && (j - CH) % 0x20 === 0) s.events.push({ type: 'sound', id: 0x106, game: 'bn4' });
      sp.flash = j >= CH && j < CP ? [[x0, y0]] : [];
      if (j === CP) { setPanel(s, x0, y0, 'darkhole'); copy = { key: 'megaman', player: true, seq: 'appear', x: x0, y: y0, z: 0, t: 0, life: 1e6 }; sp.fx.push(copy); s.events.push({ type: 'sound', id: 0xB0, game: 'bn4' }); }
      if (copy) {
        const c = j - CP;
        if (c === 4) { copy.seq = 'idle'; copy.t = 0; }
        if (c === 0x10 + 0x15) { copy.seq = 's0d'; copy.t = 0; s.events.push({ type: 'sound', id: 0x139, game: 'bn4' }); }
        const k = c - (0x10 + 0x15 + 11); if (k >= 0 && k % 11 === 0 && k / 11 < 9) {
          const y = y0 + ROWS[8 - k / 11];
          if (y >= 0 && y <= 2) { const f = { key: 'bn4darkneoshot', seq: 'a', fx: x0 + 1, x: x0 + 1, y, z: 16, t: 0, life: 1e6, flip: false }; sp.fx.push(f); shots.push({ f, hit: new Set() }); s.events.push({ type: 'sound', id: 0x88, game: 'bn4' }); }
        }
        if (c === 0x10 + 0x15 + 11 * 9 + 0xA) { copy.seq = 'idle'; copy.flick = 0x1E; }
        if (copy.flick > 0) { copy.hidden = (copy.flick-- >> 1) & 1 ? false : copy.flick <= 0xA && (copy.flick & 2) > 0; if (copy.flick <= 0) { copy.hidden = true; copy.life = 0; } }
      }
      for (const sh of shots) if (!sh.done) {
        sh.f.fx += 10 / 40; sh.f.x = sh.f.fx; const cx = Math.round(sh.f.fx);
        if (cx > 5) { sh.done = true; sh.f.life = 0; continue; }
        const e = at(s, cx, sh.f.y); if (e && e.owner !== 'player' && e.hp > 0 && !sh.hit.has(e.id)) { sh.hit.add(e.id); hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); }
      }
      if (j > DV && j <= LD) { const n = (j - DV) / 6; A.drawFx = x0 + (3 - x0) * n; A.fy = y0 + (1 - y0) * n; A.z = 40 * (1 - n); cape.fx = A.drawFx; cape.fy = A.fy; }
      if (j === DV) s.events.push({ type: 'sound', id: 0x127, game: 'bn4' });
      if (j === LD) set('a11', 'c11');
      if (j === HT) {
        set('a12', 'c12'); s.events.push({ type: 'sound', id: 0xFC, game: 'bn4' }); s.effects.push({ kind: 'shake', t: 0, life: 0x3C });
        const hit = new Set();
        for (const [dx, dy] of REGIONS[0x11]) { const x = 4 + dx, y = 1 + dy; if (x < 0 || x > 5 || y < 0 || y > 2) continue; sp.fx.push({ key: 'explosionfx', seq: 'burst', x, y, t: 0, life: 20 }); const e = at(s, x, y); if (e && e.owner !== 'player' && e.hp > 0 && !hit.has(e.id)) { hit.add(e.id); hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); } }
      }
      if (j === AN) set('a13', 'c13');
      cape.z = A.z; cape.t = A.t ?? cape.t;
      if (j === END) { A.visible = false; cape.life = 0; }
      return j >= END && shots.every(sh => sh.done);
    };
  },
  RedSun(s, sp, A) { // BN4 Giga, family 0xC sub 45 (0x80E863A → t4 0x5A, 0x80E8578): MegaMan hidden, 0x1E, then the sun t3 0x84
    // (0x80DDDBA → 0x80DDB34; sprite 0x0C/0x40) on his panel 0x46 px up, sound 0xA0; 0x2C frames (sound 0x19E at 0x11 left),
    // animation 1, 0x1E; 5 meteors 16 frames apart (0x80DDFCC → t3 0x85 kind 0, 0x80DDDEE: sprite 0x0C/0x31, from 20 px ahead and
    // 20 lower, 16 frames to the panel 3 ahead, sound 0x146; landing: something there → effect 6, sound 0x70, shake 0xF and a
    // hit of 40 (its Param, 0x850028); a free panel breaks (0x8009BAC)); 0x3C; animation 2, sound 0x19F, 10 frames down to the
    // panel 3 ahead: the chip's power on it (region 1, flags 3), the 3 × 3 round it cracked (0x8009AEC, 0x80DDD84), shake 0x3C,
    // effect 6; gone; 0x3C. Then MegaMan back (t4: 0x1E, shown, 0x1E).
    const p = s.player, x0 = p.x, y0 = p.y, tx = x0 + 3; A.sprite = 'bn4redsun'; A.flip = false; A.x = x0; A.y = y0; A.z = 70; A.pal = 0; sp.fx ??= [];
    const R = 0x2D, M = R + 0x1F, D = M + 64 + 0x3D, I = D + 11, END = I + 0x3D, mets = [];
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'a0'; s.events.push({ type: 'sound', id: 0xA0, game: 'bn4' }); }
      if (j === R - 0x11 - 1) s.events.push({ type: 'sound', id: 0x19E, game: 'bn4' });
      if (j === R) A.anim = 'a1';
      if (j >= M && j < M + 80 && (j - M) % 16 === 0) { const f = { key: 'bn4sunmeteor', seq: 'a', fx: x0 + 0.5, x: x0, y: y0, z: 50, t: 0, life: 1e6, flip: false }; sp.fx.push(f); mets.push({ f, t: 0 }); s.events.push({ type: 'sound', id: 0x146, game: 'bn4' }); }
      for (const m of mets) if (!m.done) {
        m.t++; m.f.fx = x0 + 0.5 + (tx - x0 - 0.5) * m.t / 16; m.f.z = 50 * (1 - m.t / 16);
        if (m.t < 16) continue;
        m.done = true; m.f.life = 0;
        if (tx > 5) continue;
        const e = at(s, tx, y0);
        if (e) { sp.fx.push({ key: 'explosionfx', seq: 'burst', x: tx, y: y0, t: 0, life: 20 }); s.events.push({ type: 'sound', id: 0x70, game: 'bn4' }); s.effects.push({ kind: 'shake', t: 0, life: 0xF }); if (e.owner !== 'player') hitEnemy(s, e, 40, { element: sp.element, chip: true }); }
        else if (standable(s, tx, y0)) breakPanel(s, tx, y0);
      }
      if (j === D) { A.anim = 'a2'; s.events.push({ type: 'sound', id: 0x19F, game: 'bn4' }); }
      if (j > D && j <= D + 10) { const k = (j - D) / 10; A.drawFx = x0 + (tx - x0) * k; A.z = 70 * (1 - k); }
      if (j === I) {
        A.visible = false;
        if (tx <= 5) {
          const e = at(s, tx, y0); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true });
          for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) { const x = tx + dx, y = y0 + dy; if (x >= 0 && x <= 5 && y >= 0 && y <= 2) crackPanel(s, x, y); }
          s.effects.push({ kind: 'shake', t: 0, life: 0x3C }); sp.fx.push({ key: 'explosionfx', seq: 'burst', x: tx, y: y0, t: 0, life: 20 });
        }
      }
      return j >= END;
    };
  },
  BlueMoon(s, sp, A) { // BN4 Giga, family 0xC sub 46 (0x80E8760 → t4 0x5B, 0x80E86A0): MegaMan hidden, 0x1E, then the moon t3 0x86
    // (0x80DE134 → 0x80DDFEC; sprite 0x0C/0x41) on his panel, sound 0xA0; 0x2C (sound 0x19E at 0x11 left); 0x14; animation 1 and
    // the beam t3 0x87 (0x80DE2A8 → 0x80DE160; sprite 0x0C/0x4E, sound 0x1A0): after 3 frames one hit of the chip's power on the
    // panel 3 ahead (region 1, flags 3), then 9 zero-power hits there whose bytes 2–3 change the other player's chips — a
    // NetBattle-only effect (the "drain"); 0x5A; animation 2 for 0xA; gone. Then MegaMan back.
    const p = s.player, x0 = p.x, y0 = p.y, tx = x0 + 3; A.sprite = 'bn4bluemoon'; A.flip = false; A.x = x0; A.y = y0; A.z = 0; A.pal = 0; sp.fx ??= [];
    const R = 0x2D, B = R + 0x15, END = B + 0x5B + 0xB;
    let beam = null;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'a0'; s.events.push({ type: 'sound', id: 0xA0, game: 'bn4' }); }
      if (j === R - 0x11 - 1) s.events.push({ type: 'sound', id: 0x19E, game: 'bn4' });
      if (j === B) { A.anim = 'a1'; beam = { key: 'bn4moonbeam', seq: 'a', x: x0, y: y0, z: 0, t: 0, life: 0x5A, flip: false }; sp.fx.push(beam); s.events.push({ type: 'sound', id: 0x1A0, game: 'bn4' }); }
      if (j === B + 3 && tx <= 5) { const e = at(s, tx, y0); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); }
      if (j === B + 0x5B) A.anim = 'a2';
      if (j === END) A.visible = false;
      return j >= END;
    };
  },
  BigHamr(s, sp, A) { // BN4 family 0xC sub 16: t4 0x26 (0x80E4B88) places a hammer t3 0x4A (0x80D68CC; Gaia's sprite 0x04/0x04)
    // on the panel ahead if it is floor with nothing on it (0x8009EAC 0x10 / 0xF880080). Sound 0xB0; 0xA frames; 0x18 frames
    // (BigHamr flickers animation 1 / 0 by bit 1 of its timer; GodHammr stays on 0); 1; then animation 2 and sound 0x122, and 5
    // frames on it strikes (0x80D6A66). Floor ahead (flag 0x10): BigHamr cracks 2 shuffled enemy floor panels that aren't metal
    // (0x80D6B74, 0x30 / 0x20000), shake (param + 1, at most 3) 0x1E, sound 0xA2; GodHammr hits the whole field (region 0x83:
    // bit 7 = every panel, 0x80129FC). BigHamr then hits the panel ahead (0x15050A01, region 1); GodHammr does only when that
    // panel isn't floor. It stays 0x3C frames. Palette params[3] × 4, GodHammr 0xA.
    const p = s.player, god = (CHIP_DATA[sp.name]?.params?.[3] ?? 0) >= 3, x = p.x + 1, y = p.y;
    const ok = x <= 5 && standable(s, x, y) && !at(s, x, y);
    A.sprite = 'bn4gaia'; A.flip = false; A.x = x; A.y = y; A.pal = god ? 0xA : 4 * (CHIP_DATA[sp.name]?.params?.[3] ?? 0);
    const S = 0xA + 0x18 + 1, HIT = S + 5, END = HIT + 0x3C;
    return j => {
      if (!ok) return true;
      if (j === 0) { A.visible = true; A.anim = god ? 'idle' : 'guard'; s.events.push({ type: 'sound', id: 0xB0, game: 'bn4' }); }
      if (!god && j >= 0xA && j < 0xA + 0x18) A.anim = ((0x18 - (j - 0xA)) & 2) ? 'guard' : 'idle';
      if (j === 0xA + 0x18) A.anim = 'idle';
      if (j === S) { A.anim = 'slam'; s.events.push({ type: 'sound', id: 0x122, game: 'bn4' }); }
      if (j === HIT) {
        const tx = A.x + 1, floor = tx <= 5 && standable(s, tx, y);
        const strike = () => { const e = at(s, tx, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); };
        if (floor) {
          if (!god) {
            const list = [0, 1, 2, 3, 4, 5].flatMap(cx => [0, 1, 2].map(cy => [cx, cy])).filter(([cx, cy]) => sideAt(s, cx, cy) === 'e' && standable(s, cx, cy) && panelType(s, cx, cy) !== 'metal' && !(cx === A.x && cy === A.y));
            for (let i = list.length - 1; i > 0; i--) { const k = Math.floor(rng(s) * (i + 1)); [list[i], list[k]] = [list[k], list[i]]; }
            for (const [cx, cy] of list.slice(0, 2)) crackPanel(s, cx, cy);
          }
          s.effects.push({ kind: 'shake', t: 0, life: 0x1E }); s.events.push({ type: 'sound', id: 0xA2, game: 'bn4' });
          if (god) for (const e of s.enemies.filter(e => e.hp > 0 && e.owner !== 'player')) hitEnemy(s, e, sp.damage, { element: sp.element, chip: true });
        }
        if (!god || !floor) strike();
      }
      if (j === END) A.visible = false;
      return j >= END;
    };
  },
  GyroMan(s, sp, A) { // BN5 t1 0xC (0x80BAA80), chip mode (+7 = 0)
    // appears on column 1 of MegaMan's row (animation 3, 4 frames), idle 0x28, the gunship (animation 0x14) 0xF, then flies at
    // 3 px a frame; on each new panel of the enemy's side a bomb (t3 0x1B, 0x80C7C6C: 64 px at 4 a frame, then a blast) until it
    // leaves the field, then 0x1E. (Holding L + R in the game makes him stop over the first enemy and drop one bomb per enemy panel
    // of the row; the app has no L / R.)
    const p = s.player; A.sprite = 'gyroman'; A.x = 0; A.y = p.y; A.fx = gamePx(0) - 4; sp.fx ??= [];
    let col = 0, flyFrom = 4 + 0x28 + 0xF, out = null;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 4) A.anim = 'idle';
      if (j === 4 + 0x28) A.anim = 'heli';
      if (j >= flyFrom && out === null) {
        A.fx += 3; const c = pxPanel(A.fx);
        if (c !== col) { col = c; if (c < 0 || c > 5) { out = j; A.visible = false; } else if (sideAt(s, c, A.y) === 'e') snd5(s, 0x105), sp.fx.push({ key: 'bn5bomb', seq: 'fall', x: c, y: A.y, z: 64, t: 0, life: 16 + 4, bomb: true }); }
      }
      A.x = Math.max(0, Math.min(5, pxPanel(A.fx))); A.drawFx = (A.fx + 0x8C) / 0x28 - 1;
      for (const f of sp.fx) if (f.bomb) { f.z = Math.max(0, 64 - 4 * f.t); if (f.t === 16) { snd5(s, 0x70); /* t3 0x1B blast 0x80C7E3C */ const e = at(s, f.x, f.y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); s.effects.push({ kind: 'blast', x: f.x, y: f.y, t: 0 }); } }
      return out !== null && j >= out + 0x1E && !sp.fx.some(f => f.bomb);
    };
  },
  NapalmMan(s, sp, A) { // BN5 t1 0xE (0x80BB10C): on MegaMan's panel (animation 3, 0x1E; no floor: 0xA and gone), animation 0x12 for 0x1E,
    // animation 0x13 and a bomb (t3 0x3A, 0x80CC490, sprite 0x10/0x1B) lobbed 4 columns ahead over 0x2D frames; it hits a body on
    // that panel, or, on an empty panel, the 8 panels round it (0x405FF10, region 0x10); 0x58 after the throw idle 0x1E, vanish 5
    const p = s.player; A.sprite = 'napalmman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const ok = standable(s, p.x, p.y), tx = Math.min(6, p.x + 4), T = 0x3C, land = T + 0x2D, end = T + 0x58 + 0x1E + 5;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (!ok) { if (j === 7) A.anim = 'vanish'; if (j === 10) A.visible = false; return j >= 10; }
      if (j === 0x1E) A.anim = 'level';
      if (j === T) { A.anim = 'blast'; sp.fx.push({ key: 'bn5napalmbomb', seq: 'yellow', x: A.x, y: A.y, fx: A.x + 0.2, z: 56, t: 0, life: 0x2D, napalm: true }); }
      for (const f of sp.fx) if (f.napalm) { const k = f.t / 0x2D; f.fx = A.x + 0.2 + (tx - A.x - 0.2) * k; f.z = 56 * (1 - k) + 0.5 * 0x6000 / 0x10000 * f.t * (0x2D - f.t); }
      if (j === land && tx <= 5 && standable(s, tx, A.y)) {
        snd5(s, 0x10F); // napalm bomb 0x80CC64E
        const e = at(s, tx, A.y);
        if (e) { if (e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); s.effects.push({ kind: 'blast', x: tx, y: A.y, t: 0 }); }
        else for (const [dx, dy] of REGIONS[0x10]) { const x = tx + dx, y = A.y + dy; if (x < 0 || x > 5 || y < 0 || y > 2 || !standable(s, x, y)) continue; const f = at(s, x, y); if (f && f.owner !== 'player') hitEnemy(s, f, sp.damage, { element: sp.element, chip: true }); s.effects.push({ kind: 'blast', x, y, t: 0 }); }
      }
      if (j === T + 0x58) A.anim = 'idle';
      if (j === T + 0x58 + 0x1E) A.anim = 'vanish';
      if (j === end) A.visible = false;
      return j >= end;
    };
  },
  MagnetMan(s, sp, A) { // BN5 t1 0xD (0x80BAF2C): c = the first column ahead in MegaMan's row with an enemy body (0x800B6C6); if the
    // panel as far beyond c as MegaMan is before it is a free floor, two MagnetMen (t3 0x67, 0x80D2CEC, sprite 0x08/0x05 animation
    // 0x11) close on c from both ends at 8 px a frame and stop beside it; otherwise one rushes the whole row. The body hits on each
    // new panel (flags 3). They start once the controller is ready (30 frames after each spawn), then 0x14 + 0x1E; on stopping a
    // 10-frame shake.
    const p = s.player, y = p.y; let c = null; for (let x = p.x + 1; x <= 5; x++) { const e = at(s, x, y); if (e && e.owner !== 'player' && e.kind !== 'coil') { c = x; break; } }
    const far = c === null ? null : 2 * c - p.x, pair = far !== null && far <= 5 && standable(s, far, y) && !at(s, far, y);
    A.sprite = 'magnetman'; A.x = p.x; A.y = y; A.fx = p.x; sp.fx ??= [];
    const B = pair ? { key: 'magnetman', seq: 'dash', x: far, y, fx: far, flip: true, t: 0, life: 1e6, mag: true } : null;
    const go = pair ? 60 : 30, end = go + 0x14 + 0x1E;
    const runner = (u, dir, stopAt) => { if (u.done) return; const x0 = Math.round(u.fx); u.fx += dir * 8 / 40;
      if (stopAt !== null && (dir > 0 ? u.fx >= stopAt : u.fx <= stopAt)) { u.fx = stopAt; u.done = true; s.effects.push({ kind: 'shake', t: 0, life: 10 }); }
      const x = Math.round(u.fx); if (x !== x0 || u.first === undefined) { u.first = false; if (x >= 0 && x <= 5) { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); } }
      if (stopAt === null && x > 5) { u.done = true; u.gone = true; } };
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'dash'; }
      if (j === 30 && B) sp.fx.push(B);
      if (j >= go) { runner(A, 1, pair ? c - 0.25 : null); if (A.gone) A.visible = false; if (B) { runner(B, -1, c + 0.25); B.x = Math.round(B.fx); } }
      A.drawFx = A.fx;
      if (j >= end && A.done && (!B || B.done)) { A.visible = false; if (B) B.life = 0; return true; }
      return false;
    };
  },
  SearchMan(s, sp, A) { // BN5 t1 0x31 (0x80C11D8): fades in on MegaMan's panel (16), 0x14, then the scope (t4 0x43, 0x80E5208, sprites
    // 0x10/0x23 / 0x10/0x22) snakes over the enemy's columns, a panel every 6 frames (rows down and up, a column at each turn);
    // the chip button locks it (after 300 frames it locks by itself); then 5 shots (t3 0x57, 0x80D0D78) at the locked panel,
    // 10 frames apart (animation 0x11), idle 0x1E, vanish 5. (B during the lock powers the last shot up in the game: not here.)
    const p = s.player; A.sprite = 'searchman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const cols = [0, 1, 2, 3, 4, 5].filter(x => [0, 1, 2].some(y => sideAt(s, x, y) === 'e')), lo = cols[0] ?? 3, hi = cols[cols.length - 1] ?? 5;
    const C = { key: 'bn5scope', seq: 'track', x: lo, y: 0, t: 0, life: 1e6, cur: true }; let dy = 1, dx = 1, lockAt = null, end = null;
    const S0 = 16 + 0x14;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 16) A.anim = 'idle';
      if (j === S0) { A.anim = 'aim'; sp.fx.push(C); }
      if (j > S0 && lockAt === null) {
        if (sp.pressA || j - S0 >= 300) { lockAt = j; C.seq = 'lock'; }
        else if ((j - S0) % 6 === 0) { let y = C.y + dy; if (y < 0 || y > 2) { dy = -dy; y = C.y; let x = C.x + dx; if (x < lo || x > hi) { dx = -dx; x = C.x + dx; } C.x = Math.max(lo, Math.min(hi, x)); } C.y = y; }
      }
      if (lockAt !== null) {
        const k = j - lockAt;
        if (k === 0) A.anim = 'fire';
        if (k >= 3 && k <= 43 && (k - 3) % 10 === 0) { const e = at(s, C.x, C.y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); s.effects.push({ kind: 'hit', x: C.x, y: C.y, t: 0, fx: 'buster', damage: 0, jx: 0, jy: 0 }); }
        if (k === 0x32) C.life = 0;
        if (k === 50) A.anim = 'idle';
        if (k === 50 + 0x1E) A.anim = 'vanish';
        if (k === 50 + 0x1E + 5) { A.visible = false; end = j; }
      }
      return end !== null;
    };
  },
  Meddy(s, sp, A) { // BN5 t1 0x12 (0x80BBAA0): on MegaMan's panel (animation 3, 4; no floor: gone), idle 0x28, kick (animation 6) 0x8C,
    // 8 frames in two capsules (t3 0xC, 0x80C5F18, sprite 0x10/0x13): each beside a random enemy body (0x80BBCAA: a free panel left,
    // right, above or below it; else a random enemy panel), bursting 3 panels across the body (along the row for a left / right
    // neighbour, along the column otherwise) after 40 frames in the air and 20 blinking; then 4 to vanish
    const p = s.player; A.sprite = 'meddy'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const ok = standable(s, p.x, p.y), K = 4 + 0x28, end = K + 0x8C + 4; let last = null;
    const place = () => {
      const bodies = foesOf(s).filter(e => sideAt(s, e.x, e.y) === 'e').map(e => [e.x, e.y]).filter(([x, y]) => !last || x !== last[0] || y !== last[1]);
      if (!bodies.length) return null; const P = bodies[Math.floor(rng(s) * bodies.length)]; last = P;
      const nb = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy], i) => [P[0] + dx, P[1] + dy, i]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && sideAt(s, x, y) === 'e' && standable(s, x, y) && !at(s, x, y));
      if (!nb.length) return null; const [x, y, i] = nb[Math.floor(rng(s) * nb.length)]; return { x, y, row: i < 2 };
    };
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (!ok) { if (j === 4) A.visible = false; return j >= 4; }
      if (j === 4) A.anim = 'idle';
      if (j === K) A.anim = 'kick';
      if (j === K + 8) for (let n = 0; n < 2; n++) { const c = place(); if (c) sp.fx.push({ key: 'bn5capsule5', seq: 'spin', x: c.x, y: c.y, fx: A.x, fy: A.y, x0: A.x, y0: A.y, z: 32, t: 0, life: 61, cap: c }); }
      for (const f of sp.fx) if (f.cap) {
        if (f.t <= 40) { const k = f.t / 40; f.fx = f.x0 + (f.cap.x - f.x0) * k; f.fy = f.y0 + (f.cap.y - f.y0) * k; f.z = 32 * (1 - k) + 60 * k * (1 - k); if (f.t === 40) f.seq = 'stand'; }
        if (f.t === 60) { const cells = (f.cap.row ? [[0, 0], [-1, 0], [1, 0]] : [[0, 0], [0, -1], [0, 1]]).map(([dx, dy]) => [f.cap.x + dx, f.cap.y + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2);
          for (const [x, y] of cells) { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); s.effects.push({ kind: 'blast', x, y, t: 0 }); } }
      }
      if (j === K + 0x8C) A.anim = 'vanish';
      if (j >= end) { A.visible = false; return !sp.fx.some(f => f.cap); }
      return false;
    };
  },
  NumberMan(s, sp, A) { // BN5 t1 0xF (0x80BB34C): on MegaMan's panel (animation 3, 4; no floor: gone), idle 0x28, animation 6 for 10,
    // then a die (t3 5, NumberSoul's, sprite 0x0C/0x0A) three columns ahead, its number from 0x80BB4D8 by RNG & 15 (1 1 2 2 3 3 3
    // 4 4 4 4 5 5 5 6 6): it hits on landing, bounces, shows the number 0x3C and bursts 3×3 for the number × the chip's power; 0x1E, 4
    const p = s.player; A.sprite = 'numberman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const ok = standable(s, p.x, p.y), T = 4 + 0x28 + 10, n = [1, 1, 2, 2, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 6, 6][Math.floor(rng(s) * 16)];
    const tx = p.x + 3, fl = 49, bo = 31, show = 0x3C, boom = T + fl + bo + show; let die = null;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (!ok) { if (j === 4) A.visible = false; return j >= 4; }
      if (j === 4) A.anim = 'idle';
      if (j === 4 + 0x28) A.anim = 'kick';
      if (j === T) { die = { key: 'bn5die', seq: 'fly', x: tx, y: A.y, fx: A.x, z: 24, t: 0, life: 1e6 }; sp.fx.push(die); }
      if (die) { const t = j - T;
        if (t < fl) { die.fx = A.x + (Math.min(5.5, tx) - A.x) * t / fl; die.z = Math.max(0, 24 + 4 * t - 0.09375 * t * t); }
        else if (t < fl + bo) { const b = t - fl; die.fx = Math.min(5.5, tx); die.z = Math.max(0, 3 * b - 0.09375 * b * b); }
        else { die.seq = 'n' + n; die.z = 0; }
        if (t === fl) { if (tx > 5 || !standable(s, tx, A.y)) { die.life = 0; die = null; } else { const e = at(s, tx, A.y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); } }
        if (die && j === boom) { snd5(s, 0x10F); /* 0x80C524A */ for (const [dx, dy] of REGIONS[0xF]) { const x = tx + dx, y = A.y + dy; if (x < 0 || x > 5 || y < 0 || y > 2) continue; const o = at(s, x, y); if (o && o.owner !== 'player') hitEnemy(s, o, sp.damage * n, { element: sp.element, chip: true }); s.effects.push({ kind: 'blast', x, y, t: 0 }); } die.life = 0; die = null; }
      }
      if (j === T + 10) A.anim = 'idle';
      if (!die && j > T) { A.doneAt ??= j; if (j === A.doneAt + 0x1E) A.anim = 'vanish'; if (j >= A.doneAt + 0x1E + 4) { A.visible = false; return true; } }
      return false;
    };
  },
  ShadowMan(s, sp, A) { // BN5 t1 7 (0x80B9E98), controller 0x80BA0C6: a ShadowMan in each row (bottom first, 15 frames apart) on its
    // first panel from the back column that is not the enemy's (0x800B6C6); each picks an enemy ahead not yet taken, else the one with
    // the most HP (0x80BA168); appears (4), waits 0x14 + its delay, leaps (15, then animation 3 for 3, 32 px up), throws (animation
    // 0xC): a shuriken (t3 0x5C, 0x80D14F0, sprite 0x0C/0x2F) drops on the target's panel from 180 px in 15 frames and hits; 0x14, then
    // it blinks out over 0x1E
    const p = s.player; A.sprite = 'shadowman'; A.visible = false; sp.fx ??= []; const taken = new Set(), clones = [];
    [2, 1, 0].forEach((y, i) => {
      let x = 0; while (x <= 5 && (sideAt(s, x, y) === 'e' || (x === p.x && y === p.y))) x++; if (x > 5 || sideAt(s, x, y) === 'e') return;
      const foes = foesOf(s).filter(e => e.x > x); let tgt = foes.find(e => !taken.has(e.id)); if (!tgt && foes.length) tgt = foes.reduce((a, b) => b.hp > a.hp ? b : a); if (tgt) taken.add(tgt.id);
      const f = { key: 'shadowman', seq: 'appear', x, y, t: 0, life: 1e6, z: 0, d: 15 * i, tgt: tgt ? [tgt.x, tgt.y] : null };
      sp.fx.push(f); clones.push(f);
    });
    return j => {
      for (const c of clones) {
        const k = j, L = 4 + 0x14 + c.d, T = L + 15 + 3;
        if (k === 4) c.seq = 'idle';
        if (k === L) { c.z = 32; }
        if (k === L + 15) c.seq = 'appear';
        if (k === T && c.tgt) { c.seq = 'throw'; sp.fx.push({ key: 'bn5shuriken', seq: 'spin', x: c.tgt[0], y: c.tgt[1], fx: c.tgt[0] - 180 / 40, z: 180, t: 0, life: 16 + 0x1E, star: c.tgt }); }
        if (k === T + 15 + 0x14) c.blink = true;
        if (c.blink) c.hidden = (k >> 2) & 1;
        if (k === T + 15 + 0x14 + 0x1E) c.life = 0;
      }
      for (const f of sp.fx) if (f.star) { if (f.t <= 15) { f.fx = f.star[0] - (180 - 12 * f.t) / 40; f.z = Math.max(0, 180 - 12 * f.t); } if (f.t === 16) { const e = at(s, f.star[0], f.star[1]); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); } }
      const last = Math.max(0, ...clones.map(c => 4 + 0x14 + c.d + 18 + 15 + 0x14 + 0x1E));
      return j >= last && !sp.fx.some(f => f.star);
    };
  },
  TomahawkMan5(s, sp, A) { // BN5 t1 0x13 (0x80BBED0): on MegaMan's panel (animation 3, 4; no floor: gone), idle 0x14, animation 0x10 0x1E,
    // animation 0x11 for 0x3C: 10 frames in, the swing (effect 0x45, sprite 0x0C/0x15, 16 px up) hits region 0x11 from the panel ahead
    // (0x700FF11: that panel, above, below and the three beyond); vanish 4
    const p = s.player; A.sprite = 'bn5tomahawkman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const ok = standable(s, p.x, p.y), S = 4 + 0x14 + 0x1E, end = S + 0x3C + 4;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (!ok) { if (j === 4) A.visible = false; return j >= 4; }
      if (j === 4) A.anim = 'idle';
      if (j === 4 + 0x14) A.anim = 'windup';
      if (j === S) A.anim = 'swing';
      if (j === S + 10) { const fx = A.x + 1;
        for (const [dx, dy] of REGIONS[0x11]) { const x = fx + dx, y = A.y + dy; if (x < 0 || x > 5 || y < 0 || y > 2) continue; const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); }
        sp.fx.push({ key: 'bn5tomahawkfx', seq: 'swing', x: fx, y: A.y, z: 16, t: 0, life: 24 }); }
      if (j === S + 0x3C) A.anim = 'vanish';
      if (j >= end) { A.visible = false; return true; }
      return false;
    };
  },
  KnightMan(s, sp, A) { // BN5 t1 6 (0x80B9C28): drops from 160 px onto MegaMan's panel (0x4000 a frame²; no floor: gone), the screen shakes,
    // idle 0x28, animation 0x12 for 0x3A: the ball (t3 0x17 via 0x80C76AC, sprite 0x10/0x47; params 8, 1, 32: 8/256 of a turn a frame,
    // 32 px out, from behind him) swings round once, hitting once per new panel; 0x1E, then he rises off at 8 px a frame
    const p = s.player; A.sprite = 'knightman'; A.x = p.x; A.y = p.y; A.z = 160; sp.fx ??= [];
    const ok = standable(s, p.x, p.y); let v = 0, land = null; const seen = new Set();
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; }
      if (land === null) { v += 0.25; A.z = Math.max(0, A.z - v); if (A.z === 0) { if (!ok) { A.visible = false; return true; } land = j; s.effects.push({ kind: 'shake', t: 0, life: 15 }); } return false; }
      const k = j - land, S = 0x28;
      if (k === S) { A.anim = 'swing'; sp.fx.push({ key: 'bn5knightball', seq: 'ball', x: A.x, y: A.y, fx: A.x, fy: A.y, z: 16, t: 0, life: 32, ball: true }); }
      for (const f of sp.fx) if (f.ball) { const a = Math.PI + f.t * 8 / 256 * 2 * Math.PI, dx = 32 * Math.cos(a) / 40, dy = 32 * Math.sin(a) / 24; f.fx = A.x + dx; f.fy = A.y + dy;
        const x = A.x + Math.round(dx), y = A.y + Math.round(dy), key = x * 8 + y; if ((x !== A.x || y !== A.y) && !seen.has(key)) { seen.add(key); if (x >= 0 && x <= 5 && y >= 0 && y <= 2) { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); } } }
      if (k === S + 0x3A) A.anim = 'idle';
      if (k > S + 0x3A + 0x1E) { A.z += 8; if (A.z >= 160) { A.visible = false; return true; } }
      return false;
    };
  },
  ToadMan5(s, sp, A) { // BN5 t1 0x17 (0x80BC748): on MegaMan's panel (animation 3 for 4, sound 0x94), idle 10; panel flag 0x10 clear
    // (0x800B370: no floor) → leaves; else animation 0x14 for 10, 0x15 for 0x1E: a wave (t3 0x81, 0x80D66A0, sprite 0x10/0x44) on the
    // panel ahead aimed at the nearest enemy ahead with |dy| ≤ dx (0x80BC92C / 0x80BC9AA); each wave stays 20 frames, after 12 puts the
    // next a column on and a row nearer its target, ends at the edge or on a hit; paralysis (0x801705C(0x10)); idle 0x1E, vanish 4
    const p = s.player; A.sprite = 'toadman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const ok = standable(s, p.x, p.y), S = 4 + 10, W = S + 10, end = W + 0x1E + 0x1E + 4; let tgt = null;
    const wave = (x, y) => { if (x < 0 || x > 5 || y < 0 || y > 2) return; sp.fx.push({ key: 'bn5toadwave', seq: 'wave', x, y, z: 0, t: 0, life: 20, toad: true, hit: false }); };
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 4) A.anim = 'idle';
      if (j === S && !ok) A.anim = 'vanish';
      if (!ok) { if (j >= S + 4) { A.visible = false; return true; } return false; }
      if (j === S) A.anim = 'sing';
      if (j === W) { A.anim = 'sing2';
        const ahead = foesOf(s).filter(e => e.x > A.x && Math.abs(e.y - A.y) <= e.x - A.x);
        const dx = e => Math.abs(e.x - (A.x + 1)); tgt = ahead.reduce((a, b) => !a || dx(b) < dx(a) || (dx(b) === dx(a) && b.y < a.y) ? b : a, null); // ties: the upper row
        wave(A.x + 1, A.y); }
      for (const f of sp.fx) if (f.toad && f.life > 0) {
        if (!f.hit) { const e = at(s, f.x, f.y); if (e && e.owner !== 'player') { f.hit = true; f.stop = true; hitEnemy(s, e, sp.damage, { element: sp.element, chip: true, paralyze: STATUS_FRAMES[0x10] }); } }
        if (f.t === 12 && !f.stop) { f.stop = true; wave(f.x + 1, tgt && tgt.hp > 0 && tgt.y !== f.y ? f.y + Math.sign(tgt.y - f.y) : f.y); }
      }
      if (j === W + 0x1E) A.anim = 'idle';
      if (j === W + 0x3C) A.anim = 'vanish';
      if (j >= end) A.visible = false;
      return j >= end && !sp.fx.some(f => f.toad && f.t < f.life);
    };
  },
  ShadeMan5(s, sp, A) { // BN5 t1 0x19 (0x80BD0E8): on MegaMan's panel (animation 3, sound 0x94); for 0x1E reads keys newly pressed
    // (AIData +0x2C) against two commands (0x80BD194 ↓ ↓→ →A, 0x80BD1A0 ↓ ↓← ←A; any key of a step counts, 10 frames to the next,
    // 0x80BD2B6): the first gives paralysis (status 0x12), the second confusion (0x22); animation 5 (sound 0xDE) for 20, then the noise
    // (t3 0x34, 0x80CB4AC, ShadeMan sprite animation 0xB) on the panel ahead for 0x3C: at once a hit there, 10 frames in the column beyond
    // (region 4); 0x3C, vanish 5
    const p = s.player; A.sprite = 'shademan'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const CMD = [[0x80, 0x90, 0x11], [0x80, 0xA0, 0x21]], st = CMD.map(() => ({ i: 0, t: 0 }));
    let status = 0, prev = 0, nx = null; const C = 0x1E, N = C + 20, end = N + 0x3C + 5;
    const hit = cells => { for (const [x, y] of cells) { if (x < 0 || x > 5 || y < 0 || y > 2) continue; const e = at(s, x, y);
      if (e && e.owner !== 'player') { hitEnemy(s, e, sp.damage, { element: sp.element, chip: true, ...(status === 0x12 ? { paralyze: STATUS_FRAMES[0x12] } : {}) }); if (status === 0x22 && e.hp > 0) e.confused = Math.max(e.confused || 0, STATUS_FRAMES[0x22]); } } };
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 4) A.anim = 'idle';
      if (j < C) { const inp = sp.input || {}, held = (inp.b ? 1 : 0) | (inp.a ? 2 : 0) | (inp.right ? 0x10 : 0) | (inp.left ? 0x20 : 0) | (inp.up ? 0x40 : 0) | (inp.down ? 0x80 : 0), keys = held & ~prev; prev = held;
        if (!status) CMD.forEach((c, k) => { const q = st[k]; if (keys & c[q.i]) { q.t = 10; if (++q.i === c.length) status = k ? 0x22 : 0x12; } else if (q.i && !--q.t) q.i = 0; }); }
      if (j === C) A.anim = 'cast';
      if (j === N) { nx = A.x + 1; sp.fx.push({ key: 'shademan', seq: 'noise', x: nx + 1, y: A.y, z: 0, t: 0, life: 0x3C, pal: status === 0x12 ? 1 : status === 0x22 ? 9 : 0 }); /* the noise's palette = its param byte (0x80CB4F6) */ hit([[nx, A.y]]); }
      if (j === N + 10) hit(REGIONS[4].map(([dx, dy]) => [nx + 1 + dx, A.y + dy]));
      if (j === N + 0x3C) A.anim = 'vanish';
      if (j >= end) { A.visible = false; return true; }
      return false;
    };
  },
  BlizMan(s, sp, A) { // BN5 t1 0x14 (0x80BC100): on MegaMan's panel (animation 3 for 6, sound 0x94); no floor (0x800B350 flag 0x10)
    // → vanish 12; idle 0x14, animation 9 for 0x46: 6 frames in (sound 0x132) the snowball (t3 0xB2 via 0x80DC9DC, BlzrdBal's) 20 px
    // ahead, rolling 3 px a frame and hitting each panel it enters; each field object it swallows adds 100 (0x80DC972); idle at 0x22
    // left; vanish 12. The ball rolls on after he leaves (the chip waits only for him)
    const p = s.player; A.sprite = 'blizzardman'; A.x = p.x; A.y = p.y;
    const ok = standable(s, p.x, p.y), K = 6 + 0x14, end = K + 0x46 + 12; let ball = null;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 6) A.anim = ok ? 'idle' : 'vanish';
      if (!ok) { if (j >= 6 + 12) { A.visible = false; return true; } return false; }
      if (j === K) A.anim = 'kick';
      if (j === K + 6) { ball = { kind: 'snowball', owner: 'player', fx: A.x * 40 + 20, y: A.y, x: A.x, damage: sp.damage, base: sp.damage, add: 100, element: sp.element, size: 0 }; s.hazards.push(ball); }
      if (ball && j > K + 6 && !stepSnowball(s, ball)) { s.hazards = s.hazards.filter(h => h !== ball); ball = null; }
      if (j === K + 0x46 - 0x22) A.anim = 'idle';
      if (j === K + 0x46) A.anim = 'vanish';
      if (j >= end) { A.visible = false; return true; }
      return false;
    };
  },
  CloudMan5(s, sp, A) { // BN5 t1 0x15 (0x80BC304): on MegaMan's panel (sound 0x94), idle 10; then for each enemy (0x80BC574) a cloud
    // (t3 0xB3, 0x80DCA10, his sprite animation 6) on every panel behind it up to the first one that is taken or off the field; none →
    // he leaves. Idle 0x1E, animation 3 for 0x1E, 4 for 0xC8 (0 from 110 in), gone 10. Each cloud: hidden 0x50, shown (sound 0x90)
    // 0x1E, animation 7 (sound 0xBA) 0x3C, then a shot toward its enemy (t3 0xB record 0xB, 0x80C5D0C: sprite 0x10/0x11, 4 px a
    // frame, 8 panels, paralysis 0x10) from 16 px ahead, animation 6 for 0x5A
    const p = s.player; A.sprite = 'cloudman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const clouds = [], shots = [];
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; }
      if (j === 10) {
        for (const e of foesOf(s)) for (let x = e.x + 1; x <= 5 && !at(s, x, e.y) && !clouds.some(c => c.x === x && c.y === e.y); x++) {
          const c = { key: 'cloudman', seq: 'cloud', x, y: e.y, z: 16, t: 0, life: 0x50 + 0x1E + 0x3C + 0x5A, hidden: true, flip: true }; clouds.push(c); sp.fx.push(c); }
        if (!clouds.length) A.visible = false;
      }
      if (!clouds.length) return j >= 20;
      for (const c of clouds) { if (c.t === 0x50) c.hidden = false; if (c.t === 0x50 + 0x1E) c.seq = 'cloudfire';
        if (c.t === 0x50 + 0x1E + 0x3C) { c.seq = 'cloud'; const f = { key: 'bn5cloudshot', seq: 'shot', x: c.x, y: c.y, fx: c.x - 16 / 40, z: 16, t: 0, life: 1e6, flip: true, cell: c.x, n: 0 }; shots.push(f); sp.fx.push(f); } }
      for (const f of shots) if (f.life > 0) { f.fx -= 4 / 40; const cx = Math.round(f.fx);
        if (cx !== f.cell) { f.cell = cx; if (++f.n > 8 || cx < 0) { f.life = 0; continue; } }
        const e = at(s, cx, f.y); if (e && e.owner !== 'player') { hitEnemy(s, e, sp.damage, { element: sp.element, chip: true, paralyze: STATUS_FRAMES[0x10] }); f.life = 0; } }
      if (j === 0x28) A.anim = 'raise';
      if (j === 0x46) A.anim = 'vanish';
      if (j === 0x46 + 110) A.anim = 'idle';
      if (j === 0x46 + 0xC8) A.visible = false;
      return j >= 0x46 + 0xC8 + 10 && !shots.some(f => f.life > 0);
    };
  },
  CosmoMan5(s, sp, A) { // BN5 t1 0x1D (0x80BD9AC): on MegaMan's panel (animation 3, sound 0x94) for 10; no floor → vanish 3. Idle:
    // takes every field object within one panel of him (0x80BDB9C; name ids 0xD2 / 0xD3 / 0xDA / 0xE4 / 0xE5 / 0xE7 / 0xE8 excepted,
    // 0x800D372), 0x3C; then the planet (t4 0x86, 0x80EA1BC: his sprite, animation 0x13, 96 px up) over the enemy area's middle (game
    // (5, 2), 0x80BDB24), 0x3C, 0xB4, vanish 3. The planet: sound 0x134, 10, animation 0x14; targets = enemies on its panel or the four
    // beside it (0x80EA334); 3 + (objects taken) meteors (t3 0xBF, 0x80DE708, animation 0xA, or the taken object), one each 0x1E
    // frames: round-robin over the targets, the remainder at the one with the most HP (0x80EA3BC), its own panel with none. A meteor
    // starts in the planet's column at the target's row 72 px up (one panel past it for its own column) and lands in 10 frames
    // (4 px a frame per column, 7 px down), then hits there (0x0A050701) with an explosion, sound 0x70; 0x3C after the last
    const p = s.player; A.sprite = 'cosmoman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const ok = standable(s, p.x, p.y), C = [4, 1], taken = []; let n = 0, planet = null, targets = [], shot = 0, last = null; const mets = [];
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 10 && !ok) A.anim = 'vanish';
      if (!ok) { if (j >= 13) { A.visible = false; return true; } return false; }
      if (j === 10) { A.anim = 'idle';
        for (const o of [...s.enemies]) if (o.kind === 'coil' && o.hp > 0 && Math.abs(o.x - A.x) <= 1 && Math.abs(o.y - A.y) <= 1) { o.hp = 0; taken.push(o); s.effects.push({ kind: 'puff', x: o.x, y: o.y, t: 0 }); n++; } }
      if (j === 70) { planet = { key: 'cosmoman', seq: 'strike', x: C[0], y: C[1], z: 96, t: 0, life: 1e6 }; sp.fx.push(planet); }
      if (planet) { const t = j - 70, count = 3 + n;
        if (t === 10) { planet.seq = 'strike2'; targets = foesOf(s).filter(e => (e.x === C[0] && Math.abs(e.y - C[1]) <= 1) || (e.y === C[1] && Math.abs(e.x - C[0]) <= 1)); }
        if (t > 10 && (t - 10) % 0x1E === 0 && shot < count) {
          const live = targets, k = live.length; let tg;
          if (!k) tg = C; else if (k === 1) tg = [live[0].x, live[0].y];
          else if (shot < count - count % k) { const e = live[shot % k]; tg = [e.x, e.y]; }
          else { const e = live.reduce((a, b) => b.hp > a.hp ? b : a); tg = [e.x, e.y]; }
          const x0 = tg[0] === C[0] ? C[0] + 1 : C[0];
          const o = shot >= 3 ? taken[shot - 3] : null; // shots 4 on carry a taken object, drawn with its own sprite (0x800D190)
          mets.push({ key: o?.sprite ?? 'cosmoman', seq: o ? o.anim ?? 'idle' : 'meteor', pal: o ? o.palette || 0 : undefined, x: tg[0], y: tg[1], fx: x0, z: 72, t: 0, life: 11, x0, tg }); sp.fx.push(mets[mets.length - 1]);
          if (++shot === count) last = j;
        }
        if (last !== null && j >= last + 0x3C) { planet.life = 0; planet = null; }
      }
      for (const m of mets) if (m.life > 0) { m.fx = m.x0 + (m.tg[0] - m.x0) * Math.min(1, m.t / 10); m.z = Math.max(0, 72 - 7 * m.t);
        if (m.t === 10) { m.life = 0; const [x, y] = m.tg; const e = at(s, x, y);
          if (e || standable(s, x, y)) { sp.fx.push({ key: 'bn5fx0', seq: 'boom', x, y, z: 0, t: 0, life: 60, once: true }); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); } } } // 0x80DE8B8: effect 0
      if (j === 70 + 0x3C + 0xB4) A.anim = 'vanish';
      if (j >= 70 + 0x3C + 0xB4 + 3) A.visible = false;
      return j >= 70 + 0x3C + 0xB4 + 3 && !planet && !mets.some(m => m.life > 0);
    };
  },
  LarkMan5(s, sp, A) { // BN5 t1 0x1E (0x80BDBFC): on MegaMan's panel (animation 3, sound 0x94) 11, 0x28, vanish (animation 4, gone 11
    // in) 0x1E, then 0x64: 20 in, the dive (t3 0xBA type 5, 0x80DD738). From the vanish on, B held with Up, then Right, then Down (each
    // within 60 frames of the first, 0x80BDDF4 / table 0x80BDE54) powers it (sound 0x8B): its body stops hitting and an attack object
    // (t3 0xCB, collision type 4 instead of the body's 0x3E) rides with it (0x80DDCD0), colour shader 0x1E0
    return larkDive(s, sp, A, 5);
  },
  WildBird(s, sp, A) { // BN5 PA (Navi chip sub 23): the LarkMan object with +7 = 1 (0x80BDDCA): no command; the dive is type 6
    return larkDive(s, sp, A, 6);
  },
  GridMan5(s, sp, A) { // BN5 t1 0x1F (0x80BDE5C): on MegaMan's panel (animation 3, sound 0x94) 10; no floor → vanish 3. A marker
    // (t4 0x58) on the back column's middle; animation 5 for 0x28, then animation 0xC rolling 4 px a frame forward and 2.5 px a frame
    // up / down (down from the top row, else up); on each new panel (0x800CB28) it needs a floor with nothing on it (flags 0x10, none
    // of 0x0F800000) — else he vanishes, no hit — and snaps to the row, turning back at the top and bottom rows. On the back column
    // (game column 6) the whole enemy area is hit (0x04000082: region 0x82), sound 0x70, the screen shakes ((panels + 1) / 2 for 0x28);
    // 0x3C. Sound 0xE4 every 32 frames of the roll
    const p = s.player; A.sprite = 'gridman'; A.x = p.x; A.y = p.y; A.fx = p.x; A.fy = p.y; sp.fx ??= [];
    const ok = standable(s, p.x, p.y); let px = p.x * 40 + 20, py = p.y * 24 + 12, vy = p.y === 0 ? 2.5 : -2.5, n = 0, end = null, gone = null;
    const mark = { key: 'gridman', seq: 'marker', x: 5, y: 1, z: 0, t: 0, life: 1e6, flip: true }; // t4 0x58 (0x80E6D3C): his sprite, animation 0xD, until he ends (0x80E6DF4)
    if (ok) sp.fx.push(mark);
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 10 && !ok) A.anim = 'vanish';
      if (!ok) { if (j >= 13) { A.visible = false; return true; } return false; }
      if (j === 10) A.anim = 'wind';
      if (j === 10 + 0x28) A.anim = 'roll';
      if (j > 10 + 0x28 && end === null && gone === null) {
        px += 4; py += vy; const cx = Math.floor(px / 40), cy = Math.floor(py / 24);
        if (cx !== A.x || cy !== A.y) { n++; A.x = cx; A.y = cy;
          if (cx > 5 || cy < 0 || cy > 2 || !standable(s, cx, cy) || at(s, cx, cy)) { gone = j; A.anim = 'vanish'; }
          else { py = cy * 24 + 12; if (cy !== 1) vy = -vy; if (cx === 5) { end = j;
            for (let y = 0; y <= 2; y++) for (let x = 0; x <= 5; x++) if (sideAt(s, x, y) === 'e') { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); }
            s.effects.push({ kind: 'blast', x: cx, y: cy, t: 0 }); s.effects.push({ kind: 'shake', t: 0, life: 0x28 }); A.visible = false; snd5(s, 0x70); } } }
        A.fx = px / 40 - 0.5; A.fy = py / 24 - 0.5;
        if ((j - 10 - 0x28) % 4 === 0 && end === null && gone === null) sp.fx.push({ key: 'bn5fx2', seq: 'boom', x: Math.round(A.fx + 16 / 40), y: Math.round(A.fy), fx: A.fx + 16 / 40, fy: A.fy + (vy >= 0 ? 8 : -8) / 24, z: 8, t: 0, life: 60, once: true }); // 0x80BE17A: effect 2, 16 px ahead, 8 px toward his heading
      }
      if (gone !== null) { if (j >= gone + 3) { A.visible = false; mark.life = 0; return true; } return false; }
      if (end !== null && j >= end + 0x3C) { mark.life = 0; return true; } return false;
    };
  },
  ProtoMan5(s, sp, A) { // BN5 t1 0x3C (0x80C1698): the BN6 ProtoMan chip's code (sub_80C2804 … sub_80C29FC match) with BN5's sprite
    // (0x08/0x01, palette table 0x80C1714: 3 for DS), sword (t1 0x5 entry 3, animation 1, palette + 6 for DS: table 0x80C199C) and the
    // slash effect 0x33 (sprite 0x0C/0x14) on the struck panel
    const sc = NAVI_SCRIPTS.ProtoMan(s, sp, A), ds = (CHIP_DATA[sp.name]?.params?.[0] ?? 0) === 4; A.sprite = 'bn5protoman'; sp.fx ??= [];
    return j => { const done = sc(j);
      if (A.arm === 'swordarm') { A.arm = 'bn5swordarm'; A.armSeq = 'proto1'; A.armPal = ds ? 6 : 0; A.swingT = 0; }
      if (A.arm === 'bn5swordarm' && ++A.swingT === 10) sp.fx.push({ key: 'bn5protoslash', seq: 'slash', x: A.x + 1, y: A.y, z: 0, t: 0, life: 60, once: true });
      return done; };
  },
  Roll5(s, sp, A) { // BN5 t1 0x2C (0x80C06A4): the BN6 Roll chip's code (sub_80C08EE … sub_80C0C20 match) with BN5's sprite (0x0C/0x50,
    // palette 1 for DS), the arrival effect 0x26 (sprite 0x10/0x17, 20 px up), her attack object (t1 0x5 entry 6, sprite 0x0C/0x0F,
    // palette + 1 for DS) for the three hits, one round (three for params[0] 5), the heal 3 × power (0x80E1A46) and +50 to MegaMan's
    // mood (0x8012802, table 0x80C0B90). Battle flag 0x40 (0x80090E8: another target rule, effect 0xE for SP) is taken as clear
    const sc = NAVI_SCRIPTS.Roll(s, sp, A), ds = (CHIP_DATA[sp.name]?.params?.[0] ?? 0) === 4; A.sprite = 'bn5roll'; sp.fx ??= [];
    let healed = false;
    return j => {
      if (j === 0) sp.fx.push({ key: 'bn5rollfx', seq: 'fx', x: s.player.x, y: s.player.y, z: 20, t: 0, life: 60, once: true });
      const hp0 = s.player.hp, done = sc(j);
      A.arm = A.anim === 'attack' ? 'bn5rollarm' : null; A.armPal = ds ? 1 : 0;
      if (!healed && s.player.hp !== hp0) { healed = true; if (s.emotion?.mood && s.emotion.mood !== 0xFF) s.emotion.mood = Math.min(0xFE, s.emotion.mood + 50); }
      return done; };
  },
  Colonel5(s, sp, A) { // BN5 t1 0x8 (0x80BA280): on MegaMan's panel (animation 3, sound 0x94) 4, idle 0x14; the target is the first
    // panel ahead in his row with an enemy (flag 0x04000000, 0x80BA54C), else 3 ahead, else none; no floor or no target → vanish.
    // Animation 5 with his sword (t1 0x5 entry 3, animation 7, palette + 6 for DS) for 0x15: 4 in sound 0xC7, 9 in the slash on
    // the target (0x0705FF12: region 0x12, the / diagonal; effect 0x4A, sprite 0x10/0x1F animation 2), screen shake 0x23; idle 0x14,
    // vanish 4. B held with Left while he appears or waits (0x80BA52E, sound 0x8B) turns it to region 0x13 (the \ diagonal, effect 0x49)
    const p = s.player; A.sprite = 'bn5colonel'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const ds = (CHIP_DATA[sp.name]?.params?.[0] ?? 0) === 4; let tx = null, cmd = false;
    for (let x = p.x + 1; x <= 5; x++) { const e = at(s, x, p.y); if (e && e.owner !== 'player' && e.kind !== 'coil') { tx = x; break; } }
    if (tx === null && p.x + 3 <= 5) tx = p.x + 3;
    const ok = standable(s, p.x, p.y) && tx !== null, S = 4 + 0x14;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 4) A.anim = 'idle';
      if (j < S && !cmd) { const inp = sp.input || {}; if (inp.a && inp.left) { cmd = true; s.events.push({ type: 'sound', id: 0x8B, game: 'bn5' }); } }
      if (j === S && !ok) A.anim = 'vanish';
      if (!ok) { if (j >= S + 4) { A.visible = false; return true; } return false; }
      if (j === S) { A.anim = 'slash'; A.arm = 'bn5swordarm'; A.armSeq = 'colonel7'; A.armPal = ds ? 6 : 0; }
      if (j === S + 9) { const r = cmd ? 0x13 : 0x12;
        for (const [dx, dy] of REGIONS[r]) { const x = tx + dx, y = A.y + dy; if (x < 0 || x > 5 || y < 0 || y > 2) continue; const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true, sword: true }); }
        sp.fx.push({ key: 'bn5colonelslash', seq: cmd ? 'back' : 'fwd', x: tx, y: A.y, z: 0, t: 0, life: 60, once: true });
        s.effects.push({ kind: 'shake', t: 0, life: 0x23 }); }
      if (j === S + 0x15 + 0x14) { A.arm = null; A.anim = 'vanish'; }
      if (j >= S + 0x15 + 0x14 + 4) { A.visible = false; return true; }
      return false;
    };
  },
  CsmoPris(s, sp, A) { // BN5 PA (Navi chip sub 22, t1 0x26 0x80BF814): CosmoMan on MegaMan's panel (animation 3, sound 0x94) 10; no floor
    // → vanish 3. Animation 8 (sound 0x13A) 0x14; animation 9 over the middle row of his column 0x14; then 9 comets one each 0x14 frames
    // in rows 1, 2, 3, 1, 2, 3, … (game) from 20 px ahead (t3 0x74 type 4, 0x80D482C: HP 10, 4 px a frame, animation 0x10 then 0x12;
    // on entering a panel with no enemy ahead it turns 2.4 px a frame toward an enemy diagonally ahead, 0x80D4AF6; bursts on the first
    // thing it meets: effect 0, sound 0x70); 0x3C, back to his panel, vanish 3
    const p = s.player; A.sprite = 'cosmoman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const ok = standable(s, p.x, p.y), F = 10 + 0x14, home = [p.x, p.y], comets = [];
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 10) A.anim = ok ? 'rise' : 'vanish';
      if (!ok) { if (j >= 13) { A.visible = false; return true; } return false; }
      if (j === F) { A.anim = 'float'; A.y = 1; }
      const k = (j - F - 0x14) / 0x14;
      if (k >= 0 && k < 9 && Number.isInteger(k)) { const c = { key: 'cosmoman', seq: 'comet', fx: A.x + 0.5, x: A.x, y: k % 3, fy: k % 3, z: 16, t: 0, life: 1e6, vy: 0, cell: A.x }; comets.push(c); sp.fx.push(c); }
      for (const c of comets) if (c.life > 0) {
        if (c.t === 5) c.seq = 'comet3';
        c.fx += 4 / 40; c.fy += c.vy; const cx = Math.round(c.fx), cy = Math.round(c.fy); c.x = cx; c.y = cy;
        if (c.vy && Math.abs(c.fy - cy) < Math.abs(c.vy) && cy !== Math.round(c.fy - c.vy)) { c.fy = cy; c.vy = 0; } /* as the CPU comets: level out on the new row */
        if (cx !== c.cell) { c.cell = cx;
          const foe = (x, y) => { const o = at(s, x, y); return !!o && o.owner !== 'player' && o.kind !== 'coil'; }; /* enemy alliance flag 0x04000000 */
          if (c.vy === 0 && !foe(cx + 1, cy)) { if (foe(cx + 1, cy - 1)) c.vy = -2.4 / 24; if (foe(cx + 1, cy + 1)) c.vy = 2.4 / 24; } }
        if (cx > 5 || cy < 0 || cy > 2) { c.life = 0; continue; }
        const e = at(s, cx, cy); if (e && e.owner !== 'player') { hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); c.life = 0; sp.fx.push({ key: 'bn5fx0', seq: 'boom', x: cx, y: cy, z: 16, t: 0, life: 60, once: true }); }
      }
      const L = F + 0x14 + 8 * 0x14 + 0x3C;
      if (j === L) { [A.x, A.y] = home; A.anim = 'vanish'; }
      if (j >= L + 3) A.visible = false;
      return j >= L + 3 && !comets.some(c => c.life > 0);
    };
  },
  Football(s, sp, A) { // BN5 PA (Navi chip sub 24, t1 0x25 0x80BF628): GridMan on MegaMan's panel (animation 3, sound 0x94) 10; no floor →
    // vanish 3. Idle 0x28, animation 0xB for 0xB4: 9, 54, 69 and 84 frames in a block (t3 0x95 types 4–7, 0x80D9258, his animation 0xE)
    // from 32 px ahead, 48 px up (sound 0x13F with the first). The first flies off (5 px forward, 12 px up a frame) for 30; each is then
    // put over a 2 × 2 square of the enemy area (table 0x80D95B8: game (4, 1), (5, 2), (4, 2), (5, 1) top-left), 144 px up, waits 0x1E
    // and falls (animation 0xF, 8 px a frame + 1) to 8 px: effect 0x5F, a shake of 20, sound 0x140 and a hit on its four panels
    // (0x0A050001); 20 later effect 0x14 and gone. Vanish 3
    const p = s.player; A.sprite = 'gridman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const ok = standable(s, p.x, p.y), K = 10 + 0x28, SQ = [[3, 0], [4, 1], [3, 1], [4, 0]], blocks = [];
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 10) A.anim = ok ? 'idle' : 'vanish';
      if (!ok) { if (j >= 13) { A.visible = false; return true; } return false; }
      if (j === K) A.anim = 'lift';
      const i = [9, 54, 69, 84].indexOf(j - K);
      if (i >= 0) { const [tx, ty] = SQ[i], b = { key: 'gridman', seq: 'cube', x: A.x + 1, y: A.y, fx: A.x + 32 / 40, z: 48, t: 0, life: 1e6, hidden: i > 0, tx, ty, ph: i === 0 ? 'up' : 'set', k: 0, v: 8 };
        if (tx < A.x) b.life = 0; blocks.push(b); sp.fx.push(b); }
      for (const b of blocks) if (b.life > 0) { b.k++;
        if (b.ph === 'up') { b.fx += 5 / 40; b.z += 12; if (b.k >= 0x1E) { b.ph = 'set'; b.k = 0; } }
        if (b.ph === 'set' && b.k <= 1) { b.hidden = false; b.x = b.tx; b.y = b.ty; b.fx = b.tx + 0.5; b.fy = b.ty + 0.5; b.z = 144; b.k = 1; b.ph = 'wait'; }
        else if (b.ph === 'wait' && b.k >= 0x1E) { b.ph = 'fall'; b.seq = 'cubefall'; }
        else if (b.ph === 'fall') { b.z -= b.v; b.v++; if (b.z <= 8) { b.z = 8; b.ph = 'hit'; b.k = 0;
          sp.fx.push({ key: 'gridman', seq: 'cubehit', x: b.tx, y: b.ty, fx: b.fx, fy: b.fy, z: 8, t: 0, life: 60, once: true });
          s.effects.push({ kind: 'shake', t: 0, life: 20 });
          for (const [dx, dy] of [[0, 0], [0, 1], [1, 0], [1, 1]]) { const e = at(s, b.tx + dx, b.ty + dy); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); } } }
        else if (b.ph === 'hit' && b.k >= 20) { b.life = 0; sp.fx.push({ key: 'bn5fx13', seq: 'boom', x: b.tx, y: b.ty, fx: b.fx, fy: b.fy, z: 8, t: 0, life: 60, once: true }); }
      }
      if (j === K + 0xB4) A.anim = 'vanish';
      if (j >= K + 0xB4 + 3) A.visible = false;
      return j >= K + 0xB4 + 3 && !blocks.some(b => b.life > 0);
    };
  },
  BigNoise(s, sp, A) { // BN5 PA (Navi chip sub 20, t1 0x1B 0x80BD510): ShadeMan on MegaMan's panel (animation 3, sound 0x94) 4, idle 10,
    // animation 5 for 15; then the noise (t3 0x4 with +5 = 1, 0x80C4DE0: sprite 8/0xD animation 0xC drawn 40 px ahead, sound 0xF3) on
    // the panel ahead for 0x3C: region 0x1B (that panel and the 3 columns beyond), paralysis (status 0x12); 0x28, animation 7 for 11,
    // idle 20, vanish 4
    const p = s.player; A.sprite = 'shademan'; A.x = p.x; A.y = p.y; sp.fx ??= [];
    const N = 4 + 10 + 15, hit = new Set();
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (j === 4) A.anim = 'idle';
      if (j === 14) A.anim = 'cast';
      if (j === N) sp.fx.push({ key: 'shademan', seq: 'bignoise', x: A.x + 2, y: A.y, z: 0, t: 0, life: 0x3C });
      if (j >= N && j < N + 0x3C) for (const [dx, dy] of REGIONS[0x1B]) { const x = A.x + 1 + dx, y = A.y + dy; if (x < 0 || x > 5 || y < 0 || y > 2) continue; const e = at(s, x, y);
        if (e && e.owner !== 'player' && !hit.has(e.id)) { hit.add(e.id); hitEnemy(s, e, sp.damage, { element: sp.element, chip: true, paralyze: STATUS_FRAMES[0x12] }); } }
      if (j === N + 0x28) A.anim = 'fold';
      if (j === N + 0x28 + 11) A.anim = 'idle';
      if (j === N + 0x28 + 11 + 20) A.anim = 'vanish';
      if (j >= N + 0x28 + 11 + 20 + 4) { A.visible = false; return true; }
      return false;
    };
  },
  DethPhnx(s, sp, A) { // BN5 Giga (sub 2 → t4 0x15, 0x80E1E9C → t1 0x28, 0x80BFD98): MegaMan stays. The dark bird (sprite 0x0C/0x57,
    // palette 1) on game column 1, bottom row; fades in over 0x10 (sound 0x94), 0x1E; then 12 dark flames one each 12 frames: for each
    // row (0x80C0162) the standable panels ahead of it, shuffled and chained to 4; each 3 flames take the rows in an order picked from
    // (1 2 3) (1 3 2) (2 1 3) (table 0x80BFF50), the k-th 3 the k-th panel of each. A flame (t4 0x89, 0x80EA5E4: sprite 0x10/0x49
    // palette 1, sound 0x145): animation 0 to its end (9), animation 1 for 10, then a hit on its panel (0x0A050001) and 16 frames later
    // one on the next panel (forward if the bird is within 2 columns, back from 4, either at 3: 0x80C0128), flames for 40. Then 0x28,
    // the bird fades out over 0x10; with MegaMan alive and a Navi chip used this battle (0x203C430), he leaves, 0x1E, that chip runs
    // again with its power (0x80C0026), 0x1E, and he comes back (not after Roll)
    const p = s.player; sp.fx ??= []; A.sprite = 'bn5phoenixfx'; A.anim = 'bird'; A.x = 0; A.y = 2; A.z = 3;
    const rows = [0, 1, 2].map(y => { const l = []; for (let x = 1; x <= 5; x++) if (standable(s, x, y)) l.push(x); if (!l.length) return [];
      const out = []; while (out.length < 4) { const c = [...l]; for (let i = c.length - 1; i > 0; i--) { const k = Math.floor(rng(s) * (i + 1)); [c[i], c[k]] = [c[k], c[i]]; } out.push(...c); } return out.slice(0, 4); });
    const PAT = [[1, 2, 3], [1, 3, 2], [2, 1, 3]], C = 0x10 + 0x1E, flames = []; let pat = null, sub = null, subJ = 0, back = null;
    const hitAt = (x, y) => { if (x < 0 || x > 5) return; const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); };
    return j => {
      if (j === 0) { p.away = false; A.visible = true; A.pal = 1; A.alpha = 0; }
      if (j <= 0x10) A.alpha = j / 0x10;
      const n = (j - C) / 12;
      if (n >= 0 && n < 12 && Number.isInteger(n)) { if (n % 3 === 0) pat = PAT[Math.floor(rng(s) * 3)];
        const y = pat[n % 3] - 1, x = rows[y][Math.floor(n / 3)];
        if (x !== undefined) { const d = Math.abs(A.x - x); const fwd = d <= 2 ? true : d >= 4 ? false : rng(s) < 0.5;
          const f = { key: 'bn5darkfire', seq: 'rise', x, y, z: 0, t: 0, life: 9 + 10 + 40, pal: 1, dir: fwd ? 1 : -1 }; flames.push(f); sp.fx.push(f); } }
      for (const f of flames) { if (f.t === 9) f.seq = 'burn'; if (f.t === 19) hitAt(f.x, f.y); if (f.t === 35) hitAt(f.x + f.dir, f.y); }
      const E = C + 11 * 12 + 1 + 0x28;
      if (j > E && j <= E + 0x10) A.alpha = 1 - (j - E) / 0x10;
      if (j === E + 0x10) { A.visible = false; A.alpha = 1; const L = s.lastNaviChip;
        if (!L || p.hp <= 0) return true;
        back = { L }; p.away = true; }
      if (back && !sub && j === E + 0x10 + 0x1E) { const L = back.L, def = BN5_CHIP_BEHAVIOUR[L.name] || CHIP_DATA[L.name];
        const sp2 = { name: L.name, def, damage: L.damage, element: L.element, fx: sp.fx, get input() { return sp.input; }, get pressA() { return sp.pressA; } };
        Object.assign(A, { anim: 'idle', z: 0, visible: false, x: p.x, y: p.y, fx: undefined, fy: undefined, drawFx: undefined, arm: null, alpha: 1, flicker: 0 });
        sub = NAVI_SCRIPTS[def.navi](s, sp2, A); A.pal = bn5NaviPal(def.navi, CHIP_DATA[L.name]?.params?.[0] ?? 0); back.sp2 = sp2; subJ = 0; }
      if (sub && !back.done) { if (sub(subJ++)) { back.done = j; } }
      if (back?.done && j >= back.done + 0x1E) { if (back.L.name.indexOf('Roll') !== 0) p.away = false; return true; }
      return false;
    };
  },
  // BN3 Navi chips (family 0x14, 0x8047490): table 0x80473CC (sub → special type, version) → 0x8008E54; the special (table 0x8008D00)
  // after the name spawns the Navi's chip object on MegaMan's panel (MegaMan hidden). Each comes in white (sound 0x92), waits 0x1E
  // (0x80B62BC), attacks, and fades out (3 white, 16 fading by 3, 10). BN3 sprites face left, so they're drawn flipped.
  FlashMan(s, sp, A) { // type 6 (0x80F9188) → t1 3 (0x80B6880): animation 6 for 0x17, then (0x80B69F4) sound 0xC5, the flash (palette
    // cycle 0x28) and a hit on every panel of the enemy area (t3 7 0x80D693C, region 0x1F130385) with paralysis (+4 = 0x10 / 0x11 /
    // 0x12 by version, table 0x80B6A58); animation 7 for 0x1B.
    const p = s.player, v = sp.def.ver; A.sprite = 'bn3flashman'; A.x = p.x; A.y = p.y; A.flip = true;
    const status = 0x10 + Math.min(2, v), T0 = 7 + 0x1E, F = T0 + 0x17;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; s.events.push({ type: 'sound', id: 0x92, game: 'bn3' }); }
      if (j === T0) A.anim = 'raise';
      if (j === F) { s.events.push({ type: 'sound', id: 0xC5, game: 'bn3' }); s.effects.push({ kind: 'flash', t: 0 });
        for (const e of foesOf(s)) if (sideAt(s, e.x, e.y) === 'e') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true, paralyze: STATUS_FRAMES[status] }); }
      if (j === F + 0x28) A.anim = 'lampEnd';
      if (j === F + 0x28 + 0x1B) A.anim = 'idle';
      if (j === F + 0x28 + 0x1B + 9) A.visible = false;
      return j >= F + 0x28 + 0x1B + 9 + 10;
    };
  },
  BeastMan(s, sp, A) { // type 10 (0x80F9480) → t1 0x10 (0x80BAEAC): sound 0x92, 0x14, animation 3 for 0x19, animation 6 for 7, gone; then
    // three claws (t3 0x21, 0x80D9714; records 0x80D97EC) through the panel 3 ahead, 10 frames apart: from 3 back and 3 rows up
    // (BeastMan's claw, sound 0xBD), 3 back and 3 rows down (sound 0xBD), then his head along the row from off the field (10 px a
    // frame, sound 0x94). The claws fly (8.57, ±5.14) px a frame. Each hits what it passes over; the chip ends when the head is off the field.
    const p = s.player; A.sprite = 'bn3beastman'; A.x = p.x; A.y = p.y; A.flip = true; sp.fx ??= [];
    const tx = p.x + 3, ty = p.y, C0 = 2 + 0x14 + 0x19 + 7 + 2;
    const claws = [];
    const launch = type => {
      const f = type === 0 ? { key: 'bn3beastman', seq: 'head', fx: -1, fy: ty, vx: 10 / 40, vy: 0 } : { key: 'bn3beastman', seq: 'claw', fx: tx - 3, fy: ty + (type === 1 ? -3 : 3), vx: 8.575 / 40, vy: (type === 1 ? 5.145 : -5.145) / 24 };
      Object.assign(f, { x: f.fx, y: f.fy, z: 0, t: 0, life: 1e6, flip: true, type, hit: new Set(), cell: null }); sp.fx.push(f); claws.push(f);
      s.events.push({ type: 'sound', id: type === 0 ? 0x94 : 0xBD, game: 'bn3' });
    };
    return j => {
      if (j === 2) { A.visible = true; A.anim = 'idle'; s.events.push({ type: 'sound', id: 0x92, game: 'bn3' }); }
      if (j === 2 + 0x14) A.anim = 'crouch';
      if (j === 2 + 0x14 + 0x19) A.anim = 'slash';
      if (j === C0 - 2) A.visible = false;
      if (j === C0) launch(1); if (j === C0 + 10) launch(2); if (j === C0 + 20) launch(0);
      for (const f of claws) if (f.life > 1) {
        f.fx += f.vx; f.fy += f.vy; f.x = f.fx; f.y = f.fy; const cx = Math.round(f.fx), cy = Math.round(f.fy);
        if (cx > 6 || (f.vy < 0 && cy < -1) || (f.vy > 0 && cy > 3)) { f.life = 0; continue; } // past its bound (0x80D9966, table 0x80D99D4)
        if (`${cx},${cy}` !== f.cell) { f.cell = `${cx},${cy}`; const e = cx >= 0 && cx <= 5 && cy >= 0 && cy <= 2 ? at(s, cx, cy) : null; if (e && e.owner !== 'player' && !f.hit.has(e.id)) { f.hit.add(e.id); hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); } }
      }
      return j > C0 + 20 && claws.every(f => f.life <= 0);
    };
  },
  BubblMan(s, sp, A) { // type 14 (0x80F97A4) → t1 0x14 (0x80BC2F0): sound 0x92, animation 5 for 10, then 6 + version shots: animation 6, on
    // its 2nd frame a bubble shot (t3 0x28, 0x80DADAC: sprite 8/2 animation 0x16, aqua, sound 0x7D) from the panel ahead at 9 px a
    // frame, bursting on the first thing it hits; 8 frames a shot; animation 5 for 0x14.
    const p = s.player, n = 6 + sp.def.ver; A.sprite = 'bn3bubbleman'; A.x = p.x; A.y = p.y; A.flip = true; sp.fx ??= [];
    const S0 = 7 + 0x1E + 10, END = S0 + 8 * n;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'swim'; s.events.push({ type: 'sound', id: 0x92, game: 'bn3' }); }
      if (j >= S0 && j < END) { const k = (j - S0) % 8; if (k === 0) { A.anim = 'swimShot'; A.t = 0; A.shown = null; }
        if (k === 2) { s.events.push({ type: 'sound', id: 0x7D, game: 'bn3' }); sp.fx.push({ key: 'bn3bubbleman', seq: 'chipShot', fx: A.x + 1, x: A.x + 1, y: A.y, z: 9, t: 0, life: 1e6, flip: true, shot: true, cell: A.x }); } }
      if (j === END) A.anim = 'swim';
      for (const f of sp.fx) if (f.shot && f.life > 1) {
        f.fx += 9 / 40; f.x = f.fx; const c = Math.round(f.fx);
        if (c > 5) { f.life = 0; continue; }
        if (c !== f.cell) { f.cell = c; } const e = at(s, c, f.y); if (e && e.owner !== 'player') { hitEnemy(s, e, sp.damage, { element: 'aqua', chip: true }); s.effects.push({ kind: 'hit', x: c, y: f.y, t: 0, fx: 'buster', damage: 0, jx: 0, jy: 0 }); f.life = 0; }
      }
      if (j === END + 0x14) A.anim = 'idle';
      if (j === END + 0x14 + 9) A.visible = false;
      return j >= END + 0x14 + 9 + 10 && !sp.fx.some(f => f.shot && f.life > 1);
    };
  },
  DesrtMan(s, sp, A) { // type 31 (0x80FAA64) → t1 0x28 (0x80C0F50): rises (animation 3, sound 0x11B) for 0x11, idle 0x28 (palette cycling 0–2
    // every 8, 0x80C1124), then two fists (t3 0x4B, 0x80DF518; DesertMan's sprite 8/3) on the panels ahead and up / ahead and down,
    // where there's a panel (0x80C1148): each appears (animation 9 / 10, sound 0x11B) for 0xE, waits 0x14, winds up (animation 6 / 7)
    // 0xB and flies 5 px a frame along its row (sound 0xBD), hitting each panel it enters, until off the field. ↘ + A (top fist) or
    // ↗ + A (bottom fist) while it waits sends it diagonally instead (4.29, ±2.57; 0x80DF7A6, sound 0xC8). When both are gone he sinks
    // (animation 1) for 0x11.
    const p = s.player; A.sprite = 'bn3desertman'; A.x = p.x; A.y = p.y; A.flip = true; sp.fx ??= [];
    const F0 = 0x11 + 0x28, fists = [];
    const fist = (type, x, y) => { const f = { key: 'bn3desertman', seq: type ? 'pit2' : 'pit', x, y, fx: x, fy: y, z: 0, t: 0, life: 1e6, flip: true, pal: 0, type, hit: new Set(), cell: `${x},${y}`, vx: 5 / 40, vy: 0, diag: false, fly: false };
      sp.fx.push(f); fists.push(f); s.events.push({ type: 'sound', id: 0x11B, game: 'bn3' }); };
    let sinkAt = null;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'rise'; s.events.push({ type: 'sound', id: 0x11B, game: 'bn3' }); }
      if (j === 0x11) A.anim = 'idle';
      if (j >= 0x11) A.pal = Math.floor((j - 0x11) / 8) % 3;
      if (j === F0) { for (const [type, dy] of [[0, -1], [1, 1]]) if (A.y + dy >= 0 && A.y + dy <= 2 && A.x + 1 <= 5) fist(type, A.x + 1, A.y + dy); }
      for (const f of fists) if (f.life > 1) {
        const k = f.t;
        f.pal = Math.floor(k / 8) % 3;
        if (!f.fly && k < 0xE + 0x14 && !f.diag) { const I = sp.input || {}, D = I.dirs || []; if ((I.b || I.bHeld) && D.includes('right') && D.includes(f.type === 0 ? 'down' : 'up')) { f.diag = true; s.events.push({ type: 'sound', id: 0xC8, game: 'bn3' }); } }
        if (k === 0xE + 0x14) f.seq = f.type ? 'handWind1' : 'handWind0';
        if (k === 0xE + 0x14 + 0xB) { f.fly = true; s.events.push({ type: 'sound', id: 0xBD, game: 'bn3' }); if (f.diag) { f.vx = 4.2875 / 40; f.vy = (f.type === 0 ? 2.5725 : -2.5725) / 24; } }
        if (f.fly) {
          f.fx += f.vx; f.fy += f.vy; f.x = f.fx; f.y = f.fy; const cx = Math.round(f.fx), cy = Math.round(f.fy);
          if (cx > 5 || cy < 0 || cy > 2) { f.life = 0; continue; }
          if (`${cx},${cy}` !== f.cell) { f.cell = `${cx},${cy}`; const e = at(s, cx, cy); if (e && e.owner !== 'player' && !f.hit.has(e.id)) { f.hit.add(e.id); hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); } }
        }
      }
      if (j > F0 && sinkAt === null && fists.every(f => f.life <= 0)) { sinkAt = j; A.anim = 'sink'; }
      if (sinkAt !== null && j === sinkAt + 0x11) A.visible = false;
      return sinkAt !== null && j >= sinkAt + 0x11 + 10;
    };
  },
  PlantMan(s, sp, A) { // type 39 (0x80FB3B4) → t1 0x2E (0x80C2480): fades in 0x1F (sound 0x92), idle 0x18, animation 3 for 0x17, animation 5;
    // vines over the enemy area (0x80C2700) and three hits on it (t3 7, region 0x1A190688), 15 frames apart, the last with status
    // 0x30 / 0x31 / 0x32 by version (table 0x80C264C — what that status does in BN3 isn't traced, so it isn't applied); fades out 0x1F.
    const p = s.player; A.sprite = 'bn3plantman'; A.x = p.x; A.y = p.y; A.flip = true; sp.fx ??= [];
    const H0 = 0x1F + 0x18 + 0x17, END = H0 + 15 * 3 + 15;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; A.alpha = 0; s.events.push({ type: 'sound', id: 0x92, game: 'bn3' }); }
      if (j <= 0x1F) A.alpha = j / 0x1F;
      if (j === 0x1F + 0x18) A.anim = 'cast';
      if (j === H0) A.anim = 'point';
      if (j > H0 && j <= H0 + 45 && (j - H0) % 15 === 0) for (const e of foesOf(s)) if (sideAt(s, e.x, e.y) === 'e') { hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); s.effects.push({ kind: 'hit', x: e.x, y: e.y, t: 0, fx: 'buster', damage: 0, jx: 0, jy: 0 }); }
      if (j === END) A.anim = 'idle';
      if (j > END) A.alpha = Math.max(0, 1 - (j - END) / 0x1F);
      return j >= END + 0x1F;
    };
  },
  FlamMan(s, sp, A) { // type 42 (0x80FB640) → t1 0x3B (0x80C6130): comes in white (sound 0x92), 0x1F, animation 3 for 0x14, animation 4 for
    // 0xF, then animation 6 for 0x5A (5 from 0x14 in). A flame column (t3 0x6A, 0x80E353C: sprite 0x10/0x22, fire, sound 0x80; 2 + 0x24 + 2
    // frames, hitting what's on its panel) starts on the panel ahead, and every 0x14 frames the next one goes a panel further
    // (0x80C6472), a row up or down if ↑ / ↓ was pressed since the last; it stops at a missing panel or the field's edge. When the
    // flames are done he fades out. (The table-driven spread at 0x80C658C, byte 5, isn't reached by the traced code.)
    const p = s.player; A.sprite = 'bn3flameman'; A.x = p.x; A.y = p.y; A.flip = true; sp.fx ??= [];
    const B0 = 6 + 0x1F + 0x14 + 0xF;
    let fx = A.x + 1, fy = A.y, dy = 0, next = null, done = false, out = null;
    const flame = (x, y) => { sp.fx.push({ key: 'bn3:10:22', seq: 's0', x, y, z: 0, t: 0, life: 2 + 0x24 + 2, flame: true, hit: new Set() }); s.events.push({ type: 'sound', id: 0x80, game: 'bn3' }); };
    const ok = (x, y) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && panelType(s, x, y) !== 'broken' && panelType(s, x, y) !== 'hole';
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; s.events.push({ type: 'sound', id: 0x92, game: 'bn3' }); }
      if (j === 6 + 0x1F) A.anim = 'cast';
      if (j === 6 + 0x1F + 0x14) A.anim = 'aim';
      if (j === B0) { A.anim = 'blast'; if (ok(fx, fy)) { flame(fx, fy); next = j + 0x14; } else done = true; }
      if (j === B0 + 0x14) A.anim = 'blastEnd';
      if (next !== null && !done) {
        const D = sp.input?.dirs || []; if (!dy) dy = D.includes('up') ? -1 : D.includes('down') ? 1 : 0;
        if (j === next) { if (fy + dy >= 0 && fy + dy <= 2) fy += dy; dy = 0; fx++; if (ok(fx, fy)) { flame(fx, fy); next = j + 0x14; } else done = true; }
      }
      for (const f of sp.fx) if (f.flame && f.life > 0) {
        f.seq = f.t < 2 ? 's0' : f.t < 2 + 0x24 ? 's1' : 's2';
        if (f.t >= 2 && f.t < 2 + 0x24) for (const e of foesOf(s)) if (e.x === f.x && e.y === f.y && !f.hit.has(e.id)) { f.hit.add(e.id); hitEnemy(s, e, sp.damage, { element: 'fire', chip: true }); }
      }
      if (out === null && j >= B0 + 0x5A && done) { out = j; A.anim = 'idle'; }
      if (out !== null && j === out + 0x1F) A.visible = false;
      return out !== null && j >= out + 0x1F + 6 && !sp.fx.some(f => f.flame && f.life > 0 && f.t < f.life);
    };
  },
  KingMan(s, sp, A) { // type 50 (0x80FC31C) → t1 0x41 (0x80C83FC): drops in from 140 px (falling 0.67 px/frame² faster each frame) onto
    // MegaMan's panel, lands (sound 0x7E, shake 10), animation 3 for 0x1E, then jumps (7 px/frame up, −0.375 a frame) to the panel 3
    // ahead (0x80C8554). Landing on a panel (0x80C85B0): sound 0x7E, a shake, and hits on it (t3 7, region 0x1A19FE01) and the four
    // round it (t3 0x70, 0x80E4D10: sprite 0x10/0x3E, sound 0xB2, 0x14 frames); no panel there, he's gone (effect 6). 0x1E, then he fades.
    const p = s.player; A.sprite = 'bn3kingman'; A.x = p.x; A.y = p.y; A.flip = true; A.z = 140; sp.fx ??= [];
    let v = 0, land = null, jump = null, hop = null, end = null;
    const tx = p.x + 3, ty = p.y, JT = Math.round(2 * 7 / 0.375);
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; }
      if (land === null) { v -= 0xAAAA / 65536; A.z = Math.max(0, A.z + v); if (A.z === 0) { land = j; s.events.push({ type: 'sound', id: 0x7E, game: 'bn3' }); s.effects.push({ kind: 'shake', t: 0, life: 10 }); } return false; }
      if (j === land + 4) A.anim = 'jump';
      if (j === land + 4 + 0x1E) { jump = j; hop = { x0: A.x }; }
      if (jump !== null && end === null) {
        const k = j - jump; A.x = hop.x0 + (tx - hop.x0) * Math.min(1, k / JT); A.z = Math.max(0, 7 * k - 0.375 * k * (k + 1) / 2);
        if (k >= JT) {
          A.x = tx; A.z = 0; end = j;
          if (tx > 5 || panelType(s, tx, ty) === 'broken' || panelType(s, tx, ty) === 'hole') { A.visible = false; s.effects.push({ kind: 'blast', x: Math.min(tx, 5), y: ty, t: 0 }); return false; }
          s.events.push({ type: 'sound', id: 0x7E, game: 'bn3' }, { type: 'sound', id: 0xB2, game: 'bn3' }); s.effects.push({ kind: 'shake', t: 0, life: 10 });
          for (const [dx, dy] of [[0, 0], [0, -1], [0, 1], [1, 0], [-1, 0]]) { const x = tx + dx, y = ty + dy; if (x < 0 || x > 5 || y < 0 || y > 2) continue;
            if (dx || dy) sp.fx.push({ key: 'bn3:10:3e', seq: 's0', x, y, z: 0, t: 0, life: 0x14 });
            const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); }
        }
      }
      if (end !== null && j === end + 0x1E) A.anim = 'idle';
      if (end !== null && j > end + 0x1E) A.alpha = Math.max(0, 1 - (j - end - 0x1E) / 0x1F);
      return end !== null && (!A.visible || j >= end + 0x1E + 0x1F + 6);
    };
  },
  MistMan(s, sp, A) { // type 61 (0x80FCFB8) → t1 0x4E (0x80CC8E8): comes in white (sound 0x92), 0x1F, then mist (effect 0x42) for 0x1E; for
    // each enemy (0x80CCB0C) a genie (t3 0x85, 0x80E7BAC) on the panel in front of it, or behind it if that's taken (a free floor panel,
    // checked in that order over all enemies). Each appears as mist (sprite 0x10/0x49, sound 0xB6), waits 10 and its turn (the one
    // before has punched), turns to its enemy, comes out (sprite 0x10/0x44 animation 3, sound 0xB6) for 0x15, punches (animation 4,
    // sound 0x7F; the hit 4 frames in, t3 7 region 0x12130901) for 0x15, animation 5 for 9, gone. When all have punched he fades out.
    const p = s.player; A.sprite = 'bn3mistman'; A.x = p.x; A.y = p.y; A.flip = true; sp.fx ??= [];
    const G0 = 6 + 0x1F + 0x1E, gen = [], used = new Set();
    const free = (x, y) => x >= 0 && x <= 5 && standable(s, x, y) && !at(s, x, y) && !used.has(`${x},${y}`);
    let done = 0, out = null;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; s.events.push({ type: 'sound', id: 0x92, game: 'bn3' }); }
      if (j === 6 + 0x1F) sp.fx.push({ key: 'bn3:10:49', seq: 's0', x: A.x, y: A.y, z: 0, t: 0, life: 0x1E });
      if (j === G0) {
        const foes = foesOf(s).filter(e => sideAt(s, e.x, e.y) === 'e'), left = [];
        for (const e of foes) { if (free(e.x - 1, e.y)) { used.add(`${e.x - 1},${e.y}`); gen.push({ e, x: e.x - 1, y: e.y }); } else left.push(e); }
        for (const e of left) if (free(e.x + 1, e.y)) { used.add(`${e.x + 1},${e.y}`); gen.push({ e, x: e.x + 1, y: e.y }); }
        gen.forEach((g, i) => { g.i = i; g.f = { key: 'bn3:10:49', seq: 's0', x: g.x, y: g.y, z: 0, t: 0, life: 1e6, flip: g.x < g.e.x }; sp.fx.push(g.f); });
        if (gen.length) s.events.push({ type: 'sound', id: 0xB6, game: 'bn3' });
      }
      for (const g of gen) {
        const f = g.f; if (g.k === undefined) { if (f.t >= 10 && done >= g.i) { g.k = 0; f.key = 'bn3:10:44'; f.seq = 's3'; f.t = 0; s.events.push({ type: 'sound', id: 0xB6, game: 'bn3' }); } continue; }
        g.k++;
        if (g.k === 0x15) { f.seq = 's4'; f.t = 0; s.events.push({ type: 'sound', id: 0x7F, game: 'bn3' }); }
        if (g.k === 0x15 + 4) { const e = at(s, g.e.x, g.e.y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); done++; }
        if (g.k === 0x15 * 2) { f.seq = 's5'; f.t = 0; }
        if (g.k === 0x15 * 2 + 9) { f.life = 0; s.effects.push({ kind: 'blast', x: g.x, y: g.y, t: 0 }); }
      }
      if (j >= G0 && out === null && gen.every(g => g.k >= 0x15 * 2 + 9)) out = j;
      if (out !== null) A.alpha = Math.max(0, 1 - (j - out) / 0x1F);
      return out !== null && j >= out + 0x1F + 6;
    };
  },
  BowlMan(s, sp, A) { // type 64 (0x80FD310) → t1 0x52 (0x80CDEB8): comes in white (sound 0x92), 0x1F; then pins (t3 0x8A, damage 50) on every
    // empty floor panel of his row ahead (0x80CE10C), 0x3C; animation 6 and the ball (t3 0x8B) on the panel ahead, 10; animation 7 for 0x63
    // as it rolls (7 px a frame) — it hits the first enemy in the row (the chip's power) and knocks each pin it meets into an arc (sound
    // 0x37) onto a random panel ahead with an enemy on it, any row (0x80E8960), or off the field if there's none. Then he fades out.
    const p = s.player; A.sprite = 'bn3bowlman'; A.x = p.x; A.y = p.y; A.flip = true; sp.fx ??= [];
    const P0 = 6 + 0x1F, B0 = P0 + 0x3C, y = A.y; const pins = []; let ball = null;
    const knock = x0 => { const t = foesOf(s).filter(e => e.x > x0); const [tx, ty] = t.length ? (e => [e.x, e.y])(t[Math.floor(rng(s) * t.length)]) : [7, 1];
      s.events.push({ type: 'sound', id: 0x37, game: 'bn3' }); sp.fx.push({ key: 'bn3bowlman', seq: 'pinFly', x: x0, y, z: 0, t: 0, life: 1e6, flip: true, arc: { x0, y0: y, tx, ty, n: Math.max(8, Math.round(Math.abs(tx - x0) * 40 / 4)) } }); };
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; s.events.push({ type: 'sound', id: 0x92, game: 'bn3' }); }
      if (j === P0) for (let x = A.x + 1; x <= 5; x++) if (standable(s, x, y) && !at(s, x, y)) { const f = { key: 'bn3bowlman', seq: 'pin', x, y, z: 0, t: 0, life: 1e6, flip: true, pin: true }; sp.fx.push(f); pins.push(f); }
      if (j === B0) A.anim = 'roll';
      if (j === B0 + 10) { A.anim = 'release'; ball = { key: 'bn3bowlman', seq: 'ballRoll', x: A.x + 1, fx: A.x + 1, y, z: 0, t: 0, life: 1e6, flip: true }; sp.fx.push(ball); }
      if (ball && ball.life > 1) { ball.fx += 7 / 40; ball.x = ball.fx; const c = Math.round(ball.fx);
        if (c > 5) ball.life = 0; else {
          for (const f of pins) if (f.life > 1 && f.x === c) { f.life = 0; knock(c); }
          const e = foesOf(s).find(o => o.x === c && o.y === y); if (e) { hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); ball.life = 0; } } }
      for (const f of sp.fx) if (f.arc && f.life > 1) { const a = f.arc, k = Math.min(1, f.t / a.n); f.x = a.x0 + (a.tx - a.x0) * k; f.y = a.y0 + (a.ty - a.y0) * k; f.z = 48 * 4 * k * (1 - k);
        if (f.t >= a.n) { f.life = 0; if (a.tx <= 5) { const e = at(s, a.tx, a.ty); if (e && e.owner !== 'player') hitEnemy(s, e, 50, { element: sp.element, chip: true }); } } }
      const busy = (ball && ball.life > 1) || sp.fx.some(f => f.arc && f.life > 1);
      if (j === B0 + 10 + 0x63) A.anim = 'idle';
      if (j > B0 + 10 + 0x63) A.alpha = Math.max(0, 1 - (j - B0 - 10 - 0x63) / 0x1F);
      if (j === B0 + 10 + 0x63 + 0x1F) for (const f of pins) f.life = 0;
      return j >= B0 + 10 + 0x63 + 0x1F + 6 && !busy;
    };
  },
  DrillMan(s, sp, A) { // type 41 (0x80FB5A8) → t1 0x37 (0x80C5040). Part 1 (helper t4 0x1B, 0x80EFC90): the rows whose back panel on
    // MegaMan's side has no character or object on it (0x80EFD88: x 1, forbid 0x1E000000), shuffled; one every 0x14 frames, from that back
    // panel a drill (t3 0x64, sprite 8/6) runs the row — animation 0xE at 1 px a frame for 0x11 (sound 0x12D), then animation 0xF at 8 px a
    // frame — hitting once on each panel it enters; DrillMan himself takes a random one of them (animation 5, the same run with his
    // drill). No row: no dash. Then 0x1E. Part 2 (0x80C51F8): up to 3 enemy-area panels (0x80C5398 → 0x800B814, need 0x20; any, not only
    // ones with an enemy; not DrillMan's own), shuffled; each flashes 0x1E (every other 8 frames), then a drill (t3 0x65) bursts up
    // (animation 0xA, sounds 0xF3 and 0x12C, the hit, a crack unless a hole) for 0xE and rises 10 px a frame; DrillMan comes up on the
    // first (animation 4 for 0xE, then rises past Z 0xA0). Wait 10; unless the battle is over (0x801493A: a side deleted), a shake
    // (0x8022B68(0, 10)) and rocks (t3 0x5F, sprite 0x10/0x35) from Z 0xA0 on up to 3 enemy-area floor panels (0x80C53E8, need 0x30),
    // shuffled, falling 0x1000 faster each frame; each hits under Z 0x1E. Then 0x5A + 0x3C.
    const p = s.player; A.sprite = 'bn3drillman'; A.x = p.x; A.y = p.y; A.flip = true; A.z = 0; sp.fx ??= [];
    const P1 = 6 + 0x1F, shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(rng(s) * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
    const hitAt = (x, y) => { const e = x >= 0 && x <= 5 && y >= 0 && y <= 2 ? at(s, x, y) : null; if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); };
    const taken = (x, y) => (p.x === x && p.y === y) || s.enemies.some(o => o.hp > 0 && o.x === x && o.y === y);
    let rows = null, dashI = -1, runs = [], p1End = null, P2 = null, bursts = [], R0 = null, rocks = [], me = null;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; s.events.push({ type: 'sound', id: 0x92, game: 'bn3' }); }
      if (j === P1) { rows = shuffle([0, 1, 2].filter(y => !taken(0, y))); dashI = rows.length ? Math.floor(rng(s) * rows.length) : -1; A.visible = false; if (!rows.length) p1End = j; }
      if (rows && j > P1 && (j - P1) % 0x14 === 0 && (j - P1) / 0x14 <= rows.length) {
        const i = (j - P1) / 0x14 - 1, y = rows[i], f = { key: 'bn3:8:6', seq: 's14', x: 0, fx: 0, y, z: 0, t: 0, life: 1e6, flip: true, k: 0, cell: null, me: i === dashI };
        if (f.me) { f.hidden = true; A.visible = true; A.anim = 'dash'; A.x = 0; A.y = y; A.fx = 0; A.z = 0; }
        sp.fx.push(f); runs.push(f); s.events.push({ type: 'sound', id: 0x12D, game: 'bn3' });
      }
      for (const f of runs) if (f.life > 1) {
        f.k++; if (f.k === 0x11) f.seq = 's15';
        f.fx += (f.k <= 0x11 ? 1 : 8) / 40; f.x = f.fx; if (f.me) A.fx = f.fx;
        const c = Math.round(f.fx); if (c > 5) { f.life = 0; if (f.me) { A.visible = false; A.fx = undefined; } continue; }
        if (c !== f.cell) { f.cell = c; hitAt(c, f.y); }
      }
      if (rows && rows.length && p1End === null && runs.length === rows.length && runs.every(f => f.life <= 1)) p1End = j;
      if (p1End !== null && P2 === null && j === p1End + 0x1E) {
        P2 = j; const t = shuffle([0, 1, 2, 3, 4, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => sideAt(s, x, y) === 'e'));
        bursts = t.slice(0, 3).map(([x, y], i) => ({ x, y, i, f: null }));
      }
      if (P2 !== null && R0 === null) {
        const a = j - P2; sp.flash = a < 0x1E && !((a >> 3) & 1) ? bursts.map(b => [b.x, b.y]) : null;
        if (a === 0x1E) { s.events.push({ type: 'sound', id: 0xF3, game: 'bn3' }, { type: 'sound', id: 0x12C, game: 'bn3' });
          for (const b of bursts) { hitAt(b.x, b.y); if (standable(s, b.x, b.y)) crackPanel(s, b.x, b.y);
            b.f = { key: 'bn3:8:6', seq: 's10', x: b.x, y: b.y, z: 0, t: 0, life: 1e6, flip: true }; sp.fx.push(b.f);
            if (b.i === 0) { me = b; A.x = b.x; A.y = b.y; A.z = 0; A.visible = true; A.anim = 'charge'; } } }
        if (a === 0x1E + 0xE) for (const b of bursts) b.f.seq = 's12';
        if (a > 0x1E + 0xE) { for (const b of bursts) if (b.f.life > 1) { b.f.z += 10; if (b.f.z > 0xA0) b.f.life = 0; } if (A.visible) { A.z += 10; if (A.z > 0xA0) A.visible = false; } }
        if (a > 0x1E + 0xE && !A.visible && bursts.every(b => b.f.life <= 1)) R0 = j + 10;
        if (!bursts.length && a === 0) R0 = j + 10;
      }
      if (R0 !== null && j === R0 && foesOf(s).length) {
        s.effects.push({ kind: 'shake', t: 0, life: 10 });
        const t = shuffle([0, 1, 2, 3, 4, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => sideAt(s, x, y) === 'e' && standable(s, x, y)));
        for (const [x, y] of t.slice(0, 3)) { const r = { key: 'bn3:10:35', seq: 's0', x, y, z: 0xA0, t: 0, life: 1e6, n: 0, hit: false }; rocks.push(r); sp.fx.push(r); }
      }
      for (const r of rocks) if (r.life > 1) { r.n++; r.z = 0xA0 - r.n * (r.n + 1) / 32;
        if (!r.hit && r.z < 0x1E) { r.hit = true; hitAt(r.x, r.y); }
        if (r.z <= 0) { r.life = 0; s.effects.push({ kind: 'blast', x: r.x, y: r.y, t: 0 }); } }
      return R0 !== null && j >= R0 + 0x5A + 0x3C && rocks.every(r => r.life <= 1);
    };
  },
  Punk(s, sp, A) { // type 54 (0x80FC728) → t1 0x45 (0x80C9C70). Spawn (0x80CA404): [0x2C] = power − 0xB4, so each attack adds the power's
    // excess over 180. Comes in (fade 3 a frame, sound 0x92), 0x1F; during that the keys are watched (0x80CA590): the buster button
    // (the game's B) held opens a 0x30-frame window in which Left counts; Down, Right, Down, Right pressed in turn counts. Then
    // (0x80CA618): not on a floor panel → he leaves. WrstBand key item + MegaMan on the back middle panel + charged + Down Right Down
    // Right → state 0x14 (WrstBand is a story item; the app has none, so never); else B + Left → the screw shot (0xC); else on the back
    // middle panel with the buster fully charged when the chip went (AIData +0x28 = 0xFFFF) → warp punch (0x10); else WrstBand alone →
    // the wave run; else MegaMan's HP above a quarter → the screw run (4), else the wave run (8).
    const p = s.player; A.sprite = 'bn3punk'; A.x = p.x; A.y = p.y; A.flip = true; A.alpha = 0; sp.fx ??= [];
    const bonus = sp.damage - 0xB4, sx = A.x, sy = A.y, backMid = A.x === 0 && A.y === 1, charged = !!p.chargedAtChip, I = 6 + 0x1F;
    const hit = (x, y, dmg) => { const e = x >= 0 && x <= 5 && y >= 0 && y <= 2 ? at(s, x, y) : null; if (e && e.owner !== 'player') hitEnemy(s, e, dmg, { element: sp.element, chip: true }); };
    let bWin = 0, bLeft = false, mode = null, k = 0, fx = A.x, fy = A.y, vx = 1, vy = 1, dir = 'v', tx = null, px = A.x, py = A.y, left = false, end = null, ph = 0, w = null, screw = null;
    const leave = jj => { end = jj; A.anim = 'idle'; };
    const pick = c => { if (vx < 0) return sx; if (c + 1 > 5) return 5; for (let x = c + 1; x <= 5; x++) if (foesOf(s).some(e => e.x === x)) return x; return 5; }; // 0x80CA128
    const cross = (o, n, c) => o === c || (o < c && n >= c) || (o > c && n <= c); // 0x80145C4: passed the panel's centre
    return j => {
      if (j <= 5) { A.visible = true; A.alpha = Math.min(1, (j + 1) * 3 / 16); if (j === 0) s.events.push({ type: 'sound', id: 0x92, game: 'bn3' }); }
      if (j < I) { const inp = sp.input ?? {}; if (!bWin && inp.a) bWin = 0x30; if (bWin) { if (inp.dirs?.includes('left')) bLeft = true; bWin--; } return false; }
      if (j === I) {
        A.alpha = 1;
        if (!standable(s, A.x, A.y)) mode = 'leave'; else if (bLeft) mode = 'drill'; else if (backMid && charged) mode = 'punch'; else mode = p.hp > p.maxHp / 4 ? 'screw' : 'wave';
        if (mode === 'leave') leave(j);
        if (mode === 'screw' || mode === 'wave') A.anim = 'move';
        if (mode === 'wave') ph = rng(s) < 0.5 ? 0 : 0x800000; // 0x800168C >> 31 << 23
        if (mode === 'drill') { A.anim = 'ready'; s.events.push({ type: 'sound', id: 0xBD, game: 'bn3' }); }
        if (mode === 'punch') { // 0x80CA478: the first column from MegaMan's front with an enemy, then back from the panel before it to
          // the first middle-row floor panel with nobody on it (none → he just leaves)
          let c = null; for (let x = 1; x <= 5 && c === null; x++) if (foesOf(s).some(e => e.x === x)) c = x;
          w = null; if (c !== null) for (let x = c - 1; x >= 1 && !w; x--) if (standable(s, x, 1) && !taken(x, 1)) w = [x, 1];
          if (!w) leave(j); else { s.effects.push({ kind: 'puff', x: A.x, y: A.y, t: 0 }); A.x = w[0]; A.y = w[1]; A.anim = 'armsUp'; }
        }
      }
      if (end !== null) { const a = j - end; if (a >= 0x1F) A.alpha = Math.max(0, 1 - (a - 0x1F) * 3 / 16); return a >= 0x1F + 6; }
      const a = j - I;
      if (mode === 'screw' || mode === 'wave') {
        if (a === 9) { s.events.push({ type: 'sound', id: 0x133, game: 'bn3' }); A.anim = 'screw'; }
        if (a <= 9) return false;
        if (mode === 'screw') { // 0x80C9E76 / 0x80C9F0C: 8 px a frame; at each panel's centre: back on the start panel (after leaving it) → done;
          // at the column's edge → turn and run across to 0x80CA128's column; at that column → turn and run down / up the other way
          if (dir === 'v') { const o = fy; fy += vy * 8 / 24; if (cross(o, fy, py)) { if (left && px === sx && py === sy) { leave(j); return false; } if (py + vy < 0 || py + vy > 2) { fy = py; tx = pick(px); vy = -vy; dir = 'h'; } } }
          else { const o = fx; fx += vx * 8 / 40; if (cross(o, fx, px)) { if (left && px === sx && py === sy) { leave(j); return false; } if (px === tx) { fx = px; vx = -vx; dir = 'v'; } } }
        } else { fx += 4 / 40; ph = (ph + 0xCCCCC) & 0xFFFFFF; fy = 1 + Math.sin(2 * Math.PI * (ph >>> 16) / 256); } // 0x80CA00C: middle row + sin × 0x18, 4 px a frame
        A.fx = fx; A.fy = fy; const cx = Math.round(fx), cy = Math.round(fy);
        if (cx !== px || cy !== py) { px = cx; py = cy; if (px !== sx || py !== sy) left = true; hit(px, py, mode === 'screw' ? 0xB4 + bonus : 0x168 + bonus); } // 0x80CA426, region 0x1C130901
        if (mode === 'wave') sp.flash = [[px, py]];
        if (px < 0 || px > 5 || py < 0 || py > 2 || !standable(s, px, py)) { A.visible = false; s.effects.push({ kind: 'blast', x: Math.min(5, Math.max(0, px)), y: Math.min(2, Math.max(0, py)), t: 0 }); end = j - 0x1F - 6; } // off the floor: an effect and gone
        return false;
      }
      if (mode === 'drill') { // 0x80CA0A4: animation 3 and sound 0xBD for 0x18; the screw (t3 0x74, sprite 0x10/0x40; 400 + excess) in his row:
        // its hit panel steps in from beyond the back edge — off the field, then x 6, 5, 4 (game) at its frames 1 / 7 / 13 (table
        // 0x80E58D0 row 2) — for 30 frames, hitting the first thing once, then flies ahead 30 px a frame for 4; animation 0 for 10; leaves
        if (a === 0x18) { screw = { key: 'bn3:10:40', seq: 's0', x: 4.2, y: A.y, z: 0, t: 0, life: 30 + 4, flip: true, n: 0, done: false }; sp.fx.push(screw); }
        if (screw && screw.n < 34) { screw.n++; const n = screw.n - 1, hx = n < 1 ? 6 : n < 7 ? 5 : n < 13 ? 4 : 3;
          if (n < 30) { sp.flash = hx <= 5 ? [[hx, A.y]] : null; if (!screw.done && hx <= 5) { const e = at(s, hx, A.y); if (e && e.owner !== 'player') { hitEnemy(s, e, 0x190 + bonus, { element: sp.element, chip: true }); screw.done = true; } } }
          else { sp.flash = null; screw.x += 30 / 40; }
          if (screw.n === 34) { A.anim = 'idle'; } }
        if (screw && screw.n >= 34 && a >= 0x18 + 34 + 10) leave(j);
        return false;
      }
      if (mode === 'punch') { // 0x80CA200: armsUp 0xA; 0x80CA25C: animation 5, sound 0x7F, a hit on the column ahead (region 0x1213FE04,
        // 200 + excess), again 7 frames later, 0x17 in all; then he leaves
        if (a === 0xA) { A.anim = 'smash'; s.events.push({ type: 'sound', id: 0x7F, game: 'bn3' }); for (const y of [0, 1, 2]) hit(A.x + 1, y, 0xC8 + bonus); }
        if (a === 0xA + 7) for (const y of [0, 1, 2]) hit(A.x + 1, y, 0xC8 + bonus);
        if (a === 0xA + 0x17) leave(j);
        return false;
      }
      return false;
    };
    function taken(x, y) { return (p.x === x && p.y === y) || s.enemies.some(o => o.hp > 0 && o.x === x && o.y === y); }
  },
  DarkMan(s, sp, A) { // type 69 (0x80FD7A8) → t1 0x5B (0x80D1E3C): comes in white (sound 0x92), 0x1F, 0x3C; then t3 0x99 (0x80EA6C8, sound
    // 0x93): a cave (t4 0x29, sprite 8/0xF animation 3, then 4) above each enemy-area column x 4, 5, 6 (game) that has an enemy-area
    // panel (0x80EA7BA); every 0xC frames (16 / 18 / 20 / 22 / 24 by version, table 0x80D1FA4) a bat (t3 0x9A, sprite 8/0xF animation 6,
    // 1 HP) from a random cave, never the same twice running (0x80EA768), dropping 0x19999 a frame (a row in 15) down its column; the
    // first enemy it touches takes the power and the bat bursts; off the field it goes. Then the caves close (animation 5) and he
    // fades out, leaving a 1 HP object (t3 0x6C) on the panel ahead of MegaMan (the last one goes, 0x80B5802) — see darkObj.
    const p = s.player; A.sprite = 'bn3darkman'; A.x = p.x; A.y = p.y; A.flip = true; sp.fx ??= [];
    const N = [16, 18, 20, 22, 24][Math.min(4, sp.def.ver)], B0 = 6 + 0x1F + 0x3C, bats = [], caves = []; let last = -1, spawned = 0, E = null;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; s.events.push({ type: 'sound', id: 0x92, game: 'bn3' }); }
      if (j === 6 + 0x1F) A.anim = 'cast';
      if (j === B0) { s.events.push({ type: 'sound', id: 0x93, game: 'bn3' });
        for (const x of [3, 4, 5]) if ([0, 1, 2].some(y => sideAt(s, x, y) === 'e')) { const f = { key: 'bn3:8:f', seq: 's3', x, y: -1, z: 0, t: 0, life: 1e6, flip: true }; sp.fx.push(f); caves.push(f); }
        if (!caves.length) E = j; }
      for (const c of caves) if (c.seq === 's3' && c.t >= 12) c.seq = 's4';
      if (caves.length && j > B0 && (j - B0) % 0xC === 0 && spawned < N) {
        let i = Math.floor(rng(s) * caves.length); if (caves.length > 1 && i === last) i = (i + 1 + Math.floor(rng(s) * (caves.length - 1))) % caves.length; last = i; spawned++;
        const f = { key: 'bn3:8:f', seq: 's6', x: caves[i].x, y: -1, fy: -1, z: 0, t: 0, life: 1e6, flip: true, cell: -1, k: 0 }; sp.fx.push(f); bats.push(f);
        if (spawned === N) E = j;
      }
      for (const f of bats) if (f.life > 1) {
        f.k++; if (f.k % 0x20 === 1) s.events.push({ type: 'sound', id: 0x137, game: 'bn3' });
        f.fy += 0x19999 / 0x10000 / 24; f.y = f.fy; const c = Math.round(f.fy); if (c > 2) { f.life = 0; continue; }
        if (c >= 0 && c !== f.cell) f.cell = c;
        const e = c >= 0 ? at(s, f.x, c) : null; if (e && e.owner !== 'player' && e.kind !== 'coil') { hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); f.life = 0; s.effects.push({ kind: 'blast', x: f.x, y: c, t: 0 }); }
      }
      if (E !== null && j === E + 0xC) { for (const c of caves) { c.seq = 's5'; c.t = 0; c.life = 16; }
        const x = p.x + 1; if (x <= 5 && standable(s, x, p.y) && !at(s, x, p.y)) {
          for (const o of s.enemies) if (o.darkObj) o.hp = 0;
          s.enemies.push({ id: s.nextId++, kind: 'coil', family: 'DarkObj', name: 'DarkObj', owner: 'player', sprite: 'bn3:10:42', palette: 0, flip: true, x, y: p.y, drawX: x, drawY: p.y, hp: 1, maxHp: 1, noHp: true, anim: 's0', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, life: 0x12C + 0x64 + 16, damage: 0, element: 'none', z: 0, cycle: 0, darkObj: true });
          s.events.push({ type: 'sound', id: 0x93, game: 'bn3' }); } }
      if (E !== null && j >= E + 0xC) A.alpha = Math.max(0, 1 - (j - E - 0xC) / 0x1F);
      return E !== null && j >= E + 0xC + 0x1F && bats.every(f => f.life <= 1);
    };
  },
  JapanMan(s, sp, A) { // type 74 (0x80FDAA0) → t1 0x61 (0x80D3A14): comes in white (sound 0x92), 0x1F, 0x1E; animation 6 (the spear spin)
    // for 0x30: every 0x10 frames (from 1) sound 0x132 and a hit on the column 2 ahead (region 0x2B2C0904). Pressing A and B in turn 8 times
    // in that window gives another 0x20 of spinning, then 3 more another (states 8 / 0xC). Then animation 0 for 0x14, the thrust
    // (animation 5, sound 0x131) for 12 with a hit every 4 frames 1, 2, then 3 panels ahead (region 0x2B2C0901); 0x1E; she fades out.
    const p = s.player; A.sprite = 'bn3japanman'; A.x = p.x; A.y = p.y; A.flip = true; sp.fx ??= [];
    const S0 = 6 + 0x1F + 0x1E; let end = S0 + 0x30, need = 8, mash = 0, last = null, prevA = false, ext = 0, T = null;
    const hit = (x, y) => { const e = x >= 0 && x <= 5 && y >= 0 && y <= 2 ? at(s, x, y) : null; if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); };
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; s.events.push({ type: 'sound', id: 0x92, game: 'bn3' }); }
      if (j === S0) A.anim = 'spin';
      if (j >= S0 && j < end) {
        const a = j - S0; if (a % 0x10 === 1) { s.events.push({ type: 'sound', id: 0x132, game: 'bn3' }); for (const dy of [-1, 0, 1]) hit(A.x + 2, A.y + dy); }
        const inp = sp.input ?? {}, pa = !!inp.a && !prevA; prevA = !!inp.a; const press = inp.b ? 'b' : pa ? 'a' : null;
        if (press && press !== last) { last = press; mash++; }
        if (j === end - 1 && ext < 2 && mash >= need) { ext++; end += 0x20; mash = 0; need = 3; }
      }
      if (j === end) { A.anim = 'idle'; T = end + 0x14; }
      if (T !== null && j === T) { A.anim = 'thrust'; s.events.push({ type: 'sound', id: 0x131, game: 'bn3' }); }
      if (T !== null && j >= T && j < T + 12 && (j - T) % 4 === 0) hit(A.x + 1 + (j - T) / 4, A.y);
      if (T !== null && j === T + 12) A.anim = 'idle';
      if (T !== null && j >= T + 12 + 0x1E) A.alpha = Math.max(0, 1 - (j - T - 12 - 0x1E) / 0x1F);
      return T !== null && j >= T + 12 + 0x1E + 0x1F;
    };
  },
  Serenade(s, sp, A) { // type 84 (0x80FE2DC) → t1 0x67 (0x80D59F8): comes in (sound 0x92), 10, 0x1F, 0x1E; animation 3 for 10, then the light
    // (t3 0xB1, 0x80ED5D8, chip mode) with animation 4 until it ends: 0xF0 frames of sound 0xF3 and a light shake; every 0xF frames
    // (0x80ED898) the enemy-area panels ahead of her (need 0x20, any — not only ones with an enemy) are shuffled and up to 2 get a strike
    // (t3 0xA7 record 3, or 4 one time in 4; sprite 0x10/0x50): the panel lit for 20, then the hit (region 0x18190801, the chip's power)
    // and 8 more. Then she fades out. (Using the chip needs DarkMan's object — see useChip.)
    const p = s.player; A.sprite = 'bn3serenade'; A.x = p.x; A.y = p.y; A.flip = true; sp.fx ??= [];
    const L0 = 10 + 0x1F + 0x1E + 10, LEN = 0xF0, strikes = [];
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; s.events.push({ type: 'sound', id: 0x92, game: 'bn3' }); }
      if (j === L0 - 10) A.anim = 'ready';
      if (j === L0) { A.anim = 'point'; s.events.push({ type: 'sound', id: 0xF3, game: 'bn3' }); s.effects.push({ kind: 'shake', t: 0, life: LEN }); }
      if (j >= L0 && j < L0 + LEN && (j - L0) % 0xF === 0) {
        const t = [1, 2, 3, 4, 5].filter(x => x > A.x).flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => sideAt(s, x, y) === 'e');
        for (let i = t.length - 1; i > 0; i--) { const k = Math.floor(rng(s) * (i + 1)); [t[i], t[k]] = [t[k], t[i]]; }
        for (const [x, y] of t.slice(0, 2)) { const f = { key: 'bn3:10:50', seq: rng(s) < 0.25 ? 's1' : 's0', x, y, z: 0, t: 0, life: 20 + 8, k: 0 }; sp.fx.push(f); strikes.push(f); }
      }
      for (const f of strikes) if (f.k < 20 + 8) { f.k++; if (f.k === 20) { const e = at(s, f.x, f.y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); } }
      sp.flash = strikes.filter(f => f.k < 20).map(f => [f.x, f.y]);
      const E = L0 + LEN; if (j === E) A.anim = 'idle';
      if (j >= E) A.alpha = Math.max(0, 1 - (j - E) / 0x1F);
      return j >= E + 0x1F && strikes.every(f => f.k >= 28);
    };
  },
  HeatMan(s, sp, A) { // t1 0x7 (sub_80B910C … sub_80B91E8)
    const p = s.player; A.sprite = 'heatman'; A.x = p.x; A.y = p.y;
    const ok = standable(s, p.x, p.y), F = 5 + 30 + 10, end = ok ? F + 60 + 5 : 5 + 5;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'appear'; }
      if (!ok) { if (j === 5) A.anim = 'vanish'; if (j === end) A.visible = false; return j >= end; }
      if (j === 5) A.anim = 'idle';
      if (j === 5 + 30) A.anim = 'aim';
      if (j === F) { // sub_80B9240: the cone of floor flames
        A.anim = 'fire'; sp.fx ??= []; sp.cells = [];
        const cells = [[1, 0], ...[-1, 0, 1].map(d => [2, d]), ...[-2, -1, 0, 1, 2].map(d => [3, d])].map(([dx, dy]) => [A.x + dx, A.y + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2 && standable(s, x, y));
        for (const [x, y] of cells) sp.fx.push({ key: 'firepillar', x, y, t: 0, life: 5 + 0x1E + 2, phases: [5, 0x1E, 2] });
        sp.heatCells = cells;
      }
      if (j === F + 5) for (const [x, y] of sp.heatCells) { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); }
      if (j === F + 8) A.anim = 'arm';
      if (j === F + 60) A.anim = 'vanish';
      if (j === end) A.visible = false;
      return j >= end;
    };
  },
  ProtoMan(s, sp, A) { // t1 0x3C (sub_80C2798 … sub_80C29FC)
    const p = s.player; A.sprite = 'protoman'; A.x = p.x; A.y = p.y;
    const steps = []; let at0 = 46; // flicker 16 + 0x1E
    const front = (x, y) => standable(s, x - 1, y) && (!at(s, x - 1, y) || (x - 1 === p.x && y === p.y));
    for (let x = A.x + 1; x <= 5; x++) for (let y = 0; y < 3; y++) { const e = at(s, x, y); if (e && e.owner !== 'player' && e.kind !== 'coil' && front(x, y)) { steps.push({ x, y, t: at0 }); at0 += 26; } }
    const end = at0 + 5;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; A.flicker = 16; }
      if (A.flicker > 0) A.flicker--;
      for (const st of steps) {
        if (j === st.t) A.anim = 'vanish';
        if (j === st.t + 3) { A.x = st.x - 1; A.y = st.y; }
        if (j === st.t + 6) { A.anim = 'swing'; A.arm = 'swordarm'; }
        if (j === st.t + 16) for (const dy of [-1, 0, 1]) { const e = at(s, st.x, st.y + dy); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true, sword: true }); }
        if (j === st.t + 26) A.arm = null;
      }
      if (j === at0) A.anim = 'vanish';
      if (j === end) A.visible = false;
      return j >= end;
    };
  },
  Roll(s, sp, A) { // t1 0x2C (sub_80C0870 … sub_80C0C48)
    const p = s.player; A.sprite = 'rollchip'; A.pal = s.timestop.name === 'Roll3' ? 1 : 0;
    let target = null; // sub_80C0C9A: free panels facing an enemy ahead, nearest column then row
    for (const e of foesOf(s)) { const x = e.x - 1, y = e.y; if (e.x <= p.x) continue; if (x < 0 || (at(s, x, y) && !(x === p.x && y === p.y))) continue; const d = [Math.abs(x - p.x), Math.abs(y - p.y)]; if (!target || d[0] < target.d[0] || (d[0] === target.d[0] && d[1] < target.d[1])) target = { x, y, d }; }
    const T = target ? { up: 31 + 5, land: 31 + 5 + 11 + 11, hit: 31 + 5 + 22 + 5 + 9, leave: 31 + 5 + 22 + 5 + 9 + 30 + 10 } : { leave: 31 };
    const heal = T.leave + 5 + 11 + 10, end = heal + 0x5A;
    return j => {
      if (j === 0) { A.visible = true; A.anim = 'idle'; A.x = p.x; A.y = p.y; A.flicker = 16; }
      if (A.flicker > 0) A.flicker--;
      if (target) {
        if (j === 31) A.anim = 'jump';
        if (j > T.up && j <= T.up + 11) A.z = Math.min(160, (j - T.up) * 15);
        if (j === T.up + 11) { A.x = target.x; A.y = target.y; }
        if (j > T.up + 11 && j <= T.land) A.z = Math.max(0, 165 - (j - T.up - 11) * 15);
        if (j === T.land + 5) A.anim = 'attack';
        for (const h of [T.hit, T.hit + 10, T.hit + 20]) if (j === h) { const e = at(s, A.x + 1, A.y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); }
        if (j === T.hit + 30) A.anim = 'idle';
      }
      if (j === T.leave) A.anim = 'jump';
      if (j > T.leave + 5 && j <= T.leave + 16) A.z = (j - T.leave - 5) * 15;
      if (j === T.leave + 16) A.visible = false;
      if (j === heal) { s.player.away = false; const h = 3 * sp.damage; p.hp = Math.min(p.maxHp, p.hp + h); s.events.push({ type: 'heal', amount: h }); s.effects.push({ kind: 'heal', x: p.x, y: p.y, t: 0 }); } // sub_80CE224
      return j >= end;
    };
  },
};
// BN5 LarkMan / WildBird dive (t3 0xBA types 5 / 6, 0x80DD738): from 2 columns behind him under the field (game row 4, 0x80DDA94)
// diagonally up at 8 / 4.8 px a frame (type 6: 12 / 7.2; table 0x80DD858); entering the third column on, a loop (0x80DDAFC): centre
// 20 px ahead at y 28, radius 31, from angle atan(−24, −20), 13.67 / 256 of a turn a frame for 0xB8 / 13 − 1 = 13 frames (type 6:
// 20.5 / 256 for 0xB8 / 20 + 0x19 = 34 frames, table 0x80DDB7C / 0x80DDB9C); then back the way it came (0x80DDA00) off the field. A
// hit on each new panel. Animation 6, then by the loop's angle (0x80DDBD4 / 0x80DDC44 tables). Panels are read by the nearest centre
// (40 px columns, 24 px rows; fitted to the CPU dive's frames)
function larkDive(s, sp, A, type) {
  const p = s.player; A.sprite = 'larkman'; A.x = p.x; A.y = p.y; sp.fx ??= [];
  const CMD = [0x40, 0x10, 0x80], T6 = type === 6, vx = T6 ? 12 : 8, vy = T6 ? -7.2 : -4.8, spd = T6 ? 0x148278 / 0x10000 : 0xDAC50 / 0x10000;
  const n = Math.floor(0xB8 / Math.floor(spd)) - (T6 ? 0 : 1) + (T6 ? 0x19 : 0), thr = T6 ? [192, 256, 320, 384, 448, 512, 576, 640, 704, 768, 832] : [192, 256, 320], seqOf = { 6: 'divebackup', 8: 'diveback', 9: 'dive', 11: 'diveup' };
  const anims = T6 ? [8, 9, 11, 6, 8, 9, 11, 6, 8, 9, 11] : [8, 9, 11];
  let step = 0, win = 0, powered = false, f = null, cell = null, x = 0, y = 0, ph = 'f', a = 0, k = 0, cx = 0, sc = 0, col = 0, ai = 0;
  return j => {
    if (j === 0) { A.visible = true; A.anim = 'appear'; }
    if (j === 11 + 0x28) A.anim = 'vanish';
    if (j === 11 + 0x28 + 11) A.visible = false;
    if (!T6 && j >= 11 + 0x28 && !powered) { const inp = sp.input || {}, held = (inp.a ? 2 : 0) | (inp.right ? 0x10 : 0) | (inp.up ? 0x40 : 0) | (inp.down ? 0x80 : 0);
      if (step && --win <= 0) step = win = 0;
      if ((held & 2) && (held & CMD[step])) { if (++step === 3) { powered = true; s.events.push({ type: 'sound', id: 0x8B, game: 'bn5' }); } else if (step === 1) win = 60; } }
    const S = 11 + 0x28 + 0x1E;
    if (j === S + 20) { sc = A.x - 2; col = sc; x = 40 * sc; y = 72; f = { key: 'larkman', seq: seqOf[6], x: sc, y: 3, fx: sc, fy: 3, z: 0, t: 0, life: 1e6 }; sp.fx.push(f); }
    if (f && f.life > 0 && j > S + 20) {
      if (ph === 'f') { x += vx; y += vy; const c = Math.round(x / 40); if (c !== col && c === sc + 3) { ph = 'l'; cx = x + 20; a = Math.atan2(-24, -20) / (2 * Math.PI) * 256 + 256; k = 0; } col = c; }
      else if (ph === 'l') { a += spd; k++; x = cx + 31 * Math.cos(a / 128 * Math.PI); y = 28 + 31 * Math.sin(a / 128 * Math.PI); while (ai < thr.length && a >= thr[ai]) f.seq = seqOf[anims[ai++]]; if (k >= n) ph = 'b'; }
      else { x -= vx; y += vy; }
      const X = Math.round(x / 40), Y = Math.round(y / 24); f.fx = x / 40; f.fy = y / 24; f.x = X; f.y = Y;
      f.shade = powered ? { add: [0, 15, 0] } : undefined; /* colour shader 0x1E0 (0x8002D34): add (0, 15, 0) */
      if (!cell || cell[0] !== X || cell[1] !== Y) { cell = [X, Y]; if (X >= 0 && X <= 5 && Y >= 0 && Y <= 2) { const e = at(s, X, Y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); } }
      if (ph === 'b' && (X < -1 || Y < -1)) f.life = 0;
    }
    return j >= S + 0x64 && (!f || f.life <= 0);
  };
}
Object.assign(NAVI_SCRIPTS, oldNaviScripts({ at, hitEnemy, foesOf, standable, sideAt, panelType, rng, isNavi: e => PLAYABLE_NAVIS.includes(e.family) })); // the BN2 / BN1 Navi chips (31 Dec 2026)
// A BN1 / BN2 chip's object (lively: it moves on during the time stop too) appears with one animation, then keeps another: intro = [next animation, frames].
function introOver(e) { if (e.intro && e.animT >= e.intro[1]) { e.anim = e.intro[0]; e.animT = 0; e.intro = null; } }
function applySpecial(s, sp) {
  const p = s.player, def = sp.def;
  if (def.kind === 'barrier') { p.barrier = def.hp; p.barrierMin = def.min || 0; p.barrierWeak = def.weakTo || null; p.barrierArt = def.art || null; p.barrierTime = def.time || 0; p.barrierWrap = def.wrap || 0; p.wrapT = 0; p.barrierRegen = def.regen ? { hp: def.hp, n: def.regen } : null; p.regenT = 0; }
  else if (def.kind === 'invis') { p.invis = def.ticks; }
  else if (def.kind === 'old') sp.stepper = oldAttack(s, { name: sp.name }, def, sp.damage, sp.element, { game: CHIP_DATA[sp.name]?.game, at, hitEnemy, foesOf, setPanel, breakPanel, crackPanel, panelType, panelAt, standable, rowTarget, REGIONS, rng, sideAt }); // BN3 special chips (type table 0x8008D00) that act inside the time stop
  else if (def.kind === 'darkinvs') { p.dark = { until: s.tick + def.ticks, move: true, table: def.table, fromFolder: def.fromFolder }; p.invuln = Math.max(p.invuln, def.ticks); p.invis = def.ticks; } // sub_802E4E4
  else if (def.kind === 'panels') for (const [x, y, t] of sp.cells) setPanel(s, x, y, t || def.type);
  else if (def.kind === 'gauge') s.gaugeMod = { rate: def.rate, t: def.ticks };
  else if (def.kind === 'hubbatch') { // sub_80E95D8
    const n = s.navi, lvl = 1 + n.attack + (s.busterUp || 0); if (lvl < 5) n.attack += 5 - lvl;
    n.speed = 4; n.charge = 4; n.custom = 8; n.floatShoes = n.airShoes = n.underShirt = true; s.chargeTime = CHARGE_TIMES[4];
  }
  else if (def.kind === 'chargeshot') s.chargeShot = { ...def.shot }; // navi stat 5 BPwrAtk
  else if (def.kind === 'bugfix') { s.bugs = {}; s.hpBug = null; } // sub_80E49C4
  else if (def.kind === 'trap') s.trap = { kind: def.trap, damage: sp.damage, name: s.timestop?.name, only: def.only }; // BN5 Anti*: one element (0x80CF590)
  else if (def.kind === 'place' && (def.ahead || def.inRow)) {
    let x = p.x + 1;
    if (def.inRow) while (x <= 5 && !(standable(s, x, p.y) && sideAt(s, x, p.y) === 'e' && !at(s, x, p.y))) x++; // sub_80E3264: the first free enemy panel ahead
    if (x <= 5 && standable(s, x, p.y) && !at(s, x, p.y)) s.enemies.push({ id: s.nextId++, kind: 'coil', family: def.obj, name: def.obj, owner: 'player', sprite: def.sprite, palette: def.pal || 0, flip: true, x, y: p.y, drawX: x, drawY: p.y, hp: def.hp, maxHp: def.hp, noHp: true, anim: def.seq, animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, life: def.life, damage: sp.damage, element: sp.element, music: def.music, play: def.play, rest: def.rest, every: def.every, status: def.status, wind: def.wind, raid: def.raid, sensor: def.sensor, anubis: def.anubis, every: def.every, otenko: def.otenko, signal: def.signal, z: def.anubis ? 160 : 0, cycle: 0 });
  }
  else if (def.apply) def.apply(s, sp);
}
// Traps (hiveBlockHappensHere_802CEF4): returns true when the hit is cleared.
function springTrap(s, damage, element, opts) {
  const tr = s.trap, p = s.player;
  const foes = () => s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil');
  if ((tr.kind === 'damage' || tr.kind === 'bodyguard') && damage >= 10) {
    s.trap = null; s.events.push({ type: 'trap', chip: tr.name });
    s.effects.push({ kind: 'puff', x: p.x, y: p.y, t: 0 }); p.invuln = Math.max(p.invuln, 40); // MegaMan hides (effect 2, the log)
    if (tr.kind === 'damage') { const t = s.attacker?.hp > 0 && s.attacker.owner !== 'player' ? s.attacker : foes()[0]; s.hazards.push({ kind: 'shuriken', owner: 'player', at: s.tick + 3, targets: t ? [t.id] : [], every: 0, damage: tr.damage }); }
    else s.hazards.push({ kind: 'shuriken', owner: 'player', at: s.tick + 3 + 20, cycle: 0, left: 10, every: 20, damage: tr.damage }); // t4 0x6E: 10 shurikens, 0x14 apart
    return true;
  }
  if (tr.kind === 'sword' && opts.sword) {
    s.trap = null; s.events.push({ type: 'trap', chip: tr.name }); p.invuln = Math.max(p.invuln, 3 * 22 + 10);
    for (let k = 0; k < 3; k++) s.hazards.push({ kind: 'widewave', owner: 'player', fx: p.x + 1, x: p.x + 1, y: p.y, speed: 8 / 40, damage: tr.damage, element: 'none', start: s.tick + 12 + 22 * k, hit: [], sprite: 'swordwavefx' });
    return true;
  }
  return false;
}
// ElemTrap (t3 0x4D, sub_80CDFA4): an invisible catcher on every panel (region 0x80, target type 0x18) that records the
// enemy attacks touching any panel; the first Fire / Aqua / Elec / Wood one (sub_80CE034) springs it. The hit on MegaMan,
// if any, still lands. Called for every enemy attack aimed at panels, whether MegaMan stands there or not.
// An enemy attack on a panel holding MegaMan's placed objects that every hit affects: RedFrut's apple (the enemy side's
// reward, 0x80D82BA: a random enemy) and BoyBomb (pushed toward MegaMan, 0x8017A78).
function objectsHitAt(s, cells, damage, opts = {}) {
  fieldObjectsHitAt(s, cells, damage);
  for (const o of s.enemies) if (o.hp > 0 && o.owner === 'player' && cells.some(([x, y]) => x === o.x && y === o.y)) {
    if (o.family === 'FireRatn' && (opts.element ?? s.attacker?.element) === 'fire') { o.lit = true; continue; }
    if (o.family === 'TreeSeed') { if ((opts.element ?? s.attacker?.element) === 'aqua') o.watered = true; else { o.hp = 0; s.effects.push({ kind: 'puff', x: o.x, y: o.y, t: 0 }); } continue; } // 0x80AA2DC: aqua damage (+0x1A) waters it; other hits it takes (flags 0x3E000040) break it
    if (o.family === 'ElemBall') { o.power = Math.min(999, (o.power || 0) + damage); continue; } // an enemy's hit feeds the BN2 ball too // an enemy's fire sets the BN3 FireRatn running too
    if (o.family === 'Apple') { o.hp = 0; s.effects.push({ kind: 'blast', x: o.x, y: o.y, t: 0 });
      const foes = s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil').slice(0, 4), e = foes[Math.floor(rng(s) * foes.length)];
      if (e && o.fruit === 0) { e.hp = Math.min(e.maxHp, e.hp + 300); s.effects.push({ kind: 'heal', x: e.x, y: e.y, t: 0 }); }
      else if (e && o.fruit === 1) e.fruitInv = 0x1A4; // RedFrut3's Full Synchro needs a player Navi (0x80D813C)
    } else if (o.family === 'BoyBomb') { o.hp = Math.max(0, o.hp - (damage || 0)); if (o.hp) startSlide(s, o, -1); else s.effects.push({ kind: 'blast', x: o.x, y: o.y, t: 0 }); }
  }
}
// Player-side field objects kept as hazards (BN4 MetalGear 50 HP, PropBom 10 HP): an enemy attack on their panel takes HP
// (h.fieldObj = { hp, x, y }); at 0 they break.
function fieldObjectsHitAt(s, cells, damage) {
  for (const h of s.hazards) { const o = h.fieldObj; if (o && o.hp > 0 && cells.some(([x, y]) => x === o.x && y === o.y)) { o.hp = Math.max(0, o.hp - (damage || 0)); if (!o.hp) s.effects.push({ kind: 'blast', x: o.x, y: o.y, t: 0 }); } }
}
function guardianHitAt(s, cells) { // an enemy attack on the Guardian's panel: it strikes MegaMan
  for (const o of s.enemies) if (o.family === 'Guardian' && o.hp > 0 && cells.some(([x, y]) => x === o.x && y === o.y)) guardianStrikes(s, o, 'player');
}
export function elemTrapSees(s, opts = {}) {
  const tr = s.trap, element = (typeof opts === 'object' ? opts.element : undefined) ?? s.attacker?.element;
  if (tr?.kind !== 'element' || !['fire', 'aqua', 'elec', 'wood'].includes(element) || (tr.only && tr.only !== element)) return;
  s.trap = null; s.events.push({ type: 'trap', chip: tr.name });
  for (const e of s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil')) { hitEnemy(s, e, tr.damage, { element, chip: true }); s.effects.push({ kind: 'blast', x: e.x, y: e.y, t: 0 }); }
}
// A panel an enemy-side object stands on (ToadMan's lily pads, t3 0x7B): area steals leave it, as they leave a panel with a
// body on it (owner report, 7 Dec 2026: an AreaGrab under a pad left ToadMan stranded on MegaMan's side).
const panelHeld = (s, x, y) => s.hazards.some(h => h.panelObject && h.panelObject[0] === x && h.panelObject[1] === y);
function startGrab(s, def, damage, element) {
  const p = s.player;
  let cells = [];
  if (def.column) {
    let x = p.x; while (x <= 5 && [0, 1, 2].every(y => sideAt(s, x, y) === 'p')) x++;
    if (x <= 5) cells = [0, 1, 2].map(y => [x, y]);
  } else {
    let x = p.x; while (x <= 5 && sideAt(s, x, p.y) === 'p') x++;
    if (x <= 5) cells = [[x, p.y]];
  }
  s.timestop = { name: p.chip.name, t: 0, start: GRAB.dim.value + GRAB.name.value, cells, damage, element, beams: [] };
}
function stepTimestop(s, input = {}) {
  const ts = s.timestop, t = ++ts.t, fall = GRAB.beamFall.value;
  if (ts.special?.cursor) { stepCursor(s, ts, t, input); s.effects = s.effects.filter(f => ++f.t < Math.max(24, f.life || 0)); if (t >= ts.end) s.timestop = null; return; }
  if (ts.special) { // a special chip: its step runs inside the freeze (panel chips: blink, then set at the end of `hold`)
    const sp = ts.special;
    if (sp.def.kind === 'panels') { if (t === ts.start + sp.def.hold) applySpecial(s, sp); }
    else if (sp.def.kind === 'snake') stepSnakes(s, ts, sp, t);
    else if (sp.def.kind === 'navichip') stepNaviChip(s, ts, sp, t, input);
    else if (sp.def.kind === 'metrknuk' && t >= ts.start) { // t4 0x76: a fist every 7 frames, each lands 7 later
      const k = t - ts.start; sp.fists ??= []; sp.done ??= 0;
      if (k % sp.def.every === 0 && sp.done < sp.def.punches) {
        const enemyPanels = [0, 1, 2, 3, 4, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => sideAt(s, x, y) === 'e' && standable(s, x, y));
        const foes = s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil');
        let pool;
        if (!sp.done) pool = foes.length ? foes.map(e => [e.x, e.y]) : enemyPanels; // sub_80E8C44
        else {
          const near = new Set(); for (const e of foes) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) near.add((e.x + dx) * 3 + e.y + dy);
          pool = enemyPanels.filter(([x, y]) => (!foes.length || near.has(x * 3 + y)) && !(sp.last && sp.last[0] === x && sp.last[1] === y));
        }
        const pick = pool.length ? pool[Math.floor(rng(s) * pool.length)] : null;
        if (pick) { sp.last = pick; sp.fists.push({ x: pick[0], y: pick[1], born: t, land: t + 7 }); }
        sp.done++;
      }
      for (const f of sp.fists) if (t === f.land) {
        const e = at(s, f.x, f.y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true });
        crackPanel(s, f.x, f.y); if (standable(s, f.x, f.y)) s.effects.push({ kind: 'shake', t: 0, life: 5 });
      }
      sp.fists = sp.fists.filter(f => t < f.land + 7);
    }
    else if (sp.def.kind === 'colorpoint' && t >= ts.start) { // t4 0x51: 0x13, rise to 16 at 4 a frame, 0x10, then fly at MegaMan (+0x4000 a frame)
      const P = CHIP_DATA[ts.name]?.params || [0, 10], p = s.player;
      for (const q of sp.order) {
        if (q.done) continue; q.t++;
        if (q.t <= 0x13) continue;
        if (q.z < 16) { q.z = Math.min(16, q.z + 4); q.waitT = 0; continue; }
        if ((q.waitT = (q.waitT || 0) + 1) <= 0x11) continue;
        const tx = p.x * 40, ty = p.y * 24, d = Math.hypot(tx - q.fx, ty - q.fy); q.v += 0.25;
        if (d <= q.v) { q.done = true; const c = s.queue[0]; if (c && ((CHIP_DATA[c.name]?.flags || 0) & 2)) c.bonus = (c.bonus || 0) + P[1]; continue; }
        q.fx += (tx - q.fx) / d * q.v; q.fy += (ty - q.fy) / d * q.v;
      }
      if (sp.order.every(q => q.done) && ts.end > t + GRAB.dim.value) ts.end = t + GRAB.dim.value;
    }
    else if (sp.def.kind === 'sumnblk' && sp.order[1]) { // the slash: column in front of it, rows ±1
      const slashAt = ts.start + 0x18 + 35 + 0x1E + 2 + 41 + 0xA;
      if (t === slashAt) { const [x, y] = sp.order[1]; for (const dy of [-1, 0, 1]) { const e = at(s, x + 1, y + dy); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); } s.effects.push({ kind: 'slash', area: 'wide', x: x + 2, y, t: 0 }); }
    }
    else if (sp.def.kind === 'metagel' && t >= ts.start) { // t3 0x45: lands 32 frames after its drop, hits, takes the panel
      const k = t - ts.start;
      for (const q of sp.order) if (k === q.at + sp.def.fall) {
        const e = at(s, q.x, q.y), mm = s.player.x === q.x && s.player.y === q.y;
        if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true });
        s.effects.push({ kind: 'grabland', x: q.x, y: q.y, t: 0 });
        const c = s.panels[q.y][q.x]; if (!e && !mm && !panelHeld(s, q.x, q.y) && c.side === 'e' && sideAt(s, q.x - 1, q.y) === 'p') { c.side = 'p'; c.stolenT = GRAB.returnTicks.value; s.events.push({ type: 'grab', x: q.x, y: q.y }); }
      }
    }
    else if (sp.def.kind === 'blinder' && t === ts.start + sp.def.wait) { // the flash: status 0x30 on everyone on the enemy side
      s.effects.push({ kind: 'flash', t: 0 });
      for (const e of s.enemies) if (e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil' && sideAt(s, e.x, e.y) === 'e') { hitEnemy(s, e, 0, { chip: true, hitFlags: 0 }); e.blind = Math.max(e.blind || 0, STATUS_FRAMES[sp.def.status]); }
    }
    else if (sp.def.kind === 'nrthwind' && t === ts.start) { for (const e of s.enemies) { if (e.barrier) e.barrier = 0; if (e.aura) e.aura = 0; if (e.auraMin) e.auraMin = 0; } s.events.push({ type: 'wind' }); }
    else if (sp.def.kind === 'jealousy') { // 0x80E45CC: 0x1A050601 on each enemy body; it stops at a wave that hits nobody
      const k = t - ts.start; if (sp.order.includes(k) && !sp.stopped) { let hit = 0; for (const e of s.enemies) if (e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil' && sideAt(s, e.x, e.y) === 'e') { hitEnemy(s, e, sp.damage, { chip: true }); hit++; } if (!hit) sp.stopped = true; }
    }
    else if (sp.def.kind === 'blakwing') { // a wing drops down its column at 0x19999 (1.6 px) a frame, a panel every 15 frames, and goes at the first body it touches
      const k = t - ts.start;
      for (const q of sp.order) if (k === q.at) sp.wings.push({ x: q.x, fy: -1, t: 0 });
      for (const w of sp.wings) {
        if (w.gone) continue; w.t++; w.fy = -1 + w.t * 1.6 / 24;
        const y = Math.round(w.fy);
        if (y >= 0 && y <= 2) { const e = at(s, w.x, y); if (e && e.owner !== 'player') { hitEnemy(s, e, sp.damage, { chip: true }); w.gone = true; } }
        if (w.t % 15 === 0 && w.fy > 2.5) w.gone = true;
      }
    }
    else if (sp.def.kind === 'omegarkt') {
      const k = t - ts.start, h = sp.order[0], boom = (cells, region) => { s.effects.push({ kind: 'shake', t: 0 }); for (const [x, y] of cells) { if (x < 0 || x > 5 || y < 0 || y > 2) continue; s.effects.push({ kind: 'blast', x, y, t: 0 }); } for (const [x, y] of region) { const e = x >= 0 && x <= 5 && y >= 0 && y <= 2 ? at(s, x, y) : null; if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { chip: true }); } };
      sp.rocketPx = k > 0xA && k < h.k ? gamePx(0) + 4 * (k - 0xA) : k <= 0xA ? gamePx(0) : null;
      if (!h.miss && k === h.k) { const c = REGIONS[0xF].map(([dx, dy]) => [h.x + dx, 1 + dy]); boom(c, c); }
      if (h.miss && k === h.k + 2) { const c = [0, 1, 2].map(y => [5, y]); boom(c, c); }
      if (h.miss && k === h.k + 5) { const c = [0, 1, 2].map(y => [4, y]); boom(c, c); }
    }
    else if (sp.def.kind === 'holydrem') { // t3 0x83 (0x80D6A60): 10 frames at the arm, then 5 px a frame down the row; gone at the first body
      const k = t - ts.start, p = s.player;
      if (k === 0) setAnim(p, 's0e');
      for (const q of sp.order) if (k === q.at) { if (q.holy) { setPanel(s, q.holy[0], q.holy[1], 'normal'); s.effects.push({ kind: 'puff', x: q.holy[0], y: q.holy[1], t: 0 }); } sp.shots.push({ px: gamePx(p.x) + 16, y: p.y, t: 0 }); }
      for (const h of sp.shots) {
        if (h.gone) continue; h.t++; if (h.t > 10) h.px += 5;
        const x = pxPanel(h.px), e = x >= 0 && x <= 5 ? at(s, x, h.y) : null;
        if (e && e.owner !== 'player') { hitEnemy(s, e, sp.damage, { chip: true }); h.gone = true; }
        if (h.px + 0xA0 >= 0x140) h.gone = true;
      }
      if (t === ts.end - 1) setAnim(p, 'idle');
    }
    else if (sp.def.kind === 'bugcharg') { // t3 0xB type 1 (0x80C5D0C): from the panel ahead, 10 px a frame, up to 8 panels; gone at the first body
      const k = t - ts.start, p = s.player;
      if (k === 0) setAnim(p, 's0a');
      if (sp.order.includes(k)) sp.shots.push({ px: gamePx(p.x + 1), y: p.y, t: 0 });
      for (const h of sp.shots) {
        if (h.gone) continue; const x = pxPanel(h.px), e = x >= 0 && x <= 5 ? at(s, x, h.y) : null;
        if (e && e.owner !== 'player') { hitEnemy(s, e, sp.damage, { chip: true }); h.gone = true; continue; }
        h.px += 10; h.t++; if (pxPanel(h.px) > 5) h.gone = true;
      }
      if (t === ts.end - 1) setAnim(p, 'idle');
    }
    else if (sp.def.kind === 'phoenix') { // t3 0xC5 (0x80DF490, sprite 0x0C/0x31): 8 frames to its panel, then it hits there (fire)
      const k = t - ts.start, p = s.player;
      for (const q of sp.order) if (k === q.at + 9 && q.x >= 0 && q.x <= 5) { const e = at(s, q.x, q.y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); s.effects.push({ kind: 'blast', x: q.x, y: q.y, t: 0 }); }
      if (k === sp.heal) { const h = Math.min(p.maxHp - p.hp, Math.floor((p.maxHp * 3 + 9) / 10)); if (h > 0) { p.hp += h; s.events.push({ type: 'heal', amount: h }); s.effects.push({ kind: 'heal', x: p.x, y: p.y, t: 0 }); } } // 0x80BFCEA: (max HP × 3 + 9) / 10
    }
    else if (sp.def.kind === 'poltrgst') {
      const k = t - ts.start;
      for (const q of sp.order) {
        if (k === 0) q.obj.thrown = true;
        if (!q.done) { const o = q.obj, f = k < q.go ? 0 : (k - q.go) / q.fly; o.z = k < 0x20 ? 2 * k : 64 * (1 - f); o.drawX = q.x0 + (q.tx - q.x0) * f + (k >= 0x20 && k < q.go ? (rng(s) - 0.5) * 0.08 : 0); o.drawY = q.y0 + (q.ty - q.y0) * f; } // AddRandomVarianceToTwoCoords while it waits
        if (k === q.hit) {
          const e = at(s, q.tx, q.ty); if (e && e.owner !== 'player' && e.kind !== 'coil') hitEnemy(s, e, sp.damage, { chip: true });
          s.effects.push({ kind: 'rockbreak', x: q.tx, y: q.ty, t: 0 }); q.obj.hp = 0; q.done = true;
        }
      }
      if (k === 0 || sp.order.some(q => q.done && s.enemies.includes(q.obj))) s.enemies = s.enemies.filter(e => !(e.kind === 'coil' && e.hp <= 0 && e.thrown));
    }
    else if (sp.def.kind === 'rainyday' && sp.order.length) { // BN5 t3 0x97: rains on its panel; each of MegaMan's sea panels, drained, adds a hit
      const k = t - ts.start - 0x1B, [tx, ty] = sp.order[0];
      if (k >= 0 && k % 0xA === 0 && k / 0xA < sp.order.length) {
        const sea = k ? sp.order[k / 0xA] : null;
        if (sea) { setPanel(s, sea[0], sea[1], 'normal'); s.effects.push({ kind: 'splash', x: sea[0], y: sea[1], t: 0 }); }
        const e = at(s, tx, ty); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true });
      }
    }
    else if (sp.def.kind === 'lifesync') { if (sp.order.length && t === ts.start + 0x14 + 0x3C) { const [tgt, ...others] = sp.order; for (const e of others) e.hp = Math.min(e.maxHp ?? tgt.hp, tgt.hp) || tgt.hp; } }
    else if (sp.def.kind === 'blizzard') { if (t === ts.start + 0x22) s.hazards.push({ kind: 'snowball', owner: 'player', fx: s.player.x * 40 + 10, y: s.player.y, x: s.player.x, damage: sp.damage, base: sp.damage, element: sp.element, size: 0 }); }
    else if (sp.def.kind === 'numberball') { // a ball every 0x12 frames from 0x14; each rolls after 0xE + 0xA
      const k = t - ts.start;
      if (k >= 0x14 && (k - 0x14) % 0x12 === 0 && (k - 0x14) / 0x12 < 4) s.hazards.push({ kind: 'numball', owner: 'player', x: s.player.x + 1, y: s.player.y, fx: (s.player.x + 1) * 40, roll: 0xE + 0xA, damage: sp.damage, element: sp.element, t: 0 });
      s.hazards = s.hazards.filter(h => h.kind !== 'numball' || stepNumberBall(s, h));
    }
    else if (sp.def.kind === 'curse') { // t4 0x4E: marks 0x3C, then each enemy takes the doll's damage (sub_80E621C)
      if (t === ts.start + 0x3C + 10) for (const e of s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil')) hitEnemy(s, e, sp.damage, { chip: true });
    }
    else if (sp.def.kind === 'guardianstrike') { // sub_80D4E64: region 0x85 / 0x84, shake 0x3C
      if (t === ts.start) {
        if (sp.def.target === 'player') hitPlayer(s, sp.damage, { element: sp.element });
        else for (const e of s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil')) { hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); s.effects.push({ kind: 'blast', x: e.x, y: e.y, t: 0 }); }
        s.effects.push({ kind: 'shake', t: 0 });
      }
      if (t === ts.end - 1) { sp.def.obj.hp = 0; s.effects.push({ kind: 'puff', x: sp.def.obj.x, y: sp.def.obj.y, t: 0 }); }
    }
    else if (sp.def.kind === 'grabback') { const k = t - ts.start; if (k > 0 && k % 0x1E === 0 && k / 0x1E <= sp.order.length) for (const e of s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil')) { hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); s.effects.push({ kind: 'grabland', x: e.x, y: e.y, t: 0 }); } }
    else if (sp.def.kind === 'meteors') { // a meteor every 0xA frames from start + 2; each lands 0x1E + 0x10 later
      const k = t - ts.start - 2 - 46;
      if (sp.order.length && k >= 0 && k % 10 === 0 && k / 10 < 30) {
        const [x, y] = sp.order[(k / 10) % sp.order.length];
        if (standable(s, x, y)) { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); s.effects.push({ kind: 'blast', x, y, t: 0 }, { kind: 'shake', t: 0 }); }
      }
    }
    else if (sp.def.kind === 'mine') { if (t === ts.start + sp.def.hold && sp.order.length) { const [x, y] = sp.order[59 % sp.order.length]; s.hazards.push({ kind: 'chipmine', owner: 'player', x, y, damage: sp.damage, element: sp.element }); } }
    else if (sp.def.kind === 'geddon') { const k = (t - ts.start) / 8 - 1; if (Number.isInteger(k) && k >= 0 && sp.order[k]) { const [x, y] = sp.order[k]; const P = sp.def.panel; if (P === 'crack') crackPanel(s, x, y); else if (P === 'poison') setPanel(s, x, y, 'poison'); else breakPanel(s, x, y); s.effects.push({ kind: 'puff', x, y, t: 0 }); } } // BN5 Geddon1–3: 0x80E27A8 crack / break / poison
    else if (t === ts.start) applySpecial(s, sp);
    else if (sp.stepper && t > ts.start) { if (sp.stepper(t - ts.start) === false) ts.end = Math.min(ts.end, t + GRAB.dim.value); } // a BN3 special chip that plays out inside the stop (returns false when done)
    s.effects = s.effects.filter(f => ++f.t < Math.max(24, f.life || 0));
    if (t >= ts.end) { s.timestop = null; for (const [e, d] of sp.pend || []) if (e.hp > 0) hitEnemy(s, e, d.damage, { element: d.element, chip: true }); } // BN1's Navi chips: all their damage as the freeze ends
    return;
  }
  if (t === ts.start) ts.beams = ts.cells.map(([x, y]) => ({ x, y, z: 1 }));
  if (t === ts.start + fall) for (const b of ts.beams) {
    const e = at(s, b.x, b.y), mm = s.player.x === b.x && s.player.y === b.y;
    if (e) hitEnemy(s, e, ts.damage, { element: ts.element });
    s.effects.push({ kind: 'grabland', x: b.x, y: b.y, t: 0 });
    const c = s.panels[b.y][b.x];
    if (!e && !mm && !panelHeld(s, b.x, b.y) && c.side === 'e' && sideAt(s, b.x - 1, b.y) === 'p') { c.side = 'p'; c.stolenT = GRAB.returnTicks.value; s.events.push({ type: 'grab', x: b.x, y: b.y }); }
  }
  if (t >= ts.start) for (const b of ts.beams) b.z = Math.max(0, 1 - (t - ts.start) / fall);
  s.effects = s.effects.filter(f => ++f.t < Math.max(24, f.life || 0));
  if (t >= ts.start + fall + GRAB.hold.value + GRAB.dim.value) s.timestop = null;
}
// NumbrBl's ball (t3 0x91): shows, waits, then rolls 3 px a frame and bursts on the first thing it touches.
function stepNumberBall(s, h) {
  if (++h.t <= h.roll) return true;
  h.fx += 3; h.x = Math.round(h.fx / 40);
  if (h.x > 5) return false;
  const e = at(s, h.x, h.y);
  if (e) { hitEnemy(s, e, h.damage, { element: h.element, chip: true }); s.effects.push({ kind: 'hit', x: h.x, y: h.y, t: 0, damage: 0, jx: 0, jy: 0 }); return false; }
  return true;
}
// Snake (t3 0x72 / 0x73): one snake per hole, flying 16 px a frame at the nearest enemy (row first, then column).
function snakeTarget(s, hx, hy) { // sub_80D2D40
  let best = null;
  for (let x = hx + 1; x <= 5; x++) for (let y = 0; y < 3; y++) {
    const e = at(s, x, y); if (!e || e.owner === 'player') continue;
    if (!best) { best = [x, y]; continue; }
    const dr = Math.abs(y - hy) - Math.abs(best[1] - hy), dc = Math.abs(x - hx) - Math.abs(best[0] - hx);
    if (dr < 0 || (dr === 0 && (dc < 0 || (dc === 0 && x <= best[0])))) best = [x, y];
  }
  return best;
}
function stepSnakes(s, ts, sp, t) {
  const k = t - ts.start; if (k < 0) return;
  sp.snakes ??= []; sp.next ??= 1; sp.i ??= 0;
  if (sp.i < sp.order.length && --sp.next === 0) {
    const [hx, hy] = sp.order[sp.i++];
    sp.snakes.push({ hx, hy, x: hx * 40, y: hy * 24, z: 0, t: 0, target: snakeTarget(s, hx, hy) });
    sp.next = sp.i < sp.order.length && sp.order[sp.i][0] === hx ? 8 : 0x18;
  }
  for (const n of sp.snakes) {
    n.t++;
    if (n.z < 10) { n.z += 2; continue; }                // rise
    if (n.t <= 5 + 0x14) continue;                       // wait
    if (n.t <= 5 + 0x14 + 9) { n.anim = 'bite'; continue; } // bite (animation 1: 2 + 6 + 1 frames)
    const [tx, ty] = n.target ? [n.target[0] * 40, n.target[1] * 24] : [n.x + 1000, n.y];
    const d = Math.hypot(tx - n.x, ty - n.y), v = Math.min(16, d);
    if (d > 0) { n.x += (tx - n.x) / d * v; n.y += (ty - n.y) / d * v; }
    const px = Math.round(n.x / 40), py = Math.round(n.y / 24);
    if (n.target && px === n.target[0] && py === n.target[1]) { const e = at(s, px, py); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); n.done = true; }
    if (px > 5) n.done = true;
  }
  sp.snakes = sp.snakes.filter(n => !n.done);
  if (sp.i >= sp.order.length && !sp.snakes.length && ts.end > ts.start + k + 0x28 + GRAB.dim.value) ts.end = ts.start + k + 0x28 + GRAB.dim.value;
}
// CircGun (t3 0x89): the cursor bounces round the enemy area; armed, it marks the next 4 panels it leaves (t3 0x8A).
function stepCircGun(s, ts, sp, c, k, input) {
  const P = sp.def.params || CHIP_DATA.CircGun?.params || [2, 4], w = P[0]; // params[0]: frames a step − 1, params[1]: marks (DarkCirc 2, 7)
  if (c.left === null && (input.b || --c.life < 0)) c.left = P[1];
  if (c.left !== 0 && --c.wait < 0) {
    const ox = c.x, oy = c.y;
    if (c.phase === 0) { const y = c.y + c.vy; if (y >= 0 && y <= 2) { c.y = y; c.wait = w; } else { c.vy = -c.vy; c.phase = 1; c.wait = 0; } } // sub_80D6694
    else { const x = c.x + c.vx; if (x >= 0 && x <= 5 && [0, 1, 2].some(y => sideAt(s, x, y) === 'e')) { c.x = x; c.wait = w; } else { c.vx = -c.vx; c.phase = 0; c.wait = 0; } } // sub_80D66E2
    if ((c.x !== ox || c.y !== oy) && c.left > 0) { c.shots.push({ x: ox, y: oy, at: k + 0x14 + 4 * w }); c.left--; }
  }
  for (const m of c.shots) if (k === m.at) { // sub_80D688C
    if (standable(s, m.x, m.y)) { const e = at(s, m.x, m.y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true }); s.effects.push({ kind: 'blast', x: m.x, y: m.y, t: 0 }); }
    m.done = true;
  }
  c.shots = c.shots.filter(m => !m.done);
  if (c.left === 0 && !c.shots.length && !c.endAt) { c.endAt = k + 0x1E; ts.end = ts.start + c.endAt + GRAB.dim.value; }
}
// Roads (types 9–12): byte_800E538 directions; enemies slide 1 panel (4 frames), pause 5, go again.
const ROAD = { 'road-up': [0, -1], 'road-down': [0, 1], 'road-left': [-1, 0], 'road-right': [1, 0] };
function stepRoads(s) {
  for (const e of s.enemies) {
    if (e.hp <= 0 || e.airborne || e.kind === 'coil' || e.cells || e.racing || e.owner === 'player') continue;
    if (e.roadT > 0) { e.roadT--; const k = 1 - e.roadT / 4; e.drawX = e.roadFrom[0] + (e.x - e.roadFrom[0]) * k; e.drawY = e.roadFrom[1] + (e.y - e.roadFrom[1]) * k; if (!e.roadT) { e.drawX = e.x; e.drawY = e.y; e.roadWait = PANELS.roadPause.value; } continue; }
    if (e.roadWait > 0) { e.roadWait--; continue; }
    const d = ROAD[panelType(s, e.x, e.y)]; if (!d) continue;
    const x = e.x + d[0], y = e.y + d[1];
    if (x < 0 || x > 5 || y < 0 || y > 2 || sideAt(s, x, y) !== sideAt(s, e.x, e.y) || !standable(s, x, y) || at(s, x, y) || (s.player.x === x && s.player.y === y)) continue;
    e.roadFrom = [e.x, e.y]; e.x = x; e.y = y; e.roadT = 4;
  }
}
// Cursor chips (BurnSqr t1 0x13, Magnum t1 0x14): the cursor steps on its own until the chip button or 0x12C frames.
export function cursorCells(c, kind) {
  if (kind === 'square') return [[c.x, c.y], [c.x + 1, c.y], [c.x + 1, c.y + 1], [c.x, c.y + 1]];
  return (c.fired ?? c.phase) === 0 ? [[c.x, c.y - 1], [c.x, c.y], [c.x, c.y + 1]] : [[c.x - 1, c.y], [c.x, c.y], [c.x + 1, c.y]]; // region 4 / 0x1D
}
function stepCursor(s, ts, t, input) {
  const sp = ts.special, c = sp.cursor, def = sp.def, k = t - ts.start;
  if (k < 0) return;
  if (def.cursor === 'circgun') return stepCircGun(s, ts, sp, c, k, input);
  if (c.fireAt === undefined) {
    if (k > 0 && k % def.every === 0) {
      if (def.cursor === 'square') { // ho_80BB170: y = row 2; x 5 → 1; y = row 1; x 1 → 5 (game)
        if (c.phase === 0) { c.y = 1; c.phase = 1; }
        else if (c.phase === 1) { if (--c.x === 0) c.phase = 2; }
        else if (c.phase === 2) { c.y = 0; c.phase = 3; }
        else if (++c.x === 4) c.phase = 0;
      } else { // sub_80BB4CE
        if (c.phase === 0) { if (c.x === 5) { c.x = 4; c.y = 0; c.phase = 1; } else c.x++; }
        else if (c.y >= 2) { c.x = c.front; c.y = 1; c.phase = 0; } else c.y++;
      }
    }
    if (input.b || k >= 0x12C) { c.fireAt = k + 16; c.fired = c.phase === 0 || def.cursor === 'square' ? 0 : 1; }
    return;
  }
  if (k === c.fireAt) {
    for (const [x, y] of cursorCells(c, def.cursor)) {
      if (x < 0 || x > 5 || y < 0 || y > 2) continue;
      if (def.cursor === 'square' && !standable(s, x, y)) continue; // sub_80BB228: solid panels only
      const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, sp.damage, { element: sp.element, chip: true });
      s.effects.push({ kind: 'blast', x, y, t: 0 });
      if (def.cursor === 'magnum') breakPanel(s, x, y); // object_breakPanel: cracked where someone stands
    }
    if (def.cursor === 'magnum') s.effects.push({ kind: 'shake', t: 0 });
    ts.end = ts.start + c.fireAt + 0x3C + GRAB.dim.value;
  }
}
// Stolen panels go back by column (sub_800C746): each area is walked from its front column to its back edge (lists from
// sub_800C67C); a column counts once its 0x708-frame timer has run out and every changed panel in it is free (no object,
// flag mask 0x0F880080); a column that is changed but not ready or not free restarts the run, and the columns left in
// the run at the end go back together, blinking for 0x5A frames (sub_800C81E).
function stepArea(s) {
  for (const row of s.panels) for (const c of row) if (c.blinkT > 0) c.blinkT--;
  for (const [start, step, side] of [[3, 1, 'e'], [2, -1, 'p']]) {
    let run = [];
    for (let k = 0, x = start; k < 3; k++, x += step) {
      const changed = [0, 1, 2].filter(y => s.panels[y][x].side !== side);
      if (!changed.length) continue;
      for (const y of changed) { const c = s.panels[y][x]; if (c.stolenT > 1) c.stolenT--; }
      const ready = changed.every(y => s.panels[y][x].stolenT === 1);
      const free = changed.every(y => !(s.player.x === x && s.player.y === y) && !at(s, x, y));
      if (ready && free) run.push([x, changed]); else run = [];
    }
    for (const [x, rows] of run) for (const y of rows) {
      const c = s.panels[y][x]; c.side = side; c.stolenT = 0; c.blinkT = 0x5A; s.events.push({ type: 'areaReturn', x, y });
    }
  }
}

// ---------- player ----------
const MOVE_BOOST = 3; // frames to vanish, and again to appear, with the movement boost (app-made, owner 29 Dec 2026: 3 + 3; the game's step is 4 + 4)
function stepPlayer(s, input) {
  if (s.player.chipFlag && s.player.state !== 'chip' && s.player.state !== 'lockjump') s.player.chipFlag = false; // AIData +0x4C flag 0x40 ("using a chip"): cleared on re-entering the control state (BN4 0x80EEB96) or by a flinch (0x7F, 0x8010982)
  const p = s.player;
  p.animT++; p.stateT++;
  if (p.animPlan) { if (p.state !== 'chip') p.animPlan = null; else for (const [k, a] of p.animPlan) if (k === p.stateT) setAnim(p, a); } // a Beast attack's animation changes
  if (p.invuln > 0) p.invuln--;
  if (p.invis > 0) p.invis--;
  if (p.ironT > 0) p.ironT--; // BN1 IronBody's 0x708 frames (0x8057120)
  if (p.zpa?.t > 0) p.zpa.t--; // a BN1 Z- / O- PA's 300 / 600 frames (stats +0x1A)
  if (p.stoneT > 0 && --p.stoneT === 0) s.events.push({ type: 'sound', id: 0x92, game: 'bn2' }); // BN2 StoneBod wears off (0x8085FE0)
  if (p.shadowT > 0) p.shadowT--; // BN3 Shadow (special chip type 27): only sword hits land
  if (p.moleT > 0 && --p.moleT === 0) s.events.push({ type: 'sound', id: 0x92, game: 'bn3' }); // BN3 Mole (type 3): 0x80B53D8 counts it down
  if (p.chipLockout > 0) p.chipLockout--; // sub_80107D4 (not during a time freeze)
  if (p.barrierTime > 0 && --p.barrierTime === 0) p.barrier = 0;        // LifeAur runs out (Unk_1a_1b)
  if (p.barrier === 0) p.barrierArt = null;
  if (p.barrierWrap && p.barrier === 0 && ++p.wrapT >= p.barrierWrap) p.barrier = 1; // BblWrap grows back (sub_801A802)
  if (p.barrierRegen && p.barrier === 0 && ++p.regenT >= p.barrierRegen.n) { p.barrier = p.barrierRegen.hp; p.regenT = 0; } // BN4 BlakBarr (barrier kind 4, 0x8012E44): 0xB4 frames after it breaks, 150 again
  if (p.blind > 0) p.blind--;
  if (p.guardHitT > 0) p.guardHitT--;
  if (panelType(s, p.x, p.y) === 'lava' && p.state !== 'move' && p.state !== 'vanish' && !s.navi?.floatShoes && p.hp > 0) { // BN4 lava (type 8, 0x8013128)
    if (s.form?.name === 'FireSoul') { const h = PANELS.lavaBurn.value; p.hp = Math.min(p.maxHp, p.hp + h); setPanel(s, p.x, p.y, 'normal'); s.events.push({ type: 'heal', amount: h }); s.effects.push({ kind: 'heal', x: p.x, y: p.y, t: 0 }); } // FireSoul (stat 0x24 = 5): heals 50 instead
    else if (!(p.invuln > 0)) { setPanel(s, p.x, p.y, 'normal'); hitPlayer(s, PANELS.lavaBurn.value, { element: 'fire' }); } // 50 fire (doubled by a weakness), flinch and flash; the panel goes back to normal
  }
  if (s.styleBug?.drain && p.hp > 1 && s.phase === 'battle' && s.tick % s.styleBug.drain === 0) p.hp--; // Bug Style: 1 HP every 32 frames (abilities 0x11 / 0x16, 0x80B4D86)
  if (s.hpBug && p.hp > 1 && s.phase === 'battle') { // HP bug: 1 HP every byte_80102A4[level] frames, never below 1 (sub_8010230)
    const N = BUGS.hpDrainFrames.value[s.hpBug.level];
    if (N && ++s.hpBug.t >= N) { s.hpBug.t = 0; p.hp--; }
  }
  if (p.confused > 0) p.confused--;
  stepEmotion(s);
  if (p.bubble > 0) { // Bubbled: can't act until it wears off or a hit lands; mashing shortens it
    const keys = (input.a ? 'a' : '') + (input.b ? 'b' : '') + (input.dir || '');
    if (keys && keys !== p.trapKeys) p.bubble--;
    p.trapKeys = keys; p.bubble--; p.prevA = !!input.a; p.holdT = 0; p.charge = 0;
    if (p.bubble <= 0) { p.bubble = 0; s.events.push({ type: 'bubblePop' }); }
    return;
  }
  const pressedA = input.a && !p.prevA, releasedA = !input.a && p.prevA;
  s.chipPressed = !!input.b && !s.chipHeld; // BN3 Pawn: a fresh chip-button press
  s.chipHeld = !!input.b; // BN3 PoisMask / PoisFace (src/battle/chips123.mjs) run while the chip button is held
  s.keyCode = (input.b ? 1 : 0) | (input.a ? 2 : 0) | (input.right ? 0x10 : 0) | (input.left ? 0x20 : 0) | (input.up ? 0x40 : 0) | (input.down ? 0x80 : 0); // the game's held keys (A = the chip button), for BN3 command chips
  const GUN = s.form?.name === 'GutsSoul' ? SOUL_PASSIVE.value.GutsSoul.mash : s.form?.style?.ability?.gun; // BN4 GutsSoul 0x800BE50 (6 presses) / BN3 Guts Style 0x80B56EA (5 presses), each within 10 frames of the last
  if (GUN) {
    if (p.gutsWin > 0 && --p.gutsWin === 0) p.gutsN = 0;
    if (pressedA) { p.gutsN = (p.gutsN || 0) + 1; p.gutsWin = GUN.window; }
  }
  p.prevA = !!input.a;
  // Letting go of the buster while moving, sliding, flinching or acting drops the charge (sub_8012EBC clears
  // PwrAtkState / PwrAtkCurChargeTime the first frame the button isn't held); only idle MegaMan fires it.
  if (releasedA && p.state !== 'idle' && p.state !== 'appear') { p.holdT = 0; p.charge = 0; }

  if (p.trapped > 0) { // CircusMan's tent: mash buttons to get out sooner
    const keys = (input.a ? 'a' : '') + (input.b ? 'b' : '') + (input.dir || '');
    // t4 0x8B (sub_80E9F1C): count fresh D-pad presses; every 30 frames, 3 or more cut 20 frames (while more than 20 are left)
    if (input.dir && input.dir !== p.trapDir) p.trapPresses = (p.trapPresses || 0) + 1;
    p.trapDir = input.dir; p.trapWin = (p.trapWin || 0) + 1;
    if (p.trapWin >= 30) { if (p.trapPresses >= 3 && p.trapped > 20) p.trapped -= 20; p.trapWin = 0; p.trapPresses = 0; }
    p.trapKeys = keys; p.trapped--; p.prevA = !!input.a;
    if (p.trapped <= 0) { p.trapped = 0; p.state = 'idle'; setAnim(p, 'idle'); }
    return;
  }
  if (s.form?.name === 'WoodSoul' && panelType(s, p.x, p.y) === 'grass' && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + SOUL_PASSIVE.value.WoodSoul.grassHeal); // BN4 0x8012FB6: on grass, +1 HP a frame
  if (s.form?.name === 'NapalmSoul' && panelType(s, p.x, p.y) === 'volcano' && s.queue[0] && (CHIP_DATA[s.queue[0].name]?.flags & 2)) { // 0x8012602: lava under him: the next chip +10, the panel turns normal
    s.queue[0].bonus = (s.queue[0].bonus || 0) + SOUL_PASSIVE.value.NapalmSoul.lava; setPanel(s, p.x, p.y, 'normal'); s.events.push({ type: 'soulBoost', soul: 'NapalmSoul' });
  }
  if (p.paralyzed > 0) { // mashing shortens it (0x8017628)
    const keys = (input.a ? 'a' : '') + (input.b ? 'b' : '') + (input.dir || '');
    if (keys && keys !== p.trapKeys) p.paralyzed--;
    p.trapKeys = keys; p.paralyzed--; p.prevA = !!input.a; p.animT = 0;
    if (p.paralyzed <= 0) { p.paralyzed = 0; p.state = 'idle'; setAnim(p, 'idle'); }
    return;
  }
  if (p.state === 'flinch') {
    if (p.stateT >= val('flinchTicks')) { p.state = 'idle'; setAnim(p, 'idle'); }
    return;
  }
  if (p.bLeftCool > 0) p.bLeftCool--;
  if (p.state === 'guard' || p.state === 'antidmg') { // B+Left abilities run for their window
    if (p.stateT >= p.abilityTicks || (p.metGuard && p.stateT >= 8 && !input.a && !input.b)) { p.state = 'idle'; setAnim(p, 'idle'); p.metGuard = false; } // BstrGard: down when the buttons are let go (stats +0x1E & 3)
    return;
  }
  if (p.state === 'vanish') {
    if (p.stateT >= (s.moveBoost ? MOVE_BOOST : val('moveVanishTicks'))) {
      const lc = BUGS.panelChance.value[bug(s, 3)]; // panel bug: the panel MegaMan leaves may crack (sub_8013CC4)
      if (lc && Math.floor(rng(s) * 8) <= lc - 1) crackPanel(s, p.x, p.y);
      if (s.navi.patch?.trail && standable(s, p.x, p.y) && panelType(s, p.x, p.y) !== 'broken') setPanel(s, p.x, p.y, s.navi.patch.trail, { revert: PANELS.brokenRepair.value }); // a panel trail (Patch Card part), back to normal after 600 frames (owner, 7 Dec 2026)
      if (s.darkBug?.panel && standable(s, p.x, p.y) && panelType(s, p.x, p.y) !== 'broken') setPanel(s, p.x, p.y, s.darkBug.panel); // DrkSpred's bug (stat 0x1B = 4, 0x80EB264): the panel left turns to poison
      [p.x, p.y] = p.dest; p.dest = null; p.state = 'appear'; p.stateT = 0; setAnim(p, 'appear');
      if (panelType(s, p.x, p.y) === 'ice' && p.moveDir && !s.navi?.floatShoes) p.slide = p.moveDir; // stepping onto ice: keep going (not with FlotShoe)
      const SPw = SOUL_PASSIVE.value[s.form?.name] || {};
      if (panelType(s, p.x, p.y) === 'magnet' && !s.navi?.floatShoes && !SPw.magnetWalk) { // BN5 magnet panel: pushed on (0x8017216)
        const [dx, dy] = p.moveDir || [1, 0], go = magnetDirs(dx, dy, 1).find(([mx, my]) => { const x = p.x + mx, y = p.y + my; return x >= 0 && x <= 5 && y >= 0 && y < 3 && sideAt(s, x, y) === 'p' && !at(s, x, y) && standable(s, x, y); });
        if (go) { p.slide = go; p.road = true; s.events.push({ type: 'magnetPush' }); }
      }
      if (panelType(s, p.x, p.y) === 'sea' && !s.navi?.floatShoes && !SPw.seaWalk && s.form?.element !== 'aqua') { p.immobile = PANELS.seaHold.value; s.effects.push({ kind: 'puff', x: p.x, y: p.y, t: 0 }); s.events.push({ type: 'seaHold' }); } // BN5 sea: held 0x14 frames
    }
    return;
  }
  if (p.state === 'slide') { // ice: glide one panel at a time until off the ice or blocked
    const T = PANELS.iceSlideTicks.value, [dx, dy] = p.slide;
    p.drawX = p.x + dx * Math.min(1, p.stateT / T); p.drawY = p.y + dy * Math.min(1, p.stateT / T);
    if (p.stateT >= T) { p.x += dx; p.y += dy; p.drawX = p.drawY = null; p.state = 'idle'; p.stateT = 0; setAnim(p, 'idle'); if (panelType(s, p.x, p.y) === 'sand' && !s.navi?.floatShoes && !s.navi?.shadowShoes) { p.road = false; p.slide = null; } /* BN4 sand stops a slide (0x8010338) */ else if (p.road) { p.road = false; p.slide = null; p.roadWait = PANELS.roadPause.value; } else if (panelType(s, p.x, p.y) !== 'ice') p.slide = null; }
    else return;
  }
  if (p.roadWait > 0) p.roadWait--;
  const rd = ROAD[panelType(s, p.x, p.y)];
  if (rd && !p.slide && !p.roadWait && p.state === 'idle' && !s.navi?.floatShoes) { p.slide = rd; p.road = true; } // sub_801A400: a road pushes him on
  if (p.slide && (p.state === 'idle' || p.state === 'appear')) {
    const [dx, dy] = p.slide, x = p.x + dx, y = p.y + dy;
    if (x >= 0 && x <= 5 && y >= 0 && y < 3 && sideAt(s, x, y) === 'p' && !at(s, x, y) && standable(s, x, y)) { p.state = 'slide'; p.stateT = 0; setAnim(p, 'idle'); return; }
    p.slide = null;
  }
  // Charge accumulates while A is held in any non-flinch state.
  // Charge counts every held tick (sub_8012EBC): the aura shows from chargeDelay, full at chargeTime.
  if (input.a && s.form?.b !== 0xFF && !p.bstr) { p.holdT++; p.charge = Math.min(s.chargeTime, p.charge + 1); } // Beasts: no charge shot (B power attack 0xFF)
  if (p.state === 'appear' && p.stateT >= (s.moveBoost ? MOVE_BOOST : val('moveAppearTicks'))) { p.state = 'idle'; setAnim(p, 'idle'); }
  if (p.dark) { // DarkInvs: MegaMan acts on his own (sub_802D4C6) until the timer runs out
    const D = p.dark;
    if (s.tick >= D.until) { p.dark = null; p.invuln = 0; }
    else {
      if (p.state === 'chip' && p.stateT >= p.chip.lock) { p.state = 'idle'; p.chip = null; setAnim(p, 'idle'); }
      if (p.state !== 'idle') return;
      if (D.move) { // sub_802D430: a free panel of his facing an enemy, in that enemy's row
        const spots = [];
        for (const e of s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil')) { let x = e.x - 1; while (x >= 0 && !(sideAt(s, x, e.y) === 'p' && standable(s, x, e.y) && (!at(s, x, e.y)) )) x--; if (x >= 0) spots.push([x, e.y]); }
        if (spots.length) { [p.x, p.y] = spots[Math.floor(rng(s) * spots.length)]; p.drawX = p.x; p.drawY = p.y; }
        D.move = false; p.state = 'appear'; p.stateT = 0; setAnim(p, 'appear'); return;
      }
      const row = D.fromFolder ? s.folder.map(c => c.name).filter(n => chipBehaviour(n) && (CHIP_DATA[n]?.flags & 2) && !(CHIP_DATA[n]?.flags & 1)) // BN5 DarkInvs: chips of his folder (0x802B4AC, approximated)
        : D.table[Math.max(0, Math.min(9, Math.floor(p.maxHp / 100) - 1))];
      if (!row.length) { D.move = true; return; }
      const name = row[Math.floor(rng(s) * row.length)];
      D.move = true; useChip(s, { id: -1, name, code: '*', damage: name === 'LifeSrd' ? CHIP_DATA.VarSwrd.damage : undefined }); return;
    }
  }
  if (p.state === 'chip' && p.slasher) { // BN5 Slasher (0x80ED328): wait while the chip button is held, slash when an enemy is on MegaMan's side
    const S = p.slasher;
    if (!S.first && !input.b) { p.slasher = null; p.chip.lock = p.stateT; return; }
    S.first = false;
    let col = -1;
    find: for (let x = 0; x <= 5; x++) for (const y of [2, 1, 0]) { const e = at(s, x, y); if (e && e.owner !== 'player' && e.hp > 0 && e.kind !== 'coil' && sideAt(s, x, y) === 'p') { col = x; break find; } } // collision type 1 bodies only (0x801636C)
    if (col < 0) return;
    p.slasher = null; p.chip.lock = p.stateT + S.def.slash; p.invuln = Math.max(p.invuln || 0, S.def.slash); setAnim(p, 'slash');
    s.hazards.push({ kind: 'pslash', owner: 'player', at: s.tick + 9, x: col - 1, y: 1, cells: [[1, -1], [1, 0], [1, 1]], fx: 'wide', damage: S.damage, element: S.element, srcChip: s.srcChip });
    return;
  }
  if (p.state === 'chip' && p.vari) { // VarSwrd / NeoVari: match the held keys against the command lists (sub_8012792)
    const V = p.vari, keys = (input.b ? 1 : 0) | (input.a ? 2 : 0) | (input.right ? 0x10 : 0) | (input.left ? 0x20 : 0) | (input.up ? 0x40 : 0) | (input.down ? 0x80 : 0);
    let pick = null;
    if (--V.t <= 0 || !(keys & 1)) pick = 'Sword';
    else for (let i = V.commands.length - 1; i >= 0 && !pick; i--) { const [seq, name] = V.commands[i]; if (keys === seq[V.prog[i]]) { V.prog[i]++; if (V.prog[i] >= seq.length) pick = name; } }
    if (pick) { p.vari = null; p.state = 'idle'; p.chip = null; if (pick !== 'Sword') s.events.push({ type: 'variCommand', name: pick }); useChip(s, { id: -1, name: pick, code: V.code, damage: V.damage - V.bonus, bonus: V.bonus }); }
    return;
  }
  if (p.lockSeq) { // sub_80EAD9C: after 12 frames a chip-button press runs the next chip from here
    if (p.lockSeq.window > 0) p.lockSeq.window--; else if (input.b && p.state === 'chip') p.lockSeq.chain = true;
  }
  if (p.state === 'lockjump') {
    if (p.stateT >= BEAST_LOCK.value.jump) { const chip = p.lockChip; p.lockChip = null; lockJump(s, CHIP_DATA[chip.name].beastLock); useChip(s, { ...chip, lockedOn: true }); }
    return;
  }
  if (p.state === 'chip' && p.lockSeq && p.stateT >= p.chip.lock && p.lockSeq.chain && s.queue.length && !(p.chipLockout > 0)) {
    p.lockSeq.chain = false; p.chip = null; useChip(s, s.queue.shift()); return; // sub_800FC7C: the next chip, the jump again
  }
  if ((p.state === 'buster' && p.stateT >= (p.busterWait ?? val('busterCooldown'))) || (p.state === 'chip' && p.stateT >= p.chip.lock)) {
    if (p.state === 'chip' && (p.chip.lockoutAfter || !p.chip.charge)) p.chipLockout = p.chip.lockoutAfter ?? (CHIP_DATA[p.chip.name]?.lockout || 0); // sub_801171C: ChipData LockoutFrames → AIData ChipLockoutTimer when the chip's attack ends
    p.state = 'idle'; p.chip = null; setAnim(p, 'idle');
    p.facingBack = false;
    if (p.home) { [p.x, p.y] = p.home; p.home = null; } // StepSwrd / the Beast lock-on: back to where he stood
    p.lockSeq = null;
  }
  if (GUN && p.gutsN >= GUN.presses && (p.state === 'idle' || p.state === 'buster')) { // family 0x10: the machine gun — GutsSoul 8 rounds of 5; Guts Style 6 buster shots (0x80B1FCC: Attack + 1 each, sound 0x6E)
    const M = GUN.damage ? GUN : { ...GUN, damage: atkLevel(s) + (s.form.bonus || 0) }; p.gutsN = 0; p.gutsWin = 0; p.holdT = 0; p.charge = 0;
    if (s.form.style) for (let k = 0; k < M.rounds; k++) s.hazards.push({ kind: 'fn', owner: 'player', t: -1 - k * M.round, step: h => { if (h.t === 0) s.events.push({ type: 'sound', id: 0x6E, game: 'bn3' }); return h.t < 0; } });
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#GutsGun', lock: M.rounds * M.round, charge: true }; setAnim(p, 's07');
    for (let k = 0; k < M.rounds; k++) s.hazards.push({ kind: 'pbuster', owner: 'player', at: s.tick + 1 + k * M.round, damage: M.damage });
    s.events.push({ type: 'soulBoost', soul: 'GutsSoul' }); return;
  }
  if (s.link?.traits?.bButton === 0x44 && input.a && p.state === 'idle') { // NapalmMan's B (0x800FBC0 → attack 7 0x80F0F6C): held, a shot every
    // 9 frames — animation 0xE, sound 0xB9 and a bullet (t3 0x12, spawned by 0x80C6D26 with Param1 0x13) down the row on the 2nd frame; damage index 6
    const n = atkLevel(s); // owner, 12 Dec 2026: MegaMan's buster damage, Attack + 1 (was the BN5 damage index 6 steps)
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#NapalmGun', lock: 9, charge: true }; setAnim(p, 's0e'); p.holdT = 0; p.charge = 0;
    s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: (h, spawn) => { if (h.t === 1) { s.events.push({ type: 'sound', id: 0xB9, game: 'bn5' }); spawn({ kind: 'soulshot', at: s.tick, fx: p.x + 1, y: p.y, region: 1, damage: n, element: 'fire' }); } return h.t < 1; } }); // the bullet: one panel a frame from the panel ahead (0x80C6C5C), unseen until it hits
    return;
  }
  if (p.state !== 'idle') { if (releasedA) { p.holdT = 0; p.charge = 0; } return; }

  if (releasedA) {
    const full = p.charge >= s.chargeTime;
    p.holdT = 0; p.charge = 0;
    if (full && s.chaos) { // owner rule (1 Dec 2026): no release window — a full Chaos charge always fires the Soul's Dark Chip (the game's 0x80F034E path)
      s.chaos.uses = Math.min(4, s.chaos.uses + 1); s.chargeTime = chaosChargeTime(s); // 0x801065C: the next charge takes longer
      s.events.push({ type: 'chaosAttack', name: s.chaos.chip, soul: s.form.name }); useChip(s, chaosChip(s)); return;
    }
    if (full && s.navi.patch?.chargeSwap) { patchCharge(s); return; } // a charge swap (Patch Card part)
    if (full && s.chargeShot) { useChip(s, { ...s.chargeShot, charge: true }); s.events.push({ type: 'chargeShot' }); return; } // a charge-shot chip's attack (sub_80117BA)
    if (full && s.link && !s.link.wornForm && !s.link.bAttack.mega) { linkPowerAttack(s); return; } // a Link Navi's B power attack (AI attack 9)
    if (full && s.formShot) { // the form's B power attack: damage base + step × min(5, buster level) (sub_8012642)
      const F = s.form.shot, lvl = Math.min(5, Math.min(10, 1 + s.navi.attack + s.busterUp + (s.form.bonus || 0)));
      const dmg = F.levels ? F.levels[Math.min(3, s.navi.weapLv || 1) - 1] : F.base + F.step * lvl; // a BN3 style's shot by its level: ability 0xD, 1 + a WeapLV+1 program each, up to 3 (0x803CB30)
      if (F.styleShot && s.form.style?.ability?.crack) s.styleCrackUntil = s.tick + 90; // Ground Style: the charge shot's hits crack their panels
      useChip(s, { id: -1, name: `#${s.form.style ? s.form.name : s.form.shotName || s.form.name}`, code: '*', damage: dmg, element: F.element || 'none', secondary: F.secondary || null, charge: true, paralyze: !!F.paralyze });
      s.events.push({ type: 'chargeShot', form: s.form.name }); return;
    }
    if (full && s.darkBug?.flower) { // DrkCanon's bug: charge family 0x21 (0x800CFEC) sets the attack's damage to 0 and pattern 0 — one
      // burst (t3 0x18, 0x80CFEFC; 0x80ECA3C spawns it on its 3rd frame, the attack lasts 16) on the panel ahead. Harmless.
      p.state = 'buster'; p.stateT = 0; setAnim(p, 'buster'); p.chargeShot = false;
      if (p.x + 1 <= 5) s.effects.push({ kind: 'bfx', key: 'bn4flowerburst', seq: 'a', x: p.x + 1, y: p.y, z: 0, t: -2, life: 30, once: true });
      p.busterWait = Math.max(busterWait(s, p), 16);
      s.events.push({ type: 'chargeShot', flower: true });
      return;
    }
    if (full) {
      p.state = 'buster'; p.stateT = 0; setAnim(p, s.link?.game === 'bn45' ? 's12' : 'buster'); p.chargeShot = true; // BN4.5's Charge Shot (attack 0x24, 0x80B6014): animation 0x12 and the partner's flash at his hand
      const add = s.navi.patch?.chargeAdd, t = rowTarget(s, p.x, p.y); // charge add-ons (Patch Card parts): paralyze / break / blind
      hitEnemy(s, t, 10 * atkLevel(s), { fx: 'charge', ...(add === 'paralyze' ? { paralyze: STATUS_FRAMES[0x12] } : add === 'break' || s.navi.breakCharge ? { secondary: 'break' } : {}) }); // BN3 BrakChrg: shot type 4 // (Attack + 1) × 10 (0x8011A7E)
      if (add === 'blind' && t && t.hp > 0 && t.owner !== 'player') t.blind = Math.max(t.blind || 0, STATUS_FRAMES[0x30]);
      p.busterWait = busterWait(s, p);
      s.events.push({ type: 'chargeShot' });
      return;
    }
  }
  if (p.chipHold != null) { // holding the chip button on a chargeable chip (sub_801336C / sub_8013236)
    if (input.bHeld) { p.chipHold++; return; }
    const L5 = s.link?.game === 'bn5' && LINK5_CHIP.value[s.link.name];
    const beast = !L5 && s.form.tf >= 11 && s.form.tf <= 22 && CHIP_DATA[s.queue[0]?.name]?.icon === 'none';
    const chip = s.queue.shift(), full = p.chipHold >= (L5 ? L5.frames : s.form.soul ? SOUL_CHIP.value[s.form.name]?.frames : CHIP_CHARGE.value[s.form.a] ?? BEAST_CLAW.value.charge); p.chipHold = null; // powerAttackChargeTimes by APwrAtk (5 → 20)
    if (chip && full && beast) { if (BEAST_A.value[s.form.name]) beastAttack(s); else beastClaw(s); return; } // the chip is spent; the Beast's attack instead
    if (chip && full && !L5 && s.form.a === 0x18) groundRocks(s);
    if (chip) useChip(s, full ? { ...chip, charged: true } : chip);
    return;
  }
  if (input.b && !s.queue.length && p.zpa?.t > 0 && !(p.chipLockout > 0)) { useChip(s, { id: -1, name: p.zpa.chip, code: '*', damage: p.zpa.damage, bonus: 0 }); return; } // a BN1 Z- / O- PA: its chip with no chips left (0x8058AA8)
  if (s.assist?.length && !(p.chipLockout > 0)) { const n = s.assist.shift(); if (CHIP_DATA[n]) { useChip(s, { id: -1, name: n, code: CHIP_DATA[n].codes?.[0] || '*', bonus: 0, assist: true }); s.events.push({ type: 'assist', chip: n }); return; } } // a story partner's assist (cues)
  if (input.b && s.queue.length && !(p.chipLockout > 0)) { // sub_800A772: no chip while ChipLockoutTimer runs
    if (input.bHeld && chipChargeable(s, s.queue[0])) { p.chipHold = 0; return; }
    useChip(s, s.queue.shift()); return;
  }
  if (input.a && [3, 4, 0x2C].includes(s.form?.bButton)) { // Beast buster, while the button is held
    const B = BEAST_BUSTER.value, n = Math.min(5, Math.min(10, 1 + s.navi.attack + s.busterUp + (s.form.bonus || 0)));
    p.state = 'buster'; p.stateT = 0; setAnim(p, 'buster'); p.chargeShot = false;
    if (s.form.bButton === 0x2C && p.junk > 0) { p.junk--; p.busterWait = 5; s.hazards.push({ kind: 'junkshot', owner: 'player', fx: p.x + 1, y: p.y, speed: 10 / 40, damage: 200 }); return; }
    if (s.form.bButton === 4) { hitEnemy(s, rowTarget(s, p.x, p.y), n, { fx: 'buster' }); p.busterWait = B.gregar.every; return; } // sub_800FAAC
    const speed = B.falzar.speed, pal = B.falzar.palettes[s.form.name] ?? 0, k = p.feather = ((p.feather ?? -1) + 1) % 3;
    for (const dy of k ? [0, -1, 1] : [0]) if (p.y + dy >= 0 && p.y + dy <= 2) s.hazards.push({ kind: 'junkshot', owner: 'player', fx: p.x + 1, y: p.y + dy, speed: speed / 40, damage: n, feather: true, pal });
    p.busterWait = B.falzar.every; return;
  }
  if (pressedA && s.form?.bButton === 0x2B && p.junk > 0) { // DustCross B button (sub_8011F8C): the last junk taken in, thrown down the row
    p.junk--; p.state = 'buster'; p.stateT = 0; setAnim(p, 'buster'); p.busterWait = 5;
    s.hazards.push({ kind: 'junkshot', owner: 'player', fx: p.x + 1, y: p.y, speed: 10 / 40, damage: 200 }); // family 0x11 sub 2 → t3 0xB record 6
    return;
  }
  if (pressedA && s.form?.name === 'WindSoul') { useChip(s, { id: -1, name: 'AirShot', code: '*', damage: SOUL_PASSIVE.value.WindSoul.buster, charge: true, buster: true }); return; } // row byte 1 = 0x6B: chip 4 (AirShot), 5 damage
  if (pressedA && s.link?.traits?.bButton === 0x43 && !linkSolid(s, p.x, p.y)) { // GyroMan's B (0x800FB92): over a panel he can't stand on
    // (AirShoes), attack 0xA (0x80F0CAC): animation 0x15, sound 0xB9, a bomb t3 0x1C (0x80C7F94) on every panel holding an enemy
    // (0x4000000), damage Attack + 1; 0xA frames
    const n = Math.min(10 * (s.navi.patch?.atkDouble || 1), atkLevel(s));
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#GyroBomb', lock: 0xA, charge: true }; setAnim(p, 's15');
    s.events.push({ type: 'sound', id: 0xB9, game: 'bn5' });
    for (const e of foesOf(s)) { const [x, y] = [e.x, e.y]; s.hazards.push({ kind: 'fn', owner: 'player', t: 0, step: h => {
      h.lit = h.t < 16 ? [[x, y]] : null;
      if (h.t === 16) { const o = at(s, x, y); if (o && o.owner !== 'player') hitEnemy(s, o, n, { chip: true }); s.effects.push({ kind: 'blast', x, y, t: 0 }); s.events.push({ type: 'sound', id: 0x70, game: 'bn5' }); }
      h.draw = h.t < 16 ? { key: 'bn5bomb', seq: 'fall', t: h.t, x, y, z: 64 - 4 * h.t, flip: true } : null;
      return h.t < 20; } }); }
    return;
  }
  if (pressedA && s.navi.patch?.busterSwap && !(p.chipLockout > 0)) { patchBuster(s); return; } // a buster swap (Patch Card part)
  if (pressedA && p.bstr) { bstrBuster(s); return; } // BN1 Bstr chips: the buster uses a chip
  if (pressedA) {
    p.state = 'buster'; p.stateT = 0; setAnim(p, s.link?.game === 'bn45' && s.link.name !== 'Bass' ? 's12' : 'buster'); // BN4.5 buster shots (attacks 6–8, 0x80B4A20): animation 0x12 and the partner's flash, like the Charge Shot
    const roll = s.styleBug?.jam && rng(s) < s.styleBug.jam ? 1 : busterBugRoll(s); // buster bug: a normal shot may misfire (family 0x33) or come out charged (0x16); Bug Style's jam (ability 7, 0x80B0FD4)
    if (roll === 1) { p.busterWait = busterWait(s, p); s.events.push({ type: 'misfire' }); return; }
    if (roll === 2) { hitEnemy(s, rowTarget(s, p.x, p.y), 10 * atkLevel(s), { fx: 'charge' }); p.busterWait = busterWait(s, p); s.events.push({ type: 'chargeShot' }); return; }
    const shot = Math.min(10 * (s.navi.patch?.atkDouble || 1), atkLevel(s) + (s.form?.bonus || 0)), tgt = rowTarget(s, p.x, p.y);
    if (tgt && tgt.owner !== 'player' && tgt.hp > 0) { const PT = s.navi.patch || {}; // buster add-ons (Patch Card parts): the hit panel changes, or the target is blinded
      if (PT.shotPanel === 'cracked') crackPanel(s, tgt.x, tgt.y); else if (PT.shotPanel && standable(s, tgt.x, tgt.y)) setPanel(s, tgt.x, tgt.y, PT.shotPanel, { revert: PANELS.brokenRepair.value }); // back to normal after 600 frames, like a broken panel (owner, 7 Dec 2026)
      if (PT.shotBlind) tgt.blind = Math.max(tgt.blind || 0, STATUS_FRAMES[0x30]);
    }
    hitEnemy(s, tgt, shot, { fx: 'buster', ...((s.form?.soul && SOUL_PASSIVE.value[s.form.name]?.breakBuster) || s.navi.breakBuster ? { secondary: 'break' } : {}) }); // BN3 BrakBust: shot type 3 (record 0x80D5DE0, byte 3 0x1B) // Attack + 1 + the form's bonus, at most 10 (sub_801265A); BN4 MetalSoul: record 5, a breaking shot
    if (s.form?.bass) for (const dy of [1, -1]) { // TripleBuster (0x800F590): two more shots from the panel ahead, stepping a row on their first move
      const ahead = at(s, p.x + 1, p.y), y = p.y + dy;
      if (ahead && ahead.owner !== 'player' && ahead.hp > 0) hitEnemy(s, ahead, shot, { fx: 'buster' });
      else if (y >= 0 && y <= 2) hitEnemy(s, rowTarget(s, p.x + 1, y), shot, { fx: 'buster' });
    }
    p.busterWait = busterWait(s, p);
    return;
  }
  // B+Left (BLeftAbility, power attacks 0x3B / 0x8B / 0x3D): with B held, Left uses the program instead of moving
  const leftNow = input.dir === 'left' && p.prevDir !== 'left';
  p.prevDir = input.dir;
  if (s.link?.traits?.bLeftFan && input.a && leftNow && !(p.chipLockout > 0)) { bn45Special(s, 'fan', 0, 'none'); p.holdT = 0; p.charge = 0; s.events.push({ type: 'bLeft', ability: 'WindMan' }); return; } // BN4.5 WindMan: his Fan
  if (((s.form && s.form.bLeft === 0x10) || s.link?.traits?.bLeft === 0x10) && input.a && leftNow && !(p.chipLockout > 0)) { // TenguMan's own B+Left 0x10 (default stats; no program carries it) // TenguCross / TenguBeast (power attack 0x10 → family 0x1C sub 0x14, sub_80CD4AC)
    for (const y of [0, 1, 2]) s.hazards.push({ kind: 'windgust', owner: 'player', fx: 5, y, dir: -1, hit: [] }); // gusts from the enemy back column toward MegaMan, mode 1 (Fan)
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#TenguWind', lock: 8, charge: true, lockoutAfter: 0x28 }; // 8 frames, then the 0x28 chip lockout (Unk_05)
    p.holdT = 0; p.charge = 0; setAnim(p, 'idle'); s.events.push({ type: 'bLeft', ability: 'TenguCross' });
    return;
  }
  if (s.form && input.a && leftNow && s.form.bLeft === 0x2A && !(p.chipLockout > 0)) { // DustCross / DustBeast vacuum (power attack 0x2A → family 0x58)
    p.state = 'chip'; p.stateT = 0; p.chip = { name: '#DustVacuum', lock: 10 + 12, charge: true, lockoutAfter: 0x28 }; setAnim(p, 'idle');
    s.hazards.push({ kind: 'vacuum', owner: 'player', at: s.tick + 10 });
    p.holdT = 0; p.charge = 0; s.events.push({ type: 'bLeft', ability: 'DustCross' });
    return;
  }
  const bLeftSoul = s.form?.soul ? s.form.name : s.link?.traits?.bLeftSoul; // a BN5 Navi whose B+Left is a Soul's (ShadowMan 0x0D → family 0x3D)
  if (bLeftSoul && SOUL_BLEFT.value[bLeftSoul] && input.a && leftNow && !(p.bLeftCool > 0)) { // BN5 Soul B+Left (ability table byte 4)
    const A = s.link?.name === 'ShadowMan' ? { ...SOUL_BLEFT.value[bLeftSoul], damage: linkStep(s.link.bAttack.steps, linkLevel(s)) } : SOUL_BLEFT.value[bLeftSoul]; // ShadowMan: damage index 0xE (0x800F704)
    p.holdT = 0; p.charge = 0; s.events.push({ type: 'bLeft', ability: bLeftSoul });
    if (A.state === 'magnethold') { // 0x80124D0: every enemy from MegaMan's panel to the row's end: status 0x42
      for (let x = p.x; x <= 5; x++) { const e = at(s, x, p.y); if (e && e.owner !== 'player' && e.hp > 0) { e.immobile = Math.max(e.immobile || 0, STATUS_FRAMES[A.status]); s.effects.push({ kind: 'hit', x, y: p.y, t: 0, fx: 'buster', damage: 0, jx: 0, jy: 0 }); } }
      p.state = 'chip'; p.stateT = 0; p.chip = { name: '#MagnetHold', lock: A.lock, charge: true }; setAnim(p, 'buster'); p.bLeftCool = A.lock + A.cool;
      return;
    }
    p.state = A.state; p.stateT = 0; p.abilityTicks = A.ticks; p.guardReflect = !!A.reflect; p.reflected = false; p.reflectDamage = null; p.bLeftCool = A.ticks + A.cool;
    p.antiCounter = A.counter ? A : null; setAnim(p, 'idle');
    return;
  }
  if ((!s.form || s.form.style) && !s.link?.traits?.bLeftSoul && s.navi.patch?.bLeftChip && input.a && leftNow && !s.patchBLeftUsed && !(p.chipLockout > 0)) { // B+Left = a chip (Patch Card part), once a custom turn (app-made)
    s.patchBLeftUsed = true; p.holdT = 0; p.charge = 0; s.events.push({ type: 'bLeft', ability: s.navi.patch.bLeftChip });
    useChip(s, { id: -1, name: s.navi.patch.bLeftChip, code: '*', patch: true }); return;
  }
  if ((!s.form || s.form.style) && !s.link?.traits?.bLeftSoul && s.navi.bLeft && input.a && leftNow && !(p.bLeftCool > 0)) { // a form replaces the B+Left program (sub_800FEEC: the form's byte 4); a BN3 style keeps it (0x80B496C: ability 0xF)
    const A = B_LEFT[s.navi.bLeft]; p.antiCounter = null; p.bLeftGuard = true;
    p.state = A.state; p.stateT = 0; p.abilityTicks = A.ticks; p.guardReflect = !!A.reflect; p.reflected = false; p.reflectDamage = null; p.bLeftCool = A.ticks + A.cool;
    p.holdT = 0; p.charge = 0; setAnim(p, 'idle');
    s.events.push({ type: 'bLeft', ability: s.navi.bLeft });
    return;
  }
  if (p.immobile > 0) { p.immobile--; return; } // held (status flag 0x4000): no moving
  const d0 = DIRS[input.dir || s.styleBug?.drift], d = d0 && p.confused > 0 ? [-d0[0], -d0[1]] : d0; // Confused: the D-pad is reversed; Bug Style's drift (ability 0x10 → 0x80B4B2C: a direction when none is held)
  if (d) {
    const ok = (x, y) => x >= 0 && x <= 5 && y >= 0 && y < 3 && sideAt(s, x, y) === 'p' && !atSolid(s, x, y)
      && (standable(s, x, y) || (s.navi.airShoes && panelType(s, x, y) === 'broken')); // AirShoes: "Move ovr hole"
    let x = p.x + d[0], y = p.y + d[1];
    if (bug(s, 1)) while (ok(x + d[0], y + d[1])) { x += d[0]; y += d[1]; } // processing bug: slide to the last free panel
    if (ok(x, y)) {
      p.dest = [x, y]; p.moveDir = d; p.state = 'vanish'; p.stateT = 0; setAnim(p, 'vanish');
    }
  }
}

// ---------- viruses ----------
const HOLE = { hole: true, hp: 0 };
function virusApi(s) {
  const p = s.player;
  return {
    s,
    at: (x, y) => at(s, x, y) || s.enemies.find(e => e.intangible && e.hp > 0 && covers(e, x, y)) || (standable(s, x, y) && !(x >= 3 && sideAt(s, x, y) === 'p') ? undefined : HOLE), // a broken or stolen panel can't be moved onto
    crackPanel: (x, y) => crackPanel(s, x, y),
    breakPanel: (x, y) => breakPanel(s, x, y),
    setPanel: (x, y, type) => setPanel(s, x, y, type),
    panelType: (x, y) => panelType(s, x, y),
    side: (x, y) => sideAt(s, x, y),
    hitPlayerAt(x, y, damage, opts) { elemTrapSees(s, opts); guardianHitAt(s, [[x, y]]); objectsHitAt(s, [[x, y]], damage); if (p.x === x && p.y === y && p.state !== 'vanish') hitPlayer(s, damage, opts); },
    hitPlayerCells(cells, damage, opts) { elemTrapSees(s, opts); guardianHitAt(s, cells); objectsHitAt(s, cells, damage, opts); if (p.state !== 'vanish' && cells.some(([x, y]) => p.x === x && p.y === y)) hitPlayer(s, damage, opts); },
    rng: () => rng(s),
    sound: (id, game = 'bn6') => { s.events.push({ type: 'sound', id, game }); }, // a sound effect by its number in that game's table
    coils: owner => s.enemies.filter(c => c.kind === 'coil' && c.owner === owner.id && c.hp > 0),
    addEnemy(o) { o.id = s.nextId++; s.enemies.push(o); return o; },
    removeEnemy(o, how) { if (o.hp <= 0) return; o.hp = 0; s.effects.push({ kind: how === 'explode' ? 'blast' : 'delete', x: o.x, y: o.y, t: 0 }); },
    spawnWave(e, x, y, stepTicks, damage = e.damage, look = {}) { s.hazards.push({ kind: 'wave', owner: e.id, family: e.family, x, y, dir: -1, step: stepTicks, next: s.tick + stepTicks, damage, start: s.tick, ...look }); },
    turnFree(e) { const t = s.turns[e.family]; return t === undefined || t === e.id || !s.enemies.some(o => o.id === t && o.hp > 0); },
    takeTurn(e) { s.turns[e.family] = e.id; },
    endTurn(e) { if (s.turns[e.family] === e.id) delete s.turns[e.family]; },
  };
}

// BN5 bombs (family 0x12, data/rules.mjs BN5_CHIP_BEHAVIOUR): what happens where the ball comes down. True when handled.
function landBN5(s, h, spawned) {
  const D = h.def, x = h.tx, y = h.y, inField = x >= 0 && x <= 5;
  const hit = (cx, cy, dmg, opts = {}) => { if (cx < 0 || cx > 5 || cy < 0 || cy > 2) return; const e = at(s, cx, cy); if (e && e.owner !== 'player') hitEnemy(s, e, dmg, { element: h.element, chip: true, ...opts }); };
  if (h.special === 'geyser') { // t3 0x42: over a hole the geyser; on a standing panel 10 damage
    if (!inField) return true;
    if (standable(s, x, y)) { hit(x, y, 10); s.effects.push({ kind: 'blast', x, y, t: 0 }); return true; }
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const order = [...shuffle([[-1, 0], [0, -1], [1, 0], [0, 1]]), ...shuffle([[-1, -1], [1, -1], [-1, 1], [1, 1]])];
    spawned.push({ kind: 'geyser', owner: 'player', x, y, start: s.tick, order, damage: h.damage, element: h.element, srcChip: h.srcChip });
    return true;
  }
  if (h.special === 'quake') { // t3 0x51: hovers 0x19 frames, drops 6
    if (!inField) return true;
    spawned.push({ kind: 'quake', owner: 'player', x, y, start: s.tick, hit: s.tick + 0x19 + 6, region: D.region, pal: D.pal, damage: h.damage, element: h.element, srcChip: h.srcChip });
    return true;
  }
  if (!inField || !standable(s, x, y)) { s.effects.push({ kind: 'puff', x: Math.min(5, x), y, t: 0 }); return true; }
  if (h.special === 'cannball') { hit(x, y, h.damage); breakPanel(s, x, y); s.effects.push({ kind: 'blast', x, y, t: 0 }); return true; }
  if (h.special === 'colbomb') { // t3 0x24 → a t3 3 hit on the column (region 4)
    for (const dy of [0, -1, 1]) hit(x, y + dy, h.damage, { hitFlags: D.hitFlags, ...(D.status ? { paralyze: STATUS_FRAMES[D.status] } : {}) });
    if (D.crack) for (const dy of [0, 1, -1]) if (y + dy >= 0 && y + dy <= 2) crackPanel(s, x, y + dy);
    for (const dy of [0, -1, 1]) if (y + dy >= 0 && y + dy <= 2) s.effects.push({ kind: 'blast', x, y: y + dy, t: 0 });
    return true;
  }
  return false;
}
function stepSnowball(s, h) { // BlzrdBal / BN5 BlizMan (t3 0xB2 / 0xB7): 3 px a frame, hits each panel it enters, swallows field objects
  const ahead = Math.round((h.fx + 20) / 40), o = at(s, ahead, h.y);
  if (o && o.owner === 'player' && o.kind === 'coil') { o.hp = 0; s.effects.push({ kind: 'puff', x: o.x, y: o.y, t: 0 }); h.damage += h.add ?? h.base; h.size++; }
  h.fx += 3; const x = Math.round(h.fx / 40);
  if (x !== h.x) { h.x = x; if (x > 5 || !standable(s, x, h.y)) return false; const e = at(s, x, h.y); if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true }); }
  return true;
}
function stepHazards(s) {
  const p = s.player, spawned = []; // hazards started this frame are added after the pass
  s.spawning = spawned; // BN5 / BN4 Navi objects started by another object during the pass land here (else filter() drops them)
  s.hazards = s.hazards.filter(h => {
    s.attacker = h.owner !== undefined ? s.enemies.find(e => e.id === h.owner) : null;
    s.srcChip = h.srcChip ?? null; // the chip whose attack this is (counter byte, hit modifier)
    if (s.trap?.kind === 'element' && s.attacker && h.owner !== 'player') { // ElemTrap sees an enemy hazard once it can hurt a panel
      const live = h.hit ?? h.land ?? h.arm ?? h.start;
      if (live === undefined || s.tick >= live) elemTrapSees(s, { element: h.elem ?? h.element ?? s.attacker.element });
    }
    if (h.kind === 'fn') { const keep = h.step(h, o => spawned.push({ kind: 'fn', t: 0, owner: h.owner, ...o })); h.t++; return keep; } // a BN5 / BN4 Navi's attack object (src/battle/navis5.mjs); the second argument starts another one after this pass
    if (h.kind === 'pshot') {
      if (s.tick < h.at) return true;
      const B = h.def || chipBehaviour(h.name);
      if (B?.proj) { // a drawn projectile flying to the first enemy in the row (or off the field)
        const T = rowTarget(s, p.x, p.y), x0 = p.x + (B.proj.from || 0), dist = Math.max(8, ((T ? T.x : 6) - x0) * 40);
        s.effects.push({ kind: 'bfx', key: B.proj.key, seq: B.proj.seq, x: x0, y: p.y, z: B.proj.z ?? 16, dx: B.proj.dx || 0, vx: B.proj.speed, t: 0, life: Math.ceil((dist - (B.proj.dx || 0)) / B.proj.speed) });
      }
      fireShot(s, B, h.damage, h.element, h.paralyze); return false;
    }
    if (h.kind === 'bshot') { if (s.tick < h.at) return true; const y = p.y + h.dy; if (y >= 0 && y <= 2) { const t = rowTarget(s, p.x, y); if (t) hitEnemy(s, t, h.damage, { fx: 'buster' }); } return false; } // t3 0 record 6 down row y + offset
    if (h.kind === 'hwheel') { // t3 0xC0 (0x80DE934): drop, then grind (up to 3 hits a panel, 8 frames apart) or roll (a panel every 6 frames, homing a row)
      if (s.tick < h.land) return true;
      const foe = (x, y) => { const e = at(s, x, y); return e && e.owner !== 'player' && e.hp > 0 ? e : null; };
      if (h.end != null) return s.tick < h.end;
      if (h.mode === null) h.mode = foe(h.x, h.y) ? 'grind' : 'roll';
      if (h.cool > 0) h.cool--;
      if (h.mode === 'grind') {
        const e = foe(h.x, h.y);
        if (e && h.n < h.hits && h.cool <= 0) { hitEnemy(s, e, h.damage, { fx: 'buster' }); h.n++; h.cool = h.gap; }
        if (!foe(h.x, h.y) || h.n >= h.hits) { h.mode = 'roll'; h.t = 0; }
        return true;
      }
      if (h.t === 0) { const nx = h.x + 1; h.ny = foe(nx, h.y) ? h.y : foe(nx, h.y - 1) ? h.y - 1 : foe(nx, h.y + 1) ? h.y + 1 : h.y; } // 0x80E02F4
      if (++h.t < h.every) return true;
      h.px = h.x; h.py = h.y; h.x += 1; h.y = h.ny; h.t = 0; h.n = 0;
      if (h.x > 5) { h.end = s.tick + 5; return true; } // off the field: 5 frames, then gone
      if (foe(h.x, h.y)) h.mode = 'grind';
      return true;
    }
    if (h.kind === 'pbuster') { if (s.tick < h.at) return true; hitEnemy(s, rowTarget(s, p.x, p.y), h.damage, { fx: 'buster' }); return false; } // GutsSoul's machine gun (0x800B590 type 3)
    if (h.kind === 'pvulcan') { // Vulcan: one shot per gap; each also hits the panel behind its target
      if (s.tick < h.at) return true;
      const t = rowTarget(s, h.from, h.y);
      if (t) { hitEnemy(s, t, h.damage, { element: h.element, paralyze: h.paralyze }); const b = at(s, t.x + 1, h.y); if (b && b !== t) hitEnemy(s, b, h.damage, { element: h.element, paralyze: h.paralyze }); }
      s.effects.push({ kind: 'shot', x: t ? t.x : 5, y: h.y, t: 0, z: t ? [8, 16, 24, 32][(s.tick * 5 + h.at) & 3] : 0, hit: !!t }); // effect object 0x20 at 8/16/24/32 px (dword_80EBFF0)
      return false;
    }
    if (h.kind === 'crackshot') { // CrakShot: the lifted panel (t3 0x33) rises, then slides down the row and hits the first enemy
      if (h.wait > 0) { h.wait--; return true; }
      h.fx += h.speed; h.x = Math.round(h.fx);
      const e = at(s, h.x, h.y);
      if (e) { hitEnemy(s, e, h.damage, { element: h.element, paralyze: h.paralyze }); s.effects.push({ kind: 'blast', x: h.x, y: h.y, t: 0 }); return false; }
      return h.fx < 6;
    }
    if (h.kind === 'volcano') { // volcano eruption (object type3 0x07): bubbles, then a flame column hits whoever stands there
      if (s.tick >= h.hit && s.tick < h.until && panelType(s, h.x, h.y) === 'volcano') {
        if (p.x === h.x && p.y === h.y && p.state !== 'vanish' && !h.done.includes('p')) { h.done.push('p'); hitPlayer(s, h.damage, { element: 'none' }); }
        const e = at(s, h.x, h.y); if (e && !h.done.includes(e.id)) { h.done.push(e.id); hitEnemy(s, e, h.damage); }
      }
      return s.tick < h.until && (s.tick < h.hit || panelType(s, h.x, h.y) === 'volcano');
    }
    if (h.kind === 'wave') {
      // Shockwave type3 0x16 (0x80C6B64 / 0x80C6C14): each segment needs panel flag 0x10 under it, every frame.
      // Broken panels (flags 0x14000) lack it, so the wave dies at a hole; cracked panels (0x10050) carry it.
      const solid = () => h.big || standable(s, h.x, h.y);
      if (!solid()) { if (s.turns[h.family] === h.owner) delete s.turns[h.family]; return false; }
      if (h.fromPlayer) { const e = at(s, h.x, h.y); if (e && !h.hit.includes(e.id)) { h.hit.push(e.id); hitEnemy(s, e, h.damage, { chip: true }); } }
      else if (p.x === h.x && p.y === h.y && p.state !== 'vanish') hitPlayer(s, h.damage);
      if (s.tick >= h.next) { h.x += h.dir; h.next = s.tick + h.step; }
      const alive = h.x >= 0 && h.x <= 5 && solid();
      if (!alive && s.turns[h.family] === h.owner) delete s.turns[h.family];
      return alive;
    }
    if (h.kind === 'pillar') {
      const t = s.tick - h.start, active = t >= h.rise && t < h.rise + h.burn;
      if (active && p.x === h.x && p.y === h.y && p.state !== 'vanish') hitPlayer(s, h.damage);
      return t < h.rise + h.burn + h.fall;
    }
    if (h.kind === 'kunai') {
      const t = s.tick - h.start;
      if (t > h.spin) { h.fx = h.x - ((t - h.spin) * h.speed) / 40; }
      const px = Math.round(h.fx);
      if (t > h.spin && p.x === px && p.y === h.y && p.state !== 'vanish') { hitPlayer(s, h.damage, { sword: h.sword }); return false; }
      return h.fx > -1;
    }
    if (h.kind === 'nozzle') {
      if (h.cells.some(([x, y]) => p.x === x && p.y === y) && p.state !== 'vanish') hitPlayer(s, h.damage);
      return s.tick < h.until;
    }
    if (h.kind === 'mark') { // EraseMan eye marker (t3 0x67): lit, then sweeps along its path until it finds MegaMan
      if (!s.enemies.some(e => e.id === h.owner && e.hp > 0)) return false;
      if (s.tick - h.start >= h.lit) {
        h.fx += h.vx; h.fy += h.vy;
        const turn = [[0, 0, 0, 1], [0, 2, 1, 0]][h.turns]; // byte_80D1774: down at the far corner, then back along the bottom row
        if (turn && (h.vx ? (h.fx - turn[0]) * Math.sign(h.vx) >= 0 : (h.fy - turn[1]) * Math.sign(h.vy) >= 0) && Math.round(h.fy) === turn[1] && Math.round(h.fx) === turn[0]) {
          const sp = Math.abs(h.vx || h.vy) * (h.vx ? 40 : 24);
          h.fx = turn[0]; h.fy = turn[1]; h.vx = turn[2] * sp / 40; h.vy = turn[3] * sp / 24; h.turns++;
        }
      }
      h.x = Math.round(h.fx); h.y = Math.round(h.fy);
      if (h.x < 0 || h.x > 5 || h.y < 0 || h.y > 2) return false;
      if (!h.locked && p.x === h.x && p.y === h.y && p.state !== 'vanish') { // region 0x405FF01: no damage, paralysis; it keeps sliding off the field
        h.locked = true; hitPlayer(s, 0, { paralyze: STATUS_FRAMES[0x10] });
      }
      return true;
    }
    if (h.kind === 'cmissile') { // Colonel's cannon missile
      if (s.tick < h.land) return true;
      if (p.x === h.x && p.y === h.y && p.state !== 'vanish') hitPlayer(s, h.damage);
      s.effects.push({ kind: 'blast', x: h.x, y: h.y, t: 0 });
      return false;
    }
    if (h.kind === 'bx') { // a Cybeast attack object (navis.mjs bx): fixed or moving cells, ends with its owner's action or its timer
      const o = s.enemies.find(e => e.id === h.owner);
      if (!o || o.hp <= 0) return false;
      if (h.hold && o.state !== h.hold && !h.fading) { h.fading = true; h.until = Math.min(h.until, s.tick + (h.fade || 0)); }
      const t = s.tick - h.start, hurt = c => !h.hitDone && p.state !== 'vanish' && c.some(([x, y]) => p.x === x && p.y === y);
      if (h.damage) {
        const cells = h.moving ? [[Math.round(h.x + (h.vx || 0) * t), Math.round(h.y + (h.vy || 0) * t)]] : h.cells || [];
        if (hurt(cells)) { hitPlayer(s, h.damage, h.opts || {}); if (h.once) h.hitDone = true; }
      }
      if (s.tick >= h.until) {
        if (h.land) {
          if (hurt(h.land.cells)) hitPlayer(s, h.land.damage, h.land.opts || {});
          if (h.land.crack) for (const [x, y] of h.land.cells) crackPanel(s, x, y);
          for (const [x, y] of h.land.fxCells || h.land.cells) if (h.land.fx) s.effects.push({ kind: 'bfx', key: h.land.fx, seq: h.land.seq || 'burst', x, y, t: 0, life: 17, flip: !!h.draw?.flip }); else s.effects.push({ kind: 'spark', x, y, t: 0 });
          if (h.land.fx) s.effects.push({ kind: 'shake', t: 0, life: 15 });
        }
        return false;
      }
      return true;
    }
    if (h.kind === 'bxlater') { // a boss object or effect that starts later (navis.mjs)
      if (s.tick < h.at) return true;
      if (h.o || h.make) spawned.push({ kind: 'bx', start: s.tick, ...(h.o || h.make()) });
      if (h.fx) s.effects.push({ kind: 'bfx', t: 0, ...h.fx });
      return false;
    }
    if (h.kind === 'bwheel') { // Hell's Rolling wheel (t3 0xBB): drops 20 frames, then a column every step frames toward MegaMan, diagonally when he is exactly diagonal ahead (0x80DCA38)
      if (!s.enemies.some(e => e.id === h.owner && e.hp > 0)) return false;
      if (s.tick < h.land) return true;
      if (h.next === undefined) h.next = s.tick + h.step;
      if (s.tick >= h.next) {
        h.next = s.tick + h.step; const dx = p.x - h.x, dy = p.y - h.y;
        h.y += dx < 0 && Math.abs(dx) === Math.abs(dy) && dy !== 0 ? Math.sign(dy) : 0; h.x -= 1;
        if (h.x < 0) return false;
      }
      if (p.x === h.x && p.y === h.y && p.state !== 'vanish') hitPlayer(s, h.damage);
      return true;
    }
    if (h.kind === 'bshock') { // Earth Breaker (t3 0x3C): a panel a frame down the row; at the back edge the back column is hit and cracked
      if (!h.done) {
        h.x = Math.round(h.x);
        if (p.x === h.x && p.y === h.y && p.state !== 'vanish') { hitPlayer(s, h.damage); s.effects.push({ kind: 'spark', x: h.x, y: h.y, t: 0 }); return false; }
        if (h.x > 0) { h.x -= 1; return true; }
        h.done = true; s.effects.push({ kind: 'shake', t: 0, life: 40 }); s.effects.push({ kind: 'bfx', key: 'breakerfx', seq: 'burst', x: 0, y: h.y, t: 0, life: 20 });
        const col = [h.y - 1, h.y, h.y + 1].filter(y => y >= 0 && y <= 2);
        if (col.some(y => p.x === 0 && p.y === y) && p.state !== 'vanish') hitPlayer(s, h.damage); // region 4
        for (const y of col) crackPanel(s, 0, y);
        col.map(y => [rng(s), y]).sort((a, b) => a[0] - b[0]).forEach(([, y], i) => spawned.push({ kind: 'bxlater', at: s.tick + 0xE + 4 * i, fx: { key: 'smallblastfx', seq: 'burst', x: 0, y, life: 16 } })); // state 4: effect 0 on the column, shuffled, every 4 frames
      }
      return false;
    }
    if (h.kind === 'rockrain') { // t4 0x8A: a rock on MegaMan's panel (another panel of his area if he hasn't moved) every gap frames
      if (s.tick >= h.until || !s.enemies.some(e => e.id === h.owner && e.hp > 0)) return false;
      if (s.tick >= h.next) {
        h.next = s.tick + h.gap;
        let c = [p.x, p.y];
        if (h.last && h.last[0] === c[0] && h.last[1] === c[1]) {
          const free = [0, 1, 2, 3, 4, 5].flatMap(x => [0, 1, 2].map(y => [x, y])).filter(([x, y]) => sideAt(s, x, y) === 'p' && (x !== c[0] || y !== c[1]));
          if (free.length) c = free[Math.floor(rng(s) * free.length)];
        }
        h.last = c;
        spawned.push({ kind: 'rock', x: c[0], y: c[1], start: s.tick, lit: s.tick + h.lit, land: s.tick + h.lit + 25, damage: h.damage, owner: h.owner, snd: 0xD9 }); // t3 0x80 (0x80D54E2)
      }
      return true;
    }
    if (h.kind === 'estrike') { // ElementMan: a lit panel, then an elemental strike on it
      if (s.tick === h.hit && p.x === h.x && p.y === h.y && p.state !== 'vanish') hitPlayer(s, h.damage, { element: h.elem, sword: h.sword });
      if (s.tick === h.hit && h.panel) setPanel(s, h.x, h.y, h.panel);
      return s.tick < h.hit + 12;
    }
    if (h.kind === 'pressbook') { // JudgeMan's book (t3 0x6D): waits, then walks forward, stepping into MegaMan's row while he is ahead
      if (!s.enemies.some(e => e.id === h.owner && e.hp > 0)) return false;
      if (s.tick < h.go) return true;
      const turn = () => { // sub_80D2222, at each panel centre
        if (h.vx && p.x <= h.x && p.y !== h.y) { h.vx = 0; h.vy = Math.sign(p.y - h.y) * h.speed / 24; h.next = h.y + Math.sign(h.vy); }
        else { h.vy = 0; h.vx = -h.speed / 40; h.next = h.x - 1; }
      };
      if (s.tick === h.go) turn();
      h.fx += h.vx; h.fy += h.vy;
      if (h.vx ? h.fx <= h.next : (h.fy - h.next) * Math.sign(h.vy) >= 0) { if (h.vx) h.fx = h.next; else h.fy = h.next; h.x = Math.round(h.fx); h.y = Math.round(h.fy); turn(); }
      h.x = Math.round(h.fx); h.y = Math.round(h.fy);
      if (h.x < 0 || h.y < 0 || h.y > 2 || !standable(s, h.x, h.y)) return false; // off a standing panel (flag 0x10): gone
      if (p.x === h.x && p.y === h.y && p.state !== 'vanish') { hitPlayer(s, h.damage); return false; }
      return true;
    }
    if (h.kind === 'portal') { // EraseMan's ghost (t3 0x65): appears on his side with its region on, then dashes down the row
      if (!s.enemies.some(e => e.id === h.owner && e.hp > 0)) return false;
      if (s.tick < h.start) return true;
      if (s.tick >= h.dash) { h.dashing = true; h.fx = h.x0 - (s.tick - h.dash) * h.speed; h.x = Math.round(h.fx); }
      if (h.x < 0) return false;
      if (p.x === h.x && p.y === h.y && p.state !== 'vanish' && !(p.invuln > 0)) { hitPlayer(s, h.damage); return false; } // the region clears on a hit
      return true;
    }
    if (h.kind === 'mine') { // DiveMan's mine: surfaces, then shoots off down its row as a torpedo
      if (!s.enemies.some(e => e.id === h.owner && e.hp > 0)) return false;
      if (s.tick >= h.launch) h.x = h.x0 - (s.tick - h.launch) / h.step;
      if (s.tick >= h.arm && !h.done && Math.round(h.x) === p.x && h.y === p.y && p.state !== 'vanish') { h.done = true; hitPlayer(s, h.damage); return false; }
      return h.x > -1;
    }
    if (h.kind === 'shock') { // Gregar's landing: a ground shock running down MegaMan's row
      const k = Math.floor((s.tick - h.start) / h.step);
      if (k < 0) return true;
      h.x = h.x0 - k;
      if (h.x === p.x && h.y === p.y && p.state !== 'vanish' && !h.hit) { h.hit = true; hitPlayer(s, h.damage); }
      return h.x >= 0;
    }
    if (h.kind === 'hoop') return s.tick < h.until && s.enemies.some(e => e.id === h.owner && e.hp > 0);
    if (h.kind === 'lion') { // CircusMan's lion runs down the row through the hoop
      const k = Math.floor((s.tick - h.start) / h.step);
      if (k < 0) return true;
      h.x = h.x0 - k;
      if (h.x === p.x && h.y === p.y && p.state !== 'vanish') hitPlayer(s, h.damage);
      return h.x >= -1;
    }
    if (h.kind === 'clap') {
      if (s.tick === h.hit && h.cells.some(([x, y]) => p.x === x && p.y === y) && p.state !== 'vanish') hitPlayer(s, h.damage);
      return s.tick < h.hit + 10;
    }
    if (h.kind === 'torpedo') { // DiveMan's torpedo: flies to the panel MegaMan was on
      if (s.tick < h.land) return true;
      if (p.x === h.x && p.y === h.y && p.state !== 'vanish') hitPlayer(s, h.damage);
      s.effects.push({ kind: 'blast', x: h.x, y: h.y, t: 0 });
      return false;
    }
    if (h.kind === 'blast') { // BlastMan's blast: t3 0x1F steps a panel ahead every Param2 frames (h.step) until it leaves the field; t3 0x20's fire stays put (h.until)
      if (h.step) { if (h.x0 === undefined) h.x0 = h.x; h.x = h.x0 - Math.floor((s.tick - h.start) / h.step); if (h.x < 0) return false; }
      if (p.x === h.x && p.y === h.y && p.state !== 'vanish') { hitPlayer(s, h.damage); if (h.step) return false; }
      return h.step ? true : s.tick < h.until;
    }
    if (h.kind === 'fireball') { // moves a panel every h.step frames for h.left panels
      const k = Math.floor((s.tick - h.start) / h.step);
      h.x = Math.round(h.fx + h.dx * k); h.cy = h.y + h.dy * k;
      if (h.x === p.x && h.cy === p.y && p.state !== 'vanish') hitPlayer(s, h.damage);
      return k < h.left;
    }
    if (h.kind === 'junk') { // DustMan's junk cube lands on the marked panel
      if (s.tick < h.land) return true;
      if (p.x === h.x && p.y === h.y && p.state !== 'vanish') hitPlayer(s, h.damage);
      s.effects.push({ kind: 'blast', x: h.x, y: h.y, t: 0 });
      if (h.crack) { crackPanel(s, h.x, h.y); s.effects.push({ kind: 'shake', t: 0, life: 0x14 }); } // sub_80D5994
      if (h.snd != null) s.events.push({ type: 'sound', id: h.snd, game: 'bn6' });
      return false;
    }
    if (h.kind === 'scrap') {
      h.fx -= h.speed;
      if (Math.round(h.fx) === p.x && h.y === p.y && p.state !== 'vanish') { hitPlayer(s, h.damage); return false; }
      return h.fx > -1;
    }
    if (h.kind === 'missile') { // GroundMan's drill clones: wait, then fly down their row
      if (!s.enemies.some(e => e.id === h.owner && e.hp > 0)) return false;
      if (h.flying) h.fx -= 0.2;
      const x = Math.round(h.fx);
      if (h.flying && x === p.x && h.y === p.y && p.state !== 'vanish') hitPlayer(s, h.damage);
      return h.fx > -1.5;
    }
    if (h.kind === 'rock') {
      if (s.tick < h.land) return true;
      if (p.x === h.x && p.y === h.y && p.state !== 'vanish') hitPlayer(s, h.damage);
      s.effects.push({ kind: 'rockbreak', x: h.x, y: h.y, t: 0 }); if (h.snd != null) s.events.push({ type: 'sound', id: h.snd, game: 'bn6' });
      return false;
    }
    if (h.kind === 'bee') { // HoneyBomber's bee: steps a panel toward MegaMan at a time
      if (s.tick >= h.until || !s.enemies.some(e => e.id === h.owner && e.hp > 0)) return false;
      if (s.tick >= h.next) { h.next = s.tick + h.step; if (h.x !== p.x) h.x += Math.sign(p.x - h.x); else if (h.y !== p.y) h.y += Math.sign(p.y - h.y); }
      h.fx += (h.x - h.fx) * 0.3; h.fy += (h.y - h.fy) * 0.3;
      if (h.x === p.x && h.y === p.y && p.state !== 'vanish') { hitPlayer(s, h.damage); return false; }
      return true;
    }
    if (h.kind === 'bolt') { // a projectile flying along a row (virus torpedoes, Heady's head)
      if (!s.enemies.some(e => e.id === h.owner && e.hp > 0)) return false;
      if (h.turn && h.vy === undefined && h.x <= 0) { // StarFish bubble (t3 0x3D, sub_80CBAFA): at MegaMan's back column it turns toward his row (down from the top row)
        h.fx = 0; h.fy = h.y; h.vy = h.y === 0 ? 1 : Math.sign(p.y - h.y); if (h.vy) h.dx = 0;
      }
      if (h.vy) { h.fy += h.vy * h.turn / 24; h.y = Math.round(h.fy); if (h.y < 0 || h.y > 2) return false; }
      h.fx += h.dx; h.x = Math.round(h.fx);
      if (h.until && s.tick >= h.until) return false;
      if (h.x === p.x && h.y === p.y && p.state !== 'vanish' && !h.hit) { h.hit = true; hitPlayer(s, h.damage, { bubble: !!h.bubble }); if (!h.keep) return false; }
      if (h.edge && h.x < 0) { // t3 0x3C at the back edge (sub_80CB7BC): region 4 on the back column at damage >> Param3, shake 0x28
        const col = [h.y - 1, h.y, h.y + 1].filter(y => y >= 0 && y <= 2);
        s.effects.push({ kind: 'shake', t: 0, life: 40 }); s.effects.push({ kind: 'blast', x: 0, y: h.y, t: 0 });
        if (!h.hit && col.some(y => p.x === 0 && p.y === y) && p.state !== 'vanish') hitPlayer(s, h.damage >> (h.edge.shift || 0));
        if (h.edge.crack) for (const y of col) crackPanel(s, 0, y);
        return false;
      }
      return h.fx > -1.5;
    }
    if (h.kind === 'elecball') { // DarkMech (object type3 0xC0): along the row to MegaMan's column, then up or down it
      if (h.vy === undefined) {
        h.fx -= h.speed / 40;
        if (Math.abs(h.fx - p.x) * 40 <= 3) { h.fx = p.x; h.vy = p.y >= h.fy ? 1 : -1; }
      } else h.fy += h.vy * h.speed / 24;
      h.x = Math.round(h.fx); h.y = Math.round(h.fy);
      if (h.x === p.x && h.y === p.y && p.state !== 'vanish' && !(p.invuln > 0)) { hitPlayer(s, h.damage, { paralyze: h.paralyze }); s.effects.push({ kind: 'elechit', x: h.fx, y: h.fy, t: 0 }); return false; }
      return h.fx > -0.5 && h.fy > -0.5 && h.fy < 2.5;
    }
    if (h.kind === 'planebomb') { // FighterPlane bomb (object type3 0xD3): the panel flashes, then it bursts
      if (s.tick < h.burst) return true;
      if (p.x === h.x && p.y === h.y && p.state !== 'vanish') hitPlayer(s, h.damage);
      s.effects.push({ kind: 'bombblast', x: h.x, y: h.y, t: 0 }); s.events.push({ type: 'sound', id: 0xB9, game: 'bn6' }); // 0x80DFF52
      return false;
    }
    if (h.kind === 'twister') { // ElementMan's basic tornado: forward 5 panels, 2 rows across, back 6 panels
      if (!s.enemies.some(e => e.id === h.owner && e.hp > 0)) return false;
      const d = Math.max(0, (s.tick - h.start) * h.speed), [l0, l1, l2] = h.legs;
      if (d < l0) { h.fx = h.x0 - d / 40; h.fy = h.y0; }
      else if (d < l0 + l1) { h.fx = h.x0 - l0 / 40; h.fy = h.y0 + h.dy * (d - l0) / 24; }
      else if (d < l0 + l1 + l2) { h.fx = h.x0 - l0 / 40 + (d - l0 - l1) / 40; h.fy = h.y0 + h.dy * l1 / 24; }
      else return false;
      h.x = Math.round(h.fx); h.y = Math.round(h.fy);
      if (s.tick >= h.start && p.x === h.x && p.y === h.y && p.state !== 'vanish') { hitPlayer(s, h.damage); return false; } // gone once it hits
      return true;
    }
    if (h.kind === 'tornado') { // TenguMan's tornado (t3 0x47): lit, lands and stays 60 frames, then drifts for Param4 frames
      if (!s.enemies.some(e => e.id === h.owner && e.hp > 0)) return false;
      const t = s.tick - h.start;
      if (t < h.lit) { h.x = Math.round(h.fx); h.y = Math.round(h.fy); return true; }
      const m = Math.max(0, t - h.lit - 60);
      if (m >= h.move) return false;
      const px = h.fx + h.dx * h.speed * m / 40, py = h.fy + h.dy * h.speed * m / 24; // px per frame over 40 × 24 px panels
      h.drawX = px; h.drawY = py; h.x = Math.round(px); h.y = Math.round(py);
      if (h.x < 0 || h.x > 5 || h.y < 0 || h.y > 2) return false;
      if (p.x === h.x && p.y === h.y && p.state !== 'vanish') hitPlayer(s, h.damage);
      return true;
    }
    if (h.kind === 'axe') { // TomahawkMan's axe (t3 0x3A, sub_80CB45C): a full loop through the circle whose diameter runs from him to the target column, on the middle row
      const t = s.tick - h.start; if (t >= h.life) return false;
      const th = (64 + h.speed * t) / 256 * 2 * Math.PI, cx = (h.x0 + h.tx) / 2, a = h.x0 - cx;
      h.fx = cx + a * Math.sin(th); h.fy = 1 + Math.cos(th) * Math.abs(a) * 40 / 24;
      const x = Math.round(h.fx), y = Math.round(h.fy), k = x + ',' + y;
      if (k !== h.panel) { h.panel = k; h.armed = true; } // a new region on every new panel
      if (h.armed && y >= 0 && y <= 2 && p.x === x && p.y === y && p.state !== 'vanish') { h.armed = false; hitPlayer(s, h.damage, { sword: h.sword }); }
      return true;
    }
    if (h.kind === 'axewave') {
      if (s.tick >= h.start && p.x === h.x && p.y === h.y && p.state !== 'vanish') hitPlayer(s, h.damage);
      return s.tick < h.until;
    }
    if (h.kind === 'lob') { // SpoutMan water bomb: lands on the panel MegaMan stood on
      if (s.tick < h.land) return true;
      if (p.x === h.tx && p.y === h.y && p.state !== 'vanish') hitPlayer(s, h.damage, { bubble: !!h.bubble });
      s.effects.push({ kind: 'splash', x: h.tx, y: h.y, t: 0 });
      if (h.boom != null) s.events.push({ type: 'sound', id: h.boom, game: 'bn6' }); // the landing sound its object plays
      return false;
    }
    if (h.kind === 'heatflame') { // t3 0x25 (sub_80C8B80): burns `show` frames, hides `hide`, then one panel on
      if (!s.enemies.some(e => e.id === h.owner && e.hp > 0)) return false;
      if (h.live && p.x === h.x && p.y === h.y && p.state !== 'vanish') { hitPlayer(s, h.damage, { element: 'fire' }); return false; } // a flame that hits is gone
      if (--h.timer === h.hide) h.live = false;
      if (h.timer > 0) return true;
      const nx = h.x + h.dir;
      if (nx < 0 || nx > 5) { if (!h.bounce || h.back) return false; h.back = true; h.dir = -h.dir; } // at the edge: gone, or (Param1) turn back on the spot
      else { h.x = nx; if (!standable(s, h.x, h.y) || (h.back && sideAt(s, h.x, h.y) === 'e')) return false; }
      h.live = true; h.timer = h.show + h.hide; if (h.snd != null) s.events.push({ type: 'sound', id: h.snd, game: 'bn6' }); return true; // 0x80C8C14: relit on the next panel
    }
    if (h.kind === 'stream') {
      if (!s.enemies.some(e => e.id === h.owner && e.hp > 0)) return false;
      if ((s.tick - h.start) % 30 === 0 && h.cells.some(([x, y]) => p.x === x && p.y === y) && p.state !== 'vanish') hitPlayer(s, h.damage); // regions renewed every 0x1E frames
      return s.tick < h.until;
    }
    if (h.kind === 'car') { // ChargeMan's train cars; moved by ChargeMan, hit like his body
      if (!s.enemies.some(e => e.id === h.owner && e.hp > 0)) return false;
      if (Math.round(h.fx) === p.x && h.y === p.y && p.state !== 'vanish') hitPlayer(s, h.damage);
      return true;
    }
    if (h.kind === 'burst') { // beam object 0x68: the region clears once it hits
      if (!h.hit && p.x === h.x && p.y === h.y && p.state !== 'vanish') { h.hit = true; hitPlayer(s, h.damage); }
      return s.tick < h.until;
    }
    if (h.kind === 'rowbolt' || h.kind === 'colbolt') {
      const hit = h.kind === 'rowbolt' ? p.y === h.y && p.x < h.x : p.x === h.x;
      if (hit && p.state !== 'vanish') hitPlayer(s, h.damage);
      return s.tick < h.until;
    }
    if (h.kind === 'napalmbomb') { // t3 0x3A: lands 0x2D frames later; on standing ground it hits area 0x10 round the panel (0x405FF10, fire), explosions t1 0x4B
      if (s.tick < h.land) return true;
      if (h.tx > 5 || !standable(s, h.tx, h.ty)) { s.effects.push({ kind: 'puff', x: Math.min(5, h.tx), y: h.ty, t: 0 }); return false; }
      for (const [dx, dy] of [[0, 0], ...REGIONS[h.region]]) { // its own panel: the bomb's collision region 1 (0x80CC5FE)
        const x = h.tx + dx, y = h.ty + dy; if (x < 0 || x > 5 || y < 0 || y > 2) continue;
        const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true });
        s.effects.push({ kind: 'blast', x, y, t: 0 });
      }
      return false;
    }
    if (h.kind === 'bomb') {
      if (s.tick < h.land) return true;
      if (!h.place && h.tx <= 5 && standable(s, h.tx, h.y)) impactSound(s, h.srcChip); // the bomb goes off on its panel, hit or not
      if (h.special && landBN5(s, h, spawned)) return false;
      const solid = h.tx <= 5 && standable(s, h.tx, h.y);
      if (!solid) { s.effects.push({ kind: 'puff', x: h.tx, y: h.y, t: 0 }); return false; } // fell in a hole (t1 effect 1)
      const target = at(s, h.tx, h.y);
      if (h.place) { // a placed bomb: an object on the landing panel (MegaMan's side)
        if (target && h.place.obj === 'VDoll') hitEnemy(s, target, h.damage, { element: h.element, chip: true }); // t3 0x7A: region 1 in the last 5 frames
        if (target) { s.effects.push({ kind: 'puff', x: h.tx, y: h.y, t: 0 }); return false; }
        const d = h.place;
        if (d.poison) setPanel(s, h.tx, h.y, 'poison'); // object_setPanelType(4)
        s.enemies.push({ id: s.nextId++, kind: 'coil', family: d.obj, name: d.obj, owner: 'player', statusCode: d.statusCode, sprite: d.sprite, palette: 0, flip: true, x: h.tx, y: h.y, drawX: h.tx, drawY: h.y,
          hp: d.hp, maxHp: d.hp, noHp: true, anim: 'idle', animT: 0, state: 'idle', stateT: 0, flash: 0, discharge: 0, life: d.life, hitsLeft: d.hits, soaked: 0, damage: h.damage, element: h.element });
        return false;
      }
      if (h.def?.landPanel) { // BN3 IceBall / LavaBall (t3 5, 0x80D65A8): a hit on the panel, then the panel turns to ice / lava (0x80D6652 / 0x80D667A)
        if (target && target.owner !== 'player') hitEnemy(s, target, h.damage, { element: h.element, chip: true });
        if (panelType(s, h.tx, h.y) !== 'broken') setPanel(s, h.tx, h.y, h.def.landPanel);
        s.effects.push({ kind: 'puff', x: h.tx, y: h.y, t: 0 }); return false;
      }
      if (h.seed) { // seeds (t3 0x4F): the panel type over 3×3, or only the panel hit if it hit someone (sub_80CE3C4)
        if (target) hitEnemy(s, target, h.damage, { element: h.element, chip: true });
        for (const [dx, dy] of REGIONS[target ? 1 : 0xF]) {
          const x = h.tx + dx, y = h.y + dy;
          if (x >= 0 && x <= 5 && y >= 0 && y < 3 && panelType(s, x, y) !== 'broken') setPanel(s, x, y, h.seed);
        }
        s.effects.push({ kind: 'blast', x: h.tx, y: h.y, t: 0 });
        return false;
      }
      if (h.hits) { // EnergBom (t3 0x11): the landing panel is hit 3 times, 7 frames apart (sub_80C6854)
        Object.assign(h, { kind: 'multihit', x: h.tx, left: h.hits, next: s.tick, gap: 7 });
        return true;
      }
      for (const [dx, dy] of REGIONS[h.region || 1]) { // the landing area (dword_80C5D7C)
        const x = h.tx + dx, y = h.y + dy;
        if (x < 0 || x > 5 || y < 0 || y > 2) continue;
        hitEnemy(s, at(s, x, y), h.damage, { paralyze: h.paralyze, element: h.element, chip: true });
        s.effects.push({ kind: 'blast', x, y, t: 0 });
      }
      return false;
    }
    if (h.kind === 'flame') { // a burner flame (t3 0x4): hits whoever stands in it once, spreads ahead after 4 frames
      if (h.x < 0 || h.x > 5 || h.y < 0 || h.y > 2 || (!h.overHoles && !standable(s, h.x, h.y))) return false; // BN5 ElemRage (t3 0x98) only checks the field's bounds (object_isCurrentPanelValid)
      const e = at(s, h.x, h.y);
      if (e && !h.hit.includes(e.id)) { h.hit.push(e.id); hitEnemy(s, e, h.damage, { element: h.element, chip: true }); }
      const age = s.tick - h.born;
      if (age === 4 && h.spread > 0) {
        const rows = h.wide ? [h.y - 1, h.y, h.y + 1] : [h.y];
        for (const y of rows) spawned.push({ ...h, x: h.x + 1, y, born: s.tick, spread: h.spread - 1, wide: false, hit: [] });
      }
      if (age >= h.life) { if (h.crack) crackPanel(s, h.x, h.y); return false; }
      return true;
    }
    if (h.kind === 'shell') { // rolling shell (t3 0x34): hits each enemy it passes, stops at a hole or the far edge
      if (s.tick < h.start) return true; // StreamHd: the later heads wait their turn
      if (h.x > h.toX || h.x > 5 || (!h.fly && !standable(s, h.x, h.y))) return false;
      const e = at(s, h.x, h.y);
      if (e && !h.hit.includes(e.id)) { h.hit.push(e.id); hitEnemy(s, e, h.damage, { element: h.element, chip: true, bubble: h.bubble }); if (h.stopOnHit) return false; }
      h.fx += h.speed; h.x = Math.round(h.fx);
      return true;
    }
    if (h.kind === 'pulse') { // ElecPulse (t3 0x8C): its area hits each enemy once while it is held out
      for (const [dx, dy] of REGIONS[h.region]) {
        const e = at(s, h.x + dx, h.y + dy);
        if (!e || h.hit.includes(e.id)) continue;
        h.hit.push(e.id); hitEnemy(s, e, h.damage, { element: h.element, paralyze: h.paralyze, chip: true });
        if (h.pull && e.hp > 0 && !e.cells) { const nx = e.x - 1; if (nx >= 3 && !at(s, nx, e.y) && standable(s, nx, e.y)) e.x = nx; }
      }
      return s.tick - h.start < h.hold;
    }
    if (h.kind === 'widewave') { // WideShot (t3 0x3B): its column, rows y−1..y+1, hits each enemy once
      if (s.tick < h.start) return true;
      if (h.x > 5) return false;
      let struck = false; for (const dy of [-1, 0, 1]) { const e = at(s, h.x, h.y + dy); if (e && e.owner !== 'player' && !h.hit.includes(e.id)) { h.hit.push(e.id); struck = true; hitEnemy(s, e, h.damage, { element: h.element, chip: true }); } }
      if (struck && h.stop) return false; // SonicBom: gone at the first hit (t3 0x58 Param2 0)
      h.fx += h.speed; h.x = Math.round(h.fx);
      return true;
    }
    if (h.kind === 'machgun') { // MachGun: one shot per `every` frames, sweeping the nearest enemy column
      if (s.tick < h.next) return true;
      hitEnemy(s, at(s, h.col, h.row), h.damage, { element: h.element, chip: true });
      s.effects.push({ kind: 'hit', x: h.col, y: h.row, t: 0, fx: 'buster', damage: 0, jx: 0, jy: 0 });
      const r = h.row + h.dir;
      if (r < 0 || r > 2) { // the edge: turn round; step toward the nearest enemy column if it moved
        h.dir = -h.dir; const c = nearestEnemyColumn(s, p.x);
        if (c === h.col) h.row += h.dir; else h.col += c > h.col ? 1 : -1;
      } else h.row = r;
      h.next = s.tick + h.every;
      return --h.left > 0;
    }
    if (h.kind === 'needle') { // AquaNeedle: lands on the panel at its time
      if (s.tick < h.at) return true;
      hitEnemy(s, at(s, h.x, h.y), h.damage, { element: h.element, chip: true });
      s.effects.push({ kind: 'hit', x: h.x, y: h.y, t: 0, fx: 'buster', damage: 0, jx: 0, jy: 0 }); s.events.push({ type: 'sound', id: 0x1D0, game: 'bn6' }); // t3 0x50 sub_80CE690: each needle lands
      return false;
    }
    if (h.kind === 'chiptwister') { // Tornado (t3 0x31): hits its panel every `every` frames
      const age = s.tick - h.start;
      if (age < 0) return true; if (age >= h.life) return false; // frames 0, 4, … 28: 8 hits
      if (age % h.every === 0) { const e = at(s, h.x, h.y); if (e && e.owner !== 'player' && h.art) spark2(s, rng, h.x, h.y, ...h.art.spark); hitEnemy(s, e, h.damage, { element: h.element, chip: true, wind: true }); }
      return true;
    }
    if (h.kind === 'sunbeam') { // GunDelSol: a hit area every frame while the sun shines
      if (s.tick < h.start) return true;
      if (s.tick >= h.end) return false;
      if (s.tick === h.start) impactSound(s, h.srcChip); // the sun's beam (0xF9), once
      for (const e of new Set(h.area.map(([dx, dy]) => at(s, h.x + dx, h.y + dy)).filter(Boolean))) hitEnemy(s, e, h.per, { element: h.element, chip: true, quiet: true });
      return true;
    }
    if (h.kind === 'bees') { // RiskyHoney (t3 0x74): fly to the target, then cling and hit every 5 frames
      h.t++;
      if (h.on) {
        if (h.on.hp <= 0) return false;
        h.fx = h.on.x; h.fy = h.on.y;
        if ((h.t - h.from) % h.every) return true;
        hitEnemy(s, h.on, h.damage, { element: h.element, chip: true });
        return --h.hits > 0;
      }
      if (h.fx < h.tx) h.fx = Math.min(h.tx, h.fx + h.speed);
      else if (h.fy !== h.ty) h.fy += Math.sign(h.ty - h.fy) * Math.min(h.vspeed, Math.abs(h.ty - h.fy));
      else h.fx += h.speed;
      const x = Math.round(h.fx), y = Math.round(h.fy);
      if (x > 5) return false;
      const e = at(s, x, y);
      if (e) { h.on = e; h.from = h.t; hitEnemy(s, e, h.damage, { element: h.element, chip: true }); h.hits--; }
      return true;
    }
    if (h.kind === 'dollthunder') { // DollThunder: the row ahead, each enemy once while the doll shows
      if (s.tick < h.start) return true;
      if (s.tick >= h.end) return false;
      for (let x = h.x + 1; x <= 5; x++) { const e = at(s, x, h.y); if (e && !h.hit.includes(e.id)) { h.hit.push(e.id); hitEnemy(s, e, h.damage, { element: h.element, chip: true }); } }
      return true;
    }
    if (h.kind === 'hockey') { // AirHockey puck (t3 0x2E, sub_80C9AAA)
      if (++h.t % h.every) return true;
      if (h.left-- <= 0) return false;
      if (sideAt(s, h.x, h.y) === 'e') h.inside = true;
      if (h.y + h.dy < 0 || h.y + h.dy > 2) { h.dy = -h.dy; chipSnd(s, h.srcChip, 0xB6); } // sub_80C9A58 / sub_80C9AAA: off a wall
      if (h.x + h.dx < 0 || h.x + h.dx > 5) { h.dx = -h.dx; chipSnd(s, h.srcChip, 0xB6); }
      if (h.inside && sideAt(s, h.x + h.dx, h.y + h.dy) !== 'e') {
        h.dx = -h.dx;
        if (sideAt(s, h.x + h.dx, h.y + h.dy) !== 'e') return false;
      }
      h.x += h.dx; h.y += h.dy;
      if (!standable(s, h.x, h.y)) return false;
      const e = at(s, h.x, h.y);
      if (e) hitEnemy(s, e, h.damage, { element: h.element, chip: true });
      return true;
    }
    if (h.kind === 'dragon') { // the dragon's head path: down the column, one column back, up and away (t3 0xC9)
      const at_ = dragonAt(++h.t, h.col); h.pos = at_;
      if (!at_) return false;
      const x = Math.round(at_.x), y = Math.round(at_.y), key = x + ',' + y;
      if (y >= 0 && y <= 2 && x >= 0 && x <= 5 && key !== h.last) { h.last = key; const e = at(s, x, y); if (e) hitEnemy(s, e, h.damage, { element: h.element, chip: true }); }
      return true;
    }
    if (h.kind === 'raidbomb') { // AirRaid's bomb (t3 9): the panel flashes 6 frames, then the blast
      if (s.tick < h.hit) return true;
      const e = at(s, h.x, h.y); if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true });
      s.effects.push({ kind: 'raidblast', x: h.x, y: h.y, t: 0 }); return false;
    }
    if (h.kind === 'sensorlaser') { // Sensor's laser (t3 0xA0, sub_80D9434): on its panel until it hits once (status 0x10 = paralysis, byte_80D941C) or the Sensor goes
      const [x, y] = h.cells[0], e = at(s, x, y);
      if (e && e.owner !== 'player') { hitEnemy(s, e, h.damage, { element: h.element, chip: true, paralyze: val('chipParalyzeTicks') }); return false; }
      return s.tick < h.until;
    }
    if (h.kind === 'numball') return stepNumberBall(s, h);
    if (h.kind === 'snowball') return stepSnowball(s, h);
    if (h.kind === 'sandworm') { // t3 0xCB: one panel forward over 0x10 frames, a hit on entering a new panel
      const k = s.tick - h.start + 1; h.fx = h.bx - Math.min(1, k / 0x10);
      const x = Math.round(h.fx); if (x !== h.last) { h.last = x; const e = at(s, x, h.y); if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true }); }
      return k < 0x10 + 20;
    }
    if (h.kind === 'golmfist') { // t4 0x3F: lands on frame 4
      if (s.tick === h.hit) {
        if (!standable(s, h.x, h.y)) { const e = at(s, h.x, h.y); if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true }); return false; }
        for (const y of [h.y, h.y - 1, h.y + 1]) if (y >= 0 && y <= 2 && standable(s, h.x, y)) { const e = at(s, h.x, y); s.effects.push({ kind: 'bombblast', x: h.x, y, t: 0 }); if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true }); }
        s.effects.push({ kind: 'shake', t: 0, life: 0x1E });
      }
      return s.tick < h.until;
    }
    if (h.kind === 'golemhand') { // t3 0xAE: lands after 16 frames; only something on the panel sets it off
      if (s.tick === h.land && at(s, h.x, h.y)) {
        const e = at(s, h.x, h.y); if (e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true });
        for (const [dx, dy] of [[0, -1], [0, 1], [1, 0], [-1, 0], [1, -1], [-1, 1], [1, 1], [-1, -1]]) { const o = at(s, h.x + dx, h.y + dy); if (o && o.owner !== 'player') hitEnemy(s, o, 100, { chip: true }); } // lists 0xA + 0xC
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { crackPanel(s, h.x + dx, h.y + dy); s.effects.push({ kind: 'bombblast', x: h.x + dx, y: h.y + dy, t: 0 }); }
        s.effects.push({ kind: 'shake', t: 0, life: 0x2D });
      }
      return s.tick < h.until;
    }
    if (h.kind === 'colforce') { // sub_80E94F8: the next column toward MegaMan with free panels of his
      if (s.tick < h.next) return true;
      for (let x = h.col - 1; x >= 0; x--) {
        const ys = [0, 1, 2].filter(y => sideAt(s, x, y) === 'p' && standable(s, x, y) && !at(s, x, y) && !(p.x === x && p.y === y));
        if (!ys.length) continue;
        ys.forEach((y, i) => spawned.push({ kind: 'cfsoldier', owner: 'player', x, y, start: s.tick + 10 * i, damage: h.damage, element: h.element }));
        h.col = x; h.next = s.tick + 0x32; return true;
      }
      return false;
    }
    if (h.kind === 'cfsoldier') { // t3 0xCF: lands, 0x14 frames, 3 shots 10 apart, then 10 + 0xD frames
      const k = s.tick - h.start;
      if (k >= 1 + 0x14 && k <= 1 + 0x14 + 20 && (k - 1 - 0x14) % 10 === 0) spawned.push({ kind: 'colshot', owner: 'player', x: h.x + 1, y: h.y, dir: 1, damage: h.damage, element: h.element });
      return k < 1 + 0x14 + 20 + 10 + 0xD;
    }
    if (h.kind === 'soldier') { // t3 0x30: 3 shots from frame 0x30, 10 apart
      const k = s.tick - h.start;
      if (k >= 0x30 && k <= 0x30 + 20 && (k - 0x30) % 10 === 0) spawned.push({ kind: 'colshot', owner: 'player', x: h.x + h.dir, y: h.y, dir: h.dir, damage: h.damage, element: h.element });
      return k < 0x30 + 20 + 16;
    }
    if (h.kind === 'colshot') { // t3 0x12: one panel a frame, the first thing it meets
      if (h.x < 0 || h.x > 5) return false;
      const e = at(s, h.x, h.y); if (e && e.owner !== 'player') { hitEnemy(s, e, h.damage, { element: h.element, chip: true }); return false; }
      h.x += h.dir; return true;
    }
    if (h.kind === 'flmhook') { // t3 0xCA: sub_80DE984 (ROM field pixels, ROM panel numbers)
      if (h.done) return false;
      if (s.tick < h.start) return true;
      return stepHook(s, h);
    }
    if (h.kind === 'drill') { // t3 0x71 ×2: in front of MegaMan and the panel after; a hit every 0xC frames for Param2
      const k = s.tick - h.start - h.lead;
      if (k === 0 && p.state === 'chip') setAnim(p, 'drill');
      if (k >= 0 && k <= h.span && k % h.every === 0) for (const dx of [1, 2]) { const e = at(s, p.x + dx, p.y); if (e && e.owner !== 'player') { hitEnemy(s, e, h.damage, { element: h.element, chip: true }); s.effects.push({ kind: 'shake', t: 0, life: 0xC }); } }
      if (k === (h.hold ?? h.span) + 10 && p.state === 'chip') p.drillAway = s.tick;
      return k < (h.hold ?? h.span) + 20;
    }
    if (h.kind === 'formdash') { // 12 px a frame for 11 frames; the body region (t3 0xAF, Param2 1) hits once per new panel
      if (s.tick < h.at) return true;
      const k = s.tick - h.at, fx = h.x0 + (k + 1) * h.speed, x = Math.round(fx);
      if (k >= h.frames || x > 5 || !standable(s, x, h.y)) { s.effects.push({ kind: 'bfx', key: 'chargedashfx', seq: 'out', x: Math.min(5, fx), y: h.y, z: 16, t: 0, life: 16 }, { kind: 'bfx', key: 'chargedashfx', seq: 'in', x: h.x0, y: h.y, z: 16, t: 0, life: 16 }); p.drawX = null; return false; } // edge or hole: back to his panel (effects 0x12 there, 0x13 at home)
      p.drawX = fx;
      const e = at(s, x, h.y);
      if (e && e.owner !== 'player' && e.hp > 0 && h.last !== x) { h.last = x; hitEnemy(s, e, h.damage, { element: h.element, chip: true }); }
      return true;
    }
    if (h.kind === 'formcrush') { // slides 6 px a frame to the first panel holding an enemy (or the back column), smashes it 5 frames later, cracks it
      if (h.stop === null) {
        const x = Math.round(h.fx), e = at(s, x, h.y);
        if ((e && e.owner !== 'player') || h.fx >= 5) h.stop = s.tick; else h.fx = Math.min(5, h.fx + h.speed);
        return true;
      }
      if (s.tick === h.stop + 5) {
        const x = Math.round(h.fx), e = at(s, x, h.y);
        if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true }); // region 0x15050A01 for 3 frames
        if (standable(s, x, h.y)) crackPanel(s, x, h.y); s.effects.push({ kind: 'shake', t: 0, life: 20 });
      }
      return s.tick < h.stop + 30;
    }
    if (h.kind === 'formdrill') {
      if (s.tick < h.land) { p.drawX = p.x + (h.tx - p.x) * (s.tick - (h.land - 30)) / 30; return true; }
      if (s.tick === h.land) { p.home = h.home; p.x = h.tx; p.drawX = null; }
      if (s.tick >= h.drill && (s.tick - h.drill) % h.gap === 0 && (s.tick - h.drill) / h.gap < h.hits) { // t3 0x71: the panel ahead, re-armed every 0xC frames for Param2 = 24
        const e = at(s, p.x + 1, p.y); if (e && e.owner !== 'player' && e.hp > 0) { hitEnemy(s, e, h.damage, { element: h.element, chip: true }); s.effects.push({ kind: 'shake', t: 0, life: 12 }); }
      }
      return s.tick < h.back;
    }
    if (h.kind === 'vacuum') { // family 0x58 (sub_80EFD74): every field object in BattleState +0xA0 (not NameID 0xDA) is taken in, 8 at most
      if (s.tick < h.at) return true;
      const room = 8 - (p.junk || 0), junk = s.enemies.filter(o => o.kind === 'coil' && o.hp > 0 && o.family !== 'ColArmy').slice(0, room);
      for (const o of junk) o.hp = 0;
      p.junk = (p.junk || 0) + junk.length; s.events.push({ type: 'vacuum', taken: junk.length });
      return false;
    }
    if (h.kind === 'junkshot') { // t3 0xB record 6: 10 px a frame, collision type 6, break; hits the first enemy in the row
      h.fx += h.speed; const x = Math.round(h.fx);
      if (x > 5) return false;
      const e = at(s, x, h.y);
      if (e && e.owner !== 'player' && e.hp > 0 && e.kind !== 'coil') { hitEnemy(s, e, h.damage, h.feather ? { fx: 'buster' } : { chip: true, secondary: 'break' }); return false; }
      return true;
    }
    if (h.kind === 'xrock') { // t3 0x1D: falls from Z 0x68, hits on its panel from frame 35 until it lands at 42, once
      const k = s.tick - h.start, R = GROUND_ROCKS.value;
      if (k >= R.on && !h.done) { const e = at(s, h.x, h.y); if (e && e.owner !== 'player' && e.hp > 0) { h.done = true; hitEnemy(s, e, h.damage, { chip: true, secondary: 'break' }); } }
      if (k >= R.land) { s.effects.push({ kind: 'puff', x: h.x, y: h.y, t: 0 }); return false; }
      return true;
    }
    if (h.kind === 'formwave') { // t3 0x96 record 0x10: its region rides forward at 8 px a frame and is gone at the next panel centre; one hit
      if (s.tick < h.at) return true;
      const k = s.tick - h.at, x = Math.round(h.fx + k * h.speed);
      if (k > h.life || x > 5) return false;
      const foes = REGIONS[h.region].map(([dx, dy]) => at(s, x + dx, h.y + dy)).filter(e => e && e.owner !== 'player' && e.hp > 0);
      if (foes.length) { for (const e of new Set(foes)) hitEnemy(s, e, h.damage, { element: h.element, chip: true }); return false; } // the region clears on a hit
      return true;
    }
    if (h.kind === 'formbeam') { // t3 0x8B on each panel ahead: each hits once while the beam lasts
      if (s.tick < h.at) return true;
      for (const x of h.cells) { if (h.hit.includes(x)) continue; const e = at(s, x, h.y); if (e && e.owner !== 'player' && e.hp > 0) { h.hit.push(x); hitEnemy(s, e, h.damage, { element: h.element, chip: true }); } }
      return s.tick < h.until;
    }
    if (h.kind === 'soulfield') { // t3 0x75: on the panel ahead of MegaMan, following him
      if (s.tick < h.at) return true;
      const e = at(s, p.x + 1, p.y);
      if (e && e.owner !== 'player' && !h.hit.includes(e.id)) { h.hit.push(e.id); hitEnemy(s, e, h.damage, { element: h.element, chip: true, paralyze: h.paralyze }); }
      return s.tick < h.until;
    }
    if (h.kind === 'soulcapsule') { // t3 0xC
      if (s.tick < h.land) return true;
      if (h.x > 5) return false;
      if (s.tick === h.land) { const e = at(s, h.x, h.y); if (e && e.owner !== 'player') { hitEnemy(s, e, h.damage, { element: h.element, chip: true }); return false; } if (!standable(s, h.x, h.y)) return false; return true; }
      if (s.tick >= h.land + h.sit) { for (const [dx, dy] of REGIONS[4]) { const o = at(s, h.x + dx, h.y + dy); if (o && o.owner !== 'player') hitEnemy(s, o, h.damage, { element: h.element, chip: true }); } s.effects.push({ kind: 'blast', x: h.x, y: h.y, t: 0 }); return false; }
      return true;
    }
    if (h.kind === 'souldice') { // t3 5
      if (s.tick < h.land) return true;
      if (h.x > 5 || !standable(s, h.x, h.y)) return false;
      if (s.tick === h.land) { const e = at(s, h.x, h.y); if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true }); }
      if (s.tick >= h.boom) { for (const [dx, dy] of REGIONS[0xF]) { const o = at(s, h.x + dx, h.y + dy); if (o && o.owner !== 'player') hitEnemy(s, o, h.damage * h.n, { element: h.element, chip: true }); } s.effects.push({ kind: 'blast', x: h.x, y: h.y, t: 0 }); return false; }
      return true;
    }
    if (h.kind === 'soulnotes') { // t3 0x81: each note one column on, a row closer to the target
      if (s.tick < h.next) return true;
      if (h.x > 5) return false;
      if (h.y !== h.ty) h.y += h.ty > h.y ? 1 : -1;
      const e = at(s, h.x, h.y);
      s.effects.push({ kind: 'bfx', key: 'bn5note', seq: 'note', x: h.x, y: h.y, z: 12, t: 0, life: h.life, flip: true }); // the note (BN5 sprite 0x10/0x44)
      if (e && e.owner !== 'player') { hitEnemy(s, e, h.damage, { element: h.element, chip: true, paralyze: h.paralyze }); return false; }
      h.x++; h.next = s.tick + h.every; return true;
    }
    if (h.kind === 'soulshot') { // t3 0x12: a panel a frame down the row; on an enemy, its region (the panel and the one behind)
      if (s.tick < h.at) return true;
      if (h.fx > 5) return false;
      const e = at(s, h.fx, h.y);
      if (e && e.owner !== 'player') { for (const [dx, dy] of REGIONS[h.region]) { const o = at(s, h.fx + dx, h.y + dy); if (o && o.owner !== 'player') hitEnemy(s, o, h.damage, { element: h.element, chip: true }); } s.effects.push({ kind: 'blast', x: h.fx, y: h.y, t: 0 }); return false; }
      h.fx++; return true;
    }
    if (h.kind === 'bzone') { // a Beast A area: each panel's region hits once, re-armed every `rehit` frames when given
      if (s.tick < h.from) return true;
      if (!h.armed) { h.armed = h.panels.map(() => true); if (h.crack) for (const [x, y] of h.panels) crackPanel(s, x, y); }
      if (h.rehit && (s.tick - h.from) % h.rehit === 0) h.armed = h.armed.map(() => true);
      h.panels.forEach(([x, y], i) => {
        const e = at(s, x, y);
        if (h.armed[i] && e && e.owner !== 'player' && e.hp > 0) { h.armed[i] = false; hitEnemy(s, e, h.damage, { element: h.element, secondary: h.secondary, wind: h.wind, sword: h.sword, paralyze: h.paralyze, chip: true }); }
      });
      return s.tick + 1 < h.until;
    }
    if (h.kind === 'bproj' || h.kind === 'blog') { // ChargeBeast's rush (t3 0xC4) and TomahawkBeast's logs (t3 0x32 Param1 4): once per new panel
      if (s.tick < h.at) return true;
      if (h.kind === 'bproj') h.fx += h.speed;
      else if (h.phase === 0) { h.fx += h.speed; if (h.fx >= 5) { h.fx = 5; h.phase = 1; } }
      else if (h.phase === 1) { h.fy += h.dy * h.cross; if (h.dy > 0 ? h.fy >= 2 : h.fy <= 0) { h.fy = h.dy > 0 ? 2 : 0; h.phase = 2; } }
      else h.fx -= h.speed;
      const x = Math.round(h.fx), y = Math.round(h.fy ?? h.y), key = x * 8 + y;
      if (x < 0 || x > 5) return false;
      if (h.last !== key) {
        h.last = key; const e = at(s, x, y);
        if (e && e.owner !== 'player' && e.hp > 0) hitEnemy(s, e, h.damage, { element: h.element, secondary: h.secondary, chip: true });
        if (h.kind === 'blog' && sideAt(s, x, y) === 'e' && standable(s, x, y)) setPanel(s, x, y, 'grass'); // sub_80CA510: panel type 6
      }
      return true;
    }
    if (h.kind === 'bdrill') { // GroundBeast (family 0x1A): two t3 0xAF bodies, his panel and 0x3A px ahead
      if (s.tick < h.at) return true;
      if (h.end !== null) { if (s.tick >= h.end) { p.drawX = null; p.invuln = 0; if (p.chip) p.chip.lock = p.stateT; return false; } return true; }
      h.px += h.v; if (h.k < h.accel) { h.v++; h.k++; }
      const fx = h.x0 + h.px / 40; p.drawX = fx;
      [fx, fx + h.ahead / 40].forEach((bx, i) => {
        const x = Math.round(bx); if (x > 5 || h.last[i] === x) return; h.last[i] = x;
        const e = at(s, x, h.y); if (e && e.owner !== 'player' && e.hp > 0) hitEnemy(s, e, h.damage, { element: null, secondary: h.secondary, chip: true });
      });
      if (Math.round(fx) > 5) { h.end = s.tick + h.back; p.drawX = 7; }
      return true;
    }
    if (h.kind === 'bjump') { // SlashBeast (family 0x4C): jump before the target, slash, back
      const k = s.tick - h.t0, d = h.def;
      if (k === d.jump) {
        const t = beastTarget(s), spot = lockOnSpot(s, t && t.y === p.y ? 2 : 0xB, t); // sub_80EEFBC
        if (spot) [p.x, p.y] = spot;
      }
      if (k === d.slash) spawned.push({ kind: 'formarea', owner: 'player', at: s.tick, x: p.x + 1, y: p.y, region: 1, damage: h.damage, element: null, sword: true, secondary: 'sword' });
      if (k === d.ret) { p.x = h.x0; p.y = h.y0; return false; }
      return true;
    }
    if (h.kind === 'bjunk') { // DustBeast (family 0x50, sub_80EF3F4)
      const d = h.def, k = s.tick - h.at;
      if (h.list === null && k >= d.first - 5) {
        const all = REGIONS[0xF].map(([dx, dy]) => [h.x0 + dx, h.y0 + dy]).filter(([x, y]) => x >= 0 && x <= 5 && y >= 0 && y <= 2);
        let list = all;
        if (all.length !== 6) { const foe = all.filter(([x, y]) => at(s, x, y)), rest = shuffle(s, all.filter(([x, y]) => !at(s, x, y))); list = [...foe, ...rest]; }
        h.list = [...shuffle(s, list.slice(0, 6)), ...list.slice(6)];
      }
      for (let i = 0; i < d.count; i++) if (k === d.first + i * d.every + d.flight) {
        const c = h.list?.[d.count - 1 - i]; if (!c) continue; const [x, y] = c;
        const e = at(s, x, y);
        if (standable(s, x, y) || e) { crackPanel(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: null, secondary: h.secondary, chip: true }); s.effects.push({ kind: 'shake', t: 0, life: 0xF }); }
      }
      return k < d.lock;
    }
    if (h.kind === 'formarea') { // a one-frame collision region (object_spawnCollisionRegion)
      if (s.tick < h.at) return true;
      if (h.fx) s.effects.push({ kind: 'bfx', t: 0, x: h.x, y: h.y, ...h.fx });
      const foes = REGIONS[h.region].map(([dx, dy]) => at(s, h.x + dx, h.y + dy)).filter(e => e && e.owner !== 'player' && e.hp > 0);
      for (const e of new Set(foes)) hitEnemy(s, e, h.damage, { element: h.element, chip: true, sword: h.sword, secondary: h.secondary, push: h.push, fx: h.hitFx });
      if (h.crack && h.x <= 5) { crackPanel(s, h.x, h.y); s.effects.push({ kind: 'shake', t: 0, life: h.shake || 0x1E }); }
      return false;
    }
    if (h.kind === 'poltergeist') { // each field object flies at the nearest enemy (not simulated frame by frame)
      if (s.tick < h.at) return true;
      const objs = s.enemies.filter(e => e.kind === 'coil' && e.hp > 0);
      for (const o of objs) {
        const foes = s.enemies.filter(e => e.kind !== 'coil' && e.hp > 0 && e.owner !== 'player').sort((a, b) => (Math.abs(a.x - o.x) + Math.abs(a.y - o.y)) - (Math.abs(b.x - o.x) + Math.abs(b.y - o.y)));
        if (!foes.length) break;
        hitEnemy(s, foes[0], h.damage, { element: h.element, chip: true }); o.hp = 0;
      }
      if (objs.length) s.enemies = s.enemies.filter(e => !objs.includes(e));
      return false;
    }
    if (h.kind === 'windrack') { // sub_80EE1AC at counter 0xC
      if (s.tick < h.at) return true;
      const x = p.x + 1;
      for (const y of [p.y, p.y - 1, p.y + 1]) { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true }); }
      if (x <= 5) for (const y of [0, 1, 2]) spawned.push({ kind: 'windgust', owner: 'player', fx: x, y, dir: 1, anySide: true, hidden: true, hit: [] });
      return false;
    }
    if (h.kind === 'elemsword') { // sub_80EEC08: each of the first four enemies that qualifies, its panel ± one row
      if (s.tick < h.at) return true;
      const foes = s.enemies.filter(e => e.owner !== 'player' && e.hp > 0 && e.kind !== 'coil').slice(0, 4), cells = [];
      for (const e of foes) {
        const para = e.paralyzed > 0, pan = ['grass', 'ice', 'volcano'].includes(panelType(s, e.x, e.y));
        if (h.when === 'paralyzed' ? para : h.when === 'panel' ? pan : para || pan) for (const y of [e.y, e.y - 1, e.y + 1]) cells.push([e.x, y]);
      }
      const done = new Set(); for (const [x, y] of cells) { const o = at(s, x, y); if (o && o.owner !== 'player' && !done.has(o.id)) { done.add(o.id); hitEnemy(s, o, h.damage, { element: h.element, chip: true, sword: true }); } }
      return false;
    }
    if (h.kind === 'moonblade') { // t3 0x85: one panel round MegaMan a frame (byte_80D5D24)
      const k = s.tick - h.start; if (k < 0) return true;
      if (k < 8) { const [dx, dy] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]][k]; const e = at(s, p.x + dx, p.y + dy); if (e && e.owner !== 'player' && !h.hit.includes(e.id)) { h.hit.push(e.id); hitEnemy(s, e, h.damage, { element: h.element, chip: true, sword: true }); } }
      return k < 9;
    }
    if (h.kind === 'magcoil') { // t3 0x95: every 0xF frames, enemies 1 row off within 3 columns are drawn into its row
      const k = s.tick - h.start; if (k < 0) return true;
      if (k % h.every === 4) for (const [dy, pull] of [[-1, 1], [1, -1]]) for (let x = h.x; x < h.x + 3; x++) {
        const e = at(s, x, h.y + dy); if (!e || e.owner === 'player' || e.kind === 'coil' || e.cells) continue;
        if (!at(s, x, e.y + pull) && standable(s, x, e.y + pull)) { e.y += pull; e.drawY = e.y; }
      }
      return k < h.life;
    }
    if (h.kind === 'copyshot') { // t3 0x28: one panel a frame; marks the first enemy it meets
      if (s.tick < h.at) return true;
      if (h.x < 0 || h.x > 5) return false;
      const e = at(s, h.x, h.y); if (e && e.owner !== 'player' && e.kind !== 'coil') { s.copyDmg = { target: e.id, until: s.tick + 0xB4, last: 0, now: 0 }; return false; }
      h.x++; return true;
    }
    if (h.kind === 'batshot') { // t3 0x1: a panel every 2 frames, gone at the first hit
      if (s.tick < h.at) return true;
      if (h.x < 0 || h.x > 5) return false;
      const e = at(s, h.x, h.y); if (e && e.owner !== 'player') { hitEnemy(s, e, h.damage, { element: h.element, chip: true, fx: 'buster' }); return false; }
      if (++h.n % 2 === 0) h.x++; return true;
    }
    if (h.kind === 'darkmetr') { // DarkMetr (t4 0x46, not a time stop): a meteor on a random living enemy at once, then every 10 frames
      if (s.tick < h.next) return true;
      const foes = s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil');
      if (foes.length) { const e = foes[Math.floor(rng(s) * foes.length)]; let [x, y] = [e.x, e.y];
        if (h.jitter && [1, 2, 9, 11, 12, 14].includes(Math.floor(rng(s) * 16))) { const opts = [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => a >= 0 && a <= 5 && b >= 0 && b <= 2); if (opts.length) [x, y] = opts[Math.floor(rng(s) * opts.length)]; } // Astroid: 0x80E59B6
        spawned.push({ kind: 'darkmeteor', owner: 'player', x, y, start: s.tick, land: s.tick + h.up + h.down, damage: h.damage, element: h.element, panel: h.panel }); }
      h.next = s.tick + h.every;
      return --h.left > 0;
    }
    if (h.kind === 'darkmeteor') { // t3 0x56 Param1 4: 0x1E frames up high, 0x10 frames down, region 1 on a standing panel, shake 15, the panel breaks
      if (s.tick < h.land) return true;
      if (standable(s, h.x, h.y)) {
        const e = at(s, h.x, h.y); if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true });
        s.effects.push({ kind: 'blast', x: h.x, y: h.y, t: 0 }, { kind: 'shake', t: 0, life: 15 });
      }
      if (h.panel === 'crack') crackPanel(s, h.x, h.y); else if (h.panel !== 'none') breakPanel(s, h.x, h.y); return false;
    }
    if (h.kind === 'hotbody') { // BN5 t4 0x57: a wave every 0x1E frames from the last wave's panels to the 8 round them holding foes
      const p = s.player, k = s.tick - h.start;
      if (k % h.every !== 0) return true;
      const end = () => { if (p.state === 'chip' && chipBehaviour(p.chip?.name)?.kind === 'hotbody') p.chip.lock = p.stateT + 5; return false; };
      if (--h.left < 0) return end();
      const next = [];
      for (const [x0, y0] of h.lit) for (const [dx, dy] of [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]]) {
        const x = x0 + dx, y = y0 + dy; if (x < 0 || x > 5 || y < 0 || y > 2 || h.done.some(([a, b]) => a === x && b === y) || !standable(s, x, y)) continue;
        const e = at(s, x, y); if (!e || e.owner === 'player') continue;
        h.done.push([x, y]); next.push([x, y]); s.effects.push({ kind: 'hotflame', x, y, t: 0 });
        hitEnemy(s, e, h.damage, { element: h.element, chip: true });
      }
      h.lit = next; return next.length ? true : end();
    }
    if (h.kind === 'sidebub') { // BN5 t3 0x8F (0x80D8484): 0xF frames in place, then a panel every params[1] frames, forward and up / down; the row turns at the top and bottom rows; it goes at the first body it touches
      if (s.tick < h.start) return true;
      const k = s.tick - h.start, foe = at(s, h.x, h.y);
      if (foe && foe.owner !== 'player' && foe.kind !== 'coil') { hitEnemy(s, foe, h.damage, { element: h.element, chip: true }); return false; }
      if (k < 0xF) return true;
      const t = (k - 0xF) % h.per, n = Math.floor((k - 0xF) / h.per);
      if (t === 0) { if (n > 0) { h.x = h.x0 + 1; h.y = h.y0 + h.dir; if (h.y !== 1) h.dir = -h.dir; } h.x0 = h.x; h.y0 = h.y; h.dx0 = h.dir; }
      const f = (t + 1) / h.per; h.fx = h.x0 + f; h.fy = h.y0 + h.dx0 * f;
      if (t + 1 === h.per >> 1) { h.x = h.x0 + 1; h.y = h.y0 + h.dx0; } // the panel changes halfway (0x800C6B4)
      return h.x <= 5 && h.fx < 6 && h.y >= 0 && h.y <= 2;
    }
    if (h.kind === 'elcreel') { // BN5 t3 0xA4 (0x80DABBC): 8 px a frame down the row; on its first body: 5 frames, then wires to the bodies above, below, behind and ahead of it (0x80DACF4), each hit once, and the target hit again once per wire, every 5 frames
      if (s.tick < h.start) return true;
      if (h.phase === 'fly') {
        h.fx += 8 / 40; h.x = Math.round(h.fx);
        const foe = h.x <= 5 ? at(s, h.x, h.y) : null;
        if (foe && foe.owner !== 'player' && foe.kind !== 'coil') { hitEnemy(s, foe, h.damage, { element: h.element, chip: true }); h.phase = 'hold'; h.at = s.tick + 5; h.target = foe.id; h.fx = h.x; }
        return h.fx < 6.5;
      }
      if (h.phase === 'hold' && s.tick >= h.at) {
        h.left = 0;
        for (const [dx, dy, a] of [[0, -1, 'wirev'], [1, 0, 'wireh'], [0, 1, 'wirev'], [-1, 0, 'wireh']]) {
          const x = h.x + dx, y = h.y + dy, foe = x >= 0 && x <= 5 && y >= 0 && y <= 2 ? at(s, x, y) : null;
          if (!foe || foe.owner === 'player' || foe.kind === 'coil') continue;
          hitEnemy(s, foe, h.damage, { element: h.element, chip: true }); h.left++;
          s.effects.push({ kind: 'elcwire', x: h.x + dx / 2, y: h.y + dy / 2, anim: a, t: 0 });
        }
        h.phase = 'zap'; h.at = s.tick + 1;
      }
      if (h.phase === 'zap' && s.tick >= h.at) {
        if (h.left-- <= 0) return false;
        const foe = s.enemies.find(e => e.id === h.target && e.hp > 0 && e.x === h.x && e.y === h.y);
        if (foe) hitEnemy(s, foe, h.damage, { element: h.element, chip: true });
        h.at = s.tick + 5;
      }
      return true;
    }
    if (h.kind === 'boxer') { // BN5 t4 0x64 (0x80E7CE0): 3 rounds over rows 2, 1, 3 (game), a fist every 12 frames; 0x80E7D86: the first enemy body ahead in the row, else a random panel of the row ahead
      if (s.tick < h.start || (s.tick - h.start) % 12) return true;
      const y = [1, 0, 2][h.n % 3], seen = []; let tx = null;
      for (let x = s.player.x + 1; x <= 5; x++) { seen.push(x); const e = at(s, x, y); if (e && e.owner !== 'player' && e.kind !== 'coil') { tx = x; break; } }
      if (tx === null && seen.length) tx = seen[Math.floor(rng(s) * seen.length)];
      if (tx !== null) spawned.push({ kind: 'firefist', owner: 'player', x: tx, y, hit: s.tick + 10, until: s.tick + 10 + 0x26, damage: h.damage, element: h.element });
      return ++h.n < 9;
    }
    if (h.kind === 'cacdanc') { // BN5 t4 0x65 (0x80E7E30): a cactus every 0xF frames, 12 in all, on a random enemy body panel or (half the time) a floor panel beside it (0x80E7EAC); t3 0xB1 drops from 160 px (0x4000 a frame²) and hits where it lands
      const k = s.tick - h.start;
      if (k >= 0 && k % 0xF === 0 && h.n < 12) {
        h.n++;
        const c = []; for (const e of s.enemies) if (e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil' && sideAt(s, e.x, e.y) === 'e') c.push([e.x, e.y]);
        if (c.length) { let [x, y] = c[Math.floor(rng(s) * c.length)]; if (rng(s) < 0.5) { const nb = [[x + 1, y], [x - 1, y]].filter(([a, b]) => a >= 0 && a <= 5 && standable(s, a, b)); if (nb.length) [x, y] = nb[Math.floor(rng(s) * nb.length)]; } h.drops.push({ x, y, t: 0 }); }
      }
      for (const d of h.drops) if (!d.done) { d.t++; if (d.t === CACT_FALL) { const e = at(s, d.x, d.y); if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true }); d.done = true; s.effects.push({ kind: 'puff', x: d.x, y: d.y, t: 0 }); } }
      return h.n < 12 || h.drops.some(d => !d.done);
    }
    if (h.kind === 'wavepit') { // BN5 t3 0xA5 (0x80DADBC): hits its panel, and 0x15 frames later the next one starts on the panel ahead if that panel has a floor; each lasts its 27-frame animation
      if (s.tick < h.start) return true;
      const k = s.tick - h.start;
      if (k === 0) {
        if (h.x > 5 || (!h.mud && !standable(s, h.x, h.y))) return false;
        const foe = at(s, h.x, h.y); if (foe && foe.owner !== 'player' && foe.kind !== 'coil') hitEnemy(s, foe, h.damage, { element: h.element, chip: true });
      }
      if (k === 0x15 && h.x < 5) spawned.push({ ...h, x: h.x + 1, start: s.tick + 1, mud: false });
      return k < 27;
    }
    if (h.kind === 'cactbal') { // BN5 t3 0x5E (0x80D1A88): a 2-panel jump (0xF frames), then 1-panel hops (0xA) counted in +0x60; a hit ends the first jump and any hop back; otherwise once 4 hops have started it ends, else it hops back one panel and comes again; re-armed on each new panel
      if (s.tick < h.start) return true;
      h.legT++;
      const f = Math.min(1, h.legT / h.legN); h.fx = h.from + (h.to - h.from) * f; h.z = 0.125 * h.legT * (h.legN - h.legT) + (h.legN === 0xF ? 16 * (1 - f) : 0); // 0x80012CC: gravity 0x4000 a frame; the first jump starts 16 px up
      const x = Math.round(h.fx);
      if (x !== h.x) { h.x = x; h.lastHit = null; }
      if (h.x < 0 || h.x > 5) return false;
      const foe = at(s, h.x, h.y);
      if (foe && foe.owner !== 'player' && foe.kind !== 'coil' && h.lastHit !== h.x) {
        hitEnemy(s, foe, h.damage, { element: h.element, chip: true }); h.lastHit = h.x;
        if (h.legN === 0xF || h.back || h.hops >= 4) return false;
        h.from = h.x; h.to = h.x - 1; h.legT = 0; h.legN = 0xA; h.back = true; return true;
      }
      if (h.legT >= h.legN) { // landed (0x800B370: the panel must have a floor)
        h.x = h.to; h.fx = h.to; if (!standable(s, h.x, h.y)) return false;
        h.hops++; h.back = false; h.from = h.x; h.to = h.x + 1; h.legT = 0; h.legN = 0xA; snd5(s, 0xF6); // 0x80D1BC6: each hop
      }
      return true;
    }
    if (h.kind === 'woodnose') { // BN5 t3 0xA6 (0x80DAFC4): 6 px a frame down the row, 10 damage to the first body; then (or at the edge) 0x80DB096 grows a branch in every row with an enemy in the back two columns (MegaMan's row if none)
      if (s.tick < h.start) return true;
      h.px += 6; h.x = pxPanel(h.px);
      const foe = h.x <= 5 ? at(s, h.x, h.y) : null, hit = foe && foe.owner !== 'player' && foe.kind !== 'coil';
      if (hit) hitEnemy(s, foe, 10, { element: h.element, chip: true });
      if (!hit && h.px <= 150) return true;
      let n = 0;
      for (let y = 0; y < 3; y++) for (const x of [4, 5]) { const e = at(s, x, y); if (e && e.owner !== 'player' && e.kind !== 'coil') { spawned.push({ kind: 'branch', owner: 'player', y, start: s.tick + 1, hit: [], damage: h.damage, element: h.element, srcChip: h.srcChip }); n++; break; } }
      if (!n) spawned.push({ kind: 'branch', owner: 'player', y: s.player.y, start: s.tick + 1, hit: [], damage: h.damage, element: h.element, srcChip: h.srcChip });
      return false;
    }
    if (h.kind === 'branch') { // BN5 t3 0xA7 (0x80DB124): grows from the far edge into the back two columns of its row, hits both at frame 6, gone 0xE + 30 frames after
      if (s.tick < h.start) return true;
      const k = s.tick - h.start;
      if (k === 0) snd5(s, 0x125); // 0x80DB188
      if (k === 6) for (const x of [5, 4]) { const e = at(s, x, h.y); if (e && e.owner !== 'player' && e.kind !== 'coil' && !h.hit.includes(e.id)) { h.hit.push(e.id); hitEnemy(s, e, h.damage, { element: h.element, chip: true }); } }
      return k < 0xE + 30;
    }
    if (h.kind === 'cusvolt') { // BN5 t3 0xB8 (0x80DD3D0): 40 px ahead of MegaMan, following him; one hit, re-armed when its panel changes
      if (s.tick < h.start) return true;
      const p = s.player, x = p.x + 1, y = p.y, key = x + ',' + y;
      h.x = x; h.y = y;
      if (h.last !== key && x <= 5) { const foe = at(s, x, y); if (foe && foe.owner !== 'player' && foe.kind !== 'coil') { hitEnemy(s, foe, h.damage, { element: h.element, chip: true }); h.last = key; } }
      return s.tick < h.end;
    }
    if (h.kind === 'crsshot') { // BN5 t3 0xA8 (0x80DB258): 20 px a frame down the row; on a body it stops, bursts 8 frames later (0x8016B9E) and is gone 4 after
      if (h.hitAt != null) {
        if (s.tick === h.hitAt) { const foe = at(s, h.x, h.y); if (foe && foe.owner !== 'player' && foe.kind !== 'coil') hitEnemy(s, foe, h.damage, { chip: true }); }
        return s.tick < h.hitAt + 4;
      }
      const foe = h.x <= 5 ? at(s, h.x, h.y) : null;
      if (foe && foe.owner !== 'player' && foe.kind !== 'coil') { h.hitAt = s.tick + 8; h.burstT = s.tick; h.fx = h.x; return true; }
      h.fx += 20 / 40; h.x = Math.round(h.fx);
      return h.fx < 6.5;
    }
    if (h.kind === 'aqwhirl') { // BN5 t3 0x5D: down, forward to a column with an enemy, up, back, down — each to the edge
      if (s.tick < h.start) return true;
      const legs = [[0, 1], [1, 0], [0, -1], [-1, 0], [0, 1]], [dx, dy] = legs[h.leg];
      const enter = (x, y) => { h.x = x; h.y = y; const e = at(s, x, y); if (e && e.owner !== 'player' && e.kind !== 'coil') { hitEnemy(s, e, h.damage, { element: h.element, chip: true }); if (standable(s, x, y)) setPanel(s, x, y, 'sea'); } };
      if (!h.moving) { // the next panel of this leg, or the next leg
        const nx = h.x + dx, ny = h.y + dy, colFoe = dx === 1 && [0, 1, 2].some(y => { const e = at(s, h.x, y); return e && e.owner !== 'player' && e.kind !== 'coil'; });
        if (nx < 0 || nx > 5 || ny < 0 || ny > 2 || (h.leg === 1 && colFoe && h.x !== h.startX)) { if (++h.leg >= legs.length) return false; return true; }
        h.moving = { to: [nx, ny], t: 0, T: Math.ceil((dx ? 40 : 24) / h.v) };
        if (h.last === null) { h.startX = h.x; h.last = true; enter(h.x, h.y); }
      }
      const M = h.moving; M.t++; const f = Math.min(1, M.t / M.T);
      h.fx = h.x + (M.to[0] - h.x) * f; h.fy = h.y + (M.to[1] - h.y) * f;
      if (f >= 1) { h.moving = null; enter(M.to[0], M.to[1]); }
      return true;
    }
    if (h.kind === 'crakout') { // BN5 t3 0x18: breaks its panel (a taken one cracks)
      if (s.tick < h.at) return true;
      for (const [x, y] of h.cells) if (x >= 0 && x <= 5 && y >= 0 && y <= 2) { breakPanel(s, x, y); s.effects.push({ kind: 'crakout', x, y, t: 0, life: 0x12 }); }
      return false;
    }
    if (h.kind === 'voltz') { // BN5 t3 0x90: falls 0xA0 px at 4 a frame, lights 0xA, shocks, stays 0x1E, blinks 0x1E
      const k = s.tick - h.start;
      if (k === 0x28 + 0xA) for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const x = h.x + dx, y = h.y + dy; if (x >= 0 && x <= 5 && y >= 0 && y <= 2 && sideAt(s, x, y) !== 'p') spawned.push({ kind: 'vbolt', owner: 'player', x, y, dx, dy, start: s.tick, every: h.every, hit: [], damage: h.damage, element: h.element, srcChip: h.srcChip }); }
      return k < 0x28 + 0xA + 0x1E + 0x1E;
    }
    if (h.kind === 'vbolt') { // BN5 t3 0x92: hits its panel for every + 5 frames; every frames in, the next one on
      const k = s.tick - h.start, e = at(s, h.x, h.y);
      if (e && e.owner !== 'player' && !h.hit.includes(e.id)) { h.hit.push(e.id); hitEnemy(s, e, h.damage, { element: h.element, chip: true }); }
      if (k === h.every) { const x = h.x + h.dx, y = h.y + h.dy; if (x >= 0 && x <= 5 && y >= 0 && y <= 2 && sideAt(s, x, y) !== 'p') spawned.push({ ...h, x, y, start: s.tick, hit: [] }); }
      return k < h.every + 5;
    }
    if (h.kind === 'skull') { // BN5 t3 0x88: its body confuses for 0x1E frames; the next one heads for the nearest enemy
      if (s.tick < h.start) return true;
      const k = s.tick - h.start, inField = h.x >= 0 && h.x <= 5 && h.y >= 0 && h.y <= 2, e = inField ? at(s, h.x, h.y) : null;
      if (e && e.owner !== 'player' && !h.hit.includes(e.id)) { h.hit.push(e.id); hitEnemy(s, e, h.damage, { element: h.element, chip: true }); if (e.hp > 0 && e.kind !== 'coil') e.confused = Math.max(e.confused || 0, STATUS_FRAMES[0x20]); }
      if (k === h.every && h.left > 0) { // 0x80D7356: ahead, up, down — the fewest steps to a panel holding an enemy body
        const dist = (dx, dy) => { for (let n = 1, x = h.x + dx, y = h.y + dy; x >= 0 && x <= 5 && y >= 0 && y <= 2; n++, x += dx, y += dy) { const o = at(s, x, y); if (o && o.owner !== 'player' && o.kind !== 'coil') return n; } return 0xFF; };
        let best = [1, 0], d = dist(1, 0); for (const v of [[0, -1], [0, 1]]) { const n = dist(...v); if (n < d) { d = n; best = v; } }
        spawned.push({ ...h, x: h.x + best[0], y: h.y + best[1], start: s.tick, left: h.left - 1, hit: [] });
      }
      return k < 0x1E;
    }
    if (h.kind === 'markcursor') { // BN5 t4 0x44 (0x80E5544): sweeps until an enemy body is under it
      const p = s.player;
      if (h.lock) { // MegaMan's cannon (family 0x4E state 4): the shot at counter 0xF
        if (!h.fired && s.tick >= h.fireAt) { h.fired = true; const e = at(s, h.lock[0], h.lock[1]); if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true }); s.effects.push({ kind: 'blast', x: h.lock[0], y: h.lock[1], t: 0 }); }
        return s.tick < h.fireAt + 8;
      }
      const end = () => { if (p.state === 'chip' && p.chip?.name && chipBehaviour(p.chip.name)?.kind === 'markcan') p.chip.lock = p.stateT; return false; };
      const tipX = pxPanel((h.cx >> 16) + 0x78), tipY = pyRow(h.cy >> 16);
      if (tipX < 0 || tipX > 5 || tipY < 0 || tipY > 2) return end();
      if (h.timer < 0) h.timer = 0x10;
      if (--h.timer < 0) { h.timer = 0x10; if (--h.sweeps <= 0) return end(); h.cx += 0x28 << 16; h.da = -h.da; h.base = ((h.base >> 16) + 0x17F) << 16; h.ang = h.base; return true; }
      h.ang += h.da; const a = (h.ang >> 16) & 0xFF;
      h.fx = (h.cx + COS256(a) * 0x78 * 256) / 0x10000; h.fy = (h.cy + SIN256(a) * 0x78 * 256) / 0x10000;
      const x = pxPanel(h.fx), y = pyRow(h.fy), e = x >= 0 && x <= 5 && y >= 0 && y <= 2 ? at(s, x, y) : null;
      if (e && e.owner !== 'player' && e.kind !== 'coil') { // locked (status 1): sound 0xBD, the cannon
        h.lock = [x, y]; h.fireAt = s.tick + 1 + 0xF;
        if (p.state === 'chip') { p.chip.lock = p.stateT + 1 + 0x1D + 4; p.stateT = Math.max(0, p.stateT); setAnim(p, 'cannon'); p.markFrom = p.stateT; }
        s.events.push({ type: 'markLock', x, y });
      }
      return true;
    }
    if (h.kind === 'pulsar') { // BN5 t3 0x6A
      if (s.tick < h.start) return true;
      h.px += h.v; const x = pxPanel(h.px);
      if (h.slow == null) {
        if (x < 0 || x > 5) return false;
        const e = at(s, x, h.y); if (e && e.owner !== 'player' && e.kind !== 'coil') { hitEnemy(s, e, h.damage, { element: h.element, chip: true, hitFlags: 1 }); h.hitAt = [x, h.y]; h.slow = 8; h.v = 2; }
        return true;
      }
      if (--h.slow >= 0) return true;
      s.effects.push({ kind: 'blast', x: h.hitAt[0], y: h.hitAt[1], t: 0 }); snd5(s, 0xF3); // 0x80D3456
      for (const [dx, dy] of REGIONS[0x10]) { const cx = h.hitAt[0] + dx, cy = h.hitAt[1] + dy; if (cx < 0 || cx > 5 || cy < 0 || cy > 2) continue; const e = at(s, cx, cy); if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true, hitFlags: 0, paralyze: STATUS_FRAMES[0x10] }); }
      return false;
    }
    if (h.kind === 'shakey') { // BN5 t3 0x68: the panel it stands on must hold no one; then on a sine
      if (s.tick < h.start) return true;
      const x0 = pxPanel(h.fx / 0x10000), y0 = h.row + (h.dy ?? 0);
      if (y0 < 0 || y0 > 2 || x0 < 0 || x0 > 5) return false;
      const e = at(s, x0, y0);
      if (h.pierce) { const k = x0 * 3 + y0; if (e && e.owner !== 'player' && h.last !== k) { hitEnemy(s, e, h.damage, { element: h.element, chip: true }); h.last = k; } } // ShakPar (params[1] 1): re-armed on each new panel (0x80D30FA), never stops
      else if (e) { if (e.owner !== 'player' && e.kind !== 'coil') hitEnemy(s, e, h.damage, { element: h.element, chip: true }); return false; }
      h.ang = (h.ang + h.step) & 0xFFFF; h.fx += h.v;
      const off = Math.floor(SIN256(h.ang >> 8) * 0x18 * 256 / 0x10000); h.off = off;
      h.dy = Math.trunc((0x0C + off + 0x18 * 8) / 0x18) - 8; // the row from the height (0x800C660)
      const x = pxPanel(h.fx / 0x10000); return x >= 0 && x <= 5;
    }
    if (h.kind === 'pslash') { // a slash later in a chip's action (BN5 Katana's second, Slasher's)
      if (s.tick < h.at) return true;
      for (const [dx, dy] of h.cells) { const x = h.x + dx, y = h.y + dy; if (x >= 0 && x <= 5 && y >= 0 && y <= 2) hitEnemy(s, at(s, x, y), h.damage, { element: h.element, chip: true, hitFlags: h.hitFlags }); }
      s.effects.push({ kind: 'slash', x: h.x, y: h.y, t: 0, area: h.fx, flip: true });
      return false;
    }
    if (h.kind === 'quake') { // BN5 t3 0x51: lands, cracks a standing panel, hits its region (1 over a hole)
      if (s.tick < h.hit) return true;
      const solid = standable(s, h.x, h.y);
      if (solid) { s.effects.push({ kind: 'shake', t: 0, life: 0x23 }); crackPanel(s, h.x, h.y); }
      for (const [dx, dy] of REGIONS[solid ? h.region : 1]) { const x = h.x + dx, y = h.y + dy, e = x >= 0 && x <= 5 && y >= 0 && y <= 2 ? at(s, x, y) : null; if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true }); }
      s.effects.push({ kind: 'blast', x: h.x, y: h.y, t: 0 });
      return false;
    }
    if (h.kind === 'geyser') { // BN5 t3 0x42 / 0x43: 2 frames in, the 8 panels round it, one every 3 frames
      const k = s.tick - h.start - 2;
      if (k >= 0 && k % 3 === 0 && h.order[k / 3]) { const [dx, dy] = h.order[k / 3], x = h.x + dx, y = h.y + dy; if (x >= 0 && x <= 5 && y >= 0 && y <= 2) { const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true }); s.effects.push({ kind: 'splash', x, y, t: 0 }); } }
      return s.tick < h.start + 2 + 3 * 8 + 0xF;
    }
    if (h.kind === 'lance') { // t3 0x6F: hits on frame 6, then stays 0x14 frames
      if (s.tick === h.hit) { const e = at(s, h.x, h.y); if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true }); }
      return s.tick < h.until;
    }
    if (h.kind === 'firefist') { // FireHit (t3 0x5B): flashes 10 frames, hits once, 0x25 more on screen
      if (s.tick === h.hit) { const e = at(s, h.x, h.y); if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true }); }
      return s.tick < h.until;
    }
    if (h.kind === 'boomer') { // sub_80CA408: bottom row out, up the far column, top row back
      if (h.wait > 0) { h.wait--; return true; }
      if (h.leg === 0) { h.fx += h.vx; if (h.fx >= 5) { h.fx = 5; h.leg = 1; } }
      else if (h.leg === 1) { if (h.down) { h.fy += h.vy; if (h.fy >= 2) { h.fy = 2; h.leg = 2; } } else { h.fy -= h.vy; if (h.fy <= 0) { h.fy = 0; h.leg = 2; } } } // from the top row it comes down (0x80D3294)
      else { h.fx -= h.vx; if (h.fx < -0.5) return false; }
      const x = Math.round(h.fx), y = Math.round(h.fy), key = x * 3 + y;
      if (key !== h.last) { h.last = key; const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true }); }
      return true;
    }
    if (h.kind === 'chipmine') { // Mine (t3 0x4C), hidden: goes off when an enemy steps on its panel or the panel breaks
      const e = at(s, h.x, h.y);
      if ((e && e.owner !== 'player' && e.hp > 0) || !standable(s, h.x, h.y)) { if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true }); s.effects.push({ kind: 'blast', x: h.x, y: h.y, t: 0 }); return false; }
      return true;
    }
    if (h.kind === 'windgust') { // Wind / Fan gust (t3 0x49): 10 px a frame along the enemy side (byte_80CD478); hit modifier
      const x = Math.round(h.fx); // 8 (Wind) / 4 (Fan) → byte_800F604: slide away / toward MegaMan as far as it can (6)
      if (x < 0 || x > 5 || (!h.anySide && sideAt(s, x, h.y) !== 'e')) return false; // Param1 0x80 (WindRack): no side check
      const e = at(s, x, h.y);
      if (e && e.owner !== 'player' && e.kind !== 'coil' && !e.cells && !h.hit.includes(e.id)) {
        h.hit.push(e.id); e.windHit = true; // collision type 0x1E carries flag 0x200
        while ((h.anySide || sideAt(s, e.x + h.dir, e.y) === 'e') && standable(s, e.x + h.dir, e.y) && !at(s, e.x + h.dir, e.y) && e.x + h.dir >= 0 && e.x + h.dir <= 5) e.x += h.dir;
        e.drawX = e.x;
      }
      h.fx += h.dir * 10 / 40; return true;
    }
    if (h.kind === 'shuriken') { // AntiDmg's / BodyGrd's shurikens (sub_80DD91A / sub_80D006E): straight onto an enemy
      if (s.tick < h.at) return true;
      const foes = s.enemies.filter(e => e.hp > 0 && e.owner !== 'player' && e.kind !== 'coil');
      const t = h.targets ? foes.find(e => h.targets.includes(e.id)) : foes[h.cycle++ % Math.max(1, foes.length)];
      if (t) { hitEnemy(s, t, h.damage, { fx: 'buster', chip: true }); s.effects.push({ kind: 'star', x: t.x, y: t.y, t: 0 }); }
      if (!h.every || --h.left <= 0 || !foes.length) return false;
      h.at = s.tick + h.every; return true;
    }
    if (h.kind === 'log') { // RollingLog (t3 0x66): lands, then rolls; both its rows hit at once and the log breaks
      if (s.tick < h.land) return true;
      const x = Math.round(h.fx);
      if (x > 5 || !standable(s, x, h.rows[1])) return false;
      const foes = h.rows.map(y => at(s, x, y)).filter(Boolean);
      if (foes.length) { for (const e of new Set(foes)) hitEnemy(s, e, h.damage, { element: h.element, chip: true }); s.effects.push({ kind: 'blast', x, y: h.rows[1], t: 0 }); return false; }
      h.fx += h.speed; return true;
    }
    if (h.kind === 'airspin') { // AirSpin (t3 0x9B): glide while the next panel is free, spin, then hit the 8 panels around it
      h.t++;
      if (h.phase === 'glide') {
        if (h.fx >= h.to) {
          h.x = h.to;
          if (h.max-- > 0 && h.free(h.x + 1, h.y)) h.to = h.x + 1;
          else { h.phase = 'spin'; h.t = 0; h.fx = h.x; return true; }
        }
        h.fx = Math.min(h.to, h.fx + h.speed); return true;
      }
      if (h.t < h.wait || (h.t - h.wait) % h.every) return true;
      for (const [dx, dy] of REGIONS[0x10]) { const e = at(s, h.x + dx, h.y + dy); if (e) hitEnemy(s, e, h.damage, { element: h.element, chip: true }); }
      return --h.left > 0;
    }
    if (h.kind === 'hburst') { // t3 0x9E (sub_80D90C8): Params bursts 8 frames apart, list 9 (a +) on even counts, 0xB (an X) on odd; status 0x10
      if (s.tick < h.next) return true;
      for (const [dx, dy] of REGIONS[h.left & 1 ? 0xB : 9]) { const x = h.x + dx, y = h.y + dy; if (y < 0 || y > 2 || x < 0 || x > 5) continue; const e = at(s, x, y); if (e && e.owner !== 'player') hitEnemy(s, e, h.damage, { element: h.element, chip: true, paralyze: STATUS_FRAMES[0x10] }); s.effects.push({ kind: 'hit', x, y, t: 0, fx: 'buster', damage: 0, jx: 0, jy: 0 }); }
      h.next = s.tick + 8; return --h.left > 0;
    }
    if (h.kind === 'yoyo') { // YoYo (t3 0x52): one entry of the path every 8 frames, a hit check on each
      if (h.t % h.step === 0) {
        const x = h.path[h.t / h.step];
        if (x === undefined || x > 5) return false;
        h.x = x; const e = at(s, x, h.y);
        if (e) hitEnemy(s, e, h.damage, { element: h.element, chip: true });
        const i = h.t / h.step;
        if (e && h.stopOnHit && !h.stopped && i < h.out) { h.stopped = true; const back = h.path.slice(0, i).reverse(); h.path = [...h.path.slice(0, i + 1), ...Array(h.hold).fill(x), ...back]; } // GreatYo (Param2 1): spins where it hits
      }
      h.t++; return true;
    }
    if (h.kind === 'thunder') { // Thunder ball (t3 0x2A): homes leg by leg; a hit paralyses and ends it
      if (h.t % h.leg === 0) {
        if (h.t / h.leg >= h.legs) return false;
        const x = Math.round(h.fx), y = Math.round(h.fy), foes = s.enemies.filter(e => e.hp > 0);
        const e = foes.sort((a, b) => Math.abs(a.x - x) + Math.abs(a.y - y) - Math.abs(b.x - x) - Math.abs(b.y - y))[0];
        if (!e) { h.dx = 1 / h.leg; h.dy = 0; }
        else if (e.x === x && e.y !== y) { h.dx = 0; h.dy = Math.sign(e.y - y) / h.leg; }
        else { h.dx = Math.sign(e.x - x || 1) / h.leg; h.dy = 0; }
      }
      h.t++; h.fx += h.dx; h.fy += h.dy;
      const x = Math.round(h.fx), y = Math.round(h.fy);
      if (x < 0 || x > 5 || y < 0 || y > 2) return false;
      const e = at(s, x, y);
      if (e) { hitEnemy(s, e, h.damage, { element: h.element, paralyze: val('chipParalyzeTicks'), chip: true }); return false; }
      return true;
    }
    if (h.kind === 'multihit') {
      if (s.tick < h.next) return true;
      hitEnemy(s, at(s, h.x, h.y), h.damage, { chip: true, element: h.element }); s.effects.push({ kind: 'blast', x: h.x, y: h.y, t: 0 });
      h.next = s.tick + h.gap;
      return --h.left > 0;
    }
    return false;
  });
  s.spawning = null;
  if (spawned.length) s.hazards.push(...spawned);
}

// Battle over: stop lingering attacks so nothing stays frozen on screen.
function endBattleEffects(s) {
  s.hazards = [];
  s.effects = s.effects.filter(f => f.kind === 'delete' || f.kind === 'blast' || f.kind === 'deleteburst' || f.kind === 'hit');
  for (const e of s.enemies) { e.highlight = null; e.target = null; }
  s.player.trapped = 0;
}

// AutoHeal ("HP recv after battle", sub_8014040): (max HP + 9) / 10 back, with the heal sparkle.
function autoHeal(s) {
  const p = s.player; if (p.hp <= 0) return;
  const n = Math.floor((p.maxHp + 9) / 10); p.hp = Math.min(p.maxHp, p.hp + n);
  s.events.push({ type: 'heal', amount: n }); s.effects.push({ kind: 'heal', x: p.x, y: p.y, t: 0 });
}

// ---------- main step ----------
// The Story 'exchange' stop (createBattle rules.stopOn): what counts as an enemy attack finishing is its own state machine going
// back to a moving or waiting state, or one of its attack objects leaving the field.
const EXCHANGE_CALM = new Set(['idle', 'vanish', 'appear', 'settle', 'moved', 'move', 'warp', 'walk', 'hop', 'teleport']);
function exchangeStart(s) {
  s.landedHit = false;
  return { php: s.player.hp, ehp: s.enemies.reduce((n, e) => n + Math.max(0, e.hp), 0), states: new Map(s.enemies.map(e => [e, e.state])), hz: new Set(s.hazards.filter(h => h.owner === 'enemy')) };
}
function exchangeEnd(s, X) {
  const p = s.player, hitFoe = s.enemies.reduce((n, e) => n + Math.max(0, e.hp), 0) < X.ehp || !!s.landedHit, hitMe = p.hp < X.php;
  // 'counter' (story engine 1.8, Phase 4I B05): before the player's side lands its first hit the player can lose normally
  // (a lethal enemy hit is a loss, so the campaign can offer a retry); from that hit until the counter finishes neither side can be deleted
  if ((s.stopOn !== 'counter' || s.countering || hitFoe) && p.hp < 1) p.hp = 1;
  for (const e of s.enemies) if (e.kind !== 'coil' && e.hp < 1) e.hp = 1; // never deleted
  const enemyDone = [...X.states].some(([e, st]) => st && !EXCHANGE_CALM.has(st) && EXCHANGE_CALM.has(e.state)) || [...X.hz].some(h => !s.hazards.includes(h));
  if (s.stopOn === 'counter') { // first the player's side lands a hit, then the counter must finish
    if (!s.countering) { if (hitFoe) s.countering = true; return false; }
    if (!(hitMe || enemyDone)) return false;
  } else if (!(hitMe || hitFoe || enemyDone)) return false;
  return interrupt(s, 'interrupt');
}
const hpHit = (v, hp, max) => typeof v === 'string' && v.endsWith('%') ? hp <= max * parseFloat(v) / 100 : hp <= +v;
function cueReady(s, c) {
  const W = c.when || {}, foes = s.enemies.filter(e => e.owner !== 'player' && e.kind !== 'obstacle');
  if (W.frames != null && s.cueT < W.frames) return false;
  if (W.enemyHp != null) { const hp = foes.reduce((a, e) => a + Math.max(0, e.hp), 0), max = foes.reduce((a, e) => a + (e.maxHp || e.hp || 0), 0); if (!hpHit(W.enemyHp, hp, max)) return false; }
  if (W.playerHp != null && !hpHit(W.playerHp, s.player.hp, s.player.maxHp)) return false;
  if (W.deleted != null && (s.deleted || 0) < W.deleted) return false;
  if (W.shieldBroken != null && (s.layers?.broken || 0) < W.shieldBroken) return false; // engine 1.18: how often the shield has gone down
  if (W.bar != null && (s.layers?.bar || 0) + 1 < W.bar) return false; // engine 1.18: his nth HP bar is up
  return true;
}
export function cueAdvance(s) { // A on a battle cue's dialogue: the next page, or the cue's actions and back to the battle
  const c = s.cue; if (!c) return;
  if (++c.i < (c.pages?.length || 0)) return;
  s.cue = null; s.phase = 'battle'; s.phaseT = 0;
  if (c.assist) (s.assist ||= []).push(c.assist);
  layerCue(s, c);
  if (c.end) interrupt(s, c.end);
}
function interrupt(s, result) { s.phase = 'interrupt'; s.interruptResult = result; s.phaseT = 0; s.hazards = []; s.events.push({ type: 'interrupt', result }); return true; }
export function step(s, input = {}) {
  s.events = [];
  if (s.phase === 'win' || s.phase === 'lose' || s.phase === 'escape' || s.phase === 'interrupt') {
    s.phaseT++;
    // MegaMan's attack plays to its end after the last enemy is deleted (no new input; hazards are already cleared).
    if (s.phase === 'win' && s.player.hp > 0 && s.player.state !== 'idle') stepPlayer(s, {});
    stepDying(s); s.effects = s.effects.filter(f => ++f.t < Math.max(24, f.life || 0)); return s;
  }
  if (s.phase === 'cue') { s.phaseT++; if (!s.cue?.pages?.length) cueAdvance(s); return s; } // the battle waits on a story cue (nothing moves)
  s.phaseT++;
  if (s.phase === 'custom') { stepDarkDrain(s.darkBug?.customDrain, s.player); return s; }
  if (s.phase === 'wave') {
    if (s.phaseT >= 90 && !s.reward) { s.wave++; spawnSurvival(s); openCustom(s); } // waits while the reward screen is up
    return s;
  }
  if (s.banner) { if (++s.banner.t >= BANNER.start) s.banner = null; return s; } // battle frozen under the banner
  if (s.timestop) { for (const e of s.enemies) if (e.lively) { e.animT++; introOver(e); } stepTimestop(s, input); return s; } // time freeze: nothing else moves, the gauge waits
  if (s.efreeze) { // an enemy's time stop (Colonel's finish, t4 0x43): only its own script runs
    const f = s.efreeze; f.t++; f.tick?.(f.t);
    s.effects = s.effects.filter(x => ++x.t < Math.max(24, x.life || 0));
    if (f.t >= f.len) s.efreeze = null;
    return s;
  }
  s.tick++; for (const e of s.enemies) introOver(e);
  const T = (s.tally ||= { t: 0, hits: 0, moves: 0, counters: 0, multi: 1 }), p0 = { hp: s.player.hp, inv: s.player.invuln || 0, x: s.player.x, y: s.player.y }, del0 = s.deleted; T.t++; // for the busting level (src/battle/busting.mjs)
  if (s.comboRec?.t > 0 && s.player.state === 'idle' && --s.comboRec.t === 0) comboClose(s); // 0x800EE2E, from MegaMan's normal control state (0x80EEB38): it stands still while a chip or shot plays
  if (s.control === 'none') input = {};
  else if (s.control === 'auto' && s.player.hp > 0 && s.phase === 'battle') { const D = s.darkSoulMode; s.darkSoulMode = s.autoMode; input = darkSoulInput(s, {}); s.darkSoulMode = D; }
  if (s.darkSoulMode && s.player.hp > 0) input = darkSoulInput(s, input);
  stepDarkDrain(s.darkBug?.drain, s.player);
  if (s.darkBug?.move) input = { ...input, dir: s.darkBug.move }; // DrkSword / DarkBomb: the move is forced every frame
  stepArea(s);
  const gm = s.gaugeMod; if (gm && --gm.t <= 0) s.gaugeMod = null; // SloGauge / FstGauge: 0x10 / 0x40 a frame instead of 0x20
  if (!s.noCustom) s.gauge = Math.min(val('customGaugeTicks'), s.gauge + (gm ? gm.rate / 0x20 : s.navi.fastGauge ? 2 : 1)); // BN3 FstGauge program: 0x40 a frame (0x8006D06); never fills without the Custom Screen
  if (input.l && s.gauge >= val('customGaugeTicks') && s.player.state === 'idle') { openCustom(s); return s; }
  if (s.copyDmg) { // CopyDmg: last frame's largest hit on another enemy, onto the marked one (sub_802CDFE / sub_802CE10)
    const c = s.copyDmg, t = s.enemies.find(e => e.id === c.target && e.hp > 0);
    if (!t || s.tick > c.until) s.copyDmg = null;
    else { const d = c.now; c.now = 0; if (d > 0) hitEnemy(s, t, d, { copied: true }); }
  }
  if (s.endAfter && s.phase === 'battle' && ++s.endAfter.t >= s.endAfter.frames) { interrupt(s, s.endAfter.result); return s; }
  if (s.cues && s.phase === 'battle') { s.cueT++; const c = s.cues.find(q => !q.fired && cueReady(s, q)); if (c) { c.fired = true; s.cue = { ...c, i: 0 }; s.phase = 'cue'; s.phaseT = 0; s.events.push({ type: 'cue', id: c.id }); return s; } }
  if (s.modeHold) input = {}; // the objective is settled: the last moment plays without input
  const X0 = s.stopOn && exchangeStart(s);
  stepPlayer(s, input);
  const api = virusApi(s);
  for (const e of [...s.enemies]) if (e.hp > 0) { if (e.counterT > 0) e.counterT--; if (e.fruitInv > 0) e.fruitInv--; if (e.confused > 0) e.confused--; if (e.blind > 0) e.blind--; if (e.flashInv > 0) e.flashInv--; if (e.paralyzed > 0) { e.paralyzed--; if (e.bubble > 0) e.bubble--; continue; } if (e.flinchT > 0 && navyFlinch(s, e)) continue; s.attacker = e; const hold = e.immobile > 0 || (panelType(s, e.x, e.y) === 'sand' && !e.airborne && !e.floats && !e.racing) ? [e.x, e.y] : null; /* BN4 sand: no moving without FlotShoe (0x800AD2A) */ (e.storyFoe ? stepStoryFoe : e.kind === 'navi' ? stepNavi : e.owner === 'player' ? stepPlacedBomb : e.kind === 'coil' ? stepCoil : stepVirus)(e, api); if (hold) { if (e.immobile > 0) e.immobile--; if (!at(s, ...hold) || at(s, ...hold) === e) { [e.x, e.y] = hold; e.drawX = e.x; e.drawY = e.y; } } } // status 0x4N: immobilized (flag 0x4000) — it still attacks
  s.attacker = null;
  for (const e of s.enemies) if (e.hp <= 0 && e.onDeath) { const f = e.onDeath; e.onDeath = null; f.call(e, s); } // a shootable attack object shot down (BN3 BowlMan's pins)
  s.enemies = s.enemies.filter(e => e.hp > 0 || e.kind !== 'coil');
  stepHazards(s);
  s.attacker = null;
  stepRoads(s);
  stepPanels(s, {
    hurtPlayer: d => { const p = s.player; if (p.hp > 0) p.hp = Math.max(0, p.hp - d); },
    hurtEnemy: (e, d) => { if (e.layer) d = layerHarm(e, d); e.hp = Math.max(e.hpFloor || 0, e.hp - d); if (e.hp === 0 && e.spare) { s.spared = e.id; return; } if (e.hp === 0) { if (e.kind !== 'coil') s.deleted++; s.events.push({ type: 'delete', target: e.id }); s.effects.push({ kind: 'delete', x: e.x, y: e.y, t: 0 }); if (s.turns[e.family] === e.id) delete s.turns[e.family]; } },
  });
  if (X0 && exchangeEnd(s, X0)) return s;
  stepLayers(s);
  { const R = s.mode2 && storyModeEnd(s); if (R) { interrupt(s, R); return s; } }
  if (s.foresight) for (const e of s.enemies) if (e.kind === 'navi') { const C = e.hp > 0 ? foresee(e) : null; e.highlight = C ? [C] : null; }
  if (s.player.hp > 0) for (const e of s.enemies) if (e.spare && e.hp <= 0) { e.spared = true; setAnim(e, 'idle'); e.hidden = false; s.deleted++; interrupt(s, 'win'); return s; } // both down at once: a defeat, below
  if (!s.enemies.some(e => e.spare && e.hp <= 0)) stepDying(s);
  s.effects = s.effects.filter(f => ++f.t < Math.max(24, f.life || 0));
  { const P = s.player; if (P.hp < p0.hp && (P.invuln || 0) > p0.inv) T.hits++; if (P.x !== p0.x || P.y !== p0.y) T.moves++; T.multi = Math.max(T.multi, s.deleted - del0); } // a hit that flinches or flashes; panels moved; enemies deleted together
  if (s.escape) { s.escape = false; s.phase = 'escape'; s.phaseT = 0; s.hazards = []; s.events.push({ type: 'escape' }); return s; } // BN1 Escape: MegaMan leaves the battle (0x80982F2)
  if (s.player.hp <= 0) { s.phase = 'lose'; s.phaseT = 0; s.events.push({ type: 'lose' }); endBattleEffects(s); }
  else if (!s.mode2?.need && s.enemies.every(e => e.hp <= 0 || e.kind === 'coil')) { // (an objective with a count ends the battle itself)
    if (s.navi?.autoHeal) autoHeal(s);
    if (s.mode === 'survival') {
      s.phase = 'wave'; s.phaseT = 0; s.begun = false; s.cleared = s.wave;
      if (survivalBoss(s.wave)) { // after each Navi boss: the reward screen (HP back by the busting level, src/ui/app.mjs) and the whole folder reshuffled as at a battle's start (owner)
        s.round++; s.bossAt = (s.bossAt || 0) + 1; s.reward = { lv: bustingLevel(s.tally, true), frames: s.tally?.t ?? 0 };
        s.draw = deal(s, s.folder, s.dealt?.regular ?? null, s.dealt?.tag ?? null); s.hand = []; s.picked = []; s.events.push({ type: 'folderReload' });
      }
      s.events.push({ type: 'waveClear', wave: s.wave, boss: survivalBoss(s.wave) });
    }
    else { s.phase = 'win'; s.phaseT = 0; s.events.push({ type: 'win' }); endBattleEffects(s); }
  }
  return s;
}
