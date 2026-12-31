// Battle rules for the BN6 ruleset. Every number carries a confidence tag:
//   rom-verified     measured from ROM data (e.g. animation tick counts)
//   recalled         well-known published value, not yet checked in the ROM
//   unverified       estimate/placeholder that must be traced in-game
// Animation-derived timings come from the decoded MegaMan/Mettaur sequences.
export const RULESET = 'bn6';

const v = (value, confidence, note = '') => ({ value, confidence, note });

export const RULES = {
  tickRate: v(59.7275, 'rom-verified', 'one battle step per frame (the main loop waits for VBlank once a pass); the GBA draws 16 777 216 / 280 896 = 59.7275 frames a second, and the app now steps at that rate'),
  field: v({ cols: 6, rows: 3, playerCols: 3 }, 'rom-verified', '_object_getPanelDataOffset: panel X 1–6, Y 1–3 (columns 0 and 7 off the field); ePanelData 8 × 5 entries of 0x20; sides from each panel\'s alliance (flag 0x20), the left three columns MegaMan\'s at the start (sub_800C67C walks them as two blocks of 3)'),
  megamanHp: v(100, 'rom-verified', 'initNaviStats 0x8013438: HP 0x64 at stats +0x3E / +0x40 / +0x42'),
  busterDamage: v(1, 'rom-verified', 'sub_801265A: Attack (0 at start) + byte_80126A4[Navi] (1 for MegaMan) + off_80126B0[form] (0 base), at most 10'),
  busterCooldown: v(10, 'rom-verified', 'sum of candidate buster sequence 9 ticks (4+1+1+4)'),
  chargeShotDamage: v(10, 'rom-verified', '0x8011A7E: (Attack + 1) × 10'),
  chargeDelay: v(10, 'rom-verified', 'sub_8012EBC: held ticks before the charge shows (PwrAtkState 1, the charging aura)'),
  chargeTime: v(100, 'rom-verified', 'DeterminePowerAttackChargeTime: powerAttackChargeTimes_8020404[BPwrAtk 1 (Navi stat +5 at start) × 10 + Charge 0 × 2] = 100 (then 90/80/70/60 for Charge 2–5)'),
  moveVanishTicks: v(4, 'rom-verified', 'candidate vanish sequence 4 = 1+1+1+1'),
  moveAppearTicks: v(4, 'rom-verified', 'candidate appear sequence 3 = 1+1+1+1'),
  flinchTicks: v(28, 'rom-verified', 'candidate flinch sequence 1 = 4+2+2+2+2+4+5+3 (fits observed hitstun feel; trace pending)'),
  invincibleTicks: v(120, 'rom-verified', 'sub_801A5EE: FlashingInvisTimer 0x78 from the hit (hit modifier bit 2 → flag2 2), counted while the battle runs; sub_801A648: some hits end it early (not modelled)'),
  customGaugeTicks: v(512, 'rom-verified', 'gauge 0x4000, +0x20 a frame (0x801BE70, 0x801DFB8); FastGauge 0x40 / SlowGauge 0x10 (0x80141A0)'),
  chipParalyzeTicks: v(90, 'rom-verified', 'status 0x10 (off_80209EC group 1: flag2 0x8, timer at collision +0x1C): WhiCapsl (sub_8019F44: damage bit 15 → status 0x10, hit modifier 1), Thunder / DarkThnd params[2] = 0x10, ElcPuls1, Sensor\'s laser'),
  maxHand: v(8, 'rom-verified', 'sub_802A40C: the draw is capped at 8; 10 only with NumbrOpn (stat 0x61 = 1, navicust_NCP_NumbrOpn)'),
  firstBarrierHp: v(10, 'rom-verified', 'FstBarr sets Navi stat 6 = 1 (navicust_NCP_FstBarr); the battle starts with barrier type 1 (loc_80138D2 → sub_801A7CC): byte_8020B2C[1] = 10 HP'),
  handSize: v(5, 'rom-verified', 'initNaviStats: CustomLevel (stat 0xA) = 5; sub_802A40C draws that many'),
  maxSelect: v(5, 'rom-verified', 'custom screen: no pick once NumChipsSelected (S20364C0 +8) reaches 5 (sub_8028D6C; the code-match check 0x8028F40 uses the same limit)'),
  folderSize: v(30, 'rom-verified', 'sub_802945A: the folder list is 0x1E chips'),
};

export const val = key => RULES[key].value;

// Navi Customizer bugs in battle (bug table byte_813CC18 → Navi stats; levels 1–3 = min(bug count, 3); BugStop clears all).
// Emotions (base MegaMan). Mood = Navi stat 0x0E (0x80 normal, 0xFF Full Synchro); possiblyGetBattleEmotion_8015B64:
// Anger timer → Angry, AIData 0x32 → Tired, mood 0xFF → Full Synchro, else Normal. Window face byte_801E6F4.
export const EMOTION = {
  synchro: v('a counter hit (hitting an enemy during its counter window) gives Full Synchro: mood 0xFF', 'rom-verified', 'sub_801A200: collision flag 0x8000 on the hit → sub_8015BEC(attacker, 0xFF), base form or 0xB/0xC only'),
  counterWindow: v(16, 'rom-verified', 'object_setDefaultCounterTime: 0x10 frames, set by enemies as an attack starts'),
  counterStates: v('each enemy opens its own window at its own moment and for its own length (e.g. Mettaur 30 frames, 14 frames into the swing; Cragger 60 as it throws); Catack, Champy, WindBox, Trumpy, OldStove, Kettle and HoneyBomber never open one', 'rom-verified', 'every object_setCounterTime call in the virus AI (0x8109DEC … 0x8115CF8), listed in the virus-AI audit'),
  counterByChip: v('only attacks with a stamina value counter: chips do (0xA), the buster and the charge shot do not (0)', 'rom-verified', 'collision 0x300735A: counter needs the attack\'s byte 7 & 0x7F and not 0x80; buster / charge shot Unk_0a = 0 (0x8011A44, 0x8011AC4) and the shot gets the damage only (0x80EBE76 → sub_800FAAC); chips 0xA (0x8009164 area, asm00_1)'),
  hitLowersMood: v('each hit lowers the mood by the attack\'s stamina value, not its damage (at least 1 is left), so any flinching hit ends Full Synchro; the app still subtracts the damage, which ends it the same way', 'rom-verified', 'sub_8015C12 with collision +0x8E, which sums the attacker\'s byte 7 & 0x7F (0x300739E)'),
  boost: v('a chip with flag byte 9 bit 2 does double damage under Full Synchro or Angry; Full Synchro then drops to Normal (mood 0x80), Angry ends', 'rom-verified', 'sub_8012A38 marks the damage 0x8000 (r6 = 1 Full Synchro, 2 Angry); 0x8012866 sets mood 0x80 / calls sub_80143A6'),
  angryAfter: v({ paralyzed: 120, bigHit: 300 }, 'rom-verified', 'sub_80142DC (base MegaMan only): ≥ 0x78 frames held by status (flag 0xC00) or collision 0x80 / 2 ≥ 0x96 (read as the hit\'s damage ≥ 300, recalled) → Angry'),
  angryFrames: v(600, 'rom-verified', 'sub_8014326: Anger = 0x96 << 2'),
  tired: v('Tired: no Full Synchro or Angry while it lasts', 'rom-verified', 'sub_801445C blocks sub_8015BEC and sub_80143CE'),
  bugEvery: v(60, 'rom-verified', 'emotion bug (type 2, stat 0x24) sub_8013DA0: every 0x3C frames, base form, Beast Out counter (stat 0x21) above 0'),
  bugTable: v([0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 2, 3], 'rom-verified', 'byte_8013E44: entries equal to the current emotion become Normal (or Tired from Normal); 0 Normal (mood 0x99), 1 Tired, 2 Angry, 3 Full Synchro (mood 0xFF) via dword_8013E54'),
  beastCounter: v(3, 'rom-verified', 'initNaviStats 0x8013438: BeastOutCounter (stat 0x21) = 3 at the start of a battle'),
  faces: v({ normal: 0, angry: 1, tired: 2, synchro: 3 }, 'rom-verified', 'byte_801E6F4 = [0, 2, 3, 1, 5, 4] by emotion code'),
};

// Bubbled (N1GP wiki, Status effects): stuck until it wears off or an attack lands; Elec does double; mashing shortens it.
export const BUBBLE = {
  frames: v(150, 'rom-verified', 'status 0x6N (off_80209EC group 6: timer field +0x2C) = 150 for every level; the timer clears the bubble (0x800E820)'),
  sources: v('StarFish bubbles (t3 0x3D, status 0x60)', 'rom-verified', '0.56.0 linked StarFish through hit modifier 3, which 0.61.0 showed is the ordinary hit; the real source is the bubble object\'s status 0x60 (object_setCollisionStatusEffect1). Puffy\'s t3 0x6 sets no status'),
};

export const BUGS = {
  processing: v('every move slides MegaMan as far as he can go in the pressed direction', 'rom-verified', 'type 1 → stat 0x31; sub_80103A8 passes mode 3 to the move (sub_80116AE) → sub_800FA20 walks panels in that direction until one is invalid (sub_800D120)'),
  panelChance: v([0, 2, 3, 4], 'rom-verified', 'type 3 → stat 0x13 = 2/3/4: when MegaMan leaves a panel, (rnd & 7) ≤ stat − 1 cracks it (sub_8013CC4, stat 0x12 = 3 → object_crackPanel)'),
  customTurn: v([0, 4, 3, 2], 'rom-verified', 'type 4 → stat 0x63 (TurnsUntilCustBugActivates) = 4/3/2 (sub_813CD5C/66/70)'),
  customLoss: v('from that custom screen on (the first one is turn 1), it shows turn − value + 1 fewer chips (at least 2); any draw above 8 is used up first', 'rom-verified', 'sub_802A40C: turn counter BattleState +7 is raised before the draw (0x8026920), so the first screen is 1; the overflow over 8 (r7) is cut first'),
  busterTable: v([[0, 0], [6, 1], [10, 2], [13, 3]], 'rom-verified', 'type 7 → stats 0x14 / 0x15 (sub_813CDB4/C0/CC); each normal buster shot (power attack 0, megamanChargeShotBPwrAtk_init_8011A26) rolls one of 16 slots (sub_8013D5E): 1 → family 0x33, 2 → family 0x16 (the charge shot), else the normal shot'),
  busterEffect: v('slot 1: a misfire — buster pose, no shot; slot 2: a full charge shot, (Attack + 1) × 10', 'rom-verified', 'family 0x33 sub_80ED764: animation 0xE, sound 0xF8, no projectile, ends after 4 frames; family 0x16 megamanChargeShotAiAttack_80EBE00 with busterBugChargeShotDamageCalcHappensHere_8011A7E'),
  hpDrainFrames: v([0, 40, 35, 30, 25, 20, 15, 10], 'rom-verified', 'type 9 → stat 0x18 += level, stat 0x16 = 3; byte_80102A4[stat 0x18]: 1 HP lost every N frames, never below 1 (sub_8010230); each hit raises stat 0x18 by 1 up to 7 (sub_8013F96)'),
  startStatus: v(['invisible', 'invulnerable', 'blind', 'confused'], 'rom-verified', 'types B (5 colours) / C (6+): stat 0x1A = 9 / 10 → one of four at random (sub_8013E58): sub_8010474 flashing invisibility, object_setInvulnerableTime, BlindTimer + flag2 0x20, CollisionData 0x1E (the confusion timer: its countdown clears OBJECT_FLAGS_CONFUSED 0x8000, sub_800E730)'),
  startStatusFrames: v([300, 600], 'rom-verified', '0x12C for type B, 0x258 for type C (off_80141BC / off_80141C0)'),
  startStatusEffect: v('invisible: attacks pass through, MegaMan flashes; blind: the enemy viruses and Navis are not drawn (their shots, obstacles and field objects still are); confused: the D-pad is reversed (up ↔ down, left ↔ right)', 'rom-verified', 'confusion: playerObject_checkDirectionButtons_800FA54 swaps directions through byte_800FAA4 while flag 0x8000 is set; blind: flag 0x2000 on MegaMan → blindVisualHandledHere_8016934 (called from the generic Navi AI ai_eventuallyRunsAIAttack_801AF44 and virus hook battle_801B1C4, plus Dragon and SnakeArm) clears the visible flag of every object of the other alliance; sub_800EB6C does the same for 13 effect objects (charge glow, some t1 copies, t4 0x6 / 0x7 / 0xC / 0x3E); invisible flags 0x202 make it flicker on timer bit 2'),
  noEffect: v('type 2 (emotion), 5 and 6 (encounters), 8 (VS-only helpers): no battle effect in the app', 'rom-verified', '5 → 0x28 and 6 → 0x26 (asm29 encounters), 8 → stat 0xD = 0xFF (Rush/Beat/Tango, sub_8010660); type A (stat 0x62) is used by no program'),
};

// Chips: names, codes, damage, element, class and MB come from the ROM (data/bn6-chips.mjs).
// CHIP_BEHAVIOUR says what each chip does in battle; chips not listed here can be picked but do nothing yet.
// Families share a behaviour; the number in a Recov name is its heal.
// The game's hit areas (PanelOffsetListsPointerTable 0x8019B78, all 0x2F lists, read from the ROM): (dx, dy) from the panel in front of
// the attacker. Chip actions pass the area number as the collision region's Param1 (CollisionData Region).
// Status effects (sub_801A554): status 0xGN → off_80209EC[G − 1][N] = flag2, frames, timer field (ROM, both versions).
export const PROGRAM_ADVANCES = [ // off_802BCB0 (sub_8029520, both versions): [PA, kind, count, chips]; codes: one chip ×count with
  // consecutive codes (one * allowed, sub_80295C8); chips: these chips in this order (sub_802961A; the custom screen already
  // needs one code or *). Tried from each start position in the selection, table order; the first match is used.
  // BN1 Program Advances (0x807C9BC: five chips; 0x807C828: three; 0x807C974: four). Their five-chip recipes are tried first, as a
  // longer combination than any newer game's; the rest come after the newer games' (BN6 / BN5 recipes win on the same chips).
  // BN1 lists exact codes (Cannon A–E, HiCannon F–J …); here any consecutive codes do (app rule, as BN6's code PAs).
  ["O-Canon1", "codes", 5, ["Cannon"]], ["O-Canon2", "codes", 5, ["HiCannon"]], ["O-Canon3", "codes", 5, ["M-Cannon"]],
  ["O-Spread", "codes", 5, ["Spreader"]], ["O-Raton1", "codes", 5, ["Ratton1"]], ["O-Raton2", "codes", 5, ["Ratton2"]],
  ["O-Raton3", "codes", 5, ["Ratton3"]], ["O-Arrow", "codes", 5, ["TriArrow"]], ["O-Spear", "codes", 5, ["TriSpear"]], ["O-Lance", "codes", 5, ["TriLance"]],
  ["S-Sword", "chips", 5, ["Sword", "Sword", "WideSwrd", "WideSwrd", "LongSwrd"]], ["S-Sword", "chips", 5, ["Sword", "Sword", "WideSwrd", "LongSwrd", "LongSwrd"]], ["S-Sword", "chips", 5, ["Sword", "WideSwrd", "WideSwrd", "LongSwrd", "LongSwrd"]], ["S-Sword", "chips", 5, ["Sword", "Sword", "Sword", "WideSwrd", "LongSwrd"]], ["S-Sword", "chips", 5, ["Sword", "WideSwrd", "WideSwrd", "WideSwrd", "LongSwrd"]], ["S-Sword", "chips", 5, ["Sword", "WideSwrd", "LongSwrd", "LongSwrd", "LongSwrd"]],
  ["S-Quake", "chips", 5, ["Quake1", "Quake1", "Quake2", "Quake2", "Quake3"]], ["S-Quake", "chips", 5, ["Quake1", "Quake1", "Quake2", "Quake3", "Quake3"]], ["S-Quake", "chips", 5, ["Quake1", "Quake2", "Quake2", "Quake3", "Quake3"]], ["S-Quake", "chips", 5, ["Quake1", "Quake1", "Quake1", "Quake2", "Quake3"]], ["S-Quake", "chips", 5, ["Quake1", "Quake2", "Quake2", "Quake2", "Quake3"]], ["S-Quake", "chips", 5, ["Quake1", "Quake2", "Quake3", "Quake3", "Quake3"]],
  ["LifeSrd", "chips", 3, ["Sword", "WideSwrd", "LongSwrd"]],
  ["LifeSrd", "chips", 3, ["Sword", "WideBlde", "LongBlde"]],
  ["PoisPhar", "chips", 3, ["PoisSeed", "PoisSeed", "Anubis"]],
  ["BodyGrd", "chips", 3, ["AntiNavi", "AntiSwrd", "AntiDmg"]],
  ["DestPuls", "chips", 3, ["ElcPuls1", "ElcPuls2", "ElcPuls3"]],
  ["DblHero", "chips", 3, ["WideBlde", "LongBlde", "ProtoMnSP"]],
  ["Darkness", "chips", 3, ["VDoll", "VDoll", "Bass"]],
  ["Darkness", "chips", 3, ["VDoll", "VDoll", "BassAnly"]],
  ["SunMoon", "chips", 3, ["Meteors", "Atk+30", "Uninstll"]],
  ["TwinLdrs", "chips", 3, ["ProtoMnSP", "AntiNavi", "Colonel"]],
  ["TwinLdrs", "chips", 3, ["ColonelSP", "AntiNavi", "ProtoMan"]],
  ["CrosOver", "chips", 3, ["Django", "Django2", "Django3"]],
  ["MstrCros", "chips", 4, ["FireHit3", "AquaNdl3", "ElcPuls3", "RskyHny3"]],
  ["GigaCan1", "codes", 3, ["Cannon"]],
  ["GigaCan2", "codes", 3, ["HiCannon"]],
  ["GigaCan3", "codes", 3, ["M-Cannon"]],
  ["SuprSpr", "codes", 3, ["WideSht"]],
  ["WideBrn1", "codes", 3, ["FireBrn1"]],
  ["WideBrn2", "codes", 3, ["FireBrn2"]],
  ["WideBrn3", "codes", 3, ["FireBrn3"]],
  ["FlmHook1", "codes", 3, ["FireHit1"]],
  ["FlmHook2", "codes", 3, ["FireHit2"]],
  ["FlmHook3", "codes", 3, ["FireHit3"]],
  ["H-Burst", "codes", 3, ["Spreadr1"]],
  ["H-Burst", "codes", 3, ["Spreadr2"]],
  ["H-Burst", "codes", 3, ["Spreadr3"]],
  ["PitHocky", "codes", 3, ["AirHocky"]],
  ["GreatYo", "codes", 3, ["YoYo"]],
  ["TimeBom+", "codes", 3, ["TimeBom1"]],
  ["TimeBom+", "codes", 3, ["TimeBom2"]],
  ["TimeBom+", "codes", 3, ["TimeBom3"]],
  ["PwrWave1", "codes", 3, ["WaveArm1"]],
  ["PwrWave2", "codes", 3, ["WaveArm2"]],
  ["PwrWave3", "codes", 3, ["WaveArm3"]],
  ["CornFsta", "codes", 3, ["CornSht1"]],
  ["CornFsta", "codes", 3, ["CornSht2"]],
  ["CornFsta", "codes", 3, ["CornSht3"]],
  ["ParaShl", "codes", 3, ["IronShl1"]],
  ["ParaShl", "codes", 3, ["IronShl2"]],
  ["ParaShl", "codes", 3, ["IronShl3"]],
  ["StreamHd", "codes", 3, ["AuraHed1"]],
  ["StreamHd", "codes", 3, ["AuraHed2"]],
  ["StreamHd", "codes", 3, ["AuraHed3"]],
  // BN5 (TP 0x802801C / TC 0x8028020, both alike; sub_80251DC), after BN6's. PileDrvr is skipped with Django (owner); CsmoPris, WildBird, Football and BigNoise
  // are below the others. LifeSrd, GigaCan1-3 and GreatYo have BN6's recipes already. Owner (1 Dec 2026): BN5's own
  // recipes for TimeBom+, PoisPhar, BodyGrd and H-Burst also form those (BN6) PAs.
  ["TimeBom+", "chips", 3, ["TimeBom1", "TimeBom2", "TimeBom3"]],
  ["PoisPhar", "chips", 3, ["BugBomb", "Geddon3", "Anubis"]],
  ["BodyGrd", "chips", 3, ["AntiDmg", "AntiNavi", "Muramasa"]],
  ["H-Burst", "codes", 3, ["Spreader"]],
  // BN5 Navi PAs (owner: SP / DS chips of the Navi; table rows 0x403): two of a chip, then the Navi's SP or DS chip
  ["CsmoPris", "chips", 3, ["Astroid3", "Astroid3", "CosmoMnSP"]],
  ["CsmoPris", "chips", 3, ["Astroid3", "Astroid3", "CosmoMnDS"]],
  ["WildBird", "chips", 3, ["Katana1", "Katana1", "LarkManSP"]],
  ["WildBird", "chips", 3, ["Katana1", "Katana1", "LarkManDS"]],
  ["Football", "chips", 3, ["MrkCan2", "MrkCan2", "GridManSP"]],
  ["Football", "chips", 3, ["MrkCan2", "MrkCan2", "GridManDS"]],
  ["BigNoise", "chips", 3, ["Pulsar3", "Pulsar3", "ShadeMnSP"]],
  ["BigNoise", "chips", 3, ["Pulsar3", "Pulsar3", "ShadeMnDS"]],
  ["SuprSpr1", "codes", 3, ["WideSht1"]],
  ["SuprSpr2", "codes", 3, ["WideSht2"]],
  ["SuprSpr3", "codes", 3, ["WideSht3"]],
  ["InfVulc1", "codes", 3, ["Vulcan1"]],
  ["InfVulc2", "codes", 3, ["Vulcan2"]],
  ["InfVulc3", "codes", 3, ["Vulcan3"]],
  ["Boxer1", "codes", 3, ["FireHit1"]],
  ["Boxer2", "codes", 3, ["FireHit2"]],
  ["Boxer3", "codes", 3, ["FireHit3"]],
  ["ShakPar1", "codes", 3, ["SpShake1"]],
  ["ShakPar2", "codes", 3, ["SpShake2"]],
  ["ShakPar3", "codes", 3, ["SpShake3"]],
  ["CacDanc1", "codes", 3, ["CactBal1"]],
  ["CacDanc2", "codes", 3, ["CactBal2"]],
  ["CacDanc3", "codes", 3, ["CactBal3"]],
  ["PitHoky", "codes", 3, ["AirHoc"]],
  // BN4 (RS 0x80212B8: 35 entries; 0x103 = 3 chips in order, 3 = 3 of a chip with codes in a run), after BN5's. Names are
  // the app's: BN4 Boomer3 = Boomer, AirHoc2 = AirHocky, TimeBomb = TimeBom1, PitHoky1 = PitHoky. BN4 Boomer1 (a 60-power
  // Boomer the app folds into Boomer) can't be told apart, so PitRng1 has no recipe here. P.Driver skipped with Django. DarkNeo forms only with Evil
  // karma (src/battle/karma.mjs), as BN4's needs dark MegaMan.
  // As with BN5 (owner, 1 Dec 2026), BN4's own recipes also form the older PAs (PoisPhar, PitHoky, TimeBom+).
  ["HeatSprd", "chips", 3, ["HeatShot", "Heat-V", "HeatSide"]],
  ["PoisPhar", "chips", 3, ["Hole", "DrkLine", "Anubis"]],
  ["HeatSprd", "codes", 3, ["HeatShot"]],
  ["BubSprd", "codes", 3, ["Bubbler"]],
  ["HeatSprd", "codes", 3, ["Heat-V"]],
  ["BubSprd", "codes", 3, ["Bub-V"]],
  ["HeatSprd", "codes", 3, ["HeatSide"]],
  ["BubSprd", "codes", 3, ["BublSide"]],
  ["FlmCros1", "codes", 3, ["FlmLine1"]],
  ["FlmCros2", "codes", 3, ["FlmLine2"]],
  ["FlmCros3", "codes", 3, ["FlmLine3"]],
  ["PitRng2", "codes", 3, ["Boomer2"]],
  ["PitRng3", "codes", 3, ["Boomer"]],
  ["BstFang1", "codes", 3, ["TwnFng1"]],
  ["BstFang2", "codes", 3, ["TwnFng2"]],
  ["BstFang3", "codes", 3, ["TwnFng3"]],
  ["DarkNeo", "chips", 3, ["DrkLine", "BugChain", "Bass"], { evil: true }], // Evil karma only (owner, 6 Dec 2026; BN4 needs dark MegaMan)
  ["DarkNeo", "chips", 3, ["DrkLine", "BugChain", "BassAnly"], { evil: true }],
  ["PitHoky", "codes", 3, ["AirHoc1"]],
  ["PitHoky2", "codes", 3, ["AirHocky"]],
  ["PitHoky3", "codes", 3, ["AirHoc3"]],
  ["MagShok1", "codes", 3, ["MagBolt1"]],
  ["MagShok2", "codes", 3, ["MagBolt2"]],
  ["MagShok3", "codes", 3, ["MagBolt3"]],
  ["TimeBom+", "codes", 3, ["TimeBom1"]],
  // BN1 three- and four-chip recipes (after the newer games': Z-Canon1–3 = GigaCan1–3, Z-Spread = H-Burst and B-Sword = LifeSrd
  // never form; B-Bomb / S-Bomb need BN1's CrosBomb and B-Wave / S-Wave its wave chips, which the app doesn't have).
  ["Z-Canon1", "codes", 3, ["Cannon"]], ["Z-Canon2", "codes", 3, ["HiCannon"]], ["Z-Canon3", "codes", 3, ["M-Cannon"]], ["Z-Spread", "codes", 3, ["Spreader"]],
  ["Z-Raton1", "codes", 3, ["Ratton1"]], ["Z-Raton2", "codes", 3, ["Ratton2"]], ["Z-Raton3", "codes", 3, ["Ratton3"]],
  ["Z-Arrow", "codes", 3, ["TriArrow"]], ["Z-Spear", "codes", 3, ["TriSpear"]], ["Z-Lance", "codes", 3, ["TriLance"]],
  ["B-Sword", "chips", 3, ["Sword", "WideSwrd", "LongSwrd"]], ["B-Quake", "chips", 3, ["Quake1", "Quake2", "Quake3"]],
  ["PwrCanon", "chips", 4, ["ShotGun", "CrossGun", "Spreader", "M-Cannon"]],
];
// Counter hits (bn6f): an attack whose collision byte 7 (StaminaDamageCounterDisabler) has a value in its low 7 bits and not
// 0x80 hits during the target's counter window (object_setCounterTime) → collision flag 0x40 (0x3007360). sub_800EB26 then
// sets status 0x12 (paralysis, 150 frames) unless the target is bubbled (0x60–0x65) and clears flag2 6 (no flinch, no flash);
// sub_801A45C gives the attacker Full Synchro. Chips: ChipData +0xA (e.g. Cannon 0x1E and Vulcan 0x0A counter; Navi chips 0x8A, Magnum 0x94 and support
// chips 0 don't). The normal buster's is 0; the forms' charge shots carry 0x80 or more, so they don't counter.
export const COUNTER_HIT = v({ status: 0x12 }, 'rom-verified', 'bn6f 0x3007360, sub_800EB26, sub_801A45C; the counter byte is each chip\'s ChipData +0xA (data/bn6-chips.mjs counter)');
// A CPU Navi hit by an attack with hit modifier bit 1 flinches (sub_801AEB0 → flag2 4 → action 3, sub_80174FE: animation 1,
// timer 0x17 → 0x18 frames, then the decision) and with bit 2 flashes, invincible for 0x78 frames (sub_801A5EE). The bits
// come from CHIP_HIT_MOD. ChargeMan only flinches from hits of 40 or more (0x80F651C). The Cybeasts don't.
export const NAVI_FLINCH = v({ flinch: 0x18, flash: 0x78, chargeManMin: 40 }, 'rom-verified', 'bn6f sub_801AEB0, sub_801A5EE, sub_80174FE, ai_eventuallyRunsAIAttack_801AF44; the Navi AI tables (e.g. off_80F2B14) use sub_80174FE as entry 3; the bits from CHIP_HIT_MOD');
// Hit modifiers of the chips' attack objects (the value each object passes to object_setupCollisionData 0x8019FB4, or byte 1
// of sub_8011504's packed argument): bit 1 flinch, bit 2 flash. Read by following each chip's attack family (jumptable
// 0x80EAC60) to the type 3 objects it spawns (object_spawnType3 0x8003358) and their set-up. Listed: the chips whose objects
// all agree on 0 (no flinch, no flash) or 1 (flinch, no flash). Every other chip is taken as 3 (flinch and flash), the value
// of 82 of the 213 type 3 objects; for 176 chips the objects weren't found by this scan.
export const CHIP_HIT_MOD = v({"Vulcan1": 0, "Vulcan2": 0, "Vulcan3": 0, "SuprVulc": 0, "Spreadr1": 0, "Spreadr2": 0, "Spreadr3": 0, "YoYo": 1, "BblStar1": 0, "BblStar2": 0, "BblStar3": 0, "Thunder": 1, "RskyHny1": 1, "RskyHny2": 1, "RskyHny3": 1, "RlngLog1": 1, "RlngLog2": 1, "RlngLog3": 1, "MachGun1": 0, "MachGun2": 0, "MachGun3": 0, "AirHocky": 1, "Tornado": 1, "Static": 1, "CornSht1": 0, "CornSht2": 0, "CornSht3": 0, "CrakShot": 1, "DublShot": 1, "TrplShot": 1, "AuraHed1": 1, "AuraHed2": 1, "AuraHed3": 1, "IronShl1": 1, "IronShl2": 1, "IronShl3": 1, "DarkThnd": 1, "ParaShl": 1, "StreamHd": 1, "H-Burst": 0, "GreatYo": 1, "PitHocky": 1}, 'rom-verified', 'listed chips: bn6f Falzar, objects as above; the default 3 for the rest is an approximation');
export const STATUS_FRAMES = { 0x10: 90, 0x11: 120, 0x12: 150, 0x13: 4, 0x20: 480, 0x21: 720, 0x22: 960, 0x23: 4, 0x30: 480, 0x31: 720, 0x32: 1200, 0x33: 4, 0x40: 2, 0x41: 60, 0x42: 120, 0x43: 4, 0x50: 150, 0x51: 150, 0x52: 150, 0x53: 4, 0x60: 150, 0x61: 150, 0x62: 150, 0x63: 4 };
export const REGIONS = [[], [[0,0]],
   [[0,0], [1,0]],
   [[1,0]],
   [[0,0], [0,-1], [0,1]],
   [[0,-1], [0,1]],
   [[0,0], [1,0], [2,0]],
   [[0,0], [1,0], [2,0], [3,0]],
   [[0,0], [1,0], [2,0], [3,0], [4,0], [5,0]],
   [[0,0], [0,-1], [0,1], [1,0], [-1,0]],
   [[0,-1], [0,1], [1,0], [-1,0]],
   [[0,0], [1,-1], [-1,1], [1,1], [-1,-1]],
   [[1,-1], [-1,1], [1,1], [-1,-1]],
   [[0,0], [1,-1], [1,1]],
   [[1,-1], [1,1]],
   [[0,0], [0,-1], [0,1], [1,0], [-1,0], [1,-1], [-1,1], [1,1], [-1,-1]],
   [[0,-1], [0,1], [1,0], [-1,0], [1,-1], [-1,1], [1,1], [-1,-1]],
   [[0,0], [0,-1], [0,1], [1,0], [1,-1], [1,1]],
   [[0,0], [1,-1], [-1,1]],
   [[0,0], [-1,-1], [1,1]],
   [[0,0], [0,-1], [0,1], [1,0]],
   [[0,0], [1,-1], [1,1], [1,0]],
   [[0,0], [1,-1]],
   [[0,0], [1,1]],
   [[0,0], [0,-1]],
   [[0,0], [0,1]],
   [[0,0], [1,-1], [1,0], [1,1], [2,-1], [2,0], [2,1]],
   [[0,0], [1,-1], [1,0], [1,1], [2,-1], [2,0], [2,1], [3,-1], [3,0], [3,1]],
   [[0,0], [1,-1], [1,0], [1,1], [2,-1], [2,0], [2,1], [3,-1], [3,0], [3,1], [4,-1], [4,0], [4,1]],
   [[0,0], [1,0], [-1,0]],
   [[1,0], [-1,0]],
   [[0,0], [-1,-1], [-1,1]],
   [[0,0], [1,0], [2,0], [3,0], [4,0]],
   [[0,0], [0,-1], [0,1], [1,0], [1,-1], [1,1], [2,0], [2,-1], [2,1], [3,0], [3,-1], [3,1]],
   [[-1,-1], [0,-1], [1,-1], [0,0], [-1,1], [0,1], [1,1]],
   [[0,-1], [1,-1], [2,-1], [3,-1], [4,-1], [5,-1], [0,0], [1,0], [2,0], [3,0], [4,0], [5,0], [0,1], [1,1], [2,1], [3,1], [4,1], [5,1]],
   [[0,-1], [1,-1], [2,-1], [-1,0], [0,0], [1,0], [-2,1], [-1,1], [0,1]],
   [[-2,-1], [-1,-1], [0,-1], [-1,0], [0,0], [1,0], [0,1], [1,1], [2,1]],
   [[-2,-2], [-1,-2], [0,-2], [1,-2], [2,-2], [-2,-1], [-1,-1], [0,-1], [1,-1], [2,-1], [-2,0], [-1,0], [0,0], [1,0], [2,0], [-2,1], [-1,1], [0,1], [1,1], [2,1], [-2,2], [-1,2], [0,2], [1,2], [2,2]],
   [[0,-1], [1,-1], [2,-1], [3,-1], [4,-1], [5,-1], [5,0], [0,1], [1,1], [2,1], [3,1], [4,1], [5,1]],
   [[0,0], [1,0], [2,0], [2,-1], [2,1]],
   [[0,-1], [1,-1], [2,-1], [1,0], [0,1], [1,1], [2,1]],
   [[0,-1], [0,1], [0,0], [1,0], [2,0], [3,0], [4,0], [5,0]],
   [[0,0], [-1,0], [-2,0]],
   [[5,-2], [4,-2], [3,-2], [2,-2], [1,-2], [0,-2], [-1,-2], [-2,-2], [-3,-2], [-4,-2], [-5,-2], [5,2], [4,2], [3,2], [2,2], [1,2], [0,2], [-1,2], [-2,2], [-3,2], [-4,2], [-5,2], [5,-1], [4,-1], [3,-1], [2,-1], [-2,-1], [-3,-1], [-4,-1], [-5,-1], [5,1], [4,1], [3,1], [2,1], [-2,1], [-3,1], [-4,1], [-5,1], [5,0], [4,0], [3,0], [2,0], [-2,0], [-3,0], [-4,0], [-5,0]],
   [[0,0], [0,-2], [0,-1], [0,1], [0,2]],
   [[0,-2], [0,-1], [0,1], [0,2]]];
// Swords (chip family 0x13, sub_80EB776): byte_80EBA18[subfamily] byte 0 is the hit area; the swing hits at frame 12 (Unk_10 0x0C).
// Slash sprite: the game's sword effect, the sequence closest to the area (the per-element blades byte_80EBAD8 are not split out yet).
const SWORD_AREA = [1, 4, 2, 4, 2, 0x11, 0x11, 0x11, 2, 6, 0xB, 0x11, 4, 4, 4, 4];
const SWORD_FX = { 1: 'sword', 4: 'wide', 2: 'long', 6: 'long', 0x11: 'both', 0xB: 'both' };
const sword = (sub, extra = {}) => ({ kind: 'slash', region: SWORD_AREA[sub], area: REGIONS[SWORD_AREA[sub]].map(([dx, dy]) => [dx + 1, dy]),
  slashFx: SWORD_FX[SWORD_AREA[sub]], anim: 'slash', lock: 24, confidence: 'rom-verified', note: `area ${SWORD_AREA[sub]} from byte_80EBA18[${sub}]; lock 24 recalled`, ...extra });

// Chip lockout (rom-verified): `lock` is how long the chip's own action keeps MegaMan busy (its attack family's code). When the
// action ends, sub_801171C copies the chip's LockoutFrames (ChipData +0x14, via AIAttackVars +0x05, sub_80126F6) into
// AIData ChipLockoutTimer; sub_80107D4 counts it down outside time freezes and sub_800A772 refuses another chip until it
// is 0. Moving and the buster are not blocked. Nonzero in BN6: seeds / Lance 10; FireHit, Boomer, GolmHit, JustcOne,
// FullCust, BusterUp, plus chips, arms, SyncTrgr, FlmHook, CornFsta, ParaShl, DestPuls, StreamHd 20; TimeBom, Recov 30;
// AirHocky 50.
export const CHIP_BEHAVIOUR = {
  Cannon:   { kind: 'shot', fx: 'explosion', anim: 'cannon', at: 16, lock: 34, confidence: 'rom-verified', note: 'family 0x14 (sub_80EBC28): first frame, then Unk_10 0 → 0x1D with the shot (sub_80C4FFE) at 0x0F, then 4 frames (sub_80EBD3C)' },
  HiCannon: { kind: 'shot', fx: 'explosion', anim: 'cannon', at: 16, lock: 34, confidence: 'rom-verified' },
  'M-Cannon': { kind: 'shot', fx: 'explosion', anim: 'cannon', at: 16, lock: 34, confidence: 'rom-verified' },
  AirShot:  { kind: 'shot', push: true, fx: 'explosion', anim: 'airshot', at: 6, lock: 22, confidence: 'rom-verified', note: 'family 0x21 (sub_80EC8A0): first frame, shot at Unk_10 = 5, 0 → 0xA, then 0xA frames down (sub_80EC90E)' },
  Vulcan1:  { kind: 'vulcan', hits: 3, gap: 11, lead: 2, anim: 'vulcan', lock: 35, confidence: 'rom-verified', note: '0x80EBF6E: a shot every 11 frames, count from dword_80EBFEC (3/4/5/10); t3 0x12 hitscan, region 2 (target + the panel behind); lock = lead + (hits − 1) × 11 + 11' },
  Vulcan2:  { kind: 'vulcan', hits: 4, gap: 11, lead: 2, anim: 'vulcan', lock: 46, confidence: 'rom-verified' },
  Vulcan3:  { kind: 'vulcan', hits: 5, gap: 11, lead: 2, anim: 'vulcan', lock: 57, confidence: 'rom-verified' },
  SuprVulc: { kind: 'vulcan', hits: 10, gap: 11, lead: 2, anim: 'vulcan', lock: 112, confidence: 'rom-verified', note: 'count 10 (dword_80EBFEC[3])' },
  Sword: sword(0), WideSwrd: sword(1), LongSwrd: sword(2), WideBlde: sword(3), LongBlde: sword(4), LifeSrd: sword(5), DrkSword: sword(6),
  FireSwrd: sword(12, { slashPal: 1 }), AquaSwrd: sword(13, { slashPal: 2 }), ElecSwrd: sword(14, { slashPal: 3 }), BambSwrd: sword(15, { slashPal: 4 }), FtrSword: sword(9), CrosSwrd: sword(10), DblDream: sword(11),
  StepSwrd: sword(1, { step: 2, note: 'area 4 from byte_80EBA18[1]; params[0] = 1: steps 2 panels forward first (sub_80EB79C), back after (recalled)' }),
  Muramasa: sword(8, { damageFromLostHp: true, note: 'area 2; damage code 1020 → sub_8010BD0: MaxHP − HP, at most 0x1F4 = 500' }),
  // GigaCannons (family 0x14, sub 4–6): the Cannon / HiCannon / M-Cannon arm (byte_80EBD2C) and impact area 0xC, the four
  // diagonal panels around the target (byte_80EBD34 → sub_80C4FFE).
  GigaCan1: { kind: 'shot', fx: 'explosion', anim: 'cannon', lock: 30, impact: 0xC, confidence: 'rom-verified', note: 'impact area from byte_80EBD34; lock recalled' },
  GigaCan2: { kind: 'shot', fx: 'explosion', anim: 'cannon', lock: 30, impact: 0xC, confidence: 'rom-verified' },
  GigaCan3: { kind: 'shot', fx: 'explosion', anim: 'cannon', lock: 30, impact: 0xC, confidence: 'rom-verified' },
  // Bombs (family 0x12, sub_80EB628): thrown on frame 9, 40 frames in the air (Timer 0x28), 3 panels ahead (velocity byte_80C5D58);
  // a hole swallows it. Landing area by params[0] (dword_80C5D7C): 0 → area 1, 3 → area 0xF; 2 → the EnergBom object.
  EnergBom: { kind: 'throw', range: 3, flight: 40, release: 9, hits: 3, anim: 'throw', lock: 22, confidence: 'rom-verified', note: 'params[0] = 2 → t3 0x11 (sub_80C68B0 / sub_80C6854): 3 hits on the landing panel, 7 frames apart; lock recalled' },
  MegEnBom: { kind: 'throw', range: 3, flight: 40, release: 9, hits: 3, anim: 'throw', lock: 22, confidence: 'rom-verified' },
  BigBomb: { kind: 'throw', range: 3, flight: 40, release: 9, region: 0xF, anim: 'throw', lock: 22, confidence: 'rom-verified', note: 'params[0] = 3 → area 0xF (3×3) on landing' },
  // Seeds (subfamilies 9 / 12 / 13 → t3 0x4F): the panel type byte_80CE41E[params[0]] = poison / ice / grass over area 0xF, or
  // only the panel hit when it hits someone (sub_80CE3C4).
  PoisSeed: { kind: 'throw', range: 3, flight: 40, release: 9, seed: 'poison', anim: 'throw', lock: 22, confidence: 'rom-verified' },
  IceSeed: { kind: 'throw', range: 3, flight: 40, release: 9, seed: 'ice', anim: 'throw', lock: 22, confidence: 'rom-verified' },
  GrasSeed: { kind: 'throw', range: 3, flight: 40, release: 9, seed: 'grass', anim: 'throw', lock: 22, confidence: 'rom-verified' },
  // Panel shots (family 0x22, sub_80EC960): the area dword_80ECA08[subfamily] = 1 / 2 / 4 is lifted and shot.
  DublShot: { kind: 'crack', region: 2, anim: 'crack', lock: 22, speed: 0.2, wait: 5, confidence: 'rom-verified', note: 'area 2 (front panel + the next); same action as CrakShot (dword_80ECA08 picks the list)' },
  TrplShot: { kind: 'crack', region: 4, anim: 'crack', lock: 22, speed: 0.2, wait: 5, confidence: 'rom-verified', note: 'area 4 (the front column)' },
  // Burners (family 0x27 → t3 0x4): params [life, spread (| 0x80 wide), crack, anim]. A flame on the panel in front lasts `life`
  // frames; after 4 frames it lights the next panel ahead (spread times); wide also lights above / below that next panel
  // (sub_80C552A → sub_80C5590); with crack the panel cracks when the flame ends (sub_80C53E4).
  FireBrn1: { kind: 'burner', life: 30, spread: 2, wide: false, crack: true, anim: 'idle', lock: 30, confidence: 'rom-verified', note: 'params 30, 2, 1; lock recalled' },
  FireBrn2: { kind: 'burner', life: 30, spread: 2, wide: false, crack: true, anim: 'idle', lock: 30, confidence: 'rom-verified' },
  FireBrn3: { kind: 'burner', life: 30, spread: 2, wide: false, crack: true, anim: 'idle', lock: 30, confidence: 'rom-verified' },
  WideBrn1: { kind: 'burner', life: 60, spread: 2, wide: true, crack: true, anim: 'idle', lock: 60, confidence: 'rom-verified', note: 'params 60, 0x82, 1' },
  WideBrn2: { kind: 'burner', life: 60, spread: 2, wide: true, crack: true, anim: 'idle', lock: 60, confidence: 'rom-verified' },
  WideBrn3: { kind: 'burner', life: 60, spread: 2, wide: true, crack: true, anim: 'idle', lock: 60, confidence: 'rom-verified' },
  // Wave arms (family 0x31, sub_80ED668): at frame 2 a shockwave (t3 0x16, kind params[0] = 12–15: 6 frames a panel, byte_80C6B00)
  // from the panel ahead; PwrWave (subfamily 1) adds one in the rows above and below.
  WaveArm1: { kind: 'wavearm', rows: [0], step: 6, anim: 'idle', lock: 16, confidence: 'rom-verified', note: 'attack ends after 0x0F frames (lock 16)' },
  WaveArm2: { kind: 'wavearm', rows: [0], step: 6, anim: 'idle', lock: 16, confidence: 'rom-verified' },
  WaveArm3: { kind: 'wavearm', rows: [0], step: 6, anim: 'idle', lock: 16, confidence: 'rom-verified' },
  PwrWave1: { kind: 'wavearm', rows: [-1, 0, 1], step: 6, anim: 'idle', lock: 16, confidence: 'rom-verified' },
  PwrWave2: { kind: 'wavearm', rows: [-1, 0, 1], step: 6, anim: 'idle', lock: 16, confidence: 'rom-verified' },
  PwrWave3: { kind: 'wavearm', rows: [-1, 0, 1], step: 6, anim: 'idle', lock: 16, confidence: 'rom-verified' },
  // Shells (family 0x2C, sub_80ED278 → t3 0x34): the Armadillo ball (sprite 4/0x1B, animation 3, palette params[0]) rolls from
  // the panel ahead to the far edge at byte_80CA7A0[params[0]] = 6 / 7 / 8 px a frame, hitting everything it passes, and stops
  // at a hole. ParaShl (params[2] = 1) rolls three, one per row, from column 1 at 8 px.
  IronShl1: { kind: 'shell', speed: 6, pal: 0, anim: 'idle', lock: 16, confidence: 'rom-verified', note: 'attack 0x0F frames' },
  IronShl2: { kind: 'shell', speed: 7, pal: 1, anim: 'idle', lock: 16, confidence: 'rom-verified' },
  IronShl3: { kind: 'shell', speed: 8, pal: 2, anim: 'idle', lock: 16, confidence: 'rom-verified' },
  ParaShl: { kind: 'shell', speed: 8, pal: 0, rows: [0, 1, 2], fromX: 1, anim: 'idle', lock: 16, confidence: 'rom-verified' },
  // ElecPulses (family 0x42, sub_80EE57C → t3 0x8C): held out for params[2] = 60 frames over area 0x15 (the panel ahead and the
  // column after it). params[0] = hit modifier, params[1] = status (0x10 paralysis 90 frames for ElcPuls1; 0x12 paralysis 150 for DestPuls, STATUS_FRAMES);
  // ElcPuls2's 0x51 pulls the target in (its description: "Pul enemy in").
  ElcPuls1: { kind: 'pulse', region: 0x15, hold: 60, pal: 1, status: 'paralyze', statusCode: 0x10, anim: 'idle', lock: 66, confidence: 'rom-verified', note: 'hits once per enemy (recalled)' },
  ElcPuls2: { kind: 'pulse', region: 0x15, hold: 60, pal: 2, pull: true, anim: 'idle', lock: 66, confidence: 'rom-verified', note: 'hit modifier 0x51 → sub_800F598: bit 0x10 → byte_800F604 (−1, 0, 1): pulled 1 panel toward MegaMan' },
  ElcPuls3: { kind: 'pulse', region: 0x15, hold: 60, pal: 0, anim: 'idle', lock: 66, confidence: 'rom-verified' },
  DestPuls: { kind: 'pulse', region: 0x15, hold: 60, pal: 3, status: 'paralyze', statusCode: 0x12, anim: 'idle', lock: 66, confidence: 'rom-verified', note: 'status 0x12 = paralysis 150 frames (off_80209EC)' },
  // AuraHeads (family 0x43, sub_80EE66E → t3 0x92): Heady's head (sprite 4/3 animation 4, palette params[0]) flies from MegaMan's
  // panel at 12 px a frame (byte_80D74D4) for 3 panels, hitting what it passes; MegaMan recoils. StreamHd (subfamily 1,
  // params[3] = 1) sends 5, 15 frames apart, each to the far edge (sub_80EE6A4 counts params[0] up to 4).
  AuraHed1: { kind: 'shell', sprite: 'heady', seq: 'head', speed: 12, pal: 0, fromX: 'self', range: 3, anim: 'idle', lock: 30, confidence: 'rom-verified', note: 'attack 0x1E frames' },
  AuraHed2: { kind: 'shell', sprite: 'heady', seq: 'head', speed: 12, pal: 1, fromX: 'self', range: 3, anim: 'idle', lock: 30, confidence: 'rom-verified' },
  AuraHed3: { kind: 'shell', sprite: 'heady', seq: 'head', speed: 12, pal: 2, fromX: 'self', range: 3, anim: 'idle', lock: 30, confidence: 'rom-verified' },
  StreamHd: { kind: 'shell', sprite: 'heady', seq: 'head', speed: 12, pal: 0, fromX: 'self', count: 5, gap: 15, anim: 'idle', lock: 75, confidence: 'rom-verified', note: '5 heads 15 frames apart (0x0F), each to the far edge' },
  // Spreaders (family 0x25 → t3 0x12): an invisible shot, one panel a frame; on a hit it splashes over area
  // byte_80C68D4[params[0] · 6] = 0xF (3×3 round the panel hit) (sub_80C6A50).
  Spreadr1: { kind: 'shot', fx: 'buster', impact: 0xF, anim: 'buster', lock: 20, confidence: 'rom-verified', note: 'attack 0x14 frames' },
  Spreadr2: { kind: 'shot', fx: 'buster', impact: 0xF, anim: 'buster', lock: 20, confidence: 'rom-verified' },
  Spreadr3: { kind: 'shot', fx: 'buster', impact: 0xF, anim: 'buster', lock: 20, confidence: 'rom-verified' },
  // H-Burst (PA, family 0x34 sub 10 → sub_80ED810 → t3 0x9E): the Spreader's invisible shot; on a hit, params[0] = 10
  // bursts 8 frames apart on that panel, region 0x405FF09 (list 9, a +) and 0x405FF0B (list 0xB, an X) by turns (Timer2 bit 0),
  // r7 0x1000 (status 0x10, paralysis); explosion effect sub_801BD3C.
  'H-Burst': { kind: 'hburst', anim: 'buster', lock: 20, confidence: 'rom-verified' },
  // WideShot / SuprSpr (family 0x30 → t3 0x3B): a wave over area 4 (its row and the rows above and below) from MegaMan's
  // panel, X velocity byte_80CB58C[param] = 3 px (WideSht, param 0) / 6 px (SuprSpr, param 3) a frame; sprite 0x10/0x37.
  WideSht: { kind: 'widewave', speed: 3, anim: 'buster', lock: 34, confidence: 'rom-verified', note: 'params from dword_80ED618; attack ends 0x0E + 0x14 frames after the throw' },
  SuprSpr: { kind: 'widewave', speed: 6, anim: 'buster', lock: 34, confidence: 'rom-verified' },
  // TankCannons (family 0x24 → t3 0x3C): a shell one panel a frame down the row; it explodes on the first enemy, or, reaching
  // the back edge, over the last column's three rows (area 4, 0xA05FF04) and cracks those panels (params[1] = 1) (sub_80CB7BC).
  TankCan1: { kind: 'tankcan', anim: 'cannon', lock: 38, confidence: 'rom-verified', note: 'arm out 0x0F frames, fire, then 0x14 + 3 frames (lock approximate)' },
  TankCan2: { kind: 'tankcan', anim: 'cannon', lock: 38, confidence: 'rom-verified' },
  TankCan3: { kind: 'tankcan', anim: 'cannon', lock: 38, confidence: 'rom-verified' },
  // MachGuns (family 0x29, sub_80ECF48 / sub_80ECF8E): 9 shots, one every 9 frames (Unk_10 = 8), into the nearest column holding
  // an enemy (sub_80ED040), starting in the bottom row and stepping up; at an edge the direction turns and, if the nearest
  // enemy column has moved, the aim steps one column toward it instead of moving row. Each shot hits its panel (t3 sub_80C5F2C).
  MachGun1: { kind: 'machgun', shots: 9, every: 9, anim: 'vulcan', lock: 9 * 9 + 10, confidence: 'rom-verified' },
  MachGun2: { kind: 'machgun', shots: 9, every: 9, anim: 'vulcan', lock: 9 * 9 + 10, confidence: 'rom-verified' },
  MachGun3: { kind: 'machgun', shots: 9, every: 9, anim: 'vulcan', lock: 9 * 9 + 10, confidence: 'rom-verified' },
  // AquaNeedles (family 0x32 → t4 0x40): 3 needles, 8 frames apart from frame 0x0D, each onto an enemy's panel: the first three
  // enemies, or with two the one with less HP twice (a tie: random), or one enemy three times (sub_80E5174).
  AquaNdl1: { kind: 'needles', count: 3, every: 8, delay: 13, anim: 'throw', lock: 30, confidence: 'rom-verified', note: 'attack 0x0F + 0x0F frames' },
  AquaNdl2: { kind: 'needles', count: 3, every: 8, delay: 13, anim: 'throw', lock: 30, confidence: 'rom-verified' },
  AquaNdl3: { kind: 'needles', count: 3, every: 8, delay: 13, anim: 'throw', lock: 30, confidence: 'rom-verified' },
  // Tornado / Static (family 0x2F → t3 0x31): a twister 2 panels ahead, hitting every 4 frames for 32 frames (8 hits)
  // (byte_80CA064, sub_80CA0B0). Tornado (kind 1) on volcano / grass / ice turns fire / wood / aqua, sets the panel normal and does
  // double damage (byte_80CA25C, sub_80C9F98). Static places twisters by MegaMan's bug count (sub_800FE52, up to 3):
  // off_80CA160 = 1, 2, 4 or 6 panels round the panel 2 ahead.
  Tornado: { kind: 'tornado', every: 4, life: 32, panelElement: true, anim: 'buster', lock: 42, confidence: 'rom-verified', note: 'twister at Unk_10 0x20 of 0x2A' },
  Static: { kind: 'tornado', every: 4, life: 32, byBugs: [[[0, 0]], [[0, 0], [1, 0]], [[0, 0], [1, 0], [0, -1], [0, 1]], [[0, 0], [1, 0], [0, -1], [0, 1], [1, -1], [1, 1]]], anim: 'buster', lock: 42, confidence: 'rom-verified', note: 'bug count: stats 0x31, 0x13, 0x14, 0x16, 0x54, 0x24, 0x18, 0x19 each add 1; 0x54 and 0x19 are not modelled' },
  // Reflectors (family 0x2B, sub_80ED154): the guard (t3 0x2B) for params[0] = 60 frames (Unk_10 against Unk_0c); the first hit it
  // blocks sends a reflect wave (sub_80C9CDA) back down the row with the chip's damage.
  Rflectr1: { kind: 'reflector', ticks: 60, confidence: 'rom-verified' },
  Rflectr2: { kind: 'reflector', ticks: 60, confidence: 'rom-verified' },
  Rflectr3: { kind: 'reflector', ticks: 60, confidence: 'rom-verified' },
  // BubbleStars (family 0x2D → t3 0x42): a StarFish (sprite 4/0x0F, animation 0) glides from the panel ahead at
  // byte_80CC65C[params[0]] = 1.5 / 2.25 / 3 px a frame; the first enemy it hits is bubbled (status 0x60) and it stops.
  BblStar1: { kind: 'bubblestar', speed: 1.5, anim: 'throw', lock: 30, confidence: 'rom-verified', note: 'bubble length on enemies as on MegaMan (BUBBLE.frames, recalled)' },
  BblStar2: { kind: 'bubblestar', speed: 2.25, anim: 'throw', lock: 30, confidence: 'rom-verified' },
  BblStar3: { kind: 'bubblestar', speed: 3, anim: 'throw', lock: 30, confidence: 'rom-verified' },
  // CornShots (family 0x2A → t3 0x10): an invisible shot, one panel a frame; where it hits, the panel turns to grass (if solid)
  // and a corn blast hits there twice, 12 frames apart (Param2 = 2, sub_80C6698 / sub_80C66E4), and sets off corns on the other
  // grass panels of the enemy area (sub_80C6774, Param1 + 1; the app goes one level deep).
  CornSht1: { kind: 'corn', hits: 2, every: 12, anim: 'buster', lock: 34, confidence: 'rom-verified', note: 'attack 0x0A + 0x18 frames; one level of spreading (recalled)' },
  CornSht2: { kind: 'corn', hits: 2, every: 12, anim: 'buster', lock: 34, confidence: 'rom-verified' },
  CornSht3: { kind: 'corn', hits: 2, every: 12, anim: 'buster', lock: 34, confidence: 'rom-verified' },
  // Thunder (family 0x1F → t3 0x2A, battle_BDT_*): a ball from the panel ahead; every 60 frames it picks a direction toward an
  // enemy (along the row unless already in its column) and slides one panel (X 0xAAAB, Y 0x6666 a frame); after Param2 = 5
  // legs it vanishes. A hit paralyses (Param3 = 0x10) and ends it.
  Thunder: { kind: 'thunder', legs: 5, leg: 60, anim: 'buster', lock: 20, confidence: 'rom-verified', note: 'which enemy it follows (FindOpponentPanelXYForThunderObject) is taken as the nearest (recalled)' },
  // YoYo (family 0x18 → t3 0x52): from the panel ahead it moves out params[2] = 2 more panels (8 frames a panel), spins there
  // params[3] = 2 × 8 frames (the hit area is re-armed every 8 frames, sub_80CE9DC), then comes back the same way. Each panel
  // it enters, and each re-arm, can hit.
  YoYo: { kind: 'yoyo', out: 2, hold: 2, step: 8, anim: 'buster', lock: 30, confidence: 'rom-verified', note: 'attack held 0x1E frames after the spawn (Unk_10)' },
  // GreatYo (PA, family 0x18 sub 1, params [1, 1, 4, 5]): out up to 4 panels, but with Param2 1 it stops at its first hit
  // (sub_80CE8F4 / sub_80CE932: ExtraVars +8) and spins there 5 × 8 frames, then comes back.
  GreatYo: { kind: 'yoyo', out: 4, hold: 5, step: 8, stopOnHit: true, anim: 'buster', lock: 30, confidence: 'rom-verified', note: 'sub_80E8612 on the hit (Param2 1) not traced' },
  // TrainArrows (family 0x28, sub_80ECE18 → t3 0xB kind 2): an arrow on every panel of MegaMan's own area in front of him,
  // waiting 16, 12, 8 … frames (the farthest waits least), and one from MegaMan's own panel at frame 0x18. Each flies at
  // 6 px a frame (byte_80C6038 row 2: aqua, sprite 0x0C/0x2A animation 3, 8 panels) and ends on its first hit.
  TrnArrw1: { kind: 'trainarrow', speed: 6, first: 16, gap: 4, last: 24, anim: 'buster', lock: 40, confidence: 'rom-verified' },
  TrnArrw2: { kind: 'trainarrow', speed: 6, first: 16, gap: 4, last: 24, anim: 'buster', lock: 40, confidence: 'rom-verified' },
  TrnArrw3: { kind: 'trainarrow', speed: 6, first: 16, gap: 4, last: 24, anim: 'buster', lock: 40, confidence: 'rom-verified' },
  // RollingLogs (family 0x36, sub_80EDA0E → t3 0x66): two logs, 10 frames apart, thrown 13 frames onto the panel two ahead;
  // each covers its panel and the one above (area 0x18), the rows from byte_80EDAB4 (top: 0-1 twice; middle: 0-1 then 1-2;
  // bottom: 1-2 twice). Then it rolls on at 3 px a frame and breaks on its first hit (both rows at once) or at a hole / the edge.
  RlngLog1: { kind: 'logs', rows: [[0, 0], [0, 1], [1, 1]], gap: 10, air: 13, speed: 3, anim: 'throw', lock: 30, confidence: 'rom-verified', note: 'the log has params[2] = 20 HP and stops params[1] = 60 frames when hit; not modelled' },
  RlngLog2: { kind: 'logs', rows: [[0, 0], [0, 1], [1, 1]], gap: 10, air: 13, speed: 3, anim: 'throw', lock: 30, confidence: 'rom-verified' },
  RlngLog3: { kind: 'logs', rows: [[0, 0], [0, 1], [1, 1]], gap: 10, air: 13, speed: 3, anim: 'throw', lock: 30, confidence: 'rom-verified' },
  // AirSpins (family 0x38 → t3 0x9B): a top on the panel ahead glides forward (4 px a frame) while the next panel is solid and
  // empty, at most 4 panels; it spins for 15 frames, then hits the 8 panels around it (area 0x10) params[1] = 2 / 3 / 4 times,
  // 10 frames apart.
  AirSpin1: { kind: 'airspin', hits: 2, maxPanels: 4, speed: 4, wait: 15, every: 10, anim: 'throw', lock: 15, confidence: 'rom-verified', note: 'the top is a 400 HP field object; it is not hittable here' },
  AirSpin2: { kind: 'airspin', hits: 3, maxPanels: 4, speed: 4, wait: 15, every: 10, anim: 'throw', lock: 15, confidence: 'rom-verified' },
  AirSpin3: { kind: 'airspin', hits: 4, maxPanels: 4, speed: 4, wait: 15, every: 10, anim: 'throw', lock: 15, confidence: 'rom-verified' },
  // GunDelSols (family 0x37, sub_80EDB14 / sub_80EDBCC): after 6 frames, a sun two panels ahead (t4 0x48); every frame for
  // dword_80EDBC8 = 60 / 90 / 120 / 120 frames a hit area (t3 0x3) of 2 damage on area 4 (the column); GunDelEX area 0x11
  // (two columns). The chip's own damage is 0.
  GunDelS1: { kind: 'sunbeam', frames: 60, per: 2, region: 4, delay: 6, pal: 0, anim: 'buster', lock: 76, confidence: 'rom-verified', note: '4 a frame instead of 2 when Navi stat 0x22 is set (not modelled)' },
  GunDelS2: { kind: 'sunbeam', frames: 90, per: 2, region: 4, delay: 6, pal: 0, anim: 'buster', lock: 106, confidence: 'rom-verified' },
  GunDelS3: { kind: 'sunbeam', frames: 120, per: 2, region: 4, delay: 6, pal: 0, anim: 'buster', lock: 136, confidence: 'rom-verified' },
  GunDelEX: { kind: 'sunbeam', frames: 120, per: 2, region: 0x11, delay: 6, pal: 1, anim: 'buster', lock: 136, confidence: 'rom-verified' },
  // RiskyHoneys (family 0x39 → t3 0x74): a bee swarm from the panel ahead flies to the nearest enemy column (byte_80D3164:
  // 2.5 / 3 / 3.5 px a frame across, 1.5 / 1.8 / 2.1 down) and on the row; once it touches an enemy it stays on it and hits
  // 5 times, 5 frames apart. More swarms (up to 3) only follow when AIAttackVars 0x30 is set, which isn't traced.
  RskyHny1: { kind: 'bees', speed: 2.5, vspeed: 1.5, hits: 5, every: 5, pal: 0, anim: 'buster', lock: 20, confidence: 'rom-verified', note: 'one swarm; the path is simplified (across, then up or down)' },
  RskyHny2: { kind: 'bees', speed: 3, vspeed: 1.8, hits: 5, every: 5, pal: 1, anim: 'buster', lock: 20, confidence: 'rom-verified' },
  RskyHny3: { kind: 'bees', speed: 3.5, vspeed: 2.1, hits: 5, every: 5, pal: 2, anim: 'buster', lock: 20, confidence: 'rom-verified' },
  // DollThunders (family 0x3E, dollThunderAttack_*): after 10 frames the doll (t3 0x82) shows for params[1] = 15 frames, and
  // every panel of the row ahead gets a hit area (t3 0x8B, byte_80D6914 row 0: hit effect 3, no status) that lasts as long
  // and hits once.
  DolThdr1: { kind: 'dollthunder', delay: 10, frames: 15, anim: 'buster', lock: 31, confidence: 'rom-verified' },
  DolThdr2: { kind: 'dollthunder', delay: 10, frames: 15, anim: 'buster', lock: 31, confidence: 'rom-verified' },
  DolThdr3: { kind: 'dollthunder', delay: 10, frames: 15, anim: 'buster', lock: 31, confidence: 'rom-verified' },
  // AirHockey / PitHockey (family 0x26 → t3 0x2E): a puck from the panel ahead moves one panel diagonally (forward, down)
  // every 6 frames (byte_80C9818[params[0]]: 10 / 18 moves), bouncing off the field's edges; once in the enemy area it stays
  // there, turning back at its border. Its hit is re-armed on every new panel; a hole ends it.
  AirHocky: { kind: 'hockey', moves: 10, every: 6, anim: 'throw', lock: 15, confidence: 'rom-verified' },
  PitHocky: { kind: 'hockey', moves: 18, every: 6, anim: 'throw', lock: 15, confidence: 'rom-verified', note: 'its afterimages (spawnIllusionObject every 4 frames) are not drawn' },
  // Placed bombs (family 0x12, off_80EB6F8 by subfamily): thrown at 2.75 px a frame (0x2C000) to the panel 3 ahead; on a solid,
  // empty panel each becomes an object there (MegaMan's side's object, it blocks shots):
  //   BlkBomb (sub 6 → t3 0x4A): 100 HP for 6000 frames; a Fire hit (PanelDamage2) sets it off: a hit area 0x82 / 0x81 by
  //     side (sub_80CD7D0) with the chip's damage, as Fire. Areas ≥ 0x80 (sub_300777C, byte_8019C34) cover every panel of one
  //     side: 0x82 the panels with flag 0x20 (the enemy side), 0x81 the others.
  //   FlshBom (sub 14 → t3 0xA4, byte_80D9A20[params[0]]): HP 10 / 15 / 20; after 60 frames it flashes: a hit area 0x82 / 0x81
  //     with status byte_80D9A20 [2] = 0x10 / 0x12 / 0x12 (paralysis 90 / 150 / 150); FlshBom3 adds status 0x30 (blind 480, not modelled on enemies).
  //   LilBolr (sub 3 → t3 0x93): a boiler that soaks up hits; after 180 frames (0xB4) or its third hit it bursts over the 8
  //     panels around it (area 0x10) for MaxHP − HP (sub_80D7A2A): HP starts at 0xFA0 − the chip's damage (sub_80D761C) and
  //     never drops under 0xBB9, so the burst is the chip's damage plus what it took, at most 999.
  //   BugBomb (sub 7 → t3 0xA5): HP 40; after 60 frames area 0x10 around it, status 0x20 (a random bug on a Navi, sub_80D9FC2;
  //     the CPU Navis have no bugs here, so it does nothing to them).
  // The Dragons' body pieces (t3 0xC8) have no collision data: only the head hits.
  BlkBomb: { kind: 'place', obj: 'BlackBomb', sprite: 'blkbombfx', hp: 100, life: 6000, flight: 44, release: 9, anim: 'throw', lock: 22, confidence: 'rom-verified' },
  FlshBom1: { kind: 'place', obj: 'FlashBomb', sprite: 'flshbombfx', statusCode: 0x10, hp: 10, life: 60, flight: 44, release: 9, anim: 'throw', lock: 22, confidence: 'rom-verified' },
  FlshBom2: { kind: 'place', obj: 'FlashBomb', sprite: 'flshbombfx', statusCode: 0x12, hp: 15, life: 60, flight: 44, release: 9, anim: 'throw', lock: 22, confidence: 'rom-verified' },
  FlshBom3: { kind: 'place', obj: 'FlashBomb', sprite: 'flshbombfx', statusCode: 0x12, hp: 20, life: 60, flight: 44, release: 9, anim: 'throw', lock: 22, confidence: 'rom-verified' },
  LilBolr1: { kind: 'place', obj: 'Boiler', sprite: 'boilerfx', hp: 4000, life: 180, hits: 3, flight: 44, release: 9, anim: 'throw', lock: 22, confidence: 'rom-verified' },
  LilBolr2: { kind: 'place', obj: 'Boiler', sprite: 'boilerfx', hp: 4000, life: 180, hits: 3, flight: 44, release: 9, anim: 'throw', lock: 22, confidence: 'rom-verified' },
  LilBolr3: { kind: 'place', obj: 'Boiler', sprite: 'boilerfx', hp: 4000, life: 180, hits: 3, flight: 44, release: 9, anim: 'throw', lock: 22, confidence: 'rom-verified' },
  //   VDoll (sub 8 → sub_80D49F6 → t3 0x7A, sprite 0x0C/0x34): thrown 0x3C frames to the panel 3 ahead, hitting it in the last
  //     5; on a solid panel it stands (HP 0x32 for 0x1E0 frames) and turns the panel to poison (type 4). The first damage it
  //     takes breaks it: time stops (t4 0x4E), every enemy is marked 0x3C frames, 10 later each takes the damage the doll
  //     took, then 0x1E more (sub_80D48AE, sub_80E60EC, sub_80E619E).
  VDoll: { kind: 'place', obj: 'VDoll', sprite: 'vdollfx', hp: 50, life: 0x1E0, flight: 60, release: 9, poison: true, anim: 'throw', lock: 22, confidence: 'rom-verified', note: 'only MegaMan\'s own attacks hit placed objects in the app so far' },
  BugBomb: { kind: 'place', obj: 'BugBomb', sprite: 'bugbombfx', hp: 40, life: 60, flight: 44, release: 9, anim: 'throw', lock: 22, confidence: 'rom-verified' },
  // Dragons (family 0x51, sub_80EF4D0 → t3 0xC9): on frame 2 a dragon comes down the nearest enemy column (sub_80ED040; else the
  // panel ahead) from above the field at 4 px a frame (byte_80DE3DC), swings one column back over 10 frames (0x28 / 4,
  // sine bob), and goes up that column and away. Its head's hit area (area 1) is re-armed on every new panel (sub_80DE730);
  // four body pieces (t3 0xC8, no collision data) follow 3 / 6 / 9 / 12 frames behind.
  HeatDrgn: { kind: 'dragon', pal: 0, anim: 'buster', lock: 50, confidence: 'rom-verified', note: 'the body pieces (t3 0xC8) make no collision data, so only the head hits' },
  ElecDrgn: { kind: 'dragon', pal: 3, anim: 'buster', lock: 50, confidence: 'rom-verified' },
  AquaDrgn: { kind: 'dragon', pal: 6, anim: 'buster', lock: 50, confidence: 'rom-verified' },
  WoodDrgn: { kind: 'dragon', pal: 9, anim: 'buster', lock: 50, confidence: 'rom-verified' },
  // Special chips (family 0x15, sub_80EBD9C → off_802CCB4[subfamily], t4 objects; the game freezes time and shows the name).
  // Barriers (sub 4 → t4 0x2F): sub_801A7CC(params[0]) sets the barrier type; byte_8020B2C[type] = HP, the least damage that
  // touches it, and a timer: Barrier 1 → 10 HP, Barr100 5 → 100, Barr200 7 → 200, BblWrap 8 → 1 HP that grows back 0xF0
  // frames after it pops (an Elec hit pops it for good), LifeAur 9 → hits under 200 do nothing, a bigger one breaks it, 3000
  // frames (sub_801A802). A barrier stops the whole hit that reaches it, even one that breaks it (the hit's damage is cleared
  // at loc_801A96E). The chip waits 0x3C frames inside the freeze (sub_80E3AFC).
  Barrier: { kind: 'barrier', freeze: true, hold: 60, hp: 10, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Barr100: { kind: 'barrier', freeze: true, hold: 60, hp: 100, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Barr200: { kind: 'barrier', freeze: true, hold: 60, hp: 200, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BblWrap: { kind: 'barrier', freeze: true, hold: 60, hp: 1, wrap: 240, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  LifeAur: { kind: 'barrier', freeze: true, hold: 60, hp: 1, min: 200, time: 3000, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // Invisibl (sub 1 → t4 0x5D, sub_8010474): the flashing-invisible timer = params[0] | params[1] << 8 = 360 frames; 0x1E in the freeze.
  Invisibl: { kind: 'invis', freeze: true, hold: 30, ticks: 360, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // Panel chips (sub 5 → t4 0x20 → t4 0x1F, byte_80E272C[params[0]], 0x14 bytes): panel type, which panels, blinking for
  // 0x40 frames, then set. PnlRetrn 0: type 2 (normal) on every panel of MegaMan's side; HolyPanl 4: type 5 (holy) under
  // MegaMan; Snctuary 5: holy on every panel of MegaMan's side (sub_80E29F8 / sub_80E2A9A).
  PnlRetrn: { kind: 'panels', freeze: true, hold: 64, type: 'normal', where: 'side', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // ComingRd / GoingRd (sub 5, byte_80E272C rows 17 / 18): every enemy-side panel (needs 0x20, not 0x80) turns to road type
  // 0xB (toward MegaMan) / 0xC (away), 0x40 frames of blinking first. On a road (types 9–12, byte_800E538: up, down, left,
  // right) anything without FlotShoe slides one panel (4 frames), waits 5, and goes again (sub_801A400, sub_80166D0).
  ComingRd: { kind: 'panels', freeze: true, hold: 64, type: 'road-left', where: 'enemy', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GoingRd: { kind: 'panels', freeze: true, hold: 64, type: 'road-right', where: 'enemy', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  HolyPanl: { kind: 'panels', freeze: true, hold: 64, type: 'holy', where: 'self', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Snctuary: { kind: 'panels', freeze: true, hold: 64, type: 'holy', where: 'side', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // Cubes (sub 6 → t4 0x37 → t3 0x59): on the panel ahead; byte_80CF934[params[0]]: RockCube 1 (animation 1, HP 0x64 · 2 = 200),
  // IceCube 3 (animation 2, HP 200, Aqua); 6000 frames.
  RockCube: { kind: 'place', freeze: true, hold: 60, obj: 'Cube', sprite: 'cubefx', seq: 'rock', hp: 200, life: 6000, ahead: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  IceCube: { kind: 'place', freeze: true, hold: 60, obj: 'Cube', sprite: 'cubefx', seq: 'ice', hp: 200, life: 6000, ahead: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // Gauge chips (sub 25 → t4 0x1C, sub_80E23E8): the gauge fills at 0x10 (SloGauge) or 0x40 (FstGauge) a frame instead of
  // 0x20 (sub_801DF8C) for 0x1E0 frames on the user's side (the opponent's for 0x438 only in link battles); 0x46 in the freeze.
  SloGauge: { kind: 'gauge', freeze: true, hold: 70, rate: 0x10, ticks: 480, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'against the CPU only MegaMan\'s own gauge changes' },
  FstGauge: { kind: 'gauge', freeze: true, hold: 70, rate: 0x40, ticks: 480, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // Time bombs (sub 10 → t4 0x27 → t3 0x4B, sub_80E3290): on the first panel ahead in MegaMan's row that is solid, on the enemy
  // side and free (sub_80E3264); byte_80CD8AC[params[0]]: HP 50 (TimeBom) / 200 (TimeBom+); it counts 3, 2, 1 (0x3C frames each)
  // and 0x1E more, then a hit area 0x82 / 0x81 by side (byte_80CDD30) with the chip's damage; destroyed first, it does nothing.
  TimeBom1: { kind: 'place', obj: 'TimeBomb', sprite: 'timebombfx', seq: 'idle', hp: 50, life: 210, freeze: true, hold: 30, inRow: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  TimeBom2: { kind: 'place', obj: 'TimeBomb', sprite: 'timebombfx', seq: 'idle', hp: 50, life: 210, freeze: true, hold: 30, inRow: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  TimeBom3: { kind: 'place', obj: 'TimeBomb', sprite: 'timebombfx', seq: 'idle', hp: 50, life: 210, freeze: true, hold: 30, inRow: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  'TimeBom+': { kind: 'place', obj: 'TimeBomb', sprite: 'timebombfx', seq: 'plus', hp: 200, life: 210, freeze: true, hold: 30, inRow: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // Instruments (sub 9 → t4 0x4A → t3 0x78): a box on the panel ahead (solid, free), 60 HP, 0x960 frames; byte_80D4078[kind]
  // [play / 2, every, animation, sound]: it gets ready for 0x1E frames, plays for 2·play frames applying its effect every 3
  // frames, rests dword_80D42C8[kind] frames, and again. Fanfare 0x55: MegaMan's side invincible (object_setInvulnerableTime 4);
  // Discord 0x37: area 0x85 / 0x84 (the enemies' panels) status 0x23; Timpani 0x3C: area 0x83 status 0x43, the screen shakes;
  // Silence 0x78: area 0x80 status 0x33. Rests 0xAA / 0x3C / 0xAA / 0x1E.
  Fanfare: { kind: 'place', obj: 'MusicBox', sprite: 'musicboxfx', seq: 'idle', hp: 60, life: 2400, ahead: true, freeze: true, hold: 60, music: 'fanfare', play: 170, rest: 170, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Discord: { kind: 'place', obj: 'MusicBox', sprite: 'musicboxfx', seq: 'idle', hp: 60, life: 2400, ahead: true, freeze: true, hold: 60, music: 'discord', play: 110, rest: 60, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'status 0x23 (confusion) only acts on Navis, and the CPU Navis here have no confusion yet' },
  Timpani: { kind: 'place', obj: 'MusicBox', sprite: 'musicboxfx', seq: 'idle', hp: 60, life: 2400, ahead: true, freeze: true, hold: 60, music: 'timpani', play: 120, rest: 170, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'status 0x43 read as a hold-still' },
  Silence: { kind: 'place', obj: 'MusicBox', sprite: 'musicboxfx', seq: 'idle', hp: 60, life: 2400, ahead: true, freeze: true, hold: 60, music: 'silence', play: 240, rest: 30, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'status 0x33 stops chip use; the CPU enemies here use no chips' },
  // Geddon (sub 3 → t4 0x1D → t4 0x1E, byte_80E2588[params[0]]): every solid panel, in a shuffled order, one every 8 frames,
  // inside the freeze; params[0] 1 → object_breakPanel (0x800CAE8). MegaMan's panel is reserved meanwhile.
  Geddon: { kind: 'geddon', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // Traps (sub 20 → t4 0x2A, sub_80E3504): in the freeze the chip is stored as MegaMan's side's trap (sub_802CE8A,
  // unk_2036720: chip, damage) and hidden; one trap a side, a new one replaces it. hiveBlockHappensHere_802CEF4 checks every
  // hit on MegaMan: AntiDmg (0xBB) and BodyGrd (0x157) spring on a hit of 10 or more, AntiSwrd (0xBC) on a sword hit
  // (collision flag 0x2000, not 0x20000); the hit is cleared. Responses (sub_801056A): AntiDmg → attack 0x47 (sub_80EE92C:
  // MegaMan hides, a shuriken sub_80DD91A at the target of sub_8016004, 0x1E frames), AntiSwrd → 0x48 (sub_80EEA78:
  // invincible, 3 sword waves t3 0x58, area 4, 8 px a frame, one every 0x16 frames), BodyGrd → 0x4B (sub_80EED74: hides;
  // t4 0x6E fires 10 shurikens, one every 0x14 frames). ElemTrap (0xC5 → t3 0x4D, sub_80CE034): an all-panel catcher;
  // the first Fire / Aqua / Elec / Wood attack that touches it makes t4 0x2B hit every panel with an enemy on it with that
  // element and the chip's damage (sub_80E362C). AntiNavi / AntiRecv answer the opponent's Navi / recovery chips; the CPU
  // enemies here use no chips, so they never spring.
  AntiDmg: { kind: 'trap', freeze: true, hold: 60, trap: 'damage', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BodyGrd: { kind: 'trap', freeze: true, hold: 60, trap: 'bodyguard', anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'which enemy each shuriken picks (sub_80E8326) is taken as the next one in turn' },
  AntiSwrd: { kind: 'trap', freeze: true, hold: 60, trap: 'sword', anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'sword attacks = collision types whose flags (byte_8019C7C) have 0x2000 and not 0x20000: 7, 0x11, 0x1C, 0x28, 0x40, 0x42, 0x45, 0x50, 0x53, 0x54' },
  ElemTrap: { kind: 'trap', freeze: true, hold: 60, trap: 'element', anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'sprung by any enemy Fire / Aqua / Elec / Wood attack aimed at panels; hazards that only check MegaMan\'s own panel spring it only when they hit him' },
  AntiNavi: { kind: 'trap', freeze: true, hold: 60, trap: 'navi', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  AntiRecv: { kind: 'trap', freeze: true, hold: 60, trap: 'recovery', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // Wind / Fan (sub 8 → t4 0x25, sub_80E30E0): on the panel ahead (needs 0x10, not 0x0F880080) a box t3 0x48
  // (sub_80CCFFC: sprite 4/9 = the WindBox virus sprite, palette Param1, HP byte_80CCFD4 = 40, Timer 0x5A0). After
  // 1 frame it blows (sound 0x94 / 0xAD); every 0xC frames a gust t3 0x49 (sub_80CD488) goes down the next row in the order
  // game rows 2, 1, 3, …; mode byte_80CCFD4[1]: Wind 0 (from the nearest enemy panel, sub_80CD26C), Fan 1 (from the back
  // edge, sub_80CD236). The freeze holds 0x1E frames.
  Wind: { kind: 'place', obj: 'WindBox', sprite: 'windbox', seq: 'idle', pal: 0, hp: 40, life: 1440, ahead: true, freeze: true, hold: 30, wind: 1, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'gust t3 0x49: 10 px a frame from the first enemy panel, enemy side only; hit modifier 8 → byte_800F604 (+1, 0, 6): each enemy it passes slides back as far as it can' },
  Fan: { kind: 'place', obj: 'WindBox', sprite: 'windbox', seq: 'idle', pal: 1, hp: 40, life: 1440, ahead: true, freeze: true, hold: 30, wind: -1, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'gust t3 0x49 from the back edge toward MegaMan; hit modifier 4 → byte_800F604 (−1, 0, 6): each enemy it passes slides forward as far as the enemy side allows' },
  // Cursor chips: inside the freeze a copy of MegaMan (t1 0x13 / 0x14) steers a cursor that moves on its own; the chip
  // button fires (AIData Unk_2c bit 0), or it fires by itself after 0x12C frames. 0x10 frames later the hit, then 0x3C.
  // BurnSqr (sub 23 → t4 0x59 → t1 0x13): a 2 × 2 square, game x 5 → 1 along rows 2–3, then x 1 → 5 along rows 1–2,
  // one panel every 6 frames (ho_80BB170, dword_80BB094); fire (sub_80C8DE0, 0x1E04) on each solid (0x10) panel of it.
  BurnSqr1: { kind: 'cursor', cursor: 'square', every: 6, freeze: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BurnSqr2: { kind: 'cursor', cursor: 'square', every: 6, freeze: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BurnSqr3: { kind: 'cursor', cursor: 'square', every: 6, freeze: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // Magnum (sub 24 → t4 0x5B → t1 0x14, sub_80BB398): the cursor runs along game row 2 from the front enemy column to the
  // back one, then down game column 5, rows 1–3, one step every 0xC frames (sub_80BB4CE). Fired while running along the
  // row it hits that column (region 4), while running down the column that row (region 0x1D); the panels break
  // (object_breakPanel_dup2, region type 0xA, 0x0A050601), the screen shakes 0x1E (sub_80BB52E).
  Magnum: { kind: 'cursor', cursor: 'magnum', every: 12, freeze: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // Meteors (sub 16 → t4 0x34, sub_80E41CC): targets sub_80E42AA = the enemy panels column by column from the back edge
  // (rows 1–3 each), in that order; 2 frames, then one meteor every 0xA frames, 0x1E of them, cycling the list; then 0x5A.
  // Each meteor (sub_80CF5B2 → t3 0x56, Param1 1: byte_80CF3AC = sprite 0x0C/0x31, collision 0x0A / 5, shake, no crack)
  // waits 0x1E high up, falls 0x10 frames (16 px a frame, from 256 px behind and above) and hits its panel if it is there
  // (0x0F800010). All of it runs inside the freeze (object flag 0x10).
  Meteors: { kind: 'meteors', freeze: true, hold: 2 + 10 * 30 + 90, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // Mine (sub 11 → t4 0x29, hold 0x78 → sub_80CDF60 → t3 0x4C): candidates = solid enemy panels with nobody on them
  // (byte_80CDF50: needs 0x30, not 0x0F8C0080), shuffled (ShuffleByteList_PrimaryRNG); it hops to the next one every 2
  // frames, 0x3C times, then hides on the last (region 1, collision 0x33 / 0x2A, HP 1). It goes off when an enemy steps on
  // it or its panel breaks: the chip's damage, explosion effect 0x47.
  Mine: { kind: 'mine', freeze: true, hold: 120, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // AirRaid (sub 13 → t4 0x4B, sub_80E5F10, hold 0x3C): on a free panel ahead (byte_80E5F68: not 0x0F880080) a fighter
  // plane t3 0x75 (sub_80D3500: sprite 4/0x18 = FighterPlane, byte_80D34C0[Param1] = [life / 2, bombs, palette, HP]:
  // [75, 10, 0, 30], [95, 14, 1, 40], [115, 18, 2, 50]). Animation 1, rises 0xA000 a frame for 0x1E frames, animation 2,
  // then a bomb every 0xA frames (sub_80D3770): the panels with enemies in the columns ahead in turn (sub_80D37F4), 2 / 8
  // of the time a random enemy panel instead, and the back column of its row when no enemy is there; each bomb (t3 9,
  // 0x20600) flashes its panel for 6 frames, then explodes (sprite 0x10/0x26, animation 2) with the chip's damage.
  AirRaid1: { kind: 'place', obj: 'AirRaid', sprite: 'fighterplane', seq: 'idle', pal: 0, hp: 30, life: 150, ahead: true, freeze: true, hold: 60, raid: 10, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  AirRaid2: { kind: 'place', obj: 'AirRaid', sprite: 'fighterplane', seq: 'idle', pal: 1, hp: 40, life: 190, ahead: true, freeze: true, hold: 60, raid: 14, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  AirRaid3: { kind: 'place', obj: 'AirRaid', sprite: 'fighterplane', seq: 'idle', pal: 2, hp: 50, life: 230, ahead: true, freeze: true, hold: 60, raid: 18, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // Sensor (sub 28 → t4 0x65, sub_80E7C40, hold 0x3C): t3 0xA6 (sub_80DA07C) on a free panel ahead: sprite 4/5 (KillerEye),
  // palette Param1 (0 / 3 / 6), HP Param2 (20 / 30 / 40), Timer 0x2D0. Its row sets the aim (dword_80DA104: top → down,
  // middle → straight, bottom → up; dword_80DA3E8 −1 / 0 / +1). Animation 10, after 0x28 animation 0, after 0xA [1, 0, 4],
  // after 0xE [2, 0, 5] and a dot (t3 0x9F, sprite 0x10/0x50) that steps one panel along the line every 8 frames and
  // starts over at the field's edge (sub_80D9298). An enemy on the dot's panel (0x4000000) fires it: animation [8, 7, 9],
  // a laser (t3 0xA0, sprite 0x10/0x51, animation dword_80D9408 [1, 0, 2], height byte_80D9410 [0x10, 0x16, 0x14], collision 0x16,
  // status byte_80D941C[0] = 0x10 paralysis) on every panel of the line until it hits once; the Sensor goes 0x78 frames later.
  Sensor1: { kind: 'place', obj: 'Sensor', sprite: 'sensorfx', seq: 's10', pal: 0, hp: 20, life: 720, ahead: true, freeze: true, hold: 60, sensor: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Sensor2: { kind: 'place', obj: 'Sensor', sprite: 'sensorfx', seq: 's10', pal: 3, hp: 30, life: 720, ahead: true, freeze: true, hold: 60, sensor: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Sensor3: { kind: 'place', obj: 'Sensor', sprite: 'sensorfx', seq: 's10', pal: 6, hp: 40, life: 720, ahead: true, freeze: true, hold: 60, sensor: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // Snake (sub 12 → t4 0x45, sub_80E5988 → sub_80D2E94 → t3 0x72): inside the freeze it walks the holes on MegaMan's side
  // (byte_80D2D30: not 0x20, not solid 0x10, not 0x0F880080), back column first, rows top to bottom (sub_80D2CBE). Each hole
  // sends a snake (t3 0x73, sprite 0x0C/0x2C): rises 2 px a frame to 10 px, waits 0x14, bites (animation 1, 9 frames), then
  // flies at 16 px a frame at its target (sub_80D2D40: panels ahead with 0x05800000, nearest row, then nearest column) and
  // hits that panel (0x04050501); with no target it flies straight on. Next snake 8 frames later in the same column,
  // 0x18 otherwise; when the last one is gone, 0x28 more.
  // MetrKnuk (special sub 32, sub_80E8BC0 → t4 0x76): time stops; 0x10 punches 7 frames apart (sub_80E8B70 / sub_80E8BB0).
  // The first lands on a random panel holding an enemy (else any enemy panel, sub_80E8C44); each next one on a random enemy
  // panel inside the 3×3 round any enemy (byte_80E8D80; with none, any enemy panel), never the last one hit (sub_80E8BF8,
  // sub_80E8D92). Each fist t3 0xB4 (sprite 0x0C/0x62, Param2 4) drops from 0x78 px up and 0x86 behind (Z 14 px a frame
  // + 0xD200, X 0x118000) and lands about 7 frames later: a hit (sub_80DBEBA), the panel cracks, shake 5 on a standing panel.
  MetrKnuk: { kind: 'metrknuk', freeze: true, hold: 0x10 * 7 + 8, punches: 0x10, every: 7, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // DarkInvs (special sub 38 Param1 3, sub_80E9784): AIData +0x44 flag 0x20000000 → sub_802E4E4: invulnerable (0xFFFF) and
  // for 0x1E0 frames MegaMan acts on his own (playerAI_sub_80F0354 state 0xD → sub_802D4C6): warp to a free panel of his
  // facing an enemy (sub_802D3CA / sub_802D430 / sub_8015CC0), then a chip from byte_802D5E4 row (MaxBaseHP / 100 − 1, 0–9;
  // 3 chips, 6 in the last row) at that chip's power (LifeSrd at VarSwrd's), again and again; then attack 0x59 ends it.
  DarkInvs: { kind: 'darkinvs', freeze: true, hold: 30, ticks: 0x1E0, table: [['Cannon', 'MiniBomb', 'WideSwrd'], ['Cannon', 'EnergBom', 'WideSwrd'], ['HiCannon', 'MegEnBom', 'LongSwrd'], ['TankCan1', 'FireBrn2', 'FireSwrd'], ['M-Cannon', 'TrnArrw2', 'AquaSwrd'], ['TankCan2', 'DolThdr2', 'ElecSwrd'], ['GunDelS2', 'RlngLog2', 'BambSwrd'], ['TankCan3', 'Tornado', 'MoonBld'], ['TankCan3', 'AirHocky', 'LifeSrd'], ['FireBrn3', 'TrnArrw3', 'DolThdr3', 'RlngLog3', 'SuprVulc', 'LifeSrd']], anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the wait while an enemy blocks the panel in front (sub_802D588) is not modelled' },
  // Navi chips (family 0x1B, sub_80EC350 → sub_80E192C → t4 0x10): time stops (dim, name), MegaMan leaves for 0x1E frames
  // (sub_80E1854), the Navi object off_802CD5C[subfamily] runs, 0x1E frames more (sub_80E18DA), then undim. SP chips' damage
  // codes 1001–1018 read byte_8020E54[code − 1001] by the saved deletion time of that SP Navi (sub_8010AE4: BCD time ≤ 10,
  // 12 … 28 s, else the last); the app keeps no such records, and with none the ROM's own arithmetic gives the first value.
  // Roll (sub 0 → t1 0x2C, sprite 0x0C/0x50): flickers in on MegaMan's panel (16 frames), 15 more; picks the nearest free
  // panel facing an enemy ahead (sub_80C0C9A: nearest column, then row); jumps off (animation 2, 5 frames, then up 15 px a
  // frame to 160), drops onto it, 5 frames, animation 3 for 9, then hits the panel in front 3 times 10 frames apart
  // (0x4050001); 10 frames, jumps off; 10 frames, MegaMan back, he heals 3 × the damage (sub_80E199A), 0x5A frames. With
  // no target she only jumps off and heals.
  Roll: { kind: 'navichip', navi: 'Roll', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Roll2: { kind: 'navichip', navi: 'Roll', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Roll3: { kind: 'navichip', navi: 'Roll', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // ProtoMan (sub 1 → t1 0x3C, sprite 8/0xB): flickers in, 0x1E frames; then column by column from the one ahead, top row
  // first, every enemy whose front panel stands and is free (or is MegaMan's): vanish 3, appear there 3, swing (animation 5)
  // 0x14 frames with a WideSword cut 10 frames in (0x705FF04: the enemy's column, rows ±1); the scan goes on from there.
  // Then animation 4 for 5 frames and gone (sub_80C2804 … sub_80C29FC).
  ProtoMan: { kind: 'navichip', navi: 'ProtoMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ProtoMnEX: { kind: 'navichip', navi: 'ProtoMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ProtoMnSP: { kind: 'navichip', navi: 'ProtoMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // HeatMan (sub 2 → t1 0x7, sprite 8/1): appears (animation 3, 5 frames) on MegaMan's panel; if it stands: 0x1E frames,
  // aim (0xF) 10, fire (0x15): floor flames t3 0x26 (sub_80B9240 → sub_80C8DE0, burn 0x1E) on the standing panels of a cone
  // ahead: 1 panel, then rows ±1 two ahead, then rows ±2 three ahead; animation 0x10 after 8; 0x3C in all; vanish 4.
  HeatMan: { kind: 'navichip', navi: 'HeatMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  HeatManEX: { kind: 'navichip', navi: 'HeatMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  HeatManSP: { kind: 'navichip', navi: 'HeatMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // ElecMan (sub 3 → t1 0x8, sprite 8/2): appears 3 frames, 0x1E, charge (0x12) 0xD; animation 0x13 and a bolt t3 0x64 on
  // every panel holding an enemy in the 5×5 round him (panel list 0x26, sub_80B9458(0)); 0x3C later one on every panel
  // holding a neutral obstacle (flag 0x800000, (1)); 0x78 in all, vanish 3. A bolt flashes its panel 0x14 frames, then
  // strikes (region 1); on an obstacle it also shocks the 8 panels round it with status 0x12 (sub_80D0F32, 0xA050301).
  ElecMan: { kind: 'navichip', navi: 'ElecMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the app\'s cubes are its only neutral obstacles' },
  ElecManEX: { kind: 'navichip', navi: 'ElecMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ElecManSP: { kind: 'navichip', navi: 'ElecMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // SlashMan (sub 4 → t1 0xD, sprite 8/3): appears 3, 10; from MegaMan's front column back toward himself, each column with
  // free panels of MegaMan's gets a kunai t3 0x62 (Param1 1, sprite 0x10/0x39) on each of them, 0xF frames apart
  // (sub_80BA1D6, sub_80BA238), animation 0x14 meanwhile; a kunai hovers 0x28, is armed 0xF (region 1 on its panel; pressing
  // B then makes it home: sub_80D0A80), then flies 12 px a frame forward, or toward the first enemy found in rows 0, −1, +1,
  // −2, +2 ahead (sub_80D09BE), gone at its first hit. 0x3C frames later SlashMan warps (0x10) before the first enemy ahead
  // whose front panel is free (sub_80BA294) and cuts (animation 0x10, 0x700FF04: that column, rows ±1) for 0x1E; vanish 3.
  SlashMan: { kind: 'navichip', navi: 'SlashMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SlashMnEX: { kind: 'navichip', navi: 'SlashMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SlashMnSP: { kind: 'navichip', navi: 'SlashMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // EraseMan (sub 5 → t1 0x15 sub_80BB608, sprite 8/4): appears 3, waits 0x1E, then aims up to 0x168 frames: a line of
  // markers (t4 0x62, sprite 0x10/0x50, Param1 frames) from the panel ahead, turning every Param1 frames (20/16/12) through
  // byte_80BB88C by row (top: straight, down; middle: up, straight, down, straight; bottom: up, straight) with the
  // directions of byte_80BB860; A (AIData +0x2C bit 0: keys newly pressed during the time stop) or the time running out fires: animation 0x11 for 10, then 0x12 and a
  // beam piece t3 0xC3 (sprite 0x10/0x51) on every panel of the line for 0x3C, each hitting once with paralysis (status
  // 0x10), then vanish 3.
  // ChargeMan (sub 6 → t1 0x16 sub_80BB914, sprite 8/5): appears 3; cars t3 0xAC (sprite 0x10/0x54) on up to 5 free
  // solid panels behind him (sub_80BBB38); 0x3C later (animation 0xF from 0x1E left) he and the cars run forward at
  // 4 px a frame for |7 − x| × 10 frames, each hitting every panel it enters (0x6050A01, sub_80BBB18 / sub_80DB078); a
  // panel that is not solid stops him (vanish 3) or breaks a car (effect 0x12).
  // SpoutMan (sub 7 → t1 0xB sub_80B9518, sprite 8/0xB): appears 6, waits 0x1E; on columns 1–2 he winds up (animation
  // 0xF, 0x10 after 9) for 0x42 and sprays (0x15) the hose t3 0x17 for 0x5A: Param3 = the first column ahead holding an
  // enemy, else the last (sub_80B9776); the tip stops at the first occupied panel of his row or at that column
  // (sub_80C6F08); the panels between and the tip ±1 row are hit every 0x1E (3 hits), then vanish 8. Beyond column 2 he aims
  // (0x13) 0x14 and throws (0x14) a water bomb t3 0x22 (sub_80C86B0, Param1 4): from 0x18 px ahead at 4 px a frame for 14
  // frames; on a solid panel a splash t3 0x23 (sub_80C8806) there, cracking it, and one on the next panel if solid; 0x3C.
  // TomahawkMan (sub 8 → t1 0x7 sub_80B97C0, sprite 8/7): appears 3, waits 0x1E, winds up (animation 0xF) 0x1E, swings
  // (0x10) for 0x3C: 5 frames in, region 0x700FF11 on the panel ahead (shape 0x11: that column and the next, rows ±1),
  // effect 0x33 there (sprite 0x0C/0x15) and a 0x1E shake; vanish 3.
  // TenguMan (sub 9 → t1 0x9 sub_80B9C14, sprite 8/8): appears 3, waits 0x1E, vanishes (animation 4, 0x17); then dashes
  // from game panel (0, 3) at 5 px a frame gaining 0xA000 a frame for 0x28 (animation 0x13), and from (2, 0) diagonally down
  // at 12 px across and 0x73333 down for 16 (animation 0x14); each panel he enters gets region 4 (his column, rows ±1),
  // so the first dash sweeps the bottom two rows and the second the diagonal.
  // GroundMan (sub 10 → t1 0x17 sub_80BBBBC, sprite 8/9): appears 9; backs up 0.5 px a frame (animation 0x11 from 0x19
  // left of 0x28), then drills forward at 8 px a frame (0x12) for |6 − x| × 5 frames, hitting each panel he enters
  // (0x15050A01); a hole or an occupied panel makes him vanish there. If he reaches the end, the screen shakes 0x96 and every
  // 0x19 a rock (t3 0x80, Param1 0xA) targets an enemy's panel, else any enemy panel, never the last one: highlighted 0xA,
  // falls 0x19 from Z 0xA0, hits and cracks its panel. Vanish 4.
  // DustMan (sub 11 → t1 0x18 sub_80BBF30, sprite 8/0xA): appears 10; 0xA into a 0x14 wait he takes up to 8 field objects
  // (BattleState +0xA0, not types 0xD3 / 0xDA / 0xE9 / 0xEA; flag2 0x8000); animation 0xF for 0x22 (0x11 from 9 left);
  // then his arm (t3 0xB0, animation 0x19) flies 6 px a frame from 0x12 px ahead to the centre of the first occupied panel
  // in his row, else the last column, and slams (0x1A): 5 frames in, region 0x15050A01, crack and shake; and every 0x14
  // one taken object flies down his row (t3 0xB3, 6 px a frame, Z 0x10) and hits the first thing it meets. Vanish 4.
  // BlastMan (sub 12 → t1 0x6 sub_80B8EC4, sprite 8/0xC): appears 3, waits 0x1E, charges (animation 0xA) 0x14, then
  // (0xB) a fire t3 0x21 (Param1 4, Param2 1: animation 0x11) from game column 0 on his row and the rows above and below
  // (sub_80B903A) runs right at 6 px a frame for 0x118 px, lighting its panel and stopping at its first hit; 0x3C, vanish 3.
  // DiveMan (sub 13 → t1 0xB sub_80B99E4, sprite 8/0xD): surfaces (animation 7) 0x13, waits 0x1E, leaps (4) 0x1E with a
  // shake, slams (5) for 0x3C: on each row, MegaMan's front panel (object_getClosestPanelMatchingRowFiltered), if solid and
  // free, gets a wave t3 0x39 (animation 0x14): region 0xA050201 on its panel for 0x20 and, 0x13 in, on the next two for
  // 0xD; effect 0x2B (animation 0x15) on them. A shake 0x1E from 0x1E in, leaves (8) after 0xE.
  // CircusMan (sub 14 → t1 0xE sub_80BA388, sprite 8/0xE): appears (animation 0x13) 0xA, waits 0x1E, leaps (0xD) 0x13, lands
  // 3 panels ahead from Z 0x1E (0xE, 6 a frame for 5). With an enemy on that panel: 0xF for 0x2E, then 0x10 for 0x48 with
  // region 0x1605FF01 on his panel every 0xC (6 hits) and dust (effect 0x21, sprite 0x14/0x04, ±0x1F px across and ±0xF up round 0x14, sub_80BA6B6), 0x11 for 7; without one he waits
  // 0x14. Then he rises (0x12) 6 a frame for 5.
  // JudgeMan (sub 15 → t1 0xF sub_80BA75C, sprite 8/0xF): appears 2, waits 0x1E, raises his book (animation 6; the book t4 0x5A is JudgeMan's animation 8) 0xF, whips
  // (7) the 3 panels ahead (0x19050301, hit modifier 1, status 0x11: paralysis), 0x1E. Then every panel of MegaMan's the enemy
  // holds, solid and free (sub_80BA9A4; columns 5→2, rows top down), gets a copy of him (t3 0x94, animation 0xA): after
  // index × 12 + 0x1E it walks (0xB) 0x24000 a frame toward the first enemy ahead in its row, else the first column with an
  // enemy, across first, and hits the first enemy it meets for Param1 = params[0] (20 / 30 / 40); when all are gone those
  // columns are handed back (object_setPanelAllianceTimerShort). Vanish 2.
  // ElementMan (sub 16 → t1 0x10 sub_80BAAB0, sprite 8/0x10): appears 2, waits 0xA, then shows an element (palettes
  // dword_80BAC4C 2 / 4 / 8 / 6), the next every Param1 frames (16 / 14 / 12); after Param1
  // × 20 a random one (A = AIData +0x2C bit 0 picks). Casts (animation 5, 7 from 0x10 left) 0x23, then: fire, a meteor t3 0x8D on every enemy's panel 0xC
  // apart, landing 0x11 later; aqua, t3 0x8E on the 3 panels ahead (rows ±1): hit at once with status 0x50, panel to ice,
  // 0x1E; elec, t3 0xB8 on the column 3 ahead, rows top down 0x10 apart: hit and break the panel; wood, every solid panel
  // turns to grass first (sub_80BAF06), then t3 0xB9 towers along his row ahead every 0xF while solid, up to 5. 0x14, vanish 2.
  // Colonel (sub 17 → t1 0x1 sub_80B828C, sprite 8/0x12): fades in, waits 0x1E, readies (animation 6) 0x28, slashes (5,
  // saber t1 0x5 entry 0x1F: sprite 0x10/0x5A); 8 frames in, a 0x23 shake and, unless he stands on the last column:
  // Screen Divide (Param3 0): region 0x705FF29 (list 0x29: columns +0..+2 of the top and bottom rows and the middle of the
  // middle column) on the first column ahead that is wholly the enemy's, middle row, effect 0x38; CrossDiv (Param3 1 =
  // params[2]): at the first enemy in his row ahead (else 3 ahead), 0x705FF0B (an X, list 0xB) and 0x705FF01 (its centre
  // again), effects 0x36 / 0x37. Vanish 5.
  // HackJack / Django (subs 18 / 19): off_802CD5C holds NULL for both in the US ROMs, so the game has no Navi to call (these
  // chips came from the Japanese Boktai link). The app runs the Navi-chip frame (time stop, name, MegaMan away and back) with
  // no attack instead of jumping to address 0.
  // BigHook (sub 23 → sub_80EA11C, t4 0x8C with Param1 1, Param2 10): no Navi; FlmHook's two flames t3 0xCA on fixed game
  // columns 4 and 5 (0x14 apart), Param2 1: start angles 0x16 / 0xD2 (byte_80DE89C), 0x280 a frame (off_80DE9DC), palette 1,
  // hit effect 10, afterimages 0xA1EF (not drawn); 0xA after the second; inside the time stop.
  // Bass (sub 26 → t1 0x4F bassChipObject_80C3970, sprite 8/0x13): 100 frames, rising 0.5 px a frame for the last 0x50;
  // animation 0xA to its end (6 frames), then 0xC and 24 volleys 8 frames apart of 2 shots t3 0x9 (r4 0x1001400) on the
  // columns from game 4 on that hold enemy panels: 5/8 an enemy's panel, else any panel, neither used in the last 22 frames
  // (bassChipObject_80C3B54); each is lit 0x14, then blasts (sprite 0x10/0x26) if solid. 12, idle 0x1E, gone (effect 0x12).
  Bass: { kind: 'navichip', navi: 'Bass', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // BassAnly (sub 27 → t1 0x50 sub_80C3CE8, sprite 8/0x13): 0x33, animation 8 to its end, 0xD for 0x1F, then 9 for 0x79:
  // at 15, 35, 55, 75 frames a dark shot t3 0xC1 (Param1 3, Param2 −1 / +1 / −1 / +1, sprite 0x10/0x0D) from 0x18 px ahead:
  // 0x38000 across and 0x18000 up / down for 0x10 frames, then straight; region 1 on every new panel, so it goes through
  // enemies; it ends off the field or over a panel that is not solid. Idle 0x14, gone (effect 0x12).
  BassAnly: { kind: 'navichip', navi: 'BassAnly', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // DeltaRay (sub 28 → t1 0x3D sub_80C2A78, ProtoMan's sprite 8/0xB): fades in, 0x3C; the first enemy (columns ahead, rows
  // top down) whose up-back diagonal panel is free is marked (effect 0x28) 0x1E; then three cuts, each after vanishing 3:
  // ProtoMan appears 3 at that panel + (−1, −1), then + (2, 1), then + (−2, 1) (byte_80C2F20; the 2nd facing back) if it is
  // free, and slashes 0x14 (sword t1 0x5 entry 3): at 0xA left region 0x705FF04 on the panel in front (rows ±1), effect 0x27.
  // Each next cut needs A newly pressed while more than 5 frames are left (AIData +0x2C bit 0). After all 3 he returns and
  // shows the Δ (animation 0xF, 0x3C; t4 0x31, not drawn). Vanish 5.
  DeltaRay: { kind: 'navichip', navi: 'DeltaRay', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // DblBeast (family 0x15 sub 37 → sub_80E943E → t4 0x7F): time stop, MegaMan out 0x1E, then MegaMan's Gregar Beast form
  // (t1 0x33, sprite 0/0xB) and Falzar Beast form (t1 0x34, sprite 0/0xC) take turns on the enemies (sub_80C1EF4 /
  // sub_80C2518 pick a free panel round each enemy in turn, off_80C1FE0 / off_80C25E4; none → back beside MegaMan, no
  // attack), 0x1E rest between attacks. Gregar: sword (list 4, 50, at 0x12 left), claw (list 2, 20 every 0xA), buster (5
  // every 5 at the first occupied panel ahead), slam (list 2, 50, twice 0xF apart, shake). Falzar: wings (+2, 10 every 4,
  // effect 0x59), sword (list 2, 50), sword (list 4, 50). Damage is these plus ExtraVars (0 with no attack boost); the chip's
  // own damage is 0. 0x1E, MegaMan back. Attachments other than the swords are not drawn.
  // Gregar / Falzar (family 0x15 subs 34 / 35): off_802CCB4 holds NULL for both in the US ROMs (as for HackJack / Django);
  // the app shows the time stop and the name with no attack instead of jumping to address 0.
  Gregar: { kind: 'navichip', navi: 'none', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Falzar: { kind: 'navichip', navi: 'none', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // BeastOut (Giga, family 0x1C sub 0 → sub_80104E0): only the smoke puff t4 0x14 4 px ahead, 0x30 up, sound 0x90; no region.
  BeastOut: { kind: 'puff', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  DblBeast: { kind: 'navichip', navi: 'DblBeast', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // CornFsta (PA, family 0x15 sub 29 → sub_80E7F16 → t4 0x68): time stop; a copy of MegaMan (t1 0x1E, animation 0xA, gun
  // t1 0x5 entry 0x18) fires after 10 frames a shot t3 0xAA from the panel ahead, one panel a frame; it bursts on its first hit
  // or the panel after; then every 8 frames, 15 more times (Timer2 to 0x10), a corn blast round that point (3×3,
  // byte_80DACC0): on 6/16 an enemy's panel there, else a panel without an enemy not among the last three blasts
  // (chooseCornfiestaPanelXY_80DABC4); each blast shakes 0x14. Each blast (t3 0x10, sub_80C65A0) sets its own Param2 = 2:
  // two rounds of 13 frames (Timer 0x0C past 0), the region re-armed each round and cleared on a hit, so up to 2 hits;
  // the first round turns a standing panel to grass (panel type 6). r4 0xFF = no chain blasts (sub_80C673A skipped).
  CornFsta: { kind: 'navichip', navi: 'CornFsta', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // DblHero (PA, family 0x15 sub 30 → t4 0x6A → dblHeroObject_t1_0x1f_80BCD14): a copy of MegaMan and ProtoMan (Param1 1,
  // sprite 8/0xB) 10 px either side of MegaMan's panel. ProtoMan fades in, 0x1E; the copy charges 0x3C, then 10 rounds of
  // 0xF frames: each a region per row from that row's first enemy panel to the edge (sub_80BD24C / sub_80BD278, shapes
  // byte_80BD2CC, 0x405FF00), and effect 0x21 on random enemy panels at 0, 5 and 10 (sub_80BD2D8, both of them); ProtoMan's
  // cuts carry no region. 0x1E, then both leave.
  DblHero: { kind: 'navichip', navi: 'DblHero', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'charge effects 0x4E / 0x4F not drawn' },
  // TwinLdrs (PA, Navi sub 20 → sub_80BD9A2 → t1 0x20): ProtoMan (Param1 0) and Colonel (Param1 1) fade in, 0x1E. ProtoMan
  // warps (vanish 3) in front of each enemy he can reach, columns ahead and rows top down (sub_80BD5A8: the front panel free or
  // MegaMan's), and cuts (sword t1 0x5 entry 0x11): 5 frames in, 0x405FF04 on the panel ahead, effect 0x27, shake 0xA; 0xA
  // each. Then Colonel (saber entry 0x1F) cuts an X at the first enemy in his row ahead, else game column 5 (sub_80BDA08):
  // 0x405FF12 and 0x405FF13 (lists 0x12 and 0x13; the centre twice), effects 0x36 / 0x37, shake 0x23; 0x1E, 0x14, gone.
  TwinLdrs: { kind: 'navichip', navi: 'TwinLdrs', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'when Colonel starts (his Param3 reaching 0xC) is taken as ProtoMan finishing' },
  // SunMoon (PA, Navi sub 25 → t1 0x24, sprite 0x0C/0x64): 0x40 above MegaMan's panel; 0x3C, then (animation 2) 6 fireballs
  // t3 0xB5 0xF apart to the panel 3 ahead in his row, each landing 0x11 later with region 1 for 0x32 fire (crack / break by
  // byte_80DBEE0, not drawn); 0x1E, a palette flash 0x1E, 0x1E; (animation 3) the moon t3 0xB6 on that panel: after 3, a
  // region 0x3005FF01 for 2 every frame for 0x64; 0x1E, flash, 0x1E; then a shake 0xA and it drops onto that panel over 0x10:
  // on a solid or occupied panel region 0xA05FF0F (3×3) with the chip's damage and a 0x1E shake; 0x3C.
  SunMoon: { kind: 'navichip', navi: 'SunMoon', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 't3 0xB5 sprite not drawn (FireHit fist used); the moon\'s first region 0x1705FF01 with 0x2000 not modelled' },
  // Darkness (PA, Navi sub 24 → sub_80BFCD0 → t1 0x25, byte_80BF7A8: Param1 0 a dark copy of MegaMan, palette 0x19; 1 Bass):
  // the copy fades in (0x20), 0x1E, readies 0x1E (animation 0xA, t1 0x5 entry 0x32), then a 0x6A shake and dark pillars
  // t3 0x61 (Param1 5, sprite 0x0C/0x1C) 8 frames apart: 1 ahead; 2 ahead rows ±1; 3 ahead rows ±1 (each hits once, the
  // chip's damage); Bass dives in from 100 px behind and up at 10 px a frame for 10, charges 0x28 and cuts (animation 5, t1 0x5
  // entry 3): 10 frames in, region 0x405FF11 (list 0x11: 2 columns × 3 rows) ahead, shake 0x28. That Bass starts after the
  // pillars is taken from the copy's action order; palettes are not applied.
  Darkness: { kind: 'navichip', navi: 'Darkness', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BigHook: { kind: 'navichip', navi: 'BigHook', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  HackJack: { kind: 'navichip', navi: 'none', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  HackJckEX: { kind: 'navichip', navi: 'none', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  HackJckSP: { kind: 'navichip', navi: 'none', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Django: { kind: 'navichip', navi: 'none', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Django2: { kind: 'navichip', navi: 'none', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Django3: { kind: 'navichip', navi: 'none', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Colonel: { kind: 'navichip', navi: 'Colonel', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ColonelEX: { kind: 'navichip', navi: 'Colonel', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ColonelSP: { kind: 'navichip', navi: 'Colonel', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  CrossDiv: { kind: 'navichip', navi: 'Colonel', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ElmntMan: { kind: 'navichip', navi: 'ElementMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ElmntMnEX: { kind: 'navichip', navi: 'ElementMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ElmntMnSP: { kind: 'navichip', navi: 'ElementMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  JudgeMan: { kind: 'navichip', navi: 'JudgeMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  JudgeMnEX: { kind: 'navichip', navi: 'JudgeMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  JudgeMnSP: { kind: 'navichip', navi: 'JudgeMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  CrcusMan: { kind: 'navichip', navi: 'CircusMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  CrcusMnEX: { kind: 'navichip', navi: 'CircusMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  CrcusMnSP: { kind: 'navichip', navi: 'CircusMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DiveMan: { kind: 'navichip', navi: 'DiveMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DiveManEX: { kind: 'navichip', navi: 'DiveMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DiveManSP: { kind: 'navichip', navi: 'DiveMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BlastMan: { kind: 'navichip', navi: 'BlastMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BlastMnEX: { kind: 'navichip', navi: 'BlastMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BlastMnSP: { kind: 'navichip', navi: 'BlastMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DustMan: { kind: 'navichip', navi: 'DustMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DustManEX: { kind: 'navichip', navi: 'DustMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DustManSP: { kind: 'navichip', navi: 'DustMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GrndMan: { kind: 'navichip', navi: 'GroundMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GrndManEX: { kind: 'navichip', navi: 'GroundMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GrndManSP: { kind: 'navichip', navi: 'GroundMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  TenguMan: { kind: 'navichip', navi: 'TenguMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  TenguMnEX: { kind: 'navichip', navi: 'TenguMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  TenguMnSP: { kind: 'navichip', navi: 'TenguMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  TmhkMan: { kind: 'navichip', navi: 'TomahawkMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  TmhkManEX: { kind: 'navichip', navi: 'TomahawkMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  TmhkManSP: { kind: 'navichip', navi: 'TomahawkMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SpoutMan: { kind: 'navichip', navi: 'SpoutMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SpoutMnEX: { kind: 'navichip', navi: 'SpoutMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SpoutMnSP: { kind: 'navichip', navi: 'SpoutMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ChrgeMan: { kind: 'navichip', navi: 'ChargeMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ChrgeMnEX: { kind: 'navichip', navi: 'ChargeMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ChrgeMnSP: { kind: 'navichip', navi: 'ChargeMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  EraseMan: { kind: 'navichip', navi: 'EraseMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  EraseMnEX: { kind: 'navichip', navi: 'EraseMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  EraseMnSP: { kind: 'navichip', navi: 'EraseMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Snake: { kind: 'snake', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // GrabBnsh / GrabRvng (sub 15 → t4 0x22, sub_80E2D08): every panel of MegaMan's the enemy holds (sub_800D618: original
  // alliance ≠ current, original = his) gets effect 0x3B and goes back soon (object_setPanelAllianceTimerShort); then, after
  // 0x1E, once per panel taken back and 0x1E apart, every enemy-occupied panel (byte_80E2E24: 0x200000) is struck (t3 0x46,
  // sprite 0x0C/0x13) with the chip's damage; 0x3C after. With no stolen panel it ends after 0x1E.
  GrabBnsh: { kind: 'grabback', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the CPU enemies here never steal MegaMan\'s panels, so in practice it only stops time' },
  GrabRvng: { kind: 'grabback', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the CPU enemies here never steal MegaMan\'s panels, so in practice it only stops time' },
  // Anubis (sub 17 → t4 0x33, sub_80E4130, hold 0x78 → sub_80CF374 → t3 0x55): a statue (byte_80CF0C0[0]: sprite 0x0C/0x30,
  // every 6 frames, animation 0, HP 100, Timer 0xBB8) drops on the panel ahead from Z 0xA0 at 8 px a frame (shake 0x1E; it
  // breaks if the panel is not solid and free), then every 6 frames hits the whole enemy area (byte_80CF31C: region 0x82,
  // collision 0x52) with the chip's damage (1), and every 0x10 frames shows an effect on a random enemy panel.
  // PoisPhar (PA, the same sub 17 with Param1 1): byte_80CF0C0[1] = animation 1, a hit every frame, HP 100, Timer 0x5A1.
  PoisPhar: { kind: 'place', obj: 'Anubis', sprite: 'anubisfx', seq: 'pharaoh', pal: 0, hp: 100, life: 0x5A1 + 20, every: 1, ahead: true, freeze: true, hold: 120, anubis: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Anubis: { kind: 'place', obj: 'Anubis', sprite: 'anubisfx', seq: 'idle', pal: 0, hp: 100, life: 3000 + 20, ahead: true, freeze: true, hold: 120, anubis: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // Guardian (sub 14 → t4 0x52, sub_80E679C, hold 0x1E): on the panel ahead (needs 0x10, not 0x0F880080) a statue t3 0x7D
  // (sub_80D4CA4: sprite 0x0C/0x35, HP 1, Timer 0x1770, collision 0x0E / 0x0F from frame 3). When an attack hits it, it takes
  // the attacker's alliance (sub_80D4FF6: 0x55000000 = MegaMan's side, 0xAA000000 = the enemy's) and stops time (t4 0x53, its
  // name, 0x3C): it strikes every panel the other side occupies (byte_80D4EB4: 0x85 / 0x84) with the chip's damage, the
  // screen shakes 0x3C, then it crumbles. Hit by MegaMan it strikes the enemies; hit by an enemy it strikes MegaMan.
  Guardian: { kind: 'place', obj: 'Guardian', sprite: 'guardianfx', seq: 'idle', pal: 0, hp: 1, life: 6000, ahead: true, freeze: true, hold: 30, guardian: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // BugFix (sub 26 → t4 0x3B, sub_80E4954): sub_80E49C4 zeroes MegaMan's bug stats (navi stats 0x31, 0x13, 0x14, 0x16, 0x54,
  // 0x24, 0x19, 0x18, …) and the HP drain; a copy of him (t1 0x5D, sub_80C4958) flashes white, faster and faster, for 0x78
  // frames, then 0x1E; the freeze ends with it.
  BugFix: { kind: 'bugfix', freeze: true, hold: 0x78 + 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // Otenko (sub 18 → t4 0x5F, sub_80E7668, hold 0x3C): on the panel ahead (byte_80E76C4: needs 0x10, not 0x0F880080) t3 0xAD
  // (sub_80DB108: sprite 0x0C/0x00, HP 100, Timer 0x708). 5 frames on, animation 1, then every 5 frames (sub_80DB1E0): if
  // MegaMan's next chip can take a bonus (ChipData flags bit 1), +1 to its damage; at most 0x32 for the same chip.
  Otenko: { kind: 'place', obj: 'Otenko', sprite: 'otenkofx', seq: 'idle', pal: 0, hp: 100, life: 1800, ahead: true, freeze: true, hold: 60, otenko: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // CircGun (sub 19 → t4 0x5E, sub_80E75AC → t3 0x89, sub_80D65FC): inside the freeze a cursor (sprite 0x10/0x45) starts on
  // the back enemy column, top row (dword_80E75FC), and runs down / up the column, then along the row while the next column
  // has enemy panels, bouncing at the edges; a step every params[0] + 1 = 3 frames (1 after a bounce). The chip button, or
  // 0x168 frames, arms it: the next params[1] = 4 panels it leaves each get a marker (t3 0x8A) that hits 0x14 + 4 × params[0]
  // = 28 frames later (0x0A050001, solid panels only). Then 0x1E.
  CircGun: { kind: 'cursor', cursor: 'circgun', every: 3, freeze: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // NumbrBl (sub 22 → t4 0x69, sub_80E7F80 → sub_80C31F0 → t1 0x45, a copy of MegaMan): damage code 1021 → sub_8010BF0 =
  // MegaMan's HP mod 100, taken when the chip is used. Inside the freeze: 0x14, then params[0] = 4 balls, 0x12 frames apart
  // (sub_80C314E → sub_80D73D6 → t3 0x91, sprite 0x10/0x46): each shows 0xE, waits Param2 = 0xA (animation 1), then rolls
  // from the panel ahead at 3 px a frame and bursts on the first thing it touches (collision 4 / 5). Then 0x3C.
  NumbrBl: { kind: 'numberball', freeze: true, hold: 0x14 + 4 * 0x12 + 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // BlzrdBal (sub 21 → t4 0x58, sub_80E6FCC, hold 0x78 → sub_80B8BA0 → t1 0x4, a copy of MegaMan): after 0x22 frames
  // (animation 0xC at 4 left) a snowball t3 0xB2 (sprite 0x10/0x47) starts 10 px ahead of him and rolls 3 px a frame,
  // hitting each panel it enters (collision 4 / 5); a helper 20 px in front (t3 0xB7, sub_80DC310) swallows field objects
  // (name ids 0xCD–0xFF, sub_80DC3B2) and each one adds the chip's damage again (animation 1 from the first). It stops
  // off a solid panel.
  BlzrdBal: { kind: 'blizzard', freeze: true, hold: 0x78, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the snowball rolls once time runs again' },
  // LifeSync (sub 7 → t4 0x5C, sub_80E72C8): a cursor 2 panels ahead in MegaMan's row; if an enemy stands there, every
  // other enemy is linked to it (0x14, then 0x3C) and gets its HP (sub_80E73A2), then 0x1E. Cybeasts (0x49–0x4E) are left out.
  LifeSync: { kind: 'lifesync', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // SumnBlk (sub 36 → t4 0x7C, sub_80E9164): only when the panel ahead is a hole (no 0x0F800010). A creature (t1 0x32,
  // sprite 4/0x1D, palette level × 3) rises from it: 0x18, animation 5 to its end, animation 4 for 0x1E; then it picks an
  // enemy at least 2 columns from MegaMan with a free panel in front (sub_80C18B0: walked from the last slot, joining
  // while no farther than the nearest so far, then the top-most row, ties to the later), warps there (effects 0x15 /
  // 0x14, 2 frames), animation 1 to its end, 0xA, animation 2: a slash on the column in front (0x0705FF04, rows ±1, sword
  // type 7, effect 0x16), animation 2 to its end, 0x10, then back to the hole (0x10). Inside the freeze.
  SumnBlk1: { kind: 'sumnblk', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SumnBlk2: { kind: 'sumnblk', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SumnBlk3: { kind: 'sumnblk', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // ColorPt / DblPoint (sub 27 → t4 0x50, sub_80E64C4 / sub_80E650A): in each row, the enemy's front panel (sub_800D4D0)
  // if it is solid, free and his to take (sub_800D668) becomes MegaMan's (object_setPanelAllianceTimerLong, 0x708) under a
  // point (t4 0x51, sprite 0x0C/0x13, palette params[0] × 4): 0x13 frames, rises 4 px a frame to 16, 0x10, then flies at
  // MegaMan speeding up 0x4000 a frame; reaching him it adds params[1] (10 / 20) to his next chip's damage if that chip takes
  // bonuses (sub_80E667C). The freeze ends when the last point arrives.
  ColorPt: { kind: 'colorpoint', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DblPoint: { kind: 'colorpoint', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // HubBatc (sub 38, Param1 0 → t4 0x84, sub_80E95D8, 0x3C): buster Attack raised to 5 (sub_801265A), Speed 4, Charge 4,
  // CustomLevel 8, FloatShoes / AirShoes / UnderShirt (navi stats 0x1B–0x1D, object flags 0x40030), the custom bug pushed
  // back a turn, B+Left 0x3B if none. For the rest of the battle.
  HubBatc: { kind: 'hubbatch', freeze: true, hold: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'B+Left ability 0x3B is not mapped in the app' },
  // Family 0x1C (sub_80EC39C): the attack ends at once (exitAttackState); off_80EC3F0[subfamily] spawns the object.
  // FireHit (sub 8, sub_80CFE08 → sub_80CFE5C): looks ahead for the first column with an enemy (panel flag 0x4000000) and puts
  // a fist t3 0x5B (sprite 0x14/0x1A) on each enemy row, but the column it puts them in stops moving after two empty columns,
  // so the fists never land more than 3 columns ahead. The fist flashes the panel 10 frames, hits once (0x4050101), then
  // shows its animation 0x25 frames (sub_80CFD80 / sub_80CFDB0).
  // SandWrm (sub 12, sandwormAttack_80DEDE0): for each of the first 4 enemies, if the panel behind it is standable and empty
  // (0x10000 set, 0x05800000 clear), a worm (t3 0xCB, the SnakeArm sprite 0x04/0x1A, palette = params[0]) leaps from there
  // one panel forward onto the enemy over 0x10 frames, 0x16 px high (byte_80DEA50, byte_80DEE58), animations 1–4 by quarter;
  // it hits the panel it enters (region 1, 0xA / 5), then is gone; its holes stay 20 frames (byte_80DEA70). An enemy in the
  // back column, or with something behind it, is not attacked.
  SandWrm1: { kind: 'sandworm', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  SandWrm2: { kind: 'sandworm', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  SandWrm3: { kind: 'sandworm', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  // Family 0x1C subfamily → off_80EC3F0 index: 17 sub_80C6330, 19 sub_80DB4B4 (JustcOne), 20 sub_80CD4AC, 21 sub_80E4FCA
  // (GolmHit), 22 sub_80C9ECE (ColArmy). (0.86.0 had JustcOne's hand under GolmHit.)
  // JustcOne (sub 19, sub_80DB4B4 → t3 0xAE): a hand (sprite 0x0C/0x62) drops on the enemies' middle panel of their second
  // column (ROM 5, 2) from 0x100 px up and behind, 16 px a frame for 16 frames. Only if that panel holds something
  // (0xF800010): it hits it (chip damage), hits the 8 panels round it for 100 (regions 0x405FF0A / 0x405FF0C = panel lists
  // 0xA and 0xC, damage (r6 & 0xFFFFF000) + 0x64), cracks the 3×3 (list 0xF), shakes 0x2D frames (sub_80DB3B4, sub_80DB4CE).
  // Then it stays 0x1E frames, blinking.
  JustcOne: { kind: 'justcone', anim: 'idle', lock: 1, confidence: 'rom-verified', note: 'the 100 for the 8 round panels is read from the region\'s damage word' },
  // GolmHit (sub 21, sub_80E4FCA → t4 0x3F, sprite 0x10/0x30, palette params[0]): aims at the nearest enemy-side panel in
  // MegaMan's row (filter 0x10000 / not 0x20); flies in 0x5F px back and 0x28 up at 0x20.8 / 12.5 px a frame for 2 frames,
  // then 10 px back and 0x1E up at 5 / 15 px for 2 more (animation 4, then 3). On a standing panel (flag 0x10) it hits that
  // panel and the ones above and below that stand (0x1505FF01, sub_80E5050), shakes 0x1E, cracks only if params[2] (never for
  // the chips), and stays 0x2D frames; over a hole it hits that one panel and is gone.
  GolmHit1: { kind: 'golmhit', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  GolmHit2: { kind: 'golmhit', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  GolmHit3: { kind: 'golmhit', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  // ColArmy (sub 22, sub_80C9ECE): every field object (BattleState +0xA0 list, both sides; not NameID 0xDA or collision flags
  // 0x348000) is taken away (sub_800F898) and a soldier (t3 0x30, sprite 0x10/0x1D) stands on its panel. It faces an enemy
  // ahead in its row; with none ahead it turns round if one is behind or it is in the back column (sub_80C9F18). It shows at
  // frame 0x12, and from frame 0x30 fires 3 shots 10 frames apart (t3 0x12: one panel a frame, the first thing it meets,
  // chip damage), then leaves (animation 2).
  ColArmy: { kind: 'colarmy', anim: 'idle', lock: 1, confidence: 'rom-verified', note: 'every placed object in the app counts as a field object' },
  // SyncTrgr (sub 13, sub_80EC44C): sub_8015BEC(alliance, 0xFF) = Full Synchro, unless Tired / Angry hold the emotion.
  SyncTrgr: { kind: 'synctrgr', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  // FlmHook (sub 14, sub_80EA11C → t4 0x8C): two flames t3 0xCA (sprite 0x0C/0x45), the second 0x14 frames after the first.
  // Each swings on a circle of radius 0xA000 × cos/sin (160 px) about (−0x78 + (column − 4) × 0x28, 0x30) in field pixels
  // (panel x × 40 − 140, y × 24 − 20); flame 1: column = MegaMan's + 1, angle 0x16 turning −0x380 a frame; flame 2: column
  // = MegaMan's + 2, angle 0xF5 turning +0x380; 0x1E frames each (byte_80DE894, sub_80DE984). On each new field panel it
  // hits region 2 (that panel and the one in front, list byte_80198EC).
  FlmHook1: { kind: 'flmhook', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  FlmHook2: { kind: 'flmhook', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  FlmHook3: { kind: 'flmhook', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  // ColForce (sub 15, sub_80E94DC → t4 0x80, sub_80E94F8): from the far side (ROM column 5) toward MegaMan, the first column
  // with any of MegaMan's own panels that stand (0x10) and are free (not 0x03800020) gets a soldier (t3 0xCF, the ColArmy
  // sprite) on each, 10 frames apart; 0x32 frames later the next column on, until none is left. A soldier drops in, stands
  // 0x14 frames, fires 3 shots 10 apart (t3 0x12, down its row), then animation 3 for 10 and 2 for 0xD frames.
  ColForce: { kind: 'colforce', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  // Lance (sub 4, sub_80D2596 → t3 0x6F ×3): in the enemies' back column (ROM column 6), all three rows; each lance starts
  // 0x40 px further back, comes in 8 px a frame for 8 frames, hits its panel on frame 6 (0x4040401), then stays 0x14
  // frames, flickering (sub_80D2514 / sub_80D255A). Sprite 0x0C/0x44 turned to face MegaMan.
  Lance: { kind: 'lance', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  // FullCust (sub 5, sub_800AF34): custom gauge set to full (SetCustGauge 0x4000).
  FullCust: { kind: 'fullcust', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  FireHit1: { kind: 'firehit', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  FireHit2: { kind: 'firehit', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  FireHit3: { kind: 'firehit', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  // Boomer (sub 1, sub_80CA4F6 → t3 0x32, sprite 0x10/0x07): from MegaMan's back corner of the bottom row it flies along the
  // bottom row to the far column's centre, up it to the top row, then back along the top row and off (sub_80CA408);
  // byte_80CA26C[params[0]]: X 8 / 9 / 10 px, Y 0x4CCCD / 0x56666 / 0x60000 a frame; each panel it enters is hit once.
  Boomer: { kind: 'boomer', speed: [8, 4.8], anim: 'idle', lock: 1, confidence: 'rom-verified' },
  HiBoomer: { kind: 'boomer', speed: [9, 5.4], anim: 'idle', lock: 1, confidence: 'rom-verified' },
  'M-Boomer': { kind: 'boomer', speed: [10, 6], anim: 'idle', lock: 1, confidence: 'rom-verified' },
  // Charge-shot chips (sub 38 → t4 0x84): set MegaMan's charge shot (navi stat 5 BPwrAtk) for the rest of the battle; the
  // charge shot then runs as a chip action (sub_80117BA): 0x21 BugRSwrd → sword 80 (200 with a bug frag); 0x22 BgDthThd →
  // Thunder 40, elec (200 with a bug frag); 0x23 PunchArm → FireHit 100 fire; 0x24 NeedlArm → AquaNdl 40 aqua; 0x25
  // PuzzlArm → ElcPuls 100 elec (status 0x10); 0x26 BoomrArm → Boomer 100 wood. 0x3C (BugRSwrd 0x3C, arms 0x3C).
  BugRSwrd: { kind: 'chargeshot', freeze: true, hold: 0x3C, shot: { name: 'Sword', damage: 80, element: 'none' }, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the app has no bug frags, so the 200-damage version never happens' },
  BgDthThd: { kind: 'chargeshot', freeze: true, hold: 0x3C, shot: { name: 'Thunder', damage: 40, element: 'elec' }, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the app has no bug frags, so the 200-damage version never happens' },
  PunchArm: { kind: 'chargeshot', freeze: true, hold: 0x3C, shot: { name: 'FireHit1', damage: 100, element: 'fire' }, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  NeedlArm: { kind: 'chargeshot', freeze: true, hold: 0x3C, shot: { name: 'AquaNdl1', damage: 40, element: 'aqua' }, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  PuzzlArm: { kind: 'chargeshot', freeze: true, hold: 0x3C, shot: { name: 'ElcPuls1', damage: 100, element: 'elec' }, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BoomrArmSyncTrgr: { kind: 'chargeshot', freeze: true, hold: 0x3C, shot: { name: 'Boomer', damage: 100, element: 'wood' }, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the chip is BoomrArm; the ROM name string runs into the next one' },
  MiniBomb: { kind: 'throw', range: 3, flight: 40, release: 9, region: 1, anim: 'throw', lock: 22, confidence: 'rom-verified', note: 'params[0] = 0 → area 1; 40 frames in the air (t3 0x8 Timer 0x28); lock recalled' },
  CrakShot: { kind: 'crack', region: 1, anim: 'crack', lock: 22, speed: 0.2, wait: 5, confidence: 'rom-verified', note: 'family 0x22 (sub_80EC97C): the panels go 2 frames in, the action ends after 0xF + 1 + 5 + 1 frames; t3 0x33 breaks the panel, rises 8 px a frame to 0x14 (3 frames), then flies 8 px a frame' },
  // Family 0x20 (sub_80EC844): heal byte_80EC870[subfamily] = 10, 30, 50, 80, 120, 150, 200, 300, DrkRecov 1000 (sub_800E2FC),
  // then the attack ends at once.
  // DrilArm (family 0x2E, sub_80ED374): 10 frames, then animation 0xA with the drill (t1 0x5 entry 0x20) and a hit box t3 0x71
  // on the panel in front of MegaMan plus a second one in front of that (sub_80D2AB4, sub_80D2BC0: they follow him); each
  // hits every 0xC frames for Param2 = 24 frames (3 hits); a hit shakes 0xC frames. MegaMan holds Param2 + 10, then 10 to put it away.
  DrilArm: { kind: 'drill', lead: 10, every: 12, anim: 'idle', lock: 10 + 34 + 10, confidence: 'rom-verified' },
  // WindRack (family 0x3F, sub_80EE1AC): slash pose (animation 5) with the fan (t1 0x5 entry 0x2A); 9 frames in it hits the
  // column in front (0x1205FF04: panel list 4 = that panel and the ones above and below) and sends an invisible gust (t3 0x49,
  // Param1 0x80: no enemy-side limit) down each row from that column, pushing enemies back; 0x16 + 6 frames in all.
  WindRack: { kind: 'windrack', hit: 9, anim: 'windrack', lock: 0x16 + 6, confidence: 'rom-verified' },
  // Family 0x49 (sub_80EEB68 / sub_80EEC08): sword swing (animation 5, sword blade); 9 frames in, for each of the first four
  // enemies: MchnSwrd (sub 0) if it is paralysed (CollisionData +0x1C), ElemSwrd (sub 1) if its panel has 0x1C00 (grass,
  // ice, lava: table 0x3007924), AssnSwrd (sub 2) either; a sword hit (0x705FF04: its panel and the ones above and below).
  MchnSwrd: { kind: 'elemsword', when: 'paralyzed', anim: 'slash', lock: 0x16 + 6, confidence: 'rom-verified', note: 'the app keeps paralysis, bubble and freeze in one timer, so bubbled or frozen enemies count too' },
  ElemSwrd: { kind: 'elemsword', when: 'panel', anim: 'slash', lock: 0x16 + 6, confidence: 'rom-verified' },
  AssnSwrd: { kind: 'elemsword', when: 'either', anim: 'slash', lock: 0x16 + 6, confidence: 'rom-verified' },
  // Family 0x55 (sub_80EF9A2): sword swing; 9 frames in, a wave t3 0x58 (sprite 0x0C/0x14) from the panel in front, 8 px a
  // frame, region 4 (its column, rows ±1); Param2 0 (SonicBom) ends at the first hit, 1 (SprSonic) goes through.
  SonicBom: { kind: 'sonic', pierce: false, anim: 'slash', lock: 0x16 + 6, confidence: 'rom-verified' },
  SprSonic: { kind: 'sonic', pierce: true, anim: 'slash', lock: 0x16 + 6, confidence: 'rom-verified' },
  // VarSwrd / NeoVari (families 0x53 / 0x54, sub_80EF6FC / sub_80EF87C): for 0x30 frames while the chip button is held, the
  // D-pad + button presses are matched against command lists (sub_8012792: each step must equal the held keys exactly;
  // keys GBA: A 1, B 2, Right 0x10, Left 0x20, Up 0x40, Down 0x80); the first command finished picks the attack, at the
  // chip's own power. Letting go of the button or running out of time gives Sword.
  VarSwrd: { kind: 'vari', commands: [[[0x81, 0x91, 0x11], 'LongSwrd'], [[0x21, 0xA1, 0x81, 0x91, 0x11], 'FtrSword'], [[0x41, 0x11, 0x81], 'WideSwrd'], [[0x81, 0x21, 0x41, 0x11, 0x81], 'LifeSrd'], [[0x21, 0x03, 0x11, 0x03], 'SonicBom']], anim: 'idle', lock: 1e9, confidence: 'rom-verified', note: 'command lists byte_80EF698…, chips from the halfwords at 0x80EF7D8 (0x49, 0x172, 0x48, 0x153, 0x173; the disassembly shows them as code)' },
  NeoVari: { kind: 'vari', commands: [[[0x81, 0x11, 0x41], 'CrosSwrd'], [[0x21, 0x11, 0x21, 0x03], 'SprSonic'], [[0x41, 0x03, 0x81, 0x03, 0x41, 0x03], 'DblDream']], anim: 'idle', lock: 1e9, confidence: 'rom-verified', note: 'lists byte_80EF83C / 84C / 860, chips byte_80EF958 (0x176, 0x177, 0x178)' },
  // MoonBld (family 0x40, sub_80EE2CE): animation 0xC; 3 frames in, t3 0x85 (sprite 0x10/0x3C) on MegaMan sweeps the 8 panels
  // round him, one a frame (byte_80D5D24: front, front-down, down, back-down, back, back-up, up, front-up), sword hits
  // (0x705FF01); 0x16 frames in all.
  MoonBld: { kind: 'moonblade', anim: 'moonblade', lock: 0x16, confidence: 'rom-verified' },
  // MagCoil (family 0x44, sub_80EE71C / sub_80EE748): animation 0xA with the hand (t1 0x5 entry 0x2C); a coil t3 0x95
  // (sprite 0x10/0x43) on the panel in front for params[0] = 60 frames; every 0xF frames (at 4 in) it looks at 3 panels
  // forward from there in the rows above and below (sub_80D7EF6) and puts a 0-damage region on each enemy (0x3205FF01,
  // codes 0xE1 above / 0xD1 below).
  MagCoil: { kind: 'magcoil', every: 0xF, anim: 'magcoil', lock: 1 + 10 + 6, confidence: 'rom-verified', note: 'hit modifier 0xE1 / 0xD1 with bit 0x80 → sub_800E548 vertical table byte_800E58C [8] (0, +1, 1) / [7] (0, −1, 1): one row toward the coil' },
  // CopyDmg (family 0x23, sub_80ECA50): animation 0xE; on frame 1 a shot t3 0x28 from the panel in front, one panel a frame
  // down the row; the first enemy it meets is marked (sub_80C913C → dword_203CFB0) for 0xB4 frames, shown by sprite
  // 0x14/0x05 animation 0xB over it. While marked, each frame it takes the largest damage any other enemy on its side took
  // the frame before (object_calculateFinalDamage1 → sub_802CE10, sub_802CDFE).
  CopyDmg: { kind: 'copydmg', anim: 'buster', lock: 5 + 10, confidence: 'rom-verified' },
  // BatCan (family 0x19, sub_80EC11C): animation 9 with the gun (t1 0x5 entry 0xF); cycles of 0xF frames, byte 0x80EC118
  // [subfamily] = 1, 1, 1, 3 of them; on frame 5 a shot t3 0x1 from the panel in front, one panel every 2 frames, the first
  // thing it meets (Z 0x18). Its CollisionData +0x64 word (byte_80C50AC) only adds to a hit tally (+0xA0), not damage.
  BatCan1: { kind: 'batcan', shots: 1, anim: 'batcan', lock: 15, confidence: 'rom-verified' },
  BatCan2: { kind: 'batcan', shots: 1, anim: 'batcan', lock: 15, confidence: 'rom-verified' },
  BatCan3: { kind: 'batcan', shots: 1, anim: 'batcan', lock: 15, confidence: 'rom-verified' },
  BatCan4: { kind: 'batcan', shots: 3, anim: 'batcan', lock: 45, confidence: 'rom-verified' },
  Recov:    { kind: 'heal', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  DrkRecov: { kind: 'heal', heal: 1000, anim: 'idle', lock: 1, confidence: 'rom-verified', note: 'byte_80EC870[8] = 0x3E8' },
  // DarkThnd: Thunder's family with params [1, 12, 16]: 12 legs (Param2).
  DarkThnd: { kind: 'thunder', leg: 60, anim: 'buster', lock: 20, confidence: 'rom-verified' },
  BusterUp: { kind: 'busterup', amount: 1, anim: 'idle', lock: 1, confidence: 'rom-verified', note: 'family 0x1C sub 10 (sub_80EC39C → sub_8010820): Navi stat 1 (Attack) + params[0] (1), capped at 9, effect 0x31 + sound; the action ends the same frame, then the 20-frame chip lockout (ChipData +0x14)' },
  AreaGrab: { kind: 'grab', column: true, anim: 'idle', lock: 1, confidence: 'rom-verified', note: 't4 0x3 0x80E0754: time freeze, a beam (t3 0xF 0x80C6414) on each panel of the first column ahead that is not all MegaMan\'s (0x800D58C)' },
  PanlGrab: { kind: 'grab', column: false, anim: 'idle', lock: 1, confidence: 'rom-verified', note: 'same chip action with param 0: one beam on the edge panel of MegaMan\'s row (object_getEdgePanelMatchingRow)' },
  // Plus chips (family 0x1C sub 3, sub_8010488): joined to the chip before them in the custom screen (sub_8029224, chip IDs
  // 0xC0 / 0xC1 / 0xC3 / 0xB8 / 0xB9) when its effect flags (ChipData +9) allow; used alone, the capsule puff. DarkPlus (0x122)
  // isn't in that list, so it never joins a chip.
  'Atk+10': { kind: 'plus', join: { need: 2 }, anim: 'idle', lock: 1, confidence: 'rom-verified', note: 'joins the chip before it if that chip has effect flag 2 (sub_8029224); used alone it only pops (0x8010488)' },
  'Atk+30': { kind: 'plus', join: { need: 2 }, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  'Navi+20': { kind: 'plus', join: { need: 4 }, anim: 'idle', lock: 1, confidence: 'rom-verified', note: 'only Navi chips have effect flag 4' },
  Uninstll: { kind: 'plus', join: { need: 2, not: 1 }, adds: 'uninstall', anim: 'idle', lock: 1, confidence: 'rom-verified', note: 'the hit strips the target\'s programs (collision 0xF8, sub_80140EE: SuperArmor, shoes, barrier, B+Left); the app\'s enemies have none, so it only joins' },
  DarkPlus: { kind: 'plus', anim: 'idle', lock: 1, confidence: 'rom-verified', note: 'not in sub_8029224\'s list: never joins a chip, used alone it pops' },
  WhiCapsl: { kind: 'plus', join: { need: 2 }, adds: 'paralyze', anim: 'idle', lock: 1, confidence: 'rom-verified', note: 'description "Add an effect: Paralyze" (TextScriptChipDescriptions0 #184); used alone: smoke puff t4 0x14 (sprite 0x14/0x02 animation 1) rising 2 px a frame from 48 px up, sound 0x90 (0x8010488 / 0x80E1CF8)' },
};

// Area stealing (AreaGrab / PanlGrab).
export const GRAB = {
  beamFall: v(32, 'rom-verified', 't3 0xF 0x80C6438: drops from Z 0x100 at 8 px a frame'),
  stealable: v('a panel is taken only if nothing stands on it (reserved flag 0x80) and it joins MegaMan\'s area (0x800D668); whoever stands there takes the beam damage', 'rom-verified', '0x80C64A0, byte_80C6514'),
  hold: v(60, 'rom-verified', '0x80E07B0: 0x3C frames after the beams before time resumes'),
  returnTicks: v(1800, 'rom-verified', 'object_setPanelAllianceTimerLong: 0x708 frames per column (counted down in 0x800C746)'),
  returnRule: v('by column: each area is walked from its front column to its back edge; a column joins the run once its timer is out and all its changed panels are free, a changed column that is not restarts the run, and the run left at the end goes back at once; returned panels blink for 90 frames', 'rom-verified', 'sub_800C746 (per column: sub_800C6F0 counts changed / changed-and-free panels, flag mask 0x0F880080; timer +6 counts down to the ready flag +1), walk lists from sub_800C67C (start at the far end of each alliance block, step back toward its edge), sub_800C81E sets the alliance back and Unk_10 = 0x5A'),
  dim: v(16, 'rom-verified', 'object_dimScreen: SetScreenFade(0x3C, 4) → sub_800647C adds 4 a frame up to 0x40 (FadeParams 0x8006130); undim 0x38 counts back down the same way'),
  name: v(59, 'rom-verified', 'object_drawChipName waits for sub_801E754: message 0x4C (pt_801EF84, type 3) slides in 5 frames, holds 0x30, slides out 5, then clears (sub_801CE28)'),
};

// Element weakness (attacker element → element it deals double damage to).
// Panel types (PanelData.Type, 0x800C380 per-panel update; flags table 0x3007924).
// 0 none, 1 broken, 2 normal, 3 cracked, 4 poison, 5 holy, 6 grass, 7 ice, 8 volcano (a crater that erupts; name from its look, sheet label unverified), 9-12 road.
export const PANELS = {
  types: v(['none', 'broken', 'normal', 'cracked', 'poison', 'holy', 'grass', 'ice', 'volcano', 'road-up', 'road-down', 'road-left', 'road-right'], 'rom-verified', 'type byte → behaviour (graphics for all 13 match the owner\'s panel sheet pixel for pixel): grass heals wood (0x801A186), ice slide (0x801A3DA), volcano eruption (0x800C438), holy halves damage (0x800E3BE)'),
  // BN5-only panels (owner, 28 Nov 2026: the Soul rules that read them come with them). BN5 types 5 and 0xA.
  magnetOrder: v({ 1: [1, 3, 2, 4], 2: [2, 4, 1, 3], 3: [3, 2, 4, 1], 4: [4, 1, 3, 2] }, 'rom-verified', 'BN5 magnet panel (type 5, 0x8017216): arriving on it (object flag 1<<19), anything without FlotShoe (flags 0x24) is pushed one more panel (Unk_0f = 3); MegaMan in MagnetSoul isn\'t. Directions tried from the one he moved in, byte table 0x800C920: 1 forward, 2 back, 3 up, 4 down (0x800C9C0)'),
  // BN4-only panels. Metal (type 5): never cracks or breaks (type flags 0x30010; 0x20000 fails 0x8009AEC). Sand (0xA):
  // anything without FlotShoe can't move on it (0x800AD2A / 0x800AD54 / 0x800AD7E, called by the virus AIs before a
  // move), a slide or push stops on it (Unk_1B / Unk_0B = 0, 0x8010338 and the other move families), and a Tornado
  // (t3 0x31) on it is a sandstorm: sand palette, Param 0x60 doubled (0x80D305C).
  sandStorm: v(2, 'rom-verified', 'BN4 0x80D305C: t3 0x31 on sand doubles its hit multiplier'),
  lavaBurn: v(50, 'rom-verified', 'BN4 lava (type 8, 0x8013128, called every frame): without FloatShoes and not flashing, 50 fire (<< the element shift 0x8012C94) with hit modifier 3, then the panel turns normal (0x8009DC4 type 2) under effect 0xF; FireSoul (stat 0x24 = 5) heals 50 (0x800ABBA) instead'),
  seaHold: v(0x14, 'rom-verified', 'BN5 sea panel (type 0xA, 0x80171BE): arriving on it without FlotShoe, ToadSoul (AIData+0x48 flag 0x20) or the aqua element: held (flag 0x4000, CollisionData+0x24) 0x14 frames, splash effect 0x63'),
  seaFire: v(25, 'rom-verified', 'BN5 0x8016EB4 / 0x8016F4C: a fire-element object standing on sea takes 25 << 1 (fire is weak to aqua, table 0x8016900) = 50 with a flinch, and the panel turns normal (effect 0xF)'),
  seaAqua: v(30, 'rom-verified', 'BN5 0x800D0A6: an aqua attack chip used on sea +30 (bonus type 4), then the panel turns normal (0x80100B0); NumberSoul and NapalmSoul take their own branch instead'),
  brokenRepair: v(600, 'rom-verified', '0x800C488: 0x258 frames (0x1E0 in mode 1), blinking for the last 60 (0x800C3F2)'),
  crack: v('a standable panel cracks; a cracked panel with nobody on it breaks; a cracked panel breaks when whoever stood on it steps off', 'rom-verified', 'object_crackPanel 0x800C944, 0x800C402'),
  poisonTicks: v(7, 'rom-verified', '0x801A186: 1 HP every 7 frames (timer 6 → −1); FloatShoe / poison immunity skip it'),
  holy: v('damage halved, rounded up', 'rom-verified', 'object_calculateFinalDamage1 0x800E3E2: (d + 1) >> 1'),
  grassHeal: v({ ticks: 20, lowHpTicks: 180, lowHp: 9 }, 'rom-verified', '0x801A186: wood-element objects +1 HP when battle counter 0x0E (mod 20) is 0, counter 0x16 (mod 180) when HP ≤ 9'),
  grassFire: v('fire attacks do double damage to whoever stands on grass and burn it back to normal', 'rom-verified', 'applyHeatOnGrassDamage 0x300766C, 0x3007708'),
  iceSlide: v('stepping onto ice keeps you sliding the same way (not aqua, not FloatShoe / AirShoe)', 'rom-verified', '0x801A3DA'),
  iceSlideTicks: v(4, 'rom-verified', 'sub_8016730: Unk_1e = 4 frames a panel, 0xA0000 x / 0x60000 y a frame'),
  roadRevert: v(1800, 'rom-verified', 'panel audit: roads revert after 1800 frames'),
  roadPause: v(5, 'rom-verified', 'sub_80166D0 / sub_8016730: AIData Unk_38 = 5 after a road push, counted down before the next (sub_801A36A)'),
  iceFreeze: v(80, 'rom-verified', '0x3007460: an aqua hit on someone standing on ice freezes them (0x50) and the panel turns normal'),
  volcanoCycle: v(140, 'rom-verified', '0x800C438: battle counter 0x8C; columns 1–3 erupt at 140, columns 4–6 at 70'),
  volcanoEruption: v({ warn: 40, burn: 40, damage: 50 }, 'rom-verified', 'object type3 0x07 (0x80C5A58): bubbles 40 frames, flame column 40 frames, 50 damage (sprite 0x10/0x24)'),
  volcanoAqua: v('an aqua attack on volcano turns it normal', 'rom-verified', '0x3007746'),
  roads: v('conveyor panels; revert after 1800 frames', 'rom-verified', '0x800C45C (0x708); movement not modelled yet'),
};

// MegaMan's forms (NaviStats +0x2C transformation, TF_ numbers). Per form, from the ROM:
//   element / secondary weakness: byte_80108B8 / byte_80108D1 (sub_801086C, set when the form starts)
//   buster bonus: byte_80126A4 (sub_801265A: Attack + 1 + bonus, at most 10)
//   abilities: off_800FFE0, 6 bytes (sub_800FEEC): ?, A power attack, B button, B power attack (charge shot), B+Left, Beast A
//   charge shot: init table off_80117D4 by B power attack; damage base + step × min(5, buster level) (sub_8012642);
//   charge time powerAttackChargeTimes_8020404[id × 5 + Charge]
//   sprite: category 0, index byte_800FCBC[form] (Crosses use MegaMan's own sprite plus attachments, sub_8011268)
const F = (tf, name, element, weak, bonus, b, shot, a, bLeft, bButton) => ({ tf, name, element, weak, bonus, b, shot, a, bLeft, bButton });
// Charge-shot animations (sNN = MegaMan's animation 0xNN, set by each family's handler: 0x27 sub_80ECD44 0xA, 0x3E 0xA,
// 0x45 0xF, 0x56 0x14 then 0x15 after 9 frames, 0x25 0xB, 0x4A 0x12 then 0x13 after 15, 0x3F 5, 0x4D 0x16, 0 at 33, 0xA at
// 41, 0x57 0xE); `anims` are the later changes by frame.
// Normal Navi's colour programs (owner, 3 Dec 2026): Normal Navi (BN4's NormalNavi battle sprite) can stand in for MegaMan.
// It has no Souls, Crosses, Beast Out or Chaos; instead a colour program sets its element (weakness, and charged chips of
// that element doubled like SpoutCross / TomahawkCross) and its colours. All app-made: main / accent are the body and trim
// colours, each made into the sprite's shade ramp; the owner sets his own in the colour editor (src/ui/nncolors.mjs).
export const NN_COLORS = v({
  WoodColor: { element: 'wood', main: '#38a858', accent: '#d8b820', label: 'Wood', soul: 'WoodSoul' }, // Normal Navi's own (palette 0: greens 2–6, golds 7–10)
  HeatColor: { element: 'fire', main: '#d83820', accent: '#f0d040', label: 'Heat', soul: 'FireSoul' },
  AquaColor: { element: 'aqua', main: '#2868d8', accent: '#d8e0f0', label: 'Aqua', soul: 'AquaSoul' },
  ElecColor: { element: 'elec', main: '#e0c020', accent: '#3050c8', label: 'Elec', soul: 'ThunderSoul' },
  NullColor: { element: null, main: '#788090', accent: '#d8b820', label: 'Null' },
}, 'app', 'owner request: Normal Navi as an alternative Navi with colour programs instead of the forms; colours app-made, editable');
// A colour program's charge shot (owner, 3 Dec 2026): its element's BN4 Soul's (FireSoul / AquaSoul / WoodSoul /
// ThunderSoul: damage, element, charge time and attack as that Soul's, below); NullColor keeps the plain charged buster.
export const colorForm = name => { const C = NN_COLORS.value[name]; if (!C) return null; const S = C.soul && FORMS.value[C.soul];
  return { tf: 0, name, element: C.element, weak: null, bonus: 0, b: null, shot: S?.shot || null, shotName: S ? C.soul : null, a: null, color: true }; };
export const FORMS = v(Object.fromEntries([
  F(1, 'HeatCross', 'fire', null, 1, 0x06, { family: 0x27, sub: 1, params: [60, 2, 0, 0], def: { kind: 'burner', life: 60, spread: 2, wide: false, crack: false, anim: 's0a', lock: 66 }, element: 'fire', base: 30, step: 20, times: [70, 60, 50, 45, 40] }, null, null, null),
  F(2, 'ElecCross', 'elec', null, 0, 0x0B, { family: 0x3E, sub: 0, params: [0, 15, 1, 0], def: { kind: 'dollthunder', delay: 10, frames: 15, anim: 's0a', lock: 31 }, element: 'elec', base: 40, step: 20, times: [90, 80, 70, 65, 60] }, 0x0D, null, null),
  F(3, 'SlashCross', null, 'break', 0, 0x12, { family: 0x41, sub: 0x10, params: [0, 0, 0, 0], def: { kind: 'formwave', at: 4, region: 4, speed: 8, life: 5, anim: 'slash', lock: 22 }, secondary: 'sword', base: 60, step: 20, times: [80, 70, 60, 55, 50] }, 0x11, null, null),
  F(4, 'EraseCross', null, 'wind', 0, 0x14, { family: 0x45, sub: 0, params: [0, 0, 0, 0], def: { kind: 'formbeam', at: 3, reach: 5, life: 0x46, anim: 's0f', lock: 0x46 + 1 }, base: 40, step: 20, times: [110, 100, 90, 85, 80] }, null, null, null),
  F(5, 'ChargeCross', 'fire', null, 0, 0x27, { family: 0x56, sub: 0, params: [0, 0, 0, 0], def: { kind: 'formdash', at: 10, frames: 11, speed: 12, anim: 's14', anims: [[9, 's15']], lock: 10 + 11 + 9 }, element: 'fire', base: 30, step: 20, times: [90, 80, 70, 65, 60] }, 0x29, null, null),
  F(6, 'SpoutCross', 'aqua', null, 0, 0x0C, { family: 0x25, sub: 2, params: [13, 0, 0, 0], def: { kind: 'shot', fx: 'buster', impact: 2, anim: 's0b', lock: 20 }, element: 'aqua', base: 20, step: 10, times: [60, 50, 40, 30, 20] }, 0x1F, null, null),
  F(7, 'TomahawkCross', 'wood', null, 0, 0x16, { family: 0x4A, sub: 0, params: [0, 0, 0, 0], def: { kind: 'formarea', at: 25, region: 0x11, sword: true, element: 'wood', anim: 's12', anims: [[15, 's13']], lock: 25 + 12 + 6, fx: { key: 'tmhkchopfx', seq: 'chop', life: 15, z: 16 } }, base: 40, step: 20, times: [120, 110, 100, 95, 90] }, 0x20, null, null),
  F(8, 'TenguCross', null, 'sword', 0, 0x0F, { family: 0x3F, sub: 1, params: [0, 0, 0, 0], def: { kind: 'windrack', hit: 9, anim: 'windrack', lock: 0x16 + 6 }, secondary: 'wind', base: 40, step: 20, times: [100, 90, 80, 75, 70] }, null, 0x10, null),
  F(9, 'GroundCross', null, 'cursor', 0, 0x19, { family: 0x4D, sub: 0, params: [0, 0x18, 0, 0], def: { kind: 'formdrill', leap: 30, settle: 11, hits: 3, gap: 12, anim: 's16', anims: [[33, 'idle'], [41, 's0a']], lock: 30 + 11 + 0x18 + 10 + 11 + 4 }, secondary: 'break', base: 10, step: 10, times: [100, 90, 80, 75, 70] }, 0x18, null, null),
  F(10, 'DustCross', null, 'cursor', 0, 0x28, { family: 0x57, sub: 0, params: [0, 0, 0, 0], def: { kind: 'formcrush', speed: 6, anim: 's0e', lock: 5 + 0x1F }, secondary: 'break', base: 50, step: 10, times: [80, 70, 60, 55, 50] }, null, 0x2A, 0x2B),
  // Beast Out (B power attack 0xFF: no charge shot; A power attack 5 and B button 4 (Gregar side) / 3 (Falzar side) = the
  // Beast's own buster and claw, not simulated yet) and the Beast Crosses (element and weakness as their Cross)
  F(11, 'GregarBeast', null, null, 0, 0xFF, null, 0x05, null, 0x04), F(12, 'FalzarBeast', null, null, 0, 0xFF, null, 0x05, null, 0x03),
  F(13, 'HeatBeast', 'fire', null, 1, 0xFF, null, 0x05, null, 0x04), F(14, 'ElecBeast', 'elec', null, 0, 0xFF, null, 0x05, null, 0x04),
  F(15, 'SlashBeast', null, 'break', 0, 0xFF, null, 0x11, null, 0x04), F(16, 'EraseBeast', null, 'wind', 0, 0xFF, null, 0x05, null, 0x04),
  F(17, 'ChargeBeast', 'fire', null, 0, 0xFF, null, 0x05, null, 0x04), F(18, 'SpoutBeast', 'aqua', null, 0, 0xFF, null, 0x05, null, 0x03),
  F(19, 'TomahawkBeast', 'wood', null, 0, 0xFF, null, 0x05, null, 0x03), F(20, 'TenguBeast', null, 'sword', 0, 0xFF, null, 0x05, 0x10, 0x03),
  F(21, 'GroundBeast', null, 'cursor', 0, 0xFF, null, 0x18, null, 0x03), F(22, 'DustBeast', null, 'cursor', 0, 0xFF, null, 0x05, 0x2A, 0x2C),
].map(f => [f.name, f])), 'rom-verified', 'tables listed above; charge shots with a `def` are simulated (0.110.0): HeatCross = the burner (sub_80ECD44: sub 1 only picks arm entry 0x1E; t3 0x4 params life 60, spread 2, no crack; then 6 frames), ElecCross = the doll thunder (t3 0x82 ignores param 2), SpoutCross = the shot t3 0x12 with record 13 of byte_80C68D4 (region 2: the target panel and the one behind, hit modifier 3; Z 0 for sub 2), TenguCross = the wind rack (sub 1 only picks arm entry 0x33); 0.111.0: SlashCross = t3 0x96 record 0x10 (region 4, 8 px a frame, gone at the next panel centre, one hit; spawned 4 frames in, sub_80EE406), EraseCross = t3 0x9D (after its 3-frame opening, t3 0x8B regions on up to 5 panels ahead, each hitting once, for the rest of 0x46 frames), TomahawkCross = family 0x4A (animation 0x12 for 0x0E past 0, then 0x13; at counter 0xC of 0x15 a one-frame region 0x705FF11 — type 7, list 0x11 2×3 — in wood on the panel ahead); 0.112.0: ChargeCross = family 0x56 (9 frames, then 12 px a frame for 0x78 px, invulnerable, body hit t3 0xAF once per new panel, back on a hole or the edge), DustCross = t3 0xB0 (slides 6 px a frame to the first panel with an enemy or game column 6, then region 0x15050A01 for 3 frames 5 frames later, cracks it, shake 20), GroundCross = family 0x4D (30-frame leap to the panel in front of the nearest enemy in the row, else the front of their area; drill t3 0x71 on the panel ahead, re-armed every 0xC frames for Param2 = 0x18, so 3 hits; back). The A power attacks, A power attacks, B+Left moves and DustCross\'s B button are recorded but not simulated yet; those forms keep the normal charge shot and charge time');

// Double Souls (owner rule, 28 Nov 2026: newest game first, only items the newer games don't already have). BN5's twelve
// (TF 1–12, both versions carry all of them) come first; BN4's ProtoSoul, SearchSoul and NumberSoul are left out as
// duplicates, leaving its nine others. `tf` is each game's own transformation number (separate from BN6's TF_ numbers);
// `element` from the TF-indexed element tables (BN5 byte table 0x800E634 read by 0x800E60E; BN4 0x800C964), and the
// sprite is category 0, index TF of each game's sprite list (BN5 0x800DA3A maps TF → index one to one). BN4's names in
// order from its text list (0x748FC0: RollSoul … WoodSoul); BN5's TF 6 / 9 / the rest from its team lists ("Medy", "Num") and
// the element table (TF 4 fire, 5 elec, 10 wood, 12 aqua).
export const SOULS = v([
  ['ProtoSoul', 'bn5', 1, null], ['GyroSoul', 'bn5', 2, null], ['SearchSoul', 'bn5', 3, null], ['NapalmSoul', 'bn5', 4, 'fire'],
  ['MagnetSoul', 'bn5', 5, 'elec'], ['MeddySoul', 'bn5', 6, null], ['ColonelSoul', 'bn5', 7, null], ['ShadowSoul', 'bn5', 8, null],
  ['NumberSoul', 'bn5', 9, null], ['TomahawkSoul', 'bn5', 10, 'wood'], ['KnightSoul', 'bn5', 11, null], ['ToadSoul', 'bn5', 12, 'aqua'],
  ['RollSoul', 'bn4', 1, null], ['GutsSoul', 'bn4', 2, null], ['WindSoul', 'bn4', 3, null], ['FireSoul', 'bn4', 5, 'fire'],
  ['ThunderSoul', 'bn4', 6, 'elec'], ['MetalSoul', 'bn4', 9, null], ['JunkSoul', 'bn4', 10, null], ['AquaSoul', 'bn4', 11, 'aqua'],
  ['WoodSoul', 'bn4', 12, 'wood'],
].map(([name, game, tf, element]) => ({ name, game, tf, element })), 'rom-verified', 'names, TF numbers, elements and sprites as above; BN5 TF 1–3, 7, 8, 11 named by their sprites (Proto, Gyro, Search, Colonel, Shadow, Knight)');

// BN5 Soul abilities (table 0x801CA1C, 6 bytes by TF, read by 0x800DCA0 into AIData +4…+0x11 like BN6's sub_800FEEC):
// [1] A power attack (a charged chip), [3] B power attack = the charge shot (init table 0x800F370 → attack family, BN5
// AIAttackJumptable 0x80EB42C), [4] B+Left, [5] Chaos Unison's attack. Charge times: 0x801CA6C, 5 halfwords per power
// attack by Charge level (0x801069A). Damage base + step × (buster Attack + 1) (0x800FE5E). `anim` sNN = the Soul
// sprite's animation 0xNN set by the handler.
//   ProtoSoul B 3 → family 0x13 (the sword family) sub 1 = the WideSwrd slash (region 4), 80 + 10n.
//   ShadowSoul B 0x17 → family 0x13 sub 2 = the LongSwrd slash (region 2), 50 + 10n.
//   TomahawkSoul B 0x1A → 0x45 (0x80EEEA0): animation 0x10; at counter 0xC of 0x15 region 0x705FF11 (2×3) wood on the panel
//     ahead for 3 frames, 70 + 10n; 6 more frames.
//   ColonelSoul B 0x14 → 0x43 (0x80EECC4): the target is the first panel ahead in his row holding an enemy (0x80BA54C), else
//     3 ahead; sword animation with the arm; at counter 9 of 0x15 region 0x705FF1F (that panel and the two diagonally behind
//     it) for 3 frames, 40 + 10n.
//   SearchSoul B 8 → 0x3B (0x80EE874): the nearest enemy ahead (|dx|, then the upper row; else behind; 0x8012E50), nothing
//     if none; 5 frames, then 5 shots 6 frames apart, each region 0x19050001 on that panel, 10 + 2n each.
//   GyroSoul B 9 → 0x3C (0x80EE974): animation 0x10 with arm 0x22; 5 frames in a tornado (t3 0x1E) on the panel ahead lays
//     one-panel regions every 8 frames (byte_80C82FC): that panel and the next two, then the next two, then the last; 15 + 5n.
//   NapalmSoul B 0x19 → 0x44 (0x80EEDB8): 3 shots 11 frames apart (t3 0x12 records 0x11 / 0x12: down the row a panel a
//     frame, region 2 — the panel hit and the one behind), fire, 5 + 5n each.
//   MagnetSoul B 0x15 → 0x42 (0x80EEBBC): animation 0x10; 6 frames, then an elec field (t3 0x75) on the panel ahead that moves
//     with him for 0x1E frames, status 0x10 (paralysis 90), 30 + 10n, and every frame a no-damage region (t3 3, Param
//     0x1E05FF08: region 8 = the row ahead, collision type 0x1E, hit modifier 4) for 0x1E frames; 11 more frames. Hit
//     modifier 4 is the pull (0x800D4B0 / table 0x800D53B, as BN6's sub_800F598: −1 × the hitter's direction, up to 6
//     panels), so the row's enemies slide toward him as far as they can.
//   MeddySoul B 0xE → 0x3E (0x80EEA74): throw animation 6; at 9 a capsule (t3 0xC) to 3 ahead, 0x28 frames in the air (landing on the 0x29th); an
//     enemy on that panel is hit as it lands (region 1); on an empty standing panel it sits 20 frames, then bursts in
//     region 4 (that column). 30 + 10n.
//   NumberSoul B 7 → 0x3A (0x80EE798): throw animation 6; at 9 a die (t3 5) to 3 ahead (sub_8001288: from 24 px up at
//     4 px a frame, −0x3000 a frame: t = (4 + √(16 + 2 × 0.1875 × 24)) / 0.1875 = 48, landing the frame after), its number from byte_80EE820 by random (1, 2, 2, 3, 3, 3, 4 ×4, 5 ×3, 6 ×3); it
//     bounces (3 px a frame up, −0x3000 a frame: 31 frames), shows the number 0x3C frames, then bursts in region 0xF (3×3) for the number × (5 + 5n).
//   KnightSoul B 0x11 → 0x40 (0x80EEB14): animation 0x10; at 4 a ball (t3 0x17) circles him once, 30 px out, 12 / 256 of a
//     turn a frame, starting behind him (sine tables 0x8005CD0 / 0x8005D50), hitting once per new panel; 30 + 10n.
//   ToadSoul B 0x2D → 0x50 (0x80EF5BC): animation 0x10 with arm 0x31; notes (t3 0x81) down the row from the panel ahead,
//     a new one 6 frames after each, a row closer to the nearest enemy each step (0x80BC92C), each lasting 10 frames,
//     status 0x10 (paralysis 90); a note that hits stops the chain. 20 + 10n.
const KNIGHT_PATH = [[-1,0],[-1,0],[-1,1],[0,1],[0,1],[0,1],[0,1],[0,1],[1,1],[1,1],[1,0],[1,0],[1,0],[1,-1],[0,-1],[0,-1],[0,-1],[0,-1],[0,-1],[-1,-1],[-1,0],[-1,0]]; // the ball's panel offset each frame (dx, dy)
const SOUL_SHOTS = {
  ProtoSoul: { b: 3, family: 0x13, base: 80, step: 10, secondary: 'sword', def: 'WideSwrd' },
  ShadowSoul: { b: 0x17, family: 0x13, base: 50, step: 10, secondary: 'sword', def: 'LongSwrd' },
  TomahawkSoul: { b: 0x1A, family: 0x45, base: 70, step: 10, element: 'wood', def: { kind: 'formarea', at: 0x15 - 0xC, region: 0x11, sword: true, element: 'wood', anim: 's10', lock: 0x16 + 6, fx: { key: 'bn5tomahawkfx', seq: 'swing', life: 15, z: 16 } } }, // the swing: effect 0x45 on the panel ahead, 16 px up
  ColonelSoul: { b: 0x14, family: 0x43, base: 40, step: 10, secondary: 'sword', def: { kind: 'soultarget', target: 'row', at: 0x15 - 9, region: 0x1F, anim: 'slash', lock: 0x16 + 6 } },
  SearchSoul: { b: 8, family: 0x3B, base: 10, step: 2, def: { kind: 'soultarget', target: 'nearest', at: 5, region: 1, hits: 5, gap: 6, anim: 's11', lock: 5 + 30 + 6, hitFx: 'buster' } },
  GyroSoul: { b: 9, family: 0x3C, base: 15, step: 5, def: { kind: 'soultornado', at: 6, gap: 8, steps: [[0, 1, 2], [1, 2], [2]], anim: 's10', lock: 0x1F + 6 } },
  MagnetSoul: { b: 0x15, family: 0x42, base: 30, step: 10, element: 'elec', def: { kind: 'soulmagnet', at: 6, life: 0x1E, anim: 's10', lock: 6 + 31 + 11 } },
  MeddySoul: { b: 0xE, family: 0x3E, base: 30, step: 10, def: { kind: 'soulcapsule', at: 9, flight: 0x28 + 1, sit: 21, anim: 'throw', lock: 0x16 + 6 } },
  NumberSoul: { b: 7, family: 0x3A, base: 5, step: 5, def: { kind: 'souldice', at: 9, flight: 48 + 1, bounce: 31, show: 61, faces: [1, 2, 2, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 6, 6, 6], anim: 'throw', lock: 0x16 + 31 } },
  KnightSoul: { b: 0x11, family: 0x40, base: 30, step: 10, def: { kind: 'soulball', at: 4, path: KNIGHT_PATH, anim: 's10', anims: [[15 + 16, 's11']], lock: 15 + 16 + 16 } },
  ToadSoul: { b: 0x2D, family: 0x50, base: 20, step: 10, def: { kind: 'soulnotes', at: 1, every: 6, life: 10, anim: 's10', lock: 16 + 6 } },
  NapalmSoul: { b: 0x19, family: 0x44, base: 5, step: 5, element: 'fire', def: { kind: 'soulshots', at: 2, shots: 3, gap: 11, region: 2, anim: 's10', anims: [[2, 's11'], [2 + 33, 's10']], lock: 2 + 33 + 11 } },
  // BN4 (Red Sun; Blue Moon the same code). Stat 0x24 = the active Soul; 0x800BD48 loads table 0x80184F0 (4 bytes by Soul,
  // byte 3 = the charge-shot power attack) into AIData +0xC…+0xF. Power-attack init table 0x800CA7C sets AttackVars and returns
  // the family; the attack jumptable is 0x80EAEFC (indexed by AIData+9 at 0x8013C2A). Damage is fixed (no buster-level step);
  // charge time from 0x80180B8 (5 halfwords by power attack, read with Charge level stat 7 at 0x800BD3E): the same at every
  // level for the Souls. Animations are the Soul sprite's own (byte [r5+0x10]).
  //   RollSoul 0x22 → 0x1B (0x80EC594): animation 0xA; at 2 a shot t3 0xB (row projectile, from 8 px ahead of him, 25 up) for 30;
//     4 frames + the wait.
  //   GutsSoul 0x24 → 0x12 (0x80EBF88): animation 0xA with arm 5; at 7 (0x17 → 0x10) a region (0x80CD7E2, Param 0x4050601) on
  //     the panel ahead, 60; 0x18 + 6 frames.
  //   WindSoul 9 → chip 0x35 (family 0x32, 0x80ED350): animation 5; at 9 (0x15 → 0xC) region Param 0x1205FF04 (the column of
  //     three ahead, hit modifier 0x12) for 50; 0x16 + 6 frames.
  //   FireSoul 0xC → 0x19 (0x80EC468): animation 0xD; a flame t3 9 (0x80CE2D8, Param 0x1E03: 3 flames, 0x1E frames each) on
  //     the panel ahead (4 px back, 26 up: byte_80EC500[stat 0x23 = 0]), 50 fire; each flame turns its hit on when its
  //     sprite (0x0C/0x0E: frames of 2, flag 0x80 on the third) reaches the flagged frame and spawns the next one a panel on
  //     (0x80CE44C), so the flames hit 3 panels, 4 frames apart (the 4 is read from the sprite, inferred); the charged fire
  //     chip's Param 0x1E05 makes 5;
  //     0x1E + 6 frames.
  //   ThunderSoul 0x58 → 0x47 (0x80EDC78): animation 0xD; at 5 a ball t3 0x6D from the panel ahead down the row, 20 elec;
  //     0xB + 11 frames.
  //   MetalSoul 0x13 → 0x14 (0x80EC0C4): animation 0xA; at 10 a region (r7 0x23) on the panel ahead, 150; the panel cracks
  //     (0x8009ED8) and the screen shakes 0x1E frames; 0x12 + 0x1F frames.
  //   AquaSoul 0x23 → 0x1E (0x80EC780, Unk_03 2): animation 0xE; at 11 (byte_80EC818[2]) a shot t3 0x12 record 0xD down the
  //     row, 20 aqua; 20 more frames.
  //   WoodSoul 0x57 → 0x28 (0x80ECF64): animation 0xD; at 10 (0x2A → 0x20) t3 0x31 on the panel 2 ahead, 20 wood; 0x2B + 0x15 frames.
  //   JunkSoul 0x61 → chip 0x17D (family 0xC → t4 0x72, 0x80EA05C): the screen dims and the chip is named; it fires only if a
  //     field object stands (0x80EA0DC), then t1 0x58 (0x80CC6FE) sends the objects at the enemies, 100 each.
  RollSoul: { b: 0x22, family: 0x1B, base: 30, step: 0, times: [60, 60, 60, 60, 60], def: { kind: 'shot', at: 2, anim: 's0a', lock: 4 + 12, proj: { key: 'bn4arrow', seq: 'fly', speed: 10, dx: 8, z: 25 } } },
  GutsSoul: { b: 0x24, family: 0x12, base: 60, step: 0, times: [100, 100, 100, 100, 100], def: { kind: 'formarea', at: 7, region: 1, anim: 's0a', lock: 0x18 + 6 } },
  WindSoul: { b: 9, family: 0x32, base: 50, step: 0, times: [60, 60, 60, 60, 60], def: { kind: 'formarea', at: 9, region: 4, push: true, anim: 's05', lock: 0x16 + 6 } },
  FireSoul: { b: 0xC, family: 0x19, base: 50, step: 0, element: 'fire', times: [40, 40, 40, 40, 40], def: { kind: 'flamechain', at: 1, count: 3, step: 4, anim: 's0d', lock: 0x1E + 6, fx: { key: 'bn4flame', seq: 'flame', life: 0x1E, dx: -4, z: 26 } } },
  ThunderSoul: { b: 0x58, family: 0x47, base: 20, step: 0, element: 'elec', times: [90, 90, 90, 90, 90], def: { kind: 'shot', at: 5, anim: 's0d', lock: 0xB + 11, proj: { key: 'bn4tball', seq: 'ball', speed: 10, from: 1, z: 26 } } },
  MetalSoul: { b: 0x13, family: 0x14, base: 150, step: 0, times: [80, 80, 80, 80, 80], def: { kind: 'formarea', at: 10, region: 1, crack: true, shake: 0x1E, anim: 's0a', lock: 0x12 + 0x1F } },
  AquaSoul: { b: 0x23, family: 0x1E, base: 20, step: 0, element: 'aqua', times: [30, 30, 30, 30, 30], def: { kind: 'soulshots', at: 11, shots: 1, gap: 0, region: 2, anim: 's0e', lock: 11 + 21 } },
  WoodSoul: { b: 0x57, family: 0x28, base: 20, step: 0, element: 'wood', times: [100, 100, 100, 100, 100], def: { kind: 'formarea', at: 10, dx: 2, region: 1, anim: 's0d', lock: 0x2B + 0x15, fx: { key: 'bn4twister', seq: 'spin', life: 0x20, pal: 1 } } },
  JunkSoul: { b: 0x61, family: 0xC, base: 100, step: 0, times: [80, 80, 80, 80, 80], def: { kind: 'poltergeist', at: 0x3C, anim: 'throw', lock: 0x3C + 20 } },
};
export const BN4_SOUL_SHOTS = v(['RollSoul', 'GutsSoul', 'WindSoul', 'FireSoul', 'ThunderSoul', 'MetalSoul', 'AquaSoul', 'WoodSoul', 'JunkSoul'], 'rom-verified',
  'damage, element, family, charge times and first-hit frames as above (BN4 Red Sun); end waits for Roll (0x800B6DC) and Junk\'s dim length, Guts\' and Wind\'s hit modifiers (no push for Guts), Aqua\'s shot region (record 0xD byte 0 = 2) and Wood\'s object life are read as noted but not traced: recalled');
export const SOUL_CHARGE_TIMES = v({ 3: [80, 75, 70, 65, 60], 0x17: [70, 65, 60, 55, 50], 0x1A: [160, 150, 140, 130, 120], 0x14: [70, 65, 60, 55, 50],
  8: [110, 105, 100, 95, 90], 9: [80, 65, 60, 55, 50], 0x19: [70, 65, 60, 55, 50], 0x15: [90, 85, 80, 75, 70], 0xE: [70, 65, 60, 55, 50],
  7: [130, 125, 120, 115, 110], 0x11: [100, 95, 90, 85, 60], 0x2D: [140, 135, 130, 125, 120] }, 'rom-verified', '0x801CA6C by B power attack, Charge levels 1–5');
// BN5 charged chips (hold the chip button). Eligibility sub_801090A: chip id < 0x190, chip flags 1 and 0x20 clear, and the
// chip's icon is the Soul's (the ability table 0x801CA1C byte 1 = the A power attack; its charge time from 0x801CA6C, the
// same at every Charge level). On release 0x8010860 sets AIData+0x44 flag 8 → 0x800FF48 stores it in AttackVars Unk_04
// and 0x80103D0 doubles the damage (sound 0x87) for TF 0xB, 5, 0xC, 1 and 4 — ShadowSoul (8) is not in that list.
// The sword family (0x13) reads Unk_04 too: ProtoSoul steps to the panel 2 ahead first (0x80125D4: standing ground,
// no object, mask 0xF800000); ShadowSoul (0x8012538) looks down the columns ahead, in each one trying the rows in the
// order of table 0x80125C8 (his own first), and warps to the free panel behind the first enemy, turns, slashes, returns.
export const SOUL_CHIP = v({
  ProtoSoul: { a: 5, icon: 'sword', frames: 30, double: true, sword: 'step' },
  ShadowSoul: { a: 0x18, icon: 'sword', frames: 30, double: false, sword: 'behind' },
  MagnetSoul: { a: 0x16, icon: 'elec', frames: 80, double: true },
  KnightSoul: { a: 0x12, icon: 'break', frames: 80, double: true },
  NapalmSoul: { a: 0x27, icon: 'fire', frames: 120, double: true },
  ToadSoul: { a: 0x1B, icon: 'aqua', frames: 20, double: true },
  // BN4 (Red Sun): chargeable chips 0x800BC82 (by the Soul in stat 0x24, the chip's icon ChipData +7 and flags +9); hold time
  // 0x80180B8 by the Soul row's byte 2 (0x80184F0, AIData+0xE → +0x34, the chip-button counter AIData+0x30); a charged chip
  // gets flag 0x8000 (×2) for Metal / Aqua / Proto (0x800C47A), and FireSoul's becomes family 0x19 (0x800D638).
  FireSoul: { a: 0x66, icon: 'fire', anyFlag: true, frames: 50, flame: 150, flameCount: 5 },
  MetalSoul: { a: 0x0D, icons: ['break', 'none'], attack: true, frames: 70, double: true },
  AquaSoul: { a: 0x15, icon: 'aqua', frames: 20, double: true },
}, 'rom-verified', 'sub_801090A, 0x801CA6C, 0x80103D0, 0x80125D4, 0x8012538 (BN5 Team ProtoMan; Team Colonel the same); BN4 0x800BC82, 0x800C47A, 0x800D638, 0x80180B8. BN4 icons from ChipData +7 (table 0x80197EC, 0x2C a chip) with the names in archive 0x7481D8: 0 fire, 1 aqua, 2 elec, 3 wood, 4 recovery, 5 plus, 6 sword, 7 invis, 8 panel (CrakOut, Magnum, Geddon…), 9 obstacle, 0xA wind, 0xB break (Ball, AirHoc, BigHamr, MetlGer), 0xC none. Whether the charged double stacks with Full Synchro is not traced: here it does not (as in BN6)');
// The chips whose charged use steps (ProtoSoul) or warps behind (ShadowSoul): the BN5 sword families whose first phase
// reads Unk_04 — 0x13 (Sword … LongBlde, CustSwrd, Muramasa, DrkSword, LifeSrd), 0x2B (FtrSword, CrosSwrd's group),
// 0x34 (Z-Saber), 0x53 (MoonBld), 0x54 (Katana). VarSwrd (0x2A), Slasher (0x29), NeoVari (0x31) don't. Here: BN6 chips of
// family 0x13 plus these names (MoonBld's spin is not moved).
export const SOUL_SWORDS = v(['FtrSword', 'CrosSwrd'], 'rom-verified', 'BN5 families 0x13 / 0x2B / 0x34 / 0x53 / 0x54 (phase 0: 0x80EBD04, 0x80ED648, 0x80EE050, 0x80EF7B0, 0x80EF9B0), chip family byte 0xB');
// BN5 Soul passives:
// - per-Soul setup at the start (0x8011B92, table 0x8011BAC by TF): GyroSoul object flags 0x20 + 0x10 (FloatShoe and
//   AirShoe), ShadowSoul 0x20 (FloatShoe), ToadSoul AIData+0x48 flag 0x20 (sea panels, type 0xA, don't hold him: 0x80171BE —
//   BN6 fields have no sea panels), TomahawkSoul an effect object, SearchSoul (battle effect 8, a Navi foe) a t4 0x8F
//   marker on the enemy Navi (not modelled), ColonelSoul its charge-shot damage pair. Proto, Napalm, Magnet, Meddy,
//   Number, Knight: none.
// - TomahawkSoul skips the status step (0x8017942: TF 0xA or stat 0x52 → no 0x801733C): paralysis, confusion,
//   blindness, hold, freeze and bubble don't take.
// - KnightSoul (0x8010392, every chip use): an attack chip (flag 2, not flag 1) while the panel in front isn't his →
//   object_setInvulnerableTime(0x32).
// - NapalmSoul: fire attack chips +40 (0x800D0A6) unless the chip button's charge is full; a charged fire chip's attack
//   is family 0x4B (0x8010442): animation 0x12, 10 frames in a bomb t3 0x3A at the first enemy from 2 columns ahead
//   (0x801265C, rows by byte_80126D8, else 4 ahead), 0x2D frames in the air, then its own panel (the bomb's region 1) and area 0x10 (the 8 panels
//   round it, 0x405FF10) fire; 0x15 + 11 frames in all. Standing on lava (panel type 8) with an attack chip next: that chip +10
//   and the panel turns normal (0x8012602, every frame).
// - NumberSoul: no-icon attack chips +10 (0x800D0A6).
// - MagnetSoul isn't pushed by magnet panels (BN5 type 5, 0x8017216); ToadSoul isn't held by sea panels (0xA).
// - SearchSoul (VS battles, battle effect 8): the opposing MegaMan's HP is shown (sub_801DB84 / sub_801DC06 at
//   sub_8018856's spot) and t4 0x8F clears his invisibility. The app has no VS battles yet, so only the data is in.
export const SOUL_PASSIVE = v({
  ToadSoul: { seaWalk: true },
  MagnetSoul: { magnetWalk: true },
  SearchSoul: { vs: { foeHp: true, reveal: 10 } }, // VS battles only (battle effect 8, an opposing MegaMan): his HP shown, his invisibility (flags 0x202) cleared after 10 frames under effect 0x68 (t4 0x8F = BN6 sub_80EA2A4)
  GyroSoul: { floatShoes: true, airShoes: true },
  ShadowSoul: { floatShoes: true },
  TomahawkSoul: { noStatus: true },
  KnightSoul: { frontInvuln: 0x32 },
  NapalmSoul: { lava: 10, bomb: { release: 10, flight: 0x2D, region: 0x10, lock: 0x15 + 11 } },
  // BN4 (Red Sun). The setup table 0x800DA48 is stat 0x23's (the Navi-form index, 0 in a Soul), not the Souls'. The Souls'
  // own start functions are table 0x800E0A0 by stat 0x24 (called from 0x800E070); the rest are checks of stat 0x24.
  RollSoul: { chipHeal: 10 }, // 0x80EED04: each chip used (not flag 1, not icon 4 = recovery) heals max HP / 10 (0x800ABBA)
  GutsSoul: { noIcon: 30, icons: ['none', 'cursor'], mash: { presses: 6, window: 10, rounds: 8, round: 1 + 4 + 2, damage: 5 } }, // 0x800E1CA: no-icon (0xC) and icon 8 attack chips +30. BN4's icon 8 is the panel icon (its chips: CrakOut, DublCrak, TripCrak, Magnum, Geddon, PanlSht, GutsMan; names from the chip-name archive 0x7481D8); BN6 has no such icon and gives these chips no icon or cursor (Magnum), so icon 8 is read as cursor here; 0x800BE50: B pressed 6 times within 10 frames of each other → family 0x10, 8 rounds of a 5-damage shot (0x800B590 type 3)
  WindSoul: { floatShoes: true, airShoes: true, wind: 10, buster: 5 }, // 0x800E0F4: object flags 0x30 (FlotShoe + AirShoe); 0x800E208: wind attack chips +10; Soul row byte 1 = 0x6B: the buster is chip 4 (AirShot) for 5
  FireSoul: { grassPanels: [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [1, 0], [1, 2], [4, 0], [4, 2]] }, // 0x800E11C → t4 0x12 (0x80E3552): the middle row and byte_80E35FC's 4 panels become type 6 (grass) after 10 frames
  JunkSoul: { startStatus: { area: 0x85, status: 0x21 } }, // start 0x800E146 → 0x80CD81E: a t3 3 region on the enemies' panels (area 0x85 / 0x84 by side, collision type 0x17, no damage), status 0x21 = confusion for 0x2D0 frames (BN6 status table off_80209EC row 2: flag 0x80, timer +0x1E; Discord uses the same area with 0x23). CPU Navis have no confusion yet and viruses ignore it, so this is data only for now
  MetalSoul: { breakBuster: true }, // Soul row byte 1 = 0xB → family 8 with Unk_0c 5: t3 0 record 5 (0x80CD2A8, 9 bytes a record) has collision type 6 instead of 4 — BN6's type table byte_8019C7C gives 6 the extra flag 2, the breaking flag (it frees the frozen, 0x30074BA, and removes obstacles at once, 0x8108FAE) — and hit effect 0xA
  ThunderSoul: { paralyzeChips: ['elec', 'none'] }, // 0x800C4C4: elec / no-icon attack chips (flag 2, not flag 1) get flag 0x4000 (paralysis)
  WoodSoul: { grassHeal: 1, noStatus: true }, // 0x8013902: stat 0x24 = 0xC skips the status step 0x8013470 (table 0x8018550, as BN6 sub_801A554); 0x8012FB6: on grass (type 6), +1 HP (0x800ABBA) each call; 0x800E294: a wood chip takes in the no-icon attack chip after it
}, 'rom-verified', 'BN5 Team ProtoMan and BN4 Red Sun, the functions named above; BN4: WoodSoul\'s grass heal is per call (taken as per frame); JunkSoul\'s start confusion is recorded, not simulated (no CPU confusion yet)');
export const SOUL_ROW_ORDER = [[0, 1, 2], [1, 0, 2], [2, 0, 1]]; // byte_80125C8 [1,2,3 / 2,1,3 / 3,1,2], game rows 1–3
// BN5 B+Left by Soul (ability table byte 4 → power-attack init 0x800F370):
// ProtoSoul id 4 → family 0x1F with Unk_03 = 4 — BN6's Reflect (sub_8012586 also sets Unk_03 = 4): a 0x14-tick guard
//   (Unk_0c 0x114), a 50-damage reflect (sub_80C6CE4), lockout Unk_05 0x28.
// MagnetSoul id 0x25 → family 0x1A entry 0xA (0x80124D0): an effect t1 (0x141B), then from MegaMan's panel to the end of
//   the row every panel holding an enemy (panel flag 0x4000000) gets a t3 0x3F region: 0 damage, r7 0x4200 → status
//   0x42 = immobilized (flag 0x4000) for 120 frames (status table 0x801CEC4 group 4). The attack ends at once; lockout 0x78.
// ShadowSoul id 0x45 → family 0x3D, the phase of BN6's AntiDmg program (sub_80EFEAC): armed (AIData+0x48 flag 0x800)
//   for Unk_10 = 0x1E ticks. While armed, a hit of 1 or more is cleared (sub_802CF30 treats MegaMan as holding AntiDmg
//   0xBB with threshold 1) and sets AIData+0x44 flag 0x200 → 0x800E340 → family 0x2C (BN6 sub_80EE996): the log
//   (animation 4, effect 2), 3 frames, then with Unk_03 = 1 a shuriken onto the attacker (sub_8016218, sub_80DD91A,
//   50 = Unk_08), 0x1E frames, animation 0 for 5. That answer starts with object_setAttack0 (Unk_1c 0), so no B+Left
//   wait follows it. (Family 0x2D is the AntiSwrd answer, flag 0x400.)
// The B+Left wait: object_exitAttackState (sub_801171C) copies Unk_05 to AIData+0x15 when the attack was started with
//   object_setAttack3 (Unk_1c 3); B+Left is refused while it is not 0 (0x8013130). So `cool` runs from the attack's end.
export const SOUL_BLEFT = v({
  ProtoSoul: { state: 'guard', ticks: 20, cool: 40, reflect: true },
  MagnetSoul: { state: 'magnethold', status: 0x42, lock: 1, cool: 0x78 },
  ShadowSoul: { state: 'antidmg', ticks: 30, cool: 0x32, counter: 'shuriken', at: 4, lock: 4 + 31 + 6, damage: 50 },
}, 'rom-verified', '0x800F370, families 0x1F / 0x1A / 0x3D / 0x2C, t3 0x3F (BN5); the clearing of the hit and the B+Left wait from bn6f sub_802CF30 / sub_801171C / 0x8013130, which the matched BN5 functions share');

// BN5 chips the app adds (data/bn5-chips.mjs), by attack family, read from the BN5 Team ProtoMan code (jump table
// 0x80EB42C) and compared with the bn6f code the app already follows. Damage, element, codes and params come from each chip.
//   WideSht1–3: family 0x25 sub 0 → t3 0x3B (BN6 WideShot's code): X speed 0x80CC880 [params[0] 3 / 4 / 5] = 6 / 6.5 / 7 px
//     a frame, its column; params[0] < 6 → it ends at its first hit. 5 frames, one wave, 0xE, then 0x14.
//   Spreader: family 0x18 → t3 0x12 (BN6 Spreadr's shot), params[0] 3: the 3×3 burst.
//   AirHoc: family 0x21 = BN6 AirHocky (family 0x26), params 2, 1.
//   MoonBld1–3: family 0x53 = BN6 MoonBld (family 0x40). DrilArm1–3: family 0x4F sub 0 = BN6 DrilArm (Unk_0D = params[1] 24).
//   Guard1–3: family 0x1F sub 0–2 = BN6 Rflectr (sub_80C6CE4), params 60 / 7 / 8.
//   Geddon1–3: family 0x15 sub 4 → t4 0x1D / 0x1E (BN6 Geddon's code), row 0x80E27A8 [params[0]] +0x14: 0x800B058 cracks
//     (type 3), 0x800B1A8 breaks (type 1; a panel someone stands on cracks), 0x800B260 turns it to poison (type 4).
export const BN5_CHIP_BEHAVIOUR = {
  WideSht1: { kind: 'widewave', speed: 6, stop: true, anim: 'buster', lock: 34, confidence: 'rom-verified' },
  WideSht2: { kind: 'widewave', speed: 6.5, stop: true, anim: 'buster', lock: 34, confidence: 'rom-verified' },
  WideSht3: { kind: 'widewave', speed: 7, stop: true, anim: 'buster', lock: 34, confidence: 'rom-verified' },
  Spreader: { kind: 'shot', fx: 'buster', impact: 0xF, anim: 'buster', lock: 20, confidence: 'rom-verified' },
  Geddon1: { kind: 'geddon', panel: 'crack', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Geddon2: { kind: 'geddon', panel: 'break', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Geddon3: { kind: 'geddon', panel: 'poison', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // Bombs and seeds (family 0x12, 0x80EBBA8: throw animation 6, the object on frame 9, the action 0x15 frames; table 0x80EBC64 by subfamily):
  // CrakBom / ParaBom / ResetBom (sub 10 → t3 0x24, 0x80C91A4): a ball to 3 ahead in 0x23 frames (math_getThrowSpeeds); on a
  //   standing panel a t3 3 hit (0xA05FF04: region 4, the column) with r7 0x80C93C8 [params[0]]: 3 (flinch + flash), 0x1000
  //   (status 0x10, paralysis 90, no flinch), 0xFB0003 (flinch + flash, Bugs 0xFB — "Reduces power": strips a player Navi's form and abilities, 0x80117D4; NetBattle only);
  //   params[0] 1 also cracks the column's 3 panels (sub_80C8A60). Sounds 0x80C932C.
  // Quake1–3 (sub 11 → t3 0x51, 0x80CFE0C): the ball arcs to 3 ahead at 4 px a frame (0x40000, gravity −0x3C00: 30 frames), then
  //   the quake (sprite 0x04/0x02 animation 3, palette 0x80CFFE4 [params[0]]) waits 0x19 frames 48 px up, drops 8 px a frame,
  //   shakes 0x23, cracks a standing panel and hits region 0x80D0060 [params[0]] = 1 / 4 / 9 (panel / column / cross; 1 over a hole).
  // CannBall (sub 4 → t3 0x35, 0x80CB5C8): the ball (palette 4) to 3 ahead in 0x32 frames; on a standing panel region 1 hit,
  //   the panel breaks (object_breakPanel_dup2), explosion 0x11, sound 0x97.
  // Geyser (sub 5 → t3 0x42, 0x80CD992): the seed arcs to 3 ahead at 0x2E666 (about 2.9 px a frame, gravity −0x2800: 41 frames).
  //   On a standing panel: 10 damage there (0x4050201). Over a hole: the geyser (sprite 0x0C/0x25) rises; 2 frames in t3 0x43
  //   hits the 8 panels round it, the four sides then the corners (each group shuffled), one every 3 frames (0x80CDCC8), aqua.
  // SeaSeed / LavaSeed (sub 12 / 14 → t3 0x4A, BN6's seed code): panel type 0x80CEDD0 [params[0]] = 10 sea / 8 lava.
  CrakBom: { kind: 'throw', range: 3, flight: 0x23, release: 9, special: 'colbomb', crack: true, hitFlags: 3, anim: 'throw', lock: 22, confidence: 'rom-verified' },
  ParaBom: { kind: 'throw', range: 3, flight: 0x23, release: 9, special: 'colbomb', status: 0x10, hitFlags: 0, anim: 'throw', lock: 22, confidence: 'rom-verified' },
  ResetBom: { kind: 'throw', range: 3, flight: 0x23, release: 9, special: 'colbomb', hitFlags: 3, anim: 'throw', lock: 22, confidence: 'rom-verified', note: 'the 0xFB byte is the hit\'s Bugs field (t3 3 +0x68 → CollisionData +0x12, 0x80172D6); the target\'s bug handler (0x80110C0, type 0xFB → 0x80117D4) clears the hit Navi\'s battle Navi stats — form 0x23, flags 0x20000 / 0x40000 / 0x20 / 0x10, stats 0x1B / 0x1C / 0x1D, charge 7, B+Left — unless stat 0x29 guards it. Those are a player Navi\'s stats (NetBattle); the CPU enemies here have none, so it does nothing in the app, as BN5 vs the CPU' },
  Quake1: { kind: 'throw', range: 3, flight: 30, release: 9, special: 'quake', region: 1, pal: 0, anim: 'throw', lock: 22, confidence: 'rom-verified' },
  Quake2: { kind: 'throw', range: 3, flight: 30, release: 9, special: 'quake', region: 4, pal: 6, anim: 'throw', lock: 22, confidence: 'rom-verified' },
  Quake3: { kind: 'throw', range: 3, flight: 30, release: 9, special: 'quake', region: 9, pal: 12, anim: 'throw', lock: 22, confidence: 'rom-verified' },
  CannBall: { kind: 'throw', range: 3, flight: 0x32, release: 9, special: 'cannball', pal: 4, anim: 'throw', lock: 22, confidence: 'rom-verified' },
  Geyser: { kind: 'throw', range: 3, flight: 41, release: 9, special: 'geyser', anim: 'throw', lock: 22, confidence: 'rom-verified', note: 'flight frames worked out from the speed and the 3-panel distance' },
  // Swords. CustSwrd (family 0x13 sub 7): the sword slash, area byte table 0x80EBF8C [7] = 0x705FF11 (region 0x11, 2 columns),
  //   hit 9 frames in (counter 0x15 → 0xC). Its damage 1045 is a formula (0x800E6F8: ChipData damage ≥ 1000 → 0x800E730 [45] =
  //   0x800EA20): g = the custom gauge (0x4000 full) >> 7; g ≤ 0x40: 10 + 22g/64; g ≤ 0x70: 32 + 96(g − 0x40)/48;
  //   below full: 128 + 128(g − 0x70)/15 (up to 247); a full gauge gives 10.
  // Slasher (family 0x29, 0x80ED328): 0x800FEC4 looks for a panel of MegaMan's side (no flag 0x20) holding an enemy
  //   (flag 0x200000), x 1→6, rows from the bottom. Found: the slash (state 8), invincible until it ends. None: MegaMan waits
  //   while the chip button is held (AIData +0x22 bit 0) and slashes when one steps in; let go, the chip ends. The slash hits the
  //   column of that panel (0x705FF04 at the middle row), 9 frames in, effect 0x16; the action 0x15 + 5 frames.
  // Katana1–3 (family 0x54, 0x80EF98A): two slashes, 0x16 frames each, hit 9 frames into each: first 0x80EFBCC (region 4, the
  //   column; hit flags 1: flinch, no flashing; effect 0x16), then 0x80EFBC4 (region 2, 2 ahead; hit flags 3; effect 0x17).
  // MrkCan1–3 (family 0x4E, 0x80EF358): t4 0x44 (0x80E5498, sprite 0x10/0x24) sweeps a cursor on an arc: radius 0x78 px round
  //   a centre 0x50 px behind MegaMan on the middle row; the angle moves 8 a frame (0x8005D50 cos / 0x8005CD0 sin, 256 a turn) for
  //   0x10 frames, then the centre moves 0x28 px on, the sweep turns round (angle + 0x17F) — 3 sweeps (the columns 1, 2 and 3
  //   ahead). It locks on the first panel holding an enemy body (flag 0x200000, table 0x80E5520); none, or the arc's far point
  //   off the field (0x800B33C), and the chip ends. Locked: the cannon (animation 8, arm t1 0x5 entry 0x2C + subfamily = sprite
  //   0x0C/0x1C palette 0 / 3 / 6), the hit on that panel at 0xF (0x4050701: region 1, flags 3), the action 0x1D + 4 frames.
  MrkCan1: { kind: 'markcan', pal: 0, anim: 'idle', lock: 1e9, confidence: 'rom-verified' },
  MrkCan2: { kind: 'markcan', pal: 3, anim: 'idle', lock: 1e9, confidence: 'rom-verified' },
  MrkCan3: { kind: 'markcan', pal: 6, anim: 'idle', lock: 1e9, confidence: 'rom-verified' },
  // Pulsar1–3 (family 0x52 → t3 0x6A, 0x80D32D0, sprite 0x10/0x3A): MegaMan's animation 0xE; one frame in, the shot from the
  //   panel ahead at 8 px a frame (0x80000). Its body hits the first enemy (flags 1: flinch, no flashing; params[3] 1). Then it
  //   slows to 2 px a frame; 8 frames on, effect 0x56 and the 8 panels round the panel it hit (0x405FF10: region 0x10) are hit,
  //   params bytes 0–1 0x1000: status 0x10 (paralysis 90), no flinch. Sound 0xF2 / 0xF3. The spawn record (0x8003178) puts
  //   the chip's params at object +4.
  Pulsar1: { kind: 'pulsar', anim: 's0e', lock: 11, confidence: 'rom-verified' },
  Pulsar2: { kind: 'pulsar', anim: 's0e', lock: 11, confidence: 'rom-verified' },
  Pulsar3: { kind: 'pulsar', anim: 's0e', lock: 11, confidence: 'rom-verified' },
  // SpShake1–3 (family 0x51 → t3 0x68, 0x80D2FF8, sprite 0x04/0x07, palette params[2] = 0 / 6 / 12): from the panel ahead,
  //   0x80D30D4 [params[0]] = 1.5 / 2.25 / 3 px a frame; its height follows sin × 0x18 px, one turn every 0x50 px (starting
  //   at half a turn, so up first). It ends off the field (x 1–6, rows 1–3) or on a panel holding anyone or any object
  //   (flags 0x0F800000); its body hits (flags 3) whoever it meets. Sound 0xC5.
  SpShake1: { kind: 'shakey', speed: 0x18000, pal: 0, anim: 's0e', lock: 11, confidence: 'rom-verified' },
  SpShake2: { kind: 'shakey', speed: 0x24000, pal: 6, anim: 's0e', lock: 11, confidence: 'rom-verified' },
  SpShake3: { kind: 'shakey', speed: 0x30000, pal: 12, anim: 's0e', lock: 11, confidence: 'rom-verified' },
  // RainyDay (family 0x15 sub 61 → t4 0x75, 0x80E908C): time stops; the first column ahead with an enemy body, the top-most
  //   such panel (0x80E9128); none, nothing. t3 0x97 (sprite 0x0C/0x36, 0x3C px up) forms 0x1B frames, then rains: a hit on
  //   its panel at once (0x4050201: region 1, flags 3), then every 0xA frames the next sea panel of MegaMan's own side (x 6→1,
  //   rows 1→3) turns normal (0x800B2AE type 2, effect 0x29) with another hit. No sea panel left: 0x14 frames, it leaves 0x19.
  RainyDay: { kind: 'rainyday', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // RedFrut1–3 (family 0x1A sub 15, 0x80D818C, no animation): t3 0x8D (sprite 0x0C/0x4E, HP 1) on a random empty standing panel
  //   (flag 0x10, none of 0x0F880080; columns 1 and 6 held back, 0x80D8280). It appears (4 frames), sits 0x28, fades (4), then
  //   moves params[1] = 5 times (6 spots), then goes. Hit: who hit it (collision +0x68: 0xAA… MegaMan's side, 0x55… the enemy's)
  //   gets 0x80D810C [params[0]]: +300 HP and mood +0x32 / 0x1A4 frames without damage / Full Synchro (mood 0xFF).
  // Voltz1–3 (sub 16, 0x80D88CE → t3 0x90, sprite 0x04/0x17 palette params[0] × 4): 3 panels ahead, falls from 0xA0 px at 4 a
  //   frame, the panel lit 0x1E; landed, the 9-panel light 0xA frames, then animation 1 and a shock (t3 0x92, sprite 0x10/0x11)
  //   on each of the 4 panels beside it (up, down, behind, ahead; 0x80D8944) that is not MegaMan's side. Each shock hits its
  //   panel while it lasts params[2] + 5 = 25 frames, and after params[2] = 20 starts the next one on in its direction while the
  //   panels stay the enemy's. The Voltz stays 0x1E, blinks 0x1E and goes.
  // Skully1–3 (family 0x55, 0x80EFC30): animation 0xC; 4 frames in a skull (t3 0x88, sprite 0x10/0x50 palette params[0] × 2) on
  //   the panel ahead; its body hits (flags 3, status 0x20: confusion) for 0x1E frames; params[2] = 15 frames in, while
  //   params[1] = 3 skulls aren't out, the next one goes one panel on — ahead, up or down, whichever has an enemy body
  //   (flag 0x04000000, 0x80D73D4) nearest that way (ahead first on a tie). The action 0x10 + 5 frames.
  // BoyBomb1–3 (family 0x15 sub 58 → t4 0x67 → t3 0x3E, sprite 0x10/0x36): time stops; on the panel ahead if it's a free standing
  //   one (0x80E80A8); params[0] 1: HP 150. 0xF frames to appear, a 0x3C-frame fuse (blinking, 0x80CD08C), then 3×3 (0x405FF0F)
  //   with the chip's damage. "Push it!": its hit handling (0x8017A78 = BN6 sub_801ADFA) turns any hit from one side into a push
  //   (sub_801AE56 adds hit modifier 0x40), so it slides away from whoever hit it (sub_8017E26: up to 6 panels, 4 frames each) and
  //   takes the damage (HP 0: gone without bursting).
  RedFrut1: { kind: 'apple', fruit: 0, moves: 5, lock: 20, anim: 'idle', confidence: 'rom-verified' },
  RedFrut2: { kind: 'apple', fruit: 1, moves: 5, lock: 20, anim: 'idle', confidence: 'rom-verified' },
  RedFrut3: { kind: 'apple', fruit: 2, moves: 5, lock: 20, anim: 'idle', confidence: 'rom-verified' },
  Voltz1: { kind: 'voltz', pal: 0, every: 20, lock: 20, anim: 'idle', confidence: 'rom-verified' },
  Voltz2: { kind: 'voltz', pal: 4, every: 20, lock: 20, anim: 'idle', confidence: 'rom-verified' },
  Voltz3: { kind: 'voltz', pal: 8, every: 20, lock: 20, anim: 'idle', confidence: 'rom-verified' },
  Skully1: { kind: 'skully', pal: 0, count: 3, every: 15, anim: 's0c', lock: 0x10 + 5, confidence: 'rom-verified' },
  Skully2: { kind: 'skully', pal: 2, count: 3, every: 15, anim: 's0c', lock: 0x10 + 5, confidence: 'rom-verified' },
  Skully3: { kind: 'skully', pal: 4, count: 3, every: 15, anim: 's0c', lock: 0x10 + 5, confidence: 'rom-verified' },
  BoyBomb1: { kind: 'place', freeze: true, hold: 0x1E, obj: 'BoyBomb', sprite: 'bn5boybombfx', seq: 'idle', hp: 150, life: 0xF + 0x3C, ahead: true, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'pushed by any hit' },
  BoyBomb2: { kind: 'place', freeze: true, hold: 0x1E, obj: 'BoyBomb', sprite: 'bn5boybombfx', seq: 'idle', hp: 150, life: 0xF + 0x3C, ahead: true, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'pushed by any hit' },
  BoyBomb3: { kind: 'place', freeze: true, hold: 0x1E, obj: 'BoyBomb', sprite: 'bn5boybombfx', seq: 'idle', hp: 150, life: 0xF + 0x3C, ahead: true, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'pushed by any hit' },
  // CrakOut / DublCrak / TripCrak (family 0x1B, 0x80EC79C): animation 0xC; 2 frames in, t3 0x18 (sprite 0x14/0x0E, sound
  //   0xD8, 0x12 frames) on each panel of list 0x80C7818 [subfamily] — ahead / ahead and the next / the column ahead (0x80C7824)
  //   — breaks it (object_breakPanelLoud: a taken panel cracks) and hits it with the chip's damage (0); the action 0x10 + 5.
  // MetaGel (family 0x15 sub 6 → t4 0x21, 0x80E2D98): time stops; the rows in a shuffled order (0x8000B92), one every 0xC
  //   frames: on the enemy's front panel of that row (sub_800D4D0) t3 0x45 (BN6's panel-grab drop, sprite 0x0C/0x26) falls
  //   0x100 px at 8 a frame (32 frames), hits it (0xA050201: region 1, flags 3) and takes it for MegaMan as PanlGrab does.
  // Astroid1–3 (family 0x1A sub 0x11 → t4 0x46, DarkMetr's object with params[0] 0): params[1] meteors (6 / 8 / 10), the first
  //   at once then every 0x14 frames, on a random living enemy's panel — 6 times in 16 one beside it (0x80E59B6: 0x80E5A30,
  //   up / down / back / ahead) — t3 0x56 kind 3 (0x80D0B24 [3]: collision 0x0A, shake, crack): 0x1E up, 0x10 down, region 1,
  //   then the panel cracks.
  // ElemRage (family 0x56, 0x80EFCD0): the panel MegaMan stands on picks the element (0x80EFDE4: lava fire, sea / ice aqua,
  //   grass wood, magnet elec, else none) and the flame's palette; animation 0xA with arm t1 0x5 entry 0x34 (sprite 0x0C/0x33);
  //   t3 0x98 (sprite 0x0C/0x0E, the burner's) on the panel ahead lasts params[1] = 30 frames and starts the next one on,
  //   params[0] = 3 in all; each hits once (flags 3). The action 0x1E + 5 frames.
  // Blinder (family 0x15 sub 8 → t4 0x23, 0x80E3050): time stops; MegaMan's animation 0xA frames, then a flash (sound 0xBC) and
  //   a 0-damage hit on the whole enemy side (0x5A4FF82: region 0x82) with status 0x30 (Blind, 480 frames), no flinch; 0x3C.
  // NrthWind (family 0x15 sub 21 → t4 0x39 → t3 0x5A, 0x80D122C): time stops; a collision of type 0x1B (wind) for 0x64 frames,
  //   wind lines every 8 (0x80E4928); it clears auras and barriers. No enemy in the app has one yet.
  CrakOut: { kind: 'crakout', cells: [[1, 0]], at: 2, anim: 's0c', lock: 0x10 + 5, confidence: 'rom-verified' },
  DublCrak: { kind: 'crakout', cells: [[1, 0], [2, 0]], at: 2, anim: 's0c', lock: 0x10 + 5, confidence: 'rom-verified' },
  TripCrak: { kind: 'crakout', cells: [[1, 0], [1, -1], [1, 1]], at: 2, anim: 's0c', lock: 0x10 + 5, confidence: 'rom-verified' },
  MetaGel: { kind: 'metagel', freeze: true, hold: 0, every: 0xC, fall: 32, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Astroid1: { kind: 'darkmetr', base: 6, perFlinch: 0, every: 0x14, up: 0x1E, down: 0x10, jitter: true, panel: 'crack', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  Astroid2: { kind: 'darkmetr', base: 8, perFlinch: 0, every: 0x14, up: 0x1E, down: 0x10, jitter: true, panel: 'crack', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  Astroid3: { kind: 'darkmetr', base: 10, perFlinch: 0, every: 0x14, up: 0x1E, down: 0x10, jitter: true, panel: 'crack', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  ElemRage: { kind: 'burner', life: 30, spread: 2, wide: false, crack: false, elemRage: true, anim: 's0a', lock: 0x1E + 5, confidence: 'rom-verified' },
  Blinder: { kind: 'blinder', freeze: true, hold: 0xA + 0x3C, wait: 0xA, status: 0x30, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  NrthWind: { kind: 'nrthwind', freeze: true, hold: 0x64, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'no enemy in the app has an aura or barrier yet' },
  // AntiFire / AntiWatr / AntiElec / AntiWood (family 0x15 sub 12 → t4 0x2A, BN6's trap object): the chip becomes MegaMan's
  //   side's trap; params[0] 0–3 → t3 0x4D (0x80CF590, BN6's ElemTrap catcher) watching only that element's hit counter
  //   (collision +0x7C + 2 × params[0]); sprung, t4 0x2B hits every panel with an enemy with element params[0] + 1 and the
  //   chip's damage (200).
  // HotBody1–3 (family 0x58, 0x80F0154 → t4 0x57, 0x80E6B88): MegaMan's animation 0, held until it ends. A flame (t3 0x9D,
  //   sprite 0x10/0x40, collision 0x4050300, sound 0xF7) on his panel, then the fire spreads: params[1] + 1 = 3 waves, one every
  //   0x1E frames, the first at once, each from the panels the last wave lit to the 8 around them (0x80E6CCC) that hold a Navi,
  //   virus or object of the other side (flags 0x05800000) on a standing panel; a wave that lights nothing ends it; 5 frames.
  // AqWhirl1–3 (family 0x47 sub 0, animation 0xC → t3 0x5D, 0x80D16E0, sprite 0x10/0x08 palette params[0] × 2): 2 frames in, on
  //   the panel ahead; params[1] << 12 px a frame (2 / 3 / 5). It goes down to the edge, forward until a column holding an
  //   enemy body (0x80D1A4A) or the edge, up to the edge, back to the edge, down to the edge, and is gone. Its body hits each
  //   panel it enters (flags 3), and a panel where it hit someone turns to sea (0x800B2AE type 0xA). The action 0xF + 5 frames.
  // SideBub1–3 (family 0x1C, 0x80EC832): MegaMan's animation 0xE; at frame 1 two t3 0x8F bubbles (0x80D8484, sprite 0x10/0x41)
  //   on the panel ahead one row up and one row down (kept on the field). Each waits 0xF frames, then crosses a panel every
  //   params[1] = 30 frames: 40 px forward and 24 px up or down a panel; at each panel's end the row turns unless it is the
  //   middle one (so it zigzags top–bottom); the middle row starts up for the upper one and down for the lower. Its body goes
  //   at the first Navi, virus or object it touches (0x0F800000, sound 0x125). 0xF + 5 frames.
  // ElcReel1–3 (family 0x23, 0x80ECE4C): animation 0xA with t1 0x5 entry 0x35 (0x0C/0x38, arm offset 0x17), sound 0xBA; at
  //   frame 1 t3 0xA4 (0x80DABBC, sprite 0x10/0x3E) from the panel ahead at 8 px a frame. On its first body: 5 frames, then
  //   0x80DACF4 checks the 4 panels around the target (up, ahead, down, behind) for a body of the other side (0x05800000),
  //   hits each once (0xA050301) and draws a wire there (t4 0 types 0x64 / 0x65, animations 1 / 2, 0x14 frames); the target
  //   is hit again once per wire, every 5 frames. 0xF + 5 frames.
  // CusVolt1–3 (family 0x27, 0x80ED1A2): animation 0xA with t1 0x5 entry 0x36 (0x0C/0x39, offset 0x19), sound 0xC6; the custom
  //   gauge drops 0x2000 of 0x4000 at once (sub_801DFD0). At frame 5 t3 0xB8 (0x80DD3D0, sprite 0x0C/0x40) sits 40 px ahead of
  //   MegaMan until the action ends at frame 0x1F; it hits once per panel. Damage 1073–1075 (0x800EB0E / 14 / 1A): 10 / 30 / 50
  //   plus 100 × (gauge >> 7) / 0x5F below 0x60, plus 100 to 0x7E, plus nothing when the gauge is full.
  // CrsShld1–3 (family 0x1F sub 5–7, 0x80ECAFC): the guard for params[0] = 60 frames; the first blocked hit sends t3 0xA8
  //   (0x80DB258, sprite 0x04/0x05, palette (sub − 5) × 2) from the panel ahead at 20 px a frame, and the guard ends. On a body it
  //   stops (sound 0x122), bursts 8 frames later (animation 2) and is gone 4 frames after.
  // WavePit / RedWave / MudWave (family 0x1A sub 19, 0x80DAF18; no animation): in each row, the first panel from MegaMan's back
  //   edge that is sea (flag 0x20000) / lava (0x1000) / has no floor (flag 0x10 missing) gets a t3 0xA5 wave (0x80DADBC, sprite
  //   0x0C/0x3A, palette 0 / 1 / 2); sea and lava panels turn normal (0x800B2AE type 2). Each wave hits its panel, 0x15 frames later
  //   starts the next on the panel ahead (only on a floor, params[1] lets MudWave's first one sit in its hole) and plays its
  //   27-frame animation out.
  // CactBal1–3 (family 0x48, 0x80EF0F4): animation 0xE; at frame 1 t3 0x5E (0x80D1A88, sprite 0x10/0x30, palette version × 2) from
  //   MegaMan's panel: a 2-panel jump in 0xF frames, then 1-panel hops in 0xA frames with gravity 0x4000. A body ends the first
  //   jump; later, a body sends it one panel back (a body there ends it) unless 4 hops have started, when it ends. 0xB + 5 frames.
  // WoodNos1–3 (family 0x28, 0x80ED286): animation 0xE; at frame 1 t3 0xA6 (0x80DAFC4, sprite 0x0C/0x54) from the panel ahead at
  //   6 px a frame, 10 damage (+0x2C = 0xA) to the first body. On a body or past the edge (±150 px) 0x80DB096 puts a t3 0xA7
  //   branch (0x80DB124, sprite 0x10/0x21) in each row with an enemy in its back two columns (MegaMan's row if none); the branch
  //   grows in from the far edge and at frame 6 hits both back columns of its row (0x4050401) with the chip's damage. 0x10 + 5 frames.
  // Jealousy (Mega, family 0x15 sub 19 → t4 0x36, 0x80E443C): N = the most chips any opponent holds (a Navi's hand, else
  //   ChipsHeld +0x1A); N waves 10 frames apart on every enemy body (0x1A050601), stopping at a wave that hits nobody. No
  //   enemy in the app holds chips, so it does nothing here (the game's NetBattle chip).
  // Poltrgst (Mega, sub 49 → t4 0x72, 0x80E8C1C): MegaMan (t1 0x58, animation 0xC) throws every field object (t4 0x73,
  //   0x80E8CFC; types 0xD2 0xD3 0xDA 0xE4 0xE5 0xE7 left out), front column first. Object i rises to 64 px in 0x20 frames,
  //   shakes for 0x1E + 0x14 × i frames, flies at 8 px a frame to a random panel holding an enemy body (0x800D5FE) and
  //   hits it for the chip's damage (0x6050001); 0x1E frames after the last one lands.
  // BlakWing (Mega, sub 32 → t4 0x54, 0x80E6920 → t3 0x7E, 0x80D6230): a cave (t4 0x55, sprite 0x0C/0x42) above each of
  //   columns 4–6 with an enemy panel (0x80D633E); 18 wings (t3 0x7F, animation 3), the first after 0x1E frames then one every
  //   0xC, each from another cave picked at random; a wing drops at 0x19999 a frame and goes at the first body it touches.
  //   0x3C frames after the last.
  // OmegaRkt (Giga, sub 62 → t4 0x79, 0x80E95BC → t3 0xB9, 0x80DD4CC, sprite 0x0C/0x51): a rocket on column 1 of the middle
  //   row, 0xA frames, then 4 px a frame. On the first body it blasts 3×3 around it (0x405FF0F, region 0xF); if it leaves the
  //   field it blasts the back column at frame 2 and the one before it at frame 5 (0x405FF04, region 4). Screen shake 0x2D.
  // HolyDrem (Giga, sub 35 → t4 0x59 → t1 0x1C, 0x80BD728): MegaMan (animation 0xE) fires a shot at frame 3; then every holy
  //   panel on the field, from the back column forward, turns normal and adds a shot 10 frames after the last. Each shot (t3 0x83,
  //   0x80D6A60, sprite 0x0C/0x3E) waits 10 frames, then flies 5 px a frame down MegaMan's row and goes at the first body. 0x3C after.
  // BugCharg (Giga, sub 54 → t4 0x7C → t1 0x59, 0x80C3B50): MegaMan (animation 0xA, t1 0x5 entry 0x1C: 0x0C/0x43, offset 0x18)
  //   waits 0x28 frames, then fires 1 + (one per bug stat set: 0x31, 0x13, 0x14, 0x16, 0x18, 0x1A, …) shots 0xF frames apart, and
  //   those bugs are cleared (0x80C3C6C). Each shot (t3 0xB type 1, sprite 0x0C/0x43) flies 10 px a frame from the panel ahead and
  //   goes at the first body. Stats 0x19 / 0x24 / 0x54 have no app bug and are not counted.
  // BugCurse (Giga, sub 33 → t4 0x56, 0x80E6AC8): bugs the opponent's player Navi (0x800E148 finds a type-2 object); against
  //   viruses and CPU Navis there is none, so it does nothing (a NetBattle chip).
  // Phoenix (Giga, sub 1 → t4 0xD, 0x80E1590 → t1 0x27, 0x80BFA70; sprite 0x0C/0x57): 0x1E frames, the bird fades in on column 1
  //   (0x10), 0x1E, then 18 fireballs (t3 0xC5, 0x80DF490, sprite 0x0C/0x31) 8 frames apart, each 8 frames to its panel and a hit
  //   there; the panels are a shuffled list of 12 picks from columns 3–4 and 6 from columns 2 / 5, any row (0x80BFD3A, tables
  //   0x80BFD80 / 0x80BFD86). Then 0xF + 0x10 (fade) + 0x1E + 0x1E and MegaMan heals (max HP × 3 + 9) / 10 (0x80BFCEA), 0xA after.
  // DethPhnx (sub 2 → t4 0x15 → t1 0x28, 0x80BFD98): the dark bird and its flames, then it replays the last Navi chip used
  //   (0x203C430 through the Navi chip table 0x80298C4); see the DethPhnx Navi script.
  DethPhnx: { kind: 'navichip', navi: 'DethPhnx', stay: true, freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the opening 0x2705FF80 region (no damage) and the flame sparks (0x80E8BF4) are not drawn; a flame\'s hit is applied as it appears (its hit objects live 0x19 / 0x1F)' },
  Phoenix: { kind: 'phoenix', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'fireball hit area read as one panel (0x8016768 0xA,5,3)' },
  BugCharg: { kind: 'bugcharg', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BugCurse: { kind: 'bugcurse', freeze: true, hold: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'NetBattle only: no opposing player Navi in the app' },
  HolyDrem: { kind: 'holydrem', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  OmegaRkt: { kind: 'omegarkt', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BlakWing: { kind: 'blakwing', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // BN5 Program Advances (their own codes; recipes in PROGRAM_ADVANCES):
  // InfVulc1–3 (family 0x19 sub 4–6, 0x80EC5D0): BN6 Vulcan's code with t1 0x5 entry 0x1F (the Vulcan gun, palette 3); shots
  //   0x80EC6B4 [sub] = 20 / 24 / 28, 11 frames apart (t3 0x12), as Vulcan.
  // SuprSpr1–3 (family 0x25 sub 1): 3 WideShot waves (0x80ED008 [1]), 5 frames then one every 0xE; speed 0x80CC880 [params[0]
  //   6 / 7 / 8] = 6 / 6.5 / 7 px a frame; params[0] ≥ 6 → they go through. 0x14 after.
  // Boxer1–3 (family 0x1A sub 21 → t4 0x64, 0x80E7CE0): 3 rounds over rows 2, 1, 3, a FireHit fist (t3 0x5B, 0x80D1420) every
  //   12 frames: on the first enemy body ahead in the row (0x05800000), else on a random panel of the row ahead.
  // ShakPar1–3 (sub 22 → t4 0x66, 0x80E7F60): three SpShakes (t3 0x68) from column 1 in rows 3, 1, 2, 0xF apart; params[1] = 1
  //   makes them go on through (no body hit; each new panel re-arms the hit, 0x80D30FA). Speed 3 px a frame (params[0] 2).
  // CacDanc1–3 (sub 23 → t4 0x65, 0x80E7E30; an object of type 0xD2 with 1 HP): 12 cacti 0xF apart, each on a random enemy body
  //   panel or, half the time, a floor panel left or right of it (0x80E7EAC); t3 0xB1 (0x80DC60C, sprite 0x10/0x30, palette
  //   version × 2) drops from 160 px and hits there (its bounce to another panel afterwards is not simulated).
  InfVulc1: { kind: 'vulcan', hits: 20, gap: 11, lead: 2, anim: 'vulcan', lock: 2 + 19 * 11 + 11, confidence: 'rom-verified', note: 'gun palette 3 (t1 0x5 entry 0x1F) not drawn' },
  InfVulc2: { kind: 'vulcan', hits: 24, gap: 11, lead: 2, anim: 'vulcan', lock: 2 + 23 * 11 + 11, confidence: 'rom-verified' },
  InfVulc3: { kind: 'vulcan', hits: 28, gap: 11, lead: 2, anim: 'vulcan', lock: 2 + 27 * 11 + 11, confidence: 'rom-verified' },
  SuprSpr1: { kind: 'suprspr', speed: 6, anim: 'buster', lock: 5 + 0xE * 2 + 0x14 + 1, confidence: 'rom-verified' },
  SuprSpr2: { kind: 'suprspr', speed: 6.5, anim: 'buster', lock: 5 + 0xE * 2 + 0x14 + 1, confidence: 'rom-verified' },
  SuprSpr3: { kind: 'suprspr', speed: 7, anim: 'buster', lock: 5 + 0xE * 2 + 0x14 + 1, confidence: 'rom-verified' },
  Boxer1: { kind: 'boxer', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Boxer2: { kind: 'boxer', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Boxer3: { kind: 'boxer', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ShakPar1: { kind: 'shakpar', speed: 0x30000, pal: 0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ShakPar2: { kind: 'shakpar', speed: 0x30000, pal: 6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ShakPar3: { kind: 'shakpar', speed: 0x30000, pal: 12, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  CacDanc1: { kind: 'cacdanc', pal: 0, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the dancing cactus object (type 0xD2) is not drawn; the drop bounce is not simulated' },
  CacDanc2: { kind: 'cacdanc', pal: 2, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  CacDanc3: { kind: 'cacdanc', pal: 4, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // BN5 Navi chips (family 0x41 → time stop t4 0x10, 0x80E1894: 0x1E, MegaMan leaves, the Navi from table 0x80298C4 [sub],
  // 0x1E after it is done, MegaMan back). SP needs light and DS dark (Chaos Unison here); powers: the game's NetBattle values.
  GyroMan: { kind: 'navichip', navi: 'GyroMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the L + R stop-and-drop mode is not available' },
  NapalmMn: { kind: 'navichip', navi: 'NapalmMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the burn effect 0x4B is drawn as blasts' },
  NaplmMnSP: { kind: 'navichip', navi: 'NapalmMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  NaplmMnDS: { kind: 'navichip', navi: 'NapalmMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MagnetMn: { kind: 'navichip', navi: 'MagnetMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MagntMnSP: { kind: 'navichip', navi: 'MagnetMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MagntMnDS: { kind: 'navichip', navi: 'MagnetMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SerchMan: { kind: 'navichip', navi: 'SearchMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the scope\'s exact column range (0x80E5416) is read as the enemy\'s columns; B\'s powered last shot (0x1D) is not simulated' },
  SerchMnSP: { kind: 'navichip', navi: 'SearchMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SerchMnDS: { kind: 'navichip', navi: 'SearchMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Meddy: { kind: 'navichip', navi: 'Meddy', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the capsules (20 HP) cannot be shot down here' },
  MeddySP: { kind: 'navichip', navi: 'Meddy', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MeddyDS: { kind: 'navichip', navi: 'Meddy', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  NumbrMan: { kind: 'navichip', navi: 'NumberMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'die flight taken from NumberSoul\'s (its t3 5 params 0x30014 not read)' },
  NumbrMnSP: { kind: 'navichip', navi: 'NumberMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  NumbrMnDS: { kind: 'navichip', navi: 'NumberMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ShadoMan: { kind: 'navichip', navi: 'ShadowMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ShadoMnSP: { kind: 'navichip', navi: 'ShadowMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ShadoMnDS: { kind: 'navichip', navi: 'ShadowMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  TmhwkMan: { kind: 'navichip', navi: 'TomahawkMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  TmhwkMnSP: { kind: 'navichip', navi: 'TomahawkMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  TmhwkMnDS: { kind: 'navichip', navi: 'TomahawkMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  KnightMn: { kind: 'navichip', navi: 'KnightMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the ball\'s params 8, 1, 32 read as speed, one turn and radius' },
  KnigtMnSP: { kind: 'navichip', navi: 'KnightMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  KnigtMnDS: { kind: 'navichip', navi: 'KnightMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ToadMan: { kind: 'navichip', navi: 'ToadMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ToadManSP: { kind: 'navichip', navi: 'ToadMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ToadManDS: { kind: 'navichip', navi: 'ToadMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ShadeMan: { kind: 'navichip', navi: 'ShadeMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the commands\' keys read as the GBA key bits' },
  ShadeMnSP: { kind: 'navichip', navi: 'ShadeMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the commands\' keys read as the GBA key bits' },
  ShadeMnDS: { kind: 'navichip', navi: 'ShadeMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the commands\' keys read as the GBA key bits' },
  BlizMan: { kind: 'navichip', navi: 'BlizMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BlizManSP: { kind: 'navichip', navi: 'BlizMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BlizManDS: { kind: 'navichip', navi: 'BlizMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  CloudMan: { kind: 'navichip', navi: 'CloudMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'panel test 0x3F800000 (0x800B350) = a support object, a character or an attack object on the panel (bn6f PanelData Flags; the BN5 layout is taken to match)' },
  CloudMnSP: { kind: 'navichip', navi: 'CloudMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'panel test 0x3F800000 (0x800B350) = a support object, a character or an attack object on the panel (bn6f PanelData Flags; the BN5 layout is taken to match)' },
  CloudMnDS: { kind: 'navichip', navi: 'CloudMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'panel test 0x3F800000 (0x800B350) = a support object, a character or an attack object on the panel (bn6f PanelData Flags; the BN5 layout is taken to match)' },
  CosmoMan: { kind: 'navichip', navi: 'CosmoMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'every app field object counts as takeable (the excluded name ids 0xD2 / 0xD3 / 0xDA / 0xE4 / 0xE5 / 0xE7 / 0xE8 are not mapped to app objects); a taken object\'s meteor uses its field sprite and animation' },
  CosmoMnSP: { kind: 'navichip', navi: 'CosmoMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'every app field object counts as takeable (the excluded name ids 0xD2 / 0xD3 / 0xDA / 0xE4 / 0xE5 / 0xE7 / 0xE8 are not mapped to app objects); a taken object\'s meteor uses its field sprite and animation' },
  CosmoMnDS: { kind: 'navichip', navi: 'CosmoMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'every app field object counts as takeable (the excluded name ids 0xD2 / 0xD3 / 0xDA / 0xE4 / 0xE5 / 0xE7 / 0xE8 are not mapped to app objects); a taken object\'s meteor uses its field sprite and animation' },
  LarkMan: { kind: 'navichip', navi: 'LarkMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'B + Up, Right, Down powers the dive (body damage 0, an attack object of collision type 4 rides with it, colour shader 0x1E0 = add (0, 15, 0)); against app enemies it hits the same' },
  LarkManSP: { kind: 'navichip', navi: 'LarkMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'B + Up, Right, Down powers the dive (body damage 0, an attack object of collision type 4 rides with it, colour shader 0x1E0 = add (0, 15, 0)); against app enemies it hits the same' },
  LarkManDS: { kind: 'navichip', navi: 'LarkMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'B + Up, Right, Down powers the dive (body damage 0, an attack object of collision type 4 rides with it, colour shader 0x1E0 = add (0, 15, 0)); against app enemies it hits the same' },
  GridMan: { kind: 'navichip', navi: 'GridMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GridManSP: { kind: 'navichip', navi: 'GridMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GridManDS: { kind: 'navichip', navi: 'GridMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  RollSP: { kind: 'navichip', navi: 'Roll5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'battle flag 0x40 (another target rule and effect 0xE for SP) taken as clear' },
  RollDS: { kind: 'navichip', navi: 'Roll5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'battle flag 0x40 (another target rule) taken as clear' },
  ProtoMnDS: { kind: 'navichip', navi: 'ProtoMan5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ColonelDS: { kind: 'navichip', navi: 'Colonel5', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  CsmoPris: { kind: 'navichip', navi: 'CsmoPris', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  WildBird: { kind: 'navichip', navi: 'WildBird', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Football: { kind: 'navichip', navi: 'Football', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BigNoise: { kind: 'navichip', navi: 'BigNoise', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GyroManSP: { kind: 'navichip', navi: 'GyroMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GyroManDS: { kind: 'navichip', navi: 'GyroMan', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Jealousy: { kind: 'jealousy', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the enemies that hold chips are the BN4 / BN5 viruses given a battle chip (one at most, until used)' },
  Poltrgst: { kind: 'poltrgst', freeze: true, hold: 0, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'which object types 0xD2 0xD3 0xDA 0xE4 0xE5 0xE7 are is not traced; every app object is thrown' },
  WavePit: { kind: 'wavepit', wave: 0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  RedWave: { kind: 'wavepit', wave: 1, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MudWave: { kind: 'wavepit', wave: 2, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  CactBal1: { kind: 'cactbal', pal: 0, anim: 's0e', lock: 0xB + 5, confidence: 'rom-verified' },
  CactBal2: { kind: 'cactbal', pal: 2, anim: 's0e', lock: 0xB + 5, confidence: 'rom-verified' },
  CactBal3: { kind: 'cactbal', pal: 4, anim: 's0e', lock: 0xB + 5, confidence: 'rom-verified' },
  WoodNos1: { kind: 'woodnos', anim: 's0e', lock: 0x10 + 5, confidence: 'rom-verified' },
  WoodNos2: { kind: 'woodnos', anim: 's0e', lock: 0x10 + 5, confidence: 'rom-verified' },
  WoodNos3: { kind: 'woodnos', anim: 's0e', lock: 0x10 + 5, confidence: 'rom-verified' },
  SideBub1: { kind: 'sidebub', per: 30, anim: 's0e', lock: 0xF + 5, confidence: 'rom-verified' },
  SideBub2: { kind: 'sidebub', per: 30, anim: 's0e', lock: 0xF + 5, confidence: 'rom-verified' },
  SideBub3: { kind: 'sidebub', per: 30, anim: 's0e', lock: 0xF + 5, confidence: 'rom-verified' },
  ElcReel1: { kind: 'elcreel', anim: 's0a', lock: 0xF + 5, confidence: 'rom-verified' },
  ElcReel2: { kind: 'elcreel', anim: 's0a', lock: 0xF + 5, confidence: 'rom-verified' },
  ElcReel3: { kind: 'elcreel', anim: 's0a', lock: 0xF + 5, confidence: 'rom-verified' },
  CusVolt1: { kind: 'cusvolt', anim: 's0a', lock: 0x1F, confidence: 'rom-verified' },
  CusVolt2: { kind: 'cusvolt', anim: 's0a', lock: 0x1F, confidence: 'rom-verified' },
  CusVolt3: { kind: 'cusvolt', anim: 's0a', lock: 0x1F, confidence: 'rom-verified' },
  CrsShld1: { kind: 'reflector', ticks: 60, crs: 0, confidence: 'rom-verified' },
  CrsShld2: { kind: 'reflector', ticks: 60, crs: 1, confidence: 'rom-verified' },
  CrsShld3: { kind: 'reflector', ticks: 60, crs: 2, confidence: 'rom-verified' },
  AntiFire: { kind: 'trap', freeze: true, hold: 60, trap: 'element', only: 'fire', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  AntiWatr: { kind: 'trap', freeze: true, hold: 60, trap: 'element', only: 'aqua', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  AntiElec: { kind: 'trap', freeze: true, hold: 60, trap: 'element', only: 'elec', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  AntiWood: { kind: 'trap', freeze: true, hold: 60, trap: 'element', only: 'wood', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  HotBody1: { kind: 'hotbody', waves: 3, every: 0x1E, anim: 'idle', lock: 1e9, confidence: 'rom-verified' },
  HotBody2: { kind: 'hotbody', waves: 3, every: 0x1E, anim: 'idle', lock: 1e9, confidence: 'rom-verified' },
  HotBody3: { kind: 'hotbody', waves: 3, every: 0x1E, anim: 'idle', lock: 1e9, confidence: 'rom-verified' },
  AqWhirl1: { kind: 'aqwhirl', speed: 2, pal: 0, at: 2, anim: 's0c', lock: 0xF + 5, confidence: 'rom-verified' },
  AqWhirl2: { kind: 'aqwhirl', speed: 3, pal: 2, at: 2, anim: 's0c', lock: 0xF + 5, confidence: 'rom-verified' },
  AqWhirl3: { kind: 'aqwhirl', speed: 5, pal: 4, at: 2, anim: 's0c', lock: 0xF + 5, confidence: 'rom-verified' },
  CustSwrd: { ...sword(7), custGauge: true, confidence: 'rom-verified', note: 'area 0x11 from 0x80EBF8C [7]; damage 0x800EA20' },
  Slasher: { kind: 'slasher', lock: 1e9, slash: 0x15 + 5, anim: 'idle', confidence: 'rom-verified', note: 'panel flag 0x200000 confirmed: 0x800BCAC ORs in each collision\'s +0x30 high half (0x800BD40); type 1 (a Navi or virus body) of alliance 1 is 0x04210000 (0x801636C), and no other type sets 0x200000' },
  Katana1: { kind: 'katana', lock: 0x16 * 2 + 5, anim: 'slash', confidence: 'rom-verified' },
  Katana2: { kind: 'katana', lock: 0x16 * 2 + 5, anim: 'slash', confidence: 'rom-verified' },
  Katana3: { kind: 'katana', lock: 0x16 * 2 + 5, anim: 'slash', confidence: 'rom-verified' },
  SeaSeed: { kind: 'throw', range: 3, flight: 40, release: 9, seed: 'sea', anim: 'throw', lock: 22, confidence: 'rom-verified' },
  LavaSeed: { kind: 'throw', range: 3, flight: 40, release: 9, seed: 'lava', anim: 'throw', lock: 22, confidence: 'rom-verified' },
};
for (const [bn5, bn6] of [['AirHoc', 'AirHocky'], ['MoonBld1', 'MoonBld'], ['MoonBld2', 'MoonBld'], ['MoonBld3', 'MoonBld'], ['DrilArm1', 'DrilArm'],
  ['DrilArm2', 'DrilArm'], ['DrilArm3', 'DrilArm'], ['PitHoky', 'PitHocky'], ['Guard1', 'Rflectr1'], ['Guard2', 'Rflectr2'], ['Guard3', 'Rflectr3']]) BN5_CHIP_BEHAVIOUR[bn5] = { ...CHIP_BEHAVIOUR[bn6], as: bn6 };

// BN5 Chaos Unison (Team ProtoMan). The game enters it from Soul Unison with a Dark Chip; here a Navi Customizer part does
// (navicust.mjs CHAOS). In Chaos (AIData +0x12, set 10 frames into the unison, 0x8012170, which also zeroes the use count
// +0x6C) the charge shot is replaced:
// - charge time 0x801065C: table 0x801CA6C by the Chaos attack id (ability table byte 5, +0x11), column min(uses, 4):
//   40 / 60 / 90 / 120 / 150 frames (DrkRecov and DarkMetr 70 / 90 / 110 / 130 / 150); the Charge level is not used.
// - once full (+0x1D = 2 and +0x1E = 2) 0x80105F8 counts +0x1C each frame modulo T of table 0x8010650 [level]
//   ([42, 21, 12, 42], [36, 12, 9, 36], [27, 9, 9, 27]; level 0x80106BC = min(uses, 2), always 2 for TF 6 MeddySoul);
//   +0x1F = 2 while the count is under the second byte, else 0. The aura (t4 0x8) shows sprite 0x14/0x1C animation
//   +0x1F + 2: 4 in the window, 2 outside it.
// - release (0x8010858): full and +0x1F = 2 → flag 0x8000 → 0x80F034E: uses + 1 (at most 4), init table 0x800F370 [+0x11]
//   → 0x800FE78(chip): the chip's own attack (ChipData 0x801E214: family, subfamily, params, damage), no use recorded.
//   Full outside the window → flag 0x10000 → family 0x39 (0x80EF188): animation 1 for 0x17 frames, unbreakable (AIData
//   +0x48 0x20000 skips the hit reactions, 0x8017C44); 0x17 − 9 frames in t1 0xA (0x80BA71C) — a copy of his Soul
//   sprite — moves 10 px a frame forward for 4 frames, stays 10, then 4 more with animation 4; at the end sound 0x8E,
//   invincible 120 frames (0x8017432), and attack kind 6 clears +0x12 (0x800F2D6): Chaos is gone, the Soul stays.
// App (owner rule, 1 Dec 2026): no release window and no failure — a full Chaos charge always fires, and Chaos, like the
// Beast forms, lasts the whole battle. The window and failure above are the game's, kept here as the record.
// Chaos attacks = the Dark Chips (ChipData ids 0xBB–0xC6, names from text archive 0x734DC8):
const BN5_DARK = (id, damage, element, family, sub, params) => ({ id, damage, element, family, subfamily: sub, params, flags: 2, icon: element });
export const CHAOS = v({
  charge: { default: [40, 60, 90, 120, 150], DrkRecov: [70, 90, 110, 130, 150], DarkMetr: [70, 90, 110, 130, 150] },
  souls: { ProtoSoul: 'DrkSword', GyroSoul: 'DarkTorn', SearchSoul: 'DarkCirc', NapalmSoul: 'DarkMetr', MagnetSoul: 'DarkThnd', MeddySoul: 'DrkRecov',
    ColonelSoul: 'DrkSonic', ShadowSoul: 'DarkInvs', NumberSoul: 'DarkPlus', TomahawkSoul: 'DrkLance', KnightSoul: 'DarkDril', ToadSoul: 'DarkWide' },
  chips: {
    DarkCirc: BN5_DARK(0xBB, 300, 'none', 0x15, 0x2A, [2, 7, 1, 0]), DrkSword: BN5_DARK(0xBC, 400, 'none', 0x13, 6, [0, 0, 0, 0]),
    DarkInvs: BN5_DARK(0xBD, 0, 'none', 0x15, 0x3B, [0, 0, 0, 0]), DarkPlus: BN5_DARK(0xBE, 50, 'none', 0x1A, 3, [0, 0, 1, 0]),
    DrkLance: BN5_DARK(0xBF, 400, 'wood', 0x1A, 4, [1, 0, 0, 0]), DarkWide: BN5_DARK(0xC0, 300, 'aqua', 0x25, 2, [9, 0, 0, 0]),
    DarkThnd: BN5_DARK(0xC1, 200, 'elec', 0x20, 0, [1, 0xC, 0x10, 0x19]), DrkRecov: BN5_DARK(0xC2, 0, 'none', 0x17, 8, [0, 0, 0, 0]),
    DarkMetr: BN5_DARK(0xC3, 100, 'fire', 0x1A, 0x11, [1, 0, 0, 0]), DarkDril: BN5_DARK(0xC4, 100, 'none', 0x4F, 1, [0, 0x18, 1, 0]),
    DarkTorn: BN5_DARK(0xC5, 50, 'none', 0x22, 3, [3, 0, 0x20, 0]), DrkSonic: BN5_DARK(0xC6, 0, 'none', 0x15, 0x1B, [4, 0, 0, 0]),
  },
}, 'rom-verified', 'BN5 Team ProtoMan: 0x80105F8, 0x8010650, 0x80106BC, 0x801065C / 0x801CA6C, 0x8010858, 0x80F034E, 0x800F338 / 0x800F370, 0x800FE78, 0x80EF188, 0x80BA71C, 0x800F2A6, ChipData 0x801E214');
// How each Dark Chip runs (BN5 code compared function by function with the bn6f code the app already follows):
// - DrkSword: family 0x13 sub 6 with Unk_04 = 0 (0x800FE78 clears it) — the plain DrkSword slash, as BN6.
// - DarkThnd: family 0x20 — BN6's Thunder family with params 1, 0xC, 0x10 (the last byte 0x19 only sets the hit sound).
// - DrkRecov: family 0x17 sub 8 → 0x80EC4B8 [8] = 1000 HP, as BN6.
// - DarkCirc: t4 0x5E → t3 0x89 / 0x8A — BN6 CircGun's code (only the sprite 0x10/0x22 and a Z reset differ): params
//   [2, 7, 1]: a step every 3 frames, 7 marks, palette 1; each mark hits 0x14 + 4 × 2 frames after it is left.
// - DrkLance: family 0x1A sub 4 → t3 0x4F — BN6 Lance's code; Param1 1 only changes the collision type (0x25) and sound.
// - DarkWide: family 0x25 sub 2 → t3 0x3B (BN6 WideShot, same code): one wave, X velocity 0x80CC880[9] = 7 px a frame,
//   region 4 (its column), param ≥ 6 → it does not stop at a hit; palette 1.
// - DarkDril: family 0x4F sub 1 (BN6 DrilArm): MegaMan holds Unk_0D = 3 × 12 + 24 = 60 frames + 10 (DrilArm: 24 + 10);
//   the drill (t3 0x71) still hits every 12 frames for Param2 = 24 frames.
// - DarkTorn: family 0x22 sub 3 → 0x80CAE7E: tornadoes (t3 0x31, kind 3: palette 3, a hit every 4 frames for 0x20, no
//   panel element) on the panel 2 ahead plus offsets 0x80CAED8 [min(flinches, 3)] — flinches = battle byte 3 of his side
//   (0x203E540), +1 in each of his three hit-reaction states (0x80141B4, 0x8014272, 0x8014376).
// - DarkMetr: family 0x1A sub 0x11 → t4 0x46 (0x80E5888), not a time stop: 10 + 2 × min(flinches, 3) meteors, the first at
//   once and then every 10 frames, each on a random living enemy (0x80E596A: the enemy table, 4 slots) — t3 0x56 Param1 4
//   (0x80D0B24 [4]: sprite 0x0C/0x31, collision 0x2B, shake 15): 0x1E frames up, 0x10 down, region 1, then the panel breaks.
// - DrkSonic: family 0x15 sub 0x1B → t4 0x4A (BN6's instrument code) → t3 0x78 kind 4: a box on the panel ahead, 100 HP
//   (BN5 0x80D5224), 0x960 frames; 0x1E ready, plays 0x3C × 2 frames (sound 0x14A), at the start of each play every enemy
//   gets a 0-damage hit with status 0x11 (paralysis 120, 0x80D5502: Param 0x605FF01, r7 0x1100), rests 120, again.
// - DarkInvs: t4 0x18 (0x80E22EC): in the time stop AIData +0x36 = 600 (0x802C110) and the auto flag 0x200 → 0x802B4AC
//   runs MegaMan with the folder AI (folder 0x2034C20: chips shuffled to the front, used in turn) for 600 frames.
// - DarkPlus: family 0x1A sub 3 (0x800E198): with AttackVars Unk_0D set, +50 to the next chip waiting in his hand when it
//   has ChipData flag 2; else only the pop (0x80E1E8E, sound 0x90).
export const CHAOS_BEHAVIOUR = {
  DarkCirc: { kind: 'cursor', cursor: 'circgun', freeze: true, params: [2, 7, 1], sprite: 'darkcircfx', pal: 1, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DrkLance: { kind: 'lance', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  DarkWide: { kind: 'widewave', speed: 7, anim: 'buster', lock: 34, confidence: 'rom-verified', note: 'pierces (param 9 ≥ 6)' },
  DarkDril: { kind: 'drill', lead: 10, every: 12, hold: 60, anim: 'idle', lock: 10 + 70 + 10, confidence: 'rom-verified' },
  DarkTorn: { kind: 'tornado', every: 4, life: 32, pal: 3, byFlinches: [[[0, 0]], [[0, 0], [-1, 0]], [[0, 0], [-1, 0], [0, -1], [0, 1]], [[0, 0], [-1, 0], [0, -1], [0, 1], [1, 0]]], anim: 'buster', lock: 42, confidence: 'rom-verified' },
  DarkMetr: { kind: 'darkmetr', base: 10, perFlinch: 2, every: 10, up: 0x1E, down: 0x10, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  DrkSonic: { kind: 'place', obj: 'MusicBox', sprite: 'musicboxfx', seq: 'idle', hp: 100, life: 0x960, ahead: true, freeze: true, hold: 60, music: 'darksonic', play: 120, rest: 120, every: 120, status: 0x11, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DarkInvs: { kind: 'darkinvs', freeze: true, hold: 30, ticks: 600, fromFolder: true, anim: 'idle', lock: 20, confidence: 'inferred', note: 'the 600 frames and the auto flag are ROM; the folder AI 0x802B4AC is not followed step by step: here a random attack chip of his folder each time' },
  DarkPlus: { kind: 'chaosplus', bonus: 50, anim: 'idle', lock: 1, confidence: 'inferred', note: 'Unk_0D is left by the attack before; taken as set, so the next attack chip in his hand gets +50' },
};
// A Soul as a form: its element, and the charge shots simulated so far.
for (const S of SOULS.value) {
  const sh = SOUL_SHOTS[S.name];
  const shot = sh ? { family: sh.family, def: typeof sh.def === 'string' ? CHIP_BEHAVIOUR[sh.def] : sh.def, base: sh.base, step: sh.step, element: sh.element, secondary: sh.secondary, times: sh.times || SOUL_CHARGE_TIMES.value[sh.b], bn5: S.game === 'bn5' } : null;
  FORMS.value[S.name] = { tf: null, soul: S, name: S.name, element: S.element, weak: null, bonus: 0, b: sh?.b ?? null, shot, a: null, bLeft: null, bButton: null };
}


// BassCross MegaMan (BN5 Patch Card 136-D001; owner decision 29 Nov 2026: two Soul parts, Gold = Team ProtoMan's card, a Yellow
// piece; Silver = Team Colonel's, a White piece). The card's own effect list comes on the e-Reader card, not the ROM; the ROM
// has what the effects do. Both BN5 ROMs carry all of it (the code and tables below are byte-identical in Team Colonel).
// - Stat 0x4C = the BassCross style, 1 gold / 2 silver. Palette (0x800DD94): group stat 0x4C + 4, × 5 → MegaMan's palettes
//   25 (gold) / 30 (silver) of his own sprite (0/0x0), used here at the group's first entry like palette 0 for the normal one.
// - The helmet and cape: t1 0x56 record 5 (0x800EE1C, 0x80C3720): sprite 0x0C/0x58, MegaMan's animation and palette, on his
//   position (0x80C35E8 / 0x80C365C).
// - TripleBuster (0x800F590: stat 0x4C set, not in a Soul): family 0x11 with Unk_0c = 0x12 and Unk_03 = 1 → three t3 0 shots
//   (record 0x12: as the normal shot, hit effect 0xC) from the panel ahead, two of them stepping a row up / down on their
//   first move (row offset Param byte 1, 0x80C4932). A target on the panel ahead takes all three.
// - The buster arm (0x80EBAEE, stat 0x4C set): animation 0xD of the arm sprite 0x0C/0x03, t1 0x5 record 0x23 (palette 0, blue)
//   for gold, record 0x33 (palette 0xE, dark) for silver. ShootingBuster holds it and adds the muzzle flash (t1 0x5 record
//   0xD, sprite 0x0C/0x06, arm position 0x10) at every shot.
// - B power attacks (init table 0x800F370; charge times 0x801CA6C by id, Charge levels 1–5):
//   0x40 ShootingBuster → family 0x2E (0x80ED9D8): one of 6 row orders (byte_80EDA00) by random; 9 shots 6 frames apart
//     (the first 1 frame in), shot n down row + order[n % 3] (t3 0 record 6), (Attack + 1) × 5 each; then 6 frames.
//   0x41 HellzRolling → family 0x47 (0x80EF04C, Unk_03 2 → 0x80DEBB6): animation 0xC; 2 frames in a wheel (t3 0xC0, sprite
//     0x10/0x4F) drops for 20 frames from 80 px back and 160 px up onto the first enemy-area panel ahead in his row, then
//     rolls a panel every 6 frames, a row up or down when the panel ahead is empty and the diagonal one holds an enemy
//     (0x80E02F4); on a panel with an enemy it stays and hits up to 3 times, 8 frames apart, then rolls on; off the field it
//     ends. (Attack + 1) × 10 a hit. MegaMan: 16 frames, then 6.
export const BASS_CROSS = v({
  GoldBassCross: { style: 1, pal: 25, armPal: 0, color: 2, hpPlus: 200, flags: ['superArmor'], megaMinus: 2,
    shot: { b: 0x40, family: 0x2E, base: 0, step: 5, times: [110, 100, 90, 80, 70], def: { kind: 'bassshoot', first: 1, shots: 9, gap: 6, orders: [[-1, 1, 0], [-1, 0, 1], [0, 1, -1], [0, -1, 1], [1, 0, -1], [1, -1, 0]], anim: 'buster', lock: 9 * 6 + 6 } } },
  SilverBassCross: { style: 2, pal: 30, armPal: 14, color: 1, hpPct: 20, flags: ['floatShoes'], megaMinus: 2,
    shot: { b: 0x41, family: 0x47, base: 0, step: 10, times: [140, 130, 120, 110, 100], def: { kind: 'hellzwheel', at: 2, drop: 20, every: 6, hits: 3, gap: 8, anim: 's0c', lock: 16 + 6 } } },
}, 'rom-verified', 'BN5 Team ProtoMan (Team Colonel identical) at the addresses above; HP +200 / +20%, SuperArmor / FloatShoes and MegaFolder −2 are the card\'s effects (TREZ Patch Card list, not in the ROM); the +20% rounding is not traced (rounded down here); the wheel\'s exact hit frame within the 8 is ±1');
for (const [name, B] of Object.entries(BASS_CROSS.value)) {
  FORMS.value[name] = { tf: null, bass: B, soul: { name, game: 'bn5', tf: 0, element: null }, name, element: null, weak: null, bonus: 0, b: B.shot.b,
    shot: { family: B.shot.family, def: B.shot.def, base: B.shot.base, step: B.shot.step, times: B.shot.times, bn5: true }, a: null, bLeft: null, bButton: null };
}
// BN3 Style Change (owner, 13 Dec 2026: Style Change for MegaMan the way the Souls and Crosses were done). BN3's style byte
// (save +4, unpacked by 0x8007288): bits 3–5 the type, bits 0–2 the element. Types 1–7 Guts, Custom, Team, Shield, Ground,
// Shadow, Bug; elements 1–4 Elec, Heat, Aqua, Wood — item names 0x80 + 5 × type + element ("NormStyl", "ElecGuts" …
// "WoodBug", Blue text 0x712100). The battle object (0x80B03D8) takes the type as its animation set and element × 3 as its
// palette ([r5+0x10], [r7+6]). HubStyle has no item name in this list; it is type 0 (the normal body).
// BN2 draws it in palette 0x33 (0x80850B8), whose 15 colours BN3's sprite still holds as palette 49; the app draws it in the green
// of its artwork instead (owner, 26 Dec 2026; src/ui/hubcolors.mjs), so its `code` is not used. BN2's styles (Guts, Custom, Team, Shield, Hub) are all in BN3 (newest game first).
export const STYLES = v({
  types: ['Guts', 'Custom', 'Team', 'Shield', 'Ground', 'Shadow', 'Bug'].map((name, i) => ({ name, type: i + 1, short: ['Guts', 'Cust', 'Team', 'Shld', 'Grnd', 'Shdw', 'Bug'][i] })),
  elements: [['Elec', 'elec', 1], ['Heat', 'fire', 2], ['Aqua', 'aqua', 3], ['Wood', 'wood', 4]].map(([name, element, code]) => ({ name, element, code })),
  hub: { name: 'HubStyle', type: 0, code: 5 },
}, 'rom-verified', 'BN3 Blue: item names 0x712100, 0x8007288 (type / element bits), 0x80B03D8 (animation set, palette element × 3); HubStyle\'s colours are app-made (src/ui/hubcolors.mjs)');
// The style's charge shot (0x80B5634: ChipData 0x167 + element — BN3 ChipData 0x8011510, 0x20 bytes an entry; Shadow Style, whose
// ability 0xD the compile 0x8047346 clears, takes 0x16C: Invis sub 1) and its charge time (0x80B5660: speed table 0x80B5A70 by
// element and Charge level, 16 bits filled at that rate a frame — frames = 65536 ÷ value; Shadow 0x80B56A0[0] = 0x2D8).
// Damage by the style's level (ability 0xD; tables in each attack's code). BN3 raises a style's level with battles; the app
// takes it from the buster's Attack level (1–2 → Lv1, 3–4 → Lv2, 5 → Lv3; app-made).
const fr = vs => vs.map(v => Math.ceil(65536 / v));
export const STYLE_SHOTS = v({
  Elec: { chip: 0x168, family: 0x0E, sub: 3, levels: [20, 30, 40], paralyze: true, times: fr([0xDA, 0x106, 0x138, 0x181, 0x1F8]),
    def: { kind: 'shot', fx: 'buster', impact: 2, anim: 's0b', lock: 20 }, note: 'ZapRing (family 0x0E sub 3, 0x80B1D80 table 0x80B1DEC): a shot down the row that paralyses' },
  Heat: { chip: 0x169, family: 0x0D, sub: 0, levels: [50, 80, 100], times: fr([0xFC, 0x129, 0x16C, 0x1D4, 0x28F]),
    def: { kind: 'burner', life: 30, spread: 2, wide: false, crack: false, anim: 's0a', lock: 36 }, note: 'flamethrower (family 0x0D, 0x80B1C88: animation 0x36, then 0x37 for 30; 0x80D725C length 3, life 0x1E; sound 0x82 every 15; table 0x80B1CE4)' },
  Aqua: { chip: 0x16A, family: 0x06, sub: 0x0C, levels: [40, 60, 80], times: fr([0x147, 0x181, 0x1D4, 0x253, 0x333]),
    def: { kind: 'bn4', attack: 'shot', shape: 0, anim: 's0e', lock: 32 }, note: 'Bubbler (family 6 sub 0xC turned to sub 4 at 0x80B164E; table 0x80B1630; sound 0x7D): bursts on the first enemy and the panel behind' },
  Wood: { chip: 0x16B, family: 0x0F, sub: 3, levels: [10, 15, 20], times: fr([0xFC, 0x129, 0x16C, 0x1D4, 0x28F]),
    def: { kind: 'tornado', every: 4, life: 32, anim: 'buster', lock: 42 }, note: 'Tornado (family 0x0F sub 3, 0x80B1E5E; table 0x80B1ECC): two panels ahead, a hit each 4 frames' },
  Shadow: { chip: 0x16C, family: 0x11, sub: 1, levels: [0, 0, 0], times: fr([0x2D8, 0x2D8, 0x2D8, 0x2D8, 0x2D8]), invis: 80,
    def: { kind: 'styleinvis', frames: 80, anim: 'idle', lock: 10 }, note: 'Invis sub 1 (family 0x11, 0x80B20C0: 0x80B2110 = 360 for the chip, 80 here; sound 0x91)' },
}, 'rom-verified', 'BN3 Blue 0x80B5634 / 0x80B5660, ChipData 0x8011510 entries 0x167–0x16C, the level tables named; the Lv-from-Attack mapping is app-made');
// Style abilities (the compile 0x8047346 into the ability array 0x2005770, plus the style checks in the battle object):
// Guts — Attack +1 (ability 8) and the machine gun: the buster pressed 5 times, each within 10 frames of the last (0x80B56EA),
// fires 6 buster shots (family 0x10, 0x80B1FCC; sound 0x6E). Custom — Custom 6 (ability 0x13: 5 → 6). Team — Mega limit 6
// (ability 0x14: 5 → 6). Shield — a 10 HP barrier from the start ([r5+0x50] +6 = 4, +0x16 = 10 at 0x80B05A2: the Barrier chip's).
// Ground — the buster's and the charge shots' hits crack the panel (the style check ([r5+0x68]+4 = 5) in 0x80B1068 and each charge
// attack sets their crack flag). Shadow — the charge shot is 80 frames of invisibility (above). Bug — 0x8007558 at each battle's
// start: one bad bug (0x800767C: 4/16 the buster misfires 3 shots in 8 (ability 7 = 3), 6/16 MegaMan drifts on his own when no
// direction is held (ability 0x10 = 4 or 8: 0x80B4B2C), 6/16 he loses 1 HP every 32 frames (abilities 0x11 / 0x16 = 0x1F)) and
// two different good ones (0x8007664: 5/16 buster Attack / Speed / Charge at their max, 5/16 600 frames of invisibility from
// the start (ability 0x29 → t3 0x5A), 5/16 a 100 HP barrier (ability 0x2A, Barr100), 1/16 Custom 10 (ability 0x13)).
export const STYLE_ABILITY = v({
  Guts: { bonus: 1, atkCap: 9, gun: { presses: 5, window: 10, rounds: 6, round: 7 } }, Custom: { custom: 1 }, Team: { mega: 1 }, Shield: { barrier: 10 },
  Ground: { crack: true }, Shadow: {}, Bug: { bug: { bad: [0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 3, 3], good: [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3], jam: 3 / 8, drain: 32, invis: 600, barrier: 100, custom: 10 } },
  // HubStyle is BN2's (BN3 has none; its HubBatc is a program). BN2 style type 5 (save byte 1 bits 3–5): max HP halved (0x802490A),
  // buster Attack doubled and Speed held at level 1 like Guts (0x80248E8), SuperArmor like Guts (0x8085C88), 10 chips in the Custom
  // screen (0x8004DA6: Custom 7, others 5), Mega limit 8 like Team (0x8025674), the Shield's start Barrier and B+Left Shield
  // (0x80850F4, 0x8089234), MegaMan's own charge shot (0x80850A4: charge id 6) and body in palette 0x33 (no style body).
  Hub: { atkDouble: 2, speedFix: 0, superArmor: true, customSet: 10, mega: 3, barrier: 10, bLeft: 'Shield', hpPct: -50 },
}, 'rom-verified', 'BN3 Blue: 0x8047346, 0x8007558 (Bug, tables 0x8007664 / 0x800767C / 0x8007674), 0x80B56EA, 0x80B05A2, 0x80B1068, Guts Attack cap 0x803C946; Hub: BN2 0x80248E8, 0x8004DA6, 0x8025674, 0x8085C88, 0x80850F4, 0x8089234');
const styleShot = E => { const S = STYLE_SHOTS.value[E]; return { family: S.family, sub: S.sub, def: S.def, levels: S.levels, paralyze: !!S.paralyze, base: S.levels[0], step: 0, times: S.times, element: { Elec: 'elec', Heat: 'fire', Aqua: 'aqua', Wood: 'wood' }[E] || null, styleShot: true }; };
for (const T of STYLES.value.types) for (const E of STYLES.value.elements) {
  const name = E.name + T.short, A = STYLE_ABILITY.value[T.name];
  FORMS.value[name] = { tf: null, style: { type: T.type, typeName: T.name, code: E.code, elementName: E.name, title: `${E.name} ${T.name}`, ability: A }, name, element: E.element, weak: null, bonus: A.bonus || 0, b: null,
    shot: styleShot(T.name === 'Shadow' ? 'Shadow' : E.name), shotName: T.name === 'Shadow' ? 'Invis' : { Elec: 'ZapRing', Heat: 'Flamethrower', Aqua: 'Bubbler', Wood: 'Tornado' }[E.name], a: null, bLeft: null, bButton: null };
}
FORMS.value.HubStyle = { tf: null, style: { type: 0, typeName: 'Hub', code: 5, elementName: '', title: 'Hub', ability: STYLE_ABILITY.value.Hub }, name: 'HubStyle', element: null, weak: null, bonus: 0, b: null, shot: null, a: null, bLeft: null, bButton: null };
// How a form's name is shown ("Gold Bass Cross", "Heat Cross", "Proto Soul").
export const formTitle = name => FORMS.value[name]?.style ? FORMS.value[name].style.title + ' Style' : name.replace(/^(Gold|Silver)Bass/, '$1 Bass').replace(/(Cross|Beast|Soul)$/, ' $1'); // a Link Navi's own name for it: data/link-navis.mjs linkFormOf

// Sword wave object t3 0x96 records byte_80D7F4C by sword sub: [region list, panels it travels (Param4)], 8 px a frame.
export const SWORD_WAVE = v([[1, 8], [4, 8], [2, 8], [4, 8], [2, 8], [0x11, 8], [0x11, 8], [0x11, 8], [2, 8], [6, 8], [0xB, 8], [0x11, 8], [4, 8], [4, 8], [4, 8], [4, 8], [4, 1], [0x10, 8], [0x11, 8]], 'rom-verified', 'bytes 3 and 9 of each 16-byte record; X speed 0x80000');
// Holding the chip button in a form (sub_8013236; charge time powerAttackChargeTimes_8020404 by the form's A power attack):
// SlashCross / SlashBeast charge sword chips (icon 5, or chips 0x4C–0x4F) whose flags have 2 and not 1; on release a charged
// one becomes the sword wave (sub_8011CB4: family 0x41 with the chip's sub, 0x11 for family 0x40; VarSwrd / NeoVari keep
// their own attack with the charged flag). The other forms' charged chips (ElecCross icon none, SpoutCross aqua, TomahawkCross
// wood, GroundCross break, ChargeCross fire, Beasts icon none) are read but not simulated yet.
// The forms' chip bonus (sub_800EF34, called when MegaMan uses a chip: sub_800EE26 → AttackVars damage). Attack chips
// (ChipData flag 2) whose icon (byte 6) is the form's get the bonus; `flag1`: not for chips with flag 1. [TFs, icon, +, flag1]
// Beasts (TF 0xB–0x16) without a match: no-icon chips (icon 0xA, not flag 1) +30, except in battle mode 1.
export const FORM_CHIP_BONUS = v([
  [[1, 13], 'fire', 50, true], [[2, 14], 'elec', 50, true], [[3, 15], 'sword', 50, true], [[8, 20], 'wind', 10, true],
  [[4, 16], 'cursor', 30, false], [[9, 21], 'break', 10, true],
], 'rom-verified', 'bn6f sub_800EF34 (loc_800EF5C … loc_800F058); BN5 0x800D0A6: NumberSoul no-icon +10, NapalmSoul fire +40 unless the chip button\'s charge is full');
export const CHIP_CHARGE = v({ 0x0D: 60, 0x11: 60, 0x18: 60, 0x1F: 40, 0x20: 40 }, 'rom-verified', 'charge time by A power attack, the same at every Charge level (ChargeCross 0x29: 17, but nothing reads its charged flag but VarSwrd / NeoVari, so it is left out)');
// What a charged chip gets (sub_8012A38 → damage flag 0x8000 = ×2, sub_8012C7C, sub_8019F44 flag 0x4000 = status 0x10):
// ElecCross / ElecBeast: icon-none chips (flags 2, not 1) gain paralysis; SpoutCross / SpoutBeast: aqua chips ×2;
// TomahawkCross / TomahawkBeast: wood chips ×2; SlashCross: VarSwrd / NeoVari + 40. One ×2 at most: Full Synchro or Angry come first.
// GroundCross / GroundBeast charged break chip (A power attack 0x18 → sub_8012CB2): rocks t3 0x1D on the panels of the first three
// enemies (viruses, then Navis; with fewer, the last one is repeated, then repeats are moved to a random unreserved panel of their
// area, sub_8012D70 / sub_8012DB8); each falls from Z 0x68 accelerating 0x2000 a frame, hits from frame 35 (Z < 0x1E) until it
// lands at frame 42, once; damage 30 + 20 × min(5, buster level), break; then the chip is used as usual.
export const GROUND_ROCKS = v({ count: 3, on: 35, land: 42, base: 30, step: 20 }, 'rom-verified', 'sub_8012CB2, t3 0x1D (sub_80C7D98 / sub_80C7E6C)');

// Beast buster (form B button, fired while the buster button is held; Beasts have no charge shot, B power attack 0xFF):
//   Gregar side (B button 4 → family 0x1D, sub_80EC490): a normal buster hit (sub_800FAAC) every 6 frames;
//   Falzar side (B button 3 → family 0x1E, sub_80EC5EC): a feather, t3 0xB record 3 (byte_80C6038: sprite 0x0C/0x21, 12 px a
//   frame), its palette by form (byte_80EC784 [TF − 0xB]), every 9 frames, every 2nd and 3rd of each three a spread of three (one
//   row up and down, sub_80EC710); damage min(5, buster level) (sub_8011AF2 / sub_8011B4A); DustBeast (0x2C, sub_8011FCE): stored
//   junk first, else the feather. (0.116.0 read records 0–5 as one per Beast; the record is 3 for all, the table is palettes.)
export const BEAST_BUSTER = v({ gregar: { every: 6 }, falzar: { every: 9, record: 3, speed: 12, palettes: { FalzarBeast: 0, SpoutBeast: 1, TomahawkBeast: 2, TenguBeast: 3, GroundBeast: 4, DustBeast: 5 } } },
  'rom-verified', 'sub_80EC5EC (r0 = 3), sub_80EC710 (byte_80EC784), t3 0xB record 3 in byte_80C6038');

// Beast A (a chip with no element icon, held 20 frames in a Beast form; no flag check, sub_8013236): the chip is spent and the Beast's
// own attack runs instead (sub_800FB60: AttackVars +0x14 cleared, BeastOut A power attack). Gregar / Falzar Beast (0x1E →
// family 0x52, sub_80EF550): animation 0xC; 3 frames, then a claw on the panel ahead — first region 0x0405FF02 (that panel and
// the one behind) for 1 frame, effect 0x3A; 12 frames; again 3 frames, then region 0x0405FF04 (its column) for 3 frames,
// effect 0x39; 12 frames. Damage 50 + 10 × min(5, buster level). The Beast Crosses' own attacks (families 0x35, 0x3A, 0x3C,
// 0x3D, 0x46, 0x1A, 0x4C, 0x4E, 0x4F, 0x50) are not simulated yet.
export const BEAST_CLAW = v({ charge: 20, base: 50, step: 10, swipes: [{ at: 3, region: 2, frames: 1 }, { at: 3 + 12 + 3, region: 4, frames: 3 }], lock: 3 + 12 + 3 + 12 }, 'rom-verified', 'greatfire table entry 0x1E (sub_8011E1C), family 0x52; charge time powerAttackChargeTimes_8020404[5] = 20');

// Arm positions (getBattleArmPositionMaybe_8018810 → sub_8018886): [x, z] by position index (a t1 0x5 arm's byte 4,
// byte_80B8BD4), one row per body: row byte_80188B0[MegaMan's sprite index] — 0 MegaMan and the Crosses, 1 the Gregar-side
// Beasts, 2 the Falzar-side Beasts (rows at byte_80188C0, 0x44 bytes each).
export const ARM_POSITIONS = v({ rowBySprite: [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 1, 2], rows: [[[2,0],[2,0],[2,0],[8,48],[8,48],[8,48],[16,0],[16,24],[16,24],[24,24],[18,24],[18,24],[18,24],[24,24],[23,25],[24,24],[40,26],[5,11],[31,25],[40,26],[20,25],[2,16],[24,24],[24,25],[24,23],[22,25],[28,25],[2,18],[88,16],[120,-4],[-8,16],[64,16],[2,0],[0,0]],[[6,0],[6,0],[6,0],[16,44],[16,44],[16,44],[24,0],[27,17],[24,17],[38,18],[31,18],[31,18],[29,17],[35,17],[35,19],[35,17],[51,20],[8,10],[41,20],[48,19],[32,19],[6,16],[35,18],[32,18],[32,16],[32,19],[36,17],[8,16],[104,8],[124,-10],[-8,24],[80,14],[6,0],[0,4]],[[4,16],[4,24],[4,16],[9,64],[9,64],[9,64],[16,0],[16,37],[16,38],[24,38],[17,38],[17,38],[18,38],[22,38],[22,39],[24,37],[40,39],[9,23],[29,40],[40,39],[18,39],[4,32],[22,38],[22,39],[24,39],[20,39],[25,38],[4,32],[88,28],[114,8],[-8,28],[65,34],[4,10],[4,8]]] }, 'rom-verified', 'byte_80188B0, byte_80188C0');

// Beast lock-on. The cursor (t4 0xF, sub_80E1670) picks each frame among the opposing objects (NameID 0–0x1C3): first those in the
// columns ahead, then those behind, then his own column (sub_80E16CC); among them his own row first, then the nearest column, then
// the nearest row, the upper on a tie (sub_80E1730 / sub_80E175C / sub_80E17AC). In a Beast form (TF 0xB–0x18) a chip whose
// ChipData byte 0xF is set runs inside sub_80EAD9C: 1 frame, 3 frames, a jump to the panel battle_beastJumpLockOn_8026554 gives
// for its mode (ChipData byte 0x17; the Beast claw, family 0x52, takes mode 0xC), the chip from there, then back to his panel.
// While he is Blind or Confused (object flags 0xA000) the mode is 0 — no jump — except in TF 0x17 / 0x18 (sub_80EAE28).
// Pressing the chip button once 12 frames have passed runs the next chip from where he stands after another 3 frames (sub_80EAF36).
// A mode lists panels relative to the target (dx toward him), tried in order, the first free standing panel either side
// (sub_800E680, no object flags 0x07800000) at or behind the target's column; failing all, the base column steps back 1–4
// (byte_8026735). `mid`: then the middle row of that column if free (sub_80265FE). Mode 1 is his column at the target's row
// (byte_802673C / byte_802673A, rows byte_8026730); mode 0xA (byte_802679B) also needs the row clear to the target (sub_8026510);
// modes 0xA and 0xE do not step the base; mode 0xB keeps his own row (byte_80267A6; the back column uses its second entry).
export const BEAST_LOCK = v({ jump: 4, chain: 3, window: 12, steps: [-1, -2, -3, -4], modes: {
  1: { kind: 'row' }, 2: { list: [[-1, 0], [-1, -1], [-1, 1]] }, 3: { list: [[-1, -1], [-1, 1], [-1, 0]], mid: true },
  4: { list: [[-2, 0], [-1, 0], [-2, -1], [-1, -1], [-2, 1], [-1, 1]] },
  5: { list: [[-3, 0], [-2, 0], [-1, 0], [-3, -1], [-2, -1], [-1, -1], [-3, 1], [-2, 1], [-1, 1]] },
  6: { list: [[-1, 0], [-1, -1], [-1, 1], [-2, 0], [-2, -1], [-2, 1]], mid: true }, 7: { list: [[-2, 0]] }, 8: { list: [[-3, 0]] },
  9: { list: [[-2, 0], [-2, -1], [-2, 1]], mid: true }, 0xA: { list: [[-5, 0], [-4, 0], [-3, 0], [-2, 0], [-1, 0]], noStep: true, clear: true },
  0xB: { kind: 'ownRow' }, 0xC: { list: [[-1, 0]] }, 0xD: { list: [[-1, 0], [-2, -1], [-2, 1], [1, -1], [1, 1]] },
  0xE: { list: [[-5, 0], [-4, 0], [-3, 0], [-2, 0], [-1, 0]], noStep: true, mid: true },
  0xF: { list: [[-3, 0], [-4, 0], [-3, -1], [-3, 1], [-4, -1], [-4, 1], [-2, 0], [-2, -1], [-2, 1]] }, 0x10: { list: [[-3, 0]], mid: true },
  0x11: { list: [[-2, 0], [-2, -1], [-2, 1], [-1, 0]] }, 0x12: { list: [[-1, 0], [-1, -1], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 1], [1, 0]] },
} }, 'rom-verified', 'jt_8026584 and its lists at 0x8026730–0x80267DD; ChipData byte 0x17 as beastLock in data/bn6-chips.mjs');

// The Beast Crosses' own Beast A attacks (BeastA byte of byte_8020354 by form → off_80117D4 init → family). Damage base + step ×
// min(5, buster level). Times are frames from the attack's start. Read from the attack handlers and their objects:
//   HeatBeast 7 → 0x35 (sub_80ED8E0): anim 0x12 until its 0x80 frame (1 tick), then t3 0x61 (Param1 0) on panel list
//     byte_80199B6 from the panel ahead — that panel and the 3×2 block behind it — for 0x5A frames, each hitting once (the region is
//     cleared on a hit). Fire. The attack ends 91 frames later.
//   ElecBeast 9 → 0x3C (sub_80EDF78): the same, t3 0x61 Param1 1 — status 0x12 (paralysis 150) and each panel cracks. Elec.
//   SpoutBeast 8 → 0x3A (sub_80EDE98): 8 frames, then t3 0x76 on the panel ahead, 0x3C frames, its region re-armed every 0x0C
//     frames (Param 0xC3C). Aqua. Ends 61 frames later.
//   TenguBeast 0xA → 0x3D (sub_80EE060): t3 0x81 (Param 0x2D3D00) on the panel ahead at the 0x80 frame; at its timer 45 / 30 / 15
//     it lays collision regions (byte_80D56D0 / E8 / 700): that panel for 45 frames, the next for 15 then 30, the column after for
//     15, 15, 15 — each hits once. Wind. Ends 46 frames later.
//   EraseBeast 0x15 → 0x46 (sub_80EE860 / sub_80EE89C): anim 0x12 (1 tick), anim 0x13 (6), then t3 0xA1 drops on the nearest
//     column ahead holding an enemy (sub_80ED040) — its row, else row −1, +1, −2, +2 with an enemy (byte_80EE904), else 3 ahead in
//     its own row — landing 4 frames later (region 1, 0xB050001). Cursor. Ends 21 frames after the drop.
//   GroundBeast 0x17 → 0x1A (sub_80EC210): 6 frames, then he drills forward, 1 px a frame faster each frame for 11 frames then
//     12 px a frame, off the field; two t3 0xAF bodies (his panel and 0x3A px ahead) hit once per new panel. 9 frames after, back
//     on his panel. Invulnerable throughout. Break.
//   SlashBeast 0x1A → 0x4C (sub_80EEE88): 3 frames, then he jumps to the panel before his target (battle_beastJumpLockOn_8026554:
//     target in his row → byte_8026753 (−1, 0), (−1, −1), (−1, +1) from it; otherwise his own row at its column (byte_80267A6),
//     base column stepped back by byte_8026735; a free standing panel either side); 11 frames, a slash (region 1, 0x705FF01, 3
//     frames) on the panel ahead, 20 frames, back, 3 frames. Sword. The target is the Beast's lock-on cursor (AIData +0x40,
//     BEAST_LOCK).
//   TomahawkBeast 0x1B → 0x4E (sub_80EF208): two logs (t3 0x32 Param1 4, 8 px a frame) from his back column at 2 and 12 frames
//     after the 0x80 frame — rows 1 and 3, along their row to the far column, across 4.8 px a frame to the other edge row, back
//     along it; each hits once per new panel and turns enemy-area panels it rolls over to grass. Wood. Ends 96 frames later.
//   ChargeBeast 0x1C → 0x4F (sub_80EF29C): 31 frames, then t3 0xC4 from his panel, 12 px a frame along the row, hitting once per
//     new panel. Fire. Ends 51 frames later. (A zero-damage region 0x3205FF83 at his panel at 0 and 15 frames is not modelled.)
//   DustBeast 0x1D → 0x50 (sub_80EF348): he leaps (17 frames, out of reach), then throws junk (t3 0xC5, 10 frames in the air) at 6
//     of the panels of the 3×3 around the panel 2 ahead (object_getPanelRegion 0xF): panels holding an enemy first, the rest
//     shuffled, then the first 6 shuffled (ShuffleByteList_PrimaryRNG, sub_80EF3F4); throws 5 frames in and then every 11. A
//     landing on a standing panel cracks it and hits it. Break. Ends 31 frames after the last throw.
// anims: MegaMan's animation by frame of the attack (b12 = animation 0x12 of the form sprite), from the same handlers.
export const BEAST_A = v({
  HeatBeast: { anims: [[0, 'b12'], [2, 'b13']], kind: 'flames', base: 50, step: 30, element: 'fire', at: 2, life: 90, lock: 2 + 91 },
  ElecBeast: { anims: [[0, 'b12'], [2, 'b13']], kind: 'flames', base: 40, step: 30, element: 'elec', at: 2, life: 90, lock: 2 + 91, status: 0x12, crack: true },
  SpoutBeast: { anims: [[0, 'b12']], kind: 'spiral', base: 10, step: 10, element: 'aqua', at: 9, life: 60, rehit: 12, lock: 9 + 61 },
  TenguBeast: { anims: [[0, 'b13'], [2, 'b14']], kind: 'tornado', base: 30, step: 20, element: 'wind', at: 2, lock: 2 + 46,
    zones: [[0, 1, 0, 45], [1, 1, 0, 15], [1, 1, 15, 45], [2, 4, 0, 15], [2, 4, 15, 30], [2, 4, 30, 45]] },
  EraseBeast: { anims: [[0, 'b12'], [2, 'b13']], kind: 'drop', base: 70, step: 30, element: 'cursor', at: 8, fall: 4, lock: 8 + 21, rows: [0, -1, 1, -2, 2] },
  GroundBeast: { anims: [[0, 'b15'], [6, 'b16']], kind: 'drill', base: 90, step: 20, element: 'break', at: 6, accel: 11, top: 12, ahead: 0x3A, back: 9 },
  SlashBeast: { anims: [[0, 'vanish'], [3, 'appear'], [6, 'b12'], [14, 'b13'], [34, 'vanish'], [37, 'appear']], kind: 'jumpslash', base: 50, step: 30, element: 'sword', jump: 3, slash: 14, hold: 3, ret: 34, lock: 37 },
  TomahawkBeast: { anims: [[0, 'b17'], [2, 'b18']], kind: 'logs', base: 50, step: 20, element: 'wood', at: [3, 13], speed: 8, cross: 4.8, lock: 1 + 96 },
  ChargeBeast: { anims: [[0, 'b12'], [31, 'b13']], kind: 'rush', base: 70, step: 30, element: 'fire', at: 31, speed: 12, lock: 31 + 51 },
  DustBeast: { anims: [[0, 'b11'], [17, 'b19']], kind: 'junkrain', base: 80, step: 20, element: 'break', first: 22, every: 11, count: 6, flight: 10, lock: 22 + 55 + 31 },
}, 'rom-verified', 'families 0x35, 0x3C, 0x3A, 0x3D, 0x46, 0x1A, 0x4C, 0x4E, 0x4F, 0x50 and their objects');

// Damage multiplier (sub_3007218 in IWRAM, ROM copy at 0x1D7932): 1 + primary weakness + secondary weakness + frozen-and-break
// + elec on a bubble — the parts add, so a double weakness is ×3. Primary table byte_3007444 [defender][attacker]
// (none, fire, aqua, elec, wood): fire takes +1 from aqua, aqua from elec, elec from wood, wood from fire.
export const WEAKNESS = { aqua: 'fire', elec: 'aqua', wood: 'elec', fire: 'wood' };
export const WEAKNESS_CONFIDENCE = 'rom-verified';
// Secondary elements (high nibble of the attack's element): 0x80 sword, 0x40 cursor, 0x20 wind, 0x10 break. A chip's comes from
// its icon (somethingWriteChipParams_80126E4: element | off_80129E0[icon]). Defenders: enemy data byte 6 (enemy_getStruct1);
// sword weakness also takes collision types with flag 0x2000 (types 7, 0x11, 0x1C, … : sword hits) (getSecondaryElementWeaknessMultipler).
export const SECONDARY = {
  chipIcon: v({ sword: 'sword', cursor: 'cursor', wind: 'wind', break: 'break' }, 'rom-verified', 'off_80129E0 by chip icon: sword 0x80, cursor 0x40, wind 0x20, break 0x10'),
  weakness: v({ SlashMan: 'break', EraseMan: 'wind', TenguMan: 'sword', GroundMan: 'cursor', DustMan: 'cursor', DarkMech: 'cursor', SnakeArm: 'wind' }, 'rom-verified', 'enemy_getStruct1 byte 6 (table 0x800F230; actor type 1 = Navi by AI index 3 / 4 / 8 / 9 / 10, type 0 = virus AI 25 / 26); the Navis\' own attacks carry 0x80 / 0x40 / 0x20 / 0x10 / 0x10 (byte 5)'),
  frozenBreak: v('a break hit on a frozen target adds +1 and thaws it', 'rom-verified', 'sub_30074BA (object flag 0x10000 and break); enemies are never frozen in the app yet, so not simulated'),
};

// Virus AI parameters. HP/element/damage come from data/bn6-viruses.mjs (rom-verified).
// Arrays are indexed by variant (0 base, 1 "2", 2 "3", 3 Ω, 4 Rare, 5 Rare2).
export const AI = {
  // Virus AI table 0x8109050 (index = AI byte × 4). Per-version tables have 6 entries: base, 2, 3, SP, Rare, Rare2.
  Mettaur: { // ForMettaur 0x8109EF4, decision 0x8109FD6
    decision: v('one Mettaur acts at a time (turn token 0x800AA06); on its turn it waits 30 frames the first time, steps one row toward MegaMan until level with him, then swings; the others wait (versions above the base hide under their helmet, guarding)', 'rom-verified', 'states 0x810A004 / 0x810A080 / 0x810A126'),
    firstWait: v(30, 'rom-verified', 'Param4 = 0x1E, action 9'),
    moveWait: v([30, 24, 18, 12, 18, 12], 'rom-verified', 'table 0x8109F46 (wait after a row step)'),
    moveTicks: v([3, 3], 'rom-verified', 'vanish 3 / appear 3 (0x8109D08 / 0x8109D70)'),
    attackTicks: v(64, 'rom-verified', '0xB: animation 1 for 0x40'),
    waveSpawnTick: v(37, 'rom-verified', 'shockwave spawned when the timer reaches 0x1B'),
    afterAttack: v(40, 'rom-verified', '0xB state 4: 0x28 frames, then the turn passes on'),
    waveStepTicks: v([22, 16, 11, 6, 16, 6], 'rom-verified', 'type3 0x16 table 0x80C6B00: frames per panel by version'),
    damage: v([10, 30, 50, 70, 50, 100], 'rom-verified', 'table 0x8109F28'),
    hideTicks: v([34, 53], 'rom-verified', '0xC: helmet down (animation 2) 0x22, guarded (animation 3) until its turn, back up (animation 4) 0x35'),
  },
  Champy: { // table 0x810CD60, decision 0x810CE1A
    decision: v('only when MegaMan is in its row and the panel in front of him is free: vanish, reappear in front of him, punch, return home; versions SP and up follow with a second punch from a new spot', 'rom-verified', 'decision 0x810CE1A, attack 0xB 0x810C9B8'),
    postWait: v([30, 18, 18, 12, 18, 6], 'rom-verified', 'table 0x810CDA8 (action 9 after an attack)'),
    vanishWait: v([8, 1, 1, 1, 1, 1], 'rom-verified', 'table 0x810CDA2 minus 10 (min 1)'),
    appearTicks: v(13, 'rom-verified', '0xB state 4: 0x0D'),
    readyTicks: v([21, 18, 12, 6, 6, 6], 'rom-verified', 'table 0x810CD96, read as the pause before the punch'),
    punchTicks: v(15, 'rom-verified', 'punch animation length (sequence 2)'),
    punchHitTick: v(3, 'rom-verified', 'hit spawned on frame 3 of the punch (0x810CB2A)'),
    secondHitTick: v(5, 'rom-verified', 'second punch (animation 4) hits on frame 5 (0x810CC0A)'),
    holdTicks: v([42, 24, 12, 6, 6, 6], 'rom-verified', 'table 0x810CD9C: hold after punching, and again after returning'),
    damage: v([20, 30, 50, 80, 30, 90], 'rom-verified', 'table 0x810CDAE'),
  },
  Piranha: { // AI 2, table 0x810A550
    decision: v('swims to MegaMan\'s row, then a sonar mark runs ahead along the row; when it finds him, Piranha holds, then fires a torpedo down the row', 'rom-verified', 'decision 0x810A5EA, attack 0xB 0x810A3AC (sonar 0x80E558A, torpedo 0x80CE7EE)'),
    markSpeed: v([1.625, 1.688, 1.75, 1.812, 1.875, 1.938], 'rom-verified', 'table 0x810A580 (px per frame)'),
    hold: v([60, 54, 48, 42, 36, 30], 'rom-verified', 'table 0x810A5BC'),
    torpedoSpeed: v(7, 'rom-verified', 'table 0x810A598 (px per frame)'),
    damage: v([20, 40, 60, 80, 60, 100], 'rom-verified', 'table 0x810A5B0'),
    moveTicks: v(21, 'rom-verified', 'move params 0x14 / 0x15'),
    sonarLock: v(8, 'rom-verified', 'sonar t4 0x42 animation 0xA (sub_80E5546) runs to its end flag: 8 frames in the Piranha sheet'),
  },
  Heady: { // AI 3, table 0x810A9EC
    decision: v('moves 4 times (wait 12/10/8/6 after each), then the panel ahead flashes for 20 frames and it fires its head straight down its row', 'rom-verified', 'decision 0x810AA72 (counter to 5, 0x810AC9A), attack 0xA 0x810A92C'),
    moveWait: v([12, 10, 8, 6, 12, 10], 'rom-verified', 'table 0x810AA6C'),
    warn: v(20, 'rom-verified', '0xA: 0x14 frames, panel ahead highlighted every 4'),
    headSpeed: v(6.667, 'rom-verified', 'head X speed 0x80BC4E4 (px per frame)'),
    headLife: v(75, 'rom-verified', 'head flight 0x80BC4EC (frames)'),
    recover: v(48, 'rom-verified', 'Unk_18 = 0x30 after the head returns'),
    damage: v([40, 70, 90, 110, 70, 120], 'rom-verified', 'table 0x810AA20'),
  },
  Swordy: { // AI 4, table 0x810B2D0
    decision: v('three kinds by version: Swordy / SP slash when MegaMan is right in front, otherwise step toward his row; Swordy2 / Rare slide along their row toward him and slash; Swordy3 / Rare2 wander and every 4th turn warp in front of him to slash', 'rom-verified', 'decision 0x810B36C, per-version deciders 0x810B3E4 / 0x810B436 / 0x810B49C'),
    windup: v([60, 20, 40, 40, 12, 20], 'rom-verified', 'table 0x810B74C'),
    after: v([100, 30, 60, 80, 16, 40], 'rom-verified', 'table 0x810B752'),
    damage: v([30, 60, 90, 120, 80, 150], 'rom-verified', 'tables 0x810B740 / 0x810B746'),
    shapes: v({ wide: 'front column, three rows', long: 'two panels ahead' }, 'rom-verified', 'type Unk_03 (sub_810B6F0: 1 → wide, 2 → long, both → random) from the range check 0x810B598; highlight / region lists 4 (column) and 2 (that panel and the one past it) at the panel in front (sub_810AF90, sub_810AFD4)'),
    walkSpeed: v([0x5000, 0x7000, 0, 0x7000, 0x9000, 0], 'rom-verified', 'byte_810B5F4 (Unk_30, 16.16 px a frame): Swordy 128 frames a column / 76 a row, SP and Swordy2 91 / 54, Rare 71 / 42 (sub_81098C4)'),
    moveNote: v('Swordy / SP walk forward until the panel ahead is blocked, then up and down; Swordy2 / Rare slide 6 frames a panel to the frontmost panel of their row when MegaMan is in reach from there; Swordy3 / Rare2 warp (3 + 3 frames, then 60) to a random panel outside their column, or wait 80 when there is none', 'rom-verified', '0x810B3E4, 0x810B436, 0x810B49C; attack 9 wait 0x50, 0xD genericAI_movementRelated_8109952 (Unk_30 / 34 = 3, Unk_18 = 0x3C)'),
  },
  KillerEye: { // AI 5, table 0x810BB94
    decision: v('every 120 frames the eye scans a line from the panel ahead (straight or diagonal, cycling by row); if MegaMan is caught, it fires a beam down that line for 120 frames', 'rom-verified', 'decision 0x810BC44, attack 0xA 0x810B878, direction tables 0x810BD7C / 0x810BDAC'),
    interval: v(120, 'rom-verified', 'table 0x810BBD8'),
    scan: v(80, 'rom-verified', 'table 0x810BBE0'),
    delay: v([18, 12, 12, 6, 6, 6], 'rom-verified', 'table 0x810BBE8'),
    beam: v(120, 'rom-verified', '0x810B964: 0x78 frames'),
    recover: v(80, 'rom-verified', 'table 0x810BBF0'),
    directions: v({ 0: [1, 2], 1: [0, 1, 2, 1], 2: [0, 1] }, 'rom-verified', 'per row: 0 = up-diagonal, 1 = straight, 2 = down-diagonal, used in turn'),
    damage: v([50, 100, 150, 200, 120, 250], 'rom-verified', 'table 0x810BBC8'),
  },
  Quaker: { // AI 6, table 0x810C170
    decision: v('first waits 30-100 frames, then keeps hopping to a panel in MegaMan\'s row and slamming down: a shockwave runs from the panel ahead', 'rom-verified', 'decision 0x810C1D8, attack 0xA 0x810BFB8'),
    firstWait: v([30, 100], 'rom-verified', '30 + 10 × (RNG & 7)'),
    hop: v([60, 54, 48, 42, 48, 36], 'rom-verified', 'table 0x810C1BA (frames in the air)'),
    after: v([60, 48, 36, 24, 36, 24], 'rom-verified', 'table 0x810C1C0'),
    waveStep: v([24, 16, 11, 6, 16, 6], 'rom-verified', 'shockwave kinds 6-11 of 0x80C6B00'),
    damage: v([20, 30, 100, 120, 50, 120], 'rom-verified', 'table 0x810C1B4'),
  },
  Catack: { // AI 7, table 0x810C6F0
    decision: v('waits 120 → 60 frames, then rolls to another panel in its row and fires a cannon shell down the row; only one Catack fires at a time (otherwise it waits 120)', 'rom-verified', 'decision 0x810C72E, move 0xA 0x810C524, cannon 0xB 0x810C448 (shell 0x80CB8DE)'),
    firstWait: v([120, 100, 80, 60, 60, 60], 'rom-verified', 'table 0x810C770'),
    rollTicks: v([180, 60, 60, 60, 30, 30], 'rom-verified', 'table 0x810C7B0 → Unk_30: the whole roll takes this many frames, however far (sub_810C544: velocity 40 px × columns / Unk_30); a blocked target makes it roll halfway and back (state 8)'),
    waitAfter: v(120, 'rom-verified', 'table 0x810C814'),
    shellStep: v(1, 'rom-verified', 'shell t3 0x3C (sub_80CB8DE): Timer2 = 1, a panel a frame (sub_80CB7BC); off the back edge it hits MegaMan\'s back column (region 4) for half damage (Param3 = 1, r4 0x10000), no crack'),
    damage: v([70, 100, 150, 200, 130, 200], 'rom-verified', 'table 0x810C81A'),
  },
  WindBox: { // AI 9, table 0x810D0F4
    decision: v('does nothing itself; its wind object sends a gust down one row every 12 frames, cycling bottom → middle → top. WindBox (even versions) blows MegaMan toward his back column, VacuumFan (odd versions) pulls him forward', 'rom-verified', 'decision 0x810D150 spawns type4 0x41 (0x80E5244) with version & 1; gusts 0x80CD488'),
    gustEvery: v(12, 'rom-verified', '0x80E52B0: Timer2 = 0x0C'),
    damage: v(0, 'rom-verified', 'gusts push only'),
  },
  Trumpy: { // AI 10, table 0x810D554
    decision: v('hops 3 times (24 / 18 frames apart), then warps and plays for 120 frames (240 for Rare2); the song\'s effect depends on the version', 'rom-verified', 'decision 0x810D61E, song 0x810D378 with per-version effects 0x810D3B8'),
    hopWait: v([24, 24, 24, 18, 18, 18], 'rom-verified', 'table 0x810D584'),
    song: v([120, 120, 120, 120, 120, 240], 'rom-verified', 'table 0x810D58A'),
    afterSong: v(40, 'rom-verified', '0x28 frames'),
    effects: v(['allies invincible while it plays', 'status region 0x23 on MegaMan\'s side', 'status region 0x43 + screen shake', 'status region 0x33', 'allies fully healed near the end', 'allies invincible while it plays'], 'rom-verified', 'by version: 0x810D3EA / 0x810D414 / 0x810D41E / 0x810D444 / 0x810D44E; statuses 0x23 / 0x43 / 0x33 not decoded (not simulated)'),
  },
  OldStove: { // AI 11, table 0x810D910
    decision: v('slides slowly to MegaMan\'s row and toward the front of its area (0x810DA4C keeps his column within reach); when he is within the 3 panels ahead it opens up and breathes fire over them for 90 → 180 frames', 'rom-verified', 'decision 0x810D998, slide 0xA 0x8109804, fire 0xB 0x810D7E4 (flame 0x80C5578)'),
    slideSpeed: v([0.5, 0.5625, 0.625, 0.6875, 0.75, 0.8125], 'rom-verified', 'table 0x810DC34 (px per frame)'),
    windup: v(38, 'rom-verified', '0xB: 0x26 frames'),
    flameTicks: v([90, 120, 150, 160, 120, 180], 'rom-verified', 'table 0x810DCC2'),
    after: v([120, 100, 80, 60, 80, 40], 'rom-verified', 'table 0x810DCC8'),
    flameLength: v(3, 'rom-verified', 'sub_810D940: ExtraVars = 3 panels, ExtraVars+4 = list 6 (3 in a row) for every version; the flame (t3 0x4, Param2 = 2) spreads a panel every 4 frames; it attacks when MegaMan is in those 3 panels (0x810DA00); confused 1 panel, blind 3 (0x810DC74)'),
    damage: v([20, 40, 80, 100, 60, 100], 'rom-verified', 'table 0x810DCBC'),
  },
  HauntedCandle: { // AI 12, table 0x810E120
    decision: v('one candle at a time: every 120 frames it marks MegaMan\'s panel (flashing), then a flame strikes it; aqua puts the candle out and fire relights it', 'rom-verified', 'decision 0x810E17A, attack 0xA 0x810DE00'),
    interval: v(120, 'rom-verified', 'table 0x810E174'),
    mark: v([36, 36, 30, 30, 30, 24], 'rom-verified', 'table 0x810E16C'),
    after: v(120, 'rom-verified', 'table 0x810E174'),
    damage: v([50, 80, 130, 150, 100, 150], 'rom-verified', 'table 0x810E154'),
    unlit: v('a wind hit (Wind / Fan gusts, Tornado) puts the flame out and it stops attacking; a fire hit while out relights it; fire never damages it', 'rom-verified', 'sub_810E2A6: FlagsFromCollision & 0xA00 — the attacker\'s collision type flags (byte_8019C7C): 0x200 on type 0x1E (Wind / Fan gust t3 0x49), 0x800 on 0x12 (Tornado t3 0x31); other types carrying them (2, 0x20, 0x24, 0x4B, 0x4D, 0x56) not traced to chips. sub_8108FFE (name IDs 0x43–0x48): fire damage counter +0x84 removed (sub_800EAC4) and flag 0x67 set; animation 2 while out (sub_810E262)'),
    relight: v([120, 120, 120, 120, 120, 120], 'rom-verified', 'table 0x810E3D8 into +0x7C after a relight'),
  },
  Kettle: { // AI 13, table 0x810E7B0
    decision: v('the base Kettle never attacks. Stronger versions hop around (wait 60 → 30), and every 3rd turn, if no other Kettle is busy, appear next to MegaMan, boil and burst steam over the panels around them', 'rom-verified', 'decision 0x810EA4E (version 0 stays idle), attack 0xC 0x810E57C, target 0x810EBB8'),
    moveWait: v([60, 54, 48, 42, 36, 30], 'rom-verified', 'table 0x810E804'),
    boil: v([72, 66, 60, 54, 48, 42], 'rom-verified', 'table 0x810E810 (Unk_18)'),
    hold: v(20, 'rom-verified', 'table 0x810E7FC'),
    burst: v(24, 'rom-verified', 'table 0x810E80A'),
    area: v('the 8 panels around it', 'rom-verified', 'sub_810E666: collision region 0x405FF10 → panel list 0x10, 8 frames into the state'),
    damage: v([100, 150, 200, 250, 100, 150], 'rom-verified', 'table 0x810E7E4'),
  },
  Puffy: { // AI 14, table 0x810F010
    decision: v('drifts to a new panel every 20 frames; every 4th time it spits a bubble from the panel ahead', 'rom-verified', 'decision 0x810F0D8, attack 0xA 0x810ED70 (bubble 0x80C59F6)'),
    moveWait: v([20, 10, 1], 'rom-verified', 'table 0x810F1A4 by size'),
    bubbleFlight: v('each spine (t3 0x6, sprite 0x10/0x17 in the version\'s palette) is lobbed onto MegaMan\'s panel (a random panel if Puffy is blind or confused) and lands 49 frames later; the target flashes every 8 frames, the landing hits that panel (no status: t3 0x6 sets none); bubbles go 15 frames apart', 'rom-verified', 'sub_80C58E0 (Timer 0x30, math_getThrowSpeeds), sub_810EE04 (Unk_10 0xE), target sub_810EEDE'),
    bubbles: v([1, 2, 3], 'rom-verified', 'byte_810F192 by size (ExtraVars 0 / 1 / 2); the move wait shrinks with it: 20 / 10 / 1 (byte_810F1A4)'),
    growth: v('it grows one size (up to the third) every time it takes damage: more bubbles and a shorter move wait', 'rom-verified', 'sub_810F090: the damage counters at collision data +0x82…+0x8A summed; non-zero and size (ExtraVars) below 2 → ExtraVars+4 = 1; decision sub_810F0D8 checks it first: size + 1, attack 0xB (sub_810EE64: animation 3 for size 1, 7 for size 2, until the frame end flag, then animation size × 4)'),
    growTicks: v([0, 11, 7], 'rom-verified', 'Puffy sprite animation 3 (8+1+1+1 frames) and 7 (4+1+1+1) before the frame with the end flag 0x80, by new size'),
    damage: v([10, 30, 80, 100, 50, 100], 'rom-verified', 'table 0x810F18C'),
  },
  StarFish: { // AI 15, table 0x810F39C
    decision: v('when none of its bubbles are out, it releases 3 bubbles 24 frames apart that drift slowly down its row and turn at MegaMan\'s back column, then waits 120', 'rom-verified', 'decision 0x810F44C, attack 0xA 0x810F2EC (bubbles 0x80CBAB8)'),
    count: v(3, 'rom-verified', 'table 0x810F3EC'),
    gap: v(24, 'rom-verified', 'table 0x810F3F2'),
    speed: v([1.3125, 1.375, 1.4375, 1.5, 1.5625, 1.625], 'rom-verified', 'table 0x810F3C8 (px per frame)'),
    after: v(120, 'rom-verified', '0x78 (+60 under flag 0x2000)'),
    bubbles: v('a hit bubbles MegaMan (status 0x60)', 'rom-verified', 't3 0x3D init: object_setCollisionStatusEffect1(0x60); status group 6 = bubble'),
    path: v('down its row; at MegaMan\'s back column it turns up or down toward his row (always down from the top row) and keeps going until it leaves the field; if he is in its row it carries straight on off the edge', 'rom-verified', 't3 0x3D sub_80CBAFA (ExtraVars+4 = vertical direction) / sub_80CBA52'),
    damage: v([20, 40, 100, 120, 60, 120], 'rom-verified', 'table 0x810F3E0'),
  },
  Dragon: { // AI 16, table 0x810FCE0
    decision: v('one Dragon at a time: moves twice, then dives under, reappears at the edge of MegaMan\'s column and flies through it (once; twice for the Rare versions)', 'rom-verified', 'decision 0x810FE18, attack 0xA 0x810F5D0'),
    rise: v(40, 'rom-verified', '0xA state 0: 0x28 frames'),
    under: v([60, 60, 60, 60, 30, 30], 'rom-verified', 'table 0x810FD28'),
    speed: v(4, 'rom-verified', 'table 0x810FD38 (px per frame; rows are 24 px)'),
    passes: v([1, 1, 1, 1, 2, 2], 'rom-verified', 'table 0x810FD50 → var 0x67: U-turns into the next column toward MegaMan (none from his back column)'),
    after: v([60, 60, 60, 60, 30, 30], 'rom-verified', 'table 0x810FD30'),
    column: v('drops in above the column behind MegaMan\'s and flies down it; at the bottom row it U-turns one column toward MegaMan and flies up (Rare versions: once more, down the next); hits once', 'rom-verified', 'chooser sub_810F9F6: (MegaMan X − front direction, game row 0); setup 0x810FE7C: X/Y speed byte_810FD38 = 4 px, var 0x75 = 0x28 ÷ 4 = 10 frames per U-turn, 0x76 = 0x80 ÷ 10 sine steps (12 px, sub_810FA64), 0x67 turns; state 8 turns at game row (0x74 ^ 1) × 3 unless 0x67 = 0 or at game column 1; state 0x10 runs 0x40 / 0x10 px more (byte_810FCC4); hit clears the region (sub_810F5D0); while blind or confused it uses sub_810FA2C instead, not modelled'),
    damage: v([80, 80, 50, 50, 100, 200], 'rom-verified', 'table 0x810FD1A'),
  },
  ScareCrow: { // AI 17, table 0x81104D4
    decision: v('every 180 frames (its panel flashes for the last 60) it heals itself to full and attacks; being hit also sets it off. The attack: 60 frames, then a doll-thunder runs from the panel ahead for 120 frames', 'rom-verified', 'decision 0x8110574, attack 0xA 0x811037C (spawnDollThunderObject 0x80D5890)'),
    cycle: v(180, 'rom-verified', 'table 0x8110506'),
    windup: v(60, 'rom-verified', 'table 0x811050C'),
    thunder: v(120, 'rom-verified', 'table 0x8110512'),
    shape: v('every panel of its row ahead at once, for the whole 120 frames, hitting once', 'rom-verified', 'spawnDollThunderObject_80D5890 spawns t3 0x82, the same doll thunder as the DolThdr chips: a hit area (t3 0x8B) on every panel of the row ahead'),
    damage: v([30, 60, 80, 100, 70, 110], 'rom-verified', 'table 0x8110500'),
  },
  PulseBulb: { // AI 18, table 0x8110DC0
    decision: v('guarded while closed; one bulb at a time slides to line up with MegaMan, opens (and can be hit) for 60 → 36 frames, fires a pulse down its row, then closes', 'rom-verified', 'decision 0x8110E90, move 0xC 0x81107A0 (0x8111030), attack 0xB 0x811088A (pulse type3 0x8C via 0x80D6B78)'),
    openTicks: v([60, 54, 48, 42, 48, 36], 'rom-verified', 'table 0x8110E60'),
    closeTicks: v([30, 27, 24, 21, 24, 18], 'rom-verified', 'table 0x8110E68'),
    preTicks: v([30, 24, 18, 12, 18, 12], 'rom-verified', 'table 0x8111110 → Unk_36: open this long before the pulse (sub_8110A8E)'),
    pulseShape: v('the pulse does not travel: it covers the panel ahead and the whole column past it for the open time (60 → 36 frames)', 'rom-verified', 't3 0x8C (sub_80D6A44): collision region 0x15, Timer = Param3 = Unk_0e (table 0x8111100); spawned at the panel ahead (0x8110AE4)'),
    pulseStatus: v([{ paralyze: 90 }, { code: 0x20 }, { code: 0x30 }, { code: 0x41 }, { paralyze: 120 }, { paralyze: 150 }], 'rom-verified', 'Param2 from byte_8110E24 (0x10 / 0x20 / 0x30 / 0x41 / 0x11 / 0x12): paralysis 90 / 120 / 150 for PulseBulb, Rare and Rare2 (off_80209EC); 0x20 (group 2) and 0x41 (group 4) are not named yet, 0x30 is blind 480 — the app applies the paralysis only'),
    damage: v([40, 80, 130, 150, 100, 150], 'rom-verified', 'table 0x8110E30'),
  },
  BigHat: { // AI 19, table 0x8111330
    decision: v('moves 3 times, then (one BigHat at a time) marks a target panel for 12 frames and throws its hat onto it', 'rom-verified', 'decision 0x8111384, attack 0xA 0x811121C (target 0x81116D2)'),
    moveTicks: v([18, 14, 10, 6, 12, 10], 'rom-verified', 'table 0x8111364'),
    mark: v(12, 'rom-verified', '0xA: 0x0C frames, target flashing every 4'),
    throwTicks: v(11, 'rom-verified', '0xA state 4: 0x0B frames'),
    after: v(24, 'rom-verified', 'Unk_18 = 0x18'),
    target: v('the panel 3 columns ahead in its own row; once its hat has been knocked off (or while blind / confused), a random panel of MegaMan\'s area', 'rom-verified', 'sub_811170C (X + 3 × front); sub_8111726 (sub_8015C94 with byte_8111740); flag 0x69 set by sub_8111846'),
    lineUp: v('its 4th move goes to a random free panel of its back two columns outside MegaMan\'s row', 'rom-verified', 'sub_8111438: move counter 0x67 = 4 → sub_8111674: list 0xF (centre, ±1 row, ±1 column) around game panel (6,2) for alliance 1 (1,2 for alliance 0), filter byte_8111740, skipping MegaMan\'s row (sub_8111764 compares [MegaMan +0x13]); none → no move'),
    damage: v([30, 50, 80, 100, 50, 120], 'rom-verified', 'table 0x8111374'),
  },
  BombCorn: { // AI 20, table 0x8111DC0
    decision: v('moves to the front of its area; from there (at most two at a time) it fires 2 corn bombs (3 from version 3 up) at once, one on MegaMan\'s panel and the others around his area', 'rom-verified', 'decision 0x8111E14 (front check 0x8111F70), attack 0xB 0x8111B4A'),
    windup: v(30, 'rom-verified', '0xB: 0x1E frames'),
    flight: v(25, 'rom-verified', 'table 0x8111EF6'),
    after: v([40, 35, 30, 25, 30, 20], 'rom-verified', 'table 0x8111EFC'),
    count: v([2, 2, 3, 3, 3, 3], 'rom-verified', 'Unk_03 = 2, 3 from version 2'),
    targets: v('all its bombs fly at once: one onto MegaMan\'s panel, one onto a random panel of his back column, and (3-bomb versions) one onto a random panel of his middle column; a column he stands in is skipped', 'rom-verified', 'sub_8111BDE → sub_8111BFE: choosers sub_8111C88 / sub_8111CBA / sub_8111CE0 (then regions 0x21 / 0x23 as fallbacks); corn shell t3 (sub_80C579E)'),
    damage: v([30, 60, 100, 120, 70, 130], 'rom-verified', 'table 0x8111F02'),
  },
  Shrubby: { // AI 21, table 0x81121F0
    decision: v('walks around; after standing 60 frames (one Shrubby at a time) it lines up, lights the panels ahead and sends a thorn wave down the row', 'rom-verified', 'decision 0x8112278, attack 0xA 0x81120E4 (wave 0x80D1442)'),
    walkWait: v([48, 42, 36, 30, 30, 24], 'rom-verified', 'table 0x8112260'),
    mark: v([24, 24, 18, 18, 24, 18], 'rom-verified', 'table 0x8112266'),
    after: v([18, 12, 6, 6, 12, 6], 'rom-verified', 'table 0x811226C'),
    waveSpeed: v(1.75, 'rom-verified', 'rolling log t3 0x66 (sprite 0x10/0x34) (sub_80D149E, Param4 0): 0x1C000 px a frame (about 23 frames a panel) after rising out of the ground; spawned 0x19 frames into the attack (sub_811219C); it has HP (Param3 2 → 5 by version, byte_811223C) and can be shot down (not modelled)'),
    damage: v([20, 70, 100, 120, 90, 140], 'rom-verified', 'table 0x8112254'),
  },
  HoneyBomber: { // AI 22, table 0x81129A0
    decision: v('hops to a new panel every 120 → 44 frames (the base one stays put); one hive at a time opens and releases 3 bees, 30 frames apart, that chase MegaMan', 'rom-verified', 'decision 0x8112A64, move 0xA 0x81127C8, bees 0xB 0x81128B2 (0x80D1EB8)'),
    moveEvery: v([0, 120, 92, 68, 92, 44], 'rom-verified', 'table 0x81129D6 (255 = never)'),
    open: v([60, 48, 36, 24, 36, 18], 'rom-verified', 'table 0x81129DC'),
    beeGap: v(30, 'rom-verified', 'table 0x81129E2'),
    after: v(30, 'rom-verified', 'table 0x81129E8'),
    bees: v(3, 'rom-verified', 'Unk_0f = 3'),
    beeStep: v(27, 'rom-verified', 'bee t3 0x6C (sub_80D1C5A): 0x18000 px a frame across, 0xE666 down, both a panel in 26.7 frames; it flies along one axis and turns at MegaMan\'s column or row (sub_80D1F68 / sub_80D1FA0), until it leaves the field; on contact it clings for 5 hits 5 frames apart (sub_80D1E32, the app keeps one hit); 50 HP'),
    damage: v([5, 10, 20, 25, 15, 25], 'rom-verified', 'table 0x81129D0'),
  },
  FighterPlane: { // AI 24, table 0x81135CC
    decision: v('waits 60 → 36 frames, then flies forward across the whole field (through MegaMan\'s area), off the edge and back round to its own panel; after two flights, one plane at a time makes a bombing run', 'rom-verified', 'decision 0x8113674 / 0x811368A (flight count Unk_04), fly 0xA 0x8113330, bombs 0xB 0x811348E'),
    wait: v([60, 54, 48, 42, 48, 36], 'rom-verified', 'table 0x8113620'),
    flySpeed: v([2.312, 2.375, 2.438, 2.5, 2.562, 3], 'rom-verified', 'table 0x81135FC (px per frame); 40 / speed frames per panel'),
    flyRow: v('on its first flight the stronger versions come back round in MegaMan\'s row', 'rom-verified', '0x811343C: version > 0 and first flight → target PanelY'),
    flyDamage: v('body contact during the flight (stats damage)', 'rom-verified', 'collision region set while flying (0x81133BC)'),
    windup: v(30, 'rom-verified', '0xB: 0x1E frames, anim 1'),
    bombGap: v([12, 10, 10, 8, 8, 8], 'rom-verified', 'table 0x811361A: one bomb every n frames; each bomb flashes its panel for n frames, then bursts (object type3 0xD3, 0x80DFEE8)'),
    path: v([[0, 1], [0, 1], [1, 0], [0, -1], [0, -1], [1, 0], [0, 1], [0, 1]], 'rom-verified', '0x8113594 (dx toward MegaMan\'s back, dy), starting at the front column of his area, top row'),
    damage: v([20, 40, 80, 100, 60, 120], 'rom-verified', 'table 0x8113614'),
  },
  DarkMech: { // AI 25, table 0x8113D50
    decision: v('moves (wait 30 → 12); every 3rd turn throws an elec ball; when MegaMan is paralyzed (and not flashing), one DarkMech warps next to him and slashes', 'rom-verified', 'decision 0x8113DFC, paralysis check 0x8114316 (flags PARALYZED 0x800, not FLASHING 0x200), attack 0xA 0x8113840'),
    moveWait: v([30, 24, 18, 18, 24, 12], 'rom-verified', 'table 0x8113D84'),
    throwDamage: v(10, 'rom-verified', 'table 0x8113D8A'),
    throwTicks: v(12, 'rom-verified', 'table 0x8113DA8: hold before release'),
    throwAfter: v(25, 'rom-verified', 'table 0x8113DB0'),
    ballSpeed: v([1.312, 1.375, 1.438, 1.5, 1.562, 2], 'rom-verified', 'table 0x8113DC0 (px per frame); object type3 0xC0 runs along the row to MegaMan\'s column, then turns up or down it (0x80DD1AC)'),
    ballStatus: v('paralyzes', 'rom-verified', 'byte_80DD144 = 0x10 for every kind: status group 1 = paralysis (off_80209EC: flag2 0x8, timer +0x1C)'),
    paralyzeTicks: v(90, 'rom-verified', 'status 0x10 → off_80209EC: 90 frames; mashing buttons shortens it for MegaMan (0x8017628)'),
    dashTicksPerPanel: v(2, 'rom-verified', '0x8113CC8: 0x14 px per frame, 2 frames per panel'),
    charge: v(20, 'rom-verified', '0x8113984: 20 loops of the dash-ready animation before warping'),
    slashWarn: v(1, 'rom-verified', 'sub_8113EAC: Unk_10 = byte_8113DA0 = 1 for every version, so the slash follows the warp after 1 frame (sub_8113A1C)'),
    slashDamage: v([100, 120, 150, 180, 140, 200], 'rom-verified', 'table 0x8113D90'),
    slashAfter: v([60, 54, 48, 42, 36, 30], 'rom-verified', 'table 0x8113DB8'),
    reach: v('the panel in front of MegaMan (toward DarkMech), else the one behind him', 'rom-verified', '0x8113B20'),
  },
  SnakeArm: { // AI 26, table 0x8114710
    decision: v('hops between holes in its area; when the coast is clear (one at a time) it pops up two panels in front of MegaMan in his row, flashes, and leaps onto his panel, stays in a hole there, then goes home', 'rom-verified', 'decision 0x8114824, hop 0xC (0x8114856), attack 0xA 0x81144B4 (target 0x8114AF0, landing = its panel ± 2 0x8114D8E)'),
    hopTicks: v([28, 26, 24, 22, 22, 22], 'rom-verified', 'table 0x8114744 (frames per hop)'),
    hopWait: v([40, 35, 30, 30, 30, 30], 'rom-verified', 'table 0x81147C4'),
    warn: v(20, 'rom-verified', '0x8114910: Unk_10 = 0x14 (panels flash)'),
    leapTicks: v([24, 22, 20, 18, 18, 18], 'rom-verified', 'table 0x8114760 (frames for the leap)'),
    leapHeight: v(22, 'rom-verified', '0x160000 × sine'),
    stay: v([42, 35, 28, 28, 28, 28], 'rom-verified', 'table 0x81147DC (in the hole on MegaMan\'s side)'),
    after: v(30, 'rom-verified', '0x8114612: Unk_10 = 0x1E'),
    damage: v([60, 90, 120, 150, 120, 180], 'rom-verified', 'table 0x8114750'),
  },
  Armadillo: { // AI 27, table 0x81154F0
    decision: v('slides to MegaMan\'s row; when he is in its row (and no other Armadillo is rolling in it) it curls up and rolls 3 → 5 panels forward, waits, then hops back home', 'rom-verified', 'decision 0x8115598, roll 0xB 0x81151A0, slide 0xA 0x8109804'),
    curl: v(12, 'rom-verified', '0x81151CC: Unk_10 = 0xC, anim 2'),
    rolls: v([3, 4, 4, 4, 4, 5], 'rom-verified', 'table 0x8115556 (panels rolled; stops early at the field edge)'),
    rollSpeed: v([8, 8.312, 9, 10.312, 11, 11.312], 'rom-verified', 'table 0x8115538 (px per frame)'),
    after: v(30, 'rom-verified', 'table 0x8115550'),
    hop: v(30, 'rom-verified', '0x8115340: 0x1E-frame hop home, uncurls (anim 5) 8 frames before landing, then 24 frames'),
    slideSpeed: v([0.4375, 0.5, 0.5625, 0.625, 0.6875, 0.75], 'rom-verified', 'table 0x8115520 (px per frame)'),
    damage: v('body contact, from the stats record (20 / 50 / 120 / 150 / 70 / 180)', 'rom-verified', 'roll uses the object\'s own collision damage'),
  },
  Cragger: { // AI 28, table 0x8115950
    decision: v('waits 240 frames at first; raises its rock fist (60 frames) while MegaMan\'s column flashes, then punches it down onto him; the fist stays 63 frames, comes back, then Cragger rests 180; the stronger versions also move between punches', 'rom-verified', 'decision 0x8115A2C / 0x8115A5C / 0x8115A96, punch 0xA 0x81157F0, fist object type1 0x02 (0x80B86F8)'),
    firstWait: v(240, 'rom-verified', 'Unk_10 = 0xF0'),
    lift: v(60, 'rom-verified', 'table 0x811599E'),
    release: v(6, 'rom-verified', 'table 0x81159A4: frames into the throw animation'),
    slam: v(3, 'rom-verified', 'fist starts 20 px short and 40 px up, lands in 3 frames (0x80B87AC)'),
    stay: v(63, 'rom-verified', '0x8115876: 0x3F'),
    after: v(180, 'rom-verified', 'table 0x81159AA'),
    moveWait: v(100, 'rom-verified', 'table 0x8115998'),
    area: v('MegaMan\'s panel and the ones above and below it; all three crack', 'rom-verified', 'highlight list 4 (the column: highlightPanelIfSomeCondition_8109660 indexes PanelOffsetListsPointerTable) and the three cracked panels (0x80B8748)'),
    damage: v([50, 120, 200, 220, 150, 220], 'rom-verified', 'table 0x8115980 (low half)'),
  },
  Mettaur4: { // BN4's Mettaur (t1 2 0x80B3594; sprite 4/1, palette = version). Only as BN4 Roll's summons: the selectable Mettaur is BN6's (owner rule)
    decision: v('the same turn rule as BN6\'s: one at a time (queue at battle +0x58: 0x8007F04 head, 0x8007F1C join, 0x8007F46 leave); on its turn 30 frames the first time, then a row step toward MegaMan if that panel is free, else the swing; the others hide (versions above the base). Blind / Confused on its turn: a step up or down (order RNG, 0x80B3874), then 2 in 16 the swing, else 50 frames and decide again', 'rom-verified', 'decision 0x80B36E8, dazed 0x80B3786'),
    moveWait: v([40, 40, 30, 30, 20, 20], 'rom-verified', 'state 8 0x80B38B0: warp effect 0x15 8 px up at the start, intangible 3 + 3, then table 0x80B396C'),
    attackTicks: v(64, 'rom-verified', 'state 9 sub 8 0x80B3A8A: animation 1 for 0x40, counter window 20 at 0x32 left, the wave at 0x1B left; then 40 (sub 0xC). With a chip in +0x2A (encounter data) sub 0 uses it and waits 40 first; summons carry none'),
    waveStepTicks: v([25, 20, 16, 12, 10, 8], 'rom-verified', 't3 0x16 0x80CFBB0, records 0x80CFB8C (sprite 0x10/0x04, animation 0 / 0 / 1 / 1 / 2 / 2): frames a panel'),
    damage: v([10, 40, 80, 120, 160, 200], 'rom-verified', 'table 0x80B3AFC (hit flags 30, 0x80B3AF0)'),
    hideTicks: v([34, 53], 'rom-verified', 'state 0xA 0x80B3B32: animation 2 for 0x22, 3 guarded until its turn, 4 for 0x35'),
  },
  // ---- BN4 viruses (not in BN5 / BN6; stats data/bn4-viruses.mjs; versions base, EX, 2, 2EX, 3, 3EX) ----
  // ---- BN4 virus families (src/battle/viruses4.mjs; Red Sun ROM, t1 objects) ----
  Elmperor: { // t1 0x2E 0x80C2790 (sprite 4/19, palette = version)
    decision: v('0x80C28D4: 90 frames first; 0x80C28E6: no other Elmperor in state 8 → state 8, else 10 frames. State 7 0x80C2952 also watches its panel (0x80C2922: flags 0x400 grass / 0x800 ice / 0x1000 lava / 0x100 poison → kind 1–4): a change → state 9 (t4 0x4C flame, sound 0xFC). State 8 0x80C2998: MegaMan\'s panel, lit (0x8009DA0) while timer bit 2 is clear for 30 frames, counter window 10 at 20 left; attack anim, 35 frames, at 30 left t3 0x79 there (0x80DC78A, Param = kind); then table 0x80C2A2C frames', 'rom-verified', 'state list 0x80C2828'),
    pillar: v('t3 0x79 0x80DC678: sprite 0x10/0x38, palette = kind, sound 0x9D, collision for the length of its animation; at its end a kind turns the panel (0x8009DC4, table 0x80DC780: types 6 grass / 7 ice / 8 lava / 4 poison) unless it has no panel', 'rom-verified', ''),
    damage: v([30, 60, 90, 120, 160, 200], 'rom-verified', 'table 0x80C2A32'),
    rest: v([80, 70, 60, 50, 40, 30], 'rom-verified', 'table 0x80C2A2C'),
  },
  BN5VirusChips: v({
    timing: { fade: 16, name: 49, fadeOut: 18 },
    families: {
      Powie: { Geddon1: { after: 300 } },                                                       // 0x8105B98
      Bugtank: { Recov80: { recov: 80, half: true }, Recov120: { recov: 120, half: true }, AreaGrab: { after: 300 } }, // 0x8105F6A
      MetFire: { RockCube: { after: 300 }, AreaGrab: { after: 300 } },                          // 0x8106BF0
      Lark: { Blinder: { after: 300 }, AntiElec: { after: 300 }, MetaGel: { after: 480 }, Geddon1: { after: 480 } }, // 0x810811A: 0x12C for Blinder / AntiElec, else 0x1E0
      Skarab: { Blinder: { after: 300 }, AreaGrab: { after: 300 } },                            // 0x810A36E
      Draggin: { Recov50: { recov: 50, half: true }, AntiWatr: { after: 300 } },                // 0x810AEF0
      Whirly: { MetaGel: { after: 300 } },                                                      // 0x810B6F6
    },
    chips: {
      Blinder: { hold: 70, at: 10 }, AreaGrab: { hold: 60, damage: 10 }, Geddon1: {}, RockCube: { hold: 60, hp: 200 },
      MetaGel: { every: 0xC, fall: 32, damage: 10 }, AntiElec: { hold: 60, element: 'elec', damage: 200 }, AntiWatr: { hold: 60, element: 'aqua', damage: 200 },
    },
  }, 'rom-verified', 'BN5 virus chips: 0x810F9E0 (TC 0x810FAC8) at battle start — the getter 0x8113AD4 reads a 16-entry table by enemy (actor type, AI index, version), one chip a battle; the families that check it (0x800D018 callers) and their clocks (0x8008EC6 against 0x12C / 0x1E0) or HP tests read from the code. Mettaur and Champy are BN6 here (shared), so their BN5 chips are not used. Zomon\'s AreaGrab (0x81088E2) was already modelled with its family (its timer and 0x8108B7E); MetaGel / AreaGrab damage 10 and the hold times follow BN4\'s, not traced in BN5.'),
  BN4VirusChips: v({
    timing: { fade: 16, name: 49, fadeOut: 18 },
    families: {
      VolGear: { Invis: { after: 300 }, Mine: { after: 300 }, AntiWatr: { after: 300 } },
      Billy: { Blinder: { after: 300 }, AntiFire: { after: 300 }, AntiWatr: { after: 300 }, AntiWood: { after: 300 } },
      Dharma: { Invis: { after: 300 }, PanlGrab: { after: 480 }, AreaGrab: { after: 480 }, Mine: { after: 480 } },
      Boomer: { PanlGrab: { after: 300, middleRow: true } },
      Gaia: { SloGauge: { after: 300 }, AreaGrab: { after: 480 }, Geddon1: { after: 480 }, TimeBomb: { after: 480 } },
      Walla: { Recov80: { recov: 80 }, Recov150: { recov: 150 }, Blinder: { after: 300 }, Geddon1: { after: 480 } },
    },
    chips: {
      Invis: { hold: 30 }, Blinder: { hold: 70, at: 10 }, Mine: { hold: 120, damage: 300 }, SloGauge: { hold: 70, ticks: 480 },
      TimeBomb: { hold: 30, damage: 150, hp: 50, life: 210 }, PanlGrab: { hold: 60, damage: 10 }, AreaGrab: { hold: 60, damage: 10 }, Geddon1: {},
      AntiFire: { hold: 60, element: 'fire', damage: 200 }, AntiWatr: { hold: 60, element: 'aqua', damage: 200 }, AntiElec: { hold: 60, element: 'elec', damage: 200 },
      AntiWood: { hold: 60, element: 'wood', damage: 200 }
    },
  }, 'rom-verified', 'BN4 virus chips: 0x80F576C at battle start (table 0x80F8A80 by enemy id, one chip a battle); battle clock 0x8007BE4 against 300 (0x12C) / 480 (0x1E0) per family check (VolGear 0x80B63AA, Billy 0x80B973A, Dharma 0x80B9D84, Boomer 0x80BAAB8 with row 2, Gaia 0x80BB35C, Walla 0x80BE9EE: Recov80 / 150 at no more than 3/4 HP for 60 frames, no time stop); damage = ChipData +0x1A (0x80197EC, 0x2C a chip); effects through the BN6-shared t4 chip objects: 0x5D Invis (60 × its 1-based column — 0x80B3C1A passes 6 but multiplies by panel X), 0x23 Blinder (10 white, 0x3C), 0x29 Mine (0x78), 0x2A traps (0x3C), 0x1D Geddon, 0x03 Grab, 0x1C SloGauge (0x46, 0x1E0 frames), 0x27 TimeBomb (0x1E). TimeBomb 0x80E4DE4: the first column from the back with a standable MegaMan panel, a random free panel of it (else any of its MegaMan panels, which then fizzles: effect 2), t3 0x4B HP 50, 60 + 60 + 60 + 30 frames, then the area of its panel\'s side. Element traps: the catcher (t3 0x4D on every panel) springs on his first attack of that element touching a panel — taken as his chip (charge shots included) of that element, or any hit of that element. AntiNavi is left out (owner, 1 Dec 2026): a roll of it counts as no chip'),
  Walla: { // t1 0x25 0x80BE888 (sprite 4/18, palette = version)
    decision: v('0x80BE970: not Blind / Confused and MegaMan in its row → state 7 0x80BEAD4: throw anim (sound 0xB7), counter window 10 at frame 5; at the anim\'s end two t3 0x3C (0x80D4D06) at its panel, then 140 frames (recover anim at 80 left). Its chip check 0x80BE9EE comes first (BN4VirusChips)', 'rom-verified', 'state list 0x80BE914'),
    balls: v('t3 0x3C 0x80D4B04 (sprite 0x10/0x27): from 8 px ahead / 8 px up, 10 frames at 3.2 px a frame forward and table 0x80D4BCC down (0.8 / 3.2 in the top row, 0.8 / −1.67 otherwise) → one panel ahead, in its row and the row below (top row) or above; then 20 / 50 frames; then rolls forward (sound 0xA6); a hit ends it (effect 0xF, sound 0x70)', 'rom-verified', ''),
    damage: v([20, 50, 80, 120, 160, 200], 'rom-verified', 'table 0x80BEB40'),
    speed: v([3, 3.3, 3.6, 3.9, 4.2, 4.5], 'rom-verified', 'px a frame, table 0x80D4CC0'),
  },
  Moloko: { // t1 7 0x80B5C84 (sprite 4/17, palette = version)
    decision: v('state 7 only (0x80B5D9C). 0x80B5E88: charge anim, 60 frames (sound 0xC6); 0x80B5EBC → 0x80B5F0C: rush forward (sound 0xC7, dust every 6 frames), body region 1, speed halved while Blind / Confused; a panel failing 0x8009EAC (standable 0x10, no object 0x3800000) → state 8 home; off the edge → +6 panels, hidden 20 frames, wool reset (0x80B5DA8), then 0x80B5FFC: MegaMan\'s row in the back column, else a random free row (0x80B5E30, skipping a panel with a Moloko, 0x80B61CE), else home. State 8 0x80B6108: effect 0x16 at home, 3 frames, 0x15 here, 3 frames, 30 frames', 'rom-verified', 'state list 0x80B5D44'),
    speed: v([2, 2.3, 2.6, 2.9, 3.2, 3.5], 'rom-verified', 'px a frame, table 0x80B5EF4'),
    wool: v([1, 4, 8, 12, 16, 20], 'rom-verified', 'table 0x80B5DC8: damage before its wool comes off (anim 4, then the shorn animations 1 / 3; looks only, 0x80B5DE4)'),
  },
  CirKill: { // t1 0x20 0x80BD094 (sprite 4/16, palette = version)
    decision: v('0x80BD194: the next panel in direction table 0x80BD214 (by version parity: down/left/up/right or up/left/down/right); off its area → turn; an occupied panel → wait, turning after 180 frames; else 0x80BD250 → 0x80BD2F2 moves there (no pause between panels). 0x80BD3A4 runs every frame: not dazed, in MegaMan\'s row, fewer than 2 CirKill shots out (0x80BD476) → t3 0x0B (variant 10 + version / 2), effect 0x46, sound 0xF9, fire anim 5 frames, then 50 frames', 'rom-verified', 'state list 0x80BD13C'),
    move: v([40, 40, 32, 32, 26, 26], 'rom-verified', 'table 0x80BD2EC (counted down by 2 a frame; 1 while Blind / Confused)'),
    damage: v([30, 60, 90, 130, 180, 250], 'rom-verified', 'table 0x80BD448'),
    speed: v([2, 2, 2.5, 2.5, 3, 3], 'rom-verified', 'px a frame: t3 0x0B table 0x80CE5B0 variants 10–12 (+0xC); 8 panels, then gone'),
  },
  Spidy: { // t1 0x27 0x80BF0E0 (sprite 4/14, palette = version; wood)
    decision: v('0x80BF1DC: (its place among the Spidies + 1) × 60 frames; 0x80BF21C: MegaMan\'s column, the top row, else the bottom (no objects there) → state 8 0x80BF278: effect 0x14 there / 0x13 where it was over 3 frames (sound 0xF6), first direction down from the top row else up (0x80BF2F6), 10 frames, counter window 10, 20 frames; then crawl (0x80BF3F8 → 0x80BF418): 0x80BF548 keeps its direction while MegaMan is still ahead that way, else turns along the other axis toward him (a turn into a horizontal crawl counts 1–3), at random on his panel; a free panel (0x8009EAC: on the field, no object 0x3800000) → table 0x80BF5CC frames, then the step over (table / 2) frames (halved speed while Blind / Confused); a blocked panel counts up, and 300 blocked frames in a row (60 × 5) → home (0x14 / 0x13) and 60 frames. Animation 3 up / 2 down / 1 across (flipped right), 0x80BF5D2', 'rom-verified', 'state list 0x80BF17C'),
    across: v([54, 46, 42, 36, 34, 30], 'rom-verified', 'table 0x80BF4D0 (counted down by 2 a frame; speeds 0x80BF4B0)'),
    down: v([32, 28, 24, 22, 20, 18], 'rom-verified', 'table 0x80BF4D6 (counted down by 2 a frame)'),
    pause: v([20, 20, 16, 16, 12, 12], 'rom-verified', 'table 0x80BF5CC: frames before each step'),
    webDamage: v([40, 70, 100, 130, 160, 200], 'rom-verified', 'table 0x80BF650 (with 30 in the high half)'),
    web: v('0x80BF5F8: versions above the first, the only Spidy left (0x80B6568), turn count 3, the last or new direction across, fewer than 2 out → t3 0x3D on its panel (0x80D4E9C → 0x80D4D30: sprite 0x10/0x1C, HP 1, region 1, 120 frames, sound 0xF7); hitting MegaMan ends it. Webs are taken as not blocking Spidy (0x3800000 not traced for t3 0x3D)', 'rom-verified', ''),
  },
  Weather: { // t1 0x1F 0x80BCA20 (sprite 4/13, palette = version)
    decision: v('it rises (attack 7 0x80BCD1A: animation 3, 1 px a frame up, + 0.5 each, at 180 px out of sight; 30 frames) and decides (0x80BCBA6): its count + 1; at 3 with no other Weather casting or diving (states 9 / 0xB, mode 8) → mode 8: drop onto a free panel of its area in MegaMan\'s row from 2 ahead of him (0x80BCC8A; Blind / Confused or none: a random one, 0x80BCC60) and cast; else drop onto a random free panel of its area and watch (state 0xA 0x80BCD80: MegaMan in region 0x15 ahead → cast; else the watch, then rise). The drop (0x80BCE42 / 0x80BCE8A): animation 1, 20 frames, down from 180 px (+1 px a frame each frame) to 16, animation 2', 'rom-verified', 'state list 0x80BCB0C'),
    watch: v([60, 54, 48, 42, 38, 32], 'rom-verified', 'table 0x80BCEE8'),
    damage: v([20, 40, 80, 120, 160, 200], 'rom-verified', 'table 0x80BD034 (with 30 in the high half)'),
    kinds: v([[5, 5, 6], [4, 5, 6], [5, 5, 7], [7, 7, 6], [6, 4, 5, 7], [6, 4, 5, 7]], 'rom-verified', 'lists 0x80BD058 … (0x80BD040), in turn; kind = value & 3'),
    kind: v({ element: ['fire', 'aqua', 'wood', 'elec'], status: [0, 0, 0x20, 0] }, 'rom-verified', '0x80D3B6C: element codes 0x80D3C0C [1, 2, 4, 3], records 0x80D3BE4 (region 1), status words 0x80D3C00 (kind 2: 0x2001, status 0x20 confusion), visuals 0x80D3BF8: effects 0x38 / 0x3A / 0x3D / 0x3E (sprites 0x10/0x18, 0x10/0x19, 0x0C/0x0C, 0x10/0x1A; drawn with animation 0 here)'),
    cast: v('attack 9 0x80BCF60: animation 4, 30 frames marking region 0x15 ahead (every other 4); animation 5, counter window 10, the weather t3 0x36 on the panel ahead (0x80D3B42 → 0x80D3A7C: 55 frames; that panel at once, at 40 left the panel beyond and the two beside it, each a 40-frame hit if standable; effect 0x2F at 26 left); 55 frames, animation 6, then it rises', 'rom-verified', ''),
  },
  Kilby: { // t1 0x1E 0x80BC3FC (sprite 4/12, palette = version; wood)
    decision: v('set-up: a limit (0x80BC594: table 0x80BC5B8, + RNG & 1 for the first two versions). Decision 0x80BC4FC: count at the limit, no other Kilby in state 9 (0x80B6568 ids 0x43–0x48), not flag 0x4000 → attack 9 (its target from 0x80BC60C; none → a move); else 0x80BC544: count + 1 (Blind / Confused: RNG & 1), a slide (0x80BC5BE: up / down when in MegaMan\'s row, else sideways; lists 0x80BC5F8 / 0x80BC5FD), 20 frames; none → 60', 'rom-verified', 'state list 0x80BC490'),
    limit: v([3, 3, 3, 3, 2, 2], 'rom-verified', 'table 0x80BC5B8'),
    slide: v([20, 20, 16, 16, 13, 10], 'rom-verified', 'table 0x80BC778 (speeds 0x80BC740 / 0x80BC75C, slowing by 0x80BC678 / 0x80BC694)'),
    charge: v([33, 29, 29, 25, 25, 19], 'rom-verified', 'table 0x80BC8E0'),
    damage: v([30, 50, 70, 100, 150, 200], 'rom-verified', 'table 0x80BC97C (with 30 in the high half)'),
    thrust: v('attack 9 0x80BC7E0: the target (0x80BC60C: a free panel of MegaMan\'s column two rows above him, else one; Blind / Confused: random, 0x80B56A4), effects 0x14 / 0x13 over 3 frames; animation 1, effect 0x2D (sprite 0x10/0x16, palette = version) now and every 5 frames for the charge; animation 2, sound 0xCD, counter window 10, 31 frames: at 27 left a hit on the panel below, at 25 left the one below that (0x80CD7E2, record 0x04050401, 20 frames each); animation 3 to its end, 15 frames; home (effects 0x14 / 0x13), 3 frames, 30 frames', 'rom-verified', ''),
  },
  Dharma: { // t1 0x15 0x80B9B44 (sprite 4/11, palette = version)
    decision: v('decision 0x80B9C80: count 5 or more and no Dharma with a ball out (0x80B6568 ids 0x3D–0x42, +0x64) → attack 9 and the count to 0; else state 0xC (0x80B9D1E): count + 1 (Blind / Confused: RNG & 1), a roll to a free neighbour (0x80B9DFC: lists 0x80B9E78 … by where it came from, via 0x800F83C), else 90 frames', 'rom-verified', 'state list 0x80B9BE8; its chip check (0x80B9D84) is not modelled'),
    slide: v([40, 28, 22, 18, 15, 12], 'rom-verified', 'table 0x80B9F70: frames a roll takes (speeds 0x80B9F38 / 0x80B9F54)'),
    damage: v([15, 30, 60, 100, 150, 200], 'rom-verified', 'table 0x80BA090 (with 30 in the high half)'),
    step: v([23, 19, 15, 11, 6, 6], 'rom-verified', 'records 0x80D2768 +2: frames the ball takes a panel'),
    ball: v('attack 9 0x80B9FD4: 50 frames, animation 1 (counter window 20), 21 frames, then t3 0x2E on its panel (0x80D2B08 → 0x80D2788: sprite 0x10/0x12, sound 0xC0; RNG & 1 up or down) moving a panel diagonally each step toward MegaMan\'s side, turning off the top / bottom rows and his back wall (0x80D29BC, sound 0xCC), its region re-armed on each new panel, until it leaves the field (effect 0x15); animation 2, 60 frames', 'rom-verified', ''),
  },
  MagTect: { // t1 0x26 0x80BEB68 (sprite 4/9, palette = version; elec)
    decision: v('decision 0x80BEC5C: its count at 8 and no other MagTect in state 9 (0x80B6568 ids 0x31–0x36) → 0x80BED04: the free panel of its area nearest MegaMan in his row (0x80BED2C) → attack 9 and the count to 0; else 0x80BEC92: up or down (+0x60 flipped each try, twice; 0x80BECDA) → state 8, an 8-frame slide (0x54000 px a frame, slowing 0x7B74), the count + 1–2; none free → 60 frames, count + 1. After a slide, Blind / Confused wait 50 + the table, else none', 'rom-verified', 'state list 0x80BEC00'),
    dazedWait: v([30, 26, 22, 18, 14, 10], 'rom-verified', 'table 0x80BEE64'),
    damage: v([30, 50, 80, 120, 160, 200], 'rom-verified', 'table 0x80BEFE4 (with 30 in the high half)'),
    zap: v('attack 9 0x80BEE6A: effects 0x14 at the target / 0x13 where it was over 3 frames, animation 1, sound 0xF8; 30 frames, every 4 a 0-damage t3 0x3 record 0x0405FF08 (region 8, the row ahead; read here as a pull one panel toward it); animation 2, counter window 10; 4 frames on a hit on the panel ahead for 8 frames (record 0x04050301), sound 0xB8; 20 frames, then home (0x14 / 0x13, 3 + 3) and 30 frames. Every frame of the attack a 2-frame t3 0x3 record 0x23000301 on its target panel (not modelled)', 'rom-verified', 'the pull is our reading of the 0-damage region-8 hits'),
  },
  Boomer: { // t1 0x18 0x80BA7F4 (sprite 4/7, palette = version)
    decision: v('decision 0x80BA984: versions above the first with only Boomers left (0x80B6568 ids 0x25–0x2A against the enemy count) → mode 4 (0x80BA9C2): in MegaMan\'s row throw, else slide toward it with the faster table; otherwise 0x80BA9FC: guard flag 1 on and a slide by +7 (blocked: after 120 frames turn round in the middle row, else throw); after a slide in the top or bottom row (not Blind / Confused, not mode 4) it throws (0x80BAA78: animation 1, 19 frames, +7 flipped)', 'rom-verified', 'state list 0x80BA8B4; its chip check (0x80BAAB8) is not modelled'),
    slide: v([60, 48, 40, 34, 30, 24, 24, 24, 17, 13, 11, 9], 'rom-verified', 'table 0x80BABCC (mode 4 the second six; speeds 0x80BAB98)'),
    damage: v([15, 30, 60, 100, 150, 200], 'rom-verified', 'table 0x80BACD0 (with 30 in the high half)'),
    back: v([120, 100, 90, 80, 70, 60, 60, 54, 48, 42, 36, 30], 'rom-verified', 'table 0x80BACDC: the longest it waits for the boomerang'),
    after: v([20, 10, 0, 0, 0, 0], 'rom-verified', 'table 0x80BAD68 (0: straight on)'),
    speed: v([4, 4.5, 5, 6, 7, 8], 'rom-verified', 'records 0x80D31EC +4 (px a frame along)'),
    across: v([2.4, 2.7, 3, 3.6, 4.2, 4.8], 'rom-verified', 'records 0x80D31EC +8 (px a frame across)'),
    boomerang: v('attack 9 0x80BAC48: guard off, t3 0x32 from the panel ahead 16 px up (0x80D3430 → 0x80D3234: sprite 0x10/0x14, palette = version, sound 0xAB): along the row to MegaMan\'s back column (0x80D340C), across toward the other edge row (up from the bottom, else down) to 4 / 52 px, then back along that row until off the field; mode 4: straight on; it hits on each new panel (region 1 re-armed when its panel changes); counter window 16; animation 2 until it is gone or the back wait runs out; animation 3, guard on after 2', 'rom-verified', ''),
  },
  Shrimpy: { // t1 0x16 0x80BA0AC (sprite 4/6, palette = version; aqua)
    decision: v('decision 0x80BA1B4: no bubble out (+0x60) and RNG & 7 below the odds for its version and count → attack 9 and the count to 0 (0x80BA294); else 0x80BA21E: a slide up or down (+7; blocked → the other way and 16 frames), the count + 1 (Blind / Confused: RNG & 1 with no bubble out)', 'rom-verified', 'state list 0x80BA158'),
    odds: v([0, 0, 0, 2, 4, 6, 7, 8, 8, 0, 1, 2, 3, 4, 5, 6, 7, 8, 0, 1, 2, 3, 4, 5, 6, 7, 8, 0, 1, 2, 3, 4, 5, 6, 7, 8, 0, 1, 2, 3, 4, 5, 6, 7, 8, 0, 1, 2, 3, 4, 5, 6, 7, 8], 'rom-verified', 'table 0x80BA1E8 (9 a version, by count)'),
    slide: v([30, 24, 20, 17, 15, 15], 'rom-verified', 'table 0x80BA344: frames a slide takes (speeds 0x80BA328)'),
    damage: v([30, 60, 90, 120, 150, 200], 'rom-verified', 'table 0x80BA3E8 (with 30 in the high half)'),
    speed: v([2, 2.5, 3.33, 4, 5, 5], 'rom-verified', 'table 0x80D2BFC (0x20000 … 0x50000 px a frame)'),
    bounce: v([20, 16, 12, 10, 8, 8], 'rom-verified', 'table 0x80D2C18: frames a bounce'),
    gravity: v([0.375, 0.469, 0.625, 0.75, 0.938, 0.938], 'rom-verified', 'table 0x80D2D3C (0x6000 … 0xF000), from 3.5 px a frame up each bounce'),
    splash: v([[[1, 0]], [[1, 1], [1, -1]], [[0, 1], [0, -1]]], 'rom-verified', 'lists 0x80D2CB8 / 0x80D2CBB / 0x80D2CC0 by version / 2 (0x80D2D78)'),
    shot: v('attack 9 0x80BA390: animation 1, the bubble t3 0x2F from the panel ahead (0x80D2D58 → 0x80D2B28: sprite 0x10/0x0B, sound 0xC9; animation 0 to its end, then bouncing (animation 1) at its speed; at each bounce\'s end a panel without flag 0x10 pops it (0x80D2DC4), sound 0xCA; hitting a character: sound 0x9F, animation 2, effect 0x25 and the splash), counter window 10; 12 frames', 'rom-verified', ''),
  },
  Spikey: { // t1 0x17 0x80BA404 (sprite 4/5, palette = version; fire)
    decision: v('set-up: a limit of 4–7 (0x80BA5BC: RNG & 3 + 4). Decision 0x80BA500: moves below the limit → 0x80BA516: the warp (state 8 0x80BA638: effect 0x14 at the target, 3 frames, 0x13 where it was, animation 2, 3 frames, then a wait from one of three lists by RNG % 3) to a free panel of its area (0x80B552A; flag 0x4000: none), the count + 1 (Blind / Confused: RNG & 1); at the limit → 0x80BA562: a free panel of its area in MegaMan\'s row (0x80BA5D4; Blind / Confused: any, 0x80B56A4); in his row → attack 9, else a move', 'rom-verified', 'state list 0x80BA4A4'),
    waits: v([[60, 50, 45, 40, 30, 22], [50, 40, 30, 25, 24, 16], [30, 30, 20, 16, 12, 10]], 'rom-verified', 'lists 0x80BA728 / 0x80BA72E / 0x80BA734 (0x80BA71C)'),
    damage: v([30, 60, 90, 120, 150, 200], 'rom-verified', 'table 0x80BA7EC (with 30 in the high half)'),
    speed: v([2, 2.8, 3.6, 4.4, 5.2, 6], 'rom-verified', 'table 0x80D2E94 (0x20000 … 0x60000 px a frame)'),
    splash: v([[[1, 0]], [[1, 1], [1, -1]], [[0, 1], [0, -1]]], 'rom-verified', 'lists 0x80D2F4C / 0x80D2F4F / 0x80D2F54 by version / 2, along its direction'),
    breath: v('attack 9 0x80BA74E: the warp to the target with animation 1; 3 frames; 99 frames: at 60 left the fireball t3 0x30 from the panel ahead 23 px up (0x80D2F70, region 1, sound 0xC4) and counter window 10; at the end animation 2 and a new limit. The fireball hitting a character: effect 0x2A, the splash (0x80D2F8E: t3 0x3 record 0x0405FF01 for 22 frames on each listed panel), sound 0xBC', 'rom-verified', ''),
  },
  Gaia: { // t1 0x1B 0x80BB158 (sprite 4/4, palette = version)
    decision: v('decision 0x80BB27C: its count below 4 → attack 7 (0x80BB3E0: count + 1, animation 1, guard flag 1, the version\'s frames); else no other Gaia attacking (0x80B6568 ids 0x13–0x18 in state 8) → its chip check (0x80BB35C, not modelled) or attack 8 and the count to 0', 'rom-verified', 'state list 0x80BB1EC'),
    guard: v([50, 50, 40, 40, 30, 30], 'rom-verified', 'table 0x80BB424'),
    damage: v([20, 40, 70, 100, 150, 200], 'rom-verified', 'table 0x80BB594 (with 50 in the high half, 0x80BB588)'),
    cracks: v([0, 1, 2, 2, 3, 3], 'rom-verified', 'table 0x80BB610'),
    slam: v('attack 8 0x80BB42A: 30 frames switching animations 0 / 1 with the guard off; 30 frames (counter window 14 at 8 left); animation 2, sound 0x123, 90 frames: 6 in, t3 0x7C (0x80DCD3A, record 0x1505FF01, region 1) on the panel ahead for the rest; if that panel has flag 0x10, a 40-frame shake, the cracks (0x80BB5BE: shuffled panels of MegaMan\'s area, 0x8009AEC) and sound 0xA2; 30 frames on, two rocks t3 0x1D (0x80D06BE; Blind / Confused 0x80D0740) on shuffled panels of his area but his own (sprite 0x10/0x0E, from 160 px, speeding up 0x1000 a frame, hitting below 30 px; debris and sound 0xA3); the EX and higher versions, from 90 to 50 left, t3 0x3 (0x80CD7E2, region 0x84, status 0x43: held); then animation 3', 'rom-verified', 'region 0x84 read as MegaMan wherever he stands'),
  },
  VolGear: { // t1 8 0x80B6208 (sprite 4/2, palette = version; fire)
    decision: v('decision 0x80B62FC: none of its family attacking (states 9 / 10, 0x80B6568 ids 7–0xC) and MegaMan in its row or its count at 8 → its chip check (0x80B63AA: an encounter\'s chip after 300 frames, not modelled), else attack 9 (base versions) or 0xA (EX versions, 0x80B6410) and the count to 0; else count + 1–2 and state 8 (0x80B65A8): the wait, then a move in its column (0x80B642C: two picks, the one in MegaMan\'s row if either; Blind / Confused: any, 0x80B649E): animation 1 for 6, effect 0x15 8 px up, animation 2 for 5, the after wait', 'rom-verified', 'state list 0x80B629C'),
    wait: v([15, 15, 12, 12, 8, 8], 'rom-verified', 'table 0x80B65E4'),
    after: v([20, 20, 16, 16, 12, 12], 'rom-verified', 'table 0x80B66C8'),
    damage: v([20, 50, 100, 150, 200, 250], 'rom-verified', 'table 0x80B68A4 (with 30 in the high half, 0x80B6898)'),
    tower: v({ life: 80, next: [24, 22, 20] }, 'rom-verified', 'attack 9 0x80B67F8: animation 3 then 4, 20 frames, then (not while Blind / Confused) t3 0x1A from the panel ahead (0x80D02DA → 0x80D014E, records 0x80D013C by version / 2: sprite 0x10/0x0A, 80 frames, the next tower a panel on and a row toward MegaMan\'s row at 56 / 58 / 60 left), counter window 20, region 1, sound 0x9D; it stops at a panel without flag 0x10; 30 frames, then animation 5 and 20. Attack 0xA 0x80B66E2: 20 frames, then 3 panels (0x80B64FC: MegaMan\'s and two shuffled others of his area; Blind / Confused: three shuffled) marked every other 4 for 40 frames; t3 0x19 on each (0x80D00B8 → 0x80CFF80: 3 frames, 60 burning with region 1), sound 0x9D; 10 frames, animation 5, 20'),
  },
  // ---- BN5 virus families (src/battle/viruses5.mjs) ----
  Bladia: { // AI 30, attack list 0x810E998 (sprite 4/30: 0 idle, 1 guarding, 2 raising, 3 slamming)
    decision: v('state 0 (0x810E9EC) → attack 7 (0x810E714) for the watch: MegaMan in its row with his attacking flag (0x400000) → 10 frames, then animation 1 and guard (flag 1) for 60 frames; at the watch\'s end state 4 (0x810EA1A) → attack 9 and state 8 (0x810EA82) → attack 8 (0x810E890): effect 0x12, collision off and hidden 43 frames, effect 0x13 at the target 3 before, there, the wait (table 0x810EAAC) to a random free panel of its back column (0x810EAB2)', 'rom-verified', 'decision 0x810E9C8'),
    watch: v([150, 140, 130, 120, 115, 110], 'rom-verified', 'table 0x810EA14'),
    raise: v([25, 22, 19, 16, 13, 10], 'rom-verified', 'table 0x810EA64'),
    mark: v([40, 38, 36, 34, 32, 30], 'rom-verified', 'table 0x810EA6A'),
    after: v([80, 70, 60, 50, 45, 40], 'rom-verified', 'table 0x810EA70 (after the slam); the move\'s wait is table 0x810EAAC [90, 80, 70, 60, 55, 50]'),
    damage: v([50, 80, 120, 160, 200, 250], 'rom-verified', 'table 0x810EA76'),
    slam: v('attack 9 0x810E788: animation 2 for the raise; MegaMan\'s panel; the mark (region 4 there, every other 4; counter window 20 at 12 left; animation 3 and sound 0x10B at 7 left); a 30-frame shake, its 3 panels cracked (sub_80C8A60), effect 0x60 8 px up, t3 0x3 record 0x4505FF04 (region 4), sound 0xE5; the after wait', 'rom-verified', ''),
  },
  TinHawk: { // AI 29, attack list 0x810E26C (sprite 4/29: 0 perched, 1 flying, 2 diving)
    decision: v('state 4 (0x810E348): MegaMan in its row → state 8 (0x810E3AA), attack 9; else the move (0x810DD74: effect 0x13 at the target 56 px up, 0x12 where it was, 3 frames; then 40 px up with no collision) to a panel of its area (0x810E43C, filter 0x810E60C: at an edge column, the panels of its edge columns off its row, else in it; elsewhere above / below plus its back column), then the wait (doubled while Blind / Confused)', 'rom-verified', 'decision 0x810E2EC; the start count (+0x22, tables 0x810E330 / 0x810E33C) is not used here'),
    wait: v([60, 50, 40, 30, 25, 20], 'rom-verified', 'table 0x810E3A4'),
    speed: v([13.33, 14.82, 16, 18.18, 19.05, 20], 'rom-verified', 'table 0x810E40C (0xD5555 … 0x140000 px a frame; halved while Blind / Confused)'),
    damage: v([30, 50, 70, 90, 120, 150], 'rom-verified', 'table 0x810E42A'),
    dives: v([2, 2, 3, 3, 3, 3], 'rom-verified', 'table 0x810E430'),
    mark: v([40, 35, 32, 29, 27, 25], 'rom-verified', 'table 0x810E436: frames marking before a dive'),
    dive: v('attack 9 0x810DE86: target the panel in front of MegaMan from its side (his x + 1); panels to go = the gap (0 → a drop in place, 40 / speed frames; else (gap × 40 + 4) / speed frames, coming down from 40 px); mark from his panel back toward it gap-class + 2 panels outside its area (every other 4); sound 0x128, animation 2, the dive; at the end counter window 15 and collision on (its collision panel 21 px ahead: his panel), effect 0x62 and a 10-frame shake; 35 frames; the next dive from the first free panel of its area in his row from column 5 − dives done (0x810E5A4), with the high move; then home (0x810E1CA), 3 + 60 frames', 'rom-verified', 'the 0-damage hits on objects in its path (0x810E0B4, record 0x06050A01) are not modelled'),
  },
  BigBrute: { // AI 28, attack list 0x810D974 (sprite 4/28: 0 idle, 1 hopping, 2 blowing)
    decision: v('state 0 (0x810D9BC): its count at 5 or more and not Blind / Confused → count 0 and attack 9; else the generic move (0x810DA60: effects 0x13 / 0x12, 3 frames each; the wait doubled while Blind / Confused) to a free panel of its back two columns (0x810DAB6, 0x800B5E6), off MegaMan\'s row when it can, and the count up 1–2 (RNG & 1). State 4 (0x810DA48): a failed move → 60 frames', 'rom-verified', 'decision 0x810D99C; the flames hit with no element (its BN5 element; t3 0x61\'s hit flags are not traced)'),
    wait: v([30, 24, 20, 18, 14, 12], 'rom-verified', 'table 0x810DAB0: after a move; in attack 9, the marking time'),
    damage: v([30, 60, 90, 130, 170, 200], 'rom-verified', 'table 0x810DA30'),
    life: v([35, 38, 41, 44, 47, 50], 'rom-verified', 'table 0x810DA42: frames the flames stay'),
    blow: v('attack 9 0x810D878: the generic move to a free panel of its front two columns in MegaMan\'s row (0x810DB7E → 0x810DBD0), else its back column in his row, else a panel along his row (0x810DC4E); marking the cross (region list 0x80162C8) centred two ahead every other 4 frames for the wait (counter window 20 at 5 left); t3 0x61 on each panel (0x80D2266, 0x80D217C: sprite 0x10/0x03, region 1, hits once) staying life frames, sound 0xF7, animation 2; life + 25 frames, animation 0, 25 frames', 'rom-verified', ''),
  },
  Appley: { // AI 27, attack list 0x810D35C (sprite 4/27: 0 idle, 1 hopping, 4 readying, 5 holding, 6 after, 7 throwing; wood)
    decision: v('state 0 (0x810D490): 3–5 moves (RNG % 3 + 3). State 4 (0x810D4A4): none left → attack 9 and state 0; else one fewer and a rest (table 0x810D52A by version: the short one after an even count, the long one when the count & 3 is 3, else RNG & 1), then state 8 (0x810D536): the generic move (animation 1 for 8 frames, effects 0x15 / 0x14, animation 0 for 3) to a free panel of the 4 round it (0x810D568: next to another virus when it can, 0x810D648; else not its back column, 0x810D6B0)', 'rom-verified', 'decision 0x810D46A; what its delete hook (0x810D384 → 0x80EAD20) leaves behind is not modelled'),
    rest: v([40, 6, 32, 5, 24, 4, 18, 4, 14, 3, 10, 3], 'rom-verified', 'table 0x810D52A (long, short a version)'),
    damage: v([30, 60, 90, 120, 160, 200], 'rom-verified', 'table 0x810D518'),
    count: v([4, 4, 3, 3, 2, 2], 'rom-verified', 'table 0x810D51E: the apple\'s time in thirds'),
    after: v([40, 35, 30, 25, 25, 20], 'rom-verified', 'table 0x810D524'),
    apple: v('attack 9 0x810D294: animation 4 to its end, then 5 and 30 frames (counter window 20 at 5 left); animation 7 and after + 12 frames, the apple 8 in: t3 0xAC (0x80DBA0C, sprite 0x10/0x39) from 16 px ahead covering 104 px in count × 3 frames (sound 0x126), region 1; a hit ends it; else at its end effect 0x14 and, on a standable panel, effect 6 and grass (panel type 6, sound 0x11B); then animation 6 to its end', 'rom-verified', ''),
  },
  WuNote: { // AI 26, attack list 0x810CFDC (sprite 4/26: 0 idle, 1–2 raising, 3 vanishing, 4–5 statue, 6 ready, 7 striking, 9 back; wood)
    decision: v('state 0: 40 frames; state 4 → attack 8 (0x810CC90: animation 1, then 2 for 20 frames; 10 before the end a statue t3 0x84 for each row without one, 0x810CD0A); state 8: 7 frames; state 0xC → attack 9 (not while Blind / Confused); state 0x10: the wait; state 0x14 → attack 10, the generic move (effects 0x14 / 0x15, 3 frames each) to a random free panel of its area in MegaMan\'s row (0x810D12A), 5 frames, state 4', 'rom-verified', 'decision 0x810D028'),
    damage: v([20, 50, 80, 120, 160, 200], 'rom-verified', 'table 0x810D0C4'),
    wait: v([193, 163, 143, 123, 103, 83], 'rom-verified', 'table 0x810D0E8'),
    statue: v('t3 0x84 (0x80D6BA8: its own sprite 4/0x1A, animation 4 then 5, palette = version, HP 1, sound 0x11B) on the first panel from WuNote in the row that is not its area (0x810CD32 → 0x800B6C6, filter 0x810CFC4), if free (0x10 / 0xF880080), else the panel behind; while WuNote stands in for it, it is off the field; when WuNote is deleted they go (hook 0x810D008)', 'rom-verified', ''),
    strike: v('attack 9 0x810CD88: animation 3 to its end; the statue in MegaMan\'s row (none → row 2\'s, else one at random; none at all → out); WuNote takes its place (a t1 0x16 stays at home), animation 6; 40 frames marking region 2 ahead (every other 4; counter window 20 at 5 left); animation 7, a hit on the panel ahead lasting 40 frames (0x810CFA0: t3 0x3 record 0x04050401), sound 0x125; 8 frames on, a hit on the next panel lasting 31; at 6 left animation 6; then animation 9, home, the statue back', 'rom-verified', 'the strike\'s t1 0x5 visual is not drawn'),
  },
  Cactikil: { // AI 25, attack list 0x810C9E8 (sprite 4/25: 0 idle, 1 crouching, 2 jumping, 3 dropping, 4 spinning; wood)
    decision: v('state 0 (0x810CAE0): its start count, then state 4 (0x810CAF4): a wait by version and RNG & 1 (table 0x810CB1C), state 8 (0x810CB28): attack 7 with its speed and gravity (halved while Blind / Confused)', 'rom-verified', 'decision 0x810CABC'),
    wait: v([130, 180, 110, 160, 90, 140, 70, 120, 50, 110, 30, 100], 'rom-verified', 'table 0x810CB1C (two a version)'),
    speed: v([2, 2.3, 2.6, 2.9, 3.2, 3.5], 'rom-verified', 'table 0x810CB6C (0x20000 … 0x38000 px a frame)'),
    gravity: v([-0.375, -0.5, -0.625, -0.75, -0.875, -1], 'rom-verified', 'table 0x810CB88 (0xFFFFA000 … 0xFFFF0000)'),
    hop: v('attack 7 0x810C784: animation 1, counter window 20, 20 frames; sound 0xF5, animation 2; a 6-frame lead-in (at 4: 32 px on, 12 px up, animation 4); then hops of 40 / speed − 1 frames (math_getThrowSpeeds for the arc), sound 0xF6 at each landing; a landing panel must be standable and free of objects (0x10 / 0x3800000), else effect 0x14, home, collision off, 160 px up, 20 frames, then a fall (0x12000 more each frame) to 16 px, collision on, 20 frames', 'rom-verified', 'its body hits with its damage once a panel; the lead-in is drawn as one panel in 6 frames'),
  },
  Eleogre: { // AI 24, attack list 0x810C4B0 (sprite 4/24: 0 idle, 1 charging, 2 striking; elec)
    decision: v('state 0 (0x810C500): 90 frames. State 4 (0x810C512): 3 steps taken → state 8; else a step (0x810C616: flag 0x4000 → none; RNG % 3 = 0 → along the row, forward and turning at the ends; else / blocked → a free panel above or below, region 5 via 0x8012C26) and state 0xC (0x810C5EC: 60 frames every third, unless the steps are done; else 1). State 8 (0x810C580): no other Eleogre attacking (0x8104A34 ids 0x8B–0x90; Blind / Confused: also RNG & 1) → attack 8', 'rom-verified', 'decision 0x810C4D8'),
    slide: v([30, 25, 20, 16, 13, 10], 'rom-verified', 'table 0x810C57A: frames a step takes'),
    damage: v([30, 60, 100, 140, 190, 230], 'rom-verified', 'table 0x810C5E0'),
    charge: v([40, 36, 34, 32, 30, 28], 'rom-verified', 'table 0x810C5E6'),
    bolt: v('attack 8 0x810C1C8: MegaMan\'s column; animation 1 for the charge, marking the column\'s 3 panels every other 4 frames (counter window 20 at 15 left); then the column\'s rows 1, 3, 2 in the field (0x810C2D2): sound 0xBA, animation 2, t3 0x6F (0x80D3BD4, sprite 0x10/0x3E) type 0 on the top and bottom rows, type 1 on the middle (only when the top and bottom were there), 100 frames each (0x64), off for 30 frames after each hit; none → 60 frames; 30 + 70 frames, animation 0, 90 frames', 'rom-verified', 'every row of the column is taken as in the field'),
  },
  Flashy: { // AI 23, attack list 0x810BF64 (sprite 4/23: 0 idle, 1 flashing; elec)
    decision: v('state 0 (0x810BFAC): 70 frames, 9 moves. State 4 (0x810C018): a move left → the generic move (effects 0x14 / 0x15, 3 frames each) to a random panel of its area (0x8012A29), then the next wait of its list (doubled while Blind / Confused; flag 0x4000: 60 frames); none left and no other Flashy attacking (0x8104A34 ids 0x85–0x8A) → attack 9 and state 0', 'rom-verified', 'decision 0x810BF8C'),
    waits: v([[50, 30, 20, 15, 8, 4, 2, 2, 2], [40, 25, 12, 8, 4, 2, 2, 2, 2], [30, 15, 8, 4, 2, 2, 2, 2, 2]], 'rom-verified', 'lists 0x810BFFA / 0x810C003 / 0x810C00C by version pair (0x810BFDC)'),
    damage: v([30, 60, 90, 120, 160, 200], 'rom-verified', 'table 0x810C0C0'),
    hold: v([60, 60, 30, 30, 30, 30], 'rom-verified', 'table 0x810C0C6'),
    hold2: v([0, 0, 30, 30, 30, 30], 'rom-verified', 'table 0x810C0CC: 0 → no second flash'),
    flash: v('attack 9 0x810BC60: to the panel in front of MegaMan (0x810BE64; taken → above / below him, region 5, else 0x810BECA / 0x8012DAC, else its own), effects 0x15 / 0x14 over 3 frames; 30 frames marking region 9 (every other 4 frames, 0x8104A64; counter window 20 at 5 left); animation 1, palette 0, t3 0x6F type 2 on region 10 (0x810BEF0 → 0x80D3BD4: sprite 0x10/0x3E, the hold\'s frames jittering ±15 / ±8 px every 2, status 0x10 paralysis), sound 0xBA; the hold; then if hold2: 30 frames marking region 11, animation 1 and region 12 (the diagonals) for hold2; then home (0x810BDE8: 20 frames, 60 while Blind / Confused)', 'rom-verified', 'hits once a panel per flash'),
  },
  Marina: { // AI 22, attack list 0x810B8BC (sprite 4/22; aqua)
    decision: v('state 0 (0x810B970): a vertical direction (down from the top row, up from the bottom, else random) and a random horizontal one, 40 frames. State 4 (0x810B9A8): the first time, a count of 2–4 (RNG % 3 + 2, not the last count; 1 → 4); every third round one more and a sideways slide first (0x810BB16); then vertical slides (0x810BADA, turning when blocked; blocked → 90 frames), one per count; at 0 state 0xC (10 frames) and state 8 (0x810BA68): not while Blind / Confused → attack 9', 'rom-verified', 'decision 0x810B948'),
    slide: v([35, 33, 29, 26, 23, 20], 'rom-verified', 'table 0x810BA50: frames a slide takes (doubled while Blind / Confused)'),
    damage: v([30, 50, 80, 120, 160, 200], 'rom-verified', 'table 0x810BAC8'),
    after: v([30, 24, 18, 14, 12, 10], 'rom-verified', 'table 0x810BACE'),
    mine: v({ step: 50, type: [7, 8, 9, 9, 10, 10], shot: [4, 4, 5.5, 7] }, 'rom-verified', 'attack 9 0x810B828: 10 frames (counter window 20); fewer than 3 mines for the family (0x8104A34 on +0x64, ids 0x7F–0x84) and the panel ahead free of objects → t3 0x8F (0x80D86BA → 0x80D8484: sprite 0x10/0x41, HP 1, sound 0x123) and the wait, else 30 frames. The mine: 15 frames (animation 3, then 0 at 5 left), then a panel diagonally every 50 frames (0x810BAD4), up or down by its row (down from the top, up from the bottom, else RNG & 2), turning back off the top and bottom rows; at a bad panel it ends. On a hit (0xF800000): sound 0x124, animation 1, 20 frames, then t3 0xB record 7–10 by version (0x80D86B4; 0x80C5DCC: sprite 0x10/0x41 animation 2, forward at 0x40000 / 0x58000 / 0x70000 px a frame, 8 panels). Shot: gone'),
  },
  Whirly: { // AI 21, attack list 0x810B4D8 (sprite 4/21: 0 idle, 1 sinking, 2 rising; whirlpool form sprite 0x10/0x08)
    decision: v('entry 1 (0x810B500): a random vertical and horizontal direction; hook 0x810B5AC counts frames (+0x20). State 0 (0x810B550): the count at the version\'s interval → attack 9 (0x810B6AA; its chip 0x810B6F0 not modelled); else a one-panel slide (0x810B652), vertical after a horizontal one and back (0x810B5CE / 0x810B610: 10 in 16 the other way, and the other way when blocked; table 0x810B698)', 'rom-verified', 'decision 0x810B534'),
    every: v([240, 220, 200, 180, 160, 160], 'rom-verified', 'table 0x810B5A0'),
    slide: v([60, 56, 52, 48, 46, 46], 'rom-verified', 'table 0x810B6A4: frames a slide takes'),
    step: v([18, 15, 13, 11, 9, 8], 'rom-verified', 'table 0x810B6E4: frames a panel in the whirl (doubled while Blind / Confused)'),
    whirl: v('attack 9 0x810B084: counter window 20, 20 frames (animation 1 at 7 left); at 3 left a start (0x810B1B8: the first column from the back not in its area, plus one, in the top or bottom row, free and not another Whirly\'s target; both → RNG & 1; none → its own panel), effect 0x15 there, then 0x14, the whirlpool form (0x810B462), sound 0xF4; 10 frames; then panel by panel (6 frames on a turn): forward while short of MegaMan\'s column and the panel ahead is clear, then across (up from the bottom row, else down), then back when blocked (0x810B2DC, table 0x810B4D0); a panel must be outside its area, free of objects (0x03800000) and not another Whirly\'s target (0x810B418); at a bad panel it warps home (0x810B376, effects 0x15 / 0x14) and rises (animation 2)', 'rom-verified', 'its body hits with its damage (aqua) once a panel; the scan side of 0x800B690 (from the back) is our reading'),
  },
  Draggin: { // AI 20, attack list 0x810ADF0 (sprite 4/20: 0 idle, 1 inhaling, 2 breathing; fire)
    decision: v('state 0 (0x810AE3C): its chip (0x810AEEA: chip 0x6D at half HP, others after 300 frames; an encounter\'s chip, not modelled), then 3 on the counter. State 4 (0x810AE58): the counter down to 0 and no other Draggin attacking (0x8104A34 ids 0x73–0x78, +0x60) → state 8, attack 9 and back to state 0; else (the counter set to 1 when blocked) the generic move (0x810AEC6: effects 0x14 / 0x15, 3 frames each) to a random panel of its area (0x810AF30: 0x8012FC4; Blind / Confused: 0x800B54C), then the wait', 'rom-verified', 'decision 0x810AE18'),
    wait: v([20, 17, 14, 11, 8, 6], 'rom-verified', 'table 0x810AE90'),
    damage: v([30, 60, 100, 140, 180, 220], 'rom-verified', 'table 0x810AEC0'),
    breath: v('attack 9 0x810ABF8: animation 1, 20 frames; target MegaMan\'s panel (Blind / Confused: a random panel of his area, sub_8015C94) and the first free panel of region 10 round it (0x810AD40: above, below, then the two along the row, facing its way); none → 60 frames. 30 frames marking the side panel (object_highlightPanel, every other 4 frames) and his panel from 20 left (counter window 20 at 5 left); animation 2, a flame on the side panel (0x810AD30 → t3 0x87 0x80D7188: sprite 0x10/0x40, 60 frames, region 1, hits once; sound 0xF7); 10 frames marking his panel, a flame there; 45 frames', 'rom-verified', 'the flame\'s rise / burn / fall split over its 60 frames is our drawing'),
  },
  Skarab: { // AI 18, attack list 0x810A1C8 (sprite 4/18: 0 idle, 1 sinking, 2 rising, 3 throwing, 4 falling apart, 5 rebuilding)
    decision: v('hook 0x810A200 (attack list entry 2 / the per-frame check): HP down 10 or more since the last frame → +0x68 (fall apart); +0x64 counts frames while no bone is out (from 120, 0x810A1F4). State 4 (0x810A282): fallen apart → attack 9; +0x64 at the version\'s count, no chip to use (0x810A368: an encounter\'s chip after 300 frames, not modelled) and no bone → attack 10; else the generic move (0x8104CC0: animations 1 / 2 for 13 frames each, effects 0x15 / 0x14) to a random free panel of the 4 round it (0x810A39C), then the wait', 'rom-verified', 'decision 0x810A24E'),
    every: v([120, 120, 90, 90, 60, 60], 'rom-verified', 'table 0x810A34A'),
    wait: v([60, 50, 40, 35, 30, 25], 'rom-verified', 'tables 0x810A33E / 0x810A344 (the same; one picked by RNG & 1)'),
    damage: v([40, 70, 90, 120, 160, 200], 'rom-verified', 'table 0x810A350'),
    bone: v({ step: [50, 40, 40, 40, 30, 30], pause: [20, 15, 15, 15, 10, 10] }, 'rom-verified', 'attack 10 0x810A13A: animation 3, counter window 20, 40 frames; 8 in, t3 0xC1 (0x80DEE6E → 0x80DECF4, sprite 0x10/0x50, palette = version) on the panel ahead, sound 0xB7. It waits pause frames (0x810A35C), then moves one panel toward the first panel holding MegaMan (0x80DEF5E, flag 0x08000000), the axis with the larger gap first, in step frames (0x810A356); a hit (its body, Skarab\'s damage) destroys it (effect 0x14); it goes when Skarab\'s token is cleared. Its byte from 0x810A362 (10 … 100) and the 0-damage hits it leaves on its panels (record 0x4305FF01) are not traced. Attack 9 0x810A0E8: animation 4, collision off, 180 frames (animation 5 at 17 left)'),
  },
  Batty: { // AI 17, attack list 0x8109D88 (sprite 4/17: 0 idle, 1 holding, 2 crying, 3 readying, 4 after)
    decision: v('state 4 (0x8109E28): on landing (its collision back) once: panels in its row (0x8109F6E) and MegaMan in it → attack 8 and state 8 (then a flight, 0x8109EEA); else its timer (0x8109F22: table 0x8109F48 by RNG & 1, version, and 12 more on the ground) runs out → attack 7, a flight up or down (0x8109EFA)', 'rom-verified', 'decision 0x8109DEE; the start timer (AIData +0x88) is not read here: 1 frame'),
    fly: v([20, 18, 16, 14, 12, 10], 'rom-verified', 'table 0x8109F1C: frames to rise 40 px (0x280000) or come down; no collision from 10 px up (attack 7 0x8109BFC), then 10 frames'),
    after: v([80, 70, 60, 50, 45, 40], 'rom-verified', 'table 0x8109ED8: half with animation 4, half with 0'),
    damage: v([20, 50, 80, 120, 160, 200], 'rom-verified', 'table 0x8109EDE'),
    wave: v({ wait: [20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 10, 10, 70, 70, 70, 70, 70, 70, 70, 70, 70, 70, 70, 70], speed: [3, 3.4, 3.8, 4.2, 4.5, 4.8] }, 'rom-verified', 'wait: table 0x8109F48 (in the air 20, the last version 10; on the ground 70). Attack 8 0x8109CB0: animation 3, then 1; 20 frames (counter window 20 at 15 left; Blind / Confused: half speed); animation 2; at its end animation 4 and the wave t3 0x6A from the panel ahead 16 px up (0x80D3464, speed table 0x8109EC0 0x30000 … 0x4CCCD px a frame, sound 0xF2; the first version no status, the others RNG & 1: record 0x1000 status 0x10 paralysis or 0x2001 status 0x20 confusion); hitting a character it slows to a quarter for 8 frames, then effect 0x56 and t3 0x3 record 0x0405FF10 (region 0x10: the 8 panels round it) with the same status, sound 0xF3'),
  },
  Drixol: { // AI 16, attack list 0x8109978 (sprite 4/16: 0 idle, 1 revving, 2 drilling, 3 diving)
    decision: v('state 4 (0x81099E2): MegaMan in its row → attack 9; else a slide up / down (direction +0x60, flipped after every try; blocked → none) and state 8 (0x8109ABA): the wait (attack 7), cut short when MegaMan is in its row (0x8109AEA)', 'rom-verified', 'decision 0x81099AA'),
    speed: v([2, 2, 2.5, 2.5, 3, 4], 'rom-verified', 'table 0x8109A58 (0x20000 … 0x40000 px a frame)'),
    drill: v([2, 2.4, 2.6, 3, 3.2, 3.5], 'rom-verified', 'table 0x8109A74 (0x20000 … 0x38000 px a frame), across and down'),
    wait: v([90, 80, 75, 70, 65, 60], 'rom-verified', 'table 0x8109AE4'),
    attack: v('attack 9 0x8109634: animation 1, 30 frames (counter window 20 at 10 left), then animation 2, body collision 0x39 with its damage, sound 0xF0, along the row until off the field (stops when its panel holds an object, 0x8109716, our reading of flag 0x04000000); animation 3, 45 frames — 5 in it picks MegaMan\'s column (0x810980C, an availability mask we do not model), effects 0x80E95A6 at the column top — then 16 px in, sound 0xF1 and down the column until row 4; then 30 frames off the field (effect 0x15 at home at 3), home, 30 more', 'rom-verified', 'the 0-damage hits at the panel ahead (0x8109744, record 0x06050A01) are not modelled'),
  },
  CanGard: { // AI 14, attack list 0x8108F18 (sprite 4/14: 0 closed, 1 closing, 2 opening, 3 firing)
    decision: v('state 4 → attack 7 (0x8108D2C): MegaMan in its row → open if guarded (animation 2, flag 1 cleared) and state 8; off its row, versions above the first close (animation 1, flag 1 set). State 8 (0x8108FEA): not while Blind / Confused → attack 8 (0x8108DBC): 10 frames (out when MegaMan leaves the row), open, fire, wait for the shell to land, counter window 15, 5 frames, animation 3 with effect 0x57 (smoke), the version\'s wait', 'rom-verified', 'decision 0x8108F9E; it starting closed is read from its sprite (animation 0 a single closed frame)'),
    damage: v([10, 40, 70, 100, 150, 200], 'rom-verified', 'table 0x8109046'),
    delay: v([25, 20, 20, 20, 15, 15], 'rom-verified', 'table 0x8109040: frames a later shell waits on MegaMan\'s panel before landing'),
    after: v([50, 45, 40, 35, 30, 25], 'rom-verified', 'table 0x810904C'),
    shell: v({ speed: [3.33, 4, 4, 4, 8, 8] }, 'rom-verified', 't3 0x25 0x80C9430 (sprite 0x10/0x24): the first shell of each CanGard (its +0x60) starts on CanGard and moves 0x35555 / 0x40000 / 0x80000 px a frame (0x80C9524), its time re-extended a panel at a time until the back panel (its target pointer is 0, so the stop-at-target check reads nothing; flying to the back panel is our reading); later shells appear on MegaMan\'s panel in its row and wait the delay; then animation 1, sound 0xAE, 10 frames, a hit on its panel (region 1) and effect 0xE'),
  },
  Zomon: { // AI 13, attack list 0x810881C (sprite 4/13)
    decision: v('state 4 (0x81088D0): its chip timer (+0x60) out and MegaMan holding more than 2 panels of its row (0x8108B7E) → its chip (0x800D018 → 0x800FE72) and the whole family (t1 ids 0x49–0x4E) waits again (0x8108B9E); else RNG & 1 with MegaMan in its row and the way to the front of its area clear (0x8108B4A) → sound 0xEF, state 8; else a slide up / down (direction +0x64, the other way when blocked, 0x81089D8) and state 0xC: the wait, cut short when MegaMan lines up (attack 7 with 0x8108BDC). State 8 (0x8108A06): one-panel dashes to the front, then attack 9 and state 0x10. State 0x10 (0x8108A74): dashes back, then the wait (attack 0xA)', 'rom-verified', 'decision 0x8108878; the chip timer counting down every frame and the chip being AreaGrab (wiki: "an invisible AreaGrab") are interpretations'),
    grab: v({ first: 240, again: [2100, 2040] }, 'rom-verified', 'tables 0x81088C4 (first) and 0x8108BD0 (Zomon, then the other versions)'),
    speed: v([1.5, 1.625, 1.75, 1.875, 2, 2.125], 'rom-verified', 'table 0x81089C0 (0x18000 … 0x22000 px a frame)'),
    dash: v([10, 11.5, 12, 13, 14, 15], 'rom-verified', 'table 0x8108AD8 (0xA0000 … 0xF0000 px a frame)'),
    wait: v([60, 55, 50, 45, 40, 35], 'rom-verified', 'table 0x8108B44'),
    windup: v([30, 26, 24, 22, 20, 16], 'rom-verified', 'table 0x8108AF0'),
    damage: v([30, 60, 90, 120, 160, 200], 'rom-verified', 'table 0x8108AF6'),
    slash: v({ wait: 30 }, 'rom-verified', 'attack 9 0x81086F0: animation 1 for the windup (counter window 20 from 15 before its end, 0x800CCDA), then animation 2 and the cut (0x81087A4: MegaMan off its row → wide; effect 0x17 / 0x16 (sprite 0x0C/0x14 animation 1 / 0) 12 px up on the panel ahead, t3 0x3 there with record 0x0705FF02 / 0x0705FF04: region 2 (LongSword) / 4 (WideSword), sound 0xB0); 30 frames; animation 3, the windup, animation 4 and the other cut (flipped); 30 frames'),
  },
  BomBoy: { // AI 12, attack list 0x8108444 (sprite 4/12)
    decision: v('state 0 (0x81084B8): not at the first free panel of its own area from the back of its row (0x81085D0 → 0x800B690; the scan side read as for Whirly, whose attack only works that way) → the generic move there (0x8104CC0, effects 0x14 / 0x15, 3 frames each, then the wait); else attack 9 and state 4. State 4 (0x81084FA): its bomb still beside it (0x81085A6, within 3 px of 40) → attack 10 and state 8; else (the bomb is destroyed) back to the front, or wait half the wait. State 8: the move again (in place when it is already there)', 'rom-verified', 'decision 0x8108492; its own panel counted free by 0x800B690 is an interpretation (otherwise it could never stand still)'),
    damage: v([30, 60, 90, 120, 160, 200], 'rom-verified', 'table 0x81084F4'),
    wait: v([120, 110, 100, 90, 80, 70], 'rom-verified', 'table 0x81085A0 (after a move; half of it in state 4)'),
    speed: v([0.3, 0.4, 0.5, 0.6, 0.7, 0.8], 'rom-verified', 'table 0x810854C (0x4CCD … 0xCCCD px a frame): the push'),
    bomb: v({ hp: 50, fuse: 60, flash: 18 }, 'rom-verified', 'attack 9 0x8108274: t3 0x3E (0x80CCDF4: sprite 0x10/0x36, HP 50 for type 0, sound 0x113, effect 6) on the panel ahead if standable and free (0x10 / 0xF880080), then 30 frames. Attack 10 0x81082C4: animation 1; the panel ahead free in its own area (0x8108410) → move 40 px pushing the bomb (0x80CD118); not its own area → light it (0x80CD1EA): 60 frames flashing (shader 0x00 / 0x12 every 4 frames, 0x80CCFDA), then sound 0xC3, a hit (t3 0x3 at the bomb, record 0x0005FF8x: region 0x81 / 0x82, the area it is on), explosions there (0x80E3204) and a 30-frame shake. Shot to 0: a small explosion (effect 0xE, sound 0x70), no hit. An unlit bomb stays when BomBoy is deleted'),
  },
  Lark: { // AI 11, attack list 0x8107F44 (sprite 4/11; aqua)
    decision: v('a frame counter (0x8107FF2, not while moving or attacking); state 4 (0x8107F82): counter ≥ table and not in the middle row, not rare-swapped, no wave of its family out (0x8104A34 on +0x60) → attack 9; else (Blind / Confused: as blocked) a vertical direction after a sideways step (down from the top, up from the bottom, else random), a new sideways direction when the last move was blocked (0x810802C), and a one-panel move (direction table 0x81080B4)', 'rom-verified', 'decision 0x8107F4C'),
    every: v([240, 220, 200, 180, 160, 160], 'rom-verified', 'table 0x8107FEC'),
    speed: v([0.5, 0.6, 0.7, 0.8, 0.9, 1], 'rom-verified', 'table 0x81080C0 (0x8000 … 0x10000 px a frame, generic slide)'),
    damage: v([20, 50, 80, 120, 160, 200], 'rom-verified', 'table 0x8108108'),
    type: v([0, 0, 1, 1, 2, 2], 'rom-verified', 'table 0x810810E: t3 0x3B type'),
    wave: v({ speed: [3, 3.5, 4] }, 'rom-verified', 'attack 9 0x8107EA4: animation 1, counter window 20; 6 frames in the wave t3 0x3B (0x80CC790: sprite 0x10/0x1D; types below 3 rise (animation 0, 9 frames), wait 15, then move 3 / 3.5 / 4 px a frame (0x80CC880), region 4 (the column) on each new panel, sound 0xA7); 15 after'),
  },
  NinJoy: { // AI 9, attack list 0x8107B2C (sprite 4/9)
    decision: v('every frame (0x8107B54) a counter + 1; at 210, or with MegaMan in its row and his flag 0x400000 (attacking) set, attack 7 and the counter back to 0', 'rom-verified', 'decision 0x8107B38; MegaMan\'s flag read here as any state other than idle / move'),
    hold: v([40, 35, 32, 30, 28, 25], 'rom-verified', 'table 0x8107BD0'),
    after: v([45, 40, 35, 30, 25, 20], 'rom-verified', 'table 0x8107BDC'),
    damage: v([30, 60, 90, 120, 160, 200], 'rom-verified', 'table 0x8107BD6'),
    strike: v({ offset: [1, -1] }, 'rom-verified', 'attack 7 0x81077F4: hidden, smoke effect 0x4E (sprite 0x10/0x37), sound 0x108, 10 frames: target 0x8107BE2 (the column in front of MegaMan, a row above or below his middle row at random, else the middle row; then the other end row, then further columns) with effect 0x15 at 3 left; animation 1 for hold (counter window 15 at 15 left), animation 2 with the slash effect 0x4F (0x10/0x38) for 8, animation 3, sound 0xC7, a hit on the panel 1 ahead and 1 up (table 0x8107AE8, 0x0705FF01); after + 30: at 30 left smoke, at 3 left effect 0x15 at a new panel of its area (0x8107AA2); there'),
  },
  Shakey: { // AI 7, attack list 0x8107124 (sprite 4/7, palette version × 3; elec)
    decision: v('state 0: 20 frames; state 4 (0x8107166): attack 8 each time', 'rom-verified', 'decision 0x8107132'),
    speed: v([1.5, 1.8, 2.1, 2.4, 2.7, 3], 'rom-verified', 'table 0x81071B0 (0x18000 … 0x30000 px a frame toward MegaMan)'),
    circle: v([150, 130, 110, 90, 70, 60], 'rom-verified', 'table 0x81071CC: frames a turn round an object (support-object flags 0x03800000 on the next panel, 0x810708A), 3 turns (0x30000 / speed)'),
    charge: v('attack 8 0x8106DD8: body collision 0x39, sound 0xC5, counter window 20; Y = middle row + 24 × sin(phase), phase + speed / 0x50 of a turn a frame (from the middle row 0 or ½ at random; from the top / bottom row ½ / 0, straight until it leaves its panel); off the field effect 0x14, 60 frames away, home with effect 0x15', 'rom-verified', 'the 10-frame lead-in before moving is not modelled'),
  },
  MetFire: { // AI 6, attack list 0x8106A04 (sprite 4/6, palette version × 2)
    decision: v('state 0 (0x8106B4C): counter < 4 → attack 8 (warp to a panel of its area, 0x8106C20; none when immobilized, Blind / Confused half the time) and counter + 1; else unless rare-swapped (0x8106BEA) attack 9, counter 0', 'rom-verified', 'decision 0x8106B30'),
    wait: v([30, 24, 18, 14, 12, 10], 'rom-verified', 'table 0x8106BD8: wait after a warp (generic move: effect 0x15 at the target, 3 frames, effect 0x14, 3 frames)'),
    shots: v([7, 8, 9, 10, 11, 12], 'rom-verified', 'table 0x8106BDE'),
    damage: v([30, 50, 70, 100, 120, 150], 'rom-verified', 'table 0x8106BE4 (fire)'),
    rain: v({ every: 30, high: 30, fall: 16 }, 'rom-verified', 'attack 9 0x8106A0C: counter window 20; per meteor animation 2 then 1 for 0x1D + 1 frames; target 0x8106A9C (half the time a panel in region 10 round MegaMan via 0x8012C26, else his panel); meteor t3 0x56 record 0 (0x80D0B24: sprite 0x0C/0x31, collision 0x0A, shake, no crack) 0x1E up high, 0x10 down; after the last animation 3 to its end, wait 30'),
  },
  Dominerd: { // AI 5, attack list 0x81065FC (sprite 4/5)
    decision: v('state 0 (0x81066A0): even versions state 4, odd versions state 8. State 4 (0x81066C0): MegaMan in another row → a slide one row toward him (speed 0x8106754); in his row with no other of its family attacking (0x8104A34) → attack 9. State 8 (0x810677E): attack 10 — hidden, to a free panel in front of an opponent (0x8106870 over the opposing objects 0–0x18 / 0x1F–0x190; read here as MegaMan only), 20 frames; state 0xC (0x81067D4): MegaMan in its row and free → attack 9, else after 30 frames state 8', 'rom-verified', 'decision 0x8106676'),
    speed: v([0.4, 0.5, 0.6, 0.7, 0.8, 0.9], 'rom-verified', 'table 0x8106754 (0x6666 … 0xE666 px a frame)'),
    bite: v({ hold: [35, 30, 30], wait: [20, 17, 17], close: [20, 18, 15] }, 'rom-verified', 'even versions: tables 0x810676C / 0x8106772 / 0x8106778 (by version: 35 / 35 / 30 / 30 / 30 / 20, 20 / 20 / 17 / 17 / 17 / 15, 20 / 20 / 18 / 18 / 15 / 15)'),
    biteEx: v({ hold: [20, 16, 16], wait: [20, 17, 17], close: [20, 18, 15] }, 'rom-verified', 'odd versions: tables 0x810683C / 0x8106842 / 0x8106848'),
    attack: v('attack 9 0x81063E4: animation 3 for hold; at 3 left the target (MegaMan\'s column, its row) with effect 0x15; effect 0x14, onto the target (its contact damage held back), animation 1 for wait; animation 2 for close + 10: counter window 20 at close + 3 left, body collision 0x35 with its damage at close (sound 0x123), hit region at close − 5; effect 0x15 at home at 3 left; animation 4, home, 30', 'rom-verified', 'frames counted from the start of animation 2 as 7 (counter) and 15 (hit)'),
  },
  Handi: { // AI 4, attack list 0x81061A0 (sprite 4/4)
    decision: v('state 0 (0x81061E4): a start wait from table 0x8106220 by RNG and slot; a decoy turn n = 1–2. State 4 (0x8106228): with fewer than 2 of its family setting bombs (0x81062B0), attack 8 with type (version & ~1) + 2, or + 3 (decoy) on the n-th of every 3 for versions above the first; after 3, n = RNG % 3', 'rom-verified', 'decision 0x81061C4'),
    start: v([1, 33, 65, 98, 16, 49], 'rom-verified', 'table 0x8106220 (index (RNG & 1) × 4 + slot)'),
    move: v({ vanish: 25, appear: 24 }, 'rom-verified', 'attack 8 0x81060EC (generic 0x8104CC0): to a panel of its front column (0x8012DD4 → 0x800B90A; read as a free panel of its area\'s front column), animation 6 for 0x19, there animation 5 for 0x18 with counter window 0x19 at 8 in'),
    after: v([40, 30, 17, 17, 14, 14], 'rom-verified', 'table 0x81062A4: wait after its bomb is gone'),
    damage: v([50, 70, 90, 120, 160, 200], 'rom-verified', 'table 0x81062AA'),
    bomb: v({ hp: [0, 3, 5, 10], count: 210 }, 'rom-verified', 'animation 4: 16 in the bomb (t3 0x4B 0x80CEF24 via 0x80CF296, record 0x80CEEE4: types 2 / 4 / 6 HP 3 / 5 / 10, odd types are decoys with HP 1) on the panel ahead; it ticks 0x3C, 0x3C, 0x3C, 0x1E (sounds 0xC1, 0xC2) and blasts the opposing area (0x80CF2D6: 0x81 / 0x82, sound 0xC3, shake 0x1E); a decoy never goes off by itself but blasts when destroyed; Handi holds animation 2 until its bomb is gone'),
  },
  Bugtank: { // AI 3, attack list 0x8105DBC (sprite 4/3)
    decision: v('state 0 (0x8105E0C): direction down from the top row, up from the bottom, else random; 40 frames. State 4: 3–5 moves (3 + RNG % 3), each to the panel above / below by its direction (0x8105FC6), else the other way, else a 60-frame wait; then state 8: unless rare-swapped (0x8105F64) or Blind / Confused half the time, attack 9 at MegaMan; state 0xC: wait, back to 4', 'rom-verified', 'decision 0x8105DE4'),
    speed: v([0.8, 1, 1.2, 1.4, 1.6, 1.8], 'rom-verified', 'table 0x8105EB0 (0xCCCD … 0x1CCCD px a frame; a 24 px row step)'),
    after: v([30, 0, 0, 0, 24, 0], 'rom-verified', 'state 0xC wait: bytes read by version from table 0x8105F4C (its words are 30, 24, 18, 12, …; the code reads bytes)'),
    type: v([4, 4, 6, 6, 7, 7], 'rom-verified', 'table 0x8105F1C: t3 0x24 type — 4 plain (flinch + flash), 6 paralysis (0x1000), 7 0xFB0003 ("reduces power", not traced: a plain hit here)'),
    damage: v([30, 50, 100, 150, 200, 250], 'rom-verified', 'table 0x8105F22'),
    fire: v({ counter: 20, throwAt: 3, flight: [20, 20, 30, 40, 50, 60], gravity: 0.1875, from: [21, 26] }, 'rom-verified', 'attack 9 0x8105D00: counter window 20, animation 2; skipped for type 6 if MegaMan is paralysed; at 3 the bomb (t3 0x24, 0x80C91A4) 21 px ahead, 26 px up, flight by column distance (table 0x8105DB4), gravity 0x3000; lit target every other 8 frames; on a standing panel a column hit (0x0A05FF04, region 4)'),
  },
  Powie: { // AI 2, attack list 0x8105A1C (sprite 4/2, palette version × 3)
    decision: v('state 0 (0x8105A90): counter ≥ 2, no other of its family attacking (0x8104A34 on +0x60) and no rare-version swap (0x8105B92) → attack 9 on MegaMan\'s panel (Blind / Confused: a random panel, 0x8105BC8), counter 0; else counter + 1 (+ 2 when RNG % 5 = 0; Blind / Confused: half the time nothing), attack 7 wait; state 4: attack 8 hop to a free panel of its area (0x8105594 / 0x8012A74)', 'rom-verified', 'decision 0x8105A6E'),
    wait: v([120, 100, 80, 70, 60, 50], 'rom-verified', 'table 0x8105B2C'),
    hop: v({ frames: 40, rise: 6.25, land: 9 }, 'rom-verified', 'attack 8 0x81056A8: animation 1 for 5; 40 frames (0x8105B8C) moving 40 / 24 px a panel, Z speed 0x64000 (0x8105B74) less (Z speed / 20) a frame; collision off above 16 px; animation 2 to its end (9 frames)'),
    hold: v([40, 40, 38, 38, 35, 35], 'rom-verified', 'table 0x8105B32: frames over the target before the drop'),
    shock: v([0, 5, 30, 10, 10, 10], 'rom-verified', 'table 0x8105B38: hit region round the landing panel (0x8105902 → 0x80C4D8A, flags 0x0405FF00 | region, its contact damage)'),
    stomp: v({ appearZ: 50, drop: 12.5, counter: 15, end: 40 }, 'rom-verified', 'attack 9 0x81057EE: effect 0x15 80 px over the target, 3 frames, effect 0x14, onto the target at Z 50 (animation 3), hold, 4 frames down at 12.5 px a frame, counter window 15, body hit (collision 0x3F), animation 4 for 40: 2 in a shake (2, 20), sound 0xC0, the shock and the panel cracks (cracked already: breaks at the end); 37 in effect 0x15 at home, then back (effect 0x14)'),
  },
  Billy: { // t1 0x13 0x80B94E4 (sprite 4/3, palette version × 2)
    decision: v('starts with a 40-frame wait; each turn adds 1 or 2 (RNG) to a counter and steps to a free up / down / left / right neighbour (0x80B96B8); at 7 or more (counter reset) it throws, unless another of its family is throwing or its own ball is still out — then it steps instead', 'rom-verified', 'decision 0x80B960A, step 0x80B97B0, throw 0x80B98A6'),
    step: v({ vanish: 5, appear: 7, wait: [50, 30, 30, 26, 26, 22] }, 'rom-verified', 'animation 1 for 5, animation 3 for 7 (warp effects 0x16 / 0x15), wait 0x80B9888'),
    throw: v({ wind: 30, anim: 30, releaseAt: 15, after: 30, counter: 16 }, 'rom-verified', 'state 9 0x80B98A6: 30 frames, then counter window 16 and animation 4 (→ 5) for 30, the ball (t3 0x2A) at 15 left from the panel ahead, animation 6 for 30'),
    ball: v({ steps: [4, 5, 5, 6, 6, 7], stepFrames: 60, status: [0x10, 0x10, 0x11, 0x11, 0x12, 0x12], damage: [15, 30, 60, 100, 150, 200] }, 'rom-verified', 't3 0x2A 0x80D2000 (sprite 0x10/0x11): params 0x80B996C (steps 4 / 5 / 5 / 6 / 6 / 7, status 0x10 / 0x11 / 0x12 = paralysis 90 / 120 / 150), damage 0x80B9960; each step 60 frames (0x80D2176): toward MegaMan\'s column at 0.667 px a frame, or — in his column and another row — toward his row at 0.4 px a frame; it hits whatever it touches and is gone (0x80D20C8), or fades after its last step'),
  },
  Melody: { // t1 0x11 0x80B8BB8 (sprite 4/10; palette 0, 3 for version 3, 6 from version 4)
    decision: v('starts after 10–60 frames (0x80B8D10, by its slot and RNG); each turn hops (counter + 1) to a free panel of its side in another row (0x80B552A); at 2 or more, with no other of its family attacking, it attacks: counter − 3 / 2 / 1 / 2 / 1 / 1 (0x80B8EAC), then 1 / 2 / 2 / 3 / 3 / 4 hops (0x80B8EB8) onto MegaMan\'s panel (Blind / Confused: a random panel of his side, 0x80B9232), 10 frames before the first, its landing panel lit 5 of every 10 frames; then it hops back', 'rom-verified', 'decision 0x80B8D16, attack 0x80B8D9E'),
    hop: v({ frames: 40, rise: 7, gravity: 0.359, wait: [20, 16, 16, 12, 12, 8] }, 'rom-verified', '0x80B916C: 40 frames, 7 px a frame up, 0.359 gravity (0x80B91BC / 0x80B91C8 / 0x80B91D4); wait after 0x80B8F5C; animations 1 → 2 → 3 → 4'),
    attackHop: v({ frames: 28, rise: 7.75, gravity: 0.578, land: [8, 8, 4, 4, 4, 4], hitBelow: 24 }, 'rom-verified', '28 frames, 7.75 up, 0.578 gravity; its body hits (collision 0x35) only over the target panel below 24 px (0x80B91D6); after landing 8 / 8 / 4 / 4 / 4 / 4 (0x80B915C); a landing on a missing panel sends it back to its panel'),
  },
  Nightmare: { // AI 29, table 0x8115DE0
    decision: v('starts hidden (no hit box) for 60 frames, then rises; moves 5 → 3 times (wait 60 → 24), then (one at a time) raises its scythe, the column in front flashes, and it swings', 'rom-verified', 'decision 0x8115E4C, slash 0xA 0x8115CD8, move 0xB'),
    hiddenTicks: v(60, 'rom-verified', '0x3C frames'),
    moves: v([5, 4, 4, 3, 3, 3], 'rom-verified', 'table 0x8115E34'),
    moveWait: v([60, 48, 36, 24, 24, 24], 'rom-verified', 'table 0x8115E2C'),
    move: v('each move: a free panel diagonal to MegaMan other than the corner it is in, else beside him, else any of those six, on either side of the field; it then faces him, and the swing hits the column it faces', 'rom-verified', 'picker 0x8115FCE: sub_8116044 (byte_8116100…40 by var 0x68), sub_811606A (byte_8116150…70), sub_8116090 (byte_8116180), panelFlagCheck_8015D80 (offsets × enemy direction, random of the valid), filter off_8116190 = 0 required / 0x0F880080 excluded for both alliances; var 0x68 from sub_8116210, facing from sub_81161B0; while blind or confused (flag 0xA000) it picks a random panel of its own area instead (sub_81160B0), not modelled'),
    raise: v(16, 'rom-verified', '0x8115F2E: Unk_12 = 0x10 with the scythe raised (anim 1)'),
    mark: v(30, 'rom-verified', 'table 0x8115E3C'),
    after: v([60, 48, 36, 24, 24, 24], 'rom-verified', 'table 0x8115E44'),
    shape: v('the column in front (three rows)', 'rom-verified', 'highlight list 4 and hit region 0x705FF04 (list 4) at the panel in front; list 4 = (0,0) (0,−1) (0,1)'),
    damage: v([40, 60, 100, 120, 80, 120], 'rom-verified', 'table 0x8115E14'),
  },
  Gunner: { // ForGunner 0x8113078, decision 0x8113124
    decision: v('even versions (Gunner, Sniper, Rare): when MegaMan is in its row, a crosshair slides down the row from Gunner; on reaching MegaMan it locks, then Gunner fires at that panel. Odd versions (Shooter, SP, Rare2): the crosshair starts on the first panel of MegaMan\'s area and sweeps one panel per shot, bouncing at the edges', 'rom-verified', 'decision 0x8113154 (version & 1), attacks 0xA 0x8112F4E / 0xB 0x8112D9C'),
    crossSpeed: v([3, 1.3125, 4, 2.3125, 4.3125, 3], 'rom-verified', 'table 0x81130A8 (px per frame, 40 px panels)'),
    lockTicks: v([24, 24, 12, 12, 12, 12], 'rom-verified', 'table 0x81130C6'),
    shots: v([3, 5, 3, 7, 3, 7], 'rom-verified', 'table 0x81130D8'),
    shotGap: v(10, 'rom-verified', '0x8113002: one shot every 0x0A frames'),
    recoverTicks: v([24, 24, 12, 12, 24, 6], 'rom-verified', 'table 0x81130D2'),
    damage: v([10, 30, 50, 70, 40, 90], 'rom-verified', 'table 0x81130C0'),
  },
};

// Navi AI parameters (BN6). Arrays indexed by variant: 0 base, 1 EX, 2 SP, 3 RV, 4 BX
// (the ROM tables have 4 entries; RV and BX share the last).
// Source: dism-exe/bn6f disassembly of the Navi AI routines, values read from the Falzar ROM.
export const NAVI_AI = {
  // ---- BN5 (Team ProtoMan addresses; no public disassembly — read with tools/re, documentation/audit/2026-11-30-bn5-navi-ai.md)
  GyroMan: {
    decision: v('state 0: move, the move counter rising by 1 or 2 (RNG & 1) until ≥ 5, then state 4; state 4: three times attack 8 (propeller, RNG & 15 < 10) or 9 (wind), the fourth time attack 0xA (bomb run); after each move a short watch (state 8): MegaMan in his row → attack 0xB (gunship)', 'rom-verified', 'AI table 0x80F3F5C, decision 0x80F3F8C (states 0x80F3FD0 / 0x80F4008 / 0x80F40CC)'),
    warpTicks: v([4, 4], 'rom-verified', 'move 0x80F428C: animation 4 for 4 frames, animation 3 for 4 (0x80F42E8 / 0x80F4314)'),
    moveWait: v({ short: [15, 13, 10, 8], long: [45, 38, 30, 23] }, 'rom-verified', 'wait after a move 0x80F4174: table 0x80F41A0, RNG & 1 picks the row (+30 while object flags 0xA000)'),
    watch: v([15, 12, 10, 7], 'rom-verified', 'state 8 watch 0x80F41A8 (table 0x80F41B8): each frame his row is checked for MegaMan (panel flags 0xA0000000 for the enemy side)'),
    damage: v({ propeller: [30, 60, 120, 200], wind: [10, 20, 40, 60], bomb: [60, 80, 200, 300], gun: [5, 10, 30, 50] }, 'rom-verified', 'table 0x80F4228 (5 halfwords an attack; 5th is DS, × MegaMan\'s level), picked by 0x80F41F4'),
    propeller: v({ throwAnim: 10, speed: [3.2, 3.5, 3.5, 4], z: 24, twiceFrom: 2, between: 50, wait: [15, 12, 10, 7] }, 'rom-verified', 'attack 8 0x80F434E: moves to a back-two-column panel (0x80F4B3A, columns 0x80F4BBC), animation 0xC with a 10-frame counter window, t3 0x19 (0x80C7834, sprite 0x10/0x0B) flies along his row 24 px up at 0x33333 / 0x37FFF / 0x37FFF / 0x40000 (0x80C798C); V3 and SP throw again after 50 frames; end wait 0x80F41BC'),
    wind: v({ charge: 60, pulses: [[1, 1, 1], [0, 1, 1], [0, 0, 1]], gap: 8, after: 30, end: 35 }, 'rom-verified', 'attack 9 0x80F44EC: moves to the closest panel in MegaMan\'s row (0x80F4BC0), animation 0x11 (counter window 0x14) for 60, then t3 0x1E (0x80C8194, sprite 0x10/0x0C) on the panel in front: 3 bursts 8 frames apart over the 3 panels ahead (pattern 0x80C82FC); 30 (0x80F4670), animation 0 for 35 (0x80F46A4)'),
    bombRun: v({ from: [5, 1], transform: 0x12, speed: [2, 2, 2.67, 2.67], odds: [8, 28], fall: 16, z: 64, blast: 4, end: 60 }, 'rom-verified', 'attack 0xA 0x80F46AC: warps to ROM (6,2), animation 0x12 for 0x12 (body off), flies as animation 0x14 at 0x20000 / 0x2AAAA (0x80F4810); over each of MegaMan\'s columns (0x80F4C18) RNG & 31 ≤ 8: one bomb (MegaMan\'s row if in that column, else random), ≤ 28: two (his row + one of table 0x80F4CE4), else all three rows; bombs t3 0x1B (0x80C7C6C, sprite 0x10/0x0D) drop from 64 px at 4 px a frame and blast 4 frames; then home, wait 60 (0x80F4960)'),
    gun: v({ transform: 20, shots: 3, gap: 10, hover: 20, back: 20 }, 'rom-verified', 'attack 0xB 0x80F4968: animation 0x12, MegaMan\'s panel kept, 20 frames; animation 0x15: every 10 frames the panel flashes and t3 0x1C (sprite 0x10/0x0F, 10 frames) fires on it, 3 times; animation 0x14 for 20, 0x13 for 20'),
  },
  SearchMan: {
    decision: v('state 0: camouflage on when its timer runs out (attack 8, timer 240); state 4: counters checked in order — 4 satellite rounds done → attack 0xB, 2 bomb rounds → 0xA scope, 6 moves → 9 bombs (bomb counter +1 or 2), else move; after an attack he camouflages again while the timer runs', 'rom-verified', 'AI table 0x80F4DD8, decision 0x80F4E08 (states 0x80F4E50 / 0x80F4EB0 / 0x80F4F90); timer at object +0x64 counted down by the post routine'),
    camo: v({ period: 240, afterHit: 360, sink: 10, rise: 10 }, 'rom-verified', 'attack 8 0x80F5292: animation 0x13 + sound 0x111 for 10 frames, then hidden (object +0x3E = 0xFF); revealing is animation 0x14 + sound 0x94 for 10. His flinch routine 0x80F502C clears it and waits 360 (0x168)'),
    moveWait: v([26, 22, 18, 14], 'rom-verified', 'table 0x80F50FC (+30 while object flags 0xA000)'),
    damage: v({ bomb: [40, 60, 120, 200], scope: [10, 20, 40, 60], satellite: [40, 60, 120, 200] }, 'rom-verified', 'table 0x80F516C (5th entry DS)'),
    bombs: v({ rounds: 3, hp: 20, ready: 20, throwAnim: 0x15, hop: 8, speed: [3.5, 4, 4.5, 5], flash: 15, end: 50, blast: [[0, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]], near: [[0, -1], [0, 1], [-1, 0], [1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]] }, 'rom-verified', 'attack 9 0x80F5322: 3 rounds (0x80F5078); each moves (0x80F5A28: MegaMan\'s row on RNG & 15 < 6, else a row next to it), reveals, 20 frames, animation 0x12 and t3 0xAA (0x80DB5D4, sprite 0x10/0x33): 8 frames on his panel, hops one ahead, rolls along the row at 0x38000–0x50000 (0x80DB684) until MegaMan is on one of the 8 panels round it (0x80DB934), flashes 15 frames and blasts the X of panels 0x80DB8B8; end wait 70 − 20'),
    scope: v({ ready: 10, lock: 20, shots: 3, gap: 10, end: 45 }, 'rom-verified', 'attack 0xA 0x80F5502: moves, reveals, animation 0x10 with a 0x10 counter window for 10, sound 0xBD and the scope t4 0x5A (sprites 0x10/0x23, 0x10/0x22) on MegaMan\'s panel for 20, then animation 0x11: t3 0xAB (sprite 0x10/0x39) hits that panel 3 times 10 frames apart; wait 45'),
    satellite: v({ ready: 20, path: [[2, 0], [2, 1], [2, 2], [1, 2], [1, 1], [1, 0], [0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], step: 10, found: 30, behind: 3, dx: 24, phases: [8, 12, 10], beam: 60, end: 90 }, 'rom-verified', 'attack 0xB 0x80F5708: moves to his back two columns (0x80F5B38), reveals, 20 frames, sound 0x10F and the search square t4 0x5B (0x80E6F58, sprite 0x10/0x22) walking MegaMan\'s area by table 0x80E706C, 10 frames a panel; finding him (lock sound 0xBD, 30 frames) → animation 0x15 and the satellite t4 0x61 (sprite 0x10/0x4C) 3 columns behind his panel and 24 px on: 8, 12, 10 frames, then beam t4 0x62 (sprite 0x10/0x4D) on the panel for 60; wait 90. Not finding him ends the attack'),
  },
  NapalmMan: {
    decision: v('5 moves (counter +1), then: every 6th round attack 9 (crosshair + shell), otherwise a move to his back columns and attack 8 (two napalm bombs)', 'rom-verified', 'AI table 0x80F5C84, decision 0x80F5CE0 (state 4 0x80F5D4C)'),
    moveWait: v([50, 40, 20, 40, 50, 20, 50, 50], 'rom-verified', 'table 0x80F5CCA, one of 8 at random'),
    damage: v({ bomb: [40, 70, 180, 240], shell: [60, 80, 240, 300] }, 'rom-verified', 'tables 0x80F5CAC / 0x80F5CB6 (5th entry DS)'),
    bombs: v({ raise: 9, flight: 60, gap: 10, end: 80, peak: 84, crackFrom: 2, burn: [25, 23, 20, 15], second: [[0, 0], [0, -1], [0, 1], [1, 0], [-1, 0], [1, -1], [-1, 1], [1, 1], [-1, -1]] }, 'rom-verified', 'attack 8 0x80F5FA4: animation 0x10 (counter window 0x10) to its end, animation 0x11: bomb t3 0x38 (0x80CBFA4, sprites 0x10/0x1B, marker 0x10/0x1C) thrown at MegaMan\'s panel over 60 frames (gravity 0x3000), the second 10 frames on at a panel of region 15 round it (0x80F60F0); V3 and SP bombs crack the panel; each burns on its panel (fire effect 0x4B) and flares up for a second hit 25 / 23 / 20 / 15 frames after landing (0x80F5CDA → t3 +5, 0x80CC1A8); wait 80'),
    shell: v({ ready: 16, blink: 30, step: [8, 6, 5, 3], lockWait: 20, aim: 21, flight: 45, peak: 95, end: 70, around: [[0, -1], [0, 1], [1, 0], [-1, 0], [1, -1], [-1, 1], [1, 1], [-1, -1]] }, 'rom-verified', 'attack 9 0x80F61D0: after 16 frames the crosshair t3 0x39 (0x80CC214, sprite 0x10/0x1C) blinks 30, then snakes down and up the columns of MegaMan\'s area one panel every 8 / 6 / 5 / 3 frames; landing on MegaMan locks it (sound 0xBD, 20); passing its start twice gives up. Locked: animation 0x12 (counter window 0x10), at 21 animation 0x13 and the shell t3 0x3A arcs 45 frames to that panel, hitting it, with blasts on the 8 round it (region 16, effects only); wait 70. The crosshair starts on the first free panel of MegaMan\'s back column, top row first (sub_800D1F0), heading toward his front; it sweeps the whole field, turning at the edges and at its start column (0x80CC42A)'),
  },
  MagnetMan: {
    decision: v('magnet panels first when fewer than 4 are on the field (then every 720 frames); a magnet trap on MegaMan\'s panel when he isn\'t on a magnet panel and none is out; while the trap holds him, attack 9 or 0xA (RNG & 1); otherwise 4 moves → 0xA missiles, every 8 moves → 9 orb (below half HP: 14/16 tackle 0xB, the move count −4); 80 frames after each attack', 'rom-verified', 'AI table 0x80F6404, decision 0x80F6434 (state 0 0x80F6480, cooldown 0x80F6584)'),
    moveWait: v([40, 30, 20, 20], 'rom-verified', 'table 0x80F6784 (+20 while object flags 0xA000)'),
    damage: v({ orb: [20, 60, 120, 200], missile: [20, 60, 120, 200], tackle: [40, 80, 200, 300] }, 'rom-verified', 'table 0x80F6824 (5th entry DS)'),
    panels: v({ every: 720, cells: [[0, 0], [2, 0], [3, 0], [5, 0], [0, 2], [2, 2], [3, 2], [5, 2]], max: 4 }, 'rom-verified', '0x80F66AC: magnet panel count (type 5, both sides) under 4 and the eight panels of t4 0x19 standable → t4 0x19 (0x80E2440), timer 0x2D0'),
    trap: v({ ready: 16, wait: 30, appear: 15, life: 360, hold: 120, fade: 15 }, 'rom-verified', 'attack 8 0x80F6946: animation 0x10 (counter window 10) 16, then 30, then t3 0x60 (0x80D1F28, sprite 0x10/0x2D) on MegaMan\'s panel: 15 frames appearing (sound 0xFD), 360 active; MegaMan touching it is held 120 (hit 0x3205FF01, flag 0x4000, sound 0xBA), then 15 fading'),
    orb: v({ ready: 3, speed: [0.7, 0.7, 0.5, 0.5], wait: 30 }, 'rom-verified', 'attack 9 0x80F6A1C: animation 0xC (counter window 10) 3, then t3 0x62 (0x80D2284, sprite 0x10/0x2E) 20 px ahead: slides forward at 0xB333 / 0x7FFF (0x80D242C), steering toward MegaMan\'s row while he is ahead; lives while MagnetMan stays in the attack'),
    missile: v({ ready: 5, delay: [15, 35], speed: 4, turn: 2.4, hp: [5, 12, 16, 20], end: 30, wait: 30 }, 'rom-verified', 'attack 0xA 0x80F6AC2: moves (0x80F70B4), animation 0xC (counter window 10) 5, t3 0x63 (0x80D24F0, sprite 0x10/0x2F) 20 px ahead after 15, and from V2 a second in the next row after 35 (0x80D261C); 4 px a frame (0x80D26B8), turning up or down toward MegaMan at 0x26666 once level with or past him (0x80D2708); HP 0x80D24E4'),
    tackle: v({ ready: 10, extra: [16, 7, 0, 0], speed: [8, 6.15, 6.15, 8], after: 10, wait: 30 }, 'rom-verified', 'attack 0xB 0x80F6C6A: needs ROM panels (1, MegaMan\'s row) and (6, …) free (0x80F71B0); MagnetMan at his end, his double t3 0x64 (sprite 8/5, animation 0x11) at the other, by the columns between him and MegaMan (1–4) they wait 10 + 16 / 7 / 0 / 0 frames (0x80F6E30) and rush toward MegaMan\'s column at 8 / 6.15 / 6.15 / 8 px a frame (0x80F6E38), hitting the row; if MegaMan has left the row, 1/2 chance of once more in his new row (0x80F6F2A)'),
  },
  Meddy: {
    decision: v('state 0: moves (counter +1 or 2) until 5; state 4: capsules (attack 8) four times, then attack 9 CapsuleBots — below half HP 10/16 bots, 6/16 the drain orb (0xA); no new attack while her bots are out', 'rom-verified', 'AI table 0x80F7300, decision 0x80F732C (states 0x80F7364 / 0x80F73A0)'),
    moveWait: v([40, 36, 32, 26], 'rom-verified', 'table 0x80F74B0 (+10 while Blind / Confused)'),
    damage: v({ capsule: [40, 60, 120, 200], bot: [60, 80, 180, 240] }, 'rom-verified', 'table 0x80F74F4 (5th entry DS); the drain orb does no damage ([r7+8] = 0)'),
    capsules: v({ kick: 8, after: 12, end: 50, flight: 40, blink: 20, hp: 20, types: [3, 3, 5, 5], status: [0, 0x20, 0x30, 0x41, 0x10] }, 'rom-verified', 'attack 8 0x80F7606: animation 6 (counter window 15) 8, then two capsules t3 0xC (0x80C5F18, sprite 0x10/0x13, palette = type) of one random type (3 kinds to V2, 5 from V3) thrown 40 frames onto the panels beside MegaMan (one bursting along the row, one along the column); 20 HP; they blink 20 and burst over 3 panels (0x80C6298) with the type\'s status (0x80C6010: none, 0x20 confusion, 0x30 blind, 0x41 held, 0x10 paralysis) at half damage for the status ones; wait 50'),
    bots: v({ appear: 45, speed: 0.3, hp: [20, 25, 35, 40], end: 90 }, 'rom-verified', 'attack 9 0x80F769C: moves, animations 0x10 (counter window 10) 12, 0x11 20, 0x12 + sound 0x113: two CapsuleBots t3 0x9 (0x80C56FC, sprite 0x10/0x15), one on her chosen panel and one in front of her; HP 0x80C57C0; after 45 frames they walk at 0x4CCC (0x80C5BB0) a panel at a time toward MegaMan (columns, then rows) and blow up on his panel (sound 0xBB); wait 90'),
    drain: v({ cast: 8, speed: [2, 2.5, 3, 3.5], delay: 90, frames: [20, 30, 40, 50], per: 2, end: 60 }, 'rom-verified', 'attack 0xA 0x80F7864: moves, animation 0xC 8, the orb t3 0xD (0x80C634C, sprite 0x10/0x10) along her row at 0x20000–0x37FFF (0x80C6524); hitting MegaMan starts t4 0xB (0x80E1174): after 90 frames, 2 HP a frame moves from MegaMan to Meddy for 20 / 30 / 40 / 50 frames (0x80E1204), with sparkles t4 0xE; wait 60'),
  },
  ShadowMan: {
    decision: v('two plain moves, then a move that leaves shadow doubles (up to 1 / 2 / 2 / 2); after two such rounds (once no double is busy, 0x80F9340), shuriken (attack 8) from him and his doubles; if MegaMan stood in his row during the follow-through, the leap (attack 9). Below half HP, after a doubling move: 1/2 the slash (0xA), else another move', 'rom-verified', 'AI table 0x80F9140, decision 0x80F91A4 (states 0x80F91E0 / 0x80F9284 / 0x80F92B2)'),
    damage: v({ shuriken: [30, 60, 120, 200], leap: [30, 60, 120, 200], slash: [30, 60, 120, 200] }, 'rom-verified', 'tables 0x80F916C / 0x80F9176 / 0x80F9180 (5th entry DS)'),
    moveWait: v([24, 20, 16, 12], 'rom-verified', 'table 0x80F918E (+30 while Blind / Confused)'),
    doubles: v({ max: [1, 2, 2, 2], hp: 1 }, 'rom-verified', 'move mode 1 (0x80F9376 / 0x80F99EA): doubles t1 actors (0x80B9880, id 0x18E) on random free panels up to table 0x80F919E; 1 HP (t1 0x4 0x80B9384); they move with him (flag 8) and throw with him (flag 1, 0x80F9BBC)'),
    shuriken: v({ throwAt: 10, anim: 21, panel: [20, 17, 14, 11], wait: [70, 60, 50, 45] }, 'rom-verified', 'attack 8 0x80F9522: animation 0xC (counter window 0x10) 21 frames; at 10 the shuriken t3 0x7 (0x80C5364, sprite 0x10/0x42) from the panel in front, along the row, one panel per 20 / 17 / 14 / 11 frames (0x80F9196, inferred as frames a panel); wait 0x80F919A; then MegaMan in his row (0x80F9C3A) → the leap'),
    leap: v({ rise: 15, height: 160, throwT: 15, fall: 20, after: 60, land: 3 }, 'rom-verified', 'attack 9 0x80F95F0: body off, up to 160 px (z 0xA0) with sound 0x108 over 15, animation 0xC + sound 0xB7: t3 0xC2 (0x80DEFF8, sprite 0x0C/0x2F fire burst) dropped 60 px above him onto MegaMan\'s panel; 60 frames, back down; the drop\'s fall time (20) is inferred'),
    slash: v({ mark: [25, 20, 20, 15], swing: 21, hitAt: 9, back: 20 }, 'rom-verified', 'attack 0xA 0x80F97AE: warps in front of MegaMan (0x80F9AF0), flashes the panel ahead for 0x80F9192 frames, animation 5 + sound 0xB0 with the sword t1 0x5: at 12 left of 21 the panel ahead takes a sword hit (0x704FF01); 20 frames, home'),
  },
  NumberMan: {
    decision: v('state 0: 4 moves; state 4: RNG & 15 ≤ 4 / 4 / 6 / 6 with no disc out → 9 disc; else RNG & 15 < 10 → 8 NumberBalls, else 0xA dice bombs', 'rom-verified', 'AI table 0x80F9D84, decision 0x80F9DB0 (states 0x80F9DF8 / 0x80F9E4C)'),
    moveWait: v([30, 26, 22, 16], 'rom-verified', 'table 0x80FA010 (+20 while Blind / Confused)'),
    damage: v({ ball: [40, 60, 120, 200], disc: [60, 90, 190, 240], dice: [20, 30, 50, 60], timeBomb: [30, 50, 80, 100], grab: 10 }, 'rom-verified', 'table 0x80FA06C (5th entry DS); time bomb 0x80D77CC; the AreaGrab outcome hits for 10'),
    balls: v({ period: 38, raiseAt: 18, appear: 29, gap: 5, speed: 1.7, roundsTable: [3, 4, 5, 5], hp: [[4, 5], [8, 9], [12, 9], [12, 9]], after: 15 }, 'rom-verified', 'attack 8 0x80FA196: each round a move, animation 0x10 (counter window 0x14), three NumberBalls t3 0x93 (0x80D8BF0, sprite 0x10/0x5) on the column ahead, one a row (order shuffled the first round, two swapped later), 5 frames apart, each held 29 + 5 × (3 − i) frames, then rolling at 0x1B333 (0x80D8CCC); each shows its HP (base + RNG of 0x80D8CB0); another round while (moves + 2) ÷ 3 < 0x80FA3E8 (3 / 4 / 5 / 5)'),
    disc: v({ delay: 30, blink: 30, odds: [10, 12], weight: { from: 192, speed: [2, 2, 2, 4], area: [[0, 0], [0, 1], [1, 0], [1, 1]], linger: 40 }, timeBomb: { hp: 50, count: 60, after: 30 } }, 'rom-verified', 'attack 9 0x80FA40E: t4 0x8E, after 30 (sound 0xB4) the disc t3 0x8B (0x80D77D4, sprite 0x0C/0x22) on MegaMan\'s panel; still on it, RNG & 15: < 10 a weight t3 0x8C (sprite 0x10/0x25) from 192 px (0x80D7E10) onto a panel by him, shaking the screen and hitting 2 × 2 (0x80D7E88); 10–11 a TimeBomb (chip 0x4B via t4 0x27: first free panel ahead in the row, 50 HP, 3·2·1 then 30, all of MegaMan\'s area); 12–15 AreaGrab (chip 0x75: his column nearest NumberMan becomes NumberMan\'s, 10 damage); 30-frame blink first (0x80D7A50)'),
    dice: v({ times: [1, 2, 3, 3], throwAt: 6, anim: 22, flight: 43, show: 60, hp: 20, faces: [1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 6], end: 60 }, 'rom-verified', 'attack 0xA 0x80FA4EC: 1 / 2 / 3 / 3 times (0x80F9F24): a move, animation 6 (counter window 0x14), at 6 the dice bomb t3 0x5 (0x80C4F2C, sprite 0x0C/0x0A) thrown 3 panels ahead in his row (vz 0x40000, gravity 0x3000 ≈ 43 frames); it shows a face from 0x80FA67C (RNG & 15) for 60 frames and bursts for damage × face; wait 60'),
  },
  KnightMan: {
    decision: v('state 4 each frame: A ≥ 2 → A = 0 and, no rocks out, attack 8; B ≥ 4 → B = 0, PanlGrab check, then a step forward onto a panel of his; MegaMan in the column in front of him (any row) → 0xA swing; in his row → 9 flail; no rocks out → 8 rocks; else wait (A, B count the attacks)', 'rom-verified', 'AI table 0x80FB67C, decision 0x80FB720; the DS version\'s moves (version 4) are left out'),
    guard: v({ flash: 20, start: 80 }, 'rom-verified', 'object flag 1 (OBJECT_FLAGS_GUARD) and palette 2 except during an attack: each attack blinks the palette 20 frames (every 4), then drops the guard until its end (0x80FBDBC / 0x80FBED8 / 0x80FC014); state 0 waits 80 guarded (0x80FB948)'),
    damage: v({ rocks: [20, 60, 120, 200], flail: [20, 60, 120, 200], swing: [40, 80, 200, 300] }, 'rom-verified', 'tables 0x80FB6A8 / 0x80FB6B2 / 0x80FB6BC (5th entry DS)'),
    rocks: v({ wait: 16, rise: 11, shake: 30, first: 31, rounds: 3, gap: 91, per: 3, aim: [4, 6, 7, 7], from: 160, hitBelow: 30, gravity: 1 / 16, end: 128 }, 'rom-verified', 'attack 8 0x80FBD98: blink 20, wait 0x10, animation 0x10 (counter window 0x10), the ball t3 0x14 (0x80C6EEC, sprite 0x10/0x47) up and ahead at 6 px a frame for 11 frames, screen shake 0x1E, after 31 three rounds 91 frames apart (0x80C701E) of 3 rocks t3 0x1D (0x80C7FB8, sprite 0x10/0x0E) on MegaMan\'s area (0x80C7090: if RNG & 7 ≤ 4 / 6 / 7 / 7, MegaMan\'s panel among them; Blind / Confused: random only); each rock falls from 160 px gaining 1/16 px a frame each frame, hitting its panel once below 30 px; KnightMan waits 0x80 in all'),
    flail: v({ pre: [30, 20, 15, 10], from: 40, z: 42, speed: [4, 4.5, 5, 6], after: [80, 70, 60, 50], recover: 8 }, 'rom-verified', 'attack 9 0x80FBEB2: blink 20, wait 0x80FB6CA, animation 0x11 (counter window 0x10), the flail t3 0x15 (0x80C724C, sprite 0x10/0x47) from 40 px ahead, 42 up, down the row at 0x80FB6D2 (0x40 / 0x48 / 0x50 / 0x60 << 12) hitting each panel it enters; wait 0x80FB6CE; animation 0x13 for 8'),
    swing: v({ pre: [45, 40, 30, 20], turn: 32, radius: 30, anim: 58 }, 'rom-verified', 'attack 0xA 0x80FBFF4: blink 20, wait 0x80FB6DA, animation 0x12 (counter window 0x10) for 0x3A; the ball t3 0x17 (0x80C7568) circles him once at radius 30 px (8 / 256 of a turn a frame, from behind him, downward first), hitting each panel it enters: the ring of 8 around him'),
    grab: v({ every: 780, cols: 3, damage: 10, stepWait: [30, 20, 15, 10] }, 'rom-verified', 'state 0xC 0x80FBA2A: when MegaMan has 3 or more columns in front of him (0x80FBA60) and 0x30C frames have passed (counted every frame, 0x80FB9B2), PanlGrab (chip 0x74); then (0x80FB90C) a step forward if the panel in front is his and free (0x80FB9E4)'),
  },
  ToadMan: {
    decision: v('each frame: a counter (+0x78, kept while no tadpole is out) past 65 / 60 / 55 / 50 adds to B; MegaMan paralysed with a sea panel beside him in his row → after 30, 9; with no tadpole out: C ≥ 1 and B ≥ 1 → C = 0 and, sea by MegaMan, 9; A ≥ 2 and B ≥ 2 → 0xA (C + 1); B > 2 → 8 (A + 1); MegaMan in his row → 7, a hop to the other lily pad', 'rom-verified', 'AI table 0x80FC2B0, decision 0x80FC380 (states 0x80FC35C); tables 0x80FC316 / 0x80FC31A; the DS version\'s extra branch is left out'),
    pads: v({ cells: [[5, 0], [3, 2]], hop: { pre: [20, 15, 10, 5], vanish: 4, appear: 4, after: [20, 15, 15, 10] } }, 'rom-verified', 'battle start 0x80FC5E4: lily pads t3 0x7B (0x80D5958, sprite 0x10/0x43) on game panels (6, 1) and (4, 3); he sits on one (his place follows the pad\'s, 0x80FC580); attack 7 0x80FC952: wait 0x80FC302, vanish (animation 4) 4, appear (3) 4 on the other pad\'s row (0x80FC758 skips the middle row), wait 0x80FC2FE; start: attack 0xB 0x80FC850 jumps up from the middle and drops onto a random pad'),
    damage: v({ wave: [30, 50, 100, 200], ambush: [60, 80, 200, 300], tadpole: [40, 60, 160, 240] }, 'rom-verified', 'tables 0x80FC2E0 / 0x80FC2EA / 0x80FC2F4 (5th entry DS)'),
    wave: v({ sing: 10, life: 20, next: 12, end: 60, status: 0x10 }, 'rom-verified', 'attack 8 0x80FCA36: animation 0x14 for 10, then 0x15 (counter window 10): t3 0x81 (0x80D66A0, sprite 0x10/0x44) on the panel in front of him; each stays 20 frames (0x80FC30A) and after 12 (0x80FC306) puts the next one a column on and a row nearer MegaMan (MegaMan\'s row read each time; Blind / Confused: straight), ending at the field\'s edge or on a hit; wait 60. Status 0x10 (paralysis): CollisionData StatusEffectBase +0x10 set by 0x801705C(0x10)'),
    tadpole: v({ at: 9, flight: 30, sea: 10, anim: 21, end: 60, hp: [3, 6, 9, 12] }, 'rom-verified', 'attack 0xA 0x80FCD18: animation 6 (counter window 10, sound 0xB2), at 9 t3 0x7C (0x80D5AE8, sprite 0x10/0x46) thrown in a 30-frame arc onto MegaMan\'s nearest column, a random row (0x80FCEAE scans each row from his back column for the first panel passing filter 0x80FCF54; 0x80FD01C keeps the nearest, ties at random); on landing (collision region on) it hits the panel, which becomes sea (type 0xA), then 10 frames later hops a column on to a random row (0x80D5DEC), until off the field; HP 0x80FC30E (3 / 6 / 9 / 12: Param2 copied to HP +0x24 / +0x26, 0x80D5B1E), shootable once landed; he waits 21, then 60'),
    ambush: v({ wait: 30, vanish: 4, appear: 4, pause: 10, rise: 5, hitAt: 8, stomp: 12, after: 30, back: 4, end: 20 }, 'rom-verified', 'attack 9 0x80FCAD2: vanish 4; onto a free sea panel beside MegaMan in his row (0x80FCE10), splash, appear 4; wait 10; animation 0x12 up 4 px a frame for 5; 0x13 (counter window 10): at 8 a region on the panel in front of him (0x4050201); 12; wait 30; vanish 4 and back onto a pad; idle 20'),
  },
  ShadeMan: {
    decision: v('state 0 (0x80FD220): A + 1; A < 4 → move; else with B = 0: MegaMan at the front of his area (panel in front of him is ShadeMan\'s, 0x80FD4B8) and not Blind / Confused → B = 1, warp in front of him and 0xA claw; else RNG & 15 < 12 → B = 1, A = 0, 8 noise crash; else A − 3, move and 9 bats; with B ≠ 0: HP < half and RNG bit 3 → A = B = 0, 8 with the bite after; else 9 bats, then (state 0xC) RNG ≥ 8 / 10 / 12 / 14 of 16 → 8', 'rom-verified', 'AI table 0x80FD18C, decision 0x80FD1F8 (states 0x80FD20C)'),
    move: v({ vanish: 3, appear: 3, waits: [[40, 35, 30, 30], [30, 25, 20, 20], [20, 15, 10, 10]] }, 'rom-verified', 'attack 7 (shared 0x8103841): a panel of his off MegaMan\'s row (0x8103EE0, else in it); wait one of tables 0x80FD1E0 / 0x80FD1E4 / 0x80FD1E8 at random (0x80FD4A0)'),
    damage: v({ noise: [40, 80, 120, 200], claw: [80, 100, 200, 300], bats: [40, 80, 120, 200], bite: [10, 20, 30, 40] }, 'rom-verified', 'tables 0x80FD1B8 / 0x80FD1C2 / 0x80FD1CC / 0x80FD1D6 (5th entry DS)'),
    noise: v({ wait: 10, cast: 30, life: 60, after: 60, end: 6, back: 20, status: [[0x10, 0x10, 0x10, 0x10], [0x10, 0x20, 0x20, 0x20]] }, 'rom-verified', 'attack 8 0x80FD652: vanish 3, appear 3 two panels in front of MegaMan (else one; 0x80FDBA4), wait 10, animation 5 (counter window 0x1E) for 30 with the panel ahead lit, then t3 0xE (0x80C65C0: his own sprite 8/0xD animation 0xB) on the panel ahead for 60 frames, region 0x15 (that panel and the column beyond it), its status 0x10 (paralysis) or, at random, 0x80FD1F0 (0x20 confusion from V2); wait 60, animation 7 for 6, 20, vanish 3 and back'),
    bite: v({ approach: 38, window: 20, chew: 24, end: 50 }, 'rom-verified', 'attack 8 with Unk_03 = 1 (HP below half): vanish, then behind MegaMan facing him (0x80FDBF6), animation 0xD for 0x26 (counter window 0x10 at 0xE); for 20 frames, MegaMan still in front and not invulnerable → the bite 0x80E24A8 (10 / 20 / 30 / 40); animation 0xF for 0x18, back home, idle 50. The bite healing him by its damage is an app addition kept by the owner (30 Nov 2026), not the game\'s'),
    bats: v({ wait: 10, count: [1, 3, 3, 3], spots: [[0, -1], [0, 1], [1, -1], [1, 0], [1, 1]], hold: 20, hp: [[2, 3], [6, 3], [9, 4], [16, 4]], speed: [[1, 1.2], [1.2, 1.4], [1.4, 1.6], [1.8, 2]], after: 25, rest: 20, fold: 11, end: 10 }, 'rom-verified', 'attack 9 0x80FD544: wait 10, animation 5: up to 1 / 3 / 3 / 3 free panels from offsets 0x80FDB70 around him (shuffled), a bat t3 0x10 (0x80C6854: his sprite animation 0xA) on each (0x80FDA84): HP 0x80FDB3C (base + RNG % n), speed 0x80FDAFC (one of two at random); it waits 20, then flies ahead; once level with or past MegaMan\'s column it turns toward his row (byte 7) and keeps going; region 1; counter window 0x19, 25, 20, animation 7 for 11, idle 10'),
    claw: v({ windup: 20, swing: 25, hitAt: 4, end: 10 }, 'rom-verified', 'attack 0xA (shared 0x8103C7A): animation 8 (counter window 0x1B) for 20, 9 (counter window 6) for 25 hitting the panel in front of him 4 frames in (0x8104138), idle 10'),
  },
  BlizzardMan: {
    decision: v('state 0 (0x80FDE34), counters A B C: A ≥ 1 → A = C = 0, 0xA roll; B ≥ 2 → C ≥ 1: C = 0, A + 1, B = 0, 9 breath (else move, C + 1); C ≥ 2 + (RNG & 1) → C = 0, B + 1, 8 kicks; else C + 1 and move', 'rom-verified', 'AI table 0x80FDDE8, decision 0x80FDE14'),
    move: v({ vanish: 10, appear: 6, wait: [45, 35, 13, 3], dazed: 30 }, 'rom-verified', 'attack 7 0x80FE014: a free panel of his (0x80FE83C), animation 4 for 10, 3 for 6, wait 0x80FDF78 (+30 Blind / Confused)'),
    damage: v({ snowball: [20, 100, 160, 200], breath: [20, 100, 160, 200], roll: [30, 120, 240, 300] }, 'rom-verified', 'tables 0x80FDFD4 / 0x80FDFDE / 0x80FDFE8 (5th entry DS)'),
    kicks: v({ vanish: [10, 0], appear: [30, 0], kick: 6, gap: [[12, 10], [5, 10], [5, 10], [5, 10]], end: [70, 60, 50, 40], ball: { hp: 50, speed: 3.5, first: 0.5, from: 52 } }, 'rom-verified', 'attack 8 0x80FE102, twice (Unk_0c 0 / 1): first from his front-most free panel in MegaMan\'s row (0x80FE994: sub_800D120 from game column 1 rightward), then from a row next to his (0x80FEB74, rows 0x80FEC28: top ↔ middle ↔ bottom; MegaMan\'s row if it is one, else at random), again his front-most panel, vanish 10 / 0, appear 30 / 0 (counter window 10), animation 9 for 6, then (not while Blind / Confused) a snowball t3 0x26 (0x80C969C: his sprite 8/0xE animation 0xA) 52 px ahead: HP 50 (0x80C9744), 0.5 px a frame then 3.5 (0x80C981C / 0x80C9830), region 1, gone on a hole or the edge; wait 12 / 5 / 5 / 5 then 10 (0x80FE2C8); after both, wait 0x80FDF8C'),
    breath: v({ windup: [25, 20, 16, 16], life: 40, end: 25 }, 'rom-verified', 'attack 9 0x80FE300: to the panel of his nearest MegaMan in MegaMan\'s row (0x80FEC34), vanish 10, appear 6, animation 5 for 0x80FDFA0, animation 6 (counter window 10, sound 0x1AD): t3 0x27 (animation 0x10) hits the two panels in front of him for 40 frames (0x80C9A4C regions) and, from V2 (Param = version), turns them to ice (type 7); 40, then 25'),
    roll: v({ windup: 30, markAt: 10, speed: [6, 6.3, 6.6, 7], back: 2 }, 'rom-verified', 'attack 0xA 0x80FE468: from his front-most free panel in MegaMan\'s row (0x80FED1C; Blind / Confused: a random panel of his back-most column with room), vanish 10, appear 6, animation 7 for 30, then animation 8 (counter window 0x10, sound 0xE3) rolling down the row at 0x80FE5F4 (6 / 6.3 / 6.6 / 7 px a frame) as a body hit (collision type 0x35), new hit on each panel; at the field\'s edge V3 / SP (version ≥ 2) roll back once; then back to a panel of his'),
  },
  CloudMan: {
    decision: v('state 0 (0x80FEEE8): B ≥ 2 or A ≥ 3 → A = 0, state 4; MegaMan paralysed and RNG & 15 < 6 / 8 / 10 / 12 → state 4; else A + 1 and a move. State 4 (0x80FEF54): B < 2 → B + 1, 8 thunder; else B = 0, 9 cloud cover', 'rom-verified', 'AI table 0x80FEE9C, decision 0x80FEEC4; table 0x80FEF50'),
    move: v({ vanish: 4, appear: 4, wait: 1, dazed: 30, speed: [0.417, 0.455, 0.5, 0.556] }, 'rom-verified', 'attack 7 0x80FF0D0: he glides up or down his column (direction +0x60, from 0x80FF00C by row; reversed unless he is in the middle row, or when the panel is taken) at 0x80FF170 px a frame until he reaches the next panel, then waits 0x80FF040 (1, +30 Blind / Confused); vanish / appear are used only for the attacks\' returns here'),
    damage: v({ thunder: [60, 80, 160, 200], cover: [60, 80, 160, 200], cloud: [40, 60, 120, 140] }, 'rom-verified', 'tables 0x80FF09C / 0x80FF0A6 / 0x80FF0B0 (5th entry DS)'),
    clouds: v({ count: [4, 4, 5, 5], cols: [3, 4], hp: 1, respawn: 150, every: [50, 50, 45, 45], windup: 25, from: 16, shot: { speed: [3, 3.5, 4, 4.5], reach: 8, status: 0x10 }, after: 15 }, 'rom-verified', 'battle start 0x80FEFD4: manager t3 0x5F (0x80D1D84) puts 4 / 4 / 5 / 5 clouds t3 0x37 (0x80CBAA8: his sprite 8/0xF animation 6, 1 HP) on his columns game 4–5 (0x80CBECC), a row each first (0x80CBE0E); a cloud shot down comes back 150 frames later; while MegaMan is not paralysed and CloudMan is not in 8 / 9, every 50 / 50 / 45 / 45 frames (0x80D1E48) the front-most cloud in MegaMan\'s row fires: animation 7 for 25, then a shot t3 0xB record 2–5 (0x80C5D0C: sprite 0x10/0x11, 3 / 3.5 / 4 / 4.5 px a frame, 8 panels, status 0x10 paralysis) from 16 px ahead; 15'),
    thunder: v({ windup: 14, strikes: 4, gap: [90, 85, 80, 75], form: [45, 40, 35, 30], flash: 8, strike: 20, fade: 13, region: 9 }, 'rom-verified', 'attack 8 0x80FF24C: animation 3 (counter window 0x10) for 14, then 4: t3 0x36 (0x80CB7F8) makes 4 thunderclouds t3 0x3D (0x80CCC08, his animations 0xE / 0xA / 0xB / 0xC) 90 / 85 / 80 / 75 frames apart (0x80CB8EC) on a free panel beside MegaMan, above / below and left / right in turn (0x80CB93E, lists 0x80CBA20 / 0x80CBA2C; Blind / Confused or none free: a random panel of his area, 0x80CBA34); each forms for 45 / 40 / 35 / 30 (0x80CCD14), flashes 8 (panel lit), then strikes region 9 (its panel and the four beside it) for 20, elec; he waits for the last'),
    cover: v({ start: 24, hide: 60, count: [5, 5, 6, 6], ride: [240, 240, 300, 300], speed: [0.5, 0.6, 0.7, 0.8], back: [60, 60, 40, 40] }, 'rom-verified', 'attack 9 0x80FF2BC: animation 5 for 24, collision off, 60 frames, then 5 / 5 / 6 / 6 clouds t3 0x40 (his animation 0xD, region 1) for 240 / 240 / 300 / 300 frames (0x80FF3D4): placed one on each of his columns, the rest on free panels of them (0x80CDE3A, columns 0x80CDF60); each glides at 0.5 / 0.6 / 0.7 / 0.8 px a frame (0x80CD39C) and on every new panel snaps to it, hits again and turns toward MegaMan\'s row or column, one of the two at random (0x80CD60E), or any way when it is on him or CloudMan is Blind / Confused (0x80CD700); he rides one out of MegaMan\'s row and changes when it comes into it (0x80CDF68 / 0x80CDDA8); collision back, wait 60 / 60 / 40 / 40 (0x80FF068), animation 5 for 24, home'),
  },
  CosmoMan: {
    decision: v('state 0 (0x80FF784), counters A B C: C ≥ 2 → (A ≥ 2: HP below half → A = 0, 0xB comets) C = 0; else B ≥ 2 and A ≥ 2 → A = B = 0, C + 1, 9 planets; A < 2 → A + 1, move, then (state 4) wait 25 / 20 / 15 / 10 and (A < 2) state 8: a 25- or 5-frame guard window (t3 0x79 watching for hits, not while Blind / Confused) answered by 8 counter; else (A ≥ 2) A = 0 or A − 1 at random, B + 1 or + 2, 0xA planet drop', 'rom-verified', 'AI table 0x80FF728, decision 0x80FF758'),
    move: v({ vanish: 4, appear: 4, settle: [25, 20, 15, 10], window: [25, 5] }, 'rom-verified', 'attack 7 (shared mover, picker 0x810012A: a random panel of his other than his own); state 4 0x80FF898 waits 0x80FF8D4; state 8 0x80FF8D8 waits 0x80FF960 or 0x80FF964 at random with the watcher t3 0x79 (0x80D5638: HP 50, flags any hit on him)'),
    damage: v({ all: [80, 100, 200, 220] }, 'rom-verified', 'table 0x80FFA3C, the same for every attack (0x80FFA08; 5th entry DS); hit flags 0x80FFA68'),
    counter: v({ windup: 30, form: 10, mark: 20, end: 30, wait: 40, meteor: { fall: 8, linger: 10 } }, 'rom-verified', 'attack 8 0x80FFB5E: guard on (flag 1), animation 5, an effect 16 px ahead (0x80D7164) for 30; t4 0x45 (0x80E56CC) on MegaMan\'s panel: animation 0x13 for 10, the cross round it lit 20 (offsets 0x80E581C), then a meteor t3 0x85 (0x80D6DC8, his animation 0xA) drops from 40 px for 8 frames; on a valid panel: shake 20 and a region on each panel of the cross for 10 frames (0x80D6F08, 0x4050701), cracking the centre; 30, 30; guard off, idle 40'),
    planets: v({ count: 3, start: 60, gap: [53, 45, 45, 39], hp: [8, 12, 16, 20], speed: [1.5, 1.8, 1.8, 2.1], wait: 50, rows: [[1, 2, 3], [1, 3, 1], [2, 3, 1], [1, 3, 2], [3, 2, 1], [3, 1, 3]], pick: [[0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [2, 2, 2, 3, 3, 3, 1, 1, 1, 1, 1, 5, 5, 5, 5, 5], [4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5]] }, 'rom-verified', 'attack 9 0x80FFC40: to a random panel of his back column (0x8100172), animation 5 (counter window 10) for 60, then 3 planets 53 / 45 / 45 / 39 frames apart (0x80FFDD4), rows from pattern 0x810020C chosen by MegaMan\'s row and RNG & 15 (0x80FFDE0): t3 0x6C (his animation 0xB / 0xC, HP 8 / 12 / 16 / 20, rings region 5 = the panels above and below) with a guarded core t3 0x6D (region 1) at 1.5 / 1.8 / 1.8 / 2.1 px a frame (0x80D3728), each new column hitting again; shot down, the rings stop hitting but the core goes on; wait 50'),
    drop: v({ throwAt: 20, up: 30, mark: 10, from: 192, fall: 8, rest: 5, orbit: { radius: 20, turn: 16, frames: 32 }, exit: [2, 2.333, 2.8, 3.5], end: 25 }, 'rom-verified', 'attack 0xA 0x80FFE34: animation 6 for 20, 7 (counter window 0x10) for 3, then t3 0x70 (0x80D3BFC, his animation 0xE) 30 px ahead flies off ahead and up for 30, appears 192 px over MegaMan\'s panel (0x80D3FB8), lit 10, falls 8 px a frame and hits on landing; animation 0xF for 5, then circles the panel at 20 px for 32 frames (16 / 256 of a turn a frame, 0x80D3F82), hitting each panel it enters, then (0x80D3E96) leaves downward (direction 0x80D3EEC entry 0, Param2 = 0) at 2 / 2.33 / 2.8 / 3.5 px a frame (0x80D3EC8) without hitting; wait 25'),
    comets: v({ rise: 20, count: 15, gap: [15, 14, 13, 12], hp: 10, speed: [[4.1, 4.4, 4.7, 5], [3.4, 3.7, 4, 4.3]], aim: 4, end: 60 }, 'rom-verified', 'attack 0xB (HP below half) 0x80FFF18: to the middle of his back column (0x81001AC), animation 8 (counter window 10, sound 0x13A) rising, intangible at 10, animation 9; 15 comets (0x80FF894) 15 / 14 / 13 / 12 frames apart (0x81000E8): t3 0x74 (0x80D482C: his animation 0x10–0x12, guarded, HP 10) from 20 px ahead in a row other than the last two (0x8100220), straight at 4.1 / 4.4 / 4.7 / 5 px a frame or, 12 times in 16 (RNG & 15 ≥ 4), at 3.4 / 3.7 / 4 / 4.3 turning a row toward MegaMan at each panel centre when he is diagonally ahead (0x80D4AF6); land, idle 60'),
  },
  LarkMan: {
    decision: v('state 0 (0x8100388), counters A B C: B ≥ 2 → (C ≥ 3: RNG & 15 < 16 (0x81004A0, so always) → B = C = 0, 0xA swoop, then RNG & 15 < 0 / 2 / 4 / 8 (0x81004A8) → straight into 9 dive; else C < 3: B = 0, C + 1 or + 2 at random, 9 dive); else A ≥ 3 → A = 0, B + 1, 8 shot; else A + 1, move', 'rom-verified', 'AI table 0x810035C, decision 0x8100388'),
    move: v({ vanish: 11, appear: 11, wait: [16, 14, 12, 10] }, 'rom-verified', 'attack 7 0x81005E4: a random panel of his other than his own, animation 4 for 11, animation 3 for 11 with an afterimage (0x8100C7A); then wait 0x8100548 (+30 Blind / Confused)'),
    damage: v({ shot: [80, 100, 140, 200], dive: [120, 140, 180, 240], swoop: [80, 100, 140, 200] }, 'rom-verified', 'table 0x81005B8 (8, 9, 0xA); hit flags [30, 30, 30, 0]'),
    shot: v({ anim: 27, fireAt: 15, wait: 60, speed: [5.1, 5.4, 5.7, 6], turn: { 1: [7, 6, 6, 6], 2: [14, 13, 13, 12] }, rows: [[1, 1], [0, 2], [1, 1]] }, 'rom-verified', 'attack 8 0x81006DA: warps (11 + 11) to a panel in MegaMan\'s row (0x8100C10), animation 5 (counter window 10) for 27, at 12 left t3 0xB0 (0x80DC1C9, his animation 0xD) from his panel at 5.1 / 5.4 / 5.7 / 6 px a frame (0x80DC280), hitting each new panel; entering the back column (0x80DC4C8) it turns in a half circle round x −80, the back column\'s edge (0x80DC5C8: radius 12 px a row, swinging 12 px in; 0x80DC5AC: 128 / 17.3 / 18.3 / 19.4 / 20.4 = 7 / 6 / 6 / 6 frames, half the speed for two rows = 14 / 13 / 13 / 12) to MegaMan\'s row, or when it is already there to the next row (0x80DC5C0: top and bottom → middle, middle → top or bottom), and flies back (animation 0xC) off the field; Blind / Confused it flies straight on; wait 60'),
    dive: v({ vanish: 10, mark: 20, marks: [[0, -1], [0, 0], [0, 1], [1, -1], [1, 1], [2, 0], [3, -1], [3, 1]], pattern: [1, 2, 3, 4, 4, 4], start: [5, 6, 7, 8], frames: 5, loop: { radius: 31, frames: 12 }, appear: 10, wait: 60 }, 'rom-verified', 'attack 9 0x810083E: animation 4 for 10, invisible, for 20 frames (0x81008A0) the 8 panels of the path from table 0x8100CD0 round game column pattern … pattern + 3 are lit while timer bit 3 is clear (0x8100C9C: lit 5, dark 8, lit 7); t3 0xBA (0x80DD739, his animation 9 / 0xB) from game column 5 / 6 / 7 / 8 (0x80DDAF0, by MegaMan\'s column through 0x81008F0) over or under the field (row 0 or 4 at random), diagonally at 8 px and 4.8 px a frame (0x80DD858: a panel each 5 frames), hitting each new panel; 3 columns on it loops (0x80DDAFC: a 31 px circle round the middle row 20 px ahead, 13.67 / 256 of a turn a frame for 12 frames) and leaves diagonally back (0x80DDA00) off the field. His body follows it as a hit (collision 0x13 / 0x4D); then at home, animation 3 for 10, idle 60'),
    swoop: v({ vanish: 10, wait: 40, speed: [2, 2, 3, 3], radius: 128, behind: 168, appear: 10, idle: 40, rows: [[1, 2], [0, 2], [0, 1]] }, 'rom-verified', 'attack 0xA 0x81009F2: animation 4 for 10, invisible, wait 40; t3 0xBB (0x80DDD39 / 0x80DDEBE, his animation 9 → 0xA → 0xB) in MegaMan\'s row (Blind / Confused: another, 0x80DDF8C) from 168 px past him, swinging through a half circle of 128 px (2 / 2 / 3 / 3 / 256 of a turn a frame, 0x80DDFA8: 64 / 64 / 42 / 42 frames) to 88 px behind him, hitting each column it enters; his body follows it; then at home, animation 3 for 10, idle 40'),
  },
  GridMan: {
    decision: v('state 0 (0x8100E2C), counters A B C: A < 3 → A + 1, move (attack 7 on the side, 0x8100F14), then state 4 (0x8100F28): wait 50 / 45 / 40 / 35 (0x81010B8, +30 Blind / Confused), and if RNG & 15 < 10 (0x8100FAC) was rolled, the moment MegaMan is in his row with no block of his in it (0x8101168, not while flags 0xA200) → 8 dash; A = 3: B < 2 → A = 0, B + 1, 9 cube; B = 2: C < 3 → A = B = 0, C + 1, 0xA block drop; C = 3 → all 0, then HP ≤ 2/3 → 0xB roll, else nothing', 'rom-verified', 'AI table 0x8100DD8, decision 0x8100E08'),
    move: v({ vanish: 3, appear: 3, settle: 3, wait: [50, 45, 40, 35], cols: [4, 5], chance: 10 }, 'rom-verified', 'attack 7 0x81011C8 with picker 0x8101A78: an up / down / left / right neighbour (0x8101B24) in game columns 5–6 (0x8101B30), not the panel he came from; animation 4 for 3, 3 for 3, then 0'),
    damage: v({ dash: [40, 80, 120, 200], cube: [40, 80, 120, 200], drop: [60, 100, 160, 240], roll: [80, 120, 200, 300] }, 'rom-verified', 'table 0x8101140 (8 / blocks, 9, 0xA, 0xB); hit flags 0x8101164 = 0x14'),
    blocks: v({ at: [[3, 0], [3, 2]], hp: [50, 60, 70, 80], cols: [3, 4], start: [3, 7], watch: 240, wind: 26, speed: [4.5, 4.5, 6, 6], away: 240, back: 20, fade: 30, respawn: 480 }, 'rom-verified', 'battle start 0x8100FB4: two t1 0x18 (0x80BC9DC, his sprite, animation 7, HP 0x80BCA8C) at game (4, 1) and (4, 3) (0x8101038). After 3 / 7 frames, and again after each watch: to a random free panel of game columns 4–5 (0x80BD02C), 3 + 3 frames, then watch 240 frames (0x80BCC1C): MegaMan in its row → dash (0x80BCC8A): animation 8 for 26, animation 9 at 4.5 / 4.5 / 6 / 6 px a frame (0x80BCD94) hitting each new column (the dash damage) until it leaves the field or a broken panel; off the field 240 frames, back on its panel, 20, move. Destroyed: blinks 30, gone 480, back with full HP (0x80BCE1C / 0x80BCE7E). During the roll (0xB) they leave and come back after it'),
    dash: v({ wind: 26, speed: [4.5, 4.5, 6, 6], counter: 16, wait: 40 }, 'rom-verified', 'attack 8 0x81012AE: animation 5 for 26, then animation 6 (counter window 16, body hit 0x35) along his row at 4.5 / 4.5 / 6 / 6 px a frame (0x81013E0) hitting each new column until off the field or a broken panel; back on his panel, idle 40 (0x81010CC)'),
    cube: v({ settle: 10, anim: 21, throwAt: 11, wait: 80, hops: [3, 4, 4, 5], z: 64, flight: [20, 20, 20, 20, 30, 30, 30, 30, 30, 30, 30, 30, 40, 40, 40, 40], aim: [[8, 12], [8, 12], [10, 13], [10, 13]], exit: 30 }, 'rom-verified', 'attack 9 0x8101462: a move, 10, animation 0xA (counter window 16) for 21, at 11 a cube t3 0x94 (0x80D8E34, his animation 0xE) from his panel at 64 px, hopping 3 / 4 / 4 / 5 times (1 Blind / Confused): each hop 20 / 30 / 40 frames (0x80D90B0, RNG & 15), its landing panel lit when timer bit 3 is clear; target 0x80D90D0: RNG & 15 below 8 / 8 / 10 / 10 → MegaMan\'s panel, below 12 / 12 / 13 / 13 → a panel beside him (0x80D9244), else (or none) a random panel of his side (0x800B49C with (0, 0xA0): not the enemy side, not reserved — his four neighbours are reserved for the pick — and not the cube\'s own panel, his own included); each hop is thrown by math_getThrowSpeeds (0x80012CC) to land at z −8 under gravity 0.375 px a frame²; a landing (animation 0x10) on a panel hits, one on a missing panel ends it; then off the field in his row in 30; idle 80 (0x81010E0)'),
    drop: v({ settle: 10, anim: 24, throwAt: 9, wait: 90, rise: 30, lit: 30, from: 144, fall: 11, linger: 20 }, 'rom-verified', 'attack 0xA 0x81015C0: a move, 10, animation 0xB (counter window 16) for 24, at 9 a block t3 0x95 (0x80D9258, animation 0xE) 32 px ahead flies up (5 px forward, 12 px up a frame) for 30 (Blind / Confused: gone); then over a 2 × 2 square holding MegaMan (0x80D950E: its top-left one of his panel, up, left, up-left that fits), lit blinking 30, falls from 144 px (animation 0xF, speed 8 + 1 a frame: 11 frames), hits the 4 panels (0x80D94BC) with a shake of 20; gone 20 later; idle 90 (0x81010F4)'),
    roll: v({ wind: 60, speedX: [1.333, 1.481, 1.667, 1.905], speedY: [0.833, 0.926, 1, 1.143], dir: [-1, -1, -1, -1, -1, -1, -1, 0, 0, 1, 1, 1, 1, 1, 1, 1], stopHurt: [6, 8, 10, 12], wait: 60 }, 'rom-verified', 'attack 0xB 0x8101728 (HP ≤ 2/3): his blocks leave; to the middle of his back column (0x8101B34), animation 5 for 60; then animation 0xC rolling at 1.33 / 1.48 / 1.67 / 1.9 px a frame (0x8101C50) toward MegaMan, up / straight / down 7 / 2 / 7 in 16 (0x8101BDC) at 0.83 / 0.93 / 1 / 1.14 px a frame (0x8101C64), at each panel centre turning back unless in the middle row, hitting each new column, the screen shaking; stops at a broken panel or when hurt 6 / 8 / 10 / 12 since it began (0x8101994); reaching MegaMan\'s back column (Blind / Confused: none) a hit area 1 (0x8016324: all of MegaMan\'s area, t3 3 0x80C4D8A) and a crash; back home, idle 60 (0x8101108)'),
  },
  // ---- BN4 boss Navis (each its own t1 object; AI data at +0x58: decision state +0x64, attack vars +0x70) ----
  Roll: { // t1 0x1D 0x80BC0E4, AI list 0x80BC184
    decision: v('state 0 (0x80BC204), counters A B: A < 2 → A + 1, 9 move; B < 4 → A + 1, 0xB line up with MegaMan, then (0x80BC252) A = 0, B + 1: lined up and RNG & 15 table 0x80BC288 = 0 (13 in 16) → 8 arrow, else (3 in 16, or not lined up) 7 warp strike; B = 4 → A = B = 0 and, with fewer than 2 of her viruses out (slots +0x60 / +0x64), 0xA summon', 'rom-verified', 'decision 0x80BC1C0'),
    move: v({ vanish: 3, appear: 3, wait: 45, dodge: 15, dodgeWait: 50 }, 'rom-verified', 'attack 9 0x80EFB60: to a free panel of her side in another row (0x80F0012), animation 4 for 3, 3 for 3; MegaMan in her row (0x80F0078, not Blind / Confused) → animation 0xF with a flash (0x80E3AD8 → t4 0x17: 30 frames of sparkles, effect 0x2E, ± 15 px round her 24 px up; sound 0x96) for 15 and away again, idle 50; else idle 45'),
    lineUp: v({ vanish: 3, appear: 3 }, 'rom-verified', 'attack 0xB 0x80EFEC8 with picker 0x80BC35E: a free panel of her side in MegaMan\'s row'),
    arrow: v({ wind: 10, counter: 20, hold: 6, wait: 30, speed: [4, 5, 5.5, 6], range: 8, damage: [30, 60, 120, 200] }, 'rom-verified', 'attack 8 0x80EFA9A: animation 7 (counter window 20) for 10, then an arrow t3 0xB record 6–9 (0x80CE5B0: sprite 0x0C/0x10, 4 / 5 / 5.5 / 6 px a frame, 8 panels) from 8 px ahead, 36 up; held 6, idle 30'),
    strike: v({ vanish: 3, appear: 3, wait: [30, 25, 20, 15], wind: 6, counter: 10, gap: 15, hitFlags: [1, 1, 3], damage: [10, 20, 40, 70] }, 'rom-verified', 'attack 7 0x80EF87C: to the panel in front of MegaMan (0x80EFF98, it must be free), animation 4 / 3 for 3 + 3, wait 30 / 25 / 20 / 15, animation 0xA (counter window 10) for 6 with her attachment (t3 2 record 7: sprite 0x0C/0x0F), then 3 one-frame hits on the panel ahead (t3 3 0x80CD7E2: Param 0x4050001 → region 1; r7 1, 1, 3 is the collision\'s hit flags +0xC, 0x80129AC — not a region) 15 frames apart; away home 3 + 3. Blind / Confused: any free panel of the field but that one (0x800A000)'),
    summon: v({ vanish: 3, appear: 3, cast: 15, hide: 10, away: 60, wait: 30, lists: [[1], [2, 14], [3, 15, 57], [4, 16]], slots: 2 }, 'rom-verified', 'attack 0xA 0x80EFD06: to a free panel of her back column (0x80F00A4), animation 0xF (counter window 10, flash, sound 0x96) for 15, hidden 10, then a virus (0x80F00F4: enemy from her version\'s list 0x80BC3D8 in turn — 1 Mettaur; 2 MettEX, 14 BillyEX; 3 Mettaur2, 15 Silly, 57 Hellody; 4 Mett2EX, 16 SillyEX — on a random free panel of her side); hidden 60, back with a flash, idle 30'),
  },
  GutsMan: { // t1 0xA 0x80B73C8, AI list 0x80B7458; palette 2 for SP (0x800B950)
    decision: v('state 0 (0x80B74D0), counter A against 5 / 4 / 3 / 2 (0x80B75B4): below → A + 1 (Blind / Confused: only 6 in 16), 7 move (a random free panel of his side, 0x800F734; immobilised: stays), then (0x80B75BC) RNG & 15 < 2 → 8 slam. At the limit: the panel in front of MegaMan on his side → RNG & 15 < 16 / 12 / 8 / 8 (0x80B75B8): A = 0, a move to the first free panel of MegaMan\'s row from MegaMan\'s side (0x80F0782; Blind / Confused a random one) and 9 punch; else (or MegaMan farther back) → (HP ≤ half: 8 slam first) a move into MegaMan\'s row 3 or more panels in front of him (0x80F080C; none → no attack) and 0xA machine gun, A = 0', 'rom-verified', 'decision 0x80B7484'),
    move: v({ vanish: 3, appear: 3, wait: [50, 42, 36, 30] }, 'rom-verified', 'attack 7 0x80F0434: animation 4 for 3 (intangible), 3 for 3, idle (0x80B73AC)'),
    slam: v({ anim: 40, hitAt: 20, idle: 30, counter: 20, cracks: [1, 2, 3, 3], shake: 40, rocksAfter: 30, damage: [20, 80, 160, 200], rock: { from: 160, gravity: 0.0625, hitBelow: 30 } }, 'rom-verified', 'attack 8 0x80F050A: animation 0xA (counter window 20) for 40; at 20 a hit on the panel ahead (t3 3) and t3 0x1C (0x80D055C, if that panel stands): sound 0xA2, shake 40, 1 / 2 / 3 / 3 random panels of MegaMan\'s side cracked (0x80D05FE); 30 later rocks t3 0x1D (0x80D08BC, sprite 0x10/0x0E) from 160 px falling 0.0625 px a frame² faster each frame, hitting below 30 px: one on MegaMan and two on random free panels of his side (0x80D06BE), Blind / Confused three random (0x80D0740); idle 30. Damage 0x80B73BC'),
    punch: v({ wait: 8, anim: 20, hitAt: 8, after: 20, counter: 20, damage: [30, 120, 240, 300], fist: { speed: 4, panels: [0, 2, 8, 8], palette: [0, 0, 0, 2] } }, 'rom-verified', 'attack 9 0x80F05BA: 8, animation 0xF for 20 (counter window 20 at 8): V1 a hit on the panel ahead (t3 3, hit flags 0x21, sound 0xA4); V2–SP a fist t3 0x1E (0x80D0A74, records 0x80D0A60: sprite 0x0C/0x04 animation 1, 4 px a frame, 2 / 8 panels, SP palette 2) from the panel ahead, hitting each panel it enters; 20 more. Damage 0x80B73B0 × 2'),
    gun: v({ wind: 16, shots: 5, every: 10, fireAt: 3, after: 10, counter: 20, damage: [5, 15, 30, 50], shot: { speed: 20, panels: 3, z: 28 } }, 'rom-verified', 'attack 0xA 0x80F069A: animation 7 for 16, counter window 20, then 5 times animation 7 for 10 with a shot at 3 (sound 0xA7): t3 0xB record 5 (sprite 0x10/0x15, 20 px a frame, 3 panels) from the panel ahead, 28 up; 10 more. Damage 0x80B73C4'),
  },
  WindMan: { // t1 0x30 0x80C3234, AI list 0x80C32F4; palette 4 for SP (0x800B950 k = 3)
    decision: v({ limit: 3, attack8: [5, 6, 7, 8], gun9: 2, wait: [60, 50, 40, 30], dazedWait: 30, preWait: [90, 65, 50, 40] }, 'rom-verified', 'state 0 0x80C3390: counter A below 3 → RNG & 15 < 5 / 6 / 7 / 8 (0x80C3414): A + 1 and state 4, else a move (back two columns, 0x80F0EA6) with idle 60 / 50 / 40 / 30 (0x80C3418; +30 Blind / Confused), A + 1 on RNG bit 4; A at 3 → A = 0 and B below 2: B + 1, state 8; else B = 0, state 0xC. States 4 / 8 / 0xC first move (wait 90 / 65 / 50 / 40, 0x80C3494 / 0x80C34F0 / 0x80C3544), then attack 8 (rounds 1; 3 when HP ≤ half and RNG bit 1), 9, or (0xC: to the middle row of his back two columns, 0x80F0F1C; only if he moved) 0xA'),
    wind: v({ every: 13, rows: [1, 0, 2] }, 'rom-verified', 'his wind t4 0x41 (0x80E68F8, made at every decision if gone; ended when he flinches, list 3 0x80C3320): a gust t3 0x49 every 13 frames (0x80E687C: 12-frame wait, then the next), rows middle → top → bottom (counter 3 → 1); mode 0 (Wind) starts on the front panel of MegaMan\'s area (object_getClosestPanelMatchingRowFiltered from the far edge, 0x80E6950) and blows toward his back, mode 1 (Fan) starts one panel further back and blows toward WindMan; 10 px a frame (t3 0x49 0x80D6724), hit modifier 8 / 4 → MegaMan slides back / forward as far as he can. Attack 8 sets mode 0, attack 9 a random mode, attack 0xA mode 1'),
    move: v({ vanish: 3, appear: 3 }, 'rom-verified', 'attack 7 0x80F0AF8: animation 4 for 3 (intangible), 3 for 3, idle for the wait; random free panel of his back two columns (0x80F0F00 / 0x80F0F0D, his own panel excluded)'),
    whirl: v({ period: [19, 16, 13, 13], speed: [4, 4.5, 5, 6], hp: 10, z: 16, after: 61, damage: [40, 80, 120, 200] }, 'rom-verified', 'attack 8 0x80F0BCE: rows shuffled (ShuffleByteList), a whirlwind t3 0x63 (0x80D9C58: sprite 0x10/0x2A, 10 HP, hit flags 0) in each from beyond the right edge (x 140), one every 19 / 16 / 13 / 13 frames (0x80C348C low byte + 1), 4 / 4.5 / 5 / 6 px a frame (high byte << 12), 1 or 3 rounds of 3, then 61 frames. Damage 0x80C3488'),
    hook: v({ lead: 20, counter: 20, gap: 31, animAt: 23, end: 41, speed: [1, 1.5, 2, 3], hp: 40, z: [20, 16], damage: [40, 80, 120, 200] }, 'rom-verified', 'attack 9 0x80F0C9E: random wind mode, 20 frames, counter window 20; two hook winds t3 0x65 (0x80D9FA0: sprite 0x10/0x2B, 40 HP, hit flags 3) from the panel ahead 31 frames apart (animation 7 from frame 23 of each), the first starting up a row, the second down; then 41 frames. Each: 5 frames, one row up / down, along the row until level with MegaMan, then the other way vertically off the field, 1 / 1.5 / 2 / 3 px a frame (0x80C34EC / 16). Damage 0x80C34E8'),
    loop: v({ lead: 51, shots: 3, anim: 16, fireAt: 5, gap: 31, end: 51, counter: 20, speed: 3, damage: [40, 80, 120, 200] }, 'rom-verified', 'attack 0xA 0x80F0DC4: wind mode 1 (Fan), 51 frames; 3 × (animation 0x10 for 16 with counter window 20, at 5 a loop wind t3 0x67 (0x80DA430: sprite 0x10/0x2F, hit flags 3, gone on any hit) from the panel ahead), 31 frames between; then 51. Each: 3 px a frame — one row down, along the row to the first panel of MegaMan\'s area, up to the top row, then back across off the field. Damage 0x80C3540'),
  },
  FireMan: { // t1 0xC 0x80B7DB4, AI list 0x80B7E5C; palette 2 for SP (0x800B950 k = 5); head flame t1 0x57 (Param 0x810)
    decision: v({ limit: 5, bombs: 2, wait: [30, 25, 20, 20], dazedWait: 30, again: 4, ringAfter: 2 }, 'rom-verified', 'state 0 0x80B7EF8, counters A (+8) / B (+9): A < 5 → RNG & 15 < 2: A + 1 and the fire bombs (to a random free panel of his back column first, 0x80F1D4C); else a move to a random free panel of his side (0x800F734; immobilised: stays) with idle 30 / 25 / 20 / 20 (0x80B81AC; +30 Blind / Confused), A + 1 on RNG bit 3. A ≥ 5: HP > half → A = 0, flamethrower; HP ≤ half → B < 2: B + 1 (not V1), RNG & 15 ≤ 4 → A − 3 and flamethrower, else A = 0 and fire towers; B = 2 → B = 0 and the fire ring. Flamethrower / towers first move into MegaMan\'s row (0x80F1CB2: a free panel of his side in that row, else the middle row, else the other); the ring to the front-most free panel of his middle row (0x80F1D98; Blind / Confused / immobilised: no ring)'),
    move: v({ vanish: 3, appear: 3 }, 'rom-verified', 'attack 7 0x80EDD2E: animation 4 for 3 (intangible), 3 for 3, idle for the wait'),
    bombs: v({ throws: 2, each: 22, throwAt: 10, after: 41, counter: 20, flight: 60, gravity: 0.1875, z: 34, flame: 60, damage: [10, 40, 80, 100] }, 'rom-verified', 'attack 8 0x80F1810: 2 × (animation 6 for 22, counter window 20, at 10 a fire bomb t3 0x1F 0x80D0BBC — sprite 0x0C/0x02, 60 frames thrown from 34 up, math_getThrowSpeeds gravity 0x3000; on landing a hit on its panel and a flame t3 0xA 0x80CE4D0 there for 60 frames, sprite 0x0C/0x11, gone on a hit; none on a missing panel); the first at MegaMan, the second at a random panel of his side but that one and its four diagonals (0x80F1B70); then 41. Damage 0x80B7DB0'),
    flamethrower: v({ aim: [23, 19, 15, 11], counter: 20, blaze: 61, flames: 5, step: 4, life: 60, damage: [20, 80, 160, 200] }, 'rom-verified', 'attack 9 0x80F18F4: animation 0xF (counter window 20) for 23 / 19 / 15 / 11 (0x80B7D98 + 1); animation 0xA for 61: flames t3 9 (Param 0xF03C05: 5 flames, 60 frames each) from the panel ahead along the row, each lighting the next a panel on (the 4 frames are the flame sprite\'s, as for FireSoul); sound 0xA8 every 16. Damage 0x80B7D9C'),
    towers: v({ aim: [23, 19, 15, 11], counter: 20, counterAt: 10, after: [31, 31], life: 80, next: [24, 22, 20, 20], damage: [20, 80, 160, 200] }, 'rom-verified', 'attack 0xA 0x80F19D6: animation 7 for 23 / 19 / 15 / 11 (0x80B7DA4 + 1; counter window 20 at 10); a fire tower t3 0x1A 0x80D014E (records 0x80D013C by 0x80B7DA8 0 / 1 / 2 / 2: sprite 0x10/0x0A, 80 frames, the next after 24 / 22 / 20, rows step 1 toward MegaMan) on the panel ahead, each lighting the next a panel on, a row nearer MegaMan\'s row, while the panel stands; gone on a hit; then 31 + 31. Damage 0x80B7DA0'),
    ring: v({ lead: 51, counter: 20, fireAt: 10, anim: 31, after: 51, every: 10, cells: [[0, 0], [0, -1], [1, -1], [2, -1], [2, 0], [2, 1], [1, 1], [0, 1]], rise: 3, burn: 90, damage: [30, 100, 200, 240] }, 'rom-verified', 'attack 0xB 0x80F1AAC: 51 frames; animation 0x10 (sound 0xC0, counter window 20) and at 10 t3 0x21 0x80D0FFC on the panel ahead (if it stands): every 10 frames a flame t3 0x19 (0x80CFF80: sprite 0x10/0x0A, 3 frames, its hit for 90 until it lands one, 3 more) at the next of 8 cells around the panel two ahead (0x80D10A0, clockwise from the panel ahead), on standing panels; 31 frames from the animation, then 51. Damage 0x80B7DAC × 2'),
  },
  ThunderMan: { // t1 0x32 0x80C37F4, AI list 0x80C38A4; palette 4 for SP (0x800B950 k = 6)
    decision: v({ movesBeforeCharge: 5, chargesBeforeBolts: 2, rows: [[1, 2, 2, 2, 1, 2, 2, 2], [0, 2, 0, 2, 0, 2, 0, 2], [0, 1, 0, 0, 0, 1, 0, 0]], wait: { edge: 30, middle: 50, dazed: 40 } }, 'rom-verified', 'decision 0x80C38F0, counters A (+0x7C) / B (+0x7D): A ≥ 2 → A = 0, 8 thunderbolts (not when immobilised); else B ≥ 5 → (not Blind / Confused / immobilised, 0x80C3A96; a free panel in MegaMan\'s row, 0x80C3A44) A + 1, B = 0, 9 charge; else B + 1 (below 5) and 7 move. Moves stay in his back column (0x80C398C): row from 0x80C3A18 by his row and RNG & 7 (top: middle 2 in 8, else bottom; middle: top / bottom; bottom: top 6 in 8, else middle), then the other row (0x80C3A34), else stays; idle 50 on the middle row, 30 on the others (0x80C3966), +40 Blind / Confused. So: 5 moves, charge, 5 moves, charge, thunderbolts'),
    move: v({ vanish: 3, appear: 3 }, 'rom-verified', 'attack 7 0x80F20FC: animation 4 for 3 (intangible), 3 for 3, idle for the wait'),
    bolts: v({ lead: 30, every: 30, count: 3, after: 30, end: 20, counter: 10, warn: 33, life: 20, damage: [50, 100, 150, 200] }, 'rom-verified', 'attack 8 0x80F21B0: a move (as 7), idle 30; animation 0xA (counter window 10) and 3 thunderbolts 30 frames apart at MegaMan\'s panel (Blind / Confused: any panel), then 30 and idle 20. Each t3 0x71 (0x80DB540): its panel flashes 4 frames in 8 for 33 frames, then the bolt (sprite 0x14/0x14, random flip, sound 0x143, effect 0x47) hits its panel for 20 frames, elec, until it lands a hit. Damage 0x80C3ACC + 4; high half 30 = the stamina-damage byte (BattleObject +0x2E → collision +5; BN6 collision +7, sub_3007692: added to the target\'s +0x8E / +0x90 counters, a counter hit when its counter window is open) — no effect on MegaMan here'),
    charge: v({ vanish: 3, appear: 3, cycles: 4, cycle: 8, counter: 15, beam: 12, end: 13, idle: 20, damage: [50, 100, 150, 200] }, 'rom-verified', 'attack 9 0x80F22FC: to the front-most free panel of his side in MegaMan\'s row (0x80C3A44), animation 7 for 33 (4 × 8: the 5 panels ahead flash 4 frames of each 8; counter window 15 at the last); t3 0x70 (0x80DB3F8: sprite 0x10/0x2E 92 px ahead, sound 0xAD) puts t3 3 hits (Param 0x4050301: elec) on every panel ahead in the row for 12 frames; 13 frames, idle 20, then back to the panel he left (animation 4 / 3) and its idle. Damage 0x80C3ACC; high half 20 = the stamina-damage byte (see bolts)'),
    cloud: v({ path: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [4, 1], [4, 2], [3, 2], [2, 2], [1, 2], [0, 2], [0, 1]], start: 4, speed: [1, 1.3125, 1.625, 2], shotWait: [40, 30, 25, 20], shotSpeed: [3, 3.5, 3.5, 4], flash: 30, damage: [20, 40, 60, 80] }, 'rom-verified', 'his cloud: t1 0x33 0x80C3AF0 (made at the start, damage 0x80C3888) drives t3 0x6A (0x80DAA90: sprite 0x10/0x2D, no element) round the panels of game columns 1–5 (0x80C3D58: his side mirrored for MegaMan), from node 4, 1 / 1.31 / 1.63 / 2 px a frame (0x80C3D74), turning back when the next node\'s panel holds a support object (flags 0x3800000: neutral / enemy / ally support object, PanelData +0x14), gone after 60 frames on one panel; it hits the panel it enters. Lined up with MegaMan (row or column) and no shot out, it fires t3 0x6F (0x80DB3D0: sprite 0x10/0x11, elec): waits 40 / 30 / 25 / 20 (0x80DAC20), then flies toward him 3 / 3.5 / 3.5 / 4 px a frame (0x80DAC0C) until it hits or leaves the field; the cloud flashes (animation 1) 30 frames'),
  },
  MetalMan: { // t1 0x3F 0x80C7868, AI list 0x80C7924; palette 4 for SP (0x800B950 k = 6); flags 0x20030 (SuperArmor, AirShoe, FloatShoe)
    decision: v({ limit: 3, every: 2, wait: [50, 42, 34, 30] }, 'rom-verified', 'decision 0x80C79E0, counters A (+0x7C) / B (+0x7D): after the punch (flag +0x6D, 0x80C7B48) → 0xB gear reset, A = 0. A ≥ 3: HP > half → 0xB, A = 0; HP ≤ half → the punch 0xA if he can step in front of MegaMan (0x80C7B5A; never V1), else 0xB. A < 3: B ≥ 2 → RNG bit 0 → 8 metal blade (0x80C7AF0) or 9 rocket fists (0x80C7A90), A + 1, B = 0; else B + 1 and 7 move (a random free panel of his side but his own, idle 50 / 42 / 34 / 30 from 0x80C7AEC). Damage 0x80C7CD4: table 0x80C7D08 (even bytes as is, odd bytes (b − 1) × 2) — blade / fists 30 / 60 / 120 / 200, punch 50 / 100 / 200 / 300, gears 30 / 60 / 120 / 200'),
    move: v({ vanish: 3, appear: 3 }, 'rom-verified', 'attack 7 0x80F3A04: animation 4 for 3 (intangible), 3 for 3, idle for the wait'),
    blade: v({ wind: 25, anim: 60, throwAt: 9, counter: 15, speed: [4, 4.5, 5, 6], z: 16, paths: [[[0, 0], [0, 2], [5, 2, 'on']], [[0, 1, 'on']], [[0, 2], [0, 0], [5, 0, 'on']]], damage: [30, 60, 120, 200] }, 'rom-verified', 'attack 8 0x80F3AB4: to a random free panel of his side off the middle row (gear layout 0) or on it (layout 1) (0x80C7AF0); animation 7 for 25, animation 0x10 (counter window 15) for 60, at 9 a metal blade t3 0x8F (0x80DF128: sprite 0x0C/0x09, 16 up, 4 / 4.5 / 5 / 6 px a frame, 0x80DF2F4) along the path for his row (0x80DF318: top → MegaMan\'s back corner, down the back column, then back along the bottom row off the field; middle → straight across; bottom → mirrored; bit 0x20 nodes are passed through); gone when it meets a support object'),
    fists: v({ wind: 25, throws: 3, every: 10, end: [50, 40, 30, 20], rise: 8, top: 160, wait: 60, near: 3, warn: 30, fall: 16, flash: [45, 10, 5], damage: [30, 60, 120, 200] }, 'rom-verified', 'attack 9 0x80F3BAA: a move (as 7), idle 25, animation 8 three times 10 apart, each throwing a rocket fist t3 0x90 (0x80DF36C: sprite 0x0C/0x49 animation 0, from 48 up rising 8 px a frame to 160), then idle 50 / 40 / 30 / 20 (0x80F3CDC). 60 frames after it leaves the top the fist picks MegaMan\'s panel, or 3 times in 16 (0x80DF4A4) a free panel next to him (region 0xA), and t3 0x56 (0x80D85AA, record 2–5: sprite 0x0C/0x49 animation 1) marks it (t4 0x35: lit 5 of every 10 frames for 45) for 30 frames, then falls 16 frames from 256 px behind and up, effect 6, a one-frame hit'),
    punch: v({ vanish: 3, appear: 3, cycles: 4, cycle: 8, anim: 60, hitAt: 4, counter: 10, quake: 20, shake: 40, damage: [50, 100, 200, 300] }, 'rom-verified', 'attack 0xA 0x80F3CE0: to the panel in front of MegaMan (0x80C7B5A; Blind / Confused: a random free panel, 0x80C7BD0), animation 0xF (sound 0xB7) while the panel ahead flashes 4 × 8 frames; animation 0xA (counter window 10) for 60, at 4 a hit on the panel ahead (t3 3 Param 0x15050A01); if it stands: crack it (0x8009BAC), effect 0x47, shake 40, sound 0xA2, and for 20 frames (+0x70, 0x80C7C98) a zero-damage hit with status 0x40 (status group 4: held 2 frames, renewed each frame) on MegaMan\'s area (0x80C7CCC by side: 0x3C05FF81 for his side → region 0x81 = filter entry 1 of 0x8012618 (BN6 byte_8019C34): every panel without flag 0x20, i.e. MegaMan\'s whole area; byte 0xFF = no hit effect); then back to his panel. The next decision is the gear reset'),
    gears: v({ speed: 0.5, hp: 50, damage: [30, 60, 120, 200] }, 'rom-verified', 'two MetalGears t3 0x76 (0x80DC006 → 0x80DBD94: sprite 0x10/0x33, 50 HP, mode 2) from the start at game (3, 2) and (4, 2); each rolls 0.5 px a frame along its row inside the area it stands in (panel ownership), turning at the edge, a missing panel or a support object; contact hit. 0xB gear reset (0x80F3EB6 → t4 0x65 0x80E9200): screen dim with the enemy attack-name window (0x8016454 → 0x801650C, text 0x17C = "GearChng", chip-name archive 2 at 0x748C14), the gears re-placed by layout +0x64 (toggled each time): 0 → middle row, the front panel of each area; 1 → both in MegaMan\'s area, top and bottom row, one at his back and one at his front (sides swapped each time, +0x6C); 20 frames'),
    reset: v({ fade: 16, name: 49, fadeOut: 18, after: 20 }, 'rom-verified', 'attack 0xB gear reset t4 0x65 (0x80E9200): time stop (0x8007A74); fade 0x8005AFC(0x3C, 4) 16 frames; the enemy attack-name window, text 0x17C "GearChng" (0x8016454 → window 0x8014934: 9 in, held to 30, 9 out, flag 0x100 cleared) 49; the gears go (0x80C7C42), next frame the new ones (0x80C7C74) and sound 0xA0; fade back (0x38, 4) 18; time resumes. Then his 20'),
  },
  JunkMan: { // t1 0x47 0x80C91A8, AI list 0x80C9248; palette 4 for SP (0x800B950 k = 0xA)
    decision: v({ limit: 4, wait: [70, 60, 50, 40], dazedWait: 30 }, 'rom-verified', 'decision 0x80C92C8 (+0x7C A): A ≥ 4 → A = 0 and HP ≤ half with RNG bit 0 clear → 9 junk press (needs MegaMan\'s row in his back column free, 0x80C9438), else 8 junk throws; else A + 1 (Blind / Confused: only half the time) and 7 move. Moves (0x80C934C) go up or down a row in his back column (direction +0x72, random at the start, reversed at the edges or a blocked panel), idle 70 / 60 / 50 / 40 (0x80C9430; +30 Blind / Confused). Damage 0x80C9588 (as MetalMan\'s): throws 40 / 80 / 120 / 200, press 60 / 120 / 180 / 300, junk 40 / 80 / 120 / 200'),
    move: v({ vanish: 3, appear: 3 }, 'rom-verified', 'attack 7 0x80F401C: animation 4 for 3 (intangible), 3 for 3, idle for the wait'),
    junk: v({ every: 30, pause: 250, appear: 21, speeds: [2, 3, 3.75], hp: 1, brokenHp: 10, brokenSpeed: 0.75, reuse: [1, 0, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 0, 1, 1] }, 'rom-verified', 'every 30 frames (0x80C9570; 250 after an attack starts, +0x64) 0x80C94AE drops a junk t3 0x96 (0x80DFD54: sprite 0x10/0x3C, 1 HP) on game column 5 of a row with no junk: the row used three drops ago when free and 0x80C9578[RNG & 15] is set, else a random free row. It appears for 21 frames, then flies at MegaMan 2 / 3 / 3.75 px a frame (random, 0x80DFF34), gone on a hit or off the field; shot once it breaks (animation 2, 10 HP, 0.75 px a frame)'),
    throws: v({ idle: 20, every: 30, base: 3, counter: 10, after: 30, ahead: 48, z: 18, vy: 1, vx: 4 }, 'rom-verified', 'attack 8 0x80F40CC: a move (as 7), idle 20, then 3 / 4 / 5 / 6 throws (3 + version) 30 frames apart: animation 0x12, counter window 10, sound 0xC0, t3 0x97 (0x80DFF8C: sprite 0x10/0x3B, 48 px ahead, 18 up): after its opening frames it drifts 1 px a frame toward MegaMan\'s row (re-aimed each row, stopping at an edge row), then flies at 4 px a frame; then idle 30'),
    press: v({ charge: 40, lift: 5, anim: 50, counter: 16, shakeAt: 22, shake: 40, ahead: 48, speed: 10, damage: [60, 120, 180, 300] }, 'rom-verified', 'attack 9 0x80F4200: to MegaMan\'s row in his back column; animation 7 for 40; animation 0xA to its end (sound 0x14B); animation 0xF, counter window 16, t3 0x98 (0x80E018C: sprite 0x10/0x3A) sweeping the row from 48 px ahead at 10 px a frame: each panel it reaches flashes and takes a hit (t3 3 Param 0x6050A01) and the panel before keeps a hit (t3 0x9B) until the attack ends; 50 frames, shake 40 at 22 (sound 0xA2)'),
  },
  AquaMan: { // t1 0xD 0x80B820C, AI list 0x80B82A8; palette 2 for SP (0x800B950 k = 0xB); head water t1 0x5C Param 1
    decision: v({ limit: 5, wait: [60, 50, 40, 30], dazedWait: 60 }, 'rom-verified', 'decision 0x80B82FC (+0x6C A, +0x6D B): B ≥ 5 → B = 0, 9 big water bomb from where he stands; A ≥ 5 → A = 0, and with no faucet out (0x80F4970) a move to his back column (0x80F1D4C) and 0xA faucets; else RNG bit 1 clear → B + 1, a move to 2 panels in front of MegaMan (0x80F484C: his row, MegaMan x + 2, or further back) and 8 small water bomb; RNG bit 1 set → a move to a neighbouring panel that isn\'t the one he came from (0x80F478A: up, down, left, right), idle 60 / 50 / 40 / 30 (0x80B84EC; +60 Blind / Confused), A + 1 on RNG bit 2. Blind / Confused moves: a random free panel of his side; immobilised: none'),
    move: v({ vanish: 3, appear: 3 }, 'rom-verified', 'attack 7 0x80F4434: animation 4 for 3 (intangible), 3 for 3, idle for the wait'),
    small: v({ aim: 17, counter: 16, throwAnim: 11, idle: 21, ahead: 24, z: 12, vx: 2.8, flight: 21, region: [[0, 0], [1, 0]], damage: [20, 80, 160, 200] }, 'rom-verified', 'attack 8 0x80F450E: animation 0xF (counter window 16) for 17; animation 7 and a small water bomb t3 0x23 (0x80D1420 → 0x80D12BC: sprite 0x10/0x0F, aqua, from 24 px ahead and 12 up, 2.8 px a frame for 21 frames) landing 2 panels ahead: region 2 (0x80D1410[0]: that panel and the one behind it) if the panel stands; 11 frames, idle 21. Damage 0x80B81F8'),
    big: v({ anim: 16, counter: 20, throwAt: 3, idle: 21, flight: 60, z: 16, level: [0, 1, 2, 2], second: 10, splash: [[], [[0, -1], [0, 1], [1, 0], [-1, 0]], [[0, -1], [0, 1], [1, 0], [-1, 0], [1, -1], [-1, 1], [1, 1], [-1, -1]]], damage: [20, 80, 160, 200] }, 'rom-verified', 'attack 9 0x80F45EC: animation 6 (counter window 20, sound 0x90) for 16; at 3 a big water bomb t3 0x24 (0x80D1658 → 0x80D1448: sprite 0x0C/0x02, aqua, 60 frames thrown at MegaMan\'s panel from 16 up, gravity 0x3000): on landing a hit on that panel and it cracks (0x8009AEC); 10 frames later a splash (0x80D1648 by level 0 / 1 / 2 / 2 from 0x80B8208): none / the 4 neighbours (region 0xA) / all 8 (region 0x10); idle 21. Damage 0x80B8204'),
    faucets: v({ anim: 51, at: 38, idle: 21, hp: 50, two: [[80, 5, 80], [80, 85, 0]], one: [110, 5, 0], single: [0, 4, 8, 8], loops: 3, charge: 30, spray: 60, second: 8, stop: 5, damage: [20, 80, 160, 200] }, 'rom-verified', 'attack 0xA 0x80F46A0: animation 0xA for 51, at 38 (no faucet out) faucets t3 0x27 (0x80F48C8 → 0x80D1BF4 → 0x80D1944: sprite 0x10/0x10, 50 HP, aqua): usually two — on the front panel of his area in the top and bottom rows; V2 4 in 16, V3 / SP 8 in 16 (0x80B84A0) one on the front panel of MegaMan\'s area in the middle row. Each: after 5 + Param byte 1 frames, 3 × (Param byte 0 frames waiting, animation 5 for 30, a spray — t3 3 hits on the panel ahead for 60 and, from 8, the one after for 52 (sound 0xA1) — animation 4 for 5), then Param byte 2 frames and gone. Params: top 0x500050, bottom 0x5050 (so they alternate), single 0x6E. Idle 21. Damage 0x80B8200'),
  },
  WoodMan: { // t1 0x46 0x80C8EC0, AI list 0x80C8F54; palette 4 for SP (0x800B950 k = 0xC)
    decision: v({ limit: 2, wait: [60, 40, 30, 20], dazedWait: 30, shoot: 6, rounds: [1, 1, 3] }, 'rom-verified', 'decision 0x80C8FA0 (+0x6C A, +0x6D B, sub-step +0x65): step 0 — A < 2 → a jump to a random free panel of his side (0x80C9034: idle 60 / 40 / 30 / 20 from 0x80C9088, +30 Blind / Confused) and A + 1 (Blind / Confused: RNG bit 0), then step 4; A ≥ 2 → the big jump 9 (rounds 1 / 1 / 3 as B goes 0 → 1 → 2, B + 1 mod 3), A = 0. Step 4 — RNG & 15 < 6 → a jump into MegaMan\'s row (0x80C9120: a random free panel of his side in that row, idle 20) and then 0xA leaf shots (idle 30); else back to step 0. Immobilised: he stands 60 (attack 7)'),
    jump: v({ crouch: 6, air: 35, land: 9, shake: 15 }, 'rom-verified', 'attack 8 0x80F4C00: animation 4 for 6, a 35-frame jump (x 0x12492 and y 0xAF8A a panel a frame, z 8.5 up, gravity 0.5; hit off while in the air), landing: shake 15, sound 0xA2, animation 3 for 9 and — with no log out (+0x6F count) — a log spawner t3 0x94; then his idle'),
    logs: v({ rows: [1, 2], second: 10, gap: [20, 30, 40], from: 40, settle: 20, speed: [1, 1.5, 2, 2], hp: 50, pause: 20, stuck: 600, damage: [30, 60, 120, 200] }, 'rom-verified', 'log spawner t3 0x94 (0x80DFA38 → 0x80DF9B0): a log t3 0x95 (0x80DFCA4 → 0x80DFA78: sprite 0x10/0x20, 50 HP, no element) from beyond his edge on game row 2 or 3 (random), falling from 40 to 20 up (2 px a frame), then rolling toward MegaMan at 1 / 1.5 / 2 / 2 px a frame (0x80DFB38); region 0x18 = its panel and the one above (two rows), hit set on entering a panel; it pauses 20 frames when hit, stops at support objects (0x33800000), goes off the field (effect 0x13) or after 600 stuck frames. 20 / 30 / 40 frames later, 10 in 16 a second log on the other row pair. Damage 0x80C9194'),
    bigJump: v({ crouch: 6, air: 54, spikes: [3, 4], prep: 11, counter: 20, between: 60, after: 40, warn: 31, up: 11, stay: 21, down: 10, damage: [30, 60, 120, 200] }, 'rom-verified', 'attack 9 0x80F4DA0: animation 4 for 6, a 54-frame jump (z 27 up, gravity 1; animation 0xF in the air) to a random free panel of his side, landing shake 15 and animation 7 to its end; animation 0xA; per round: 11 frames (counter window 20 the first time), then 3 or 4 wood spikes t3 7 (0x80CE052 → 0x80CDEB8: sprite 0x0C/0x0B, wood) on shuffled panels of MegaMan\'s area that always include his panel: each flashes 31 frames (8 of 16), then rises with its hit for 11, stays 21, sinks 10 (animation 1), none on a missing or occupied panel; 60 frames to the next round, 40 after the last. Damage 0x80C90D8'),
    leaves: v({ counter: 20, prep: 11, shots: 3, every: 16, ahead: 32, z: 32, speed: [3, 3.5, 4, 4], damage: [10, 20, 40, 60] }, 'rom-verified', 'attack 0xA 0x80F5024: animation 0x12 (counter window 20) for 11, then 3 leaf shots 16 frames apart: t3 0xB records 16 / 17 / 18 / 18 (0x80CE5B0: sprite 0x10/0x3D, wood, 3 / 3.5 / 4 px a frame, until off the field) from 32 px ahead and 32 up (sound 0x8F); then 30. Damage 0x80C9030'),
  },
  TopMan: { // t1 9 0x80B68B0, AI list 0x80B694C; palette 3 for SP only (0x80B68FC)
    decision: v({ limit: 5, dash: 4, waits: [[80, 65, 50, 40], [60, 40, 30, 30], [40, 25, 20, 20]] }, 'rom-verified', 'decision 0x80B69BC (+0x80 A, +0x81 B): B < 5 → RNG & 15 < 4: 9 spin dash, B + 1; else a move (B + 1; Blind / Confused only 3 in 4; immobilised: stays) to a random free panel of his side off his row, else in it (0x80B552A), idle from one of three tables picked at random (0x80B6E24). B = 5 → with A = 0 and at most one top out (+0x60): 0xA tops, A = 1; otherwise HP ≤ half → 9, HP > half → 0xB spin jump; A = B = 0. Moves are a teleport: effect 0x14 at the target, 3 frames, effect 0x13, 3 frames (0x80B6D68)'),
    dash: v({ windups: 6, counter: 20, straight: [16, 8, 4, 4], speed: [2.5, 3, 3.5, 4], frames: [19, 16, 13, 10], stop: 30, back: 30 }, 'rom-verified', 'attack 9 0x80B6E50: a teleport into MegaMan\'s row (0x80B6AD0: a random free panel of his side there; else the middle row, or an outer row then the other); animation 4 six times (counter window 20), animation 5, then animation 6 spinning with a contact hit (types 0x35 / 2): RNG & 15 < 16 / 8 / 4 / 4 (0x80B6F88) → straight at 2.5 / 3 / 3.5 / 4 px a frame (0x80B6C10) to the far edge and back to his panel, animation 7 for 30; else a zigzag (0x80B6BA4: up or down at random; n = 19 / 16 / 13 / 10 from 0x80B6C24, 40 / n + 0.75 px a frame across and 24 / n + 0.5 down) bouncing off the top and bottom rows and the far column (0x80B6C2C) and out past his edge, then a teleport home and 30. Damage: his contact damage'),
    tops: v({ count: [2, 3, 3, 3], wait: 20, anim: 50, counter: 10, after: 20, stand: 20, hp: 10, still: 60, extra: [5, 4, 3, 2] }, 'rom-verified', 'attack 0xA 0x80B707A: a teleport to his back column (0x80B6B54), 20 frames; 2 (V1) or 3 tops t3 0x1B (0x80D0528 → 0x80D02F8: his sprite, animation 8, 10 HP, sound 0xA0) on shuffled free panels of his front two columns, one a row (0x80B7178); animation 3 (counter window 10) for 50, idle 20, stand 20. Each top sits 60 frames (sound 0xAB), then zigzags like his dash with n + 5 / 4 / 3 / 2 (0x80D03D4) until out past his edge; contact hit on each panel it enters; damage his contact damage'),
    jump: v({ windups: 6, counter: 10, rise: 14, riseDecel: 0.5859, hang: 70, aimAt: 30, fall: 0.8906, stay: 60, back: 40, shake: 10, damage: [30, 90, 150, 300] }, 'rom-verified', 'attack 0xB 0x80B71F8: the teleport and wind-up of 9 (counter window 10); animation 6 and up at 14 px a frame slowing 0x9600 a frame (sound 0xB6) off the screen; 70 frames: 30 in it moves over MegaMan\'s panel (Blind / Confused 0x80B6CDA) and that panel flashes for the last 40; down accelerating 0xE400 a frame; on a standing panel effect 6, shake 10, sound 0xA2 and its hit (collision damage 0x80B72C4 30 / 90 / 150 / 300, stamina 0x32) for 60 frames; then a teleport home and 40'),
  },
  BurnerMan: { // t1 0x22 0x80BD9C0, AI list 0x80BDABC; palette 2 for SP only (0x80BDA10)
    decision: v({ limit: 5, attack9Every: 3, waits: [45, 35, 25, 15], dazedKeep: 3 }, 'rom-verified', 'decision 0x80BDB58 (+0x80 A, +0x81 B): A ≥ 3 → A = 0, attack 0xA; else B < 5 → a move (B + 1; Blind / Confused only 3 in 4 (0x80BDBEC); immobilised: stays, 0x80BDBDA) to a random free panel of his side (0x80B552A), then idle 45 / 35 / 25 / 15 (0x80BDEAC); B = 5 → B = 0, A + 1, attack 9. Moves are a teleport: animation 3, effect 0x14 at the target, effect 0x13 where he was'),
    flame: v({ wind: 40, counter: 16, life: 60, sound: 16, after: 10, back: 8, damage: [40, 80, 120, 200] }, 'rom-verified', 'attack 9 0x80BDEC4: a teleport to the front free panel of his side in MegaMan\'s row (0x80BDCCC); animation 4 for 40, counter window 16 (0x800AFBC); a flamethrower t3 0x37 (0x80D3FA8 → 0x80D3EF0: his sprite, animation 8) on the panel ahead, 8 px back toward him, for 60 frames; it lights that panel and the two beyond (region 6) every frame and carries three hit boxes t3 0x7C (0x80D3FDC → 0x80D4002), one a panel, each 60 frames or until it hits; animation 5 for 60 (sound 0x14D every 16), then 10. Damage 0x80BDF60'),
    dash: v({ wind: 20, counter: 16, speed: 4.5, wrap: [0, 0, 1, 1], after: 40, damage: [60, 120, 180, 300] }, 'rom-verified', 'attack 0xA 0x80BDF94: a teleport to the back-most free panel of his side in MegaMan\'s row (0x80BDD2C); animation 6 for 20; animation 7 dashing at 4.5 px a frame with a hit box t3 0x38 (0x80D4132 → 0x80D4050) following him (contact types 0x35 / 2 / 3, stamina 0x32, counter window 16, sound 0x14E); V3 and SP: out past the far edge he comes back in 240 px behind, in MegaMan\'s row at that moment, and dashes once more; then a teleport home and animation 0 for 40. Damage 0x80BE048'),
    burners: v({ rows: [0, 2], hp: 100, flyIn: { from: 140, vx: 4.5, vy: 2.7 }, firstWait: [60, 140], rushStart: 0.5, rushAccel: 0.15625, wind: [24, 18, 12, 6], fire: [60, 70, 80, 90], sound: 16, backStart: 0.5, backAccel: 0.0625, backMax: 3, rest: 20, blocked: 60, respawn: 1440, blink: 60, damage: [40, 80, 120, 200] }, 'rom-verified', 'two burners t3 0x39 (0x80BDA5A → 0x80D4638 → 0x80D4158: his sprite, animations 9–0xB and 0xC–0xE, 100 HP) on game column 5, rows 1 and 3; they fly in from x 140 at 4.5 px a frame across and 2.7 a frame toward their row (0x80D418A), then wait 60 / 140 (60 + 80 × index). One at a time (bit 2 of the pair\'s words): it rushes along its row toward MegaMan\'s column from 0.5 px a frame, 0x2800 more each frame (no cap: 0x80D43FE compares the wrong register); at each panel centre it stops when at or past his column, when he stands in the two panels it flames (0x800F902), or when the next panel holds a support object or an obstacle (0x8009EAC, 0xB800000); then animation 0xA for 24 / 18 / 12 / 6, animation 0xB and fire straight down from the top burner (game rows 2 and 3) or up from the bottom one (rows 2 and 1): two hit boxes t3 0x7C (0x80D4696), each 60 / 70 / 80 / 90 frames or until it hits, the panels lit and sound 0xA8 every 16; then back toward column 6 from 0.5 px a frame, 0x1000 more up to 3, and 20 frames. Damage 0x80BDA90. Destroyed: effect 0xF; 1440 frames later it comes back on its panel blinking for 60 (0x80BDD5C, 0x80D4522). Its body hits too (collision 0x80129AC with r1 0x3B = 0x20010002, the attack mask of a top\'s 0xC plus bit 2; damage +0x2C), all of it fire (+0x17 = 1; AquaMan\'s objects set 2). Blind or Confused BurnerMan (object flags 0xA000) stops them: a rush ends at the next panel centre and waits 60, a waiting one stays'),
  },
  ColdMan: { // t1 0x4A 0x80C9AEC, AI list 0x80C9B90; palette 2 for SP only (0x80C9B30)
    decision: v({ startB: 1, waits: [35, 30, 25, 20], lastWait: 20 }, 'rom-verified', 'decision 0x80C9C34 (+0x79 sub-step, +0x80 A, +0x81 B = 1 at the start, +0x82 count). Sub-step 0: A ≥ 3 and B ≥ 1 → (immobilised: nothing) in his back column 0xB IceCube, A = B = 0, else a move; otherwise one of his cubes to kick (0x80C9E70) → 0xC; else A ≥ 3 → sub-step 4: a move to game (6, 2) (0x80C9D5A; not Blind / Confused / immobilised, the panel free) and there 0xA penguins; A = 0, B + 1, count 3, sub-step 8; else a move. Sub-step 8: count > 0 → count − 1, a move; then 9 jump (immobilised: a move), A = 0, sub-step 0. A move (0x80C9D20): A + 1 (Blind / Confused: A = 0; immobilised: he stays) to a random free panel of his side but his own (0x80BB8A0); animation 3 for 3, the move, animation 4 for 3, idle 35 / 30 / 25 / 20 (0x80C9FC4) or 20 for the last one before the jump'),
    jump: v({ lift: 11, counter: 10, air: 40, rise: 10, gravity: 0.5, shake: 20, stay: 60, rise2: 6, after: 20 }, 'rom-verified', 'attack 9 0x80C9FE0: target MegaMan\'s panel (0x80C9DAC; Blind / Confused a random panel but his own); animation 0xB (counter window 10) to its end, then a 40-frame jump there (1 px a frame across per column, 0x9999 per row; up from 10 px a frame, 0x8000 less each frame); landing on a missing panel: effect 0x13 and home; else the panel cracks (0x8009AEC), shake 20, sound 0xA2, animation 0xC and his body hit on the panel (collision 0x3A, his contact damage) for 60; animation 0xD, a teleport home (the panel he left), 20'),
    penguins: v({ start: 4, spawnAt: 10, blow: 60, end: 3, after: 30, counter: 10, appear: 3, speed: [1, 1.3, 1.6, 2], step: [40, 31, 25, 20], vy: [0.6, 0.775, 0.96, 1.2], hp: [6, 8, 10, 10], life: 480, damage: [30, 80, 100, 150] }, 'rom-verified', 'attack 0xA 0x80CA21A from game (6, 2): animation 8 to its end, animation 9 for 60; 10 frames in, counter window 10, sound 0xB1 and three penguins t3 0x9D (0x80CA2BA → 0x80E0B18 → 0x80E085C: his sprite, animations 0xE / 0xF / 0x10, HP 0x80E0938, 480 frames, aqua) on the column ahead of him, none on a support object; animation 0xA to its end, then 30. A penguin slides a panel at a time toward MegaMan at 1 / 1.3 / 1.6 / 2 px a frame (0x80E0920; 40 / 31 / 25 / 20 frames a panel, 0x80E0AC4); with a support object on the panel ahead it goes up or down instead, at random where it can (0x800F83C with 0x80E0AA4; 0x80E0AB0 px a frame); contact hit (collision 0xC as a top), breaking on touching a body (its +0x54 gets 0xA800000: MegaMan\'s and the Navis\' masks have 0x8000000); off the field it goes. Damage 0x80CA2D8'),
    kick: v({ wind: 35, anim: 3, end: 3, counter: 10, after: 30 }, 'rom-verified', 'attack 0xC 0x80CA360: a teleport to the panel behind one of his cubes in MegaMan\'s row on MegaMan\'s far side (0x80C9E70: that panel free, no support object in front of the cube); animation 5 for 35; animation 6, counter window 10, sound 0x150 and a t3 3 hit with no damage on the cube (0x80CD7E2, Param 0x405FF01, flags 0x21), which pushes it; animation 7; a teleport back, 30'),
    icecube: v({ patterns: [[[4, 0], [4, 1], [4, 2]], [[0, 2], [1, 0], [2, 2]], [[1, 2], [2, 0], [4, 1]], [[1, 1], [4, 0], [4, 2]]], hp: 100, life: 6000, damage: [50, 100, 150, 200], slide: { speed: 10, panels: 6, rest: 20 }, fade: 16, name: 49, hold: 60, fadeOut: 18 }, 'rom-verified', 'attack 0xB 0x80CA2FE: the next of four layouts 0x80C9E40 (game (5,1)(5,2)(5,3); (1,3)(2,1)(3,3); (2,3)(3,1)(5,2); (2,2)(5,1)(5,3); only free solid panels, 0x80C9E08) → t4 0x71 (0x80E9EAC): time stops, the screen fades, the attack-name window shows text 0x17E "IceCube", his old cubes go (HP 0), then ice cubes t3 0x59 kind 3 (0x80D8B9E → 0x80D89D8: sprite 0x10/2 animation 2, 100 HP (0x80D89C0), 6000 frames, aqua), sound 0xAA, 60 frames, fade back. Pushed (0x80114D2) a cube slides 10 px a frame up to 6 panels, stopping before a missing panel or a support object, hitting what it crosses (damage 0x80CA350). Fade 0x8005AFC(0x3C, 4) → 0x8005C34: level + 4 a frame to 0x40 = 16 frames; back (0x38, 4) → 0x8005BDE: − 4 a frame after one still frame = 18. Name window (0x8014934 on 0x2037CE0): zooms in 9 frames, holds until frame 30, zooms out 9, then clears flag 0x100 the AI waits on = 49'),
  },
  SparkMan: { // t1 0xB 0x80B7734, AI list 0x80B77C4; palette 3 for SP only (0x80B7770)
    decision: v({ limit: 6, ball: [6, 10, 13, 15], gone: 40, waits: [60, 35, 27, 20] }, 'rom-verified', 'every action starts with 7 (0x80B7A28): effect 0x13 22 up, gone (no collision, +0x3A = 0xF0) for 40 frames, the next action chosen by 0x80B7994 (+0x81 B): B < 6 → RNG & 15 < 6 / 10 / 13 / 15 → 9, B + 1; else a move (B + 1; immobilised: stays; Blind: B + 1 one time in 4 — 0x80B79D8 tests his flags against 0x80B7A18, the table\'s address, which holds 0x2000 but not 0x8000, so Confused doesn\'t count). B = 6 → B = 0: HP > half or MegaMan in his back column → 0xA, else 0xB. Moves 0x80B552A (a random free panel of his side off his row, else in it); he comes back with effect 0x13 16 up and animation 9 (3 frames), idle 60 / 35 / 27 / 20 (0x80B7AF4), then 7 again'),
    ball: v({ at: 8, counter: 10, ahead: 12, speed: 0.5, accel: 0.0459, max: 3, hp: 20, wait: 30, hitFor: 12, burst: [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]], zaps: [[13, 30], [13, 15], [20, 22], [4, 22]], damage: [20, 60, 100, 200] }, 'rom-verified', 'attack 9 (0x80B7B40): a move like 8; 8 frames after it settles, four effect 1 sparks around him (0x80B7B96: sprite 0x14/2) and a spark ball t3 0x20 (0x80D0F1A → 0x80D0D64: sprite 0x10/0x2C, 20 HP, elec, contact collision 0xC, sound 0x8C) 12 px ahead, counter window 10. The ball rolls toward MegaMan from 0.5 px a frame, 0xBC0 more each frame up to 3 (0x80D0F92); at each panel centre, with MegaMan on its panel or one around it (dx² + dy² ≤ 2, 0x80D0F62) it stops (animation 2) and 30 frames later bursts in an X (0x80D0F10): five t3 3 hits (Param 0x4050301, 12 frames each) with effect 0x24 (his sprite, animation 8), sound 0xB8. It breaks on touching a body (0xA800000). Damage 0x80B7BC8'),
    column: v({ wait: 20, counter: 10, cast: 10, hold: 30, after: 20, life: 19, delay: [6, 5, 4, 4], damage: [20, 60, 100, 200] }, 'rom-verified', 'attack 0xA (0x80B7BCC): to a random free panel of game column 6, else 5, else 4 (0x80B7904); animation 3, sound 0xB9; 3 + 20 frames (counter window 10 at 13 left); animation 4 to its end, then animation 5 and a spark t3 0x22 (0x80D1252 → 0x80D10D0: his sprite, animation 8, elec, collision 4 / 5) on the panel ahead. Each spark lasts 19 frames (its hit for the first 12) and after 6 / 5 / 4 / 4 frames (double when it steps across, 0x80D11AC) makes the next (0x80D1286): up a row until the top row, then a column on and down until the bottom row, then a column on and up again, until off the field. 30 frames from animation 4, then 20. Damage 0x80B7CA8'),
    copy: v({ wait: 10, swing: 7, at: 5, hold: 50, after: 20, flash: 20, stand: 60, hitAt: 9, swingLen: 36, damage: [20, 60, 100, 200] }, 'rom-verified', 'attack 0xB (0x80B7CC0): a move like 8 (animation 3, sound 0xB9), 3 + 10 frames (its counter call waits for 13 with the timer at 10, so no window), animation 6 to its end, animation 7: 5 frames in a white flash (t4 0xA 0x80E2B38, Param 0x1401: mode 1, BG and OBJ to white for 20 frames), sound 0xBA and a probe t3 0x25 (0x80D171A) on MegaMan\'s panel for 1 frame; touching his body (0x8000000) it makes t3 0x26 (0x80D1920 → 0x80D173C) on the panel behind him (none off the field): MegaMan\'s own sprite 0/0, palette 1, facing him, no element. 60 frames, then animation 5 with the sword (t3 2 record 3: sprite 0x0C/0x00) and 9 frames in a hit (t3 3, Param 0x80D1908, sound 0x8E) with a slash effect (0x80D191C): V1 Sword (region 1, his panel), V2 WideSword (region 4, his column), V3 LongSword (region 2, his panel and the one in front); SP LongSword, then a second swing as WideSword; 36 frames a swing. He waits 50 from animation 7, then 20. Damage 0x80B7D90'),
  },
  LaserMan: { // t1 0x29 0x80BFAEC, AI list 0x80BFB94; palette 0xA for SP only (0x80BFB30)
    decision: v({ row: 4, beforeBeam: 10, waits: [20, 18, 16, 14], heal: [10, 8, 6, 4], shades: [31, 24, 18, 12, 0, 0], afterPush: 50 }, 'rom-verified', 'decision 0x80BFD5C (+0x80 A, +0x81 B). A < 5: B < 1 → a move (B + 1; with flags 0xA000 only half the time; 0x80BFDB2); else HP ≤ 3 / 4 and RNG & 15 < 4 → 0xB from the back-most free panel of his side in MegaMan\'s row (0x80BDD2C; Blind / Confused 0x80B56A4; immobilised his panel; none → a plain move), else 9 from the first free panel of his side in MegaMan\'s row from 2 in front of him (0x80BFDEE; then the one just in front; else his own); B = 0, A + 1. A ≥ 5: HP ≤ half and no dark holes → 0xA from game (6, 2) (0x80BFE68), A = 0; else, with no quake running, 0xC from a random panel (0x80BFEFC), A = 0; otherwise a plain move. Moves (8, 0x80BFFCC): 5 frames fading out (shades 0x80C00D0), the move to 0x80B56A4 (a random panel of his side but his own), 5 fading in; then 10 before 9, else 0x80C00C8 20 / 18 / 16 / 14. Every frame outside time stops (0x80BFB6E): with any dark hole (type 0xB) on the field, +1 HP every 10 / 8 / 6 / 4 frames (0x80BFC30, 0x80BFC6C). Flag 0x20000 from the start: no flinch from hits (0x80135EE). Pushed (list entry 5 → 0x80BFBC8): his effect ends and he waits 50. The move fade is sprite_setColorShader (0x8002F22) with bit 15 set: the IWRAM routine 0x3005AC8 (ROM 0x82129C8) takes mode 1, a saturating subtract of (c, c, c) from each palette colour'),
    beam: v({ warn: 20, counter: 10, hold: 50, after: 10, start: 6, life: 45, end: 6, damage: [50, 100, 150, 200] }, 'rom-verified', 'attack 9 0x80C00EC: animation 0x17; for 20 frames the plus shape (region 9) 2 panels ahead lights while timer bit 2 is clear (0x8009EF6); then t3 0x3F (0x80D5596, Param 0: his sprite, animations 8 / 9 / 0xA, collision 0xA / 5) drawn from him, its panel 2 ahead, counter window 10, animation 1, sound 0x101; at the end of animation 8 its hit (region 1), and on a solid panel the panel turns cracked (0x8009DC4 type 3 — even metal) and t3 0x40 (0x80D571C: animations 0xE / 0xF / 0x10) hits the plus shape (region 9) after animation 0xE; both until 45 frames, then the end animation. 50 + 10 frames, then a move. Damage 0x80C0184'),
    darkLaser: v({ fade: 16, name: 49, hold: 50, fadeOut: 18, after: 30, damage: [50, 100, 150, 200] }, 'rom-verified', 'attack 0xA 0x80C01B0 from game (6, 2): animation 0x17 and t4 0x1A (0x80E3DDE → 0x80E3C94): time stop, fade (0x3C, 4), the enemy attack-name window, text 0x170 "DarkLase"; t3 0x3F with Param 1 (animations 0xB / 0xC / 0xD) 2 panels ahead, his animation 1, sound 0x102, 50 frames; at the laser\'s end (45) a solid panel there becomes a dark hole (type 0xB, flags 0x10010 like a normal panel, 0x8009DC4); fade back, animation 0x17; then 30 and a move. His lasers don\'t check the time stop. Damage 0x80C0204'),
    rowLaser: v({ wind: 55, aimAt: 25, fade: 16, hold: 60, fadeOut: 18, after: 10, start: 12, every: 6, extra: 10, end: 14, ahead: 64, damage: [50, 100, 150, 200] }, 'rom-verified', 'attack 0xB 0x80C0224: animation 2 for 55 (animation 0x18 at 25 left); t4 0x1B (0x80E3EEC → 0x80E3E04): time stop, fade, no name, t3 0x41 (0x80D58A6 → 0x80D5750: his sprite 64 px ahead of its panel, animations 0x11 / 0x12 / 0x13, collision 0xB / 5) on the panel ahead, his animation 3, sound 0x103, 60 frames, fade back; then animation 4 for 10 and a move. The laser hits his row from its panel on (region 8) at the end of animation 0x11, then makes 10 more no-damage hits 6 frames apart (0x80D58CC, Param 0xB05FF08, ids 0x80D5880), then animation 0x13. Damage 0x80C02A0'),
    sky: v({ wait: 10, charge: 16, counter: 16, fire: 14, release: 74, total: 79, after: 20, shake: 60, fx: [14, 60, 6], quake: [360, 480, 600, 720], rockGaps: [20, 30, 40, 30, 40, 30, 40, 20], onHim: [6, 8, 10, 10], rockDamage: [50, 100, 150, 200] }, 'rom-verified', 'attack 0xC 0x80C02C4: 10 frames; animation 5 for 16; effect 0x42 (his sprite animation 0x14) 24 up following him, counter window 16; 14 later animation 6, sound 0x104, shake 60 and effect 0x43 (animation 0x15) for 60; 60 later effect 0x44 (animation 0x16) and the quake: 360 / 480 / 600 / 720 frames (0x80C03D8) of shaking, a rock t3 0x1D (as GutsMan\'s) every 20–40 frames (0x80BFD10 by RNG & 7) on MegaMan\'s panel (RNG & 15 < 6 / 8 / 10 / 10, 0x80BFCD4) or a solid panel of his area beside him (0x800F83C with 0x80BFCEC); 5 later animation 7 for 20 and a move. Rock damage 0x80BFCDC'),
  },
  KendoMan: { // t1 0x2D 0x80C1B54, AI list 0x80C1BE4; palette 3 for SP only (0x80C1B98)
    decision: v({ trainingAfter: 8, afterStep: 5, skip: 5, steps: [[1, -1], [1, 1], [0, -1], [0, 1], [-1, -1], [-1, 1]], dazedSteps: [[1, 0], [-1, 0], [1, -1], [1, 1], [0, -1], [0, 1], [-1, -1], [-1, 1]] }, 'rom-verified', 'decision 0x80C1C8C (+0x80 A, +0x81 B): B ≥ 8 and game (5, 2) free (0x80C1DEA) → 0xD, B = 0; else A ≥ 2: MegaMan in the column ahead within a row (0x80B5770, region 4) → 0xB, or in his row → 0xC (B + 1, A = 0); otherwise 9 then a step (A + 1, sub-step 4 → 0x80C1D28). A step (0xA, 0x80C1FF8) goes one panel: a random free one of his side among forward / back diagonals and up / down (0x80C1DB4), else forward, else back; Blind / Confused any of the eight (0x80C1DB0); none or immobilised → 60. 10 frames at 4 px a frame across, 0x26666 down, an afterimage every 4 frames (t4 0x28: his frame, shader 0x814A, 8 frames); then 5. Offsets count toward MegaMan'),
    dashSlash: v({ watch: 20, dash: 6, slash: 8, counter: 10, damage: [20, 40, 60, 100] }, 'rom-verified', '9 (0x80C2100): RNG bit 0 clear → 5 and back to the decision; else up to 20 frames watching: with MegaMan in his row using a battle chip (his AI flag 0x40: set as a chip from the queue starts, 0x80EECD6, before its effect; cleared on the first frame back in his control state, 0x80EEB96, or by a flinch / knock-back clearing 0x7F, 0x8010982 / 0x8010A16; only the NetBattle anti-chip traps 0x800C838 / 0x800C8C0 skip it) and himself not Blind / Confused / immobilised (0xE000), sound 0xBE, animation 3, and a dash to the panel in front of MegaMan in 6 frames (0x6AAAB px across, 4 down a frame; an afterimage every 2, 6 frames); a panel he can\'t stand on cuts it short. There: t3 3 on the panel ahead (Param 0x4050001, hit flags 1), animation 4, counter window 10; then a teleport back (0x80C22AE: effect 0x14 at home, 3, effect 0x13, 3). Damage 0x80C2294'),
    wideSlash: v({ wind: 8, anim: 12, after: 20, damage: [40, 80, 120, 200] }, 'rom-verified', '0xB (0x80C22DE): 4 px back, 8 frames, then t3 3 on the panel ahead with region 4 (that column, Param 0x405FF04, hit flags 1), effect 0x17 (sprite 0x0C/0x14 animation 0), animation 7, sound 0x8E; at its end 20. No counter window. Damage 0x80C2384'),
    charge: v({ wind: 9, counter: 10, speed: 8 }, 'rom-verified', '0xC (0x80C23AA): immobilised → 20; Blind / Confused → a step instead; animation 5 to its end, then animation 6 with his aura (t3 2 record 0x2D: his sprite, animation 8), counter window 10, sound 0x88, collision 0x35 / 2 / 3 (his contact damage, stamina 0x1E) and 8 px a frame along his row, an afterimage every 8 frames (12 frames); at a panel that isn\'t solid or holds a support object (0x80C1DC8) the aura goes and he teleports home'),
    training: v({ wait: 20, fade: 16, name: 49, copies: 50, linger: 24, fadeOut: 18, strikes: [9, 11, 13, 15], every: 25, warn: 24, after: 18, end: 60, damage: [20, 30, 40, 50] }, 'rom-verified', '0xD (0x80C24B4): a teleport to game (5, 2), 20 (0x80C1FF4); flag 0x20000 (no flinch) and t4 0x61 (0x80E8D14): time stop, fade, name window text 0x17B "Training", two copies of him (t4 0x62, shader 0xA94A) moving a panel ahead and a row up / down over 50 frames, sound 0xAA, fade back. Then he vanishes (effect 0x13) and makes 9 / 11 / 13 / 15 strikes (0x80C2594), one every 25 frames: each appears next to MegaMan (0x80C1DF6: behind him facing him, else a back diagonal, else in front facing back; Blind / Confused a random panel of his side), lights the panel he faces while timer bit 2 is clear for 24 frames, then animation 4, sound 0x127 and t3 3 on it (Param 0x4050501, hit flags 1); the next strike replaces it, the last vanishes 18 later. 60 frames, flags off, a teleport back to (5, 2). The 0x80C25BC counter (+0x64) only stores on its wrap, so it stays 0 and the branch with 0x80C1E60 / 0x80DEB40 never runs. Damage 0x80C2788'),
  },
  HeelNavi: { // BN4 "HealNavi" (enemies 196–199), t1 0x35 0x80C3FB4, AI list 0x80C4048 (6 decision, 7 wait, 8 move, 9 sword, 0xA throw); palette 1 for SP (0x80C3FF6)
    decision: v({ movesTo: 8, steps: [1, 2, 3, 1] }, 'rom-verified', 'decision 0x80C40B8 (+0x81 A, +0x80 B): A < 8 → A += [1, 2, 3, 1][RNG & 3], then a move (flag 0x4000 → in place; Blind / Confused → any own panel but its own, 0x80B56A4; else a free own panel in another row, else in its row, 0x80B552A). A ≥ 8 → A = 0 and B < 2 → B + 1 and 0xA throw; B = 2 → B = 0 and 9 sword (only with a target, 0x80BB8FC). A battle chip it carries (+0x2A, set by a story battle) is used after 600 frames (0x80C41B8): none in the app.'),
    move: v({ tele: 3, after: [40, 30, 25, 20], dazed: 40 }, 'rom-verified', '8 (0x80C4210): not when it can\'t move (0x800AD2A) → 20; flag 0x40, effect 0x14 at the target 22 up, 3; effect 0x13 16 up where it was, the move, animation 5, 3; then [40, 30, 25, 20] (0x80C42F8) + 40 if Blind / Confused; animation 0'),
    sword: v({ tele: 3, ready: 20, len: 41, counterAt: 32, counter: 10, bladeAt: 21, hitAt: 12, after: 30, wait: 20, region: [[0, 0], [1, 0]], damage: [20, 50, 100, 150] }, 'rom-verified', '9 (0x80C4318): to the closest free panel in MegaMan\'s row from which the panel ahead holds him (0x80BB8FC; Blind / Confused: any own panel), teleport 3 + 3, wait 20; animation 3, a 41-frame countdown: at 32 counter window 10, at 21 the blade (t3 2 record 3), at 12 t3 3 on the panel ahead with Param 0x705FF02 (region 2: that panel and the one beyond, BN4\'s region table as BN5\'s 0x80162A4), hit flags 3, damage 0x80C44A4, effect 0x18 (LongSword slash) and sound 0x8E; then 30, animation 5 and 20 (7)'),
    throw: v({ tele: 3, release: 9, len: 21, counter: 10, after: 5, wait: 20, flight: 40, kind: 2, damage: [20, 50, 100, 150] }, 'rom-verified', '0xA (0x80C44DE): a teleport to another own panel (0x80B56A4; flag 0x4000: in place); animation 4 with the bomb in hand (t3 2 record 4), sound 0x90, counter window 10; on frame 9 a thrown bomb (0x80D3A3C = BN6 sub_80CAB28: t3 0x35, the MiniBomb arc, 40 frames) at MegaMan\'s panel (Blind / Confused: a random panel, 0x80B9232), kind 2 (BN6: 3 hits on the landing panel 7 frames apart), damage 0x80C465C; to frame 21, 5, animation 0 and 20'),
  },
  NormalNavi: { // BN4 NormalNavi (enemies 200–203), t1 5 0x80B4FDC, sprite 8/0x11, AI list 0x80B5084 (6 decision 0x80B50B4, 7 wait, 8 move, 9 gun, 0xA sword, 0xB throw)
    decision: v({ movesTo: [4, 3, 2, 4], drop: [2, 2, 1, 2] }, 'rom-verified', '0x80B5100: count byte +0x81 against 0x80B51E0, less after an attack by 0x80B51E8; the row test 0x800A17A, RNG & 15 at 0x80B519A / 0x80B51B0; chip states (0x80B53DA) not decoded'),
    move: v({ tele: 3, after: [45, 20, 15, 60], jitter: [-10, 0, 10, 15], dazed: 40 }, 'rom-verified', '8 (0x80B5794): 3 out, 3 in, then 0x80B585C[version] + 0x80B5864[RNG & 3]; dazed +40 taken from HeelNavi (not traced)'),
    gun: v({ aim: 15, after: [50, 30, 20, 10], wait: 20, damage: [20, 60, 100, 10] }, 'rom-verified', '9 (0x80B5880): pose 8, sound 0x8C, 0xF frames, shot 0x80CE80E (damage 0x80B5924), then 0x80B592C[version], pose 7 for 0x14; the shot is drawn as an instant row hit (its flight not decoded)'),
    sword: v({ tele: 3, ready: 20, len: 41, counterAt: 32, counter: 10, bladeAt: 21, hitAt: 12, after: 30, wait: 20, region: [[0, 0], [1, 0]], damage: [30, 90, 150, 20] }, 'rom-verified', '0xA (0x80B5958): pose 5 for 0x29, counter window 10 at 0x20, blade 0x15, hit at 0xC (damage 0x80B5AE0); region and the after / wait times as HeelNavi\'s (not separately traced)'),
    throw: v({ tele: 3, release: 9, len: 21, counter: 10, after: 5, wait: 20, flight: 40, kind: 3, damage: [20, 60, 100, 10] }, 'rom-verified', '0xB (0x80B5B16): pose 6, sound 0x90, counter 10, release at 9 (0x80CE2B8, kind 0x80B5C48 = [3, 4, 5, 3], damage 0x80B5C50), 0x15, then 5 and 20 (0x80B5C54)'),
  },
  HeelNaviX: { // BN4 "HealNavi" (enemies 204–207), t1 0x1C 0x80BB62C, AI list 0x80BB6E0 (6 decision, 7 wait, 8 move, 9 sword, 0xA throw, 0xB summon); palette 1 for SP (0x80BB670)
    decision: v({ movesTo: 5 }, 'rom-verified', 'decision 0x80BB784 (+0x81 A, +0x80 B): A < 5 → A + 1; in its back column with 2 viruses out and MegaMan in another row → 7 (it waits); else a move within its back column (0x80BB8A0; flag 0x4000 → in place; Blind / Confused → any own panel but its own). A = 5 → A = 0; B = 0 → 9 sword (with a target), B = 1 → 0xA throw, B = 2 → B = 0 and 0xB summon'),
    move: v({ tele: 3, after: [40, 30, 25, 20], jitter: [-10, 0, 10, 15], dazed: 40 }, 'rom-verified', '8 (0x80BBAD4): as HeelNavi\'s, then [40, 30, 25, 20] (0x80BBBCC) + [−10, 0, 10, 15][RNG & 3] (0x80BBBD4) + 40 if Blind / Confused'),
    wait: v({ time: [35, 50, 50, 45] }, 'rom-verified', '7 (0x80BBA70): [35, 50, 50, 45] (0x80BBAD0) frames; with viruses out, animation 7 (its loop ends three times past frame 23 → animation 0)'),
    sword: v({ tele: 3, ready: 20, len: 41, counterAt: 32, counter: 10, bladeAt: 21, hitAt: 12, after: 30, wait: 20, region: [[0, 0], [1, 0], [2, 0]], damage: [20, 60, 100, 150] }, 'rom-verified', '9 (0x80BBBF4): as HeelNavi\'s, Param 0x705FF06 (region 6: the panel ahead and two beyond), damage 0x80BBD80, effect 0x4B (sprite 0x0C/0x14 animation 3)'),
    throw: v({ tele: 3, release: 9, len: 21, counter: 10, after: 5, wait: 20, flight: 40, kind: 0, damage: [20, 60, 100, 150] }, 'rom-verified', '0xA (0x80BBDBA): as HeelNavi\'s, the bomb t3 2 record 0x2A (animation 4), kind 0 (one hit, 0x80BBF38), damage 0x80BBF40'),
    summon: v({ pose: 30, after: 60, counter: 10, most: [1, 2, 2, 2], lists: [[7, 19, 37], [7, 19, 37], [8, 20, 38], [9, 21, 39]] }, 'rom-verified', '0xB (0x80BBF76): animation 6, counter window 10, 30; then a virus (0x80BBFDA) unless it has its most out (1 for V1, else 2): the next of its version\'s three (0x80BC064: VolGear, Gaia, Boomer; EX / 2 / 3 versions up), skipping one already out, on a free own panel (0x80BB96C); 60, animation 0'),
  },
  VideoMan: { // t1 0x2F 0x80C2A9C, AI list 0x80C2B54; palette 5 for SP only (0x80C2AE0)
    decision: v({ moves: 6, waits: [36, 32, 28, 24], heal: [12, 10, 8, 6] }, 'rom-verified', 'decision 0x80C2BDC (+0x80 A, +0x81 B, +0x82 C, +0x83 D). B ≥ 4: B = 0 and, with neither FastFwd nor Rewind on, a move and 0xA FastFwd or 0xB Rewind in turn (D, 0x80C2C50). Else A ≥ 6: C ≥ 2 → 0xC replay from his side of MegaMan\'s row, 2 in front of him or farther (0x80C2D30; none → 20), C = 0; else a move and 9 (Blind / Confused: just the move), C + 1; A = 0, B + 1. Else A + 1 and a move. Moves (0x80C2C52): 0x80B552A, Blind / Confused a panel of his own row (0x80C2CF0); animation 3 for 3, an afterimage (t4 0x28, shader 0x814A, 16 frames), animation 4 for 3, idle 0x80C2F04 >> +0x60. Body collision 0x10 and flag 0x20 from the start. FastFwd (+0x60 = 1) halves his timers (each >> +0x60); Rewind (+0x64) heals 1 HP every 12 / 10 / 8 / 6 frames (0x80C2DF4, 0x80C2E28); a flinch ends both and restores his palette (list entry 3 0x80C2B88)'),
    block: v({ wait: 10, cast: 20, counter: 16, hold: 45, endAnim: 10, warn: 30, damage: [20, 30, 40, 50] }, 'rom-verified', '9 (0x80C2F20): after the move 10 >> s, animation 5 (counter window 16) and 20 >> s (animation 6 when 5 ends), then t3 0x5D (0x80D924C, damage 0xA << 16 | 0x80C2FE4): a 2 × 2 block whose corner is MegaMan\'s panel less 0 or 1 across and down at random, kept to game columns 1–5 and rows 1–2 (0x80C3024); his sprite 20 px right, 46 down, 24 up, animation 0xF; lit for 30 − 10 × s frames (sound 0xA0), then animation 0x10 (sound 0x14F) and three hits on all four panels 15 >> s frames apart (t3 3 region 1, hit flags 1, 0x80D926A), each with the panels lit; animation 0x11. He holds 45 − 10 × s (animation 7 at 10 left)'),
    ffrw: v({ wait: 30, fade: 16, name: 49, blink: 50, fadeOut: 18 }, 'rom-verified', '0xA / 0xB (0x80C305E): after the move 30, then t4 0x57 (0x80E83E0 → 0x80E8284): time stop, fade, the name window (text 0x179 "FastFwd" / 0x17A "Rewind", 0x80E8354), 50 frames of his palette 3 / 4 shown on odd frames, fade back; then +0x60 / +0x64 = 1 (0x80C30F0) and +0x70 = 1'),
    replay: v({ after: 20, sword: [80, 120, 160, 200], tornado: [20, 25, 30, 35], bomb: [20, 30, 40, 50] }, 'rom-verified', '0xC (0x80C30F2): after the move (0x80C2F04 >> s), animation 8, then animation 9 with his projector (t3 2 record 0x2B: his sprite, animation 0x12), sound 0xE1 and t3 0x88 (0x80DE5F0 → 0x80DE2D0) on the panel ahead: MegaMan\'s sprite 0/0, colour shader 0x28A5 (add 5, 5, 10), hidden one frame in three; an occupied panel (0xF800000) → nothing. 20 >> s frames, then by its distance to MegaMan: 1 → WideSword (animation 5, the sword t3 2 record 3; at 9 the column ahead, Param 0x705FF04, hit flags 3, effect 0x17, sound 0x8E; 22 frames), 2 → Tornado (animation 0xD, record 0xF; at 10 t3 0x31 two panels ahead: 12 frames, a hit every 4, hit flags 1, doubled on sand; 43 frames), 3+ → MiniBomb (animation 6, record 4, sound 0x90; at 9 t3 8 kind 2: 4 px ahead, 48 up, 2.9 px a frame, 40 frames, a hit where it lands; 26 frames); then 20 >> s and gone. He then removes the projector, animation 0xA (left on its last frame: the check after waits for animation 7) and 20 >> s. Damage 0x80DE4C8 / 0x80DE538 / 0x80DE5C4'),
    screens: v({ stay: 30, respawn: [150, 130, 110, 90] }, 'rom-verified', 'two screens t3 0x5B (0x80C2DDC → 0x80D8EB0 → 0x80D8CB4) on game (3, 2) and (4, 2): his sprite, animation 0xB / 0xC (respawned: 0xE first, sound 0xDE), 1 HP, collision 0xC / 0xD with region 4 (the whole column), no damage, hit flags 0x20 (0x800ACDC entry 3: pushed one panel back, no flinch or invincibility); a character in that column for 30 frames breaks it (0x80D8E80), as does one already there when it is made (0x80D8EDC); broken (animation 0xD blinking 12, 0x80D8CFC) it comes back 150 / 130 / 110 / 90 frames later (0x80C2D88, 0x80D8CF8). Its hurtbox is the whole column; it doesn\'t block movement (no panel flags) — MegaMan steps in and is pushed back (4 frames, as a road push 0x8010294) if the panel behind is free'),
  },
  ElecMan: {
    decision: v({ coilEvery: 4, bolt: [0, 4], storm: [4, 6], dash: [6, 8], move: [8, 16] }, 'rom-verified', 'decision routine 0x80F3A24: counter → attack 0xA every 4th decision; else RNG & 15'),
    attackWait: v([40, 30, 25, 20, 20], 'rom-verified', 'post-attack wait tables 0x80F3BAC/BD0/BF4 (bolt, storm, coil swap)'),
    dashWait: v([60, 60, 40, 30, 30], 'rom-verified', 'post-dash wait table 0x80F3C18'),
    moveWait: v(30, 'rom-verified', 'post-move wait table 0x80F3B88'),
    glideSpeed: v([0.3, 0.3, 0.6, 0.9], 'rom-verified', 'moves (attack 9, sub_80F3D44) and the storm\'s move (0xC): byte_80F3DB0 / off_80F41AC by version, px a frame; sub_80F46A4 moves along X if the column changes, else Y, taking one panel\'s time (40 or 24 px / speed: 133 frames a column for the base version)'),
    // ThunderBolt row lightning (attack 0xB, object type3 0x1E)
    boltCharge: v(30, 'rom-verified', 'aura (type4 0x31 param 5) then strike after 0x1E frames'),
    boltActive: v(72, 'rom-verified', 'lightning object lifetime 0x48 (table 0x80C8068)'),
    boltDamage: v([40, 80, 110, 110, 110], 'rom-verified', 'damage table 0x80F3C68'),
    // Coils (controller type3 0x1A, coil type3 0x19)
    coilHp: v([15, 20, 40, 40, 40], 'rom-verified', 'coil HP table 0x80C7248'),
    coilColumns: v({ normal: [2, 2, 2, 2, 2, 1, 1, 1], lowHp: [2, 2, 2, 1, 1, 1, 1, 1] }, 'rom-verified', 'column table 0x80C7698 for the enemy side (game columns 3/2), low HP = ElecMan ≤ 25%'),
    coilSwapTicks: v([20, 10], 'rom-verified', 'attack 0xA: old coils explode after 0x14 frames, new coil after 0xA more'),
    coilDischarge: v(72, 'rom-verified', 'discharge lasts until ElecMan sends stop after 0x48 frames (table 0x80F40AC)'),
    // Panel storm (attack 0xC, object type3 0x1B)
    stormPeriod: v([24, 18, 12, 12, 12], 'rom-verified', 'round period table 0x80C7978'),
    stormStrikeEvery: v(18, 'rom-verified', 'strike interval 0x12 in object 0x1B'),
    stormRounds: v({ normal: 3, halfHp: 4 }, 'rom-verified', 'attack 0xC passes 3, or 4 at ≤ 50% HP'),
    stormGroup: v({ 3: [1, 2, 2, 2, 3, 3, 3, 3], 4: [2, 3, 3, 3, 3, 3, 4, 4] }, 'rom-verified', 'panels per round table 0x80C7B50 (RNG & 7)'),
    stormCharge: v(32, 'rom-verified', 'animation 0x12 with timers 12 + 20 before strikes'),
    stormDamage: v([40, 80, 110, 110, 110], 'rom-verified', 'damage table 0x80F3C70'),
    // Dash strike (attack 0xD)
    dashAura: v(30, 'rom-verified', 'animation 0xF with aura for 0x1E frames'),
    dashSpeed: v([10, 11, 12, 13, 13], 'rom-verified', 'pixels per frame, table 0x80F44D0 (16.16 fixed point)'),
    dashStrikeDelay: v(10, 'rom-verified', '0xA frames before animation 0x11 strike'),
    dashDamage: v([80, 160, 220, 220, 220], 'rom-verified', 'damage table 0x80F3C78'),
    alignSpeed: v([4.3125, 5.3125, 6.3125, 7], 'rom-verified', 'lining up for the bolt (0xB) and the dash (0xD): off_80F3F9C / off_80F4370 by version, px a frame (24 px a row)'),
  },
  HeatMan: {
    decision: v('counter rises on 12/16 of moves; at 3 → attack 0xA (fire column), EX+ alternate a repeat; then 0xB stomp (6/16) or 0xC wall nozzle (10/16)', 'rom-verified', 'decision routines 0x80F2B6C / 0x80F2BEE'),
    moveWait: v([40, 30, 24, 20, 20], 'rom-verified', 'table 0x80F2CE0'),
    attackWait: v([40, 30, 24, 20, 20], 'rom-verified', 'tables 0x80F2D28 / 0x80F2D4C (after stomp / nozzle)'),
    columnWait: v(60, 'rom-verified', 'table 0x80F2D04 (after fire column)'),
    warpTicks: v([4, 5], 'rom-verified', 'vanish 4 / appear 5 in attack routines'),
    aimTicks: v(30, 'rom-verified', 'animation 0xF for 0x1E frames'),
    fireTicks: v(18, 'rom-verified', 'animation 0x15 for 0x12 frames before the spawn'),
    columnDamage: v([20, 60, 110, 110, 110], 'rom-verified', 'attack 0xA, table 0x80F2E18'),
    columnPanel: v([[5, 1], [5, 0], [5, 2], [4, 1]], 'rom-verified', 'sub_80F3704 / bytes 0x80F3780 (alliance 1: ROM 6,2): his back column, middle first, else the panel in front of it'),
    columnFire: v(8, 'rom-verified', 'animation 0x15 for 8 frames, then the flames (sub_80F30B2; its 0x12 is the counter-hit window)'),
    columnFlame: v({ show: [12, 12, 8, 8, 8], hide: [18, 12, 10, 8, 8] }, 'rom-verified', 't3 0x25 (sub_80C8B80): Param2 / Param3 from the bytes at 0x80F30F8 / 0x80F3100 (0C 0C 08 08, 12 0C 0A 08) by version. Three flames on the standing panels of the column in front of HeatMan, rows −1..+1; each burns Param2 frames, hides Param3, then moves one panel on and burns again; a flame that hits is gone; at the edge it is gone, or with Param1 (AIState +5 before it toggles: every second column attack from version 2) it turns back and burns out on HeatMan\'s own panels (0x20)'),
    stompDamage: v([20, 60, 110, 110, 110], 'rom-verified', 'attack 0xB, table 0x80F2E20 (landing and pillars)'),
    stompCount: v({ normal: [1, 2, 3, 5, 5], lowHp: [1, 3, 4, 6, 6] }, 'rom-verified', 'table 0x80F2D80, second half when HP < 50%'),
    stompBurn: v([48, 36, 24, 24, 24], 'rom-verified', 'table 0x80F2D60 (pillar burn and pause between stomps)'),
    stompPhases: v({ close: 15, rise: 10, hang: 30, fall: 10 }, 'rom-verified', 'attack 0xB timers 0xF, 0xA, 0x1E, 0xA; rises 16 px per frame'),
    stompPillars: v([[-1, 0], [1, 0], [0, -1], [0, 1]], 'rom-verified', 'offsets table 0x80F3824'),
    nozzleDamage: v([40, 120, 220, 220, 220], 'rom-verified', 'attack 0xC, table 0x80F2E28'),
    nozzleCount: v({ normal: [2, 3, 4, 5, 5], lowHp: [4, 5, 6, 7, 7] }, 'rom-verified', 'table 0x80F2DA4'),
    nozzleBurn: v(30, 'rom-verified', 'AttackVars +0x0D from the table at 0x80F2DBC (1E 1E 1E 1E; the disassembly shows it as code), counted down in sub_80F3628'),
    nozzleReach: v(3, 'rom-verified', 't3 0x27 at ROM column 1 of HeatMan\'s row; sub_80C8FA0 hits 3 panels from it (0x4050101), sub_80F38AA highlights the same 3'),
    pillarRise: v(5, 'rom-verified', 'object 0x26 rise timer'),
    pillarFall: v(2, 'rom-verified', 'object 0x26 fall timer'),
  },
  SlashMan: {
    decision: v('5 moves, then: claw combo while counter < 2 (counter += 2 on 8/16, +1 otherwise), else rolling slash; every 5th attack the kunai volleys', 'rom-verified', 'decision 0x80F48E8, step table 0x80F494C'),
    moveWait: v({ first: [36, 30, 24, 24, 24], chained: [6, 3, 1, 1, 1] }, 'rom-verified', 'table 0x80F49CC: after 2+ moves in a row the wait drops'),
    warpTicks: v(3, 'rom-verified', 'vanish 3 / appear 3'),
    comboReady: v([30, 24, 24, 20, 20], 'rom-verified', 'ready pose table 0x80F4A14'),
    comboGap: v(10, 'rom-verified', 'pause between the two swipes (second byte of 0x80F4A14 set)'),
    comboSwipe: v(12, 'rom-verified', 'each swipe animation 0x10/0x11 for 0xC'),
    comboDamage: v([30, 70, 120, 120, 120], 'rom-verified', 'table 0x80F4BD4'),
    comboWait: v([30, 30, 24, 18, 18], 'rom-verified', 'table 0x80F49F4'),
    comboShapes: v({ down: [[-1, -1], [-1, 0], [-1, 1]], side: [[-1, 0], [-2, 0]] }, 'rom-verified', 'collision regions at the panel ahead: 0x700FF04 (list 4, the column) in sub_80F4E44, 0x700FF02 (list 2, that panel and the next) in sub_80F4F14'),
    rollCrouch: v([42, 36, 30, 30, 30], 'rom-verified', 'crouch table 0x80F4A2C'),
    rollDamage: v([60, 140, 240, 240, 240], 'rom-verified', 'table 0x80F4BDC (body contact)'),
    rollSpeed: v([7, 8, 9, 9, 9], 'rom-verified', 'sub_80F50E2: off_80F5154 by version, px a frame'),
    rollWait: v([30, 24, 18, 18, 18], 'rom-verified', 'table 0x80F4A50'),
    kunaiRounds: v(3, 'rom-verified', 'attack 0xC loops until counter 3'),
    kunaiRaise: v([30, 24, 18, 18, 18], 'rom-verified', 'claws-up time table 0x80F4A88'),
    kunaiPatterns: v([[[[3, 0], [5, 2]], [[4, 0], [3, 2]], [[3, 0], [3, 1]]], [[[3, 2], [4, 1]], [[3, 0], [4, 1]], [[3, 1], [3, 2]]], [[[3, 0], [5, 2]], [[3, 1], [5, 2]], [[4, 1], [4, 2]]]], 'rom-verified', 'table 0x80F56D4 by MegaMan row (mirrored for the enemy side); one of 3 at random'),
    kunaiSpin: v('the claws-up time (30 / 24 / 18 / 18) plus 2 frames', 'rom-verified', 't3 0x43 (sub_80CC868): Param2 = Unk_30 = table 0x80F4A88, then 2 frames (sub_80CC892) before it flies'),
    kunaiSpeed: v([5, 6, 6, 7], 'rom-verified', 't3 0x43 (sub_80CC8BA): byte_80CC908 by Param1 = version, px a frame'),
    kunaiDamage: v([30, 70, 120, 120, 120], 'rom-verified', 'table 0x80F4BE4'),
    kunaiWait: v([60, 40, 30, 16, 16], 'rom-verified', 'table 0x80F4A74'),
  },
  EraseMan: { // AI index 4, table 0x80F58F8 (released in 0.8.0 under ChargeMan by mistake)
    portalInterval: v([180, 160, 140, 120], 'rom-verified', 'battle-start object type4 0x88 (spawn hook 0x80F59FE): first after 40 frames, then table 0x80E9A0C'),
    portalStagger: v(20, 'rom-verified', 'rows shuffled (0x80E9AE0), delay = slot × 0x14 (0x80E9A38)'),
    portalOpen: v(24, 'rom-verified', 't3 0x65: Param2 delay counted past 0, then action 4 (animation 0, region on) for Timer 0x0A counted past 0 = 11 frames, action 8 (animation 2) for 0x0C counted past 0 = 13 frames, then the dash (animation 3)'),
    portalSpeed: v([3, 3.5, 4, 4, 4], 'rom-verified', 't3 0x65 action 0xC: X speed byte_80D11EC by Param1 (version, spawn hook sub_80F59FE → sub_800FE36), toward MegaMan until off the field (Timer = distance to the edge ÷ speed) or a hit clears it; it has 1 HP (byte_80D0F84) and can be shot down, not modelled'),
    portalDamage: v([30, 50, 70, 70, 70], 'rom-verified', 'damage kind 1 of EraseMan\'s table'),
    portalTarget: v('a free panel of his own area in each row (rows shuffled), never the column picked for the previous row', 'rom-verified', 'sub_80E9A38: getPanelsInRowIgnoreColumnFiltered with the last column, filter byte_80E9ACC by alliance: 0x20 (panel alliance 1) required, 0x0F880080 excluded; when nothing is left the last column is tried, else the row is skipped'),
    decision: v('moves 5/4/4/3 times (by version); then strike (0xA) 3 or 4 times in a row, then target-and-burst (0xB); after a strike, 0xB follows at once when attack var 0x1A is clear (read here as: the strike missed)', 'rom-verified', 'decision 0x80F594C / 0x80F59E8, move counts 0x80F59E4; meaning of var 0x1A inferred'),
    moveCount: v([5, 4, 4, 3, 3], 'rom-verified', 'table 0x80F59E4'),
    moveWait: v({ slow: [60, 50, 40, 30, 30], fast: [40, 30, 25, 20, 20] }, 'rom-verified', 'table 0x80F5A84, half picked by RNG & 1'),
    warpTicks: v(3, 'rom-verified', 'vanish 3 / appear 3'),
    strikeWindup: v(40, 'rom-verified', 'animation 0x13 (scythe wind-up) with counter 0x28'),
    strikeHold: v(10, 'rom-verified', 'animation 0x14 for 0xA before the hit'),
    strikeDamage: v([60, 90, 120, 120, 120], 'rom-verified', 'table 0x80F5B34'),
    strikeShape: v([[-2, -1], [-2, 0], [-2, 1]], 'rom-verified', 'sub_80F622A: region 0x705FF04 (list 4, a column of 3) two panels ahead'),
    strikeWait: v([60, 50, 40, 30, 30], 'rom-verified', 'table 0x80F5A9C'),
    burstDamage: v([100, 170, 240, 240, 240], 'rom-verified', 'table 0x80F5B44'),
    markerSpeed: v([5, 6, 7, 8, 6], 'rom-verified', 'eye marker t3 0x67 slides 5 / 6 / 7 / 8 px a frame (byte_80D1594 by Param1 = version, sub_800FE36; the 5th version picks 5–7 from AI var 0x0c, 6 taken here), from game panel (6,1) forward along the top row, down at (1,1), back along the bottom row at (1,3) (byte_80D1774), gone once off the field; on the first panel holding MegaMan (flag 0x08000000) it paralyses him (region 0x405FF01, status 0x10, no damage) and EraseMan takes that panel'),
    markerLit: v(7, 'rom-verified', 't3 0x67 state 0: lit in place for Timer 5 counted past 0, then moves'),
    burstShape: v('5 panels ahead in the middle row, or the one marked panel diagonally', 'rom-verified', 'sub_80F6310: beam object 0x68 on panels front × r, middle row + (−1 / 0 / +1) × r (dword_80F6360 by marked row) for r = 1–5 while on the field; off the middle row EraseMan first moves to the middle row beside the marked panel (sub_80F61E4), so only that panel is hit; animation up / straight / down (byte_80D185C); each region clears after one hit'),
    burstTicks: v(60, 'rom-verified', 'state 0x24 Unk_10 = 0x3C, beam objects Param2 = 0x3C; before it: 20 frames (0x14 / 0x20) after the lock'),
    burstWait: v(30, 'rom-verified', 'state 0x30: 0x1E frames after the beam (and after moving back), then the attack ends'),
    startObjectDamage: v([30, 50, 70, 70, 70], 'rom-verified', 'type4 0x88 spawned at battle start (0x80F59FE); behaviour not decoded, not simulated'),
  },
  ChargeMan: { // AI index 5, table 0x80F6454
    decision: v('no idle moves: five attacks alternating 0xB / 0xC (the toggle is never reset, so cycles go B C B C B A C B C B C A …), then 0xA; 60-frame pause (0xD) after each; always returns to his starting panel', 'rom-verified', 'decision 0x80F64B0, pause 0x80F6704, home 0x80F64F4 / 0x80F650A'),
    pause: v(60, 'rom-verified', '0x80F6704'),
    warpTicks: v(3, 'rom-verified'),
    runWait: v(12, 'rom-verified', 'counter 0xC before each run'),
    dashCount: v(5, 'rom-verified', '0xB attack var 0x0E < 5'),
    dashSpeed: v([3, 3.5, 4, 4.5, 4.5], 'rom-verified', 'px/frame, table 0x80F6D7C (40 px per panel)'),
    dashDamage: v([50, 80, 160, 160, 160], 'rom-verified', 'table 0x80F66A4'),
    trainRounds: v(5, 'rom-verified', '0xC attack var 0x0D < 5; first pattern 0, then a random different one'),
    trainSpeed: v([3, 3.5, 4, 4.5, 4.5], 'rom-verified', 'px/frame, table 0x80F7130; 9 panels per round'),
    trainDamage: v([80, 130, 260, 260, 260], 'rom-verified', 'ChargeMan himself, table 0x80F66AC'),
    carDamage: v([30, 50, 100, 100, 100], 'rom-verified', 'cars, table 0x80F74D0'),
    trainPatterns: v([
      [[3, 2], [1, 1], [1, 3]], [[3, 1], [1, 2], [3, 3]], [[3, 3], [1, 1], [2, 2]], [[1, 2], [2, 3], [3, 1]],
      [[3, 2], [1, 1], [2, 3]], [[1, 3], [3, 1], [2, 2]], [[1, 3], [2, 1], [3, 2]], [[3, 2], [1, 1], [2, 3]],
    ], 'rom-verified', '[ChargeMan, car, car] as (lead, game row): ChargeMan table 0x80F70D0, cars 0x80F7478; larger lead = starts further ahead'),
    bigSpeeds: v({ out: [2.3125, 3, 3.3125, 4, 4], back: 2, rush: [8, 9, 10, 11, 11] }, 'rom-verified', 'px/frame, tables 0x80F685C (attack 9, which his decision never picks), 0x80F6A38 (0xA state 0xC), 0x80F6B70 (state 0x14)'),
    bigTargets: v({ out: -1, back: 4, rush: -1 }, 'rom-verified', 'game columns 0 / 5 / 0 (tables 0x80F6870, 0x80F6A4C, 0x80F6B84 by alliance)'),
    bigRushes: v(5, 'rom-verified', '0xA var 0x0D counts rushes; under 5 → state 4 (warp) again'),
    bigWhistle: v(60, 'rom-verified', 'attack var 0x18 = 0x3C (0x80F65A0)'),
    bigDamage: v([100, 150, 300, 300, 300], 'rom-verified', 'table 0x80F669C'),
    bigCars: v(3, 'rom-verified', 'loop in 0x80F73CA spawns three type3 0x87 cars behind him; their damage is not decoded, his is used'),
    bigOrder: v('warp to his back column in MegaMan\'s row; first time: hitch 3 cars, forward one panel, whistle, rush; then 4 more warp-and-rush with no whistle; 30 frames; cars removed', 'rom-verified', 'sub_80F68C4 states 0–0x1C: chooser sub_80F6FEC (game column 6, MegaMan\'s row, else row ±1); state 8 spawns the cars only while var 0x0D = 0 (→ 0xC), else → 0x14; 0x10 whistle with list 7 lit 4 of every 8 frames; 0x14 rush, 0x0D + 1, < 5 → 4; 0x18 30 frames, sub_80F73FA; 0x1C (panel not passable) aborts'),
    flinchThreshold: v(40, 'rom-verified', '0x80F651C: hits under 40 take the no-flinch path; not simulated'),
  },
  SpoutMan: { // AI index 6, table 0x80F763C (BN6's AquaMan)
    decision: v('counter < 4: counter +1 on 12/16, then move (8/16) or water bomb 0xA; counter = 4: reset, then hose 0xB and sprinkler 0xC take turns (0xC only when a jump panel in MegaMan\'s area is free)', 'rom-verified', 'decision 0x80F7690'),
    warpTicks: v([6, 8], 'rom-verified', 'vanish 6 / appear 8'),
    moveWait: v([30, 24, 18, 18, 18], 'rom-verified', 'table 0x80F7740'),
    attackWait: v([30, 24, 20, 16, 16], 'rom-verified', 'tables 0x80F7764 / 0x80F7788 / 0x80F77D0 (+60 with object flag 0xA000; not simulated)'),
    bombDamage: v([20, 60, 110, 110, 110], 'rom-verified', 'table 0x80F7934'),
    bombAim: v([12, 20], 'rom-verified', 'animation 0x13 for 0xC, then 0x14 after 0x14'),
    bombFlight: v(14, 'rom-verified', 't3 0x22 (sub_80C85F4): 4 px a frame over (0x50 − 0x18) px = 14 frames, landing 2 panels ahead'),
    bombPanels: v([2, 3], 'rom-verified', 'chooser 0x80F81C0: 2 or 3 panels in front of MegaMan in his row'),
    hoseDamage: v([40, 120, 220, 220, 220], 'rom-verified', 'table 0x80F793C'),
    hoseCount: v([2, 3, 5, 5, 5], 'rom-verified', 'table 0x80F77A8'),
    hoseGap: v([24, 18, 12, 12, 12], 'rom-verified', 'table 0x80F77AC'),
    hoseAim: v(36, 'rom-verified', 'counter 0x24 while the row highlights (0x80F82B0)'),
    hoseSpray: v(80, 'rom-verified', 'animation 0x15 for AttackVars +0x10 = dword_80F7E2C 0x50 (sub_80F7DBA); 0x12 there is the counter-hit window, not the spray'),
    hoseHitEvery: v(30, 'rom-verified', 't3 0x17 renews its hit regions every 0x1E frames (sub_80C6E90 → sub_80C6F50)'),
    hoseReach: v('first occupied panel ahead in his row (0x0A800000), else MegaMan\'s back column', 'rom-verified', 'sub_80C6F08 with Param3 from sub_80F82E2; the tip panel and the ones above and below it are hit, and every panel between'),
    hosePanel: v([4, 1], 'rom-verified', 'preferred panel 0x80F82AC (game 5,2); otherwise a random panel in that column'),
    sprinklerDamage: v([20, 60, 110, 110, 110], 'rom-verified', 'table 0x80F7944'),
    sprinklerTurns: v([2, 3, 3, 3, 3], 'rom-verified', 'table 0x80F77E4'),
    sprinklerJump: v(35, 'rom-verified', 'animation 0x11 for 0x23'),
    sprinklerPanels: v([[1, 1], [0, 1]], 'rom-verified', 'jump targets 0x80F7828 (game 2,2 then 1,2)'),
    sprinklerStep: v([18, 16, 14, 12, 12], 'rom-verified', 't3 0x29 (sub_80C9238): each spray direction lasts Param3 frames (byte_80F800C by version) with a hit area on its 2 panels for that long; directions horizontal, ↖↘, vertical, ↗↙ (byte_80C93C4 / byte_80C93B0), 4 × turns + 1 of them'),
  },
  TomahawkMan: { // AI index 7, table 0x80F83F4
    eaglePerch: v([5, 1], 'rom-verified', 'spawn hook 0x80F8540, panel bytes 0x80F8578 (game 6,2); totem pole type3 0x41 under it'),
    eagleWait: v(120, 'rom-verified', 'type3 0x40 action 0'),
    eagleWarn: v(20, 'rom-verified', 'row highlight phase 0'),
    eagleLead: v(5, 'rom-verified', 'phase 1 timer'),
    eagleStep: v([5.7, 5, 4.4, 4], 'rom-verified', 'X speed 0x80CC310 (7 / 8 / 9 / 10 px per frame)'),
    eagleDamage: v([20, 40, 60, 60], 'rom-verified', 'table 0x80CC0D8'),
    eagleHp: v(5, 'rom-verified', 'table 0x80CC0D0; any hit sends it back to the perch'),
    eagleReturn: v(30, 'rom-verified', 'phase 3 timer'),
    decision: v('moves until the move counter reaches 4 (2 below half HP); then, until the attack counter reaches 6/3/3/3, axe throw 0xA if MegaMan is 3+ panels from the border, otherwise swing 0xB; then the row chop 0xC', 'rom-verified', 'decision 0x80F8448, distance 0x80F8610, counts 0x80F853C'),
    moveCount: v({ normal: 4, lowHp: 2 }, 'rom-verified'),
    moveWait: v([40, 30, 20, 10, 10], 'rom-verified', 'table 0x80F85D0 (+60 with flag 0xA000; not simulated)'),
    attackCount: v([6, 3, 3, 3, 3], 'rom-verified', 'table 0x80F853C'),
    warpTicks: v([3, 3], 'rom-verified'),
    throwDamage: v([40, 80, 120, 120, 120], 'rom-verified', 'table 0x80F86BC'),
    throwMark: v(60, 'rom-verified', 'highlight for 0x3C (0x80F87FE)'),
    throwShape: v('the axe flies a full loop: up from him, across his target column on the middle row, and back from below, hitting each panel it enters (the target column is lit first)', 'rom-verified', 't3 0x3A (sub_80CB2A8 / sub_80CB45C): centre between his column and Param2 on the middle row, radius half that distance in pixels on both axes, angle from 0x40 by Param1\'s speed; region 1 renewed on every new panel'),
    axeSpeed: v([4, 5, 5, 6], 'rom-verified', 'byte_80CB344 (angle units of 1/256 a turn per frame, by Param1 = version)'),
    axeLife: v([64, 51, 51, 42], 'rom-verified', 'off_80CB358: one full turn'),
    throwWait: v([20, 16, 8, 0, 0], 'rom-verified', 'table 0x80F85F8'),
    swingDamage: v([40, 80, 120, 120, 120], 'rom-verified', 'table 0x80F86C4'),
    swingWindup: v(24, 'rom-verified', 'animation 0xF for 0x18 with the area highlighted (0x80F8EAA)'),
    swingHit: v(10, 'rom-verified', 'animation 0x10, collision when the 0x1E counter reaches 0x14'),
    swingShape: v([[-1, -1], [-1, 0], [-1, 1], [-2, -1], [-2, 0], [-2, 1]], 'rom-verified', 'sub_80F8A9C: region 0x700FF11 (list 0x11: two columns × three rows) at the panel ahead'),
    swingWait: v([38, 30, 24, 16, 16], 'rom-verified', 'table 0x80F85E4'),
    chopDamage: v([80, 160, 240, 240, 240], 'rom-verified', 'table 0x80F86CC'),
    chopRaise: v(30, 'rom-verified', 'animation 0x11 for 0x1E (eagle object type4 0x32)'),
    chopHit: v(10, 'rom-verified', 'animation 0x12, wave spawned when the 0x1E counter reaches 0x14'),
    chopStep: v(5, 'rom-verified', '0x80F8E48: one wave object per panel along his row, 5 frames apart'),
    chopWait: v([60, 50, 30, 16, 16], 'rom-verified', 'table 0x80F860C'),
    eagle: v('type3 0x40 eagle with HP placed at battle start (0x80F8540); 0xC calls it in', 'rom-verified', 'not simulated'),
  },
  TenguMan: { // AI index 8, table 0x80F8FAC
    decision: v('moves until the move counter reaches 5 (3 below half HP; +1 on 14/16); then up to 7 attacks (4 below half HP): nose spear 0xA, and tornadoes 0xB every 2nd one or so; then the dash 0xC', 'rom-verified', 'decision 0x80F9000'),
    moveCount: v({ normal: 5, lowHp: 3 }, 'rom-verified'),
    attackCount: v({ normal: 7, lowHp: 4 }, 'rom-verified'),
    moveWait: v({ normal: [48, 36, 24, 24, 24], chained: 1 }, 'rom-verified', 'table 0x80F90FC; after a move that bumped the chain counter (RNG & 15 <= 8) the next pause is 1 frame (+30 with flag 0xA000; not simulated)'),
    warpTicks: v([3, 3], 'rom-verified'),
    noseDamage: v([30, 70, 130, 130, 130], 'rom-verified', 'table 0x80F9284'),
    noseBrace: v([24, 18, 18, 12, 12], 'rom-verified', 'table 0x80F9114; animation 0x15 with the 3 panels ahead lit (0x80F99FC)'),
    noseHit: v(3, 'rom-verified', 'sub_80F94D8: Unk_10 = 0x14 on the first frame, minus 1 a frame, the 3 panels ahead (sub_80F99CA, list 1 each) hit at 0x11 = 3 frames in'),
    noseWait: v([0, 111, 0, 66, 66], 'rom-verified', 'read through pointer 0x80C1014 (code bytes, an original-game quirk)'),
    tornadoDamage: v([30, 70, 130, 130, 130], 'rom-verified', 'table 0x80F928C'),
    tornadoWindup: v([30, 26, 22, 18, 18], 'rom-verified', 'table 0x80F913C, animation 0xF'),
    tornadoLife: v(40, 'rom-verified', 'attack var 0x0E = 0x28'),
    tornadoPatterns: v([
      [[1, 3, 0], [2, 1, 1], [3, 1, 1]], [[1, 3, 0], [2, 1, 1], [3, 3, 0]], [[1, 3, 0], [2, 3, 0], [3, 1, 1]], [[1, 1, 1], [2, 3, 0], [3, 1, 1]],
      [[1, 3, 0], [2, 1, 1], [3, 1, 1]], [[1, 3, 0], [2, 3, 0], [3, 1, 1]], [[1, 1, 2], [1, 2, 2], [3, 3, 3]], [[1, 2, 2], [1, 3, 2], [3, 1, 3]],
    ], 'rom-verified', 'table 0x80F9A94: (game column, game row, kind) in MegaMan\'s area; pattern = RNG & 3 (not the last one), +4 above the base version'),
    tornadoDrift: v({ 0: [0, -1], 1: [0, 1], 2: [1, 0], 3: [-1, 0] }, 'rom-verified', 't3 0x47 (sub_80CCED0): byte_80CCF80 (0,−1) (0,1) (1,0) (−1,0), X times −front'),
    tornadoLit: v([24, 20, 18, 16], 'rom-verified', 'Param3 = Unk_0c from 0x10121418 by version (sub_80F9E58): lit this long, then it lands and stays 60 frames (sub_80CCEAC)'),
    tornadoSpeed: v([1.5, 2, 2.5, 3], 'rom-verified', 'byte_80CCF6C by Param1 = version (sub_800FE36), px per frame; it drifts for Param4 (40) frames then fades for 30'),
    dashDamage: v([60, 140, 260, 260, 260], 'rom-verified', 'table 0x80F9294'),
    dashArms: v([20, 16, 16, 12, 12], 'rom-verified', 'table 0x80F9150, animation 0x11'),
    dashMark: v(20, 'rom-verified', 'path highlighted for 0x14 (0x80F9BDC)'),
    dashSpeed: v([10, 12, 12, 12, 12], 'rom-verified', 'X speed table 0x80F9884 by version (px per frame over 40 px panels); Y speed 6 / 7.2 = one row per column'),
    dashPaths: v({ starts: [[6, 0, 0, 7], [4, 3, -1, 5], [4, -1, 1, 5], [6, 2, 0, 7]], pick: { base: 'top row (kind 0), bottom row (kind 3) if MegaMan is in the bottom row', ex: 'MegaMan at back middle → kind 0; at back top or middle top → kind 1; elsewhere kind 2' } }, 'rom-verified', '0x80F9B4C: position table 0x80F9BB8, starts 0x80F9BD4 (x mirrored for the enemy side), dy 0x80F98A8 (0, -1, +1, 0), columns 0x80F98AC (7, 5, 5, 7); [x, y, dy, columns] in app coordinates'),
  },
  GroundMan: { // AI index 9, table 0x80F9D40
    decision: v('2 moves, then attack; attacks run drill pop-up 0xA, 0xA, then alternate drill missiles 0xB / drill tank 0xC', 'rom-verified', 'decision 0x80F9D94'),
    moveWait: v([30, 25, 20, 15, 15], 'rom-verified', 'table 0x80F9E54 (+60 with flag 0xA000; not simulated)'),
    warpTicks: v([4, 9], 'rom-verified'),
    popDamage: v([60, 100, 150, 150, 150], 'rom-verified', 'table 0x80FA050'),
    popMark: v([24, 20, 18, 16, 16], 'rom-verified', 'table 0x80F9E68: MegaMan\'s panel highlighted'),
    popHold: v(30, 'rom-verified', 'animation 0x13 with counter 0x1E, then 0x14 for 0x14'),
    popWait: v([30, 25, 20, 15, 15], 'rom-verified', 'table 0x80F9E8C'),
    missileDamage: v([90, 150, 230, 230, 230], 'rom-verified', 'table 0x80FA058'),
    missileAim: v([24, 20, 18, 16, 16], 'rom-verified', 'table 0x80F9EA0'),
    missilePatterns: v([[[1, 2], [1, 1], [3, 3]], [[1, 1], [1, 3], [3, 2]], [[1, 2], [1, 3], [3, 1]], [[1, 2], [3, 1], [3, 3]]], 'rom-verified', 'table 0x80FABD4: [GroundMan, clone, clone] as (game column from the back edge, game row); RNG & 3'),
    missileFlight: v(40, 'rom-verified', 'counter 0x28 while flying'),
    missileWait: v([60, 50, 40, 30, 30], 'rom-verified', 'table 0x80F9EC4'),
    tankDamage: v([120, 200, 300, 300, 300], 'rom-verified', 'table 0x80FA060'),
    tankCharge: v([12, 60], 'rom-verified', 'animation 0x11 for 0xC, then 0x12 for 0x3C'),
    tankRun: v(40, 'rom-verified', 'counter 0x28 while driving'),
    rockDamage: v([60, 100, 150, 150, 150], 'rom-verified', 'table 0x80FA068'),
    rockLit: v([30, 26, 22, 22], 'rom-verified', 'code bytes 0x80F9ED8 (Unk_0c → rock Param1 via 0x80FAC8A): frames each rock stays lit before falling'),
    rockRounds: v([3, 3, 4, 5, 5], 'rom-verified', 'table 0x80F9EF8'),
    rockCount: v([2, 3, 3, 3, 3], 'rom-verified', 'table 0x80F9EFC: first rock on MegaMan\'s panel, the rest shuffled around him (0x80FAC34)'),
    rockGap: v(10, 'rom-verified', 'counter 0x0A between rounds'),
    rockFall: v(25, 'rom-verified', 't3 0x80 (0x80D5482): from Z 160 at 0x65000 a frame for 0x19 frames, after Param1 lit frames'),
    tankWait: v([60, 50, 40, 30, 30], 'rom-verified', 'table 0x80F9F20'),
  },
  DustMan: { // AI index 10, table 0x80FAD9C
    decision: v('1 move between attacks; junk throw 0xB (then 0xC every so often: counter +1 on 12/16), up to 7 attacks (5 below half HP), then the vacuum 0xA', 'rom-verified', 'decision 0x80FADF0'),
    moveWait: v([30, 24, 18, 18, 18], 'rom-verified', 'table 0x80FAEC0 (+60 with flag 0xA000; not simulated)'),
    attackCount: v({ normal: 7, lowHp: 5 }, 'rom-verified'),
    warpTicks: v([4, 10], 'rom-verified'),
    vacuumDamage: v([100, 150, 200, 200, 200], 'rom-verified', 'table 0x80FB0C4'),
    vacuumOpen: v(2, 'rom-verified', 'table 0x80FAEE0, animation 0x10'),
    vacuumPull: v(48, 'rom-verified', 'table 0x80FAEE4: suction (type4 0x41) runs for 0x30'),
    vacuumStep: v(12, 'rom-verified', 'the suction is t4 0x41, the same wind object as VacuumFan (sub_80E52B0): a gust every 0xC frames down one row, cycling middle → top → bottom, each pulling MegaMan a panel forward if he is in that row'),
    vacuumHit: v(10, 'rom-verified', 'sub_80FB366: Unk_10 = 0x16 on the first frame, minus 1 a frame; the front collision (sub_80FB81E) at 0x0C = 10 frames in'),
    vacuumWait: v([30, 24, 18, 12, 12], 'rom-verified', 'table 0x80FAF08'),
    junkDamage: v([50, 80, 110, 110, 110], 'rom-verified', 'table 0x80FB0CC'),
    junkWindup: v(25, 'rom-verified', 'animation 0xF for 0x19'),
    junkMark: v([18, 18, 12, 12, 12], 'rom-verified', 'table 0x80FAF40: target panel lit'),
    junkFlight: v([9, 9.5, 10, 10.5], 'rom-verified', 't3 0x83 (byte_80D5A8C by Param1 = version): px per frame from 18 px ahead of him straight to the target panel, then it lands; the hit and the crack come 5 frames after (Timer 0x1E → 0x19, sub_80D5994), with a shake of 0x14'),
    junkWait: v([24, 24, 18, 18, 18], 'rom-verified', 'table 0x80FAF2C'),
    shotDamage: v([30, 50, 70, 70, 70], 'rom-verified', 'table 0x80FB0D4'),
    shotLead: v(18, 'rom-verified', 'table 0x80FAF70'),
    shotCount: v(3, 'rom-verified', 'table 0x80FAF74'),
    shotGap: v(12, 'rom-verified', 'table 0x80FAF78'),
    shotSpeed: v([5, 5.5, 6, 6.5], 'rom-verified', 't3 0x84 (byte_80D5B74 by Param1 = version), px per frame; a new region on every new panel'),
    shotWait: v([30, 30, 24, 24, 24], 'rom-verified', 'table 0x80FAF9C'),
  },
  BlastMan: { // AI index 12, table 0x80FD104
    decision: v('3 moves, then: fireball 0xB at once if one of his blasts sits right in front of MegaMan; otherwise fire punch 0xA twice, then 0xB or the fire storm 0xC (8/16 each)', 'rom-verified', 'decision 0x80FD158, blast check 0x80FD31C'),
    moveWait: v([60, 24, 18, 12, 12], 'rom-verified', 'table 0x80FD298 (+60 with flag 0xA000; not simulated)'),
    warpTicks: v([3, 4], 'rom-verified'),
    punchDamage: v([10, 50, 90, 140, 140], 'rom-verified', 'table 0x80FD408'),
    punchWindup: v(30, 'rom-verified', 'idle 0x1E after appearing'),
    punchHit: v(18, 'rom-verified', 'animation 5 with counter 0x12, then type3 0x1F blast on the panel in front'),
    blastStep: v([14, 12, 10, 8], 'rom-verified', 't3 0x1F (sub_80C8144): steps a panel ahead every Param2 frames (dword_80FD6F0 by version, sub_80FD6A6) until it leaves the field or hits'),
    punchWait: v([30, 24, 16, 12, 12], 'rom-verified', 'table 0x80FD2BC'),
    fireballDamage: v([10, 50, 90, 140, 140], 'rom-verified', 'table 0x80FD410'),
    fireballRange: v([3, 4, 4, 5, 5], 'rom-verified', 'table 0x80FD2F4: panels lit in front (0x80FDCA4)'),
    fireballMark: v(40, 'rom-verified', 'idle 0x0A, then animation 7 for 0x1E with the panels lit'),
    fireLife: v(80, 'rom-verified', 't3 0x20 does not travel: it puts fire on every lit panel at once (sub_80C82D0, Param3 = the range) for Param2 = 80 frames (dword_80FD8AC)'),
    fireballWait: v([80, 70, 60, 50, 50], 'rom-verified', 'table 0x80FD2E0'),
    stormDamage: v([20, 80, 150, 270, 270], 'rom-verified', 'table 0x80FD418'),
    stormCharge: v(120, 'rom-verified', 'animation 0xA with type4 0x1A for attack var 0x0D = 0x78'),
    stormPatterns: v('0: from the right edge along all 3 rows; 1: from the left edge; 2: from the bottom along all 6 columns; 3: from the top', 'rom-verified', '0x80FDC2A; the base version always uses 0, others pick from table 0x80FD3B4 (6/16, 4/16, 3/16, 3/16)'),
    stormSpeed: v([8, 10, 10, 12], 'rom-verified', 't3 0x21 speed table byte_80C8454 by Param1 = version (sub_80FDC2A): px a frame, 40 px a column, 24 a row'),
    stormWait: v([60, 50, 40, 30, 30], 'rom-verified', 'table 0x80FD318'),
  },
  DiveMan: { // AI index 13, table 0x80FDDB0
    mineInterval: v([80, 60, 48, 48], 'rom-verified', 'battle-start object type3 0x36: 0x80CABFC'),
    mineSecond: v([12, 12, 6, 6], 'rom-verified', 'second mine delay 0x80CAC40'),
    mineDamage: v([10, 20, 50, 90], 'rom-verified', 'damage kind 2 (0x80FDFE4 table)'),
    mineArm: v(6, 'rom-verified', 'type3 0x37: harmful from timer 0x24 of 0x2A'),
    mineLaunch: v(42, 'rom-verified', 'type3 0x37 timer 0x2A, then animation 0x18 and flight'),
    mineStep: v([7.1, 6, 5.5, 4.4], 'rom-verified', 'X speed 0x80CADCC (5.6 / 6.6 / 7.3 / 9 px per frame over 40 px panels)'),
    minePause: v('paused while DiveMan uses torpedoes or the big wave', 'rom-verified', '0x80CAB90 checks owner action 0xA / 0xB'),
    mineTarget: v('both picked at once from the free panels of his own area: first in MegaMan\'s row, second in one of the other two rows', 'rom-verified', 'sub_80CAC82: getPanelsInRowFiltered (row = MegaMan\'s, ExtraVars+0x13) and getPanelsIgnoreColumnFiltered (every row but that one), filter byte_80CAD04 by the object\'s alliance (DiveMan\'s, copied in sub_80CAC58): 0x30 required = standable + panel alliance 1 (flag 0x20 = panel alliance << 5, _object_updatePanelParameters), 0x0F880080 excluded; none → no mine'),
    decision: v('swims 2 times (never back to the panel he just left), then: torpedoes 0xA on 6/16 or surfacing pause 0xC on 10/16, three times; then the big wave 0xB', 'rom-verified', 'decision 0x80FDE04'),
    moveWait: v(0, 'rom-verified', 'table 0x80FDF5C is all zero: he keeps swimming'),
    swimTicks: v([14, 12], 'rom-verified', 'animation 8 (dive) for 0x0E, then glides submerged for 0x0C (0x80FE0D4)'),
    surface: v(19, 'rom-verified', 'animation 7 + sound 0xE1 for 0x13'),
    pauseWait: v([42, 36, 30, 24, 24], 'rom-verified', 'table 0x80FDFA8 (0xC does nothing else)'),
    torpedoDamage: v([20, 40, 100, 180, 180], 'rom-verified', 'table 0x80FE020'),
    torpedoCount: v(2, 'rom-verified', 'table 0x80FDF94'),
    torpedoAim: v([30, 26], 'rom-verified', 'idle 0x1E, then animation 6 with counter 0x12 for 0x1A per torpedo'),
    torpedoFlight: v(35, 'rom-verified', 't3 0x38 (sub_80CAFC8): a thrown arc (math_getThrowSpeeds) onto the target panel over ExtraVars = 0x23 frames (byte_80CAF78), the target lit every 8 frames; it bursts on landing'),
    torpedoWait: v([19, 224, 0, 240, 240], 'rom-verified', 'read through pointer 0x810141E (code bytes, an original-game quirk)'),
    waveDamage: v([30, 60, 150, 270, 270], 'rom-verified', 'table 0x80FE028'),
    waveLift: v([34, 20], 'rom-verified', 'surface 0x22, then animation 4 for 0x14 while the rows light up (0x80FE72C)'),
    waveHit: v(10, 'rom-verified', 'animation 5 with counter 0x12; waves spawn (0x80FE6C8) and the screen shakes'),
    waveRows: v('every row whose front enemy panel is normal (so normally all 3)', 'rom-verified', '0x80FE6C8 / spawnDivemanWaveObject_80CB1E2'),
    waveShape: v('MegaMan\'s closest panel in each row for 0x20 frames; the two behind it from 0x13 frames in', 'rom-verified', 't3 0x39 (0x80CB184, regions 0xA050201) spawned by 0x80FE6C8; effect 0x2B at Timer 7 and 0'),
    waveWait: v(20, 'rom-verified', 'table 0x80FDFCC'),
    startObjectDamage: v([10, 20, 50, 90, 90], 'rom-verified', 'type3 0x36 spawned at battle start (0x80FDEC4); behaviour not decoded, not simulated'),
  },
  CircusMan: { // AI index 14, table 0x80FE890
    decision: v('no separate moves (each attack starts with a hop); clap 0xA, every 2nd or so the lion hoop 0xB (counter +1 on 8/16); after 5 counted attacks (+1 on 14/16) the tent 0xC', 'rom-verified', 'decision 0x80FE8E4'),
    hop: v(30, 'rom-verified', 'animation 4 jump arc for 0x1E to chooser 0x80FF614'),
    clapDamage: v([20, 50, 100, 130, 130], 'rom-verified', 'table 0x80FEC44'),
    clapMark: v([20, 16, 12, 6, 6], 'rom-verified', 'table 0x80FEA00, animation 7 with the region lit'),
    clapCount: v([1, 3, 3, 5, 5], 'rom-verified', 'table 0x80FEA04'),
    clapShape: v('MegaMan\'s column', 'rom-verified', 'the hands (t3 0x5D × 2, Param2 0 / 1, sequences 60 / 61) spawn with animation 8 (sub_80FEFA4 → sub_80FF680); the first one hits region 0x4050604 (list 4, a column of 3) at its panel'),
    clapHit: v(5, 'rom-verified', 't3 0x5D (sub_80D0168): Timer 0x14, the hit at 0x0F = 5 frames after the hands appear; a catch (MegaMan in that column) ends the series early'),
    attackWait: v(14, 'rom-verified', 'tables 0x80FE9DC / 0x80FEA34'),
    lionDamage: v([20, 50, 100, 130, 130], 'rom-verified', 'table 0x80FEC4C'),
    lionLead: v(10, 'rom-verified', 'table 0x80FEA68'),
    lionGap: v([30, 30, 20, 20, 20], 'rom-verified', 'table 0x80FEA6C'),
    lionCount: v([3, 3, 3, 5, 5], 'rom-verified', 'table 0x80FEA70'),
    lionSpeed: v([6, 6.5, 7, 7.5], 'rom-verified', 'lion t3 0x5F: byte_80D0444 by Param1 = version, px per frame (about 6 frames a panel)'),
    tentDamage: v([3, 5, 5, 5, 5], 'rom-verified', 'table 0x80FEC54, per hit while trapped'),
    tentHold: v([180, 240, 300, 360, 360], 'rom-verified', 'table 0x80FEAD0: how long MegaMan stays trapped (type4 0x8B)'),
    tentTries: v([1, 3, 3, 3, 3], 'rom-verified', 'code bytes at 0x80FEAF4 read as data'),
    tentGap: v([16, 12, 8, 8, 8], 'rom-verified', 'code bytes at 0x80FEAF8 read as data'),
    tentMark: v(6, 'rom-verified', 'animation 0xC, target panel lit for attack var 0x0C = 6'),
    tentLeap: v([19, 10], 'rom-verified', 'animation 0xD for 0x13, animation 0xE drop for 0x0A'),
    tentTick: v(8, 'rom-verified', 't4 0x8B (sub_80E9EA0): a hit whenever Timer & 7 is 0'),
    tentMash: v('every 30 frames, 3 or more fresh D-pad presses cut 20 frames from the trap (only while more than 20 are left)', 'rom-verified', 'sub_80E9F1C: joypad bits 0x10 / 0x20 / 0x40 / 0x80'),
    tentWait: v({ base: [22, 16, 10, 8, 8], alternate: 16 }, 'rom-verified', 'table 0x80FEAA0; every other tent adds 16'),
  },
  JudgeMan: { // AI index 15, table 0x80FF8B0
    decision: v('2 moves, then attack: with his law book out he whips (14/16) or moves; without it, whips then the book press 0xB every 3rd or so; every 5th attack alternates book press 0xB and summoning the law book 0xC', 'rom-verified', 'decision 0x80FF904'),
    moveWait: v([36, 30, 24, 18, 18], 'rom-verified', 'table 0x80FFA74 (+60 with flag 0xA000; not simulated)'),
    warpTicks: v([2, 2], 'rom-verified'),
    whipDamage: v([30, 50, 80, 100, 100], 'rom-verified', 'table 0x80FFB54'),
    whipMark: v([22, 18, 16, 12, 12], 'rom-verified', 'table 0x80FFA88: the row ahead lit'),
    whipWind: v([30, 28, 26, 20, 20], 'rom-verified', 'read through pointer 0x80FFA9C (code bytes); collision when it drops to 0x10'),
    whipReach: v(3, 'rom-verified', '0x810007C: collision 1, 2 and 3 panels ahead'),
    pressDamage: v([30, 50, 80, 100, 100], 'rom-verified', 'table 0x80FFB5C'),
    pressMark: v([36, 30, 24, 18, 18], 'rom-verified', 'table 0x80FFAD4: MegaMan\'s front column lit (0x81000F6)'),
    pressWait: v([36, 30, 24, 18, 18], 'rom-verified', 'table 0x80FFAC0'),
    pressShape: v('two books from the top and bottom panels of the column after MegaMan\'s front one; each walks toward him, stepping a row toward him whenever he is ahead and in another row', 'rom-verified', 'sub_80FFE72: list 5 lit 4 frames of every 8 for pressMark (sub_81000F6); sub_8100106 spawns t3 0x6D at rows 1 and 3 (filter 0x10 / 0x0F880080); book: animation 0xA, 0x1E frames past 0, then animation 0xB; at each panel centre sub_80D2222 turns it toward MegaMan\'s row while he is not behind it, then forward again; gone off a standing panel or on a hit; 30 frames after the spawn JudgeMan returns to idle'),
    bookSpeed: v([1, 1.5, 2, 2.5, 2.5], 'rom-verified', 'byte_80D20D8 by Param1 (version), px a frame'),
    bookHp: v([8, 12, 16, 20, 20], 'rom-verified', 'byte_80D202C; MegaMan\'s shots breaking it are not modelled'),
    bookHp: v([8, 12, 16, 24, 24], 'rom-verified', 'table 0x80D25CC (type3 0x70 HP by version)'),
    bookMark: v([24, 20, 18, 16, 16], 'rom-verified', 'table 0x80FFAE8; placed at the front of his area in MegaMan\'s row (0x8100144)'),
  },
  ElementMan: { // AI index 16, table 0x81002A8
    decision: v('3 moves (2 above the base version), then attacks: a basic tower 0xF and his current element\'s attack take turns (the tower sometimes skips the moves before the next attack); after 3 attacks he changes element 0xA', 'rom-verified', 'decision 0x8100308, move counts 0x810039C'),
    moveCount: v([3, 2, 2, 2, 2], 'rom-verified', 'table 0x810039C'),
    moveWait: v([30, 24, 18, 12, 12], 'rom-verified', 'table 0x8100408 (+60 with flag 0xA000; not simulated)'),
    warpTicks: v([2, 2], 'rom-verified', 'move 9 (sub_810077C / sub_81007E4): Unk_10 = 2 to vanish, 2 to appear'),
    elementOrder: v(['none', 'wood', 'fire', 'elec', 'aqua'], 'rom-verified', '0xA (0x81008C2): index = (index + 1) mod 5; byte_810090C (0, 4, 1, 3, 2) = element codes (4 wood, 1 fire, 3 elec, 2 aqua); decision 0x8100308 picks 0xD / 0xB / 0xE / 0xC for index 1 / 2 / 3 / 4. Before 0.99.0 the app had aqua and wood, fire swapped round'),
    elementPalette: v({ none: 0, wood: 6, fire: 2, elec: 8, aqua: 4 }, 'rom-verified', 'palette bytes off_8100918 by cycle index (0, 6, 2, 8, 4); checked by drawing them: 2 red, 4 blue, 6 green, 8 yellow; odd palettes are the lighter flash'),
    changeTicks: v([19, 20, 10, 10], 'rom-verified', '0xA: animation 5 for 0x13, animation 6 + sound for 0x14, white flash 0x0A, animation 0 for 0x0A'),
    twisterSpeed: v([4, 4.5, 5, 5.5, 5.5], 'rom-verified', 'type3 0x90 speed 0x80D7248 (px per frame)'),
    twisterLegs: v([200, 48, 240], 'rom-verified', 'leg lengths 0x80D725C in px: forward 5 panels, 2 rows across, back 6 panels; directions 0x80D726C'),
    twisterStart: v('a free panel of his back column; turns down from the top row, up from the middle and bottom rows (from the middle it leaves the field)', 'rom-verified', 'start 0x810112C: random panel of game column 1 / 6 through filter 0x10000 / 0x0F880080; t3 0x90 (sub_80D708C): ExtraVars = 0 on game row 1, else 3, indexing byte_80D726C (forward, down, back / forward, up, back); waits 0x0A past 0, then each leg for length ÷ speed frames from its panel; gone on a hit'),
    elementIds: v({ fire: 1, aqua: 2, elec: 3, wood: 4 }, 'rom-verified', 'element enum ELEM_HEAT 1 … ELEM_WOOD 4; ExtraVars 2 → 0xB (sets element 1, fire), 4 → 0xC (2, aqua), 1 → 0xD (4, wood), 3 → 0xE (3, elec), anything else → 0xF'),
    towerDamage: v([60, 100, 140, 240, 240], 'rom-verified', 'table 0x8100708 (0xF basic attack: type3 0x90, a tornado on sprite 0x10/0x42)'),
    towerMark: v(10, 'rom-verified', 'table 0x8100534'),
    towerWait: v([1, 1, 1, 1, 1], 'rom-verified', 'read via 0x8100558 (code bytes)'),
    fireDamage: v([60, 90, 120, 200, 200], 'rom-verified', 'table 0x81006E8 (0xB fire: falling meteors, type3 0x8D sprite 0xC/0x31)'),
    fireCount: v({ normal: [4, 4, 5, 6, 6], lowHp: [6, 6, 8, 10, 10] }, 'rom-verified', 'table 0x8100464'),
    fireMark: v(10, 'rom-verified', 'table 0x810041C: each target panel lit first'),
    fireWait: v([20, 16, 14, 12, 12], 'rom-verified', 'table 0x8100440'),
    aquaDamage: v([30, 50, 70, 120, 120], 'rom-verified', 'table 0x81006F0 (0xC aqua: type3 0x8E, sparkle 0x10/0x0F; turns its panel to ice, 0x80D6E70)'),
    aquaMark: v([16, 14, 12, 10, 10], 'rom-verified', 'table 0x810047C'),
    aquaReach: v('the 3 panels of the column ahead of him, after he warps in front of MegaMan', 'rom-verified', 'sub_8100A2C: chooser sub_8100F8A = MegaMan\'s panel + 1 toward ElementMan, else a random one of the two diagonals (filter 0x10 / 0x0F880080), none → attack ends; warp 2 / 2, animation 5 for 0x13, list 4 lit 4 of every 8 frames for aquaMark, animation 7 + 3 bursts (sub_81010A0: column ahead, rows −1 / 0 / +1), 0x1E frames, elementWait, warp back to his panel'),
    woodDamage: v([30, 50, 70, 120, 120], 'rom-verified', 'table 0x81006F8 (0xD wood: type3 0x8F, his tower animation 0x12/0x13; turns its panel to grass, 0x80D7008)'),
    woodLead: v(10, 'rom-verified', 'table 0x81004C0'),
    woodGap: v([20, 16, 12, 10, 10], 'rom-verified', 'table 0x81004C4'),
    woodCount: v(5, 'rom-verified', 'loop until 5 in 0xD'),
    elecDamage: v([60, 100, 140, 240, 240], 'rom-verified', 'table 0x8100700 (0xE, type4 0x57 at the first panel ahead)'),
    elecLead: v(10, 'rom-verified', 'table 0x81004FC'),
    elementWait: v([40, 36, 32, 28, 28], 'rom-verified', 'tables 0x81004A0 / 0x81004E8 / 0x8100520'),
  },
  Colonel: { // AI index 18, table 0x8101328
    decision: v('2 moves; if MegaMan stands on a corner or the centre of his area, Screen Divide 0xA aimed at that spot (EX and up follow with a second cut), otherwise after 3 checks alternate cannon 0xB and lance 0xC (lance + cannon below half HP); when MegaMan\'s HP is at or under the finisher damage, every 3rd decision is the finisher 0xD', 'rom-verified', 'decision 0x8101360 / 0x81013AA, position table 0x81015D4'),
    moveWait: v([30, 24, 20, 16, 16], 'rom-verified', 'table 0x8101494'),
    warpTicks: v([3, 3], 'rom-verified', 'move 9 (sub_81030C0 / sub_8103110): Unk_10 = 3 to vanish, 3 to appear'),
    divideSpots: v([[0, 0, 1], [0, 2, 2], [1, 1, 3], [2, 0, 3], [2, 2, 3]], 'rom-verified', 'table 0x81015D4 (game x mirrored): MegaMan panel → cut pattern'),
    divideShapes: v({ 1: [[0, 0], [1, 1], [2, 2]], 2: [[0, 2], [1, 1], [2, 0]], 3: [[1, 1], [2, 0], [2, 2]], 4: [[0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [2, 2]] }, 'rom-verified', 'panel offset lists 0x12 / 0x13 / 0x1F / 0x22 around game panel (2,2) (0x8103966, dword 0x8103A04), mirrored for his side: the two diagonals, the centre with the two front corners, and an hourglass (the follow-up). Before 0.100.0 patterns 3 and 4 were read as an X and a cross'),
    divideDamage: v([80, 120, 190, 300, 300], 'rom-verified', 'table at 0x81017C4[0]'),
    divideFollowDamage: v([100, 150, 240, 380, 380], 'rom-verified', 'table at 0x81017C4[1]'),
    divideMark: v([30, 24], 'rom-verified', 'cut lit for 0x1E (follow-up 0x18): tables 0x81014BC / 0x81014E4'),
    divideWait: v([24, 40], 'rom-verified', 'tables 0x81014A8 / 0x81014D0'),
    cannonDamage: v([50, 80, 130, 210, 210], 'rom-verified', 'table at 0x81017C4[2]'),
    cannonCount: v([2, 3, 3, 4, 4], 'rom-verified', 'table 0x81014F8'),
    cannonGap: v([30, 26, 22, 18, 18], 'rom-verified', 'table 0x8101520'),
    cannonFall: v([20, 18, 16, 14], 'rom-verified', 't3 0x53 (0x80CEB00): 11 frames on his panel, up off screen for 20, target lit 10, then falls from Z 192 for these frames (0x80CED3C); the first on MegaMan\'s panel, the rest on (2,1)/(2,3)/(3,2)/(1,2) (0x80CEE1C)'),
    cannonWait: v([20, 16, 12, 10, 10], 'rom-verified', 'table 0x810150C'),
    spot: v('Screen Divide, the cannon and the soldiers start with a warp to his back column, in a row other than MegaMan\'s', 'rom-verified', '0x81038A4 / 0x81038FE'),
    soldierDamage: v([30, 50, 70, 70, 70], 'rom-verified', 'table at 0x81017C4[3] (0xC)'),
    soldierCount: v([1, 1, 1, 2, 2], 'rom-verified', 'table 0x8101548'),
    soldierShape: v('soldiers (t3 0x54, sprite 0x10/0x1D) on game column 1 (facing right, behind MegaMan) or 4 (facing MegaMan), MegaMan\'s row first; each waits, fires 3 shots down its row 10 frames apart, then leaves', 'rom-verified', '0x8103A20 (columns 0x8103B00), t3 0x54 (0x80CEE9C … 0x80CF030), direction 0x80CF080'),
    soldierLead: v([40, 30, 26, 20], 'rom-verified', 'dword 0x80CEF8C: stands this + 20 frames, fires, then this long again before leaving (15)'),
    soldierHp: v([2, 5, 10, 20], 'rom-verified', 'byte_80CEE70 by version: soldiers can be shot down'),
    soldierWait: v([80, 70, 66, 60, 60], 'rom-verified', 'table 0x8101534'),
    finisherDamage: v([150, 220, 350, 550, 550], 'rom-verified', 'table at 0x81017C4[4]; also the HP threshold that unlocks it (0x81015E4)'),
    finisherShape: v('appears 2 panels in front of MegaMan (animation 9) and sends a grab (t3 0x57, sequence 26) one panel ahead at 6 px a frame; if it touches MegaMan, time stops (t4 0x43): after 40 frames MegaMan\'s panel is hit once, and Colonel is shown behind him (game column 1) thrusting for 60 frames', 'rom-verified', '0x8103936, 0x81036A6, t3 0x57 (0x80CF700), t4 0x43 (0x80E5600 / 0x80E566C / 0x80E569C), position 0x8103B20'),
    finisherMiss: v([40, 30, 26, 20], 'rom-verified', 'byte_8101568 row 1: wait when the grab misses'),
    finisherWait: v([16, 12, 12, 10], 'rom-verified', 'byte_8101568 row 0: wait after warping home'),
  },
  Bass: { // AI index 19, table 0x8101940
    decision: v('moves 3 times (sometimes 2) between attacks, 1 for the strong version; attacks alternate a basic one (Hell\'s Rolling 0xA / Shooting Buster 0xB, in turn) and one picked by where MegaMan stands: back column → Earth Breaker, middle or front → Dark Arm Blade; below half HP the charged forms are used', 'rom-verified', 'decision 0x8101AA0 (four modes by Param1 and HP), position tables 0x8101DBC / 0x8101DC3 / 0x8101DD0'),
    variantNote: v('the ROM\'s second stat row (3400 HP) carries the strongest damage column', 'rom-verified', 'Navi stats + damage tables; the name order (Bass, BassBX, BassSP…) comes from the ROM text as stored'),
    moveWait: v([30, 12, 18, 18, 18], 'rom-verified', 'table 0x8101978'),
    shootLead: v([18, 12, 12, 12], 'rom-verified', 'table 0x8101980 (0xA Shooting Buster, animation 0xA)'),
    shootGap: v([12, 6, 12, 12], 'rom-verified', 'table 0x8101984: frames between rounds'),
    shootRounds: v(7, 'rom-verified', 'table 0x810198C'),
    shootShape: v('each round hits 2 lit panels of MegaMan\'s area at once: his own panel when he is in front of Bass and was not in the last pair, then random panels of his area outside the last pair; the next pair is lit while Bass waits', 'rom-verified', '0x8102CF8 (exclusion list = the other slot, filter byte_8102E4C), 0x8102E74, 0x8102EC0; region 0xA05FF01, effect 0x54'),
    shootDamage: v([60, 130, 90, 90, 90], 'rom-verified', 'table 0x8101994'),
    shootWait: v([18, 12, 12, 12], 'rom-verified', 'table 0x8101990'),
    rollCharge: v([18, 12, 12, 12], 'rom-verified', 'table 0x81019A8 (0xB Hell\'s Rolling: animation 8 for 6, 0xD for this, 9 with the wheels at frame 3)'),
    rollStep: v([8, 6, 7, 8], 'rom-verified', 'table 0x81019AC: the wheels\' Param4, frames a panel (t3 0xBB, 0x80DC872)'),
    rollShape: v('two wheels drop (20 frames, from Z 160) onto his back column, rows 1 and 3, then roll a column at a time toward MegaMan, stepping a row when he is exactly diagonal ahead', 'rom-verified', '0x8102F38, t3 0xBB (0x80DC730 … 0x80DCA38); he first moves to (6,2) (0x8102EE2)'),
    rollDamage: v([100, 220, 150, 150, 150], 'rom-verified', 'table 0x81019B4'),
    rollWait: v([18, 12, 12, 12], 'rom-verified', 'table 0x81019B0'),
    breakerLead: v([18, 12, 12, 12], 'rom-verified', 'table 0x81019C4 (mode 0, animation 0x12)'),
    breakerShape: v('from his backmost free panel in MegaMan\'s row, a shock runs along the row a panel a frame; it stops on the first thing it hits, or at the back edge hits and cracks MegaMan\'s back column (region 4)', 'rom-verified', 't3 0x3C (0x80CB7BC); the follow-up hits after the edge (state 4) are not modelled'),
    breakerDamage: v([150, 330, 220, 220, 220], 'rom-verified', 'table 0x81019CC'),
    breakerWait: v([18, 12, 12, 12], 'rom-verified', 'table 0x81019C8'),
    bladeLead: v([18, 12, 12, 12], 'rom-verified', 'table 0x81019DC (mode 1): the 2 × 3 panels lit'),
    bladeShape: v('from his front column in the middle row: the two columns ahead, all three rows', 'rom-verified', 'move 0x8102F98; region 0x11 (0x81027A0) at frame 10; effect 0x1B'),
    bladeDamage: v([200, 450, 300, 300, 300], 'rom-verified', 'table 0x81019E4'),
    bladeWait: v([18, 12, 12, 12], 'rom-verified', 'table 0x81019E0'),
    burnerLead: v([18, 12, 12, 12], 'rom-verified', 'table 0x81019F4 (mode 2, animation 0x12)'),
    burnerHold: v(80, 'rom-verified', 'table 0x81019FC: animation 7 with a t3 0x4 (burner) on the panel in front for 0x50 frames'),
    burnerDamage: v([150, 330, 220, 220, 220], 'rom-verified', 'table 0x8101A00'),
    burnerShape: v('a dark flame on the panel ahead that spreads one panel further every 4 frames, up to 5 panels, all lasting until 80 frames from the start', 'rom-verified', 't3 0x4 Param1 0x50, Param2 4 (0x80C552A: Timer 4, a copy one panel ahead with Param2 − 1)'),
    burnerWait: v([18, 12, 12, 12], 'rom-verified', 'table 0x81019F8'),
    columnLead: v([18, 12, 12, 12], 'rom-verified', 'table 0x8101A10 (mode 3, animation 8): MegaMan\'s panel and the ones above and below lit'),
    columnDamage: v([180, 400, 270, 270, 270], 'rom-verified', 'table 0x8101A18'),
    columnShape: v('a dark fist (t4 0x3F, sprite 0x10/0x30) falls on MegaMan\'s panel in 4 frames; that panel and the ones above and below are hit and cracked', 'rom-verified', '0x80E4DD0 … 0x80E4F18, sub_80E5050 (3 panels), Param3 / Param4 = 1 (crack 3)'),
    columnWait: v([18, 12, 12, 12], 'rom-verified', 'table 0x8101A14'),
    decisionNote: v('above half HP: up to 3 moves, then a basic attack (Shooting Buster / Hell\'s Rolling in turn) every other time; otherwise MegaMan in his back column every second time → Earth Breaker / dark flame in turn, in the middle or front → Dark Arm Blade / the column fist in turn. Below half HP (0x8101B90): one move between attacks, a 4/16 chance to skip the basic toggle. The strong version (Param1 1, 0x8101C3A / 0x8101CC0): every 3rd–4th attack Darkness Overload; below half HP, every second time MegaMan stands in the cone ahead of the overload spot', 'rom-verified', '0x8101AD4, 0x8101B90, 0x8101C3A, 0x8101CC0; the strong version is taken to be the second variant'),
    overloadMark: v([12, 12, 20, 20], 'rom-verified', 'table 0x8101A4C (0xD, 0x81020F0): the cone lit this + 5 frames'),
    overloadHold: v(80, 'rom-verified', 'table 0x8101A50: the beam (t3 0xBA, region 0x28) lasts this long'),
    overloadWait: v([18, 12, 12, 12], 'rom-verified', 'table 0x8101A54'),
    overloadDamage: v([250, 550, 370, 370], 'rom-verified', 'table 0x8101A58 (0x81020F0, used while MegaMan has no Cross form; with one, 0x810209E: 300/670/450 and a 3-step cone of t3 0x61)'),
  },
  Gregar: { // AI index 20, table 0x8103C74, spawn hook 0x8103D4C; attacks 0x8104188-0x8104E36
    decision: v('leaps twice, then attacks: five rounds of Claw (0xA) or Beast Thunder (0xB) at random, every 4th round Beast Breath (0xD) instead, then a big attack: the pounce (0xC) while above half HP, below half the pounce and Giga Rush (0xE) in turn', 'rom-verified', 'decision 0x8103CD0 (counters c4/c5/c6/c7, RNG & 15 < 8)'),
    hp: v([2500, 3000, 4000, 5000], 'rom-verified', 'spawn hook 0x8103D4C overrides the stats table (code bytes 0x8103DB4)'),
    area: v('reserves all 9 enemy panels; is hit on his own panel and the one in front of it', 'rom-verified', 'object_reservePanel loop over 0x8103DA8; collision region 2 = panel offset list 2 (0,0),(1,0)'),
    spot: v('each attack starts with a leap: Claw lands on the middle panel (game 5,2), Beast Thunder on column 5 in MegaMan\'s row, a plain leap on column 5 or 6 in another row', 'rom-verified', 'target helpers 0x8104F6C, 0x8104EF8, 0x8104E98'),
    leapCrouch: v(3, 'rom-verified', 'animation 0x43 for 3 frames (0x81041B0)'),
    leapFall: v(7, 'rom-verified', 'animation 0x41 from Z 150, 20 px a frame for 7 frames (0x8104258)'),
    leapAir: v([24, 16, 16, 16], 'rom-verified', 'off screen before falling (table 0x8103E64 row 1); Claw and Thunder use their warning time instead'),
    leapWait: v([24, 12, 12, 12], 'rom-verified', 'table 0x8103E64 row 0, after landing'),
    leapRocks: v('the landing drops rocks on MegaMan: one every 12 frames for 24 frames, each lit 12 frames, then falling 25', 'rom-verified', 't4 0x8A (0x80E9C88) with Param1 24, Param2 12, Param3 12 (table 0x8103E64 rows 2-3) spawning t3 0x80 rocks'),
    leapDamage: v([50, 150, 150, 150], 'rom-verified', 'damage table 0x81040F0 (action 9)'),
    landHold: v(10, 'rom-verified', 'animation 0x42 for 10 frames after the attack leaps (0x8104420)'),
    clawMark: v([30, 26, 20, 16], 'rom-verified', 'table 0x8103EA0 row 1: off screen, then the warning (animation 0x44)'),
    clawHold: v(120, 'rom-verified', 'animation 0x45 for 0x78 frames (0x81044AA); the claw marks (t3 0x61 Param1 3, Param2 0x78) stay while he holds it'),
    clawShape: v('MegaMan\'s front panel in the middle row and every panel of his two back columns (7 panels)', 'rom-verified', 'panel offset list 0x1A from 2 panels ahead of Gregar (0x8105050, 0x810506A)'),
    clawDamage: v([100, 300, 300, 300], 'rom-verified', 'damage table 0x81040F8 (0xA)'),
    endWait: v(10, 'rom-verified', 'tables 0x8103EA0 / 0x8103ED8 row 0 (animation 0x40 before the next decision)'),
    thunderShape: v('a bolt down the row from 2 panels ahead of him and one up and down that column (2 panels each way); paralyses', 'rom-verified', 't3 0xA7 (0x80DA494) regions 8 and 0x2E, status 0x10; sprite 0x10/0x12 animations 0 / 1'),
    thunderMark: v([30, 26, 20, 16], 'rom-verified', 'table 0x8103ED8 row 1: off screen, then the charge (animation 0x46, overlay t4 0x74 sequence 83)'),
    thunderHold: v(120, 'rom-verified', 'animation 0x45 for 0x78 frames (0x81046F6)'),
    thunderDamage: v([100, 300, 300, 300], 'rom-verified', 'damage table 0x8104100 (0xB)'),
    pounceGone: v(60, 'rom-verified', 'off screen 0x3C frames (0x810480A)'),
    pounceMark: v([16, 12, 10, 8], 'rom-verified', 'code bytes 0x8103EF4 by version (read through sub_800FE28): the 3×3 warning centred on game panel (3,2)'),
    pounceClaws: v('two claws sweep up columns 4 and 3, then 10 frames later two sweep down columns 3 and 2 (10 px a frame, 9 frames each)', 'rom-verified', 't3 0xAB (0x80DAD0C, sequence 81) placed by 0x81051EC from table 0x810524C; effect 0x4C (sprite 0x10/0x38 animation 2) at (3,2) then (2,2)'),
    pounceClawDamage: v([60, 180, 180, 180], 'rom-verified', 'damage table 0x8104108 (0xC)'),
    pounceBody: v('as a ball (animation 0x4F) he flies in from off the field in MegaMan\'s row to MegaMan\'s panel, 8 / 10 px a frame, hurting anything in his way; then back to column 5', 'rom-verified', '0x81048AA, speeds 0x81052EC, target 0x8105174'),
    pounceBodyDamage: v([100, 300, 300, 300], 'rom-verified', 'damage table 0x8104110 (sub_81040AC(4))'),
    pounceShake: v(20, 'rom-verified', '0x8104998'),
    breathReady: v(30, 'rom-verified', 'animation 0x47 for 0x1E frames (0x8104AC4)'),
    breathMark: v(12, 'rom-verified', 'table 0x8103F24 row 1: each target lit'),
    breathCount: v([9, 12, 12, 12], 'rom-verified', 'table 0x8103F24 row 2'),
    breathRows: v([1, 2, 3, 3, 2, 1], 'rom-verified', 'byte_8104B5C (game rows); the column starts at MegaMan\'s and, except on the first version, steps one toward him every 3 shots (0x8105124)'),
    breathDamage: v([70, 210, 210, 210], 'rom-verified', 'damage table 0x8104118 (0xD)'),
    breathWait: v([60, 40, 40, 30], 'rom-verified', 'table 0x8103F24 row 0 (animation 0x49)'),
    breathSpeed: v(20, 'rom-verified', 't3 0xA8 fireball (sequence 85): 20 px a frame from Z 90 (byte_80DA7DC); explosion effect 5 where it lands'),
    rushRoar: v(60, 'rom-verified', 'animations 0x4B then 0x4C, 0x3C frames each (0x8104C18 / 0x8104C70)'),
    rushMark: v(16, 'rom-verified', 'his row lit 0x10 frames (0x8104C94, region 8)'),
    rushSpeed: v([21, 28, 28, 28], 'rom-verified', 'X speed table 0x8105344 (px a frame), to game column 1'),
    rushDamage: v([180, 540, 540, 540], 'rom-verified', 'damage table 0x8104120 (0xE)'),
    rushRocks: v('rocks fall on MegaMan for 180 frames: every 18/18/12/12 frames, each lit 12/12/6/6', 'rom-verified', 't4 0x8A Param1 0xB4, Param2 / Param3 from code bytes 0x8103F4C'),
    rushAfter: v(150, 'rom-verified', 'animation 0x40 for 0x96 frames, shaking (0x8104E36)'),
  },
  Falzar: { // AI index 21, table 0x810547C, spawn hook 0x8105554; attacks 0x8105970-0x81063F4
    decision: v('moves twice, then attacks: two rounds of Feather Shot or Gust (RNG & 15 < 6 → 0xC, else 0xB), every third round Feather Rain (0xA) instead, and every third Feather Rain round a big attack — Feather Storm (0xD) while above half HP, below half HP Storm and Drill Dive (0xE) in turn', 'rom-verified', 'decision 0x81054D8 (counters c4/c5/c6/c7)'),
    hp: v([2000, 2800, 3200, 4000], 'rom-verified', 'spawn hook 0x8105554 overrides the stats table (0x81055CC)'),
    area: v('reserves and hides all 9 enemy panels; is hit on his own panel only', 'rom-verified', 'object_reservePanel + object_hidePanel loop over 0x81055C0; collision region 1'),
    moveCrouch: v(32, 'rom-verified', 'animation 0x17 for 0x20 frames before every move (0x8105994)'),
    warp: v(4, 'rom-verified', 'vanish 0x15 and appear 0x16, 4 frames each'),
    moveTo: v('a random panel of his three columns outside his current row', 'rom-verified', 'target 0x8106418'),
    charge: v(60, 'rom-verified', 'animation 0x19 for 0x3C frames (Storm: 0x1E)'),
    rainCast: v('from the middle panel at Z 64 (animation 0x18), feathers fall one after another', 'rom-verified', '0x8105B84; spot 0x81064C4'),
    rainMark: v(16, 'rom-verified', 'table 0x8105694 row 2: each target lit'),
    rainCount: v([8, 16, 20, 30], 'rom-verified', 'table 0x8105694 row 3'),
    rainTarget: v('MegaMan\'s panel, or a random other panel of his area if he has not moved', 'rom-verified', '0x81064F4'),
    rainFall: v(16, 'rom-verified', 't3 0xBC: 12 px a frame down and across for 16 frames (byte_80DCC4C / byte_80DCC60)'),
    rainWait: v([30, 24, 20, 18], 'rom-verified', 'table 0x8105694 row 1, after returning'),
    rainDamage: v([80, 240, 240, 240], 'rom-verified', 'damage table 0x81058F8 (0xA)'),
    gustSpot: v('the frontmost free column of his area in MegaMan\'s row', 'rom-verified', '0x8106460'),
    gustMark: v(25, 'rom-verified', 'table 0x81056D0 row 2'),
    gustShape: v('the 3 panels of the row ahead, plus the panels above and below the last one; the near panel stays dangerous 45 frames, the others 15', 'rom-verified', 'panel offset list 0x28; t3 0x81 table byte_80D56D0'),
    gustHold: v(80, 'rom-verified', 'table 0x81056D0 row 1 (animation 0x1A, shaking)'),
    gustWait: v([30, 24, 20, 18], 'rom-verified', 'table 0x81056D0 row 0'),
    gustDamage: v([100, 300, 300, 300], 'rom-verified', 'damage table 0x8105900 (0xB)'),
    shotSpot: v('the middle panel; a wall of feathers (sequence 42) in front of him in all three rows', 'rom-verified', '0x810649E, t3 0xBE via 0x81066C0'),
    shotGap: v(20, 'rom-verified', 'table 0x8105708 row 1'),
    shotCount: v(8, 'rom-verified', 'table 0x8105708 row 2'),
    shotSpeed: v(3.5, 'rom-verified', 't3 0xBF (sequence 43) X speed 0x38000 (byte_80DD098), from the column in front of him in MegaMan\'s row'),
    shotWait: v([18, 18, 12, 12], 'rom-verified', 'table 0x8105708 row 0'),
    shotDamage: v([80, 240, 240, 240], 'rom-verified', 'damage table 0x8105908 (0xC)'),
    stormSpot: v('game panel (4,2) at Z 64; MegaMan\'s two back columns lit', 'rom-verified', '0x81064DC, region 0x11 at (2,2) (0x8106670)'),
    stormReady: v(30, 'rom-verified', 'animation 0x19 for 0x1E frames (0x8106014)'),
    stormMark: v(20, 'rom-verified', 'table 0x8105740 row 1'),
    stormCount: v([12, 18, 24, 30], 'rom-verified', 'table 0x8105740 row 2'),
    stormGap: v(5, 'rom-verified', '0x810610A: a strike every 5 frames, animations 0x1B / 0x1C in turn'),
    stormTarget: v('MegaMan\'s panel if he is in one of the two back columns, else a random panel there', 'rom-verified', '0x81065A8'),
    stormFall: v(6, 'rom-verified', 't3 0xBD (sequence 41): 8 px a frame for 6 frames from Z 48'),
    stormWait: v([30, 24, 20, 18], 'rom-verified', 'table 0x8105740 row 0'),
    stormDamage: v([100, 300, 300, 300], 'rom-verified', 'damage table 0x8105910 (0xD)'),
    diveGone: v(30, 'rom-verified', 'off screen 0x1E frames before and after (0x8106274 / 0x8106380)'),
    diveMark: v([24, 16, 16, 16], 'rom-verified', 'code bytes 0x8105768 row 1: two rows lit across the whole field (region 0x23)'),
    diveRows: v('two passes in drill form (animation 0x1D), right to left then back, each over two rows: the first pair holds MegaMan\'s row, the second is the other pair', 'rom-verified', '0x8106718 (tables 0x8106764 / 0x8106770), hit region 0x18'),
    diveSpeed: v(11, 'rom-verified', 'X speed 0xB0000 (byte_81067B8)'),
    diveWait: v([30, 24, 20, 18], 'rom-verified', 'code bytes 0x8105768 row 0'),
    diveDamage: v([150, 450, 450, 450], 'rom-verified', 'damage table 0x8105918 (0xE)'),
  },
  ProtoMan: {
    waitTicks: v([20, 16, 14, 12, 12], 'rom-verified', 'table 0x80FBD00 (wait after move / before attack)'),
    readyTicks: v([16, 14, 12, 10, 10], 'rom-verified', 'table 0x80FBD28 (ready pose before swing)'),
    warpTicks: v(3, 'rom-verified', 'vanish 3 / appear 3 in attack routines'),
    preReadyTicks: v(8, 'rom-verified', 'wait after appearing'),
    recoverTicks: v(30, 'rom-verified', 'hold after swing (0x1E)'),
    hitTick: v(10, 'rom-verified', 'sub_80FC26A etc.: Unk_10 = 0x1E with the swing, the region at 0x14 = 10 frames in'),
    wideDamage: v([100, 150, 150, 220, 220], 'rom-verified', 'attack 0xA, table 0x80FBFFC'),
    guardDamage: v([70, 100, 100, 150, 150], 'rom-verified', 'attack 0xB counter, table 0x80FC004'),
    longDamage: v([90, 130, 130, 200, 200], 'rom-verified', 'attack 0xC, table 0x80FC00C'),
    bothDamage: v([150, 220, 220, 330, 330], 'rom-verified', 'attack 0xD, table 0x80FC014'),
    deltaDamage: v([80, 120, 120, 180, 180], 'rom-verified', 'attack 0xE, table 0x80FC01C'),
    dangerPanels: v([[1, 1], [2, 1], [3, 1]], 'rom-verified', 'table 0x80FBE40 (enemy side): MegaMan on the middle row in front builds toward attack 0xE'),
    targets: v("WideSword/LongSword: panel in front of MegaMan; both swords: ProtoMan's nearest panel in MegaMan's row; guard: random panel in MegaMan's row", 'rom-verified', 'helpers 0x80FCD70, 0x80FCDBA, 0x80FCDDE, 0x80FCD92'),
    shapes: v('0xA: the 3 panels ahead in his row; 0xC: the column ahead; 0xD: a cross centred 2 panels ahead; the guard\'s counter: the panel ahead', 'rom-verified', 'sub_80FCE40 regions 0x705FF00 | list: 6 (sub_80FC26A), 4 (sub_80FC700), 9 two ahead (sub_80FC8FE), 1 (sub_80FC51C)'),
    guardTicks: v([60, 50, 40, 30, 30], 'rom-verified', 'sub_80FBE9C → Unk_0d from 0x1E28323C by version; the guard lasts Unk_0d frames (sub_80FC3E2)'),
  },
};

// Arm positions for the playable Navis (sub_8018856 → sub_800FC9E: a Navi (stat 0x29 ≠ 0) takes the third row table, row
// byte_800FCD5[NaviIndex] in BN6 / byte_800DA65[NaviIndex] in BN5): [x, z] by the same position index as MegaMan's (a t1 0x5
// arm's byte 4 — BN5's and BN6's chip arm entries share them, e.g. Cannon 7, Vulcan 0xE, buster flash 0x10). Chip arms attach
// to the Navi exactly as to MegaMan (the chip code doesn't check the Navi). BN6 rows 0x80191C8 (0x44 bytes, both versions);
// BN5 rows TP 0x8015C1C / TC 0x8015C14 (0x3C bytes, identical).
export const LINK_ARM_ROWS = v({ bn6: { 1: [[0,8],[0,8],[0,8],[6,53],[8,55],[8,55],[24,0],[22,22],[16,22],[26,22],[18,23],[24,23],[20,22],[24,22],[26,23],[24,22],[59,25],[8,16],[33,24],[40,24],[22,24],[2,24],[26,22],[24,23],[24,21],[24,23],[28,22],[2,16],[91,14],[120,-5],[-4,28],[67,16],[6,8],[0,0]], 2: [[0,20],[0,20],[0,20],[2,70],[2,70],[2,70],[16,0],[12,43],[12,43],[20,44],[14,44],[14,45],[14,44],[20,44],[20,45],[20,44],[35,46],[2,30],[27,47],[36,45],[16,46],[0,32],[20,44],[18,45],[20,43],[20,46],[23,45],[2,34],[88,28],[112,16],[-8,28],[64,40],[2,16],[2,10]], 3: [[0,0],[3,8],[0,0],[8,50],[8,48],[8,48],[26,0],[24,26],[16,25],[32,24],[26,24],[28,24],[30,26],[32,24],[34,26],[32,24],[48,26],[4,10],[36,26],[44,26],[28,26],[4,18],[32,24],[32,25],[24,24],[34,26],[35,24],[0,18],[98,16],[124,-4],[-10,22],[64,22],[3,0],[0,10]], 4: [[3,10],[6,14],[3,10],[12,60],[12,56],[14,56],[24,0],[23,37],[16,36],[30,36],[24,36],[24,37],[23,36],[26,36],[30,37],[32,36],[44,37],[8,14],[35,38],[42,37],[24,38],[8,26],[30,36],[28,37],[24,38],[28,38],[32,36],[8,14],[94,26],[120,8],[-14,32],[64,32],[4,8],[0,16]], 5: [[0,0],[0,10],[0,0],[16,48],[4,46],[16,36],[28,0],[14,17],[16,17],[22,16],[16,16],[18,17],[16,17],[22,17],[22,18],[22,16],[48,18],[0,8],[32,18],[38,18],[18,18],[0,20],[22,16],[22,17],[20,16],[22,18],[22,17],[0,8],[80,8],[112,-8],[-4,24],[60,14],[0,0],[0,8]], 6: [[0,-4],[0,0],[0,-4],[3,42],[0,38],[4,38],[16,0],[14,14],[8,16],[22,13],[16,12],[16,12],[16,14],[20,13],[21,13],[22,12],[32,14],[0,8],[30,14],[32,16],[18,14],[0,16],[22,12],[20,13],[16,16],[20,13],[22,13],[0,8],[88,4],[120,-16],[-8,16],[64,8],[0,0],[0,0]], 7: [[0,0],[4,8],[0,0],[10,54],[10,50],[10,46],[24,0],[13,21],[13,21],[22,20],[16,20],[18,20],[18,20],[22,21],[22,21],[20,20],[34,22],[6,8],[31,21],[34,21],[18,21],[4,22],[22,20],[22,21],[16,20],[22,21],[22,20],[6,8],[88,11],[120,-8],[4,22],[64,16],[0,0],[8,8]], 8: [[2,24],[0,30],[2,24],[2,78],[2,72],[6,78],[20,0],[16,51],[16,50],[20,50],[14,50],[16,50],[14,50],[19,50],[22,51],[21,49],[40,51],[5,32],[32,48],[32,51],[16,51],[0,40],[22,50],[19,50],[16,48],[19,51],[22,50],[5,32],[88,28],[120,16],[-8,37],[64,40],[2,8],[4,24]], 9: [[-4,4],[-2,22],[-4,4],[0,64],[0,64],[0,58],[22,0],[12,33],[12,33],[16,32],[8,32],[16,32],[16,32],[16,32],[16,33],[14,31],[40,33],[-4,16],[30,33],[30,32],[14,33],[-2,22],[16,32],[16,32],[16,32],[14,33],[18,31],[-4,16],[88,16],[120,0],[-2,22],[64,22],[-4,8],[0,0]], 10: [[2,6],[2,6],[2,6],[0,63],[0,60],[8,61],[29,0],[23,29],[16,24],[30,29],[24,29],[25,29],[27,29],[29,28],[32,29],[27,28],[66,31],[0,25],[39,30],[43,31],[27,30],[0,25],[32,29],[32,30],[28,28],[29,31],[30,30],[0,25],[106,20],[118,-1],[0,25],[78,24],[0,4],[0,0]], 11: [[4,0],[4,0],[4,0],[10,50],[10,50],[10,50],[16,0],[16,24],[16,24],[27,25],[20,26],[20,26],[20,25],[24,24],[24,27],[24,25],[43,28],[6,12],[30,27],[40,27],[20,27],[2,20],[24,26],[24,27],[24,23],[24,27],[27,25],[4,22],[90,8],[114,-4],[-8,20],[68,22],[4,0],[0,0]] },
  bn5: { 1: [[0,0],[0,4],[0,0],[8,54],[8,50],[8,52],[18,0],[14,27],[16,24],[24,26],[18,26],[19,26],[19,26],[24,26],[24,26],[24,26],[44,28],[0,22],[28,26],[40,27],[0,27],[0,18],[26,27],[25,27],[24,26],[26,26],[0,18],[0,22],[24,25],[40,26]], 2: [[0,16],[0,14],[0,8],[0,64],[0,56],[0,64],[18,0],[19,40],[18,37],[28,40],[22,40],[23,40],[22,40],[27,38],[27,40],[28,39],[48,42],[0,32],[34,40],[46,41],[5,40],[0,25],[32,41],[24,41],[24,40],[33,40],[6,32],[0,32],[24,25],[44,40]], 3: [[0,10],[0,10],[0,6],[6,62],[0,54],[8,56],[18,0],[18,32],[16,30],[28,32],[21,32],[22,32],[22,32],[24,32],[27,32],[28,31],[44,33],[0,24],[29,34],[42,32],[0,32],[0,22],[27,33],[28,33],[24,30],[28,32],[4,24],[0,24],[24,25],[42,32]], 4: [[-4,16],[0,14],[0,10],[0,64],[0,64],[4,64],[18,0],[18,40],[10,34],[26,38],[20,38],[19,39],[18,38],[24,37],[23,39],[24,38],[46,32],[0,28],[26,39],[32,36],[-1,39],[0,32],[22,40],[24,40],[24,38],[24,38],[2,30],[0,30],[24,25],[42,32]], 5: [[0,24],[-3,30],[0,22],[0,80],[0,80],[5,80],[20,0],[20,47],[18,47],[25,45],[16,46],[22,46],[21,46],[24,44],[24,45],[27,45],[53,47],[0,38],[32,45],[42,46],[4,46],[0,40],[30,46],[30,46],[26,45],[31,45],[6,35],[0,38],[24,25],[46,46]], 6: [[0,6],[0,4],[0,3],[0,56],[0,56],[0,56],[16,0],[8,29],[12,27],[18,29],[11,28],[11,28],[13,28],[14,28],[16,28],[20,28],[32,30],[0,20],[18,31],[31,29],[-5,29],[0,22],[16,30],[18,29],[14,28],[18,29],[0,20],[0,24],[24,25],[36,28]], 7: [[0,16],[0,14],[0,12],[0,68],[0,64],[4,68],[18,0],[24,35],[21,32],[32,33],[27,33],[27,33],[28,33],[30,31],[31,33],[32,32],[50,34],[0,30],[34,36],[46,34],[4,33],[0,32],[31,34],[32,33],[31,35],[32,35],[2,26],[0,30],[24,25],[46,34]], 8: [[0,24],[0,28],[0,20],[0,84],[0,84],[0,84],[18,0],[15,58],[24,56],[24,57],[19,57],[19,57],[20,57],[23,56],[23,57],[24,56],[32,58],[3,40],[28,56],[40,57],[0,58],[0,46],[25,58],[25,58],[24,56],[26,56],[2,48],[3,40],[24,25],[36,56]], 9: [[0,0],[0,10],[0,4],[0,60],[0,56],[6,52],[18,0],[14,26],[16,24],[24,24],[18,24],[18,24],[18,24],[24,24],[24,24],[24,24],[40,26],[0,22],[28,24],[40,25],[0,24],[0,24],[25,25],[25,25],[24,24],[26,24],[0,18],[0,22],[24,25],[40,20]], 10: [[8,2],[0,6],[0,0],[8,56],[8,48],[14,48],[22,0],[12,22],[14,22],[22,20],[16,20],[16,20],[16,20],[20,20],[20,20],[21,20],[34,21],[8,20],[26,20],[38,21],[-1,20],[8,22],[23,21],[23,21],[22,20],[24,20],[2,12],[8,20],[24,25],[36,20]], 11: [[0,16],[0,36],[0,24],[0,75],[0,75],[0,75],[22,0],[18,45],[10,43],[24,43],[14,45],[16,45],[17,45],[18,43],[20,44],[24,43],[38,45],[0,36],[28,43],[38,44],[0,44],[0,44],[24,45],[24,45],[24,43],[25,44],[3,35],[0,36],[24,25],[40,44]], 12: [[0,-4],[3,0],[0,0],[0,45],[0,34],[8,40],[22,0],[16,18],[14,16],[25,16],[21,15],[21,16],[21,16],[24,15],[24,16],[24,16],[38,17],[0,14],[24,18],[40,16],[0,16],[0,15],[24,17],[25,17],[24,16],[27,16],[4,6],[0,14],[24,25],[36,18]] } }, 'rom-verified', 'BN6 0x80191C8 / byte_800FCD5; BN5 0x8015C1C (TC 0x8015C14) / byte_800DA65');

// A BN6 Link Navi's chip bonus (sub_800F09E, from sub_800EF34 when stat 0x29 is a Navi): attack chips (ChipData flag 2) of the
// Navi's icon, not flag 1 (EraseMan: no flag-1 test), get table 0x8021300[(row) × 15 + level]. The level is the word at
// 0x203CFA0[alliance], written only from the NetBattle setup (0x800B2D8 ← 0x80079E0, the comm battle start; JP 0x800B96C):
// in a battle against the CPU it stays unset, so the bonus is 0 there. Kept for a future VS mode. [NaviIndex]: icon, flag1, row
export const LINK_CHIP_BONUS = v({
  navis: { 1: ['fire', true], 2: ['elec', true], 3: ['sword', true], 4: ['cursor', false], 8: ['wind', true], 9: ['break', true], 10: ['break', true] },
  rows: { 1: 0, 2: 1, 3: 2, 4: 3, 8: 4, 9: 5, 10: 6 },
  table: [[0, 0, 0, 0, 0, 0, 0, 30, 30, 30, 30, 40, 40, 40, 50], [0, 0, 0, 0, 0, 0, 0, 30, 30, 30, 30, 40, 40, 40, 50],
    [0, 0, 0, 0, 0, 0, 0, 30, 30, 30, 30, 40, 40, 40, 50], [0, 0, 0, 0, 10, 10, 10, 10, 10, 20, 20, 20, 20, 20, 30],
    [0, 0, 0, 0, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10], [0, 0, 0, 0, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10],
    [0, 0, 0, 0, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10]],
}, 'rom-verified', 'bn6f sub_800F09E, table 0x8021300, level 0x203CFA0 (sub_800F49E); BN5 has no Navi bonus (0x800D0A6 checks Souls only)');

// BN5 Team Navis' charged chips (default stats byte 15 → stat 0x39 = AIData A power attack; chargeable check sub_801090A's
// stat 0x29 branch — attack-or-not chips of the icon, not flag 1 / 0x20, below 0x190; hold time 0x801CA6C[A × 5 + Charge];
// a charged chip doubles (0x80103D0). NapalmSoul's napalm bomb (0x8010442) checks the Soul only, so NapalmMan just doubles.
// TomahawkMan (0x2B, wood) is played as BN6's (owner), whose chip charge needs the NetBattle level (sub_8013236 → 0x8021369).
export const LINK5_CHIP = v({
  NapalmMan: { a: 0x29, icon: 'fire', frames: 120 }, MagnetMan: { a: 0x2A, icon: 'elec', frames: 60 }, ToadMan: { a: 0x2C, icon: 'aqua', frames: 60 },
}, 'rom-verified', 'BN5 default stats 0x801D55F byte 15; sub_801090A; 0x801CA6C; 0x80103D0');

// BN4 chips (data/bn4-chips.mjs; src/battle/chips4.mjs runs `kind: 'bn4'`). Body animations by MegaMan's numbers (0xD = BN6's
// 'vulcanfire' pose number; the role names are the app's).
export const BN4_CHIP_BEHAVIOUR = {
  // Family 0x33 (0x80ED412): animation 0xD for 0x24 + 1, then 5 → 0x2A frames; the row is ChipData params[1].
  HeatBrth: { kind: 'bn4', attack: 'breath', row: 0, anim: 's0d', lock: 0x2A, confidence: 'rom-verified' },
  Blizzard: { kind: 'bn4', attack: 'breath', row: 1, anim: 's0d', lock: 0x2A, confidence: 'rom-verified' },
  WoodPwdr: { kind: 'bn4', attack: 'breath', row: 2, anim: 's0d', lock: 0x2A, confidence: 'rom-verified' },
  ElecShok: { kind: 'bn4', attack: 'breath', row: 3, anim: 's0d', lock: 0x2A, confidence: 'rom-verified' },
  // Family 0x60 (0x80EE2AE): 0x1E + 6 frames; the subfamily picks the panel and the flame palette.
  ElemFlar: { kind: 'bn4', attack: 'elem', sub: 0, anim: 's0d', lock: 0x24, confidence: 'rom-verified', note: 'hit flag 0x04 read as the double damage the descriptions name (unverified in the damage code)' },
  ElemIce: { kind: 'bn4', attack: 'elem', sub: 1, anim: 's0d', lock: 0x24, confidence: 'rom-verified' },
  ElemLeaf: { kind: 'bn4', attack: 'elem', sub: 2, anim: 's0d', lock: 0x24, confidence: 'rom-verified' },
  ElemSand: { kind: 'bn4', attack: 'elem', sub: 3, anim: 's0d', lock: 0x24, confidence: 'rom-verified' },
  ElemDark: { kind: 'bn4', attack: 'elem', sub: 4, anim: 's0d', lock: 0x24, confidence: 'rom-verified' },
  // Family 0x59 (0x80EE012): 6 + 0x1E + 0xA + 1 frames.
  MagBolt1: { kind: 'bn4', attack: 'magbolt', anim: 's0d', lock: 0x2F, confidence: 'rom-verified' },
  MagBolt2: { kind: 'bn4', attack: 'magbolt', anim: 's0d', lock: 0x2F, confidence: 'rom-verified' },
  MagBolt3: { kind: 'bn4', attack: 'magbolt', anim: 's0d', lock: 0x2F, confidence: 'rom-verified' },
  BigHamr1: { kind: 'navichip', navi: 'BigHamr', freeze: true, hold: 1e6, lead: 0, stay: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BigHamr2: { kind: 'navichip', navi: 'BigHamr', freeze: true, hold: 1e6, lead: 0, stay: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BigHamr3: { kind: 'navichip', navi: 'BigHamr', freeze: true, hold: 1e6, lead: 0, stay: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GodHammr: { kind: 'navichip', navi: 'BigHamr', freeze: true, hold: 1e6, lead: 0, stay: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Hole: { kind: 'panels', freeze: true, hold: 64, type: 'broken', where: 'ahead', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DrkLine: { kind: 'panels', freeze: true, hold: 64, type: 'broken', where: 'row', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  WhitWeb1: { kind: 'bn4', attack: 'web', row: 0, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  WhitWeb2: { kind: 'bn4', attack: 'web', row: 1, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  WhitWeb3: { kind: 'bn4', attack: 'web', row: 2, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  TwnFng1: { kind: 'bn4', attack: 'fang', sub: 0, anim: 's12', lock: 1 + 0x1E, confidence: 'rom-verified' },
  TwnFng2: { kind: 'bn4', attack: 'fang', sub: 0, anim: 's12', lock: 1 + 0x1E, confidence: 'rom-verified' },
  TwnFng3: { kind: 'bn4', attack: 'fang', sub: 0, anim: 's12', lock: 1 + 0x1E, confidence: 'rom-verified' },
  BstFang1: { kind: 'bn4', attack: 'fang', sub: 1, anim: 's12', lock: 70 + 1 + 0x1E, confidence: 'rom-verified' },
  BstFang2: { kind: 'bn4', attack: 'fang', sub: 1, anim: 's12', lock: 70 + 1 + 0x1E, confidence: 'rom-verified' },
  BstFang3: { kind: 'bn4', attack: 'fang', sub: 1, anim: 's12', lock: 70 + 1 + 0x1E, confidence: 'rom-verified' },
  Binder1: { kind: 'bn4', attack: 'binder', pal: 0, anim: 'throw', lock: 0x15, confidence: 'rom-verified' },
  Binder2: { kind: 'bn4', attack: 'binder', pal: 1, anim: 'throw', lock: 0x15, confidence: 'rom-verified' },
  Binder3: { kind: 'bn4', attack: 'binder', pal: 2, anim: 'throw', lock: 0x15, confidence: 'rom-verified' },
  SeekBom1: { kind: 'bn4', attack: 'seekbom', anim: 'throw', lock: 0x15, confidence: 'rom-verified' },
  SeekBom2: { kind: 'bn4', attack: 'seekbom', anim: 'throw', lock: 0x15, confidence: 'rom-verified' },
  SeekBom3: { kind: 'bn4', attack: 'seekbom', anim: 'throw', lock: 0x15, confidence: 'rom-verified' },
  PropBom1: { kind: 'bn4', attack: 'propbom', speed: 24, anim: 's12', lock: 5 + 1 + 0x1E, confidence: 'rom-verified' },
  PropBom2: { kind: 'bn4', attack: 'propbom', speed: 24, anim: 's12', lock: 5 + 1 + 0x1E, confidence: 'rom-verified' },
  PropBom3: { kind: 'bn4', attack: 'propbom', speed: 24, anim: 's12', lock: 5 + 1 + 0x1E, confidence: 'rom-verified' },
  SandRing: { kind: 'bn4', attack: 'sandring', anim: 's12', lock: 11, confidence: 'rom-verified' },
  PanlSht1: { kind: 'navichip', navi: 'PanlSht', freeze: true, hold: 1e6, lead: 0, stay: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  PanlSht2: { kind: 'navichip', navi: 'PanlSht', freeze: true, hold: 1e6, lead: 0, stay: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  PanlSht3: { kind: 'navichip', navi: 'PanlSht', freeze: true, hold: 1e6, lead: 0, stay: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GutPnch1: { kind: 'navichip', navi: 'GutPnch', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GutPnch2: { kind: 'navichip', navi: 'GutPnch', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GutPnch3: { kind: 'navichip', navi: 'GutPnch', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  RollAro1: { kind: 'navichip', navi: 'RollAro', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  RollAro2: { kind: 'navichip', navi: 'RollAro', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  RollAro3: { kind: 'navichip', navi: 'RollAro', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MetlGer1: { kind: 'navichip', navi: 'MetlGer', freeze: true, hold: 1e6, lead: 0, stay: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MetlGer2: { kind: 'navichip', navi: 'MetlGer', freeze: true, hold: 1e6, lead: 0, stay: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MetlGer3: { kind: 'navichip', navi: 'MetlGer', freeze: true, hold: 1e6, lead: 0, stay: true, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // PopUp (BN4 family 0xC sub 30 → t4 0x3D 0x80E6470 → MegaMan-copy t1 0x5D mode 1, 0x80CD0E2): a white copy of MegaMan for
  // 0x1E frames, then the same invisibility BN6's Invisibl gives (0x800C126: flag 4 and its timer, the sprite hidden) for 0x1E0
  // frames, sound 0x109. Its 40 power isn't used by that code.
  PopUp: { kind: 'invis', freeze: true, hold: 0x1E, ticks: 0x1E0, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // BugChain (BN4 family 0xC sub 31 → t4 0x3F 0x80E65E0, 0x80E6624): acts only when GetBattleEffects is 0x46 or more (the
  // NetBattle settings), on both sides' Navis (0x800C456 side 0 and 1); vs the CPU it's a 0x3C time stop and nothing else.
  BugChain: { kind: 'bugcurse', freeze: true, hold: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'NetBattle only' },
  NumbrBl1: { kind: 'navichip', navi: 'NumbrBl', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  NumbrBl2: { kind: 'navichip', navi: 'NumbrBl', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  NumbrBl3: { kind: 'navichip', navi: 'NumbrBl', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GutsMan: { kind: 'navichip', navi: 'GutsMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GutsMnSP: { kind: 'navichip', navi: 'GutsMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GutsMnDS: { kind: 'navichip', navi: 'GutsMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  FireMan: { kind: 'navichip', navi: 'FireMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  FireMnSP: { kind: 'navichip', navi: 'FireMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  FireMnDS: { kind: 'navichip', navi: 'FireMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  AquaMan: { kind: 'navichip', navi: 'AquaMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  AquaMnSP: { kind: 'navichip', navi: 'AquaMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  AquaMnDS: { kind: 'navichip', navi: 'AquaMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SparkMan: { kind: 'navichip', navi: 'SparkMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SprkMnSP: { kind: 'navichip', navi: 'SparkMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SprkMnDS: { kind: 'navichip', navi: 'SparkMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  TopMan: { kind: 'navichip', navi: 'TopMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  TopMnSP: { kind: 'navichip', navi: 'TopMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  TopMnDS: { kind: 'navichip', navi: 'TopMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BurnMan: { kind: 'navichip', navi: 'BurnerMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BurnMnSP: { kind: 'navichip', navi: 'BurnerMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BurnMnDS: { kind: 'navichip', navi: 'BurnerMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ThunMan: { kind: 'navichip', navi: 'ThunMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ThunMnSP: { kind: 'navichip', navi: 'ThunMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ThunMnDS: { kind: 'navichip', navi: 'ThunMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MetalMan: { kind: 'navichip', navi: 'MetlMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MetlMnSP: { kind: 'navichip', navi: 'MetlMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MetlMnDS: { kind: 'navichip', navi: 'MetlMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  JunkMan: { kind: 'navichip', navi: 'JunkMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  JunkMnSP: { kind: 'navichip', navi: 'JunkMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  JunkMnDS: { kind: 'navichip', navi: 'JunkMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  WindMan: { kind: 'navichip', navi: 'WindMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  WindMnSP: { kind: 'navichip', navi: 'WindMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  WindMnDS: { kind: 'navichip', navi: 'WindMan4', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  KendoMan: { kind: 'navichip', navi: 'KendoMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  KendMnSP: { kind: 'navichip', navi: 'KendoMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  KendMnDS: { kind: 'navichip', navi: 'KendoMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  LaserMan: { kind: 'navichip', navi: 'LaserMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  LasrMnSP: { kind: 'navichip', navi: 'LaserMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  LasrMnDS: { kind: 'navichip', navi: 'LaserMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  VideoMan: { kind: 'navichip', navi: 'VideoMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  VideMnSP: { kind: 'navichip', navi: 'VideoMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  VideMnDS: { kind: 'navichip', navi: 'VideoMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  WoodMan: { kind: 'navichip', navi: 'WoodMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  WoodMnSP: { kind: 'navichip', navi: 'WoodMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  WoodMnDS: { kind: 'navichip', navi: 'WoodMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ColdMan: { kind: 'navichip', navi: 'ColdMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ColdMnSP: { kind: 'navichip', navi: 'ColdMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ColdMnDS: { kind: 'navichip', navi: 'ColdMan4', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  PitRng1: { kind: 'bn4', attack: 'pitrng', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  PitRng2: { kind: 'bn4', attack: 'pitrng', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  PitRng3: { kind: 'bn4', attack: 'pitrng', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  DrkCanon: { kind: 'bn4', attack: 'drkcanon', anim: 's09', lock: 0x1D, confidence: 'rom-verified' },
  DarkBomb: { kind: 'bn4', attack: 'darkbomb', anim: 's06', lock: 0x15, confidence: 'rom-verified' },
  DrkVulcn: { kind: 'bn4', attack: 'drkvulcn', anim: 's11', lock: 1 + 23 * 11 + 11, confidence: 'rom-verified', note: 'the end state (8) is not traced: 11 frames taken' },
  DrkSpred: { kind: 'bn4', attack: 'shot', shape: 3, dark: true, anim: 's0e', lock: 32 - 9, confidence: 'rom-verified' },
  DarkNeo: { kind: 'navichip', navi: 'DarkNeo', freeze: true, hold: 1e6, lead: 0xA, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DrkStage: { kind: 'panels', freeze: true, hold: 0x1E, type: 'broken', where: 'stage', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  RedSun: { kind: 'navichip', navi: 'RedSun', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BlueMoon: { kind: 'navichip', navi: 'BlueMoon', freeze: true, hold: 1e6, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BlakBarr: { kind: 'barrier', freeze: true, hold: 60, hp: 150, regen: 0xB4, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'BN4 sub 21 → t4 0x2F (0x80E5784): barrier kind 0x80E57D0[3] = 4 (0x80185E0: 150 HP, no time limit); 0xB4 frames after it breaks it is back at 150 (0x8012E44); 0x3C' },
  SignlRed: { kind: 'place', obj: 'SignlRed', sprite: 'bn4signal', seq: 'stop', hp: 100, life: 0x960, ahead: true, signal: true, freeze: true, hold: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'sub 43 → t4 0x58 (0x80E843C) → t3 0x81 (0x80DD766 / 0x80DD538: sprite 0x0C/0x33, 100 HP, 0x960 frames) on the panel ahead; a taken panel: effect 0x15 instead' },
  Repair: { kind: 'bn4', attack: 'repair', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  Meteors1: { kind: 'bn4', attack: 'meteors', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  Meteors2: { kind: 'bn4', attack: 'meteors', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  Meteors3: { kind: 'bn4', attack: 'meteors', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  MagShok1: { kind: 'bn4', attack: 'magbolt', wide: true, anim: 's0d', lock: 0x2F, confidence: 'rom-verified' },
  MagShok2: { kind: 'bn4', attack: 'magbolt', wide: true, anim: 's0d', lock: 0x2F, confidence: 'rom-verified' },
  MagShok3: { kind: 'bn4', attack: 'magbolt', wide: true, anim: 's0d', lock: 0x2F, confidence: 'rom-verified' },
  // Family 0x20 (0x80EC972): the subfamily's object (table 0x80EC9CC) and the chip ends at once (MegaMan stands).
  Counter1: { kind: 'bn4', attack: 'counter', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  Counter2: { kind: 'bn4', attack: 'counter', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  Counter3: { kind: 'bn4', attack: 'counter', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  SidBmbo1: { kind: 'bn4', attack: 'bamboo', anim: 'idle', lock: 0x28, confidence: 'rom-verified', note: 'the lance\'s hit region is taken as its panel (not traced)' },
  SidBmbo2: { kind: 'bn4', attack: 'bamboo', anim: 'idle', lock: 0x28, confidence: 'rom-verified' },
  SidBmbo3: { kind: 'bn4', attack: 'bamboo', anim: 'idle', lock: 0x28, confidence: 'rom-verified' },
  MokoRus1: { kind: 'bn4', attack: 'moloko', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  MokoRus2: { kind: 'bn4', attack: 'moloko', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  MokoRus3: { kind: 'bn4', attack: 'moloko', anim: 'idle', lock: 1, confidence: 'rom-verified' },
  AquaUp1: { kind: 'bn4', attack: 'tower', row: 0, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  AquaUp2: { kind: 'bn4', attack: 'tower', row: 0, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  AquaUp3: { kind: 'bn4', attack: 'tower', row: 0, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  GreenWd1: { kind: 'bn4', attack: 'tower', row: 1, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  GreenWd2: { kind: 'bn4', attack: 'tower', row: 1, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  GreenWd3: { kind: 'bn4', attack: 'tower', row: 1, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  Ligtnin1: { kind: 'bn4', attack: 'tower', row: 2, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  Ligtnin2: { kind: 'bn4', attack: 'tower', row: 2, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  Ligtnin3: { kind: 'bn4', attack: 'tower', row: 2, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  // Family 0x22 (0x80ECAAE): 0x21 + 0xB frames.
  FlmLine1: { kind: 'bn4', attack: 'flame', anim: 's0d', lock: 0x2C, confidence: 'rom-verified' },
  FlmLine2: { kind: 'bn4', attack: 'flame', anim: 's0d', lock: 0x2C, confidence: 'rom-verified' },
  FlmLine3: { kind: 'bn4', attack: 'flame', anim: 's0d', lock: 0x2C, confidence: 'rom-verified' },
  FlmCros1: { kind: 'bn4', attack: 'flame', cross: true, anim: 's0d', lock: 0x2C, confidence: 'rom-verified' },
  FlmCros2: { kind: 'bn4', attack: 'flame', cross: true, anim: 's0d', lock: 0x2C, confidence: 'rom-verified' },
  FlmCros3: { kind: 'bn4', attack: 'flame', cross: true, anim: 's0d', lock: 0x2C, confidence: 'rom-verified' },
  // Family 0x1E (0x80EC760): the shot 11 frames in, then 0x14 + 1.
  HeatShot: { kind: 'bn4', attack: 'shot', shape: 0, anim: 's0e', lock: 32, confidence: 'rom-verified' },
  'Heat-V': { kind: 'bn4', attack: 'shot', shape: 1, anim: 's0e', lock: 32, confidence: 'rom-verified' },
  HeatSide: { kind: 'bn4', attack: 'shot', shape: 2, anim: 's0e', lock: 32, confidence: 'rom-verified' },
  HeatSprd: { kind: 'bn4', attack: 'shot', shape: 3, anim: 's0e', lock: 32, confidence: 'rom-verified' },
  BubSprd: { kind: 'bn4', attack: 'shot', shape: 3, anim: 's0e', lock: 32, confidence: 'rom-verified' },
  Bubbler: { kind: 'bn4', attack: 'shot', shape: 0, anim: 's0e', lock: 32, confidence: 'rom-verified' },
  'Bub-V': { kind: 'bn4', attack: 'shot', shape: 1, anim: 's0e', lock: 32, confidence: 'rom-verified' },
  BublSide: { kind: 'bn4', attack: 'shot', shape: 2, anim: 's0e', lock: 32, confidence: 'rom-verified' },
};
// New power tiers of chips the app has (same family and the same description in both games; only the damage differs,
// from each BN4 chip's own ChipData): they use the existing chip's attack.
for (const [bn4, as] of [['Thunder2', 'Thunder'], ['Thunder3', 'Thunder'], ['AirHoc1', 'AirHocky'], ['AirHoc3', 'AirHocky'],
  ['PitHoky2', 'PitHocky'], ['PitHoky3', 'PitHocky'], ['CircGun1', 'CircGun'], ['CircGun3', 'CircGun'], ['Boomer2', 'Boomer']])
  BN4_CHIP_BEHAVIOUR[bn4] = { ...CHIP_BEHAVIOUR[as], as };
BN4_CHIP_BEHAVIOUR.HawkCut2 = { ...BN5_CHIP_BEHAVIOUR.Katana2, as: 'Katana2' };

// BN3 / BN2 / BN1 chips the app adds (data/bn3-chips.mjs, bn2, bn1; documentation/audit/2026-12-13-bn123-chips.md). Each from
// its own game's code: BN3 Blue's family list 0x80B0E94 (by ChipData +7) and family 0xC's subfamily list; BN2 / BN1 by name
// where BN3 has no such chip. kind 'old': src/battle/chips123.mjs.
const SLASH_AREA = { 2: [[1, 0], [2, 0]], 4: [[1, 0], [1, -1], [1, 1]], 6: [[1, 0], [2, 0], [3, 0]] };
const slash3 = (region, extra = {}) => ({ kind: 'slash', region, area: SLASH_AREA[region], slashFx: region === 4 ? 'wide' : 'long', anim: 'slash', lock: 24, confidence: 'rom-verified', ...extra });
const gun3 = (region, extra = {}) => ({ kind: 'old', attack: 'gun', region, anim: 'buster', lock: 16 + 15, confidence: 'rom-verified', ...extra });
export const BN123_CHIP_BEHAVIOUR = {
  // Family 6 (0x80B15C3): buster pose; t3 2 (0x80D5F40) from the panel ahead, one panel a frame down the row; on the first
  // thing it bursts over region 0x80D5F3C[sub & 3] = [2, 13, 4, 15] (ShotGun, V-Gun, SideGun, Spreader); MegaMan waits 0xF.
  ShotGun: gun3(2), 'V-Gun': gun3(13), SideGun: gun3(4),
  // BN2 family 3 (subs 2 / 6 / 10): the cross shots, "Explodes 4 diagonal squares" — region 11 (taken from the description).
  CrossGun: gun3(11), BubCross: gun3(11), HeatCros: gun3(11), // BN2 t3 2 (0x80A5CC0): burst 0x80A5CA8[sub & 3] = 10 in BN2's numbering = the app's 11
  // BN1 Heater: the fire Spreader ("a 1-panel blast" = BN1 Spreader's 3×3) — region 15 from the description.
  Heater: gun3(15), // BN1 family 5 t3 0xC (0x8070488): sub 2 bursts on all 8 panels round the hit (table 0x80704F8)
  // Family 8 swords: t3 6 (0x80D6754) record 0x80D66BC by sub: byte 3 = the hit region, the app's region numbers.
  HeroSwrd: slash3(6), GaiaSwrd: slash3(4, { gaia: true }), GaiaBlad: slash3(2, { gaia: true }),
  // BN2 blades (family 5 subs 9–11): "cuts 2 horiz." — region 2 (description), the chip's element.
  FireBlde: slash3(2), AquaBlde: slash3(2), ElecBlde: slash3(2), // BN2 t3 6 records 0x80A6454 (subs 9–11: region 2)
  // Family 7 (BN3 0x80B16B0): animation 0x22, the throw 7 frames in (sound 0x77), as many throws as 0x80B16F4[sub] (Sngl 1,
  // Dubl 2, Trpl 3). A bomb (t3 3, 0x80D60FC) flies 0x28 frames at 0x2E666 px a frame (3 panels) and bursts over region
  // 0x80D62B0[type] = 4 (its column of 3). Subs 5 / 6 throw a ball (t3 5, 0x80D6484) to the 3rd panel ahead at 0x2C000 a frame
  // (44 frames for 120 px): a hit there, and the panel turns to ice (IceBall) or lava (LavaBall).
  SnglBomb: { kind: 'throw', range: 3, flight: 40, release: 7, region: 4, anim: 'throw', lock: 22, confidence: 'rom-verified' },
  DublBomb: { kind: 'throw', range: 3, flight: 40, release: 7, region: 4, count: 2, every: 22, anim: 'throw', lock: 44, confidence: 'rom-verified' },
  TrplBomb: { kind: 'throw', range: 3, flight: 40, release: 7, region: 4, count: 3, every: 22, anim: 'throw', lock: 66, confidence: 'rom-verified' },
  IceBall: { kind: 'throw', range: 3, flight: 44, release: 7, region: 1, landPanel: 'ice', anim: 'throw', lock: 22, confidence: 'rom-verified' },
  LavaBall: { kind: 'throw', range: 3, flight: 44, release: 7, region: 1, landPanel: 'lava', anim: 'throw', lock: 22, confidence: 'rom-verified' },
  Kunai1: { kind: 'old', attack: 'kunai', range: 1, release: 9, anim: 'throw', lock: 9 + 0x1E, confidence: 'rom-verified' },
  Kunai2: { kind: 'old', attack: 'kunai', range: 2, release: 9, anim: 'throw', lock: 9 + 0x1E, confidence: 'rom-verified' },
  Kunai3: { kind: 'old', attack: 'kunai', range: 3, release: 9, anim: 'throw', lock: 9 + 0x1E, confidence: 'rom-verified' },
  Ratton1: { kind: 'old', attack: 'ratton', rec: [0, 16, 9], release: 11, anim: 'throw', lock: 11 + 66, confidence: 'rom-verified', note: 'animation 0x23\'s hit frame 11; cooldown 0x80B2DA4' },
  Ratton2: { kind: 'old', attack: 'ratton', rec: [1, 12, 7], release: 11, anim: 'throw', lock: 11 + 50, confidence: 'rom-verified' },
  Ratton3: { kind: 'old', attack: 'ratton', rec: [2, 10, 6], release: 11, anim: 'throw', lock: 11 + 42, confidence: 'rom-verified' },
  // BN3 family 0x1A (0x80B26E2): for 0x30 frames while the chip button is held the keys are read against a command (0x80B2774 by
  // sub and facing); typed out it gives the command attack, else the plain one (see chips123.mjs 'guts'). Drawn with BN4's
  // GutsMan on MegaMan's panel (owner: no new arm sprites).
  GutStrgt: { kind: 'old', attack: 'guts', sub: 1, cmd: [0x03, 0x01, 0x03, 0x81, 0x21, 0x11, 0x03], anim: 'idle', lock: 1e9, confidence: 'rom-verified' },
  GutImpct: { kind: 'old', attack: 'guts', sub: 2, cmd: [0x21, 0x03, 0x81, 0x03, 0x81, 0x03], anim: 'idle', lock: 1e9, confidence: 'rom-verified' },
  // BN3 family 0x22 (0x80B32AA): animation 0x24 with the hammer arm (0x0C/0x13); on its hit frame the panel ahead is hit (0x80D693C,
  // region 1, modifier 3), sound 0xCD (0x7E when an object stands there), then animation 0x25. Drawn with BN4 BigHamr's hammer (owner).
  Hammer: { kind: 'old', attack: 'hammer', release: 16, anim: 'idle', lock: 32 + 5, confidence: 'rom-verified', note: 'animation 0x24: hit frame 16 of 32, then 0x25 (5); drawn with the BN4 hammer (owner)' },
  Totem1: { kind: 'old', attack: 'totem', sub: 0, anim: 'idle', lock: 0x10, confidence: 'rom-verified', note: 'heals MegaMan 120 after each breath (0x80E8E2E → 0x80ADB04 on the side\'s Navi)' },
  Totem2: { kind: 'old', attack: 'totem', sub: 1, anim: 'idle', lock: 0x10, confidence: 'rom-verified' },
  Totem3: { kind: 'old', attack: 'totem', sub: 2, anim: 'idle', lock: 0x10, confidence: 'rom-verified' },
  Wave: { kind: 'old', attack: 'wave', release: 11, anim: 'throw', lock: 34 + 0x50, confidence: 'rom-verified' },
  Rope1: { kind: 'old', attack: 'rope', sub: 0, release: 10, anim: 'idle', lock: 10 + 0x3C + 10 + 0x36, confidence: 'rom-verified' },
  Rope2: { kind: 'old', attack: 'rope', sub: 1, release: 10, anim: 'idle', lock: 10 + 0x3C + 10 + 0x36, confidence: 'rom-verified' },
  Rope3: { kind: 'old', attack: 'rope', sub: 2, release: 10, anim: 'idle', lock: 10 + 0x3C + 10 + 0x36, confidence: 'rom-verified' },
  Shake1: { kind: 'old', attack: 'shake', period: 60, release: 7, anim: 'throw', lock: 22 + 0x1E, confidence: 'rom-verified' },
  Shake2: { kind: 'old', attack: 'shake', period: 50, release: 7, anim: 'throw', lock: 22 + 0x1E, confidence: 'rom-verified' },
  Shake3: { kind: 'old', attack: 'shake', period: 40, release: 7, anim: 'throw', lock: 22 + 0x1E, confidence: 'rom-verified' },
  Arrow1: { kind: 'old', attack: 'arrow', sub: 0, release: 1, anim: 'buster', lock: 1 + 0xF + 0xF, confidence: 'rom-verified', note: 'ChipData +0x13 = animation 4, one frame with the end flag: the bee leaves at once' },
  Arrow2: { kind: 'old', attack: 'arrow', sub: 1, release: 1, anim: 'buster', lock: 1 + 0xF + 0xF, confidence: 'rom-verified' },
  Arrow3: { kind: 'old', attack: 'arrow', sub: 2, release: 1, anim: 'buster', lock: 1 + 0xF + 0xF, confidence: 'rom-verified' },
  NoBeam1: { kind: 'old', attack: 'nobeam', release: 6, anim: 'buster', lock: 6 + 0x14 + 0xF, confidence: 'rom-verified' },
  NoBeam2: { kind: 'old', attack: 'nobeam', release: 6, anim: 'buster', lock: 6 + 0x14 + 0xF, confidence: 'rom-verified' },
  NoBeam3: { kind: 'old', attack: 'nobeam', release: 6, anim: 'buster', lock: 6 + 0x14 + 0xF, confidence: 'rom-verified' },
  Panic: { kind: 'old', attack: 'panic', confuse: 960, anim: 'idle', lock: 0x10, confidence: 'rom-verified', note: 'status 0x22: 960 frames in BN3\'s own table (0x8019DC6)' },
  PoisMask: { kind: 'old', attack: 'poismask', sub: 0, region: 8, anim: 'idle', lock: 0x38 + 0x4B0 + 1, confidence: 'rom-verified', note: 'each hit is 1 (r6 = 1 at 0x80DC59E), not the listed power' },
  PoisFace: { kind: 'old', attack: 'poismask', sub: 1, region: 0x11, anim: 'idle', lock: 0x38 + 0x4B0 + 1, confidence: 'rom-verified' },
  // StepCros (family 0x29 sub 1, 0x80B382C): 2 panels forward if free (0x10000 / 0x38000000), animation 0x1D with the sword, a
  // slash record 0x10 (region 18) and a hit at the panel ahead with region 19 (0x26270213) — an X over the panel ahead; back after.
  StepCros: { kind: 'slash', region: 11, area: [[1, 0], [2, -1], [0, 1], [2, 1], [0, -1]], slashFx: 'both', step: 2, exactStep: true, anim: 'slash', lock: 24, confidence: 'rom-verified' },
  FoldrBak: { kind: 'old', attack: 'foldrbak', freeze: true, hold: 0x46 + 0x14, anim: 'idle', lock: 2, confidence: 'rom-verified', note: 'time stops for the flash (0x46) and 0x14 after; FoldrBak itself stays used' },
  Shadow: { kind: 'old', attack: 'shadow', freeze: true, hold: 10 + 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified', note: 'time stops: dim and name (0x41), 10, Shadow on, 0x1E' },
  RndmMetr: { kind: 'old', attack: 'metr', sub: 0, freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  HoleMetr: { kind: 'old', attack: 'metr', sub: 1, freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  ShotMetr: { kind: 'old', attack: 'metr', sub: 2, freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  GodStone: { kind: 'old', attack: 'holesummon', summon: 'GodStone', freeze: true, hold: 1e6, anim: 'idle', lock: 2, confidence: 'rom-verified', note: 'needs a hole on the panel ahead' },
  OldWood: { kind: 'old', attack: 'holesummon', summon: 'OldWood', freeze: true, hold: 1e6, anim: 'idle', lock: 2, confidence: 'rom-verified', note: 'needs a hole on the panel ahead' },
  Needler1: { kind: 'old', attack: 'needler', sub: 0, freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  Needler2: { kind: 'old', attack: 'needler', sub: 1, freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  Needler3: { kind: 'old', attack: 'needler', sub: 2, freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  Mole1: { kind: 'old', attack: 'mole', sub: 0, freeze: true, hold: 0x3C, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  Mole2: { kind: 'old', attack: 'mole', sub: 1, freeze: true, hold: 0x3C, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  Mole3: { kind: 'old', attack: 'mole', sub: 2, freeze: true, hold: 0x3C, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  Pawn: { kind: 'old', attack: 'chess', sub: 0, freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  Knight: { kind: 'old', attack: 'chess', sub: 1, freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  Rook: { kind: 'old', attack: 'chess', sub: 2, freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  Team1: { kind: 'old', attack: 'team', sub: 0, freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  Team2: { kind: 'old', attack: 'team', sub: 1, freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  Prism: { kind: 'old', attack: 'prism', anim: 'throw', lock: 22 + 0x3C, confidence: 'rom-verified', note: 'the throw arc is drawn straight' },
  Plasma1: { kind: 'old', attack: 'plasma', sub: 0, anim: 'idle', lock: 15 + 0x20, confidence: 'rom-verified' },
  Plasma2: { kind: 'old', attack: 'plasma', sub: 1, anim: 'idle', lock: 15 + 0x20, confidence: 'rom-verified' },
  Plasma3: { kind: 'old', attack: 'plasma', sub: 2, anim: 'idle', lock: 15 + 0x20, confidence: 'rom-verified' },
  AirSwrd: slash3(4, { gusts: 9, note: 'wide slash (record 8: region 4) + three unseen air shots that push' }),
  StandOut: { kind: 'old', attack: 'holechip', style: 'fire', anim: 'idle', lock: 0xF + 0x3C + 0x1E, confidence: 'rom-verified' },
  Salamndr: { kind: 'old', attack: 'holechip', style: 'fire', anim: 'idle', lock: 0xF + 0x3C + 0x1E, confidence: 'rom-verified' },
  WatrLine: { kind: 'old', attack: 'holechip', style: 'aqua', anim: 'throw', lock: 34 + 0x28, confidence: 'rom-verified' },
  Fountain: { kind: 'old', attack: 'holechip', style: 'aqua', anim: 'throw', lock: 34 + 0x28, confidence: 'rom-verified' },
  Ligtning: { kind: 'old', attack: 'holechip', style: 'elec', anim: 'idle', lock: 10 + 4 * 6 + 0x14, confidence: 'rom-verified' },
  Bolt: { kind: 'old', attack: 'holechip', style: 'elec', anim: 'idle', lock: 10 + 4 * 6 + 0x14, confidence: 'rom-verified' },
  FireRatn: { kind: 'old', attack: 'fireratn', release: 11, anim: 'throw', lock: 34 + 66, confidence: 'rom-verified' },
  NavRcycl: { kind: 'navrcycl', anim: 'idle', lock: 2, confidence: 'rom-verified' },
  DoubNdl: { kind: 'old', attack: 'needles', count: 2, anim: 'buster', lock: 0x18 + 2 * 20 + 5, confidence: 'rom-verified' },
  TripNdl: { kind: 'old', attack: 'needles', count: 3, anim: 'buster', lock: 0x18 + 3 * 20 + 5, confidence: 'rom-verified' },
  QuadNdl: { kind: 'old', attack: 'needles', seq: 's4', count: 4, anim: 'buster', lock: 0x18 + 4 * 20 + 5, confidence: 'rom-verified' },
  Trident: { kind: 'old', attack: 'needles', count: 3, seq: 's5', anim: 'buster', lock: 0x18 + 3 * 20 + 5, confidence: 'rom-verified' },
  // BN2 family 30 (0x8087D1A): arm 0x0C/0x18; a tornado (0x80AEA00) 2 panels ahead, sound 0xC9, 0x20 frames — BN6's Tornado (t3 at
  // the same distance, 8 hits 4 frames apart) with the chip's own element
  Twister: { kind: 'tornado', every: 4, life: 32, wait: 12, art: { key: 'bn2:c:2e', pal: 3, spark: [5, 14] }, anim: 'buster', lock: 49, confidence: 'rom-verified' },
  Blower: { kind: 'tornado', every: 4, life: 32, wait: 12, art: { key: 'bn2:c:2e', pal: 0, spark: [2, 16] }, anim: 'buster', lock: 49, confidence: 'rom-verified' },
  AquaBall: { kind: 'old', attack: 'elemball', sub: 0, anim: 's0a', lock: 0x41, confidence: 'rom-verified' },
  ElecBall: { kind: 'old', attack: 'elemball', sub: 1, anim: 's0a', lock: 0x41, confidence: 'rom-verified' },
  HeatBall: { kind: 'old', attack: 'elemball', sub: 2, anim: 's0a', lock: 0x41, confidence: 'rom-verified' },
  Whirlpl: { kind: 'old', attack: 'whirl', sub: 0, anim: 'throw', lock: 22 + 0x3C, confidence: 'rom-verified' },
  Blckhole: { kind: 'old', attack: 'whirl', sub: 1, anim: 'throw', lock: 22 + 0x3C, confidence: 'rom-verified' },
  // BN2 family 4 sub 4 (0x80867FC): 7 frames, sound 0x77, a bomb (t3 5, 0x80A6294; sprite 0x10/0x09) thrown 3 panels ahead (0x2C000 a
  // frame); where it lands: a hit (region 1), the panel breaks (0x80085D0), sound 0x7B
  Wrecker: { kind: 'throw', ball: 'bn2:10:9', range: 3, flight: 44, release: 7, region: 1, landPanel: 'broken', anim: 'throw', lock: 22 + 0x3C, confidence: 'rom-verified' },
  Meteor9: { kind: 'old', attack: 'metr', game: 'bn2', hp: 40, rec: [9, 30], freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  Meteor12: { kind: 'old', attack: 'metr', game: 'bn2', hp: 60, rec: [12, 25], freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  Meteor15: { kind: 'old', attack: 'metr', game: 'bn2', hp: 80, rec: [15, 20], freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  Meteor18: { kind: 'old', attack: 'metr', game: 'bn2', hp: 100, rec: [18, 20], freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  LineOut: { kind: 'old', attack: 'lineout', freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  Satelit1: { kind: 'old', attack: 'satelit', sub: 0, freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified', note: 'the swing\'s screen centre and the orbit size are read as one row / one panel' },
  Satelit2: { kind: 'old', attack: 'satelit', sub: 1, freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  Satelit3: { kind: 'old', attack: 'satelit', sub: 2, freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  StoneBod: { kind: 'old', attack: 'stonebod', freeze: true, hold: 10 + 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  LilCloud: { kind: 'old', attack: 'cloud', sub: 0, freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  MedCloud: { kind: 'old', attack: 'cloud', sub: 1, freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  BigCloud: { kind: 'old', attack: 'cloud', sub: 2, freeze: true, hold: 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  FrntSnsr: { kind: 'old', attack: 'sensor', sub: 0, freeze: true, hold: 0x3C, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  DblSnsr: { kind: 'old', attack: 'sensor', sub: 1, freeze: true, hold: 0x3C, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  LavaDrag: { kind: 'old', attack: 'lavadrag', freeze: true, hold: 1e6, anim: 'idle', lock: 2, confidence: 'rom-verified', note: 'needs a hole on the panel ahead (checked in the running game)' },
  FireTowr: { kind: 'old', attack: 'bn1tower', sub: 0, anim: 'throw', lock: 53 + 0x78, confidence: 'rom-verified' },
  AquaTowr: { kind: 'old', attack: 'bn1tower', sub: 1, anim: 'throw', lock: 53 + 0x78, confidence: 'rom-verified' },
  WoodTowr: { kind: 'old', attack: 'bn1tower', sub: 2, anim: 'throw', lock: 53 + 0x78, confidence: 'rom-verified' },
  TriArrow: { kind: 'old', attack: 'triarrow', sub: 0, anim: 'buster', lock: 0x18 + 2 * 20 + 7 + 7, confidence: 'rom-verified' },
  TriSpear: { kind: 'old', attack: 'triarrow', sub: 1, anim: 'buster', lock: 0x18 + 2 * 14 + 7 + 7, confidence: 'rom-verified' },
  TriLance: { kind: 'old', attack: 'triarrow', sub: 2, anim: 'buster', lock: 0x18 + 2 * 8 + 7 + 7, confidence: 'rom-verified' },
  Typhoon: { kind: 'old', attack: 'bn1twister', sub: 0, anim: 'buster', lock: 11 + 3 + 0x3C + 5 + 0x1E, confidence: 'rom-verified' },
  Huricane: { kind: 'old', attack: 'bn1twister', sub: 1, anim: 'buster', lock: 11 + 3 + 0x3C + 5 + 0x1E, confidence: 'rom-verified' },
  Cyclone: { kind: 'old', attack: 'bn1twister', sub: 2, anim: 'buster', lock: 11 + 3 + 0x3C + 5 + 0x1E, confidence: 'rom-verified' },
  Gaia1: { kind: 'old', attack: 'gaia', anim: 'slash', lock: 15 + 0x3C + 5 + 0x28, confidence: 'rom-verified' },
  Gaia2: { kind: 'old', attack: 'gaia', anim: 'slash', lock: 15 + 0x3C + 5 + 0x28, confidence: 'rom-verified' },
  Gaia3: { kind: 'old', attack: 'gaia', anim: 'slash', lock: 15 + 0x3C + 5 + 0x28, confidence: 'rom-verified' },
  Howitzer: { kind: 'old', attack: 'howitzer', anim: 'throw', lock: 22 + 0x3C, confidence: 'rom-verified' },
  BodyBurn: { kind: 'old', attack: 'bodyburn', anim: 'throw', lock: 12 + 0x1E + 0x1E, confidence: 'rom-verified' },
  'X-Panel1': { kind: 'old', attack: 'xpanel', sub: 0, anim: 'slash', lock: 32, confidence: 'rom-verified' },
  'X-Panel3': { kind: 'old', attack: 'xpanel', sub: 1, anim: 'slash', lock: 32, confidence: 'rom-verified' },
  // BN1 family 13 (special types, sub → type table 0x80580C0).
  Steal: { kind: 'grab', column: true, anim: 'idle', lock: 1, confidence: 'rom-verified', note: 'BN1 sub 0 → special type 2 param 2 (0x809857C): the AreaGrab design — name 0x1E, a beam on each row of the first column ahead, 0x3C' },
  Escape: { kind: 'old', attack: 'escape', freeze: true, hold: 1 + 0x3C, anim: 'idle', lock: 2, confidence: 'rom-verified', note: 'which battles can be escaped is an app rule: not with a Navi enemy, not in Survival (the game: not in boss battles)' },
  Interupt: { kind: 'old', attack: 'interupt', freeze: true, hold: 1 + 0x5A, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  IronBody: { kind: 'old', attack: 'ironbody', freeze: true, hold: 1 + 0x3C, anim: 'idle', lock: 2, confidence: 'rom-verified', note: 'the iron palette (3) is drawn as an app-made grey' },
  Drain1: { kind: 'old', attack: 'drain', sub: 0, freeze: true, hold: 0x90, anim: 'idle', lock: 2, confidence: 'rom-verified', note: 'the stand-in is drawn as MegaMan himself (charge glow, then sliding); BN1 animations 0x15 / 0x16 are not drawn' },
  Drain2: { kind: 'old', attack: 'drain', sub: 1, freeze: true, hold: 0x90, anim: 'idle', lock: 2, confidence: 'rom-verified', note: 'the stand-in is drawn as MegaMan himself (charge glow, then sliding); BN1 animations 0x15 / 0x16 are not drawn' },
  Drain3: { kind: 'old', attack: 'drain', sub: 2, freeze: true, hold: 0x90, anim: 'idle', lock: 2, confidence: 'rom-verified', note: 'the stand-in is drawn as MegaMan himself (charge glow, then sliding); BN1 animations 0x15 / 0x16 are not drawn' },
  Snakegg1: { kind: 'old', attack: 'snakegg', sub: 0, freeze: true, hold: 0x30 + 0x3C, anim: 'throw', lock: 2, confidence: 'rom-verified' },
  Snakegg2: { kind: 'old', attack: 'snakegg', sub: 1, freeze: true, hold: 0x30 + 0x3C, anim: 'throw', lock: 2, confidence: 'rom-verified' },
  Snakegg3: { kind: 'old', attack: 'snakegg', sub: 2, freeze: true, hold: 0x30 + 0x3C, anim: 'throw', lock: 2, confidence: 'rom-verified', note: 'its extra object (0x807BEB4) is not traced' },
  Lockon1: { kind: 'old', attack: 'lockon', sub: 0, freeze: true, hold: 0x15 + 0x60, anim: 'throw', lock: 2, confidence: 'rom-verified', note: 'the satellite\'s firing attachment (0x806F5A4, 0xB) is not drawn' },
  Lockon2: { kind: 'old', attack: 'lockon', sub: 1, freeze: true, hold: 0x15 + 0x60, anim: 'throw', lock: 2, confidence: 'rom-verified', note: 'the satellite\'s firing attachment (0x806F5A4, 0xB) is not drawn' },
  Lockon3: { kind: 'old', attack: 'lockon', sub: 2, freeze: true, hold: 0x15 + 0x60, anim: 'throw', lock: 2, confidence: 'rom-verified', note: 'the satellite\'s firing attachment (0x806F5A4, 0xB) is not drawn' },
  BstrGard: { kind: 'old', attack: 'bstr', sub: 0, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  BstrBomb: { kind: 'old', attack: 'bstr', sub: 1, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  BstrSwrd: { kind: 'old', attack: 'bstr', sub: 2, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  BstrPnch: { kind: 'old', attack: 'bstr', sub: 3, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified', note: 'BN1 GutsPnch (60) plays as BN4 GutPnch1' },
  // BN1 Program Advances
  'Z-Canon1': { kind: 'old', attack: 'zpa', chip: 'Cannon', power: 40, frames: 300, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'Z-Canon2': { kind: 'old', attack: 'zpa', chip: 'HiCannon', power: 80, frames: 300, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'Z-Canon3': { kind: 'old', attack: 'zpa', chip: 'M-Cannon', power: 120, frames: 300, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'Z-Spread': { kind: 'old', attack: 'zpa', chip: 'Spreader', power: 30, frames: 300, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'Z-Raton1': { kind: 'old', attack: 'zpa', chip: 'Ratton1', power: 80, frames: 300, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'Z-Raton2': { kind: 'old', attack: 'zpa', chip: 'Ratton2', power: 100, frames: 300, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'Z-Raton3': { kind: 'old', attack: 'zpa', chip: 'Ratton3', power: 120, frames: 300, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'Z-Arrow': { kind: 'old', attack: 'zpa', chip: 'TriArrow', power: 40, frames: 300, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'Z-Spear': { kind: 'old', attack: 'zpa', chip: 'TriSpear', power: 50, frames: 300, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'Z-Lance': { kind: 'old', attack: 'zpa', chip: 'TriLance', power: 60, frames: 300, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'O-Canon1': { kind: 'old', attack: 'zpa', chip: 'Cannon', power: 40, frames: 600, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'O-Canon2': { kind: 'old', attack: 'zpa', chip: 'HiCannon', power: 80, frames: 600, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'O-Canon3': { kind: 'old', attack: 'zpa', chip: 'M-Cannon', power: 120, frames: 600, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'O-Spread': { kind: 'old', attack: 'zpa', chip: 'Spreader', power: 30, frames: 600, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'O-Raton1': { kind: 'old', attack: 'zpa', chip: 'Ratton1', power: 80, frames: 600, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'O-Raton2': { kind: 'old', attack: 'zpa', chip: 'Ratton2', power: 100, frames: 600, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'O-Raton3': { kind: 'old', attack: 'zpa', chip: 'Ratton3', power: 120, frames: 600, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'O-Arrow': { kind: 'old', attack: 'zpa', chip: 'TriArrow', power: 40, frames: 600, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'O-Spear': { kind: 'old', attack: 'zpa', chip: 'TriSpear', power: 50, frames: 600, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'O-Lance': { kind: 'old', attack: 'zpa', chip: 'TriLance', power: 60, frames: 600, freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'B-Sword': { kind: 'old', attack: 'bpa', list: [['Sword', 80], ['Sword', 80], ['WideSwrd', 80], ['WideSwrd', 80], ['LongSwrd', 80], ['LongSwrd', 80]], freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'B-Quake': { kind: 'old', attack: 'bpa', list: [['Quake1', 90], ['Quake1', 90], ['Quake2', 120], ['Quake2', 120], ['Quake3', 150], ['Quake3', 150]], freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'S-Sword': { kind: 'old', attack: 'bpa', list: [['Sword', 80], ['Sword', 80], ['Sword', 80], ['WideSwrd', 80], ['WideSwrd', 80], ['WideSwrd', 80], ['LongSwrd', 80], ['LongSwrd', 80], ['LongSwrd', 80]], freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  'S-Quake': { kind: 'old', attack: 'bpa', list: [['Quake1', 90], ['Quake1', 90], ['Quake1', 90], ['Quake2', 120], ['Quake2', 120], ['Quake2', 120], ['Quake3', 150], ['Quake3', 150], ['Quake3', 150]], freeze: true, hold: 1 + 0x28, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  PwrCanon: { kind: 'old', attack: 'pwrcanon', freeze: true, hold: 0xC0, anim: 'idle', lock: 2, confidence: 'rom-verified', note: 'the stand-in MegaMan\'s BN1 animation 0x10 is drawn as MegaMan with his charge glow' },
  // BN3 Navi chips (family 0x14; versions V1–V5)
  FlashMan: { kind: 'navichip', navi: 'FlashMan', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, stay: false, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  FlashMnV2: { kind: 'navichip', navi: 'FlashMan', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, stay: false, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  FlashMnV3: { kind: 'navichip', navi: 'FlashMan', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, stay: false, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  FlashMnV4: { kind: 'navichip', navi: 'FlashMan', ver: 3, freeze: true, hold: 1e6, lead: 0x1E, stay: false, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  FlashMnV5: { kind: 'navichip', navi: 'FlashMan', ver: 4, freeze: true, hold: 1e6, lead: 0x1E, stay: false, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BeastMan: { kind: 'navichip', navi: 'BeastMan', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, stay: false, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BeastMnV2: { kind: 'navichip', navi: 'BeastMan', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, stay: false, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BeastMnV3: { kind: 'navichip', navi: 'BeastMan', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, stay: false, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BeastMnV4: { kind: 'navichip', navi: 'BeastMan', ver: 3, freeze: true, hold: 1e6, lead: 0x1E, stay: false, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BeastMnV5: { kind: 'navichip', navi: 'BeastMan', ver: 4, freeze: true, hold: 1e6, lead: 0x1E, stay: false, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BubblMan: { kind: 'navichip', navi: 'BubblMan', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, stay: false, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BubblMnV2: { kind: 'navichip', navi: 'BubblMan', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, stay: false, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BubblMnV3: { kind: 'navichip', navi: 'BubblMan', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, stay: false, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BubblMnV4: { kind: 'navichip', navi: 'BubblMan', ver: 3, freeze: true, hold: 1e6, lead: 0x1E, stay: false, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BubblMnV5: { kind: 'navichip', navi: 'BubblMan', ver: 4, freeze: true, hold: 1e6, lead: 0x1E, stay: false, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DesrtMan: { kind: 'navichip', navi: 'DesrtMan', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DesrtMnV2: { kind: 'navichip', navi: 'DesrtMan', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DesrtMnV3: { kind: 'navichip', navi: 'DesrtMan', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DesrtMnV4: { kind: 'navichip', navi: 'DesrtMan', ver: 3, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DesrtMnV5: { kind: 'navichip', navi: 'DesrtMan', ver: 4, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  PlantMan: { kind: 'navichip', navi: 'PlantMan', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the last hit\'s status (0x30–0x32) is not applied: its BN3 meaning is not traced' },
  PlantMnV2: { kind: 'navichip', navi: 'PlantMan', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the last hit\'s status (0x30–0x32) is not applied: its BN3 meaning is not traced' },
  PlantMnV3: { kind: 'navichip', navi: 'PlantMan', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the last hit\'s status (0x30–0x32) is not applied: its BN3 meaning is not traced' },
  PlantMnV4: { kind: 'navichip', navi: 'PlantMan', ver: 3, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the last hit\'s status (0x30–0x32) is not applied: its BN3 meaning is not traced' },
  PlantMnV5: { kind: 'navichip', navi: 'PlantMan', ver: 4, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'the last hit\'s status (0x30–0x32) is not applied: its BN3 meaning is not traced' },
  FlamMan: { kind: 'navichip', navi: 'FlamMan', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  FlamManV2: { kind: 'navichip', navi: 'FlamMan', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  FlamManV3: { kind: 'navichip', navi: 'FlamMan', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  FlamManV4: { kind: 'navichip', navi: 'FlamMan', ver: 3, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  FlamManV5: { kind: 'navichip', navi: 'FlamMan', ver: 4, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  KingMan: { kind: 'navichip', navi: 'KingMan', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  KingManV2: { kind: 'navichip', navi: 'KingMan', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  KingManV3: { kind: 'navichip', navi: 'KingMan', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  KingManV4: { kind: 'navichip', navi: 'KingMan', ver: 3, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  KingManV5: { kind: 'navichip', navi: 'KingMan', ver: 4, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MistMan: { kind: 'navichip', navi: 'MistMan', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MistManV2: { kind: 'navichip', navi: 'MistMan', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MistManV3: { kind: 'navichip', navi: 'MistMan', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MistManV4: { kind: 'navichip', navi: 'MistMan', ver: 3, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MistManV5: { kind: 'navichip', navi: 'MistMan', ver: 4, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BowlMan: { kind: 'navichip', navi: 'BowlMan', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BowlManV2: { kind: 'navichip', navi: 'BowlMan', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BowlManV3: { kind: 'navichip', navi: 'BowlMan', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BowlManV4: { kind: 'navichip', navi: 'BowlMan', ver: 3, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BowlManV5: { kind: 'navichip', navi: 'BowlMan', ver: 4, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DrillMan: { kind: 'navichip', navi: 'DrillMan', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DrillMnV2: { kind: 'navichip', navi: 'DrillMan', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DrillMnV3: { kind: 'navichip', navi: 'DrillMan', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DrillMnV4: { kind: 'navichip', navi: 'DrillMan', ver: 3, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DrillMnV5: { kind: 'navichip', navi: 'DrillMan', ver: 4, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Punk: { kind: 'navichip', navi: 'Punk', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DarkMan: { kind: 'navichip', navi: 'DarkMan', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DarkManV2: { kind: 'navichip', navi: 'DarkMan', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DarkManV3: { kind: 'navichip', navi: 'DarkMan', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DarkManV4: { kind: 'navichip', navi: 'DarkMan', ver: 3, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DarkManV5: { kind: 'navichip', navi: 'DarkMan', ver: 4, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  JapanMan: { kind: 'navichip', navi: 'JapanMan', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  JapanMnV2: { kind: 'navichip', navi: 'JapanMan', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  JapanMnV3: { kind: 'navichip', navi: 'JapanMan', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  JapanMnV4: { kind: 'navichip', navi: 'JapanMan', ver: 3, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  JapanMnV5: { kind: 'navichip', navi: 'JapanMan', ver: 4, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  Serenade: { kind: 'navichip', navi: 'Serenade', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // BN2 / BN1 Navi chips (src/battle/navichips12.mjs; documentation/audit/2026-12-31-bn12-navi-chips.md): BN2 chip family 24, MegaMan
  // away 0x1E frames first; BN1 family 16, 0x3C.
  AirMan: { kind: 'navichip', navi: 'AirMan12', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  AirManV2: { kind: 'navichip', navi: 'AirMan12', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  AirManV3: { kind: 'navichip', navi: 'AirMan12', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  QuickMan: { kind: 'navichip', navi: 'QuickMan12', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  QuickMnV2: { kind: 'navichip', navi: 'QuickMan12', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  QuickMnV3: { kind: 'navichip', navi: 'QuickMan12', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  CutMan: { kind: 'navichip', navi: 'CutMan12', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  CutManV2: { kind: 'navichip', navi: 'CutMan12', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  CutManV3: { kind: 'navichip', navi: 'CutMan12', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  FreezeMn: { kind: 'navichip', navi: 'FreezeMan12', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  FrzManV2: { kind: 'navichip', navi: 'FreezeMan12', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  FrzManV3: { kind: 'navichip', navi: 'FreezeMan12', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SnakeMan: { kind: 'navichip', navi: 'SnakeMan12', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SnakeMnV2: { kind: 'navichip', navi: 'SnakeMan12', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SnakeMnV3: { kind: 'navichip', navi: 'SnakeMan12', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GateMan: { kind: 'navichip', navi: 'GateMan12', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GateManV2: { kind: 'navichip', navi: 'GateMan12', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GateManV3: { kind: 'navichip', navi: 'GateMan12', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  PlanetMn: { kind: 'navichip', navi: 'PlanetMan12', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  PlnetMnV2: { kind: 'navichip', navi: 'PlanetMan12', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  PlnetMnV3: { kind: 'navichip', navi: 'PlanetMan12', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  PharoMan: { kind: 'navichip', navi: 'PharaohMan12', ver: 0, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  PharoMnV2: { kind: 'navichip', navi: 'PharaohMan12', ver: 1, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  PharoMnV3: { kind: 'navichip', navi: 'PharaohMan12', ver: 2, freeze: true, hold: 1e6, lead: 0x1E, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  StoneMan: { kind: 'navichip', navi: 'StoneMan12', ver: 0, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  StoneMn2: { kind: 'navichip', navi: 'StoneMan12', ver: 1, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  StoneMn3: { kind: 'navichip', navi: 'StoneMan12', ver: 2, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  IceMan: { kind: 'navichip', navi: 'IceMan12', ver: 0, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  IceMan2: { kind: 'navichip', navi: 'IceMan12', ver: 1, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  IceMan3: { kind: 'navichip', navi: 'IceMan12', ver: 2, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SkullMan: { kind: 'navichip', navi: 'SkullMan12', ver: 0, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SkullMn2: { kind: 'navichip', navi: 'SkullMan12', ver: 1, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SkullMn3: { kind: 'navichip', navi: 'SkullMan12', ver: 2, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ColorMan: { kind: 'navichip', navi: 'ColorMan12', ver: 0, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ColorMn2: { kind: 'navichip', navi: 'ColorMan12', ver: 1, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ColorMn3: { kind: 'navichip', navi: 'ColorMan12', ver: 2, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SharkMan: { kind: 'navichip', navi: 'SharkMan12', ver: 0, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SharkMn2: { kind: 'navichip', navi: 'SharkMan12', ver: 1, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SharkMn3: { kind: 'navichip', navi: 'SharkMan12', ver: 2, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BombMan: { kind: 'navichip', navi: 'BombMan12', ver: 0, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BombMan2: { kind: 'navichip', navi: 'BombMan12', ver: 1, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  BombMan3: { kind: 'navichip', navi: 'BombMan12', ver: 2, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MagicMan: { kind: 'navichip', navi: 'MagicMan12', ver: 0, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MagicMn2: { kind: 'navichip', navi: 'MagicMan12', ver: 1, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MagicMn3: { kind: 'navichip', navi: 'MagicMan12', ver: 2, freeze: true, hold: 1e6, lead: 0x3C, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // BN2 family 38 (0x80882A0): animation 0x1A, a UFO (t3 0x67) from the panel ahead; 0x14 frames, then 0x3C.
  Catcher: { kind: 'old', attack: 'catcher', anim: 'idle', lock: 1 + 0x14 + 0x3C, confidence: 'rom-verified' },
  Dynamyt1: { kind: 'old', attack: 'dynamyt', sub: 0, freeze: true, hold: 0x3C, anim: 'idle', lock: 2, confidence: 'rom-verified', note: 'the whirls stand only on the first panel of each line, as the code places them' },
  Dynamyt2: { kind: 'old', attack: 'dynamyt', sub: 1, freeze: true, hold: 0x3C, anim: 'idle', lock: 2, confidence: 'rom-verified', note: 'the whirls stand only on the first panel of each line, as the code places them' },
  Dynamyt3: { kind: 'old', attack: 'dynamyt', sub: 2, freeze: true, hold: 0x3C, anim: 'idle', lock: 2, confidence: 'rom-verified', note: 'the whirls stand only on the first panel of each line, as the code places them' },
  BgRedWav: { kind: 'old', attack: 'bn2style', style: 'fire', anim: 'throw', release: 11, lock: 34 + 0x50, confidence: 'rom-verified' },
  FreezBom: { kind: 'old', attack: 'bn2style', style: 'aqua', anim: 'throw', lock: 22 + 0x3C, confidence: 'rom-verified', note: 'the ice is app-drawn over the frozen enemy' },
  Sparker: { kind: 'old', attack: 'bn2style', style: 'elec', anim: 'idle', release: 1, lock: 1e9, confidence: 'rom-verified' },
  Mindbndr: { kind: 'old', attack: 'mindbndr', anim: 'buster', release: 2, confuse: 0xB4, lock: 0x10, confidence: 'rom-verified' },
  TreeBom1: { kind: 'old', attack: 'treebom', sub: 0, anim: 'throw', lock: 22 + 0x3C, confidence: 'rom-verified' },
  TreeBom2: { kind: 'old', attack: 'treebom', sub: 1, anim: 'throw', lock: 22 + 0x3C, confidence: 'rom-verified' },
  TreeBom3: { kind: 'old', attack: 'treebom', sub: 2, anim: 'throw', lock: 22 + 0x3C, confidence: 'rom-verified' },
  MagBomb1: { kind: 'old', attack: 'magbomb', sub: 0, anim: 'throw', lock: 22 + 0x3C, confidence: 'rom-verified', note: 'BN2 status 8 drawn as the app\'s hold' },
  MagBomb2: { kind: 'old', attack: 'magbomb', sub: 1, anim: 'throw', lock: 22 + 0x3C, confidence: 'rom-verified' },
  MagBomb3: { kind: 'old', attack: 'magbomb', sub: 2, anim: 'throw', lock: 22 + 0x3C, confidence: 'rom-verified' },
  Burner: { kind: 'old', attack: 'burner', ahead: 0, release: 11, anim: 'throw', lock: 11 + 10 + 0x30, confidence: 'rom-verified', note: 'animation 0x23\'s hit frame: 11' },
  Burning: { kind: 'old', attack: 'burner', ahead: 1, release: 11, anim: 'throw', lock: 11 + 10 + 0x30, confidence: 'rom-verified' },
  IceWave1: { kind: 'old', attack: 'icewave', every: 20, anim: 'buster', lock: 0x3C + 0x3C, confidence: 'rom-verified' },
  IceWave2: { kind: 'old', attack: 'icewave', every: 15, anim: 'buster', lock: 0x3C + 0x3C, confidence: 'rom-verified' },
  IceWave3: { kind: 'old', attack: 'icewave', every: 10, anim: 'buster', lock: 0x3C + 0x3C, confidence: 'rom-verified' },
  Spice1: { kind: 'old', attack: 'spice', anim: 'idle', lock: 0x40, confidence: 'rom-verified' },
  Spice2: { kind: 'old', attack: 'spice', anim: 'idle', lock: 0x40, confidence: 'rom-verified' },
  Spice3: { kind: 'old', attack: 'spice', anim: 'idle', lock: 0x40, confidence: 'rom-verified' },
  // Family 0x15 (BN3): an Atk / element / Navi plus chip joins the chip before it (its effect flags) and adds its power.
  'Fire+30': { kind: 'plus', join: { need: 2, element: 'fire' }, amount: 30, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  'Aqua+30': { kind: 'plus', join: { need: 2, element: 'aqua' }, amount: 30, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  'Elec+30': { kind: 'plus', join: { need: 2, element: 'elec' }, amount: 30, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  'Wood+30': { kind: 'plus', join: { need: 2, element: 'wood' }, amount: 30, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  'Navi+40': { kind: 'plus', join: { need: 4 }, amount: 40, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  'Atk+20': { kind: 'plus', join: { need: 2 }, amount: 20, anim: 'idle', lock: 1, confidence: 'rom-verified' },
  // Family 0xC subs 19–23 (BN3): every panel of the field to one type ("Changes all panls to …"); BN2 subs 35–38 your row.
  LavaStge: { kind: 'panels', freeze: true, hold: 64, type: 'lava', where: 'all', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  IceStage: { kind: 'panels', freeze: true, hold: 64, type: 'ice', where: 'all', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GrassStg: { kind: 'panels', freeze: true, hold: 64, type: 'grass', where: 'all', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  SandStge: { kind: 'panels', freeze: true, hold: 64, type: 'sand', where: 'all', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MetlStge: { kind: 'panels', freeze: true, hold: 64, type: 'metal', where: 'all', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  MagLine: { kind: 'panels', held: true, freeze: true, hold: 64, type: 'magnet', where: 'row', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  LavaLine: { kind: 'panels', held: true, freeze: true, hold: 64, type: 'lava', where: 'row', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  IceLine: { kind: 'panels', held: true, freeze: true, hold: 64, type: 'ice', where: 'row', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  GrassLne: { kind: 'panels', held: true, freeze: true, hold: 64, type: 'grass', where: 'row', anim: 'idle', lock: 20, confidence: 'rom-verified' },
  // Family 3 (BN3 0x80B126D) sub 6 Aura / 8 DarkAura: the LifeAura barrier with its own floor ("Repels attacks under 100" /
  // "300"); BN2 ElecAura: under 100 but a wood hit gets through.
  Aura: { kind: 'barrier', freeze: true, hold: 60, hp: 1, min: 100, time: 3000, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  DarkAura: { kind: 'barrier', freeze: true, hold: 60, hp: 1, min: 300, time: 3000, anim: 'idle', lock: 20, confidence: 'rom-verified' },
  ElecAura: { kind: 'barrier', art: { key: 'bn2:c:1a', pal: 3 }, freeze: true, hold: 60, hp: 1, min: 100, time: 3000, weakTo: 'wood', anim: 'idle', lock: 20, confidence: 'rom-verified', note: 'BN2 family 35 sub 6 → barrier type 28 (0x808361C): non-wood hits under 100 are stopped, 100 or more breaks it (stopped too), wood breaks it and lands' },
  // Family 0xC sub 4 (BN3): AirShoes for the rest of the battle; sub 72 Balance: MegaMan's HP and every enemy's halved.
  AirShoes: { kind: 'old', attack: 'airshoes', freeze: true, hold: 10 + 0x1E, anim: 'idle', lock: 2, confidence: 'rom-verified' },
  Balance: { kind: 'old', attack: 'balance', freeze: true, hold: 0x5A + 0x28 + 0x78, anim: 'idle', lock: 2, confidence: 'rom-verified' },
};
