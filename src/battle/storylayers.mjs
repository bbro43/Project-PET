// Story encounter layers (story engine 1.18, app-made, 28 Dec 2026): things a campaign can put on one encounter's foe. All of it lives in
// that battle's state (e.layer, s.layers); a battle that names none of it has neither and runs exactly as before.
//
//   shield    { hp, label?, weak?: [kind], regen?: { after, times? } }   a separate, destructible layer over the foe with its own HP and bar. Hits
//             take the shield's HP, never his; the hit that breaks it goes no further. weak: only these kinds of hit count, the rest
//             bounce off. regen: it stands again, whole, `after` battle frames later, `times` times (default: always).
//             The foe's own defences come first: the Life Virus's aura absorbs or breaks as in the game, then the shield, then HP.
//             replace: true (engine 1.19): it stands in place of the Life Virus's aura, which stays down until the shield is gone and goes up
//             the moment it breaks.
//   bars      [{ hp, color? }]   further HP bars after the first: at 0 HP the next one fills; the surplus of the last hit is dropped.
//   invuln    { frames? }        nothing hurts him for so long (none: until a cue's `invuln: 0`).
//   finisher  { by: [kind], text? }   only a hit of one of these kinds can take the last HP; anything else leaves 1.
//   bar       true               his HP as a bar at the foot of the screen, beside the number under him.
// A hit's kinds: 'buster', 'charge' (any charge shot, a Navi's own sword charge too), 'sword' (a sword chip or a sword charge), 'chip', 'pa' (a
// Program Advance), 'navi' (a Navi chip), the element ('fire', 'aqua', 'elec', 'wood', 'none'), or 'chip:<Name>'.
export const HIT_KINDS = ['buster', 'charge', 'sword', 'chip', 'pa', 'navi', 'fire', 'aqua', 'elec', 'wood', 'none'];
export const BAR_COLORS = { green: ['#40d860', '#a0ffb0'], purple: ['#a040e0', '#e0a0ff'], blue: ['#3080f0', '#a0d0ff'], red: ['#e04040', '#ffb0a0'], yellow: ['#e8b020', '#fff0a0'] };

