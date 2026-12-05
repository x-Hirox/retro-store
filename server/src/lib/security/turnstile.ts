/**
 * Cloudflare Turnstile server verify.
 * Skips verification when TURNSTILE_SECRET_KEY is unset so local/dev and
 * existing forms keep working until keys are configured on Render.
 */
import type { Request, Response, NextFunction } from "express";

let missingSecretLogged = false;

export type TurnstileVerifyResult =
  | { ok: true; skipped: boolean }
  | { ok: false; skipped: false; error: string };

export function isTurnstileSecretConfigured(): boolean {
  return Boolean(String(process.env.TURNSTILE_SECRET_KEY || "").trim());
}

export async function verifyTurnstileToken(
  token: unknown,
  remoteIp?: string,
): Promise<TurnstileVerifyResult> {
  const secret = String(process.env.TURNSTILE_SECRET_KEY || "").trim();
  if (!secret) {
    // Feature-flag: allow when secret missing (dev / before Cloudflare keys).
    if (!missingSecretLogged) {
      missingSecretLogged = true;
      console.warn(
        "[security] TURNSTILE_SECRET_KEY unset — Turnstile verify skipped",
      );
    }
    return { ok: true, skipped: true };
  }

  const responseToken = String(token || "").trim();
  if (!responseToken) {
    return { ok: false, skipped: false, error: "missing-token" };
  }

  const body = new URLSearchParams();
  body.set("secret", secret);
  body.set("response", responseToken);
  if (remoteIp) body.set("remoteip", remoteIp);

  try {
    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      },
    );
    const data = (await res.json()) as {
      success?: boolean;
      "error-codes"?: string[];
    };
    if (data.success) return { ok: true, skipped: false };
    return {
      ok: false,
      skipped: false,
      error: (data["error-codes"] || ["verify-failed"]).join(","),
    };
  } catch {
    return { ok: false, skipped: false, error: "network" };
  }
}

function clientIp(req: Request): string | undefined {
  const forwarded = req.headers["x-forwarded-for"];
  const forwardedIp = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return String(req.ip || forwardedIp || req.socket?.remoteAddress || "")
    .split(",")[0]
    ?.trim() || undefined;
}

/**
 * Soft middleware for gradual rollout (documented login integration point).
 * - Secret unset → always allow (feature-flag off).
 * - Token absent → allow (client widget not wired yet; do not break forms).
 * - Token present → must pass siteverify.
 * When ready to enforce: require token whenever isTurnstileSecretConfigured().
 */
export function softTurnstile(
  bodyKey = "turnstileToken",
): (req: Request, res: Response, next: NextFunction) => void {
  return (req, res, next) => {
    const token = (req.body as Record<string, unknown> | undefined)?.[bodyKey];
    if (!isTurnstileSecretConfigured() || !token) {
      next();
      return;
    }
    void verifyTurnstileToken(token, clientIp(req)).then((result) => {
      if (!result.ok) {
        res.status(400).json({
          message: "უსაფრთხოების შემოწმება ვერ გაიარა. სცადე თავიდან.",
        });
        return;
      }
      next();
    });
  };
}
