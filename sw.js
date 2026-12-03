
const CACHE_NAME = "idictionary-v1";

const APP_FILES = [
  "./",
  "./index.html",
  "./admin.html",
  "./dictionary.json",
  "./manifest.webmanifest"
];

// 安装：缓存应用所需文件
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

// 激活：清理旧版本缓存
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key =>
            key.startsWith("idictionary-") &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// 请求策略：页面和词典数据优先获取网络版本
self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // 不处理其他网站的请求
  if (url.origin !== self.location.origin) return;

  // 页面：优先使用网络，断网时读取缓存
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME)
              .then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          return (
            await caches.match(request) ||
            await caches.match("./index.html") ||
            await caches.match("./")
          );
        })
    );
    return;
  }

  // 词典数据：优先获取最新版本，断网时使用缓存
  if (url.pathname.endsWith("/dictionary.json")) {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME)
              .then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          return await caches.match(request) ||
                 new Response(
                   JSON.stringify({
                     version: 0,
                     entries: []
                   }),
                   {
                     headers: {
                       "Content-Type": "application/json"
                     }
                   }
                 );
        })
    );
    return;
  }

  // 其他同源资源：优先读取缓存
  event.respondWith(
    caches.match(request).then(cached => {
      return cached || fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME)
            .then(cache => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
