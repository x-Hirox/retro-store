import type { IProduct, IProductColor } from "../types";

export type PrimaryColor = { name: string; hex: string };

function cleanName(value: unknown): string {
  return String(value || "").trim();
}

export function colorStock(item?: IProductColor): number {
  return Math.max(0, Math.floor(Number(item?.stock) || 0));
}

/**
 * Unified selectable color variants.
 * Prefer `colors[]`. Legacy single `colorName` / `colorHex` (empty colors) is
 * synthesized as one variant so storefront + admin stay consistent.
 */
export function productColors(product: IProduct): IProductColor[] {
  const fromArray = (product.colors || []).filter((item) =>
    cleanName(item?.name),
  );
  if (fromArray.length > 0) return fromArray;

  const name = cleanName(product.colorName);
  if (!name) return [];
  return [
    {
      name,
      hex: cleanName(product.colorHex) || "#111111",
      imageUrl: "",
      stock: Math.max(0, Math.floor(Number(product.stock) || 0)),
      price: null,
      discount: null,
    },
  ];
}

/** Admin form: every selectable color in one list (migrates primary+extras / legacy). */
export function adminColorVariants(product: IProduct): IProductColor[] {
  return productColors(product).map((item) => ({
    name: item.name,
    hex: item.hex || "#111111",
    imageUrl: String(item.imageUrl || "").trim(),
    stock: colorStock(item),
    price: item.price ?? null,
    discount: item.discount ?? null,
  }));
}

/**
 * Persist unified variants.
 * Named variants → `colors[]`, product.stock = sum.
 * No variants → empty colors, optional legacy color fields cleared, base stock.
 */
export function buildColorPayload(
  variants: IProductColor[],
  baseStock: number,
): {
  colors: IProductColor[];
  colorName: string;
  colorHex: string;
  stock: number;
} {
  const named = variants
    .map((item) => {
      const priceRaw = item.price;
      const discountRaw = item.discount;
      const priceNum = Number(priceRaw);
      const discountNum = Number(discountRaw);
      return {
        name: cleanName(item.name),
        hex: cleanName(item.hex) || "#111111",
        imageUrl: String(item.imageUrl || "").trim(),
        stock: colorStock(item),
        price:
          priceRaw == null || priceRaw === ("" as never) || !Number.isFinite(priceNum)
            ? null
            : priceNum,
        discount:
          discountRaw == null ||
          discountRaw === ("" as never) ||
          !Number.isFinite(discountNum)
            ? null
            : discountNum,
      };
    })
    .filter((item) => item.name);

  if (named.length === 0) {
    return {
      colors: [],
      colorName: "",
      colorHex: "",
      stock: Math.max(0, Math.floor(Number(baseStock) || 0)),
    };
  }

  return {
    colors: named,
    // Keep first as legacy mirrors for older consumers / SEO fallbacks.
    colorName: named[0].name,
    colorHex: named[0].hex,
    stock: named.reduce((sum, item) => sum + colorStock(item), 0),
  };
}

/** @deprecated Use adminColorVariants — kept for any leftover call sites. */
export function splitAdminColors(product: IProduct): {
  primary: PrimaryColor | null;
  extras: IProductColor[];
  primaryStock: number;
} {
  const colors = adminColorVariants(product);
  if (colors.length === 0) {
    return {
      primary: null,
      extras: [],
      primaryStock: Math.max(0, Math.floor(Number(product.stock) || 0)),
    };
  }
  return {
    primary: { name: colors[0].name, hex: colors[0].hex || "#111111" },
    extras: colors.slice(1),
    primaryStock: colorStock(colors[0]),
  };
}

export function findColor(
  product: IProduct,
  colorName?: string,
): IProductColor | undefined {
  const name = cleanName(colorName);
  if (!name) return undefined;
  return productColors(product).find((item) => item.name === name);
}

/** First matching color, or first variant when name missing / unknown. */
export function pickColor(
  product: IProduct,
  colorName?: string,
): IProductColor | undefined {
  const colors = productColors(product);
  if (colors.length === 0) return undefined;
  const name = cleanName(colorName);
  if (!name) return colors[0];
  return colors.find((item) => item.name === name) || colors[0];
}

/** First variant with stock > 0, else undefined. */
export function firstInStockColor(
  product: IProduct,
): IProductColor | undefined {
  return productColors(product).find((item) => colorStock(item) > 0);
}

/**
 * PDP / card photo list.
 * - No color selected → general cover, then product gallery thumbs.
 * - Color selected with variant image → that image is main; then gallery only
 *   (do NOT re-append cover — empty gallery must stay a single active image).
 * - Color selected without variant image → fall back to cover + gallery.
 */
export function productPhotos(product: IProduct, colorName?: string): string[] {
  const colors = productColors(product);
  const explicit = cleanName(colorName);
  const selected = explicit
    ? colors.find((item) => item.name === explicit)
    : undefined;
  const cover = String(product.imageUrl || "").trim();
  const gallery = (product.images || [])
    .map((url) => String(url || "").trim())
    .filter(Boolean);
  const variantImage = selected
    ? String(selected.imageUrl || "").trim()
    : "";

  const urls =
    selected && variantImage
      ? [variantImage, ...gallery]
      : [cover, ...gallery];

  const unique: string[] = [];
  for (const url of urls) {
    if (url && !unique.includes(url)) unique.push(url);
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
  const name = cleanName(colorName);
  if (!name) return totalStock(product);
  const row = findColor(product, name);
  return colorStock(row);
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

/**
 * Apply a selected color to a product line (cart / PDP).
 * Empty colorName with variants → no image/price override (cover + base price).
 */
export function withSelectedColor(product: IProduct, colorName?: string) {
  const name = cleanName(colorName);
  const colors = productColors(product);
  if (!name || colors.length === 0) {
    return {
      ...product,
      stock: totalStock(product),
      selectedColor: undefined as string | undefined,
      selectedColorHex: undefined as string | undefined,
    };
  }
  const selected = findColor(product, name) || colors[0];
  return {
    ...product,
    imageUrl: selected.imageUrl || product.imageUrl,
    stock: colorStock(selected),
    price: variantPrice(product, selected),
    discount: variantDiscount(product, selected),
    selectedColor: selected.name,
    selectedColorHex: selected.hex,
  };
}
