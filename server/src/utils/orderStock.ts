import Product from "../models/Product.js";

type OrderLike = {
  stockDecremented?: boolean;
  orderItems: { product: unknown; quantity: number; color?: string }[];
};

export async function changeStock(
  productId: unknown,
  qty: number,
  color?: string,
  opts?: { force?: boolean },
) {
  const abs = Math.abs(qty);
  const force = Boolean(opts?.force);
  if (color) {
    const filter =
      qty < 0 && !force
        ? {
            _id: productId,
            colors: { $elemMatch: { name: color, stock: { $gte: abs } } },
          }
        : { _id: productId, colors: { $elemMatch: { name: color } } };
    return Product.findOneAndUpdate(
      filter,
      { $inc: { stock: qty, "colors.$.stock": qty } },
      { new: true },
    );
  }
  const filter =
    qty < 0 && !force
      ? { _id: productId, stock: { $gte: abs } }
      : { _id: productId };
  return Product.findOneAndUpdate(
    filter,
    { $inc: { stock: qty } },
    { new: true },
  );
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
    const updated = await changeStock(
      item.product,
      -item.quantity,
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
    await changeStock(item.product, item.quantity, item.color || "", {
      force: true,
    });
  }
  order.stockDecremented = false;
  return true;
}
