import API from "./api";
import type { IProduct } from "../types";
import { matchProduct } from "../seo/productUrl";

/** Bump when catalog images/tags change outside admin (stale sessionStorage otherwise keeps old URLs). */
const PRODUCT_STORE = "rb-products-v8";
/** Cross-tab bust key — localStorage so other tabs hear admin writes (sessionStorage is per-tab). */
const PRODUCT_REV_KEY = "rb-products-rev";
/** Soft TTL for in-memory catalog within one SPA life (ms). */
const MEMORY_TTL_MS = 30_000;

function clearLegacyProductStores() {
  try {
    const doomed: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith("rb-products-") && key !== PRODUCT_STORE) {
        doomed.push(key);
      }
    }
    for (const key of doomed) sessionStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

clearLegacyProductStores();

function readProductStore(): IProduct[] | null {
  try {
    const raw = sessionStorage.getItem(PRODUCT_STORE);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeProductStore(list: IProduct[]) {
  try {
    sessionStorage.setItem(PRODUCT_STORE, JSON.stringify(list));
  } catch {
    /* quota */
  }
}

function readRev(): string {
  try {
    return localStorage.getItem(PRODUCT_REV_KEY) || "0";
  } catch {
    return "0";
  }
}

function bumpRev() {
  try {
    localStorage.setItem(PRODUCT_REV_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
}

/** sessionStorage snapshot — instant paint only; never skips the network by itself. */
let sessionSnapshot: IProduct[] | null = readProductStore();
/** Trusted in-memory list from a network fetch in this page lifetime. */
let productCache: IProduct[] | null = null;
let productCacheAt = 0;
let productCacheRev = readRev();
let productInflight: Promise<IProduct[]> | null = null;
/** Bumped on invalidate so in-flight responses cannot rewrite a cleared cache. */
let cacheGeneration = 0;

type Listener = (list: IProduct[]) => void;
const listeners = new Set<Listener>();

function notifyListeners(list: IProduct[]) {
  for (const listener of listeners) {
    try {
      listener(list);
    } catch {
      /* ignore */
    }
  }
}

/** Subscribe to catalog updates (SWR / cross-tab). Returns unsubscribe. */
export function subscribeProducts(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function peekProducts(): IProduct[] | null {
  return productCache ?? sessionSnapshot;
}

function dropCaches() {
  productCache = null;
  productCacheAt = 0;
  productInflight = null;
  sessionSnapshot = null;
  try {
    sessionStorage.removeItem(PRODUCT_STORE);
  } catch {
    /* ignore */
  }
  clearLegacyProductStores();
}

export function invalidateProducts() {
  cacheGeneration += 1;
  dropCaches();
  bumpRev();
  productCacheRev = readRev();
}

function syncRevFromStorage() {
  const rev = readRev();
  if (rev !== productCacheRev) {
    cacheGeneration += 1;
    dropCaches();
    productCacheRev = rev;
  }
}

function onCrossTabRev(newRev: string | null) {
  cacheGeneration += 1;
  dropCaches();
  productCacheRev = newRev || "0";
  // Refetch so subscribers (storefront pages) paint the new catalog.
  void getProducts({ force: true }).catch(() => undefined);
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== PRODUCT_REV_KEY) return;
    onCrossTabRev(event.newValue);
  });

  // Soft revalidate when the tab becomes visible again (admin may have written elsewhere).
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    syncRevFromStorage();
    if (!productCache) {
      void getProducts({ force: true }).catch(() => undefined);
      return;
    }
    if (Date.now() - productCacheAt < MEMORY_TTL_MS) return;
    void getProducts({ force: true }).catch(() => undefined);
  });
}

async function fetchFromNetwork(gen: number): Promise<IProduct[]> {
  const response = await API.get("/products");
  const list = Array.isArray(response.data) ? (response.data as IProduct[]) : [];
  // Invalidated while in flight — do not persist a possibly stale payload.
  if (gen !== cacheGeneration) {
    return list;
  }
  productCache = list;
  productCacheAt = Date.now();
  productCacheRev = readRev();
  sessionSnapshot = list;
  writeProductStore(list);
  notifyListeners(list);
  return list;
}

function startFetch(): Promise<IProduct[]> {
  if (productInflight) return productInflight;
  const gen = cacheGeneration;
  productInflight = fetchFromNetwork(gen).finally(() => {
    productInflight = null;
  });
  return productInflight;
}

export const getProducts = async (opts?: {
  force?: boolean;
}): Promise<IProduct[]> => {
  syncRevFromStorage();

  const force = Boolean(opts?.force);
  const freshEnough =
    productCache &&
    !force &&
    Date.now() - productCacheAt < MEMORY_TTL_MS;

  if (freshEnough) {
    return productCache!;
  }

  // Stale-while-revalidate: serve trusted memory immediately, refresh in background.
  if (productCache && !force) {
    void startFetch();
    return productCache;
  }

  return startFetch();
};

export const getProductById = async (id: string): Promise<IProduct> => {
  syncRevFromStorage();
  const cached = productCache && matchProduct(productCache, id);
  if (cached) return cached;
  try {
    const response = await API.get(`/products/${encodeURIComponent(id)}`);
    return response.data;
  } catch (err) {
    const list = await getProducts();
    const hit = matchProduct(list, id);
    if (hit) return hit;
    throw err;
  }
};

export const createProduct = async (
  productData: Omit<IProduct, "_id">,
): Promise<IProduct> => {
  const response = await API.post("/products", productData);
  invalidateProducts();
  return response.data;
};

export const updateProduct = async (
  id: string,
  productData: Partial<IProduct>,
): Promise<IProduct> => {
  const response = await API.put(`/products/${id}`, productData);
  invalidateProducts();
  return response.data;
};

export const deleteProduct = async (id: string): Promise<void> => {
  await API.delete(`/products/${id}`);
  invalidateProducts();
};
