import mongoose from "mongoose";
import Product from "../models/Product.js";

type OrderLike = {
  stockDecremented?: boolean;
  orderItems: { product: unknown; quantity: number; color?: string }[];
};

type ProductDoc = {
  stock?: number;
  colors?: { name?: string; stock?: number }[];
  save: () => Promise<unknown>;
};

/**
 * Clamp stock ≥ 0 and keep top-level stock in sync with color stocks.
 * When total hits 0, storefront/SEO availability (derived from stock) shows sold out.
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

  if (dirty) await product.save();
  return product;
}

export async function changeStock(
  productId: unknown,
  qty: number,
  color?: string,
  opts?: { force?: boolean },
) {
  if (productId == null || productId === "") {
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
      { _id: productId, colors: colorMatch },
      { $inc: { stock: qty, "colors.$.stock": qty } },
      { new: true },
    );
    return syncAvailability(updated);
  }

  const filter =
    qty < 0 && !force
      ? { _id: productId, stock: mongoose.trusted({ $gte: abs }) }
      : { _id: productId };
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
    if (!qty || item.product == null) {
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
  return { ok: true as const, already: false };
}

/** Restore stock only when it was previously decremented. */
export async function restoreOrderStock(order: OrderLike) {
  if (!order.stockDecremented) return false;
  for (const item of order.orderItems) {
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    if (!qty || item.product == null) continue;
    await changeStock(item.product, qty, item.color || "", {
      force: true,
    });
  }
  order.stockDecremented = false;
  return true;
}
