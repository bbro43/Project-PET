// Navi Customizer Auto Fill (app-made, owner request 7 Dec 2026). Keeps the board's form parts (Cross / Soul / Beast /
// Chaos / colour program) and the Navi's own required programs where they are, clears everything else, then packs both
// boards with the parts that raise the Navi's stats most, with no bugs: programs on the command line, Plus Parts off it,
// nothing on the frame, no two same-coloured parts touching, at most 4 colours (the RUN check, src/battle/navicust.mjs run).
// "Best" is a score over the resulting stats (weights below, app-made); several randomised greedy passes, best kept.
import { PROGRAMS, REGUPS, SPECIAL_PARTS, LAYOUTS, COMMAND_ROW, programOf, gridOf, cellsOf, colorOf, stats, requiredPrograms, installRequired } from './navicust.mjs';

const MAX_HP_PLUS = 2400; // MegaMan's max HP cap 2500 (app-made) over the base 100
// Programs left out of the list (src/ui/navicust.mjs LEFT_OUT) and ones with nothing for the score.
const SKIP = new Set(['Rush', 'Beat', 'Tango', 'Collect', 'Millions', 'Humor', 'Poem', 'SlipRunr', 'BugStop', 'OilBody', 'Fish', 'Battery', 'Jungle', 'SneakRun']);
const FLAG = { underShirt: 22, superArmor: 18, autoHeal: 12, firstBarrier: 8, floatShoes: 6, airShoes: 6, numberOpen: 2 };
const BLEFT = { Reflect: 10, AntiDmg: 9, Shield: 8 };

export function score(s, { ignoreBugs = false } = {}) {
  if (s.formError && s.formError.error !== 'required') return -1e6;
  const bugs = ignoreBugs ? 0 : s.bugs.reduce((a, n) => a + n, 0);
  let v = -1000 * bugs;
  v += Math.min(s.hpPlus, MAX_HP_PLUS) * 0.1 + 10 * s.attack + 4 * s.speed + 6 * s.charge;
  v += 12 * (s.custom - 5) + 3 * (s.mega - 5) + 4 * (s.giga - 1) + 0.5 * (s.reg - 4);
  for (const f of s.flags) v += FLAG[f] || 0;
  v += BLEFT[s.bLeft] || 0;
  if (s.special) v += 15;
  return v;
}

const isFixed = (q, player) => { const P = programOf(q.id); return P.cross || P.form || requiredPrograms(player).some(R => R.id === q.id); };

// Candidate list entries (id, variant) not already fixed on a board.
function candidates(n) {
  const player = n.player || 'megaman', fixed = [...n.parts, ...(n.parts2 || [])].filter(q => isFixed(q, player));
  const out = [];
  for (const P of PROGRAMS) if (!SKIP.has(P.name)) for (const v of P.variants) out.push({ id: P.id, variant: v.variant });
  for (const P of REGUPS) out.push({ id: P.id, variant: 0 });
  for (const P of SPECIAL_PARTS) if (P.special === player) out.push({ id: P.id, variant: 0 });
  return out.filter(c => !fixed.some(q => q.id === c.id && q.variant === c.variant));
}

function rng(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }

// One greedy pass: each candidate in turn goes where it raises the score most, ties broken by how snugly it sits (cells
// against the board's edge or another part — a bottom-left style packing rule), so space is left in big pieces.
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function pass(base, cands, player, R, layout) {
  const pages = [base.parts.map(q => ({ ...q })), base.parts2.map(q => ({ ...q }))];
  cands = cands.filter(c => !pages.some(pg => pg.some(q => q.id === c.id && q.variant === c.variant)));
  const evalNow = () => score(stats(pages[0], layout, pages[1], player));
  let best = evalNow();
  for (const c of cands) {
    const P = programOf(c.id); let pick = null;
    for (const pg of [0, 1]) {
      const g = gridOf(pages[pg]);
      for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) for (let rot = 0; rot < 4; rot++) {
        const q = { id: c.id, variant: c.variant, x, y, rot }, cells = cellsOf(q);
        if (cells.some(([cx, cy]) => cx < 0 || cx > 6 || cy < 0 || cy > 6 || layout[cy][cx] !== 1 || g[cy][cx])) continue; // on usable, empty cells only
        if (!P.plus !== cells.some(([, cy]) => cy === COMMAND_ROW)) continue; // programs on the line, Plus Parts off it
        pages[pg].push(q); const v = evalNow(); pages[pg].pop();
        if (v <= best + 1e-9) continue;
        const own = new Set(cells.map(([cx, cy]) => cx * 8 + cy));
        let snug = 0; for (const [cx, cy] of cells) for (const [dx, dy] of DIRS) { const X = cx + dx, Y = cy + dy; if (own.has(X * 8 + Y)) continue; if (X < 0 || X > 6 || Y < 0 || Y > 6 || layout[Y][X] !== 1 || g[Y][X]) snug++; }
        const key = v * 100 + snug + R() * 0.5 - pg * 0.25;
        if (!pick || key > pick.key) pick = { key, v, pg, q };
      }
    }
    if (pick) { pages[pick.pg].push(pick.q); best = pick.v; }
  }
  return { parts: pages[0], parts2: pages[1], score: best };
}

