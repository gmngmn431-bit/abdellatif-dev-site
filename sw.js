/* Service Worker — Abdellatif Dev (v4) */
const CACHE_NAME = 'abdellatif-dev-cache-v4';

const PRECACHE_ASSETS = [
  './',
  'index.html',
  'i18n.json',
  'manifest.json',
  'icon.svg',
  'icon-maskable.svg'
];

function isBypassedUrl(url) {
  const u = new URL(url);
  const path = u.pathname.toLowerCase();

  // 1. استثناء صفحات الإدارة تماماً
  if (path.includes('admin.html') || path.includes('/admin')) return true;

  // 2. لا تُخزّن أبداً ردود Supabase (REST/Auth/Functions/Storage)
  if (u.hostname.includes('supabase.co')) return true;

  // 3. استثناء ملفات التحميل الضخمة لتجنب استهلاك مساحة التخزين
  if (/\.(apk|xapk|zip|exe|msi|rar|7z|tar\.gz|apks|apkm)$/i.test(path)) {
    return true;
  }

  return false;
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS).catch((err) => {
        console.warn('SW: Precache partial notice (PNG icons will cache once generated):', err);
      });
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

function isHtmlRequest(req) {
  const u = new URL(req.url);
  return req.mode === 'navigate' || u.pathname.endsWith('/') ||
    u.pathname.toLowerCase().endsWith('.html');
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  if (isBypassedUrl(req.url)) {
    return; // تمرير مباشر للشبكة
  }

  /* HTML: الشبكة أولاً حتى لا يعلق المستخدم على نسخة قديمة، والكاش احتياط */
  if (isHtmlRequest(req)) {
    event.respondWith(
      fetch(req).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return networkResponse;
      }).catch(() => caches.match(req).then((cached) => cached || caches.match('index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cachedResponse) => {
      const fetchPromise = fetch(req).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(req, responseToCache);
          });
        }
        return networkResponse;
      }).catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});