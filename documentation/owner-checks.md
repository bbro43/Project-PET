# Things for Billy to check on the phone

Open items where the app follows my best reading of the ROM but I couldn't confirm it by eye. Tell me "looks right" or
"looks wrong" and I'll close or fix each one.

## Open

1. **BN4 MagBolt (0.325.0).** Now pulls enemies in its row up to the front of their area before the hit (from the code). Tell
   me if it looks off.
2. **BN4 SidBmbo (0.292.0).** The bamboo lance hits only its own panel (3 ahead). If it hits more panels in your game, tell me.
3. **BN4 AquaUp / GreenWd / Ligtnin (0.292.0).** Towers hit the moment they appear, a column every 10 frames. Tell me if they
   rise and hit noticeably later.
4. **BN4 Meteors1–3 (0.293.0).** Five meteors fall one after another on the nearest enemy in your row (or the nearest enemy
   panel in it). Tell me if in your game they land on different panels.
5. **BN4 Hole / DrkLine (0.294.0).** No hole is made under anyone standing on a panel (you or an enemy). If in your game
   DrkLine opens a hole under an enemy too, tell me.
6. **BN4 WhitWeb (0.294.0).** Webs last 2 seconds. Tell me if they vanish much sooner in your game.
7. **BN4 MetlGer (0.298.0).** The gear hits an enemy once each time it rolls onto it. If it keeps grinding an enemy it sits
   on in your game, tell me.
8. **BN4 PopUp (0.298.0).** It plays like Invisible for 8 seconds (the code is the same). If MegaMan pops up and attacks in
   your game, tell me what you see.
9. **BN4 MetalMan chip (0.303.0).** Right after using it, hold the chip button and tap the D-pad to move MetalMan before he
   punches. Tell me if that doesn't feel like the game.
10. **BN4 PitRng (0.308.0).** Three boomerangs loop the enemy area: bottom row first, then top, then bottom. Tell me if
   the order or rows differ in your game.
11. **Dark Chips (0.312.0).** They now come only from the two dark slots when Worried or Evil, cost karma and 1 max HP per
   battle, and each gives its bug from the game (0.313.0). Tell me if a bug feels off.
12. **Karma (0.310.0).** By the game's own rule, karma only climbs back to 500 (Neutral) by itself: above 500 needs an
   e-Reader Patch Card, so Good (1000) can't be reached here. Tell me if you want a way to raise it (app-made).
13. **Dark looks (0.310.0).** Set karma below 470 and check each Navi's Evil look: MegaMan, the Team Navis' DS colours,
   ProtoMan / TomahawkMan's BN5 sprites, the purple tint on BN6 Navis and on the net.
14. **ProtoMan on the net (0.310.0).** He now walks with BN5's net sprite in all eight directions.
15. **DarkNeo (0.311.0).** With Evil karma, DrkLine + BugChain + Bass forms DarkNeo. Watch Bass, the MegaMan copy's 9 shots
   and the dive; tell me if anything looks off against your game.
16. **Dark Soul (0.316.0).** Pool, blacklist and move choice now come from BN4's code: about 3 in 4 decisions use a chip,
   the rest are two Buster shots or a charged shot, with no fixed pause. Since 0.317.0 he also grabs back stolen panels,
   fixes broken / poison ones with PnlRetrn or Snctuary, and steps to a new panel before support or Navi chips. Watch a Dark Soul battle and tell me if it feels off.
19. **DrkCanon's flower (0.316.0).** After DrkCanon, a full charge makes one harmless burst on the panel in front of you
   (game code sets its damage to 0). The burst art is BN4 sprite 0x14/0x0E; tell me if it isn't the flower you remember.
17. **Worried (0.312.0).** You become Worried after taking lots of damage without dealing much; the emotion window shows
   BN4's Worried / Evil faces (0.313.0).
18. **BN4 Gigas (0.314.0).** RedSun, BlueMoon, BlakBarr, SignlRed. SignlRed's red phase stops BN4 virus chips; tell me if it
   should be the other light.
20. **Patch Card parts (0.318.0).** At the end of the Navi Customizer list. Try a few: a charge swap at different Attack
   levels, a B+Left chip, a panel trail, AtkDoubl. Tell me if any size or strength feels off.
21. **Dark Soul combos (0.321.0).** Chips used back to back from one panel (2 or more, hitting an enemy) are remembered;
   Dark Soul replays your best 8 from the right spot. Watch for it after a few battles.
