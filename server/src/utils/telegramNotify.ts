import type { ShippingZone } from "./shipping.js";

const ZONE_LABEL_KA: Record<ShippingZone, string> = {
  tbilisi: "თბილისი",
  periphery: "თბილისის შემოგარენი / პერიფერია",
  cities: "დიდი ქალაქები",
  regions: "რეგიონები / სოფლები",
  highland: "მაღალმთიანი",
};

const PAY_METHOD_KA: Record<string, string> = {
  card: "ბარათი (Visa / Mastercard)",
  apple_pay: "Apple Pay",
  google_pay: "Google Pay",
  cash: "კურიერთან გადახდა",
};

export type TelegramOrderNotify = {
  _id: unknown;
  orderItems: {
    title?: string;
    quantity: number;
    price?: number;
    color?: string;
  }[];
  shippingAddress?: {
    fullName?: string;
    address?: string;
    city?: string;
    phone?: string;
  };
  shippingZone?: ShippingZone | string;
  shippingFee?: number;
  paymentMethod?: string;
  paymentStatus?: string;
  status?: string;
  totalPrice?: number;
};

function telegramConfigured(kind: string): { token: string; chatId: string } | null {
  const token = String(process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const chatId = String(
    process.env.TELEGRAM_CHAT_ID || process.env.TELEGRAM_ID_CHAT || "",
  ).trim();
  if (!token) {
    console.error(
      `Telegram ${kind} failed: TELEGRAM_BOT_TOKEN is missing or empty`,
    );
  }
  if (!chatId) {
    console.error(
      `Telegram ${kind} failed: TELEGRAM_CHAT_ID is missing or empty`,
    );
  }
  if (!token || !chatId) return null;
  return { token, chatId };
}

function zoneLabel(zone?: string): string {
  if (zone && zone in ZONE_LABEL_KA) {
    return ZONE_LABEL_KA[zone as ShippingZone];
  }
  return zone || "—";
}

function payMethodLabel(method?: string): string {
  return PAY_METHOD_KA[method || ""] || method || "ბარათი";
}

function paymentHeadline(order: TelegramOrderNotify): string {
  if (order.paymentMethod === "cash") {
    return "COD · კურიერთან გადახდა · დასადასტურებელი";
  }
  const method = payMethodLabel(order.paymentMethod);
  if (order.paymentStatus === "paid") {
    return `BOG / ონლაინ · ${method} · გადახდილია`;
  }
  if (order.paymentStatus === "pending") {
    return `BOG / ონლაინ · ${method} · ბანკში მოლოდინში`;
  }
  if (order.paymentStatus === "failed") {
    return `BOG / ონლაინ · ${method} · გადახდა ვერ მოხერხდა`;
  }
  return `BOG / ონლაინ · ${method} · გადაუხდელი`;
}

function formatGel(amount: number): string {
  const n = Math.round(Number(amount) * 100) / 100;
  return Number.isInteger(n) ? `${n}` : n.toFixed(2);
}

export function buildNewOrderTelegramText(order: TelegramOrderNotify): string {
  const shortId = String(order._id).slice(-8).toUpperCase();
  const name = String(order.shippingAddress?.fullName || "").trim() || "—";
  const phone = String(order.shippingAddress?.phone || "").trim() || "—";
  const city = String(order.shippingAddress?.city || "").trim();
  const street = String(order.shippingAddress?.address || "").trim();
  const addressLine = [street, city].filter(Boolean).join(", ") || "—";
  const fee = Number(order.shippingFee) || 0;
  const total = Number(order.totalPrice) || 0;

  const products = (order.orderItems || [])
    .map((item) => {
      const title = String(item.title || "პროდუქტი").trim();
      const color = String(item.color || "").trim();
      const label = color ? `${title} — ${color}` : title;
      const qty = item.quantity;
      const lineTotal = (Number(item.price) || 0) * qty;
      return `• ${label} × ${qty} — ${formatGel(lineTotal)} ₾`;
    })
    .join("\n");

  return [
    `ახალი შეკვეთა #${shortId}`,
    "",
    `მყიდველი: ${name}`,
    `ტელეფონი: ${phone}`,
    "",
    `ზონა: ${zoneLabel(order.shippingZone)}`,
    `მისამართი: ${addressLine}`,
    `მიტანა: ${formatGel(fee)} ₾`,
    "",
    "პროდუქტები:",
    products || "• —",
    "",
    `გადახდა: ${paymentHeadline(order)}`,
    `სტატუსი: ${order.status || (order.paymentMethod === "cash" ? "PendingConfirmation" : "Pending")}`,
    `ჯამი: ${formatGel(total)} ₾`,
  ].join("\n");
}

export function buildPaidOrderTelegramText(order: TelegramOrderNotify): string {
  const shortId = String(order._id).slice(-8).toUpperCase();
  const name = String(order.shippingAddress?.fullName || "").trim() || "—";
  const phone = String(order.shippingAddress?.phone || "").trim() || "—";
  const total = Number(order.totalPrice) || 0;
  return [
    `გადახდა მიღებულია (BOG) #${shortId}`,
    "",
    `მყიდველი: ${name}`,
    `ტელეფონი: ${phone}`,
    `გადახდა: ${paymentHeadline({ ...order, paymentStatus: "paid" })}`,
    `სტატუსი: ${order.status || "Processing"}`,
    `ჯამი: ${formatGel(total)} ₾`,
  ].join("\n");
}

async function sendTelegramText(
  text: string,
  kind: string,
): Promise<boolean> {
  const cfg = telegramConfigured(kind);
  if (!cfg) return false;

  try {
    const url = `https://api.telegram.org/bot${cfg.token}/sendMessage`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: cfg.chatId,
        text,
        disable_web_page_preview: true,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      const snippet = body.slice(0, 200);
      if (res.status === 401 || /unauthorized/i.test(snippet)) {
        console.error(
          `Telegram ${kind} failed: TELEGRAM_BOT_TOKEN was rejected`,
          res.status,
          snippet,
        );
      } else if (
        res.status === 400 &&
        /chat not found|chat_id/i.test(snippet)
      ) {
        console.error(
          `Telegram ${kind} failed: TELEGRAM_CHAT_ID was rejected`,
          res.status,
          snippet,
        );
      } else {
        console.error(`Telegram ${kind} failed:`, res.status, snippet);
      }
      return false;
    }
    return true;
  } catch (err) {
    console.error(`Telegram ${kind} error:`, err);
    return false;
  }
}

/** Non-blocking paid alert. Never throws into the payment flow. */
export function queueOrderPaidTelegram(order: TelegramOrderNotify): void {
  if (order.paymentMethod === "cash") return;
  void notifyOrderPaidTelegram(order).catch((err) => {
    console.error("Telegram paid order notify error:", err);
  });
}

/** Fire-and-forget Telegram admin alert. Never throws; missing env is a no-op log. */
export async function notifyNewOrderTelegram(
  order: TelegramOrderNotify,
): Promise<boolean> {
  return sendTelegramText(buildNewOrderTelegramText(order), "new order");
}

/** Fire-and-forget paid alert after BOG/card capture. Never throws. */
export async function notifyOrderPaidTelegram(
  order: TelegramOrderNotify,
): Promise<boolean> {
  return sendTelegramText(buildPaidOrderTelegramText(order), "paid order");
}
