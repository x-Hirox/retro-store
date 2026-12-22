import crypto from "crypto";
import { frontendBaseUrl } from "./sendEmail.js";

export type PayMethod = "card" | "cash" | "apple_pay" | "google_pay";
export type PaymentProvider = "tbc" | "bog";
export type BankPayStatus = "paid" | "failed" | "pending";

const TBC_API = "https://api.tbcbank.ge/v1/tpay";
const BOG_AUTH =
  "https://oauth2.bog.ge/auth/realms/bog/protocol/openid-connect/token";
const BOG_API = "https://api.bog.ge/payments/v1";
const BOG_PAY_PAGE = "https://payment.bog.ge/";

/** Bank of Georgia callback verification key (published by BOG, not a merchant secret). */
const BOG_CALLBACK_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAu4RUyAw3+CdkS3ZNILQh
zHI9Hemo+vKB9U2BSabppkKjzjjkf+0Sm76hSMiu/HFtYhqWOESryoCDJoqffY0Q
1VNt25aTxbj068QNUtnxQ7KQVLA+pG0smf+EBWlS1vBEAFbIas9d8c9b9sSEkTrr
TYQ90WIM8bGB6S/KLVoT1a7SnzabjoLc5Qf/SLDG5fu8dH8zckyeYKdRKSBJKvhx
tcBuHV4f7qsynQT+f2UYbESX/TLHwT5qFWZDHZ0YUOUIvb8n7JujVSGZO9/+ll/g
4ZIWhC1MlJgPObDwRkRd8NFOopgxMcMsDIZIoLbWKhHVq67hdbwpAq9K9WMmEhPn
PwIDAQAB
-----END PUBLIC KEY-----`;

let tbcToken = "";
let tbcTokenExp = 0;
let bogToken = "";
let bogTokenExp = 0;

function envValue(name: string): string {
  return String(process.env[name] || "")
    .trim()
    .replace(/^['"]+|['"]+$/g, "")
    .trim();
}

function bogClientId(): string {
  return envValue("BOG_PUBLIC_KEY") || envValue("BOG_CLIENT_ID");
}

function bogClientSecret(): string {
  return envValue("BOG_SECRET_KEY") || envValue("BOG_CLIENT_SECRET");
}

function bogMerchantId(): string {
  return envValue("BOG_MERCHANT_ID");
}

function bogTerminalId(): string {
  return envValue("BOG_TERMINAL_ID");
}

const SECRET_ENV_NAMES = [
  "BOG_SECRET_KEY",
  "BOG_CLIENT_SECRET",
  "BOG_PUBLIC_KEY",
  "BOG_CLIENT_ID",
  "TBC_API_KEY",
  "TBC_CLIENT_SECRET",
  "TBC_CLIENT_ID",
  "JWT_SECRET",
] as const;

export function redactPaymentSecrets(value: string): string {
  let out = value;
  for (const name of SECRET_ENV_NAMES) {
    const secret = envValue(name);
    if (secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  out = out.replace(/Bearer\s+[A-Za-z0-9._\-]+/gi, "Bearer [redacted]");
  out = out.replace(/Basic\s+[A-Za-z0-9+/=]+/gi, "Basic [redacted]");
  return out;
}

export function logPaymentError(scope: string, err: unknown): void {
  const message =
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : "unknown error";
  console.error(scope, redactPaymentSecrets(message));
}

export function publicApiBase() {
  return (
    process.env.BACKEND_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    "https://retro-store.onrender.com"
  ).replace(/\/$/, "");
}

export function tbcReady() {
  return Boolean(
    envValue("TBC_API_KEY") &&
      envValue("TBC_CLIENT_ID") &&
      envValue("TBC_CLIENT_SECRET"),
  );
}

export function bogReady() {
  return Boolean(bogClientId() && bogClientSecret());
}

export function activeProvider(): PaymentProvider | null {
  const forced = String(process.env.PAYMENT_PROVIDER || "auto").toLowerCase();
  if (forced === "tbc" && tbcReady()) return "tbc";
  if (forced === "bog" && bogReady()) return "bog";
  if (tbcReady()) return "tbc";
  if (bogReady()) return "bog";
  return null;
}

export function bankConfigured() {
  return activeProvider() !== null;
}

export function bogCheckoutUrl(bankOrderId: string): string {
  return `${BOG_PAY_PAGE}?order_id=${encodeURIComponent(bankOrderId)}`;
}

async function readJson(res: Response) {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { raw: text };
  }
}

function bogApiError(data: Record<string, unknown>, fallback: string): string {
  const message = String(
    data.message || data.title || data.error_description || data.error || fallback,
  );
  return redactPaymentSecrets(message);
}

async function tbcAccessToken() {
  if (tbcToken && Date.now() < tbcTokenExp) return tbcToken;
  const body = new URLSearchParams({
    client_id: envValue("TBC_CLIENT_ID"),
    client_secret: envValue("TBC_CLIENT_SECRET"),
  });
  const res = await fetch(`${TBC_API}/access-token`, {
    method: "POST",
    headers: {
      apikey: envValue("TBC_API_KEY"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const data = await readJson(res);
  if (!res.ok || !data.access_token) {
    throw new Error(bogApiError(data, "TBC token failed"));
  }
  tbcToken = String(data.access_token);
  tbcTokenExp = Date.now() + Math.max(60, Number(data.expires_in || 3600) - 60) * 1000;
  return tbcToken;
}

async function bogAccessToken() {
  if (bogToken && Date.now() < bogTokenExp) return bogToken;
  const basic = Buffer.from(`${bogClientId()}:${bogClientSecret()}`).toString(
    "base64",
  );
  const res = await fetch(BOG_AUTH, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  const data = await readJson(res);
  if (!res.ok || !data.access_token) {
    throw new Error(bogApiError(data, "BOG token failed"));
  }
  bogToken = String(data.access_token);
  bogTokenExp = Date.now() + Math.max(60, Number(data.expires_in || 3600) - 60) * 1000;
  return bogToken;
}

function tbcMethods(method: PayMethod): number[] {
  if (method === "apple_pay") return [9, 5];
  if (method === "google_pay") return [14, 5];
  return [5];
}

function bogMethods(method: PayMethod): string[] {
  if (method === "apple_pay") return ["apple_pay", "card"];
  if (method === "google_pay") return ["google_pay", "card"];
  return ["card"];
}

function money(value: number): number {
  return Math.round(value * 100) / 100;
}

function bogBasket(
  items: Array<{ id: string; title: string; quantity: number; price: number }>,
  amount: number,
  shippingFee: number,
) {
  const basket = items.map((item) => ({
    product_id: item.id.slice(-24),
    description: item.title.slice(0, 80),
    quantity: item.quantity,
    unit_price: money(item.price),
  }));
  if (shippingFee > 0) {
    basket.push({
      product_id: "shipping",
      description: "მიწოდება",
      quantity: 1,
      unit_price: money(shippingFee),
    });
  }
  const basketTotal = money(
    basket.reduce((sum, item) => sum + item.unit_price * item.quantity, 0),
  );
  if (basket.length === 0 || Math.abs(basketTotal - amount) > 0.009) {
    return [
      {
        product_id: "order",
        description: "RetroBit order",
        quantity: 1,
        unit_price: amount,
      },
    ];
  }
  return basket;
}

export async function createBankPayment(opts: {
  orderId: string;
  amount: number;
  method: PayMethod;
  origin?: string | string[] | undefined;
  items: Array<{ id: string; title: string; quantity: number; price: number }>;
  shippingFee?: number;
}): Promise<{ provider: PaymentProvider; bankPaymentId: string; redirectUrl: string }> {
  const provider = activeProvider();
  if (!provider) {
    throw new Error("ბანკის გადახდა არ არის გამართული");
  }
  const api = publicApiBase();
  const returnUrl = `${api}/api/payments/return/${opts.orderId}`;
  const amount = money(opts.amount);

  if (provider === "tbc") {
    const token = await tbcAccessToken();
    const res = await fetch(`${TBC_API}/payments`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: envValue("TBC_API_KEY"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: { currency: "GEL", total: amount, subTotal: amount, tax: 0, shipping: 0 },
        returnurl: returnUrl,
        callbackUrl: `${api}/api/payments/tbc/callback`,
        language: "KA",
        merchantPaymentId: crypto.randomUUID().replace(/-/g, "").slice(0, 24),
        expirationMinutes: 12,
        skipInfoMessage: true,
        methods: tbcMethods(opts.method),
        extra: "RETROBIT",
      }),
    });
    const data = await readJson(res);
    if (!res.ok) {
      throw new Error(bogApiError(data, "TBC payment create failed"));
    }
    const payId = String(data.payId || data.paymentId || "");
    const links = Array.isArray(data.links) ? data.links : [];
    const approve = links.find(
      (link: { rel?: string; uri?: string; href?: string }) =>
        String(link.rel || "").toLowerCase().includes("approval"),
    );
    const redirectUrl = String(
      approve?.uri || approve?.href || data.redirectUrl || "",
    );
    if (!payId || !redirectUrl) {
      throw new Error("TBC-მ გადახდის ბმული არ დააბრუნა");
    }
    return { provider, bankPaymentId: payId, redirectUrl };
  }

  const token = await bogAccessToken();
  const terminalId = bogTerminalId();
  const payload: Record<string, unknown> = {
    callback_url: `${api}/api/payments/bog/callback`,
    external_order_id: opts.orderId.slice(0, 25),
    capture: "automatic",
    purchase_units: {
      currency: "GEL",
      total_amount: amount,
      basket: bogBasket(opts.items, amount, money(opts.shippingFee || 0)),
    },
    redirect_urls: { success: returnUrl, fail: `${returnUrl}?pay=fail` },
    payment_method: bogMethods(opts.method),
  };
  if (terminalId) {
    payload.config = { account: { tag: terminalId } };
  }

  const res = await fetch(`${BOG_API}/ecommerce/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "Accept-Language": "ka",
      "Idempotency-Key": crypto.randomUUID(),
    },
    body: JSON.stringify(payload),
  });
  const data = await readJson(res);
  if (!res.ok) {
    throw new Error(bogApiError(data, "BOG payment create failed"));
  }
  const bankPaymentId = String(data.id || data.order_id || "");
  const redirectUrl = String(
    data._links?.redirect?.href || (bankPaymentId ? bogCheckoutUrl(bankPaymentId) : ""),
  );
  if (!bankPaymentId || !redirectUrl) {
    throw new Error("BOG-მა გადახდის ბმული არ დააბრუნა");
  }
  return { provider, bankPaymentId, redirectUrl };
}

