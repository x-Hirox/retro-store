/**
 * In-memory rate limit helpers for sensitive routes.
 *
 * NOTE: Process-local Map — fine for a single Render instance.
 * Multi-instance / horizontal prod should swap to Redis or Upstash later.
 */
import { rateLimit } from "../../utils/security.js";

export { rateLimit };

/** Auth endpoints (login, register, reset, Google). */
export const authRateLimit = rateLimit(15 * 60 * 1000, 12);

/** Order create / payment retry — light throttle, normal shoppers unaffected. */
export const orderCreateRateLimit = rateLimit(15 * 60 * 1000, 20);

/** Public write forms (newsletter, sell quote). */
export const publicFormRateLimit = rateLimit(15 * 60 * 1000, 8);
