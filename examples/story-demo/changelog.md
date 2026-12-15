# Engine Tour (demo) — content changelog

Independent of the app's version history. Content version = manifest "version"; save version = manifest "saveSchema".

## 1.2.0 (saveSchema 3)
- The bed is optional and never changes the objective; the first objective is "Talk to Mom downstairs".
  Migration demo.mig.2-3 moves saves on the old first objective (demo.obj.look) to demo.obj.mom.
- The HeatMan training program has its own spot in Lan's HP, away from the route, opens after the viruses are cleared,
  and asks first (Yes / No). Declining keeps the current objective. Escaping and retrying never repeat its reward.
- The virus encounter no longer leads into the training battle.

## 1.1.0 (saveSchema 2)
- Renamed flag DEMO_SAW_BED → DEMO_LOOKED and objective demo.obj.start → demo.obj.look (migration demo.mig.1-2).
- Added the optional training Navi (demo.enc.trainer).

## 1.0.0 (saveSchema 1)
- First version.
