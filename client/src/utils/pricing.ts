import type { IProduct } from "../types";
import { productColors, withSelectedColor } from "./productColors";

/**
 * Extra % off for multi-item carts/bundles.
 * Kept at 0 — a ~1% “together cheaper” cut was marketing-only and not a real offer.
 * Totals stay honest: sale prices only, no invented stack discount.
 */
export const BUNDLE_EXTRA_PCT = 0;

export function gelLari(n: number) {
  return Math.round(Number(n) || 0);
}

export function getSalePrice(product: IProduct) {
  const rawDiscount = Math.max(0, Number(product.discount) || 0);
  const original = Number(product.price) || 0;
  const final =
    rawDiscount > 0 ? gelLari(original * (1 - rawDiscount / 100)) : gelLari(original);
  const onSale = rawDiscount > 0 && original > final;
  return {
    original: gelLari(original),
    final,
    discount: onSale ? rawDiscount : 0,
    onSale,
  };
}

/** Storefront GEL: whole lari, no messy 409.18 */
export function formatGel(n: number) {
  return `${gelLari(n)} ₾`;
}

/** Sum of sale prices — no artificial bundle cut. */
export function bundleTogether(a: number, b: number) {
  const separate = gelLari(a) + gelLari(b);
  return {
    separate,
    together: separate,
    extraPct: BUNDLE_EXTRA_PCT,
  };
}

export function cartTotals(cart: Array<IProduct & { quantity: number }>) {
  const subtotal = cart.reduce(
    (sum, item) => sum + getSalePrice(item).final * Math.max(0, item.quantity || 0),
    0,
  );
  if (BUNDLE_EXTRA_PCT <= 0) {
    return { subtotal, extraOff: 0, extraPct: 0, total: subtotal };
  }
  const distinct = new Set(cart.map((item) => String(item._id || ""))).size;
  if (distinct < 2) {
    return { subtotal, extraOff: 0, extraPct: 0, total: subtotal };
  }
  const together = gelLari(subtotal * (1 - BUNDLE_EXTRA_PCT / 100));
  const total = Math.min(together, subtotal - 1);
  return {
    subtotal,
    extraOff: subtotal - total,
    extraPct: BUNDLE_EXTRA_PCT,
    total,
  };
}

export function saleRange(product: IProduct) {
  const colors = productColors(product);
  if (colors.length === 0) {
    const sale = getSalePrice(product);
    return { min: sale.final, max: sale.final };
  }
  const finals = colors.map(
    (item) => getSalePrice(withSelectedColor(product, item.name)).final,
  );
  return { min: Math.min(...finals), max: Math.max(...finals) };
}

export function isBannerProduct(product: IProduct) {
  return (
    product.category === "banner-hero" ||
    product.category === "banner-middle" ||
    product.category === "banner-bottom" ||
    !!product.isHeroBanner
  );
}
