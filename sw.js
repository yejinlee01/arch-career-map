// 건축 채용 지도 - 오프라인 캐시
// 항상 인터넷의 최신 파일을 먼저 받고, 연결이 없을 때만 마지막으로 받은 사본을 보여 줍니다.
// publish.ps1 이 배포할 때마다 아래 버전을 바꿔 새 파일이 바로 반영되게 합니다.
const CACHE = 'arch-careers-202612041550';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// 앱 알림: 매일 업데이트(notify.py)가 보낸 푸시를 휴대폰 알림으로 보여 줌
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (error) { data = { body: event.data ? event.data.text() : '' }; }
  const title = data.title || '건축 채용 지도';
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || '',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: data.tag || undefined,
    lang: 'ko',
    data: { url: data.url || './' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data && event.notification.data.url || './', self.registration.scope).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const inApp = target.startsWith(self.registration.scope);
    for (const client of windows) {
      if (inApp && 'navigate' in client) { await client.focus(); return client.navigate(target); }
    }
    return self.clients.openWindow(target);
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  // 화면(HTML)과 sw.js 는 브라우저 HTTP 캐시(최대 10분)를 건너뛰고 항상 서버에서 새로 받음
  const fresh = request.mode === 'navigate' || /\/(index\.html)?$/.test(new URL(request.url).pathname);
  event.respondWith(
    (fresh ? fetch(request.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(request))
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((hit) => hit || caches.match('index.html')))
  );
});
