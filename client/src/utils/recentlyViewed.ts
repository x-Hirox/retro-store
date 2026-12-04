import type { IProduct } from "../types";
import { getProducts } from "../services/productService";

const KEY = "retrobit_recently_viewed";
const MAX = 12;

function readRawIds(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    const ids: string[] = [];
    for (const item of parsed) {
      const id =
        typeof item === "string"
          ? item
          : item && typeof item === "object"
            ? String(item._id || "")
            : "";
      if (id && !ids.includes(id)) ids.push(id);
    }
    return ids.slice(0, MAX);
  } catch {
    return [];
  }
}

function writeIds(ids: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids.slice(0, MAX)));
  } catch {
    /* quota */
  }
}

/** Persist only product ids — never embed imageUrl snapshots that go stale. */
export function trackRecentlyViewed(product: IProduct) {
  if (!product?._id) return;
  const id = String(product._id);
  const next = [id, ...readRawIds().filter((item) => item !== id)].slice(0, MAX);
  writeIds(next);
}

/** Sync id-only list (migrates legacy full-product snapshots). */
export function getRecentlyViewedIds(): string[] {
  const ids = readRawIds();
  writeIds(ids);
  return ids;
}

/** @deprecated Prefer getRecentlyViewedProducts(); kept for sync callers. */
export function getRecentlyViewed(): IProduct[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    // Legacy full snapshots may still be present until hydrate rewrites the key.
    return parsed.filter(
      (item) => item && typeof item === "object" && item._id && item.imageUrl,
    ) as IProduct[];
  } catch {
    return [];
  }
}

/** Resolve recently viewed ids against the live catalog (fresh image URLs). */
export async function getRecentlyViewedProducts(): Promise<IProduct[]> {
  const ids = getRecentlyViewedIds();
  if (!ids.length) return [];
  const catalog = await getProducts();
  const byId = new Map(catalog.map((p) => [String(p._id), p]));
  const live = ids.map((id) => byId.get(id)).filter(Boolean) as IProduct[];
  // Drop ids that no longer exist in the catalog.
  writeIds(live.map((p) => String(p._id)));
  return live;
}
