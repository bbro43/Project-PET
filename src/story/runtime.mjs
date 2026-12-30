// Story Mode's session and screens (Checkpoint C, 15 Dec 2026). One active session owns the slot, the location, the
// controlled actor, the input context (slots, human field, Net field, dialogue, menu, battle, transition), the running
// event, the objective and the return stack. Only the active context reads input; held and pressed keys are cleared at
// every boundary (host.clearInput). The battle itself is the app's existing battle (host.startBattle); its result comes
// back once, tagged with the session's attempt number, and a late or repeated result is ignored.
import { portrait } from '../ui/nncolors.mjs';
import { createWorld, stepWorld, drawWorld, worldText, msgInput, warpPads } from '../ui/cyberworld.mjs';
import { layoutPages } from './layout.mjs';
import { setActor, enterArea, stepHuman, refuseExit, resolveExit, drawHuman, humanNet, refreshActors, pickInteraction, insideSolid, actorAt } from './human.mjs';
import { LIFT, doorOf, doorSpot, inside as carSpot, outside as clearSpot, sill, floorsFrom } from './elevators.mjs';
import { createCine } from './cine.mjs';
import { startEvent, holds, applyGrant } from './script.mjs';
import { newSave, readSlot, writeSlot, copySlot, deleteSlot, slotGen, bumpGen, slotProfile, SLOTS, lastKey } from './save.mjs';
import { assessSave } from './package.mjs';
import { battleRewards, applyRewards, registerPA } from './economy.mjs';
import { openStoryShop, stepStoryShop, storyShopInput, drawStoryShop } from './shopui.mjs';
import { storyWorld, storyArrive, storyWarpDest, sharedLanding, sharedMap, keyOf, mapKey } from './net.mjs';
import { merchantAt, drawChat, selCursor, nextArrow, createPetMenu, petInput, petFade, drawPetMenu, drawMsg, PET_DIM } from '../ui/cyberworld.mjs';
import { openMailScreen, stepMail, mailInput, closeMail, drawMail } from './mailui.mjs';
import { FILMS } from './films.mjs';
import { STORY_MODES } from '../battle/storymodes.mjs';
import { actorSet } from '../../data/story/actors.mjs';
import { JACK_IN } from '../rom/jackin.mjs';
import { engineCatalog } from './catalog.mjs';
import DROPS from '../../data/story/drops.mjs';
import { UI_SOUND } from '../../data/sounds.mjs';

const FADE = 12; // frames to black and back (as the net's warps)

