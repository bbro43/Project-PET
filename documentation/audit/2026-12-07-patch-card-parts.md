# Patch Card parts in the Navi Customizer (0.318.0)

Owner plan, 7 Dec 2026 (project doc claude/PET_NaviCust_PatchCard_Plan.md). BN4 / BN5 e-Reader Patch Card effects become
app-made Navi Customizer entries: src/battle/navicust.mjs `PATCH_PARTS` (48 entries: 2 Plus Parts, 46 programs).

## Sources and confidence
- Effects: the cards as listed by the Rockman EXE Zone wiki (BN4 card list 001–132, BN5 effect kinds). The cards' own data
  is in the US ROMs (left in, menus locked out) but its table is **not traced yet** — effects are taken from the card
  list, not read from the ROM. Treat every effect below as *recalled*.
- Card data search (0.319.0): the US Red Sun / Blue Moon ROMs hold the Patch Card screen's text (slots 0A–0F with ON /
  OFF, "Custom set" / "Custom reset", RS 0x6E29xx) and the power-attack names the cards can set (RS: "PwrAtk ChargeS",
  "Heat / Aqua / Elec / Wood LV", "Invis", "Cube", "WaterGun", "Flower", "Custom"), but no card names or card list
  ("Supporter", "GutMG" and the like aren't in either ROM). So each card's effect most likely comes from the card's own
  dot-code data, read into a slot; the ROM keeps only the reader and the effect code. Checking the effects needs the
  cards' data, which isn't here.
- Sizes, shapes, colours, names, info lines: app-made. Sizes follow the games' compressed parts (UnderSht 1, Shield 3,
  SuprArmr 4, Reflect 5, AntiDmg 6, AirShoes 7, BustPack 8; HP+500 10). Shapes (0.319.0): one of four fill orders round the centre (block, plus, bar, zigzag), by list position, always one piece.
- Card bugs (HP bug, type 9, one level) on AtkDoubl, BstRflct, FstAura, AllGuard; they survive BugStop (TREZ, BN5: with
  BugStop only NaviCust bugs are fixed).

## Rules (app-made, owner)
- Attack level = 1 + Attack + buster-up, × 2 with AtkDoubl. Plain charge shot (Attack level) × 10 (BN4 0x800CC54, BN6
  0x8011A7E); plain buster shot = level, at most 10 (20 with AtkDoubl).
- Swaps go by chip family: level 1–4 the first chip, 5–9 the second, 10 the third. A charge swap rises from 10 at level 1 to
  full chip damage at 4, then later chips hit at full damage; a buster swap hits for chip damage × level ÷ 10.
  Families: Sword/WideSwrd/LongSwrd, Cannon/HiCannon/M-Cannon, MiniBomb/EnergBom/MegEnBom, Thunder/Thunder2/Thunder3,
  WideSht1–3, Spreadr1–3, HeatShot/Heat-V/HeatSide, Bubbler/Bub-V/BublSide, Guard1–3, CrakOut/DublCrak/TripCrak.
  GutMG: GutsSoul's 8-round gun, total rising to 40 at level 4. WaterGun: the panel ahead, 100 × level ÷ 10, aqua.
  BstRflct: B raises Reflect (B+Left Reflect's window).
- One of each group: B+Left (shared with Shield / Reflect / AntiDmg), buster add-on, charge add-on, charge swap, buster
  swap, panel trail, start barrier (FstBr100 / FstBr200 / FstBubl / FstAura).
- B+Left chip: once per custom turn. Charge add-ons work on the plain charge shot only (paralysis 150 frames = status
  0x12, break = secondary break, blind 480 = status 0x30). Buster add-ons change the hit enemy's panel or blind it.
- Panel trail: the panel MegaMan steps off becomes metal / holy / grass / ice / sea / lava (not a broken panel).
- AllGuard: the card's "guard body" can't be modelled (enemy breaking attacks aren't flagged), so hits do half damage,
  rounded up, with no flinch.
- Left out (owner): element bodies, the invincible start, and the rest of the plan's left-out list.

## Link / Liberation Navis and AtkDoubl (0.319.0, owner)
Their power attacks scale with the Attack level up to 5 as before; with AtkDoubl up to 10. BN6 Link Navis follow their
straight formula (base + step × level); BN5 Liberation Navis' 7 story steps keep climbing past the top step by their
average gain per level from 1 to 5 (app-made). NapalmMan's gun and ShadowMan's B+Left use the same steps; GyroMan's
bombs follow the doubled Attack level (at most 20).

- 0.324.0 (owner): panels a buster add-on or a trail changes go back to normal after 600 frames (PANELS.brokenRepair), app-made.
