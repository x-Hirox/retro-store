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

const PAY_STATUS_KA: Record<string, string> = {
  unpaid: "გადაუხდელი",
  pending: "ბანკში მოლოდინში",
  paid: "გადახდილია",
  failed: "გადახდა ვერ მოხერხდა",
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
  totalPrice?: number;
};

function telegramConfigured(): { token: string; chatId: string } | null {
  const token = String(process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const chatId = String(process.env.TELEGRAM_CHAT_ID || "").trim();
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

function payStatusLabel(status?: string): string {
  return PAY_STATUS_KA[status || ""] || status || "გადაუხდელი";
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
    `გადახდა: ${payMethodLabel(order.paymentMethod)} · ${payStatusLabel(order.paymentStatus)}`,
    `ჯამი: ${formatGel(total)} ₾`,
  ].join("\n");
}

/** Fire-and-forget Telegram admin alert. Never throws; missing env is a no-op log. */
export async function notifyNewOrderTelegram(
  order: TelegramOrderNotify,
): Promise<boolean> {
  const cfg = telegramConfigured();
  if (!cfg) {
    console.error(
      "Telegram notify skipped: TELEGRAM_BOT_TOKEN ან TELEGRAM_CHAT_ID აკლია",
    );
    return false;
  }

  try {
    const text = buildNewOrderTelegramText(order);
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
      console.error(
        "Telegram notify failed:",
        res.status,
        body.slice(0, 200),
      );
      return false;
    }
    return true;
  } catch (err) {
    console.error("Telegram notify error:", err);
    return false;
  }
}
