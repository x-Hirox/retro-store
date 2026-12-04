export type ShippingZone = "tbilisi" | "periphery" | "regions" | "highland";

export type ShippingOption = {
  value: string;
  label: string;
  zone: ShippingZone;
  needsCustomCity?: boolean;
};

export const SHIPPING_BY_ZONE: Record<
  ShippingZone,
  { fee: number; label: string; eta: string }
> = {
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
};

/** City/region dropdown wired to zone + tariff. */
export const SHIPPING_OPTIONS: ShippingOption[] = [
  { value: "თბილისი", label: "თბილისი — 10 ₾", zone: "tbilisi" },
  {
    value: "თბილისის შემოგარენი / პერიფერია",
    label: "თბილისის შემოგარენი / პერიფერია — 15 ₾",
    zone: "periphery",
  },
  { value: "რუსთავი", label: "რუსთავი — 15 ₾", zone: "periphery" },
  { value: "ქუთაისი", label: "ქუთაისი — 15 ₾", zone: "regions" },
  { value: "ბათუმი", label: "ბათუმი — 15 ₾", zone: "regions" },
  { value: "ზუგდიდი", label: "ზუგდიდი — 15 ₾", zone: "regions" },
  {
    value: "მაღალმთიანი",
    label: "მაღალმთიანი — 15 ₾",
    zone: "highland",
  },
  {
    value: "სხვა რეგიონები",
    label: "სხვა რეგიონები / სოფლები — 15 ₾",
    zone: "regions",
    needsCustomCity: true,
  },
];

const CITY_TO_ZONE: Record<string, ShippingZone> = Object.fromEntries(
  SHIPPING_OPTIONS.map((opt) => [opt.value, opt.zone]),
) as Record<string, ShippingZone>;

export function isShippingZone(value: unknown): value is ShippingZone {
  return (
    value === "tbilisi" ||
    value === "periphery" ||
    value === "regions" ||
    value === "highland"
  );
}

export function zoneFromCity(city?: string, fallback?: ShippingZone): ShippingZone {
  const key = String(city || "").trim();
  if (CITY_TO_ZONE[key]) return CITY_TO_ZONE[key];
  if (isShippingZone(fallback)) return fallback;
  if (!key || key === "თბილისი") return "tbilisi";
  if (key.includes("შემოგარენ") || key.includes("პერიფერ")) return "periphery";
  if (key.includes("მაღალმთიან")) return "highland";
  return "regions";
}

export function shippingFeeForZone(zone: ShippingZone) {
  return SHIPPING_BY_ZONE[zone].fee;
}

/** Non-Tbilisi zones use the 15 ₾ tariff (periphery / regions / highland). */
export function isRegionalShippingZone(zone: ShippingZone) {
  return zone !== "tbilisi";
}

export function shippingMeta(zone: ShippingZone) {
  return SHIPPING_BY_ZONE[zone];
}

/**
 * Resolve display fee for an order. Never treat stored 0 as a real tariff
 * (legacy / schema default) — Tbilisi 10₾; regions/villages/periphery/highland 15₾.
 * When fee is missing/0, prefer city → zone so a default shippingZone:"tbilisi"
 * does not mask a regional city.
 */
export function resolvedShippingFee(input: {
  shippingFee?: number | null;
  shippingZone?: string | null;
  city?: string | null;
}): { zone: ShippingZone; fee: number; meta: (typeof SHIPPING_BY_ZONE)[ShippingZone] } {
  const stored = Number(input.shippingFee);
  const hasRealFee = Number.isFinite(stored) && stored > 0;
  const storedZone = isShippingZone(input.shippingZone)
    ? input.shippingZone
    : undefined;
  const zone =
    hasRealFee && storedZone
      ? storedZone
      : zoneFromCity(input.city || undefined, storedZone);
  const meta = SHIPPING_BY_ZONE[zone];
  const fee = hasRealFee ? stored : meta.fee;
  return { zone, fee, meta };
}

export function shippingOptionForValue(value: string) {
  return SHIPPING_OPTIONS.find((opt) => opt.value === value);
}

/** Full terms shown on checkout / PDP. */
export const SHIPPING_TERMS_KA = `მიწოდების ვადები (სამუშაო დღეები):
• თბილისი — შემდეგი სამუშაო დღე, თუ შეკვეთა დადასტურებულია 15:00-მდე
• თბილისის შემოგარენი / პერიფერია — 2–3 სამუშაო დღე
• რეგიონები / სოფლები — 3–5 სამუშაო დღე
• მაღალმთიანი — 5–7 სამუშაო დღე

ვადები ითვლება შეკვეთის დადასტურებისა და გადახდის (ან კურიერთან გადახდის შეთანხმების) შემდეგ.`;

export const SHIPPING_NOTE_SHORT_KA =
  "თბილისი 10 ₾ · სხვა ზონები 15 ₾ · ვადები დადასტურების შემდეგ";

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
