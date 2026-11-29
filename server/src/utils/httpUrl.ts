export function normalizeHttpUrl(value: unknown) {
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
