import BN123V from '../../data/bn123-viruses.mjs';
import { KARMA_LABEL, karmaBand, loadKarma, loadPet, savePet, settleDark, resetPet, mergeCombos } from '../battle/karma.mjs';
import { createLibraryUI } from './library.mjs';
import { libraryKnown } from '../story/economy.mjs';
import { survivalBoss, megamanMaxHp } from '../battle/engine.mjs';
import { bustingLevel, netReward, deleteTime, S_RANK } from '../battle/busting.mjs';
import { blockAt, offerHome, signNear, signMenu, choiceInput, HOMES } from './homes.mjs';
import { homeExit, parseKey } from './net.mjs';
import { START as NET_START } from './net.mjs';
import { createWorld, stepWorld, drawWorld, createPetMenu, petInput, petFade, petFill, msgInput, createSubChips, merchantAt, openShop, shopInput, stepShop, npcAt, talkTo, readSign, worldText, naviAt, placeNavis, placeMystery, takeMystery, warpDest, arrive, WARP_FADE, warpPads, petTap, drawPetMenu, drawChat, saveWorld, loadWorld } from './cyberworld.mjs';
import { placeEncounterObjects, createBattle, step, pick, unpick, confirmCustom, DEFAULT_FOLDER, CHIP_DATA, chipBehaviour, canPick, formation, PLAYABLE_FAMILIES, virusName, PLAYABLE_NAVIS, naviVariants, naviBattle, shuffleHand, DELETE, BANNER, setKarma, closeCombo, cueAdvance, chipsLeft } from '../battle/engine.mjs';
import BN6 from '../../data/bn6-viruses.mjs';
import BN4V from '../../data/bn4-viruses.mjs';
import BN5V from '../../data/bn5-viruses.mjs';
import { identify, extractRoms, sha1Hex } from '../rom/gba.mjs';
import { saveRom, loadRom, listRoms } from '../rom/store.mjs';
import { buildBank, pickSources, SOURCE_ORDER } from '../rom/bank.mjs';
import { render, preview, formDrawn, nnPalette, karmaLook } from './render.mjs';
import { FORMS, formTitle, NN_COLORS } from '../../data/rules.mjs';
import { createAudio } from './audio.mjs';
import { CHIP_SOUND, CHIP_SOUND5, UI_SOUND } from '../../data/sounds.mjs';
import { createFolderUI, loadFolders, equippedFolder, equippedRegular, equippedTag } from './folder.mjs';
import { createNaviCustUI, loadNaviCust, saveNaviCust, naviStats } from './navicust.mjs';
import { installRequired } from '../battle/navicust.mjs';
import { loadNNColors, saveNNColors, nnColorsOf, nnSwapOW, NN_OW_SPRITE, NN_PROGRAM } from './nncolors.mjs';
import { createStatusUI } from './status.mjs';
import { guideHTML } from './guide.mjs';
import { setupPetCust } from './petcust.mjs';
import { LINK_NAVIS, linkFormOf } from '../../data/link-navis.mjs';
const GUEST_NET = { GutsMan: { bn6f: 57, bn6g: 57 }, Roll: { bn6f: 56, bn6g: 56 } }; // a story guest from BN4.5 on the Net: BN6's own sprite of the same Navi (engine 1.18)
import { SHEET, loadNNSheet, saveNNSheet, readSheet, makeDraft, setNNCells, nnPlayerSheet } from './nnsheet.mjs';
import { applyGameFont, renderGameText, retintGameText } from './gamefont.mjs';
import { RULES } from '../../data/rules.mjs';
import { setProfile } from './kv.mjs';
import { createStory } from '../story/runtime.mjs';
import { validateScenario } from '../story/validate.mjs';
import { ACTORS as STORY_ACTORS, actorById, setPackageActors } from '../../data/story/actors.mjs';
import * as storyPkgs from '../story/packages.mjs';
import { storeTest as storyStoreTest } from '../story/store.mjs';
import STORY_NETS from '../../data/story/net.mjs';
import DEV_AREAS from '../../data/story/dev/areas.mjs';
import DEV_SCENARIO from '../../data/story/dev/scenario.mjs';
const FRAME_MS = 1000 / RULES.tickRate.value; // one battle step per GBA frame (59.7275 a second)

import { storyModeHud } from './storybattle.mjs';
import { createTrainNet } from '../story/train.mjs';
const TRAIN_NET = createTrainNet(); // Volume 1 Chapter 3's subway rooms (app-made art, src/story/train.mjs): a human map source of its own
const $ = s => document.querySelector(s);
const release = self.PROJECT_PET_RELEASE;
const PREFS = 'project-pet:prefs';
const prefs = JSON.parse(localStorage.getItem(PREFS) || '{}');
const savePrefs = () => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch {} };
let story = null, storyOn = false, storyKey = null; // Story Mode (see the Story Mode section below)
const showBest = () => { const el = document.querySelector('.pet-mode[data-mode="survival"] small'); if (el) el.textContent = prefs.survivalBest ? `Best: wave ${prefs.survivalBest} cleared (${Math.floor(prefs.survivalBest / 5)} bosses)` : 'Boss Navi every 5th wave'; };
showBest();

$('#version').textContent = `App ${release.app} · Asset pack ${release.assets}`;
for (const f of PLAYABLE_FAMILIES) $('#family').add(new Option(f, f));
function fillVariants() {
  const f = $('#family').value, keep = $('#variant').value;
  $('#variant').replaceChildren(...(BN6.families[f] || BN5V.families[f] || BN4V.families[f] || BN123V.families[f]).variants.map((v, i) => new Option(`${virusName(f, i)} · HP ${v.hp}`, i)));
  $('#variant').value = keep && keep < 6 ? keep : 0;
}
for (const n of PLAYABLE_NAVIS) $('#cpu-navi').add(new Option(n, n));
function fillNaviVariants() {
  const keep = $('#cpu-variant').value;
  $('#cpu-variant').replaceChildren(...naviVariants($('#cpu-navi').value).map(v => new Option(`${v.name} · HP ${v.hp}`, v.index)));
  if ([...$('#cpu-variant').options].some(o => o.value === keep)) $('#cpu-variant').value = keep;
}
if (prefs['cpu-navi']) $('#cpu-navi').value = prefs['cpu-navi'];
fillNaviVariants();
$('#cpu-navi').addEventListener('change', fillNaviVariants);
if (prefs.family) $('#family').value = prefs.family;
fillVariants();
$('#family').addEventListener('change', fillVariants);
for (const id of ['mode', 'family', 'variant', 'count', 'cpu-navi', 'cpu-variant', 'field']) {
  if (prefs[id]) $('#' + id).value = prefs[id];
  $('#' + id).addEventListener('change', () => { prefs[id] = $('#' + id).value; savePrefs(); syncMenu(); });
}
function syncMenu() {
  $('#formation-wrap').hidden = $('#mode').value !== 'virus';
  $('#navi-wrap').hidden = $('#mode').value !== 'navi';
  document.querySelectorAll('.pet-mode').forEach(b => b.classList.toggle('on', b.dataset.mode === $('#mode').value));
}
syncMenu();
for (const b of document.querySelectorAll('.pet-mode')) b.addEventListener('click', () => { $('#mode').value = b.dataset.mode; $('#mode').dispatchEvent(new Event('change')); });

// ---------- PET menu: the right-hand side shows the Navi (home), the modes or the settings ----------
const SAY = {
  folder: 'Build and equip your chip folders. Select renames one.', guide: 'How your current form plays: buster, charge and chips.', petcust: 'Pick your Navi, its colors, the PET colors and your Navi Mark.', library: 'Every chip in the data: Standard, Mega and Giga.',
  navicust: 'Install programs, and pick a Cross or a Soul.', status: "Check your Navi's HP, buster and programs.",
  mode: 'Choose a battle mode and its options.', com: 'COM is saved for VS mode. Coming later!', settings: 'ROMs, controls and app options.',
};
const WELCOME = 'Welcome to Project PET! Select a function.';
const say = t => renderGameText($('#navigator-text'), t);
let side = 'home'; // which window is open over the PET menu ('home' = none)
const WINS = ['mode', 'settings', 'guide'];
// Mode, Recommendations and Settings open as their own windows over the PET menu, like the PET Customizer (owner, 5 Dec 2026).
function showSide(name) {
  side = name === 'home' || side === name ? 'home' : name;
  for (const v of WINS) $('#win-' + v).hidden = v !== side;
  if (side === 'guide') showGuide();
  if (side === 'home') { say(WELCOME); showForm(); }
}
for (const b of document.querySelectorAll('.pet-item')) {
  const t = SAY[b.dataset.say];
  for (const ev of ['pointerenter', 'focus']) b.addEventListener(ev, () => { if (side === 'home') say(t); });
  b.addEventListener('pointerleave', () => { if (side === 'home') say(WELCOME); });
  b.addEventListener('click', () => { audio.unlock(); audio.play(b.getAttribute('aria-disabled') === 'true' ? UI_SOUND.refuse : UI_SOUND.menuSelect); });
}
for (const b of document.querySelectorAll('.win-exit')) b.addEventListener('click', () => { audio.play(UI_SOUND.menuBack); showSide('home'); });
addEventListener('keydown', e => { if (e.key === 'Escape' && side !== 'home') showSide('home'); });
$('#mode-btn').addEventListener('click', () => showSide('mode'));
$('#settings-btn').addEventListener('click', () => showSide('settings'));
// Reset PET (owner, 6 Dec 2026, app-made): karma to 500 and the dark max HP loss undone, after a confirm.
function showPetReset() { const o = loadPet(); $('#pet-reset-now').textContent = `Now: karma ${o.value} (${KARMA_LABEL[karmaBand(o.value)]}), max HP lost ${o.hpLost}.`; }
$('#settings-btn').addEventListener('click', showPetReset);
$('#pet-reset').addEventListener('click', () => { if (!confirm('Reset your PET? Karma returns to 500 and lost max HP comes back.')) return; resetPet(); showPetReset(); showForm(); if (world) { world.karma = loadKarma(); } });
$('#guide-btn').addEventListener('click', () => showSide('guide'));
$('#petcust-btn').addEventListener('click', () => openPetCust());
const petcust = setupPetCust({ $, root: $('#menu'), onSay: t => { $('#mark-note').textContent = t; }, onTheme: retintGameText });
function showGuide() { const st = naviStats(navi); $('#guide-body').innerHTML = guideHTML(st.formError ? null : st.cross, st); }
$('#com-btn').addEventListener('click', () => { if (side !== 'home') showSide('home'); say(SAY.com); });

// ---------- ROMs and sprites ----------
let registry, bank = null;
// Music and sound effects from the BN6 ROM (m4a, src/ui/audio.mjs). Song numbers: dism-exe/bn6f SoundOffsets.inc.
const audio = createAudio({ getRom: () => bank?.audio?.rom, getTable: () => bank?.audio?.table, getSource: g => bank?.audioBy?.[g] || null, prefs });
const SONG = { virus: 0x15, boss: 0x16, win: 0x19, lose: 0x1A };
const SFX = { buster: 0x6A, playerHit: 0x6B, enemyHit: 0x6D, delete: 0x6C, charging: 0x71, charged: 0x72, battleStart: 0x78 };
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => audio.unlock(), { once: false, passive: true }); // browsers start audio only from a tap or key
document.addEventListener('visibilitychange', () => audio.sleep(document.hidden)); // F115: quiet in the background, on from the same bar on return
function battleSounds(s, prev) {
  const p = s.player;
  for (const e of s.events) {
    if (e.type === 'hit') audio.play(SFX.enemyHit);          // applyDamageToPlayer_801ba12 / 0x801B21C: an enemy takes damage → 0x6D
    else if (e.type === 'playerHit') audio.play(SFX.playerHit); // MegaMan himself → 0x6B
    else if (e.type === 'delete') audio.play(SFX.delete);
    else if (e.type === 'chip' && CHIP_SOUND[e.name] != null) audio.play(CHIP_SOUND[e.name]); // the chip coming out
    else if (e.type === 'chip' && CHIP_SOUND5[e.name] != null) audio.play(CHIP_SOUND5[e.name], 'bn5'); // a BN5 chip, from the BN5 ROM
    else if (e.type === 'heal') audio.play(UI_SOUND.heal);
    else if (e.type === 'sound') audio.play(e.id, e.game); // a BN4 / BN5 / BN6 enemy's own sound at the frame its code plays it
    else if (e.type === 'win') audio.playMusic(SONG.win);
    else if (e.type === 'lose') audio.playMusic(SONG.lose);
    else if (e.type === 'waveClear' && e.wave > (prefs.survivalBest || 0)) { prefs.survivalBest = e.wave; s.best = e.wave; savePrefs(); showBest(); } // the best Survival score, kept on this phone
  }
  if (s.mode === 'survival' && s.phase === 'wave' && s.phaseT === 89) audio.playMusic(survivalBoss(s.wave + 1) ? SONG.boss : SONG.virus);
  if (p.state === 'buster' && p.stateT === 0) audio.play(SFX.buster); // family 0x11 → 0x6A
  const delay = 10, full = s.chargeTime ?? 60;
  if (prev.charge < delay && p.charge >= delay) audio.play(SFX.charging); // t4 0x9 (sub_80E0F5E): charging → 0x71
  if (prev.charge < full && p.charge >= full) audio.play(SFX.charged);    // charged → 0x72
  prev.charge = p.charge;
  // BN6 enemy sounds now come from the enemies' own code as 'sound' events (src/battle/viruses.mjs, navis.mjs)
}
const soundPrev = { charge: 0, ctr: null };
const registryReady = fetch('./data/registry.json').then(r => r.json()).then(r => (registry = r));

