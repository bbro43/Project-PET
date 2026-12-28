# Map animations of Roll, GutsMan, Glyde, NumberMan and SharkMan, 28 Dec 2026

Every sequence of every map sprite of these Navis, in the ten ROMs. BN3 White, BN4 Blue Moon, BN5 Colonel and BN6 Gregar hold the same bytes as the version named.
`npc n` is the index in the game's character list; BN1 has one flat list. This replaces the "no walk" of 2026-12-28-story-readiness.md for Roll: that audit covered BN3–BN6 only.

| Navi | Walk / run | Hurt | Kneel | Collapsed | Other |
|---|---|---|---|---|---|
| Roll | **BN1 sprite 57**: walk seq 9 front right, 10 front left (6 × 6 ticks); run 14 back right, 15 back left (6 × 4). **BN2 npc 69**: walk 9, 10 | BN1 13; BN2 14; BN4 npc 65 seq 8 | BN1 18 front left, 12 back left | BN2 15; BN4 9 (deleted) | ready BN5 npc 49 seq 45–46, BN6 npc 56 seq 41; BN4 12 running pose (1 frame) |
| GutsMan | none | BN2 npc 76 seq 14 | BN2 16 (fists down) | BN2 15; BN4 npc 66 seq 12 | BN5 npc 50 seq 45–46, BN6 npc 57 seq 41, BN4 17; BN1 sprite 93 seq 13 slam |
| Glyde | none | BN2 npc 68 seq 16 | none | BN2 17; BN4 npc 67 seq 12 | BN2 14 hovering, 13 gliding; BN1 sprite 56 seq 12–13; BN5 npc 51 seq 45, BN6 npc 58 seq 41 |
| NumberMan | none | none | none | none | BN3 npc 71 (dome blinks), BN4 npc 80; standing only |
| SharkMan | no map sprite found | – | – | – | battle only: BN1 sprite 89 (0x59) |

Roll's sequences 8 and 11 (away from the camera, BN1) loop one standing frame six times, and no game has her walking straight up, down, left or right.
A shark that does swim on a map: BN6 npc 143, seq 0–3 four diagonals, 9 surfacing. It isn't SharkMan.
Nothing here is wired into the app yet; which art to use is the owner's choice.
