# BN6 Navi Customizer — audit (27 Nov 2026)

All values read from the BN6 US ROMs (Falzar; Gregar copies located by search), using dism-exe/bn6f labels to find them.
Gregar: screen code +0x1DDC, data +0x1DE0; names 0x73C98C.

## Program data (rom-verified, data/bn6-navicust.mjs via tools/extract_bn6_navicust.py)
| Item | Location | Meaning |
|---|---|---|
| Programs | StructArr_813944C, 16 bytes per (program << 2 \| variant), sub_813B780 | +0 exclusive group, +1 Plus Part, +2 exists, +3 colour (0 = no such variant; 1 white 2 yellow 3 pink 4 red 5 blue 6 green), +4 bug type, +8 / +12 shape / compressed shape (7×7) |
| Names | text archive 0x73EA50 (pointer 0x8042078) | entries 0–46 ("None", "SuprArmr" … "HP+500") |
| Compression | event flag 0x2660 + part (sub_813B7A0) | compressed shape once the code is entered |
| Rotation | sub_813B7FC | (r, c) → (c, 6 − r), 90° clockwise |
| Board | byte_813B1EC / 813B2CD / 813B3AE by ExpMemry (key item 0x71) count | 15×15, grid at (5,5): 1 usable, 3 frame, 0 off; 4×4 / 5×4 / 5×5 |
| Command line | sub_813BC1C | grid row 3 |

## Rules (rom-verified)
| Rule | Code | |
|---|---|---|
| Placement | sub_813BAEC → sub_813BB00, sub_813BB68 | all blocks on the board (layout ≠ 0), at least one on a usable cell, no overlap |
| Programs on the line work; Plus Parts on it still work but add their bug type | sub_813BC1C | |
| Programs off the line add their bug type; Plus Parts off it work | sub_813BC98 | |
| Same colour touching | sub_813BD24 / sub_813BD90 / sub_813BE38 | each touching neighbour of the same colour adds its bug type; only neighbours inside the 5×5 (byte_813C640) |
| Colours | sub_813BEA8 | 5 colours → type 0xB +1, 6+ → type 0xC +2 |
| Frame | sub_813C584 | each part on a frame cell adds its bug type once |
| Bug level | sub_813BF0C | min(count, 3) |
| BugStop | sub_813C490 (stat 0x1F) → sub_813C020 | all bug counters cleared |
| Exclusive groups | applyNavicustPrograms_813C684 (byte_2006DD8) | programs on the line right to left; a second program of the same nonzero group doesn't apply |

## Effects (navicust_jt_NCPs, rom-verified)
SuperArmor stat 0x23; Custom1/2 stat 0xA +1/+2 (max 8); MegFldr1/2 stat 0xB +1/+2 (max 10); GigFldr1 stat 0xC +1 (max 10); FstBarr stat 6; Shield / Reflect / AntiDmg stat 7 = 0x3B / 0x8B / 0x3D (B+Left); FlotShoe, AirShoes, UnderShirt (their stats); ChpShufl 0x60; NumbrOpn 0x61; SneakRun 0x1E; OilBody / Fish / Battery / Jungle stat 0x27 = 2 / 4 / 8 / 0x10; Collect stat 0x26 |= 2; Millions 0x33; Humor 0x25; Poem 0x5F; SlipRunr 0x35; AutoHeal 0x36; BustPack Attack/Speed/Charge +3 (max 4); BodyPack = SuperArmor + FlotShoe + AirShoes + UnderSht; FldrPak1/2 = MegFldr + Custom; BugStop 0x1F; Rush / Beat / Tango stat 0xD bits 1 / 2 / 4; Attack/Speed/Charge+1 (max 4); …MAX = 4; HP+50…500 add to max HP.

## Battle values (rom-verified)
| Item | Location | Value |
|---|---|---|
| Buster damage | sub_801265A | Attack + 1 (+ byte_80126A4 per Navi, 1 for MegaMan… table is all 1s: + transformation bonus off_80126B0: +1 for HeatCross / HeatBeast) |
| Charge shot | busterBugChargeShotDamageCalcHappensHere_8011A7E | (Attack + 1) × 10 |
| Charge time | DeterminePowerAttackChargeTime, powerAttackChargeTimes_8020404 | row 1 (B power attack 1): 100 / 90 / 80 / 70 / 60 by Charge |
| Buster recovery | sub_80EB450 / sub_80EB502, byte_80209CC | 5 ticks + table[Speed][empty panels before the target, max 5]: Speed 1 = 4/8/12/16/20/24 … MAX = 2/3/4/5/6/7 |

