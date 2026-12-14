import type { Request, Response } from "express";
import mongoose from "mongoose";
import Invoice from "../models/Invoice.js";
import Order from "../models/order.js";
import { clampText } from "../utils/security.js";

type LineIn = { name?: string; quantity?: number; unitPrice?: number };

function money(n: unknown) {
  const v = Number(n);
  return Number.isFinite(v) ? Math.round(v * 100) / 100 : 0;
}

function normalizeLines(raw: unknown): {
  name: string;
  quantity: number;
  unitPrice: number;
}[] {
  if (!Array.isArray(raw)) return [];
  return (raw as LineIn[])
    .map((row) => ({
      name: clampText(String(row?.name || "").trim(), 300),
      quantity: Math.max(1, Math.floor(Number(row?.quantity) || 1)),
      unitPrice: money(row?.unitPrice),
    }))
    .filter((row) => row.name);
}

function totals(lineItems: { quantity: number; unitPrice: number }[], shippingFee: number) {
  const itemsSubtotal = money(
    lineItems.reduce((sum, row) => sum + row.quantity * row.unitPrice, 0),
  );
  const fee = money(shippingFee);
  return { itemsSubtotal, shippingFee: fee, totalPrice: money(itemsSubtotal + fee) };
}

function nextManualNumber() {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.floor(Math.random() * 36 ** 3)
    .toString(36)
    .toUpperCase()
    .padStart(3, "0");
  return `RB-${stamp}-${rand}`;
}

function orderInvoiceNumber(orderId: string) {
  return `ORD-${String(orderId).slice(-8).toUpperCase()}`;
}

function buyerNameFromOrder(order: {
  shippingAddress?: { fullName?: string };
  user?: { firstName?: string; lastName?: string; name?: string; email?: string };
}) {
  const ship = String(order.shippingAddress?.fullName || "").trim();
  if (ship) return ship;
  const u = order.user || {};
  const joined = [u.firstName, u.lastName].filter(Boolean).join(" ").trim();
  if (joined) return joined;
  if (u.name) return String(u.name);
  return String(u.email || "მყიდველი");
}

function orderToListItem(order: any) {
  const lineItems = (order.orderItems || []).map((item: any) => ({
    name: item.title || item.product?.title || "პროდუქტი",
    quantity: Number(item.quantity || 1),
    unitPrice: money(item.price ?? item.product?.price ?? 0),
  }));
  const shippingFee = money(order.shippingFee);
  const itemsSubtotal =
    typeof order.itemsSubtotal === "number"
      ? money(order.itemsSubtotal)
      : money(
          lineItems.reduce(
            (s: number, r: { quantity: number; unitPrice: number }) =>
              s + r.quantity * r.unitPrice,
            0,
          ),
        );
  const totalPrice =
    typeof order.totalPrice === "number"
      ? money(order.totalPrice)
      : money(itemsSubtotal + shippingFee);

  return {
    _id: `order:${order._id}`,
    source: "order" as const,
    orderId: String(order._id),
    invoiceNumber: orderInvoiceNumber(String(order._id)),
    customerName: buyerNameFromOrder(order),
    phone: order.shippingAddress?.phone || order.user?.phone || "",
    email: order.user?.email || "",
    taxId: "",
    lineItems,
    shippingFee,
    itemsSubtotal,
    totalPrice,
    paymentStatus: order.paymentStatus || "unpaid",
    paymentMethod: order.paymentMethod || "",
    notes: order.adminNote || "",
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    editable: false,
  };
}

