import { loadKarma, karmaBand, KARMA_LABEL } from '../battle/karma.mjs';
import { megamanMaxHp } from '../battle/engine.mjs';
import { LINK_NAVIS, linkFormOf } from '../../data/link-navis.mjs';
// STATUS: the BN6 screen decoded from the ROM (bank.menus.status; sub_8126B6C). Two pages side by side on BG2,
// Left / Right switch between them (the green page arrow):
//   MegaMan page: the HP box (OBJ digits, current / max), MegaMan in his box, BUSTER Attack / Speed / Charge LV
//   (Navi stats 1–3, shown + 1; text scripts 5–7) and the charge shot (script 11 "Pwr ChargeS").
//   Folder page: FOLDER Reg.Mem / MegaChip / GigaChip (stats 9, 0xB, 0xC; scripts 8–10) and PROGRM, the programs
//   installed in the Navi Customizer (names from TextScript873EA50), 4 at a time, L / R to scroll.
// The chatbox at the bottom is the game's (style 4, MegaMan's mugshot 0x37) with its line "Here is my status."
// Text: the game's fonts from the ROM (bold for BUSTER, thin for FOLDER / PROGRM, the chatbox font for the line).
import { frameAt } from '../rom/bank.mjs';
import { programOf } from '../battle/navicust.mjs';
import { drawForm, formDrawn, nnPalette, karmaLook } from './render.mjs';
import { FORMS, formTitle, NN_COLORS } from '../../data/rules.mjs';
import { nnColorsOf, nnMugSwap } from './nncolors.mjs';

const LINES = { attack: 'Attack LV', speed: 'Speed  LV', charge: 'Charge LV', reg: 'Reg.Mem ', mega: 'MegaChip ', giga: 'GigaChip ', shot: 'Pwr ChargeS', none: 'None', say: 'Here is my status.' };

