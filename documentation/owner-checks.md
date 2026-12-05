# Things for Billy to check on the phone

Open items where the app follows my best reading of the ROM but I couldn't confirm it by eye. Tell me "looks right" or
"looks wrong" and I'll close or fix each one.

## Open

1. **ChargeMan — CrazyLocomotive blink (0.276.0).** The game makes him invulnerable while he charges. In the app he doesn't
   blink during the run. If your game shows him blinking, I'll match it.
2. **TenguMan — pale after FTornado (0.280.0).** Right after FTornado he looks pale/washed out for a moment. Probably his own
   ROM animation 7, not confirmed.
3. **GroundMan — hidden during DrillAttacker (0.281.0).** He isn't visible while his three drills are out. Probably his own
   burrow animation (0xF) from the ROM, not confirmed.
4. **GroundMan — RC Brakr's nine rocks (0.281.0).** The rocks were checked by the unit tests only, not watched in the
   browser. Try it with his row clear of enemies.
## Closed

- **ProtoMan — special chip.** Owner, 5 Dec 2026: StepSwrd is fine. His special part keeps adding the regular StepSwrd chip.
