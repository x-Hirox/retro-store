import type { Request, Response, NextFunction } from "express";

export function isAdminEmail(email?: string | null): boolean {
  const fallback = "grdzelishvilibeqa1990@gmail.com";
  const list = (process.env.ADMIN_EMAILS || fallback)
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return Boolean(email && list.includes(email.toLowerCase().trim()));
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET აკლია");
  }
  return secret;
}

/**
 * Practical CSP for API + SEO HTML responses.
 * Allows Google auth, Turnstile, Cloudinary images, GA/Meta if proxied via page.
 * Prefer report-friendly policy; tighten later with report-uri if needed.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "img-src 'self' data: blob: https://res.cloudinary.com https://*.cloudinary.com https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  // style-src + style-src-elem: Vite/React inline styles + Google Fonts CSS
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com",
  [
    "script-src",
    "'self'",
    "'unsafe-inline'",
    "https://accounts.google.com",
    "https://apis.google.com",
    "https://www.googletagmanager.com",
    "https://www.google-analytics.com",
    "https://connect.facebook.net",
    "https://challenges.cloudflare.com",
  ].join(" "),
  [
    "connect-src",
    "'self'",
    "https://retro-store.onrender.com",
    "https://*.onrender.com",
    "https://accounts.google.com",
    "https://www.googleapis.com",
    "https://www.google-analytics.com",
    "https://region1.google-analytics.com",
    "https://www.googletagmanager.com",
    "https://connect.facebook.net",
    "https://www.facebook.com",
    "https://challenges.cloudflare.com",
    "https://res.cloudinary.com",
    "https://*.cloudinary.com",
    "https://api.cloudinary.com",
  ].join(" "),
  [
    "frame-src",
    "'self'",
    "https://accounts.google.com",
    "https://challenges.cloudflare.com",
    "https://www.facebook.com",
    "https://www.youtube.com",
  ].join(" "),
  "worker-src 'self' blob:",
  "manifest-src 'self'",
].join("; ");

export function securityHeaders(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Content-Security-Policy", CONTENT_SECURITY_POLICY);
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  res.setHeader("X-DNS-Prefetch-Control", "off");
  next();
}

/**
 * In-memory hit map. Single-instance OK; use Redis/Upstash for multi-instance prod.
 */
const hits = new Map<string, number[]>();

export function rateLimit(windowMs: number, max: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const forwarded = req.headers["x-forwarded-for"];
    const forwardedIp = Array.isArray(forwarded) ? forwarded[0] : forwarded;
    const ip =
      String(req.ip || forwardedIp || req.socket?.remoteAddress || "")
        .split(",")[0]
        ?.trim() || "unknown";
    const key = `${ip}:${req.path}`;
    const now = Date.now();
    const windowStart = now - windowMs;
    const recent = (hits.get(key) || []).filter((t) => t > windowStart);
    if (recent.length >= max) {
      res.status(429).json({
        message: "ძალიან ბევრი მცდელობაა. სცადე ცოტა ხანში.",
      });
      return;
    }
    recent.push(now);
    hits.set(key, recent);
    next();
  };
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function clampText(value: unknown, max: number): string {
  return String(value || "")
    .trim()
    .slice(0, max);
}
