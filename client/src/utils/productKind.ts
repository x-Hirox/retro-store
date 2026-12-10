import { productPlatforms } from "./productPlatforms";

export type ProductKind = "console" | "game" | "accessory" | "other";

export const KIND_OPTIONS: { value: ProductKind; label: string }[] = [
  { value: "console", label: "კონსოლი" },
  { value: "game", label: "დისკი" },
  { value: "accessory", label: "აქსესუარი" },
  { value: "other", label: "სხვა / ნივთი" },
];

export const KIND_ROUTES: Record<string, ProductKind> = {
  accessories: "accessory",
  games: "game",
};

export function parseKind(value: unknown): ProductKind | "" {
  const v = String(value || "")
    .toLowerCase()
    .trim();
  if (v === "console" || v === "game" || v === "accessory" || v === "other") {
    return v;
  }
  return "";
}

export function productKind(product: {
  kind?: string;
  title?: string;
  category?: string;
  platform?: string;
  platforms?: string[];
  description?: string;
}): ProductKind {
  const explicit = parseKind(product.kind);
  if (explicit) return explicit;
  const extra = productPlatforms(product).join(" ");
  const title = `${product.title || ""} ${extra}`.toLowerCase();
  const cat = (product.category || "").toLowerCase();
  if (/accessor|აქსესუარ/.test(cat)) return "accessory";
  if (/game|თამაშ|cartridge|კარტრიჯ/.test(cat) && !/console|კონსოლ/.test(cat)) {
    return "game";
  }
  if (/კონსოლ|console|handheld|game stick|game box/.test(title)) return "console";
  if (
    /memory card|memory stick|მეხსიერების ბარათ|controller|charger|დამტენ|cable|კაბელ|adapter|გადამყვან/.test(
      title,
    )
  ) {
    return "accessory";
  }
  if (
    /cartridge|კარტრიჯ|disc|დისკ|\bgame\b|თამაშ/.test(title) &&
    !/console|კონსოლ/.test(title)
  ) {
    return "game";
  }
  return "console";
}

export function kindLabel(value: ProductKind) {
  return KIND_OPTIONS.find((item) => item.value === value)?.label || "კონსოლი";
}

export function isConsoleProduct(product: Parameters<typeof productKind>[0]) {
  return productKind(product) === "console";
}

export function isGameProduct(product: Parameters<typeof productKind>[0]) {
  return productKind(product) === "game";
}

export function isAccessoryProduct(product: Parameters<typeof productKind>[0]) {
  return productKind(product) === "accessory";
}

export function isOtherProduct(product: Parameters<typeof productKind>[0]) {
  return productKind(product) === "other";
}

/** Brand grids: console → accessory → game → other. */
export function kindSortPriority(kind: ProductKind | ""): number {
  switch (kind) {
    case "console":
      return 0;
    case "accessory":
      return 1;
    case "game":
      return 2;
    case "other":
      return 3;
    default:
      return 4;
  }
}

export function compareByKindPriority(
  a: Parameters<typeof productKind>[0],
  b: Parameters<typeof productKind>[0],
): number {
  return kindSortPriority(productKind(a)) - kindSortPriority(productKind(b));
}

/**
 * Brand-category ordering helper.
 * - Default / relevance: kind priority dominates (consoles float up).
 * - User primary sort (newest, price, …): keep that order; kind is secondary.
 */
export function sortProductsByKindPriority<
  T extends Parameters<typeof productKind>[0],
>(
  products: T[],
  primaryCompare?: (a: T, b: T) => number,
): T[] {
  return [...products].sort((a, b) => {
    if (primaryCompare) {
      const primary = primaryCompare(a, b);
      if (primary !== 0) return primary;
      return compareByKindPriority(a, b);
    }
    return compareByKindPriority(a, b);
  });
}