async function refreshRoms() {
  const rank = id => (i => i < 0 ? 99 : i)(SOURCE_ORDER.indexOf(id));
  const roms = (await listRoms().catch(() => [])).sort((a, b) => rank(a.id) - rank(b.id));
  const supported = Object.values((await registryReady).sprites).flatMap(s => Object.keys(s.sources));
  $('#roms').replaceChildren(...roms.map(r => {
    const li = document.createElement('li');
    li.textContent = `${r.title}${r.known ? '' : ' (unrecognised build — offsets may differ)'}${supported.includes(r.id) ? '' : ' — sprites not mapped yet'}`;
    return li;
  }));
  const sel = $('#sprite-source');
  const usable = roms.some(r => supported.includes(r.id));
  sel.replaceChildren(new Option('Placeholder shapes', ''), ...(usable ? [new Option('All imported ROMs', 'all')] : []));
  if (prefs.source && prefs.source !== 'all') { prefs.source = 'all'; savePrefs(); } // 0.31 and earlier stored one ROM id
  sel.value = usable && prefs.source !== '' ? 'all' : '';
  await loadBank();
}

async function loadBank() {
  bank = null;
  const id = $('#sprite-source').value;
  $('#navi-note').textContent = id ? 'Loading sprites…' : 'Placeholder art — import a BN6 ROM for original sprites.';
  if (id) {
    try {
      // Every imported ROM is a source; each sprite comes from the first ROM in SOURCE_ORDER that has it.
      const list = await listRoms().catch(() => []);
      const picked = pickSources(registry, list.map(r => r.id)), need = new Set([...Object.values(picked), ...Object.getOwnPropertyNames(picked).filter(k => k[0] === '$').map(k => picked[k]), ...Object.keys(registry.emotionsouls?.sources || {}), 'bn6g', 'bn6f'].filter(Boolean)); // every part's ROM, plus each version's own emotion faces (BN4 Blue Moon supplies no sprite but has its Souls' faces)
      const roms = {};
      for (const r of list) if (need.has(r.id)) { const o = await loadRom(r.id); if (o) roms[r.id] = new Uint8Array(o.bytes); }
      bank = buildBank(roms, registry); setTimeout(() => fillBgSelect(), 0);
      const names = Object.fromEntries(list.map(r => [r.id, r.title.replace('Battle Network ', 'BN')]));
      $('#navi-note').textContent = `Sprites decoded from ${SOURCE_ORDER.filter(id => bank.sources.includes(id)).map(id => names[id]).join(', ')}.`;
    } catch (err) {
      console.error(err);
      $('#navi-note').textContent = 'Could not decode sprites from the imported ROMs.';
    }
  }
  applyGameFont(bank);
  showForm();
}
// The main screen shows MegaMan in the form his Navi Customizer makes, and its name.
function showForm() {
  const st = naviStats(navi), f = st.cross ? FORMS.value[st.cross] : null, nn = navi.player === 'normal' && bank?.has?.('normalnavi'); // Normal Navi: its colour program (owner, 3 Dec 2026)
  const L = linkOf(navi.player);
  const KL = karmaLook(bank, L ? L.key : null, loadKarma(), st.formError ? null : st.cross); // karma's look (Evil: the DS colours)
  const LF = L && f && !st.formError ? linkFormOf(L.name, f.name) : null; // a form Bass may take: his menu picture and its name
  if (LF?.worn && formDrawn(f, bank)) preview($('#navi-preview').getContext('2d'), bank, 'megaman', f);
  else if (L) preview($('#navi-preview').getContext('2d'), bank, KL.key, null, KL.pal, L.cape);
  else if (nn) preview($('#navi-preview').getContext('2d'), bank, 'normalnavi', null, nnPalette(st.formError ? null : st.cross));
  else preview($('#navi-preview').getContext('2d'), bank, 'megaman', f && st.chaos && !st.formError ? { ...f, chaos: true } : f, f ? 0 : KL.pal);
  $('#navi-form').hidden = !!L && !LF; renderGameText($('#navi-form'), L ? (LF ? `Form: ${LF.title || formTitle(f.name)}` : '') : st.formError ? 'Form: ERROR' : navi.player === 'normal' ? `Form: ${st.cross ? NN_COLORS.value[st.cross]?.label : 'Wood'}` : `Form: ${f ? (st.chaos ? 'Chaos ' : '') + formTitle(f.name) : 'Normal'}`);
  const hp = megamanMaxHp(st); // the battle's own max HP (HubStyle's half and Silver BassCross's +20% included)
  renderGameText($('#pet-hp'), `${hp}/ ${hp}`);
  const k = loadKarma(); renderGameText($('#karma-text'), 'Karma'); $('#karma-fill').style.left = (k / 10) + '%'; // always shown (owner, 6 Dec 2026); the word only, the bar shows the value (owner, 8 Dec 2026)
  drawModel($('#navi-model').getContext('2d'), $('#navi-preview'));
  petcust?.suggest($('#navi-preview'), L ? L.name + '.EXE' : nn ? 'NormalNavi.EXE' : f && !st.formError ? formTitle(f.name) : 'MegaMan');
  if (side === 'guide') showGuide();
}
function drawModel(g, src, fit = false) { // the model box: every form at the same 2× scale (owner, 30 Nov 2026); a Navi too tall or wide is scaled down to fit (owner, 5 Dec 2026: ElecMan was cut off). fit: a Navi choice card shows the whole Navi (owner, 5 Dec 2026: HeatMan is bigger than most)
  const W = src.width, H = src.height, d = src.getContext('2d').getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = y; }
  const C = g.canvas; g.clearRect(0, 0, C.width, C.height); g.imageSmoothingEnabled = false;
  if (x1 < 0) return;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.min(fit ? 8 / 3 : 2, (C.width - 4) / w, (C.height - 4) / h); // a card: MegaMan's old size (2× on a 120-wide card), smaller only if the Navi would not fit
  const top = h * k <= C.height - 8 ? Math.round((C.height - h * k) / 2) : C.height - 4 - h * k;
  g.drawImage(src, x0, y0, w, h, Math.round((C.width - w * k) / 2), top, w * k, h * k);
}

$('#sprite-source').addEventListener('change', () => { prefs.source = $('#sprite-source').value; savePrefs(); loadBank(); });
$('#rom-input').addEventListener('change', async event => {
  const status = $('#rom-status');
  let added = 0, skipped = 0;
  for (const file of event.target.files) {
    status.textContent = `Reading ${file.name}…`;
    try {
      for (const rom of await extractRoms(new Uint8Array(await file.arrayBuffer()))) {
        const game = identify(rom);
        if (!game) { skipped++; continue; }
        const sha1 = await sha1Hex(rom);
        await saveRom({ id: game.id, code: game.code, title: game.title, sha1, known: sha1 === game.sha1, bytes: rom.buffer.slice(rom.byteOffset, rom.byteOffset + rom.byteLength) });
        added++;
        if (prefs.source === undefined || prefs.source === null) { prefs.source = 'all'; savePrefs(); }
      }
    } catch (err) { console.error(err); skipped++; }
  }
  status.textContent = `Imported ${added} ROM${added === 1 ? '' : 's'}${skipped ? `, skipped ${skipped} unrecognised file(s)` : ''}.`;
  event.target.value = '';
  refreshRoms();
});
// TEMP dev splash: hold at least 1.5 s, close once ROM sprites are ready (tap to skip).
const splashShown = performance.now();
function closeSplash() {
  const el = $('#splash');
  if (!el || el.classList.contains('done')) return;
  el.classList.add('done');
  setTimeout(() => el.remove(), 400);
}
$('#splash').addEventListener('click', closeSplash);
refreshRoms().catch(console.error).finally(() => {
  $('#splash-note').textContent = 'Ready';
  setTimeout(closeSplash, Math.max(0, 1500 - (performance.now() - splashShown)));
});

// ---------- battle loop ----------
let state = null, last = 0, acc = 0, raf = 0;
const held = new Set(), pressed = new Set();
const screen = $('#screen').getContext('2d'); screen.imageSmoothingEnabled = false; // pixel art: never smoothed (F6)

function start() {
  const mode = $('#mode').value;
  const enemies = mode === 'navi' ? naviBattle($('#cpu-navi').value, +$('#cpu-variant').value)
    : formation($('#family').value, +$('#variant').value, +$('#count').value);
  state = createBattle({ mode: mode === 'navi' ? 'virus' : mode, enemies, field: $('#field').value, seed: (Date.now() & 0x7fffffff), intro: true, folder: equippedFolder(folders), regular: regularThatFits(folders), tag: equippedTag(folders), navi: naviStats(navi) });
  $('#menu').hidden = true; $('#battle').hidden = false;
  setKarma(state, loadKarma(), loadPet().chips, loadPet().combos); state.bgIndex = bgChoice(); state.best = prefs.survivalBest || 0; // Survival's boss waves switch to the boss song (battleSounds)
  audio.unlock(); audio.playMusic(mode === 'navi' ? SONG.boss : SONG.virus); audio.play(SFX.battleStart); soundPrev.charge = 0; soundPrev.ctr = null;
  showCustom();
  last = performance.now(); acc = 0;
  cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}
