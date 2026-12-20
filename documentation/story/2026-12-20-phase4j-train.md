# Phase 4J — the two-room subway (passenger car + control cab)

20 Dec 2026. Environment build for Volume 1 Chapter 3 ("Stop the Runaway Train!!"). This is **not** the chapter: no
script, no encounters (B07 / B08), no rewards, no progression and no mandatory event in the live campaign. Chapter 3 is
not complete because of this build.

## Baseline

| | |
|---|---|
| Branch / commit started from | `story-preview` = `main` = `abd7d136` (0.457.0, F56 inspect text) |
| App / assets | 0.457.0 / 429 (unchanged on this branch; bump at merge time so it can't collide with parallel Chapter 2 numbers) |
| Campaign | 0.2.7 is a private package (not in the repo, untouched) |
| Local edits | none (fresh clone); work on branch `phase4j-train` |
| Tests before | 872 pass, 0 fail, 30 skipped (ROM-only) |

## Scale (measured, BN6 ROM imported)

| Measure | Value | Source |
|---|---|---|
| Lan (BN6 overworld NPC 0, standing) | 32 px tall, 17 px wide, feet at (16, 27) of a 24 × 33 frame | decoded sprite, opaque rows |
| Walk / run per frame | 1 / 2 world units along a screen diagonal (OW_MOVE) | src/rom/overworld.mjs |
| A reach | NPC 24 units, point 8, height 8; spots r + 10 | src/story/human.mjs |
| School hallway doors (BN1 0/9) | 3 cells (24 units) wide, about 48 px tall, wall about 56 px | rendered beside Lan |
| BN6 Lan's house / room doors | 2–3 cells | trigger cells |
| Viewport | 240 × 160 (engine) | drawWorld |

From those: wall height 56 px, door height 44 px, seats 12 units high (Lan's knee), aisle 40 units (5 cells), car
72 × 216 units (9 × 27 cells, exactly 1 : 3), floor alone 288 px wide, so the car scrolls; the cab is the same 72-unit
width and 104 long, and fits one camera so both operators, both levers and the beacon are always on screen.

## How it runs in the existing engine

* `src/story/train.mjs` — `createTrainNet()` is a human "net" like `ow.humans.bn6`: `map(group, map)`, `warps()`,
  `objects()`, `song()`. Areas use `source: { game: 'train', group, map }` — group 0 = passenger car (map = car number;
  one geometry, only the number plate differs), group 1 = cab. `src/story/human.mjs` and `drawWorld` run it unchanged:
  same movement and wall sliding, NPC drawing and sorting, two-layer draw with `behindAt`, spots, exits by trigger,
  spawns. No second movement engine.
* `src/story/trainart.mjs` — the painter. Original pixel art, painted in world space with the engine's projection
  (every edge the same 2:1 staircase). Layer 0 = the room; layer 1 = the near benches' backs and the low rear frame, with
  per-pixel depth so a passenger behind a bench is drawn under it and one beside it is not. Moving parts are tagged
  regions repainted from the train state.
* `data/story/train/train.src.mjs` — editable source: palette, sizes, walk rectangles, thresholds, windows, doors, route
  strip, rails, plate, terminal, console, windshield, levers, gauges, beacon, the two operator marks, pixel stamps.
* `tools/build_train.mjs` — writes `data/story/train/built/` (layers, every state, debug views, `rooms.json` with the
  collision / interaction data and layer hashes). Deterministic; a test checks the hashes.
* Runtime hook (one line, `src/story/runtime.mjs`): each field frame in a human area, `net.tick?.(S, area)`. Also
  `content.slotNs` gives a development route its own save slots.

## Room instance IDs (test route)

| Area | Source | Notes |
|---|---|---|
| `dev.train.car1` | train 0/1 | rear exit locked (white-box answer), front gangway → car 2, side doors open only while boarding |
| `dev.train.car2` | train 0/2 | rear → car 1, front → cab, other passengers, plate "2" |
| `dev.train.cab` | train 1/0 | rear → car 2; terminal, two levers, beacon, windshield; marks Akira (76, 20), Lan (76, 52), facing 1 |

Spawns: `from_rear` (14, 36) facing inward (1), `from_front` (202, 36) facing inward (5) — off the thresholds, so held
directions carry Lan in and never bounce him back.

## Interface the chapter uses

A train area carries `train: { room: 'car' | 'cab', instance, flags }`. The campaign owns the flags (names per area;
defaults in `TRAIN_FLAGS`):

| Key | Default flag | State |
|---|---|---|
| boarding | `TRAIN_BOARDING` | stopped at a station, side doors open (the only time they open) |
| — | — | moving normally |
| alert | `TRAIN_ALERT` | missed stop: faster, a platform flashes past the windows, the route strip flashes the passed stop red, cab terminal red, beacon flashing |
| pilotFree | `PILOT_FREE` | emergency control (levers usable) |
| levers | `TRAIN_LEVERS` | both levers pulled (two grips, each animated with its own timing) |
| clearance | `TRAIN_CLEARANCE` | clearance run, `CLEARANCE_FRAMES` = 300: incoming light, bank, the other train passing (windshield and car windows), level, green signal |
| safe | `TRAIN_SAFE` | slows to a halt, green signal; scenery stops |

One scenery speed for the whole train, so the car windows and the windshield agree; nothing moves at rest. A load puts
every part straight into its state.

Event hook points (in the test route as `dev.train.ev.*`; the chapter supplies its own):

1. **First terminal inspection** — reveals the fault (insert), then goes straight to the link choice. No leaves the terminal usable.
2. **Link confirmation** — Yes.
3. **Return from the network** — sets `pilotFree`. The test route **simulates** it (a TEST ONLY / SIMULATED / NET RETURN notice, fade, flag); the chapter replaces it with its own `jackIn` and `afterReturn`. Nothing routes to an unrelated Net.
4. **Paired lever operation** — Akira walks to his mark after the return; a fresh A at Lan's lever walks Lan to his mark along screen diagonals if he isn't on it (never a teleport), sets `levers`, then `clearance`, waits 300, sets `safe`. No timed input.

## Open the test route on a phone

1. Open `https://raw.githack.com/bbro43/Project-PET/phase4j-train/index.html?dev=train` (a preview host for the branch;
   Pages and main are untouched). It is a different site from the installed app, so import the BN6 ROM there once.
2. `?dev=train` turns on the development switch, Story Mode and the train route. Tap JACK IN → slot → New Game.
3. Car 1's route map (over the side doors) has the TEST choices: Moving / At station / Missed stop / Reset test.

Desktop: serve the folder above the repo (`python3 -m http.server`) and open `/Project-PET/?dev=train`.

## Build and test

```
node tools/build_train.mjs            # data/story/train/built/
node --test tests/story-train.test.mjs
node --test tests/*.test.mjs
```

## Departures from the concept

* The rear end is a low cut-away with short gangway posts (a full rear wall would hide the room from the camera).
* Benches are slightly simplified; seated poses don't exist in BN6's sheets, so passengers stand.
* Akira is a temporary school NPC (BN6 NPC 0x14 with its own mugshot) until his model exists.
* MegaMan's simulated line has no portrait (BN6 mugshot 0x34 decodes blank in this session).
* The cab fits one screen by design; the passenger car scrolls.
