import { Router } from "express";
import {
  publicFormRateLimit,
  rateLimit,
  requireAdmin,
  requireAuth,
} from "../lib/security/index.js";
import {
  reviews,
  faqs,
  chatReplies,
  platformCards,
  pageMedia,
  brands,
  arcadeGames,
  collections,
  chatMessages,
  listPlatformCardsByBrand,
  getCollectionByBrand,
  updatePageMedia,
  getSettings,
  updateSettings,
  getSellValuation,
  updateSellValuation,
  subscribeNewsletter,
  listSubscribers,
  askChat,
  submitSellQuote,
  listSellQuotes,
  approveSellQuote,
  navItems,
  reorderNavItems,
} from "../controllers/contentController.js";

const router = Router();

router.get("/reviews", reviews.list);
router.get("/faqs", faqs.list);
router.get("/chat-replies", chatReplies.list);
router.get("/platform-cards", platformCards.list);
router.get("/platform-cards/brand/:brand", listPlatformCardsByBrand);
router.get("/page-media", pageMedia.list);
router.get("/brands", brands.list);
router.get("/arcade-games", arcadeGames.list);
router.get("/collections", collections.list);
router.get("/collections/brand/:brand", getCollectionByBrand);
router.get("/settings", getSettings);
router.get("/sell-valuation", getSellValuation);
router.get("/nav-items", navItems.list);

router.post("/newsletter", publicFormRateLimit, subscribeNewsletter);
router.post("/chat/ask", rateLimit(5 * 60 * 1000, 20), askChat);
router.post("/sell-quote", publicFormRateLimit, submitSellQuote);

router.post("/reviews", requireAuth, requireAdmin, reviews.create);
router.put("/reviews/:id", requireAuth, requireAdmin, reviews.update);
router.delete("/reviews/:id", requireAuth, requireAdmin, reviews.remove);

router.post("/faqs", requireAuth, requireAdmin, faqs.create);
router.put("/faqs/:id", requireAuth, requireAdmin, faqs.update);
router.delete("/faqs/:id", requireAuth, requireAdmin, faqs.remove);

router.post("/chat-replies", requireAuth, requireAdmin, chatReplies.create);
router.put("/chat-replies/:id", requireAuth, requireAdmin, chatReplies.update);
router.delete("/chat-replies/:id", requireAuth, requireAdmin, chatReplies.remove);

router.get("/chat-messages", requireAuth, requireAdmin, chatMessages.list);
router.delete("/chat-messages/:id", requireAuth, requireAdmin, chatMessages.remove);

router.post("/platform-cards", requireAuth, requireAdmin, platformCards.create);
router.put("/platform-cards/:id", requireAuth, requireAdmin, platformCards.update);
router.delete("/platform-cards/:id", requireAuth, requireAdmin, platformCards.remove);

router.put("/page-media/:id", requireAuth, requireAdmin, updatePageMedia);

router.post("/brands", requireAuth, requireAdmin, brands.create);
router.put("/brands/:id", requireAuth, requireAdmin, brands.update);
router.delete("/brands/:id", requireAuth, requireAdmin, brands.remove);

router.post("/arcade-games", requireAuth, requireAdmin, arcadeGames.create);
router.put("/arcade-games/:id", requireAuth, requireAdmin, arcadeGames.update);
router.delete("/arcade-games/:id", requireAuth, requireAdmin, arcadeGames.remove);

router.post("/collections", requireAuth, requireAdmin, collections.create);
router.put("/collections/:id", requireAuth, requireAdmin, collections.update);
router.delete("/collections/:id", requireAuth, requireAdmin, collections.remove);

router.put("/settings", requireAuth, requireAdmin, updateSettings);
router.put("/sell-valuation", requireAuth, requireAdmin, updateSellValuation);
router.get("/newsletter", requireAuth, requireAdmin, listSubscribers);
router.get("/sell-quotes", requireAuth, requireAdmin, listSellQuotes);
router.post(
  "/sell-quotes/:id/approve",
  requireAuth,
  requireAdmin,
  approveSellQuote,
);

router.post("/nav-items", requireAuth, requireAdmin, navItems.create);
router.put("/nav-items/reorder", requireAuth, requireAdmin, reorderNavItems);
router.put("/nav-items/:id", requireAuth, requireAdmin, navItems.update);
router.delete("/nav-items/:id", requireAuth, requireAdmin, navItems.remove);

export default router;