## Bug effects (byte_813CC18: [type·4 + level])
Type 1 ProcessingBug (stat 0x31 = 1); 2 EmotionBug (0x24 = 1); 3 stats 0x12 = 3, 0x13 = 2/3/4; 4 TurnsUntilCustBugActivates (0x63) = 4/3/2; 5 stat 0x28 = 1; 6 stat 0x26 = 1; 7 stats 0x14/0x15 = 6,1 / 10,2 / 13,3; 8 stat 0xD = 0xFF; 9 stat 0x18 += level, 0x16 = 3; 0xA stat 0x62 = 3/2/1; 0xB stat 0x1A = 9; 0xC stat 0x1A = 10. What each does in battle: see "Bugs in battle (0.55.0)" below.

## Screen (decoded on device, src/rom/navicust.mjs)
Setup sub_81356F4 → sub_8135B94: palette list 0x8135C2C (resolved by sub_811FB84, PET theme 0), decompAndCopyData list 0x8135C64, BG palettes 4–11 from 0x201CF80; BG1 frame 0x201BE80 + board 0x201C380/0x201C780/0x201CB80 (17×17 at (1,2)); BG2 0x201D180 (12×9 at (17,11)); BG3 INFORMATION 0x813565C (10×6 at (18,13)). Mode 0x10 (byte_8001618). Board cells: per-cell palette entries (byte_813C4E8 + 0x34·Expand), colours byte_813C2EC (set 0 / set 1 brighter), Plus pattern byte_813C308, frame cells 0x5A91 empty / 0x3968 covered (sub_813C1C0). Sprites: cursor 0x20218F0, Move/Remove menu 0x20222F0, list bar 0x201DD70, banners 0x20226F0.

## Descriptions and abilities (0.54.0)
| Item | Location | Value |
|---|---|---|
| Descriptions | CompText873ECC8 (Gregar 0x73CC04), LZ77 text archive | entry n = program n; e.g. SuprArmr "Won't be / pushed!" |
| Ability flags | sub_8014080 (clears them) | SuperArmor object flag 0x20000, FloatShoes 0x20, UnderShirt 0x40000, AirShoes 0x10 |
| FstBarr | loc_80138D2 → sub_801A7CC, sub_80E0D98 | barrier at battle start |
| B+Left | power attacks 0x3B (Shield) sub_801216E, 0x8B (Reflect) sub_8012586, 0x3D (AntiDmg) sub_80121BC | Shield / Reflect → family 0x2B (sub_80ED154): guard 0x14 ticks; Reflect (Unk_03 4) answers with sub_80C4FFE, damage 0x32. AntiDmg → family 0x5A (sub_80EFEAC): window Unk_10 0x1E, damage 0x32 |
| ChpShufl | sub_802A5DA (stat 0x60), custom screen sub_80280E0 | a Shuffle option, once (battle modes 0, 5, 8, 0xA, 0xB) |
| NumbrOpn | sub_802A5A0 (stat 0x61), sub_802A40C | 10 chips in the custom screen (not battle modes 1, 6, 7, 9, nor DustCross / DustBeast) |
| AutoHeal | sub_8014040 (stat 0x36) | (MaxBaseHP + 9) / 10 HP, heal effect 6 |
| SlipRunr | stat 0x35, read only by ow_player | overworld |
| Navi base stats | byte_80210DD (16 bytes per Navi, init_8013B64) | HP/2, SuperArmor, FloatShoes, AirShoes, UnderShirt, FstBarr, Mega, Giga, BButton, BPwrAtk, BLeftAbility … (for playable Navis later) |

## Bugs in battle (0.55.0)
Level = min(bug count, 3) (sub_813BF0C); the routine for level 0 is empty. BugStop skips them all (sub_813CBCC → sub_813C490).

