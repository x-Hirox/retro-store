import type { IProduct, IProductColor } from "../types";

export type PrimaryColor = { name: string; hex: string };

export function productColors(product: IProduct): IProductColor[] {
  return (product.colors || []).filter((item) => String(item?.name || "").trim());
}

export function colorStock(item?: IProductColor): number {
  return Math.max(0, Math.floor(Number(item?.stock) || 0));
}

/** Admin edit: top primary vs bottom extras (colors[0] + colors[1+] when multi). */
export function splitAdminColors(product: IProduct): {
  primary: PrimaryColor | null;
  extras: IProductColor[];
  primaryStock: number;
} {
  const colors = productColors(product);
  if (colors.length >= 2) {
    return {
      primary: { name: colors[0].name, hex: colors[0].hex || "#111111" },
      extras: colors.slice(1),
      primaryStock: colorStock(colors[0]),
    };
  }
  if (colors.length === 1) {
    // Legacy single colors[] row — treat as this listing’s color, not an extra.
    return {
      primary: { name: colors[0].name, hex: colors[0].hex || "#111111" },
      extras: [],
      primaryStock:
        colorStock(colors[0]) || Math.max(0, Math.floor(Number(product.stock) || 0)),
    };
  }
  const name = String(product.colorName || "").trim();
  if (name) {
    return {
      primary: { name, hex: String(product.colorHex || "").trim() || "#111111" },
      extras: [],
      primaryStock: Math.max(0, Math.floor(Number(product.stock) || 0)),
    };
  }
  return {
    primary: null,
    extras: [],
    primaryStock: Math.max(0, Math.floor(Number(product.stock) || 0)),
  };
}

/** Persist: no extras → top stock + optional colorName; extras → colors[0]=primary. */
export function buildColorPayload(
  primary: PrimaryColor | null,
  extras: IProductColor[],
  primaryStock: number,
): {
  colors: IProductColor[];
  colorName: string;
  colorHex: string;
  stock: number;
} {
  const namedExtras = extras.filter((item) => String(item.name || "").trim());
  const primaryName = String(primary?.name || "").trim();
  const primaryHex = String(primary?.hex || "").trim() || "#111111";
  const stockTop = Math.max(0, Math.floor(Number(primaryStock) || 0));

  if (namedExtras.length === 0) {
    return {
      colors: [],
      colorName: primaryName,
      colorHex: primaryName ? primaryHex : "",
      stock: stockTop,
    };
  }

  const primaryRow: IProductColor = {
    name: primaryName,
    hex: primaryHex,
    imageUrl: "",
    stock: stockTop,
  };
  const colors = [primaryRow, ...namedExtras];
  return {
    colors,
    colorName: primaryName,
    colorHex: primaryHex,
    stock: colors.reduce((sum, item) => sum + colorStock(item), 0),
  };
}

export function pickColor(
  product: IProduct,
  colorName?: string,
): IProductColor | undefined {
  const colors = productColors(product);
  if (colors.length === 0) return undefined;
  return colors.find((item) => item.name === colorName) || colors[0];
}

export function productPhotos(product: IProduct, colorName?: string): string[] {
  const colors = productColors(product);
  // Only an explicit color name overrides the admin მთავარი ფოტო.
  // pickColor() defaults to colors[0] — that must NOT drive listing thumbs.
  const explicit = String(colorName || "").trim();
  const selected = explicit
    ? colors.find((item) => item.name === explicit)
    : undefined;
  // Explicit color: that color's photo (if set) → main → gallery.
  // No selection (catalog / initial PDP): main product image first.
  const urls = selected
    ? [selected.imageUrl, product.imageUrl, ...(product.images || [])]
    : [product.imageUrl, ...(product.images || [])];
  const unique: string[] = [];
  for (const url of urls) {
    const clean = String(url || "").trim();
    if (clean && !unique.includes(clean)) unique.push(clean);
  }
  return unique;
}

export function cartLineKey(item: { _id: string; selectedColor?: string }) {
  return item.selectedColor
    ? `${item._id}::${item.selectedColor}`
    : String(item._id);
}

export function totalStock(product: IProduct): number {
  const colors = productColors(product);
  if (colors.length > 0) {
    return colors.reduce((sum, item) => sum + colorStock(item), 0);
  }
  return Math.max(0, Math.floor(Number(product.stock) || 0));
}

export function availableStock(product: IProduct, colorName?: string): number {
  const colors = productColors(product);
  if (colors.length === 0) return totalStock(product);
  return colorStock(pickColor(product, colorName));
}

export function variantPrice(product: IProduct, color?: IProductColor): number {
  const n = Number(color?.price);
  if (Number.isFinite(n) && n > 0) return n;
  return Number(product.price) || 0;
}

export function variantDiscount(product: IProduct, color?: IProductColor): number {
  if (color && color.discount != null && Number.isFinite(Number(color.discount))) {
    return Math.min(90, Math.max(0, Number(color.discount)));
  }
  return Math.min(90, Math.max(0, Number(product.discount) || 0));
}

export function withSelectedColor(product: IProduct, colorName?: string) {
  const selected = pickColor(product, colorName);
  if (!selected) {
    return {
      ...product,
      stock: totalStock(product),
      selectedColor: undefined,
      selectedColorHex: undefined,
    };
  }
  return {
    ...product,
    imageUrl: selected.imageUrl || product.imageUrl,
    stock: availableStock(product, selected.name),
    price: variantPrice(product, selected),
    discount: variantDiscount(product, selected),
    selectedColor: selected.name,
    selectedColorHex: selected.hex,
  };
}
