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
  accessories: ["accessor", "აქსესუარ", "controller", "ჯოისტიკ", "charger"],
  "chinese consoles": [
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

function brandFromPlatformName(name: string) {
  const n = name.toLowerCase().trim();
  if (!n) return "";
  // Prefer the longest matching alias so short keys like "nes" do not steal
  // "Sega Genesis" / "genesis" from Sega via substring includes().
  let bestBrand = "";
  let bestLen = 0;
  for (const [brand, keys] of Object.entries(ALIASES)) {
    for (const k of keys) {
      if (!(n === k || n.includes(k))) continue;
      if (k.length > bestLen) {
        bestLen = k.length;
        bestBrand = brand;
      }
    }
  }
  return bestBrand;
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
  if (cat && (cat === brand || brandFromPlatformName(cat) === brand)) return true;
  if (productPlatforms(product).some((name) => brandFromPlatformName(name) === brand)) {
    return true;
  }
  const keys = ALIASES[brand];
  if (!keys || !cat) return false;
  return keys.some((k) => cat === k || cat.includes(k));
}
