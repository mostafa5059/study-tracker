const CACHE_NAME = 'study-tracker-v2';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json'
];

/* التثبيت: خزّن كل الملفات الأساسية */
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

/* التفعيل: امسح أي كاش قديم */
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

/* الجلب: Cache First للملفات الثابتة */
self.addEventListener('fetch', event => {
  /* تجاهل طلبات غير GET (مش محتاجينها هنا) */
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;

      return fetch(event.request)
        .then(response => {
          /* خزّن أي أصل جديد بنجاح (CSS/JS/صور إلخ) */
          if (response && response.status === 200){
            const clone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => {
          /* لو أوفلاين وملفي مش في الكاش → رجّع index.html كـfallback للتنقل */
          if (event.request.mode === 'navigate'){
            return caches.match('./index.html');
          }
        });
    })
  );
});