function mapTbcStatus(status: string): BankPayStatus {
  const s = status.toLowerCase();
  if (["succeeded", "succeed", "completed", "finished", "ok"].includes(s)) {
    return "paid";
  }
  if (["failed", "expired", "cancelled", "canceled", "declined", "error"].includes(s)) {
    return "failed";
  }
  return "pending";
}

function mapBogStatus(status: string): BankPayStatus {
  const s = status.toLowerCase();
  if (["completed", "success", "captured", "partial_completed"].includes(s)) {
    return "paid";
  }
  if (["rejected", "refunded", "failed", "expired", "cancelled"].includes(s)) {
    return "failed";
  }
  return "pending";
}

export async function fetchTbcStatus(payId: string): Promise<BankPayStatus> {
  const token = await tbcAccessToken();
  const res = await fetch(`${TBC_API}/payments/${encodeURIComponent(payId)}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: envValue("TBC_API_KEY"),
    },
  });
  const data = await readJson(res);
  if (!res.ok) return "pending";
  return mapTbcStatus(String(data.status || data.Status || ""));
}

export type BogReceipt = {
  status: BankPayStatus;
  amount: number | null;
  clientId: string;
  externalOrderId: string;
  rawStatus: string;
};

export async function fetchBogReceipt(bankOrderId: string): Promise<BogReceipt> {
  const token = await bogAccessToken();
  const res = await fetch(`${BOG_API}/receipt/${encodeURIComponent(bankOrderId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await readJson(res);
  if (!res.ok) {
    throw new Error(bogApiError(data, "BOG receipt failed"));
  }
  const rawStatus = String(
    data.order_status?.key || data.status || data.payment_status || "",
  );
  const amountRaw =
    data.purchase_units?.transfer_amount ??
    data.purchase_units?.request_amount ??
    data.purchase_units?.total_amount;
  const amountNum = Number(amountRaw);
  return {
    status: mapBogStatus(rawStatus),
    amount: Number.isFinite(amountNum) ? money(amountNum) : null,
    clientId: String(data.client?.id || ""),
    externalOrderId: String(data.external_order_id || ""),
    rawStatus,
  };
}

export async function fetchBogStatus(bankOrderId: string): Promise<BankPayStatus> {
  try {
    const receipt = await fetchBogReceipt(bankOrderId);
    return receipt.status;
  } catch (err) {
    logPaymentError("BOG status:", err);
    return "pending";
  }
}

export function bogReceiptMatchesOrder(
  receipt: BogReceipt,
  order: { _id: unknown; totalPrice: number },
): boolean {
  if (receipt.amount != null && Math.abs(receipt.amount - money(order.totalPrice)) > 0.009) {
    return false;
  }
  const external = receipt.externalOrderId.slice(0, 24);
  if (external && external !== String(order._id).slice(0, 24)) {
    return false;
  }
  return true;
}

export function bogMerchantConfigured() {
  return Boolean(bogMerchantId());
}

export function verifyBogSignature(rawBody: Buffer, signature: string) {
  if (!signature) return false;
  try {
    const verifier = crypto.createVerify("SHA256");
    verifier.update(rawBody);
    verifier.end();
    return verifier.verify(BOG_CALLBACK_PUBLIC_KEY, signature, "base64");
  } catch {
    return false;
  }
}

export function shopReturnUrl(orderId: string, origin?: string | string[], pay?: string) {
  const q = pay ? `?pay=${encodeURIComponent(pay)}` : "";
  return `${frontendBaseUrl(origin)}/order-success/${orderId}${q}`;
}
