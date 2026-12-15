# Story Mode campaign packages: specification

**Status:** Draft for review (Checkpoint D1, 15 Dec 2026).
**Format:** `pet.story.package`, format version 1.
**Story engine API:** 1.0.0.

The app ships the engine. A campaign is a ZIP file the player imports, in the same way as ROMs and Navi Marks. The ZIP holds declarative JSON and, optionally, PNG pictures. It never holds code.

Implementation in this repo:
- `src/story/package.mjs`: the unzip safety checks, parser, validator, compiler and save migration.
- `src/story/catalog.mjs`: the engine names a package may use.
- `tools/pack_story.mjs`: the builder and checker.
- `tools/story_catalogue.mjs`: the ROM map numbers.
- `examples/story-demo/`: the demo source.
- `tests/story-package.test.mjs`: the tests.

Each feature below carries one of three marks:
- **[runs]**: implemented in engine 1.0.0 and tested.
- **[checked]**: validated on import, but the engine doesn't act on it yet.
- **[reserved]**: the schema is fixed here, and the engine and validator come in later checkpoints.

---

## 1. Roles and workflow

| Who | Does |
|---|---|
| ChatGPT | The campaign design documents: narrative, dialogue, objectives, event order, battle requirements and progression. See section 11 for what they should contain. |
| Claude | Turns those documents into package source, compiles and validates it, exports the ZIPs, and fixes problems found in playtesting. |
| Billy | Reviews, imports, playtests and reports. |

