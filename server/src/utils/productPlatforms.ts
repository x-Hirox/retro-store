export type PlatformFields = {
  platforms?: string[] | null;
  platform?: string | null;
};

function uniqueNames(raw: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const name = String(item || "").trim().replace(/\s+/g, " ");
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
    if (out.length >= 24) break;
  }
  return out;
}

export function cleanPlatforms(
  platforms: unknown,
  platform?: unknown,
): string[] {
  const fromArray = Array.isArray(platforms)
    ? platforms.map((item) => String(item || ""))
    : [];
  const fromSingle = String(platform || "").trim();
  return uniqueNames(fromSingle ? [...fromArray, fromSingle] : fromArray);
}

export function productPlatforms(product?: PlatformFields | null): string[] {
  if (!product) return [];
  return cleanPlatforms(product.platforms, product.platform);
}

export function primaryPlatform(product?: PlatformFields | null): string {
  return productPlatforms(product)[0] || "";
}

export function platformsLabel(product?: PlatformFields | null): string {
  return productPlatforms(product).join(", ");
}
