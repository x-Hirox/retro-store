import type { IPlatformCard } from "../types";

export const PLATFORM_BRANDS = [
  { label: "PlayStation", value: "playstation" },
  { label: "Nintendo", value: "nintendo" },
  { label: "Xbox", value: "xbox" },
  { label: "Sega", value: "sega" },
  { label: "Chinese Consoles", value: "chinese consoles" },
  { label: "Atari", value: "atari" },
] as const;

/** Extra brand values already stored on cards (custom / legacy). */
export function brandOptionsFromCards(
  cards: Array<{ brand?: string | null }>,
): Array<{ label: string; value: string }> {
  const known = new Map<string, string>(
    PLATFORM_BRANDS.map((item) => [item.value, item.label]),
  );
  const out: Array<{ label: string; value: string }> = [
    ...PLATFORM_BRANDS.map((item) => ({
      label: item.label,
      value: item.value,
    })),
  ];
  for (const card of cards) {
    const value = String(card.brand || "")
      .trim()
      .toLowerCase();
    if (!value || known.has(value)) continue;
    // Title-case unknown brands for the admin select (known ones use labels above).
    const label = value.replace(/\b\w/g, (ch) => ch.toUpperCase());
    known.set(value, label);
    out.push({ label, value });
  }
  return out;
}

const SLUG_ALIASES: Record<string, string> = {
  "playstation 1": "ps1",
  "playstation 2": "ps2",
  "playstation 3": "ps3",
  "playstation 4": "ps4",
  "playstation 5": "ps5",
  "playstation portable": "psp",
  "playstation vita": "psvita",
  ps1: "ps1",
  ps2: "ps2",
  ps3: "ps3",
  ps4: "ps4",
  ps5: "ps5",
  psp: "psp",
  psvita: "psvita",
  "nintendo ds lite": "dsl",
  "ds lite": "dsl",
  dsl: "dsl",
  "nintendo dsi": "ndsi",
  dsi: "ndsi",
  ndsi: "ndsi",
  "nintendo 3ds": "3ds",
  "3ds": "3ds",
  "nintendo ds": "nds",
  nds: "nds",
  "game boy advance": "gba",
  gba: "gba",
  "nintendo switch": "switch",
  switch: "switch",
  "nintendo nes": "nes",
  nes: "nes",
  "super nintendo (snes)": "snes",
  "super nintendo": "snes",
  snes: "snes",
  "nintendo 64": "n64",
  n64: "n64",
  "nintendo gamecube": "gamecube",
  gamecube: "gamecube",
  "nintendo wii": "wii",
  wii: "wii",
  "nintendo wii u": "wii-u",
  "wii u": "wii-u",
  "wii-u": "wii-u",
  "original xbox": "xbox",
  "xbox classic": "xbox",
  xboxclassic: "xbox",
  xbox: "xbox",
  "xbox 360": "xbox360",
  xbox360: "xbox360",
  "xbox one": "xboxone",
  xboxone: "xboxone",
  "xbox series s": "xbox-series-s",
  "xbox series x": "xbox-series-x",
  xboxseriess: "xbox-series-s",
  xboxseriesx: "xbox-series-x",
  "xbox-series-s": "xbox-series-s",
  "xbox-series-x": "xbox-series-x",
  "master system": "master-system",
  "sega genesis": "sega-genesis",
  "sega saturn": "sega-saturn",
  "sega dreamcast": "sega-dreamcast",
  r36s: "r36s",
  "m15 pro": "m15-pro",
  "m15-pro": "m15-pro",
  m15pro: "m15-pro",
  sup: "sup",
};

