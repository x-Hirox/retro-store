/**
 * Admin session/role guard — thin wrappers around existing auth middleware.
 * Uses ADMIN_EMAILS + JWT protect; does not reimplement role logic.
 */
import type { RequestHandler } from "express";
import {
  adminOnly,
  protect,
  type AuthenticatedRequest,
} from "../../middleware/authMiddleware.js";
import { isAdminEmail } from "../../utils/security.js";

/** Require a valid JWT (any signed-in user). */
export const requireAuth = protect;

/** Require ADMIN_EMAILS membership after JWT (mutates role to match list). */
export const requireAdmin = adminOnly;

/**
 * Express middleware chain for admin mutations/reads:
 *   router.put("/settings", ...requireAdminSession, handler)
 */
export const requireAdminSession: RequestHandler[] = [protect, adminOnly];

export { isAdminEmail };
export type { AuthenticatedRequest };
