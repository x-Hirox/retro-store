/** YouTube video ID: 11 chars (letters, digits, _ -). */
const YT_ID = /^[\w-]{11}$/;

function pickId(raw: string): string | null {
  const id = String(raw || "").trim();
  return YT_ID.test(id) ? id : null;
}

/**
 * Extract an 11-char video ID from watch / youtu.be / shorts / embed / v URLs.
 */
export function extractYoutubeId(input: unknown): string | null {
  const raw = String(input || "").trim();
  if (!raw) return null;
  if (YT_ID.test(raw)) return raw;

  let url: URL;
  try {
    const withScheme = /^https?:\/\//i.test(raw)
      ? raw
      : raw.startsWith("//")
        ? `https:${raw}`
        : `https://${raw}`;
    url = new URL(withScheme);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^www\./i, "").toLowerCase();
  if (
    host !== "youtube.com" &&
    host !== "m.youtube.com" &&
    host !== "youtu.be" &&
    host !== "music.youtube.com"
  ) {
    return null;
  }

  if (host === "youtu.be") {
    return pickId(url.pathname.split("/").filter(Boolean)[0] || "");
  }

  const parts = url.pathname.split("/").filter(Boolean);
  const head = (parts[0] || "").toLowerCase();

  if (head === "watch" || url.pathname === "/" || !head) {
    return pickId(url.searchParams.get("v") || "");
  }
  if (head === "shorts" || head === "embed" || head === "v" || head === "live") {
    return pickId(parts[1] || "");
  }

  const fromQuery = pickId(url.searchParams.get("v") || "");
  if (fromQuery) return fromQuery;

  return null;
}

/** Canonical persist form: https://www.youtube.com/watch?v={ID} — invalid → "". */
export function cleanYoutubeUrl(input: unknown): string {
  const id = extractYoutubeId(input);
  return id ? `https://www.youtube.com/watch?v=${id}` : "";
}

export function toYoutubeEmbedUrl(input: unknown): string | null {
  const id = extractYoutubeId(input);
  return id ? `https://www.youtube.com/embed/${id}?rel=0` : null;
}
