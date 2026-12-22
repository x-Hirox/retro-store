import type { Response } from "express";
import Order from "../models/order.js";
import Product from "../models/Product.js";
import User from "../models/User.js";
import type { AuthenticatedRequest } from "../middleware/authMiddleware.js";
import { clampText, isAdminEmail } from "../utils/security.js";
import { normalizeGePhone } from "../utils/validate.js";
import {
  bankConfigured,
  logPaymentError,
  type PayMethod,
} from "../utils/payments.js";
import { startOrderPayment, syncBankPayment } from "./paymentController.js";
import {
  canCustomerCancelOrder,
  COD_INITIAL_STATUS,
  isCodConfirmStatus,
  isOrderStatus,
  STATUS_LABEL_KA,
  STOCK_HOLDING_STATUSES,
  type OrderStatus,
} from "../utils/orderStatus.js";
import { trySendEmail } from "../utils/sendEmail.js";
import {
  computeStandardShippingFee,
  loadShippingSettings,
  orderTotalsMatch,
  resolveShippingZone,
} from "../utils/shipping.js";
import {
  availableStock,
  decrementOrderStock,
  restoreOrderStock,
  shouldRestoreOrderStock,
} from "../utils/orderStock.js";
import { notifyNewOrderTelegram } from "../utils/telegramNotify.js";
import { woltDeliveryService } from "../services/woltDeliveryService.js";

function unitPrice(
  product: {
    price: number;
    discount?: number;
    colors?: { name?: string; price?: number | null; discount?: number | null }[];
  },
  colorName?: string,
): number {
  const color = colorName
    ? product.colors?.find((row) => row.name === colorName)
    : undefined;
  const price =
    color && Number(color.price) > 0 ? Number(color.price) : Number(product.price);
  const discountRaw =
    color && color.discount != null && Number.isFinite(Number(color.discount))
      ? Number(color.discount)
      : Number(product.discount) || 0;
  const discount = Math.min(100, Math.max(0, discountRaw || 0));
  return Math.round(price * (1 - discount / 100));
}

function orderTotal(pricedItems: { product: string; quantity: number; price: number }[]) {
  // Honest sum of line sale prices — no invented ~1% multi-item cut.
  return pricedItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );
}

/** Digits-only GE mobile key for matching prior orders. */
function phoneMatchKey(phone?: string): string {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  let n = digits;
  if (n.startsWith("995") && n.length >= 12) n = n.slice(3);
  if (n.startsWith("0") && n.length === 10) n = n.slice(1);
  return n;
}

