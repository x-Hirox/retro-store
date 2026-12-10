import type { ICategory, IProduct } from "../types";
import { parseKind, productKind } from "./productKind";
import { hasGiftTag } from "./tags";
import { matchesBrand, brandKey } from "./brandMatch";
import { PLATFORM_BRANDS } from "./platformCatalog";

const CONSOLE_BRAND_KEYS = new Set(
  PLATFORM_BRANDS.map((item) => item.value.toLowerCase()),
);
// Seeded Georgian label for Chinese Consoles.
CONSOLE_BRAND_KEYS.add("ჩინური კონსოლები");

/** True for Nintendo / PlayStation / Xbox / Sega / Chinese Consoles family. */
export function isConsoleBrandCategory(cat?: {
  slug?: string;
  name?: string;
  nameEn?: string;
} | null) {
  if (!cat) return false;
  for (const raw of [cat.slug, cat.name, cat.nameEn]) {
    const key = brandKey(raw);
    if (key && CONSOLE_BRAND_KEYS.has(key)) return true;
  }
  return false;
}

/**
 * Platforms are required for console-brand categories, or when kind is
 * console/game. Gifts, accessories, and future general cats (ტექნიკა) are optional.
 */
export function platformsRequiredForProduct(opts: {
  category?: {
    slug?: string;
    name?: string;
    nameEn?: string;
  } | null;
  kind?: string;
}) {
  const kind = parseKind(opts.kind);
  if (kind === "console" || kind === "game") return true;
  return isConsoleBrandCategory(opts.category);
}

export function isGiftCategory(cat: {
  isGift?: boolean;
  slug?: string;
  name?: string;
}) {
  if (cat.isGift) return true;
  const slug = String(cat.slug || "")
    .trim()
    .toLowerCase();
  const name = String(cat.name || "")
    .trim()
    .toLowerCase();
  return (
    slug === "gifts" ||
    slug === "საჩუქრები" ||
    name === "საჩუქრები" ||
    name === "gifts"
  );
}

export function categoryHref(cat: { slug?: string; isGift?: boolean; name?: string }) {
  if (isGiftCategory(cat)) return "/gifts";
  const slug = String(cat.slug || "").trim();
  if (!slug) return "/";
  return `/category/${encodeURIComponent(slug)}`;
}

export function categoryLabel(
  cat: { name?: string; nameEn?: string; slug?: string },
  lang: "ka" | "en",
) {
  if (lang === "en") {
    return String(cat.nameEn || cat.name || cat.slug || "").trim();
  }
  return String(cat.name || cat.nameEn || cat.slug || "").trim();
}

function idSet(product: { categoryIds?: unknown }) {
  const raw = Array.isArray(product.categoryIds) ? product.categoryIds : [];
  return new Set(raw.map((id) => String(id)));
}

export function findCategoryByRoute(
  categories: ICategory[],
  platform?: string,
) {
  const key = brandKey(platform);
  if (!key) return null;
  return (
    categories.find((cat) => brandKey(cat.slug) === key) ||
    categories.find((cat) => brandKey(cat.name) === key) ||
    categories.find((cat) => brandKey(cat.nameEn) === key) ||
    null
  );
}

function giftCategoryId(categories: ICategory[]) {
  const gifts = categories.find((c) => isGiftCategory(c));
  return gifts ? String(gifts._id) : "";
}

/** Gift tag and/or gifts categoryId — exclusive to gift shop routes. */
export function isGiftAssigned(
  product: { categoryIds?: unknown; tags?: unknown },
  categories: ICategory[],
) {
  if (hasGiftTag(product.tags)) return true;
  const giftId = giftCategoryId(categories);
  return Boolean(giftId && idSet(product).has(giftId));
}

/**
 * True when a product belongs on a category route.
 * Prefers categoryIds; falls back to legacy brand / kind / gift tags.
 *
 * Rules:
 * - Gift assignment (categoryIds gifts / საჩუქარი tag) is exclusive to gift routes.
 * - Once categoryIds are set they are authoritative: no kind=accessory/game or
 *   legacy brand fallthrough into a route whose id is not listed.
 */
export function productMatchesCategory(
  product: IProduct,
  platform: string | undefined,
  categories: ICategory[],
) {
  const route = brandKey(platform);
  if (!route || route === "all") return true;

  const cat = findCategoryByRoute(categories, platform);
  const ids = idSet(product);
  const routeIsGift = isGiftCategory(cat || { slug: route });

  if (routeIsGift) {
    if (cat && ids.has(String(cat._id))) return true;
    return hasGiftTag(product.tags);
  }

  // Gifts must not leak into accessories / brands / games / other shop routes.
  if (isGiftAssigned(product, categories)) return false;

  // kind "other" (სხვა / ნივთი) is never games/accessories catalog stock.
  if (
    parseKind(product.kind) === "other" &&
    (route === "games" ||
      route === "დისკები" ||
      route === "accessories" ||
      route === "აქსესუარები")
  ) {
    return false;
  }

  if (cat && ids.has(String(cat._id))) return true;

  // Explicit categoryIds that omit this route → no kind / brand fallback,
  // except games/accessories-only membership: still allow brand pages via platforms
  // (admin often picks დისკები alone and leaves a stale legacy brand category).
  if (ids.size > 0) {
    const onlyKindRoutes = [...ids].every((id) => {
      const hit = categories.find((item) => String(item._id) === id);
      const slug = brandKey(hit?.slug);
      return (
        slug === "games" ||
        slug === "დისკები" ||
        slug === "accessories" ||
        slug === "აქსესუარები"
      );
    });
    if (onlyKindRoutes && isConsoleBrandCategory(cat)) {
      return productPlatformsMatchBrand(product, route);
    }
    return false;
  }

  if (route === "games" || route === "დისკები") {
    return productKind(product) === "game";
  }
  if (route === "accessories" || route === "აქსესუარები") {
    return productKind(product) === "accessory";
  }

  return matchesBrand(product, platform);
}

/** Brand match using platforms only (ignores a stale legacy product.category). */
function productPlatformsMatchBrand(
  product: IProduct,
  route: string,
): boolean {
  return matchesBrand(
    {
      platforms: product.platforms,
      platform: product.platform,
      title: product.title,
      // Empty category so a leftover PlayStation label cannot override Xbox 360.
      category: "",
    },
    route,
  );
}

/** Infer checkbox ids for older products that only have category/kind/tags. */
export function inferCategoryIds(
  product: IProduct,
  categories: ICategory[],
): string[] {
  const existing = idSet(product);
  if (existing.size) return [...existing];

  const out = new Set<string>();
  const brand = String(product.category || "").trim();
  if (brand) {
    const hit =
      findCategoryByRoute(categories, brand) ||
      categories.find(
        (c) =>
          brandKey(c.slug) === brandKey(brand) ||
          brandKey(c.name) === brandKey(brand) ||
          brandKey(c.nameEn) === brandKey(brand),
      );
    if (hit) out.add(String(hit._id));
  }

  const kind = productKind(product);
  if (kind === "game") {
    const games = categories.find((c) => brandKey(c.slug) === "games");
    if (games) out.add(String(games._id));
  }
  if (kind === "accessory") {
    const accessories = categories.find(
      (c) => brandKey(c.slug) === "accessories",
    );
    if (accessories) out.add(String(accessories._id));
  }
  if (hasGiftTag(product.tags)) {
    const gifts = categories.find((c) => isGiftCategory(c));
    if (gifts) out.add(String(gifts._id));
  }
  return [...out];
}
