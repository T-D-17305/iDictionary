
const CACHE_NAME = "idictionary-v7";

const APP_FILES = [
  "./",
  "./index.html",
  "./dictionary.json",
  "./manifest.webmanifest",
  "./app-version.json",
  "./client-icon-192.png",
  "./client-icon-512.png"
];

// 安装并缓存应用文件
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

// 激活新版并清理旧缓存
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

// 网络优先，离线时使用缓存
self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  // 客户端版本文件：联网优先，离线使用缓存
if (url.pathname.endsWith("/app-version.json")) {
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const versionURL = new URL(
      "./app-version.json",
      self.registration.scope
    ).href;

    try {
      const response = await fetch(request, {
  signal: AbortSignal.timeout(8000)
});

      if (response.ok) {
        await cache.put(versionURL, response.clone());
        return response;
      }

      throw new Error("Version network error");

    } catch (error) {
      const cached = await cache.match(versionURL);

      if (cached) return cached;

      return new Response(
        JSON.stringify({
          version: "0.1",
          updatedAt: "",
          changelog: []
        }),
        {
          headers: {
            "Content-Type": "application/json"
          }
        }
      );
    }
  })());

  return;
}
  // 处理词典数据
  if (url.pathname.endsWith("/dictionary.json")) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);

      const dictionaryURL = new URL(
        "./dictionary.json",
        self.registration.scope
      ).href;

      try {
        const response = await fetch(request, {
  signal: AbortSignal.timeout(8000)
});

        if (response.ok) {
          await cache.put(
            dictionaryURL,
            response.clone()
          );
          return response;
        }

        throw new Error("Dictionary network error");

      } catch (error) {
        const cached = await cache.match(dictionaryURL);

        if (cached) return cached;

        return new Response(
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
      }
    })());

    return;
  }

  // 页面导航：网络优先，离线使用缓存
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);

      try {
        const response = await fetch(request);

        if (response.ok) {
          await cache.put(request, response.clone());
        }

        return response;

      } catch (error) {
        return (
          await cache.match(request) ||
          await cache.match("./index.html") ||
          await cache.match("./")
        );
      }
    })());

    return;
  }

  // 其他资源：缓存优先
  event.respondWith((async () => {
    const cached = await caches.match(request);

    if (cached) return cached;

    return fetch(request);
  })());
});