export async function listInvoices(_req: Request, res: Response) {
  try {
    const [manual, orders] = await Promise.all([
      Invoice.find().sort({ createdAt: -1 }).lean(),
      Order.find()
        .sort({ createdAt: -1 })
        .limit(300)
        .populate("user", "email name firstName lastName phone")
        .lean(),
    ]);

    const linkedOrderIds = new Set(
      manual
        .filter((inv) => inv.order)
        .map((inv) => String(inv.order)),
    );

    const manualItems = manual.map((inv) => ({
      ...inv,
      orderId: inv.order ? String(inv.order) : null,
      editable: true,
    }));

    const orderItems = orders
      .filter((o) => !linkedOrderIds.has(String(o._id)))
      .map(orderToListItem);

    const combined = [...manualItems, ...orderItems].sort((a, b) => {
      const ta = new Date(a.createdAt || 0).getTime();
      const tb = new Date(b.createdAt || 0).getTime();
      return tb - ta;
    });

    res.json(combined);
  } catch (err) {
    console.error("listInvoices:", err);
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
}

export async function getInvoice(req: Request, res: Response) {
  try {
    const id = String(req.params.id || "");
    if (id.startsWith("order:")) {
      const orderId = id.slice("order:".length);
      if (!mongoose.isValidObjectId(orderId)) {
        res.status(400).json({ message: "არასწორი ID" });
        return;
      }
      const order = await Order.findById(orderId)
        .populate("user", "email name firstName lastName phone")
        .lean();
      if (!order) {
        res.status(404).json({ message: "შეკვეთა ვერ მოიძებნა" });
        return;
      }
      const linked = await Invoice.findOne({ order: orderId }).lean();
      if (linked) {
        res.json({ ...linked, orderId, editable: true });
        return;
      }
      res.json(orderToListItem(order));
      return;
    }

    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ message: "არასწორი ID" });
      return;
    }
    const inv = await Invoice.findById(id).lean();
    if (!inv) {
      res.status(404).json({ message: "ინვოისი ვერ მოიძებნა" });
      return;
    }
    res.json({
      ...inv,
      orderId: inv.order ? String(inv.order) : null,
      editable: true,
    });
  } catch (err) {
    console.error("getInvoice:", err);
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
}