| Type | Stats set | In battle | Confidence |
|---|---|---|---|
| 1 Processing | 0x31 = 1 | sub_80103A8 gives the move routine (sub_80116AE, family 0x10) mode 3 → sub_800FA20: from MegaMan's panel, step in the pressed direction (byte_800FA14) while panels are valid (sub_800D120). Every move slides as far as it can go | rom-verified |
| 2 Emotion | 0x24 = 1 | random mood (sub_8013DA0). The app has no emotion system | no effect |
| 3 Panel | 0x12 = 3, 0x13 = 2/3/4 | when MegaMan leaves a panel (move routine, before PanelX = FuturePanelX), (rnd & 7) ≤ 0x13 − 1 → object_crackPanel; not on empty or broken panels (sub_8013CC4, actor type 2 only) | rom-verified |
| 4 Custom | 0x63 = 4/3/2 | from that turn on the custom screen shows turn − value + 1 fewer chips, at least 2 (sub_802A40C) | rom-verified values; first-turn count recalled |
| 5 / 6 | 0x28 / 0x26 | encounters (asm29) | no effect |
| 7 Buster | 0x14 / 0x15 = 6,1 / 10,2 / 13,3 | each normal buster shot (power attack 0, megamanChargeShotBPwrAtk_init_8011A26) rolls a 16-slot table (sub_8013D5E): 1 → family 0x33 (sub_80ED764: buster pose, sound 0xF8, no shot = a misfire), 2 → family 0x16, the charge shot ((Attack + 1) × 10). The charge shot itself (power attack 1) isn't affected. 0.55.0 had this on the charge shot by mistake | rom-verified |
| 8 | 0xD = 0xFF | turns off Rush / Beat / Tango (sub_8010660) | no effect (those are VS only) |
| 9 HP | 0x18 += level, 0x16 = 3 | every byte_80102A4[0x18] frames (0, 40, 35, 30, 25, 20, 15, 10) MegaMan loses 1 HP, never below 1 (sub_8010230); each hit raises 0x18 by 1, max 7 (sub_8013F1E → sub_8013F96) | rom-verified |
| 0xA | 0x62 = 3/2/1 | no program has bug type 0xA | — |
| 0xB / 0xC colours | 0x1A = 9 / 10 | at battle start one of four at random (sub_8013E58), 0x12C (B) or 0x258 (C) frames: flashing invisibility (sub_8010474), invulnerability (object_setInvulnerableTime), blind (BlindTimer, flag2 0x20), confusion (CollisionData 0x1E: its countdown clears OBJECT_FLAGS_CONFUSED 0x8000; 0.55.0 misread it as the bubble) | rom-verified; what blind and confusion do to MegaMan is from the N1GP wiki (enemies and their obstacles hidden / D-pad reversed) |

## SuperArmor and pushing (0.55.0)
The ROM's text for SuperArmor is "Won't be pushed!". WindBox / VacuumFan gusts no longer move MegaMan when it's installed. The code path that skips the push was not traced (the push itself is in the hit routine sub_80178D4 → sub_800E45E).

## Game sprites for the abilities (0.55.0)
| Effect | Object | Sprite | Notes |
|---|---|---|---|
| FstBarr barrier | t4 0x7 (sub_80E0D98, param 1 = stat 6) | 0x0C/0x3D, byte_80E0A14 entry 1: animation 0, palette 0 | drawn half see-through; the game's blend level is not traced |
| Shield / Reflect | t3 0x2B (sub_80C97E0; Unk_0c 0x214 / 0x114 → param 2 / 1) | 0x0C/0x1B, byte_80C9664: Shield animations 4/5, Reflect 2/3, palette 0 | palette entries 9–15 are 0x03E0 fillers; drawn transparent. 0.57.0: the OAM pieces that use them have palette offset +1 (5th OAM byte, high nibble), so the game draws them with the next OBJ palette slot, which the sprite doesn't supply. What the game loads there is not traced |
| Bubble | t4 0x3C (sub_80E4A6E) | 0x0C/0x20, animation 2 | entries 5–15 are fillers; drawn transparent |
| AntiDmg star | family 0x5A only sets AIData 0x48 flag 0x800; a hit then counts as the AntiDmg chip (0xBB, 0x802CF4A) → sub_80105F2 → family 0x47 (sub_80EE90C) → sub_80DD91A → t3 0xC2 | sprite 0x0C/0x2F: sequence 0 falling, 1 landing (0.57.0) | rom-verified |

