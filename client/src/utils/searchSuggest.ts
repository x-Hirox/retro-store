import type { IProduct } from "../types";
import { shortProductId } from "../seo/productUrl";
import { productPlatforms } from "./productPlatforms";
import { isBannerProduct } from "./pricing";
import { isSold } from "./productAvailability";

export const SUGGEST_MIN_CHARS = 2;
export const SUGGEST_LIMIT = 8;
export const SUGGEST_DEBOUNCE_MS = 140;

/** Case-fold Latin and Georgian; Mkhedruli is unchanged, Mtavruli lowercases. */
export function normalizeSearch(value: string): string {
  return String(value || "")
    .normalize("NFC")
    .toLocaleLowerCase("ka")
    .replace(/\s+/g, " ")
    .trim();
}

function haystack(product: IProduct): string {
  const platforms = productPlatforms(product).join(" ");
  const tags = (product.tags || []).join(" ");
  const sku = `${product._id || ""} ${shortProductId(product._id)}`;
  return normalizeSearch(
    [
      product.title,
      product.category,
      product.platform,
      platforms,
      product.genre,
      tags,
      sku,
      product.description,
    ]
      .filter(Boolean)
      .join(" "),
  );
}

const hayCache = new WeakMap<IProduct, string>();

function productHaystack(product: IProduct): string {
  const cached = hayCache.get(product);
  if (cached) return cached;
  const text = haystack(product);
  hayCache.set(product, text);
  return text;
}

/** In-memory substring matches, title hits first, capped for the dropdown. */
export function matchSuggestions(
  products: IProduct[],
  query: string,
  limit = SUGGEST_LIMIT,
): IProduct[] {
  const needle = normalizeSearch(query);
  if (needle.length < SUGGEST_MIN_CHARS) return [];

  const hits: Array<{ product: IProduct; score: number }> = [];
  for (const product of products) {
    if (isBannerProduct(product)) continue;
    const hay = productHaystack(product);
    if (!hay.includes(needle)) continue;
    const title = normalizeSearch(product.title || "");
    let score = 0;
    if (title.startsWith(needle)) score += 40;
    else if (title.includes(needle)) score += 24;
    hits.push({ product, score });
  }

  hits.sort((a, b) => {
    const soldDelta = Number(isSold(a.product)) - Number(isSold(b.product));
    if (soldDelta !== 0) return soldDelta;
    return b.score - a.score;
  });
  return hits.slice(0, Math.max(0, limit)).map((hit) => hit.product);
}
