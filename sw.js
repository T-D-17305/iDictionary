
const CACHE_NAME = "idictionary-test-v8";

const APP_FILES = [
  "./",
  "./index.html",
  "./dictionary.json",
  "./manifest.webmanifest",
  "./app-version.json",
  "./client-icon-192.png",
  "./client-icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key =>
            key === "idictionary-v7" ||
            (key.startsWith("idictionary-test-") && key !== CACHE_NAME)
          )
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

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

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);

    if (cached) return cached;

    return fetch(request);
  })());
});
