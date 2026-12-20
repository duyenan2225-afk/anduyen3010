const CACHE_NAME = 'tvyd-v52-offline-cache';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './modules/abbreviations.js',
  './modules/med_atlas.js',
  './modules/drugs.js',
  './modules/clinical_scales.js'
];
const SPECIALTY_MODULES = ["./modules/sp_01_updates.js", "./modules/sp_02_emergency.js", "./modules/sp_03_icu.js", "./modules/sp_04_tox.js", "./modules/sp_05_cardio.js", "./modules/sp_06_resp.js", "./modules/sp_07_gi.js", "./modules/sp_08_endo.js", "./modules/sp_09_nephro.js", "./modules/sp_10_inf.js", "./modules/sp_11_heme.js", "./modules/sp_12_rheum.js", "./modules/sp_13_neuro.js", "./modules/sp_14_psych.js", "./modules/sp_15_derm.js", "./modules/sp_16_ent.js", "./modules/sp_17_eye.js", "./modules/sp_18_obgyn.js", "./modules/sp_19_peds.js", "./modules/sp_20_geriatrics.js", "./modules/sp_21_palliative.js", "./modules/sp_22_pocus_imaging.js", "./modules/sp_23_pharmacology.js", "./modules/sp_24_allergy.js"];

function fetchWithTimeout(req, ms) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), ms);
  return fetch(req, { signal: ctrl.signal }).finally(() => clearTimeout(tid));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => caches.open(CACHE_NAME).then((cache) =>
        Promise.allSettled(
          SPECIALTY_MODULES.map((url) =>
            cache.match(url).then((hit) => hit || cache.add(url))
          )
        )
      ))
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const req = event.request;
  const isNav = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html') || req.url.endsWith('index.html');

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const revalidate = () => fetchWithTimeout(req, 4500).then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
        }
        return res;
      }).catch(() => null);

      if (cached) {
        event.waitUntil(revalidate());
        return cached;
      }

      if (isNav) {
        return caches.match('./index.html').then((idxHit) => {
          if (idxHit) {
            event.waitUntil(revalidate());
            return idxHit;
          }
          return fetchWithTimeout(req, 5000).then((res) => {
            if (res && res.status === 200) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put('./index.html', clone));
            }
            return res;
          });
        });
      }

      return fetchWithTimeout(req, 6000).then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
        }
        return res;
      });
    })
  );
});
