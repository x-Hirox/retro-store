import { productPlatforms } from "./productPlatforms";

/** Exact tags that put a product on `/gifts` (see Gifts.tsx). */
export const GIFT_TAGS = new Set(["საჩუქარი", "gift"]);
export const CANONICAL_GIFT_TAG = "საჩუქარი";

export function isGiftTag(tag: unknown): boolean {
  return GIFT_TAGS.has(String(tag || "").trim().toLowerCase());
}

export function hasGiftTag(tags: unknown): boolean {
  const list = Array.isArray(tags) ? tags : parseTags(tags);
  return list.some(isGiftTag);
}

/** Drop gift membership tags; keep SEO/search keywords. */
export function stripGiftTags(tags: string[]): string[] {
  return tags.filter((tag) => !isGiftTag(tag));
}

/**
 * Checkbox → tags sync for admin save.
 * Checked: ensure canonical `საჩუქარი` is present (after stripping gift tags).
 * Unchecked: remove `საჩუქარი` / `gift` only.
 */
export function syncGiftTags(tags: string[], showInGifts: boolean): string[] {
  const withoutGift = stripGiftTags(tags);
  if (!showInGifts) return withoutGift;
  return parseTags([...withoutGift, CANONICAL_GIFT_TAG]);
}

export function parseTags(input: unknown): string[] {
  const raw = Array.isArray(input) ? input.join(",") : String(input || "");
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const part of raw.split(/[,;#|/]+/)) {
    const tag = part.trim().replace(/\s+/g, " ").slice(0, 40);
    const key = tag.toLowerCase();
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
    if (tags.length >= 24) break;
  }
  return tags;
}

export function productSearchText(product: {
  title?: string;
  description?: string;
  category?: string;
  platform?: string;
  platforms?: string[];
  genre?: string;
  tags?: string[];
}) {
  const platforms = productPlatforms(product).join(" ");
  return `${product.title || ""} ${product.description || ""} ${product.category || ""} ${platforms} ${product.genre || ""} ${(product.tags || []).join(" ")}`.toLowerCase();
}

export function productKeywords(product: {
  title?: string;
  category?: string;
  platform?: string;
  platforms?: string[];
  genre?: string;
  tags?: string[];
}) {
  return parseTags([
    ...(product.tags || []),
    ...productPlatforms(product),
    product.category || "",
    product.genre || "",
    "რეტრო კონსოლი",
    "თბილისი",
    "retrobit.ge",
  ]).join(", ");
}