## Emotions (0.56.0)
| Item | Location | Value |
|---|---|---|
| Emotion code | possiblyGetBattleEmotion_8015B64 | Anger timer → 3 Angry; AIData 0x32 → 1 Tired; mood (stat 0x0E) 0xFF → 2 Full Synchro; else 0 Normal (5 = mood 0 / AIData 0x36, Beast Out related, not used) |
| Window | sub_801CB38 / sub_801CDEC | face = byte_801E6F4[code] = [0, 2, 3, 1, 5, 4]; 8 tiles from off_801CD08[face] + 4 from dword_872D914 (Gregar 0x872B850) at OBJ tile 0x3B4; palette dword_872F114 (Gregar 0x872D050) + 32·face → OBJ palette 12; OAM 32×16 at (0, 18) and 16×16 at (32, 18) |
| Full Synchro | sub_801A200 | counter hit (collision 0x90 & 0x8000) → mood 0xFF; base form (or transformation 0xB / 0xC) |
| Counter window | object_setDefaultCounterTime | 0x10 frames; set by each AI as its attack starts. The app opens it when an enemy enters a non-moving state (its reading) |
| Mood loss | sub_801A200 → sub_8015C12 | each hit lowers the mood by collision 0x8E (read as the damage), at least 1 left |
| Boost | sub_8012A38, 0x8012866 | chip flag byte 9 bit 2: damage marked 0x8000 (double) under Full Synchro (then mood 0x80) or Angry (then sub_80143A6) |
| Angry | sub_80142DC, sub_8014326 | base MegaMan: ≥ 0x78 frames under flag 0xC00, or collision 0x80 / 2 ≥ 0x96 → Anger 600 frames, red colour shader 0xF (sub_80143E4) |
| Tired | sub_801445C | blocks mood changes and anger |
| Emotion bug | sub_8013DA0 | every 0x3C frames when stat 0x24, stat 0x21 (Beast Out counter) ≠ 0 and not transformed: reset, then byte_8013E44 with the current emotion's entries swapped (0 → 1 from Normal, else → 0); 1 Tired (0x32 = 0xFFFF), 2 Angry, 0 / 3 mood 0x99 / 0xFF (dword_8013E54). Matches the N1GP wiki's table |

Not done: the counter ring and the Full Synchro flash are app-drawn; the counter's other effects (stun) aren't in; Beast Out is not in the app, so the emotion bug treats its counter as above 0.

## Bubbled (0.56.0)
OBJECT_FLAGS_BUBBLED 0x80000000, timer CollisionData 0x2C (sub_800E730), sprite t4 0x3C. 150 frames, popped by a hit, Elec ×2, mashing shortens it (N1GP wiki). StarFish's bubbles apply it in the app; their hit modifier 3 (0x80CBBDE) meaning Bubble is not traced.

## RegUP (0.57.0)
sub_803CFB0: Regular memory = 4 + RegUP1 + 2·RegUP2 + 3·RegUP3 (key items 0x72–0x74), at most 0x63 = 99 → Navi stat 9. The app's RegUP1/2/3 are app-made 1×1 white Plus Parts (owner decision) standing in for the key items.

## Colour strip and RUN (0.63.0)
| Item | Location | Value |
|---|---|---|
| Colour list | unk_2022B70 (sub_81366D0 adds a part's colour when it's placed; sub_81366FC removes it when the last part of that colour goes, shifting the rest) | the board's colours in placement order, 6 slots |
| Colour strip | sub_8136644 | BG palette entries 64 + byte_81366C8 (0x7A–0x7F) = off_81366A0[set][colour]; an empty slot takes entry 0 (slots 1–4, inside the frame) or entry 7 (slots 5–6, the background colour: Falzar 0x1E3C, Gregar 0x3AE1). Gregar tables +0x1DDC |
| RUN start | sub_813686C | BG3 scroll X = byte_81368C8[layout] (252 for the 5×5 board), band map 0 (unk_20229F0, 32×3) at row dword_8136B9C[layout] (10) |
| RUN, cell by cell | sub_81368E8… (state 4–0x1C) | every 0x14 frames the next command-line cell; scroll 1 px a frame (sub_8136B10); the parts on cells 0..state/4 blink (sub_813C06C, sets byte_813C188 / byte_813C1A4, frame & 8); map 1 (byte_2022AB0) once state reaches byte_81369B5[layout] |
| RUN, fast | sub_81369B8 / sub_81369D0 (state 0x20) | 0x50 frames at 2 px; then reloadCurNaviStatBoosts_813c3ac, sound 0x74 |
| RUN, out | sub_8136A0C (state 0x30) | 0x50 frames at 3 px, the window height counting down (Unk2009740 +2 = t / 4) |
| RUN, message | state 0x28 → chatbox script 1 of CompText86D55C8 (eTextScript201D280) | "OK! / RUN complete!"; scripts 6–10 "RUN..." |

