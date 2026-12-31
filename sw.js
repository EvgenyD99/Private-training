const prefix = "forma-" + self.registration.scope;
const appVersion = "1.6-move";
const version = prefix + appVersion;
self.addEventListener("message", (event) => {
  if (event.data === "forma-version") event.ports[0]?.postMessage(appVersion);
});
const files = [
  "./",
  "./index.html",
  "./forma.css",
  "./vzale.css",
  "./manrope.ttf",
  "./oswald.ttf",
  "./vz-192.png",
  "./vz-512.png",
  "./vz-maskable.png",
  "./vz-32.png",
  "./forma.js",
  "./plans.js",
  "./plans.css",
  "./extras.css",
  "./cardio.js",
  "./backup.js",
  "./install.js",
  "./workout-editor.js",
  "./workout-editor.css",
  "./body-map.js",
  "./body-map.css",
  "./stats.js",
  "./stats.css",
  "./profile.js",
  "./profile.css",
  "./app.webmanifest",
  // Older open tabs can still request the original manifest icons.
  "./icon-192.png",
  "./icon-512.png",
  "./forma-32.png",
  "./forma-192.png",
  "./forma-512.png",
  "./forma-maskable.png",
];
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll(
          files.map((path) => new Request(path, { cache: "reload" })),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(prefix) && name !== version)
          await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  if (
    event.request.method !== "GET" ||
    !event.request.url.startsWith(self.registration.scope)
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(version);
      return (
        (await cache.match(event.request, { ignoreSearch: true })) ||
        fetch(event.request)
      );
    })(),
  );
});