// ---------- chip folder (CHIP FOLDER / FOLDER EDIT from the BN6 ROM) ----------
const folders = loadFolders(DEFAULT_FOLDER);
// ---------- Navi Customizer (NAVICUSTOMIZER from the BN6 ROM) ----------
const navi = loadNaviCust(); if (installRequired(navi) !== null) saveNaviCust(navi); // a Link Navi's own programs (owner, 5 Dec 2026)
// Your Navi (Mode → BATTLE): MegaMan, or Normal Navi with its colour programs instead of the forms (owner, 3 Dec 2026); kept with the Navi Customizer's save.
// The PET Customizer: its own window over the PET menu (owner, 3 Dec 2026) — NAVI (Your Navi: MegaMan or Normal Navi, and
// Normal Navi's colours), COLORS (the PET's colour scheme), MARK (the Navi Mark).
const linkOf = p => LINK_NAVIS.value.find(L => L.name === p) || null; // a BN6 Link Navi as Your Navi (owner, 5 Dec 2026)
function setPlayer(p) { navi.player = p === 'normal' || linkOf(p) ? p : 'megaman'; installRequired(navi); saveNaviCust(navi); showForm(); drawChoices(); }
for (const b of document.querySelectorAll('.pet-choice')) b.addEventListener('click', () => { audio.play(UI_SOUND.menuSelect); setPlayer(b.dataset.navi); });
function drawChoices(cardsOnly = false) {
  const nn = navi.player === 'normal', st = naviStats(navi), f = !nn && st.cross && !st.formError ? FORMS.value[st.cross] : null;
  for (const b of document.querySelectorAll('.pet-choice')) {
    b.classList.toggle('on', b.dataset.navi === (navi.player || 'megaman')); b.setAttribute('aria-pressed', b.classList.contains('on'));
    const off = document.createElement('canvas'); off.width = off.height = 112; const g = b.querySelector('canvas').getContext('2d');
    if (!bank) { g.clearRect(0, 0, g.canvas.width, g.canvas.height); continue; }
    if (b.dataset.navi === 'normal') { if (bank.has?.('normalnavi')) preview(off.getContext('2d'), bank, 'normalnavi', null, nnPalette(nn && !st.formError ? st.cross : null)); }
    else if (linkOf(b.dataset.navi)) { const k = linkOf(b.dataset.navi).key; const lf = b.dataset.navi === navi.player && st.cross && !st.formError ? FORMS.value[st.cross] : null;
      if (lf && linkFormOf(navi.player, st.cross)?.worn && formDrawn(lf, bank)) { preview(off.getContext('2d'), bank, 'megaman', lf); drawModel(g, off, true); continue; }
      const hub = b.dataset.navi === navi.player && st.cross === 'HubStyle' && !st.formError ? karmaLook(bank, k, undefined, 'HubStyle').pal : 0; preview(off.getContext('2d'), bank, bank.has?.('link:' + k) ? 'link:' + k : k, null, hub, linkOf(b.dataset.navi).cape); }
    else preview(off.getContext('2d'), bank, 'megaman', f && st.chaos ? { ...f, chaos: true } : f);
    drawModel(g, off, true);
  }
  if (cardsOnly) return;
  $('#nn-colors-box').hidden = !nn; $('#nn-sheet-box').hidden = !nn;
  if (nn) { nnEditor(); refreshNNSheet(); }
}
function petTab(name) {
  for (const b of document.querySelectorAll('.pet-tabs button')) b.classList.toggle('on', b.dataset.tab === name);
  for (const t of ['navi', 'theme', 'mark']) $('#tab-' + t).hidden = t !== name;
  $('.pet-win-body').scrollTop = 0;
}
for (const b of document.querySelectorAll('.pet-tabs button')) b.addEventListener('click', () => { audio.play(UI_SOUND.menuCursor); petTab(b.dataset.tab); });
function openPetCust() { if (side !== 'home') showSide('home'); petTab('navi'); drawChoices(); $('#petcust').hidden = false; }
function closePetCust() { $('#petcust').hidden = true; showForm(); say(WELCOME); }
$('#petcust-exit').addEventListener('click', () => { audio.play(UI_SOUND.menuBack); closePetCust(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#petcust').hidden) closePetCust(); });
// The net's look of Your Navi: Normal Navi in its colour program's colours (src/ui/nncolors.mjs), else MegaMan.
function syncNaviLook() { if (!world) return; const st = naviStats(navi), c = nnColorsOf(st.formError ? null : st.cross); world.playerNavi = navi.player; world.link = linkOf(navi.player); world.karma = loadKarma(); world.nnSwap = nnSwapOW(c.main, c.accent);
  world.nnSheet = nnPlayerSheet(bank?.overworld, world.nnSwap); }
// Normal Navi's net sprite sheet (src/ui/nnsheet.mjs): the views BN4 lacks, from a PNG kept on the phone.
let nnCells = null;
const sheetNote = t => { $('#nn-sheet-note').textContent = t; };
async function refreshNNSheet() {
  const url = loadNNSheet(), g = $('#nn-sheet-view').getContext('2d'); g.clearRect(0, 0, g.canvas.width, g.canvas.height); g.imageSmoothingEnabled = false;
  if (!url) { nnCells = null; setNNCells(null); sheetNote('No sheet: front and side use the nearest diagonal.'); syncNaviLook(); return; }
  try { nnCells = await readSheet(url); setNNCells(nnCells); const i = new Image(); i.onload = () => { g.canvas.height = Math.round(g.canvas.width * i.height / i.width); g.imageSmoothingEnabled = false; g.drawImage(i, 0, 0, g.canvas.width, g.canvas.height); }; i.src = url;
    const n = nnCells.flat().filter(Boolean).length; sheetNote(`Sheet loaded: ${n} frame${n === 1 ? '' : 's'}.`); }
  catch (e) { nnCells = null; setNNCells(null); sheetNote(e.message); }
  syncNaviLook();
}
const cellOf = f => { const { cw, ch, ax, ay } = SHEET, d = new ImageData(cw, ch); for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) { const X = ax - f.originX + x, Y = ay - f.originY + y; if (X < 0 || Y < 0 || X >= cw || Y >= ch) continue; const a = (y * f.width + x) * 4, b = (Y * cw + X) * 4; for (let c = 0; c < 4; c++) d.data[b + c] = f.rgba[a + c]; } return d; };
$('#nn-sheet-draft').addEventListener('click', async () => {
  const npc = bank?.overworld?.nets?.bn4?.npcSprite; if (!npc) { sheetNote('Import a BN4 ROM to make the draft.'); return; }
  if (loadNNSheet() && !confirm('Replace your sheet with a new draft?')) return;
  try { saveNNSheet(makeDraft(cellOf(npc.raw(NN_OW_SPRITE, 2)[0]), npc.raw(NN_OW_SPRITE, 9).map(cellOf))); } catch { sheetNote('Could not make the draft.'); return; }
  await refreshNNSheet();
});
$('#nn-sheet-load').addEventListener('change', async e => {
  const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
  const url = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(file); });
  try { await readSheet(url); } catch (err) { sheetNote(err.message); return; }
  if (!saveNNSheet(url)) { sheetNote('The sheet is too big to keep on this phone.'); return; }
  await refreshNNSheet();
});
$('#nn-sheet-save').addEventListener('click', () => { const url = loadNNSheet(); if (!url) { sheetNote('No sheet yet: make a draft or load one.'); return; } const a = document.createElement('a'); a.href = url; a.download = 'normalnavi-net-sheet.png'; a.click(); });
$('#nn-sheet-clear').addEventListener('click', () => { if (loadNNSheet() && confirm('Remove the sheet from this phone?')) { saveNNSheet(null); refreshNNSheet(); } });
setTimeout(refreshNNSheet, 0); // a saved sheet is read once at start (the net uses it from the first jack-in)
// Normal Navi's colour editor (PET Customizer): a body and a trim colour for each colour program, with its look beside them.
function nnEditor() {
  const box = $('#nn-colors'); if (!box) return; box.textContent = '';
  const saved = loadNNColors();
  for (const [name, C] of Object.entries(NN_COLORS.value)) {
    const row = document.createElement('div'); row.className = 'nn-row';
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; cv.className = 'nn-look';
    const cur = nnColorsOf(name, saved), pick = (k, label) => { const l = document.createElement('label'); l.textContent = label + ' '; const i = document.createElement('input'); i.type = 'color'; i.value = cur[k];
      i.addEventListener('input', () => { const all = loadNNColors(); all[name] = { ...nnColorsOf(name, all), [k]: i.value }; saveNNColors(all); draw(); showForm(); drawChoices(true); }); l.append(i); return l; };
    const reset = document.createElement('button'); reset.type = 'button'; reset.textContent = 'Reset';
    reset.addEventListener('click', () => { const all = loadNNColors(); delete all[name]; saveNNColors(all); nnEditor(); showForm(); drawChoices(true); });
    const title = document.createElement('b'); title.textContent = C.label + (C.element ? '' : ' (no element)');
    const draw = () => bank?.has?.('normalnavi') ? preview(cv.getContext('2d'), bank, 'normalnavi', null, nnPalette(name)) : null;
    row.append(cv, title, pick('main', 'Body'), pick('accent', 'Trim'), reset); box.append(row); draw();
  }
}
// The menu screens (chip folder, Navi Customizer) share the battle canvas and the pad.
let folderOpen = false, screenUI = null;
// The Regular only counts if it still fits the Regular memory (RegUP parts can be removed).
const regularThatFits = f => { const i = equippedRegular(f), c = equippedFolder(f)[i]; return i != null && c && (CHIP_DATA[c[0]]?.mb ?? 99) <= naviStats(navi).reg ? i : null; };
const folderUI = createFolderUI({ getBank: () => bank, folders, onExit: () => leaveScreen(), limits: () => naviStats(navi), player: () => navi.player || 'megaman', rename: askName, owned: () => storyOn ? story?.state.S?.inventory.chips || null : null }); // Story Mode: owned chips only
// Renaming a folder (app addition): up to 8 letters, digits, spaces, dots and dashes — the battle text font has these.
let renameDone = null;
let renameMax = 8;
function askName(current, done, { title = 'RENAME FOLDER', max = 8 } = {}) {
  renameDone = done; renameMax = max; held.clear(); pressed.clear(); renderGameText($('#rename .pet-boxhead'), title); $('#rename-input').maxLength = max;
  $('#rename-input').value = current; $('#rename').hidden = false;
  setTimeout(() => { $('#rename-input').focus(); $('#rename-input').select(); }, 30);
}
const closeRename = () => { $('#rename').hidden = true; renameDone = null; $('#rename-input').blur(); };
$('#rename form').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('#rename-input').value.replace(/[^A-Za-z0-9 .\-]/g, '').replace(/\s+/g, ' ').trim().slice(0, renameMax);
  if (name && renameDone) renameDone(name);
  closeRename();
});
$('#rename-cancel').addEventListener('click', closeRename);
const naviUI = createNaviCustUI({ getBank: () => bank, navi, onExit: () => leaveScreen(), owned: () => storyOn ? story?.state.S?.inventory.programs || null : null }); // Story Mode: owned programs only
const libraryUI = createLibraryUI({ getBank: () => bank, onExit: () => leaveScreen(), known: () => storyOn && story?.state.S ? libraryKnown(story.state.S) : null }); // Story Mode: the slot's own Library
let statusGuest = null; // F143: a temporary story Navi in control: STATUS shows it (its build, HP and portrait), not the player's own
const statusUI = createStatusUI({ getBank: () => bank, navi, stats: () => naviStats(navi), guest: () => storyOn && statusGuest ? { ...guestBuild(statusGuest), hp: statusGuest.hp || 100, name: statusGuest.name } : null, onExit: () => leaveScreen() });
const menuButtons = on => {}; // F100: Select and Start are always on the row (they used to appear only on PET screens)
function openScreen(ui) {
  folderOpen = true; screenUI = ui; state = null; menuButtons(true); ui.refresh?.();
  $('#menu').hidden = true; $('#battle').hidden = false; $('#custom').hidden = true;
  cancelAnimationFrame(raf); raf = requestAnimationFrame(folderFrame);
}
const openFolder = () => openScreen(folderUI);
// Holding a D-pad direction on a menu screen repeats it: after 18 frames, then every 5 (app timing; works for the
// on-screen pad and the keyboard alike).
const REPEAT = { delay: 18, every: 5 }, holdT = {};
function folderFrame() {
  padTilt(false);
  if (!$('#rename').hidden) { pressed.clear(); screenUI.draw(screen); raf = requestAnimationFrame(folderFrame); return; } // typing a folder name
  for (const k of ['up', 'down', 'left', 'right']) {
    if (!held.has(k) || pressed.has(k)) { holdT[k] = 0; continue; }
    holdT[k] = (holdT[k] || 0) + 1;
    if (holdT[k] >= REPEAT.delay && (holdT[k] - REPEAT.delay) % REPEAT.every === 0) pressed.add(k);
  }
  for (const k of ['up', 'down', 'left', 'right', 'a', 'b', 'l', 'r', 'select', 'start']) if (pressed.has(k)) { screenUI.input(k, held); audio.play(['up', 'down', 'left', 'right'].includes(k) ? UI_SOUND.menuCursor : k === 'a' ? UI_SOUND.menuSelect : k === 'b' ? UI_SOUND.menuBack : null); }
  pressed.clear();
  if (!folderOpen) return; // the screen was left (back to the cyberworld)
  screenUI.draw(screen);
  raf = requestAnimationFrame(folderFrame);
}
$('#folder-btn').addEventListener('click', openFolder);
$('#navicust-btn').addEventListener('click', () => openScreen(naviUI));
$('#library-btn').addEventListener('click', () => { libraryUI.open?.(); openScreen(libraryUI); });
$('#status-btn').addEventListener('click', () => openScreen(statusUI));
$('#screen').addEventListener('click', ev => {
  if (world?.pet && !folderOpen) { const r = $('#screen').getBoundingClientRect(); if (petTap(world.pet, (ev.clientX - r.left) * 240 / r.width, (ev.clientY - r.top) * 160 / r.height) === 'a') pressed.add('a'); return; }
  if (!folderOpen || leaving) return;
  const r = $('#screen').getBoundingClientRect();
  screenUI.tap((ev.clientX - r.left) * 240 / r.width, (ev.clientY - r.top) * 160 / r.height);
});
// A screen opened from the cyberworld's PET menu goes back to the PET menu; from the home menu, back home.
let screenDone = null; // a story event waiting for a PET screen to close
function leaveScreen() {
  if (storyOn) { const f = screenDone; screenDone = null; f?.(); folderOpen = false; menuButtons(false); /* F71: Start stays on the Story field's L / Menu / Start / R row (menuButtons hid it after every PET screen) */ showForm(); held.clear(); pressed.clear(); last = performance.now(); acc = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(storyFrame); return; } // back to Story Mode's field
  if (!world) return quit();
  folderOpen = false; menuButtons(false);
  showForm(); syncNaviLook(); world.maxHp = createBattle({ navi: naviStats(navi) }).player.maxHp; world.hp = Math.min(world.hp ?? world.maxHp, world.maxHp); // the Navi Customizer may change max HP
  held.clear(); pressed.clear(); last = performance.now(); acc = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(worldFrame);
}
// Karma (src/battle/karma.mjs): one value for the PET, saved on the phone; set on each battle, updated when it ends.
function settleKarma(s) { if (!s || s.karmaDone) return; s.karmaDone = true; const o = settleDark(loadPet(), { darkChip: !!s.darkChip, darkSoul: !!s.darkSoul }); for (const [n, c] of Object.entries(s.usedChips || {})) o.chips[n] = (o.chips[n] || 0) + c; closeCombo(s); o.combos = mergeCombos(o.combos, s.combos || []); savePet(o); }
function quit() {
  if (world && !storyOn) { const s = loadWorld(); if (s) { try { localStorage.setItem('pet.cyberworld', JSON.stringify({ ...s, hp: null })); } catch { /* full: the save stays as it was */ } } } // F120: leaving the Cyberspace is a jack-out: the saved Navi is whole at the next jack-in (his place and everything else stay as last saved)
  leaving = null; screenDone = null;
  if (storyOn) { storyOn = false; story?.close(); useProfile(null); } // F137: the session's running state goes with it; leaving Story Mode (unsaved progress since the last save is dropped)
  padTilt(false);
  folderOpen = false; menuButtons(false); world = null;
  cancelAnimationFrame(raf); state = null; audio.stopMusic();
  $('#battle').hidden = true; $('#menu').hidden = false; $('#custom').hidden = true;
  showForm(); // the Navi Customizer may have changed the form
}
$('#start').addEventListener('click', start);
// ---------- Cyberworld (JACK IN) ----------
let world = null;
function jackIn() {
  if (!bank?.overworld) { alert('Import a BN6 ROM (Gregar or Falzar) to jack in to the cyberworld.'); return; }
  const ow = bank.overworld;
  let saved = loadWorld(); // progress saved on the phone (PET menu → Save)
  if (saved && !(ow.nets[saved.game || 'bn6']?.map(saved.group, saved.map))) saved = null;
  let at = saved ? { game: saved.game || 'bn6', group: saved.group, map: saved.map, x: saved.x, y: saved.y, z: saved.z, dir: saved.dir ?? 4 } : { ...NET_START };
  const LH = saved?.login && (saved.homes || []).includes(saved.login) && HOMES.find(h => h.id === saved.login); // the homepage set as the login point
  if (LH) { const P = parseKey(LH.home.toUpperCase().replace(/^BN/, 'bn')), E = homeExit(ow, P.game, P.group, P.map); if (E) at = { ...P, x: E.x, y: E.y, z: E.z, dir: 4 }; }
  world = createWorld(ow, at); world.bank = bank; syncNaviLook(); // (the bank: for the message font); Your Navi set before arrive() places the net's Navis
  world.taken = new Set(saved?.taken || []); world.sub = createSubChips(saved?.sub); world.zenny = saved?.zenny | 0; world.beaten = new Set(saved?.beaten || []); world.homes = new Set(saved?.homes || []); world.login = saved?.login || null; world.walls = saved?.walls || {}; world.names = saved?.names || {}; // SubChips carried, Zenny and the boss Navis beaten (saved)
  arrive(world, ow, at); // the map's links, gateways, pads, mystery data, encounter pool, belts
  if (!world.map.walkable(world.x, world.y, world.z)) arrive(world, ow, { ...NET_START });
  world.maxHp = createBattle({ navi: naviStats(navi) }).player.maxHp; world.hp = Math.min(saved?.hp ?? world.maxHp, world.maxHp); // HP carries between battles (owner)
  audio.unlock(); worldMusic();
  $('#menu').hidden = true; $('#battle').hidden = false; $('#custom').hidden = true;
  audio.unlock(); held.clear(); pressed.clear();
  last = performance.now(); acc = 0;
  cancelAnimationFrame(raf); raf = requestAnimationFrame(worldFrame);
}
// A random encounter: the game's formation on the game's panels; MegaMan keeps the HP he had (owner: HP carries over).
function worldBattle() {
  const E = world.battle; world.battle = null;
  state = createBattle({ mode: E.navi ? 'navi' : 'virus', enemies: E.navi ? naviBattle(E.navi, E.variant) : E.enemies.map(([f, v, x, y]) => [f, v, x - 1, y - 1]), field: 'normal', seed: (Date.now() & 0x7fffffff), intro: true, folder: equippedFolder(folders), regular: regularThatFits(folders), tag: equippedTag(folders), navi: naviStats(navi) }); // a boss Navi (his model or his ghost) or a virus formation
  state.ghost = !!E.ghost;  state.worldNavi = E.navi ? E : null; setKarma(state, loadKarma(), loadPet().chips, loadPet().combos);
  if (!E.navi) placeEncounterObjects(state, E.objects); // the encounter's rocks and cubes
  if (world.hp != null) state.player.hp = Math.max(1, Math.min(state.player.maxHp, world.hp));
  state.world = true; state.bgIndex = bgChoice(); held.clear(); pressed.clear();
  audio.playMusic(E.navi ? SONG.boss : SONG.virus); audio.play(SFX.battleStart); soundPrev.charge = 0; soundPrev.ctr = null;
  showCustom(); last = performance.now(); acc = 0;
  cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}
