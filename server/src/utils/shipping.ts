export type ShippingZone = "tbilisi" | "periphery" | "regions" | "highland";

const FEES: Record<ShippingZone, number> = {
  tbilisi: 10,
  periphery: 15,
  regions: 15,
  highland: 15,
};

const CITY_TO_ZONE: Record<string, ShippingZone> = {
  თბილისი: "tbilisi",
  "თბილისის შემოგარენი / პერიფერია": "periphery",
  რუსთავი: "periphery",
  ქუთაისი: "regions",
  ბათუმი: "regions",
  ზუგდიდი: "regions",
  მაღალმთიანი: "highland",
  "სხვა რეგიონები": "regions",
};

export function isShippingZone(value: unknown): value is ShippingZone {
  return (
    value === "tbilisi" ||
    value === "periphery" ||
    value === "regions" ||
    value === "highland"
  );
}

export function resolveShippingZone(
  city?: string,
  shippingZone?: unknown,
): ShippingZone {
  if (isShippingZone(shippingZone)) return shippingZone;
  const key = String(city || "").trim();
  if (CITY_TO_ZONE[key]) return CITY_TO_ZONE[key];
  if (!key || key === "თბილისი") return "tbilisi";
  if (key.includes("შემოგარენ") || key.includes("პერიფერ")) return "periphery";
  if (key.includes("მაღალმთიან")) return "highland";
  return "regions";
}

export function shippingFeeForZone(zone: ShippingZone) {
  return FEES[zone];
}
