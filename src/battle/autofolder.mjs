// Chip Folder AUTO BUILD (app-made, owner request 31 Dec 2026): a legal 30-chip folder for the chosen Navi and the parts on
// his Navi Customizer. The choice is the app's, the facts under it are the engine's:
//   - what a chip does: measured in the app's own battle engine (data/chip-ratings.mjs, tools/chip_ratings.mjs);
//   - what the form or Navi adds to it: engine.mjs chipSupport (the same checks a battle uses);
//   - the parts: MegaChip / GigaChip caps, Regular memory, and Custom size (hands of that many chips are dealt from the
//     folder and scored by the best set one Custom Screen could send: one code or *, or one name, or a Program Advance).
// It improves the folder one swap at a time (autoFolderSteps yields between passes, so the phone doesn't freeze).
import RATINGS from '../../data/chip-ratings.mjs';
import { PROGRAM_ADVANCES } from '../../data/rules.mjs';
import { CHIP_DATA, createBattle, chipBehaviour, chipSupport } from './engine.mjs';

export const SIZE = 30;
const TAG_MAX = 60;
// The chips a Navi or Soul is known for, by chip icon (app-made list: the engine gives several of them no bonus of their own).
const THEME = { SlashMan: 'sword', EraseMan: 'cursor', TenguMan: 'wind', GroundMan: 'break', DustMan: 'break', ProtoMan: 'sword', GyroMan: 'wind', SearchMan: 'cursor',
  Meddy: 'recovery', Colonel: 'sword', ShadowMan: 'sword', NumberMan: 'none', KnightMan: 'break', Roll: 'recovery', GutsMan: 'break', WindMan: 'wind', MetalMan: 'break', JunkMan: 'obstacle',
  PlantMan: 'wood', StarMan: 'none', Bass: 'none',
  SlashCross: 'sword', EraseCross: 'cursor', TenguCross: 'wind', GroundCross: 'break', DustCross: 'break', GregarBeast: 'none', FalzarBeast: 'none',
  SlashBeast: 'sword', EraseBeast: 'cursor', TenguBeast: 'wind', GroundBeast: 'break', DustBeast: 'none',
  ProtoSoul: 'sword', GyroSoul: 'wind', SearchSoul: 'cursor', MeddySoul: 'recovery', ColonelSoul: 'sword', ShadowSoul: 'sword', NumberSoul: 'none', KnightSoul: 'break',
  RollSoul: 'recovery', GutsSoul: 'none', WindSoul: 'wind', MetalSoul: 'break', JunkSoul: 'obstacle' };
export const THEME_LABEL = { fire: 'Fire', aqua: 'Aqua', elec: 'Elec', wood: 'Wood', sword: 'Sword', wind: 'Wind', cursor: 'Cursor', break: 'Break', none: 'No-icon', recovery: 'Recovery', obstacle: 'Obstacle' };
// Support chips by job: what each is worth in a hand, next to an attack chip's damage. `n` = how many of the job.
const JOBS = {
  heal: { n: 2, chips: { Recov300: 75, Recov200: 65, Recov150: 55, Recov120: 48, Recov80: 38, Recov50: 28, Recov30: 20, Recov10: 10 } },
  guard: { n: 2, chips: { LifeAur: 70, Barr200: 62, Invisibl: 60, Barr100: 50, BblWrap: 48, Barrier: 28 } },
  area: { n: 1, chips: { AreaGrab: 50 } },
  boost: { n: 1, chips: { 'Atk+30': 55, 'Atk+10': 22 } },
  gauge: { n: 1, chips: { FullCust: 45, FstGauge: 40 } },
};
const JOB_OF = Object.fromEntries(Object.entries(JOBS).flatMap(([job, J]) => Object.keys(J.chips).map(n => [n, job])));
const PLUS30 = { fire: 'Fire+30', aqua: 'Aqua+30', elec: 'Elec+30', wood: 'Wood+30' };