export function hitKinds(src, extra, info) { // info(name) → { sword, pa, navi } for a chip (src/battle/engine.mjs)
  const K = new Set(), name = String(src ?? ''), own = name.startsWith('#');
  if (extra.fx === 'charge' || (extra.chip && own)) K.add('charge'); else if (extra.fx === 'buster' && !extra.chip) K.add('buster');
  if (extra.chip) { const I = info(name.replace(/^#/, '')) || {}; if (I.sword || /sword|swrd/i.test(name)) K.add('sword'); if (!own) { K.add('chip'); K.add('chip:' + name); if (I.pa) K.add('pa'); if (I.navi) K.add('navi'); } }
  K.add(extra.element || 'none'); return K;
}
const any = (K, L) => L.some(k => K.has(k));

export function setupLayers(s, L) {
  if (!L) return; const e = s.enemies.find(q => q.kind === 'navi') || s.enemies.find(q => q.kind !== 'coil'); if (!e) return;
  s.layers = { foe: e.id, say: null };
  e.layer = { shield: null, inv: 0, by: L.finisher?.by || null, byText: L.finisher?.text || null, bars: (L.bars || []).map(b => ({ ...b })), color: 'green', bar: !!(L.bar || L.bars?.length), total: 1 + (L.bars?.length || 0) };
  if (L.shield) giveShield(e, L.shield);
  if (L.invuln) e.layer.inv = L.invuln.frames || Infinity;
}
export function giveShield(e, S) { if (e.layer) e.layer.shield = S ? { hp: S.hp, max: S.hp, label: S.label || 'SHIELD', color: S.color || 'purple', weak: S.weak || null, replace: !!S.replace, after: S.regen?.after || 0, left: S.regen ? S.regen.times ?? Infinity : 0, t: 0, hit: 0, cfg: S } : null; }
export const auraReplaced = e => !!(e.layer?.shield?.replace && e.layer.shield.hp > 0); // engine 1.19: the shield stands instead of his own aura
const say = (s, text, tone = 'info', t = 110) => { if (s.layers) s.layers.say = { text, tone, t }; };

// Nothing passes: before the foe's own defences, so an aura isn't spent either.
export function layerInvulnerable(s, e) { if (!(e.layer?.inv > 0)) return false; e.guardHit = true; s.events.push({ type: 'guard', target: e.id }); s.effects.push({ kind: 'guard', x: e.x, y: e.y, t: 0 }); return true; }
// After the foe's own defences: true when the shield took the hit.
export function layerShield(s, e, damage, kinds) {
  const S = e.layer?.shield; if (!S || !(S.hp > 0) || !(damage > 0)) return false;
  if (S.weak && !any(kinds(), S.weak)) { s.events.push({ type: 'guard', target: e.id }); s.effects.push({ kind: 'guard', x: e.x, y: e.y, t: 0 }); say(s, 'It bounced off!'); return true; }
  S.hp = Math.max(0, S.hp - damage); S.hit = 8; S.t = 0; s.events.push({ type: 'hit', target: e.id, damage }); s.effects.push({ kind: 'spark', x: e.x, y: e.y, t: 0 });
  if (!S.hp) { if (S.replace && e.auraFull) e.auraMin = e.auraFull; S.broke = (S.broke || 0) + 1; s.layers.broken = (s.layers.broken || 0) + 1; s.effects.push({ kind: 'blast', x: e.x, y: e.y, t: 0 }); s.events.push({ type: 'shieldBreak', target: e.id }, { type: 'sound', id: 0x70, game: 'bn6' }); say(s, `${S.label === 'SHIELD' ? 'The shield' : S.label} is down!`, 'good'); }
  return true;
}
// The damage that may reach his HP: the last HP kept for a finisher, and a spent bar's surplus.
export function layerDamage(s, e, damage, kinds) {
  const L = e.layer; if (!L || damage < e.hp || !(damage > 0)) return damage;
  if (L.bars.length) return Math.max(0, e.hp - 1); // the next bar opens in stepLayers
  if (L.by && !any(kinds(), L.by)) { if (e.hp <= 1 || !L.told) say(s, L.byText || 'Finish it!', 'goal', 150); L.told = true; return Math.max(0, e.hp - 1); }
  return damage;
}
// Floors for harm that isn't a hit (poison panels and the like): it never touches a shielded or untouchable foe, nor takes the last HP kept.
export function layerHarm(e, d) { const L = e.layer; if (!L) return d; if (L.inv > 0 || L.shield?.hp > 0) return 0; return L.by || L.bars.length ? Math.min(d, Math.max(0, e.hp - 1)) : d; }
export function layerSpill(e, damage) { const L = e.layer; if (L?.bars.length && e.hp > 0 && damage >= e.hp) L.next = true; } // the hit would have emptied this bar
export function stepLayers(s) {
  const Y = s.layers; if (!Y) return; if (Y.say && --Y.say.t <= 0) Y.say = null;
  for (const e of s.enemies) { const L = e.layer; if (!L || e.hp <= 0) continue; const S = L.shield;
    if (L.inv > 0 && L.inv !== Infinity && --L.inv === 0) say(s, 'Now he can be hurt!', 'good');
    if (L.next && L.bars.length) { const b = L.bars.shift(); L.next = false; e.hp = e.maxHp = b.hp; L.color = b.color || 'purple'; s.effects.push({ kind: 'blast', x: e.x, y: e.y, t: 0 }); s.events.push({ type: 'sound', id: 0x8A, game: 'bn6' }); Y.bar = (Y.bar || 0) + 1; }
    if (S) { if (S.hit > 0) S.hit--; if (!S.hp && S.after && S.left > 0 && ++S.t >= S.after) { S.hp = S.max; S.t = 0; S.left--; say(s, `${S.label === 'SHIELD' ? 'The shield' : S.label} is back!`, 'danger'); } }
  }
}
// What a cue may do to the foe (engine 1.18): heal: n | "50%" (sets nothing below what he has), shield, invuln: frames | true | 0.
export function layerCue(s, c) {
  if (c.heal == null && c.shield === undefined && c.invuln == null) return; const e = s.enemies.find(q => q.id === s.layers?.foe) || s.enemies.find(q => q.kind === 'navi') || s.enemies.find(q => q.kind !== 'coil'); if (!e) return;
  if (!e.layer) { s.layers ||= { foe: e.id, say: null }; e.layer = { shield: null, inv: 0, by: null, byText: null, bars: [], color: 'green', bar: false, total: 1 }; }
  if (c.heal != null && e.hp > 0) { const to = typeof c.heal === 'string' ? Math.round(e.maxHp * parseFloat(c.heal) / 100) : c.heal; if (to > e.hp) { e.hp = Math.min(e.maxHp, to); s.effects.push({ kind: 'heal', x: e.x, y: e.y, t: 0 }); s.events.push({ type: 'sound', id: 0x8A, game: 'bn6' }); } }
  if (c.shield !== undefined) giveShield(e, c.shield);
  if (c.invuln != null) e.layer.inv = c.invuln === true ? Infinity : c.invuln;
}
