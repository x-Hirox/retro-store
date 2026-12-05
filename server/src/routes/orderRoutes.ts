import express from "express";
import {
  addOrderItems,
  getMyOrders,
  getOrders,
  getOrderById,
  getOrderStats,
  updateOrderStatus,
  cancelMyOrder,
  retryOrderPayment,
} from "../controllers/orderController.js";
import {
  requireAdmin,
  requireAuth,
  orderCreateRateLimit,
} from "../lib/security/index.js";

const router = express.Router();

// შეკვეთის შექმნა და ყველა შეკვეთის ნახვა (ადმინი)
router
  .route("/")
  .post(requireAuth, orderCreateRateLimit, addOrderItems)
  .get(requireAuth, requireAdmin, getOrders);

router.route("/myorders").get(requireAuth, getMyOrders);
router.route("/stats").get(requireAuth, requireAdmin, getOrderStats);
router.route("/:id").get(requireAuth, getOrderById);

router
  .route("/:id/pay")
  .post(requireAuth, orderCreateRateLimit, retryOrderPayment);
router.route("/:id/cancel").put(requireAuth, cancelMyOrder);
router.route("/:id/status").put(requireAuth, requireAdmin, updateOrderStatus);

export default router;
