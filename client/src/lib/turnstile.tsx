/**
 * Cloudflare Turnstile client helpers (Vite).
 *
 * Site key: import.meta.env.VITE_TURNSTILE_SITE_KEY (public).
 * When unset, TurnstileField returns null — forms keep working.
 *
 * AuthPanel: render <TurnstileField ... /> on login/register; send
 * `turnstileToken` in the JSON body. Server softTurnstile no-ops when
 * TURNSTILE_SECRET_KEY is unset.
 */

import { Turnstile } from "@marsidev/react-turnstile";
import {
  useEffect,
  useState,
  type ComponentProps,
  type Ref,
} from "react";
import type { TurnstileInstance } from "@marsidev/react-turnstile";

export function getTurnstileSiteKey(): string {
  return String(import.meta.env.VITE_TURNSTILE_SITE_KEY || "").trim();
}

export function isTurnstileEnabled(): boolean {
  return Boolean(getTurnstileSiteKey());
}

/** Match AuthPanel / site theme (`body.dark` ↔ light #FFFFFF panel). */
export function readTurnstileTheme(): "light" | "dark" {
  if (typeof document === "undefined") return "light";
  return document.body.classList.contains("dark") ? "dark" : "light";
}

export function useTurnstileTheme(): "light" | "dark" {
  const [theme, setTheme] = useState<"light" | "dark">(readTurnstileTheme);
  useEffect(() => {
    const sync = () => setTheme(readTurnstileTheme());
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.body, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => obs.disconnect();
  }, []);
  return theme;
}

export type TurnstileWidgetProps = Omit<
  ComponentProps<typeof Turnstile>,
  "siteKey"
> & {
  siteKey?: string;
  ref?: Ref<TurnstileInstance>;
};

/**
 * Renders Turnstile only when VITE_TURNSTILE_SITE_KEY is set.
 * Returns null otherwise so auth/checkout keep working without keys.
 */
export function TurnstileField(props: TurnstileWidgetProps) {
  const siteKey = props.siteKey || getTurnstileSiteKey();
  if (!siteKey) return null;
  const { siteKey: _ignored, ...rest } = props;
  return <Turnstile {...rest} siteKey={siteKey} />;
}

export type { TurnstileInstance };
