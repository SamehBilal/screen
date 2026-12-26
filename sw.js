// The page works offline. Its own files come from the network when there is one, so an update shows at once, and from the
// copy kept here when there isn't. Fonts and pictures never change under one name, so the kept copy comes first.
// The books and anime sites are on the same address: only caches named "my-screen-" are this site's.
const CACHE = 'my-screen-1';
const FILES = ['./', 'manifest.webmanifest', 'css/app.css', 'css/templates.css', 'css/midad.css', 'css/capsule.css', 'css/reports.css', 'css/screen.css',
  ...['i18n', 'match', 'store', 'cover', 'shelf3d', 'sources', 'import', 'mytitles', 'samples', 'fx', 'app', 'reports', 'pwa'].map(f => `js/${f}.js`),
  'assets/icons/icon.svg', 'assets/print/worn.webp',
  ...['birds', 'bluehour', 'door', 'green', 'noon', 'observer', 'river', 'storm', 'summer', 'tide', 'valley', 'war'].flatMap(a => [`assets/print/c-${a}.webp`, `assets/print/s-${a}.webp`]),
  ...['black', 'blue', 'green', 'red', 'cream'].map(a => `assets/print/s-${a}.webp`),
  ...['instrument-serif/instrument-serif', 'markazi-text/markazi-text', 'noto-kufi-arabic/noto-kufi-arabic', 'amiri/amiri'].map(f => `assets/fonts/${f}.css`),
  ...['instrument-serif/instrument-serif-latin', 'markazi-text/markazi-text-arabic', 'noto-kufi-arabic/noto-kufi-arabic-arabic', 'noto-kufi-arabic/noto-kufi-arabic-latin', 'amiri/amiri-400-arabic', 'amiri/amiri-400-latin', 'amiri/amiri-700-arabic', 'amiri/amiri-700-latin'].map(f => `assets/fonts/${f}.woff2`)];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll([...new Set(FILES)].map(f => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('my-screen-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), key = e.request.mode === 'navigate' ? './' : e.request, kept = await cache.match(key, { ignoreSearch: true });
    if (kept && url.pathname.includes('/assets/')) return kept;
    try {
      const r = await fetch(e.request, kept ? { signal: AbortSignal.timeout(4000), cache: 'no-cache' } : {});
      if (r.ok) e.waitUntil(cache.put(key, r.clone()));
      return r;
    } catch (err) { if (kept) return kept; throw err; }
  })());
});
