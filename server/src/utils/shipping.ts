import ShippingSettings from "../models/ShippingSettings.js";

export type ShippingZone =
  | "tbilisi"
  | "periphery"
  | "cities"
  | "regions"
  | "highland";

export type ShippingZoneRate = {
  fee: number;
  label: string;
  eta: string;
};

export type ShippingSettingsData = {
  zones: Record<ShippingZone, ShippingZoneRate>;
  freeShippingEnabled: boolean;
  freeShippingThreshold: number | null;
};

export const SHIPPING_ZONES: ShippingZone[] = [
  "tbilisi",
  "periphery",
  "cities",
  "regions",
  "highland",
];

export const DEFAULT_SHIPPING_SETTINGS: ShippingSettingsData = {
  zones: {
    tbilisi: {
      fee: 10,
      label: "თბილისი",
      eta: "შემდეგი სამუშაო დღე (შეკვეთა 15:00-მდე)",
    },
    periphery: {
      fee: 15,
      label: "თბილისის შემოგარენი / პერიფერია",
      eta: "2–3 სამუშაო დღე",
    },
    cities: {
      fee: 15,
      label: "დიდი ქალაქები",
      eta: "3–5 სამუშაო დღე",
    },
    regions: {
      fee: 15,
      label: "რეგიონები / სოფლები",
      eta: "3–5 სამუშაო დღე",
    },
    highland: {
      fee: 15,
      label: "მაღალმთიანი",
      eta: "5–7 სამუშაო დღე",
    },
  },
  freeShippingEnabled: false,
  freeShippingThreshold: null,
};

const CITY_TO_ZONE: Record<string, ShippingZone> = {
  თბილისი: "tbilisi",
  "თბილისის შემოგარენი / პერიფერია": "periphery",
  რუსთავი: "periphery",
  ქუთაისი: "cities",
  ბათუმი: "cities",
  ზუგდიდი: "cities",
  მაღალმთიანი: "highland",
  "სხვა რეგიონები": "regions",
};

const MAJOR_CITIES = ["ქუთაისი", "ბათუმი", "ზუგდიდი", "გორი", "ფოთი", "თელავი"];

export function isShippingZone(value: unknown): value is ShippingZone {
  return (
    value === "tbilisi" ||
    value === "periphery" ||
    value === "cities" ||
    value === "regions" ||
    value === "highland"
  );
}

export function resolveShippingZone(
  city?: string,
  shippingZone?: unknown,
): ShippingZone {
  const key = String(city || "").trim();
  if (CITY_TO_ZONE[key]) return CITY_TO_ZONE[key];
  if (!key || key === "თბილისი") return "tbilisi";
  if (key.includes("შემოგარენ") || key.includes("პერიფერ")) return "periphery";
  if (key.includes("მაღალმთიან")) return "highland";
  if (MAJOR_CITIES.some((name) => key.includes(name))) return "cities";
  if (isShippingZone(shippingZone) && shippingZone !== "tbilisi") {
    return shippingZone;
  }
  return "regions";
}

function money(value: unknown, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.round(n * 100) / 100;
}

function cleanZoneRate(
  zone: ShippingZone,
  raw?: Partial<ShippingZoneRate> | null,
): ShippingZoneRate {
  const fallback = DEFAULT_SHIPPING_SETTINGS.zones[zone];
  return {
    fee: money(raw?.fee, fallback.fee),
    label: String(raw?.label || fallback.label).trim() || fallback.label,
    eta: String(raw?.eta || fallback.eta).trim() || fallback.eta,
  };
}

export function normalizeShippingSettings(
  raw?: Partial<ShippingSettingsData> | null,
): ShippingSettingsData {
  const zones = {} as Record<ShippingZone, ShippingZoneRate>;
  for (const zone of SHIPPING_ZONES) {
    zones[zone] = cleanZoneRate(zone, raw?.zones?.[zone]);
  }
  const thresholdRaw = raw?.freeShippingThreshold;
  const threshold =
    thresholdRaw == null || thresholdRaw === ("" as never)
      ? null
      : money(thresholdRaw, 0);
  return {
    zones,
    freeShippingEnabled: Boolean(raw?.freeShippingEnabled),
    freeShippingThreshold:
      threshold != null && threshold > 0 ? threshold : null,
  };
}

export async function loadShippingSettings(): Promise<ShippingSettingsData> {
  try {
    const doc = await ShippingSettings.findOneAndUpdate(
      { key: "default" },
      { $setOnInsert: { key: "default", ...DEFAULT_SHIPPING_SETTINGS } },
      { new: true, upsert: true },
    ).lean();
    return normalizeShippingSettings(doc as Partial<ShippingSettingsData>);
  } catch {
    return DEFAULT_SHIPPING_SETTINGS;
  }
}

export async function saveShippingSettings(
  raw: Partial<ShippingSettingsData>,
): Promise<ShippingSettingsData> {
  const next = normalizeShippingSettings(raw);
  await ShippingSettings.findOneAndUpdate(
    { key: "default" },
    { $set: { key: "default", ...next } },
    { new: true, upsert: true },
  );
  return next;
}

export function shippingFeeForZone(
  zone: ShippingZone,
  settings: ShippingSettingsData = DEFAULT_SHIPPING_SETTINGS,
) {
  return money(settings.zones[zone]?.fee, DEFAULT_SHIPPING_SETTINGS.zones[zone].fee);
}

export function computeStandardShippingFee(
  settings: ShippingSettingsData,
  zone: ShippingZone,
  itemsSubtotal: number,
) {
  if (settings.freeShippingEnabled) return 0;
  const threshold = settings.freeShippingThreshold;
  if (threshold != null && threshold > 0 && itemsSubtotal >= threshold) {
    return 0;
  }
  return shippingFeeForZone(zone, settings);
}

export function shippingMeta(
  zone: ShippingZone,
  settings: ShippingSettingsData = DEFAULT_SHIPPING_SETTINGS,
) {
  return settings.zones[zone] || DEFAULT_SHIPPING_SETTINGS.zones[zone];
}

export function orderMoney(value: number) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function orderTotalsMatch(order: {
  orderItems?: { price?: number; quantity?: number }[];
  itemsSubtotal?: number;
  shippingFee?: number;
  storeCreditApplied?: number;
  totalPrice?: number;
}) {
  const items = orderMoney(
    (order.orderItems || []).reduce(
      (sum, item) =>
        sum + (Number(item.price) || 0) * (Number(item.quantity) || 0),
      0,
    ),
  );
  const storedItems = orderMoney(Number(order.itemsSubtotal) || 0);
  const shipping = Number(order.shippingFee);
  const credit = orderMoney(Number(order.storeCreditApplied) || 0);
  const total = orderMoney(Number(order.totalPrice) || 0);
  if (!Number.isFinite(shipping) || shipping < 0) return false;
  if (Math.abs(items - storedItems) > 0.02 && storedItems > 0) return false;
  const expected = orderMoney(items + shipping - credit);
  return Math.abs(expected - total) <= 0.02;
}