export function createStatusUI({ getBank, navi: own, stats: ownStats, guest = () => null, onExit }) {
  let navi = own, stats = ownStats, G = null; // G: a temporary story Navi (F143)
  const who = () => { G = guest(); navi = G ? { parts: [], parts2: [], player: G.playerNavi } : own; stats = G ? () => G.st : ownStats; };
  let page = 0, scroll = 0, slide = 0, top = 0;
  const programs = () => [...new Set([...navi.parts, ...(navi.parts2 || [])].map(p => programOf(p.id)).filter(P => P && !P.cross && !P.regUp).map(P => P.name))];

  function input(k) {
    if (k === 'left' && page === 1) page = 0;
    else if (k === 'right' && page === 0) page = 1;
    else if ((k === 'l' || k === 'r') && page === 1) top = Math.max(0, Math.min(Math.max(0, programs().length - 4), top + (k === 'r' ? 4 : -4)));
    else if (k === 'b') { page = 0; scroll = 0; onExit(); }
  }
  function tap(x, y) {
    if (y < 16) return onExit();
    if (x < 40) input('left'); else if (x > 200) input('right');
  }
  function text(g, str, x, y, kind = 'bold') {
    const S = getBank()?.menus?.status;
    if (S?.text) g.drawImage(S.text(kind, str), x, y); else { g.fillStyle = '#fff'; g.font = '8px monospace'; g.fillText(str, x, y + 11); }
  }
  function draw(g) {
    const bank = getBank(), S = bank?.menus?.status;
    who(); g.save(); g.imageSmoothingEnabled = false;
    if (!S) { g.fillStyle = '#000'; g.fillRect(0, 0, 240, 160); text(g, 'Import a BN6 ROM', 40, 70); g.restore(); return; }
    const s = stats(), want = page * 256;
    scroll += Math.sign(want - scroll) * Math.min(32, Math.abs(want - scroll)); // the pages slide (BG2 scroll)
    g.drawImage(S.frame, 0, 0);
    g.save(); g.translate(-scroll, 0);
    g.drawImage(S.pages, 0, 0);
    // MegaMan page
    const hpMax = G ? G.hp : megamanMaxHp(s); // dark power's max HP loss (src/battle/karma.mjs)
    g.drawImage(S.hpBox.left, 10, 16);
    for (let i = 1; i < 10; i++) g.drawImage(S.hpBox.fill, 10 + 8 * i, 16);
    g.save(); g.translate(10 + 8 * 11, 16); g.scale(-1, 1); g.drawImage(S.hpBox.left, 0, 0); g.restore();
    const num = (n, right) => String(n).split('').reverse().forEach((d, i) => g.drawImage(S.hpDigits[+d], right - 8 * (i + 1), 16));
    num(hpMax, 50); g.drawImage(S.hpDigits[10], 50, 16); num(hpMax, 90);
    const form = s.cross && !s.formError ? (s.chaos ? { ...FORMS.value[s.cross], chaos: true } : FORMS.value[s.cross]) : null; // MegaMan in the form his Navi Customizer makes (app addition)
    g.save(); g.beginPath(); g.rect(12, 35, 88, 57); g.clip(); // inside MegaMan's box (the Falzar wings reach past it)
    const nn = navi?.player === 'normal' && bank.has?.('normalnavi'); // Normal Navi in its colour program's colours (owner, 3 Dec 2026)
    const KL = karmaLook(bank, LINK_NAVIS.value.find(n => n.name === navi?.player)?.key || null, loadKarma(), s.formError ? null : s.cross); // karma's look (Evil: the DS colours)
    const Ln = LINK_NAVIS.value.find(n => n.name === navi?.player), worn = Ln && form && linkFormOf(Ln.name, form.name)?.worn && formDrawn(form, bank), li = Ln && !worn && (bank.get?.(KL.key, KL.pal)?.idle || bank.get?.(Ln.key)?.idle); // a Link Navi: its own battle sprite
    const drawn = !!li || (!nn && (form || !KL.pal) && drawForm(g, bank, form, 56, 84, performance.now() / 16.7 | 0));
    if (li) { const f = frameAt(li, performance.now() / 16.7 | 0), k = Math.min(1, 46 / Math.max(1, f.originY)); // a tall Navi scaled to fit the box (owner, 12 Dec 2026)
      g.drawImage(f.image, 56 - f.originX * k, 84 - f.originY * k, f.image.width * k, f.image.height * k);
      const cape = Ln.cape && (bank.get?.(Ln.cape.key, KL.pal) || bank.get?.(Ln.cape.key))?.[Ln.cape.role]; // BN4.5 Bass's cloak over his standing pose
      if (cape) { const c = frameAt(cape, performance.now() / 16.7 | 0); g.drawImage(c.image, 56 - c.originX, 84 - c.originY); } }
    g.restore();
    if (nn) { const idle = bank.get('normalnavi', nnPalette(s.formError ? null : s.cross))?.idle; if (idle) { const f = frameAt(idle, performance.now() / 16.7 | 0); g.drawImage(f.image, 56 - f.originX, 84 - f.originY); } } else
    if (!drawn) {
      const idle = bank.get?.('megaman', KL.pal)?.idle;
      if (idle) { const f = frameAt(idle, performance.now() / 16.7 | 0); g.drawImage(f.image, 56 - f.originX, 84 - f.originY); }
    }
    [`${LINES.attack} ${s.attack + 1}`, `${LINES.speed} ${s.speed + 1}`, `${LINES.charge} ${s.charge + 1}`, LINES.shot].forEach((l, i) => text(g, l, 136, 24 + 16 * i));
    // Folder page
    const P = 256;
    [[LINES.reg, s.reg, true], [LINES.mega, s.mega], [LINES.giga, s.giga]].forEach(([l, n, mb], i) => {
      text(g, l.trim(), P + 24, 24 + 16 * i, 'thin');
      const v = String(n), right = P + (mb ? 96 : 112);
      text(g, v, right - 8 * v.length, 24 + 16 * i, 'thin');
      if (mb && bank.menus.regMB) g.drawImage(bank.menus.regMB, P + 98, 28 + 16 * i);
    });
    const names = programs();
    for (let i = 0; i < 4; i++) text(g, names[top + i] ?? LINES.none, P + 136, 24 + 16 * i, 'thin');
    g.restore();
    // page arrow (sprite tiles 0x24E–0x250): right on the MegaMan page, left on the Folder page
    if (scroll === want) {
      const a = S.pageArrow[(performance.now() / 120 | 0) % 3];
      if (page === 0) g.drawImage(a, 230, 52);
      else { g.save(); g.translate(10, 52); g.scale(-1, 1); g.drawImage(a, 0, 0); g.restore(); }
    }
    // the chatbox (BG0 rows 12–19) with MegaMan's mugshot
    g.drawImage(S.chatbox, 0, 96);
    const nnMug = navi?.player === 'normal' && bank.has?.('mugshotnormalnavi'); // Normal Navi: its BN4 mugshot in its colour program's colours (owner, 3 Dec 2026)
    const nc = nnMug ? nnColorsOf(s.formError ? null : s.cross) : null, ms = nc && nnMugSwap(nc.main, nc.accent);
    const L = LINK_NAVIS.value.find(n => n.name === navi?.player), lm = L && bank.linkMug?.(L.ow); // a Link Navi: its own BN6 mugshot (owner, 5 Dec 2026)
    const face = lm ? [lm] : nnMug ? bank.get('mugshotnormalnavi', ms ? { base: 0, swap: ms } : 0)?.face : bank.get?.('mugshotmegaman')?.face;
    if (face) { const f = face[0]; g.drawImage(f.image, 26 - f.originX, 130 - f.originY); }
    text(g, LINES.say, 52, 108, 'chat');
    if (G) text(g, G.name, 52, 124, 'chat'); else if (s.formError) text(g, 'Form: ERROR', 52, 124, 'chat'); // app addition: the form the Navi Customizer makes
    // a Link / Team Navi: no form line (owner, 8 Dec 2026)
    else if (navi?.player === 'normal') text(g, `Form: ${NN_COLORS.value[s.cross]?.label || 'Wood'}`, 52, 124, 'chat');
    else if (s.cross) { const T = `${s.chaos ? 'Chaos ' : ''}${linkFormOf(navi?.player, s.cross)?.title || formTitle(s.cross)}`; text(g, T.length > 17 ? T : `Form: ${T}`, 52, 124, 'chat'); } // a long name (Gold / Silver MegaMan Cross) fills the line by itself
    if (!G) { const k = loadKarma(); text(g, `Karma: ${KARMA_LABEL[karmaBand(k)]}`, 52, 140, 'chat'); } // app addition, always shown (owner, 6 Dec 2026); no number (owner, 8 Dec 2026)
    g.restore();
  }
  return { input, tap, draw };
}
