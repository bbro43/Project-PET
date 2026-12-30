// Story Mode's event runner (Checkpoint C, 15 Dec 2026): data-driven events, no executable strings. An event is
// { id, do: [op, …] } or a conversation { id, cases: [{ when, do }, …] } (the first case whose condition holds). Ops are
// one-key objects validated by src/story/validate.mjs:
//   say: pages            text pages ([[line, line], …]); face: { game, id } or actor ID; speaker
//   flag: { set, clear }  story flags (mission: true for optional mission flags)
//   objective: id         the active objective (null clears it)
//   grant: { claim, chips, zenny, items, programs }   once per claim ID, ever (repeat = no-op)
//   checkpoint: true      commit the slot (flags, grants, location, return stack together)
//   encounter: id         start a battle; the event waits for its result (never skipped)
//   jackIn: device        to the device's Net destination (operator: 'other' = someone else sends the Navi: the tunnel alone, no throw by Lan); jackOut: true back to its return anchor
//   transfer: { area, spawn, back }   human map transfer (back, engine 1.7: to where Lan last left that area, else the spawn); face: dir   the player's facing
//   wait: frames  fade: frames  music: song  sound: id
//   if: condition, then: [ops], else: [ops]
//   end: true             stop the event
//   chapter: id           the current chapter (packages, engine 1.0.0)
//   grant.display: 'now' (a receipt at once) | 'defer' (kept with the slot; the receipts command shows it at a safe moment)
//   receipts: true        show the slot's deferred receipts, once; screen: 'black' | 'field' (a presentation shot over black)
//   shop: id              open a merchant (src/story/economy.mjs); the event waits until the shop closes
//   trade: { id, give: { chips, zenny }, get: grant, repeat }   a chip trade (src/story/economy.mjs applyTrade)
// Implemented in B/C: all of the above. Architectural only (validated, not run): actorMove, camera, guest, restrict,
// passcode, transform — they report "not implemented" when reached.
import { grantItems, giveItem, applyTrade } from './economy.mjs';
import { karmaBand } from '../battle/karma.mjs';
export const OPS = ['chapter', 'ask', 'say', 'flag', 'objective', 'grant', 'checkpoint', 'encounter', 'jackIn', 'jackOut', 'transfer', 'face', 'wait', 'fade', 'music', 'sound', 'if', 'end', 'shop', 'trade', 'receipts', 'screen', 'open', 'guest', 'title', 'menu', 'camera', 'actorMove', 'playerMove', 'anim', 'lock', 'choice', 'tint', 'scene', 'insert', 'show', 'mail', 'film', 'fx', 'shake', 'flash', 'vanish', 'phase', 'elevator'];
export const FUTURE_OPS = ['restrict', 'passcode', 'transform'];
// ask: pages, face, yes: [ops], no: [ops] — a Yes / No question; the answer picks the branch. Never skipped (the player
// decides), like a battle.
const LIFT_OP = '@lift'; // the steps of an elevator ride (src/story/runtime.mjs builds them; no package can write one)
export const opName = op => LIFT_OP in op ? LIFT_OP : Object.keys(op).find(k => OPS.includes(k) || FUTURE_OPS.includes(k));