**Private campaign workspace.**
- The source lives outside the public repo, in a private folder in Claude's workspace (for example `campaigns/main/`).
- It has the package folders from section 3, plus `design/` (ChatGPT's documents, as received), `notes/` and `CHANGELOG.md`.
- `design/`, `notes/` and `private/` are never packed into the importable ZIP.

**At every campaign release, Billy receives two files.** Neither is committed to the public repository, cached by the service worker, or included in a deployment.
1. `<id>-<version>.zip`: the importable package. It is built by `tools/pack_story.mjs --rom <BN6 ROM>`, so the ROM checks run too.
2. `<id>-<version>-source.zip`: the complete editable source folder, which works as a backup and can be restored as-is.

**Versioning.**
- The campaign has its own version history, separate from the app's. `manifest.version` uses MAJOR.MINOR.PATCH:
  - PATCH: bug fixes only;
  - MINOR: new chapters or content;
  - MAJOR: a rework that needs a migration.
- `CHANGELOG.md` sits in the source folder and is also packed as a document.
- IDs are permanent once released. A fix changes a record's contents, never its ID. When an ID has to change, a migration covers it (section 8).

---

## 2. The ZIP itself

**Allowed files** (everything else is refused):
- `manifest.json` and `campaign.json` at the root.
- `*.json` inside the folders in section 3.
- `assets/**/*.png`.
- `*.md` / `*.txt` at the root. These are read-me and changelog files, which are kept but never read by the engine.

**Refused** (checked before anything is unpacked):

| Rule | Limit or reason |
|---|---|
| File types | JavaScript, HTML, SVG and any other file type |
| Paths | Any path that isn't lowercase ASCII made of `a–z 0–9 . _ -` and `/` |
| Path tricks | `..`, a leading `/`, backslashes, drive letters |
| Depth and length | More than 6 levels; paths over 200 characters |
| Duplicates | Duplicate names, compared ignoring case |
| Archive features | Encrypted entries, symbolic links, ZIP64, compression other than stored/deflate |
| Package size | More than 2,000 files, a ZIP over 16 MB, over 32 MB unpacked |
| File size | JSON over 1 MB; PNG over 2 MB or over 1024×1024 |
| Compression bombs | Any entry that unpacks past its declared size (inflation stops at once) |

**Ignored:** `__MACOSX/`, `.DS_Store` and `Thumbs.db`.

**One wrapping folder is accepted.** Zipping the source folder itself puts `manifest.json` inside a top folder. That works.

**Integrity.**
- `manifest.files` maps every packed path (except `manifest.json` and the docs) to its SHA-256.
- If that map is present, any file that is missing, extra or changed rejects the package.
- The builder fills it in automatically.

---

## 3. Package structure

```
manifest.json          package identity, versions, requirements
campaign.json          start point, new-game settings, volumes
chapters/              kind "chapter"
events/                kind "event"
cutscenes/             kind "cutscene"   (events the player watches; SELECT skips)
dialogue/              kind "dialogue"
characters/            kind "character"
maps/                  kinds "area", "net", "device"
placements/            kinds "placement", "mystery"
encounters/            kind "encounter"
objectives/            kind "objective"
rewards/               kind "reward"
flags/                 kind "flag"
shops/                 kind "shop"            [reserved]
quests/                kind "quest"           [reserved]
transformations/       kind "transformation"  [reserved]
gates/                 kind "gate"            [reserved]
guests/                kind "guest"           [reserved]
migrations/            kind "migration"
assets/                PNG pictures (+ kind "asset" index) [reserved]
```

Every content file has the same shape, and its kind must be one its folder allows:

```json
{ "kind": "event", "items": { "<id>": { … }, "<id>": { … } } }
```

You can split files any way you like, for example by chapter (`events/ch1.json`, `events/ch2.json`). Records merge by ID.

**IDs.**
- Format: lowercase letters and digits, with `.`, `_` or `-` between them, up to 64 characters, e.g. `ch1.ev.wake_up`.
- IDs must be unique across the whole package and any dependencies.
- Suggested prefixes:

| Prefix | Kind |
|---|---|
| `chN.` | chapter |
| `ev.` | event |
| `cut.` | cutscene |
| `dlg.` | dialogue |
| `area.` | area |
| `net.` | net |
| `dev.` | device |
| `pl.` | placement |
| `enc.` | encounter |
| `obj.` | objective |
| `rwd.` | reward |
| `char.` | character |

**Flags.**
- Format: `UPPER_SNAKE`, up to 48 characters, e.g. `CH1_MET_MAYL`.
- A flag must be declared in `flags/` before it is used; an undeclared flag is an error, which catches typos.

---

## 4. Manifest schema (`manifest.json`)

| Field | Required | Meaning |
|---|---|---|
| `format` | yes | `"pet.story.package"` |
| `formatVersion` | yes | `1` |
| `id` | yes | The package ID, unique and permanent, e.g. `"pet.main"`. Saves are tied to it. |
| `type` | yes | `"campaign"` or `"expansion"` |
| `title` | yes | Shown in Settings and on the slot screen |
| `version` | yes | Content version, MAJOR.MINOR.PATCH |
| `engine` | yes | The story engine versions this package needs, e.g. `">=1.0.0 <2.0.0"`. The import is refused if the app doesn't satisfy it. |
| `saveSchema` | yes | Whole number from 1. Raise it whenever a released ID changes, and add a migration for each step. |
| `author`, `description`, `language`, `created` | no | Shown in the package details |
| `requires.roms` | no | ROMs it needs: `["bn6"]` (also `bn4`, `bn5` …). Missing ROMs are reported. |
| `dependencies` | no | `[{ "id": "pet.main", "version": "^1.2.0" }]`. Expansions name their main campaign. A missing or wrong-version dependency is reported and blocks the import. |
| `unlock` | no [reserved] | For an expansion: a condition (section 6) checked against the main campaign's save |
| `files` | written by the builder | `{ path: sha256 }` |

**Version ranges** are made of space-separated comparators: `>=1.2.0 <2.0.0`, `^1.2.0` (same major version, at least 1.2.0), or an exact version.

### campaign.json

```json
{
  "id": "pet.main",
  "title": "…",
  "start": { "chapter": "ch0", "area": "area.acdc.lan_room", "spawn": "start", "objective": "obj.ch0.wake", "event": "cut.ch0.opening" },
  "player": { "human": "app:actor/lan", "age": "young", "navi": "megaman" },
  "newGame": { "zenny": 0, "karma": 500, "folder": "default" },
  "volumes": [ { "id": "vol.1", "title": "…", "chapters": ["ch0", "ch1"] } ]
}
```

**New Game settings.** Anything not listed uses the approved defaults: MegaMan, 100 HP, both NaviCust boards blank and unlocked, no programs, no SubChips.
- `zenny`
- `karma`
- `folder`: `"default"` (the approved 30-chip BN6 starter folder) or a list of exactly 30 `"<Name> <Code>"` chips.

`start.event` runs once, when a new game begins. It is usually the opening cutscene.

---

## 5. Records

### chapter `[runs]`
`{ "title", "volume", "order", "onStart": event?, "complete": condition? }`

The `chapter` command sets the current chapter (saved), and the `chapter` condition tests it.

### area (a human-world map) `[runs]`

```json
"area.central.lan_room": {
  "name": "Lan's Room", "map": "rom:bn6/human/1/2", "music": "rom:bn6/song/4",
  "spawns": { "start": { "x": 4, "y": 28, "z": 0, "dir": 4 }, "pc_front": { "x": -44, "y": 4, "z": 0, "dir": 7 } },
  "exits":   { "1": { "to": "area.central.lan_house", "spawn": "optional", "when": "condition [checked]" }, "2": { "blocked": "dlg.or.pages" } },
  "inspect": { "0xF1": { "event": "ev.bed" }, "0xF3": { "text": "dlg.desk" } },
  "devices": { "0x40": "dev.lan_pc" },
  "onEnter": "event", "blocked": "text for any exit not listed", "inspectDefault": "text"
}
```

- **Keys are the game's own trigger numbers.** Exits use 1–15, inspect points 0xF0–0xFF and jack-in points 0x40–0x57. The catalogue in section 9 lists them for every map.
- **Exits.** An exit without `spawn` lands where the game's own warp puts Lan. An exit that isn't listed is blocked.
- **Music.** Leave `music` out to play the map's own song.
- **Directions.** `dir` runs 0–7: 0 up, 1 up-right, 2 right, 3 down-right, 4 down, 5 down-left, 6 left, 7 up-left (screen directions).
- **Coordinates** are world units, the same as the catalogue.

### device (a jack-in point) `[runs]`
`{ "name", "area", "returnSpawn", "net", "event"? }`
- `returnSpawn` is where Lan stands after jacking out. It is required.
- `event` is what A does at the device. Without one, A shows "Nothing happens."; with one, the event decides, for example `{ "jackIn": "dev.lan_pc" }`.

### net (a Net destination) `[runs]`
`{ "name", "map": "rom:bn6/net/136/0", "spawn": "rom" | {x,y,z,dir}, "jackInRecord": 1, "dir", "onEnter", "afterReturn", "zones": [{ "id", "x", "y", "r", "event", "when"? }], "blocked", "jackOut": "allowed" | { "blocked": text } }`
- `spawn: "rom"` uses the game's own jack-in record.
- A zone runs its event when MegaMan walks into its circle, and again after he leaves and comes back.
- `afterReturn` runs on the human side after jacking out.
- Story Nets are independent of the Cyberspace map swaps.

### placement (an NPC in an area) `[runs]`
`{ "area", "actor": "app:actor/mom" | character id, "at": {x,y,z,dir}, "talk": event, "when": condition, "priority": 0–9, "set": "age set" }`
- `when` decides whether the NPC is present. It is checked on entering the area.
- `talk` is what A on them does.
- Movement routes are `[reserved]`.

### character `[runs]`
`{ "name", "sets": { "school": "rom:bn6/npc/2", "young": { "standIn": "school" } }, "face": "rom:bn6/mugshot/2" }`

Built-in characters need no record:

| Reference | Character |
|---|---|
| `app:actor/lan` | Lan (the player); sets `school`, `young` (stands in with school) |
| `app:actor/mayl` | Mayl |
| `app:actor/dex` | Dex |
| `app:actor/yai` | Yai |
| `app:actor/chaud` | Chaud |
| `app:actor/dad` | Dad |
| `app:actor/mom` | Mom |

### dialogue `[runs]`
`{ "speaker": character, "face": character | rom mugshot | pkg PNG [reserved] | null, "pages": [["line", "line", "line"], …] }`
- **Pages.** Each page has 1–3 lines. Use at most 2 lines on a page that ends in a Yes/No question.
- **Line length.** Lines over 28 characters are flagged, because 28 is about what fits beside a portrait.
- **Portrait.** `face` defaults to the speaker's portrait; `null` means no portrait.
- **Name labels.** Speaker names aren't drawn automatically. Write `Mom: …` in the line when the speaker needs naming.

### event and cutscene `[runs]`
`{ "do": [command, …] }` or `{ "cases": [{ "when": condition, "do": [ … ] }, …] }`

- A conversation picks the first case whose `when` holds. A case without `when` always holds, so put it last.
- A cutscene is the same, kept in `cutscenes/`.
- **Skip.** SELECT skips dialogue, waits and fades but still applies every flag, objective, reward and transfer, in order. A battle is never skipped.

### encounter (section 7) `[runs]`

### objective `[runs]`
`{ "text": "shown in the objective bar", "hint": "shown on request" }`

### reward `[runs]`
`{ "claim": "defaults to the reward id", "chips": { "Cannon A": 1 }, "zenny": 200, "items": { "item.id": 1 }, "programs": { "SuperArmor.white": 1 } }`
- A reward is given once per claim ID, ever, so replaying the event gives nothing.
- Chips and programs go to the inventory unequipped.

### flag `[runs]`
`{ "note": "what it means", "mission": false }`

Mission flags are for optional or side content.

### Reserved kinds

The schemas below are fixed now so the content can be written. The engine runs them in a later checkpoint.

| Kind | Fields |
|---|---|
| shop | `{ "area", "actor", "stock": [{ "chip": "Cannon A", "price": 300, "stock": 1, "when"? }], "currency": "zenny" }` |
| quest | `{ "title", "giver": placement, "start": condition, "steps": [{ "objective", "complete": condition }], "reward": reward, "repeatable": false }` |
| mystery | `{ "net" \| "area", "at": {x,y,z}, "color": "green\|blue\|purple", "contents": reward, "when"? }` |
| gate | `{ "net" \| "area", "trigger" \| "at", "type": "passcode\|flag\|keyItem", "passcode"?: "text", "open": condition, "text": dialogue }` |
| guest | `{ "navi": "app:navi/ProtoMan", "folder": [30 chips] \| "own", "navicust": "blank" \| [...], "hp": 500, "restore": "on-command" }` |
| transformation | `{ "form": "app:program/…", "board": 2, "lock": true, "until": condition }`. The engine snapshots the board, moves programs that are in the way, installs and locks the form, and restores everything afterwards. |
| asset | `{ "file": "assets/x.png", "frame": [w, h], "origin": [x, y] }` |

---

## 6. Commands and conditions

### Commands (one key each, inside `do`)

| Command | Status | Value | Notes |
|---|---|---|---|
| `say` | runs | dialogue id, or pages with `face` | Waits for the player |
| `flag` | runs | `{ "set": F \| [F], "clear": F \| [F] }` | |
| `objective` | runs | objective id or `null` | |
| `grant` | runs | reward id, or an inline reward with `claim` | Once per claim |
| `checkpoint` | runs | `true` | Saves flags, rewards, location and the way home together |
| `encounter` | runs | encounter id | Waits for the result, which routes to the encounter's `results` |
| `jackIn` | runs | device id | |
| `jackOut` | runs | `true` | |
| `transfer` | runs | `{ "area", "spawn" }` | |
| `face` | runs | 0–7 | Lan's facing |
| `wait` | runs | frames (1–600) | 60 frames = 1 second |
| `fade` | runs | frames | |
| `music` | runs | `rom:bn6/song/n` or `null` | |
| `sound` | runs | `rom:bn6/sound/n` | |
| `if` | runs | condition, with `then` and `else` lists | |
| `call` | runs | event id | Runs that event's commands in place. Calls that loop are refused. |
| `chapter` | runs | chapter id | |
| `end` | runs | `true` | Stops the event |
| `actorMove`, `playerMove` | reserved | `{ "actor", "path": [[dir, steps]…], "wait": true }` | |
| `camera` | reserved | `{ "to": {x,y} \| "player", "frames" }` | |
| `choice` | reserved | `{ "ask": pages, "options": [{ "label", "do" }] }` | |
| `guest` | reserved | guest id or `{ "end": true }` | |
| `restrict` | reserved | `{ "area", "exits": "locked" \| "open" }` | |
| `passcode` | reserved | gate id | |
| `transform` | reserved | transformation id or `{ "end": true }` | |
| `lock` | reserved | `{ "input": true \| false }` | |

### Conditions (exactly one test each)

| Condition | Status | True when |
|---|---|---|
| `{ "flag": F }` / `{ "notFlag": F }` | runs | The flag is set / not set |
| `{ "objective": id \| null }` | runs | That is the current objective |
| `{ "area": id }` | runs | Lan or MegaMan is in that area or Net |
| `{ "encounter": id }` | runs | That encounter has been won |
| `{ "claim": id }` | runs | That reward has been given |
| `{ "chip": "Cannon A" }` | runs | Owned |
| `{ "chapter": id }` | runs | The current chapter |
| `{ "item": id }` / `{ "keyItem": id }` | runs | Owned |
| `{ "zenny": { "min": n } }` | runs | |
| `{ "karma": "good" \| "neutral" \| "slight" \| "evil" }` or `{ "karma": { "min", "max" } }` | runs | The app's karma bands |
| `{ "all": [ … ] }`, `{ "any": [ … ] }`, `{ "not": … }` | runs | |

There are no expressions or scripts. A needed test that isn't listed gets added to the engine and documented.

---

## 7. Battle configuration (`encounters/`)

```json
"enc.ch1.hp_viruses": {
  "kind": "virus",
  "enemies": [ { "virus": "app:virus/Mettaur", "version": 0, "col": 4, "row": 2 } ],
  "field": "normal",
  "objective": "obj.ch1.clear",
  "results": { "win": "ev.won", "lose": "retry", "escape": "ev.escaped" },
  "retry": { "hp": "full" },
  "hp": "carry",
  "noCustom": false, "noChips": false
}
"enc.ch2.boss": { "kind": "navi", "navi": "app:navi/HeatMan", "variant": 0, "field": "normal", "results": { "win": "ev.boss_won", "lose": "retry" } }
```

| Field | Status | Values |
|---|---|---|
| `kind` | runs | `virus` or `navi` |
| `enemies` | runs | 1–6 enemies. `virus`: any family in the app (`app:virus/<Family>`). `version` 0–5 (V1, V2, V3, then SP / Rare). `col` 4–6, `row` 1–3. One enemy per panel. |
| `navi`, `variant` | runs | Any boss Navi in the app. The variant indexes the Navi's versions (HeatMan 0–4 = base, EX, SP, RV, BX); the validator knows each count. |
| `field` | runs | `normal`, `cracked`, `grass`, `ice`, `holy`, `poison`, `volcano`, `sea`, `magnet`, `metal`, `sand`, `lava`, `mixed` |
| `results` | runs | `win` and `lose` are required; `escape` is optional. The value is an event, or `"retry"` (`lose` only): back to the last checkpoint. |
| `retry.hp` | runs | `full` (default) or `keep` [checked] |
| `hp` | checked | `carry` (current HP, the default) or `full` |
| `objective`, `reward` | checked | Shown during the battle / given on a win (use `grant` in the win event for now) |
| `noCustom`, `noChips` | checked | Default `false`: every story battle has the Custom Screen, chips and folder. Only set them for a scripted battle such as the Chapter 0 tutorial. Recorded now; the battle engine acts on them in a later checkpoint. |
| `outcome` | reserved | `{ "type": "deleteAll" }` is the default. Reserved types: `survive` {frames}, `surviveUntil` {event}, `damage` {amount}, `protect` {target}, `escape`, `scripted` (a story loss), `multiPhase` {phases: [encounter…]}, `witnessed`. |
| `guest` | reserved | Who fights (section 5, guest) |
| `music`, `panels`, `objects` | reserved | Song; an 18-panel layout; rocks and cubes |

---

## 8. Saves, versions and compatibility

**Saves and packages are stored apart.**
- Saves stay in the five Story slots (`pet.story.v1.slot1–5`).
- Packages live in IndexedDB.
- Removing or updating a package never deletes a save.

**Every save records** `package: { id, version, saveSchema }`, along with its chapter, current event and objective, flags, rewards and location. All of these are stored by ID.

**Loading a save** compares the save with the installed package:

| Case | Result |
|---|---|
| Same package, same `saveSchema` | Plays |
| The save's `saveSchema` is lower | The package's migrations run in order on a copy. The result is checked against the package (areas, spawns, objectives). It replaces the slot only when clean; otherwise the original is kept and the problem shown. |
| The save's `saveSchema` is higher (made with a newer package) | Kept untouched. The slot says: "Saved with pet.main 1.5.0. Install 1.5.0 or newer to continue it." |
| Package not installed, or a different ID | Kept untouched. The slot names the package it needs. |
| Location no longer exists (a map was removed) | Starts at the last checkpoint, or else the chapter start. A save is never restored into an invalid place. |

**Migration steps** are declarative (`migrations/`, `{ "from": 1, "to": 2, "steps": [ … ] }`):

| Step | Value |
|---|---|
| `renameFlag` | `{from, to}` |
| `removeFlag` | `F` |
| `setFlag` | `{ flag, if: condition }` |
| `renameObjective` | `{from, to}` |
| `renameClaim` | `{from, to}` |
| `renameEncounter` | `{from, to}` |
| `renameItem` | `{from, to}` |
| `renameArea` | `{from, to}` |
| `moveSpawn` | `{ area, at }` |

A step must exist for every schema step up to `saveSchema`, or the package is refused.

**Rules that keep saves working:**
- Never reuse or change a released ID.
- New content gets new IDs.
- Bug fixes edit contents only.
- Raise `saveSchema` and add a migration only when a released ID must change.

**Backups.** Settings → Story Mode → Export saves writes one JSON file with all five slots. Import saves checks each slot and refuses newer formats. Both are independent of packages. [Comes with the importer.]

---

## 9. Asset references

A value is one of the following:

| Form | Points to | Examples |
|---|---|---|
| Bare ID | A record in this package (or a dependency) | `ev.ch1.wake` |
| `app:…` | Engine content | `app:actor/mom`, `app:virus/Mettaur`, `app:navi/HeatMan`, `app:field/grass` |
| `rom:<game>/…` | Decoded on the player's device from their imported ROM | `rom:bn6/human/<group>/<map>`, `rom:bn6/net/<group>/<map>`, `rom:bn6/npc/<n>` (overworld sprite), `rom:bn6/mugshot/<n>` (portrait), `rom:bn6/song/<n>`, `rom:bn6/sound/<n>` (decimal or 0x hex) |
| `pkg:assets/…png` | A picture inside the package | [reserved] |

**Chips** are written `"<Name> <Code>"` exactly as the Library shows them (`"Cannon A"`, `"Recov10 *"`). Only folder chips (standard, Mega, Giga) are accepted.

**The map catalogue** is `documentation/story/bn6-human-maps.json`, generated from the ROM by `tools/story_catalogue.mjs`. It contains no graphics or text, only numbers. For every BN6 human map (38 maps, ACDC Town, Central Town, Cyber Academy, Seaside, Green, Sky, Expo) it lists:
- its `rom:` reference;
- its exits, with each trigger's position and where the game sends it;
- its inspect points and jack-in points, with their Net destinations and positions;
- a floor spot.

Falzar and Gregar give the same numbers.

**ROM checks.** With `--rom`, the builder checks that every map reference decodes and that every spawn, placement and zone stands on the floor.

**Reusing assets.** Packages reuse the app's assets by reference. A PNG goes in a package only for something no imported ROM has.

---

## 10. Import, update and storage

### Settings → Story Mode, built after this spec is approved

Shows:
- the installed packages, each with title, version, required engine, dependencies and size;
- the slots that use each package;
- total storage.

Offers: Import, Update, Replace, Remove, Export saves and Import saves.

### Importing a package
1. **Read.** The file is read into memory, unzipped with every check in section 2, then parsed and fully validated (section 5 and section 6, plus the engine catalogue and the ROM checks when ROMs are imported).
2. **Report problems.** On any error, nothing is written. The player sees each problem with the file and record responsible.
3. **Install.**

| Case | What happens |
|---|---|
| New ID | Installed |
| Same ID, higher version | Update (one confirmation) |
| Same ID, same version | Reinstall |
| Same ID, lower version | Downgrade (warned, because newer saves won't load) |

4. **Write safely.** The write is one IndexedDB transaction that holds the new package and keeps the previous one until the new one commits. A failed or interrupted import leaves the working package as it was.

### Removing a package
Remove deletes the package only. Slots stay, marked "needs <package>".

### Dependencies
A missing dependency, or the wrong version, is listed by ID and version range, and the import is refused.

### Offline
Packages live in IndexedDB, so Story Mode works offline. They are never part of the service-worker cache, never uploaded, and never sent anywhere.

### No package installed
Choosing Story Mode shows: "No Story Mode campaign installed. Import one in Settings → Story Mode." Cyberspace, Survival, NetBattle and everything else work without one.

### Expansions (DLC) [specified, not authorized]
- Same importer, with `type: "expansion"`, its own ID, its own campaign.json, and `dependencies` on the main campaign.
- Optionally an `unlock` condition, read from the main campaign's save.
- Each expansion has its own five slots (`pet.story.v1.<id>.slotN`) and its own Navi assignments. It never writes the main campaign's saves.

---

## 11. Writing future chapters

### What ChatGPT's design documents should give, per chapter

1. **Chapter ID and title**, the volume, and the flags it starts from (what must already be true).
2. **Locations.** The town and building for each scene. Name the place; Claude maps it to the catalogue map and trigger numbers.
3. **Characters present** in each location, with the condition for each one being there.
4. **Event order** as a numbered list of scenes. For each scene:
   - what starts it (talking to someone, entering an area, inspecting something, a zone on the Net, finishing a battle);
   - the dialogue, as lines of at most 28 characters and at most 3 lines per page, with the speaker for each page;
   - what changes afterwards (flags, objective, rewards, where Lan or MegaMan goes).
5. **Objectives**: the text the player sees and a one-line hint.
6. **Battles**: enemies (family and version, or Navi and variant), the field, what happens on a win, a loss and an escape, and whether the Custom Screen and chips are off (tutorial only).
7. **Rewards**: chips as `Name Code`, Zenny, items.
8. **Gates and restrictions**: what blocks progress and what opens it.
9. **Optional content**, kept separate from the main path (missions, side quests).
10. **Repeat lines** for every NPC once their scene is over.

### Claude's steps for each chapter

1. Create the IDs for the chapter, with the `chN.` prefix.
2. Write flags, objectives, dialogue, placements, events, encounters and rewards into the private source.
3. Run `node tools/pack_story.mjs <source> <out.zip> --rom <BN6> --source-zip <backup.zip>`. Fix every error and every warning.
4. Play the chapter in the browser, including the loss, retry, early exit and reload paths.
5. Write the changelog entry and raise the version.
6. Hand over both ZIPs.

### Rules

- Keep one fact per flag, and name flags for what happened (`CH1_MET_MAYL`), not for what comes next.
- Use a checkpoint after each meaningful step, especially before battles, so a loss retries from the right place.
- Every NPC conversation ends with a case that has no `when`, so the NPC always says something.
- Don't edit a released ID. Add new records instead, and migrate if an old one must go.

---

## 12. Example package

**Source:** `examples/story-demo/`. It is original test content and not part of any story. It covers:
- 3 areas, 1 device, 1 Net with a zone, 2 placements (one only after a flag), a package character and a built-in character;
- dialogue by ID, conversations with cases, `call`, `if`, an opening cutscene with fade and wait;
- a 3-virus battle with retry, an optional HeatMan battle, two rewards;
- a chapter, objectives, declared flags, and a migration from saveSchema 1 to 2.

**Build:** `node tools/pack_story.mjs examples/story-demo engine-tour.zip --rom <BN6 .gba>`.

**Tests:** `tests/story-package.test.mjs` checks:
- that the demo packs, validates, compiles and passes the engine's scenario check;
- that its events run in the event runner (dialogue, calls, the jack-in, a battle that waits for its result, rewards given once);
- the safety refusals;
- the validator's error messages;
- version ranges;
- save migration and refusal.