function addressMatchKey(address?: string, city?: string): string {
  const street = String(address || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  const town = String(city || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (!street) return "";
  return `${street}|${town}`;
}

type BuyerPriorStats = {
  total: number;
  delivered: number;
  cancelled: number;
};

function emptyBuyerPrior(): BuyerPriorStats {
  return { total: 0, delivered: 0, cancelled: 0 };
}

function bumpBuyerPrior(stats: BuyerPriorStats, status?: string) {
  stats.total += 1;
  if (status === "Delivered") stats.delivered += 1;
  if (status === "Cancelled") stats.cancelled += 1;
}

/** Prior orders sharing the same phone or address (excludes the current order). */
async function buyerPriorByOrderIds(
  orders: Array<{
    _id: unknown;
    shippingAddress?: { phone?: string; address?: string; city?: string };
  }>,
): Promise<Map<string, BuyerPriorStats>> {
  const result = new Map<string, BuyerPriorStats>();
  if (orders.length === 0) return result;

  const phones = new Set<string>();
  const addresses = new Set<string>();
  for (const order of orders) {
    const pk = phoneMatchKey(order.shippingAddress?.phone);
    const ak = addressMatchKey(
      order.shippingAddress?.address,
      order.shippingAddress?.city,
    );
    if (pk) phones.add(pk);
    if (ak) addresses.add(ak);
  }

  const lean = await Order.find({})
    .select("_id status shippingAddress.phone shippingAddress.address shippingAddress.city")
    .lean();

  type LeanRow = {
    _id: unknown;
    status?: string;
    shippingAddress?: { phone?: string; address?: string; city?: string };
  };

  const byPhone = new Map<string, LeanRow[]>();
  const byAddress = new Map<string, LeanRow[]>();
  for (const row of lean as LeanRow[]) {
    const pk = phoneMatchKey(row.shippingAddress?.phone);
    const ak = addressMatchKey(
      row.shippingAddress?.address,
      row.shippingAddress?.city,
    );
    if (pk && phones.has(pk)) {
      const list = byPhone.get(pk) || [];
      list.push(row);
      byPhone.set(pk, list);
    }
    if (ak && addresses.has(ak)) {
      const list = byAddress.get(ak) || [];
      list.push(row);
      byAddress.set(ak, list);
    }
  }

  for (const order of orders) {
    const id = String(order._id);
    const pk = phoneMatchKey(order.shippingAddress?.phone);
    const ak = addressMatchKey(
      order.shippingAddress?.address,
      order.shippingAddress?.city,
    );
    const seen = new Set<string>();
    const stats = emptyBuyerPrior();
    const candidates = [
      ...(pk ? byPhone.get(pk) || [] : []),
      ...(ak ? byAddress.get(ak) || [] : []),
    ];
    for (const row of candidates) {
      const otherId = String(row._id);
      if (otherId === id || seen.has(otherId)) continue;
      seen.add(otherId);
      bumpBuyerPrior(stats, row.status);
    }
    result.set(id, stats);
  }

  return result;
}

export const addOrderItems = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const {
      orderItems,
      shippingAddress,
      paymentMethod,
      shippingZone,
      deliveryMethod,
      applyStoreCredit,
    } = req.body;

    if (!req.user?.id) {
      res.status(401).json({ message: "ტოკენი არ მოიძებნა, წვდომა აკრძალულია" });
      return;
    }

    if (!Array.isArray(orderItems) || orderItems.length === 0) {
      res.status(400).json({ message: "შეკვეთაში პროდუქტები არ არის" });
      return;
    }
    if (orderItems.length > 30) {
      res.status(400).json({ message: "შეკვეთაში ძალიან ბევრი პროდუქტია" });
      return;
    }

    const buyer = await User.findById(req.user.id).select(
      "firstName lastName name",
    );
    const address = {
      fullName: clampText(
        shippingAddress?.fullName ||
          `${buyer?.firstName || ""} ${buyer?.lastName || ""}`.trim() ||
          buyer?.name,
        80,
      ),
      address: clampText(shippingAddress?.address, 120),
      city: clampText(shippingAddress?.city, 60),
      postalCode: clampText(shippingAddress?.postalCode, 20),
      phone: normalizeGePhone(shippingAddress?.phone) || "",
    };
    if (!address.address || !address.city || !address.phone) {
      res.status(400).json({ message: "მისამართი ან ტელეფონი არასრულია" });
      return;
    }

    const pricedItems: {
      product: string;
      quantity: number;
      title: string;
      price: number;
      imageUrl: string;
      color: string;
      platform: string;
    }[] = [];
    let itemsSubtotal = 0;

    try {
      for (const item of orderItems) {
        const qty = Math.floor(Number(item.quantity));
        if (!Number.isFinite(qty) || qty < 1 || qty > 20) {
          throw new Error("bad-qty");
        }
        const product = await Product.findById(item.product);
        if (!product) {
          throw new Error("missing");
        }
        const color = clampText(item.color, 40);
        const hasColors = Array.isArray(product.colors) && product.colors.length > 0;
        if (hasColors && !color) {
          throw new Error("stock");
        }
        const onHand = availableStock(product, hasColors ? color : "");
        if (onHand < qty) {
          throw new Error("stock");
        }
        const price = unitPrice(product, hasColors ? color : "");
        const colorMatch = product.colors?.find((row) => row.name === color);
        const platforms = Array.isArray(product.platforms)
          ? product.platforms.filter(Boolean)
          : [];
        const platform =
          platforms[0] || String(product.platform || "").trim() || "";
        pricedItems.push({
          product: String(product._id),
          quantity: qty,
          title: product.title,
          price,
          imageUrl: colorMatch?.imageUrl || product.imageUrl,
          color,
          platform,
        });
        itemsSubtotal += price * qty;
      }
      itemsSubtotal = orderTotal(pricedItems);
    } catch (err) {
      if ((err as Error).message === "stock") {
        res.status(400).json({
          message:
            "მარაგი არასაკმარისია — შეკვეთილი რაოდენობა მარაგს აღემატება ან პროდუქტი უკვე გაიყიდა",
        });
        return;
      }
      if ((err as Error).message === "missing") {
        res.status(400).json({ message: "პროდუქტი ვერ მოიძებნა" });
        return;
      }
      res.status(400).json({ message: "შეკვეთის მონაცემები არასწორია" });
      return;
    }

    const allowedPay = ["card", "cash", "apple_pay", "google_pay"];
    const pay = (allowedPay.includes(String(paymentMethod))
      ? String(paymentMethod)
      : "card") as PayMethod;
    const delivery =
      String(deliveryMethod || "").toLowerCase() === "wolt"
        ? "wolt"
        : "standard";
    const cash = pay === "cash";

    // Wolt Drive is online-card only — reject COD + Wolt combinations.
    if (delivery === "wolt" && cash) {
      res.status(400).json({
        message:
          "Wolt Express ხელმისაწვდომია მხოლოდ ონლაინ ბარათით გადახდისას",
      });
      return;
    }

    const zone = resolveShippingZone(address.city, shippingZone);
    const shippingSettings = await loadShippingSettings();
    let shippingFee = computeStandardShippingFee(
      shippingSettings,
      zone,
      itemsSubtotal,
    );
    let woltQuoteId: string | undefined;

    if (delivery === "wolt") {
      const quote = await woltDeliveryService.getDeliveryQuote({
        city: address.city,
        address: address.address,
        phone: address.phone,
        fullName: address.fullName,
        postalCode: address.postalCode,
      });
      if (!quote.available) {
        res.status(400).json({
          message: quote.reasonKa || "Wolt Express ამ მისამართზე მიუწვდომელია",
        });
        return;
      }
      shippingFee = quote.fee;
      woltQuoteId = quote.quoteId;
    }

    const grossTotal =
      Math.round((itemsSubtotal + shippingFee) * 100) / 100;
    let storeCreditApplied = 0;
    if (applyStoreCredit) {
      const buyerCredit = await User.findById(req.user.id).select(
        "store_credit_balance",
      );
      const balance = Math.max(0, Number(buyerCredit?.store_credit_balance) || 0);
      storeCreditApplied = Math.min(balance, grossTotal);
      storeCreditApplied = Math.round(storeCreditApplied * 100) / 100;
      if (storeCreditApplied > 0) {
        const updated = await User.findOneAndUpdate(
          {
            _id: req.user.id,
            store_credit_balance: { $gte: storeCreditApplied },
          },
          { $inc: { store_credit_balance: -storeCreditApplied } },
          { new: true },
        );
        if (!updated) {
          res.status(400).json({ message: "მაღაზიის კრედიტი საკმარისი არ არის" });
          return;
        }
      }
    }
    const total = Math.round((grossTotal - storeCreditApplied) * 100) / 100;
    if (
      !orderTotalsMatch({
        orderItems: pricedItems,
        itemsSubtotal,
        shippingFee,
        storeCreditApplied,
        totalPrice: total,
      })
    ) {
      if (storeCreditApplied > 0) {
        await User.findByIdAndUpdate(req.user.id, {
          $inc: { store_credit_balance: storeCreditApplied },
        });
      }
      res.status(400).json({ message: "მიწოდების ან შეკვეთის ჯამი არასწორია" });
      return;
    }
    const paidByCredit = total <= 0 && storeCreditApplied > 0;

    const initialStatus: OrderStatus = cash ? COD_INITIAL_STATUS : "Pending";
    const historyNote = cash
      ? "კურიერთან გადახდა — ელოდება ტელეფონით/შეტყობინებით დადასტურებას"
      : delivery === "wolt"
        ? "Wolt Express — მიტანის შეკვეთა შეიქმნება ონლაინ გადახდის დადასტურების შემდეგ"
        : "შეკვეთა მიღებულია — მარაგი ჩამოიჭრება გადახდის დადასტურებისას";

    const order = new Order({
      user: req.user.id,
      orderItems: pricedItems,
      shippingAddress: address,
      itemsSubtotal: Math.round(itemsSubtotal * 100) / 100,
      shippingFee,
      shippingZone: zone,
      deliveryMethod: delivery,
      totalPrice: total,
      storeCreditApplied,
      paymentMethod: pay,
      paymentStatus: paidByCredit ? "paid" : "unpaid",
      paidAt: paidByCredit ? new Date() : null,
      stockDecremented: false,
      status: initialStatus,
      statusHistory: [
        {
          status: initialStatus,
          at: new Date(),
          note: woltQuoteId
            ? `${historyNote} (quote ${woltQuoteId})`
            : historyNote,
        },
      ],
    });

    let createdOrder;
    try {
      createdOrder = await order.save();
    } catch (error) {
      if (storeCreditApplied > 0) {
        await User.findByIdAndUpdate(req.user.id, {
          $inc: { store_credit_balance: storeCreditApplied },
        });
      }
      throw error;
    }
    void notifyNewOrderTelegram(createdOrder).catch((err) => {
      console.error("Telegram new order notify error:", err);
    });
    res.status(201).json({
      ...createdOrder.toObject(),
      paymentRequired: !cash && !paidByCredit,
    });
  } catch {
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
};

export const getOrderById = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const order = await Order.findById(req.params.id).populate(
      "orderItems.product",
      "title imageUrl price discount platform platforms",
    );

    if (!order) {
      res.status(404).json({ message: "შეკვეთა ვერ მოიძებნა" });
      return;
    }

    const ownerId = String(order.user);
    const isOwner = ownerId === req.user?.id;
    const dbUser = await User.findById(req.user?.id).select("email role");
    const isAdmin = Boolean(dbUser && isAdminEmail(dbUser.email));
    if (!isOwner && !isAdmin) {
      res.status(403).json({ message: "წვდომა აკრძალულია" });
      return;
    }

    if (
      order.paymentStatus === "pending" &&
      order.bankPaymentId &&
      order.paymentMethod !== "cash"
    ) {
      await syncBankPayment(order);
    }

    res.status(200).json(order);
  } catch {
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
};

