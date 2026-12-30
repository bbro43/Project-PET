# Story Mode campaign packages: specification

**Status:** Revision 5.1 (engine 1.4, 16 Dec 2026, Phases 4G/4H): game object sprites as props (`rom:<game>/obj/<category>/<n>`, `lift`, `covers`), bounces (`z` in move paths, numeric `speed`), story dialogue laid out by real font widths (`flow`), the objective in the PET menu (section 6.2). Revision 5.0 (engine 1.3, 16 Dec 2026, Phase 4G): cutscene commands — camera, actor and player moves,
animations, input locks, choices of 2–4 answers, tints, full-screen scenes, display inserts, showing and hiding actors,
music fade-outs —, props (solid footprints, A prompts, poses, package pictures), inspectable spots, area tints and
battle tips (section 6.1). Revision 4.3 (engine 1.2, 15 Dec 2026, Phase 4F): NPC lines that follow the story (`talk` lists), START-menu
items the story opens (`menu`, `start.menuLocked`), chapter titles (`title`), fades to and from black, opening from
black (`start.fromBlack`). Revision 4.2 (engine 1.1, 15 Dec 2026): temporary guest Navis, watched and input-free battles, counter and
scripted battle outcomes, BN4 NormalNavi as an opponent. Revision 4.1 (Phase 4E): one shared Cyberspace for Story and Cyberspace Mode (section 5, net),
chapter continuation, PET screens from events, duels that stop at the first exchange, story names for a Navi, deferred
receipts, presentation screens, step-on zones in rooms and a first-step trigger. Revision 4 (Checkpoints E1–E5): the
Story Mode chip economy (section 13). Revision 3: Human World places across BN1–BN6, offline Story Mode.
**Format:** `pet.story.package`, format version 1.
**Story engine API:** 1.20.0 (1.20: MegaBooster and the 3 + 3 step, asked-for hands, chips carried between phases, practice targets, rock-fall battles, danger lanes, recoloured and BN1 / BN2 map characters, further poses and films; 1.19: faster steps, guest charges, shields in an aura's place, strike battles, elevators; 1.18: encounters in phases, shields, further HP bars, finishers, survival and damage goals, any playable Navi or a person as a guest, the player's Navi being away, field effects, the Navis' own poses, free movement; 1.17: volleys and half-HP rounds, a held Full Synchro, foresight, spared bosses, battle-field films, mirrored props; 1.16: story gateways between Nets, `onLink`, Navi events across several Nets; 1.15: films, train rooms, look-outs, rescue and hold-out battles, a boss's own strength, GutsMan as a guest; 1.14: named poses; 1.13: `naviEvents`, closed-door reasons, Normal Navi portraits; 1.12: `operator` on `jackIn`; 1.11: `default` on a question kept through the package, `placement.hold`, `effects[].music`, the game's E-Mail screen, scripted walks, a completed jack-out restores HP; 1.10: partner hints on L from objective data, campaign mail in PET → E-Mail and a `mail` command, objective panel labels, conditional area looks and props behind the map or above everyone; 1.9: R jack-in at a faced device — `jackInWhen` / `jackInCall` / `jackInEvent` on a device record — a Net's `hideNpcs` list that stands the map's own NPCs down where the story stages its own, and actors placed when MegaMan walks through a link into a campaign Net; 1.8: questions that default to No, the `bought` condition — something from a merchant was bought in this slot — and a Net's `jackOut` block with a `when` condition; 1.7: transfer back to where Lan stood, random virus battles on a Net; 1.1: guests, watched battles, counter and scripted outcomes; 1.2–1.4: Phase 4F–4H presentation; 1.5: battle cues; 1.6: still placements, friendly duels, paged inserts. Packages written for earlier versions run unchanged).

The app ships the engine. A campaign is a ZIP file the player imports, in the same way as ROMs and Navi Marks. The ZIP holds declarative JSON and, optionally, PNG pictures. It never holds code.

Implementation in this repo:
- `src/story/package.mjs`: the unzip safety checks, parser, validator, compiler and save migration.
- `src/story/catalog.mjs`: the engine names a package may use (`documentation/story/engine-catalog.json` lists them).
- `src/story/economy.mjs`, `src/story/shopui.mjs`, `data/story/drops.mjs`: chip ownership, the Story Library, battle rewards,
  merchants and trades (section 13).
- `src/story/store.mjs`, `src/story/packages.mjs`: installed packages (IndexedDB), import, update, remove, save backups.
- `tools/pack_story.mjs`: the builder and checker.
- `tools/story_catalogue.mjs`: the ROM map numbers.
- `examples/story-demo/`: the demo source.
- `tests/story-package.test.mjs`: the tests.

