// 오프라인 지원용 서비스 워커
// 앱 파일을 바꾸면 CACHE 버전을 올려야 휴대폰에 새 파일이 확실히 반영됩니다.
const CACHE = "calculator-v1";
const FILES = ["./", "index.html", "style.css", "calc.js", "app.js", "icons/icon-192.png", "icons/icon-512.png", "manifest.webmanifest"];

// 설치 시 앱 파일을 모두 저장
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)));
  self.skipWaiting();
});

// 이전 버전 캐시 정리
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k.startsWith("calculator-") && k !== CACHE).map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

// 온라인이면 최신 파일을 받아 캐시를 갱신하고, 오프라인이면 저장된 파일 사용
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});