export const retryOrderPayment = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      res.status(404).json({ message: "შეკვეთა ვერ მოიძებნა" });
      return;
    }
    if (String(order.user) !== req.user?.id) {
      res.status(403).json({ message: "წვდომა აკრძალულია" });
      return;
    }
    if (order.paymentMethod === "cash") {
      res.status(400).json({ message: "ეს შეკვეთა კურიერთან გადაიხდება" });
      return;
    }
    if (order.paymentStatus === "paid") {
      res.json({ redirectUrl: null, paymentStatus: "paid" });
      return;
    }
    if (!bankConfigured()) {
      res.status(400).json({
        message: "ბანკის გასაღებები არ არის გამართული",
      });
      return;
    }
    const started = await startOrderPayment(
      order,
      req.headers.origin || undefined,
    );
    res.json(started);
  } catch (err) {
    logPaymentError("Retry payment:", err);
    if ((err as Error).message === "shipping-total-mismatch") {
      res.status(400).json({
        message: "მიწოდების ან შეკვეთის ჯამი არასწორია",
      });
      return;
    }
    res.status(500).json({
      message: "ბანკის გადახდა ვერ დაიწყო",
    });
  }
};

export const getMyOrders = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const orders = await Order.find({ user: req.user?.id })
      .populate("orderItems.product", "title imageUrl price")
      .sort({ createdAt: -1 });
    res.status(200).json(orders);
  } catch {
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
};