App readings: the band is clipped to the board (the window registers' exact rectangle is not decoded); "RUN..." is shown in the INFORMATION box during the run; the bug list after "RUN complete!" is the app's addition (the game doesn't list bugs).

## Compression codes, list, RUN band, STATUS (0.67.0)
| Item | Location | Value |
|---|---|---|
| Compression codes | byte_813B522 (Gregar +0x1DE0), read by sub_813C334 | 10 bytes per program, offsets into byte_813C3A4 (0 L, 2 R, 4 A, 6 B), 0xFF = no code; identical in both versions; extracted to data/bn6-navicust.mjs `code` |
| Code entry | sub_8135830 → sub_8136804 | only while Right (0x10) is held; A/B/L/R presses (mask 0x303) feed the counter at +0x17, a wrong press restarts it, releasing Right clears it; the tenth toggles event flags 0x2660 + 4·program (all variants) |
| Programs with no code | Attack+1, Speed+1, Charge+1, HP+50 … HP+500 | their shapes don't compress |
| RUN band | sub_813686C | full length (x 3–143); owner (0.67.1): above the programs, behind the window frame and the green screen — the app redraws the board's frame pixels in the band's rows over it, except the command-line cells and the notch interiors (0x3128) |
| STATUS screen | HandleMegaManStatusMenu8126B4C → sub_8126B6C | palettes off_8127160 (2 entries), data byte_8127188 (Gregar +0x1DDC); mode 0x1A: BG1 frame eTextScript201BA20 30×20; BG2 pages (sub_8127060): unk_201D520 12×8 at (1,4), unk_201CF20 14×10 at (15,2), unk_201D120 14×10 at (0x22,2), unk_201D320 13×10 at (0x30,2); HP digits OBJ 0x6011400 palette 9 (digit n = tiles 2+2n / 3+2n, '/' 22/23, box edge 0/1, fill 24/25); page arrow tiles 0x24E–0x250 palette 12 |
| STATUS text | eTextScript201BF20 (off_8127120: CompTextScript86D7578, Gregar 86D54FC) | 5–7 "Attack LV" / "Speed  LV" / "Charge LV" (stats 1–3, + 1); 8–10 "Reg.Mem" / "MegaChip" / "GigaChip" (stats 9, 0xB, 0xC); 11 "Pwr ChargeS"; 70–82 the Cross forms' charge shots ("Pwr HeatArm" …); 1 "Here is my status." |
| Chatbox | chatbox_runScript_803FD9C | tiles byte_86BFBA0 → 0x600DC80, palette byte_86BFE20 → BG palette 15 (Gregar 0x86BDAEC / 0x86BDD6C), style 4 open map byte_86C0400 (Gregar 0x86BE34C, spritePtrArr8045CEC); mugshot 0x37 = mugshotMegaMan (mugshotSpritePtrs 0x8032598; 0x84F1B3C / Gregar 0x84ED738) |
| STATUS fonts (0.67.1) | sub_8127578 / sub_8127580 → renderTextGfx 0x8045F8C | BUSTER lines dword_86B7AE0 (Gregar 0x86B5A2C), FOLDER / PROGRM dword_86A5D60 (0x86A3CAC): 8×16 per code, BG palette 7; chatbox sub_3006F8C: byte_86ACD60 (0x86AACAC), 0x60 bytes a glyph (12 rows × 16 px), advance byte_8043CA4 (Gregar 0x8043C74); ink = chatbox palette entry 2 (colour offsets dword_3006B84 not modelled) |


## 0.105.0 — the "second palette slot"
OAM entries are 5 bytes: tile, x, y, size | hflip 0x40 | vflip 0x80, shape | palette offset << 4. The palette block of a frame holds consecutive 16-colour palettes; a piece draws with palette (sprite palette + offset). sprite 0x0C/0x1B: Reflect pieces +1, Shield +8 (12 palettes); 0x0C/0x20 bubble +1…+10; MegaMan (warp sequences 3 / 4) +1 = his pale palette. 58 registry sprites use non-zero offsets. Verified by decoding (Reflect / Shield / bubble complete, MegaMan's warp pale) — rom-verified.


## 0.109.0 — MegaMan's forms
| Table | Source | Contents |
|---|---|---|
| Element | byte_80108B8 (sub_801086C) | by TF: 1 fire, 2 elec, 5 fire, 6 aqua, 7 wood (Beast Crosses the same) |
| Secondary weakness | byte_80108D1 | 3 break 0x10, 4 wind 0x20, 8 sword 0x80, 9 / 10 cursor 0x40 (Beast Crosses the same) |
| Buster bonus | byte_80126A4 (sub_801265A) | +1 for 1 and 0xD |
| Abilities | off_800FFE0 × 6 (sub_800FEEC) | A power attack, B button, B power attack, B+Left, Beast A: e.g. HeatCross B 6; ElecCross A 0xD, B 0xB; DustCross B button 0x2B, B 0x28, B+Left 0x2A; Beasts A 5 (Slash 0x11, Ground 0x18), B button 4 (Gregar side) / 3 (Falzar side) |
| Charge shot inits | off_80117D4 | 6 Heat: fam 0x27 sub 1 params 0x23C, 30 + 20n, fire; 0xB Elec: 0x3E params 0x10F00, 40 + 20n, elec; 0xC Spout: 0x25 sub 2 params 0xD, 20 + 10n, aqua; 0xF Tengu: 0x3F sub 1, 40 + 20n, wind; 0x12 Slash: 0x41 sub 0x10, 60 + 20n, sword; 0x14 Erase: 0x45, 40 + 20n; 0x16 Tomahawk: 0x4A, 40 + 20n; 0x19 Ground: 0x4D params 0x1800, 10 + 10n, break; 0x27 Charge: 0x56, 30 + 20n, fire; 0x28 Dust: 0x57, 50 + 10n, break (n = min(5, sub_801265A)) |
| Charge times | powerAttackChargeTimes_8020404 | per B power attack × Charge 0–4 (e.g. 6: 70 60 50 45 40; 0xC: 60 50 40 30 20) |
| Hold-to-charge | sub_8013236 | by form and chip icon / flags (Elec: icon none with flag 2; Slash: sword icon or chips 0x4C–0x4F; Tomahawk: wood; Spout: aqua; …) — to be decoded in full |
| Sprite | sub_800FC9E, byte_800FCBC | category 0: Crosses index 0 (MegaMan, plus attachments sub_8011268 / sub_80C44A8), Beasts 1–0xC |

| HeatCross shot | family 0x27 (sub_80ECD44) | sub 1 only picks arm entry 0x1E; burner t3 0x4 params 60 / 2 / 0 (life, spread, no crack); Unk_0c frames, then 5 past 0 |
| ElecCross shot | family 0x3E (dollThunderAttack) | t3 0x82 reads Param1 / Param2 only; params[2] = 1 unused |
| SpoutCross shot | family 0x25 (bubbleShotAttack sub_80ECBCC) | t3 0x12, record 13 of byte_80C68D4: region 2, hit modifier 3, effect 0x1F, sound 0x11D; Z byte dword_80ECC5C[2] = 0; 0x14 past 0 after |
| TenguCross shot | family 0x3F (sub_80EE1AC) | sub 1 only picks arm entry 0x33; region 0x1205FF04 at counter 0xC |
| SlashCross shot (next) | family 0x41 (sub_80EE34A / sub_80EE406), t3 0x96 record 0x10 of byte_80D7F4C | region 4, sprite 0x10/0x3B, X speed 8 px, Param4 1 (gone at the next panel centre), spawned 4 frames in (0x15 → 0x11) |
| EraseCross shot (next) | family 0x45 (sub_80EE7EC), t3 0x9D eraseBeamObject | sprite 0x10/0x4C; after its first animation, sub_80D69E2 regions on up to 5 panels ahead; Timer 0x46; attack 0x46 frames |
| SlashCross shot (done 0.111.0) | as above | region 4 wave, 1 hit, lock 0x15 + 1 |
| EraseCross shot (done 0.111.0) | t3 0x9D → t3 0x8B (byte_80D6914 record 1: type 0xB, hit modifier 3) | regions from 3 frames (sprite 0x10/0x4C animation 0 = 3 + 3) to 0x46; each cleared after its hit |
| TomahawkCross shot (done 0.111.0) | family 0x4A sub_80EEC90 / sub_80EECCC | animation 0x12 for 15 frames, 0x13; at 0x15 → 0xC (9 frames) object_spawnCollisionRegion(element 4, 0x705FF11, 1 frame) + effect 0x33; 5 frames after |
| ChargeCross shot (next) | family 0x56 sub_80EFA74 / sub_80EFB0C | animation 0x14 for 9 frames; X speed 0xC0000 for 0x780000 ÷ speed + 1 = 11 frames, Y +1, invulnerable 0xFFFF, body hit t3 0xAF (sub_80DB666); on a hit the speed halves; stops on a hole or the edge; back to his panel, 8 frames |
| DustCross shot (next) | family 0x57 sub_80EFC38 | animation 0xE; at frame 1 t3 0xB0 (sub_80DB800) on the panel ahead; 5 frames, then 0x1E |
| GroundCross shot (next) | family 0x4D sub_80EF004 … | animation 0x16, 0x1E frames; leap (battle_beastJumpLockOn_8026554) to the nearest enemy in his row (else the closest panel of their area); drill sub_80D2B8E for params[1] + 10 frames; back |
| ChargeCross shot (done 0.112.0) | family 0x56 | see above; t3 0xAF Param2 1 re-arms on each new panel |
| DustCross shot (done 0.112.0) | t3 0xB0 (sub_80DB6D4 … sub_80DB890) | DustMan sprite 8/0xA animation 0x19; X speed 0x60000 to the first panel holding an enemy (byte_80DB888 flags) or game column 6; then animation 0x1A, Timer 0x1E, region 0x15050A01 for 3 at 0x19, crack + shake (2, 0x14) |
| GroundCross shot (done 0.112.0) | family 0x4D, t3 0x71 (sub_80D2AB4 / sub_80D2B2C) | leap 0x1E; 0xA frames; drill: Timer 0xC re-arms, Timer2 = Param2 0x18 (hits at 0, 12, 24; a second object with Param1 1, collision type 0x4A, rides along); 0xA; back 3 |
| Beast Out parts | app-made (owner, 28 Nov 2026) | GregarBeast (TF 0xB), FalzarBeast (TF 0xC); Beast Cross TF = Cross TF + 0xC |
| B+Left with a form | sub_800FEEC (form byte 4 → BLeftAbility), sub_8011790 | most forms 0xFF (none); Tengu 0x10 → sub_8011CA8: family 0x1C sub 0x14, Unk_05 0x28 → sub_80CD4AC: t3 0x49 gusts at game column 6, rows 1–3, mode 1; Dust 0x2A → family 0x58 (vacuum, 9 + 0xB frames; BattleState +0xA0 field objects flagged for absorbing, sub_800F8B0) |
| Hold-to-charge chips | sub_801336C, sub_8013236, sub_800FB60 area, useChipRelated_80127C0, sub_8012C7C | per form: Elec icon none, Slash sword / 0x4C–0x4F, Tomahawk wood, Spout aqua, Ground break, Charge fire, Beasts icon none (no flag check); chip flags 2 set, 1 clear; A power attack 0xD / 0x1F / 0x20 / 0x29 / 5 → the chip with the charged flag (Elec: damage + 0x4000, Slash: + 40 when not a wave); 0x18 → sub_8012CB2 (3 rocks, 30 + 20n); 0x11 → sub_8011CB4 (sword wave family 0x41) |
| DustCross B button | sub_8011F8C | with stored junk (AIData +0x0D count, list +0x6C): 200 damage, family 0x11 sub 2, else the normal charge shot |
| GroundCross rocks (done 0.114.0) | sub_8012CB2, sub_8012D24 / sub_8012D70 / sub_8012DB8, t3 0x1D | enemies by name range 0–0xBA then 0x100–0x1C3, first three panels, repeats → sub_8015C94 random panel (0x20 required, 0x80 excluded); Z 0x68, +0x2000 a frame; region from Z < 0x1E (frame 35) to landing (42); damage sub_8012642(30, 20) |
| DustCross vacuum (done 0.114.0) | family 0x58 sub_80EFCD8, sub_80EFD74, t4 flying junk sub_80E991C | 9 past 0, flag field objects (BattleState +0xA0, 8 slots, not NameID 0xDA, collision flags 0x348000 skipped), 0xB more; junk reaches MegaMan after its Timer and is stored (AIData +0x0D count ≤ 8, list +0x6C) — flight time per object not traced |
| DustCross junk shot (done 0.114.0) | sub_8011F8C → family 0x11 sub 2 (sub_80EB450) → t3 0xB record 6 | 200 damage, type 6, element 0x10, 10 px a frame |
| Charged chips (done 0.115.0) | sub_8012A38 (0x8000 when flags 2: synchro / angry first, then sub_8012AFA Tomahawk wood element, sub_8012B4E Spout aqua element, sub_8012BA2 Navi 0xB swords, sub_8012ABC Beast Over icon none), sub_8012C7C (Elec 2 / 0xE: + 0x4000; Slash 3 / 0xF: + 0x28), sub_8019F44 (0x8000 → damage × 2, 0x4000 → status 0x10, hit modifier 1) | ChargeCross 0x29: Unk_04 only, read by VarSwrd / NeoVari alone |
| Beast buster (done 0.116.0) | sub_8013140 area (B button held for 3 / 4 / 0x2C), sub_8011AF2 (→ 0x1E), sub_8011B4A (→ 0x1D), sub_8011FCE | 0x1D sub_80EC490: animation 0xE, sub_800FAAC at counter 1, restart after counter > 4 while held (6 frames); 0x1E sub_80EC5EC: sub_80EC710 shots t3 0xB (record off_80EC780 by form), three when AttackVars +0x0E is 1 or 2 (cycles 0–2), Unk_12 2 → 9 frames; damage min(5, sub_801265A) |
| Beast claw (done 0.116.0) | sub_800FB60 (icon 0xA → BeastOut A, +0x14 cleared), sub_8011E1C, family 0x52 sub_80EF550 / sub_80EF608 | regions byte_80EF5FC (0x0405FF02, 0x0405FF04), durations byte_80EF604 (1, 3), effects byte_80EF606 (0x3A, 0x39), 3 + 12 frames each, Unk_12 = 2 |
| Beast Cross A attacks (next) | off_80117D4 7 / 8 / 9 / 0xA / 0x15 / 0x17 / 0x1A–0x1D | Heat 0x35 50 + 30n fire; Spout 0x3A 10 + 10n aqua; Elec 0x3C 40 + 30n elec; Tengu 0x3D 30 + 20n wind (params 0x2D3D00); Erase 0x46 70 + 30n cursor; Ground 0x1A 90 + 20n break; Slash 0x4C 50 + 30n sword; Tomahawk 0x4E 50 + 20n wood; Charge 0x4F 70 + 30n fire; Dust 0x50 80 + 20n break |
| Beast Cross A attacks (done 0.117.0) | byte_8020354 byte 5 (BeastA) → off_80117D4; eligibility sub_8013236 (form 0xB–0x16, icon 0xA, no flag check); charge time powerAttackChargeTimes_8020404 by APwrAtk (5 → 20, 0x11 / 0x18 → 60) | 0x35 / 0x3C t3 0x61 on byte_80199B6 (Param 0x45A00 / 0x95A01; Param1 1: status 0x12, crack); 0x3A t3 0x76 (0xC3C); 0x3D t3 0x81 (0x2D3D00, byte_80D56D0 / E8 / 700); 0x46 sub_80ED040 + byte_80EE904, t3 0xA1 (4-frame fall, 0xB050001); 0x1A t3 0xAF ×2 (Param1 0 / 1, 0x3A px), velocity +1 for 11 frames; 0x4C battle_beastJumpLockOn_8026554 (modes 2 / 0xB, byte_8026753, byte_80267A6, byte_8026735, sub_800E680), region 0x705FF01; 0x4E t3 0x32 Param1 4 (byte_80CA26C[4]: 8 px, 4.8 px; turn at 0x64 px), grass sub_80CA510; 0x4F t3 0xC4 (12 px); 0x50 sub_80EF3F4 (region 0xF at +2, occupied 0x0C000000 first, shuffles), t3 0xC5 (10 frames, crack) |
| Beast lock-on target (next) | AIData +0x40 → object +0x12 / +0x13 | the object it points at is not traced; SlashBeast uses the nearest enemy |
| Beast lock-on (done 0.118.0) | t4 0xF sub_80E1566 / sub_80E1670 (cursor; AIData +0x40 → its PanelX/Y), RunAIAttack → sub_80EAD9C when AttackVars +0x1D (ChipData byte 0xF in TF 0xB–0x18, sub_800FBA0 area; family 0x52 / 0x41-in-TF-0xF set 1) | phases sub_80EADDC (Unk_05 = 12), sub_80EAE28 (3 frames, mode = ChipData byte 0x17 / 0xC for 0x52 / byte_80EB028 for 0x41), sub_80EAF36 (chain sub_800FC7C or return); modes jt_8026584 with lists 0x8026730–0x80267DD, sub_8026450 / sub_80264A8 (+ sub_8026510 clear row) / sub_80265D0 (base steps byte_8026735) / sub_80265FE (middle row) / sub_800E680 (0x10 and not 0x07800000) |
| Lock-on off (done 0.119.0) | sub_80EAE28 | object flags 0xA000 = Blind (0x2000) | Confused (0x8000), not in TF 0x17 / 0x18 → mode 0 |
| Form look (done 0.119.0) | sub_800FC9E (sprite byte_800FCBC), sub_801002C (palette byte_80203EA), sub_8011268 → t1 0x56 (byte_80C4320 sprite, off_80C42D4 layer by animation, Param2 1 = own palette 0) / t1 0x57 (sprite 0x0C/0x0A, palette ExtraVars+4 = 0, 2, 4, 6, 8, 0xA) | registry beastform1–12, crossatt*, falzarwing, tables.crossLayers; palette 4 / 0xC when stat 0xE is 0xFF not modelled |
