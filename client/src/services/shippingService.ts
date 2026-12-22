import API from "./api";
import {
  DEFAULT_SHIPPING_RATES,
  normalizeShippingRates,
  type ShippingRates,
} from "../utils/shipping";

let cached: ShippingRates | null = null;
let inflight: Promise<ShippingRates> | null = null;

export async function getShippingSettings(): Promise<ShippingRates> {
  if (cached) return cached;
  if (inflight) return inflight;
  inflight = API.get("/shipping")
    .then(({ data }) => {
      cached = normalizeShippingRates(data);
      return cached;
    })
    .catch(() => DEFAULT_SHIPPING_RATES)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export async function updateShippingSettings(
  rates: ShippingRates,
): Promise<ShippingRates> {
  const { data } = await API.put("/shipping", rates);
  cached = normalizeShippingRates(data);
  return cached;
}

export function peekShippingSettings() {
  return cached || DEFAULT_SHIPPING_RATES;
}