function rng(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
const soft = p => p > 300 ? 300 + (p - 300) * 0.35 : p; // no single trick chip outweighs the rest

// What the Navi and his parts ask for: { theme (icon or null), strong: the form itself lives off it }.
export function folderTheme(stats, player = 'megaman') {
  const form = stats?.formError ? null : stats?.cross, s = createBattle({ navi: { ...stats, player, cross: form }, rules: { noCustom: true } });
  const el = s.form ? s.form.element : null, own = form && THEME[form];
  const theme = own || el || THEME[player] || s.link?.element || null;
  return { s, theme: theme === undefined ? null : theme, strong: !!(own || el || s.link?.element) };
}

const isTheme = (d, theme) => !!theme && (d.icon === theme || (theme !== 'none' && d.element === theme));

// What an attack chip is worth: its measured damage, a chip that hits from more places counting for more, repeated hits
// for less (a moving target slips them), plus what the form adds.
function attackValue(name, ctx) {
  const R = RATINGS[name], d = CHIP_DATA[name]; if (!R || !R[0]) return 0;
  const [best, avg, share, hits] = R, k = (1 + (hits - 1) * 0.35) / hits, sup = chipSupport(ctx.s, name);
  let mul = sup.double ? 1.8 : 1, plus = sup.bonus * (1 + (Math.min(hits, 4) - 1) * 0.6);
  if (sup.charge && !sup.double) plus += 25; // a charged chip's extra (paralysis, falling rocks, a longer slash)
  if (ctx.setPanel === 'grass' && d.element === 'fire') mul *= 1.4; // SetGreen: fire does double on grass, and burns it off
  return soft((Math.sqrt(best * avg) * k + plus * Math.sqrt(share)) * mul);
}

// pack: [[name, code]…] to choose from. rules: { copyLimit(mb), mega, giga, reg }. owned: null or { 'Name Code': count }.
export function* autoFolderSteps({ stats, player = 'megaman', pack, copyLimit, owned = null, seed = 1, rounds = 5 }) {
  const T = folderTheme(stats, player), rnd = rng(seed * 7919), ctx = { s: T.s, setPanel: stats?.setPanel };
  const caps = { mega: stats?.mega ?? 5, giga: stats?.giga ?? 1 }, handSize = Math.max(3, Math.min(10, stats?.numberOpen || stats?.flags?.has?.('numberOpen') ? 10 : stats?.custom ?? 5));
  const plus30 = PLUS30[T.theme], jobs = Object.fromEntries(Object.entries(JOBS).map(([k, J]) => [k, J.n]));
  if (T.theme === 'recovery') jobs.heal = 5; // Roll, Meddy
  if (T.theme === 'sword') jobs.area = 2; // swords have to get close
  const info = new Map();
  for (const [name] of pack) if (!info.has(name)) {
    const d = CHIP_DATA[name], job = name === plus30 ? 'boost' : JOB_OF[name], works = !!chipBehaviour(name) && !d.darkOnly && !(d.params?.[8] === 2 && d.game === 'bn4');
    const value = !works ? 0 : job ? (name === plus30 ? 60 : JOBS[job].chips[name]) : attackValue(name, ctx);
    info.set(name, { d, job, value, works, theme: T.theme === 'recovery' ? job === 'heal' : !job && isTheme(d, T.theme), cls: d.class, limit: d.class === 'standard' ? copyLimit(d.mb) : 1 });
  }
  const cards = pack.map(([name, code]) => ({ name, code, ...info.get(name) })).filter(c => c.works && ['standard', 'mega', 'giga'].includes(c.cls) && (c.cls !== 'giga' || caps.giga) && (c.cls !== 'mega' || caps.mega));
  const have = c => owned ? owned[`${c.name} ${c.code}`] || 0 : 99;
  const paWorth = new Map(PROGRAM_ADVANCES.map(([pa, , , , only]) => [pa, only?.evil ? 0 : attackValue(pa, ctx)]));
  const recipes = PROGRAM_ADVANCES.filter(([pa, kind]) => kind === 'chips' && paWorth.get(pa) > 0);

  // may `c` stand in the folder with slot i replaced? (`loose`: past the app's own 3-copies limit, for a small Pack)
  const fits = (F, c, i, loose = false) => {
    let same = 0, exact = 0, cls = 0, job = 0;
    for (let j = 0; j < F.length; j++) if (j !== i) { const o = F[j]; if (o.name === c.name) { same++; if (o.code === c.code) exact++; } if (o.cls === c.cls) cls++; if (c.job && o.job === c.job) job++; }
    if (same >= (loose ? c.limit : Math.min(3, c.limit)) || exact >= have(c)) return false;
    if (c.cls === 'mega' && cls >= caps.mega || c.cls === 'giga' && cls >= caps.giga) return false;
    return loose || !c.job || job < jobs[c.job];
  };

  // The hands: always the same slot numbers, so a swap is judged on its own merits.
  const HANDS = Array.from({ length: 90 }, () => { const a = Array.from({ length: SIZE }, (_, i) => i); for (let i = 0; i < handSize; i++) { const j = i + Math.floor(rnd() * (SIZE - i)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, handSize); });
  const inHand = Array.from({ length: SIZE }, () => []); HANDS.forEach((h, k) => h.forEach(i => inHand[i].push(k)));
  const W = [1, 0.92, 0.84, 0.76, 0.68];
  const setValue = vals => { vals.sort((a, b) => b - a); let t = 0; for (let i = 0; i < vals.length && i < 5; i++) t += vals[i] * W[i]; return t; };
  function handValue(F, hand) {
    const H = []; for (const i of hand) if (F[i]) H.push(F[i]);
    const codes = new Set(), names = new Set(); let best = 0;
    for (const c of H) { if (c.code !== '*') codes.add(c.code); names.add(c.name); }
    if (!codes.size) codes.add('*');
    for (const code of codes) {
      const ok = H.filter(c => c.code === code || c.code === '*'), attack = ok.some(c => !c.job && c.value);
      best = Math.max(best, setValue(ok.map(c => c.job === 'boost' && !attack ? 0 : c.value)));
      if (ok.length >= 3) for (const [pa, , n, chips] of recipes) {
        if (n > ok.length || !chips.every(x => names.has(x))) continue;
        const left = ok.slice(); if (!chips.every(x => { const k = left.findIndex(c => c.name === x); if (k < 0) return false; left.splice(k, 1); return true; })) continue;
        best = Math.max(best, setValue([paWorth.get(pa) * 1.3, ...left.slice(0, 5 - n).map(c => c.value)]));
      }
    }
    for (const name of names) { const same = H.filter(c => c.name === name); if (same.length > 1) best = Math.max(best, setValue(same.map(c => c.value))); }
    return best;
  }
  const want = T.theme === 'recovery' ? 4 : T.strong ? 16 : 9; // chips of his own kind
  const memory = stats?.reg ?? 4;
  const shape = F => { // his own kind, one of each support job, a Regular chip that fits (it is always in the first hand), variety
    let th = 0, reg = 0; const names = new Set(), jobsIn = new Set();
    for (const c of F) { if (c.theme) th++; if (c.job) jobsIn.add(c.job); names.add(c.name); if (c.d.mb <= memory) reg = Math.max(reg, 40 + Math.min(300, c.value) * (c.code === '*' ? 0.4 : 0.3)); }
    return -30 * Math.max(0, T.theme ? want - th : 0) - 18 * (Object.keys(jobs).length - jobsIn.size) + reg + 1.5 * Math.min(18, names.size);
  };
  const total = hv => hv.reduce((a, b) => a + b, 0) / HANDS.length;

  // Start: the best chips of his kind, support, then the strongest; prefer * and the codes already in.
  const pool = cards.filter(c => c.value > 0), F = [], codeN = {};
  const pick = (list, n) => { for (; n > 0 && F.length < SIZE; n--) { let b = null, bv = -1; for (const c of list) { const v = c.value * (1 + Math.min(8, c.code === '*' ? 6 : codeN[c.code] || 0) * 0.12); if (v > bv && fits(F, c, -1)) { b = c; bv = v; } } if (!b) return; F.push(b); codeN[b.code] = (codeN[b.code] || 0) + 1; } };
  pick(pool.filter(c => c.theme), want); for (const j of Object.keys(jobs)) pick(pool.filter(c => c.job === j), jobs[j]); pick(pool.filter(c => !c.job), SIZE);
  for (const c of [...pool].sort((a, b) => b.value - a.value)) while (F.length < SIZE && fits(F, c, -1, true)) F.push(c); // a small Pack (Story Mode): more copies, then whatever is owned
  for (const c of [...cards, ...pack.map(([name, code]) => ({ name, code, ...info.get(name) })).filter(c => !c.works && !c.d.darkOnly)]) while (F.length < SIZE && fits(F, c, -1, true)) F.push(c);
  if (F.length < SIZE) return { ok: false, chips: F.map(c => [c.name, c.code]) };
  yield;

  let hv = HANDS.map(h => handValue(F, h)), sh = shape(F), cur = total(hv) + sh;
  // candidates worth trying: per code the best few of each kind (the whole Pack would only be slower)
  const short = new Set(), by = {};
  for (const c of [...pool].sort((a, b) => b.value - a.value)) { const k = `${c.code}|${c.job || (c.theme ? 't' : 'a')}|${c.cls}`; by[k] = (by[k] || 0) + 1; if (by[k] <= (c.theme ? 6 : 4)) short.add(c); }
  const parts = new Set(recipes.filter(([pa]) => paWorth.get(pa) > 250).flatMap(r => r[3])); for (const c of pool) if (parts.has(c.name) && !c.job) short.add(c);
  const cand = [...short];
  const attempt = (i, c) => {
    if (c === F[i] || !fits(F, c, i)) return false;
    const old = F[i], back = []; F[i] = c;
    let d = 0; for (const k of inHand[i]) { const v = handValue(F, HANDS[k]); back.push(v); d += v - hv[k]; }
    const s2 = shape(F), now = cur + d / HANDS.length + s2 - sh;
    if (now <= cur + 1e-6) { F[i] = old; return false; }
    inHand[i].forEach((k, n) => { hv[k] = back[n]; }); cur = now; sh = s2; return true;
  };
  for (let r = 0; r < rounds; r++) {
    let any = false;
    for (let i = 0; i < SIZE; i++) { for (let t = 0; t < 36; t++) if (attempt(i, cand[Math.floor(rnd() * cand.length)])) any = true; yield; }
    // the folder's main codes, tried on purpose
    const n = {}; for (const c of F) n[c.code] = (n[c.code] || 0) + 1; const main = Object.keys(n).filter(c => c !== '*').sort((a, b) => n[b] - n[a]).slice(0, 3);
    const near = cand.filter(c => c.code === '*' || main.includes(c.code));
    for (let i = 0; i < SIZE; i++) { for (let t = 0; t < 36 && near.length; t++) if (attempt(i, near[Math.floor(rnd() * near.length)])) any = true; yield; }
    if (!any) break;
  }

  // Order: his kind first, then other attacks, then support; Regular and Tag on the best that fit.
  const rank = c => c.job ? 2 : c.theme ? 0 : 1; F.sort((a, b) => rank(a) - rank(b) || b.value - a.value || a.d.id - b.d.id || (a.code < b.code ? -1 : 1));
  const n = {}; for (const c of F) n[c.code] = (n[c.code] || 0) + 1;
  const open = c => c.value * (c.code === '*' ? 1.3 : 0.7 + 0.06 * n[c.code]);
  let reg = null; F.forEach((c, i) => { if (c.d.mb <= memory && (reg == null || open(c) > open(F[reg]))) reg = i; });
  let tag = null, tv = 0; for (let i = 0; i < SIZE; i++) for (let j = i + 1; j < SIZE; j++) { const a = F[i], b = F[j]; if (i === reg || j === reg || a.d.mb + b.d.mb > TAG_MAX || !(a.code === b.code || a.code === '*' || b.code === '*' || a.name === b.name)) continue; const v = a.value + b.value; if (v > tv) { tv = v; tag = [i, j]; } }
  const out = F.map(c => [c.name, c.code]);
  return { ok: true, chips: out, reg, tag, theme: T.theme, themed: F.filter(c => c.theme).length, mega: F.filter(c => c.cls === 'mega').length, giga: F.filter(c => c.cls === 'giga').length, codes: Object.keys(n).filter(c => c !== '*').sort((a, b) => n[b] - n[a]).slice(0, 3), stars: n['*'] || 0, score: cur };
}
export function autoFolder(opts) { const it = autoFolderSteps(opts); for (;;) { const r = it.next(); if (r.done) return r.value; } }
