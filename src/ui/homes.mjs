// Homepages for sale on the net (owner, 8 Dec 2026). Each stands on a square in an area (data/cyberworld-net.mjs homes),
// blocked off until it is bought: A at the block asks to buy it for its Zenny. A bought one is a link like the gateways:
// walking onto the square takes MegaMan into it, and its way back (on its first link spot) returns him to the square.
// A homepage has no random battles. Bought homepages are kept in the net save (world.homes).
import NET from '../../data/cyberworld-net.mjs';
import { mapKey, parseKey, homeExit, homeSpots, areaName, inNet, fixedSpot } from './net.mjs';

export const HOMES = NET.homes || [];
export const HOME_PRICE = NET.homePrices || { small: 3000, large: 10000 };
const norm = k => k.toUpperCase().replace(/^BN/, 'bn');
export const homeAt = (game, group, map) => HOMES.find(h => norm(h.home) === norm(mapKey(game, group, map))) || null;
// A bought homepage's nickname (set at its sign, saved with the net) or its own name.
export const homeName = (w, h) => w?.names?.[h.id] || homeLabel(h);
export const homeLabel = h => `${h.area} ${h.size === 'large' ? 'Large' : 'Small'} HP`; // no brackets: the game's fonts have none

// Portal squares (owner, 8 Dec 2026): the games' homepage link squares, drawn on the floor under everyone, the same design
// at both ends of a homepage's or story computer's link. BN4 map object 7/2 (8 designs: Lan's soccer ball, Mayl's bear, …),
// BN5 7/12 (6) and BN6 7/136 (5), each an animation; homepages take them in turn, then the story computers.
export const DESIGNS = [...[0, 1, 2, 3, 4, 5, 6, 7].map(a => ({ game: 'bn4', sprite: 2, anim: a })), ...[0, 1, 2, 3, 4, 5].map(a => ({ game: 'bn5', sprite: 12, anim: a })), ...[0, 1, 2, 3, 4].map(a => ({ game: 'bn6', sprite: 136, anim: a }))];
const designOf = (list, item, offset = 0) => DESIGNS[(list.indexOf(item) + offset) % DESIGNS.length];
// The block on a homepage for sale: the games' security cube (BN4 map object 7/7, BN5 7/1, BN6 7/1: animation 0 shut,
// 1 opening), whichever game is imported first.
export const CUBES = [{ game: 'bn4', sprite: 7 }, { game: 'bn5', sprite: 1 }, { game: 'bn6', sprite: 1 }];
export function cubeFrames(ow, anim) { for (const c of CUBES) { const fr = ow?.nets?.[c.game]?.objectSprite?.(7, c.sprite, anim, 0); if (fr?.length) return fr; } return null; }
export function frameAt(fr, t, loop = true) { const tot = fr.reduce((a, q) => a + (q.ticks || 1), 0); if (!loop && t >= tot) return null; let u = t % tot, k = 0; while (u >= (fr[k].ticks || 1)) u -= fr[k++].ticks || 1; return fr[k]; }

