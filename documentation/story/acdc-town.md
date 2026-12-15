# ACDC Town in the imported ROMs (Checkpoint D1 check, 15 Dec 2026)

The campaign starts in ACDC Town. This lists what the BN6 ROMs give for it (numbers from bn6-human-maps.json; checked
by decoding both maps from the Falzar ROM; Gregar matches) and what is missing.

## What BN6 has

| Map | Ref | Size | Song | Exits | Inspect points | Jack-in points |
|---|---|---|---|---|---|---|
| ACDC Town (outdoors) | `rom:bn6/human/0/0` | 1056×576 | 36 | 1 (trigger 1 at −44, −108; its warp record points back to this map at 0, 0 — the game moves Lan by script) | 5: 0xF3, 0xF4, 0xF5, 0xF7, 0xF8 | 0x40 (−168, −44) → record 23 = Net 0x88/1; 0x41 (96, 64) → record 41 = Net 0x8D/14 |
| ACDC Elementary classroom | `rom:bn6/human/0/1` | 544×416 | 5 | none | none | none |

The outdoor map shows the houses, the shop, the park and the school building as one tile map; the classroom has its desks
and blackboard. BN6 has no other ACDC maps: there are no house interiors (no Lan's house or room in ACDC Town) and no
school entrance or hallway.

## Missing pieces for an ACDC Town start

1. **Lan's ACDC house and room**: not in BN6. They exist in BN4 and BN5, whose human (real-world) maps aren't decoded
   yet (deferred by the owner). The area record already names its source game, so BN5 / BN4 maps can be added later
   without changing packages that use BN6 maps.
2. **School connection**: BN6's only door trigger in ACDC Town has no usable warp, and the classroom has no triggers at
   all. A town → classroom exit can be authored (exit 1 with an explicit spawn), but leaving the classroom needs a way
   out the engine doesn't have for human maps yet (an authored trigger area or a "leave" interaction).
3. **Decorations**: the tile map draws everything that is part of the map. Map objects (the human maps' own spawned
   objects) are not decoded for groups below 0x80 yet, so anything the game adds as an object is missing.
4. **Inspection text**: the five inspect points are found, but the ROM's own lines for them aren't read; packages supply
   their own text.
5. **Return route**: Lan can return from the Net to an ACDC device's `returnSpawn`; within the town, the missing
   house / school maps limit routes to the outdoor map.

## Options (for the owner)

- A: Decode BN5's (or BN4's) human maps for ACDC Town (house, room, school) — the full ACDC start.
- B: Start Chapter 0 in BN6's ACDC outdoor map and classroom only, adding authored trigger areas for human maps
  (a small engine feature) so the classroom has a way out.
- C: Keep Central Town for engine pilots until A is done.
