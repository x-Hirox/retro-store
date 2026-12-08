import type { IProduct } from "../types";
import { totalStock } from "./productColors";

/** Max sold cards shown under a catalog grid (DB keeps all). */
export const SOLD_SECTION_CAP = 20;

export function isSold(product: IProduct): boolean {
  return totalStock(product) <= 0;
}

function soldSortKey(product: IProduct): number {
  const stamped = Date.parse(String(product.soldAt || ""));
  if (Number.isFinite(stamped) && stamped > 0) return stamped;
  const updated = Date.parse(String(product.updatedAt || ""));
  if (Number.isFinite(updated) && updated > 0) return updated;
  const id = String(product._id || "");
  if (/^[a-f0-9]{24}$/i.test(id)) {
    return parseInt(id.slice(0, 8), 16) * 1000;
  }
  return 0;
}

/** Active first; sold sorted newest-sold first, capped for display. */
export function partitionByAvailability(
  list: IProduct[],
  soldCap = SOLD_SECTION_CAP,
): { active: IProduct[]; sold: IProduct[] } {
  const active: IProduct[] = [];
  const sold: IProduct[] = [];
  for (const product of list) {
    if (isSold(product)) sold.push(product);
    else active.push(product);
  }
  sold.sort((a, b) => soldSortKey(b) - soldSortKey(a));
  return { active, sold: sold.slice(0, Math.max(0, soldCap)) };
}