export const getOrders = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const status = String(req.query.status || "");
    const q = clampText(String(req.query.q || ""), 80);
    const filter: Record<string, unknown> = {};
    if (isOrderStatus(status)) filter.status = status;
    const pay = String(req.query.payment || "");
    if (["unpaid", "pending", "paid", "failed"].includes(pay)) {
      filter.paymentStatus = pay;
    }

    let orders = await Order.find(filter)
      .populate({
        path: "user",
        select: "name firstName lastName email phone",
      })
      .sort({ createdAt: -1 })
      .limit(300);

    if (q) {
      const needle = q.toLowerCase();
      orders = orders.filter((order) => {
        const user = order.user as {
          email?: string;
          name?: string;
          firstName?: string;
          lastName?: string;
          phone?: string;
        } | null;
        const hay = [
          String(order._id),
          order.shippingAddress?.fullName,
          order.shippingAddress?.phone,
          order.shippingAddress?.city,
          order.shippingAddress?.address,
          order.trackingCode,
          user?.email,
          user?.name,
          user?.firstName,
          user?.lastName,
          user?.phone,
          ...order.orderItems.map((item) => item.title),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(needle);
      });
    }

    const priorMap = await buyerPriorByOrderIds(orders);
    res.status(200).json(
      orders.map((order) => ({
        ...order.toObject(),
        buyerPrior: priorMap.get(String(order._id)) || emptyBuyerPrior(),
      })),
    );
  } catch {
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
};

