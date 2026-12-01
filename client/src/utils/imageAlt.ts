import { platformsLabel } from "./productPlatforms";

export function productImageAlt(
  product: {
    title?: string;
    platform?: string;
    platforms?: string[];
    category?: string;
  },
  extra?: string,
) {
  const platform = platformsLabel(product);
  const bits = [product.title, platform || product.category, extra]
    .map((item) => String(item || "").trim())
    .filter(Boolean);
  return bits.length ? `${bits.join(" — ")} | RetroBit` : "RetroBit";
}
