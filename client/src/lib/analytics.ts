/** GA4 + Meta Pixel. IDs from env only; no-ops when unset (dev-safe). */

const GA_MEASUREMENT_ID = String(
  import.meta.env.VITE_GA_MEASUREMENT_ID || "",
).trim();
const META_PIXEL_ID = String(import.meta.env.VITE_META_PIXEL_ID || "").trim();

const CURRENCY = "GEL";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: ((...args: unknown[]) => void) & { callMethod?: (...args: unknown[]) => void; queue?: unknown[]; loaded?: boolean; version?: string; push?: (...args: unknown[]) => void };
    _fbq?: Window["fbq"];
  }
}

export type AnalyticsItem = {
  id: string;
  name: string;
  price: number;
  quantity?: number;
  category?: string;
};

let gaBooted = false;
let pixelBooted = false;

function num(n: number) {
  const v = Number(n);
  return Number.isFinite(v) ? v : 0;
}

function ensureGtag() {
  if (!GA_MEASUREMENT_ID || gaBooted || typeof window === "undefined") return;
  gaBooted = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag =
    window.gtag ||
    function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
  window.gtag("js", new Date());
  window.gtag("config", GA_MEASUREMENT_ID, {
    send_page_view: false,
    currency: CURRENCY,
  });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`;
  document.head.appendChild(script);
}

function ensurePixel() {
  if (!META_PIXEL_ID || pixelBooted || typeof window === "undefined") return;
  pixelBooted = true;
  if (!window.fbq) {
    const fbq: NonNullable<Window["fbq"]> = function (...args: unknown[]) {
      if (fbq.callMethod) {
        fbq.callMethod(...args);
      } else {
        (fbq.queue = fbq.queue || []).push(args);
      }
    };
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.queue = [];
    window.fbq = fbq;
    window._fbq = fbq;
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.appendChild(script);
  }
  window.fbq!("init", META_PIXEL_ID);
}

/** Load vendor scripts once when at least one ID is configured. */
export function initAnalytics() {
  ensureGtag();
  ensurePixel();
}

export function trackPageView(path: string, title?: string) {
  if (!GA_MEASUREMENT_ID && !META_PIXEL_ID) return;
  initAnalytics();
  const page_path = path || "/";
  const page_location =
    typeof window !== "undefined"
      ? `${window.location.origin}${page_path}`
      : page_path;

  if (GA_MEASUREMENT_ID && window.gtag) {
    window.gtag("event", "page_view", {
      page_path,
      page_location,
      page_title: title || (typeof document !== "undefined" ? document.title : undefined),
    });
  }
  if (META_PIXEL_ID && window.fbq) {
    window.fbq("track", "PageView");
  }
}

function gaItems(items: AnalyticsItem[]) {
  return items.map((item) => ({
    item_id: item.id,
    item_name: item.name,
    price: num(item.price),
    quantity: Math.max(1, Math.floor(item.quantity || 1)),
    item_category: item.category || undefined,
  }));
}

function metaContents(items: AnalyticsItem[]) {
  return items.map((item) => ({
    id: item.id,
    quantity: Math.max(1, Math.floor(item.quantity || 1)),
    item_price: num(item.price),
  }));
}

function contentIds(items: AnalyticsItem[]) {
  return items.map((item) => item.id).filter(Boolean);
}

function valueOf(items: AnalyticsItem[], fallback?: number) {
  if (typeof fallback === "number" && Number.isFinite(fallback)) {
    return num(fallback);
  }
  return items.reduce(
    (sum, item) =>
      sum + num(item.price) * Math.max(1, Math.floor(item.quantity || 1)),
    0,
  );
}

export function trackViewContent(item: AnalyticsItem) {
  if (!GA_MEASUREMENT_ID && !META_PIXEL_ID) return;
  initAnalytics();
  const items = [item];
  const value = valueOf(items);

  if (GA_MEASUREMENT_ID && window.gtag) {
    window.gtag("event", "view_item", {
      currency: CURRENCY,
      value,
      items: gaItems(items),
    });
  }
  if (META_PIXEL_ID && window.fbq) {
    window.fbq("track", "ViewContent", {
      content_ids: contentIds(items),
      content_name: item.name,
      content_type: "product",
      contents: metaContents(items),
      currency: CURRENCY,
      value,
    });
  }
}

export function trackAddToCart(item: AnalyticsItem) {
  if (!GA_MEASUREMENT_ID && !META_PIXEL_ID) return;
  initAnalytics();
  const items = [item];
  const value = valueOf(items);

  if (GA_MEASUREMENT_ID && window.gtag) {
    window.gtag("event", "add_to_cart", {
      currency: CURRENCY,
      value,
      items: gaItems(items),
    });
  }
  if (META_PIXEL_ID && window.fbq) {
    window.fbq("track", "AddToCart", {
      content_ids: contentIds(items),
      content_name: item.name,
      content_type: "product",
      contents: metaContents(items),
      currency: CURRENCY,
      value,
    });
  }
}

export function trackInitiateCheckout(
  items: AnalyticsItem[],
  value?: number,
) {
  if (!GA_MEASUREMENT_ID && !META_PIXEL_ID) return;
  if (!items.length) return;
  initAnalytics();
  const total = valueOf(items, value);

  if (GA_MEASUREMENT_ID && window.gtag) {
    window.gtag("event", "begin_checkout", {
      currency: CURRENCY,
      value: total,
      items: gaItems(items),
    });
  }
  if (META_PIXEL_ID && window.fbq) {
    window.fbq("track", "InitiateCheckout", {
      content_ids: contentIds(items),
      content_type: "product",
      contents: metaContents(items),
      currency: CURRENCY,
      value: total,
      num_items: items.reduce(
        (sum, item) => sum + Math.max(1, Math.floor(item.quantity || 1)),
        0,
      ),
    });
  }
}

export function trackPurchase(opts: {
  transactionId: string;
  items: AnalyticsItem[];
  value: number;
}) {
  if (!GA_MEASUREMENT_ID && !META_PIXEL_ID) return;
  const { transactionId, items } = opts;
  if (!transactionId) return;
  initAnalytics();
  const value = num(opts.value);

  if (GA_MEASUREMENT_ID && window.gtag) {
    window.gtag("event", "purchase", {
      transaction_id: transactionId,
      currency: CURRENCY,
      value,
      items: gaItems(items),
    });
  }
  if (META_PIXEL_ID && window.fbq) {
    window.fbq("track", "Purchase", {
      content_ids: contentIds(items),
      content_type: "product",
      contents: metaContents(items),
      currency: CURRENCY,
      value,
      num_items: items.reduce(
        (sum, item) => sum + Math.max(1, Math.floor(item.quantity || 1)),
        0,
      ),
    }, { eventID: transactionId });
  }
}

export const analyticsConfig = {
  gaMeasurementId: GA_MEASUREMENT_ID,
  metaPixelId: META_PIXEL_ID,
  currency: CURRENCY,
};