// The links a map gets from homepages: in an area, one per bought homepage on its square; in a homepage, the way back.
const at = F => ({ x: F.x, y: F.y, z: F.z });
export function homeLinks(ow, w, game, group, map) {
  const here = norm(mapKey(game, group, map)), own = w.homes || new Set(), out = [];
  for (const h of HOMES) {
    if (norm(h.at) === here && own.has(h.id)) {
      const P = parseKey(norm(h.home)), E = homeExit(ow, P.game, P.group, P.map); if (!E) continue;
      const F = fixedSpot(ow, h); out.push({ x: F.x, y: F.y, z: F.z, label: homeLabel(h), design: designOf(HOMES, h), to: { ...P, x: E.x, y: E.y, z: E.z, dir: 4, type: 'gate' } });
    }
    if (norm(h.home) === here) {
      const E = homeExit(ow, game, group, map), A = parseKey(norm(h.at)); if (!E) continue;
      out.push({ x: E.x, y: E.y, z: E.z, label: areaName(A.game, A.group, A.map), design: designOf(HOMES, h), to: { ...A, ...at(fixedSpot(ow, h)), dir: 4, type: 'gate' } });
    }
  }
  return out;
}
// Story computers (data/cyberworld-net.mjs comps): an open link on their square, and the way back on the computer's first
// link spot.
export const COMPS = NET.comps || [];
export function compLinks(ow, game, group, map) {
  const here = norm(mapKey(game, group, map)), out = [];
  for (const c of COMPS) {
    if (norm(c.at) === here) { const P = parseKey(norm(c.enter)), E = homeExit(ow, P.game, P.group, P.map); if (E) out.push({ ...at(fixedSpot(ow, c)), label: c.name, design: designOf(COMPS, c, HOMES.length), to: { ...P, x: E.x, y: E.y, z: E.z, dir: 4, type: 'gate' } }); }
    if (norm(c.enter) === here) { const E = homeExit(ow, game, group, map), A = parseKey(norm(c.at)); if (E) out.push({ compBack: true, x: E.x, y: E.y, z: E.z, label: areaName(A.game, A.group, A.map), design: designOf(COMPS, c, HOMES.length), to: { ...A, ...at(fixedSpot(ow, c)), dir: 4, type: 'gate' } }); }
  }
  for (const [parent, kids] of Object.entries(NET.compChain || {})) {
    const P = parseKey(norm(parent));
    if (norm(parent) === here) { const S = homeSpots(ow, game, group, map, 2 + kids.length); kids.forEach((k, i) => { const K = parseKey(norm(k)), E = homeExit(ow, K.game, K.group, K.map), q = S[2 + i]; if (E && q) out.push({ ...at(q), label: areaName(K.game, K.group, K.map), to: { ...K, x: E.x, y: E.y, z: E.z, dir: 4, type: 'gate' } }); }); }
    const i = kids.findIndex(k => norm(k) === here);
    if (i >= 0) { const E = homeExit(ow, game, group, map), at = homeSpots(ow, P.game, P.group, P.map, 2 + kids.length)[2 + i]; if (E && at) out.push({ x: E.x, y: E.y, z: E.z, label: areaName(P.game, P.group, P.map), to: { ...P, x: at.x, y: at.y, z: at.z, dir: 4, type: 'gate' } }); }
  }
  return out;
}
// The blocks on squares whose homepage isn't bought yet.
export function homeBlocks(w, game, group, map, ow = null) {
  const here = norm(mapKey(game, group, map)), own = w.homes || new Set();
  return HOMES.filter(h => norm(h.at) === here && !own.has(h.id)).map(h => ({ ...at(ow ? fixedSpot(ow, h) : h), home: h }));
}
export const BLOCK_BODY = 14, BLOCK_REACH = 26;
export function blockAt(w) {
  let best = null, bd = BLOCK_REACH;
  for (const b of w.blocks || []) { const d = Math.hypot(b.x - w.x, b.y - w.y); if (d <= bd) { best = b; bd = d; } }
  return best;
}
// A at a block: "Buy … for N Zenny?" Yes buys it (if MegaMan has the Zenny) and opens the square; `done` is called after a
// purchase (the app saves the net and refreshes the map's links).
export function offerHome(w, b, done) {
  const h = b.home, price = HOME_PRICE[h.size] ?? 3000;
  w.msg = { pages: [[`This ${h.size} homepage`, 'is for sale.'], [`Buy it for ${price} Zenny?`, `You have ${w.zenny | 0} Z.`]], i: 0, sel: 0, ask: {
    yes: () => {
      if ((w.zenny | 0) < price) { w.msg = { pages: [['Not enough Zenny...', `It costs ${price} Z.`]], i: 0 }; return; }
      w.zenny -= price; (w.homes ||= new Set()).add(h.id); done?.(h);
      w.msg = { pages: [['You bought the homepage!', 'Step onto the square', 'to go in.']], i: 0 };
    },
    no: () => {},
  } };
  return true;
}
// An app-drawn block (a translucent cube with a lock band) until the game's road block sprite is picked.
export function drawBlock(g, x, y, t) {
  const s = 10, h = 14, glow = 0.55 + 0.15 * Math.sin(t / 12);
  g.save(); g.globalAlpha = 0.9;
  g.fillStyle = `rgba(232,72,120,${glow})`; g.beginPath(); g.moveTo(x, y - h - s / 2 * 0); g.lineTo(x + s * 1.6, y - h + s * 0.8); g.lineTo(x, y - h + s * 1.6); g.lineTo(x - s * 1.6, y - h + s * 0.8); g.closePath(); g.fill(); // top
  g.fillStyle = `rgba(160,32,80,${glow})`; g.beginPath(); g.moveTo(x - s * 1.6, y - h + s * 0.8); g.lineTo(x, y - h + s * 1.6); g.lineTo(x, y + s * 0.6); g.lineTo(x - s * 1.6, y - s * 0.2); g.closePath(); g.fill(); // left
  g.fillStyle = `rgba(200,48,104,${glow})`; g.beginPath(); g.moveTo(x + s * 1.6, y - h + s * 0.8); g.lineTo(x, y - h + s * 1.6); g.lineTo(x, y + s * 0.6); g.lineTo(x + s * 1.6, y - s * 0.2); g.closePath(); g.fill(); // right
  g.strokeStyle = '#ffd0e0'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - s * 1.6, y - h + s * 0.8 + 6); g.lineTo(x, y - h + s * 1.6 + 6); g.lineTo(x + s * 1.6, y - h + s * 0.8 + 6); g.stroke();
  g.restore();
}

