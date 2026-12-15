# ACDC Town (Human World, 15 Dec 2026)

Owner rule: a place seen in several games uses its largest, most complete compatible version (as the merged Cyberspace
does). ACDC Town appears in all six games: BN1–3's layout is 1632×896 (7707 walkable floor points), BN4–6's 1056×576
(3327); BN6's has no doors of its own (the game moves Lan by script). The three BN1–3 towns are the same size and layout
(the same door positions); BN3's is used (the newer game on a tie).

The place registry (`documentation/story/LOCATIONS.md`, `locations.json`) picks every building the same way and wires
the doors across games:

| Place | From | Why |
|---|---|---|
| Town, Lan's house, Lan's room, Mayl's room, Dex's house, Yai's house, station | BN3 | largest (or tied with BN1/BN2, newest) |
| Mayl's house (downstairs) | BN1 | 1497 vs BN2 1431, BN3 1383 |
| Yai's grounds, Yai's second room | BN2 | only BN2 has them; they sit between the town and Yai's house |
| Higsby's shop and back room | BN5 | 1230 + 1480 vs BN3 982, BN1 971, BN4 853 |
| ACDC Elementary: schoolyard and all 14 rooms | BN1 | the school as a whole: BN1 18377 vs BN3 9413 (its rooms don't match one for one, so it is taken whole) |

Every door was walked in the browser (120 crossings, both ways) and every arrival spot is floor-checked against the ROM.
Lan's PC in BN3's room is trigger 0x40 and jacks in. Inspect points and jack-in points of every place are listed in
`locations.json`; their text comes from the package.

Approved (owner, 15 Dec 2026): BN3 ACDC Town and the whole BN1 school; keep using the largest compatible version of
every place. Places Volume 1 doesn't use are consolidated later, not before the pilot.

Cleanup backlog (owner, 15 Dec 2026: may stay outstanding for the first Story Mode playtest):
- **Decorations**: map objects (spawned decor) of human maps aren't decoded for any game; the tile maps draw the rest.
- **The game's own inspect text** isn't read; packages supply it.
- **Young Lan**: BN1–3 have a fifth-grade Lan sprite; the app still draws BN6's school-age Lan as the stand-in (it matches
  the BN1–3 maps' scale).
- **Jack-in records** for BN1–5 PCs aren't traced; a package gives the Net arrival spot itself.
