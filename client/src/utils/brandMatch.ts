import { productPlatforms } from "./productPlatforms";

const ALIASES: Record<string, string[]> = {
  playstation: [
    "playstation",
    "play station",
    "ps1",
    "ps2",
    "ps3",
    "ps4",
    "ps5",
    "psp",
    "vita",
  ],
  nintendo: [
    "nintendo",
    "nes",
    "snes",
    "n64",
    "gamecube",
    "game cube",
    "wii",
    "switch",
    "gameboy",
    "game boy",
    "3ds",
    "dsi",
    "nds",
    "ndsi",
    "dsl",
    "gba",
    "game boy advance",
    "nintendo ds",
    "nintendo ds lite",
    "ds lite",
    "nintendo dsi",
    "nintendo 3ds",
  ],
  xbox: ["xbox"],
  sega: ["sega", "genesis", "mega drive", "dreamcast", "saturn", "master system"],
  bundles: ["bundle", "ბუნდლ", "კომპლექტ", "ნაკრებ"],
  accessories: ["accessories", "accessor", "აქსესუარ", "controller", "ჯოისტიკ", "charger"],
  "chinese consoles": [
    "chinese consoles",
    "anbernic",
    "miyoo",
    "powkiddy",
    "retroid",
    "r36s",
    "m15 pro",
    "m15pro",
    "m15-pro",
    "game stick",
    "gamestick",
    "sup",
    "sup game box",
    "chinese",
  ],
  "atari & more": ["atari", "coleco", "turbografx", "turbo grafx"],
  atari: ["atari", "coleco", "turbografx"],
};

export function brandKey(platform?: string) {
  return decodeURIComponent(platform || "")
    .toLowerCase()
    .trim();
}

/** True when `alias` appears as its own token in `haystack` (not a mid-word substring). */
function aliasHits(haystack: string, alias: string) {
  const a = alias.toLowerCase().trim();
  if (!a) return false;
  if (haystack === a) return true;
  // Prefix aliases like "accessor" → "accessories" / Georgian stems.
  if (a.length >= 5 && haystack.startsWith(a)) return true;
  const escaped = a
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\s+/g, "\\s+");
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?=[^a-z0-9]|$)`, "i").test(
    haystack,
  );
}

export function brandFromPlatformName(name: string) {
  const n = name.toLowerCase().trim();
  if (!n) return "";
  // Prefer the longest matching alias so short keys like "nes" do not steal
  // "Sega Genesis" / "genesis" from Sega, and never match inside "chinese".
  let bestBrand = "";
  let bestLen = 0;
  for (const [brand, keys] of Object.entries(ALIASES)) {
    for (const k of keys) {
      if (!aliasHits(n, k)) continue;
      if (k.length > bestLen) {
        bestLen = k.length;
        bestBrand = brand;
      }
    }
  }
  return bestBrand;
}

const PLATFORM_BRAND_LABELS: Record<string, string> = {
  playstation: "PlayStation",
  nintendo: "Nintendo",
  xbox: "Xbox",
  sega: "Sega",
  "chinese consoles": "Chinese Consoles",
  atari: "Atari",
  "atari & more": "Atari",
};

/** Canonical brand label (Xbox / PlayStation / …) from platforms, else legacy category. */
export function inferProductBrand(product: {
  title?: string;
  category?: string;
  platform?: string;
  platforms?: string[];
}): string {
  for (const name of productPlatforms(product)) {
    const key = brandFromPlatformName(name);
    if (!key || key === "accessories" || key === "bundles") continue;
    const hit = PLATFORM_BRAND_LABELS[key];
    if (hit) return hit;
  }
  const cat = String(product.category || "").trim();
  const catKey = brandFromPlatformName(cat) || brandKey(cat);
  if (catKey && PLATFORM_BRAND_LABELS[catKey]) {
    return PLATFORM_BRAND_LABELS[catKey];
  }
  if (
    cat &&
    catKey !== "games" &&
    catKey !== "დისკები" &&
    catKey !== "accessories" &&
    catKey !== "აქსესუარები" &&
    catKey !== "gifts" &&
    catKey !== "საჩუქრები"
  ) {
    return cat;
  }
  return "";
}

export function matchesBrand(
  product: {
    title?: string;
    category?: string;
    platform?: string;
    platforms?: string[];
    description?: string;
  },
  platform?: string,
) {
  const brand = brandKey(platform);
  if (!brand || brand === "all") return true;
  const cat = brandKey(product.category);
  if (cat) {
    if (cat === brand) return true;
    const catBrand = brandFromPlatformName(cat);
    // Admin brand/category is authoritative once it maps to a known family.
    // Do not fall through to loose alias checks (e.g. "nes" inside "chinese").
    if (catBrand) return catBrand === brand;
  }
  return productPlatforms(product).some(
    (name) => brandFromPlatformName(name) === brand,
  );
}