22. **ToadMan pads (0.321.0).** AreaGrab now leaves a lily pad's panel, so ToadMan can't be stranded on your side.
23. **Auto Fill (0.323.0).** AUTO in the Navi Customizer. Tell me if its picks feel wrong for a Navi (for example, if
   you'd rather it favour Custom over HP) and I'll change the weights.
24. **Passive effects (0.325.0).** GutPnch knocks the enemy back a panel; DarkNeo leaves a dark hole where MegaMan stood; rocks
    and cubes show up in Survival / net battles. Tell me if any of these look wrong.

25. **Reward screen (0.332.0).** BN6's own RESULT window after net battles; Zenny, HP or both, each with its picture.
    Press A for the next reward / back to the net. The scoring code is now found (sub_800AC20) and matches the guide
    rules for virus battles; Navi battles may score one higher in the game. Tell me if a level looks off.
26. **Homepages for sale (0.332.0).** Now on the giant square dead ends where an area has them (19 of 28); the rest keep
    open-floor spots (BN5 Oran, BN4 ACDC / Town / Netopia / NetFrica have no such squares). Check the spots, prices
    (3,000 / 10,000 Z), the sign's login point, wallpaper and Rename (0.333.0), and that the sign is solid.
27. **Story computers (0.329.0).** 49 computers from the three games are now explorable; 19 have links on squares
    round the areas. BN5 / BN4 ones are unnamed — tell me names if you know them.
28. **Beast Over (0.336.0).** In a Beast or Beast Cross form, take a hit that would delete you: you stay at 1 HP and
    MegaMan goes Beast Over and fights on his own (Dark Soul's driver), costing karma and 1 max HP. Tell me if it should
    look or sound different (the game's own Beast Over cue isn't traced yet).
29. **BN4.5 Navis (0.341.0).** All 12 in the Navi list (AquaMan dropped: he is SpoutMan) (BN4.5 ROM needed). Each special is the attack its BN4 boss used,
    now at MegaMan's charge damage (0.341.0): Roll's bow, GutsMan's punch, WindMan's wind (no damage), FireMan's flames,
    ThunderMan's warp and beam, MetalMan's blade, JunkMan's press, WoodMan's spikes. StarMan,
    IceMan, PlantMan and Bass fire MegaMan's Charge Shot. Where BN4.5's AI picks a panel, ThunderMan uses BN4's rule and
    the others stay put. Tell me if any looks off (sprites facing the wrong way, a beam misplaced) or feels too strong.
30. **One damage scale (0.341.1).** Every playable Navi's charge does MegaMan's charge damage, 10 per Attack level;
    multi-hit charges split it among their hits; NumberMan's dice do 5–15 a pip. Check the charge glow on each Navi's
    chest and Bass's cloak too.
31. **Bass (0.342.0).** Now the boss Bass sprite with his cloak, facing right like everyone (0.343.1). His player poses are mapped to
    the boss's (buster = Shooting Buster's point, cannon = aim, slash = slash, throw = call). Tell me if a chip pose looks
    wrong.

## Closed

- **BN4 JunkMan chip — throw flight.** Answered from game code (0.305.0): the thrown-object code 0x80115A2 lifts each object
  to 64 px over 32 frames, holds it shaking for its delay, then flies it straight at 8 px a frame to the target. Now drawn so.

- **MagnetMan — missile target.** Answered from game code (0.287.0): his attack's init clears the target (0x800F9CE), so the
  missile's target pointer is empty and the turn check reads a junk panel far past the field. It never turns: the missile flies
  straight down his row. The app now does the same.
- **ToadMan — where he lands.** Answered from game code (0x80F1C20): columns from the one ahead of him outward, rows top first;
  the first enemy (not a rock or other object) whose panel behind it is floor with nothing on it. The app matched; rocks no
  longer count as targets, and his vanish / reappear puff (effect 0x5D) is now drawn.
- **NapalmMan — machine gun.** Answered from game code (0x80C6C5C): the bullet is unseen and moves one panel a frame from the
  panel ahead until it hits. The app now flies it the same way instead of hitting at once.
- **KnightMan — RoyalWreck.** Answered from game code: his attack and KnightSoul's both call the same ball spawner (0x80C768A,
  t3 0x17) with the same fixed settings, so the ball's path is identical.
- **Colonel — slash effect.** Answered from game code (0x80F8AA4): effect 0x48 at the target panel = sprite 0x10/0x1F
  animation 0, the same sheet as the CPU Colonel's slashes. Now drawn.
- **ProtoMan — special chip.** Owner, 5 Dec 2026: StepSwrd is fine. His special part keeps adding the regular StepSwrd chip.
- **ChargeMan — CrazyLocomotive blink.** Answered from game code: object_setInvulnerableTime sets only
  OBJECT_FLAGS_INVULNERABLE (0x8) and its timer; the blink is a separate flag, OBJECT_FLAGS_FLASHING (0x200, with
  FlashingInvisTimer, 0x801B318), which this attack never sets. So he doesn't blink — the app matches.
- **TenguMan — pale after FTornado.** Not his animation (animation 7 draws normally). It was the app's Full Synchro flash:
  ThrustTengu had landed a counter hit just before in that test. Working as intended.
- **GroundMan — hidden during DrillAttacker.** Answered from the ROM: his animation 0xF is a single blank 8×8 frame, so the
  game hides him while the drills (drawn from his own sprite, animations 0x15–0x18) are out. The app matches.
- **GroundMan — RC Brakr's nine rocks.** Watched in the browser with his row clear: he drives to the back, rocks fall on the
  enemies one after another (40 each at level 1) and crack their panels.