// Conditions: { flag }, { notFlag }, { objective }, { area }, { encounter: id } (won), { claim }, { chip: 'Name Code' }, { bought: shopId } (1.8),
// { chapter }, { trade: id } (done), { item }, { keyItem }, { zenny: { min } }, { karma: band (src/battle/karma.mjs: good, neutral, slight, evil) | { min, max } },
// { all: [...] }, { any: [...] }, { not: cond }. Missing = true.
export function holds(c, S, here = {}) {
  if (!c) return true;
  if (c.all) return c.all.every(x => holds(x, S, here));
  if (c.any) return c.any.some(x => holds(x, S, here));
  if (c.not) return !holds(c.not, S, here);
  if (c.flag) return S.flags.story.includes(c.flag) || S.flags.mission.includes(c.flag);
  if (c.notFlag) return !(S.flags.story.includes(c.notFlag) || S.flags.mission.includes(c.notFlag));
  if ('objective' in c) return S.objective === c.objective;
  if (c.looking) { const d = here.dirOf?.(c.looking.actor); return d != null && c.looking.dirs.includes(d); } // engine 1.15: which way a placed character faces now
  if (c.area) return here.area === c.area;
  if (c.encounter) return S.encounters[c.encounter]?.won === true;
  if (c.claim) return S.claims.includes(c.claim);
  if (c.chip) return (S.inventory.chips[c.chip] || 0) > 0;
  if (c.trade) return (S.trades || []).includes(c.trade);
  if (c.bought) return Object.values(S.shops?.[c.bought] || {}).some(n => n > 0); // engine 1.8: something from that merchant was bought in this slot
  if (c.chapter) return S.chapter === c.chapter;
  if ('guest' in c) return (S.guest ?? null) === c.guest;
  if ('folderReady' in c) { const F = S.pet?.['pet.folders.v1'], f = F?.folders?.[F.equipped ?? 0]; return (f?.chips?.length === 30) === !!c.folderReady; } // the equipped folder is a full, legal 30 (the editor only saves owned chips)
  if (c.equipped) { const N = S.pet?.['pet.navicust.v1'], [id, v] = [c.equipped.slice(0, c.equipped.lastIndexOf('.')), +c.equipped.slice(c.equipped.lastIndexOf('.') + 1)]; return [...(N?.parts || []), ...(N?.parts2 || [])].some(p => p.id === id && (p.variant ?? 0) === v); } // engine 1.20
  if (c.item) return (S.inventory.items[c.item] || 0) > 0;
  if (c.keyItem) return S.inventory.keyItems.includes(c.keyItem);
  if (c.zenny) return (S.zenny || 0) >= c.zenny.min;
  if (c.karma) { const k = S.pet?.['pet.karma.v1']?.value ?? 500; if (typeof c.karma === 'string') return c.karma === karmaBand(k); return (c.karma.min == null || k >= c.karma.min) && (c.karma.max == null || k <= c.karma.max); }
  return false;
}
// An event's ops for the current state (a conversation picks its case once, at start).
export function opsOf(E, S, here) {
  if (E.cases) { const C = E.cases.find(k => holds(k.when, S, here)); return C ? C.do : []; }
  return E.do || [];
}

// Lasting effects shared by playback and skip, so a skip leaves the same state. Grants happen once per claim ID.
export function applyFlag(S, f) {
  const L = f.mission ? S.flags.mission : S.flags.story;
  for (const x of [].concat(f.set || [])) if (!L.includes(x)) L.push(x);
  for (const x of [].concat(f.clear || [])) { const i = L.indexOf(x); if (i >= 0) L.splice(i, 1); }
}
export function applyGrant(S, g) {
  if (!g.claim || S.claims.includes(g.claim)) return false; // a grant without a claim ID never applies (validator rejects it)
  S.claims.push(g.claim);
  const shown = [];
  for (const it of grantItems(g)) { // chips into the pack and the Library (never the folder); programs unequipped
    const L = it.kind === 'chip' ? S.library?.chips?.[it.name] : null;
    shown.push(it.kind === 'chip' ? { ...it, newChip: !L, newCode: !L || !L.includes(it.code) } : it); giveItem(S, it);
  }
  if (g.display === 'defer') (S.receipts ||= []).push({ claim: g.claim, items: shown }); // shown later by the receipts command
  return shown;
}
// A receipt's pages: what a grant gave, NEW / NEW CODE marked.
export function receiptPages(items, names = {}) {
  return items.map(it => it.kind === 'chip' ? [`Got ${it.name} ${it.code}${it.n > 1 ? ' x' + it.n : ''}!`, it.newChip ? 'NEW chip!' : it.newCode ? 'NEW code!' : ''].filter(Boolean)
    : it.kind === 'zenny' ? [`Got ${it.n} Zenny!`] : it.kind === 'program' ? [`Got program ${names[it.key] || it.key}!`, 'It is in the Navi Customizer.'] : it.kind === 'subchip' ? [`Got SubChip ${it.name}!`] : it.kind === 'hp' ? [`Recovered ${it.n} HP.`] : [`Got ${it.id}!`]);
}

