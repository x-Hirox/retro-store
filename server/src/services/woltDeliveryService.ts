/**
 * Wolt Drive / Wolt Express delivery provider skeleton.
 *
 * Mock mode (default): no real HTTP calls; deterministic quotes for checkout UI.
 * Live mode: placeholders only — wire WOLT_API_KEY + WOLT_VENUE_ID later.
 *
 * createDeliveryOrder must be invoked ONLY after online card payment is confirmed
 * (bank webhook / payment callback), never at bare order-create for unpaid Wolt orders.
 */

export type WoltDeliveryAddress = {
  fullName?: string;
  phone?: string;
  city?: string;
  address?: string;
  postalCode?: string;
  lat?: number;
  lng?: number;
};

export type WoltDeliveryQuote = {
  available: boolean;
  fee: number;
  currency: "GEL";
  etaMinutesMin: number;
  etaMinutesMax: number;
  etaLabelKa: string;
  reasonKa?: string;
  mock: boolean;
  quoteId: string;
};

export type WoltDeliveryOrderPayload = {
  orderId: string;
  totalPrice: number;
  shippingFee: number;
  shippingAddress: WoltDeliveryAddress;
  /** Snapshot from checkout quote when available. */
  quoteId?: string;
  items?: Array<{
    title: string;
    quantity: number;
    price: number;
  }>;
};

export type WoltDeliveryOrderResult = {
  ok: boolean;
  mock: boolean;
  woltDeliveryId: string | null;
  status: "created" | "skipped" | "failed";
  messageKa: string;
};

export interface WoltDeliveryProvider {
  getDeliveryQuote(
    addressOrCoords: WoltDeliveryAddress,
  ): Promise<WoltDeliveryQuote>;
  createDeliveryOrder(
    orderPayload: WoltDeliveryOrderPayload,
  ): Promise<WoltDeliveryOrderResult>;
}

function envFlagTrue(name: string, fallback = true): boolean {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  return !["0", "false", "no", "off"].includes(String(raw).toLowerCase());
}

export function isWoltMockMode(): boolean {
  return envFlagTrue("WOLT_MOCK_MODE", true);
}

export function woltConfig() {
  return {
    mockMode: isWoltMockMode(),
    apiKey: process.env.WOLT_API_KEY || "",
    venueId: process.env.WOLT_VENUE_ID || "",
    apiBaseUrl: (
      process.env.WOLT_API_BASE_URL || "https://daas-public-api.wolt.com"
    ).replace(/\/$/, ""),
  };
}

/** Stable 32-bit hash for deterministic mock quotes. */
function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function normalizeCity(city?: string): string {
  return String(city || "")
    .trim()
    .toLowerCase();
}

function isTbilisiCity(city?: string): boolean {
  const c = normalizeCity(city);
  return !c || c === "თბილისი" || c.includes("tbilisi");
}

function isPeripheryCity(city?: string): boolean {
  const c = normalizeCity(city);
  return (
    c.includes("შემოგარენ") ||
    c.includes("პერიფერ") ||
    c.includes("რუსთავი") ||
    c.includes("peripher")
  );
}

function mockQuoteFromAddress(
  addressOrCoords: WoltDeliveryAddress,
): WoltDeliveryQuote {
  const city = String(addressOrCoords.city || "").trim() || "თბილისი";
  const street = String(addressOrCoords.address || "").trim();
  const key = `${city}|${street}|${addressOrCoords.lat ?? ""}|${addressOrCoords.lng ?? ""}`;
  const hash = stableHash(key);
  const quoteId = `mock-quote-${hash.toString(16).padStart(8, "0")}`;

  if (isTbilisiCity(city)) {
    const fee = 8;
    const etaMinutesMin = 35 + (hash % 11); // 35–45
    const etaMinutesMax = etaMinutesMin + 15;
    return {
      available: true,
      fee,
      currency: "GEL",
      etaMinutesMin,
      etaMinutesMax,
      etaLabelKa: `დაახლ. ${etaMinutesMin}–${etaMinutesMax} წთ`,
      mock: true,
      quoteId,
    };
  }

  if (isPeripheryCity(city)) {
    const fee = 12;
    const etaMinutesMin = 55 + (hash % 16); // 55–70
    const etaMinutesMax = etaMinutesMin + 20;
    return {
      available: true,
      fee,
      currency: "GEL",
      etaMinutesMin,
      etaMinutesMax,
      etaLabelKa: `დაახლ. ${etaMinutesMin}–${etaMinutesMax} წთ`,
      mock: true,
      quoteId,
    };
  }

  return {
    available: false,
    fee: 0,
    currency: "GEL",
    etaMinutesMin: 0,
    etaMinutesMax: 0,
    etaLabelKa: "მიუწვდომელი",
    reasonKa:
      "Wolt Express ამჟამად ხელმისაწვდომია მხოლოდ თბილისსა და შემოგარენში (mock).",
    mock: true,
    quoteId,
  };
}

