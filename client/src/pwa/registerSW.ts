/** Register the RetroBit service worker in production only. */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD) return;
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

  window.addEventListener("load", () => {
    try {
      void navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch((err) => {
          console.warn("[PWA] SW registration failed:", err);
        });
    } catch (err) {
      console.warn("[PWA] SW registration error:", err);
    }
  });
}
