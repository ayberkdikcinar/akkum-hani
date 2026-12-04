/* Akkum Hanı service worker: offline start after the first visit.
   Own files: network first (2.5 s), cache as fallback. three.js and Google Fonts: cache first (pinned URLs). Bump V on any release that changes the file list.
   The manifest screenshots (screens/) are left out on purpose: only the browser's install dialog fetches them. */
const V = 'akkum-sw-13';
const SHELL = ['index.html', 'manifest.webmanifest', 'manifest.en.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-192.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];
/* three.js r187 ships no minified build and splits off three.core.js: both files come minified by jsDelivr, and the importmap
   sends three.module.min.js's own import of three.core.js to three.core.min.js (index.html) */
const THREE = ['build/three.module.min.js', 'build/three.core.min.js'].map(f => 'https://cdn.jsdelivr.net/npm/three@0.187.0/' + f);
/* round 6 art layer: the authored creature models (best effort: a missing one falls back to the drawn creature) and their loaders */
const ART = ['art/akkurt.glb', 'art/atesbocek.glb', 'art/ayazavci.glb', 'art/aycey.glb', 'art/aytas.glb', 'art/bahcekap.glb', 'art/billurkap.glb', 'art/bozkir.glb', 'art/bulutdev.glb', 'art/bulutsalyangoz.glb', 'art/camkan.glb', 'art/cargo.glb', 'art/cicekkurba.glb', 'art/demirdev.glb', 'art/denizanasi.glb', 'art/derinlev.glb', 'art/derinpinar.glb', 'art/dikenkir.glb', 'art/elmasdev.glb', 'art/fenerbekci.glb', 'art/firtinadev.glb', 'art/firtinakos.glb', 'art/firtinakus.glb', 'art/gokbahce.glb', 'art/gokdeniz.glb', 'art/gokkusagi.glb', 'art/halray.glb', 'art/incikap.glb', 'art/incitas.glb', 'art/ipekgu.glb', 'art/kaktun.glb', 'art/kayabo.glb', 'art/kerpen.glb', 'art/korbekci.glb', 'art/korsemender.glb', 'art/kulkanat.glb', 'art/kumbal.glb', 'art/kumkurt.glb', 'art/kumserit.glb', 'art/kurbag.glb', 'art/kutup.glb', 'art/hanbld.glb', 'art/hanmain.glb', 'art/mapplaces.glb', 'art/mapprops.glb', 'art/kuyukap.glb', 'art/nobetci.glb', 'art/nurgeyik.glb', 'art/orsboga.glb', 'art/ruzgartay.glb', 'art/safakkus.glb', 'art/salyangoz.glb', 'art/sazdev.glb', 'art/sehercin.glb', 'art/seherkedi.glb', 'art/seraptil.glb', 'art/sicrar.glb', 'art/sukok.glb', 'art/suzulgen.glb', 'art/tasgolem.glb', 'art/tulum.glb', 'art/tuzkap.glb', 'art/vaha.glb', 'art/vahaanasi.glb', 'art/yelken.glb', 'art/yildizb.glb', 'art/yildizgezen.glb', 'art/zipar.glb', 'art/zirh.glb'];
const LOADERS = ['loaders/GLTFLoader.js', 'libs/meshopt_decoder.module.js', 'utils/SkeletonUtils.js', 'utils/BufferGeometryUtils.js'].map(f => 'https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/' + f);
const FONTS = 'https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=Nunito:wght@600;700;800;900&display=swap';
const CDN = /^https:\/\/(cdn\.jsdelivr\.net\/npm\/three@0\.187\.0\/|fonts\.googleapis\.com\/|fonts\.gstatic\.com\/)/;
const abs = p => new URL(p, self.registration.scope).href;

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(V);
  await c.addAll(SHELL.map(abs));                                   // must succeed, or the install fails and is retried
  await Promise.allSettled([                                        // best effort: a CDN outage must not block the install
    ...THREE.map(u => c.add(new Request(u, { mode: 'cors' }))),
    ...ART.map(f => c.add(abs(f))),
    ...LOADERS.map(u => c.add(new Request(u, { mode: 'cors' }))),
    (async () => { const r = await fetch(new Request(FONTS, { mode: 'cors' })); await c.put(FONTS, r.clone());
      const urls = [...(await r.text()).matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]);
      await Promise.all(urls.map(u => c.add(new Request(u, { mode: 'cors' })))); })()
  ]);
  self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== V) await caches.delete(k);
  await self.clients.claim();
})()));

const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.origin === self.location.origin) {
    const key = r.mode === 'navigate' ? abs('index.html') : r;       // ?saat= ?hava= ?dev must not create new cache entries
    e.respondWith((async () => {
      const c = await caches.open(V);
      try {
        const res = await timeout(fetch(r), 2500);
        if (res.ok) c.put(key, res.clone());
        return res;
      } catch (_) { return (await c.match(key)) || (await c.match(abs('index.html'))) || Response.error(); }
    })());
  } else if (CDN.test(r.url)) {
    e.respondWith((async () => {
      const c = await caches.open(V), hit = await c.match(r.url);
      if (hit) { if (u.hostname === 'fonts.googleapis.com') fetch(r).then(x => x.ok && c.put(r.url, x)).catch(() => {}); return hit; }
      const res = await fetch(r);                                   // first visit: straight to the network, then keep a copy
      if (res.ok) c.put(r.url, res.clone());
      return res;
    })());
  }
});
