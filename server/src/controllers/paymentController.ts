import type { Request, Response } from "express";
import type { AuthenticatedRequest } from "../middleware/authMiddleware.js";
import mongoose from "mongoose";
import Order from "../models/order.js";
import {
  bankConfigured,
  bogCheckoutUrl,
  bogReceiptMatchesOrder,
  createBankPayment,
  fetchBogReceipt,
  fetchTbcStatus,
  logPaymentError,
  shopReturnUrl,
  verifyBogSignature,
  type PayMethod,
} from "../utils/payments.js";
import { frontendBaseUrl } from "../utils/sendEmail.js";
import { decrementOrderStock } from "../utils/orderStock.js";
import { queueOrderPaidTelegram } from "../utils/telegramNotify.js";
import { woltDeliveryService } from "../services/woltDeliveryService.js";
import {
  computeStandardShippingFee,
  loadShippingSettings,
  orderMoney,
  orderTotalsMatch,
} from "../utils/shipping.js";

/**
 * After bank payment is confirmed paid: create Wolt delivery (mock or live).
 * Never called for COD. Safe no-op when deliveryMethod !== "wolt".
 */
async function maybeCreateWoltDelivery(
  order: InstanceType<typeof Order>,
): Promise<void> {
  if (order.deliveryMethod !== "wolt") return;
  if (order.woltDeliveryId) return;
  if (order.paymentMethod === "cash") return;

  try {
    const result = await woltDeliveryService.createDeliveryOrder({
      orderId: String(order._id),
      totalPrice: order.totalPrice,
      shippingFee: order.shippingFee,
      shippingAddress: {
        ...(order.shippingAddress?.fullName
          ? { fullName: order.shippingAddress.fullName }
          : {}),
        ...(order.shippingAddress?.phone
          ? { phone: order.shippingAddress.phone }
          : {}),
        ...(order.shippingAddress?.city
          ? { city: order.shippingAddress.city }
          : {}),
        ...(order.shippingAddress?.address
          ? { address: order.shippingAddress.address }
          : {}),
        ...(order.shippingAddress?.postalCode
          ? { postalCode: order.shippingAddress.postalCode }
          : {}),
      },
      items: (order.orderItems || []).map((item) => ({
        title: item.title || "item",
        quantity: item.quantity,
        price: item.price || 0,
      })),
    });
    if (result.ok && result.woltDeliveryId) {
      order.woltDeliveryId = result.woltDeliveryId;
    }
    order.statusHistory = [
      ...(order.statusHistory || []),
      {
        status: order.status,
        at: new Date(),
        note: result.messageKa,
      },
    ];
  } catch (err) {
    logPaymentError("Wolt createDeliveryOrder after pay:", err);
    order.statusHistory = [
      ...(order.statusHistory || []),
      {
        status: order.status,
        at: new Date(),
        note:
          err instanceof Error
            ? `Wolt მიწოდება ვერ შეიქმნა: ${err.message}`
            : "Wolt მიწოდება ვერ შეიქმნა",
      },
    ];
  }
}

async function markOrder(
  order: InstanceType<typeof Order>,
  status: "paid" | "failed" | "pending",
) {
  if (order.paymentStatus === "paid") return order;

  // COD stays on admin confirmation — bank webhooks only auto-confirm card/BOG.
  if (order.paymentMethod === "cash") {
    if (status !== "paid") {
      order.paymentStatus = status;
      await order.save();
    }
    return order;
  }

  if (status === "paid") {
    const claimed = await Order.findOneAndUpdate(
      {
        _id: order._id,
        paymentStatus: mongoose.trusted({ $ne: "paid" }),
      },
      {
        $set: {
          paymentStatus: "paid",
          paidAt: order.paidAt || new Date(),
        },
      },
      { new: true },
    );
    if (!claimed) {
      return (await Order.findById(order._id)) || order;
    }
    // Claim succeeded: this is the unpaid/pending → paid transition.
    // Notify immediately so webhook/return/sync retries cannot skip the alert
    // if stock, Wolt, or save fails after paymentStatus is already paid.
    queueOrderPaidTelegram(claimed);
    try {
      await decrementOrderStock(claimed, { force: true });
      if (
        claimed.status === "Pending" ||
        claimed.status === "PendingConfirmation"
      ) {
        claimed.status = "Processing";
        claimed.statusHistory = [
          ...(claimed.statusHistory || []),
          {
            status: "Processing",
            at: new Date(),
            note: "გადახდა მიღებულია — მარაგი ჩამოიჭრა",
          },
        ];
      }
      await maybeCreateWoltDelivery(claimed);
      await claimed.save();
    } catch (err) {
      logPaymentError("BOG paid follow-up after claim:", err);
      throw err;
    }
    return claimed;
  }

  order.paymentStatus = status;
  await order.save();
  return order;
}

export async function syncBankPayment(order: InstanceType<typeof Order>) {
  if (!order.bankPaymentId || !order.paymentProvider) {
    return order.paymentStatus || "unpaid";
  }
  if (order.paymentStatus === "paid") return "paid";

  if (order.paymentProvider === "tbc") {
    const status = await fetchTbcStatus(order.bankPaymentId);
    await markOrder(order, status);
    return status;
  }

  const receipt = await fetchBogReceipt(order.bankPaymentId);
  if (receipt.status === "paid" && !bogReceiptMatchesOrder(receipt, order)) {
    console.error("BOG receipt mismatch", String(order._id));
    return order.paymentStatus || "pending";
  }
  await markOrder(order, receipt.status);
  return receipt.status;
}