class MockWoltDeliveryProvider implements WoltDeliveryProvider {
  async getDeliveryQuote(
    addressOrCoords: WoltDeliveryAddress,
  ): Promise<WoltDeliveryQuote> {
    return mockQuoteFromAddress(addressOrCoords);
  }

  async createDeliveryOrder(
    orderPayload: WoltDeliveryOrderPayload,
  ): Promise<WoltDeliveryOrderResult> {
    const quote = await this.getDeliveryQuote(orderPayload.shippingAddress);
    if (!quote.available) {
      return {
        ok: false,
        mock: true,
        woltDeliveryId: null,
        status: "failed",
        messageKa: quote.reasonKa || "Wolt მიწოდება მიუწვდომელია",
      };
    }
    const idHash = stableHash(
      `${orderPayload.orderId}|${quote.quoteId}|${orderPayload.totalPrice}`,
    );
    const woltDeliveryId = `mock-wolt-${idHash.toString(16).padStart(8, "0")}`;
    console.info(
      "[woltDeliveryService] mock createDeliveryOrder",
      woltDeliveryId,
      "for order",
      orderPayload.orderId,
    );
    return {
      ok: true,
      mock: true,
      woltDeliveryId,
      status: "created",
      messageKa: "Mock Wolt შეკვეთა შექმნილია (რეალური API არ გამოიძახა)",
    };
  }
}

/**
 * Live provider stub — throws until credentials + real HTTP client are wired.
 * Kept separate so checkout/mock paths never hit external hosts while mock is on.
 */
class LiveWoltDeliveryProvider implements WoltDeliveryProvider {
  async getDeliveryQuote(
    _addressOrCoords: WoltDeliveryAddress,
  ): Promise<WoltDeliveryQuote> {
    const { apiKey, venueId, apiBaseUrl } = woltConfig();
    if (!apiKey || !venueId) {
      throw new Error(
        "Wolt live mode: WOLT_API_KEY და WOLT_VENUE_ID აკლია. დატოვე WOLT_MOCK_MODE=true.",
      );
    }
    // Placeholder: replace with real GET/POST against apiBaseUrl when credentials exist.
    void apiBaseUrl;
    throw new Error(
      "Wolt live getDeliveryQuote ჯერ არ არის დანერგილი — გამოიყენე WOLT_MOCK_MODE=true",
    );
  }

  async createDeliveryOrder(
    _orderPayload: WoltDeliveryOrderPayload,
  ): Promise<WoltDeliveryOrderResult> {
    const { apiKey, venueId } = woltConfig();
    if (!apiKey || !venueId) {
      return {
        ok: false,
        mock: false,
        woltDeliveryId: null,
        status: "failed",
        messageKa: "Wolt live mode: API credentials აკლია",
      };
    }
    throw new Error(
      "Wolt live createDeliveryOrder ჯერ არ არის დანერგილი — გამოიყენე WOLT_MOCK_MODE=true",
    );
  }
}

export function createWoltDeliveryProvider(): WoltDeliveryProvider {
  return isWoltMockMode()
    ? new MockWoltDeliveryProvider()
    : new LiveWoltDeliveryProvider();
}

/** Facade that re-resolves mock vs live from env on each call. */
export const woltDeliveryService: WoltDeliveryProvider = {
  getDeliveryQuote(addressOrCoords) {
    return createWoltDeliveryProvider().getDeliveryQuote(addressOrCoords);
  },
  createDeliveryOrder(orderPayload) {
    return createWoltDeliveryProvider().createDeliveryOrder(orderPayload);
  },
};
