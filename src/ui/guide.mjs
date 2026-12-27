// Recommendations: how the selected Navi / Cross / Soul / Beast plays, built from the same rules data the battle uses
// (data/rules.mjs FORMS, SOUL_CHIP, SOUL_BLEFT, SOUL_PASSIVE, FORM_CHIP_BONUS, CHIP_CHARGE), so the numbers match the game.
import { linkFormOf } from '../../data/link-navis.mjs';
import { FORMS, formTitle, BASS_CROSS, SOUL_CHIP, SOUL_BLEFT, SOUL_PASSIVE, FORM_CHIP_BONUS, CHIP_CHARGE, BEAST_CLAW, BEAST_BUSTER } from '../../data/rules.mjs';
import { CHARGE_TIMES } from '../battle/engine.mjs';

const WEAK_TO = { fire: 'aqua', aqua: 'elec', elec: 'wood', wood: 'fire' };
const sec = f => (f / 60).toFixed(2).replace(/0$/, '') + ' s';
const cap = s => s[0].toUpperCase() + s.slice(1);

// Buttons as in the games: B is the buster (hold to charge), A uses a chip (hold to charge it in a form).
// What each charge shot does, in a line (the behaviour simulated in src/battle/engine.mjs).
const SHOT = {
  ...Object.fromEntries(Object.entries(FORMS.value).filter(([, F]) => F.style && F.shot).map(([n, F]) => [n, F.style.typeName === 'Shadow' ? 'Invis: you turn invisible for 80 frames (no damage).' : { Elec: 'ZapRing: a ring down your row that paralyses the enemy it hits.', Heat: 'Flamethrower: fire over the 3 panels ahead for 30 frames.', Aqua: 'Bubbler: bursts on the first enemy in your row and the panel behind it.', Wood: 'Tornado: a twister two panels ahead, a hit every 4 frames.' }[F.style.elementName] + ' Damage by style level (Attack 1–2 / 3–4 / 5).'])),
  GoldBassCross: 'ShootingBuster: 9 rapid shots spread over your row and the rows above and below, so your own row takes 3 of them.',
  SilverBassCross: 'HellzRolling: a wheel drops onto the first enemy panel ahead, grinds an enemy there up to 3 times, then rolls on, curving toward enemies.',
  HeatCross: 'A flamethrower on the two panels ahead.',
  ElecCross: 'A thunder doll in front that zaps down the row and paralyzes.',
  SlashCross: 'A sword wave that travels down the row.',
  EraseCross: 'A beam that sweeps the panels ahead in the row.',
  ChargeCross: 'A fire dash straight down the row.',
  SpoutCross: 'A fast aqua shot at the first enemy in the row.',
  TomahawkCross: 'A wide wood swing on the panels ahead.',
  TenguCross: 'A wind gust over the column ahead that also blows enemies back.',
  GroundCross: 'Leaps in front of the nearest enemy in the row and drills it three times.',
  DustCross: 'A crusher that rolls down the row.',
  ProtoSoul: 'A WideSword slash (the column of three ahead).',
  ShadowSoul: 'A LongSword slash (the two panels ahead).',
  TomahawkSoul: 'A wide wood swing (2×3) on the panels ahead.',
  ColonelSoul: 'A slash on the first enemy in the row (or 3 ahead) and the two panels diagonally behind it.',
  SearchSoul: 'Locks on to the nearest enemy and fires five shots.',
  GyroSoul: 'A tornado that sweeps the three panels ahead; the far panel is hit three times.',
  NapalmSoul: 'Three fire shots down the row; each hits the panel and the one behind it.',
  MagnetSoul: 'Pulls the row toward you, then a paralyzing elec field on the panel ahead.',
  MeddySoul: 'Throws a capsule 3 panels ahead; it bursts down that column if it lands on an empty panel.',
  NumberSoul: 'Throws a die 3 panels ahead; it bursts in a 3×3 for its number × the damage.',
  KnightSoul: 'A ball on a chain that circles around you once.',
  ToadSoul: 'Paralyzing notes that hop down the field toward the nearest enemy.',
  RollSoul: 'A shot down the row.',
  GutsSoul: 'A punch on the panel ahead.',
  WindSoul: 'A gust on the column ahead that pushes enemies back.',
  FireSoul: 'A flame on the panel ahead.',
  ThunderSoul: 'An elec ball down the row.',
  MetalSoul: 'A huge fist on the panel ahead that cracks the panel.',
  AquaSoul: 'An aqua shot down the row.',
  WoodSoul: 'A wood attack two panels ahead.',
  JunkSoul: 'Dims the screen and throws every field object at the nearest enemy (needs an object on the field).',
};
const CHARGED_CHIP = { // Crosses: holding the chip button (CHIP_CHARGE by A power attack)
  0x0D: 'Charged no-icon chips also paralyze.', 0x11: 'Charged sword chips become a sword wave.', 0x1F: 'Charged aqua chips do double damage.',
  0x20: 'Charged wood chips do double damage.', 0x18: 'Charged break chips first drop three rocks on enemies.',
};
const BLEFT = {
  TenguCross: 'B+Left: fan gusts down every row (then a short chip lockout).', DustCross: 'B+Left: a vacuum that pulls enemies in.',
  ProtoSoul: 'B+Left: Reflect — a short guard that sends 50 back at the attacker.', MagnetSoul: 'B+Left: holds every enemy in your row still for 2 s.',
  ShadowSoul: 'B+Left: a half-second guard; a hit taken becomes a log and a shuriken counter for 50.',
};
const PASSIVE = p => [
  p.floatShoes && 'Floats: cracked panels don\'t break under you, and panel effects don\'t apply.',
  p.airShoes && 'Can step onto broken panels.',
  p.seaWalk && 'Sea panels don\'t hold you.',
  p.magnetWalk && 'Magnet panels don\'t push you.',
  p.noStatus && 'Immune to paralysis, freezing, bubbles, blindness and confusion.',
  p.frontInvuln && 'Using an attack chip while the panel in front isn\'t yours makes you invincible for ' + sec(p.frontInvuln) + '.',
  p.lava && `Standing on lava powers up your next attack chip by +${p.lava} (and cools the panel).`,
  p.bomb && 'A fully charged fire chip becomes a napalm bomb on the nearest enemy that also hits the 8 panels round it.',
  p.vs && 'In VS battles the opponent\'s HP is shown and his invisibility is cancelled.',
  p.chipHeal && `Every chip you use (not a recovery chip) heals a tenth of your max HP.`,
  p.noIcon && `No-icon${p.icons?.includes('cursor') ? ' and cursor' : ''} attack chips +${p.noIcon}.`,
  p.mash && `Mash B ${p.mash.presses} times quickly for a machine gun: ${p.mash.rounds} shots of ${p.mash.damage}.`,
  p.wind && `Wind attack chips +${p.wind}.`,
  p.buster && `The buster fires an AirShot (${p.buster} damage) that pushes enemies back.`,
  p.grassPanels && 'At the start the middle row and four more panels turn to grass (fire attacks there hit harder).',
  p.paralyzeChips && 'Elec and no-icon attack chips paralyze.',
  p.breakBuster && 'The buster is a breaking shot: double damage to enemies weak to break, and it frees frozen ones.',
  p.grassPanels && 'Lava heals you 50 HP instead of burning you (the panel turns normal).',
  p.grassHeal && 'Standing on grass heals 1 HP every frame. A wood chip followed by a no-icon attack chip merges them into one wood attack.',
].filter(Boolean);

