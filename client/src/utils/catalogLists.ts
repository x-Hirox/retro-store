import type { ICategory, IProduct } from "../types";
import { isBannerProduct } from "./pricing";
import { isSold } from "./productAvailability";
import { productKind } from "./productKind";
import {
  isGiftAssigned,
  productMatchesCategory,
} from "./categoryMatch";
import { brandKey, matchesBrand } from "./brandMatch";
import { hasGiftTag } from "./tags";

/** Min cards before a home product row is shown (avoids sparse single-item rows). */
export const HOME_ROW_MIN = 2;

/** Home carousel preview cap (full list lives on /bestsellers or /newest). */
export const HOME_ROW_PREVIEW = 12;

/** Stable newest-first key: ObjectId time, then updatedAt. */
export function newestSortKey(product: IProduct): number {
  const id = String(product._id || "");
  if (/^[a-f0-9]{24}$/i.test(id)) {
    return parseInt(id.slice(0, 8), 16) * 1000;
  }
  const updated = Date.parse(String(product.updatedAt || ""));
  if (Number.isFinite(updated) && updated > 0) return updated;
  return 0;
}

export function activeCatalog(
  products: IProduct[],
  includeSold = false,
): IProduct[] {
  return products.filter(
    (p) => !isBannerProduct(p) && (includeSold || !isSold(p)),
  );
}

export function bestsellersPool(
  products: IProduct[],
  categories: ICategory[] = [],
  includeSold = false,
): IProduct[] {
  const active = activeCatalog(products, includeSold);
  const pool = active.some((p) => p.isBestSeller)
    ? active.filter((p) => p.isBestSeller)
    : active;
  return sortBestsellersRow(pool, categories);
}

function giftAssigned(
  product: IProduct,
  categories: ICategory[],
): boolean {
  if (categories.length) return isGiftAssigned(product, categories);
  if (hasGiftTag(product.tags)) return true;
  const cat = brandKey(product.category);
  return cat === "gifts" || cat === "საჩუქრები";
}

function chineseConsole(
  product: IProduct,
  categories: ICategory[],
): boolean {
  if (categories.length) {
    return productMatchesCategory(product, "Chinese Consoles", categories);
  }
  const cat = brandKey(product.category);
  if (cat === "chinese consoles" || cat === "ჩინური კონსოლები") return true;
  return matchesBrand(product, "chinese consoles");
}

/**
 * Home „ყველაზე გაყიდვადი“ order within the existing bestseller set:
 * regular consoles, then Chinese consoles, then gifts, then accessories,
 * discs, and anything else. Stable within each group.
 */
export function bestsellerRowPriority(
  product: IProduct,
  categories: ICategory[] = [],
): number {
  if (giftAssigned(product, categories)) return 2;
  if (chineseConsole(product, categories)) return 1;
  const kind = productKind(product);
  if (kind === "console") return 0;
  if (kind === "accessory") return 3;
  if (kind === "game") return 4;
  return 5;
}

export function sortBestsellersRow(
  products: IProduct[],
  categories: ICategory[] = [],
): IProduct[] {
  return products
    .map((product, index) => ({ product, index }))
    .sort((a, b) => {
      const delta =
        bestsellerRowPriority(a.product, categories) -
        bestsellerRowPriority(b.product, categories);
      return delta !== 0 ? delta : a.index - b.index;
    })
    .map((item) => item.product);
}

export function newestPool(
  products: IProduct[],
  includeSold = false,
): IProduct[] {
  return [...activeCatalog(products, includeSold)].sort(
    (a, b) => newestSortKey(b) - newestSortKey(a),
  );
}

function isChineseConsole(
  product: IProduct,
  categories: ICategory[],
): boolean {
  return productMatchesCategory(product, "Chinese Consoles", categories);
}

/** დისკები — game/disc kind via games route membership (active only). */
export function discsPool(
  products: IProduct[],
  categories: ICategory[],
): IProduct[] {
  return activeCatalog(products).filter((p) =>
    productMatchesCategory(p, "games", categories),
  );
}

/** აქსესუარები — accessory kind via accessories route membership (active only). */
export function accessoriesPool(
  products: IProduct[],
  categories: ICategory[],
): IProduct[] {
  return activeCatalog(products).filter((p) =>
    productMatchesCategory(p, "accessories", categories),
  );
}

/**
 * კონსოლები — console kind, not gifts, not Chinese Consoles brand
 * (those have their own home row).
 */
export function consolesPool(
  products: IProduct[],
  categories: ICategory[],
  includeSold = false,
): IProduct[] {
  return activeCatalog(products, includeSold).filter((p) => {
    if (isGiftAssigned(p, categories)) return false;
    if (isChineseConsole(p, categories)) return false;
    return productKind(p) === "console";
  });
}

/** ჩინური კონსოლები */
export function chineseConsolesPool(
  products: IProduct[],
  categories: ICategory[],
): IProduct[] {
  return activeCatalog(products).filter((p) => isChineseConsole(p, categories));
}

/** საჩუქრები */
export function giftsPool(
  products: IProduct[],
  categories: ICategory[],
): IProduct[] {
  return activeCatalog(products).filter((p) => isGiftAssigned(p, categories));
}

/** Brand-scoped active products for optional brand rows. */
export function brandPool(
  products: IProduct[],
  categories: ICategory[],
  platform: string,
): IProduct[] {
  return activeCatalog(products).filter((p) =>
    productMatchesCategory(p, platform, categories),
  );
}

export function chineseCategoryPath(categories: ICategory[]): string {
  const hit = categories.find(
    (c) => brandKey(c.slug) === "chinese consoles" || brandKey(c.name) === "chinese consoles",
  );
  const slug = hit?.slug || "Chinese Consoles";
  return `/category/${encodeURIComponent(slug)}`;
}