function normalizeLabel(value?: string) {
  return decodeURIComponent(value || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

export function brandLabel(value?: string) {
  const key = String(value || "").toLowerCase();
  return PLATFORM_BRANDS.find((item) => item.value === key)?.label || value || "";
}

/** Locale-aware, case-insensitive sort for platform display names. */
export function comparePlatformNames(a: string, b: string) {
  return a.localeCompare(b, undefined, { sensitivity: "base" });
}

/** Prefer seed/admin `order`, then name — keeps Classic → 360 → One → Series. */
export function comparePlatformCards(
  a: { order?: number; name?: string },
  b: { order?: number; name?: string },
) {
  const ao = Number.isFinite(a.order) ? Number(a.order) : 9999;
  const bo = Number.isFinite(b.order) ? Number(b.order) : 9999;
  if (ao !== bo) return ao - bo;
  return comparePlatformNames(String(a.name || ""), String(b.name || ""));
}

export function slugFromName(name: string) {
  const key = name.trim().toLowerCase();
  if (SLUG_ALIASES[key]) return SLUG_ALIASES[key];
  return key
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

/** True when a product platform label refers to this console card (name/slug/aliases). */
export function platformLabelMatchesCard(
  platformName: string,
  slug?: string,
  name?: string,
) {
  const platform = normalizeLabel(platformName);
  if (!platform) return false;
  const cardSlug = normalizeLabel(slug);
  const cardName = normalizeLabel(name);
  const alias = slugFromName(platformName);

  const isOriginalDs = cardSlug === "nds" || cardName === "nintendo ds";
  const isDsLite =
    cardSlug === "dsl" ||
    cardName === "nintendo ds lite" ||
    cardName === "ds lite";
  const isDsi =
    cardSlug === "ndsi" ||
    cardName === "nintendo dsi" ||
    cardName === "dsi";
  if (isOriginalDs) {
    return platform === "nds" || platform === "nintendo ds";
  }
  if (isDsLite) {
    return (
      platform === "dsl" ||
      platform === "nintendo ds lite" ||
      platform === "ds lite"
    );
  }
  if (isDsi) {
    return (
      platform === "ndsi" ||
      platform === "nintendo dsi" ||
      platform === "dsi"
    );
  }

  // Xbox Classic keeps slug `xbox`. Only exact Classic / Original / bare Xbox
  // labels match — never Xbox 360 / One / Series (their aliases are longer).
  const isXboxClassic =
    cardSlug === "xbox" ||
    cardName === "xbox classic" ||
    cardName === "original xbox";
  if (isXboxClassic) {
    return (
      platform === "xbox" ||
      platform === "xbox classic" ||
      platform === "original xbox" ||
      platform === "xboxclassic" ||
      alias === "xbox"
    );
  }

  const isM15 =
    cardSlug === "m15-pro" ||
    cardSlug === "m15pro" ||
    cardName === "m15 pro";
  if (isM15) {
    return (
      platform === "m15 pro" ||
      platform === "m15-pro" ||
      platform === "m15pro"
    );
  }
  const isSup = cardSlug === "sup" || cardName === "sup";
  if (isSup) return platform === "sup";

  if (platform === cardSlug || platform === cardName) return true;
  if (alias && (alias === cardSlug || alias === slugFromName(cardName))) {
    return true;
  }
  return false;
}

/** Resolve a product platform label to an existing Platform Card, if any. */
export function findPlatformCard(
  cards: IPlatformCard[],
  platformName: string,
): IPlatformCard | undefined {
  const want = normalizeLabel(platformName);
  if (!want || !cards.length) return undefined;
  const alias = slugFromName(platformName);
  return (
    cards.find((card) =>
      platformLabelMatchesCard(platformName, card.slug, card.name),
    ) ||
    cards.find((card) => {
      const slug = normalizeLabel(card.slug);
      const name = normalizeLabel(card.name);
      return (
        slug === want ||
        name === want ||
        (alias && (slug === alias || slugFromName(card.name) === alias))
      );
    })
  );
}

export function groupPlatformNav(
  cards: IPlatformCard[],
  fallback: Array<{ name: string; sub: string[] }>,
) {
  if (!cards.length) {
    return fallback.map((cat) => ({
      name: cat.name,
      // Fallback lists are already in historical order — keep that sequence.
      sub: cat.sub.map((item) => ({ name: item, slug: item })),
    }));
  }
  return fallback.map((cat) => {
    if (!cat.sub.length) {
      return { name: cat.name, sub: [] as Array<{ name: string; slug: string }> };
    }
    const brand = cat.name.toLowerCase();
    const sub = cards
      .filter((card) => card.brand.toLowerCase() === brand)
      .sort(comparePlatformCards)
      .map((card) => ({ name: card.name, slug: card.slug }));
    return { name: cat.name, sub };
  });
}
