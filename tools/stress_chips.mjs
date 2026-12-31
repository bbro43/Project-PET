// Uses every chip in twelve hard scenes (corners, holes, odd panels, dying foes, a boss, three in a row, live enemies) and lists crashes, stuck time stops,
// a MegaMan left away, bad numbers and leftover effects.  node tools/stress_chips.mjs <part> <parts> [Chip,Chip]   ("live" may catch him mid-flinch; three long
// Navi chips in a row can outlast the window)
import { createBattle, step, CHIP_DATA, naviBattle, chipBehaviour } from '../src/battle/engine.mjs';
import { ALL_CHIPS } from '../src/battle/chiplist.mjs';
const [,, part, parts, only] = process.argv; const names = [...new Set(ALL_CHIPS.map(c => c.name))].filter(n => chipBehaviour(n)).filter((n, i) => only ? only.split(',').includes(n) : i % +parts === +part);
const TYPES = ['normal', 'cracked', 'broken', 'grass', 'ice', 'metal', 'holy', 'poison', 'lava', 'sand', 'water', 'magnet'];
let R = 1; const rnd = n => (R = (R * 1103515245 + 12345) & 0x7fffffff) % n;
const V = (...p) => p.map(([x, y]) => ['Mettaur', 0, x, y]);
const SC = {
  three: { e: V([3, 1], [4, 0], [5, 2]) }, corner1: { e: V([5, 2]), p: [0, 0] }, corner2: { e: V([3, 0], [5, 1]), p: [2, 2] }, back: { e: V([4, 1]), p: [0, 2] },
  dying: { e: V([3, 1], [4, 1], [5, 0]), hp: [1, 1, 9000] }, last: { e: V([4, 1], [3, 0]), hp: [30, 30] }, holes: { e: V([3, 1], [5, 1]), set: s => { for (const [x, y] of [[0, 0], [1, 2], [2, 1], [4, 1], [3, 0], [5, 2]]) if (!(s.player.x === x && s.player.y === y) && !s.enemies.some(e => e.x === x && e.y === y)) s.panels[y][x].type = 'broken'; } },
  boss: { e: naviBattle('Gregar', 0), b: 1 }, navi: { e: naviBattle('ProtoMan', 0), b: 1 },
  triple: { e: V([3, 1], [4, 0], [5, 2]), n: 3 }, panels: { e: V([3, 2], [5, 0]), p: [1, 0], set: s => s.panels.flat().forEach(q => { q.type = TYPES[rnd(TYPES.length)]; }) },
  live: { e: V([3, 1], [4, 0], [5, 2]), live: 1, hp: [300, 300, 300] },
};
const bad = new Map(), note = (k, n, sc) => { const m = bad.get(k) || new Map(); if (!m.has(n)) m.set(n, []); m.get(n).push(sc); bad.set(k, m); }; let runs = 0;
for (const n of names) for (const [sc, S] of Object.entries(SC)) { runs++; let s, i = 0;
  try {
    s = createBattle({ seed: 7 + runs, mode: S.b ? 'navi' : 'virus', enemies: S.e, rules: S.live ? { noCustom: true } : { noCustom: true, passive: true } }); s.phase = 'battle'; const p = s.player; if (S.p) [p.x, p.y] = S.p; R = 99; S.set?.(s);
    s.enemies.forEach((e, k) => { const h = S.hp ? S.hp[k] ?? 9000 : 9000; e.hp = e.maxHp = h; }); p.hp = p.maxHp = 5000; const home = [p.x, p.y], hp0 = s.enemies.map(e => e.hp);
    s.queue = Array.from({ length: S.n || 1 }, (_, k) => ({ id: k + 1, name: n, code: '*', bonus: 0 })); let frozen = 0, maxF = 0, fxMax = 0, used = false;
    for (; i < 1500; i++) { const free = p.state === 'idle' && !s.timestop; step(s, { b: s.queue.length && free && i % 4 === 0 }); if (!s.queue.length) used = true;
      if (s.timestop) { frozen++; maxF = Math.max(maxF, frozen); } else frozen = 0; fxMax = Math.max(fxMax, s.effects.length); s.events.length = 0;
      for (const f of s.effects) if (![f.x ?? 0, f.y ?? 0, f.z ?? 0, f.t ?? 0].every(Number.isFinite)) { note('NaN effect ' + f.kind + ' ' + (f.key || ''), n, sc); f.x = f.y = f.z = f.t = 0; }
      for (const e of s.enemies) if (!Number.isFinite(e.hp) || !Number.isFinite(e.x) || !Number.isFinite(e.y)) { note('NaN enemy', n, sc); e.hp = 1; }
      if (!Number.isFinite(p.hp) || !Number.isInteger(p.x) || !Number.isInteger(p.y) || p.x < 0 || p.x > 5 || p.y < 0 || p.y > 2) { note('player position/HP', n, sc); break; }
      if (s.phase !== 'battle') break; }
    if (!used) note('never used', n, sc);
    if (s.phase === 'battle') { if (s.timestop) note('time stop stuck', n, sc); if (p.away) note('player left away', n, sc); if (p.state !== 'idle' && p.hp > 0) note('player stuck in ' + p.state, n, sc);
      const L = s.effects.filter(f => (f.life ?? 0) > 1e5 && f.t > 1000); if (L.length) note('leftover effect ' + [...new Set(L.map(f => f.kind + ':' + (f.key || '')))].join(), n, sc); if (s.effects.length > 60) note('effects pile up ' , n, sc); }
    if (fxMax > 250) note('effects > 250 at once', n, sc);
  } catch (x) { note('CRASH ' + x.message + ' @' + (x.stack.split('\n')[1] || '').trim().replace(/.*\/src/, 'src'), n, sc); }
}
console.log('chips', names.length, 'runs', runs); for (const [k, m] of bad) console.log(k, '→', m.size, 'chips:', [...m].slice(0, 14).map(([n, l]) => n + '[' + l.join() + ']').join(' '));