export const getOrderStats = async (
  _req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const [grouped, paidAgg, products, recent] = await Promise.all([
      Order.aggregate<{ _id: string; count: number; total: number }>([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
            total: { $sum: "$totalPrice" },
          },
        },
      ]),
      Order.aggregate<{ _id: null; paid: number; unpaid: number }>([
        {
          $group: {
            _id: null,
            paid: {
              $sum: {
                $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$totalPrice", 0],
              },
            },
            unpaid: {
              $sum: {
                $cond: [
                  { $in: ["$paymentStatus", ["unpaid", "pending", "failed"]] },
                  "$totalPrice",
                  0,
                ],
              },
            },
          },
        },
      ]),
      Product.find({ isHeroBanner: { $ne: true } })
        .select("title stock price imageUrl")
        .sort({ stock: 1 })
        .limit(80),
      Order.find({})
        .populate("user", "email firstName lastName name")
        .sort({ createdAt: -1 })
        .limit(8)
        .select(
          "status totalPrice paymentStatus paymentMethod createdAt shippingAddress shippingZone shippingFee",
        ),
    ]);

    const byStatus: Record<string, { count: number; total: number }> = {};
    let allCount = 0;
    for (const row of grouped) {
      byStatus[row._id] = { count: row.count, total: row.total };
      allCount += row.count;
    }

    const lowStock = products.filter((p) => (p.stock ?? 0) <= 3);
    const soldOut = products.filter((p) => (p.stock ?? 0) <= 0);

    res.json({
      byStatus,
      allCount,
      paidRevenue: paidAgg[0]?.paid || 0,
      outstanding: paidAgg[0]?.unpaid || 0,
      lowStock,
      soldOutCount: soldOut.length,
      productCount: products.length,
      recent,
    });
  } catch {
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
};

export const updateOrderStatus = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const status = String(req.body.status || "");
    if (!isOrderStatus(status)) {
      res.status(400).json({ message: "არასწორი სტატუსი" });
      return;
    }

    const order = await Order.findById(req.params.id).populate(
      "user",
      "email firstName lastName name",
    );
    if (!order) {
      res.status(404).json({ message: "შეკვეთა ვერ მოიძებნა" });
      return;
    }

    const prev = order.status;
    const isCod = order.paymentMethod === "cash";
    const unconfirmedCod = isCod && prev === "PendingConfirmation";
    const becomingCancelled = status === "Cancelled" && prev !== "Cancelled";

    // COD stays in დასადასტურებელი until admin confirms or rejects.
    // Dispatch statuses are blocked until that confirmation holds stock.
    if (
      unconfirmedCod &&
      status !== "PendingConfirmation" &&
      status !== "Cancelled" &&
      !isCodConfirmStatus(status)
    ) {
      res.status(400).json({
        message:
          "COD შეკვეთა ჯერ დაადასტურე — მარაგი ჩამოიჭრება დადასტურებისას, შემდეგ შეიძლება გაგზავნა.",
      });
      return;
    }

    const becomingActive =
      prev === "PendingConfirmation" &&
      (isCod
        ? isCodConfirmStatus(status)
        : STOCK_HOLDING_STATUSES.includes(status as OrderStatus));

    if (becomingCancelled) {
      // Flag can be missing/false on legacy or after a confirm that held stock
      // without persisting stockDecremented — still restore when history/pay says held.
      if (shouldRestoreOrderStock(order, prev)) {
        await restoreOrderStock(order, { force: true });
      }
      order.cancelledAt = new Date();
      const creditBack = Math.max(0, Number(order.storeCreditApplied) || 0);
      if (creditBack > 0 && !order.storeCreditRestored) {
        await User.findByIdAndUpdate(order.user, {
          $inc: { store_credit_balance: creditBack },
        });
        order.storeCreditRestored = true;
      }
    }

    if (typeof req.body.trackingCode === "string") {
      order.trackingCode = clampText(req.body.trackingCode, 40);
    }
    if (typeof req.body.courierName === "string") {
      order.courierName = clampText(req.body.courierName, 60);
    }
    if (typeof req.body.adminNote === "string") {
      order.adminNote = clampText(req.body.adminNote, 400);
    }

    const pay = String(req.body.paymentStatus || "");
    const refundFlow =
      req.body.refund === true ||
      req.body.refund === "true" ||
      String(req.body.note || "").toLowerCase().includes("refund");
    if (
      order.paymentStatus === "paid" &&
      pay &&
      pay !== "paid" &&
      !refundFlow
    ) {
      res.status(400).json({
        message:
          "გადახდილი სტატუსის ჩამოქვეითება მხოლოდ refund/admin flow-ით შეიძლება",
      });
      return;
    }
    const markingPaid =
      pay === "paid" && order.paymentStatus !== "paid";
    if (pay === "unpaid" || pay === "pending" || pay === "paid" || pay === "failed") {
      order.paymentStatus = pay;
      if (pay === "paid" && !order.paidAt) order.paidAt = new Date();
    }

    // Hold stock only when COD is confirmed or card/online payment is marked paid.
    // Unconfirmed COD must not lose stock just because payment was toggled.
    // Do NOT re-hold on later pipeline clicks (Preparing/Shipped/Delivered):
    // legacy orders often have stockDecremented=false and deleted products,
    // which blocked "ჩაბარდა" with a stock/server error.
    const shouldHold =
      !becomingCancelled &&
      !order.stockDecremented &&
      (becomingActive || (markingPaid && !unconfirmedCod));

    if (shouldHold) {
      const result = await decrementOrderStock(order, {
        force: markingPaid || order.paymentStatus === "paid",
      });
      if (!result.ok) {
        res.status(400).json({
          message:
            "მარაგი არასაკმარისია — შეკვეთის დადასტურება ვერ მოხერხდა. შეამოწმე მარაგი ან უარყავი შეკვეთა.",
        });
        return;
      }
    }

    order.status = status;
    if (status === "Shipped") order.shippedAt = order.shippedAt || new Date();
    if (status === "Delivered") {
      order.deliveredAt = order.deliveredAt || new Date();
      if (order.paymentMethod === "cash" && order.paymentStatus !== "paid") {
        order.paymentStatus = "paid";
        order.paidAt = order.paidAt || new Date();
      }
    }

    const note = clampText(req.body.note, 200);
    if (prev !== status) {
      order.statusHistory = [
        ...(order.statusHistory || []),
        { status, at: new Date(), note },
      ];
    }

    const updatedOrder = await order.save();

    const buyer = order.user as {
      email?: string;
      firstName?: string;
      name?: string;
    } | null;
    if (buyer?.email && prev !== status) {
      const label = STATUS_LABEL_KA[status as OrderStatus];
      const track = order.trackingCode
        ? `\nთრექინგი: ${order.trackingCode}`
        : "";
      void trySendEmail({
        email: buyer.email,
        subject: `RetroBit — შეკვეთა ${label}`,
        message: `გამარჯობა ${buyer.firstName || buyer.name || ""}!\n\nშენი შეკვეთა #${String(order._id).slice(-8).toUpperCase()} ახლა: ${label}.${track}\n\nნახე პროფილში: https://retrobit.ge/profile`,
      });
    }

    res.status(200).json(updatedOrder);
  } catch (err) {
    console.error("updateOrderStatus failed:", err);
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
};