// Fill `n` (a Navi Customizer save: parts, parts2, player). Returns { parts, parts2, score } — `n` is not changed.
export function autoFill(n, opts) { const it = autoFillSteps(n, opts); let r; while (!(r = it.next()).done); return r.value; }
// The same, one greedy pass a step (the UI runs a few a frame so the phone doesn't freeze).
export function* autoFillSteps(n, { tries = 2, rounds = 60, seed = 1, layout = LAYOUTS[2] } = {}) {
  const player = n.player || 'megaman';
  const m = { parts: (n.parts || []).filter(q => isFixed(q, player)).map(q => ({ ...q })), parts2: (n.parts2 || []).filter(q => isFixed(q, player)).map(q => ({ ...q })), player };
  installRequired(m, layout); // the Navi's own programs go on first if they're missing
  const base = { parts: m.parts, parts2: m.parts2 };
  const cands = candidates({ ...n, ...base });
  // a rough value per tile from each candidate on its own, to order the greedy passes
  const empty = score(stats(base.parts, layout, base.parts2, player), { ignoreBugs: true });
  const worth = new Map(cands.map(c => {
    const P = programOf(c.id), tiles = P.compressed.flat().filter(Boolean).length;
    const alone = score(stats([...base.parts, { ...c, x: 3, y: COMMAND_ROW, rot: 0 }], layout, base.parts2, player), { ignoreBugs: true }) - empty; // its effect alone (placement bugs aside: off the line a program does nothing)
    return [c, Math.max(0, alone) / tiles + (Math.max(0, alone) > 0 ? 0 : -1)];
  }));
  const R = rng(seed);
  let palette = null; // the colours allowed: the 4-colour rule is the tightest limit, so each set of up to 4 colours is tried
  const order = noise => cands.filter(c => worth.get(c) >= 0 && (!palette || palette.has(colorOf(c)))).map(c => [c, worth.get(c) * (noise ? 0.5 + R() : 1)]).sort((a, b) => b[1] - a[1]).map(([c]) => c);
  const fixedColors = new Set([...base.parts, ...base.parts2].map(colorOf)), all = [1, 2, 3, 4, 5, 6];
  const sets = [];
  for (let m = 0; m < 64; m++) { const set = new Set(all.filter((_, i) => m >> i & 1)); if (set.size === Math.max(4, fixedColors.size) && [...fixedColors].every(c => set.has(c))) sets.push(set); }
  let best = null, bestSet = null;
  for (const set of sets.length ? sets : [null]) {
    palette = set;
    for (let t = 0; t < tries; t++) { const r = pass(base, order(t > 0), player, R, layout); if (!best || r.score > best.score) { best = r; bestSet = set; } yield; }
  }
  palette = bestSet;
  // then a few rounds of taking 2–4 non-fixed parts back off the best boards and refilling greedily (kept when better)
  for (let t = 0; t < rounds; t++) {
    const free = [...best.parts.map((q, i) => [0, i]), ...best.parts2.map((q, i) => [1, i])].filter(([pg, i]) => !isFixed((pg ? best.parts2 : best.parts)[i], player));
    const drop = new Set(); const k = 2 + Math.floor(R() * 3);
    while (drop.size < Math.min(k, free.length)) drop.add(free[Math.floor(R() * free.length)].join());
    const start = { parts: best.parts.filter((_, i) => !drop.has(`0,${i}`)), parts2: best.parts2.filter((_, i) => !drop.has(`1,${i}`)) };
    const r = pass(start, order(true), player, R, layout); if (r.score >= best.score) best = r; yield;
  }
  return best;
}
