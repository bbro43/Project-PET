importScripts('./release.js');
const { app, assets } = self.PROJECT_PET_RELEASE;
const scope = self.registration.scope;
// Cache names from every release use these prefixes so older caches can be removed.
const prefixes = ['signal-yard:' + scope + ':', 'project-pet:' + scope + ':'];
const cacheName = prefixes[1] + app + ':assets-' + assets;
const shell = [
  '', 'index.html', 'release.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'src/ui/app.mjs', 'src/ui/render.mjs', 'src/ui/gait.mjs', 'src/battle/engine.mjs', 'src/battle/viruses.mjs', 'src/battle/navis.mjs', 'src/battle/navis5.mjs', 'data/bn5-navis.mjs', 'src/battle/navis4.mjs', 'data/bn4-navis.mjs', 'src/battle/navis3.mjs', 'data/bn3-navis.mjs', 'src/battle/navis2.mjs', 'data/bn2-navis.mjs', 'src/battle/navis1.mjs', 'data/bn1-navis.mjs', 'data/bn4-viruses.mjs', 'data/bn5-viruses.mjs', 'src/battle/viruses5.mjs', 'src/battle/viruses4.mjs', 'src/battle/viruses123.mjs', 'data/bn123-viruses.mjs', 'src/battle/viruschips4.mjs', 'src/battle/panels.mjs',
  'src/rom/gba.mjs', 'src/rom/zip.mjs', 'src/rom/lz77.mjs', 'src/rom/sprite.mjs', 'src/rom/store.mjs', 'src/rom/bank.mjs', 'src/rom/field.mjs', 'src/rom/chips.mjs', 'src/rom/custom.mjs', 'src/rom/result.mjs', 'src/rom/emotion.mjs', 'src/rom/overworld.mjs', 'src/rom/landings.mjs', 'src/rom/petmenu.mjs', 'src/rom/subchips.mjs', 'src/rom/shops.mjs', 'src/rom/subchipscreen.mjs', 'src/rom/mailscreen.mjs', 'src/rom/jackin.mjs', 'src/story/mailui.mjs', 'src/rom/shopscreen.mjs', 'src/ui/cyberworld.mjs', 'src/ui/net.mjs', 'src/ui/homes.mjs', 'data/cyberworld-net.mjs', 'src/rom/menus.mjs', 'src/ui/folder.mjs', 'src/ui/library.mjs', 'src/rom/navicust.mjs', 'src/ui/navicust.mjs', 'src/ui/status.mjs', 'src/battle/karma.mjs', 'src/ui/guide.mjs', 'src/ui/petcust.mjs', 'src/ui/gamefont.mjs', 'src/ui/audio.mjs', 'src/rom/m4a.mjs', 'src/rom/battlebg.mjs', 'data/sounds.mjs', 'src/battle/navicust.mjs', 'src/battle/autofill.mjs', 'src/battle/autofolder.mjs', 'data/chip-ratings.mjs', 'src/battle/busting.mjs', 'data/bn6-navicust.mjs',
  'data/rules.mjs', 'data/registry.json', 'data/cyberworld-navis.mjs', 'data/link-navis.mjs', 'data/cyberworld-npcs.mjs', 'src/rom/npctext.mjs', 'src/rom/inspect.mjs', 'src/rom/thumb.mjs', 'src/rom/collision.mjs', 'src/ui/nncolors.mjs', 'src/ui/hubcolors.mjs', 'src/ui/nnsheet.mjs', 'data/bn6-viruses.mjs', 'data/bn6-encounters.mjs', 'data/bn5-bn4-encounters.mjs', 'data/bn3-encounters.mjs', 'data/bn2-encounters.mjs', 'data/bn1-encounters.mjs', 'data/bn6-chips.mjs', 'data/bn5-chips.mjs', 'data/bn4-chips.mjs', 'data/bn3-chips.mjs', 'data/bn2-chips.mjs', 'data/bn1-chips.mjs', 'src/battle/chiplist.mjs', 'src/battle/chips4.mjs', 'src/battle/chips123.mjs', 'src/battle/navichips12.mjs', 'src/battle/look12.mjs',
  // Story Mode (story-preview, owner 15 Dec 2026): the engine is part of the offline app; campaigns, ROMs and saves stay in
  // IndexedDB / localStorage, never in this cache
  'src/ui/kv.mjs', 'src/story/human.mjs', 'src/story/cine.mjs', 'src/story/films2.mjs', 'src/story/elevators.mjs', 'src/story/layout.mjs', 'src/story/runtime.mjs', 'src/story/save.mjs', 'src/story/script.mjs', 'src/story/validate.mjs', 'src/story/package.mjs', 'src/story/catalog.mjs', 'src/story/store.mjs', 'src/story/packages.mjs', 'data/story/actors.mjs', 'data/story/net.mjs', 'data/story/dev/areas.mjs', 'data/story/dev/scenario.mjs', 'data/story/locations.mjs', 'src/story/economy.mjs', 'src/story/shopui.mjs', 'src/story/net.mjs', 'data/story/drops.mjs', 'src/battle/storymodes.mjs', 'src/battle/storylayers.mjs', 'src/story/poses.mjs', 'src/story/fx.mjs', 'src/ui/storybattle.mjs', 'src/story/films.mjs', 'src/story/train.mjs', 'src/story/trainart.mjs', 'data/story/train/train.src.mjs',
  'prototype/', 'prototype/index.html', 'prototype/client.mjs', 'prototype/shared/combat.mjs',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(shell.filter(p => p && !p.endsWith('/')).map(p => new Request(new URL(p, scope), { cache: 'reload' })));
    // 0.1.x installs have no in-app update prompt, so take over immediately once.
    const keys = await caches.keys();
    if (keys.some(k => k.startsWith(prefixes[0]))) self.skipWaiting();
  })());
});

self.addEventListener('message', event => { if (event.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => prefixes.some(p => k.startsWith(p)) && k !== cacheName).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  let path = new URL(request.url).pathname.slice(new URL(scope).pathname.length);
  if (request.mode === 'navigate' && (path === '' || path.endsWith('/'))) path += 'index.html';
  if (!shell.includes(path)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(new URL(path, scope).href)) || fetch(request);
  })());
});