// The homepage's sign (BN5 Yai's HP billboard: BN5 object sprite category 7, id 21, animation 1): on its second link spot.
// A at it opens a list: set the homepage as the login point (JACK IN starts here), pick its wallpaper, or leave.
export const SIGN_SPRITE = { game: 'bn5', category: 7, sprite: 21, anim: 1 }, SIGN_REACH = 20;
// Where it stands (owner, 9 Dec 2026): 3–4 floor squares (a square is 32 units: 96–128, else 80) from the homepage's link pad, on open floor — the
// whole board and a margin round it on the floor, no trigger under it — the most open such spot (app placement).
const SIGNS = new Map();
export function homeSign(ow, game, group, map) {
  const k = mapKey(game, group, map); if (SIGNS.has(k)) return SIGNS.get(k) && { ...SIGNS.get(k) };
  const S = homeSpots(ow, game, group, map, 2), E = S[0], M = ow.nets?.[game]?.map?.(group, map); let best = null;
  if (E && M?.floorAt) {
    const trig = new Set(); for (const [c, L] of M.triggers || []) if (L.length) trig.add(c);
    const cell = (x, y) => (Math.floor(y / 8) + 0x7F) * 0xFE + Math.floor(x / 8) + 0x7F;
    const open = (x, y, z) => M.floorAt(x, y, z) != null && !trig.has(cell(x, y));
    const fits = (x, y, z) => { for (let a = x - 40; a <= x + 8; a += 4) for (let b = y - 12; b <= y + 12; b += 4) if (!open(a, b, z)) return false; return true; }; // the board runs 32 units along x behind its anchor
    for (const r of [112, 96, 128, 80]) for (let i = 0; i < 48; i++) {
      const t = (i / 48) * Math.PI * 2, x = Math.round(E.x + r * Math.cos(t)), y = Math.round(E.y + r * Math.sin(t)), z = E.z || 0;
      if (Math.hypot(x - 16 - E.x, y - E.y) < 40 || !fits(x, y, z)) continue; // the board's middle stays well off the pad too
      let room = 0; for (let a = -32; a <= 32; a += 8) for (let b = -32; b <= 32; b += 8) room += open(x - 16 + a, y + b, z);
      const score = room - Math.abs(r - 112) / 2 - (r === 80) * 20; if (!best || score > best.score) best = { x, y, z, score };
    }
  }
  const p = best || S[1] || (E && { x: E.x + 32, y: E.y, z: E.z }), out = p ? { x: p.x, y: p.y, z: p.z || 0 } : null;
  SIGNS.set(k, out); return out && { ...out };
}
// The board's foot as a line on the map: measured from the sprite (BN5 7/21 anim 1, origin 32,42): the post feet sit at
// screen (-30,+13) and (-2,-1) from the anchor, i.e. map x from anchor-28 to anchor, y anchor-3 (it runs along map x).
export const signLine = S => ({ ax: S.x - 28, bx: S.x, y: S.y - 3, z: S.z || 0 });
export function signDist(S, x, y) { const L = signLine(S), cx = Math.max(L.ax, Math.min(L.bx, x)); return Math.hypot(x - cx, y - L.y); }
// A reaches it from either side, anywhere along the board (was: only near its right post).
export function signNear(w) { const s = w.homeSign; return s && signDist(s, w.x, w.y) <= SIGN_REACH ? s : null; }
// Wallpapers: every area backdrop of the merged net (one per backdrop, named after the first area that shows it), then the
// battle backgrounds (Settings' list).
export function wallpapers(ow, bgNames) {
  const out = [{ label: 'The game\'s own', wall: null }], seen = new Set();
  for (const [game, groups] of Object.entries(NET.maps)) for (const [g, n] of Object.entries(groups)) for (let m = 0; m < n; m++) {
    const G = +g; if (!inNet(game, G, m)) continue; const name = NET.names?.[game]?.[G]?.[m]; if (!name) continue;
    const key = ow.nets?.[game]?.backdropKey?.(G, m); if (!key || seen.has(game + key)) continue; seen.add(game + key);
    out.push({ label: name, wall: { kind: 'net', game, group: G, map: m } });
  }
  for (const [game, names] of Object.entries(bgNames || {})) for (const [n, label] of Object.entries(names)) out.push({ label: `${game.toUpperCase()} battle: ${label}`, wall: { kind: 'battle', key: `${game}:${n}` } });
  return out;
}
export function signMenu(w, ow, h, bgNames, save, rename) { // rename(current, done): asks for a nickname (owner, 9 Dec 2026)
  const items = [
    { label: w.login === h.id ? 'Login point: on' : 'Set as login point', act: () => { w.login = w.login === h.id ? null : h.id; save?.(); w.choice = null; w.msg = { pages: [[w.login === h.id ? 'JACK IN will start' : 'JACK IN starts where', w.login === h.id ? 'at this homepage.' : 'you last saved.']], i: 0 }; } },
    { label: 'Wallpaper', act: () => { const L = wallpapers(ow, bgNames); const cur = JSON.stringify((w.walls || {})[h.id] || null); w.choice = { title: 'Wallpaper', items: L.map(x => ({ label: x.label, act: () => { (w.walls ||= {})[h.id] = x.wall; w.homeWall = x.wall; save?.(); }, preview: () => { w.homeWall = x.wall; } })), sel: Math.max(0, L.findIndex(x => JSON.stringify(x.wall) === cur)), keep: true, cancel: () => { w.homeWall = (w.walls || {})[h.id] || null; } }; } },
    ...(rename ? [{ label: 'Rename', act: () => { w.choice = null; rename(homeName(w, h), name => { (w.names ||= {})[h.id] = name; if (w.home === h.id) w.area = name; save?.(); w.msg = { pages: [['Renamed to', name + '.']], i: 0 }; }); } }] : []),
    { label: 'Leave', act: () => { w.choice = null; } },
  ];
  w.choice = { title: homeName(w, h), items, sel: 0 };
}
// The list: Up / Down move (a wallpaper shows as the cursor moves), A picks, B backs out.
export function choiceInput(w, k) {
  const C = w.choice; if (!C) return;
  if (k === 'up' || k === 'down') { C.sel = (C.sel + (k === 'up' ? -1 : 1) + C.items.length) % C.items.length; C.items[C.sel].preview?.(); return; }
  if (k === 'b') { C.cancel?.(); w.choice = null; return; }
  if (k === 'a') { const it = C.items[C.sel]; if (C.keep) { it.act(); w.choice = null; } else it.act(); }
}
