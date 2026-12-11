/* 도토리랩 서비스워커 — 빌드할 때마다 VERSION 이 갱신된다 (build.py)
   규칙: HTML·문서는 network-first (항상 최신 계산기), 정적 자산은 cache-first.
   잘못된 캐시로 옛 계산기가 남지 않도록 activate 에서 이전 캐시를 모두 지운다. */
const VERSION = "20261211130000";
const CACHE = "dotori-" + VERSION;
const OFFLINE_URL = "/404.html";

const PRECACHE = [
  "/",
  "/assets/style.css",
  "/assets/app.js",
  "/assets/js/dotori-core.js",
  "/assets/js/dotori-kit.js",
  "/assets/js/dotori-share.js",
  "/assets/js/dotori-pwa.js",
  "/manifest.json",
  "/assets/icons/icon-192.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        Promise.all(
          PRECACHE.map((url) =>
            cache.add(new Request(url, { cache: "reload" })).catch(() => null)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

function isHTML(request) {
  return (
    request.mode === "navigate" ||
    (request.headers.get("accept") || "").indexOf("text/html") >= 0
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch (e) {
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf("/sw.js") >= 0) return;

  // 문서(HTML): network-first — 배포 직후에도 새 계산기가 열린다
  if (isHTML(request)) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
          return res;
        })
        .catch(() =>
          caches
            .match(request)
            .then((hit) => hit || caches.match("/"))
            .then((hit) => hit || caches.match(OFFLINE_URL))
        )
    );
    return;
  }

  // CSS/JS: network-first — 배포 직후 옛 스타일·스크립트가 남지 않게
  if (/\.(css|js)$/.test(url.pathname)) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // 그 밖의 정적 자산: cache-first + 백그라운드 갱신
  event.respondWith(
    caches.match(request).then((hit) => {
      if (hit) {
        fetch(request)
          .then((res) => {
            if (res && res.status === 200) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
            }
          })
          .catch(() => {});
        return hit;
      }
      return fetch(request)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(OFFLINE_URL));
    })
  );
});

