import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

function offlineServiceWorker(): Plugin {
  return {
    name: "bend-cut-offline-service-worker",
    apply: "build",
    generateBundle(_options, bundle) {
      const bundledAssets = Object.keys(bundle).filter((fileName) =>
        /\.(?:js|css|woff2?|svg|png|webp|ico)$/i.test(fileName)
      );
      const precachePaths = [
        "/",
        "/index.html",
        "/manifest.webmanifest",
        "/icons/icon.svg",
        ...bundledAssets.map((fileName) => `/${fileName}`),
      ];
      const uniquePaths = [...new Set(precachePaths)];
      const buildId = Object.keys(bundle).sort().join("|");

      const source = `const CACHE_PREFIX = "bend-cut-precache-";
const CACHE_NAME = CACHE_PREFIX + ${JSON.stringify(buildId)};
const PRECACHE_URLS = ${JSON.stringify(uniquePaths, null, 2)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cachedIndex = await caches.match(
          new URL("index.html", self.registration.scope).toString()
        );
        return cachedIndex || Response.error();
      })
    );
    return;
  }

  const isAppAsset =
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest";

  if (!isAppAsset) return;

  event.respondWith(
    caches.match(request).then(async (cached) => {
      if (cached) return cached;

      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    })
  );
});
`;

      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source,
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), offlineServiceWorker()],
});
