import { Router } from "express";
import { requireAuth, requireAdmin } from "../lib/security/index.js";
import {
  listPolicyPages,
  getPolicyPage,
  createPolicyPage,
  upsertPolicyPage,
  deletePolicyPage,
} from "../controllers/policyPageController.js";

const router = Router();

router.get("/", listPolicyPages);
router.get("/:slug", getPolicyPage);

router.post("/", requireAuth, requireAdmin, createPolicyPage);
router.put("/:slug", requireAuth, requireAdmin, upsertPolicyPage);
router.delete("/:slug", requireAuth, requireAdmin, deletePolicyPage);

export default router;