export function createStory(host, content) {
  const { scenario: SC, areas: AREAS, devices: DEVICES } = content;
  const NETS = Object.fromEntries(Object.entries(content.nets || {}).map(([k, N]) => [k, { ...N, ...(N.exact ? {} : sharedMap(N.game, N.group, N.map)) }])); // every Net record on the shared Cyberspace's map
  const refs = { areas: AREAS, nets: NETS };
  const st = { screen: 'slots', cur: 0, sub: null, info: null, S: null, slot: 0, ctx: null, w: null, R: null, queue: [], attempt: 0, menu: null, fade: null, last: '', t: 0, warn: [] };
  const ow = () => host.bank()?.overworld;
  // A package's slots are its own (keyed by package ID); the dev test keeps the legacy keys. A package slot is assessed
  // against the installed content before it can be continued (src/story/package.mjs assessSave): refused saves are shown
  // with the reason and left exactly as they are.
  const ns = content.meta?.id || null, LAST = lastKey(ns);
  const slotRows = () => Array.from({ length: SLOTS }, (_, i) => {
    const r = { n: i + 1, ...readSlot(i + 1, ns ? null : refs, ns) };
    if (ns && r.state === 'ok') { const A = assessSave(r.save, content); r.assess = A; if (!['ok', 'newerContent', 'migrate'].includes(A.state)) r.state = 'refused'; }
    return r;
  });
  const here = () => ({ area: st.ctx === 'human' ? st.w?.areaId : st.w?.netId, dirOf: pid => (st.w?.npcs || []).find(n => n.pid === pid && !n.hidden)?.dir ?? null });
  const note = t => { st.last = t; const T = (st.trace ||= []); T.push(t); if (T.length > 300) T.shift(); }; // the last few runtime notes (tests and the development display)

  // ---------- slots ----------
  function open() { st.screen = 'slots'; st.sub = null; st.info = null; st.rows = slotRows(); const l = +(globalThis.localStorage?.getItem(LAST) || 1); st.cur = Math.max(0, Math.min(SLOTS - 1, l - 1)); host.clearInput(); }
  function slotsInput(k) {
    const rows = st.rows, R = rows[st.cur];
    if (st.info) { if (k === 'a' || k === 'b') { st.info = null; } return; }
    if (st.sub) {
      const S = st.sub;
      if (S.lines && !S.armed) { if (k === 'a') return; } // the Yes of a delete needs a fresh press (see slotsRelease)
      const i0 = S.i;
      if (k === 'up' || (S.yesno && k === 'left')) S.i = (S.i + S.items.length - 1) % S.items.length; else if (k === 'down' || (S.yesno && k === 'right')) S.i = (S.i + 1) % S.items.length;
      else if (k === 'b') { host.sound(UI_SOUND.menuBack); st.sub = S.back || null; } else if (k === 'a') { host.sound(UI_SOUND.menuSelect); S.items[S.i].go(); }
      if (S.i !== i0) host.sound(UI_SOUND.menuCursor);
      return;
    }
    if (k === 'up' || k === 'down') host.sound(UI_SOUND.menuCursor);
    if (k === 'up') st.cur = (st.cur + SLOTS - 1) % SLOTS; else if (k === 'down') st.cur = (st.cur + 1) % SLOTS;
    else if (k === 'b') return host.exit();
    else if (k === 'a') { host.sound(UI_SOUND.menuSelect);
      if (R.state === 'empty') st.sub = confirm(`Start a new game in slot ${R.n}?`, () => newGame(R.n));
      else if (R.state === 'ok') st.sub = { title: `Slot ${R.n}`, i: 0, items: [
        { label: 'Continue', go: () => cont(R) },
        { label: 'Copy Save', go: () => { st.sub = pickSlot(R.n) } },
        { label: 'New Game', go: () => { st.sub = confirm(`Erase slot ${R.n} and start over?`, () => newGame(R.n)); } },
        delItem(R), { label: 'Back', go: () => { st.sub = null; } }] };
      else if (R.state === 'refused') st.sub = { title: `Slot ${R.n} can't be loaded`, i: 0, items: [{ label: 'Why?', go: () => { st.info = R.assess.why + (R.assess.problems?.length ? ' (' + R.assess.problems[0] + ')' : ''); } }, { label: 'New Game', go: () => { st.sub = confirm(`Erase slot ${R.n} and start over?`, () => newGame(R.n)); } }, { label: 'Back', go: () => { st.sub = null; } }] };
      else if (R.state === 'damaged') st.sub = { title: `Slot ${R.n} is damaged`, i: 0, items: [{ label: 'New Game', go: () => { st.sub = confirm(`Replace damaged slot ${R.n}?`, () => newGame(R.n)); } }, delItem(R), { label: 'Back', go: () => { st.sub = null; } }] };
      else st.sub = { title: `Slot ${R.n}: newer app`, i: 0, items: [{ label: 'Why?', go: () => { st.info = `Slot ${R.n} was saved by a newer version of the app (format ${R.version}). It is left untouched.`; } }, delItem(R), { label: 'Back', go: () => { st.sub = null; } }] };
    }
  }
  function cont(R) { // migrate first when needed: the updated copy is written (the old save kept as .bak), then played
    const A = R.assess;
    if (A?.state === 'migrate') { if (!writeSlot(R.n, A.save, ns)) { st.info = `Couldn't update slot ${R.n} (storage full?). It is unchanged.`; st.sub = null; return; } note(`migrated ${A.log.join(',')}`); return begin(R.n, A.save); }
    begin(R.n, A?.state === 'ok' && A.save ? A.save : R.save); // ok: the copy that records the installed content version (written at the next save)
    if (A?.state === 'newerContent' || A?.why) note(A.why);
  }
  // F31 Delete Save: this campaign's slot only; No is the default, B backs out, Yes needs its own press (held A doesn't count)
  function delItem(R) { return { label: 'Delete Save', go: () => { st.sub = { ...confirm(`Delete save slot ${R.n}?`, () => {
    const ok = deleteSlot(R.n, ns); st.rows = slotRows();
    st.info = ok ? `Slot ${R.n} deleted.` : `Couldn't delete slot ${R.n}. It is unchanged.`; }), lines: [content.meta?.title || 'Story Mode', 'This cannot be undone.'] }; } }; }
  function confirm(q, yes) { const back = st.sub; return { title: q, i: 1, back, yesno: true, items: [{ label: 'Yes', go: () => { st.sub = null; yes(); } }, { label: 'No', go: () => { st.sub = back; } }] }; }
  function pickSlot(from) { const back = st.sub; return { title: `Copy slot ${from} to`, i: 0, back, items: [...st.rows.filter(r => r.n !== from).map(r => ({ label: `Slot ${r.n}${r.state === 'empty' ? ' (empty)' : ''}`, go: () => {
    const doIt = () => { st.info = copySlot(from, r.n, ns) ? `Copied slot ${from} to slot ${r.n}.` : `Couldn't copy (storage full?). Slot ${r.n} is unchanged.`; st.sub = null; st.rows = slotRows(); };
    if (r.state === 'empty') doIt(); else st.sub = confirm(`Overwrite slot ${r.n}?`, doIt); } })), { label: 'Back', go: () => { st.sub = back; } }] }; }
  function newGame(n) {
    const a = AREAS[SC.start.area], at = a.spawns[SC.start.spawn];
    const NG = SC.newGame || {}, folder = Array.isArray(NG.folder) ? NG.folder.map(k => { const i = k.lastIndexOf(' '); return [k.slice(0, i), k.slice(i + 1)]; }) : host.starterFolder();
    const S = newSave({ slot: n, campaign: SC, start: { area: SC.start.area, ...at }, folder, app: host.app, pkg: content.meta });
    if (NG.zenny) S.zenny = NG.zenny; if (Number.isInteger(NG.karma)) S.pet['pet.karma.v1'].value = NG.karma;
    bumpGen(n, ns); // any older session on this slot can no longer write over the new game
    if (!writeSlot(n, S, ns)) { st.info = `Couldn't save the new game (storage full?). Nothing was changed.`; return; }
    begin(n, S, true);
  }

  // ---------- session ----------
  // F137 (25 Dec 2026): the one place a session's running state is dropped, so a save always starts as it would after the app
  // is reopened. Menu in the middle of a cutscene used to leave the cutscene's input lock (cine) on for the next Continue:
  // the save was right, but nothing could move. An unfinished area change (st.fade) would even have run inside the next
  // session. Every field a running session sets belongs in this list. The attempt number moves on, so a battle of the
  // session that is over can't report into the next one.
  function endSession() {
    st.attempt++;
    Object.assign(st, { S: null, w: null, ctx: null, R: null, queue: [], menu: null, shop: null, mail: null, choice: null, jack: null, film: null, fade: null, score: undefined, black: false, veil: null, title: null, hint: null, leftAt: {} });
    cine.clear(); host.clearInput();
  }
  function close() { endSession(); st.screen = 'slots'; st.sub = null; } // the app left Story Mode (Menu, or a campaign replaced)
  function begin(n, S, fresh = false) {
    endSession();
    try { globalThis.localStorage?.setItem(LAST, String(n)); } catch {}
    st.slot = n; st.gen = slotGen(n, ns); st.S = S; st.screen = 'field';
    host.setProfile(slotProfile(S)); // folders, boards, karma: this slot's own
    const L = S.location; if (L.mode !== 'net' && S.navi) S.navi.hp = null; // F120: a save made at home before this rule: his Navi is not connected, so he is whole
    if (S.phase && !SC.encounters?.[S.phase.id]?.phases?.[S.phase.i]) delete S.phase; // engine 1.18: a phase this campaign no longer has
    const back = strandedEvent(S);
    if (back && reconnect(back)) { /* F143: back in the temporary Navi's event */ }
    else if (L.mode === 'net' && L.net && S.returnStack.length) enterNet(L.net.id, L.net, { resume: true, map: L.net.game ? { game: L.net.game, group: L.net.group, map: L.net.map } : null });
    else enterHuman(L.human.area, L.human, { fresh, after: fresh ? SC.startEvent : null });
    if (fresh && SC.start?.fromBlack) st.veil = { a: 1, b: 1, n: 1, t: 1 }; // New Game opens on black; the start event fades in (F3)
    note(fresh ? 'new game' : 'continue');
    // A saved chapter hold advances once a later release is installed (campaign.json "continue": the first rule whose
    // condition holds queues its event; the event moves the slot to the new cursor and commits).
    if (!fresh && S.phase && !S.phase.wait) { if (S.phase.then) queue(S.phase.then); st.queue.push({ phase: S.phase.id }); note(`continue → ${S.phase.id} phase ${S.phase.i + 1}`); } // engine 1.18: back at the phase reached, not at the first
    else if (!fresh) { const C = (SC.continue || []).find(c => holds(c.when, S, here())); if (C) { queue(C.event); note(`continue → ${C.event}`); } }
  }
  // F143 (27 Dec 2026): an event that keeps the player on a Net as a temporary Navi (campaign naviEvents). Leaving its map and
  // jacking out are both off while it holds; before this, Alpha-I could walk off the map (whose jack-out block then no longer
  // applied), jack out and be saved at home with no way back in. Such a save is recognised by its own facts — the event is
  // unfinished, and the place, the way home or the Navi isn't the event's — and is put back at the event's own point.
  // Flags, inventory, rewards, folders and HP aren't touched, and a save already in place is left exactly as it is.
  const naviEvent = () => (SC.naviEvents || []).find(N => holds(N.when, st.S, here())) || null;
  function strandedEvent(S) {
    const N = (SC.naviEvents || []).find(q => holds(q.when, S, { area: null })); if (!N) return null;
    const L = S.location, D = DEVICES[N.device], M = D && NETS[D.net]; if (!M) return null;
    const there = L?.mode === 'net' && L.net && (L.net.game == null || inEvent(N, { game: L.net.game, group: L.net.group, map: L.net.map }));
    return there && S.returnStack.length && (S.guest || null) === N.guest ? null : N;
  }
  function reconnect(N) {
    const S = st.S, D = DEVICES[N.device], old = { guest: S.guest, stack: S.returnStack }, P = N.points.find(p => p.when == null || holds(p.when, S, { area: null })) || N.points[0], home = AREAS[D.area]?.spawns?.[D.returnSpawn];
    S.guest = N.guest;
    if (!enterNetAt(D.net, P.at)) { S.guest = old.guest; return false; }
    S.returnStack = [{ device: N.device, area: D.area, spawn: D.returnSpawn, at: home ? { ...home } : null, event: SC.net?.[D.net]?.afterReturn || null }];
    if (home) S.location = { ...S.location, human: { area: D.area, x: home.x, y: home.y, z: home.z || 0, dir: home.dir } };
    note(`navi event ${N.id}: reconnected at (${P.at.x},${P.at.y})`); commit('reconnect'); return true;
  }
  const enterNetAt = (net, at) => { const N = NETS[net]; return !!ow()?.nets?.[N.game]?.map(N.group, N.map) && enterNet(net, at, { resume: true }); };
  function snapshotLocation() {
    const w = st.w; if (!w) return st.S.location;
    if (st.ctx === 'net') return { mode: 'net', human: st.S.location.human, net: { id: w.netId, game: w.game, group: w.group, map: w.mapNo, x: w.x, y: w.y, z: w.z || 0, dir: w.dir } }; // the shared map itself, and the overlay that was active
    return { mode: 'human', human: { area: w.areaId, x: w.x, y: w.y, z: w.z || 0, dir: w.dir }, net: null };
  }
  // Commit: flags, claims, inventory, location, return stack and checkpoint go to storage together. On failure the last
  // valid save stays as it was and the player is told.
  function commit(reason = 'checkpoint') {
    const S = st.S; S.location = snapshotLocation(); S.checkpoint = { location: S.location, objective: S.objective, event: null };
    if (S.phase?.then && st.R?.id === S.phase.then) delete S.phase.then; // a checkpoint inside the scene between two phases: it isn't played again
    S.savedAt = new Date().toISOString(); S.app = host.app; delete S.dirty;
    const ok = writeSlot(st.slot, S, ns, { gen: st.gen }); note(ok ? `saved (${reason})` : `save FAILED (${reason})`);
    if (!ok) say(slotGen(st.slot, ns) !== st.gen ? [['This slot was deleted or replaced.', 'Nothing was saved.']] : [["Couldn't save (storage full?).", 'Your last save is kept.']]);
    return ok;
  }
  function exitStory() { if (st.R) return; host.setProfile(null); st.screen = 'slots'; st.w = null; st.ctx = null; host.exit(); }

  // ---------- fields ----------
  // F115: the field's own music — an area effect's song while its condition holds (the emergency), else the area's, else the
  // song the map has in its own game's table; the same song running on is never restarted, so adjoining rooms share it. A
  // song or a silence an event sets holds until that event is over (through its transfers and battles), then the field's
  // comes back. Song numbers here are the game's; src/ui/app.mjs host.music plays one song at a time.
  function fieldSong(w = st.w) {
    if (!w) return null;
    if (w.kind === 'net') return { song: w.net?.song?.(w.group, w.mapNo) ?? 0x13, game: w.net?.song?.(w.group, w.mapNo) != null ? w.game : 'bn6' };
    const A = AREAS[w.areaId] || {}, E = (A.effects || []).find(e => e.music && holds(e.when, st.S, here())); if (E) return songOf(E.music);
    if (A.music != null) return songOf(A.music); const m = w.net?.song?.(w.group, w.mapNo); return m == null ? null : { song: m, game: w.game };
  }
  const songOf = m => m && typeof m === 'object' ? m : { song: m, game: 'bn6' };
  function fieldMusic(w = st.w) { if (st.score !== undefined) { host.music(st.score?.song ?? null, st.score?.game); return; } const F = fieldSong(w); if (F) host.music(F.song, F.game); else host.music(null); }
  function visible(P) { return holds(P.when, st.S, here()); }
  const cine = createCine(); cine.C.ow = () => st.ctx === 'human' ? { nets: ow()?.humans } : ow(); cine.C.sound = n => host.sound(n); // engine 1.3 cinematics (src/story/cine.mjs)
  function enterHuman(areaId, at, { fresh = false, after = null } = {}) {
    let w = enterArea(ow(), AREAS, areaId, at, { visible, actor: { id: 'actor.lan', set: st.S.actorSet || 'school' } });
    if (!w) { const A = AREAS[SC.start.area]; w = enterArea(ow(), AREAS, SC.start.area, A.spawns[SC.start.spawn], { visible }); note(`missing area ${areaId}: back to the start`); if (!w) { st.info = 'Import a BN6 ROM to play Story Mode.'; return exitStory(); } }
    w.bank = host.bank(); w.picture = picture; w.zone = (AREAS[w.areaId]?.zones || []).find(Z => Math.hypot(w.x - Z.x, w.y - Z.y) <= Z.r)?.id || null; st.w = w; st.ctx = 'human'; w.refresh = storyChanged; // arriving inside a zone doesn't set it off
    host.clearInput(); fieldMusic(w); // F115 (22 Dec 2026): this call had been swallowed by the comment above it since 15 Dec, so no human map played its song
    { const LS = actorSet('actor.lan', st.S.actorSet || 'school'); w.self = LS ? { game: LS.game, sprite: LS.npc } : null; }
    w.still = { x: w.x, y: w.y }; // for the area's onMove (Lan's first step after arriving)
    cine.reset(w); const TA = AREAS[w.areaId]?.tint; if (TA !== undefined) cine.start(w, 'tint', TA, true, () => {}); // an area's own tint (night) replaces a scripted one; none keeps it
    note(`human ${w.areaId} (${Math.round(w.x)},${Math.round(w.y)})`);
    const e = SC.onEnter?.[w.areaId]; if (e) queue(e, w.areaId); if (after) queue(after);
  }
  // The shared Cyberspace (src/story/net.mjs): the Net record names a shared map (resolved through the merged net's
  // replacements at compile time) and adds its overlay there; MegaMan walks on through the same warps and links as in
  // Cyberspace Mode. `map` (resume): the shared map the save was on.
  const session = () => (st.S.net ||= { homes: [], taken: [] }, { homes: new Set(st.S.net.homes), taken: new Set(st.S.net.taken) });
  function enterNet(netId, at, { resume = false, map = null } = {}) {
    const N = NETS[netId], O = ow(), M = map || (N && { game: N.game, group: N.group, map: N.map });
    if (!M || !O?.nets?.[M.game]?.map(M.group, M.map)) { say([['The connection is unavailable.']]); return false; }
    const w = storyWorld(O, { ...M, x: at.x, y: at.y, z: at.z ?? 0, dir: at.dir ?? 4 }, session());
    w.links = (w.links || []).filter(L => !L.compBack); // F74: inside a story computer (the thermostat) no app-made square back to Cyberspace — the story's own locks and jack-out lead out
    Object.assign(w, { kind: 'net', noPads: true, netId: overlayFor(keyOf(w), netId), enc: null, playerNavi: 'megaman', link: null, bank: host.bank(), picture }); guestLook(w); /* package pictures are drawn on the Net as in rooms (0.470.0) */ w.zone = zoneAt(w);
    st.w = w; st.ctx = 'net'; w.refresh = storyChanged; storyChanged(); host.clearInput(); fieldMusic(w);
    note(`net ${keyOf(w)}${w.netId ? ' ' + w.netId : ''} (${Math.round(w.x)},${Math.round(w.y)})`);
    if (!resume && w.netId) { const e = SC.net?.[w.netId]?.onEnter; if (e) queue(e); }
    return true;
  }
  // The overlay (a package Net record) on a shared map: the one named, if it is on this map, else the first on it.
  const guestNow = () => st.S?.guest ? SC.guests?.[st.S.guest] || null : null;
  function guestLook(w) { // on the net a guest walks as itself (Normal Navi: BN4's NPC Navi in its colour); the player's own look is untouched
    const G = st.S?.guest ? SC.guests?.[st.S.guest] : null, L = G ? host.naviLook?.(G.navi, G.color) : null;
    w.playerNavi = L?.playerNavi || 'megaman'; w.nnSwap = L?.nnSwap; w.nnSheet = L?.nnSheet || null; w.link = L?.link || null; w.pose = null;
    // engine 1.18: a person on the Net (a guest without a Navi): his own walk and run on the same floors, walls and heights, and no HP box
    if (G?.human) setActor(w, ow(), { id: G.actor, set: G.set }); else w.actorFrames = null;
    const HS = G?.human ? actorSet(G.actor, G.set) : null; w.noHp = !!G?.human; w.self = HS ? { game: HS.game, sprite: HS.npc } : { game: 'bn6', sprite: { ProtoMan: 59, GutsMan: 57, Roll: 56 }[G?.navi] ?? (L && L.playerNavi !== 'megaman' ? -1 : 55) };
    w.maxHp = G ? G.hp || 100 : host.maxHp(); w.hp = G ? w.maxHp : st.S.navi.hp ?? w.maxHp; // the HP box shows whoever is walking (a guest's is always full between battles); the player's own stays in the save
  }
  function veilAlpha() { const V = st.veil; if (!V) return 0; return V.a + (V.b - V.a) * Math.min(1, V.t / V.n); }
  function overlayFor(key, prefer = null) {
    const on = id => NETS[id] && mapKey(NETS[id].game, NETS[id].group, NETS[id].map) === key;
    if (prefer && on(prefer)) return prefer;
    return Object.keys(NETS).find(on) || null;
  }
  const humanZone = w => (AREAS[w.areaId]?.zones || []).find(Z => Math.hypot(w.x - Z.x, w.y - Z.y) <= Z.r && holds(Z.when, st.S, here()))?.id || null;
  // engine 1.16: an event may span several Nets (`maps`); the ways between them stay open, every other one is refused.
  const inEvent = (N, L) => (N.maps || [DEVICES[N.device]?.net]).some(id => NETS[id] && L && (L.net === id || (NETS[id].game === L.game && NETS[id].group === L.group && NETS[id].map === L.map)));
  const locked = (w, dest) => { const N = naviEvent(); return !N ? netLock(w) : N.maps && dest && inEvent(N, dest) ? null : { text: N.leave || N.blocked }; };
  const netLock = w => (SC.net?.[w.netId]?.locks || []).find(L => holds(L.when, st.S, here())) || null;
  const zones = () => SC.net?.[st.w?.netId]?.zones || [];
  const zoneAt = w => (SC.net?.[w.netId]?.zones || []).find(Z => Math.hypot(w.x - Z.x, w.y - Z.y) <= Z.r && (!Z.when || holds(Z.when, st.S, here())))?.id || null; // a zone with `when` is off while it doesn't hold
  function transition(go) { // a second transition asked before the first has run joins it (an event that transfers, then jacks in)
    if (st.fade && st.fade.t < FADE) { const first = st.fade.go; st.fade.go = () => { first(); go(); }; } else st.fade = { t: 0, go };
    host.clearInput();
  }

  // engine 1.18: the player's own Navi is away (campaign partnerAway: the first entry whose condition holds). Nothing of his is touched —
  // folders, programs, upgrades and HP stay in the slot — and as soon as no entry holds, everything answers again.
  const away = () => st.S && (!st.S.guest || guestNow()?.human) ? (SC.partnerAway || []).find(q => holds(q.when, st.S, here())) || null : null;
  function jackIn(deviceId, done, operator) {
    if (operator !== 'other' && !st.S.guest && away()) { say(away().say); if (st.R) st.R.stack.length = 0; note(`jack-in ${deviceId}: no Navi`); return false; } // nobody to send: the event stops here
    const D = DEVICES[deviceId], N = D && NETS[D.net]; if (!N) { say([['The connection is unavailable.']]); return false; }
    let at = N.spawn;
    // 'pad' (or the older 'rom'): the shared map's own jack-in spot — where Cyberspace Mode's links into it arrive
    if (at === 'rom' || at === 'pad') { const E = sharedLanding(ow(), N); at = E ? { ...E, dir: N.dir ?? 4 } : null; }
    if (!at) { say([['The connection is unavailable.']]); return false; }
    // F121: Lan himself, seen, sending MegaMan: BN6's whole jack-in — his throw, the connection tunnel, then the arrival, once.
    // A link made out of sight (from black, a hidden Lan) or for a guest goes straight over, as before.
    // F132: someone else at the PC (operator: 'other'; Mom in Chapter 0): no throw, the connection tunnel alone.
    if (operator === 'other') { if (st.ctx === 'human' && !st.black && !st.veil && ow()?.jackInScene?.()) { st.w.moving = false; st.jack = { t: 0, phase: 'tunnel', next: () => arriveNet(true) }; host.clearInput(); host.sound(JACK_IN.plugSound); if (st.score === undefined) host.music(JACK_IN.song); note(`jack-in tunnel ${deviceId}`); } else arriveNet(false); return true; }
    if (canThrow()) { st.w.moving = false; st.jack = { t: 0, phase: 'throw', next: () => arriveNet(true) }; host.clearInput(); note(`jack-in throw ${deviceId}`); return true; }
    arriveNet(false); return true;
    function arriveNet(quick) { const go = () => { // the way home is read as the jack-in happens (after any transfer queued before it)
      const w = st.w, far = w.areaId && w.areaId !== D.area && !AREAS[w.areaId]?.spawns?.[D.returnSpawn], home = far && AREAS[D.area]?.spawns?.[D.returnSpawn]; // engine 1.20: a cutaway that uses a device from another place leads back to the device's own place
      const rec = { device: deviceId, area: home ? D.area : w.areaId ?? D.area, spawn: D.returnSpawn, at: home ? { x: home.x, y: home.y, z: home.z || 0, dir: home.dir ?? 4 } : { x: w.x, y: w.y, z: w.z || 0, dir: w.dir }, event: SC.net?.[D.net]?.afterReturn || null };
      if (enterNet(D.net, at)) { st.S.returnStack.push(rec); if (!quick) host.sound(JACK_IN.plugSound); note(`jack in ${deviceId} → ${D.net}`); } done?.(); };
    if (quick) { st.fade = { t: FADE, go: () => {} }; go(); } else transition(go); }
  }
  const canThrow = () => st.ctx === 'human' && !st.S.guest && !st.black && !st.veil && !st.fade && !st.w.hidePlayer && !cine.C.scene && st.w.actor?.jackInMove != null && !!st.w.actorFrames?.(st.w.actor.jackInMove);
  // The throw's own frames and ticks, its last frame held 20 (the script's pause), 16 frames to white-out and the tunnel (ROM
  // timing: 0x50 frames, 4 in, 16 out). Sounds: 0xB7 on the swing, 0x77 on the leap (the script waits for marks in the
  // sprite's frames; the frames chosen here are by eye). A, B or START in the tunnel goes on to the arrival.
  function stepJack(pressed) {
    const J = st.jack, w = st.w; J.t++;
    if (J.phase === 'throw') {
      const F = w.actorFrames(w.actor.jackInMove); let k = 0, t = J.t; while (k < F.length - 1 && t > F[k].ticks) t -= F[k++].ticks;
      w.anim = w.actor.jackInMove; w.animHold = true; w.frame = k; w.frameT = 0;
      if (k !== J.k) { J.k = k; if (k === 4) host.sound(JACK_IN.throwSound); if (k === 11) host.sound(JACK_IN.plugSound); }
      if (J.t >= F.reduce((a, q) => a + q.ticks, 0) + 20 + 16) { w.animHold = false; w.anim = w.dir; w.frame = 0; if (ow()?.jackInScene?.()) { J.phase = 'tunnel'; J.t = 0; if (st.score === undefined) host.music(JACK_IN.song); } else { st.jack = null; J.next(); } }
      return;
    }
    if (J.t >= 4 + JACK_IN.hold + 16 || (J.t > 8 && ['a', 'b', 'start'].some(k => pressed.has(k)))) { st.jack = null; host.clearInput(); J.next(); }
  }
  function drawJack(g) {
    const J = st.jack; if (J.phase === 'throw') { const F = st.w.actorFrames(st.w.actor.jackInMove), end = F.reduce((a, q) => a + q.ticks, 0) + 20, a = Math.max(0, (J.t - end) / 16); if (a > 0) { g.fillStyle = `rgba(255,255,255,${Math.min(1, a)})`; g.fillRect(0, 0, 240, 160); } return; }
    const S = ow().jackInScene(); g.drawImage(S[Math.floor(J.t / JACK_IN.step) % 7], 0, 0);
    const a = J.t < 4 ? 1 - J.t / 4 : Math.max(0, (J.t - 4 - JACK_IN.hold) / 16); if (a > 0) { g.fillStyle = J.t < 4 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${Math.min(1, a)})`; g.fillRect(0, 0, 240, 160); }
  }
  // Why the player can't jack out now (text), or null: a temporary Navi's event, any guest in control, or the Net's own rule.
  function jackOutBlocked() {
    const N = naviEvent(); if (N) return N.blocked;
    if (guestNow()?.jackOut !== 'allowed' && st.S.guest) return guestNow()?.blocked || [[`${SC.guests?.[st.S.guest]?.name || 'The Navi'} has to finish`, 'this first.']];
    const policy = SC.net?.[st.w?.netId]?.jackOut; return policy && policy !== 'allowed' && (!policy.when || holds(policy.when, st.S, here())) ? policy.blocked || [["Can't jack out", 'right now.']] : null;
  }
  function jackOut(force = false, done) { // force: a scripted return (jackOut: "force"), past the Net's voluntary block
    const no = force ? null : jackOutBlocked(); if (no) { say(no); return false; }
    const rec = st.S.returnStack.pop(); if (!rec) return false;
    if (!st.S.guest) st.S.navi.hp = null; // F120: a completed jack-out restores the player's Navi (null: full, at the current maximum with equipped bonuses) before anything is saved; a guest leaving changes nothing of his
    const A = AREAS[rec.area], at = A?.spawns?.[rec.spawn] || rec.at;
    transition(() => { enterHuman(rec.area, at, { after: rec.event }); host.sound(0x75); note(`jack out → ${rec.area}/${rec.spawn}`); done?.(); });
  }

  // ---------- events ----------
  function eventOver() { st.R = null; storyChanged(); if (!st.queue.length && st.ctx !== 'battle') { st.score = undefined; fieldMusic(); } } // F115: control is back, and so is the field's music
  function queue(id, at = null) { if (SC.events?.[id]) st.queue.push(at ? { id, place: at } : id); else st.warn.push(`missing event ${id}`); }
  function say(pages, face = null, done = null, flow = false, askLast = false) {
    const F = typeof face === 'string' ? host.face(face) : face;
    st.w.msg = { pages: lay(pages.filter(p => p.length), !!(F && (F.length ?? 1)), flow, askLast), i: 0, then: done, face: F, sel: 0 };
  }
  // F21: pages laid out by the drawing font's real widths before they show (src/story/layout.mjs): never squeezed or cut
  const widthCache = new Map();
  function lay(pages, face, flow, askLast) {
    const bank = host.bank?.(), T = bank?.menus?.status?.text, chat = !!faceOw()?.shopScreen?.chatbox;
    const measure = s => { const k = (T ? 'c' : 'm') + s; let v = widthCache.get(k); if (v == null) { v = T ? T('chat', s).width : s.length * 7; widthCache.set(k, v); } return v; };
    return layoutPages(pages, { measure, maxW: chat ? (face ? 228 - 52 : 228 - 16) : 192, lines: 3, flow, askLast });
  }
  const hostOps = {
    say: (pages, face, done, flow) => say(pages, face, done, flow),
    ask: (pages, face, answer, defNo = false) => { say(pages, face, null, false, true); st.w.msg.sel = defNo ? 1 : 0; st.w.msg.ask = { labels: ['Yes', 'No'], yes: () => answer(true), no: () => answer(false) }; },
    checkpoint: () => commit('checkpoint'),
    encounter: (id, done) => encounter(id, done),
    jackIn, jackOut,
    // transfer back (engine 1.7, F73): where Lan stood when a cutaway last took him out of that area (a scene that cuts home and back keeps him at the computer he used)
    transfer: (area, spawn, done) => transition(() => { const w = st.w; if (w?.areaId) (st.leftAt ||= {})[w.areaId] = { x: w.x, y: w.y, z: w.z || 0, dir: w.dir };
      const isBack = String(spawn).startsWith('@back:'), name = isBack ? spawn.slice(6) : spawn, back = isBack && st.leftAt?.[area]; enterHuman(area, back || AREAS[area].spawns[name]); done?.(); }),
    face: d => { st.w.dir = d & 7; st.w.anim = d & 7; },
    objectiveChanged: id => note(`objective ${id}`),
    music: s => { const M = s == null ? null : songOf(s); st.score = M; host.music(M?.song ?? null, M?.game); }, sound: s => host.sound(s), musicFade: f => { st.score = null; if (host.musicFade) host.musicFade(f / 60); else host.music(null); },
    // the screen veil (fade command): alpha from a to b over n frames; a dip goes to black and back
    fade: (F, now) => { const a = st.veil ? veilAlpha() : 0; if (F.to === 'dip') { st.veil = now ? null : { a: 0, b: 1, n: F.frames >> 1 || 1, t: 0, then: { a: 1, b: 0, n: F.frames - (F.frames >> 1) || 1 } }; return; } const b = F.to === 'black' ? 1 : 0; st.veil = now || !F.frames ? (b ? { a: 1, b: 1, n: 1, t: 1 } : null) : { a, b, n: F.frames, t: 0 }; },
    title: (T, now) => { st.title = T && !now ? { lines: T.lines, t: 0, frames: T.frames ?? 120 } : null; },
    granted: (g, skipped) => note(`grant ${g.claim}${skipped ? ' (skip)' : ''}`),
    mail: (id, done) => { if (!SC.mail?.[id]) { done(); return; } openMail({ at: id, done }); },
    shop: (id, done) => { const Sh = SC.shops?.[id]; if (!Sh) { st.warn.push(`missing shop ${id}`); done(); return; } st.shop = { ...openStoryShop(st.S, id, Sh, c => holds(c, st.S, here())), done }; host.clearInput(); note(`shop ${id}`); },
    traded: (T, r) => note(`trade ${T.id}: ${r.ok ? 'done' : r.why}`),
    film: (id, done) => { st.film = { id, t: 0, done }; host.clearInput(); note(`film ${id}`); },
    screen: v => { st.black = v === 'black'; },
    guestChanged: () => { if (st.w?.kind === 'net') guestLook(st.w); },
    openScreen: (k, done) => { note(`open ${k}`); host.openScreen(k, () => { host.clearInput(); done(); }); },
    programNames: () => Object.fromEntries(engineCatalog().programs),
    warn: t => st.warn.push(t),
    cine: (k, v, now, done) => { if (!st.w) { done?.(); return; } if (k === 'insert' && v?.lines) v = layInsert(v); if (k === 'show' && st.ctx === 'human') refreshActors(st.w, AREAS, visible); cine.start(st.w, k, v, now, done); }, // show: placements follow the story first (a prop whose condition just came true appears)
    elevator: (V, go) => elevator(V, go), lift: (V, now, done) => liftStep(V, now, done),
    choose: (C, pick) => { st.choice = { ...C, sel: 0, page: 0, pick }; host.clearInput(); },
  };
  // What a film may use from the games (engine 1.17): a posed battle, a portrait, a chip picture; null for whatever isn't there.
  const filmKit = () => ({ stage: cfg => { const S = host.filmStage?.(cfg) || null, hp = st.S?.navi?.hp; if (S && hp && !cfg?.synchro && !cfg?.boss && !cfg?.navi && !cfg?.viruses) S.s.player.hp = Math.min(S.s.player.maxHp, hp); return S; }, mug: ref => faceFrames(ref)?.[0]?.canvas || null, npc: (game, id, seq, t = 0) => { const L = (faceOw()?.nets?.[game] || faceOw())?.npcSprite?.(id, seq); if (!L?.length) return null; let n = t % (L.reduce((a, q) => a + (q.ticks || 1), 0) || 1), k = 0; while (n >= (L[k].ticks || 1)) n -= L[k++].ticks || 1; return { canvas: L[k].canvas, x: L[k].originX, y: L[k].originY }; }, chip: name => host.bank()?.chips?.picture?.(host.chipId?.(name)) || null });
  // engine 1.18: an encounter in phases. Each phase is a battle of its own (its Navi, foe, objective and layers); S.phase is the one reached, saved
  // as soon as the one before is over, so a loss, Menu or a restart comes back to it.
  function encounter(id, done) {
    const X = SC.encounters[id]; if (!X.phases) return fight(id, X, done);
    const P = st.S.phase?.id === id ? st.S.phase : (st.S.phase = { id, i: 0 }), F = X.phases[P.i]; delete P.then; delete P.wait;
    fight(id, { ...F, foe: F.bossHp === 'carry' && P.foeHp ? { ...(F.foe || {}), start: P.foeHp, ...(F.carry && P.carry?.decoys != null ? { decoys: P.carry.decoys } : {}) } : F.foe, carry: F.carry && P.carry ? P.carry : null }, done, { X, P, last: P.i === X.phases.length - 1 });
  }
  function phaseOver(ph, r, G, w, from) { // returns what comes next
    const S = st.S, { X, P, last } = ph, ok = r.result === 'win' || r.result === 'interrupt', id = P.id;
    if (!G) S.navi.hp = ok ? r.hp : null; else if (!ok) S.navi.hp = S.navi.hp ?? null; w.hp = G && S.guest ? w.maxHp : S.navi.hp ?? w.maxHp;
    if (ok && !last) { S.phase = { id, i: P.i + 1, foeHp: r.foeHp || null, ...(X.phases[P.i + 1].carry && r.carry ? { carry: r.carry } : {}), ...(X.phases[P.i].then ? { then: X.phases[P.i].then } : {}) }; commit('phase'); if (S.phase.then) queue(S.phase.then); st.queue.push({ phase: id }); return; }
    if (ok) { delete S.phase; S.encounters[id].won = true; if (r.rewards) applyRewards(S, r.rewards, n => { if (S.navi.hp != null) S.navi.hp = Math.min(host.maxHp?.() ?? S.navi.hp + n, S.navi.hp + n); }); else if (X.reward && applyGrant(S, X.reward)) note(`grant ${X.reward.claim}`); if (X.results.win && X.results.win !== 'retry') queue(X.results.win); return; }
    if (P.carry) P.carry = { decoys: P.carry.decoys }; // a loss: this phase again with the whole folder
    if (X.results.lose === 'retry') { st.queue.push({ phase: id }); return; } // straight back to this phase
    P.wait = true; if (X.retry?.at !== 'here') Object.assign(w, from); queue(X.results.lose); // the campaign's own scene; the encounter command goes on from this phase
  }
  function fight(id, X, done, ph = null) {
    const a = ++st.attempt, slot = st.slot, w = st.w, from = { x: w.x, y: w.y, z: w.z, dir: w.dir };
    st.ctx = 'battle'; note(`battle ${id} #${a}`);
    if (X.objective) st.S.objective = X.objective;
    const gid = X.guest === false ? null : (X.guest || (guestNow()?.human ? null : st.S.guest) || null), G = gid ? { id: gid, ...SC.guests?.[gid], ...(X.guestCharge != null ? { charge: X.guestCharge } : {}) } : null; // a temporary Navi fights instead of the player's own
    const hp0 = G ? null : X.hp === 'full' ? null : st.S.navi.hp;
    // The RESULT screen asks for this battle's rewards once it is won (src/story/economy.mjs battleRewards): campaign
    // guarantees and the enemies' own drop tables (data/story/drops.mjs). They are given only with the result below.
    const keys = X.navi ? [`navi:${X.navi}/${X.variant || 0}`] : X.enemies.map(([f, v]) => `${f}/${v}`);
    const rewards = b => battleRewards(st.S, X, { ...b, enemies: keys }, { drops: DROPS, tables: SC.dropTables || {} });
    host.startBattle({ id, tips: X.tips, enemies: X.enemies, navi: X.navi, variant: X.variant, field: X.field || 'normal', noCustom: !!X.noCustom, noChips: !!X.noChips, hp: X.friendly ? null : hp0, rewards: X.friendly || (ph && !ph.last) ? null : rewards, stopOn: ['exchange', 'counter'].includes(X.outcome?.type) ? X.outcome.type : undefined,
      endAfter: X.outcome?.type === 'scripted' ? { frames: X.outcome.frames, result: X.outcome.result || 'interrupt' } : undefined, control: X.control || 'player', display: X.display, guest: G, chatOw: ow(), objective: STORY_MODES.includes(X.outcome?.type) ? X.outcome : undefined, foe: X.foe || undefined, emotion: X.emotion || undefined, foresight: !!X.foresight, spare: !!X.spare, layers: X.layers || undefined, move: X.move || undefined, hand: X.hand || undefined, passive: !!X.passive, carry: ph && X.carry && typeof X.carry === 'object' ? X.carry : undefined, music: X.music || undefined, cues: (X.cues || []).map(c => { const F = c.say ? (typeof c.face === 'string' ? host.face(c.face) : c.face) : null; return { ...c, pages: c.say ? lay(c.say, !!(F && (F.length ?? 1)), c.flow) : null, faceFrames: F }; }) }, r => {
      if (a !== st.attempt || slot !== st.slot || st.ctx !== 'battle') return; // a late or repeated result: ignored
      st.attempt++; st.ctx = w.kind === 'net' ? 'net' : 'human'; st.w = w; host.clearInput();
      st.S.encounters[id] = { ...(st.S.encounters[id] || {}), tries: (st.S.encounters[id]?.tries || 0) + 1, ...(r.result === 'win' && !ph ? { won: true } : {}) };
      note(`battle ${id}: ${r.result}`);
      const next = X.results?.[r.result];
      if (ph) { phaseOver(ph, r, G, w, from); done(r.result); fieldMusic(w); return; }
      if (!G) for (const pa of r.pa || []) if (registerPA(st.S, pa)) note(`P.A. ${pa}`); // a Program Advance performed joins the slot's Library (not a guest's)
      if (G && r.result === 'win' && r.rewards) applyRewards(st.S, r.rewards, () => {}); // a guest's win still pays the slot (no HP to heal)
      if (G) { if (st.S.guest) w.hp = w.maxHp; else w.hp = st.S.navi.hp ?? w.maxHp; if (r.result === 'lose' && next === 'retry') { const C = st.S.checkpoint.location; if (C.mode === 'net' && C.net && w.kind === 'net') { w.x = C.net.x; w.y = C.net.y; w.z = C.net.z; } else Object.assign(w, from); w.zone = zoneAt(w); } done(r.result); if (next && next !== 'retry') queue(next); fieldMusic(w); return; } // the player's own HP is untouched
      if (X.friendly && !G) { st.S.navi.hp = hp0; w.hp = hp0 ?? w.maxHp; done(r.result); if (next && next !== 'retry') queue(next); fieldMusic(w); return; } // engine 1.6: a friendly match — full HP in the battle, nothing kept after it, no RESULT screen
      if (r.result === 'win') {
        let hp = r.hp; const heal = n => { hp = Math.min(w.maxHp ?? host.maxHp?.() ?? hp + n, hp + n); };
        if (r.rewards) { applyRewards(st.S, r.rewards, heal); note(`rewards ${r.rewards.items.length}${r.rewards.guaranteed ? ' ' + r.rewards.guaranteed : ''}`); }
        else if (X.reward && applyGrant(st.S, X.reward)) note(`grant ${X.reward.claim}`); // no RESULT screen: the guaranteed reward alone
        st.S.navi.hp = hp; w.hp = hp;
      }
      else if (r.result === 'interrupt') { st.S.navi.hp = hp0; w.hp = hp0 ?? w.maxHp; } // stopped (exchange, counter or a scripted interrupt): no damage kept, no result
      else if (r.result === 'lose' || next === 'retry') { st.S.navi.hp = X.retry?.hp === 'keep' ? hp0 : null; w.hp = st.S.navi.hp ?? w.maxHp; const C = X.retry?.at === 'here' ? {} : st.S.checkpoint.location; if (C.mode === 'net' && C.net && w.kind === 'net') { w.x = C.net.x; w.y = C.net.y; w.z = C.net.z; } else Object.assign(w, from); w.zone = zoneAt(w); } // retry: back to the checkpoint at full HP, the zone armed again once left
      else { st.S.navi.hp = r.hp; w.hp = r.hp; }
      done(r.result);
      if (next && next !== 'retry') queue(next);
      fieldMusic(w);
    });
  }

  // engine 1.19: an elevator (src/story/elevators.mjs). The menu, then the ride as steps of the running event: nothing is saved on the way, so Menu
  // or a restart comes back to the last save; a skip lands everyone outside the doors of the floor chosen.
  function elevator(V, go) {
    const E = SC.elevators?.[V.id], w = st.w; if (!E || st.ctx !== 'human') { note(`elevator ${V.id}: not here`); go(null); return; }
    const L = floorsFrom(E, w.areaId, c => holds(c, st.S, here())).filter(F => { const A = AREAS[F.area]?.source; return A && humanNet(ow(), A.game)?.map(A.group, A.map); }), /* a floor whose game isn't imported isn't offered */ from = E.floors.findIndex(F => F.area === w.areaId);
    const menu = (sel = 0) => { host.clearInput(); st.choice = { ask: E.ask || [[L.length ? 'Go to which floor?' : 'It isn\'t running now.']], options: [...L.map(F => ({ label: F.label })), { label: E.cancel || 'Never mind' }], wide: 150, sel, page: 0, cancelable: true, cancel: () => go(null),
      pick: i => { const F = L[i]; if (!F) { go(null); return; } if (!F.open) { say(F.closed, null, () => menu(i)); return; } note(`elevator ${V.id} → ${F.id}`); go(rideSteps(E, V, F, from, w)); } }; };
    menu();
  }
  function rideSteps(E, V, F, from, w) {
    const S = { ...LIFT.sounds, ...(E.sounds || {}) }, up = F.i > from, snd = n => n == null ? [] : [{ sound: n }], step = o => ({ '@lift': o }), R = { E, F, from: E.floors[from] || null, ids: V.party || [], crew: [] };
    return [step({ do: 'start', R }), ...snd(S.arrive), { wait: LIFT.call }, step({ do: 'door', to: 1, R }), step({ do: 'board', R }), step({ do: 'door', to: 0, R }), step({ do: 'away', R }),
      { fade: { to: 'black', frames: LIFT.fade } }, ...snd(up ? S.up : S.down), { title: { lines: [F.label], frames: LIFT.title } }, ...snd(S.arrive), { title: { lines: [F.label], frames: LIFT.tail } },
      step({ do: 'go', move: true, R }), { fade: { to: 'clear', frames: LIFT.fade } }, step({ do: 'door', to: 1, R }), step({ do: 'leave', R }), step({ do: 'door', to: 0, R }), step({ do: 'end', R })];
  }
  function liftDoor(w, F) { const D = doorOf(AREAS[w.areaId]?.source, F?.door); if (!D) return null; return { door: D, spot: doorSpot(w.map, D), k: 0, party: [] }; }
  function liftStep(V, now, done) {
    const R = V.R, w = st.w, go = (o, path, face, ok) => cine.start(w, o === w ? 'playerMove' : 'actorMove', { actor: o.pid, path, face, speed: 'walk', free: w.lift?.spot?.dirIn === 0 }, now, ok);
    if (!w) { done(); return; }
    if (V.do === 'start') { // whoever rides: the player, and the companions standing here (by placement or character)
      R.crew = R.ids.map(id => (w.npcs || []).find(n => !n.hidden && (n.pid === id || n.id === id))).filter(Boolean); w.lift = liftDoor(w, R.from); if (w.lift) w.lift.party = R.crew; done(); return; }
    if (V.do === 'door') { const E = w.lift; if (!E || now) { if (E) E.k = V.to; done(); return; } E.move = { from: E.k, to: V.to, t: 0, done }; return; }
    if (V.do === 'board') { const E = w.lift, P = E?.spot; if (!P) { done(); return; }
      const all = [w, ...R.crew]; let left = all.length; const one = () => { if (--left === 0) done(); };
      all.forEach((o, i) => { const q = carSpot(P, i, all.length), pre = sill(P, i, all.length), run = () => go(o, [pre, q], P.dirOut, one); if (now || !i) run(); else (E.later ||= []).push({ n: i * LIFT.gap, run }); }); return; }
    if (V.do === 'away') { w.hidePlayer = true; for (const n of R.crew) n.hidden = true; if (w.lift) w.lift.k = 0; done(); return; }
    if (V.do === 'go') { transition(() => {
        const A = AREAS[R.F.area], H = humanNet(ow(), A.source.game)?.map(A.source.group, A.source.map), D = doorOf(A.source, R.F.door), P = H && D ? doorSpot(H, D) : null, out = P ? { ...clearSpot(H, P, 0), dir: P.dirOut } : A.spawns[R.F.spawn];
        const old = R.crew.map(n => ({ id: n.id, P: n.placement || n.was })); enterHuman(R.F.area, out); const v = st.w; if (v.areaId !== R.F.area) { R.crew = []; done(); return; }
        R.out = out; v.lift = liftDoor(v, R.F);
        R.crew = old.map((q, i) => { let n = (v.npcs || []).find(m => m.id === q.id && !m.hidden); if (!n && q.P) { const s = P ? clearSpot(v.map, P, i + 1) : { x: out.x + 14 * (i & 1 ? 1 : -1), y: out.y + 14 * (i & 1 ? 1 : -1), z: out.z }; n = actorAt({ ...q.P, at: { x: s.x, y: s.y, z: s.z, dir: out.dir ?? 4 }, anim: undefined, talk: null, look: null, when: null }, v.map); if (n) { n.placement = null; n.was = q.P; n.rider = true; n.pid = '@lift:' + n.id; v.npcs.push(n); } } if (n) n.rode = true; return n; }).filter(Boolean); // already standing on that floor in the story: that one rides; else a copy walks out, until the area is entered again
        if (v.lift) { v.lift.party = R.crew; const all = [v, ...R.crew]; all.forEach((o, i) => { const q = carSpot(P, i, all.length); o.x = q.x; o.y = q.y; o.z = P.z; o.dir = P.dirOut; o.anim = P.dirOut; o.gait = null; }); v.frame = 0; v.cam = v.map.screen(out.x, out.y, out.z || 0); }
        done(); }); return; }
    if (V.do === 'leave') { const P = w.lift?.spot; if (!P) { done(); return; } // nearest the doors first; the player last
      const all = [...R.crew, w]; let left = all.length; const one = () => { if (--left === 0) done(); };
      all.forEach((o, i) => { const q = o === w ? R.out : clearSpot(w.map, P, R.crew.indexOf(o) + 1), pre = sill(P, o === w ? 0 : R.crew.indexOf(o) + 1, all.length), run = () => go(o, [pre, { x: q.x, y: q.y }], P.dirOut, one); /* no z: in an actor's path that is a bounce above the floor */ if (now || !i) run(); else (w.lift.later ||= []).push({ n: i * LIFT.gap, run }); }); return; }
    if (V.do === 'end') { const E = w.lift; for (const [i, n] of R.crew.entries()) { n.hidden = false; if (E) { const q = clearSpot(w.map, E.spot, i + 1); Object.assign(n, q, { dir: E.spot.dirOut, anim: E.spot.dirOut, gait: null }); } }
      if (R.out) { w.x = R.out.x; w.y = R.out.y; w.z = R.out.z || 0; w.dir = w.anim = R.out.dir ?? 4; } w.hidePlayer = false; w.moving = false; w.animHold = false; w.cam = null; w.lift = null; w.trig = w.map.triggerAt?.(w.x, w.y, w.z) || 0; w.zone = zoneAt(w); host.clearInput(); done(); return; }
    done();
  }
  function stepLift(w) { const E = w.lift; if (!E) return; if (E.later?.length) { for (const q of E.later) q.n--; const now = E.later.filter(q => q.n <= 0); E.later = E.later.filter(q => q.n > 0); now.forEach(q => q.run()); }
    const M = E.move; if (M) { const k = Math.min(1, ++M.t / LIFT.door); E.k = M.from + (M.to - M.from) * k * k * (3 - 2 * k); if (k >= 1) { E.move = null; M.done(); } } }

  // ---------- frame ----------
  function tick(held, pressed) {
    st.t++;
    if (st.screen === 'slots') { if (st.sub?.lines && !st.sub.armed && !held?.has?.('a')) st.sub.armed = true; for (const k of ['up', 'down', 'left', 'right', 'a', 'b']) if (pressed.has(k)) slotsInput(k); pressed.clear(); return; }
    if (st.ctx === 'battle') return;
    if (st.S) st.S.playtime = (st.S.playtime || 0) + 1;
    const w = st.w;
    if (st.jack) { cine.step(w); stepJack(pressed); pressed.clear(); return; }
    if (st.fade) { const f = st.fade; f.t++; if (f.t === FADE) f.go(); if (f.t >= 2 * FADE) st.fade = null; pressed.clear(); return; }
    if (st.veil && st.veil.t < st.veil.n) { st.veil.t++; if (st.veil.t >= st.veil.n) { if (st.veil.then) st.veil = { ...st.veil.then, t: 0 }; else if (!st.veil.b) st.veil = null; } }
    if (st.title && ++st.title.t >= st.title.frames) st.title = null; // the title holds its frames, then the event goes on (F3)
    if (w && st.ctx === 'human') humanNet(ow(), w.game)?.tick?.(st.S, AREAS[w.areaId]); // Phase 4J (engine 1.15): a map with its own moving parts (the train) follows the slot's flags
    if (st.film) { const F = st.film; F.t++; const skip = pressed.has('select'); if (skip || F.t >= FILMS[F.id].frames) { st.film = null; host.clearInput(); if (skip && st.R) { st.R.skip(); note(`skip ${st.R.id}`); } else F.done(); } pressed.clear(); return; }
    if (w && !st.R && !w.msg && !st.menu) for (const n of w.npcs || []) if (n.look && !n.gait) { n.lookT = (n.lookT ?? -1) + 1; let t = n.lookT % n.look.reduce((a, q) => a + q[1], 0); const q = n.look.find(q => (t -= q[1]) < 0); if (n.dir !== q[0]) { n.dir = q[0]; n.anim = q[0]; } } // engine 1.15: someone looking around while the player is free to move
    if (w && st.ctx !== 'battle') cine.step(w); if (w) stepLift(w);
    if (cine.C.insert && !cine.C.insert.frames) { const I = cine.C.insert; for (const k of ['a', 'b']) if (pressed.has(k)) { if (I.pages && I.page < I.pages.length - 1) { I.page++; host.sound(UI_SOUND.menuCursor); } else cine.press(k); break; } pressed.clear(); return; } // a display insert waits for A (F51: page by page)
    if (st.choice) { choiceInput(pressed); pressed.clear(); return; }
    if (st.mail) { // the E-Mail screen: the field waits
      const m = st.mail; if (stepMail(m)) { st.mail = null; host.clearInput(); m.done(); pressed.clear(); return; }
      for (const k of ['up', 'down', 'a', 'b', 'start']) if (pressed.has(k)) { mailInput(m, k); break; }
      pressed.clear(); return;
    }
    if (st.shop) { // a merchant: the field waits
      if (stepStoryShop(st.shop)) { const d = st.shop.done; st.shop = null; host.clearInput(); d?.(); pressed.clear(); return; }
      for (const k of ['up', 'down', 'left', 'right', 'a', 'b']) if (pressed.has(k)) storyShopInput(st.S, st.shop, k, { playtime: st.S.playtime, sound: s => host.sound(s) });
      pressed.clear(); return;
    }
    if (w.msg) { // dialogue: A / B page on, left / right pick; SELECT skips the running event
      if (st.R && pressed.has('select')) { w.msg = null; st.R.skip(); note(`skip ${st.R.id}`); }
      else for (const k of ['a', 'b', 'left', 'right']) if (pressed.has(k)) msgInput(w, k);
      pressed.clear(); return;
    }
    if (st.R) { if (pressed.has('select')) { st.R.skip(); note(`skip ${st.R.id}`); } if (!st.R.step()) eventOver(); pressed.clear(); return; }
    if (st.queue.length) { const q = st.queue.shift(), id = q.id || q; if (q.phase) { if (SC.encounters[q.phase] && st.S.phase?.id === q.phase) { standStill(w); encounter(q.phase, () => {}); } pressed.clear(); return; } // F118: a place's arrival event only runs in that place — a cutaway that already moved on doesn't play it over the next map
      if (q.place && q.place !== (st.w?.areaId ?? st.w?.netId)) { note(`event ${id} dropped (left ${q.place})`); pressed.clear(); return; }
      st.R = startEvent(SC.events[id], st.S, here(), hostOps); note(`event ${id}`); if (!st.R.step()) eventOver(); pressed.clear(); return; }
    if (st.menu) { menuInput(pressed); pressed.clear(); return; }
    if (cine.locked) { pressed.clear(); return; } // a cutscene lock (lock command): nothing moves until it's lifted
    if (pressed.has('l') && (st.ctx === 'human' || st.ctx === 'net')) { pressed.clear(); partnerHint(w); return; } // engine 1.10 (F90): a fresh L asks the partner
    if (pressed.has('start')) { st.menu = ow()?.pet ? createPetMenu() : { i: 0 }; host.sound(UI_SOUND.menuSelect); pressed.clear(); host.clearInput(); return; }
    if (st.ctx === 'net' && pressed.has('r')) { pressed.clear(); const no = jackOutBlocked(); if (no) { host.clearInput(); say(no); return; } w.msg = { pages: [['Jack out?']], i: 0, sel: 0, ask: { labels: ['Yes', 'No'], yes: () => jackOut(), no: () => {} } }; return; }
    if (st.ctx === 'human' && pressed.has('r')) { pressed.clear(); rJackIn(w); return; } // engine 1.9 (F101): R jacks in at the device Lan faces
    if (st.ctx === 'human') humanFrame(w, held, pressed); else netFrame(w, held, pressed);
    pressed.clear();
  }
  // F90: L in free movement — the partner's reminder for the current objective (campaign data), in the partner's voice:
  // MegaMan in the Real World, Lan on the Net; `self` lines are the controlled character's own thought (partner out of reach).
  // A second press after closing gives the second line, if any; the sequence restarts when the objective, place or line changes.
  // Without authored hints the objective text itself. Nothing else moves: no choice, no position, no flag, no save.
  function partnerHint(w) {
    { const A = away(); if (A) { say(A.say, null, A.event ? () => queue(A.event) : null, true); st.w.msg.bClose = true; host.clearInput(); note('empty PET'); return; } } // engine 1.18: nobody answers: the window alone
    const id = st.S.objective, O = SC.objectives?.[id], H = (O?.hints || []).find(h => holds(h.when, st.S, here())) || null;
    const lines = H ? H.lines : O?.text ? [O.text] : null; if (!lines) return;
    const key = `${id}|${w.areaId || w.netId || ''}|${st.ctx}|${H ? O.hints.indexOf(H) : -1}`;
    if (st.hint?.key !== key) st.hint = { key, n: 0 };
    const line = lines[Math.min(st.hint.n, lines.length - 1)]; st.hint.n++;
    const F = SC.hintFaces || {}, face = st.ctx === 'net' && !guestNow()?.human ? (H?.self ? F.netSelf : F.net) : (H?.self ? F.humanSelf : F.human);
    say([[line]], face || null, null, true); st.w.msg.bClose = true; host.clearInput(); note(`hint ${id} ${st.hint.n}`);
  }
  // F91: PET → E-Mail. A campaign message is listed while its `when` holds; finishing its last page records the read (its
  // readFlag, once) and queues its onRead event the first time only. B on the list or before the last page changes nothing.
  const mailList = () => Object.entries(SC.mail || {}).filter(([, M]) => holds(M.when ?? null, st.S, here()));
  // F117: BN6's own E-Mail screen (src/story/mailui.mjs), the same inbox from PET → E-Mail and from the bedroom PC (the
  // `mail` command opens it with the cursor on that message). Opening the list alone changes nothing.
  function openMail({ at = null, done = null, menu = false } = {}) {
    const L = mailList().map(([id, M]) => ({ id, from: M.from, subject: M.subject || M.date || M.from, icon: M.icon, face: M.face || null, pages: M.pages, read: () => mailWasRead(id, M) }));
    let next = null; st.w.moving = false;
    st.mail = openMailScreen(L, { at, sound: id => host.sound(id), layout: (p, f) => lay(p, !!f, false, false),
      onRead: (it, first) => { if (!first) return; const M = SC.mail[it.id];
        if (M.readFlag) st.S.flags.story.push(M.readFlag); else (st.S.mailRead ||= []).push(it.id);
        note(`mail read ${it.id}`); if (M.onRead) { next = M.onRead; closeMail(st.mail); } },
      done: () => { done?.(); storyChanged(); if (next) queue(next); else if (menu && ow()?.pet) st.menu = { ...createPetMenu(4), dim: PET_DIM.max }; } });
    host.clearInput(); note(`mail list ${L.length}`);
  }
  const mailWasRead = (id, M) => M.readFlag ? st.S.flags.story.includes(M.readFlag) : (st.S.mailRead || []).includes(id);
  // F101: a fresh R in free movement. The device Lan faces (the map's own jack-in trigger, or a campaign spot naming a device)
  // jacks in only while its jackInWhen holds; otherwise nothing happens at all (no message, no move, no menu).
  function rJackIn(w) {
    if (away()) return; // engine 1.18: no Navi to send
    const T = pickInteraction(w, c => holds(c, st.S, here()), 'device'); if (!T) return;
    const id = T.kind === 'device' ? AREAS[w.areaId]?.devices?.[T.value] : T.target.device, D = id && DEVICES[id];
    if (!D?.r || !holds(D.r.when, st.S, here())) return;
    if (T.kind === 'spot') faceTarget(w, T.target); else standStill(w);
    host.clearInput(); note(`R jack-in ${id}`); queue(D.r.event);
  }
  function humanFrame(w, held, pressed) {
    const act = stepHuman(w, held, pressed, c => holds(c, st.S, here()));
    const M = AREAS[w.areaId]?.onMove;
    if (M && w.still && (w.x !== w.still.x || w.y !== w.still.y)) { w.still = null; if (holds(M.when, st.S, here())) { host.clearInput(); queue(M.event); return; } }
    const hz = humanZone(w); // a step-on zone of the area (fires on entering it, again after leaving and coming back)
    if (hz !== w.zone) { w.zone = hz; const Z = (AREAS[w.areaId].zones || []).find(q => q.id === hz); if (Z?.event) { standStill(w); queue(Z.event); return; } }
    if (!act) return;
    if (act.type === 'interact') {
      const T = act.target, A = AREAS[w.areaId];
      if (T.kind === 'actor') { faceTarget(w, T.target); const n = T.target; turnToward(n, w); const ev = talkFor(n.talk); if (ev) queue(ev); return; }
      if (T.kind === 'spot') faceTarget(w, T.target); else standStill(w);
      if (T.kind === 'device') { const d = A.devices?.[T.value]; const e = d && SC.devices?.[d]; if (e) queue(e); else say([['Nothing happens.']]); return; }
      if (T.kind === 'spot') { const P = T.target; if (P.event) queue(P.event); else say(P.text || [['Nothing special here.']]); return; }
      if (T.kind === 'inspect') { // the campaign's own interaction first; then what the game says there (F56, read-only); then the area's fallback
        const O = A.objects?.[T.value], e = O && SC.inspect?.[O.id]; if (e) { queue(e); return; } if (O?.text) { say(O.text); return; }
        const n = T.value - 0xF0, R = w.net?.inspectText?.(A.source.group, A.source.map, n);
        note(`inspect ${A.source.game}/${A.source.group}/${A.source.map} 0x${T.value.toString(16)} → ${R ? 'text 0x' + R.index.toString(16) : 'fallback'}`);
        say(R?.pages || A.inspectDefault || [['Nothing special here.']]); return; }
    }
    if (act.type === 'exit') {
      const r = resolveExit(ow(), AREAS, w, act.trigger, c => holds(c, st.S, here()));
      if (r.blocked === false) return; // F139: a way the story hasn't opened: nothing happens
      if (r.blocked) { refuseExit(w, act.back); say(r.blocked); note(`exit ${act.trigger} blocked`); return; }
      transition(() => enterHuman(r.area, r.at));
    }
  }
  function netFrame(w, held, pressed) {
    const back = { x: w.x, y: w.y, z: w.z };
    if (pressed?.has('a')) { // a story actor or an inspect point of the overlay, else a shared merchant
      const T = netTarget(w);
      if (T?.kind === 'actor') { faceTarget(w, T.n); turnToward(T.n, w); if (T.ev) queue(T.ev); return; }
      if (T?.kind === 'point') { faceTarget(w, T.P); queue(T.P.event); return; }
      const m = merchantAt(w); if (m) { const id = Object.keys(SC.shops || {}).find(k => SC.shops[k].anchor === `net:shop${m.shop}`); if (id) hostOps.shop(id, () => {}); else say([['The shop is closed.']]); return; }
    }
    stepWorld(w, held);
    if (insideSolid(w)) { w.x = back.x; w.y = back.y; w.z = back.z; } // a solid story prop (the monitor) stands on the Net floor too
    if (w.warp) {
      const pad = typeof w.warp === 'number' && w.net?.warps?.(w.group, w.mapNo)?.[w.warp - 1]?.type === 0x10; // F107: a jack-in pad (warp to the real world) does nothing underfoot, as in Cyberspace
      if (pad) { w.warp = 0; return; }
      const G = typeof w.warp === 'string' ? w.links?.[+w.warp.slice(4)] : null, D = G?.story ? G.to : storyWarpDest(ow(), w, w.warp), L = locked(w, D), d = L ? null : D; w.warp = 0;
      if (!d) { refuseExit(w, back); say(L?.text || SC.net?.[w.netId]?.exits?.blocked || [["Can't go that way."]]); note(`net exit ${L ? 'locked' : 'closed'}`); return; }
      if (d.net) { transition(() => enterNet(d.net, d.at || NETS[d.net].spawn)); note(`gateway → ${d.net}`); return; } // engine 1.16
      transition(() => { storyArrive(ow(), w, d, session()); w.links = (w.links || []).filter(L => !L.compBack); w.netId = overlayFor(keyOf(w), w.netId); storyChanged(); w.zone = zoneAt(w); fieldMusic(w); note(`net → ${keyOf(w)}`); const e = SC.net?.[w.netId]?.onLink; if (e) queue(e); }); // onLink (engine 1.16): walked in from another map
      return;
    }
    // engine 1.7 (F75): random virus battles while MegaMan explores freely — the game's rule (sub_80AA4C0): every 0x40 moving
    // frames a check, (rand & 31) < rate starts a battle. netFrame runs only in free play (no event, dialogue, lock or
    // scripted move), so nothing rolls in a cutscene, a forced approach or a retry; each battle starts the count over.
    const RN = SC.net?.[w.netId]?.random;
    const nearZone = () => zones().some(Z => Z.event && Math.hypot(Z.x - w.x, Z.y - w.y) < (Z.r || 16) + 48 && (!Z.when || holds(Z.when, st.S, here()))); // a staged scene just ahead: no battle cuts in
    if (RN && !guestNow()?.human && w.moving && !st.noRandom && holds(RN.when, st.S, here()) && !nearZone()) {
      w.rCount = (w.rCount || 0) + 1;
      if (w.rCount >= 0x40) { w.rCount = 0; const roll = (Math.random() * 32) | 0; note(`random roll ${roll} < ${RN.rate}?`);
        if (roll < RN.rate) { const id = RN.encounters[(Math.random() * RN.encounters.length) | 0]; standStill(w); note(`random battle ${id}`); encounter(id, () => {}); return; } }
    }
    const z = zoneAt(w);
    if (z && z !== w.zone) { const Z = zones().find(q => q.id === z); if (Z?.event) { standStill(w); queue(Z.event); } }
    w.zone = z; stepLanes(w);
  }
  // engine 1.20: danger lanes. Each is quiet, then lit as a warning, then erupts; only the eruption counts, and only on someone standing in it. A miss runs
  // the lane's event and gives every lane a longer quiet time (`ease` frames a miss). They keep time only while the player is free to move.
  function stepLanes(w) {
    const L = (SC.net?.[w.netId]?.lanes || []).filter(q => holds(q.when, st.S, here())); if (!L.length) { w.lanes = null; return; }
    w.laneT = (w.laneT ?? -1) + 1; const miss = st.laneMiss?.[w.netId] || 0;
    w.lanes = L.map(q => { const rest = q.rest + q.ease * Math.min(4, miss), t = (w.laneT + q.offset) % (rest + q.warn + q.hot); return { ...q, z: q.z ?? w.map.floorAt?.((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, w.z || 0) ?? 0, state: t < rest ? 'rest' : t < rest + q.warn ? 'warn' : 'hot', t: t < rest ? t : t < rest + q.warn ? t - rest : t - rest - q.warn }; });
    const hit = w.lanes.find(q => q.state === 'hot' && q.t >= 2 && w.x > q.x0 && w.x < q.x1 && w.y > q.y0 && w.y < q.y1);
    if (hit) { (st.laneMiss ||= {})[w.netId] = miss + 1; w.laneT = null; note(`lane ${hit.id}: missed (${miss + 1})`); standStill(w); queue(hit.event); }
    else if (w.lanes.some(q => q.state === 'hot' && q.t === 0)) host.sound(0x70);
  }
  // F24: before a conversation, inspection or automatic encounter takes over, the actor stops, faces the target and shows
  // a standing frame (held diagonals included). An NPC with a standing pose turns to Lan; an intentional pose is kept.
  function standStill(w) { w.moving = false; w.animHold = 0; if (!(w.anim >= 0 && w.anim < 8) || st.ctx === 'human') w.anim = w.dir; host.clearInput?.(); }
  function faceTarget(w, t) { if (t && Number.isFinite(t.x)) w.dir = facingTo(w, t); standStill(w); w.anim = w.dir; }
  function turnToward(n, w) { if (n && !n.still && !n.obj) n.nnTurn = true; if (!n || n.still || n.obj || n.image || !(n.anim >= 0 && n.anim < 8)) return; n.dir = facingTo(n, w); n.anim = n.dir; }
  // The Net's own "A in reach" target (F30): story actors that can talk, then overlay points; one rule for the prompt and the action.
  function netTarget(w) {
    let best = null, bd = 1e9;
    const binds = SC.net?.[w.netId]?.talk || []; // the overlay can give a net's own NPC lines (F28: Mr. Prog), by where he stands
    for (const n of w.npcs || []) {
      if (n.hidden) continue; let ev = null, label = null;
      if (n.placement) { ev = talkFor(n.talk); label = n.prompt || 'Talk'; }
      else { const B = binds.find(b => Math.hypot(n.x - b.x, n.y - b.y) <= (b.r ?? 12) && holds(b.when, st.S, here())); if (B) { ev = B.event; label = B.prompt || 'Talk'; } }
      if (!ev) continue; const d = Math.hypot(n.x - w.x, n.y - w.y); if (d <= (n.solid ? n.solid + 16 : 26) && d < bd) { best = { kind: 'actor', n, ev, label }; bd = d; } }
    for (const P of SC.net?.[w.netId]?.points || []) { const d = Math.hypot(w.x - P.x, w.y - P.y); if (d <= (P.r ?? 16) && holds(P.when, st.S, here()) && d < bd) { best = { kind: 'point', P, label: P.prompt || null }; bd = d; } }
    return best;
  }
  const facingTo = (w, n) => { const a = Math.atan2(n.y - w.y, n.x - w.x), dirs = [[0.7071, -0.7071], [1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1]]; let best = w.dir, bd = -2; dirs.forEach(([x, y], i) => { const d = Math.cos(a) * x + Math.sin(a) * y; if (d > bd) { bd = d; best = i; } }); return best; };
  // START: BN6's own PET menu (the Cyberspace one, ROM frame and buttons), with Story Mode's working buttons — Chip Folder,
  // Library, MegaMan (Status / NaviCust) and Save — on this slot's own folders, Library and Navi Customizer. SubChip, E-Mail,
  // KeyItem and Comm stay shown as disabled. Save asks afterwards whether to leave Story Mode (F4, 15 Dec 2026). Without a
  // BN6 ROM's menus, the plain list.
  const menuOpen = k => !guestNow()?.lock?.includes(k) && !((k === 'status' || k === 'navicust') && (away() || guestNow()?.human)) && (st.S?.menu?.[k] ?? !SC.start?.menuLocked?.includes(k)) !== false; // locked until the story opens it
  const STORY_PET_ALL = ['folder', null, 'library', 'megaman', 'email', null, null, 'save'];
  let STORY_PET = STORY_PET_ALL;
  const petActions = () => (STORY_PET = STORY_PET_ALL.map(a => a === 'megaman' ? (menuOpen('status') || menuOpen('navicust') ? a : null) : a === 'email' ? (mailList().length || (SC.mail && menuOpen('email')) ? a : null) : a && menuOpen(a) ? a : null));
  const MENU = [['SAVE', () => { st.menu = null; if (commit('menu')) say([['Saved.']]); }], ['CHIP FOLDER', () => { st.menu = null; host.openScreen('folder'); }], ['NAVICUST', () => { st.menu = null; host.openScreen('navicust'); }], ['LIBRARY', () => { st.menu = null; host.openScreen('library'); }], ['EXIT STORY', () => { st.menu = null; askExit(); }]];
  // F138: the app's Menu button during a session asks first, in the game's own chatbox, No chosen. The app stops its loop while
  // this is up (src/ui/app.mjs askLeave), so the session behind it doesn't move at all; nothing of it is touched here.
  // A and B count only once they have been seen released: a button already held when Menu was pressed can't answer.
  const LEAVE_ASK = [['Return to the main menu?', 'Unsaved progress will be lost.']];
  function leavePrompt() {
    if (st.screen !== 'field' || !st.S) return null;
    let answer = null; const free = new Set(), box = { msg: { pages: LEAVE_ASK, i: 0, sel: 1, ask: { labels: ['Yes', 'No'], yes: () => { answer = 'yes'; }, no: () => { answer = 'no'; } } } }, M = box.msg;
    return {
      get sel() { return M.sel; },
      input(held, pressed) {
        for (const k of ['left', 'right', 'a', 'b']) {
          if (pressed.has(k) && ((k !== 'a' && k !== 'b') || free.has(k))) { host.sound(k === 'a' ? UI_SOUND.menuSelect : k === 'b' ? UI_SOUND.menuBack : UI_SOUND.menuCursor); msgInput(box, k); if (answer) return answer; }
          if (!held.has(k)) free.add(k);
        }
        return null;
      },
      draw(g) { g.imageSmoothingEnabled = false; drawChat(g, host.bank(), faceOw(), M, null); },
    };
  }
  function askExit() { say(LEAVE_ASK, null, null, false, true); st.w.msg.sel = 1; st.w.msg.ask = { labels: ['Yes', 'No'], yes: exitStory, no: () => {} }; }
  function menuInput(pressed) {
    const m = st.menu;
    if (!('cursor' in m)) { // the plain list
      if (pressed.has('up')) m.i = (m.i + MENU.length - 1) % MENU.length;
      if (pressed.has('down')) m.i = (m.i + 1) % MENU.length;
      if (pressed.has('b') || pressed.has('start')) st.menu = null;
      else if (pressed.has('a')) MENU[m.i][1]();
      return;
    }
    if (m.closing) return;
    petActions();
    for (const k of ['up', 'down', 'a', 'b', 'start']) if (pressed.has(k)) {
      const before = m.cursor, act = petInput(m, k, {}, STORY_PET);
      if (m.cursor !== before || (m.sub !== null && (k === 'up' || k === 'down'))) host.sound(UI_SOUND.menuCursor);
      if (act && act !== 'close' && act !== 'email' && !menuOpen(act)) { host.sound(UI_SOUND.refuse); continue; } // NaviCust or Status still locked (E-Mail: petActions already answered, a save from before its unlock has its mail)
      if (!act) { if (k === 'a' && !STORY_PET[m.cursor] && m.sub === null) host.sound(UI_SOUND.refuse); continue; }
      host.sound(act === 'close' ? UI_SOUND.menuBack : UI_SOUND.menuSelect);
      if (act === 'close') { m.closing = true; return; }
      if (act === 'save') { st.menu = null; if (commit('menu')) { say([['Saved.']]); st.w.msg.then = askExitAfterSave; } return; }
      if (act === 'email') { st.menu = null; openMail({ menu: true }); return; }
      st.menu = null; host.openScreen(act, null, guestNow()); return; // folder, library, status, navicust: this slot's own
    }
  }
  function askExitAfterSave() { say([['Keep playing?']]); st.w.msg.ask = { labels: ['Yes', 'No'], yes: () => {}, no: exitStory }; }


  // An NPC's line follows the story (F7): talk is one event, or a list of { talk, when } where the first that holds wins.
  function talkFor(t) { if (!Array.isArray(t)) return t || null; for (const T of t) if (!T.when || holds(T.when, st.S, here())) return T.talk; return null; }
  // A text canvas's inked columns (the game font's canvases are wider than their text): [first, last + 1], for centring.
  const inkCache = new WeakMap();
  function inkSpan(c) { if (inkCache.has(c)) return inkCache.get(c); let a = c.width, b = 0;
    try { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let x = 0; x < c.width; x++) for (let y = 0; y < c.height; y++) if (d[(y * c.width + x) * 4 + 3]) { a = Math.min(a, x); b = Math.max(b, x + 1); break; } } catch { a = 0; b = c.width; }
    const r = a < b ? [a, b] : [0, c.width]; inkCache.set(c, r); return r; }
  // An event finished: placed actors follow the story (a prop shown or hidden, Mom gone once Lan reaches his room).
  function storyChanged() { if (st.ctx === 'human' && st.w) { refreshActors(st.w, AREAS, visible); areaEffects(st.w); } else if (st.ctx === 'net' && st.w?.netId && SC.net?.[st.w.netId]?.actors?.length) refreshActors(st.w, null, visible, SC.net[st.w.netId]); if (st.ctx === 'net' && st.w) { quietNative(st.w); storyGates(st.w); } }
  // engine 1.16: a Net record's own gateways (`gates`): the shared Cyberspace's pad, standing while its condition holds and
  // leading to another Net record. The way home stays as it was; the Net arrived at runs its onEnter.
  function storyGates(w) { w.links = (w.links || []).filter(L => !L.story); for (const G of SC.net?.[w.netId]?.gates || []) if (holds(G.when, st.S, here())) w.links.push({ x: G.x, y: G.y, z: G.z || 0, label: NETS[G.to]?.name || '', story: G.id, to: { net: G.to, at: G.at || null } }); }
  // engine 1.10 (F94/F96): an area's conditional look — a backdrop colour behind the map (the alarm's blue-grey distance) and a
  // veil over the world (the hallway's grey haze); the first effect whose condition holds wins, none restores the map's own.
  function areaEffects(w) { const E = (AREAS[w.areaId]?.effects || []).find(e => holds(e.when, st.S, here())) || null;
    w.bgColor = E?.backdrop || w.baseBg || w.bgColor;
    const T = E?.tint || null, key = T ? T.color + T.alpha : null;
    if (key !== (w.effTint ?? null)) { w.effTint = key; cine.start(w, 'tint', T ? { ...T, frames: 0 } : (AREAS[w.areaId]?.tint ?? null), true, () => {}); } }
  // engine 1.9 (F102/F105): a Net record can stand the map's own NPCs down where the story stages its own in their places
  // (the plaza crowd that later runs off). Hidden NPCs are neither drawn, talked to nor solid.
  function quietNative(w) { const H = (SC.net?.[w.netId]?.hideNpcs || []).filter(h => holds(h.when, st.S, here()));
    for (const n of w.npcs || []) if (!n.placement) { const q = H.some(h => Math.hypot(n.x - h.x, n.y - h.y) <= (h.r ?? 8)); if (q) n.hidden = n.quiet = true; else if (n.quiet) n.hidden = n.quiet = false; } }
  // A choice of up to four answers: the question's pages, then a list; up / down (or left / right) pick, A answers.
  function choiceInput(pressed) {
    const C = st.choice, last = C.page >= (C.ask?.length || 1) - 1;
    if (C.cancelable && pressed.has('b')) { st.choice = null; host.sound(UI_SOUND.menuBack); C.cancel?.(); return; }
    if (!last) { if (pressed.has('a') || pressed.has('b')) C.page++; return; }
    const n = C.options.length;
    if (pressed.has('up') || pressed.has('left')) { C.sel = (C.sel + n - 1) % n; host.sound(UI_SOUND.menuCursor); }
    if (pressed.has('down') || pressed.has('right')) { C.sel = (C.sel + 1) % n; host.sound(UI_SOUND.menuCursor); }
    if (pressed.has('a')) { const pick = C.pick, i = C.sel; st.choice = null; host.sound(UI_SOUND.menuSelect); pick(i); }
  }
  // ---------- drawing ----------
  const faceOw = () => st.ctx === 'human' ? { ...ow(), nets: ow()?.humans } : ow();
  const faceFrames = f => portrait(faceOw(), f); // F141: a Normal Navi's portrait in the speaker's own colours
  const guestFace = () => { const G = st.S.guest && SC.guests?.[st.S.guest]; return G?.navi === 'normal' ? { game: 'bn4', id: 73, color: G.color ?? 'null' } : null; };
  const images = new Map(); // package pictures, decoded once
  function picture(ref) {
    const k = typeof ref === 'string' ? ref.replace(/^pkg:/, '') : null; if (!k) return null; if (images.has(k)) return images.get(k);
    images.set(k, null); const b = content.assets?.[k]; if (b && typeof createImageBitmap === 'function') createImageBitmap(new Blob([b], { type: 'image/png' })).then(im => images.set(k, im)).catch(() => {});
    return null;
  }
  // A full-screen still (a car window, a dashboard, a cab): its colour, its picture centred (package art), a portrait and
  // up to three centred lines (a display label).
  function drawScene(g, S, T) {
    g.fillStyle = S.color || '#000'; g.fillRect(0, 0, 240, 160);
    const im = S.image && picture(S.image); if (im) g.drawImage(im, Math.round(120 - im.width / 2), Math.round((S.at === 'top' ? 48 : 80) - im.height / 2));
    const F = faceFrames(typeof S.face === 'string' ? host.face(S.face) : S.face)?.[0]; if (F) { const fx = S.lines?.length ? 120 - 24 : 120, fy = 56; g.fillStyle = '#081830'; g.fillRect(fx - 22, fy - 22, 44, 44); g.drawImage(F.canvas, Math.round(fx - F.originX), Math.round(fy - F.originY)); }
    (S.lines || []).forEach((l, i) => { const c = host.bank()?.menus?.status?.text?.('bold', l); const y = (F ? 30 : 64) + 14 * i; if (c) { const [a, b] = inkSpan(c); g.drawImage(c, Math.round((F ? 168 : 120) - (a + b) / 2), y); } else T(l, (F ? 150 : 100), y, S.text || '#fff'); });
  }
  // A display insert: a framed panel near the top with up to three lines (MEGAMAN.EXE 87%, HELP CALL - HOME, LINK WEAK).
  // F51: an insert's lines wrapped to the panel's inner width by the bold font's real widths (words never split, nothing
  // squeezed); more than three lines become pages turned with A (a short status line keeps its own timing).
  const INSERT_W = 160 - 12;
  function layInsert(v) {
    const F = host.bank?.()?.menus?.status?.text, wid = str => { if (!F) return str.length * 8; const c = F('bold', str); const [a, b] = inkSpan(c); return b - a; };
    const out = [];
    for (const raw of v.lines) { let line = ''; for (const word of String(raw).split(' ')) { const t = line ? line + ' ' + word : word; if (line && wid(t) > INSERT_W) { out.push(line); line = word; } else line = t; } out.push(line); }
    if (out.length <= 3 && out.length === v.lines.length) return v;
    const pages = []; for (let i = 0; i < out.length; i += 3) pages.push(out.slice(i, i + 3));
    return pages.length === 1 ? { ...v, lines: pages[0] } : { ...v, lines: pages[0], pages, page: 0, frames: undefined };
  }
  function drawInsert(g, I, T) {
    const L = (I.pages ? I.pages[I.page] : I.lines) || [], h = 12 + 14 * L.length, y0 = 24, col = I.style === 'notice' ? ['#f8d030', '#302000', '#302000'] : I.style === 'pet' ? ['#103060', '#60c0ff', '#d8f0ff'] : ['#081830', '#40a0f0', '#b8f8ff'];
    g.fillStyle = col[0]; g.fillRect(40, y0, 160, h); g.strokeStyle = col[1]; g.lineWidth = 2; g.strokeRect(41, y0 + 1, 158, h - 2);
    L.forEach((l, i) => { const c = host.bank()?.menus?.status?.text?.('bold', l); if (c) { const [a, b] = inkSpan(c); g.drawImage(c, Math.round(120 - (a + b) / 2), y0 + 6 + 14 * i); } else T(l, 120 - 3 * l.length, y0 + 6 + 14 * i, col[2]); });
    if (I.pages && I.page < I.pages.length - 1) nextArrow(g, 40 + 160 - 9, y0 + h - 8); // more to read: the games' flashing arrow
  }
  // A choice: the question's current page in the chatbox, then the answers in a box above it, the cursor on one.
  function drawChoice(g, C, T) {
    const last = C.page >= (C.ask?.length || 1) - 1, M = { pages: C.ask || [['']], i: Math.min(C.page, (C.ask?.length || 1) - 1) };
    drawChat(g, host.bank(), faceOw(), M, faceFrames(C.face));
    if (!last) return; const n = Math.min(5, C.options.length), top = Math.max(0, Math.min(C.sel - 2, C.options.length - n)), W = Math.max(C.wide || 104, 26 + 8 * Math.max(...C.options.map(o => String(o.label).length))), h = 8 + 14 * n, x0 = 236 - W, y0 = 92 - h; // engine 1.19: a building's floors, five at a time
    g.fillStyle = 'rgba(8,24,56,0.94)'; g.fillRect(x0, y0, W, h); g.strokeStyle = '#80c8ff'; g.lineWidth = 1; g.strokeRect(x0 + 0.5, y0 + 0.5, W - 1, h - 1);
    C.options.slice(top, top + n).forEach((o, i) => T(o.label, x0 + 16, y0 + 5 + 14 * i, '#fff')); selCursor(g, host.bank(), x0 + 1, y0 + 6 + 14 * (C.sel - top)); // F33: the ROM's option cursor
    if (top > 0) T('▲', x0 + W - 13, y0 + 3); if (top + n < C.options.length) T('▼', x0 + W - 13, y0 + h - 15);
  }
  // The A prompt: what A does here (a placed prop's or object's prompt), drawn over the field when it's in reach.
  function drawPrompt(g, w, T) {
    if (st.ctx === 'net') { let n = null; try { n = netTarget(w); } catch { n = null; } if (n?.label) promptBox(g, n.label, T); return; }
    let t = null; try { t = pickInteraction(w, c => holds(c, st.S, here())); } catch { t = null; }
    const label = t?.kind === 'actor' ? t.target?.prompt : t?.kind === 'spot' ? t.target?.prompt : t?.kind === 'inspect' ? AREAS[w.areaId]?.objects?.[t.value]?.prompt : t?.kind === 'device' ? AREAS[w.areaId]?.devicePrompts?.[t.value] : null;
    if (label) promptBox(g, label, T);
  }
  // F27: the "A  …" prompt's box fits the bitmap text actually drawn (measured, padded, centred in the 240-wide view)
  function promptBox(g, label, T) {
    const bank = host.bank(), F = bank?.menus?.status?.text, s = 'A  ' + label;
    const c = F ? F('bold', s) : null, [a, b] = c ? inkSpan(c) : [0, (g.font = '8px monospace', g.measureText(s).width)], tw = b - a, th = c ? c.height : 9; // the inked width, not the canvas
    const pad = 4, wd = Math.ceil(tw) + pad * 2, ht = th + 4, x = Math.round(120 - wd / 2), y = 158 - ht - 2;
    g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(x, y, wd, ht); if (c) g.drawImage(c, x + pad - a, y + 2); else T(s, x + pad, y + 2, '#fff');
  }
  function draw(g) {
    g.imageSmoothingEnabled = false; // every bitmap at its native pixels (F6)
    const bank = host.bank(), T = (s, x, y, c = '#fff') => worldText(g, bank, s, x, y, c);
    if (st.screen === 'slots') return drawSlots(g, T);
    const w = st.w; if (!w) return;
    const tint = cine.tintNow(), scene = cine.C.scene, over = scene || (tint && tint.alpha > 0) || cine.C.insert || st.choice; // engine 1.3 layers between the field and the lines
    if (st.black) { g.fillStyle = '#000'; g.fillRect(0, 0, 240, 160); if (w.msg) drawChat(g, bank, ow(), w.msg, typeof w.msg.face === 'object' ? w.msg.face : null); } // a presentation shot: black, the lines over it
    else if (!over) { if (st.ctx === 'human') drawHuman(g, w, ow(), bank); else drawWorld(g, w, ow(), bank, w.noHp ? 0 : w.maxHp); }
    else {
      const M = w.msg; w.msg = null; if (!scene) { if (st.ctx === 'human') drawHuman(g, w, ow(), bank); else drawWorld(g, w, ow(), bank, w.noHp ? 0 : w.maxHp); } w.msg = M;
      if (tint && tint.alpha > 0 && !scene) { g.globalAlpha = Math.min(1, tint.alpha); g.fillStyle = tint.color; g.fillRect(0, 0, 240, 160); g.globalAlpha = 1; }
      if (scene) drawScene(g, scene, T);
      if (cine.C.insert) drawInsert(g, cine.C.insert, T);
      if (st.choice) drawChoice(g, st.choice, T);
      else if (M) drawChat(g, bank, faceOw(), M, faceFrames(M.face));
    }
    if (cine.C.flash) { const F = cine.C.flash; g.globalAlpha = 1 - F.t / F.n; g.fillStyle = F.color; g.fillRect(0, 0, 240, 160); g.globalAlpha = 1; } // engine 1.18
    const control = !w.msg && !st.R && !st.choice && !cine.busy() && !cine.locked && !st.veil && !st.title; // the objective shows only while the player has control (Phase 4G)
    // F34 (owner, 18 Dec 2026): no floating "A  …" prompts on the field, Human World or Net — walk up and press A, as in the original games.
    // The prompts stay in the package data (and drawPrompt below) but are not drawn; what A reaches is unchanged.
    void control;
    // the objective is shown in the PET menu, in a box of its own (owner, 16 Dec 2026), not over the field
    if (st.menu && 'cursor' in st.menu) { // the BN6 PET menu over the dimmed field (F4): HP, the Navi and Zenny from this slot
      petActions(); const m = st.menu, GN = guestNow(), mx = GN ? GN.hp || 100 : host.maxHp?.() ?? w.maxHp ?? 100, view = { hp: GN ? mx : st.S.navi.hp ?? mx, zenny: st.S.zenny | 0, empty: !!away() || !!GN?.human, area: away() && !GN ? 'No Navi' : st.S.guest ? (SC.guests?.[st.S.guest]?.name || 'Navi') : 'MegaMan.EXE', group: 0, mapNo: 0, place: placeName(w), objective: SC.objectives?.[st.S.objective]?.text || null, objectivePanel: SC.objectives?.[st.S.objective]?.panel || null };
      if (petFade(m)) { st.menu = null; host.clearInput(); }
      else drawPetMenu(g, m, ow(), view, mx, bank, STORY_PET, () => { if (st.ctx === 'human') drawHuman(g, w, ow(), bank); else drawWorld(g, w, ow(), bank, w.noHp ? 0 : w.maxHp); });
    } else if (st.menu) { g.fillStyle = 'rgba(8,24,56,0.92)'; g.fillRect(124, 20, 112, 14 * MENU.length + 8); MENU.forEach(([s], i) => T(s, 140, 26 + 14 * i, '#fff')); selCursor(g, bank, 125, 27 + 14 * st.menu.i); }
    if (st.veil || st.title) { const a = st.title ? 1 : veilAlpha(); if (a > 0) { g.fillStyle = `rgba(0,0,0,${Math.min(1, a)})`; g.fillRect(0, 0, 240, 160); } }
    if (st.title) { const L = st.title.lines, y0 = 80 - 8 * L.length; L.forEach((l, i) => { const c = host.bank()?.menus?.status?.text?.('bold', l); if (c) { const [a, b] = inkSpan(c); g.drawImage(c, Math.round(120 - (a + b) / 2), y0 + 16 * i); } else T(l, 120 - 3 * l.length, y0 + 16 * i); }); }
    if (st.veil && veilAlpha() >= 1 && st.w?.msg && !st.title) drawChat(g, host.bank(), ow(), st.w.msg, typeof st.w.msg.face === 'object' ? st.w.msg.face : null); // lines spoken over black
    if (st.fade) { const f = st.fade, a = f.t < FADE ? f.t / FADE : 2 - f.t / FADE; g.fillStyle = `rgba(0,0,0,${Math.max(0, Math.min(1, a))})`; g.fillRect(0, 0, 240, 160); }
    if (st.film) { g.save(); try { FILMS[st.film.id].draw(g, st.film.t, T, filmKit(), st.film); } catch (e) { if (!st.film.bad) { st.film.bad = true; st.warn.push(`film ${st.film.id}: ${e.message}`); } } g.restore(); } // a picture that can't be drawn never stops the story
    if (st.mail) drawMail(g, bank, faceOw(), st.mail, faceFrames, away() ? null : st.S.guest ? guestFace() : { game: 'bn6', id: 55 }); // MegaMan's own mugshot, as the game's line has
    if (st.jack) drawJack(g);
    if (st.shop) drawStoryShop(g, bank, ow(), st.S, st.shop);
    if (host.dev && !w.msg && !st.menu && !st.shop && !st.mail && !st.jack) drawDev(g, T); // the development display (dev switch only), out of the way of messages
  }
  // F128: where Lan or MegaMan is, for the PET menu's title bar: on the net the shared Cyberspace's own area name, except a
  // story computer whose shared name is only a map number (the campaign's name for it); in the human world the area's name.
  function placeName(w) { const own = w.kind === 'net' ? w.area : null, N = w.kind === 'net' ? NETS[w.netId]?.name : AREAS[w.areaId]?.name;
    return (own && !/^BN\d/.test(own) ? own : N || (own ? 'Network' : '')).replace(/\s*\([^)]*\)/g, ''); }
  function drawSlots(g, T) {
    g.fillStyle = '#081838'; g.fillRect(0, 0, 240, 160); T('STORY MODE', 8, 1, '#ffe070'); T(content.meta ? `${content.meta.title} ${content.meta.version}`.slice(0, 36) : 'Engine test (development)', 8, 12, '#9cf');
    st.rows.forEach((r, i) => { const y = 28 + i * 22, on = i === st.cur; g.fillStyle = on ? '#2050a0' : '#10306a'; g.fillRect(6, y, 228, 20);
      const S = r.save, info = r.state === 'ok' ? `${r.assess?.state === 'migrate' ? '(update) ' : r.assess?.state === 'newerContent' ? '(newer) ' : ''}${AREAS[S.location.human?.area]?.name || '?'} · ${clock(S.playtime)}` : r.state === 'empty' ? 'New Game' : r.state === 'damaged' ? 'Damaged save' : r.state === 'refused' ? (r.assess.state === 'foreign' ? 'Other campaign' : 'Needs another version') : 'Newer version';
      T(`${r.n}`, 22, y + 6, '#ffe070'); T(info, 34, y + 6, r.state === 'ok' ? '#fff' : '#9cf'); });
    if (!st.sub && !st.info) selCursor(g, host.bank(), 5, 28 + st.cur * 22 + 2); // F33: the title screen's own cursor (the same graphic as the chatbox's)
    if (st.sub?.yesno) { // F33: a Yes / No asks in the game's own chatbox, the answers side by side with the ROM cursor (as BN6's "Save?" — TextScriptNetworkSave86CF730)
      const S = st.sub, text = [S.title, ...(S.lines ? S.lines.slice(1) : [])].join(' '), pages = lay([[text]], null, true, true), last = pages.at(-1) || [S.title];
      drawChat(g, host.bank(), ow(), { pages: [last.slice(0, 2)], i: 0, ask: { labels: S.items.map(it => it.label) }, sel: S.i }, null);
    } else if (st.sub) { const S = st.sub, L = S.lines || [], top = 60 + 11 * L.length; g.fillStyle = 'rgba(0,0,0,0.85)'; g.fillRect(20, 40, 200, 24 + 11 * L.length + 14 * S.items.length); T(S.title, 26, 46, '#ffe070'); L.forEach((l, i) => T(l, 26, 58 + 11 * i, '#9cf')); S.items.forEach((it, i) => T(it.label, 40, top + 14 * i, '#fff')); selCursor(g, host.bank(), 23, top + 1 + 14 * S.i); }
    if (st.info) { const pages = lay([[st.info]], null, true); drawChat(g, host.bank(), ow(), { pages: [(pages[0] || [st.info]).slice(0, 3)], i: 0 }, null); } // F33: notices in the chatbox too
  }
  function drawDev(g, T) {
    const w = st.w, S = st.S; if (!w || !S) return;
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, 128, 240, 32);
    const flags = S.flags.story.join(','), lines = [`s${st.slot} ${w.actor?.id || 'megaman'}${w.actor?.standIn ? '(stand-in)' : ''} ${st.ctx} ${w.areaId || w.netId} ${Math.round(w.x)},${Math.round(w.y)},${w.z | 0} d${w.dir}`, `ev ${st.R?.id || '-'} obj ${S.objective || '-'} last: ${st.last}`, `flags ${flags || '-'}`.slice(0, 60)];
    lines.forEach((l, i) => g.fillStyle && (g.font = '7px monospace', g.fillStyle = '#9f9', g.fillText(l, 2, 136 + 9 * i)));
  }
  const clock = f => { const s = Math.floor((f || 0) / 60), m = Math.floor(s / 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  const wrap = (s, n) => { const out = []; let l = ''; for (const w of s.split(' ')) { if ((l + ' ' + w).trim().length > n) { out.push(l.trim()); l = w; } else l += ' ' + w; } if (l.trim()) out.push(l.trim()); return out; };

  // The app's battle loop hands results back here; focus loss and screens come back through resume().
  function resume() { host.clearInput(); }
  return { open, close, leavePrompt, tick, draw, resume, state: st, commit, cine, content, enter: (areaId, at) => enterHuman(areaId, typeof at === 'string' ? AREAS[areaId]?.spawns?.[at] : at), enterNet: (netId, at, o) => enterNet(netId, at, o), // enter / enterNet: tests only (#debug)
    get active() { return st.screen === 'field'; }, get inBattle() { return st.ctx === 'battle'; },
    get roaming() { const w = st.w; return st.screen === 'field' && (st.ctx === 'human' || st.ctx === 'net') && !!w && !w.msg && !st.menu && !st.shop && !st.mail && !st.jack && !st.fade && !st.veil && !st.title && !st.R && !st.choice && !cine.locked && !cine.busy(); } }; // Lan / MegaMan walking freely (the 8-way pad)
}
