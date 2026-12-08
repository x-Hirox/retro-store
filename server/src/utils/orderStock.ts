import mongoose from "mongoose";
import Product from "../models/Product.js";
import { STOCK_HOLDING_STATUSES } from "./orderStatus.js";
import { resolveSoldAt } from "./soldAt.js";

type OrderLike = {
  stockDecremented?: boolean;
  paymentStatus?: string;
  statusHistory?: { status?: string; note?: string }[];
  orderItems: { product: unknown; quantity: number; color?: string }[];
  /** Mongoose raw doc — used to detect legacy orders missing stockDecremented. */
  _doc?: { stockDecremented?: boolean };
  markModified?: (path: string) => void;
};

type ProductDoc = {
  stock?: number;
  colors?: { name?: string; stock?: number }[];
  soldAt?: Date | null;
  save: () => Promise<unknown>;
  markModified?: (path: string) => void;
};

/** Accept ObjectId, string, or populated `{ _id }`. */
function asProductId(productId: unknown): unknown {
  if (productId == null || productId === "") return null;
  if (typeof productId === "object") {
    const obj = productId as { _id?: unknown; id?: unknown };
    if (obj._id != null && obj._id !== "") return obj._id;
    if (obj.id != null && obj.id !== "") return obj.id;
  }
  return productId;
}

/**
 * Whether cancel should put stock back.
 * Prefer the stockDecremented flag; if missing/false after a real hold
 * (COD confirm, paid, or legacy create-time decrement), still restore.
 */
export function shouldRestoreOrderStock(
  order: OrderLike,
  prevStatus: string,
): boolean {
  if (order.stockDecremented === true) return true;

  const missingInDb =
    order._doc != null
      ? !Object.prototype.hasOwnProperty.call(order._doc, "stockDecremented")
      : order.stockDecremented == null;

  // Pre-flag orders decremented stock at create. PendingConfirmation never held stock.
  if (missingInDb) {
    return prevStatus !== "PendingConfirmation";
  }

  // Explicit false: unconfirmed COD reject — no hold yet.
  if (prevStatus === "PendingConfirmation") return false;

  const hist = order.statusHistory || [];
  if (hist.some((h) => /მარაგი ჩამოიჭრა/.test(String(h.note || "")))) {
    return true;
  }
  if (order.paymentStatus === "paid") return true;

  const sawCodWait = hist.some((h) => h.status === "PendingConfirmation");
  if (
    sawCodWait &&
    (STOCK_HOLDING_STATUSES as readonly string[]).includes(prevStatus)
  ) {
    return true;
  }

  return false;
}

/**
 * Clamp stock ≥ 0 and keep top-level stock in sync with color stocks.
 * When total hits 0, storefront/SEO availability (derived from stock) shows sold out.
 * Also stamps / clears soldAt for the sold-products section sort.
 */
async function syncAvailability(product: ProductDoc | null) {
  if (!product) return product;
  const colors = Array.isArray(product.colors) ? product.colors : [];
  let dirty = false;

  if (colors.length > 0) {
    for (const row of colors) {
      const n = Math.max(0, Math.floor(Number(row.stock) || 0));
      if (row.stock !== n) {
        row.stock = n;
        dirty = true;
      }
    }
    const sum = colors.reduce(
      (acc, row) => acc + Math.max(0, Math.floor(Number(row.stock) || 0)),
      0,
    );
    if (Number(product.stock) !== sum) {
      product.stock = sum;
      dirty = true;
    }
  } else {
    const n = Math.max(0, Math.floor(Number(product.stock) || 0));
    if (Number(product.stock) !== n) {
      product.stock = n;
      dirty = true;
    }
  }

  const nextSoldAt = resolveSoldAt(
    Math.max(0, Math.floor(Number(product.stock) || 0)),
    product.soldAt,
  );
  const prevMs = product.soldAt ? new Date(product.soldAt).getTime() : null;
  const nextMs = nextSoldAt ? nextSoldAt.getTime() : null;
  if (prevMs !== nextMs) {
    product.soldAt = nextSoldAt;
    product.markModified?.("soldAt");
    dirty = true;
  }

  if (dirty) await product.save();
  return product;
}

export async function changeStock(
  productId: unknown,
  qty: number,
  color?: string,
  opts?: { force?: boolean },
) {
  const id = asProductId(productId);
  if (id == null || id === "") {
    return null;
  }

  const abs = Math.abs(qty);
  const force = Boolean(opts?.force);
  const colorName = String(color || "").trim();

  // sanitizeFilter wraps bare { $gte } / { $elemMatch } in $eq and breaks casting.
  // Mark intentional operator filters as trusted (see mongoose.set("sanitizeFilter")).
  if (colorName) {
    const colorMatch =
      qty < 0 && !force
        ? mongoose.trusted({
            $elemMatch: { name: colorName, stock: { $gte: abs } },
          })
        : mongoose.trusted({ $elemMatch: { name: colorName } });
    const updated = await Product.findOneAndUpdate(
      { _id: id, colors: colorMatch },
      { $inc: { stock: qty, "colors.$.stock": qty } },
      { new: true },
    );
    return syncAvailability(updated);
  }

  const filter =
    qty < 0 && !force
      ? { _id: id, stock: mongoose.trusted({ $gte: abs }) }
      : { _id: id };
  const updated = await Product.findOneAndUpdate(
    filter,
    { $inc: { stock: qty } },
    { new: true },
  );
  return syncAvailability(updated);
}

export function availableStock(
  product: {
    stock?: number;
    colors?: { name?: string; stock?: number }[];
  },
  colorName?: string,
) {
  const hasColors = Array.isArray(product.colors) && product.colors.length > 0;
  if (hasColors) {
    if (!colorName) return 0;
    const row = product.colors?.find((c) => c.name === colorName);
    return Math.max(0, Math.floor(Number(row?.stock) || 0));
  }
  return Math.max(0, Math.floor(Number(product.stock) || 0));
}

/** Decrement stock once per order (online paid / COD confirmed). */
export async function decrementOrderStock(order: OrderLike, opts?: { force?: boolean }) {
  if (order.stockDecremented) return { ok: true as const, already: true };
  for (const item of order.orderItems) {
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    if (!qty || asProductId(item.product) == null) {
      return { ok: false as const, productId: String(item.product ?? "") };
    }
    const updated = await changeStock(
      item.product,
      -qty,
      item.color || "",
      opts,
    );
    if (!updated) {
      return { ok: false as const, productId: String(item.product) };
    }
  }
  order.stockDecremented = true;
  order.markModified?.("stockDecremented");
  return { ok: true as const, already: false };
}

/**
 * Restore stock when it was previously decremented.
 * Pass `{ force: true }` when shouldRestoreOrderStock inferred a hold
 * but stockDecremented is missing/false (legacy or flag loss).
 */
export async function restoreOrderStock(
  order: OrderLike,
  opts?: { force?: boolean },
) {
  if (!order.stockDecremented && !opts?.force) return false;
  for (const item of order.orderItems) {
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    if (!qty || asProductId(item.product) == null) continue;
    await changeStock(item.product, qty, item.color || "", {
      force: true,
    });
  }
  order.stockDecremented = false;
  order.markModified?.("stockDecremented");
  return true;
}