// The reward screen after a net battle: BN6's own RESULT window (src/rom/result.mjs) with the delete time,
// busting level (S at 11) and GET DATA: Zenny, HP recovery or both, one after the other, each with the
// game's picture and its tile-by-tile reveal (sub_802C044; sound 0x7E every 4 tiles, 0x95 Zenny, 0x8A HP).
// Which reward(s) and the amounts are app rules (src/battle/busting.mjs); the game gives one data item.
function netResult(s) {
  const lv = bustingLevel(s.tally, !!s.worldNavi), hp = s.enemies.filter(e => e.owner !== 'player' && e.kind !== 'coil').reduce((a, e) => a + (e.maxHp || 0), 0);
  const R = netReward(lv, hp, s.player.maxHp), miss = s.player.maxHp - s.player.hp, heal = Math.min(R.heal, miss);
  const roll = miss > 0 ? Math.floor(Math.random() * 3) : 0; // hurt: Zenny, HP or both (owner, 8 Dec 2026)
  const items = [];
  if (roll !== 1) items.push({ kind: 'zenny', n: R.zenny });
  if (roll !== 0) items.push({ kind: heal >= miss ? 'hpMax' : 'hp', n: heal });
  const order = Array.from({ length: 42 }, (_, i) => i);
  for (let i = 41; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return { lv, frames: s.tally?.t ?? 0, time: deleteTime(s.tally?.t ?? 0), items, i: 0, shown: 0, t: 0, order };
}
// Survival (owner, 14 Dec 2026): after each boss Navi the same RESULT window, with only the HP item: the busting level's HP
// back (netReward: 3% of max HP a level) instead of a flat heal. No Zenny — Survival has none.
function survivalResult(s) {
  const lv = s.reward.lv, miss = s.player.maxHp - s.player.hp, heal = Math.min(netReward(lv, 0, s.player.maxHp).heal, miss);
  const order = Array.from({ length: 42 }, (_, i) => i);
  for (let i = 41; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return { lv, frames: s.reward.frames, time: deleteTime(s.reward.frames), items: [{ kind: heal >= miss ? 'hpMax' : 'hp', n: heal }], i: 0, shown: 0, t: 0, order };
}
// Story Mode (Checkpoint E2): the same RESULT window. The busting level, MegaMan's HP and the enemies go to the story
// runtime, which picks the rewards (campaign guarantees, then the enemies' own drop tables: src/story/economy.mjs); every
// item is shown one after another — a chip with its picture, name, code and NEW / NEW CODE, Zenny, HP, SubChips, programs
// and items as text — and given only when the screen closes (storyBattleEnd → the runtime), so nothing is given twice.
function storyResult(s) {
  const lv = bustingLevel(s.tally, s.story.navi), raw = s.story.rewards({ level: lv, hp: s.player.hp, maxHp: s.player.maxHp });
  let miss = s.player.maxHp - s.player.hp;
  const items = raw.items.map(it => {
    if (it.kind === 'chip') return { kind: 'chip', id: CHIP_DATA[it.name]?.id, txt: `${it.name} ${it.code}`, tag: it.newChip ? 'NEW' : it.newCode ? 'NEW CODE' : null, n: it.n || 1 };
    if (it.kind === 'zenny') return { kind: 'zenny', n: it.n };
    if (it.kind === 'hp') { const h = Math.min(it.n, miss); miss -= h; return { kind: miss <= 0 ? 'hpMax' : 'hp', n: h }; }
    return { kind: 'text', txt: it.kind === 'subchip' ? `SubChip ${it.name}` : it.kind === 'program' ? `Program ${it.key}` : `${it.id}`, n: it.n || 1 };
  });
  const order = Array.from({ length: 42 }, (_, i) => i);
  for (let i = 41; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return { lv, frames: s.tally?.t ?? 0, time: deleteTime(s.tally?.t ?? 0), items, i: 0, shown: 0, t: 0, order, story: true, raw, screen: raw.screen !== false };
}
function resultTick(R) { // true when the last reward has been taken
  R.t++;
  if (R.t < 20) return false;
  if (!R.items.length) { if (R.t > 40 && (taps.has('a') || taps.has('b'))) { taps.clear(); return true; } return false; } // nothing to give: the window alone
  if (R.shown < 42) { R.shown++; if (R.shown % 4 === 0) audio.play(0x7E); if (R.shown === 42) give(R); return false; }
  if (R.t > R.ready + 20 && (taps.has('a') || taps.has('b'))) { taps.clear(); if (++R.i >= R.items.length) return true; R.shown = 0; for (let i = 41; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [R.order[i], R.order[j]] = [R.order[j], R.order[i]]; } }
  return false;
}
function give(R) { // the reward lands as its picture finishes
  const it = R.items[R.i]; R.ready = R.t; taps.clear();
  if (R.story) { audio.play(it.kind === 'hp' || it.kind === 'hpMax' ? 0x8A : 0x95); return; } // Story: the runtime gives it with the result
  if (it.kind === 'zenny') { world.zenny = Math.min(999999, (world.zenny | 0) + it.n); audio.play(0x95); }
  else { state.player.hp = Math.min(state.player.maxHp, state.player.hp + it.n); audio.play(0x8A); }
}
function drawResult(g, R) {
  const B = bank.result, it = R.items[R.i];
  if (!B) { // no BN6 imported: plain window
    g.fillStyle = 'rgba(8,16,48,0.92)'; g.fillRect(32, 28, 176, 104);
    worldText(g, bank, 'RESULT', 40, 32); worldText(g, bank, 'Delete time ' + R.time, 40, 52); worldText(g, bank, 'Busting Lv. ' + (R.lv >= S_RANK ? 'S' : R.lv), 40, 68);
    if (it && R.shown >= 42) worldText(g, bank, (it.tag ? it.tag + ' ' : '') + (it.kind === 'zenny' ? it.n + 'z' : it.kind === 'hpMax' ? 'HP MAX' : it.kind === 'hp' ? 'HP+ ' + it.n : it.txt), 40, 96);
    return;
  }
  const L = B.layout, ox = 24, oy = 8;
  g.drawImage(B.window, ox, oy);
  const f = R.frames, cs = Math.floor((f % 60) * 100 / 60), sec = Math.floor(f / 60) % 60, min = Math.min(9, Math.floor(f / 3600));
  [min, sec / 10 | 0, sec % 10, cs / 10 | 0, cs % 10].forEach((d, k) => g.drawImage(B.digits[d], ox + L.time[k][0] * 8, oy + L.time[k][1] * 8));
  const [lx, ly] = L.lv;
  if (R.lv >= S_RANK) g.drawImage(B.S, ox + lx * 8, oy + ly * 8);
  else String(R.lv).split('').reverse().forEach((d, k) => g.drawImage(B.digits[+d], ox + (lx - k) * 8, oy + ly * 8));
  if (!it) return;
  const pic = it.kind === 'chip' ? bank.chips?.picture?.(it.id) : B.pictures[it.kind], [px, py] = L.picture; // a chip: its own picture (56 × 48, the same 7 × 6 tiles)
  if (pic) for (let k = 0; k < R.shown; k++) { const n = R.order[k], sx = (n % 7) * 8, sy = (n / 7 | 0) * 8; g.drawImage(pic, sx, sy, 8, 8, ox + px * 8 + sx, oy + py * 8 + sy, 8, 8); }
  if (R.shown >= 42) {
    if (it.tag) { const tx = ox + px * 8, ty = oy + py * 8 - 10; g.fillStyle = it.tag === 'NEW' ? '#e83828' : '#2878e8'; const tw = it.tag.length * 6 + 6; g.fillRect(tx, ty, tw, 10); worldText(g, bank, it.tag, tx + 3, ty, '#fff'); } // app-made NEW / NEW CODE
    // F76: no 1/2 · 2/2 counter; each fresh A shows the next reward, A on the last closes the window
    // right-aligned, centred top to bottom in the GET DATA box (its dark inside: window x 14–97, y 96–111, measured)
    const txt = it.kind === 'zenny' ? it.n + 'z' : it.kind === 'hpMax' ? 'HP MAX' : it.kind === 'hp' ? 'HP+ ' + it.n : it.txt + (it.n > 1 ? ` ×${it.n}` : ''), T = bank.menus?.status?.text?.('bold', txt);
    const tw = T ? T.width : txt.length * 6, th = T ? T.height : 8;
    if (T) g.drawImage(T, ox + 97 - 3 - tw, oy + 96 + Math.round((16 - th) / 2)); else worldText(g, bank, txt, ox + 94 - tw, oy + 100);
  }
}
function backToWorld(won) {
  if (!won) { state = null; audio.stopMusic(); quit(); return; } // deleted: jacked out (the next JACK IN starts fresh)
  world.hp = state.player.hp; world.karma = loadKarma(); const N = state.worldNavi; state = null; audio.stopMusic(); worldMusic();
  if (N?.model) { world.beaten.add(N.model); placeNavis(world, bank.overworld); } // the model is gone; its ghost now roams this map
  $('#custom').hidden = true; held.clear(); pressed.clear();
  last = performance.now(); acc = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(worldFrame);
}
function worldMusic() { const s = world.net?.song?.(world.group, world.mapNo); audio.playMusic(s ?? 0x13, s != null ? world.game || 'bn6' : 'bn6'); } // the area's song from its own game's map music table (BN6 SONG_NETWORK 0x13 if the table has none)
// Net D-pad "Along the grid" (Settings): on the net the pad turns 45° so its buttons point along the floor's diagonals;
// menus, messages and shops keep it straight (owner, 5 Dec 2026).
// Only while the net itself is running: a battle started from the net keeps its normal pad (owner, 5 Dec 2026).
let netTilt = false;
const taps = new Set(); // presses the battle loop doesn't clear (inputForTick empties `pressed` every tick)
const padTilt = on => { netTilt = !!on; document.body.classList.toggle('pad-tilt', netTilt); };
function worldFrame(now) {
  if (!world) return;
  world.tilt = !!prefs.padTilt; padTilt(world.tilt && !world.pet && !world.msg && !world.shop);
  acc = Math.min(acc + now - last, 250); last = now;
  while (acc >= FRAME_MS) {
    acc -= FRAME_MS;
    if (world.pet) { // the START PET menu: the world waits
      if (petFade(world.pet)) { world.pet = null; held.clear(); pressed.clear(); continue; }
      if (world.pet.closing) { pressed.clear(); continue; }
      if (world.pet.fill) { petFill(world.pet, world, world.maxHp); if (pressed.has('a') || pressed.has('b')) petInput(world.pet, 'b'); pressed.clear(); continue; } // MiniEnrg / FullEnrg filling HP
      for (const k of ['up', 'down', 'left', 'right', 'a', 'b', 'start']) if (pressed.has(k)) {
        audio.play(k === 'a' ? UI_SOUND.menuSelect : k === 'b' || k === 'start' ? UI_SOUND.menuBack : UI_SOUND.menuCursor);
        const act = petInput(world.pet, k, { w: world, T: bank.overworld.subchips, maxHp: world.maxHp });
        if (act === 'close') { world.pet.closing = true; held.clear(); break; }
        if (act === 'save') { saveWorld(world); world.pet.msg = 'Saved to this phone.'; }
        else if (act) { pressed.clear(); return petOpen(act); }
      }
      pressed.clear(); continue;
    }
    if (world.fade) { // a warp: to black, move, back (app timing)
      const f = world.fade; f.t++; pressed.clear();
      if (f.t === WARP_FADE) { const song = world.game + ':' + world.net?.song?.(world.group, world.mapNo); arrive(world, bank.overworld, f.dest); const now = world.game + ':' + world.net?.song?.(world.group, world.mapNo); if (now !== song) worldMusic(); }
      if (f.t >= 2 * WARP_FADE) world.fade = null;
      continue;
    }
    if (world.warp) { const d = warpDest(world, bank.overworld, world.warp); world.warp = 0; if (d) { world.fade = { t: 0, dest: d }; audio.play(UI_SOUND.menuSelect); continue; } }
    if (world.choice && !world.msg) { // a list (a homepage's sign): the world waits
      for (const k of ['up', 'down', 'a', 'b']) if (pressed.has(k)) { audio.play(k === 'a' ? UI_SOUND.menuSelect : k === 'b' ? UI_SOUND.menuBack : UI_SOUND.menuCursor); choiceInput(world, k); }
      pressed.clear(); continue;
    }
    if (world.msg) { // reading a message: the world waits
      for (const k of ['a', 'b', 'left', 'right']) if (pressed.has(k)) { if (k === 'a' || k === 'b') audio.play(UI_SOUND.menuSelect); msgInput(world, k); }
      pressed.clear(); if (!world.msg && world.battle) return worldBattle(); continue;
    }
    if (world.shop) { stepShop(world); if (!world.shop) { pressed.clear(); continue; } for (const k of ['up', 'down', 'left', 'right', 'a', 'b', 'r']) if (pressed.has(k)) { audio.play(k === 'a' ? UI_SOUND.menuSelect : k === 'b' ? UI_SOUND.menuBack : UI_SOUND.menuCursor); shopInput(world, k); } pressed.clear(); continue; } // at a net merchant: the world waits
    if (pressed.has('a')) { const n = naviAt(world); if (n && PLAYABLE_NAVIS.includes(n.navi)) { pressed.clear(); world.battle = { navi: n.navi, variant: 0, model: n.navi }; return worldBattle(); } } // a boss Navi's model: his base version
    if (pressed.has('a')) { const m = merchantAt(world); if (m && openShop(world, bank.overworld, m)) { pressed.clear(); audio.play(UI_SOUND.menuSelect); continue; } }
    if (pressed.has('a')) { const n = npcAt(world); if (n && talkTo(world, bank.overworld, n)) { pressed.clear(); continue; } } // a net NPC: its line
    if (pressed.has('a') && readSign(world, bank.overworld)) { pressed.clear(); continue; } // a sign ahead: its text
    if (pressed.has('a') && world.home && signNear(world)) { signMenu(world, bank.overworld, HOMES.find(h => h.id === world.home), BG_NAMES, () => saveWorld(world), (cur, done) => askName(cur, done, { title: 'NAME THIS HOMEPAGE', max: 14 })); pressed.clear(); continue; } // the homepage's sign
    if (pressed.has('a')) { const b = blockAt(world); if (b) { offerHome(world, b, h => { saveWorld(world); const t = world.t; arrive(world, bank.overworld, { game: world.game, group: world.group, map: world.mapNo, x: world.x, y: world.y, z: world.z, dir: world.dir }); world.unlock = { x: h.x, y: h.y, z: h.z, t0: t }; world.trig = 'none'; }); pressed.clear(); continue; } } // a homepage for sale: buy it
    if (pressed.has('a') && takeMystery(world, bank.overworld.subchips)) { pressed.clear(); audio.play(UI_SOUND.menuSelect); continue; }
    if (pressed.has('start') && bank.overworld.pet) { pressed.clear(); world.pet = createPetMenu(world.petCursor); audio.play(UI_SOUND.menuSelect); continue; }
    stepWorld(world, held); pressed.clear(); if (world.sound) { audio.play(world.sound); world.sound = 0; } if (world.battle) return worldBattle();
  }
  if (world.pet) { world.petCursor = world.pet.cursor; drawPetMenu(screen, world.pet, bank.overworld, world, world.maxHp, bank); }
  else drawWorld(screen, world, bank.overworld, bank, world.maxHp);
  if (world.fade) { screen.fillStyle = `rgba(0,0,0,${Math.min(1, (world.fade.t <= WARP_FADE ? world.fade.t : 2 * WARP_FADE - world.fade.t) / WARP_FADE)})`; screen.fillRect(0, 0, 240, 160); }
  raf = requestAnimationFrame(worldFrame);
}
$('#jackin').addEventListener('click', () => storyMode() ? storyOpen() : jackIn()); // Mode → JACK IN picks where it goes (owner, 15 Dec 2026)
function petOpen(act) {
  const ui = { folder: folderUI, library: libraryUI, status: statusUI, navicust: naviUI }[act];
  if (act === 'library') libraryUI.open?.();
  openScreen(ui);
}
// In the cyberworld the D-pad reads 8 ways (the game walks diagonally): the touch point's angle from the pad's centre
// picks up / down / left / right or two of them (app choice for a touch screen).
{
  const pad = document.querySelector('#pad .dpad'), dirs = ['up', 'down', 'left', 'right'];
  const set = e => {
    const r = pad.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const a = (Math.atan2(dy, dx) * 180 / Math.PI + 360 + 22.5 - (netTilt ? 45 : 0)) % 360, sector = Math.floor(a / 45); // 0 right, 1 down-right, …
    const want = [['right'], ['down', 'right'], ['down'], ['down', 'left'], ['left'], ['up', 'left'], ['up'], ['up', 'right']][sector];
    for (const k of dirs) if (want.includes(k)) { if (!held.has(k)) press(k); } else if (held.has(k)) lift(k);
  };
  const clear = () => { for (const k of dirs) if (held.has(k)) lift(k); };
  // 8 ways wherever the player walks: the Cyberspace net, and Story Mode's Human World and Net (not its battles, menus or
  // messages, which read 4 ways). Story Mode keeps its own world state, so `world` alone missed it (F2, 15 Dec 2026).
  const roam = () => !!world || (storyOn && !state && !!story?.roaming);
  let on8 = false;
  pad.addEventListener('pointerdown', e => { on8 = roam(); if (!on8) return; e.preventDefault(); e.stopPropagation(); pad.setPointerCapture?.(e.pointerId); set(e); }, true);
  pad.addEventListener('pointermove', e => { if (on8 && e.buttons) set(e); }, true);
  for (const ev of ['pointerup', 'pointercancel']) pad.addEventListener(ev, () => { if (on8) clear(); on8 = false; }, true);
}
// Battle background (Settings): the BN6 backgrounds by number; names are the app's own, from what each shows.
const BG_NAMES = {
  bn6: { 0: 'Lime hexagons', 1: 'Statue garden', 3: 'Seals and balloons', 4: 'Clouds', 5: 'Sprouts', 6: 'Night grid', 7: 'Green emblems (default)', 8: 'Lavender emblems',
    9: 'Navy emblems', 10: 'Lantern fish', 11: 'Aqua emblems', 12: 'Forest', 13: 'Teal emblems', 14: 'Blue emblems', 15: 'Static (red)', 16: 'Yellow globes', 17: 'Static (green)',
    18: 'Pink bloom', 19: 'Violet emblems', 20: 'Dark clouds', 21: 'Violet globes' },
  bn5: { 0: 'Green digits', 1: 'Drills', 2: 'Soccer balls', 3: 'Bunnies', 4: 'Gold crosses', 5: 'Goldfish', 6: 'Yellow rings', 7: 'Sky rings', 8: 'Blue diamonds', 9: 'Red diamonds',
    10: 'Binary', 11: 'Green grid', 12: 'Blue diamonds II', 13: 'Red diamonds II', 14: 'Binary II', 15: 'Crimson diamonds', 16: 'Ship wheels', 17: 'Violet waves', 18: 'Crimson diamonds II',
    19: 'Cream dragons', 20: 'Crimson diamonds III', 21: 'Red blooms', 22: 'Purple stars', 23: 'Confetti', 24: 'Static (brown)', 25: 'Static (blue)', 26: 'Static (brown) II', 27: 'Ghosts', 28: 'Static (blue) II' },
  bn5d: { 12: 'Dark diamonds', 13: 'Dark diamonds II', 14: 'Dark binary', 18: 'Dark diamonds III', 26: 'Dark static' },
  bn4: { 0: 'Purple dots', 1: 'Balloons and fireworks', 2: 'Indigo', 3: 'Green blocks', 4: 'Blue emblems', 5: 'Navy emblems', 6: 'Cyan emblems', 7: 'Green emblems', 8: 'Static',
    9: 'Green blocks II', 10: 'Planets', 11: 'Teddy bears', 12: 'Shogi pieces', 13: 'Rubber ducks', 14: 'Cream emblems', 15: 'Rockets', 16: 'Circuit ships', 17: 'Dark clouds', 18: 'Bricks',
    19: 'Olive emblems', 20: 'Orange emblems', 21: 'Slate emblems', 22: 'Satellites', 23: 'Aurora', 24: 'Stadium (green)', 25: 'Stadium (blue)', 26: 'Stadium (gold)' },
};
const GAME_LABEL = { bn6: 'BN6', bn5: 'BN5', bn5d: 'BN5 dark versions', bn4: 'BN4' };
const bgPref = () => { const v = prefs.battleBg ?? 'bn6:7'; return typeof v === 'number' ? 'bn6:' + v : v; }; // 0.140.0 stored a BN6 number
function bgChoice() {
  const v = bgPref(); if (v === 'none') return null;
  if (v === 'random') { const games = bank?.battleBg?.games || ['bn6']; const all = games.flatMap(g => Object.keys(BG_NAMES[g]).map(n => g + ':' + n)); return all[Math.floor(Math.random() * all.length)]; }
  return v;
}
function fillBgSelect() {
  const sel = $('#battle-bg'); if (!sel) return;
  const games = bank?.battleBg?.games || ['bn6'];
  sel.innerHTML = `<option value="random">Random each battle</option>` + ['bn6', 'bn5', 'bn5d', 'bn4'].filter(g => games.includes(g)).map(g =>
    `<optgroup label="${GAME_LABEL[g]}">` + Object.entries(BG_NAMES[g]).map(([n, name]) => `<option value="${g}:${n}">${name}</option>`).join('') + '</optgroup>').join('') + `<option value="none">Plain (no ROM background)</option>`;
  sel.value = bgPref(); if (!sel.value) sel.value = 'bn6:7';
  drawBgPreview();
}
let bgPrevT = 0;
function drawBgPreview() {
  const c = $('#bg-preview'); if (!c) return; const g = c.getContext('2d'), v = bgPref();
  const B = v !== 'none' && v !== 'random' && bank?.battleBg?.(v);
  g.fillStyle = '#0f4a7a'; g.fillRect(0, 0, c.width, c.height);
  if (!B) { g.fillStyle = '#9cd'; g.font = '10px sans-serif'; g.fillText(bank?.battleBg ? (v === 'random' ? 'A different one each battle' : 'Plain backdrop') : 'Import a BN4–BN6 ROM to see the backgrounds', 8, 36); return; }
  const img = B.image(bgPrevT), [hx, vy] = B.scroll(bgPrevT), ox = ((hx % B.width) + B.width) % B.width, oy = ((vy % B.height) + B.height) % B.height;
  for (let y = -oy; y < c.height; y += B.height) for (let x = -ox; x < c.width; x += B.width) g.drawImage(img, x, y);
}
setInterval(() => { if (!$('#win-settings')?.hidden && !state) { bgPrevT += 6; drawBgPreview(); } }, 100);
// Screen size (Settings, F6): "Sharp pixels" sizes the 240×160 screen to a whole number of device pixels per game pixel,
// so every 1-pixel stroke (text above all) comes out the same width; "Fill the width" (default) keeps the old size.
function sizeScreen() {
  const el = $('#screen'); el.style.width = '';
  if (!prefs.sharpScreen) return;
  const dpr = window.devicePixelRatio || 1, k = Math.floor(el.getBoundingClientRect().width * dpr / 240);
  if (k >= 1) el.style.width = (k * 240 / dpr) + 'px';
}
{ const el = $('#sharp-screen'); if (el) { el.value = prefs.sharpScreen ? 'sharp' : 'fit'; el.addEventListener('change', () => { prefs.sharpScreen = el.value === 'sharp'; savePrefs(); sizeScreen(); }); } }
addEventListener('resize', sizeScreen); sizeScreen();
// Acceptance fix (18 Dec 2026): the screen is hidden when the app starts, so "Sharp pixels" measured 0 and was never applied
// until the phone rotated. Size it again whenever its container is laid out (shown, or its width changes).
if (globalThis.ResizeObserver && $('#screen')?.parentElement) { let lastW = -1; new ResizeObserver(es => { const w = Math.round(es[0].contentRect.width); if (w !== lastW) { lastW = w; sizeScreen(); } }).observe($('#screen').parentElement); }
{ const el = $('#pad-tilt'); if (el) { el.value = prefs.padTilt ? 'grid' : 'screen'; el.addEventListener('change', () => { prefs.padTilt = el.value === 'grid'; savePrefs(); }); } }
$('#battle-bg')?.addEventListener('change', e => { prefs.battleBg = e.target.value; savePrefs(); drawBgPreview(); });
fillBgSelect();
for (const [id, key, def] of [['#vol-music', 'music', 70], ['#vol-sfx', 'sfx', 80]]) {
  const el = $(id); el.value = prefs[key] ?? def;
  el.addEventListener('input', () => { prefs[key] = +el.value; savePrefs(); audio.unlock(); audio.setVolumes(); if (key === 'sfx') audio.play(0x66); });
}
$('#quit').addEventListener('click', () => { $('#quit').blur(); askLeave(); });
// F138 (25 Dec 2026): Menu during a Story Mode session asks first. Whatever loop was running (field, battle, a PET screen)
// stops, the last picture stays, and only the question reads the buttons; No or B starts the same loop again where it was.
let leaving = null;
function askLeave() {
  if (leaving) return; const P = storyOn ? story?.leavePrompt() : null; if (!P) return quit();
  const c = document.createElement('canvas'); c.width = screen.canvas.width; c.height = screen.canvas.height; c.getContext('2d').drawImage(screen.canvas, 0, 0);
  leaving = { P, still: c, loop: folderOpen ? folderFrame : story.inBattle ? frame : storyFrame };
  cancelAnimationFrame(raf); pressed.clear(); taps.clear(); raf = requestAnimationFrame(leaveFrame);
}
function leaveFrame() {
  const L = leaving; if (!L) return; padTilt(false);
  const a = L.P.input(held, pressed); pressed.clear(); taps.clear();
  if (a === 'yes') return quit();
  screen.save(); screen.setTransform(1, 0, 0, 1, 0, 0); screen.globalAlpha = 1; screen.drawImage(L.still, 0, 0); screen.restore();
  if (a === 'no') { leaving = null; held.delete('a'); held.delete('b'); last = performance.now(); acc = 0; raf = requestAnimationFrame(L.loop); return; } // the answer's own press goes no further
  L.P.draw(screen); raf = requestAnimationFrame(leaveFrame);
}

function inputForTick() {
  const order = ['up', 'down', 'left', 'right'];
  const dir = order.find(k => pressed.has(k)) || order.find(k => held.has(k)) || null;
  // As in the game: B fires the buster (hold to charge), A uses the chip. (The engine calls the buster input `a`.)
  const input = { dir, dirs: order.filter(k => held.has(k) || pressed.has(k)), a: held.has('b') || pressed.has('b'), b: pressed.has('a'), bHeld: held.has('a') || pressed.has('a'), l: pressed.has('l') || pressed.has('r') }; // dirs: every direction held (a diagonal is two)
  pressed.clear();
  return input;
}

// Development hook: open the app with #debug to inspect or adjust the running battle from the console.
if (location.hash === '#debug') self.__pet = { state: () => state, bank: () => bank, registry: () => registry, world: () => world, who: () => [merchantAt(world), npcAt(world)], go: d => world && arrive(world, bank.overworld, d), warp: d => { if (world) world.fade = { t: 0, dest: d }; }, music: () => audio.nowPlaying(), audio, filmStage: c => storyHost.filmStage(c), makeBattle: (...a) => createBattle(...a) };

function frame(now) {
  padTilt(false);
  acc = Math.min(acc + now - last, 250); last = now;
  while (acc >= FRAME_MS) {
    acc -= FRAME_MS;
    const wasCustom = state.phase === 'custom';
    if (wasCustom && romCustom()) { for (const k of ['up', 'down', 'left', 'right', 'a', 'b', 'r', 'l']) if (pressed.has(k)) customInput(k); pressed.clear(); }
    if (state.phase === 'cue') { if (pressed.has('a')) { pressed.delete('a'); cueAdvance(state); } pressed.delete('b'); } // a story cue's dialogue: A turns the page (engine 1.5)
    const inp = state.phase === 'custom' || state.phase === 'cue' ? {} : inputForTick(); if (state.story?.tips) tipTrack(state, inp);
    step(state, inp);
    battleSounds(state, soundPrev);
    if (!wasCustom && state.phase === 'custom') showCustom();
  }
  // Owner: 3 seconds after YOU WIN! (it shows once the deletions and ENEMY DELETED! are done) or "MegaMan deleted...", back to the menu.
  const shown = state.phase === 'win' ? DELETE.hold + DELETE.fade + BANNER.deleted : state.phase === 'lose' ? 0 : null;
  if (state.story) { // Story Mode decides the outcome first (src/story/runtime.mjs), before any net reward or jack-out
    if (state.phase === 'escape' && state.phaseT >= 30) return storyBattleEnd('escape');
    if (state.phase === 'interrupt' && state.phaseT >= 30) return storyBattleEnd(state.interruptResult || 'interrupt'); // a stopped or scripted story battle: no result screen
    if (state.phase === 'win' && shown !== null && state.phaseT >= shown + 60 && state.story.rewards) { // Story Mode's RESULT screen (Checkpoint E2)
      const R = state.result || (taps.clear(), state.result = storyResult(state));
      if (!R.items.length && !R.screen) return storyBattleEnd('win', R.raw);
      if (resultTick(R)) return storyBattleEnd('win', R.raw);
      pressed.clear(); render(screen, state, bank); drawResult(screen, R); raf = requestAnimationFrame(frame); return;
    }
    if (shown !== null && state.phaseT >= shown + (state.phase === 'win' ? 60 : 180)) return storyBattleEnd(state.phase === 'win' ? 'win' : 'lose');
  }
  if (state.phase === 'escape' && state.phaseT >= 30) { settleKarma(state); if (state.world && world) return backToWorld(true); quit(); return; } // BN1 Escape: out of the battle, no reward
  if (state.world && world && state.phase === 'win' && shown !== null && state.phaseT >= shown + 60) { // the net's reward screen (owner, 8 Dec 2026)
    const R = state.result || (taps.clear(), state.result = netResult(state));
    if (resultTick(R)) { settleKarma(state); return backToWorld(true); }
    pressed.clear(); render(screen, state, bank); drawResult(screen, R); raf = requestAnimationFrame(frame); return;
  }
  if (state.mode === 'survival' && state.phase === 'wave' && state.reward && state.phaseT >= 60) { // the reward screen after a boss Navi
    const R = state.result || (taps.clear(), state.result = survivalResult(state));
    if (resultTick(R)) { state.reward = null; state.result = null; state.phaseT = Math.max(state.phaseT, 60); }
    pressed.clear(); render(screen, state, bank); if (state.result) drawResult(screen, R); raf = requestAnimationFrame(frame); return;
  }
  if (shown !== null && state.phaseT >= shown + 180) { settleKarma(state); if (state.world && world) return backToWorld(state.phase === 'win'); quit(); return; }
  render(screen, state, bank);
  if (state.phase === 'custom' && romCustom()) drawCustom(screen);
  if (state.story?.tips && state.phase !== 'custom') drawTip(screen, state);
  if (state.mode2 || state.synchroLock || state.layers) storyModeHud(screen, state, bank?.menus?.status?.text); // the objective of a rescue or a defence (engine 1.15)
  if (state.phase === 'cue' && state.cue?.pages?.length) drawChat(screen, bank, state.story?.chatOw, { pages: state.cue.pages, i: state.cue.i }, state.cue.faceFrames);
  raf = requestAnimationFrame(frame);
}
// Story battle tips (engine 1.3, Phase 4G B00): short lines over the top of the battle that never pause it. Each tip shows
// once, `after` action frames in, for `frames` (default 150), and is skipped once the player has already done what it
// teaches (skipIf: moved | fired | charged).
function tipTrack(s, inp) {
  const T = s.story.tips; T.t = (T.t || 0) + 1; const D = T.did ||= {};
  if (inp.dir === 'up' || inp.dir === 'down') D.moved = true; if (inp.a) { D.fired = true; T.held = (T.held || 0) + 1; if (T.held >= (s.chargeTime || 60)) D.charged = true; } else T.held = 0;
  if (!T.cur || T.t - T.cur.t0 >= (T.cur.frames || 150)) { T.cur = null; const n = T.list.find(x => !x.shown && T.t >= (x.after || 0)); if (n) { n.shown = true; if (!(n.skipIf && D[n.skipIf])) T.cur = { ...n, t0: T.t }; } }
}
function drawTip(g, s) {
  const c = s.story.tips.cur; if (!c) return; const w = Math.min(238, 6 + 8 * c.text.length); // the game font is 8 px a letter
  g.fillStyle = 'rgba(0,16,48,0.82)'; g.fillRect(120 - w / 2, 30, w, 13); worldText(g, bank, c.text, 120 - w / 2 + 4, 33, '#ffe070'); // under the HP box and the enemy names
}

// ---------- Story Mode (owner 15 Dec 2026; in production from 0.447.0) ----------
// Mode → JACK IN: Cyberspace Mode (the net, as before) or Story Mode (save slots, the Human World, story events).
// Campaigns are imported in Settings → Story Mode. The development switch (Settings → DEVELOPMENT, turned on by opening
// the app with ?dev=story) only adds the engine test scenario and the on-screen development display.
// A Story slot is a storage profile (src/ui/kv.mjs): while it is active the folders, Navi Customizer boards and karma
// are that slot's own; leaving Story Mode puts the sandbox's back.
if (/[?&]dev=story\b/.test(location.search) || location.hash === '#dev-story') { prefs.devStory = true; savePrefs(); }
const STORY_CONTENT = { scenario: DEV_SCENARIO, areas: DEV_AREAS.areas, devices: DEV_AREAS.devices, nets: STORY_NETS };
const storyMode = () => prefs.worldMode === 'story';
function syncWorldMode() {
  const opt = $('#world-story'), sel = $('#world-mode'); if (!sel) return;
  opt.hidden = opt.disabled = false; $('#dev-wrap').hidden = !prefs.devStory; $('#dev-story').checked = !!prefs.devStory;
  $('#story-wrap').hidden = false; renderStorySettings();
  sel.value = storyMode() ? 'story' : 'cyber'; // existing installs: Cyberspace Mode
}
$('#world-mode')?.addEventListener('change', e => { prefs.worldMode = e.target.value; savePrefs(); syncWorldMode(); });
$('#dev-story')?.addEventListener('change', e => { prefs.devStory = e.target.checked; savePrefs(); syncWorldMode(); });
syncWorldMode();
function useProfile(p) { // switch the PET's save keys to a Story slot (or back to the sandbox) and reload what the menus hold
  setProfile(p);
  const F = loadFolders(DEFAULT_FOLDER); folders.equipped = F.equipped; folders.folders = F.folders;
  const N = loadNaviCust(); for (const k of Object.keys(navi)) delete navi[k]; Object.assign(navi, N); installRequired(navi);
  naviUI.refresh?.(); showForm();
}
const storyHost = {
  bank: () => bank, app: release.app, get dev() { return !!prefs.devStory; },
  clearInput: () => { held.clear(); pressed.clear(); taps.clear(); },
  setProfile: p => useProfile(p),
  starterFolder: () => DEFAULT_FOLDER.map(c => [...c]), // the BN6 starting folder (owner review, 15 Dec 2026)
  maxHp: () => createBattle({ navi: naviStats(navi) }).player.maxHp,
  face: id => actorById(id)?.face || null,
  music: (s, game) => { if (s == null) audio.stopMusic(); else audio.playMusic(s, game || 'bn6'); },
  musicFade: sec => { if (sec > 0) audio.fadeOutMusic(sec); else audio.stopMusic(); },
  sound: id => audio.play(id),
  exit: () => quit(),
  openScreen: (k, done, guest = null) => { screenDone = done || null; statusGuest = guest; if (k === 'library') libraryUI.open?.(); openScreen(k === 'folder' ? folderUI : k === 'library' ? libraryUI : k === 'status' ? statusUI : naviUI); },
  startBattle: (cfg, done) => storyBattle(cfg, done),
  // A posed battle for a film (engine 1.17): the ordinary battle field, drawn and never stepped; it is no battle of the player's and changes nothing.
  filmStage: ({ synchro, boss, navi: who, viruses, bg } = {}) => { if (boss || who || viruses) return filmField({ boss, who, viruses, bg }); if (!bank?.has?.('bn3japanman')) return null; const s = createBattle({ mode: 'navi', enemies: naviBattle('JapanMan', 0), field: 'normal', seed: 1, intro: false, folder: equippedFolder(folders), regular: null, tag: null, navi: naviStats(navi), rules: { noCustom: true, foe: { hp: 500 }, ...(synchro ? { emotion: 'synchro' } : {}) } }); s.enemies[0].name = 'Armored Navi'; s.bgIndex = 0; return { s, draw: g => { g.save(); render(g, s, bank); g.restore(); } }; },
  chipId: name => CHIP_DATA[name]?.id,
  naviLook: (n, color) => { const K = linkOf(n); if (K) return { playerNavi: n, link: GUEST_NET[n] ? { ...K, net: GUEST_NET[n] } : K }; if (n !== 'normal') return { playerNavi: 'megaman' }; const c = nnColorsOf(NN_PROGRAM[color ?? 'null'] || 'NullColor'), nnSwap = nnSwapOW(c.main, c.accent); return { playerNavi: 'normal', nnSwap, nnSheet: nnPlayerSheet(bank?.overworld, nnSwap) }; }, // F142: the same frames as in Cyberspace
};
// Which campaign Story Mode plays: an installed package (Settings → Story Mode) or, with the development switch, the
// engine test scenario. Without an installed campaign, Story Mode says where to import one.
const DEV_CAMPAIGN = 'dev.test';
async function storyOpen() {
  if (!bank?.overworld?.humans?.bn6) { alert('Import a BN6 ROM (Gregar or Falzar) to play Story Mode.'); return; }
  bank.overworld.humans.train ||= TRAIN_NET;
  const list = await storyPkgs.listPackages().catch(() => []);
  let id = prefs.storyCampaign;
  if ((id === DEV_CAMPAIGN && !prefs.devStory) || (id !== DEV_CAMPAIGN && !list.some(p => p.id === id))) id = list[0]?.id || null;
  if (!id) { alert('No Story Mode campaign installed. Import one in Settings → Story Mode.'); return; }
  if (!story || storyKey !== id) {
    let content;
    if (id === DEV_CAMPAIGN) { const V = validateScenario(DEV_SCENARIO, { areas: DEV_AREAS.areas, devices: DEV_AREAS.devices, nets: STORY_NETS, actors: STORY_ACTORS, playable: PLAYABLE_NAVIS }); if (V.errors.length) { alert('Story content errors:\n' + V.errors.join('\n')); return; } content = STORY_CONTENT; setPackageActors({}); }
    else { const R = await storyPkgs.loadInstalled(id); if (!R.ok) { alert(`${id} can't be played:\n` + R.errors.slice(0, 6).join('\n')); return; } content = R.content; setPackageActors(R.content.actors); }
    story = createStory(storyHost, content); storyKey = id;
  }
  storyOn = true; story.open(); audio.unlock();
  $('#menu').hidden = true; $('#battle').hidden = false; $('#custom').hidden = true;
  held.clear(); pressed.clear(); last = performance.now(); acc = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(storyFrame);
}
// ---------- Settings → Story Mode (development switch for now) ----------
const storyStatus = t => { $('#story-pkg-status').textContent = t; };
async function renderStorySettings() {
  const list = await storyPkgs.listPackages().catch(() => []), sel = $('#story-campaign'), ul = $('#story-pkgs');
  sel.replaceChildren(...list.map(p => new Option(`${p.title} ${p.version}`, p.id)), ...(prefs.devStory ? [new Option('Engine test (development)', DEV_CAMPAIGN)] : []));
  sel.value = list.some(p => p.id === prefs.storyCampaign) || (prefs.devStory && prefs.storyCampaign === DEV_CAMPAIGN) ? prefs.storyCampaign : (list[0]?.id || (prefs.devStory ? DEV_CAMPAIGN : ''));
  ul.replaceChildren(...list.map(p => {
    const li = document.createElement('li'), slots = storyPkgs.slotsUsing(p.id);
    li.innerHTML = `<b></b><br><span class="muted"></span><div class="row"><button type="button" data-a="new">What's new</button><button type="button" data-a="remove">Remove</button></div><pre hidden></pre>`;
    li.querySelector('b').textContent = `${p.title} ${p.version}`;
    li.querySelector('span').textContent = `${p.id} · needs engine ${p.engine} · ${Math.ceil(p.size / 1024)} KB · ${slots.length ? 'saves in slot ' + slots.join(', ') : 'no saves'}${p.previousVersion ? ' · updated from ' + p.previousVersion : ''}`;
    li.querySelector('pre').textContent = p.whatsNew || 'No changelog.';
    li.querySelector('[data-a="new"]').onclick = () => { const pre = li.querySelector('pre'); pre.hidden = !pre.hidden; };
    li.querySelector('[data-a="remove"]').onclick = async () => {
      if (!confirm(`Remove ${p.title} ${p.version}? ${slots.length ? `Its saves (slot ${slots.join(', ')}) are kept and load again once it is reinstalled.` : ''}`)) return;
      await storyPkgs.removeInstalled(p.id); if (storyKey === p.id) dropStory();
      storyStatus(`Removed ${p.title}. ${slots.length ? 'Its saves are kept.' : ''}`); renderStorySettings();
    };
    return li;
  }));
  const est = await navigator.storage?.estimate?.().catch(() => null), total = list.reduce((a, p) => a + (p.size || 0), 0);
  $('#story-storage').textContent = `Campaigns: ${Math.ceil(total / 1024)} KB${est ? ` · this app uses ${(est.usage / 1048576).toFixed(1)} MB of ${(est.quota / 1048576 / 1024).toFixed(1)} GB available` : ''}.`;
}
$('#story-campaign')?.addEventListener('change', e => { prefs.storyCampaign = e.target.value; savePrefs(); });
$('#story-pkg-input')?.addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  storyStatus(`Checking ${file.name}…`);
  try {
    const bytes = new Uint8Array(await file.arrayBuffer()), C = await storyPkgs.checkPackageFile(bytes);
    if (!C.ok) { storyStatus(`${file.name} wasn't installed. Nothing changed.\n` + C.errors.slice(0, 8).join('\n') + (C.errors.length > 8 ? `\n…and ${C.errors.length - 8} more` : '')); return; }
    const { action, meta: m, installed: I, slots } = C.plan;
    const q = action === 'install' ? `Install ${m.title} ${m.version}?` : action === 'update' ? `Update ${m.title} from ${I.version} to ${m.version}? Saves are kept${slots.length ? ' and updated when you continue them' : ''}.`
      : action === 'reinstall' ? `${m.title} ${m.version} is already installed. Install it again?` : `${m.title} ${m.version} is older than the installed ${I.version}. Saves made with ${I.version} may not load until you update again. Install anyway?`;
    if (!confirm(q)) { storyStatus('Nothing changed.'); return; }
    await storyPkgs.installChecked(C, bytes);
    if (storyKey === m.id) dropStory();
    if (!prefs.storyCampaign || prefs.storyCampaign === DEV_CAMPAIGN) { prefs.storyCampaign = m.id; savePrefs(); }
    storyStatus(`${action === 'update' ? 'Updated' : 'Installed'} ${m.title} ${m.version}.${C.warnings.length ? `\n${C.warnings.length} note(s): ` + C.warnings.slice(0, 3).join('\n') : ''}`);
  } catch (err) { console.error(err); storyStatus(`Install failed (${err.message || err}). The installed version is unchanged.`); }
  renderStorySettings();
});
$('#story-save-export')?.addEventListener('click', () => {
  const B = storyPkgs.exportSaves(release.app), n = Object.keys(B.slots).length;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(B, null, 1)], { type: 'application/json' }));
  a.download = `pet-story-saves-${new Date().toISOString().slice(0, 10)}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  storyStatus(`Exported ${n} save${n === 1 ? '' : 's'}.`);
});
$('#story-save-input')?.addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  const C = storyPkgs.checkBackup(await file.text());
  if (!C.ok) { storyStatus(`${file.name}: ${C.error} Nothing changed.`); return; }
  const use = C.items.filter(i => !i.problem), rep = use.filter(i => i.replaces).length, skip = C.items.filter(i => i.problem);
  if (!confirm(`Restore ${use.length} save${use.length === 1 ? '' : 's'}?${rep ? ` ${rep} will replace a save on this phone (the old one is kept as a backup copy).` : ''}${skip.length ? ` ${skip.length} skipped.` : ''}`)) { storyStatus('Nothing changed.'); return; }
  const n = storyPkgs.restoreBackup(C); dropStory();
  storyStatus(`Restored ${n} save${n === 1 ? '' : 's'}.${skip.length ? ' Skipped: ' + skip.map(i => `${i.key} (${i.problem})`).join(', ') : ''}`); renderStorySettings();
});
// A campaign replaced, removed or restored while its story is open: leave to the title (the next Continue starts from the
// last save, under the new package). Before 0.460.0 the open story's frame loop kept running on a cleared session
// ("Cannot read properties of null (reading 'tick')"), found in the 0.4.0 → 0.5.0 upgrade check, 21 Dec 2026.
function dropStory() { if (storyOn) quit(); story = null; storyKey = null; }
function storyFrame(now) {
  if (!storyOn || folderOpen || !story) return;
  acc = Math.min(acc + now - last, 250); last = now;
  while (acc >= FRAME_MS) { acc -= FRAME_MS; story.tick(held, pressed); if (!storyOn || story.inBattle || folderOpen) { padTilt(false); return; } }
  padTilt(!!prefs.padTilt && story.roaming); // "Along the grid" (Settings) turns the pad on Story Mode's floors too, as on the net
  story.draw(screen); raf = requestAnimationFrame(storyFrame);
}
// A story encounter in the existing battle: Custom Screen, chips and folder as always unless the encounter itself turns
// them off (noCustom / noChips: recorded on the battle for the engine; not acted on yet). Its result goes back once.
// A guest (a temporary story Navi, PACKAGE_SPEC guest): its own blank Navi Customizer, colour program and folder; the
// player's own Navi, NaviCust, folders and karma are neither used nor changed.
function guestBuild(G) {
  const st = naviStats({ parts: [], parts2: [], compressed: [], player: G.navi || 'megaman' }); // engine 1.15: a partner Navi too (GutsMan)
  if (G.navi === 'normal') st.cross = NN_PROGRAM[G.color ?? 'null'] || 'NullColor';
  const Q = G.stats || {}; for (const k of ['attack', 'speed', 'charge']) if (Q[k] != null) st[k] = Q[k] - 1; if (Q.custom) st.custom = Q.custom; if (G.charge ?? Q.chargeDamage) st.chargeDamage = G.charge ?? Q.chargeDamage; // engine 1.18: the guest's own strength (levels 1–5 as the STATUS screen counts them)
  const folder = G.folder === 'own' ? equippedFolder(folders) : Array.isArray(G.folder) ? G.folder.map(c => { const i = c.lastIndexOf(' '); return [c.slice(0, i), c.slice(i + 1)]; }) : DEFAULT_FOLDER.map(c => [...c]);
  return { st, folder, playerNavi: G.navi || 'megaman' };
}
// engine 1.20: any other posed battle for a film: a boss, or three practice viruses; MegaMan as he is, or another Navi in his place
const FILM_BOSS = { ProtoMan: 'protoman', StoneMan: 'bn1stoneman', SharkMan: 'bn1sharkman', LifeVirus: 'bn1lifevirus' };
function filmField({ boss, who, viruses, bg = 0 }) {
  if (boss && !bank?.has?.(FILM_BOSS[boss] || boss)) return null;
  const G = who ? guestBuild({ navi: who, folder: null }) : null;
  const s = createBattle({ mode: viruses ? 'virus' : 'navi', enemies: viruses ? [['Mettaur', 0, 3, 0], ['Mettaur', 0, 4, 1], ['Mettaur', 0, 5, 2]] : naviBattle(boss, 0), field: 'normal', seed: 1, intro: false, folder: DEFAULT_FOLDER.map(c => [...c]), regular: null, tag: null, navi: G ? G.st : naviStats(navi), ...(G ? { playerNavi: G.playerNavi } : {}), rules: { noCustom: true } });
  const B = bgPref(); s.bgIndex = B === 'random' ? bg : B === 'none' ? null : B; return { s, draw: g => { g.save(); render(g, s, bank); g.restore(); } };
}
function storyBattle(cfg, done) {
  const GB = cfg.guest ? guestBuild(cfg.guest) : null;
  if (GB) {
    state = createBattle({ mode: cfg.navi ? 'navi' : 'virus', enemies: cfg.navi ? naviBattle(cfg.navi, cfg.variant || 0) : cfg.enemies.map(([f, v, x, y]) => [f, v, x - 1, y - 1]), field: cfg.field || 'normal', seed: (Date.now() & 0x7fffffff), intro: true, folder: GB.folder, regular: null, tag: null, navi: GB.st, playerNavi: GB.playerNavi, rules: { noCustom: !!cfg.noCustom, noChips: !!cfg.noChips, stopOn: cfg.stopOn, endAfter: cfg.endAfter, control: cfg.control, cues: cfg.cues, objective: cfg.objective, foe: cfg.foe, emotion: cfg.emotion, foresight: cfg.foresight, spare: cfg.spare, layers: cfg.layers, move: cfg.move, hand: cfg.hand, passive: cfg.passive, carry: cfg.carry } });
    state.player.maxHp = state.player.hp = Math.max(1, Math.min(2500, cfg.guest.hp || 100)); state.guestName = cfg.guest.name;
  } else state = createBattle({ mode: cfg.navi ? 'navi' : 'virus', enemies: cfg.navi ? naviBattle(cfg.navi, cfg.variant || 0) : cfg.enemies.map(([f, v, x, y]) => [f, v, x - 1, y - 1]), field: cfg.field || 'normal', seed: (Date.now() & 0x7fffffff), intro: true, folder: equippedFolder(folders), regular: regularThatFits(folders), tag: equippedTag(folders), navi: naviStats(navi), rules: { noCustom: !!cfg.noCustom, noChips: !!cfg.noChips, stopOn: cfg.stopOn, endAfter: cfg.endAfter, control: cfg.control, cues: cfg.cues, objective: cfg.objective, foe: cfg.foe, emotion: cfg.emotion, foresight: cfg.foresight, spare: cfg.spare, layers: cfg.layers, move: cfg.move, hand: cfg.hand, passive: cfg.passive, carry: cfg.carry } });
  if (cfg.display) for (const e of state.enemies) if (e.kind === 'navi') e.name = cfg.display; // a story display name (the same Navi, shown as the story calls it)
  if (!GB) setKarma(state, loadKarma(), loadPet().chips, loadPet().combos);
  if (!GB && cfg.hp != null) state.player.hp = Math.max(1, Math.min(state.player.maxHp, cfg.hp));
  state.story = { id: cfg.id, done, sent: false, rules: { noCustom: !!cfg.noCustom, noChips: !!cfg.noChips }, rewards: cfg.rewards || null, navi: !!cfg.navi, guest: !!GB, watched: !!cfg.control && cfg.control !== 'player', chatOw: cfg.chatOw || null, tips: cfg.tips?.length ? { list: cfg.tips.map(x => ({ ...x })) } : null };
  state.bgIndex = bgChoice(); held.clear(); pressed.clear();
  if (cfg.music) audio.playMusic(cfg.music.song, cfg.music.game); else audio.playMusic(SONG.virus); audio.play(SFX.battleStart); soundPrev.charge = 0; soundPrev.ctr = null;
  showCustom(); last = performance.now(); acc = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}
function storyBattleEnd(result, rewards = null) {
  const s = state, S = s.story; if (S.sent) return; S.sent = true;
  if (!S.guest && !S.watched) settleKarma(s); const hp = s.player.hp, foeHp = s.enemies.find(e => e.kind === 'navi')?.hp ?? null; // a guest's battle, or one the player only watches, never moves the player's karma
  const carry = s.phase && S.navi ? { chips: chipsLeft(s), emotion: { ...s.emotion }, decoys: s.enemies.filter(e => e.owner != null && e.sprite === 'bn1sharkman' && e.hp > 0).length } : null; // engine 1.20: what a next phase may keep
  state = null; audio.stopMusic(); // (Phase 4G fix: this line had slipped into the comment above, leaving the battle state set and the touch pad 4-way after a story battle)
  $('#custom').hidden = true; held.clear(); pressed.clear();
  S.done({ result, hp, foeHp, carry, rewards, pa: s.paFormed || [] }); // rewards are given by the story runtime, once, with the result
  last = performance.now(); acc = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(storyFrame);
}
if (location.hash === '#debug') Object.assign(self.__pet, { story: () => story, storyStore: storyStoreTest, storyEnd: r => state?.story && storyBattleEnd(r), storyBattle: (cfg, done = () => {}) => storyBattle(cfg, done) });

// ---------- custom screen ----------
// Chip icons and pictures are decoded from the ROM (bank.chips); without one, text only.
let focus = 0;
function chipCanvas(img, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  if (img) c.getContext('2d').drawImage(img, 0, 0);
  return c;
}
function showInfo(c) {
  const d = c && CHIP_DATA[c.name], pic = $('#chip-pic').getContext('2d');
  pic.clearRect(0, 0, 56, 48);
  if (!c) { $('#chip-name').textContent = ''; $('#chip-stats').textContent = ''; $('#chip-note').textContent = ''; return; }
  const img = bank?.chips?.picture(d?.id);
  if (img) pic.drawImage(img, 0, 0);
  $('#chip-name').textContent = `${c.name} ${c.code}`;
  const parts = [];
  if (d?.damage && chipBehaviour(c.name)?.kind !== 'busterup') parts.push(d.damage);
  if (d && d.element !== 'none') parts.push(d.element);
  if (d) parts.push(`${d.mb} MB`, d.class);
  $('#chip-stats').textContent = parts.join(' · ');
  $('#chip-note').textContent = chipBehaviour(c.name) ? '' : 'Effect not in yet';
}
// With a ROM: the game's own custom window, drawn over the left half of the battle screen like the game
// (frame, chip picture, code letter, element, damage, 10 slots, selected column, OK).
// Control: D-pad moves the cursor, A picks (or confirms on OK), B takes the last chip back, L = ChpShufl.
// Tapping works too: tap a chip to look at it, tap it again to pick it; tap OK.
const CLASS = { standard: 0, mega: 1, giga: 2 };
const CODE_INDEX = c => c === '*' ? 26 : c.charCodeAt(0) - 65;
const ELEMENT_INDEX = { fire: 0, aqua: 1, elec: 2, wood: 3, plus: 4, sword: 5, cursor: 6, obstacle: 7, wind: 8, break: 9, none: 10 };
const romCustom = () => !!(bank?.custom && bank?.chips);
const slotXY = i => { const S = bank.custom.layout.slots; return [S.icon[0] + (i % S.perRow) * S.dx, S.icon[1] + (i / S.perRow | 0) * S.dy]; };
function drawCustom(g) {
  const cu = bank.custom, L = cu.layout, S = L.slots;
  const shown = focus === 'ok' ? null : state.hand[Math.min(focus, state.hand.length - 1)], d = shown && CHIP_DATA[shown.name];
  const cls = Math.min(3, CLASS[d?.class] ?? 0);
  g.save(); g.imageSmoothingEnabled = false; g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#e8f0f8'; g.fillRect(0, 0, 120, 160);
  g.fillStyle = '#282828'; g.fillRect(7, 8, 74, 80);
  const box = (x, y) => { g.fillStyle = '#98a8b8'; g.fillRect(x, y, 16, 16); g.fillStyle = '#585868'; g.fillRect(x + 1, y + 1, 14, 14); g.fillStyle = '#282828'; g.fillRect(x + 2, y + 2, 12, 12); };
  for (let i = 0; i < Math.min(S.count, state.hand.length); i++) box(...slotXY(i));
  g.drawImage(cu.frame(cls), 0, 0);
  g.drawImage(cu.column(cls), L.column[0], L.column[1]);
  if (d) {
    const pic = bank.chips.picture(d.id); if (pic) g.drawImage(pic, L.picture[0], L.picture[1]);
    g.font = 'bold 11px "Courier New", monospace'; g.textBaseline = 'top'; g.textAlign = 'left';
    const w = g.measureText(shown.name).width, sx = Math.min(1, 62 / w);
    g.save(); g.translate(L.name[0] + 1, L.name[1] + 3); g.scale(sx, 1);
    g.fillStyle = '#404040'; g.fillText(shown.name, 1, 1); g.fillStyle = '#f8f8f8'; g.fillText(shown.name, 0, 0); g.restore();
    g.drawImage(cu.letter(CODE_INDEX(shown.code), cls), L.code[0], L.code[1]);
    g.drawImage(cu.element(ELEMENT_INDEX[d.icon] ?? 10, cls), L.element[0], L.element[1]);
    const dmg = d.damage && chipBehaviour(shown.name)?.kind !== 'busterup' ? String(d.damage).slice(-L.damage[2]) : '';
    for (let k = 0; k < dmg.length; k++) g.drawImage(cu.digit(+dmg[k], cls), L.damage[0] + (L.damage[2] - dmg.length + k) * 8, L.damage[1]);
  }
  state.hand.forEach((c, i) => {
    if (i >= S.count) return;
    const [x, y] = slotXY(i), icon = bank.chips.icon(CHIP_DATA[c.name]?.id);
    if (icon) g.drawImage(icon, x, y);
    g.drawImage(cu.code(CODE_INDEX(c.code), 0), x, y + (S.code[1] - S.icon[1]));
    if (state.picked.includes(i)) { g.fillStyle = 'rgba(20,20,20,.65)'; g.fillRect(x, y, 16, 24); }
    else if (!canPick(state, i)) { g.fillStyle = 'rgba(40,40,40,.4)'; g.fillRect(x, y, 16, 24); }
  });
  state.picked.forEach((hi, k) => { const icon = bank.chips.icon(CHIP_DATA[state.hand[hi].name]?.id); if (icon) g.drawImage(icon, L.selected[0], L.selected[1] + k * L.selected[2]); });
  // cursor: corner brackets (app-drawn)
  const [cx, cy, cw, ch] = focus === 'ok' ? L.ok : [...slotXY(focus), 16, 24];
  const blink = (performance.now() >> 8) & 1, k = 4;
  g.fillStyle = blink ? '#f84020' : '#f8a828';
  for (const [px, py, sx2, sy2] of [[cx - 2, cy - 2, 1, 1], [cx + cw + 1, cy - 2, -1, 1], [cx - 2, cy + ch + 1, 1, -1], [cx + cw + 1, cy + ch + 1, -1, -1]]) {
    g.fillRect(Math.min(px, px + sx2 * k), py - (sy2 < 0 ? 1 : 0), k + 1, 2);
    g.fillRect(px - (sx2 < 0 ? 1 : 0), Math.min(py, py + sy2 * k), 2, k + 1);
  }
  g.restore();
}
// D-pad / A / B / L on the custom screen
function customInput(k) {
  const n = Math.min(state.hand.length, bank.custom.layout.slots.count), per = bank.custom.layout.slots.perRow;
  const before = focus, picked = state.picked.length;
  if (k === 'a') { if (focus === 'ok') { focus = 0; confirmCustom(state); audio.play(UI_SOUND.menuSelect); } else { pick(state, focus); audio.play(state.picked.length > picked ? UI_SOUND.custPick : UI_SOUND.refuse); } }
  else if (k === 'b') { unpick(state); if (state.picked.length < picked) audio.play(UI_SOUND.custUnpick); }
  else if (k === 'l') { if (shuffleHand(state)) focus = 0; } // ChpShufl: shuffle the chips once
  else if (focus === 'ok') { if (k === 'left') focus = Math.max(0, Math.min(n - 1, per - 1)); }
  else {
    const row = focus / per | 0, col = focus % per;
    if (k === 'right') focus = col === per - 1 || focus + 1 >= n ? 'ok' : focus + 1;
    else if (k === 'left') focus = col > 0 ? focus - 1 : 'ok'; // the far-left slot wraps to OK, as in the game
    else if (k === 'down' && focus + per < n) focus += per;
    else if (k === 'down' && row === 0 && n > per) focus = n - 1;
    else if (k === 'up' && row > 0) focus -= per;
  }
  if (focus !== before && k !== 'a') audio.play(UI_SOUND.custCursor);
  showCustom();
}
function custHit(ev) {
  if (state?.phase !== 'custom' || !romCustom()) return;
  const r = $('#screen').getBoundingClientRect(), x = (ev.clientX - r.left) * 240 / r.width, y = (ev.clientY - r.top) * 160 / r.height;
  const [ox, oy, ow, oh] = bank.custom.layout.ok;
  if (x >= ox && x < ox + ow && y >= oy && y < oy + oh) { if (focus === 'ok') { focus = 0; confirmCustom(state); } else focus = 'ok'; showCustom(); return; }
  for (let i = 0; i < Math.min(state.hand.length, bank.custom.layout.slots.count); i++) {
    const [sx, sy] = slotXY(i);
    if (x >= sx && x < sx + 16 && y >= sy && y < sy + 24) { if (focus === i) pick(state, i); focus = i; showCustom(); return; }
  }
}
$('#screen').addEventListener('click', custHit);
function showCustom() {
  $('#custom').hidden = state.phase !== 'custom';
  if (state.phase !== 'custom') return;
  if (romCustom()) { $('#custom').hidden = true; if (focus !== 'ok') focus = Math.max(0, Math.min(focus, state.hand.length - 1)); return; } // drawn on the battle screen each frame
  $('#hand').replaceChildren(...state.hand.map((c, i) => {
    const b = document.createElement('button');
    const icon = bank?.chips?.icon(CHIP_DATA[c.name]?.id);
    if (icon) b.append(chipCanvas(icon, 16, 16));
    else { const n = document.createElement('b'); n.textContent = c.name; b.append(n); }
    const code = document.createElement('span'); code.textContent = c.code; b.append(code);
    b.className = state.picked.includes(i) ? 'picked' : '';
    b.disabled = !state.picked.includes(i) && !canPick(state, i);
    b.title = c.name;
    b.addEventListener('click', () => { focus = i; pick(state, i); showCustom(); });
    b.addEventListener('pointerenter', () => showInfo(c));
    return b;
  }));
  showInfo(state.hand[Math.min(focus, state.hand.length - 1)]);
  $('#queue').textContent = state.picked.length ? 'Selected: ' + state.picked.map(i => `${state.hand[i].name} ${state.hand[i].code}`).join(', ') : 'Pick chips, press OK, or Add for 5 more next turn.';
}
$('#undo').addEventListener('click', () => { unpick(state); showCustom(); });
$('#ok').addEventListener('click', () => { focus = 0; confirmCustom(state); showCustom(); });

// ---------- controls ----------
function press(k) { held.add(k); pressed.add(k); taps.add(k); document.querySelectorAll(`[data-k="${k}"]`).forEach(b => b.classList.add('held')); }
function lift(k) { held.delete(k); document.querySelectorAll(`[data-k="${k}"]`).forEach(b => b.classList.remove('held')); }
for (const b of document.querySelectorAll('[data-k]')) {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); press(k); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => lift(k));
  b.addEventListener('contextmenu', e => e.preventDefault());
}
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', x: 'a', X: 'a', z: 'b', Z: 'b', c: 'select', C: 'select', Shift: 'select', Enter: 'start', a: 'l', A: 'l', s: 'r', S: 'r' };
const typing = e => e.target?.closest?.('input, textarea, select, .pet-dialog') || !$('#rename').hidden;
addEventListener('keydown', e => {
  if (typing(e)) return;
  if (folderOpen && KEYS[e.key]) { e.preventDefault(); if (!e.repeat) press(KEYS[e.key]); return; } // held keys repeat in folderFrame
  if ((!state && !world && !storyOn) || !KEYS[e.key]) return;
  e.preventDefault();
  if (state?.phase === 'custom' && !romCustom() && (e.key === 'Enter' || KEYS[e.key] === 'a')) return;
  if (!e.repeat) press(KEYS[e.key]);
});
addEventListener('keyup', e => { if (!typing(e) && KEYS[e.key]) lift(KEYS[e.key]); });
addEventListener('keydown', e => { if (!leaving && !typing(e) && state?.phase === 'custom' && e.key === 'Enter') { confirmCustom(state); showCustom(); } });
addEventListener('blur', () => held.clear());

// ---------- install & updates ----------
let installRequest;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installRequest = e; $('#install-app').hidden = false; });
$('#install-app').addEventListener('click', async () => { const r = installRequest; installRequest = null; $('#install-app').hidden = true; try { await r?.prompt(); } catch {} });

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(reg => {
    const offer = worker => { $('#banner').hidden = false; $('#reload').onclick = () => worker.postMessage('skipWaiting'); };
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(err => console.warn('Offline setup failed', err));
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloading) { reloading = true; location.reload(); } });
}

// The Navi Mark sits centred in the PET menu's empty space (owner, 5 Dec 2026): across the whole panel, between the lower of the
// last menu button / NAVIGATOR box and the JACK IN / START row.
function placeMark() {
  const body = document.querySelector('.pet-body'), mark = $('#pet-mark'); if (!body || !mark || !body.offsetParent) return;
  const B = body.getBoundingClientRect(), top = Math.max($('#settings-btn').getBoundingClientRect().bottom, document.querySelector('.pet-navigator').getBoundingClientRect().bottom) - B.top;
  const bottom = Math.min($('#jackin').getBoundingClientRect().top, $('#start').getBoundingClientRect().top) - B.top;
  const size = Math.max(0, Math.min(150, (bottom - top) * 0.85, B.width * 0.45));
  Object.assign(mark.style, { width: size + 'px', left: (B.width - size) / 2 + 'px', top: top + (bottom - top - size) / 2 + 'px', display: size < 24 ? 'none' : '' });
}
addEventListener('resize', placeMark);
new ResizeObserver(placeMark).observe(document.querySelector('.pet-body'));
requestAnimationFrame(placeMark);
