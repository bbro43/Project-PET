# A browser "monkey player" for the whole app in the cyberworld: random keys (D-pad holds and taps, A, B, START, L, R),
# so it talks to NPCs, opens shops, takes mystery data, walks into battles and opens and closes the PET menu while
# moving. Battles are ended by the tool after a few seconds (a win, now and then a loss, which jacks out; it then jacks in
# again). Reports page errors and states the app gets stuck in. Needs Playwright and Chrome; serve the repo first:
#   cd <parent of repo> && python3 -m http.server 8765
#   python3 tools/bmonkey.py SECONDS SEED ROM...
import asyncio, sys, random, time
from playwright.async_api import async_playwright

SECS, SEED, ROMS = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3:]
KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
STATE = """(() => { const w = __pet.world(), s = __pet.state();
  return JSON.stringify({ w: !!w, s: s ? s.phase : null, msg: !!w?.msg, pet: !!w?.pet, petSub: w?.pet?.sub || null, shop: !!w?.shop, fade: !!w?.fade,
    at: w ? [w.game, w.group, w.mapNo, Math.round(w.x), Math.round(w.y), w.z] : null, hp: w?.hp ?? null,
    menuShown: !document.querySelector('#menu')?.hidden, screen: [...document.querySelectorAll('section,div.screen')].filter(e => !e.hidden && e.id).map(e => e.id).slice(0, 6) }); })()"""

async def main():
    rnd = random.Random(SEED)
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        pg = await (await b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True)).new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: m.type == 'error' and errs.append('console: ' + m.text))
        await pg.goto('http://127.0.0.1:8765/Project-PET/#debug'); await pg.wait_for_timeout(1800)
        await pg.set_input_files('#rom-input', ROMS); await pg.wait_for_timeout(7000)
        await pg.click('#jackin'); await pg.wait_for_timeout(800)
        t0 = time.time(); same, last, issues, counts, battleAt = 0, None, [], {}, None
        while time.time() - t0 < SECS:
            st = await pg.evaluate(STATE)
            import json; S = json.loads(st)
            if not S['w'] and not S['s']: # jacked out (a loss): jack in again
                counts['jackins'] = counts.get('jackins', 0) + 1
                try: await pg.click('#jackin', timeout=3000)
                except Exception: issues.append('cannot jack in again: ' + st)
                await pg.wait_for_timeout(800); continue
            if S['s'] and S['s'] not in ('win', 'lose'): # in a battle: end it after a few seconds
                if battleAt is None: battleAt = time.time(); counts['battles'] = counts.get('battles', 0) + 1
                if time.time() - battleAt > rnd.uniform(2, 6):
                    lose = rnd.random() < 0.1; counts['losses' if lose else 'wins'] = counts.get('losses' if lose else 'wins', 0) + 1
                    await pg.evaluate("(l => { const s = __pet.state(); if (!s) return; if (s.phase === 'custom') return; if (l) s.player.hp = 0; else s.enemies.forEach(e => { if (e.kind !== 'coil') e.hp = 0; }); })(%s)" % ('true' if lose else 'false'))
            else: battleAt = None
            for k in ('msg', 'pet', 'shop'):
                if S[k]: counts[k] = counts.get(k, 0) + 1
            sig = (S['s'], S['msg'], S['pet'], S['petSub'], S['shop'], S['fade'], tuple(S['at'] or ()), tuple(S['screen']))
            same = same + 1 if sig == last else 0; last = sig
            if same == 60: issues.append('no change for 60 steps: ' + st); same = 0
            # one input segment (on the Custom screen, START — its OK — more often, so battles don't sit there)
            r = rnd.random()
            if S['s'] == 'custom' and rnd.random() < 0.3: await pg.keyboard.press('Enter'); continue
            if r < 0.55: # walk: hold one or two arrows, maybe run
                ks = rnd.sample(KEYS, rnd.choice([1, 1, 2])) + (['z'] if rnd.random() < 0.4 else [])
                for k in ks: await pg.keyboard.down(k)
                await pg.wait_for_timeout(rnd.randint(80, 900))
                for k in ks: await pg.keyboard.up(k)
            elif r < 0.75: await pg.keyboard.press('x')          # A
            elif r < 0.85: await pg.keyboard.press('z')          # B
            elif r < 0.91: await pg.keyboard.press('Enter')      # START (and Custom OK in battle)
            elif r < 0.96: await pg.keyboard.press(rnd.choice(KEYS))
            else: # A while walking
                k = rnd.choice(KEYS); await pg.keyboard.down(k); await pg.keyboard.press('x'); await pg.wait_for_timeout(200); await pg.keyboard.up(k)
            await pg.wait_for_timeout(rnd.randint(20, 150))
        print('counts', counts)
        for i in dict.fromkeys(issues): print('ISSUE', i)
        for e in dict.fromkeys(errs): print('ERROR', e)
        await b.close()
asyncio.run(main())