export const cancelOrder = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      res.status(404).json({ message: "შეკვეთა ვერ მოიძებნა" });
      return;
    }
    if (String(order.user) !== req.user?.id) {
      res.status(403).json({ message: "წვდომა აკრძალულია" });
      return;
    }
    if (order.paymentStatus === "paid") {
      res.status(400).json({
        message: "გადახდილი შეკვეთის გაუქმება აღარ შეიძლება",
      });
      return;
    }
    if (order.paymentMethod === "cash" && order.status !== "PendingConfirmation") {
      res.status(400).json({
        message: "დადასტურებული COD შეკვეთის გაუქმება აღარ შეიძლება",
      });
      return;
    }
    if (!canCustomerCancelOrder(order)) {
      res.status(400).json({
        message: "ამ სტატუსის შეკვეთის გაუქმება აღარ შეიძლება",
      });
      return;
    }

    if (shouldRestoreOrderStock(order, order.status)) {
      await restoreOrderStock(order, { force: true });
    }
    order.status = "Cancelled";
    order.cancelledAt = new Date();
    const creditBack = Math.max(0, Number(order.storeCreditApplied) || 0);
    if (creditBack > 0 && !order.storeCreditRestored) {
      await User.findByIdAndUpdate(order.user, {
        $inc: { store_credit_balance: creditBack },
      });
      order.storeCreditRestored = true;
    }
    order.statusHistory = [
      ...(order.statusHistory || []),
      { status: "Cancelled", at: new Date(), note: "მომხმარებელმა გააუქმა" },
    ];
    await order.save();
    res.json({ message: "შეკვეთა გაუქმდა", order });
  } catch {
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
};