export async function createInvoice(req: Request, res: Response) {
  try {
    const customerName = clampText(
      String(req.body?.customerName || "").trim(),
      200,
    );
    if (!customerName) {
      res.status(400).json({ message: "მყიდველის სახელი აუცილებელია" });
      return;
    }
    const lineItems = normalizeLines(req.body?.lineItems);
    if (!lineItems.length) {
      res.status(400).json({ message: "დაამატე მინიმუმ ერთი პროდუქტი" });
      return;
    }
    const { itemsSubtotal, shippingFee, totalPrice } = totals(
      lineItems,
      req.body?.shippingFee,
    );
    let invoiceNumber = clampText(
      String(req.body?.invoiceNumber || "").trim(),
      40,
    );
    if (!invoiceNumber) invoiceNumber = nextManualNumber();
    const exists = await Invoice.findOne({ invoiceNumber });
    if (exists) {
      res.status(409).json({ message: "ეს ინვოისის ნომერი უკვე არსებობს" });
      return;
    }

    let orderId: string | null = null;
    if (req.body?.orderId && mongoose.isValidObjectId(req.body.orderId)) {
      orderId = String(req.body.orderId);
    }

    const inv = await Invoice.create({
      invoiceNumber,
      source: orderId ? "order" : "manual",
      order: orderId,
      customerName,
      phone: clampText(String(req.body?.phone || "").trim(), 40),
      email: clampText(String(req.body?.email || "").trim(), 200),
      taxId: clampText(String(req.body?.taxId || "").trim(), 40),
      lineItems,
      shippingFee,
      itemsSubtotal,
      totalPrice,
      paymentStatus: ["unpaid", "pending", "paid", "failed"].includes(
        String(req.body?.paymentStatus),
      )
        ? req.body.paymentStatus
        : "unpaid",
      paymentMethod: clampText(String(req.body?.paymentMethod || "").trim(), 40),
      notes: clampText(String(req.body?.notes || "").trim(), 4000),
    });

    res.status(201).json({ ...inv.toObject(), editable: true });
  } catch (err) {
    console.error("createInvoice:", err);
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
}

export async function updateInvoice(req: Request, res: Response) {
  try {
    const id = String(req.params.id || "");
    // Editing a virtual order invoice → materialize a linked Invoice doc.
    if (id.startsWith("order:")) {
      const orderId = id.slice("order:".length);
      req.body = { ...req.body, orderId };
      const existing = await Invoice.findOne({ order: orderId });
      if (existing) {
        req.params.id = String(existing._id);
      } else {
        return createInvoice(req, res);
      }
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ message: "არასწორი ID" });
      return;
    }

    const inv = await Invoice.findById(req.params.id);
    if (!inv) {
      res.status(404).json({ message: "ინვოისი ვერ მოიძებნა" });
      return;
    }

    if (req.body?.customerName != null) {
      const name = clampText(String(req.body.customerName).trim(), 200);
      if (!name) {
        res.status(400).json({ message: "მყიდველის სახელი აუცილებელია" });
        return;
      }
      inv.customerName = name;
    }
    if (req.body?.phone != null) {
      inv.phone = clampText(String(req.body.phone).trim(), 40);
    }
    if (req.body?.email != null) {
      inv.email = clampText(String(req.body.email).trim(), 200);
    }
    if (req.body?.taxId != null) {
      inv.taxId = clampText(String(req.body.taxId).trim(), 40);
    }
    if (req.body?.notes != null) {
      inv.notes = clampText(String(req.body.notes).trim(), 4000);
    }
    if (req.body?.paymentMethod != null) {
      inv.paymentMethod = clampText(String(req.body.paymentMethod).trim(), 40);
    }
    if (
      req.body?.paymentStatus != null &&
      ["unpaid", "pending", "paid", "failed"].includes(
        String(req.body.paymentStatus),
      )
    ) {
      inv.paymentStatus = req.body.paymentStatus;
    }
    if (req.body?.invoiceNumber != null) {
      const next = clampText(String(req.body.invoiceNumber).trim(), 40);
      if (!next) {
        res.status(400).json({ message: "ინვოისის ნომერი აუცილებელია" });
        return;
      }
      if (next !== inv.invoiceNumber) {
        const clash = await Invoice.findOne({
          invoiceNumber: next,
          _id: { $ne: inv._id },
        });
        if (clash) {
          res.status(409).json({ message: "ეს ინვოისის ნომერი უკვე არსებობს" });
          return;
        }
        inv.invoiceNumber = next;
      }
    }
    if (req.body?.lineItems != null) {
      const lineItems = normalizeLines(req.body.lineItems);
      if (!lineItems.length) {
        res.status(400).json({ message: "დაამატე მინიმუმ ერთი პროდუქტი" });
        return;
      }
      inv.lineItems = lineItems;
    }
    if (req.body?.shippingFee != null || req.body?.lineItems != null) {
      const t = totals(
        inv.lineItems,
        req.body?.shippingFee != null ? req.body.shippingFee : inv.shippingFee,
      );
      inv.shippingFee = t.shippingFee;
      inv.itemsSubtotal = t.itemsSubtotal;
      inv.totalPrice = t.totalPrice;
    }

    await inv.save();
    res.json({
      ...inv.toObject(),
      orderId: inv.order ? String(inv.order) : null,
      editable: true,
    });
  } catch (err) {
    console.error("updateInvoice:", err);
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
}

export async function deleteInvoice(req: Request, res: Response) {
  try {
    const id = String(req.params.id || "");
    if (id.startsWith("order:")) {
      res.status(400).json({
        message:
          "შეკვეთის ინვოისი ცალკე არ იშლება — წაშალე ან გააუქმე შეკვეთა შეკვეთებში",
      });
      return;
    }
    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ message: "არასწორი ID" });
      return;
    }
    const deleted = await Invoice.findByIdAndDelete(id);
    if (!deleted) {
      res.status(404).json({ message: "ინვოისი ვერ მოიძებნა" });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("deleteInvoice:", err);
    res.status(500).json({ message: "სერვერის შეცდომა" });
  }
}
