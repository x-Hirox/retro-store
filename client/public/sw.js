/* RetroBit PWA service worker — safe, non-aggressive.
 * - Network-first for HTML / navigations (fresh shell)
 * - Cache-first + light SWR for safe static assets only
 * - Network-only bypass for API, auth, admin, checkout/payment
 */
const STATIC_CACHE = "retrobit-static-v1";

const BYPASS_PATH_PREFIXES = [
  "/api",
  "/admin",
  "/checkout",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/order-success",
  "/profile",
  "/auth",
  "/oauth",
];

function shouldBypass(url) {
  if (url.origin !== self.location.origin) return true;
  const path = url.pathname;
  if (BYPASS_PATH_PREFIXES.some((p) => path === p || path.startsWith(p + "/"))) {
    return true;
  }
  const lower = path.toLowerCase();
  return (
    lower.includes("payment") ||
    lower.includes("/payments") ||
    lower.includes("stripe") ||
    lower.includes("/bog") ||
    lower.includes("/tbc")
  );
}

function isNavigationRequest(request) {
  return (
    request.mode === "navigate" ||
    (request.method === "GET" &&
      (request.headers.get("accept") || "").includes("text/html"))
  );
}

function isCacheableStatic(url) {
  if (url.origin !== self.location.origin) return false;
  const path = url.pathname;
  if (path === "/sw.js" || path.endsWith(".html")) return false;

  // Vite hashed bundles
  if (/\/assets\/.+\.[a-f0-9]{8,}\.(js|css|woff2?|ttf|otf)$/i.test(path)) {
    return true;
  }

  // Brand / PWA icons and small public chrome assets only (not product photos)
  if (
    path.startsWith("/icons/") ||
    path === "/favicon.svg" ||
    path === "/manifest.webmanifest" ||
    path === "/icons.svg" ||
    path.startsWith("/decor/")
  ) {
    return true;
  }

  return false;
}

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k !== STATIC_CACHE && k.startsWith("retrobit-"))
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (shouldBypass(url)) return;

  if (isNavigationRequest(request)) {
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  if (isCacheableStatic(url)) {
    event.respondWith(cacheFirstStatic(event, request));
  }
});

async function networkFirstNavigation(request) {
  try {
    return await fetch(request);
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    return new Response("Offline", {
      status: 503,
      statusText: "Offline",
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}

async function cacheFirstStatic(event, request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) {
    event.waitUntil(
      fetch(request)
        .then((res) => {
          if (res && res.ok) return cache.put(request, res.clone());
        })
        .catch(() => {}),
    );
    return cached;
  }
  const res = await fetch(request);
  if (res && res.ok) {
    event.waitUntil(cache.put(request, res.clone()).catch(() => {}));
  }
  return res;
}