// A running event. host: { save(), say(pages, face, done), encounter(id, done), jackIn(device), jackOut(), transfer(area, spawn),
// face(dir), fade(frames), music(song), sound(id), objectiveChanged(id), warn(text) }. step() runs ops until one waits
// (a message, a wait, a fade, a battle) and returns false when the event is over. At most 64 ops a frame (a cycle guard).
export function startEvent(E, S, here, host) {
  const R = { id: E.id, stack: [{ ops: opsOf(E, S, here), pc: 0 }], waiting: null, done: false, skipping: false, t: 0 };
  R.step = () => run(R, S, here, host);
  R.skip = () => { R.skipping = true; if (R.waiting?.kind === 'say') { R.waiting = null; } if (R.waiting?.kind === 'film') R.waiting = null; if (R.waiting?.kind === 'cine') { host.cine?.('finish', null, true, () => {}); R.waiting = null; } return run(R, S, here, host); };
  return R;
}
function run(R, S, here, host) {
  if (R.done) return false;
  for (let guard = 0; guard < 64; guard++) {
    if (R.waiting) {
      const W = R.waiting;
      if (W.kind === 'frames') { if (R.skipping || --W.n <= 0) R.waiting = null; else return true; }
      else if (W.kind === 'encounter') { if (W.result == null) return true; R.waiting = null; R.skipping = false; } // a battle is never skipped
      else if (W.kind === 'move') return true; // until the move's fade has run
      else if (W.kind === 'ask') { if (W.answer == null) return true; R.waiting = null; R.stack.push({ ops: (W.answer ? W.op.yes : W.op.no) || [], pc: 0 }); }
      else return true; // a message: done() clears it
    }
    const top = R.stack[R.stack.length - 1];
    if (!top) { R.done = true; return false; }
    if (top.pc >= top.ops.length) { R.stack.pop(); continue; }
    const op = top.ops[top.pc++], k = opName(op);
    switch (k) {
      case 'say': if (R.skipping) break; R.waiting = { kind: 'say' }; host.say(op.say, op.face, () => { R.waiting = null; }, op.flow); return true;
      case 'chapter': S.chapter = op.chapter; break;
      case 'ask': { R.skipping = false; const W = R.waiting = { kind: 'ask', answer: null, op }; host.ask(op.ask, op.face, yes => { W.answer = !!yes; }, op.default === 'no'); return true; } // engine 1.8: default "no" starts the cursor on No
      case 'flag': applyFlag(S, op.flag); break;
      case 'objective': S.objective = op.objective; host.objectiveChanged?.(op.objective); break;
      case 'grant': { const r = applyGrant(S, op.grant); if (r) { host.granted?.(op.grant, R.skipping); if (op.grant.display === 'now' && !R.skipping) { R.waiting = { kind: 'say' }; host.say(receiptPages(r, host.programNames?.()), null, () => { R.waiting = null; }); return true; } } break; }
      case 'receipts': { const P = S.receipts || []; if (!P.length || R.skipping) break; const pages = P.flatMap(x => receiptPages(x.items, host.programNames?.())); R.waiting = { kind: 'say' }; host.say(pages, null, () => { S.receipts = []; R.waiting = null; }); return true; } // dismissed: cleared (kept on a reload before that); never gives again
      case 'checkpoint': host.checkpoint(); break;
      case 'screen': host.screen?.(op.screen); break;
      case 'guest': S.guest = op.guest && op.guest.end ? null : op.guest; host.guestChanged?.(); break; // a temporary Navi (saved with the slot); { end: true } brings the player's own back
      case 'menu': { const M = S.menu ||= {}; if (op.menu.unlock) M[op.menu.unlock] = true; if (op.menu.lock) M[op.menu.lock] = false; break; } // a START-menu item opens or closes with the story (F4)
      case 'open': { if (R.skipping) break; const W = R.waiting = { kind: 'screen' }; host.openScreen(op.open, () => { if (R.waiting === W) R.waiting = null; }); return true; } // a PET screen (folder, NaviCust); the event goes on when it is closed
      case 'mail': { if (R.skipping) break; const W = R.waiting = { kind: 'mail' }; host.mail(op.mail, () => { if (R.waiting === W) R.waiting = null; }); return true; } // engine 1.10 (F91): the same message as PET → E-Mail
      case 'shop': { if (R.skipping) break; const W = R.waiting = { kind: 'shop' }; host.shop(op.shop, () => { if (R.waiting === W) R.waiting = null; }); return true; }
      case 'trade': { const r = applyTrade(S, op.trade); host.traded?.(op.trade, r); break; }
      case 'encounter': { const W = R.waiting = { kind: 'encounter', result: null }; host.encounter(op.encounter, r => { W.result = r; }); return true; }
      // a move waits for its fade: the lines after it appear on the new map, not the one being left
      case 'jackIn': case 'jackOut': case 'transfer': {
        const W = R.waiting = { kind: 'move' }, done = () => { if (R.waiting === W) R.waiting = null; };
        const r = k === 'jackIn' ? host.jackIn(op.jackIn, done, op.operator) : k === 'jackOut' ? host.jackOut(op.jackOut === 'force', done) : host.transfer(op.transfer.area, op.transfer.back ? '@back:' + op.transfer.spawn : op.transfer.spawn, done);
        if (r === false) R.waiting = null; return true;
      }
      case 'face': host.face(op.face); break;
      case 'wait': if (!R.skipping) { R.waiting = { kind: 'frames', n: op.wait }; return true; } break;
      // fade: a number = a dip to black and back over that many frames; { to: "black" | "clear", frames } = a fade that stays
      // (the screen remains black until a fade to "clear"). Skipped, it lands at once on its end state.
      case 'fade': { const F = typeof op.fade === 'number' ? { to: 'dip', frames: op.fade } : op.fade; host.fade?.(F, R.skipping); if (!R.skipping && F.frames > 0) { R.waiting = { kind: 'frames', n: F.frames }; return true; } break; }
      // title: centred lines over black (a chapter card) for so many frames; the field and input wait
      case 'film': { if (R.skipping) break; const W = R.waiting = { kind: 'film' }; host.film(op.film.id, () => { if (R.waiting === W) R.waiting = null; }); return true; } // engine 1.15: a full-screen moving picture (src/story/films.mjs); SELECT skips it with the rest
      case 'title': { host.title?.(op.title, R.skipping); if (!R.skipping) { R.waiting = { kind: 'frames', n: op.title.frames ?? 120 }; return true; } host.title?.(null); break; }
      // Engine 1.3 cinematics (camera, actors, tint, scenes, inserts): the host runs them per frame; those that wait call done().
      // Skipped, each lands on its end state at once (a move ends at its last point, a pan on its target).
      case 'phase': S.phase = op.phase.to == null ? undefined : { id: op.phase.encounter, i: op.phase.to, wait: true }; if (!S.phase) delete S.phase; break; // engine 1.18: which phase of an encounter comes next (null: from the start)
      case 'elevator': { R.skipping = false; const W = R.waiting = { kind: 'lift' }; host.elevator(op.elevator, L => { if (R.waiting !== W) return; R.waiting = null; if (L) R.stack.push({ ops: L, pc: 0 }); }); return true; } // engine 1.19: the floor menu (a choice: it stops a skip), then the ride as ordinary steps
      case LIFT_OP: { const V = op[LIFT_OP], W = R.skipping || V.wait === false ? null : (R.waiting = { kind: V.move ? 'move' : 'cine' }), done = () => { if (W && R.waiting === W) R.waiting = null; }; if (V.move) { const Q = R.waiting = { kind: 'move' }; host.lift(V, R.skipping, () => { if (R.waiting === Q) R.waiting = null; }); return true; } host.lift(V, R.skipping, done); if (W && R.waiting === W) return true; break; }
      case 'fx': case 'shake': case 'flash': case 'vanish': // engine 1.18
      case 'camera': case 'actorMove': case 'playerMove': case 'tint': {
        const v = op[k], wait = (v && typeof v === 'object' && v.wait === false) ? false : !R.skipping;
        const W = wait ? (R.waiting = { kind: 'cine' }) : null; const done = () => { if (W && R.waiting === W) R.waiting = null; };
        if (host.cine) host.cine(k, v, R.skipping, done); else done(); if (W && R.waiting === W) return true; break;
      }
      case 'anim': case 'lock': case 'scene': case 'show': host.cine?.(k, op[k], R.skipping, () => {}); break;
      case 'insert': { // a display panel (a PET screen, a dashboard label): held for its frames, else until A
        host.cine?.('insert', op.insert, R.skipping, () => {}); if (R.skipping) { host.cine?.('insert', null, true, () => {}); break; }
        const W = R.waiting = { kind: 'cine' }; host.cine?.('insertWait', op.insert, false, () => { if (R.waiting === W) R.waiting = null; }); return true;
      }
      case 'choice': { // more than two answers: the first option when skipped is never taken — a choice stops a skip
        R.skipping = false; const W = R.waiting = { kind: 'choice' };
        host.choose?.(op.choice, i => { if (R.waiting === W) { R.waiting = null; const O = op.choice.options[i]; if (O?.do) R.stack.push({ ops: O.do, pc: 0 }); } }); return true;
      }
      case 'music': if (op.music == null && op.fade) host.musicFade?.(R.skipping ? 0 : op.fade); else host.music?.(op.music); break;
      case 'sound': if (!R.skipping) host.sound?.(op.sound); break;
      case 'if': R.stack.push({ ops: holds(op.if, S, here) ? op.then || [] : op.else || [], pc: 0 }); break;
      case 'end': R.stack.length = 0; R.done = true; return false;
      default: host.warn?.(`${R.id}: op ${k || JSON.stringify(op)} is not implemented`); break;
    }
  }
  host.warn?.(`${R.id}: more than 64 ops in one frame`); return true;
}
