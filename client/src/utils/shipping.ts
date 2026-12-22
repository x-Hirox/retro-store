export type ShippingZone =
  | "tbilisi"
  | "periphery"
  | "cities"
  | "regions"
  | "highland";

export type ShippingOption = {
  value: string;
  label: string;
  zone: ShippingZone;
  needsCustomCity?: boolean;
};

export type ShippingZoneRate = {
  fee: number;
  label: string;
  eta: string;
};

export type ShippingRates = {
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

export const DEFAULT_SHIPPING_RATES: ShippingRates = {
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

/** @deprecated Use rates.zones — kept for leftover call sites. */
export const SHIPPING_BY_ZONE = DEFAULT_SHIPPING_RATES.zones;

const CITY_OPTIONS: Omit<ShippingOption, "label">[] = [
  { value: "თბილისი", zone: "tbilisi" },
  {
    value: "თბილისის შემოგარენი / პერიფერია",
    zone: "periphery",
  },
  { value: "რუსთავი", zone: "periphery" },
  { value: "ქუთაისი", zone: "cities" },
  { value: "ბათუმი", zone: "cities" },
  { value: "ზუგდიდი", zone: "cities" },
  { value: "მაღალმთიანი", zone: "highland" },
  {
    value: "სხვა რეგიონები",
    zone: "regions",
    needsCustomCity: true,
  },
];

const CITY_TO_ZONE: Record<string, ShippingZone> = Object.fromEntries(
  CITY_OPTIONS.map((opt) => [opt.value, opt.zone]),
) as Record<string, ShippingZone>;

const MAJOR_CITIES = ["ქუთაისი", "ბათუმი", "ზუგდიდი", "გორი", "ფოთი", "თელავი"];

function money(value: unknown, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.round(n * 100) / 100;
}

export function normalizeShippingRates(
  raw?: Partial<ShippingRates> | null,
): ShippingRates {
  const zones = {} as Record<ShippingZone, ShippingZoneRate>;
  for (const zone of SHIPPING_ZONES) {
    const fallback = DEFAULT_SHIPPING_RATES.zones[zone];
    const incoming = raw?.zones?.[zone];
    zones[zone] = {
      fee: money(incoming?.fee, fallback.fee),
      label: String(incoming?.label || fallback.label).trim() || fallback.label,
      eta: String(incoming?.eta || fallback.eta).trim() || fallback.eta,
    };
  }
  const thresholdRaw = raw?.freeShippingThreshold;
  const threshold =
    thresholdRaw == null ? null : money(thresholdRaw, 0);
  return {
    zones,
    freeShippingEnabled: Boolean(raw?.freeShippingEnabled),
    freeShippingThreshold: threshold != null && threshold > 0 ? threshold : null,
  };
}

export function formatShippingFee(fee: number) {
  return fee <= 0 ? "უფასო" : `${fee} ₾`;
}

export function shippingOptions(
  rates: ShippingRates = DEFAULT_SHIPPING_RATES,
): ShippingOption[] {
  return CITY_OPTIONS.map((opt) => {
    const fee = displayFeeForZone(opt.zone, rates);
    const name =
      opt.value === "სხვა რეგიონები"
        ? "სხვა რეგიონები / სოფლები"
        : opt.value;
    return {
      ...opt,
      label: `${name} — ${formatShippingFee(fee)}`,
    };
  });
}

/** City/region dropdown wired to zone + tariff. */
export const SHIPPING_OPTIONS: ShippingOption[] = shippingOptions();

export function isShippingZone(value: unknown): value is ShippingZone {
  return (
    value === "tbilisi" ||
    value === "periphery" ||
    value === "cities" ||
    value === "regions" ||
    value === "highland"
  );
}

export function zoneFromCity(city?: string, fallback?: ShippingZone): ShippingZone {
  const key = String(city || "").trim();
  if (CITY_TO_ZONE[key]) return CITY_TO_ZONE[key];
  if (!key || key === "თბილისი") return "tbilisi";
  if (key.includes("შემოგარენ") || key.includes("პერიფერ")) return "periphery";
  if (key.includes("მაღალმთიან")) return "highland";
  if (MAJOR_CITIES.some((name) => key.includes(name))) return "cities";
  if (isShippingZone(fallback) && fallback !== "tbilisi") return fallback;
  return "regions";
}

export function shippingFeeForZone(
  zone: ShippingZone,
  rates: ShippingRates = DEFAULT_SHIPPING_RATES,
) {
  return money(rates.zones[zone]?.fee, DEFAULT_SHIPPING_RATES.zones[zone].fee);
}

export function qualifiesForFreeShipping(
  rates: ShippingRates,
  itemsSubtotal: number,
) {
  if (rates.freeShippingEnabled) return true;
  const threshold = rates.freeShippingThreshold;
  return threshold != null && threshold > 0 && itemsSubtotal >= threshold;
}

export function displayFeeForZone(
  zone: ShippingZone,
  rates: ShippingRates,
  itemsSubtotal = 0,
) {
  if (qualifiesForFreeShipping(rates, itemsSubtotal)) return 0;
  return shippingFeeForZone(zone, rates);
}

export function computeStandardShippingFee(
  rates: ShippingRates,
  zone: ShippingZone,
  itemsSubtotal: number,
) {
  return displayFeeForZone(zone, rates, itemsSubtotal);
}

/** Non-Tbilisi zones use the regional tariff. */
export function isRegionalShippingZone(zone: ShippingZone) {
  return zone !== "tbilisi";
}

export function shippingMeta(
  zone: ShippingZone,
  rates: ShippingRates = DEFAULT_SHIPPING_RATES,
) {
  return rates.zones[zone] || DEFAULT_SHIPPING_RATES.zones[zone];
}

/**
 * Resolve display fee for an order. Stored 0 is a real free-shipping tariff.
 * When fee is missing, prefer city → zone so a default shippingZone:"tbilisi"
 * does not mask a regional city.
 */
export function resolvedShippingFee(input: {
  shippingFee?: number | null;
  shippingZone?: string | null;
  city?: string | null;
  rates?: ShippingRates;
}): { zone: ShippingZone; fee: number; meta: ShippingZoneRate } {
  const rates = input.rates || DEFAULT_SHIPPING_RATES;
  const stored = Number(input.shippingFee);
  const hasStoredFee = input.shippingFee != null && Number.isFinite(stored) && stored >= 0;
  const storedZone = isShippingZone(input.shippingZone)
    ? input.shippingZone
    : undefined;
  const zone =
    hasStoredFee && storedZone
      ? storedZone
      : zoneFromCity(input.city || undefined, storedZone);
  const meta = shippingMeta(zone, rates);
  const fee = hasStoredFee ? stored : meta.fee;
  return { zone, fee, meta };
}

export function shippingOptionForValue(
  value: string,
  rates: ShippingRates = DEFAULT_SHIPPING_RATES,
) {
  return shippingOptions(rates).find((opt) => opt.value === value);
}

/** Full terms shown on checkout / PDP. */
export const SHIPPING_TERMS_KA = `მიწოდების ვადები (სამუშაო დღეები):
• თბილისი — შემდეგი სამუშაო დღე, თუ შეკვეთა დადასტურებულია 15:00-მდე
• თბილისის შემოგარენი / პერიფერია — 2–3 სამუშაო დღე
• რეგიონები / სოფლები — 3–5 სამუშაო დღე
• მაღალმთიანი — 5–7 სამუშაო დღე

ვადები ითვლება შეკვეთის დადასტურებისა და გადახდის (ან კურიერთან გადახდის შეთანხმების) შემდეგ.`;

export function shippingNoteShortKa(
  rates: ShippingRates = DEFAULT_SHIPPING_RATES,
) {
  if (rates.freeShippingEnabled) {
    return "უფასო მიწოდება · ვადები დადასტურების შემდეგ";
  }
  const tbilisi = formatShippingFee(rates.zones.tbilisi.fee);
  const suburbs = formatShippingFee(rates.zones.periphery.fee);
  const cities = formatShippingFee(rates.zones.cities.fee);
  const regions = formatShippingFee(rates.zones.regions.fee);
  const threshold = rates.freeShippingThreshold;
  const promo =
    threshold != null && threshold > 0
      ? ` · უფასო ${threshold} ₾-დან`
      : "";
  return `თბილისი ${tbilisi} · შემოგარენი ${suburbs} · დიდი ქალაქები ${cities} · რეგიონები ${regions}${promo} · ვადები დადასტურების შემდეგ`;
}

export const SHIPPING_NOTE_SHORT_KA = shippingNoteShortKa();

/** Near-payment checkout notes (COD + regional risk + unclaimed). */
export const CHECKOUT_PAYMENT_NOTES_KA = `კურიერთან გადახდის (COD) შეკვეთა იგზავნება მხოლოდ ტელეფონით ან შეტყობინებით დადასტურების შემდეგ.
რისკიან / რეგიონულ მისამართზე შეიძლება მოითხოვოს მიტანის წინასწარი გადახდა.
გამოუცხადებელი / აუღებელი ამანათის ტრანსპორტის ხარჯს იხდის მყიდველი.`;

/** მიღება-ჩაბარების დასტური — Beqa’s exact Georgian receipt text. */
export function handoverReceiptKa(orderNumber: string) {
  return `მე, ქვემორე ხელმომწერი მიმღები, ვადასტურებ, რომ შეკვეთა № ${orderNumber} ჩავიბარე პირადად. ნივთი დათვალიერებულია ჩაბარების მომენტში:
• შეფუთვა და პროდუქტი ვიზუალურად დაუზიანებელია;
• კომპლექტაცია სრულია და შეესაბამება შეკვეთას;
• ჩაბარების მომენტში ნივთის გარეგნულ მდგომარეობასა და კომპლექტაციაზე პრეტენზია არ გამაჩნია.
შენიშვნა: რეტრო ტექნიკის/მეორადი ან საკოლექციო ნივთების სპეციფიკიდან გამომდინარე, ჩაბარებისა და ხელმოწერის შემდეგ ნივთის მექანიკურ დაზიანებაზე, არასწორ ექსპლუატაციაზე, გახსნაზე (პლომბის დარღვევაზე) ან კომპლექტაციის დანაკლისზე პრეტენზიები აღარ მიიღება.`;
}
