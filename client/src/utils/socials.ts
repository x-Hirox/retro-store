export type ExtraSocial = { label?: string; url?: string };

export type SocialSettings = {
  socialFacebook?: string;
  socialInstagram?: string;
  socialTiktok?: string;
  socialYoutube?: string;
  socialX?: string;
  extraSocials?: ExtraSocial[];
};

export function normalizeHttpUrl(value?: string | null) {
  const raw = String(value || "").trim();
  if (!raw || raw === "#" || /^javascript:/i.test(raw) || /^data:/i.test(raw)) {
    return "";
  }
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith("//")) return `https:${raw}`;
  if (/^(www\.)?[\w.-]+\.[a-z]{2,}([/:?#].*)?$/i.test(raw)) {
    return `https://${raw}`;
  }
  return "";
}

export function listedSocials(settings?: SocialSettings | null) {
  const extras = Array.isArray(settings?.extraSocials) ? settings!.extraSocials! : [];
  return [
    { key: "facebook", label: "Facebook", href: normalizeHttpUrl(settings?.socialFacebook) },
    { key: "instagram", label: "Instagram", href: normalizeHttpUrl(settings?.socialInstagram) },
    { key: "tiktok", label: "TikTok", href: normalizeHttpUrl(settings?.socialTiktok) },
    { key: "youtube", label: "YouTube", href: normalizeHttpUrl(settings?.socialYoutube) },
    { key: "x", label: "X", href: normalizeHttpUrl(settings?.socialX) },
    ...extras.map((row, index) => ({
      key: `extra-${index}`,
      label: String(row.label || "").trim() || "ლინკი",
      href: normalizeHttpUrl(row.url),
    })),
  ].filter((item) => item.href);
}
