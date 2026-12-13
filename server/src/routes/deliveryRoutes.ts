import express from "express";
import { getWoltDeliveryQuote } from "../controllers/woltDeliveryController.js";

const router = express.Router();

/** Checkout quote — mock by default; no auth required for fee/ETA display. */
router.get("/wolt/quote", getWoltDeliveryQuote);
router.post("/wolt/quote", getWoltDeliveryQuote);

export default router;