Each feature below carries one of two marks:
- **[runs]**: implemented in engine 1.0.0 and tested.
- **[reserved]**: the schema is fixed here, but engine 1.0.0 doesn't run it. **A package that uses a reserved feature
  is refused at import**, with a message naming the feature (for example: "encounter enc.ch0.tutorial: needs
  survive-the-timer battles (battle.outcome.survive), which this app's story engine 1.0.0 doesn't have"). It never
  plays with default rules in place of the missing feature.

There is no "accepted but ignored" category: everything the validator accepts, the engine runs.

---

## 1. Roles and workflow

| Who | Does |
|---|---|
| ChatGPT | The campaign design documents: narrative, dialogue, objectives, event order, battle requirements and progression. See section 11 for what they should contain. |
| Claude | Turns those documents into package source, compiles and validates it, exports the ZIPs, and fixes problems found in playtesting. |
| Billy | Reviews, imports, playtests and reports. |

**Private campaign workspace.**
- The source lives outside the public repo, in a private folder in Claude's workspace (for example `campaigns/main/`).
- It has the package folders from section 3, plus `design/` (ChatGPT's documents, as received), `notes/` and `changelog.md`.
- `design/`, `notes/` and `private/` are never packed into the importable ZIP.

**At every campaign release, Billy receives two files.** Neither is committed to the public repository, cached by the service worker, or included in a deployment.
1. `<id>-<version>.zip`: the importable package. It is built by `tools/pack_story.mjs --rom <BN6 ROM>`, so the ROM checks run too.
2. `<id>-<version>-source.zip`: the complete editable source folder, which works as a backup and can be restored as-is. It carries a `pet-source.json` marker: if it is picked by mistake, the importer says it is the source backup and asks for the runtime ZIP.

**Versioning.**
- The campaign has its own version history, separate from the app's. `manifest.version` uses MAJOR.MINOR.PATCH:
  - PATCH: bug fixes only;
  - MINOR: new chapters or content;
  - MAJOR: a rework that needs a migration.
- `changelog.md` (lowercase, like every package path) is required. It is packed with the package, and Settings shows its newest entry as What's new.
- IDs are permanent once released. A fix changes a record's contents, never its ID. When an ID has to change, a migration covers it (section 8).

---

## 2. The ZIP itself

**Allowed files** (everything else is refused):
- `manifest.json` and `campaign.json` at the root.
- `*.json` inside the folders in section 3.
- `assets/**/*.png`.
- `*.md` / `*.txt` at the root, lowercase. `changelog.md` is shown in Settings; other documents are kept but not read.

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
- `manifest.files` maps every packed path (except `manifest.json` and the docs) to its SHA-256. It is **required**.
- Any file that is missing, extra or changed rejects the package.
- The builder fills it in automatically.
- This catches damaged or edited files. It does **not** prove who made a package: anyone can rebuild a package with
  matching checksums. Only install packages from people you trust.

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
rewards/               kinds "reward", "dropTable"
flags/                 kind "flag"
shops/                 kind "shop"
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
| `files` | yes (written by the builder) | `{ path: sha256 }` |
| `features` | no | Capabilities the package needs (section 6). Anything the app lacks refuses the import. The validator also works them out from the content. |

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

**Opening from black (`start.fromBlack`, engine 1.2).** `true`: New Game starts on a black screen and stays black until
`start.event` fades in (`{ "fade": { "to": "clear", "frames": n } }`). A typical opening:
`[{ "title": { "lines": ["Chapter 0"], "frames": 120 } }, { "fade": { "to": "clear", "frames": 40 } }, { "wait": 30 }, …dialogue]`.
Lan does not walk while the screen is black, a title shows or a fade runs. Loading a saved slot never starts black.

**START-menu locks (`start.menuLocked`, engine 1.2).** A list of `"folder"`, `"library"`, `"status"`, `"navicust"`,
`"save"`: those START-menu buttons show disabled (the refuse sound) until an event opens them with
`{ "menu": { "unlock": "navicust" } }` (or closes one with `{ "menu": { "lock": … } }`). Saved with the slot.

**Continuing (`continue`).** `"continue": [{ "when": condition, "event": id }, …]` runs the first matching event each time
a saved slot is loaded (not on New Game). Use it to resume an automatic step that a reload interrupted, and to carry a
slot from a chapter's hold into the next chapter when a newer version of the campaign is installed:
`{ "when": { "all": [{ "objective": "obj.ch0.hold" }, { "flag": "CH0_DONE" }] }, "event": "ev.ch1.begin" }`.

---

## 5. Records

### chapter `[runs]`
`{ "title", "volume", "order", "onStart": event?, "complete": condition? }`

The `chapter` command sets the current chapter (saved), and the `chapter` condition tests it.

### area (a human-world map) `[runs]`

An area names its map in one of two ways:
- `"location": "acdc.town"` — a **Human World place** (preferred). Places have logical IDs that don't depend on the games
  (`documentation/story/LOCATIONS.md`, `engine-catalog.json` → places). The place brings its chosen map (the largest
  compatible version across BN1–BN6), its doors to every other place this package has an area for (in any game), and the
  arrival spots for those doors, named `from:<place>` (e.g. `from:acdc.town`). Doors to places the package has no area
  for are closed. The package's own `exits`, `spawns`, `inspect`, `devices` and placements are added on top; an exit the
  package gives by trigger replaces the place's.
- `"map": "rom:<game>/human/<group>/<map>"` — any human map of BN1–BN6 directly (the per-game catalogues list them),
  with the package wiring every door itself.

Two areas can't use the same place.


```json
"area.central.lan_room": {
  "name": "Lan's Room", "map": "rom:bn6/human/1/2", "music": "rom:bn6/song/4",
  "spawns": { "start": { "x": 4, "y": 28, "z": 0, "dir": 4 }, "pc_front": { "x": -44, "y": 4, "z": 0, "dir": 7 } },
  "exits":   { "1": { "to": "area.central.lan_house", "spawn": "optional", "when": "condition", "blocked": "text while closed" }, "2": { "blocked": "dlg.or.pages" } },
  "inspect": { "0xF1": { "event": "ev.bed" }, "0xF3": { "text": "dlg.desk" } },
  "devices": { "0x40": "dev.lan_pc" },
  "onEnter": "event", "blocked": "text for any exit not listed", "inspectDefault": "text"
}
```

- **Keys are the game's own trigger numbers.** Exits use 1–15, inspect points 0xF0–0xFF and jack-in points 0x40–0x57. The catalogue in section 9 lists them for every map.
- **Exits.** An exit without `spawn` lands where the game's own warp puts Lan. An exit that isn't listed is blocked. An exit with `when` is closed while the condition doesn't hold, and shows its `blocked` text (or the area's).
- **Music.** Leave `music` out to play the map's own song.
- **Directions.** `dir` runs 0–7: 0 up, 1 up-right, 2 right, 3 down-right, 4 down, 5 down-left, 6 left, 7 up-left (screen directions).
- **Coordinates** are world units, the same as the catalogue.
- **Zones.** `"zones": [{ "id", "x", "y", "r", "event", "when"? }]`: Lan walking into the circle runs the event, again after
  he leaves and comes back. Arriving inside a zone doesn't set it off.
- **First step.** `"onMove": { "event", "when"? }` runs once when Lan first moves after arriving in the area (each arrival).
  Held input is cleared first.

### device (a jack-in point) `[runs]`
`{ "name", "area", "returnSpawn", "net", "event"? }`
- `returnSpawn` is where Lan stands after jacking out. It is required.
- `event` is what A does at the device. Without one, A shows "Nothing happens."; with one, the event decides, for example `{ "jackIn": "dev.lan_pc" }`.

### net (a Net destination) `[runs]`
`{ "name", "map": "rom:bn5/net/136/0", "spawn": "pad" | "rom" | {x,y,z,dir}, "dir", "onEnter", "afterReturn", "zones": [{ "id", "x", "y", "r", "event", "when"? }], "points": [{ "id", "x", "y", "r", "event" }], "locks": [{ "when", "text" }], "jackOut": "allowed" | { "blocked": text, "when"?: condition } }` (engine 1.8: with `when`, the block holds only while the condition does)
- **One shared Cyberspace (Phase 4E).** Story Mode walks the same merged net as Cyberspace Mode: the same maps (a map that
  Cyberspace replaces is played as its replacement, e.g. BN6 Lan's HP 88-0 as BN5's), warps, links, landings and
  merchants. A net record only adds an overlay to the shared map; it never changes where a link leads. A `{x,y}` spawn
  on a replaced map is refused at import.
- `spawn: "pad"` lands on the shared map's own jack-in spot (the spot Cyberspace's links arrive at). `"rom"` is the same.
- `zones` run when MegaMan walks into them (again after leaving); `points` run on a deliberate A press within `r`.
- `locks`: while a lock's `when` holds, every warp and link off this map is refused with its `text`. MegaMan stays where
  he is; the link itself is unchanged. Session state (bought homepages, boss models, Mystery Data) starts empty.
- `afterReturn` runs on the human side after jacking out.
- Shared merchants are reached in the field like any merchant; a Story shop can stand at one with `"anchor": "net:shop<n>"`.

### placement (an NPC in an area) `[runs]`
`{ "area", "actor": "app:actor/mom" | character id, "at": {x,y,z,dir}, "talk": event, "when": condition, "priority": 0–9, "set": "age set" }`
- `when` decides whether the NPC is present. It is checked on entering the area.
- `talk` is what A on them does: one event, or (engine 1.2) a list `[{ "talk": event, "when": condition }, …, { "talk": event }]`
  — the first whose `when` holds runs, so a line follows the story without a separate placement per step. An event's
  own `cases` do the same inside one event.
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