function bogCallbackRawBody(req: Request): Buffer {
  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === "string") return Buffer.from(req.body);
  return Buffer.from(JSON.stringify(req.body || {}));
}

export const tbcCallback = async (req: Request, res: Response): Promise<void> => {
  try {
    const payId = String(req.body?.PaymentId || req.body?.paymentId || "");
    if (!payId) {
      res.status(400).json({ message: "PaymentId აკლია" });
      return;
    }
    const order = await Order.findOne({ bankPaymentId: payId, paymentProvider: "tbc" });
    if (order) await syncBankPayment(order);
    res.status(200).json({ ok: true });
  } catch (err) {
    logPaymentError("TBC callback:", err);
    res.status(200).json({ ok: false });
  }
};

export const bogCallback = async (req: Request, res: Response): Promise<void> => {
  try {
    const raw = bogCallbackRawBody(req);
    const signature = String(
      req.headers["callback-signature"] || req.headers["Callback-Signature"] || "",
    );
    if (!verifyBogSignature(raw, signature)) {
      console.error("BOG callback: invalid signature");
      res.status(401).json({ ok: false });
      return;
    }

    let payload: {
      body?: { order_id?: string; external_order_id?: string };
      order_id?: string;
    } = {};
    try {
      payload = JSON.parse(raw.toString("utf8"));
    } catch {
      res.status(400).json({ ok: false });
      return;
    }

    const bankId = String(payload.body?.order_id || payload.order_id || "");
    if (!bankId) {
      res.status(400).json({ ok: false });
      return;
    }

    const order = await Order.findOne({
      bankPaymentId: bankId,
      paymentProvider: "bog",
    });
    if (order) {
      await syncBankPayment(order);
    }
    res.status(200).json({ ok: true });
  } catch (err) {
    logPaymentError("BOG callback:", err);
    res.status(500).json({ ok: false });
  }
};

export const paymentReturn = async (req: Request, res: Response): Promise<void> => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) {
      res.redirect(`${frontendBaseUrl(req.headers.origin)}/profile?pay=fail`);
      return;
    }
    const status = await syncBankPayment(order);
    const pay = status === "paid" ? "ok" : status === "failed" ? "fail" : "pending";
    res.redirect(shopReturnUrl(String(order._id), req.headers.origin, pay));
  } catch (err) {
    logPaymentError("Payment return:", err);
    res.redirect(shopReturnUrl(String(req.params.orderId), req.headers.origin, "pending"));
  }
};

export async function startOrderPayment(
  order: InstanceType<typeof Order>,
  origin?: string | string[],
): Promise<{ redirectUrl: string | null; paymentStatus: string }> {
  if (order.paymentStatus === "paid") {
    return { redirectUrl: null, paymentStatus: "paid" };
  }

  if (
    order.deliveryMethod !== "wolt" &&
    !order.bankPaymentId &&
    !(Number(order.storeCreditApplied) > 0)
  ) {
    const settings = await loadShippingSettings();
    const zone = order.shippingZone || "tbilisi";
    const nextFee = computeStandardShippingFee(
      settings,
      zone,
      Number(order.itemsSubtotal) || 0,
    );
    if (Math.abs(nextFee - Number(order.shippingFee || 0)) > 0.02) {
      order.shippingFee = nextFee;
      order.totalPrice = orderMoney(
        (Number(order.itemsSubtotal) || 0) + nextFee,
      );
      await order.save();
    }
  }

  if (!orderTotalsMatch(order)) {
    throw new Error("shipping-total-mismatch");
  }

  if (order.bankPaymentId && order.paymentProvider === "bog") {
    try {
      const receipt = await fetchBogReceipt(order.bankPaymentId);
      if (receipt.status === "paid" && bogReceiptMatchesOrder(receipt, order)) {
        await markOrder(order, "paid");
        return { redirectUrl: null, paymentStatus: "paid" };
      }
      if (receipt.status === "pending") {
        order.paymentStatus = "pending";
        await order.save();
        return {
          redirectUrl: bogCheckoutUrl(order.bankPaymentId),
          paymentStatus: "pending",
        };
      }
    } catch (err) {
      logPaymentError("BOG resume payment:", err);
    }
  }

  const started = await createBankPayment({
    orderId: String(order._id),
    amount: order.totalPrice,
    method: (order.paymentMethod || "card") as PayMethod,
    origin,
    shippingFee: order.shippingFee || 0,
    items: order.orderItems.map((item) => ({
      id: String(item.product),
      title: item.color
        ? `${item.title || "item"} — ${item.color}`
        : item.title || "item",
      quantity: item.quantity,
      price: item.price || 0,
    })),
  });
  order.paymentProvider = started.provider;
  order.bankPaymentId = started.bankPaymentId;
  order.paymentStatus = "pending";
  await order.save();
  return { redirectUrl: started.redirectUrl, paymentStatus: "pending" };
}

export const initiatePayment = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.user?.id;
    const order = await Order.findById(req.params.orderId || req.params.id);
    if (!order) {
      res.status(404).json({ message: "შეკვეთა ვერ მოიძებნა" });
      return;
    }
    if (!userId || String(order.user) !== userId) {
      res.status(403).json({ message: "წვდომა აკრძალულია" });
      return;
    }
    if (order.paymentMethod === "cash") {
      res.status(400).json({ message: "ეს შეკვეთა კურიერთან გადაიხდება" });
      return;
    }
    if (!bankConfigured()) {
      res.status(400).json({ message: "ბანკის გასაღებები არ არის გამართული" });
      return;
    }
    const started = await startOrderPayment(order, req.headers.origin || undefined);
    res.json(started);
  } catch (err) {
    logPaymentError("Initiate payment:", err);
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
