# Things for Billy to check on the phone

Open items where the app follows my best reading of the ROM but I couldn't confirm it by eye. Tell me "looks right" or
"looks wrong" and I'll close or fix each one.

## Open

1. **MagnetMan — missile target (0.285.0).** The game clears the missile's target before firing, so I aim it at the nearest
   enemy ahead. If his missile in your game goes somewhere else (e.g. always straight, or at a different enemy), tell me.
2. **ToadMan — where he lands (0.286.0).** He vanishes and reappears just in front of the first enemy ahead, top row
   first. If in your game he picks a different enemy or panel, tell me.
3. **NapalmMan — machine gun (0.286.0).** Holding B fires a 5-damage shot every 9 frames that hits the first enemy in his
   row immediately; the game's bullet flies, which isn't drawn yet. Tell me if the rate feels off.
4. **KnightMan — RoyalWreck (0.286.0).** He uses KnightSoul's swinging ball. Tell me if his ball path looks different.

## Closed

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