### guest (a temporary Navi) `[runs]`
`{ "name": "Alpha-I", "navi": "app:navi/normal" | "app:navi/megaman", "color": "null" | "heat" | "aqua" | "elec" | "wood", "folder": "default" | "own" | [30 "<Name> <Code>"], "navicust": "blank", "hp": 100 }`
- The `guest` command makes it the active Navi (saved with the slot, so a reload keeps it); `{ "guest": { "end": true } }`
  brings the player's own back. While a guest is active, battles use it (an encounter's `guest: false` uses the player's
  own instead; `guest: "<id>"` names one for that battle alone), and on the net MegaMan's place is taken by the guest's
  look (Normal Navi: BN4's NPC Navi in its colour).
- A guest has its own blank Navi Customizer, the given colour program (Normal Navi), the given folder (`own` = a copy of
  the slot's equipped folder) and `hp` as both current and max HP at the start of each battle. Nothing of the player's
  own Navi is read or written: HP, folders, Navi Customizer boards, karma and Library P.A. records stay exactly as they
  were, so there is nothing to restore when the guest ends. A guest's win still pays the slot its rewards.
- Condition `{ "guest": id | null }`: that guest is (or no guest is) active.
- Not yet: Link / Liberation Navis as guests, guest programs. A partner who helps in a battle is a cue `assist` (section 7).

### objective `[runs]`
`{ "text": "shown in the objective bar", "hint": "shown on request" }`

### reward `[runs]`
`{ "claim": "defaults to the reward id", "chips": { "Cannon A": 1 }, "zenny": 200, "subchips": { "MiniEnrg": 1 }, "programs": { "1.0": 1 }, "items": { "item.id": 1 }, "hp": 50 }`
- A reward is given once per claim ID, ever, so replaying the event gives nothing.
- Chips go to the pack and the slot's Library, never a folder; programs are unequipped. Program keys are
  `<id>.<variant>` (`documentation/story/economy/programs.json`; `1.0` is SuprArmr). `hp` restores current HP and only
  means something as a battle reward.

### dropTable `[runs]`
An authored drop table for an encounter's `drops` (section 13): `{ "entries": [{ "reward": "Cannon A" | "z300" | "hp50",
"weight": 1, "minLevel": 1, "maxLevel": 11, "hurt": true | false }] }`.

### shop `[runs]`
A merchant (section 13): `{ "name", "greeting": dialogue, "mugshot": "rom:bn6/mugshot/n", "stock": [{ "chip": "Cannon A" |
"subchip": "MiniEnrg" | "program": "1.0" | "item": "id", "price": 300, "stock": 1, "when": condition }] }`.

### flag `[runs]`
`{ "note": "what it means", "mission": false }`

Mission flags are for optional or side content.

### Reserved kinds

The schemas below are fixed now so the content can be written. The engine runs them in a later checkpoint.

| Kind | Fields |
|---|---|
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
| `ask` | runs | dialogue id or pages (the last page has at most 2 lines), with `yes` and `no` command lists | A Yes / No question; the answer picks the list. Never skipped. Engine 1.8: `"default": "no"` starts the cursor on No (a confirmation that changes the Navi). |
| `flag` | runs | `{ "set": F \| [F], "clear": F \| [F] }` | |
| `objective` | runs | objective id or `null` | |
| `grant` | runs | reward id, or an inline reward with `claim` | Once per claim. The reward's `display`: `"now"` shows a receipt at once, `"defer"` keeps it for `receipts`, none is silent |
| `checkpoint` | runs | `true` | Saves flags, rewards, location and the way home together |
| `encounter` | runs | encounter id | Waits for the result, which routes to the encounter's `results` |
| `jackIn` | runs | device id | Waits for the fade; the following lines play in the Net |
| `jackOut` | runs | `true` or `"force"` | `"force"` ignores the Net's `jackOut` block (a scripted return). Waits for the fade |
| `transfer` | runs | `{ "area", "spawn" }` | Waits for the fade |
| `screen` | runs | `"black"` or `"field"` | `black` hides the field behind dialogue (presentation shots); `field` shows it again |
| `receipts` | runs | `true` | Shows rewards granted with `display: "defer"` and clears them (kept if a reload comes first) |
| `open` | runs | `"folder"`, `"navicust"` or `"library"` | Opens that PET screen; the event goes on when the player closes it. Skipped by SELECT |
| `face` | runs | 0–7 | Lan's facing |
| `wait` | runs | frames (1–600) | 60 frames = 1 second |
| `fade` | runs | frames, or `{ "to": "black" \| "clear", "frames": 0–600 }` | A number dips to black and back over that many frames. `to: black` stays black until a `to: clear`; lines said while black show over the black screen. Waits for the fade. |
| `title` | runs | `{ "lines": 1–3 lines (≤ 28 characters), "frames": n }` | A chapter title, centred on black for `frames` (default 120); skipped by SELECT (engine 1.2) |
| `menu` | runs | `{ "unlock" \| "lock": "folder" \| "library" \| "status" \| "navicust" \| "save" }` | Opens or closes a START-menu item (engine 1.2) |
| `music` | runs | `rom:bn6/song/n` or `null` | |
| `sound` | runs | `rom:bn6/sound/n` | |
| `if` | runs | condition, with `then` and `else` lists | |
| `call` | runs | event id | Runs that event's commands in place. Calls that loop are refused. |
| `chapter` | runs | chapter id | |
| `end` | runs | `true` | Stops the event |
| `shop` | runs | shop id | Opens the merchant; the event waits until it closes (section 13) |
| `trade` | runs | `{ "id", "give": { "chips", "zenny" }, "get": reward id or grant, "repeat": false }` | A chip trade (section 13) |
| `actorMove`, `playerMove` | runs (1.3) | `{ "actor", "path": [[dir, frames] \| { x, y }…], "speed", "face", "wait" }` | Section 6.1 |
| `camera` | runs (1.3) | `{ "to": {x,y} \| "player" \| { "actor" }, "frames", "wait" }` | Section 6.1 |
| `choice` | runs (1.3) | `{ "ask": pages \| dialogue, "face", "options": [{ "label", "do" }] }` | 2–4 answers; section 6.1 |
| `anim`, `show`, `tint`, `scene`, `insert` | runs (1.3) | section 6.1 | |
| `guest` | reserved | guest id or `{ "end": true }` | |
| `restrict` | reserved | `{ "area", "exits": "locked" \| "open" }` | |
| `passcode` | reserved | gate id | |
| `transform` | reserved | transformation id or `{ "end": true }` | |
| `lock` | runs (1.3) | `{ "input": true \| false }` | Section 6.1 |

### 6.1 Cutscenes (engine 1.3)

All coordinates are the area's world units (the same as spawns). Screen directions: 0 up, 1 up-right, 2 right,
3 down-right, 4 down, 5 down-left, 6 left, 7 up-left. Each command below that takes time waits for itself unless it says
`"wait": false`; SELECT skips the running event, landing every move, pan, tint and insert on its end state at once (a
choice and a battle are never skipped). Nothing here is saved except the input lock's effect on the event that set it:
a reload starts with the camera on the player, no scene, no insert and no tint (an area tint excepted).

| Command | Value | Notes |
|---|---|---|
| `camera` | `{ "to": { "x", "y" } \| "player" \| { "actor": placement }, "frames": 0–1200, "wait"? }` | Pans (eased). The view stays where it was sent until a `"to": "player"`, which pans back and follows again. |
| `actorMove` | `{ "actor": placement \| "player", "path": [...], "speed": "walk" \| "run", "face": 0–7, "wait"? }` | A path entry is `[dir, frames]` (the game's own per-frame step in that screen direction) or `{ "x", "y" }` (straight to the point). Walls are ignored: route moves by hand. |
| `playerMove` | `{ "path", "speed", "face", "wait"? }` | `actorMove` for Lan / MegaMan. |
| `anim` | `{ "actor": placement \| "player", "anim": "stand" \| "walk" \| "run" \| 0–63, "dir": 0–7 }` | Holds a pose (a number is the sprite's own sequence: sitting, lying). The player's pose holds until he walks. |
| `show` | `{ "actor": placement \| "player", "visible": true \| false }` | Until the area is entered again (then placements follow their `when`). |
| `lock` | `{ "input": true \| false }` | While locked the player can't walk, use A or open START. Unlock before control returns. |
| `tint` | `{ "color": "#rrggbb", "alpha": 0–1, "frames", "wait"? }` or `null` | A wash over the field (night, evening); `null` clears it. |
| `scene` | `{ "color", "image": "pkg:assets/….png", "face": portrait, "lines": 1–3 }` or `null` | A full-screen still in place of the field (inside a car, a dashboard); lines are display text, not dialogue. |
| `transfer` `back` | `{ "area", "spawn", "back": true }` | Engine 1.7. Return Lan to where he stood when a cutaway last took him out of that area (a scene that cuts home and back keeps him at the computer he used); the spawn is the fallback (after a reload). |
| `insert` | `{ "lines": 1–3 × ≤ 28 chars, "style": "screen" \| "pet" \| "notice", "frames" }` | A display panel (MEGAMAN.EXE 87%); held for `frames`, else until A. Since engine 1.6 longer text is wrapped by the game font's measured widths and split into pages of 3 lines that A turns (a ▼ shows more); a paged insert ignores `frames`. |
| `choice` | `{ "ask", "face", "options": 2–4 × { "label" (≤ 14), "do" } }` | The question's pages, then a list; the answer's `do` runs. |
| `music` | `{ "song": null, "fade": frames }` | Fades the music out (the object form also takes `"song": "rom:…"`). |

**Props and spots.** A placement may add `"anim"` (its starting pose), `"solid"` (a radius Lan can't walk into: a parked
car), `"prompt"` (the A label shown while it's in reach, e.g. `"Check car"`; since 0.453 no label is drawn in the field), `"still"` (engine 1.6: true keeps its facing — talking to it, dialogue and scripted moves never turn it; for parked vehicles); a solid prop is reached from its edge. A
character set may be a package picture, `"pkg:assets/x.png"` (a still prop standing on its spot, bottom-centre). An area
may list `"spots"`: `[{ "id", "x", "y", "r", "event" | "text", "prompt", "when" }]` — places to inspect with A that have
no ROM trigger (a bench, a slide); `"prompts"`: `{ "0x40": "Video phone" }` for its device and inspect triggers; and
`"tint"`: an area's own colour wash, applied on entry. While the player has control and something is in reach, the
field shows `A  <prompt>` at the bottom. Objectives show only while the player has control.

**Battle tips.** An encounter may list `"tips"`: up to 6 × `{ "text" (≤ 36), "after": frames, "frames", "skipIf":
"moved" | "fired" | "charged" }` — short lines over the top of the battle that never pause it, each once, skipped if
the player has already done what it teaches.

### Conditions (exactly one test each)

| Condition | Status | True when |
|---|---|---|
| `{ "flag": F }` / `{ "notFlag": F }` | runs | The flag is set / not set |
| `{ "objective": id \| null }` | runs | That is the current objective |
| `{ "area": id }` | runs | Lan or MegaMan is in that area or Net |
| `{ "encounter": id }` | runs | That encounter has been won |
| `{ "bought": shopId }` | runs | Engine 1.8. Something from that merchant has been bought in this slot (per-slot stock records, section 13) |
| `{ "claim": id }` | runs | That reward has been given |
| `{ "chip": "Cannon A" }` | runs | Owned (at least one) |
| `{ "trade": id }` | runs | That trade has been done |
| `{ "chapter": id }` | runs | The current chapter |
| `{ "folderReady": true \| false }` | runs | The equipped folder holds a full 30 chips (the editor only saves owned chips) |
| `{ "item": id }` / `{ "keyItem": id }` | runs | Owned |
| `{ "zenny": { "min": n } }` | runs | |
| `{ "karma": "good" \| "neutral" \| "slight" \| "evil" }` or `{ "karma": { "min", "max" } }` | runs | The app's karma bands |
| `{ "all": [ … ] }`, `{ "any": [ … ] }`, `{ "not": … }` | runs | |

There are no expressions or scripts. A needed test that isn't listed gets added to the engine and documented.

---


### 6.2 Props from the games, dialogue layout (engine 1.4)

- **Object sprites as props.** A character set may be `rom:<game>/obj/<category>/<n>`: one of that game's map-object
  sprites (decoded on the device from the imported ROM, like NPC sprites). The placement's `anim` is the sprite's own
  sequence number (no facings). Needs `asset.romObject`. Used by pet.main for BN3's bed blanket (Lan asleep, waking),
  BN4's PET lying on the desk, BN6 smoke, flames, water and a beach ball.
- **`lift`** (placement, 0–96): drawn that many units above the floor (a PET on a desk, smoke over a roof).
- **`covers: true`** (placement): while the prop is visible, the map's own decor object at the same spot isn't drawn
  (the story's blanket replaces the room's empty one).
- **Bounces.** A `{ x, y }` entry of an `actorMove` / `playerMove` path may add `z` (0–96, height above the floor); the
  actor rises and falls along the leg. `speed` may also be a number of world units per frame (0.25–8). An object prop
  keeps its own sequence while it moves; `anim` with a number changes it.
- **Dialogue layout (F21).** Every story message is laid out before it shows, by the pixel widths of the font that draws
  it: native glyphs and spacing, never squeezed, tightened or cut. Each sentence starts on a new line, a page holds whole
  sentences where it can (three lines; two on a Yes/No question's last page), a wrapped sentence is balanced over its
  lines, and longer text simply takes more pages. A dialogue's stored pages are its authored page breaks; `"flow": true`
  marks them as a size limit only, so the app lays the whole text out as one paragraph. A flashing green arrow shows
  when the page can be advanced (app-drawn: no ROM copy of the games' indicator has been located).
- **Net prompts, talk and solids (engine 1.4, app 0.452).** A net `points` entry may carry `prompt` (a short label): the
  "A  …" prompt shows on the Net with the same reach and conditions as the action. A net's `talk` list
  (`[{ x, y, r?, event, prompt?, when? }]`) gives the net's own NPC standing there a story event. A placement on the Net
  may be `solid`.
- **Objective.** The current objective's text is shown in the PET menu, in its own box under the Zenny box, rather
  than over the field (owner, 16 Dec 2026).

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
| `enemies` | runs | 1–6 enemies. `virus`: any family in the app (`app:virus/<Family>`). `version`: the family's own versions (engine-catalog.json lists each, e.g. Mettaur 0–5). `col` 4–6, `row` 1–3. One enemy per panel. |
| `navi`, `variant` | runs | Any boss Navi in the app. The variant indexes the Navi's versions (HeatMan 0–4 = base, EX, SP, RV, BX); the validator knows each count. |
| `field` | runs | `normal`, `cracked`, `grass`, `ice`, `holy`, `poison`, `volcano`, `sea`, `magnet`, `metal`, `sand`, `lava`, `mixed` |
| `results` | runs | `win` and `lose` are required; `escape` is optional; `interrupt` with `outcome: exchange`. The value is an event, or `"retry"` (`lose` only): back to the last checkpoint. A `lose` event also restores full HP and the checkpoint position first. |
| `guest` | runs | A guest id, or `false` (the player's own Navi even while a guest is active). Default: the active guest, if any |
| `control` | runs | `"player"` (default), `"auto"` (the CPU plays the player's side — the BN4 Dark Soul driver on the battle folder's chips — and the player watches) or `"none"` (the player's side takes no input). Both turn the Custom Screen off |
| `friendly` | runs | Engine 1.6. `true`: a practice duel — a full battle with the normal folder and the encounter's HP, ended by the battle engine. No HP damage is kept afterwards, no ranking, rewards or drops, and nothing is deleted. `lose` may be an event (an offer to try again) rather than `"retry"`. Chapter 1's B01 (MegaMan vs GutsMan, 500 HP) uses it: a win plays Ms. Mari's interruption and the report once; a loss offers "Try again?". |
| `cues` | runs | Engine 1.5. Up to 12 mid-battle moments, each fired once, in order of listing, the first time its `when` holds: `{ "id"?, "when": { "frames": n, "enemyHp": n \| "50%", "playerHp": n \| "50%", "deleted": n }, "say": dialogue id?, "assist": chip name?, "end": "win" \| "lose" \| "interrupt"? }`. All `when` parts must hold (frames count battle time only; HP is "at or under"; `deleted` counts enemies deleted). `say` pauses the battle and shows the lines in the chatbox over it (A turns pages; nothing moves meanwhile). Then `assist` has a partner use that Navi chip on the player's side once (no folder or hand change — for a friend's Navi stepping in), and `end` finishes the battle with that result (no result screen; `interrupt` makes `results.interrupt` valid). A watched battle (`control` not `player`) never changes the player's karma. |
| `display` | runs | Navi battles only: a short name shown for the Navi (`"TorchMan"` for `app:navi/FireMan`). The model and attacks stay the Navi's own. |
| `retry.hp` | runs | `full` (default) or `keep` (the HP the battle started with) |
| `hp` | runs | `carry` (current HP, the default) or `full` |
| `objective` | runs | Becomes the current objective when the battle starts |
| `reward` | runs | A reward id given on a win, once per claim, shown on the RESULT screen, before the win event runs |
| `drops` | runs | `"rom"` (default: the enemies' own drop tables), `"none"`, or `{ "table": dropTable id, "mode": "replace" \| "add", "withReward": true }` (section 13) |
| `noCustom` | runs | Default `false`. `true`: no Custom Screen at the start, the gauge never fills, L never opens it. For scripted battles such as the Chapter 0 tutorial. |
| `noChips` | runs | Default `false`. `true`: nothing is drawn from the folder, the hand stays empty (no Dark Chips either), and no chip can be used, including PAs, Patch Card B+Left chips and specials. The folder itself is not changed. |
| `outcome` | runs / reserved | `{ "type": "deleteAll" }` is the default. `{ "type": "counter" }` runs: the first damaging hit by the player's side starts the enemies' counter, and the battle stops (result `interrupt`) when that counter attack finishes, hit or dodged; from that first hit neither side can be deleted until then (lethal hits leave 1 HP). Engine 1.8: before the first hit the player's side can be deleted (result `lose`, so `lose: "retry"` retries the battle). `{ "type": "scripted", "frames": 1–36000, "result": "interrupt" | "win" | "lose" }` runs: the battle ends with that result after so many battle frames (no result screen). `{ "type": "exchange" }` runs: the battle stops at the first completed exchange (MegaMan's first damaging hit, or an enemy attack finishing, hit or dodged); neither side can be deleted (a lethal hit leaves 1 HP); no result screen, no drops, and the HP the battle started with is kept; the result is `interrupt`. Reserved types: `survive` {frames}, `surviveUntil` {event}, `damage` {amount}, `protect` {target}, `escape`, `scripted` (a story loss), `multiPhase` {phases: [encounter…]}, `witnessed`. |
| `guest` | reserved | Who fights (section 5, guest) |
| `music`, `panels`, `objects` | reserved | Song; an 18-panel layout; rocks and cubes |

---

## 8. Saves, versions and compatibility

**Continuing with newer content.** A slot loaded with a newer version of its campaign and the same `saveSchema` records the
newer version from then on (it is written at the next save), so a later downgrade is detected. Install a chapter as a
new version of the same campaign ID; its slots continue from their hold through `continue`.

**Saves and packages are stored apart.**
- Every campaign (and every future expansion) has its own five slots: `pet.story.v1.<package id>.slot1–5`. Slot 1 of
  one campaign and slot 1 of another are different saves.
- **Legacy slots.** `pet.story.v1.slot1–5` (no package ID) belong to the development engine test only. Packages never
  read, migrate or delete them.
- Packages live in IndexedDB.
- Removing or updating a package never deletes a save. A failed save write keeps the previous save (`.bak`).

**Every save records** `package: { id, version, saveSchema }`, along with its chapter, current event and objective, flags, rewards and location. All of these are stored by ID.

**Loading a save** compares the save with the installed package:

Before a save is used, every reference in it is checked against the installed package: its location and checkpoint
location (area, Net), every return record (device, area, spawn, after-return event), the current event, the objective
and checkpoint objective, and the chapter. A save in the Net must have a way home, and a save on the human side must not.

| Case | Result |
|---|---|
| Same package and `saveSchema`, every reference resolves | Plays |
| Newer **content** (higher `version`), same `saveSchema`, every reference resolves | Plays; the slot is marked "(newer)" |
| Newer content, same `saveSchema`, something it points at is missing (a downgrade) | Refused and kept untouched: "Saved with pet.main 1.3.0, which has content 1.2.0 lacks. Install 1.3.0 or newer to continue it." The first problem is shown. |
| Older `saveSchema` | The migrations run in order on a copy, which is then checked. Clean: the slot shows "(update)"; on Continue the copy is written (the old save kept as `.bak`) and played. Not clean: refused, the original kept, the problem shown. |
| Higher `saveSchema` (made with a newer package) | Refused and kept untouched: "Saved with pet.main 2.0.0. Install 2.0.0 or newer to continue it." |
| Another package's save, or no package record | Refused and kept untouched |
| Package not installed | Story Mode says to import it. The slots stay. |

A refused slot can still be overwritten with a New Game, after a confirmation.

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
| `renameSpawn` | `{ area, from, to }` (return records) |
| `moveSpawn` | `{ area, at }` |
| `renameEvent` | `{from, to}` (current event, checkpoint, return records) |
| `renameChapter` | `{from, to}` |
| `renameDevice` | `{from, to}` (return records) |
| `renameNet` | `{from, to}` (locations) |

A step must exist for every schema step up to `saveSchema`, or the package is refused.

**Rules that keep saves working:**
- Never reuse or change a released ID.
- New content gets new IDs.
- Bug fixes edit contents only.
- Raise `saveSchema` and add a migration only when a released ID must change. There are no aliases: a rename is always a migration step, so old saves are rewritten once and the old ID can be dropped.

**Backups.** Settings → Story Mode → Export saves writes one JSON file (`pet-story-saves-<date>.json`) with every Story slot of every campaign. Import saves checks the file and each slot (format, shape, slot and campaign agree), refuses newer formats, asks before replacing, and writes through the safe slot write. A file that isn't a backup changes nothing. Both are independent of packages.

---

## 9. Asset references

A value is one of the following:

| Form | Points to | Examples |
|---|---|---|
| Bare ID | A record in this package (or a dependency) | `ev.ch1.wake` |
| `app:…` | Engine content | `app:actor/mom`, `app:virus/Mettaur`, `app:navi/HeatMan`, `app:field/grass` |
| `rom:<game>/…` | Decoded on the player's device from their imported ROM | `rom:bn1`…`rom:bn6/human/<group>/<map>`, `rom:bn6/net/<group>/<map>`, `rom:bn6/npc/<n>` (overworld sprite), `rom:bn6/mugshot/<n>` (portrait), `rom:bn6/song/<n>`, `rom:bn6/sound/<n>` (decimal or 0x hex) |
| `pkg:assets/…png` | A picture inside the package | [reserved] |

**Chips** are written `"<Name> <Code>"` exactly as the Library shows them (`"Cannon A"`, `"Recov10 *"`). Only folder chips (standard, Mega, Giga) are accepted.

**The engine catalogue** is `documentation/story/engine-catalog.json` (`tools/story_engine_catalog.mjs`): the engine
version and capabilities, built-in characters, virus families with each version's name, boss Navis with their
variants, every folder chip, every NaviCust program key (`"<id>.<variant>"`, used in rewards), battle fields, and the
songs and sounds the app already plays.

**The map catalogues** are `documentation/story/bn1-human-maps.json` … `bn6-human-maps.json` (54, 72, 54, 34, 41 and 38 maps), generated from the ROMs by `tools/story_catalogue.mjs`. They contain no graphics or text, only numbers. For every human map they list:
- its `rom:` reference;
- its exits, with each trigger's position and where the game sends it;
- its inspect points and jack-in points, with their Net destinations and positions;
- a floor spot;
- the map's own song;
- its walkable size (the measure the largest-version rule uses).

**The place registry** is `documentation/story/locations.json` (readable table: `LOCATIONS.md`), built by `tools/build_locations.mjs` from `data/story/locations.src.json`. It records, for each place, every game's version with its size, the chosen one and why, every door, and every arrival spot with how it was found.

Falzar and Gregar give the same numbers, as do BN3 Blue and White.

**ROM checks.** With `--rom` (once per game the package uses), the builder checks that every map reference decodes and that every spawn, placement and zone stands on the floor of its own game's map.

**Reusing assets.** Packages reuse the app's assets by reference. A PNG goes in a package only for something no imported ROM has.

---

## 10. Import, update and storage

### Settings → Story Mode (built; shown with the development switch until Story Mode ships)

Shows:
- the installed packages, each with title, version, required engine, dependencies and size;
- the slots that use each package, and the version it was updated from;
- What's new (the newest `changelog.md` entry);
- a Play choice (which installed campaign JACK IN opens);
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
The Story Mode engine is part of the app's offline files (`sw.js`; `tests/offline.test.mjs` fails if a module is
missing). Packages live in IndexedDB, ROMs in their own IndexedDB, saves in localStorage — never in the service-worker
cache, never uploaded. Checked: a full browser restart with no connection starts the app, loads the ROMs and the
installed campaign, continues a save, enters a battle and saves; an app update replaces the cache and keeps ROMs,
campaigns and saves.

### No package installed
Choosing Story Mode shows: "No Story Mode campaign installed. Import one in Settings → Story Mode." Cyberspace, Survival, NetBattle and everything else work without one.

### Picking the wrong file
- The source backup: "This is the editable source backup of a campaign, not an installable package. Choose the runtime package instead…"
- A damaged or non-ZIP file, or a package without its checksum list: refused, with the reason.

### Expansions (DLC) [specified, not authorized]
- Same importer, with `type: "expansion"`, its own ID, its own campaign.json, and `dependencies` on the main campaign.
- Optionally an `unlock` condition, read from the main campaign's save.
- Each expansion has its own five slots (`pet.story.v1.<id>.slotN`) and its own Navi assignments. It never writes the main campaign's saves.

---

## 11. Writing future chapters

### What ChatGPT's design documents should give, per chapter

1. **Chapter ID and title**, the volume, and the flags it starts from (what must already be true).
2. **Locations.** The town and building for each scene, by name ("Lan's room", "ACDC Elementary hallway"). Claude maps it to a Human World place (or a catalogue map) and its door and trigger numbers.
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
3. Run `node tools/pack_story.mjs <source> <out.zip> --rom <BN6> --rom <BN3> … --source-zip <backup.zip>` (one `--rom` per game whose maps the chapter uses). Fix every error and every warning.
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

**Source:** `examples/story-demo/` (version 1.2.0, saveSchema 3). It is original test content and not part of any story. It covers:
- 3 areas, 1 device, 1 Net with two zones, 2 placements (Dex only after Mom), a package character and built-in characters;
- dialogue by ID, conversations with cases, `call`, `if`, `ask` (Yes / No), an opening cutscene with fade and wait;
- an optional bed inspection that never changes the objective;
- a 3-virus battle with retry; an optional HeatMan training battle in its own zone, opened after the viruses, which asks
  first, keeps the objective on No, and gives its reward once (escape, loss and repeat wins give nothing more);
- a chapter, objectives, declared flags, `changelog.md`, and migrations 1→2→3.

**Build:** `node tools/pack_story.mjs examples/story-demo demo.engine-tour-1.2.0.zip --rom <BN6 .gba> --source-zip demo.engine-tour-1.2.0-source.zip`.

**Tests:**
- `tests/story-package.test.mjs`: unzip safety refusals; the demo packs, validates, compiles and passes the engine's
  scenario check; validator messages; version ranges; save assessment (migration chain, newer schema, newer content,
  same-schema downgrade to a missing event, broken return records, other campaign); five slots per campaign; the
  capability gate; source-backup and missing-checksum refusals; the demo's events (bed, Mom, Dex, trainer Yes / No,
  rewards once).
- `tests/story-battle.test.mjs`: noCustom and noChips in the battle engine, and ordinary Custom behaviour unchanged.

---

## 13. Chip economy (Checkpoints E1–E5)

Every save slot has its own chips, Library, Zenny, SubChips, programs, merchant stock and trades. Nothing in Story Mode
reads or changes the unrestricted Sandbox / Cyberspace inventory or Library, and nothing outside Story Mode gives Story
chips, programs or Zenny.

### Ownership and New Game
- New Game: the starter folder (`newGame.folder`, default the BN6 30-chip folder) is owned exactly, chip by chip and code
  by code, equipped as the slot's first folder and registered in its Library. Both Navi Customizer boards are unlocked and
  empty; no programs, no SubChips; `newGame.zenny` (default 0).
- Everything obtained (battle rewards, `grant`, shops, trades) goes to the pack and the Library. Nothing is ever put into a
  folder. The folder editor lists only owned chips, by exact code, and a folder may hold no more copies of a chip + code
  than the slot owns (each saved folder is checked on its own); the usual copy, Mega / Giga, Regular and Tag rules apply.

### Story Chip Library
- A chip entry is discovered the first time any code of it is obtained; every code is recorded. Discoveries are
  permanent: chips traded away stay discovered.
- Sections: StdChip, MegaChip, GigaChip, P.A.Memo (the game's LIBRARY screen; Story menu → LIBRARY). Unknown entries show
  as `--------`; each page shows its count and the screen the overall completion.
- A Program Advance joins the P.A. page the first time it forms on the Custom Screen.
- Rules and totals: `documentation/story/economy/library-rules.json`.

### Battle rewards and the RESULT screen
After a won battle the RESULT screen (BN6's window: delete time, busting level, GET DATA) shows each reward in turn — a
chip's own picture with its name, code and **NEW** (a chip the Library didn't have) or **NEW CODE** (a new code of a known
chip); Zenny; HP; SubChips, programs and items — and they are given when the screen closes, together with the battle's
result. A late, repeated or interrupted result gives nothing; a guaranteed reward is given once per claim ID, ever.

Which rewards:
1. **Guaranteed**: the encounter's `reward`, the first time its claim is given. That battle rolls no ordinary drop (the two
   never duplicate) unless `drops.withReward` is set.
2. **Ordinary** (every win, repeatable), by `drops`:
   - `"rom"` (default): the games' own drop tables (`data/story/drops.mjs`, decoded from the BN3–BN6 ROMs; each enemy uses
     its own game's table — the game the app takes it from). The roll is the games' own code: one enemy is picked from
     every enemy in the battle; MegaMan above 3/8 of max HP reads the table's first half, otherwise the second (which
     swaps most Zenny for HP); the busting level (S = 11) and a random 0–15 pick a tier; a random bit picks one of the
     tier's two rewards. A reward the app can't give (`!` in the data) gives nothing; it is never swapped for another.
   - `"none"`: no ordinary reward. Use it for tutorials and story battles (Chapter 0's).
   - `{ "table": id, "mode": "replace" }`: an authored `dropTable` instead; `"add"`: both.
3. No ordinary reward for outcomes `scripted`, `witnessed` or `escape`, for losses, or for escapes. A battle with no
   reward at all shows no RESULT screen.

Coverage of the original tables, per enemy, with every unavailable reward and the chips no enemy drops:
`documentation/story/drop-coverage.md` (and `.json`). BN1 and BN2 tables aren't decoded yet; their enemies drop nothing
unless the encounter gives a `dropTable`.

### Merchants
`{ "shop": id }` in any event (an NPC's `talk`, an inspect point, a Net zone) opens the Net's shop screen (the ROM's
backdrop, list window and ZENNY box) with the shop's stock: icon, name and code, price, stock left; below, the attack,
how many the slot has and the description; the chip's picture on the right. A asks "… for Nz? Are you sure?" (Yes / No).
- Prices per entry; `stock` per save slot (left out: unlimited).
- `when` on an entry: shown only while the condition holds — story progress, or postgame stock behind a postgame flag.
- Every purchase is recorded (`inventory.purchases`). SubChips stop at the carry limit.

### Trades
`{ "trade": { "id", "give": { "chips": { "Cannon A": 1 }, "zenny": n }, "get": reward id or { chips, zenny, programs,
subchips, items }, "repeat": false } }`. Done once per ID (unless `repeat`); refused, with nothing changed, when the slot
lacks what it gives or when a saved folder still uses the chips. Test the outcome with `{ "trade": id }`.

### Save fields (per slot)
`inventory.chips` { "Name Code": n }, `library` { chips: { Name: [codes] }, pa: [names] }, `zenny`,
`inventory.subchips` { have: { name: n }, max }, `inventory.programs`, `inventory.items`, `shops` { shopId: { entry:
bought } }, `inventory.purchases`, `trades`, `claims`. Saves from before revision 4 get these fields on load, with the
chips they own registered.

### Catalogs for campaign planning (`documentation/story/economy/`)
- `chips.json`: every Battle Chip — class, Library section and number, valid codes, element, MB, attack, rarity, source
  game, whether a folder may hold it, and the enemies (with busting levels) that drop each code.
- `drops.json`: every enemy version's original table (healthy and hurt halves) and the level tiers.
- `program-advances.json`: every recipe the battle forms, and whether the Library lists it.
- `programs.json`: Navi Customizer program identifiers and SubChip names.
- `library-rules.json`, `schemas.json`: what registers, and the record schemas (shop, reward, dropTable, encounter drops,
  trade).

### Not in this revision
- Story Mystery Data (`kind.mystery`) stays reserved; give its contents with `grant` until it runs.
- HP Memory doesn't exist: permanent HP comes only from Navi Customizer programs.
- Using a Story save's build in Sandbox, Survival or other modes (deferred by the owner).
- The games' reward modifiers (a Navi stat that forces Zenny or a chip) are decoded but no program gives them.


## Net random battles (engine 1.7)
A Net record may hold `"random": { "encounters": [encounter ids], "rate": 1–31, "when": condition }`. While MegaMan
moves freely on that Net and the condition holds, every 0x40 moving frames a check runs, as the games do (BN6
sub_80AA4C0): `(random 0–31) < rate` starts one of the encounters (default rate 4). Nothing rolls in an event, dialogue,
cutscene lock, scripted move or forced zone approach, nor within 48 units of an active zone (a staged scene ahead). Each
encounter keeps its own `results`, rewards and drops; a random win never sets another encounter's record.


## Engine 1.9 additions (Phase 4K, 21 Dec 2026)

- Device record: `jackInWhen` (condition), `jackInCall` (dialogue id) or `jackInEvent` (event id). Needs `field.rJackIn` and a `net`.
  Compiled: `devices[id].r = { when, event }`; without `jackInEvent` the engine writes the event: input lock, the player's
  `jackIn` animation, the call, unlock, `jackIn`. R in Real World free movement uses the same reach and line of sight as A,
  limited to device triggers and spots that name a device. No target, or `jackInWhen` false: nothing happens.
- `anim` op: `"anim": "jackIn"` plays the actor set's jack-in sequence.
- Net record: `hideNpcs: [{ x, y, r?, when? }]` (needs `net.hideNpcs`): the map's own NPCs within r (default 8) of x, y are
  hidden, untalkable and not solid while `when` holds.

## Engine 1.19 additions (28 Dec 2026)

Every field is optional and off unless an encounter or command names it. Packages for 1.18 and before run unchanged.

**Battle movement: `move: "boost"`** (needs `battle.move`), on an encounter or on one of its `phases`. MegaMan (or the guest) steps in 3 + 3 = 6 frames
(2 + 2 = 4 in engine 1.19) instead of 4 + 4 = 8. Order: the phase's value, else the encounter's, else normal; a phase says `"standard"` to turn the encounter's off. It is worked out
fresh each time a phase starts, so a retry, a restart and Continue all give it back, and it lives in the battle only: nothing is written to the slot, the
Navi Customizer or the simulator. Ice, chips, buster, charge, foes and the map keep their speeds. The engine reads a second source, `patch.moveBoost`, set by
the MegaBooster program (1.20): with both on, a step is still 6 frames. Speed+1 is as it was.

**Guest charge: `guestCharge: 1–500 | "native"`** (needs `guest.charge`), on an encounter or phase with a `guest`. The damage of his own charge attack for that battle;
timing, animation and reach stay his. `"native"` is BN6's own rule (base + step × Attack; ProtoMan 60 + 20 × level, 80–160). Without it: `stats.chargeDamage`, else the app's rule as before.

**Shield in place of the aura: `shield: { hp, replace: true, label?, color? }`** (needs `battle.shieldReplace`; LifeVirus only, no `regen`, not in cues). While the shield has HP the boss's own aura
is off and can't come up; every hit counts against it, however small, and the hit that breaks it goes no further. At zero his ordinary aura returns, with its usual 100 threshold.

**Won by one kind of hit: `outcome: { "type": "strike", "by": [kind…], "text"? }`** (needs `battle.outcome.strike`). `results.interrupt`, or the next phase, as soon as a hit of a listed kind takes HP
from the boss. A hit that a shield, bar, aura or invulnerability stops doesn't count, nor does the hit that breaks one. Other hits do their damage, but can't delete him. It settles once.

```json
{ "navi": "LifeVirus", "phases": [
  { "guest": "t.guest.life", "guestCharge": 100, "foe": { "hp": 1000 },
    "shield": { "hp": 300, "replace": true, "color": "purple", "label": "BARRIER" },
    "outcome": { "type": "strike", "by": ["sword"], "text": "Reach him with a sword!" }, "then": "t.ev.between" },
  { "foe": { "hp": 1000 }, "hp": "full", "emotion": "synchro", "move": "boost" } ] }
