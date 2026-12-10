import type { ICategory, IProduct } from "../types";
import { isBannerProduct } from "./pricing";
import { isSold } from "./productAvailability";
import { productKind } from "./productKind";
import {
  isGiftAssigned,
  productMatchesCategory,
} from "./categoryMatch";
import { brandKey } from "./brandMatch";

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

export function activeCatalog(products: IProduct[]): IProduct[] {
  return products.filter((p) => !isBannerProduct(p) && !isSold(p));
}

export function bestsellersPool(products: IProduct[]): IProduct[] {
  const active = activeCatalog(products);
  return active.some((p) => p.isBestSeller)
    ? active.filter((p) => p.isBestSeller)
    : active;
}

export function newestPool(products: IProduct[]): IProduct[] {
  return [...activeCatalog(products)].sort(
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
): IProduct[] {
  return activeCatalog(products).filter((p) => {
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
