# Real-world descriptions in BN1–6 (F56, 20 Dec 2026)

What each game says when Lan presses A at a map's inspect point (coordinate trigger 0xF0 + n). Found by reading each
ROM's code; values read from the ROMs; nothing copied into the repo (registry offsets only).

## How every game does it
All ten ROMs share one routine shape (BN6: `HandleCoordinateInteractionCutscene`, bn6f 0x8034F22):
1. `CoordInteractionValue − 0xF0` → n (0–15); skipped if event flag base + n is set.
2. Group < 0x80 → the real-world table, else the Internet table (group − 0x80): `table[group][map]` → 16 bytes, byte n is
   the text index (0xFF = nothing).
3. The text runs from the map's own text archive (BN6 `chatbox_selectCompTextByMap_8040794`): `archives[world][group][map]`.

| ROM | Handler | Real-world index table | Internet index table | Real-world archives | Archive form |
|---|---|---|---|---|---|
| BN1 | 0x801875C | 0x8018508 | 0x8018520 | 0x8014D0C (selector 0x8013574) | uncompressed |
| BN2 | 0x8023F62 | 0x8023AA8 | 0x8023BC8 | 0x802282C (selector 0x8020AE8) | LZ77 |
| BN3 Blue | 0x802A08E | 0x8029B58 | 0x8029C80 | 0x80287D8 (selector 0x80265E4; progress overrides 0x8026648) | LZ77 |
| BN3 White | 0x802A0A6 | 0x8029B70 | 0x8029C98 | 0x80287F0 | LZ77 |
| BN4 Red Sun | 0x802A298 | 0x8029C7C | 0x8029D6C | 0x80523F8 | LZ77 |
| BN4 Blue Moon | 0x802A29C | 0x8029C80 | 0x8029D70 | 0x8052404 | LZ77 |
| BN5 Team ProtoMan | 0x803543C | 0x8034E70 | 0x8034F60 | 0x8043C40 | LZ77 |
| BN5 Team Colonel | 0x8035440 | 0x8034E74 | 0x8034F64 | 0x8043C48 | LZ77 |
| BN6 Falzar | 0x8034F22 | 0x803461C | 0x8034728 | 0x804448C | LZ77 |
| BN6 Gregar | 0x8034F22 | 0x803461C | 0x8034728 | 0x804445C | LZ77 |

Each archive starts with one u16 offset per text (BN5 / BN6 after a 4-byte header). BN4–6 text is the format the app
already reads for Net signs (src/rom/npctext.mjs). BN1–3 use their own character codes and commands (src/rom/inspect.mjs):

- BN1: space 0, digits 1–10, A–Z 0x5F–0x78, a–z 0x79–0x92; E5 xx punctuation (16 . · 14 , · 0A ' · 03 " · 00 ! · 02 ?;
  17 unidentified); E8 new line; EB wait; E9 + 2 bytes new page; E7 end; F2 00 starts the text; F4 (6 bytes) flag checks.
- BN2: space 0, digits 1–10, a–z 0x0B–0x24, A–Z 0x25–0x3E; 50 . · 53 ' · 41 - · 4A ! · 45 ? · 4E ,; E8 / EB / E9 / E7 as BN3; F1 00 starts.
- BN3: space 0, digits 1–10, A–Z 0x0B–0x24, a–z 0x25–0x3E; 4D . · 50 ' · 3F - · 47 ! · 48 ? · 4B , · 4C … · 51 ";
  E8 new line; EB wait; E9 new page; E7 end; F1 00 starts the text; F3 (6 bytes) flag / progress checks.

## In the app
`registry overworld.sources.<id>.human.inspect` holds the two real-world tables; `src/rom/inspect.mjs` reads them
read-only. Story Mode checks a spot in this order: the campaign's own interaction → the game's description → the area's
fallback line. Flag / progress checks take their "not set" way (the first version); texts that hand something over
("Lan got a BattleChip …") are left out; nothing runs, is given or set.

## Coverage (every real-world map of every ROM)
| ROM | maps | inspect points | decoded | unresolved |
|---|---|---|---|---|
| BN1 | 32 | 144 | 139 | 5 |
| BN2 | 71 | 343 | 313 | 30 |
| BN3 Blue / White | 54 | 389 | 370 | 19 |
| BN4 Red Sun / Blue Moon | 34 | 229 | 219 | 10 |
| BN5 TP / TC | 41 | 291 | 276 | 15 |
| BN6 Falzar / Gregar | 38 | 298 | 285 | 13 |

Unresolved points are texts made only of commands (progress choices, cutscenes, item gifts); they keep the fallback.
Lists: BN1 0/2#13 1/0#7 1/3#0 5/1#7 5/5#0; BN3 0/3#3 1/1#2 1/4#5 3/1#8 3/1#9 3/6#6 3/7#3 3/8#0 …; BN2 0/3#3 0/8#2 0/8#4 …
(tools run: /tmp coverage script over each ROM, 20 Dec 2026).

Story areas (pet.main 0.2.7): Lan's house BN3 0/2 9 texts (oven 0xDF, ingredients cabinet 0xDE, utensils 0xE0 …), Lan's
room BN3 0/3 4 (+1 progress-only), ACDC Town BN3 0/0 9, classroom BN1 0/0 13, computer room BN1 0/13 10, schoolyard
BN1 1/1 3, upper hall 1, corridor 1; the hallway (BN1 0/9) and entrance (0/11) have none in the game.