```

**Elevators** (needs `cmd.elevator`): folder `elevators/`, kind `elevator`.

```json
{ "tower.lift": { "name": "Elevator", "ask": "Which floor?", "cancel": "Nowhere", "floors": [
  { "id": "f1", "label": "1F - Lobby", "area": "tower.lobby" },
  { "id": "f50", "label": "50F - Block B", "area": "tower.b", "when": { "flag": "KEY" }, "closed": "It needs a key card." } ] } }
```

- `floors`, 2–24, bottom to top, one area each. A floor whose `when` fails says `closed`; without `closed` it isn't listed. `sounds: { up, down, arrive }` replaces BN6's (`rom:bn6/sound/<n>` or `null`).
- `{ "elevator": { "id": "tower.lift", "party"?: [placements or characters, up to 3] } }`, the last command of an ordinary `interact` event at the call button. Floor list (B or `cancel` leaves), the doors
  open, everyone walks in, the doors close, travel sound and the floor's name on black, the doors open, everyone walks out, the doors close. The arrival is saved like any other area change.
- Rooms with a known door (`DOORS`, src/story/elevators.mjs): BN1 2/2, 2/3, 2/6; BN2 1/2, 1/5, 7/1–7/11; BN3 2/1, 2/3, 6/1, 6/2, 6/4, 6/5; BN4 5/1, 5/3; BN5 1/2; BN6 5/0, 5/1. Another room: give the floor
  `door: { x, y, w, h, s, split, z? }` in map pixels (`s` −0.5, 0 or 0.5 is the wall's slope), or a `spawn`, which arrives with no doors moving.
- The button's spot: centre it about 10 units in front of the door with `r` 24 or more. Riders step out about 34 units from the door, so a smaller one leaves them just out of reach.
- Companions step out beside the player and never block the button. A missing sound (no BN6 ROM) or mute leaves the ride silent, with the same timing. Put each floor's ROM in `requires.roms` as for any map.
- What the games have and what the app adds: documentation/audit/2026-12-28-elevators.md.

## Engine 1.18 additions (28 Dec 2026)

Every field is optional and off unless an encounter, guest or command names it. Packages for 1.17 and before run unchanged.

**Encounters**
- **`phases: [ … ]`** (2–6; needs `battle.phases`). Each phase is a battle of its own: the encounter's shared fields, then the phase's (`navi`, `foe`,
  `guest`, `outcome`, `cues`, `hp`, `emotion`, layers…). `then: <event>` plays before the next one; `bossHp: "carry"` keeps the same boss's HP (default
  `"full"`); `hp: "full" | "carry"` is the player's. `results` (win, lose), `reward`, `drops`, `retry` belong to the encounter: one win, one reward, at
  the end. A phase is over on a win or its objective; its boss isn't deleted unless `spare: false`. The phase reached is saved with the slot as soon as
  the one before is over: `lose: "retry"` fights it again, a `lose` event may offer `{ "encounter": id }`, and Continue goes back to it. The scene `then` is
  played again after a restart unless it has its own `checkpoint`. `{ "phase": { "encounter": id, "to": n | null } }` (needs `cmd.phase`) sets where it goes on.
  Put the `encounter` command last in its event.
- **Layers** (needs `battle.layers`), on the boss (or the first virus): **`shield: { hp, label?, color?, weak?: [kind], regen?: { after, times? } }`**, a separate layer with
  its own HP and bar (the hit that breaks it goes no further); **`bars: [{ hp, color? }]`**, further HP bars; **`bar: true`**, his HP as a bar;
  **`invuln: { frames? }`**; **`finisher: { by: [kind], text? }`**, the only hits that take the last HP. Colours: green, purple, blue, red, yellow. Kinds:
  `buster`, `charge`, `sword` (chips and sword charges), `chip`, `pa`, `navi`, an element, `none`, `chip:<Name>`. The foe's own aura comes first, then the shield, then HP.
- **`outcome: { "type": "survive", "frames" }`** and **`{ "type": "damage", "amount" }`**: `results.interrupt` when met. Foes keep 1 HP.
- **Cues** (needs `battle.cueFoe`): `when.shieldBroken: n`, `when.bar: n`; actions `heal: n | "50%"`, `shield: {…} | null`, `invuln: frames | true | 0`.
- **`emotion: "synchroStart"`**: Full Synchro at the start, used up as always. (`"synchro"`, 1.17, holds it.)
- **`foe.steady: true`** (needs `battle.steady`): hits don't make the boss flinch. **`retry: { "at": "here" }`**: a loss leaves the player where he stands. **`music`**: `rom:<game>/song/<n>`.

**Guests**
- **`navi: "app:navi/<any playable Navi>"`** (needs `guest.navi`; the list is `GUEST_NAVIS`): his own battle and Net sprites, emotion window and charge attack. A Navi whose ROM
  the player hasn't imported can't be drawn: list it in `requires.roms`. **`stats: { attack, speed, charge: 1–5, custom: 1–10, chargeDamage: 1–500 }`** (needs `guest.stats`).
- **`lock: [menu items]`, `jackOut: "allowed"`, `blocked: text`** (needs `guest.rules`). Without `jackOut` a guest can't jack out, as before.
- **`human: <character>`, `set`** (needs `guest.human`): a person walks the Net with his own walk and run. No HP box, no random viruses. An encounter then uses the player's own Navi unless it names a guest.

**The player's Navi away**: campaign **`partnerAway: [{ when, say? }]`** (needs `field.partnerAway`). While one holds: L opens a window with only the text ("The PET is
empty..."), R and `jackIn` (except `operator: "other"`) do nothing more, MegaMan is greyed out in the PET and its box shows no Navi. Nothing he owns is touched. It ends by itself when the condition does.

**Cutscenes**
- **`anim`** also takes `ready`, `brace`, `buster`, `hurt`, `thrown`, `fallen`, `leap`, `crouch`, `slash`, `guard`, `signal`, `punch`, `sit`, `rise`, `shock` (needs `cmd.navipose`). Which character has which: `src/story/poses.mjs`. One he lacks: he stands.
- **Moves**: `speed: "skate"` (Lan's run), `free: true` (straight to each point, any of the eight facings; without it people keep to the screen diagonals), and with a numeric speed `gait` or `pose` (what he shows) and `trail: true` (needs `cmd.moveFree`). Turning mid-walk keeps the step.
- **`fx: { id, actor | at, lift?, flip?, follow?, wait? }`**, **`shake: { frames, power? }`**, **`flash: { color?, frames? }`**, **`vanish: { actor, style: delete | warp | digitize | fade | blink, appear? }`** (needs `cmd.fx`). Effects: explosion, blast, smoke, spark, burst, impact, scatter, slash, spin, electric, lightning, data, dark, beamIn, beamOut, ring.
  Someone vanished stays gone until shown or the area is entered again; give the placement a `when` for good.

## Engine 1.17 additions (28 Dec 2026)

- **Encounter `outcome: { "type": "volleys", "count": n }`** (needs `battle.outcome.volleys`; a virus battle of Gunners): each attacker counts
  once, when its volley has been fired to the end with the player's side standing (it then withdraws) or when it is deleted first.
  After `count` of them: `results.interrupt`. A lethal last shot is a loss. No RESULT screen, no drops.
- **`outcome: { "type": "half", "percent": 1–99 }`** (needs `battle.outcome.half`; a Navi battle): the boss's HP stops at that share of his
  maximum (story strength included) whatever the hit; reaching it with the player's side standing gives `results.interrupt` once.
- **`emotion: "synchro"`** (needs `battle.emotion`): Full Synchro for this battle only. Nothing uses it up or replaces it; each eligible chip
  gets the game's normal double, once. It is part of the battle, never of the save: put it on every encounter that needs it.
- **`foresight: true`** (needs `battle.foresight`): the panels of the boss's next blow are lit while he winds up. Known for JapanMan. His
  attacks and their timing don't change.
- **`spare: true`** (needs `battle.spare`): the boss at 0 HP is beaten, not deleted. The battle ends as `win` without the deletion or RESULT.
- **Films** `nightmare`, `spear1`, `spear2`, `pin`, `pushback`, `zero`, `cyberblade`, `tricyber`, `tristrike`, `helmet`. Those on the battle field use the
  player's own ROM sprites (JapanMan: BN3) and change nothing. A film that can't be drawn is noted and the event goes on.
- **Placement `mirror: true`** (needs `placement.mirror`): a game-object prop turned the other way.

## Engine 1.16 additions (27 Dec 2026)

- **Net record `gates: [{ id, x, y, z?, to, at?, when? }]`** (needs `net.gates`): a gateway pad of the shared Cyberspace that stands while
  `when` holds and leads to another Net record. `at` is the landing point; without it the target's `spawn`, which must then be a point.
  Arriving runs the target's `onEnter`. The way home (the device jacked in from) stays the same.
- **Net record `onLink: <event>`** (needs `net.onLink`): runs after walking in from another map over an ordinary link. Not on jack-in, not on
  arrival by a gate and not on Continue. Useful for a checkpoint.
- **naviEvents `maps: [net, …]`** (needs `field.naviEventMaps`): the event spans these Nets, the device's own among them. The links and gates
  between them stay open; every other way out gives `leave`. A save on any of them counts as in place.

## Engine 1.15 additions (27 Dec 2026)

- **`{ "film": { "id": "<name>" } }`** (needs `cmd.film`): a full-screen moment drawn by the app. `depart`, `missed` (a station passes without
  stopping), `gauge`, `tunnel` (both trains, the tilt, the pass), `fightersword`. Readable muted. The event goes on when it ends.
- **`app:train/car1`, `car2`, `cab`** as an area's map (needs `area.train`); the area's `train: { flags }` names the flags that move the
  levers and beacons. Seats and solid parts come with the rooms.
- **Placement `look: [[dir, frames], …]`** (needs `placement.look`): turns the character through the list, over and over. Condition
  `{ "looking": { "actor": placement, "dirs": [n, …] } }` is true while they face that way.
- **Encounter `outcome: { "type": "rescue", "hits": 1–5 }`** (needs `battle.outcome.rescue`): the boss can't be hurt; hitting the bug behind
  him while it is marked counts. Roll being hit is a loss. **`{ "type": "defend", "cycles": 1–5 }`** (needs `battle.outcome.defend`): stay
  standing until that many dice are resolved; a die shot down counts at once. Both need `results.interrupt` (objective met) and
  `results.lose`; they never end as a win by HP.
- **Encounter `foe: { hp?, damage?, volleys? }`** (needs `battle.foe`, a navi battle): the story's own strength for that boss. HP 1–9999;
  damage 10–200 percent of the game's; `volleys` 1–9 NumberBall rounds in a row (NumberMan). Left out, the game's own values.
- **Guest `navi: "app:navi/GutsMan"`** (needs `guest.partner`): a partner Navi with their own folder and HP.

## Engine 1.14 additions (27 Dec 2026)

- **`anim` takes `"prone"` (face-down) and `"kneel"`** (needs `cmd.poses`): the actor holds that view of its own sprite, on the same
  floor point. In the table (`POSES`, src/story/cine.mjs) so far: MegaMan's net sprite `rom:bn6/npc/55`. A sprite without the
  view stands. To knock someone down: `screen: "black"`, `anim` prone, `wait`, `screen: "field"`, `wait`, `anim` kneel, `wait`, stand.
- `outcome: { "type": "counter" }` ends a battle after the enemies answer the first landed hit, by design. Use it only for a
  battle meant to be cut short.

## Engine 1.13 additions (27 Dec 2026)

- **Campaign `naviEvents: [{ id, when, guest?, device, blocked, leave?, points: [{ when?, at }] }]`** (needs `field.naviEvent`):
  while `when` holds the player stays on the device's Net as `guest` (none: their own Navi). No voluntary jack-out (`blocked`
  says why) and no way off its map (`leave`). A save found elsewhere, without a way home, or with another Navi is put back on
  Continue at the first point that holds, and saved. Flags, inventory, rewards, folders and HP are kept. `when` must not use `area`.
- Any active guest blocks voluntary jack-out, with or without a `naviEvents` entry. `jackOut: "force"` still works.
- **`blocked`** on an area or exit (needs `exit.reasons` for the new forms): text; `[{ when?, say }]`, the first that holds;
  or `false` for silence (no line, no turn, only the map's own collision).
- **Portrait `app:navi/normal/<null|heat|aqua|elec|wood>`** (needs `asset.naviFace`): Normal Navi in that colour program's
  colours. ROM portraits of the visor Normal Navis (BN4 73–74, BN5 55–57, BN6 62–64) take their own NPC sprite's colours.

## Engine 1.12 additions (24 Dec 2026)

- **`{ "jackIn": id, "operator": "other" }`** (needs `cmd.jackInOperator`): someone other than Lan sends the Navi. The
  connection tunnel plays alone, with no throw, and Lan can stay hidden. Without it (or `"lan"`) a visible Lan throws as before.

## Engine 1.11 additions (Phase 4L, 22 Dec 2026)

- **`ask.default: "no"`** now reaches the compiled event (1.8 documented it; the compiler dropped it, so No never started selected).
- **Placement `hold: true`** (object props): the prop rests on its first frame; an `anim` command with a number above 0 plays
  it, 0 puts it back to rest. A number the object has no sequence for plays its only one.
- **`effects[].music`** on an area: `rom:<game>/song/<n>` while the effect's condition holds (an alarm). Without it an area
  plays `music`, else its own map's song from the ROM. An event's `music` holds until the event is over; then the field's returns.
- **E-Mail** is a START menu item (`menuLocked` / `menu` name `email`). The PET and the `mail` command open the same inbox.
  `date` (or `subject`) is the list's first column, about 11 letters wide. Opening the list changes nothing.
- **Scripted walks** (`actorMove`, `playerMove`) use the sprite's own walk or run for the direction of travel; a sprite with
  none gets an app-made step. `speed` as a number is a glide with no steps.
- **A completed jack-out** (Lan's own or `jackOut`) restores the player's Navi to full before the slot is saved. A guest's does not.
- **Jack-in** from a visible Lan plays his throw and the connection tunnel. From a black screen, or for a guest, it is direct.
- An `onEnter` event still waiting when Lan has already left that area is dropped.

## Engine 1.10 additions (Phase 4K, 21 Dec 2026)

- Objective: `hints: [{ when?, lines: [first, second?], self? }]` (needs `field.partnerHint`). A fresh L in free movement shows
  the first entry whose `when` holds — MegaMan's portrait in the Real World, Lan's on the Net; `self` uses the controlled
  character's own (a thought, partner out of reach). A second press after closing shows `lines[1]`. Without hints: the
  objective text. B closes. Campaign `hintFaces: { human, net, humanSelf, netSelf }` names the portraits.
- Objective: `panel` — a short complete action shown in the PET's Objective box when the full text does not fit.
- Campaign `mail: { id: { from, date?, face?, pages, when?, readFlag?, onRead? } }` (needs `pet.mail`): listed under PET →
  E-Mail while `when` holds. Finishing the last page sets `readFlag` once and queues `onRead` the first time only; B before
  the end changes nothing. Command `{ "mail": id }` opens the same message from an event (the bedroom computer).
- Area `effects: [{ when, backdrop?: "#rrggbb", tint?: { color, alpha } }]` (needs `area.effects`): the first that holds
  sets the colour behind the map and a veil over the world (never over dialogue, portraits or menus).
- Placement `layer: "under" | "over"` and `alpha` (needs `area.effects`): drawn behind the whole map (seen only where it is
  open) or above every character; `alpha` for translucent smoke.

## Engine 1.20 additions (30 Dec 2026)

Every field is optional and off unless a package names it. Packages for 1.19 and before run unchanged, except that `move: "boost"` is now 3 + 3 frames.

**MegaBooster** (`app:MegaBooster.0` in rewards and conditions): an app-made Navi Customizer program, a yellow T of four blocks, on the command line. A battle step takes 3 + 3 frames
while it is fitted, for every playable Navi. It is in the list for the Sandbox and Survival; a story slot has it only from a reward. Condition `{ "equipped": "app:MegaBooster.0" }` (needs `cond.equipped`):
any program, on either page.

**Battles**
- `hand: { first?: [chip names, up to 4], reload?: true }` (needs `battle.hand`): those chips are in the first hand; a used-up folder is shuffled and dealt again.
- `carry: true` on a phase after the first (needs `battle.carry`): only the chips the phase before left, its emotion, and SharkMan's unbroken decoys.
- `passive: true` on a virus battle (needs `battle.passive`): practice targets that never move or attack.
- `outcome: { "type": "attacks", "count": 1–5 }` (needs `battle.outcome.attacks`; StoneMan): settled as `results.interrupt` once he has done that many rock falls and MegaMan still stands. With `foresight` the
  panels light 70 frames ahead.
- `outcome` strike also takes `shieldText` and `brokenText`: the line shown while the shield is up, and as it breaks.

**The Net**
- `exact: true` (needs `net.exact`): the map named, not the shared Cyberspace's replacement for it.
- `lanes: [{ id, x0, y0, x1, y1, rest, warn, hot, offset?, ease?, when?, event }]` (needs `net.lanes`), up to 12: quiet for `rest` frames, lit for `warn`, erupting for `hot`. Someone standing in an eruption runs `event` (a miss);
  each miss adds `ease` frames of quiet, up to four times. They keep time only while the player is free to move.
- A `jackIn` by a cutaway in another place keeps the device's own area and `returnSpawn` as the way home.

**Characters and scenes**
- `sets: { "field": "rom:bn1/npc/N" | "rom:bn2/npc/N" }` (needs `asset.oldNpc`; that ROM in `requires.roms`); `colors: { "1"–"15": "#rrggbb" }` (needs `asset.colors`) recolours a character's palette.
- `move` speeds up to 400 (above 8 needs `cmd.moveFast`): a dash, or a cut to a new mark behind black.
- Poses slam, fists, hover, glide, lunge, shoot, beam (needs `cmd.navipose20`); films timetrial, license, counterswing, neckstrike, nearmiss, barriershield, assault, meteorfall, satellites, satellitesarm, satellitesoff,
  knightflicker, crossing, zcannon, severance, herculescup, finsplit, overshoot, turnmemory, wallcrash (needs `cmd.film20`; `src/story/films2.mjs`).
- `partnerAway` entries take `event` (needs `field.partnerAwayEvent`): it runs once the empty window is closed.
- A condition on `area` inside an event tests the place where the event began, not where a `transfer` in it has led.
