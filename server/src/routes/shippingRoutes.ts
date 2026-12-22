import { Router } from "express";
import { requireAdminSession } from "../lib/security/index.js";
import {
  getShippingSettings,
  updateShippingSettings,
} from "../controllers/shippingController.js";

const router = Router();

router.get("/", getShippingSettings);
router.put("/", ...requireAdminSession, updateShippingSettings);

export default router;
