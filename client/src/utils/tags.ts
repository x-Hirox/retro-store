import { productPlatforms } from "./productPlatforms";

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
