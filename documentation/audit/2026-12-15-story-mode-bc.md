# Story Mode — Checkpoints B and C (branch story-preview, 15 Dec 2026)

Development preview only. Not released: no version bump, no service-worker change, nothing merged into main.

## What runs

- **Human World maps (B1).** BN6's towns use the Internet's map engine with their own tables for groups below 0x80:
  `initMapTilesState_803037c` → `off_80329A8`, `decompressCoordEventData_8030aa4` → `pt_8033530`, 256-colour tiles.
  `decodeMap` takes `src.groupBase` and `src.bpp8`; `mapJackIns` / `jackInDest` read each map's jack-in list (checked at
  0x8034CF6) and the destination records (`byte_80984C8`, 20 bytes). Registry `overworld.sources.bn6f/bn6g.human`, located
  by `tools/locate_bn6_human.py` (Gregar by ROM search). Lan's room PC → record 1 = BN6 Lan's HP 0x88/0 at (-178, -14, 0).
- **Storage profiles (B2).** `src/ui/kv.mjs`: the folders, Navi Customizer boards and karma keys go to the active Story
  slot while one is active; otherwise plain localStorage, as before.
- **Human field (B3).** `src/story/human.mjs` on top of the net's `createWorld` / `stepWorld` / `drawWorld` (the game runs one
  player-object code for both worlds). Areas are logical: `data/story/dev/areas.mjs` (development only).
- **Session, saves, events (C1).** `src/story/runtime.mjs`, `save.mjs`, `script.mjs`, `validate.mjs`; Story's own Net
  destinations in `data/story/net.mjs`; development scenario `data/story/dev/scenario.mjs`.
- **App (C2).** Mode → JACK IN: Cyberspace Mode or Story Mode (shown only with Settings → DEVELOPMENT → Story Mode preview;
  `?dev=story` turns it on).

## Records

| Record | Where | Fields used now |
|---|---|---|
| Area | `areas[id]` | name, source {game, group, map}, music, spawns, exits {trigger: {to, spawn} or {blocked}}, blocked, objects {0xF0+n: {id, text}}, inspectDefault, devices {0x40+n: id}, actors [{id, at, talk, when, priority}] |
| Device | `devices[id]` | area, access, net (logical Net ID), returnSpawn |
| Net destination | `data/story/net.mjs` | game, group, map, spawn ('rom' = the game's record, or {x, y, z, dir}), jackInRecord, dir |
| Actor | `data/story/actors.mjs` | name, sets {age: {game, npc} or {standIn}}, face {game, id} |
| Scenario | `scenario` | start, objective, objectives {text, hint}, inspect, devices, onEnter, net {onEnter, zones, exits, jackOut, afterReturn}, encounters, events |
| Encounter | `encounters[id]` | kind, enemies [family, version, col, row], field, results {win, lose ('retry' or event), escape}, retry, noCustom, noChips (both default false) |
| Event | `events[id]` | `do: [ops]` or `cases: [{when, do}]` |

Ops run now: say, flag, objective, grant (once per claim ID), checkpoint, encounter, jackIn, jackOut, transfer, face, wait,
fade, music, sound, if, end. Named for later (validated, reported if reached): actorMove, playerMove, camera, guest,
restrict, passcode, transform, lock, choice. Conditions: flag, notFlag, objective, area, encounter (won), claim, chip, all,
any, not.

### Authoring example

```js
'shop.talk.clerk': { id: 'shop.talk.clerk', cases: [
  { when: { claim: 'shop.claim.coupon' }, do: [{ say: [['Clerk: Enjoy your', 'BattleChips!']] }] },
  { do: [{ say: [['Clerk: Here, a coupon', 'for a new customer.']] },
         { grant: { claim: 'shop.claim.coupon', items: { coupon: 1 } } }, { checkpoint: true }] }] },
```

## Saves

Key `pet.story.v1.slot<n>` (n = 1–5), with `.bak` and a transient `.tmp`; `pet.story.last` remembers the slot. Format
`pet.story` version 1: campaign, chapter, event, objective, flags {story, mission}, claims, encounters, inventory {items,
keyItems, passcodes, purchases, mystery, chips, programs, subchips}, zenny, pet {folders, navicust, karma}, navi {primary,
hp}, guest, transformation, displaced, location {mode, human, net}, returnStack, checkpoint, playtime, savedAt, app.
A slot is written only at commits (checkpoint ops, START → SAVE); flags, grants, location and return stack go together.
Writes: `.tmp` → read back → old to `.bak` → key. A damaged key falls back to `.bak`; a newer format is refused and never
overwritten. Migrations: `migrate()` (none yet).

## Known limits

- Only BN6 human maps (BN4 / BN5 later: the source record already carries the game).
- Town map objects (trees, RoboDog, cars) aren't drawn: `<Town>_SpawnMapObjectsForMap` isn't read for groups below 0x80.
- The ROM's own human-map text (signs, inspect lines) isn't read; the development areas carry test text.
- No young Lan sprite in BN6: school-age Lan stands in (owner, 15 Dec 2026).
- noCustom / noChips are recorded on a story battle but the engine doesn't act on them yet.
- Folder copies are limited per folder by owned counts; ownership isn't shared across the three folders yet.
- Guest Navis, transformations on Board 2, passcodes, area restrictions and the cross-mode loadout picker are data and
  save fields only (`detachedLoadout()` exists for the picker).
- Leaving Story Mode by the battle's quit button drops progress since the last save.

## Rollback

Delete the branch (nothing merged or pushed). Story data uses only new keys (`pet.story.*`), so earlier builds ignore it.
