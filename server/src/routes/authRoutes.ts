import express from "express";
import {
  registerUser,
  verifyEmail,
  resendVerification,
  loginUser,
  googleAuth,
  forgotPassword,
  resetPassword,
  getMe,
  updateProfile,
  listUsers,
  testMail,
} from "../controllers/authController.js";
import {
  getFavorites,
  putFavorites,
  toggleFavorite,
} from "../controllers/favoritesController.js";
import {
  authRateLimit,
  requireAdmin,
  requireAuth,
  softTurnstile,
} from "../lib/security/index.js";

const router = express.Router();

/** softTurnstile: login/register — no-op without keys/token (see lib/security/turnstile). */
const authTurnstile = softTurnstile();

router.post("/register", authRateLimit, authTurnstile, registerUser);
router.post("/verify-email", authRateLimit, verifyEmail);
router.post("/resend-verification", authRateLimit, resendVerification);
router.post("/login", authRateLimit, authTurnstile, loginUser);
router.post("/google", authRateLimit, googleAuth);
router.post("/forgot-password", authRateLimit, forgotPassword);
router.post("/reset-password", authRateLimit, resetPassword);
router.get("/me", requireAuth, getMe);
router.put("/me", requireAuth, updateProfile);
router.get("/favorites", requireAuth, getFavorites);
router.put("/favorites", requireAuth, putFavorites);
router.post("/favorites/toggle", requireAuth, toggleFavorite);
router.get("/users", requireAuth, requireAdmin, listUsers);
router.post("/test-mail", requireAuth, requireAdmin, testMail);

export default router;