export function guideHTML(formName, stats) {
  const f = formName ? FORMS.value[formName] : null, n = Math.min(5, 1 + (stats.attack || 0) + (f?.bonus || 0)), lvl = stats.charge || 0;
  const out = [], h = t => out.push(`<h3>${t}</h3>`), p = t => out.push(`<p>${t}</p>`), list = a => a.length && out.push('<ul>' + a.map(x => `<li>${x}</li>`).join('') + '</ul>');
  const title = f ? linkFormOf(stats.player, f.name)?.title || formTitle(f.name) : 'MegaMan';
  const kind = !f ? 'Base form' : f.style ? 'Style (BN3)' : f.bass ? 'Patch Card (BN5)' : f.soul ? `Double Soul (BN${f.soul.game.slice(2)})` : f.tf >= 11 ? 'Beast Out' : 'Cross';
  out.push(`<div class="guide-title"><b>${title}</b><span>${kind}</span></div>`);
  const el = f?.element;
  p(el ? `Element <b>${el}</b>: ${WEAK_TO[el]} attacks do double damage to you.` : 'No element: no elemental weakness.');
  if (f?.weak) p(`Also weak to <b>${f.weak}</b> attacks (double damage).`);

  if (f?.style) {
    const T = f.style.typeName, A = {
      Guts: 'Buster Attack +1, and Attack+1 parts go up to level 10. Tap B five times quickly (each within 10 frames) for the Guts Machine Gun: six buster shots.',
      Custom: 'Custom +1: one more chip in the Custom screen.',
      Team: 'Mega Chip limit +1 in your folder.',
      Shield: 'Starts every battle behind a 10 HP Barrier. With a Shield or Reflect program, a hit blocked in the first 9 frames of B+Left gives back a tenth of your max HP.',
      Ground: 'Your buster shots and charge shots crack the panel they hit.',
      Shadow: 'Your charge shot turns you invisible for 80 frames instead of attacking.',
      Bug: 'Each battle draws one bad bug (the buster jams 3 shots in 8, you drift up or down on your own, or you lose 1 HP every 32 frames) and two good ones (a maxed buster, 600 frames invisible, a 100 HP barrier, or Custom 10).',
      Hub: 'Half max HP. Buster Attack doubled with Speed held at 1, SuperArmor, 10 chips in the Custom screen, Mega limit 8, a 10 HP Barrier at the start and B+Left Shield. ' + (stats.player === 'Bass' ? 'Bass keeps his own charge shot, and it grows with the doubled Attack.' : 'Charges MegaMan\'s own shot.') + ' (BN2\'s HubStyle.)',
    }[T];
    p(`<b>${T} Style</b> (BN3): ${A}`);
  }
  h('Buster');
  const busterDmg = 1 + (stats.attack || 0) + (f?.bonus || 0);
  if (f && f.tf >= 11 && f.tf <= 22) {
    const fal = f.bButton === 3;
    p(fal ? `Hold B for rapid feathers every ${BEAST_BUSTER.value.falzar.every} frames, every 2nd and 3rd as a spread of three; ${Math.min(5, busterDmg)} each.`
      : `Hold B for rapid shots every ${BEAST_BUSTER.value.gregar.every} frames, ${Math.min(5, busterDmg)} each. Beasts have no charge shot.`);
  } else {
    p(`Tap B: ${busterDmg} damage a shot (Attack level ${1 + (stats.attack || 0)}${f?.bonus ? ' +1 from the form' : ''}). Speed level ${1 + (stats.speed || 0)} sets how fast you can fire again.`);
    if (f?.bass) p('TripleBuster: each shot also fires up and down a row from the panel ahead. An enemy on the panel right in front takes all three.');
    if (f?.shot) {
      const dmg = f.shot.base + f.shot.step * n, t = f.shot.times[lvl];
      h('Charge shot');
      p(`Hold B for ${t} frames (${sec(t)}, Charge level ${lvl + 1}), then let go.`);
      if (f.shot.levels) p(`${SHOT[f.name]}${f.shot.levels[0] ? ` <b>${f.shot.levels.join(' / ')}</b>${f.shot.element ? ' ' + f.shot.element : ''} damage by style level — yours is <b>${stats.weapLv || 1}</b> (each WeapLV+1 part adds one, up to 3).` : ''}`);
      else p(`${SHOT[f.name] || 'The form\'s own attack.'} <b>${dmg}</b>${f.shot.element ? ' ' + f.shot.element : ''} damage` +
        (f.shot.step ? ` (${f.shot.base} + ${f.shot.step} × Attack level, up to 5).` : ' (fixed — it doesn\'t grow with Attack).'));
    } else {
      h('Charge shot');
      p(`Hold B for ${CHARGE_TIMES[lvl]} frames (${sec(CHARGE_TIMES[lvl])}) for a charged shot: ${10 * busterDmg} damage (10 × Attack level).`);
    }
  }

  const chip = [];
  if (f?.soul && SOUL_CHIP.value[f.name]) {
    const C = SOUL_CHIP.value[f.name];
    chip.push(`Hold A for ${C.frames} frames on a <b>${(C.icons || [C.icon]).map(i => i === 'none' ? 'no-icon' : i).join(' or ')}</b> chip to charge it${C.double ? ': double damage' : C.flame ? `: it becomes a ${C.flame}-damage flamethrower` : ''}.` +
      (C.sword === 'step' ? ' Sword chips step two panels forward first.' : C.sword === 'behind' ? ' Sword chips warp behind the first enemy and slash from behind.' : ''));
  }
  if (f && !f.soul && f.tf < 11 && CHARGED_CHIP[f.a]) chip.push(`Hold A for ${CHIP_CHARGE.value[f.a] ?? 20} frames: ${CHARGED_CHIP[f.a]}`);
  if (f && f.tf >= 11 && f.tf <= 22) chip.push(`Hold A for ${BEAST_CLAW.value.charge} frames on a no-icon chip: the chip is spent for the Beast's own attack (claw, or the Beast Cross attack).`, 'Chips lock on: you jump to the target, use the chip and jump back.');
  for (const [tfs, icon, plus] of FORM_CHIP_BONUS.value) if (f && tfs.includes(f.tf)) chip.push(`${cap(icon)} attack chips +${plus}.`);
  if (f && f.tf >= 11 && f.tf <= 22 && !FORM_CHIP_BONUS.value.some(([t]) => t.includes(f.tf))) chip.push('No-icon attack chips +30.');
  if (f?.name === 'NumberSoul') chip.push('No-icon attack chips +10.');
  if (f?.name === 'NapalmSoul') chip.push('Fire attack chips +40 (unless you charge them).');
  if (chip.length) { h('Chips'); list(chip); }

  const B = f?.bass, extra = [...(BLEFT[f?.name] ? [BLEFT[f.name]] : []), ...(f?.soul && !B ? PASSIVE(SOUL_PASSIVE.value[f.name] || {}) : []),
    ...(B ? [B.hpPlus ? `HP +${B.hpPlus}.` : `HP +${B.hpPct}%.`, B.flags.includes('superArmor') ? 'SuperArmor: hits don\'t knock you out of what you\'re doing.' : 'FloatShoes: cracked, ice, lava, magnet and sea panels don\'t affect you.', `MegaFolder −${B.megaMinus}: 2 fewer MegaChips allowed in the folder.`] : [])];
  if (extra.length) { h('Abilities'); list(extra); }

  h('Tips');
  const tips = [];
  if (f?.shot?.step === 0) tips.push('The charge shot is fixed, so it is strongest early on; at high Attack a Cross or a BN5 Soul hits harder.');
  if (f?.shot && f.shot.times[lvl] <= 50) tips.push('A short charge: weave charge shots between chips.');
  if (f?.shot && f.shot.times[lvl] >= 100) tips.push('A long charge: fire it while the enemy is stuck or busy.');
  const bon = f && FORM_CHIP_BONUS.value.find(([t]) => t.includes(f.tf));
  if (bon) tips.push(`Build the folder around ${bon[1]} chips for the +${bon[2]}.`);
  if (el) tips.push(`Watch out for ${WEAK_TO[el]} attacks: they do double damage to you.`);
  if (!f) tips.push('Equip a Cross or Soul in the Navi Customizer to change how MegaMan plays.');
  if (stats.formError) tips.unshift('<b>Your current Navi Customizer setup can\'t run its form</b> (two forms, or a form and an incompatible Beast).');
  list(tips.length ? tips : ['Charge between chips, and keep moving.']);
  return out.join('');
}
