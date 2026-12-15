# Human World places (generated 2026-12-15)

Generated from `documentation/story/locations.json` (`tools/build_locations.mjs`). Each place has one logical ID; the chosen map is the largest version that has its own doors (walkable floor points; within 2% the newer game). The school is taken whole from one game. Doors are wired to the chosen versions of the places they lead to, arriving at the destination game's own door spot.

| Place | ID | Chosen | BN1 | BN2 | BN3 | BN4 | BN5 | BN6 | Doors |
|---|---|---|---|---|---|---|---|---|---|
| ACDC Town | `acdc.town` | bn3/human/0/0 | 7707 | 7707 | 7707 ✓ | 3327 | 3327 | 3329 (no doors) | school_yard, lan_house, mayl_house, dex_house, yai_grounds, station, higsby_shop |
| Lan's house | `acdc.lan_house` | bn3/human/0/2 | 1153 | 1157 | 1157 ✓ | 905 | 905 |  | lan_room, town |
| Lan's room | `acdc.lan_room` | bn3/human/0/3 | 577 | 577 | 578 ✓ | 454 | 454 |  | lan_house |
| Mayl's house | `acdc.mayl_house` | bn1/human/1/5 | 1497 ✓ | 1431 | 1383 |  |  |  | town, mayl_room |
| Mayl's room | `acdc.mayl_room` | bn3/human/0/5 | 678 | 678 | 711 ✓ | 575 | 575 |  | mayl_house |
| Dex's house | `acdc.dex_house` | bn3/human/0/6 | 672 | 676 | 674 ✓ | 539 | 535 |  | town |
| Yai's grounds | `acdc.yai_grounds` | bn2/human/0/10 |  | 1707 ✓ |  |  |  |  | town, yai_room, yai_room2 |
| Yai's house | `acdc.yai_room` | bn3/human/0/7 | 836 | 836 | 1053 ✓ | 802 | 790 |  | yai_grounds |
| Yai's second room | `acdc.yai_room2` | bn2/human/0/8 |  | 563 ✓ |  |  |  |  | yai_grounds |
| Higsby's shop | `acdc.higsby_shop` | bn5/human/0/6 | 971 |  | 982 | 853 | 1230 ✓ |  | town, higsby_back |
| Higsby's back room | `acdc.higsby_back` | bn5/human/0/7 |  |  |  |  | 1480 ✓ |  | higsby_shop |
| ACDC Station | `acdc.station` | bn3/human/0/1 | 2384 | 2680 | 2978 ✓ |  |  |  | town |
| ACDC Elementary schoolyard | `acdc.school_yard` | bn1/human/1/1 | 2651 ✓ |  |  |  |  |  | town, school.entrance |
| ACDC Elementary entrance | `acdc.school.entrance` | bn1/human/0/11 | 709 ✓ |  | 989 |  |  |  | school_yard, school.hall_1f, school.corridor |
| ACDC Elementary hallway (entrance floor) | `acdc.school.hall_1f` | bn1/human/0/9 | 2705 ✓ |  | 2054 |  |  |  | school.class_c, school.class_c, school.class_d, school.class_d, school.hall_2f, school.room_music, school.room_music, school.nurse, school.entrance |
| ACDC Elementary hallway (upper floor) | `acdc.school.hall_2f` | bn1/human/0/3 | 2593 ✓ |  |  |  |  |  | school.class_a, school.class_a, school.class_b, school.class_b, school.hall_1f, school.room_large |
| Classroom A | `acdc.school.class_a` | bn1/human/0/0 | 1216 ✓ |  | 1218 |  |  |  | school.hall_2f, school.hall_2f |
| Classroom B | `acdc.school.class_b` | bn1/human/0/1 | 1216 ✓ |  | 1218 |  |  |  | school.hall_2f, school.hall_2f |
| Classroom C | `acdc.school.class_c` | bn1/human/0/5 | 1216 ✓ |  |  |  |  |  | school.hall_1f, school.hall_1f |
| Classroom D | `acdc.school.class_d` | bn1/human/0/6 | 1216 ✓ |  |  |  |  |  | school.hall_1f, school.hall_1f |
| School room (large) | `acdc.school.room_large` | bn1/human/0/2 | 2022 ✓ |  |  |  |  |  | school.hall_2f |
| School room | `acdc.school.room_music` | bn1/human/0/7 | 1278 ✓ |  |  |  |  |  | school.hall_1f, school.hall_1f |
| Nurse's office | `acdc.school.nurse` | bn1/human/0/8 | 563 ✓ |  |  |  |  |  | school.hall_1f |
| School corridor | `acdc.school.corridor` | bn1/human/0/14 | 1109 ✓ |  | 1103 |  |  |  | school.entrance, school.storeroom, school.computer_room |
| School storeroom | `acdc.school.storeroom` | bn1/human/0/12 | 874 ✓ |  |  |  |  |  | school.corridor |
| Computer room | `acdc.school.computer_room` | bn1/human/0/13 | 1660 ✓ |  | 1688 |  |  |  | school.corridor |
| School office | `acdc.school.office` | not used |  |  | 1143 |  |  |  |  |
| Central Town | `central.town` | bn6/human/1/0 |  |  |  |  |  | 3019 ✓ | central:lan_house |
| Lan's house (Central Town) | `central.lan_house` | bn6/human/1/1 |  |  |  |  |  | 950 ✓ | central:town, central:bathroom, central:lan_room |
| Lan's room (Central Town) | `central.lan_room` | bn6/human/1/2 |  |  |  |  |  | 457 ✓ | central:lan_house |
| Bathroom (Central Town) | `central.bathroom` | bn6/human/1/3 |  |  |  |  |  | 163 ✓ | central:lan_house |

Numbers are walkable floor points (8-unit grid). ✓ = chosen. "no doors": the game reaches that map only by script, so it can't be wired.

## Not in the registry yet

Every other human map of BN1–BN6 is catalogued (`documentation/story/<game>-human-maps.json`) and can be used directly with `map`. Places that appear in more than one game and still need matching before they join the registry: SciLab (BN1–3, BN5), the metro stations of other towns (BN1–3), Den Town / Government areas (BN1–2), BN4 / BN5 town districts and their counterparts. BN6's towns (Central, Academy, Seaside, Green, Sky, Expo) appear in BN6 only; Central Town is registered (town, Lan's house, room, bathroom).
