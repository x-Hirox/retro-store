/**
 * Cloudflare Turnstile client helpers (Vite).
 *
 * Site key is read from VITE_TURNSTILE_SITE_KEY (never a secret).
 * When unset, widgets should not render and forms keep working.
 *
 * Integration point (login example — do not force on every form yet):
 *
 *   import { Turnstile } from "@marsidev/react-turnstile";
 *   import { getTurnstileSiteKey, isTurnstileEnabled } from "../lib/turnstile";
 *
 *   {isTurnstileEnabled() && (
 *     <Turnstile
 *       siteKey={getTurnstileSiteKey()}
 *       onSuccess={setTurnstileToken}
 *     />
 *   )}
 *
 * Server: pass `turnstileToken` in the JSON body; API verifyTurnstileToken
 * no-ops when TURNSTILE_SECRET_KEY is unset.
 */

import { Turnstile } from "@marsidev/react-turnstile";
import type { ComponentProps } from "react";

export function getTurnstileSiteKey(): string {
  return String(import.meta.env.VITE_TURNSTILE_SITE_KEY || "").trim();
}

export function isTurnstileEnabled(): boolean {
  return Boolean(getTurnstileSiteKey());
}

export type TurnstileWidgetProps = Omit<
  ComponentProps<typeof Turnstile>,
  "siteKey"
> & {
  siteKey?: string;
};

/**
 * Renders Turnstile only when VITE_TURNSTILE_SITE_KEY is set.
 * Returns null otherwise so checkout/auth keep working without keys.
 */
export function TurnstileField(props: TurnstileWidgetProps) {
  const siteKey = props.siteKey || getTurnstileSiteKey();
  if (!siteKey) return null;
  return <Turnstile {...props} siteKey={siteKey} />;
}
