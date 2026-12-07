import type { Request } from "express";

/**
 * Live Vercel/Cloudflare already 308 apex → www. Canonicals, sitemap, and
 * og:url must use the same primary host or GSC reports
 * "Duplicate, Google chose different canonical than user".
 */
export const PRIMARY_HOST = "www.retrobit.ge";

function publicSiteUrl(raw: string) {
  const trimmed = String(raw || "").replace(/\/+$/, "");
  try {
    const url = new URL(trimmed);
    if (
      url.hostname === "retrobit.ge" ||
      url.hostname === "www.retrobit.ge"
    ) {
      url.hostname = PRIMARY_HOST;
    }
    return url.origin;
  } catch {
    return `https://${PRIMARY_HOST}`;
  }
}

export const SITE_URL = publicSiteUrl(
  process.env.SITE_URL || `https://${PRIMARY_HOST}`,
);

export const DEFAULT_OG_IMAGE = `${SITE_URL}/retrobit.png`;

export const DEFAULT_TITLE =
  "RetroBit.ge — რეტრო კონსოლები და თამაშები თბილისში";

export const CONTACT = {
  name: "RetroBit",
  phoneDisplay: "+995 595 95 00 39",
  phoneE164: "+995595950039",
  email: "retrobit.support@gmail.com",
  hoursKa: "ორშ–კვი 10:00–22:00",
  opens: "10:00",
  closes: "22:00",
  city: "Tbilisi",
  cityKa: "თბილისი, საქართველო",
  country: "GE",
};

export const DEFAULT_DESCRIPTION =
  "მეორადი რეტრო კონსოლები და თამაშები თბილისში: Nintendo, PlayStation, Sega, Xbox და R36S. კონტაქტი: +995 595 95 00 39, retrobit.support@gmail.com. მიწოდება საქართველოში — retrobit.ge";

export function collectSameAs(settings?: {
  socialInstagram?: string;
  socialFacebook?: string;
  socialTiktok?: string;
  socialYoutube?: string;
  socialX?: string;
  extraSocials?: { label?: string; url?: string }[];
} | null) {
  const extras = Array.isArray(settings?.extraSocials) ? settings.extraSocials : [];
  return [
    settings?.socialInstagram,
    settings?.socialFacebook,
    settings?.socialTiktok,
    settings?.socialYoutube,
    settings?.socialX,
    ...extras.map((row) => row?.url),
  ]
    .map((url) => String(url || "").trim())
    .filter((url) => /^https?:\/\//i.test(url));
}

const CRAWLER_UA =
  /googlebot|google-inspectiontool|bingbot|bingpreview|slurp|duckduckbot|baiduspider|yandex|facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|telegrambot|whatsapp|pinterest|discordbot|applebot|semrushbot|ahrefsbot|dotbot|embedly|quora|outbrain|vkshare/i;

export function isCrawler(req: Request) {
  return CRAWLER_UA.test(String(req.headers["user-agent"] || ""));
}

export function escapeXml(value: string) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function escapeHtml(value: string) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function absUrl(url?: string | null) {
  const raw = String(url || "").trim();
  if (!raw) return DEFAULT_OG_IMAGE;
  if (/^https?:\/\//i.test(raw) || raw.startsWith("//")) {
    try {
      const parsed = new URL(raw.startsWith("//") ? `https:${raw}` : raw);
      if (
        parsed.hostname === "retrobit.ge" ||
        parsed.hostname === "www.retrobit.ge"
      ) {
        parsed.hostname = PRIMARY_HOST;
      }
      return parsed.toString();
    } catch {
      return raw.startsWith("//") ? `https:${raw}` : raw;
    }
  }
  return `${SITE_URL}${raw.startsWith("/") ? raw : `/${raw}`}`;
}

export function sitePath(path: string) {
  if (!path || path === "/") return SITE_URL + "/";
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${clean}`;
}

export const STATIC_PAGES: {
  path: string;
  priority: string;
  changefreq: string;
}[] = [
  { path: "/", priority: "1.0", changefreq: "daily" },
  { path: "/gifts", priority: "0.9", changefreq: "weekly" },
  { path: "/sell", priority: "0.6", changefreq: "monthly" },
  { path: "/returns", priority: "0.5", changefreq: "monthly" },
  { path: "/play", priority: "0.4", changefreq: "monthly" },
];

/** Canonical storefront category URL segments (casing matters for sitemap). */
export const CATEGORY_BRANDS = [
  "Nintendo",
  "PlayStation",
  "Xbox",
  "Sega",
  "Chinese Consoles",
  "accessories",
  "games",
];

const CATEGORY_BRAND_BY_KEY = new Map(
  CATEGORY_BRANDS.map((brand) => [brand.toLowerCase(), brand]),
);

/** Map any brand casing (e.g. platform-card "playstation") to URL slug. */
export function canonicalCategoryBrand(raw?: string | null) {
  const value = String(raw || "").trim();
  if (!value) return "";
  return CATEGORY_BRAND_BY_KEY.get(value.toLowerCase()) || value;
}
